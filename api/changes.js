// Változásnapló (csak az Apps Script kérheti le a saját Google-tokenjével; az app az ügyvezetőnek adja tovább).
// A GitHub Action generálja – ne szerkeszd kézzel. A lista nem nyilvános: érzékeny részletek is lehetnek benne.
const ITEMS = [
{
"id": "f96efdcbb2",
"at": "2026-12-18T07:34:17+01:00",
"msg": "Telefon: az ablak nem marad félképernyős a billentyűzet bezárása után; gombsor a képernyő aljára simul; Sablon magyarázata ⓘ jel mögött"
},
{
"id": "f9d8a4716c",
"at": "2026-12-18T07:31:07+01:00",
"msg": "Új projekt: projektvezető kiválasztása már létrehozáskor (kereshető lista, minden aktív munkatárs)"
},
{
"id": "a734d6c4be",
"at": "2026-12-17T23:48:13+01:00",
"msg": "Kereshető legördülő érintőképernyőn: 40 tételig billentyűzet nélkül (pl. rendezvénytípus), a lista a látható részhez igazodik"
},
{
"id": "2156043a0a",
"at": "2026-12-17T19:57:50+01:00",
"msg": "Belépő képernyő: kilépés után a Google-gomb (nem a mozgó pontok), a Ma gomb nem látszik"
},
{
"id": "d40c5c0542",
"at": "2026-12-17T18:20:36+01:00",
"msg": "Ügyfél előző kérései: a kolléga által az ügyfél nevében rögzített kérés is (ha a videó épp az ügyfélnél volt)"
},
{
"id": "bc086ad9b0",
"at": "2026-12-17T18:04:54+01:00",
"msg": "Jóváhagyó oldal: az ügyfél előző kérései a belső (portál) előnézetben is"
},
{
"id": "693051d9b8",
"at": "2026-12-17T18:00:38+01:00",
"msg": "Ügyfélportál belépés: kisebb Belépés cím"
},
{
"id": "cd085fefe0",
"at": "2026-12-17T17:58:06+01:00",
"msg": "Ügyfélportál fiókmenü: Frissítve és Kilépés egy sorban"
},
{
"id": "9cc287f015",
"at": "2026-12-17T17:53:27+01:00",
"msg": "Fejléc: a csengő a felhasználó előtt (bal oldalt); Belépés cím kicsit nagyobb"
},
{
"id": "d54cdb646f",
"at": "2026-12-17T17:38:12+01:00",
"msg": "Belépés: kisebb cím"
},
{
"id": "af1244aaa7",
"at": "2026-12-17T17:37:54+01:00",
"msg": "Belépés folyamatban: mozgó pontok a Google-gomb helyén (app és ügyfélportál), szöveg nélkül"
},
{
"id": "64fc0aff21",
"at": "2026-12-17T17:36:54+01:00",
"msg": "Telefon: a Források al-fülei saját, teljes szélességű sorban (nem csúsznak össze)"
},
{
"id": "04da0777e2",
"at": "2026-12-17T17:34:52+01:00",
"msg": "Ügyfélportál belépés: csak logó, Belépés, Google-gomb"
},
{
"id": "46065a6fd1",
"at": "2026-12-17T17:32:27+01:00",
"msg": "Ügyfélportál: üveghatású belépés (mint a Projekttervezőben); fiókgombon a keresztnév, a menüben az e-mail egy sorban"
},
{
"id": "efdeb639d0",
"at": "2026-12-17T17:30:46+01:00",
"msg": "Belépés: a redundáns alcím kivéve"
},
{
"id": "0d43b61924",
"at": "2026-12-17T17:29:16+01:00",
"msg": "Belépés: logó és szöveg középen"
},
{
"id": "f680764f64",
"at": "2026-12-17T17:28:14+01:00",
"msg": "Belépés: „Üdv újra!” helyett „Belépés”"
},
{
"id": "d4d5413d2d",
"at": "2026-12-17T17:17:34+01:00",
"msg": "Projekttervező belépés: üveghatású kártya elmosott, színpadi fényekre emlékeztető háttéren (helye van a saját fotónak is)"
},
{
"id": "db4e19cdfd",
"at": "2026-12-17T17:01:56+01:00",
"msg": "Fülsor: Ügyfélportál gomb (új lapon) az ügyvezetőnek és a termelési vezetőnek"
},
{
"id": "d306040388",
"at": "2026-12-17T17:00:51+01:00",
"msg": "Csengő: a régi formátumú („Jóváhagyta: …”) jóváhagyás is zöld kalap alá"
},
{
"id": "4b434728ec",
"at": "2026-12-17T16:58:41+01:00",
"msg": "Videók útja értesítés: csak az ügyvezető kapja"
},
{
"id": "d97bc01f49",
"at": "2026-12-17T16:54:34+01:00",
"msg": "Csengő: javítás/módosítás egy kalap alatt (piros), jóváhagyás zölden; az ügyfél döntéséről a többi vezető is értesül; jóváhagyó oldal: előző kérések pipálás nélkül; portál-sor https nélkül"
},
{
"id": "137aa50f11",
"at": "2026-12-17T16:50:33+01:00",
"msg": "Ügyfél: a jóváhagyó oldalon az előző kör(ök) módosítási kérései pontokba szedve, kipipálhatóan, kattintható időkóddal; az ügyfélnek menő videós levelek végén az ügyfélportál linkje (ha a címzettnek van hozzáférése) – az előnézetben is"
},
{
"id": "899a22884c",
"at": "2026-12-17T15:08:01+01:00",
"msg": "Újdonság: Videók útja értesítés (termelési vezető)"
},
{
"id": "ef4c8fdcf0",
"at": "2026-12-17T15:05:52+01:00",
"msg": "Értesítések: minden tétel külön kártya, színes csík a fajta szerint; új „🎬 Videók útja” értesítés a vezetőknek (jóváhagyta, ellenőrzésre küldte, visszadobta, javítást kért, ügyfélnek elküldte) – alapból a csengőben"
},
{
"id": "58c1e30fd1",
"at": "2026-12-17T12:09:14+01:00",
"msg": "iOS: a háttérfrissítés nem dob vissza a címben maradt fülre/projektre (görgetés után az Ügyfelekre váltott)"
},
{
"id": "75f55274bd",
"at": "2026-12-17T12:07:31+01:00",
"msg": "Telefon: az ablak nem kap beragadt fix magasságot (lebegő gombsor), ügyfél ablak portál-gombjai külön, olvasható sorban"
}
];
const allowed = require('./_auth.js');
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store'); res.setHeader('Content-Type', 'application/json');
  if (!(await allowed(req, res))) return;
  res.end(JSON.stringify({ items: ITEMS }));
};
module.exports.items = ITEMS;   // a gyors út (api/_gasrt.js) innen olvassa
