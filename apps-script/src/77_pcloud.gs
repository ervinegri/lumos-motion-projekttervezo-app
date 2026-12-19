/* ===================== pCLOUD: KÖZVETLEN VIDEÓFELTÖLTÉS AZ APPBÓL (2026-12-01) =====================
   A vágó az Átnézésre küldés / linkcsere ablakba húzza a videót; a fájl a böngészőből EGYENESEN a céges pCloudra megy
   (nem az Apps Scripten / Vercelen át – így a több GB-os fájl is átmegy), a céges hozzáférés pedig végig itt, a háttérben marad.
   1) pcloudUpStart: a videó pCloud-mappája (<gyökér>/<év>/<hónapnap>_<projekt>/<videó>/, pl. /Projektek/2026/1202_una_terra/short_1/ – ha nincs, létrehozza) + egyszer használható feltöltőlink
      (createuploadlink: 1 fájl, a fájl méretére korlátozva, 24 óráig él; vele csak feltölteni lehet, olvasni / törölni nem).
   2) a böngésző az uploadtolink végpontra küldi a fájlt (hitelesítés nélkül, csak a link kódjával; nopartial: félbeszakadt fájl nem marad).
   3) pcloudUpDone: megkeresi a feltöltött fájlt, szabályos névre nevezi (kisbetű, szám, _ – pl. short_video_3_v2.mp4),
      nyilvános linket készít (getfilepublink), és törli a feltöltőlinket. A link az ablak link mezőjébe kerül.
   Beállítás (ügyvezető, Beállítások → pCloud): a pCloud „My Apps” alatt regisztrált alkalmazás Client ID / Client secret értéke,
   majd egyszeri jóváhagyás (OAuth 2.0). A kulcsok csak a szkripttulajdonságban vannak (a Neon-tükörbe nem kerülnek: KV_SECRET_RE_). */
const PC_APP_PROP = 'PCLOUD_APP_SECRET', PC_TOK_PROP = 'PCLOUD_TOKEN', PC_UPS_PROP = 'PCLOUD_UPS_PRIVATE', PC_ROOT_PROP = 'PCLOUD_ROOT', PC_INFO_PROP = 'PCLOUD_INFO';
/* Feltöltő alkalmazás (2026-12-02): a pCloud a feltöltőlinket (createuploadlink) OAuth-hozzáféréssel nem engedi (1000: Log in required).
   Ezért egy második, CSAK a saját alkalmazásmappájához hozzáférő („Private app folder”) pCloud-alkalmazás tokenjével tölt fel a böngésző
   közvetlenül (uploadfile) ebbe az átmeneti mappába; a feltöltés után a fő (teljes hozzáférésű) kapcsolat áthelyezi a fájlt a projektmappába,
   szabályos névvel, és megosztó linket készít. A böngésző így soha nem kapja meg a teljes hozzáférést – csak az átmeneti mappáét. */
const PC_UPAPP_PROP = 'PCLOUD_UP_APP_SECRET', PC_UPTOK_PROP = 'PCLOUD_UP_TOKEN', PC_UPDIR_ = 'feltoltes';
function pcUpTok_() { const t = pcJson_(PC_UPTOK_PROP); return t && t.tok && PC_HOSTS_.indexOf(t.host) >= 0 ? t : null; }
const PC_HOSTS_ = ['api.pcloud.com', 'eapi.pcloud.com'], PC_REDIRECT_ = 'https://projekttervezo.lumosmotion.hu/', PC_UP_HOURS_ = 24;
const PC_VID_EXT_ = /\.(mp4|mov|m4v|mxf|avi|mkv|webm|mts|m2ts|wmv|mpg|mpeg|prores)$/i;

function pcJson_(k) { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty(k) || 'null'); } catch (e) { return null; } }
function pcTok_() { const t = pcJson_(PC_TOK_PROP); return t && t.tok && PC_HOSTS_.indexOf(t.host) >= 0 ? t : null; }
/* be van-e kapcsolva (a gyors úton – Vercel – a titkot nem látjuk, csak azt, hogy be van-e állítva) */
function pcloudOn_() {
  /* a vágóknak csak akkor jelenik meg a feltöltő, ha a feltöltő alkalmazás is össze van kapcsolva (különben nem működne – 2026-12-02) */
  try { if (typeof __has === 'function') return !!(__has(PC_TOK_PROP) && __has(PC_UPTOK_PROP)); } catch (e) { }
  try { return !!(pcTok_() && pcUpTok_()); } catch (e) { return false; }
}
/* a projektek mappája a pCloudon: a cég meglévő /PROJECTS mappája (Ervin, 2026-12-03 – korábban tévesen külön /Projektek jött létre) */
const PC_ROOT_DEF_ = '/PROJECTS', PC_OLD_ROOT_ = '/Projektek';
function pcRoot_() { const v = PropertiesService.getScriptProperties().getProperty(PC_ROOT_PROP); return pcPath_(v && pcPath_(v) !== PC_OLD_ROOT_ ? v : PC_ROOT_DEF_); }
/** egyszeri költöztetés: a tévesen létrehozott /Projektek tartalmát (év / projekt / videó mappák) átteszi a /PROJECTS alá, összefésülve a meglévőkkel; az üres régi mappát törli.
    A megosztási linkek (publink) a fájlhoz tartoznak, ezért áthelyezés után is működnek. */
function pcMigrateOldRoot_() {
  const P = PropertiesService.getScriptProperties(); if (P.getProperty('PCLOUD_MIG_ROOT') || pcRoot_() === PC_OLD_ROOT_ || !pcTok_()) return null;
  let old; try { old = pcApi_('listfolder', { path: PC_OLD_ROOT_, recursive: 1 }).metadata; } catch (e) { P.setProperty('PCLOUD_MIG_ROOT', now_() + ' · nincs régi mappa'); return null; }
  let moved = 0;
  const merge = (src, dstPath) => {   // src: mappa-metaadat (gyerekekkel); a tartalmát a dstPath mappába teszi
    const dst = pcFolder_(dstPath), have = {};
    (pcApi_('listfolder', { folderid: dst }).metadata.contents || []).forEach(c => { have[String(c.name)] = c; });
    (src.contents || []).forEach(c => {
      const h = have[String(c.name)];
      if (c.isfolder) { if (h && h.isfolder) merge(c, dstPath + '/' + c.name); else { pcApi_('renamefolder', { folderid: c.folderid, tofolderid: dst }); moved++; } }
      else if (!h) { pcApi_('renamefile', { fileid: c.fileid, tofolderid: dst }); moved++; }
      else { pcApi_('renamefile', { fileid: c.fileid, tofolderid: dst, toname: String(c.name).replace(/(\.[^.]+)?$/, '_regi$1') }); moved++; }   // névütközés: semmi nem íródik felül
    });
  };
  merge(old, pcRoot_());
  const files = m => (m.contents || []).reduce((n, c) => n + (c.isfolder ? files(c) : 1), 0);
  let left = 1; try { left = files(pcApi_('listfolder', { path: PC_OLD_ROOT_, recursive: 1 }).metadata); } catch (e) { }
  if (!left) { try { pcApi_('deletefolderrecursive', { path: PC_OLD_ROOT_ }); } catch (e) { } }   // csak üres (legfeljebb üres almappákat tartalmazó) mappát törlünk
  P.setProperty('PCLOUD_MIG_ROOT', now_() + ' · ' + moved + ' elem áthelyezve');
  try { logEvent_({ name: 'Automatikus', role: 'admin' }, 'pCloud', '', 'A ' + PC_OLD_ROOT_ + ' tartalma áthelyezve ide: ' + pcRoot_() + ' (' + moved + ' elem)'); } catch (e) { }
  return moved;
}
function pcPath_(p) { return '/' + String(p || '').split('/').map(s => s.trim()).filter(Boolean).join('/'); }
/* pCloud-kompatibilis mappanév: a tiltott jelek (/ \ : * ? " < > |) helyett kötőjel */
function pcDirName_(s) { return String(s || '').replace(/[\\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim().slice(0, 120) || 'Projekt'; }
/* a projekt pCloud-mappája: <gyökér>/<év>/<hónap><nap>_<projekt neve kisbetűvel, _-sal> – pl. /Projektek/2026/1202_una_terra (Ervin, 2026-12-02) */
function pcProjDir_(p) { return pcProjDirDef_(p); }
function pcProjDirDef_(p) {
  const d = String(p.date || today_()).slice(0, 10), y = d.slice(0, 4), md = d.slice(5, 7) + d.slice(8, 10);
  const nm = pcSlug_(p.name); return pcRoot_() + '/' + y + '/' + md + '_' + (nm === 'video' && !/vide/i.test(String(p.name || '')) ? 'projekt' : nm);
}
/* ===== Automatikus pCloud-mappák (Ervin, 2026-12-11: „amikor a projekt létrejön, hozza létre a fő mappát; minden videókártya-kategóriának legyen mappája”) =====
   - Új projektnél a fő mappa (<gyökér>/<év>/<hónapnap>_<projekt>) azonnal elkészül; ha a projektet átnevezik / áthelyezik másik napra, a mappa is átnevezésre kerül
     (ugyanaz a mappa marad – a megosztó linkek nem változnak).
   - Minden videókártya kategóriájának saját almappája van: „Short videó 1”, „Short videó 2” → short_video; „Aftermovie” → aftermovie; új kategória → új mappa.
   - A régi (e előtt létrehozott) projekteknél fő mappát nem hozunk létre utólag (sok projektnek kézzel készült, más nevű mappája van) – ha a szabályos nevű mappa megvan, azt kezeljük.
   A projekt → mappa-azonosító és az utolsó állapot a PCLOUD_PROJ szkripttulajdonságban: {projektazonosító: {f: mappaazonosító, s: aláírás}}. */
const PC_PROJ_PROP = 'PCLOUD_PROJ';
const PC_AUTO_FROM_ = '2026-12-11';   // ettől kezdve létrehozott projekteknek az app maga hozza létre a fő mappát
function pcProjRec_() { return pcJson_(PC_PROJ_PROP) || {}; }
function pcProjRecSet_(pid, o) { withLock_(() => { const m = pcProjRec_(); if (o) m[pid] = o; else delete m[pid]; PropertiesService.getScriptProperties().setProperty(PC_PROJ_PROP, JSON.stringify(m)); }); }
/* a videókártya kategóriája = mappaneve: a név a sorszám és a zárójeles rész nélkül (pl. „Short videó (40–60 mp) 2” → short_video) */
function pcCat_(vname) { return pcVidSlug_(String(vname || '').replace(/\([^)]*\)/g, ' ').replace(/\s+\d{1,2}\s*$/, '')); }   // csak a sorszám (1–99) esik le – az évszám (pl. „Reklámadó 2027”) a mappanév része (2026-12-14)
function pcCats_(p) { const o = {}; parseVideos_(p.videos).forEach(v => { if (v.k !== 'foto' && v.name) o[pcCat_(v.name)] = 1; }); return Object.keys(o).sort(); }
/** a projekt mentése után: ha a mappáknak változniuk kell (új projekt, új kategória, átnevezés), háttérfeladat indul – különben semmi (gyors) */
function pcEnsureQueue_(p, isNew) {
  try { if (!p || !p.id || p.status === 'lemondva' || !pcHasTok_()) return;
    const r = pcProjRec_()[p.id], sig = pcProjDirDef_(p) + '|' + pcCats_(p).join(','); if (r && r.s === sig) return;
    if (!r && !isNew && PropertiesService.getScriptProperties().getProperty('pcEnsTried:' + p.id) === sig) return;
    if (typeof dbOn_ === 'function' && dbOn_()) { try { neonSql_([{ query: JOBS_DDL_ }, { query: 'INSERT INTO lpm_jobs (fn, args) VALUES ($1, $2::jsonb)', params: ['pcProjEnsure_', JSON.stringify([p.id, isNew ? 1 : 0])] }]); return; } catch (e) { Logger.log('pCloud-mappák – sorba tétel: ' + e); } }
    pcProjEnsure_(p.id, isNew ? 1 : 0);
  } catch (e) { Logger.log('pcEnsureQueue_: ' + e); } }
function pcHasTok_() { try { if (typeof __has === 'function') return !!__has(PC_TOK_PROP); } catch (e) { } return !!pcTok_(); }   // a gyors úton a titkot nem látjuk, csak azt, hogy megvan
function pcProjEnsure_(pid, isNew) {
  if (!pcTok_()) return 0;
  const p = readAll_('projects').find(x => x.id === pid); if (!p || p.status === 'lemondva') return 0;
  const def = pcProjDirDef_(p), year = def.slice(0, def.lastIndexOf('/')), nm = def.split('/').pop(), cats = pcCats_(p), sig = def + '|' + cats.join(',');
  let r = pcProjRec_()[pid], fid = 0;
  if (r && r.f) { let md = null; try { md = pcApi_('listfolder', { folderid: Number(r.f), nofiles: 1 }).metadata || null; } catch (e) { md = null; }
    if (md && !md.isdeleted) { fid = Number(md.folderid);
      const yf = pcFolder_(year);
      if (String(md.name) !== nm || Number(md.parentfolderid) !== yf) {   // a projektet átnevezték / áthelyezték: a mappa követi (ha a cél név még szabad)
        const busy = (pcApi_('listfolder', { folderid: yf, nofiles: 1 }).metadata.contents || []).some(c => c.isfolder && String(c.name) === nm && Number(c.folderid) !== fid);
        if (!busy) { pcApi_('renamefolder', { folderid: fid, tofolderid: yf, toname: nm }); try { logEvent_({ name: 'Automatikus', role: 'admin' }, 'pCloud', String(p.name || ''), 'A projekt mappája átnevezve: ' + def); } catch (e) { } } } } }
  if (!fid) {
    let ex = 0; try { const m = pcApi_('listfolder', { path: def, nofiles: 1 }).metadata || {}; if (!m.isdeleted) ex = Number(m.folderid) || 0; } catch (e) { }
    if (!ex && !Number(isNew)) { PropertiesService.getScriptProperties().setProperty('pcEnsTried:' + pid, sig); return 0; }   // régi projekt, nincs szabályos mappája: nem hozunk létre újat
    fid = ex || pcFolder_(def);
  }
  const have = {}; (pcApi_('listfolder', { folderid: fid, nofiles: 1 }).metadata.contents || []).forEach(c => { if (c.isfolder) have[String(c.name)] = 1; });
  cats.forEach(c => { if (!have[c]) pcApi_('createfolderifnotexists', { folderid: fid, name: c }); });
  pcProjRecSet_(pid, { f: fid, s: sig });
  return 1;
}
/* szabályos fájlnév (a meglévő pCloud-szabály: csak kisbetű, szám és _): „Short videó 3” → short_video_3 */
function pcSlug_(s) {
  const t = String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  return t.slice(0, 150).replace(/_+$/, '') || 'video';   // a teljes név, rövidítés nélkül (Ervin, 2026-12-11: „ne rövidítsd, legyen kiírva mindig”) – 150 karakter csak a pCloud névkorlátja miatti biztonsági határ
}

/* pCloud API-hívás a céges hozzáféréssel (POST, a token a törzsben – nem kerül URL-be / naplóba) */
/* időmérés (titok nélkül): a pCloud-műveletek lépésenkénti ideje – a /api/dbstatus mutatja (hibakereséshez, Ervin, 2026-12-04) */
let PC_PERF_ = null;
/* a videó mappájának / fájljának neve: a zárójeles rész nélkül, egységesen (pl. „Short videó (40–60 mp) 2” → short_video_2) – Ervin, 2026-12-07 */
/* a feltöltött videó fájlneve: dátum (hónapnap) + projekt + videó, pl. 1127_iii_egeszseg_marketing_konferencia_interju.mp4 (Kata, 2026-12-11) */
function pcFileBase_(p, vname) { const d = String(p && p.date || today_()).slice(0, 10), md = d.slice(5, 7) + d.slice(8, 10), ps = pcSlug_(p && p.name);
  return md + '_' + (ps === 'video' ? 'projekt' : ps) + '_' + pcVidSlug_(vname); }
function pcVidSlug_(name) { return pcSlug_(String(name || '').replace(/\([^)]*\)/g, ' ')); }
const pcVidSlugOk_ = (folderName, vname) => String(folderName) === pcCat_(vname) || String(folderName) === pcVidSlug_(vname) || String(folderName) === pcSlug_(vname);   // a kategória mappája, vagy a régi, videónkénti mappa
/** a videó mappája a projektben: a kártya kategóriájának mappája (Ervin, 2026-12-11 – pl. minden short videó a short_video mappába) */
function pcVidDir_(p, vname) { return pcFolder_(pcProjDir_(p) + '/' + pcCat_(vname)); }
function pcPerfMark_(lbl) { if (PC_PERF_) PC_PERF_.steps.push(lbl + '@' + (Date.now() - PC_PERF_.t0)); }
function pcPerfRun_(op, fn) { PC_PERF_ = { t0: Date.now(), steps: [] }; let ok = false; try { const r = fn(); ok = true; return r; } finally { const P = PC_PERF_; PC_PERF_ = null;
  try { const C = CacheService.getScriptCache(); let L = []; try { L = JSON.parse(C.get('pc_perf') || '[]'); } catch (e) { }
    L.unshift({ op: op, at: now_(), ms: Date.now() - P.t0, ok: ok, steps: P.steps.slice(0, 40).join(' ') }); C.put('pc_perf', JSON.stringify(L.slice(0, 15)), 21600); } catch (e) { } } }
function pcApi_(method, params, tk) { const t = Date.now(); try { return pcApi0_(method, params, tk); } finally { pcPerfMark_(method + '=' + (Date.now() - t)); } }
function pcApi0_(method, params, tk) {
  tk = tk || pcTok_(); if (!tk) throw new Error('A pCloud nincs összekapcsolva – az ügyvezető a Beállítások → pCloud panelen kapcsolhatja össze.');
  const body = Object.assign({ access_token: tk.tok }, params || {}), payload = {};
  Object.keys(body).forEach(k => { if (body[k] !== undefined && body[k] !== null && body[k] !== '') payload[k] = String(body[k]); });
  let r, j;
  for (let att = 0; ; att++) {
    try { r = UrlFetchApp.fetch('https://' + tk.host + '/' + method, { method: 'post', payload: payload, muteHttpExceptions: true }); }
    catch (e) { if (att < 2) { Utilities.sleep(800 * (att + 1)); continue; } throw new Error('A pCloud most nem érhető el – próbáld újra pár perc múlva.'); }
    const code = r.getResponseCode(); if (code >= 500 && att < 2) { Utilities.sleep(800 * (att + 1)); continue; }
    try { j = JSON.parse(r.getContentText()); } catch (e) { throw new Error('A pCloud hibás választ adott (' + code + ').'); }
    if (j && (j.result === 5000 || j.result === 5001) && att < 2) { Utilities.sleep(800 * (att + 1)); continue; }
    break;
  }
  if (!j || j.result !== 0) {
    const n = j ? j.result : -1, msg = String((j && j.error) || 'ismeretlen hiba');
    if (n === 1000 || n === 2000 || n === 2094 || n === 2095 || /access_token|log in/i.test(msg)) {
      /* ha a hozzáférés amúgy él (a fiókadat lekérhető), nem a kapcsolat szakadt meg, hanem ezt a műveletet nem engedi a pCloud – a pontos okot kiírjuk */
      let alive = false; if (method !== 'userinfo') { try { const t = UrlFetchApp.fetch('https://' + tk.host + '/userinfo', { method: 'post', payload: { access_token: tk.tok }, muteHttpExceptions: true }); const q = JSON.parse(t.getContentText()); alive = q && q.result === 0; } catch (e) { } }
      if (alive) throw new Error('A pCloud ezt a műveletet nem engedte (' + method + ' – ' + n + ': ' + msg.slice(0, 160) + '). Valószínűleg a pCloud-alkalmazás jogosultsága kevés – a My Apps oldalon „teljes hozzáférésű” alkalmazás kell.');
      throw new Error('A pCloud-kapcsolat megszakadt (a hozzáférés lejárt vagy visszavonták) – az ügyvezető a Beállítások → pCloud panelen kapcsolja össze újra. [' + method + ' – ' + n + ': ' + msg.slice(0, 120) + ']');
    }
    if (n === 2008) throw new Error('A céges pCloud-tárhely megtelt – szólj az ügyvezetőnek.');
    if (n === 4000) throw new Error('A pCloud átmenetileg korlátozza a kéréseket – próbáld újra pár perc múlva.');
    throw new Error('pCloud-hiba (' + n + '): ' + msg.slice(0, 200));
  }
  return j;
}

/* ---------- Beállítás (ügyvezető) ---------- */
function pcloudStatus_(check) {
  const app = pcJson_(PC_APP_PROP), tk = pcTok_(), info = pcJson_(PC_INFO_PROP) || {};
  const out = { app: !!(app && app.cid), cid: app && app.cid ? String(app.cid) : '', on: !!tk, host: tk ? tk.host : '', eu: !!(tk && tk.host === 'eapi.pcloud.com'),
    email: info.email || '', at: info.at || '', by: info.by || '', root: pcRoot_(), redirect: PC_REDIRECT_, pending: Object.keys(pcJson_(PC_UPS_PROP) || {}).length };
  { const ua = pcJson_(PC_UPAPP_PROP); out.upApp = !!(ua && ua.cid); out.upCid = ua && ua.cid ? String(ua.cid) : ''; out.upOn = !!pcUpTok_(); }
  if (!check && info.quota) { out.quota = Number(info.quota) || 0; out.used = Number(info.used) || 0; out.qAt = info.qAt || ''; }   // a legutóbb mért tárhely (gyors)
  if (check && tk) {
    try { const j = pcApi_('userinfo', {}, tk); out.email = j.email || out.email; out.quota = Number(j.quota) || 0; out.used = Number(j.usedquota) || 0; out.ok = true; pcQuotaNote_(out.used, out.quota); }
    catch (e) { out.ok = false; out.err = String(e && e.message || e).slice(0, 300); }
    /* önellenőrzés: a feltöltéshez szükséges lépések próbája (mappa, feltöltőlink létrehozása és törlése) – a hiba pontos pCloud-kódjával */
    if (out.ok && check === 'full') { out.test = [];
      const step = (n, f) => { try { const r = f(); out.test.push({ s: n, ok: true }); return r; } catch (e) { out.test.push({ s: n, ok: false, err: String(e && e.message || e).slice(0, 300) }); return null; } };
      { const rid = step('mappa (' + pcRoot_() + ')', () => pcFolder_(pcRoot_())); if (rid) out.rootWeb = pcWebDir_(tk.host, rid); }
      const ut = pcUpTok_(); if (!ut) out.test.push({ s: 'feltöltő alkalmazás', ok: false, err: 'még nincs összekapcsolva (lásd lent: 2. lépés)' });
      else step('feltöltő mappa (átmeneti)', () => pcUpDir_());
      out.ok = out.test.every(x => x.ok); if (!out.ok) out.err = out.test.filter(x => !x.ok).map(x => x.s + ': ' + x.err).join(' · '); }
  }
  return out;
}
/* tárhely-figyelés (Ervin, 2026-12-02): a mért értéket megjegyezzük, és ha a foglalt rész eléri a teljes tárhely 90%-át, az ügyvezető e-mailt kap –
   egyszer, a határ átlépésekor (ha később 90% alá csökken, a jelzés újra élesedik). Méréskor: kapcsolat-ellenőrzés, minden feltöltés után, éjszakai karbantartás. */
const PC_WARN_RATIO_ = 0.9;   // a teljes tárhely 90%-ánál szólunk
function pcQuotaNote_(used, quota) {
  if (!(quota > 0)) return; const P = PropertiesService.getScriptProperties(), info = pcJson_(PC_INFO_PROP) || {};
  const over = used >= quota * PC_WARN_RATIO_, was = !!info.qWarn; info.used = used; info.quota = quota; info.qAt = now_(); info.qWarn = over;
  P.setProperty(PC_INFO_PROP, JSON.stringify(info));
  if (over && !was) {
    const tb = b => (b / 1099511627776).toLocaleString('hu-HU', { maximumFractionDigits: 2 }) + ' TB';
    pcQuotaMail_('⚠️ pCloud: a tárhely 90%-a foglalt', 'A céges pCloud-tárhelyen ' + tb(used) + ' foglalt a ' + tb(quota) + '-ból – már csak ' + tb(Math.max(0, quota - used)) + ' szabad.\n\nÉrdemes a régi projekteket archiválni vagy a tárhelyet bővíteni, mielőtt megtelik (tele tárhelynél a vágók nem tudnak feltölteni).\n\nRészletek: Projekttervező → Beállítások → pCloud.');
  }
}
/* a tárhely-figyelmeztetés címzettjei: a termelési vezető(k) és az ügyvezető(k) (Ervin, 2026-12-02) */
function pcQuotaMail_(subject, text) {
  try { const to = loadUsers_().filter(x => x && (x.role === 'admin' || x.role === 'editor') && !x.disabled && /@/.test(String(x.email || ''))).map(x => String(x.email).trim().toLowerCase()).filter((m, i, a) => a.indexOf(m) === i);
    if (to.length) gmailSend_(to.join(','), subject, text, { __nk: 'pcQuota' }); } catch (e) { Logger.log('Tárhely-figyelmeztetés: ' + e); } }
