import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';

import { APP_AUDIO_MODE, EFFECTS_AUDIO_MODE } from '@/core/audio/app-audio-mode';
import { usePlayerStore } from '@/features/audio/playerStore';

import { holdQuizSounds, playQuizSound } from './quiz-sounds';

const create = jest.mocked(createAudioPlayer);
const mode = jest.mocked(setAudioModeAsync);
const made = () => create.mock.results.map((entry) => entry.value as { play: jest.Mock; remove: jest.Mock; seekTo: jest.Mock });

describe('the quiz sounds', () => {
  let release: () => void;
  beforeEach(() => {
    jest.clearAllMocks();
    usePlayerStore.setState({ status: 'idle' });
    release = holdQuizSounds();
  });
  afterEach(() => {
    release();
    usePlayerStore.setState({ status: 'idle' });
  });

  it('sets the effects mode before the first sound, plays from the start again, and gives the app its mode back', async () => {
    await playQuizSound('tick');
    await playQuizSound('tick');
    expect(create).toHaveBeenCalledTimes(1);
    expect(mode.mock.calls).toEqual([[EFFECTS_AUDIO_MODE]]);
    expect(made()[0]?.play).toHaveBeenCalledTimes(2);
    expect(made()[0]?.seekTo).toHaveBeenCalledWith(0);
    release();
    expect(made()[0]?.remove).toHaveBeenCalledTimes(1);
    expect(mode).toHaveBeenLastCalledWith(APP_AUDIO_MODE);
  });

  it('follows the silent switch and does not stop another app', () => {
    expect(EFFECTS_AUDIO_MODE).toMatchObject({ interruptionMode: 'mixWithOthers', playsInSilentMode: false });
  });

  it('is silent over a recitation of ours, and never touches its mode', async () => {
    usePlayerStore.setState({ status: 'playing' });
    await playQuizSound('congrats');
    expect(create).not.toHaveBeenCalled();
    expect(mode).not.toHaveBeenCalled();
  });

  it('gives the mode back as soon as a recitation begins during a game', async () => {
    await playQuizSound('tick');
    usePlayerStore.setState({ status: 'loading' });
    expect(mode).toHaveBeenLastCalledWith(APP_AUDIO_MODE);
  });

  it('plays nothing outside a screen that holds the sounds', async () => {
    release();
    await playQuizSound('tick');
    expect(create).not.toHaveBeenCalled();
  });

  it('a second screen keeps the sounds until it lets go too, and letting go twice counts once', async () => {
    const other = holdQuizSounds();
    await playQuizSound('tick');
    release();
    release();
    expect(made()[0]?.remove).not.toHaveBeenCalled();
    other();
    expect(made()[0]?.remove).toHaveBeenCalledTimes(1);
  });

  it('a sound that fails is only warned about', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    create.mockImplementationOnce(() => {
      throw new Error('no player');
    });
    await expect(playQuizSound('tick')).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });
});
