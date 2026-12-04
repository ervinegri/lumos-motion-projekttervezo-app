// Változásnapló (csak az Apps Script kérheti le a saját Google-tokenjével; az app az ügyvezetőnek adja tovább).
// A GitHub Action generálja – ne szerkeszd kézzel. A lista nem nyilvános: érzékeny részletek is lehetnek benne.
const ITEMS = [
{
"id": "bb126e5cc5",
"at": "2026-12-04T11:10:30+01:00",
"msg": "Végleges jóváhagyás után a videó korábbi verziói törlődnek a pCloudról (kukába, visszaállítható) – háttérfeladatként"
},
{
"id": "023322b14c",
"at": "2026-12-04T11:08:19+01:00",
"msg": "Belső átnézésre küldés: elküldés után gyors frissítésnél sem ugrik vissza a videó (függő módosításként rávezetjük)"
},
{
"id": "d86531b177",
"at": "2026-12-04T11:05:05+01:00",
"msg": "Belső átnézésre küldés: az előző küldés megjegyzése nem töltődik vissza"
},
{
"id": "3b52da12f8",
"at": "2026-12-04T11:00:49+01:00",
"msg": "Belső átnézésre küldés: egyforma térköz a fejléc, a feltöltő kártya és a megjegyzés között"
},
{
"id": "45185e5983",
"at": "2026-12-04T10:58:43+01:00",
"msg": "pCloud-műveletek lépésenkénti időmérése (titok nélkül, a /api/dbstatus mutatja) – a lassú „Majdnem kész” okának megtalálásához"
},
{
"id": "43e28cd225",
"at": "2026-12-04T10:56:32+01:00",
"msg": "Videókártya: a kész, még el nem küldött feltöltés jelzése („Feltöltve – küldésre vár”)"
},
{
"id": "af52adf006",
"at": "2026-12-04T10:56:17+01:00",
"msg": "Videótábla: frissítés után is a Belső átnézésre küldés ablaka nyílik, ha van kész, még el nem küldött feltöltés"
},
{
"id": "4ea1c791bf",
"at": "2026-12-04T10:55:09+01:00",
"msg": "Belső átnézésre küldés: „Megjegyzés (nem kötelező)” a szövegdoboz helyőrzője, nem külön címke"
},
{
"id": "be2646fa3a",
"at": "2026-12-04T10:54:44+01:00",
"msg": "Feltöltő kártya: sötétebb másodlagos szöveg"
},
{
"id": "4226fa04e8",
"at": "2026-12-04T10:54:18+01:00",
"msg": "Feltöltő kártya: kész állapotban ugyanakkora, mint feltöltés közben"
},
{
"id": "dd18f840ef",
"at": "2026-12-04T10:53:51+01:00",
"msg": "Feltöltés vége: nyitott ablaknál nincs külön felugró üzenet (a zöld kártya mutatja)"
},
{
"id": "860cecf89e",
"at": "2026-12-04T10:53:32+01:00",
"msg": "Feltöltő kártya: nagyobb fájlnév"
},
{
"id": "e1d1636792",
"at": "2026-12-04T10:49:51+01:00",
"msg": "Feltöltő kártya: nagyobb apró betűk"
},
{
"id": "cb10da8cbe",
"at": "2026-12-04T10:45:31+01:00",
"msg": "Feltöltés indulása gyorsabb: a régi mappa költöztetése csak éjszaka fut; rövidebb feliratok (Előkészítés…, Az ablakot bezárhatod…)"
},
{
"id": "c7717facce",
"at": "2026-12-04T10:42:12+01:00",
"msg": "pCloud tárhely-ellenőrzés: hetente egyszer (éjszaka), a feltöltéseknél nem"
},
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
}
];
const allowed = require('./_auth.js');
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store'); res.setHeader('Content-Type', 'application/json');
  if (!(await allowed(req, res))) return;
  res.end(JSON.stringify({ items: ITEMS }));
};
module.exports.items = ITEMS;   // a gyors út (api/_gasrt.js) innen olvassa
