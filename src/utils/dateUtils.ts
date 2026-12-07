const KOREAN_WEEKDAYS = [
  '일요일',
  '월요일',
  '화요일',
  '수요일',
  '목요일',
  '금요일',
  '토요일',
] as const;

export interface ParsedKoreanDate {
  year: number;
  month: number;
  day: number;
  monthDay: string;
  weekday: string;
  fullLabel: string;
}

export function parseDateParts(dateStr: string): { year: number; month: number; day: number } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) {
    return { year: 2026, month: 12, day: 7 };
  }
  return {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
  };
}

export function formatDateString(year: number, month: number, day: number): string {
  const maxDay = getDaysInMonth(year, month);
  const clampedDay = Math.min(Math.max(1, day), maxDay);
  const m = String(month).padStart(2, '0');
  const d = String(clampedDay).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

export function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

export function formatKoreanDateAndWeekday(dateStr: string): ParsedKoreanDate {
  const { year, month, day } = parseDateParts(dateStr);
  const dateObj = new Date(year, month - 1, day);
  const weekday = KOREAN_WEEKDAYS[dateObj.getDay()] ?? '월요일';
  const monthDay = `${month}월 ${day}일`;
  return {
    year,
    month,
    day,
    monthDay,
    weekday,
    fullLabel: `${monthDay} ${weekday}`,
  };
}

export function getDateRangeArray(
  startDate: string,
  endDate: string,
  maxDays = 31
): string[] {
  const start = parseDateParts(startDate);
  const end = parseDateParts(endDate);
  const startObj = new Date(start.year, start.month - 1, start.day);
  const endObj = new Date(end.year, end.month - 1, end.day);

  if (endObj < startObj) {
    return [formatDateString(start.year, start.month, start.day)];
  }

  const dates: string[] = [];
  const cursor = new Date(startObj);
  while (cursor <= endObj && dates.length < maxDays) {
    dates.push(
      formatDateString(
        cursor.getFullYear(),
        cursor.getMonth() + 1,
        cursor.getDate()
      )
    );
    cursor.setDate(cursor.getDate() + 1);
  }
  return dates;
}
