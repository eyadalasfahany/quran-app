import { useTranslation } from 'react-i18next';

import { formatNumber, useLocale } from '@/core/i18n';
import { UiText, V2Card } from '@/shared/ui';

import type { GuideText } from '../data/texts';
import { PrayerGuideChip } from './PrayerGuideChip';

type CardText = Pick<GuideText, 'arabic' | 'transliteration' | 'translation' | 'times' | 'hisnNumber'>;

/**
 * One thing said in a step: the Arabic in the dhikr display face, its count, and in the English interface only the
 * transliteration and translation. The source line (Hisn al-Muslim's number) shows when the entry has one. A v2 card
 * (ADR 0116).
 */
export function PrayerGuideTextCard({ text, testID = 'prayer-guide-text-card' }: { text: CardText; testID?: string }) {
  const { t } = useTranslation();
  const locale = useLocale();
  const english = locale === 'en';

  return (
    <V2Card style={{ gap: 8 }} testID={testID}>
      <UiText align="center" style={{ lineHeight: 44, writingDirection: 'rtl' }} variant="dhikr" weight={400}>
        {text.arabic}
      </UiText>
      {text.times === null ? null : (
        <PrayerGuideChip label={t('prayerGuide.times', { count: formatNumber(text.times, locale) })} />
      )}
      {english && text.transliteration !== null ? (
        <UiText align="center" style={{ fontStyle: 'italic' }} testID={`${testID}-transliteration`} tone="muted" variant="subhead">
          {text.transliteration}
        </UiText>
      ) : null}
      {english && text.translation !== null ? (
        <UiText align="center" testID={`${testID}-translation`} tone="muted" variant="subhead">
          {text.translation}
        </UiText>
      ) : null}
      {english && text.transliteration === null && text.translation === null ? (
        <UiText align="center" tone="muted" variant="caption">
          {t('worshipGuide.arabicSourceNote')}
        </UiText>
      ) : null}
      {text.hisnNumber === null ? null : (
        <UiText align="center" tone="muted" variant="caption">
          {t('prayerGuide.source', { number: formatNumber(text.hisnNumber, locale) })}
        </UiText>
      )}
    </V2Card>
  );
}
