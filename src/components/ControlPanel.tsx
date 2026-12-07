import { useRef } from 'react';
import type { ChangeEvent } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Calendar,
  Download,
  ImagePlus,
  Loader2,
  Printer,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Upload,
} from 'lucide-react';
import type {
  CalendarLayoutSettings,
  CalendarPageData,
  QuoteFontOption,
  TextAlignOption,
} from '../types/calendar';
import { DEFAULT_LAYOUT_SETTINGS } from '../types/calendar';
import { SKETCH_LIBRARY } from '../data/sketches';
import {
  formatDateString,
  formatKoreanDateAndWeekday,
  getDaysInMonth,
  parseDateParts,
} from '../utils/dateUtils';

export type GenerationMode = 'single' | 'range';

interface ControlPanelProps {
  mode: GenerationMode;
  onModeChange: (mode: GenerationMode) => void;
  singleDate: string;
  onSingleDateChange: (date: string) => void;
  rangeStart: string;
  rangeEnd: string;
  onRangeChange: (start: string, end: string) => void;
  pages: CalendarPageData[];
  activeDate: string;
  onSelectActiveDate: (date: string) => void;
  activePage: CalendarPageData;
  onUpdateActivePage: (patch: Partial<CalendarPageData>) => void;
  layout: CalendarLayoutSettings;
  onUpdateLayout: (patch: Partial<CalendarLayoutSettings>) => void;
  topicHint: string;
  onTopicHintChange: (value: string) => void;
  isGeneratingContent: boolean;
  contentProgressText: string | null;
  contentError: string | null;
  onGenerateContent: (onlyActiveDay?: boolean) => void;
  isGeneratingImage: boolean;
  imageError: string | null;
  onGenerateIllustration: () => void;
  isExportingPdf: boolean;
  pdfProgressText: string | null;
  pdfError: string | null;
  onExportSinglePdf: () => void;
  onExportAllPdf: () => void;
  onPrint: () => void;
  onResetToSample: () => void;
}

const YEAR_OPTIONS = Array.from({ length: 11 }, (_, idx) => 2024 + idx);
const MONTH_OPTIONS = Array.from({ length: 12 }, (_, idx) => idx + 1);

