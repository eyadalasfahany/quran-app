import { act, renderHook, waitFor } from '@testing-library/react-native';

import type { Connection } from '../data/room-session';

import { RECONNECT_SHOW_MS, useDelayedReconnecting } from './useDelayedReconnecting';

describe('useDelayedReconnecting', () => {
  it('shows only after 1.5 s of not being online, and hides at once when back', async () => {
    const hook = await renderHook(({ connection }: { connection: Connection }) => useDelayedReconnecting(connection), {
      initialProps: { connection: 'reconnecting' as const },
    });
    expect(hook.result.current).toBe(false);
    await waitFor(() => expect(hook.result.current).toBe(true), { timeout: RECONNECT_SHOW_MS + 1_000 });
    await act(async () => hook.rerender({ connection: 'online' }));
    expect(hook.result.current).toBe(false);
  });

  it('never shows when the connection is online from the start', async () => {
    const hook = await renderHook(() => useDelayedReconnecting('online'));
    await act(async () => undefined);
    expect(hook.result.current).toBe(false);
  });
});
