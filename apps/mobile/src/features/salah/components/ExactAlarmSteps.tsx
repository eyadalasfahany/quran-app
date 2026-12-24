import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui';

const STEP_KEYS = ['salah.exactAlarm.step1', 'salah.exactAlarm.step2', 'salah.exactAlarm.step3'] as const;

/**
 * The three numbered steps of the exact-alarm dialog: how to turn on alarms in the system settings. Each row is one
 * element for a screen reader, read as its number and then its step. Rows follow the reading direction, so the number
 * sits at the start.
 */
export function ExactAlarmSteps() {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useLocale();

  return (
    <View style={{ alignSelf: 'stretch', gap: theme.space[2] }} testID="exact-alarm-steps">
      {STEP_KEYS.map((key, index) => {
        const number = formatNumber(index + 1, locale);
        const text = t(key);
        return (
          <View
            accessibilityLabel={`${number}. ${text}`}
            accessible
            key={key}
            style={{ flexDirection: 'row', gap: theme.space[2] }}
            testID={`exact-alarm-step-${index + 1}`}
          >
            <UiText tone="muted" variant="body">
              {`${number}.`}
            </UiText>
            <UiText style={{ flex: 1, minWidth: 0 }} tone="muted" variant="body">
              {text}
            </UiText>
          </View>
        );
      })}
    </View>
  );
}
