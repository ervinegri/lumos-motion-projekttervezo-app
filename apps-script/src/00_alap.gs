/**
 * LUMOS MOTION · Projekttervező
 * Google Apps Script – különálló projekt (a Sales App mintájára).
 *
 * A felület a Vercelen fut (FRONTEND_URL), ez a szkript csak a háttér:
 * a felület a webalkalmazás linkjére küldi a kéréseit (doPost).
 *
 * Első indítás: futtasd a setup() függvényt a szerkesztőből, majd
 * Telepítés → Új telepítés → Webalkalmazás (Végrehajtás: én, Hozzáférés: bárki).
 */

/* ===================== BEÁLLÍTÁSOK ===================== */
const SPREADSHEET_ID = '1Jf9nELuauhFEaAxAnfg_dSDG1MudeqfmftqYPqCdif8';   // Projektek / „Lumos Projektkezelő – adatbázis”
const PROJECTS_FOLDER_ID = '1qxSBbudO4atHkdOsfH6ur6oXc_tc9OnB';          // Projektek mappa (alatta évszámos almappák)
const APP_TITLE = 'Lumos Motion Projekttervező';
const FRONTEND_URL = 'https://projekttervezo.lumosmotion.hu';
const CLIENT_URL = 'https://ugyfelportal.lumosmotion.hu';   // az ügyfélnek küldött jóváhagyó / átadó linkek címe (Ervin, 2026-12-15); a régi projekttervezős linkek is működnek   // a Vercelen futó felület címe (ez kerül a meghívó e-mailekbe)
/* Google-fiókos belépés: a Google Cloud OAuth „Web application” ügyfél azonosítója (nem titkos adat).
   Felülírható a GOOGLE_CLIENT_ID Script Propertyvel. Üresen a Google-belépés ki van kapcsolva. */
const GOOGLE_CLIENT_ID = '236393101415-be2dql04j8msn834o5afad87vib0n54v.apps.googleusercontent.com';
const COMPANY_DOMAIN = 'lumosmotion.com';
/* Belépés csak Google-fiókkal (a PIN-es belépés minden része megszűnt). */
const CALENDAR_ID = 'c_2c50501c805387f783e86998c7afa0a53dcc443aaa73d96e1be5373ecb71d2fd@group.calendar.google.com';   // „Terepi Munkák Lumos Motion” naptár
const MAIL_FROM = 'admin@lumosmotion.com';        // az app leveleinek feladója: Gmail „Küldés másként” alias a szkriptet futtató fiókban
const MAIL_REPLY_TO = 'admin@lumosmotion.com';      // alapértelmezett válaszcím (az eszközlistánál a küldő kolléga címe lesz)
const MAIL_SIGNATURE_HTML = 'Üdvözlettel,<br>Lumos Motion';
const MAIL_SIGNATURE_TEXT = 'Üdvözlettel,\nLumos Motion';
const SHEET_TZ = 'Europe/Budapest';

/** EGYSZERI beállítás a setup() futtatásához: [megjelenő név, szerepkör (admin | editor | crew), e-mail-cím]
 *  Az új felhasználó Google-fiókkal lép be; a program meghívót küld neki. */
const SETUP_USERS = [
  ['Ervin', 'admin', 'ervin.egri@lumosmotion.com']
];

/* ===================== ADATMODELL ===================== */
const STATUSES = ['egyeztetes', 'tervezes', 'helyszin', 'utomunka', 'leadva', 'jovahagyas', 'atadva', 'lemondva'];
const EVENT_TYPES = ['Konferencia', 'Webinárium', 'Csoportos találkozó', 'Céges rendezvény', 'Gála, díjátadó', 'Kiállítás, expo', 'Termékbemutató', 'Sportesemény', 'Koncert', 'Short videó forgatás', 'Reklám', 'Videóvágás', 'Podcast', 'Interjú', 'Esküvő', 'Ingatlan', 'Egyéb'];
const ROLE_ALIAS_ = { 'Interjúsarok operatőr': 'Interjú operatőr' };   // átnevezett szerepkörök (2026-11-21): a régi név az új névre fordul
const roleNorm_ = r => ROLE_ALIAS_[r] || r;
const CREW_ROLES = ['Projektvezető', 'Értékesítő', 'Helyszíni értékesítő', 'Operatőr', 'Kreatív operatőr', 'Statív operatőr', 'Interjú operatőr', 'Vágó', 'Fotós', 'Drónpilóta', 'Hangtechnikus', 'Fénytechnikus', 'Vizuáltechnikus', 'Képkeverő / streaming', 'Sofőr / rakodó', 'Ajánlói jutalék', 'Statiszta', 'Key Account Manager', 'Szereplő'];
const CREW_TYPES = ['Belsős', 'Állandó külsős', 'Bérszámfejtett (munkaviszony / megbízás)'], CREW_EMP_ = CREW_TYPES[2];   // az „Alkalmi freelancer” kikerült (2026-12-13) → „Állandó külsős”
const isEmployee_ = c => /^(Alkalmazott|Bérszámfejtett)/.test(String(c && c.type || ''));   // bejelentett munkaviszony: munkabér, nincs számla / díjösszesítő
const CREW_SKILLS = ['Statív', 'Gimbal', 'Előadásvágás', 'Kreatív vágás', 'Werk', 'Saját kamera', 'Eszközbérlés'];
const INV_CATS = ['Kamera', 'Objektív', 'Hang', 'Fény', 'Drón', 'Képkeverés / stream', 'GoPro / akciókamera', 'Gimbal / állvány', 'Akku / powerbank / táp', 'Adathordozó', 'Laptop / tablet / telefon', 'Monitor / nyomtató', 'Kocsi / szállítás', 'Kábel', 'Egyéb'];
const CONDITIONS = ['ok', 'javitas', 'szerviz', 'selejt'];
const COUNTS = { aftermovie: 3, interju: 8, int_sarok: 15, int_resztvevo: 15, short60: 15, short30: 15, short15: 15, er_clips: 20, er_subs: 10, er_summary: 10, er_total_n: 10, er_close_n: 10, er_creative_n: 10, er_post_n: 10, x_foto_n: 10 };
const FLAGS = ['x_vago', 'x_dron', 'x_timelapse', 'x_pov', 'x_foto', 'x_nyersVetel', 'x_nyersTarolas', 'x_rush', 't_eloadas', 't_kepkeveres', 't_hang', 't_feny', 't_vizual',
  'er_total', 'er_close', 'er_crowd', 'er_slides', 'er_drone', 'er_stream', 'er_post', 'er_zoom', 'er_creative', 'i_sarok', 'i_stand'];
const REC_LABELS = { er_total: 'Teljes alakos kamera', er_close: 'Közeli kamera', er_creative: 'Kreatív kamera', er_zoom: 'Közeli (vágói belenagyítással)', er_crowd: 'Közönség kamera', er_slides: 'Diák rögzítése / kivetítése', er_stream: 'Élő kivetítés LED falra vagy projektorra', t_kepkeveres: 'Streaming', er_post: 'Helyszínek előadásainak utómunkája' };

/** Munkalapok és oszlopok. Az oszlopok sorrendjét és nevét ne módosítsd a táblázatban;
 *  új oszlop csak a sor végére kerülhet (a program maga írja be a fejlécet). */
