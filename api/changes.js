// Változásnapló (csak az Apps Script kérheti le a saját Google-tokenjével; az app az ügyvezetőnek adja tovább).
// A GitHub Action generálja – ne szerkeszd kézzel. A lista nem nyilvános: érzékeny részletek is lehetnek benne.
const ITEMS = [
{
"id": "51446a74e6",
"at": "2026-12-07T14:05:08+01:00",
"msg": "Az összes jóváhagyott videó kiküldése az ügyfélnek egy levélben (📧 Kiküldés a Kész lépésnél és a ⚙️ menüben); az állapot és a jóváhagyás nem változik"
},
{
"id": "781861c480",
"at": "2026-12-07T13:12:21+01:00",
"msg": "Mentés után nyitva marad az ablak – az egész appban"
},
{
"id": "e6c195e837",
"at": "2026-12-06T18:30:56+01:00",
"msg": "Ha a vágó maga küldi ki az ügyfélnek (belső jóváhagyás nélkül), a projekt felelőse és a javítást kérő vezető értesítést kap"
},
{
"id": "6b81d39fbe",
"at": "2026-12-06T18:27:25+01:00",
"msg": "Telefon: az ablakok gombsora egy sorban, kisebb gombokkal; gépelés közben nem ragad a képernyő közepére"
},
{
"id": "20caf6bb4e",
"at": "2026-12-06T09:14:14+01:00",
"msg": "Videóablak: ha a projekt már nyitva van mögötte, nincs „Projekt megnyitása” gomb"
},
{
"id": "894b452ce9",
"at": "2026-12-06T08:56:06+01:00",
"msg": "Videóablak fejléc: egy sorba tömörítve"
},
{
"id": "15eb3e6fee",
"at": "2026-12-06T08:54:57+01:00",
"msg": "Videóablak fejléc: a ⚙️ a „Projekt megnyitása” mellett, egy sorban; kisebb gomb"
},
{
"id": "5c32159a62",
"at": "2026-12-06T08:49:26+01:00",
"msg": "Videóablak: a projektnév-link helyett „Projekt megnyitása” gomb; a ⚙️ nem takar"
},
{
"id": "a7da604610",
"at": "2026-12-06T08:43:54+01:00",
"msg": "Gyors út: a „…_AT” végű beállítások (pl. SZ_BANK_KEY_AT időbélyeg) nem titkok – a Pénzügyek adatai is a gyors úton jönnek (eddig ~4–5 mp Apps Script)"
},
{
"id": "bfcfc3efd3",
"at": "2026-12-06T08:42:36+01:00",
"msg": "@-megjelölés: csak a név kiemelt, a folytatás normál formázású; a csatolt fájlok a gomb mellett, balra igazítva"
},
{
"id": "bee969f112",
"at": "2026-12-06T08:38:40+01:00",
"msg": "@-megjelölés: a stábtagnál a konkrét feladata (szerepköre) ezen a projekten"
},
{
"id": "ecde6acf3f",
"at": "2026-12-06T08:37:22+01:00",
"msg": "Videóablak: a vágó gombja kimondja, hogy feltöltés és küldés következik; a ⚙️ a × mellé került"
},
{
"id": "25f8afb097",
"at": "2026-12-06T08:36:41+01:00",
"msg": "Videóablak: a súgó helyén a megjelölés módja"
},
{
"id": "2a1c8c0ab0",
"at": "2026-12-06T08:36:28+01:00",
"msg": "@-megjelölés: nem duplázódik a kukac, a kiválasztott név kéken, félkövéren látszik; a megjegyzés-súgó kikerült"
},
{
"id": "efd4b90f74",
"at": "2026-12-06T08:34:45+01:00",
"msg": "Videóablak: a „Megjegyzések ehhez a videóhoz” fejlécből kikerült a videó neve (a címben már szerepel)"
},
{
"id": "41a314677e",
"at": "2026-12-06T08:33:46+01:00",
"msg": "Videóablak: az „Ügyfél tárhelyére” gomb helyett ⚙️ a fejlécben, benne a beállítás"
},
{
"id": "56163a128b",
"at": "2026-12-06T08:31:08+01:00",
"msg": "Videó hozzászólás: @-os megjelölés – „@” után lista (vezetők, projektvezető; vezetőnél a stáb is), a megjelölt e-mailt kap"
},
{
"id": "36bfd07c29",
"at": "2026-12-06T08:22:41+01:00",
"msg": "Az ügyfél kérését rögzítő visszaküldés ügyfél-javításnak számít (nem belsőnek), és a címke azonnal megjelenik"
},
{
"id": "56d02a08a4",
"at": "2026-12-06T08:21:23+01:00",
"msg": "„Az ügyfél módosítást kér”: 50%-kal szélesebb ablak"
},
{
"id": "a84e04a0ec",
"at": "2026-12-06T08:19:53+01:00",
"msg": "„Az ügyfél módosítást kér” ablak: a formázó eszköztár rendesen jelenik meg (eddig szétesett, és a nyers mező is látszott)"
},
{
"id": "25654c6726",
"at": "2026-12-06T08:17:45+01:00",
"msg": "Videótábla: az oszlopfejlécek ▶ és ☑ ikonjai kikerültek"
},
{
"id": "233788acb8",
"at": "2026-12-05T23:45:14+01:00",
"msg": "Betöltéskor a gyorsítótárból nem a régi figyelmeztetések látszanak: „frissítés…”, amíg a friss adat meg nem jön"
},
{
"id": "c8ac4de453",
"at": "2026-12-05T23:14:11+01:00",
"msg": "Szakember: a lejárt leadási határidő a Beosztásaim fölött, a Figyelmeztetések dobozban (mint a vezetőnél) – a címke színe a régi"
},
{
"id": "3d8fde53d1",
"at": "2026-12-05T23:12:32+01:00",
"msg": "Szakember: a Beosztásaim fölül kikerült a „Mikor vagyok foglalt” sáv; lejárt leadási határidő élénkpiros jelzéssel"
},
{
"id": "bb5bf3802b",
"at": "2026-12-05T22:59:04+01:00",
"msg": "Egyes videók az ügyfél saját tárhelyére: videónként kapcsolható (📦 a videóablakban), a kártyán jelzés, leadáskor csak jelezni kell"
},
{
"id": "b302c2d3ad",
"at": "2026-12-05T22:54:29+01:00",
"msg": "Automatikus terepi beosztás: csak nyitott projektnél és mentetlen módosítás nélkül fut, és rögtön el is menti (nem jön „Mentetlen módosítások”)"
},
{
"id": "07034fa35f",
"at": "2026-12-05T22:53:07+01:00",
"msg": "Automatikus terepi beosztás javítása: csak a kiválasztott szolgáltatásra; a tévesen (ki nem választott feladatra, pl. kreatív kamerára) kiosztott szerepkör magától visszaáll"
},
{
"id": "61c0a8fc66",
"at": "2026-12-05T21:52:16Z",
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
