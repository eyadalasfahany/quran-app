import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View, type LayoutChangeEvent } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { prayerClock } from '@/core/i18n/clock';
import { useLocale } from '@/core/i18n';
import { pulseTiming, timing, useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui';

import { mosqueDoor, mosqueLit, mosque, moonHero, skyAsr, skyNight } from '../art/home-v2-art';
import { HERO_SKY_BREATH_MIN } from '../hooks/home-hero-motion';
import { useHomeSky } from '../hooks/useHomeSky';

import { HomeArt } from './HomeArt';
import { sunArcPoint } from './sun-path';

const PATH_HEIGHT = 138;
const SKY_HEIGHT = 176;
const SKY_TOP = -38;
const MOSQUE_WIDTH = 152;
const MOSQUE_HEIGHT = 76.5;
const MOSQUE_TOP = 36.5;
const DOOR_SIZE = { height: 18, width: 52 };
const DOT_SIZE = 12;
const SUN_GLOW_SIZE = 28;
const MOON_SIZE = 30;
const MOON_GLOW_SIZE = 40;
const LABEL_TOP = 118;
const GLOW_PULSE_MAX = 1.14;

/**
 * The hero's sun path (frame «HomeV2»): a 138 pt sky with the mosque, and the arc from sunrise to Maghrib by day, or from
 * Maghrib to Fajr by night. The sun's dot (the moon at night) sits on the arc at the time's fraction. It is decorative:
 * the timeline below it carries the times.
 */
export function HomeSunPath({ testID = 'home-sun-path' }: { testID?: string }) {
  const theme = useTheme();
  const { colors } = theme;
  const { t } = useTranslation();
  const locale = useLocale();
  const { sun, times } = useHomeSky();
  const reduceMotion = useReducedMotion();
  const glowScale = useSharedValue(1);
  const skyOpacity = useSharedValue(1);
  const [width, setWidth] = useState(0);
  const night = sun?.phase === 'night';
  const onLayout = (event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width);
  // The labels and the dot need the arc's ends, which are today's sunrise and Maghrib (or Maghrib and Fajr at night).
  const from = times ? (night ? times.maghrib : times.sunrise) : null;
  const to = times ? (night ? times.fajr : times.maghrib) : null;
  const point = sun && width > 0 ? sunArcPoint(sun.fraction, width) : null;

  useEffect(() => {
    if (reduceMotion) {
      glowScale.value = 1;
      skyOpacity.value = 1;
      return;
    }
    glowScale.value = withRepeat(withTiming(GLOW_PULSE_MAX, pulseTiming()), -1, true);
    skyOpacity.value = withRepeat(withTiming(HERO_SKY_BREATH_MIN, timing('slow')), -1, true);
  }, [glowScale, reduceMotion, skyOpacity]);

  const glowAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: glowScale.value }],
  }));

  const skyAnimatedStyle = useAnimatedStyle(() => ({
    opacity: skyOpacity.value,
  }));

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      onLayout={onLayout}
      pointerEvents="none"
      style={{ height: PATH_HEIGHT, width: '100%' }}
      testID={testID}
    >
      <Animated.View
        style={[{ position: 'absolute', start: 0, end: 0, top: SKY_TOP }, skyAnimatedStyle]}
        testID={`${testID}-sky-wrap`}
      >
        <HomeArt height={SKY_HEIGHT} preserveAspectRatio="xMidYMid slice" testID={`${testID}-sky`} width="100%" xml={night ? skyNight : skyAsr} />
      </Animated.View>
      <View style={{ alignItems: 'center', left: 0, position: 'absolute', right: 0, top: MOSQUE_TOP }}>
        <HomeArt height={MOSQUE_HEIGHT} width={MOSQUE_WIDTH} xml={night ? mosqueLit : mosque} />
        {night ? null : (
          <HomeArt
            height={DOOR_SIZE.height}
            style={{ position: 'absolute', bottom: 0 }}
            width={DOOR_SIZE.width}
            xml={mosqueDoor}
          />
        )}
      </View>
      {point && sun ? (
        night ? (
          <Animated.View
            style={[
              glowAnimatedStyle,
              {
                alignItems: 'center',
                height: MOON_GLOW_SIZE,
                justifyContent: 'center',
                position: 'absolute',
                start: point.x - MOON_GLOW_SIZE / 2,
                top: point.y - MOON_GLOW_SIZE / 2,
                width: MOON_GLOW_SIZE,
              },
            ]}
          >
            <View
              style={{
                backgroundColor: colors.heroAccent,
                borderRadius: MOON_GLOW_SIZE / 2,
                height: MOON_GLOW_SIZE,
                opacity: theme.opacity.ornament,
                position: 'absolute',
                width: MOON_GLOW_SIZE,
              }}
            />
            <HomeArt height={MOON_SIZE} testID={`${testID}-moon`} width={MOON_SIZE} xml={moonHero} />
          </Animated.View>
        ) : (
          <Animated.View
            style={[
              glowAnimatedStyle,
              {
                alignItems: 'center',
                height: SUN_GLOW_SIZE,
                justifyContent: 'center',
                position: 'absolute',
                start: point.x - SUN_GLOW_SIZE / 2,
                top: point.y - SUN_GLOW_SIZE / 2,
                width: SUN_GLOW_SIZE,
              },
            ]}
          >
            <View
              style={{
                backgroundColor: colors.heroAccent,
                borderRadius: SUN_GLOW_SIZE / 2,
                height: SUN_GLOW_SIZE,
                opacity: theme.opacity.ornament,
                position: 'absolute',
                width: SUN_GLOW_SIZE,
              }}
            />
            <View
              style={{
                backgroundColor: colors.heroAccent,
                borderRadius: DOT_SIZE / 2,
                height: DOT_SIZE,
                width: DOT_SIZE,
              }}
              testID={`${testID}-sun`}
            />
          </Animated.View>
        )
      ) : null}
      {from && to ? (
        <>
          <UiText style={{ color: colors.heroInk, opacity: 0.7, position: 'absolute', start: 20, top: LABEL_TOP }} variant="caption">
            {`${t(night ? 'home.salah.maghrib' : 'home.salah.sunrise')} ${prayerClock(from, locale)}`}
          </UiText>
          <UiText style={{ color: colors.heroInk, opacity: 0.7, end: 20, position: 'absolute', top: LABEL_TOP }} variant="caption">
            {`${t(night ? 'home.salah.fajr' : 'home.salah.maghrib')} ${prayerClock(to, locale)}`}
          </UiText>
        </>
      ) : null}
    </View>
  );
}