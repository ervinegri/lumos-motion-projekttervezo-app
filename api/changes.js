// Változásnapló (csak az Apps Script kérheti le a saját Google-tokenjével; az app az ügyvezetőnek adja tovább).
// A GitHub Action generálja – ne szerkeszd kézzel. A lista nem nyilvános: érzékeny részletek is lehetnek benne.
const ITEMS = [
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
},
{
"id": "e007cbe5fa",
"at": "2026-12-15T18:31:16Z",
"msg": "Ügyfélportál: belső verziószám (v3, v9) nem látszik; csak az ügyfél javítási köre („N. javítás”), mint a jóváhagyó oldalon"
},
{
"id": "4e0f202728",
"at": "2026-12-15T18:30:22Z",
"msg": "Jóváhagyó oldal a portál ablakában: a gombok körül nincs túl magas, üres keret"
},
{
"id": "b288308e72",
"at": "2026-12-15T18:17:22Z",
"msg": "Ügyfélportál: logó zöld pipával (a jóváhagyásé mintájára); „Ti jöttök” kivéve; a videónevekben nincs hossz-jelölés az ügyfél felé (portál, jóváhagyó oldal)"
},
{
"id": "8b59578625",
"at": "2026-12-15T18:14:08Z",
"msg": "Ügyfélportál: a videók a háttérben előre betöltődnek (kattintásra azonnal látszanak; az előtöltés nem számít megnyitásnak); a portál ablakában nincs Vissza gomb és logó, a videó középen, a gombok alatta; teljes képernyőn nincs kék keret"
},
{
"id": "c55f64c2be",
"at": "2026-12-15T18:08:30Z",
"msg": "Ügyfélportál: a portál oldal beágyazhatja a saját jóváhagyó oldalát (CSP frame-src 'self') – eddig a portál saját szabálya tiltotta"
},
{
"id": "7ac12be9ad",
"at": "2026-12-15T18:05:44Z",
"msg": "Ügyfélportál: összesítő sor kivéve; a projektfülek helyett legördülő (elöl a rájuk várók, alapból az nyílik meg)"
},
{
"id": "0a1ed0ef72",
"at": "2026-12-15T18:04:50Z",
"msg": "Ügyfélportál: a kártyák egyforma magasak (a verziójelzés nem növeli őket)"
},
{
"id": "2fa30e53f1",
"at": "2026-12-15T18:01:18Z",
"msg": "Ügyfélportál: az oszlopok széle nem vágódik le (keret a körvonal helyett); a kártyák a belső kanban méretével"
},
{
"id": "02b81c0cd7",
"at": "2026-12-15T18:00:20Z",
"msg": "Háttérkód telepítési állapota: rendben"
},
{
"id": "04737f103c",
"at": "2026-12-15T17:58:33Z",
"msg": "Háttérkód telepítési állapota: HIBA"
},
{
"id": "dc1d2a1ba5",
"at": "2026-12-15T17:58:08Z",
"msg": "Nagy hangfelvétel átirata: tömörítés a böngészőben (16 kHz mono MP3), szakaszos OpenAI-átirat, az „Átirat folytatása” tömörít és folytat"
},
{
"id": "629066a579",
"at": "2026-12-15T17:57:01Z",
"msg": "Ügyfélportál: nincs külön Megnézem gomb, az egész kártya kattintható; az ügyfélnek küldött linkek az ugyfelportal.lumosmotion.hu címen (a régiek is működnek)"
}
];
const allowed = require('./_auth.js');
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store'); res.setHeader('Content-Type', 'application/json');
  if (!(await allowed(req, res))) return;
  res.end(JSON.stringify({ items: ITEMS }));
};
module.exports.items = ITEMS;   // a gyors út (api/_gasrt.js) innen olvassa
