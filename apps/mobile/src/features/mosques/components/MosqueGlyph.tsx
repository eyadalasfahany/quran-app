import { Path, Svg } from 'react-native-svg';

/**
 * A mosque mark for the map pin and the list. Decorative: the row or the pin carries the name.
 */
export function MosqueGlyph({ color, size = 22, testID }: { color: string; size?: number; testID?: string }) {
  return (
    <Svg
      accessibilityElementsHidden
      height={size}
      importantForAccessibility="no-hide-descendants"
      testID={testID}
      viewBox="0 0 24 24"
      width={size}
    >
      <Path d="M3 21V9.5L5.5 7 8 9.5V21H3z" fill={color} />
      <Path d="M9 21v-8.2C9 9.2 11.1 7 14 7s5 2.2 5 5.8V21H9z" fill={color} />
      <Path d="M14 5.2c.9 0 1.6-.6 1.6-1.4 0-.5-.3-.9-.7-1.2.7.1 1.3.7 1.3 1.4 0 .8-.7 1.4-1.6 1.4-.4 0-.8-.1-1.1-.4.2.1.3.1.5.2z" fill={color} />
    </Svg>
  );
}
