// Változásnapló (csak az Apps Script kérheti le a saját Google-tokenjével; az app az ügyvezetőnek adja tovább).
// A GitHub Action generálja – ne szerkeszd kézzel. A lista nem nyilvános: érzékeny részletek is lehetnek benne.
const ITEMS = [
{
"id": "6187822390",
"at": "2026-11-29T22:44:50+02:00",
"msg": "Fizetős (3.+) javítási kör: a levélben teendő (árajánlat), a vágó csak elfogadás után kap levelet; zárolt alapadatoknál a jegyzet sem írható"
},
{
"id": "f4e2927e85",
"at": "2026-11-29T22:38:35+02:00",
"msg": "Jóváhagyó oldal: a 3. és további javítási körnél „hamarosan jelentkezünk az ajánlattal”"
},
{
"id": "cd5dec107a",
"at": "2026-11-29T21:23:20+02:00",
"msg": "Videóablak: kártyáról megnyitva az oszlop többi videója között is lapozható (‹ ›)"
},
{
"id": "bab9c35fda",
"at": "2026-11-29T21:22:27+02:00",
"msg": "Kanban-kártya: a „Videó megtekintése” gomb kikerült (a kártyára kattintva nyílik)"
},
{
"id": "0404940aee",
"at": "2026-11-29T21:13:03+02:00",
"msg": "Kész lépés: nagyobb „📷 Fotók megnyitása” gomb"
},
{
"id": "d45010fb6f",
"at": "2026-11-29T21:12:46+02:00",
"msg": "Szerződés-kártya: a fájl linkje és az „⬆️ Új” feltöltés egy sorban"
},
{
"id": "6f193f76da",
"at": "2026-11-29T21:12:13+02:00",
"msg": "Fotók megnyitása: a „Kész” lépésgombon (📷 Fotók), nem a kanban-kártyán"
},
{
"id": "9ce4a84fbe",
"at": "2026-11-29T21:11:41+02:00",
"msg": "TIG: projekt szerint választunk (kereshető lista); az ügyfél és a hónap a projektből jön, a hónap többi projektje bejelölhető"
},
{
"id": "ab1462e5ee",
"at": "2026-11-29T21:10:22+02:00",
"msg": "Kanban-kártya: „▶️ Videó megtekintése” gomb az ellenőrzésre küldött, leadott és jóváhagyott videóknál (lezárt projektben is)"
},
{
"id": "a81187a4c1",
"at": "2026-11-29T21:07:59+02:00",
"msg": "Szerződés-tábla: azonos szerződés-állapotú projektek (pl. mind „Nem kell”) egy kártyán; a jelölés mindegyikre vonatkozik"
},
{
"id": "424afb17ce",
"at": "2026-11-29T21:07:16+02:00",
"msg": "Szerződés-tábla: a cégnév kattintható (ügyfél adatai), a projekt alól kikerült (redundáns)"
},
{
"id": "de4a39a922",
"at": "2026-11-29T21:05:24+02:00",
"msg": "Közös foglaló összevonása: tesztkörnyezetben is futó ellenőrzés (invPids)"
},
{
"id": "9ffb538559",
"at": "2026-11-29T21:05:05+02:00",
"msg": "Közös foglalószámla: egyetlen összevont kártya a projekteken át (mint a közös végszámlánál)"
},
{
"id": "17a20f1050",
"at": "2026-11-29T21:02:40+02:00",
"msg": "Kézi bizonylat feltöltése: ha a szám már szerepel egy másik projektnél, közös számla lesz (nem hiba)"
},
{
"id": "e9615b7782",
"at": "2026-11-29T21:02:11+02:00",
"msg": "Meglévő számla hozzárendelése: az appban már rögzített (pl. Egri Ervin E.V.) számlát is megtalálja, és közössé teszi"
},
{
"id": "cea29c979a",
"at": "2026-11-29T20:57:26+02:00",
"msg": "Kézi számla sztornója: a helyettesítő számla átveszi a sztornózott összes projektjét (közös számlánál)"
},
{
"id": "8c34cf20c8",
"at": "2026-11-29T20:53:29+02:00",
"msg": "Máshol (pl. Egri Ervin E.V.) kiállított számla sztornója: Opciók → Sztornó; a helyette rögzített számla lesz az érvényes, vagy rögzíthető az új"
},
{
"id": "db1b49d5af",
"at": "2026-11-29T20:45:53+02:00",
"msg": "Kifizetések frissítése: telefonon a gomb nem szélesedik (csak a forgó jel), nem tördel új sorba"
},
{
"id": "44a1a6d8ea",
"at": "2026-11-29T20:43:08+02:00",
"msg": "Telefon, Pénzügyek: 1. sor szerződött érték + levonások, 2. sor levonások után + termelés"
},
{
"id": "7896a87671",
"at": "2026-11-29T20:41:37+02:00",
"msg": "Telefon: Pénzügyek erősen tömörítve (érték és levonás utáni összeg egymás mellett, kisebb kártyák és mezők)"
},
{
"id": "b92fe2215d",
"at": "2026-11-29T20:39:44+02:00",
"msg": "Telefon: az utómunka-/stáb-instrukciók doboza a képernyő széléig, buborék nélkül"
},
{
"id": "8c4b2e1712",
"at": "2026-11-29T20:37:22+02:00",
"msg": "Telefon: a projekt kanbanja a képernyő széléig ér (a görgető doboz kapta a szélességet)"
},
{
"id": "9153b21771",
"at": "2026-11-29T20:35:11+02:00",
"msg": "Indítóképernyő logó nélkül (a logó csak egyszer jelenik meg, a telefon indítóképén)"
},
{
"id": "8996230b82",
"at": "2026-11-29T20:34:44+02:00",
"msg": "Telefon: a kanban a képernyő széléig ér"
},
{
"id": "955a396051",
"at": "2026-11-29T20:33:11+02:00",
"msg": "Indítóképernyő: eltolás nélkül – az iOS az indítóképet is a tartalomterületbe illeszti, így a két logó pontosan fedi egymást"
},
{
"id": "ece8fe6451",
"at": "2026-11-29T20:31:04+02:00",
"msg": "Sötét mód: az indítóképernyő is sötét (az app sajátja a beállítást követi; a telefon indítóképe a rendszer sötét módját)"
},
{
"id": "135a98749b",
"at": "2026-11-29T19:58:40+02:00",
"msg": "Belső ellenőrzésre váró videó: érthető figyelmeztetés „▶️ Megnézem” gombbal; a fül piros száma ide visz"
},
{
"id": "469155a714",
"at": "2026-11-29T19:55:39+02:00",
"msg": "Figyelmeztetések telefonon tömörebben (ikon és szöveg egy sorban, kis gombok, rövidebb szöveg)"
},
{
"id": "5ace2bb0c5",
"at": "2026-11-29T19:55:03+02:00",
"msg": "Telefonos indítás: az app indítóképernyőjének logója ugyanakkora és ugyanott van, mint a rendszer indítóképén (nem villan fel nagyobban)"
}
];
const allowed = require('./_auth.js');
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store'); res.setHeader('Content-Type', 'application/json');
  if (!(await allowed(req, res))) return;
  res.end(JSON.stringify({ items: ITEMS }));
};
module.exports.items = ITEMS;   // a gyors út (api/_gasrt.js) innen olvassa
