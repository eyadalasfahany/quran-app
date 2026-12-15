import { View } from 'react-native';

import { useTheme } from '@/core/theme';

/** Four-step onboarding progress (screens/, OnboardLanguage–OnboardReciter). */
export function OnboardingStepIndicator({
  step,
  accessibilityLabel,
  testID = 'onboarding-step-indicator',
}: {
  /** 1-based active step. */
  step: 1 | 2 | 3 | 4;
  accessibilityLabel: string;
  testID?: string;
}) {
  const theme = useTheme();
  const activeW = 20;
  const dot = 6;

  return (
    <View
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="text"
      style={{ flexDirection: 'row', gap: 6 }}
      testID={testID}
    >
      {[1, 2, 3, 4].map((index) => (
        <View
          key={index}
          style={{
            backgroundColor: index === step ? theme.colors.brand : theme.colors.cardStroke,
            borderRadius: dot / 2,
            height: dot,
            width: index === step ? activeW : dot,
          }}
        />
      ))}
    </View>
  );
}
