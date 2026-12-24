import { act, fireEvent, screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';
import { useSocketCheck } from '../data/hooks/useSocketCheck';

import { SocketCheckScreen } from './SocketCheckScreen';

jest.mock('expo-router', () => ({ useRouter: () => ({ back: jest.fn() }) }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 0 }) }));
jest.mock('../data/hooks/useSocketCheck', () => ({ useSocketCheck: jest.fn() }));

function checkState(overrides: Record<string, unknown> = {}) {
  return {
    socketState: 'idle',
    running: false,
    stats: { received: 2, expected: 3, missing: [2], delayP50: 4, delayP95: 9, delayMax: 12 },
    reconnectMs: null as number | null,
    ping: { answered: [] as number[], failed: 0, total: 10, medianMs: null as number | null, measuring: false },
    connect: jest.fn(),
    disconnect: jest.fn(),
    measure: jest.fn(),
    ...overrides,
  };
}

function useCheck(overrides: Record<string, unknown> = {}) {
  const check = checkState(overrides);
  jest.mocked(useSocketCheck).mockReturnValue(check as never);
  return check;
}

describe('SocketCheckScreen', () => {
  it('shows the stats of the run in Arabic', async () => {
    useCheck();
    await renderUi(<SocketCheckScreen />);
    expect(screen.getByText('الأحداث المستلمة')).toBeTruthy();
    expect(screen.getByText('٢ من ٣')).toBeTruthy();
  });

  it('starts the check when idle, once a key is typed', async () => {
    const check = useCheck();
    await renderUi(<SocketCheckScreen />);
    await act(async () => {
      fireEvent.changeText(screen.getByTestId('socket-check-key-input'), 'key-1');
    });
    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'اتصال' }));
    });
    expect(check.connect).toHaveBeenCalledTimes(1);
  });

  it('offers disconnect and measure while running', async () => {
    const check = useCheck({ socketState: 'connected', running: true });
    await renderUi(<SocketCheckScreen />);
    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'قطع الاتصال' }));
    });
    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'قياس زمن الذهاب والعودة (١٠ مرات)' }));
    });
    expect(check.disconnect).toHaveBeenCalledTimes(1);
    expect(check.measure).toHaveBeenCalledTimes(1);
  });
});
