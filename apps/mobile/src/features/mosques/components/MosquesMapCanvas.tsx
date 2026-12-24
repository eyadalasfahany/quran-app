import { useEffect, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import MapView, { Polyline } from 'react-native-maps';

import { useTheme } from '@/core/theme';

import { isMapsKeyMissing } from '../data/maps-key';
import type { NearbyMosque } from '../data/nearby-mosques';
import { metresBetween, qiblaLine, type MapPoint } from '../data/qibla-line';
import { MosqueMapPin } from './MosqueMapPin';
import { ReaderMapMarker } from './ReaderMapMarker';

/** About 4 km of map around the reader. 1 degree of latitude is about 111 km. */
const LATITUDE_DELTA = 0.036;
/** A smaller move leaves the map where the reader dragged it. */
const RECENTRE_METRES = 1000;

function regionAround(point: MapPoint) {
  return { latitude: point.lat, latitudeDelta: LATITUDE_DELTA, longitude: point.lng, longitudeDelta: LATITUDE_DELTA };
}

/**
 * The platform map (ADR 0122). iOS keeps Apple Maps by leaving the provider unset. Android uses Google Maps.
 * It never reads the phone's position: the caller passes where the reader is. The line runs from there to the Kaaba.
 */
export function MosquesMapCanvas({
  bottomInset = 0,
  origin,
  highlightedId,
  mosques = [],
  onSelectMosque,
  style,
  testID = 'mosques-map',
}: {
  /** Height covered by a card at the bottom. The map's logo and legal link stay above it, as Apple and Google require. */
  bottomInset?: number;
  /** Where the reader is. */
  origin: MapPoint;
  highlightedId?: string;
  mosques?: NearbyMosque[];
  onSelectMosque?: (mosque: NearbyMosque) => void;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const line = useMemo(() => qiblaLine(origin), [origin]);
  const map = useRef<MapView>(null);
  const centre = useRef(origin);

  useEffect(() => {
    if (metresBetween(centre.current, origin) > RECENTRE_METRES) {
      centre.current = origin;
      map.current?.animateToRegion(regionAround(origin));
    }
  }, [origin]);

  if (isMapsKeyMissing()) {
    return <View style={[style ?? styles.map, { backgroundColor: theme.colors.brandSurface }]} testID={`${testID}-no-key`} />;
  }

  return (
    <MapView
      accessibilityLabel={t('mosques.map.label')}
      initialRegion={regionAround(origin)}
      mapPadding={{ bottom: bottomInset, left: 0, right: 0, top: 0 }}
      mapType="hybrid"
      ref={map}
      style={style ?? styles.map}
      testID={testID}
      toolbarEnabled={false}
    >
      <Polyline
        coordinates={line.map((point) => ({ latitude: point.lat, longitude: point.lng }))}
        strokeColor={theme.colors.playerAccent}
        strokeWidth={3}
        testID={`${testID}-qibla`}
      />
      <ReaderMapMarker point={origin} testID={`${testID}-reader`} />
      {mosques.map((mosque) => (
        <MosqueMapPin
          highlighted={mosque.id === highlightedId}
          key={mosque.id}
          label={mosque.name ?? t('mosques.map.unnamed')}
          mosque={mosque}
          onPress={() => onSelectMosque?.(mosque)}
          testID={`${testID}-pin-${mosque.id}`}
        />
      ))}
    </MapView>
  );
}

const styles = StyleSheet.create({
  map: { flex: 1 },
});
