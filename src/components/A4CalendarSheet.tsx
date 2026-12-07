import { useState, useEffect } from 'react';
import type { CalendarLayoutSettings, CalendarPageData } from '../types/calendar';
import { formatKoreanDateAndWeekday } from '../utils/dateUtils';
import { shouldTrimSketchEdge } from '../data/sketches';

interface A4CalendarSheetProps {
  page: CalendarPageData;
  layout: CalendarLayoutSettings;
  isPrintMode?: boolean;
}

// Fixed A4 96dpi dimensions (210mm x 297mm -> 794px x 1123px)
export const A4_WIDTH_PX = 794;
export const A4_HEIGHT_PX = 1123;

export function A4CalendarSheet({
  page,
  layout,
  isPrintMode = false,
}: A4CalendarSheetProps) {
  const [imageError, setImageError] = useState(false);

  useEffect(() => {
    setImageError(false);
  }, [page.illustrationUrl]);

  const dateInfo = formatKoreanDateAndWeekday(page.date);
  const trimEdge = shouldTrimSketchEdge(page.illustrationUrl);

  const quoteFontClass =
    layout.quoteFont === 'brush'
      ? 'font-calendar-brush'
      : 'font-calendar-serif-kr';

  const alignClass =
    layout.textAlign === 'left'
      ? 'text-left items-start'
      : layout.textAlign === 'right'
        ? 'text-right items-end'
        : 'text-center items-center';

  const memoHeightPx = Math.round((A4_HEIGHT_PX * layout.memoHeightPct) / 100);

  return (
    <article
      className="bg-white text-[#111111] select-none overflow-hidden flex flex-col justify-between"
      style={{
        width: isPrintMode ? '210mm' : `${A4_WIDTH_PX}px`,
        height: isPrintMode ? '297mm' : `${A4_HEIGHT_PX}px`,
        padding: isPrintMode ? '13mm 16mm 12mm 16mm' : '48px 60px 44px 60px',
        boxSizing: 'border-box',
      }}
      aria-label={`${dateInfo.fullLabel} 일력 페이지`}
    >
      {/* 1. 날짜 및 요일 (오른쪽 상단, 굵은 고딕체) */}
      <header className="w-full flex justify-end shrink-0 mb-5">
        <time
          dateTime={page.date}
          className="font-calendar-gothic font-bold text-[#111111] tracking-[-0.02em] tabular-nums"
          style={{ fontSize: '21px', lineHeight: 1.2 }}
        >
          {dateInfo.fullLabel}
        </time>
      </header>

      {/* 2 & 3. 오늘의 감성 문구 + 일본어 번역 */}
      <section className={`w-full flex flex-col shrink-0 ${alignClass}`}>
        <h1
          className={`${quoteFontClass} text-[#0f0f0f] font-normal tracking-[-0.01em] whitespace-pre-wrap break-keep max-w-[650px]`}
          style={{
            fontSize: `${layout.quoteSize}px`,
            lineHeight: layout.quoteFont === 'brush' ? 1.24 : 1.38,
            textWrap: 'balance',
          }}
        >
          {page.koreanQuote}
        </h1>

        <p
          className="font-calendar-serif-jp text-[#262626] font-normal mt-3 whitespace-pre-wrap break-keep max-w-[600px]"
          style={{
            fontSize: `${layout.japaneseSize}px`,
            lineHeight: 1.5,
            letterSpacing: '0.02em',
          }}
        >
          {page.japaneseQuote}
        </p>
      </section>

      {/* 4. 오늘의 일러스트 (중앙 최대 면적, 흑백 연필 스케치) */}
      <section className="w-full flex-1 min-h-0 flex items-center justify-center my-3 overflow-hidden">
        {!imageError && page.illustrationUrl ? (
          <div
            className="w-full h-full flex items-center justify-center overflow-hidden"
            style={{
              maxHeight: '420px',
              maxWidth: '620px',
            }}
          >
            <img
              src={page.illustrationUrl}
              alt={page.illustrationSubject || page.koreanQuote}
              referrerPolicy="no-referrer"
              onError={() => setImageError(true)}
              className="max-w-full max-h-full object-contain pointer-events-none"
              style={{
                filter: 'grayscale(100%) contrast(1.12) brightness(1.06)',
                mixBlendMode: 'multiply',
                transform: `scale(${(layout.illustrationScale / 100) * (trimEdge ? 1.15 : 1)})`,
                clipPath: trimEdge ? 'inset(10% 10% 10% 10%)' : undefined,
              }}
            />
          </div>
        ) : (
          <div className="w-full max-w-[440px] h-[260px] flex flex-col items-center justify-center border border-dashed border-[#d4d4d4] bg-white text-[#666666] px-6 text-center">
            <svg
              width="64"
              height="64"
              viewBox="0 0 64 64"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.2"
              className="mb-3 text-[#444444]"
              aria-hidden="true"
            >
              <path d="M12 46c10-12 20-12 30 0" />
              <circle cx="44" cy="22" r="5" />
              <path d="M8 50h48" />
            </svg>
            <p className="font-calendar-serif-kr text-sm text-[#444444] leading-relaxed">
              {page.illustrationSubject || '일러스트를 불러올 수 없습니다.'}
            </p>
          </div>
        )}
      </section>

      {/* 5. 오늘의 짧은 글 (일러스트 아래, 40~70자 내외) */}
      <section className={`w-full flex flex-col shrink-0 mb-5 ${alignClass}`}>
        <p
          className="font-calendar-serif-kr text-[#1c1c1c] font-normal whitespace-pre-wrap break-keep max-w-[600px]"
          style={{
            fontSize: `${layout.essaySize}px`,
            lineHeight: 1.68,
            letterSpacing: '-0.005em',
          }}
        >
          {page.essay}
        </p>
      </section>

      {/* 6. MEMO 영역 (하단 약 15%, 얇은 검정 테두리 직사각형, 순백색 내부) */}
      <footer className="w-full shrink-0">
        <div
          className="w-full border border-[#1a1a1a] bg-white px-3.5 py-2.5 flex flex-col justify-start"
          style={{
            height: isPrintMode
              ? `${Math.round((297 * layout.memoHeightPct) / 100)}mm`
              : `${memoHeightPx}px`,
          }}
        >
          <span
            className="font-calendar-gothic font-bold text-[#1a1a1a] tracking-[0.14em]"
            style={{ fontSize: '11px', lineHeight: 1 }}
          >
            MEMO
          </span>
        </div>
      </footer>
    </article>
  );
}
