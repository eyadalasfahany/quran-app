import { act, renderHook } from '@testing-library/react-native';
import { router } from 'expo-router';

import { isSvgMushafDownloadRunning, readInstalled } from '@/core/mushaf-pack/useSvgMushafPack';
import { catalogRiwayahKey } from '@/features/audio/data/reciters';
import { useAudioSettings } from '@/features/audio/settings';

import { useMushafOfferStore } from './offer-store';
import { useMushafOfferTrigger } from './useMushafOfferTrigger';

jest.mock('expo-router', () => ({ router: { back: jest.fn(), push: jest.fn() } }));
jest.mock('@/core/db/content/open', () => ({ openContentDb: () => ({ executor: {} }) }));
jest.mock('@/features/audio/data/reciters', () => ({ catalogRiwayahKey: jest.fn() }));
jest.mock('@/core/mushaf-pack/useSvgMushafPack', () => ({
  isSvgMushafDownloadRunning: jest.fn(),
  readInstalled: jest.fn(),
}));

// Resource ids are placeholders; the riwayah comes from the mocked catalogue.
const SAVED_AT_START = 1;
const CHOSEN = 2;

beforeEach(() => {
  jest.clearAllMocks();
  useAudioSettings.setState({ reciterId: SAVED_AT_START });
  useMushafOfferStore.setState({ declined: {}, returnNote: null });
  jest.mocked(catalogRiwayahKey).mockReturnValue('warsh');
  jest.mocked(readInstalled).mockReturnValue(undefined);
  jest.mocked(isSvgMushafDownloadRunning).mockReturnValue(false);
});

/** Mounts the trigger with the saved reciter, then the user chooses another reciter. */
async function choose(id: number) {
  await renderHook(() => useMushafOfferTrigger());
  await act(async () => {
    useAudioSettings.setState({ reciterId: id });
  });
}

describe('useMushafOfferTrigger', () => {
  it('ignores the reciter saved at app start', async () => {
    await renderHook(() => useMushafOfferTrigger());
    expect(router.push).not.toHaveBeenCalled();
  });

  it('offers when the user chooses a non-Hafs reciter', async () => {
    await choose(CHOSEN);
    expect(router.push).toHaveBeenCalledWith(`/mushaf-offer?riwayah=warsh&reciter=${CHOSEN}`);
  });

  it('does not offer for a Hafs reciter', async () => {
    jest.mocked(catalogRiwayahKey).mockReturnValue('hafs');
    await choose(CHOSEN);
    expect(router.push).not.toHaveBeenCalled();
  });

  it('does not offer a reciter with no riwayah', async () => {
    jest.mocked(catalogRiwayahKey).mockReturnValue(null);
    await choose(CHOSEN);
    expect(router.push).not.toHaveBeenCalled();
  });

  it('does not offer an installed mushaf', async () => {
    jest.mocked(readInstalled).mockReturnValue({ version: 1 } as never);
    await choose(CHOSEN);
    expect(router.push).not.toHaveBeenCalled();
  });

  it('does not offer while its download runs', async () => {
    jest.mocked(isSvgMushafDownloadRunning).mockReturnValue(true);
    await choose(CHOSEN);
    expect(router.push).not.toHaveBeenCalled();
  });

  it('does not offer after a decline this session', async () => {
    useMushafOfferStore.getState().decline('warsh');
    await choose(CHOSEN);
    expect(router.push).not.toHaveBeenCalled();
  });

  it('never throws when the catalogue cannot be read', async () => {
    jest.mocked(catalogRiwayahKey).mockImplementation(() => {
      throw new Error('FIXTURE catalogue unreadable');
    });
    await choose(CHOSEN);
    expect(router.push).not.toHaveBeenCalled();
  });
});
