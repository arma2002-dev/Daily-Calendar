import { useCallback, useMemo, useRef, useState } from 'react';
import { Download, Eye, SlidersHorizontal } from 'lucide-react';
import {
  DEFAULT_LAYOUT_SETTINGS,
  type CalendarLayoutSettings,
  type CalendarPageData,
  type ThemeKey,
} from './types/calendar';
import {
  INITIAL_SAMPLE_PAGE,
  SKETCH_LIBRARY,
  getSketchByKey,
} from './data/sketches';
import { formatKoreanDateAndWeekday, getDateRangeArray } from './utils/dateUtils';
import { exportSheetsToPdf } from './utils/pdfExport';
import { A4CalendarSheet, A4_HEIGHT_PX, A4_WIDTH_PX } from './components/A4CalendarSheet';
import { ControlPanel, type GenerationMode } from './components/ControlPanel';
import { PreviewCanvas } from './components/PreviewCanvas';

function createDefaultPageForDate(date: string, index: number): CalendarPageData {
  if (date === INITIAL_SAMPLE_PAGE.date) {
    return { ...INITIAL_SAMPLE_PAGE };
  }
  const sketch = SKETCH_LIBRARY[index % SKETCH_LIBRARY.length];
  return {
    date,
    koreanQuote: '오늘이라는 하루에 조용히 숨을 고르는 시간을 선물해 보세요.',
    japaneseQuote: '今日という一日に、静かに深呼吸する時間を贈ってみよう。',
    essay:
      '서두르지 않아도 하루는 충분히 빛납니다. 마음 한쪽에 작은 여백을 남기며 오늘만의 속도를 지켜 보세요.',
    illustrationUrl: sketch.url,
    illustrationSubject: sketch.subject,
    themeKey: sketch.key,
  };
}

