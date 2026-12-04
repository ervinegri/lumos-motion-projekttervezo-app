// Változásnapló (csak az Apps Script kérheti le a saját Google-tokenjével; az app az ügyvezetőnek adja tovább).
// A GitHub Action generálja – ne szerkeszd kézzel. A lista nem nyilvános: érzékeny részletek is lehetnek benne.
const ITEMS = [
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
"id": "eea130385e",
"at": "2026-12-04T20:32:54+01:00",
"msg": "Ügyfél módosítást kér: formázó eszköztár; a gomb az „Ügyfél jóváhagyta” mellett"
},
{
"id": "b0f41f4dc8",
"at": "2026-12-04T20:29:10+01:00",
"msg": "Állapotlap: a banki tételek frissessége (összegek nélkül)"
},
{
"id": "54d0addd66",
"at": "2026-12-04T20:23:55+01:00",
"msg": "Fizetések: a párosított számla buborékában a bruttó is"
},
{
"id": "a75d21bfec",
"at": "2026-12-04T20:22:06+01:00",
"msg": "Számla kifizetése: nem pipálható kézzel (szakembernél), csak a banki utalásból automatikusan"
},
{
"id": "fcb1f3a312",
"at": "2026-12-04T20:11:52+01:00",
"msg": "Kifizetés-párosítás: a hónap kezdete előtti utalás nem lehet az adott havi díj kifizetése; a hibás korábbi párosítások magától visszabontódnak"
},
{
"id": "7fcc2616e6",
"at": "2026-12-04T17:09:44+01:00",
"msg": "Utómunka zárolva (meghívott vágó): a törlés mód és a hozzáadás is működik – magától feloldja, visszazáráskor értesítő-ajánlat"
},
{
"id": "00208e743d",
"at": "2026-12-04T17:06:39+01:00",
"msg": "Kártyák törlése: a ⚙️ menüben kapcsolható törlés mód, a × csak akkor látszik"
},
{
"id": "adba2bcef1",
"at": "2026-12-04T17:05:55+01:00",
"msg": "Stáb és eszközök: az utómunka (vágók, vágnivalók) nem látszik itt – az Utómunka szakasz kezeli; a helyszíni vágó marad"
},
{
"id": "f99d38d595",
"at": "2026-12-04T17:04:51+01:00",
"msg": "Nyersanyagra váró kártya: szürke, de olvasható"
},
{
"id": "93a1127200",
"at": "2026-12-04T17:03:28+01:00",
"msg": "Kártya törlése: elegáns kis × a sarokban"
},
{
"id": "d76ee254dd",
"at": "2026-12-04T17:02:50+01:00",
"msg": "Videótábla: a még el nem kezdett (utolsó) kártya törölhető a táblán (×, megerősítéssel)"
},
{
"id": "91744f3df6",
"at": "2026-12-04T17:00:39+01:00",
"msg": "Utómunka hozzáadása: a kategória után ugyanabban a mezőben a típus (más kategória visszalépés)"
},
{
"id": "23ae00f718",
"at": "2026-12-04T16:58:15+01:00",
"msg": "Utómunka hozzáadása: diszkrét gomb a tábla Utómunkára vár oszlopának alján (kattintásra nyílik)"
},
{
"id": "9c11dcb2c9",
"at": "2026-12-04T16:53:56+01:00",
"msg": "Fő lakat: egy kattintással minden szakasz feloldása / visszazárása; Utómunka: a videók csak a táblán (a fenti kártyák helyett), a vágó a tábla kártyáján a nevére kattintva állítható"
}
];
const allowed = require('./_auth.js');
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store'); res.setHeader('Content-Type', 'application/json');
  if (!(await allowed(req, res))) return;
  res.end(JSON.stringify({ items: ITEMS }));
};
module.exports.items = ITEMS;   // a gyors út (api/_gasrt.js) innen olvassa
