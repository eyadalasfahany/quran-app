import { retryDelayMs, retryWaitMs, RETRY_WINDOWS_MS } from './socket-backoff';

describe('retryWaitMs', () => {
  it('draws from windows of 0.5, 1, 2, 4, then 8 seconds', () => {
    expect(RETRY_WINDOWS_MS).toEqual([500, 1_000, 2_000, 4_000, 8_000]);
    expect([0, 1, 2, 3, 4].map((attempt) => retryWaitMs(attempt, 1))).toEqual([500, 1_000, 2_000, 4_000, 8_000]);
  });

  it('is a random point inside the window (full jitter), so zero is possible', () => {
    expect(retryWaitMs(2, 0)).toBe(0);
    expect(retryWaitMs(2, 0.5)).toBe(1_000);
  });

  it('keeps the last window for every attempt after the fifth', () => {
    expect(retryWaitMs(9, 1)).toBe(8_000);
    expect(retryWaitMs(100, 1)).toBe(8_000);
  });

  it('treats a negative attempt as the first one', () => {
    expect(retryWaitMs(-3, 1)).toBe(500);
  });
});

describe('retryDelayMs', () => {
  it('retries at once for a 4200 close only on the first attempt', () => {
    expect(retryDelayMs(0, 4200, 1)).toBe(0);
    expect(retryDelayMs(1, 4200, 1)).toBe(1_000);
    expect(retryDelayMs(3, 4299, 0.5)).toBe(2_000);
  });

  it('waits at least 1 second for a 4100 close', () => {
    expect(retryDelayMs(0, 4100, 0)).toBe(1_000);
    expect(retryDelayMs(3, 4150, 1)).toBe(4_000);
  });

  it('uses the full-jitter windows for a normal drop or an error with no code', () => {
    expect(retryDelayMs(0, 1006, 1)).toBe(500);
    expect(retryDelayMs(2, undefined, 0.5)).toBe(1_000);
  });
});
