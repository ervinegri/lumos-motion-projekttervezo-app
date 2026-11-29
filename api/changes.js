// Változásnapló (csak az Apps Script kérheti le a saját Google-tokenjével; az app az ügyvezetőnek adja tovább).
// A GitHub Action generálja – ne szerkeszd kézzel. A lista nem nyilvános: érzékeny részletek is lehetnek benne.
const ITEMS = [
{
"id": "2a95f19671",
"at": "2026-11-29T13:10:15+02:00",
"msg": "Szakember által indított levelek (ellenőrzésre küldés, hozzászólás, instrukció, vállalás / visszamondás): a feladó neve a küldő, a válasz hozzá megy"
},
{
"id": "83ee65f851",
"at": "2026-11-29T13:01:15+02:00",
"msg": "Meglévő / kézi bizonylat: elküldhető a vevőnek a Lumos címéről, csatolt PDF-fel (pl. Egri Ervin E.V. számlája) – a kiállítás ablakában megadott cím és szándék átjön"
},
{
"id": "21d86d157d",
"at": "2026-11-29T08:12:36+02:00",
"msg": "Retrieve historical raw-material email from Gmail sent messages"
},
{
"id": "e893651388",
"at": "2026-11-29T08:11:03+02:00",
"msg": "Remove email button from video Kanban cards; retain project stage button"
},
{
"id": "eb97cf9a45",
"at": "2026-11-29T08:10:32+02:00",
"msg": "Show email button on project header post-production stage"
},
{
"id": "65bd3ca7d2",
"at": "2026-11-29T08:09:26+02:00",
"msg": "Add email button to post-production cards"
},
{
"id": "6ecb75e13b",
"at": "2026-11-29T08:09:17+02:00",
"msg": "Open archived raw email or send pending notification from card"
},
{
"id": "316605ba77",
"at": "2026-11-29T08:09:05+02:00",
"msg": "Archive actual raw-material notification and expose manager-only preview"
},
{
"id": "cb12dde994",
"at": "2026-11-29T08:08:55+02:00",
"msg": "Allow post-production transition with pending raw upload"
},
{
"id": "dc795ed5ea",
"at": "2026-11-28T16:42:58+01:00",
"msg": "Idővonal: a „Jóváhagyásra vár” sor olyan vékony, mint a vágók névsorai"
},
{
"id": "4840219864",
"at": "2026-11-28T16:39:00+01:00",
"msg": "Visszaállítva: idővonal „Jóváhagyásra vár” – ismét a teljes videónevek"
},
{
"id": "6907308645",
"at": "2026-11-28T16:38:11+01:00",
"msg": "Idővonal „Jóváhagyásra vár”: rövid videónevek (Short videó 3 – terjedelem nélkül)"
},
{
"id": "9adedc9a66",
"at": "2026-11-28T16:29:34+01:00",
"msg": "Szakember nézet választó: a legaktívabb munkatársak elöl"
},
{
"id": "8d4f9b0c49",
"at": "2026-11-28T16:28:15+01:00",
"msg": "Idővonal: a prioritás jele a forgatási sávhoz csatolt vágási sávon is látszik"
},
{
"id": "bd64b60857",
"at": "2026-11-28T16:25:22+01:00",
"msg": "Idővonal: a prioritás „P” jele mindig látszik"
},
{
"id": "d877124a7d",
"at": "2026-11-28T16:24:19+01:00",
"msg": "Javítás: az idővonal prioritás-művelete az actions fájlba (betöltéskor hibát dobott)"
},
{
"id": "9449fbfb85",
"at": "2026-11-28T16:22:27+01:00",
"msg": "Idővonal: prioritás-jelvény a vágási sáv jobb szélén, onnan állítható is (a projekt le nem adott videóira)"
},
{
"id": "d18195752d",
"at": "2026-11-28T16:20:31+01:00",
"msg": "Idővonal: a vágási sávon a projekt legsürgősebb videójának prioritása"
},
{
"id": "ce77fc8861",
"at": "2026-11-28T16:17:52+01:00",
"msg": "Újdonságok: utómunka-prioritás, hozzászólás-formázás"
},
{
"id": "00e05bf29c",
"at": "2026-11-28T16:15:45+01:00",
"msg": "Utómunka-prioritás (1/2/3): jelvény a kártyán, állítás a kártyán és a videóablakban, rendezés prioritás szerint"
},
{
"id": "2245335c68",
"at": "2026-11-28T15:52:33+01:00",
"msg": "Videó-ablak: verziónevek az ügyfél szemszögéből (Belső / v1 / Revision), formázó sáv a jóváhagyó oldallal egyező megjelenéssel a szövegdoboz felett, Hozzászólások + verzióváltó a cím sorában, minden szélességen teljes kijelzős"
},
{
"id": "df2f181ed2",
"at": "2026-11-28T15:45:51+01:00",
"msg": "Videó: feltöltött, de el nem küldött fájlok visszahozása egy kattintással (lemaradt csatolmányok)"
},
{
"id": "bef5e6b499",
"at": "2026-11-28T15:33:22+01:00",
"msg": "Videó: feltöltés közben nem lehet jóváhagyni / módosítást kérni / küldeni; a csatolt fájlok a módosításkéréssel és a jóváhagyási megjegyzéssel is mennek"
},
{
"id": "2734d29047",
"at": "2026-11-28T15:30:41+01:00",
"msg": "Belső videó-hozzászólás: formázó sáv (félkövér, dőlt, aláhúzott, áthúzott, lista, számozott lista, betűszín) és Ctrl/⌘+B/I/U"
},
{
"id": "0032efe4df",
"at": "2026-11-28T15:28:18+01:00",
"msg": "Videó-hozzászólás: fájl behúzása az egész ablakba, képernyőkép beillesztése (Cmd+V) a mezőbe"
},
{
"id": "3f4bf7fa88",
"at": "2026-11-28T14:57:26+01:00",
"msg": "Jóváhagyó oldal telefonon: kompakt fejléc (kis logó, mellette cím és adatok, rövidebb linkmásolás)"
},
{
"id": "91552540a4",
"at": "2026-11-28T14:38:06+01:00",
"msg": "Módosításkérés: elküldés után a hozzászólás-mező nem töltődik vissza (nem látszik kétszer)"
}
];
const allowed = require('./_auth.js');
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store'); res.setHeader('Content-Type', 'application/json');
  if (!(await allowed(req, res))) return;
  res.end(JSON.stringify({ items: ITEMS }));
};
module.exports.items = ITEMS;   // a gyors út (api/_gasrt.js) innen olvassa
