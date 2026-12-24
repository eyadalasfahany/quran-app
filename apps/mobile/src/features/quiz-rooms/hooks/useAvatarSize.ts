import { useWindowDimensions } from 'react-native';

const FRAME_SIZE = 50;
const NARROW_SIZE = 42;
const NARROW_WINDOW = 350;

/** A member icon's size where five stand in a row: the frame's 50 pt, and a little less in a window under 350 pt, so they do not touch. */
export function useAvatarSize(): number {
  return useWindowDimensions().width < NARROW_WINDOW ? NARROW_SIZE : FRAME_SIZE;
}
