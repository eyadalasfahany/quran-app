import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { formatNumber } from '@/core/i18n';
import { useLocale } from '@/core/i18n/useLocale';
import { useTheme } from '@/core/theme';
import { Icon, type IconName } from '@/shared/ui/Icon';
import { UiText } from '@/shared/ui';

const FLAME: IconName = { ios: 'flame.fill', android: 'local_fire_department' };

/**
 * The reading streak in days, with the gold flame (ADR 0118 §5). `stacked` is the stats page (flame 28 above a
 * 22 pt number); `inline` is the Home card (flame 18 beside a 20 pt number). One accessible text: the number and caption.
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
      {stacked ? <Icon color={theme.colors.goldOnBrandSurface} name={FLAME} size={28} /> : null}
      <View style={{ alignItems: 'center', flexDirection: 'row', gap: 4 }}>
        {stacked ? null : <Icon color={theme.colors.goldOnBrandSurface} name={FLAME} size={18} />}
        <UiText
          align="center"
          tone="ink"
          variant={stacked ? 'title' : 'headline'}
          weight={700}
          style={stacked ? undefined : { fontSize: 20, lineHeight: 26 }}
        >
          {shown}
        </UiText>
      </View>
      <UiText align="center" tone="muted" variant="label" weight={400}>
        {caption}
      </UiText>
    </View>
  );
}
