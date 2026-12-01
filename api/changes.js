// Változásnapló (csak az Apps Script kérheti le a saját Google-tokenjével; az app az ügyvezetőnek adja tovább).
// A GitHub Action generálja – ne szerkeszd kézzel. A lista nem nyilvános: érzékeny részletek is lehetnek benne.
const ITEMS = [
{
"id": "708beb721f",
"at": "2026-12-01T22:18:30+01:00",
"msg": "Ma gomb nem marad a videó-ablak felett; foglalt napok egyben mentése (timeoffBusySync), mentés-jelző és kilépés-védelem"
},
{
"id": "611a95dca5",
"at": "2026-12-01T21:14:00Z",
"msg": "Díjösszesítő: a számla megjegyzése a szerepkörből (vágó → videóvágás); a korrekció külön doboza törölve (redundáns), a rögzítő a tábla sorában"
},
{
"id": "fcc36ae0cf",
"at": "2026-12-01T21:11:19Z",
"msg": "Díjösszesítő: Levonás oszlop csak díjcsökkentésnél, egyébként egy Díj oszlop (korrekció mínuszos sorként)"
},
{
"id": "c0682abeac",
"at": "2026-12-01T21:08:08Z",
"msg": "Fizetések: Összesen (korrekció és levonás nélkül) → ± Korrekció → 🚨 Díjcsökkentések → Összesen levonásokkal"
},
{
"id": "b7fb3a196e",
"at": "2026-12-01T21:06:49Z",
"msg": "Díjösszesítő: az irodabér sorából kivéve a 🏢 jel (az archivált levélben hibás karakterként jelent meg)"
},
{
"id": "1329decca8",
"at": "2026-12-01T21:00:52Z",
"msg": "Díjösszesítő: a köztes „Novemberi díjak (levonásokkal)” sor kivéve a bennhagyott egyenleg elől"
},
{
"id": "f7648ea957",
"at": "2026-12-01T20:58:00Z",
"msg": "Díjösszesítő: „Novemberi díjak összesen” és „Novemberi díjak levonásokkal” feliratok (a hónap neve dinamikus)"
},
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
}
];
const allowed = require('./_auth.js');
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store'); res.setHeader('Content-Type', 'application/json');
  if (!(await allowed(req, res))) return;
  res.end(JSON.stringify({ items: ITEMS }));
};
module.exports.items = ITEMS;   // a gyors út (api/_gasrt.js) innen olvassa
