/* Kártyás banki tételek olvasható neve és a javasolt ÁFA (Ervin, 2026-12-18): a bank nyers közleményéből („…*YettelSzla\Pannon ut 1\T?r?kb?lint\2045 HUNHUN …”)
   rövid, érthető név; adónál / illetéknél / biztosításnál és külföldi szolgáltatónál nincs magyar ÁFA. */
const fs = require('fs'), path = require('path'), assert = require('assert');
const fe = fs.readFileSync(path.join(__dirname, '..', 'finance.js'), 'utf8');
const a = fe.indexOf('function bankCountry('), b = fe.indexOf('/* Banki utalásból rögzített kiadások önjavítása');
assert(a > 0 && b > a, 'a banki névértelmező blokk nem található');
const pick = start => { const i = fe.indexOf(start); assert(i >= 0, 'nincs: ' + start); let d = 0, j = fe.indexOf('{', i); for (; j < fe.length; j++) { if (fe[j] === '{') d++; else if (fe[j] === '}' && --d === 0) break; } return fe.slice(i, j + 1); };
const F = new Function(fe.slice(a, b) + '\n' + pick('function bankExpNiceName(') + '\nreturn {bankNice,bankVat,bankLine,bankExpNiceName};')();
const C = '123456******7890 ';
const card = (pn, rest) => ({ partnerName: pn, note: C + rest });
let fail = 0;
const eq = (got, want, msg) => { if (got !== want) { fail++; console.log('FAIL ' + msg + ': ' + JSON.stringify(got) + ' (várt: ' + JSON.stringify(want) + ')'); } };

const y = card('BARIONP*YettelSzla', 'BARIONP*YettelSzla\\Pannon ut 1\\T?r?kb?lint\\2045 HUNHUN 14961 HUF 70062586');
eq(F.bankNice(y).name, 'Yettel – telefonszámla', 'Yettel neve');
eq(F.bankNice(y).place, 'Törökbálint', 'Yettel helye');
eq(F.bankLine(y).sub, 'kártyás fizetés · Törökbálint', 'Yettel apró sora');
eq(F.bankVat(y).rate, 27, 'Yettel: 27% ÁFA');
eq(F.bankNice(card('BARIONP*YETTELSZMLA', 'BARIONP*YETTELSZMLA\\INFOPARK SETANY 1\\BUDAPEST\\1117 HUNHUN 10366 HUF 52743784')).name, 'Yettel – telefonszámla', 'Yettel régi alak');

const an = card('ANTHROPIC* CLAUDE SUB', 'ANTHROPIC* CLAUDE SUB\\6th Floor, South Bank House Barrow Street\\DUBLIN 4\\D04 TR29 DUBIRL 18 EUR 67719363');
eq(F.bankNice(an).name, 'Anthropic – Claude-előfizetés', 'Anthropic');
eq(F.bankNice(an).place, 'Dublin, Írország', 'Anthropic helye');
eq(F.bankNice(an).fx, '18 EUR', 'devizás összeg');
eq(F.bankVat(an).rate, 0, 'külföldi: nincs magyar ÁFA');

