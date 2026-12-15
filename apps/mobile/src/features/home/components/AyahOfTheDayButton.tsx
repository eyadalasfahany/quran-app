import { Pressable } from 'react-native';

import { useTheme } from '@/core/theme';
import { Icon, type IconName } from '@/shared/ui';

/**
 * A 44 pt icon button on the ayah-of-the-day card (frame «HomeV2», ADR 0116): a rounded square on the card's gold
 * line. `selected` marks a toggle that is on (the saved ayah). The label is the accessible name; the icon is decorative.
 */
export function AyahOfTheDayButton({
  label,
  icon,
  onPress,
  selected = false,
  testID,
}: {
  label: string;
  icon: IconName;
  onPress: () => void;
  selected?: boolean;
  testID?: string;
}) {
  const theme = useTheme();
  const { colors } = theme;
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        {
          alignItems: 'center',
          backgroundColor: colors.surfaceRaised,
          borderColor: colors.highlightGold,
          borderRadius: theme.radius.md,
          borderWidth: theme.stroke.hairline,
          height: theme.size.touchTarget,
          justifyContent: 'center',
          width: theme.size.touchTarget,
        },
        pressed ? { opacity: theme.opacity.pressed } : null,
      ]}
      testID={testID}
    >
      <Icon color={selected ? colors.gold : colors.brand} name={icon} size={18} />
    </Pressable>
  );
}
