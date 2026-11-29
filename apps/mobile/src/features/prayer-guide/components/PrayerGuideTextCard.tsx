import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { UiText, useContrastColors } from '@/shared/ui';

import type { GuideText } from '../data/texts';
import { PrayerGuideChip } from './PrayerGuideChip';

type CardText = Pick<GuideText, 'arabic' | 'transliteration' | 'translation' | 'times' | 'hisnNumber'>;

/**
 * One thing said in a step: the Arabic in the dhikr display face, its count, and in the English interface only the
 * transliteration and translation. The source line (Hisn al-Muslim's number) shows when the entry has one.
 */
export function PrayerGuideTextCard({ text, testID = 'prayer-guide-text-card' }: { text: CardText; testID?: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const colors = useContrastColors();
  const locale = useLocale();
  const english = locale === 'en';

  return (
    <View
      style={{
        backgroundColor: theme.colors.surfaceRaised,
        borderColor: colors.line,
        borderRadius: theme.radius.lg,
        borderWidth: theme.stroke.hairline,
        gap: theme.space[2],
        padding: theme.space[4],
      }}
      testID={testID}
    >
      <UiText align="center" style={{ lineHeight: 44, writingDirection: 'rtl' }} variant="dhikr" weight={400}>
        {text.arabic}
      </UiText>
      {text.times === null ? null : (
        <PrayerGuideChip label={t('prayerGuide.times', { count: formatNumber(text.times, locale) })} />
      )}
      {english ? (
        <UiText align="center" style={{ fontStyle: 'italic' }} testID={`${testID}-transliteration`} tone="muted" variant="subhead">
          {text.transliteration}
        </UiText>
      ) : null}
      {english ? (
        <UiText align="center" testID={`${testID}-translation`} tone="muted" variant="subhead">
          {text.translation}
        </UiText>
      ) : null}
      {text.hisnNumber === null ? null : (
        <UiText align="center" tone="muted" variant="caption">
          {t('prayerGuide.source', { number: formatNumber(text.hisnNumber, locale) })}
        </UiText>
      )}
    </View>
  );
}
