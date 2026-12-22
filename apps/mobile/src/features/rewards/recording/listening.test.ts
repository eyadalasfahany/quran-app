import { reportActivity, reportOncePerDay } from './buffer';
import { recordListenTick, recordSurahEnd, resetListenTicks } from './listening';

jest.mock('./buffer', () => ({
  reportActivity: jest.fn(),
  reportOncePerDay: jest.fn(),
}));

const RECITER = 7;

function secondsReported(): number {
  return jest
    .mocked(reportActivity)
    .mock.calls.filter(([metric]) => metric === 'quran_listen_seconds')
    .reduce((total, [, amount = 1]) => total + amount, 0);
}

describe('listening recorder', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    resetListenTicks();
  });

  it('counts the wall clock between two playing ticks, in whole seconds', () => {
    recordListenTick({ reciterId: RECITER, playing: true, ranged: false, now: 0 });
    recordListenTick({ reciterId: RECITER, playing: true, ranged: false, now: 500 });
    recordListenTick({ reciterId: RECITER, playing: true, ranged: false, now: 1000 });
    expect(secondsReported()).toBe(1);
  });

  it('counts at most 2 s for a long gap between ticks, so a stall or a seek adds no more', () => {
    recordListenTick({ reciterId: RECITER, playing: true, ranged: false, now: 0 });
    recordListenTick({ reciterId: RECITER, playing: true, ranged: false, now: 60_000 });
    expect(secondsReported()).toBe(2);
  });

  it('counts nothing while paused, and starts the next span from the resume', () => {
    recordListenTick({ reciterId: RECITER, playing: true, ranged: false, now: 0 });
    recordListenTick({ reciterId: RECITER, playing: false, ranged: false, now: 400 });
    recordListenTick({ reciterId: RECITER, playing: true, ranged: false, now: 30_000 });
    expect(secondsReported()).toBe(0);
    recordListenTick({ reciterId: RECITER, playing: true, ranged: false, now: 31_000 });
    expect(secondsReported()).toBe(1);
  });

  it('counts nothing for a dua verse range', () => {
    recordListenTick({ reciterId: RECITER, playing: true, ranged: true, now: 0 });
    recordListenTick({ reciterId: RECITER, playing: true, ranged: true, now: 1000 });
    expect(secondsReported()).toBe(0);
    expect(reportOncePerDay).not.toHaveBeenCalled();
  });

  it('marks the reciter once a day while it plays', () => {
    recordListenTick({ reciterId: RECITER, playing: true, ranged: false, now: 0 });
    expect(reportOncePerDay).toHaveBeenCalledWith('listen_reciter:7');
  });

  it('counts a surah played to its natural end', () => {
    recordSurahEnd(18);
    expect(reportActivity).toHaveBeenCalledWith('listen_surah:18');
  });
});
