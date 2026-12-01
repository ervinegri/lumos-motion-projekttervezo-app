'use strict';
/* Foglalt napok („lakat”): a hozzáadott / törölt napok egy hívásban – a bejegyzések szétválnak / összeolvadnak, a törlés tényleg töröl,
   a helyszíni beosztás napja nem jelölhető (szakembernél). */
const vm = require('vm'), fs = require('fs'), path = require('path'), assert = require('assert');
const SRC = path.join(__dirname, '..', 'apps-script', 'src');
const ctx = { console: { log() {}, warn() {}, error() {} }, Intl, Date, JSON, Math };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, 'gas', 'mock.js'), 'utf8'), ctx);
ctx.ContentService = { MimeType: { JSON: 'json' }, createTextOutput: t => ({ t, setMimeType() { return this; } }) };
ctx.UrlFetchApp = { fetch: () => ({ getResponseCode: () => 200, getContentText: () => '{}' }), fetchAll: () => [] };
const code = fs.readdirSync(SRC).filter(f => f.endsWith('.gs')).sort().map(f => fs.readFileSync(path.join(SRC, f), 'utf8')).join('\n');
vm.runInContext(code + '\n;this.__api={setup,readAll_,sheetFor_,putRow_,timeoffDays_,timeoffSave_};cal_=()=>({createAllDayEvent:()=>({getId:()=>"ev"+Math.random(),setTransparency(){}})});calEvent_=()=>({deleteEvent(){}});today_=()=>"2026-12-01";gmailSend_=()=>{};logEvent_=()=>{};', ctx);
const A = ctx.__api; A.setup();
A.putRow_('crew', A.sheetFor_('crew'), { id: 'c1', name: 'Teszt Vágó', roles: '["Vágó"]' });
const u = { role: 'crew', crewId: 'c1', name: 'Teszt' };
const days = () => { const L = []; A.readAll_('timeoff').filter(o => o.crewId === 'c1').forEach(o => { let d = new Date(o.from + 'T12:00:00Z'); const e = new Date((o.to || o.from) + 'T12:00:00Z'); while (d <= e) { L.push(d.toISOString().slice(0, 10)); d.setUTCDate(d.getUTCDate() + 1); } }); return L.sort(); };
A.timeoffDays_(u, { add: ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-13'] });
assert.deepStrictEqual(days(), ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-13'], 'hozzáadás');
assert.strictEqual(A.readAll_('timeoff').length, 2, 'összefüggő napok egy bejegyzés');
A.timeoffDays_(u, { del: ['2026-12-09'] });
assert.deepStrictEqual(days(), ['2026-12-07', '2026-12-08', '2026-12-10', '2026-12-11', '2026-12-13'], 'középső nap törlése (szétválik)');
A.timeoffDays_(u, { del: ['2026-12-07', '2026-12-08', '2026-12-13'], add: ['2026-12-20'] });
assert.deepStrictEqual(days(), ['2026-12-10', '2026-12-11', '2026-12-20'], 'egész bejegyzések törlése + új nap');
A.timeoffDays_(u, { add: ['2026-11-20'] });
assert.ok(!days().includes('2026-11-20'), 'múltbeli nap nem kerül be');
/* elavulás (2026-12-01): a böngésző méri a kort (age) – a sorban állás miatt pár perces késés nem dobja el a napokat; csak a régóta alvó lap */
assert.ok(!A.timeoffDays_(u, { add: ['2026-12-24'], age: 5 * 60e3 }).stale, '5 perces kor: mentés');
assert.ok(days().includes('2026-12-24'), '5 perces kor: a nap bekerült');
assert.ok(!A.timeoffDays_(u, { add: ['2026-12-25'], at: Date.now() - 3 * 60e3 }).stale, 'régi kliens (at) 3 perc: mentés');
assert.ok(days().includes('2026-12-25'));
assert.ok(A.timeoffDays_(u, { add: ['2026-12-26'], age: 20 * 60e3 }).stale, '20 perce alvó lap: elutasítva');
assert.ok(!days().includes('2026-12-26'));
/* ismételt kérés (oldalfrissítés utáni újraküldés) nem hoz létre duplikátumot */
const n0 = A.readAll_('timeoff').length; A.timeoffDays_(u, { add: ['2026-12-24', '2026-12-25'] });
assert.strictEqual(A.readAll_('timeoff').length, n0, 'ismétlésbiztos');
console.log('✓ timeoff-days: hozzáadás, törlés, szétválás rendben');
