import { View } from 'react-native';

import { useTheme } from '@/core/theme';

import { Icon, type IconName } from './Icon';

// The row tile (44, radius from the theme's md token, icon 22) and the empty-state tile (72, radius 22, icon 34), as the
// frames draw them. No radius token is 22, so the 72 pt tile's radius is local.
const SIZES = {
  44: { icon: 22 },
  72: { icon: 34 },
} as const;

/**
 * The Redesign v2 icon tile (ADR 0116): a square on a diagonal iconTileStart → iconTileEnd gradient, with the icon in
 * iconTileInk. `size` is 44 (the default, a row's tile) or 72 (the empty state's tile). Decorative: the row or control
 * beside it carries the label.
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

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        alignItems: 'center',
        backgroundImage: `linear-gradient(143deg, ${colors.iconTileStart} 0%, ${colors.iconTileEnd} 71%)`,
        borderRadius: size === 44 ? theme.radius.md : 22,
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
