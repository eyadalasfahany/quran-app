import { View } from 'react-native';

import { useTheme } from '@/core/theme';

import { Icon, type IconName } from './Icon';

// The row tile (44, radius from the theme's md token, icon 22), the 52 pt tile of the onboarding and discover frames
// (radius from the theme's tile token, icon 26), the 64 pt empty-state tile of the reading stats (radius 20, icon 28) and
// the 72 pt empty-state tile (radius 22, icon 34), as the frames draw them. No radius token is 20 or 22, so those radii
// are local.
const SIZES = {
  44: { icon: 22 },
  52: { icon: 26 },
  64: { icon: 28 },
  72: { icon: 34 },
} as const;

/**
 * The Redesign v2 icon tile (ADR 0116): a square on a diagonal iconTileStart → iconTileEnd gradient, with the icon in
 * iconTileInk. `size` is 44 (the default, a row's tile), 52 (a card's check or header tile) or 72 (the empty state's
 * tile). `64` is the reading stats' empty-state tile. Decorative: the row or control beside it carries the label.
 */
export function V2IconTile({
  icon,
  size = 44,
  testID = 'v2-icon-tile',
}: {
  icon: IconName;
  size?: keyof typeof SIZES;
  testID?: string;
}) {
  const theme = useTheme();
  const { colors } = theme;
  const dims = SIZES[size];
  const radius = size === 44 ? theme.radius.md : size === 52 ? theme.radius.tile : size === 64 ? 20 : 22;

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        alignItems: 'center',
        backgroundImage: `linear-gradient(143deg, ${colors.iconTileStart} 0%, ${colors.iconTileEnd} 71%)`,
        borderRadius: radius,
        height: size,
        justifyContent: 'center',
        width: size,
      }}
      testID={testID}
    >
      <Icon color={colors.iconTileInk} name={icon} size={dims.icon} />
    </View>
  );
}
