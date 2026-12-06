// Production fiqh tab (ADR 0107), frames in screens/frames/fiqh.
import type { ReactNode } from 'react';

import { renderUi } from '../jest/render-ui';
import { useFiqhStatusStore } from '@/features/fiqh/status/store';

import FiqhRoute from '../app/(main)/(fiqh)/index';

const mockRedirect = jest.fn((_props: { href: string }) => null);

jest.mock('expo-router', () => ({
  Redirect: (props: { href: string }) => mockRedirect(props),
}));
jest.mock('@/features/fiqh/screens/FiqhAskScreen', () => {
  const { Text } = jest.requireActual<typeof import('react-native')>('react-native');
  return { FiqhAskScreen: (): ReactNode => <Text>fiqh-screen-stub</Text> };
});

describe('the fiqh tab route (ADR 0107)', () => {
  beforeEach(() => {
    mockRedirect.mockClear();
    useFiqhStatusStore.getState().setEnabled(true);
  });

  it('renders the ask screen when the store is enabled', async () => {
    useFiqhStatusStore.getState().setEnabled(true);
    const view = await renderUi(<FiqhRoute />);

    expect(view.getByText('fiqh-screen-stub')).toBeOnTheScreen();
    expect(mockRedirect).not.toHaveBeenCalled();
  });

  it('redirects home when the store is disabled', async () => {
    useFiqhStatusStore.getState().setEnabled(false);
    await renderUi(<FiqhRoute />);

    expect(mockRedirect).toHaveBeenCalledWith({ href: '/(main)/(home)' });
  });
});