eq(F.bankNice(card("TA'TRA GUMI", "TA'TRA GUMI\\BUDAPEST TA'TRA U 20/B\\BUDAPEST\\1136 HUNHUN 10600 HUF 53293398")).name, 'Tátra Gumi', 'ékezet + kisbetű');
eq(F.bankNice(card('SHELL TO:LTO"A\'LL. 175', 'SHELL TO:LTO"A\'LL. 175\\GELEJ M3 AUTO\'P GELEJ A\\GELEJ\\3444 HUNHUN 39847 HUF 64488683')).name, 'Shell töltőállomás', 'Shell');
eq(F.bankNice(card('BOLT.EU/B/2603220942', 'BOLT.EU/B/2603220942\\Vana-Louna tn\\Tallinn\\10134 ESTEST 2850 HUF 42833816')).name, 'Bolt taxi', 'Bolt');
eq(F.bankVat(card('BOLT.EU/B/2603220942', 'BOLT.EU/B/2603220942\\Vana-Louna tn\\Tallinn\\10134 ESTEST 2850 HUF 42833816')).rate, 27, 'Bolt: a sofőr magyar ÁFA-s számlát ad');
eq(F.bankNice(card('AMZN Mktp DE*315JY3GS5', 'AMZN Mktp DE*315JY3GS5\\5 rue plaetis\\LUXEMBOURG\\L2338 LUXLUX 15767.9 HUF 38170732')).name, 'Amazon.de – vásárlás', 'Amazon');
eq(F.bankLine(card('AMZN Mktp DE*NK5264YH4', 'AMZN Mktp DE*NK5264YH4\\5 rue plaetis\\LUXEMBOURG\\L2338 LUXLUX 263063.33 HUF 62691843')).sub, 'kártyás fizetés · Luxembourg, Luxemburg · hivatkozás: NK5264YH4', 'Amazon hivatkozás');
eq(F.bankLine({ partnerName: 'MOBIL PETROL KÁLMÁN(', note: "2026.09.27 0175283067 MOBIL PETROL KA'LMA'N(   -APPLE" }).name, 'Mobil Petrol töltőállomás', 'Apple Pay-es tétel');
eq(F.bankLine({ partnerName: 'MOBIL PETROL KÁLMÁN(', note: "2026.09.27 0175283067 MOBIL PETROL KA'LMA'N(   -APPLE" }).sub, 'kártyás fizetés (Apple Pay)', 'Apple Pay jelölés');
eq(F.bankNice(card('SumUp', 'SumUp **Wieland es Wie\\Pozsonyi utca 12/2.\\Budaors\\2040 HUNHUN 6985 HUF 63538093')).name, 'Wieland es Wie', 'fizetési közvetítő levágva');
eq(F.bankNice(card('D. TOTH GALERIA KFT.', 'D. TOTH GALERIA KFT.\\GERTRUD UTCA 4\\KESZTOLC\\2517 HUNHUN 75600 HUF 59761398')).name, 'D. Toth Galeria Kft.', 'cégforma');
eq(F.bankNice(card('MOL Limitless Mobility', 'MOL Limitless Mobility\\Oktober huszonharmadika utca 18\\Budapest\\1117 HUNHUN 1600.78 HUF 48137266')).name, 'MOL Limo – autómegosztás', 'MOL Limo ≠ töltőállomás');

const vn = { partnerName: 'VERCEL MKT NEON', note: '2026.12.12 0175283067 VERCEL MKT NEON 3,24EUR 373.95' };
eq(F.bankNice(vn).name, 'Vercel – Neon adatbázis', 'dátumos kártyás alak');
eq(F.bankLine(vn).sub, 'kártyás fizetés · 3,24 EUR', 'dátumos alak devizája');
eq(F.bankVat(vn).rate, 0, 'devizás kártyás: nincs magyar ÁFA');
eq(F.bankNice({ partnerName: 'Adobe Systems Software', note: '2026.12.08 0175283067 Adobe Systems Software 9,99EUR 373.16' }).name, 'Adobe – előfizetés', 'Adobe');
eq(F.bankNice({ partnerName: 'GOOGLE *WORKSPACE LUMO', note: '2026.12.05 0175283067 GOOGLE *WORKSPACE LUMO 32,40EUR 373.86' }).name, 'Google Workspace – céges e-mail-fiókok', 'Google Workspace');
eq(F.bankNice({ partnerName: 'Google Workspace_lumos', note: '2026.11.01 0175283067 Google Workspace_lumos 35,79EUR 370.45' }).name, 'Google Workspace – céges e-mail-fiókok', 'Google Workspace (más írás)');
eq(F.bankNice(card('APPLE.COM/BILL', 'APPLE.COM/BILL\\Hollyhill Industrial Estate\\CORK\\T23YK84 IRLIRL 18102 HUF 70015816')).name, 'Apple – előfizetés (iCloud / App Store)', 'Apple');

