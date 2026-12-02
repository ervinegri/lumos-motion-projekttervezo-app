// Változásnapló (csak az Apps Script kérheti le a saját Google-tokenjével; az app az ügyvezetőnek adja tovább).
// A GitHub Action generálja – ne szerkeszd kézzel. A lista nem nyilvános: érzékeny részletek is lehetnek benne.
const ITEMS = [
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
}
];
const allowed = require('./_auth.js');
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store'); res.setHeader('Content-Type', 'application/json');
  if (!(await allowed(req, res))) return;
  res.end(JSON.stringify({ items: ITEMS }));
};
module.exports.items = ITEMS;   // a gyors út (api/_gasrt.js) innen olvassa
