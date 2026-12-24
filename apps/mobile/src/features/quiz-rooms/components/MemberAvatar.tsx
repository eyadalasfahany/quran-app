import { colors as palettes } from '@quran/design-tokens';
import { memo } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { useTheme } from '@/core/theme';
import { v2ToneColors, type V2Tone } from '@/shared/ui/v2-tone';

import { MEMBER_ICON_SHAPES } from './member-icons';
import type { RoomIconName } from './types';

/** The tone each member icon is drawn in, as the frames colour them (gold, green, blue, rose, neutral). */
const ICON_TONE: Record<RoomIconName, V2Tone> = {
  crescent: 'gold',
  star: 'green',
  lantern: 'rose',
  palm: 'green',
  compass: 'blue',
  sun: 'gold',
  minaret: 'neutral',
  pen: 'rose',
  mountain: 'neutral',
  wave: 'blue',
};

/** The crown stays dark on its gold in both themes, as the frames draw it. */
const CROWN_INK = palettes.light.ink;
const CROWN = 'M4 17l-1-9 5 4 4-7 4 7 5-4-1 9z';
const TICK = 'M5 12.5l4.5 4.5L19 7.5';
const DEFAULT_SIZE = 50;
const BADGE = 18;

/**
 * One member's round icon, drawn as vectors from the frames' paths. Decorative: the row that holds it carries the name and
 * the state, so screen readers skip it. `ready` adds the green tick, `host` the gold crown, `offline` dims it (the row says
 * «غير متصل»), and `ring` draws the brand ring of the reader's own place or the host's. Memoised, so a member who did not
 * change does not re-render when another does.
 */
function MemberAvatarInner({
  icon,
  size = DEFAULT_SIZE,
  ready = false,
  host = false,
  offline = false,
  ring = false,
  testID,
}: {
  icon: RoomIconName;
  size?: number;
  ready?: boolean;
  host?: boolean;
  offline?: boolean;
  ring?: boolean;
  testID?: string;
}) {
  const theme = useTheme();
  const { colors } = theme;
  const tone = v2ToneColors(colors, ICON_TONE[icon]);
  const glyph = Math.round(size * 0.54);

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ height: size, opacity: offline ? 0.45 : 1, width: size }}
      testID={testID}
    >
      {ring ? (
        <View
          pointerEvents="none"
          style={{
            borderColor: colors.brand,
            borderRadius: (size + 8) / 2,
            borderWidth: 2,
            bottom: -4,
            left: -4,
            position: 'absolute',
            right: -4,
            top: -4,
          }}
          testID={testID ? `${testID}-ring` : undefined}
        />
      ) : null}
      <View
        style={{
          alignItems: 'center',
          backgroundColor: tone.tile,
          borderRadius: size / 2,
          flex: 1,
          justifyContent: 'center',
        }}
      >
        <Svg fill="none" height={glyph} stroke={tone.ink} strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.7} viewBox="0 0 24 24" width={glyph}>
          {MEMBER_ICON_SHAPES[icon].map((shape, index) =>
            shape.kind === 'path' ? (
              <Path d={shape.d} key={index} />
            ) : (
              <Circle cx={shape.cx} cy={shape.cy} key={index} r={shape.r} />
            ),
          )}
        </Svg>
      </View>
      {host ? (
        <View style={badgeStyle(colors.goldBright, colors.surfaceRaised, BADGE, -3, -3)} testID={testID ? `${testID}-host` : undefined}>
          <Svg fill="none" height={10} stroke={CROWN_INK} strokeLinecap="round" strokeLinejoin="round" strokeWidth={3.2} viewBox="0 0 24 24" width={10}>
            <Path d={CROWN} />
          </Svg>
        </View>
      ) : null}
      {ready ? (
        <View style={badgeStyle(colors.brand, colors.surfaceRaised, BADGE, -3, -3)} testID={testID ? `${testID}-ready` : undefined}>
          <Svg fill="none" height={10} stroke={colors.onBrand} strokeLinecap="round" strokeLinejoin="round" strokeWidth={3.2} viewBox="0 0 24 24" width={10}>
            <Path d={TICK} />
          </Svg>
        </View>
      ) : null}
    </View>
  );
}

function badgeStyle(fill: string, border: string, size: number, bottom: number, end: number) {
  return {
    alignItems: 'center' as const,
    backgroundColor: fill,
    borderColor: border,
    borderRadius: size / 2,
    borderWidth: 2,
    bottom,
    end,
    height: size,
    justifyContent: 'center' as const,
    position: 'absolute' as const,
    width: size,
  };
}

export const MemberAvatar = memo(MemberAvatarInner);
