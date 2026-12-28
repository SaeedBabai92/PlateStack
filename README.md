# PlateStack

[![CI](https://github.com/SaeedBabai92/PlateStack/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/SaeedBabai92/PlateStack/actions/workflows/ci.yml)

PlateStack is a pair of React Native apps built with Expo. You can log meals
and workouts offline in Finnish or English.

**[Try the interactive demo](https://platestack-demo.featherychina7.chatgpt.site/)** · [Run locally](#run-locally) · [Run the tests](#checks)

In the browser demo, change a lunch portion and watch the daily totals update.
Then open **Workouts** and log a set to see how a superset works. The demo
uses sample data and needs no installation or sign-in.

- **[Food diary](client/)** lets you search for foods, scan barcodes on Android,
  and compare daily calories and macros over time.
- **[Workouts](training/)** lets you build a workout plan or import one from a PDF,
  review the exercises, and track sets, reps and weights. In a superset, logging
  one set moves you to the next exercise.

**What if the disk fills up during a restore?** On Android, the food diary
[restores a backup](client/src/storage/backupSql.js) in a single SQLite
transaction. A [backup test](client/test/backup.test.mjs) forces an insert
to fail and checks that the original diary is unchanged.

## Try the food diary

1. Open **Food diary** and tap the plus button beside a meal.
2. Search for `chicken 200 g` or `kana 200 g`. Pick the exact cut and
   preparation you weighed. Switch between the available preparations on the portion
   screen. The grams you entered stay the same. The energy and macros change to
   the chosen food. For a piece or volume the new food supplies the weight.
   A star adds it to the empty search screen.
   For a missing product, enter label values per 100 g or 100 ml. The
   product remains searchable by name or EAN even after the last meal is
   removed. The empty picker shows recent portions and your own library.
   A barcode checks your own labels first and then the bundled catalogs.
   With **Include online** enabled, an incomplete or missing scan can
   query Open Food Facts. For typed codes, tap **Search Open Food Facts**.
   Choose **Device only** in Settings to disable the network lookup.
   Android scans EAN-8, EAN-13 and UPC-A locally with ZXing.
   When the label unit is unclear, check whether the package says 100 g or
   100 ml. If only a name is known, enter all four values before logging.
   The reader is optional. Typed codes work on both platforms.
   Try `2 boiled eggs`, `2 dl kaurahiutaleita` or `1 rkl oliiviöljyä`.
   Check the selected unit and total weight. You can edit the weight of
   one piece or serving. A missing conversion requires your own weight.
   Choose **Save and add another** to continue with the same meal. With
   an empty search, use Recent to see the last portions for this meal first.
3. Save, reopen the app and check the same date. Tap the entry to change
   or remove it. You can also swipe left on Android. Undo a deletion before changing the day.
4. Tap Edit goals on the progress card, enter the new values and save.
5. Open Calendar to see each day's energy, rounded to whole kcal. Pick
   a date to view or edit that day. Today brings you back. Use **Copy day**
   to choose a day with entries, then select later dates or **Next week**
   (Monday to Sunday). Green dots mark logged food and blue dots mark plans.
   If a target has data, choose whether to add or replace and check the totals.
   Replacing a date replaces all its logged entries or its entire future plan,
   even when copying just one meal. The choice applies to all occupied targets.
   Future meals stay out of totals and trends until confirmed on or after that date.
   With a day open, use **⋮** beside Meals to copy it, copy from a previous
   day or clear the day's logged entries. Clearing keeps plans and saved foods.
   Undo a copy before closing its confirmation, or undo clearing before leaving the day or editing it.
6. Open Trends to compare the last 7 or 30 days ending on the selected
   date with the previous period. Select energy, protein, carbs or fat.
   The average counts only days with entries. Tap a history row to open it.

7. Copy a meal from the previous day, adjust the quantities and confirm.
   Use Undo before making further changes. For two foods, try
   `2 eggs and 1 egg white` and review each part separately.
8. Under My recipes, enter ingredients and the finished batch weight.
   Save it, then use a meal's plus button to log only the portion eaten.
9. In **Settings** (gear), choose your language, theme, search preference
   and meal names. You can hide meals or add up to eight of your own.
   A hidden meal stays visible on days with existing entries.
10. Settings → Backup exports entries, plans, meal names, products, recipes, goals and favorites
   as **unencrypted JSON**. Keep the file private. Restore previews both
   copies and requires confirmation before replacing the current diary.
   Language, appearance and search order are device-specific. There is no sync or required cloud service.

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

PlateStack includes all 3,994 foods in the Finnish and English search exports
from Terveyden ja hyvinvoinnin laitos (THL), [Fineli 21.2](https://fineli.fi/fineli/fi/tietoa-palvelusta)
(16 September 2026), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
The app searches locally. The APK includes the data, with no account, API key,
download or running server needed. A logged portion keeps its original values.

The 18 December 2026 import joins the exports by food ID. Per 100 g, it keeps
the exported kcal, protein, available carbohydrate and fat. Eight drinks have
kcal rounded to two decimal places. The export can differ slightly from the
website's conversion of rounded kJ. English labels with conflicting fat
percentages follow the Finnish names. We also clarify when bones are excluded.
The preparation buttons select distinct foods. They keep the weight you
entered and do not estimate how much water the food gained or lost.

The [release 20 package](https://fineli.fi/fineli/fi/avoin-data) (2019,
© 2015 THL, CC BY 4.0) supplies preparation codes and household weights
where the ID still matches. New items use reviewed preparation labels
where known. The latest export contains no household weights. The app asks
for a weight when needed and ignores outdated cob and package measures.
The 345 retired foods are available for earlier favorites only. The 107 new
foods have no inherited portion sizes.

### Packaged foods

The separate [offline catalog](client/src/packages.json) is adapted from
[Open Food Facts](https://world.openfoodfacts.org/data) © Open Food Facts
contributors, [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)
and [DbCL 1.0](https://opendatacommons.org/licenses/dbcl/1-0/) for contents.
Keep this database under the same license and provide it with its attribution
when distributing a build. Personal diary data stays on the device.
The catalog date is the import date. Coverage is partial and crowdsourced.
Compare the product, unit and values to your package before saving.

The Finland catalog uses the [country pack](https://github.com/psyzz/food-data-packs)
derived from Open Food Facts. The source URL, build time and download hash
are in the catalog. Name search includes partial labels. Confirm the
unit and supply any missing values. If two labels disagree, choose the
matching one or enter it yourself. A saved correction takes priority on
this device and leaves previously logged meals unchanged.

The independent [Pikaproteiini ready-meal catalog](client/src/pika.json)
comes from the [CC0 export](https://pikaproteiini.fi/data-export/valmisruoat.json).
Run `npm run catalog:pika` from `client/` to refresh it, or add
`-- --input valmisruoat.json` for a local export. Both packaged-food
catalogs are matched by exact EAN in memory. Counts overlap.

In network-enabled builds, the default fallback sends the barcode and
app identification to Open Food Facts over HTTPS. The service also
receives normal connection metadata such as your IP address. No account,
API key or PlateStack server is required. Name searches, saved meals and
photos stay local. The app allows up to 15 requests per minute and keeps
a short in-memory cache. Manual entry remains available without a response.

On supported Android builds, tap **Scan nutrition label** and photograph
the per-100 table. The bundled ML Kit Latin model processes it on device.
Check the suggested values and unit before saving. Typed entry also
works without the model.

On Windows with Node 22.19 or later and the built-in tar, maintainers can run
`npm run catalog:fi` from `client/`. This verifies the package checksum and
extracts the Finnish database to the ignored `client/.catalog/` folder.
Use `npm run catalog:fi -- --offline` to reuse a previously downloaded pack.
Review `src/packages.json`, run `npm test` and rebuild. The APK includes the
filtered catalog, so neither the ZIP nor an internet connection is needed
on the phone.

Developers can also replace the catalog from the client directory with
`node scripts/import-packages.mjs <path-to-export>`. Use an uncompressed
Open Food Facts tab-separated export or search JSON with Finland country
tags, barcodes, product names, units and nutrients. The importer skips
ambiguous codes, incomplete data and inconsistent values. Review the
generated catalog and run the tests before rebuilding the app.
The generic 10% beef results still use Fineli IDs 60238 and 60239.

### Refresh the bundled data

Only maintainers need these steps. Download the unfiltered 100 g CSV from
[Fineli in Finnish](https://fineli.fi/fineli/fi/elintarvikkeet) and
[Fineli in English](https://fineli.fi/fineli/en/elintarvikkeet). Keep the
original exports outside the repository. From `client/`, run

```sh
node scripts/import-fineli21.mjs "path/to/fi.csv" "path/to/en.csv"
npm test
```

The importer checks IDs, reference portions, row counts, units and all four
nutrients in both exports before writing `src/fineli21.json` and
`src/archivedFoods.json`. Review new IDs and changed descriptions before
updating to another release. Rebuild the APK to distribute a new snapshot.

The checked-in `scripts/fineli20.json` is a build input. To reproduce it
and `src/portions.json`, run `node scripts/import-fineli.mjs "path/to/v20"`
then `node scripts/import-portions.mjs "path/to/v20"` with the extracted
release 20 package. The weights were checked against this
[archived copy of the THL package](https://github.com/torava/pim-api/tree/9de11c6737ca14ab869a5574d50b67549b4585f4/seeds/Fineli_Rel20__74_ravintotekij__).

## Run locally

Use Node.js 22.19 and npm 10. Start each app separately from the repository root.

### Workouts

```sh
cd training
npm ci
npm start
```

Press `w` in the Expo terminal to open the web app. The Android PDF reader
requires a native build. See the [training guide](training/README.md) for
Android build instructions and a sample workout plan.

### Food diary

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

For a separate **PlateStack QA** install on a test phone, run `npm run apk:qa`
from `client/`. The standalone test build uses the app ID
`com.saeedbabai.platestack.qa`, blocks the internet permission and writes
`dist/PlateStack-QA.apk`. This keeps test entries separate from the regular diary.
An existing QA install can be updated with the same signing key.
Run `npm run apk:combo` for the network-enabled QA variant in
`dist/PlateStack-Combo.apk`. Both variants share the same QA app ID.
The default build includes label recognition. For a QA build without the
model, add `-- --no-ocr`. The output name will end in `-NoOCR.apk`.

For a standalone **test APK** with the regular app ID, run `npm run apk:test` from `client/` with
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

[GitHub Actions](https://github.com/SaeedBabai92/PlateStack/actions/workflows/ci.yml)
runs `npm ci` and `npm test` separately in `client/` and `training/` on pull
requests to `main` and pushes to `main`. The UI checks and Expo exports
below run separately.

To try the restore failure test after installing the food diary dependencies,
run this command from `client/`.

```sh
node --test --test-name-pattern="SQLite restore rolls back" test/backup.test.mjs
```

From `training/`, run the workout tests and the UI checks with a sample program.

```sh
npm test
npm run test:ui -- --example
```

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
