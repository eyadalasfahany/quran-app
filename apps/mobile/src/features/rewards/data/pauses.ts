import { storage, storageKeys } from '@/core/storage/mmkv';

import { addDays, type PauseRange } from './streak';

/**
 * The private «عذر» pause (al-Bukhari 2996, ADR 0133). A pause is a run of days the streak skips. It stores only its
 * dates: never a reason, and nothing is asked. Kept in MMKV as a JSON array of { from, to }.
 */

/** The longest pause, in days. */
export const MAX_PAUSE_DAYS = 14;

export type StartPauseResult =
  | { ok: true; pause: PauseRange }
  | { ok: false; reason: 'active' | 'needs_reading' | 'length' };

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

type PauseListener = (pauses: readonly PauseRange[]) => void;
const listeners = new Set<PauseListener>();

function isPauseRange(value: unknown): value is PauseRange {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const { from, to } = value as { from?: unknown; to?: unknown };
  return (
    typeof from === 'string' &&
    typeof to === 'string' &&
    DATE_PATTERN.test(from) &&
    DATE_PATTERN.test(to) &&
    from <= to
  );
}

/** The stored pauses, oldest first. A corrupt value reads as no pauses. */
export function readPauses(): PauseRange[] {
  const raw = storage.getString(storageKeys.rewards.pauses);
  if (raw === undefined) {
    return [];
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed) || !parsed.every(isPauseRange)) {
      return [];
    }
    return parsed.map((range) => ({ from: range.from, to: range.to })).sort((a, b) => (a.from < b.from ? -1 : 1));
  } catch {
    return [];
  }
}

function writePauses(pauses: readonly PauseRange[]): void {
  storage.set(storageKeys.rewards.pauses, JSON.stringify(pauses));
  for (const listener of listeners) {
    listener(pauses);
  }
}

/** The pause that covers `today`, or null. */
export function activePause(today: string): PauseRange | null {
  return readPauses().find((range) => range.from <= today && today <= range.to) ?? null;
}

/**
 * Starts a pause of `days` days (1 to 14). It begins today, or tomorrow when today is already credited. Refused when a
 * pause is active or upcoming, or when no day was credited since the last pause ended (the pause must follow reading).
 * `credited` are the days that count; days after `today` are ignored for the check.
 */
export function startPause(today: string, days: number, credited: readonly string[]): StartPauseResult {
  if (!Number.isInteger(days) || days < 1 || days > MAX_PAUSE_DAYS) {
    return { ok: false, reason: 'length' };
  }

  const pauses = readPauses();
  if (pauses.some((range) => range.to >= today)) {
    return { ok: false, reason: 'active' };
  }

  if (pauses.length > 0) {
    const lastEnd = pauses.reduce((latest, range) => (range.to > latest ? range.to : latest), pauses[0]?.to ?? today);
    const readSinceEnd = credited.some((date) => date > lastEnd && date <= today);
    if (!readSinceEnd) {
      return { ok: false, reason: 'needs_reading' };
    }
  }

  const from = credited.includes(today) ? addDays(today, 1) : today;
  const pause: PauseRange = { from, to: addDays(from, days - 1) };
  writePauses([...pauses, pause]);
  return { ok: true, pause };
}

/**
 * Ends the pause: it ends yesterday. A pause that only starts today or later is removed. Pauses that ended before today
 * are kept, because the streak's history uses them.
 */
export function endPause(today: string): void {
  const yesterday = addDays(today, -1);
  const next: PauseRange[] = [];
  for (const range of readPauses()) {
    if (range.from >= today) {
      continue;
    }
    next.push(range.to >= today ? { from: range.from, to: yesterday } : range);
  }
  writePauses(next);
}

/** Calls `listener` with the stored pauses after each change. Returns the unsubscribe function. */
export function subscribePauses(listener: PauseListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
