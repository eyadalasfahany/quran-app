import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { formatNumber } from '@/core/i18n';
import { useLocale } from '@/core/i18n/useLocale';
import { useTheme } from '@/core/theme';
import { Icon, type IconName, UiText } from '@/shared/ui';

const FLAME: IconName = { ios: 'flame.fill', android: 'local_fire_department' };

/**
 * The reading streak in days, with the gold flame (ADR 0118 §5; screens/frames/redesign-v2). The flame and the number sit
 * in one row, and the caption «أيام متتالية» goes under them. `stacked` is the stats page (flame 22, number 26); `inline`
 * is the Home card (flame 18, number 20). One accessible text: the number and caption.
 */
export function StreakBadge({
  days,
  layout,
  testID = 'streak-badge',
}: {
  days: number;
  layout: 'stacked' | 'inline';
  testID?: string;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const locale = useLocale();
  const shown = formatNumber(days, locale);
  const caption = t('readingStats.streak.days', { count: days });
  const stacked = layout === 'stacked';

  return (
    <View
      accessibilityLabel={`${shown} ${caption}`}
      accessibilityRole="text"
      accessible
      style={{ alignItems: 'center', gap: 2, minWidth: 64 }}
      testID={testID}
    >
      <View style={{ alignItems: 'center', flexDirection: 'row', gap: 4 }}>
        <Icon color={theme.colors.gold} name={FLAME} size={stacked ? 22 : 18} />
        <UiText
          align="center"
          tone="ink"
          variant="displayMd"
          weight={700}
          style={stacked ? { fontSize: 26, lineHeight: 32 } : { fontSize: 20, lineHeight: 26 }}
        >
          {shown}
        </UiText>
      </View>
      <UiText align="center" tone="muted" variant="label" weight={400} style={{ fontSize: 11, lineHeight: 14 }}>
        {caption}
      </UiText>
    </View>
  );
}
