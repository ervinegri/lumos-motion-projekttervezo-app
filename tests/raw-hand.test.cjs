/* Nyersanyag átadása az ügyfélnek (Ervin, 2026-12-09): kártya a projekt ⚙️ menüjéből, kiküldés a küldő saját címéről, megnyitás követése,
   a szakember semmit nem lát belőle, a projektmentés nem törli, angol ügyfélnek angolul. */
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
const CLIENT = 'ugyfel@pelda.hu', PID = 'proj-raw01', LINK = 'https://u.pcloud.link/publink/show?code=kZteszt';
const base = { id: PID, name: 'Business Bash 11.25.', date: '2026-11-25', client: 'Teszt Ügyfél Kft.', contactName: 'Bui Tiky', contactEmail: CLIENT, venue: 'Budapest', eventType: 'Videóvágás',
  status: 'utomunka', aftermovie: 1, lead: 'crew-aaaa', crew: [{ crewId: 'crew-aaaa', role: 'Operatőr' }, { crewId: 'crew-bbbb', role: 'Vágó' }], equipment: [], baseUpdatedAt: '', mutationId: 'mut-raw01' };
R(admin, 'saveProject', base);
const proj = (t) => R(t || admin, 'bootstrap', {}).projects.find(x => x.id === PID);
const crew = login('bela@lumosmotion.com');

/* szakember nem hozhat létre és nem küldhet */
assert.throws(() => R(crew, 'rawHandAdd', { projectId: PID }), /FORBIDDEN/);

/* 1) a kártya létrejön (bármely állapotban, a lemondott kivételével) */
let r = R(admin, 'rawHandAdd', { projectId: PID });
assert.ok(r.id && /^raw-/.test(r.id), 'nincs kártya-azonosító');
const RID = r.id;
let x = proj().rawHand.find(y => y.id === RID); assert.ok(x && !x.sentAt, 'a kártya nem jött létre');

/* a szakember semmit nem lát belőle */
assert.ok(!('rawHand' in proj(crew)), 'a szakember megkapta a nyersanyag-átadást');
assert.throws(() => R(crew, 'rawHandSend', { projectId: PID, id: RID, link: LINK, to: CLIENT, text: 'x' }), /FORBIDDEN/);

/* hibás link / cím */
assert.throws(() => R(admin, 'rawHandSend', { projectId: PID, id: RID, link: 'pcloud', to: CLIENT, text: 'Szia' }), /linkjét/);
assert.throws(() => R(admin, 'rawHandSend', { projectId: PID, id: RID, link: LINK, to: 'nem-cim', text: 'Szia' }), /e-mail/);

/* 2) kiküldés: az ügyfél kapja, a küldő nevében, a gomb a mi rövid linkünk, a jelszó a levélben */
ctx.__mails.length = 0;
r = R(admin, 'rawHandSend', { projectId: PID, id: RID, link: LINK, pw: 'titok42', to: CLIENT, text: 'Kedves Tiky,\n\nKüldöm a nyersanyagot.' });
assert.ok(r.mail, 'nem ment ki a levél');
const m = ctx.__mails.find(y => y.to === CLIENT); assert.ok(m, 'az ügyfél nem kapott levelet');
assert.ok(/Nyersanyag – Business Bash/.test(m.subj), 'tárgy hibás: ' + m.subj);
assert.ok(/Jelszó: titok42/.test(m.body) && /Küldöm a nyersanyagot/.test(m.body), 'a levél szövege hibás: ' + m.body);
assert.ok(!m.body.includes(LINK), 'a pCloud-link közvetlenül a levélben – így nem mérhető a megnyitás');
assert.ok(/Nyersanyag megnyitása/.test(String(m.opts && m.opts.htmlBody)), 'hiányzik a gomb');
assert.ok(/Ervin|Egri/.test(String(m.opts && m.opts.name)), 'a levél a küldő nevében menjen: ' + (m.opts && m.opts.name));
assert.ok(!/info@/i.test(String(m.opts && m.opts.from || '')), 'ügyfél-levél nem mehet az info@-ról');
x = proj().rawHand.find(y => y.id === RID); assert.ok(x.sentAt && x.to === CLIENT && x.link === LINK && !x.seenAt, 'a kiküldés nincs rögzítve');

/* 3) az ügyfél megnyitja: továbbvisz a mappába, a megnyitás rögzül; csapattag (seen=false) nem számít */
const sc = (m.body.match(/https:\/\/\S+\/([A-Za-z0-9]{6,16})\b/) || [])[1]; assert.ok(sc, 'nincs rövid link a levélben');
let info = A.clientInfo_(sc, false, ''); assert.ok(info.raw && info.link === LINK, 'a link nem a mappába visz');
assert.ok(!proj().rawHand.find(y => y.id === RID).seenAt, 'a csapattag megnyitása ne számítson');
info = A.clientInfo_(sc, true, ''); A.clientInfo_(sc, true, '');
x = proj().rawHand.find(y => y.id === RID); assert.ok(x.seenAt && x.seenN === 2, 'a megnyitás nincs rögzítve: ' + JSON.stringify(x));

/* 4) a projekt mentése nem törli */
const cur = proj(); R(admin, 'saveProject', Object.assign({}, base, { baseUpdatedAt: cur.updatedAt, mutationId: 'mut-raw02', notes: 'módosítva', rawHand: [] }));
assert.ok(proj().rawHand.some(y => y.id === RID && y.sentAt), 'a projektmentés törölte a nyersanyag-átadást');

/* 5) angol (külföldi) ügyfél: angol tárgy, gomb, jelszó */
R(admin, 'saveClient', { id: 'client-foreign01', name: 'Foreign SA', country: 'BE' });
R(admin, 'saveProject', Object.assign({}, base, { id: 'proj-raw02', name: 'Expo', client: 'Foreign SA', mutationId: 'mut-raw03' }));
const r2 = R(admin, 'rawHandAdd', { projectId: 'proj-raw02' });
ctx.__mails.length = 0;
R(admin, 'rawHandSend', { projectId: 'proj-raw02', id: r2.id, link: LINK, pw: 'pw1', to: CLIENT, text: 'Dear Tiky,' });
const me = ctx.__mails.find(y => y.to === CLIENT); assert.ok(me && /^Raw footage – Expo/.test(me.subj) && /Password: pw1/.test(me.body) && /Open the raw footage/.test(me.opts.htmlBody), 'angol levél hibás: ' + (me && me.subj));

/* 6) törlés után a link nem nyílik meg */
R(admin, 'rawHandDel', { projectId: PID, id: RID });
assert.ok(!proj().rawHand.length, 'a kártya nem törlődött');
assert.throws(() => A.clientInfo_(sc, true, ''), /nem érvényes/);
console.log('PASS nyersanyag átadása: kártya, kiküldés saját címről, megnyitás, adatvédelem, mentés, angol, törlés');
