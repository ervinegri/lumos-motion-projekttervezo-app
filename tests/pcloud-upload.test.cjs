/* Közvetlen pCloud-feltöltés (77_pcloud.gs): egy kitalált pCloud-szerverrel végigjátsszuk a folyamatot –
   jogosultság, mappa, feltöltő alkalmazás (csak az átmeneti mappához hozzáférő token), a feltöltött fájl áthelyezése,
   szabályos név (v2, v3…), nyilvános link, takarítás – és hogy a teljes hozzáférésű céges token sosem kerül a böngészőnek szóló válaszba. */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert'), crypto = require('crypto');
const src = fs.readFileSync(path.join(__dirname, '..', 'apps-script', 'src', '77_pcloud.gs'), 'utf8');

const props = {}, cache = {}, calls = [];
let nextId = 100; const fsys = { 0: { folderid: 0, name: '/', isfolder: true, contents: [] }, 50: { folderid: 50, name: 'Lumos Motion Feltolto', isfolder: true, contents: [] } };   // 50: a feltöltő alkalmazás saját mappája
const T0 = Date.now();
function pc(method, p0) { let p = p0;
  calls.push([method, p0]);
  if (p.access_token === 'UPT') {   // a feltöltő alkalmazás: csak a saját mappáját látja (folderid 0 = az alkalmazásmappa)
    if (method !== 'createfolderifnotexists') return { result: 2003, error: 'Access denied.' };
    p = Object.assign({}, p, { folderid: Number(p.folderid) === 0 ? 50 : p.folderid }); }
  else if (p.access_token !== 'TOK') return { result: 2094, error: 'Invalid access_token.' };
  if (method === 'userinfo') return { result: 0, email: 'info@example.com', quota: 2e12, usedquota: 1e12 };
  if (method === 'createfolderifnotexists') { const par = fsys[p.folderid]; let f = par.contents.find(c => c.isfolder && c.name === p.name);
    if (!f) { f = { folderid: nextId++, name: p.name, isfolder: true, contents: [], parentfolderid: Number(p.folderid) }; par.contents.push(f); fsys[f.folderid] = f; } return { result: 0, metadata: { folderid: f.folderid } }; }
  if (method === 'createuploadlink') { assert.equal(p.maxfiles, '1'); assert.ok(Number(p.expire) > T0 / 1000); return { result: 0, uploadlinkid: 77, code: 'UPCODE' + nextId++ }; }
  if (method === 'listfolder') { if (p.path) { let f = fsys[0]; for (const n of String(p.path).split('/').filter(Boolean)) { f = f && f.contents.find(c => c.isfolder && c.name === n); } return f ? { result: 0, metadata: f } : { result: 2005, error: 'Directory does not exist.' }; } return { result: 0, metadata: fsys[p.folderid] }; }
  if (method === 'renamefolder') { let f, from; Object.values(fsys).forEach(d => d.contents.forEach(c => { if (c.isfolder && c.folderid === Number(p.folderid)) { f = c; from = d; } }));
    from.contents.splice(from.contents.indexOf(f), 1); if (p.toname) f.name = p.toname; const to = fsys[p.tofolderid !== undefined ? p.tofolderid : from.folderid]; to.contents.push(f); return { result: 0, metadata: f }; }
  if (method === 'deletefolderrecursive') { Object.values(fsys).forEach(d => { const i = d.contents.findIndex(c => c.isfolder && c.folderid === Number(p.folderid)); if (i >= 0) d.contents.splice(i, 1); }); delete fsys[p.folderid]; return { result: 0 }; }
  if (method === 'renamefile') { let f, from; Object.values(fsys).forEach(d => d.contents.forEach(c => { if (c.fileid === Number(p.fileid)) { f = c; from = d; } }));
    from.contents.splice(from.contents.indexOf(f), 1); f.name = p.toname; f.parentfolderid = Number(p.tofolderid); fsys[p.tofolderid].contents.push(f); return { result: 0, metadata: f }; }
  if (method === 'getfilepublink') return { result: 0, code: 'PUB' + p.fileid };
  if (method === 'deleteuploadlink') return { result: 0 };
  if (method === 'deletefile') { Object.values(fsys).forEach(d => { const i = d.contents.findIndex(c => c.fileid === Number(p.fileid)); if (i >= 0) d.contents.splice(i, 1); }); return { result: 0 }; }
  return { result: 9999, error: 'ismeretlen: ' + method };
}
const ctx = {
  console, JSON, Date, Math, Number, String, Object, Array, RegExp, Error,
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = String(v); }, deleteProperty: k => { delete props[k]; } }) },
  CacheService: { getScriptCache: () => ({ get: k => (k in cache ? cache[k] : null), put: (k, v) => { cache[k] = String(v); }, remove: k => { delete cache[k]; } }) },
  UrlFetchApp: { fetch: (url, o) => { const m = /^https:\/\/(e?api\.pcloud\.com)\/(\w+)$/.exec(url); assert.ok(m, 'csak pCloud-hívás: ' + url);
    assert.ok(!/access_token/.test(url), 'a token nem kerülhet URL-be');
    const j = m[2] === 'oauth2_token' ? (o.payload.client_secret === 'SECRET123' && o.payload.code === 'CODE1' ? { result: 0, access_token: 'TOK' } : o.payload.client_secret === 'USECRET9' && o.payload.code === 'CODE2' ? { result: 0, access_token: 'UPT' } : { result: 2012, error: 'Invalid code' }) : pc(m[2], o.payload);
    return { getResponseCode: () => 200, getContentText: () => JSON.stringify(j) }; } },
  Utilities: { getUuid: () => crypto.randomUUID(), sleep: () => {}, base64EncodeWebSafe: b => Buffer.from(b).toString('base64'), computeDigest: (a, s) => [...crypto.createHash('md5').update(s).digest()],
    DigestAlgorithm: { MD5: 'md5' }, Charset: { UTF_8: 'utf8' } },
  now_: () => '2026-12-01T10:00:00', today_: () => '2026-12-01',
  str_: (v, max) => String(v == null ? '' : v).trim().slice(0, max),
  withLock_: fn => fn(), logEvent_: () => {},
  sheetFor_: () => ({}), findRow_: (sh, id) => (id === 'p1' ? 2 : 0),
  readRow_: () => ({ id: 'p1', name: 'Magyar Dermatológiai: Nagygyűlés', date: '2026-11-20', status: 'utomunka', videos: JSON.stringify([{ id: 'v1', name: 'Short videó 3', k: 'short' }, { id: 'f1', name: 'Fotók', k: 'foto' }]) }),
  parseVideos_: v => JSON.parse(v),
  readAll_: t => (t === 'crewAssign' ? [{ projectId: 'p1', crewId: 'c-nora', role: 'Vágó' }, { projectId: 'p1', crewId: 'c-op', role: 'Operatőr' }] : [])
};
vm.createContext(ctx); vm.runInContext(src + '\n;this.API={pcProjDir_,pcProjDirAuto_,pcloudDirBrowse_,pcloudProjDirSet_,pcFileBase_,pcSlug_,pcloudStatus_,pcloudSet_,pcloudAuthUrl_,pcloudAuthDone_,pcloudUpStart_,pcloudUpDone_,pcloudUpCancel_,pcUpsCleanup_,pcloudOn_};', ctx);
const A = ctx.API;
const admin = { id: 'u-admin', name: 'Egri Ervin', role: 'admin' }, nora = { id: 'u-nora', name: 'Nóra', role: 'crew', crewId: 'c-nora' }, op = { id: 'u-op', name: 'Op', role: 'crew', crewId: 'c-op' };

