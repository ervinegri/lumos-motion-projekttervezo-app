// Változásnapló (csak az Apps Script kérheti le a saját Google-tokenjével; az app az ügyvezetőnek adja tovább).
// A GitHub Action generálja – ne szerkeszd kézzel. A lista nem nyilvános: érzékeny részletek is lehetnek benne.
const ITEMS = [
{
"id": "8c34cf20c8",
"at": "2026-11-29T20:53:29+02:00",
"msg": "Máshol (pl. Egri Ervin E.V.) kiállított számla sztornója: Opciók → Sztornó; a helyette rögzített számla lesz az érvényes, vagy rögzíthető az új"
},
{
"id": "db1b49d5af",
"at": "2026-11-29T20:45:53+02:00",
"msg": "Kifizetések frissítése: telefonon a gomb nem szélesedik (csak a forgó jel), nem tördel új sorba"
},
{
"id": "44a1a6d8ea",
"at": "2026-11-29T20:43:08+02:00",
"msg": "Telefon, Pénzügyek: 1. sor szerződött érték + levonások, 2. sor levonások után + termelés"
},
{
"id": "7896a87671",
"at": "2026-11-29T20:41:37+02:00",
"msg": "Telefon: Pénzügyek erősen tömörítve (érték és levonás utáni összeg egymás mellett, kisebb kártyák és mezők)"
},
{
"id": "b92fe2215d",
"at": "2026-11-29T20:39:44+02:00",
"msg": "Telefon: az utómunka-/stáb-instrukciók doboza a képernyő széléig, buborék nélkül"
},
{
"id": "8c4b2e1712",
"at": "2026-11-29T20:37:22+02:00",
"msg": "Telefon: a projekt kanbanja a képernyő széléig ér (a görgető doboz kapta a szélességet)"
},
{
"id": "9153b21771",
"at": "2026-11-29T20:35:11+02:00",
"msg": "Indítóképernyő logó nélkül (a logó csak egyszer jelenik meg, a telefon indítóképén)"
},
{
"id": "8996230b82",
"at": "2026-11-29T20:34:44+02:00",
"msg": "Telefon: a kanban a képernyő széléig ér"
},
{
"id": "955a396051",
"at": "2026-11-29T20:33:11+02:00",
"msg": "Indítóképernyő: eltolás nélkül – az iOS az indítóképet is a tartalomterületbe illeszti, így a két logó pontosan fedi egymást"
},
{
"id": "ece8fe6451",
"at": "2026-11-29T20:31:04+02:00",
"msg": "Sötét mód: az indítóképernyő is sötét (az app sajátja a beállítást követi; a telefon indítóképe a rendszer sötét módját)"
},
{
"id": "135a98749b",
"at": "2026-11-29T19:58:40+02:00",
"msg": "Belső ellenőrzésre váró videó: érthető figyelmeztetés „▶️ Megnézem” gombbal; a fül piros száma ide visz"
},
{
"id": "469155a714",
"at": "2026-11-29T19:55:39+02:00",
"msg": "Figyelmeztetések telefonon tömörebben (ikon és szöveg egy sorban, kis gombok, rövidebb szöveg)"
},
{
"id": "5ace2bb0c5",
"at": "2026-11-29T19:55:03+02:00",
"msg": "Telefonos indítás: az app indítóképernyőjének logója ugyanakkora és ugyanott van, mint a rendszer indítóképén (nem villan fel nagyobban)"
},
{
"id": "78fa58b564",
"at": "2026-11-29T17:39:00+02:00",
"msg": "Belső ellenőrzés levelének tárgya: „Jóváhagyásra vár:”"
},
{
"id": "63c2e56b53",
"at": "2026-11-29T17:34:03+02:00",
"msg": "Hozzászólás: a rejtett szövegdoboz nem látszik a formázott szerkesztő alatt (kétszer jelent meg a mező)"
},
{
"id": "76b5c088bd",
"at": "2026-11-29T16:51:18+02:00",
"msg": "Belső levelek egyenesen az info@ postafiókjából (domainszintű megbízással – így az info@ Elküldött mappájában is látszanak); a levelekben a formázás (félkövér, dőlt…) megjelenik, nem csillagként"
},
{
"id": "6310e14da9",
"at": "2026-11-29T15:43:31+02:00",
"msg": "Szakember-kártya: minden jóváhagyott videónál „Jóváhagyva”"
},
{
"id": "16ca64fda0",
"at": "2026-11-29T15:42:43+02:00",
"msg": "Szakember-kártya: „Jóváhagyva”"
},
{
"id": "f9409d7bde",
"at": "2026-11-29T15:35:35+02:00",
"msg": "Szakember-kártya: dátum nélkül"
},
{
"id": "ba68c4a091",
"at": "2026-11-29T15:33:43+02:00",
"msg": "Szakember-kártya: „Az ügyfél jóváhagyta” csak ügyféljóváhagyásnál; a háttér rögzíti, ki hagyta jóvá (okBy)"
},
{
"id": "c9d2028ed1",
"at": "2026-11-29T15:31:54+02:00",
"msg": "Szakember-kártya: „Jóváhagyva · dátum” – a félrevezető jóváhagyó-név nélkül"
},
{
"id": "ab00bfbc10",
"at": "2026-11-29T15:00:16+02:00",
"msg": "Értékelés-emlékeztető: „Nem kell” gomb a figyelmeztetésben (a figyelmeztetés eltűnik, naplózva)"
},
{
"id": "0df7350633",
"at": "2026-11-29T14:58:56+02:00",
"msg": "Értékelés-emlékeztető figyelmeztetés: érthetőbb szöveg (a projekt neve nem ismétlődik), és egy kattintással küldhető az emlékeztető"
},
{
"id": "526ac8191d",
"at": "2026-11-29T14:54:46+02:00",
"msg": "Kiküldött nyersanyag-levél: a küldő rendes (formázott, képes) aláírásával jelenik meg"
},
{
"id": "7ea861a4ce",
"at": "2026-11-29T14:53:11+02:00",
"msg": "Kiküldött nyersanyag-levél: szép, olvasható megjelenítés (fejléc, bekezdések, felsorolás, linkek, halvány aláírás, magyar dátum)"
},
{
"id": "f5b113197b",
"at": "2026-11-29T14:50:58+02:00",
"msg": "Hozzászólás: formázott szerkesztő (mint a jóváhagyó oldalon), az időkódok kék címkék; bezáráskor nem küldi el a beírt szöveget (piszkozat marad)"
},
{
"id": "a661551640",
"at": "2026-11-29T14:41:56+02:00",
"msg": "Nyersanyag „E-mail” gomb: megmutatja a kiküldött levelet; kézi kipipálásnál ezt mondja, és innen elküldhető a levél a vágónak; javított keresés a régi leveleknél"
}
];
const allowed = require('./_auth.js');
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store'); res.setHeader('Content-Type', 'application/json');
  if (!(await allowed(req, res))) return;
  res.end(JSON.stringify({ items: ITEMS }));
};
module.exports.items = ITEMS;   // a gyors út (api/_gasrt.js) innen olvassa