const TABLES = {
  projects: { tab: 'Projektek', cols: [
    ['id', 'Azonosító (ne módosítsd)'], ['name', 'Projekt neve'], ['client', 'Ügyfél'], ['eventType', 'Rendezvény típusa'],
    ['venue', 'Helyszín'], ['date', 'Első nap'], ['endDate', 'Utolsó nap'], ['startTime', 'Érkezés'], ['hours', 'Munkaidő (óra)'],
    ['status', 'Állapot'], ['prevStatus', 'Előző állapot'], ['lead', 'Projektfelelős (azonosító)'],
    ['aftermovie', 'Aftermovie (db)'], ['interju', 'Interjú / imázsfilm (db)'], ['short30', 'Short 30–40 mp (db)'], ['short15', 'Short 15–20 mp (db)'],
    ['x_vago', 'Vágó a helyszínen'], ['x_dron', 'Drón + pilóta'], ['x_timelapse', 'Timelapse'], ['x_pov', 'POV'], ['x_foto', 'Profi fotók'],
    ['x_nyersVetel', 'Nyersanyag megvásárlása'], ['x_nyersTarolas', 'Nyersanyag tárolása'], ['x_rush', 'Villámgyors kézbesítés'],
    ['t_eloadas', 'Előadásrögzítés'], ['t_kepkeveres', 'Képkeverés / streaming'], ['t_hang', 'Hangtechnika'], ['t_feny', 'Fénytechnika'],
    ['quotePrice', 'Ajánlati ár (nettó Ft)'], ['contactName', 'Kapcsolattartó'], ['contactPhone', 'Telefon'], ['contactEmail', 'E-mail'],
    ['techPlan', 'Forgatási és technikai terv'], ['notes', 'Jegyzetek'], ['deliveryLink', 'Átadási link'], ['deliveredAt', 'Átadva'],
    ['folderId', 'Drive mappa azonosító'], ['createdAt', 'Létrehozva'], ['updatedAt', 'Módosítva'], ['updatedBy', 'Módosította'],
    ['mutationId', 'Utolsó műveletazonosító'], ['listSentAt', 'Eszközlista kiküldve'], ['listSentTo', 'Eszközlista címzettjei'],
    ['calEventId', 'Naptár esemény azonosító'],
    ['er_total', 'ER: teljes alakos kamera'], ['er_close', 'ER: közeli kamera'], ['er_crowd', 'ER: közönség kamera'], ['er_slides', 'ER: diák rögzítése'],
    ['er_drone', 'ER: drón'], ['er_stream', 'ER: élő közvetítés / élő vágás'], ['er_post', 'ER: előadások utómunkája'], ['er_res', 'ER: felbontás'],
    ['er_clips', 'ER: kivágások (db)'], ['er_subs', 'ER: feliratozás (db)'], ['er_rooms', 'ER: termek száma'],
    ['short60', 'Short 40–60 mp (db)'], ['foto_db', 'Fotók (db)'], ['er_zoom', 'ER: közeli vágói belenagyítással'], ['dueAt', 'Átadási határidő (egyedi)'], ['fees', 'Termelői díjak (JSON)'], ['budgetMode', 'Termelői keret módja'], ['budgetVal', 'Termelői keret (% vagy Ft)'], ['crewNotes', 'Személyes jegyzetek (JSON)'], ['rentals', 'Bérelt eszközök (JSON)'], ['deliveryNotes', 'Átadási észrevételek'], ['siteOk', 'Helyszíni munka rendben'], ['siteReport', 'Helyszíni beszámoló'], ['clientTax', 'Ügyfél adószáma'], ['clientAddress', 'Ügyfél székhelye'], ['t_vizual', 'Vizuáltechnika'], ['penalties', 'Díjcsökkentések (JSON)'], ['er_summary', 'ER: összefoglaló videó (db)'], ['stepsDone', 'Kipipált lépések'], ['dueKept', 'Átadási határidő tartva'], ['crewDays', 'Munkanapok (JSON)'], ['endTime', 'Távozás (kb.)'], ['er_total_n', 'ER: teljes alakos kamerák (db)'], ['er_close_n', 'ER: közeli kamerák (db)'], ['er_creative', 'ER: kreatív kamera'], ['er_creative_n', 'ER: kreatív kamerák (db)'], ['budgetRequest', 'Termelői keret jóváhagyása (JSON)'], ['er_post_n', 'ER: utómunkás termek (db)'], ['x_foto_n', 'Fotósok a helyszínen (db)'], ['crewFinal', 'Csapat véglegesítve (JSON)'], ['leadvaAt', 'Videók leadva (dátum)'], ['payStatus', 'Fizetési állapot'], ['lastStartTime', 'Utolsó nap: érkezés'], ['lastEndTime', 'Utolsó nap: távozás (kb.)'], ['cancelReason', 'Lemondás oka'], ['leadRemote', 'Projektvezető távolról'], ['extras', 'Extra szolgáltatások (JSON, nettó)'], ['editOnsite', 'Helyszíni vágó'], ['rawSentAt', 'Nyersanyag e-mail elküldve'], ['deliveryPass', 'Videó jelszava'], ['int_sarok', 'Interjúsarok videók (db)'], ['int_resztvevo', 'Résztvevői interjúk (db)'], ['i_sarok', 'Interjúsarok (forgatás)'], ['i_stand', 'Interjúztatás a standnál'], ['editTasks', 'Vágói feladatok (JSON)'], ['deliveryLinks', 'További átadási linkek (JSON)'], ['eqFinal', 'Eszközök véglegesítve (JSON)'], ['recRooms', 'Előadásrögzítés termei (JSON)'], ['videos', 'Videók követése (JSON)'], ['invites', 'Meghívások (JSON)'], ['payOffset', 'Beszámítva ide (projekt)'], ['preDeal', 'Előfoglalás – lehetőség azonosító'], ['days', 'További napok (JSON)'], ['reviewAt', 'Google-értékelés kérve'], ['reviewClick', 'Google-értékelés megnyitva'], ['reviewRemAt', 'Google-értékelés emlékeztető'], ['reviewMail', 'Google-értékelés levelek (JSON)'], ['vidFlow', 'Videó-átadás jóváhagyás nélkül (JSON)'], ['rawHand', 'Nyersanyag átadása az ügyfélnek (JSON)']] },
  crew: { tab: 'Stáb', cols: [
    ['id', 'Azonosító (ne módosítsd)'], ['name', 'Név'], ['roles', 'Szerepek'], ['type', 'Jogviszony'], ['phone', 'Telefon'],
    ['email', 'E-mail'], ['dayRate', 'Napidíj (nettó Ft)'], ['note', 'Megjegyzés'], ['createdAt', 'Létrehozva'], ['updatedAt', 'Módosítva'],
    ['priority', 'Prioritás (1–3)'], ['company', 'Vállalkozás'], ['skills', 'Részletek'], ['vat', 'ÁFA (aam = alanyi adómentes, afa = áfakörös)'], ['tax', 'Adószám'], ['notify', 'Értesítési beállítások (JSON)'], ['nick', 'Becenév (a felületen)']] },
  inventory: { tab: 'Leltár', cols: [
    ['id', 'Azonosító (ne módosítsd)'], ['name', 'Megnevezés'], ['category', 'Kategória'], ['qty', 'Darab'], ['condition', 'Állapot'],
    ['serial', 'Azonosító / sorozatszám'], ['value', 'Beszerzési érték / db (Ft)'], ['note', 'Megjegyzés'], ['createdAt', 'Létrehozva'], ['updatedAt', 'Módosítva'],
    ['location', 'Tárolási hely'], ['format', 'Szenzorméret (FF / Crop)']] },
  clients: { tab: 'Ügyfelek', cols: [
    ['id', 'Azonosító (ne módosítsd)'], ['name', 'Cégnév'], ['tax', 'Adószám'], ['address', 'Székhely'], ['contactName', 'Kapcsolattartó'],
    ['contactPhone', 'Telefon'], ['contactEmail', 'E-mail'], ['note', 'Megjegyzés'], ['createdAt', 'Létrehozva'], ['updatedAt', 'Módosítva'], ['rep', 'Cég képviselője (aláíró)'], ['repPhone', 'Képviselő telefonszáma'], ['repEmail', 'Képviselő e-mail-címe'], ['contactTitle', 'Kapcsolattartó titulusa'], ['repTitle', 'Képviselő titulusa'], ['tigMail', 'TIG e-mail sablon (JSON)'], ['billEmail', 'Pénzügyi e-mail (számla másolat)'], ['vidMail', 'Videó jóváhagyás e-mail sablon'], ['country', 'Ország (külföldi cégnél, ISO kód)'], ['finName', 'Pénzügyi kapcsolattartó'], ['finPhone', 'Pénzügyi kapcsolattartó telefonszáma'], ['finTitle', 'Pénzügyi kapcsolattartó titulusa'], ['remindMail', 'Fizetési emlékeztető e-mail sablon (JSON)'], ['dirMail', 'Mappa-link e-mail sablon (JSON)'], ['dlMail', 'Videó-kiküldés e-mail sablon (JSON)'], ['portal', 'Ügyfélportál hozzáférés (JSON)']] },
  finIncome: { tab: 'Bevételek', cols: [
    ['id', 'Azonosító (ne módosítsd)'], ['month', 'Hónap'], ['day', 'Nap'], ['name', 'Megnevezés'], ['payStatus', 'Fizetési állapot'], ['amount', 'Díjazás (nettó Ft)'],
    ['prod', 'Termelési költség (Ft)'], ['profit', 'Nyereség (Ft)'], ['ceo', 'Ügyvezető (Ft)'], ['rezsi', 'Eszköz, rezsi (Ft)'], ['marketing', 'Marketing (Ft)'],
    ['legacy', 'Régi táblázatból'], ['note', 'Megjegyzés'], ['people', 'Szakemberek (régi)']] },
  finExpense: { tab: 'Kiadások', cols: [
    ['id', 'Azonosító (ne módosítsd)'], ['name', 'Megnevezés'], ['fund', 'Alap (rezsi / marketing)'], ['kind', 'Típus (fix / egyszeri)'], ['month', 'Hónap (egyszeri)'],
    ['from', 'Ettől (fix)'], ['to', 'Eddig (fix)'], ['amount', 'Összeg (Ft)'], ['legacy', 'Régi táblázatból'], ['note', 'Megjegyzés']] },
  finLoan: { tab: 'Tagi kölcsön', cols: [
    ['id', 'Azonosító (ne módosítsd)'], ['date', 'Dátum'], ['kind', 'Befizetés / visszafizetés'], ['amount', 'Összeg (Ft)'], ['note', 'Megjegyzés'], ['bank', 'Bank'], ['bank2', 'Másik számla (honnan / hova)']] },
  finInvoice: { tab: 'Számlák', cols: [
    ['id', 'Azonosító (ne módosítsd)'], ['no', 'Számlaszám'], ['kind', 'Típus (szamla / dijbekero)'], ['projectId', 'Projekt azonosító'], ['incomeId', 'Bevételi sor azonosító'],
    ['buyer', 'Vevő'], ['date', 'Kelt'], ['due', 'Fizetési határidő'], ['invNet', 'Nettó (Ft)'], ['invGross', 'Bruttó (Ft)'], ['invPaid', 'Kifizetve (Ft)'],
    ['paidAt', 'Kifizetés dátuma'], ['payMethod', 'Fizetési mód'], ['createdAt', 'Rögzítve'], ['createdBy', 'Rögzítette'], ['checkedAt', 'Utoljára ellenőrizve'], ['note', 'Megjegyzés'], ['items', 'Tételek (JSON)'], ['ref', 'Kapcsolódó bizonylat'], ['projectIds', 'További projektek (közös számla)'], ['tigId', 'TIG azonosító'], ['manual', 'Kézi rögzítés (1)'], ['issuer', 'Kiállító (kft / ev)'], ['fileUrl', 'Bizonylat fájl (link)'], ['advType', 'Előleg típusa (elolegszamla = levonható előlegszámla / szamla = díjbekérő alapján sima számla)'], ['payProof', 'Fizetési igazolás (banki tranzakció, link)'], ['remindAt', 'Fizetési emlékeztető elküldve (utolsó)'], ['remindLog', 'Fizetési emlékeztetők (JSON)']] },
  finTig: { tab: 'Teljesítésigazolások', cols: [
    ['id', 'Azonosító (ne módosítsd)'], ['client', 'Ügyfél'], ['month', 'Hónap'], ['issuer', 'Szolgáltató'], ['projectIds', 'Projektek'], ['rows', 'Tételek (JSON)'], ['total', 'Összesen (nettó Ft)'],
    ['url', 'PDF (link)'], ['fileName', 'Fájlnév'], ['status', 'Állapot (kikuldve / jovahagyva / szamlazva)'], ['approvedAt', 'Jóváhagyva'], ['invoiceNo', 'Számlaszám'], ['createdAt', 'Rögzítve'], ['createdBy', 'Rögzítette'], ['clientAddress', 'Megrendelő címe'], ['clientTax', 'Megrendelő adószáma'], ['fileId', 'Drive-fájl azonosító'], ['sentAt', 'E-mailben elküldve'], ['sentTo', 'Címzett']] },
  finBilling: { tab: 'Szerződések', cols: [
    ['id', 'Azonosító (ne módosítsd)'], ['projectId', 'Projekt azonosító'], ['contractStatus', 'Szerződés állapota'], ['contractUrl', 'Szerződés (link)'], ['contractName', 'Szerződés fájlneve'],
    ['contractFileId', 'Drive-fájl azonosító'], ['contractAt', 'Feltöltve'], ['contractBy', 'Feltöltötte'], ['mode', 'Konstrukció (eloleg / egyben)'], ['advancePct', 'Foglaló (%)'],
    ['poNumber', 'Megrendelésszám / PO'], ['note', 'Megjegyzés'], ['updatedAt', 'Módosítva'], ['updatedBy', 'Módosította'], ['signedAt', 'Aláírás dátuma'],
    ['ceoPct', 'Értékesítés % (egyedi)'], ['rezsiPct', 'Eszköz, rezsi % (egyedi)'], ['noFinal', 'Végszámla nem kell (1)'], ['tigMode', 'TIG (kell / nemkell / üres = ügyfél szerint)'], ['mktProject', 'Saját marketing projekt (1)'], ['watermark', 'Vízjel a videókon (1 / 0 / üres = Sales App szerint)']] },
  finFramework: { tab: 'Keretszerződések', cols: [
    ['id', 'Azonosító (ne módosítsd)'], ['client', 'Ügyfél'], ['url', 'Szerződés (link)'], ['fileName', 'Fájlnév'], ['fileId', 'Drive-fájl azonosító'],
    ['signedAt', 'Aláírás dátuma'], ['validTo', 'Érvényes eddig'], ['note', 'Megjegyzés'], ['createdAt', 'Rögzítve'], ['createdBy', 'Rögzítette'], ['mode', 'Típus (üres = keretszerződés, nemkell = nem igényel)']] },
  payStatus: { tab: 'Számlák és kifizetések', cols: [
    ['id', 'Azonosító (ne módosítsd)'], ['month', 'Hónap'], ['crewId', 'Munkatárs azonosító'], ['crewName', 'Munkatárs'], ['invoicedAt', 'Számlát kiállította'], ['invoicedBy', 'Rögzítette (számla)'], ['paidAt', 'Számla fizetve'], ['paidBy', 'Rögzítette (fizetés)'], ['invoiceNo', 'Számlaszám (NAV)'], ['invoiceNet', 'Számla nettó (NAV)'], ['invoiceTax', 'Szállító adószáma (NAV)'], ['invoiceMatch', 'Összeg egyezik (ok / diff)']] },
  paySent: { tab: 'Díjösszesítők', cols: [
    ['id', 'Azonosító (ne módosítsd)'], ['month', 'Hónap'], ['crewId', 'Munkatárs azonosító'], ['crewName', 'Munkatárs'], ['email', 'E-mail'], ['amount', 'Kifizetendő (nettó Ft)'], ['sentAt', 'Kiküldve'], ['sentBy', 'Küldte'], ['subject', 'Tárgy'], ['html', 'A kiküldött levél (HTML)'], ['incl', 'Belefoglalt korábbi hónapok (JSON)']] },
  payAdjust: { tab: 'Fizetési korrekciók', cols: [
    ['id', 'Azonosító (ne módosítsd)'], ['month', 'Hónap'], ['crewId', 'Munkatárs azonosító'], ['crewName', 'Munkatárs'], ['amount', 'Korrekció (nettó Ft, + / −)'], ['note', 'Megjegyzés'], ['updatedAt', 'Módosítva'], ['updatedBy', 'Módosította']] },
  deals: { tab: 'Értékesítés', cols: [
    ['id', 'Azonosító (ne módosítsd)'], ['title', 'Megnevezés'], ['client', 'Ügyfél'], ['contactName', 'Kapcsolattartó'], ['contactEmail', 'E-mail'], ['contactPhone', 'Telefon'],
    ['eventType', 'Rendezvény típusa'], ['venue', 'Helyszín'], ['eventDate', 'Rendezvény dátuma'], ['value', 'Várható érték (nettó Ft)'], ['stage', 'Szakasz'], ['chance', 'Esély (%)'],
    ['source', 'Forrás'], ['nextStep', 'Következő lépés'], ['nextDate', 'Következő lépés dátuma'], ['ownerId', 'Értékesítő azonosító'], ['ownerName', 'Értékesítő'],
    ['note', 'Megjegyzés'], ['lostReason', 'Elvesztés oka'], ['projectId', 'Projekt azonosító'], ['wonAt', 'Szerződve'], ['closedAt', 'Lezárva'],
    ['createdAt', 'Létrehozva'], ['createdBy', 'Létrehozta'], ['updatedAt', 'Módosítva'], ['updatedBy', 'Módosította'], ['commPct', 'Jutalék (%)'], ['commAmt', 'Jutalék (Ft)'], ['services', 'Szóba jövő szolgáltatások'], ['commManual', 'Jutalék kézzel (%)'], ['commAuto', 'Jutalék automatikusan (Sales App)'], ['contactEmail2', 'Másodlagos e-mail']] },   // új oszlop mindig a végére
  officeRent: { tab: 'Irodabérlet', cols: [
    ['id', 'Azonosító (ne módosítsd)'], ['crewId', 'Munkatárs azonosító'], ['crewName', 'Munkatárs'], ['month', 'Hónap'], ['amount', 'Irodabérleti díj (nettó Ft)'], ['updatedAt', 'Módosítva'], ['updatedBy', 'Módosította']] },
  crewDocs: { tab: 'Munkatársi szerződések', cols: [
    ['id', 'Azonosító (ne módosítsd)'], ['crewId', 'Munkatárs azonosító'], ['crewName', 'Munkatárs'], ['title', 'Megnevezés'], ['fileName', 'Fájlnév'], ['fileId', 'Drive-fájl azonosító'],
    ['mime', 'Fájltípus'], ['signedAt', 'Aláírás dátuma'], ['note', 'Megjegyzés'], ['createdAt', 'Feltöltve'], ['createdBy', 'Feltöltötte']] },
  crewAssign: { tab: 'Stábbeosztás', assign: true, cols: [
    ['projectId', 'Projekt azonosító'], ['crewId', 'Munkatárs azonosító'], ['role', 'Szerep'], ['projectName', 'Projekt'], ['crewName', 'Munkatárs']] },
  eqAssign: { tab: 'Eszközbeosztás', assign: true, cols: [
    ['projectId', 'Projekt azonosító'], ['itemId', 'Eszköz azonosító'], ['qty', 'Darab'], ['projectName', 'Projekt'], ['itemName', 'Eszköz'],
    ['crewId', 'Felelős azonosító'], ['crewName', 'Felelős (kinél van)']] },
  hsLinks: { tab: 'HubSpot-kapcsolatok', cols: [   // app-rekord ↔ HubSpot-objektum (lehetőség → deal, ügyfél → cég / kapcsolattartó)
    ['id', 'Azonosító (ne módosítsd)'], ['hsDeal', 'HubSpot deal'], ['hsContact', 'HubSpot kapcsolattartó'], ['hsCompany', 'HubSpot cég'], ['updatedAt', 'Szinkronizálva'], ['hsPull', 'HubSpotból frissítve']] },
  gReviews: { tab: 'Google-értékelések', cols: [   // a Google Cégprofil értékelései (naponta behúzva), ügyfélhez párosítva
    ['id', 'Azonosító (ne módosítsd)'], ['author', 'Értékelő'], ['stars', 'Csillag'], ['text', 'Szöveg'], ['createdAt', 'Írta'], ['updatedAt', 'Módosítva'], ['reply', 'Válaszunk'], ['replyAt', 'Válasz ideje'], ['client', 'Ügyfél (párosítva)'], ['manual', 'Kézi párosítás (1)'], ['photo', 'Profilkép']] },
  bankTx: { tab: 'Banki tranzakciók', cols: [   // számlázz.hu Online pénzügyi adatkapcsolat: a fiók banki tételei (a párosítatlanok is)
    ['id', 'Azonosító (ne módosítsd)'], ['szId', 'számlázz.hu azonosító'], ['account', 'Bankszámla'], ['valueDate', 'Értéknap'], ['dir', 'Irány (BE / KI)'], ['type', 'Típus'], ['technical', 'Technikai (1)'],
    ['amount', 'Összeg'], ['currency', 'Devizanem'], ['partnerName', 'Partner neve'], ['partnerAccount', 'Partner bankszámla'], ['note', 'Közlemény'], ['receivedAt', 'Beérkezett'],
    ['matchInvoice', 'Javasolt bizonylat (azonosító)'], ['matchScore', 'Párosítás erőssége'], ['status', 'Állapot (javaslat / parositva / elvetve)'], ['handledBy', 'Kezelte'], ['handledAt', 'Kezelve'], ['kulcsAt', 'Kulcs banki feladás (mikor, ki)']] },
  szDocs: { tab: 'Számlázz.hu bizonylatok', cols: [   // Online pénzügyi adatkapcsolat: kimenő (ki) és bejövő (be) számlák
    ['id', 'Azonosító (ne módosítsd)'], ['kind', 'Irány (ki / be)'], ['szId', 'számlázz.hu azonosító'], ['no', 'Számlaszám'], ['type', 'Típus (SZ, SS, ES, VS, D…)'], ['kelt', 'Kelt'], ['telj', 'Teljesítés'], ['fizh', 'Fizetési határidő'],
    ['payMethod', 'Fizetési mód'], ['partnerName', 'Partner'], ['partnerTax', 'Partner adószáma'], ['partnerAccount', 'Partner bankszámla'], ['net', 'Nettó'], ['vat', 'ÁFA'], ['gross', 'Bruttó'], ['currency', 'Devizanem'],
    ['paid', 'Kifizetve (összesen)'], ['paidAt', 'Utolsó kifizetés'], ['storno', 'Sztornózva (1)'], ['items', 'Tételek'], ['pdfUrl', 'PDF (Drive)'], ['receivedAt', 'Beérkezett'], ['crewId', 'Munkatárs (bejövő)'],
    ['status', 'Állapot (stab / kiadas / elvetve)'], ['expenseId', 'Kiadás sor'], ['handledBy', 'Kezelte'], ['handledAt', 'Kezelve']] },
  dealDays: { tab: 'Lehetőségek napjai', cols: [   // többnapos rendezvény: a lehetőség utolsó napja (az Értékesítés lapra nem kerül új oszlop)
    ['id', 'Lehetőség azonosító (ne módosítsd)'], ['eventEnd', 'Rendezvény utolsó napja'], ['updatedAt', 'Módosítva'], ['updatedBy', 'Módosította'], ['days', 'Munkanapok (vesszővel)']] },
  timeoff: { tab: 'Szabadságok', cols: [   // munkatársak szabadsága / nem elérhető napjai (Ervin, 2026-11-30) – a szakember a sajátját írja, jóváhagyás nincs
    ['id', 'Azonosító (ne módosítsd)'], ['crewId', 'Munkatárs azonosító'], ['crewName', 'Munkatárs'], ['from', 'Első nap'], ['to', 'Utolsó nap'], ['half', 'Napszak (de / du / üres = egész nap)'],
    ['kind', 'Típus (szabadsag / beteg / egyeb)'], ['note', 'Megjegyzés'], ['calEventId', 'Naptárbejegyzés'], ['createdAt', 'Felvéve'], ['createdBy', 'Felvette'], ['updatedAt', 'Módosítva'], ['updatedBy', 'Módosította']] }
};
const NUM_FIELDS = new Set(['budgetVal', 'er_rooms', 'er_clips', 'er_subs', 'er_summary', 'er_total_n', 'er_close_n', 'er_creative_n', 'er_post_n', 'x_foto_n', 'priority', 'hours', 'aftermovie', 'interju', 'int_sarok', 'int_resztvevo', 'short60', 'short30', 'short15', 'foto_db', 'quotePrice', 'dayRate', 'qty', 'value', 'amount', 'prod', 'profit', 'ceo', 'rezsi', 'marketing', 'invNet', 'invGross', 'invPaid', 'advancePct']);
const BOOL_FIELDS = new Set(FLAGS.concat(['legacy', 'leadRemote', 'editOnsite']));
const DATE_FIELDS = new Set(['date', 'endDate', 'deliveredAt', 'dueAt', 'eventEnd']);
const CONDITION_LABELS = { ok: 'Üzemképes', javitas: 'Javításra vár', szerviz: 'Szervizben', selejt: 'Selejtezett' };
const STATUS_LABELS = { egyeztetes: 'Egyeztetés', tervezes: 'Tervezés', helyszin: 'Helyszíni munka', utomunka: 'Utómunka', leadva: 'Videók leadva', jovahagyas: 'Jóváhagyásra vár', atadva: 'Kész', lemondva: 'Lemondva' };
const ID_RE = /^[A-Za-z0-9-]{8,64}$/;
/** Megszólítás: a (magyar sorrendű) név első keresztneve – „Gál Norbert Sándor” → Norbert, „Dr. Kiss Anna” → Anna. */
/* megszólítás / feladónév a levelekben: a szakember beceneve (pl. Nándi, Nóri), ha van; különben a keresztnév (Ervin, 2026-12-01) */
function nick_(name, email) {
  try { const em = String(email || '').trim().toLowerCase(), nm = String(name || '').replace(/\s+/g, ' ').trim().toLowerCase();
    if (em || nm) { const c = readAll_('crew').find(x => String(x.nick || '').trim() && ((em && String(x.email || '').toLowerCase().split(/[,;\s]+/).indexOf(em) >= 0) || (nm && String(x.name || '').replace(/\s+/g, ' ').trim().toLowerCase() === nm))); if (c) return String(c.nick).trim(); } } catch (e) {}
  return huFirst_(name) || String(name || ''); }
