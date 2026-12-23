import { nativeSeparateTab } from './native-separate-tab';

describe('nativeSeparateTab', () => {
  describe('iOS versions', () => {
    it('returns null for iOS below 26.1', () => {
      expect(nativeSeparateTab('ios', '18.4')).toBe(null);
      expect(nativeSeparateTab('ios', '26')).toBe(null);
      expect(nativeSeparateTab('ios', '26.0')).toBe(null);
    });

    it('returns search for iOS 26.1 to 26.x', () => {
      expect(nativeSeparateTab('ios', '26.1')).toBe('search');
      expect(nativeSeparateTab('ios', '26.4')).toBe('search');
      expect(nativeSeparateTab('ios', '26.99')).toBe('search');
    });

    it('returns prominent for iOS 27+', () => {
      expect(nativeSeparateTab('ios', '27.0')).toBe('prominent');
      expect(nativeSeparateTab('ios', '28.1')).toBe('prominent');
    });
  });

  describe('Android and other platforms', () => {
    it('returns null for Android any version', () => {
      expect(nativeSeparateTab('android', '12.0')).toBe(null);
      expect(nativeSeparateTab('android', 'any')).toBe(null);
    });
  });
});
