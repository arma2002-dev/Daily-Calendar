import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Maximize2, ZoomIn, ZoomOut } from 'lucide-react';
import type { CalendarLayoutSettings, CalendarPageData } from '../types/calendar';
import {
  A4CalendarSheet,
  A4_HEIGHT_PX,
  A4_WIDTH_PX,
} from './A4CalendarSheet';
import { formatKoreanDateAndWeekday } from '../utils/dateUtils';

interface PreviewCanvasProps {
  pages: CalendarPageData[];
  activeIndex: number;
  onSelectIndex: (idx: number) => void;
  layout: CalendarLayoutSettings;
}

export function PreviewCanvas({
  pages,
  activeIndex,
  onSelectIndex,
  layout,
}: PreviewCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [fitScale, setFitScale] = useState(0.68);
  const [zoomMultiplier, setZoomMultiplier] = useState<number | 'fit'>('fit');

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateFitScale = () => {
      const rect = el.getBoundingClientRect();
      const availWidth = Math.max(240, rect.width - 48);
      const availHeight = Math.max(320, rect.height - 48);
      const scaleW = availWidth / A4_WIDTH_PX;
      const scaleH = availHeight / A4_HEIGHT_PX;
      const next = Math.min(scaleW, scaleH, 1.0);
      setFitScale(Number(Math.max(0.28, next).toFixed(3)));
    };

    updateFitScale();
    const observer = new ResizeObserver(updateFitScale);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const effectiveScale =
    zoomMultiplier === 'fit' ? fitScale : zoomMultiplier;

  const activePage = pages[activeIndex] ?? pages[0];
  const dateInfo = formatKoreanDateAndWeekday(activePage.date);

  const handleZoomIn = () => {
    const base = effectiveScale;
    setZoomMultiplier(Math.min(1.3, Number((base + 0.1).toFixed(2))));
  };

  const handleZoomOut = () => {
    const base = effectiveScale;
    setZoomMultiplier(Math.max(0.3, Number((base - 0.1).toFixed(2))));
  };

  return (
    <section
      className="flex-1 min-w-0 bg-[#ecece8] flex flex-col lg:h-[calc(100vh-56px)]"
      aria-label="A4 일력 미리보기 영역"
    >
      {/* 미리보기 상단 툴바 */}
      <div className="h-12 px-4 sm:px-6 border-b border-[#deded9] bg-[#f4f4f1] flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          {pages.length > 1 ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="이전 날짜"
                disabled={activeIndex <= 0}
                onClick={() => onSelectIndex(activeIndex - 1)}
                className="w-8 h-8 rounded-md bg-white border border-[#d4d4d0] flex items-center justify-center text-[#18181b] disabled:opacity-40 hover:bg-[#fafaf8] transition-colors"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              </button>
              <span className="text-xs font-medium text-[#18181b] px-2 tabular-nums whitespace-nowrap">
                {dateInfo.fullLabel} ({activeIndex + 1} / {pages.length})
              </span>
              <button
                type="button"
                aria-label="다음 날짜"
                disabled={activeIndex >= pages.length - 1}
                onClick={() => onSelectIndex(activeIndex + 1)}
                className="w-8 h-8 rounded-md bg-white border border-[#d4d4d0] flex items-center justify-center text-[#18181b] disabled:opacity-40 hover:bg-[#fafaf8] transition-colors"
              >
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-xs text-[#52525b] truncate">
              <span className="font-medium text-[#18181b] tabular-nums">{dateInfo.fullLabel}</span>
              <span aria-hidden="true">·</span>
              <span>A4 세로형 (210 × 297mm)</span>
            </div>
          )}
        </div>

        {/* 확대/축소 컨트롤 */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            aria-label="축소"
            onClick={handleZoomOut}
            className="w-8 h-8 rounded-md bg-white border border-[#d4d4d0] flex items-center justify-center text-[#18181b] hover:bg-[#fafaf8] transition-colors"
          >
            <ZoomOut className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <span className="w-12 text-center text-xs font-medium text-[#3f3f46] tabular-nums">
            {Math.round(effectiveScale * 100)}%
          </span>
          <button
            type="button"
            aria-label="확대"
            onClick={handleZoomIn}
            className="w-8 h-8 rounded-md bg-white border border-[#d4d4d0] flex items-center justify-center text-[#18181b] hover:bg-[#fafaf8] transition-colors"
          >
            <ZoomIn className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setZoomMultiplier('fit')}
            className={`h-8 px-2.5 ml-1 rounded-md border text-xs font-medium inline-flex items-center gap-1 transition-colors whitespace-nowrap ${
              zoomMultiplier === 'fit'
                ? 'bg-[#18181b] text-white border-[#18181b]'
                : 'bg-white text-[#18181b] border-[#d4d4d0] hover:bg-[#fafaf8]'
            }`}
          >
            <Maximize2 className="w-3 h-3" aria-hidden="true" />
            <span>화면 맞춤</span>
          </button>
        </div>
      </div>

      {/* 실제 A4 종이 미리보기 스테이지 */}
      <div
        ref={containerRef}
        className="flex-1 overflow-auto p-6 flex items-start justify-center"
      >
        <div
          className="shrink-0 relative"
          style={{
            width: `${Math.round(A4_WIDTH_PX * effectiveScale)}px`,
            height: `${Math.round(A4_HEIGHT_PX * effectiveScale)}px`,
          }}
        >
          <div
            className="origin-top-left bg-white border border-[#deded9]"
            style={{
              width: `${A4_WIDTH_PX}px`,
              height: `${A4_HEIGHT_PX}px`,
              transform: `scale(${effectiveScale})`,
              boxShadow: '0 18px 42px -18px rgba(0, 0, 0, 0.16), 0 2px 6px rgba(0, 0, 0, 0.04)',
            }}
          >
            <A4CalendarSheet page={activePage} layout={layout} />
          </div>
        </div>
      </div>
    </section>
  );
}
