// The token is cached in module memory, so each test loads a fresh copy of the module (ADR 0132).
import type * as Notifications from 'expo-notifications';

// Placeholder token only: never a real device identifier.
const TOKEN = 'ExponentPushToken[placeholder]';

const mockConstants: { expoConfig: unknown } = { expoConfig: undefined };
jest.mock('expo-constants', () => ({ __esModule: true, default: mockConstants }));
jest.mock('@/features/notifications/channels', () => ({
  NOTIFICATION_CHANNELS: { fiqh: 'fiqh' },
  ensureNotificationChannel: jest.fn(() => Promise.resolve()),
}));

type Loaded = {
  getFiqhPushToken: () => Promise<string | null>;
  notifications: typeof Notifications;
  channels: { ensureNotificationChannel: jest.Mock };
};

function load(): Loaded {
  let loaded: Loaded | undefined;
  jest.isolateModules(() => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const module = require('./getFiqhPushToken') as { getFiqhPushToken: Loaded['getFiqhPushToken'] };
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const notifications = require('expo-notifications') as typeof Notifications;
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const channels = require('@/features/notifications/channels') as Loaded['channels'];
    loaded = { getFiqhPushToken: module.getFiqhPushToken, notifications, channels };
  });
  if (loaded === undefined) {
    throw new Error('getFiqhPushToken did not load');
  }
  return loaded;
}

function mocked(fn: unknown) {
  return fn as jest.Mock;
}

