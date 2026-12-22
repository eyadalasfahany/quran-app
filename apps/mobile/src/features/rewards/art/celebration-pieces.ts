/**
 * The confetti pieces and sparkles of the badge celebration, as the frame «BadgeEarnedSheet» places them in its 172 pt
 * stage (`.rw-confetti`, `.rw-sparks`). Positions are in points from the stage's top left; `dx` and `dy` are how far a piece
 * starts from its place; `delay` in ms. Colours are token names, so the theme sets them.
 */
export type CelebrationColor = 'goldBright' | 'brand' | 'gold' | 'fillTrack';

export type ConfettiPiece = {
  left: number;
  top: number;
  width: number;
  height: number;
  /** A round piece (the frame's 50%) or a small square with a 1 to 2 pt corner. */
  round: boolean;
  color: CelebrationColor;
  rotate: number;
  dx: number;
  dy: number;
  delay: number;
};

export type Sparkle = { left: number; top: number; size: number; delay: number };

export const CONFETTI: readonly ConfettiPiece[] = [
  { left: -13, top: 80, width: 8, height: 8, round: true, color: 'goldBright', rotate: 0, dx: -45, dy: 51, delay: 0 },
  { left: -46, top: 52, width: 6, height: 11, round: false, color: 'brand', rotate: 47, dx: -43, dy: 43, delay: 40 },
  { left: -13, top: 43, width: 8, height: 8, round: false, color: 'gold', rotate: 94, dx: -39, dy: 36, delay: 80 },
  { left: -45, top: 21, width: 6, height: 11, round: false, color: 'fillTrack', rotate: 141, dx: -38, dy: 35, delay: 120 },
  { left: -9, top: 17, width: 8, height: 8, round: true, color: 'goldBright', rotate: 8, dx: -33, dy: 28, delay: 160 },
  { left: 24, top: 21, width: 6, height: 11, round: false, color: 'brand', rotate: 55, dx: -27, dy: 23, delay: 0 },
  { left: 4, top: -10, width: 8, height: 8, round: false, color: 'goldBright', rotate: 102, dx: -26, dy: 22, delay: 40 },
  { left: 37, top: -1, width: 6, height: 11, round: false, color: 'brand', rotate: 149, dx: -18, dy: 18, delay: 80 },
  { left: 49, top: -41, width: 8, height: 8, round: true, color: 'gold', rotate: 16, dx: -10, dy: 15, delay: 120 },
  { left: 59, top: -20, width: 6, height: 11, round: false, color: 'fillTrack', rotate: 63, dx: -9, dy: 15, delay: 160 },
  { left: 84, top: -1, width: 8, height: 8, round: false, color: 'goldBright', rotate: 110, dx: -1, dy: 14, delay: 0 },
  { left: 111, top: -34, width: 6, height: 11, round: false, color: 'brand', rotate: 157, dx: 8, dy: 15, delay: 40 },
  { left: 111, top: -12, width: 8, height: 8, round: true, color: 'goldBright', rotate: 24, dx: 9, dy: 15, delay: 80 },
  { left: 124, top: 14, width: 6, height: 11, round: false, color: 'brand', rotate: 71, dx: 17, dy: 17, delay: 120 },
  { left: 162, top: -9, width: 8, height: 8, round: false, color: 'gold', rotate: 118, dx: 24, dy: 21, delay: 160 },
  { left: 152, top: 12, width: 6, height: 11, round: false, color: 'fillTrack', rotate: 165, dx: 26, dy: 22, delay: 0 },
  { left: 197, top: -2, width: 8, height: 8, round: true, color: 'goldBright', rotate: 32, dx: 32, dy: 27, delay: 40 },
  { left: 195, top: 30, width: 6, height: 11, round: false, color: 'brand', rotate: 79, dx: 38, dy: 33, delay: 80 },
  { left: 176, top: 45, width: 8, height: 8, round: false, color: 'goldBright', rotate: 126, dx: 38, dy: 35, delay: 120 },
  { left: 223, top: 46, width: 6, height: 11, round: false, color: 'brand', rotate: 173, dx: 42, dy: 42, delay: 160 },
  { left: 206, top: 73, width: 8, height: 8, round: true, color: 'gold', rotate: 40, dx: 45, dy: 50, delay: 0 },
  { left: 247, top: 69, width: 6, height: 11, round: false, color: 'fillTrack', rotate: 87, dx: 45, dy: 51, delay: 40 },
];

export const SPARKLES: readonly Sparkle[] = [
  { left: 28, top: 30, size: 14, delay: 0 },
  { left: 142, top: 22, size: 10, delay: 300 },
  { left: 150, top: 130, size: 16, delay: 150 },
  { left: 18, top: 128, size: 9, delay: 450 },
  { left: 96, top: 4, size: 8, delay: 600 },
];
