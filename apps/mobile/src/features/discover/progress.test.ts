import { computeDiscoverProgress } from './progress';
import { DISCOVER_ENTRIES, type DiscoverId } from './registry';
import type { DiscoverState } from './store';

const ALL_IDS = DISCOVER_ENTRIES.map((entry) => entry.id);

function state(overrides: Partial<DiscoverState> = {}): DiscoverState {
  return { done: [], acknowledged: null, tourStep: null, ...overrides };
}

describe('computeDiscoverProgress', () => {
  it('counts nothing done for a new person, with no badges', () => {
    const progress = computeDiscoverProgress(DISCOVER_ENTRIES, state());
    expect(progress.total).toBe(14);
    expect(progress.doneCount).toBe(0);
    expect(progress.rows.some((row) => row.isNew)).toBe(false);
  });

  it('counts done rows and keeps the pending rows in registry order', () => {
    const done: DiscoverId[] = ['reader.mushaf', 'reader.reading', 'my-quran'];
    const progress = computeDiscoverProgress(DISCOVER_ENTRIES, state({ done }));
    expect(progress.doneCount).toBe(3);
    expect(progress.pending.map((row) => row.entry.id).slice(0, 3)).toEqual([
      'reader.focus',
      'reader.tafsir',
      'seerah',
    ]);
  });

  it('badges only rows missing from the acknowledged set', () => {
    const acknowledged: DiscoverId[] = ALL_IDS.filter((id) => id !== 'reader.tafsir' && id !== 'app.widget');
    const progress = computeDiscoverProgress(DISCOVER_ENTRIES, state({ acknowledged, done: acknowledged }));
    expect(progress.rows.filter((row) => row.isNew).map((row) => row.entry.id)).toEqual(['reader.tafsir', 'app.widget']);
  });
});