export function ControlPanel({
  mode,
  onModeChange,
  singleDate,
  onSingleDateChange,
  rangeStart,
  rangeEnd,
  onRangeChange,
  pages,
  activeDate,
  onSelectActiveDate,
  activePage,
  onUpdateActivePage,
  layout,
  onUpdateLayout,
  topicHint,
  onTopicHintChange,
  isGeneratingContent,
  contentProgressText,
  contentError,
  onGenerateContent,
  isGeneratingImage,
  imageError,
  onGenerateIllustration,
  isExportingPdf,
  pdfProgressText,
  pdfError,
  onExportSinglePdf,
  onExportAllPdf,
  onPrint,
  onResetToSample,
}: ControlPanelProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const singleParts = parseDateParts(singleDate);
  const daysInSelectedMonth = getDaysInMonth(singleParts.year, singleParts.month);
  const dayOptions = Array.from({ length: daysInSelectedMonth }, (_, i) => i + 1);
  const activeDateInfo = formatKoreanDateAndWeekday(activePage.date);

  const handleUploadImage = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) return;

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdateActivePage({
          illustrationUrl: reader.result,
          isCustomUpload: true,
        });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <aside
      className="w-full lg:w-[410px] xl:w-[430px] shrink-0 bg-white border-r border-[#e4e4e0] flex flex-col lg:h-[calc(100vh-56px)]"
      aria-label="일력 편집 및 설정 패널"
    >
      <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6">
        {/* 1. 날짜 선택 */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#18181b] flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-[#52525b]" aria-hidden="true" />
              <span>날짜 선택</span>
            </h2>
            <button
              type="button"
              onClick={onResetToSample}
              className="text-xs text-[#52525b] hover:text-[#18181b] inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              <span>예시 초기화</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1 p-1 bg-[#f4f4f1] rounded-lg">
            <button
              type="button"
              onClick={() => onModeChange('single')}
              className={`py-2 px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === 'single'
                  ? 'bg-white text-[#18181b] shadow-sm'
                  : 'text-[#52525b] hover:text-[#18181b]'
              }`}
            >
              하루 제작
            </button>
            <button
              type="button"
              onClick={() => onModeChange('range')}
              className={`py-2 px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === 'range'
                  ? 'bg-white text-[#18181b] shadow-sm'
                  : 'text-[#52525b] hover:text-[#18181b]'
              }`}
            >
              여러 날 일괄 제작
            </button>
          </div>

          {mode === 'single' ? (
            <div className="space-y-2.5">
              <div className="grid grid-cols-3 gap-2">
                <label className="block">
                  <span className="block text-[11px] text-[#52525b] mb-1">연도</span>
                  <select
                    value={singleParts.year}
                    onChange={(e) =>
                      onSingleDateChange(
                        formatDateString(
                          Number(e.target.value),
                          singleParts.month,
                          singleParts.day
                        )
                      )
                    }
                    className="w-full h-10 px-2.5 text-sm bg-white border border-[#d4d4d0] rounded-lg text-[#18181b] focus:outline-none focus:border-[#18181b]"
                  >
                    {YEAR_OPTIONS.map((y) => (
                      <option key={y} value={y}>
                        {y}년
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="block text-[11px] text-[#52525b] mb-1">월</span>
                  <select
                    value={singleParts.month}
                    onChange={(e) =>
                      onSingleDateChange(
                        formatDateString(
                          singleParts.year,
                          Number(e.target.value),
                          singleParts.day
                        )
                      )
                    }
                    className="w-full h-10 px-2.5 text-sm bg-white border border-[#d4d4d0] rounded-lg text-[#18181b] focus:outline-none focus:border-[#18181b]"
                  >
                    {MONTH_OPTIONS.map((m) => (
                      <option key={m} value={m}>
                        {m}월
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="block text-[11px] text-[#52525b] mb-1">일</span>
                  <select
                    value={singleParts.day}
                    onChange={(e) =>
                      onSingleDateChange(
                        formatDateString(
                          singleParts.year,
                          singleParts.month,
                          Number(e.target.value)
                        )
                      )
                    }
                    className="w-full h-10 px-2.5 text-sm bg-white border border-[#d4d4d0] rounded-lg text-[#18181b] focus:outline-none focus:border-[#18181b]"
                  >
                    {dayOptions.map((d) => (
                      <option key={d} value={d}>
                        {d}일
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <p className="text-xs text-[#52525b] tabular-nums">
                선택된 날짜 · <span className="font-medium text-[#18181b]">{activeDateInfo.fullLabel}</span>
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2.5">
                <label className="block">
                  <span className="block text-[11px] text-[#52525b] mb-1">시작 날짜</span>
                  <input
                    type="date"
                    value={rangeStart}
                    onChange={(e) => onRangeChange(e.target.value, rangeEnd)}
                    className="w-full h-10 px-2.5 text-sm bg-white border border-[#d4d4d0] rounded-lg text-[#18181b] tabular-nums focus:outline-none focus:border-[#18181b]"
                  />
                </label>
                <label className="block">
                  <span className="block text-[11px] text-[#52525b] mb-1">종료 날짜</span>
                  <input
                    type="date"
                    value={rangeEnd}
                    min={rangeStart}
                    onChange={(e) => onRangeChange(rangeStart, e.target.value)}
                    className="w-full h-10 px-2.5 text-sm bg-white border border-[#d4d4d0] rounded-lg text-[#18181b] tabular-nums focus:outline-none focus:border-[#18181b]"
                  />
                </label>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs text-[#52525b]">
                  <span>편집할 날짜 선택 (최대 31일)</span>
                  <span className="tabular-nums font-medium text-[#18181b]">총 {pages.length}장</span>
                </div>
                <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto p-2 bg-[#f8f8f6] border border-[#e4e4e0] rounded-lg">
                  {pages.map((p) => {
                    const info = formatKoreanDateAndWeekday(p.date);
                    const isSelected = p.date === activeDate;
                    return (
                      <button
                        key={p.date}
                        type="button"
                        onClick={() => onSelectActiveDate(p.date)}
                        className={`px-2.5 py-1 text-xs rounded-md transition-colors tabular-nums whitespace-nowrap ${
                          isSelected
                            ? 'bg-[#18181b] text-white font-medium'
                            : 'bg-white text-[#3f3f46] border border-[#e4e4e0] hover:border-[#a1a1aa]'
                        }`}
                      >
                        {info.month}/{info.day} ({info.weekday.slice(0, 1)})
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </section>

        <hr className="border-[#ecece8]" />

        {/* 2. AI 콘텐츠 자동 생성 */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#18181b]">AI 콘텐츠 생성</h2>
            {mode === 'range' && pages.length > 1 && (
              <button
                type="button"
                disabled={isGeneratingContent}
                onClick={() => onGenerateContent(true)}
                className="text-xs text-[#52525b] hover:text-[#18181b] underline-offset-2 hover:underline disabled:opacity-50 whitespace-nowrap"
              >
                현재 날짜만 생성
              </button>
            )}
          </div>

          <label className="block">
            <span className="block text-[11px] text-[#52525b] mb-1">
              분위기·주제 힌트 (선택)
            </span>
            <input
              type="text"
              value={topicHint}
              onChange={(e) => onTopicHintChange(e.target.value)}
              placeholder="예: 겨울 아침의 온기, 가족, 느린 휴식"
              className="w-full h-10 px-3 text-sm bg-white border border-[#d4d4d0] rounded-lg text-[#18181b] placeholder:text-[#a1a1aa] focus:outline-none focus:border-[#18181b]"
            />
          </label>

          <button
            type="button"
            disabled={isGeneratingContent}
            onClick={() => onGenerateContent(false)}
            className="w-full h-11 px-4 bg-[#18181b] hover:bg-[#27272a] disabled:bg-[#71717a] text-white text-sm font-medium rounded-lg inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
          >
            {isGeneratingContent ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>{contentProgressText || '문구와 에세이 생성 중...'}</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" aria-hidden="true" />
                <span>
                  {mode === 'range' && pages.length > 1
                    ? `${pages.length}일 전체 AI 콘텐츠 생성`
                    : '오늘의 문구·일본어·짧은 글 AI 생성'}
                </span>
              </>
            )}
          </button>

          {contentError && (
            <div className="p-3 bg-[#fef2f2] border border-[#fecaca] rounded-lg text-xs text-[#991b1b] space-y-2">
              <p>{contentError}</p>
              <button
                type="button"
                onClick={() => onGenerateContent(false)}
                className="inline-flex items-center gap-1 font-medium underline underline-offset-2"
              >
                <RefreshCw className="w-3 h-3" aria-hidden="true" />
                <span>다시 시도</span>
              </button>
            </div>
          )}
        </section>

        <hr className="border-[#ecece8]" />

        {/* 3, 4, 5. 문구 / 일본어 / 짧은 글 편집 */}
        <section className="space-y-4">
          <h2 className="text-sm font-semibold text-[#18181b]">
            문구 및 글 편집 · <span className="font-normal text-[#52525b]">{activeDateInfo.monthDay}</span>
          </h2>

          <label className="block space-y-1">
            <span className="block text-xs font-medium text-[#3f3f46]">
              오늘의 감성 문구 (한국어)
            </span>
            <textarea
              rows={2}
              value={activePage.koreanQuote}
              onChange={(e) => onUpdateActivePage({ koreanQuote: e.target.value })}
              placeholder="2~3줄 이내의 짧고 여운 있는 문구"
              className="w-full px-3 py-2 text-sm bg-white border border-[#d4d4d0] rounded-lg text-[#18181b] leading-relaxed resize-y focus:outline-none focus:border-[#18181b]"
            />
          </label>

          <label className="block space-y-1">
            <span className="block text-xs font-medium text-[#3f3f46]">
              일본어 번역
            </span>
            <textarea
              rows={2}
              value={activePage.japaneseQuote}
              onChange={(e) => onUpdateActivePage({ japaneseQuote: e.target.value })}
              placeholder="자연스러운 일본어 번역"
              className="w-full px-3 py-2 text-sm bg-white border border-[#d4d4d0] rounded-lg text-[#18181b] leading-relaxed resize-y focus:outline-none focus:border-[#18181b]"
            />
          </label>

          <label className="block space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#3f3f46]">오늘의 짧은 글</span>
              <span className="text-[11px] text-[#71717a] tabular-nums">
                {activePage.essay.length}자 · 권장 40~70자
              </span>
            </div>
            <textarea
              rows={3}
              value={activePage.essay}
              onChange={(e) => onUpdateActivePage({ essay: e.target.value })}
              placeholder="따뜻하고 편안한 1~2문장"
              className="w-full px-3 py-2 text-sm bg-white border border-[#d4d4d0] rounded-lg text-[#18181b] leading-relaxed resize-y focus:outline-none focus:border-[#18181b]"
            />
          </label>
        </section>

        <hr className="border-[#ecece8]" />

        {/* 6. 일러스트 생성 및 교체 */}
        <section className="space-y-3">
          <h2 className="text-sm font-semibold text-[#18181b]">일러스트 생성 및 교체</h2>

          <label className="block space-y-1">
            <span className="block text-[11px] text-[#52525b]">
              연필 스케치 장면 묘사
            </span>
            <input
              type="text"
              value={activePage.illustrationSubject}
              onChange={(e) =>
                onUpdateActivePage({ illustrationSubject: e.target.value })
              }
              placeholder="예: 창가에서 잠든 고양이와 작은 화분"
              className="w-full h-9 px-3 text-xs bg-white border border-[#d4d4d0] rounded-lg text-[#18181b] focus:outline-none focus:border-[#18181b]"
            />
          </label>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={isGeneratingImage}
              onClick={onGenerateIllustration}
              className="h-10 px-3 bg-white hover:bg-[#f4f4f1] border border-[#18181b] text-[#18181b] text-xs font-medium rounded-lg inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 whitespace-nowrap"
            >
              {isGeneratingImage ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  <span>그리는 중...</span>
                </>
              ) : (
                <>
                  <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>AI 일러스트 생성</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="h-10 px-3 bg-white hover:bg-[#f4f4f1] border border-[#d4d4d0] text-[#18181b] text-xs font-medium rounded-lg inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              <span>이미지 업로드</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleUploadImage}
              className="hidden"
            />
          </div>

          {imageError && (
            <div className="p-3 bg-[#fffbeb] border border-[#fde68a] rounded-lg text-xs text-[#92400e] space-y-2">
              <p>{imageError}</p>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={onGenerateIllustration}
                  className="inline-flex items-center gap-1 font-medium underline underline-offset-2"
                >
                  <RefreshCw className="w-3 h-3" aria-hidden="true" />
                  <span>다시 시도</span>
                </button>
                <span className="text-[#a16207]">또는 아래 기본 연필 스케치를 선택해 주세요.</span>
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <span className="block text-[11px] text-[#52525b]">기본 흑백 연필 스케치 선택</span>
            <div className="grid grid-cols-3 gap-2">
              {SKETCH_LIBRARY.map((sketch) => {
                const isSelected = activePage.illustrationUrl === sketch.url;
                return (
                  <button
                    key={sketch.key}
                    type="button"
                    onClick={() =>
                      onUpdateActivePage({
                        illustrationUrl: sketch.url,
                        illustrationSubject: sketch.subject,
                        themeKey: sketch.key,
                        isCustomUpload: false,
                      })
                    }
                    className={`group flex flex-col items-center p-1.5 rounded-lg border transition-colors text-left ${
                      isSelected
                        ? 'border-[#18181b] bg-[#f8f8f6]'
                        : 'border-[#e4e4e0] bg-white hover:border-[#a1a1aa]'
                    }`}
                  >
                    <div className="w-full aspect-[4/3] bg-white overflow-hidden flex items-center justify-center rounded">
                      <img
                        src={sketch.url}
                        alt={sketch.label}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain grayscale contrast-110"
                      />
                    </div>
                    <span className="mt-1 text-[10px] text-[#3f3f46] truncate w-full text-center">
                      {sketch.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        <hr className="border-[#ecece8]" />

        {/* 7. 글자 크기, 정렬 및 메모 영역 설정 */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#18181b]">서체 및 여백 조절</h2>
            <button
              type="button"
              onClick={() => onUpdateLayout(DEFAULT_LAYOUT_SETTINGS)}
              className="text-xs text-[#52525b] hover:text-[#18181b] whitespace-nowrap"
            >
              기본값 복원
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <span className="block text-[11px] text-[#52525b]">문구 서체</span>
              <div className="grid grid-cols-2 gap-1 p-0.5 bg-[#f4f4f1] rounded-lg">
                {(
                  [
                    { id: 'brush', label: '붓글씨' },
                    { id: 'serif', label: '명조체' },
                  ] as { id: QuoteFontOption; label: string }[]
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onUpdateLayout({ quoteFont: opt.id })}
                    className={`py-1.5 text-xs rounded-md transition-colors whitespace-nowrap ${
                      layout.quoteFont === opt.id
                        ? 'bg-white text-[#18181b] font-medium shadow-sm'
                        : 'text-[#52525b]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <span className="block text-[11px] text-[#52525b]">글자 정렬</span>
              <div className="grid grid-cols-3 gap-1 p-0.5 bg-[#f4f4f1] rounded-lg">
                {(
                  [
                    { id: 'left', icon: AlignLeft, label: '왼쪽 정렬' },
                    { id: 'center', icon: AlignCenter, label: '가운데 정렬' },
                    { id: 'right', icon: AlignRight, label: '오른쪽 정렬' },
                  ] as { id: TextAlignOption; icon: typeof AlignCenter; label: string }[]
                ).map((opt) => {
                  const Icon = opt.icon;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-label={opt.label}
                      onClick={() => onUpdateLayout({ textAlign: opt.id })}
                      className={`py-1.5 flex items-center justify-center rounded-md transition-colors ${
                        layout.textAlign === opt.id
                          ? 'bg-white text-[#18181b] shadow-sm'
                          : 'text-[#52525b]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <label className="block">
              <div className="flex justify-between text-xs text-[#3f3f46] mb-1">
                <span>감성 문구 크기</span>
                <span className="tabular-nums text-[#52525b]">{layout.quoteSize}px</span>
              </div>
              <input
                type="range"
                min={32}
                max={72}
                step={1}
                value={layout.quoteSize}
                onChange={(e) => onUpdateLayout({ quoteSize: Number(e.target.value) })}
                className="w-full accent-[#18181b]"
              />
            </label>

            <label className="block">
              <div className="flex justify-between text-xs text-[#3f3f46] mb-1">
                <span>일본어 번역 크기</span>
                <span className="tabular-nums text-[#52525b]">{layout.japaneseSize}px</span>
              </div>
              <input
                type="range"
                min={14}
                max={32}
                step={1}
                value={layout.japaneseSize}
                onChange={(e) => onUpdateLayout({ japaneseSize: Number(e.target.value) })}
                className="w-full accent-[#18181b]"
              />
            </label>

            <label className="block">
              <div className="flex justify-between text-xs text-[#3f3f46] mb-1">
                <span>짧은 글 크기</span>
                <span className="tabular-nums text-[#52525b]">{layout.essaySize}px</span>
              </div>
              <input
                type="range"
                min={12}
                max={24}
                step={0.5}
                value={layout.essaySize}
                onChange={(e) => onUpdateLayout({ essaySize: Number(e.target.value) })}
                className="w-full accent-[#18181b]"
              />
            </label>

            <label className="block">
              <div className="flex justify-between text-xs text-[#3f3f46] mb-1">
                <span>일러스트 크기</span>
                <span className="tabular-nums text-[#52525b]">{layout.illustrationScale}%</span>
              </div>
              <input
                type="range"
                min={70}
                max={140}
                step={5}
                value={layout.illustrationScale}
                onChange={(e) =>
                  onUpdateLayout({ illustrationScale: Number(e.target.value) })
                }
                className="w-full accent-[#18181b]"
              />
            </label>

            <label className="block">
              <div className="flex justify-between text-xs text-[#3f3f46] mb-1">
                <span>MEMO 영역 높이</span>
                <span className="tabular-nums text-[#52525b]">{layout.memoHeightPct}%</span>
              </div>
              <input
                type="range"
                min={10}
                max={26}
                step={1}
                value={layout.memoHeightPct}
                onChange={(e) => onUpdateLayout({ memoHeightPct: Number(e.target.value) })}
                className="w-full accent-[#18181b]"
              />
            </label>
          </div>
        </section>
      </div>

      {/* 8 & 9. 하단 고정 PDF 저장 및 인쇄 액션 영역 */}
      <div className="border-t border-[#e4e4e0] bg-[#fafaf8] px-5 py-4 space-y-2.5 shrink-0">
        {pdfError && (
          <p className="text-xs text-[#991b1b] bg-[#fef2f2] border border-[#fecaca] rounded-lg px-3 py-2">
            {pdfError}
          </p>
        )}

        <div className="flex flex-col gap-2">
          {mode === 'range' && pages.length > 1 ? (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={isExportingPdf}
                onClick={onExportAllPdf}
                className="h-11 px-3 bg-[#18181b] hover:bg-[#27272a] disabled:bg-[#71717a] text-white text-xs font-medium rounded-lg inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
              >
                {isExportingPdf ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    <span>{pdfProgressText || 'PDF 생성 중...'}</span>
                  </>
                ) : (
                  <>
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>전체 {pages.length}장 PDF 저장</span>
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={isExportingPdf}
                onClick={onExportSinglePdf}
                className="h-11 px-3 bg-white hover:bg-[#f4f4f1] border border-[#d4d4d0] text-[#18181b] text-xs font-medium rounded-lg inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>현재 1장만 PDF</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={isExportingPdf}
              onClick={onExportSinglePdf}
              className="w-full h-11 px-4 bg-[#18181b] hover:bg-[#27272a] disabled:bg-[#71717a] text-white text-sm font-medium rounded-lg inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
            >
              {isExportingPdf ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>{pdfProgressText || 'A4 PDF 생성 중...'}</span>
                </>
              ) : (
                <>
                  <Download className="w-4 h-4" aria-hidden="true" />
                  <span>A4 PDF 저장</span>
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={onPrint}
            className="w-full h-10 px-4 bg-white hover:bg-[#f4f4f1] border border-[#d4d4d0] text-[#18181b] text-sm font-medium rounded-lg inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
          >
            <Printer className="w-4 h-4" aria-hidden="true" />
            <span>
              {mode === 'range' && pages.length > 1
                ? `전체 ${pages.length}장 바로 인쇄`
                : '바로 인쇄하기'}
            </span>
          </button>
        </div>
      </div>
    </aside>
  );
}
