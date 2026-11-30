import { View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

/** How much of the image, from its bottom edge, fades into the card (screens/, WhatsNew). */
const FADE_HEIGHT = '55%';

/**
 * The fade at the bottom of the «What's new» image: clear at the top, the card's colour at the bottom edge, so the image
 * runs into the card with no hard line. Decorative: it takes no touch and is hidden from screen readers.
 */
export function WhatsNewImageFade({ color, testID = 'whats-new-image-fade' }: { color: string; testID?: string }) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={{ bottom: 0, height: FADE_HEIGHT, left: 0, position: 'absolute', right: 0 }}
      testID={testID}
    >
      <Svg height="100%" width="100%">
        <Defs>
          <LinearGradient id="whats-new-image-fade" x1="0" x2="0" y1="0" y2="1">
            <Stop offset="0" stopColor={color} stopOpacity={0} />
            <Stop offset="1" stopColor={color} stopOpacity={1} />
          </LinearGradient>
        </Defs>
        <Rect fill="url(#whats-new-image-fade)" height="100%" width="100%" />
      </Svg>
    </View>
  );
}
