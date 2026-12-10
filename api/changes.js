// Változásnapló (csak az Apps Script kérheti le a saját Google-tokenjével; az app az ügyvezetőnek adja tovább).
// A GitHub Action generálja – ne szerkeszd kézzel. A lista nem nyilvános: érzékeny részletek is lehetnek benne.
const ITEMS = [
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
},
{
"id": "470201e4f4",
"at": "2026-12-10T23:09:08+01:00",
"msg": "Videónézet X: lekerekített négyzet, szimmetrikus, visszafogottabb"
},
{
"id": "3858c217ce",
"at": "2026-12-10T23:08:19+01:00",
"msg": "Projektoldal tableten / telefonon: a részek faltól falig érnek"
},
{
"id": "bdc40f2526",
"at": "2026-12-10T23:07:37+01:00",
"msg": "Videónézet: nagyobb, jól látható bezáró X"
},
{
"id": "ac65c9df18",
"at": "2026-12-10T23:07:14+01:00",
"msg": "Tablet: nyitott billentyűzetnél a teljes képernyős ablak a billentyűzet fölé szűkül – a gépelt szöveg látszik"
},
{
"id": "16796ccd1c",
"at": "2026-12-10T23:06:14+01:00",
"msg": "Videónézet: az Időkód gombról lekerült az „Enter” jelzés"
},
{
"id": "91d5542aa9",
"at": "2026-12-10T23:05:07+01:00",
"msg": "Utómunka-tábla: minden oszlop egyforma széles"
},
{
"id": "270bd2bf15",
"at": "2026-12-10T23:04:27+01:00",
"msg": "Fejléc: a harang mindig a jobb szélen, a felhasználó után (minden méretben)"
},
{
"id": "106ee60e34",
"at": "2026-12-10T23:04:04+01:00",
"msg": "Ügyfelek: ugyanaz a táblázat-felépítés, mint a Forrásoknál (név vastagon + cím, kapcsolattartó, másolható telefon / e-mail, ✎)"
},
{
"id": "9395cbf160",
"at": "2026-12-10T23:03:05+01:00",
"msg": "Zárolt adatlap (munkatárs, eszköz, ügyfél): a Törlés gomb csak a szerkesztés feloldása után jelenik meg"
},
{
"id": "b7238fbb0b",
"at": "2026-12-10T23:02:16+01:00",
"msg": "Álló tablet: a naptár felső eszközsora egy sorban"
},
{
"id": "724537e7fe",
"at": "2026-12-10T23:01:27+01:00",
"msg": "Tablet: kevesebb üres hely az oldal és az ablakok alján"
},
{
"id": "dff81a7517",
"at": "2026-12-10T22:59:33+01:00",
"msg": "Ügyfelek / Források: a szél nélküli táblázat valóban érvényesül (a #view szabálya erősebb volt)"
},
{
"id": "a8fce94e42",
"at": "2026-12-10T22:50:26+01:00",
"msg": "Beszélgetés lejátszója: sebesség 1× / 1,5× / 2× (megjegyzi)"
},
{
"id": "886e157fa3",
"at": "2026-12-10T22:47:06+01:00",
"msg": "Tablet: az ablakok teljes képernyőn nyílnak"
},
{
"id": "86bccd518b",
"at": "2026-12-10T22:38:04+01:00",
"msg": "Beszélgetés visszahallgatása: nagyobb darabok, párhuzamos letöltés, előtöltés a lehetőség megnyitásakor, a letöltött felvétel a böngészőben tárolva (legközelebb azonnal szól)"
},
{
"id": "81eb3db379",
"at": "2026-12-10T22:35:44+01:00",
"msg": "Beszélgetés lejátszója: saját, jól látható vezérlő (vastag csúszka, idő, ±10 mp) – az iPad beépítettjén nem látszott a sáv"
}
];
const allowed = require('./_auth.js');
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store'); res.setHeader('Content-Type', 'application/json');
  if (!(await allowed(req, res))) return;
  res.end(JSON.stringify({ items: ITEMS }));
};
module.exports.items = ITEMS;   // a gyors út (api/_gasrt.js) innen olvassa
