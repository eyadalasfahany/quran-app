import { View } from 'react-native';

import { useTheme } from '@/core/theme';

import { Icon, type IconName } from './Icon';
import { useContrastColors } from './useContrastColors';

const CHECK: IconName = { ios: 'checkmark', android: 'check' };
const SIZE = 22;

/**
 * The end mark of a radio card (ADR 0116): a filled brand circle with a check when selected, an outlined cardStroke ring
 * when not. Decorative: the card's accessibility state carries the choice.
 */
export function OnboardingRadioCheck({ selected, testID }: { selected: boolean; testID?: string }) {
  const theme = useTheme();
  const colors = useContrastColors();

  if (selected) {
    return (
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{
          alignItems: 'center',
          backgroundColor: theme.colors.brand,
          borderRadius: SIZE / 2,
          height: SIZE,
          justifyContent: 'center',
          width: SIZE,
        }}
        testID={testID}
      >
        <Icon color={colors.onBrand} name={CHECK} size={14} />
      </View>
    );
  }

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        borderColor: theme.colors.cardStroke,
        borderRadius: SIZE / 2,
        borderWidth: theme.stroke.swatch,
        height: SIZE,
        width: SIZE,
      }}
      testID={testID}
    />
  );
}
