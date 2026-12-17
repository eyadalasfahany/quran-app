// The medium EAS Android builder runs out of memory when Gradle compiles four CPU types at once
// (the new architecture, Skia, and the map library). android/ is generated on the builder, so this
// writes the limit into gradle.properties at prebuild. A store build keeps the two phone CPUs.
const { withGradleProperties } = require('expo/config-plugins');

const PHONE_ARCHITECTURES = 'armeabi-v7a,arm64-v8a';
const WORKERS = '2';

function setProperty(properties, key, value) {
  const existing = properties.find((item) => item.type === 'property' && item.key === key);
  if (existing) {
    existing.value = value;
    return properties;
  }
  properties.push({ type: 'property', key, value });
  return properties;
}

function applyMediumGradle(properties) {
  setProperty(properties, 'reactNativeArchitectures', PHONE_ARCHITECTURES);
  setProperty(properties, 'org.gradle.workers.max', WORKERS);
  return properties;
}

module.exports = function withAndroidMediumGradle(config) {
  return withGradleProperties(config, (cfg) => {
    applyMediumGradle(cfg.modResults);
    return cfg;
  });
};

module.exports.applyMediumGradle = applyMediumGradle;
