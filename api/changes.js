// Változásnapló (csak az Apps Script kérheti le a saját Google-tokenjével; az app az ügyvezetőnek adja tovább).
// A GitHub Action generálja – ne szerkeszd kézzel. A lista nem nyilvános: érzékeny részletek is lehetnek benne.
const ITEMS = [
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
},
{
"id": "31225efa8e",
"at": "2026-12-12T18:59:49+01:00",
"msg": "pCloud könnyített videóváltozatok szerveroldali lekérése (/api/pcvar)"
},
{
"id": "dd946cd1b9",
"at": "2026-12-12T18:40:32+01:00",
"msg": "Kiküldő ablak: a levél gombja táblázat nélkül (nem esik szét); a belső megjegyzés a levél alatt, külön szürke dobozban"
},
{
"id": "6c33798693",
"at": "2026-12-12T18:37:55+01:00",
"msg": "Kiküldő ablak: a levél gombja nem esik szét"
},
{
"id": "7ec274e147",
"at": "2026-12-12T18:36:38+01:00",
"msg": "Kiküldés jóváhagyásra: a szerkesztő alatt a levél valódi gombja – kattintva a jóváhagyó oldal előnézete nyílik (a nyers link nem látszik)"
},
{
"id": "57f8086808",
"at": "2026-12-12T18:34:29+01:00",
"msg": "Kiküldés az ügyfélnek jóváhagyásra: a szerkesztőben a nyers videólink helyett a jóváhagyó-oldal gomb jelölése látszik (a levélben is a gomb megy ki)"
},
{
"id": "823c1ce870",
"at": "2026-12-12T14:18:19+01:00",
"msg": "Megszakadt / fel nem töltött felvétel ablak: Vissza helyett Törlés (megerősítéssel)"
},
{
"id": "9880f52aec",
"at": "2026-12-12T14:16:12+01:00",
"msg": "Lehetőség ablak: az Értékesítő nem választható – aki felviszi, ő az értékesítő"
},
{
"id": "3a9947c1ba",
"at": "2026-12-12T14:15:05+01:00",
"msg": "Lehetőség ablak: Kapcsolattartó mellett az E-mail (＋ a másodlagoshoz, ami alapból rejtve), Honnan jött? a Telefon mellett"
},
{
"id": "c188a93971",
"at": "2026-12-12T14:13:57+01:00",
"msg": "Beszélgetés rögzítése: „📞🤝 Telefonhívás vagy személyes megbeszélés”"
},
{
"id": "774177fe83",
"at": "2026-12-12T14:13:13+01:00",
"msg": "Lehetőség ablak: Megnevezés és Cég egy sorban; Kapcsolattartó mellett a Honnan jött?"
},
{
"id": "44093d4674",
"at": "2026-12-12T14:09:57+01:00",
"msg": "Felvétel törlése: piros törlés gomb a megerősítő ablakban"
},
{
"id": "30888a6074",
"at": "2026-12-12T14:09:51+01:00",
"msg": "Felvétel törlése: arányos, kis megerősítő ablak (tableten is)"
},
{
"id": "6331af7e13",
"at": "2026-12-12T14:09:22+01:00",
"msg": "Felvétel törlése rögzítés közben: saját művelet (rec-discard) – ütközött a mentett felvételek törlésével"
},
{
"id": "a378090acf",
"at": "2026-12-12T14:08:42+01:00",
"msg": "Beszélgetés rögzítése: érzékenyebb hangszint-sáv (halk beszéd is látszik)"
},
{
"id": "e0abeccdd5",
"at": "2026-12-12T14:07:23+01:00",
"msg": "Értékesítés: a kártyán a kapcsolattartó neve sima szöveg (kattintásra a kártya nyílik)"
},
{
"id": "6f315a369c",
"at": "2026-12-12T14:06:17+01:00",
"msg": "Beszélgetés rögzítése: hangszint-sáv újraépítve (lebegőpontos minták, decibel-skála – halk iPad-mikrofonnál is mozog); Törlés gomb megerősítéssel"
},
{
"id": "4ace384669",
"at": "2026-12-12T14:03:57+01:00",
"msg": "Beszélgetés rögzítése: önbeálló hangszint-sáv (halk iPad-mikrofonnál is látszik a beszéd)"
},
{
"id": "dc4a453265",
"at": "2026-12-12T14:00:47+01:00",
"msg": "Beszélgetés rögzítése: a hangszintmérő a gombnyomáskor feloldott hangkörnyezetet használja (iPad/iPhone/Safari: mozog a sáv), érintésre újraébreszti"
},
{
"id": "c43c822964",
"at": "2026-12-12T13:57:57+01:00",
"msg": "Egymásra nyílt ablakok: az alsó ablak nem átlátszó"
},
{
"id": "0b6cba9403",
"at": "2026-12-12T12:55:28Z",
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
