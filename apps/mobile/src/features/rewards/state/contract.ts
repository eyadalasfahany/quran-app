import type { BadgeDef, BadgeFamily } from '../data/catalog-types';
import type { BadgeProgress } from '../data/evaluate';
import type { PauseRange, StreakSummary } from '../data/streak';

/** One badge as the screens show it. `secret` is a hidden badge that is not earned yet: show «؟», never its title. */
export type BadgeView = {
  def: BadgeDef;
  state: 'earned' | 'locked' | 'secret';
  progress: BadgeProgress;
  /** Milliseconds, or null when it is not earned. */
  earnedAt: number | null;
};

export type StreakId = 'reading' | 'azkar';

/** The two streaks. Cheap to read: Home uses this alone. */
export type StreaksView = {
  reading: StreakSummary;
  azkar: StreakSummary;
  /** For the Azkar card's line: what is still open today. */
  azkarToday: { morning: boolean; evening: boolean };
  activePause: PauseRange | null;
};

/** The whole screen. `badges` holds every badge of the catalog, in catalog order. */
export type RewardsView = {
  streaks: StreaksView;
  badges: readonly BadgeView[];
  /** The three to work towards next. */
  nearest: readonly BadgeView[];
  earnedCount: number;
  total: number;
};

/** What a month of the calendar needs. Dates are local 'YYYY-MM-DD'. */
export type StreakMonth = {
  year: number;
  /** 1 to 12 */
  month: number;
  states: ReadonlyMap<string, import('../data/streak').DayState>;
};

/**
 * What the celebration shows, or null. `badges`: every badge earned and not celebrated yet, the best first; none is ever
 * left out. `backfill`: the one summary for the badges earned before this version, by count only.
 */
export type Celebration =
  | { kind: 'badges'; badges: readonly BadgeView[] }
  | { kind: 'backfill'; count: number };

/** The filter chips of the rewards screen, and the families each shows. */
export const BADGE_GROUPS = {
  quran: ['pages.total', 'pages.day', 'ayahs.day', 'surah', 'juz-hizb', 'khatma', 'listening'],
  streaks: ['streak.reading', 'streak.azkar'],
  azkar: ['azkar', 'dhikr', 'misbaha', 'duas', 'names', 'prayer'],
  hadith: ['hadith'],
  seerah: ['seerah', 'guides'],
  occasions: ['occasions'],
  explore: ['explore'],
} as const satisfies Record<string, readonly BadgeFamily[]>;
export type BadgeGroupId = keyof typeof BADGE_GROUPS;
