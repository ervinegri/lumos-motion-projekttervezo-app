// Változásnapló (csak az Apps Script kérheti le a saját Google-tokenjével; az app az ügyvezetőnek adja tovább).
// A GitHub Action generálja – ne szerkeszd kézzel. A lista nem nyilvános: érzékeny részletek is lehetnek benne.
const ITEMS = [
{
"id": "2211554a85",
"at": "2026-12-02T20:24:11+01:00",
"msg": "pCloud-feltöltés feltöltő alkalmazással: a pCloud a feltöltőlinket OAuth-tal nem engedi (1000), ezért a böngésző egy csak saját mappához hozzáférő alkalmazás tokenjével tölt fel (uploadfile) egy átmeneti mappába, a fő kapcsolat áthelyezi a projektmappába, átnevezi és linket készít; beállítás: 2. lépés a pCloud panelen; takarítás és megszakításkor törlés"
},
{
"id": "0dbf43984d",
"at": "2026-12-02T19:18:47Z",
"msg": "Háttérkód telepítési állapota: rendben"
},
{
"id": "b205546d54",
"at": "2026-12-02T20:15:38+01:00",
"msg": "pCloud tárhely: a „Figyelmeztetés 90%-nál” felirat kivéve; a 90%-os figyelmeztetés a termelési vezetőnek és az ügyvezetőnek megy"
},
{
"id": "1d7c286f4b",
"at": "2026-12-02T19:14:59Z",
"msg": "Háttérkód telepítési állapota: HIBA"
},
{
"id": "17409e3e10",
"at": "2026-12-02T19:06:29Z",
"msg": "Háttérkód telepítési állapota: rendben"
},
{
"id": "59e75dd67b",
"at": "2026-12-02T20:05:50+01:00",
"msg": "pCloud-feltöltő: kézi link mellett „Mégse – vissza a feltöltéshez”"
},
{
"id": "55d51738f8",
"at": "2026-12-02T20:05:34+01:00",
"msg": "Belső ellenőrzés alatt a vágó hozzászólhat / válaszolhat és cserélheti a linket (az ellenőrző látja a beszélgetésben); pCloud-feltöltő: alsó magyarázó sor törölve"
},
{
"id": "d65ebd061f",
"at": "2026-12-02T20:02:56+01:00",
"msg": "pCloud: a „Kapcsolat ellenőrzése” a feltöltés lépéseit is kipróbálja (mappa, feltöltőlink), hibánál a pontos pCloud-kóddal"
},
{
"id": "04fdfabfcc",
"at": "2026-12-02T19:47:46+01:00",
"msg": "pCloud: auth-jellegű hibánál ellenőrzi, él-e a hozzáférés – ha igen, a pontos műveletet és pCloud-hibakódot írja ki (nem „megszakadt” kapcsolatot)"
},
{
"id": "ce1e28764e",
"at": "2026-12-02T19:46:38+01:00",
"msg": "pCloud-feltöltő: látványos ejtőmező (felhő-ikon, kiemelt cím, húzáskor animáció)"
},
{
"id": "a2ee16511b",
"at": "2026-12-02T19:45:46+01:00",
"msg": "Dupla értesítések ellen: az ismételt átnézésre / ügyfélnek küldés (ugyanaz a link és szöveg 3 percen belül) nem küld újra; a levél-védőháló zárolással, ismétlésnél telefonos értesítés sincs"
},
{
"id": "2ab6c64938",
"at": "2026-12-02T19:42:48+01:00",
"msg": "pCloud-feltöltő: a „YouTube vagy más link” választásakor a feltöltő mező eltűnik"
},
{
"id": "2bc8e9a426",
"at": "2026-12-02T19:41:01+01:00",
"msg": "pCloud-feltöltő: a kézi link mező rejtve, a feltöltő alján „YouTube vagy más link” gomb hozza elő; új felirat"
},
{
"id": "a45d124138",
"at": "2026-12-02T19:32:44+01:00",
"msg": "pCloud tárhely: figyelmeztetés a teljes tárhely 90%-ánál (sáv-jelölő és e-mail); újdonság a vágóknak a közvetlen pCloud-feltöltésről"
},
{
"id": "676a830387",
"at": "2026-12-02T19:30:26+01:00",
"msg": "Hozzáférések: Termelési vezető (egyes szám)"
},
{
"id": "eeddd8cd96",
"at": "2026-12-02T19:26:49+01:00",
"msg": "Dupla levelek ellen: írásnál nincs automatikus újraküldés kapcsolati hiba / időtúllépés után; a levél-védőháló az app saját (mindig új) linkjeit nem veszi figyelembe"
},
{
"id": "b79ce0f075",
"at": "2026-12-02T19:24:38+01:00",
"msg": "pCloud: látványos tárhely-kijelző (sáv, 6 TB-os határjelölő), e-mail az ügyvezetőnek 6 TB elérésekor; gyökérmappa-mező kivéve"
},
{
"id": "c6ae4c6d16",
"at": "2026-12-02T19:22:47+01:00",
"msg": "pCloud-teszt: az új mappaszerkezet (<év>/<hónapnap>_<projekt>/<videó>)"
},
{
"id": "e8c07ac830",
"at": "2026-12-02T19:20:16+01:00",
"msg": "pCloud-feltöltés mappaszerkezete: <gyökér>/<év>/<hónapnap>_<projekt>/<videó>/ (pl. /Projektek/2026/1202_una_terra/short_1/)"
},
{
"id": "876bd118eb",
"at": "2026-12-02T07:42:27Z",
"msg": "Mentés: a saját beosztású (via: self) munkatárs levehető a projektről – a felülettel egyezően; eddig a vágó cseréje a kártyán mentési hibát okozott"
},
{
"id": "da0c319fde",
"at": "2026-12-02T07:41:13Z",
"msg": "Utómunka tábla: mentés előtt is a kártyán kiválasztott vágó látszik (nem „Kiosztásra vár”); a Szolgáltatások magyarázó szövege törölve"
},
{
"id": "67eda49062",
"at": "2026-12-02T07:38:32Z",
"msg": "Utómunka kártyák: egyes számú nevek (Előadás utómunkája, Fotó utómunkája), a kártyák egymás alatt, a fotó utómunkája helyszíni fotózás nélkül is felvehető (a fotós is bekerül)"
},
{
"id": "1605943e2e",
"at": "2026-12-02T07:29:58Z",
"msg": "Utómunka kártyák: vágó kártyánként (editTasks v_<fajta>_<sorszám>, a háttér a videó vágóját ebből állítja), hozzáadás kategória → típus → szakember, nyersanyag átadásához is szakember, „Előadások rögzítése”, új kategóriasorrend"
},
{
"id": "279267c40d",
"at": "2026-12-02T07:24:35Z",
"msg": "Utómunka hozzáadása: a Nyersanyag kategóriában a nyersanyag tárolása is (a meglévő „Nyersanyag tárolása 5 évig” szolgáltatás)"
},
{
"id": "6c7c6ac805",
"at": "2026-12-02T07:22:18Z",
"msg": "Utómunka kártyák: a Stáb kártyáinak mintájára, üres „Utómunka hozzáadása” kártya (kategória → típus); az utómunka balra, a terepi feladatok jobbra"
},
{
"id": "5087d93502",
"at": "2026-12-02T07:18:32Z",
"msg": "Lezárt projekt: a szövegek kijelölhetők és másolhatók, a másolás- és QR-gomb is kattintható"
},
{
"id": "6d150a73f5",
"at": "2026-12-02T07:16:18Z",
"msg": "Szolgáltatások: az utómunka kártyákon – minden megrendelt videó egy kártya a vágójával, ＋ Hozzáadás / ✕ törlés; ugyanaz az adatforrás, mint az Utómunka táblán"
},
{
"id": "5d8df929fe",
"at": "2026-12-02T07:14:59Z",
"msg": "Lakat: a felnyitás/visszazárás üzenetei elmaradnak (a lakat jelzi); felnyitva nem írja ki, hogy lezárva"
},
{
"id": "b94bc83df5",
"at": "2026-12-02T07:10:25Z",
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