// névképzés
assert.equal(A.pcSlug_('Short videó 3'), 'short_video_3');
assert.equal(A.pcSlug_('Aftermovie – Árvíztűrő (16:9)'), 'aftermovie_arvizturo_16_9');
assert.equal(A.pcSlug_('!!!'), 'video');

// kikapcsolva: érthető hiba, nincs pCloud-hívás
assert.equal(A.pcloudOn_(), false);
assert.throws(() => A.pcloudUpStart_(nora, { projectId: 'p1', id: 'v1', name: 'a.mp4', size: 10 }), /nincs bekapcsolva/);
assert.equal(calls.length, 0);

// beállítás: Client ID / secret → jóváhagyás → token (csak a szkripttulajdonságban, a válaszban nem)
assert.throws(() => A.pcloudSet_(admin, { cid: 'x y', secret: 'SECRET123' }), /Client ID/);
A.pcloudSet_(admin, { cid: 'CID42', secret: 'SECRET123' });
const au = A.pcloudAuthUrl_(admin); assert.match(au.url, /^https:\/\/my\.pcloud\.com\/oauth2\/authorize\?client_id=CID42&response_type=code&redirect_uri=https%3A%2F%2Fprojekttervezo\.lumosmotion\.hu%2F&state=pc[0-9a-f]{32}$/);
assert.throws(() => A.pcloudAuthDone_(nora, { state: au.state, code: 'CODE1', hostname: 'eapi.pcloud.com' }), /FORBIDDEN/);
assert.throws(() => A.pcloudAuthDone_(admin, { state: au.state, code: 'CODE1', hostname: 'evil.example.com' }), /Ismeretlen pCloud-szerver/);
const st = A.pcloudAuthDone_(admin, { state: au.state, code: 'CODE1', hostname: 'eapi.pcloud.com' });
assert.equal(st.on, true); assert.equal(st.eu, true); assert.equal(st.email, 'info@example.com');
assert.ok(!JSON.stringify(st).includes('TOK') && !JSON.stringify(st).includes('SECRET123'), 'a státuszban nincs titok');
assert.throws(() => A.pcloudAuthDone_(admin, { state: au.state, code: 'CODE1', hostname: 'eapi.pcloud.com' }), /lejárt/);   // a state egyszer használható
assert.equal(A.pcloudOn_(), false, 'a feltöltő alkalmazás nélkül a vágóknak nem jelenik meg a feltöltő');

