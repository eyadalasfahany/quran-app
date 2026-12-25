import { act, renderHook } from '@testing-library/react-native';

import { useClockValue } from './useClockValue';

const readDay = (now: Date) => `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;

describe('useClockValue', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date(2026, 11, 17, 23, 58, 0) });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('rolls over midnight by advancing timers alone, with no rerender', async () => {
    const view = await renderHook(() => useClockValue(readDay));
    expect(view.result.current).toBe('2026-12-17');

    act(() => {
      jest.advanceTimersByTime(3 * 60_000);
    });

    expect(view.result.current).toBe('2026-12-18');
    view.unmount();
  });

  it('does not rerender while the value is unchanged', async () => {
    let renders = 0;
    const view = await renderHook(() => {
      renders += 1;
      return useClockValue(readDay);
    });
    const afterMount = renders;

    act(() => {
      jest.advanceTimersByTime(10 * 60_000);
    });

    expect(renders).toBe(afterMount);
    view.unmount();
  });
});
