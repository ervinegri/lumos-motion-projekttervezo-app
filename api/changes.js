// Változásnapló (csak az Apps Script kérheti le a saját Google-tokenjével; az app az ügyvezetőnek adja tovább).
// A GitHub Action generálja – ne szerkeszd kézzel. A lista nem nyilvános: érzékeny részletek is lehetnek benne.
const ITEMS = [
{
"id": "6afa754b59",
"at": "2026-12-15T23:35:50+01:00",
"msg": "Ügyfélportál: a Megnézem jelzés kikerült (az egész kártya kattintható)"
},
{
"id": "5a9eb9a51f",
"at": "2026-12-15T23:34:58+01:00",
"msg": "Ügyfélportál: a tábla a fejléccel egy szélességben ér véget"
},
{
"id": "623511e946",
"at": "2026-12-15T23:34:40+01:00",
"msg": "Lejátszó: kurzor el – a sebesség-szám és a csúszka azonnal, a vezérlőkkel együtt tűnik el"
},
{
"id": "49b742de83",
"at": "2026-12-15T23:31:15+01:00",
"msg": "Ügyfélportál javítás-ablak: pCloud mappalinkből is a videót játssza (mint a jóváhagyó oldal), hibánál az eredetire / linkre vált"
},
{
"id": "7909e1baef",
"at": "2026-12-15T23:29:46+01:00",
"msg": "Utómunka ⚙️: a Nyersanyag átadása kikerült (kártyaként hozható létre)"
},
{
"id": "32f089a145",
"at": "2026-12-15T23:27:29+01:00",
"msg": "Videó ablak: »Küldés az ügyfélnek« csak ha a módosítási kérés óta új változat van"
},
{
"id": "769bd102b5",
"at": "2026-12-15T23:25:21+01:00",
"msg": "Briefre vár csak az Utómunkára vár oszlopban (utómunka kezdetekor megszűnik)"
},
{
"id": "24ff56f4cc",
"at": "2026-12-15T23:24:32+01:00",
"msg": "Kártya ⚙️: tömörebb prioritás-sor"
},
{
"id": "d5123ecdc0",
"at": "2026-12-15T23:24:18+01:00",
"msg": "Kártya: prioritás nélkül nincs P jel"
},
{
"id": "0c378e1bd7",
"at": "2026-12-15T23:23:21+01:00",
"msg": "Kártya ⚙️: Prioritás – Nincs gomb"
},
{
"id": "66caa207f5",
"at": "2026-12-15T23:22:49+01:00",
"msg": "Kártya ⚙️: Prioritás egy sorban"
},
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
"id": "92781fc70c",
"at": "2026-12-15T21:55:32Z",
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
