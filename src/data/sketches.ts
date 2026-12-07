import type { CalendarPageData, ThemeKey } from '../types/calendar';

export interface SketchPreset {
  key: ThemeKey;
  label: string;
  url: string;
  subject: string;
  trimCardEdge?: boolean;
}

export const SKETCH_LIBRARY: SketchPreset[] = [
  {
    key: 'snail_journey',
    label: '달팽이의 느린 산책',
    url: '/src/assets/images/sketch_snail_journey_1796620280918.jpg',
    subject:
      'A cute small snail carrying a tiny traveler satchel bag on its shell, slowly walking along a winding dirt path, black and white pencil sketch',
  },
  {
    key: 'morning_teacup',
    label: '아침 찻잔과 수첩',
    url: '/src/assets/images/sketch_morning_teacup_1796620281365.jpg',
    subject:
      'A warm ceramic teacup with delicate rising steam curls resting beside a small closed journal and pencil, black and white pencil sketch',
  },
  {
    key: 'sleeping_cat',
    label: '낮잠 자는 고양이',
    url: '/src/assets/images/sketch_sleeping_cat_1796620281603.jpg',
    subject:
      'A peaceful curled-up cat sleeping soundly on a quiet cushion beside a tiny potted plant sprout, black and white pencil sketch',
    trimCardEdge: true,
  },
  {
    key: 'quiet_bicycle',
    label: '산책길의 자전거',
    url: '/src/assets/images/sketch_quiet_bicycle_1796620281433.jpg',
    subject:
      'A classic vintage bicycle with a small woven front basket parked gently along a quiet park path with wildflowers, black and white pencil sketch',
  },
  {
    key: 'rainy_umbrella',
    label: '작은 새와 우산',
    url: '/src/assets/images/sketch_rainy_umbrella_1796620283336.jpg',
    subject:
      'A small songbird perched on a folded umbrella beside rain boots and a quiet puddle, black and white pencil sketch',
    trimCardEdge: true,
  },
  {
    key: 'autumn_bench',
    label: '나무 벤치와 나뭇잎',
    url: '/src/assets/images/sketch_autumn_bench_1796620282256.jpg',
    subject:
      'A quiet wooden park bench under a slender tree branch with two drifting leaves and a small paper bag, black and white pencil sketch',
  },
];

export function getSketchByKey(key: ThemeKey): SketchPreset {
  return SKETCH_LIBRARY.find((item) => item.key === key) ?? SKETCH_LIBRARY[0];
}

export function shouldTrimSketchEdge(url: string): boolean {
  const matched = SKETCH_LIBRARY.find((item) => item.url === url);
  return Boolean(matched?.trimCardEdge);
}

export const INITIAL_SAMPLE_PAGE: CalendarPageData = {
  date: '2026-12-07',
  koreanQuote: '월요일은 조금 느리게 출발해도 괜찮아.',
  japaneseQuote: '月曜日は少しゆっくり出発しても大丈夫。',
  essay:
    '한 주의 시작이라고 해서 처음부터 전력 질주할 필요는 없습니다. 천천히 기지개를 켜듯 오늘의 보폭을 맞춰 보세요.',
  illustrationUrl: SKETCH_LIBRARY[0].url,
  illustrationSubject: SKETCH_LIBRARY[0].subject,
  themeKey: 'snail_journey',
};
