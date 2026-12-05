// Dev preview, design pending approval (ADR 0106, frames in screens/frames/fiqh).
import Constants from 'expo-constants';

/**
 * Whether the fiqh assistant preview is shown: a development build (`APP_VARIANT=development`) running with `__DEV__`.
 * A production bundle never shows the tab, the screen or its API calls (ADR 0106).
 */
export function isFiqhPreviewEnabled(): boolean {
  return __DEV__ && Constants.expoConfig?.extra?.appVariant === 'development';
}
