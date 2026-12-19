// Változásnapló (csak az Apps Script kérheti le a saját Google-tokenjével; az app az ügyvezetőnek adja tovább).
// A GitHub Action generálja – ne szerkeszd kézzel. A lista nem nyilvános: érzékeny részletek is lehetnek benne.
const ITEMS = [
{
"id": "2901b093ce",
"at": "2026-12-19T08:19:10Z",
"msg": "pCloud: rendrakás 2. menet – a kategóriamappákon belüli régi videónkénti almappák (short1, short2 …) összefésülése (Vegan Summit)"
},
{
"id": "11d7dbe4ce",
"at": "2026-12-19T08:18:45Z",
"msg": "Új verzió sáv: a hover-buborék megszűnt, az újdonságok csak a „Mi változott?” listában látszanak"
},
{
"id": "d383fc9ad0",
"at": "2026-12-19T08:17:02Z",
"msg": "Videóablak: a hozzászólás-oszlop alja (Hozzászólás küldése) egy szintben a videó aljával"
},
{
"id": "6ec04ef48b",
"at": "2026-12-19T08:14:57Z",
"msg": "pCloud: célzott Synlab-összevonás (14. kör) – 1107_synlab + 1107_synlab_vegan_summit_2026 egy mappába"
},
{
"id": "efc7c0ff37",
"at": "2026-12-19T08:08:08Z",
"msg": "pCloud: egyszeri általános rendrakás a 2026-os projektmappákban (Ervin jóváhagyása: 1., 2., 4. pont) + a törölt projektek üres mappái"
},
{
"id": "f30d6ffe5b",
"at": "2026-12-19T08:04:48Z",
"msg": "pCloud: friss mappafa-kivonat a rendrakás előtt (megosztott mappák jelölésével)"
},
{
"id": "cb7e562d30",
"at": "2026-12-19T07:57:29Z",
"msg": "pCloud: 13. egyszeri kör – az elmúlt hónapok átadott projektjei is (Synlab)"
},
{
"id": "3f41671576",
"at": "2026-12-19T07:53:08Z",
"msg": "pCloud: egy napon több hasonló nevű projekt esetén is összefésül (Synlab), a megtartott mappa megkapja a felszabadult szabályos nevet; 12. kör"
},
{
"id": "8e2ef1ef23",
"at": "2026-12-19T07:51:32Z",
"msg": "pCloud: tömör mappafa-kivonat (csak mappák, 4 szintig) a rendrakási javaslathoz"
},
{
"id": "0751f154f5",
"at": "2026-12-19T07:49:26Z",
"msg": "pCloud: a rendrakás csak egyszeri (nincs éjszakai / átnevezéskori futás) – Ervin kérése"
},
{
"id": "6598ffe2e1",
"at": "2026-12-19T07:45:47Z",
"msg": "pCloud: a futó projektek mappái azonnal rendeződnek (11. kör), nem a sor végén"
},
{
"id": "7dc0906b48",
"at": "2026-12-19T07:45:07Z",
"msg": "pCloud: egyszeri, csak olvasó mappafa-kivonat a Drive-ra (rendrakási javaslathoz)"
},
{
"id": "edc5fb417f",
"at": "2026-12-19T07:42:49Z",
"msg": "Videók kiküldése: egyik címzett sincs előre bepipálva"
},
{
"id": "11acad2ebd",
"at": "2026-12-19T07:40:00Z",
"msg": "pCloud: a kézi projektmappák összefésülése folyamatosan (átnevezéskor és éjjelente), a megosztott mappa marad"
},
{
"id": "fcb9831b7f",
"at": "2026-12-19T07:39:40Z",
"msg": "Kiküldés: a ⚙️ Címzett összes címe kiválasztható (és be van pipálva)"
},
{
"id": "ef0fcb3ac0",
"at": "2026-12-19T07:37:37Z",
"msg": "Ügyfélportál: a javítás alatti videók lejátszója előre tölt, újranyitáskor nem tölt újra"
},
{
"id": "625065b433",
"at": "2026-12-19T07:34:21Z",
"msg": "Fizetések: a táblázat gépen középre kerül"
},
{
"id": "1ea422f058",
"at": "2026-12-19T07:33:03Z",
"msg": "Bérkalkulátor: a százalékmező a szám hosszához igazodik, nem vágja le"
},
{
"id": "bafd016016",
"at": "2026-12-18T22:16:06Z",
"msg": "Ügyfél-emlékeztető: felár mondat a javítási határidő után (HU + EN)"
},
{
"id": "7ed86a17d0",
"at": "2026-12-18T22:11:52Z",
"msg": "Kiküldött levél visszanézése: a helyes projekt videóját kérdezi (a videó-azonosító projektenként ismétlődik)"
},
{
"id": "09885db434",
"at": "2026-12-18T22:07:32Z",
"msg": "Új verzió sáv: a „Mi változott?” lista előtöltődik, kattintásra azonnal látszik"
},
{
"id": "ac531b21a3",
"at": "2026-12-18T22:03:45Z",
"msg": "Jóváhagyási emlékeztető: a kiküldött levél visszanézhető a bejegyzés alatt; a visszanézésben nincs aláírás"
},
{
"id": "99d3d1ce2e",
"at": "2026-12-18T21:54:19Z",
"msg": "Stábkártya: a fogaskerék a név sorának közepén"
},
{
"id": "b85546b037",
"at": "2026-12-18T21:40:41Z",
"msg": "Termelési vezető: a Díjak összesen és a keret dobozai gépelés közben is helyesen frissülnek"
},
{
"id": "a8aa008352",
"at": "2026-12-18T20:55:42Z",
"msg": "Videóablak: a Hozzászólás küldése gomb a szövegdoboz alá, jobbra kerül"
},
{
"id": "89fa58f411",
"at": "2026-12-18T20:54:31Z",
"msg": "Javításszám: csak az ügyfélnek elküldött változatok visszadobása számít"
}
];
const allowed = require('./_auth.js');
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store'); res.setHeader('Content-Type', 'application/json');
  if (!(await allowed(req, res))) return;
  res.end(JSON.stringify({ items: ITEMS }));
};
module.exports.items = ITEMS;   // a gyors út (api/_gasrt.js) innen olvassa
