/* Amazon Business bejövő számlák (57_amazon.gs): egy kitalált Amazon-szerverrel végigjátsszuk a folyamatot –
   beállítás (formai ellenőrzés), jóváhagyás (state, ki fejezheti be), rendelések a Reconciliation API-ból, számla-jelentés kérése,
   függő / visszavont jelentés, PDF (közvetlen és ZIP-ben), sor a bejövő számlák közé (forintra váltva, ÁFA-szabály), ismétlés nélkül,
   és hogy a titkok (secret, frissítő token) sosem kerülnek a böngészőnek szóló válaszba. */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert'), crypto = require('crypto');
const src = fs.readFileSync(path.join(__dirname, '..', 'apps-script', 'src', '57_amazon.gs'), 'utf8');

const props = {}, cache = {}, rows = [], files = [], mails = [], calls = [];
let triggers = [], reports = {}, nextRep = 1, ORDERS = [];
const blob = (buf, type) => ({ _b: Buffer.from(buf), getBytes() { return [...this._b].map(x => (x << 24) >> 24); }, setContentType(t) { this.type = t; return this; }, getDataAsString() { return this._b.toString('utf8'); }, getName: () => 'x' });
const PDF = n => blob('%PDF-1.4 számla ' + n);
function resp(code, obj) { const t = typeof obj === 'string' ? obj : JSON.stringify(obj); return { getResponseCode: () => code, getContentText: () => t, getBlob: () => (obj && obj._b ? obj : blob(t)) }; }
function amazon(url, o) {
  calls.push(url);
  if (url === 'https://api.amazon.com/auth/o2/token') {
    const p = o.payload; assert.equal(p.client_secret, 'amzn1.oa2-cs.v1.SECRETSECRET');
    if (p.grant_type === 'authorization_code') return p.code === 'GOODCODE' && p.redirect_uri === 'https://projekttervezo.lumosmotion.hu/' ? resp(200, { access_token: 'AT1', refresh_token: 'Atzr|REFRESHTOKEN_1234567890', expires_in: 3600 }) : resp(400, { error: 'invalid_grant', error_description: 'bad code' });
    if (p.grant_type === 'refresh_token') return /^Atzr\|/.test(p.refresh_token) ? resp(200, { access_token: 'AT2', expires_in: 3600 }) : resp(400, { error: 'invalid_grant' });
  }
  if (url.startsWith('https://files.example/')) return resp(200, FILES[url]);
  assert.ok(url.startsWith('https://eu.business-api.amazon.com/'), 'csak Amazon-hívás: ' + url);
  assert.ok(/^AT\d$/.test(o.headers['x-amz-access-token']), 'hozzáférési token a fejlécben');
  assert.ok(!/AT\d|Atzr/.test(url), 'token nem kerülhet URL-be');
  const u = new URL(url);
  if (u.pathname === '/reconciliation/2021-01-08/transactions') return resp(200, { transactions: ORDERS.filter(t => t.transactionDate >= u.searchParams.get('feedStartDate') && t.transactionDate <= u.searchParams.get('feedEndDate')) });
  if (u.pathname === '/reports/2021-09-30/reports' && o.method === 'post') {
    const b = JSON.parse(o.payload); assert.equal(b.reportType, 'GET_AB_INVOICE_PDF');
    if (b.marketplaceIds) return resp(400, { errors: [{ code: 'InvalidInput', message: 'marketplaceIds not supported' }] });   // az első alakot elutasítja → a második kell
    const id = 'R' + nextRep++; reports[id] = { orderId: b.reportOptions.orderId, polls: 0 }; return resp(202, { reportId: id });
  }
  let m = /^\/reports\/2021-09-30\/reports\/(\w+)$/.exec(u.pathname);
  if (m) { const r = reports[m[1]]; r.polls++; const st = STATUS[r.orderId] ? STATUS[r.orderId](r) : 'DONE'; return resp(200, { reportId: m[1], processingStatus: st, reportDocumentId: st === 'DONE' ? 'D-' + r.orderId : undefined }); }
  m = /^\/reports\/2021-09-30\/documents\/D-([\w-]+)$/.exec(u.pathname);
  if (m) return resp(200, { reportDocumentId: 'D-' + m[1], url: 'https://files.example/' + m[1] });
  return resp(404, { errors: [{ message: 'ismeretlen: ' + u.pathname }] });
}
const FILES = {}, STATUS = {};
const zip = list => { const b = blob('PK..zip'); b._zip = list; return b; };
const ctx = {
  console, JSON, Date, Math, Number, String, Object, Array, RegExp, Error, URL, isFinite, Buffer,
  Logger: { log: () => {} },
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => (k in props ? props[k] : null), setProperty: (k, v) => { assert.ok(String(v).length <= 9000, 'tulajdonság túl nagy: ' + k); props[k] = String(v); }, deleteProperty: k => { delete props[k]; } }) },
  CacheService: { getScriptCache: () => ({ get: k => (k in cache ? cache[k] : null), put: (k, v) => { cache[k] = String(v); }, remove: k => { delete cache[k]; } }) },
  UrlFetchApp: { fetch: (url, o) => amazon(url, o || {}) },
  ScriptApp: { getProjectTriggers: () => triggers, newTrigger: h => ({ timeBased: () => ({ everyHours: () => ({ create: () => { triggers.push({ getHandlerFunction: () => h }); } }) }) }), deleteTrigger: t => { triggers = triggers.filter(x => x !== t); } },
  Utilities: { getUuid: () => crypto.randomUUID(), sleep: () => {}, base64Encode: b => Buffer.from(b.map(x => x & 255)).toString('base64'),
    formatDate: (d, tz, f) => d.toISOString().slice(0, 19) + 'Z', unzip: b => b._zip, ungzip: b => b },
  now_: () => '2026-12-11T10:00:00', today_: () => '2026-12-11',
  str_: (v, max) => String(v == null ? '' : v).trim().slice(0, max),
  withLock_: fn => fn(), logEvent_: () => {}, dbFlush_: () => {}, dataBump_: () => {},
  sheetFor_: () => ({}), findRow_: (sh, id) => (rows.some(r => r.id === id) ? 2 : 0), putRow_: (t, sh, o) => { assert.equal(t, 'szDocs'); rows.push(o); },
  readAll_: t => (t === 'szDocs' ? rows.slice() : []),
  szDocPdf_: (d, b64) => { files.push({ name: d.no, b64 }); return 'https://drive.example/' + files.length; },
  mnbRate_: (cur, d) => (cur === 'EUR' ? { rate: 400, date: d } : null),
  loadUsers_: () => [{ role: 'admin', email: 'ceo@example.com' }], gmailSend_: (to, s, t) => mails.push({ to, s, t }),
  openaiKey_: () => '', oaiFetch_: () => { throw new Error('nem hívható'); }, oaiChatModel_: () => 'gpt-x-mini'
};
vm.createContext(ctx);
vm.runInContext(src + '\n;this.API={amazonOn_,amazonStatus_,amazonSet_,amazonAuthUrl_,amazonAuthDone_,amazonSync_,amazonTick,amzOrdersFrom_,amzDocRow_,amzBigGet_,amzBigPut_,amzPdfsOf_};', ctx);
const A = ctx.API, admin = { id: 'u-admin', name: 'Egri Ervin', role: 'admin' }, other = { id: 'u-2', name: 'Más', role: 'admin' };
const secretFree = o => { const s = JSON.stringify(o); assert.ok(!/SECRETSECRET|REFRESHTOKEN|Atzr/.test(s), 'titok a válaszban: ' + s.slice(0, 200)); };

