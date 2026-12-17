# PlateStack

PlateStack is a personal project for tracking meals and workouts in Finnish
and English. The goal is to use it at the gym with no network connection
and no computer running at home.

**Current status.** Open Nutrition or Training from Home, switch between
Finnish and English, and return using the app or the device's Back action.
The meal calculator is ready to test in JavaScript. The food diary and
workout screens still show placeholders.

[Projektikartta suomeksi](docs/RAKENNE.md) · [Avaa rakennekuva](docs/rakenne.svg)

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

## How the language setting works

Choose English, close the app and reopen it. The interface should still be
in English. If a save fails, the screen shows a warning and lets you retry.

- Android stores the choice in SQLite.
- The web app uses IndexedDB. Reopen the same address in the same browser
  profile to read the saved choice.

Only the language is saved. Devices do not sync.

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

The tests cover meal calculations, translations, SQL statements and a simulated IndexedDB.
Check navigation, the Android Back action and language persistence on a
physical device as well.

## Try the meal calculator

From `client/`, run `node --test test/nutrition.test.mjs` to check just the
calculator. You can also run this example in the VS Code terminal.

```sh
node --input-type=module -e "import { nutritionTotal } from './src/nutrition.js'; console.log(nutritionTotal([{ grams: 150, per100g: { kcal: 120, protein: 20, carbs: 3, fat: 3 } }]))"
```

The sample portion gives 180 kcal, 30 g of protein, 4.5 g of carbohydrates
and 4.5 g of fat. Use up to two decimals for grams and nutrient values.
