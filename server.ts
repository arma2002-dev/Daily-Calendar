import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function getPort(): number {
  const portFlagIdx = process.argv.indexOf('--port');
  if (portFlagIdx !== -1 && process.argv[portFlagIdx + 1]) {
    const parsed = Number(process.argv[portFlagIdx + 1]);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  const eqArg = process.argv.find((arg) => arg.startsWith('--port='));
  if (eqArg) {
    const parsed = Number(eqArg.split('=')[1]);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  return Number(process.env.PORT) || 3000;
}

const PORT = getPort();
const IS_PROD = process.env.NODE_ENV === 'production';

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const VALID_THEME_KEYS = [
  'snail_journey',
  'morning_teacup',
  'sleeping_cat',
  'quiet_bicycle',
  'rainy_umbrella',
  'autumn_bench',
] as const;

type ThemeKey = (typeof VALID_THEME_KEYS)[number];

interface CalendarDayInput {
  date: string;
  koreanDateLabel: string;
  weekdayLabel: string;
}

function isValidDateString(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function sanitizeText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function pickThemeKey(value: unknown, fallbackIndex = 0): ThemeKey {
  if (typeof value === 'string' && (VALID_THEME_KEYS as readonly string[]).includes(value)) {
    return value as ThemeKey;
  }
  return VALID_THEME_KEYS[fallbackIndex % VALID_THEME_KEYS.length];
}

function extractJsonArray(rawText: string): Array<Record<string, unknown>> {
  const cleaned = rawText
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    const parsed = JSON.parse(cleaned);
    if (Array.isArray(parsed)) {
      return parsed as Array<Record<string, unknown>>;
    }
    if (parsed && typeof parsed === 'object' && Array.isArray((parsed as { items?: unknown }).items)) {
      return (parsed as { items: Array<Record<string, unknown>> }).items;
    }
  } catch {
    const start = cleaned.indexOf('[');
    const end = cleaned.lastIndexOf(']');
    if (start !== -1 && end > start) {
      const sliced = cleaned.slice(start, end + 1);
      const parsed = JSON.parse(sliced);
      if (Array.isArray(parsed)) {
        return parsed as Array<Record<string, unknown>>;
      }
    }
    throw new Error('INVALID_JSON_RESPONSE');
  }

  throw new Error('INVALID_JSON_RESPONSE');
}

function isRetryableError(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  if (
    msg.includes('403') ||
    msg.includes('permission_denied') ||
    msg.includes('api_key_invalid') ||
    msg.includes('404') ||
    msg.includes('not_found') ||
    msg.includes('400') ||
    msg.includes('invalid_argument')
  ) {
    return false;
  }
  return true;
}

async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_resolve, reject) => {
        timer = setTimeout(() => reject(new Error('REQUEST_TIMEOUT')), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function withRetry<T>(fn: () => Promise<T>, maxRetries = 1): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await withTimeout(fn(), 25000);
    } catch (err) {
      lastError = err;
      if (attempt === maxRetries || !isRetryableError(err)) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 400 * Math.pow(2, attempt)));
    }
  }
  throw lastError;
}

