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
    from.contents.splice(from.contents.indexOf(f), 1); if (p.toname) f.name = p.toname; const to = fsys[p.tofolderid !== undefined ? p.tofolderid : from.folderid]; f.parentfolderid = to.folderid; to.contents.push(f); return { result: 0, metadata: f }; }
  if (method === 'deletefolderrecursive') { Object.values(fsys).forEach(d => { const i = d.contents.findIndex(c => c.isfolder && c.folderid === Number(p.folderid)); if (i >= 0) d.contents.splice(i, 1); }); delete fsys[p.folderid]; return { result: 0 }; }
  if (method === 'renamefile') { let f, from; Object.values(fsys).forEach(d => d.contents.forEach(c => { if (c.fileid === Number(p.fileid)) { f = c; from = d; } }));
    from.contents.splice(from.contents.indexOf(f), 1); if (p.toname) f.name = p.toname; const to = p.tofolderid !== undefined ? fsys[p.tofolderid] : from; f.parentfolderid = to.folderid; to.contents.push(f); return { result: 0, metadata: f }; }
  if (method === 'getfilepublink') return { result: 0, code: 'PUB' + p.fileid };
  if (method === 'deleteuploadlink') return { result: 0 };
  if (method === 'listpublinks') return { result: 0, publinks: (ctx.__links || []).map(id => ({ metadata: { folderid: id, isfolder: true } })) };
  if (method === 'listshares') return { result: 0, shares: { outgoing: [] } };
  if (method === 'trash_list') return { result: 0, metadata: { folderid: 0, contents: ctx.__trash || [] } };
  if (method === 'trash_restore') { const i = (ctx.__trash || []).findIndex(x => x.folderid === Number(p.folderid)); if (i < 0) return { result: 2005, error: 'nincs' }; const f = ctx.__trash.splice(i, 1)[0]; fsys[f.parentfolderid].contents.push(f); fsys[f.folderid] = f; return { result: 0 }; }
  if (method === 'deletefolder') { const d = fsys[p.folderid]; if (!d || d.contents.length) return { result: 2006, error: 'Folder is not empty.' }; Object.values(fsys).forEach(x => { const i = x.contents.indexOf(d); if (i >= 0) x.contents.splice(i, 1); }); delete fsys[p.folderid]; return { result: 0 }; }
  if (method === 'showpublink') { const m = /^PUB(\d+)$/.exec(p.code); return m ? { result: 0, metadata: { fileid: Number(m[1]), isfolder: false } } : { result: 7001, error: 'Invalid link' }; }
  if (method === 'stat') { let f; Object.values(fsys).forEach(d => d.contents.forEach(c => { if (c.fileid === Number(p.fileid)) f = Object.assign({}, c, { parentfolderid: d.folderid }); })); return f ? { result: 0, metadata: f } : { result: 2009, error: 'File not found.' }; }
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
  Utilities: { getUuid: () => crypto.randomUUID(), sleep: () => {}, base64EncodeWebSafe: b => Buffer.from(b).toString('base64'), computeDigest: (a, s) => [...crypto.createHash(a).update(s).digest()].map(x => (x << 24) >> 24),
    computeHmacSha256Signature: (v, k) => [...crypto.createHmac('sha256', Buffer.from(k.map(x => x & 255))).update(Buffer.from(v.map(x => x & 255))).digest()].map(x => (x << 24) >> 24),
    newBlob: t => ({ getBytes: () => [...Buffer.from(String(t), 'utf8')].map(x => (x << 24) >> 24) }), base64Encode: b => { assert.ok(b.every(x => x >= -128 && x <= 127), 'bájt-tartomány'); return Buffer.from(b.map(x => x & 255)).toString('base64'); },
    DigestAlgorithm: { MD5: 'md5', SHA_256: 'sha256' }, Charset: { UTF_8: 'utf8' } },
  now_: () => '2026-12-01T10:00:00', today_: () => '2026-12-01',
  str_: (v, max) => String(v == null ? '' : v).trim().slice(0, max),
  withLock_: fn => fn(), logEvent_: () => {},
  sheetFor_: () => ({}), findRow_: (sh, id) => (id === 'p1' ? 2 : 0),
  readRow_: () => ({ id: 'p1', name: 'Magyar Dermatológiai: Nagygyűlés', date: '2026-11-20', status: 'utomunka', videos: JSON.stringify([{ id: 'v1', name: 'Short videó 3', k: 'short' }, { id: 'f1', name: 'Fotók', k: 'foto' }]) }),
  parseVideos_: v => JSON.parse(v),
  readAll_: t => (t === 'crewAssign' ? [{ projectId: 'p1', crewId: 'c-nora', role: 'Vágó' }, { projectId: 'p1', crewId: 'c-op', role: 'Operatőr' }] : [])
};
vm.createContext(ctx); vm.runInContext(src + '\n;this.API={pcMigOnce14_,pcMigOnce12_,pcMigOnce11_,pcMigOnce10_,pcTidySweep_,pcMigOnce9_,pcProjDirDelete_x:pcProjDirDelete_,pcMigOnce8_,pcMigOnce7_,pcMigOnce_,pcMigOnce2_,pcMigOnce5_,pcMigOnce6_,pcProjDir_,pcProjEnsure_,pcProjDirDelete_,pcCat_,pcFileBase_,pcSlug_,pcloudStatus_,pcloudSet_,pcloudAuthUrl_,pcloudAuthDone_,pcloudUpStart_,pcloudUpDone_,pcloudUpCancel_,pcUpsCleanup_,pcloudOn_};', ctx);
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
assert.equal(s1.folder, '/PROJECTS/2026/1120_magyar_dermatologiai_nagygyules/short_video');   // <év>/<hónapnap>_<projekt>/<kategória>
assert.ok(!JSON.stringify(s1).includes('"TOK"'), 'a böngésző nem kapja meg a teljes hozzáférésű tokent');

