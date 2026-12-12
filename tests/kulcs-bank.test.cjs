'use strict';
/* Kulcs-Könyvelés banki feladás (Főkönyvi Adatimporter, 6-os Bank típus): a beérkező vevői befizetésekből a .csv / .001 / .002 sorai.
   Pénz és könyvelés: a számlaszám (Kipontozandó számla száma), a főkönyvi számok, a devizás árfolyam és a mezők száma pontos kell legyen. */
const vm = require('vm'), fs = require('fs'), path = require('path'), assert = require('assert');
const SRC = path.join(__dirname, '..', 'apps-script', 'src');
const ctx = { console: { log() {}, warn() {}, error() {} }, Intl, Date, JSON, Math };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, 'gas', 'mock.js'), 'utf8'), ctx);
ctx.ContentService = { MimeType: { JSON: 'json' }, createTextOutput: t => ({ t, setMimeType() { return this; } }) };
ctx.UrlFetchApp = { fetch: () => ({ getResponseCode: () => 200, getContentText: () => '{}' }), fetchAll: () => [] };
const code = fs.readdirSync(SRC).filter(f => f.endsWith('.gs')).sort().map(f => fs.readFileSync(path.join(SRC, f), 'utf8')).join('\n');
vm.runInContext(code + '\n;this.__api={kulcsBuild_,kulcsFiles_,kulcsAcc_,kulcsFxInNote_,kulcsMnbParse_};', ctx);
const A = ctx.__api;

/* számlaszám-alakok */
assert.equal(A.kulcsAcc_('HU17304000010000000048231646'), '304000010000000048231646', 'Binx IBAN');
assert.equal(A.kulcsAcc_('HU10 1171 4006 2601 1093 0000 0000'), '1171400626011093', 'OTP IBAN → 16 jegy');
assert.equal(A.kulcsAcc_('11714006-26011093'), '1171400626011093', 'OTP belföldi alak');
assert.deepEqual(JSON.parse(JSON.stringify(A.kulcsFxInNote_('INV LUMOS-2026-90 1.840,00 EUR'))), { amount: 1840, cur: 'EUR' });
assert.deepEqual(JSON.parse(JSON.stringify(A.kulcsFxInNote_('USD 1150.00 KNFACTORY'))), { amount: 1150, cur: 'USD' });
assert.equal(A.kulcsFxInNote_('LUMOS-2026-65'), null);

