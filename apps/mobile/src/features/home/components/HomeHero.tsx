import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/core/theme';
import { Icon, UiText, type IconName } from '@/shared/ui';

import { useHomeSky } from '../hooks/useHomeSky';

import { HomeGlass } from './HomeGlass';

const SEARCH_ICON: IconName = { ios: 'magnifyingglass', android: 'search' };
const TOP_INSET_EXTRA = 14;
const BOTTOM_PADDING = 150;
// The body overlaps the hero by this much, so the hero's bottom padding sits under the first cards.
export const HERO_BODY_OVERLAP = 130;
const FADE_HEIGHT = 140;

/**
 * Home's hero (frame «HomeV2», ADR 0116): full-bleed, with a day or night gradient, the greeting and the place line, a
 * glass search button, and the next-prayer row, the sun path and the timeline as its children. Its bottom fades into the
 * page surface, and the body overlaps it.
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
  const { t } = useTranslation();
  const theme = useTheme();
  const { colors } = theme;
  const insets = useSafeAreaInsets();
  const { sun } = useHomeSky();
  const phase = sun?.phase ?? 'day';
  const [top, middle, bottom] =
    phase === 'night'
      ? [colors.heroNightTop, colors.heroNightMid, colors.heroNightBottom]
      : [colors.heroDayTop, colors.heroDayMid, colors.heroDayBottom];

  return (
    <View
      style={[
        {
          backgroundImage: `linear-gradient(180deg, ${top} 0%, ${middle} 54%, ${bottom} 90%)`,
          gap: 14,
          paddingBottom: BOTTOM_PADDING,
          paddingHorizontal: theme.size.gutterHome,
          paddingTop: insets.top + TOP_INSET_EXTRA,
        },
        style,
      ]}
      testID={testID}
    >
      <View style={{ alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' }}>
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <UiText accessibilityRole="header" style={{ color: colors.heroInk, fontSize: 30, lineHeight: 40 }} testID={`${testID}-greeting`} variant="displayLg">
            {greeting}
          </UiText>
          {placeLine ? (
            <UiText style={{ color: colors.heroInk, opacity: 0.7 }} testID={`${testID}-place`} variant="caption">
              {placeLine}
            </UiText>
          ) : null}
        </View>
        <Pressable
          accessibilityLabel={t('ui.search')}
          accessibilityRole="button"
          onPress={onSearch}
          style={({ pressed }) => [pressed ? { opacity: theme.opacity.pressed } : null]}
          testID="home-search"
        >
          <HomeGlass radius={22} size={theme.size.touchTarget}>
            <Icon color={colors.heroInk} name={SEARCH_ICON} size={theme.size.icon} />
          </HomeGlass>
        </Pressable>
      </View>
      {children}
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