describe('getFiqhPushToken', () => {
  beforeEach(() => {
    mockConstants.expoConfig = { extra: { eas: { projectId: 'project-test' } } };
  });

  it('returns the token when permission is already granted, and asks for nothing more', async () => {
    const { getFiqhPushToken, notifications, channels } = load();
    mocked(notifications.getPermissionsAsync).mockResolvedValue({ granted: true, status: 'granted' });
    mocked(notifications.getExpoPushTokenAsync).mockResolvedValue({ type: 'expo', data: TOKEN });

    expect(await getFiqhPushToken()).toBe(TOKEN);
    expect(notifications.getExpoPushTokenAsync).toHaveBeenCalledWith({ projectId: 'project-test' });
    expect(notifications.requestPermissionsAsync).not.toHaveBeenCalled();
    expect(channels.ensureNotificationChannel).toHaveBeenCalledWith('fiqh');
  });

  it('gets the token first, then asks for permission when the reader has not decided, and returns it when granted', async () => {
    const { getFiqhPushToken, notifications } = load();
    mocked(notifications.getPermissionsAsync).mockResolvedValue({ granted: false, status: 'undetermined' });
    mocked(notifications.getExpoPushTokenAsync).mockResolvedValue({ type: 'expo', data: TOKEN });
    mocked(notifications.requestPermissionsAsync).mockResolvedValue({ granted: true, status: 'granted' });

    expect(await getFiqhPushToken()).toBe(TOKEN);
    expect(notifications.requestPermissionsAsync).toHaveBeenCalledTimes(1);
    expect(mocked(notifications.getExpoPushTokenAsync).mock.invocationCallOrder[0]).toBeLessThan(
      mocked(notifications.requestPermissionsAsync).mock.invocationCallOrder[0] as number,
    );
  });

  it('returns null when the reader refuses the permission the first time', async () => {
    const { getFiqhPushToken, notifications } = load();
    mocked(notifications.getPermissionsAsync).mockResolvedValue({ granted: false, status: 'undetermined' });
    mocked(notifications.getExpoPushTokenAsync).mockResolvedValue({ type: 'expo', data: TOKEN });
    mocked(notifications.requestPermissionsAsync).mockResolvedValue({ granted: false, status: 'denied' });

    expect(await getFiqhPushToken()).toBeNull();
  });

  it('asks nothing and sends nothing when the reader already refused', async () => {
    const { getFiqhPushToken, notifications } = load();
    mocked(notifications.getPermissionsAsync).mockResolvedValue({ granted: false, status: 'denied' });

    expect(await getFiqhPushToken()).toBeNull();
    expect(notifications.getExpoPushTokenAsync).not.toHaveBeenCalled();
    expect(notifications.requestPermissionsAsync).not.toHaveBeenCalled();
  });

  it('asks a never-asked Android 13 phone, reported as denied but askable, once and never again after a refusal', async () => {
    const { getFiqhPushToken, notifications } = load();
    const askable = { granted: false, status: 'denied', canAskAgain: true };
    mocked(notifications.getPermissionsAsync).mockResolvedValue(askable);
    mocked(notifications.getExpoPushTokenAsync).mockResolvedValue({ type: 'expo', data: TOKEN });
    mocked(notifications.requestPermissionsAsync).mockResolvedValue(askable);

    expect(await getFiqhPushToken()).toBeNull();
    expect(await getFiqhPushToken()).toBeNull();
    expect(notifications.requestPermissionsAsync).toHaveBeenCalledTimes(1);
  });

  it('asks for no permission when the token call fails, as on Android builds without Firebase', async () => {
    const { getFiqhPushToken, notifications } = load();
    mocked(notifications.getPermissionsAsync).mockResolvedValue({ granted: false, status: 'undetermined' });
    mocked(notifications.getExpoPushTokenAsync).mockRejectedValue(new Error('no firebase'));

    expect(await getFiqhPushToken()).toBeNull();
    expect(notifications.requestPermissionsAsync).not.toHaveBeenCalled();
  });

  it('gives up after three seconds on a token call that never ends, and clears its timer', async () => {
    jest.useFakeTimers();
    try {
      const { getFiqhPushToken, notifications } = load();
      mocked(notifications.getPermissionsAsync).mockResolvedValue({ granted: false, status: 'undetermined' });
      mocked(notifications.getExpoPushTokenAsync).mockReturnValue(new Promise(() => undefined));

      const result = getFiqhPushToken();
      for (let step = 0; step < 5; step += 1) {
        await jest.advanceTimersByTimeAsync(1000);
      }

      expect(await result).toBeNull();
      expect(notifications.requestPermissionsAsync).not.toHaveBeenCalled();
      expect(jest.getTimerCount()).toBe(0);
    } finally {
      jest.useRealTimers();
    }
  });

  it('keeps a token for the session, so a second call makes no token call', async () => {
    const { getFiqhPushToken, notifications } = load();
    mocked(notifications.getPermissionsAsync).mockResolvedValue({ granted: true, status: 'granted' });
    mocked(notifications.getExpoPushTokenAsync).mockResolvedValue({ type: 'expo', data: TOKEN });

    expect(await getFiqhPushToken()).toBe(TOKEN);
    expect(await getFiqhPushToken()).toBe(TOKEN);
    expect(notifications.getExpoPushTokenAsync).toHaveBeenCalledTimes(1);
  });

  it('sends no token once the reader turns notifications off, even with one kept for the session', async () => {
    const { getFiqhPushToken, notifications } = load();
    mocked(notifications.getPermissionsAsync).mockResolvedValueOnce({ granted: true, status: 'granted' });
    mocked(notifications.getExpoPushTokenAsync).mockResolvedValue({ type: 'expo', data: TOKEN });
    expect(await getFiqhPushToken()).toBe(TOKEN);

    mocked(notifications.getPermissionsAsync).mockResolvedValue({ granted: false, status: 'denied' });
    expect(await getFiqhPushToken()).toBeNull();
  });

  it('returns null without a project id, and makes no token call', async () => {
    const { getFiqhPushToken, notifications } = load();
    mockConstants.expoConfig = {};
    mocked(notifications.getPermissionsAsync).mockResolvedValue({ granted: true, status: 'granted' });

    expect(await getFiqhPushToken()).toBeNull();
    expect(notifications.getExpoPushTokenAsync).not.toHaveBeenCalled();
  });

  it('never throws, even when reading the permission fails', async () => {
    const { getFiqhPushToken, notifications } = load();
    mocked(notifications.getPermissionsAsync).mockRejectedValue(new Error('native failure'));

    await expect(getFiqhPushToken()).resolves.toBeNull();
  });
});
