import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { formatPercent } from '@/core/i18n';
import { useLocale } from '@/core/i18n/useLocale';
import { useTheme } from '@/core/theme';
import { Icon, type IconName } from '@/shared/ui/Icon';
import { UiText } from '@/shared/ui';

import type { Period } from '../data/types';

const UP: IconName = { ios: 'arrow.up.right', android: 'north_east' };
const DOWN: IconName = { ios: 'arrow.down.right', android: 'south_east' };

const PREVIOUS = {
  week: 'readingStats.previous.week',
  month: 'readingStats.previous.month',
  year: 'readingStats.previous.year',
} as const;

/**
 * This period against the one before it, with an arrow (ADR 0118 §6). Nothing shows with no previous period, no change,
 * or the all-time view. Brand colour both ways: never red.
 */
export function PeriodChange({
  changePercent,
  period,
  testID = 'period-change',
}: {
  changePercent: number | null;
  period: Period;
  testID?: string;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const locale = useLocale();

  if (changePercent === null || period === 'all') {
    return null;
  }
  const rounded = Math.round(Math.abs(changePercent));
  if (rounded === 0) {
    return null;
  }
  const up = changePercent > 0;
  const text = t(up ? 'readingStats.change.more' : 'readingStats.change.less', {
    percent: formatPercent(rounded, locale),
    previous: t(PREVIOUS[period]),
  });

  return (
    <View
      accessibilityLabel={text}
      accessibilityRole="text"
      accessible
      style={{ alignItems: 'center', flexDirection: 'row', gap: 4 }}
      testID={testID}
    >
      <Icon color={theme.colors.brand} name={up ? UP : DOWN} size={14} />
      <UiText tone="brand" variant="caption" weight={400}>
        {text}
      </UiText>
    </View>
  );
}
