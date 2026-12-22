import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui';

export type FigureItem = { value: string; label: string; spoken?: string };

/** The four figures under the chart: pages, ayahs, reading minutes and days read. An unknown figure has its own spoken text. */
export function StatisticsFigures({ items, testID = 'statistics-figures' }: { items: readonly FigureItem[]; testID?: string }) {
  const theme = useTheme();
  const { colors } = theme;

  return (
    <View style={{ borderTopColor: colors.cardStroke, borderTopWidth: 1, flexDirection: 'row', paddingTop: theme.space[3] }} testID={testID}>
      {items.map((item) => (
        <View
          accessibilityLabel={item.spoken ?? `${item.value} ${item.label}`}
          accessible
          key={item.label}
          style={{ alignItems: 'center', flex: 1, gap: 2 }}
        >
          <UiText style={{ fontSize: 17, lineHeight: 24 }} variant="headline" weight={600}>
            {item.value}
          </UiText>
          <UiText tone="muted" variant="label">
            {item.label}
          </UiText>
        </View>
      ))}
    </View>
  );
}
