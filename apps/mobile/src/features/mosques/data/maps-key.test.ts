import Constants from 'expo-constants';
import { Platform } from 'react-native';

import { isMapsKeyMissing } from './maps-key';

jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: { plugins: [] } } }));

const config = Constants as unknown as { expoConfig: { plugins: unknown[] } | null };
const withKey = ['react-native-maps', { androidGoogleMapsApiKey: 'test' }];

describe('isMapsKeyMissing', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    (globalThis as unknown as { __DEV__: boolean }).__DEV__ = true;
  });

  it.each([
    ['android', ['react-native-maps'], true],
    ['android', [withKey], false],
    ['ios', ['react-native-maps'], false],
  ] as const)('on %s with plugins %j is %s', (os, plugins, expected) => {
    jest.replaceProperty(Platform, 'OS', os);
    config.expoConfig = { plugins: [...plugins] };
    expect(isMapsKeyMissing()).toBe(expected);
  });

  it('never hides the map in a release build', () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    config.expoConfig = { plugins: ['react-native-maps'] };
    (globalThis as unknown as { __DEV__: boolean }).__DEV__ = false;
    expect(isMapsKeyMissing()).toBe(false);
  });
});
