const { withAndroidManifest } = require('expo/config-plugins');
const { copyFileSync, mkdirSync } = require('node:fs');
const { join } = require('node:path');

module.exports = config => withAndroidManifest(config, settings => {
  const res = join(settings.modRequest.platformProjectRoot, 'app/src/main/res/drawable');
  mkdirSync(res, { recursive: true });
  copyFileSync(join(__dirname, '../assets/training_mark.xml'), join(res, 'training_mark.xml'));
  const app = settings.modResults.manifest.application[0].$;
  app['android:icon'] = app['android:roundIcon'] = '@drawable/training_mark';
  return settings;
});
