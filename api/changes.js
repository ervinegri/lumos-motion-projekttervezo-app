// Változásnapló (csak az Apps Script kérheti le a saját Google-tokenjével; az app az ügyvezetőnek adja tovább).
// A GitHub Action generálja – ne szerkeszd kézzel. A lista nem nyilvános: érzékeny részletek is lehetnek benne.
const ITEMS = [
{
"id": "21f04867c8",
"at": "2026-12-08T17:05:22Z",
"msg": "Bérkalkulátor az ügyvezetőnek (Pénzügyek → Bérkalkulátor): projekt nettó összegéből 30/35/40% és saját arányú bér, maradék, másolás"
},
{
"id": "7a33fd0197",
"at": "2026-12-08T17:05:15Z",
"msg": "Háttérkód telepítési állapota: HIBA"
},
{
"id": "1a7c88d0d7",
"at": "2026-12-08T17:04:57Z",
"msg": "Egyszeri adatjavítás: a Lurdy kapcsolattartójának elírt e-mail-címe (laszloklucsk@ → laszloklucsik@)"
},
{
"id": "7bc78a4839",
"at": "2026-12-08T17:03:33Z",
"msg": "Fizetési emlékeztető: a címzett mindig az ügyfél mostani adataiból jön, a sablon csak tárgyat és szöveget őriz"
},
{
"id": "08e63e24b1",
"at": "2026-12-08T16:41:38Z",
"msg": "Videóablak fejléc: telefonon a cím teljes szélességben, szóhatáron tördel; a jelvények alá kerülnek"
},
{
"id": "069039fa17",
"at": "2026-12-08T16:06:56Z",
"msg": "Értékelés kártya: 5 csillagos Google-értékelésnél sárga csillagok"
},
{
"id": "11b2c6313c",
"at": "2026-12-08T11:19:45+01:00",
"msg": "Videó-ellenőrzés: a gomb felirata „✅ Jóváhagyom”"
},
{
"id": "c2b028b0fc",
"at": "2026-12-08T10:09:14Z",
"msg": "Felvétel feltöltése: valós százalék (közvetlen Drive-feltöltés), tartalék út becsült haladással"
},
{
"id": "e54c357659",
"at": "2026-12-08T09:49:42Z",
"msg": "Hangfelvétel: a hangszintmérő iPaden/iPhone-on is mutatja a beszédet"
},
{
"id": "7b7b7cfabb",
"at": "2026-12-08T09:41:48Z",
"msg": "Beszélgetés rögzítése: a felvétel behúzható az ablakba (Felvétel feltöltése)"
},
{
"id": "6b3e9981b6",
"at": "2026-12-08T09:39:20Z",
"msg": "Ajánlat kiküldve szakaszban legalább 30% esély (kézi, húzás, árajánlat-küldés, meglévő lehetőségek)"
},
{
"id": "44279bdd93",
"at": "2026-12-08T09:36:39Z",
"msg": "Árajánlat: rövidebb érvényességi sor, kompaktabb elrendezés"
},
{
"id": "b492f1d24d",
"at": "2026-12-08T09:33:14Z",
"msg": "Árajánlat: a Lumos Motion Kft. adószáma nem jelenik meg az »Ajánlatot adja« résznél"
},
{
"id": "0ee693e2ff",
"at": "2026-12-08T08:35:32Z",
"msg": "Fix fizetés előzménye: helyes magyar rag (decembertől)"
},
{
"id": "3f5e2cf794",
"at": "2026-12-08T08:35:02Z",
"msg": "Értékesítő díjazása: rendezett elrendezés; e-mail-ellenőrzés nem ragad be; mentés után nyitva maradó ablakban „Vissza”"
},
{
"id": "e63e1f65cb",
"at": "2026-12-08T08:14:20Z",
"msg": "Extrák kártya: tömörebb sor"
},
{
"id": "60ec88d903",
"at": "2026-12-08T08:13:24Z",
"msg": "Extrák és kedvezmények: saját kártya a Szerződés és a Termelés között, a sorokkal együtt"
},
{
"id": "4eab233f11",
"at": "2026-12-08T08:12:46Z",
"msg": "Értékesítő fix fizetése hónaptól érvényes (megszüntetés nem írja át a múltat)"
},
{
"id": "c6ddeb4029",
"at": "2026-12-08T08:08:22Z",
"msg": "Extrák/kedvezmények sora: rövidebb megnevezés-mező, összeg ezres tagolással gépelés közben, helyőrző nélkül"
},
{
"id": "fb60f008e8",
"at": "2026-12-08T08:02:54Z",
"msg": "Fizetési emlékeztető: a kártyán az „Emlékeztető elküldve” sorra kattintva az elküldött levél jön be (nem a számla)"
},
{
"id": "283f0f42c9",
"at": "2026-12-08T07:55:43Z",
"msg": "Emlékeztető ablak: jelölőnégyzetek tördelése javítva, az üzenetmező fölötti felirat törölve"
},
{
"id": "63e8711d71",
"at": "2026-12-08T07:54:18Z",
"msg": "Számlakártya fejléce: összeg + ÁFA"
},
{
"id": "81fbe3f8b0",
"at": "2026-12-08T07:52:20Z",
"msg": "Emlékeztető szövege: „rendezzétek az utalást”"
},
{
"id": "994673dbd0",
"at": "2026-12-08T07:51:58Z",
"msg": "Fizetési emlékeztető: sablon mentése ügyfélenként (címzettek, másolat, tárgy, szöveg)"
},
{
"id": "c355327b5c",
"at": "2026-12-08T07:45:37Z",
"msg": "Számlakártya: a fizetési emlékeztető az Opciók menübe került, az Opciók gomb fogaskerék"
},
{
"id": "b732726772",
"at": "2026-12-08T07:39:31Z",
"msg": "Fizetési emlékeztető lejárt, kifizetetlen számlára / díjbekérőre"
},
{
"id": "e794a145c3",
"at": "2026-12-08T07:38:07Z",
"msg": "Számlázás: a közös kártya címe magyarosabb (N projekt közös teendői)"
},
{
"id": "bb392a0a39",
"at": "2026-12-08T07:36:35Z",
"msg": "Számlázás: csukott Közös kártyánál a teljesen közös projektsorok rejtve, lenyitva látszanak"
}
];
const allowed = require('./_auth.js');
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store'); res.setHeader('Content-Type', 'application/json');
  if (!(await allowed(req, res))) return;
  res.end(JSON.stringify({ items: ITEMS }));
};
module.exports.items = ITEMS;   // a gyors út (api/_gasrt.js) innen olvassa
