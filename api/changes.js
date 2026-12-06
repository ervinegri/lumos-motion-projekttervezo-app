// Változásnapló (csak az Apps Script kérheti le a saját Google-tokenjével; az app az ügyvezetőnek adja tovább).
// A GitHub Action generálja – ne szerkeszd kézzel. A lista nem nyilvános: érzékeny részletek is lehetnek benne.
const ITEMS = [
{
"id": "36bfd07c29",
"at": "2026-12-06T08:22:41+01:00",
"msg": "Az ügyfél kérését rögzítő visszaküldés ügyfél-javításnak számít (nem belsőnek), és a címke azonnal megjelenik"
},
{
"id": "56d02a08a4",
"at": "2026-12-06T08:21:23+01:00",
"msg": "„Az ügyfél módosítást kér”: 50%-kal szélesebb ablak"
},
{
"id": "a84e04a0ec",
"at": "2026-12-06T08:19:53+01:00",
"msg": "„Az ügyfél módosítást kér” ablak: a formázó eszköztár rendesen jelenik meg (eddig szétesett, és a nyers mező is látszott)"
},
{
"id": "25654c6726",
"at": "2026-12-06T08:17:45+01:00",
"msg": "Videótábla: az oszlopfejlécek ▶ és ☑ ikonjai kikerültek"
},
{
"id": "233788acb8",
"at": "2026-12-05T23:45:14+01:00",
"msg": "Betöltéskor a gyorsítótárból nem a régi figyelmeztetések látszanak: „frissítés…”, amíg a friss adat meg nem jön"
},
{
"id": "c8ac4de453",
"at": "2026-12-05T23:14:11+01:00",
"msg": "Szakember: a lejárt leadási határidő a Beosztásaim fölött, a Figyelmeztetések dobozban (mint a vezetőnél) – a címke színe a régi"
},
{
"id": "3d8fde53d1",
"at": "2026-12-05T23:12:32+01:00",
"msg": "Szakember: a Beosztásaim fölül kikerült a „Mikor vagyok foglalt” sáv; lejárt leadási határidő élénkpiros jelzéssel"
},
{
"id": "bb5bf3802b",
"at": "2026-12-05T22:59:04+01:00",
"msg": "Egyes videók az ügyfél saját tárhelyére: videónként kapcsolható (📦 a videóablakban), a kártyán jelzés, leadáskor csak jelezni kell"
},
{
"id": "b302c2d3ad",
"at": "2026-12-05T22:54:29+01:00",
"msg": "Automatikus terepi beosztás: csak nyitott projektnél és mentetlen módosítás nélkül fut, és rögtön el is menti (nem jön „Mentetlen módosítások”)"
},
{
"id": "07034fa35f",
"at": "2026-12-05T22:53:07+01:00",
"msg": "Automatikus terepi beosztás javítása: csak a kiválasztott szolgáltatásra; a tévesen (ki nem választott feladatra, pl. kreatív kamerára) kiosztott szerepkör magától visszaáll"
},
{
"id": "dd095640a8",
"at": "2026-12-05T22:52:06+01:00",
"msg": "pCloud ikon: a pCloud saját (kék) ikonja a Google ikon-szolgáltatásán át (a pcloud.com/favicon.ico nem töltődött be)"
},
{
"id": "f9381a184d",
"at": "2026-12-05T22:46:48+01:00",
"msg": "Utómunka-felelős: az ügyfélnek szóló automatikus levél az ő nevében megy; pCloud ikon a ⚙️ menüben"
},
{
"id": "d77acbec8b",
"at": "2026-12-05T22:41:23+01:00",
"msg": "Sablon: az átadás módja (jóváhagyás típusa, címzett, utómunka-felelős, ügyfél saját tárhelye) is átmásolódik"
},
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
}
];
const allowed = require('./_auth.js');
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store'); res.setHeader('Content-Type', 'application/json');
  if (!(await allowed(req, res))) return;
  res.end(JSON.stringify({ items: ITEMS }));
};
module.exports.items = ITEMS;   // a gyors út (api/_gasrt.js) innen olvassa
