// Változásnapló (csak az Apps Script kérheti le a saját Google-tokenjével; az app az ügyvezetőnek adja tovább).
// A GitHub Action generálja – ne szerkeszd kézzel. A lista nem nyilvános: érzékeny részletek is lehetnek benne.
const ITEMS = [
{
"id": "c18a41a2cc",
"at": "2026-12-01T20:53:58Z",
"msg": "Fizetések: Összesen (levonás előtt) → 🚨 Díjcsökkentések → Összesen levonásokkal; a cellák a levonás előtti díjat mutatják"
},
{
"id": "2726640d0e",
"at": "2026-12-01T20:53:42Z",
"msg": "Értesítésre koppintás: a valódi ok – window.S mindig undefined volt (az S const), így az app sosem tudta, hogy betöltött"
},
{
"id": "71affc9b9a",
"at": "2026-12-01T20:53:18Z",
"msg": "Díjösszesítő: a bennhagyott egyenleg sorként a Kifizetendő összesen előtt, és hozzáadódik a kifizetendőhöz"
},
{
"id": "6a0924980c",
"at": "2026-12-01T20:46:36Z",
"msg": "Ügyvezetői próbaértesítés egy valódi videóra (a koppintás útjának ellenőrzéséhez)"
},
{
"id": "886ad7ac3b",
"at": "2026-12-01T20:45:57Z",
"msg": "Értesítésre koppintás: ideiglenes hibakeresési napló (service worker + app → Vercel-napló)"
},
{
"id": "be3bc179eb",
"at": "2026-12-01T20:42:06Z",
"msg": "Fizetések: 🚨 Díjcsökkentések összesítő sor az Összesen fölött (szakemberenként és összesen)"
},
{
"id": "7352492c9b",
"at": "2026-12-01T20:41:57Z",
"msg": "iPhone: értesítésre koppintva a projekt és a videó nyíljon meg"
},
{
"id": "d93521a349",
"at": "2026-12-01T20:39:42Z",
"msg": "Díjösszesítő: a bennhagyott egyenleg a Kifizetendő összesen alá került (levélben és szövegben is)"
},
{
"id": "7b288684e0",
"at": "2026-12-01T20:37:04Z",
"msg": "Díjösszesítő: a levonások tételesen (megjegyzéssel / projekttel), Esc a szerkeszthető levélből is bezár"
},
{
"id": "7fed5c2c7b",
"at": "2026-12-01T20:36:09Z",
"msg": "Banki kiadások: duplikátum összekapcsolása a meglévő tétellel, külföldi kártyás tétel ÁFA nélkül (Submagic)"
},
{
"id": "010a2b0aaf",
"at": "2026-12-01T20:28:44Z",
"msg": "Ügyfélnek küldött videólevél: a küldő kolléga saját címéről, ne a telepítő címéről más nevével"
},
{
"id": "30c70fe75f",
"at": "2026-12-01T20:21:55Z",
"msg": "Díjcsökkentő levél: a szerkeszthető szöveg végéről az „Üdvözlettel:” törölve (az aláírásban benne van)"
},
{
"id": "f56f78f64a",
"at": "2026-12-01T20:19:55Z",
"msg": "Díjcsökkentés: az egész levél helyben szerkeszthető, alatta a küldő aláírása"
},
{
"id": "7bf47512f8",
"at": "2026-12-01T20:18:04Z",
"msg": "Díjcsökkentés ablak: esetlista, bizonyíték, másolat-pipa és levélcímke törölve – kategória + a szerkeszthető levél marad"
},
{
"id": "df74c09aa5",
"at": "2026-12-01T20:13:46Z",
"msg": "Díjcsökkentés ablak: levélnézet formázható indoklással, felesleges feliratok nélkül"
},
{
"id": "950e1aeb3a",
"at": "2026-12-01T20:09:47Z",
"msg": "Díjcsökkentés lezárt projekten felnyitás nélkül; mentetlen módosítás nem akasztja el"
},
{
"id": "e753e6396a",
"at": "2026-12-01T20:05:34Z",
"msg": "Instrukció-sávok: behúzáskor és feltöltés után stabil sor (a fájlok alatta); képcsatolmány előnézete egér fölé vive"
},
{
"id": "af788d68d0",
"at": "2026-12-01T20:05:15Z",
"msg": "Naptár idővonal: felugró ablak mellett sem csúszik fel az oldal (nincs üres sáv alul)"
},
{
"id": "62cf8d1fd8",
"at": "2026-12-01T20:02:24Z",
"msg": "Vágói visszajelzés: nem jelenik meg, ha csak a vágó forgatott; a vágó maga nem címzett"
},
{
"id": "81fdc4e63b",
"at": "2026-12-01T20:01:31Z",
"msg": "Instrukció-sávok: a formázó eszköztár a sáv színét követi (lila / kék)"
},
{
"id": "097860b457",
"at": "2026-12-01T19:59:52Z",
"msg": "Naptár idővonal: a keret mindig a képernyő aljáig ér, a dátumsor görgetéskor a csoportfejlécek fölött marad"
},
{
"id": "2e58899358",
"at": "2026-12-01T19:58:59Z",
"msg": "Utómunka-instrukciók: kék sáv"
},
{
"id": "e3eeaf6a58",
"at": "2026-12-01T19:58:37Z",
"msg": "Értesítésre koppintás: a projekt és a videó nyíljon meg (futó és zárt appnál is)"
},
{
"id": "e4584167fe",
"at": "2026-12-01T19:58:31Z",
"msg": "Instrukció-sávok: nincs „＋ Instrukció …” felirat a fejlécben, az utómunka-mezőből kikerül a példa-placeholder"
},
{
"id": "d57e707ae1",
"at": "2026-12-01T19:55:54Z",
"msg": "Instrukció-sávok: Fájl csatolása és E-mailt kap egy sorban; a vágói visszajelzés mezőjéből kikerül a példa-placeholder"
},
{
"id": "8f5fce88b9",
"at": "2026-12-01T19:54:31Z",
"msg": "E-mailt kap lista: a ki nem pipált név csak halvány, nincs áthúzva"
},
{
"id": "a691052395",
"at": "2026-12-01T19:54:24Z",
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
