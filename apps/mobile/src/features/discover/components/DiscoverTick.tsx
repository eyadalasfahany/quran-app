import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { Icon, useContrastColors, type IconName } from '@/shared/ui';

const CHECK: IconName = { ios: 'checkmark', android: 'check' };
const SIZE = 24;

/** The tick at the start of a row: a filled brand circle with a check when done, an outlined goldBright ring when not. Decorative. */
export function DiscoverTick({ done, testID }: { done: boolean; testID?: string }) {
  const theme = useTheme();
  const colors = useContrastColors();

  if (done) {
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
        borderColor: theme.colors.goldBright,
        borderRadius: SIZE / 2,
        borderWidth: theme.stroke.swatch,
        height: SIZE,
        width: SIZE,
      }}
      testID={testID}
    />
  );
}
