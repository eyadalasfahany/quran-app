import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  type SharedValue,
  useAnimatedStyle,
  useReducedMotion,
} from 'react-native-reanimated';

import { prayerClock } from '@/core/i18n/clock';
import { useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui';

import { arcDot, arcDotEnd, mosque, mosqueDoor, mosqueLit, moonHero, skyAsrBare, skyNight } from '../art/home-v2-art';
import { HERO_LAYER_SKY_TRANSLATE_MAX, HERO_SCROLL_PARALLAX_MAX } from '../hooks/home-hero-motion';
import { useHomeSky } from '../hooks/useHomeSky';
import { useHomeSunIdle } from '../hooks/useHomeSunIdle';

import { HomeArt } from './HomeArt';
import { HomeSunOrb } from './HomeSunOrb';
import { arcFractionOf, SUN_ARC, sunArcPoint, sunSkyLeft } from './sun-path';

const PATH_HEIGHT = 138;
const MOSQUE_WIDTH = 152;
const MOSQUE_HEIGHT = 76.5;
const MOSQUE_TOP = 36.5;
const DOOR_SIZE = { height: 18, width: 52 };
const ARC_DOT_SIZE = 8;
const MOON_SIZE = 30;
const MOON_OUTER_SIZE = 52;
const MOON_MID_SIZE = 36;
const SUN_ORB_SIZE = 52;
const LABEL_TOP = 118;
const MARK_SIZE = 14;
const MARK_LABEL_WIDTH = 64;
const NOW_PILL_WIDTH = 88;
const NOW_PILL_HEIGHT = 24;
/** Room kept for an arc-end label («المغرب ٤:٥٦ م»); the now pill hides the label it would sit on. */
const END_LABEL_WIDTH = 120;
const END_LABEL_INSET = 20;
const PRAYER_KEYS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const;

/**
 * The hero's sun path (frame «HomeV2»): a 138 pt box with a static mosque, and the arc from sunrise to Maghrib by day,
 * or Maghrib to Fajr by night. Sky art is the frame's 310 pt piece, centred; sun and end dots share that layer and the
 * same SVG math so they sit on the stroke. Mosque does not animate.
 */
export function HomeSunPath({
  scrollY,
  testID = 'home-sun-path',
}: {
  scrollY?: SharedValue<number>;
  testID?: string;
}) {
  const theme = useTheme();
  const { colors } = theme;
  const { t } = useTranslation();
  const locale = useLocale();
  const { now, sun, times } = useHomeSky();
  const reduceMotion = useReducedMotion();
  const { coreStyle, midGlowStyle, outerBloomStyle } = useHomeSunIdle();
  const [width, setWidth] = useState(0);
  const night = sun?.phase === 'night';
  const onLayout = (event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width);
  const from = times ? (night ? times.maghrib : times.sunrise) : null;
  const to = times ? (night ? times.fajr : times.maghrib) : null;
  const point = sun && width > 0 ? sunArcPoint(sun.fraction, width) : null;
  const nowPillStart = point ? Math.min(Math.max(point.x - NOW_PILL_WIDTH / 2, 0), width - NOW_PILL_WIDTH) : null;
  const nowPillTop = point ? point.y + (night ? MOON_OUTER_SIZE : SUN_ORB_SIZE) / 2 + 2 : 0;
  const pillReachesLabels = nowPillStart !== null && nowPillTop + NOW_PILL_HEIGHT > LABEL_TOP;
  const hideFromLabel = pillReachesLabels && nowPillStart < END_LABEL_INSET + END_LABEL_WIDTH;
  const hideToLabel = pillReachesLabels && nowPillStart + NOW_PILL_WIDTH > width - END_LABEL_INSET - END_LABEL_WIDTH;
  const endStart = width > 0 ? sunArcPoint(0, width) : null;
  const endFinish = width > 0 ? sunArcPoint(1, width) : null;
  const noonMark = width > 0 && !night ? sunArcPoint(0.5, width) : null;
  const skyLeft = width > 0 ? sunSkyLeft(width) : 0;
  // The next prayer, when it falls on the arc shown (Dhuhr or Asr by day, Isha by night): a ring and its name, as the
  // frame does. Maghrib and Fajr are the arc's ends and already labelled below.
  const nextKey = times ? PRAYER_KEYS.find((key) => times[key].getTime() > now.getTime()) : undefined;
  const nextFraction =
    times && from && to && nextKey && nextKey !== 'maghrib' && nextKey !== 'fajr' ? arcFractionOf(times[nextKey], from, to) : null;
  const nextMark = width > 0 && nextFraction !== null && nextKey ? { key: nextKey, ...sunArcPoint(nextFraction, width) } : null;

  // Sky + arc markers + orb share one transform so points never leave the painted stroke.
  const skyArcStyle = useAnimatedStyle(() => {
    if (reduceMotion || scrollY === undefined) {
      return { transform: [{ translateY: 0 }] };
    }
    return {
      transform: [
        {
          translateY: interpolate(
            scrollY.value,
            [0, HERO_SCROLL_PARALLAX_MAX],
            [0, HERO_LAYER_SKY_TRANSLATE_MAX],
            Extrapolation.CLAMP,
          ),
        },
      ],
    };
  }, [reduceMotion, scrollY]);

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      onLayout={onLayout}
      pointerEvents="none"
      style={{ height: PATH_HEIGHT, width: '100%' }}
      testID={testID}
    >
      <Animated.View style={[{ bottom: 0, left: 0, position: 'absolute', right: 0, top: 0 }, skyArcStyle]} testID={`${testID}-sky-wrap`}>
        {width > 0 ? (
          <HomeArt
            height={SUN_ARC.artHeight}
            preserveAspectRatio="xMidYMid meet"
            style={{ left: skyLeft, position: 'absolute', top: SUN_ARC.artTop }}
            testID={`${testID}-sky`}
            width={SUN_ARC.artWidth}
            xml={night ? skyNight : skyAsrBare}
          />
        ) : null}
        {endStart ? (
          <HomeArt
            height={ARC_DOT_SIZE}
            style={{ position: 'absolute', start: endStart.x - ARC_DOT_SIZE / 2, top: endStart.y - ARC_DOT_SIZE / 2 }}
            testID={`${testID}-dot-start`}
            width={ARC_DOT_SIZE}
            xml={arcDotEnd}
          />
        ) : null}
        {endFinish ? (
          <HomeArt
            height={ARC_DOT_SIZE}
            style={{ position: 'absolute', start: endFinish.x - ARC_DOT_SIZE / 2, top: endFinish.y - ARC_DOT_SIZE / 2 }}
            testID={`${testID}-dot-end`}
            width={ARC_DOT_SIZE}
            xml={arcDotEnd}
          />
        ) : null}
        {noonMark ? (
          <HomeArt
            height={ARC_DOT_SIZE}
            style={{ position: 'absolute', start: noonMark.x - ARC_DOT_SIZE / 2, top: noonMark.y - ARC_DOT_SIZE / 2 }}
            testID={`${testID}-noon-dot`}
            width={ARC_DOT_SIZE}
            xml={arcDot}
          />
        ) : null}
        {noonMark ? (
          <UiText
            style={{
              color: colors.heroInk,
              opacity: 0.75,
              position: 'absolute',
              start: noonMark.x - MARK_LABEL_WIDTH / 2,
              textAlign: 'center',
              top: noonMark.y - 26,
              width: MARK_LABEL_WIDTH,
            }}
            testID={`${testID}-noon-label`}
            variant="caption"
          >
            {t('home.salah.dhuhr')}
          </UiText>
        ) : null}
        {nextMark && nextMark.key !== 'dhuhr' ? (
          <>
            <View
              style={{
                backgroundColor: colors.heroDayTop,
                borderColor: colors.heroInk,
                borderRadius: MARK_SIZE / 2,
                borderWidth: 3,
                height: MARK_SIZE,
                position: 'absolute',
                start: nextMark.x - MARK_SIZE / 2,
                top: nextMark.y - MARK_SIZE / 2,
                width: MARK_SIZE,
              }}
              testID={`${testID}-next-mark`}
            />
            <UiText
              style={{
                color: colors.heroAccent,
                position: 'absolute',
                start: nextMark.x - MARK_LABEL_WIDTH / 2,
                textAlign: 'center',
                top: nextMark.y - MARK_SIZE / 2 - 22,
                width: MARK_LABEL_WIDTH,
              }}
              testID={`${testID}-next-label`}
              variant="caption"
              weight={600}
            >
              {t(`home.salah.${nextMark.key}`)}
            </UiText>
          </>
        ) : null}
        {point && sun && nowPillStart !== null ? (
          <View
            style={{
              position: 'absolute',
              start: point.x - (night ? MOON_OUTER_SIZE : SUN_ORB_SIZE) / 2,
              top: point.y - (night ? MOON_OUTER_SIZE : SUN_ORB_SIZE) / 2,
            }}
          >
            {night ? (
              <View
                style={{
                  alignItems: 'center',
                  height: MOON_OUTER_SIZE,
                  justifyContent: 'center',
                  width: MOON_OUTER_SIZE,
                }}
              >
                <View
                  style={{
                    backgroundColor: colors.heroInk,
                    borderRadius: MOON_OUTER_SIZE / 2,
                    height: MOON_OUTER_SIZE,
                    opacity: theme.opacity.ornament,
                    position: 'absolute',
                    width: MOON_OUTER_SIZE,
                  }}
                />
                <View
                  style={{
                    backgroundColor: colors.heroAccent,
                    borderRadius: MOON_MID_SIZE / 2,
                    height: MOON_MID_SIZE,
                    opacity: theme.opacity.focusAside,
                    position: 'absolute',
                    width: MOON_MID_SIZE,
                  }}
                />
                <HomeArt height={MOON_SIZE} testID={`${testID}-moon`} width={MOON_SIZE} xml={moonHero} />
              </View>
            ) : (
              <HomeSunOrb
                coreStyle={coreStyle}
                midGlowStyle={midGlowStyle}
                outerBloomStyle={outerBloomStyle}
                testID={`${testID}-orb`}
              />
            )}
          </View>
        ) : null}
        {point && sun ? (
          <View
            style={{
              alignItems: 'center',
              backgroundColor: colors.heroInk + '26',
              borderColor: colors.heroInk + '59',
              borderRadius: 999,
              borderWidth: 1,
              paddingVertical: 3,
              position: 'absolute',
              start: nowPillStart,
              top: nowPillTop,
              width: NOW_PILL_WIDTH,
              zIndex: 2,
            }}
            testID={`${testID}-now`}
          >
            <UiText style={{ color: colors.heroInk }} variant="caption" weight={600}>
              {t('home.sunNow', { time: prayerClock(now, locale) })}
            </UiText>
          </View>
        ) : null}
      </Animated.View>
      <View style={{ alignItems: 'center', left: 0, position: 'absolute', right: 0, top: MOSQUE_TOP }} testID={`${testID}-mosque`}>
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
      {from && to ? (
        <>
          {hideFromLabel ? null : (
          <UiText style={{ color: colors.heroInk, opacity: 0.7, position: 'absolute', start: 20, top: LABEL_TOP }} variant="caption">
            {`${t(night ? 'home.salah.maghrib' : 'home.salah.sunrise')} ${prayerClock(from, locale)}`}
          </UiText>
          )}
          {hideToLabel ? null : (
          <UiText style={{ color: colors.heroInk, opacity: 0.7, end: 20, position: 'absolute', top: LABEL_TOP }} variant="caption">
            {`${t(night ? 'home.salah.fajr' : 'home.salah.maghrib')} ${prayerClock(to, locale)}`}
          </UiText>
          )}
        </>
      ) : null}
    </View>
  );
}
