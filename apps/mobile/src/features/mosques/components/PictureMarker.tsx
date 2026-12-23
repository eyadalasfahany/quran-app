import { Image, Platform, type ImageRequireSource } from 'react-native';
import { Marker, type MapMarkerProps } from 'react-native-maps';

/**
 * A map marker that is only a picture, centred on its point. Android draws a marker once, as a snapshot: a picture
 * inside it that loads later stays blank, so there the picture goes to `image`, which the map waits for. Apple Maps
 * draws the live view, at its exact size.
 */
export function PictureMarker({ size, source, testID, ...marker }: Omit<MapMarkerProps, 'anchor' | 'children' | 'image'> & { size: number; source: ImageRequireSource }) {
  const native = Platform.OS === 'android';

  return (
    <Marker {...marker} anchor={{ x: 0.5, y: 0.5 }} image={native ? source : undefined} testID={testID}>
      {native ? null : <Image source={source} style={{ height: size, width: size }} testID={`${testID}-picture`} />}
    </Marker>
  );
}
