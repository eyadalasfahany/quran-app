import type { ReactNode } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';

import { usePlayerPalette } from '../hooks/usePlayerPalette';

const CARD_RADIUS = 28;
const CARD_PADDING = 18;
const CARD_GAP = 14;

/**
 * The transport and progress stack in one glass card (PlayerV2): radius 28, gold progress above the five-button row.
 */
export function PlayerControlsCard({ children, testID }: { children: ReactNode; testID?: string }) {
  const theme = useTheme();
  const palette = usePlayerPalette();

  return (
    <View
      style={{
        alignSelf: 'stretch',
        backgroundColor: palette.glassFill,
        borderColor: palette.glassStroke,
        borderRadius: CARD_RADIUS,
        borderWidth: theme.stroke.hairline,
        gap: CARD_GAP,
        paddingBottom: theme.space[4],
        paddingHorizontal: CARD_PADDING,
        paddingTop: CARD_PADDING,
      }}
      testID={testID}
    >
      {children}
    </View>
  );
}