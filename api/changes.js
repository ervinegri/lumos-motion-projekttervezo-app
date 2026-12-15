// Változásnapló (csak az Apps Script kérheti le a saját Google-tokenjével; az app az ügyvezetőnek adja tovább).
// A GitHub Action generálja – ne szerkeszd kézzel. A lista nem nyilvános: érzékeny részletek is lehetnek benne.
const ITEMS = [
{
"id": "b9fb2c8e75",
"at": "2026-12-15T23:58:49+01:00",
"msg": "Könnyített előnézet: a könnyű, de lassan induló (moov a végén) videókat újrakódolás nélkül gyorsan indulóvá alakítja; a régi kihagyásokat újranézi"
},
{
"id": "b98d4fb137",
"at": "2026-12-15T23:53:06+01:00",
"msg": "Jóváhagyó oldal: fájlcsatolás + időkód egy sorban, a magyarázat ráhúzva jelenik meg; Mégse gomb a küldés mellett"
},
{
"id": "53e417ed10",
"at": "2026-12-15T23:49:59+01:00",
"msg": "»Később választok«: az új kártya nem kap automatikusan vágót (nl jelző); portál: a javítás-címke újra sárga"
},
{
"id": "1d4f5a0cd6",
"at": "2026-12-15T23:47:52+01:00",
"msg": "Utómunka hozzáadása: a vágó-listában csak nevek"
},
{
"id": "a36d5b60ed",
"at": "2026-12-15T23:47:42+01:00",
"msg": "Utómunka hozzáadása a sávablakból is működik (megnyitja a projektet és a hozzáadó kártyát); kártya ⚙️: a behozás pont kikerült"
},
{
"id": "757b96e08d",
"at": "2026-12-15T23:45:20+01:00",
"msg": "Portál: javítás alatti videó előnézete azonnal készül; a javítás-címke csak a javítás alattinál sárga"
},
{
"id": "88878d1485",
"at": "2026-12-15T23:43:11+01:00",
"msg": "pCloud: a videó fájlja a kártya üres mappájába (kártya ⚙️ + egyszeri behozás a Vegan Summit 2026-nál)"
},
{
"id": "c40722a864",
"at": "2026-12-15T23:41:18+01:00",
"msg": "Videók lapozása: a következő videó a helyére lép, nem rakódnak egymásra az ablakok"
},
{
"id": "9827af9757",
"at": "2026-12-15T23:40:10+01:00",
"msg": "Utómunka ⚙️: »pCloud gyökér mappa beállításai«"
},
{
"id": "e983233a0e",
"at": "2026-12-15T23:38:32+01:00",
"msg": "Kártya ⚙️: Leadás az ügyfél saját tárhelyére videónként"
},
{
"id": "4c20b859fb",
"at": "2026-12-15T23:36:44+01:00",
"msg": "Javítás-ablak: egy magyarázó sor a cím alatt, a kérések a videóval egy magasságban kezdődnek"
},
{
"id": "6afa754b59",
"at": "2026-12-15T23:35:50+01:00",
"msg": "Ügyfélportál: a Megnézem jelzés kikerült (az egész kártya kattintható)"
},
{
"id": "5a9eb9a51f",
"at": "2026-12-15T23:34:58+01:00",
"msg": "Ügyfélportál: a tábla a fejléccel egy szélességben ér véget"
},
{
"id": "623511e946",
"at": "2026-12-15T23:34:40+01:00",
"msg": "Lejátszó: kurzor el – a sebesség-szám és a csúszka azonnal, a vezérlőkkel együtt tűnik el"
},
{
"id": "49b742de83",
"at": "2026-12-15T23:31:15+01:00",
"msg": "Ügyfélportál javítás-ablak: pCloud mappalinkből is a videót játssza (mint a jóváhagyó oldal), hibánál az eredetire / linkre vált"
},
{
"id": "7909e1baef",
"at": "2026-12-15T23:29:46+01:00",
"msg": "Utómunka ⚙️: a Nyersanyag átadása kikerült (kártyaként hozható létre)"
},
{
"id": "32f089a145",
"at": "2026-12-15T23:27:29+01:00",
"msg": "Videó ablak: »Küldés az ügyfélnek« csak ha a módosítási kérés óta új változat van"
},
{
"id": "769bd102b5",
"at": "2026-12-15T23:25:21+01:00",
"msg": "Briefre vár csak az Utómunkára vár oszlopban (utómunka kezdetekor megszűnik)"
},
{
"id": "24ff56f4cc",
"at": "2026-12-15T23:24:32+01:00",
"msg": "Kártya ⚙️: tömörebb prioritás-sor"
},
{
"id": "d5123ecdc0",
"at": "2026-12-15T23:24:18+01:00",
"msg": "Kártya: prioritás nélkül nincs P jel"
},
{
"id": "0c378e1bd7",
"at": "2026-12-15T23:23:21+01:00",
"msg": "Kártya ⚙️: Prioritás – Nincs gomb"
},
{
"id": "66caa207f5",
"at": "2026-12-15T23:22:49+01:00",
"msg": "Kártya ⚙️: Prioritás egy sorban"
},
{
"id": "761774ce01",
"at": "2026-12-15T23:21:45+01:00",
"msg": "Videó ablak: Briefre vár és Projekt megnyitása gomb kikerült; prioritás a kártya ⚙️ menüjébe került"
},
{
"id": "7dfe799ceb",
"at": "2026-12-15T23:21:02+01:00",
"msg": "Briefre vár ⚙️: a kártyán látott állapot szerint kapcsol (levétel működik), helyi állapot azonnal frissül"
},
{
"id": "038ced8df9",
"at": "2026-12-15T23:18:31+01:00",
"msg": "Videó ablak: a pCloud-mappa gomb kikerült (a kártya ⚙️ menüjében van)"
},
{
"id": "7c02e43755",
"at": "2026-12-15T23:18:02+01:00",
"msg": "Kártya ⚙️: Briefre vár be / ki"
},
{
"id": "e7ef61e003",
"at": "2026-12-15T23:17:31+01:00",
"msg": "Ügyfélportál javítás-ablak: ugyanaz a lejátszó, mint a jóváhagyó oldalon (zöld ▶, zöld csúszka, sebesség, teljes képernyő)"
},
{
"id": "084ff33c40",
"at": "2026-12-15T23:15:17+01:00",
"msg": "Ügyfélportál: a tartalom középen"
},
{
"id": "50afd37126",
"at": "2026-12-15T22:15:03Z",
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
