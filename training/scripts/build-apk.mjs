// Build the standalone training app for an ARM64 Android phone.
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, realpathSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const android = join(root, 'android');
const appId = 'com.saeedbabai.platestack.training';
const appName = 'PlateStack Treeni';
const win = process.platform === 'win32';
const env = { ...process.env, CI: '1', EXPO_NO_TELEMETRY: '1' };
const offline = process.argv.includes('--offline');
if (offline) env.EXPO_OFFLINE = '1';
if (win) {
  env.JAVA_HOME ||= join(env.ProgramFiles, 'Android', 'Android Studio', 'jbr');
  env.ANDROID_HOME ||= env.ANDROID_SDK_ROOT || join(homedir(), 'AppData', 'Local', 'Android', 'Sdk');
}
const run = (bin, args, cwd = root) => execFileSync(bin, args, { cwd, env, stdio: 'inherit' });
const node = (...args) => run(process.execPath, args);
const read = file => readFileSync(join(root, file), 'utf8');

function prepareWindowsNinja() {
  // Expo prebuild renews android/, but Ninja also stores absolute header paths
  // inside the installed native module. Its old dependency log survives prebuild.
  const defaultHome = join(homedir(), '.gradle');
  const home = resolve(env.GRADLE_USER_HOME || defaultHome);
  if (home.length > 40) {
    env.GRADLE_USER_HOME = defaultHome.length <= 40 ? defaultHome : join(root, '.g');
    console.log('Käytetään lyhyempää Gradle-polkua:', env.GRADLE_USER_HOME);
  }
  const dir = join(root, 'node_modules/expo-modules-core/android/.cxx/RelWithDebInfo');
  if (!existsSync(dir)) return;
  for (const variant of readdirSync(dir, { withFileTypes: true })) {
    if (!variant.isDirectory()) continue;
    const log = join(dir, variant.name, 'arm64-v8a', '.ninja_deps');
    if (!existsSync(log) || realpathSync(log).toLowerCase() !== log.toLowerCase()) continue;
    const deps = readFileSync(log, 'latin1');
    if (!/[a-z]:[\\/][^\x00-\x1f]{257,}/i.test(deps)) continue;
    // Keep a copy and let Ninja recompile the affected outputs.
    mkdirSync(join(root, '.local'), { recursive: true });
    renameSync(log, join(root, '.local', 'ninja-deps-' + variant.name + '-' + Date.now() + '.bak'));
    console.log('Ninjan vanha polku oli liian pitkä. Riippuvuudet luodaan uudelleen.');
  }
}

function verifyApk(file) {
  const sdk = env.ANDROID_HOME || env.ANDROID_SDK_ROOT;
  const buildTools = join(sdk, 'build-tools');
  const version = readdirSync(buildTools).filter(v => /^\d+\.\d+\.\d+$/.test(v))
    .sort((a,b) => b.localeCompare(a, 'en', { numeric: true }))[0];
  if (!version) throw Error('Android SDK Build Tools puuttuu.');
  const tools = join(buildTools, version);
  const info = execFileSync(join(tools, win ? 'aapt.exe' : 'aapt'), ['dump', 'badging', file],
    { encoding: 'utf8', env, cwd: root });
  if (!info.includes("package: name='" + appId + "'") || !info.includes("application-label:'" + appName + "'") ||
      !info.includes("'arm64-v8a'") || /android\.permission\.(INTERNET|RECORD_AUDIO|CAMERA)\b/.test(info)) {
    throw Error('APK:n tunnus, nimi, arkkitehtuuri tai käyttöoikeudet eivät vastaa treenisovellusta.');
  }
  const java = env.JAVA_HOME ? join(env.JAVA_HOME, 'bin', win ? 'java.exe' : 'java') : 'java';
  run(java, ['-jar', join(tools, 'lib', 'apksigner.jar'), 'verify', file]);
}

function main() {
  const { expo } = JSON.parse(read('app.json'));
  if (expo.android.package !== appId || expo.name !== appName) throw Error('Tarkista treenisovelluksen tunnus.');
  if (!existsSync(join(root, 'node_modules/expo/bin/cli'))) {
    node(process.env.npm_execpath, 'ci', offline ? '--offline' : '--prefer-offline', '--no-audit', '--no-fund');
  }
  const personal = existsSync(join(root, 'src/training/privatePlans.native.js'));
  console.log(personal ? 'Mukana ovat tämän koneen omat ohjelmat.' : 'Rakennetaan ilman yksityisiä ohjelmia.');
  node('--test');
  node('scripts/check-ui.cjs');
  if (process.argv.includes('--check')) return;
  env.NODE_ENV = 'production';
  if (win) prepareWindowsNinja();
  node('node_modules/expo/bin/cli', 'prebuild', '--no-install', '--platform', 'android');
  if (!read('android/app/build.gradle').includes("applicationId '" + appId + "'")) {
    throw Error('Android-projektin tunnus ei vastaa treenisovellusta.');
  }
  const flags = ['--no-daemon', '-PreactNativeArchitectures=arm64-v8a', ':app:assembleRelease'];
  if (offline) flags.unshift('--offline');
  if (win) run('cmd.exe', ['/d', '/c', 'gradlew.bat', ...flags], android);
  else run('./gradlew', flags, android);
  const apk = join(android, 'app/build/outputs/apk/release/app-release.apk');
  verifyApk(apk);
  const out = join(root, 'dist', 'PlateStack-Training.apk');
  mkdirSync(join(root, 'dist'), { recursive: true });
  copyFileSync(apk, out + '.tmp');
  renameSync(out + '.tmp', out);
  console.log('Valmis Android-testiversio (ARM64)\n' + out);
}

try {
  main();
} catch (error) {
  console.error('Uutta treeni-APK:ta ei tallennettu.', error.message);
  process.exitCode = 1;
}
