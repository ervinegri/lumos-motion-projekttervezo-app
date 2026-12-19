'use strict';
/* Névelő (a/az) a kiejtés szerint, „a(z)” sehol; munkanap-számolás (magyar munkaszüneti napok); a jóváhagyási emlékeztető szövege (Ervin, 2026-12-12) */
const vm = require('vm'), fs = require('fs'), path = require('path'), assert = require('assert');
const ROOT = path.join(__dirname, '..'), SRC = path.join(ROOT, 'apps-script', 'src');
const ctx = { console: { log() {}, warn() {}, error() {} }, Intl, Date, JSON, Math }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, 'gas', 'mock.js'), 'utf8'), ctx);
const code = fs.readdirSync(SRC).filter(f => f.endsWith('.gs')).sort().map(f => fs.readFileSync(path.join(SRC, f), 'utf8')).join('\n');
vm.runInContext(code + '\nthis.__a={huArt_,fixArt_,addWorkdays_,isWorkday_,clientRemindTexts_,clRemCfg_,clRemStage_};', ctx); const A = ctx.__a;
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
assert.ok(T.includes('A leadástól számított 5 munkanapon belül van lehetőség javítást kérni. Ha 2026. december 14-ig (hétfő) nem érkezik visszajelzés, a rendszer a videót automatikusan elfogadottnak tekinti és a projektet lezárja. Ezt követően módosítást csak felár ellenében tudunk vállalni. A lezárást követő 15 nap elteltével a nyersanyagot véglegesen töröljük.'), T);
/* 1. (finomabb) emlékeztető (Ervin, 2026-12-19) */
const T1 = A.clientRemindTexts_(false, 'Márton', false, false, 'Lapszemle 2026', 'Aftermovie', '2026-12-07 10:00:00', '2026-12-14', 1, 5).lines.join('\n');
assert.ok(T1.includes('Szeretnénk emlékeztetni, hogy az „Aftermovie” videó elkészült és várja a visszajelzésedet. Ha bármit módosítanál rajta, 2026. december 14-ig (hétfő) jelezd nekünk. Ha minden rendben van, egy kattintással jóvá is hagyhatod.'), T1);
const T1m = A.clientRemindTexts_(false, 'Márton', true, false, 'Lapszemle 2026', 'Aftermovie', '2026-12-07 10:00:00', '2026-12-14', 1, 5).lines.join('\n');
assert.ok(T1m.includes('hogy a videók elkészültek és várják a visszajelzésedet. Ha bármit módosítanál rajtuk,'), T1m);
const T3 = A.clientRemindTexts_(false, 'Márton', false, false, 'Lapszemle 2026', 'Aftermovie', '2026-12-07 10:00:00', '2026-12-17', 2, 8).lines.join('\n');
assert.ok(T3.includes('A leadástól számított 8 munkanapon belül'), T3);
/* beállítás és ütemezés */
let C = A.clRemCfg_(undefined); assert.deepStrictEqual([C.off, C.dl, C.r1, C.r2], [false, 5, 3, 4]);
C = A.clRemCfg_({ dl: 8 }); assert.deepStrictEqual([C.dl, C.r1, C.r2], [8, 3, 7]);
C = A.clRemCfg_({ off: true, dl: 5, r1: 0, r2: 4 }); assert.deepStrictEqual([C.off, C.r1, C.r2], [true, 0, 4]);
C = A.clRemCfg_(undefined);
assert.equal(A.clRemStage_(C, '2026-12-07', '2026-12-09', 0, false), 0, 'a 3. munkanap előtt nincs');
assert.equal(A.clRemStage_(C, '2026-12-07', '2026-12-10', 0, false), 1, '3. munkanap: 1. emlékeztető');
assert.equal(A.clRemStage_(C, '2026-12-07', '2026-12-10', 1, false), 0);
assert.equal(A.clRemStage_(C, '2026-12-07', '2026-12-11', 1, false), 2, 'a határidő előtti munkanap: 2. emlékeztető');
assert.equal(A.clRemStage_(C, '2026-12-07', '2026-12-11', 0, false), 2, 'elmaradt 1. helyett a 2.');
assert.equal(A.clRemStage_(C, '2026-12-07', '2026-12-11', 2, false), 0);
assert.equal(A.clRemStage_(C, '2026-12-07', '2026-12-08', 0, true), 1, 'kézi: először az 1.');
assert.equal(A.clRemStage_(C, '2026-12-07', '2026-12-08', 1, true), 2, 'kézi: utána a 2.');
assert.ok(!/\(z\)/.test(T));
const E = A.clientRemindTexts_(true, 'Márton', false, false, 'Lapszemle 2026', 'Aftermovie', '2026-12-07 10:00:00', '2026-12-14').lines.join('\n');
assert.ok(E.includes('by Monday, 14 December 2026'), E);
assert.ok(E.includes('accepted and close the project. After that, changes can only be made for an additional fee. The raw footage will be permanently deleted 15 days after the project is closed.'), E);
console.log('névelő, munkanap: rendben');
