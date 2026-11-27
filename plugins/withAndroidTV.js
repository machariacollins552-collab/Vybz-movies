// Lets the same APK install on Android TV: adds the Leanback launcher category
// and marks touchscreen as optional so TV devices (D-pad only) are not filtered out.
const { withAndroidManifest } = require('expo/config-plugins');

module.exports = function withAndroidTV(config) {
  return withAndroidManifest(config, (cfg) => {
    const manifest = cfg.modResults.manifest;
    manifest['uses-feature'] = manifest['uses-feature'] || [];
    const addFeature = (name, required) => {
      const exists = manifest['uses-feature'].some((f) => f.$ && f.$['android:name'] === name);
      if (!exists) {
        manifest['uses-feature'].push({
          $: { 'android:name': name, 'android:required': String(required) },
        });
      }
    };
    addFeature('android.software.leanback', false);
    addFeature('android.hardware.touchscreen', false);

    const app = manifest.application && manifest.application[0];
    const activities = (app && app.activity) || [];
    const main = activities.find((a) => a.$ && a.$['android:name'] === '.MainActivity');
    if (main) {
      const filters = main['intent-filter'] || [];
      const launcher = filters.find(
        (f) =>
          Array.isArray(f.category) &&
          f.category.some((c) => c.$['android:name'] === 'android.intent.category.LAUNCHER')
      );
      if (
        launcher &&
        !launcher.category.some(
          (c) => c.$['android:name'] === 'android.intent.category.LEANBACK_LAUNCHER'
        )
      ) {
        launcher.category.push({
          $: { 'android:name': 'android.intent.category.LEANBACK_LAUNCHER' },
        });
      }
    }
    return cfg;
  });
};
