// Változásnapló (csak az Apps Script kérheti le a saját Google-tokenjével; az app az ügyvezetőnek adja tovább).
// A GitHub Action generálja – ne szerkeszd kézzel. A lista nem nyilvános: érzékeny részletek is lehetnek benne.
const ITEMS = [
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
"id": "fd927d89ed",
"at": "2026-12-04T15:19:44+01:00",
"msg": "Jelszó mező: rövidebb, normál betűs hint"
},
{
"id": "7df70a1202",
"at": "2026-12-04T15:19:26+01:00",
"msg": "Projekt-mappa: Link törlése felirat, lábléc egy sorban"
},
{
"id": "34039272ea",
"at": "2026-12-04T15:19:14+01:00",
"msg": "Projekt-mappa: a lábléc egy sorban (Link törlése rövidebb felirattal)"
},
{
"id": "8ec6ab6035",
"at": "2026-12-04T15:16:59+01:00",
"msg": "Projekt-mappa: lejárat és letöltési korlát pipa + mező egy sorban; lejárat alapból 30 nap"
},
{
"id": "d33a1f2f5f",
"at": "2026-12-04T15:16:05+01:00",
"msg": "Projekt-mappa: Megosztás megszüntetése gomb a lábléc bal szélén"
},
{
"id": "92b8c9fe50",
"at": "2026-12-04T15:15:43+01:00",
"msg": "Nincs jelszó: zárt lakattal is pipálható"
},
{
"id": "7cb8cfb64d",
"at": "2026-12-04T15:15:22+01:00",
"msg": "Projekt-mappa: Mentés után az ablak nyitva marad (friss állapottal)"
},
{
"id": "d735a2cf2d",
"at": "2026-12-04T15:12:19+01:00",
"msg": "Jelszó: a Generálás gomb a mezőn belül, jobb oldalt (nem tolja el a többit)"
},
{
"id": "471bf73680",
"at": "2026-12-04T15:10:51+01:00",
"msg": "Zárolt jelszó: feloldás után nyitott lakat marad, vele visszazárható (a mostani jelszó visszaáll)"
},
{
"id": "fcda485f24",
"at": "2026-12-04T15:10:24+01:00",
"msg": "Projekt-mappa: a Lejárat és a Letöltési korlát cím is kikerült"
},
{
"id": "fc8590ca33",
"at": "2026-12-04T15:10:11+01:00",
"msg": "Projekt-mappa: a Jelszó cím kikerült"
},
{
"id": "3af3a0b422",
"at": "2026-12-04T15:09:48+01:00",
"msg": "Zárolt jelszó: nem kattintható bele, nincs kurzor"
},
{
"id": "8e36f34f67",
"at": "2026-12-04T15:09:25+01:00",
"msg": "pCloud: a megosztás-mentés / -megszüntetés ideje is mérve"
},
{
"id": "e34f84dab9",
"at": "2026-12-04T15:08:15+01:00",
"msg": "Megosztás megszüntetése: azonnal bezár, a pCloud-törlés a háttérben (hibánál jelzés)"
},
{
"id": "389759de7d",
"at": "2026-12-04T15:07:28+01:00",
"msg": "Zárolt jelszó: sárga (krém) háttér, nincs kék fókuszkeret, nem kap fókuszt"
},
{
"id": "bcf55ad880",
"at": "2026-12-04T15:06:44+01:00",
"msg": "Megosztás megszüntetése: a megerősítés a beállítások fölött nyílik, Mégse oda vezet vissza"
}
];
const allowed = require('./_auth.js');
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store'); res.setHeader('Content-Type', 'application/json');
  if (!(await allowed(req, res))) return;
  res.end(JSON.stringify({ items: ITEMS }));
};
module.exports.items = ITEMS;   // a gyors út (api/_gasrt.js) innen olvassa
