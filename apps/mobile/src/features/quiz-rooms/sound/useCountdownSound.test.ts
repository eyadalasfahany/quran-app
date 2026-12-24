import { act, renderHook } from '@testing-library/react-native';

import { playQuizSound } from './quiz-sounds';
import { useCountdownSound } from './useCountdownSound';

jest.mock('./quiz-sounds', () => ({ holdQuizSounds: jest.fn(() => () => undefined), playQuizSound: jest.fn(() => Promise.resolve()) }));
const played = () => jest.mocked(playQuizSound).mock.calls.map(([name]) => name);
const now = () => Date.now();

describe('useCountdownSound', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: 1_000_000 });
    jest.clearAllMocks();
  });
  afterEach(() => {
    jest.useRealTimers();
  });
  const pass = (ms: number) => act(async () => void jest.advanceTimersByTime(ms));

  it('sounds at 5, 4, 3 and 2 seconds left, and higher at 1', async () => {
    await renderHook(() => useCountdownSound({ closesAtMs: 1_010_000, now, open: true }));
    await pass(4_900);
    expect(played()).toEqual([]);
    await pass(200);
    expect(played()).toEqual(['tick']);
    await pass(5_000);
    expect(played()).toEqual(['tick', 'tick', 'tick', 'tick', 'tickLast']);
  });

  it('stops when the question closes early', async () => {
    const view = await renderHook((open: boolean) => useCountdownSound({ closesAtMs: 1_010_000, now, open }), { initialProps: true });
    await pass(6_100);
    expect(played()).toHaveLength(2);
    await view.rerender(false);
    await pass(10_000);
    expect(played()).toHaveLength(2);
  });

  it('skips the tones it is too late for: a return with 3 seconds left plays only what is left', async () => {
    jest.setSystemTime(1_007_100);
    await renderHook(() => useCountdownSound({ closesAtMs: 1_010_000, now, open: true }));
    await pass(3_000);
    expect(played()).toEqual(['tick', 'tick', 'tickLast']);
  });

  it('is silent after the end', async () => {
    jest.setSystemTime(1_020_000);
    await renderHook(() => useCountdownSound({ closesAtMs: 1_010_000, now, open: true }));
    await pass(5_000);
    expect(played()).toEqual([]);
  });
});