function huFirst_(n) { const w = String(n || '').replace(/\([^)]*\)/g, ' ').split(',')[0].trim().split(/\s+/).filter(x => x && !/^(dr|prof|ifj|id|özv|med|habil)\.?$/i.test(x)); return w.length > 1 ? w[1] : w[0] || ''; }

/* ===================== WEBALKALMAZÁS ===================== */
function doGet(e) {
  if (e && e.parameter && e.parameter.p) { const g = getWriteBounce_(e.parameter.p); if (g) return g; return api_(e.parameter.p); }
  return ContentService.createTextOutput(JSON.stringify({ ok: true, app: APP_TITLE, frontend: FRONTEND_URL }))
    .setMimeType(ContentService.MimeType.JSON);
}

/** A felület kérései: GET ?p=... (rövid kérések) vagy POST törzs (hosszú kérések). Tartalom: { fn, args }. */
function doPost(e) {
  if (e && e.parameter && e.parameter.ipn) return szIpn_(e);   // számlázz.hu fizetési értesítés (IPN)
  if (e && e.parameter && e.parameter.gbppush) return gbpPushIn_(e);   // Google Cégprofil: új értékelés (Pub/Sub → /api/gbp-push)
  return api_((e && e.postData && e.postData.contents) || '{}');
}

