import { badgeLockedColors, badgeTierColors } from '@quran/design-tokens';

import { badgeLockedColor, badgeTierColor } from './tier-colors';

describe('tier colours', () => {
  it('uses the dark values in dark mode and the light values in light and sepia', () => {
    expect(badgeTierColor('dark', 'gold')).toEqual(badgeTierColors.dark.gold);
    expect(badgeTierColor('light', 'gold')).toEqual(badgeTierColors.light.gold);
    expect(badgeTierColor('sepia', 'gold')).toEqual(badgeTierColors.light.gold);
  });

  it('takes the locked outline from the dark or light set', () => {
    expect(badgeLockedColor('dark')).toEqual(badgeLockedColors.dark);
    expect(badgeLockedColor('sepia')).toEqual(badgeLockedColors.light);
  });
});
