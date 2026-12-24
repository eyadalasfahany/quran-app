import { median, nextReconnectTrack, NO_RECONNECT, percentile, summarizeEvents, type ArrivedEvent } from './socket-stats';

function event(n: number, count: number, delay: number, sentAtMs = 1_000): ArrivedEvent {
  return { n, count, sentAtMs, arrivedAtMs: sentAtMs + delay };
}

describe('percentile', () => {
  it('takes the nearest rank', () => {
    const values = [10, 20, 30, 40, 50];
    expect(percentile(values, 50)).toBe(30);
    expect(percentile(values, 95)).toBe(50);
    expect(percentile(values, 0)).toBe(10);
    expect(percentile(values, 100)).toBe(50);
  });

  it('is null for an empty list', () => {
    expect(percentile([], 50)).toBeNull();
  });
});

describe('median', () => {
  it('sorts before taking the middle value, and does not reorder its input', () => {
    const values = [90, 10, 50];
    expect(median(values)).toBe(50);
    expect(values).toEqual([90, 10, 50]);
  });

  it('is null when there are no values', () => {
    expect(median([])).toBeNull();
  });
});

describe('summarizeEvents', () => {
  it('reports nothing for no events', () => {
    expect(summarizeEvents([])).toEqual({
      received: 0,
      expected: 0,
      missing: [],
      delayP50: null,
      delayP95: null,
      delayMax: null,
    });
  });

  it('counts a complete run with no missing numbers', () => {
    const stats = summarizeEvents([event(1, 3, 10), event(2, 3, 12), event(3, 3, 11)]);
    expect(stats.received).toBe(3);
    expect(stats.expected).toBe(3);
    expect(stats.missing).toEqual([]);
  });

  it('lists the numbers that did not arrive, from n and count', () => {
    const stats = summarizeEvents([event(1, 5, 10), event(4, 5, 10)]);
    expect(stats.received).toBe(2);
    expect(stats.expected).toBe(5);
    expect(stats.missing).toEqual([2, 3, 5]);
  });

  it('counts a repeated event once, by its first arrival', () => {
    const stats = summarizeEvents([event(1, 2, 10), event(1, 2, 90), event(2, 2, 10)]);
    expect(stats.received).toBe(2);
    expect(stats.missing).toEqual([]);
  });

  it('measures each delay against the fastest event, so the clock difference cancels out', () => {
    const shifted = [event(1, 3, 100, 5_000), event(2, 3, 130, 5_000), event(3, 3, 160, 5_000)];
    const stats = summarizeEvents(shifted);
    expect(stats.delayMax).toBe(60);
    expect(stats.delayP50).toBe(30);
  });

  it('gives the 95th percentile of the relative delays', () => {
    const events = Array.from({ length: 20 }, (_, index) => event(index + 1, 20, index * 10));
    const stats = summarizeEvents(events);
    expect(stats.delayP95).toBe(180);
    expect(stats.delayMax).toBe(190);
  });
});

describe('nextReconnectTrack', () => {
  it('records how long it took to be connected again after a drop', () => {
    let track = nextReconnectTrack(NO_RECONNECT, 'connected', 0);
    track = nextReconnectTrack(track, 'waiting', 1_000);
    track = nextReconnectTrack(track, 'connecting', 1_500);
    track = nextReconnectTrack(track, 'connected', 2_300);
    expect(track.lastReconnectMs).toBe(1_300);
    expect(track.droppedAtMs).toBeNull();
  });

  it('keeps the first moment of a drop when the socket keeps retrying', () => {
    let track = nextReconnectTrack(NO_RECONNECT, 'connected', 0);
    track = nextReconnectTrack(track, 'waiting', 1_000);
    track = nextReconnectTrack(track, 'connecting', 2_000);
    expect(track.droppedAtMs).toBe(1_000);
  });

  it('does not count the first connection as a reconnect', () => {
    const track = nextReconnectTrack(NO_RECONNECT, 'connecting', 0);
    expect(nextReconnectTrack(track, 'connected', 500).lastReconnectMs).toBeNull();
  });

  it('does not start a reconnect when the client is closed on purpose', () => {
    let track = nextReconnectTrack(NO_RECONNECT, 'connected', 0);
    track = nextReconnectTrack(track, 'closed', 1_000);
    expect(track.droppedAtMs).toBeNull();
  });
});
