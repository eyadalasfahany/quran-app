import type { ReactNode } from 'react';
import { View } from 'react-native';

import type { WindowClass } from '@/core/layout/window-class';
import { useWindowClass } from '@/core/layout/useWindowClass';
import type { ViewMode } from '@/core/storage/view-mode';

const GAP = 10;

/**
 * How many tiles fit a row (frame «Arch tiles»): grid 2, 3 and 4 across compact, medium and expanded; list 1 and 2 on
 * an expanded window. The width class decides, so a foldable or iPad gets more columns, never a device name.
 */
export function archTileColumns(windowClass: WindowClass, mode: ViewMode): number {
  if (mode === 'list') {
    return windowClass === 'expanded' ? 2 : 1;
  }
  if (windowClass === 'expanded') {
    return 4;
  }
  return windowClass === 'medium' ? 3 : 2;
}

/**
 * Rows of arch tiles, `columns` to a row with a gap of 10 both ways. Each cell is as wide as its share of the row and
 * as tall as the row, so tiles in a row are equally tall; a short last row is padded with empty cells.
 */
export function ArchTileGrid<T>({
  items,
  keyOf,
  renderItem,
  mode,
  columns: fixedColumns,
  gap = GAP,
  testID = 'arch-tile-grid',
}: {
  items: readonly T[];
  keyOf: (item: T) => string;
  renderItem: (item: T, index: number) => ReactNode;
  mode: ViewMode;
  /** A fixed number of columns; without it the window class decides. */
  columns?: number;
  gap?: number;
  testID?: string;
}) {
  const windowClass = useWindowClass();
  const columns = fixedColumns ?? archTileColumns(windowClass, mode);
  const rows = Array.from({ length: Math.ceil(items.length / columns) }, (_, row) =>
    items.slice(row * columns, row * columns + columns).map((item, cell) => ({ item, index: row * columns + cell })),
  );

  return (
    <View style={{ gap }} testID={testID}>
      {rows.map((row, rowIndex) => (
        <View key={`row-${rowIndex}`} style={{ flexDirection: 'row', gap }} testID={`${testID}-row-${rowIndex}`}>
          {row.map(({ item, index }) => (
            <View key={keyOf(item)} style={{ flex: 1, minWidth: 0 }}>
              {renderItem(item, index)}
            </View>
          ))}
          {Array.from({ length: columns - row.length }, (_, pad) => (
            <View key={`empty-${pad}`} style={{ flex: 1, minWidth: 0 }} />
          ))}
        </View>
      ))}
    </View>
  );
}
