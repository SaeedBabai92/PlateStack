# PlateStack

An offline-first nutrition and workout tracking app designed for simplicity, privacy and everyday use.

PlateStack is at the bootstrap stage. The Android app and desktop web version share one Expo project in `client/`. Both currently display the PlateStack wordmark. Logging, local storage and device sync are outside this first build.

## Run locally

Use Node.js 22.19 and npm 10, or compatible versions. From the repository root, run the following commands.

```sh
cd client
npm ci
npm run web
```

For Android, run `npm start` from `client/` and scan the QR code with a compatible Expo Go client on the same network. For a running Android emulator, use `npm run android`. These commands start a development server. A standalone offline installation needs a separate Android build.

## Check the bootstrap

From `client/`, verify the package versions and export each target.

```sh
npx expo install --check
npx expo export --platform web --output-dir dist/web
npx expo export --platform android --output-dir dist/android
```

The Android export produces a JavaScript bundle. Creating an installable APK is a separate step. To check a running build, open each target and look for the stacked plates above a single PlateStack heading. Resize the browser to check the layout at narrow and wide widths.

## Where to start

- `client/index.js` registers the root component with Expo.
- `client/App.js` renders the shared launch view.
- `client/app.json` defines the app name and target platforms.

Home and language selection will be the first UI change. Nutrition will follow with one testable meal entry. Workout tracking comes later.
