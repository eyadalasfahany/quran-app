import { Path, Svg } from 'react-native-svg';

/** Two minarets, and a dome with a door cut out of it under a crescent. */
const SHAPES = [
  'M2.5 21V10.4L3.75 7.6 5 10.4V21z',
  'M19 21V10.4L20.25 7.6 21.5 10.4V21z',
  'M6.4 21V14c0-3.6 3-5 5.6-7.8 2.6 2.8 5.6 4.2 5.6 7.8v7h-3.5v-3.1a2.1 2.1 0 0 0-4.2 0V21z',
  'M12.9 1.2a2 2 0 1 0 1.2 2.9 1.6 1.6 0 1 1-1.2-2.9z',
];

/**
 * A mosque mark for the list. Decorative: the row carries the name.
 * The map draws the same shapes from pictures (scripts/generate-map-markers.mjs).
 */
export function MosqueGlyph({ color, size = 22, testID }: { color: string; size?: number; testID?: string }) {
  return (
    <Svg
      accessibilityElementsHidden
      height={size}
      importantForAccessibility="no-hide-descendants"
      testID={testID}
      viewBox="-0.5 -1 25 25"
      width={size}
    >
      {SHAPES.map((d) => (
        <Path d={d} fill={color} key={d} />
      ))}
    </Svg>
  );
}
