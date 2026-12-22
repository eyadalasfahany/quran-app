import { useEffect, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { timing, useTheme } from '@/core/theme';
import { Rosette } from '@/shared/ui/Rosette';

import { type BadgeArt, type BadgeTier } from '../art/badge-images';
import { badgeTierColor } from '../art/tier-colors';
import { useBadgeImage } from '../hooks/useBadgeImage';

import { BadgeOutline } from './BadgeOutline';

export type BadgeMedalState = 'earned' | 'locked' | 'hidden';

/**
 * One badge's medal. Earned: the sculpture, transparent, standing on the card. Until it is on screen (or when it cannot
 * load), a flat rosette in the tier's ink takes its place at the same size, and the sculpture fades in over it. Locked
 * and hidden: the dashed outline. With `accessibilityLabel` it is one image for screen readers; without it, it is
 * hidden, because the row that holds it speaks for it.
 */
export function BadgeMedal({
  art,
  tier,
  state,
  size,
  accessibilityLabel,
  hiddenMark,
  testID,
}: {
  art: BadgeArt;
  tier: BadgeTier;
  state: BadgeMedalState;
  size: number;
  accessibilityLabel?: string;
  /** The text of a hidden badge (for example «؟»), from the locale files. */
  hiddenMark?: string;
  testID?: string;
}) {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const earned = state === 'earned';
  const image = useBadgeImage(art, tier, earned);
  const [loaded, setLoaded] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [fadeDone, setFadeDone] = useState(false);
  const imageOpacity = useSharedValue(image.fromCache ? 1 : 0);
  // The rosette is already drawn: it is flat, not a drawing-on.
  const drawn = useSharedValue(1);
  const shownUri = image.uri !== null && !image.failed && !loadFailed ? image.uri : null;
  // Instant from the cache or under Reduce Motion; otherwise the rosette goes when the fade ends.
  const instant = reduceMotion || image.fromCache;
  const rosetteRetired = (image.fromCache && shownUri !== null) || (loaded && instant) || fadeDone;
  const showRosette = earned && (shownUri === null || !rosetteRetired);

  useEffect(() => {
    if (loadFailed) {
      imageOpacity.value = 0;
      return;
    }
    if (!loaded) {
      return;
    }
    if (instant) {
      imageOpacity.value = 1;
      return;
    }
    imageOpacity.value = withTiming(1, timing('fast'), (finished) => {
      if (finished) {
        runOnJS(setFadeDone)(true);
      }
    });
  }, [imageOpacity, instant, loadFailed, loaded]);

  const imageStyle = useAnimatedStyle(() => ({ opacity: imageOpacity.value }));
  const rosetteStyle = useAnimatedStyle(() => ({ opacity: 1 - imageOpacity.value }));

  const labelled = accessibilityLabel !== undefined;
  const layer = (name: string) => (testID === undefined ? undefined : `${testID}-${name}`);

  return (
    <View
      accessibilityElementsHidden={!labelled}
      accessibilityLabel={accessibilityLabel}
      accessibilityRole={labelled ? 'image' : undefined}
      accessible={labelled}
      importantForAccessibility={labelled ? 'yes' : 'no-hide-descendants'}
      style={{ height: size, width: size }}
      testID={testID}
    >
      {earned ? (
        <>
          {showRosette ? (
            <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, rosetteStyle]} testID={layer('rosette')}>
              <Rosette
                color={badgeTierColor(theme.name, tier).ink}
                progress={drawn}
                size={size}
                testID={layer('rosette-art')}
              />
            </Animated.View>
          ) : null}
          {shownUri !== null ? (
            <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, imageStyle]} testID={layer('image')}>
              <Image
                onError={() => setLoadFailed(true)}
                onLoad={() => setLoaded(true)}
                resizeMode="contain"
                source={{ uri: shownUri }}
                style={{ height: size, width: size }}
                testID={layer('picture')}
              />
            </Animated.View>
          ) : null}
        </>
      ) : (
        <BadgeOutline hiddenMark={hiddenMark} size={size} state={state} testID={layer('outline')} />
      )}
    </View>
  );
}
