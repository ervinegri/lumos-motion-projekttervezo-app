/* Jóváhagyás nélküli átadás (Ervin, 2026-12-01): projektenként „Belső jóváhagyás nélkül” / „Ügyfél-jóváhagyás nélkül”.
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
vm.runInContext(code + '\n;this.__api={setup,googleLogin,rpc,clientInfo_};', ctx);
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
const vids = () => R(admin, 'bootstrap', {}).projects.find(x => x.id === 'proj-flow01').videos;
assert.ok(vids().length >= 3, 'a projektnek legyen legalább 3 videója');
const crew = login('bela@lumosmotion.com');
/* a vágó a videókat elkezdi (és a sajátjává teszi) */
vids().forEach(v => R(crew, 'videoSet', { projectId: 'proj-flow01', id: v.id, st: 'vagas' }));
const [v1, v2, v3] = vids();
/* kikapcsolva: nem küldhet automatikusan */
assert.throws(() => R(crew, 'videoAuto', { projectId: 'proj-flow01', id: v1.id, link: 'https://example.com/v1.mp4' }), /nincs bekapcsolva/);
/* szakember nem kapcsolhatja be */
assert.throws(() => R(crew, 'vidFlowSet', { projectId: 'proj-flow01', ni: true, nc: true, to: CLIENT }), /FORBIDDEN/);
/* címzett nélkül nem kapcsolható be */
assert.throws(() => R(admin, 'vidFlowSet', { projectId: 'proj-flow01', ni: true, to: '' }), /kinek menjen/);

/* 1) csak belső jóváhagyás nélkül: a vágó „kész” jelzésére az ügyfél jóváhagyásra kapja */
R(admin, 'vidFlowSet', { projectId: 'proj-flow01', ni: true, nc: false, to: CLIENT });
ctx.__mails.length = 0;
let r = R(crew, 'videoAuto', { projectId: 'proj-flow01', id: v1.id, link: 'https://example.com/v1.mp4', note: 'belső megjegyzés' });
assert.ok(r.mail && !r.fin, 'jóváhagyásra kellett volna kimennie');
let m = ctx.__mails.find(x => x.to === CLIENT); assert.ok(m, 'az ügyfél nem kapott levelet');
assert.ok(/jelezd, ha jóváhagyod/.test(m.body) && !/belső megjegyzés/.test(m.body), 'jóváhagyó levél szövege hibás: ' + m.body);
assert.ok(/Ervin|Egri/.test(String(m.opts && m.opts.name)), 'a levél annak a nevében menjen, aki bekapcsolta: ' + (m.opts && m.opts.name));
assert.strictEqual(vids().find(x => x.id === v1.id).st, 'leadva');
const crewS = JSON.stringify(r);
assert.ok(!crewS.includes(CLIENT), 'a szakember válaszában ott az ügyfél e-mail-címe');
assert.ok(!/"fees"/.test(crewS), 'a szakember a vezetői nézetet kapta vissza');
assert.ok(!ctx.__mails.some(x => x.to === 'bela@lumosmotion.com' && /Jóváhagyva/.test(x.subj)), 'a vágó ne kapjon „jóváhagyva” levelet a saját kiküldéséről');

/* 2) mindkettő: véglegesként megy, a videó jóváhagyott */
R(admin, 'vidFlowSet', { projectId: 'proj-flow01', ni: true, nc: true, to: CLIENT });
ctx.__mails.length = 0;
r = R(crew, 'videoAuto', { projectId: 'proj-flow01', id: v2.id, link: 'https://example.com/v2.mp4' });
assert.ok(r.mail && r.fin, 'véglegesként kellett volna kimennie');
m = ctx.__mails.find(x => x.to === CLIENT); assert.ok(m && /megnézheted és letöltheted/.test(m.body) && !/jóváhagyod/.test(m.body), 'végleges levél szövege hibás');
const w2 = vids().find(x => x.id === v2.id); assert.strictEqual(w2.st, 'jovahagyva'); assert.strictEqual(w2.okBy, 'auto');
assert.ok(w2.cm.some(c => /véglegesként, jóváhagyás nélkül/.test(c.t)), 'hiányzik a kiküldés bejegyzése');
/* az ügyfél oldala „Elkészült” állapotot kap */
const code1 = (m.body.match(/https:\/\/\S+\/([A-Za-z0-9]{6,16})\b/) || [])[1]; assert.ok(code1, 'nincs rövid link a levélben');
const info = A.clientInfo_(code1, false, ''); assert.ok(info.fin && info.state === 'ok', 'az ügyfél oldala nem „végleges” állapotú');
/* a szakember a bejegyzést cím nélkül, „véglegesként” látja */
const cv = R(crew, 'bootstrap', {}).projects.find(x => x.id === 'proj-flow01');
assert.ok(!JSON.stringify(cv).includes(CLIENT), 'a szakember látja az ügyfél címét');
assert.strictEqual(JSON.stringify(cv.vidFlow), JSON.stringify({ ni: true, nc: true }));
assert.ok(cv.videos.find(x => x.id === v2.id).cm.some(c => c.t === 'Továbbküldve az ügyfélnek véglegesként'));

