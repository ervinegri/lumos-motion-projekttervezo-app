// Változásnapló (csak az Apps Script kérheti le a saját Google-tokenjével; az app az ügyvezetőnek adja tovább).
// A GitHub Action generálja – ne szerkeszd kézzel. A lista nem nyilvános: érzékeny részletek is lehetnek benne.
const ITEMS = [
{
"id": "4b7a8bb3f2",
"at": "2026-12-01T22:39:19+01:00",
"msg": "Saját lejátszó tekerősáv: egyszerre egy ugrás, touch-action, pontos pozíció-visszajelzés"
},
{
"id": "6ae8303495",
"at": "2026-12-01T22:37:41+01:00",
"msg": "Saját érintős lejátszó közös fájlba (vplayer.js): ügyfél-jóváhagyó oldalon is; Módosítás kérése gomb ↩ ikonnal"
},
{
"id": "13201d3d42",
"at": "2026-12-01T22:36:37+01:00",
"msg": "Saját lejátszó: koppintás a képen indít/megállít (pointerup a lejátszó területén)"
},
{
"id": "55459edfce",
"at": "2026-12-01T22:35:46+01:00",
"msg": "Videóablak telefonon: kompakt gombsorok (időkód, jelölés, fájl, küldés)"
},
{
"id": "5a53640aa4",
"at": "2026-12-01T22:35:11+01:00",
"msg": "Saját lejátszó: a kép koppintása ne váltson kétszer (a vidScrub már kezeli)"
},
{
"id": "6e1f867890",
"at": "2026-12-01T22:34:06+01:00",
"msg": "Telefonon saját lejátszó-felület: lejátszás közben semmi nem takarja a videót"
},
{
"id": "5cae2b6990",
"at": "2026-12-01T21:33:13Z",
"msg": "Naptár: a vezető is a lakattal jelöli a saját foglalt napjait (a „Ki mikor foglalt” lista helyett)"
},
{
"id": "84211010c7",
"at": "2026-12-01T22:32:41+01:00",
"msg": "Lejátszó gombjai: CSS-sel rejtve lejátszás közben (a controls nem kerül le, így nem áll meg a videó)"
},
{
"id": "8b6beaa015",
"at": "2026-12-01T21:32:09Z",
"msg": "Kitöltési minták (placeholderek) törlése a szövegdobozokból"
},
{
"id": "030eddadeb",
"at": "2026-12-01T22:31:42+01:00",
"msg": "Lejátszó gombjai azonnal eltűnnek play-nél"
},
{
"id": "ef05e10e7c",
"at": "2026-12-01T22:30:38+01:00",
"msg": "Telefonon lejátszáskor eltűnnek a lejátszó gombjai és a sötétítés; koppintásra előjönnek"
},
{
"id": "2fdffadb68",
"at": "2026-12-01T21:28:55Z",
"msg": "Videóablak: alsó Bezárás gomb nélkül (× és Esc zár)"
},
{
"id": "2fbb9e1713",
"at": "2026-12-01T21:27:02Z",
"msg": "Videóablak: hozzászólás küldése után nyitva marad"
},
{
"id": "d13f3da5f2",
"at": "2026-12-01T21:26:38Z",
"msg": "Videóablak: kártyára kattintva nincs ‹ 1/2 › léptető az oszlop videói között"
},
{
"id": "09129d56e9",
"at": "2026-12-01T21:23:48Z",
"msg": "Videóablak, belső ellenőrzés: „💬 Küldés a vágónak” – kérdés/üzenet állapotváltás nélkül"
},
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
}
];
const allowed = require('./_auth.js');
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store'); res.setHeader('Content-Type', 'application/json');
  if (!(await allowed(req, res))) return;
  res.end(JSON.stringify({ items: ITEMS }));
};
module.exports.items = ITEMS;   // a gyors út (api/_gasrt.js) innen olvassa
