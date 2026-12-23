import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { ReactNode } from 'react';

import { formatNumber, type Locale } from '@/core/i18n';
import { IconButton } from '@/shared/ui/IconButton';
import { spokenComma } from '@/shared/ui/v2-tone';
import { UiText } from '@/shared/ui/UiText';
import { V2Card } from '@/shared/ui/V2Card';

import { dayLabelKey } from '../day-labels';
import type { StreakId } from '../state/contract';
import type { MonthCell } from '../streak-month';

import { StreakDayCell } from './StreakDayCell';

const PREVIOUS = { ios: 'chevron.left', android: 'chevron_left' } as const;
const NEXT = { ios: 'chevron.right', android: 'chevron_right' } as const;

/** Splits the cells into weeks of seven, the grid's rows. */
function weeksOf(cells: readonly MonthCell[]): MonthCell[][] {
  const weeks: MonthCell[][] = [];
  for (let index = 0; index < cells.length; index += 7) {
    weeks.push(cells.slice(index, index + 7));
  }
  return weeks;
}

/**
 * A month of the streak, as the frame's calendar card: the round previous and next buttons with the month between them,
 * the weekday names, the day grid (rows 8 apart), and the legend at the bottom of the same card. The next button is off
 * after the current month. A day with no state is named by its number only.
 */
export function StreakMonthCalendar({
  streak,
  monthTitle,
  weekdays,
  cells,
  locale,
  canGoNext,
  onPrevious,
  onNext,
  legend,
  testID,
}: {
  streak: StreakId;
  monthTitle: string;
  weekdays: readonly string[];
  cells: readonly MonthCell[];
  locale: Locale;
  canGoNext: boolean;
  onPrevious: () => void;
  onNext: () => void;
  legend: ReactNode;
  testID?: string;
}) {
  const { t } = useTranslation();
  const comma = spokenComma(locale);

  return (
    <V2Card style={{ gap: 12, paddingBottom: 16, paddingHorizontal: 12, paddingTop: 14 }} testID={testID}>
      <View style={{ alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' }}>
        <IconButton icon={PREVIOUS} label={t('rewards.streak.previousMonth')} mirrorInRtl onPress={onPrevious} testID="streak-month-previous" variant="raised" />
        <UiText variant="headline" weight={600}>
          {monthTitle}
        </UiText>
        <IconButton disabled={!canGoNext} icon={NEXT} label={t('rewards.streak.nextMonth')} mirrorInRtl onPress={onNext} testID="streak-month-next" variant="raised" />
      </View>
      <View style={{ flexDirection: 'row' }}>
        {weekdays.map((name, index) => (
          <View key={`${name}-${index}`} style={{ alignItems: 'center', flex: 1 }}>
            <UiText style={{ fontSize: 11, lineHeight: 16 }} tone="muted" variant="label">
              {name}
            </UiText>
          </View>
        ))}
      </View>
      <View style={{ gap: 8 }}>
        {weeksOf(cells).map((week, row) => (
          <View key={`week-${row}`} style={{ flexDirection: 'row' }}>
            {week.map((cell) => {
              if (cell.kind === 'blank') {
                return <View key={cell.key} style={{ flex: 1, minHeight: 44 }} />;
              }
              const key = dayLabelKey(streak, cell.state);
              const dayText = formatNumber(cell.day, locale);
              const label = key === null ? `${dayText} ${monthTitle}` : `${dayText} ${monthTitle}${comma}${t(key)}`;
              return (
                <View key={cell.key} style={{ alignItems: 'center', flex: 1 }}>
                  <StreakDayCell day={dayText} future={cell.future} label={label} state={cell.state} testID={`streak-day-${cell.date}`} />
                </View>
              );
            })}
          </View>
        ))}
      </View>
      {legend}
    </V2Card>
  );
}
