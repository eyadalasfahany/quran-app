import Svg, { Circle, Path } from 'react-native-svg';

import { useTheme } from '@/core/theme';

/**
 * The empty stats ornament (screens/frames/khatma-account/ReadingStatsEmpty): a square, a turned square and a small
 * circle in the gold ornament colour, drawn in a 64 pt box.
 */
export function ReadingStatsOrnament({ size = 64, testID = 'reading-stats-ornament' }: { size?: number; testID?: string }) {
  const theme = useTheme();
  const stroke = theme.colors.coverOrnament;

  return (
    <Svg fill="none" height={size} testID={testID} viewBox="0 0 64 64" width={size}>
      <Path d="M16 16H48V48H16Z" fill="none" stroke={stroke} strokeWidth={1.2} />
      <Path d="M32 9.37L54.63 32L32 54.63L9.37 32Z" fill="none" stroke={stroke} strokeWidth={1.2} />
      <Circle cx={32} cy={32} fill="none" r={8} stroke={stroke} strokeWidth={1.2} />
    </Svg>
  );
}
