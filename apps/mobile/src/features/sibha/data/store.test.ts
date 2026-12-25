import { act, cleanup, renderHook } from '@testing-library/react-native';

import { storage, storageKeys } from '@/core/storage/mmkv';

import { reportActivity, reportOncePerDay } from '@/features/rewards/recording/buffer';
import { DEFAULT_SIBHA_STATE } from './model';
import {
  addSibhaTodayTap,
  readSibhaState,
  readSibhaTodayTotal,
  recordSibhaTap,
  saveSibhaState,
  useSibhaState,
  setMisbahaGoalDone,
  readMisbahaGoalDone,
  useSibhaTodayTotal,
} from './store';

// Local noon, so the local date is the same on every machine.
const day1 = new Date(2026, 10, 1, 12, 0, 0);
const day2 = new Date(2026, 10, 2, 12, 0, 0);

jest.mock('@/features/rewards/recording/buffer', () => ({
  deferActivity: jest.fn(),
  reportActivity: jest.fn(),
  reportOncePerDay: jest.fn(),
  subscribeActivity: jest.fn(),
}));

describe('misbaha store', () => {
  beforeEach(() => {
    storage.remove(storageKeys.sibha.state);
    storage.remove(storageKeys.sibha.today);
  });

  it('starts from the default counter and no taps today', () => {
    expect(readSibhaState()).toEqual(DEFAULT_SIBHA_STATE);
    expect(readSibhaTodayTotal(day1)).toBe(0);
  });

  it('persists the count, target, label and rounds across reads', () => {
    saveSibhaState({ count: 7, label: 'تسمية تجريبية', rounds: 2, target: 33 });

    expect(readSibhaState()).toEqual({
      count: 7,
      label: 'تسمية تجريبية',
      rounds: 2,
      target: 33,
    });
  });

  it('persists a no-limit counter with its count and no rounds', () => {
    saveSibhaState({ count: 250, label: '', rounds: 0, target: null });

    expect(readSibhaState()).toEqual({
      count: 250,
      label: '',
      rounds: 0,
      target: null,
    });
  });

  it('counts each tap into the saved counter and into today’s total', () => {
    saveSibhaState({ count: 0, label: '', rounds: 0, target: 3 });

    expect(recordSibhaTap(day1)).toMatchObject({
      reachedTarget: false,
      todayTotal: 1,
      state: { count: 1, target: 3 },
    });
    recordSibhaTap(day1);
    expect(recordSibhaTap(day1)).toMatchObject({
      reachedTarget: true,
      todayTotal: 3,
      state: { count: 0, rounds: 1, target: 3 },
    });
    expect(readSibhaState()).toMatchObject({ count: 0, rounds: 1 });
    expect(readSibhaTodayTotal(day1)).toBe(3);
  });

  it('keeps today’s total counting every tap across rounds', () => {
    saveSibhaState({ count: 0, label: '', rounds: 0, target: 2 });
    for (let i = 0; i < 5; i += 1) {
      recordSibhaTap(day1);
    }

    expect(readSibhaState()).toMatchObject({ count: 1, rounds: 2 });
    expect(readSibhaTodayTotal(day1)).toBe(5);
  });

  it('starts today’s total again on a new local date, and keeps the count', () => {
    saveSibhaState({ count: 40, label: '', rounds: 0, target: 100 });
    addSibhaTodayTap(day1);
    addSibhaTodayTap(day1);

    expect(readSibhaTodayTotal(day2)).toBe(0);
    expect(addSibhaTodayTap(day2)).toBe(1);
    expect(readSibhaState().count).toBe(40);
  });

  it('useSibhaState re-renders a mounted hook after saveSibhaState', async () => {
    const { result } = await renderHook(() => useSibhaState());
    expect(result.current).toEqual(DEFAULT_SIBHA_STATE);

    await act(async () => {
      saveSibhaState({ count: 21, label: '', rounds: 0, target: 33 });
    });

    expect(result.current).toEqual({
      count: 21,
      label: '',
      rounds: 0,
      target: 33,
    });
  });
});

describe('misbaha store rewards recording', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    storage.remove(storageKeys.sibha.state);
    storage.remove(storageKeys.sibha.today);
  });

  it('reports every counted tap once, from the app and from the widget or watch merge alike', () => {
    recordSibhaTap(day1);
    addSibhaTodayTap(day1);
    expect(reportActivity).toHaveBeenCalledTimes(2);
    expect(reportActivity).toHaveBeenCalledWith('sibha_taps');
  });

  it('reports the target once a day, when a tap reaches it', () => {
    saveSibhaState({ ...DEFAULT_SIBHA_STATE, count: 99, target: 100 });
    recordSibhaTap(day1);
    expect(reportOncePerDay).toHaveBeenCalledWith('sibha_target');
  });

  it('reports no target before it is reached', () => {
    recordSibhaTap(day1);
    expect(reportOncePerDay).not.toHaveBeenCalled();
  });
});

describe('useSibhaTodayTotal across midnight', () => {
  beforeEach(() => {
    storage.remove(storageKeys.sibha.today);
    jest.useFakeTimers({ now: new Date(2026, 10, 1, 23, 58, 0) });
  });

  afterEach(async () => {
    await act(async () => {
      jest.runOnlyPendingTimers();
      cleanup();
    });
    jest.useRealTimers();
  });

  it('goes to zero at midnight by the timers alone', async () => {
    addSibhaTodayTap(new Date(2026, 10, 1, 23, 57, 0));
    addSibhaTodayTap(new Date(2026, 10, 1, 23, 57, 30));
    const { result } = await renderHook(() => useSibhaTodayTotal());
    expect(result.current).toBe(2);

    act(() => {
      jest.advanceTimersByTime(3 * 60_000);
    });

    expect(result.current).toBe(0);
  });
});

describe('misbaha goal marked done by hand', () => {
  beforeEach(() => {
    storage.remove(storageKeys.sibha.state);
    storage.remove(storageKeys.sibha.today);
    storage.remove(storageKeys.sibha.goalDone);
    jest.useFakeTimers({ now: new Date(2026, 10, 1, 23, 58, 0) });
  });

  afterEach(async () => {
    await act(async () => {
      jest.runOnlyPendingTimers();
      cleanup();
    });
    jest.useRealTimers();
  });

  it('marks and unmarks the goal for today, and never adds a tap', () => {
    addSibhaTodayTap(day1);
    const before = storage.getString(storageKeys.sibha.today);

    setMisbahaGoalDone(true, day1);
    expect(readMisbahaGoalDone(day1)).toBe(true);
    expect(storage.getString(storageKeys.sibha.today)).toBe(before);
    expect(readSibhaTodayTotal(day1)).toBe(1);

    setMisbahaGoalDone(false, day1);
    expect(readMisbahaGoalDone(day1)).toBe(false);
    expect(storage.contains(storageKeys.sibha.goalDone)).toBe(false);
  });

  it('is not done on another day', () => {
    setMisbahaGoalDone(true, day1);

    expect(readMisbahaGoalDone(day2)).toBe(false);
  });
});
