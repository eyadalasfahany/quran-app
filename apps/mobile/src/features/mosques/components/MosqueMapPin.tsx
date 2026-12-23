import type { NearbyMosque } from '../data/nearby-mosques';
import { PictureMarker } from './PictureMarker';

// Drawn by scripts/generate-map-markers.mjs.
const PLAIN = { size: 52, source: require('../assets/marker-mosque.png') as number };
const HIGHLIGHTED = { size: 68, source: require('../assets/marker-mosque-highlighted.png') as number };

/**
 * One mosque on the map: the mosque shape itself, with no frame, centred on the building. Green with a white edge, so it
 * stands out on the satellite picture in every theme. The highlighted one is larger and gold.
 */
export function MosqueMapPin({
  highlighted = false,
  label,
  mosque,
  onPress,
  testID,
}: {
  highlighted?: boolean;
  label: string;
  mosque: NearbyMosque;
  onPress: () => void;
  testID: string;
}) {
  return (
    <PictureMarker
      accessibilityLabel={label}
      coordinate={{ latitude: mosque.lat, longitude: mosque.lng }}
      onPress={onPress}
      testID={testID}
      zIndex={highlighted ? 2 : 1}
      {...(highlighted ? HIGHLIGHTED : PLAIN)}
    />
  );
}
