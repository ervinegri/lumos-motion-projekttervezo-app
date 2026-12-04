// Változásnapló (csak az Apps Script kérheti le a saját Google-tokenjével; az app az ügyvezetőnek adja tovább).
// A GitHub Action generálja – ne szerkeszd kézzel. A lista nem nyilvános: érzékeny részletek is lehetnek benne.
const ITEMS = [
{
"id": "d7ee01911f",
"at": "2026-12-04T10:41:54+01:00",
"msg": "Ügyfél jóváhagyó oldal: a videó címe, a projekt és a link másolása egy sorban (gépen)"
},
{
"id": "b843ba63bb",
"at": "2026-12-04T10:41:33+01:00",
"msg": "Küldés az ügyfélnek: a videó linkje mező nem látszik (a feltöltésből megvan); csak hiányzó linknél kell megadni"
},
{
"id": "fef2939a37",
"at": "2026-12-04T10:40:39+01:00",
"msg": "Feltöltött fájl törlése: azonnal eltűnik, a törlés a háttérben fut (hibánál visszajön és szól)"
},
{
"id": "8cf504caa6",
"at": "2026-12-04T10:38:14+01:00",
"msg": "Videó ablak: a „Link cseréje” megszűnt; feltöltött fájl törlése: ha már nincs meg, egyszerűen kész (nem hiba)"
},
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
}
];
const allowed = require('./_auth.js');
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store'); res.setHeader('Content-Type', 'application/json');
  if (!(await allowed(req, res))) return;
  res.end(JSON.stringify({ items: ITEMS }));
};
module.exports.items = ITEMS;   // a gyors út (api/_gasrt.js) innen olvassa
