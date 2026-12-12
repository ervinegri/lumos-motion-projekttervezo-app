'use strict';
/* Névelő (a/az) a kiejtés szerint, „a(z)” sehol; munkanap-számolás (magyar munkaszüneti napok); a jóváhagyási emlékeztető szövege (Ervin, 2026-12-12) */
const vm = require('vm'), fs = require('fs'), path = require('path'), assert = require('assert');
const ROOT = path.join(__dirname, '..'), SRC = path.join(ROOT, 'apps-script', 'src');
const ctx = { console: { log() {}, warn() {}, error() {} }, Intl, Date, JSON, Math }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, 'gas', 'mock.js'), 'utf8'), ctx);
const code = fs.readdirSync(SRC).filter(f => f.endsWith('.gs')).sort().map(f => fs.readFileSync(path.join(SRC, f), 'utf8')).join('\n');
vm.runInContext(code + '\nthis.__a={huArt_,fixArt_,addWorkdays_,isWorkday_,clientRemindTexts_};', ctx); const A = ctx.__a;
const core = fs.readFileSync(path.join(ROOT, 'core.js'), 'utf8'); const F = {}; new Function('F', core.slice(core.indexOf('const huArt='), core.indexOf('/* kérésazonosító')) + ';F.huArt=huArt;F.fixArt=fixArt;')(F);
const cases = { 'Aftermovie': 'az', 'Lapszemle 2026': 'a', '„Óbuda”': 'az', '5 perces': 'az', '1 nap': 'az', '11 kép': 'a', '100 éves': 'a', '1000 fő': 'az', '2026': 'a', 'MTV': 'az', 'HVG': 'a', 'Ünnep': 'az', 'E-LUMOS-2026-28': 'az' };
Object.keys(cases).forEach(w => { assert.equal(A.huArt_(w), cases[w], 'háttér: ' + w); assert.equal(F.huArt(w), cases[w], 'felület: ' + w); });
const t = 'Elkészült a(z) „Aftermovie” videó a(z) Lapszemle 2026 projekthez. A(z) <b>Egri</b> projekten; a(z) [számlaszám]';
const want = 'Elkészült az „Aftermovie” videó a Lapszemle 2026 projekthez. Az <b>Egri</b> projekten; a(z) [számlaszám]';
assert.equal(A.fixArt_(t), want); assert.equal(F.fixArt(t), want);
/* munkanapok: hétvége, december 24–26 (2026-tól), húsvét, áthelyezett pihenőnap */
assert.equal(A.addWorkdays_('2026-12-07', 3), '2026-12-10'); assert.equal(A.addWorkdays_('2026-12-07', 5), '2026-12-14');
assert.equal(A.addWorkdays_('2026-12-18', 5), '2026-12-29', 'december 24–26 nem munkanap');
assert.equal(A.isWorkday_('2027-03-26'), false, 'nagypéntek 2027'); assert.equal(A.isWorkday_('2027-03-29'), false, 'húsvéthétfő 2027'); assert.equal(A.isWorkday_('2026-08-21'), false, 'áthelyezett pihenőnap');
/* az emlékeztető szövege */
const T = A.clientRemindTexts_(false, 'Márton', false, false, 'Lapszemle 2026', 'Aftermovie', '2026-12-07 10:00:00', '2026-12-14').lines.join('\n');
assert.ok(T.includes('December 7-én elkészítettük neked az „Aftermovie” videót a Lapszemle 2026 projekthez.'), T);
assert.ok(T.includes('Ha 2026. december 14-ig (hétfő) nem érkezik visszajelzés, a videót a rendszer automatikusan elfogadottnak tekinti.'), T);
assert.ok(!/\(z\)/.test(T));
const E = A.clientRemindTexts_(true, 'Márton', false, false, 'Lapszemle 2026', 'Aftermovie', '2026-12-07 10:00:00', '2026-12-14').lines.join('\n');
assert.ok(E.includes('by Monday, 14 December 2026'), E);
console.log('névelő, munkanap: rendben');
