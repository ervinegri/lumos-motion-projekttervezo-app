// Változásnapló (csak az Apps Script kérheti le a saját Google-tokenjével; az app az ügyvezetőnek adja tovább).
// A GitHub Action generálja – ne szerkeszd kézzel. A lista nem nyilvános: érzékeny részletek is lehetnek benne.
const ITEMS = [
{
"id": "01802e0431",
"at": "2026-12-01T22:11:31Z",
"msg": "Biztonság: a megbízás szolgáltatásfiók-kulcsa (LUMOS_DWD_SA) nem kerül a Neon-tükörbe; a gyors út csak azt tudja, hogy be van-e állítva"
},
{
"id": "5be174f48f",
"at": "2026-12-01T22:10:55Z",
"msg": "Belső levelek: az info@ postafiókjából álnév nélkül is (megbízással), így az info@ kivehető a telepítő „Küldés másként” címei közül"
},
{
"id": "690a165aee",
"at": "2026-12-01T22:08:50Z",
"msg": "Nyersanyag-e-mail: hamis „nincs e-mail-címe” jelzés javítása csak vágós projektnél"
},
{
"id": "5d379e721e",
"at": "2026-12-01T22:06:57Z",
"msg": "Beállítások: a kollégák / info@ címéről történő közvetlen küldés utolsó hibája látható"
},
{
"id": "16df133940",
"at": "2026-12-01T22:03:45Z",
"msg": "Belső feladó: a Beállításokban látszik, hogy az info@ postafiókjából megy-e a levél, vagy csak álnévként (és miért); a megbízás hibájának oka mentve"
},
{
"id": "004adbad10",
"at": "2026-12-01T22:01:35Z",
"msg": "Ügyvezetői bér: automatikusan kifizetett a következő hónap elsején, nem pipálható"
},
{
"id": "8da990b097",
"at": "2026-12-01T22:01:22Z",
"msg": "Fizetési korrekció: Törlés gomb a korrekció ablakban (kiküldött díjösszesítő után az ügyvezetőnek is)"
},
{
"id": "08f30ef963",
"at": "2026-12-01T21:59:36Z",
"msg": "Fizetések tábla: frissítés után a görgetett tábla nem ugrik (egyetlen magasság-számítás)"
},
{
"id": "5714537080",
"at": "2026-12-01T21:57:47Z",
"msg": "Fizetések: a státuszsorok számlálója egységes (minden sor minden szakembert számol; átvitt és bérszámfejtett teljesítettnek számít)"
},
{
"id": "5249f38269",
"at": "2026-12-01T21:56:50Z",
"msg": "Fizetések: a másik hónapba átvitt (↪) cella sem halvány"
},
{
"id": "44f95fdc34",
"at": "2026-12-01T21:56:16Z",
"msg": "Fizetések tábla / idővonal: a tábla mellett görgetve is a tábla görget"
},
{
"id": "c9b86b35b3",
"at": "2026-12-01T21:55:41Z",
"msg": "Fizetések: a bérszámfejtett kifizetés pipája nem halvány (nem vár számlára), a megtörtént lépés sosem szürke"
},
{
"id": "2e5aa51256",
"at": "2026-12-01T21:54:11Z",
"msg": "Fizetések: a „bér” cellák is zöldek"
},
{
"id": "c55db251eb",
"at": "2026-12-01T21:53:48Z",
"msg": "Naptár: az ügyvezetőnél a Foglalt napok lakat csak a havi nézetben"
},
{
"id": "3b9ef97775",
"at": "2026-12-01T22:51:33+01:00",
"msg": "Videóablak fejléc telefonon: kompakt"
},
{
"id": "0dd3e11f93",
"at": "2026-12-01T22:49:33+01:00",
"msg": "Saját lejátszó kivéve: újra a böngésző alap lejátszója"
},
{
"id": "ca0969a2fc",
"at": "2026-12-01T22:47:26+01:00",
"msg": "Telefon: a Kész lépés kártyáján a gomb a felirat alá kerül, nem nyomja össze"
},
{
"id": "d1b00c9f05",
"at": "2026-12-01T22:46:02+01:00",
"msg": "Lejátszó tekerősáv: vissza az eredeti működésre"
},
{
"id": "aab20de4a7",
"at": "2026-12-01T22:44:02+01:00",
"msg": "Álló videó telefonon még 10%-kal nagyobb"
},
{
"id": "d2cbfdba0b",
"at": "2026-12-01T22:39:53+01:00",
"msg": "Álló videó telefonon 20%-kal nagyobb"
},
{
"id": "4b7a8bb3f2",
"at": "2026-12-01T22:39:19+01:00",
"msg": "Saját lejátszó tekerősáv: egyszerre egy ugrás, touch-action, pontos pozíció-visszajelzés"
},
{
"id": "6ae8303495",
"at": "2026-12-01T22:37:41+01:00",
"msg": "Saját érintős lejátszó közös fájlba (vplayer.js): ügyfél-jóváhagyó oldalon is; Módosítás kérése gomb ↩ ikonnal"
},
{
"id": "13201d3d42",
"at": "2026-12-01T22:36:37+01:00",
"msg": "Saját lejátszó: koppintás a képen indít/megállít (pointerup a lejátszó területén)"
},
{
"id": "55459edfce",
"at": "2026-12-01T22:35:46+01:00",
"msg": "Videóablak telefonon: kompakt gombsorok (időkód, jelölés, fájl, küldés)"
},
{
"id": "5a53640aa4",
"at": "2026-12-01T22:35:11+01:00",
"msg": "Saját lejátszó: a kép koppintása ne váltson kétszer (a vidScrub már kezeli)"
},
{
"id": "6e1f867890",
"at": "2026-12-01T22:34:06+01:00",
"msg": "Telefonon saját lejátszó-felület: lejátszás közben semmi nem takarja a videót"
},
{
"id": "5cae2b6990",
"at": "2026-12-01T21:33:13Z",
"msg": "Naptár: a vezető is a lakattal jelöli a saját foglalt napjait (a „Ki mikor foglalt” lista helyett)"
},
{
"id": "84211010c7",
"at": "2026-12-01T22:32:41+01:00",
"msg": "Lejátszó gombjai: CSS-sel rejtve lejátszás közben (a controls nem kerül le, így nem áll meg a videó)"
},
{
"id": "8dffac57f7",
"at": "2026-12-01T21:32:24Z",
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
