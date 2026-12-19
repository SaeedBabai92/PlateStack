# Ruokapäiväkirjan käytettävyys

## Vertailu 18.12.2026

Vertailu perustuu julkisiin sivuihin ja käyttöohjeisiin. Ruokien ravintoarvot ja mitat tulevat [Finelin paikallisesta aineistosta](../README.md#food-data).

| Vertailukohde | Mitä PlateStackissa tarkistetaan |
| --- | --- |
| [Kilokalorin kalorilaskuri](https://www.kilokalori.net/tyokalut/kalorilaskuri) erottaa omat ja usein syödyt ruoat. | Tyhjässä haussa näkyvät viimeksi käytetyt annokset ja suosikit. Haettu oma tuote löytyy ennen Fineli-tuloksia. |
| [Kilokalorin kananmunasivu](https://www.kilokalori.net/ravinto/yleinen/kananmuna-keitetty) tarjoaa määrän ja mittavalinnan. | Määrän ja yksikön voi valita erikseen. Kappaleella ja annoksella voi olla eri paino. |
| [FatSecretin kirjausohje](https://www.fatsecret.com/fatsecret-app-help/getting-started/how-to-find-and-log-food) näyttää aiemman annoksen, ravintoarvojen päivittymisen ja usean ruoan kirjaamisen. | Aiemman määrän saa tarkistaa ennen tallennusta. Seuraavan ruoan voi lisätä suoraan samalle aterialle. |

## Testaa kirjaus alusta loppuun

Käytä tyhjää testipäivää. Tarkista haun lisäksi valittu ruoka, annos, ravintoarvot, tallennus ja uudelleenavaus.

| Kokeile | Odotettu tulos |
| --- | --- |
| Hae `kanamuna`, valitse keitetty kananmuna ja paina pluspainiketta. | Fineli 8513, 2 kpl, 110 g, 147,4 kcal ja 13,9 g proteiinia. Kahden keskikokoisen annoksen paino on erikseen 120 g. |
| Hae `2 valkuaista` ja valitse keitetty valkuainen. | Keskikokoisina 70 g, isoina 80 g. Kokonaisen munan ravintoarvoja ei käytetä. |
| Muuta yhden keitetyn munan painoksi 50,5 g. Vaihda grammoihin ja takaisin kappaleisiin. | Kaksi munaa painaa edelleen 101 g. Muokattu paino säilyy tallennuksen, uudelleenavauksen ja kielenvaihdon jälkeen. |
| Hae `2 dl kaurahiutaleita`, `1 rkl oliiviöljyä` ja `1,5 banaania`. | Hiutaleet 80 g, öljy 13,5 g ja kuorittu banaani 187,5 g. |
| Valitse kappalemitta ilman tunnettua painoa tai tyhjennä paino. | Tallennus pyytää painon. Käyttäjä voi valita grammat. |
| Hae `naudan jauheliha 10 %`. | Finelin 200 g raakana on 334 kcal ja 40 g proteiinia. Ilman lisärasvaa paistettuna 200 g on 472 kcal ja 53,8 g proteiinia. Kypsä haku ei näytä raakaa tuotetta eikä sika-nautaa. |
| Vaihda ruokaa ja palaa valitsematta. Kokeile sitten vaihtaa 200 g kanaa kahteen munaan. | Kesken jäänyt annos säilyy palatessa. Uusi kappalemäärä korvaa kanalle annetut grammat. |
| Lisää lounaalle kaksi ruokaa peräkkäin. Sulje haku, avaa toinen päivä ja käytä aiempaa annosta aamupalalla. | Molemmat lounaan ruoat säilyvät. Aamupala kirjautuu valitulle päivälle. Saman ruoan eri kirjaukset lasketaan erikseen. |
| Muokkaa ja poista kirjaus. Avaa sama päivä uudelleen. | Aterian ja päivän summat vastaavat jäljellä olevia kirjauksia. |
| Kirjoita `2 kananmunaa keitettynä`. Avaa keitetyn munan tulos. | Haussa ja lomakkeella näkyvät samat 110 g, 147,4 kcal ja 13,9 g proteiinia. |
| Hae `1,5 dl kaurahiutaleita`. Vaihda ruokalusikoihin ja millilitroihin. | 10 rkl ja 150 ml vastaavat samaa 60 gramman painoa. |
| Vaihda 2 keitettyä kananmunaa annoksiksi ja takaisin grammoiksi. | Kahden desimaalin tarkkuus ei riitä, joten sovellus pyytää uuden määrän. Grammoihin palatessa 110 g on tallella. |
| Hae `2 isoa omenaa kuorineen` ja `2 isoa keitettyä kananmunaa`. | Kotimainen kuorellinen omena käyttää suuren kappaleen painoa. Jos suuren munan paino puuttuu, käyttäjä antaa painon. |
| Avaa päiväkirja 360 × 800 -näkymässä. Lisää aamupalalle kaksi keitettyä munaa, 60 g kaurahiutaleita ja kaksi keitettyä valkuaista. | Aamupala näkyy heti. Päivän ja aterian energia on yhteensä 416,9 kcal. Tarkista myös tavoitteiden muokkaus ja seuranta. |
| Avaa haku ilman vahvistettua paikallista kielimallia. | Mikrofoni pysyy piilossa. Hakukenttään voi kirjoittaa heti, eikä sovellus pyydä mikrofonilupaa. |
| Kokeile puhehakua tuetulla laitteella. Kiellä lupa tai peru kuuntelu. | Tekstihaku toimii edelleen. Varmista erikseen, että tunnistettu teksti ja määrä voi tarkistaa ennen tallennusta. |

## Valmistustavan tarkistus

| Kokeile | Odotettu tulos |
| --- | --- |
| Hae `kana 200 g` tyhjässä profiilissa. Valitse uunifilee, raaka ja rasvassa paistettu. | Sama punnittu määrä vastaa eri ruokia. Uunissa 288 kcal, raakana 218 kcal, ilman rasvaa ja suolaa paistettuna 252 kcal ja rasvassa paistettuna 312 kcal. |
| Valitse asetuksista **Näytä haussa ensin → Viimeksi valittu**. Tallenna raaka filee ja avaa sovellus uudelleen. Hae `kana` ja sitten `kanafilee uunissa`. | Ensin näkyy viimeksi kirjattu vaihtoehto. Tarkka haku näyttää uunifileen. |
| Kokeile 60 g makaronia kuivana ja keitettynä. | Kuivana 203,4 kcal ja suolalla keitettynä 60 kcal. Punnitse ruoka valitussa muodossa. |
| Vaihda kahden munan valmistustapaa. Kokeile myös mittaa, jolle ei ole painoa. | Määrä säilyy. Paino tulee valitulta ruoalta. Puuttuva paino on annettava ennen tallennusta. |
| Avaa vanha kirjaus ja muuta vain painoa. | Alkuperäiset ravintoarvot säilyvät. Uusi valinta käyttää päivitettyä tietoa. |

## Puhelimen käyttökokeet

| Kokeile | Tarkista |
|---|---|
| Avaa asetukset rataskuvakkeesta. Vaihda teema ja kieli. | Valinta säilyy käynnistyksen jälkeen. Laitteen teema seuraa järjestelmää. |
| Lisää iltapala, tallenna sille ruoka ja piilota ateria. | Vanhan kirjauksen voi avata. Tyhjällä päivällä piilotettu ateria ei näy. |
| Avaa ruoan haku tyhjänä. | Suosikit, viimeisimmät annokset ja omat tuotteet ovat haussa. Vanha ja päivitetty resepti voi antaa eri määrän energiaa. |
| Avaa **Ruokapäiväkirja → Kalenteri**. | Vihreä piste kertoo kirjauksista, sininen suunnitelmasta. Päivän napautus avaa sen tiedot. |
| Valitse **Kopioi päivä** ja päivä, jolla on kirjauksia. Valitse **Tänään**, **Huomenna** tai **Ensi viikko**. | Voit yhdistää valintoja ja lisätä yksittäisiä päiviä. Ensi viikko alkaa maanantaina ja päättyy sunnuntaina. Tarkista kohdepäivien lukumäärä. |
| Valitse **Tarkista** ja jätä halutessasi osa aterioista pois. | Tulevat ateriat tallentuvat suunnitelmiksi. Kalorit näkyvät seurannassa vasta syödyksi kirjaamisen jälkeen. |
| Valitse kohteita, joilla on jo tietoja. | **Lisää nykyisiin** säilyttää aiemmat rivit. Sama annos aiheuttaa varoituksen. **Korvaa nykyiset** vaihtaa koko päivän kirjaukset tai koko tulevan suunnitelman. Valinta koskee kaikkia varattuja kohteita ja vaatii vahvistuksen. |
| Avaa kirjattu päivä ja paina **⋮** kohdan **Päivän ateriat** vieressä. | **Kopioi tämä päivä** avaa kohteiden valinnan. **Kopioi aiemmasta päivästä** avaa ensin lähtöpäivän valinnan. |
| Valitse **Tyhjennä päivä**. Tarkista päivämäärä ja määrä, peruuta ja kokeile uudelleen. | Vahvistus poistaa vain kyseisen päivän kirjaukset. **Kumoa** palauttaa ne ennen seuraavaa muutosta tai päivästä poistumista. Suunnitelmat ja omat tuotteet säilyvät. |
| Kirjaa samaa ruokaa kahdelle aterialle eri määrät. Avaa kummankin aterian **Viimeksi**. | Valitun aterian viimeisin annos tulee ensin. Suosikit säilyvät erillään. |
| Kumoa kopio tai vahvista suunnitelmasta yksi ateria sen päivänä. | Kumous koskee vain tehtyä muutosta. Seuranta laskee vain syödyiksi vahvistetut ateriat. |
| Skannaa tai kirjoita EAN-8, EAN-13 ja UPC-A. | Etunollat säilyvät. UPC-A löytyy myös 13-numeroisena, kun alkuun lisätään nolla. |
| Hae tuote, jonka ravintoarvoista puuttuu yksikkö. | Valitse pakkauksesta 100 g tai 100 ml. Tarkista tiedot, kirjaa annos ja tarkista seuraavalla haulla, että valinta säilyi. |
| Hae tuote, josta tiedetään vain nimi ja viivakoodi. | Kaikki neljä ravintoarvoa on täydennettävä. Tyhjää kenttää ei tulkita nollaksi. |
| Hae pakkauksen tunniste, tarkista arvot ja korjaa yksi arvo. Sulje sovellus ja hae samalla koodilla. | Itse tallennettu tieto löytyy ensin. Tuntemattomalle koodille voi syöttää tiedot itse. |
| Avaa kirjaus napauttamalla tai pyyhkäisemällä vasemmalle Androidissa. Poista kirjaus ja kumoa poisto. | Annos ja päivän summat palautuvat. |

## Rajat

Haku sisältää kaikki Finelin version 21.2 viennin 3 994 ruokaa. Valmistustapapainikkeilla voi valita 97 vaihtoehdosta 33 ruokaryhmässä. Vanhoja suosikkeja varten säilytetään 345 poistunutta ruokaa. Niiden ravintoarvot ja käytössä olevat annosmitat ovat versiosta 20. Uusille 107 ruoalle ei ole valmiita annosmittoja. Painon voi syöttää itse.

Viimeisin saman ruoan valinta saadaan edellisten 90 päivän päiväkirjasta. Kaikille tuotteille ei löydy tuotemerkkiä tai kappalepainoa. Valmis annospaino on arvio. Muokattu paino vaikuttaa kirjaukseen ja sen uudelleenkäyttöön. Se ei muuta Finelin tietoja.

## Paikallinen päiväkirja ja palautus

| Kokeile | Odotettu tulos |
| --- | --- |
| Hae ensin kananmunaa, valitse Kypsänä ja vaihda hakusana banaaniksi. Kokeile sitten tofua. | Tavallinen banaani ja tofu löytyvät ennen paistettuja vaihtoehtoja. |
| Hae `puoli banaania`, `1 prk rahkaa` ja `2 kananmunaa ja 1 valkuainen`. | Banaani on puolikas. Varmistamattoman purkkikoon paino pyydetään. Kaksi ruokaa hyväksytään erikseen. |
| Kokeile 80 g proteiinia, 60 g hiilihydraattia ja 20 g rasvaa sadassa grammassa. | Tallennus estyy. Vanhat kirjaukset voi silti lukea. |
| Syötä tavoitteiksi 2 000 kcal, 180 g, 250 g ja 67 g. | Arvio on 2 323 kcal. Yli viiden prosentin erosta huomautetaan, mutta käyttäjä päättää tavoitteista. |
| Luo testijuoma, EAN 96385074, 40 kcal / 100 ml. Kirjaa 250 ml ja poista merkintä. | Annos on 100 kcal. Tuote löytyy koodilla myös uudelleenavauksen jälkeen. Tuntematon koodi vaatii pakkaustiedot. |
| Kopioi edelliseltä päivältä 5 kuoretonta raakaa munaa ja 60 g hiutaleita. | Aamupala on 599,5 kcal. Voit muuttaa määrää, estää kaksoiskirjauksen ja kumota kopion. |
| Tee resepti 60 grammasta hiutaleita. Valmis paino on 300 g ja annos 150 g. | Päivään kirjautuu noin 115,5 kcal vasta annoksen lisäämisen jälkeen. Valmiin painon muutos ei muuta menneitä päiviä. |
| Vie varmuuskopio. Palauta tyhjään testiprofiiliin ja kokeile myös rikkinäistä tiedostoa. | Näet sisällön määrät ennen vahvistusta. Virhe ei tyhjennä päiväkirjaa. Tiedosto on salaamaton ja pidetään yksityisenä. |

Pidä F5 avoimena, kunnes erillinen APK on käynnistetty uudelleen puhelimessa tietokone sammutettuna sekä Wi-Fi ja mobiilidata pois päältä. Kokeile kirjauksia, kielenvaihtoa, varmuuskopiota ja palautusta molemmilla kielillä. Tarkista kameran ja mikrofonin luvan epääminen, peruutus, näppäimistö ja takaisin-painike. Käytä testitietoja.

## Suomen viivakoodit ja testisovellus

Aja komennot projektin `client`-kansiossa. Open Food Factsin ja Pikaproteiinin tuoteluettelot ovat tiedostoissa `src/packages.json` ja `src/pika.json`. Puhelin ei tarvitse erillistä latausta.

| Tarve | Komento |
| --- | --- |
| Testaa nykyinen versio | `npm test` |
| Tee testisovellus ilman verkkolupaa | `npm run apk:qa` |
| Tee testisovellus, jossa verkkohaku on käytettävissä | `npm run apk:combo` |
| Päivitä Pikaproteiinin valmisruoat | `npm run catalog:pika` |
| Hae uudempi Suomi-paketti kehityskoneelle | `npm run catalog:fi` |
| Tee tuonti uudelleen paikallisesta ZIP-tiedostosta | `npm run catalog:fi -- --offline` |

Päivitys tarkistaa ja purkaa ZIP-tiedoston automaattisesti kansioon `.catalog`. Päivitys tarvitaan vain aineiston vaihtuessa. Tarkista muutokset ja tee uusi APK päivityksen jälkeen. Testiversiot `dist/PlateStack-QA.apk` ja `dist/PlateStack-Combo.apk` käyttävät samaa testitunnusta. Ne asentuvat varsinaisen sovelluksen rinnalle.

1. Valitse asetuksista **Vain laite**. Hae koodia `6412000057139` ja nimellä `rahkalettu`. Tarkista, että sama tuote löytyy molemmilla tavoilla.
2. Hae koodia `6407850055251`. Jos lähteiden tiedot poikkeavat toisistaan, vertaa kumpaakin pakkaukseen. Sovellus ei saa yhdistellä ravintoarvoja.
3. Valitse verkkoyhteyden sallivassa versiossa **Myös verkosta**. Skannaa puuttuva koodi. Kirjoitettua koodia haetaan verkosta vain painikkeella. Tarkista myös lentotilassa, että tiedot voi täyttää itse.
4. Valitse Androidissa **Kuvaa ravintoarvot**. Tarkista tunnistetut luvut ja yksikkö ennen tallennusta. Kokeile myös peruutusta ja epäselvää kuvaa. Kummankaan ei pidä muuttaa kenttiä.
5. Tallenna oma korjaus ja käynnistä sovellus uudelleen ilman verkkoa. Hae samaa viivakoodia. Aiemman päiväkirjamerkinnän arvot eivät saa muuttua.
