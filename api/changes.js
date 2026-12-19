// Változásnapló (csak az Apps Script kérheti le a saját Google-tokenjével; az app az ügyvezetőnek adja tovább).
// A GitHub Action generálja – ne szerkeszd kézzel. A lista nem nyilvános: érzékeny részletek is lehetnek benne.
const ITEMS = [
{
"id": "11acad2ebd",
"at": "2026-12-19T07:40:00Z",
"msg": "pCloud: a kézi projektmappák összefésülése folyamatosan (átnevezéskor és éjjelente), a megosztott mappa marad"
},
{
"id": "fcb9831b7f",
"at": "2026-12-19T07:39:40Z",
"msg": "Kiküldés: a ⚙️ Címzett összes címe kiválasztható (és be van pipálva)"
},
{
"id": "ef0fcb3ac0",
"at": "2026-12-19T07:37:37Z",
"msg": "Ügyfélportál: a javítás alatti videók lejátszója előre tölt, újranyitáskor nem tölt újra"
},
{
"id": "625065b433",
"at": "2026-12-19T07:34:21Z",
"msg": "Fizetések: a táblázat gépen középre kerül"
},
{
"id": "1ea422f058",
"at": "2026-12-19T07:33:03Z",
"msg": "Bérkalkulátor: a százalékmező a szám hosszához igazodik, nem vágja le"
},
{
"id": "bafd016016",
"at": "2026-12-18T22:16:06Z",
"msg": "Ügyfél-emlékeztető: felár mondat a javítási határidő után (HU + EN)"
},
{
"id": "7ed86a17d0",
"at": "2026-12-18T22:11:52Z",
"msg": "Kiküldött levél visszanézése: a helyes projekt videóját kérdezi (a videó-azonosító projektenként ismétlődik)"
},
{
"id": "09885db434",
"at": "2026-12-18T22:07:32Z",
"msg": "Új verzió sáv: a „Mi változott?” lista előtöltődik, kattintásra azonnal látszik"
},
{
"id": "ac531b21a3",
"at": "2026-12-18T22:03:45Z",
"msg": "Jóváhagyási emlékeztető: a kiküldött levél visszanézhető a bejegyzés alatt; a visszanézésben nincs aláírás"
},
{
"id": "99d3d1ce2e",
"at": "2026-12-18T21:54:19Z",
"msg": "Stábkártya: a fogaskerék a név sorának közepén"
},
{
"id": "b85546b037",
"at": "2026-12-18T21:40:41Z",
"msg": "Termelési vezető: a Díjak összesen és a keret dobozai gépelés közben is helyesen frissülnek"
},
{
"id": "a8aa008352",
"at": "2026-12-18T20:55:42Z",
"msg": "Videóablak: a Hozzászólás küldése gomb a szövegdoboz alá, jobbra kerül"
},
{
"id": "89fa58f411",
"at": "2026-12-18T20:54:31Z",
"msg": "Javításszám: csak az ügyfélnek elküldött változatok visszadobása számít"
},
{
"id": "c90de7e7ed",
"at": "2026-12-18T20:52:25Z",
"msg": "Javításszám: a belső visszadobás csak az ügyfélnek küldött első változat után számít"
},
{
"id": "e96f491a29",
"at": "2026-12-18T20:48:33Z",
"msg": "Jóváhagyó oldal (portál): módosításkérésnél nem esik szét – Változatok a videó alatt, a jobb oszlop kifér az ablakban"
},
{
"id": "d1db6c6caf",
"at": "2026-12-18T21:46:44+01:00",
"msg": "Részletek: azonnali pipa a szerkesztett mezőknél mentéskor; csúszó fül-kiemelés (menü és alfülek); jóváhagyáskor zölddel telő pipa; portál frissítéskor azonnal a legutóbbi tábla (nincs töltési váz)"
},
{
"id": "343ca5f4de",
"at": "2026-12-18T20:43:18Z",
"msg": "Új projekt ne ugorjon magától a Helyszíni munkára; visszahúzható a Tervezésre"
},
{
"id": "a20e70276e",
"at": "2026-12-18T21:37:54+01:00",
"msg": "Apró részletek: benyomódó gombok; csillogó töltési vázak a „Betöltés…” helyett (app, ügyfélportál, jóváhagyó oldal); telefonon a jóváhagyás gombjai lent rögzítve; „elküldve” visszajelzésnél kis papírrepülő"
},
{
"id": "9d8c114fe1",
"at": "2026-12-18T20:13:17Z",
"msg": "Új verzió sáv: rendezett elrendezés, látható „Mi változott?” és fehér Frissítés gomb"
},
{
"id": "86291a450b",
"at": "2026-12-18T20:01:02Z",
"msg": "Időkódos hozzászólás: a sor szövege is formázva (megjelölés színe, félkövér) – nem nyers [color]/** jelölés"
},
{
"id": "d3a62e30d8",
"at": "2026-12-18T19:53:02+01:00",
"msg": "Meghívó: fotósnak (vagy fotózás projektnél) „📷 Fotózás”, nem „Forgatás”"
},
{
"id": "eb8dc012b5",
"at": "2026-12-18T19:43:52+01:00",
"msg": "Tagi kölcsön: banki utalás rögzítése azonnal (nincs megerősítő ablak, a sor rögtön a táblában, mentés a háttérben, hibánál visszaáll); pénzügyi táblázat telefonon: a feladat és az eszköz oszlop nem szűkül össze, a szöveg nem lóg át"
},
{
"id": "993e10ed06",
"at": "2026-12-18T14:23:44Z",
"msg": "Utómunka-tábla: a javításszám a belső visszadobást is számolja"
},
{
"id": "969f07b2b5",
"at": "2026-12-18T14:21:19Z",
"msg": "Új ügyfél a projektből: az űrlapon beírt kapcsolattartó, telefon és e-mail átkerül"
},
{
"id": "b7e0837bca",
"at": "2026-12-18T11:20:04Z",
"msg": "Jóváhagyó oldal: a Vissza gomb saját sávban (nem takarja a logót), a Változatok sor mindig kifér"
},
{
"id": "2a9d8319a1",
"at": "2026-12-18T11:16:10Z",
"msg": "Ügyfélportál: a névgomb ember-ikont és lenyíló nyilat kap, nyitva felfelé fordul – látszik, hogy menü van alatta"
},
{
"id": "f8cc1058eb",
"at": "2026-12-18T11:10:32Z",
"msg": "Banki kiadások: a havi fix tétel részét képező kártyás terhelés magától elvetve (név + összeg, tanulható kereskedő → fix), kézi „havi fix része” gomb"
},
{
"id": "a30a800eb8",
"at": "2026-12-18T11:05:32Z",
"msg": "Bevétel és kiadás: dátum a kiadástáblában, automatikus rezsi-szabály banki tételekre, bankköltség ÁFA-mentes, Bolt-fuvar neve csak „Bolt taxi”"
},
{
"id": "1a1745b4b0",
"at": "2026-12-18T11:02:40Z",
"msg": "Tagi kölcsön: összecsukáskor a fejléc a kurzor alatt marad (nem ugrik el a nézet)"
}
];
const allowed = require('./_auth.js');
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store'); res.setHeader('Content-Type', 'application/json');
  if (!(await allowed(req, res))) return;
  res.end(JSON.stringify({ items: ITEMS }));
};
module.exports.items = ITEMS;   // a gyors út (api/_gasrt.js) innen olvassa
