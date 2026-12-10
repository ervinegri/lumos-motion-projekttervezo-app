// Változásnapló (csak az Apps Script kérheti le a saját Google-tokenjével; az app az ügyvezetőnek adja tovább).
// A GitHub Action generálja – ne szerkeszd kézzel. A lista nem nyilvános: érzékeny részletek is lehetnek benne.
const ITEMS = [
{
"id": "ab63f66554",
"at": "2026-12-10T20:47:26+02:00",
"msg": "Számla: választható bankszámla (BinX / OTP – IBAN, SWIFT); külföldi vevőnél alapból az OTP"
},
{
"id": "7a0995e02f",
"at": "2026-12-10T20:38:40+02:00",
"msg": "Számla: megrendelésszám (PO / Job number) mező; angol számlán teljes fordított adózás szöveg és angol közlemény-kérés"
},
{
"id": "f7b84644c7",
"at": "2026-12-10T20:37:48+02:00",
"msg": "Angol számla külföldi vevőnek: az előnézet és a javasolt tételnevek is angolul (a számlázz.hu már angol nyelvű számlát állít ki)"
},
{
"id": "a992a1905f",
"at": "2026-12-10T20:29:54+02:00",
"msg": "Számla-levél külföldi ügyfélnek angolul (tárgy, szöveg, összeg, határidő, fizetési mód, elköszönés)"
},
{
"id": "6465f28e65",
"at": "2026-12-10T19:42:08+02:00",
"msg": "Források → Stáb: a Jogviszony oszlop kivéve, a táblázat mérete a régi"
},
{
"id": "5ca3a477e0",
"at": "2026-12-10T15:02:55+02:00",
"msg": "Források → Stáb tableten: nincs vízszintes görgetés (rögzített oszlopok, hosszú szöveg levágva)"
},
{
"id": "c59b69538e",
"at": "2026-12-10T14:32:47+02:00",
"msg": "TIG telefonon: rendezett tételsorok (időszak + összeg egy sorban, alatta feladat, link); a kedvezmény-sornál nincs videólink"
},
{
"id": "0d1c82c406",
"at": "2026-12-10T14:05:38+02:00",
"msg": "TIG: a projekt kedvezménye külön, negatív tételként szerepel (a projekt sora a kedvezmény előtti értékkel, az összesen változatlan)"
},
{
"id": "4013fd1501",
"at": "2026-12-10T06:53:13Z",
"msg": "Tablet: projektcím a ragadós sávban, Extrák legördülő, Eszköz neve oszlop, kompakt utómunka-kártya, függőleges vonalak a pénzügyes táblázatokban"
},
{
"id": "2df6c883cf",
"at": "2026-12-10T07:33:40+01:00",
"msg": "Keretszerződés-sablonok: a revíziós pontok a 7.1-re hivatkoznak (8.1 helyett) – beépített sablon és egyszeri Drive-javítás"
},
{
"id": "e9a4b93259",
"at": "2026-12-10T06:08:52Z",
"msg": "Értesítésre koppintás: tartalék út, ha iOS-en a koppintás eseménye nem fut le (Mai teendők → Értékesítés)"
},
{
"id": "8e017da9ae",
"at": "2026-12-09T23:12:06Z",
"msg": "Mentési ütközés (CONFLICT_DB): soronkénti egyesítés – más sort érintő párhuzamos mentés nem buktatja el a sajátot; betöltéskori karbantartó írás nem ad hibát; valódi ütközésnél az app magától frissít"
},
{
"id": "534e95f35f",
"at": "2026-12-09T23:39:02+01:00",
"msg": "Ajánlat-PDF: szép fájlnév letöltéskor (Quotation_Vienna_Forum_2027_Lumos_Motion.pdf), külön Letöltés gomb az előnézetben"
},
{
"id": "3159866512",
"at": "2026-12-09T23:38:14+01:00",
"msg": "Ajánlat-PDF élesebb: 3,5× felbontás (~330 dpi) a 2× helyett"
},
{
"id": "7bfbae2c06",
"at": "2026-12-09T23:35:27+01:00",
"msg": "Ajánlat-szerkesztő: a leírás magasságát a böngésző méretezi (field-sizing), nincs üres sáv; az ajánlaton a sor forintösszege fekete"
},
{
"id": "3b7edc5a33",
"at": "2026-12-09T23:33:20+01:00",
"msg": "Ajánlat: tételnevek vastagon, feketén"
},
{
"id": "8938630755",
"at": "2026-12-09T23:32:05+01:00",
"msg": "Ajánlat: helyszín angolul/németül (szótár + kézzel átírható), több nap tömören (2–3 March 2027), nagyobb többnapos jelzés"
},
{
"id": "caaa311606",
"at": "2026-12-09T23:28:10+01:00",
"msg": "Ajánlat-szerkesztő: mennyiség oszlop csak bepipálva; a leírás magassága a tényleges szélességhez igazodik (nem csúszik szét)"
},
{
"id": "75d1dd3fa4",
"at": "2026-12-09T23:25:22+01:00",
"msg": "Ajánlat: nincs egységár-oszlop; a mennyiség oszlop minden ajánlatnál választható; oszlopszélességek osztály szerint (nincs egymásra csúszás)"
},
{
"id": "0f6bc5543d",
"at": "2026-12-09T23:23:48+01:00",
"msg": "Ajánlat: a tétel-leírás a szöveghez nő (200 karakter); mentett ajánlat nem tűnhet el – a lehetőség ablaka és az Árajánlat készítése mindig rákérdez a mentettre"
},
{
"id": "6077f9c324",
"at": "2026-12-09T23:19:58+01:00",
"msg": "Devizás ajánlat: csak a tételsor nettó összege (a Qty oszlop választható); a többnapos jelzésből kikerült a félrevezető „napidíj” mondat"
},
{
"id": "7e8598df3a",
"at": "2026-12-09T23:03:05+01:00",
"msg": "Lehetőség ablaka: kint csak ennek a lehetőségnek az ajánlatai, az ügyfél korábbi ajánlatai becsukott sorban"
},
{
"id": "4c152c9277",
"at": "2026-12-09T22:15:37+01:00",
"msg": "Jelszavas pCloud-fotómegosztás a belső nézetben kézi megosztásnál is (a vezető egyszer megadja, az app ellenőrzi és menti); a tábla ⚙️ menüje átadott projektnél is látszik"
},
{
"id": "738464378c",
"at": "2026-12-09T22:11:43+01:00",
"msg": "pCloud: külföldi ügyfélnél a projekt almappáinak neve egy kattintással angolra (sorszám marad, linkek nem változnak)"
},
{
"id": "4203d9e1ee",
"at": "2026-12-09T22:10:18+01:00",
"msg": "Számla megnyitása telefonon: a böngésző saját PDF-nézője (a beágyazott nézet iPhone-on üres volt)"
},
{
"id": "8dc84f45f4",
"at": "2026-12-09T22:10:18+01:00",
"msg": "Egy lakat a projekt címe mellett (a lezárt projekt feloldása is ezzel); Pénzügyek táblái diszkrét rácsvonalakkal"
},
{
"id": "f65828172a",
"at": "2026-12-09T22:08:34+01:00",
"msg": "Fotógaléria jelszavas pCloud-megosztással: az ügyfél beírja a jelszót, belső nézetben a mentett jelszóval nyílik"
},
{
"id": "b0335bcebe",
"at": "2026-12-09T20:08:55Z",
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