const BINX = 'HU17304000010000000048231646', OTP = 'HU10117140062601109300000000', RAIF = 'HU43120102400202604600100009', OTHER = 'HU55116000060000000012345678';   // RAIF: zárolt számla (kimarad); OTHER: főkönyvi szám nélküli számla
const cfg = { accounts: { '304000010000000048231646': '38441', '1171400626011093': '38431' }, customerGl: '311', payMode: 'átutalás', enc: 'cp1250' };
const docs = [
  { kind: 'ki', no: 'LUMOS-2026-65', type: 'SZ', gross: 190500, paid: 190500, currency: 'Ft', partnerName: 'GKI Gazdaságkutató Zrt.', partnerTax: '10379427-2-41', paidAt: '2026-10-01' },
  { kind: 'ki', no: 'E-LUMOS-2026-5', type: 'SZ', gross: 195580, paid: 0, currency: 'HUF', partnerName: 'Gál-Ker Jégvarázs Kft', partnerTax: '11111111-2-13' },
  { kind: 'ki', no: 'E-LUMOS-2026-6', type: 'SZ', gross: 195580, paid: 0, currency: 'HUF', partnerName: 'Gál-Ker Jégvarázs Kft', partnerTax: '11111111-2-13' },
  { kind: 'ki', no: 'LUMOS-2026-90', type: 'SZ', gross: 1840, paid: 0, currency: 'EUR', partnerName: 'Move2Marbella s.l.', partnerTax: 'ESB12345678' },
  { kind: 'ki', no: 'LUMOS-2026-91', type: 'SZ', gross: 1150, paid: 0, currency: 'USD', partnerName: 'KNFACTORY LLC', partnerTax: '' },
  { kind: 'ki', no: 'LUMOS-2026-92', type: 'SS', gross: -1150, paid: 0, currency: 'USD', partnerName: 'KNFACTORY LLC', storno: '1' },
  { kind: 'ki', no: 'E-LUMOS-2026-9', type: 'SZ', gross: 635000, paid: 0, currency: 'Ft', partnerName: 'Empátia Sztori Nonprofit Kft.', partnerTax: '22222222-2-42' },
];
const invs = [
  { id: 'i1', no: 'D-LUMOS-4', kind: 'dijbekero', invGross: 635000, buyer: 'Empátia Sztori Nonprofit Kft.' },
  { id: 'i2', no: 'E-LUMOS-2026-9', kind: 'szamla', ref: 'D-LUMOS-4', invGross: 635000, buyer: 'Empátia Sztori Nonprofit Kft.' },
  { id: 'i3', no: 'LUMOS-2026-77', kind: 'szamla', invGross: 50000, issuer: 'ev', buyer: 'Valaki' },
];
const clients = [{ name: 'GKI Gazdaságkutató Zrt.', tax: '10379427-2-41', address: '1092 Budapest, Ráday utca 42-44.', billEmail: 'penzugy@gki.example' }];
const tx = (id, o) => Object.assign({ id: 'bt_' + id, szId: id, account: BINX, valueDate: '2026-11-10', dir: 'BE', amount: 0, currency: 'HUF', partnerName: '', partnerAccount: '', note: '' }, o);
const txs = [
  tx('1', { amount: 190500, partnerName: 'GKI GAZDASÁGKUTATÓ ZRT.', partnerAccount: 'HU11', note: 'LUMOS-2026-65' }),
  tx('2', { amount: 391160, partnerName: 'GÁL-KER JÉGVARÁZS KFT', note: 'E-LUMOS-2026-5, 6' }),
  tx('3', { account: OTP, amount: 712345, partnerName: 'MOVE2MARBELLA SL', note: 'LUMOS-2026-90 1.840,00 EUR' }),
  tx('4', { account: OTP, amount: 410000, partnerName: 'KNFACTORY LLC', note: 'payment' }),
  tx('5', { amount: 635000, partnerName: 'Empátia Sztori Nonprofit Kft.', note: 'D-LUMOS-4' }),
  tx('6', { amount: 200000, partnerName: 'EGRI ERVIN', note: 'tagi kölcsön' }),
  tx('7', { amount: 50000, partnerName: 'LUMOS MOTION KFT', note: 'Bankok közötti átutalás' }),
  tx('8', { amount: 3168.22, type: 'card payment refund', partnerName: 'AMZN Mktp DE', note: 'AMZN 3168.22 HUF' }),
  tx('9r', { account: RAIF, amount: 5000, partnerName: 'Zárolt számla Kft', note: 'x' }),
  tx('9', { account: OTHER, amount: 170815, partnerName: 'NATURPORTAL KFT', note: 'LUMOS-2025-19' }),
  tx('10', { amount: -199, dir: 'KI', technical: '1' }),
  tx('11', { amount: 50000, partnerName: 'Valaki', note: 'LUMOS-2026-77' }),
  tx('12', { account: 'HU00111122223333444400000000', amount: 1840, currency: 'EUR', partnerName: 'X', note: 'LUMOS-2026-90' }),
];
cfg.accounts['1111222233334444'] = '38450';
const rate = (c, d) => c === 'EUR' ? { rate: 385.12, date: '2026-11-07' } : null;
const { rows } = A.kulcsBuild_(txs, docs, invs, clients, cfg, rate);
const R = id => rows.find(r => r.id === 'bt_' + id);

assert.ok(!R('10'), 'kimenő / technikai tétel nem kerül a listába');
assert.ok(R('1').ok && R('1').gl === '38441' && R('1').cur === 'HUF' && R('1').huf === 190500, 'forintos befizetés a Binx főkönyvi számával');
assert.deepEqual(JSON.parse(JSON.stringify(R('1').lines)), [{ no: 'LUMOS-2026-65', fx: 190500 }], 'kipontozandó: a közlemény számlaszáma');
assert.deepEqual(R('2').lines.map(l => [l.no, l.fx]), [['E-LUMOS-2026-5', 195580], ['E-LUMOS-2026-6', 195580]], 'két számla egy utalásban → két tételsor');
assert.ok(R('3').ok && R('3').gl === '38431' && R('3').cur === 'EUR' && R('3').fx === 1840 && R('3').huf === 712345, 'EUR számla forintszámlára (OTP)');
assert.equal(R('3').rate, Math.round(712345 / 1840 * 10000) / 10000, 'forintszámlán a bank tényleges árfolyama');
assert.equal(R('3').rateSrc, 'bank');
assert.ok(R('4').ok && R('4').cur === 'USD' && R('4').fx === 1150 && R('4').warn.length >= 2, 'számlaszám és devizaösszeg nélkül: név + nyitott számla, figyelmeztetéssel');
assert.ok(R('5').ok && R('5').lines[0].no === 'E-LUMOS-2026-9', 'díjbekérőre hivatkozó befizetés → a belőle készült számla');
assert.ok(!R('6').ok && /kölcsön/.test(R('6').reason), 'tagi kölcsön kimarad');
assert.ok(!R('7').ok && /Saját/.test(R('7').reason), 'saját számlák közötti átvezetés kimarad');
assert.ok(!R('8').ok, 'kártyás visszatérítés kimarad');
assert.ok(!R('9').ok && /főkönyvi/.test(R('9').reason), 'főkönyvi szám nélküli bankszámla kimarad');
assert.ok(!R('9r'), 'zárolt bankszámla (Raiffeisen) tétele sehol nem jelenik meg');
assert.ok(!R('11').ok && /E\.V\./.test(R('11').reason), 'az Egri Ervin E.V. számlája nem kerül a Kft. feladásába');
assert.ok(R('12').ok && R('12').rate === 385.12 && R('12').huf === Math.round(1840 * 385.12) && /mnb/.test(R('12').rateSrc), 'devizaszámlán az MNB-árfolyam');

