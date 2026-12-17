import { useEffect, useState } from 'react';
import { Image } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withSpring } from 'react-native-reanimated';
import { Marker } from 'react-native-maps';

import { spring } from '@/core/theme/motion';

import type { NearbyMosque } from '../data/nearby-mosques';

/** The surah-index arch (40×50), a step larger so it reads on the map. */
const MARKER_WIDTH = 48;
const MARKER_HEIGHT = 60;
const MOSQUE_MARKER = require('./mosque-marker.png') as number;

/**
 * One mosque on the map. The arch grows from its base when pressed, then settles. Reduce Motion skips the scale.
 * The picture's fill is already translucent; the gold edge and the mosque mark stay solid.
 */
export function MosqueMapPin({
  label,
  mosque,
  onPress,
  pinColor,
  testID,
}: {
  label: string;
  mosque: NearbyMosque;
  onPress: () => void;
  pinColor: string;
  testID: string;
}) {
  const reduceMotion = useReducedMotion();
  const scale = useSharedValue(1);
  // A press only bumps this count. The spring runs here, before the style hook reads `scale`,
  // which is the order the compiler allows. The first render (count 0) does not play.
  const [played, setPlayed] = useState(0);

  useEffect(() => {
    if (played === 0 || reduceMotion) {
      return;
    }
    scale.value = 1;
    scale.value = withSequence(withSpring(1.16, spring()), withSpring(1, spring()));
  }, [played, reduceMotion, scale]);

  const motion = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  const press = () => {
    setPlayed((count) => count + 1);
    onPress();
  };

  return (
    <Marker
      accessibilityLabel={label}
      anchor={{ x: 0.5, y: 0.9 }}
      coordinate={{ latitude: mosque.lat, longitude: mosque.lng }}
      onPress={press}
      pinColor={pinColor}
      testID={testID}
      tracksViewChanges
    >
      <Animated.View style={[{ height: MARKER_HEIGHT, overflow: 'visible', transformOrigin: 'center bottom', width: MARKER_WIDTH }, motion]}>
        <Image source={MOSQUE_MARKER} style={{ height: MARKER_HEIGHT, width: MARKER_WIDTH }} testID={`${testID}-mark`} />
      </Animated.View>
    </Marker>
  );
}