function api_(raw) {
  let out;
  try {
    const body = JSON.parse(raw || '{}');
    const fn = String(body.fn || ''), args = Array.isArray(body.args) ? body.args : [];
    IN_TXT_ = new Set(); try { inTxtCollect_(args, IN_TXT_, 0); } catch (e) {} SESS_EXT_ = false;
    NQ_CTX_ = fn === 'rpc' ? 'app: ' + String(args[1] || '') : fn;   // adatbázis-forgalom: melyik művelet kérdezte
    perfStart_(fn === 'rpc' ? String(args[1] || '') : fn);
    let data;
    const run = () => {
    if (fn === 'rpc') return rpc(args[0], args[1], args[2]);
    else if (fn === 'googleLogin') return googleLogin(args[0]);
    else if (fn === 'clientReview') return clientReview_(args[0]);
    else if (fn === 'clientInfo') return clientInfo_(args[0], args[1] !== 'preview' && !staffTok_(args[3]), args[2]);   // bejelentkezett csapattag megnyitása nem számít az ügyfél megnyitásának   // nyilvános: az ügyfél jóváhagyó oldala (aláírt kulccsal)
    else if (fn === 'portalLogin') return portalLogin_(args[0]);   // ügyfélportál (79_ugyfelportal): saját munkamenet, csak a szűrt kanban
    else if (fn === 'portalBoard') return portalBoard_(args[0], args[1], args[2]);   // a 3. (belső előnézet: ügyfél azonosító / név / e-mail) nélkül mindig az első ügyfél jött fel
    else if (fn === 'portalLogout') return portalLogout_(args[0]);
    else if (fn === 'portalBrief') return portalBrief_(args[0], args[1], args[2], args[3]);   // az ügyfél briefje a portálról (79_ugyfelportal)
    else if (fn === 'pvJobs') return pvJobs_(args[0]);   // nyilvános, de GitHub OIDC-tokennel: a könnyített előnézet készítőjének teendői (78_elonezet)
    else if (fn === 'pvDone') return pvDone_(args[0], args[1]);
    else if (fn === 'clientRelink') return clientRelink_(args[0], args[1]);   // nyilvános (aláírt kulccsal): nem lejátszható pCloud-videó önjavító párosítása (77_pcloud)
    else if (fn === 'clientTrFolders') return clientTrFolders_(args[0], args[1]);   // nyilvános (aláírt kulccsal): angol ügyfélnél a galéria mappacímei angolul
    else if (fn === 'clientDecide') return pubOnce_(fn, args, () => clientDecide_(args[0], args[1], args[2], args[3]));   // párhuzamos másodpéldány (dupla kérés) megvárja az elsőt, utána az állapot alapján már nem dönt újra
    else if (fn === 'clientUpDel') return clientUpDel_(args[0], args[1], args[2]);
    else if (fn === 'clientUpStart') return clientUpStart_(args[0], args[1], args[2], args[3], args[4], args[5]);   // nyilvános (aláírt kulccsal): az ügyfél fájlfeltöltése
    else if (fn === 'clientUpChunk') return clientUpChunk_(args[0], args[1], args[2], args[3]);
    else if (fn === 'clientUpDone') return clientUpDone_(args[0], args[1], args[2]);   // nyilvános (aláírt kulccsal): a közvetlenül feltöltött fájl lezárása
    else if (fn === 'clientQuote') return clientQuote_(args[0]);   // nyilvános: fizetős javítás árajánlata
    else if (fn === 'clientQuoteDecide') return pubOnce_(fn, args, () => clientQuoteDecide_(args[0], args[1], args[2]));
    else if (fn === 'dbStatus') return dbStatus_(args[0] === 'sizes');   // nyilvános, titok nélkül: melyik adatbázis aktív, és óránként mi kérdezte a Neont (a Vercel /api/dbstatus mutatja)
    else if (fn === 'szBank' || fn === 'szData') return szDataIn_(args[0], args[1]);   // nyilvános (a Vercel /api/szbank továbbítja): a számlázz.hu banki tranzakciója, azonosító kulccsal
    else if (fn === 'jobsRun') { const r = jobsRun_(); try { if (r && (r.failed || r.of >= 25 || r.error)) CacheService.getScriptCache().put('jobs_hot', '1', 1800); } catch (e) { } return r; }   // nyilvános, titok nélkül: a gyors út által sorba tett levelek / szinkronok elvégzése (csak a sorban lévőket végzi el)
    else if (fn === 'arkPrices') return arkPrices_();   // nyilvános: az árkalkulátorok (kalkulator.lumosmotion.hu) árai
    else throw new Error('Ismeretlen művelet.');
    };
    const exec = () => { const d0 = run();
      if (DB_) { try { dbFlush_(); }
        catch (fe) { /* betöltés / olvasó kérés: a karbantartó lépések (pl. lejárt meghívó, egyszeri átalakítás) ütköző írása nem buktatja el a kérést – a következő betöltés újra elvégzi */
          if (!(/^CONFLICT_DB/.test(String(fe && fe.message)) && fn === 'rpc' && (String(args[1]) === 'bootstrap' || READ_ONLY_RPC_[String(args[1])]))) throw fe;
          Logger.log('Betöltéskori karbantartó írás elhalasztva (ütközés): ' + String(args[1])); Object.keys(DB_.sheets).forEach(k => { DB_.sheets[k].dirty = false; }); try { dbFlush_(); } catch (e3) { } } }
      if (fn === 'googleLogin' || SESS_EXT_ || (fn === 'rpc' && (!READ_ONLY_RPC_[String(args[1])] || /^(bootstrap|setViewAs|logout)$/.test(String(args[1]))))) kvMirror_();   // nézetváltás / kilépés: a munkamenet a gyors úton is azonnal az új
      else if ((fn === 'rpc' || fn === 'jobsRun') && typeof GAS_BUILD_ !== 'undefined') { try { if (CacheService.getScriptCache().get('kv_mirror_b') !== String(GAS_BUILD_)) kvMirror_(); } catch (e) { } }
      return d0; };
    /* ismétlésbiztos írás (2026-12-12): ugyanaz a kérés (kérésazonosító) legfeljebb egyszer fut le – a másodpéldány az első eredményét kapja */
    try { const rid = fn === 'rpc' && !READ_ONLY_RPC_[String(args[1])] && RID_OK_.test(String(args[3] || '')) ? String(args[3]) : '';
      data = rid ? ridRun_(rid, String(args[1]), args[0], exec) : exec(); }   // új telepítés után az első kérés frissíti a tükröt (a gyors út csak egyező kóddal dolgozik)   // a gyors út a belépéseket, nézetváltásokat, beállításokat a Neon-tükörből látja
    catch (e1) { if (!DB_ || !neonDown_(e1)) throw e1; neonFailed_(e1); throw new Error('Az adatbázis most nem érhető el – várj egy percet, és próbáld újra.'); }   /* a kérést nem futtatjuk újra (egy számla vagy levél már kimehetett); tartós kiesésnél vált a táblázatra */
    out = { ok: true, data: data === undefined ? null : data };
    try { out.pf = perfEnd_(true); } catch (e) {}
  } catch (err) {
    try { if (DB_) { Object.keys(DB_.sheets).forEach(k => { DB_.sheets[k].dirty = false; }); dbFlush_(); } } catch (e2) { }   // hibánál a félkész módosításokat eldobjuk, csak a napló megy
    out = { ok: false, error: String((err && err.message) || err) };
    try { out.pf = perfEnd_(false); } catch (e) {}
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

/* ===================== ISMÉTLÉSBIZTOS ÍRÁS (2026-12-12) =====================
   Egy kattintásra két számla készült (E-LUMOS-2026-27/28): ugyanaz a kérés kétszer érkezett a háttérhez. Általános védelem, minden írásra,
   időkorlát nélkül:
   1) Kérésazonosító (rid): a felület minden íráshoz egyedi azonosítót küld (args[3]); ugyanaz az azonosító legfeljebb EGYSZER fut le.
      A másodpéldány az első eredményét kapja (ha az még fut: „RID_RUN”, a felület megvárja). Az állapot tartósan a Neonban (lpm_rid),
      Neon nélkül a Script Propertiesben. Így a felület hálózati hiba után is nyugodtan újraküldheti ugyanazt – nem fut le kétszer.
      A gyors út (Vercel) ugyanabban a tranzakcióban jegyzi be az azonosítót, amelyben az adatokat írja: ha közben az Apps Script már
      elvégezte, a gyors út írása elakad (egyedi kulcs), és semmit nem változtat.
   2) GET-tel érkező írás (régi, nyitva hagyott lapok): nem fut le – „adat nélküli” választ kap, amire a felület (2026-11-28 óta) magától
      POST-tal küldi újra. A GET-et a böngésző / a Google ismételheti, a POST-ot nem.
   3) Az ügyfél nyilvános döntései (jóváhagyás, ajánlat elfogadása): a párhuzamos másodpéldány megvárja az elsőt, utána az állapot alapján
      már nem dönt újra.
   Elakadt futás (a Google 6 percnél leállítja) „bizonytalan”: nem fut le újra magától, a felhasználó dönt. */
const RID_OK_ = /^[A-Za-z0-9_.-]{10,80}$/, RID_RUN_MAX_MS_ = 7 * 60e3, RID_RES_MAX_ = 300000;
const RID_DDL_ = "CREATE TABLE IF NOT EXISTS lpm_rid (rid text PRIMARY KEY, name text NOT NULL DEFAULT '', ex text NOT NULL DEFAULT '', st text NOT NULL, res text NOT NULL DEFAULT '', at timestamptz NOT NULL DEFAULT now())";
/* olvasó műveletek: ezek GET-tel is mehetnek (a felület READ_RE listájával egyezik; ami nincs benne, POST-ra terelődik – az csak lassabb, nem hiba) */
const GET_READ_RE_ = /^(recAudio|pcLinkPw|vidAutoPreview|mentionList|perfStats|pcloudProjLink|vidUpChunk|vidUpStart|vidUpPrep|vidUpOrphans|pnUpChunk|pnUpStart|recUpChunk|recUpStart|recList|vidShareFiles|emailCheck|contractPdf|gbpList|companyIndex|hsClientLinks|ctTplList|clientInvoices|inviteStatus|crewAddress|crewContractTpl|inviteCancelInfo|viewBoot|hsActivity|contractTpl|bootstrap|finData|calendarEvents|dataVer|dbPing|geoSearch|getLog|settingsData|szPdf|szSearch|szPeek|lookupTaxpayer|hubspot(?!ContactLink)\w*|changesList|projectHistory|\w*Preview|mySignature|crewDocGet|clientDocs|clientFolder|deliverRecipients|cancelRecipients|navInvoices|tigReplies|paySentHtml|arkPricesGet|projSales|setViewAs|logout|whoAmI)$/;
const isFastRt_ = () => typeof __need === 'function';   // a gyors úton (Vercel) fut-e a kód
/** GET-tel érkezett írás: nem futtatjuk – adat nélküli válasz, amire a felület POST-tal küldi újra. */
function getWriteBounce_(raw) {
  let b = null; try { b = JSON.parse(raw || '{}'); } catch (e) { return null; }
  const fn = String(b && b.fn || ''), name = String(b && Array.isArray(b.args) ? b.args[1] || '' : '');
  if (fn !== 'rpc' || READ_ONLY_RPC_[name] || GET_READ_RE_.test(name)) return null;
  try { Logger.log('GET-tel érkezett írás POST-ra terelve: ' + name); } catch (e) { }
  return ContentService.createTextOutput(JSON.stringify({ ok: true, post: 1 })).setMimeType(ContentService.MimeType.JSON);
}
/** Az azonosítók tárolója: Neon (lpm_rid), Neon nélkül Script Properties (zár alatt). */
function ridStore_() {
  if (dbOn_()) return {
    /* bejegyzés + a meglévő állapot egy körben (egy tranzakció): ha a hálózati hiba miatt a neonSql_ megismétli, az ex (futásazonosító) mutatja, hogy a mienk */
    claim: (k, name, ex) => { const r = neonSql_([{ query: RID_DDL_ }, { query: "INSERT INTO lpm_rid (rid, name, ex, st) VALUES ($1, $2, $3, 'run') ON CONFLICT (rid) DO NOTHING", params: [k, name, ex] },
      { query: "SELECT st, res, ex, (extract(epoch from now() - at) * 1000)::bigint::text FROM lpm_rid WHERE rid = $1", params: [k] }])[2]; const x = (r && r.rows || [])[0];
      return x ? { st: String(x[0]), res: String(x[1] || ''), ex: String(x[2] || ''), age: Number(x[3]) || 0 } : null; },
    set: (k, st, res) => { neonSql_([{ query: 'UPDATE lpm_rid SET st = $2, res = $3, at = now() WHERE rid = $1', params: [k, st, res] }]); },
    del: k => { neonSql_([{ query: 'DELETE FROM lpm_rid WHERE rid = $1', params: [k] }]); },
    gc: () => { neonSql_([{ query: "DELETE FROM lpm_rid WHERE at < now() - interval '60 days'" }]); }   // takarítás: két hónapos kérést már senki nem küld újra
  };
  const P = PropertiesService.getScriptProperties(), K = k => 'rid_' + sha256hex_(k).slice(0, 40), rd = k => { try { return JSON.parse(P.getProperty(K(k)) || 'null'); } catch (e) { return null; } };
  return {
    claim: (k, name, ex) => { const lock = LockService.getScriptLock(), own = !SC_.lock; if (own) lock.waitLock(30000);
      try { let v = rd(k); if (!v) { v = { st: 'run', res: '', ex: ex, t: Date.now() }; P.setProperty(K(k), JSON.stringify(v)); } return { st: v.st, res: v.res || '', ex: v.ex || '', age: Date.now() - Number(v.t || 0) }; }
      finally { if (own) lock.releaseLock(); } },
    set: (k, st, res) => { const v = rd(k) || {}; P.setProperty(K(k), JSON.stringify({ st: st, res: String(res || '').length > 8000 ? '' : res, ex: v.ex || '', t: Date.now() })); },
    del: k => { P.deleteProperty(K(k)); },
    gc: () => { const all = P.getProperties(), ks = Object.keys(all).filter(k => k.indexOf('rid_') === 0); if (ks.length <= 300) return;
      ks.map(k => { let t = 0; try { const v = JSON.parse(all[k]); t = v.st === 'run' ? Infinity : Number(v.t) || 0; } catch (e) { } return { k: k, t: t }; }).sort((a, b) => a.t - b.t).slice(0, ks.length - 300).forEach(x => P.deleteProperty(x.k)); }
  };
}
/* hibák, amelyeknél a művelet biztosan el sem indult: az azonosító felszabadul (ugyanazzal újrapróbálható) */
const RID_PRE_ERR_ = /^(AUTH_REQUIRED|FORBIDDEN)|Lock|zárolás|Túl sok|Service invoked too many times/i;
function ridRun_(rid, name, token, exec) {
  if (isFastRt_()) return ridRunFast_(rid, name, exec);
  try { authUser_(token); } catch (e) { throw e; }   // belépés nélkül nem foglalunk azonosítót
  const S = ridStore_(), ex = Utilities.getUuid(); let h = null;
  try { h = S.claim(rid, name, ex); } catch (e) { Logger.log('Kérésazonosító (foglalás): ' + e); throw new Error('Az adatbázis most nem érhető el – várj egy percet, és próbáld újra.'); }   // azonosító nélkül nem futtatjuk (nem tudnánk kizárni a kétszeri lefutást)
  if (h && h.ex !== ex) {   // ugyanez a kérés már érkezett
    if (h.st === 'done') { if (h.res) { try { return JSON.parse(h.res); } catch (e) { } } throw new Error('CONFLICT_DB: Ez a művelet már lefutott (a kérés kétszer érkezett) – frissítettem az adatokat.'); }
    if (h.st === 'err') throw new Error(h.res || 'Hiba történt.');
    if (h.age < RID_RUN_MAX_MS_) throw new Error('RID_RUN: Ez a művelet épp most fut – megvárom az eredményét.');
    const m = 'CONFLICT_DB: Nem tudni biztosan, hogy a művelet lefutott-e (a futása megszakadt) – frissítettem az adatokat: nézd meg, és ha kell, végezd el újra.';
    try { S.set(rid, 'err', m); } catch (e) { } throw new Error(m);
  }
  let d;
  try { d = exec(); }
  catch (e) { const m = String((e && e.message) || e);
    try { if (RID_PRE_ERR_.test(m)) S.del(rid); else S.set(rid, 'err', m.slice(0, 2000)); } catch (e2) { Logger.log('Kérésazonosító (hiba rögzítése): ' + e2); }
    throw e; }
  let res = ''; try { res = JSON.stringify(d === undefined ? null : d); if (res.length > RID_RES_MAX_) res = ''; } catch (e) { res = ''; }
  try { S.set(rid, 'done', res); } catch (e) { Logger.log('Kérésazonosító (kész): ' + e); }
  if (Math.random() < 0.02) { try { S.gc(); } catch (e) { } }
  return d;
}
/** Gyors úton: ha az azonosító már ismert, az Apps Script válaszol (ott van az eredmény); különben lefut, és az azonosító
    ugyanabban a tranzakcióban kerül be, mint az adatok – ha közben máshol bekerült, az egész írás elakad (semmi nem változik). */
function ridRunFast_(rid, name, exec) {
  let r; try { r = neonSql_([{ query: 'SELECT st FROM lpm_rid WHERE rid = $1', params: [rid] }])[0]; } catch (e) { __need('kérésazonosító-tábla'); }
  if (r && (r.rows || []).length) __need('ismételt kérés');
  const d = exec();
  let res = ''; try { res = JSON.stringify(d === undefined ? null : d); if (res.length > RID_RES_MAX_) res = ''; } catch (e) { res = ''; }
  neonSql_([{ query: "INSERT INTO lpm_rid (rid, name, ex, st, res) VALUES ($1, $2, 'fast', 'done', $3)", params: [rid, name, res] }]);
  return d;
}
/** Nyilvános (ügyféloldali) döntés: a párhuzamos másodpéldány megvárja az elsőt (legfeljebb ~60 mp), utána fut – az állapot-ellenőrzés miatt már nem dönt újra. */
function pubOnce_(fn, args, run) {
  const S = ridStore_(), k = 'pub:' + sha256hex_(fn + '|' + JSON.stringify(args || [])).slice(0, 48), ex = Utilities.getUuid();
  let mine = false;
  for (let i = 0; i < 120; i++) { let h = null; try { h = S.claim(k, fn, ex); } catch (e) { break; }   // tároló nélkül: futtatjuk (az állapot-ellenőrzés így is véd)
    if (!h || h.ex === ex) { mine = true; break; }
    if (h.st !== 'run' || h.age > RID_RUN_MAX_MS_) { try { S.del(k); } catch (e) { } continue; }
    Utilities.sleep(500); }
  try { return run(); } finally { if (mine) { try { S.del(k); } catch (e) { } } }
}

/* ===================== ADATBÁZIS (Neon Postgres) =====================
   Ha a DB_MODE szkripttulajdonság „neon” és a NEON_URL be van állítva, a munkalapok helyett a Neon adatbázist használjuk.
   A program többi része ugyanúgy „munkalapokkal” dolgozik: ezek itt memóriabeli másolatok (NSheet_), amelyeket egyetlen
   lekérdezés tölt be, és a dbFlush_() egyetlen tranzakcióval ír vissza. Zárolás alatt mindig friss adatból dolgozunk. */
const DB_MODE_PROPERTY = 'DB_MODE', NEON_URL_PROPERTY = 'NEON_URL';
let DB_ = null;   // { url, sheets: {tab: NSheet_}, loaded: bool }
function dbOn_() {
  if (DB_) return true;
  try {
    const P = PropertiesService.getScriptProperties();
    if (P.getProperty(DB_MODE_PROPERTY) !== 'neon') return false;
    DB_ = { url: P.getProperty(NEON_URL_PROPERTY) || '', sheets: {}, loaded: false };   // NEON_URL nélkül a Vercel-közvetítőn át
    return true;
  } catch (e) { return false; }
}
function neonUrl_() { return PropertiesService.getScriptProperties().getProperty(NEON_URL_PROPERTY) || ''; }
/** Neon SQL HTTP-n keresztül (a hivatalos „serverless driver” végpontja). list: [{query, params}] → eredmények. */
const DB_PROXY_URL = FRONTEND_URL.replace(/\/$/, '') + '/api/sql';   // a jelszó a Vercelen van (DATABASE_URL); az Apps Script a saját Google-tokenjével hitelesít
function neonSql_(list, url) {
  url = url || (DB_ && DB_.url) || neonUrl_();
  const single = list.length === 1;
  const payload = JSON.stringify(single ? { query: list[0].query, params: list[0].params || [] } : { queries: list.map(q => ({ query: q.query, params: q.params || [] })) });
  let res; const pt0 = Date.now();
  for (let att = 0; ; att++) {   // átmeneti hiba (hálózat, 5xx, 429): rövid várakozás után még kétszer próbálja
  try {
  if (url) {   // közvetlen kapcsolat (ha a NEON_URL szkripttulajdonság be van állítva)
    const m = /^postgres(?:ql)?:\/\/[^@]+@([^/:?]+)/.exec(String(url));
    if (!m) throw new Error('A NEON_URL nem érvényes Postgres-cím.');
    res = UrlFetchApp.fetch('https://' + m[1] + '/sql', { method: 'post', contentType: 'application/json', muteHttpExceptions: true, payload: payload,
      headers: { 'Neon-Connection-String': url, 'Neon-Raw-Text-Output': 'true', 'Neon-Array-Mode': 'true' } });
  } else {
    res = UrlFetchApp.fetch(DB_PROXY_URL, { method: 'post', contentType: 'application/json', muteHttpExceptions: true, payload: payload, headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() } });
  }
  } catch (e) { if (/NEON_URL nem érvényes/.test(String(e && e.message))) throw e; if (att < 2) { Utilities.sleep(400 + att * 1200); continue; } throw new Error('Adatbázis-hiba (hálózat): ' + String(e && e.message || e).slice(0, 200)); }
  if (att < 2 && (res.getResponseCode() >= 500 || res.getResponseCode() === 429)) { Utilities.sleep(400 + att * 1200); continue; }
  break; }
  if (PERF_) { PERF_.db += Date.now() - pt0; PERF_.dbN++; try { const hm = res.getHeaders() || {}; PERF_.neon += Number(hm['X-Neon-Ms'] || hm['x-neon-ms'] || 0) || 0; } catch (e) {} }
  const code = res.getResponseCode(), txt = res.getContentText();
  if (code !== 200) { let msg = txt; try { msg = JSON.parse(txt).message || txt; } catch (e) { } throw new Error('Adatbázis-hiba (' + code + '): ' + String(msg).slice(0, 300)); }
  const j = JSON.parse(txt);
  nqCount_(list.length);
  return single ? [j] : (j.results || []);
}
/* ===== Sebességmérés (2026-11-26): kérésenként mennyi idő ment el és mire (adatbázis, betöltés, zárra várás, gyorsítótár).
   A válaszban „pf”, a műveletenkénti összesítés a gyorsítótárban (óránként, 6 óráig) – az ügyvezető a Beállítások → Sebesség alatt látja. */
let PERF_ = null;
function perfStart_(op) { PERF_ = { t0: Date.now(), op: String(op || '?').slice(0, 40), db: 0, dbN: 0, neon: 0, lock: 0, cache: 0, load: 0, nq: {} }; }
function perfEnd_(ok) {
  const P = PERF_; if (!P) return null; PERF_ = null;
  const ms = Date.now() - P.t0, pf = { ms: ms, db: P.db, dbN: P.dbN, neon: P.neon, lock: P.lock, cache: P.cache, load: P.load };
  try { const C = CacheService.getScriptCache(), h = Utilities.formatDate(new Date(), SHEET_TZ, 'yyyyMMddHH'), kq = 'nq_' + h, kp = 'pf_' + h, m = C.getAll([kq, kp]);
    let q = {}, f = {}; try { q = JSON.parse(m[kq] || '{}'); } catch (e) {} try { f = JSON.parse(m[kp] || '{}'); } catch (e) {}
    Object.keys(P.nq).forEach(c => { q[c] = (q[c] || 0) + P.nq[c]; });
    const r = f[P.op] || (f[P.op] = [0, 0, 0, 0, 0, 0, 0, 0, 0]); r[8] = (r[8] || 0) + P.neon; r[0]++; r[1] += ms; r[2] += P.db; r[3] += P.dbN; r[4] += P.lock; r[5] += P.load; r[6] = Math.max(r[6], ms); if (!ok) r[7]++;
    const o = {}; if (Object.keys(P.nq).length) o[kq] = JSON.stringify(q); o[kp] = JSON.stringify(f); if (P.dbN > 0) o.neon_at = String(Date.now()); C.putAll(o, 21600); } catch (e) {}   // neon_at: az adatbázis most ébren van (a háttérmunka ehhez igazodik)
  return pf; }
function perfStats_() {   // az elmúlt 6 óra műveletenként: [db, összidő, adatbázis-idő, lekérdezések, zárra várás, betöltés, max, hiba]
  const C = CacheService.getScriptCache(), now = Date.now(), keys = [];
  for (let i = 0; i < 6; i++) keys.push('pf_' + Utilities.formatDate(new Date(now - i * 3600e3), SHEET_TZ, 'yyyyMMddHH'));
  const m = C.getAll(keys), tot = {};
  keys.forEach(k => { let f = {}; try { f = JSON.parse(m[k] || '{}'); } catch (e) {} Object.keys(f).forEach(op => { const a = f[op], t = tot[op] || (tot[op] = [0, 0, 0, 0, 0, 0, 0, 0, 0]); for (let i = 0; i < 9; i++) t[i] = i === 6 ? Math.max(t[i], a[i] || 0) : t[i] + (a[i] || 0); }); });
  return { hours: 6, ops: tot }; }
/* Neon-forgalom figyelése: óránként, forrásonként hány lekérdezés ment (Google-gyorsítótár, 6 óra) – ebből látszik, mi tartja ébren az adatbázist */
let NQ_CTX_ = '';
function nqCount_(n) {
  if (PERF_) { const c = NQ_CTX_ || 'app'; PERF_.nq[c] = (PERF_.nq[c] || 0) + (n || 1); return; }   // kérés közben csak összeadjuk – a kérés végén egyetlen gyorsítótár-írás (perfEnd_)
  try {
    let ctx = NQ_CTX_;
    if (!ctx) { const st = String(new Error().stack || '').split('\n').map(l => (/at (\w+)/.exec(l) || [])[1]).filter(x => x && !/^(nqCount_|neonSql_|dbLoad_|dbFlush_|withLock_|readAll_|sheetFor_|getSheetByName|Error)$/.test(x)); ctx = 'időzített: ' + (st[st.length - 1] || '?'); }
    const C = CacheService.getScriptCache(), k = 'nq_' + Utilities.formatDate(new Date(), SHEET_TZ, 'yyyyMMddHH'); let o = {}; try { o = JSON.parse(C.get(k) || '{}'); } catch (e) {}
    o[ctx] = (o[ctx] || 0) + (n || 1); C.put(k, JSON.stringify(o), 21600);
  } catch (e) {}
}
function dbStatus_(sizes) {
  const P = PropertiesService.getScriptProperties(), C = CacheService.getScriptCache(), hours = {};
  for (let i = 0; i < 6; i++) { const k = 'nq_' + Utilities.formatDate(new Date(Date.now() - i * 3600e3), SHEET_TZ, 'yyyyMMddHH'); try { const v = C.get(k); if (v) hours[k.slice(3)] = JSON.parse(v); } catch (e) {} }
  let fb = null; try { fb = JSON.parse(P.getProperty('DB_FALLBACK') || 'null'); } catch (e) {}
  return { mode: P.getProperty(DB_MODE_PROPERTY) === 'neon' ? 'neon' : 'sheet', now: now_(), fallbackAt: fb ? fb.at : '', lastBackup: P.getProperty('DB_LAST_BACKUP') || '', neonErrs: (() => { try { return JSON.parse(C.get('neon_errs') || '[]'); } catch (e) { return []; } })(), gemErrs: (() => { try { return JSON.parse(C.get('gem_errs') || '[]'); } catch (e) { return []; } })(), gemOk: (() => { try { return C.get('gem_ok') || ''; } catch (e) { return ''; } })(), gemModel: (() => { try { return P.getProperty('GEMINI_MODEL') || ''; } catch (e) { return ''; } })(), gemCands: (() => { try { return JSON.parse(C.get('gem_cands') || '[]'); } catch (e) { return []; } })(), neonQueriesByHour: hours, perf: (() => { try { const st = perfStats_(), o = {}; Object.keys(st.ops).forEach(k => { const r = st.ops[k], n = r[0] || 1; o[k] = { n: r[0], avgMs: Math.round(r[1] / n), dbMs: Math.round(r[2] / n), neonMs: Math.round((r[8] || 0) / n), queries: +(r[3] / n).toFixed(1), loadMs: Math.round(r[5] / n), lockMs: Math.round(r[4] / n), maxMs: r[6], err: r[7] }; }); return o; } catch (e) { return {}; } })(),   // sebesség műveletenként (titok nélkül: csak időtartamok)
    sizes: sizes ? (() => { try { return (neonSql_([{ query: "SELECT 'lpm:' || tab, octet_length(rows::text)::text, ver::text, updated_at::text FROM lpm_sheet UNION ALL SELECT 'ls:' || tab, octet_length(rows::text)::text, ver::text, updated_at::text FROM ls_sheet UNION ALL SELECT 'kv:p+m', sum(octet_length(k) + octet_length(coalesce(v, '')))::text, count(*)::text, max(at)::text FROM lpm_kv WHERE k LIKE 'p:%' OR k LIKE 'm:%' UNION ALL SELECT 'kv:sess', sum(octet_length(coalesce(v, '')))::text, count(*)::text, max(at)::text FROM lpm_kv WHERE k LIKE 'p:LUMOS_PM_SESS_%' ORDER BY 2 DESC" }])[0].rows || []).map(r => ({ tab: r[0], bytes: Number(r[1]), ver: Number(r[2]), at: r[3] })); } catch (e) { return String(e.message || e).slice(0, 200); } })() : undefined,   /* forgalom-elemzéshez: táblánként a méret (adat nélkül) */
    pcPerf: (() => { try { return JSON.parse(C.get('pc_perf') || '[]'); } catch (e) { return []; } })(),
    bankLast: (() => { try { const L = readAll_('bankTx'); return { n: L.length, lastValue: L.map(t => String(t.valueDate || '')).sort().pop() || '', lastIn: L.map(t => String(t.receivedAt || t.createdAt || '')).sort().pop() || '' }; } catch (e) { return null; } })(),   /* a banki tételek frissessége (összegek nélkül) */
    pcMail: (() => { try { const P = PropertiesService.getScriptProperties().getProperties(); return Object.keys(P).filter(k => /^pclink:/.test(k)).map(k => { let x = {}; try { x = JSON.parse(P[k]) || {}; } catch (e) { } return x.sentAt ? { p: k.slice(7, 15), at: x.sentAt, n: String(x.sentTo || '').split(',').filter(String).length } : null; }).filter(Boolean).sort((a, b) => String(b.at).localeCompare(String(a.at))).slice(0, 10); } catch (e) { return []; } })(),   /* a projekt-mappa linkjének utolsó kiküldései (címek nélkül) */   /* a pCloud-műveletek ideje lépésenként (titok nélkül) */
    triggers: (() => { try { return ScriptApp.getProjectTriggers().map(t => t.getHandlerFunction() + ' (' + String(t.getEventType()) + ')'); } catch (e) { return []; } })() };
}
function dbSchema_(url) {
  neonSql_([
    { query: 'CREATE TABLE IF NOT EXISTS lpm_sheet (tab text PRIMARY KEY, rows jsonb NOT NULL, ver bigint NOT NULL DEFAULT 0, updated_at timestamptz NOT NULL DEFAULT now())' },
    { query: 'CREATE TABLE IF NOT EXISTS lpm_log (id bigserial PRIMARY KEY, at text, who text, role text, action text, subject text, details text)' }
  ], url);
}
/* Memóriabeli munkalap: a Google Sheets API általunk használt részét valósítja meg */
function NSheet_(tab, rows) { this.tab = tab; this.v = rows || []; this.cols = this.v.reduce((m, r) => Math.max(m, r.length), 0); this.dirty = false; this.isNew = false; }
NSheet_.prototype.getName = function () { return this.tab; };
/* 2026-11-26 (forgalom): az első módosítás előtt a lap mentési alakja megjegyezve – ha a kérés végére tartalmilag ugyanaz, nem írjuk vissza
   (nem lép a változat, így a gyorsítótárak és a többi példány sem tölti le újra a teljes lapot) */
NSheet_.prototype._ser = function () { const n = this.getLastRow(), c = Math.max(this.cols, 1); return JSON.stringify(this.v.slice(0, n).map(r => (r || []).slice(0, c).map(x => x === undefined || x === null ? '' : x))); };
NSheet_.prototype._snap = function () { if (!this.dirty && !this.isNew && this._base == null) { try { this._base = this._ser(); } catch (e) { this._base = null; } } };
NSheet_.prototype.getLastRow = function () { for (let i = this.v.length - 1; i >= 0; i--) { const r = this.v[i] || []; if (r.some(x => x !== '' && x !== null && x !== undefined)) return i + 1; } return 0; };
NSheet_.prototype.getMaxRows = function () { return Math.max(this.v.length, 1); };
NSheet_.prototype.getMaxColumns = function () { return Math.max(this.cols, 1); };
NSheet_.prototype.insertColumnsAfter = function (c, n) { this._snap(); this.cols = Math.max(this.cols, c + n); this.dirty = true; return this; };
NSheet_.prototype.deleteColumns = function (c, n) { this._snap(); this.cols = Math.min(this.cols, c - 1); this.v.forEach(r => { if (r.length > c - 1) r.length = c - 1; }); this.dirty = true; return this; };
NSheet_.prototype.setFrozenRows = function () { return this; };
NSheet_.prototype.protect = function () { const o = { setDescription: () => o, setWarningOnly: () => o }; return o; };
NSheet_.prototype.deleteRow = function (r) { this._snap(); this.v.splice(r - 1, 1); this.dirty = true; return this; };
NSheet_.prototype.getRange = function (r, c, nr, nc) { return new NRange_(this, r, c, nr || 1, nc || 1); };
NSheet_.prototype.getDataRange = function () { return new NRange_(this, 1, 1, Math.max(1, this.getLastRow()), Math.max(1, this.cols)); };
function NRange_(sh, r, c, nr, nc) { this.sh = sh; this.r = r; this.c = c; this.nr = nr; this.nc = nc; }
NRange_.prototype.getValues = function () { const out = []; for (let i = 0; i < this.nr; i++) { const row = this.sh.v[this.r - 1 + i] || [], o = []; for (let j = 0; j < this.nc; j++) { const x = row[this.c - 1 + j]; o.push(x === null || x === undefined ? '' : x); } out.push(o); } return out; };
NRange_.prototype.getDisplayValues = function () { return this.getValues().map(r => r.map(x => x === true ? 'TRUE' : x === false ? 'FALSE' : String(x))); };
NRange_.prototype.getValue = function () { return this.getValues()[0][0]; };
NRange_.prototype.setValues = function (vals) {
  const sh = this.sh; sh._snap();
  for (let i = 0; i < vals.length; i++) { const ri = this.r - 1 + i; while (sh.v.length <= ri) sh.v.push([]); const row = sh.v[ri];
    for (let j = 0; j < vals[i].length; j++) { const ci = this.c - 1 + j; while (row.length < ci) row.push(''); row[ci] = vals[i][j] instanceof Date ? Utilities.formatDate(vals[i][j], SHEET_TZ, 'yyyy-MM-dd HH:mm:ss') : vals[i][j]; } }
  sh.cols = Math.max(sh.cols, this.c - 1 + (vals[0] ? vals[0].length : 0)); sh.dirty = true; return this; };
NRange_.prototype.setValue = function (x) { return this.setValues([[x]]); };
NRange_.prototype.clearContent = function () { const blank = []; for (let i = 0; i < this.nr; i++) { const r = []; for (let j = 0; j < this.nc; j++) r.push(''); blank.push(r); } return this.setValues(blank); };
['setNumberFormat', 'setFontWeight', 'setBackground'].forEach(k => { NRange_.prototype[k] = function () { return this; }; });
/* Memóriabeli „táblázat” */
const NSS_ = {
  getSheetByName: function (name) { dbLoad_(); return DB_.sheets[name] || null; },
  insertSheet: function (name) { dbLoad_(); const s = new NSheet_(name, []); s.isNew = true; s.dirty = true; DB_.sheets[name] = s; return s; },
  getSheets: function () { dbLoad_(); return Object.keys(DB_.sheets).map(k => DB_.sheets[k]); },
  deleteSheet: function () { },
  getId: function () { return SPREADSHEET_ID; },
  getUrl: function () { return 'https://docs.google.com/spreadsheets/d/' + SPREADSHEET_ID + '/edit'; }
};
/** Betöltés (vagy frissítés zárolás után): a meglévő munkalap-objektumokat helyben frissítjük, hogy a korábban átadott hivatkozások is friss adatot lássanak. */
/* Adatforgalom-takarékos betöltés: a Neonból csak a táblák verziószámát kérjük le (pár bájt), a tartalmat a Google
   gyorsítótárából vesszük, ha ugyanaz a verzió már ott van; csak a megváltozott táblák jönnek le az adatbázisból. */
const TABC_ = 'nt2_', TABC_CH_ = 30000;
function tabCacheGet_(tab, ver) { try { const C = CacheService.getScriptCache(), k = TABC_ + tab + '_' + ver, n = Number(C.get(k + '_n') || 0); if (!n) return null;
  const keys = []; for (let i = 0; i < n; i++) keys.push(k + '_' + i); const m = C.getAll(keys); let str = ''; for (let i = 0; i < n; i++) { const x = m[k + '_' + i]; if (x == null) return null; str += x; } return str; } catch (e) { return null; } }
function tabCachePut_(tab, ver, str) { try { const C = CacheService.getScriptCache(), k = TABC_ + tab + '_' + ver, n = Math.ceil(str.length / TABC_CH_) || 1, o = {};
  for (let i = 0; i < n; i++) o[k + '_' + i] = str.slice(i * TABC_CH_, (i + 1) * TABC_CH_); o[k + '_n'] = String(n); C.putAll(o, 21600); } catch (e) { } }
/* Több lap egyszerre a gyorsítótárból: 1 hívás a darabszámokra, 1 a darabokra (lapként külön hívás helyett) */
function tabCacheGetMany_(vers) {
  const out = {}; try { const C = CacheService.getScriptCache(), base = vers.map(x => TABC_ + x[0] + '_' + x[1]), nm = C.getAll(base.map(k => k + '_n')), keys = [], cnt = {};
    vers.forEach((x, i) => { const n = Number(nm[base[i] + '_n'] || 0); if (!n) return; cnt[x[0]] = n; for (let j = 0; j < n; j++) keys.push(base[i] + '_' + j); });
    const m = {}; for (let i = 0; i < keys.length; i += 40) Object.assign(m, C.getAll(keys.slice(i, i + 40)));   // csomagokban (a gyorsítótár válaszmérete korlátos)
    vers.forEach((x, i) => { const n = cnt[x[0]]; if (!n) return; let str = ''; for (let j = 0; j < n; j++) { const v = m[base[i] + '_' + j]; if (v == null) { str = null; break; } str += v; } if (str != null) out[x[0]] = str; });
  } catch (e) { } return out; }
function dbLoad_(force) {
  if (DB_.loaded && !force) return;
  const lt0 = Date.now(); try { dbLoadInner_(); } finally { if (PERF_) PERF_.load += Date.now() - lt0; } }
function dbLoadInner_() {
  const vers = (neonSql_([{ query: 'SELECT tab, ver::text FROM lpm_sheet' }])[0].rows || []), have = {}, need = [];
  { const ct0 = Date.now(), got = tabCacheGetMany_(vers); vers.forEach(x => { const str = got[x[0]]; if (str != null) have[x[0]] = str; else need.push(x[0]); }); if (PERF_) PERF_.cache += Date.now() - ct0; }   // két gyorsítótár-hívás az összes lapra (eddig lapként kettő)
  const rows0 = vers.filter(x => have[x[0]] != null).map(x => [x[0], have[x[0]]]);
  if (need.length) (neonSql_([{ query: 'SELECT tab, ver::text, rows::text FROM lpm_sheet WHERE tab = ANY(string_to_array($1, chr(31)))', params: [need.join(String.fromCharCode(31))] }])[0].rows || []).forEach(x => { tabCachePut_(x[0], x[1], x[2] || '[]'); rows0.push([x[0], x[2]]); });
  const r = { rows: rows0 };
  const seen = {};
  const verOf = {}; vers.forEach(x => { verOf[x[0]] = x[1]; });
  (r.rows || []).forEach(row => { const tab = row[0], rows = JSON.parse(row[1] || '[]'); seen[tab] = 1;
    if (DB_.sheets[tab]) { const s = DB_.sheets[tab]; s.v = rows; s.cols = rows.reduce((m, x) => Math.max(m, x.length), 0); s.dirty = false; s.isNew = false; s._base = null; }
    else DB_.sheets[tab] = new NSheet_(tab, rows);
    DB_.sheets[tab].ver = verOf[tab] != null ? String(verOf[tab]) : null; });   // a betöltött változat: íráskor csak akkor írunk rá, ha közben más nem írta (gyors út / másik kérés)
  Object.keys(DB_.sheets).forEach(tab => { if (!seen[tab] && !DB_.sheets[tab].dirty) { DB_.sheets[tab].v = []; DB_.sheets[tab].cols = 0; } });
  DB_.loaded = true;
}
/** A módosított munkalapok visszaírása egy tranzakcióban. Munkalap-módban a Google-táblázat flush-a. */
/* Háttérfeladatok (2026-11-26): a gyors út (Vercel) a levelet / HubSpot-szinkront nem küldi el, hanem ide teszi – az adatokkal EGY tranzakcióban –,
   és az Apps Script végzi el: azonnal (a böngésző jelez), biztonsági hálóként 5 percenként. Ugyanaz a függvény fut, ugyanazokkal az ellenőrzésekkel. */
const JOBS_DDL_ = 'CREATE TABLE IF NOT EXISTS lpm_jobs (id bigserial PRIMARY KEY, fn text NOT NULL, args jsonb NOT NULL, at timestamptz NOT NULL DEFAULT now(), claimed timestamptz, tries int NOT NULL DEFAULT 0, done_at timestamptz, err text)';
const JOB_FNS_ = { sendAs_: 1, hsDealQueue_: 1, bootMaint_: 1, pcPruneOld_: 1, pcProjDirDelete_: 1, pcProjEnsure_: 1, pcProjTidy_: 1 };
/* a betöltés karbantartó lépései (naptár-visszajelzések átvétele, időzítők, egyszeri átalakítások) – a gyors úton betöltött app után itt futnak, legfeljebb 5 percenként */
function bootMaint_(u) { if (!u || !u.id) return; const C = CacheService.getScriptCache(), k = 'bmaint_' + u.role + '_' + (u.crewId || u.id); if (C.get(k)) return; C.put(k, '1', 300); bootstrap_(u, false); }
function jobsRun_() {
  try { if (typeof pcMigOnce14_ === 'function') pcMigOnce14_(); if (typeof pcMigOnce15_ === 'function') pcMigOnce15_(); if (typeof pcMigOnce12_ === 'function') pcMigOnce12_(); if (typeof pcMigOnce13_ === 'function') pcMigOnce13_(); if (typeof pcMigOnce2_ === 'function') pcMigOnce2_(); if (typeof pcMigOnce3_ === 'function') pcMigOnce3_(); if (typeof pcMigOnce4_ === 'function') pcMigOnce4_(); if (typeof pcMigOnce5_ === 'function') pcMigOnce5_(); if (typeof pcMigOnce6_ === 'function') pcMigOnce6_(); if (typeof pcMigOnce7_ === 'function') pcMigOnce7_(); if (typeof pcMigOnce8_ === 'function') pcMigOnce8_(); if (typeof pcMigOnce9_ === 'function') pcMigOnce9_(); if (typeof pcMigOnce10_ === 'function') pcMigOnce10_(); if (typeof pcTreeOnce_ === 'function') pcTreeOnce_(); if (typeof pcTreeOnce2_ === 'function') pcTreeOnce2_(); if (typeof pcTreeOnce3_ === 'function') pcTreeOnce3_(); if (typeof pcFixOnce1_ === 'function') pcFixOnce1_(); if (typeof pcTreeOnce4_ === 'function') pcTreeOnce4_(); if (typeof pcFixOnce2_ === 'function') pcFixOnce2_(); if (typeof pcTreeOnce5_ === 'function') pcTreeOnce5_(); if (typeof pcLinkCheckOnce1_ === 'function') pcLinkCheckOnce1_(); if (typeof pcPruneAllOnce1_ === 'function') pcPruneAllOnce1_(); if (typeof pcLinkCheckOnce2_ === 'function') pcLinkCheckOnce2_(); if (typeof pcRelinkOnce1_ === 'function') pcRelinkOnce1_(); } catch (e) { Logger.log('pCloud-rendrakás: ' + e); }   // egyszeri (Ervin, 2026-12-11): régi projektek fő mappái + a Jégvarázs-mappa átrendezése
  if (!dbOn_()) return { done: 0 };
  try { const P = PropertiesService.getScriptProperties(); if (!P.getProperty('JOBS_TICK_V1')) { if (!ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'jobsTick')) ScriptApp.newTrigger('jobsTick').timeBased().everyMinutes(5).create(); P.setProperty('JOBS_TICK_V1', '1'); } } catch (e) { Logger.log('jobsTick időzítő: ' + e); }
  let rows = [];
  try { rows = (neonSql_([{ query: JOBS_DDL_ }, { query: "UPDATE lpm_jobs SET claimed = now(), tries = tries + 1 WHERE id IN (SELECT id FROM lpm_jobs WHERE done_at IS NULL AND tries < 5 AND (claimed IS NULL OR claimed < now() - interval '5 minutes') ORDER BY id LIMIT 25) RETURNING id::text, fn, args::text" }])[1].rows || []); }
  catch (e) { Logger.log('jobsRun: ' + e); return { done: 0, error: String(e && e.message).slice(0, 200) }; }
  let n = 0, fails = 0;
  rows.forEach(r => { let err = '';
    try { if (!JOB_FNS_[r[1]]) throw new Error('Nem engedélyezett feladat: ' + r[1]); const fnx = { sendAs_: sendAs_, hsDealQueue_: hsDealQueue_, bootMaint_: bootMaint_, pcPruneOld_: pcPruneOld_, pcProjDirDelete_: pcProjDirDelete_, pcProjEnsure_: pcProjEnsure_, pcProjTidy_: pcProjTidy_ }[r[1]]; fnx.apply(null, JSON.parse(r[2] || '[]')); n++; }
    catch (e) { err = String(e && e.message || e).slice(0, 500); Logger.log('Háttérfeladat hiba (' + r[1] + '): ' + err); fails++; }
    try { neonSql_([{ query: 'UPDATE lpm_jobs SET done_at = CASE WHEN $2 = \'\' OR tries >= 5 OR $2 LIKE \'Ugyanez a levél%\' THEN now() ELSE NULL END, err = NULLIF($2, \'\'), claimed = NULL WHERE id = $1::bigint', params: [r[0], err] }]); } catch (e) { } });
  try { neonSql_([{ query: "DELETE FROM lpm_jobs WHERE done_at < now() - interval '14 days'" }]); } catch (e) { }
  return Object.assign({ done: n, of: rows.length, failed: fails }, typeof PC_MIG_LAST_ !== 'undefined' && PC_MIG_LAST_ ? { pcMig: PC_MIG_LAST_ } : {});
}
/* Ötpercenkénti időzítő (2026-11-26, forgalom-takarékos): a Neon számítási ideje akkor fogy, amikor bármi lekérdez – 5 perc csend után elalszik.
   Ezért a háttérmunka (háttérfeladatok, Google-értékelések, HubSpot-frissítés) csak akkor nyúl az adatbázishoz, ha
   – az adatbázis épp ébren van (valaki most használja az appot → neon_at), vagy
   – egy sorba tett feladat hibázott / maradt (jobs_hot), vagy
   – lejárt a csendes időszak: napközben óránként, éjjel (22–6) háromóránként egyszer – ilyenkor minden egy ébresztésben fut le.
   Az app megnyitásakor a böngésző amúgy is azonnal lefuttatja a sorba tett feladatokat és a szinkronokat, így a felhasználó nem vár többet. */
