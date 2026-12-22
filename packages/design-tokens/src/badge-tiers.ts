// Badge medal colours (ADR 0133, approved 22 Dec 2026): the `--tier-*` tokens of screens/screens.css, and the locked
// outline's `--track` and `--stroke`. The frames draw only light and dark, so sepia uses the light values.
// face = the medal's metal, rim = its edge, ink = the glyph, the coin ring and the tier label.

export const badgeTierNames = ['bronze', 'silver', 'gold', 'platinum'] as const;

export type BadgeTierName = (typeof badgeTierNames)[number];

export type BadgeTierColor = {
  face: string;
  rim: string;
  ink: string;
};

export type BadgeMode = 'light' | 'dark';

export const badgeTierColors: Record<BadgeMode, Record<BadgeTierName, BadgeTierColor>> = {
  light: {
    bronze: { face: '#cd8a52', rim: '#8a5328', ink: '#7a4520' },
    silver: { face: '#ccd2d6', rim: '#858f97', ink: '#56606a' },
    gold: { face: '#e3bd5f', rim: '#a07c33', ink: '#7e5f1e' },
    platinum: { face: '#e6eef1', rim: '#7d9ea9', ink: '#456571' },
  },
  dark: {
    bronze: { face: '#c07d47', rim: '#e2a571', ink: '#e2a571' },
    silver: { face: '#b9c1c6', rim: '#dde3e6', ink: '#dde3e6' },
    gold: { face: '#d9b565', rim: '#efd28c', ink: '#efd28c' },
    platinum: { face: '#d3e1e6', rim: '#bfd8e0', ink: '#bfd8e0' },
  },
};

/** The locked and hidden outline: its fill (`--track`) and dashed edge (`--stroke`). */
export const badgeLockedColors: Record<BadgeMode, { track: string; stroke: string }> = {
  light: { track: '#eddfb9', stroke: '#eddfb9' },
  dark: { track: 'rgba(255, 255, 255, 0.08)', stroke: '#2a3a34' },
};
