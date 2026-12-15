import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { prayerClock } from '@/core/i18n/clock';
import { useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { PrayerTimelineChip, type PrayerTimelinePrayer } from '@/shared/ui';

import { useHomeSky } from '../hooks/useHomeSky';

import { timelineElapsedIndex, timelineStates } from './timeline-state';

const ORDER: readonly PrayerTimelinePrayer[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
const TRACK_INSET = 35;
// The track sits 17 pt into the chips row, which starts 14 pt below the panel's top edge.
const TRACK_TOP = 31;
const LAST_INDEX = ORDER.length - 1;

/**
 * Today's five prayers on the hero (ADR 0116): a glass panel with a chip per prayer, and a gold track that grows from
 * the start edge to the current prayer. Hidden without a location, as the times are then unknown.
 */
export function HomePrayerTimeline({ testID = 'home-prayer-timeline' }: { testID?: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { colors } = theme;
  const locale = useLocale();
  const { now, times } = useHomeSky();

  if (times === null) {
    return null;
  }

  const states = timelineStates(
    ORDER.map((prayer) => times[prayer]),
    now,
  );
  const elapsed = timelineElapsedIndex(states) / LAST_INDEX;

  return (
    <View
      accessibilityLabel={t('home.hero.timeline')}
      accessibilityRole="list"
      style={{ borderRadius: 22, overflow: 'hidden', paddingBottom: 8, paddingTop: 14 }}
      testID={testID}
    >
      <View pointerEvents="none" style={{ backgroundColor: colors.heroInk, bottom: 0, left: 0, opacity: 0.1, position: 'absolute', right: 0, top: 0 }} />
      <View
        pointerEvents="none"
        style={{ borderColor: colors.heroInk, borderRadius: 22, borderWidth: theme.stroke.hairline, bottom: 0, left: 0, opacity: 0.5, position: 'absolute', right: 0, top: 0 }}
      />
      <View
        pointerEvents="none"
        style={{ backgroundColor: colors.heroInk, height: 2, opacity: 0.18, position: 'absolute', start: TRACK_INSET, end: TRACK_INSET, top: TRACK_TOP }}
        testID={`${testID}-track`}
      >
        <View
          style={{ backgroundColor: colors.heroAccent, bottom: 0, height: 2, start: 0, position: 'absolute', top: 0, width: `${elapsed * 100}%` }}
          testID={`${testID}-elapsed`}
        />
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        {ORDER.map((prayer, index) => (
          <PrayerTimelineChip
            key={prayer}
            label={t(`home.salah.${prayer}`)}
            prayer={prayer}
            state={states[index] ?? 'later'}
            testID={`${testID}-${prayer}`}
            time={prayerClock(times[prayer], locale)}
          />
        ))}
      </View>
    </View>
  );
}
