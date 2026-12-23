import { act, renderHook, waitFor } from '@testing-library/react-native';

import { getInstalledRiwayahText } from './installed-store';
import { openRiwayahText } from './open-pack';
import { ensureRiwayahFont, isRiwayahFontLoaded } from './riwayah-font';
import { useRiwayahTextDownloadStore } from './riwayah-text-download';
import { useRiwayahText } from './useRiwayahText';

jest.mock('./installed-store', () => ({ getInstalledRiwayahText: jest.fn() }));
jest.mock('./open-pack', () => ({ openRiwayahText: jest.fn() }));
jest.mock('./riwayah-font', () => ({ ensureRiwayahFont: jest.fn(), isRiwayahFontLoaded: jest.fn() }));

const installed = getInstalledRiwayahText as jest.Mock;
const open = openRiwayahText as jest.Mock;
const font = ensureRiwayahFont as jest.Mock;
const fontLoaded = isRiwayahFontLoaded as jest.Mock;
const FIXTURE_READER = { key: 'warsh' } as unknown as ReturnType<typeof openRiwayahText>;

beforeEach(() => {
  jest.clearAllMocks();
  installed.mockReturnValue({ version: '1', key: 'warsh' });
  open.mockReturnValue(FIXTURE_READER);
  font.mockResolvedValue(true);
  fontLoaded.mockReturnValue(false);
});

describe('useRiwayahText', () => {
  it('opens nothing and reads nothing for a null key (Hafs)', async () => {
    const hook = await renderHook(() => useRiwayahText(null));

    expect(hook.result.current).toEqual({ status: 'missing', reader: null, numbering: null, fontFamily: null });
    expect(installed).not.toHaveBeenCalled();
    expect(open).not.toHaveBeenCalled();
    expect(font).not.toHaveBeenCalled();
  });

  it('is ready once the installed pack is open and its font is loaded', async () => {
    const hook = await renderHook(() => useRiwayahText('warsh'));

    await waitFor(() => expect(hook.result.current.status).toBe('ready'));
    expect(hook.result.current.reader).toBe(FIXTURE_READER);
    expect(hook.result.current.fontFamily).toBe('KFGQPCWarsh');
  });

  it('gives the ayah numbers from the first render, while the font is still loading', async () => {
    font.mockReturnValue(new Promise(() => undefined));
    const hook = await renderHook(() => useRiwayahText('warsh'));

    expect(hook.result.current).toEqual({ status: 'loading', reader: null, numbering: FIXTURE_READER, fontFamily: null });
  });

  it('is ready on the first render once the font is registered, so a sheet never flashes Hafs', async () => {
    fontLoaded.mockReturnValue(true);
    const statuses: string[] = [];
    await renderHook(() => statuses.push(useRiwayahText('warsh').status));

    expect(new Set(statuses)).toEqual(new Set(['ready']));
  });

  it('stays missing, and does not throw, when the font fails to load', async () => {
    font.mockResolvedValue(false);
    const hook = await renderHook(() => useRiwayahText('warsh'));

    await waitFor(() => expect(hook.result.current.status).toBe('missing'));
    expect(hook.result.current.numbering).toBe(FIXTURE_READER);
    expect(hook.result.current.reader).toBeNull();
  });

  it('is missing, and does not throw, when the pack is corrupt (open returns null)', async () => {
    open.mockReturnValue(null);
    const hook = await renderHook(() => useRiwayahText('warsh'));

    expect(hook.result.current.status).toBe('missing');
    expect(hook.result.current.reader).toBeNull();
    expect(font).not.toHaveBeenCalled();
  });

  it('is missing when nothing is installed', async () => {
    installed.mockReturnValue(undefined);
    const hook = await renderHook(() => useRiwayahText('warsh'));

    expect(hook.result.current.status).toBe('missing');
    expect(open).not.toHaveBeenCalled();
  });

  it('switches to ready in place when a download lands (store revision bump)', async () => {
    installed.mockReturnValue(undefined);
    const hook = await renderHook(() => useRiwayahText('warsh'));
    expect(hook.result.current.status).toBe('missing');

    installed.mockReturnValue({ version: '1', key: 'warsh' });
    await act(async () => {
      useRiwayahTextDownloadStore.getState().bump();
    });

    await waitFor(() => expect(hook.result.current.status).toBe('ready'));
  });
});
