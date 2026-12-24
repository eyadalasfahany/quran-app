import type { AudioMode } from 'expo-audio';

/**
 * The app's audio mode for recitation, Azkar and the adhan preview: alone, in the background, and with the silent switch on.
 * `doNotMix` is what lock-screen controls need (expo-audio's setActiveForLockScreen note).
 */
export const APP_AUDIO_MODE = {
  allowsRecording: false,
  interruptionMode: 'doNotMix',
  playsInSilentMode: true,
  shouldPlayInBackground: true,
} as const satisfies Partial<AudioMode>;

/** The mode for short sound effects: quiet when the phone is on silent, over the music of another app, never in the background. */
export const EFFECTS_AUDIO_MODE = {
  allowsRecording: false,
  interruptionMode: 'mixWithOthers',
  playsInSilentMode: false,
  shouldPlayInBackground: false,
} as const satisfies Partial<AudioMode>;
