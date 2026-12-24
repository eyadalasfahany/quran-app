import { retryPolicyFor } from './socket-close-policy';

/**
 * Full jitter: the wait is a random point inside the window for the attempt. The last window repeats. Full jitter stops
 * every phone from retrying in the same instant after Railway's edge or a deploy closes all sockets together.
 */
export const RETRY_WINDOWS_MS = [500, 1_000, 2_000, 4_000, 8_000] as const;

/** A 4100 to 4199 close waits at least this long. */
export const SLOW_RETRY_MIN_MS = 1_000;

/** `attempt` counts from 0. `random` returns a number in [0, 1). */
export function retryWaitMs(attempt: number, random: number): number {
  const index = Math.min(Math.max(attempt, 0), RETRY_WINDOWS_MS.length - 1);
  // The window is the last table entry up to the clamped index, so every attempt past the table repeats the last window.
  const window = RETRY_WINDOWS_MS.slice(0, index + 1).pop() ?? 0;
  return Math.round(random * window);
}

/**
 * The wait before the next dial, given the close code. A 4200 to 4299 close retries at once only for the first attempt,
 * so a repeated code cannot loop without a wait. A 4100 to 4199 close waits at least a second.
 */
export function retryDelayMs(attempt: number, code: number | undefined, random: number): number {
  const policy = retryPolicyFor(code);
  if (policy === 'now' && attempt <= 0) {
    return 0;
  }
  const wait = retryWaitMs(attempt, random);
  if (code !== undefined && code >= 4100 && code <= 4199) {
    return Math.max(SLOW_RETRY_MIN_MS, wait);
  }
  return wait;
}
