export type TimelineState = 'done' | 'next' | 'later';

/**
 * The state of each prayer on the hero timeline, in the order given (Fajr to Isha). A prayer at or before `now` is done;
 * the first one after `now` is next; the rest are later. After Isha every prayer is done and none is next.
 */
export function timelineStates(times: readonly Date[], now: Date): TimelineState[] {
  const t = now.getTime();
  let nextFound = false;
  return times.map((time) => {
    if (time.getTime() <= t) {
      return 'done';
    }
    if (nextFound) {
      return 'later';
    }
    nextFound = true;
    return 'next';
  });
}

/** Index of the prayer the gold track grows to: the last done prayer, or the first one before any is done. */
export function timelineElapsedIndex(states: readonly TimelineState[]): number {
  const lastDone = states.lastIndexOf('done');
  return Math.max(lastDone, 0);
}
