# PlateStackin projektikartta

Sovelluksessa on yksi yhteinen runko. Etusivulta pääset eri osioihin.
Kun avaat ruokapäiväkirjan tai treenit, yläpalkki ja kielivalinta säilyvät.
Vain niiden alla oleva sisältö vaihtuu.

**VS Codessa** saat kartan näkyviin avaamalla tämän tiedoston ja painamalla `Ctrl + Shift + V`.
GitHubissa kartta näkyy suoraan.

[![Yhteinen runko, etusivun valinnat ja osioiden omat tiedostot](rakenne.svg)](rakenne.svg)

## Mitä tiedostoa muutan?

Napsauta tiedoston nimeä, niin pääset suoraan sen koodiin.

| Haluan muuttaa | Avaa |
| --- | --- |
| Koko sovelluksen taustaväriä, otsikkotyyliä, sivureunuksia tai korttien pyöristystä | [theme.js](../client/src/theme.js) |
| Koko sivun asettelua tai tallennuksen virheilmoituksen paikkaa | [App.js](../client/App.js) |
| Logoa tai yläpalkkia | [Header.js](../client/src/components/Header.js) |
| Etusivun korttien asettelua ja siirtymistä kahteen sarakkeeseen | [HomeScreen.js](../client/src/screens/HomeScreen.js) |
| Osioiden järjestystä, värejä, kuvaa tai avautuvaa näkymää | [sections.js](../client/src/sections.js) |
| Treenien ja muiden yksinkertaisten osioiden sivupohjaa | [SectionLayout.js](../client/src/components/SectionLayout.js) |
| Päiväkirjan päivää tai asettelua | [NutritionScreen.js](../client/src/screens/NutritionScreen.js) |
| Kuukausikalenteria ja päivän energiamäärää | [DiaryCalendar.js](../client/src/screens/DiaryCalendar.js), [calendar.js](../client/src/calendar.js) ja [testit](../client/test/calendar.test.mjs) |
| Kalorien ja makrojen seurantaa 7 tai 30 päivän jaksoissa | [DiaryTrends.js](../client/src/screens/DiaryTrends.js), [trends.js](../client/src/trends.js) ja [testit](../client/test/trends.test.mjs) |
| Kalorimittaria ja makropalkkeja | [DailyProgress.js](../client/src/screens/DailyProgress.js) |
| Aterialistaa ja ruoan kirjaamista | [MealList.js](../client/src/screens/MealList.js) ja [DiaryForm.js](../client/src/screens/DiaryForm.js) |
| Asetuksia ja aterioiden nimiä | [Settings.js](../client/src/screens/Settings.js) ja [MealSettings.js](../client/src/screens/MealSettings.js) |
| Koko päivän kopiointia | [CopyDay.js](../client/src/screens/CopyDay.js) ja [dayCopy.js](../client/src/dayCopy.js) |
| Pakkausten nimihakua, lähteiden vertailua ja verkkohakua | [packageCatalog.js](../client/src/packageCatalog.js), [useBarcodeLookup.js](../client/src/useBarcodeLookup.js) ja [offLookup.js](../client/src/offLookup.js) |
| Valmisruokien tuontia ja ravintoarvojen lukemista kuvasta | [import-pika.mjs](../client/scripts/import-pika.mjs), [pika.json](../client/src/pika.json) ja [labelOcr.js](../client/src/labelOcr.js) |
| Suomen viivakoodien hakua ja päivitystä | [update-packages.mjs](../client/scripts/update-packages.mjs), [finland-pack.mjs](../client/scripts/finland-pack.mjs) ja [packages.json](../client/src/packages.json) |
| Puuttuvan yksikön tai ravintoarvojen tarkistusta | [packageReview.js](../client/src/packageReview.js) ja [FoodPicker.js](../client/src/screens/FoodPicker.js) |
| Hakunäkymää ja suosikkitähtiä | [FoodPicker.js](../client/src/screens/FoodPicker.js) |
| Puheesta tunnistetun annoksen tulkintaa | [voiceQuery.js](../client/src/voiceQuery.js) ja [testit](../client/test/voiceQuery.test.mjs) |
| Mikrofonia ja puheentunnistusta | [Selain](../client/src/speech.web.js), [Android](../client/src/speech.native.js), [Android-moduuli](../client/modules/food-speech/) ja [selaintestit](../client/test/speech.test.mjs) |
| Hakusanoja, painon tunnistusta ja tulosten järjestystä | [foodSearch.js](../client/src/foodSearch.js) ja [testit](../client/test/foodSearch.test.mjs) |
| Fineli-aineiston tuontia | [import-fineli21.mjs](../client/scripts/import-fineli21.mjs) yhdistää FI- ja EN-viennit tunnisteen perusteella. [Ruokaluettelo](../client/src/fineli21.json) · [Tuontiohje](../README.md#refresh-the-bundled-data) |
| Annoksen tarkistusta ja päivän vaihtoa | [diary.js](../client/src/diary.js) ja [testit](../client/test/diary.test.mjs) |
| Päiväkirjan ja suosikkien tallennusta | [Selain](../client/src/storage/diary.web.js), [Android](../client/src/storage/diary.native.js), [SQL](../client/src/storage/diarySql.js) ja [testit](../client/test/diaryStorage.test.mjs) |
| Annoksen tai aterian kalorien ja makrojen laskentaa | [nutrition.js](../client/src/nutrition.js) ja [laskentatestit](../client/test/nutrition.test.mjs) |
| Vain treenien sisältöä | [TrainingScreen.js](../client/src/screens/TrainingScreen.js) |
| Lautas- tai painokuvitusta tai nuolen muotoa | [Illustrations.js](../client/src/components/Illustrations.js) ja [Arrow.js](../client/src/components/Arrow.js) |
| Takaisin-painikkeen toimintaa, selaimen historiaa tai suoria linkkejä | [navigation.js](../client/src/navigation.js) |
| Suomen- tai englanninkielistä tekstiä | [messages.js](../client/src/i18n/messages.js) |

## Yhteinen tyyli vai oma tyyli?

Pidä kaikille sivuille yhteiset tyylit tiedostossa `theme.js`. Osion tunnusvärit ja kuva
valitaan tiedostossa `sections.js`. Jos tyyli koskee vain yhtä näkymää, pidä se kyseisen
näkymän koodin vieressä `screens/`-kansiossa.

Päiväkirjalla on oma asettelu (`fullPage` tiedostossa `sections.js`). Sen etusivukortin
väri valitaan tiedostossa `sections.js`. Mittarin ja aterioiden värit löytyvät omista
näkymätiedostoistaan. Treenit käyttävät edelleen `SectionLayout.js`-sivupohjaa.

## Mitä tapahtuu, kun valitsen asetuksista englannin?

1. Asetusnäkymä välittää valinnan `select`-funktiolle. Se vaihtaa kielen heti ja käynnistää tallennuksen. Löydät sen tiedostosta [useLanguage.js](../client/src/i18n/useLanguage.js).
2. [App.js](../client/App.js) valitsee englanninkieliset tekstit ja antaa ne näkyvälle sivulle.
3. Expo valitsee alustalle sopivan tallennustavan. Android käyttää [SQLitea](../client/src/storage/preferences.native.js) ja [SQL-komentoja](../client/src/storage/sql.js). Selain käyttää [IndexedDB:tä](../client/src/storage/preferences.web.js).
4. Kun avaat sovelluksen uudelleen, `useLanguage` lukee aiemman valinnan. Laite ja selain säilyttävät omat asetuksensa.

## Miten lisään kolmannen osion?

Näin lisäisit esimerkiksi Edistyminen-osion. Syömisen seuranta löytyy jo ruokapäiväkirjasta.

1. Luo oma näkymä `client/src/screens/ProgressScreen.js`. Käytä mallina tiedostoa `TrainingScreen.js`.
2. Tuo `ProgressScreen` tiedostoon `sections.js` ja lisää `sections`-luetteloon avain `progress`. Anna sille näkymä `Screen`, kuva `Art`, taustaväri `backgroundColor` ja tekstiväri `ink`. Käytä yksilöllistä avainta. `home` on varattu etusivulle.
3. Lisää tiedostoon `messages.js` avaimelle `progress` nimi molemmilla kielillä (`Edistyminen` ja `Progress`). Lisää myös osion muut tekstit.
4. Lisää `progress` tiedoston [messages.test.mjs](../client/test/messages.test.mjs) odotettuihin avaimiin ja aja `npm test` kansiossa `client/`.
5. Kokeile korttia, suoraa linkkiä `#progress`, paluuta ja kielenvaihtoa. Päivitä myös kartta ja [projektiohjeen](PROJECT.md) F2-tarkistuksen osioiden määrä.

Kortti ja reitti syntyvät samasta luettelosta. Uusi osio saa yhteisen yläpalkin ja sivupohjan automaattisesti.
Kun laskentaa tulee lisää, kirjoita laskenta omaksi testattavaksi funktiokseen. Siirrä käyttöliittymän osa
`components/`-kansioon, kun sitä tarvitaan useassa paikassa tai se selkeyttää pitkää näkymää.

## Käynnistys, testit ja muut tiedostot

| Tiedosto | Tehtävä |
| --- | --- |
| [README.md](../README.md) ja [PROJECT.md](PROJECT.md) | Käynnistys, tavoitteet, tehdyt päätökset ja testausohjeet. |
| [index.js](../client/index.js) ja [app.json](../client/app.json) | Sovelluksen käynnistys Expossa sekä nimi, versio ja alustat. |
| [package.json](../client/package.json) ja [package-lock.json](../client/package-lock.json) | Komennot ja riippuvuudet sekä kirjastojen lukitut versiot. |
| [messages.test.mjs](../client/test/messages.test.mjs) ja [preferences.test.mjs](../client/test/preferences.test.mjs) | Kielten tekstiavaimet, tallennus ja virhetilanteet. Suorita `npm test` kansiossa `client/`. |
| [.gitignore](../.gitignore) ja [PR-pohja](../.github/pull_request_template.md) | Paikallisten tiedostojen rajaus ja muutosten tarkistus ennen yhdistämistä. |

Git ylläpitää `.git/`-kansiota, Expo `client/.expo/`-kansiota ja npm `client/node_modules/`-kansiota.
Koontitulokset syntyvät `client/dist/`-kansioon. Tee muutokset lähdetiedostoihin.
