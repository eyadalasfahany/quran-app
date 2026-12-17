const { describe, expect, it } = require('@jest/globals');
const { applyMediumGradle } = require('../plugins/with-android-medium-gradle');

describe('medium Android Gradle limits', () => {
  it('keeps the two phone CPUs and caps workers at two', () => {
    const properties = applyMediumGradle([
      { type: 'property', key: 'reactNativeArchitectures', value: 'armeabi-v7a,arm64-v8a,x86,x86_64' },
      { type: 'property', key: 'org.gradle.parallel', value: 'true' },
    ]);

    expect(properties).toContainEqual({
      type: 'property',
      key: 'reactNativeArchitectures',
      value: 'armeabi-v7a,arm64-v8a',
    });
    expect(properties).toContainEqual({ type: 'property', key: 'org.gradle.workers.max', value: '2' });
    expect(properties).toContainEqual({ type: 'property', key: 'org.gradle.parallel', value: 'true' });
  });
});
