// Változásnapló (csak az Apps Script kérheti le a saját Google-tokenjével; az app az ügyvezetőnek adja tovább).
// A GitHub Action generálja – ne szerkeszd kézzel. A lista nem nyilvános: érzékeny részletek is lehetnek benne.
const ITEMS = [
{
"id": "c675c9ad44",
"at": "2026-12-15T17:13:14+01:00",
"msg": "Ügyfélportál: Google-belépéssel az ügyfél a saját cége projektjeinek kanbanját látja (projektváltó, kinél a labda, jóváhagyó link); hozzáférés az ügyfél adatlapján; adatvédelmi teszt"
},
{
"id": "5bb8dbad5f",
"at": "2026-12-15T16:35:53+01:00",
"msg": "NAV-ból behúzott számla: az app saját ablakában nyílik (bezárható, nyomtatható), nem új lapon – telefonon a kezdőképernyős appból nem lehetett kilépni"
},
{
"id": "4807298e48",
"at": "2026-12-15T15:39:19+01:00",
"msg": "Videóablak: a kiküldött ügyfél-levél a bejegyzés alatt magától látszik (a nagy nézet gombja megmarad)"
},
{
"id": "815c03594d",
"at": "2026-12-15T15:31:49+01:00",
"msg": "Kiküldés az ügyfélnek (belső ellenőrzés nélkül): a vezető választhat az összes felvett címzett közül; új cím a ⚙️ címzettek közé kerül"
},
{
"id": "ded6cf68a4",
"at": "2026-12-15T13:58:46+01:00",
"msg": "mdBgDefer: beragadt háttérmentésnél sem vár örökké"
},
{
"id": "4c510d3ee7",
"at": "2026-12-15T13:58:28+01:00",
"msg": "Gombok mögötti váratlan hiba nem marad néma (üzenet + Napló); beragadt háttérmentés 15 mp után nem tartja vissza az új ablakot"
},
{
"id": "93da40ac98",
"at": "2026-12-15T11:29:45+01:00",
"msg": "Jóváhagyó oldal: a böngésző sötét módja ne fordítsa át (color-scheme: only light) – a logó és a szöveg olvasható marad"
},
{
"id": "5f4efd4d75",
"at": "2026-12-15T09:04:55+01:00",
"msg": "Könnyített előnézet: feltöltéskor / pCloud-link beírásakor azonnal indul (GitHub workflow_dispatch, kulcs a Beállításokban); tartalékként óránként egyszer"
},
{
"id": "b725cc13f6",
"at": "2026-12-15T09:01:15+01:00",
"msg": "pcvar: a vizsgálati ág kivéve"
},
{
"id": "2ea04dcef0",
"at": "2026-12-15T08:44:40+01:00",
"msg": "Könnyített ügyfél-előnézet: GitHub-munkafolyamat (OIDC, titok nélkül) a nagy videókból ~6 Mbit/s-os előnézetet készít, a jóváhagyó oldal azt játssza le (a letöltés marad az eredeti)"
},
{
"id": "7e9619573e",
"at": "2026-12-15T08:40:14+01:00",
"msg": "Értesítések listája: üzenet / értékelés / összefoglaló szövege nélkül – csak cím, projekt, ki, mikor"
},
{
"id": "119774614c",
"at": "2026-12-15T08:38:33+01:00",
"msg": "pcvar: pCloud HLS / átkódolt változat lekérésének vizsgálata (op=page, op=vlink)"
},
{
"id": "854453c978",
"at": "2026-12-15T08:37:22+01:00",
"msg": "Értesítések: a cím fölötti fajta-címke elmarad, ha a cím már kimondja; a cím egy mérettel kisebb"
},
{
"id": "8dfe27ca60",
"at": "2026-12-14T16:30:43+01:00",
"msg": "Amazon Business: a számla-PDF nem megy az OpenAI-hoz (az Amazon API-kérdőívben vállaltak szerint), az adatok a Reconciliation API-ból"
},
{
"id": "39e8a2c61f",
"at": "2026-12-14T16:13:58+01:00",
"msg": "Egyszeri: Vienna Forum 2027 lehetőség (ICF Next fotós ajánlatkérés)"
},
{
"id": "6075561f5c",
"at": "2026-12-14T15:48:02+01:00",
"msg": "Kiküldött ügyfél-levél megnyitása akkor is, ha egy kolléga a saját postafiókjából küldte: másolat küldéskor + keresés a küldő postafiókjában"
},
{
"id": "b8447e90f8",
"at": "2026-12-14T14:50:41+01:00",
"msg": "Kiküldött ajánlat és szerződésminta: kijelölhető, másolható szöveg a PDF-oldalakon"
},
{
"id": "2915fbcf55",
"at": "2026-12-14T14:44:44+01:00",
"msg": "Bérkalkulátor: feliratok egyszerűsítése"
},
{
"id": "6ede7e68be",
"at": "2026-12-14T13:33:07+01:00",
"msg": "Egységes ablakkezelés: ablakból nyitott ablak ✕ / Mégse után visszavisz az előzőhöz (többszintű), sikeres mentés/küldés után mind bezárul"
},
{
"id": "8c98caca78",
"at": "2026-12-14T13:29:50+01:00",
"msg": "Kiállítói videós megbízás: hiányzó rendezvényadat helyett általános megfogalmazás („…” helyett)"
},
{
"id": "391ccf224e",
"at": "2026-12-14T13:26:58+01:00",
"msg": "Kiállítói videós megbízásnál nincs „Melyik ajánlathoz tartozik?” mező"
},
{
"id": "5f346e4bdf",
"at": "2026-12-14T13:25:18+01:00",
"msg": "Középső értesítés és a Dolgozom-jelzés nem kerül egymásra"
},
{
"id": "d5eaa185dd",
"at": "2026-12-14T13:23:50+01:00",
"msg": "Új szerződés: az ügyfél kiválasztása a szerződés típusa elé kerül"
},
{
"id": "f773867153",
"at": "2026-12-14T13:23:06+01:00",
"msg": "Ablak fejléc: a lakat nem csúszik az ✕-re"
},
{
"id": "1a90b280e2",
"at": "2026-12-14T11:15:30+01:00",
"msg": "Szerződés-tervezet nem mentődik aláírtként és nem kerül a keretszerződés-nyilvántartásba (egyszeri javítás a mai hibás sorra); a minta fő gombja a Küldés az ügyfélnek; mentésjelzőből kivéve a „szerver lassan válaszol”"
},
{
"id": "5789576d91",
"at": "2026-12-14T11:12:08+01:00",
"msg": "Ügyfelenként megjegyzett levélszöveg: mappa-link (projekt/kártya) és videó-kiküldés (egy/több); küldés után a pCloud-beállítás ablaka is bezárul"
}
];
const allowed = require('./_auth.js');
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store'); res.setHeader('Content-Type', 'application/json');
  if (!(await allowed(req, res))) return;
  res.end(JSON.stringify({ items: ITEMS }));
};
module.exports.items = ITEMS;   // a gyors út (api/_gasrt.js) innen olvassa
