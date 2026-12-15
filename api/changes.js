// Változásnapló (csak az Apps Script kérheti le a saját Google-tokenjével; az app az ügyvezetőnek adja tovább).
// A GitHub Action generálja – ne szerkeszd kézzel. A lista nem nyilvános: érzékeny részletek is lehetnek benne.
const ITEMS = [
{
"id": "761774ce01",
"at": "2026-12-15T23:21:45+01:00",
"msg": "Videó ablak: Briefre vár és Projekt megnyitása gomb kikerült; prioritás a kártya ⚙️ menüjébe került"
},
{
"id": "7dfe799ceb",
"at": "2026-12-15T23:21:02+01:00",
"msg": "Briefre vár ⚙️: a kártyán látott állapot szerint kapcsol (levétel működik), helyi állapot azonnal frissül"
},
{
"id": "038ced8df9",
"at": "2026-12-15T23:18:31+01:00",
"msg": "Videó ablak: a pCloud-mappa gomb kikerült (a kártya ⚙️ menüjében van)"
},
{
"id": "7c02e43755",
"at": "2026-12-15T23:18:02+01:00",
"msg": "Kártya ⚙️: Briefre vár be / ki"
},
{
"id": "e7ef61e003",
"at": "2026-12-15T23:17:31+01:00",
"msg": "Ügyfélportál javítás-ablak: ugyanaz a lejátszó, mint a jóváhagyó oldalon (zöld ▶, zöld csúszka, sebesség, teljes képernyő)"
},
{
"id": "084ff33c40",
"at": "2026-12-15T23:15:17+01:00",
"msg": "Ügyfélportál: a tartalom középen"
},
{
"id": "3159abe4ed",
"at": "2026-12-15T23:14:52+01:00",
"msg": "Utómunka ⚙️: »Utómunka-felelős« magyarázat nélkül"
},
{
"id": "a0f0e6102a",
"at": "2026-12-15T23:14:23+01:00",
"msg": "Utómunka ⚙️: a »Kártyák törlése« kikerült (a kártyák saját ⚙️ menüjében van)"
},
{
"id": "cb338e71b6",
"at": "2026-12-15T23:13:47+01:00",
"msg": "Kártya ⚙️: »pCloud almappa beállításai«"
},
{
"id": "981e0f066a",
"at": "2026-12-15T23:13:16+01:00",
"msg": "Utómunka tábla: a ⚙️ minden kártya jobb alsó sarkában"
},
{
"id": "607b508af3",
"at": "2026-12-15T23:12:45+01:00",
"msg": "Ügyfélportál: oszlopok legfeljebb 280 px szélesek"
},
{
"id": "02aa0a1c30",
"at": "2026-12-15T23:12:25+01:00",
"msg": "Utómunka tábla: minden kártyán ⚙️ (pCloud-mappa, kártya törlése; jóváhagyottnál kivétel)"
},
{
"id": "8f037a6fa7",
"at": "2026-12-15T23:11:36+01:00",
"msg": "Ügyfélportál: telefonon kisebb belső margó"
},
{
"id": "ca7a060721",
"at": "2026-12-15T23:11:15+01:00",
"msg": "Ügyfélportál: teljes szélesség, szürke szegély és keret nélkül"
},
{
"id": "2645d56124",
"at": "2026-12-15T23:09:12+01:00",
"msg": "Ügyfélportál: a Briefre vár kártyán az ügyfél megírja a briefet (hozzászólásként a videóhoz, a jelzés lekerül, vágó + ügyvezető értesítést kap)"
},
{
"id": "af001775d4",
"at": "2026-12-15T23:07:47+01:00",
"msg": "Ügyfélportál előnézet: az ügyfél nem kerül a címsorba (régi ?c= címek ne hozzák vissza a korábbi ügyfelet)"
},
{
"id": "339e702748",
"at": "2026-12-15T23:03:40+01:00",
"msg": "Időkód megjelenítése »▶ 0:30« (képkocka nélkül) a jóváhagyó oldalon és a portálon; a szöveg és az ugrás képkockapontos marad"
},
{
"id": "4e024f08b7",
"at": "2026-12-15T22:58:47+01:00",
"msg": "Ügyfélportál: fehér kártyák oszlopszínű bal csíkkal, Megnézem ▸ a rájuk várónál, ✓ a jóváhagyottnál; jóváhagyó oldal: időkód gomb a fájlcsatolás mellett"
},
{
"id": "05c17495cf",
"at": "2026-12-15T22:55:20+01:00",
"msg": "Dupla kattintásnál nem áll meg a videó; javítás-ablakban szóköz és dupla kattintás; Briefre vár halványabb"
},
{
"id": "f74d0b0132",
"at": "2026-12-15T22:52:46+01:00",
"msg": "Könnyített előnézet a javítás alatti videó ügyfél által látott változatából is (portál)"
},
{
"id": "9d6cc94675",
"at": "2026-12-15T22:51:59+01:00",
"msg": "Ügyfélportál: javítás alatti kártya sárga"
},
{
"id": "4bd7b5772c",
"at": "2026-12-15T22:50:45+01:00",
"msg": "Jóváhagyó oldal: dupla kattintás = teljes képernyő; a portál ablakában a szóköz / F / nyilak a videót vezérlik"
},
{
"id": "06e90e0251",
"at": "2026-12-15T22:46:07+01:00",
"msg": "Ügyfélportál: oszlopok egy sorban; jóváhagyó ablak: a gombok közvetlenül a videó alatt"
},
{
"id": "b84039ef97",
"at": "2026-12-15T22:44:48+01:00",
"msg": "Ügyfélportál javítás-ablak: kattintható időkódok, álló videónál a kérések oldalt"
},
{
"id": "1775814db4",
"at": "2026-12-15T22:42:14+01:00",
"msg": "Briefre vár: a videó kártyáján jelölhető (vezető / vágó), a vágás-táblán címke, az ügyfélportálon külön oszlop az Utómunkára vár előtt"
},
{
"id": "39b78fe116",
"at": "2026-12-15T22:37:52+01:00",
"msg": "Ügyfélportál: javítás alatti videónál a kérések fölött a jelenlegi (az ügyfél által látott) változat lejátszható"
},
{
"id": "bcc1c02bec",
"at": "2026-12-15T22:36:11+01:00",
"msg": "Ügyfél-ablak: az ügyfélportál rész saját kék kártyán, a portál-gombok egy csoportban"
},
{
"id": "fd45f59b2e",
"at": "2026-12-15T22:34:12+01:00",
"msg": "Ügyfélportál: Google-fiók jelzés jól látható címkeként, a névsorban közvetlenül az e-mail-cím után"
},
{
"id": "b69d188f48",
"at": "2026-12-15T21:32:32Z",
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
