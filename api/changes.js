// Változásnapló (csak az Apps Script kérheti le a saját Google-tokenjével; az app az ügyvezetőnek adja tovább).
// A GitHub Action generálja – ne szerkeszd kézzel. A lista nem nyilvános: érzékeny részletek is lehetnek benne.
const ITEMS = [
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
"id": "dbb87992ac",
"at": "2026-12-08T18:05:40Z",
"msg": "Bérkalkulátor: a százalék és a bér egy kártyán, egy csúszkával"
},
{
"id": "1fa7e3715b",
"at": "2026-12-08T18:05:08Z",
"msg": "Számlakártya: a fizetési határidő nagyobb, jobban látható"
},
{
"id": "b232e6ce5d",
"at": "2026-12-08T18:01:49Z",
"msg": "Árajánlat kiküldése után a „Mentett ajánlat” jelzés azonnal eltűnik (a visszaadott lista már a piszkozat nélkül)"
},
{
"id": "f8ce8aa4a3",
"at": "2026-12-08T17:59:19Z",
"msg": "Árajánlat: más értékesítő nem örökli az E.V. kiállítót (teszt javítva)"
},
{
"id": "a28fe66e08",
"at": "2026-12-08T17:58:23Z",
"msg": "Bérkalkulátor: magyarázó szöveg kivéve"
},
{
"id": "2f2a4e51d2",
"at": "2026-12-08T17:57:19Z",
"msg": "Árajánlat: a kiállító (Lumos / E.V.) a lehetőséghez megmarad és visszatöltődik; Mentés az előnézetben is (a levél szövegével)"
},
{
"id": "95da03fcce",
"at": "2026-12-08T17:54:44Z",
"msg": "Bérkalkulátor: alapértelmezett 35%"
},
{
"id": "58082f279a",
"at": "2026-12-08T17:54:29Z",
"msg": "Árajánlat: nagyobb, látványosabb tételkedvezmény (áthúzott ár és felirat)"
},
{
"id": "79b1d9edbe",
"at": "2026-12-08T17:49:40Z",
"msg": "Árajánlat: Egri Ervin E.V.-nél nincs logó a fejlécben"
},
{
"id": "f8640bb210",
"at": "2026-12-08T17:48:09Z",
"msg": "Bérkalkulátor: nagy százalékmező, az „Egyéb” sor kivéve"
},
{
"id": "2d1abc2e87",
"at": "2026-12-08T17:47:46Z",
"msg": "Árajánlat: Egri Ervin E.V.-nél a Lumos-logó helyén szöveges névjel"
},
{
"id": "120eaf5f19",
"at": "2026-12-08T17:45:31Z",
"msg": "Bérkalkulátor: a bér csúszkája 5 000 Ft-os lépésekkel"
},
{
"id": "f014b64019",
"at": "2026-12-08T17:43:29Z",
"msg": "Bérkalkulátor: a nettó bér is módosítható (mezővel és csúszkával), a százalék ehhez igazodik"
},
{
"id": "d39000e86a",
"at": "2026-12-08T17:41:22Z",
"msg": "Árajánlat: Egri Ervin E.V. kiállító csak az ügyvezetőnek (felület + háttér-ellenőrzés)"
},
{
"id": "b9741f7901",
"at": "2026-12-08T17:39:49Z",
"msg": "Árajánlat: kiállító választható – Egri Ervin E.V. alanyi adómentesen, ÁFA nélkül (előnézet, PDF, 3 nyelv, mentés, kedvezmény)"
},
{
"id": "287782d4ce",
"at": "2026-12-08T17:36:50Z",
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
