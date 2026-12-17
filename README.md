# PlateStack

PlateStack is a personal project for tracking meals and workouts in Finnish
and English. The goal is to use it at the gym with no network connection
and no computer running at home.

**Current status.** Open Nutrition or Training from Home, switch between
Finnish and English, and return using the app or the device's Back action.
Meal and workout logging are planned. The language resets when
the app restarts.

## Run locally

The Android app and desktop web app share a React Native project built with
Expo. Use Node.js 22.19 and npm 10. From the repository root, run

```sh
cd client
npm ci
npm run web
```

For Android development, run `npm start` in `client/` and scan the QR code
with a compatible version of Expo Go on the same network. With an Android
emulator already running, use `npm run android`.

## Checks

From `client/`, run

```sh
npm test
npx expo install --check
npx expo export --platform web --output-dir dist/web
npx expo export --platform android --output-dir dist/android
```

The Android export produces a JavaScript bundle. Offline startup still needs
a standalone install on a phone with the computer off and networking disabled.
