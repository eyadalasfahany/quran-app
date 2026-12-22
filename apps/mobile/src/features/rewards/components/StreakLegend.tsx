import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { UiText } from '@/shared/ui/UiText';

import { dayLabelKey, legendStates } from '../day-labels';
import type { StreakId } from '../state/contract';

import { StreakMark } from './StreakMark';

/** The key under the month: what each mark means in this streak's words. Each item is one label for screen readers. */
export function StreakLegend({ streak, testID }: { streak: StreakId; testID?: string }) {
  const { t } = useTranslation();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'center' }} testID={testID}>
      {legendStates(streak).map((state) => {
        const key = dayLabelKey(streak, state);
        const text = key === null ? '' : t(key);
        return (
          <View key={state} accessible accessibilityLabel={text} accessibilityRole="text" style={{ alignItems: 'center', flexDirection: 'row', gap: 6 }}>
            <StreakMark size={10} state={state} />
            <UiText tone="muted" variant="label">
              {text}
            </UiText>
          </View>
        );
      })}
    </View>
  );
}
