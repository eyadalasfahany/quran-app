import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { PLAYER_PATTERN_SVG } from '@/features/audio/art/player-v2-art';
import { ayahOrnament } from '@/features/home/art/home-v2-art';

import {
  ORNAMENT_OFFSET,
  ORNAMENT_SIZE,
  PATTERN_OFFSET,
  PATTERN_TILE_LIMIT,
  PATTERN_TILE_TOP,
  PATTERN_WIDTH,
  toPoints,
} from '../ayah-image-fit';
import type { ShareCardPalette } from '@quran/design-tokens';

// The pattern SVG's own proportions (player-v2-art: 411.566 × 341.566).
const PATTERN_ASPECT = 341.566 / 411.566;

/**
 * The decorative layer behind the share card's content (frame AyahShareImageCard): the gold pattern for the dark
 * backgrounds, two ornaments in opposite corners for the light ones, or nothing. Sizes are image px scaled to `width`.
 * It is hidden from assistive technology and takes no touches.
 */
export function AyahShareArt({
  art,
  width,
  height,
  testID = 'ayah-share-art',
}: {
  art: ShareCardPalette['art'];
  /** The card's width in layout points. */
  width: number;
  /** The card's height in layout points. */
  height: number;
  testID?: string;
}) {
  if (art === 'none') {
    return null;
  }

  const px = (value: number) => toPoints(value, width);

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={{ height, left: 0, position: 'absolute', top: 0, width }}
      testID={testID}
    >
      {art === 'pattern' ? (
        <View testID={`${testID}-pattern`}>
          <SvgXml
            height={px(PATTERN_WIDTH) * PATTERN_ASPECT}
            style={{ left: px(PATTERN_OFFSET), position: 'absolute', top: px(PATTERN_OFFSET) }}
            width={px(PATTERN_WIDTH)}
            xml={PLAYER_PATTERN_SVG}
          />
          {height > px(PATTERN_TILE_LIMIT) ? (
            <SvgXml
              height={px(PATTERN_WIDTH) * PATTERN_ASPECT}
              style={{ left: px(PATTERN_OFFSET), position: 'absolute', top: px(PATTERN_TILE_TOP) }}
              width={px(PATTERN_WIDTH)}
              xml={PLAYER_PATTERN_SVG}
            />
          ) : null}
        </View>
      ) : null}
      {art === 'ornament' ? (
        <View testID={`${testID}-ornament`}>
          <SvgXml
            height={px(ORNAMENT_SIZE)}
            style={{ left: px(ORNAMENT_OFFSET), position: 'absolute', top: px(ORNAMENT_OFFSET) }}
            width={px(ORNAMENT_SIZE)}
            xml={ayahOrnament}
          />
          <SvgXml
            height={px(ORNAMENT_SIZE)}
            style={{ bottom: px(ORNAMENT_OFFSET), position: 'absolute', right: px(ORNAMENT_OFFSET) }}
            width={px(ORNAMENT_SIZE)}
            xml={ayahOrnament}
          />
        </View>
      ) : null}
    </View>
  );
}
