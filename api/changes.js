// Változásnapló (csak az Apps Script kérheti le a saját Google-tokenjével; az app az ügyvezetőnek adja tovább).
// A GitHub Action generálja – ne szerkeszd kézzel. A lista nem nyilvános: érzékeny részletek is lehetnek benne.
const ITEMS = [
{
"id": "b6b175d263",
"at": "2026-12-19T13:25:51Z",
"msg": "Árajánlat: a tétel leírása 500 karakterig; a mezőhatár-figyelmeztetés csak hozzászólásnál javasol új hozzászólást"
},
{
"id": "468944628e",
"at": "2026-12-19T13:20:27Z",
"msg": "Árajánlat: tételkedvezmény és egészre szóló kedvezmény együtt; frissítéskor a levél beírt szövege megmarad"
},
{
"id": "cc6eeb2ed5",
"at": "2026-12-19T13:11:52Z",
"msg": "Ajánlat: a kedvezmény neve az összesítő sorban is átírható, a megnevezés-mezővel együtt mozog"
},
{
"id": "9e6ce18286",
"at": "2026-12-19T13:01:42Z",
"msg": "Új verzió sáv: X gombbal bezárható"
},
{
"id": "5be4d0ae39",
"at": "2026-12-19T13:01:16Z",
"msg": "Ajánlat kedvezmény: a százalékmező és az 5–20% gombok egy csoportban, egy sorban"
},
{
"id": "708025cd72",
"at": "2026-12-19T12:58:14Z",
"msg": "Projekt fejléc-lakat: újrarajzoláskor azonnal visszakerül, nem villog"
},
{
"id": "b1404146b4",
"at": "2026-12-19T12:55:15Z",
"msg": "Lehetőség ablaka: mentés közben látható marad, ✓ Mentve után bezárul és nem nyílik újra"
},
{
"id": "0eb573acbb",
"at": "2026-12-19T12:46:26Z",
"msg": "Ügyfélportál új kinézete (Figtree, semleges kártyák, Éjkék sötét mód, beúszás) + portál-belépés gomb a „Videó megtekintése” mellett az ügyfélleveleken"
},
{
"id": "779e68a527",
"at": "2026-12-19T12:45:45Z",
"msg": "Új lehetőség meglévő projekt adataival (cég, kapcsolattartó, típus, helyszín, szolgáltatások)"
},
{
"id": "c64a495e75",
"at": "2026-12-19T12:42:30Z",
"msg": "Javítás ablaka: az előző ügyfélverzió kérései a legújabb verzió fölött"
},
{
"id": "fb5488f3e3",
"at": "2026-12-19T12:40:56Z",
"msg": "Csengő: a „Belső ellenőrzésre küldve” nem jelenik meg az „Ellenőrzésre vár” mellett; az ellenőrző nem kap róla külön értesítést"
},
{
"id": "6dada4bb86",
"at": "2026-12-19T12:39:12Z",
"msg": "Nézetváltás: lépcsőzetes beúszás helyett az egész nézet gyorsan áttűnik (140 ms)"
},
{
"id": "416a4a014c",
"at": "2026-12-19T12:33:18Z",
"msg": "Kattintáskor semmi nem ugrik el a kurzor alól: új verzió sáv felfelé nyílik, rögzített szélesség; általános görgetés-igazító kattintásőr; szabály a CLAUDE.md-ben"
},
{
"id": "dc8a3ddd36",
"at": "2026-12-19T12:32:03Z",
"msg": "Kézi jóváhagyási emlékeztető: a levél tárgya és szövege szerkeszthető, élő előnézettel"
},
{
"id": "a2e51d374a",
"at": "2026-12-19T12:29:44+01:00",
"msg": "Kártyák emelkedése egér alatt mindenhol (csempék, értékesítési és utómunka-kártyák, stábkártyák, pénzügyi dobozok, csukott szakaszok); szerkesztés közben nem mozdul"
},
{
"id": "f662d2581f",
"at": "2026-12-19T12:28:05+01:00",
"msg": "Kártyán belüli táblázatok mindenhol a kártyán belül (tablet: értékesítési teljesítmény)"
},
{
"id": "477e78e4b1",
"at": "2026-12-19T12:27:16+01:00",
"msg": "Projekt › Pénzügyek: a három csoportdoboz egyenlő oszlopokban kitölti a kártyát (telefonon egymás alatt), a táblázatok a kártyán belül maradnak és a saját keretükben görgetnek – a korábbi, elcsúsztató szabályok felülírva"
},
{
"id": "3b58127a72",
"at": "2026-12-19T12:04:21+01:00",
"msg": "„Ma” gomb: a látható képernyő jobb alsó sarkához igazítva (visualViewport), iPhone-on nem kerül a lap közepére"
},
{
"id": "d76385f5ca",
"at": "2026-12-19T12:03:07+01:00",
"msg": "Kártyastílus 2: 18px sarok, mély lágy árnyék, enyhén áttetsző fehér kártya, színes ikondobozok fehér vonalikonnal a szakaszcímekben, vékony haladásjelző; sötét mód: a már sötétre írt szabályok nem fordulnak vissza; figyelmeztetés-linkek színe"
},
{
"id": "e932fe774e",
"at": "2026-12-19T11:59:27+01:00",
"msg": "Naptár: az idővonal mindig a képernyő aljáig ér (újramérés, ha fölötte sor jelenik meg / tűnik el; a beúszás nem tolja el mérés közben)"
},
{
"id": "f2af4dd61b",
"at": "2026-12-19T11:44:16+01:00",
"msg": "Projektek fül: a belső ellenőrzésre váró videók jelzése „!” (a darabszám a súgóban)"
},
{
"id": "7d50e2a21f",
"at": "2026-12-19T11:43:15+01:00",
"msg": "Naptár gyors megnyitása: a sávnevek igazítása előbb ír, aztán olvas (nem soronkénti újraelrendezés – nagy naptárnál ez okozta a késést); Források fejléce egy sorban (alfülek, kereső, szűrők, gombok)"
},
{
"id": "d5e530d7dd",
"at": "2026-12-19T11:38:46+01:00",
"msg": "Fülváltás azonnali visszajelzéssel (a fül rögtön átvált, a régi tartalom elhalványul, a nagy nézet a következő képkockában rajzolódik); sok elemnél (naptár) nincs elemenkénti animáció; oldalfejléc alatti hézag kisebb"
},
{
"id": "4b292c11eb",
"at": "2026-12-19T11:36:41+01:00",
"msg": "Google-válasz zárolva (lakattal oldható fel, törlés is csak utána); „Google-ön” helyett „Google-ben”"
},
{
"id": "64878708b6",
"at": "2026-12-19T11:35:17+01:00",
"msg": "Animáció: a táblázat minden sora (az összesítő sorok is) beúszik, kétszer gyorsabban; hosszú listánál rövidebb lépcső"
},
{
"id": "612f7b405d",
"at": "2026-12-19T11:31:04+01:00",
"msg": "Animációk az egész appban (motion.js): nézetváltáskor beúszó elemek, sorok, kártyák és idővonal-sávok; felpörgő összesítő számok; lágy ablaknyitás; lenyitott szakasz tartalma beúszik; csúszó kiemelés a váltókon is; kártyák emelkedése egér alatt – a szerkezet változatlan, kevesebb mozgás beállításnál kikapcsol"
},
{
"id": "7b1c959399",
"at": "2026-12-19T11:17:01+01:00",
"msg": "Szakember-nézet: más szakember kártyáján nem jelenik meg a terepi feladat / eszköz figyelmeztetés (adatvédelem); szakaszikon a nem lenyitható paneleken is"
},
{
"id": "26b09f7141",
"at": "2026-12-19T11:15:21+01:00",
"msg": "Kinézet finomítás: semleges szürkék a lila árnyalatok helyett, utómunka-tábla semleges oszlopok, sötét mód hónapváltó és linkek, tablet oldalmargó, mezőcsoportok dupla kerete"
},
{
"id": "2241de5479",
"at": "2026-12-19T11:12:38+01:00",
"msg": "Új kinézet: semleges világos + Éjkék sötét mód, egységes szabályrendszer (gombok, mezők, kártyák, alfülek, figyelmeztetés-lista, hónapváltó, naptár eszközsor), kilógó elemek javítása"
}
];
const allowed = require('./_auth.js');
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store'); res.setHeader('Content-Type', 'application/json');
  if (!(await allowed(req, res))) return;
  res.end(JSON.stringify({ items: ITEMS }));
};
module.exports.items = ITEMS;   // a gyors út (api/_gasrt.js) innen olvassa
