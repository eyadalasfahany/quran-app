/**
 * The difference between the server's clock and the phone's. Each response that carries `server_time_ms` gives one
 * sample: the offset is the server time minus the middle of the request's round trip. Of the last 8 samples the one
 * with the smallest round trip is used, as NTP does. Socket events are not samples: their timing is not measured.
 */

export const SAMPLE_WINDOW = 8;
/** A reconnect that follows a pause this long drops the old samples: the clocks may have drifted while asleep. */
export const LONG_AWAY_MS = 60_000;

type Sample = { offsetMs: number; roundTripMs: number };

export type ServerClock = {
  /** One sample from a request: `sentMs` and `receivedMs` are on the phone's clock. */
  observe(serverTimeMs: number, sentMs: number, receivedMs: number): void;
  /** The server's time now, from the phone's clock and the best sample. Without samples the phone's clock is used. */
  serverNow(): number;
  /** The phone clock reading at which the server clock reads `serverTimeMs`. */
  localTimeOf(serverTimeMs: number): number;
  /** Forgets every sample. Used after a reconnect that followed a long pause. */
  reset(): void;
  readonly sampleCount: number;
};

export function createServerClock(options: { now?: () => number } = {}): ServerClock {
  const now = options.now ?? Date.now;
  let samples: Sample[] = [];

  function bestOffset(): number {
    if (samples.length === 0) {
      return 0;
    }
    let best = samples[0] as Sample;
    for (const sample of samples) {
      if (sample.roundTripMs < best.roundTripMs) {
        best = sample;
      }
    }
    return best.offsetMs;
  }

  return {
    observe(serverTimeMs, sentMs, receivedMs) {
      const roundTripMs = receivedMs - sentMs;
      if (!Number.isFinite(serverTimeMs) || roundTripMs < 0) {
        return;
      }
      const offsetMs = serverTimeMs - (sentMs + receivedMs) / 2;
      samples = [...samples, { offsetMs, roundTripMs }].slice(-SAMPLE_WINDOW);
    },
    serverNow() {
      return now() + bestOffset();
    },
    localTimeOf(serverTimeMs) {
      return serverTimeMs - bestOffset();
    },
    reset() {
      samples = [];
    },
    get sampleCount() {
      return samples.length;
    },
  };
}
