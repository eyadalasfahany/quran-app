import { renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { ThemeProvider, themes } from '@/core/theme';
import type { ThemeName } from '@quran/design-tokens';

import { usePlayerPalette } from './usePlayerPalette';

function wrapper(name: ThemeName) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <ThemeProvider name={name}>{children}</ThemeProvider>;
  };
}

describe('usePlayerPalette', () => {
  it('uses the player tokens in the dark theme', async () => {
    const { result } = await renderHook(() => usePlayerPalette(), { wrapper: wrapper('dark') });

    expect(result.current.bg).toBe(themes.dark.colors.playerBg);
    expect(result.current.ink).toBe(themes.dark.colors.playerInk);
    expect(result.current.accent).toBe(themes.dark.colors.playerAccent);
  });

  it('follows the app theme in the light theme', async () => {
    const { result } = await renderHook(() => usePlayerPalette(), { wrapper: wrapper('light') });

    expect(result.current.bg).toBe(themes.light.colors.surfacePage);
    expect(result.current.ink).toBe(themes.light.colors.ink);
    expect(result.current.muted).toBe(themes.light.colors.inkMuted);
  });

  it('follows the app theme in the sepia theme', async () => {
    const { result } = await renderHook(() => usePlayerPalette(), { wrapper: wrapper('sepia') });

    expect(result.current.bg).toBe(themes.sepia.colors.surfacePage);
  });
});
