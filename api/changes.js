// Változásnapló (csak az Apps Script kérheti le a saját Google-tokenjével; az app az ügyvezetőnek adja tovább).
// A GitHub Action generálja – ne szerkeszd kézzel. A lista nem nyilvános: érzékeny részletek is lehetnek benne.
const ITEMS = [
{
"id": "ea8b75fca0",
"at": "2026-12-18T09:37:37Z",
"msg": "Tagi kölcsön: a közlemény nélküli utalás is párosul (ugyanarról a számláról / partnertől, azonos irány és összeg, ±40 nap), így ott is látszik a bank; banki pár nélküli sornál magyarázat"
},
{
"id": "a67452401c",
"at": "2026-12-18T09:36:05Z",
"msg": "Ügyfélportál kilépés: a cím „Kilépés…” → „Kiléptél” (nem „Belépés”), emoji nélkül; a belépés azonnal megszűnik az eszközön, sikertelen háttér-kilépést később újrapróbál, Google nem léptet vissza; lejárt belépésnél magyarázó sor"
},
{
"id": "1eb4446726",
"at": "2026-12-18T09:30:46Z",
"msg": "Tagi kölcsön: a Bank oszlopban minden banki utalással párosított sornál látszik, melyik bankból melyikbe ment (a számlaszám bankkódjából); új rögzítéskor el is mentődik"
},
{
"id": "3288ef3370",
"at": "2026-12-18T09:47:36+01:00",
"msg": "Tagi kölcsön: a banki egyeztetés a táblázatban (🏦 ✓ oszlop, a még nem rögzített utalások sárga sorként „→ Rögzítés” gombbal) – külön gomb nélkül; banki tételek: normál betűméret, nincs dupla mínusz"
},
{
"id": "8da1f84a70",
"at": "2026-12-18T09:43:12+01:00",
"msg": "Bank: a teljesen egyező beérkező utalás magától párosul (pontos nyitott összeg, a feladó a vevő, a közleményben a számlaszám, egyetlen találat) – minden más javaslat marad jóváhagyásra"
},
{
"id": "8405b8847d",
"at": "2026-12-18T09:42:21+01:00",
"msg": "Táblázatok középen: ha keskenyebbek a helynél, a lap közepére kerülnek (Fizetések és a többi pénzügyi táblázat)"
},
{
"id": "dccca5e4ad",
"at": "2026-12-18T09:40:07+01:00",
"msg": "Ügyfelek: a fizetési fegyelem (határidőre fizet / átlagos késés) nem a listában, hanem az ügyfél adatlapján"
},
{
"id": "eadf32762f",
"at": "2026-12-18T09:39:41+01:00",
"msg": "Idővonal: görgetés közben is képkockánként frissül, mely projektek látszanak (és a hónapválasztó) – nem csak megálláskor; csak a betöltött időszak szélén való átrendezés vár a megállásra"
},
{
"id": "05f91b3a85",
"at": "2026-12-18T09:34:20+01:00",
"msg": "Google-értékelés: amíg az ügyfél nem értékelt, újra kiküldhető (emlékeztető, majd újraküldés) – akkor is, ha az emlékeztető „nem kell”-re volt állítva"
},
{
"id": "50e8ab85c5",
"at": "2026-12-18T09:33:48+01:00",
"msg": "Projekttervező: kilépés után nincs „Kiléptél.” felirat"
},
{
"id": "131b2f58df",
"at": "2026-12-18T09:33:16+01:00",
"msg": "Jóváhagyó oldal: elegánsabb elrendezés (cím a teljes szélességben, videó és kérések felül egy vonalban), változatok neve: 1. változat · Javítás 1 · Javítás 2; minőségváltó a lejátszón (Könnyített / Eredeti)"
},
{
"id": "07c4e52be6",
"at": "2026-12-18T09:28:03+01:00",
"msg": "pCloud-párosítás: a vágó saját fájlnevét is felismeri (pl. …_short1_v3.mp4) – a korábbi változatok fájlnevéből a legmagasabb változat, és a teljes projektmappában is keres (előnézet, négyzetes változat nem)"
},
{
"id": "e2cb8f446c",
"at": "2026-12-18T09:24:21+01:00",
"msg": "Ügyfélportál: a projektek becsukhatók (a címre kattintva; eszközönként megjegyzi)"
},
{
"id": "dd47cef328",
"at": "2026-12-18T09:23:57+01:00",
"msg": "pCloud: vezetői újrapárosítás (pcRelink) – a nem lejátszható videóhoz a projekt mappájából keres fájlt, és ha nincs, listázza a mappa videóit"
},
{
"id": "3ceda57823",
"at": "2026-12-18T09:23:08+01:00",
"msg": "Ügyfélportál: kilépéskor búcsú a belépő kártyán (pöttyök → „Sikeresen kiléptél”, majd beúszik a Google-gomb); a belépő kártya pontosan az ablak közepén"
},
{
"id": "546942426f",
"at": "2026-12-18T09:22:01+01:00",
"msg": "Belépés: a Google-gomb körüli fehér téglalap levágva (csak a lekerekített gomb látszik)"
},
{
"id": "351a8419d7",
"at": "2026-12-18T09:20:43+01:00",
"msg": "Videókártya: elöl a vágó, utána a javítás száma"
},
{
"id": "8e1bda44a4",
"at": "2026-12-18T09:19:36+01:00",
"msg": "Videókártya letisztítva: a javítás, a megnyitás és a vágó sima színes szöveg, nem külön buborék"
},
{
"id": "cfac71f59e",
"at": "2026-12-18T09:18:07+01:00",
"msg": "Utómunka tábla: az Értékelés oszlop helyett gomb / állapotjelző a projekt fejlécében (kártyát nem lehet bele húzni); tableten álló helyzetben újra minden oszlop látszik; a javítás száma és a vágó egy sorban; Pénzügyek tableten két egyforma oszlopban"
},
{
"id": "9cda1abae7",
"at": "2026-12-18T09:13:38+01:00",
"msg": "Projekt Utómunka tábla tableten álló helyzetben: szélesebb oszlopok, oldalra görgethető"
},
{
"id": "b816458aea",
"at": "2026-12-18T09:12:50+01:00",
"msg": "Ügyfél-levél megnyitása: a gyors út átadja az Apps Scriptnek (a Drive-on tárolt levélmásolatot eddig csendben nem érte el, ezért nem találta meg a kiküldött levelet)"
},
{
"id": "a53d1c2146",
"at": "2026-12-18T09:10:36+01:00",
"msg": "Videókártya: a vágó ikonja és neve, valamint a megnyitás ideje keskeny oszlopban is egy sorban"
},
{
"id": "2247528f07",
"at": "2026-12-18T09:01:14+01:00",
"msg": "Ügyfél-levél előkeresése: ha a küldő postafiókjában nincs meg (vagy nem azonosítható), a többi kolléga elküldött leveleiben is keres; a megtalált levelet elmenti"
},
{
"id": "2c2844caac",
"at": "2026-12-18T08:59:52+01:00",
"msg": "Videókártya: a megnyitás-jelzés tömörebb (👁️ + mikor nyitották meg; ✉️ + mikor küldtük ki)"
},
{
"id": "b9d0fbe433",
"at": "2026-12-18T08:57:37+01:00",
"msg": "Ügyfél-levél előkeresése: csak az a levél jöhet, amelynek címzettjei között ott az ügyfél (egy továbbított levél a szálban nem); a régi, hibás találatok gyorsítótára érvénytelen"
},
{
"id": "66a99dbda0",
"at": "2026-12-18T08:53:18+01:00",
"msg": "Jóváhagyó oldal a portálban: ha van előző kérés, széles ablakban a videó mellett jelenik meg a szöveg és a gombok"
},
{
"id": "7ec05e84c5",
"at": "2026-12-18T08:52:43+01:00",
"msg": "Jóváhagyó oldal: az előző kérések időkódjára kattintva a nyitó réteg eltűnik és onnan indul a videó; portál sötét mód: a javítás-címke olvasható"
}
];
const allowed = require('./_auth.js');
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store'); res.setHeader('Content-Type', 'application/json');
  if (!(await allowed(req, res))) return;
  res.end(JSON.stringify({ items: ITEMS }));
};
module.exports.items = ITEMS;   // a gyors út (api/_gasrt.js) innen olvassa
