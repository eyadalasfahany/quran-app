import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CONTENT_COLUMN_MAX_WIDTH } from '@/core/layout/ContentColumn';
import { useTheme } from '@/core/theme';

import { useHomeSky } from '../hooks/useHomeSky';

import { HomeHeroHeader } from './HomeHeroHeader';

const TOP_INSET_EXTRA = 14;
const BOTTOM_PADDING = 150;
/** Body cards overlap the hero fade by this much (frame «HomeV2»). */
export const HERO_BODY_OVERLAP = 130;
const FADE_HEIGHT = 140;
/** Gap between hero sections: header · next prayer · sun · timeline. */
const SECTION_GAP = 16;

/**
 * Home's hero shell (frame «HomeV2», ADR 0116): full-bleed day/night gradient, header section, then stacked section
 * children (next prayer, sun path, timeline). Bottom fades into the page surface for the overlapping body.
 */
export function HomeHero({
  greeting,
  placeLine,
  onSearch,
  children,
  testID = 'home-hero',
  style,
}: {
  greeting: string;
  placeLine?: string;
  onSearch: () => void;
  children?: ReactNode;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const theme = useTheme();
  const { colors } = theme;
  const insets = useSafeAreaInsets();
  const { sun } = useHomeSky();
  const phase = sun?.phase ?? 'day';
  const [top, middle, bottom] =
    phase === 'night'
      ? [colors.heroNightTop, colors.heroNightMid, colors.heroNightBottom]
      : [colors.heroDayTop, colors.heroDayMid, colors.heroDayBottom];

  // box-none: empty areas pass scroll gestures under a fixed hero; section controls still receive taps.
  return (
    <View
      pointerEvents="box-none"
      style={[
        {
          backgroundImage: `linear-gradient(180deg, ${top} 0%, ${middle} 54%, ${bottom} 90%)`,
          paddingBottom: BOTTOM_PADDING,
          paddingHorizontal: theme.size.gutterHome,
          paddingTop: insets.top + TOP_INSET_EXTRA,
        },
        style,
      ]}
      testID={testID}
    >
      {/* Same width as the body's ContentColumn, so hero and cards share edges on wide windows; the gradient stays full-bleed. */}
      <View
        pointerEvents="box-none"
        style={{ alignSelf: 'center', gap: SECTION_GAP, maxWidth: CONTENT_COLUMN_MAX_WIDTH - 2 * theme.size.gutterHome, width: '100%' }}
        testID={`${testID}-column`}
      >
        <HomeHeroHeader greeting={greeting} onSearch={onSearch} placeLine={placeLine} testID={`${testID}-header`} />
        {children}
      </View>
      <View
        pointerEvents="none"
        style={{
          backgroundImage: `linear-gradient(180deg, transparent 0%, ${colors.surfacePage} 55%, ${colors.surfacePage} 100%)`,
          bottom: 0,
          height: FADE_HEIGHT,
          left: 0,
          position: 'absolute',
          right: 0,
        }}
      />
    </View>
  );
}
