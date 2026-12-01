// Változásnapló (csak az Apps Script kérheti le a saját Google-tokenjével; az app az ügyvezetőnek adja tovább).
// A GitHub Action generálja – ne szerkeszd kézzel. A lista nem nyilvános: érzékeny részletek is lehetnek benne.
const ITEMS = [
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
"id": "3e2459d5d8",
"at": "2026-12-01T08:28:33Z",
"msg": "Barátságosabb szavak: Átnézésre küldés, Ki nézze át?, Küldés átnézésre; e-mail: „átnézésre küldte”, tárgy „Átnézésre vár”"
},
{
"id": "199be18b62",
"at": "2026-12-01T08:27:34Z",
"msg": "Belső ellenőrzésre küldés: X / Vissza / Esc után vissza a videóhoz, a videótábla a háttérben marad; küldés után a táblára"
},
{
"id": "ae557155e1",
"at": "2026-12-01T08:27:34Z",
"msg": "Belső ellenőrzésre küldés: formázó eszköztár a megjegyzésben"
},
{
"id": "215c2a37dd",
"at": "2026-12-01T08:26:09Z",
"msg": "Videóablak link nélkül: tömörebb, nincs üres hely a fejléc és a szövegmező között"
},
{
"id": "930e7802a1",
"at": "2026-12-01T08:25:13Z",
"msg": "Fájlcsatolás: a ✕ egy kattintásra megszakít (a sor helyben frissül, a feltöltés azonnal leáll)"
},
{
"id": "dce23908b8",
"at": "2026-12-01T08:24:04Z",
"msg": "Videóablak: a Bezárás gomb a bal szélen"
},
{
"id": "379350410c",
"at": "2026-12-01T08:23:24Z",
"msg": "Fájl csatolása gomb: asztali gépen „vagy húzd ide a fájlt”"
},
{
"id": "9009f046a9",
"at": "2026-12-01T08:22:51Z",
"msg": "Belső ellenőrzésre küldés: egy videó, egy link (a több videós lista kivéve)"
},
{
"id": "23ba2032ad",
"at": "2026-12-01T08:21:00Z",
"msg": "Videóablak link nélkül: nincs „még nincs link” szöveg, nagyobb hozzászólás-mező formázó eszköztárral"
},
{
"id": "ced74d2b54",
"at": "2026-12-01T08:19:03Z",
"msg": "Ellenőrzésre küldés: alapból senki, kiemelt jelzés ha nincs ellenőrző, több videó egyszerre (videónként link); Utómunkára vár kártyán csak a felugró jelzés"
},
{
"id": "bd024e9d9c",
"at": "2026-12-01T08:17:14Z",
"msg": "Utómunkára vár kártya a vágónál: ablak helyett hint a kártyán, amíg át nem húzza"
},
{
"id": "90c8b9e598",
"at": "2026-12-01T08:16:08Z",
"msg": "Videóablak fejléce egy sorban (név · állapot · projekt), Link beillesztése gomb nélkül – a link az ellenőrzésre küldéskor kerül be"
},
{
"id": "b079579afb",
"at": "2026-12-01T08:15:11Z",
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
