const { describe, expect, it } = require('@jest/globals');
const { applyMediumGradle, capNativeJobs } = require('../plugins/with-android-medium-gradle');

describe('medium Android Gradle limits', () => {
  it('keeps the two phone CPUs and runs one Gradle task at a time', () => {
    const properties = applyMediumGradle([
      { type: 'property', key: 'reactNativeArchitectures', value: 'armeabi-v7a,arm64-v8a,x86,x86_64' },
      { type: 'property', key: 'org.gradle.parallel', value: 'true' },
    ]);

    expect(properties).toContainEqual({
      type: 'property',
      key: 'reactNativeArchitectures',
      value: 'armeabi-v7a,arm64-v8a',
    });
    expect(properties).toContainEqual({ type: 'property', key: 'org.gradle.workers.max', value: '1' });
    expect(properties).toContainEqual({ type: 'property', key: 'kotlin.daemon.jvmargs', value: '-Xmx2g' });
    expect(properties).toContainEqual({ type: 'property', key: 'org.gradle.parallel', value: 'true' });
  });

  it('caps the C++ compilers and linkers once, and keeps the generated file', () => {
    const once = capNativeJobs('apply plugin: "expo-root-project"\n');

    expect(once).toContain('apply plugin: "expo-root-project"');
    expect(once).toContain(
      "arguments '-DCMAKE_JOB_POOLS=compile=2', '-DCMAKE_JOB_POOL_COMPILE=compile', '-DCMAKE_JOB_POOL_LINK=compile'",
    );
    expect(capNativeJobs(once)).toBe(once);
  });
});
