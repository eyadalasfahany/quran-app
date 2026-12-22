import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui/UiText';
import { V2Card } from '@/shared/ui/V2Card';

import { streakStarXml } from '../art/streak-glyph';

/**
 * The streak screen's hero, as the frame: a gold card with the sparkle, the number and its unit («يومًا متتاليًا»), the
 * description, and a 1 pt divider above the three numbers. Before the first day the number is replaced by «ابدأ اليوم».
 */
export function StreakHero({
  count,
  unit,
  description,
  stats,
  startLabel,
  testID,
}: {
  /** The formatted current streak; null before the first day. */
  count: string | null;
  unit: string;
  description: string;
  stats: readonly { value: string; label: string }[];
  startLabel: string;
  testID?: string;
}) {
  const { colors } = useTheme();

  return (
    <V2Card style={{ alignItems: 'center', gap: 6, paddingBottom: 16, paddingHorizontal: 18, paddingTop: 20 }} testID={testID} variant="gold">
      <SvgXml accessible={false} xml={streakStarXml(colors.gold, colors.surfaceRaised, 28)} />
      {count === null ? (
        <UiText variant="displayMd" weight={700}>
          {startLabel}
        </UiText>
      ) : (
        <View style={{ alignItems: 'baseline', flexDirection: 'row', gap: 8 }}>
          <UiText style={{ fontSize: 64, lineHeight: 64 }} variant="displayLg" weight={700}>
            {count}
          </UiText>
          <UiText tone="muted" variant="subhead">
            {unit}
          </UiText>
        </View>
      )}
      <UiText align="center" style={{ lineHeight: 22 }} tone="muted" variant="caption">
        {description}
      </UiText>
      <View style={{ alignSelf: 'stretch', borderTopColor: colors.cardStroke, borderTopWidth: 1, flexDirection: 'row', marginTop: 6, paddingTop: 12 }}>
        {stats.map((stat) => (
          <View key={stat.label} style={{ alignItems: 'center', flex: 1, gap: 2 }}>
            <UiText variant="headline" weight={600}>
              {stat.value}
            </UiText>
            <UiText tone="muted" variant="label">
              {stat.label}
            </UiText>
          </View>
        ))}
      </View>
    </V2Card>
  );
}