// kikapcsolva
assert.equal(A.amazonOn_(), false);
assert.throws(() => A.amazonSync_(admin, {}), /nincs összekapcsolva/);

// beállítás: formai ellenőrzés
assert.throws(() => A.amazonSet_(admin, { cid: 'abc', secret: 'amzn1.oa2-cs.v1.SECRETSECRET', appId: 'amzn1.sp.solution.x1234567' }), /Client ID/);
assert.throws(() => A.amazonSet_(admin, { cid: 'amzn1.application-oa2-client.abc123', secret: 'kurta', appId: 'amzn1.sp.solution.x1234567' }), /Client secret/);
let st = A.amazonSet_(admin, { cid: 'amzn1.application-oa2-client.abc123', secret: 'amzn1.oa2-cs.v1.SECRETSECRET', appId: 'amzn1.sp.solution.x1234567', site: 'de' });
assert.equal(st.app, true); assert.equal(st.on, false); secretFree(st);

// jóváhagyás
const au = A.amazonAuthUrl_(admin);
assert.match(au.url, /^https:\/\/www\.amazon\.de\/b2b\/abws\/oauth\?state=amz[0-9a-f]{32}&redirect_uri=https%3A%2F%2Fprojekttervezo\.lumosmotion\.hu%2F&applicationId=amzn1\.sp\.solution\.x1234567$/);
assert.throws(() => A.amazonAuthDone_(other, { state: au.state, code: 'GOODCODE' }), /FORBIDDEN/);
assert.throws(() => A.amazonAuthDone_(admin, { state: 'amz' + '0'.repeat(32), code: 'GOODCODE' }), /lejárt/);
assert.throws(() => A.amazonAuthDone_(admin, { state: au.state, code: 'BADCODE' }), /nem adott hozzáférést/);
st = A.amazonAuthDone_(admin, { state: au.state, code: 'GOODCODE' });
assert.equal(st.on, true); assert.equal(A.amazonOn_(), true); secretFree(st);
assert.equal(triggers.length, 1, 'óránkénti időzítő');
assert.throws(() => A.amazonAuthDone_(admin, { state: au.state, code: 'GOODCODE' }), /lejárt/);   // a state egyszer használható

