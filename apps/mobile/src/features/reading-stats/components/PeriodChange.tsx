import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { formatPercent } from '@/core/i18n';
import { useLocale } from '@/core/i18n/useLocale';
import { useTheme } from '@/core/theme';
import { Icon, type IconName, UiText } from '@/shared/ui';

import type { Period } from '../data/types';

const UP: IconName = { ios: 'arrow.up.right', android: 'north_east' };
const DOWN: IconName = { ios: 'arrow.down.right', android: 'south_east' };

const PREVIOUS = {
  week: 'readingStats.previous.week',
  month: 'readingStats.previous.month',
  year: 'readingStats.previous.year',
} as const;

/**
 * This period against the one before it: a gold chip with an arrow (ADR 0118 §6; screens/frames/redesign-v2). Nothing
 * shows with no previous period, no change, or the all-time view. The chip is gold both ways: never red.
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
      style={{
        alignItems: 'center',
        alignSelf: 'flex-start',
        backgroundColor: theme.colors.chip,
        borderRadius: theme.radius.pill,
        flexDirection: 'row',
        gap: 4,
        paddingHorizontal: 10,
        paddingVertical: 3,
      }}
      testID={testID}
    >
      <Icon color={theme.colors.goldInk} name={up ? UP : DOWN} size={12} />
      <UiText style={{ color: theme.colors.goldInk, fontSize: 12, lineHeight: 16 }} variant="label" weight={500}>
        {text}
      </UiText>
    </View>
  );
}
