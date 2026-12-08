// Változásnapló (csak az Apps Script kérheti le a saját Google-tokenjével; az app az ügyvezetőnek adja tovább).
// A GitHub Action generálja – ne szerkeszd kézzel. A lista nem nyilvános: érzékeny részletek is lehetnek benne.
const ITEMS = [
{
"id": "e794a145c3",
"at": "2026-12-08T07:38:07Z",
"msg": "Számlázás: a közös kártya címe magyarosabb (N projekt közös teendői)"
},
{
"id": "bb392a0a39",
"at": "2026-12-08T07:36:35Z",
"msg": "Számlázás: csukott Közös kártyánál a teljesen közös projektsorok rejtve, lenyitva látszanak"
},
{
"id": "07f9731d5a",
"at": "2026-12-08T06:38:10Z",
"msg": "TIG-számla teljesítési dátuma: a munkák utolsó napja a hónap vége helyett"
},
{
"id": "95376b0690",
"at": "2026-12-08T06:36:44Z",
"msg": "Kiküldés (átírható levél): a formázás (félkövér, lista…) a levélben is megjelenik; ha az ablakban új link kerül a mezőbe, a szövegben is kicserélődik (nem a régi link megy ki)"
},
{
"id": "05a5d81713",
"at": "2026-12-08T00:41:01+01:00",
"msg": "Kiküldés: a szerkeszthető levélben a valódi link látszik, {link} jelölő nélkül"
},
{
"id": "4672458abe",
"at": "2026-12-08T00:38:56+01:00",
"msg": "Kiküldés jóváhagyás nélkül: a vezető átírhatja a levél tárgyát és szövegét (formázással); megszólítás: az e-mail-címhez illő keresztnév"
},
{
"id": "4fe9f04a2d",
"at": "2026-12-07T17:08:50+01:00",
"msg": "Kifizetések: a NAV-ra vár felirat elfér a cellában"
},
{
"id": "a0747c5230",
"at": "2026-12-07T16:50:07+01:00",
"msg": "Kifizetések: az oszlopok az összeg szerint csökkenő sorrendben, az értékesítők is"
},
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
}
];
const allowed = require('./_auth.js');
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store'); res.setHeader('Content-Type', 'application/json');
  if (!(await allowed(req, res))) return;
  res.end(JSON.stringify({ items: ITEMS }));
};
module.exports.items = ITEMS;   // a gyors út (api/_gasrt.js) innen olvassa
