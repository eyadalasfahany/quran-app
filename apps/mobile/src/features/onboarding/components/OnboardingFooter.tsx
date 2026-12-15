import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { OnboardingStepIndicator, V2PillButton } from '@/shared/ui';

export function OnboardingFooter({
  step,
  stepLabel,
  continueLabel,
  onContinue,
  testID = 'onboarding-footer',
}: {
  step: 1 | 2 | 3 | 4;
  stepLabel: string;
  continueLabel: string;
  onContinue: () => void;
  testID?: string;
}) {
  const theme = useTheme();

  return (
    <View
      style={{
        alignItems: 'center',
        backgroundColor: theme.colors.surface,
        gap: theme.space[4],
        paddingBottom: theme.space[6],
        paddingHorizontal: step === 1 ? theme.space[6] : theme.space[5],
        paddingTop: theme.space[3],
      }}
      testID={testID}
    >
      <OnboardingStepIndicator accessibilityLabel={stepLabel} step={step} />
      <V2PillButton chevron={false} fullWidth label={continueLabel} onPress={onContinue} testID="onboarding-continue" />
    </View>
  );
}
