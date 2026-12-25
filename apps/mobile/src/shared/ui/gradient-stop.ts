import { processColor } from 'react-native';

/**
 * The colour props of an SVG gradient `Stop`. react-native-svg drops the alpha inside `stopColor` (a translucent stop is
 * painted solid), so a translucent colour has to say its alpha in `stopOpacity`.
 */
export function gradientStop(color: string): { stopColor: string; stopOpacity: number } {
  const argb = processColor(color);
  return { stopColor: color, stopOpacity: typeof argb === 'number' ? (argb >>> 24) / 255 : 1 };
}
