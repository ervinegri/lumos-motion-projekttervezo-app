// Változásnapló (csak az Apps Script kérheti le a saját Google-tokenjével; az app az ügyvezetőnek adja tovább).
// A GitHub Action generálja – ne szerkeszd kézzel. A lista nem nyilvános: érzékeny részletek is lehetnek benne.
const ITEMS = [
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
},
{
"id": "5b55639740",
"at": "2026-12-15T17:54:05Z",
"msg": "Ügyfélportál: a videókártyák kattinthatók, a jóváhagyó oldal a portál saját ablakában nyílik (bezáráskor frissül); a jóváhagyott videó is megnézhető; a jóváhagyó oldalt azonos címről be lehet ágyazni"
},
{
"id": "e39b103b60",
"at": "2026-12-15T17:51:39Z",
"msg": "Jóváhagyó oldal: a „ha azokat is jóváhagyod, a projektet lezárjuk” mondatrész törölve (magyar és angol)"
},
{
"id": "f8809e0a88",
"at": "2026-12-15T17:50:35Z",
"msg": "Ügyfélportál gyorsítása: minden projekt táblája egy válaszban, a fülváltás azonnali (kérés nélkül); belépéskor a legutóbbi állapot azonnal látszik, a frissítés a háttérben fut"
},
{
"id": "8955f87b1a",
"at": "2026-12-15T17:47:18Z",
"msg": "Háttérkód telepítési állapota: rendben"
},
{
"id": "15cbef1584",
"at": "2026-12-15T17:45:28Z",
"msg": "Ügyfélportál: a projekt az ügyfélé akkor is, ha más néven szerepel, de a kapcsolattartója az ügyfél portálos címe; belső előnézetben kapcsolattartó nevével (pl. Tóth Enikő) is kereshető, a legutóbb nézett ügyfél megmarad"
},
{
"id": "ad993bb600",
"at": "2026-12-15T17:42:22Z",
"msg": "Ügyfélportál: a cím mellett nem ismétli az „Ügyfélportál” szót (a logó kimondja)"
},
{
"id": "01584e0a08",
"at": "2026-12-15T17:40:20Z",
"msg": "Ügyfélportál: saját logó (LUMOS MOTION ÜGYFÉLPORTÁL); az ugyfelportal.lumosmotion.hu főoldala middleware-rel az ugyfel.html (a rewrite-ot az index.html megelőzte, ezért a fő app nyílt meg)"
},
{
"id": "7999bc6665",
"at": "2026-12-15T17:38:25Z",
"msg": "Ügyfélportál linkje: ugyfelportal.lumosmotion.hu"
},
{
"id": "602c60509e",
"at": "2026-12-15T17:30:52Z",
"msg": "Háttérkód telepítési állapota: rendben"
},
{
"id": "c826aa4ec8",
"at": "2026-12-15T17:29:24Z",
"msg": "Ügyfélportál saját címen: ugyfelportal.lumosmotion.hu → ugyfel.html"
},
{
"id": "2ce75800c6",
"at": "2026-12-15T17:28:55Z",
"msg": "Ügyfélportál: rövid webcím – a ?p= csak kiválasztott projektnél, a ?c= / ?p= az azonosító első 8 karakterével"
},
{
"id": "bb973e0d8c",
"at": "2026-12-15T17:16:50Z",
"msg": "Ügyfélportál: rövid belépési szöveg („Lépj be a Google fiókoddal.”)"
},
{
"id": "b9412f9463",
"at": "2026-12-15T17:14:13Z",
"msg": "Ügyfélportál előnézet: a választott ügyfél (?c=) eljut a háttérhez – eddig elveszett, ezért mindig az első (Aromadoki) jött fel; nem talált ügyfélnél nincs csendes váltás"
},
{
"id": "3df7eba0d4",
"at": "2026-12-15T17:10:29Z",
"msg": "Ügyfél-döntés értesítés: „Enikő módosítást kér: Short videó 3” sorrend"
},
{
"id": "79cb93f00f",
"at": "2026-12-15T18:07:31+01:00",
"msg": "Ügyfélportál előnézet: ügyfél e-mail-címével is választható, nem talált ügyfélnél jelzés, az URL az ugyfel oldalon marad"
},
{
"id": "09972452df",
"at": "2026-12-15T18:07:02+01:00",
"msg": "Ügyfélportál: belső előnézet gyorsítása (egy menet a projekteken), betöltési időkorlát és Újra gomb"
},
{
"id": "1f9ecb67ef",
"at": "2026-12-15T17:23:04+01:00",
"msg": "Ügyfélportál: »Visszajelzésre vár« narancs, »Jóváhagyva« zöld; belső előnézetben ?c= ügyfélnévvel / e-maillel is választható"
},
{
"id": "7a4d2307e7",
"at": "2026-12-15T16:20:17Z",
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
