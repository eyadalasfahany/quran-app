import { act, renderHook } from '@testing-library/react-native';

import { MODAL_SETTLE_MS } from '@/core/layout/open-modals';

import { useFirstTimeHowTo } from './useFirstTimeHowTo';

const mockTake = jest.fn<boolean, []>();
jest.mock('../data/how-to-store', () => ({
  takeFirstTimeHowTo: () => mockTake(),
}));

// The screen is focused unless a test says otherwise: a push in progress or a screen behind another is not focused.
let mockFocused = true;
jest.mock('expo-router', () => ({
  useIsFocused: () => mockFocused,
}));

async function advance(ms: number) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
}

beforeEach(() => {
  jest.useFakeTimers();
  mockTake.mockReset();
  mockFocused = true;
});

afterEach(() => {
  jest.useRealTimers();
});

describe('useFirstTimeHowTo', () => {
  it('waits for the push to settle, then opens the how-to once, and takes the first-time mark', async () => {
    mockTake.mockReturnValue(true);
    const open = jest.fn();
    await renderHook(() => useFirstTimeHowTo(open));
    await advance(MODAL_SETTLE_MS - 1);
    expect(mockTake).not.toHaveBeenCalled();
    expect(open).not.toHaveBeenCalled();

    await advance(1);
    expect(mockTake).toHaveBeenCalledTimes(1);
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('never opens again: a phone that has seen it is told so and nothing opens', async () => {
    mockTake.mockReturnValue(false);
    const open = jest.fn();
    await renderHook(() => useFirstTimeHowTo(open));
    await advance(MODAL_SETTLE_MS * 2);
    expect(mockTake).toHaveBeenCalledTimes(1);
    expect(open).not.toHaveBeenCalled();
  });

  it('opens once across two screens: the second finds it seen', async () => {
    mockTake.mockReturnValueOnce(true).mockReturnValueOnce(false);
    const open = jest.fn();
    await renderHook(() => useFirstTimeHowTo(open));
    await renderHook(() => useFirstTimeHowTo(open));
    await advance(MODAL_SETTLE_MS);
    expect(mockTake).toHaveBeenCalledTimes(2);
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('does nothing when it is unmounted before the push has settled', async () => {
    mockTake.mockReturnValue(true);
    const open = jest.fn();
    const hook = await renderHook(() => useFirstTimeHowTo(open));
    await advance(MODAL_SETTLE_MS - 100);
    await act(async () => {
      hook.unmount();
    });
    await advance(MODAL_SETTLE_MS * 2);
    expect(mockTake).not.toHaveBeenCalled();
    expect(open).not.toHaveBeenCalled();
  });

  it('waits while the screen is not focused, and opens once it is focused and has settled', async () => {
    mockTake.mockReturnValue(true);
    const open = jest.fn();
    mockFocused = false;
    const hook = await renderHook(() => useFirstTimeHowTo(open));
    await advance(MODAL_SETTLE_MS * 2);
    expect(mockTake).not.toHaveBeenCalled();

    mockFocused = true;
    await act(async () => {
      hook.rerender({});
    });
    await advance(MODAL_SETTLE_MS);
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('does not open when the screen loses focus before the push settles', async () => {
    mockTake.mockReturnValue(true);
    const open = jest.fn();
    const hook = await renderHook(() => useFirstTimeHowTo(open));
    await advance(MODAL_SETTLE_MS - 100);
    mockFocused = false;
    await act(async () => {
      hook.rerender({});
    });
    await advance(MODAL_SETTLE_MS * 2);
    expect(mockTake).not.toHaveBeenCalled();
    expect(open).not.toHaveBeenCalled();
  });

  it('opens the latest callback when the screen gives a new one before the push settles', async () => {
    mockTake.mockReturnValue(true);
    const first = jest.fn();
    const second = jest.fn();
    const hook = await renderHook(({ open }: { open: () => void }) => useFirstTimeHowTo(open), { initialProps: { open: first } });
    await act(async () => {
      hook.rerender({ open: second });
    });
    await advance(MODAL_SETTLE_MS);
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });
});
