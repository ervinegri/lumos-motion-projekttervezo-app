// Változásnapló (csak az Apps Script kérheti le a saját Google-tokenjével; az app az ügyvezetőnek adja tovább).
// A GitHub Action generálja – ne szerkeszd kézzel. A lista nem nyilvános: érzékeny részletek is lehetnek benne.
const ITEMS = [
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
},
{
"id": "617a84c404",
"at": "2026-12-10T23:15:20+01:00",
"msg": "Ügyfelek: a sor háttere nem átlátszó (ráállva sem)"
},
{
"id": "93afc95545",
"at": "2026-12-10T23:14:12+01:00",
"msg": "Ügyfelek: szélesebb ügyfél oszlop, keskenyebb kapcsolattartó, a cím nem vágódik le"
},
{
"id": "432fd27560",
"at": "2026-12-10T23:13:43+01:00",
"msg": "Ügyfelek fejléce egy sorban: cím, rövidebb kereső mellette, gombok; az ügyfélszám nem látszik"
},
{
"id": "6289e97f75",
"at": "2026-12-10T23:13:01+01:00",
"msg": "Ügyfelek: ceruza oszlop nélkül, a név fehér (sötét módban), álló tableten a „+ Új ügyfél” nem vágódik le"
},
{
"id": "7954879fdd",
"at": "2026-12-10T23:12:02+01:00",
"msg": "Források / Ügyfelek fejléce álló tableten: a gombok új sorba törnek, nem vágódnak le"
},
{
"id": "56140d3e9f",
"at": "2026-12-10T23:11:38+01:00",
"msg": "Érintőképernyő: lehúzáskor nem tűnik el a felső sáv (a böngésző rugós túlhúzása kikapcsolva, a saját frissítés marad)"
}
];
const allowed = require('./_auth.js');
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store'); res.setHeader('Content-Type', 'application/json');
  if (!(await allowed(req, res))) return;
  res.end(JSON.stringify({ items: ITEMS }));
};
module.exports.items = ITEMS;   // a gyors út (api/_gasrt.js) innen olvassa
