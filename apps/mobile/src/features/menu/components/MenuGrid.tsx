import { Children, type ReactNode } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';

/**
 * An even grid of Menu cards in rows of `columns` (2 on a phone, 3 where the window is wide, ADR 0036). Null children
 * are dropped; a short last row keeps its cards one column wide. With no cards it draws nothing.
 */
export function MenuGrid({
  columns,
  testID,
  children,
}: {
  columns: 2 | 3;
  testID: string;
  children: ReactNode;
}) {
  const theme = useTheme();
  const items = Children.toArray(children);
  if (items.length === 0) return null;

  const rows = Array.from({ length: Math.ceil(items.length / columns) }, (_, row) =>
    items.slice(row * columns, row * columns + columns),
  );

  return (
    <View style={{ gap: theme.space[3] }} testID={testID}>
      {rows.map((row, index) => (
        <View key={index} style={{ flexDirection: 'row', gap: theme.space[3] }} testID={`${testID}-row-${index}`}>
          {row.map((item, slot) => (
            <View key={slot} style={{ flex: 1, minWidth: 0 }}>
              {item}
            </View>
          ))}
          {Array.from({ length: columns - row.length }, (_, slot) => (
            <View key={`empty-${slot}`} style={{ flex: 1 }} />
          ))}
        </View>
      ))}
    </View>
  );
}
