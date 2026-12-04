// Változásnapló (csak az Apps Script kérheti le a saját Google-tokenjével; az app az ügyvezetőnek adja tovább).
// A GitHub Action generálja – ne szerkeszd kézzel. A lista nem nyilvános: érzékeny részletek is lehetnek benne.
const ITEMS = [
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
},
{
"id": "e23ea30ecd",
"at": "2026-12-04T16:52:05+01:00",
"msg": "Projekt-mappa levél: időmérés"
},
{
"id": "8b67fe1107",
"at": "2026-12-04T16:49:49+01:00",
"msg": "Állapotlap: a projekt-mappa link utolsó kiküldései (címek nélkül)"
},
{
"id": "48ac5ebcdf",
"at": "2026-12-04T16:46:47+01:00",
"msg": "Projekt-mappa link: látszik, mikor és kinek ment ki; ugyanaz a levél 10 percen belül nem megy ki kétszer"
},
{
"id": "b4430197b2",
"at": "2026-12-04T16:27:59+01:00",
"msg": "Projekt-mappa link küldése: azonnal bezár, a levél a háttérben megy (hibánál a megírt levél visszajön)"
},
{
"id": "6c684140de",
"at": "2026-12-04T16:26:06+01:00",
"msg": "Kézikönyv + újdonság: utómunka egy helyen, egy lakat a projekt címe mellett"
},
{
"id": "64746c35fc",
"at": "2026-12-04T16:25:49+01:00",
"msg": "Utómunka egy helyen (kártyák + határidő + tábla az Utómunka szakaszban, a Szolgáltatásokban csak a terepi feladatok); szakasz-lakatok helyett egy lakat a projekt címe mellett (és a ragadós sávban); angol gomb az ügyfél-levél előnézetében"
},
{
"id": "74926ee020",
"at": "2026-12-04T16:23:00+01:00",
"msg": "Ragadós projektcím: a projekt lakatja is megjelenik"
},
{
"id": "5fe454186e",
"at": "2026-12-04T16:20:45+01:00",
"msg": "⌘/Ctrl+Enter a levél-előnézetben is elküldi a levelet"
},
{
"id": "736bd93e23",
"at": "2026-12-04T16:17:50+01:00",
"msg": "Videótábla: az ügyvezető és a termelési vezető bárki kártyáját áthúzhatja (utómunka-oszlopok között, ügyfélnek, jóváhagyottba)"
},
{
"id": "09976a9229",
"at": "2026-12-04T16:16:09+01:00",
"msg": "Utómunka → Jóváhagyva: a megerősítés nyitott ablak fölött nyílik"
},
{
"id": "3655058378",
"at": "2026-12-04T16:15:50+01:00",
"msg": "Utómunka → Jóváhagyva: megerősítés (az ügyfél nem kap levelet)"
},
{
"id": "59d3f090bf",
"at": "2026-12-04T16:15:36+01:00",
"msg": "Videótábla: a vezető az Utómunka alattból közvetlenül a Jóváhagyva oszlopba húzhatja (megerősítéssel)"
},
{
"id": "ad9f967560",
"at": "2026-12-04T15:25:11+01:00",
"msg": "Projekt-mappa: a Mentés gomb nem duplázódhat"
},
{
"id": "9e982a00b5",
"at": "2026-12-04T15:24:41+01:00",
"msg": "Címzettek: az elsőnek is van ×"
},
{
"id": "b6671c7c31",
"at": "2026-12-04T15:21:58+01:00",
"msg": "Projekt-mappa: mentés és küldés közben az ablak nem tűnik el, a levél ablaka fölé nyílik"
},
{
"id": "8992ccbe70",
"at": "2026-12-04T15:20:05+01:00",
"msg": "Link törlése gomb: pirosabb"
},
{
"id": "4f79551392",
"at": "2026-12-04T14:19:54Z",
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
