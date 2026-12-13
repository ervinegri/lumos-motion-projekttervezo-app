// Változásnapló (csak az Apps Script kérheti le a saját Google-tokenjével; az app az ügyvezetőnek adja tovább).
// A GitHub Action generálja – ne szerkeszd kézzel. A lista nem nyilvános: érzékeny részletek is lehetnek benne.
const ITEMS = [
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
},
{
"id": "339da8143c",
"at": "2026-12-13T12:16:02+01:00",
"msg": "Utómunka: a leadási határidő a ⚙️ menübe került (videók nélkül marad a helyén)"
},
{
"id": "4f186310c6",
"at": "2026-12-13T12:13:14+01:00",
"msg": "Videóablak: vissza a böngésző saját lejátszójára (a saját érintős vezérlés kikerült); jóváhagyó oldal: a csípés-kezelés visszavonva. Lehetőség ablak: kiküldött szerződések listája (Gmail), kattintásra a szerződés"
},
{
"id": "08e1c3709b",
"at": "2026-12-13T12:11:16+01:00",
"msg": "Videó teljes képernyő iPhone-on: eltűnt a középen látszó szürke négyzet (a koppintó réteg div, teljes felületen)"
},
{
"id": "e8565b4639",
"at": "2026-12-13T12:06:40+01:00",
"msg": "Zárolt Alapadatok: a másoló ikonok ismét a mezőn belül (nem csúsznak szét)"
},
{
"id": "2285cb3708",
"at": "2026-12-13T12:06:14+01:00",
"msg": "Videó teljes képernyő: minden képarány helyesen (teljes kép, középen), széthúzás: kitöltés, összecsípés: vissza / kilépés; jóváhagyó oldal: széthúzással teljes képernyő. Ragadós projekt-címsáv: vissza gomb"
},
{
"id": "897043b0cb",
"at": "2026-12-13T12:03:11+01:00",
"msg": "Stáb-kártyák: jól látható keret az állapot színében"
},
{
"id": "70ebcdbbba",
"at": "2026-12-13T12:02:50+01:00",
"msg": "Naptár: a lemondott projekt csíkja szürke és olvasható (nem kék háttéren szürke szöveg)"
},
{
"id": "f47bc0ba93",
"at": "2026-12-13T12:01:59+01:00",
"msg": "Teljes képernyő iPhone-on: a kép kitölti a kijelzőt, fekete állapotsor"
},
{
"id": "3c33d211e4",
"at": "2026-12-13T12:00:01+01:00",
"msg": "Videóablak iPhone-on: a teljes képernyőt az app tölti ki, így összecsípéssel (és a gombbal) ki is lehet lépni"
},
{
"id": "6752410f2d",
"at": "2026-12-13T11:58:42+01:00",
"msg": "Videóablak telefonon: frissítés után az elejéről indul (nem fekete képpel a korábbi pozíción)"
},
{
"id": "03d6cb5ccb",
"at": "2026-12-13T11:57:58+01:00",
"msg": "Videóablak telefonon: két ujjas széthúzással teljes képernyő, összecsípéssel vissza"
},
{
"id": "a20979df1b",
"at": "2026-12-13T11:57:15+01:00",
"msg": "Videóablak telefonon: a koppintó réteg átlátszó (az általános gombstílus sötét háttere letakarta a képet)"
},
{
"id": "9a539439f7",
"at": "2026-12-13T11:56:11+01:00",
"msg": "Videóablak telefonon: koppintó réteg + előtöltés; ha a lejátszás nem indul, visszaáll a böngésző saját vezérlője"
},
{
"id": "8c5e8166e2",
"at": "2026-12-13T11:54:12+01:00",
"msg": "Küldés az ügyfélnek: a videótábla ⚙️ Címzett beállításában felvett címek is választhatók (alapból kipipálva)"
},
{
"id": "42f0f688a6",
"at": "2026-12-13T11:53:50+01:00",
"msg": "Videóablak érintőképernyőn: saját vezérlés (nincs szürke takaró lejátszás közben), csúszka időkijelzéssel, teljes képernyő"
},
{
"id": "cca6eb91de",
"at": "2026-12-13T11:45:14+01:00",
"msg": "Jogviszony: az „Alkalmi freelancer” kikerült (redundáns) – a meglévők „Állandó külsős”-ök lesznek (egyszeri átírás + mentéskor is)"
},
{
"id": "d9c6e519a5",
"at": "2026-12-13T11:40:59+01:00",
"msg": "Videótábla / videóablak: háttérmentés közben a teljes megnyitás várakozik – küldés után nem zsugorodik össze az ablak"
},
{
"id": "09fa170cc7",
"at": "2026-12-13T10:01:59Z",
"msg": "pCloud: fájlt tartalmazó mappát a projekt törlése sem tesz a kukába; a kukába került podcast / eloadas_felvetel visszaállítva; shorts → 04-15-i forgatás; több forgatási napos és hasonló nevű kézi mappák összefésülése"
},
{
"id": "9964fa2e52",
"at": "2026-12-13T10:28:52+01:00",
"msg": "Ügyfél-feltöltések: a várakozó fájlok (upPend) megmaradnak a videóadatok tisztításán – eddig elvesztek, és nem kerültek a döntés mellé; Anna 3 fájljának egyszeri visszaírása; teszt"
},
{
"id": "0cae2ce722",
"at": "2026-12-12T21:29:51+01:00",
"msg": "Videóablak: a válasz Küldés gombja iPaden is működik (érintésre küld, egyszer); tableten az ablakokban is lehet lehúzással frissíteni"
},
{
"id": "92f5fbdbb8",
"at": "2026-12-12T21:22:47+01:00",
"msg": "Jóváhagyó oldal előnézete: mindig látható „Vissza a projekttervezőbe” gomb (iPad-appból ugyanabban az ablakban nyílt, és nem lehetett kilépni)"
},
{
"id": "066f96c2e8",
"at": "2026-12-12T21:22:09+01:00",
"msg": "Tablet: a teljes képernyős ablakok gombsora (Küldés/Mentés/Mégse) mindig látszik az alján"
},
{
"id": "dbb30d07ec",
"at": "2026-12-12T21:15:53+01:00",
"msg": "Egységes ügyfél-levél gomb minden kiküldő ablakban: Nyersanyag átadása (kattintható), fizetős javítás árajánlata (élő előnézet: tételek, gomb, aláírás; a levélben is a Lumos-gomb)"
},
{
"id": "d4e1d45787",
"at": "2026-12-12T21:12:55+01:00",
"msg": "Küldés az ügyfélnek jóváhagyásra: a nyers videólink nem látszik a szövegben; a gomb kompakt és kattintható (jóváhagyó oldal előnézete)"
}
];
const allowed = require('./_auth.js');
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store'); res.setHeader('Content-Type', 'application/json');
  if (!(await allowed(req, res))) return;
  res.end(JSON.stringify({ items: ITEMS }));
};
module.exports.items = ITEMS;   // a gyors út (api/_gasrt.js) innen olvassa
