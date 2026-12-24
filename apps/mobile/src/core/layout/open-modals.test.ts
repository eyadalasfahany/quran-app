import { act, renderHook } from '@testing-library/react-native';

import { MODAL_SETTLE_MS, useModalPresence, useModalsSettled } from './open-modals';

async function wait(ms: number) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
}

describe('useModalsSettled', () => {
  beforeEach(() => jest.useFakeTimers());

  it('waits while any modal is open, and for a moment after the last one closes', async () => {
    const settled = await renderHook(() => useModalsSettled());
    expect(settled.result.current).toBe(true);

    const first = await renderHook(({ open }: { open: boolean }) => useModalPresence(open), { initialProps: { open: true } });
    const second = await renderHook(() => useModalPresence(true));
    expect(settled.result.current).toBe(false);

    await first.rerender({ open: false });
    await wait(MODAL_SETTLE_MS);
    expect(settled.result.current).toBe(false);

    // Unmounted while still open: it no longer counts.
    await second.unmount();
    await wait(MODAL_SETTLE_MS - 1);
    expect(settled.result.current).toBe(false);
    await wait(1);
    expect(settled.result.current).toBe(true);
  });
});