function jobsTick() {
  const C = CacheService.getScriptCache(), P = PropertiesService.getScriptProperties(), now = Date.now();
  bgMergeOnce_(P);
  const awake = now - Number(C.get('neon_at') || 0) < 4 * 60e3, hot = !!C.get('jobs_hot');
  const h = Number(Utilities.formatDate(new Date(), SHEET_TZ, 'H')), gap = (h >= 22 || h < 6) ? 3 * 3600e3 : 3600e3;
  const last = Number(P.getProperty('BG_AT') || 0), runBg = (awake && now - last >= 55 * 60e3) || now - last >= gap;
  if (!awake && !hot && !runBg) return;
  try { const r = jobsRun_(); if (r && (r.failed || r.of >= 25 || r.error)) C.put('jobs_hot', '1', 1800); else if (hot) C.remove('jobs_hot'); } catch (e) { Logger.log('jobsTick: ' + e); }
  if (!runBg) return;
  P.setProperty('BG_AT', String(now));
  try { gbpHourlyRun_(); } catch (e) { Logger.log('gbpHourly: ' + e); }
  try { const r = clientRemindRun_(); if (r !== 'nincs teendő' && r !== 'nem munkaidő') Logger.log('Jóváhagyási emlékeztető: ' + r); } catch (e) { Logger.log('Jóváhagyási emlékeztető: ' + e); }
  try { hsPullHourlyRun_(); } catch (e) { Logger.log('hsPullHourly: ' + e); }
}
/* egyszer: a külön óránkénti időzítők (gbpHourly, hsPullHourly) helyett az ötperces időzítő ütemez – egy ébresztésben, csendes időben ritkábban */
function bgMergeOnce_(P) { if (P.getProperty('BG_MERGE_V1')) return;
  try { ScriptApp.getProjectTriggers().filter(t => /^(gbpHourly|hsPullHourly)$/.test(t.getHandlerFunction())).forEach(t => ScriptApp.deleteTrigger(t)); P.setProperty('GBP_HOURLY_INSTALLED', '1'); P.setProperty('HS_PULL_INSTALLED', '1'); P.setProperty('BG_MERGE_V1', now_()); } catch (e) { Logger.log('bgMerge: ' + e); } }
