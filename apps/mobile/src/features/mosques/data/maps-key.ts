import Constants from 'expo-constants';
import { Platform } from 'react-native';

/**
 * True in an Android dev build made without `GOOGLE_MAPS_ANDROID_API_KEY`: opening a Google map there crashes the app.
 * `app.config.ts` lists the maps plugin without options when the key is unset. Never true in a release build, because an
 * OTA update is bundled without the key while the store build has it.
 */
export function isMapsKeyMissing(): boolean {
  return __DEV__ && Platform.OS === 'android' && (Constants.expoConfig?.plugins ?? []).includes('react-native-maps');
}
