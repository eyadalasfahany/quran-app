import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState, Linking, View } from 'react-native';

import { formatNumber, useLocale } from '@/core/i18n';
import { useScreenInsets } from '@/core/layout/useScreenInsets';
import { useOnline } from '@/core/network/useOnline';
import { goBackOr, MENU_TAB } from '@/core/navigation/go-back';
import { useTheme } from '@/core/theme';
import { usePrayerLocation } from '@/features/salah/hooks';
import { useScreenActive } from '@/features/salah/hooks/useScreenActive';
import { MapHeader } from '@/features/seerah/components/MapHeader';
import { Screen, UiText } from '@/shared/ui';

import { MosquesMapCanvas } from '../components/MosquesMapCanvas';
import { MosquesMapNotice } from '../components/MosquesMapNotice';
import { MosquesMapSheet } from '../components/MosquesMapSheet';
import { MosquesNearestCard } from '../components/MosquesNearestCard';
import { readDeviceFix, type DeviceFix } from '../data/device-fix';
import { loadNearbyMosques, type NearbyMosque, type NearbyMosques } from '../data/nearby-mosques';
import { metresBetween } from '../data/qibla-line';
import { useLivePosition } from '../hooks/useLivePosition';

type Phase = { kind: 'loading' } | { kind: 'denied' } | { kind: 'unavailable' } | { kind: 'ready'; fix: DeviceFix };

type ListPhase = { kind: 'hidden' } | { kind: 'empty' } | { kind: 'ready'; result: NearbyMosques; around: DeviceFix };

/** Moving this far from where the list was read loads it again, so the nearest mosque and the distances stay true. */
const RELOAD_METRES = 250;

/**
 * Nearby mosques (ADR 0122, frame MosquesMap): the reader's position, the qibla line, and the mosques our API lists.
 * Coming back to the app reads the position again behind the map; it never takes the map or an open sheet away.
 */
