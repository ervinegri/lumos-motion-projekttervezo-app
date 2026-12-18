// Változásnapló (csak az Apps Script kérheti le a saját Google-tokenjével; az app az ügyvezetőnek adja tovább).
// A GitHub Action generálja – ne szerkeszd kézzel. A lista nem nyilvános: érzékeny részletek is lehetnek benne.
const ITEMS = [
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
},
{
"id": "bcfc405c61",
"at": "2026-12-18T11:00:11Z",
"msg": "Tagi kölcsön: a kártya összecsukható (az állapot megmarad); Takarékbank felismerése a számlaszámból (03-04, 03-06)"
},
{
"id": "68e94449c0",
"at": "2026-12-18T10:58:17Z",
"msg": "Banki tételek: részletekben fizetett számla (pl. nettó+ÁFA külön) nem kerül a számla nélküliek közé; Amazon hivatkozás, Apple Pay"
},
{
"id": "c087e0a0ea",
"at": "2026-12-18T10:57:10Z",
"msg": "Önkormányzati befizetések olvasható neve (iparűzési adó / bírság / késedelmi pótlék a számlaszámból)"
},
{
"id": "ad315b96f8",
"at": "2026-12-18T10:55:06Z",
"msg": "Utalás részletei: dupla mínusz javítva; MOL Limo átutalás olvasható neve"
},
{
"id": "863e1c225f",
"at": "2026-12-18T10:43:57Z",
"msg": "Vercel kártyás terhelés neve: Vercel Pro – a Projekttervező tárhelye"
},
{
"id": "3aa3d7fc65",
"at": "2026-12-18T10:13:50Z",
"msg": "Banki tétel elvetése/rögzítése frissítésbiztos: függő kérés a böngészőben, betöltéskor újraküldés"
},
{
"id": "f432372a69",
"at": "2026-12-18T10:06:16Z",
"msg": "Banki tétel elvetése a háttérben (nem kell várni)"
},
{
"id": "98401099c8",
"at": "2026-12-18T10:03:58Z",
"msg": "Banki kiadások: valódi számla ÁFA-ja (automatikus párosítás kártyás terheléssel), ÁFA-kulcs választó, Google Workspace / Apple név, Bolt 27%"
},
{
"id": "8ca78fe32f",
"at": "2026-12-18T09:57:39Z",
"msg": "Javítás: finance.js szintaxis (megjegyzés lezárása)"
},
{
"id": "f79ab9583f",
"at": "2026-12-18T09:57:13Z",
"msg": "Banki kiadások: a rögzített tétel nem jön vissza a listába; dátumos kártyás közlemény (Vercel, Adobe) értelmezése"
},
{
"id": "d938a7465a",
"at": "2026-12-18T09:55:19Z",
"msg": "Tagi kölcsön: két részletben érkezett utalás is párosul (7 290 000 + 10 000 = 7 300 000); a tábla kezdete előtti (2025-ös) utalások nem várnak rögzítésre"
},
{
"id": "b9cbc9713c",
"at": "2026-12-18T09:53:22Z",
"msg": "Banki kiadások: olvasható kártyás megnevezés (eredeti közlemény kattintásra), ÁFA-javaslat illetékre/biztosításra, Bolt taxi jelölés"
},
{
"id": "b0efb66e75",
"at": "2026-12-18T09:51:13Z",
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
