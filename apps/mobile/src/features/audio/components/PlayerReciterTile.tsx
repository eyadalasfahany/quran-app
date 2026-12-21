import { useTheme } from '@/core/theme';
import { ReciterCover } from '@/features/home/components/ReciterCover';

import { usePlayerPalette } from '../hooks/usePlayerPalette';

// The frame's tile is 46 pt; the radius keeps Home's cover proportion (16 on 56).
const TILE_SIZE = 46;
const TILE_RADIUS = 13;
const SELECTED_RING = 2;

// The reciter's cover in the player's list: the same gold headphone on the green tile as Home's recent listens. The
// current reciter's cover has a gold ring; a dimmed cover (a reciter without the surah) is faded.
// Decorative: the row's label carries the name.
export function PlayerReciterTile({
  selected,
  dimmed = false,
  testID,
}: {
  selected: boolean;
  dimmed?: boolean;
  testID?: string;
}) {
  const theme = useTheme();
  const palette = usePlayerPalette();

  return (
    <ReciterCover
      radius={TILE_RADIUS}
      size={TILE_SIZE}
      style={{
        borderColor: palette.accent,
        borderWidth: selected ? SELECTED_RING : 0,
        opacity: dimmed ? theme.opacity.disabled : 1,
      }}
      testID={testID}
    />
  );
}
