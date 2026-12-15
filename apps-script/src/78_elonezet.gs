/* ===== Könnyített ügyfél-előnézet a nagy videófájlokhoz (Ervin, 2026-12-15) =====
   Gond: a vágó a végleges minőségben (pl. 349 MB, ~20 Mbit/s) tölti fel a videót, az ügyfélnél mobilneten / gyengébb wifin akad és lassan tölt be.
   A pCloud a nyilvános linkhez nem ad kisebb változatot (a HLS-t csak a saját oldalán, a néző IP-jéhez kötve), a vágó pedig ne dolgozzon pluszban.
   Megoldás: egy GitHub-munkafolyamat (.github/workflows/elonezet.yml, 5 percenként) innen elkéri a teendőket, letölti a nyilvános linkről a videót,
   ha a bitrátája magas, kb. 6 Mbit/s-os, legfeljebb 1080p-s, gyorsan induló (faststart) előnézetet készít belőle, és a feltöltő alkalmazás (csak az
   átmeneti mappához hozzáférő) tokenjével visszatölti. Itt a fő kapcsolat a videó mappájának „elonezet” almappájába teszi, és megosztó linket készít.
   A jóváhagyó oldal ezt játssza le; a letöltés gomb továbbra is az eredeti fájlt adja.
   Hitelesítés: a munkafolyamat GitHub OIDC-tokent küld (titok nélkül); az aláírást a Vercel /api/ghoidc ellenőrzi (a repó és a munkafolyamat neve kötött).
   Állapot videólinkenként a „pv:<kulcs>” szkripttulajdonságban: fut / kesz (pl: link) / skip (nem kell) / hiba (n: próbálkozások). */
