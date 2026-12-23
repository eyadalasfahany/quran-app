import { act, renderHook } from '@testing-library/react-native';

import { ROUTE_SETTLE_MS, useRouteSettled } from './useRouteSettled';

const HOME = ['(main)', '(home)'];
const PLAYER = ['player'];

async function wait(ms: number) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
}

describe('useRouteSettled', () => {
  beforeEach(() => jest.useFakeTimers());

  it('is settled on the route it mounts on', async () => {
    const { result } = await renderHook(() => useRouteSettled(HOME));
    expect(result.current).toBe(true);
  });

  it('waits after a route change, and starts again when the route changes during the wait', async () => {
    const { result, rerender } = await renderHook(({ route }: { route: string[] }) => useRouteSettled(route), {
      initialProps: { route: HOME },
    });

    await rerender({ route: PLAYER });
    expect(result.current).toBe(false);
    await wait(ROUTE_SETTLE_MS - 1);

    // Back on the first route before the wait ended: the player is still being removed.
    await rerender({ route: HOME });
    expect(result.current).toBe(false);
    await wait(ROUTE_SETTLE_MS - 1);
    expect(result.current).toBe(false);
    await wait(1);
    expect(result.current).toBe(true);
  });
});
