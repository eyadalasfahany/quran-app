import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { formatNumber } from '@/core/i18n';
import { useLocale } from '@/core/i18n/useLocale';
import { UiText } from '@/shared/ui';

import { ProgressArc } from './ProgressArc';

/** Today's pages against the daily goal, as a ring (screens/frames/khatma-account/ReadingStats, 72 pt, stroke 6). */
export function TodayPagesRing({
  pages,
  target,
  size = 72,
  testID = 'today-pages-ring',
}: {
  pages: number;
  target: number;
  size?: number;
  testID?: string;
}) {
  const { t } = useTranslation();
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
      style={{ alignItems: 'center', height: size, justifyContent: 'center', width: size }}
      testID={testID}
    >
      <View style={{ position: 'absolute' }}>
        <ProgressArc fraction={fraction} gap={size / 36} size={size} stroke={size / 12} />
      </View>
      <UiText align="center" tone="ink" variant="headline" weight={700} style={{ fontSize: 20, lineHeight: 24 }}>
        {shownPages}
      </UiText>
      <UiText align="center" tone="muted" variant="label" weight={400}>
        {t('readingStats.ring.of', { target: shownTarget })}
      </UiText>
    </View>
  );
}
