'use strict';
/* Ismétlésbiztos írás (2026-12-12, Ervin: „mindenre készüljön fel az app, legyen hülyebiztos”):
   1) ugyanaz a kérésazonosító (rid) legfeljebb egyszer fut le: a másodpéldány az első eredményét kapja, párhuzamosan „RID_RUN”;
   2) a hiba is rögzül: ugyanazzal az azonosítóval nem fut le újra (pl. egy levél már kimehetett), új azonosítóval igen;
   3) GET-tel érkező írás nem fut le (a régi, nyitva hagyott lapok így POST-tal küldik újra); olvasás GET-tel is megy;
   4) a felület minden íráshoz azonosítót küld, a READ_RE-ben nincs írás, és azonosítóval hálózati hiba után is újrapróbál;
   5) a gyors út az azonosítót az adatokkal egy tranzakcióban írja, ütközésnél semmit nem ír (az Apps Script válaszol). */
const vm = require('vm'), fs = require('fs'), path = require('path'), assert = require('assert');
const ROOT = path.join(__dirname, '..'), SRC = path.join(ROOT, 'apps-script', 'src');
const ctx = { console: { log() {}, warn() {}, error() {} }, Intl, Date, JSON, Math };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, 'gas', 'mock.js'), 'utf8'), ctx);
ctx.ContentService = { MimeType: { JSON: 'json' }, createTextOutput: t => ({ t, getContent() { return t; }, setMimeType() { return this; } }) };
ctx.XmlService = { parse() { throw new Error('nincs XML'); } };
ctx.Utilities.newBlob = (d, t, n) => ({ d, t, n });
let issued = 0, attempts = 0, reject = false, during = null;
ctx.UrlFetchApp = { fetchAll: () => [], fetch: (url) => {
  if (!/szamlazz/.test(String(url))) return { getResponseCode: () => 200, getContentText: () => '{}', getAllHeaders: () => ({}), getHeaders: () => ({}) };
  attempts++; if (during) { const f = during; during = null; f(); }
  if (reject) return { getResponseCode: () => 200, getContentText: () => '', getAllHeaders: () => ({ szlahu_error_code: '57', szlahu_error: 'hiba' }) };
  issued++; return { getResponseCode: () => 200, getContentText: () => '', getAllHeaders: () => ({ szlahu_szamlaszam: 'E-RID-' + issued, szlahu_bruttovegosszeg: '127000', szlahu_nettovegosszeg: '100000' }) };
} };
const code = fs.readdirSync(SRC).filter(f => f.endsWith('.gs')).sort().map(f => fs.readFileSync(path.join(SRC, f), 'utf8')).join('\n');
vm.runInContext(code + '\n;szamlazzKey_ = () => "teszt-kulcs"; mailOn_ = () => false; finData_ = () => ({});\nthis.__api={setup,api_,doGet,createSession_,loadUsers_,putRow_,sheetFor_,readAll_};', ctx);
const A = ctx.__api; A.setup();
A.putRow_('projects', A.sheetFor_('projects'), { id: 'p1', name: 'Lapszemle' }, 0);
const admin = A.loadUsers_().find(u => u.role === 'admin'), tok = A.createSession_(admin, 'teszt').token;
const inv = (n) => ({ projectId: 'p1', kind: 'szamla', buyer: { name: 'Yhome Kft', zip: '1111', city: 'Budapest', address: 'Fő utca 1' }, items: [{ name: 'Tétel ' + n, qty: 1, price: 100000, vat: '27' }] });
const rpc = (name, arg, rid) => JSON.parse(A.api_(JSON.stringify({ fn: 'rpc', args: [tok, name, arg, rid] })).getContent());

/* 1) ugyanaz az azonosító: egyszer fut le, a másodpéldány az első eredményét kapja */
const r1 = rpc('szInvoice', inv(1), 'r-test-000001');
assert.ok(r1.ok, 'első kérés: ' + r1.error); assert.equal(issued, 1);
const r1b = rpc('szInvoice', inv(1), 'r-test-000001');
assert.ok(r1b.ok); assert.equal(issued, 1, 'ugyanaz az azonosító nem futhat le kétszer');
assert.equal(JSON.stringify(r1b.data), JSON.stringify(r1.data), 'a másodpéldány az első eredményét kapja');
/* párhuzamos másodpéldány: „RID_RUN” (a felület megvárja) */
let par = null; during = () => { par = rpc('szInvoice', inv(2), 'r-test-000002'); };
const r2 = rpc('szInvoice', inv(2), 'r-test-000002');
assert.ok(r2.ok); assert.equal(issued, 2); assert.ok(par && !par.ok && /^RID_RUN/.test(par.error), 'párhuzamos másodpéldány: ' + JSON.stringify(par));

