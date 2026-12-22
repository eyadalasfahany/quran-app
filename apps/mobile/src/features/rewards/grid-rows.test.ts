import { BADGE_GROUPS } from './state/contract';
import { gridItemsFor, positionOf, type GridItem } from './grid-rows';
import type { BadgeView } from './state/contract';
import type { BadgeDef, BadgeFamily } from './data/catalog-types';

function view(id: string, family: BadgeDef['family'], state: BadgeView['state']): BadgeView {
  return {
    def: { id, family, art: 'mushaf', tier: 'bronze', hidden: false, rule: { kind: 'sum', metric: 'm', target: 1 }, text: { titleKey: 'k', descriptionKey: 'k' } },
    state,
    progress: { value: 0, target: 1, earned: state === 'earned' },
    earnedAt: state === 'earned' ? 1 : null,
  };
}

function cellIds(items: readonly GridItem[]): string[] {
  return items.flatMap((item) => (item.kind === 'row' ? item.cells.map((cell) => cell.def.id) : []));
}

describe('gridItemsFor', () => {
  it('shows every badge exactly once, so none replaces another, for 431 badges', () => {
    const families: readonly BadgeFamily[] = BADGE_GROUPS.quran;
    const badges: BadgeView[] = Array.from({ length: 431 }, (_, index) =>
      view(`b${index}`, families[index % families.length] ?? 'surah', index % 3 === 0 ? 'earned' : 'locked'),
    );
    for (const columns of [3, 4, 5]) {
      const ids = cellIds(gridItemsFor(badges, 'all', columns));
      expect(ids).toHaveLength(badges.filter((b) => families.includes(b.def.family)).length);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it('puts earned badges first within a family, each in catalog order', () => {
    const badges = [view('a', 'surah', 'locked'), view('b', 'surah', 'earned'), view('c', 'surah', 'locked'), view('d', 'surah', 'earned')];
    expect(cellIds(gridItemsFor(badges, 'quran', 3))).toEqual(['b', 'd', 'a', 'c']);
  });

  it('starts each group with a header and never mixes groups in a row', () => {
    const badges = [view('q', 'surah', 'earned'), view('h', 'hadith', 'earned')];
    const items = gridItemsFor(badges, 'all', 3);
    expect(items.map((item) => item.kind)).toEqual(['header', 'row', 'header', 'row']);
    expect(items[2]).toMatchObject({ kind: 'header', group: 'hadith' });
  });

  it('filters to one group', () => {
    const badges = [view('q', 'surah', 'earned'), view('h', 'hadith', 'earned')];
    expect(cellIds(gridItemsFor(badges, 'hadith', 3))).toEqual(['h']);
  });

  it('chunks rows by the column count, with the last row partly filled', () => {
    const badges = Array.from({ length: 7 }, (_, index) => view(`s${index}`, 'surah', 'locked'));
    const rows = gridItemsFor(badges, 'quran', 3).filter((item) => item.kind === 'row');
    expect(rows.map((row) => (row.kind === 'row' ? row.cells.length : 0))).toEqual([3, 3, 1]);
  });

  it('returns no items for an empty group', () => {
    expect(gridItemsFor([], 'all', 3)).toEqual([]);
  });

  it('marks a single row as the only row, and the ends of a longer group as first and last', () => {
    const badges = Array.from({ length: 7 }, (_, index) => view(`s${index}`, 'surah', 'locked'));
    const rows = gridItemsFor(badges, 'quran', 3).filter((item) => item.kind === 'row');
    expect(rows.map((row) => (row.kind === 'row' ? row.position : ''))).toEqual(['first', 'middle', 'last']);
    const single = gridItemsFor([view('a', 'surah', 'locked')], 'quran', 3).filter((item) => item.kind === 'row');
    expect(single.map((row) => (row.kind === 'row' ? row.position : ''))).toEqual(['only']);
  });

  it('gives a 114-badge family the same card rule, so a long group still virtualises as rows', () => {
    const badges = Array.from({ length: 114 }, (_, index) => view(`surah.${index}`, 'surah', 'locked'));
    const rows = gridItemsFor(badges, 'quran', 3).filter((item) => item.kind === 'row');
    expect(rows).toHaveLength(38);
    expect(rows[0]).toMatchObject({ position: 'first' });
    expect(rows[37]).toMatchObject({ position: 'last' });
  });

  it('computes the position from the index and the count', () => {
    expect(positionOf(0, 1)).toBe('only');
    expect(positionOf(0, 4)).toBe('first');
    expect(positionOf(2, 4)).toBe('middle');
    expect(positionOf(3, 4)).toBe('last');
  });
});
