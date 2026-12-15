import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { useTheme } from '@/core/theme';
import { GradientFill } from '@/shared/ui/GradientFill';

import { PLAYER_PATTERN_SVG } from '../art/player-v2-art';

// The pattern is drawn at the frame's size and offset, so its edge runs past the card and is clipped.
const PATTERN_WIDTH = 411;
const PATTERN_HEIGHT = 342;
const PATTERN_OFFSET = -30;

/**
 * The ayah card's frame (ADR 0116 decision 5): a radius 28 card with the ornament behind the ayah. The dark player
 * fills it with the brand green fading to the player ground; the light and sepia themes keep the page surface. The
 * ornament is decorative and hidden from accessibility; the ayah inside is the card's content.
 */
export function PlayerAyahCard({ children, testID }: { children: ReactNode; testID?: string }) {
  const theme = useTheme();
  const dark = theme.name === 'dark';

  return (
    <View
      style={{
        alignSelf: 'stretch',
        backgroundColor: dark ? theme.colors.playerBg : theme.colors.surfaceRaised,
        borderRadius: 28,
        overflow: 'hidden',
      }}
      testID={testID}
    >
      {dark ? <GradientFill colors={[theme.colors.brand, theme.colors.playerBg]} /> : null}
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        pointerEvents="none"
        style={StyleSheet.absoluteFill}
        testID={testID ? `${testID}-pattern` : undefined}
      >
        <SvgXml height={PATTERN_HEIGHT} style={{ left: PATTERN_OFFSET, position: 'absolute', top: PATTERN_OFFSET }} width={PATTERN_WIDTH} xml={PLAYER_PATTERN_SVG} />
      </View>
      {children}
    </View>
  );
}