/** hetente egyszer (az éjszakai karbantartás hívja): tárhely-telítettség ellenőrzése – Ervin, 2026-12-04 */
function pcQuotaWeekly_() { const P = PropertiesService.getScriptProperties(), last = Number(P.getProperty('PC_QUOTA_LAST') || 0); if (Date.now() - last < 6.5 * 864e5) return; pcQuotaCheck_(); P.setProperty('PC_QUOTA_LAST', String(Date.now())); }
function pcQuotaCheck_() { const tk = pcTok_(); if (!tk) return; const j = pcApi_('userinfo', {}, tk); pcQuotaNote_(Number(j.usedquota) || 0, Number(j.quota) || 0); }
function pcloudSet_(u, a) {
  a = a || {}; const P = PropertiesService.getScriptProperties();
  if (a.disconnect) { P.deleteProperty(PC_TOK_PROP); P.deleteProperty(PC_INFO_PROP); logEvent_(u, 'pCloud', '', 'kapcsolat bontva'); return pcloudStatus_(); }
  if (a.cid !== undefined || a.secret !== undefined) {
    const cid = String(a.cid || '').trim(), sec = String(a.secret || '').trim();
    if (!/^[\w-]{4,80}$/.test(cid)) throw new Error('Ez nem tűnik pCloud Client ID-nak (a docs.pcloud.com → My Apps oldalon, az alkalmazásod adatainál találod; szóköz nélkül másold be).');
    if (!/^[\w-]{8,200}$/.test(sec)) throw new Error('Ez nem tűnik pCloud Client secretnek (a Client ID alatt találod; szóköz nélkül másold be).');
    const old = pcJson_(PC_APP_PROP);
    P.setProperty(PC_APP_PROP, JSON.stringify({ cid: cid, sec: sec }));
    if (old && old.cid && old.cid !== cid) { P.deleteProperty(PC_TOK_PROP); P.deleteProperty(PC_INFO_PROP); }   // másik alkalmazás: a régi hozzáférés nem érvényes
    logEvent_(u, 'pCloud', '', 'alkalmazás adatai mentve');
  }
  if (a.upCid !== undefined || a.upSecret !== undefined) {
    const cid = String(a.upCid || '').trim(), sec = String(a.upSecret || '').trim();
    if (!/^[\w-]{4,80}$/.test(cid)) throw new Error('Ez nem tűnik pCloud Client ID-nak (szóköz nélkül másold be).');
    if (!/^[\w-]{8,200}$/.test(sec)) throw new Error('Ez nem tűnik pCloud Client secretnek (szóköz nélkül másold be).');
    const app = pcJson_(PC_APP_PROP); if (app && app.cid === cid) throw new Error('Ez a fő alkalmazás azonosítója – a feltöltéshez egy MÁSIK, „Private app folder” hozzáférésű alkalmazás kell.');
    const old = pcJson_(PC_UPAPP_PROP); P.setProperty(PC_UPAPP_PROP, JSON.stringify({ cid: cid, sec: sec }));
    if (old && old.cid && old.cid !== cid) P.deleteProperty(PC_UPTOK_PROP);
    logEvent_(u, 'pCloud', '', 'feltöltő alkalmazás adatai mentve');
  }
  if (a.upDisconnect) { P.deleteProperty(PC_UPTOK_PROP); logEvent_(u, 'pCloud', '', 'feltöltő alkalmazás kapcsolata bontva'); }
  if (a.root !== undefined) {
    const root = pcPath_(str_(a.root, 200)); if (root === '/') throw new Error('Adj meg egy mappát (pl. /Projektek) – a pCloud gyökerébe ne kerüljenek a projektek.');
    if (/[\\:*?"<>|]/.test(root)) throw new Error('A mappa nevében nem lehet \\ : * ? " < > | jel.');
    P.setProperty(PC_ROOT_PROP, root); logEvent_(u, 'pCloud', '', 'gyökérmappa: ' + root);
  }
  return pcloudStatus_(true);
}
/* jóváhagyó oldal címe: az ügyvezető ott (a céges pCloud-fiókkal belépve) engedélyezi az appnak a hozzáférést */
function pcloudAuthUrl_(u, a) {
  const up = !!(a && a.kind === 'up'), app = pcJson_(up ? PC_UPAPP_PROP : PC_APP_PROP); if (!app || !app.cid) throw new Error('Előbb mentsd el a Client ID-t és a Client secretet.');
  const st = 'pc' + Utilities.getUuid().replace(/-/g, '');
  CacheService.getScriptCache().put('pc_state_' + st, (up ? 'up|' : '') + String(u.id), 1800);
  return { url: 'https://my.pcloud.com/oauth2/authorize?client_id=' + encodeURIComponent(app.cid) + '&response_type=code&redirect_uri=' + encodeURIComponent(PC_REDIRECT_) + '&state=' + st, state: st };
}
function pcloudAuthDone_(u, a) {
  a = a || {}; const st = str_(a.state, 80), code = str_(a.code, 300), host = str_(a.hostname, 40) || 'api.pcloud.com';
  const C = CacheService.getScriptCache(), raw = C.get('pc_state_' + st), up = /^up\|/.test(String(raw || '')), who = raw ? String(raw).replace(/^up\|/, '') : null;
  if (!/^pc[0-9a-f]{32}$/.test(st) || !who) throw new Error('A pCloud-jóváhagyás lejárt vagy nem innen indult – kattints újra az „Összekapcsolás” gombra.');
  if (who !== String(u.id)) throw new Error('FORBIDDEN: a jóváhagyást az fejezheti be, aki elindította.');
  if (PC_HOSTS_.indexOf(host) < 0) throw new Error('Ismeretlen pCloud-szerver: ' + host);
  if (!/^[\w.~-]{4,300}$/.test(code)) throw new Error('Hibás jóváhagyási kód – kattints újra az „Összekapcsolás” gombra.');
  const app = pcJson_(up ? PC_UPAPP_PROP : PC_APP_PROP); if (!app || !app.cid) throw new Error('Hiányzik a Client ID / Client secret.');
  const r = UrlFetchApp.fetch('https://' + host + '/oauth2_token', { method: 'post', payload: { client_id: app.cid, client_secret: app.sec, code: code }, muteHttpExceptions: true });
  let j = null; try { j = JSON.parse(r.getContentText()); } catch (e) { }
  if (!j || j.result !== 0 || !j.access_token) throw new Error('A pCloud nem fogadta el a jóváhagyást' + (j && j.error ? ' (' + String(j.error).slice(0, 160) + ')' : '') + '. Ellenőrizd a Client secretet, és próbáld újra.');
  C.remove('pc_state_' + st);
  const tk = { tok: String(j.access_token), host: host }, P = PropertiesService.getScriptProperties();
  if (up) { P.setProperty(PC_UPTOK_PROP, JSON.stringify(tk)); try { CacheService.getScriptCache().remove('pc_updir'); } catch (e) { } logEvent_(u, 'pCloud', '', 'feltöltő alkalmazás összekapcsolva'); return pcloudStatus_(true); }
  const info = pcApi_('userinfo', {}, tk);
  P.setProperty(PC_TOK_PROP, JSON.stringify(tk));
  P.setProperty(PC_INFO_PROP, JSON.stringify({ email: String(info.email || ''), at: now_(), by: u.name }));
  logEvent_(u, 'pCloud', String(info.email || ''), 'összekapcsolva (' + (host === 'eapi.pcloud.com' ? 'EU' : 'US') + ')');
  return pcloudStatus_(true);
}

/* ---------- Feltöltés ---------- */
/* ki tölthet fel: az ügyvezető, a termelési vezető és a projekt vágója / fotósa (ugyanaz a kör, mint a videó kártyájánál) */
function pcVidAccess_(u, pid, vid) {
  const mgr = u.role === 'admin' || u.role === 'editor';
  const sh = sheetFor_('projects'), row = findRow_(sh, pid); if (!row) throw new Error('A projekt nem található.');
  const p = readRow_('projects', sh, row), v = parseVideos_(p.videos).find(x => x.id === vid); if (!v) throw new Error('A videó nem található.');
  if (!mgr) {
    const mine = readAll_('crewAssign').filter(r => r.projectId === pid && u.crewId && r.crewId === u.crewId);
    if (!mine.some(r => r.role === 'Vágó' || r.role === 'Fotós')) throw new Error('FORBIDDEN: csak a projekt utómunkása tölthet fel videót ehhez a projekthez.');
  }
  if (p.status === 'lemondva') throw new Error('A projekt le van mondva.');
  return { p: p, v: v };
}
/* mappa útvonal szerint (folderid + név lépésenként – a pCloud a path paramétert nem ajánlja); a mappaazonosítót 6 órára megjegyezzük */
function pcFolder_(path) {
  const C = CacheService.getScriptCache(), k = 'pc_dir_' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, path, Utilities.Charset.UTF_8));
  const hit = C.get(k), last = path.split('/').filter(Boolean).pop();
  if (hit) {   // a tárolt azonosítót ellenőrizzük: ha a mappát közben törölték / átnevezték a pCloudon, újra létrehozzuk (különben a fájl egy kukában lévő mappába kerülne)
    try { const md = pcApi_('listfolder', { folderid: Number(hit), nofiles: 1 }).metadata || {}; if (!md.isdeleted && String(md.name) === last) return Number(hit); } catch (e) { }
    C.remove(k);
  }
  let id = 0; path.split('/').filter(Boolean).forEach(name => { id = Number(pcApi_('createfolderifnotexists', { folderid: id, name: name }).metadata.folderid); });
  C.put(k, String(id), 21600); return id;
}
/* az átmeneti feltöltő mappa (a feltöltő alkalmazás saját mappájában) azonosítója – a fő kapcsolat is ugyanígy látja (közös fiók) */
function pcUpDir_() {
  const C = CacheService.getScriptCache(), hit = C.get('pc_updir'); if (hit) return Number(hit);
  const ut = pcUpTok_(); if (!ut) throw new Error('A pCloud feltöltő alkalmazás még nincs összekapcsolva – szólj az ügyvezetőnek (Beállítások → pCloud, 2. lépés).');
  const id = Number(pcApi_('createfolderifnotexists', { folderid: 0, name: PC_UPDIR_ }, ut).metadata.folderid); C.put('pc_updir', String(id), 21600); return id;
}
function pcUps_() { return pcJson_(PC_UPS_PROP) || {}; }
function pcUpsSave_(m) { PropertiesService.getScriptProperties().setProperty(PC_UPS_PROP, JSON.stringify(m)); }
/* lejárt (24 órás) feltöltőlinkek törlése a pCloudon – éjszakai karbantartás és minden új feltöltés előtt */
function pcUpsCleanup_() {
  if (!pcTok_()) return 0; const lim = Date.now() - (PC_UP_HOURS_ + 1) * 3600e3, gone = [];
  withLock_(() => { const m = pcUps_(); Object.keys(m).forEach(k => { if (!(m[k].t > lim)) { gone.push(m[k]); delete m[k]; } }); if (gone.length) pcUpsSave_(m); });
  gone.forEach(x => { if (x.lid) { try { pcApi_('deleteuploadlink', { uploadlinkid: x.lid }); } catch (e) { } } });
  /* az átmeneti mappában maradt (félbehagyott, 2 napnál régebbi) fájlok törlése */
  try { if (pcUpTok_()) { const sd = pcUpDir_(), old = Date.now() / 1000 - 48 * 3600, live = {}; Object.values(pcUps_()).forEach(x => { if (x.tmp) live[x.tmp] = 1; });
    (pcApi_('listfolder', { folderid: sd, timeformat: 'timestamp' }).metadata.contents || []).forEach(c => { if (!c.isfolder && !live[c.name] && Number(c.created || 0) < old) { try { pcApi_('deletefile', { fileid: c.fileid }); } catch (e) { } } }); } } catch (e) { Logger.log('pCloud átmeneti mappa: ' + e); }
  return gone.length;
}
function pcloudUpStart_(u, a) { return pcPerfRun_('start', () => pcloudUpStart_0(u, a)); }
function pcloudUpStart_0(u, a) {
  a = a || {}; const pid = str_(a.projectId, 64), vid = str_(a.id, 40), name = str_(a.name, 250), size = Number(a.size) || 0;
  if (!pcTok_()) throw new Error('A pCloud-feltöltés még nincs bekapcsolva – illeszd be a linket kézzel, vagy szólj az ügyvezetőnek.');
  if (!name || !(size > 0)) throw new Error('Válassz ki egy videófájlt.');
  if (!PC_VID_EXT_.test(name)) throw new Error('Ez nem videófájl (' + name + '). Videót tölts fel (pl. .mp4, .mov).');
  if (size > 200 * 1024 * 1024 * 1024) throw new Error('A fájl túl nagy (legfeljebb 200 GB).');
  const acc = pcVidAccess_(u, pid, vid), p = acc.p;
  try { pcUpsCleanup_(); } catch (e) { }
  const path = pcProjDir_(p) + '/' + pcCat_(acc.v.name), fid = pcVidDir_(p, acc.v.name);   /* <gyökér>/<év>/<hónapnap>_<projekt>/<videó>/ – pl. /Projektek/2026/1202_una_terra/short_1/ */
  const sd = pcUpDir_(), ut = pcUpTok_(), up = 'u' + Utilities.getUuid().replace(/-/g, '').slice(0, 20);
  const ext = (String(name).match(/\.([a-z0-9]+)$/i) || [, 'mp4'])[1].toLowerCase(), tmp = up + '.' + ext;   // egyedi átmeneti név – a feltöltés után átnevezzük
  withLock_(() => { const m = pcUps_(); m[up] = { sd: sd, fid: fid, path: path, tmp: tmp, pid: pid, vid: vid, name: name, size: size, by: u.id, t: Date.now() }; pcUpsSave_(m); });
  logEvent_(u, 'pCloud-feltöltés indul', String(p.name || ''), String(acc.v.name || '') + ' → ' + path + ' (' + (Math.round(size / 1048576 * 10) / 10).toLocaleString('hu-HU') + ' MB, ' + up + ')');   // a naplóból kiderül, hová ment és lezárult-e
  /* a böngésző a feltöltő alkalmazás (csak az átmeneti mappához hozzáférő) tokenjével tölt fel – a teljes hozzáférésű token nem megy ki */
  return { up: up, direct: 1, url: 'https://' + ut.host + '/uploadfile', token: ut.tok, folderid: sd, filename: tmp, folder: path };
}
function pcUpGet_(u, up) {
  const m = pcUps_(), x = m[str_(up, 40)];
  if (!x) { try { logEvent_(u, 'pCloud-feltöltés hiba', '', 'ismeretlen / lejárt feltöltés: ' + str_(up, 40)); } catch (e) { } throw new Error('Ez a feltöltés már lezárult vagy lejárt – húzd be újra a videót.'); }
  if (x.by !== u.id && u.role !== 'admin') throw new Error('FORBIDDEN: ezt a feltöltést más indította.');
  return x;
}
function pcUpForget_(up) { withLock_(() => { const m = pcUps_(); if (m[up]) { delete m[up]; pcUpsSave_(m); } }); }
function pcloudUpCancel_(u, a) {
  const up = str_(a && a.up, 40); let x; try { x = pcUpGet_(u, up); } catch (e) { return { ok: true }; }
  if (x.done) return { ok: true };   // már kész feltöltés: a fájl a helyén marad (törlés csak a 🗑 gombbal)
  if (x.lid) { try { pcApi_('deleteuploadlink', { uploadlinkid: x.lid }); } catch (e) { } }
  if (x.sd) { try { (pcApi_('listfolder', { folderid: x.sd }).metadata.contents || []).forEach(c => { if (!c.isfolder && String(c.name) === x.tmp) pcApi_('deletefile', { fileid: c.fileid }); }); } catch (e) { } }
  pcUpForget_(up); return { ok: true };
}
/* a feltöltött fájl: a mappában (vagy egy almappájában – a pCloud a feltöltőlinkre érkezőket néha a feltöltő nevével almappába teszi) a méret és az időpont szerint */
function pcFindUp_(x) {
  const meta = pcApi_('listfolder', { folderid: x.fid, recursive: 1, timeformat: 'timestamp' }).metadata, hits = [];
  const base = String(x.name).replace(/\.[^.]+$/, '').toLowerCase();
  (function walk(f, depth) { (f.contents || []).forEach(c => { if (c.isfolder) { if (depth < 2) walk(c, depth + 1); return; }
    if (Number(c.size) === Number(x.size) && Number(c.created || 0) * 1000 >= x.t - 120000) hits.push(c); }); })(meta, 0);
  hits.sort((a, b) => (String(b.name).toLowerCase().indexOf(base) === 0) - (String(a.name).toLowerCase().indexOf(base) === 0) || Number(b.created) - Number(a.created));
  return hits[0] || null;
}
/* a következő szabad név: alap.ext, majd alap_v2.ext, alap_v3.ext … (a meglévő fájlok alapján) */
function pcNextName_(fid, base, ext, skipId) {
  const names = {}; (pcApi_('listfolder', { folderid: fid }).metadata.contents || []).forEach(c => { if (!c.isfolder && Number(c.fileid) !== Number(skipId)) names[String(c.name).toLowerCase()] = 1; });
  const esc = base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), re = new RegExp('^' + esc + '(?:_v(\\d+))?(?:_\\d+x\\d+)?\\.[a-z0-9]+$');
  let max = 0, any = false; Object.keys(names).forEach(n => { const m = re.exec(n); if (m) { any = true; max = Math.max(max, m[1] ? Number(m[1]) : 1); } });
  if (!any) return base + '.' + ext;
  for (let i = Math.max(2, max + 1); ; i++) { const n = base + '_v' + i + '.' + ext; if (!names[n]) return n; }
}
/* a mappa megnyitása a pCloud webes fájlkezelőjében (azonosító alapján – így pontosan oda visz, ahol a fájl valójában van) */
function pcWebDir_(host, id) { return 'https://' + (host === 'eapi.pcloud.com' ? 'e.' : 'my.') + 'pcloud.com/#page=filemanager&folder=' + Number(id); }
function pcPubUrl_(host, code) { return 'https://' + (host === 'eapi.pcloud.com' ? 'e.' : 'u.') + 'pcloud.link/publink/show?code=' + code; }
function pcloudUpDone_(u, a) { return pcPerfRun_('done', () => pcloudUpDone_0(u, a)); }
function pcloudUpDone_0(u, a) {
  const up = str_(a && a.up, 40), x = pcUpGet_(u, up), tk = pcTok_();
  if (x.done) return x.done;   // már lezárt feltöltés ismételt lezárása (pl. a gyors út időtúllépése utáni újrapróbálás): ugyanaz az eredmény, nem hiba
  let f = null;
  if (x.sd) {   // közvetlen feltöltés az átmeneti mappába: a fájlt a fő kapcsolattal az azonosítója (vagy a neve) alapján keressük meg
    const fid0 = Number(a && a.fileid) || 0;
    /* gyors út: a böngésző a feltöltés válaszából tudja a fájl azonosítóját – egyetlen lekérdezés (stat) a teljes mappalista helyett */
    if (fid0) { try { const m = pcApi_('stat', { fileid: fid0 }).metadata || {}; if (Number(m.parentfolderid) === Number(x.sd) && Number(m.size) === Number(x.size)) f = m; } catch (e) { } }
    if (!f) (pcApi_('listfolder', { folderid: x.sd, timeformat: 'timestamp' }).metadata.contents || []).forEach(c => { if (!c.isfolder && (Number(c.fileid) === fid0 || String(c.name) === x.tmp) && Number(c.size) === Number(x.size)) f = c; });
  } else f = pcFindUp_(x);
  if (!f) throw new Error('PC_NOT_YET: a feltöltött fájl még nem látszik a pCloudon.');
  pcPerfMark_('found'); const acc = pcVidAccess_(u, x.pid, x.vid), ext = (String(x.name).match(/\.([a-z0-9]+)$/i) || [, 'mp4'])[1].toLowerCase();
  /* a célmappát a feltöltés indulásakor ellenőriztük – csak akkor keressük újra, ha közben eltűnt (a lezárás így gyorsabb) */
  let target, meta = f;
  const mv = () => { target = pcNextName_(x.fid, pcFileBase_(acc.p, acc.v.name), ext, f.fileid); if (String(f.name) !== target || Number(f.parentfolderid) !== Number(x.fid)) meta = pcApi_('renamefile', { fileid: f.fileid, tofolderid: x.fid, toname: target }).metadata || f; };
  try { mv(); } catch (e) { if (!x.path || !/2005|2002|folder|mappa/i.test(String(e))) throw e; x.fid = pcFolder_(x.path); mv(); }
  const pub = pcApi_('getfilepublink', { fileid: f.fileid });
  if (x.lid) { try { pcApi_('deleteuploadlink', { uploadlinkid: x.lid }); } catch (e) { } }
  const res = { link: pcPubUrl_(tk.host, pub.code), name: String(meta.name || target), size: x.size, fileid: Number(f.fileid) || 0, dir: String(x.path || ''), web: pcWebDir_(tk.host, x.fid) };
  /* nem felejtjük el azonnal: az eredményt a rekordban tartjuk (a takarítás a szokásos idő után törli), így egy ismételt lezárás is a linket kapja */
  pcPerfMark_('access+link'); withLock_(() => { const m = pcUps_(); if (m[up]) { m[up] = { done: res, by: x.by, t: Date.now() }; pcUpsSave_(m); } });
  pcPerfMark_('saved'); logEvent_(u, 'pCloud-feltöltés', String(acc.p.name || ''), String(acc.v.name || '') + ' → ' + target + ' (' + (Math.round(x.size / 1048576 * 10) / 10).toLocaleString('hu-HU') + ' MB)');
  try { if (typeof pvKick_ === 'function') pvKick_('feltöltés'); } catch (e) { }   // könnyített ügyfél-előnézet indítása (78_elonezet)
  return res;
}
/** A frissen feltöltött (még el nem küldött) fájl törlése – csak a videó saját pCloud-mappájából (Ervin, 2026-12-03). a: {projectId, id, fileid} */
function pcloudUpDelete_(u, a) { return pcPerfRun_('delete', () => pcloudUpDelete_0(u, a)); }
function pcloudUpDelete_0(u, a) {
  a = a || {}; const pid = str_(a.projectId, 64), vid = str_(a.id, 40), nm = str_(a.name, 200).trim(); let fileid = Number(a.fileid) || 0;
  const acc = pcVidAccess_(u, pid, vid), vSlug = pcVidSlug_(acc.v.name), pSlug = String(pcProjDir_(acc.p)).split('/').pop();
  if (!fileid && nm) { const dir = pcVidDir_(acc.p, acc.v.name); const hit = (pcApi_('listfolder', { folderid: dir, nofiles: 0 }).metadata.contents || []).find(c => !c.isfolder && String(c.name) === nm); if (hit) fileid = Number(hit.fileid) || 0; }   // név alapján (pl. újranyitott ablakból)
  if (!fileid) return { ok: true, gone: true };   // már nincs meg (pl. korábban törölték, és a böngésző még emlékezett rá): nincs mit törölni
  let st; try { st = pcApi_('stat', { fileid: fileid }).metadata || {}; } catch (e) { if (/2009|not found|nem található/i.test(String(e))) return { ok: true, gone: true }; throw e; }   // már törölték: kész
  /* ellenőrzés mappák létrehozása nélkül: a fájl a videó mappájában van, az pedig a projekt mappájában (áthelyezett / régi gyökér alatti fájl is törölhető) */
  const fo = pcApi_('listfolder', { folderid: Number(st.parentfolderid), nofiles: 1 }).metadata || {}, gp = pcApi_('listfolder', { folderid: Number(fo.parentfolderid), nofiles: 1 }).metadata || {};
  if (!pcVidSlugOk_(fo.name, acc.v.name) || String(gp.name) !== pSlug) throw new Error('Ez a fájl nem ennek a videónak a mappájában van – nem törölhető innen.');
  if (acc.v.link && /pcloud/i.test(acc.v.link) && String(acc.v.link).indexOf(String(st.name || '')) >= 0) throw new Error('Ez a fájl már a videó elküldött linkje – nem törölhető.');
  pcApi_('deletefile', { fileid: fileid });
  logEvent_(u, 'pCloud-feltöltés', String(acc.p.name || ''), 'törölve: ' + String(st.name || fileid));
  return { ok: true };
}

/* ===== Jóváhagyás után a korábbi verziók törlése (Ervin, 2026-12-04: „töröld őket, max visszahozom a kukából”) =====
   A végleges (ügyfél / vezető) jóváhagyáskor a videó pCloud-mappájából minden más fájl a kukába kerül – csak a jóváhagyott verzió marad.
   Háttérfeladatként fut (a jóváhagyás nem lassul), ha az adatbázis-sor nem elérhető, azonnal. */
var PC_PRUNE_ = [];
function pcPruneQueue_(pid, vid) {
  if (typeof dbOn_ === 'function' && dbOn_()) { try { neonSql_([{ query: JOBS_DDL_ }, { query: 'INSERT INTO lpm_jobs (fn, args) VALUES ($1, $2::jsonb)', params: ['pcPruneOld_', JSON.stringify([pid, vid])] }]); return; } catch (e) { Logger.log('Régi verziók – sorba tétel: ' + e); } }
  pcPruneOld_(pid, vid); }
/** Átnevezett videó (Ervin, 2026-12-14): a pCloudon a jelenlegi fájlja is az új nevet kapja, és – ha a név miatt más kategóriába tartozik – átkerül a megfelelő mappába.
 *  A link nem változik (a pCloud a fájlhoz köti). Hibánál nem akad meg az átnevezés: naplózzuk, és a következő feltöltés / a jóváhagyás úgyis az új nevet adja. */
