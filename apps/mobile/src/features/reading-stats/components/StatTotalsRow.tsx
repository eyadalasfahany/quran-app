import { View } from 'react-native';

import { formatNumber } from '@/core/i18n';
import { useLocale } from '@/core/i18n/useLocale';
import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui';

/**
 * The period's totals in equal columns with hairline dividers (screens/frames/redesign-v2/ReadingStatsV2): the value
 * over its label, centred, the dividers in cardStroke. Each column is one accessible text.
 */
export function StatTotalsRow({
  items,
  testID = 'stat-totals-row',
}: {
  items: { value: number; label: string }[];
  testID?: string;
}) {
  const theme = useTheme();
  const locale = useLocale();

  return (
    <View style={{ flexDirection: 'row' }} testID={testID}>
      {items.map((item, index) => {
        const shown = formatNumber(item.value, locale);
        return (
          <View
            accessibilityLabel={`${shown} ${item.label}`}
            accessibilityRole="text"
            accessible
            key={`${item.label}-${index}`}
            style={{
              alignItems: 'center',
              borderColor: theme.colors.cardStroke,
              borderStartWidth: index > 0 ? theme.stroke.hairline : 0,
              flex: 1,
              gap: 2,
            }}
            testID={`${testID}-${index}`}
          >
            <UiText align="center" tone="ink" variant="headline" weight={700} style={{ fontSize: 18, lineHeight: 24 }}>
              {shown}
            </UiText>
            <UiText align="center" tone="muted" variant="caption">
              {item.label}
            </UiText>
          </View>
        );
      })}
    </View>
  );
}
