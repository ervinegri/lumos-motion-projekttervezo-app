// Változásnapló (csak az Apps Script kérheti le a saját Google-tokenjével; az app az ügyvezetőnek adja tovább).
// A GitHub Action generálja – ne szerkeszd kézzel. A lista nem nyilvános: érzékeny részletek is lehetnek benne.
const ITEMS = [
{
"id": "6b318af24f",
"at": "2026-12-09T18:28:18Z",
"msg": "Jóváhagyó oldal angolul külföldi ügyfélnek (clientInfo en jelzés + jovahagyas-en.js fordítóréteg, teszt)"
},
{
"id": "8855868e59",
"at": "2026-12-09T18:22:15Z",
"msg": "Verziófülek: a v1 után csak az ügyfélnek elküldött verzió kap Revision-számot, a belső javítások Belső N-ek"
},
{
"id": "b281a8b9ad",
"at": "2026-12-09T18:19:32Z",
"msg": "Fotógaléria: törölt pCloud-megosztás pontos jelzése + új link beillesztése; linkből nyitott videó/fotó ablakban „Vissza a projekttervezőbe” gomb"
},
{
"id": "3ecb06155b",
"at": "2026-12-09T18:15:35Z",
"msg": "Jóváhagyott videó kivétele a Jóváhagyva oszlopból (⚙️ menü a kártyán)"
},
{
"id": "e7428179ec",
"at": "2026-12-09T13:02:19Z",
"msg": "Lépéskártyák vékonyabbak; Rendben / Elakadás helyett ikon, Videók / Fotók helyett ▶️ / 📷 (felirat a súgóban)"
},
{
"id": "59d6ae9d45",
"at": "2026-12-09T12:08:04Z",
"msg": "Figyelmeztetések: a belső ellenőrzésre váró videó kártyájának címe maga az értesítés (videó · állapot · vágó), alatta kisebben a projekt"
},
{
"id": "6ff15b4639",
"at": "2026-12-09T08:03:23Z",
"msg": "Hozzászólás-értesítés: név, majd rögtön az üzenet (válaszjelölő, megszólítás és teljes videónév nélkül)"
},
{
"id": "d511c1ab1e",
"at": "2026-12-09T07:42:14Z",
"msg": "Csengő: az értesítésre kattintva a projekt és a videó nyílik meg (ugyanaz az út, mint a telefonos értesítésnél)"
},
{
"id": "99848dbc38",
"at": "2026-12-09T07:22:33Z",
"msg": "Lehúzással frissítés a táblázatokon is (pl. Fizetések) – csak egyértelműen függőleges húzásra"
},
{
"id": "0adc16f8e6",
"at": "2026-12-09T06:34:40Z",
"msg": "Napló becsukható, kis gombok keret nélkül; táblázat nem látszik át; videótábla: egy fogaskerék; Fizetések: csak a nap"
},
{
"id": "41db51c431",
"at": "2026-12-09T06:20:26Z",
"msg": "Letisztult felület a „kevesebb vonal” elv szerint; Beállítások mobilon rendbe téve"
},
{
"id": "9563be8357",
"at": "2026-12-09T05:52:11Z",
"msg": "Videóablak és küldőablakok címe: a videó neve terjedelem nélkül"
},
{
"id": "cf74833da8",
"at": "2026-12-09T05:51:30Z",
"msg": "Prioritásgomb: telefonon koppintás után nem marad bekapcsoltnak látszó (beragadt hover)"
},
{
"id": "6f12b6c10f",
"at": "2026-12-09T05:51:04Z",
"msg": "Videótábla-ablak: a fogaskerék a cím után egy sorban; telefonon a kanban tábla az ablak széléig ér"
},
{
"id": "fdaa8f319f",
"at": "2026-12-09T05:48:50Z",
"msg": "Telefonon azonnali tekerés: a videó a háttérben letöltődik, és onnan szól"
},
{
"id": "4ff6a3e98a",
"at": "2026-12-09T05:47:56Z",
"msg": "Ügyféllevél tárgya: a videó neve terjedelem nélkül (pl. Short videó 3)"
},
{
"id": "135608ba83",
"at": "2026-12-09T05:46:34Z",
"msg": "Mobilon a Mentés-sáv egy sorban, rövid felirattal, ⌘S nélkül; gépelés közben elrejtve"
},
{
"id": "8c8225858e",
"at": "2026-12-09T05:45:43Z",
"msg": "Telefon: a szövegmező és a kurzor sora mindig a billentyűzet fölött marad (visualViewport), az ablak a látható részre szűkül"
},
{
"id": "14e954486f",
"at": "2026-12-09T05:41:49Z",
"msg": "Videóablak: magától induló lejátszás és piszkozat nem ír időkódot, időkód-címke mobilon is törölhető, Fájl csatolása az időkód-gombok sorában"
},
{
"id": "b5f9b30c13",
"at": "2026-12-09T05:36:02Z",
"msg": "Videóablak: a kapcsoló mellől kikerült a véletlenül látszó kódkomment; a kapcsoló a prioritásgombok méretében"
},
{
"id": "108656834a",
"at": "2026-12-09T05:34:53Z",
"msg": "Videóablak: fogaskerék helyett „📦 Ügyfél tárhelyére” kapcsoló a prioritás mellett; telefonon az álló videó 20%-kal nagyobb"
},
{
"id": "8895013820",
"at": "2026-12-09T05:34:09Z",
"msg": "Videóablak: érintésre csak akkor kerül be időkód, ha a lejátszót már használták"
},
{
"id": "790e0c359e",
"at": "2026-12-09T05:31:47Z",
"msg": "Mobilon gépelés közben eltűnik az ablak alsó gombsora; ügyféllevél tárgya: „Javítás elkészült”"
},
{
"id": "e72bc2bb48",
"at": "2026-12-09T05:28:08Z",
"msg": "Ügyfél-döntés értesítés: a cím elején a videó neve, az állapot és az ügyfél (pl. „Interjú ✓ Jóváhagyva · Andi”), alatta a projekt"
},
{
"id": "489470c2d5",
"at": "2026-12-08T20:32:55Z",
"msg": "Projekt Utómunka tábla: asztali gépen minden oszlop elfér, nincs oldalra görgetés"
},
{
"id": "ac32ccf463",
"at": "2026-12-08T18:08:03Z",
"msg": "Pénzügyek: a „Nem kell” kapcsoló nem ugrik vissza – az Apps Script gyorsítótár-kulcsa a Neon változatát is tartalmazza; a betöltés nem léptet vissza újabb számlázási sort"
},
{
"id": "0a39ef8aa9",
"at": "2026-12-08T18:06:59Z",
"msg": "Számlakártya: a „Számla elküldve” felirat helyett csak a küldés napja (nagyobban) és a számlaszám"
},
{
"id": "3f77504a67",
"at": "2026-12-08T18:05:50Z",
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