function pcRenameVid_(p, v, oldName, vids, strict) {
  const out = { folder: '', file: '', note: '' };
  /* a videó saját mappája (pl. eloadasok_utomunkaja) is az új nevet kapja – ha más videó nem használja; ha már van ilyen mappa, a tartalma átkerül, a régi üres mappa törlődik */
  try { const oc = pcCat_(oldName || ''), nc = pcCat_(v.name);
    /* önjavítás: ha a régi névhez nincs mappa (pl. korábban többször átnevezték), de a projektmappában pontosan egy „gazdátlan” videómappa van, és az új néven még nincs, az kapja az új nevet */
    const orphan = () => { if (!nc) return false; const root = pcProjDir_(p); let md; try { md = pcApi_('listfolder', { path: root }).metadata || {}; } catch (e) { return false; }
      const used = {}; (vids || []).forEach(x => { used[pcCat_(x.name)] = 1; }); const subs = (md.contents || []).filter(c => c.isfolder);
      if (subs.some(c => String(c.name) === nc)) return false;
      const orph = subs.filter(c => !used[String(c.name)] && !/^(nyers|raw|_|zene|music|export|ugyfel|client)/i.test(String(c.name)));
      if (orph.length !== 1) return false; pcApi_('renamefolder', { folderid: Number(orph[0].folderid), toname: nc }); out.folder = orph[0].name + ' → ' + nc; return true; };
    if (!oldName || !oc || !nc) { if (!orphan()) out.note = 'nincs régi név'; }
    else if (oc === nc) { if (!orphan()) out.note = 'a mappanév nem változik (' + nc + ')'; }
    else if ((vids || []).some(x => x !== v && x.id !== v.id && pcCat_(x.name) === oc)) out.note = 'a(z) ' + oc + ' mappát más videó is használja';
    else { const root = pcProjDir_(p), look = path => { try { const md = pcApi_('listfolder', { path: path }).metadata || {}; return md.isdeleted ? null : md; } catch (e) { if (!/2005|not found|nem található/i.test(String(e))) throw e; return null; } };
      const od = look(root + '/' + oc);
      if (!od) { if (!orphan()) out.note = 'nincs ' + oc + ' mappa a pCloudon (' + root + ')'; }
      else { const nd = look(root + '/' + nc);
        if (!nd) { pcApi_('renamefolder', { folderid: Number(od.folderid), toname: nc }); out.folder = oc + ' → ' + nc; }
        else { (od.contents || []).forEach(c => { if (c.isfolder) pcApi_('renamefolder', { folderid: c.folderid, tofolderid: nd.folderid }); else pcApi_('renamefile', { fileid: c.fileid, tofolderid: nd.folderid, toname: pcNextName_(nd.folderid, String(c.name).replace(/\.[^.]+$/, ''), (String(c.name).match(/\.([a-z0-9]+)$/i) || [, 'mp4'])[1], c.fileid) }); });
          try { const left = look(root + '/' + oc); if (left && !(left.contents || []).length) pcApi_('deletefolder', { folderid: Number(od.folderid) }); } catch (e) { }
          out.folder = oc + ' → ' + nc + ' (összevonva)'; } } }
  } catch (e) { Logger.log('pcRenameVid_ mappa: ' + e); if (strict) throw e; out.note = String(e.message || e); }
  /* a videó jelenlegi fájlja is az új nevet kapja (a link nem változik) */
  const m = /pcloud\.link\/publink\/show\?code=([A-Za-z0-9]+)/.exec(String(v && v.link || ''));
  if (m) try { const pub = pcApi_('showpublink', { code: m[1] }).metadata || {}; const fid = Number(pub.fileid) || 0;
    if (fid && !pub.isfolder) { const st = pcApi_('stat', { fileid: fid }).metadata || {}, ext = (String(st.name || '').match(/\.([a-z0-9]+)$/i) || [, 'mp4'])[1].toLowerCase();
      const dir = pcVidDir_(p, v.name), base = pcFileBase_(p, v.name);
      if (!(new RegExp('^' + base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(_v\\d+)?\\.' + ext + '$', 'i').test(String(st.name)) && Number(st.parentfolderid) === Number(dir))) {
        const to = pcNextName_(dir, base, ext, fid); pcApi_('renamefile', { fileid: fid, tofolderid: dir, toname: to }); out.file = String(st.name) + ' → ' + to; } } }
    catch (e) { Logger.log('pcRenameVid_ fájl: ' + e); if (strict) throw e; }
  return out; }
/** Törölt kártya a pCloudon: a saját mappája egészében (ha más kártya nem tartozik oda), különben csak a saját nevű fájljai és a linkjén lévő fájl. A pCloud kukájába kerülnek. */
function pcVidDelete_(p, v, rest) {
  const root = pcProjDir_(p), cat = pcCat_(v.name), look = path => { try { const md = pcApi_('listfolder', { path: path }).metadata || {}; return md.isdeleted ? null : md; } catch (e) { if (!/2005|not found/i.test(String(e))) throw e; return null; } };
  const out = { done: '' }, f = look(root + '/' + cat);
  if (f && !(rest || []).some(x => pcCat_(x.name) === cat)) { pcApi_('deletefolderrecursive', { folderid: Number(f.folderid) }); out.done = cat + ' mappa'; return out; }
  const base = pcFileBase_(p, v.name), re = new RegExp('^' + base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(_v\\d+)?(_\\d+x\\d+)?\\.[a-z0-9]+$', 'i'), del = {};
  if (f) (f.contents || []).forEach(c => { if (!c.isfolder && re.test(String(c.name))) del[c.fileid] = c.name; });
  const m = /pcloud\.link\/publink\/show\?code=([A-Za-z0-9]+)/.exec(String(v.link || ''));
  if (m) try { const pub = pcApi_('showpublink', { code: m[1] }).metadata || {}; if (pub.fileid && !pub.isfolder) del[pub.fileid] = pub.name || 'fájl'; } catch (e) { }
  Object.keys(del).forEach(id => { try { pcApi_('deletefile', { fileid: Number(id) }); } catch (e) { Logger.log('pcVidDelete_: ' + e); } });
  const n = Object.keys(del).length; out.done = n ? n + ' fájl' : ''; return out; }
/** Új kártyák pCloud-mappája azonnal (Ervin, 2026-12-14: „létrehozok egy kártyát és nem jelenik meg a pCloudban”). a: {projectId, ids} */
function pcVidEnsure_(u, a) {
  if (!(u.role === 'admin' || u.role === 'editor')) throw new Error('FORBIDDEN: Ezt a projektvezető teheti meg.');
  const sh = sheetFor_('projects'), row = findRow_(sh, str_(a && a.projectId, 64)); if (!row) throw new Error('A projekt nem található.');
  const p = readRow_('projects', sh, row), ids = (Array.isArray(a && a.ids) ? a.ids : []).map(x => str_(x, 40));
  if (!pcTok_()) return { note: 'a pCloud nincs összekapcsolva' };
  const vids = parseVideos_(p.videos), made = [], seen = {};
  /* önjavítás: ha egy kártya mappája hiányzik, és a projektmappában pontosan egy gazdátlan videómappa van (pl. a mappanév-szabály változása után), az kapja a nevet */
  try { const root = pcProjDir_(p), md = (pcApi_('listfolder', { path: root }).metadata || {}), subs = (md.contents || []).filter(c => c.isfolder).map(c => String(c.name)), want = {};
    vids.forEach(v => { want[pcCat_(v.name)] = 1; });
    const missing = Object.keys(want).filter(c => c && subs.indexOf(c) < 0), orph = (md.contents || []).filter(c => c.isfolder && !want[String(c.name)] && !/^(nyers|raw|_|zene|music|export|ugyfel|client)/i.test(String(c.name)));
    if (missing.length === 1 && orph.length === 1) { pcApi_('renamefolder', { folderid: Number(orph[0].folderid), toname: missing[0] }); made.push(orph[0].name + ' → ' + missing[0]); seen[missing[0]] = 1; }
  } catch (e) { Logger.log('pcVidEnsure_ önjavítás: ' + e); }
  vids.filter(v => !ids.length || ids.indexOf(v.id) >= 0).forEach(v => { const c = pcCat_(v.name); if (!c || seen[c]) return; seen[c] = 1; let had = true; try { pcApi_('listfolder', { path: pcProjDir_(p) + '/' + c, nofiles: 1 }); } catch (e) { had = false; } pcVidDir_(p, v.name); if (!had) made.push(c); });
  return { made: made }; }
/** A kártya átnevezése után a pCloud-mappa / fájl átnevezése – külön, látható hívás (Ervin, 2026-12-14: „nem megy” – a hiba így kiderül). a: {projectId, id, old} */
function pcVidRename_(u, a) {
  if (!(u.role === 'admin' || u.role === 'editor')) throw new Error('FORBIDDEN: Ezt a projektvezető teheti meg.');
  const sh = sheetFor_('projects'), row = findRow_(sh, str_(a && a.projectId, 64)); if (!row) throw new Error('A projekt nem található.');
  const p = readRow_('projects', sh, row), vids = parseVideos_(p.videos), v = vids.find(x => x.id === str_(a && a.id, 40)); if (!v) throw new Error('A videó nem található.');
  if (!pcTok_()) return { note: 'a pCloud nincs összekapcsolva' };
  const r = pcRenameVid_(p, v, str_(a && a.old, 120), vids, true);
  if (r.folder || r.file) logEvent_(u, 'pCloud átnevezés', p.name, [r.folder, r.file].filter(Boolean).join(' · '));
  return r; }
/* jóváhagyott videó fájlja: verziószám nélküli, tiszta név (pl. margo_1_v5.mp4 → short_video_1.mp4) – Ervin, 2026-12-07. A link nem változik. */
function pcCleanName_(fileid, vname, p) {
  try { const st = pcApi_('stat', { fileid: Number(fileid) }).metadata || {}; const ext = (String(st.name || '').match(/\.([a-z0-9]+)$/i) || [, 'mp4'])[1].toLowerCase(), want = (p ? pcFileBase_(p, vname) : pcVidSlug_(vname)) + '.' + ext;
    if (String(st.name) === want) return false;
    const sib = (pcApi_('listfolder', { folderid: Number(st.parentfolderid) }).metadata.contents || []).some(c => !c.isfolder && String(c.name) === want && Number(c.fileid) !== Number(fileid));
    if (sib) return false;   // ilyen nevű másik fájl van ott: nem írjuk felül
    pcApi_('renamefile', { fileid: Number(fileid), toname: want }); return true; } catch (e) { Logger.log('pcCleanName_: ' + e); return false; } }
function pcPruneOld_(pid, vid) {
  if (!pcTok_()) return 0;
  const p = readAll_('projects').find(x => x.id === pid); if (!p) return 0;
  const v = parseVideos_(p.videos).find(x => x.id === vid); if (!v || v.st !== 'jovahagyva') return 0;   // azóta újranyitották: nem törlünk
  const m = /[?&]code=([A-Za-z0-9]+)/.exec(String(v.link || '')); if (!m || !/pcloud\.(link|com)/i.test(String(v.link))) return 0;   // nem pCloud-link: nincs teendő
  const pub = pcApi_('showpublink', { code: m[1] }).metadata || {}; const keepId = Number(pub.fileid) || 0; if (!keepId) return 0;
  const st = pcApi_('stat', { fileid: keepId }).metadata || {}, dir = Number(st.parentfolderid) || 0; if (!dir) return 0;
  const fo = pcApi_('listfolder', { folderid: dir, timeformat: 'timestamp' }).metadata || {};
  if (!pcVidSlugOk_(fo.name, v.name)) return 0;   // biztonság: csak a videó saját mappájában törlünk
  /* a kategória közös mappájában (több videó) csak ennek a videónak a saját változatai törlődnek; a régi, videónkénti mappában minden más fájl */
  const own = String(fo.name) === pcCat_(v.name), mine = n => [pcFileBase_(p, v.name), pcVidSlug_(v.name)].some(b => String(n).indexOf(b + '_v') === 0 || String(n).replace(/\.[^.]+$/, '') === b);
  /* a régebbi elnevezésű változatok is (Ervin, 2026-12-19 – pl. 1107_vegan_summit_aftermovie_v2 a …_2026_aftermovie mellett): ugyanaz a törzs (_vN és kiterjesztés nélkül), és nem újabb, mint a megtartott */
  const stem = n => String(n).replace(/\.[^.]+$/, '').replace(/_v\d+$/i, '').toLowerCase(), kt = Number((pcApi_('stat', { fileid: keepId, timeformat: 'timestamp' }).metadata || {}).modified) || 0;
  const same = c => PC_VID_EXT_.test(String(c.name)) && stem(c.name) === stem(st.name) && (Number(c.modified) || 0) <= kt;
  let del = (fo.contents || []).filter(c => !c.isfolder && Number(c.fileid) !== keepId && (!own || mine(c.name) || same(c)));
  if (del.length) { const other = {}; parseVideos_(p.videos).forEach(x => { if (x.id === v.id) return; const q = Number((/[?&]fileid=(\d+)/.exec(String(x.link || '')) || [])[1] || 0); if (q) { other[q] = 1; return; }
      const cm = /[?&]code=([A-Za-z0-9]+)/.exec(String(x.link || '')); if (cm && /pcloud\.(link|com)/i.test(String(x.link))) try { const mm = (pcApi_('showpublink', { code: cm[1] }) || {}).metadata || {}; if (!mm.isfolder && mm.fileid) other[Number(mm.fileid)] = 1; } catch (e) { } });
    del = del.filter(c => !other[Number(c.fileid)]); }   // más kártya linkjének fájlja soha
  pcCleanName_(keepId, v.name, p);
  del.forEach(c => { try { pcApi_('deletefile', { fileid: c.fileid }); } catch (e) { Logger.log('Régi verzió törlése: ' + e); } });
  if (del.length) try { logEvent_({ name: 'Automatikus', role: 'admin' }, 'pCloud', String(p.name || ''), String(v.name || '') + ': ' + del.length + ' korábbi verzió törölve (a pCloud kukájából visszaállítható) – megmaradt: ' + String(st.name || '')); } catch (e) { }
  return del.length; }

/* ===== Projekt-mappa megosztása: link, jelszó, lejárat, letöltési korlát (Ervin, 2026-12-04) – csak az ügyvezető és a termelési vezető =====
   A beállítás a projekthez (Script Property: pclink:<projekt>) tárolódik; a pCloud-link a projekt mappájára mutat (minden videó benne). */
function pcLinkMgr_(u) { if (!u || (u.role !== 'admin' && u.role !== 'editor')) throw new Error('Ezt csak az ügyvezető vagy a termelési vezető állíthatja.'); }
/** Megosztás célja: a projekt mappája, vagy (a.vid) egy kártya saját mappája – kártyánként külön link, jelszó, lejárat (Ervin, 2026-12-14) */
function pcLinkTgt_(p, a) { const vid = str_(a && a.vid, 40); if (!vid) return { key: p.id, path: pcProjDir_(p), v: null };
  const v = parseVideos_(p.videos).find(x => x.id === vid); if (!v) throw new Error('A kártya nem található.');
  const c = pcCat_(v.name); return { key: p.id + '|' + c, path: pcProjDir_(p) + '/' + c, v: v }; }
function pcLinkGet_(pid) { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('pclink:' + pid) || 'null'); } catch (e) { return null; } }
function pcLinkPut_(pid, o) { const P = PropertiesService.getScriptProperties(); if (o) P.setProperty('pclink:' + pid, JSON.stringify(o)); else P.deleteProperty('pclink:' + pid); }
function pcloudProjLink_(u, a) { return PC_PERF_ ? pcloudProjLink0_(u, a) : pcPerfRun_('link', () => pcloudProjLink0_(u, a)); }
function pcloudProjLink0_(u, a) {
  pcLinkMgr_(u); const pid = str_(a && a.projectId, 64), p = readAll_('projects').find(x => x.id === pid); if (!p) throw new Error('A projekt nem található.');
  const tk = pcTok_(); if (!tk) throw new Error('A pCloud nincs összekapcsolva (Beállítások → pCloud).');
  const T = pcLinkTgt_(p, a), path = T.path, cur = pcLinkGet_(T.key); let exists = false, fid = 0;
  /* gyors út: a már ismert mappa-azonosító (a link mentésekor / feltöltéskor tárolt) – nincs pCloud-hívás, az ablak azonnal megnyílik (Ervin, 2026-12-04) */
  try { fid = Number(cur && cur.fid) || Number(CacheService.getScriptCache().get('pc_dir_' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, path, Utilities.Charset.UTF_8)))) || 0; } catch (e) { fid = 0; }
  if (fid) exists = true;
  else if (a && a.web) try { fid = Number((pcApi_('listfolder', { path: path, nofiles: 1 }).metadata || {}).folderid) || 0; exists = !!fid; } catch (e) { }   // a pCloud-hívás csak kérésre (lassú lehet) – az ablakhoz nem kell
  return { path: path, exists: exists, web: fid ? pcWebDir_(tk.host, fid) : '', link: cur && cur.link || '', hasPass: !!(cur && cur.pass), pw: cur && cur.pass && cur.pw || '', noDl: !!(cur && cur.nodl), expire: cur && cur.exp || '', maxdl: cur && cur.maxdl || 0, at: cur && cur.at || '', by: cur && cur.by || '', sentAt: cur && cur.sentAt || '', sentTo: cur && cur.sentTo || '' };
}
/** A projekt-mappa linkjének elküldése (előnézet után, a küldő saját címéről, mint az ügyfél-leveleknél) – a: {projectId, to, subject, text} (Ervin, 2026-12-04) */
function pcloudProjLinkMail_(u, a) { return pcPerfRun_('mail', () => pcloudProjLinkMail0_(u, a)); }
function pcloudProjLinkMail0_(u, a) {
  pcLinkMgr_(u); a = a || {}; const pid = str_(a.projectId, 64), p = readAll_('projects').find(x => x.id === pid); if (!p) throw new Error('A projekt nem található.');
  const T = pcLinkTgt_(p, a), cur = pcLinkGet_(T.key); if (!cur || !cur.link) throw new Error('Még nincs megosztó link – előbb hozd létre.');
  const tos = str_(a.to, 600).split(/\s*[,;]\s*/).map(x => x.trim()).filter(Boolean).filter((x, i, l) => l.indexOf(x) === i).slice(0, 8);
  if (!tos.length) throw new Error('Add meg, kinek menjen a link (e-mail-cím).');
  const bad = tos.find(x => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x)); if (bad) throw new Error('Érvénytelen e-mail-cím: ' + bad);
  let text = str_(a.text, 6000).trim(); if (!text) throw new Error('A levél szövege üres.');
  text = mailBtnText_(text, cur.link);   // a link a levélben egységes Lumos-gomb (a saját sora helyén, vagy a szöveg végén) – 2026-12-13
  const subj0 = str_(a.subject, 200).trim() || ('A projekt anyagai – ' + p.name + (T.v ? ' – ' + T.v.name : '')), live = clientMailLive_(), to = tos.join(', '), sendTo = live ? to : String(u.email || '');
  if (!sendTo) throw new Error('Tesztüzemben a levél neked menne, de nincs e-mail címed.');
  /* ugyanaz a küldés 10 percen belül újra (pl. „Nincs kapcsolat” után újrapróbálva, pedig kiment): nem megy ki kétszer */
  if (cur.sentAt && cur.sentTo === to && cur.sentHash === sha256hex_(text).slice(0, 16) && Date.now() - Date.parse(String(cur.sentAt).replace(' ', 'T')) < 600000) return { ok: true, test: !live, to: to, repeat: true };
  const subj = (live ? '' : '[TESZT – valójában neki: ' + to + '] ') + subj0, sig0 = signatureFor_(u), sig = sig0 && clientEn_(p) ? sigEn_(sig0, u.name) : sig0;
  const btnL = clientEn_(p) ? 'Open the project files' : 'A projekt anyagainak megnyitása', html = '<div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.55">' + mailBtnHtml_(mailTextHtml_(text), cur.link, btnL) + '</div>' + (sig ? '<br>' + sig.html : '');
  pcPerfMark_('send…');
  const ok = gmailSend_(sendTo, subj, mailTextPlain_(mailBtnPlain_(text, cur.link)) + (sig ? '\n\n' + sig.text : ''), Object.assign(mailOptsFor_(u, html), { name: u.name || 'Lumos Motion', __keepFrom: 1 }));
  if (!ok) throw new Error('A levél nem ment ki – próbáld újra.');
  cur.sentAt = now_(); cur.sentTo = to; cur.sentBy = u.name; cur.sentHash = sha256hex_(text).slice(0, 16); pcLinkPut_(T.key, cur);
  logEvent_(u, 'pCloud-megosztás elküldve', p.name, (live ? '' : 'TESZT · ') + to);
  clientMailTplSave_(p, 'dirMail', a);   // ennek az ügyfélnek legközelebb ez a szöveg jön (2026-12-14)
  return { ok: true, test: !live, to: to };
}
/** a: {projectId, password (új jelszó, vagy ''), clearPass (1: jelszó törlése → új link), expire ('YYYY-MM-DD' vagy ''), maxdl (0 = korlátlan), create (1), remove (1: megosztás megszüntetése)} */
function pcloudProjLinkSet_(u, a) { return pcPerfRun_('linkset', () => pcloudProjLinkSet0_(u, a)); }
function pcloudProjLinkSet0_(u, a) {
  pcLinkMgr_(u); a = a || {}; const pid = str_(a.projectId, 64), p = readAll_('projects').find(x => x.id === pid); if (!p) throw new Error('A projekt nem található.');
  const tk = pcTok_(); if (!tk) throw new Error('A pCloud nincs összekapcsolva (Beállítások → pCloud).');
  const T = pcLinkTgt_(p, a); let cur = pcLinkGet_(T.key);
  if (a.remove) { if (cur && cur.linkid) { try { pcApi_('deletepublink', { linkid: cur.linkid }); } catch (e) { } } pcLinkPut_(T.key, null); logEvent_(u, 'pCloud-megosztás', p.name, 'megszüntetve'); return pcloudProjLink_(u, { projectId: pid, vid: a.vid }); }
  const pass = String(a.password || ''); if (pass && pass.length < 6) throw new Error('A jelszó legalább 6 karakter legyen.');
  /* lejárat: nap + óra:perc (Ervin, 2026-12-07); csak nap esetén a nap vége. A pCloudnak Unix-időbélyegként adjuk át (budapesti idő szerint). */
  const em = /^(\d{4}-\d{2}-\d{2})(?:[ T](\d{2}):(\d{2}))?$/.exec(String(a.expire || '').trim()), maxdl = Math.max(0, Math.min(100000, Number(a.maxdl) || 0));
  const exp = em ? em[1] + (em[2] ? ' ' + em[2] + ':' + em[3] : '') : '';
  const expD = em ? Utilities.parseDate(em[1] + ' ' + (em[2] ? em[2] + ':' + em[3] + ':00' : '23:59:59'), SHEET_TZ, 'yyyy-MM-dd HH:mm:ss') : null;
  if (expD && expD.getTime() < Date.now()) throw new Error('A lejárat nem lehet a múltban.');
  const expTs = expD ? Math.floor(expD.getTime() / 1000) : '';
  if (cur && cur.linkid && a.clearPass) { try { pcApi_('deletepublink', { linkid: cur.linkid }); } catch (e) { } cur = null; }   // jelszó eltávolítása: csak új linkkel lehet (a pCloud nem tudja levenni)
  if (!cur || !cur.linkid) {
    const fid = pcFolder_(T.path), prm = { folderid: fid }; if (pass) prm.linkpassword = pass; if (expTs) prm.expire = expTs; if (maxdl) prm.maxdownloads = maxdl;
    const r = pcApi_('getfolderpublink', prm); cur = { linkid: r.linkid, code: r.code, link: pcPubUrl_(tk.host, r.code), pass: !!pass, pw: pass || '', exp: exp, maxdl: maxdl, fid: fid };
  } else {
    const prm = { linkid: cur.linkid }; let any = false;
    if (pass) { prm.linkpassword = pass; any = true; cur.pass = true; cur.pw = pass; }   // a jelszó megmarad (a vezetők később is látják / kimásolhatják – Ervin, 2026-12-04)
    if (exp !== (cur.exp || '')) { if (exp) prm.expire = expTs; else prm.deleteexpire = 1; any = true; cur.exp = exp; }
    if (maxdl !== (Number(cur.maxdl) || 0)) { prm.maxdownloads = maxdl; any = true; cur.maxdl = maxdl; }
    if (any) pcApi_('changepublink', prm);
  }
  /* letöltés engedélyezése / tiltása (csak megtekintés): a pCloud nyilvános API-ja ezt nem dokumentálja – megpróbáljuk, és ellenőrizzük, hogy érvényesült-e (Ervin, 2026-12-04) */
  if (a.dl !== undefined && a.dl !== null && a.dl !== '') { const want = Number(a.dl) ? 1 : 0;
    if (want !== (cur.nodl ? 0 : 1)) { let ok = false;
      try { pcApi_('changepublink', { linkid: cur.linkid, candownload: want }); const m = pcApi_('showpublink', { code: cur.code }) || {}; const v = m.candownload !== undefined ? m.candownload : (m.metadata || {}).candownload; ok = v !== undefined && !!Number(v) === !!want; } catch (e) { }
      if (!ok) { cur.at = now_(); cur.by = u.name; pcLinkPut_(T.key, cur); throw new Error('A letöltés tiltását a pCloud a programozott hozzáférésen (API) keresztül nem engedi – ezt a pCloud webes felületén lehet beállítani (Megosztás → Download). A többi beállítás elmentve.'); }
      cur.nodl = !want; } }
  cur.at = now_(); cur.by = u.name; pcLinkPut_(T.key, cur);
  logEvent_(u, 'pCloud-megosztás', p.name, [cur.pass ? 'jelszóval' : 'jelszó nélkül', cur.exp ? 'lejár: ' + cur.exp : 'nem jár le', cur.maxdl ? 'max. ' + cur.maxdl + ' letöltés' : 'korlátlan letöltés'].join(' · '));
  return pcloudProjLink_(u, { projectId: pid, vid: a.vid });
}

/* ===== Törölt projekt pCloud-mappája (Ervin, 2026-12-07 – „amikor kitörlünk egy projektet, töröld ki a pcloud mappáját is”) =====
   A mappa a pCloud kukájába kerül (onnan visszaállítható). Biztonság: csak a gyökér alatti, a projekt nevéből és dátumából képzett mappa,
   és csak ha jelenleg egyetlen meglévő projekt sem ugyanabba a mappába tölt. */
function pcProjDirQueue_(name, date, pid) {
  if (typeof dbOn_ === 'function' && dbOn_()) { try { neonSql_([{ query: JOBS_DDL_ }, { query: 'INSERT INTO lpm_jobs (fn, args) VALUES ($1, $2::jsonb)', params: ['pcProjDirDelete_', JSON.stringify([name, date, pid])] }]); return; } catch (e) { Logger.log('pCloud-mappa törlés sorba: ' + e); } }
  pcProjDirDelete_(name, date, pid); }
/* biztonság (2026-12-13): fájlt tartalmazó mappát (akár almappában) az app sosem tesz a kukába – csak a teljesen üres mappaszerkezetet */
function pcHasFiles_(fid) { let any = false; const w = m => (m.contents || []).forEach(c => { if (any) return; if (c.isfolder) w(c); else any = true; });
  try { w(pcApi_('listfolder', { folderid: Number(fid), recursive: 1 }).metadata || {}); } catch (e) { return true; } return any; }
function pcProjDirDelete_(name, date, pid) {
  if (!pcTok_()) return 0;
  /* az app által létrehozott fő mappa (azonosító alapján – átnevezés után is megtalálja) a kukába kerül */
  const rec = pid ? pcProjRec_()[pid] : null; if (pid) try { pcProjRecSet_(pid, null); } catch (e) { }
  if (rec && rec.f) { let m = null; try { m = pcApi_('listfolder', { folderid: Number(rec.f), nofiles: 1 }).metadata || null; } catch (e) { }
    if (m && !m.isdeleted && pcHasFiles_(rec.f)) { try { logEvent_({ name: 'Automatikus', role: 'admin' }, 'pCloud', String(name || ''), 'A törölt projekt mappája NEM került kukába, mert fájlok vannak benne: ' + String(m.name || '')); } catch (e) { } return 0; }
    if (m && !m.isdeleted) { pcApi_('deletefolderrecursive', { folderid: Number(rec.f) }); try { pcLinkPut_(pid, null); } catch (e) { }
      try { logEvent_({ name: 'Automatikus', role: 'admin' }, 'pCloud', String(name || ''), 'A törölt projekt mappája a pCloud kukájába került: ' + String(m.name || '')); } catch (e) { } return 1; } }
  const path = pcProjDir_({ name: name, date: date }), root = pcRoot_();
  if (!path || path.indexOf(root + '/') !== 0 || path.split('/').filter(Boolean).length < root.split('/').filter(Boolean).length + 2) return 0;
  if (readAll_('projects').some(x => x.id !== pid && pcProjDir_(x) === path)) return 0;   // egy másik projekt is ezt a mappát használja
  let md; try { md = pcApi_('listfolder', { path: path, nofiles: 1 }).metadata || {}; } catch (e) { return 0; }   // nincs ilyen mappa: kész
  if (!md.folderid || md.isdeleted || String(md.name) !== path.split('/').pop()) return 0;
  if (pcHasFiles_(md.folderid)) { try { logEvent_({ name: 'Automatikus', role: 'admin' }, 'pCloud', String(name || ''), 'A törölt projekt mappája NEM került kukába, mert fájlok vannak benne: ' + path); } catch (e) { } return 0; }
  pcApi_('deletefolderrecursive', { folderid: Number(md.folderid) });
  try { if (pid) pcLinkPut_(pid, null); } catch (e) { }
  try { logEvent_({ name: 'Automatikus', role: 'admin' }, 'pCloud', String(name || ''), 'A törölt projekt mappája a pCloud kukájába került: ' + path); } catch (e) { }
  return 1; }
/* egyszeri pótlás: a korábban törölt projektek (napló: „Projekt törölve”) megmaradt mappái */
function pcProjDirSweep_() { const P = PropertiesService.getScriptProperties(); if (P.getProperty('PC_DIRSWEEP_1')) return 0; let n = 0;
  try { (typeof dbGetLog_ === 'function' ? dbGetLog_() : []).filter(r => r.action === 'Projekt törölve').forEach(r => { const d = (/Dátum: (\d{4}-\d{2}-\d{2})/.exec(String(r.details || '')) || [])[1]; if (!d) return; try { n += pcProjDirDelete_(r.subject, d, '') || 0; } catch (e) { Logger.log('pcProjDirSweep: ' + e); } }); P.setProperty('PC_DIRSWEEP_1', String(Date.now())); } catch (e) { Logger.log('pcProjDirSweep: ' + e); }
  return n; }

/* ===== A projekt-mappa teljessé tétele kiküldés előtt (Ervin, 2026-12-07 – „a link csak az 1. videót mutatja”) =====
   A jóváhagyott videók pCloud-fájljai közül, amelyek nincsenek a projekt mappájában (pl. a projekt korábbi nevű mappájában), az eredeti fájl
   átkerül a projekt mappájába: <projekt>/<videó neve>/. A meglévő linkek nem változnak (a pCloud-link a fájlhoz tartozik). Nem pCloud-linkkel (YouTube, Drive) nincs teendő. */
