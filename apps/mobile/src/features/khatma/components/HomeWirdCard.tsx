import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { formatNumber, formatPercent, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { Icon, UiText, useContrastColors, V2Card, V2Ring } from '@/shared/ui';

const CHEVRON = { ios: 'chevron.right', android: 'chevron_right' } as const;
// The Home khatma ring (ADR 0116): 60 pt, stroke 5, brand arc on the cardStroke track.
const RING_SIZE = 60;
const RING_STROKE = 5;

export function computeAheadDays(
  pagesRead: number,
  pagesTotal: number,
  dayIndex: number,
  durationDays: number,
): number {
  const expected = (pagesTotal * dayIndex) / durationDays;
  return Math.floor(((pagesRead - expected) * durationDays) / pagesTotal);
}

export function HomeWirdCard({
  dayIndex,
  durationDays,
  pagesRead,
  pagesTotal,
  onPress,
  testID = 'home-wird-card',
}: {
  dayIndex: number;
  durationDays: number;
  pagesRead: number;
  pagesTotal: number;
  onPress: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const colors = useContrastColors();
  const locale = useLocale();

  const fraction = pagesTotal > 0 ? Math.min(1, pagesRead / pagesTotal) : 0;
  const percent = Math.round(fraction * 100);
  const percentLabel = formatPercent(percent, locale);

  const aheadDays = useMemo(
    () => computeAheadDays(pagesRead, pagesTotal, dayIndex, durationDays),
    [dayIndex, durationDays, pagesRead, pagesTotal],
  );

  const dayFormatted = formatNumber(dayIndex, locale);
  const totalFormatted = formatNumber(durationDays, locale);
  const subtitleBase = t('khatma.home.subtitle', { day: dayFormatted, total: totalFormatted });
  const subtitle =
    aheadDays >= 1
      ? `${subtitleBase} · ${t('khatma.home.ahead', { count: aheadDays, formatted: formatNumber(aheadDays, locale) })}`
      : subtitleBase;
  const title = t('khatma.home.title');

  return (
    <V2Card
      accessibilityLabel={t('common.a11yTriple', { label: title, title: subtitle, detail: percentLabel })}
      onPress={onPress}
      style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[4] }}
      testID={testID}
    >
      <V2Ring fill={theme.colors.brand} progress={fraction} size={RING_SIZE} stroke={RING_STROKE} testID={`${testID}-ring`}>
        <UiText testID={`${testID}-percent`} variant="subhead" weight={700}>
          {percentLabel}
        </UiText>
      </V2Ring>
      <View style={{ flex: 1, gap: theme.space[1] }}>
        <UiText testID={`${testID}-title`} variant="headline">
          {title}
        </UiText>
        <UiText testID={`${testID}-subtitle`} tone="muted" variant="caption">
          {subtitle}
        </UiText>
      </View>
      <Icon color={colors.inkMuted} mirrorInRtl name={CHEVRON} size={theme.size.iconMd} testID={`${testID}-chevron`} />
    </V2Card>
  );
}
