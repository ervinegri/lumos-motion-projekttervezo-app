// Változásnapló (csak az Apps Script kérheti le a saját Google-tokenjével; az app az ügyvezetőnek adja tovább).
// A GitHub Action generálja – ne szerkeszd kézzel. A lista nem nyilvános: érzékeny részletek is lehetnek benne.
const ITEMS = [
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
"id": "cf8d7f10c7",
"at": "2026-12-01T08:14:59Z",
"msg": "Belső ellenőrzésre küldés: alapból Dávid, becenevek, Mégse helyett Vissza"
},
{
"id": "ca0ea3f1be",
"at": "2026-12-01T08:12:26Z",
"msg": "Videóablak: gombok egy sorban, szerepfüggő helyőrző, gyorsabb fájlcsatolás, behúzáskor csak a csatolás gomb jelez"
},
{
"id": "26a913a620",
"at": "2026-12-01T08:05:23Z",
"msg": "Foglalt napok: nyitott lakatnál a húzás (idővonal lapozása) nem jelöl ki napot, csak a helyben maradó kattintás"
},
{
"id": "48d9828c24",
"at": "2026-12-01T08:03:48Z",
"msg": "Idővonal: a foglalt napok oszlopa egyetlen folytonos satírozott réteg (cellánként / sávonként újrainduló minták helyett)"
},
{
"id": "f015e478e2",
"at": "2026-12-01T08:00:43Z",
"msg": "Foglalt napok: a lakattal kijelölt napok nem vesznek el; idővonalon a foglalt nap egész oszlopa satírozva"
},
{
"id": "f698631544",
"at": "2026-12-01T07:51:34Z",
"msg": "finance.test.cjs újra teljes értékű; backend-status.json 185 verzió fölött minden telepítésnél frissül"
},
{
"id": "59f3257c97",
"at": "2026-12-01T09:49:42+02:00",
"msg": "Idővonal: a foglalt nap nem jelenik meg külön sorként (csak a sávok áthúzása és a piros napszám)"
},
{
"id": "5eb3ad7b4a",
"at": "2026-12-01T09:47:15+02:00",
"msg": "Foglalt napok: az idővonalon az oszlop bárhol kattintható (a sorok alatti üres részen is)"
},
{
"id": "35bc28cdfe",
"at": "2026-12-01T09:42:38+02:00",
"msg": "Foglalt napok: egyből az Apps Scripthez (naptár), régi / alvó lapról késve érkező módosítás elutasítva, nincs újrajátszás, önellenőrzés a mentés után; teszt a napok hozzáadására / törlésére"
},
{
"id": "db49cdcca5",
"at": "2026-12-01T09:35:42+02:00",
"msg": "Foglalt napok: nyitott lakatnál az idővonalon is koppintással jelölhetők (oszlop / napfejléc)"
},
{
"id": "ed2d55e880",
"at": "2026-12-01T09:35:07+02:00",
"msg": "Egységes: a megerősített módosítás még 25 mp-ig rávezetődik a beérkező adatokra (a mentés előtt indult frissítés nem ugrasztja vissza); foglalt napok a függő-módosítás rendszerben"
},
{
"id": "380352adb1",
"at": "2026-12-01T09:32:55+02:00",
"msg": "Foglalt nap: az idővonalon csak a projektsávok vannak átlósan pirossal áthúzva (az oszlop-sáv helyett); a havi nézetben nincs dupla jelzés"
}
];
const allowed = require('./_auth.js');
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store'); res.setHeader('Content-Type', 'application/json');
  if (!(await allowed(req, res))) return;
  res.end(JSON.stringify({ items: ITEMS }));
};
module.exports.items = ITEMS;   // a gyors út (api/_gasrt.js) innen olvassa
