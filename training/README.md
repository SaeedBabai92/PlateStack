# PlateStack Treeni

Tämä on itsenäinen Expo-sovellus. Koodit, riippuvuudet, ohjelmat, testit ja Android-koonti ovat tässä kansiossa. Ruokapäiväkirja pysyy projektin `client`-kansiossa. Kumpikin sovellus toimii ilman toisen asennusta.

## Supersarjat

Peräkkäiset A1 ja A2 tai 4A ja 4B muodostavat supersarjan. Veteraanin ensimmäisen rintapäivän parissa **Kuittaa ja vaihda** siirtää penkkipunnerruksesta kulmasoutuun ja kulmasoudusta takaisin seuraavalle kierrokselle. Sovellus käyttää ohjelmaan merkittyjä lepoaikoja. Lämmittelysarjat eivät kasvata kierroslukua.

- Luo oma pari lisäämällä kaksi liikettä peräkkäin ja valitsemalla **Yhdistä supersarjaksi**. Voit myös muodostaa parin kesken treenin.
- **Tee erikseen** koskee käynnissä olevaa treeniä. Voit palata vuorotteluun valitsemalla **Jatka supersarjana**.
- **Pura supersarja** erottaa liikkeet ohjelman muokkausnäkymässä. Valmiista ohjelmasta voit muokata oman kopion.

## Tuo treeniohjelma

1. Avaa **Ohjelmat → Tuo ohjelma PDF:stä → Valitse PDF**. Valitse puhelimen tiedosto tai Dropbox, jos se näkyy Androidin tiedostovalitsimessa. Muussa tapauksessa lataa tiedosto ensin puhelimeen.
2. Tarkista esikatselusta viikot, päivät, liikkeet, parit, sarjat ja lepoajat. Valitse tarvittaessa **Muokkaa ennen tallennusta**. Jos PDF sisältää vaihteluvälin sarjoille, lähtöarvona on alaraja. Tarkista myös toistuvat treenipäivät, mahdolliset erilliset lämmittelyohjeet ja tunnistamatta jääneet rivit.
3. Valitse **Tallenna uutena ohjelmana** tai editorissa **Tallenna ohjelma**. Löydät ohjelman kohdasta **Omat ohjelmat**. Voit tuoda saman tai toisen tiedoston uudelleen. Jokainen tuonti saa oman tunnisteen ja tarvittaessa nimen perään numeron.

Tuonti toimii parhaiten selkeillä suomen- ja englanninkielisillä taulukoilla tai riveillä. Jos tiedostoa ei voi lukea, valitse **Liitä ohjelma tekstinä**. Esimerkkiohjelma on alla.

```text
Päivä 1
A1 Penkkipunnerrus 4 x 5
A2 Kulmasoutu 4 x 8 90 s
Päivä 2
Kyykky 3 x 8–12
Lankku 3 x 30 s
```

Tiedoston käsittely tapahtuu laitteella ilman kirjautumista PlateStackiin. Sovellus tallentaa ohjelman ja jättää alkuperäisen tiedoston omaan sijaintiinsa. Pilvipalvelussa olevan tiedoston haku voi vaatia palvelun oman kirjautumisen ja verkkoyhteyden. Androidin APK sisältää myös tekstintunnistuksen skannatuille sivuille. Tarkista tällöin erityisesti numerot. Selainversio lukee PDF:n tekstikerroksen. Tuontikertojen määrää ei rajoiteta. Yhden tiedoston enimmäiskoko on 32 Mt ja sivumäärä 80. Suuret ohjelmat kannattaa jakaa osiin.

## Tee testiversio VS Codessa

Avaa PowerShell-terminaali PlateStack-projektin juuressa ja suorita

```powershell
npm.cmd --prefix .\training run apk
```

Komento asentaa tarvittaessa riippuvuudet, ajaa sovelluksen testit ja rakentaa ARM64-version. Koontiin tarvitaan Node.js, npm, Android SDK ja Java. Ensimmäinen koonti voi hakea työkaluja verkosta. Kun näet ilmoituksen ”Valmis Android-testiversio”, siirrä `training\dist\PlateStack-Training.apk` puhelimeen ja avaa se. Testiversiossa käytetään Androidin testiavainta.

Tunnus on `com.saeedbabai.platestack.training`. Android näyttää nimen **PlateStack Treeni** ja violetin käsipainokuvakkeen. Ensiasennus luo uuden treenitietokannan. Jos Android tarjoaa aiemman PlateStack QA -sovelluksen päivittämistä, keskeytä ja tarkista tiedoston nimi.

## Kehitys

- `src/training/` sisältää ohjelmapankin, editorin, harjoitukset ja seurannan.
- `src/training/supersets.js` tunnistaa parit ja laskee kierrokset. `src/training/pdfPlan.js` muodostaa muokattavan ohjelman. Androidin tiedostovalitsin ja tekstintunnistus ovat moduulissa `modules/training-pdf/`. Muutokset Android-moduuliin vaativat uuden APK:n.
- `src/training/store.native.js` tallentaa treenit sovelluksen omaan SQLite-tiedostoon `plate-training.db`.
- `src/training/privatePlans.native.js` sisältää tämän koneen viisi omaa ohjelmaa. Säilytä siitä oma kopio. Git jättää sen pois. Toisella koneella ilman tätä tiedostoa voi luoda omia ohjelmia. Henkilökohtaisen koonnin APK sisältää myös ohjelmat.
- `npm.cmd --prefix .\training run apk -- --check` ajaa testit ilman Android-koontia.
- `android/` muodostuu uudelleen koonnissa. Tee pysyvät muutokset sovelluksen asetuksiin, lähdekoodiin tai Expo-lisäosaan.

Sovellus ei tarvitse verkkoyhteyttä tai käynnissä olevaa tietokonetta. Aiemman yhdistelmäversion tiedot eivät siirry erilliseen sovellukseen automaattisesti.
