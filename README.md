# PlateStack

An offline-first nutrition and workout tracking app designed for simplicity, privacy and everyday use.

The Expo client in `client/` runs on Android and the web. Home opens two independent sections. Both are empty while their features are being defined. The language switch changes the current screen between Finnish and English and saves the choice locally.

## Run locally

Use Node.js 22.19 and npm 10, or compatible versions. From the repository root, run the following commands.

```sh
cd client
npm ci
npm run web
```

For Android, run `npm start` from `client/` and scan the QR code with a compatible Expo Go client on the same network. For a running Android emulator, use `npm run android`. These commands start a development server. A standalone offline installation needs a separate Android build.

## Check the app shell

From `client/`, verify the package versions and export each target.

```sh
npm test
npx expo install --check
npx expo export --platform web --output-dir dist/web
npx expo export --platform android --output-dir dist/android
```

The Android export produces a JavaScript bundle. Creating an installable APK is a separate step. Open each section, change the language and return to Home. On Android try the hardware Back action. On web try Tab, Enter, browser Back and a direct link to `#training`. Verify both narrow and wide layouts.

## Where to start

- `client/index.js` registers the root component with Expo.
- `client/App.js` combines the header and the current screen.
- `client/src/screens/HomeScreen.js` renders Home and the empty sections.
- `client/src/navigation.js` handles Android Back and browser history.
- `client/src/i18n/messages.js` keeps Finnish and English labels together.
- `client/app.json` defines the app name and target platforms.

## Local preferences

The only stored setting is the language. Android uses SQLite in `platestack.db`.
The browser uses IndexedDB on the current origin. A different browser profile or
port has its own data. There is no account or cross-device sync.

1. Choose English, reopen the same app or browser address and confirm English.
2. Switch back to Finnish and repeat. Make two quick changes and check the last choice.
3. Test with storage blocked. Navigation must still work. Restore storage and retry.

A standalone Android install with the network and computer off is a separate
release check. The Node tests cover the SQL statements and a simulated IndexedDB.
They do not exercise the native Android database driver.
