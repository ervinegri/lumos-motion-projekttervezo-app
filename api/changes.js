// Változásnapló (csak az Apps Script kérheti le a saját Google-tokenjével; az app az ügyvezetőnek adja tovább).
// A GitHub Action generálja – ne szerkeszd kézzel. A lista nem nyilvános: érzékeny részletek is lehetnek benne.
const ITEMS = [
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
},
{
"id": "81e5070b6e",
"at": "2026-12-01T09:31:07+02:00",
"msg": "Naptár: a Foglalt napok gomb felirata nyitva sem változik (nem csúsznak el a gombok)"
},
{
"id": "3f743dc5f5",
"at": "2026-12-01T09:30:35+02:00",
"msg": "Havi nézet: foglalt napon a cella halvány piros, a projektek piros kerettel"
},
{
"id": "ac508cce5a",
"at": "2026-12-01T09:30:24+02:00",
"msg": "Idővonal: a foglalt napon az egész oszlop piros csíkos (a projektsávok fölött is)"
},
{
"id": "3a8e524ebc",
"at": "2026-12-01T09:27:36+02:00",
"msg": "Foglalt napok: helyszíni beosztás napjára nem jelölhető foglaltság (felületen és a háttérben is)"
},
{
"id": "02a910aea4",
"at": "2026-12-01T09:25:19+02:00",
"msg": "Naptár: a foglalt napok az Utómunka szűrőnél is látszanak (eddig ott a lakat nyitva sem jelezte a kijelölést)"
},
{
"id": "757b848f0c",
"at": "2026-12-01T09:21:32+02:00",
"msg": "Foglalt napok (lakat): a hozzáadott / törölt napok egy hívásban, a szerver a saját soraiból számol – a törlés nem jön vissza; mentés jelzése, frissítés előtt figyelmeztetés"
},
{
"id": "f0cf62064d",
"at": "2026-12-01T08:15:17+01:00",
"msg": "Foglalt-sáv: nincs helyi menü és nem szürkül kattintásra; lakat nyitva hosszú nyomással csoportos kijelölés érintésen"
},
{
"id": "d00e6764c7",
"at": "2026-12-01T08:12:11+01:00",
"msg": "Naptár: a foglalt-sávra kattintva nem nyílik ablak"
},
{
"id": "7bbc898d9f",
"at": "2026-12-01T08:11:06+01:00",
"msg": "Foglalt napok: a súgó a 🔓 gombra utal (a 🚫 jel már nem az)"
},
{
"id": "677ee52f24",
"at": "2026-12-01T08:09:21+01:00",
"msg": "Naptár eszköztár: fix szélességű hónap-gombok – nézetváltáskor és hónapváltáskor semmi nem mozdul"
},
{
"id": "cf706b8681",
"at": "2026-12-01T08:07:34+01:00",
"msg": "Foglalt: több napos bejegyzés törlésekor egyértelmű a megerősítés (az egész bejegyzés törlődik; egy nap kivétele a Napok mezőben)"
}
];
const allowed = require('./_auth.js');
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store'); res.setHeader('Content-Type', 'application/json');
  if (!(await allowed(req, res))) return;
  res.end(JSON.stringify({ items: ITEMS }));
};
module.exports.items = ITEMS;   // a gyors út (api/_gasrt.js) innen olvassa
