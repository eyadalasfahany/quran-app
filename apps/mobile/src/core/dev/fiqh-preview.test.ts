// Dev preview, design pending approval (ADR 0106, frames in screens/frames/fiqh).
import Constants from 'expo-constants';

import { isFiqhPreviewEnabled } from './fiqh-preview';

jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: {} } }));

const constants = Constants as unknown as { expoConfig: { extra?: { appVariant?: string } } };

describe('isFiqhPreviewEnabled', () => {
  const dev = (globalThis as { __DEV__?: boolean }).__DEV__;

  afterEach(() => {
    (globalThis as { __DEV__?: boolean }).__DEV__ = dev;
    constants.expoConfig = {};
  });

  it('is on in a development build', () => {
    (globalThis as { __DEV__?: boolean }).__DEV__ = true;
    constants.expoConfig = { extra: { appVariant: 'development' } };

    expect(isFiqhPreviewEnabled()).toBe(true);
  });

  it('is off in a production variant, even with __DEV__', () => {
    (globalThis as { __DEV__?: boolean }).__DEV__ = true;
    constants.expoConfig = { extra: { appVariant: 'production' } };

    expect(isFiqhPreviewEnabled()).toBe(false);
  });

  it('is off in a release bundle, even for the development variant', () => {
    (globalThis as { __DEV__?: boolean }).__DEV__ = false;
    constants.expoConfig = { extra: { appVariant: 'development' } };

    expect(isFiqhPreviewEnabled()).toBe(false);
  });

  it('is off when the variant is missing', () => {
    (globalThis as { __DEV__?: boolean }).__DEV__ = true;

    expect(isFiqhPreviewEnabled()).toBe(false);
  });
});
