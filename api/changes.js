// Változásnapló (csak az Apps Script kérheti le a saját Google-tokenjével; az app az ügyvezetőnek adja tovább).
// A GitHub Action generálja – ne szerkeszd kézzel. A lista nem nyilvános: érzékeny részletek is lehetnek benne.
const ITEMS = [
{
"id": "2de597db2b",
"at": "2026-12-05T22:39:02+01:00",
"msg": "Sablon: a számlázási beállítások is a háttérben másolódnak (termelési vezetőnél is); a név szerinti pénzügyi öröklés kivéve"
},
{
"id": "b8378a50a0",
"at": "2026-12-05T22:33:42+01:00",
"msg": "Terepi feladat: ha egyetlen szóba jöhető ember van a projekten, magától őt osztja be; a saját beosztásnál az eszközlista mindig bővíthető"
},
{
"id": "0c7d139d44",
"at": "2026-12-05T22:28:49+01:00",
"msg": "Felirat: pCloud-mappa beállításai"
},
{
"id": "e2a8627a3c",
"at": "2026-12-05T22:27:38+01:00",
"msg": "„Mit küldesz a vágónak?” ablak: két nagy, jól olvasható választás, apró súgó nélkül"
},
{
"id": "b05015bccc",
"at": "2026-12-05T22:20:01+01:00",
"msg": "Belső ellenőrzés: „Küldés a vágónak” előtt rákérdez – javítást kér (visszamegy a vágóhoz) vagy csak kérdez (marad ellenőrzésen)"
},
{
"id": "9adae9403d",
"at": "2026-12-05T22:17:00+01:00",
"msg": "⚙️ menü: a címzettek egymás alatt; a tárhely-pipa ugyanabból az állapotból, mint a fejléc jelzése"
},
{
"id": "e057dd3f7b",
"at": "2026-12-05T22:15:12+01:00",
"msg": "Belső ellenőrzés: a vágó a videóablakban újra beküldheti a javított változatot (📤 Javított változat beküldése), ha az ellenőrző üzenetben kért változtatást"
},
{
"id": "235264cdb3",
"at": "2026-12-05T22:10:22+01:00",
"msg": "Klónozott projekt: a projekt értéke, a termelői keret és az extrák az azonos ügyfél azonos nevű korábbi projektjéből jönnek (új projektnél és önjavítással a meglévőknél)"
},
{
"id": "d4bd585860",
"at": "2026-12-05T22:07:12+01:00",
"msg": "Belépés: a csengő / értesítés / push kérései nem tartják vissza a friss adat megjelenését (eddig 8–10 mp-ig a gyorsítótár látszott)"
},
{
"id": "30be24657d",
"at": "2026-12-05T22:03:34+01:00",
"msg": "Leadás az ügyfél tárhelyére: értesítést csak a projektfelelős kap (felelős nélkül a termelési vezető), az ügyvezető nem"
},
{
"id": "632f0a4037",
"at": "2026-12-05T21:59:42+01:00",
"msg": "Újdonság: leadás az ügyfél saját tárhelyére"
},
{
"id": "7899b2a753",
"at": "2026-12-05T21:57:25+01:00",
"msg": "Leadás az ügyfél saját tárhelyére: projekt-beállítás (⚙️), a vágó csak jelzi a leadást (link/megjegyzés opcionális), a kártya Jóváhagyva lesz, az ügyfél nem kap levelet, a vezetők értesítést kapnak"
},
{
"id": "2f1ad9deff",
"at": "2026-12-04T22:05:24+01:00",
"msg": "Szolgáltatások (lezajlott rendezvény): a „Helyszínen kért feladat rögzítése” gomb és a magyarázó sor kikerült – a feloldás a fő lakattal"
},
{
"id": "05f004d172",
"at": "2026-12-04T22:04:22+01:00",
"msg": "Szolgáltatások: az „utólagos rögzítés” címke kikerült"
},
{
"id": "6068a2fd54",
"at": "2026-12-04T22:02:22+01:00",
"msg": "Stábkártya: a „Még nincs nála eszköz” felirat kikerült"
},
{
"id": "6a58043c33",
"at": "2026-12-04T22:01:31+01:00",
"msg": "Kinek menjen a kész videó: minden cím pipálható, új címzett a + gombbal"
},
{
"id": "68a53030f4",
"at": "2026-12-04T22:00:59+01:00",
"msg": "Kártya törlése: piros hátterű ×"
},
{
"id": "d543ddf32b",
"at": "2026-12-04T21:59:03+01:00",
"msg": "Háttér: az ügyvezető / termelési vezető bárki kártyáját mozgathatja az utómunka oszlopai között"
},
{
"id": "746f1a954b",
"at": "2026-12-04T21:56:58+01:00",
"msg": "Kártyák törlése bármelyik oszlopból (törlés módban): a darabszám csökken, a későbbi azonos típusú videók előrelépnek (vágó-hozzárendeléssel együtt)"
},
{
"id": "780c97c282",
"at": "2026-12-04T21:54:47+01:00",
"msg": "Vágói visszajelzés: a nem vágó szakember (operatőr) is látja, külön sávban"
},
{
"id": "157ad8a779",
"at": "2026-12-04T21:54:31+01:00",
"msg": "Vágói visszajelzés a forgatásról: az Utómunka szakaszba került (vezetői és szakember-nézet)"
},
{
"id": "81fc846a97",
"at": "2026-12-04T21:53:08+01:00",
"msg": "Szakember Utómunka szekció: a terepi felvételek kikerültek"
},
{
"id": "14953f31ba",
"at": "2026-12-04T21:50:28+01:00",
"msg": "Szakember-nézet: az Utómunka és a saját kanban egy szekcióban (határidő + terepi felvételek + tábla)"
},
{
"id": "e63c81fc15",
"at": "2026-12-04T21:48:36+01:00",
"msg": "Szakember-nézet: a Stáb és eszközök a saját kanban fölé került"
},
{
"id": "38bdfbcbdd",
"at": "2026-12-04T21:45:17+01:00",
"msg": "Utómunka mindenhol csak a videótáblán: a stábkártyákról (vezetői és szakember-nézetben is) kikerült az Elkészítendő munkák és a vágói szerep"
},
{
"id": "4f85c9e8a7",
"at": "2026-12-04T21:41:47+01:00",
"msg": "Eszköz húzása: érvényes hely nélkül elengedve a sor láthatóan visszacsúszik"
},
{
"id": "f3459c4bd8",
"at": "2026-12-04T21:39:44+01:00",
"msg": "Eszközök: a saját kártya üres részére húzva a lista végére kerül"
},
{
"id": "8b4fde1b16",
"at": "2026-12-04T21:39:02+01:00",
"msg": "Eszközök húzása: a sor már elengedés előtt a helyére csúszik (élő előnézet)"
}
];
const allowed = require('./_auth.js');
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store'); res.setHeader('Content-Type', 'application/json');
  if (!(await allowed(req, res))) return;
  res.end(JSON.stringify({ items: ITEMS }));
};
module.exports.items = ITEMS;   // a gyors út (api/_gasrt.js) innen olvassa
