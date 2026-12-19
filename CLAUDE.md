# Lumos Motion Projekttervező – fejlesztési szabályok

- **Legördülő lista:** minden új `<select>` a saját, kereshető legördülőt használja: `data-cmb="Helyőrző szöveg…"` attribútum
  (opcionálisan `data-cmb-sub="crew"` a szakember-alcímhez, `data-cmb-cls` az input osztályához). A `cmbAuto()` alakítja át
  (core.js `comboSelect`), és kiválasztáskor `change` eseményt küld, így a meglévő change-kezelők működnek. Natív select-et ne vezess be.
- **Nincs redundancia a felületen:** ugyanaz az információ (pl. állapot, „jóváhagyva”) egy helyen csak egyszer jelenjen meg; ha egy összesítő jelzés már kimondja, a tételes címkék maradjanak el.
- **A beírt szöveg nem veszhet el:** minden `<textarea>` tartalmát az `actions-ablakok.js` szövegmegőrzője (`txtKey`/`txtRestore`) automatikusan menti és visszatölti; küldés után törlődik. Új szövegdoboznál ne kerüld meg (csak indokolt esetben `data-no-keep`); a küldőgomb felirata/akciója tartalmazza a küldés/hozzáadás/mentés szót.
- Minden díj nettó – a felületen ezt jelezni kell („nettó”).
- **Újdonságok a többi felhasználónak:** nagyobb (nem pénzügyi, nem értékesítési) fejlesztésnél egy rövid, közérthető sort is a `hirek.json` lista elejére (egyedi `id`, `at` dátum). Ezt a szakemberek, a termelési vezető és az értékesítők a következő belépéskor „✨ Újdonságok az appban” dobozban látják; az ügyvezető a teljes változásnaplót kapja. Pénzhez (díjak, számlák, fizetések, jutalék) és értékesítéshez kötődő tétel nem kerülhet bele.
- Push előtt mindig `git pull --rebase` (a felhasználó párhuzamosan is fejleszt; a GitHub Action változásnaplót commitol).
- Teszt: `node tests/run-all.cjs` (minden pushkor GitHub Action is futtatja; az ártitok-teszt nélkül a háttér nem települ).
- **`TABLES` oszlopfejlécei** (`apps-script/src/00_alap.gs`) (pl. `['x_nyersVetel', 'Nyersanyag megvásárlása']`) a munkalap/Neon fejlécével egyeznek, és a háttér ellenőrzi őket: **soha ne nevezd át** (a felületi feliratot a frontendben változtasd), új oszlop csak a lista végére kerülhet.

## Kézikönyv – szabály (2026-11-22)
A kézikönyv (kezikonyv.js) mindig csak az olvasóról és a saját munkájáról szól: sose írjunk benne másokról (pl. „mások díját nem látod”, más szakemberek, más szerepek jogosultságai a szakembernek / értékesítőnek).

## Megoldás választása – általános szabály (2026-11-21)
Az ügyvezető kérése: **inkább legyen sok munka, de működjön profin.** Nem a leggyorsabb / legkisebb kódváltozással járó megoldást választjuk, hanem a tartósat és teljeset (valós idejű a lekérdezgetés helyett, önellenőrzés és önjavítás, látható állapot, hibánál jelzés, tartalék út).
Ha több út van és a jobbik a felhasználó közreműködését igényli (pl. Google Cloud beállítás), azt **előre** írd le (mit nyer vele, mit kell tennie), ne utólag derüljön ki. Ideiglenes / gyenge megoldást csak kifejezett kérésre.

## Fájlszerkezet (modulok)
- **Háttér:** `apps-script/src/NN_nev.gs` – a fájlnév eleji szám a betöltési sorrend (az Action `filePushOrder`-rel ebben a sorrendben tölti fel).
  Egy közös globális tér: a fájlok egymás függvényeit szabadon hívhatják, de **betöltéskor futó** (függvényen kívüli) kód csak a korábbi fájlok függvényeit használhatja.
  Új rész a témájához illő fájlba kerüljön; a szerződéssablonok: `apps-script/Templates.gs` (és a Drive „Szerződéssablonok” mappája, ha ott van példány).
