// Változásnapló (csak az Apps Script kérheti le a saját Google-tokenjével; az app az ügyvezetőnek adja tovább).
// A GitHub Action generálja – ne szerkeszd kézzel. A lista nem nyilvános: érzékeny részletek is lehetnek benne.
const ITEMS = [
{
"id": "97f8f83089",
"at": "2026-11-30T20:09:03+02:00",
"msg": "SÜRGŐS javítás: pctFmt már létezett (views-penzugy-vagas.js) – a kétszeres const miatt a projektnézet nem töltődött be; az új neve pctInFmt"
},
{
"id": "7eec9c53c1",
"at": "2026-11-30T20:07:44+02:00",
"msg": "Hatékonyság % két tizedessel (pl. 37,96); díjtáblázat: a kurzor villogása nem rontja a betűket (külön rajzolt dobozok)"
},
{
"id": "9b8b40d7b6",
"at": "2026-11-30T20:05:11+02:00",
"msg": "Díjtáblázat: nem görgethető vízszintesen (az elrejtett oszlop nem számít a szélességbe)"
},
{
"id": "320c5cef87",
"at": "2026-11-30T20:04:52+02:00",
"msg": "Összeg-mezők: Enterre / kilépéskor akkor is kiszámolja, ha a számolás már a mezőben volt (visszatöltött piszkozat, újratöltés)"
},
{
"id": "77babb6bd1",
"at": "2026-11-30T20:04:14+02:00",
"msg": "Díjtáblázat: nincs kuka és díjcsökkentés-gomb a nevek mellett (a stábkártyán elérhetők); az Eszközbérlés oszlop elrejtve"
},
{
"id": "3cd2714b7d",
"at": "2026-11-30T20:03:04+02:00",
"msg": "Összeg-mezők számolása: saját számoló (a CSP tiltja a Function/eval-t, ezért élesben minden számolás hibát adott)"
},
{
"id": "08a35f4d42",
"at": "2026-11-30T20:00:56+02:00",
"msg": "Összeg-mezők számolása: bármilyen szóköz (nem törő, keskeny ezres tagoló) mellett is számol (pl. 433 300+37 300)"
},
{
"id": "7b69c8a1e2",
"at": "2026-11-30T19:59:43+02:00",
"msg": "Összeg-mezők számolása: üres mezőnél nincs hibaüzenet, a végén maradt műveleti jel nem hiba, 400e/400k/1,2M is jó; hibás kifejezésnél a beírt szöveg megmarad (piros keret)"
},
{
"id": "384c0bd4ad",
"at": "2026-11-30T19:33:54+02:00",
"msg": "Munkatárs-kártya: a Meghívás gomb a névvel egy sorban (ha elfér)"
},
{
"id": "459772b03c",
"at": "2026-11-30T19:30:16+02:00",
"msg": "Kereshető legördülő: kattintásra mindig a teljes lista gördül le (csak a gépelés szűr)"
},
{
"id": "ee3f4af5be",
"at": "2026-11-30T19:26:55+02:00",
"msg": "Előfoglalt projekt: a „— nincs —” választható a listában (a párosítás levehető)"
},
{
"id": "d6f95fdfc4",
"at": "2026-11-30T19:25:35+02:00",
"msg": "Kereshető legördülő: üres mezőnél nincs előre kijelölt elem – az Enter nem választja csendben az elsőt (pl. Előfoglalt projekt rossz párosítás)"
},
{
"id": "0fce1eb7d2",
"at": "2026-11-30T18:45:40+02:00",
"msg": "Munkatárs-kártya javítás: a név nem szűkül betűoszloppá; a meghívás-jelző/gombok ha nem férnek, a név alá törnek"
},
{
"id": "598c12b5fa",
"at": "2026-11-30T18:44:35+02:00",
"msg": "Videók közti lapozó: látható (világos) a verzióváltó sorában, fix méret; a sor görgetéskor fent marad"
},
{
"id": "a53f2e7986",
"at": "2026-11-30T16:01:25+01:00",
"msg": "Videó hozzászólások szövege telefonon is kijelölhető"
},
{
"id": "a5b4747618",
"at": "2026-11-30T16:54:30+02:00",
"msg": "Videók közti lapozó: a hozzászólás-oszlop része (verzióváltó sora), így újrarajzoláskor sem tűnik el; „Mind jóváhagyása” a cím mellett"
},
{
"id": "e4a2805561",
"at": "2026-11-30T16:53:16+02:00",
"msg": "Videók közti lapozó: a verzióváltó sorában, mellette"
},
{
"id": "309a43d45a",
"at": "2026-11-30T16:52:11+02:00",
"msg": "Videók közti lapozó: visszafogottabb (világos, kisebb)"
},
{
"id": "012e383034",
"at": "2026-11-30T16:51:02+02:00",
"msg": "Kész lépés: a gombok egy sorban (tömörebbek)"
},
{
"id": "979b3954b6",
"at": "2026-11-30T16:50:11+02:00",
"msg": "Kész lépés: a gombok nem futnak a pipa alá"
},
{
"id": "3c85dbd337",
"at": "2026-11-30T16:49:52+02:00",
"msg": "Kész lépés: „📷 Fotók” (a megnyitása szó nélkül, hogy elférjen)"
},
{
"id": "5ac1dad3a4",
"at": "2026-11-30T16:39:25+02:00",
"msg": "Videó ablak: a ‹ › lapozó a hozzászólás-oszlop tetején, az első bejegyzés fölött (újrarajzoláskor is visszakerül)"
},
{
"id": "9f640dc111",
"at": "2026-11-30T16:37:58+02:00",
"msg": "Videó ablak: a ‹ › lapozó a videó tetején lebeg (semmi nem takarhatja), verzióváltáskor is megmarad"
},
{
"id": "a697996ed0",
"at": "2026-11-30T16:36:48+02:00",
"msg": "Videó ablak: a hozzászólás-oszlop ismét a tetejéig ér (a lapozó már a cím mellett van)"
},
{
"id": "d393dc34be",
"at": "2026-11-30T16:34:51+02:00",
"msg": "Videó ablak: a lapozó a cím mellé került (a videó fölé), a hozzászólás-oszlop nem takarja"
},
{
"id": "ff02e39599",
"at": "2026-11-30T16:32:36+02:00",
"msg": "Kész lépés: ha a videók az appban megnyithatók, nincs külön Átadási link gomb"
},
{
"id": "f8e336df11",
"at": "2026-11-30T16:32:27+02:00",
"msg": "Videók közti lapozó: látványosabb (sötét kapszula, kerek nyílgombok, számláló + pöttyök)"
},
{
"id": "820e7355a7",
"at": "2026-11-30T16:32:02+02:00",
"msg": "Számlázás: összecsukható ügyfélcsoportok (a rendezettek alapból csukva, ✓ Rendezve jelzéssel)"
},
{
"id": "77a039a574",
"at": "2026-11-30T16:30:44+02:00",
"msg": "Videó / fotó ablak: a hozzászólás-oszlop nem takarja ki a fejléc kezelőit (‹ › lapozás, Mind jóváhagyása) – ami fedné, az alatt kezdődik"
},
{
"id": "c6a0028481",
"at": "2026-11-30T16:28:54+02:00",
"msg": "Projekt: az átadási link a 4. lépés (Kész) kártyáján, a külön Kész videók panel megszűnt; Számlázás: minden közös csoportbeli alprojekt vékony sor"
},
{
"id": "6dadfb53c5",
"at": "2026-11-30T14:26:48Z",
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