// a böngésző feltöltött az átmeneti mappába → a fő kapcsolat áthelyezi a projektmappába, átnevezi, link
const stg = fsys[s1.folderid], proj = fsys[Object.keys(fsys).map(Number).find(k => fsys[k].name === 'short_video')];   // a kategória mappája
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

// automatikus mappák (Ervin, 2026-12-11): új projektnél a fő mappa + kártyakategóriánként egy almappa; átnevezéskor a mappa követi
{ const yr = fsys[Object.keys(fsys).map(Number).find(k => fsys[k].name === '2026')];
  const P = { id: 'p9', name: 'Új Konferencia', date: '2026-12-20', status: 'tervezes', createdAt: '2026-12-11 20:00',
    videos: JSON.stringify([{ id: 'short60-1', k: 'short60', name: 'Short videó (40–60 mp) 1' }, { id: 'short60-2', k: 'short60', name: 'Short videó (40–60 mp) 2' }, { id: 'aftermovie-1', k: 'aftermovie', name: 'Aftermovie' }, { id: 'foto-1', k: 'foto', name: 'Fotók' }]) };
  const ra = ctx.readAll_; ctx.readAll_ = t => (t === 'projects' ? [P] : ra(t)); ctx.parseVideos_ = v => (typeof v === 'string' ? JSON.parse(v) : v || []);
  assert.equal(A.pcCat_('Short videó (40–60 mp) 2'), 'short_video'); assert.equal(A.pcCat_('Aftermovie'), 'aftermovie'); assert.equal(A.pcCat_('Interjú 3'), 'interju');
  assert.equal(A.pcProjEnsure_('p9', 1), 1);
  let pf = yr.contents.find(c => c.name === '1220_uj_konferencia'); assert.ok(pf, 'a fő mappa elkészült');
  assert.deepEqual(pf.contents.filter(c => c.isfolder).map(c => c.name).sort(), ['aftermovie', 'short_video'], 'kategóriánként egy mappa (a fotónak nem)');
  P.videos = JSON.stringify(JSON.parse(P.videos).concat([{ id: 'interju-1', k: 'interju', name: 'Interjú' }])); P.name = 'Új Konferencia 2027';
  A.pcProjEnsure_('p9', 0);
  assert.ok(!yr.contents.some(c => c.name === '1220_uj_konferencia') && yr.contents.find(c => c.name === '1220_uj_konferencia_2027') === pf, 'átnevezéskor ugyanaz a mappa kap új nevet');
  assert.ok(pf.contents.some(c => c.name === 'interju'), 'új kategória → új mappa');
  ctx.pcLinkPut_ = () => {}; ctx.readAll_ = t => (t === 'projects' ? [] : ra(t));
  assert.equal(A.pcProjDirDelete_('Új Konferencia 2027', '2026-12-20', 'p9'), 1); assert.ok(!yr.contents.includes(pf), 'törléskor a projekt mappája a kukába kerül');
  ctx.readAll_ = t => (t === 'projects' ? [P] : ra(t));
  const P2 = { id: 'p8', name: 'Régi projekt', date: '2026-10-01', status: 'utomunka', createdAt: '2026-10-01 10:00', videos: '[]' };
  ctx.readAll_ = t => (t === 'projects' ? [P2] : ra(t));
  assert.equal(A.pcProjEnsure_('p8', 0), 0); assert.ok(!yr.contents.some(c => c.name === '1001_regi_projekt'), 'régi projektnek nem készül utólag új mappa');
  ctx.readAll_ = ra; }

