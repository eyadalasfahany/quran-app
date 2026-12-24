import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { V2Tile, type TileIcon } from '@/shared/ui';

import { tileOrnament } from '../art/home-v2-art';

import { HomeArt } from '@/shared/ui/HomeArt';

// The ornament hangs off the tile's end edge and is clipped by the tile (frame «HomeV2»: 60 pt, inset -31, top 33).
const ORNAMENT_SIZE = 60;
const ORNAMENT_OVERHANG = -31;
const ORNAMENT_TOP = 33;

/**
 * A Home quick-access tile (frame «HomeV2», ADR 0116): the v2 tile (subtitle optional) and the tile ornament at the end
 * corner, clipped to the tile's radius.
 */
export function HomeTile({
  icon,
  label,
  subtitle,
  onPress,
  testID,
}: {
  icon: TileIcon;
  label: string;
  subtitle?: string;
  onPress: () => void;
  testID?: string;
}) {
  const theme = useTheme();

  return (
    <View style={{ alignSelf: 'stretch', borderRadius: theme.radius.lg, flex: 1, minWidth: 0, overflow: 'hidden' }}>
      <V2Tile icon={icon} onPress={onPress} subtitle={subtitle} testID={testID} title={label} />
      <HomeArt
        height={ORNAMENT_SIZE}
        style={{ end: ORNAMENT_OVERHANG, position: 'absolute', top: ORNAMENT_TOP }}
        width={ORNAMENT_SIZE}
        xml={tileOrnament}
      />
    </View>
  );
}
