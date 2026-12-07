export type ThemeKey =
  | 'snail_journey'
  | 'morning_teacup'
  | 'sleeping_cat'
  | 'quiet_bicycle'
  | 'rainy_umbrella'
  | 'autumn_bench';

export type TextAlignOption = 'center' | 'left' | 'right';
export type QuoteFontOption = 'brush' | 'serif';

export interface CalendarPageData {
  date: string; // YYYY-MM-DD
  koreanQuote: string;
  japaneseQuote: string;
  essay: string;
  illustrationUrl: string;
  illustrationSubject: string;
  themeKey: ThemeKey;
  isCustomUpload?: boolean;
}

export interface CalendarLayoutSettings {
  quoteSize: number;
  japaneseSize: number;
  essaySize: number;
  textAlign: TextAlignOption;
  quoteFont: QuoteFontOption;
  memoHeightPct: number;
  illustrationScale: number;
}

export const DEFAULT_LAYOUT_SETTINGS: CalendarLayoutSettings = {
  quoteSize: 60,
  japaneseSize: 25,
  essaySize: 19,
  textAlign: 'center',
  quoteFont: 'brush',
  memoHeightPct: 20,
  illustrationScale: 120,
};