/* nem kártyás utalás: a név és a közlemény marad */
const tr = { partnerName: 'Fixpoint Consulting Kft.', note: '2026-47' };
eq(F.bankNice(tr).card, false, 'átutalás nem kártyás');
eq(F.bankLine(tr).name, 'Fixpoint Consulting Kft.', 'átutalás neve');
eq(F.bankLine(tr).sub, '2026-47', 'átutalás közleménye');
eq(F.bankVat(tr).rate, 27, 'belföldi szállító: 27%');
const bo = { partnerName: 'BUDAÖRS VÁROS ÖNKORMÁNYZATA', partnerAccount: 'HU38117840091539005303610000', note: '58068_  _90263_154               32701573_Budaörsi Polgármesteri  Teljesitve' };
eq(F.bankLine(bo).name, 'Helyi adó – bírság – Budaörs Város Önkormányzata', 'önkormányzati bírság számla');
eq(F.bankLine(bo).sub, 'Budaörsi Polgármesteri Hivatal · adózó azonosító: 58068 · teljesítve', 'önkormányzati közlemény');
eq(F.bankLine(Object.assign({}, bo, { partnerAccount: 'HU78117840091539005303780000' })).name, 'Helyi adó – késedelmi pótlék – Budaörs Város Önkormányzata', 'késedelmi pótlék');
eq(F.bankVat(bo).rate, 0, 'önkormányzat: nincs ÁFA');
eq(F.bankLine({ partnerName: 'MOL  Limitless Mobility Kft.', note: 'Lumos Motion Kft. 1002432584' }).name, 'MOL Limo – autómegosztás (MOL Limitless Mobility Kft.)', 'MOL Limo átutalás');
eq(F.bankVat({ partnerName: 'Budapest Környéki Törvényszék Cégbírósága', note: '1035543110544586' }).rate, 0, 'illeték: nincs ÁFA');
eq(F.bankVat({ partnerName: 'NAV Általános forgalmi adó bevételi számla', note: '' }).rate, 0, 'adó: nincs ÁFA');
eq(F.bankVat({ partnerName: 'Allianz Hungária Zrt.', note: 'AMC296014744' }).rate, 0, 'biztosítás: ÁFA-mentes');

/* már rögzített kiadások régi, nyers neve */
eq(F.bankExpNiceName("4 db téli gumi a Citan-ra TA'TRA GUMI – " + C + "TA'TRA GUMI\\BUDAPEST TA'TRA U 20/B\\BUDAPEST\\1136 HUNHUN 183520 HUF 66570149"), '4 db téli gumi a Citan-ra – Tátra Gumi', 'kézzel elé írt szöveg megmarad');
eq(F.bankExpNiceName('ANTHROPIC* CLAUDE SUB – ' + an.note), 'Anthropic – Claude-előfizetés', 'nyers név cseréje');
eq(F.bankExpNiceName('Könyvelő'), null, 'normál név változatlan');

/* háttér: a megérkezett számla szállítója ↔ kártyás terhelés (a számla ÁFA-ja lép a becslés helyére) */
const be = fs.readFileSync(path.join(__dirname, '..', 'apps-script', 'src', '50_szamlazas_szerzodesek.gs'), 'utf8');
const pickB = start => { const i = be.indexOf(start); assert(i >= 0, 'nincs: ' + start); let d = 0, j = be.indexOf('{', i); for (; j < be.length; j++) { if (be[j] === '{') d++; else if (be[j] === '}' && --d === 0) break; } return be.slice(i, j + 1); };
const stop = be.slice(be.indexOf('const SZ_STOPW_'), be.indexOf('\n', be.indexOf('const SZ_STOPW_')));
const PM = new Function(stop + '\n' + ['function szBankNorm_(', 'function szDocTaxi_(', 'function szCardMerchant_(', 'function szPartnerMatch_('].map(pickB).join('\n') + '\nreturn szPartnerMatch_;')();
eq(PM({ partnerName: 'Yettel Magyarország Zrt.' }, y), true, 'Yettel-számla ↔ BARIONP*YettelSzla');
eq(PM({ partnerName: 'Weiser Consulting Kft.' }, card('Weiser Consulting', 'Weiser Consulting\\Rigo utca 22.\\Szeged\\6724 672HUN 29990 HUF 68166293')), true, 'Weiser');
eq(PM({ partnerName: 'Ferr-Könyv Gazdasági Tanácsadó és Szolgáltató Kft', no: 'E-TXFYB-2026-790' }, card('BOLT.EU/B/2612041530', 'BOLT.EU/B/2612041530\\Vana-Louna tn\\Tallinn\\10134 ESTEST 9240 HUF 70000000')), true, 'Bolt-számla a sofőr nevén ↔ BOLT.EU');
eq(PM({ partnerName: 'Telekom Magyarország Nyrt.' }, y), false, 'más szállító nem párosul');
const DN = new Function(['function szDocTaxi_(', 'function szDocName_('].map(pickB).join('\n') + '\nreturn szDocName_;')();
eq(DN({ partnerName: 'Ferr-Könyv Kft', no: 'E-TXFYB-2026-790' }), 'Bolt taxi', 'Bolt-számla neve csak „Bolt taxi”');
eq(DN({ partnerName: 'Weiser Kft', no: 'W-1' }), 'Weiser Kft – W-1', 'más számla neve változatlan');