/* 2) a hiba rögzül: ugyanazzal az azonosítóval nem próbálkozik újra a számlázz.hu-nál */
reject = true; const e1 = rpc('szInvoice', inv(3), 'r-test-000003'); reject = false;
assert.ok(!e1.ok && /számlázz\.hu hiba/.test(e1.error)); const at0 = attempts;
const e2 = rpc('szInvoice', inv(3), 'r-test-000003');
assert.ok(!e2.ok && e2.error === e1.error, 'ugyanaz a hiba'); assert.equal(attempts, at0, 'nem fut le újra');
const e3 = rpc('szInvoice', inv(3), 'r-test-000004'); assert.ok(e3.ok, 'új azonosítóval igen: ' + e3.error);
/* belépés nélkül nem foglal azonosítót: belépés után ugyanazzal lefuthat */
const bad = JSON.parse(A.api_(JSON.stringify({ fn: 'rpc', args: ['0'.repeat(64), 'szInvoice', inv(5), 'r-test-000005'] })).getContent());
assert.ok(!bad.ok && /AUTH_REQUIRED/.test(bad.error)); const n5 = issued;
assert.ok(rpc('szInvoice', inv(5), 'r-test-000005').ok); assert.equal(issued, n5 + 1);
/* azonosító nélkül (régi felület) változatlanul fut */
assert.ok(rpc('szInvoice', inv(6)).ok);

/* 3) GET-tel érkező írás nem fut le; olvasás igen */
const n6 = issued;
const g = JSON.parse(A.doGet({ parameter: { p: JSON.stringify({ fn: 'rpc', args: [tok, 'szInvoice', inv(7)] }) } }).getContent());
assert.ok(g.ok && !('data' in g), 'GET-írás: adat nélküli válasz (a felület POST-tal küldi újra)'); assert.equal(issued, n6, 'GET-tel nem állít ki számlát');
const g2 = JSON.parse(A.doGet({ parameter: { p: JSON.stringify({ fn: 'rpc', args: [tok, 'whoAmI', null] }) } }).getContent());
assert.ok(g2.ok && g2.data && g2.data.role === 'admin', 'olvasás GET-tel is megy');
['rawNotify', 'projSalesComm', 'hubspotContactLink', 'vidUpDone', 'vidUpDel', 'pnUpDone', 'recUpDone', 'szInvoice', 'videoClient', 'saveProject'].forEach(n => {
  const x = JSON.parse(A.doGet({ parameter: { p: JSON.stringify({ fn: 'rpc', args: [tok, n, {}] }) } }).getContent());
  assert.ok(x.ok && !('data' in x), n + ': GET-tel nem futhat le'); });

/* 4) felület */
const core = fs.readFileSync(path.join(ROOT, 'core.js'), 'utf8');
const READ_RE = eval(/const READ_RE=(\/.*?\/);/.exec(core)[1]);
['rawNotify', 'projSalesComm', 'hubspotContactLink', 'vidUpDone', 'vidUpDel', 'pnUpDone', 'recUpDone', 'szInvoice', 'szStorno', 'videoClient', 'saveProject', 'tigSend', 'contractSend', 'reviewSend'].forEach(n => assert.ok(!READ_RE.test(n), 'READ_RE-ben írás: ' + n));
/* a háttér GET-listája ugyanazokat engedi, mint a felület READ_RE-je (ami csak a háttérben olvasás, az POST-ra terelődik – az nem hiba) */
const ops = [...new Set([...fs.readFileSync(path.join(SRC, '80_szerzodes_kuldes_api.gs'), 'utf8').matchAll(/case '([A-Za-z]+)'/g)].map(m => m[1]))];
const GET_RE = eval(/const GET_READ_RE_ = (\/.*?\/);/.exec(fs.readFileSync(path.join(SRC, '00_alap.gs'), 'utf8'))[1]);
ops.forEach(n => assert.equal(GET_RE.test(n), READ_RE.test(n), 'GET-lista ≠ READ_RE: ' + n));
assert.ok(/const rid=READ_RE\.test\(name\)\?'':newRid\(\)/.test(core), 'call(): minden íráshoz azonosító');
assert.ok(/gs\('rpc',TOKEN,name,arg===undefined\?null:arg,rid\)/.test(core), 'call(): az azonosító a kéréssel megy');
assert.ok(/gs\('rpc',TOKEN,x\.n,x\.a,x\.rid\|\|newRid\(\)\)/.test(core), 'oldalfrissítés utáni újraküldés ugyanazzal az azonosítóval');
assert.ok(/\(GS_TRANSIENT\.test\(m\)&&\(fn!=='rpc'\|\|READ_RE\.test\(nm\)\|\|!!rid/.test(core) && /\/\^RID_RUN\/\.test\(m\)/.test(core), 'azonosítós írás hálózati hiba / „még fut” után újrapróbál');

/* 5) gyors út: egy tranzakcióban, ütközésnél nem ír */
const rt = fs.readFileSync(path.join(ROOT, 'api', '_gasrt.js'), 'utf8');
assert.ok(/INSERT INTO lpm_rid \\\(rid, name, ex, st, res\\\)/.test(rt), 'gyors út: a kérésazonosító írása engedélyezett');
assert.ok(/if \(\/lpm_rid\/i\.test\(String\(e && e\.message\)\)\) return \{ fallback:/.test(rt), 'gyors út: ütközésnél az Apps Scripthez fordul');
console.log('rid: rendben');
