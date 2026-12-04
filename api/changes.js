// Változásnapló (csak az Apps Script kérheti le a saját Google-tokenjével; az app az ügyvezetőnek adja tovább).
// A GitHub Action generálja – ne szerkeszd kézzel. A lista nem nyilvános: érzékeny részletek is lehetnek benne.
const ITEMS = [
{
"id": "746f1a954b",
"at": "2026-12-04T21:56:58+01:00",
"msg": "Kártyák törlése bármelyik oszlopból (törlés módban): a darabszám csökken, a későbbi azonos típusú videók előrelépnek (vágó-hozzárendeléssel együtt)"
},
{
"id": "780c97c282",
"at": "2026-12-04T21:54:47+01:00",
"msg": "Vágói visszajelzés: a nem vágó szakember (operatőr) is látja, külön sávban"
},
{
"id": "157ad8a779",
"at": "2026-12-04T21:54:31+01:00",
"msg": "Vágói visszajelzés a forgatásról: az Utómunka szakaszba került (vezetői és szakember-nézet)"
},
{
"id": "81fc846a97",
"at": "2026-12-04T21:53:08+01:00",
"msg": "Szakember Utómunka szekció: a terepi felvételek kikerültek"
},
{
"id": "14953f31ba",
"at": "2026-12-04T21:50:28+01:00",
"msg": "Szakember-nézet: az Utómunka és a saját kanban egy szekcióban (határidő + terepi felvételek + tábla)"
},
{
"id": "e63c81fc15",
"at": "2026-12-04T21:48:36+01:00",
"msg": "Szakember-nézet: a Stáb és eszközök a saját kanban fölé került"
},
{
"id": "38bdfbcbdd",
"at": "2026-12-04T21:45:17+01:00",
"msg": "Utómunka mindenhol csak a videótáblán: a stábkártyákról (vezetői és szakember-nézetben is) kikerült az Elkészítendő munkák és a vágói szerep"
},
{
"id": "4f85c9e8a7",
"at": "2026-12-04T21:41:47+01:00",
"msg": "Eszköz húzása: érvényes hely nélkül elengedve a sor láthatóan visszacsúszik"
},
{
"id": "f3459c4bd8",
"at": "2026-12-04T21:39:44+01:00",
"msg": "Eszközök: a saját kártya üres részére húzva a lista végére kerül"
},
{
"id": "8b4fde1b16",
"at": "2026-12-04T21:39:02+01:00",
"msg": "Eszközök húzása: a sor már elengedés előtt a helyére csúszik (élő előnézet)"
},
{
"id": "25787e2594",
"at": "2026-12-04T21:29:31+01:00",
"msg": "Projekt videótábla: az oszlopok legalább két kártya magasak"
},
{
"id": "cc09ea9fb1",
"at": "2026-12-04T21:27:31+01:00",
"msg": "Eszközök: saját / bérelt jól megkülönböztetve, közös sorrend a raktári eszközökkel (bárhová húzható); a „rendezvény már lezajlott” sáv kikerült"
},
{
"id": "3638aa4f4d",
"at": "2026-12-04T21:18:45+01:00",
"msg": "Saját és bérelt eszközök is áthúzhatók és rendezhetők"
},
{
"id": "6210568d83",
"at": "2026-12-04T21:07:59+01:00",
"msg": "Eszközök: a bérelt / más tulajdonában lévő eszköz sora egységes a többivel"
},
{
"id": "37bb3a9c42",
"at": "2026-12-04T21:01:25+01:00",
"msg": "Eszköz átadása másik kártyára: a kiválasztott sor elé / mögé kerül"
},
{
"id": "749453d93d",
"at": "2026-12-04T20:59:46+01:00",
"msg": "Eszközök: a kártyán belül húzással sorba rendezhetők"
},
{
"id": "f7a50cb4ec",
"at": "2026-12-04T20:57:53+01:00",
"msg": "Szerepkör eltávolítása: minden szerepkör rögtön látszik, mindegyiken ×"
},
{
"id": "5f91e121e6",
"at": "2026-12-04T20:56:59+01:00",
"msg": "Utómunka: a határidő pontosan a cím vonalában"
},
{
"id": "62a95f35db",
"at": "2026-12-04T20:56:10+01:00",
"msg": "Utómunka: a leadási határidő a címmel egy sorban"
},
{
"id": "848791ad0c",
"at": "2026-12-04T20:46:02+01:00",
"msg": "Naptár: a fotók utómunkájának sávja a fotók jóváhagyását nézi (✓ zölden, nem ⏳)"
},
{
"id": "b62e427e68",
"at": "2026-12-04T20:44:56+01:00",
"msg": "Lépéssáv: az Utómunka lépésről kikerült az E-mail gomb"
},
{
"id": "91672b4232",
"at": "2026-12-04T20:42:39+01:00",
"msg": "Szerepkör levétele: Levétel értesítés nélkül gomb"
},
{
"id": "9cdf1acea5",
"at": "2026-12-04T20:40:57+01:00",
"msg": "Videótábla: az utolsó oszlop jobb széle sem vágódik le"
},
{
"id": "45086f2b44",
"at": "2026-12-04T20:39:40+01:00",
"msg": "Vágó-választó kis ablak: a kategória-címke nem kell"
},
{
"id": "3b30c826c6",
"at": "2026-12-04T20:39:26+01:00",
"msg": "Csatolás: mindig látható visszajelzés (indul / hiba), hiányzó lista pótlása; a vágó-választó kis ablak keskenyebb"
},
{
"id": "ca711d8567",
"at": "2026-12-04T20:38:00+01:00",
"msg": "Fotó-utómunka ablak: nincs kézi Link beillesztése; a cím egyezik a kártyával (Fotó utómunkája), fotósnak szóló súgó"
},
{
"id": "0f3ca8d14b",
"at": "2026-12-04T20:35:27+01:00",
"msg": "Kártya törlése: a fotó-utómunka tényleg törölhető (0 db fotó = nincs leadandó fotó); × csak ott, ahol a törlés valóban eltünteti (nincs rajta tartalom)"
},
{
"id": "b8614061b0",
"at": "2026-12-04T20:34:02+01:00",
"msg": "Videótábla: a még nem mentett (új) kártya mindig törölhető; letisztult ×"
},
{
"id": "d5bd3277eb",
"at": "2026-12-04T20:33:15+01:00",
"msg": "Ügyfél módosítást kér (táblán áthúzva): formázó eszköztár"
},
{
"id": "cfb267c896",
"at": "2026-12-04T19:33:06Z",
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
