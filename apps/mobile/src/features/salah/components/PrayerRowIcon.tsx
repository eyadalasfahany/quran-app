import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { Icon, type IconName, v2ToneColors } from '@/shared/ui';

import type { PrayerTimesOutput } from '../data/prayer-times';
import type { SeasonalRowKey } from '../data/seasonal-times';

// The seasonal rows (ADR 0150) share the glyph square with the prayers.
const ICONS: Record<keyof PrayerTimesOutput | SeasonalRowKey, IconName> = {
  fajr: { ios: 'moon.stars', android: 'nights_stay' },
  sunrise: { ios: 'sunrise.fill', android: 'wb_twilight' },
  dhuhr: { ios: 'sun.max.fill', android: 'light_mode' },
  asr: { ios: 'sun.min.fill', android: 'wb_sunny' },
  maghrib: { ios: 'sunset.fill', android: 'wb_twilight' },
  isha: { ios: 'moon.fill', android: 'dark_mode' },
  taraweeh: { ios: 'moon.stars.fill', android: 'mosque' },
  zakatFitr: { ios: 'hands.sparkles', android: 'volunteer_activism' },
  eid: { ios: 'sunrise.fill', android: 'wb_twilight' },
  lastThird: { ios: 'moon.zzz.fill', android: 'bedtime' },
};

/**
 * Leading glyph square of a times-card row (ADR 0116): a 40 pt square on the worship gold tone, or the neutral tone for
 * the past times and sunrise (`muted`). The active prayer keeps the gold tone.
 */
export function PrayerRowIcon({
  prayerKey,
  muted = false,
  testID,
}: {
  prayerKey: keyof PrayerTimesOutput | SeasonalRowKey;
  /** Past or sunrise: the neutral tone. */
  muted?: boolean;
  testID?: string;
}) {
  const theme = useTheme();
  const { tile, ink } = v2ToneColors(theme.colors, muted ? 'neutral' : 'gold');

  return (
    <View
      style={{ alignItems: 'center', backgroundColor: tile, borderRadius: 12, height: 40, justifyContent: 'center', width: 40 }}
      testID={testID}
    >
      <Icon color={ink} name={ICONS[prayerKey]} size={22} testID={testID ? `${testID}-glyph` : undefined} />
    </View>
  );
}