// a feltöltő alkalmazás nélkül nem indul feltöltés (a pCloud a feltöltőlinket OAuth-tal nem engedi)
assert.throws(() => A.pcloudUpStart_(nora, { projectId: 'p1', id: 'v1', name: 'a.mp4', size: 10 }), /feltöltő alkalmazás/);
assert.throws(() => A.pcloudSet_(admin, { upCid: 'CID42', upSecret: 'USECRET9' }), /MÁSIK/);   // nem lehet ugyanaz, mint a fő alkalmazás
A.pcloudSet_(admin, { upCid: 'UCID7', upSecret: 'USECRET9' });
const au2 = A.pcloudAuthUrl_(admin, { kind: 'up' }); assert.match(au2.url, /client_id=UCID7&/);
const st2 = A.pcloudAuthDone_(admin, { state: au2.state, code: 'CODE2', hostname: 'eapi.pcloud.com' });
assert.equal(st2.upOn, true); assert.equal(A.pcloudOn_(), true, 'mindkét kapcsolattal bekapcsol'); assert.equal(st2.on, true); assert.ok(!JSON.stringify(st2).includes('UPT') && !JSON.stringify(st2).includes('USECRET9'), 'a státuszban nincs titok');

// jogosultság: az operatőr nem, a vágó igen; csak videófájl
assert.throws(() => A.pcloudUpStart_(op, { projectId: 'p1', id: 'v1', name: 'a.mp4', size: 10 }), /FORBIDDEN/);
assert.throws(() => A.pcloudUpStart_(nora, { projectId: 'p1', id: 'v1', name: 'a.pdf', size: 10 }), /nem videófájl/);
const s1 = A.pcloudUpStart_(nora, { projectId: 'p1', id: 'v1', name: 'Export Final.MP4', size: 5000 });
assert.equal(s1.direct, 1); assert.equal(s1.url, 'https://eapi.pcloud.com/uploadfile'); assert.equal(s1.token, 'UPT');
assert.equal(s1.folderid, fsys[50].contents.find(c => c.name === 'feltoltes').folderid, 'az átmeneti mappa a feltöltő alkalmazás mappájában');
assert.match(s1.filename, /^u[0-9a-f]{20}\.mp4$/);
assert.equal(s1.folder, '/PROJECTS/2026/1120_magyar_dermatologiai_nagygyules/short_video_3');   // <év>/<hónapnap>_<projekt>/<videó>
assert.ok(!JSON.stringify(s1).includes('"TOK"'), 'a böngésző nem kapja meg a teljes hozzáférésű tokent');

