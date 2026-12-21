import { useSvgMushafPack } from '@/core/mushaf-pack/useSvgMushafPack';
import { renderHook } from '@testing-library/react-native';

import { usePlayerRiwayahKey } from './usePlayerRiwayahKey';
import { usePlayingRiwayah } from './usePlayingRiwayah';

jest.mock('./usePlayerRiwayahKey', () => ({ usePlayerRiwayahKey: jest.fn() }));
jest.mock('@/core/mushaf-pack/useSvgMushafPack', () => ({ useSvgMushafPack: jest.fn() }));

function pack(status: string) {
  return { status } as ReturnType<typeof useSvgMushafPack>;
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(usePlayerRiwayahKey).mockReturnValue('warsh');
});

describe('usePlayingRiwayah', () => {
  it('is null until the riwayah pack is installed', async () => {
    jest.mocked(useSvgMushafPack).mockReturnValue(pack('absent'));
    const { result } = await renderHook(() => usePlayingRiwayah());
    expect(result.current).toBeNull();
  });

  it('is the riwayah once its pack is installed', async () => {
    jest.mocked(useSvgMushafPack).mockReturnValue(pack('installed'));
    const { result } = await renderHook(() => usePlayingRiwayah());
    expect(result.current).toBe('warsh');
  });

  it('is null for a reciter with no riwayah, whatever the pack says', async () => {
    jest.mocked(usePlayerRiwayahKey).mockReturnValue(null);
    jest.mocked(useSvgMushafPack).mockReturnValue(pack('installed'));
    const { result } = await renderHook(() => usePlayingRiwayah());
    expect(result.current).toBeNull();
  });
});
