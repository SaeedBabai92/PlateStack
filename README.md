# PlateStack

PlateStack is a personal project for tracking meals and workouts in Finnish
and English. The goal is to use it at the gym with no network connection
and no computer running at home.

**Current status.** Open Nutrition or Training from Home, switch between
Finnish and English, and return using the app or the device's Back action.
In Nutrition you can search for food, star favorites, edit your diary,
change your goals and compare daily totals over time. Training is still a placeholder.

## Try the food diary

1. Open Nutrition and tap the plus button beside a meal.
2. Search for `chicken 200 g` or `kana 200 g`. Pick the exact cut and
   preparation you weighed. Switch between the available preparations on the portion
   screen. The grams you entered stay the same. The energy and macros change to
   the chosen food. For a piece or volume the new food supplies the weight.
   A star adds it to the empty search screen.
   For a missing product, enter label values per 100 g or 100 ml. The
   product remains searchable by name or EAN even after the last meal is
   removed. The empty picker shows recent portions and your own library.
   A barcode identifies a package. Enter its label once on each device.
   Android can scan EAN-8/13 in a native build using embedded ZXing.
   The reader is optional. Typed codes work on both platforms.
   Try `2 boiled eggs`, `2 dl kaurahiutaleita` or `1 rkl oliiviöljyä`.
   Check the selected unit and total weight. You can edit the weight of
   one piece or serving. A missing conversion requires your own weight.
   Choose **Save and add another** to continue with the same meal. With
   an empty search, tap a recent portion to check and reuse it.
3. Save, reopen the app and check the same date. Tap the entry to change
   or remove it. Use the date arrows to check another day.
4. Tap Edit goals on the progress card, enter the new values and save.
5. Open Calendar to see each day's energy, rounded to whole kcal. Pick
   a date to view or edit that day. Today brings you back.
6. Open Trends to compare the last 7 or 30 days ending on the selected
   date with the previous period. Select energy, protein, carbs or fat.
   The average counts only days with entries. Tap a history row to open it.

7. Copy a meal from the previous day, adjust the quantities and confirm.
   Use Undo before making further changes. For two foods, try
   `2 eggs and 1 egg white` and review each part separately.
8. Under My recipes, enter ingredients and the finished batch weight.
   Save it, then use a meal's plus button to log only the portion eaten.
9. Backup exports local entries, products, recipes, goals and favorites
   as **unencrypted JSON**. Keep the file private. Restore previews both
   copies and requires confirmation before replacing the current diary.
   Language is device-specific. There is no sync or required cloud service.

Use test entries until a full restore and standalone startup have been
verified on a real phone. Uninstalling or clearing local data can erase it.
Android Auto Backup is disabled in this project's Expo configuration.

[Projektikartta suomeksi](docs/RAKENNE.md) · [Avaa rakennekuva](docs/rakenne.svg) · [Ruokapäiväkirjan testit](docs/RUOKAPAIVAKIRJA.md)

## Voice search

Tap the microphone in food search and say `kaksisataa grammaa kypsää kanaa`
in Finnish or `two hundred grams of cooked chicken` in English. Speech
fills the search box. Check the food, preparation and weight before saving.
Tap again to cancel or type to replace the spoken search.

The mic appears only when the device confirms an installed offline model for
the selected language. This check needs a compatible browser or a custom
build on Android 13 or later. A missing model, an inconclusive check or
Expo Go leaves the text field available on its own. The check never starts
recording. PlateStack requests permission only after a tap, never installs
language packs and never falls back to a cloud speech service.

## Food data

The base catalog contains 4,232 foods from [Fineli, release 20 (2019), basic package 1](https://fineli.fi/fineli/fi/avoin-data)
by Terveyden ja hyvinvoinnin laitos (THL), © 2015 THL,
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
Search runs on the device. It needs no API key or connection after the app
has loaded. The list is a snapshot and does not cover every brand.

**Partial update, 18 December 2026.** THL, Fineli [release 21.2](https://fineli.fi/fineli/fi/tietoa-palvelusta)
(16 September 2026), CC BY 4.0. The official download is release 20.
The app applies 154 verified replacements in `client/src/fineli21.json` at
load time. A row is keyed by Fineli ID with kcal, protein, available carbs,
fat and optionally revised FI and EN names. Values per 100 g use the
[food pages](https://fineli.fi/fineli/fi/elintarvikkeet/7549) for 104 items
and the [public API](https://fineli.fi/fineli/api/v1/foods) for 50 items,
rounding API energyKcal to whole kcal. Some names were shortened or translated.
Results show which nutrient release is in use. The other 4,078 entries and
the household measures still use release 20. A full update needs a verified
export of all 3,994 current entries and a review of retired IDs and measures.
Neither the app nor its tests call THL at runtime.

The separate [Pirkka beef label](https://www.k-ruoka.fi/kauppa/tuote/pirkka-naudan-jauheliha-10-400g-6410405290175)
(EAN 6410405290175, checked 18 December 2026) applies to the raw product only.
Search by barcode or exact name and fat percentage. Verify the label on your
own package. A saved product with that EAN takes precedence.

For the base catalog we keep the Finnish and English names, ID, preparation and four values per
100 g. Energy is converted from kJ to kcal by dividing by 4.184. Protein,
available carbohydrate and fat are in grams. Imported values are rounded
to two decimal places. Foods with missing values are left out. A logged
portion keeps its own values if the catalog changes.

To reproduce the catalog, unzip the package and run
`node scripts/import-fineli.mjs "path/to/extracted-folder"` from `client/`.
The generated `src/fineli.json` is part of the app. No import is needed
during setup. Run `node scripts/import-portions.mjs "path/to/extracted-folder"`
after the food import to rebuild `src/portions.json` from the same release's
`foodaddunit.csv`. The two files are linked by Fineli ID. Both use the THL
license above. The v20 food measures were checked against this
[archived copy of the THL package](https://github.com/torava/pim-api/tree/9de11c6737ca14ab869a5574d50b67549b4585f4/seeds/Fineli_Rel20__74_ravintotekij__).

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

Expo Go supports typed search. To include the local speech and barcode modules, use
`npx expo run:android` from `client/` with the Android SDK and a connected
test device. Use `npx expo run:android --variant release` to test standalone
startup. Expo generates `client/android/` locally. Keep native speech code
in `client/modules/food-speech/` and camera code in `client/modules/food-barcode/`.

For a standalone **test APK**, run `npm run apk:test` from `client/` with
Node 22, npm, JDK 17+ and the Android SDK installed. The command builds a
temporary copy locally. The first build needs access to npm and Gradle
dependencies, the SDK, NDK and CMake. No EAS account or running server is
needed. Only a successful build copies `dist/PlateStack-test.apk`. Remove
the printed temporary folder once you no longer need its build logs.
The generated project uses a test key. Keep a separate stable private
signing key before distributing a version for long-term family use.
Never commit signing keys or private data. A successful export alone
does not pass the standalone F5 check.

## Local settings and diary data

Choose English, close the app and reopen it. The interface should still be
in English. If a save fails, the screen shows a warning and lets you retry.

- Android stores the choice in SQLite.
- The web app uses IndexedDB. Reopen the same address in the same browser
  profile to read the saved choice.

The diary saves entries by local date. Favorites and goals apply to every day.
Android uses a separate SQLite table. Web uses a separate IndexedDB database.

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

The tests cover meal calculations, calendar dates, period comparisons,
spoken portions, simulated speech events, validation, translations,
SQLite and a simulated IndexedDB.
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
