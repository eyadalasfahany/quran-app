import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { useWindowClass } from '@/core/layout/useWindowClass';
import type { WindowClass } from '@/core/layout/window-class';
import type { IconName } from '@/shared/ui';

import { HomeTile } from './HomeTile';

export type HomeTileItem = { key: string; icon: IconName; label: string; subtitle?: string; onPress: () => void };

/** Two tiles a row on a phone, three on a tablet or a wide window (frame «HomeV2», ADR 0116). */
export function homeTileColumns(windowClass: WindowClass): number {
  return windowClass === 'compact' ? 2 : 3;
}

// Home's quick-access grid (frame «HomeV2»). The rows are chunks of the columns; a short last row keeps its places
// with empty cells, so its tiles keep the grid's widths.
export function HomeTileRow({ tiles, testID = 'home-tiles' }: { tiles: readonly HomeTileItem[]; testID?: string }) {
  const theme = useTheme();
  const columns = homeTileColumns(useWindowClass());
  const gap = theme.size.homeTileGridGap;
  const rows: HomeTileItem[][] = [];
  for (let index = 0; index < tiles.length; index += columns) {
    rows.push(tiles.slice(index, index + columns));
  }

  return (
    <View style={{ gap }} testID={testID}>
      {rows.map((row, rowIndex) => (
        <View key={rowIndex} style={{ alignItems: 'stretch', flexDirection: 'row', gap }}>
          {row.map((tile) => (
            <HomeTile
              icon={tile.icon}
              key={tile.key}
              label={tile.label}
              onPress={tile.onPress}
              subtitle={tile.subtitle}
              testID={`${testID}-${tile.key}`}
            />
          ))}
          {Array.from({ length: columns - row.length }, (_, index) => (
            <View key={`empty-${index}`} style={{ flex: 1 }} />
          ))}
        </View>
      ))}
    </View>
  );
}
