// Változásnapló (csak az Apps Script kérheti le a saját Google-tokenjével; az app az ügyvezetőnek adja tovább).
// A GitHub Action generálja – ne szerkeszd kézzel. A lista nem nyilvános: érzékeny részletek is lehetnek benne.
const ITEMS = [
{
"id": "0df7350633",
"at": "2026-11-29T14:58:56+02:00",
"msg": "Értékelés-emlékeztető figyelmeztetés: érthetőbb szöveg (a projekt neve nem ismétlődik), és egy kattintással küldhető az emlékeztető"
},
{
"id": "526ac8191d",
"at": "2026-11-29T14:54:46+02:00",
"msg": "Kiküldött nyersanyag-levél: a küldő rendes (formázott, képes) aláírásával jelenik meg"
},
{
"id": "7ea861a4ce",
"at": "2026-11-29T14:53:11+02:00",
"msg": "Kiküldött nyersanyag-levél: szép, olvasható megjelenítés (fejléc, bekezdések, felsorolás, linkek, halvány aláírás, magyar dátum)"
},
{
"id": "f5b113197b",
"at": "2026-11-29T14:50:58+02:00",
"msg": "Hozzászólás: formázott szerkesztő (mint a jóváhagyó oldalon), az időkódok kék címkék; bezáráskor nem küldi el a beírt szöveget (piszkozat marad)"
},
{
"id": "a661551640",
"at": "2026-11-29T14:41:56+02:00",
"msg": "Nyersanyag „E-mail” gomb: megmutatja a kiküldött levelet; kézi kipipálásnál ezt mondja, és innen elküldhető a levél a vágónak; javított keresés a régi leveleknél"
},
{
"id": "e75a45bc4b",
"at": "2026-11-29T14:28:54+02:00",
"msg": "Az ügyfél módosításkérésének levele is „Kérlek, javítsd:” tárgyú"
},
{
"id": "a89a5afbfa",
"at": "2026-11-29T14:26:27+02:00",
"msg": "Levél tárgya: „Kérlek, javítsd:”"
},
{
"id": "60c796719e",
"at": "2026-11-29T14:23:42+02:00",
"msg": "Hozzászólás-szövegdoboz: a félkövér, dőlt, aláhúzott, áthúzott és színes szöveg írás közben is látszik; levél tárgya: „Javítani kell:”"
},
{
"id": "660d8c496d",
"at": "2026-11-29T14:20:13+02:00",
"msg": "Feltöltés indítása gyorsabb: a mappa azonosítója gyorsítótárban, a tartalék munkamenet csak szükség esetén nyílik"
},
{
"id": "5ecf847926",
"at": "2026-11-29T14:19:33+02:00",
"msg": "Feltöltés: nem ugrál a szöveg (egyforma széles számjegyek, rögzített szélesség, rövidebb felirat)"
},
{
"id": "83c3a739d5",
"at": "2026-11-29T14:16:42+02:00",
"msg": "CSP: a böngésző feltölthet a Google Drive feltöltési címére (a közvetlen feltöltést eddig a tartalombiztonsági szabály tiltotta)"
},
{
"id": "2692cab325",
"at": "2026-11-29T14:10:01+02:00",
"msg": "Feltöltés: a tartalék út okának kiírása (hibakereséshez)"
},
{
"id": "5036c3864a",
"at": "2026-11-29T14:08:54+02:00",
"msg": "Feltöltés: lépésenkénti állapot (indítás / kapcsolódás / feltöltés)"
},
{
"id": "4ee28ec2f5",
"at": "2026-11-29T14:07:14+02:00",
"msg": "Feltöltés: látszik a sebesség és ha a tartalék (darabolós) út fut"
},
{
"id": "b13cf5b486",
"at": "2026-11-29T14:00:37+02:00",
"msg": "Fájlfeltöltés közvetlenül a böngészőből a Google Drive-ba (valós folyamatjelzés, sokkal gyorsabb); ha nem megy, marad a darabolós út"
},
{
"id": "ef6d85d31f",
"at": "2026-11-29T13:51:03+02:00",
"msg": "Belső ellenőrzésre váró videók: jelölés a projekt sorában, a fül piros számára kattintva a lista odaugrik"
},
{
"id": "47d63569f4",
"at": "2026-11-29T13:44:27+02:00",
"msg": "Szerződések (keretszerződés is) mindig a küldő saját címéről, minden más belső levél az info@-ról"
},
{
"id": "a8b9e96aaf",
"at": "2026-11-29T13:39:26+02:00",
"msg": "Belső levelek: a nyersanyag-feltöltés és a videóleadás értesítője is az info@ címről"
},
{
"id": "5d80cc13ee",
"at": "2026-11-29T13:33:30+02:00",
"msg": "Beállítások: belső feladó (info@) állapota és próbalevél gomb"
},
{
"id": "042ce91179",
"at": "2026-11-29T13:26:13+02:00",
"msg": "Belső levelek: Ervin belső levelei is az info@ címről, csak más saját céges címmel küldőknél (Dávid) marad a saját cím"
},
{
"id": "4f0abd5645",
"at": "2026-11-29T13:24:00+02:00",
"msg": "Belső levelek az info@lumosmotion.com címről (ha „Küldés másként” címként be van állítva); saját céges címmel küldőknél és ügyfélleveleknél marad a régi"
},
{
"id": "2a95f19671",
"at": "2026-11-29T13:10:15+02:00",
"msg": "Szakember által indított levelek (ellenőrzésre küldés, hozzászólás, instrukció, vállalás / visszamondás): a feladó neve a küldő, a válasz hozzá megy"
},
{
"id": "83ee65f851",
"at": "2026-11-29T13:01:15+02:00",
"msg": "Meglévő / kézi bizonylat: elküldhető a vevőnek a Lumos címéről, csatolt PDF-fel (pl. Egri Ervin E.V. számlája) – a kiállítás ablakában megadott cím és szándék átjön"
}
];
const allowed = require('./_auth.js');
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store'); res.setHeader('Content-Type', 'application/json');
  if (!(await allowed(req, res))) return;
  res.end(JSON.stringify({ items: ITEMS }));
};
module.exports.items = ITEMS;   // a gyors út (api/_gasrt.js) innen olvassa
