import { GoogleGenAI } from '@google/genai';

interface ApiRequest {
  method?: string;
  body?: unknown;
}

interface ApiResponse {
  status(code: number): ApiResponse;
  json(body: unknown): void;
  setHeader(name: string, value: string): void;
  end(): void;
}

function sanitizeText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function parseGeminiError(err: unknown): { status: number; message: string; code: string } {
  const rawMessage = err instanceof Error ? err.message : String(err);
  const lower = rawMessage.toLowerCase();

  if (lower.includes('403') || lower.includes('permission_denied') || lower.includes('api_key_invalid') || lower.includes('api key')) {
    return {
      status: 403,
      code: 'PERMISSION_DENIED',
      message: 'API 키 권한이 없거나 유료 이미지 모델 접근이 제한되어 있습니다. 환경 변수(GEMINI_API_KEY)를 확인해 주세요.',
    };
  }
  if (lower.includes('429') || lower.includes('resource_exhausted') || lower.includes('quota')) {
    return {
      status: 429,
      code: 'RESOURCE_EXHAUSTED',
      message: '요청 한도 또는 유료 이미지 모델 할당량을 초과했습니다. 기본 연필 스케치를 선택하거나 직접 이미지를 업로드해 보세요.',
    };
  }
  if (lower.includes('404') || lower.includes('not_found')) {
    return {
      status: 404,
      code: 'MODEL_NOT_FOUND',
      message: '요청한 이미지 생성 모델을 현재 환경에서 사용할 수 없습니다.',
    };
  }

  return {
    status: 500,
    code: 'IMAGE_GENERATION_FAILED',
    message: 'AI 일러스트 생성 중 일시적인 오류가 발생했습니다. 다시 시도해 주세요.',
  };
}

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (req.method === 'OPTIONS') {
    res.setHeader('Allow', 'POST, OPTIONS');
    res.status(204).end();
    return;
  }

  if (req.method !== 'POST') {
    res.status(405).json({
      code: 'METHOD_NOT_ALLOWED',
      error: 'POST 요청만 지원합니다.',
    });
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    res.status(503).json({
      code: 'API_KEY_MISSING',
      error:
        'GEMINI_API_KEY 환경 변수가 설정되어 있지 않습니다. 호스팅 환경 변수(Vercel Environment Variables 또는 Settings > Secrets)에 GEMINI_API_KEY를 설정해 주세요.',
    });
    return;
  }

  let parsedBody: {
    koreanQuote?: string;
    illustrationSubject?: string;
  } = {};

  try {
    if (typeof req.body === 'string') {
      parsedBody = JSON.parse(req.body) as typeof parsedBody;
    } else if (req.body && typeof req.body === 'object') {
      parsedBody = req.body as typeof parsedBody;
    }
  } catch {
    res.status(400).json({
      code: 'INVALID_JSON_BODY',
      error: '요청 본문 형식이 올바르지 않습니다.',
    });
    return;
  }

  const koreanQuote = sanitizeText(parsedBody.koreanQuote, 120);
  const subject = sanitizeText(parsedBody.illustrationSubject, 300);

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

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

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

    res.status(200).json({ imageUrl: dataUrl });
  } catch (err) {
    console.error('[api/generate-illustration error]', err);
    const info = parseGeminiError(err);
    res.status(info.status).json({
      code: info.code,
      error: info.message,
    });
  }
}
