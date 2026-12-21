import { renderHook } from '@testing-library/react-native';

import { useMushafOfferStore } from './offer-store';
import { useMushafReturnNote } from './useMushafReturnNote';

type Input = Parameters<typeof useMushafReturnNote>[0];

// Placeholder riwayah keys: the chosen mushaf is Hafs and the one shown during playback is Warsh.
const playing: Input = { active: true, chosen: 'hafs', mushafMode: true, shown: 'warsh' };
const stopped: Input = { ...playing, active: false, shown: 'hafs' };

beforeEach(() => {
  useMushafOfferStore.setState({ declined: {}, returnNote: null });
});

describe('useMushafReturnNote', () => {
  it('shows the chosen mushaf after playback stops when a different mushaf was shown', async () => {
    const { result, rerender } = await renderHook((props: Input) => useMushafReturnNote(props), { initialProps: playing });
    expect(result.current).toBeNull();
    await rerender(stopped);
    expect(result.current).toBe('hafs');
  });

  it('shows nothing when the shown mushaf was the chosen one', async () => {
    const same: Input = { ...playing, shown: 'hafs' };
    const { result, rerender } = await renderHook((props: Input) => useMushafReturnNote(props), { initialProps: same });
    await rerender({ ...same, active: false });
    expect(result.current).toBeNull();
  });

  it('is cleared when playback starts again', async () => {
    const { result, rerender } = await renderHook((props: Input) => useMushafReturnNote(props), { initialProps: playing });
    await rerender(stopped);
    expect(result.current).toBe('hafs');
    await rerender(playing);
    expect(result.current).toBeNull();
  });

  it('never shows outside Mushaf mode', async () => {
    const reading: Input = { ...playing, mushafMode: false };
    const { result, rerender } = await renderHook((props: Input) => useMushafReturnNote(props), { initialProps: reading });
    await rerender({ ...reading, active: false, shown: 'hafs' });
    expect(result.current).toBeNull();
  });

  it('clears the note when the screen unmounts', async () => {
    const { rerender, unmount } = await renderHook((props: Input) => useMushafReturnNote(props), { initialProps: playing });
    await rerender(stopped);
    expect(useMushafOfferStore.getState().returnNote).toBe('hafs');
    await unmount();
    expect(useMushafOfferStore.getState().returnNote).toBeNull();
  });
});
