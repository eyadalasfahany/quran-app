import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useLocale } from '@/core/i18n';
import { spokenComma } from '@/shared/ui/v2-tone';

import { dayLabelKey } from '../day-labels';
import type { DayState } from '../data/streak';
import type { StreakId } from '../state/contract';

import { StreakMark } from './StreakMark';

/**
 * The last seven days of a streak as marks, oldest first. One image for screen readers, labelled with each day's name in
 * this streak's words; a day with no state is left out of the spoken list, never called missed.
 */
export function StreakDayDots({ streak, states, testID }: { streak: StreakId; states: readonly DayState[]; testID?: string }) {
  const { t } = useTranslation();
  const locale = useLocale();
  const spoken = states
    .map((state) => dayLabelKey(streak, state))
    .filter((key): key is NonNullable<typeof key> => key !== null)
    .map((key) => t(key));

  return (
    <View
      accessible
      accessibilityLabel={spoken.join(spokenComma(locale))}
      accessibilityRole="image"
      style={{ flexDirection: 'row', gap: 7 }}
      testID={testID}
    >
      {states.map((state, index) => (
        <StreakMark key={index} size={10} state={state} />
      ))}
    </View>
  );
}
