// The AI circle beside the floating tab bar (ADR 0106, 0141): a solid brand circle with gold sparkles and a label.
import { Platform, Pressable, type GestureResponderEvent } from 'react-native';

import { FLOATING_TAB_ACCESSORY } from '@/core/layout/tab-bar-clearance';
import { tabSelectionHaptic } from '@/core/layout/tab-selection-haptic';
import { useTheme } from '@/core/theme';

import { Icon, type IconName } from './Icon';
import { UiText } from './UiText';

/**
 * A separate circle beside the floating tab bar (ADR 0141). It is solid `brandSurface` with a gold ring, an icon and a
 * one-line label that is the visible text. `label` is the accessible name. It takes the same headless tab props as
 * FloatingTab (isFocused, onPress) when it is a TabTrigger child. The ring is 2 pt when its tab is open.
 */
export function FloatingTabAccessory({
  icon,
  label,
  text,
  testID,
  isFocused,
  onPress,
}: {
  icon: IconName;
  label: string;
  text: string;
  testID?: string;
  isFocused?: boolean;
  onPress?: (event: GestureResponderEvent) => void;
}) {
  const theme = useTheme();
  const focused = isFocused ?? false;
  const size = FLOATING_TAB_ACCESSORY.size;
  const press = (event: GestureResponderEvent) => {
    tabSelectionHaptic(Platform.OS, focused);
    onPress?.(event);
  };

  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      onPress={press}
      style={({ pressed }) => ({
        alignItems: 'center',
        backgroundColor: theme.colors.brandSurface,
        borderColor: theme.colors.goldOnBrandSurface,
        borderRadius: size / 2,
        borderWidth: focused ? theme.stroke.selectedRing : theme.stroke.hairline,
        boxShadow: theme.shadows.glass,
        gap: theme.space[1] / 2,
        height: size,
        justifyContent: 'center',
        opacity: pressed ? theme.opacity.pressed : 1,
        // The label sits low in the circle, where it is narrower: this keeps its corners inside at the largest text size.
        paddingHorizontal: theme.space[2],
        width: size,
      })}
      testID={testID}
    >
      <Icon color={theme.colors.goldOnBrandSurface} name={icon} size={theme.size.icon} />
      {/* One line, shrinking a little instead of wrapping inside the circle. */}
      <UiText
        adjustsFontSizeToFit
        minimumFontScale={0.75}
        numberOfLines={1}
        scale="bar"
        tone="onBrandSurface"
        variant="label"
        weight={600}
      >
        {text}
      </UiText>
    </Pressable>
  );
}