function pcloudProjCollect_(u, a) { return pcPerfRun_('collect', () => pcloudProjCollect0_(u, a)); }
function pcloudProjCollect0_(u, a) {
  pcLinkMgr_(u); const pid = str_(a && a.projectId, 64), p = readAll_('projects').find(x => x.id === pid); if (!p) throw new Error('A projekt nem található.');
  if (!pcTok_()) return { copied: 0, missing: [] };
  const dir = pcProjDir_(p), root = pcFolder_(dir), have = {};
  const walk = (m) => (m.contents || []).forEach(c => { if (c.isfolder) walk(c); else have[Number(c.fileid)] = 1; });
  try { walk(pcApi_('listfolder', { folderid: root, recursive: 1 }).metadata || {}); } catch (e) { }
  let copied = 0; const missing = [];
  parseVideos_(p.videos).filter(v => v.st === 'jovahagyva').forEach(v => {
    const m = /[?&]code=([A-Za-z0-9]+)/.exec(String(v.link || ''));
    if (!m || !/pcloud\.(link|com)/i.test(String(v.link))) { if (v.link) missing.push(v.name); return; }
    try { const pub = pcApi_('showpublink', { code: m[1] }).metadata || {};
      if (pub.isfolder) return;   // mappa-link: nem másolunk
      const fid = Number(pub.fileid) || 0; if (!fid) return; if (have[fid]) { pcCleanName_(fid, v.name, p); return; }
      const to = pcVidDir_(p, v.name);
      /* az eredeti fájlt helyezzük át (a meglévő link ugyanúgy működik, nincs dupla példány); a korábban ide tett másolat törlődik (Ervin, 2026-12-07) */
      (pcApi_('listfolder', { folderid: to }).metadata.contents || []).filter(c => !c.isfolder && Number(c.fileid) !== fid && String(c.name) === String(pub.name) && Number(c.size) === Number(pub.size)).forEach(c => { try { pcApi_('deletefile', { fileid: c.fileid }); } catch (e) { } });
      pcApi_('renamefile', { fileid: fid, tofolderid: to }); pcCleanName_(fid, v.name, p); copied++;
    } catch (e) { Logger.log('pcloudProjCollect: ' + v.name + ': ' + e); missing.push(v.name); } });
  if (copied) try { logEvent_(u, 'pCloud', p.name, copied + ' videó áthelyezve a projekt mappájába (kiküldés előtt)'); } catch (e) { }
  return { copied: copied, missing: missing };
}

/* ===== A projekt pCloud-mappájában az almappák angolra fordítása (Ervin, 2026-12-09) =====
   A „N_Név” előtagot megtartja (sorrend), csak a nevet fordítja; a videók mappáit (short_video_1…) és a már angol neveket nem bántja. A linkek nem változnak. */
function pcloudProjTrFolders_(u, a) { return pcPerfRun_('trfold', () => {
  pcLinkMgr_(u); const pid = str_(a && a.projectId, 64), p = readAll_('projects').find(x => x.id === pid); if (!p) throw new Error('A projekt nem található.');
  if (!pcTok_()) throw new Error('A pCloud nincs összekötve.');
  const vids = parseVideos_(p.videos).map(v => pcVidSlug_(v.name)).concat(parseVideos_(p.videos).map(v => pcSlug_(v.name)), parseVideos_(p.videos).map(v => pcCat_(v.name)));
  const walk = (fid, depth, out) => { (pcApi_('listfolder', { folderid: fid, nofiles: 1 }).metadata.contents || []).filter(c => c.isfolder).forEach(c => { if (vids.indexOf(String(c.name)) >= 0) return; out.push(c); if (depth < 2) walk(Number(c.folderid), depth + 1, out); }); return out; };
  const F = walk(pcFolder_(pcProjDir_(p)), 0, []);
  const split = n => { const m = /^(\d{1,3}[_\s.-]+)(.+)$/.exec(String(n)); return m ? [m[1], m[2].replace(/_/g, ' ')] : ['', String(n).replace(/_/g, ' ')]; };
  const names = F.map(c => split(c.name)[1]).filter(n => /[áéíóöőúüű]|[a-z]/i.test(n));
  const tr = trFolderNames_(names); let n = 0; const done = [];
  F.forEach(c => { const [pre, nm] = split(c.name), en = tr[nm]; if (!en || en.toLowerCase() === nm.toLowerCase()) return;
    const to = (pre + en).replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120);
    try { pcApi_('renamefolder', { folderid: Number(c.folderid), toname: to }); n++; done.push(c.name + ' → ' + to); } catch (e) { Logger.log('trfold: ' + c.name + ': ' + e); } });
  if (n) try { logEvent_(u, 'pCloud', p.name, n + ' mappa angolra átnevezve: ' + done.join('; ').slice(0, 900)); } catch (e) { }
  return { renamed: n, list: done };
}); }

/* ===== Jelszavas pCloud-megosztás a belső nézetben (Ervin, 2026-12-09: „most sem látom”) =====
   A projekt saját megosztásának jelszavát az app tudja; egy kézzel készített (más) megosztásét a vezető egyszer megadja, az app a pCloudnál ellenőrzi
   és a megosztás kódjához menti – onnantól a projekt vezetői és vágója is látják a fotókat. A jelszót a felület nem mutatja, csak a galéria használja. */
function pcCodeOf_(link) { const m = /[?&#]code=([A-Za-z0-9]+)/.exec(String(link || '')); return m ? m[1] : ''; }
function pcLinkPwAuth_(u, a) { const pid = str_(a && a.projectId, 64), p = readAll_('projects').find(x => x.id === pid); if (!p) throw new Error('A projekt nem található.');
  const code = pcCodeOf_(a && a.link); if (!code) throw new Error('Ez nem pCloud-megosztási link.');
  const mgr = u && (u.role === 'admin' || u.role === 'editor');
  if (!mgr && !(u && u.crewId && readAll_('crewAssign').some(r => r.projectId === pid && r.crewId === u.crewId))) throw new Error('FORBIDDEN: Ehhez a projekthez nincs hozzáférésed.');
  const own = parseVideos_(p.videos).some(v => pcCodeOf_(v.link) === code) || ((pcLinkGet_(pid) || {}).code === code);
  if (!own) throw new Error('FORBIDDEN: Ez a megosztás nem ehhez a projekthez tartozik.');
  return { p: p, pid: pid, code: code, mgr: mgr }; }
function pcLinkPw_(u, a) { const c = pcLinkPwAuth_(u, a), cur = pcLinkGet_(c.pid);
  if (cur && cur.code === c.code && cur.pw) return { pw: cur.pw };
  return { pw: PropertiesService.getScriptProperties().getProperty('pcpw:' + c.code) || '', canSet: !!c.mgr }; }
function pcLinkPwSet_(u, a) { pcLinkMgr_(u); const c = pcLinkPwAuth_(u, a), pw = String(a && a.pw || '');
  if (!pw) throw new Error('Add meg a jelszót.'); if (pw.length > 200) throw new Error('A jelszó legfeljebb 200 karakter lehet.');
  let ok = false, why = '';
  ['eapi', 'api'].some(h => { try { const r = JSON.parse(UrlFetchApp.fetch('https://' + h + '.pcloud.com/showpublink?code=' + encodeURIComponent(c.code) + '&linkpassword=' + encodeURIComponent(pw), { muteHttpExceptions: true }).getContentText() || '{}');
    if (r.result === 0) { ok = true; return true; } if (r.result !== 7001) why = r.error || ('hiba ' + r.result); } catch (e) { why = String(e); } return false; });
  if (!ok) throw new Error(why ? 'A pCloud nem fogadta el a jelszót: ' + why : 'A megosztás nem található.');
  PropertiesService.getScriptProperties().setProperty('pcpw:' + c.code, pw);
  try { logEvent_(u, 'pCloud', c.p.name, 'megosztás jelszava elmentve (belső nézethez)'); } catch (e) { }
  return { pw: pw }; }

/* ===== Nyersanyag feltöltése egyenesen a nyersanyag-kártyába (Ervin, 2026-12-10: „a nyersanyaghoz külön kártya, és abba feltölteni”) =====
   A fájlok (akár egész mappa, almappákkal) a böngészőből a videókkal azonos úton mennek fel: az átmeneti mappába, majd a fő kapcsolat
   áthelyezi őket a projekt mappájának raw_footage almappájába, EREDETI néven (ütközésnél „név (2).ext”). Az első fájl után az app
   megosztó linket készít a raw_footage mappára, és az a kártyára kerül – ezt kapja meg az ügyfél. Csak az ügyvezető és a termelési vezető. */
const PC_RAW_DIR_ = 'raw_footage';
function pcRawSeg_(t) { return String(t || '').normalize('NFC').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/^\.+/, '').slice(0, 120); }
function rawCard_(pid, id) { const p = readAll_('projects').find(x => x.id === pid); if (!p) throw new Error('A projekt nem található.'); const c = rawOf_(p).find(x => x.id === id); if (!c) throw new Error('A kártya már nem létezik – frissítsd az oldalt.'); return { p: p, c: c }; }
function rawUpStart_(u, a) {
  rawMgr_(u); a = a || {}; const pid = str_(a.projectId, 64), id = str_(a.id, 40), name = pcRawSeg_(str_(a.name, 250)), size = Number(a.size) || 0;
  if (!pcTok_() || !pcUpTok_()) throw new Error('A pCloud-feltöltés még nincs bekapcsolva (Beállítások → pCloud).');
  if (!name || !(size > 0)) throw new Error('Üres vagy ismeretlen fájl: ' + (a.name || ''));
  if (size > 200 * 1024 * 1024 * 1024) throw new Error('A fájl túl nagy (legfeljebb 200 GB): ' + name);
  const k = rawCard_(pid, id), base = pcProjDir_(k.p) + '/' + PC_RAW_DIR_;
  const sub = String(a.rel || '').split('/').slice(0, -1).map(pcRawSeg_).filter(Boolean).slice(0, 6).join('/'), path = base + (sub ? '/' + sub : '');
  try { pcUpsCleanup_(); } catch (e) { }
  const fid = pcFolder_(path), sd = pcUpDir_(), ut = pcUpTok_(), up = 'r' + Utilities.getUuid().replace(/-/g, '').slice(0, 20);
  const ext = (String(name).match(/\.([a-z0-9]{1,8})$/i) || [, 'bin'])[1].toLowerCase(), tmp = up + '.' + ext;
  withLock_(() => { const m = pcUps_(); m[up] = { raw: id, sd: sd, fid: fid, path: path, base: base, tmp: tmp, pid: pid, name: name, size: size, by: u.id, t: Date.now() }; pcUpsSave_(m); });
  return { up: up, direct: 1, url: 'https://' + ut.host + '/uploadfile', token: ut.tok, folderid: sd, filename: tmp, folder: path };
}
function rawUpDone_(u, a) {
  rawMgr_(u); const up = str_(a && a.up, 40), x = pcUpGet_(u, up), tk = pcTok_(); if (x.done) return x.done;
  if (!x.raw) throw new Error('Ez nem nyersanyag-feltöltés.');
  const fid0 = Number(a && a.fileid) || 0; let f = null;
  if (fid0) { try { const m = pcApi_('stat', { fileid: fid0 }).metadata || {}; if (Number(m.parentfolderid) === Number(x.sd) && Number(m.size) === Number(x.size)) f = m; } catch (e) { } }
  if (!f) (pcApi_('listfolder', { folderid: x.sd }).metadata.contents || []).forEach(c => { if (!c.isfolder && (Number(c.fileid) === fid0 || String(c.name) === x.tmp) && Number(c.size) === Number(x.size)) f = c; });
  if (!f) throw new Error('PC_NOT_YET: a feltöltött fájl még nem látszik a pCloudon.');
  /* eredeti név; ha már van ilyen: „név (2).ext” */
  const have = {}; (pcApi_('listfolder', { folderid: x.fid }).metadata.contents || []).forEach(c => { if (!c.isfolder) have[String(c.name).toLowerCase()] = 1; });
  const m0 = /^(.*?)(\.[^.]{1,8})?$/.exec(x.name), stem = m0[1] || 'file', ex = m0[2] || ''; let target = x.name;
  for (let i = 2; have[target.toLowerCase()] && i < 500; i++) target = stem + ' (' + i + ')' + ex;
  pcApi_('renamefile', { fileid: f.fileid, tofolderid: x.fid, toname: target });
  /* a kártya linkje: a raw_footage mappa megosztó linkje (egyszer készül, utána ugyanaz marad) */
  const baseId = pcFolder_(x.base), web = pcWebDir_(tk.host, baseId);
  const r = rawEdit_(u, x.pid, L => { const c = L.find(y => y.id === x.raw); if (!c) return null;
    if (!c.link) { const pl = pcApi_('getfolderpublink', { folderid: baseId }); c.link = pcPubUrl_(tk.host, pl.code); }
    c.dir = x.base; c.web = web; c.files = (c.files || []).concat([{ n: (x.path.length > x.base.length ? x.path.slice(x.base.length + 1) + '/' : '') + target, s: x.size }]).slice(-500); return c.link; });
  const res = { name: target, size: x.size, link: r.out || '', project: projectView_(fullProject_(r.p), u) };
  withLock_(() => { const m = pcUps_(); if (m[up]) { m[up] = { done: { name: target, size: x.size, link: r.out || '' }, by: x.by, t: Date.now() }; pcUpsSave_(m); } });
  logEvent_(u, 'Nyersanyag feltöltve', String(r.p.name || ''), target + ' (' + (Math.round(x.size / 1048576 * 10) / 10).toLocaleString('hu-HU') + ' MB) → ' + x.path);
  return res;
}

/* ===== Egyszeri pCloud-rendrakás (Ervin, 2026-12-11) =====
   1) „minden régi, még futó projekt kapjon fő mappát” – a futó (nem kész, nem lemondott) projektekhez háttérfeladat: pcProjEnsure_(id, 1).
   2) „a dátum nélküli jégvarázs mappán belül több hónap munkája van – alakítsd át a meglévő struktúrává”: a /<gyökér>/2026/jegvarazs alatti
      hónapnap nevű mappák (pl. kesz/0619) a dátum szerint egyező Jégvárázs-projekthez kerülnek. A kész videók mappája maga lesz a projekt fő mappája
      (átnevezve <hónapnap>_<projekt> névre, így a rajta lévő megosztó linkek tovább működnek); a lazán ott lévő videók a kártyakategória mappájába
      kerülnek (short_video, interju …); a nyersanyag-jellegű mappák tartalma a raw_footage mappába. Törlés csak a kiürült mappákra (deletefolder: csak üreset töröl).
   Biztonság: egyszer fut (PC_MIG1 tulajdonság), csak a céges tokennel (a gyors úton nem); a jelentés az app naplójában (pCloud) és a PC_MIGREP_* tulajdonságokban. */
const PC_MIG_FLAG_ = 'PC_MIG1', PC_MIG_KEY_ = 'jegvarazs';
function pcMigOnce_() {
  if (!pcTok_()) return 0;
  const P = PropertiesService.getScriptProperties(); let go = false;
  withLock_(() => { const f = String(P.getProperty(PC_MIG_FLAG_) || ''); if (/^done/.test(f)) return; const t = Number((/^run@(\d+)/.exec(f) || [])[1] || 0);
    if (t && Date.now() - t < 12 * 60e3) return; P.setProperty(PC_MIG_FLAG_, 'run@' + Date.now()); go = true; });
  if (!go) return 0;
  const rep = { at: now_(), mig: null, backfill: [], err: [] };
  try { rep.mig = pcLegacyMig_(String(pcRoot_()) + '/2026', PC_MIG_KEY_); } catch (e) { rep.err.push('átrendezés: ' + String(e && e.message || e)); }
  try { rep.backfill = pcBackfillQueue_(); } catch (e) { rep.err.push('pótlás: ' + String(e && e.message || e)); }
  pcRepSave_(rep); P.setProperty(PC_MIG_FLAG_, 'done@' + Date.now());
  return 1;
}
/** a futó régi projektek fő mappája (háttérfeladatként, egyesével – a pcProjEnsure_ a szabályos nevű meglévő mappát átveszi, különben létrehozza) */
function pcBackfillQueue_() {
  const rec = pcProjRec_(), out = [];
  readAll_('projects').filter(p => p && p.id && p.status !== 'lemondva' && p.status !== 'atadva' && !rec[p.id] && /^\d{4}-\d{2}-\d{2}/.test(String(p.date || ''))).forEach(p => {
    out.push(String(p.date).slice(0, 10) + ' ' + String(p.name || ''));
    if (typeof dbOn_ === 'function' && dbOn_()) { try { neonSql_([{ query: JOBS_DDL_ }, { query: 'INSERT INTO lpm_jobs (fn, args) VALUES ($1, $2::jsonb)', params: ['pcProjEnsure_', JSON.stringify([p.id, 1])] }]); return; } catch (e) { Logger.log('pótlás – sorba tétel: ' + e); } }
    try { pcProjEnsure_(p.id, 1); } catch (e) { Logger.log('pótlás: ' + e); } });
  return out;
}
/** az ügyfél / projekt nevében „key”-t tartalmazó projektek régi, dátum nélküli mappájának átrendezése a szabályos szerkezetbe */
function pcLegacyMig_(yearPath, key) {
  const rep = { src: yearPath + '/' + key, projects: [], moved: [], deleted: [], left: [], err: [] };
  let src; try { src = pcApi_('listfolder', { path: rep.src, recursive: 1 }).metadata; } catch (e) { rep.none = 1; return rep; }
  if (!src || src.isdeleted || !src.folderid) { rep.none = 1; return rep; }
  const year = yearPath.split('/').pop(), yf = pcFolder_(yearPath);
  const projs = readAll_('projects').filter(p => p && p.status !== 'lemondva' && String(p.date || '').slice(0, 4) === year && pcSlug_(String(p.name || '') + ' ' + String(p.client || '')).indexOf(key) >= 0);
  rep.projects = projs.map(p => String(p.date).slice(0, 10) + ' ' + p.name + ' [' + pcCats_(p).join(', ') + ']');
  const dnum = s => { const m = /^(\d{2})(\d{2})$/.exec(s); return m && Number(m[1]) >= 1 && Number(m[1]) <= 12 && Number(m[2]) >= 1 && Number(m[2]) <= 31 ? Date.UTC(Number(year), Number(m[1]) - 1, Number(m[2])) : 0; };
  const dOf = d => { d = String(d || '').slice(0, 10); return /^\d{4}-\d{2}-\d{2}$/.test(d) ? Date.UTC(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10))) : 0; };
  const allD = p => { let L = []; try { L = JSON.parse(p.days || '[]') || []; } catch (e) { } return [p.date, p.endDate].concat((Array.isArray(L) ? L : []).map(x => x && x.d)).map(dOf).filter(Boolean); };
  const projOf = md => { const t = dnum(md); if (!t) return null; const ex = projs.filter(p => allD(p).indexOf(t) >= 0); if (ex.length === 1) return ex[0];   // a projekt bármelyik napja (több napos / több forgatási napos projekt)
    const c = projs.map(p => ({ p: p, d: Math.min.apply(null, allD(p).map(x => Math.abs(x - t) / 864e5).concat([999])) })).filter(x => x.d <= 10).sort((a, b) => a.d - b.d);
    return c.length && (c.length < 2 || c[0].d < c[1].d) ? c[0].p : null; };
  /* a hónapnap nevű mappák (pl. kesz/0619) és a fölöttük lévő „fajta” (kesz, nyers …) */
  /* projekt nélküli dátumos mappa (az app indulása előtti munka): ugyanúgy szabályos nevű mappa lesz – a név a megtalált projektek közös eleje (pl. jegvarazs_klima), különben a kulcs */
  const toks = projs.map(p => pcSlug_(p.name).split('_')); let base = []; if (toks.length) { base = toks[0].slice(); toks.forEach(t => { let i = 0; while (i < base.length && base[i] === t[i]) i++; base = base.slice(0, i); }); }
  const bname = base.join('_').indexOf(key) >= 0 ? base.join(' ') : key, noP = {};
  const noProj = md => noP[md] || (noP[md] = { id: '', name: bname, date: year + '-' + md.slice(0, 2) + '-' + md.slice(2), videos: '[]', _x: 'x' + md });
  const groups = []; const walk = (m, segs) => (m.contents || []).filter(c => c.isfolder).forEach(c => { const nm = String(c.name).trim();
    if (/^\d{4}$/.test(nm) && dnum(nm)) { const p = projOf(nm) || noProj(nm); groups.push({ id: Number(c.folderid), md: nm, kind: segs.join('/'), p: p, path: [rep.src].concat(segs, nm).join('/') }); }
    else if (segs.length < 3) walk(c, segs.concat(nm)); });
  walk(src, []);
  const isDone = k => !k || /^(kesz|final|finals|vegleges|veglegesek|export|exportok|leadott|atadott)$/.test(pcSlug_(k.split('/').pop()));
  const isRaw = k => /(nyers|raw|footage|forgat|felvetel|rushes)/.test(pcSlug_(k));
  const L = (m) => pcApi_('listfolder', { folderid: Number(m) }).metadata || {};
  const byPid = {}; groups.forEach(g => { const k = g.p.id || g.p._x; (byPid[k] = byPid[k] || []).push(g); });
  Object.keys(byPid).forEach(pid => { const G = byPid[pid], p = G[0].p, def = pcProjDirDef_(p), nm = def.split('/').pop();
    try {
      let main = 0; try { const m = pcApi_('listfolder', { path: def, nofiles: 1 }).metadata || {}; if (!m.isdeleted) main = Number(m.folderid) || 0; } catch (e) { }
      const linkFid = p.id ? Number((pcLinkGet_(pid) || {}).fid) || 0 : 0, cand = G.find(g => isDone(g.kind));
      if (cand && (!main || main !== linkFid)) {   // a kész videók mappája lesz a fő mappa (a rajta lévő linkek megmaradnak)
        if (main) { pcMergeInto_(main, cand.id, rep, def); pcDelEmpty_(main, rep, def); }
        pcApi_('renamefolder', { folderid: cand.id, tofolderid: yf, toname: nm }); rep.moved.push(cand.path + ' → ' + def); main = cand.id; cand.used = 1;
      } else if (!main) main = pcFolder_(def);
      G.filter(g => !g.used).forEach(g => { const to = isDone(g.kind) ? main : Number(pcApi_('createfolderifnotexists', { folderid: main, name: isRaw(g.kind) ? PC_RAW_DIR_ : pcSlug_(g.kind.split('/').pop()) }).metadata.folderid);
        pcMergeInto_(g.id, to, rep, g.path); pcDelEmpty_(g.id, rep, g.path); });
      if (p.id) { pcProjRecSet_(pid, { f: main, s: '' }); pcProjEnsure_(pid, 1); } else rep.left.push(def + ' (nincs hozzá projekt az appban – szabályos nevet kapott)');
      pcNormalize_(main, p, rep, def);
      try { logEvent_({ name: 'Automatikus', role: 'admin' }, 'pCloud', String(p.name || ''), 'A régi „' + key + '” mappából átrendezve ide: ' + def); } catch (e) { }
    } catch (e) { rep.err.push(String(p.name) + ': ' + String(e && e.message || e)); } });
  /* a kiürült régi mappák (alulról felfelé) – csak az üreseket */
  const sweep = (id, path) => { let m; try { m = L(id); } catch (e) { return; } (m.contents || []).filter(c => c.isfolder).forEach(c => sweep(Number(c.folderid), path + '/' + c.name)); pcDelEmpty_(id, rep, path); };
  sweep(Number(src.folderid), rep.src);
  try { const m = L(src.folderid); if (!m.isdeleted) { const lst = (x, path) => (x.contents || []).forEach(c => { if (c.isfolder) lst(c, path + '/' + c.name); else rep.left.push(path + '/' + c.name); }); lst(pcApi_('listfolder', { folderid: Number(src.folderid), recursive: 1 }).metadata || {}, rep.src); } } catch (e) { }
  return rep;
}
/** mappa tartalmának áthelyezése egy másikba (azonos nevű almappák összefésülve; azonos nevű és méretű fájl nem íródik felül – marad és jelezzük) */
function pcMergeInto_(fromId, toId, rep, label) {
  if (Number(fromId) === Number(toId)) return;
  const from = pcApi_('listfolder', { folderid: Number(fromId) }).metadata || {}, have = (pcApi_('listfolder', { folderid: Number(toId) }).metadata || {}).contents || [];
  (from.contents || []).forEach(c => { try {
    const ex = have.find(h => !!h.isfolder === !!c.isfolder && String(h.name).toLowerCase() === String(c.name).toLowerCase());
    if (c.isfolder) { if (ex) { pcMergeInto_(c.folderid, ex.folderid, rep, label + '/' + c.name); pcDelEmpty_(c.folderid, rep, label + '/' + c.name); } else { pcApi_('renamefolder', { folderid: Number(c.folderid), tofolderid: Number(toId) }); rep.moved.push(label + '/' + c.name + '/'); } return; }
    if (ex && Number(ex.size) === Number(c.size)) { rep.left.push(label + '/' + c.name + ' (ugyanez már ott van)'); return; }
    const prm = { fileid: Number(c.fileid), tofolderid: Number(toId) };
    if (ex) { const mm = /^(.*?)(\.[^.]+)?$/.exec(String(c.name)); let i = 2; while (have.some(h => String(h.name).toLowerCase() === (mm[1] + '_' + i + (mm[2] || '')).toLowerCase())) i++; prm.toname = mm[1] + '_' + i + (mm[2] || ''); }
    pcApi_('renamefile', prm); rep.moved.push(label + '/' + c.name + (prm.toname ? ' → ' + prm.toname : ''));
  } catch (e) { rep.err.push(label + '/' + c.name + ': ' + String(e && e.message || e)); } });
}
function pcDelEmpty_(id, rep, label) {
  try { const m = pcApi_('listfolder', { folderid: Number(id) }).metadata || {}; if (m.isdeleted || (m.contents || []).length) return false;
    pcApi_('deletefolder', { folderid: Number(id) }); rep.deleted.push(label); return true; } catch (e) { rep.err.push('törlés ' + label + ': ' + String(e && e.message || e)); return false; } }
/** a fő mappa rendbetétele a szabályos szerkezetre (Ervin, 2026-12-11):
    – a „kész” jellegű almappa (kesz, final, export …) tartalma a fő mappába kerül, a nyersanyag-jellegű (nyers, raw, forgatás …) a raw_footage mappába;
    – a régi videónkénti mappák (short_video_3) a kategória mappájába olvadnak; a nevük alapján kategóriához illő mappák (shortok → short_video) is;
    – a lazán heverő videók a kártya linkje, a fájlnév, vagy – ha a projektnek egyetlen kategóriája van – ennek alapján a kategória mappájába;
    – formátum-mappák (pl. negyzet, vertikalis): ha egyetlen kategória van és csak videó van bennük, a kategória mappáján belülre kerülnek (a nevük marad).
    Csak áthelyezés; törlés csak a kiürült mappákra. */
