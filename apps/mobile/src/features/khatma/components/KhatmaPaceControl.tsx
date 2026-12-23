import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { formatDate, formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { IconButton, type IconName, SegmentedControl, UiText, V2ListGroup } from '@/shared/ui';

import { keyToDate, MAX_PACE_DAYS, type PaceMode } from '../khatma-form';

import { KhatmaFormRow } from './KhatmaFormRow';

const MINUS: IconName = { ios: 'minus', android: 'remove' };
const PLUS: IconName = { ios: 'plus', android: 'add' };

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/**
 * The pace of a khatma (screens/, #KhatmaForm): three ways to set the same plan, as days, an end date or pages a day.
 * The steppers move by one. The parent owns the values and turns them into the stored duration.
 */
export function KhatmaPaceControl({
  mode,
  onModeChange,
  days,
  onDaysChange,
  endDate,
  onEndDatePress,
  pagesPerDay,
  maxPagesPerDay,
  onPagesPerDayChange,
  testID = 'khatma-pace',
}: {
  mode: PaceMode;
  onModeChange: (mode: PaceMode) => void;
  /** Days left, 1 to MAX_PACE_DAYS. */
  days: number;
  onDaysChange: (days: number) => void;
  /** The last day of the khatma, `yyyy-mm-dd`. */
  endDate: string;
  onEndDatePress: () => void;
  pagesPerDay: number;
  /** The pages left: the most a day can be set to. */
  maxPagesPerDay: number;
  onPagesPerDayChange: (pagesPerDay: number) => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const theme = useTheme();
  const pagesMax = Math.max(1, maxPagesPerDay);

  const stepper = mode === 'days'
    ? {
        label: t('khatma.durationLabel'),
        value: days,
        min: 1,
        max: MAX_PACE_DAYS,
        text: t('khatma.durationDays', { count: days, formatted: formatNumber(days, locale) }),
        onChange: (next: number) => onDaysChange(clamp(next, 1, MAX_PACE_DAYS)),
      }
    : {
        label: t('khatma.form.pacePages'),
        value: pagesPerDay,
        min: 1,
        max: pagesMax,
        text: t('khatma.pagesPerDay', { count: pagesPerDay, formatted: formatNumber(pagesPerDay, locale) }),
        onChange: (next: number) => onPagesPerDayChange(clamp(next, 1, pagesMax)),
      };

  return (
    <View style={{ gap: theme.space[2] }} testID={testID}>
      <SegmentedControl<PaceMode>
        label={t('khatma.form.pace')}
        onChange={onModeChange}
        options={[
          { key: 'days', label: t('khatma.form.paceDays') },
          { key: 'endDate', label: t('khatma.form.paceEndDate') },
          { key: 'pages', label: t('khatma.form.pacePages') },
        ]}
        testID={`${testID}-mode`}
        value={mode}
      />
      <V2ListGroup>
        {mode === 'endDate' ? (
          <KhatmaFormRow
            label={t('khatma.form.paceEndDate')}
            onPress={onEndDatePress}
            testID={`${testID}-end-date`}
            value={formatDate(keyToDate(endDate).getTime(), locale)}
          />
        ) : (
          <View
            style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[2], minHeight: 52, paddingHorizontal: theme.space[4], paddingVertical: theme.space[2] }}
          >
            <UiText style={{ flex: 1 }} variant="body">
              {stepper.label}
            </UiText>
            <IconButton
              disabled={stepper.value <= stepper.min}
              icon={MINUS}
              label={t('khatma.form.less')}
              onPress={() => stepper.onChange(stepper.value - 1)}
              testID={`${testID}-less`}
              variant="raised"
            />
            <UiText align="center" style={{ minWidth: 88 }} testID={`${testID}-value`} variant="subhead" weight={600}>
              {stepper.text}
            </UiText>
            <IconButton
              disabled={stepper.value >= stepper.max}
              icon={PLUS}
              label={t('khatma.form.more')}
              onPress={() => stepper.onChange(stepper.value + 1)}
              testID={`${testID}-more`}
              variant="raised"
            />
          </View>
        )}
      </V2ListGroup>
    </View>
  );
}
