import type { BadgeFamily } from './data/catalog-types';
import { BADGE_GROUPS, type BadgeGroupId, type BadgeView } from './state/contract';

/** Where a row sits in its group's card: the card's top and bottom edges belong to the first and last rows. */
export type RowPosition = 'only' | 'first' | 'middle' | 'last';

export type GridItem =
  | { kind: 'header'; key: string; group: BadgeGroupId }
  | { kind: 'row'; key: string; cells: readonly BadgeView[]; position: RowPosition };

export type GridGroup = BadgeGroupId | 'all';

export function positionOf(index: number, count: number): RowPosition {
  if (count === 1) {
    return 'only';
  }
  if (index === 0) {
    return 'first';
  }
  return index === count - 1 ? 'last' : 'middle';
}

/**
 * The grid's flat rows for the virtualised list: a header per group, then rows of `columns` badges, each row knowing its
 * place in the group's card. Within a family the earned badges come first, each kept in catalog order; the families keep the
 * group's order. Every badge appears exactly once, so a higher level never replaces a lower one, and a row never crosses
 * a group.
 */
export function gridItemsFor(badges: readonly BadgeView[], group: GridGroup, columns: number): GridItem[] {
  const perRow = Math.max(1, Math.floor(columns));
  const groups = group === 'all' ? (Object.keys(BADGE_GROUPS) as BadgeGroupId[]) : [group];
  const byFamily = new Map<BadgeFamily, BadgeView[]>();
  for (const view of badges) {
    const list = byFamily.get(view.def.family) ?? [];
    list.push(view);
    byFamily.set(view.def.family, list);
  }

  const items: GridItem[] = [];
  for (const id of groups) {
    const ordered: BadgeView[] = [];
    for (const family of BADGE_GROUPS[id] as readonly BadgeFamily[]) {
      const inFamily = byFamily.get(family) ?? [];
      ordered.push(...inFamily.filter((view) => view.state === 'earned'), ...inFamily.filter((view) => view.state !== 'earned'));
    }
    if (ordered.length === 0) {
      continue;
    }
    items.push({ kind: 'header', key: `header-${id}`, group: id });
    const chunks: BadgeView[][] = [];
    for (let start = 0; start < ordered.length; start += perRow) {
      chunks.push(ordered.slice(start, start + perRow));
    }
    chunks.forEach((cells, index) => {
      items.push({
        kind: 'row',
        key: `row-${cells.map((cell) => cell.def.id).join('|')}`,
        cells,
        position: positionOf(index, chunks.length),
      });
    });
  }
  return items;
}
