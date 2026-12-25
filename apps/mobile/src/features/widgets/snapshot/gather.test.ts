import { buildDailyProgress } from '@/features/home/data/daily-progress';
import { planProgress } from '@/features/khatma/data/plan';
import { listActivePlans, listLogsForPlan } from '@/features/khatma/data/repository';
import { resolvePlanBounds } from '@/features/khatma/plan-bounds';

import { readMisbahaGoalDone } from '@/features/sibha/data/store';

import { gatherWidgetSnapshot } from './gather';

// The wird is the only block under test: the other sources are stubbed to empty values.
jest.mock('@/core/db/content/open', () => ({ openContentDb: () => ({ executor: {} }) }));
jest.mock('@/core/i18n/i18n', () => ({ i18n: { getFixedT: () => (key: string) => key } }));
jest.mock('@/core/i18n/locale', () => ({ getLocale: () => 'ar' }));
jest.mock('@/features/home/data/daily-progress', () => ({
  buildDailyProgress: jest.fn(() => ({ percent: 0, rows: [] })),
}));
jest.mock('@/features/home/data/daily-progress-lines', () => ({ dailyProgressLines: () => [] }));
jest.mock('@/features/azkar/data/content-repository', () => ({
  hasAzkarContent: () => false,
  listCategories: () => [],
}));
jest.mock('@/features/azkar/data/category-progress', () => ({ categoryPeriodProgress: () => ({}) }));
jest.mock('@/features/azkar/data/progress-summary-store', () => ({ azkarProgressSummaries: { getSnapshot: () => ({}) } }));
jest.mock('@/features/daily-goals/data/goals', () => ({
  readDailyGoals: () => ({ misbahaTarget: null, sessions: [], wird: true }),
}));
jest.mock('@/features/khatma/data/repository', () => ({
  listActivePlans: jest.fn(() => []),
  listLogsForPlan: jest.fn(() => []),
}));
jest.mock('@/features/khatma/plan-bounds', () => ({ resolvePlanBounds: jest.fn() }));
jest.mock('@/features/reader/data/chapters', () => ({ getChapter: () => undefined }));
jest.mock('@/features/reader/data/verses', () => ({ getVerseByKey: () => undefined }));
jest.mock('@/features/reader/anchor/reading-anchor', () => ({ resolveInitialAnchor: () => ({ verseKey: '1:1' }) }));
jest.mock('@/features/salah/data/location-cache', () => ({ loadPrayerLocation: async () => null }));
jest.mock('@/features/sibha/data/store', () => ({
  readMisbahaGoalDone: jest.fn(() => false),
  readSibhaState: () => ({ count: 0, target: 100 }),
  readSibhaTodayTotal: () => 0,
}));
jest.mock('./labels', () => ({ buildWidgetLabels: () => ({}) }));
jest.mock('./build-snapshot', () => ({ buildWidgetSnapshot: (input: unknown) => input }));
jest.mock('./prayer-entries', () => ({ prayerTimelineFor: () => ({ entries: [], validUntil: 0 }) }));
jest.mock('./store', () => ({ readWidgetSnapshot: () => null }));
jest.mock('./widget-color-mode', () => ({
  isAfterMaghrib: () => false,
  resolveWidgetColorMode: () => 'light',
}));

const NOW = new Date(2026, 10, 1, 12, 0, 0);
const TODAY = '2026-11-01';

function plan(id: string, startDate: string) {
  return { durationDays: 30, endVerseId: 6236, id, name: null, startDate, startVerseId: 1, status: 'active' };
}

function targetOf(p: ReturnType<typeof plan>): number {
  return planProgress(p as never, [], TODAY, 604).todayTarget;
}

describe('gatherWidgetSnapshot wird', () => {
  beforeEach(() => {
    jest.mocked(resolvePlanBounds).mockReturnValue({ pagesTotal: 604 } as unknown as ReturnType<typeof resolvePlanBounds>);
    jest.mocked(listLogsForPlan).mockImplementation(() => []);
  });

  it('reads the leading khatma: the first one is done today, so the second one is the wird', async () => {
    const a = plan('a', '2026-10-25');
    const b = plan('b', '2026-10-26');
    jest.mocked(listActivePlans).mockReturnValue([a, b] as never);
    jest.mocked(listLogsForPlan).mockImplementation((id: string) =>
      id === 'a' ? ([{ date: TODAY, pagesRead: targetOf(a), planId: 'a' }] as never) : [],
    );

    const snapshot = await gatherWidgetSnapshot(NOW);

    expect(snapshot.wird).toEqual({ done: 0, target: targetOf(b) });
  });
});

describe('gatherWidgetSnapshot misbaha goal', () => {
  it('passes a goal marked done by hand to the progress, so the widgets show it done', async () => {
    jest.mocked(readMisbahaGoalDone).mockReturnValue(true);

    await gatherWidgetSnapshot(NOW);

    expect(buildDailyProgress).toHaveBeenLastCalledWith(expect.objectContaining({ misbahaDone: true }));
    jest.mocked(readMisbahaGoalDone).mockReturnValue(false);
  });
});