// a Reconciliation-válasz értelmezése
const T = (oid, date, amt, extra) => Object.assign({ transactionType: 'CHARGE', transactionDate: date + 'T08:00:00Z', transactionLineItems: [{ orderId: oid, orderLineItemId: 'L-' + oid, totalAmount: { amount: amt, currencyCode: 'EUR' }, sellerInfo: { sellerName: 'Amazon EU S.à r.l.' }, productTitle: 'SD-kártya 128 GB' }] }, extra || {});
const o1 = A.amzOrdersFrom_({ transactions: [T('302-1111111-1111111', '2026-12-05', 25), T('302-1111111-1111111', '2026-12-06', 5), T('302-2222222-2222222', '2026-12-07', 100)] });
assert.equal(o1.length, 2); assert.equal(o1[0].orderId, '302-1111111-1111111'); assert.equal(o1[0].total, 30); assert.equal(o1[0].date, '2026-12-05'); assert.equal(o1[0].cur, 'EUR');

// ÁFA-szabály és forintra váltás
const base = { orderId: '302-9', date: '2026-12-01', total: 0, cur: 'EUR', seller: 'Foto Shop GmbH', items: ['Akkumulátor'] };
let r = A.amzDocRow_(base, { invoiceNo: 'DE-1', seller: 'Foto Shop GmbH', currency: 'EUR', net: '100', vat: '19', gross: '119', vatRate: '19', creditNote: 'nem', issueDate: '2026-12-02' }, 0, '', 400);
assert.equal(r.gross, 47600); assert.equal(r.net, 47600, 'német ÁFA itthon nem vonható le: a költség a bruttó'); assert.equal(r.partnerName, 'Amazon · Foto Shop GmbH'); assert.equal(r.kelt, '2026-12-02'); assert.match(r.items, /119,00 EUR bruttó \(MNB 400/);
r = A.amzDocRow_(base, { invoiceNo: 'LU-2', seller: 'Amazon EU S.à r.l.', currency: 'EUR', net: '100', vat: '0', gross: '100', vatRate: '0', creditNote: 'nem' }, 0, '', 400);
assert.equal(r.net, 40000); assert.equal(r.vat, 0); assert.equal(r.partnerName, 'Amazon EU S.à r.l.');
r = A.amzDocRow_(base, { invoiceNo: 'HU-3', currency: 'HUF', net: '10000', vat: '2700', gross: '12700', vatRate: '27', creditNote: 'nem' }, 0, '', null);
assert.equal(r.net, 10000); assert.equal(r.vat, 2700); assert.equal(r.gross, 12700);
r = A.amzDocRow_(base, { invoiceNo: 'CN-4', currency: 'EUR', net: '10', vat: '0', gross: '10', vatRate: '0', creditNote: 'igen' }, 1, '', 400);
assert.equal(r.type, 'J'); assert.equal(r.gross, -4000); assert.equal(r.id, 'be_amz_302-9_1');
r = A.amzDocRow_({ orderId: '302-8', date: '2026-12-03', total: 12.5, cur: 'EUR', seller: '', items: [] }, null, 0, '', 400);   // OpenAI nélkül: a rendelés adataiból
assert.equal(r.no, '302-8'); assert.equal(r.gross, 5000); assert.equal(r.net, 5000);
assert.throws(() => A.amzDocRow_(Object.assign({}, base, { cur: 'XYZ' }), null, 0, ''), /MNB-árfolyam/);

// nagy objektum több tulajdonságban
const big = {}; for (let i = 0; i < 400; i++) big['302-' + i] = { o: { orderId: '302-' + i, items: ['x'.repeat(60)] }, at: '2026-12-11' };
A.amzBigPut_('TESZT', big); assert.ok('TESZT_1' in props); assert.equal(Object.keys(A.amzBigGet_('TESZT')).length, 400);
A.amzBigPut_('TESZT', { a: 1 }); assert.ok(!('TESZT_1' in props)); assert.deepEqual(Object.assign({}, A.amzBigGet_('TESZT')), { a: 1 });

// szinkron: két rendelés – az egyik számlája kész (ZIP-ben két PDF: számla + jóváíró), a másiké még nincs (visszavonva → később)
ORDERS = [T('302-1111111-1111111', '2026-12-05', 30, { transactionId: 'TX1' }), T('302-2222222-2222222', '2026-12-07', 100, { transactionId: 'TX2' })];
FILES['https://files.example/302-1111111-1111111'] = zip([PDF('a'), blob('readme'), PDF('b')]);
STATUS['302-2222222-2222222'] = () => 'CANCELLED';
let res = A.amazonSync_(admin, { wait: true });
assert.equal(res.run.added, 2, JSON.stringify(res.run)); assert.equal(rows.length, 2); assert.equal(files.length, 2);
assert.deepEqual(rows.map(x => x.id), ['be_amz_302-1111111-1111111', 'be_amz_302-1111111-1111111_1']);
assert.ok(rows.every(x => x.kind === 'be' && x.pdfUrl && x.currency === 'HUF'), JSON.stringify(rows[0]));
assert.equal(rows[0].net, 12000, '30 EUR × 400'); assert.equal(rows[1].gross, 0, 'a második PDF összege ismeretlen'); assert.match(rows[1].items, /PDF-ből írd át/);
assert.equal(res.pending, 1, 'a második rendelés számlájára vár'); secretFree(res);
assert.equal(props.AMAZON_INFO && JSON.parse(props.AMAZON_INFO).variant, 1, 'a működő kérés-alak megjegyezve');

// újrafutás: nem lesz kétszer; a visszavont jelentés 12 óráig nem kérődik újra
const n0 = calls.filter(u => /\/reports$/.test(u)).length;
res = A.amazonSync_(admin, {});
assert.equal(res.run.added, 0); assert.equal(rows.length, 2); assert.equal(calls.filter(u => /\/reports$/.test(u)).length, n0, 'nincs új jelentés-kérés');

// később elkészül a második számla
STATUS['302-2222222-2222222'] = () => 'DONE'; FILES['https://files.example/302-2222222-2222222'] = PDF('c');
const P = A.amzBigGet_('AMAZON_PENDING'); P['302-2222222-2222222'].next = 0; A.amzBigPut_('AMAZON_PENDING', P);
res = A.amazonSync_(admin, { wait: true });
assert.equal(res.run.added, 1); assert.equal(res.pending, 0); assert.equal(rows[2].gross, 40000);

// időzített futás hibája: egyszer megy e-mail, a hiba látszik az állapotban
props.AMAZON_REFRESH_TOKEN = JSON.stringify({ rt: 'rossz' }); delete cache.amz_at;
const inf = JSON.parse(props.AMAZON_INFO); inf.lastSync = '2026-01-01T00:00:00'; props.AMAZON_INFO = JSON.stringify(inf);
A.amazonTick(); A.amazonTick();
assert.equal(mails.length, 1, 'egyszer szól'); st = A.amazonStatus_(); assert.match(st.lastErr, /nem adott hozzáférést/);

// bontás: időzítő törölve, függők törölve
st = A.amazonSet_(admin, { disconnect: true }); assert.equal(st.on, false); assert.equal(triggers.length, 0); assert.equal(A.amazonOn_(), false);
console.log('amazon.test: OK');
