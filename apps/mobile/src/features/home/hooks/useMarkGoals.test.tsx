import { renderHook } from '@testing-library/react-native';

import { completeUnits, getProgressRows, markSessionComplete } from '@/features/azkar/data/progress-repository';
import { listCategoryUnits, getCategory } from '@/features/azkar/data/content-repository';
import { reportAzkarCompletion, reportDhikrTap } from '@/features/rewards/recording/azkar';
import { markWird, resolveTodayWird } from '@/features/khatma/mark-today';
import { readMisbahaGoalDone, setMisbahaGoalDone } from '@/features/sibha/data/store';

import { useMarkGoals } from './useMarkGoals';

const mockViews: unknown[] = [];
jest.mock('@/features/khatma/hooks/useKhatmaViews', () => ({ useKhatmaViews: () => mockViews }));

jest.mock('@/features/azkar/data/azkar-period', () => ({
  azkarPeriodKey: (period: string) => (period === 'per_prayer' ? 'per-prayer-key' : 'daily-key'),
}));

jest.mock('@/features/azkar/data/content-repository', () => ({
  getCategory: jest.fn(),
  listCategoryUnits: jest.fn(),
}));

jest.mock('@/features/azkar/data/progress-repository', () => ({
  completeUnits: jest.fn(),
  getProgressRows: jest.fn(() => []),
  markSessionComplete: jest.fn(),
  resetScope: jest.fn(),
  uncompleteUnits: jest.fn(),
}));

jest.mock('@/features/rewards/recording/azkar', () => ({
  reportAzkarCompletion: jest.fn(),
  reportDhikrTap: jest.fn(),
}));

jest.mock('@/features/khatma/mark-today', () => ({
  markWird: jest.fn(),
  openWirdExecutor: () => ({}),
  resolveTodayWird: jest.fn(),
  wirdPlaces: () => ({ from: 'آية 1', to: 'آية 7' }),
}));

jest.mock('@/features/sibha/data/store', () => ({
  readMisbahaGoalDone: jest.fn(() => false),
  setMisbahaGoalDone: jest.fn(),
}));

const UNITS = [
  { unitKey: 'a', requiredCount: 3 },
  { unitKey: 'b', requiredCount: null },
];

async function setup() {
  const view = await renderHook(() => useMarkGoals());
  return view.result.current;
}

describe('useMarkGoals', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockViews.length = 0;
    (getCategory as jest.Mock).mockReturnValue({ id: 'morning', progressPeriod: 'daily' });
    (listCategoryUnits as jest.Mock).mockReturnValue(UNITS);
    (getProgressRows as jest.Mock).mockReturnValue([]);
    (readMisbahaGoalDone as jest.Mock).mockReturnValue(false);
    (resolveTodayWird as jest.Mock).mockReturnValue(null);
  });

  it('marks a session the way the category page does, and reports no counted tap', async () => {
    const goals = await setup();

    goals.markGoal('session:morning');

    expect(completeUnits).toHaveBeenCalledWith('category:morning', 'daily-key', [
      { requiredCount: 3, unitKey: 'a' },
      { requiredCount: null, unitKey: 'b' },
    ]);
    expect(markSessionComplete).toHaveBeenCalledWith('category:morning', 'daily-key');
    expect(reportAzkarCompletion).toHaveBeenCalledTimes(1);
    expect(reportDhikrTap).not.toHaveBeenCalled();
  });

  it('reads the units the page and the session count use: no variation overrides, the current locale', async () => {
    const goals = await setup();

    goals.markGoal('session:morning');

    expect(listCategoryUnits).toHaveBeenCalledWith({}, 'morning', 'ar');
  });

  it('uses the after-prayer period for an after-prayer session', async () => {
    (getCategory as jest.Mock).mockReturnValue({ id: 'after_prayer', progressPeriod: 'per_prayer' });
    const goals = await setup();

    goals.markGoal('session:after_prayer');

    expect(getProgressRows).toHaveBeenCalledWith('category:after_prayer', 'per-prayer-key');
    expect(completeUnits).toHaveBeenCalledWith('category:after_prayer', 'per-prayer-key', expect.any(Array));
  });

  it('does nothing for a session that is already done or has no units', async () => {
    (getProgressRows as jest.Mock).mockReturnValue([
      { itemKey: 'a', completedAt: 1 },
      { itemKey: 'b', completedAt: 1 },
    ]);
    const goals = await setup();
    goals.markGoal('session:morning');
    expect(completeUnits).not.toHaveBeenCalled();

    (listCategoryUnits as jest.Mock).mockReturnValue([]);
    goals.markGoal('session:morning');
    expect(completeUnits).not.toHaveBeenCalled();
  });

  it('records the leading khatma wird for today', async () => {
    const view = { plan: { id: 'p' }, upcoming: false, doneToday: false, progress: { todayTarget: 5 } };
    mockViews.push(view);
    const wird = { ayahCount: 10, completesPlan: false, from: { id: 1 }, to: { id: 7, page: 2 } };
    (resolveTodayWird as jest.Mock).mockReturnValue(wird);
    const goals = await setup();

    goals.markGoal('wird');

    expect(markWird).toHaveBeenCalledWith(view, wird);
  });

  it('records nothing for the wird when there is no wird to record', async () => {
    mockViews.push({ plan: { id: 'p' }, upcoming: false, doneToday: false, progress: { todayTarget: 5 } });
    const goals = await setup();

    goals.markGoal('wird');

    expect(markWird).not.toHaveBeenCalled();
  });

  it('marks the misbaha goal done for today, unless it already is', async () => {
    const goals = await setup();
    goals.markGoal('misbaha');
    expect(setMisbahaGoalDone).toHaveBeenCalledWith(true, expect.any(Date));

    (setMisbahaGoalDone as jest.Mock).mockClear();
    (readMisbahaGoalDone as jest.Mock).mockReturnValue(true);
    goals.markGoal('misbaha');
    expect(setMisbahaGoalDone).not.toHaveBeenCalled();
  });

  it('marks every goal given and skips the ones already done', async () => {
    (getProgressRows as jest.Mock).mockReturnValue([
      { itemKey: 'a', completedAt: 1 },
      { itemKey: 'b', completedAt: 1 },
    ]);
    const goals = await setup();

    goals.markAll(['session:morning', 'misbaha']);

    expect(completeUnits).not.toHaveBeenCalled();
    expect(setMisbahaGoalDone).toHaveBeenCalledWith(true, expect.any(Date));
  });

  it('keeps going when one goal fails', async () => {
    mockViews.push({ plan: { id: 'p' }, upcoming: false, doneToday: false, progress: { todayTarget: 5 } });
    (resolveTodayWird as jest.Mock).mockImplementation(() => {
      throw new Error('no content');
    });
    const goals = await setup();

    expect(() => goals.markAll(['wird', 'session:morning', 'misbaha'])).not.toThrow();
    expect(completeUnits).toHaveBeenCalled();
    expect(setMisbahaGoalDone).toHaveBeenCalledWith(true, expect.any(Date));
  });

  it('offers the wird preview for the confirm, with its places', async () => {
    mockViews.push({ plan: { id: 'p' }, upcoming: false, doneToday: false, progress: { todayTarget: 5 } });
    (resolveTodayWird as jest.Mock).mockReturnValue({ ayahCount: 2, completesPlan: true, from: { id: 1 }, to: { id: 7 } });
    const goals = await setup();

    expect(goals.previewWird()).toEqual({ completesPlan: true, from: 'آية 1', to: 'آية 7' });
  });
});
