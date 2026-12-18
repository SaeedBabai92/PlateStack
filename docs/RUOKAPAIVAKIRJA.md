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
| Hae `kanamuna`, valitse keitetty kananmuna ja paina pluspainiketta. | Fineli 8513, 2 kpl, 110 g, 147,6 kcal ja 13,9 g proteiinia. Kahden keskikokoisen annoksen paino on erikseen 120 g. |
| Hae `2 valkuaista` ja valitse keitetty valkuainen. | Keskikokoisina 70 g, isoina 80 g. Kokonaisen munan ravintoarvoja ei käytetä. |
| Muuta yhden keitetyn munan painoksi 50,5 g. Vaihda grammoihin ja takaisin kappaleisiin. | Kaksi munaa painaa edelleen 101 g. Muokattu paino säilyy tallennuksen, uudelleenavauksen ja kielenvaihdon jälkeen. |
| Hae `2 dl kaurahiutaleita`, `1 rkl oliiviöljyä` ja `1,5 banaania`. | Hiutaleet 80 g, öljy 13,5 g ja kuorittu banaani 187,5 g. |
| Valitse kappalemitta ilman tunnettua painoa tai tyhjennä paino. | Tallennus pyytää painon. Käyttäjä voi valita grammat. |
| Hae `naudan jauheliha 10 %`. | Jos tarkka tuote puuttuu, korvikkeeksi ei tarjota sika-nautaa. Oman tuotteen arvot voi syöttää pakkauksesta. |
| Vaihda ruokaa ja palaa valitsematta. Kokeile sitten vaihtaa 200 g kanaa kahteen munaan. | Kesken jäänyt annos säilyy palatessa. Uusi kappalemäärä korvaa kanalle annetut grammat. |
| Lisää lounaalle kaksi ruokaa peräkkäin. Sulje haku, avaa toinen päivä ja käytä aiempaa annosta aamupalalla. | Molemmat lounaan ruoat säilyvät. Aamupala kirjautuu valitulle päivälle. Saman ruoan eri kirjaukset lasketaan erikseen. |
| Muokkaa ja poista kirjaus. Avaa sama päivä uudelleen. | Aterian ja päivän summat vastaavat jäljellä olevia kirjauksia. |
| Kirjoita `2 kananmunaa keitettynä`. Avaa keitetyn munan tulos. | Haussa ja lomakkeella näkyvät samat 110 g, 147,6 kcal ja 13,9 g proteiinia. |
| Hae `1,5 dl kaurahiutaleita`. Vaihda ruokalusikoihin ja millilitroihin. | 10 rkl ja 150 ml vastaavat samaa 60 gramman painoa. |
| Vaihda 2 keitettyä kananmunaa annoksiksi ja takaisin grammoiksi. | Kahden desimaalin tarkkuus ei riitä, joten sovellus pyytää uuden määrän. Grammoihin palatessa 110 g on tallella. |
| Hae `2 isoa omenaa kuorineen` ja `2 isoa keitettyä kananmunaa`. | Kotimainen kuorellinen omena käyttää suuren kappaleen painoa. Jos suuren munan paino puuttuu, käyttäjä antaa painon. |
| Avaa päiväkirja 360 × 800 -näkymässä. Lisää aamupalalle kaksi munaa, 60 g kaurahiutaleita ja kaksi valkuaista. | Aamupala näkyy heti. Päivän ja aterian energia on yhteensä 415 kcal. Tarkista myös tavoitteiden muokkaus ja seuranta. |
| Avaa haku ilman vahvistettua paikallista kielimallia. | Mikrofoni pysyy piilossa. Hakukenttään voi kirjoittaa heti, eikä sovellus pyydä mikrofonilupaa. |
| Kokeile puhehakua tuetulla laitteella. Kiellä lupa tai peru kuuntelu. | Tekstihaku toimii edelleen. Varmista erikseen, että tunnistettu teksti ja määrä voi tarkistaa ennen tallennusta. |

## Rajat

Fineli 20 on vuoden 2019 aineisto. Kaikille tuotteille ei löydy tuotemerkkiä tai kappalepainoa. Valmis annospaino on arvio. Muokattu paino vaikuttaa kirjaukseen ja sen uudelleenkäyttöön. Se ei muuta Finelin tietoja.

Kokonaisen aterian kopiointi ja omien reseptien tallennus puuttuvat vielä. Testaa erikseen asennettu Android-sovellus lentotilassa tietokone sammutettuna. Tarkista myös tekstikentät näppäimistön ollessa auki ja puhelimen takaisin-painike.
