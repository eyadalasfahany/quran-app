/**
 * The ten member icons, as the frames draw them (QuizRoomJoin: the picker; the lobby and results use the same art).
 * Each is a 24-unit stroke drawing from the frame's own paths; the paths are copied, not redrawn. Drawn as vectors with
 * react-native-svg by MemberAvatar, so they are not an image and stay sharp at any size.
 */
import type { RoomIconName } from './types';

export type IconShape =
  | { kind: 'path'; d: string }
  | { kind: 'circle'; cx: number; cy: number; r: number };

export const MEMBER_ICON_SHAPES: Record<RoomIconName, readonly IconShape[]> = {
  crescent: [
    { kind: 'path', d: 'M19 14.5A8 8 0 1 1 9.500 5a6.500 6.500 0 0 0 9.500 9.500z' },
  ],
  star: [
    { kind: 'path', d: 'M12 3l2.600 6.100 6.400.6-4.900 4.200 1.500 6.300L12 16.800 6.400 20.200l1.500-6.300L3 9.700l6.400-.6z' },
  ],
  lantern: [
    { kind: 'path', d: 'M10 4.500a2 2 0 0 1 4 0M8.500 7h7l1.500 4-1.500 7h-7L7 11zM9 21h6M12 10.500v4' },
  ],
  palm: [
    { kind: 'path', d: 'M12 21c0-5 .5-8 0-11M12 10c-1-3-4-4-7-2.500M12 10c1-3 4-4 7-2.500M12 10c-3-.5-5.500 1-6 4M12 10c3-.5 5.500 1 6 4M8.500 21h7' },
  ],
  compass: [
    { kind: 'path', d: 'M15.500 8.500l-2 5-5 2 2-5z' },
    { kind: 'circle', cx: 12, cy: 12, r: 8.500 },
  ],
  sun: [
    { kind: 'path', d: 'M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600L7 7M17 17l1.400 1.400M18.400 5.600L17 7M7 17l-1.400 1.400' },
    { kind: 'circle', cx: 12, cy: 12, r: 4 },
  ],
  minaret: [
    { kind: 'path', d: 'M12 3v2M9.500 9a2.500 3.500 0 0 1 5 0zM10 9v4M14 9v4M8.500 13h7M9.500 13v8M14.500 13v8M7.500 21h9' },
  ],
  pen: [
    { kind: 'path', d: 'M4 20l1.200-4.500L16 4.700a1.800 1.800 0 0 1 2.600 0l.7.7a1.800 1.800 0 0 1 0 2.600L8.500 18.800zM14 7l3 3' },
  ],
  mountain: [
    { kind: 'path', d: 'M3 19l6.500-11 4 6.500 2-3L21 19zM8 10.500l1.500 1.500 1.500-1.200' },
  ],
  wave: [
    { kind: 'path', d: 'M3 9c3-3 6-3 9 0s6 3 9 0M3 15c3-3 6-3 9 0s6 3 9 0' },
  ],
};
