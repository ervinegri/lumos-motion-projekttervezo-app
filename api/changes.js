// Változásnapló (csak az Apps Script kérheti le a saját Google-tokenjével; az app az ügyvezetőnek adja tovább).
// A GitHub Action generálja – ne szerkeszd kézzel. A lista nem nyilvános: érzékeny részletek is lehetnek benne.
const ITEMS = [
{
"id": "e0e50009be",
"at": "2026-11-30T10:21:32+02:00",
"msg": "Videóablak: a hozzászólás-oszlop a ✕ alatt kezdődik (a videó helye nem változik)"
},
{
"id": "1d61fdce6b",
"at": "2026-11-30T10:20:46+02:00",
"msg": "Videóablak: időkód, jelölés és fájl csatolása egy sorban; a hozzászólás-oszlop nem görget oldalra"
},
{
"id": "2356b1e69c",
"at": "2026-11-30T10:19:43+02:00",
"msg": "Videóablak: az elhalványulás színe a sötét nézet automatikus színeit követi"
},
{
"id": "da06030916",
"at": "2026-11-30T10:19:14+02:00",
"msg": "Videóablak: elhalványulás maszk helyett átmenetes réteggel (a lenyíló menük nem vágódnak le)"
},
{
"id": "980d3afa15",
"at": "2026-11-30T10:18:55+02:00",
"msg": "Videóablak: a hozzászólás-oszlop teteje finoman elhalványul (nem éles vágás)"
},
{
"id": "697db87d30",
"at": "2026-11-30T10:17:32+02:00",
"msg": "Videóablak: hozzászólás-oszlop méretezés visszaállítva (a videó a helyén), mérsékelt írómező-magasság"
},
{
"id": "2afb8ebaad",
"at": "2026-11-30T10:16:56+02:00",
"msg": "Fájl csatolása: rövidebb súgó"
},
{
"id": "9379acffd8",
"at": "2026-11-30T10:16:14+02:00",
"msg": "Videóablak: hozzászólás-oszlop finomhangolás (nem lóg a ✕ alá)"
},
{
"id": "b0973f5c4e",
"at": "2026-11-30T10:15:57+02:00",
"msg": "Videóablak: a hozzászólások a ✕ alatt kezdődnek, az írómező alul rögzítve; a videó a helyén"
},
{
"id": "ffdf4f7c04",
"at": "2026-11-30T10:14:05+02:00",
"msg": "Videóablak: a hozzászólás-oszlop lejjebb ér, az írómező alul"
},
{
"id": "2e8131f34e",
"at": "2026-11-30T10:13:42+02:00",
"msg": "Videóablak: időkód/jelölés a Fájl csatolása fölött, magasabb írómező, Hozzászólások felirat törölve; sötét formázó menük olvashatók"
},
{
"id": "55925f2ba5",
"at": "2026-11-30T10:11:53+02:00",
"msg": "Videóablak: hozzászólás küldése után bezárul"
},
{
"id": "0162cc583d",
"at": "2026-11-30T10:11:16+02:00",
"msg": "Sötét nézet: videóablak Hozzászólások fejléce olvasható"
},
{
"id": "6f42f3f49a",
"at": "2026-11-30T10:03:21+02:00",
"msg": "Kereső: gépeléskor csak a változó rész frissül (nem ugrik a lap); kisebb, mezőre igazított ✕"
},
{
"id": "8d3c0c95a0",
"at": "2026-11-30T10:01:01+02:00",
"msg": "Telefon: a keresőmező gépelés közben mindig látható marad"
},
{
"id": "ef6bc2ccea",
"at": "2026-11-30T10:00:20+02:00",
"msg": "Keresőmezők: ✕ gomb a mező végén a szöveg törléséhez"
},
{
"id": "7b75b4332c",
"at": "2026-11-30T09:59:33+02:00",
"msg": "iOS: elforgatás után ne maradjon üres sáv a lap tetején"
},
{
"id": "c10065804e",
"at": "2026-11-30T09:56:53+02:00",
"msg": "Fekvő telefon: vékony Ügyfelek kereső-sor"
},
{
"id": "d547761100",
"at": "2026-11-30T09:56:27+02:00",
"msg": "Kereső: gépelés közben nincs görgetés-igazítás (iOS-en elugrott a lap)"
},
{
"id": "963aa63523",
"at": "2026-11-30T09:55:15+02:00",
"msg": "Ügyfelek (telefon): üres sávok a kereső fölött/alatt eltávolítva"
},
{
"id": "ac15917524",
"at": "2026-11-30T09:54:31+02:00",
"msg": "Kereső: gépelés közben a mező a helyén marad (nem ugrik el a lap); iOS névjegy-kitöltés kikapcsolva"
},
{
"id": "4156fb7be9",
"at": "2026-11-30T09:53:18+02:00",
"msg": "Ügyfelek álló nézet: tömörebb kereső-sáv, a címkék nem vágódnak le"
},
{
"id": "a1ca3eb7b3",
"at": "2026-11-30T09:52:41+02:00",
"msg": "Keresés: gépelés közben nem ugrik el a lap; nincs névjegy-ajánlás a keresőben"
},
{
"id": "85e9958349",
"at": "2026-11-30T09:52:00+02:00",
"msg": "Ügyfelek álló nézet: értékelés és szerződés előre"
},
{
"id": "1937a7035f",
"at": "2026-11-30T09:51:45+02:00",
"msg": "Álló telefon: egyforma vastag Ügyfelek-sorok"
},
{
"id": "97d81fe161",
"at": "2026-11-30T09:50:51+02:00",
"msg": "Álló telefon: vékonyabb Ügyfelek-sorok"
},
{
"id": "6927da4ca1",
"at": "2026-11-30T09:49:28+02:00",
"msg": "Fekvő telefon: Ügyfelek egy sorban; Pénzügyek két hasábja nem csúszik egymásra"
},
{
"id": "034232b240",
"at": "2026-11-30T09:47:26+02:00",
"msg": "Érintőképernyő: koppintás után nem marad sárga sorkiemelés; tömörebb Ügyfelek-lista"
},
{
"id": "f644b9fd34",
"at": "2026-11-30T09:46:29+02:00",
"msg": "Források: tömörebb stáb-táblázat fekvő telefonon és tableten"
},
{
"id": "acf3abe20e",
"at": "2026-11-30T09:43:29+02:00",
"msg": "Fekvő telefon, projektlista: állapot és videószám egy sorban – egyforma vastag sorok"
},
{
"id": "2472ccc82b",
"at": "2026-11-30T07:43:17Z",
"msg": "Változásnapló frissítése"
}
];
const allowed = require('./_auth.js');
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store'); res.setHeader('Content-Type', 'application/json');
  if (!(await allowed(req, res))) return;
  res.end(JSON.stringify({ items: ITEMS }));
};
module.exports.items = ITEMS;   // a gyors út (api/_gasrt.js) innen olvassa
