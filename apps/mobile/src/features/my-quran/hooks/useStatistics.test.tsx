import { act, renderHook, waitFor } from '@testing-library/react-native';

import { addActivity, type RewardsStore } from '@/features/rewards/data/activity-repository';
import { METRICS } from '@/features/rewards/data/metrics';
import { openAzkarUserDb } from '../../../../jest/azkar-test-db';

import { useReadingDays, useStatistics } from './useStatistics';

const TODAY = new Date(2026, 2, 31, 12, 0, 0, 0);

let mockDatabase: ReturnType<typeof openAzkarUserDb>;
const mockDb = { failing: false };

jest.mock('@/core/db/user/open', () => ({
  ...jest.requireActual<typeof import('@/core/db/user/open')>('@/core/db/user/open'),
  openUserDb: () => {
    if (mockDb.failing) {
      throw new Error('closed');
    }
    return { executor: mockDatabase.executor };
  },
}));

jest.mock('expo-router', () => ({ useFocusEffect: () => undefined }));

describe('useStatistics', () => {
  beforeEach(() => {
    mockDatabase = openAzkarUserDb();
    mockDb.failing = false;
    jest.useFakeTimers({ now: TODAY });
  });

  afterEach(() => {
    jest.useRealTimers();
    mockDatabase.database.close();
  });

  it('reads the period after the first frame, from the activity recorded', async () => {
    const store: RewardsStore = { db: mockDatabase.executor, now: () => TODAY.getTime() };
    addActivity(METRICS.quranPages, 7, store);

    const hook = await renderHook(() => useStatistics('week'));
    await act(async () => undefined);
    expect(hook.result.current).toBeNull();

    await act(async () => {
      jest.runOnlyPendingTimers();
    });
    expect(hook.result.current?.pages.total).toBe(7);
  });

  it('is null, never a throw, when the mockDatabase cannot be read', async () => {
    mockDb.failing = true;
    const hook = await renderHook(() => useStatistics('month'));
    await act(async () => undefined);
    await act(async () => {
      jest.runOnlyPendingTimers();
    });
    expect(hook.result.current).toBeNull();
  });

  it('counts the reading days in the last thirty', async () => {
    const store: RewardsStore = { db: mockDatabase.executor, now: () => TODAY.getTime() };
    addActivity(METRICS.readingDay, 1, store);

    const hook = await renderHook(() => useReadingDays(30));
    await act(async () => undefined);
    await act(async () => {
      jest.runOnlyPendingTimers();
    });
    await waitFor(() => expect(hook.result.current).toBe(1));
  });

  it('is null when the reading days cannot be read', async () => {
    mockDb.failing = true;
    const hook = await renderHook(() => useReadingDays(30));
    await act(async () => undefined);
    await act(async () => {
      jest.runOnlyPendingTimers();
    });
    expect(hook.result.current).toBeNull();
  });
});
