// Változásnapló (csak az Apps Script kérheti le a saját Google-tokenjével; az app az ügyvezetőnek adja tovább).
// A GitHub Action generálja – ne szerkeszd kézzel. A lista nem nyilvános: érzékeny részletek is lehetnek benne.
const ITEMS = [
{
"id": "5b16489ba5",
"at": "2026-12-07T16:47:30+01:00",
"msg": "NAV-sztornó: ha a NAV nem adja meg az eredeti számot, az ellentett összegű korábbi számla a pár; a lekérdezés visszajelzi a sztornó miatt törölt párosításokat"
},
{
"id": "c7fc003e8f",
"at": "2026-12-07T16:34:21+01:00",
"msg": "Kifizetések: a Díjcsökkentések sor számai a többivel azonos méretűek"
},
{
"id": "6cb235662e",
"at": "2026-12-07T16:34:04+01:00",
"msg": "Kifizetések: a részszámla cellája teljes egészében kék"
},
{
"id": "ebe8384c3c",
"at": "2026-12-07T16:33:18+01:00",
"msg": "Kifizetések: a státuszcellák nem nyílnak szét (egy sor, hosszú számlaszám levágva)"
},
{
"id": "06dfe75c50",
"at": "2026-12-07T16:32:38+01:00",
"msg": "Kifizetések: a NAV-ra vár cellában a 🔄 a cellán belül"
},
{
"id": "1a12072616",
"at": "2026-12-07T16:31:17+01:00",
"msg": "Kifizetések: „NAV-ra vár” homokóra nélkül (a 🔄 jel mellette), a súgóból kikerült a belső megjegyzés"
},
{
"id": "3d425dad78",
"at": "2026-12-07T16:28:32+01:00",
"msg": "NAV: sztornózott szakember-számla – a párosítás törlődik (ha még nincs kifizetve), és a helyettesítő számla párosul; kifizetett számla sztornójánál naplóbejegyzés"
},
{
"id": "00b9d37b49",
"at": "2026-12-07T16:24:43+01:00",
"msg": "Kifizetések: a „számla kiállítása” nem jelölhető kézzel – a NAV-ból magától pipálódik"
},
{
"id": "d3389f281c",
"at": "2026-12-07T16:22:00+01:00",
"msg": "Videó-hozzászólás: gépelés közben nem frissül újra a hozzászólás-oszlop (eddig elvitte a fókuszt és leütéseket); dupla kattintásra az időkód nem esik szét"
},
{
"id": "c64a6ebb29",
"at": "2026-12-07T15:55:28+01:00",
"msg": "Videók kiküldése: nincs pCloud-ellenőrzés / áthelyezés megnyitáskor (az új projektekben minden a helyén van)"
},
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
}
];
const allowed = require('./_auth.js');
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store'); res.setHeader('Content-Type', 'application/json');
  if (!(await allowed(req, res))) return;
  res.end(JSON.stringify({ items: ITEMS }));
};
module.exports.items = ITEMS;   // a gyors út (api/_gasrt.js) innen olvassa
