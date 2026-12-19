// Make a standalone Android test build without changing the app or starting Metro.
import { execFileSync } from 'node:child_process';
import { copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const qa = process.argv.includes('--qa');
const offline = qa && !process.argv.includes('--online');
const noOcr = process.argv.includes('--no-ocr');
if (noOcr && !qa) throw new Error('Use --no-ocr only with a QA build');
const windows = process.platform === 'win32';
const client = resolve(import.meta.dirname, '..');
const env = { ...process.env, CI: '1', EXPO_NO_TELEMETRY: '1' };
env.EXPO_PUBLIC_LOCAL_ONLY = offline ? '1' : '0';
if (windows) {
  env.ANDROID_HOME ||= env.ANDROID_SDK_ROOT || join(env.LOCALAPPDATA, 'Android', 'Sdk');
  env.JAVA_HOME ||= join(env.ProgramFiles, 'Android', 'Android Studio', 'jbr');
}

function build() {
  const temp = mkdtempSync(join(tmpdir(), 'ps-apk-'));
  console.log('Temporary Android project:', temp);
  // A prebuild can rewrite package.json. Build a copy using the locked dependencies.
  for (const name of ['App.js', 'index.js', 'app.json', 'package.json', 'package-lock.json', 'src', 'modules']) {
    cpSync(join(client, name), join(temp, name), { recursive: true,
      filter: file => !/[\\/](build|\.cxx|node_modules)$/.test(file) });
  }
  // A separate app ID keeps test entries out of the user's real diary.
  if (qa) {
    const file = join(temp, 'app.json');
    const config = JSON.parse(readFileSync(file, 'utf8'));
    config.expo.name = 'PlateStack QA';
    config.expo.android.package = 'com.saeedbabai.platestack.qa';
    config.expo.android.allowBackup = false;
    config.expo.android.blockedPermissions = ['android.permission.SYSTEM_ALERT_WINDOW'];
    if (offline) config.expo.android.blockedPermissions.push('android.permission.INTERNET');
    writeFileSync(file, JSON.stringify(config, null, 2));
  }
  const options = { cwd: temp, env, stdio: 'inherit' };
  execFileSync(process.execPath, [env.npm_execpath, 'ci', '--prefer-offline', '--no-fund', '--no-audit'], options);
  execFileSync(process.execPath, ['node_modules/expo/bin/cli', 'prebuild', '--no-install', '--platform', 'android'], options);

  const android = join(temp, 'android');
  const gradle = windows ? ['cmd.exe', ['/d', '/c', 'gradlew.bat', '--no-daemon', ':app:assembleRelease']]
    : ['./gradlew', ['--no-daemon', ':app:assembleRelease']];
  if (noOcr) gradle[1].push('-PplateStackOcr=false');
  execFileSync(...gradle, { ...options, cwd: android });
  const apk = join(android, 'app', 'build', 'outputs', 'apk', 'release', 'app-release.apk');
  if (!existsSync(apk)) throw new Error('No standalone APK was generated');
  const label = qa ? (offline ? 'QA' : 'Combo') : 'test';
  const output = join(client, 'dist', 'PlateStack-' + label + (noOcr ? '-NoOCR' : '') + '.apk');
  mkdirSync(join(client, 'dist'), { recursive: true });
  copyFileSync(apk, output);
  console.log('Test APK only. Do not use the test signing key for family releases.', output);
}

try {
  build();
} catch (error) {
  console.error('APK build failed. No new APK was copied.', error.message);
  process.exitCode = 1;
}