// a böngésző feltöltött az átmeneti mappába → a fő kapcsolat áthelyezi a projektmappába, átnevezi, link
const stg = fsys[s1.folderid], proj = fsys[Object.keys(fsys).map(Number).find(k => fsys[k].name === 'short_video_3')];   // a videó saját mappája
assert.throws(() => A.pcloudUpDone_(nora, { up: s1.up, fileid: 501 }), /PC_NOT_YET/);   // még nem látszik
stg.contents.push({ fileid: 501, name: s1.filename, size: 5000, created: Math.floor(T0 / 1000), isfolder: false, parentfolderid: stg.folderid });
assert.throws(() => A.pcloudUpDone_({ id: 'u-other', name: 'X', role: 'editor' }, { up: s1.up, fileid: 501 }), /FORBIDDEN/);   // más nem zárhatja le
const d1 = A.pcloudUpDone_(nora, { up: s1.up, fileid: 501 });
assert.equal(d1.name, '1120_magyar_dermatologiai_nagygyules_short_video_3.mp4'); assert.equal(d1.link, 'https://e.pcloud.link/publink/show?code=PUB501');
assert.ok(proj.contents.some(c => c.fileid === 501 && c.name === '1120_magyar_dermatologiai_nagygyules_short_video_3.mp4'), 'a projektmappába került, szabályos névvel (dátum + projekt + videó)');
assert.ok(!stg.contents.length, 'az átmeneti mappa kiürült');
assert.deepEqual(A.pcloudUpDone_(nora, { up: s1.up }), d1);   // ismételt lezárás: ugyanaz a link, nem hiba
assert.deepEqual(A.pcloudUpCancel_(nora, { up: s1.up }), { ok: true }); assert.ok(proj.contents.some(c => c.fileid === 501), 'a kész fájlt a megszakítás nem törli');

// javított változat: _v2, majd _v3
for (const [fid, want] of [[502, '1120_magyar_dermatologiai_nagygyules_short_video_3_v2.mp4'], [503, '1120_magyar_dermatologiai_nagygyules_short_video_3_v3.mp4']]) {
  const s = A.pcloudUpStart_(nora, { projectId: 'p1', id: 'v1', name: 'javitott.mp4', size: 7000 + fid });
  stg.contents.push({ fileid: fid, name: s.filename, size: 7000 + fid, created: Math.floor(Date.now() / 1000), isfolder: false, parentfolderid: stg.folderid });
  assert.equal(A.pcloudUpDone_(nora, { up: s.up, fileid: fid }).name, want);
}

// megszakítás (a félig / teljesen feltöltött átmeneti fájl is törlődik) és takarítás
const s4 = A.pcloudUpStart_(nora, { projectId: 'p1', id: 'v1', name: 'x.mp4', size: 1 });
stg.contents.push({ fileid: 504, name: s4.filename, size: 1, created: Math.floor(Date.now() / 1000), isfolder: false, parentfolderid: stg.folderid });
A.pcloudUpCancel_(nora, { up: s4.up }); assert.throws(() => A.pcloudUpDone_(nora, { up: s4.up }), /lezárult/);
assert.ok(!stg.contents.some(c => c.fileid === 504), 'a megszakított feltöltés fájlja törölve');
const s5 = A.pcloudUpStart_(nora, { projectId: 'p1', id: 'v1', name: 'y.mp4', size: 1 });
const ups = JSON.parse(props.PCLOUD_UPS_PRIVATE); ups[s5.up].t = Date.now() - 30 * 3600e3; props.PCLOUD_UPS_PRIVATE = JSON.stringify(ups);
stg.contents.push({ fileid: 505, name: 'regi.mp4', size: 1, created: Math.floor(Date.now() / 1000) - 72 * 3600, isfolder: false, parentfolderid: stg.folderid });
assert.equal(A.pcUpsCleanup_(), 1); { const left = JSON.parse(props.PCLOUD_UPS_PRIVATE); assert.ok(!left[s5.up], 'a lejárt törlődött'); assert.ok(Object.values(left).every(x => x.done), 'csak a friss, kész feltöltések eredménye marad'); }
assert.ok(!stg.contents.some(c => c.fileid === 505), 'a 2 napnál régebbi átmeneti fájl törölve');

