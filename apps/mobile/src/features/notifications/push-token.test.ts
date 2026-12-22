import * as Notifications from 'expo-notifications';

import { readExpoPushToken } from './push-token';

const mockConstants: { expoConfig: unknown } = { expoConfig: undefined };
// A getter: the import above runs before this file's `const`, so the mock reads it lazily.
jest.mock('expo-constants', () => ({
  __esModule: true,
  default: {
    get expoConfig() {
      return mockConstants.expoConfig;
    },
  },
}));

describe('readExpoPushToken', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockConstants.expoConfig = { extra: { eas: { projectId: 'project-test' } } };
  });

  it('returns the token for the project, without asking for permission', async () => {
    (Notifications.getExpoPushTokenAsync as jest.Mock).mockResolvedValue({ type: 'expo', data: 'ExponentPushToken[t]' });

    expect(await readExpoPushToken()).toBe('ExponentPushToken[t]');
    expect(Notifications.getExpoPushTokenAsync).toHaveBeenCalledWith({ projectId: 'project-test' });
    expect(Notifications.requestPermissionsAsync).not.toHaveBeenCalled();
  });

  it('returns null without a project id, and makes no token call', async () => {
    mockConstants.expoConfig = {};

    expect(await readExpoPushToken()).toBeNull();
    expect(Notifications.getExpoPushTokenAsync).not.toHaveBeenCalled();
  });

  it('returns null when the token call fails', async () => {
    (Notifications.getExpoPushTokenAsync as jest.Mock).mockRejectedValue(new Error('no push'));

    expect(await readExpoPushToken()).toBeNull();
  });
});
