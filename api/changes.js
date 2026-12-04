// Változásnapló (csak az Apps Script kérheti le a saját Google-tokenjével; az app az ügyvezetőnek adja tovább).
// A GitHub Action generálja – ne szerkeszd kézzel. A lista nem nyilvános: érzékeny részletek is lehetnek benne.
const ITEMS = [
{
"id": "e34f84dab9",
"at": "2026-12-04T15:08:15+01:00",
"msg": "Megosztás megszüntetése: azonnal bezár, a pCloud-törlés a háttérben (hibánál jelzés)"
},
{
"id": "389759de7d",
"at": "2026-12-04T15:07:28+01:00",
"msg": "Zárolt jelszó: sárga (krém) háttér, nincs kék fókuszkeret, nem kap fókuszt"
},
{
"id": "bcf55ad880",
"at": "2026-12-04T15:06:44+01:00",
"msg": "Megosztás megszüntetése: a megerősítés a beállítások fölött nyílik, Mégse oda vezet vissza"
},
{
"id": "db452d40ea",
"at": "2026-12-04T15:06:01+01:00",
"msg": "Projekt-mappa: a meglévő jelszó zárolt, csak a lakattal feloldva módosítható"
},
{
"id": "f8c9409999",
"at": "2026-12-04T15:04:22+01:00",
"msg": "Projekt-mappa: a lejárat mezője a „Nincs lejárat” pipánál tényleg eltűnik"
},
{
"id": "2923c10e39",
"at": "2026-12-04T15:04:02+01:00",
"msg": "Projekt-mappa: a jelszó egy mezőben (a mostani jelszó benne, átírható, másolható, generálható)"
},
{
"id": "eb0303b0f1",
"at": "2026-12-04T15:03:34+01:00",
"msg": "Zárolt stáb: a kukák és az eszköz-hozzárendelés nem látszik"
},
{
"id": "cc409d1814",
"at": "2026-12-04T15:02:28+01:00",
"msg": "Projekt-mappa: „Nincs jelszó” pipa, a jelszómező csak kikapcsolva jelenik meg"
},
{
"id": "b5185aaa17",
"at": "2026-12-04T15:01:45+01:00",
"msg": "Projekt-mappa: Megnyitás a megosztó linkkel (bejelentkezés nélkül), feltűnő jelszó-doboz, rejtett lejárat-mező tényleg eltűnik"
},
{
"id": "43d9a8dfa9",
"at": "2026-12-04T14:59:35+01:00",
"msg": "Utómunka: ⚙️ a lakatok vonalában; lezajlott helyszíni munka után, ha egy tétel már munkában / ellenőrzésen van, a projekt magától Utómunkába lép (azonnal + éjszakai pótlás)"
},
{
"id": "bca59b5b07",
"at": "2026-12-04T14:56:36+01:00",
"msg": "Projekt-mappa: a megadott / generált jelszó megmarad és látszik (másolható), a levélbe is bekerül; újrarajzoláskor nem vész el a beírt jelszó"
},
{
"id": "3e780fca82",
"at": "2026-12-04T14:53:44+01:00",
"msg": "Projekt-mappa beállításai: „Nincs lejárat” és „Korlátlan letöltés” kapcsoló, a mező csak kikapcsolva jelenik meg"
},
{
"id": "06b49c59ed",
"at": "2026-12-04T14:52:38+01:00",
"msg": "Utómunka szakasz: a fogaskerék a sor jobb szélére"
},
{
"id": "3303823a40",
"at": "2026-12-04T14:46:37+01:00",
"msg": "Projekt-mappa link küldése: címzettek soronként, „+ Újabb címzett” gombbal"
},
{
"id": "f7ed830a57",
"at": "2026-12-04T14:42:14+01:00",
"msg": "Külföldi ügyfél: angol aláírás (Best regards, Managing Director) a videós és a projekt-mappa levelekben és az előnézetben"
},
{
"id": "58f66a87a7",
"at": "2026-12-04T14:39:34+01:00",
"msg": "Külföldi ügyfélnek angol levelek (videó, javítás, fotó, végleges átadás, projekt-mappa link); jelszó-generálás; a mappa-beállítások ablaka a levél alatt marad; galéria: sorszám vonallal"
},
{
"id": "1ddbb5c234",
"at": "2026-12-04T14:35:54+01:00",
"msg": "Hozzászólás / válasz: ha szó szerint ugyanezt már elküldte, figyelmeztet, és csak megerősítésre küldi újra"
},
{
"id": "7c71020ee1",
"at": "2026-12-04T14:34:16+01:00",
"msg": "Fotógaléria: feltűnőbb almappa-címek (sorszám-jelvény, nagyobb cím, darabszám)"
},
{
"id": "ce94ed4cbb",
"at": "2026-12-04T14:32:06+01:00",
"msg": "Videónéző: Küldés az ügyfélnek gomb a vezetőnek (javítás alatt); válasz nem küldhető el kétszer (piszkozat törlése + háttér-ellenőrzés)"
},
{
"id": "db35697b76",
"at": "2026-12-04T14:26:42+01:00",
"msg": "Projekt-mappa beállításai: betöltés pCloud-hívás nélkül (csak a tárolt állapot), időmérés, lassú válasznál Újra gomb"
},
{
"id": "7d372c0b84",
"at": "2026-12-04T14:20:12+01:00",
"msg": "Utómunka hozzáadása: a típus és a név egy mezőben (előre kitöltött, átírható név; „más típus” visszalépés)"
},
{
"id": "40c77d8f1b",
"at": "2026-12-04T14:15:29+01:00",
"msg": "Utómunka: név megadása létrehozáskor; a ceruza ikon kikerült a kártyákról"
},
{
"id": "c174f8d327",
"at": "2026-12-04T14:14:07+01:00",
"msg": "Átnevezés: látható Mentés / Mégse gomb a videónézőben és az utómunka-kártyán"
},
{
"id": "0d9841c92c",
"at": "2026-12-04T14:13:09+01:00",
"msg": "Utómunka-kártyák: a videók elnevezhetők (új kártyánál mentés után kerül rá)"
},
{
"id": "2b540a292d",
"at": "2026-12-04T14:11:21+01:00",
"msg": "Projekt-mappa: Mentés + küldés gombok; szerverhívás: gyors, nem JSON válasznál (telepítés alatt) biztonságos újrapróbálás íráskor is"
},
{
"id": "1fd63f00a5",
"at": "2026-12-04T14:08:19+01:00",
"msg": "Projekt-mappa beállításai: gyorsabb betöltés (ismert mappa-azonosító, nincs pCloud-hívás), rendes töltésjelző"
},
{
"id": "3ea1a082cd",
"at": "2026-12-04T13:07:32Z",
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