const PV_PREFIX_ = 'pv:', PV_STATES_ = ['vagasra', 'vagas', 'ellen', 'leadva'], PV_MAX_TRY_ = 3, PV_RUN_MS_ = 3 * 3600 * 1000;
const PV_OIDC_URL_ = 'https://projekttervezo.lumosmotion.hu/api/ghoidc';
function pvKey_(link) { return sha256hex_(String(link || '').trim()).slice(0, 24); }
function pvGet_(link) { if (!link) return null; try { return JSON.parse(PropertiesService.getScriptProperties().getProperty(PV_PREFIX_ + pvKey_(link)) || 'null'); } catch (e) { return null; } }
function pvPut_(key, o) { const P = PropertiesService.getScriptProperties(); if (o) P.setProperty(PV_PREFIX_ + key, JSON.stringify(o)); else P.deleteProperty(PV_PREFIX_ + key); }
/** a jóváhagyó oldalnak: a kész előnézet linkje ('' ha nincs) */
function pvLinkOf_(link) { const r = pvGet_(link); return r && r.st === 'kesz' && r.pl ? String(r.pl) : ''; }
function pvIsPcloud_(link) { return /pcloud\.link\/publink\/show\?code=[\w-]+/i.test(String(link || '')); }
/** a GitHub-munkafolyamat OIDC-tokenjének ellenőrzése (a Vercel végpont nézi az aláírást és a repót / munkafolyamatot) */
function pvAuth_(jwt) {
  if (!jwt || String(jwt).length < 100) throw new Error('FORBIDDEN');
  const r = UrlFetchApp.fetch(PV_OIDC_URL_, { method: 'post', contentType: 'application/json', payload: JSON.stringify({ jwt: String(jwt) }), muteHttpExceptions: true });
  let j = null; try { j = JSON.parse(r.getContentText() || '{}'); } catch (e) { }
  if (r.getResponseCode() !== 200 || !j || !j.ok) throw new Error('FORBIDDEN');
  return j;
}
/** Teendők a munkafolyamatnak: a még előnézet nélküli, pCloudon lévő, vágás alatt / ellenőrzésre / ügyfélnek kiküldött videók (legfeljebb 2). */
function pvJobs_(jwt) {
  pvAuth_(jwt);
  if (!pcTok_() || !pcUpTok_()) return { jobs: [], off: 1 };
  const jobs = [], now = Date.now(), seen = {};
  readAll_('projects').filter(p => ['lemondva', 'atadva'].indexOf(String(p.status || '')) < 0).forEach(p => {
    if (jobs.length >= 2) return;
    parseVideos_(p.videos).forEach(v => {
      if (jobs.length >= 2 || v.k === 'foto' || PV_STATES_.indexOf(v.st) < 0 || !pvIsPcloud_(v.link)) return;
      const key = pvKey_(v.link); if (seen[key]) return; seen[key] = 1;
      const r = pvGet_(v.link);
      if (r && (r.st === 'kesz' || r.st === 'skip')) return;
      if (r && r.st === 'fut' && now - Number(r.t || 0) < PV_RUN_MS_) return;
      if (r && r.st === 'hiba' && (Number(r.n) || 0) >= PV_MAX_TRY_) return;
      jobs.push({ key: key, pid: p.id, vid: v.id, link: String(v.link), name: String(v.name || '') });
    });
  });
  if (!jobs.length) return { jobs: [] };
  const ut = pcUpTok_(), sd = pcUpDir_();
  return { jobs: jobs.map(j => {
    const r0 = pvGet_(j.link) || {};
    pvPut_(j.key, { st: 'fut', t: now, n: Number(r0.n) || 0, pid: j.pid, vid: j.vid, link: j.link });
    return { key: j.key, link: j.link, name: j.name, up: { url: 'https://' + ut.host + '/uploadfile', token: ut.tok, folderid: sd, filename: 'pv_' + j.key + '.mp4' } };
  }) };
}
/** A munkafolyamat jelentése: a: {key, skip, err, fileid, size, info} */
function pvDone_(jwt, a) {
  pvAuth_(jwt); a = a || {};
  const key = String(a.key || '').replace(/[^a-f0-9]/g, '').slice(0, 24), P = PropertiesService.getScriptProperties();
  let r = null; try { r = JSON.parse(P.getProperty(PV_PREFIX_ + key) || 'null'); } catch (e) { }
  if (!key || !r) throw new Error('Ismeretlen előnézet-feladat.');
  const info = String(a.info || '').slice(0, 200);
  if (a.skip) { pvPut_(key, { st: 'skip', t: Date.now(), link: r.link, info: info }); return { ok: true }; }
  if (a.err) { pvPut_(key, { st: 'hiba', t: Date.now(), n: (Number(r.n) || 0) + 1, pid: r.pid, vid: r.vid, link: r.link, err: String(a.err).slice(0, 300) }); return { ok: true }; }
  const sd = pcUpDir_(), fid0 = Number(a.fileid) || 0, name = 'pv_' + key + '.mp4';
  let f = null;
  if (fid0) { try { const m = pcApi_('stat', { fileid: fid0 }).metadata || {}; if (Number(m.parentfolderid) === Number(sd)) f = m; } catch (e) { } }
  if (!f) (pcApi_('listfolder', { folderid: sd }).metadata.contents || []).forEach(c => { if (!c.isfolder && String(c.name) === name) f = c; });
  if (!f) throw new Error('Az előnézet nem látszik a pCloudon.');
  const p = readAll_('projects').find(x => x.id === r.pid), v = p ? parseVideos_(p.videos).find(x => x.id === r.vid) : null;
  let dir = sd, toname = name;
  if (p && v) { try { dir = pcFolder_(pcProjDir_(p) + '/' + pcCat_(v.name) + '/elonezet'); toname = pcFileBase_(p, v.name) + '_elonezet_' + key.slice(0, 6) + '.mp4'; } catch (e) { dir = sd; } }
  if (Number(dir) !== Number(sd) || String(f.name) !== toname) { try { pcApi_('renamefile', { fileid: f.fileid, tofolderid: dir, toname: toname }); } catch (e) { Logger.log('Előnézet áthelyezése: ' + e); } }
  const pub = pcApi_('getfilepublink', { fileid: f.fileid }), tk = pcTok_();
  pvPut_(key, { st: 'kesz', t: Date.now(), pl: pcPubUrl_(tk.host, pub.code), fid: Number(f.fileid) || 0, link: r.link, info: info });
  try { logEvent_({ name: 'Előnézet-készítő' }, 'Könnyített előnézet elkészült', p ? String(p.name || '') : '', (v ? String(v.name || '') : '') + (info ? ' · ' + info : '')); } catch (e) { }
  return { ok: true };
}
