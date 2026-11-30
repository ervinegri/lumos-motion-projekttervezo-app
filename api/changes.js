// Változásnapló (csak az Apps Script kérheti le a saját Google-tokenjével; az app az ügyvezetőnek adja tovább).
// A GitHub Action generálja – ne szerkeszd kézzel. A lista nem nyilvános: érzékeny részletek is lehetnek benne.
const ITEMS = [
{
"id": "a5b4747618",
"at": "2026-11-30T16:54:30+02:00",
"msg": "Videók közti lapozó: a hozzászólás-oszlop része (verzióváltó sora), így újrarajzoláskor sem tűnik el; „Mind jóváhagyása” a cím mellett"
},
{
"id": "e4a2805561",
"at": "2026-11-30T16:53:16+02:00",
"msg": "Videók közti lapozó: a verzióváltó sorában, mellette"
},
{
"id": "309a43d45a",
"at": "2026-11-30T16:52:11+02:00",
"msg": "Videók közti lapozó: visszafogottabb (világos, kisebb)"
},
{
"id": "012e383034",
"at": "2026-11-30T16:51:02+02:00",
"msg": "Kész lépés: a gombok egy sorban (tömörebbek)"
},
{
"id": "979b3954b6",
"at": "2026-11-30T16:50:11+02:00",
"msg": "Kész lépés: a gombok nem futnak a pipa alá"
},
{
"id": "3c85dbd337",
"at": "2026-11-30T16:49:52+02:00",
"msg": "Kész lépés: „📷 Fotók” (a megnyitása szó nélkül, hogy elférjen)"
},
{
"id": "5ac1dad3a4",
"at": "2026-11-30T16:39:25+02:00",
"msg": "Videó ablak: a ‹ › lapozó a hozzászólás-oszlop tetején, az első bejegyzés fölött (újrarajzoláskor is visszakerül)"
},
{
"id": "9f640dc111",
"at": "2026-11-30T16:37:58+02:00",
"msg": "Videó ablak: a ‹ › lapozó a videó tetején lebeg (semmi nem takarhatja), verzióváltáskor is megmarad"
},
{
"id": "a697996ed0",
"at": "2026-11-30T16:36:48+02:00",
"msg": "Videó ablak: a hozzászólás-oszlop ismét a tetejéig ér (a lapozó már a cím mellett van)"
},
{
"id": "d393dc34be",
"at": "2026-11-30T16:34:51+02:00",
"msg": "Videó ablak: a lapozó a cím mellé került (a videó fölé), a hozzászólás-oszlop nem takarja"
},
{
"id": "ff02e39599",
"at": "2026-11-30T16:32:36+02:00",
"msg": "Kész lépés: ha a videók az appban megnyithatók, nincs külön Átadási link gomb"
},
{
"id": "f8e336df11",
"at": "2026-11-30T16:32:27+02:00",
"msg": "Videók közti lapozó: látványosabb (sötét kapszula, kerek nyílgombok, számláló + pöttyök)"
},
{
"id": "820e7355a7",
"at": "2026-11-30T16:32:02+02:00",
"msg": "Számlázás: összecsukható ügyfélcsoportok (a rendezettek alapból csukva, ✓ Rendezve jelzéssel)"
},
{
"id": "77a039a574",
"at": "2026-11-30T16:30:44+02:00",
"msg": "Videó / fotó ablak: a hozzászólás-oszlop nem takarja ki a fejléc kezelőit (‹ › lapozás, Mind jóváhagyása) – ami fedné, az alatt kezdődik"
},
{
"id": "c6a0028481",
"at": "2026-11-30T16:28:54+02:00",
"msg": "Projekt: az átadási link a 4. lépés (Kész) kártyáján, a külön Kész videók panel megszűnt; Számlázás: minden közös csoportbeli alprojekt vékony sor"
},
{
"id": "8a2bf349d8",
"at": "2026-11-30T16:26:38+02:00",
"msg": "Számlázás: a „közös” alprojektek vékony, egysoros sorok"
},
{
"id": "9b08bd4fc2",
"at": "2026-11-30T16:24:32+02:00",
"msg": "Számlázás: ha minden lépés közös, a projektsor nem nyitható (🔗 közös jelzés)"
},
{
"id": "bbaf76ee45",
"at": "2026-11-30T16:24:16+02:00",
"msg": "Számlázás: a csoport közös kártyái (TIG, számla, szerződés, foglaló) egyszer, egy „Közös a(z) N projektre” sorban; a projektsorokban csak a saját lépések"
},
{
"id": "bfd57fbd97",
"at": "2026-11-30T16:22:58+02:00",
"msg": "TIG-kártya: a „kiállítva” és az „elküldve” egy sorban (TIG elküldve · dátum · PDF)"
},
{
"id": "5c7ecc055f",
"at": "2026-11-30T16:22:03+02:00",
"msg": "Számlázás: a rendezetlen projektek sárga háttérrel"
},
{
"id": "7a138b12b9",
"at": "2026-11-30T16:21:25+02:00",
"msg": "TIG-kártya: az első lépés „TIG kiállítva”"
},
{
"id": "fa0394f4a3",
"at": "2026-11-30T16:20:13+02:00",
"msg": "TIG-kártya: kiállított TIG-nél nincs „TIG” cím az első sorban"
},
{
"id": "5476ace0e3",
"at": "2026-11-30T16:19:13+02:00",
"msg": "Számlázás: a nem fizetős projektek a hónap aljára kerülnek"
},
{
"id": "9ac52807bb",
"at": "2026-11-30T16:17:56+02:00",
"msg": "MA-jelölő: a piros vonal hézag nélkül éri a címkét"
},
{
"id": "e69c0ef9b8",
"at": "2026-11-30T16:17:06+02:00",
"msg": "Projektlista: a MA-jelölő a két sor határán, nem foglal külön helyet"
},
{
"id": "dd196db179",
"at": "2026-11-30T16:13:51+02:00",
"msg": "Projektlista: a kisbetűs szövegek nagyobbak és sötétebbek"
},
{
"id": "0c3c9f1e48",
"at": "2026-11-30T16:08:50+02:00",
"msg": "Egri Ervin E.V.: a kifizetett számlák banki igazolásait a háttér a Drive-ban megkeresi (közlemény = számlaszám), és átmásolja az ügyfél Számlák / év / Banki igazolások mappájába, a számlához kötve"
},
{
"id": "5326c7af74",
"at": "2026-11-30T15:48:53+02:00",
"msg": "TIG-kártya tömörebb: a lépések előtt nincs „TIG”, a kiállítás dátuma és a PDF egy sorban"
},
{
"id": "14a1696c96",
"at": "2026-11-30T15:46:34+02:00",
"msg": "Egri Ervin E.V. számla: kifizetettnek jelöléskor a banki tranzakció igazolását fel kell tölteni (Drive: ügyfél / Számlák / év / Banki igazolások), a számlához kötve; hiányzó igazolás jelzése"
},
{
"id": "10fc6481db",
"at": "2026-11-30T13:43:39Z",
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