/* Kulcs–érték tár a Neonban (2026-11-26): a gyors út (Vercel) ebből látja a felhasználókat, munkameneteket, beállításokat (titkok nélkül) és a változásjelzőt */
const KV_DDL_ = 'CREATE TABLE IF NOT EXISTS lpm_kv (k text PRIMARY KEY, v text, at timestamptz NOT NULL DEFAULT now())';
const KV_SECRET_RE_ = /(SECRET|PASS|TOKEN|KEY|REFRESH|LOGIN|NEON_URL|AGENT|CRED|PRIVATE|DWD)/i;   // a „…_AT” végű nevek csak időbélyegek (pl. SZ_BANK_KEY_AT: mikor készült a banki kulcs) – azok nem titkok, tükrözhetők (2026-12-06)   // DWD: a szolgáltatásfiók kulcsa (LUMOS_DWD_SA) sem kerülhet a tükörbe
function kvOk_() { try { return CacheService.getScriptCache().get('kv_ok') === '1'; } catch (e) { return false; } }
function kvOkSet_() { try { CacheService.getScriptCache().put('kv_ok', '1', 21600); } catch (e) { } }
/** A szkripttulajdonságok tükre a Neonban (titkok nélkül) – csak ha változott (ellenőrzőösszeg a gyorsítótárban). */
function kvMirror_() {
  if (!dbOn_()) return;
  try {
    const P = PropertiesService.getScriptProperties().getProperties(), o = {};
    Object.keys(P).forEach(k => { if (!KV_SECRET_RE_.test(k) || /_AT$/.test(k)) o['p:' + k] = P[k]; else if (String(P[k] || '').trim()) o['m:has:' + k] = '1'; });   // titoknál csak annyi, hogy be van-e állítva
    try { o['m:owner'] = Session.getEffectiveUser().getEmail() || ''; } catch (e) { }
    try { o['m:aliases'] = JSON.stringify(GmailApp.getAliases() || []); } catch (e) { }   // a feladó-álnevek (a gyors út a levelek összeállításához)
    o['m:build'] = typeof GAS_BUILD_ !== 'undefined' ? String(GAS_BUILD_) : '';   // a telepített kód azonosítója (zz_build.js, az Action írja) – a gyors út csak egyező kóddal dolgozik
    const js = JSON.stringify(o), h = sha256hex_(js), C = CacheService.getScriptCache();
    if (C.get('kv_mirror_h') === h) { if (typeof GAS_BUILD_ !== 'undefined') C.put('kv_mirror_b', String(GAS_BUILD_), 21600); return; }
    neonSql_([{ query: KV_DDL_ },
      { query: 'INSERT INTO lpm_kv (k, v) SELECT key, value FROM jsonb_each_text($1::jsonb) ON CONFLICT (k) DO UPDATE SET v = EXCLUDED.v, at = now()', params: [js] },
      { query: "DELETE FROM lpm_kv WHERE (k LIKE 'p:%' OR k LIKE 'm:%') AND NOT ($1::jsonb ? k)", params: [js] }]);
    C.put('kv_mirror_h', h, 21600); kvOkSet_(); if (typeof GAS_BUILD_ !== 'undefined') C.put('kv_mirror_b', String(GAS_BUILD_), 21600);
  } catch (e) { Logger.log('kv-tükör: ' + e); }
}
function dbFlush_() {
  if (!dbOn_()) { SpreadsheetApp.flush(); scBump_(); return; }
  Object.keys(DB_.sheets).forEach(k => { const s = DB_.sheets[k]; if (s.dirty && !s.isNew && s._base != null) { try { if (s._ser() === s._base) s.dirty = false; } catch (e) { } } });   // tartalmilag változatlan lap: nincs írás
  const dirty = Object.keys(DB_.sheets).map(k => DB_.sheets[k]).filter(s => s.dirty), logs = DB_.pendingLog || [];
  const kvB = !!(DB_.kvBump && !DB_.kvBumped);
  if (!dirty.length && !logs.length && !kvB) return;
  DB_.pendingLog = [];
  const Q = logs.map(r => ({ query: 'INSERT INTO lpm_log (at, who, role, action, subject, details) VALUES ($1,$2,$3,$4,$5,$6)', params: r })).concat(dirty.map(s => { const n = s.getLastRow(), rows = s.v.slice(0, n).map(r => (r || []).slice(0, Math.max(s.cols, 1)).map(x => x === undefined || x === null ? '' : x));
    s._json = JSON.stringify(rows);
    if (s.ver != null && !s.isNew)   /* feltételes írás (2026-11-26): csak ha a lap a betöltés óta nem változott – különben a tranzakció „division by zero”-val elakad, és újrapróbáljuk friss adattal */
      return { query: 'WITH u AS (UPDATE lpm_sheet SET rows = $2::jsonb, ver = ver + 1, updated_at = now() WHERE tab = $1 AND ver = $3::bigint RETURNING tab, ver::text AS ver) SELECT u.tab, u.ver, (SELECT 1 / (SELECT count(*)::int FROM u)) AS chk FROM (SELECT 1) one LEFT JOIN u ON true', params: [s.tab, s._json, s.ver] };
    return { query: 'INSERT INTO lpm_sheet (tab, rows, ver, updated_at) VALUES ($1, $2::jsonb, 1, now()) ON CONFLICT (tab) DO UPDATE SET rows = EXCLUDED.rows, ver = lpm_sheet.ver + 1, updated_at = now() RETURNING tab, ver::text', params: [s.tab, s._json] }; }));
  if (dirty.length || kvB) { if (!kvOk_()) Q.unshift({ query: KV_DDL_ }); Q.push({ query: "INSERT INTO lpm_kv (k, v) VALUES ('dv', $1) ON CONFLICT (k) DO UPDATE SET v = EXCLUDED.v, at = now()", params: [String(Date.now()) + Math.random().toString(36).slice(2, 6)] }); DB_.kvBumped = true; }   // változásjelző a gyors úthoz is (a nyitott lapok ebből frissülnek)
  let res;
  try { res = neonSql_(Q); }
  catch (e) { if (/division by zero/i.test(String(e && e.message))) { DB_.pendingLog = logs.concat(DB_.pendingLog || []); DB_.kvBumped = false;
      /* 2026-12-09: ütközés = közben más írt ugyanabba a LAPBA (pl. egy másik projektet). Zárolás nélküli írásnál (és a zárolt kör utolsó próbájánál)
         soronként egyesítünk: ha a két mentés más-más sort érintett, mindkettő megmarad; csak ugyanannak a sornak eltérő módosítása valódi ütközés. */
      if ((!DB_.inLock || DB_.mergeOk) && (DB_.mergeDepth || 0) < 4) { let ok = false; try { ok = dbMerge_(dirty); } catch (me) { Logger.log('Soregyesítés: ' + me); }
        if (ok) { DB_.mergeDepth = (DB_.mergeDepth || 0) + 1; try { return dbFlush_(); } finally { DB_.mergeDepth--; } } }
      throw new Error('CONFLICT_DB: Ugyanezt a tételt közben máshol is módosították – frissítettem az adatokat, nézd meg, és ha kell, próbáld újra.'); } throw e; }
  res.forEach(r => { try { const x = r && r.rows && r.rows[0]; if (!x || !x[1]) return; const s = DB_.sheets[x[0]]; if (s && s._json) { s.ver = String(x[1]); tabCachePut_(x[0], x[1], s._json); } } catch (e) { } });   // a most írt tábla rögtön a gyorsítótárba (a következő olvasás nem tölti le)
  if (kvB || dirty.length) kvOkSet_();
  dirty.forEach(s => { s.dirty = false; s.isNew = false; }); Object.keys(DB_.sheets).forEach(k => { DB_.sheets[k]._base = null; });
  if (dirty.length) dataBump_();   // bármilyen írás (a betöltés karbantartó lépései is): a többi nyitott lap frissül
}
/* Soronkénti egyesítés ütközéskor (2026-12-09): base = a lap a betöltéskor, mine = a mi változatunk, theirs = az adatbázis friss állapota.
   Kulcs: az első oszlop (azonosító); a beosztás-lapoknál (Stábbeosztás, Eszközbeosztás) maga a teljes sor (halmaz).
   null: nem egyesíthető (ugyanazt a sort mindkét fél másképp módosította, eltérő fejléc, ismeretlen lap, ismétlődő vagy üres kulcs). */
