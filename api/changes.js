// Változásnapló (csak az Apps Script kérheti le a saját Google-tokenjével; az app az ügyvezetőnek adja tovább).
// A GitHub Action generálja – ne szerkeszd kézzel. A lista nem nyilvános: érzékeny részletek is lehetnek benne.
const ITEMS = [
{
"id": "bbbed9e0e9",
"at": "2026-12-03T08:36:46+01:00",
"msg": "teszt: a kész pCloud-feltöltések eredménye a takarításig megmarad"
},
{
"id": "41c8f8119c",
"at": "2026-12-03T08:36:28+01:00",
"msg": "pCloud: ismételt lezárás ugyanazt a linket adja (nem 'lezárult' hiba); mobilon a modál gombjai alul"
},
{
"id": "864c7b3830",
"at": "2026-12-03T08:14:35+01:00",
"msg": "pCloud-feltöltés: kétszer vastagabb sáv; a kezdeti szakaszok külön kiírva (előkészítés / kapcsolódás), a sebesség hamarabb látszik"
},
{
"id": "1510e77ee4",
"at": "2026-12-03T08:12:15+01:00",
"msg": "pCloud-feltöltés: a 🗑 törlés mindig látszik a feltöltött fájlnál (újranyitott ablakban is – név alapján keresi meg)"
},
{
"id": "48a9c9e12b",
"at": "2026-12-03T08:03:32+01:00",
"msg": "pCloud-feltöltés: a sáv folyamatosan, animálva nő (a kártyát nem rajzolja újra)"
},
{
"id": "8dafec676f",
"at": "2026-12-03T07:59:54+01:00",
"msg": "pCloud-feltöltés: modern folyamatkártya (ikon, nagy százalék, csillogó sáv, sebesség, hátralévő idő) és sikerkártya; a frissen feltöltött fájl törölhető (🗑 – a pCloudról is, a link mező kiürül)"
},
{
"id": "a11de5cfca",
"at": "2026-12-03T07:39:29+01:00",
"msg": "Csak fotós munkánál nincs nyersanyag-feltöltés és „vágó nem tudja elkezdeni” figyelmeztetés"
},
{
"id": "a23c59bc79",
"at": "2026-12-03T07:34:17+01:00",
"msg": "Számlaablak: Vevő neve + E-mail, Település + Cím egy sorban"
},
{
"id": "5f2809a944",
"at": "2026-12-02T22:14:14+01:00",
"msg": "Pénzügyi kapcsolattartó: titulus mező"
},
{
"id": "e38414a50b",
"at": "2026-12-02T22:11:50+01:00",
"msg": "Ügyfél: választható pénzügyi kapcsolattartó (név, e-mail, telefon) – a számlák alapból az ő e-mail-címére mennek"
},
{
"id": "9a0609512f",
"at": "2026-12-02T22:10:11+01:00",
"msg": "Számla: érthetőbb e-mail-küldés (Elküldjük a vevőnek → Ki küldje: mi a saját nevedben / a számlázz.hu, magyarázattal)"
},
{
"id": "268f4bb5bc",
"at": "2026-12-02T21:55:21+01:00",
"msg": "Gyors út (Vercel): az adatcsomag-gyorsítótár nem a példány saját memóriájából jön – a máshol mentett változás (törlés, utómunka-felelős, foglalt nap) azonnal látszik, nem jön vissza a régi adat"
},
{
"id": "febe9b3bb2",
"at": "2026-12-02T21:35:26+01:00",
"msg": "A vezető a jóváhagyásra váró / jóváhagyott videó linkjét is cserélheti (pl. elfogyott a pCloud forgalmi kerete) – nem új verzió, csak új hely"
},
{
"id": "2a34587202",
"at": "2026-12-02T21:34:04+01:00",
"msg": "Értékelés kérése után a videótábla is frissül (az Értékelés kártya a kiküldött állapotot mutatja)"
},
{
"id": "68173a4cd8",
"at": "2026-12-02T21:32:13+01:00",
"msg": "Telefon, ablak alja: két mellékgombnál első sorban a mellékgombok, alatta Mégse | fő gomb"
},
{
"id": "30ae4f1235",
"at": "2026-12-02T21:29:56+01:00",
"msg": "Telefon: hosszú ablakok fehér háttere végig kitart (az ablakon belül görget); számlaablak: rendezett tételsor és lábléc-gombok"
},
{
"id": "bb4a19cf8a",
"at": "2026-12-02T21:26:06+01:00",
"msg": "Utómunka-felelős (korábban projektfelelős): az új projekt ablakában kijelölhető (alapból a létrehozó) a jóváhagyási menettel együtt; utómunkában lévő projektnél, ha nincs felelős, megnyitáskor egyszer rákérdez"
},
{
"id": "21afe79ae5",
"at": "2026-12-02T21:22:54+01:00",
"msg": "Projekt ⚙️ a címsor jobb szélén; a vágói visszajelzés sávja a nyersanyag feltöltéséig nem látszik"
},
{
"id": "9c5d7d85d6",
"at": "2026-12-02T21:15:02+01:00",
"msg": "Projekt fejléc telefonon: az üres gombsor nem foglal helyet, szorosabb térköz"
},
{
"id": "3e0fac9b8d",
"at": "2026-12-02T21:08:37+01:00",
"msg": "Projekt beállításai: csak egy ⚙️ a címsorban (felirat nélkül)"
},
{
"id": "455c151e69",
"at": "2026-12-02T21:06:00+01:00",
"msg": "Projektfelelős: mindkét vezető pipálható (több felelős is lehet, mindenki megkapja), a „Nincs” sor kivéve"
},
{
"id": "799ba04b8e",
"at": "2026-12-02T21:01:55+01:00",
"msg": "Projektfelelős: a videótábla ⚙️ menüjében az ügyvezető / termelési vezető kijelöli; a belső jóváhagyásra küldés neki megy, a vágónak nem kell választania"
},
{
"id": "461dc81472",
"at": "2026-12-02T20:59:29+01:00",
"msg": "Törlés után a gyorsítótárazott adatcsomag is frissül (dataBump_): a törölt projekt (ügyfél, eszköz, lehetőség, stb.) nem jön vissza"
},
{
"id": "c4a05b2b57",
"at": "2026-12-02T20:35:53+01:00",
"msg": "pCloud-feltöltő elrejtve, amíg a feltöltő alkalmazás nincs összekapcsolva (ne tévessze meg a vágókat); az újdonság-bejegyzés törölve"
},
{
"id": "2211554a85",
"at": "2026-12-02T20:24:11+01:00",
"msg": "pCloud-feltöltés feltöltő alkalmazással: a pCloud a feltöltőlinket OAuth-tal nem engedi (1000), ezért a böngésző egy csak saját mappához hozzáférő alkalmazás tokenjével tölt fel (uploadfile) egy átmeneti mappába, a fő kapcsolat áthelyezi a projektmappába, átnevezi és linket készít; beállítás: 2. lépés a pCloud panelen; takarítás és megszakításkor törlés"
}
];
const allowed = require('./_auth.js');
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store'); res.setHeader('Content-Type', 'application/json');
  if (!(await allowed(req, res))) return;
  res.end(JSON.stringify({ items: ITEMS }));
};
module.exports.items = ITEMS;   // a gyors út (api/_gasrt.js) innen olvassa
