import * as Location from 'expo-location';
import { router, type Href } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { useLocale } from '@/core/i18n';
import { formatWeekdayDate } from '@/core/i18n/dates';
import { ContentColumn } from '@/core/layout';
import { useTheme } from '@/core/theme';
import { useMiniPlayerVisible } from '@/features/audio/hooks/useMiniPlayerVisible';
import { HomePrayerTimeline } from '@/features/home/components/HomePrayerTimeline';
import { useHomeSky } from '@/features/home/hooks/useHomeSky';
import { MINI_PLAYER_NOTICE_HEIGHT, MINI_PLAYER_TABS_FOOTPRINT } from '@/features/audio/mini-player-metrics';
import { useSkipNoticeShown } from '@/features/audio/skip-notice';
import { EmptyState, Screen, type IconName } from '@/shared/ui';

import { ExactAlarmNotice } from '../components/ExactAlarmNotice';
import { LocationPickerSheet } from '../components/LocationPickerSheet';
import { NextPrayerCountdown } from '../components/NextPrayerCountdown';
import { PrayerBell } from '../components/PrayerBell';
import { PrayerTimeRow } from '../components/PrayerTimeRow';
import { PrayerTimesCard } from '../components/PrayerTimesCard';
import { QiblaRow } from '../components/QiblaRow';
import { SalahDateHeader } from '../components/SalahDateHeader';
import { SalahLocating } from '../components/SalahLocating';
import { SeasonalTimesCard } from '../components/SeasonalTimesCard';
import { markDiscovered } from '@/features/discover/store';

import { setAutoLocation, setManualLocation } from '../data/location';
import { requestLocationAndArmBells } from '../data/notifications';
import { prayerNameKey } from '../data/prayer-name';
import { prevPrayer, qiblaBearing, type NextPrayerName, type PrayerTimesOutput } from '../data/prayer-times';
import { seasonalTimes } from '../data/seasonal-times';
import { formatPrayerTime } from '../data/time-format';
import { useHijriDate } from '@/features/hijri/hooks/useHijriDate';
import { useHijriAdjustment } from '@/features/hijri/data/adjustment';
import { DiscoverTipCard } from '@/features/discover/components/DiscoverTipCard';
import { useNextPrayer, usePrayerClock, usePrayerLocation } from '../hooks';

const EMPTY_LOCATION: IconName = { ios: 'location.slash', android: 'location_off' };

// Six lines of the times card (glyph + name + time + bell; ADR 0057 times-card redesign).
const ROWS = [
  { key: 'fajr', prayer: 'fajr' },
  { key: 'sunrise', prayer: null },
  { key: 'dhuhr', prayer: 'dhuhr' },
  { key: 'asr', prayer: 'asr' },
  { key: 'maghrib', prayer: 'maghrib' },
  { key: 'isha', prayer: 'isha' },
] as const satisfies readonly { key: keyof PrayerTimesOutput; prayer: NextPrayerName | null }[];

/**
 * The الصلاة tab: scenic next-prayer hero, redesigned times card with bells, qibla.
 * Composition only. Hero countdown ticks in NextPrayerCountdown.
 */
