// Production fiqh tab (ADR 0107), frames in screens/frames/fiqh. Off on the server: the unavailable state (ADR 0116).
import type { ReactNode } from 'react';
import { act, fireEvent, waitFor } from '@testing-library/react-native';

import { renderUi } from '../jest/render-ui';
import { getFiqhStatus } from '@/features/fiqh/api/fiqh-api';
import { useFiqhStatusStore } from '@/features/fiqh/status/store';

import FiqhRoute from '../app/(main)/(fiqh)/index';

jest.mock('react-native-safe-area-context', () => {
  const actual = jest.requireActual<typeof import('react-native-safe-area-context')>('react-native-safe-area-context');
  return { ...actual, useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 0 }) };
});
jest.mock('@/features/fiqh/api/fiqh-api', () => ({
  getFiqhStatus: jest.fn(),
}));
jest.mock('@/features/fiqh/screens/FiqhAskScreen', () => {
  const { Text: RNText } = jest.requireActual<typeof import('react-native')>('react-native');
  return { FiqhAskScreen: (): ReactNode => <RNText>fiqh-screen-stub</RNText> };
});

const mockGetFiqhStatus = jest.mocked(getFiqhStatus);

describe('the fiqh tab route (ADR 0107, ADR 0116)', () => {
  beforeEach(() => {
    mockGetFiqhStatus.mockReset();
    useFiqhStatusStore.getState().setEnabled(true);
  });

  it('renders the ask screen when the store is enabled', async () => {
    useFiqhStatusStore.getState().setEnabled(true);
    const view = await renderUi(<FiqhRoute />);

    expect(view.getByText('fiqh-screen-stub')).toBeOnTheScreen();
    expect(view.queryByTestId('fiqh-unavailable')).not.toBeOnTheScreen();
  });

  it('shows the unavailable state instead of redirecting when the store is disabled', async () => {
    useFiqhStatusStore.getState().setEnabled(false);
    const view = await renderUi(<FiqhRoute />);

    expect(view.getByTestId('fiqh-unavailable')).toBeOnTheScreen();
    expect(view.queryByText('fiqh-screen-stub')).not.toBeOnTheScreen();
  });

  it('flips to the ask screen when a retry finds the assistant on', async () => {
    useFiqhStatusStore.getState().setEnabled(false);
    mockGetFiqhStatus.mockResolvedValue(true);
    const view = await renderUi(<FiqhRoute />);

    await act(async () => {
      fireEvent.press(view.getByTestId('fiqh-unavailable-retry'));
    });

    await waitFor(() => expect(view.getByText('fiqh-screen-stub')).toBeOnTheScreen());
    expect(mockGetFiqhStatus).toHaveBeenCalledTimes(1);
    expect(useFiqhStatusStore.getState().enabled).toBe(true);
  });

  it('stays on the unavailable state when the retry still finds it off', async () => {
    useFiqhStatusStore.getState().setEnabled(false);
    mockGetFiqhStatus.mockResolvedValue(false);
    const view = await renderUi(<FiqhRoute />);

    await act(async () => {
      fireEvent.press(view.getByTestId('fiqh-unavailable-retry'));
    });

    await waitFor(() => expect(mockGetFiqhStatus).toHaveBeenCalledTimes(1));
    expect(view.getByTestId('fiqh-unavailable')).toBeOnTheScreen();
  });

  it('stays on the unavailable state when the status request fails (null)', async () => {
    useFiqhStatusStore.getState().setEnabled(false);
    mockGetFiqhStatus.mockResolvedValue(null);
    const view = await renderUi(<FiqhRoute />);

    await act(async () => {
      fireEvent.press(view.getByTestId('fiqh-unavailable-retry'));
    });

    await waitFor(() => expect(mockGetFiqhStatus).toHaveBeenCalledTimes(1));
    expect(view.getByTestId('fiqh-unavailable')).toBeOnTheScreen();
    expect(useFiqhStatusStore.getState().enabled).toBe(false);
  });
});
