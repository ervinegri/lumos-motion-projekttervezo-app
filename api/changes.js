// Változásnapló (csak az Apps Script kérheti le a saját Google-tokenjével; az app az ügyvezetőnek adja tovább).
// A GitHub Action generálja – ne szerkeszd kézzel. A lista nem nyilvános: érzékeny részletek is lehetnek benne.
const ITEMS = [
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
"id": "16e96ffe6c",
"at": "2026-11-30T14:36:54+02:00",
"msg": "Kereshető legördülők: nyíl jelzi a lenyithatóságot (kiválasztás után is)"
},
{
"id": "023fdb8295",
"at": "2026-11-30T14:33:58+02:00",
"msg": "Eszközök: új kategória felvétele (ügyvezető, termelési vezető)"
},
{
"id": "a1b8792bfa",
"at": "2026-11-30T14:20:18+02:00",
"msg": "Eszköz átadása: a terem kameraszöge is az új emberhez kerül (Szolgáltatások frissül), nem ugrik vissza"
},
{
"id": "8bd02d7a1d",
"at": "2026-11-30T14:18:08+02:00",
"msg": "Eszközök áthúzása kártyák között: elfogadott meghívásnál és bérelt eszköznél is"
},
{
"id": "e0da73d8ab",
"at": "2026-11-30T14:14:45+02:00",
"msg": "Levétel / szerepkör-levétel: a kiküldendő levél előnézete a megerősítő ablakban"
},
{
"id": "1c0d4a085b",
"at": "2026-11-30T14:10:49+02:00",
"msg": "Lemondási díj: ha aznap másik projekten dolgozik, alapból nem fizetjük"
},
{
"id": "903c6368c3",
"at": "2026-11-30T14:09:11+02:00",
"msg": "Levétel 7 napon belül: a lemondási díj Nándornak jár (nem büntetés), kipipálható, hogy kifizetjük-e"
},
{
"id": "e1cce3e99a",
"at": "2026-11-30T14:04:39+02:00",
"msg": "Beosztás átadása elfogadott meghívásnál is: megerősítés + értesítő, mint a levételnél"
},
{
"id": "d958565232",
"at": "2026-11-30T13:59:31+02:00",
"msg": "Stábkártya: a „Még nincs meghívva” jelzés nem csúszik a szerep-fül alá"
},
{
"id": "6e0e5bb8c6",
"at": "2026-11-30T13:59:05+02:00",
"msg": "Meghívó: „Meghívót kapott:” felirat"
},
{
"id": "79a5814a8d",
"at": "2026-11-30T13:55:33+02:00",
"msg": "Legördülők: rövid listában is lehet gépelni (keresés)"
},
{
"id": "86462cbba6",
"at": "2026-11-30T13:47:31+02:00",
"msg": "Korábbi verzió: nincs prioritás-gomb, a projekt neve nem kattintható"
},
{
"id": "13277f7acc",
"at": "2026-11-30T13:45:41+02:00",
"msg": "Korábbi verzió: súgó a szürke gombokon, miért nem nyomhatók"
},
{
"id": "24d2bcc43d",
"at": "2026-11-30T13:45:03+02:00",
"msg": "Verzióváltáskor a videó az elejéről indul"
},
{
"id": "5fac30b8ac",
"at": "2026-11-30T13:39:45+02:00",
"msg": "Projekt megnyitása linkről / előzményből is: utómunkában az Utómunka szakasz nyitva"
},
{
"id": "eab17f8f37",
"at": "2026-11-30T13:39:45+02:00",
"msg": "Videóablak: a hozzászólás-oszlop a rács teljes magasságát kitölti (nem abszolút), a cím magasságától"
}
];
const allowed = require('./_auth.js');
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store'); res.setHeader('Content-Type', 'application/json');
  if (!(await allowed(req, res))) return;
  res.end(JSON.stringify({ items: ITEMS }));
};
module.exports.items = ITEMS;   // a gyors út (api/_gasrt.js) innen olvassa
