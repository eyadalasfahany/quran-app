import { View } from 'react-native';

import { formatPercent, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { spokenComma, UiText, V2Card, V2Ring } from '@/shared/ui';

/** The gold card at the top of a day or a week: the percent in a ring, its name and one line (frames «Muhasaba», «MuhasabaWeek»). */
export function MuhasabaSummaryCard({ percent, title, line, testID }: { percent: number; title: string; line: string; testID?: string }) {
  const theme = useTheme();
  const locale = useLocale();
  const percentLabel = formatPercent(percent, locale);

  return (
    <V2Card style={{ paddingHorizontal: 18 }} testID={testID} variant="gold">
      <View
        accessibilityLabel={[title, percentLabel, line].join(spokenComma(locale))}
        accessible
        style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[4] }}
      >
        <V2Ring progress={percent / 100} size={84} stroke={8} testID={testID ? `${testID}-ring` : undefined} track={theme.colors.highlightGold}>
          <UiText style={{ fontSize: 19 }} variant="headline" weight={600}>
            {percentLabel}
          </UiText>
        </V2Ring>
        <View style={{ flex: 1, gap: 2, minWidth: 0 }}>
          <UiText style={{ fontSize: 24, lineHeight: 36 }} variant="displaySm">
            {title}
          </UiText>
          <UiText tone="muted" variant="caption">
            {line}
          </UiText>
        </View>
      </View>
    </V2Card>
  );
}
