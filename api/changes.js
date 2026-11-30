// Változásnapló (csak az Apps Script kérheti le a saját Google-tokenjével; az app az ügyvezetőnek adja tovább).
// A GitHub Action generálja – ne szerkeszd kézzel. A lista nem nyilvános: érzékeny részletek is lehetnek benne.
const ITEMS = [
{
"id": "0c3c9f1e48",
"at": "2026-11-30T16:08:50+02:00",
"msg": "Egri Ervin E.V.: a kifizetett számlák banki igazolásait a háttér a Drive-ban megkeresi (közlemény = számlaszám), és átmásolja az ügyfél Számlák / év / Banki igazolások mappájába, a számlához kötve"
},
{
"id": "5326c7af74",
"at": "2026-11-30T15:48:53+02:00",
"msg": "TIG-kártya tömörebb: a lépések előtt nincs „TIG”, a kiállítás dátuma és a PDF egy sorban"
},
{
"id": "14a1696c96",
"at": "2026-11-30T15:46:34+02:00",
"msg": "Egri Ervin E.V. számla: kifizetettnek jelöléskor a banki tranzakció igazolását fel kell tölteni (Drive: ügyfél / Számlák / év / Banki igazolások), a számlához kötve; hiányzó igazolás jelzése"
},
{
"id": "e10c2f3c5c",
"at": "2026-11-30T15:43:29+02:00",
"msg": "Számlázás: ügyfelenként egy keret a projektek körül"
},
{
"id": "0bb40cfa5c",
"at": "2026-11-30T15:40:59+02:00",
"msg": "TIG: ügyfél + hónap szerint választunk (nem projekt szerint)"
},
{
"id": "a87d7c9fde",
"at": "2026-11-30T15:40:37+02:00",
"msg": "Szerződés és számlázás: táblázat helyett kártyasoros lista (Projektek mintájára), lépés-jelzésekkel; kattintásra lenyílnak a részletek"
},
{
"id": "81742f7867",
"at": "2026-11-30T15:36:36+02:00",
"msg": "TIG-levél: egy üres sor az „Üdvözlettel,” előtt"
},
{
"id": "f12958f6ae",
"at": "2026-11-30T15:35:53+02:00",
"msg": "TIG-levél: Címzett és Másolat egy sorban"
},
{
"id": "1a138ec8fb",
"at": "2026-11-30T15:34:27+02:00",
"msg": "TIG: a hónap összes (még nem igazolt) tétele alapból ki van pipálva"
},
{
"id": "780292eca2",
"at": "2026-11-30T15:33:02+02:00",
"msg": "TIG-levél előnézet: a szövegmező a szöveghez igazodik, nincs üres hely az aláírás felett"
},
{
"id": "89525de4bb",
"at": "2026-11-30T15:32:28+02:00",
"msg": "TIG-előnézet: a tételek kipipálásával / átírásával magától frissül"
},
{
"id": "4f7b9ecc66",
"at": "2026-11-30T15:28:58+02:00",
"msg": "TIG-levél: nincs „Köszönöm!” a végén, nincs üres sor az aláírás felett"
},
{
"id": "2e79a8443a",
"at": "2026-11-30T15:27:24+02:00",
"msg": "TIG-levél: a szöveg alatt látszik az aláírás, ahogy kimegy (mint a számla-levélnél)"
},
{
"id": "82ba021c96",
"at": "2026-11-30T15:26:23+02:00",
"msg": "TIG: egy lépésben elkészül és e-mailben kimegy (a levél a TIG-ablakban szerkeszthető)"
},
{
"id": "fe0a9e4ea7",
"at": "2026-11-30T15:23:11+02:00",
"msg": "Számlázás fejléce: a Számlázás beállításai és a TIG kiállítása gomb helyet cserélt"
},
{
"id": "2727e41a58",
"at": "2026-11-30T15:22:22+02:00",
"msg": "Gyors út: a nem támogatott blob-műveletek (pl. TIG PDF-készítés, getAs) az Apps Scriptre terelik a kérést hiba helyett"
},
{
"id": "8511a5054d",
"at": "2026-11-30T15:20:29+02:00",
"msg": "TIG/bizonylat előnézet: a linkek új lapon nyílnak (a keretben a YouTube tiltott oldalt adott)"
},
{
"id": "a9f6c4e693",
"at": "2026-11-30T15:19:05+02:00",
"msg": "TIG: a projektválasztóban csak azok, amelyekről még nem készült TIG (jövőbeli hónapok nélkül)"
},
{
"id": "1a1a7616ce",
"at": "2026-11-30T15:15:09+02:00",
"msg": "Munkatárs-kártya: a meghívás-jelző a név sorába került"
},
{
"id": "5c6cd2fae0",
"at": "2026-11-30T15:14:06+02:00",
"msg": "Munkatárs-kártya teteje tömörebb"
},
{
"id": "e69a2cc6e4",
"at": "2026-11-30T15:10:46+02:00",
"msg": "Terem kameraszöge egy sorban, rövidebb választók; személyes jegyzet mező eltávolítva"
},
{
"id": "cb55957b34",
"at": "2026-11-30T15:08:21+02:00",
"msg": "Instrukció-hozzászólás: kisebb mező; az instrukcióval azonos szöveg nem küldhető hozzászólásként"
},
{
"id": "4c9179ad8e",
"at": "2026-11-30T15:07:15+02:00",
"msg": "Személyes jegyzet a kártyán: legfeljebb ~5 sor magas, utána görget"
},
{
"id": "68324072c7",
"at": "2026-11-30T15:04:57+02:00",
"msg": "Terem kameraszögei: felirat középen, a választók szövege nem fut rá a nyílra"
},
{
"id": "64e83b62f4",
"at": "2026-11-30T14:59:22+02:00",
"msg": "Jóváhagyva levél a vágónak: zöldes kiemelés"
},
{
"id": "79833a6dfa",
"at": "2026-11-30T14:58:26+02:00",
"msg": "Belső ellenőrzésre vár: piros, ha a leadási határidő 2 napon belül van"
},
{
"id": "e686027606",
"at": "2026-11-30T14:42:40+02:00",
"msg": "Vágó kártya: ha minden vágnivalót más vág, jelzés + Vágó szerepkör levétele gomb"
},
{
"id": "4e7631096d",
"at": "2026-11-30T14:38:24+02:00",
"msg": "Vágnivalóról levett vágó: ha nincs más utómunkája, a Vágó szerepkör is lekerül"
},
{
"id": "54720d99e0",
"at": "2026-11-30T12:37:04Z",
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
