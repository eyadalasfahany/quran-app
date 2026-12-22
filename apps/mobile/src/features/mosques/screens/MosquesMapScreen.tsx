import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState, Linking, View } from 'react-native';

import { formatNumber, useLocale } from '@/core/i18n';
import { useScreenInsets } from '@/core/layout/useScreenInsets';
import { useOnline } from '@/core/network/useOnline';
import { goBackOr, MENU_TAB } from '@/core/navigation/go-back';
import { useTheme } from '@/core/theme';
import { useScreenActive } from '@/features/salah/hooks/useScreenActive';
import { MapHeader } from '@/features/seerah/components/MapHeader';
import { Screen, UiText } from '@/shared/ui';

import { MosquesMapCanvas } from '../components/MosquesMapCanvas';
import { MosquesMapNotice } from '../components/MosquesMapNotice';
import { MosquesMapSheet } from '../components/MosquesMapSheet';
import { MosquesNearestCard } from '../components/MosquesNearestCard';
import { readDeviceFix, type DeviceFix } from '../data/device-fix';
import { loadNearbyMosques, type NearbyMosque, type NearbyMosques } from '../data/nearby-mosques';

type Phase = { kind: 'loading' } | { kind: 'denied' } | { kind: 'unavailable' } | { kind: 'ready'; fix: DeviceFix };

type ListPhase = { kind: 'hidden' } | { kind: 'empty' } | { kind: 'ready'; result: NearbyMosques };

/**
 * Nearby mosques (ADR 0122, frame MosquesMap). This slice is the map picture only: the reader's position and the
 * qibla line. Mosque pins wait until the list is served by our API.
 */
export function MosquesMapScreen() {
  const { t } = useTranslation();
  const locale = useLocale();
  const theme = useTheme();
  const insets = useScreenInsets();
  const online = useOnline();
  const screenActive = useScreenActive();
  const [attempt, setAttempt] = useState(0);
  const [phase, setPhase] = useState<Phase>({ kind: 'loading' });
  const [list, setList] = useState<ListPhase>({ kind: 'hidden' });
  const [sheet, setSheet] = useState<{ mosque: NearbyMosque | null } | null>(null);

  useEffect(() => {
    if (!online) {
      return undefined;
    }
    let cancelled = false;
    const load = () => {
      setPhase({ kind: 'loading' });
      readDeviceFix().then((result) => {
        if (!cancelled) {
          setPhase(result.kind === 'ready' ? { kind: 'ready', fix: result.fix } : { kind: result.kind });
        }
      });
    };
    load();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        load();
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
    loadNearbyMosques(phase.fix).then((result) => {
      if (cancelled) {
        return;
      }
      if (!result.available) {
        setList({ kind: 'hidden' });
      } else if (result.mosques.length === 0) {
        setList({ kind: 'empty' });
      } else {
        setList({ kind: 'ready', result });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [online, phase]);

  const onMap = online && phase.kind === 'ready';
  const headerSubtitle =
    list.kind === 'ready'
      ? t('mosques.map.count', { count: formatNumber(list.result.mosques.length, locale) })
      : t('menu.mosques.subtitle');
  const body = !online ? (
    <MosquesMapNotice kind="offline" />
  ) : phase.kind === 'denied' ? (
    <MosquesMapNotice kind="location" onOpenSettings={() => Linking.openSettings()} />
  ) : phase.kind === 'unavailable' ? (
    <MosquesMapNotice kind="unavailable" onRetry={() => setAttempt((value) => value + 1)} />
  ) : onMap && list.kind === 'empty' ? (
    <MosquesMapNotice kind="empty" />
  ) : onMap ? (
    <View style={{ flex: 1 }}>
      <MosquesMapCanvas
        live={screenActive}
        mosques={list.kind === 'ready' ? list.result.mosques : []}
        onSelectMosque={(mosque) => setSheet({ mosque })}
        origin={phase.fix}
      />
      {list.kind === 'ready' && list.result.mosques[0] ? (
        <View style={{ bottom: insets.bottom, end: 0, position: 'absolute', start: 0 }}>
          <MosquesNearestCard
            count={list.result.mosques.length}
            mosque={list.result.mosques[0]}
            onCountPress={() => setSheet({ mosque: null })}
            onPress={() => {
              const nearest = list.kind === 'ready' ? list.result.mosques[0] : undefined;
              if (nearest) {
                setSheet({ mosque: nearest });
              }
            }}
          />
          {list.result.attribution !== '' ? (
            <UiText style={{ color: theme.colors.playerInk, marginBottom: theme.space[2], marginHorizontal: theme.space[4] }} variant="caption">
              {list.result.attribution}
            </UiText>
          ) : null}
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