// egyszeri rendrakás (Ervin, 2026-12-11): a dátum nélküli „jegvarazs” mappa hónapnap almappái a szabályos projektmappákba; régi futó projektek fő mappát kapnak
{ const yr = fsys[Object.keys(fsys).map(Number).find(k => fsys[k].name === '2026')];
  const mk = (par, name) => { const f = { folderid: nextId++, name: name, isfolder: true, contents: [], parentfolderid: par.folderid }; par.contents.push(f); fsys[f.folderid] = f; return f; };
  const fl = (par, name, size) => { const f = { fileid: nextId++, name: name, size: size || 10, isfolder: false, parentfolderid: par.folderid }; par.contents.push(f); return f; };
  const jeg = mk(yr, 'jegvarazs'), kesz = mk(jeg, 'kesz'), d0619 = mk(kesz, '0619'), d1106 = mk(kesz, '1106'), d1123 = mk(kesz, '1123'), nyers = mk(jeg, 'nyers'), d0301 = mk(kesz, '0301'), n0619 = mk(nyers, '0619');
  const fInt = fl(d0619, 'interju.mp4'), fSh = fl(d0619, 'short.mp4'), fJpg = fl(d0619, 'borito.jpg'), fCard = fl(d0619, 'valami.mp4');
  const old = mk(d1106, 'short_video_1'), fOld = fl(old, 'short_video_1.mp4'), f1123 = fl(d1123, 'short.mp4'), fMar = fl(d0301, 'x.mp4'), fRaw = fl(n0619, 'A001.mov');
  const ex = mk(yr, '1106_jegvarazs_klima_november'), fEx = fl(ex, 'masik.mp4');   // a szabályos nevű mappa már megvolt (pl. linkhez) – összefésülendő
  const J1 = { id: 'j1', name: 'Jégvarázs klíma június', client: 'Jégvarázs Kft.', date: '2026-06-19', status: 'atadva', videos: JSON.stringify([{ id: 'a', k: 'interju', name: 'Interjú' }, { id: 'b', k: 'short60', name: 'Short videó (40–60 mp) 1', link: 'https://u.pcloud.link/publink/show?code=PUB' + fCard.fileid }]) };
  const J2 = { id: 'j2', name: 'Jégvarázs klíma november', client: 'Jégvarázs Kft.', date: '2026-11-06', endDate: '2026-11-20', days: JSON.stringify([{ d: '2026-11-20' }]), status: 'utomunka', videos: JSON.stringify([{ id: 'c', k: 'short60', name: 'Short videó (40–60 mp) 1' }]) };
  const R1 = { id: 'r1', name: 'Régi futó', date: '2026-10-10', status: 'utomunka', videos: '[]' }, R2 = { id: 'r2', name: 'Régi kész', date: '2026-09-10', status: 'atadva', videos: '[]' };
  const ra = ctx.readAll_; ctx.readAll_ = t => (t === 'projects' ? [J1, J2, R1, R2] : ra(t)); ctx.dbOn_ = () => false; ctx.pcLinkGet_ = () => null;
  props.PCLOUD_TOKEN = JSON.stringify({ tok: 'TOK', host: 'eapi.pcloud.com' });
  assert.equal(A.pcMigOnce_(), 1); assert.equal(A.pcMigOnce_(), 0, 'csak egyszer fut');
  const pj = yr.contents.find(c => c.name === '0619_jegvarazs_klima_junius'); assert.ok(pj === d0619, 'a kész videók mappája lett a fő mappa (a linkjei megmaradnak)');
  const sub = (f, n) => f.contents.find(c => c.isfolder && c.name === n);
  assert.ok(sub(pj, 'interju').contents.includes(fInt) && sub(pj, 'short_video').contents.includes(fSh), 'fájlnév szerint a kategóriába');
  assert.ok(sub(pj, 'short_video').contents.includes(fCard) && fCard.name === '0619_jegvarazs_klima_junius_short_video_1.mp4', 'a kártya linkje szerint + szabályos név');
  assert.ok(pj.contents.includes(fJpg), 'nem videó: marad a fő mappában');
  assert.ok(sub(pj, 'raw_footage').contents.includes(fRaw), 'a nyersanyag a raw_footage mappába');
  const p2 = yr.contents.find(c => c.name === '1106_jegvarazs_klima_november'); assert.ok(p2 === d1106 && !fsys[ex.folderid], 'a már meglévő szabályos mappa tartalma átkerült, az üres mappa törölve');
  assert.ok(sub(p2, 'short_video').contents.includes(fEx) && sub(p2, 'short_video').contents.includes(fOld) && !sub(p2, 'short_video_1'), 'a régi videónkénti mappa a kategóriába olvadt');
  assert.ok(!fsys[jeg.folderid] && !fsys[kesz.folderid] && !fsys[nyers.folderid] && fsys[d0301.folderid].name === '0301_jegvarazs_klima', 'a projekt nélküli dátumos mappa szabályos nevet kap, a kiürült mappák törlődnek');
  assert.ok(sub(p2, 'short_video').contents.includes(f1123), 'a projekt másik forgatási napjának videója is a projekt mappájába került');
  assert.ok(yr.contents.some(c => c.name === '1010_regi_futo') && !yr.contents.some(c => c.name === '0910_regi_kesz'), 'futó régi projekt fő mappát kap, a kész nem');
  const rep = JSON.parse(Object.keys(props).filter(k => /^PC_MIGREP_\d/.test(k)).sort().map(k => props[k]).join(''));
  assert.ok(rep.mig.left.some(x => /0301_jegvarazs_klima \(nincs hozzá projekt/.test(x)) && rep.backfill.length === 1 && !rep.err.length, JSON.stringify(rep));
  // 2. kör: a projekt nélküli dátumos mappa is szabályos nevet kap; kézi + automatikus mappa összefésülése; formátum-mappák a kategóriába
  const neg = mk(p2, 'negyzet'), fNeg = fl(neg, 'n1.mp4');
  const VS = { id: 'vs', name: 'Vegan Summit 2026', date: '2026-11-07', status: 'utomunka', videos: JSON.stringify([{ id: 'a', k: 'aftermovie', name: 'Aftermovie' }, { id: 's', k: 'short60', name: 'Short videó (40–60 mp) 3' }]) };
  const hand = mk(yr, '1107_vegan_summit'), hk = mk(hand, 'kesz'), hAm = mk(hk, 'aftermovie'), fAm = fl(hAm, 'am.mp4'), hSh = mk(hk, 'shortok'), fS1 = fl(hSh, 's1.mp4'), hNy = mk(hand, 'nyers'), fNy = fl(hNy, 'C1.mov');
  const auto = mk(yr, '1107_vegan_summit_2026'), aS3 = mk(auto, 'short_video_3'), fS3 = fl(aS3, 'short_video_3.mp4');
  props.PCLOUD_PROJ = JSON.stringify(Object.assign(JSON.parse(props.PCLOUD_PROJ), { vs: { f: auto.folderid, s: '' } }));
  ctx.readAll_ = t => (t === 'projects' ? [J1, J2, R1, R2, VS] : ra(t));
  assert.equal(A.pcMigOnce2_(), 1); assert.equal(A.pcMigOnce2_(), 0);
  const pm = yr.contents.find(c => c.name === '0301_jegvarazs_klima'); assert.ok(pm === d0301 && pm.contents.includes(fMar), 'projekt nélküli dátumos mappa: szabályos név');
    assert.ok(sub(sub(p2, 'short_video'), 'negyzet') === neg && neg.contents.includes(fNeg), 'formátum-mappa a (egyetlen) kategória mappájába');
  const vs = yr.contents.find(c => c.name === '1107_vegan_summit_2026'); assert.ok(vs === hand && !fsys[auto.folderid] && !yr.contents.includes(auto), 'a kézi mappa maradt meg (szabályos néven), az app üres mappája törölve');
  assert.ok(sub(vs, 'aftermovie').contents.includes(fAm) && sub(vs, 'short_video').contents.includes(fS1) && sub(vs, 'short_video').contents.includes(fS3), 'kategóriák összefésülve');
  assert.ok(sub(vs, 'raw_footage').contents.includes(fNy) && !sub(vs, 'kesz') && !sub(vs, 'nyers') && !sub(vs, 'short_video_3'), 'kesz/nyers/short_video_3 feloldva');
  assert.equal(JSON.parse(props.PCLOUD_PROJ).vs.f, hand.folderid);
  // 5. kör: ügyfélszintű gyűjtőmappa (ppkonferencia) szétbontása – a megosztott mappa marad meg
  const pp = mk(yr, 'ppkonferencia'), p0909 = mk(pp, '0909'), f09 = fl(p0909, 'a.mp4'), p1203 = mk(pp, '1203_Üzleti_energia_workshop'), f12 = fl(p1203, 'b.mp4'), pEl = mk(pp, 'eloadasok'), fEl = fl(pEl, 'eloadas.mp4'), p1028 = mk(pp, '1028');
  const W = { id: 'w', name: 'Üzleti energia workshop', client: 'PP Kft.', date: '2026-12-03', status: 'utomunka', videos: '[]' }, X = { id: 'x', name: 'PP őszi konferencia', client: 'PP Kft.', date: '2026-09-09', status: 'atadva', videos: '[]' };
  const wA = mk(yr, '1203_uzleti_energia_workshop'), fWA = fl(wA, 'c.mp4');
  props.PCLOUD_PROJ = JSON.stringify(Object.assign(JSON.parse(props.PCLOUD_PROJ), { w: { f: wA.folderid, s: '' } }));
  ctx.__links = [p1203.folderid];
  ctx.readAll_ = t => (t === 'projects' ? [J1, J2, R1, R2, VS, W, X] : ra(t));
  assert.equal(A.pcMigOnce5_(), 1); assert.equal(A.pcMigOnce5_(), 0);
  assert.ok(yr.contents.find(c => c.name === '1203_uzleti_energia_workshop') === p1203 && p1203.contents.includes(fWA) && !fsys[wA.folderid], 'a megosztott (linkes) mappa marad, az app mappája beleolvad');
  assert.equal(JSON.parse(props.PCLOUD_PROJ).w.f, p1203.folderid);
  assert.ok(yr.contents.find(c => c.name === '0909_pp_oszi_konferencia') === p0909 && p0909.contents.includes(f09), 'dátum szerint a projekthez');
  assert.ok(yr.contents.find(c => c.name === '1028_ppkonferencia') === p1028, 'projekt nélkül is szabályos név');
  assert.ok(yr.contents.includes(pp) && pp.contents.length === 1 && pp.contents[0] === pEl, 'a nem dátumos almappa a helyén, a gyűjtőmappa megmarad');
  ctx.__links = [];
  // 6. kör: mindkét oldalon megosztott → almappaként; hasonló nevű kézi mappa (szavak 3/4-e) összefésülve
  const pB = mk(pp, '1210_Zaro est'), fB = fl(pB, 'z.mp4'); const Z = { id: 'z', name: 'Záró est', client: 'PP Kft.', date: '2026-12-10', status: 'utomunka', videos: '[]' };
  const zA = mk(yr, '1210_zaro_est'); props.PCLOUD_PROJ = JSON.stringify(Object.assign(JSON.parse(props.PCLOUD_PROJ), { z: { f: zA.folderid, s: '' } }));
  const G = { id: 'g', name: 'V. görög családi nap', date: '2026-05-09', status: 'atadva', videos: '[]' }, gA = mk(yr, '0509_v_gorog_csaladi_nap'), gH = mk(yr, '0509_otodik_gorog_csaladi_nap.mp4'), fG = fl(gH, 'g.mp4');
  props.PCLOUD_PROJ = JSON.stringify(Object.assign(JSON.parse(props.PCLOUD_PROJ), { g: { f: gA.folderid, s: '' } }));
  ctx.__links = [pB.folderid, zA.folderid]; ctx.readAll_ = t => (t === 'projects' ? [J1, J2, R1, R2, VS, W, X, Z, G] : ra(t));
  assert.equal(A.pcMigOnce6_(), 1);
  assert.ok(zA.contents.includes(pB) && pB.contents.includes(fB), 'mindkettő megosztott: almappaként a projekt mappájában');
  const gk = yr.contents.filter(c => /^0509_/.test(c.name)); assert.ok(gk.length === 1 && gk[0] === gH && gH.name === '0509_v_gorog_csaladi_nap' && gH.contents.includes(fG), 'hasonló nevű kézi mappa összefésülve');
  // 7. kör: a nem dátumos gyűjtőben (eloadasok) lévő dátumos eseménymappák is kikerülnek; a megosztott marad megosztva (ugyanaz a mappa)
  const eS = mk(pEl, '0909_START! Indulnak az EU-pályázatok!'), fE = fl(eS, 'e.mp4'), e17 = mk(pEl, '0917');
  ctx.__links = [eS.folderid];
  assert.equal(A.pcMigOnce7_(), 1);
  assert.ok(yr.contents.find(c => c.name === '0909_start_indulnak_az_eu_palyazatok') === eS && eS.contents.includes(fE), 'a megosztott eseménymappa maga került ki (a link marad)');
  assert.ok(yr.contents.find(c => c.name === '0917_ppkonferencia') === e17, 'projekt nélkül is szabályos név');
  assert.ok(pEl.contents.length === 1 && pEl.contents[0] === fEl && pp.contents[0] === pEl, 'a nem dátumos tartalom marad, a gyűjtő csak üresen törlődne');
  // 8. kör: mlinarik_marton – nyersanyag-mappa a projekt raw_footage-ába, a dátum nélküli „image_film_2026_edit” a 0513_image_film eseményhez, a „shorts” marad
  const ml = mk(yr, 'mlinarik_marton'), mAi = mk(ml, '0427_ai_nyers'), fAi = fl(mAi, 'r.mov'), mIf = mk(ml, '0513_image_film'), mEd = mk(ml, 'image_film_2026_edit'), fEd = fl(mEd, 'ed.mp4'), mSh = mk(ml, 'shorts'), fSh2 = fl(mSh, 's.mp4');
  const M1 = { id: 'm1', name: 'AI konferencia', client: 'Mlinarik Márton', date: '2026-04-27', status: 'atadva', videos: '[]' };
  ctx.__links = [mAi.folderid, mIf.folderid]; const ra2 = ctx.readAll_; ctx.readAll_ = t => (t === 'projects' ? ra2(t).concat([M1]) : ra2(t));
  assert.equal(A.pcMigOnce8_(), 1);
  const ai = yr.contents.find(c => c.name === '0427_ai_konferencia'); assert.ok(ai && sub(ai, 'raw_footage') === mAi && mAi.contents.includes(fAi), 'a nyersanyag-mappa maga lett a projekt raw_footage mappája');
  assert.ok(yr.contents.find(c => c.name === '0513_image_film') === mIf && mIf.contents.includes(mEd), 'a dátum nélküli edit mappa az eseményéhez került');
  assert.ok(ml.contents.length === 1 && ml.contents[0] === mSh, 'a nem egyértelmű mappa marad');
  // 9. kör: a kukából visszaállítás; shorts → 0415; fájlt tartalmazó mappát a projekt törlése sem tesz a kukába
  const pod = { folderid: nextId++, name: 'podcast', isfolder: true, contents: [], parentfolderid: ml.folderid }; fsys[pod.folderid] = pod; ctx.__trash = [pod];
  const M2 = { id: 'm2', name: 'Mlinarik forgatás', client: 'Mlinarik Márton', date: '2026-04-15', status: 'atadva', videos: '[]' }; ctx.readAll_ = t => (t === 'projects' ? ra2(t).concat([M1, M2]) : ra2(t));
  assert.equal(A.pcMigOnce9_(), 1);
  assert.ok(ml.contents.includes(pod) && !ctx.__trash.length, 'a kukából visszaállítva az eredeti helyére');
  const f15 = yr.contents.find(c => c.name === '0415_mlinarik_forgatas'); assert.ok(f15 && sub(f15, 'short_video') === mSh && mSh.contents.includes(fSh2), 'shorts → a 04-15-i forgatás short_video mappája');
  const keepF = mk(yr, '0101_torolt'), kf = fl(mk(keepF, 'sub'), 'x.mp4'); props.PCLOUD_PROJ = JSON.stringify(Object.assign(JSON.parse(props.PCLOUD_PROJ), { del1: { f: keepF.folderid, s: '' } }));
  assert.equal(A.pcProjDirDelete_x('Törölt', '2026-01-01', 'del1'), 0); assert.ok(yr.contents.includes(keepF), 'fájlt tartalmazó mappa nem kerül kukába');
  // 10. kör (2026-12-19, Synlab): a projekt átnevezése után illővé vált / később készült kézi, megosztott mappa összefésülése; a linkes mappa marad
  const SY = { id: 'sy', name: 'Synlab Vegan Summit 2026', date: '2026-11-14', status: 'utomunka', videos: JSON.stringify([{ id: 'a', k: 'aftermovie', name: 'Aftermovie' }, { id: 's1', k: 'short', name: 'Short videó 1' }, { id: 's2', k: 'short', name: 'Short videó 2' }]) };
  const syH = mk(yr, '1114_synlab'), fSyH = fl(syH, 'aftermovie_v1.mp4'), syA = mk(yr, '1114_synlab_vegan_summit_2026'), syAs = mk(syA, 'short_video'), fSyS = fl(syAs, 's1.mp4'); mk(syA, 'aftermovie');
  const KI = { id: 'ki', name: 'Kiállítás 2026', date: '2026-11-21', status: 'utomunka', videos: '[]' }, kiH = mk(yr, '1121_kiallitas'), fKiH = fl(kiH, 'k.mp4'), kiA = mk(yr, '1121_kiallitas_2026'), fKiA = fl(kiA, 'k2.mp4');
  props.PCLOUD_PROJ = JSON.stringify(Object.assign(JSON.parse(props.PCLOUD_PROJ), { sy: { f: syA.folderid, s: '' }, ki: { f: kiA.folderid, s: '' } }));
  ctx.__links = [syH.folderid, kiH.folderid, kiA.folderid]; ctx.readAll_ = t => (t === 'projects' ? ra2(t).concat([M1, M2, SY, KI]) : ra2(t));
  assert.ok(A.pcMigOnce10_() > 0); assert.equal(A.pcMigOnce10_(), 0, 'csak egyszer fut');
  const sy = yr.contents.filter(c => /^1114_/.test(c.name)); assert.ok(sy.length === 1 && sy[0] === syH && syH.name === '1114_synlab_vegan_summit_2026' && !fsys[syA.folderid], 'egy mappa: a megosztott kézi mappa, szabályos néven');
  assert.ok(sub(syH, 'short_video').contents.includes(fSyS) && sub(syH, 'aftermovie').contents.includes(fSyH), 'a tartalom összefésülve, a lazán heverő videó a kategóriájába');
  assert.equal(JSON.parse(props.PCLOUD_PROJ).sy.f, syH.folderid);
  const ki = yr.contents.filter(c => /^1121_/.test(c.name)); assert.ok(ki.length === 1 && ki[0] === kiA && kiA.contents.includes(kiH) && kiH.contents.includes(fKiH) && kiA.contents.includes(fKiA), 'mindkettő megosztott: a kézi almappaként, a linkje ugyanazt mutatja');
  assert.ok(A.pcMigOnce11_() > 0); assert.equal(A.pcMigOnce11_(), 0, 'a 11. kör is csak egyszer');
  assert.ok(yr.contents.filter(c => /^1114_/.test(c.name)).length === 1, 'újrafuttatva sem változik');
  // 12. kör: egy napon több hasonló nevű projekt; a nyilvántartott (megosztott) kézi mappa kapja meg a szabályos nevet, amit eddig a másik mappa foglalt
  const S2 = { id: 's2', name: 'Synlab Vegan Summit 2026', date: '2026-11-28', status: 'utomunka', videos: '[]' }, NF = { id: 'nf', name: 'Napfényes Gyógyközpont Vegan Summit 2026', date: '2026-11-28', status: 'utomunka', videos: '[]' };
  const s2H = mk(yr, '1128_synlab'), fs2H = fl(s2H, 'a.mp4'), s2A = mk(yr, '1128_synlab_vegan_summit_2026'), fs2A = fl(s2A, 'b.mp4'), nfA = mk(yr, '1128_napfenyes_gyogykozpont_vegan_summit_2026'), fNf = fl(nfA, 'n.mp4');
  props.PCLOUD_PROJ = JSON.stringify(Object.assign(JSON.parse(props.PCLOUD_PROJ), { s2: { f: s2H.folderid, s: '' }, nf: { f: nfA.folderid, s: '' } }));
  ctx.__links = [s2H.folderid]; ctx.readAll_ = t => (t === 'projects' ? ra2(t).concat([M1, M2, SY, KI, S2, NF]) : ra2(t));
  assert.ok(A.pcMigOnce12_() > 0);
  const s2 = yr.contents.filter(c => /^1128_synlab/.test(c.name)); assert.ok(s2.length === 1 && s2[0] === s2H && s2H.name === '1128_synlab_vegan_summit_2026' && s2H.contents.includes(fs2A) && s2H.contents.includes(fs2H), JSON.stringify(s2.map(x => x.name)));
  assert.ok(yr.contents.includes(nfA) && nfA.contents.includes(fNf) && nfA.contents.length === 1, 'a másik projekt mappája érintetlen');
  // 14. kör: célzott Synlab-összevonás név alapján
  const SL = { id: 'sl', name: 'Synlab Vegan Summit 2026', date: '2026-11-07', status: 'atadva', videos: '[]' };
  const slH = mk(yr, '1107_synlab'), l1 = fl(slH, '1107_synlab_short_2.mp4', 80), l2 = fl(slH, 'synlab_3_v1.mp4', 54), l3 = fl(slH, 'synlab_short_1.mp4', 53);
  const slA = mk(yr, '1107_synlab_vegan_summit_2026'), slAs = mk(slA, 'short_video'), l4 = fl(slAs, '1107_synlab_short_2.mp4', 80), vsE = mk(yr, '1107_vegan_summit_x'), fVs = fl(vsE, 'am.mp4');
  ctx.__links = [slH.folderid]; ctx.readAll_ = t => (t === 'projects' ? ra2(t).concat([SL]) : ra2(t));
  assert.equal(A.pcMigOnce14_(), 1); assert.equal(A.pcMigOnce14_(), 0);
  const slF = yr.contents.filter(c => /^1107_synlab/.test(c.name)); assert.ok(slF.length === 1 && slF[0] === slH && slH.name === '1107_synlab_vegan_summit_2026', JSON.stringify(slF.map(x => x.name)));
  const slSv = sub(slH, 'short_video'); assert.ok(slSv && slSv.contents.includes(l2) && slSv.contents.includes(l3) && slSv.contents.filter(c => c.name === '1107_synlab_short_2.mp4').length === 1 && slH.contents.length === 1, JSON.stringify(slH.contents.map(c => c.name)));
  assert.ok(yr.contents.includes(vsE) && vsE.contents.includes(fVs), 'a rendezvény mappája érintetlen'); assert.equal(JSON.parse(props.PCLOUD_PROJ).sl.f, slH.folderid);
  ctx.readAll_ = ra2;
  ctx.__links = [];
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
