// Változásnapló (csak az Apps Script kérheti le a saját Google-tokenjével; az app az ügyvezetőnek adja tovább).
// A GitHub Action generálja – ne szerkeszd kézzel. A lista nem nyilvános: érzékeny részletek is lehetnek benne.
const ITEMS = [
{
"id": "5fac30b8ac",
"at": "2026-11-30T13:39:45+02:00",
"msg": "Projekt megnyitása linkről / előzményből is: utómunkában az Utómunka szakasz nyitva"
},
{
"id": "eab17f8f37",
"at": "2026-11-30T13:39:45+02:00",
"msg": "Videóablak: a hozzászólás-oszlop a rács teljes magasságát kitölti (nem abszolút), a cím magasságától"
},
{
"id": "22a7481c9d",
"at": "2026-11-30T13:37:36+02:00",
"msg": "Kész lépés: videó(k) megnyitása gomb"
},
{
"id": "17dda14950",
"at": "2026-11-30T13:35:27+02:00",
"msg": "Jóváhagyott fotó/videó: nincs link-csere és prioritás"
},
{
"id": "e748b7135f",
"at": "2026-11-30T13:34:34+02:00",
"msg": "Videóablak: a hozzászólás-oszlop abszolút helyzetben – a videó középen marad"
},
{
"id": "0af05cd61b",
"at": "2026-11-30T12:15:55+02:00",
"msg": "Videóablak: időkód/jelölés/fájl vissza a jobb oszlopba; az írórész az oszlop alján, a lábléc gombjai fölött"
},
{
"id": "972fef623d",
"at": "2026-11-30T12:15:18+02:00",
"msg": "Videóablak: korábbi verziónál nincs írás, a jóváhagyás/módosítás gombok szürkék"
},
{
"id": "5c711c8b91",
"at": "2026-11-30T12:14:38+02:00",
"msg": "Videóablak: időkód, jelölés, fájl csatolása a lábléc gombsorában"
},
{
"id": "888657898e",
"at": "2026-11-30T12:13:53+02:00",
"msg": "Videóablak: verzióváltó és ✕ egy sorban az oszlop tetején"
},
{
"id": "d6a2779958",
"at": "2026-11-30T11:50:58+02:00",
"msg": "Ellenőrzésre küldés értesítő: „X ellenőrzésre küldte.”"
},
{
"id": "f8d9e8ea0b",
"at": "2026-11-30T11:49:15+02:00",
"msg": "Videóablak: verzióváltó a formázó sáv fölött"
},
{
"id": "b891820b9f",
"at": "2026-11-30T11:45:09+02:00",
"msg": "Videóablak: verzióváltó a hozzászólások fölött; üres-verzió szöveg törölve"
},
{
"id": "8f84547d15",
"at": "2026-11-30T11:38:15+02:00",
"msg": "Lehetőség: Mentés után az ablak bezárul"
},
{
"id": "4a5c0cbe39",
"at": "2026-11-30T10:33:24+02:00",
"msg": "Videóablak: ✕ a jobb felső sarokban; a hozzászólás-oszlop a cím magasságától a lábléc gombjaiig ér"
},
{
"id": "7da0527f41",
"at": "2026-11-30T10:29:27+02:00",
"msg": "Ügyfél-visszaigazolás az info@ címről"
},
{
"id": "893f4d7c8b",
"at": "2026-11-30T10:26:12+02:00",
"msg": "Belső levelek feladóneve: aki a műveletet végezte (pl. „Ervin · Projekttervező”)"
},
{
"id": "ea0b20179c",
"at": "2026-11-30T10:23:51+02:00",
"msg": "Videóablak: a hozzászólás-oszlop a képernyő tetejéig ér"
},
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
"id": "c6ab5a88af",
"at": "2026-11-30T08:11:25Z",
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
