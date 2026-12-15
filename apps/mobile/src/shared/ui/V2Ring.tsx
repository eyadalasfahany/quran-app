import type { ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { useTheme } from '@/core/theme';

/**
 * The Redesign v2 progress ring (ADR 0116). The arc starts at 12 o'clock and runs clockwise, with the same maths as
 * DailyProgressRing. `children` sit in the centre. Decorative: the caller labels the ring.
 */
export function V2Ring({
  progress,
  size,
  stroke,
  track,
  fill,
  children,
  testID = 'v2-ring',
}: {
  /** 0 to 1; values outside the range are clamped. */
  progress: number;
  size: number;
  stroke: number;
  /** The track colour; defaults to cardStroke. */
  track?: string;
  /** The arc colour; defaults to brand. */
  fill?: string;
  children?: ReactNode;
  testID?: string;
}) {
  const theme = useTheme();
  const { colors } = theme;
  const fraction = Math.min(Math.max(progress, 0), 1);
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ alignItems: 'center', height: size, justifyContent: 'center', width: size }}
      testID={testID}
    >
      <Svg height={size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }} width={size}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          fill="none"
          r={radius}
          stroke={track ?? colors.cardStroke}
          strokeWidth={stroke}
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          fill="none"
          r={radius}
          stroke={fill ?? colors.brand}
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - fraction)}
          strokeLinecap="round"
          strokeWidth={stroke}
          testID={`${testID}-arc`}
        />
      </Svg>
      {children}
    </View>
  );
}
