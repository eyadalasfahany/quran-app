import { useTheme } from '@/core/theme';

export type PlayerPalette = {
  bg: string;
  ink: string;
  muted: string;
  accent: string;
  line: string;
  glassFill: string;
  glassStroke: string;
};

/**
 * The player's colours. The dark theme keeps the player tokens (the frame's dark player). The light and sepia themes
 * follow the app theme (ADR 0116 decision 5): the page surface, ink and gold ink, so the player reads like the app.
 */
export function usePlayerPalette(): PlayerPalette {
  const theme = useTheme();
  const { colors } = theme;

  if (theme.name === 'dark') {
    return {
      bg: colors.playerBg,
      ink: colors.playerInk,
      muted: colors.playerMuted,
      accent: colors.playerAccent,
      line: colors.playerLine,
      glassFill: colors.playerGlassFill,
      glassStroke: colors.playerGlassStroke,
    };
  }
  return {
    bg: colors.surfacePage,
    ink: colors.ink,
    muted: colors.inkMuted,
    accent: colors.goldInk,
    line: colors.line,
    glassFill: colors.glassFill,
    glassStroke: colors.glassStroke,
  };
}
