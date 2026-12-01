// Változásnapló (csak az Apps Script kérheti le a saját Google-tokenjével; az app az ügyvezetőnek adja tovább).
// A GitHub Action generálja – ne szerkeszd kézzel. A lista nem nyilvános: érzékeny részletek is lehetnek benne.
const ITEMS = [
{
"id": "3a8e524ebc",
"at": "2026-12-01T09:27:36+02:00",
"msg": "Foglalt napok: helyszíni beosztás napjára nem jelölhető foglaltság (felületen és a háttérben is)"
},
{
"id": "02a910aea4",
"at": "2026-12-01T09:25:19+02:00",
"msg": "Naptár: a foglalt napok az Utómunka szűrőnél is látszanak (eddig ott a lakat nyitva sem jelezte a kijelölést)"
},
{
"id": "757b848f0c",
"at": "2026-12-01T09:21:32+02:00",
"msg": "Foglalt napok (lakat): a hozzáadott / törölt napok egy hívásban, a szerver a saját soraiból számol – a törlés nem jön vissza; mentés jelzése, frissítés előtt figyelmeztetés"
},
{
"id": "f0cf62064d",
"at": "2026-12-01T08:15:17+01:00",
"msg": "Foglalt-sáv: nincs helyi menü és nem szürkül kattintásra; lakat nyitva hosszú nyomással csoportos kijelölés érintésen"
},
{
"id": "d00e6764c7",
"at": "2026-12-01T08:12:11+01:00",
"msg": "Naptár: a foglalt-sávra kattintva nem nyílik ablak"
},
{
"id": "7bbc898d9f",
"at": "2026-12-01T08:11:06+01:00",
"msg": "Foglalt napok: a súgó a 🔓 gombra utal (a 🚫 jel már nem az)"
},
{
"id": "677ee52f24",
"at": "2026-12-01T08:09:21+01:00",
"msg": "Naptár eszköztár: fix szélességű hónap-gombok – nézetváltáskor és hónapváltáskor semmi nem mozdul"
},
{
"id": "cf706b8681",
"at": "2026-12-01T08:07:34+01:00",
"msg": "Foglalt: több napos bejegyzés törlésekor egyértelmű a megerősítés (az egész bejegyzés törlődik; egy nap kivétele a Napok mezőben)"
},
{
"id": "5c8e7f5a6e",
"at": "2026-12-01T09:01:55+02:00",
"msg": "Naptár: gépen a munkaszűrő után a Foglalt napok gomb"
},
{
"id": "558e873e95",
"at": "2026-12-01T09:01:25+02:00",
"msg": "Naptár: a Foglalt napok gomb lakat-ikonnal (🔒 zárva, 🔓 nyitva)"
},
{
"id": "c64e37d6c0",
"at": "2026-12-01T08:14:10+02:00",
"msg": "Értesítésre koppintva a megfelelő oldal nyílik (pl. Mai teendők → Értékesítés, iOS-en is); a projektlista lehúzással frissíthető"
},
{
"id": "69341be4a9",
"at": "2026-12-01T08:09:14+02:00",
"msg": "Mai teendők értesítés: a szövegben nem ismétli a tárgyat (csak „Ma:” / „Lejárt:”, ha mindkettő van)"
},
{
"id": "a0b2c0080c",
"at": "2026-12-01T00:21:03+02:00",
"msg": "Naptár: a 🚫 lakatként működik – kinyitva a napokra koppintva azonnal foglalt / szabad, lezárva a szokásos naptár (nincs Mégse / Tovább)"
},
{
"id": "53404efd4a",
"at": "2026-12-01T00:10:32+02:00",
"msg": "Naptár kijelölő sáv: a Bejegyzések gomb kivéve"
},
{
"id": "9ece1f54ce",
"at": "2026-12-01T00:07:43+02:00",
"msg": "Naptár: a törlésre jelölt nap osztályneve ütközött a lista kuka-gombjával (keskeny doboz) – átnevezve"
},
{
"id": "1a0f37d36c",
"at": "2026-12-01T00:06:44+02:00",
"msg": "Naptár: törlésre jelölt napon nincs kuka a cellában"
},
{
"id": "a17ee9ed86",
"at": "2026-12-01T00:04:27+02:00",
"msg": "Naptár: kijelölő módban a már foglalt napra koppintva törölhető (részben is – a bejegyzés szétválik)"
},
{
"id": "3fdf45e2f8",
"at": "2026-12-01T00:03:10+02:00",
"msg": "Foglalt lista: az „Új bejegyzés” gomb kivéve (új foglaltság a naptárban jelölhető)"
},
{
"id": "58ef160b62",
"at": "2026-12-01T00:00:29+02:00",
"msg": "Naptár: a 🚫 gomb a hónapválasztó sorában (telefonon sem kerül új sorba)"
},
{
"id": "000789aac4",
"at": "2026-11-30T23:59:58+02:00",
"msg": "Telefon: a foglalt nap a cella piros csíkos hátterével és 🚫-lel látszik (a torzuló csík helyett)"
},
{
"id": "a9f2a1cf78",
"at": "2026-11-30T23:58:11+02:00",
"msg": "Foglalt vagyok: új bejegyzésnél a mentés gomb azonnal aktív (a megjegyzés nem kötelező)"
},
{
"id": "eff68d9382",
"at": "2026-11-30T23:54:42+02:00",
"msg": "Naptár: foglalt napok kijelölése – 🚫 gomb, majd koppintás a napokra, Tovább (a cellánkénti ikonok helyett)"
},
{
"id": "e9e5fd8d52",
"at": "2026-11-30T23:53:45+02:00",
"msg": "Naptár: a 🚫 gépen csak rámutatáskor látszik, telefonon a cellákban nincs – ott a kiválasztott nap alatt „Foglalt vagyok ezen a napon” gomb"
},
{
"id": "528db68796",
"at": "2026-11-30T23:51:21+02:00",
"msg": "Foglalt bejegyzés törlése: azonnal eltűnik (a háttér közben töröl), a már törölt bejegyzés nem ad hibát"
},
{
"id": "443f6dba9c",
"at": "2026-11-30T23:47:38+02:00",
"msg": "Telefon: egységesebb stábkártya-magasság (Meghívás / Előfoglalás csak ikon, kisebb munka-csipek)"
},
{
"id": "0d57da0df6",
"at": "2026-11-30T23:40:44+02:00",
"msg": "Naptár: foglaltság jelzése a nap jobb alsó sarkában lévő 🚫-lel (a húzásos kijelölés helyett)"
},
{
"id": "2b42ad6fce",
"at": "2026-11-30T21:56:58+01:00",
"msg": "Foglalt lista: a megjegyzés a dátum mellett, ugyanabban a sorban"
},
{
"id": "81d19ed212",
"at": "2026-11-30T22:56:37+02:00",
"msg": "Naptár: foglalt napok kijelölése közvetlenül a havi rácson (húzással; szakembernek egy kattintással is)"
},
{
"id": "fcf34b1b91",
"at": "2026-11-30T22:55:11+02:00",
"msg": "Naptár: a „nem ér rá” bejegyzés feltűnőbb (piros csíkos), az idővonalon is a saját stílusával"
}
];
const allowed = require('./_auth.js');
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store'); res.setHeader('Content-Type', 'application/json');
  if (!(await allowed(req, res))) return;
  res.end(JSON.stringify({ items: ITEMS }));
};
module.exports.items = ITEMS;   // a gyors út (api/_gasrt.js) innen olvassa
