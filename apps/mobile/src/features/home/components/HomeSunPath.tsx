import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View, type LayoutChangeEvent } from 'react-native';

import { prayerClock } from '@/core/i18n/clock';
import { useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui';

import { mosqueDoor, mosqueLit, mosque, moonHero, skyAsr, skyNight } from '../art/home-v2-art';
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
const MOON_SIZE = 30;
const LABEL_TOP = 118;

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
  const [width, setWidth] = useState(0);
  const night = sun?.phase === 'night';
  const onLayout = (event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width);
  // The labels and the dot need the arc's ends, which are today's sunrise and Maghrib (or Maghrib and Fajr at night).
  const from = times ? (night ? times.maghrib : times.sunrise) : null;
  const to = times ? (night ? times.fajr : times.maghrib) : null;
  const point = sun && width > 0 ? sunArcPoint(sun.fraction, width) : null;

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      onLayout={onLayout}
      pointerEvents="none"
      style={{ height: PATH_HEIGHT, width: '100%' }}
      testID={testID}
    >
      <HomeArt
        height={SKY_HEIGHT}
        preserveAspectRatio="xMidYMid slice"
        style={{ position: 'absolute', start: 0, end: 0, top: SKY_TOP }}
        testID={`${testID}-sky`}
        width="100%"
        xml={night ? skyNight : skyAsr}
      />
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
          <HomeArt
            height={MOON_SIZE}
            style={{ position: 'absolute', start: point.x - MOON_SIZE / 2, top: point.y - MOON_SIZE / 2 }}
            testID={`${testID}-moon`}
            width={MOON_SIZE}
            xml={moonHero}
          />
        ) : (
          <View
            style={{
              backgroundColor: colors.heroAccent,
              borderRadius: DOT_SIZE / 2,
              height: DOT_SIZE,
              position: 'absolute',
              start: point.x - DOT_SIZE / 2,
              top: point.y - DOT_SIZE / 2,
              width: DOT_SIZE,
            }}
            testID={`${testID}-sun`}
          />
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
