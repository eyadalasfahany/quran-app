import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';

import { APP_AUDIO_MODE, EFFECTS_AUDIO_MODE } from '@/core/audio/app-audio-mode';
import { usePlayerStore } from '@/features/audio/playerStore';
import { useAzkarPlayerStore } from '@/features/azkar/audio/azkarPlayerStore';

import congratsClip from '../../../../assets/quiz/congrats.wav';
import tickClip from '../../../../assets/quiz/tick.wav';
import tickLastClip from '../../../../assets/quiz/tick-last.wav';

/**
 * The game's three sounds (developer, 24 Dec 2026): a tone on each of a question's last seconds, a higher one on the very
 * last, and a chime for the winner. They are our own tones, made for the app. They follow the phone's silent switch and sit
 * over another app's audio. They never sound over a recitation or Azkar of ours, and never touch its audio mode.
 */
const CLIPS = { tick: tickClip, tickLast: tickLastClip, congrats: congratsClip } as const;
export type QuizSound = keyof typeof CLIPS;

let holders = 0;
let players: Partial<Record<QuizSound, AudioPlayer>> = {};
/** Resolves once the effects mode is set. Null while the app's own mode stands. */
let effects: Promise<void> | null = null;
let unwatch: (() => void) | null = null;

function isPlaying(status: string): boolean {
  return status === 'playing' || status === 'loading';
}

function reciting(): boolean {
  return isPlaying(usePlayerStore.getState().status) || isPlaying(useAzkarPlayerStore.getState().status);
}

function setMode(mode: Parameters<typeof setAudioModeAsync>[0]): Promise<void> {
  return setAudioModeAsync(mode).catch((error: unknown) => {
    console.warn('The audio mode was not set for the quiz sounds.', error);
  });
}

/** Gives recitation its mode back: the silent switch and a locked screen must not stop it. */
function restoreMode(): void {
  if (effects !== null) {
    effects = null;
    void setMode(APP_AUDIO_MODE);
  }
}

function onPlayback(): void {
  if (reciting()) {
    restoreMode();
  }
}

/** A screen that will play sounds holds them; the last one to let go frees the players and the audio mode. */
export function holdQuizSounds(): () => void {
  holders += 1;
  if (holders === 1) {
    // Recitation can begin from the lock screen while a game is open.
    const stops = [usePlayerStore.subscribe(onPlayback), useAzkarPlayerStore.subscribe(onPlayback)];
    unwatch = () => stops.forEach((stop) => stop());
  }
  let held = true;
  return () => {
    if (!held) {
      return;
    }
    held = false;
    holders -= 1;
    if (holders === 0) {
      unwatch?.();
      unwatch = null;
      for (const player of Object.values(players)) {
        player.remove();
      }
      players = {};
      restoreMode();
    }
  };
}

/** Plays a sound from its start. Silent while recitation plays, and outside a screen that holds the sounds. */
export async function playQuizSound(name: QuizSound): Promise<void> {
  if (holders === 0 || reciting()) {
    return;
  }
  try {
    effects ??= setMode(EFFECTS_AUDIO_MODE);
    await effects;
    if (holders === 0 || reciting()) {
      return;
    }
    const made = players[name];
    if (made === undefined) {
      const player = createAudioPlayer(CLIPS[name]);
      players[name] = player;
      player.play();
      return;
    }
    // A clip that has played stands at its end.
    await made.seekTo(0);
    if (players[name] === made) {
      made.play();
    }
  } catch (error) {
    console.warn('A quiz sound did not play.', error);
  }
}
