// Változásnapló (csak az Apps Script kérheti le a saját Google-tokenjével; az app az ügyvezetőnek adja tovább).
// A GitHub Action generálja – ne szerkeszd kézzel. A lista nem nyilvános: érzékeny részletek is lehetnek benne.
const ITEMS = [
{
"id": "fdbfce65af",
"at": "2026-12-01T19:44:30Z",
"msg": "Előfoglalt projekt: „Előfoglalva” jelzés a stábkártyán, szerződéskor automatikus meghívó"
},
{
"id": "f3f968e514",
"at": "2026-12-01T19:44:18Z",
"msg": "Harang: a bekapcsolt értesítések sávja (Kikapcsolás) eltávolítva"
},
{
"id": "d1b314c9fb",
"at": "2026-12-01T19:43:40Z",
"msg": "Instrukciók: a hozzászólás mezője vékony, egysoros (gépeléskor nő)"
},
{
"id": "211b37dbcb",
"at": "2026-12-01T19:41:05Z",
"msg": "Vágói visszajelzés a forgatásról: csak a nyersanyag feltöltése után írható (addig szürke, zárolt sáv)"
},
{
"id": "35bb6ccb05",
"at": "2026-12-01T19:38:10Z",
"msg": "Videótábla: a sáv felirata „Vágói visszajelzés a forgatásról”, a „＋ Üzenet az operatőrnek” nélkül"
},
{
"id": "e500ec97d2",
"at": "2026-12-01T19:36:14Z",
"msg": "Videótábla: az Utómunka-instrukciók és a Visszajelzés a forgatásról egymás mellett (telefonon egymás alatt)"
},
{
"id": "d8b5d3a596",
"at": "2026-12-01T19:35:08Z",
"msg": "Jóváhagyás nélküli átadás: a jelzés kiírja, melyik jóváhagyás marad el"
},
{
"id": "1a015ee357",
"at": "2026-12-01T19:34:06Z",
"msg": "Címzett-ablak: a videótábla alatta marad, bezárás után vissza rá"
},
{
"id": "41577f389c",
"at": "2026-12-01T19:32:25Z",
"msg": "Jóváhagyás nélküli átadás: valódi pipák a ⚙️ menüben, külön sor helyett kis jelzés a címsorban"
},
{
"id": "514ea64220",
"at": "2026-12-01T19:24:37Z",
"msg": "Jóváhagyás nélküli átadás: a kapcsolók egy ⚙️ menüben (mint a szakember-kártyákon), bekapcsolva csak az állapot látszik"
},
{
"id": "4b8d2e98ca",
"at": "2026-12-01T19:12:57Z",
"msg": "Jóváhagyás nélküli átadás: a kihagyott jóváhagyás oszlopa eltűnik a tábláról, a címzett kérdés nélkül a kapcsolattartó"
},
{
"id": "f3a5f2445e",
"at": "2026-12-01T19:08:50Z",
"msg": "Jóváhagyás nélküli átadás: a címzett-ablak gombja alapból kipipált címzettnél is kattintható"
},
{
"id": "d93e554b08",
"at": "2026-12-01T19:03:40Z",
"msg": "Videótábla: az Utómunka-instrukciók teljes szélességű sávként a címsor alatt, mint a Visszajelzés a forgatásról"
},
{
"id": "34318a3889",
"at": "2026-12-01T19:03:29Z",
"msg": "Jóváhagyás nélküli átadás: projektenként belső és/vagy ügyfél-jóváhagyás nélkül, a kész videó automatikusan az ügyfélhez (kiküldés előtt megerősítés)"
},
{
"id": "0960eaeeb2",
"at": "2026-12-01T18:05:01Z",
"msg": "Szerződve szakasz a lehetőség ablakában és az előfoglalás sávján"
},
{
"id": "888d339608",
"at": "2026-12-01T15:20:22Z",
"msg": "Levélből nyitott videó: a friss adat megérkezésekor a videóablak újrarajzolódik (állapot, link, utómunkás megjegyzése)"
},
{
"id": "db8a6c71a2",
"at": "2026-12-01T15:13:52Z",
"msg": "Értékelési QR-kártya: fekvő tájolásban a szöveg balra, a QR-kód jobbra – görgetés nélkül, teljes egészében látszik"
},
{
"id": "0661034fab",
"at": "2026-12-01T13:42:35Z",
"msg": "Értékelési QR-kártya: a háttér teljesen elhomályosítva (erősebb elmosás és sötétítés, a telefon felső sávja is sötét)"
},
{
"id": "cd7c49c74e",
"at": "2026-12-01T12:47:05Z",
"msg": "Értékelési QR-kártya: mind az öt csillag mindig látszik, egyszerre pulzálnak és csillannak fel"
},
{
"id": "bef068f383",
"at": "2026-12-01T11:59:29Z",
"msg": "Értékelési QR-kártya: animáció – felpattanó kártya, egymás után felragyogó csillagok, fényfutás a kereten, csillagszórás; a QR mozdulatlan, csökkentett mozgásnál kikapcsol"
},
{
"id": "b120bf396b",
"at": "2026-12-01T11:49:25Z",
"msg": "Ügyfél adatai: zárolva nyílik (🔒 Szerkesztés gombbal oldható fel), zárolva a Törlés és a Mentés rejtve, a másolás ikonok működnek; visszatöltött félbehagyott szerkesztésnél nyitva marad"
},
{
"id": "b1bdf76764",
"at": "2026-12-01T11:47:53Z",
"msg": "Értékelési QR-kártya: a képernyő felső részén jelenik meg"
},
{
"id": "a795d4fde5",
"at": "2026-12-01T11:46:24Z",
"msg": "Értékelési QR-kártya: rövidebb alcím (Értékelj minket a Google-ön!)"
},
{
"id": "0d0c526eda",
"at": "2026-12-01T11:46:00Z",
"msg": "Értékelési QR-kártya: a beolvasási instrukció kikerült"
},
{
"id": "2a67efcf66",
"at": "2026-12-01T11:44:37Z",
"msg": "Értékelési QR-kártya: zöld keret és háttér, sárga csillagok (piros/pink nélkül)"
},
{
"id": "4b5eee0329",
"at": "2026-12-01T11:41:49Z",
"msg": "Értékelési QR-kártya: tegező szöveg, színes (sárga–narancs–pink keret, színátmenetes csillagok, kiemelt QR-keret), gombok nélkül – bezárás a kártyán kívülre koppintva vagy Esc-cel"
},
{
"id": "ce2e0659fd",
"at": "2026-12-01T11:39:57Z",
"msg": "Értesítések: a Próba gomb kikerült (a csengő panelről és a beállításokból)"
},
{
"id": "1448664eb9",
"at": "2026-12-01T11:29:57Z",
"msg": "Menüpontok: a kattintás nem vész el a háttérbeli újrarajzolás miatt (a felső menü csak változáskor rajzolódik újra, lenyomás közben a rajzolás vár)"
},
{
"id": "9eb75b3373",
"at": "2026-12-01T11:24:01Z",
"msg": "Stáb-instrukciók: a projekt vágója is látja, hozzászólhat, e-mailt kaphat; a csatolmányokhoz utólag is megkapja a Drive-jogot"
}
];
const allowed = require('./_auth.js');
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store'); res.setHeader('Content-Type', 'application/json');
  if (!(await allowed(req, res))) return;
  res.end(JSON.stringify({ items: ITEMS }));
};
module.exports.items = ITEMS;   // a gyors út (api/_gasrt.js) innen olvassa
