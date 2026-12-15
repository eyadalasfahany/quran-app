import { Pressable } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useTheme } from '@/core/theme';
import { BufferingRing } from '@/shared/ui/BufferingRing';

// A tap while the listen starts does nothing: a second start would load the same listen again.
const ignoreTap = () => undefined;

const PLAY_GLYPH = 'M8 5v14l11-7z';
const PAUSE_GLYPH = 'M6 5h4v14H6zM14 5h4v14h-4z';
// The frame's play button is 46 pt (frame «HomeV2»).
const BUTTON_SIZE = 46;

/**
 * The play button on a recent listen (frame «HomeV2», ADR 0116): a 46 pt brand circle with an onBrand glyph. It draws
 * pause while the listen plays or starts, and the buffering ring turns while it starts. The play triangle never flips:
 * playback glyphs map to the timeline, not the reading direction.
 */
export function RecentListenPlayButton({
  label,
  playing = false,
  starting = false,
  onPress,
  testID,
}: {
  label: string;
  /** This listen is playing: the button draws pause. */
  playing?: boolean;
  /** This listen is starting: the button draws pause and the buffering ring turns. */
  starting?: boolean;
  onPress: () => void;
  testID?: string;
}) {
  const theme = useTheme();
  const { colors } = theme;

  return (
    <BufferingRing
      active={starting}
      color={colors.onBrand}
      size={BUTTON_SIZE}
      testID={testID ? `${testID}-buffering` : undefined}
    >
      <Pressable
        accessibilityLabel={label}
        accessibilityRole="button"
        accessibilityState={{ busy: starting }}
        onPress={playing || !starting ? onPress : ignoreTap}
        style={({ pressed }) => ({
          alignItems: 'center',
          backgroundColor: colors.brand,
          borderRadius: BUTTON_SIZE / 2,
          height: BUTTON_SIZE,
          justifyContent: 'center',
          opacity: pressed ? theme.opacity.pressed : 1,
          width: BUTTON_SIZE,
        })}
        testID={testID}
      >
        <Svg height={theme.size.icon} testID={testID ? `${testID}-glyph` : undefined} viewBox="0 0 24 24" width={theme.size.icon}>
          <Path d={playing || starting ? PAUSE_GLYPH : PLAY_GLYPH} fill={colors.onBrand} />
        </Svg>
      </Pressable>
    </BufferingRing>
  );
}
