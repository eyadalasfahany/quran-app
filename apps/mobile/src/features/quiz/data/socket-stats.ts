import type { SocketState } from '@/core/realtime';

/** One test event as it arrived: `n` counts from 1 to `count`; `sentAtMs` is the server clock, `arrivedAtMs` the phone clock. */
export type ArrivedEvent = { n: number; count: number; sentAtMs: number; arrivedAtMs: number };

export type EventStats = {
  received: number;
  /** The largest `count` seen: how many events the server said it would send. */
  expected: number;
  /** The numbers from 1 to `expected` that did not arrive. */
  missing: number[];
  /** Delay of each event relative to the fastest one, in ms. The clocks differ, so no absolute delay is claimed. */
  delayP50: number | null;
  delayP95: number | null;
  delayMax: number | null;
};

/** Nearest-rank percentile of values sorted ascending. Null for an empty list. */
export function percentile(sorted: readonly number[], p: number): number | null {
  if (sorted.length === 0) {
    return null;
  }
  const rank = Math.min(sorted.length, Math.max(1, Math.ceil((p / 100) * sorted.length)));
  return sorted[rank - 1] ?? null;
}

export function median(values: readonly number[]): number | null {
  return percentile([...values].sort((a, b) => a - b), 50);
}

/**
 * The stats of the test channel. An event is counted once, by its `n`. Each delay is `arrivedAt - sentAt`, minus the
 * smallest such delay, so the constant difference between the two clocks cancels out.
 */
export function summarizeEvents(events: readonly ArrivedEvent[]): EventStats {
  const firstByNumber = new Map<number, ArrivedEvent>();
  for (const event of events) {
    if (!firstByNumber.has(event.n)) {
      firstByNumber.set(event.n, event);
    }
  }
  const unique = [...firstByNumber.values()];
  const expected = events.reduce((most, event) => Math.max(most, event.count), 0);
  const missing: number[] = [];
  for (let n = 1; n <= expected; n += 1) {
    if (!firstByNumber.has(n)) {
      missing.push(n);
    }
  }
  const delays = unique.map((event) => event.arrivedAtMs - event.sentAtMs);
  const fastest = delays.length === 0 ? 0 : Math.min(...delays);
  const relative = delays.map((delay) => delay - fastest).sort((a, b) => a - b);
  return {
    received: unique.length,
    expected,
    missing,
    delayP50: percentile(relative, 50),
    delayP95: percentile(relative, 95),
    delayMax: relative.length === 0 ? null : (relative[relative.length - 1] ?? null),
  };
}

/** How long the last reconnect took: from the moment a connected socket was lost until it is connected again. */
export type ReconnectTrack = {
  lastState: SocketState | null;
  droppedAtMs: number | null;
  lastReconnectMs: number | null;
};

export const NO_RECONNECT: ReconnectTrack = { lastState: null, droppedAtMs: null, lastReconnectMs: null };

export function nextReconnectTrack(track: ReconnectTrack, next: SocketState, atMs: number): ReconnectTrack {
  let result: ReconnectTrack = { ...track, lastState: next };
  if (next === 'connected' && track.droppedAtMs !== null) {
    result = { ...result, droppedAtMs: null, lastReconnectMs: atMs - track.droppedAtMs };
  } else if (track.lastState === 'connected' && next !== 'connected' && next !== 'closed' && track.droppedAtMs === null) {
    result = { ...result, droppedAtMs: atMs };
  }
  return result;
}
