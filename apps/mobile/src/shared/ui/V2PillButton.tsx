import { Pressable } from 'react-native';

import { useTheme } from '@/core/theme';

import { Icon, type IconName } from './Icon';
import { UiText } from './UiText';

const CHEVRON: IconName = { ios: 'chevron.right', android: 'chevron_right' };

/**
 * The Redesign v2 pill button (ADR 0116): a brand pill, at least 44 pt tall, with the label (15 semibold) and a chevron
 * after it. The chevron flips in Arabic. The brand pair is brandSurface and onBrandSurface, as the frames draw it in dark.
 */
export function V2PillButton({
  label,
  onPress,
  icon,
  testID,
}: {
  label: string;
  onPress: () => void;
  icon?: IconName;
  testID?: string;
}) {
  const theme = useTheme();
  const { colors } = theme;

  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        {
          alignItems: 'center',
          alignSelf: 'flex-start',
          backgroundColor: colors.brandSurface,
          borderRadius: theme.radius.pill,
          flexDirection: 'row',
          gap: theme.space[2],
          minHeight: theme.size.touchTarget,
          paddingHorizontal: theme.space[4],
        },
        pressed ? { opacity: theme.opacity.pressed } : null,
      ]}
      testID={testID}
    >
      {icon ? <Icon color={colors.onBrandSurface} name={icon} size={20} /> : null}
      <UiText tone="onBrandSurface" variant="subhead" weight={600}>
        {label}
      </UiText>
      <Icon color={colors.onBrandSurface} mirrorInRtl name={CHEVRON} size={16} />
    </Pressable>
  );
}
