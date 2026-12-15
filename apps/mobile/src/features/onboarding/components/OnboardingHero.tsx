import type { ReactNode } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { HomeArt } from '@/features/home/components/HomeArt';
import { mosque } from '@/features/home/art/home-v2-art';
import { GradientFill } from '@/shared/ui';

// The mosque art is 152 by 76.5; it is drawn 300 pt wide (the frame), so its height follows the ratio.
const MOSQUE_WIDTH = 300;
const MOSQUE_HEIGHT = 151;
const MOSQUE_BOTTOM = 60;
const MOSQUE_OPACITY = 0.5;
const FADE_HEIGHT = 90;

/**
 * The onboarding language hero (screens/frames/redesign-v2/OnboardingV2Language, ADR 0116): the Home day gradient
 * (heroDay tokens) with the mosque at half opacity, and a fade into the page surface at its bottom, where the choices
 * begin. The children are the title and the taglines. The art is decorative and takes no touches.
 */
export function OnboardingHero({ children, testID = 'onboarding-hero' }: { children: ReactNode; testID?: string }) {
  const theme = useTheme();
  const { colors } = theme;

  return (
    <View
      style={{
        alignItems: 'center',
        gap: theme.space[2],
        overflow: 'hidden',
        paddingBottom: 120,
        paddingHorizontal: theme.space[6],
        paddingTop: 72,
      }}
      testID={testID}
    >
      <GradientFill colors={[colors.heroDayTop, colors.heroDayMid, colors.heroDayBottom]} direction="vertical" />
      {children}
      <HomeArt
        height={MOSQUE_HEIGHT}
        style={{ bottom: MOSQUE_BOTTOM, opacity: MOSQUE_OPACITY, position: 'absolute' }}
        testID={`${testID}-mosque`}
        width={MOSQUE_WIDTH}
        xml={mosque}
      />
      <View
        pointerEvents="none"
        style={{ bottom: 0, height: FADE_HEIGHT, left: 0, position: 'absolute', right: 0 }}
        testID={`${testID}-fade`}
      >
        <GradientFill colors={[`${colors.surfacePage}00`, colors.surfacePage]} direction="vertical" />
      </View>
    </View>
  );
}
