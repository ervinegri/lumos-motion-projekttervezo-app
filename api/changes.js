// Változásnapló (csak az Apps Script kérheti le a saját Google-tokenjével; az app az ügyvezetőnek adja tovább).
// A GitHub Action generálja – ne szerkeszd kézzel. A lista nem nyilvános: érzékeny részletek is lehetnek benne.
const ITEMS = [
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
},
{
"id": "8d5aa68047",
"at": "2026-12-17T11:49:02+01:00",
"msg": "Ügyfelek telefonon: kis margó, ügyfelenként egy sor (név · jelzés · cím, ami nem fér ki, rövidül)"
},
{
"id": "e72632078e",
"at": "2026-12-17T11:46:32+01:00",
"msg": "Naptár idővonal: a Ma gomb a mai napra ugrik (a korábbi görgetési hely nem írja felül)"
},
{
"id": "792ffeac6c",
"at": "2026-12-17T10:47:17+01:00",
"msg": "Időpont-mezők érintőképernyőn: a rendszer saját óraválasztója (iPhone-on görgethető óra/perc), asztalon marad a gépelés"
},
{
"id": "45bea4df8e",
"at": "2026-12-17T09:51:03+01:00",
"msg": "Közös számla: a teljesítés dátuma a legutolsó projekt utolsó napja (projekt be-/kipipálásakor is frissül, kézi módosításig)"
},
{
"id": "3b893267de",
"at": "2026-12-17T08:26:57+01:00",
"msg": "Lehetőség: napok · érték · szakasz · esély egy sorban, alatta következő lépés + mikor"
},
{
"id": "73d7528ec6",
"at": "2026-12-17T08:21:27+01:00",
"msg": "Árajánlat: a tétel-leírást nem nyújtja 110 px-re az általános szövegdoboz-méretező (szétcsúszott sorok)"
},
{
"id": "3d53e3bb74",
"at": "2026-12-17T08:20:17+01:00",
"msg": "Lehetőség jegyzetei: hosszú, egy bekezdéses jegyzet mondatonként tördelve, címkék félkövéren, pontosvesszős felsorolás pontokba szedve (csak megjelenítés)"
},
{
"id": "8f8c532d83",
"at": "2026-12-17T08:18:50+01:00",
"msg": "Névjegy-QR: csak Vissza gomb"
},
{
"id": "7ec666787a",
"at": "2026-12-17T08:16:00+01:00",
"msg": "Lehetőség: a levelek a Gmailből (teljes szöveg, saját postafiók is), a HubSpot-másolat kimarad; mezők rendezése (típus+helyszín, szolgáltatások teljes szélességben, napok+érték egy sorban)"
},
{
"id": "9baffdee93",
"at": "2026-12-17T08:12:16+01:00",
"msg": "Új lehetőség: Várható érték mező kerete; másodlagos e-mail a fő e-mail alatt, ×-szel eltüntethető"
},
{
"id": "78c3031e23",
"at": "2026-12-17T07:37:17+01:00",
"msg": "Kiküldött levél megtekintése: ha a másolat kulcsa nem egyezik, időpont + címzett alapján keressük a másolatok között"
},
{
"id": "1f911e287a",
"at": "2026-12-16T18:30:37+01:00",
"msg": "Stábkártya telefonon: név az avatar mellett, meghívás-sor külön; projektvezető: minden aktív munkatárs kereshető listában"
},
{
"id": "a67e5fab01",
"at": "2026-12-16T16:36:04+01:00",
"msg": "Előnézet-készítő: adatbázis-kiesésnél újrapróbál, tartós kiesésnél hibalevél nélkül kihagyja a futást"
},
{
"id": "27d6588233",
"at": "2026-12-16T16:27:45+01:00",
"msg": "Olvasás: rövid adatbázis-kiesésnél csendes újrapróbálás hibaüzenet helyett"
},
{
"id": "f8c5da9127",
"at": "2026-12-16T13:13:05+01:00",
"msg": "Érintőképernyő: a húzható naptársávok koppintása biztosan megnyit (tartalék kattintás); keskenyebb értesítés-panel"
},
{
"id": "22af507ea5",
"at": "2026-12-16T10:28:56+01:00",
"msg": "Portál fejléc egy sorban: logó · cégnév · fiók-gomb (e-mail, frissítés, kilépés a menüben)"
},
{
"id": "62112a8a6d",
"at": "2026-12-16T10:28:09+01:00",
"msg": "Portál előnézet: koppintásra nyíló, kereshető cégválasztó (telefonon is)"
},
{
"id": "0fc8616370",
"at": "2026-12-16T09:25:56Z",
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
