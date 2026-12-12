'use strict';
/* Ismétlésvédelem a számlázásnál (2026-12-12: egy kattintásra két számla – E-LUMOS-2026-27/28 – készült, mert ugyanaz a kérés kétszer érkezett):
   1) ugyanaz a kérés (ugyanaz a _rid) párhuzamosan / ismételten: csak EGY számla készül, a másodpéldány az első eredményét kapja;
   2) új kérés ugyanazzal a tartalommal 15 percen belül: nem készül számla, csak kifejezett megerősítéssel (force);
   3) ha a számlázz.hu elutasította (nem jött létre számla), ugyanaz a kérés újrapróbálható;
   4) a sztornó ugyanígy csak egyszer fut le;
   5) a felület írást soha nem küld GET-tel (a GET-et a böngésző / Google magától megismételheti). */
const vm = require('vm'), fs = require('fs'), path = require('path'), assert = require('assert');
const SRC = path.join(__dirname, '..', 'apps-script', 'src');
const ctx = { console: { log() {}, warn() {}, error() {} }, Intl, Date, JSON, Math };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, 'gas', 'mock.js'), 'utf8'), ctx);
ctx.ContentService = { MimeType: { JSON: 'json' }, createTextOutput: t => ({ t, setMimeType() { return this; } }) };
ctx.XmlService = { parse() { throw new Error('nincs XML'); } };
ctx.Utilities.newBlob = (d, t, n) => ({ d, t, n });   // a sorszámot a fejlécből veszi
let issued = 0, reject = false, during = null;
ctx.UrlFetchApp = { fetchAll: () => [], fetch: (url) => {
  if (!/szamlazz/.test(String(url))) return { getResponseCode: () => 200, getContentText: () => '{}', getAllHeaders: () => ({}) };
  if (during) { const f = during; during = null; f(); }   // „közben” megérkezik a másodpéldány
  if (reject) return { getResponseCode: () => 200, getContentText: () => '', getAllHeaders: () => ({ szlahu_error_code: '57', szlahu_error: 'hiba' }) };
  issued++; const no = 'E-TEST-' + issued;
  return { getResponseCode: () => 200, getContentText: () => '', getAllHeaders: () => ({ szlahu_szamlaszam: no, szlahu_bruttovegosszeg: '127000', szlahu_nettovegosszeg: '100000' }) };
} };
const code = fs.readdirSync(SRC).filter(f => f.endsWith('.gs')).sort().map(f => fs.readFileSync(path.join(SRC, f), 'utf8')).join('\n');
vm.runInContext(code + '\n;szamlazzKey_ = () => "teszt-kulcs"; mailOn_ = () => false; finData_ = () => ({});\nthis.__api={setup,szInvoice_,szStorno_,readAll_,putRow_,sheetFor_};', ctx);
const A = ctx.__api; A.setup();
A.putRow_('projects', A.sheetFor_('projects'), { id: 'p1', name: 'Lapszemle' }, 0);
const u = { name: 'Teszt', email: 'teszt@lumosmotion.com' };
const req = rid => ({ projectId: 'p1', kind: 'szamla', _rid: rid, buyer: { name: 'Yhome Kft', zip: '1111', city: 'Budapest', address: 'Fő utca 1' }, items: [{ name: 'Lapszemle', qty: 1, price: 100000, vat: '27' }] });

/* 1) párhuzamos másodpéldány (ugyanaz a _rid): elutasítva, csak egy számla */
let second = null;
during = () => { try { A.szInvoice_(u, req('r1')); second = 'lefutott'; } catch (e) { second = e.message; } };
const r1 = A.szInvoice_(u, req('r1'));
assert.equal(issued, 1, 'párhuzamos ismétlésnél csak egy számla készülhet');
assert.ok(/épp most készül/.test(second), 'a párhuzamos másodpéldány nem futhat le: ' + second);
assert.equal(r1.invoice.no, 'E-TEST-1');
/* utólagos másodpéldány: az első eredményét kapja, új számla nélkül */
const r1b = A.szInvoice_(u, req('r1'));
assert.equal(issued, 1, 'ugyanaz a kérés másodszor sem állít ki új számlát');
assert.equal(r1b.dup, true); assert.equal(r1b.invoice.no, 'E-TEST-1');
assert.equal(A.readAll_('finInvoice').length, 1, 'egy számlasor');

/* 2) új kérés, ugyanaz a tartalom: megerősítés nélkül nem; force-szal igen */
assert.throws(() => A.szInvoice_(u, req('r2')), /^Error: DUP_RECENT\|E-TEST-1\|/, 'ugyanaz a számla 15 percen belül: kérdezzen rá');
assert.equal(issued, 1);
const r3 = A.szInvoice_(u, Object.assign(req('r3'), { force: true }));
assert.equal(issued, 2, 'kifejezett megerősítéssel kiállítható'); assert.equal(r3.invoice.no, 'E-TEST-2');

/* 3) elutasított kérés: ugyanazzal a _rid-del újrapróbálható */
const other = rid => Object.assign(req(rid), { items: [{ name: 'Más munka', qty: 2, price: 5000, vat: '27' }] });
reject = true; assert.throws(() => A.szInvoice_(u, other('r4')), /számlázz\.hu hiba/); reject = false;
A.szInvoice_(u, other('r4'));
assert.equal(issued, 3, 'elutasítás után az újrapróbálás kiállítja');

/* 4) sztornó: ugyanaz a kérés kétszer → egyszer */
const inv = A.readAll_('finInvoice').find(x => x.no === 'E-TEST-1');
const n0 = issued; A.szStorno_(u, { id: inv.id, _rid: 's1' }); const s2 = A.szStorno_(u, { id: inv.id, _rid: 's1' });
assert.equal(issued, n0 + 1, 'a sztornó csak egyszer készül'); assert.equal(s2.dup, true);

/* 5) a felület: írás csak POST-tal */
const core = fs.readFileSync(path.join(__dirname, '..', 'core.js'), 'utf8');
assert.ok(/const isRead=fn==='rpc'&&READ_RE\.test/.test(core) && /const modes=isRead&&body\.length<6000\?\['get','post'\]:\['post'\]/.test(core), 'core.js: írás nem mehet GET-tel');
['jovahagyas.js', 'ajanlat.js'].forEach(f => assert.ok(!/\?p='\+encodeURIComponent/.test(fs.readFileSync(path.join(__dirname, '..', f), 'utf8')), f + ': GET-tel küld kérést'));
console.log('sz-once: rendben');
