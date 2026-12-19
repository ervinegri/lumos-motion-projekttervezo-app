/* Kézi jóváhagyási emlékeztető (Ervin, 2026-12-19) – a beállított futtatókörnyezet a vid-flow tesztből. Eredeti fejléc: Jóváhagyás nélküli átadás (Ervin, 2026-12-01): projektenként „Belső jóváhagyás nélkül” / „Ügyfél-jóváhagyás nélkül”.
   A háttérkódot utánzott Google-szolgáltatásokkal futtatja: a vágó „kész” jelzésére a videó a beállítás szerint megy az ügyfélhez
   (jóváhagyásra vagy véglegesként), a szakember nem kapja meg az ügyfél címét, a projektmentés nem törli a beállítást. */
const vm = require('vm'), fs = require('fs'), path = require('path'), assert = require('assert');
const ROOT = path.join(__dirname, '..'), SRC = path.join(ROOT, 'apps-script', 'src');
const CLIENT_ID = (fs.readFileSync(path.join(SRC, '00_alap.gs'), 'utf8').match(/GOOGLE_CLIENT_ID = '([^']+)'/) || [])[1];
const ctx = { console: { log() {}, warn() {}, error() {} }, Intl, Date, JSON, Math };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, 'gas', 'mock.js'), 'utf8'), ctx);
ctx.ContentService = { MimeType: { JSON: 'json' }, createTextOutput: t => ({ t, setMimeType() { return this; } }) };
let ID_TOKEN = {};
ctx.UrlFetchApp = { fetch: () => ({ getResponseCode: () => 200, getContentText: () => JSON.stringify(ID_TOKEN) }), fetchAll: () => [] };
ctx.Utilities.base64EncodeWebSafe = s => Buffer.from(String(s)).toString('base64url');
ctx.Utilities.base64Encode = s => Buffer.from(String(s)).toString('base64');
ctx.Utilities.base64DecodeWebSafe = s => [...Buffer.from(String(s).replace(/=+$/, ''), 'base64url')];
ctx.Utilities.newBlob = b => ({ getDataAsString: () => Buffer.from(b).toString('utf8') });
ctx.Utilities.computeHmacSha256Signature = (b, k) => [...require('crypto').createHmac('sha256', String(k)).update(String(b)).digest()];
ctx.Utilities.base64EncodeWebSafe = s => Buffer.from(Array.isArray(s) ? Buffer.from(s.map(x => x & 255)) : String(s)).toString('base64url');
const code = fs.readdirSync(SRC).filter(f => f.endsWith('.gs')).sort().map(f => fs.readFileSync(path.join(SRC, f), 'utf8')).join('\n');
vm.runInContext(code + '\n;this.__api={setup,googleLogin,rpc,clientInfo_};this.__x={sheetFor_,findRow_,readRow_,putRow_,withLock_};', ctx);
const A = ctx.__api; A.setup(); ctx.PropertiesService.getScriptProperties().setProperty('LUMOS_PM_MAIL_ON', '1');
const login = email => { ID_TOKEN = { aud: CLIENT_ID, iss: 'https://accounts.google.com', exp: String(Math.floor(Date.now() / 1000) + 300), email, email_verified: 'true', hd: 'lumosmotion.com' }; return A.googleLogin('a.b.c').token; };
const admin = login('ervin.egri@lumosmotion.com'), R = (t, n, a) => A.rpc(t, n, a);
R(admin, 'saveCrew', { id: 'crew-aaaa', name: 'Teszt Anna', roles: ['Operatőr'], email: 'anna@lumosmotion.com' });
R(admin, 'saveCrew', { id: 'crew-bbbb', name: 'Teszt Béla', roles: ['Vágó'], email: 'bela@lumosmotion.com' });
R(admin, 'saveUser', { name: 'Teszt Béla', role: 'crew', crewId: 'crew-bbbb', email: 'bela@lumosmotion.com', sendInvite: false });
const CLIENT = 'ugyfel@pelda.hu';
const base = { id: 'proj-flow01', name: 'Átadás projekt', date: '2026-11-20', client: 'Teszt Ügyfél Kft.', contactName: 'Kiss Anna', contactEmail: CLIENT, venue: 'Budapest', eventType: 'Videóvágás',
  status: 'utomunka', aftermovie: 1, short60: 2, lead: 'crew-aaaa', crew: [{ crewId: 'crew-aaaa', role: 'Operatőr' }, { crewId: 'crew-bbbb', role: 'Vágó' }], equipment: [], baseUpdatedAt: '', mutationId: 'mut-flow01' };
