// Változásnapló (csak az Apps Script kérheti le a saját Google-tokenjével; az app az ügyvezetőnek adja tovább).
// A GitHub Action generálja – ne szerkeszd kézzel. A lista nem nyilvános: érzékeny részletek is lehetnek benne.
const ITEMS = [
{
"id": "a461fa01ea",
"at": "2026-12-02T06:53:04Z",
"msg": "Hozzászólás-értesítő: a 10 percen belüli további hozzászólások nem vesznek el, hanem összegyűjtve egy közös levélben mennek ki"
},
{
"id": "c1b2181fe6",
"at": "2026-12-02T06:52:15Z",
"msg": "Lakat: felnyitáskor a projekt a Kész lépésen marad, a kengyel jobbra fordul"
},
{
"id": "ea96d9b58e",
"at": "2026-12-02T06:50:38Z",
"msg": "Projektfejléc: a gombok egy ⚙️ „Projekt beállításai” menübe kerültek, a „Mentve” gomb eltűnt"
},
{
"id": "70619188a6",
"at": "2026-12-02T07:45:19+01:00",
"msg": "Projekt-lakat: vissza az eredeti ikon; felnyitáskor kinyíló, kibillenő animáció"
},
{
"id": "5abd4970d5",
"at": "2026-12-02T07:43:32+01:00",
"msg": "Projekt-lakat: saját ikon, a felnyitott lakat szára jobban kinyílik / elfordul"
},
{
"id": "1484a353d9",
"at": "2026-12-02T07:42:20+01:00",
"msg": "Projekt felnyitása / visszazárása a cím melletti lakattal; az alsó Felnyitás / Visszazárás gombok kivéve"
},
{
"id": "daaa968ff2",
"at": "2026-12-02T07:41:49+01:00",
"msg": "Értékelés kérése: a címzettnél lenyíló lista a céghez kötött személyekkel (ügyfélkártya, képviselő, a cég többi projektjének kapcsolattartói)"
},
{
"id": "dd6ea4bea1",
"at": "2026-12-02T07:40:27+01:00",
"msg": "Felnyitott (Kész) projektnél újra látszik a ⚙️ az Utómunka táblán"
},
{
"id": "2a270433e0",
"at": "2026-12-02T07:37:19+01:00",
"msg": "Időzített ellenőrzés kivéve: a projekt a videók jóváhagyásakor lép Kész-be"
},
{
"id": "2587dcdc64",
"at": "2026-12-02T07:32:27+01:00",
"msg": "Automatikus Kész: ismétlődő ellenőrzés (5 percenként és belépéskor) – mentés nélkül is átmegy a teljesen jóváhagyott projekt"
},
{
"id": "23cb7a43de",
"at": "2026-12-02T07:26:20+01:00",
"msg": "Minden videó jóváhagyva → a projekt automatikusan Kész projektmentéskor is (nem csak a jóváhagyás pillanatában)"
},
{
"id": "a8d21ff045",
"at": "2026-12-01T22:25:54Z",
"msg": "Belső levelek: becenév a feladónévben és a szövegben (pl. „Nóri · Projekttervező”, „Nóri átnézésre küldte”); megszólításban is a becenév"
},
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
"id": "f13db740e4",
"at": "2026-12-01T21:51:45Z",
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
