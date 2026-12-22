import { khatmaPlanStatuses, khatmaTypes } from '@/core/db/user/schema';

export const MUSHAF_PAGE_COUNT = 604;
/** Verse id of the last ayah in the Quran (An-Nas 114:6). */
export const LAST_VERSE_ID = 6236;

export type KhatmaPlanStatus = (typeof khatmaPlanStatuses)[number];
export type KhatmaType = (typeof khatmaTypes)[number];

export type KhatmaPlan = {
  id: string;
  name: string | null;
  type: KhatmaType;
  durationDays: number;
  startVerseId: number;
  endVerseId: number;
  startDate: string;
  status: KhatmaPlanStatus;
  completedAt: number | null;
  clientUpdatedAt: number;
};

export type KhatmaLog = {
  id: string;
  planId: string;
  date: string;
  pagesRead: number;
  lastVerseId: number;
  clientUpdatedAt: number;
};

export type KhatmaValidationCode =
  | 'duration_invalid'
  | 'pages_read_invalid'
  | 'plan_status_invalid'
  | 'range_invalid'
  | 'start_date_invalid'
  | 'plan_started';

export class KhatmaValidationError extends Error {
  readonly code: KhatmaValidationCode;

  constructor(code: KhatmaValidationCode) {
    super(code);
    this.name = 'KhatmaValidationError';
    this.code = code;
  }
}

const khatmaPlanStatusSet: ReadonlySet<string> = new Set(khatmaPlanStatuses);

export function isKhatmaPlanStatus(value: string): value is KhatmaPlanStatus {
  return khatmaPlanStatusSet.has(value);
}

const khatmaTypeSet: ReadonlySet<string> = new Set(khatmaTypes);

export function isKhatmaType(value: string): value is KhatmaType {
  return khatmaTypeSet.has(value);
}
