// Változásnapló (csak az Apps Script kérheti le a saját Google-tokenjével; az app az ügyvezetőnek adja tovább).
// A GitHub Action generálja – ne szerkeszd kézzel. A lista nem nyilvános: érzékeny részletek is lehetnek benne.
const ITEMS = [
{
"id": "1a4990ec4b",
"at": "2026-12-11T19:12:13Z",
"msg": "pCloud rendrakás 4. kör: a kész projektek meglévő mappái is rendbe (short_video_N → short_video); dátum nélküli kézi mappa több illő projektnél a létrehozás dátumához legközelebbi projekthez"
},
{
"id": "dcccbcd271",
"at": "2026-12-11T19:04:03Z",
"msg": "pCloud: a projekt neve a mappa- és fájlnevekben rövidítés nélkül (a 60/45 karakteres vágás megszűnt); a korábban vágott nevű mappák egyszer átnevezve"
},
{
"id": "ef7567778c",
"at": "2026-12-11T18:53:34Z",
"msg": "pCloud rendrakás 2. kör: a kimaradt Jégvarázs-dátummappák is szabályos nevet kapnak; a kézi és az automatikus projektmappák összefésülése (a kézi marad meg, szabályos néven – a linkjei miatt); kesz/nyers feloldása, short_video_N és formátum-mappák a kategóriába"
},
{
"id": "672792c8ef",
"at": "2026-12-11T18:53:15Z",
"msg": "Amazon Business: a cég Amazon-számlái automatikusan a bejövő számlák közé (Reconciliation + Document API, PDF a Drive-ra, MNB-átváltás, ÁFA-szabály, óránkénti futás, Beállítások panel útmutatóval) – rejtve, amíg nincs összekapcsolva"
},
{
"id": "2936774eaa",
"at": "2026-12-11T18:39:18Z",
"msg": "pCloud: egyszeri rendrakás – a régi, dátum nélküli Jégvarázs-mappa hónapnap almappái a szabályos projektmappákba (kategóriamappák, nyersanyag → raw_footage, kiürült mappák a kukába), a futó régi projektek fő mappát kapnak; jelentés a naplóban"
},
{
"id": "aa8d3546fc",
"at": "2026-12-11T18:27:49Z",
"msg": "pCloud: törölt projektnél az app által létrehozott fő mappa azonosító alapján kerül a kukába (átnevezés után is); Ügyfelek: a sorok szélén belső margó"
},
{
"id": "4df0af8325",
"at": "2026-12-11T18:22:52Z",
"msg": "pCloud: a projekt fő mappája a létrehozáskor elkészül (átnevezéskor követi), videókártya-kategóriánként saját almappa (short_video, aftermovie…); a mappaválasztó és a feltöltéskori keresés kivéve"
},
{
"id": "8977c6afe7",
"at": "2026-12-11T18:12:21Z",
"msg": "pCloud: a projekt meglévő, kicsit más nevű mappáját felismeri (nem készít mellé újat); kézi mappaválasztás a pCloud-mappa ablakban a tartalom áthelyezésével; feltöltött videó neve: dátum + projekt + videó"
},
{
"id": "22c354c321",
"at": "2026-12-11T16:00:11+02:00",
"msg": "Zárolt adatlapon is másolható az e-mail cím és a telefonszám"
},
{
"id": "6f260b0a42",
"at": "2026-12-11T15:47:53+02:00",
"msg": "Ügyféloldal: telefonon is marad a háttér-előtöltés (a többi videó eleje), ráérő vonalon, akadáskor leáll"
},
{
"id": "d6932f8b9d",
"at": "2026-12-11T15:46:39+02:00",
"msg": "pCloud-videók: ha a pCloud készített kisebb bitrátájú változatot, telefonon max. 720p/5 Mbps, gépen max. 1080p/12 Mbps változat szól (ügyféloldal és belső lejátszó); letöltés továbbra is az eredeti"
},
{
"id": "9b49a9a6d1",
"at": "2026-12-11T15:40:56+02:00",
"msg": "Ügyféloldal telefonon: a teljes háttérletöltés csak bőven betöltött videónál indul, akadáskor leáll; a gyors-tekerés csere nem ugrik lejátszás közben. Belső lejátszó: szerverváltáskor ugyanonnan folytatja"
},
{
"id": "2d53864e92",
"at": "2026-12-11T15:39:39+02:00",
"msg": "Ügyfél-jóváhagyó oldal: a többi videó előtöltése nem veszi el a sávszélességet (csak ha a nézett videó már bőven betöltött, akadáskor leáll; telefonon nincs háttérletöltés)"
},
{
"id": "b0a41a49c4",
"at": "2026-12-11T13:39:24+02:00",
"msg": "pCloud-lejátszás: ha 12 mp alatt nem indul, a másik letöltő szerverre vált, végül szól és felkínálja a pCloudban megnyitást"
},
{
"id": "759c117daa",
"at": "2026-12-11T13:38:10+02:00",
"msg": "Videótábla telefonon: alacsonyabb kártyák (szélesebb oszlop, kisebb címkék, rövid „megnyitották” felirat)"
},
{
"id": "472c93e978",
"at": "2026-12-11T07:12:10Z",
"msg": "Szerződés küldése: nincs külön megerősítő kérdés a Küldés gomb után"
},
{
"id": "77363cf75b",
"at": "2026-12-11T07:03:32Z",
"msg": "Short videós keretszerződés: kivéve a rendezvénytechnikai felelősség, drónfelvétel, Rögzítés/Reklámanyag helyett forgatás/Short videó, revíziós korlátok a shortokhoz igazítva"
},
{
"id": "e6f7c6ae5c",
"at": "2026-12-11T06:57:59Z",
"msg": "Short videós keretszerződés: csak FULL HD, 30 napos felmondási idő, terjedelem 40–60 mp / videó"
},
{
"id": "7850c575eb",
"at": "2026-12-11T06:50:22Z",
"msg": "Szerződés: keretszerződésnél típusválasztó (teljes videós / short videós); short videós sablon előre fizetéssel, utána forgatás; nyersanyag / archiválás sora rendezett"
},
{
"id": "d18d8aefad",
"at": "2026-12-10T23:44:28+01:00",
"msg": "Számlalevél: a megszólítás az ügyfél pénzügyi kapcsolattartója (ha nincs, a kapcsolattartója), nem a projekté"
},
{
"id": "230506b2f0",
"at": "2026-12-10T23:44:13+01:00",
"msg": "Számla kiállítása: a tételek sorrendje ▲ / ▼ gombokkal állítható"
},
{
"id": "bde0a3c548",
"at": "2026-12-10T22:43:54Z",
"msg": "Kulcs banki feladás: a beérkező vevői befizetések a Kulcs Főkönyvi Adatimporterének (6-os Bank típus, .csv/.001/.002), bankszámla → főkönyvi szám beállítás, devizás árfolyam, feladva-jelölés"
},
{
"id": "ec6b955028",
"at": "2026-12-10T23:43:15+01:00",
"msg": "Ügyfél: a pénzügyi kapcsolattartó átvétele kompaktan, a pipa sorában"
},
{
"id": "df56c2ade2",
"at": "2026-12-10T23:42:52+01:00",
"msg": "Zárolt adatlap: a lakat feloldás után is a helyén marad (🔓, újra megnyomva visszazár), feloldáskor nem ugrik fel a billentyűzet"
},
{
"id": "0bf7408860",
"at": "2026-12-10T23:41:38+01:00",
"msg": "Ügyfél: a pénzügyi kapcsolattartó egy gombbal a kapcsolattartó vagy a cég képviselője lehet"
},
{
"id": "fcbf95b693",
"at": "2026-12-10T23:40:31+01:00",
"msg": "Ügyfelek keresése: ügyvezetőre (képviselő), pénzügyi és projekt-kapcsolattartóra is"
},
{
"id": "f4ced8cd93",
"at": "2026-12-10T22:40:10Z",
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