export default function App() {
  const [mode, setMode] = useState<GenerationMode>('single');
  const [singleDate, setSingleDate] = useState<string>(INITIAL_SAMPLE_PAGE.date);
  const [rangeStart, setRangeStart] = useState<string>('2026-12-07');
  const [rangeEnd, setRangeEnd] = useState<string>('2026-12-11');
  const [activeRangeDate, setActiveRangeDate] = useState<string>('2026-12-07');

  // Store customized/generated pages keyed by YYYY-MM-DD so edits persist across mode switches
  const [pagesByDate, setPagesByDate] = useState<Record<string, CalendarPageData>>({
    [INITIAL_SAMPLE_PAGE.date]: { ...INITIAL_SAMPLE_PAGE },
  });

  const [layout, setLayout] = useState<CalendarLayoutSettings>(DEFAULT_LAYOUT_SETTINGS);
  const [topicHint, setTopicHint] = useState<string>('');

  const [isGeneratingContent, setIsGeneratingContent] = useState(false);
  const [contentProgressText, setContentProgressText] = useState<string | null>(null);
  const [contentError, setContentError] = useState<string | null>(null);

  const [isGeneratingImage, setIsGeneratingImage] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);

  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [pdfProgressText, setPdfProgressText] = useState<string | null>(null);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [pdfTargetMode, setPdfTargetMode] = useState<'single' | 'all'>('single');

  const [mobileTab, setMobileTab] = useState<'editor' | 'preview'>('editor');

  const exportStageRef = useRef<HTMLDivElement>(null);

  const activeDateList = useMemo(() => {
    if (mode === 'single') {
      return [singleDate];
    }
    return getDateRangeArray(rangeStart, rangeEnd, 31);
  }, [mode, singleDate, rangeStart, rangeEnd]);

  const activePages = useMemo<CalendarPageData[]>(() => {
    return activeDateList.map((dateStr, idx) => {
      return pagesByDate[dateStr] ?? createDefaultPageForDate(dateStr, idx);
    });
  }, [activeDateList, pagesByDate]);

  const currentActiveDate = useMemo(() => {
    if (mode === 'single') return singleDate;
    if (activeDateList.includes(activeRangeDate)) return activeRangeDate;
    return activeDateList[0] ?? singleDate;
  }, [mode, singleDate, activeRangeDate, activeDateList]);

  const activeIndex = Math.max(
    0,
    activePages.findIndex((p) => p.date === currentActiveDate)
  );
  const activePage = activePages[activeIndex] ?? activePages[0];

  const handleUpdateActivePage = useCallback(
    (patch: Partial<CalendarPageData>) => {
      setPagesByDate((prev) => {
        const base =
          prev[currentActiveDate] ??
          createDefaultPageForDate(currentActiveDate, activeIndex);
        return {
          ...prev,
          [currentActiveDate]: {
            ...base,
            ...patch,
            date: currentActiveDate,
          },
        };
      });
    },
    [currentActiveDate, activeIndex]
  );

  const handleUpdateLayout = useCallback(
    (patch: Partial<CalendarLayoutSettings>) => {
      setLayout((prev) => ({ ...prev, ...patch }));
    },
    []
  );

  const handleSingleDateChange = useCallback((nextDate: string) => {
    setSingleDate(nextDate);
    setContentError(null);
    setImageError(null);
  }, []);

  const handleRangeChange = useCallback((start: string, end: string) => {
    setRangeStart(start);
    setRangeEnd(end);
    const list = getDateRangeArray(start, end, 31);
    if (!list.includes(activeRangeDate)) {
      setActiveRangeDate(list[0] ?? start);
    }
    setContentError(null);
    setImageError(null);
  }, [activeRangeDate]);

  const handleResetToSample = useCallback(() => {
    setMode('single');
    setSingleDate(INITIAL_SAMPLE_PAGE.date);
    setPagesByDate((prev) => ({
      ...prev,
      [INITIAL_SAMPLE_PAGE.date]: { ...INITIAL_SAMPLE_PAGE },
    }));
    setLayout(DEFAULT_LAYOUT_SETTINGS);
    setContentError(null);
    setImageError(null);
    setPdfError(null);
  }, []);

  const handleGenerateContent = useCallback(
    async (onlyActiveDay = false) => {
      const targetDates = onlyActiveDay ? [currentActiveDate] : activeDateList;
      if (targetDates.length === 0) return;

      setIsGeneratingContent(true);
      setContentError(null);

      try {
        // Process in chunks of up to 10 days for speed and reliability
        const chunkSize = 10;
        const collectedQuotes: string[] = [];

        for (let offset = 0; offset < targetDates.length; offset += chunkSize) {
          const chunk = targetDates.slice(offset, offset + chunkSize);
          setContentProgressText(
            targetDates.length > 1
              ? `${Math.min(offset + chunk.length, targetDates.length)} / ${targetDates.length}일 생성 중...`
              : '문구와 에세이 생성 중...'
          );

          const payloadDays = chunk.map((d) => {
            const parsed = formatKoreanDateAndWeekday(d);
            return {
              date: d,
              koreanDateLabel: parsed.monthDay,
              weekdayLabel: parsed.weekday,
            };
          });

          const res = await fetch('/api/generate-content', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              days: payloadDays,
              topicHint,
              existingQuotes: collectedQuotes,
            }),
          });

          const rawBody = await res.text();
          let data: {
            items?: Array<{
              date: string;
              koreanQuote: string;
              japaneseQuote: string;
              essay: string;
              illustrationSubject: string;
              themeKey: ThemeKey;
            }>;
            error?: string;
          } = {};

          try {
            data = JSON.parse(rawBody);
          } catch {
            if (res.status === 404) {
              throw new Error(
                `현재 접속한 주소(${window.location.hostname})에서는 백엔드 API 서버(/api/generate-content)가 실행되고 있지 않습니다 (404). 개발 미리보기(ais-dev) 환경에서 실행하거나, 풀스택 서버(node server.ts)가 포함된 환경인지 확인해 주세요.`
              );
            }
            throw new Error(
              res.ok
                ? '서버 응답 형식이 올바르지 않습니다.'
                : `서버 응답 오류 (${res.status}). 잠시 후 다시 시도해 주세요.`
            );
          }

          if (!res.ok || !data.items) {
            throw new Error(data.error || '콘텐츠 생성에 실패했습니다.');
          }

          setPagesByDate((prev) => {
            const next = { ...prev };
            for (const item of data.items ?? []) {
              collectedQuotes.push(item.koreanQuote);
              const matchedSketch = getSketchByKey(item.themeKey);
              const existing = prev[item.date];
              next[item.date] = {
                date: item.date,
                koreanQuote: item.koreanQuote,
                japaneseQuote: item.japaneseQuote,
                essay: item.essay,
                illustrationSubject: item.illustrationSubject,
                themeKey: item.themeKey,
                illustrationUrl: existing?.isCustomUpload
                  ? existing.illustrationUrl
                  : matchedSketch.url,
                isCustomUpload: existing?.isCustomUpload,
              };
            }
            return next;
          });
        }
      } catch (err) {
        setContentError(
          err instanceof Error
            ? err.message
            : '콘텐츠 생성 중 오류가 발생했습니다.'
        );
      } finally {
        setIsGeneratingContent(false);
        setContentProgressText(null);
      }
    },
    [activeDateList, currentActiveDate, topicHint]
  );

  const handleGenerateIllustration = useCallback(async () => {
    setIsGeneratingImage(true);
    setImageError(null);

    try {
      const res = await fetch('/api/generate-illustration', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          koreanQuote: activePage.koreanQuote,
          illustrationSubject: activePage.illustrationSubject,
        }),
      });

      const rawBody = await res.text();
      let data: { imageUrl?: string; error?: string } = {};
      try {
        data = JSON.parse(rawBody);
      } catch {
        throw new Error(
          res.ok
            ? '이미지 응답 형식이 올바르지 않습니다.'
            : `이미지 생성 서버 오류 (${res.status}). 다시 시도해 주세요.`
        );
      }
      if (!res.ok || !data.imageUrl) {
        throw new Error(
          data.error || '이미지 생성 모델을 사용할 수 없습니다.'
        );
      }

      handleUpdateActivePage({
        illustrationUrl: data.imageUrl,
        isCustomUpload: true,
      });
    } catch (err) {
      setImageError(
        err instanceof Error
          ? err.message
          : 'AI 일러스트 생성 중 오류가 발생했습니다.'
      );
    } finally {
      setIsGeneratingImage(false);
    }
  }, [activePage.koreanQuote, activePage.illustrationSubject, handleUpdateActivePage]);

  const runPdfExport = useCallback(
    async (target: 'single' | 'all') => {
      setPdfTargetMode(target);
      setIsExportingPdf(true);
      setPdfError(null);
      setPdfProgressText('PDF 준비 중...');

      // Wait for React state flush and paint frame before capturing hidden stage
      await new Promise((resolve) => setTimeout(resolve, 100));
      await new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve(undefined)))
      );

      try {
        const container = exportStageRef.current;
        if (!container) {
          throw new Error('PDF 내보내기 영역을 찾을 수 없습니다.');
        }

        const filename =
          target === 'all' && activePages.length > 1
            ? `일력_${activePages[0].date}_외_${activePages.length - 1}일.pdf`
            : `일력_${activePage.date}.pdf`;

        await exportSheetsToPdf({
          container,
          filename,
          onProgress: (current, total) => {
            setPdfProgressText(
              total > 1 ? `PDF 생성 중 (${current}/${total})` : 'PDF 생성 중...'
            );
          },
        });
      } catch (err) {
        setPdfError(
          err instanceof Error
            ? err.message
            : 'PDF 저장 중 오류가 발생했습니다. 브라우저 인쇄(PDF로 저장)를 이용해 주세요.'
        );
      } finally {
        setIsExportingPdf(false);
        setPdfProgressText(null);
      }
    },
    [activePages, activePage.date]
  );

  const handlePrint = useCallback(() => {
    window.print();
  }, []);

  const pagesToExport = pdfTargetMode === 'all' ? activePages : [activePage];

  return (
    <div className="min-h-screen flex flex-col bg-[#f4f4f1] text-[#18181b]">
      {/* 상단 3영역 헤더 (인쇄 시 숨김) */}
      <header className="no-print h-14 px-5 bg-white border-b border-[#e4e4e0] flex items-center justify-between gap-8 shrink-0">
        <a
          href="/"
          className="text-base font-bold tracking-tight text-[#18181b] whitespace-nowrap shrink-0"
        >
          하루 한 장 감성 일력
        </a>

        <div className="hidden md:flex items-center gap-6 text-xs text-[#52525b] whitespace-nowrap">
          <span>A4 세로형 (210 × 297mm)</span>
          <span aria-hidden="true">·</span>
          <span>
            {mode === 'range' && activePages.length > 1
              ? `${activePages.length}일 묶음 편집 중`
              : '하루 한 장 편집 중'}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={isExportingPdf}
            onClick={() =>
              runPdfExport(mode === 'range' && activePages.length > 1 ? 'all' : 'single')
            }
            className="h-9 px-3.5 bg-[#18181b] hover:bg-[#27272a] disabled:bg-[#71717a] text-white text-xs font-medium rounded-lg inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {mode === 'range' && activePages.length > 1 ? '전체 PDF 저장' : 'PDF 저장'}
            </span>
          </button>
        </div>
      </header>

      {/* 모바일 전용 탭 전환 (편집 / 미리보기) */}
      <div className="no-print lg:hidden grid grid-cols-2 border-b border-[#e4e4e0] bg-white shrink-0">
        <button
          type="button"
          onClick={() => setMobileTab('editor')}
          className={`h-11 text-xs font-medium inline-flex items-center justify-center gap-1.5 border-b-2 transition-colors ${
            mobileTab === 'editor'
              ? 'border-[#18181b] text-[#18181b]'
              : 'border-transparent text-[#71717a]'
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
          <span>편집 및 설정</span>
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('preview')}
          className={`h-11 text-xs font-medium inline-flex items-center justify-center gap-1.5 border-b-2 transition-colors ${
            mobileTab === 'preview'
              ? 'border-[#18181b] text-[#18181b]'
              : 'border-transparent text-[#71717a]'
          }`}
        >
          <Eye className="w-3.5 h-3.5" aria-hidden="true" />
          <span>A4 미리보기</span>
        </button>
      </div>

      {/* 메인 2분할 작업 공간 (인쇄 시 숨김) */}
      <main className="no-print flex-1 flex flex-col lg:flex-row min-h-0">
        <div className={mobileTab === 'editor' ? 'block lg:block' : 'hidden lg:block'}>
          <ControlPanel
            mode={mode}
            onModeChange={setMode}
            singleDate={singleDate}
            onSingleDateChange={handleSingleDateChange}
            rangeStart={rangeStart}
            rangeEnd={rangeEnd}
            onRangeChange={handleRangeChange}
            pages={activePages}
            activeDate={currentActiveDate}
            onSelectActiveDate={setActiveRangeDate}
            activePage={activePage}
            onUpdateActivePage={handleUpdateActivePage}
            layout={layout}
            onUpdateLayout={handleUpdateLayout}
            topicHint={topicHint}
            onTopicHintChange={setTopicHint}
            isGeneratingContent={isGeneratingContent}
            contentProgressText={contentProgressText}
            contentError={contentError}
            onGenerateContent={handleGenerateContent}
            isGeneratingImage={isGeneratingImage}
            imageError={imageError}
            onGenerateIllustration={handleGenerateIllustration}
            isExportingPdf={isExportingPdf}
            pdfProgressText={pdfProgressText}
            pdfError={pdfError}
            onExportSinglePdf={() => runPdfExport('single')}
            onExportAllPdf={() => runPdfExport('all')}
            onPrint={handlePrint}
            onResetToSample={handleResetToSample}
          />
        </div>

        <div
          className={`flex-1 min-w-0 flex ${
            mobileTab === 'preview' ? 'flex' : 'hidden lg:flex'
          }`}
        >
          <PreviewCanvas
            pages={activePages}
            activeIndex={activeIndex}
            onSelectIndex={(idx) => {
              const target = activePages[idx];
              if (target) setActiveRangeDate(target.date);
            }}
            layout={layout}
          />
        </div>
      </main>

      {/* PDF 캡처용 숨김 스테이지 (고정 A4 794x1123 px, 인쇄 시 제외) */}
      <div
        ref={exportStageRef}
        aria-hidden="true"
        className="no-print fixed top-0 pointer-events-none select-none"
        style={{
          left: '-9999px',
          width: `${A4_WIDTH_PX}px`,
        }}
      >
        {pagesToExport.map((page) => (
          <div
            key={`export-${page.date}`}
            data-pdf-sheet="true"
            style={{
              width: `${A4_WIDTH_PX}px`,
              height: `${A4_HEIGHT_PX}px`,
              backgroundColor: '#ffffff',
            }}
          >
            <A4CalendarSheet page={page} layout={layout} />
          </div>
        ))}
      </div>

      {/* 브라우저 네이티브 A4 인쇄 전용 컨테이너 (화면에서는 숨김, 인쇄 시에만 1페이지씩 분리 출력) */}
      <div className="print-only-container" aria-hidden="true">
        {activePages.map((page) => (
          <div key={`print-${page.date}`} className="print-page-wrapper">
            <A4CalendarSheet page={page} layout={layout} isPrintMode />
          </div>
        ))}
      </div>
    </div>
  );
}
