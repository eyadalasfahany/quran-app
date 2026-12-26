import type { SqlExecutor } from '@/core/db/sql-executor';
import { listSeerahEvents } from '@/features/seerah/data';

import { resetSeerahTitles, seerahTitleIndex } from './seerahTitles';

jest.mock('@/features/seerah/data', () => ({ listSeerahEvents: jest.fn() }));

const mockList = listSeerahEvents as jest.Mock;
const executor = {} as SqlExecutor;

beforeEach(() => {
  resetSeerahTitles();
  mockList.mockReset();
});

describe('seerahTitleIndex', () => {
  it('reads the event titles once, in their search form', () => {
    mockList.mockReturnValue([{ id: 'hijra', titleAr: 'الهِجرَةُ إلى المدينة' }]);

    const first = seerahTitleIndex(executor);
    const second = seerahTitleIndex(executor);

    expect(mockList).toHaveBeenCalledTimes(1);
    expect(second).toBe(first);
    expect(first[0]).toMatchObject({ id: 'hijra', title: 'الهِجرَةُ إلى المدينة' });
    expect(first[0]?.form.norm).toContain('الهجره');
  });

  it('is empty when the Seerah content is not installed', () => {
    mockList.mockReturnValue([]);

    expect(seerahTitleIndex(executor)).toEqual([]);
  });

  it('is read again after a reset', () => {
    mockList.mockReturnValue([{ id: 'a', titleAr: 'غزوة' }]);
    seerahTitleIndex(executor);
    resetSeerahTitles();
    seerahTitleIndex(executor);

    expect(mockList).toHaveBeenCalledTimes(2);
  });
});