// meglévő, kicsit más nevű projektmappa felismerése; kézi mappaválasztás áthelyezéssel (Kata, 2026-12-11)
{ const yr = fsys[Object.keys(fsys).map(Number).find(k => fsys[k].name === '2026')];
  const mk = (par, name) => { const f = { folderid: nextId++, name, isfolder: true, contents: [], parentfolderid: par.folderid }; par.contents.push(f); fsys[f.folderid] = f; return f; };
  mk(yr, '1113_veganuar'); mk(yr, '1113_masik_projekt');
  const P2 = { id: 'p2', name: 'Veganuár kampány', date: '2026-11-13' };
  assert.equal(A.pcProjDir_(P2), '/PROJECTS/2026/1113_veganuar_kampany');
  assert.equal(A.pcProjDirAuto_(P2), '/PROJECTS/2026/1113_veganuar', 'a meglévő mappát kell használnia');
  assert.equal(A.pcProjDir_(P2), '/PROJECTS/2026/1113_veganuar', 'a párosítás megmarad');
  const P3 = { id: 'p3', name: 'Teljesen más', date: '2026-11-13' };
  assert.equal(A.pcProjDirAuto_(P3), '/PROJECTS/2026/1113_teljesen_mas', 'nem egyező névnél marad a szabályos név');
  assert.equal(A.pcFileBase_(P2, 'Interjú (2 perc)'), '1113_veganuar_kampany_interju');
  // kézi választás: a projekt mostani (app által készített) mappájának tartalma átkerül az ügyfél saját mappájába
  const cl = mk(fsys[0].contents.find(c => c.name === 'PROJECTS'), 'Jegvarazs'), app = fsys[Object.keys(fsys).map(Number).find(k => fsys[k].name === '1120_magyar_dermatologiai_nagygyules')];
  const nApp = app.contents.length; assert.ok(nApp > 0);
  ctx.pcLinkGet_ = () => null; ctx.pcLinkPut_ = () => {}; ctx.pcloudProjLink0_ = (u, a) => ({ path: A.pcProjDir_({ id: a.projectId, name: 'Magyar Dermatológiai: Nagygyűlés', date: '2026-11-20' }) });
  const ra = ctx.readAll_; ctx.readAll_ = t => (t === 'projects' ? [{ id: 'p1', name: 'Magyar Dermatológiai: Nagygyűlés', date: '2026-11-20' }] : ra(t));
  assert.throws(() => A.pcloudProjDirSet_(nora, { projectId: 'p1', path: '/PROJECTS/Jegvarazs', move: 1 }), /ügyvezető|termelési/);
  assert.throws(() => A.pcloudProjDirSet_(admin, { projectId: 'p1', path: '/PROJECTS/Nincs', move: 1 }), /nem található/);
  const ds = A.pcloudProjDirSet_(admin, { projectId: 'p1', path: '/PROJECTS/Jegvarazs', move: 1 });
  assert.equal(ds.path, '/PROJECTS/Jegvarazs'); assert.equal(cl.contents.length, nApp, 'a tartalom átkerült'); assert.ok(!fsys[app.folderid], 'az üres régi mappa törölve');
  const br = A.pcloudDirBrowse_(admin, { path: '/PROJECTS' }); assert.ok(br.folders.includes('Jegvarazs') && br.up === '/');
  ctx.readAll_ = ra; }

// visszavont token: érthető üzenet
props.PCLOUD_TOKEN = JSON.stringify({ tok: 'BAD', host: 'eapi.pcloud.com' });
const bad = A.pcloudStatus_(true); assert.equal(bad.ok, false);
A.pcloudSet_(admin, { disconnect: true }); assert.equal(A.pcloudOn_(), false);

// a titkos tulajdonságnevek a Neon-tükörből kimaradnak (KV_SECRET_RE_ a 00_alap.gs-ben)
const alap = fs.readFileSync(path.join(__dirname, '..', 'apps-script', 'src', '00_alap.gs'), 'utf8');
const re = new RegExp(/KV_SECRET_RE_ = \/(.+)\/i;/.exec(alap)[1], 'i');
['PCLOUD_TOKEN', 'PCLOUD_APP_SECRET', 'PCLOUD_UPS_PRIVATE', 'PCLOUD_UP_TOKEN', 'PCLOUD_UP_APP_SECRET'].forEach(k => assert.ok(re.test(k), k + ' titokként kezelendő'));
console.log('PASS pCloud-feltöltés');
