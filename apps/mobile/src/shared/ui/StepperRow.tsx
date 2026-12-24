import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';

import { IconButton } from './IconButton';
import type { IconName } from './Icon';
import { ListRow } from './ListRow';
import { UiText } from './UiText';

const MINUS: IconName = { ios: 'minus', android: 'remove' };
const PLUS: IconName = { ios: 'plus', android: 'add' };

/**
 * A row with its label at the reading start, then «−», the value and «+». Each end stops at `min` or `max`, and the
 * button there is disabled. Used by the misbaha goal and the zakat al-Fitr people count.
 */
export function StepperRow({
  label,
  value,
  min,
  max,
  onDecrease,
  onIncrease,
  decreaseLabel,
  increaseLabel,
  testID,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onDecrease: () => void;
  onIncrease: () => void;
  decreaseLabel?: string;
  increaseLabel?: string;
  testID: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useLocale();

  return (
    <ListRow
      testID={testID}
      title={label}
      trailing={
        <View style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[3] }}>
          <IconButton
            disabled={value <= min}
            icon={MINUS}
            label={decreaseLabel ?? t('dailyGoals.decrease')}
            onPress={onDecrease}
            testID={`${testID}-decrease`}
            variant="raised"
          />
          <UiText align="center" testID={`${testID}-value`} variant="subhead" weight={600}>
            {formatNumber(value, locale)}
          </UiText>
          <IconButton
            disabled={value >= max}
            icon={PLUS}
            label={increaseLabel ?? t('dailyGoals.increase')}
            onPress={onIncrease}
            testID={`${testID}-increase`}
            variant="raised"
          />
        </View>
      }
    />
  );
}