export function MosquesMapScreen() {
  const { t } = useTranslation();
  const locale = useLocale();
  const theme = useTheme();
  const insets = useScreenInsets();
  const online = useOnline();
  const screenActive = useScreenActive();
  const [attempt, setAttempt] = useState(0);
  const [read, setRead] = useState<Phase>({ kind: 'loading' });
  const [list, setList] = useState<ListPhase>({ kind: 'hidden' });
  const [sheet, setSheet] = useState<{ mosque: NearbyMosque | null } | null>(null);
  const [overlayHeight, setOverlayHeight] = useState(0);
  // Until the phone has a position, or when it gives none, the map opens on its last known place, the one the menu card
  // shows. A city chosen by hand is not where the reader is, so it does not count.
  const saved = usePrayerLocation();
  const savedLat = saved.source === 'auto' ? saved.coords?.lat : undefined;
  const savedLng = saved.source === 'auto' ? saved.coords?.lng : undefined;
  const phase = useMemo<Phase>(
    () =>
      (read.kind === 'loading' || read.kind === 'unavailable') && savedLat !== undefined && savedLng !== undefined
        ? { kind: 'ready', fix: { lat: savedLat, lng: savedLng } }
        : read,
    [read, savedLat, savedLng],
  );
  const live = useLivePosition(online && screenActive && (read.kind === 'ready' || read.kind === 'unavailable'));

  if (live && phase.kind === 'ready' && metresBetween(phase.fix, live) > RELOAD_METRES) {
    setRead({ kind: 'ready', fix: live });
  }

  useEffect(() => {
    if (!online) {
      return undefined;
    }
    let cancelled = false;
    let reading = false;
    const readFix = async (ask: boolean) => {
      // The permission question itself sends the app to the background and back: one read at a time.
      if (reading) {
        return;
      }
      reading = true;
      const result = await readDeviceFix({ ask });
      reading = false;
      if (cancelled) {
        return;
      }
      setRead((shown) => {
        if (result.kind === 'ready') {
          return { kind: 'ready', fix: result.fix };
        }
        return result.kind === 'unavailable' && shown.kind === 'ready' ? shown : { kind: result.kind };
      });
    };
    void readFix(true);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void readFix(false);
      }
    });
    return () => {
      cancelled = true;
      subscription.remove();
    };
  }, [online, attempt]);

  useEffect(() => {
    if (!online || phase.kind !== 'ready') {
      return undefined;
    }
    let cancelled = false;
    const around = phase.fix;
    loadNearbyMosques(around).then((result) => {
      if (cancelled) {
        return;
      }
      if (!result.available) {
        // A failed reload keeps the list it had, unless the reader is somewhere else by now.
        setList((shown) => (shown.kind === 'ready' && metresBetween(shown.around, around) <= RELOAD_METRES ? shown : { kind: 'hidden' }));
      } else if (result.mosques.length === 0) {
        setList({ kind: 'empty' });
      } else {
        setList({ kind: 'ready', result, around });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [online, phase]);

  const onMap = online && phase.kind === 'ready';
  const nearest = list.kind === 'ready' ? list.result.mosques[0] : undefined;
  const headerSubtitle =
    list.kind === 'ready'
      ? t('mosques.map.count', { count: list.result.mosques.length, number: formatNumber(list.result.mosques.length, locale) })
      : t('menu.mosques.subtitle');
  const body = !online ? (
    <MosquesMapNotice kind="offline" />
  ) : phase.kind === 'denied' ? (
    <MosquesMapNotice kind="location" onOpenSettings={() => Linking.openSettings()} />
  ) : phase.kind === 'unavailable' ? (
    <MosquesMapNotice
      kind="unavailable"
      onRetry={() => {
        setRead({ kind: 'loading' });
        setAttempt((value) => value + 1);
      }}
    />
  ) : onMap && list.kind === 'empty' ? (
    <MosquesMapNotice kind="empty" />
  ) : onMap ? (
    <View style={{ flex: 1 }}>
      <MosquesMapCanvas
        bottomInset={nearest ? overlayHeight : insets.bottom}
        highlightedId={sheet?.mosque?.id ?? nearest?.id}
        mosques={list.kind === 'ready' ? list.result.mosques : []}
        onSelectMosque={(mosque) => setSheet({ mosque })}
        origin={live ?? phase.fix}
      />
      {list.kind === 'ready' && nearest ? (
        <View
          onLayout={(event) => setOverlayHeight(event.nativeEvent.layout.height)}
          pointerEvents="box-none"
          style={{ bottom: 0, end: 0, paddingBottom: insets.bottom, position: 'absolute', start: 0 }}
          testID="mosques-overlay"
        >
          <MosquesNearestCard
            attribution={list.result.attribution}
            count={list.result.mosques.length}
            mosque={nearest}
            onCountPress={() => setSheet({ mosque: null })}
            onPress={() => setSheet({ mosque: nearest })}
          />
        </View>
      ) : null}
      {sheet && list.kind === 'ready' ? (
        <MosquesMapSheet mosque={sheet.mosque} mosques={list.result.mosques} onClose={() => setSheet(null)} />
      ) : null}
    </View>
  ) : (
    <View style={{ alignItems: 'center', flex: 1, justifyContent: 'center' }} testID="mosques-loading">
      <UiText align="center" variant="body">
        {t('mosques.map.finding')}
      </UiText>
    </View>
  );

  return (
    <Screen sideInsets={false} testID="screen-mosques" topInset={false}>
      {body}
      <View
        pointerEvents="box-none"
        style={{
          end: insets.end + theme.space[4],
          position: 'absolute',
          start: insets.start + theme.space[4],
          top: insets.top + theme.space[2],
        }}
      >
        <MapHeader onBack={() => goBackOr(MENU_TAB)} subtitle={headerSubtitle} testID="mosques-header" title={t('mosques.map.title')} />
      </View>
    </Screen>
  );
}
