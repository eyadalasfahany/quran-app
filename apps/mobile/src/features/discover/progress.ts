import type { DiscoverEntry, DiscoverId } from './registry';
import type { DiscoverState } from './store';

export type DiscoverRowState = {
  entry: DiscoverEntry;
  done: boolean;
  /** Badged «جديد»: the person has acknowledged a set and this row was added after it (ADR 0053 §5). */
  isNew: boolean;
};

export type DiscoverProgress = {
  rows: DiscoverRowState[];
  pending: DiscoverRowState[];
  doneCount: number;
  total: number;
};

/** Pure: the rows and their badges, from the registry and the stored state (ADR 0053 §4 and §5). */
export function computeDiscoverProgress(entries: readonly DiscoverEntry[], state: DiscoverState): DiscoverProgress {
  const doneIds = new Set<DiscoverId>(state.done);
  const acknowledged = state.acknowledged === null ? null : new Set<DiscoverId>(state.acknowledged);
  const rows: DiscoverRowState[] = entries.map((entry) => ({
    entry,
    done: doneIds.has(entry.id),
    isNew: acknowledged !== null && !acknowledged.has(entry.id),
  }));
  const pending = rows.filter((row) => !row.done);

  return {
    rows,
    pending,
    doneCount: rows.length - pending.length,
    total: rows.length,
  };
}
