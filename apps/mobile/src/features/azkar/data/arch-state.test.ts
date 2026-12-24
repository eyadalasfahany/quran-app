import { categoryUnitProgress, chooseAzkarArchState } from './arch-state';
import { periodKey } from './progress';

const continued = {
  title: 'FIXTURE title 1',
  completed: 12,
  total: 24,
  categoryId: 'morning',
  entryKey: null,
};

const category = { id: 'evening', title: 'FIXTURE title 2', completed: 0, total: 6 };

describe('chooseAzkarArchState', () => {
  it('continues the scope in progress first', () => {
    expect(chooseAzkarArchState(continued, category)).toEqual({
      state: 'continue',
      title: 'FIXTURE title 1',
      completed: 12,
      total: 24,
      categoryId: 'morning',
      entryKey: null,
    });
  });

  it('starts this time of day when nothing is in progress', () => {
    expect(chooseAzkarArchState(null, category)).toEqual({
      state: 'start',
      title: 'FIXTURE title 2',
      completed: 0,
      total: 6,
      categoryId: 'evening',
      entryKey: null,
    });
  });

  it('is done when every unit of the category is completed', () => {
    expect(chooseAzkarArchState(null, { ...category, completed: 6 })?.state).toBe('done');
  });

  it('is null when the category is not installed', () => {
    expect(chooseAzkarArchState(null, null)).toBeNull();
  });

  it('never marks a category with 0 units as done', () => {
    expect(chooseAzkarArchState(null, { ...category, completed: 0, total: 0 })).toEqual({
      state: 'start',
      title: 'FIXTURE title 2',
      completed: 0,
      total: 0,
      categoryId: 'evening',
      entryKey: null,
    });
  });

  it('clamps completed to the total', () => {
    expect(chooseAzkarArchState(null, { ...category, completed: 9 })).toMatchObject({ state: 'done', completed: 6, total: 6 });
  });

  it('keeps an entry scope to continue without a category', () => {
    expect(chooseAzkarArchState({ ...continued, categoryId: null, entryKey: 'FIXTURE key' }, null)).toMatchObject({
      state: 'continue',
      categoryId: null,
      entryKey: 'FIXTURE key',
    });
  });
});

describe('categoryUnitProgress', () => {
  const now = new Date(2026, 11, 24);
  const summaries = [{ scopeKey: 'category:evening', periodKey: periodKey('daily', now), completedUnits: 4, updatedAt: 1 }];

  it('counts this period and clamps the count to the category units', () => {
    expect(categoryUnitProgress({ id: 'evening', progressPeriod: 'daily', unitCount: 6 }, summaries, now)).toEqual({ completed: 4, total: 6 });
    expect(categoryUnitProgress({ id: 'evening', progressPeriod: 'daily', unitCount: 3 }, summaries, now)).toEqual({ completed: 3, total: 3 });
  });

  it('gives 0 of 0 for a category with no units', () => {
    expect(categoryUnitProgress({ id: 'evening', progressPeriod: 'daily', unitCount: 0 }, [], new Date(2026, 11, 24))).toEqual({
      completed: 0,
      total: 0,
    });
  });
});