const PC_DONE_RE_ = /^(kesz|keszek|kesz_videok|final|finals|vegleges|veglegesek|export|exportok|leadott|atadott)$/, PC_RAWN_RE_ = /(nyers|^raw|footage|forgat|felvetel|rushes)/;
function pcNormalize_(main, p, rep, label) {
  const L = id => (pcApi_('listfolder', { folderid: Number(id) }).metadata || {}).contents || [];
  L(main).filter(c => c.isfolder && PC_DONE_RE_.test(pcSlug_(c.name))).forEach(c => { pcMergeInto_(c.folderid, main, rep, label + '/' + c.name); pcDelEmpty_(c.folderid, rep, label + '/' + c.name); });
  L(main).filter(c => c.isfolder && String(c.name) !== PC_RAW_DIR_ && PC_RAWN_RE_.test(pcSlug_(c.name))).forEach(c => { const to = Number(pcApi_('createfolderifnotexists', { folderid: Number(main), name: PC_RAW_DIR_ }).metadata.folderid);
    pcMergeInto_(c.folderid, to, rep, label + '/' + c.name); pcDelEmpty_(c.folderid, rep, label + '/' + c.name); });
  const cats = pcCats_(p); if (!cats.length) return;
  const byFid = {}; parseVideos_(p.videos).forEach(v => { const m = /[?&]code=([A-Za-z0-9]+)/.exec(String(v.link || '')); if (!m || !/pcloud\.(link|com)/i.test(String(v.link))) return;
    try { const pub = pcApi_('showpublink', { code: m[1] }).metadata || {}; if (!pub.isfolder && pub.fileid) byFid[Number(pub.fileid)] = v.name; } catch (e) { } });
  const guess = n => { const s = pcSlug_(String(n).replace(/\.[^.]+$/, '')), cs = cats.slice().sort((a, b) => b.length - a.length);
    return cs.find(c => s.indexOf(c) >= 0) || cs.find(c => s.indexOf(c.split('_')[0]) >= 0) || ''; };
  const one = cats.length === 1 ? cats[0] : '';
  const dirOf = {}, dir = c => dirOf[c] || (dirOf[c] = Number(pcApi_('createfolderifnotexists', { folderid: Number(main), name: c }).metadata.folderid));
  const onlyVid = id => { let v = 0, o = 0; const w = m => (m.contents || []).forEach(c => { if (c.isfolder) w(c); else if (PC_VID_EXT_.test(String(c.name))) v++; else if (!/^\./.test(String(c.name))) o++; });
    try { w(pcApi_('listfolder', { folderid: Number(id), recursive: 1 }).metadata || {}); } catch (e) { return false; } return v > 0 && o === 0; };
  L(main).forEach(c => { try {
    const nm = String(c.name);
    if (c.isfolder) { if (cats.indexOf(nm) >= 0 || nm === PC_RAW_DIR_ || /(foto|photo|kepek)/.test(pcSlug_(nm))) return;
      const base = nm.replace(/_\d+$/, ''), g = cats.indexOf(base) >= 0 ? base : guess(nm);
      if (g) { pcMergeInto_(c.folderid, dir(g), rep, label + '/' + nm); pcDelEmpty_(c.folderid, rep, label + '/' + nm); return; }
      if (one && onlyVid(c.folderid)) { const to = dir(one), ex = L(to).find(h => h.isfolder && String(h.name).toLowerCase() === nm.toLowerCase());
        if (ex) { pcMergeInto_(c.folderid, ex.folderid, rep, label + '/' + nm); pcDelEmpty_(c.folderid, rep, label + '/' + nm); } else { pcApi_('renamefolder', { folderid: Number(c.folderid), tofolderid: to }); rep.moved.push(label + '/' + nm + '/ → ' + one + '/'); } return; }
      rep.left.push(label + '/' + nm + '/ (nem derült ki a kategóriája)'); return; }
    if (!PC_VID_EXT_.test(nm)) return;
    const vn = byFid[Number(c.fileid)], cat = vn ? pcCat_(vn) : (guess(nm) || one); if (!cat) { rep.left.push(label + '/' + nm + ' (nem derült ki a kategóriája)'); return; }
    const to = dir(cat);
    if (L(to).some(h => !h.isfolder && String(h.name).toLowerCase() === nm.toLowerCase())) { rep.left.push(label + '/' + nm + ' (ilyen nevű fájl már van: ' + cat + ')'); return; }
    pcApi_('renamefile', { fileid: Number(c.fileid), tofolderid: to }); rep.moved.push(label + '/' + nm + ' → ' + cat + '/');
    if (vn) pcCleanName_(c.fileid, vn, p);
  } catch (e) { rep.err.push(label + '/' + c.name + ': ' + String(e && e.message || e)); } });
}
/* ===== 2. kör (2026-12-11 este): a kézzel készült, más nevű projektmappák összefésülése az app szabályos mappájával =====
   Pl. 1107_vegan_summit (kézi) + 1107_vegan_summit_2026 (app) → egy mappa: a kézi marad meg (a rajta lévő megosztó linkek miatt), átnevezve a szabályos névre,
   az app mappájának tartalma beleolvad; ha az app mappáján van az app megosztó linkje, fordítva. Párosítás: azonos hónapnap (vagy dátum nélküli név), és a név
   (aláhúzás nélkül) a projekt nevének eleje / fordítva; csak ha egyértelmű (egy mappa egy projekthez). Utána a szerkezet rendbetétele (pcNormalize_). */
function pcProjTidy_(pid) {
  if (!pcTok_()) return 0;
  const all = readAll_('projects'), p = all.find(x => x.id === pid); if (!p || p.status === 'lemondva') return 0;
  let r = pcProjRec_()[pid]; if (!r || !r.f) { pcProjEnsure_(pid, p.status === 'atadva' ? 0 : 1); r = pcProjRec_()[pid]; } if (!r || !r.f) return 0;   // kész projektnek nem hozunk létre új mappát, csak a meglévő szabályos nevűt vesszük át
  const rep = { moved: [], deleted: [], left: [], err: [] }, def = pcProjDirDef_(p), nm = def.split('/').pop();
  let main = Number(r.f), md; try { md = pcApi_('listfolder', { folderid: main, nofiles: 1 }).metadata || {}; } catch (e) { return 0; } if (md.isdeleted) return 0;
  const yf = Number(md.parentfolderid), recF = {}; Object.keys(pcProjRec_()).forEach(k => { recF[Number(pcProjRec_()[k].f)] = k; });
  const cmp = s => String(s).replace(/_/g, ''), parse = n => { const m = /^(\d{4})[_\s.-]+(.+)$/.exec(String(n).replace(/\.(mp4|mov|m4v)$/i, '')); return m ? { d: m[1], r: cmp(pcSlug_(m[2])), t: pcSlug_(m[2]).split('_').filter(w => w.length >= 3 || /^\d+$/.test(w)) } : { d: '', r: cmp(pcSlug_(n)) }; };
  const strong = (q, x) => { const d = String(x.date || '').slice(5, 7) + String(x.date || '').slice(8, 10), ps = cmp(pcSlug_(x.name)); if (q.d && q.d !== d) return false; if (q.r.length < (q.d ? 4 : 8)) return false;
    return ps.indexOf(q.r) === 0 || q.r.indexOf(ps) === 0; };
  const fits = (q, x) => { const d = String(x.date || '').slice(5, 7) + String(x.date || '').slice(8, 10), ps = cmp(pcSlug_(x.name)); if (q.d && q.d !== d) return false; if (q.r.length < (q.d ? 4 : 8)) return false;
    if (ps.indexOf(q.r) === 0 || q.r.indexOf(ps) === 0) return true;
    /* azonos nap + a kézi név szavainak legalább 3/4-e a projekt nevében (pl. 0509_otodik_gorog_csaladi_nap.mp4 ↔ „V. görög családi nap”) */
    if (!q.d || !q.t || q.t.length < 2) return false; const pt = pcSlug_(x.name).split('_'); return q.t.filter(w => pt.indexOf(w) >= 0).length >= Math.ceil(q.t.length * 0.6); };
  const live = all.filter(x => x.status !== 'lemondva' && String(x.date || '').slice(0, 4) === def.split('/').slice(-2)[0]);
  const cands = (pcApi_('listfolder', { folderid: yf, nofiles: 1 }).metadata.contents || []).filter(c => c.isfolder && Number(c.folderid) !== main && !recF[Number(c.folderid)])
    .filter(c => { const q = parse(c.name); if (!fits(q, p)) return false; const F = live.filter(x => fits(q, x)); if (F.length === 1) return true;
      /* egy napon több hasonló nevű projekt (Vegan Summit 2026: Synlab, Napfényes Gyógyközpont …): a név elejével egyező projekt dönt, ha egyértelmű (2026-12-19) */
      const FS = F.filter(x => strong(q, x)); if (FS.length === 1) return FS[0].id === p.id;
      /* több projekt is illik (pl. dátum nélküli „ppkonferencia”): a mappa létrehozásához legközelebbi dátumú projekt, ha egyértelmű és 45 napon belüli */
      const t = Date.parse(String(c.created || '')); if (!t) return false; const dd = x => Math.abs(Date.parse(String(x.date).slice(0, 10) + 'T12:00:00Z') - t) / 864e5;
      const S = F.map(x => ({ x: x, d: dd(x) })).sort((u, v) => u.d - v.d); return S[0].x.id === p.id && S[0].d <= 45 && (S.length < 2 || S[1].d - S[0].d >= 7); });
  /* ügyfélszintű gyűjtőmappa (benne több dátumos esemény, pl. ppkonferencia/0909, 1014_…): soha nem fésüljük egy projektbe */
  for (let i = cands.length - 1; i >= 0; i--) { let n = 0; try { n = (pcApi_('listfolder', { folderid: Number(cands[i].folderid), nofiles: 1 }).metadata.contents || []).filter(c => c.isfolder && /^\d{4}(\b|_|\s|$)/.test(String(c.name))).length; } catch (e) { n = 99; }
    if (n) { const pd = [p.date, p.endDate].concat((() => { try { return (JSON.parse(p.days || '[]') || []).map(x => x && x.d); } catch (e) { return []; } })()).filter(Boolean).map(d => String(d).slice(5, 7) + String(d).slice(8, 10));
      try { const own = (pcApi_('listfolder', { folderid: Number(cands[i].folderid), nofiles: 1 }).metadata.contents || []).filter(c => c.isfolder && /^\d{4}(\b|_|\s|$)/.test(String(c.name))).every(c => pd.indexOf(String(c.name).slice(0, 4)) >= 0); if (own) n = 0; } catch (e) { } }   // a dátumos almappák mind a projekt saját napjai (pl. 0726, 0727): ez a projekt mappája, nem ügyfélszintű
    if (n) { rep.left.push(String(cands[i].name) + ' (ügyfélszintű mappa több eseménnyel – nem fésültük össze)'); cands.splice(i, 1); } }
  if (cands.length) {
    /* melyik mappa maradjon (2026-12-19, Synlab: 1107_synlab + 1107_synlab_vegan_summit_2026): a megosztott (linkes) mappa – a linkje így tovább működik;
       ha egyiken sincs link, az egyetlen kézi mappa; ha több mappán is van link, a többi megosztott mappa almappaként kerül a megtartottba (a linkjük ugyanazt mutatja) */
    const linkFid = Number((pcLinkGet_(pid) || {}).fid) || 0, ids = [main].concat(cands.map(c => Number(c.folderid))), SH = pcShared_();
    const shared = ids.filter(id => id === linkFid || (!SH.err && SH.f[id]));
    const keep = shared.indexOf(linkFid) >= 0 ? linkFid : shared.length ? shared[0] : SH.err ? (cands.length === 1 && linkFid !== main ? Number(cands[0].folderid) : main) : cands.length === 1 ? Number(cands[0].folderid) : main;
    const nameOf = id => id === main ? def : String((cands.find(c => Number(c.folderid) === id) || {}).name);
    ids.filter(id => id !== keep).forEach(id => { const lb = nameOf(id);
      if (shared.indexOf(id) >= 0) { try { const taken = (pcApi_('listfolder', { folderid: keep, nofiles: 1 }).metadata.contents || []).some(x => x.isfolder && String(x.name).toLowerCase() === lb.split('/').pop().toLowerCase());
          pcApi_('renamefolder', taken ? { folderid: id, tofolderid: keep, toname: lb.split('/').pop() + '_2' } : { folderid: id, tofolderid: keep }); rep.moved.push(lb + ' → ' + nm + '/ (megosztott mappa: almappaként, a linkje marad)'); }
        catch (e) { rep.err.push(lb + ': ' + String(e && e.message || e)); } return; }
      pcMergeInto_(id, keep, rep, lb); pcDelEmpty_(id, rep, lb); });
    if (keep !== main) { const kn = nameOf(keep); pcApi_('renamefolder', { folderid: keep, tofolderid: yf, toname: nm }); rep.moved.push(kn + ' → ' + nm); main = keep; pcProjRecSet_(pid, { f: main, s: '' }); pcProjEnsure_(pid, 1); }
    else if (String(md.name) !== nm) {   // a megtartott (nyilvántartott) mappa más néven van, mert a szabályos nevet eddig a másik mappa foglalta (pl. 1107_synlab): most már szabad
      const busy = (pcApi_('listfolder', { folderid: yf, nofiles: 1 }).metadata.contents || []).some(c => c.isfolder && String(c.name) === nm && Number(c.folderid) !== main);
      if (!busy) { pcApi_('renamefolder', { folderid: main, tofolderid: yf, toname: nm }); rep.moved.push(String(md.name) + ' → ' + nm); pcProjRecSet_(pid, { f: main, s: '' }); pcProjEnsure_(pid, 1); } } }
  pcNormalize_(main, p, rep, nm);
  if (rep.moved.length || rep.deleted.length || rep.err.length) try { logEvent_({ name: 'Automatikus', role: 'admin' }, 'pCloud', String(p.name || ''), ['Rendrakás (2. kör): ' + rep.moved.length + ' áthelyezés, ' + rep.deleted.length + ' kiürült mappa törölve.']
    .concat(rep.moved.slice(0, 60), rep.deleted.map(x => 'törölve: ' + x), rep.left.map(x => 'maradt: ' + x), rep.err.map(x => 'hiba: ' + x)).join('\n').slice(0, 4000)); } catch (e) { }
  return rep.moved.length;
}
/* Egyszeri rendrakás (2026-12-19, Ervin: „miért van 2 mappa?” – „ne fusson 5 percenként, hanem egyszeri legyen most; az új projektek már alapból jó helyre kerülnek”):
   a korábbi körök után maradt kézi mappák (pl. 1107_synlab) összefésülése – nincs éjszakai / ismétlődő futás. */
function pcTidyQueue_(pid) {
  if (typeof dbOn_ === 'function' && dbOn_()) { try { neonSql_([{ query: JOBS_DDL_ }, { query: 'INSERT INTO lpm_jobs (fn, args) VALUES ($1, $2::jsonb)', params: ['pcProjTidy_', JSON.stringify([pid])] }]); return; } catch (e) { Logger.log('rendezés – sorba tétel: ' + e); } }
  try { pcProjTidy_(pid); } catch (e) { Logger.log('pcProjTidy_: ' + e); } }
function pcTidySweep_(all) {
  if (!pcTok_()) return 0;
  const rec = pcProjRec_(), lim = new Date(Date.now() - 60 * 864e5).toISOString().slice(0, 10); let n = 0;
  readAll_('projects').filter(p => p && p.id && p.status !== 'lemondva' && rec[p.id] && (all ? String(p.date || '').slice(0, 4) >= '2026' : (p.status !== 'atadva' || String(p.endDate || p.date || '').slice(0, 10) >= lim)))
    .forEach(p => { n++; pcTidyQueue_(p.id); });
  return n;
}
/* 10. kör (2026-12-19): az eddig külön maradt kézi mappák (pl. 1107_synlab) összefésülése most, nem csak éjjel */
function pcMigOnce10_() {
  if (!pcTok_()) return 0;
  const P = PropertiesService.getScriptProperties(); let go = false;
  withLock_(() => { if (P.getProperty('PC_MIG10')) return; P.setProperty('PC_MIG10', 'done@' + Date.now()); go = true; });
  if (!go) return 0;
  return pcTidySweep_(true) || 1;
}
/* 11. kör (2026-12-19): a futó projektek (pl. Synlab) azonnal, közvetlenül – ne a több mint száz projektes sor végén várjanak; a legújabbak elöl, legfeljebb ~4 percig */
/* 14. kör (2026-12-19, Ervin – célzott): a Synlab két mappája egy mappába, mappanév alapján. A megosztott 1107_synlab marad meg (a linkje él),
   beleolvad az app 1107_synlab_vegan_summit_2026 mappája, a lazán heverő videók a short_video mappába kerülnek, majd a mappa a szabályos nevet kapja.
   A rendezvény saját mappájához (1107_vegan_summit_2026) és a többi kiállító mappájához nem nyúl. Azonos nevű és méretű másodpéldánynál a linkes marad, a másik a kukába. */
function pcMigOnce14_() {
  if (!pcTok_()) return 0;
  const P = PropertiesService.getScriptProperties(); let go = false;
  withLock_(() => { if (P.getProperty('PC_MIG14')) return; P.setProperty('PC_MIG14', 'done@' + Date.now()); go = true; });
  if (!go) return 0;
  const rep = { moved: [], deleted: [], left: [], err: [] }, yp = pcRoot_() + '/2026', yf = pcFolder_(yp), NM = '1107_synlab_vegan_summit_2026';
  const L = id => (pcApi_('listfolder', { folderid: Number(id) }).metadata || {}).contents || [];
  const byName = n => L(yf).find(c => c.isfolder && String(c.name) === n);
  try {
    const S = byName('1107_synlab'), A = byName(NM);
    if (!S) { rep.left.push('1107_synlab nem található'); PC_MIG_LAST_ = { synlab: rep, tree: A ? NM : '' }; return 1; }
    const sid = Number(S.folderid), SH = pcShared0_();
    if (A) { pcMergeInto_(Number(A.folderid), sid, rep, NM); pcDelEmpty_(Number(A.folderid), rep, NM); }
    const sv = Number(pcApi_('createfolderifnotexists', { folderid: sid, name: 'short_video' }).metadata.folderid);
    L(sid).filter(c => !c.isfolder && PC_VID_EXT_.test(String(c.name))).forEach(c => { try {
      const ex = L(sv).find(h => !h.isfolder && String(h.name).toLowerCase() === String(c.name).toLowerCase());
      if (ex && Number(ex.size) === Number(c.size)) {   // másodpéldány: a linkes marad a short_video mappában
        const cLinked = !SH.err && SH.i[Number(c.fileid)], eLinked = !SH.err && SH.i[Number(ex.fileid)];
        if (SH.err || (cLinked && eLinked)) { rep.left.push(c.name + ' (másodpéldány, mindkettő megmaradt)'); return; }
        if (cLinked) { pcApi_('deletefile', { fileid: Number(ex.fileid) }); rep.deleted.push('short_video/' + ex.name + ' (másodpéldány)'); pcApi_('renamefile', { fileid: Number(c.fileid), tofolderid: sv }); rep.moved.push(c.name + ' → short_video/'); }
        else { pcApi_('deletefile', { fileid: Number(c.fileid) }); rep.deleted.push(c.name + ' (másodpéldány)'); }
        return; }
      const prm = { fileid: Number(c.fileid), tofolderid: sv }; if (ex) prm.toname = String(c.name).replace(/(\.[^.]+)$/, '_2$1');
      pcApi_('renamefile', prm); rep.moved.push(c.name + ' → short_video/' + (prm.toname || '')); } catch (e) { rep.err.push(c.name + ': ' + String(e && e.message || e)); } });
    const busy = L(yf).some(c => c.isfolder && String(c.name) === NM && Number(c.folderid) !== sid);
    if (busy) rep.err.push('a ' + NM + ' név még foglalt'); else { pcApi_('renamefolder', { folderid: sid, tofolderid: yf, toname: NM }); rep.moved.push('1107_synlab → ' + NM); }
    const p = readAll_('projects').find(x => x && x.status !== 'lemondva' && pcProjDirDef_(x) === yp + '/' + NM);
    if (p) { pcProjRecSet_(p.id, { f: sid, s: '' }); try { pcProjEnsure_(p.id, 1); } catch (e) { } } else rep.left.push('nincs hozzá projekt az appban');
    const tree = []; (function w(id, pre, d) { L(id).forEach(c => { tree.push(pre + c.name + (c.isfolder ? '/' : '') + (SH.f[Number(c.folderid)] ? ' [link]' : '')); if (c.isfolder && d < 2) w(c.folderid, pre + '  ', d + 1); }); })(sid, '', 0);
    PC_MIG_LAST_ = { synlab: rep, tree: tree, project: p ? 1 : 0, top: L(yf).filter(c => c.isfolder && /^1107_/.test(String(c.name))).map(c => c.name + (SH.f[Number(c.folderid)] ? ' [link]' : '')) };
    try { logEvent_({ name: 'Automatikus', role: 'admin' }, 'pCloud', 'Synlab', ['Mappák összevonva: ' + NM].concat(rep.moved, rep.deleted.map(x => 'kukába: ' + x), rep.err.map(x => 'hiba: ' + x)).join('\n').slice(0, 4000)); } catch (e) { }
  } catch (e) { rep.err.push(String(e && e.message || e)); PC_MIG_LAST_ = { synlab: rep }; }
  return 1;
}
/* 15. kör (2026-12-19, Ervin: „a Synlabot sem tudom megnézni az appban”): a rendrakás után nem lejátszható videólinkek újrapárosítása
   (pcRelinkVid_: csak ha a link már nem játszható; a videó mappájában lévő fájlra új link). Az utóbbi hónapok projektjei, a Synlab elöl. */
function pcMigOnce15_() {
  if (!pcTok_()) return 0;
  const P = PropertiesService.getScriptProperties(); let go = false;
  withLock_(() => { if (P.getProperty('PC_MIG15')) return; P.setProperty('PC_MIG15', 'done@' + Date.now()); go = true; });
  if (!go) return 0;
  const t0 = Date.now(), st = { checked: 0, fixed: [], failed: [], left: 0 };
  readAll_('projects').filter(p => p && p.id && p.status !== 'lemondva' && String(p.date || '').slice(0, 10) >= '2026-09-01')
    .sort((a, b) => (/synlab/i.test(b.name) ? 1 : 0) - (/synlab/i.test(a.name) ? 1 : 0) || String(b.date || '').localeCompare(String(a.date || ''))).forEach(p => {
      parseVideos_(p.videos).filter(v => v && v.k !== 'foto' && pcCodeOf_(v.link)).forEach(v => {
        if (Date.now() - t0 > 270e3) { st.left++; return; } st.checked++;
        try { const r = pcRelinkVid_(p.id, v.id, 'rendrakás utáni ellenőrzés'); if (r.ok && !r.same) st.fixed.push(String(p.name).slice(0, 40) + ' / ' + v.name + ' → ' + (r.file || ''));
          else if (!r.ok) st.failed.push(String(p.name).slice(0, 40) + ' / ' + v.name + ': ' + (r.why || '')); }
        catch (e) { st.failed.push(String(p.name).slice(0, 40) + ' / ' + v.name + ': ' + String(e && e.message || e).slice(0, 80)); } }); });
  /* Ervin, 2026-12-19 („mehet a kukába”): a Synlab short_video mappájában a short_2 azonos méretű másodpéldánya (…_short_video_2.mp4) a kukába –
     csak ha egyik videókártya (és korábbi változata) sem erre a fájlra mutat */
  try { const sp = readAll_('projects').find(x => x && x.status !== 'lemondva' && /synlab/i.test(String(x.name || '')) && String(x.date || '').slice(0, 10) === '2026-11-07');
    if (sp) { const dir = (pcApi_('listfolder', { path: pcProjDir_(sp) + '/short_video' }).metadata || {}).contents || [];
      const dup = dir.find(c => !c.isfolder && /_short_video_2\.mp4$/i.test(String(c.name))), orig = dir.find(c => !c.isfolder && /_short_2\.mp4$/i.test(String(c.name)));
      const used = {}; parseVideos_(sp.videos).forEach(v => (v.vers || []).concat([v]).forEach(r => { const c = pcCodeOf_(r && r.link); if (!c) return;
        try { const m = pcApi_('showpublink', { code: c }).metadata || {}; if (m.fileid) used[Number(m.fileid)] = 1; } catch (e) { } }));
      if (dup && orig && Number(dup.size) === Number(orig.size) && !used[Number(dup.fileid)]) { pcApi_('deletefile', { fileid: Number(dup.fileid) }); st.dup = 'kukába: ' + dup.name; }
      else st.dup = dup ? 'maradt: ' + dup.name + (used[Number(dup.fileid)] ? ' (kártya hivatkozik rá)' : '') : 'nincs másodpéldány'; } }
  catch (e) { st.dup = 'hiba: ' + String(e && e.message || e).slice(0, 120); }
  PC_MIG_LAST_ = { relink: { checked: st.checked, fixed: st.fixed, failed: st.failed, left: st.left, dup: st.dup } };
  try { logEvent_({ name: 'Automatikus', role: 'admin' }, 'pCloud', 'Linkek ellenőrzése', ['Ellenőrizve: ' + st.checked + ', újrapárosítva: ' + st.fixed.length + ', nem sikerült: ' + st.failed.length, 'Synlab másodpéldány: ' + (st.dup || '')].concat(st.fixed, st.failed.map(x => 'HIBA: ' + x)).join('\n').slice(0, 4000)); } catch (e) { }
  P.setProperty('PC_MIG15_REP', JSON.stringify(st).slice(0, 8000));
  return 1;
}
function pcMigOnce12_() { return pcMigOnce11_('PC_MIG12'); }
/* 13. kör (2026-12-19): a már átadott (Kész) projektek is, ha az elmúlt ~2,5 hónapban voltak (a Synlab is ilyen lehet), és azok is, amelyeknek nincs nyilvántartott mappája
   (a szabályos nevű mappát átveszi, újat nem hoz létre). Az eredmény darabszáma a jobsRun válaszában (nevek nélkül). */
