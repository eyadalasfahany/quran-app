import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { formatNumber } from '@/core/i18n';
import { useLocale } from '@/core/i18n/useLocale';
import { useTheme } from '@/core/theme';
import { UiText, V2Ring } from '@/shared/ui';

/**
 * Today's pages against the daily goal, as a ring (screens/frames/redesign-v2/ReadingStatsV2: 76 pt, stroke 8): the brand
 * arc on a gold-soft track, with the pages over «من ٥» in the centre.
 */
export function TodayPagesRing({
  pages,
  target,
  size = 76,
  testID = 'today-pages-ring',
}: {
  pages: number;
  target: number;
  size?: number;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useLocale();
  const fraction = target > 0 ? Math.min(1, pages / target) : 0;
  const shownPages = formatNumber(pages, locale);
  const shownTarget = formatNumber(target, locale);
  const label = t('readingStats.ring.label', { count: target, pages: shownPages, target: shownTarget });

  return (
    <View
      accessibilityLabel={label}
      accessibilityRole="image"
      accessible
      style={{ height: size, width: size }}
      testID={testID}
    >
      <V2Ring
        fill={theme.colors.brand}
        progress={fraction}
        size={size}
        stroke={8}
        testID={`${testID}-ring`}
        track={theme.colors.highlightGold}
      >
        <UiText align="center" tone="ink" variant="subhead" weight={700} style={{ fontSize: 20, lineHeight: 24 }}>
          {shownPages}
        </UiText>
        <UiText align="center" tone="muted" variant="label" weight={400} style={{ fontSize: 11, lineHeight: 14 }}>
          {t('readingStats.ring.of', { target: shownTarget })}
        </UiText>
      </V2Ring>
    </View>
  );
}
