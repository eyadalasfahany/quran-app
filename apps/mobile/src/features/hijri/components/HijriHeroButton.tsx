import { Pressable } from 'react-native';

import { useTheme } from '@/core/theme';
import { Icon, type IconName } from '@/shared/ui';

const SIZE = 44;

/**
 * A round navigation button drawn on a hero gradient (the Hijri month header): the glyph is heroInk, which IconButton's
 * ink cannot give on the brand gradient. A hairline ring in heroInk marks the disc. Its label and role are the button's.
 */
export function HijriHeroButton({
  icon,
  label,
  onPress,
  mirrorInRtl = false,
  testID,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  mirrorInRtl?: boolean;
  testID?: string;
}) {
  const theme = useTheme();
  const { colors } = theme;

  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        alignItems: 'center',
        borderColor: colors.heroInk,
        borderRadius: SIZE / 2,
        borderWidth: theme.stroke.hairline,
        height: SIZE,
        justifyContent: 'center',
        opacity: pressed ? theme.opacity.pressed : 1,
        width: SIZE,
      })}
      testID={testID}
    >
      <Icon color={colors.heroInk} mirrorInRtl={mirrorInRtl} name={icon} size={22} />
    </Pressable>
  );
}
