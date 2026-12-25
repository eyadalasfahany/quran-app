import { act, renderHook } from '@testing-library/react-native';
import { AppState } from 'react-native';

import { useClockValue } from './useClockValue';

const readDay = (now: Date) => `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;

describe('useClockValue unmount', () => {
  it('unsubscribes from the app state on unmount', async () => {
    const remove = jest.fn();
    jest.spyOn(AppState, 'addEventListener').mockImplementation(() => ({ remove }) as never);

    const view = await renderHook(() => useClockValue(readDay));
    await act(async () => {
      view.unmount();
    });

    expect(remove).toHaveBeenCalledTimes(1);
  });
});
