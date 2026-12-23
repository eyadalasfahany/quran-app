import { useTranslation } from 'react-i18next';

import type { MapPoint } from '../data/qibla-line';
import { PictureMarker } from './PictureMarker';

// Drawn by scripts/generate-map-markers.mjs.
const PICTURE = require('../assets/marker-reader.png') as number;

/**
 * Where the reader is (frame MosquesMap): a green dot with a light edge and a soft halo.
 * It is drawn over the mosques, so a near one never hides it, and it lets their taps through.
 */
export function ReaderMapMarker({ point, testID }: { point: MapPoint; testID: string }) {
  const { t } = useTranslation();

  return (
    <PictureMarker
      accessibilityLabel={t('mosques.map.you')}
      coordinate={{ latitude: point.lat, longitude: point.lng }}
      pointerEvents="none"
      size={44}
      source={PICTURE}
      tappable={false}
      testID={testID}
      zIndex={3}
    />
  );
}
