// Változásnapló (csak az Apps Script kérheti le a saját Google-tokenjével; az app az ügyvezetőnek adja tovább).
// A GitHub Action generálja – ne szerkeszd kézzel. A lista nem nyilvános: érzékeny részletek is lehetnek benne.
const ITEMS = [
{
"id": "fa6bd3477b",
"at": "2026-12-14T10:26:32+01:00",
"msg": "Videó átnevezése: a pCloudon a jelenlegi fájl is az új nevet kapja (és a megfelelő kategória-mappába kerül), a link nem változik"
},
{
"id": "e7aa45bde1",
"at": "2026-12-14T10:25:35+01:00",
"msg": "Videóablak: a kártya neve átírható (✎), amíg utómunkára vár / utómunka alatt van; leadás után nem"
},
{
"id": "b767f7f849",
"at": "2026-12-14T10:24:09+01:00",
"msg": "pCloud-link: a „Nincs lejárat” kikapcsolásakor a dátum alapból 1 hónap múlva (nem üres)"
},
{
"id": "140f9328c7",
"at": "2026-12-14T10:21:27+01:00",
"msg": "pCloud-mappa beállításai: a „Letöltés” kapcsoló kikerült (a pCloud API nem engedi tiltani – nem kínáljuk fel); ha a pCloudon tiltották, csak egy jelzés látszik"
},
{
"id": "a6cd392379",
"at": "2026-12-14T10:20:26+01:00",
"msg": "Szerződés: a Kelt/aláírás együtt-tartása visszavonva (rosszabb lett a tördelés)"
},
{
"id": "aa385d86c1",
"at": "2026-12-14T10:20:00+01:00",
"msg": "Egységes lakat: az ügyfél/stáb adatlap zárja, az eszközlista és a szolgáltatások feloldása is a projekt-szakaszok lakatja; Új szerződés: ügyfél és nyelv egy sorban"
},
{
"id": "f13ad82368",
"at": "2026-12-14T10:18:21+01:00",
"msg": "Szerződés: a „Kelt” és az aláírások nem kerülnek egyedül új oldalra – a záró bekezdéssel együtt maradnak (keepNext / keepLines / cantSplit)"
},
{
"id": "8ca37c403e",
"at": "2026-12-14T10:13:20+01:00",
"msg": "Új szerződés: keretszerződésnél nincs „Melyik ajánlathoz / lehetőséghez tartozik?” mező (és nem is kapcsolódik lehetőséghez)"
},
{
"id": "db8ebf9c92",
"at": "2026-12-14T09:20:37+01:00",
"msg": "Értesítések doboz: nagyobb betűk, szélesebb doboz"
},
{
"id": "6040edf14a",
"at": "2026-12-13T17:10:52+01:00",
"msg": "Ügyfelek fekvő telefonon: egyforma, egysoros sorok, egymás alá igazított oszlopok (nem keveredik a széles táblázat stílusával)"
},
{
"id": "2d8cc9063e",
"at": "2026-12-13T13:04:43+01:00",
"msg": "Ablakok telefonon: forgatás után a teljes képernyős ablak az új képernyőmagasságot kapja (nem ragad a régin, nem jön elő alatta a lap)"
},
{
"id": "1b9d841aaa",
"at": "2026-12-13T12:52:42+01:00",
"msg": "Fekvő telefon, videóablak: nincsenek ragadós sávok (iPhone-on fehér csíkként jelentek meg a hozzászólások között)"
},
{
"id": "e2ec60805b",
"at": "2026-12-13T12:51:16+01:00",
"msg": "Fekvő telefon, videóablak: nincs fehér csík a hozzászólások alján (üres gombsor rejtve, a gombsor a legalján)"
},
{
"id": "67fa630a73",
"at": "2026-12-13T12:49:08+01:00",
"msg": "Fekvő telefon, videóablak: teljes képernyős, csak a tartalma görgetődik – nem lehet a mögötte lévő lapra legörgetni"
},
{
"id": "c63be957dd",
"at": "2026-12-13T12:45:42+01:00",
"msg": "Egységes Lumos-gomb a levelekben nyers link helyett: videók végleges kiküldése (pCloud-mappa), projekt-mappa linkjének küldése, értékelés kérése, ügyfél-összegző, nyersanyag-értesítő; az ablakokban a gomb előnézete; teszt"
},
{
"id": "d9f9267790",
"at": "2026-12-13T12:41:46+01:00",
"msg": "Videóablak: világos, nagyobb lapozó a szomszéd videó címével, közvetlenül a hozzászólások fölött középen; a név nem szerkeszthető (✎ kikerült); jóváhagyott videónál nincs verziószám"
},
{
"id": "a1d0829cd4",
"at": "2026-12-13T12:39:27+01:00",
"msg": "Videóablak: lezárt projektnél nincs állapotjelvény a fejlécben; fekvő telefonon nincs üres hely a fejléc és a hozzászólások között"
},
{
"id": "4f1766752f",
"at": "2026-12-13T12:36:24+01:00",
"msg": "Fekvő telefon, videóablak: a fejléc egy sorban, nincs üres sáv a hozzászólások fölött"
},
{
"id": "7f97f0b686",
"at": "2026-12-13T12:35:14+01:00",
"msg": "Fekvő telefon: a videóablak nem húzható le (nincs frissítő lehúzás, nincs rugózás)"
},
{
"id": "b4b6a1d078",
"at": "2026-12-13T12:34:40+01:00",
"msg": "Videóablak telefonon: a fejléc egy sorban (a link másolása 📋 ikon)"
},
{
"id": "1eb1461827",
"at": "2026-12-13T12:34:15+01:00",
"msg": "Videóablak: a „Vissza a projekttervezőbe” gomb kikerült (a ✕ ugyanezt teszi)"
},
{
"id": "58179ea48d",
"at": "2026-12-13T12:32:20+01:00",
"msg": "Fekvő telefon, videóablak: a hozzászólások a jobb szélig"
},
{
"id": "81471ec3be",
"at": "2026-12-13T12:28:31+01:00",
"msg": "Fekvő telefon, fekvő videó: a videó kiszámolt magasságot kap (iPhone-on betöltés előtt 0 magas lett – eltűnt), függőlegesen középen"
},
{
"id": "a222cefdc5",
"at": "2026-12-13T12:25:21+01:00",
"msg": "Fekvő telefon, videóablak: minden képarányú videó (1:1, 16:9 is) nagyban a bal oldalon, a saját arányában, mellette a hozzászólások"
},
{
"id": "57005fb41c",
"at": "2026-12-13T12:23:41+01:00",
"msg": "Fekvő telefon, videóablak: a hozzászólások teljes szélességben (nincs üres jobb oldali sáv)"
},
{
"id": "ab1ad9511b",
"at": "2026-12-13T12:22:35+01:00",
"msg": "Fekvő telefon, videóablak: a hozzászólások a jobb szélig érnek"
},
{
"id": "c74a256314",
"at": "2026-12-13T12:22:23+01:00",
"msg": "Fekvő telefon, álló videó: fekete sávok nélkül, a lejátszó pontosan a videó méretű, a kamera-sziget mellől"
},
{
"id": "cec1aa0b31",
"at": "2026-12-13T12:20:49+01:00",
"msg": "Fekvő telefon, álló videó: a lejátszó a videó valódi képarányához igazodik, és nem kerül a kamera-sziget alá (a kép széle látszik)"
},
{
"id": "b3a97046b5",
"at": "2026-12-13T12:19:24+01:00",
"msg": "Videó hozzászólásai: leadott / jóváhagyott videónál a válaszoknál sem jelenik meg a 🗑 (úgysem törölhető)"
},
{
"id": "13dcf36027",
"at": "2026-12-13T12:17:35+01:00",
"msg": "Instrukció-doboz telefonon: címzettek felül teljes szélességben, alatta egy sorban Fájl csatolása és Hozzáadás"
}
];
const allowed = require('./_auth.js');
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store'); res.setHeader('Content-Type', 'application/json');
  if (!(await allowed(req, res))) return;
  res.end(JSON.stringify({ items: ITEMS }));
};
module.exports.items = ITEMS;   // a gyors út (api/_gasrt.js) innen olvassa
