// Változásnapló (csak az Apps Script kérheti le a saját Google-tokenjével; az app az ügyvezetőnek adja tovább).
// A GitHub Action generálja – ne szerkeszd kézzel. A lista nem nyilvános: érzékeny részletek is lehetnek benne.
const ITEMS = [
{
"id": "1775814db4",
"at": "2026-12-15T22:42:14+01:00",
"msg": "Briefre vár: a videó kártyáján jelölhető (vezető / vágó), a vágás-táblán címke, az ügyfélportálon külön oszlop az Utómunkára vár előtt"
},
{
"id": "39b78fe116",
"at": "2026-12-15T22:37:52+01:00",
"msg": "Ügyfélportál: javítás alatti videónál a kérések fölött a jelenlegi (az ügyfél által látott) változat lejátszható"
},
{
"id": "bcc1c02bec",
"at": "2026-12-15T22:36:11+01:00",
"msg": "Ügyfél-ablak: az ügyfélportál rész saját kék kártyán, a portál-gombok egy csoportban"
},
{
"id": "fd45f59b2e",
"at": "2026-12-15T22:34:12+01:00",
"msg": "Ügyfélportál: Google-fiók jelzés jól látható címkeként, a névsorban közvetlenül az e-mail-cím után"
},
{
"id": "13e0b152ad",
"at": "2026-12-15T22:32:21+01:00",
"msg": "Ügyfélportál: minden címnél jelzi, hogy Google-fiók-e (lista és meghívó)"
},
{
"id": "c701283fe5",
"at": "2026-12-15T22:29:53+01:00",
"msg": "Portál-meghívó: Ervin alapszövege"
},
{
"id": "0a876b8ff2",
"at": "2026-12-15T22:23:54+01:00",
"msg": "Portál-meghívó: szerkeszthető tárgy és szöveg, saját »Belépés az ügyfélportálra« gomb, meghívó hangvétel"
},
{
"id": "38be045119",
"at": "2026-12-15T22:17:44+01:00",
"msg": "Ügyfélportál meghívó: kiküldés előtt a levél előnézete (címzettenként); szabály: minden kiküldés előtt látszik a levél"
},
{
"id": "2792933a0b",
"at": "2026-12-15T21:12:37Z",
"msg": "Ügyfélportál: Meghívó kiküldése az ügyfél adatlapjáról (címzettenként külön levél a küldő saját címéről, külföldi ügyfélnek angolul, a meghívás ideje a név mellett); a portál gombjai a Vissza sorában"
},
{
"id": "ce5cfe5896",
"at": "2026-12-15T19:24:22Z",
"msg": "Ügyfélportál: a javítás alatt lévő kártyára kattintva az ügyfél saját módosítási kérései (körönként, csak olvasható; belső megjegyzés nem)"
},
{
"id": "a2842d4b19",
"at": "2026-12-15T19:21:23Z",
"msg": "pCloud párosítás (Ervin: Aftermovie): ha a megnyitott videó pCloud-linkje nem játszható le, a háttér a videó saját mappájában megkeresi a legfrissebb fájlját, új nyilvános linket kér rá és a kártyára menti (csak az adott videóra, semmit nem töröl / mozgat)"
},
{
"id": "ef926e10f7",
"at": "2026-12-15T19:21:00Z",
"msg": "Ügyfélportál: a Lejátszás gomb az ablakkal együtt jelenik meg; kurzor el a videóról: a vezérlők és a csúszka azonnal eltűnnek; a Kilépés gomb kattintásra jelez"
},
{
"id": "d073911956",
"at": "2026-12-15T19:17:52Z",
"msg": "Ügyfélportál: a Frissítve idő a jobb felső sarokban, a Kilépés sorában"
},
{
"id": "083b881c13",
"at": "2026-12-15T19:17:10Z",
"msg": "Ügyfélportál: a cégnév kisebb a fejlécben"
},
{
"id": "a4ffeb4e97",
"at": "2026-12-15T19:17:04Z",
"msg": "Ügyfélportál: idővonalra kattintva nem áll meg a videó; újranyitáskor elölről, mindig a Lejátszás gombbal (magától nem indul); a videóablak tartalma függőlegesen középen; jóváhagyás után a köszönet és a letöltés egy sorban; keskeny ablakban 2×2 oszlop, telefonon egymás alatt"
},
{
"id": "451c2e7667",
"at": "2026-12-15T19:06:13Z",
"msg": "Jóváhagyó oldal: a portál ablakában a videó kitölti a teljes magasságot (gombok alul); sebesség és teljes képernyő a vezérlősor jobb alsó sarkában a hangerő mellett; kattintás a videóra megállít / elindít"
},
{
"id": "1933ad65f8",
"at": "2026-12-15T19:02:50Z",
"msg": "Jóváhagyó oldal: a sebesség a lejátszóban (jobb felső sarok, 1× → 1,5× → 2×, teljes képernyőn is) a saját teljes képernyő gomb mellett; a lejátszó alatti Sebesség sor megszűnt. Portál: újranyitáskor a videó azonnal ott van és az elejéről indul"
},
{
"id": "bfa3fbd411",
"at": "2026-12-15T19:01:32Z",
"msg": "Jóváhagyó oldal: a „A projektet lezártuk. Köszönjük a közös munkát!” sor törölve (angolul is)"
},
{
"id": "2e13e97fed",
"at": "2026-12-15T18:59:46Z",
"msg": "Ügyfélportál: a videóablak bezáráskor megmarad (újranyitáskor azonnal ott van, nem tölt újra; ha ment, folytatódik); a portál ablakában a jóváhagyó oldal nyitóképe soha nem villan fel; a kártyáknak jól látható kerete van"
},
{
"id": "711a5ec733",
"at": "2026-12-15T18:52:49Z",
"msg": "Ügyfélportál: Escape bezárja a videóablakot (a beágyazott oldalból is; szövegmezőben először csak kilép, a beírt szöveg megmarad); a lejátszás a könnyített előnézetből megy az előtöltött ablakban is"
},
{
"id": "f165f3e63b",
"at": "2026-12-15T18:52:12Z",
"msg": "Jóváhagyó oldal a portál ablakában: álló videónál is a cím felül, a sebesség a videó alatt középen"
},
{
"id": "5ab6fd3341",
"at": "2026-12-15T18:45:46Z",
"msg": "Ügyfélportál: a videóablak adatai a portál táblájával együtt érkeznek, a keret szerverhívás nélkül, azonnal kirajzol; belső előnézetben a jóváhagyott videón nincs döntőgomb; a csapatnevek egy futáson belül egyszer olvasódnak"
},
{
"id": "1c47e69b14",
"at": "2026-12-15T18:42:40Z",
"msg": "Jóváhagyó oldal a portál ablakában: a tartalom függőlegesen középen"
},
{
"id": "d012978179",
"at": "2026-12-15T18:40:33Z",
"msg": "Ügyfélportál: a videók tényleg előre betöltődnek (láthatatlanul kirajzolt keretek, egyszerre 3), a portál ablakában nincs nyitókép, a lejátszás csak megnyitáskor indul"
},
{
"id": "cc1b64c86f",
"at": "2026-12-15T18:37:27Z",
"msg": "Ügyfélportál: az összes projekt egyszerre, külön blokkban (elöl a visszajelzésre várók); sok kártyánál az oszlop görgethető; legördülő kivéve"
},
{
"id": "ae73a8479a",
"at": "2026-12-15T18:34:27Z",
"msg": "Ügyfélportál: „rátok vár” helyett „visszajelzésre vár”"
}
];
const allowed = require('./_auth.js');
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store'); res.setHeader('Content-Type', 'application/json');
  if (!(await allowed(req, res))) return;
  res.end(JSON.stringify({ items: ITEMS }));
};
module.exports.items = ITEMS;   // a gyors út (api/_gasrt.js) innen olvassa
