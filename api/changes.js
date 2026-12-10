// Változásnapló (csak az Apps Script kérheti le a saját Google-tokenjével; az app az ügyvezetőnek adja tovább).
// A GitHub Action generálja – ne szerkeszd kézzel. A lista nem nyilvános: érzékeny részletek is lehetnek benne.
const ITEMS = [
{
"id": "bde0a3c548",
"at": "2026-12-10T22:43:54Z",
"msg": "Kulcs banki feladás: a beérkező vevői befizetések a Kulcs Főkönyvi Adatimporterének (6-os Bank típus, .csv/.001/.002), bankszámla → főkönyvi szám beállítás, devizás árfolyam, feladva-jelölés"
},
{
"id": "ec6b955028",
"at": "2026-12-10T23:43:15+01:00",
"msg": "Ügyfél: a pénzügyi kapcsolattartó átvétele kompaktan, a pipa sorában"
},
{
"id": "df56c2ade2",
"at": "2026-12-10T23:42:52+01:00",
"msg": "Zárolt adatlap: a lakat feloldás után is a helyén marad (🔓, újra megnyomva visszazár), feloldáskor nem ugrik fel a billentyűzet"
},
{
"id": "0bf7408860",
"at": "2026-12-10T23:41:38+01:00",
"msg": "Ügyfél: a pénzügyi kapcsolattartó egy gombbal a kapcsolattartó vagy a cég képviselője lehet"
},
{
"id": "fcbf95b693",
"at": "2026-12-10T23:40:31+01:00",
"msg": "Ügyfelek keresése: ügyvezetőre (képviselő), pénzügyi és projekt-kapcsolattartóra is"
},
{
"id": "29f2d640df",
"at": "2026-12-10T23:39:59+01:00",
"msg": "Ügyfelek: a kereső a gombokig ér"
},
{
"id": "a58103a0db",
"at": "2026-12-10T23:39:28+01:00",
"msg": "Közös számla TIG-ből: a TIG-en kívüli (pl. másik havi) projekt is bejelölhető"
},
{
"id": "10880d9e59",
"at": "2026-12-10T23:39:02+01:00",
"msg": "Számla: figyelmeztetés, ha a (közös) számla projektje még nem teljesült"
},
{
"id": "73d2a72252",
"at": "2026-12-10T23:37:44+01:00",
"msg": "Közös számla: más hónap már teljesített, még nem számlázott munkája is ugyanarra a számlára tehető (pl. novemberi + decemberi lapszemle)"
},
{
"id": "78ecc462e2",
"at": "2026-12-10T23:36:01+01:00",
"msg": "Fizetések: a „Projekt neve” sarokcella a fejléc-sorral együtt ragad (nem csúszik le), és felül marad oldalra görgetéskor"
},
{
"id": "c66dc8cea8",
"at": "2026-12-10T23:34:48+01:00",
"msg": "iPad / iPhone: a képernyő szélének húzása nem lapoz vissza / előre az appon belül (nincs előzmény-bejegyzés)"
},
{
"id": "d0db17c00b",
"at": "2026-12-10T23:34:33+01:00",
"msg": "Frissítés-sáv: „Mi változott?” érintésre is kinyitja az újdonságokat; Források: ceruza oszlop nélkül"
},
{
"id": "cd9f2be05e",
"at": "2026-12-10T23:31:59+01:00",
"msg": "Formázó sáv az ajánlat-, szerződés-, értékelés-, ügyfél-jóváhagyó, projektmappa-, nyersanyag- és alvállalkozói levélben is (a háttér HTML-lé alakítja); nagyobb, körvonalas X; a naptár eszközsora nem húzható; fejléc a szélekig"
},
{
"id": "554017877d",
"at": "2026-12-10T23:28:56+01:00",
"msg": "Minden ablak: nagyobb, körvonalas bezáró X"
},
{
"id": "8b277afdaa",
"at": "2026-12-10T23:26:58+01:00",
"msg": "TIG: az ügyfél további, már teljesített (pl. e havi) munkái is felvehetők ugyanarra a TIG-re; több hónapnál az időszak „november – december”"
},
{
"id": "8cb5469db2",
"at": "2026-12-10T23:26:11+01:00",
"msg": "Tablet: a teljes képernyős ablak tartalma az ablakon belül görget (nem lóg ki, nem látszik át)"
},
{
"id": "0d2e9ab3db",
"at": "2026-12-10T23:23:40+01:00",
"msg": "Bérkalkulátor: a csúszka legfeljebb 1 millió Ft"
},
{
"id": "cc5ec403dc",
"at": "2026-12-10T23:22:54+01:00",
"msg": "Táblázatok: ha keskenyebbek a helyüknél, középre kerülnek"
},
{
"id": "ee74df8ba6",
"at": "2026-12-10T23:22:44+01:00",
"msg": "Fizetések: a tábla a képernyő aljáig ér (a maradék helyet kitölti)"
},
{
"id": "b7b2e79bb2",
"at": "2026-12-10T23:22:04+01:00",
"msg": "Fizetések: a rögzített oszlop sávozása a táblázatéval egyezik"
},
{
"id": "b8cc866c56",
"at": "2026-12-10T23:21:50+01:00",
"msg": "Fizetések: oldalra görgetéskor a fejléc nevei nem csúsznak a projektnév-oszlopra (átlátszatlan, felül lévő rögzített oszlop)"
},
{
"id": "6924e00837",
"at": "2026-12-10T23:19:57+01:00",
"msg": "Források / Leltár fejléce kitölti a sort, így az „+ Új …” gomb a jobb szélre kerül"
},
{
"id": "083c6b0f71",
"at": "2026-12-10T23:19:47+01:00",
"msg": "Fejlécek: az „+ Új …” gomb mindig jobbra szélen"
},
{
"id": "e849110538",
"at": "2026-12-10T23:19:31+01:00",
"msg": "Leltár fekvő nézetben: tételenként egy sor"
},
{
"id": "2206d43bde",
"at": "2026-12-10T23:19:20+01:00",
"msg": "Források fekvő nézetben: minden munkatárs egy sorban (név · cég, szerepek · részletek)"
},
{
"id": "b19c51fe68",
"at": "2026-12-10T23:19:05+01:00",
"msg": "Források fekvő nézetben: szélesebb Szerepek, keskenyebb E-mail oszlop"
},
{
"id": "126c64dadd",
"at": "2026-12-10T23:17:32+01:00",
"msg": "Naptár: nézetváltáskor (idővonal / havi) nem ugrálnak a gombok – a havi kapcsoló helye idővonalon is megmarad"
},
{
"id": "35ab83af05",
"at": "2026-12-10T23:17:14+01:00",
"msg": "Naptár tableten / telefonon: szél nélkül; a havi nézet 7 egyforma oszlop, a képernyő szélességén (nem csúszik el balra)"
},
{
"id": "6de6ac3401",
"at": "2026-12-10T23:16:22+01:00",
"msg": "Leltár fejléce: a gombok a fülek sorában (a darabszám / érték felirat nélkül; a javításra váró jelzés marad)"
},
{
"id": "dc8f124f15",
"at": "2026-12-10T23:15:59+01:00",
"msg": "Források fejléce: a létszám nélkül, a gombok a fülek sorában (két sor helyett három nem kell); keskenyebb kijelzőn a Gmail-gomb csak ikon"
}
];
const allowed = require('./_auth.js');
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store'); res.setHeader('Content-Type', 'application/json');
  if (!(await allowed(req, res))) return;
  res.end(JSON.stringify({ items: ITEMS }));
};
module.exports.items = ITEMS;   // a gyors út (api/_gasrt.js) innen olvassa
