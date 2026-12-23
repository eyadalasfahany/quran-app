import { Pressable } from 'react-native';

import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui';

/** «تخطي» on the onboarding top bar (ADR 0116): 15 semibold gold text in a 44 pt target. */
export function OnboardingSkipButton({ label, onPress, testID }: { label: string; onPress: () => void; testID?: string }) {
  const theme = useTheme();

  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: theme.size.touchTarget,
        minWidth: theme.size.touchTarget,
        opacity: pressed ? theme.opacity.pressed : 1,
        paddingHorizontal: theme.space[3],
      })}
      testID={testID}
    >
      <UiText style={{ color: theme.colors.gold }} variant="subhead" weight={600}>
        {label}
      </UiText>
    </Pressable>
  );
}
