import { act, renderHook } from '@testing-library/react-native';

import { roomPreview } from '../__fixtures__/screen-harness';
import { listPublicRooms } from '../api';
import { RoomError } from '../room-error';
import { PUBLIC_ROOMS_POLL_MS } from './public-rooms-polling';
import { usePublicRooms } from './usePublicRooms';

jest.mock('../api');

const pass = (ms: number) =>
  act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });

describe('usePublicRooms', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.mocked(listPublicRooms).mockReset();
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it('asks at once and on every poll, and keeps the list when one try fails', async () => {
    const room = roomPreview({ visibility: 'public' }).room as never;
    jest.mocked(listPublicRooms).mockResolvedValueOnce([room]).mockRejectedValueOnce(new RoomError('offline')).mockResolvedValue([]);
    const { result } = await renderHook(() => usePublicRooms(true));
    await pass(0);
    expect(result.current).toMatchObject({ rooms: [room], status: 'ready', failure: null });
    await pass(PUBLIC_ROOMS_POLL_MS);
    expect(result.current).toMatchObject({ rooms: [room], status: 'error', failure: 'offline' });
    await pass(PUBLIC_ROOMS_POLL_MS);
    expect(result.current).toMatchObject({ rooms: [], status: 'ready', failure: null });
  });

  it('asks nothing while the screen is not in front', async () => {
    await renderHook(() => usePublicRooms(false));
    await pass(PUBLIC_ROOMS_POLL_MS * 2);
    expect(listPublicRooms).not.toHaveBeenCalled();
  });
});
