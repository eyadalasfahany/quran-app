// The medium EAS Android builder runs out of memory when Gradle compiles four CPU types at once
// (the new architecture, Skia, and the map library). android/ is generated on the builder, so this
// writes the limit into gradle.properties at prebuild. A store build keeps the two phone CPUs.
const { withGradleProperties, withProjectBuildGradle } = require('expo/config-plugins');

const PHONE_ARCHITECTURES = 'armeabi-v7a,arm64-v8a';
const WORKERS = '2';

// Gradle's workers do not limit Ninja, which starts one C++ compiler per core inside a single task: the 1.0.8 build died
// that way in Skia (17 Dec 2026). A CMake job pool caps the compilers in every native module; linking a large library
// with debug info is as heavy, so links share the same pool.
const NATIVE_JOBS_MARKER = '// taybah: cap C++ compilers';
const NATIVE_JOBS = `
${NATIVE_JOBS_MARKER}
subprojects {
  ['com.android.application', 'com.android.library'].each { id ->
    plugins.withId(id) {
      android {
        defaultConfig {
          externalNativeBuild {
            cmake {
              arguments '-DCMAKE_JOB_POOLS=compile=2', '-DCMAKE_JOB_POOL_COMPILE=compile', '-DCMAKE_JOB_POOL_LINK=compile'
            }
          }
        }
      }
    }
  }
}
`;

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

function capNativeJobs(buildGradle) {
  return buildGradle.includes(NATIVE_JOBS_MARKER) ? buildGradle : buildGradle + NATIVE_JOBS;
}

module.exports = function withAndroidMediumGradle(config) {
  const capped = withProjectBuildGradle(config, (cfg) => {
    cfg.modResults.contents = capNativeJobs(cfg.modResults.contents);
    return cfg;
  });
  return withGradleProperties(capped, (cfg) => {
    applyMediumGradle(cfg.modResults);
    return cfg;
  });
};

module.exports.applyMediumGradle = applyMediumGradle;
module.exports.capNativeJobs = capNativeJobs;
