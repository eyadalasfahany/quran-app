import { useMemo, useSyncExternalStore } from 'react';

import { storage, storageKeys } from '@/core/storage/mmkv';
import { reportMuhasabaTap } from '@/features/muhasaba/data/recording';
import { reportActivity, reportOncePerDay } from '@/features/rewards/recording/buffer';
import { METRICS } from '@/features/rewards/data/metrics';
import { useClockValue } from '@/core/time/useClockValue';
import { toLocalDateString } from '@/features/khatma/data/plan';

import { countTap, parseSibhaState, todayTotalFor, type SibhaState, type SibhaToday } from './model';

/** The saved counter (count, target and label). */
export function readSibhaState(): SibhaState {
  return parseSibhaState(storage.getString(storageKeys.sibha.state));
}

export function saveSibhaState(state: SibhaState): void {
  storage.set(storageKeys.sibha.state, JSON.stringify(state));
}

/** Taps counted today, by the local date. */
export function readSibhaTodayTotal(now: Date): number {
  return todayTotalFor(storage.getString(storageKeys.sibha.today), toLocalDateString(now));
}

/** Adds one tap to today's total and returns the new total. */
export function addSibhaTodayTap(now: Date): number {
  const date = toLocalDateString(now);
  const total = todayTotalFor(storage.getString(storageKeys.sibha.today), date) + 1;
  const saved: SibhaToday = { date, total };
  storage.set(storageKeys.sibha.today, JSON.stringify(saved));
  // Every counted tap passes here once: the app's taps, the widgets' and the watch's.
  reportActivity(METRICS.sibhaTaps);
  reportMuhasabaTap(readSibhaState().label);
  return total;
}

/** Counts one tap on the saved counter and on today's total. */
export function recordSibhaTap(now: Date): {
  state: SibhaState;
  reachedTarget: boolean;
  todayTotal: number;
} {
  const result = countTap(readSibhaState());
  saveSibhaState(result.state);
  if (result.reachedTarget) {
    reportOncePerDay(METRICS.sibhaTarget);
  }
  return {
    reachedTarget: result.reachedTarget,
    state: result.state,
    todayTotal: addSibhaTodayTap(now),
  };
}

function subscribe(onChange: () => void): () => void {
  const listener = storage.addOnValueChangedListener((key) => {
    if (key === storageKeys.sibha.today) {
      onChange();
    }
  });
  return () => listener.remove();
}

function snapshot(): string | undefined {
  return storage.getString(storageKeys.sibha.today);
}

/** Whether the daily misbaha goal was marked done by hand today. Marking it never adds a tap. */
export function readMisbahaGoalDone(now: Date): boolean {
  return storage.getString(storageKeys.sibha.goalDone) === toLocalDateString(now);
}

/** Marks the daily misbaha goal done (or not done) for the local date of `now`. Taps are not touched. */
export function setMisbahaGoalDone(done: boolean, now: Date): void {
  if (done) {
    storage.set(storageKeys.sibha.goalDone, toLocalDateString(now));
  } else {
    storage.remove(storageKeys.sibha.goalDone);
  }
}

function subscribeGoalDone(onChange: () => void): () => void {
  const listener = storage.addOnValueChangedListener((key) => {
    if (key === storageKeys.sibha.goalDone) {
      onChange();
    }
  });
  return () => listener.remove();
}

function goalDoneSnapshot(): string | undefined {
  return storage.getString(storageKeys.sibha.goalDone);
}

/** The misbaha goal's manual mark for today, live. It goes back to not done at midnight by itself. */
export function useMisbahaGoalDone(): boolean {
  const raw = useSyncExternalStore(subscribeGoalDone, goalDoneSnapshot, goalDoneSnapshot);
  const today = useClockValue(toLocalDateString);
  return raw === today;
}

/**
 * Today's misbaha total, live: it re-reads on every saved tap, and the day is checked each minute, so a new day shows zero
 * without a tap. Home's daily progress uses it.
 */
export function useSibhaTodayTotal(): number {
  const raw = useSyncExternalStore(subscribe, snapshot, snapshot);
  const today = useClockValue(toLocalDateString);
  return todayTotalFor(raw, today);
}

function subscribeState(onChange: () => void): () => void {
  const listener = storage.addOnValueChangedListener((key) => {
    if (key === storageKeys.sibha.state) {
      onChange();
    }
  });
  return () => listener.remove();
}

function stateSnapshot(): string | undefined {
  return storage.getString(storageKeys.sibha.state);
}

/**
 * The saved counter, live: it re-renders on every saved tap or change of target. The parse is memoised on the raw string,
 * so the same state object comes back until the stored value changes. Menu's ring reads it.
 */
export function useSibhaState(): SibhaState {
  const raw = useSyncExternalStore(subscribeState, stateSnapshot, stateSnapshot);
  return useMemo(() => parseSibhaState(raw), [raw]);
}
