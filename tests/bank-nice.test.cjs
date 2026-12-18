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
eq(F.bankNice(card('BOLT.EU/B/2603220942', 'BOLT.EU/B/2603220942\\Vana-Louna tn\\Tallinn\\10134 ESTEST 2850 HUF 42833816')).name, 'Bolt – taxi', 'Bolt');
eq(F.bankNice(card('AMZN Mktp DE*315JY3GS5', 'AMZN Mktp DE*315JY3GS5\\5 rue plaetis\\LUXEMBOURG\\L2338 LUXLUX 15767.9 HUF 38170732')).name, 'Amazon', 'Amazon');
eq(F.bankNice(card('SumUp', 'SumUp **Wieland es Wie\\Pozsonyi utca 12/2.\\Budaors\\2040 HUNHUN 6985 HUF 63538093')).name, 'Wieland es Wie', 'fizetési közvetítő levágva');
eq(F.bankNice(card('D. TOTH GALERIA KFT.', 'D. TOTH GALERIA KFT.\\GERTRUD UTCA 4\\KESZTOLC\\2517 HUNHUN 75600 HUF 59761398')).name, 'D. Toth Galeria Kft.', 'cégforma');
eq(F.bankNice(card('MOL Limitless Mobility', 'MOL Limitless Mobility\\Oktober huszonharmadika utca 18\\Budapest\\1117 HUNHUN 1600.78 HUF 48137266')).name, 'MOL Limo – autómegosztás', 'MOL Limo ≠ töltőállomás');

const vn = { partnerName: 'VERCEL MKT NEON', note: '2026.12.12 0175283067 VERCEL MKT NEON 3,24EUR 373.95' };
eq(F.bankNice(vn).name, 'Vercel – Neon adatbázis', 'dátumos kártyás alak');
eq(F.bankLine(vn).sub, 'kártyás fizetés · 3,24 EUR', 'dátumos alak devizája');
eq(F.bankVat(vn).rate, 0, 'devizás kártyás: nincs magyar ÁFA');
eq(F.bankNice({ partnerName: 'Adobe Systems Software', note: '2026.12.08 0175283067 Adobe Systems Software 9,99EUR 373.16' }).name, 'Adobe', 'Adobe');

/* nem kártyás utalás: a név és a közlemény marad */
const tr = { partnerName: 'Fixpoint Consulting Kft.', note: '2026-47' };
eq(F.bankNice(tr).card, false, 'átutalás nem kártyás');
eq(F.bankLine(tr).name, 'Fixpoint Consulting Kft.', 'átutalás neve');
eq(F.bankLine(tr).sub, '2026-47', 'átutalás közleménye');
eq(F.bankVat(tr).rate, 27, 'belföldi szállító: 27%');
eq(F.bankVat({ partnerName: 'Budapest Környéki Törvényszék Cégbírósága', note: '1035543110544586' }).rate, 0, 'illeték: nincs ÁFA');
eq(F.bankVat({ partnerName: 'NAV Általános forgalmi adó bevételi számla', note: '' }).rate, 0, 'adó: nincs ÁFA');
eq(F.bankVat({ partnerName: 'Allianz Hungária Zrt.', note: 'AMC296014744' }).rate, 0, 'biztosítás: ÁFA-mentes');

/* már rögzített kiadások régi, nyers neve */
eq(F.bankExpNiceName("4 db téli gumi a Citan-ra TA'TRA GUMI – " + C + "TA'TRA GUMI\\BUDAPEST TA'TRA U 20/B\\BUDAPEST\\1136 HUNHUN 183520 HUF 66570149"), '4 db téli gumi a Citan-ra – Tátra Gumi', 'kézzel elé írt szöveg megmarad');
eq(F.bankExpNiceName('ANTHROPIC* CLAUDE SUB – ' + an.note), 'Anthropic – Claude-előfizetés', 'nyers név cseréje');
eq(F.bankExpNiceName('Könyvelő'), null, 'normál név változatlan');

if (fail) { console.log(fail + ' hiba'); process.exit(1); }
console.log('bank-nice: rendben');