let p = R(admin, 'saveProject', base);

const X = ctx.__x, set = fn => X.withLock_(() => { const sh = X.sheetFor_('projects'), row = X.findRow_(sh, 'proj-flow01'), q = X.readRow_('projects', sh, row), vv = JSON.parse(q.videos || '[]'); fn(vv); q.videos = JSON.stringify(vv); X.putRow_('projects', sh, q, row); });
const B = () => R(admin, 'bootstrap', {}).projects.find(x => x.id === 'proj-flow01').videos;
const v0 = B()[0], sent = new Date(Date.now() - 60000).toISOString().slice(0, 19).replace('T', ' ');   // ma küldve: az első kézi emlékeztető az 1.
/* még nem ment ki az ügyfélnek: nem küldhető */
assert.throws(() => R(admin, 'clientRemindManual', { projectId: 'proj-flow01', id: v0.id, preview: 1 }), /nem vár|még nem küldtük/);
set(vv => { const v = vv.find(x => x.id === v0.id); v.st = 'leadva'; v.cl = 'ABCDEFGH12'; v.cm = (v.cm || []).concat([{ by: 'Ervin', at: sent, t: 'Ügyfélnek elküldve (' + CLIENT + ')', ts: '' }]); });
const crew = login('bela@lumosmotion.com');
assert.throws(() => R(crew, 'clientRemindManual', { projectId: 'proj-flow01', id: v0.id, preview: 1 }), /FORBIDDEN/);
ctx.__mails.length = 0;
let pv = R(admin, 'clientRemindManual', { projectId: 'proj-flow01', id: v0.id, preview: 1 });
assert.equal(ctx.__mails.length, 0, 'az előnézet nem küld levelet');
assert.equal(pv.stage, 1); assert.ok(/Szeretnénk emlékeztetni/.test(pv.html), pv.html); assert.ok(pv.to.indexOf(CLIENT) >= 0 && pv.subject && pv.from);
let r = R(admin, 'clientRemindManual', { projectId: 'proj-flow01', id: v0.id });
assert.equal(r.stage, 1); assert.ok(ctx.__mails.length >= 1, 'kiment a levél');
let w = B().find(x => x.id === v0.id); assert.ok(w.cm.some(c => /^⏰ Jóváhagyási emlékeztető elküldve .* – 1\. emlékeztető .*– kézzel$/.test(c.t) && c.by && c.by !== 'Lumos Motion'), JSON.stringify(w.cm));
/* a második kézi küldés már a 2. (határidős) levél */
pv = R(admin, 'clientRemindManual', { projectId: 'proj-flow01', id: v0.id, preview: 1 });
assert.equal(pv.stage, 2); assert.ok(/felár ellenében/.test(pv.html) && /nyersanyagot véglegesen töröljük/.test(pv.html), pv.html);
assert.ok(pv.subj && /felár ellenében/.test(pv.text), 'az előnézet visszaadja a szerkeszthető tárgyat és szöveget');
/* szerkesztett tárgy és szöveg: az előnézet és a kiküldött levél is azt tartalmazza */
pv = R(admin, 'clientRemindManual', { projectId: 'proj-flow01', id: v0.id, preview: 1, subject: 'Saját tárgy', text: 'Kedves Anna!\n\nSaját szöveg a levélben.' });
assert.ok(/Saját tárgy/.test(pv.subject) && /Saját szöveg a levélben/.test(pv.html) && !/felár/.test(pv.html), pv.html);
ctx.__mails.length = 0;
R(admin, 'clientRemindManual', { projectId: 'proj-flow01', id: v0.id, subject: 'Saját tárgy', text: 'Saját szöveg a levélben.' });
assert.ok(ctx.__mails.some(m => /Saját tárgy/.test(String(m.subj || '')) && /Saját szöveg a levélben/.test(JSON.stringify(m))), JSON.stringify(ctx.__mails).slice(0, 400));
/* kikapcsolt emlékeztetőknél határidő nélküli szöveg (nincs automatikus elfogadás, így határidőt sem írunk) */
R(admin, 'clRemSet', { projectId: 'proj-flow01', off: true, dl: 5, r1: 3, r2: 4 });
pv = R(admin, 'clientRemindManual', { projectId: 'proj-flow01', id: v0.id, preview: 1 });
assert.equal(pv.stage, 0); assert.ok(!/felár/.test(pv.html), pv.html);
console.log('PASS kézi jóváhagyási emlékeztető: előnézet, 1. majd 2. levél, jogosultság, kikapcsolt állapot');