const F = A.kulcsFiles_(rows, cfg);
const csv = F.csv.trim().split('\r\n'), f1 = F.f001.trim().split('\r\n'), f2 = F.f002.trim().split('\r\n');
assert.equal(csv.length, rows.filter(r => r.ok).length, 'egy fejlécsor jóváírásonként');
csv.forEach(l => assert.equal(l.split(';').length, 33, 'CSV: 33 mező (Bank)'));
f1.forEach(l => assert.equal(l.split(';').length, 22, '001: 22 mező'));
f2.forEach(l => assert.equal(l.split(';').length, 21, '002: 21 mező'));
const c1 = csv[0].split(';');
assert.equal(c1[0], '6', 'típus: 6 (Bank)'); assert.equal(c1[2], '38441', 'főszámla = a bank főkönyvi száma'); assert.equal(c1[6], 'átutalás', 'fizetési mód betűre');
assert.equal(c1[8], '2026.11.10', 'könyvelés dátuma ÉÉÉÉ.HH.NN'); assert.equal(c1[12], 'HUF'); assert.equal(c1[13], '1'); assert.equal(c1[16], 'K');
assert.equal(c1[19], '190500'); assert.equal(c1[20], '190500');
const eur = csv.find(l => l.split(';')[12] === 'EUR' && l.split(';')[2] === '38431').split(';');
assert.equal(eur[11], '1840', 'devizaösszeg'); assert.equal(eur[13], String(Math.round(712345 / 1840 * 10000) / 10000).replace('.', ','), 'árfolyam tizedesvesszővel'); assert.equal(eur[20], '712345', 'bruttó forintban');
const l1 = f1[0].split(';');
assert.equal(l1[1], '311', 'ellenszámla: vevők'); assert.equal(l1[4], c1[3], 'fejid = szamlaid'); assert.equal(l1[9], 'LUMOS-2026-65', 'Kipontozandó számla száma'); assert.equal(l1[10], '', 'tétel megjegyzése üres (a Kulcs tölti)');
f1.forEach(l => assert.ok(csv.some(c => c.split(';')[3] === l.split(';')[4]), 'minden tétel egy fejléchez tartozik'));
csv.forEach(c => assert.ok(f2.some(x => x.split(';')[0] === c.split(';')[25]), 'minden fejléc ügyfélkódja szerepel a 002-ben'));
const g = f2.find(x => x.split(';')[1] === '10379427-2-41').split(';');
assert.equal(g[8], 'HU'); assert.equal(g[10], '1092'); assert.equal(g[11], 'Budapest'); assert.equal(g[19], '1', 'belföldi áfaalany');
const m = f2.find(x => x.split(';')[7] === 'ESB12345678').split(';');
assert.equal(m[1], '', 'külföldi: adószám üres'); assert.equal(m[8], 'ES'); assert.equal(m[19], '0', 'nem belföldi áfaalany');
assert.ok(!/[\n";]/.test(F.csv.replace(/\r\n/g, '').split(';').join('')), 'nincs elválasztó vagy sortörés a mezőkben');

/* MNB-válasz: a kért nap előtti utolsó jegyzés */
const soap = '<GetExchangeRatesResult>&lt;MNBExchangeRates&gt;&lt;Day date="2026-11-06"&gt;&lt;Rate unit="1" curr="EUR"&gt;384,50&lt;/Rate&gt;&lt;/Day&gt;&lt;Day date="2026-11-07"&gt;&lt;Rate unit="1" curr="EUR"&gt;385,12&lt;/Rate&gt;&lt;/Day&gt;&lt;/MNBExchangeRates&gt;</GetExchangeRatesResult>';
assert.deepEqual(JSON.parse(JSON.stringify(A.kulcsMnbParse_(soap, 'EUR', '2026-11-08'))), { rate: 385.12, date: '2026-11-07' }, 'hétvégén az előző jegyzés');
assert.deepEqual(JSON.parse(JSON.stringify(A.kulcsMnbParse_(soap, 'EUR', '2026-11-06'))), { rate: 384.5, date: '2026-11-06' });
console.log('kulcs-bank: rendben');
