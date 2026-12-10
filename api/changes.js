// Változásnapló (csak az Apps Script kérheti le a saját Google-tokenjével; az app az ügyvezetőnek adja tovább).
// A GitHub Action generálja – ne szerkeszd kézzel. A lista nem nyilvános: érzékeny részletek is lehetnek benne.
const ITEMS = [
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
},
{
"id": "74f0e0e018",
"at": "2026-12-10T22:35:04+01:00",
"msg": "Ügyfelek és Források: tableten / telefonon a táblázatok a képernyő széléig érnek (oldalankénti body[data-tab])"
},
{
"id": "c228ad0032",
"at": "2026-12-10T22:31:58+01:00",
"msg": "Beszélgetés: nincs külön „rögzítve” jegyzet, ha összefoglaló készül"
},
{
"id": "4fdaa80d30",
"at": "2026-12-10T22:31:39+01:00",
"msg": "Beszélgetés rögzítése: a személyes megbeszélés és a telefonhívás egy lehetőség (visszhangszűrő nélkül, hogy a kihangosított fél is hallatsszon)"
},
{
"id": "b726d2d2bb",
"at": "2026-12-10T22:29:23+01:00",
"msg": "Beszélgetés visszahallgatása az app saját lejátszójával (a hangfájlt az app adja át darabokban – iPaden a Drive-lejátszó bejelentkezést kért)"
},
{
"id": "ca0218b79f",
"at": "2026-12-10T22:26:23+01:00",
"msg": "Beszélgetés: „Következő lépésnek” a nyitott lehetőség mezőit is frissíti (és a hosszú javaslatot a mező hosszára rövidíti); visszahallgatás az appban"
},
{
"id": "4cbe3ab12c",
"at": "2026-12-10T22:24:11+01:00",
"msg": "Beszélgetés: az átirat állapota százalékkal; iPaden a hangszintmérő a mikrofonsáv másolatát figyeli (a sáv mozog)"
},
{
"id": "846cbf2ca2",
"at": "2026-12-10T22:20:59+01:00",
"msg": "Mikrofon-hiba iPaden: pontos teendő (Beállítások → Appok → Safari → Mikrofon), eszköznévvel"
},
{
"id": "33facd87e8",
"at": "2026-12-10T22:16:29+01:00",
"msg": "Ügyfelek: Adószám és Szerződés oszlop nélkül, keret nélkül, vízszintes görgetés nélkül"
},
{
"id": "d8ffee99e5",
"at": "2026-12-10T22:14:39+01:00",
"msg": "Tablet: frissítéskor nem marad oldalra elgörgetve az oldal; a naptár eszközsora a saját sávjában görget, nem szélesíti az oldalt"
}
];
const allowed = require('./_auth.js');
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store'); res.setHeader('Content-Type', 'application/json');
  if (!(await allowed(req, res))) return;
  res.end(JSON.stringify({ items: ITEMS }));
};
module.exports.items = ITEMS;   // a gyors út (api/_gasrt.js) innen olvassa
