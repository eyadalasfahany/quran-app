import { act, fireEvent, screen } from '@testing-library/react-native';
import { router, useLocalSearchParams } from 'expo-router';

import ar from '@/core/i18n/locales/ar.json';
import { formatNumber } from '@/core/i18n';
import { useSvgMushafPack } from '@/core/mushaf-pack/useSvgMushafPack';
import { renderUi } from '../../../../jest/render-ui';
import { listReciters } from '@/features/audio/data/reciters';
import { useMushafOfferStore } from '../mushaf-offer/offer-store';

import { MushafOfferScreen } from './MushafOfferScreen';

jest.mock('expo-router', () => ({ router: { back: jest.fn(), push: jest.fn() }, useLocalSearchParams: jest.fn() }));
jest.mock('@/core/db/content/open', () => ({ openContentDb: () => ({ executor: {} }) }));
jest.mock('@/features/audio/data/reciters', () => ({ listReciters: jest.fn() }));
jest.mock('@/core/mushaf-pack/useSvgMushafPack', () => ({ useSvgMushafPack: jest.fn() }));

// Placeholder reciter and sizes; the riwayah names come from the locale file.
const RESOURCE_ID = 159;
const SIZE_BYTES = 42_000_000;

function state(overrides: Record<string, unknown> = {}) {
  return {
    availableVersion: 1,
    cancel: jest.fn(),
    download: jest.fn(() => Promise.resolve({ status: 'installed' })),
    error: null,
    hasWordBoxes: false,
    installedVersion: null,
    progress: 0,
    reader: null,
    remove: jest.fn(),
    sizeBytes: SIZE_BYTES,
    status: 'absent',
    updateAvailable: false,
    ...overrides,
  };
}

let pack: ReturnType<typeof state>;

beforeEach(() => {
  jest.clearAllMocks();
  useMushafOfferStore.setState({ declined: {}, returnNote: null });
  jest.mocked(useLocalSearchParams).mockReturnValue({ reciter: String(RESOURCE_ID), riwayah: 'warsh' });
  jest.mocked(listReciters).mockReturnValue([
    { resourceId: RESOURCE_ID, name: 'FIXTURE reciter', nameAr: 'قارئ تجريبي' } as never,
  ]);
  pack = state();
  jest.mocked(useSvgMushafPack).mockImplementation(() => pack as never);
});

describe('MushafOfferScreen', () => {
  it('offers the mushaf with its size from the catalogue, not a fixed number', async () => {
    await renderUi(<MushafOfferScreen />);
    expect(screen.getByText('المصحف برواية ورش')).toBeTruthy();
    expect(screen.getByText(`${formatNumber(42, 'ar')} م.ب`)).toBeTruthy();
    expect(screen.queryByText('٤٠ م.ب')).toBeNull();
    expect(screen.getByText('قارئ تجريبي · ورش عن نافع')).toBeTruthy();
  });

  it('hides the size row when the catalogue has no size', async () => {
    pack = state({ sizeBytes: null });
    await renderUi(<MushafOfferScreen />);
    expect(screen.queryByText(ar.reader.mushafOffer.rowSize)).toBeNull();
  });

  it('accept starts the download through the pack', async () => {
    await renderUi(<MushafOfferScreen />);
    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: ar.reader.mushafOffer.accept }));
    });
    expect(pack.download).toHaveBeenCalledTimes(1);
  });

  it('decline records the decline for the session and goes back', async () => {
    await renderUi(<MushafOfferScreen />);
    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: ar.reader.mushafOffer.decline }));
    });
    expect(useMushafOfferStore.getState().declined.warsh).toBe(true);
    expect(router.back).toHaveBeenCalled();
  });

  it('closing before a download declines too', async () => {
    const { unmount } = await renderUi(<MushafOfferScreen />);
    await act(async () => {
      unmount();
    });
    expect(useMushafOfferStore.getState().declined.warsh).toBe(true);
  });

  it('shows the downloading state, and stop returns the pack to cancel', async () => {
    pack = state({ progress: 0.5, status: 'downloading' });
    await renderUi(<MushafOfferScreen />);
    expect(screen.getByText(ar.reader.mushafOffer.titleDownloading)).toBeTruthy();
    expect(screen.getByRole('progressbar').props.accessibilityValue).toEqual({ max: 100, min: 0, now: 50 });
    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: ar.reader.mushafOffer.stop }));
    });
    expect(pack.cancel).toHaveBeenCalledTimes(1);
  });

  it('shows the Wi-Fi wait and a button to download on mobile data', async () => {
    pack = state({ status: 'waiting_wifi' });
    await renderUi(<MushafOfferScreen />);
    expect(screen.getByText(ar.reader.mushafDownload.waitingWifi)).toBeTruthy();
    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: ar.reader.mushafDownload.downloadWithData }));
    });
    expect(pack.download).toHaveBeenCalledWith({ allowCellular: true });
  });

  it('a failed install shows the error and offers a retry', async () => {
    pack = state({ error: 'network', status: 'failed' });
    await renderUi(<MushafOfferScreen />);
    expect(screen.getByText(ar.reader.mushafDownload.error.network)).toBeTruthy();
    expect(screen.getByRole('button', { name: ar.reader.mushafDownload.retry })).toBeTruthy();
  });

  it('goes back once the mushaf is installed', async () => {
    pack = state({ status: 'installed' });
    await renderUi(<MushafOfferScreen />);
    expect(router.back).toHaveBeenCalled();
  });

  it.each([
    ['an unknown key', 'FIXTURE key'],
    ['Hafs', 'hafs'],
    ['al-Duri, which is hidden', 'duri'],
    ['no key', undefined],
  ])('goes back and shows nothing for %s', async (_name, riwayah) => {
    jest.mocked(useLocalSearchParams).mockReturnValue({ reciter: String(RESOURCE_ID), riwayah });
    const { toJSON } = await renderUi(<MushafOfferScreen />);
    expect(router.back).toHaveBeenCalled();
    expect(toJSON()).toBeNull();
  });

  it('renders in English', async () => {
    await renderUi(<MushafOfferScreen />, { locale: 'en' });
    expect(screen.getByRole('button', { name: 'Continue with the Hafs mushaf' })).toBeTruthy();
  });
});
