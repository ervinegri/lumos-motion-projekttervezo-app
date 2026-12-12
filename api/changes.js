// Változásnapló (csak az Apps Script kérheti le a saját Google-tokenjével; az app az ügyvezetőnek adja tovább).
// A GitHub Action generálja – ne szerkeszd kézzel. A lista nem nyilvános: érzékeny részletek is lehetnek benne.
const ITEMS = [
{
"id": "11631f1564",
"at": "2026-12-12T09:36:57+01:00",
"msg": "Ismétlésbiztos írás az egész appban: kérésazonosító minden íráshoz (egyszer fut le, hálózati hiba után biztonságosan újraküldhető), GET-tel érkező írás POST-ra terelve, READ_RE-ből kikerültek az írások (rawNotify stb.), ügyféldöntések párhuzamos védelme, csúszó munkamenet, önfrissítés visszatéréskor"
},
{
"id": "b755f5b27f",
"at": "2026-12-12T09:22:59+01:00",
"msg": "Számlázás ismétlésvédelme időkorlát nélkül: tartós kérésazonosító, a nyilvántartás alapján ellenőrzött dupla számla, bizonytalan kimenet megerősítésig foglalt"
},
{
"id": "009a08ae92",
"at": "2026-12-12T09:12:31+01:00",
"msg": "Számlázás: dupla kiállítás javítása + sztornó-levél előnézete"
},
{
"id": "83e364a69a",
"at": "2026-12-11T20:05:14Z",
"msg": "pCloud rendrakás 8. kör: az mlinarik_marton ügyfélmappa felszámolása (nyersanyag → a projekt raw_footage mappája, dátum nélküli mappák a név szerint illő eseményhez; a megosztott mappák maguk mozognak)"
},
{
"id": "8d1fe84a14",
"at": "2026-12-11T21:03:01+01:00",
"msg": "Ügyfél-jóváhagyás: 5 nap után egyszeri automatikus emlékeztető levél; számla tételsor fekvő nézetben arányos"
},
{
"id": "5669fea45f",
"at": "2026-12-11T19:59:02Z",
"msg": "pCloud rendrakás 7. kör: a ppkonferencia/eloadasok dátumos eseménymappái is a helyükre (a megosztott mappa maga mozog), az üres gyűjtők törölve"
},
{
"id": "c874682349",
"at": "2026-12-11T19:50:57Z",
"msg": "pCloud rendrakás 6. kör: mindkét oldalon megosztott mappa almappaként kerül a projekt mappájába (mindkét link működik); hasonló nevű kézi projektmappák (azonos nap, a szavak 3/4-e) összefésülve"
},
{
"id": "46d70ed475",
"at": "2026-12-11T19:46:51Z",
"msg": "pCloud: a ppkonferencia ügyfélmappa dátumos almappái a 2026 alá, szabályos néven, a projekt mappájával egyesítve – a megosztott mappák maradnak meg (a link nem változik)"
},
{
"id": "544fcedc22",
"at": "2026-12-11T19:32:36Z",
"msg": "pCloud rendrakás: ügyfélszintű gyűjtőmappát (benne dátumos eseménymappák) sosem fésül egy projektbe"
},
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
}
];
const allowed = require('./_auth.js');
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store'); res.setHeader('Content-Type', 'application/json');
  if (!(await allowed(req, res))) return;
  res.end(JSON.stringify({ items: ITEMS }));
};
module.exports.items = ITEMS;   // a gyors út (api/_gasrt.js) innen olvassa
