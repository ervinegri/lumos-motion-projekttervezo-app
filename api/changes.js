// Változásnapló (csak az Apps Script kérheti le a saját Google-tokenjével; az app az ügyvezetőnek adja tovább).
// A GitHub Action generálja – ne szerkeszd kézzel. A lista nem nyilvános: érzékeny részletek is lehetnek benne.
const ITEMS = [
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
"id": "d8fe2e089a",
"at": "2026-12-08T17:36:37Z",
"msg": "Árajánlat: a tételenkénti kedvezmény neve a tételnél is látszik"
},
{
"id": "76a823896c",
"at": "2026-12-08T17:31:33Z",
"msg": "Lehetőség ablaka: az „Új árajánlat” gomb is fekete"
},
{
"id": "96d2ada084",
"at": "2026-12-08T17:31:09Z",
"msg": "Bérkalkulátor: gyorsgombok kivéve, nagyobb csúszkagomb kitöltött sávval"
},
{
"id": "41983fe167",
"at": "2026-12-08T17:30:35Z",
"msg": "Lehetőség ablaka: az árajánlat mentése után visszatérve a „Mentett ajánlat folytatása” gomb azonnal látszik (és a kártya is frissül)"
},
{
"id": "a993af3f73",
"at": "2026-12-08T17:26:28Z",
"msg": "Bérkalkulátor: csúszkák 80–500 e Ft és 20–50 %, asztali gépen is telefonos (számológép) nézet"
},
{
"id": "745e40fc8d",
"at": "2026-12-08T17:25:20Z",
"msg": "Árajánlat: a kedvezmény tételenként is megadható (előnézet/PDF 3 nyelven)"
},
{
"id": "b9cd3a94b3",
"at": "2026-12-08T17:23:28Z",
"msg": "Bérkalkulátor: a fix 30/35/40%-os sorok helyett csak a csúszkás százalék"
},
{
"id": "d7baf6e0f6",
"at": "2026-12-08T17:22:16Z",
"msg": "Bérkalkulátor: a csúszka 10 000 Ft-os lépésekkel"
},
{
"id": "e7eb5be1d0",
"at": "2026-12-08T17:21:03Z",
"msg": "Bérkalkulátor: csúszka a projekt összegéhez és a saját százalékhoz"
},
{
"id": "58e1ac8680",
"at": "2026-12-08T17:20:48Z",
"msg": "Árajánlat: magyar ügyfélnél rejtett nyelv- és devizaválasztó (magyar, forint); „Más nyelv / deviza” linkkel előhozható"
},
{
"id": "c8a3697a92",
"at": "2026-12-08T17:16:56Z",
"msg": "Egymásra nyílt ablakok: mentéskor az alsó ablak ne maradjon félig átlátszón egyedül"
},
{
"id": "830bdc20e0",
"at": "2026-12-08T17:10:53Z",
"msg": "Bérkalkulátor: módosítható gyorsgombok (alap: 120–400 e Ft), a pénzügyi beállításokban tárolva"
},
{
"id": "b43e782758",
"at": "2026-12-08T17:06:54Z",
"msg": "Háttérkód telepítési állapota: rendben"
},
{
"id": "21f04867c8",
"at": "2026-12-08T17:05:22Z",
"msg": "Bérkalkulátor az ügyvezetőnek (Pénzügyek → Bérkalkulátor): projekt nettó összegéből 30/35/40% és saját arányú bér, maradék, másolás"
},
{
"id": "7a33fd0197",
"at": "2026-12-08T17:05:15Z",
"msg": "Háttérkód telepítési állapota: HIBA"
},
{
"id": "1a7c88d0d7",
"at": "2026-12-08T17:04:57Z",
"msg": "Egyszeri adatjavítás: a Lurdy kapcsolattartójának elírt e-mail-címe (laszloklucsk@ → laszloklucsik@)"
},
{
"id": "7bc78a4839",
"at": "2026-12-08T17:03:33Z",
"msg": "Fizetési emlékeztető: a címzett mindig az ügyfél mostani adataiból jön, a sablon csak tárgyat és szöveget őriz"
}
];
const allowed = require('./_auth.js');
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store'); res.setHeader('Content-Type', 'application/json');
  if (!(await allowed(req, res))) return;
  res.end(JSON.stringify({ items: ITEMS }));
};
module.exports.items = ITEMS;   // a gyors út (api/_gasrt.js) innen olvassa
