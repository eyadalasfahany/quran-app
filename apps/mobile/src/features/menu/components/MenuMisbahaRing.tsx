import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { useTheme } from '@/core/theme';

const SIZE = 92;
const CENTER = SIZE / 2;
const BEADS = 33;
const BEAD_RADIUS = 2.6;
const RING_RADIUS = CENTER - 8;

/**
 * The decorative bead ring on the Menu's Misbaha card (frame MenuV3): 33 beads round a circle. It carries no count; the
 * card's subtitle does. Hidden from accessibility.
 */
export function MenuMisbahaRing({ testID }: { testID?: string }) {
  const theme = useTheme();

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ height: SIZE, width: SIZE }}
      testID={testID}
    >
      <Svg height={SIZE} width={SIZE}>
        {Array.from({ length: BEADS }, (_, index) => {
          const angle = -Math.PI / 2 + (2 * Math.PI * index) / BEADS;
          return (
            <Circle
              key={index}
              cx={CENTER + RING_RADIUS * Math.cos(angle)}
              cy={CENTER + RING_RADIUS * Math.sin(angle)}
              fill={theme.colors.gold}
              r={BEAD_RADIUS}
            />
          );
        })}
      </Svg>
    </View>
  );
}
