import { I18nManager } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { useTheme } from '@/core/theme';

import { ringArcPath } from './ringArc';

/**
 * A track ring with a progress arc on top (screens/, the today ring and the week row's partial day). The arc
 * starts at twelve o'clock and runs toward the reader's end of the line: clockwise in LTR, counter-clockwise in RTL.
 * Decorative; the parent carries the label.
 */
export function ProgressArc({
  size,
  stroke,
  gap,
  fraction,
  testID = 'progress-arc',
}: {
  size: number;
  /** Stroke width of both the track and the arc. */
  stroke: number;
  /** Space between the stroke and the box edge. */
  gap: number;
  fraction: number;
  testID?: string;
}) {
  const theme = useTheme();
  const center = size / 2;
  const radius = center - stroke / 2 - gap;
  const arc = ringArcPath({ cx: center, cy: center, radius, fraction, clockwise: !I18nManager.isRTL });

  return (
    <Svg height={size} testID={testID} width={size}>
      <Circle cx={center} cy={center} fill="none" r={radius} stroke={theme.colors.line} strokeWidth={stroke} />
      {arc ? (
        <Path d={arc} fill="none" stroke={theme.colors.brand} strokeLinecap="round" strokeWidth={stroke} />
      ) : null}
    </Svg>
  );
}