- **Felület:** az `index.html` sorrendjében töltődik (`core.js` → `views-*.js` → `actions-*.js` → `finance.js` … → `boot.js`). Az indítás a `boot.js`-ben, minden szkript után.
  Új szkriptfájlt az `index.html`-be és a `tests/finance.test.cjs` fájllistájába is fel kell venni.
- **Értékesítés munkalap:** a 33. oszlop jelenleg egy duplikált „Másodlagos e-mail” fejléc – amíg a lapon nincs rendezve, a `deals` táblához ne adj új oszlopot.

## Szöveg hossza – általános szabály (2026-11-21)
A felhasználó által beírt szöveget SOHA nem vágjuk le csendben. A backend `str_` hibát dob, ha a kérésben érkezett szöveg (≥300 karakteres határú mezőnél) hosszabb a határnál; a frontend a maxlength-nél megállítja az írást és a túl hosszú beillesztést, és szól. Új szövegmezőnél a frontend maxlength = a backend határa. Előnézethez / naplóhoz `.slice()`-t használj, ne `str_`-t.

## Háttér-telepítés ellenőrzése (2026-11-25)
Az „Apps Script telepítés” workflow `continue-on-error: true`, ezért a futás MINDIG „success”-nek látszik, akkor is, ha nem települt.
Telepítés után a `backend-status.json` (`ok`) és a futás naplója (`gh run view <id> --log | grep "Verziók száma\|Created version"`) a mérvadó.
200 verziónál a telepítés leáll: Ervinnek kell az Apps Script szerkesztőben a régi verziókat törölnie (Projekt előzményei → Verziók tömeges törlése).

## Szakember-adatvédelem (2026-11-25) – SZIGORÚ
A szakember (és a szakember-nézet) soha nem láthat másra vonatkozó adatot vagy figyelmeztetést: más díját, díjcsökkentését, jegyzetét, meghívását, e-mail-címét, más projektjeit vagy „X-nek nincs …” típusú jelzést.
Új figyelmeztetés / jelzés csak `!ro()` mellett jelenhet meg; a háttér `projectView_` / `bootstrap_` szűrését ne lazítsd. A `tests/crew-privacy.test.cjs` ezt őrzi.

## E-mail előnézet – szabály (2026-12-15)
Ervin: „mindig mutasd az emailt mielőtt kiküldenéd, ez legyen egységes az egész appban.” Minden gombbal indított kiküldés előtt látszódjon maga a levél (feladó, címzett, tárgy, szöveg – ahogy kimegy), és csak utána a Küldés gomb. Háttérben: a backend függvény `a.preview`-ra ugyanazt a levelet adja vissza küldés nélkül (`{to, subject, html}`), a felület `mailPrevShow`-val mutatja; vagy szerkeszthető szövegdoboz + előnézet. Puszta „biztosan elküldöd?” megerősítés nem elég.

## Kattintáskor semmi ne ugorjon el a kurzor alól (2026-12-19)
Ervin: „kattintáskor ne ugorjon semmi a kurzor alól” – egységesen az egész appban. Egy gomb / lenyíló / kibomló elem megnyomása után maga a gomb és a mellette lévő gombok helyben maradnak.
- Kinyíló tartalom a gomb ALÁ kerüljön (vagy alulra rögzített sávnál, pl. új verzió sáv, FÖLÉ); középre igazított, `max-content` szélességű dobozt kinyitás előtt rögzíts a mostani szélességén.
- A felirat ne változtassa a gomb szélességét (▾/▴ helyett CSS-forgatott nyíl, „Betöltés…” a kinyíló részbe, ne a gombba).
- Az `actions-esemenyek.js` kattintásőre (görgetés-igazítás, a középre igazított ablak rögzítése) általános tartalék; ne kerüld meg, kivétel csak indokolt esetben `data-no-anchor`-ral.