let PC_MIG_LAST_ = null;
function pcMigOnce13_() {
  if (!pcTok_()) return 0;
  const P = PropertiesService.getScriptProperties(); let go = false;
  withLock_(() => { if (P.getProperty('PC_MIG13')) return; P.setProperty('PC_MIG13', 'done@' + Date.now()); go = true; });
  if (!go) return 0;
  const t0 = Date.now(), st = { n: 0, moved: 0, queued: 0, err: 0 }; PC_SHARED_ = {};
  try { readAll_('projects').filter(p => p && p.id && p.status !== 'lemondva' && String(p.date || '').slice(0, 10) >= '2026-10-01').sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')))
    .forEach(p => { if (Date.now() - t0 > 240e3) { pcTidyQueue_(p.id); st.queued++; return; } try { st.moved += Number(pcProjTidy_(p.id)) || 0; st.n++; } catch (e) { st.err++; Logger.log('pcMigOnce13_: ' + e); } }); }
  finally { PC_SHARED_ = null; }
  PC_MIG_LAST_ = st; return 1;
}   // 12. kör (2026-12-19): ugyanez a javított párosítással (egy napon több hasonló nevű projekt)
function pcMigOnce11_(flag) {
  if (!pcTok_()) return 0;
  const P = PropertiesService.getScriptProperties(), F = flag || 'PC_MIG11'; let go = false;
  withLock_(() => { if (P.getProperty(F)) return; P.setProperty(F, 'done@' + Date.now()); go = true; });
  if (!go) return 0;
  const rec = pcProjRec_(), t0 = Date.now(); let n = 0; PC_SHARED_ = {};
  try { readAll_('projects').filter(p => p && p.id && rec[p.id] && p.status !== 'lemondva' && p.status !== 'atadva').sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')))
    .forEach(p => { if (Date.now() - t0 > 240e3) { pcTidyQueue_(p.id); return; } try { pcProjTidy_(p.id); n++; } catch (e) { Logger.log('pcMigOnce11_: ' + e); } }); }
  finally { PC_SHARED_ = null; }
  return n || 1;
}
function pcMigOnce2_() {
  if (!pcTok_()) return 0;
  const P = PropertiesService.getScriptProperties(); let go = false;
  withLock_(() => { const f = String(P.getProperty('PC_MIG2') || ''); if (/^done/.test(f)) return; const t = Number((/^run@(\d+)/.exec(f) || [])[1] || 0);
    if (t && Date.now() - t < 12 * 60e3) return; P.setProperty('PC_MIG2', 'run@' + Date.now()); go = true; });
  if (!go) return 0;
  const rep = { at: now_(), mig: null, backfill: [], err: [] };
  try { rep.mig = pcLegacyMig_(String(pcRoot_()) + '/2026', PC_MIG_KEY_); } catch (e) { rep.err.push('átrendezés: ' + String(e && e.message || e)); }
  const rec = pcProjRec_();   // a többi projekt: egyenként, háttérfeladatként (egy futás ne lépje túl az időkorlátot)
  readAll_('projects').filter(p => p && p.id && rec[p.id] && p.status !== 'lemondva').forEach(p => { rep.backfill.push('rendezés: ' + String(p.date).slice(0, 10) + ' ' + p.name);
    if (typeof dbOn_ === 'function' && dbOn_()) { try { neonSql_([{ query: JOBS_DDL_ }, { query: 'INSERT INTO lpm_jobs (fn, args) VALUES ($1, $2::jsonb)', params: ['pcProjTidy_', JSON.stringify([p.id])] }]); return; } catch (e) { Logger.log('rendezés – sorba tétel: ' + e); } }
    try { pcProjTidy_(p.id); } catch (e) { rep.err.push(p.name + ': ' + String(e && e.message || e)); } });
  pcRepSave_(rep); P.setProperty('PC_MIG2', 'done@' + Date.now());
  return 1;
}
/* a jelentés: az app naplójában (pCloud-bejegyzések) és darabolva a PC_MIGREP_* tulajdonságokban */
function pcRepSave_(rep) { const P = PropertiesService.getScriptProperties(), s = JSON.stringify(rep), n = Math.ceil(s.length / 8000) || 1;
  for (let i = 0; i < n; i++) P.setProperty('PC_MIGREP_' + i, s.slice(i * 8000, (i + 1) * 8000)); P.setProperty('PC_MIGREP_N', String(n));
  const m = rep.mig || {}, lg = (t, d) => { try { logEvent_({ name: 'Automatikus', role: 'admin' }, 'pCloud', t, String(d).slice(0, 4000)); } catch (e) { } };
  lg('Rendrakás – összegzés', [(m.none ? 'A ' + (m.src || '') + ' mappa nem található.' : (m.moved || []).length + ' áthelyezés, ' + (m.deleted || []).length + ' kiürült mappa törölve (kukába), ' + (m.left || []).length + ' tétel maradt.'),
    (rep.backfill || []).length + ' futó projekt kap fő mappát (háttérfeladat).', (rep.err || []).concat(m.err || []).length ? 'Hibák: ' + (rep.err || []).concat(m.err || []).join(' | ') : ''].filter(Boolean).join(' '));
  if ((m.moved || []).length) lg('Rendrakás – áthelyezve', m.moved.join('\n'));
  if ((m.deleted || []).length) lg('Rendrakás – törölt üres mappák', m.deleted.join('\n'));
  if ((m.left || []).length) lg('Rendrakás – a régi helyén maradt', m.left.join('\n'));
}

/* 3. kör (2026-12-11): a korábban 60 karakterre vágott projektmappa-nevek a teljes névre – a pcProjEnsure_ a nyilvántartott mappát átnevezi, ha a szabályos név változott */
function pcMigOnce3_() {
  if (!pcTok_()) return 0;
  const P = PropertiesService.getScriptProperties(); let go = false;
  withLock_(() => { if (P.getProperty('PC_MIG3')) return; P.setProperty('PC_MIG3', 'done@' + Date.now()); go = true; });
  if (!go) return 0;
  const rec = pcProjRec_(); let n = 0;
  readAll_('projects').filter(p => p && p.id && rec[p.id] && p.status !== 'lemondva' && pcSlug_(p.name).length > 60).forEach(p => { n++;
    if (typeof dbOn_ === 'function' && dbOn_()) { try { neonSql_([{ query: JOBS_DDL_ }, { query: 'INSERT INTO lpm_jobs (fn, args) VALUES ($1, $2::jsonb)', params: ['pcProjEnsure_', JSON.stringify([p.id, 0])] }]); return; } catch (e) { } }
    try { pcProjEnsure_(p.id, 0); } catch (e) { Logger.log('pcMigOnce3_: ' + e); } });
  return n;
}

/* 4. kör (2026-12-11): a kész (átadott) projektek meglévő, szabályos nevű mappái is rendbe (pl. short_video_1/2/3 → short_video) – új mappa nem készül */
function pcMigOnce4_() {
  if (!pcTok_()) return 0;
  const P = PropertiesService.getScriptProperties(); let go = false;
  withLock_(() => { if (P.getProperty('PC_MIG4')) return; P.setProperty('PC_MIG4', 'done@' + Date.now()); go = true; });
  if (!go) return 0;
  const rec = pcProjRec_(); let n = 0;
  readAll_('projects').filter(p => p && p.id && p.status !== 'lemondva' && (rec[p.id] || p.status === 'atadva') && String(p.date || '').slice(0, 4) >= '2026').forEach(p => { n++;   // a már rendezettek újra: ártalmatlan (csak a hiányzó lépéseket végzi el)
    if (typeof dbOn_ === 'function' && dbOn_()) { try { neonSql_([{ query: JOBS_DDL_ }, { query: 'INSERT INTO lpm_jobs (fn, args) VALUES ($1, $2::jsonb)', params: ['pcProjTidy_', JSON.stringify([p.id])] }]); return; } catch (e) { } }
    try { pcProjTidy_(p.id); } catch (e) { Logger.log('pcMigOnce4_: ' + e); } });
  return n;
}

/* 5. kör (Ervin, 2026-12-11: „igen, csak ami meg van osztva azt lehessen ezután ugyanazon a linken megtekinteni”): a ppkonferencia ügyfélszintű mappa
   dátumos almappái (0909, 1014_Social Media Fest 2026 …) a 2026 alá kerülnek szabályos néven; ha az appban van hozzá projekt, annak mappájával egyesülnek.
   Megosztás-védelem: csak áthelyezés / átnevezés (a megosztott mappa / fájl maga mozog, a link marad). Ha mindkét mappán van link, nem vonjuk össze.
   Ha maga a gyűjtőmappa meg van osztva, nem bontjuk szét (különben a linkje kiürülne). Ami nem dátumos (pl. eloadasok), a helyén marad. */
let PC_SHARED_ = null;   // tömeges rendrakásnál (pcMigOnce11_) a futáson belül újrahasznosítva – ne kérdezze le minden projektnél
function pcShared_() {
  if (PC_SHARED_ && PC_SHARED_.o) return PC_SHARED_.o;
  const o = pcShared0_(); if (PC_SHARED_ && !o.err) PC_SHARED_.o = o; return o; }
function pcShared0_() {
  const o = { f: {}, i: {} };
  try { (pcApi_('listpublinks', {}).publinks || []).forEach(l => { const m = l.metadata || {}; if (m.isfolder) o.f[Number(m.folderid)] = 1; else if (m.fileid) o.i[Number(m.fileid)] = 1; }); } catch (e) { o.err = 1; }
  try { const sh = pcApi_('listshares', {}).shares || {}; (sh.outgoing || []).concat(sh.requests && sh.requests.outgoing || []).forEach(x => { if (x.folderid) o.f[Number(x.folderid)] = 1; }); } catch (e) { }
  return o;
}
function pcSplitClient_(yearPath, name) {
  const rep = { src: yearPath + '/' + name, projects: [], moved: [], deleted: [], left: [], err: [] };
  let src; try { src = pcApi_('listfolder', { path: rep.src, nofiles: 1 }).metadata; } catch (e) { rep.none = 1; return rep; }
  if (!src || src.isdeleted) { rep.none = 1; return rep; }
  const SH = pcShared_(); if (SH.err) { rep.err.push('a megosztott linkek listája nem érhető el – biztonságból nem bontottuk szét'); return rep; }
  if (SH.f[Number(src.folderid)]) { rep.left.push(rep.src + ' (maga a mappa meg van osztva – nem bontjuk szét)'); return rep; }
  const year = yearPath.split('/').pop(), yf = pcFolder_(yearPath), rec = pcProjRec_(), all = readAll_('projects').filter(p => p && p.status !== 'lemondva' && String(p.date || '').slice(0, 4) === year);
  const dOf = d => String(d || '').slice(5, 7) + String(d || '').slice(8, 10);
  const days = p => { let L = []; try { L = JSON.parse(p.days || '[]') || []; } catch (e) { } return [p.date, p.endDate].concat((Array.isArray(L) ? L : []).map(x => x && x.d)).filter(Boolean).map(dOf); };
  const cmp = s => pcSlug_(s).replace(/_/g, ''), key = cmp(name).slice(0, 2);
  const later = [], ev = [], tk = n => pcSlug_(n).split('_').filter(w => w.length >= 4 && !/^(\d+|edit|nyers|kesz|final|video|videok)$/.test(w));
  const ntok = tk(name).map(w => w.replace(/_/g, ''));
  const linked = (pid, fid) => !!SH.f[Number(fid)] || (pid && Number((pcLinkGet_(pid) || {}).fid) === Number(fid));
  const one = (c, base, depth) => { const nm = String(c.name), m = /^(\d{2})(\d{2})(?:[_\s.-]+(.+))?$/.exec(nm), lb = base + '/' + nm;
    if (!m || Number(m[1]) < 1 || Number(m[1]) > 12) {   // nem dátumos gyűjtő (pl. eloadasok): a benne lévő dátumos eseménymappák is kikerülnek; ha kiürült és nincs megosztva, törlődik
      if (!depth) { let sub = []; try { sub = pcApi_('listfolder', { folderid: Number(c.folderid), nofiles: 1 }).metadata.contents || []; } catch (e) { }
        sub.filter(x => x.isfolder).forEach(x => one(x, lb, 1)); if (!SH.f[Number(c.folderid)] && pcDelEmpty_(Number(c.folderid), rep, lb)) return; later.push({ c: c, lb: lb }); return; }
      rep.left.push(lb + ' (nem dátumos – a helyén marad)'); return; }
    try {
      const md = m[1] + m[2], rest = m[3] ? cmp(m[3]) : '';
      let F = all.filter(p => days(p).indexOf(md) >= 0);
      const F0 = F.filter(p => ntok.some(w => cmp(p.name + ' ' + p.client).indexOf(w) >= 0));   // az ügyfélmappa nevével (pl. mlinarik) egyező projekt azon a napon
      if (rest) { F = F.filter(p => { const ps = cmp(p.name); return ps.indexOf(rest.slice(0, 8)) >= 0 || rest.indexOf(ps.slice(0, 8)) >= 0; }); if (!F.length && F0.length === 1) F = F0; }
      else if (F.length > 1) F = F.filter(p => cmp(p.name + ' ' + p.client).indexOf(key) >= 0 || cmp(p.name + ' ' + p.client).indexOf(cmp(name)) >= 0);
      const p = F.length === 1 ? F[0] : null;
      const def = p ? pcProjDirDef_(p) : yearPath + '/' + md + '_' + (m[3] ? pcSlug_(m[3]) : pcSlug_(name)), dn = def.split('/').pop();
      let A = 0; if (p && rec[p.id] && rec[p.id].f) A = Number(rec[p.id].f);
      if (!A) try { const x = pcApi_('listfolder', { path: def, nofiles: 1 }).metadata || {}; if (!x.isdeleted) A = Number(x.folderid) || 0; } catch (e) { }
      if (A) { try { const x = pcApi_('listfolder', { folderid: A, nofiles: 1 }).metadata || {}; if (x.isdeleted) A = 0; } catch (e) { A = 0; } }
      const S = Number(c.folderid); let keep;
      if (p && m[3] && PC_RAWN_RE_.test(pcSlug_(m[3]))) {   // nyersanyag-mappa (pl. 0427_ai_nyers): a projekt mappájában raw_footage lesz (a mappa maga mozog – a link marad)
        if (!A) A = pcFolder_(def);
        const rf = (pcApi_('listfolder', { folderid: A, nofiles: 1 }).metadata.contents || []).find(x => x.isfolder && String(x.name) === PC_RAW_DIR_);
        if (!rf) { pcApi_('renamefolder', { folderid: S, tofolderid: A, toname: PC_RAW_DIR_ }); rep.moved.push(lb + ' → ' + def + '/' + PC_RAW_DIR_); }
        else if (linked(p.id, S)) { pcApi_('renamefolder', { folderid: S, tofolderid: Number(rf.folderid) }); rep.moved.push(lb + ' → ' + def + '/' + PC_RAW_DIR_ + '/' + nm); }
        else { pcMergeInto_(S, Number(rf.folderid), rep, lb); pcDelEmpty_(S, rep, lb); }
        rep.projects.push(md + ' → ' + p.name); pcProjRecSet_(p.id, { f: A, s: '' }); pcProjEnsure_(p.id, p.status === 'atadva' ? 0 : 1); ev.push({ t: tk(m[3]), f: A, def: def }); return; }
      if (A && linked(p && p.id, S) && linked(p && p.id, A)) {   // mindkettő megosztott: a gyűjtőből jövő mappa a projekt mappájába kerül almappaként – mindkét link ugyanazt mutatja, mint eddig (és a projekt linkje az új tartalmat is)
        const taken = (pcApi_('listfolder', { folderid: A, nofiles: 1 }).metadata.contents || []).some(x => x.isfolder && String(x.name).toLowerCase() === nm.toLowerCase());
        pcApi_('renamefolder', taken ? { folderid: S, tofolderid: A, toname: nm + '_2' } : { folderid: S, tofolderid: A }); rep.moved.push(lb + ' → ' + def + '/' + nm + ' (mindkettő megosztott: almappaként)');
        if (p) { rep.projects.push(md + ' → ' + p.name); pcProjRecSet_(p.id, { f: A, s: '' }); pcProjEnsure_(p.id, p.status === 'atadva' ? 0 : 1); } return; }
      if (A && linked(p && p.id, A)) { pcMergeInto_(S, A, rep, lb); pcDelEmpty_(S, rep, lb); keep = A; }
      else { if (A) { pcMergeInto_(A, S, rep, def); pcDelEmpty_(A, rep, def); }
        const busy = (pcApi_('listfolder', { folderid: yf, nofiles: 1 }).metadata.contents || []).some(x => x.isfolder && String(x.name) === dn && Number(x.folderid) !== S);
        if (busy) { rep.left.push(lb + ' (a cél név foglalt: ' + dn + ')'); return; }
        pcApi_('renamefolder', { folderid: S, tofolderid: yf, toname: dn }); rep.moved.push(lb + ' → ' + def); keep = S; }
      ev.push({ t: tk(m[3] || ''), f: keep, def: def });
      if (p) { rep.projects.push(md + ' → ' + p.name); pcProjRecSet_(p.id, { f: keep, s: '' }); pcProjEnsure_(p.id, p.status === 'atadva' ? 0 : 1); pcNormalize_(keep, p, rep, dn); }
      else rep.left.push(def + ' (nincs hozzá projekt az appban – szabályos nevet kapott)');
    } catch (e) { rep.err.push(lb + ': ' + String(e && e.message || e)); } };
  (src.contents || []).filter(c => c.isfolder).forEach(c => one(c, rep.src, 0));
  /* a dátum nélküli mappák (pl. image_film_2026_edit): ha a nevük szavai egyértelműen egy áthelyezett eseményhez illenek, annak mappájába kerülnek (a mappa maga mozog) */
  later.forEach(x => { const t = tk(x.c.name), hit = ev.filter(e => e.t.some(w => t.indexOf(w) >= 0));
    if (hit.length !== 1) { rep.left.push(x.lb + ' (nem dátumos, és nem egyértelmű, melyik eseményhez tartozik – a helyén marad)'); return; }
    try { const taken = (pcApi_('listfolder', { folderid: hit[0].f, nofiles: 1 }).metadata.contents || []).some(y => y.isfolder && String(y.name).toLowerCase() === String(x.c.name).toLowerCase());
      pcApi_('renamefolder', taken ? { folderid: Number(x.c.folderid), tofolderid: hit[0].f, toname: x.c.name + '_2' } : { folderid: Number(x.c.folderid), tofolderid: hit[0].f }); rep.moved.push(x.lb + ' → ' + hit[0].def + '/' + x.c.name); }
    catch (e) { rep.err.push(x.lb + ': ' + String(e && e.message || e)); } });
  pcDelEmpty_(Number(src.folderid), rep, rep.src);
  return rep;
}
function pcMigOnce5_() {
  if (!pcTok_()) return 0;
  const P = PropertiesService.getScriptProperties(); let go = false;
  withLock_(() => { if (P.getProperty('PC_MIG5')) return; P.setProperty('PC_MIG5', 'done@' + Date.now()); go = true; });
  if (!go) return 0;
  const rep = { at: now_(), mig: null, backfill: [], err: [] };
  try { rep.mig = pcSplitClient_(String(pcRoot_()) + '/2026', 'ppkonferencia'); } catch (e) { rep.err.push(String(e && e.message || e)); }
  pcRepSave_(rep); return 1;
}

/* 6. kör (2026-12-11): a ppkonferencia maradéka (mindkét oldalon megosztott mappa → almappaként) és a hasonló nevű kézi mappák újabb összefésülése */
function pcMigOnce6_() {
  if (!pcTok_()) return 0;
  const P = PropertiesService.getScriptProperties(); let go = false;
  withLock_(() => { if (P.getProperty('PC_MIG6')) return; P.setProperty('PC_MIG6', 'done@' + Date.now()); go = true; });
  if (!go) return 0;
  const rep = { at: now_(), mig: null, backfill: [], err: [] };
  try { rep.mig = pcSplitClient_(String(pcRoot_()) + '/2026', 'ppkonferencia'); } catch (e) { rep.err.push(String(e && e.message || e)); }
  const rec = pcProjRec_();
  readAll_('projects').filter(p => p && p.id && p.status !== 'lemondva' && rec[p.id] && String(p.date || '').slice(0, 4) >= '2026').forEach(p => {
    if (typeof dbOn_ === 'function' && dbOn_()) { try { neonSql_([{ query: JOBS_DDL_ }, { query: 'INSERT INTO lpm_jobs (fn, args) VALUES ($1, $2::jsonb)', params: ['pcProjTidy_', JSON.stringify([p.id])] }]); return; } catch (e) { } }
    try { pcProjTidy_(p.id); } catch (e) { rep.err.push(p.name + ': ' + String(e && e.message || e)); } });
  pcRepSave_(rep); return 1;
}

/* 7. kör (Ervin, 2026-12-11 „ezzel mizu?”): a ppkonferencia/eloadasok dátumos eseménymappái is a helyükre; az üres, meg nem osztott gyűjtők törlődnek */
function pcMigOnce7_() {
  if (!pcTok_()) return 0;
  const P = PropertiesService.getScriptProperties(); let go = false;
  withLock_(() => { if (P.getProperty('PC_MIG7')) return; P.setProperty('PC_MIG7', 'done@' + Date.now()); go = true; });
  if (!go) return 0;
  const rep = { at: now_(), mig: null, backfill: [], err: [] };
  try { rep.mig = pcSplitClient_(String(pcRoot_()) + '/2026', 'ppkonferencia'); } catch (e) { rep.err.push(String(e && e.message || e)); }
  pcRepSave_(rep); return 1;
}

/* 8. kör (Ervin, 2026-12-11 „ezt is számold fel”): az mlinarik_marton ügyfélmappa felszámolása ugyanígy */
function pcMigOnce8_() {
  if (!pcTok_()) return 0;
  const P = PropertiesService.getScriptProperties(); let go = false;
  withLock_(() => { if (P.getProperty('PC_MIG8')) return; P.setProperty('PC_MIG8', 'done@' + Date.now()); go = true; });
  if (!go) return 0;
  const rep = { at: now_(), mig: null, backfill: [], err: [] };
  try { rep.mig = pcSplitClient_(String(pcRoot_()) + '/2026', 'mlinarik_marton'); } catch (e) { rep.err.push(String(e && e.message || e)); }
  pcRepSave_(rep); return 1;
}

/* 9. kör (2026-12-13): a kukába került „podcast” és „eloadas_felvetel” mappák visszaállítása az eredeti helyükre; mlinarik_marton/shorts → a 2026-04-15-i forgatás;
   a hasonló nevű / több forgatási napos kézi mappák újabb összefésülése */
function pcMigOnce9_() {
  if (!pcTok_()) return 0;
  const P = PropertiesService.getScriptProperties(); let go = false;
  withLock_(() => { if (P.getProperty('PC_MIG9')) return; P.setProperty('PC_MIG9', 'done@' + Date.now()); go = true; });
  if (!go) return 0;
  const rep = { at: now_(), mig: { src: 'kuka', projects: [], moved: [], deleted: [], left: [], err: [] }, backfill: [], err: [] }, R = rep.mig;
  try { (pcApi_('trash_list', { folderid: 0, nofiles: 1 }).metadata.contents || []).filter(c => c.isfolder && /^(podcast|eloadas_felvetel)$/i.test(String(c.name))).forEach(c => {
      try { pcApi_('trash_restore', { folderid: Number(c.folderid) }); R.moved.push('visszaállítva a kukából: ' + c.name); } catch (e) { R.err.push('visszaállítás ' + c.name + ': ' + String(e && e.message || e)); } }); }
  catch (e) { R.err.push('kuka: ' + String(e && e.message || e)); }
  try { const root = String(pcRoot_()) + '/2026', src = pcApi_('listfolder', { path: root + '/mlinarik_marton', nofiles: 1 }).metadata || {};
    const sh = (src.contents || []).find(c => c.isfolder && String(c.name) === 'shorts');
    if (sh && !src.isdeleted) { const tk = s0 => pcSlug_(s0).replace(/_/g, '');
      const F = readAll_('projects').filter(p => p.status !== 'lemondva' && String(p.date || '').slice(0, 10) === '2026-04-15'), F1 = F.filter(p => /mlinarik|marton/.test(tk(p.name + ' ' + p.client)));
      const p = F1.length === 1 ? F1[0] : F.length === 1 ? F[0] : null, def = p ? pcProjDirDef_(p) : root + '/0415_mlinarik_marton';
      let A = p && pcProjRec_()[p.id] && pcProjRec_()[p.id].f ? Number(pcProjRec_()[p.id].f) : 0; if (!A) A = pcFolder_(def);
      const cat = p && pcCats_(p).find(c => /short/.test(c)) || 'short_video', ex = (pcApi_('listfolder', { folderid: A, nofiles: 1 }).metadata.contents || []).find(c => c.isfolder && String(c.name) === cat);
      if (!ex) pcApi_('renamefolder', { folderid: Number(sh.folderid), tofolderid: A, toname: cat }); else pcApi_('renamefolder', { folderid: Number(sh.folderid), tofolderid: Number(ex.folderid) });
      R.moved.push(root + '/mlinarik_marton/shorts → ' + def + '/' + cat + (ex ? '/shorts' : ''));
      if (p) { pcProjRecSet_(p.id, { f: A, s: '' }); pcProjEnsure_(p.id, p.status === 'atadva' ? 0 : 1); }
      pcDelEmpty_(Number(src.folderid), R, root + '/mlinarik_marton'); } }
  catch (e) { R.err.push('mlinarik_marton/shorts: ' + String(e && e.message || e)); }
  const rec = pcProjRec_();
  readAll_('projects').filter(p => p && p.id && p.status !== 'lemondva' && rec[p.id] && String(p.date || '').slice(0, 4) >= '2026').forEach(p => {
    if (typeof dbOn_ === 'function' && dbOn_()) { try { neonSql_([{ query: JOBS_DDL_ }, { query: 'INSERT INTO lpm_jobs (fn, args) VALUES ($1, $2::jsonb)', params: ['pcProjTidy_', JSON.stringify([p.id])] }]); return; } catch (e) { } }
    try { pcProjTidy_(p.id); } catch (e) { rep.err.push(p.name + ': ' + String(e && e.message || e)); } });
  pcRepSave_(rep); return 1;
}

/* ---------- Önjavító párosítás (Ervin, 2026-12-15: „keresd meg az aftermoviet … párosítsd”) ----------
   Ha egy videó pCloud-linkje nem játszható le (a fájl a kukába került, a link megszűnt, rendrakás / áthelyezés után),
   a videó saját pCloud-mappájában (projekt / kategória) megkeressük a legfrissebb fájlját, új nyilvános linket kérünk rá, és a kártyára mentjük.
   Csak az épp megnyitott videóra fut: a jóváhagyó oldal kéri, ha nem tudja lejátszani (clientRelink). Semmit nem töröl, nem mozgat. */