/* 3) a projekt mentése nem törli a beállítást */
const cur = R(admin, 'bootstrap', {}).projects.find(x => x.id === 'proj-flow01');
R(admin, 'saveProject', Object.assign({}, base, { notes: 'módosítva', baseUpdatedAt: cur.updatedAt, mutationId: 'mut-flow02' }));
assert.ok(R(admin, 'bootstrap', {}).projects.find(x => x.id === 'proj-flow01').vidFlow.nc, 'a projekt mentése törölte a beállítást');

/* 4) csak ügyfél-jóváhagyás nélkül: a vágó átnézésre küld, a vezető jóváhagyásával megy ki véglegesként; az utolsó után a projekt Kész */
R(admin, 'vidFlowSet', { projectId: 'proj-flow01', ni: false, nc: true, to: CLIENT });
assert.throws(() => R(crew, 'videoAuto', { projectId: 'proj-flow01', id: v3.id, link: 'https://example.com/v3.mp4' }), /belső ellenőrzésre/);
R(crew, 'videoReview', { projectId: 'proj-flow01', id: v3.id, to: 'david', link: 'https://example.com/v3.mp4' });
assert.throws(() => R(crew, 'videoAuto', { projectId: 'proj-flow01', id: v3.id }), /FORBIDDEN/);
R(admin, 'videoSet', { projectId: 'proj-flow01', id: v1.id, st: 'jovahagyva' });   // az első videót közben jóváhagyta az ügyfél
const rest = vids().filter(x => x.st !== 'jovahagyva' && x.id !== v3.id);
rest.forEach(x => { R(crew, 'videoReview', { projectId: 'proj-flow01', id: x.id, to: 'david', link: 'https://example.com/' + x.id + '.mp4' }); R(admin, 'videoAuto', { projectId: 'proj-flow01', id: x.id }); });
ctx.__mails.length = 0;
r = R(admin, 'videoAuto', { projectId: 'proj-flow01', id: v3.id });
assert.ok(r.fin && r.done, 'az utolsó videó után a projekt legyen Kész');
assert.ok(ctx.__mails.some(x => x.to === 'bela@lumosmotion.com'), 'a vágó értesüljön, hogy a vezető kiküldte');
/* jóváhagyási emlékeztetők beállítása (Ervin, 2026-12-19): csak vezető, ellenőrzött értékek, a többi átadás-beállítás mentése nem törli */
assert.throws(() => R(crew, 'clRemSet', { projectId: 'proj-flow01', dl: 5, r1: 3, r2: 4 }), /FORBIDDEN/);
assert.throws(() => R(admin, 'clRemSet', { projectId: 'proj-flow01', dl: 5, r1: 4, r2: 3 }), /előtt/);
assert.throws(() => R(admin, 'clRemSet', { projectId: 'proj-flow01', dl: 0, r1: 0, r2: 0 }), /1 és 20/);
assert.throws(() => R(admin, 'clRemSet', { projectId: 'proj-flow01', dl: 5, r1: 2, r2: 7 }), /0 \(nem megy\)/);
R(admin, 'clRemSet', { projectId: 'proj-flow01', off: false, dl: 7, r1: 2, r2: 6 });
R(admin, 'vidFlowSet', { projectId: 'proj-flow01', ni: false, nc: false, to: CLIENT });
{ const fl = R(admin, 'bootstrap', {}).projects.find(x => x.id === 'proj-flow01').vidFlow, rm = (typeof fl === 'string' ? JSON.parse(fl) : fl).rm;
  assert.deepStrictEqual([rm.off, rm.dl, rm.r1, rm.r2], [false, 7, 2, 6], 'a beállítás megmarad'); }
console.log('PASS jóváhagyás nélküli átadás: belső / ügyfél / mindkettő, címzett-védelem, projektmentés, automatikus Kész');
