import {
  badgeLockedColors,
  badgeTierColors,
  type BadgeMode,
  type BadgeTierColor,
  type ThemeName,
} from '@quran/design-tokens';

import type { BadgeTier } from './badge-images';

// The colours live in packages/design-tokens (badge-tiers.ts); sepia takes the light values, as the frames do.
function modeOf(theme: ThemeName): BadgeMode {
  return theme === 'dark' ? 'dark' : 'light';
}

export function badgeTierColor(theme: ThemeName, tier: BadgeTier): BadgeTierColor {
  return badgeTierColors[modeOf(theme)][tier];
}

export function badgeLockedColor(theme: ThemeName): { track: string; stroke: string } {
  return badgeLockedColors[modeOf(theme)];
}
