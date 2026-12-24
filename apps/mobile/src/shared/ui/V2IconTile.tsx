import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { useTheme } from '@/core/theme';
import { withAlpha } from '@/core/theme/with-alpha';

import { Icon, type IconName } from './Icon';

/** A symbol, or a drawn svg (the frame's own art) sized into the tile the way the symbol is. */
export type TileIcon = IconName | { xml: string };

// The row tile (44, radius from the theme's md token, icon 22), the 52 pt tile of the onboarding and discover frames
// (radius from the theme's tile token, icon 26) and the empty-state tile (72, radius 22, icon 34), as the frames draw
// them. No radius token is 22, so the 72 pt tile's radius is local.
const SIZES = {
  44: { icon: 22 },
  52: { icon: 26 },
  72: { icon: 34 },
} as const;

/**
 * The Redesign v2 icon tile (ADR 0116): a square on a diagonal iconTileStart → iconTileEnd gradient, with the icon in
 * iconTileInk. `size` is 44 (the default, a row's tile), 52 (a card's check or header tile) or 72 (the empty state's
 * tile). Decorative: the row or control beside it carries the label.
 */
export function V2IconTile({
  icon,
  size = 44,
  onBrand = false,
  testID = 'v2-icon-tile',
}: {
  icon: TileIcon;
  size?: keyof typeof SIZES;
  /** On a green card: a translucent tile, since the tile's own gradient is the card's. */
  onBrand?: boolean;
  testID?: string;
}) {
  const theme = useTheme();
  const { colors } = theme;
  const dims = SIZES[size];
  const radius = size === 44 ? theme.radius.md : size === 52 ? theme.radius.tile : 22;

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        alignItems: 'center',
        ...(onBrand
          ? { backgroundColor: withAlpha(colors.heroInk, 0.14) }
          : { backgroundImage: `linear-gradient(143deg, ${colors.iconTileStart} 0%, ${colors.iconTileEnd} 71%)` }),
        borderRadius: radius,
        height: size,
        justifyContent: 'center',
        width: size,
      }}
      testID={testID}
    >
      {'xml' in icon ? (
        // Both sides at the icon size: the svg meets the box and keeps its own aspect ratio, centred.
        <SvgXml color={onBrand ? colors.heroAccent : colors.iconTileInk} height={dims.icon} width={dims.icon} xml={icon.xml} />
      ) : (
        <Icon color={onBrand ? colors.heroAccent : colors.iconTileInk} name={icon} size={dims.icon} />
      )}
    </View>
  );
}
