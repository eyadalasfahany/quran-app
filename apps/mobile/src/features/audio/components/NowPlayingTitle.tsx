import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui/UiText';

import { usePlayerPalette } from '../hooks/usePlayerPalette';

// The reciter (20 semibold), the surah in 13 muted, and, when QF sends one, the recitation style as a pill (ADR 0116).
export function NowPlayingTitle({ reciter, surah, style }: { reciter: string; surah: string; style: string | null }) {
  const theme = useTheme();
  const palette = usePlayerPalette();

  return (
    <View style={{ alignItems: 'flex-start', gap: theme.space[1] }}>
      <UiText
        accessibilityRole="header"
        style={{ color: palette.ink }}
        testID="now-playing-reciter"
        variant="title"
        weight={600}
      >
        {reciter}
      </UiText>
      <View style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[2] }}>
        <UiText style={{ color: palette.muted }} testID="now-playing-surah" variant="caption">
          {surah}
        </UiText>
        {style === null ? null : (
          <View
            style={{
              borderColor: palette.line,
              // The frame's 10 pt pill corner; no radius token sits at 10 (sm is 8, md is 14).
              borderRadius: 10,
              borderWidth: theme.stroke.hairline,
              paddingHorizontal: theme.space[2],
              paddingVertical: 1,
            }}
            testID="now-playing-style"
          >
            <UiText style={{ color: palette.accent }} variant="label" weight={600}>
              {style}
            </UiText>
          </View>
        )}
      </View>
    </View>
  );
}
