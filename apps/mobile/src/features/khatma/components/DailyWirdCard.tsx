import { amiriNaturalLeading, typeScale } from '@quran/design-tokens';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui';

import { DailyWirdOrnament } from './DailyWirdOrnament';

const PAGES_PER_JUZ = 20;

export function DailyWirdCard({
  pagesPerDay,
  range = null,
  testID = 'khatma-daily-wird',
}: {
  pagesPerDay: number;
  /** Today's ayah range; from and to are formatted place strings. */
  range?: { ayahCount: number; from: string; to: string } | null;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useLocale();

  const pagesText = t('khatma.pagesPerDay', { count: pagesPerDay, formatted: formatNumber(pagesPerDay, locale) });
  const juzCount = Math.round(pagesPerDay / PAGES_PER_JUZ);
  const juzText =
    pagesPerDay < 8
      ? t('khatma.juzUnderHalf')
      : pagesPerDay < 15
        ? t('khatma.juzHalf')
        : t('khatma.juzApprox', { count: juzCount, formatted: formatNumber(juzCount, locale) });

  const caption =
    range === null
      ? juzText
      : t('khatma.ayahsAndJuz', {
          ayahs: t('khatma.ayahsCount', { count: range.ayahCount, formatted: formatNumber(range.ayahCount, locale) }),
          juz: juzText,
        });
  const rangeText =
    range === null ? null : range.from === range.to ? range.from : t('khatma.wirdRange', { from: range.from, to: range.to });
  const detail = rangeText === null ? juzText : t('common.a11yPair', { label: caption, title: rangeText });

  return (
    <View
      accessibilityLabel={t('common.a11yTriple', {
        label: t('khatma.dailyWirdLabel'),
        title: pagesText,
        detail,
      })}
      style={{
        alignItems: 'center',
        backgroundColor: theme.colors.brandSurface,
        borderRadius: theme.radius.hero,
        flexDirection: 'row',
        gap: theme.space[4],
        padding: theme.size.cardPadding,
      }}
      testID={testID}
    >
      <View style={{ flex: 1, gap: theme.space[1] }}>
        <UiText tone="onBrandMuted" variant="caption" weight={500}>
          {t('khatma.dailyWirdLabel')}
        </UiText>
        <UiText
          style={{ lineHeight: Math.round(typeScale.displayLg.size * amiriNaturalLeading) }}
          tone="onBrandSurface"
          variant="displayLg"
        >
          {pagesText}
        </UiText>
        <UiText tone="onBrandMuted" variant="caption">
          {caption}
        </UiText>
        {rangeText === null ? null : (
          <UiText testID={`${testID}-range`} tone="onBrandSurface" variant="subhead" weight={600}>
            {rangeText}
          </UiText>
        )}
      </View>
      <DailyWirdOrnament testID={`${testID}-ornament`} />
    </View>
  );
}