/* havi fix tétel része: a kártyás terhelés magától elvetve (Ervin, 2026-12-18: Yettel üzlet 4 200 Ft = a tablet eSim-je, havi fix 4 000 Ft) */
const fixLine = n => be.slice(be.indexOf(n), be.indexOf('\n', be.indexOf(n)));
const FX = new Function(fixLine('const SZ_FIX_SYN_') + '\n' + fixLine('const SZ_FIX_STOP_') + '\n' + ['function szBankNorm_(', 'function szCardMerchant_(', 'function szAutoKey_(', 'function szFixWords_(', 'function szFixOf_('].map(pickB).join('\n') + '\nreturn szFixOf_;')();
const FIXES = [{ id: 'f1', name: 'Internet előfizetés eSim a Tabletbe', kind: 'fix', from: '2026-11', amount: 4000 }, { id: 'f2', name: 'Claude Ai előfizetés', kind: 'fix', from: '2026-10', amount: 6600 }, { id: 'f3', name: 'ChatGPT előfizetés', kind: 'fix', from: '2026-09', amount: 7500 }, { id: 'f4', name: 'Könyvelő', kind: 'fix', from: '2026-09', amount: 30000 }];
const ct = (pn, rest, am, d) => Object.assign(card(pn, rest), { amount: -am, valueDate: d });
const fid = (t, rules, used) => (FX(t, FIXES, rules || [], used || {}) || {}).id || null;
eq(fid(ct('YETTEL BP WESTEND EMEL', 'YETTEL BP WESTEND EMEL\\VACI UT 1-3\\BUDAPEST\\1062 HUNHUN 4200 HUF 1', 4200, '2026-11-09')), 'f1', 'Yettel üzlet ↔ eSim fix');
eq(fid(ct('YETTEL BP WESTEND EMEL', 'YETTEL BP WESTEND EMEL\\VACI UT 1-3\\BUDAPEST\\1062 HUNHUN 4200 HUF 1', 4200, '2026-10-09')), null, 'a fix kezdete előtt nem');
eq(fid(ct('ANTHROPIC* CLAUDE SUB', 'ANTHROPIC* CLAUDE SUB\\Dublin\\D04 DUBIRL 18 EUR 1', 6608, '2026-10-23')), 'f2', 'Anthropic ↔ Claude fix');
eq(fid(ct('ANTHROPIC* CLAUDE SUB', 'ANTHROPIC* CLAUDE SUB\\Dublin\\D04 DUBIRL 18 EUR 1', 6635, '2026-10-30'), [], { 'f2|2026-10': 1 }), null, 'havonta fix tételenként egy');
eq(fid(ct('ANTHROPIC IRELAND', 'ANTHROPIC IRELAND\\Dublin\\D04 DUBIRL 5 EUR 1', 2290, '2026-11-09')), null, 'más összeg (API-használat) nem');
eq(fid(ct('OPENAI *CHATGPT SUBSCR', 'OPENAI *CHATGPT SUBSCR\\Dublin\\D02 DUBIRL 23 EUR 1', 8990, '2026-10-26')), 'f3', 'OpenAI ↔ ChatGPT fix');
eq(fid({ partnerName: 'Fixpoint Consulting Kft.', note: '2026-107', amount: -38100, valueDate: '2026-11-02' }), null, 'névegyezés nélkül nem');
eq(fid({ partnerName: 'Fixpoint Consulting Kft.', note: '2026-107', amount: -38100, valueDate: '2026-11-02' }, [{ mode: 'fix', key: 'fixpointconsulting', fixId: 'f4' }]), 'f4', 'tanult szabály (kereskedő → fix): Fixpoint ↔ Könyvelő');

/* bank saját díja: olvasható név, ÁFA-mentes */
const fee = { partnerName: 'HAVI ZÁRLATI DÍJ', note: '' };
eq(F.bankNice(fee).name, 'Bankköltség – havi zárlati díj', 'havi zárlati díj neve');
eq(F.bankVat(fee).rate, 0, 'bankköltség: ÁFA-mentes');

if (fail) { console.log(fail + ' hiba'); process.exit(1); }
console.log('bank-nice: rendben');
