import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { IconButton, type IconName, ListRow, UiText } from '@/shared/ui';

import { MISBAHA_GOAL_MAX, MISBAHA_GOAL_MIN } from '../data/goals';

const MINUS: IconName = { ios: 'minus', android: 'remove' };
const PLUS: IconName = { ios: 'plus', android: 'add' };

/**
 * A goal's stepper (screens/frames/redesign-v2/DailyGoalsSheetPagesV2 «صفحات القراءة يوميًا»): the label at the reading
 * start, then the round «−», the value (minimum 56 pt wide) and the round «+». Each end stops at the range's limit, and the button there
 * is disabled. `min` and `max` default to the misbaha goal's range.
 */
export function MisbahaTargetStepper({
  label,
  value,
  min = MISBAHA_GOAL_MIN,
  max = MISBAHA_GOAL_MAX,
  onDecrease,
  onIncrease,
  testID = 'misbaha-target-stepper',
}: {
  label: string;
  value: number;
  min?: number;
  max?: number;
  onDecrease: () => void;
  onIncrease: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useLocale();

  return (
    <ListRow
      testID={testID}
      title={label}
      trailing={
        <View style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[2] }}>
          <IconButton
            disabled={value <= min}
            icon={MINUS}
            label={t('dailyGoals.decrease')}
            onPress={onDecrease}
            testID={`${testID}-decrease`}
            variant="raised"
          />
          <UiText align="center" style={{ minWidth: 56 }} testID={`${testID}-value`} variant="subhead" weight={600}>
            {formatNumber(value, locale)}
          </UiText>
          <IconButton
            disabled={value >= max}
            icon={PLUS}
            label={t('dailyGoals.increase')}
            onPress={onIncrease}
            testID={`${testID}-increase`}
            variant="raised"
          />
        </View>
      }
    />
  );
}
