import type { PlatformOSType } from 'react-native';

/**
 * How the native iOS bar draws the fiqh tab as its own circle (ADR 0107, developer 6 Dec 2026). iOS 26.1–26.x: the
 * search role, with its search activation off. iOS 27+: `prominent` (there the activation flag removes the separate
 * placement). Older iOS and Android: null, so the floating bar draws the circle. The circle counts toward the bar's five
 * items, so the native bar then shows four tabs.
 */
export function nativeSeparateTab(platform: PlatformOSType, version: string | number): 'search' | 'prominent' | null {
  if (platform !== 'ios') {
    return null;
  }
  const [major = 0, minor = 0] = String(version).split('.').map(Number);
  if (major >= 27) {
    return 'prominent';
  }
  return major === 26 && minor >= 1 ? 'search' : null;
}
