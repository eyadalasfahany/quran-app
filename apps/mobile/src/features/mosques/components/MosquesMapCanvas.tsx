import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import MapView, { Polyline } from 'react-native-maps';

import { useTheme } from '@/core/theme';

import type { NearbyMosque } from '../data/nearby-mosques';
import { qiblaLine, type MapPoint } from '../data/qibla-line';
import { MosqueMapPin } from './MosqueMapPin';

/** About 4 km of map around the reader. 1 degree of latitude is about 111 km. */
const LATITUDE_DELTA = 0.036;

/**
 * The platform map (ADR 0122). iOS keeps Apple Maps by leaving the provider unset. Android uses Google Maps.
 * The line runs from the reader to the Kaaba. Each mosque is the mosque mark, not a map pin.
 */
export function MosquesMapCanvas({
  origin,
  live = false,
  mosques = [],
  onSelectMosque,
  style,
  testID = 'mosques-map',
}: {
  origin: MapPoint;
  /** The platform's live position dot. It keeps the phone's location running, so only a map in view may turn it on. */
  live?: boolean;
  mosques?: NearbyMosque[];
  onSelectMosque?: (mosque: NearbyMosque) => void;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const line = useMemo(() => qiblaLine(origin), [origin]);

  return (
    <MapView
      accessibilityLabel={t('mosques.map.label')}
      initialRegion={{
        latitude: origin.lat,
        latitudeDelta: LATITUDE_DELTA,
        longitude: origin.lng,
        longitudeDelta: LATITUDE_DELTA,
      }}
      mapType="hybrid"
      showsUserLocation={live}
      style={style ?? styles.map}
      testID={testID}
    >
      <Polyline
        coordinates={line.map((point) => ({ latitude: point.lat, longitude: point.lng }))}
        strokeColor={theme.colors.brand}
        strokeWidth={3}
        testID={`${testID}-qibla`}
      />
      {mosques.map((mosque) => (
        <MosqueMapPin
          key={mosque.id}
          label={mosque.name ?? t('mosques.map.unnamed')}
          mosque={mosque}
          onPress={() => onSelectMosque?.(mosque)}
          pinColor={theme.colors.brand}
          testID={`${testID}-pin-${mosque.id}`}
        />
      ))}
    </MapView>
  );
}

const styles = StyleSheet.create({
  map: { flex: 1 },
});