export function SalahScreen({ onBack }: { onBack?: () => void } = {}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useLocale();
  const { source, coords, cityId, cityName, permissionStatus, pending, refresh, stale } = usePrayerLocation();
  const { now, times } = usePrayerClock(coords);
  // The hero's gradient follows the sun, as Home's does (day until Maghrib, night until Fajr).
  const { sun } = useHomeSky();
  const [sheetOpen, setSheetOpen] = useState(false);
  const miniShown = useMiniPlayerVisible('tabs');
  // The skip notice's line sits on the tabs mini bar while it shows (ADR 0062), so the list clears it too.
  const noticeShown = useSkipNoticeShown();

  // The tab is the permission's context: ask on first visit rather than from a cold modal. A saved place seeds the
  // first render as UNDETERMINED (ADR 0086), so the prompt waits until there is no place to show.
  useEffect(() => {
    if (coords === null && source === 'auto' && permissionStatus === Location.PermissionStatus.UNDETERMINED) {
      void requestLocationAndArmBells().then(() => refresh());
    }
  }, [coords, source, permissionStatus, refresh]);

  const next = useNextPrayer(times, coords, now);
  const hijri = useHijriDate(now);
  const previous = useMemo(() => (times && coords ? prevPrayer(times, now, coords) : null), [times, coords, now]);
  const bearing = useMemo(() => (coords ? qiblaBearing(coords) : null), [coords]);
  const [hijriAdjustDays] = useHijriAdjustment();
  // The Ramadan and Eid card (ADR 0150): the seasonal rows for today's night and the days around it.
  const seasonal = useMemo(
    () => (times && coords ? seasonalTimes(now, times, coords, hijriAdjustDays) : null),
    [coords, hijriAdjustDays, now, times],
  );

  const subtitle = `${hijri} · ${formatWeekdayDate(now, locale)}`;
  // Still resolving the first fix, or waiting on the system prompt: show the loading state, never the empty state.
  const locating =
    pending || (coords === null && source === 'auto' && permissionStatus === Location.PermissionStatus.UNDETERMINED);
  const sourceLabel = t(stale ? 'salah.sourceLastKnown' : source === 'auto' ? 'salah.sourceAuto' : 'salah.sourceManual');
  // The tabs mini bar floats over the list. The qibla row is as tall as a touch
  // target plus its vertical padding; add that on top of the bar footprint so
  // the row can scroll fully above the player and stay tappable.
  const qiblaRowClearance = theme.size.touchTarget + theme.space[4] * 2;
  const miniFootprint = MINI_PLAYER_TABS_FOOTPRINT + (noticeShown ? MINI_PLAYER_NOTICE_HEIGHT : 0);
  const listBottomPad = theme.space[4] + (miniShown ? miniFootprint + qiblaRowClearance : 0);

  // The six rows are rebuilt only when the times, the next prayer or the locale change, so the memoised rows keep their
  // photos on every other re-render of this screen.
  const timeRows = useMemo(
    () =>
      times === null
        ? null
        : ROWS.map((row, index) => (
            <PrayerTimeRow
              active={next?.name === row.key}
              bell={row.prayer === null ? undefined : <PrayerBell prayer={row.prayer} testID={`salah-bell-${row.prayer}`} />}
              key={row.key}
              muted={row.key === 'sunrise'}
              name={t(prayerNameKey(row.key, times[row.key]))}
              past={times[row.key].getTime() <= now.getTime() && next?.name !== row.key}
              prayerKey={row.key}
              testID={`salah-row-${row.key}`}
              time={formatPrayerTime(times[row.key], locale)}
            />
          )),
    [locale, next?.name, now, t, times],
  );

  return (
    <Screen testID="screen-salah">
      <ContentColumn>
        <View style={{ flex: 1, gap: theme.size.sectionGap }}>
          <SalahDateHeader
            onBack={onBack}
            onLocationPress={() => setSheetOpen(true)}
            onSoundPress={() => router.push('/adhan-sound' as Href)}
            subtitle={subtitle}
            title={t('salah.title')}
          />
          {/* The Discover tour's prayer-times step (ADR 0053). */}
          <DiscoverTipCard id="worship.salah" />
          {locating ? (
            <View style={{ flex: 1, paddingBottom: miniShown ? MINI_PLAYER_TABS_FOOTPRINT : 0 }}>
              <SalahLocating />
            </View>
          ) : coords === null || times === null || next === null || previous === null || bearing === null ? (
            <View style={{ flex: 1, paddingBottom: miniShown ? MINI_PLAYER_TABS_FOOTPRINT : 0 }}>
              <EmptyState
                action={{ label: t('salah.noLocation.chooseCity'), onPress: () => setSheetOpen(true) }}
                body={t('salah.noLocation.body')}
                icon={EMPTY_LOCATION}
                testID="salah-no-location"
                title={t('salah.noLocation.title')}
              />
            </View>
          ) : (
            <ScrollView contentContainerStyle={{ gap: theme.size.sectionGap, paddingBottom: listBottomPad }} showsHorizontalScrollIndicator={false} scrollsToTop={false} showsVerticalScrollIndicator={false} style={{ flex: 1 }} testID="screen-salah-scroll">
              <NextPrayerCountdown
                city={source === 'manual' ? cityName?.[locale] : undefined}
                night={sun?.phase === 'night'}
                nextTime={next.time}
                prayerName={t(prayerNameKey(next.name, next.time))}
                previousTime={previous.time}
                sourceLabel={sourceLabel}
                time={formatPrayerTime(next.time, locale)}
              >
                <HomePrayerTimeline testID="salah-hero-timeline" />
              </NextPrayerCountdown>
              <ExactAlarmNotice />
              <PrayerTimesCard>{timeRows}</PrayerTimesCard>
              {seasonal ? <SeasonalTimesCard seasonal={seasonal} /> : null}
              <QiblaRow bearing={bearing} onPress={() => router.push('/salah/qibla' as Href)} />
            </ScrollView>
          )}
        </View>
      </ContentColumn>
      <LocationPickerSheet
        cityId={cityId}
        onClose={() => setSheetOpen(false)}
        onSelectAuto={() => {
          setAutoLocation();
          markDiscovered('worship.salah');
          setSheetOpen(false);
          void requestLocationAndArmBells().then(() => refresh());
        }}
        onSelectCity={(city) => {
          setManualLocation({ id: city.id, lat: city.lat, lng: city.lng, iso: city.iso });
          markDiscovered('worship.salah');
          setSheetOpen(false);
          void refresh();
        }}
        permissionDenied={permissionStatus === Location.PermissionStatus.DENIED}
        source={source}
        visible={sheetOpen}
      />
    </Screen>
  );
}
