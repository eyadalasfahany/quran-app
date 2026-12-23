import { METRIC_PREFIXES, METRICS, metricId } from '../data/metrics';
import { reportActivity, reportOncePerDay } from './buffer';

/** Playing time between two status ticks counts at most this much, so a seek or a stall adds nothing more. */
export const LISTEN_TICK_CAP_MS = 2_000;

type TickInput = {
  reciterId: number;
  /** The recording is playing (not paused, loading or buffering). */
  playing: boolean;
  /** A dua's verse range plays: it is not a listen (as `saveListen` does). */
  ranged: boolean;
  now?: number;
};

let lastPlayingAt: number | null = null;
let carryMs = 0;

/**
 * Counts seconds really played: the wall clock between two playing ticks, each capped. A pause starts the next span from
 * nothing. The reciter counts once a day.
 */
export function recordListenTick({ reciterId, playing, ranged, now = Date.now() }: TickInput): void {
  if (!playing || ranged) {
    lastPlayingAt = null;
    return;
  }
  if (lastPlayingAt !== null) {
    const span = Math.min(Math.max(0, now - lastPlayingAt), LISTEN_TICK_CAP_MS);
    carryMs += span;
    const seconds = Math.floor(carryMs / 1000);
    carryMs -= seconds * 1000;
    if (seconds > 0) {
      reportActivity(METRICS.quranListenSeconds, seconds);
    }
  }
  lastPlayingAt = now;
  reportOncePerDay(metricId(METRIC_PREFIXES.listenReciter, reciterId));
}

/** A surah played to its natural end. The caller has checked the end (NATURAL_END_MS) and that no range plays. */
export function recordSurahEnd(chapterId: number): void {
  reportActivity(metricId(METRIC_PREFIXES.listenSurah, chapterId));
}

/** Test helper: forgets the last tick. */
export function resetListenTicks(): void {
  lastPlayingAt = null;
  carryMs = 0;
}
