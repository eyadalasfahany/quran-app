import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { I18nManager, View, type LayoutChangeEvent } from 'react-native';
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
import { noonOf, prayerNameKey } from '@/features/salah/data/prayer-name';
import { UiText } from '@/shared/ui';

import { arcDot, arcDotEnd, mosque, mosqueDoor, mosqueLit, skyAsrBare, skyNight } from '../art/home-v2-art';
import { HERO_LAYER_SKY_TRANSLATE_MAX, HERO_SCROLL_PARALLAX_MAX } from '../hooks/home-hero-motion';
import { useHomeSky } from '../hooks/useHomeSky';
import { useHomeSunIdle } from '../hooks/useHomeSunIdle';

import { HomeArt } from '@/shared/ui/HomeArt';
import { HomeMoonOrb, MOON_ORB_BOX } from './HomeMoonOrb';
import { HomeSunOrb, SUN_ORB_BOX } from './HomeSunOrb';
import { arcFractionOf, daySkyXml, NIGHT_ART, nightSkyXml, SUN_ARC, sunArcPoint, sunSkyLeft } from './sun-path';

const PATH_HEIGHT = 138;
/** The arc's baseline (the line through its end dots), in path points. */
const ARC_BASELINE_Y = SUN_ARC.artTop + (SUN_ARC.baseSvgY * SUN_ARC.artHeight) / SUN_ARC.viewBoxHeight;
/**
 * Each mosque at its own viewBox size, with `baseY` the SVG Y of its building base. The lit art is wider and has a glow
 * below the base, so its base is at 70 of 76, not at the bottom. The base sits on the arc's baseline.
 */
const MOSQUE_ART = {
  day: { baseY: 76.5, height: 76.5, width: 152 },
  night: { baseY: 70, height: 76, width: 176 },
} as const;
const DOOR_SIZE = { height: 18, width: 52 };
const ARC_DOT_SIZE = 8;
const SUN_ORB_SIZE = SUN_ORB_BOX;
/** Below the arc-end dots (bottom at 116), so the dot never sits on the label text; 120 + 16 line fits the 138 box. */
const LABEL_TOP = 120;
const MARK_SIZE = 12;
const MARK_LABEL_WIDTH = 64;
/** First-render guess; the pill then takes its measured width so a long time is never clipped. */
const NOW_PILL_WIDTH = 88;
const NOW_PILL_HEIGHT = 22;
const PRAYER_KEYS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const;

type Box = { bottom: number; left: number; right: number; top: number };

function boxesOverlap(a: Box, b: Box): boolean {
  return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
}

/** The next-prayer ring and the name above it, centred at `x`, `y` (the label is the wider part). */
function markBox(x: number, y: number): Box {
  return { bottom: y + MARK_SIZE / 2, left: x - MARK_LABEL_WIDTH / 2, right: x + MARK_LABEL_WIDTH / 2, top: y - MARK_SIZE / 2 - 22 };
}

/**
 * The hero's sun path (frame «HomeV2»): a 138 pt box with a static mosque, and the arc from sunrise to Maghrib by day,
 * or Maghrib to Fajr by night. Sky art is the frame's 310 pt piece, centred; sun and end dots share that layer and the
 * same SVG math so they sit on the stroke. The mosque stands on the arc's baseline and scrolls with it; it has no other motion.
 */