function parseGeminiError(err: unknown): { status: number; message: string; code: string } {
  const rawMessage = err instanceof Error ? err.message : String(err);
  const lower = rawMessage.toLowerCase();

  if (lower.includes('403') || lower.includes('permission_denied') || lower.includes('api_key_invalid') || lower.includes('api key')) {
    return {
      status: 403,
      code: 'PERMISSION_DENIED',
      message: 'API 키 권한이 없거나 유료 모델 접근이 제한되어 있습니다. Settings > Secrets에서 API 키를 확인해 주세요.',
    };
  }
  if (lower.includes('429') || lower.includes('resource_exhausted') || lower.includes('quota')) {
    return {
      status: 429,
      code: 'RESOURCE_EXHAUSTED',
      message: '요청 한도를 초과했습니다. 잠시 후 다시 시도해 주세요.',
    };
  }
  if (lower.includes('404') || lower.includes('not_found')) {
    return {
      status: 404,
      code: 'MODEL_NOT_FOUND',
      message: '요청한 AI 모델을 현재 환경에서 사용할 수 없습니다.',
    };
  }
  if (lower.includes('503') || lower.includes('unavailable') || lower.includes('overloaded')) {
    return {
      status: 503,
      code: 'SERVICE_UNAVAILABLE',
      message: 'AI 서버가 일시적으로 혼잡합니다. 잠시 후 다시 시도해 주세요.',
    };
  }
  if (lower.includes('invalid_json_response')) {
    return {
      status: 502,
      code: 'INVALID_JSON_RESPONSE',
      message: 'AI 응답 형식을 해석하지 못했습니다. 다시 시도해 주세요.',
    };
  }
  if (lower.includes('request_timeout')) {
    return {
      status: 504,
      code: 'REQUEST_TIMEOUT',
      message: 'AI 응답 시간이 초과되었습니다. 다시 시도해 주세요.',
    };
  }

  return {
    status: 500,
    code: 'GENERATION_FAILED',
    message: 'AI 콘텐츠 생성 중 일시적인 오류가 발생했습니다. 다시 시도해 주세요.',
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.post('/api/generate-content', async (req: Request, res: Response) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        code: 'API_KEY_MISSING',
        error: 'GEMINI_API_KEY가 설정되어 있지 않습니다. Settings > Secrets 패널에서 API 키를 설정해 주세요.',
      });
      return;
    }

    const body = req.body as {
      days?: CalendarDayInput[];
      topicHint?: string;
      existingQuotes?: string[];
    };

    const days = Array.isArray(body.days) ? body.days : [];
    if (days.length === 0 || days.length > 31) {
      res.status(400).json({
        code: 'INVALID_REQUEST',
        error: '날짜 목록은 1일 이상 31일 이하로 요청해 주세요.',
      });
      return;
    }

    for (const d of days) {
      if (!isValidDateString(d?.date)) {
        res.status(400).json({
          code: 'INVALID_DATE',
          error: '올바른 날짜 형식(YYYY-MM-DD)이 필요합니다.',
        });
        return;
      }
    }

    const topicHint = sanitizeText(body.topicHint, 120);
    const existingQuotes = Array.isArray(body.existingQuotes)
      ? body.existingQuotes.map((q) => sanitizeText(q, 100)).filter(Boolean).slice(0, 20)
      : [];

    const dayListText = days
      .map((d, i) => `${i + 1}. ${d.date} (${d.koreanDateLabel} ${d.weekdayLabel})`)
      .join('\n');

    const avoidanceNote = existingQuotes.length > 0
      ? `\nAvoid repeating or closely paraphrasing these existing quotes:\n- ${existingQuotes.join('\n- ')}`
      : '';

    const topicNote = topicHint
      ? `\nOptional mood/theme preference from user: "${topicHint}"`
      : '';

    const prompt = `당신은 일본 문구점 감성의 아날로그 일력(하루 한 장 떼어 쓰는 일력) 편집자이자 작가입니다.
아래 날짜 목록에 대해 각 날짜마다 서로 겹치지 않는 고유한 주제(일상, 계절, 휴식, 자연, 가족, 관계, 위로, 작은 행복 등)와 구도로 하루 한 장 일력 콘텐츠를 작성해 주세요.

대상 날짜:
${dayListText}
${topicNote}
${avoidanceNote}

각 날짜별 작성 기준:
1. koreanQuote: 한국어 감성 문구. 짧고 여운이 남는 표현(공백 포함 12~34자 내외, 2줄 이내로 자연스럽게 읽히는 문장). 큰따옴표(")를 앞뒤에 붙이지 마세요.
2. japaneseQuote: koreanQuote의 자연스러운 일본어 번역. 일본인이 실제 일상이나 에세이/문구에서 쓰는 부드럽고 자연스러운 구어·문어 표현. 큰따옴표를 붙이지 마세요.
3. essay: 오늘의 짧은 글. 한국어 1~2문장, 공백 포함 정확히 40~70자 내외. 오늘의 문구를 조금 더 깊이 음미하게 만드는 따뜻하고 편안한 문체(설교나 과도한 교훈조 금지).
4. illustrationSubject: 오늘의 문구와 자연스럽게 연결되는 흑백 연필 손그림 일러스트의 구체적인 장면 묘사(영어, 15~30단어). 예: "A small snail with a tiny satchel bag walking slowly along a winding path, black and white graphite pencil sketch on pure white paper, no text". 매일 서로 다른 사물이나 소박한 동물/풍경이 되도록 다양하게 구성하세요.
5. themeKey: 아래 6가지 기본 스케치 키 중 오늘의 분위기/소재와 가장 잘 어울리는 키 1개 선택 (여러 날짜일 경우 가급적 골고루 배분):
   - snail_journey (느림, 출발, 길, 산책, 여행)
   - morning_teacup (아침, 차, 독서, 사색, 여유)
   - sleeping_cat (휴식, 낮잠, 온기, 집, 고요)
   - quiet_bicycle (바람, 나들이, 계절, 계기, 일상)
   - rainy_umbrella (비, 기다림, 변화, 작은 용기, 새)
   - autumn_bench (기억, 계절, 쉼터, 관계, 시간)

반드시 입력된 날짜 개수(${days.length}개)와 순서를 정확히 지켜 JSON 배열로 응답하세요.`;

    try {
      const parsed = await withRetry(async () => {
        const response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: {
            thinkingConfig: {
              thinkingLevel: ThinkingLevel.LOW,
            },
            systemInstruction:
              'You are a poetic Korean & Japanese stationery calendar editor. Output strictly valid JSON matching the schema. Never include quotation marks wrapping the quote text.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  date: { type: Type.STRING },
                  koreanQuote: { type: Type.STRING },
                  japaneseQuote: { type: Type.STRING },
                  essay: { type: Type.STRING },
                  illustrationSubject: { type: Type.STRING },
                  themeKey: { type: Type.STRING },
                },
                required: [
                  'date',
                  'koreanQuote',
                  'japaneseQuote',
                  'essay',
                  'illustrationSubject',
                  'themeKey',
                ],
              },
            },
          },
        });

        const rawText = (response.text ?? '').trim();
        if (!rawText) {
          throw new Error('INVALID_JSON_RESPONSE');
        }
        return extractJsonArray(rawText);
      }, 1);

      const normalized = days.map((day, idx) => {
        const match = parsed.find((item) => item.date === day.date) ?? parsed[idx] ?? {};
        return {
          date: day.date,
          koreanQuote: sanitizeText(match.koreanQuote, 120) || '오늘의 속도로 천천히 걸어가도 괜찮아요.',
          japaneseQuote: sanitizeText(match.japaneseQuote, 140) || '今日のペースで、ゆっくり歩いていけば大丈夫。',
          essay:
            sanitizeText(match.essay, 180) ||
            '남들의 걸음에 맞추느라 숨 가쁠 때면 잠시 멈춰 서서 내 호흡을 돌아보세요. 그 쉼표가 오늘을 더 단단하게 만들어 줍니다.',
          illustrationSubject:
            sanitizeText(match.illustrationSubject, 260) ||
            'Minimalist black and white graphite pencil sketch of a warm teacup beside a small notebook on pure white paper, no text',
          themeKey: pickThemeKey(match.themeKey, idx),
        };
      });

      res.json({ items: normalized });
    } catch (err) {
      console.error('[generate-content error]', err);
      const info = parseGeminiError(err);
      res.status(info.status).json({
        code: info.code,
        error: info.message,
      });
    }
  });

  app.post('/api/generate-illustration', async (req: Request, res: Response) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        code: 'API_KEY_MISSING',
        error: 'GEMINI_API_KEY가 설정되어 있지 않습니다. Settings > Secrets 패널에서 API 키를 설정해 주세요.',
      });
      return;
    }

    const body = req.body as {
      koreanQuote?: string;
      illustrationSubject?: string;
    };

    const koreanQuote = sanitizeText(body.koreanQuote, 120);
    const subject = sanitizeText(body.illustrationSubject, 300);

    if (!subject && !koreanQuote) {
      res.status(400).json({
        code: 'INVALID_REQUEST',
        error: '일러스트 설명이나 문구가 필요합니다.',
      });
      return;
    }

    const imagePrompt = `Minimalist hand-drawn black and white graphite pencil sketch on a pure clean white paper background.
Subject: ${subject || `A gentle poetic everyday scene representing "${koreanQuote}"`}.
Style: Authentic Japanese stationery tear-off calendar illustration, somewhere between a warm picture book and a daily calendar vignette. Natural rough hand-sketched pencil lines, soft cross-hatching, cozy and humble mood.
Strict rules: Strictly monochrome black and grey pencil on pure white (#FFFFFF) background with generous whitespace around the subject. NO color, NO text, NO letters, NO numbers, NO watermarks, NO borders, NO frames.`;

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-3.1-flash-lite-image',
        contents: {
          parts: [{ text: imagePrompt }],
        },
        config: {
          imageConfig: {
            aspectRatio: '4:3',
          },
        },
      });

      const parts = response.candidates?.[0]?.content?.parts ?? [];
      let dataUrl = '';
      for (const part of parts) {
        if (part.inlineData?.data) {
          const mime = part.inlineData.mimeType ?? 'image/png';
          dataUrl = `data:${mime};base64,${part.inlineData.data}`;
          break;
        }
      }

      if (!dataUrl) {
        res.status(502).json({
          code: 'NO_IMAGE_RETURNED',
          error: '이미지 데이터를 받지 못했습니다. 다시 시도해 주세요.',
        });
        return;
      }

      res.json({ imageUrl: dataUrl });
    } catch (err) {
      const info = parseGeminiError(err);
      res.status(info.status).json({
        code: info.code,
        error: info.message,
      });
    }
  });

  app.all('/api/*', (_req: Request, res: Response) => {
    res.status(404).json({
      code: 'API_ROUTE_NOT_FOUND',
      error: '요청한 API 경로를 찾을 수 없습니다.',
    });
  });

  if (IS_PROD) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
