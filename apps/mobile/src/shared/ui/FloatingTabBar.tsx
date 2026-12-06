import type { ReactNode } from 'react';
import { useEffect } from 'react';
import { Platform, useWindowDimensions, View } from 'react-native';
import Animated, { interpolate, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { useTabBarHiddenOnScroll } from '@/core/layout/useTabBarHiddenOnScroll';
import { CONTENT_COLUMN_MAX_WIDTH } from '@/core/layout/ContentColumn';
import { FLOATING_TAB_ACCESSORY, floatingTabBarBottom, FLOATING_TAB_BAR, TAB_RAIL } from '@/core/layout/tab-bar-clearance';
import { useScreenInsets } from '@/core/layout/useScreenInsets';
import { useTabRail } from '@/core/layout/useTabRail';
import { spring } from '@/core/theme/motion';
import { useTheme } from '@/core/theme';

import { GlassSurface } from './GlassSurface';

// The floating tab bar (ADR 0033 §2): a 64 pt capsule, 16 from each side, 12 above the system navigation inset on Android,
// 28 on iOS (the frames' geometry; spec §4).
// Scrolling down in a tab screen slides it off the bottom edge like a sheet (no fade); scrolling up brings it back.
//
// In a short or expanded window (a tablet) the same items stand in a vertical rail on the start edge (ADR 0036; ADR 0051 as
// amended 2 Nov 2026). A phone and a medium window keep the bottom bar, capped at the content column's width and centred.
// `accessory` is a separate glass control beside the bar (ADR 0106, 0107): at the bar's trailing end with an 8 gap, or below the
// rail. The bar takes the width that is left, so it is narrower by the circle and the gap on that side.
export function FloatingTabBar({ label, children, accessory }: { label: string; children?: ReactNode; accessory?: ReactNode }) {
  const theme = useTheme();
  const insets = useScreenInsets();
  const rail = useTabRail();
  const { height, width } = useWindowDimensions();
  const scrollHidden = useTabBarHiddenOnScroll();
  const slide = useSharedValue(0);
  const bottom = floatingTabBarBottom(Platform.OS, insets.bottom);
  const hideDistance = bottom + FLOATING_TAB_BAR.height + 16;

  useEffect(() => {
    slide.value = withSpring(scrollHidden ? 1 : 0, spring());
  }, [scrollHidden, slide]);
  // A medium window wider than the content column (ADR 0051 §5) gets a capsule no wider than that column, centred.
  const centring = Math.max(0, (width - CONTENT_COLUMN_MAX_WIDTH) / 2);
  const fullStart = Math.max(FLOATING_TAB_BAR.side + insets.start, centring);
  const trailEnd = Math.max(FLOATING_TAB_BAR.side + insets.end, centring);

  const dockStyle = useAnimatedStyle(() => ({
    bottom,
    end: trailEnd,
    position: 'absolute' as const,
    start: fullStart,
    transform: [{ translateY: interpolate(slide.value, [0, 1], [0, hideDistance]) }],
  }));

  if (rail) {
    const accessoryRoom = accessory === undefined ? 0 : FLOATING_TAB_ACCESSORY.size + FLOATING_TAB_ACCESSORY.gap;
    const railHeight = Math.min(TAB_RAIL.height, height - TAB_RAIL.offset * 2 - accessoryRoom);
    const railCapsule = (
      <GlassSurface interactive
        accessibilityLabel={label}
        accessibilityRole="tablist"
        style={{
          borderRadius: FLOATING_TAB_BAR.radius,
          boxShadow: theme.shadows.glass,
          flexDirection: 'column',
          gap: FLOATING_TAB_BAR.gap,
          height: railHeight,
          padding: FLOATING_TAB_BAR.padding,
          width: TAB_RAIL.width,
        }}
        testID="floating-tab-bar"
      >
        {children}
      </GlassSurface>
    );
    return (
      <View
        pointerEvents="box-none"
        style={{ bottom: 0, justifyContent: 'center', position: 'absolute', start: TAB_RAIL.offset + insets.start, top: 0 }}
        testID="floating-tab-bar-dock"
      >
        {accessory === undefined ? (
          railCapsule
        ) : (
          <View style={{ alignItems: 'center', gap: FLOATING_TAB_ACCESSORY.gap }}>
            {railCapsule}
            {accessory}
          </View>
        )}
      </View>
    );
  }

  const barCapsule = (
    <GlassSurface interactive
      accessibilityLabel={label}
      accessibilityRole="tablist"
      style={{
        borderRadius: FLOATING_TAB_BAR.radius,
        boxShadow: theme.shadows.glass,
        flexDirection: 'row',
        gap: FLOATING_TAB_BAR.gap,
        height: FLOATING_TAB_BAR.height,
        padding: FLOATING_TAB_BAR.padding,
      }}
      testID="floating-tab-bar"
    >
      {children}
    </GlassSurface>
  );

  return (
    <Animated.View pointerEvents={scrollHidden ? 'none' : 'box-none'} testID="floating-tab-bar-dock" style={dockStyle}>
      {accessory === undefined ? (
        barCapsule
      ) : (
        <View style={{ alignItems: 'center', flexDirection: 'row', gap: FLOATING_TAB_ACCESSORY.gap }}>
          <View style={{ flex: 1 }}>{barCapsule}</View>
          {accessory}
        </View>
      )}
    </Animated.View>
  );
}
