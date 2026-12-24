import { renderHook } from '@testing-library/react-native';
import { router } from 'expo-router';

import { useLeaveRooms } from './useLeaveRooms';

let mockNames: string[] = [];
jest.mock('expo-router', () => ({
  router: { dismissTo: jest.fn(), dismissAll: jest.fn() },
  useNavigation: () => ({ getState: () => ({ routes: mockNames.map((name) => ({ name })) }) }),
}));

async function leaveFrom(names: string[]): Promise<void> {
  jest.clearAllMocks();
  mockNames = names;
  const { result } = await renderHook(() => useLeaveRooms());
  result.current();
}

describe('useLeaveRooms', () => {
  it('goes back to the quiz home or the hub that opened the game, past the screens between', async () => {
    await leaveFrom(['(main)', 'quiz/index', 'quiz/rooms/find', 'quiz/rooms/room']);
    expect(router.dismissTo).toHaveBeenCalledWith('/quiz');
    await leaveFrom(['(main)', 'quiz/rooms/index', 'quiz/rooms/room']);
    expect(router.dismissTo).toHaveBeenCalledWith('/quiz/rooms');
  });

  it('goes back to the tabs when Home or a link opened it', async () => {
    await leaveFrom(['(main)', 'quiz/rooms/find', 'quiz/rooms/room']);
    expect(router.dismissAll).toHaveBeenCalledTimes(1);
    expect(router.dismissTo).not.toHaveBeenCalled();
  });

  it('opens the quiz home when nothing is under the room', async () => {
    await leaveFrom(['quiz/rooms/room']);
    expect(router.dismissTo).toHaveBeenCalledWith('/quiz');
  });
});
