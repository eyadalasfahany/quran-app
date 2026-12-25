import { useId, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { gradientStop } from './gradient-stop';

/**
 * A gradient that fills its parent (absolute, so the parent sizes it). Used where the design sets a gradient the View
 * style cannot draw, such as the gold progress fill, the play disc and the frames' vertical hero and card gradients
 * (ADR 0116). `colors` run from the first stop to the last, evenly spaced unless `offsets` (0 to 1, one per colour) place
 * them. `horizontal` runs from the start edge to the end edge; `vertical` runs from top to bottom; `diagonal` runs from
 * the top-left corner to the bottom-right one. Decorative: the control around it carries the label.
 */
export function GradientFill({
  colors,
  direction = 'horizontal',
  offsets,
  testID,
}: {
  colors: readonly string[];
  direction?: 'horizontal' | 'vertical' | 'diagonal';
  offsets?: readonly number[];
  testID?: string;
}) {
  // React's ids contain colons, which an SVG url(#id) reference does not accept.
  const id = `gradient-${useId().replace(/\W/g, '')}`;
  const x2 = direction === 'vertical' ? '0' : '1';
  const y2 = direction === 'horizontal' ? '0' : '1';
  // On Android react-native-svg keeps a 100% rectangle at its first size when the view resizes (a rotation), so the
  // measured size replaces it.
  const [size, setSize] = useState<{ height: number; width: number } | null>(null);
  const last = Math.max(colors.length - 1, 1);

  // The Svg sits in an absolute-fill View: react-native-svg resolves 100% against its parent's content box, so inside a
  // padded card a bare Svg stopped short of the card's edges by the padding.
  return (
    <View
      onLayout={({ nativeEvent: { layout } }) => setSize({ height: layout.height, width: layout.width })}
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
      testID={testID ? `${testID}-box` : undefined}
    >
      <Svg height="100%" testID={testID} width="100%">
        <Defs>
          <LinearGradient id={id} x1="0" x2={x2} y1="0" y2={y2}>
            {colors.map((color, index) => (
              <Stop key={index} offset={offsets?.[index] ?? index / last} {...gradientStop(color)} />
            ))}
          </LinearGradient>
        </Defs>
        <Rect fill={`url(#${id})`} height={size?.height ?? '100%'} width={size?.width ?? '100%'} />
      </Svg>
    </View>
  );
}
