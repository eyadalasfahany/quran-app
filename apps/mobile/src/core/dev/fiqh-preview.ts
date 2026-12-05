// Dev preview, design pending approval (ADR 0106, frames in screens/frames/fiqh).
import Constants from 'expo-constants';

/** The development variant's URL scheme (`app.config.ts`, `VARIANTS.development`). */
const DEVELOPMENT_SCHEME = 'taybah-dev';

/**
 * Whether the fiqh assistant preview is shown: a development build (`APP_VARIANT=development`, read here through its
 * scheme, which the config already carries) running with `__DEV__`. A production bundle never shows the tab, the screen
 * or its API calls (ADR 0106). No config field is added for it: a new field in the Expo config would change the native
 * fingerprint and force a store build for the next production update.
 */
export function isFiqhPreviewEnabled(): boolean {
  return __DEV__ && Constants.expoConfig?.scheme === DEVELOPMENT_SCHEME;
}
