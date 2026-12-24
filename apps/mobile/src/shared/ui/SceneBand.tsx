import { StyleSheet, View } from 'react-native';

import { withAlpha } from '@/core/theme/with-alpha';
import { useTheme } from '@/core/theme';

import { GradientFill } from './GradientFill';
import { HomeArt } from './HomeArt';
import { splitIndexScene } from './IndexHero';
import { indexCalmScene, indexCalmSceneDark } from './art/index-v2-art';

/** The band's height: the scenery shows this much behind the top of an inner page. */
export const SCENE_BAND_HEIGHT = 232;
/** The scene's own height on the 390 pt frame; the band keeps its bottom. */
const SCENE_HEIGHT = 480;
/** Where the fade to the surface starts (55% down the band) and ends (its bottom). */
const FADE_FROM = 0.55;

const lightBackdrop = splitIndexScene(indexCalmScene).backdrop;
const darkBackdrop = splitIndexScene(indexCalmSceneDark).backdrop;

/**
 * The short scenery behind an inner page (the Azkar, Duas and Hadith pages): the index's sky and hills, stretched across
 * the width, pinned to the band's bottom and faded into the surface. Decorative: hidden from screen readers and takes no
 * touches, so the page draws over it.
 */
export function SceneBand({ testID = 'scene-band' }: { testID?: string }) {
  const theme = useTheme();
  const { colors } = theme;
  const xml = theme.name === 'dark' ? darkBackdrop : lightBackdrop;

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={{ end: 0, height: SCENE_BAND_HEIGHT, overflow: 'hidden', position: 'absolute', start: 0, top: 0 }}
      testID={testID}
    >
      <HomeArt
        height={SCENE_HEIGHT}
        preserveAspectRatio="none"
        style={{ bottom: 0, end: 0, position: 'absolute', start: 0 }}
        testID={`${testID}-backdrop`}
        width="100%"
        xml={xml}
      />
      <View style={StyleSheet.absoluteFill}>
        <GradientFill
          colors={[withAlpha(colors.surface, 0), colors.surface]}
          direction="vertical"
          offsets={[FADE_FROM, 1]}
          testID={`${testID}-fade`}
        />
      </View>
    </View>
  );
}
