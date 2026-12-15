import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { WeekDay } from '../data/types';

import { WeekGoalDay } from './WeekGoalDay';

/**
 * The seven days of the week as goal marks, in reading order: the first day sits at the start edge (ADR 0116 §8).
 * `hidden` takes the row out of screen readers, for the Home card that has one summary label.
 */
export function WeekGoalRow({
  days,
  target,
  size = 'regular',
  hidden = false,
  testID = 'week-goal-row',
}: {
  days: WeekDay[];
  target: number;
  size?: 'regular' | 'small';
  hidden?: boolean;
  testID?: string;
}) {
  const { t } = useTranslation();

  return (
    <View
      accessibilityElementsHidden={hidden}
      accessibilityLabel={hidden ? undefined : t('readingStats.week.list')}
      accessibilityRole={hidden ? undefined : 'list'}
      importantForAccessibility={hidden ? 'no-hide-descendants' : 'auto'}
      style={{ flexDirection: 'row', gap: 4 }}
      testID={testID}
    >
      {days.map((day) => (
        <WeekGoalDay day={day} key={day.date} size={size} target={target} testID={`${testID}-${day.date}`} />
      ))}
    </View>
  );
}
