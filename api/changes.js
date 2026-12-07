// Változásnapló (csak az Apps Script kérheti le a saját Google-tokenjével; az app az ügyvezetőnek adja tovább).
// A GitHub Action generálja – ne szerkeszd kézzel. A lista nem nyilvános: érzékeny részletek is lehetnek benne.
const ITEMS = [
{
"id": "ec01ca3d9a",
"at": "2026-12-07T15:52:29+01:00",
"msg": "Jóváhagyás után a videófájl tiszta, verziószám nélküli nevet kap (short_video_1.mp4); a töltésjelzés szövege egyszerűbb"
},
{
"id": "34549f3d92",
"at": "2026-12-07T15:49:42+01:00",
"msg": "Kiküldés előtt a videók eredeti pCloud-fájlja kerül át a projekt mappájába (másolat helyett; a korábbi másolat törlődik, a linkek változatlanok)"
},
{
"id": "04914953a2",
"at": "2026-12-07T15:47:26+01:00",
"msg": "pCloud: a videómappák egységes neve zárójeles rész nélkül (short_video_1, short_video_2…); a régi nevű mappák átnevezése"
},
{
"id": "a078fbd8e5",
"at": "2026-12-07T15:46:43+01:00",
"msg": "Videók kiküldése: a levél csak a pCloud-link megérkezése után jelenik meg ({link} soha nem látszik); töltés közben jelzés, hibánál üzenet és Újra; addig nem küldhető"
},
{
"id": "4cf465ec88",
"at": "2026-12-07T15:44:42+01:00",
"msg": "Jóváhagyó oldal: a letöltés gombja zöld"
},
{
"id": "a47683f109",
"at": "2026-12-07T15:32:44+01:00",
"msg": "Videók kiküldése előtt a jóváhagyott videók pCloud-fájljai a projekt mappájába kerülnek (másolat), így a mappa-link mindet mutatja"
},
{
"id": "12bad47545",
"at": "2026-12-07T15:30:34+01:00",
"msg": "Videók kiküldése: ha nincs még pCloud-megosztó link, magától elkészül, és a levélben a konkrét link látszik (később érkezve is beíródik)"
},
{
"id": "9794a1ce3b",
"at": "2026-12-07T15:28:22+01:00",
"msg": "pCloud-mappa: a „Korlátlan letöltés” a Letöltés alatt, csak ha a letöltés engedélyezett; magyarázat, hogy a megnézést nem korlátozza"
},
{
"id": "a935ce700d",
"at": "2026-12-07T15:24:04+01:00",
"msg": "pCloud-link lejárata: nap mellett óra:perc is (budapesti idő), a levélben is"
},
{
"id": "b2f8db945c",
"at": "2026-12-07T15:21:28+01:00",
"msg": "Kiküldés jóváhagyás nélkül: a kimenő levél előnézete feladóval, címzettel, tárggyal és aláírással"
},
{
"id": "ca6da5035a",
"at": "2026-12-07T14:29:59+01:00",
"msg": "Teljesítésigazolás: a videó linkje magától kitöltődik (átadási link / egyetlen jóváhagyott videó / a projekt pCloud-mappájának linkje)"
},
{
"id": "680b1dff9c",
"at": "2026-12-07T14:27:28+01:00",
"msg": "Videók kiküldése: a {link} helyén a projekt pCloud-mappájának linkje (jelszóval, ha van); a magyarázó sor és az aláírás-felirat kikerült"
},
{
"id": "4af4056bd8",
"at": "2026-12-07T14:24:12+01:00",
"msg": "Beszélgetés: más eszközzel rögzített felvétel feltöltése (hang- vagy videófájl) – ugyanúgy átirat és összefoglaló készül"
},
{
"id": "09223f07dd",
"at": "2026-12-07T14:21:29+01:00",
"msg": "Projekt törlésekor a pCloud-mappája is törlődik (a pCloud kukájába); a korábban törölt projektek megmaradt mappái egyszer, éjjel pótlólag"
},
{
"id": "a9c7a55f62",
"at": "2026-12-07T14:17:38+01:00",
"msg": "Videók kiküldése: {link} helyén a közös megtekintő oldal (mind a videó); ha egy projekt minden videója jóváhagyva, a korábbi verziók törlődnek (azonnal, betöltéskor és éjjel is)"
},
{
"id": "91932db198",
"at": "2026-12-07T14:15:31+01:00",
"msg": "Videóablak: a videók lapozója elöl, sötét, hangsúlyos; a verziók visszafogottabbak"
},
{
"id": "7d52d70c04",
"at": "2026-12-07T14:14:15+01:00",
"msg": "Videók kiküldése: előre bepipálva az, akinek a videókat korábban elküldtük, különben a projekt kapcsolattartója"
},
{
"id": "4a6fa75119",
"at": "2026-12-07T14:13:26+01:00",
"msg": "Videók kiküldése: a nyers szövegmező rejtve, az aláírás nem lóg ki"
},
{
"id": "47e3078133",
"at": "2026-12-07T14:10:29+01:00",
"msg": "Videók kiküldése: előre megírt, formázható levél („innen megnézheted és letöltheted az összes videót”), alatta az aláírás"
},
{
"id": "51446a74e6",
"at": "2026-12-07T14:05:08+01:00",
"msg": "Az összes jóváhagyott videó kiküldése az ügyfélnek egy levélben (📧 Kiküldés a Kész lépésnél és a ⚙️ menüben); az állapot és a jóváhagyás nem változik"
},
{
"id": "781861c480",
"at": "2026-12-07T13:12:21+01:00",
"msg": "Mentés után nyitva marad az ablak – az egész appban"
},
{
"id": "e6c195e837",
"at": "2026-12-06T18:30:56+01:00",
"msg": "Ha a vágó maga küldi ki az ügyfélnek (belső jóváhagyás nélkül), a projekt felelőse és a javítást kérő vezető értesítést kap"
},
{
"id": "6b81d39fbe",
"at": "2026-12-06T18:27:25+01:00",
"msg": "Telefon: az ablakok gombsora egy sorban, kisebb gombokkal; gépelés közben nem ragad a képernyő közepére"
},
{
"id": "20caf6bb4e",
"at": "2026-12-06T09:14:14+01:00",
"msg": "Videóablak: ha a projekt már nyitva van mögötte, nincs „Projekt megnyitása” gomb"
},
{
"id": "39319e2fbe",
"at": "2026-12-06T07:56:15Z",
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
