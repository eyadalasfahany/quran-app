import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { IconButton } from '@/shared/ui';

import { OnboardingSkipButton } from './OnboardingSkipButton';

const BACK = { ios: 'chevron.left', android: 'chevron_left' } as const;

export function OnboardingTopBar({
  onBack,
  onSkip,
  skipLabel,
  backLabel,
  testID = 'onboarding-top-bar',
}: {
  onBack?: () => void;
  onSkip?: () => void;
  skipLabel: string;
  backLabel: string;
  testID?: string;
}) {
  const theme = useTheme();

  return (
    <View
      style={{
        alignItems: 'center',
        flexDirection: 'row',
        justifyContent: 'space-between',
        minHeight: theme.size.touchTarget,
      }}
      testID={testID}
    >
      {onBack ? (
        <IconButton icon={BACK} label={backLabel} mirrorInRtl onPress={onBack} testID="onboarding-back" variant="raised" />
      ) : (
        <View style={{ width: theme.size.touchTarget }} />
      )}
      {onSkip ? (
        <OnboardingSkipButton label={skipLabel} onPress={onSkip} testID="onboarding-skip" />
      ) : (
        <View style={{ minWidth: theme.size.touchTarget }} />
      )}
    </View>
  );
}
