import { storage, storageKeys } from '@/core/storage/mmkv';

/**
 * The first-launch backfill's state and the count of its one summary. Kept in MMKV, so a restart in the middle of the
 * backfill resumes it (`runBackfill`), and the summary survives until the person has seen it.
 */
export type FlagStore = {
  isDone(): boolean;
  markDone(): void;
  getPending(): string[] | undefined;
  setPending(ids: readonly string[]): void;
  clearPending(): void;
  /** The backfilled badges still to be summarised; 0 when there is nothing to show. */
  getCount(): number;
  setCount(count: number): void;
};

function readPending(): string[] | undefined {
  const raw = storage.getString(storageKeys.rewards.backfillPending);
  if (raw === undefined) {
    return undefined;
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : undefined;
  } catch {
    return undefined;
  }
}

export const mmkvFlagStore: FlagStore = {
  isDone: () => storage.getBoolean(storageKeys.rewards.backfillDone) === true,
  markDone: () => storage.set(storageKeys.rewards.backfillDone, true),
  getPending: readPending,
  setPending: (ids) => storage.set(storageKeys.rewards.backfillPending, JSON.stringify(ids)),
  clearPending: () => storage.remove(storageKeys.rewards.backfillPending),
  getCount: () => storage.getNumber(storageKeys.rewards.backfillCount) ?? 0,
  setCount: (count) => {
    if (count > 0) {
      storage.set(storageKeys.rewards.backfillCount, count);
    } else {
      storage.remove(storageKeys.rewards.backfillCount);
    }
  },
};
