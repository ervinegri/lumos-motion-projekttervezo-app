// Változásnapló (csak az Apps Script kérheti le a saját Google-tokenjével; az app az ügyvezetőnek adja tovább).
// A GitHub Action generálja – ne szerkeszd kézzel. A lista nem nyilvános: érzékeny részletek is lehetnek benne.
const ITEMS = [
{
"id": "ff74f178ab",
"at": "2026-11-30T20:56:07+02:00",
"msg": "„Nem ér rá” – univerzális (más munka, szabadság, betegség, egyéb); az új bejegyzés ablaka nem tűnik el"
},
{
"id": "6ac1911dde",
"at": "2026-11-30T20:54:53+02:00",
"msg": "Szabadság: szakember-nézetben is beírható (a nézett szakemberé lesz)"
},
{
"id": "d6b63d39e6",
"at": "2026-11-30T20:54:25+02:00",
"msg": "Szabadság: „Jóváhagyás nem kell” szöveg törölve"
},
{
"id": "e2e298e0bd",
"at": "2026-11-30T20:50:44+02:00",
"msg": "Aftermovie → kreatív kamera automatikusan; nem helyszíni munkatársra húzott eszköz az eredeti gazdájánál marad"
},
{
"id": "fe99ef832c",
"at": "2026-11-30T20:42:00+02:00",
"msg": "Szabadság: a munkatársak beírhatják a nem elérhető napjaikat (közös Google Naptár, vezetői értesítés, jelzés a beosztásnál és a naptárban)"
},
{
"id": "bad66552fe",
"at": "2026-11-30T20:29:12+02:00",
"msg": "Munkatárs-kártya fogaskerék: a súgó csak „Beállítások”"
},
{
"id": "ed4909cd08",
"at": "2026-11-30T20:26:51+02:00",
"msg": "Interjúsarok videók kiválasztásakor az Interjúsarok felvétel is bekerül (rögzítés kell a vágáshoz)"
},
{
"id": "026ba7cd45",
"at": "2026-11-30T20:25:10+02:00",
"msg": "Helyszíni értékesítő / Értékesítő szerepre csak az értékesítők választhatók"
},
{
"id": "8479f27959",
"at": "2026-11-30T20:16:21+02:00",
"msg": "Key Account Manager: csak az választható, akinek ez a szerepköre (Ervin, Dávid)"
},
{
"id": "1bbbbaaec2",
"at": "2026-11-30T20:15:15+02:00",
"msg": "Zárolt mezők: sima szélek (halvány keret, a háttér a kereten belül)"
},
{
"id": "830853240f",
"at": "2026-11-30T20:11:27+02:00",
"msg": "Végszámla kártya: közös számlánál a projektre jutó részt veti össze a projekt értékével (nincs téves eltérés-jelzés)"
},
{
"id": "3e058ad363",
"at": "2026-11-30T20:10:52+02:00",
"msg": "Hatékonyság %: mindig egy tizedes (38,0)"
},
{
"id": "02f5a2370f",
"at": "2026-11-30T20:10:42+02:00",
"msg": "Hatékonyság %: egy tizedes"
},
{
"id": "97f8f83089",
"at": "2026-11-30T20:09:03+02:00",
"msg": "SÜRGŐS javítás: pctFmt már létezett (views-penzugy-vagas.js) – a kétszeres const miatt a projektnézet nem töltődött be; az új neve pctInFmt"
},
{
"id": "7eec9c53c1",
"at": "2026-11-30T20:07:44+02:00",
"msg": "Hatékonyság % két tizedessel (pl. 37,96); díjtáblázat: a kurzor villogása nem rontja a betűket (külön rajzolt dobozok)"
},
{
"id": "9b8b40d7b6",
"at": "2026-11-30T20:05:11+02:00",
"msg": "Díjtáblázat: nem görgethető vízszintesen (az elrejtett oszlop nem számít a szélességbe)"
},
{
"id": "320c5cef87",
"at": "2026-11-30T20:04:52+02:00",
"msg": "Összeg-mezők: Enterre / kilépéskor akkor is kiszámolja, ha a számolás már a mezőben volt (visszatöltött piszkozat, újratöltés)"
},
{
"id": "77babb6bd1",
"at": "2026-11-30T20:04:14+02:00",
"msg": "Díjtáblázat: nincs kuka és díjcsökkentés-gomb a nevek mellett (a stábkártyán elérhetők); az Eszközbérlés oszlop elrejtve"
},
{
"id": "3cd2714b7d",
"at": "2026-11-30T20:03:04+02:00",
"msg": "Összeg-mezők számolása: saját számoló (a CSP tiltja a Function/eval-t, ezért élesben minden számolás hibát adott)"
},
{
"id": "08a35f4d42",
"at": "2026-11-30T20:00:56+02:00",
"msg": "Összeg-mezők számolása: bármilyen szóköz (nem törő, keskeny ezres tagoló) mellett is számol (pl. 433 300+37 300)"
},
{
"id": "7b69c8a1e2",
"at": "2026-11-30T19:59:43+02:00",
"msg": "Összeg-mezők számolása: üres mezőnél nincs hibaüzenet, a végén maradt műveleti jel nem hiba, 400e/400k/1,2M is jó; hibás kifejezésnél a beírt szöveg megmarad (piros keret)"
},
{
"id": "384c0bd4ad",
"at": "2026-11-30T19:33:54+02:00",
"msg": "Munkatárs-kártya: a Meghívás gomb a névvel egy sorban (ha elfér)"
},
{
"id": "459772b03c",
"at": "2026-11-30T19:30:16+02:00",
"msg": "Kereshető legördülő: kattintásra mindig a teljes lista gördül le (csak a gépelés szűr)"
},
{
"id": "ee3f4af5be",
"at": "2026-11-30T19:26:55+02:00",
"msg": "Előfoglalt projekt: a „— nincs —” választható a listában (a párosítás levehető)"
},
{
"id": "d6f95fdfc4",
"at": "2026-11-30T19:25:35+02:00",
"msg": "Kereshető legördülő: üres mezőnél nincs előre kijelölt elem – az Enter nem választja csendben az elsőt (pl. Előfoglalt projekt rossz párosítás)"
},
{
"id": "0fce1eb7d2",
"at": "2026-11-30T18:45:40+02:00",
"msg": "Munkatárs-kártya javítás: a név nem szűkül betűoszloppá; a meghívás-jelző/gombok ha nem férnek, a név alá törnek"
},
{
"id": "598c12b5fa",
"at": "2026-11-30T18:44:35+02:00",
"msg": "Videók közti lapozó: látható (világos) a verzióváltó sorában, fix méret; a sor görgetéskor fent marad"
},
{
"id": "a53f2e7986",
"at": "2026-11-30T16:01:25+01:00",
"msg": "Videó hozzászólások szövege telefonon is kijelölhető"
},
{
"id": "a5b4747618",
"at": "2026-11-30T16:54:30+02:00",
"msg": "Videók közti lapozó: a hozzászólás-oszlop része (verzióváltó sora), így újrarajzoláskor sem tűnik el; „Mind jóváhagyása” a cím mellett"
}
];
const allowed = require('./_auth.js');
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store'); res.setHeader('Content-Type', 'application/json');
  if (!(await allowed(req, res))) return;
  res.end(JSON.stringify({ items: ITEMS }));
};
module.exports.items = ITEMS;   // a gyors út (api/_gasrt.js) innen olvassa
