/**
 * Expo config plugin: give the generated Gradle build enough memory and build
 * only the architectures real field phones use.
 *
 * `expo prebuild` regenerates android/ from scratch, so gradle.properties cannot
 * be edited and committed — it has to be re-applied on every prebuild.
 */

const { withGradleProperties } = require('expo/config-plugins');

const PROPERTIES = {
  'org.gradle.jvmargs':
    '-Xmx4096m -XX:MaxMetaspaceSize=1024m -XX:+HeapDumpOnOutOfMemoryError -Dfile.encoding=UTF-8',

  // Real Android phones only. The x86 emulator images are not deployed and cost
  // build time and APK size. A local emulator run can lift the filter:
  //   ./gradlew assembleDebug -PreactNativeArchitectures=x86_64
  reactNativeArchitectures: 'armeabi-v7a,arm64-v8a',
};

function withBuildTuning(config) {
  return withGradleProperties(config, (cfg) => {
    for (const [key, value] of Object.entries(PROPERTIES)) {
      const existing = cfg.modResults.find(
        (item) => item.type === 'property' && item.key === key,
      );
      // Set, not appended: the template ships its own jvmargs, and a duplicate
      // key would leave which one wins up to file order.
      if (existing) existing.value = value;
      else cfg.modResults.push({ type: 'property', key, value });
    }
    return cfg;
  });
}

module.exports = withBuildTuning;