export function HomeSunPath({
  scrollY,
  testID = 'home-sun-path',
}: {
  scrollY?: SharedValue<number>;
  testID?: string;
}) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const locale = useLocale();
  const { now, sun, times } = useHomeSky();
  const reduceMotion = useReducedMotion();
  const { coreStyle, midGlowStyle, outerBloomStyle } = useHomeSunIdle();
  const [width, setWidth] = useState(0);
  const [pillWidth, setPillWidth] = useState(NOW_PILL_WIDTH);
  const night = sun?.phase === 'night';
  const mosqueArt = night ? MOSQUE_ART.night : MOSQUE_ART.day;
  const onLayout = (event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width);
  const from = times ? (night ? times.maghrib : times.sunrise) : null;
  const to = times ? (night ? times.fajr : times.maghrib) : null;
  const point = sun && width > 0 ? sunArcPoint(sun.fraction, width) : null;
  // «الآن» sits centred under the orb (frame «HomeV2»). Near the arc's ends that would cover the end labels, so there it
  // sits centred above the orb, in open sky; beside the orb it would cover the mosque.
  const orbHalf = (night ? MOON_ORB_BOX : SUN_ORB_SIZE) / 2;
  const pillBelowTop = point ? point.y + orbHalf + 3 : 0;
  const pillFitsBelow = pillBelowTop + NOW_PILL_HEIGHT <= LABEL_TOP - 2;
  const nowPillStart = point ? Math.min(Math.max(point.x - pillWidth / 2, 0), width - pillWidth) : null;
  const nowPillTop = !point ? 0 : pillFitsBelow ? pillBelowTop : point.y - orbHalf - 3 - NOW_PILL_HEIGHT;
  const endStart = width > 0 ? sunArcPoint(0, width) : null;
  const endFinish = width > 0 ? sunArcPoint(1, width) : null;
  const noonMark = width > 0 && !night ? sunArcPoint(0.5, width) : null;
  const skyLeft = width > 0 ? sunSkyLeft(width) : 0;
  // The next prayer, when it falls on the arc shown (Dhuhr or Asr by day, Isha by night): a ring and its name, as the
  // frame does. Maghrib and Fajr are the arc's ends and already labelled below.
  const nextKey = times ? PRAYER_KEYS.find((key) => times[key].getTime() > now.getTime()) : undefined;
  const nextFraction =
    times && from && to && nextKey && nextKey !== 'maghrib' && nextKey !== 'fajr' ? arcFractionOf(times[nextKey], from, to) : null;
  // The next prayer's mark is left out while the orb or «الآن» would cover it (minutes before it), not drawn under them.
  const covers: Box[] =
    point && nowPillStart !== null
      ? [
          { bottom: point.y + orbHalf, left: point.x - orbHalf, right: point.x + orbHalf, top: point.y - orbHalf },
          { bottom: nowPillTop + NOW_PILL_HEIGHT, left: nowPillStart, right: nowPillStart + pillWidth, top: nowPillTop },
        ]
      : [];
  const nextPoint = width > 0 && nextFraction !== null && nextKey ? { key: nextKey, ...sunArcPoint(nextFraction, width) } : null;
  const nextBox = nextPoint ? markBox(nextPoint.x, nextPoint.y) : null;
  const nextMark = nextPoint && nextBox && !covers.some((box) => boxesOverlap(nextBox, box)) ? nextPoint : null;

  // Sky + arc markers + orb share one transform so points never leave the painted stroke. «الآن» moves with them but is
  // drawn in its own layer above the mosque, so the mosque never covers it.
  const parallax = () => {
    'worklet';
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
  };
  const skyArcStyle = useAnimatedStyle(parallax, [reduceMotion, scrollY]);
  const nowLayerStyle = useAnimatedStyle(parallax, [reduceMotion, scrollY]);
  const mosqueStyle = useAnimatedStyle(parallax, [reduceMotion, scrollY]);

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
            height={night ? NIGHT_ART.height : SUN_ARC.artHeight}
            preserveAspectRatio="xMidYMid meet"
            style={{ left: skyLeft, position: 'absolute', top: night ? NIGHT_ART.top : SUN_ARC.artTop }}
            testID={`${testID}-sky`}
            width={SUN_ARC.artWidth}
            xml={
              night
                ? nightSkyXml(skyNight, sun?.fraction ?? 0, I18nManager.isRTL)
                : daySkyXml(skyAsrBare, sun?.fraction ?? 0, I18nManager.isRTL)
            }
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
              opacity: 0.7,
              position: 'absolute',
              start: noonMark.x - MARK_LABEL_WIDTH / 2,
              textAlign: 'center',
              top: noonMark.y - 26,
              width: MARK_LABEL_WIDTH,
            }}
            testID={`${testID}-noon-label`}
            variant="caption"
          >
            {t(prayerNameKey('dhuhr', times?.dhuhr ?? noonOf(now)))}
          </UiText>
        ) : null}
        {nextMark && nextMark.key !== 'dhuhr' ? (
          <>
            <View
              style={{
                backgroundColor: colors.heroDayTop,
                borderColor: colors.heroInk,
                borderRadius: MARK_SIZE / 2,
                borderWidth: 2.5,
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
              start: point.x - orbHalf,
              top: point.y - orbHalf,
            }}
          >
            {night ? (
              <HomeMoonOrb
                coreStyle={coreStyle}
                midGlowStyle={midGlowStyle}
                outerBloomStyle={outerBloomStyle}
                testID={`${testID}-moon`}
              />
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
      </Animated.View>
      <Animated.View
        style={[{ alignItems: 'center', left: 0, position: 'absolute', right: 0, top: ARC_BASELINE_Y - mosqueArt.baseY }, mosqueStyle]}
        testID={`${testID}-mosque`}
      >
        <HomeArt height={mosqueArt.height} width={mosqueArt.width} xml={night ? mosqueLit : mosque} />
        {night ? null : (
          <HomeArt
            height={DOOR_SIZE.height}
            style={{ position: 'absolute', bottom: 0 }}
            width={DOOR_SIZE.width}
            xml={mosqueDoor}
          />
        )}
      </Animated.View>
      <Animated.View
        style={[{ bottom: 0, left: 0, position: 'absolute', right: 0, top: 0 }, nowLayerStyle]}
        testID={`${testID}-now-layer`}
      >
        {point && sun ? (
          <View
            style={{
              alignItems: 'center',
              backgroundColor: colors.heroInk + '29',
              borderColor: colors.heroInk + '8C',
              borderRadius: 999,
              borderWidth: 1,
              paddingHorizontal: 10,
              paddingVertical: 3,
              position: 'absolute',
              start: nowPillStart,
              top: nowPillTop,
            }}
            onLayout={(event) => setPillWidth(event.nativeEvent.layout.width)}
            testID={`${testID}-now`}
          >
            <UiText style={{ color: colors.heroInk }} variant="label" weight={600}>
              {t('home.sunNow', { time: prayerClock(now, locale) })}
            </UiText>
          </View>
        ) : null}
      </Animated.View>
      {from && to ? (
        <>
          <UiText style={{ color: colors.heroInk, opacity: 0.6, position: 'absolute', start: 20, top: LABEL_TOP }} variant="label">
            {`${t(night ? 'home.salah.maghrib' : 'home.salah.sunrise')} ${prayerClock(from, locale)}`}
          </UiText>
          <UiText style={{ color: colors.heroInk, opacity: 0.6, end: 20, position: 'absolute', top: LABEL_TOP }} variant="label">
            {`${t(night ? 'home.salah.fajr' : 'home.salah.maghrib')} ${prayerClock(to, locale)}`}
          </UiText>
        </>
      ) : null}
    </View>
  );
}
