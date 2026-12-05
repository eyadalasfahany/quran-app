// Dev preview, design pending approval (ADR 0106, frames in screens/frames/fiqh).
import { Platform, Pressable, type GestureResponderEvent } from 'react-native';

import { FLOATING_TAB_ACCESSORY } from '@/core/layout/tab-bar-clearance';
import { tabSelectionHaptic } from '@/core/layout/tab-selection-haptic';
import { useTheme } from '@/core/theme';

import { GlassSurface } from './GlassSurface';
import { Icon, type IconName } from './Icon';
import { useContrastColors } from './useContrastColors';

/**
 * A separate glass circle beside the floating tab bar (ADR 0106, the fiqh preview). It has the bar's glass material and
 * its selected fill, and it shows an icon only. The label is the accessible name. It takes the same headless tab props as
 * FloatingTab (isFocused, onPress) when it is a TabTrigger child.
 */
export function FloatingTabAccessory({
  icon,
  label,
  testID,
  isFocused,
  onPress,
}: {
  icon: IconName;
  label: string;
  testID?: string;
  isFocused?: boolean;
  onPress?: (event: GestureResponderEvent) => void;
}) {
  const theme = useTheme();
  const colors = useContrastColors();
  const focused = isFocused ?? false;
  const size = FLOATING_TAB_ACCESSORY.size;
  const press = (event: GestureResponderEvent) => {
    tabSelectionHaptic(Platform.OS, focused);
    onPress?.(event);
  };

  return (
    <GlassSurface interactive style={{ borderRadius: size / 2, height: size, width: size }}>
      <Pressable
        accessibilityLabel={label}
        accessibilityRole="tab"
        accessibilityState={{ selected: focused }}
        onPress={press}
        style={({ pressed }) => ({
          alignItems: 'center',
          backgroundColor: focused ? theme.colors.glassSelected : 'transparent',
          borderRadius: size / 2,
          height: size,
          justifyContent: 'center',
          opacity: pressed ? theme.opacity.pressed : 1,
          width: size,
        })}
        testID={testID}
      >
        <Icon color={focused ? theme.colors.brand : colors.inkMuted} name={icon} size={theme.size.iconLg} />
      </Pressable>
    </GlassSurface>
  );
}
