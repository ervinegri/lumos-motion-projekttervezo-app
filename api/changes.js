// Változásnapló (csak az Apps Script kérheti le a saját Google-tokenjével; az app az ügyvezetőnek adja tovább).
// A GitHub Action generálja – ne szerkeszd kézzel. A lista nem nyilvános: érzékeny részletek is lehetnek benne.
const ITEMS = [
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
},
{
"id": "5ac5090b78",
"at": "2026-12-01T11:20:30Z",
"msg": "Instrukciók: a videóablakéval azonos formázott szerkesztő; csukáskor nem ugrik el az oldal"
},
{
"id": "0090ac121c",
"at": "2026-12-01T11:14:37Z",
"msg": "Visszajelzés a forgatásról: a vágó operatőrönként választhatja ki, ki kapjon e-mailt (becenév, cím nélkül)"
},
{
"id": "2afec94960",
"at": "2026-12-01T11:09:09Z",
"msg": "Lefagyás javítása: nézetváltás után a kérések nem várnak végtelenül (a lap nem fagy le, újra lehet kattintani)"
},
{
"id": "dcd890b55a",
"at": "2026-12-01T11:04:34Z",
"msg": "Instrukciók: nézetváltáskor újratöltés (a szakember-nézet nem a korábbi nézet adatait mutatja); a vágó szakember-nézetben is látja a Visszajelzés a forgatásról dobozt"
},
{
"id": "63e595019b",
"at": "2026-12-01T10:33:15Z",
"msg": "Instrukciók: formázó eszköztár (félkövér, dőlt, aláhúzott, listák, link), bekezdés-térköz; az e-mailben is formázva"
},
{
"id": "7819e049bd",
"at": "2026-12-01T10:15:29Z",
"msg": "Visszajelzés a forgatásról: a vágó üzenhet a projekt operatőreinek (fájlcsatolással, e-maillel); az operatőr hozzászólhat, „Megértettem / javítva”; csak a projekt operatőrei és a vezetők látják"
},
{
"id": "07df9bd7d8",
"at": "2026-12-01T09:21:33Z",
"msg": "Instrukciók: látható küldés-visszajelzés (Küldés… → ✓ Elküldve, kiemelt bejegyzés, kinek ment e-mail); hibánál a szöveg megmarad"
},
{
"id": "7ad0e4e1f8",
"at": "2026-12-01T08:55:13Z",
"msg": "Instrukciók: dokumentumok csatolása (gomb vagy behúzás), megjelenítés a bejegyzésnél, linkek az e-mailben; csak a projekt adott csapata kap hozzáférést"
},
{
"id": "b79826cb24",
"at": "2026-12-01T08:51:05Z",
"msg": "Közvetlen pCloud-feltöltés a videóablakból: a vágó behúzza a videót, az app feltölti a céges pCloudra, elnevezi és beírja a linket (#7)"
},
{
"id": "001eab05c1",
"at": "2026-12-01T08:28:51Z",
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
