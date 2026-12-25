import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui';

import { PrayerGuideChip } from './PrayerGuideChip';

/**
 * A step's heading block: «الخطوة ٥», the title with an optional repeat chip at the end edge, then the instruction.
 * `repeat` is how many times the action is done; 1 reads «مرة واحدة». أحكام passes its own `caption` («الموضوع ٣»)
 * and may have no `body`; النوافل passes a null `caption`, which draws none.
 */
export function PrayerGuideStepHeader({
  number,
  title,
  body,
  caption,
  repeat,
  testID = 'prayer-guide-step-header',
}: {
  number: number;
  title: string;
  body?: string | null;
  caption?: string | null;
  repeat?: number;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useLocale();

  const repeatLabel =
    repeat === undefined
      ? null
      : repeat === 1
        ? t('prayerGuide.repeatOnce')
        : t('prayerGuide.repeatTimes', { count: formatNumber(repeat, locale) });

  return (
    <View style={{ gap: theme.space[2], paddingHorizontal: theme.space[5], paddingTop: theme.space[1] }} testID={testID}>
      {caption === null ? null : (
        <UiText tone="muted" variant="caption">
          {caption ?? t('prayerGuide.stepNumber', { number: formatNumber(number, locale) })}
        </UiText>
      )}
      <View style={{ alignItems: 'center', flexDirection: 'row', gap: 10 }}>
        <UiText accessibilityRole="header" style={{ flex: 1 }} variant="title">
          {title}
        </UiText>
        {repeatLabel === null ? null : <PrayerGuideChip label={repeatLabel} />}
      </View>
      {body === undefined || body === null || body === '' ? null : (
        <UiText style={{ fontSize: 16 }} variant="body">
          {body}
        </UiText>
      )}
    </View>
  );
}