function rowMerge3_(base, mine, theirs, setMode) {
  const nz = r => { const a = (r || []).map(x => x === undefined || x === null ? '' : x); while (a.length && a[a.length - 1] === '') a.pop(); return JSON.stringify(a); };
  if (!base.length || !mine.length || !theirs.length || nz(base[0]) !== nz(mine[0]) || nz(base[0]) !== nz(theirs[0])) return null;
  const idx = rows => { const m = new Map(), order = []; for (let i = 1; i < rows.length; i++) { const s = nz(rows[i]); if (s === '[]') continue; const k = setMode ? s : String(rows[i][0] == null ? '' : rows[i][0]).trim();
    if (!k || m.has(k)) return null; m.set(k, { s: s, r: rows[i] }); order.push(k); } return { m: m, order: order }; };
  const B = idx(base), M = idx(mine), T = idx(theirs); if (!B || !M || !T) return null;
  const sOf = (X, k) => X.m.has(k) ? X.m.get(k).s : undefined, mineCh = new Set();
  for (const k of new Set(B.order.concat(M.order))) { const b = sOf(B, k), m = sOf(M, k); if (b === m) continue;
    const t = sOf(T, k); if (t !== b && t !== m) return null; mineCh.add(k); }
  const out = [theirs[0]];
  T.order.forEach(k => { if (!mineCh.has(k)) out.push(T.m.get(k).r); else if (M.m.has(k)) out.push(M.m.get(k).r); });
  M.order.forEach(k => { if (mineCh.has(k) && !T.m.has(k)) out.push(M.m.get(k).r); });
  return out;
}
function dbMerge_(dirty) {
  const cand = dirty.filter(s => s.ver != null && !s.isNew); if (!cand.length) return false;
  const cur = {}; (neonSql_([{ query: 'SELECT tab, ver::text, rows::text FROM lpm_sheet WHERE tab = ANY(string_to_array($1, chr(31)))', params: [cand.map(s => s.tab).join(String.fromCharCode(31))] }])[0].rows || []).forEach(x => { cur[x[0]] = x; });
  const plan = []; let any = false;
  for (const s of cand) { const x = cur[s.tab]; if (!x) return false; if (String(x[1]) === String(s.ver)) continue;
    const def = Object.keys(TABLES).map(k => TABLES[k]).find(t => t.tab === s.tab); if (!def || s._base == null) return false;
    const theirs = JSON.parse(x[2] || '[]'), m = rowMerge3_(JSON.parse(s._base), JSON.parse(s._ser()), theirs, !!def.assign); if (!m) return false;
    plan.push({ s: s, x: x, theirs: theirs, m: m }); any = true; }
  plan.forEach(o => { const s = o.s; s.v = o.theirs; s.cols = o.theirs.reduce((a, r) => Math.max(a, r.length), 0); s._base = s._ser();
    s.v = o.m; s.cols = Math.max(s.cols, o.m.reduce((a, r) => Math.max(a, (r || []).length), 0)); s.ver = String(o.x[1]); s.dirty = true; tabCachePut_(o.x[0], o.x[1], o.x[2] || '[]');
    Logger.log('Soregyesítés: ' + s.tab + ' (v' + o.x[1] + ')'); });
  return any;
}
/* Napló az adatbázisban (csak hozzáfűzés; a lista az utolsó 300 bejegyzés) */
function dbLog_(row) { (DB_.pendingLog = DB_.pendingLog || []).push(row.map(x => String(x == null ? '' : x))); }   // a napló a következő mentéssel együtt megy (a kérés végén mindenképp kiírjuk)
function dbGetLog_() { const r = neonSql_([{ query: 'SELECT at, who, role, action, subject, details FROM lpm_log ORDER BY id DESC LIMIT 600' }])[0]; return (r.rows || []).map(x => ({ at: x[0], who: x[1], role: x[2], action: x[3], subject: x[4], details: x[5] })); }

/** Leállt-e a Neon: hálózati hiba, szerverhiba (5xx), vagy a keret / felfüggesztés miatti elutasítás. A lekérdezési (SQL) hibák nem számítanak. */
function neonDown_(e) { const m = String(e && e.message || e); if (!/^Adatbázis-hiba/.test(m)) return false;
  return /\(hálózat\)|\((5\d\d|402|429)\)/.test(m) || /quota|exceeded|suspend|disabled|limit|unavailable|timed? ?out|ECONN|ENOTFOUND/i.test(m); }
/** Neon-hiba: tartós kiesésnél (10 percen belül legalább 4 sikertelen kérés, mindegyik már 3 próbálkozás után) e-mail az ügyvezetőnek. */
function neonFailed_(e) {
  try { const C = CacheService.getScriptCache(), n = Number(C.get('neon_fail') || 0) + 1; C.put('neon_fail', String(n), 600);
    try { const L = JSON.parse(C.get('neon_errs') || '[]'); L.unshift(now_() + ' ' + String(e && e.message || e).replace(/postgres(ql)?:\/\/\S+/gi, '***').slice(0, 220)); C.put('neon_errs', JSON.stringify(L.slice(0, 8)), 21600); } catch (x) {}   // hibakereséshez (titok nélkül): a /api/dbstatus mutatja
    if (n >= 4 && !C.get('neon_fail_mail')) { C.put('neon_fail_mail', '1', 21600);   /* nincs automatikus átváltás: a táblázat mentése nem friss, abból dolgozva adat veszne el – az ügyvezető e-mailt kap, és ő dönt */
      const to = loadUsers_().filter(x => x && x.role === 'admin' && !x.disabled && x.email).map(x => x.email).join(',');
      if (to) MailApp.sendEmail(to, '⚠️ Projekttervező: a Neon adatbázis nem érhető el', 'A Neon adatbázis 10 percen belül többször sem válaszolt (' + String(e && e.message || e).slice(0, 300) + ').\n\nAz app NEM váltott át automatikusan a Google-táblázatra, mert az nem tartalmazza a legfrissebb adatokat. A kérések addig hibát adnak, amíg a Neon újra elérhető.'); } } catch (x) {}
}
/** Automatikus visszaesés: a mód „sheet” lesz (az utolsó mentett táblázat-állapottal), az ügyvezetők e-mailt kapnak; a Beállításokban is látszik. */
function neonFallback_(e) {
  const P = PropertiesService.getScriptProperties(), msg = String(e && e.message || e).slice(0, 300);
  P.setProperty(DB_MODE_PROPERTY, 'sheet'); P.setProperty('DB_FALLBACK', JSON.stringify({ at: now_(), err: msg, backup: P.getProperty('DB_LAST_BACKUP') || '' }));
  DB_ = null; SS_CACHE_ = null; try { scBump_(); } catch (x) {} try { dataBump_(); } catch (x) {}
  try { const to = loadUsers_().filter(x => x && x.role === 'admin' && !x.disabled && x.email).map(x => x.email).join(',');
    if (to) MailApp.sendEmail(to, '⚠️ Projekttervező: a Neon leállt – az app visszaváltott a táblázatra', 'A Neon adatbázis nem érhető el (' + msg + '), ezért az app automatikusan a Google-táblázatra váltott, és onnan működik tovább.\n\nA táblázat az utolsó mentés állapotát tartalmazza (' + (P.getProperty('DB_LAST_BACKUP') || 'ismeretlen időpont') + '). Az azóta a Neonba írt változások a Neonban vannak – amikor újra elérhető, a Beállítások → Neon adatbázis kártyán lehet dönteni róluk.'); } catch (x) { Logger.log('Visszaesés-értesítő: ' + x); }
}
/** Kapcsolat-teszt (ügyvezető): elérhető-e az adatbázis, és mennyi idő egy lekérdezés. */
function dbPing_() {
  const url = neonUrl_(), P0 = PropertiesService.getScriptProperties(); let fb = null; try { fb = JSON.parse(P0.getProperty('DB_FALLBACK') || 'null'); } catch (e) {}
  const t0 = Date.now(); dbSchema_(url); const t1 = Date.now();
  const r = neonSql_([{ query: 'SELECT count(*)::text, coalesce(max(updated_at)::text, \'\') FROM lpm_sheet' }], url)[0];
  return { fallback: fb, lastBackup: P0.getProperty('DB_LAST_BACKUP') || '', ok: true, via: url ? 'közvetlen' : 'Vercel', account: Session.getEffectiveUser().getEmail(), schemaMs: t1 - t0, queryMs: Date.now() - t1, tables: Number((r.rows[0] || [])[0] || 0), lastWrite: (r.rows[0] || [])[1] || '', mode: PropertiesService.getScriptProperties().getProperty(DB_MODE_PROPERTY) || 'sheet' };
}
/** Átköltöztetés: a Google-táblázat összes munkalapja (és a napló) az adatbázisba. Újra futtatható (felülír). */
function dbMigrate_(u) {
  const url = neonUrl_();
  dbSchema_(url);
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID), out = {};
  const conv = v => v instanceof Date ? Utilities.formatDate(v, SHEET_TZ, (v.getHours() || v.getMinutes() || v.getSeconds()) ? 'yyyy-MM-dd HH:mm:ss' : 'yyyy-MM-dd') : v;
  return withLock_(() => {
    const qs = [];
    Object.keys(TABLES).forEach(k => {
      const sh = ss.getSheetByName(TABLES[k].tab); if (!sh) return;
      const n = sh.getLastRow(), nc = Math.max(sh.getLastColumn(), TABLES[k].cols.length);
      const rows = n ? sh.getRange(1, 1, n, nc).getValues().map(r => r.map(conv)) : [];
      out[TABLES[k].tab] = Math.max(0, rows.length - 1);
      qs.push({ query: 'INSERT INTO lpm_sheet (tab, rows, ver, updated_at) VALUES ($1, $2::jsonb, 1, now()) ON CONFLICT (tab) DO UPDATE SET rows = EXCLUDED.rows, ver = lpm_sheet.ver + 1, updated_at = now()', params: [TABLES[k].tab, JSON.stringify(rows)] });
    });
    for (let i = 0; i < qs.length; i += 4) neonSql_(qs.slice(i, i + 4), url);
    const lg = ss.getSheetByName(LOG_TAB);
    if (lg && lg.getLastRow() > 1) {
      const L = lg.getRange(2, 1, lg.getLastRow() - 1, LOG_HEADERS.length).getDisplayValues();
      neonSql_([{ query: 'TRUNCATE lpm_log' }], url);
      for (let i = 0; i < L.length; i += 2000) neonSql_([{ query: 'INSERT INTO lpm_log (at, who, role, action, subject, details) SELECT x->>0, x->>1, x->>2, x->>3, x->>4, x->>5 FROM jsonb_array_elements($1::jsonb) AS x', params: [JSON.stringify(L.slice(i, i + 2000))] }], url);
      out[LOG_TAB] = L.length;
    }
    if (u) logEvent_(u, 'Adatbázis', 'Átköltöztetés', JSON.stringify(out));
    return { ok: true, copied: out };
  });
}
/** Átkapcsolás: 'neon' vagy 'sheet'. Neonra kapcsoláskor előtte friss átköltöztetés (ha a felület kéri). */
function dbSetMode_(u, a) {
  const mode = a && a.mode === 'neon' ? 'neon' : 'sheet';
  let mig = null;
  if (mode === 'neon' && a.migrate) mig = dbMigrate_(u);
  if (mode === 'sheet' && dbOn_() && a.backup !== false) { try { dbBackup_(); } catch (e) { if (!neonDown_(e)) throw e; }   /* leállt Neonnál a mentés kimarad, a visszakapcsolás akkor is megtörténik */ }
  if (mode === 'neon') PropertiesService.getScriptProperties().deleteProperty('DB_FALLBACK');   // visszakapcsoláskor a friss adatok a táblázatba
  PropertiesService.getScriptProperties().setProperty(DB_MODE_PROPERTY, mode);
  try { if (mode === 'neon') installBackupTrigger(); } catch (e) { Logger.log('Mentési időzítő: ' + e); }
  dataBump_();
  return { mode: mode, migrated: mig };
}
/** Biztonsági mentés: az adatbázis tartalma vissza a Google-táblázatba (éjszakánként és visszakapcsoláskor). */
function dbBackup_() {
  const url = neonUrl_();
  const r = neonSql_([{ query: 'SELECT tab, rows::text FROM lpm_sheet' }], url)[0], ss = SpreadsheetApp.openById(SPREADSHEET_ID), out = {};
  (r.rows || []).forEach(row => {
    const tab = row[0], rows = JSON.parse(row[1] || '[]'); if (!rows.length) return;
    let sh = ss.getSheetByName(tab); if (!sh) sh = ss.insertSheet(tab);
    const nc = rows.reduce((m, x) => Math.max(m, x.length), 1), data = rows.map(x => { const o = x.slice(0, nc); while (o.length < nc) o.push(''); return o; });
    if (sh.getMaxColumns() < nc) sh.insertColumnsAfter(sh.getMaxColumns(), nc - sh.getMaxColumns());
    const last = sh.getLastRow(); if (last > data.length) sh.getRange(data.length + 1, 1, last - data.length, sh.getMaxColumns()).clearContent();
    const rg = sh.getRange(1, 1, data.length, nc); rg.setNumberFormat('@'); rg.setValues(data); out[tab] = data.length - 1;
  });
  SpreadsheetApp.flush();
  try { PropertiesService.getScriptProperties().setProperty('DB_LAST_BACKUP', now_()); } catch (e) {}
  return { ok: true, tables: out, at: now_() };
}
/* Éjszakai mentés (időzített futás, 2–3 óra között) */
function dbNightlyBackup() { try { cupPendCleanup_(); } catch (e) { Logger.log('Feltöltés-karbantartás: ' + e); } try { projAutoPostAll_(); } catch (e) { Logger.log('Utómunkába léptetés: ' + e); } try { invPostFixAll_(); } catch (e) { Logger.log('Utólagos meghívás-javítás: ' + e); } try { pcUpsCleanup_(); } catch (e) { Logger.log('pCloud-karbantartás: ' + e); } try { pcQuotaWeekly_(); } catch (e) { Logger.log('pCloud-tárhely: ' + e); } try { pcMigrateOldRoot_(); } catch (e) { Logger.log('pCloud-költöztetés: ' + e); } try { amazonTick(); } catch (e) { Logger.log('Amazon Business: ' + e); } if (PropertiesService.getScriptProperties().getProperty(DB_MODE_PROPERTY) === 'neon') dbBackup_(); }
function installBackupTrigger() {
  if (ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'dbNightlyBackup')) return;
  ScriptApp.newTrigger('dbNightlyBackup').timeBased().atHour(2).everyDays(1).inTimezone(SHEET_TZ).create();
}

