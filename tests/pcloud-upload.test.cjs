/* Közvetlen pCloud-feltöltés (77_pcloud.gs): egy kitalált pCloud-szerverrel végigjátsszuk a folyamatot –
   jogosultság, mappa, feltöltőlink, a feltöltött fájl megtalálása, szabályos név (v2, v3…), nyilvános link, takarítás –
   és hogy a céges token sosem kerül a böngészőnek szóló válaszba. */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert'), crypto = require('crypto');
const src = fs.readFileSync(path.join(__dirname, '..', 'apps-script', 'src', '77_pcloud.gs'), 'utf8');

const props = {}, cache = {}, calls = [];
let nextId = 100; const fsys = { 0: { folderid: 0, name: '/', isfolder: true, contents: [] } };
const T0 = Date.now();
function pc(method, p) {
  calls.push([method, p]);
  if (p.access_token !== 'TOK') return { result: 2094, error: 'Invalid access_token.' };
  if (method === 'userinfo') return { result: 0, email: 'info@example.com', quota: 2e12, usedquota: 1e12 };
  if (method === 'createfolderifnotexists') { const par = fsys[p.folderid]; let f = par.contents.find(c => c.isfolder && c.name === p.name);
    if (!f) { f = { folderid: nextId++, name: p.name, isfolder: true, contents: [], parentfolderid: Number(p.folderid) }; par.contents.push(f); fsys[f.folderid] = f; } return { result: 0, metadata: { folderid: f.folderid } }; }
  if (method === 'createuploadlink') { assert.equal(p.maxfiles, '1'); assert.ok(Number(p.expire) > T0 / 1000); return { result: 0, uploadlinkid: 77, code: 'UPCODE' + nextId++ }; }
  if (method === 'listfolder') return { result: 0, metadata: fsys[p.folderid] };
  if (method === 'renamefile') { let f, from; Object.values(fsys).forEach(d => d.contents.forEach(c => { if (c.fileid === Number(p.fileid)) { f = c; from = d; } }));
    from.contents.splice(from.contents.indexOf(f), 1); f.name = p.toname; f.parentfolderid = Number(p.tofolderid); fsys[p.tofolderid].contents.push(f); return { result: 0, metadata: f }; }
  if (method === 'getfilepublink') return { result: 0, code: 'PUB' + p.fileid };
  if (method === 'deleteuploadlink') return { result: 0 };
  return { result: 9999, error: 'ismeretlen: ' + method };
}
const ctx = {
  console, JSON, Date, Math, Number, String, Object, Array, RegExp, Error,
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = String(v); }, deleteProperty: k => { delete props[k]; } }) },
  CacheService: { getScriptCache: () => ({ get: k => (k in cache ? cache[k] : null), put: (k, v) => { cache[k] = String(v); }, remove: k => { delete cache[k]; } }) },
  UrlFetchApp: { fetch: (url, o) => { const m = /^https:\/\/(e?api\.pcloud\.com)\/(\w+)$/.exec(url); assert.ok(m, 'csak pCloud-hívás: ' + url);
    assert.ok(!/access_token/.test(url), 'a token nem kerülhet URL-be');
    const j = m[2] === 'oauth2_token' ? (o.payload.client_secret === 'SECRET123' && o.payload.code === 'CODE1' ? { result: 0, access_token: 'TOK' } : { result: 2012, error: 'Invalid code' }) : pc(m[2], o.payload);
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
vm.createContext(ctx); vm.runInContext(src + '\n;this.API={pcSlug_,pcloudStatus_,pcloudSet_,pcloudAuthUrl_,pcloudAuthDone_,pcloudUpStart_,pcloudUpDone_,pcloudUpCancel_,pcUpsCleanup_,pcloudOn_};', ctx);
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
assert.equal(A.pcloudOn_(), true);

// jogosultság: az operatőr nem, a vágó igen; csak videófájl
assert.throws(() => A.pcloudUpStart_(op, { projectId: 'p1', id: 'v1', name: 'a.mp4', size: 10 }), /FORBIDDEN/);
assert.throws(() => A.pcloudUpStart_(nora, { projectId: 'p1', id: 'v1', name: 'a.pdf', size: 10 }), /nem videófájl/);
const s1 = A.pcloudUpStart_(nora, { projectId: 'p1', id: 'v1', name: 'Export Final.MP4', size: 5000 });
assert.match(s1.url, /^https:\/\/eapi\.pcloud\.com\/uploadtolink\?code=UPCODE\d+$/);
assert.equal(s1.folder, '/Projektek/2026/1120_magyar_dermatologiai_nagygyules/short_video_3');   // <év>/<hónapnap>_<projekt>/<videó>
assert.ok(!JSON.stringify(s1).includes('TOK'), 'a böngésző nem kapja meg a tokent');

// a böngésző feltöltött (a pCloud a feltöltő nevével almappába tette) → megkeressük, átnevezzük, link
const proj = fsys[Object.keys(fsys).map(Number).find(k => fsys[k].name === 'short_video_3')]   // a videó saját mappája;
assert.throws(() => A.pcloudUpDone_(nora, { up: s1.up }), /PC_NOT_YET/);   // még nem látszik
proj.contents.push({ folderid: 900, name: 'Nóra', isfolder: true, contents: [{ fileid: 501, name: 'Export Final.MP4', size: 5000, created: Math.floor(T0 / 1000), isfolder: false, parentfolderid: 900 }] }); fsys[900] = proj.contents[proj.contents.length - 1];
assert.throws(() => A.pcloudUpDone_(admin.id === 'x' ? admin : { id: 'u-other', name: 'X', role: 'editor' }, { up: s1.up }), /FORBIDDEN/);   // más nem zárhatja le
const d1 = A.pcloudUpDone_(nora, { up: s1.up });
assert.equal(d1.name, 'short_video_3.mp4'); assert.equal(d1.link, 'https://e.pcloud.link/publink/show?code=PUB501');
assert.ok(proj.contents.some(c => c.fileid === 501 && c.name === 'short_video_3.mp4'), 'a projektmappába került, szabályos névvel');
assert.ok(calls.some(c => c[0] === 'deleteuploadlink'), 'a feltöltőlink törölve');
assert.throws(() => A.pcloudUpDone_(nora, { up: s1.up }), /lezárult/);

// javított változat: _v2, majd _v3
for (const [fid, want] of [[502, 'short_video_3_v2.mp4'], [503, 'short_video_3_v3.mp4']]) {
  const s = A.pcloudUpStart_(nora, { projectId: 'p1', id: 'v1', name: 'javitott.mov'.replace('.mov', '.mp4'), size: 7000 + fid });
  proj.contents.push({ fileid: fid, name: 'javitott.mp4', size: 7000 + fid, created: Math.floor(Date.now() / 1000), isfolder: false, parentfolderid: proj.folderid });
  assert.equal(A.pcloudUpDone_(nora, { up: s.up }).name, want);
}

// megszakítás és takarítás
const s4 = A.pcloudUpStart_(nora, { projectId: 'p1', id: 'v1', name: 'x.mp4', size: 1 });
A.pcloudUpCancel_(nora, { up: s4.up }); assert.throws(() => A.pcloudUpDone_(nora, { up: s4.up }), /lezárult/);
const s5 = A.pcloudUpStart_(nora, { projectId: 'p1', id: 'v1', name: 'y.mp4', size: 1 });
const ups = JSON.parse(props.PCLOUD_UPS_PRIVATE); ups[s5.up].t = Date.now() - 30 * 3600e3; props.PCLOUD_UPS_PRIVATE = JSON.stringify(ups);
assert.equal(A.pcUpsCleanup_(), 1); assert.deepEqual(JSON.parse(props.PCLOUD_UPS_PRIVATE), {});

// visszavont token: érthető üzenet
props.PCLOUD_TOKEN = JSON.stringify({ tok: 'BAD', host: 'eapi.pcloud.com' });
assert.throws(() => A.pcloudUpStart_(nora, { projectId: 'p1', id: 'v1', name: 'z.mp4', size: 1 }), /kapcsolat megszakadt/);
const bad = A.pcloudStatus_(true); assert.equal(bad.ok, false);
A.pcloudSet_(admin, { disconnect: true }); assert.equal(A.pcloudOn_(), false);

// a titkos tulajdonságnevek a Neon-tükörből kimaradnak (KV_SECRET_RE_ a 00_alap.gs-ben)
const alap = fs.readFileSync(path.join(__dirname, '..', 'apps-script', 'src', '00_alap.gs'), 'utf8');
const re = new RegExp(/KV_SECRET_RE_ = \/(.+)\/i;/.exec(alap)[1], 'i');
['PCLOUD_TOKEN', 'PCLOUD_APP_SECRET', 'PCLOUD_UPS_PRIVATE'].forEach(k => assert.ok(re.test(k), k + ' titokként kezelendő'));
console.log('PASS pCloud-feltöltés');