function pcLinkPlayable_(link) {
  const code = pcCodeOf_(link); if (!code) return true;   // nem pCloud-link: nem a mi dolgunk
  let j; try { j = pcApi_('showpublink', { code: code }); } catch (e) { if (/pCloud-hiba \((7001|7002|7003|7004|7005|2009)\)/.test(String(e && e.message || e))) return false; throw e; }
  const m = j && j.metadata; if (!m) return false;
  const isVid = x => !x.isfolder && (PC_VID_EXT_.test(String(x.name || '')) || /^video\//.test(String(x.contenttype || '')));
  let any = false; (function w(x) { if (any || !x) return; if (isVid(x)) { any = true; return; } (x.contents || []).forEach(w); })(m);
  return any;
}
function pcRelinkFind_(p, v, full) {   // full: a kategória mappája helyett a teljes projektmappában
  const isVid = x => !x.isfolder && PC_VID_EXT_.test(String(x.name || '')), base = pcFileBase_(p, v.name), vs = pcVidSlug_(v.name), cat = pcCat_(v.name);
  let L = [];
  const walk = (x, d) => { (x.contents || []).forEach(c => { if (c.isfolder) { if (d < 3 && !/^(raw_footage|nyers)/i.test(String(c.name))) walk(c, d + 1); } else if (isVid(c)) L.push(c); }); };
  if (!full) try { walk(pcApi_('listfolder', { path: pcProjDir_(p) + '/' + cat, recursive: 1, timeformat: 'timestamp' }).metadata || {}, 0); } catch (e) { }
  if (!L.length) { try { walk(pcApi_('listfolder', { path: pcProjDir_(p), recursive: 1, timeformat: 'timestamp' }).metadata || {}, 0); } catch (e) { } }
  const nm = c => pcSlug_(String(c.name).replace(/\.[a-z0-9]+$/i, '')), newest = A => A.slice().sort((a, b) => Number(b.modified || 0) - Number(a.modified || 0))[0] || null;
  const own = L.filter(c => nm(c).indexOf(base) === 0);
  if (own.length) return newest(own);
  const re = new RegExp('(^|_)' + vs.replace(/[^a-z0-9_]/g, '') + '(?![0-9])'), bySlug = vs ? L.filter(c => re.test(nm(c))) : [];   // short_video_1 ne találja el a short_video_10-et
  if (bySlug.length) return newest(bySlug);
  /* a vágó saját elnevezése (pl. 1123_jegvarazs_klima_short1_v3.mp4 – Ervin, 2026-12-18): a korábbi változatok még élő linkjének fájlneve adja a mintát;
     ugyanabból a „törzsből” (a _vN nélkül) a legmagasabb változat / a legfrissebb, az előnézetek és más képarányok (pl. negyzet mappa) nem */
  const stem = n => pcSlug_(String(n || '').replace(/\.[a-z0-9]+$/i, '')).replace(/_v\d+$/, ''), ver = n => Number((/_v(\d+)$/.exec(pcSlug_(String(n || '').replace(/\.[a-z0-9]+$/i, ''))) || [, 1])[1]);
  const prev = []; (v.vers || []).concat([v]).forEach(r => { const c = pcCodeOf_(r && r.link); if (!c) return; try { const m = pcApi_('showpublink', { code: c }).metadata || {}; if (m.name && !m.isfolder) prev.push(m); } catch (e) { } });
  for (const m of prev.reverse()) { const st = stem(m.name), par = m.parentfolderid, H = L.filter(c => stem(c.name) === st && (!par || c.parentfolderid === par || true));
    const same = H.filter(c => par && c.parentfolderid === par), pick = (same.length ? same : H).sort((a, b) => ver(b.name) - ver(a.name) || Number(b.modified || 0) - Number(a.modified || 0))[0]; if (pick) return pick; }
  { const n = (String(v.name || '').match(/\d+(?!.*\d)/) || [])[0], w = (pcSlug_(cat) || pcSlug_(String(v.name || '').split(/\s/)[0])).replace(/_?video$/, '');
    if (n && w) { const re2 = new RegExp('(^|_)' + w.replace(/[^a-z0-9]/g, '') + '_?0*' + n + '(?![0-9])'), H = L.filter(c => re2.test(nm(c)) && !/elonezet|negyzet|square|preview/.test(nm(c) + '/' + String(c.path || '')));
      if (H.length) return H.sort((a, b) => ver(b.name) - ver(a.name) || Number(b.modified || 0) - Number(a.modified || 0))[0]; } }
  /* a kategória mappájában egyetlen videó van, és a kategóriában csak ez az egy kártya: az az övé */
  const same = parseVideos_(p.videos).filter(x => x.k !== 'foto' && pcCat_(x.name) === cat).length;
  if (same === 1 && L.length === 1) return L[0];
  return full ? null : pcRelinkFind_(p, v, true);   // a kategória mappájában nincs: a teljes projektmappában (pl. „vertikalis” almappa)
}
function pcRelinkVid_(pid, vid, why) {
  if (!pcTok_()) return { ok: false, why: 'nincs pCloud-kapcsolat' };
  const p = readAll_('projects').find(x => x.id === pid); if (!p) return { ok: false, why: 'nincs projekt' };
  const v = parseVideos_(p.videos).find(x => x.id === vid); if (!v || !v.link) return { ok: false, why: 'nincs videó / link' };
  if (pcLinkPlayable_(v.link)) return { ok: true, link: v.link, same: true };
  /* a videó mappájában a legfrissebb fájlja → új link a kártyára */
  const f = pcRelinkFind_(p, v); if (!f) { logEvent_(null, 'pCloud-párosítás', String(p.name || ''), String(v.name || '') + ' – nem található fájl a mappában (' + why + ')'); return { ok: false, why: 'nincs fájl' }; }
  const tk = pcTok_(), pub = pcApi_('getfilepublink', { fileid: f.fileid }), link = pcPubUrl_(tk.host, pub.code);
  withLock_(() => { const sh = sheetFor_('projects'), row = findRow_(sh, pid); if (!row) return; const p2 = readRow_('projects', sh, row), vids = parseVideos_(p2.videos), v2 = vids.find(x => x.id === vid); if (!v2 || v2.link !== v.link) return;
    v2.link = link; p2.videos = JSON.stringify(vids); putRow_('projects', sh, p2, row); dataBump_(); dbFlush_(); });
  logEvent_(null, 'pCloud-párosítás', String(p.name || ''), String(v.name || '') + ' → ' + String(f.name || '') + ' (új link, ' + why + ')');
  try { if (typeof pvKick_ === 'function') pvKick_('párosítás'); } catch (e) { }
  return { ok: true, link: link, file: String(f.name || '') };
}
/** vezetői újrapárosítás (Ervin, 2026-12-18 – „ezt keresd meg és párosítsd”): ugyanaz, mint az önjavítás, de a gyakorisági korlát nélkül,
 *  és ha nem talál fájlt, visszaadja a projekt mappájában lévő videók listáját (hogy látszódjon, mi van ott). */
function pcRelinkApi_(u, a) {
  if (u.role !== 'admin' && u.role !== 'editor') throw new Error('FORBIDDEN');
  a = a || {}; const pid = str_(a.projectId, 64), vid = str_(a.id, 40), r = pcRelinkVid_(pid, vid, (u.name || 'vezető') + ' kérte');
  if (!r.ok || a.list) { try { const p = readAll_('projects').find(x => x.id === pid), L = [];
      const walk = (x, path, d) => (x.contents || []).forEach(c => { if (c.isfolder) { if (d < 4) walk(c, path + c.name + '/', d + 1); } else if (PC_VID_EXT_.test(String(c.name || ''))) L.push(path + c.name); });
      walk(pcApi_('listfolder', { path: pcProjDir_(p), recursive: 1 }).metadata || {}, '', 0); r.files = L.slice(0, 200); r.dir = pcProjDir_(p); } catch (e) { r.listErr = String(e.message || e); } }
  return r;
}
/** nyilvános (aláírt kulccsal): a jóváhagyó oldal kéri, ha a videót nem tudja lejátszani. Videónként 10 percenként legfeljebb egyszer. */
function clientRelink_(t, vid) {
  const o = clientTokenRead_(t), id = str_(vid, 40) || o.v; if (id !== o.v && !(o.vs || []).some(x => x === id)) throw new Error('Érvénytelen link.');
  const C = CacheService.getScriptCache(), k = 'RLK_' + o.p.slice(0, 20) + '_' + id; if (C.get(k)) return { ok: false, why: 'nemrég próbáltuk' }; C.put(k, '1', 600);
  const r = pcRelinkVid_(o.p, id, 'a jóváhagyó oldal jelezte');
  if (r.ok && r.link) { try { const pv = typeof pvLinkOf_ === 'function' ? pvLinkOf_(r.link) : ''; if (pv) r.pvl = pv; } catch (e) { } }
  return { ok: !!r.ok, link: r.ok ? r.link : '', pvl: r.pvl || '', changed: !!(r.ok && !r.same) };
}
/** A videó fájlja a kártya saját pCloud-mappájába (Ervin, 2026-12-15 – „itt miért nincs semmi, hozd be”): ha a kártya mappája üres, a linken lévő
 *  fájlt átrakjuk oda (saját fiókban: áthelyezés – a megosztó link ugyanaz marad; más fiókjából: másolat). Mappalinknél a mappa videóit hozza. */
function pcAdoptVid_(p, v) {
  const code = pcCodeOf_(v && v.link); if (!code || !pvIsPcloud_(v.link)) return 'nincs pCloud-link';
  const dir = pcVidDir_(p, v.name), cur = (pcApi_('listfolder', { folderid: dir }).metadata || {}).contents || [];
  if (cur.some(c => !c.isfolder)) return 'már van benne fájl';
  const pub = pcApi_('showpublink', { code: code }).metadata || {}; let files = [];
  if (pub.isfolder) { if (Number(pub.folderid) === Number(dir)) return 'a link maga ez a mappa'; (function w(c) { (c || []).forEach(y => { if (y.isfolder) w(y.contents); else if (/^video\//.test(y.contenttype || '') || /\.(mp4|mov|m4v|webm)$/i.test(y.name || '')) files.push(y); }); })(pub.contents); }
  else if (pub.fileid) files = [pub];
  if (!files.length) return 'a linken nincs videó';
  if (files.length > 1) {   // mappalinknél csak a videó nevéhez illő EGY fájl jöhet (a többi más kártyáé lehet)
    const ns = String(v.name || '').match(/\d+/g), nn = ns ? String(Number(ns[ns.length - 1])) : '', re = nn ? new RegExp('(^|\\D)0*' + nn + '(\\D|$)') : null;
    const hit = re ? files.filter(f => re.test(String(f.name || '').replace(/\.[^.]+$/, ''))) : [];
    if (hit.length !== 1) return 'a linken több videó van – nem egyértelmű, melyik ez'; files = hit; }
  let n = 0; files.slice(0, 10).forEach(f => { const ext = (String(f.name || '').match(/\.([a-z0-9]+)$/i) || [, 'mp4'])[1].toLowerCase(), to = pcNextName_(dir, pcFileBase_(p, v.name), ext, f.fileid);
    try { pcApi_('renamefile', { fileid: Number(f.fileid), tofolderid: dir, toname: to }); n++; }
    catch (e) { try { pcApi_('copypubfile', { code: code, fileid: Number(f.fileid), tofolderid: dir, toname: to }); n++; } catch (e2) { Logger.log('pcAdoptVid_ ' + f.name + ': ' + e + ' / ' + e2); } } });
  return n ? n + ' fájl a kártya mappájába került' : 'nem sikerült';
}
/** a kártya ⚙️ menüjéből (vezetők): a: {projectId, id} */
function pcAdopt_(u, a) {
  pcLinkMgr_(u); const pid = str_(a && a.projectId, 64), vid = str_(a && a.id, 40), p = readAll_('projects').find(x => x.id === pid); if (!p) throw new Error('A projekt nem található.');
  const v = parseVideos_(p.videos).find(x => x.id === vid); if (!v) throw new Error('A videó nem található.');
  const r = pcAdoptVid_(p, v); logEvent_(u, 'pCloud: videó a kártya mappájába', p.name + ' – ' + v.name, r); return { msg: r };
}
/** egyszeri (2026-12-15): a Vegan Summit 2026 kártyáinak üres mappáiba a videók behozása */
function pcAdoptOnce1215_() {
  const P = PropertiesService.getScriptProperties(); if (P.getProperty('PC_ADOPT_1215') || !pcTok_()) return;
  P.setProperty('PC_ADOPT_1215', '1');
  readAll_('projects').filter(p => /vegan summit 2026/i.test(String(p.name || '')) && p.status !== 'lemondva').forEach(p => parseVideos_(p.videos).forEach(v => {
    if (v.k === 'foto' || !v.link) return; try { Logger.log('pcAdoptOnce1215 ' + v.name + ': ' + pcAdoptVid_(p, v)); } catch (e) { Logger.log('pcAdoptOnce1215 ' + v.name + ': ' + e); } }));
}

/* ---------- Mappafa-kivonat (Ervin, 2026-12-19: „fuss át a pcloud mappákon … írd meg előbb, mit változtatnál”) ----------
   CSAK OLVAS: a teljes pCloud-fiók mappafáját (mappánként: almappák, fájlok száma, mérete, utolsó módosítás; kevés fájlnál a fájlnevek is)
   egy szövegfájlba írja a Google Drive-ra („pCloud mappafa <dátum>.txt”), ebből készül a rendrakási javaslat. Semmit nem mozgat, nem nevez át, nem töröl.
   Egyszer fut (PC_TREE1 tulajdonság: run@ / done@<idő> <fájlazonosító>); újabb kivonathoz a jelzőt kell új névre emelni. */
const PC_TREE_FLAG_ = 'PC_TREE1';
function pcTreeOnce_() { return pcTreeRun_(PC_TREE_FLAG_, {}); }
/* 2. kivonat (2026-12-19): az első 1 MB lett (minden fájlnévvel) – ez tömör: csak mappák, név szerinti behúzással, a 4. szint alatt összevonva; fájlnevek csak a felső 3 szinten, mappánként legfeljebb 8 */
function pcTreeOnce2_() { return pcTreeRun_('PC_TREE2', { maxDepth: 4, fileDepth: 2, maxFiles: 8, short: 1 }); }
/* 3. kivonat (2026-12-19): a rendrakás előtti friss állapot (a Synlab-szál 12–13. köre után), a 2026-os projektek almappáinak fájljaival együtt */
function pcTreeOnce3_() { return pcTreeRun_('PC_TREE3', { maxDepth: 5, fileDepth: 3, maxFiles: 12, short: 1 }); }
let PC_HEAVY_RAN_ = false;   // egy futáson (jobsRun_) belül csak egy nehéz egyszeri munka (mappafa-kivonat / rendrakás) – az Apps Script 6 perces korlátja miatt
function pcTreeRun_(flag, opt) {
  if (PC_HEAVY_RAN_) return 0;
  if (!pcTok_()) return 0;
  const P = PropertiesService.getScriptProperties(); let go = false;
  withLock_(() => { const f = String(P.getProperty(flag) || ''); if (/^done/.test(f)) return; const t = Number((/^run@(\d+)/.exec(f) || [])[1] || 0);
    if (t && Date.now() - t < 12 * 60e3) return; P.setProperty(flag, 'run@' + Date.now()); go = true; });
  if (!go) return 0;
  let id = ''; PC_HEAVY_RAN_ = true;
  try { id = pcTreeExport_(opt); } catch (e) { P.setProperty(flag, 'done@' + Date.now() + ' HIBA: ' + String(e && e.message || e).slice(0, 300)); return 0; }
  P.setProperty(flag, 'done@' + Date.now() + ' ' + id);
  return 1;
}
function pcTreeExport_(opt) {
  opt = opt || {}; const maxD = opt.maxDepth || 99, fD = opt.fileDepth === undefined ? 99 : opt.fileDepth, maxF = opt.maxFiles || 25;
  const out = [], gb = b => (b / 1073741824).toFixed(b >= 1073741824 ? 1 : 3) + ' GB', day = s => { const n = Number(s) || 0; return n ? Utilities.formatDate(new Date(n * 1000), SHEET_TZ, 'yyyy-MM-dd') : '–'; };
  const SH = opt.short ? pcShared0_() : { f: {} };   // megosztott mappák jelölése (🔗) – a rendrakásnál ezeket nem bontjuk szét
  const walk = (m, path, depth) => {
    const cs = m.contents || [], dirs = cs.filter(c => c.isfolder).sort((a, b) => String(a.name).localeCompare(String(b.name))), files = cs.filter(c => !c.isfolder);
    let n = files.length, bytes = files.reduce((s, f) => s + (Number(f.size) || 0), 0), last = files.reduce((s, f) => Math.max(s, Number(f.modified) || 0), 0), nd = dirs.length;
    const sub = dirs.map(d => walk(d, path + '/' + d.name, depth + 1));
    const lines = [];
    sub.forEach(s => { n += s.n; bytes += s.bytes; last = Math.max(last, s.last); nd += s.nd; });
    const ind = '  '.repeat(depth), label = opt.short && depth ? m.name : (path || '/');
    if (opt.short) lines.push(ind + label + ' [' + (dirs.length ? dirs.length + 'm ' : '') + (files.length ? files.length + 'f itt ' : '') + 'Σ' + n + 'f ' + gb(bytes) + ' ' + day(last) + (depth >= maxD && nd ? ' · alatta ' + nd + ' mappa' : '') + ']' + (SH.f[Number(m.folderid)] ? ' 🔗 megosztva' : ''));
    else lines.push(ind + label + '  [mappa: ' + dirs.length + ', fájl itt: ' + files.length + ', összesen: ' + n + ' fájl, ' + gb(bytes) + ', utoljára: ' + day(last) + (m.ismine === false ? ', megosztva velünk' : '') + (m.isshared ? ', megosztott' : '') + ']');
    if (depth <= fD && files.length) {
      if (files.length <= maxF) files.sort((a, b) => String(a.name).localeCompare(String(b.name))).forEach(f => lines.push(ind + '  · ' + f.name + '  (' + gb(Number(f.size) || 0) + ', ' + day(f.modified) + ')'));
      else { const ext = {}; files.forEach(f => { const x = ((/\.([a-z0-9]{1,6})$/i.exec(String(f.name)) || [])[1] || '?').toLowerCase(); ext[x] = (ext[x] || 0) + 1; });
        lines.push(ind + '  · ' + files.length + ' fájl: ' + Object.keys(ext).map(k => k + ' ×' + ext[k]).join(', ')); } }
    if (depth < maxD) sub.forEach(s => s.lines.forEach(l => lines.push(l)));
    return { n: n, bytes: bytes, last: last, nd: nd, lines: lines };
  };
  const root = pcApi_('listfolder', { folderid: 0, timeformat: 'timestamp' }).metadata, parts = [];
  (root.contents || []).filter(c => c.isfolder).sort((a, b) => String(a.name).localeCompare(String(b.name))).forEach(d => {
    try { parts.push(walk(pcApi_('listfolder', { folderid: d.folderid, recursive: 1, timeformat: 'timestamp' }).metadata, '/' + d.name, 0)); }
    catch (e) { parts.push({ n: 0, bytes: 0, last: 0, lines: ['/' + d.name + '  [NEM OLVASHATÓ: ' + String(e && e.message || e).slice(0, 200) + ']'] }); } });
  const rootFiles = (root.contents || []).filter(c => !c.isfolder);
  out.push('pCloud mappafa – ' + now_() + ' (csak olvasás, semmi nem változott)' + (opt.short ? ' · jelölés: Nm = almappa itt, Nf itt = fájl itt, Σ = összesen a mappában és alatta' : ''));
  out.push('Gyökér: ' + parts.length + ' mappa, ' + rootFiles.length + ' fájl közvetlenül a gyökérben');
  rootFiles.forEach(f => out.push('· ' + f.name + '  (' + gb(Number(f.size) || 0) + ', ' + day(f.modified) + ')'));
  out.push('');
  parts.forEach(p => { p.lines.forEach(l => out.push(l)); out.push(''); });
  const file = DriveApp.createFile('pCloud mappafa ' + today_() + (opt.short ? ' (tömör)' : '') + '.txt', out.join('\n'), MimeType.PLAIN_TEXT);
  return file.getId();
}

/* ===== Általános rendrakás (Ervin, 2026-12-19: a javaslat 1., 2., 4. pontja „mehet”; a 3. – dátum nélküli ügyfélmappák – és a 2024 / régebbi anyag NEM) =====
   Hatókör: /<gyökér>/2026 dátumos projektmappái (a 1107_synlab* mappákat a Synlab-szál kezeli – kimaradnak), a törölt projektek üres mappái 2026–2027-ben,
   a /MISC/fotos_referenciak alatti ICF-fotók duplikátuma, a 2026/mlinarik_marton és a /TEAM üres mappa.
   – „kész” jellegű almappa (kesz, kesz_videok, final …) → a tartalma a projekt fő mappájába;
   – nyersanyag-jellegű (nyers, 04_nyersanyag, *_nyers, raw, „N files from …”) → raw_footage;
   – a projektbe ágyazott, azonos hónapnappal kezdődő mappa (0523_csenge…/0523_csenge_es_rudolf…) → a fő mappába;
   – sorszámozott ikermappa (short_video_3_1_1) → a sorszám nélküli testvérébe (short_video);
   – formátum-mappák (negyzet, vertikalis): ha az app projektjének egyetlen videókategóriája van, annak mappájába;
   – a „.mp4” nevű mappa (0509_otodik_gorog_csaladi_nap.mp4), ha ugyanaz a videó (azonos méret) a projekt mappájában már megvan: a pCloud kukájába.
   Biztonság: megosztott (linkes) mappát nem bontunk szét és nem törlünk; fájl nem íródik felül (pcMergeInto_); törlés csak üres mappára, igazolt duplikátumra,
   és mindig a pCloud kukájába (visszaállítható). Időkorlátos, folytatható (PC_FIX1 JSON-állapot); a jelentés a Drive-on („pCloud rendrakás <dátum>.txt”) és a Naplóban. */
const PC_FIX_FLAG_ = 'PC_FIX1', PC_FMT_RE_ = /^(negyzet|vertikalis|fekvo|horizontalis|square|vertical|horizontal|landscape|portrait|16_9|9_16|1_1|4_5)$/;
function pcFixOnce1_() {
  if (!pcTok_() || PC_HEAVY_RAN_) return 0;
  if (!/^done/.test(String(PropertiesService.getScriptProperties().getProperty('PC_TREE3') || ''))) return 0;   // előbb a rendrakás előtti állapot kivonata
  const P = PropertiesService.getScriptProperties(); let st = null;
  withLock_(() => { let s = null; try { s = JSON.parse(P.getProperty(PC_FIX_FLAG_) || 'null'); } catch (e) { s = { fin: 1 }; }
    if (s && s.fin) return; if (s && s.run && Date.now() - s.run < 12 * 60e3) return;
    s = s || { done: [], step: 0, rid: '' }; s.run = Date.now(); P.setProperty(PC_FIX_FLAG_, JSON.stringify(s)); st = s; });
  if (!st) return 0;
  PC_HEAVY_RAN_ = true;
  const t0 = Date.now(), rep = { moved: [], deleted: [], left: [], err: [] }, root = pcRoot_(); PC_SHARED_ = {};
  try {
    const SH = pcShared_(); if (SH.err) { rep.err.push('A megosztott linkek listája nem érhető el – biztonságból most nem rendeztünk (a következő futás újrapróbálja).'); }
    else {
      const yf = pcApi_('listfolder', { path: root + '/2026', nofiles: 1 }).metadata;
      const dirs = (yf.contents || []).filter(c => c.isfolder && /^\d{4}_/.test(String(c.name)) && !/^1107_synlab/i.test(String(c.name)));
      for (let i = 0; i < dirs.length; i++) { const c = dirs[i]; if (st.done.indexOf(Number(c.folderid)) >= 0) continue; if (Date.now() - t0 > 250e3) break;
        try { pcFixProj_(Number(c.folderid), String(c.name), Number(yf.folderid), SH, rep); } catch (e) { rep.err.push(c.name + ': ' + String(e && e.message || e)); }
        st.done.push(Number(c.folderid)); }
      if (dirs.every(c => st.done.indexOf(Number(c.folderid)) >= 0) && Date.now() - t0 < 270e3) { pcFixRest_(SH, rep, root); st.fin = 1; }
    }
  } finally { PC_SHARED_ = null; }
  st.rid = pcFixReport_(st.rid, rep, !!st.fin); delete st.run;
  if (st.fin) st.done = []; P.setProperty(PC_FIX_FLAG_, JSON.stringify(st));
  try { logEvent_({ name: 'Automatikus', role: 'admin' }, 'pCloud', 'Rendrakás (általános)', [(st.fin ? 'Kész. ' : 'Részben kész, folytatódik. ') + rep.moved.length + ' áthelyezés, ' + rep.deleted.length + ' törlés (pCloud kuka), ' + rep.left.length + ' tétel maradt, ' + rep.err.length + ' hiba.']
    .concat(rep.moved.slice(0, 80), rep.deleted.map(x => 'kukába: ' + x), rep.left.map(x => 'maradt: ' + x), rep.err.map(x => 'hiba: ' + x)).join('\n').slice(0, 4000)); } catch (e) { }
  return 1;
}
function pcFixProj_(main, name, yearId, SH, rep) {
  const L = id => (pcApi_('listfolder', { folderid: Number(id) }).metadata || {}).contents || [];
  const shared = id => !!SH.f[Number(id)], md = name.slice(0, 4);
  /* „.mp4” nevű mappa: ha a benne lévő videó (azonos méret) egy azonos napú projektmappában is megvan, a kukába */
  if (PC_VID_EXT_.test(name)) {
    const files = L(main), vids = files.filter(f => !f.isfolder && PC_VID_EXT_.test(String(f.name))), other = files.filter(f => f.isfolder || (!PC_VID_EXT_.test(String(f.name)) && !/^\./.test(String(f.name))));
    if (shared(main) || other.length || vids.some(v => SH.i[Number(v.fileid)])) { rep.left.push(name + ' (megosztott vagy más is van benne – maradt)'); return; }
    const sizes = {}; (pcApi_('listfolder', { folderid: yearId, nofiles: 1 }).metadata.contents || []).filter(c => c.isfolder && Number(c.folderid) !== main && String(c.name).slice(0, 4) === md).forEach(c => {
      const w = m => (m.contents || []).forEach(x => { if (x.isfolder) w(x); else sizes[Number(x.size)] = (x.path || c.name + '/…/' + x.name); }); try { w(pcApi_('listfolder', { folderid: Number(c.folderid), recursive: 1 }).metadata || {}); } catch (e) { } });
    if (vids.length && vids.every(v => sizes[Number(v.size)])) { vids.forEach(v => { pcApi_('deletefile', { fileid: Number(v.fileid) }); rep.deleted.push(name + '/' + v.name + ' (ugyanez megvan: ' + sizes[Number(v.size)] + ')'); });
      files.filter(f => !f.isfolder && /^\./.test(String(f.name))).forEach(f => { try { pcApi_('deletefile', { fileid: Number(f.fileid) }); } catch (e) { } });
      pcDelEmpty_(main, rep, name); }
    else rep.left.push(name + ' (a videó nem található meg máshol – maradt)');
    return;
  }
  const sub = () => L(main).filter(c => c.isfolder);
  const merge = (c, to, why) => { if (shared(c.folderid)) { rep.left.push(name + '/' + c.name + ' (megosztott mappa – ' + why + ' maradt)'); return; }
    if (Number(to) !== Number(main) && shared(to)) { rep.left.push(name + '/' + c.name + ' (a cél mappa megosztott, a link többet mutatna – ' + why + ' maradt)'); return; }
    pcMergeInto_(c.folderid, to, rep, name + '/' + c.name); pcDelEmpty_(c.folderid, rep, name + '/' + c.name); };
  const rawRe = /(nyers|^raw|footage|rushes|files_from)/;
  sub().filter(c => PC_DONE_RE_.test(pcSlug_(c.name))).forEach(c => merge(c, main, 'a kész videók mappája'));
  /* nyersanyag → raw_footage. Megosztott nyersanyag-mappa: ha ez az egyetlen és még nincs raw_footage, átnevezzük (a linkje marad); különben almappaként
     kerül a raw_footage alá (a linkje ugyanazt mutatja) – így egy link sem lát többet, mint eddig */
  let raws = sub().filter(c => String(c.name) !== PC_RAW_DIR_ && rawRe.test(pcSlug_(c.name)));
  if (raws.length) { let rf = sub().find(c => String(c.name) === PC_RAW_DIR_);
    if (!rf && raws.length === 1 && shared(raws[0].folderid)) { pcApi_('renamefolder', { folderid: Number(raws[0].folderid), toname: PC_RAW_DIR_ }); rep.moved.push(name + '/' + raws[0].name + ' → ' + PC_RAW_DIR_ + ' (megosztott: átnevezve, a link marad)'); raws = []; }
    if (raws.length) { const rid = rf ? Number(rf.folderid) : Number(pcApi_('createfolderifnotexists', { folderid: main, name: PC_RAW_DIR_ }).metadata.folderid), have = L(rid);
      raws.forEach(c => { if (!shared(c.folderid)) { merge(c, rid, 'a nyersanyag'); return; }
        if (have.some(h => h.isfolder && String(h.name).toLowerCase() === String(c.name).toLowerCase())) { rep.left.push(name + '/' + c.name + ' (megosztott, a raw_footage-ban már van ilyen nevű – maradt)'); return; }
        pcApi_('renamefolder', { folderid: Number(c.folderid), tofolderid: rid }); rep.moved.push(name + '/' + c.name + '/ → ' + PC_RAW_DIR_ + '/ (megosztott: almappaként, a link marad)'); }); } }
  sub().filter(c => /^\d{4}([_\s.-]|$)/.test(String(c.name)) && String(c.name).slice(0, 4) === md).forEach(c => merge(c, main, 'a beágyazott mappa'));
  const S = sub(); S.forEach(c => { const m = /^(.+?)((?:_\d{1,2})+)$/.exec(String(c.name)); if (!m) return; const base = S.find(x => String(x.name).toLowerCase() === m[1].toLowerCase()); if (base) merge(c, Number(base.folderid), 'a sorszámozott ikermappa'); });
  /* sorszám-előtag (01_aftermovie → aftermovie): csak a kétjegyű, nullával kezdődő; ha a név már foglalt, összefésülés */
  sub().filter(c => /^0\d_./.test(String(c.name))).forEach(c => { const nn = String(c.name).slice(3), ex = sub().find(x => String(x.name).toLowerCase() === nn.toLowerCase());
    if (ex) merge(c, Number(ex.folderid), 'a sorszámozott mappa');
    else { pcApi_('renamefolder', { folderid: Number(c.folderid), toname: nn }); rep.moved.push(name + '/' + c.name + ' → ' + nn); } });
  const fm = sub().filter(c => PC_FMT_RE_.test(pcSlug_(c.name)));
  if (fm.length) { const p = readAll_('projects').find(x => x && x.status !== 'lemondva' && pcProjDirDef_(x).split('/').pop() === name), cats = p ? pcCats_(p) : [];
    if (cats.length === 1) { const to = Number(pcApi_('createfolderifnotexists', { folderid: main, name: cats[0] }).metadata.folderid), have = L(to);
      fm.forEach(c => { const ex = have.find(h => h.isfolder && String(h.name).toLowerCase() === String(c.name).toLowerCase());
        if (ex && shared(c.folderid)) { rep.left.push(name + '/' + c.name + ' (megosztott, és a kategória mappájában már van ilyen – maradt)'); return; }
        if (ex) { pcMergeInto_(c.folderid, ex.folderid, rep, name + '/' + c.name); pcDelEmpty_(c.folderid, rep, name + '/' + c.name); }
        else { pcApi_('renamefolder', { folderid: Number(c.folderid), tofolderid: to }); rep.moved.push(name + '/' + c.name + '/ → ' + cats[0] + '/'); } }); }
    else fm.forEach(c => rep.left.push(name + '/' + c.name + ' (formátum-mappa: ' + (p ? 'a projektnek ' + cats.length + ' kategóriája van' : 'nincs hozzá projekt az appban') + ' – maradt)')); }
}
/* a futás vége: törölt projektek üres mappái, MISC-duplikátum, üres mappák */
function pcFixRest_(SH, rep, root) {
  const projs = readAll_('projects').filter(x => x && x.id), rec = pcProjRec_(), recF = {}; Object.keys(rec).forEach(k => { recF[Number(rec[k].f)] = 1; });
  const names = {}; projs.forEach(x => { names[pcProjDirDef_(x).split('/').pop().toLowerCase()] = 1; });
  /* 1. a törölt projektek üres mappái (Ervin 2026-12-07: „amikor kitörlünk egy projektet, töröld ki a pcloud mappáját is” – a korábban törölteké eddig megmaradt, pl. 1202_ervin_proba_projektje) */
  ['2026', '2027'].forEach(y => { let yf; try { yf = pcApi_('listfolder', { path: root + '/' + y, nofiles: 1 }).metadata; } catch (e) { return; }
    (yf.contents || []).filter(c => c.isfolder && /^\d{4}_/.test(String(c.name)) && !/^1107_synlab/i.test(String(c.name)) && !recF[Number(c.folderid)] && !names[String(c.name).toLowerCase()]).forEach(c => {
      if (SH.f[Number(c.folderid)] || pcHasFiles_(c.folderid)) return;
      try { pcApi_('deletefolderrecursive', { folderid: Number(c.folderid) }); rep.deleted.push(y + '/' + c.name + ' (törölt projekt üres mappája)'); } catch (e) { rep.err.push(y + '/' + c.name + ': ' + String(e && e.message || e)); } }); });
  /* 2. csak rejtett rendszerfájlt (.DS_Store) tartalmazó, jóváhagyott üres mappák */
  [root + '/2026/mlinarik_marton', '/TEAM'].forEach(path => { let m; try { m = pcApi_('listfolder', { path: path, recursive: 1 }).metadata; } catch (e) { return; } if (!m || m.isdeleted) return;
    let real = 0; const hid = []; const w = x => (x.contents || []).forEach(c => { if (c.isfolder) w(c); else if (/^\./.test(String(c.name))) hid.push(c); else real++; }); w(m);
    if (real || SH.f[Number(m.folderid)]) { rep.left.push(path + ' (nem üres vagy megosztott – maradt)'); return; }
    try { pcApi_('deletefolderrecursive', { folderid: Number(m.folderid) }); rep.deleted.push(path + ' (üres' + (hid.length ? ', csak ' + hid.length + ' rejtett rendszerfájl' : '') + ')'); } catch (e) { rep.err.push(path + ': ' + String(e && e.message || e)); } });
  /* 3. MISC: az ICF-fotók másolata – csak ha minden fájl (név + méret) megvan a projekt mappájában */
  try { const a = pcApi_('listfolder', { path: '/MISC/fotos_referenciak/1202_icf_next_eit_awards_2026', recursive: 1 }).metadata, b = pcApi_('listfolder', { path: root + '/2026/1202_icf_next_eit_awards_2026', recursive: 1 }).metadata;
    const fl = (x, o) => { (x.contents || []).forEach(c => { if (c.isfolder) fl(c, o); else if (!/^\./.test(String(c.name))) o.push(c); }); return o; }, A = fl(a, []), B = {}; fl(b, []).forEach(c => { B[String(c.name).toLowerCase() + '|' + Number(c.size)] = 1; });
    const miss = A.filter(c => !B[String(c.name).toLowerCase() + '|' + Number(c.size)]);
    if (SH.f[Number(a.folderid)] || A.some(c => SH.i[Number(c.fileid)])) rep.left.push('/MISC/fotos_referenciak/1202_icf_next_eit_awards_2026 (megosztott – maradt)');
    else if (!A.length || miss.length) rep.left.push('/MISC/fotos_referenciak/1202_icf_next_eit_awards_2026 (' + miss.length + ' / ' + A.length + ' fotó nincs meg a projekt mappájában – maradt)');
    else { pcApi_('deletefolderrecursive', { folderid: Number(a.folderid) }); rep.deleted.push('/MISC/fotos_referenciak/1202_icf_next_eit_awards_2026 (' + A.length + ' fotó, mind megvan a projekt mappájában)'); } }
  catch (e) { rep.left.push('/MISC/fotos_referenciak/1202_icf_next_eit_awards_2026 (nem olvasható: ' + String(e && e.message || e).slice(0, 120) + ')'); }
}
function pcFixReport_(rid, rep, fin) {
  const txt = ['— ' + now_() + (fin ? ' (befejezve)' : ' (folytatódik)') + ' —', 'Áthelyezve (' + rep.moved.length + '):'].concat(rep.moved.map(x => '  ' + x), ['Kukába (' + rep.deleted.length + '):'], rep.deleted.map(x => '  ' + x),
    ['Maradt (' + rep.left.length + '):'], rep.left.map(x => '  ' + x), ['Hibák (' + rep.err.length + '):'], rep.err.map(x => '  ' + x), ['']).join('\n');
  try { if (rid) { const f = DriveApp.getFileById(rid); f.setContent(f.getBlob().getDataAsString() + txt); return rid; } } catch (e) { }
  try { return DriveApp.createFile('pCloud rendrakás ' + today_() + '.txt', 'pCloud általános rendrakás (Ervin jóváhagyása: 1., 2., 4. pont)\n\n' + txt, MimeType.PLAIN_TEXT).getId(); } catch (e) { return rid || ''; }
}
/* a rendrakás után ellenőrző mappafa */
function pcTreeOnce4_() { const f = String(PropertiesService.getScriptProperties().getProperty(PC_FIX_FLAG_) || ''); if (!/"fin":1/.test(f)) return 0; return pcTreeRun_('PC_TREE4', { maxDepth: 5, fileDepth: 3, maxFiles: 12, short: 1 }); }
/* 2. menet (Ervin, 2026-12-19: „miért néz ki így a vegansummit mappa?” – 1107_vegan_summit_2026/short_video alatt short1, short2, short3):
   a kategóriamappákon belüli régi, videónkénti almappák (short1, short_2, video_3, short_video_4_1 …) tartalma a kategóriamappába kerül.
   Az elonezet mappa marad (az app könnyített ügyfél-előnézetei, 78_elonezet). Ugyanazok a biztonsági szabályok: megosztott mappát nem bontunk szét,
   és megosztott célba nem olvasztunk; fájl nem íródik felül. Jelentés: ugyanabba a Drive-fájlba és a Naplóba. */
function pcFixOnce2_() {
  if (!pcTok_() || PC_HEAVY_RAN_) return 0;
  const P = PropertiesService.getScriptProperties(); let st = null;
  withLock_(() => { let s = null; try { s = JSON.parse(P.getProperty('PC_FIX2') || 'null'); } catch (e) { s = { fin: 1 }; }
    if (s && s.fin) return; if (s && s.run && Date.now() - s.run < 12 * 60e3) return;
    s = s || { done: [] }; s.run = Date.now(); P.setProperty('PC_FIX2', JSON.stringify(s)); st = s; });
  if (!st) return 0;
  PC_HEAVY_RAN_ = true;
  const t0 = Date.now(), rep = { moved: [], deleted: [], left: [], err: [] }, root = pcRoot_(), L = id => (pcApi_('listfolder', { folderid: Number(id) }).metadata || {}).contents || [];
  const perVid = /^(short|shorts|video|short_video|shortvideo)[_\s-]?\d{1,2}([_\s-]\d{1,2})*$/i; PC_SHARED_ = {};
  try { const SH = pcShared_();
    if (SH.err) rep.err.push('A megosztott linkek listája nem érhető el – a következő futás újrapróbálja.');
    else { const yf = pcApi_('listfolder', { path: root + '/2026', nofiles: 1 }).metadata, dirs = (yf.contents || []).filter(c => c.isfolder && /^\d{4}_/.test(String(c.name)) && !/^1107_synlab/i.test(String(c.name)));
      for (let i = 0; i < dirs.length; i++) { const d = dirs[i]; if (st.done.indexOf(Number(d.folderid)) >= 0) continue; if (Date.now() - t0 > 250e3) break;
        try { L(d.folderid).filter(c => c.isfolder && String(c.name) !== PC_RAW_DIR_ && !perVid.test(String(c.name))).forEach(cat => {
          L(cat.folderid).filter(c => c.isfolder && perVid.test(String(c.name))).forEach(c => { const lb = d.name + '/' + cat.name + '/' + c.name;
            if (SH.f[Number(c.folderid)]) { rep.left.push(lb + ' (megosztott mappa – maradt)'); return; }
            if (SH.f[Number(cat.folderid)]) { rep.left.push(lb + ' (a kategóriamappa megosztott, a link többet mutatna – maradt)'); return; }
            pcMergeInto_(c.folderid, cat.folderid, rep, lb); pcDelEmpty_(c.folderid, rep, lb); }); }); }
        catch (e) { rep.err.push(d.name + ': ' + String(e && e.message || e)); }
        st.done.push(Number(d.folderid)); }
      if (dirs.every(c => st.done.indexOf(Number(c.folderid)) >= 0)) st.fin = 1; } }
  finally { PC_SHARED_ = null; }
  let rid = ''; try { rid = (JSON.parse(P.getProperty(PC_FIX_FLAG_) || '{}') || {}).rid || ''; } catch (e) { }
  pcFixReport_(rid, rep, !!st.fin); delete st.run; if (st.fin) st.done = []; P.setProperty('PC_FIX2', JSON.stringify(st));
  try { logEvent_({ name: 'Automatikus', role: 'admin' }, 'pCloud', 'Rendrakás (videónkénti almappák)', [(st.fin ? 'Kész. ' : 'Részben kész, folytatódik. ') + rep.moved.length + ' áthelyezés, ' + rep.deleted.length + ' kiürült mappa törölve, ' + rep.left.length + ' maradt.']
    .concat(rep.moved.slice(0, 80), rep.deleted.map(x => 'törölve: ' + x), rep.left.map(x => 'maradt: ' + x), rep.err.map(x => 'hiba: ' + x)).join('\n').slice(0, 4000)); } catch (e) { }
  return 1;
}
function pcTreeOnce5_() { const f = String(PropertiesService.getScriptProperties().getProperty('PC_FIX2') || ''); if (!/"fin":1/.test(f)) return 0; return pcTreeRun_('PC_TREE5', { maxDepth: 5, fileDepth: 4, maxFiles: 15, short: 1 }); }
/* Linkellenőrzés a rendrakás után (2026-12-19): minden 2026-tól kezdődő projekt minden videókártyáján lévő pCloud-link (fájl- vagy mappalink, mappalinknél a fileid-vel)
   lekérhető-e még (getpublinkdownload – ugyanaz a hívás, amivel az app lejátszója a videót kéri). Csak olvas; az eredmény a Drive-on („pCloud linkellenőrzés <dátum>.txt”). */
function pcLinkCheckOnce1_() { return pcLinkCheckRun_('PC_LINKCHK1', null); }
/* 2. ellenőrzés: csak a kártyák MOSTANI linkje (az első a korábbi verziók linkjeit is nézte – azok a régi verziók törlésével szándékosan szűntek meg) */
function pcLinkCheckOnce2_() { return /^done/.test(String(PropertiesService.getScriptProperties().getProperty('PC_PRUNE1') || '')) ? pcLinkCheckRun_('PC_LINKCHK2', { cur: 1 }) : 0; }
function pcLinkCheckRun_(flag, opt) {
  if (!pcTok_() || PC_HEAVY_RAN_) return 0;
  const P = PropertiesService.getScriptProperties(); if (!/"fin":1/.test(String(P.getProperty('PC_FIX2') || ''))) return 0;
  let go = false; withLock_(() => { if (P.getProperty(flag)) return; P.setProperty(flag, 'run@' + Date.now()); go = true; });
  if (!go) return 0; PC_HEAVY_RAN_ = true;
  const tk = pcTok_(), ok = [], bad = [], t0 = Date.now();
  readAll_('projects').filter(p => p && p.id && p.status !== 'lemondva' && String(p.date || '').slice(0, 4) >= '2026').forEach(p => {
    parseVideos_(p.videos).forEach(v => { const seen = {};
      const cur = String(v.link || '');
      JSON.stringify(v).replace(/https?:\/\/[^"\s\\]*pcloud\.(?:link|com)[^"\s\\]*/gi, u => { if (opt && opt.cur && u !== cur) return u; if (seen[u]) return u; seen[u] = 1; if (Date.now() - t0 > 300e3) return u;
        const code = (/[?&#]code=([A-Za-z0-9]+)/.exec(u) || [])[1], fid = (/[?&]fileid=(\d+)/.exec(u) || [])[1]; if (!code) return u;
        let r = null; try { const prm = { code: code, forcedownload: 0 }; if (fid) prm.fileid = fid;
          const q = Object.keys(prm).map(k => k + '=' + encodeURIComponent(prm[k])).join('&');
          r = JSON.parse(UrlFetchApp.fetch('https://' + tk.host + '/getpublinkdownload?' + q, { muteHttpExceptions: true }).getContentText()); } catch (e) { r = { result: -1, error: String(e && e.message || e) }; }
        let fidOk = true; if (r && r.result === 0 && !fid) { try { const m = (pcApi_('showpublink', { code: code }) || {}).metadata || {}; fidOk = !m.isfolder; } catch (e) { } }   // mappalink fileid nélkül: nem videó, csak jelezzük
        const line = String(p.date).slice(0, 10) + ' ' + p.name + ' – ' + (v.name || v.id) + ': ' + (r && r.result === 0 ? (fidOk ? 'rendben' : 'mappalink (nem egy videó)') : 'HIBA ' + (r ? r.result + ' ' + String(r.error || '') : '')) + ' [' + u.slice(0, 120) + ']';
        (r && r.result === 0 ? ok : bad).push(line); return u; }); }); });
  try { DriveApp.createFile('pCloud linkellenőrzés ' + today_() + (opt && opt.cur ? ' (mostani linkek)' : '') + '.txt', ['pCloud linkellenőrzés – ' + now_() + (opt && opt.cur ? ' (a kártyák mostani linkje)' : ' (a videókártyák összes pCloud-linkje, a korábbi verziókéi is)'), 'Hibás: ' + bad.length + ', rendben: ' + ok.length + (Date.now() - t0 > 300e3 ? ' (időkorlát: nem mind)' : ''), '', 'HIBÁS:'].concat(bad, ['', 'RENDBEN:'], ok).join('\n'), MimeType.PLAIN_TEXT); } catch (e) { }
  P.setProperty(flag, 'done@' + Date.now() + ' hibás:' + bad.length + ' rendben:' + ok.length);
  return 1;
}
/* Régi verziók egyszeri törlése (Ervin, 2026-12-19: „kitörlődnek valamikor az előző verziók?” – elv: csak az utolsó verzió maradjon).
   Eddig csak jóváhagyáskor és csak a mostani fájlnévmintánál (…_2026_aftermovie_vN) törölt az app; a régebbi nevűek (…_aftermovie_vN) megmaradtak.
   Itt a kártyán lévő pCloud-link fájlja a mérvadó (nem a név): ugyanabban a mappában az ugyanilyen törzsű (a _vN és a kiterjesztés nélkül azonos nevű),
   NEM újabb fájlok kerülnek a pCloud kukájába. Soha nem törlődik: más kártya linkjének fájlja, újabb fájl, mappa, az elonezet tartalma.
   PC_PRUNE_MODE_: 'jovahagyva' = csak a jóváhagyott videók, 'mind' = minden videó. */
function pcPruneAllRun_(flag, mode) {
  if (!pcTok_() || PC_HEAVY_RAN_) return 0;
  const P = PropertiesService.getScriptProperties(); let go = false;
  withLock_(() => { if (P.getProperty(flag)) return; P.setProperty(flag, 'run@' + Date.now()); go = true; });
  if (!go) return 0; PC_HEAVY_RAN_ = true;
  const t0 = Date.now(), del = [], left = [], err = [], keepAll = {}, jobs = [];
  const fidOf = link => { const code = (/[?&#]code=([A-Za-z0-9]+)/.exec(String(link || '')) || [])[1]; if (!code || !/pcloud\.(link|com)/i.test(String(link))) return 0;
    const q = Number((/[?&]fileid=(\d+)/.exec(String(link)) || [])[1] || 0); if (q) return q;
    try { const m = (pcApi_('showpublink', { code: code }) || {}).metadata || {}; return m.isfolder ? 0 : Number(m.fileid) || 0; } catch (e) { return 0; } };
  readAll_('projects').filter(p => p && p.id && p.status !== 'lemondva' && String(p.date || '').slice(0, 4) >= '2026').forEach(p => parseVideos_(p.videos).forEach(v => {
    if (Date.now() - t0 > 150e3) return; const f = fidOf(v.link); if (!f) return; keepAll[f] = 1;
    if (mode === 'mind' || v.st === 'jovahagyva') jobs.push({ p: p, v: v, f: f }); }));
  const stem = n => String(n).replace(/\.[^.]+$/, '').replace(/_v\d+$/i, '').toLowerCase(), done = {};
  jobs.forEach(j => { if (Date.now() - t0 > 300e3) { left.push(j.p.name + ' – ' + j.v.name + ' (időkorlát)'); return; }
    try { const st = pcApi_('stat', { fileid: j.f, timeformat: 'timestamp' }).metadata || {}, dir = Number(st.parentfolderid) || 0; if (!dir || st.isdeleted) { left.push(j.p.name + ' – ' + j.v.name + ' (a kártya fájlja nem található)'); return; }
      const fo = pcApi_('listfolder', { folderid: dir, timeformat: 'timestamp' }).metadata || {}; if (/elonezet/i.test(String(fo.name))) return;
      const s0 = stem(st.name), t = Number(st.modified) || 0;
      (fo.contents || []).filter(c => !c.isfolder && Number(c.fileid) !== j.f && !keepAll[Number(c.fileid)] && !done[Number(c.fileid)] && PC_VID_EXT_.test(String(c.name)) && stem(c.name) === s0 && (Number(c.modified) || 0) <= t)
        .forEach(c => { try { pcApi_('deletefile', { fileid: Number(c.fileid) }); done[Number(c.fileid)] = 1; del.push(String(j.p.date).slice(0, 10) + ' ' + j.p.name + ' – ' + j.v.name + ': ' + c.name + ' (megmaradt: ' + st.name + ')'); }
          catch (e) { err.push(c.name + ': ' + String(e && e.message || e)); } }); }
    catch (e) { err.push(j.p.name + ' – ' + j.v.name + ': ' + String(e && e.message || e)); } });
  try { DriveApp.createFile('pCloud régi verziók törlése ' + today_() + '.txt', ['Régi verziók a pCloud kukájába – ' + now_() + ' (' + (mode === 'mind' ? 'minden videó' : 'jóváhagyott videók') + ')', 'Kukába: ' + del.length + ', maradt: ' + left.length + ', hiba: ' + err.length, ''].concat(del, ['', 'MARADT:'], left, ['', 'HIBA:'], err).join('\n'), MimeType.PLAIN_TEXT); } catch (e) { }
  try { logEvent_({ name: 'Automatikus', role: 'admin' }, 'pCloud', 'Régi verziók törlése', [del.length + ' korábbi verzió a pCloud kukájába (visszaállítható).'].concat(del.slice(0, 80), left.map(x => 'maradt: ' + x), err.map(x => 'hiba: ' + x)).join('\n').slice(0, 4000)); } catch (e) { }
  P.setProperty(flag, 'done@' + Date.now() + ' kukába:' + del.length);
  return 1;
}
function pcPruneAllOnce1_() { if (!/"fin":1/.test(String(PropertiesService.getScriptProperties().getProperty('PC_FIX2') || ''))) return 0; return pcPruneAllRun_('PC_PRUNE1', 'jovahagyva'); }   // Ervin 2026-12-19: „igen, jóváhagyott videóknál, és automatikusan történjen”
/* Célzott újralinkelés (2026-12-19): 6 kártya linkjét törölték a pCloudon (7002), a fájlok megvannak, de a pcRelinkFind_ mintái nem ismerik a nevüket.
   Yolongevity 3 db short → /2026/1010_longevity_summit_2026/shortok/yolongevity/short_<n>_sub.mp4; Kohanecz Margó → …/1127_kohanecz_margo_3_db_short_videoja/short_video/margo_<n>[_vN].mp4 (a legmagasabb).
   Csak a nem lejátszható kártyák; a sorszám a kártya nevéből (zárójel nélkül). Az eredmény a Drive-on („pCloud újralinkelés <dátum>.txt”) és a Naplóban. */
function pcRelinkOnce1_() {
  if (!pcTok_() || PC_HEAVY_RAN_) return 0;
  const P = PropertiesService.getScriptProperties(); let go = false;
  withLock_(() => { if (P.getProperty('PC_RELINK1')) return; P.setProperty('PC_RELINK1', 'run@' + Date.now()); go = true; });
  if (!go) return 0; PC_HEAVY_RAN_ = true;
  const root = pcRoot_(), tk = pcTok_(), out = [];
  const T = [{ re: /yolongevity/i, dir: root + '/2026/1010_longevity_summit_2026/shortok/yolongevity', pick: (fs, n) => fs.find(f => String(f.name).toLowerCase() === 'short_' + n + '_sub.mp4') },
    { re: /kohanecz/i, dir: root + '/2026/1127_kohanecz_margo_3_db_short_videoja/short_video', pick: (fs, n) => fs.filter(f => new RegExp('^margo_' + n + '(_v\\d+)?\\.mp4$', 'i').test(String(f.name)))
      .sort((a, b) => Number((/_v(\d+)/.exec(String(b.name)) || [])[1] || 1) - Number((/_v(\d+)/.exec(String(a.name)) || [])[1] || 1))[0] }];
  T.forEach(t => { let fs = []; try { fs = (pcApi_('listfolder', { path: t.dir }).metadata || {}).contents || []; } catch (e) { out.push(t.dir + ': nem olvasható – ' + String(e && e.message || e)); return; }
    readAll_('projects').filter(p => p && p.id && p.status !== 'lemondva' && t.re.test(String(p.name || ''))).forEach(p => parseVideos_(p.videos).forEach(v => {
      if (!v || v.k === 'foto' || !v.link) return; if (pcLinkPlayable_(v.link)) { out.push(p.name + ' – ' + v.name + ': már lejátszható, nem változott'); return; }
      const n = (/(\d+)/.exec(String(v.name || '').replace(/\([^)]*\)/g, ' ')) || [])[1]; const f = n && t.pick(fs.filter(x => !x.isfolder), n);
      if (!f) { out.push(p.name + ' – ' + v.name + ': NINCS illő fájl (' + t.dir + ')'); return; }
      try { const pub = pcApi_('getfilepublink', { fileid: Number(f.fileid) }), link = pcPubUrl_(tk.host, pub.code); let set = false;
        withLock_(() => { const sh = sheetFor_('projects'), row = findRow_(sh, p.id); if (!row) return; const p2 = readRow_('projects', sh, row), vids = parseVideos_(p2.videos), v2 = vids.find(x => x.id === v.id); if (!v2 || v2.link !== v.link) return;
          v2.link = link; p2.videos = JSON.stringify(vids); putRow_('projects', sh, p2, row); set = true; dataBump_(); dbFlush_(); });
        const ok = pcLinkPlayable_(link);
        out.push(p.name + ' – ' + v.name + ': ' + (set ? 'új link → ' + f.name + (ok ? ' (lejátszható)' : ' (FIGYELEM: a lekérés nem sikerült)') : 'a kártya közben változott, nem írtam át'));
        if (set) try { logEvent_(null, 'pCloud-párosítás', String(p.name || ''), String(v.name || '') + ' → ' + String(f.name) + ' (új link: a régit törölték a pCloudon)'); } catch (e) { } }
      catch (e) { out.push(p.name + ' – ' + v.name + ': HIBA ' + String(e && e.message || e)); } })); });
  try { if (typeof pvKick_ === 'function') pvKick_('párosítás'); } catch (e) { }
  try { DriveApp.createFile('pCloud újralinkelés ' + today_() + '.txt', ['pCloud újralinkelés – ' + now_(), ''].concat(out).join('\n'), MimeType.PLAIN_TEXT); } catch (e) { }
  P.setProperty('PC_RELINK1', 'done@' + Date.now());
  return 1;
}