/* ===================== TÁBLÁZAT-RÉTEG ===================== */
let SS_CACHE_ = null;
function ss_() { if (dbOn_()) return NSS_; return SS_CACHE_ || (SS_CACHE_ = SpreadsheetApp.openById(SPREADSHEET_ID)); }

const SHEET_MEMO_ = {};   // egy futáson belül a munkalapot és a fejléc-ellenőrzést nem ismételjük (gyorsabb mentés)
function sheetFor_(key) {
  if (SHEET_MEMO_[key]) return SHEET_MEMO_[key];
  const t = TABLES[key];
  const ss = ss_();
  let sh = ss.getSheetByName(t.tab);
  if (!sh) sh = ss.insertSheet(t.tab);
  ensureHeader_(sh, t.cols.map(c => c[1]), t.tab);
  return (SHEET_MEMO_[key] = sh);
}

/** A táblázat 10 millió cellás korlátjába az üres oszlopok is beleszámítanak, ezért a használt oszlopok utáni
    üres oszlopokat töröljük (csak ha teljesen üresek; új oszlop szükség esetén magától visszakerül). */
function trimEmptyCols_(sh, used) {
  const max = sh.getMaxColumns(), extra = max - used;
  if (extra <= 0) return;
  try {
    const rows = Math.max(1, sh.getLastRow());
    const vals = sh.getRange(1, used + 1, rows, extra).getValues();
    let keep = 0;   // a jobb szélről csak az üres oszlopokat vesszük el
    vals.forEach(r => r.forEach((v, j) => { if (v !== '' && v !== null && j + 1 > keep) keep = j + 1; }));
    if (keep < extra) sh.deleteColumns(used + keep + 1, extra - keep);
  } catch (e) { Logger.log('Oszlop-takarítás kihagyva: ' + e); }
}
/* Átnevezett oszlopcímek: a régi címet elfogadjuk, és az újra cseréljük (az oszlop tartalma ugyanaz). */
const HEADER_ALIASES_ = { 'Foglaló (%)': ['Előleg (%)'] };
function ensureHeader_(sh, labels, tabName) {
  if (sh.getMaxColumns() < labels.length) sh.insertColumnsAfter(sh.getMaxColumns(), labels.length - sh.getMaxColumns());
  trimEmptyCols_(sh, labels.length);
  const range = sh.getRange(1, 1, 1, labels.length);
  const first = range.getDisplayValues()[0];
  let changed = false;
  labels.forEach((h, i) => {
    if (first[i] && first[i] !== h && (HEADER_ALIASES_[h] || []).indexOf(first[i]) >= 0) { changed = true; return; }
    if (first[i] && first[i] !== h) throw new Error('A(z) „' + tabName + '” munkalap ' + (i + 1) + '. oszlopa „' + first[i] + '”, de „' + h + '” kellene. Ne nevezd át és ne rendezd át az oszlopokat.');
    if (!first[i]) changed = true;
  });
  if (changed) {
    range.setValues([labels]).setFontWeight('bold').setBackground('#e8f2ec');
    sh.setFrozenRows(1);
  }
}

function cell_(v) {
  const t = String(v == null ? '' : v);
  return /^[=+\-@]/.test(t) ? "'" + t : t;   // képletbeszúrás ellen
}

function fromRow_(t, r) {
  const o = {};
  t.cols.forEach((c, i) => {
    const k = c[0];
    let v = r[i];
    if (v instanceof Date) v = Utilities.formatDate(v, SHEET_TZ, DATE_FIELDS.has(k) ? 'yyyy-MM-dd' : 'yyyy-MM-dd HH:mm:ss');
    if (v == null) v = '';
    if (NUM_FIELDS.has(k)) { const s = String(v).trim().replace(/\s/g, ''); v = s === '' || isNaN(Number(s)) ? null : Number(s); }
    else if (BOOL_FIELDS.has(k)) v = v === true || /^(igen|true|1|x)$/i.test(String(v).trim());
    else v = String(v).replace(/^'/, '');
    if (k === 'role' && v === 'Termelési vezető') v = 'Projektvezető';   // régi elnevezés
    if (k === 'category' && v === 'Kábel / egyéb') v = 'Egyéb';   // régi kategória
    if (k === 'category' && v === 'Akku / táp') v = 'Akku / powerbank / táp';
    if (k === 'category' && v === 'Állvány / grip') v = 'Gimbal / állvány';
    if (k === 'category' && v === 'Vágóállomás') v = 'Egyéb';
    if (k === 'category' && (v === 'Laptop' || v === 'Tablet' || v === 'Telefon')) v = 'Laptop / tablet / telefon';
    o[k] = v;
  });
  if (o.category === 'Laptop / tablet / telefon' && /asus/i.test(o.name || '') && !/(zenbook|vivobook|rog|tuf|expertbook|proart\s*p16|laptop|notebook|zenfone|tablet|pad)/i.test(o.name || '')) o.category = 'Monitor / nyomtató';   // ASUS monitorok átsorolása (2026-11)
  if (o.roles !== undefined) o.roles = String(o.roles || '').split(',').map(s => s.trim()).filter(Boolean).map(r => r === 'Termelési vezető' ? 'Projektvezető' : r);   // régi elnevezés
  if (o.skills !== undefined) o.skills = String(o.skills || '').split(',').map(s => s.trim()).filter(Boolean);
  return o;
}

function toRow_(t, o) {
  return t.cols.map(c => {
    const k = c[0];
    let v = o[k];
    if (BOOL_FIELDS.has(k)) return v ? 'igen' : '';
    if ((k === 'roles' || k === 'skills') && Array.isArray(v)) v = v.join(', ');
    if (v == null) return '';
    return NUM_FIELDS.has(k) ? String(v) : cell_(v);
  });
}

/* Táblázat-módban (Google Sheets) az olvasás lassú: a táblák tartalma a gyorsítótárba kerül, és egy közös verziószám
   jelzi, ha bárki írt (minden mentés / zárolt művelet után új verzió). Zárolás alatt mindig közvetlenül a táblázatból olvasunk. */
const SC_ = { lock: 0, ver: '', memo: {} };
function scVer_() { if (SC_.ver) return SC_.ver; try { const C = CacheService.getScriptCache(); let v = C.get('scver'); if (!v) { v = String(Date.now()); C.put('scver', v, 21600); } return SC_.ver = v; } catch (e) { return ''; } }
function scBump_() { SC_.memo = {}; SC_.ver = ''; try { CacheService.getScriptCache().put('scver', String(Date.now()) + Math.random().toString(36).slice(2, 6), 21600); } catch (e) { } }
function readAll_(key) {
  if (!dbOn_() && !SC_.lock) { if (SC_.memo[key]) return JSON.parse(SC_.memo[key]); const v = scVer_(); if (v) { const c = tabCacheGet_('S' + key, v); if (c != null) { SC_.memo[key] = c; return JSON.parse(c); } }
    const out = readAllRaw_(key), js = JSON.stringify(out); SC_.memo[key] = js; if (v) tabCachePut_('S' + key, v, js); return JSON.parse(js); }
  return readAllRaw_(key);
}
function readAllRaw_(key) {
  const t = TABLES[key], sh = sheetFor_(key), n = sh.getLastRow();
  if (n < 2) return [];
  return sh.getRange(2, 1, n - 1, t.cols.length).getValues()
    .map(r => fromRow_(t, r))
    .filter(o => t.assign ? (o.projectId && (o.crewId || o.itemId)) : o.id);
}

function findRow_(sh, id) {
  const n = sh.getLastRow();
  if (n < 2) return 0;
  const ids = sh.getRange(2, 1, n - 1, 1).getValues();
  const i = ids.findIndex(r => String(r[0]) === id);
  return i < 0 ? 0 : i + 2;
}

function readRow_(key, sh, row) {
  const t = TABLES[key];
  return fromRow_(t, sh.getRange(row, 1, 1, t.cols.length).getValues()[0]);
}

function putRow_(key, sh, obj, row) {
  const t = TABLES[key];
  const target = row || sh.getLastRow() + 1;
  const rg = sh.getRange(target, 1, 1, t.cols.length);
  rg.setNumberFormat('@');
  rg.setValues([toRow_(t, obj)]);
}

/** Beosztás-munkalap újraírása: megtartja a keep() szerint megmaradó sorokat, és hozzáfűzi az újakat. */
function rewriteAssign_(key, keep, add, rename) {
  const t = TABLES[key], sh = sheetFor_(key), n = sh.getLastRow();
  let rows = n > 1 ? sh.getRange(2, 1, n - 1, t.cols.length).getValues().map(r => fromRow_(t, r)).filter(o => o.projectId) : [];
  rows = rows.filter(keep);
  if (rename) rows.forEach(rename);
  rows = rows.concat(add || []);
  if (n > 1) sh.getRange(2, 1, n - 1, t.cols.length).clearContent();
  if (rows.length) {
    const rg = sh.getRange(2, 1, rows.length, t.cols.length);
    rg.setNumberFormat('@');
    rg.setValues(rows.map(o => toRow_(t, o)));
  }
}

function byId_(list) { const m = {}; list.forEach(x => { m[x.id] = x; }); return m; }
function now_() { return Utilities.formatDate(new Date(), SHEET_TZ, 'yyyy-MM-dd HH:mm:ss'); }
function today_() { return Utilities.formatDate(new Date(), SHEET_TZ, 'yyyy-MM-dd'); }
/* ÁLTALÁNOS SZABÁLY (2026-11-21, Ervin): a felhasználó által beírt szöveget SOHA nem vágjuk le csendben.
   Ha egy kérésben érkezett szöveg hosszabb a mező határánál, hibát adunk (a szöveg a felületen megmarad), nem csonkítunk.
   IN_TXT_: a kérés összes ≥ 300 karakteres szövege; a tárolt adatok normalizálása (nem a kérésből jön) továbbra is csak vág. */
let IN_TXT_ = null;
let SESS_EXT_ = false;   // a kérés meghosszabbította a munkamenetet (a gyors út tükrébe is be kell kerülnie)
function inTxtCollect_(x, set, d) { if (d > 8 || x == null) return; if (typeof x === 'string') { if (x.length >= 300) set.add(x); return; } if (typeof x === 'object') Object.keys(x).forEach(k => inTxtCollect_(x[k], set, d + 1)); }
function str_(v, max) {
  const raw = String(v == null ? '' : v), t = raw.trim();
  if (t.length > max && max >= 300 && IN_TXT_ && IN_TXT_.has(raw)) throw new Error('Túl hosszú szöveg: legfeljebb ' + max.toLocaleString('hu-HU') + ' karakter lehet, ez ' + t.length.toLocaleString('hu-HU') + '. Rövidítsd, vagy oszd két részre – semmi nem veszett el, a szöveg a mezőben maradt.');
  return t.slice(0, max);
}
function iso_(v) { const s = str_(v, 10); return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : ''; }
function int_(v, min, max, def) {
  if (v === '' || v == null) return def;
  const n = Math.round(Number(v));
  if (!isFinite(n)) return def;
  return Math.min(max, Math.max(min, n));
}
function withLock_(fn) {
  const lock = LockService.getScriptLock(), lt0 = Date.now();
  if (!SC_.lock) lock.waitLock(30000);   // egymásba ágyazott zárnál nem várunk újra
  if (PERF_) PERF_.lock += Date.now() - lt0;
  SC_.lock++;
  try {
    for (let att = 0; ; att++) {
      if (dbOn_() && DB_.loaded && !DB_.inLock) { dbFlush_(); dbLoad_(true); }   // zárolás alatt mindig friss adatból dolgozunk
      const outer = dbOn_() && !DB_.inLock; if (outer) DB_.inLock = true;
      const logs0 = outer ? (DB_.pendingLog || []).slice() : null;
      if (outer) DB_.mergeOk = att >= 2;   // az utolsó próbánál ütközéskor soronként egyesít (előtte friss adattal újrafuttat)
      try { const r = fn(); dbFlush_(); return r; }
      catch (e) { if (dbOn_()) Object.keys(DB_.sheets).forEach(k => { DB_.sheets[k].dirty = false; DB_.loaded = false; });
        if (outer && att < 2 && /^CONFLICT_DB/.test(String(e && e.message))) { DB_.pendingLog = logs0; continue; }   // közben más (pl. a gyors út) írt ugyanabba a lapba: friss adattal újra
        throw e; }
      finally { if (outer) { DB_.inLock = false; DB_.mergeOk = false; } }
    }
  } finally { SC_.lock = Math.max(0, SC_.lock - 1); if (!dbOn_()) scBump_(); if (!SC_.lock) lock.releaseLock();
    if (!SC_.lock && WM_PAID_.length) try { wmPaidMailFlush_(); } catch (e) { Logger.log('Vízjel-levél: ' + e); } }   // a zár után: vízjel-levél (ha kifizetés miatt lekerült)
}

