import type { Href } from 'expo-router';

/** The quiz screens (docs/plans/quiz.md §4.0). */
export const quizHref = {
  home: '/quiz',
  play: '/quiz/play',
  answers: '/quiz/answers',
  questions: '/quiz/questions',
} as const satisfies Record<string, Href>;

/** The ayah and its tafsir, inside Taybah (the reader's existing route). */
export function tafsirHref(verseKey: string): Href {
  return `/tafsir/${verseKey}` as Href;
}

/** «اقترح فكرة» with the question's key in the message (`/settings/suggest?quiz=<key>`). */
export function reportHref(questionKey: string): Href {
  return `/settings/suggest?quiz=${encodeURIComponent(questionKey)}` as Href;
}

/** A medal's sheet (`/rewards/badge/<id>`); the id may hold «:», so it is encoded. */
export function quizBadgeHref(id: string): Href {
  return `/rewards/badge/${encodeURIComponent(id)}` as Href;
}
