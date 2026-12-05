// Dev preview, design pending approval (ADR 0106, frames in screens/frames/fiqh).
import type { ReactNode } from 'react';

import { isFiqhPreviewEnabled } from '@/core/dev/fiqh-preview';

import { renderUi } from '../jest/render-ui';

import FiqhRoute from '../app/(main)/(fiqh)/index';

const mockRedirect = jest.fn((_props: { href: string }) => null);

jest.mock('expo-router', () => ({
  Redirect: (props: { href: string }) => mockRedirect(props),
}));
jest.mock('@/core/dev/fiqh-preview', () => ({ isFiqhPreviewEnabled: jest.fn(() => true) }));
jest.mock('@/features/fiqh/screens/FiqhAskScreen', () => {
  const { Text } = jest.requireActual<typeof import('react-native')>('react-native');
  return { FiqhAskScreen: (): ReactNode => <Text>fiqh-screen-stub</Text> };
});

describe('the fiqh tab route (ADR 0106)', () => {
  beforeEach(() => {
    mockRedirect.mockClear();
  });

  it('renders the ask screen in a development build', async () => {
    (isFiqhPreviewEnabled as jest.Mock).mockReturnValue(true);
    const view = await renderUi(<FiqhRoute />);

    expect(view.getByText('fiqh-screen-stub')).toBeOnTheScreen();
    expect(mockRedirect).not.toHaveBeenCalled();
  });

  it('redirects home when the preview is off', async () => {
    (isFiqhPreviewEnabled as jest.Mock).mockReturnValue(false);
    await renderUi(<FiqhRoute />);

    expect(mockRedirect).toHaveBeenCalledWith({ href: '/(main)/(home)' });
  });
});
