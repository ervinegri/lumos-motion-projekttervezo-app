// Változásnapló (csak az Apps Script kérheti le a saját Google-tokenjével; az app az ügyvezetőnek adja tovább).
// A GitHub Action generálja – ne szerkeszd kézzel. A lista nem nyilvános: érzékeny részletek is lehetnek benne.
const ITEMS = [
{
"id": "a9f2a1cf78",
"at": "2026-11-30T23:58:11+02:00",
"msg": "Foglalt vagyok: új bejegyzésnél a mentés gomb azonnal aktív (a megjegyzés nem kötelező)"
},
{
"id": "eff68d9382",
"at": "2026-11-30T23:54:42+02:00",
"msg": "Naptár: foglalt napok kijelölése – 🚫 gomb, majd koppintás a napokra, Tovább (a cellánkénti ikonok helyett)"
},
{
"id": "e9e5fd8d52",
"at": "2026-11-30T23:53:45+02:00",
"msg": "Naptár: a 🚫 gépen csak rámutatáskor látszik, telefonon a cellákban nincs – ott a kiválasztott nap alatt „Foglalt vagyok ezen a napon” gomb"
},
{
"id": "528db68796",
"at": "2026-11-30T23:51:21+02:00",
"msg": "Foglalt bejegyzés törlése: azonnal eltűnik (a háttér közben töröl), a már törölt bejegyzés nem ad hibát"
},
{
"id": "443f6dba9c",
"at": "2026-11-30T23:47:38+02:00",
"msg": "Telefon: egységesebb stábkártya-magasság (Meghívás / Előfoglalás csak ikon, kisebb munka-csipek)"
},
{
"id": "0d57da0df6",
"at": "2026-11-30T23:40:44+02:00",
"msg": "Naptár: foglaltság jelzése a nap jobb alsó sarkában lévő 🚫-lel (a húzásos kijelölés helyett)"
},
{
"id": "2b42ad6fce",
"at": "2026-11-30T21:56:58+01:00",
"msg": "Foglalt lista: a megjegyzés a dátum mellett, ugyanabban a sorban"
},
{
"id": "81d19ed212",
"at": "2026-11-30T22:56:37+02:00",
"msg": "Naptár: foglalt napok kijelölése közvetlenül a havi rácson (húzással; szakembernek egy kattintással is)"
},
{
"id": "fcf34b1b91",
"at": "2026-11-30T22:55:11+02:00",
"msg": "Naptár: a „nem ér rá” bejegyzés feltűnőbb (piros csíkos), az idővonalon is a saját stílusával"
},
{
"id": "f914670aab",
"at": "2026-11-30T21:53:04+01:00",
"msg": "Foglalt lista: bejegyzésből Mégse / mentés / törlés után a lista jön vissza"
},
{
"id": "26a3a48426",
"at": "2026-11-30T21:50:47+01:00",
"msg": "„Elfoglalt” helyett „Foglalt”; kuka minden bejegyzés végén a listában"
},
{
"id": "bae508b56c",
"at": "2026-11-30T21:48:35+01:00",
"msg": "Elfoglalt: több szakasz egyetlen háttérhívásban mentődik (gyorsabb)"
},
{
"id": "953e134e3e",
"at": "2026-11-30T21:46:39+01:00",
"msg": "Elfoglalt: visszamenőleg nem jelölhető ki nap"
},
{
"id": "b91c15d234",
"at": "2026-11-30T21:46:07+01:00",
"msg": "Elfoglalt: a Napszak mező kivéve"
},
{
"id": "e2fae94ffb",
"at": "2026-11-30T21:29:51+01:00",
"msg": "„Nem ér rá” helyett mindenhol „elfoglalt”"
},
{
"id": "a0ab7e098a",
"at": "2026-11-30T21:28:07+01:00",
"msg": "Nem érek rá: nincs e-mail értesítés a mentésekor"
},
{
"id": "8ba8936f91",
"at": "2026-11-30T21:25:22+01:00",
"msg": "Nem érek rá: napszak és megjegyzés egy sorban, a naptár-értesítő szöveg törölve"
},
{
"id": "3a17f47600",
"at": "2026-11-30T21:23:32+01:00",
"msg": "Nem érek rá: egy naptárban több nap is kijelölhető (külön álló napok is)"
},
{
"id": "214363abc6",
"at": "2026-11-30T21:22:12+01:00",
"msg": "Nem érek rá: a Típus mező kivéve (az új bejegyzés általános; a régieké megmarad)"
},
{
"id": "f756397212",
"at": "2026-11-30T21:20:03+01:00",
"msg": "Ügyfél adatai: megnyitáskor nem nyílik le a cégjavaslat-lista"
},
{
"id": "d5422a73eb",
"at": "2026-11-30T22:14:58+02:00",
"msg": "Szerződés-levél: „aláírva küldd vissza”"
},
{
"id": "2e03d2854f",
"at": "2026-11-30T22:07:35+02:00",
"msg": "Vágói keretszerződés 4.2.: csak vágásnál a belső ellenőrzésen átment, ügyfélnek leadott anyag napja"
},
{
"id": "6f3978c960",
"at": "2026-11-30T22:07:21+02:00",
"msg": "Alvállalkozói szerződés: E.V. a név után; belső javítási körök számolása (3 a díjban); csak vágásos projekt kifizetése a belső ellenőrzésen átment leadás hónapjában"
},
{
"id": "14a2db9a93",
"at": "2026-11-30T21:53:43+02:00",
"msg": "Vágói keretszerződés: legfeljebb 3 belső javítási kör, 2 munkanapos belső javítás, elszámolás a forgatás (ill. az utómunka első napja) hónapjában"
},
{
"id": "11f54ec89f",
"at": "2026-11-30T21:41:18+02:00",
"msg": "Vágói keretszerződés: ügyfél-megkerülési kötbér vissza, fotó-utómunka kivéve"
},
{
"id": "bc74118f50",
"at": "2026-11-30T21:27:23+02:00",
"msg": "Vágói keretszerződés: teljes átírás a Projekttervező köré, belső ellenőrzés + 2 ügyfél általi javítási kör, kötbérek és díjcsökkentési szabályok nélkül"
},
{
"id": "e0f8441a57",
"at": "2026-11-30T21:10:36+02:00",
"msg": "Vágói (utómunka) alvállalkozói keretszerződés: új sablon, választható az „Új szerződés” ablakban (helyszíni / vágói)"
}
];
const allowed = require('./_auth.js');
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store'); res.setHeader('Content-Type', 'application/json');
  if (!(await allowed(req, res))) return;
  res.end(JSON.stringify({ items: ITEMS }));
};
module.exports.items = ITEMS;   // a gyors út (api/_gasrt.js) innen olvassa
