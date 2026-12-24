import { isPublicRoomsLive, PUBLIC_ROOMS_POLL_MS, startingAppState } from './public-rooms-polling';

describe('public rooms polling', () => {
  it('asks only while focused and the app is in front', () => {
    expect(isPublicRoomsLive(true, 'active')).toBe(true);
    expect(isPublicRoomsLive(false, 'active')).toBe(false);
    expect(isPublicRoomsLive(true, 'background')).toBe(false);
    expect(isPublicRoomsLive(true, 'inactive')).toBe(false);
  });

  it('asks every 5 seconds', () => {
    expect(PUBLIC_ROOMS_POLL_MS).toBe(5_000);
  });

  it('starts as in front unless the app is already in the background', () => {
    expect(startingAppState(undefined)).toBe('active');
    expect(startingAppState(null)).toBe('active');
    expect(startingAppState('active')).toBe('active');
    expect(startingAppState('background')).toBe('background');
    expect(startingAppState('inactive')).toBe('inactive');
  });
});
