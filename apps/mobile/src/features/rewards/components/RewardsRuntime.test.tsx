import { act, render } from '@testing-library/react-native';

import { startRewards } from '../state/runtime';
import { RewardsRuntime } from './RewardsRuntime';

jest.mock('../state/runtime', () => ({ startRewards: jest.fn() }));

const startMock = startRewards as jest.MockedFunction<typeof startRewards>;

describe('RewardsRuntime', () => {
  let stop: jest.Mock;

  beforeEach(() => {
    stop = jest.fn();
    startMock.mockReset();
    startMock.mockReturnValue(stop);
  });

  it('renders nothing', async () => {
    const screen = await render(<RewardsRuntime enabled={false} />);
    expect(screen.toJSON()).toBeNull();
  });

  it('starts the runtime once it is enabled, and stops it on unmount', async () => {
    const screen = await render(<RewardsRuntime enabled />);
    expect(startMock).toHaveBeenCalledTimes(1);
    expect(stop).not.toHaveBeenCalled();
    await act(async () => {
      screen.unmount();
    });
    expect(stop).toHaveBeenCalledTimes(1);
  });

  it('does not start while disabled, and stops when it is disabled again', async () => {
    const screen = await render(<RewardsRuntime enabled={false} />);
    expect(startMock).not.toHaveBeenCalled();

    await screen.rerender(<RewardsRuntime enabled />);
    expect(startMock).toHaveBeenCalledTimes(1);

    await screen.rerender(<RewardsRuntime enabled={false} />);
    expect(stop).toHaveBeenCalledTimes(1);
  });
});
