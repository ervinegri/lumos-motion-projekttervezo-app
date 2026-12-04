// Változásnapló (csak az Apps Script kérheti le a saját Google-tokenjével; az app az ügyvezetőnek adja tovább).
// A GitHub Action generálja – ne szerkeszd kézzel. A lista nem nyilvános: érzékeny részletek is lehetnek benne.
const ITEMS = [
{
"id": "0ea2eabbca",
"at": "2026-12-04T10:33:44+01:00",
"msg": "Feltöltés lezárása gyorsabb: a fájlt azonosító alapján egy lekérdezéssel találja meg, a célmappát nem ellenőrzi újra, a tárhely-ellenőrzés félóránként egyszer"
},
{
"id": "a2d8f43745",
"at": "2026-12-04T10:32:16+01:00",
"msg": "Belső átnézésre küldés: az előző verzió linkje nem látszik"
},
{
"id": "6ecdb1dc84",
"at": "2026-12-04T10:31:23+01:00",
"msg": "Videókártya: a cím az olló vonalában kezdődik; a megadatlan prioritás jele a jobb felső sarokba került"
},
{
"id": "c606194085",
"at": "2026-12-04T10:30:58+01:00",
"msg": "Videótábla: feltöltés alatt a kártyára kattintva a Belső átnézésre küldés ablaka nyílik (a feltöltés állapotával)"
},
{
"id": "d59dbd2e9a",
"at": "2026-12-04T10:29:33+01:00",
"msg": "Feltöltés lezárása: kapcsolati hibánál újrapróbál és nem törli a feltöltött fájlt; Belső átnézésre küldés: egységes, szűkebb sorköz"
},
{
"id": "e413d80eae",
"at": "2026-12-04T10:27:31+01:00",
"msg": "Belső átnézésre küldés: elöl a kártya neve, utána a projekt"
},
{
"id": "db50ff8924",
"at": "2026-12-04T10:23:13+01:00",
"msg": "Telefonos értesítés: egyedi címke (iPhone nem cseréli le némán az azonos videóról jövőt); a push eredménye naplózva"
},
{
"id": "8c0d62aa7f",
"at": "2026-12-04T10:21:00+01:00",
"msg": "Feltöltött fájl törlése: mappák létrehozása nélkül ellenőriz, már törölt fájlnál kész, 45 mp után hibaüzenet (nem forog végtelenül); „Feltöltve a rendszerbe.” nagyobb betűvel"
},
{
"id": "7c32fe735c",
"at": "2026-12-04T10:19:43+01:00",
"msg": "Belső átnézésre küldés: a kártya neve is fekete, a projektnévvel egyező"
},
{
"id": "af40d02b9a",
"at": "2026-12-04T10:17:07+01:00",
"msg": "Belső átnézésre küldés: projekt és kártya neve egy sorban"
},
{
"id": "93c0c9d0f9",
"at": "2026-12-04T10:16:23+01:00",
"msg": "Belső átnézésre küldés: a projekt alatt a videókártya neve is"
},
{
"id": "0a83354080",
"at": "2026-12-04T09:59:47+01:00",
"msg": "Fizetések: a lezajlott projekt utólagos meghívás-javítása nem teszi pendingessé a régi, meghívás nélküli díjakat (visszaállítva); gépen a tábla az oldallal együtt görög"
},
{
"id": "969786bcf4",
"at": "2026-12-04T09:57:41+01:00",
"msg": "Utómunka-felelős kérdés: a Mentés gomb az előre bejelölt javaslattal is kattintható"
},
{
"id": "883676cc8f",
"at": "2026-12-04T09:15:56+01:00",
"msg": "Lezajlott helyszíni munka: a függő meghívások azonnal (megjelenítéskor) és éjszaka is elfogadottá válnak – mentés nélkül sem kell meghívni"
},
{
"id": "08e9ab53b4",
"at": "2026-12-04T09:10:40+01:00",
"msg": "Lezajlott helyszíni munka utólagos javítása: új szerepkör / új szakember nem kap meghívót, magától elfogadottnak számít"
},
{
"id": "102aade23a",
"at": "2026-12-04T08:05:33+01:00",
"msg": "Lépés áthúzása: a Helyszíni munka → Utómunka mindig rákérdez a nyersanyagra, ha még nincs fent; ha semmi nem történik, az app megmondja"
},
{
"id": "51d1169f74",
"at": "2026-12-03T15:59:39+01:00",
"msg": "Videótábla érintős húzás: iPhone-on újra húzható (nem állítjuk át a tábla overflow-ját, ami megszakította az érintést); a tábla mozgását visszatartjuk, a lapozás saját animációval"
},
{
"id": "6a18be0673",
"at": "2026-12-03T15:49:34+01:00",
"msg": "Belső átnézésre küldés: nagyobb projektnév, alatta „Belső ellenőrzés: név”, a videó neve nélkül, levegősebb sorok"
},
{
"id": "0e6603a3b8",
"at": "2026-12-03T15:46:37+01:00",
"msg": "Feltöltés: a felületen nem szerepel a pCloud – „Feltöltve a rendszerbe”, a vágók hibaüzeneteiben „tárhely”"
},
{
"id": "946fe481ec",
"at": "2026-12-03T15:45:17+01:00",
"msg": "Videó ablak (még nincs videó): „Kérdések vagy megjegyzések” cím rövid magyarázattal, a szerkesztő és a csatolás egy kártyában"
},
{
"id": "6cee96d6f2",
"at": "2026-12-03T15:44:09+01:00",
"msg": "Videótábla érintős húzás: felemelés után a tábla nem görög az ujjal, csak a szélen tartva lapoz"
},
{
"id": "6a9696e5a6",
"at": "2026-12-03T15:41:27+01:00",
"msg": "Levélfejléc: a Címzett mező pontosan a Tárgy mezővel egyező széles (iPhone); sötét előnézetben a logó fekete doboz nélkül"
},
{
"id": "4a7419a6b0",
"at": "2026-12-03T15:39:22+01:00",
"msg": "Sötét mód: a levél-előnézetek (iframe) az egész appban sötétek; levélfejléc címzett mezője nem lóg ki; QR-kártya: újabb 10%-kal kisebb hely a cím alatt"
},
{
"id": "e9d6685e27",
"at": "2026-12-03T15:37:18+01:00",
"msg": "QR-kártya: 10%-kal kisebb hely a cím alatt"
},
{
"id": "0542e99300",
"at": "2026-12-03T15:36:23+01:00",
"msg": "QR-kártya: kétszer akkora hely a cím alatt"
},
{
"id": "fb7301109f",
"at": "2026-12-03T15:35:07+01:00",
"msg": "QR-kártya: cím „Értékelj minket a Google-ön!”, az „Elégedett voltál velünk?” törölve"
},
{
"id": "2f5ceb16a3",
"at": "2026-12-03T15:25:25+01:00",
"msg": "QR-kártya sötét módban: tömör aranysárga csillagok (nincs szürkés tető)"
},
{
"id": "5e942cfc4b",
"at": "2026-12-03T15:24:21+01:00",
"msg": "QR-kártya sötét módban: a csillagok teteje is élénksárga (nem halvány, árnyékos)"
}
];
const allowed = require('./_auth.js');
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store'); res.setHeader('Content-Type', 'application/json');
  if (!(await allowed(req, res))) return;
  res.end(JSON.stringify({ items: ITEMS }));
};
module.exports.items = ITEMS;   // a gyors út (api/_gasrt.js) innen olvassa
