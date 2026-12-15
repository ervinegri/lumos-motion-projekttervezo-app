let MIG_NOTE_ = '';
/* ===================== ADATOK BETÖLTÉSE ===================== */
/* Gyorsítótár a betöltéshez: a táblázat teljes tartalmát (szerepkör-szűrés előtt) 10 percig a Script Cache-ben tartjuk.
   Minden módosító művelet után új verziószámot kap, így a változás azonnal látszik. (Ha valaki közvetlenül a táblázatban
   szerkeszt, az legkésőbb 10 perc múlva vagy a következő app-beli mentés után jelenik meg.) */
const DATA_CACHE_TTL = 600;
/* Az adatcsomag-gyorsítótár (pm_base_, pm_fin7_) kulcsa. A gyors út (Vercel) írásai az Apps Script CacheService-ét nem érik el, csak a Neont
   (lpm_sheet.ver, lpm_kv 'dv') – ezért Neon-módban a kulcsba az adatbázis változatszáma is bekerül. Enélkül a gyors úton mentett módosítás után
   az Apps Script akár 10 percig a régi pénzügyi adatot adta (pl. a „Nem kell szerződés” kikapcsolás visszaugrott, majd újra kikapcsolt – Ervin, 2026-12-08). */
let DATA_VER_DB_ = null;   // egy kérésen belül egyszer kérdezzük le (a saját írás után a pm_data_ver úgyis új)
function dataVerDb_() {
  if (DATA_VER_DB_ !== null) return DATA_VER_DB_;
  try {
    if (!dbOn_()) return (DATA_VER_DB_ = '');
    const r = neonSql_([{ query: "SELECT coalesce(sum(ver), 0)::text, coalesce((SELECT v FROM lpm_kv WHERE k = 'dv'), '') FROM lpm_sheet" }])[0], x = (r.rows && r.rows[0]) || ['0', ''];
    DATA_VER_DB_ = 'n' + x[0] + '.' + x[1];
  } catch (e) { DATA_VER_DB_ = 'x' + Date.now(); }   // nem tudjuk a változatot: inkább friss olvasás, mint régi adat
  return DATA_VER_DB_;
}
function dataVer_() { const c = CacheService.getScriptCache(); let v = c.get('pm_data_ver'); if (!v) { v = String(Date.now()); c.put('pm_data_ver', v, 21600); return v; }   // új kulcs: úgyis friss olvasás (a gyors úton mindig ez)
  const d = dataVerDb_(); return d ? v + '.' + d : v; }
function dataBump_() { try { CacheService.getScriptCache().put('pm_data_ver', Date.now() + '_' + Math.floor(Math.random() * 1e6), 21600); } catch (e) {} try { if (DB_ && !DB_.kvBumped) DB_.kvBump = true; } catch (e) {} }   // a Neon-beli változásjelző a kérés végén (a következő írással együtt) frissül
function cacheGetJSON_(key) {
  try {
    const c = CacheService.getScriptCache(), n = Number(c.get(key + ':n') || 0);
    if (!n) return null;
    const keys = []; for (let i = 0; i < n; i++) keys.push(key + ':' + i);
    const parts = c.getAll(keys); let out = '';
    for (let i = 0; i < n; i++) { const p = parts[key + ':' + i]; if (p == null) return null; out += p; }
    return JSON.parse(out);
  } catch (e) { return null; }
}
function cachePutJSON_(key, obj, ttl) {
  try {
    const str = JSON.stringify(obj), size = 90000, map = {};
    const n = Math.ceil(str.length / size);
    if (n > 50) return;   // túl nagy, nem tároljuk
    for (let i = 0; i < n; i++) map[key + ':' + i] = str.slice(i * size, (i + 1) * size);
    map[key + ':n'] = String(n);
    CacheService.getScriptCache().putAll(map, ttl);
  } catch (e) {}
}
function loadBase_() {
  const key = 'pm_base_' + dataVer_();
  const hit = cacheGetJSON_(key);
  if (hit) return hit;
  const projects = readAll_('projects');
  const crew = readAll_('crew');
  const inventory = readAll_('inventory');
  const clients = readAll_('clients');
  const byP = {};
  projects.forEach(p => { p.crew = []; p.equipment = []; delete p.mutationId; byP[p.id] = p; });
  readAll_('crewAssign').forEach(r => { if (byP[r.projectId]) byP[r.projectId].crew.push({ crewId: r.crewId, role: r.role }); });
  readAll_('eqAssign').forEach(r => { if (byP[r.projectId]) byP[r.projectId].equipment.push({ itemId: r.itemId, qty: r.qty || 1, crewId: r.crewId || '' }); });
  const base = { projects: projects, crew: crew, inventory: inventory, clients: clients };
  cachePutJSON_(key, base, DATA_CACHE_TTL);
  return base;
}

/* Egyszeri: Egri Ervin és László Csanád bérszámfejtett (nem állítanak ki számlát) – Ervin kérése, 2026-11-02 */
/** Egyszeri: a közelgő projektek naptárbejegyzéseinek leírása frissül (2026-11-03: az ügyfél neve kikerült). Háttérben, egy perccel a bejelentkezés után fut. */
function calNoClientOnce_() {
  const P = PropertiesService.getScriptProperties();
  if (P.getProperty('MIG_CALNOTES_2026_11_12')) return;   // 2026-11-12: a projekt jegyzetei kikerülnek a naptárbejegyzésekből   // 2026-11-03: a stáb telefonszáma kikerül (csak a projektvezetőé marad); a lemondott (STORNO) projektek eseményei is kikerülnek a Google Naptárból
  P.setProperty('MIG_CALNOTES_2026_11_12', now_());
  try { ScriptApp.newTrigger('calResyncUpcoming').timeBased().after(60 * 1000).create(); } catch (e) {}
}
function calResyncUpcoming() {
  const today = today_();
  readAll_('projects').filter(p => p.calEventId && (p.status === 'lemondva' || String(p.endDate || p.date || '') >= today)).forEach(p => { try { syncCalendar_(fullProject_(p)); } catch (e) {} });
  try { ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'calResyncUpcoming').forEach(t => { try { ScriptApp.deleteTrigger(t); } catch (e) {} }); } catch (e) {}   // időzítő-jogosultság nélkül is lefut
}
/** Egyszeri: a már véglegesített csapatú, még Tervezés szakaszban lévő projektek átkerülnek a Helyszíni munkára (a szabály 2026-11-02 óta él). */
/* Egyszeri (2026-11-05): a Helyszíni munkában ragadt videóvágás projektek Utómunkába kerülnek */
function migrateEditOnlyOnce_() {
  const P = PropertiesService.getScriptProperties(); if (P.getProperty('MIG_EDITONLY_2026_11')) return;
  withLock_(() => {
    const sh = sheetFor_('projects');
    readAll_('projects').forEach(p => {
      if (p.eventType !== 'Videóvágás' || p.status !== 'helyszin') return;
      p.prevStatus = 'tervezes'; p.status = 'utomunka'; p.updatedAt = now_(); p.updatedBy = 'App (videóvágás)';
      putRow_('projects', sh, p, findRow_(sh, p.id));
      logEvent_({ name: 'App', role: 'admin' }, 'Projekt módosítva', p.name, 'Állapot: Helyszíni munka → Utómunka (videóvágásnál nincs helyszíni munka)');
    });
    dbFlush_(); dataBump_();
  });
  P.setProperty('MIG_EDITONLY_2026_11', now_());
}
function migrateFinalizedOnce_() {
  const P = PropertiesService.getScriptProperties();
  if (P.getProperty('MIG_FINAL_2026_11')) return;
  withLock_(() => {
    const sh = sheetFor_('projects');
    readAll_('projects').forEach(p => {
      if (!String(p.crewFinal || '').trim() || !(p.status === 'tervezes' || p.status === 'egyeztetes' || !p.status)) return;
      p.prevStatus = p.status || 'tervezes'; p.status = 'helyszin'; p.updatedAt = now_(); p.updatedBy = 'App (csapat véglegesítve)';
      putRow_('projects', sh, p, findRow_(sh, p.id));
      logEvent_({ name: 'App', role: 'admin' }, 'Projekt módosítva', p.name, 'Állapot: Tervezés → Helyszíni munka (a csapat már véglegesítve volt)');
    });
    dbFlush_(); dataBump_();
  });
  P.setProperty('MIG_FINAL_2026_11', now_());
}
function migrateEmployeesOnce_() {
  const P = PropertiesService.getScriptProperties();
  if (P.getProperty('MIG_EMP_2026_11')) return;
  withLock_(() => {
    const sh = sheetFor_('crew');
    readAll_('crew').forEach(c => {
      if (!/^(egri ervin|lászló csanád|laszlo csanad)$/i.test(String(c.name || '').trim()) || isEmployee_(c)) return;
      c.type = CREW_EMP_; c.updatedAt = now_();
      putRow_('crew', sh, c, findRow_(sh, c.id));
    });
    dbFlush_(); dataBump_();
  });
  P.setProperty('MIG_EMP_2026_11', now_());
}
/** Egyszeri (2026-12-13): az „Alkalmi freelancer” jogviszony megszűnt (redundáns volt) – ezek a szakemberek „Állandó külsős”-ök lesznek. */
function migrateFreelancerOnce_() {
  const P = PropertiesService.getScriptProperties(); if (P.getProperty('MIG_FREEL_2026_12')) return;
  withLock_(() => { const sh = sheetFor_('crew'); let n = 0;
    readAll_('crew').forEach(c => { if (String(c.type || '') !== 'Alkalmi freelancer') return; c.type = 'Állandó külsős'; c.updatedAt = now_(); putRow_('crew', sh, c, findRow_(sh, c.id)); n++; });
    if (n) { dbFlush_(); dataBump_(); } });
  P.setProperty('MIG_FREEL_2026_12', now_());
}
/** Egyszeri: a „Tárgyalás” szakasz megszűnt – az ott lévő lehetőségek az „Ajánlat kiküldve” szakaszba kerülnek (az esélyük és minden adatuk marad). */
function noNegotiationOnce_() {
  const P = PropertiesService.getScriptProperties(); if (P.getProperty('NO_TARGYALAS_1')) return; let n = 0;
  withLock_(() => { const sh = sheetFor_('deals'); readAll_('deals').forEach(d => { if (d.stage !== 'targyalas') return; const r = findRow_(sh, d.id); if (!r) return; const x = readRow_('deals', sh, r); x.stage = 'ajanlat'; putRow_('deals', sh, x, r); n++; }); dbFlush_(); });
  P.setProperty('NO_TARGYALAS_1', now_() + ' · ' + n); if (n) dataBump_();
}
/** Egyszeri (2026-12-08): az „Ajánlat kiküldve” szakaszban legalább 30% az esély – a korábban ott maradt alacsonyabb esélyűek 30%-ra nőnek. */
function quoteChanceOnce_() {
  const P = PropertiesService.getScriptProperties(); if (P.getProperty('AJANLAT_ESELY_30')) return; let n = 0;
  withLock_(() => { const sh = sheetFor_('deals'); readAll_('deals').forEach(d => { if (d.stage !== 'ajanlat' || d.chance === '' || d.chance == null || Number(d.chance) >= DEAL_CHANCE_.ajanlat) return; const r = findRow_(sh, d.id); if (!r) return; const x = readRow_('deals', sh, r); x.chance = DEAL_CHANCE_.ajanlat; putRow_('deals', sh, x, r); n++; }); dbFlush_(); });
  P.setProperty('AJANLAT_ESELY_30', now_() + ' · ' + n); if (n) dataBump_();
}
/** Egyszeri (2026-12-08): elírt ügyfélcím javítása (Ervin kérése) – a Lurdy kapcsolattartójának címe „laszloklucsk@” helyett „laszloklucsik@”.
    Az ügyfelek, projektek és lehetőségek minden mezőjében (a mentett levélsablonokban is) cseréli. */
function mailTypoFixOnce_() {
  const P = PropertiesService.getScriptProperties(); if (P.getProperty('MAILFIX_LURDY_1')) return;
  const bad = /laszloklucsk@lurdykonferencia\.hu/gi, good = 'laszloklucsik@lurdykonferencia.hu'; let n = 0;
  withLock_(() => { ['clients', 'projects', 'deals'].forEach(t => { if (!TABLES[t]) return; const sh = sheetFor_(t);
    readAll_(t).forEach(r0 => { if (!bad.test(JSON.stringify(r0))) return; bad.lastIndex = 0; const row = findRow_(sh, r0.id); if (!row) return; const x = readRow_(t, sh, row); let ch = false;
      Object.keys(x).forEach(k => { if (typeof x[k] === 'string' && bad.test(x[k])) { bad.lastIndex = 0; x[k] = x[k].replace(bad, good); ch = true; } bad.lastIndex = 0; });
      if (ch) { putRow_(t, sh, x, row); n++; } }); });
    if (n) { dbFlush_(); dataBump_(); } });
  P.setProperty('MAILFIX_LURDY_1', now_() + ' · ' + n);
}
function bootstrap_(u, light) {   // light: nézetváltáskor a karbantartó lépések kimaradnak (gyorsabb) – a következő normál betöltés elvégzi
  if (u.role === 'sales') return viewAsPick_(salesBootstrap_(u), u);   // az értékesítő csak a saját lehetőségeit és az ügyfeleket kapja meg – projektet, díjat, stábot nem
  if (!light && u.role === 'admin') { try { ctTplFix71_(); } catch (e) { Logger.log('ctTplFix71: ' + e); } }   // egyszeri (2026-12-10)
  if (!light && u.role === 'admin') { try { cupFix1213_(); } catch (e) { Logger.log('cupFix1213: ' + e); } try { fwDraftFix1214_(); } catch (e) { Logger.log('fwDraftFix1214: ' + e); } try { pcAdoptOnce1215_(); } catch (e) { Logger.log('pcAdopt1215: ' + e); } try { dealViennaOnce_(); } catch (e) { Logger.log('dealVienna: ' + e); } }   // egyszeri (2026-12-13): Anna elveszett feltöltései
  if (!light && u.role === 'admin') { try { vidPruneAll_(); } catch (e) { Logger.log('vidPruneAll: ' + e); } }   // jóváhagyott projektek korábbi videóverziói (2026-12-07)
  if (!light) {
    // (a Jégvarázs egyszeri visszaállítása kikapcsolva – Ervin: „maradjon így, hadd dolgozzanak rajta”, 2026-11-25)
    try { migrateEmployeesOnce_(); } catch (e) {}
    try { migrateFreelancerOnce_(); } catch (e) {}
    try { if (u.role === 'admin') dealNotesCleanupOnce_(); } catch (e) {} try { if (u.role === 'admin') crewMergeOnce_(); } catch (e) {} try { if (u.role === 'admin') erVideosOnce_(); } catch (e) {} try { if (u.role === 'admin') mailTypoFixOnce_(); } catch (e) {} try { if (u.role === 'admin') quoteChanceOnce_(); } catch (e) {} try { if (u.role === 'admin') noNegotiationOnce_(); } catch (e) {} try { if (u.role === 'admin') quoteStoreMigrateOnce_(); } catch (e) {} try { if (u.role === 'admin') loanDupMergeOnce_(); } catch (e) {} try { if (u.role === 'admin') loanFixOnce_(); } catch (e) {} try { if (u.role === 'admin') loanFixOnce2_(); } catch (e) {} try { if (u.role === 'admin') szDocCrewRetryOnce_(); } catch (e) {} try { if (u.role === 'admin') szDocExpDupOnce_(); } catch (e) {} try { if (u.role === 'admin') calAdminGuestCleanOnce_(); } catch (e) {} try { if (u.role === 'admin') quoteValueOnce_(); } catch (e) {} try { if (u.role === 'admin') orgFeeFixOnce_(); } catch (e) {} try { if (u.role === 'admin') doneBackfillOnce_(); } catch (e) {} try { if (u.role === 'admin') crewRoleFixOnce_(); } catch (e) {} try { if (u.role === 'admin') finFixSep2026Once_(); } catch (e) {} try { if (u.role === 'admin') fixQueensRefOnce_(); } catch (e) {} try { if (u.role === 'admin') hsDealImportOnce_(); } catch (e) { try { PropertiesService.getScriptProperties().setProperty('HS_SYNC_ERR', now_() + ' · HubSpot-deal áthozatal: ' + String(e && e.message || e).slice(0, 200)); } catch (x) {} }
    try { migrateFinalizedOnce_(); } catch (e) {}
    try { migrateEditOnlyOnce_(); } catch (e) {}
    try { calNoClientOnce_(); } catch (e) {}
    try { if (u && (u.role === 'admin' || u.role === 'editor')) videosBackfill_(); } catch (e) { Logger.log('Videó-pótlás hiba: ' + e); }
    try { if (u && u.role === 'admin') { salesSyncEnsure_(); szDailyEnsure_(); dealNextEnsure_(); hsPullEnsure_(); gbpHourlyEnsure_(); roleRenameOnce_(); } } catch (e) {}   // a Sales App szinkron időzítése (egyszer)
  }
  /* 2026-11-04: nincs automatikus lépés – a Helyszíni munkából az Utómunkába is kézzel (áthúzással) lép a projekt */
  const base = loadBase_();
  const projects = base.projects, crew = base.crew, inventory = base.inventory;
  if (!light) try { invitesExpire_(projects); } catch (e) { Logger.log('Meghívó-lejárat: ' + e); }
  if (!light) try { preSweep_(projects); } catch (e) { Logger.log('Előfoglalás-lejárat: ' + e); }   /* a határidőig meg nem válaszolt meghívó elutasításnak számít */
  if (!light) try { if (u.role === 'crew' && u.crewId) invitesSync_(projects, String(u.crewId));   // a Google Naptárban adott „Igen / Nem” válaszok átvétele
    else if (u.role === 'admin' || u.role === 'editor') { const C = CacheService.getScriptCache(); if (!C.get('INV_SYNC')) { C.put('INV_SYNC', '1', 300); invitesSync_(projects); } } } catch (e) { Logger.log('Meghívás-szinkron: ' + e); }
  const out = {
    me: publicUser_(u), myNotify: (() => { try { return u.crewId ? crewNotifyOf_(readAll_('crew').find(x => x.id === u.crewId)) : null; } catch (e) { return null; } })(), projects: (() => { const dst = {}; try { readAll_('deals').forEach(d => { dst[d.id] = d.stage; }); } catch (e) {} return projects.map(p => { const v = projectView_(p, u); if (p.preDeal && dst[p.preDeal] && ['nyert', 'elveszett'].indexOf(dst[p.preDeal]) < 0) { if (u.role === 'crew') v.tent = true; else v.preStage = dst[p.preDeal]; } return v; });   /* a szakember csak azt látja, hogy előfoglalás */ })(), crew: crew, inventory: inventory, clients: u.role === 'crew' ? [] : (base.clients || []),
    officeRent: u.role === 'crew' ? [] : readAll_('officeRent'),
    timeoff: (() => { try { return timeoffList_(u); } catch (e) { return []; } })(),
    paySent: paySentList_(u),
    payStatus: u.role === 'admin' ? readAll_('payStatus') : u.role === 'crew' ? readAll_('payStatus').filter(x => u.crewId && x.crewId === u.crewId) : readAll_('payStatus').filter(x => u.crewId && x.crewId === u.crewId).map(x => ({ id: x.id, month: x.month, crewId: x.crewId, invoicedAt: x.invoicedAt ? '1' : '', paidAt: x.paidAt ? '1' : '', invoiceNo: x.invoiceNo ? '1' : '', invoiceNet: x.invoiceNo ? x.invoiceNet : '' })),   // a termelési vezető csak a bennhagyott egyenleghez szükséges adatot kapja
    payAdjust: readAll_('payAdjust').filter(x => u.role !== 'crew' || (u.crewId && x.crewId === u.crewId)),   // a szakember csak a saját korrekcióit látja
    links: { folder: 'https://drive.google.com/drive/folders/' + PROJECTS_FOLDER_ID, sheet: 'https://docs.google.com/spreadsheets/d/' + SPREADSHEET_ID + '/edit' },
    crewOrder: crewOrder_(),
    mailOn: mailOn_(), clientMailLive: clientMailLive_(), mailCats: u.role === 'admin' ? mailCats_() : undefined, mailCc: u.role === 'admin' ? mailCc_() : undefined,
    pcloud: (() => { try { return pcloudOn_(); } catch (e) { return false; } })(),   // közvetlen pCloud-feltöltés bekapcsolva (csak igen/nem)
    capabilities: { budgetApproval: true, financeAutosave: true, videoStages: true, crewOrder: true, penaltyDay: true, contentCounts: true, crewFinalize: true, finance: true },
    serverTime: now_()
  };
  if (u.role !== 'admin') {
    // a beszerzési értéket csak az ügyvezető látja (a termelési vezető megadhatja, de visszaolvasni nem tudja)
    out.inventory = inventory.map(i => Object.assign({}, i, { value: null, hasValue: i.value != null && i.value !== '' }));
  }
  const ownInviteCid = inviteOwnCrewId_(u, crew);
  if (ownInviteCid && !out.me.crewId) out.me.crewId = ownInviteCid;
  if (ownInviteCid) {
    const mineInvited = out.projects.filter(p => (p.lead === ownInviteCid || (p.crew || []).some(x => x.crewId === ownInviteCid)) && p.invites && p.invites[ownInviteCid] && (p.invites[ownInviteCid].st === 'invited' || ((u.role === 'admin' || u.role === 'editor') && !['atadva', 'lemondva'].includes(p.status) && (!p.date || (p.endDate || p.date) >= today_()))));
    out.myInvites = mineInvited.map(p => {
      let post = false; try { post = postOnly_(Object.assign({}, p, { editTasks: JSON.stringify(p.editTasks || {}) }), ownInviteCid); } catch (e) {}
      return { id: p.id, name: p.name, date: p.date, endDate: post ? '' : p.endDate, startTime: post ? '' : p.startTime, endTime: post ? '' : p.endTime, venue: post ? '' : p.venue, eventType: p.eventType, post: post,
        roles: [p.lead === ownInviteCid ? 'Projektvezető' : ''].concat(p.crew.filter(x => x.crewId === ownInviteCid).map(x => x.role)).filter(Boolean), at: p.invites[ownInviteCid].at, st: p.invites[ownInviteCid].st, pre: p.invites[ownInviteCid].pre ? 1 : 0, pd: p.invites[ownInviteCid].pd || '' };
    });
  }
  if (u.role === 'crew') {
    const cid = String(u.crewId || '');
    const mine = out.projects.filter(p => cid && (p.lead === cid || p.crew.some(c => c.crewId === cid)));
    const invSt = p => p.invites && p.invites[cid] ? p.invites[cid].st : '';
    const todayC = today_(), past = p => String(p.endDate || p.date || '') < todayC;
    out.projects = mine.filter(p => p.lead === cid || invSt(p) === 'yes' || invSt(p) === 'invited' || (!invSt(p) && (!p.invUse && past(p))));   // meghívás nélkül csak a régi (már lezajlott) beosztás látszik – jövőbeli projekt (és a díja) csak meghívás után   // meghívásos projekt: elfogadás után látja; függő meghívásnál megnyithatja (Igen / Nem válaszhoz), a stábból csak az elfogadottakat látja
    out.projects.forEach(p => { if (invSt(p) === 'invited' && p.lead !== cid) p.invPending = true; });   // a projektet csak elfogadott meghívás után látja (régi, meghívás nélküli beosztás: látja)
    out.mySales = mySalesComm_(cid);   // a saját értékesítői jutalékai (csak az összeg – ár, % nem)
    // a szakember csak a saját projektjein szereplő munkatársakat és eszközöket kapja meg (Stáb és Leltár fület nem lát)
    const onIds = {}, itemIds = {};
    out.projects.forEach(p => { if (p.lead) onIds[p.lead] = 1; p.crew.forEach(a => { onIds[a.crewId] = 1; }); p.equipment.forEach(e => { itemIds[e.itemId] = 1; }); });
    out.crew = crew.filter(c => onIds[c.id]).map(c => ({ id: c.id, name: c.name, nick: c.nick || '', phone: c.phone, roles: c.roles }));
    out.inventory = inventory.filter(i => itemIds[i.id]).map(i => ({ id: i.id, name: i.name, category: i.category, serial: i.serial, location: i.location, qty: i.qty, condition: i.condition }));
    delete out.links.sheet;
  }
  try { out.leads = {}; loadUsers_().forEach(x => { if (x && (x.role === 'admin' || x.role === 'editor') && x.name) out.leads[String(x.name).trim()] = x.role; }); } catch (e) { }   // a hozzászólásoknál: ki ügyvezető / termelési vezető (ikon a név előtt)
  if (u.role === 'admin' || u.role === 'editor') { const live = {}; crew.forEach(c => { live[c.id] = 1; }); const ar = crewArchive_(); out.crewNames = {}; Object.keys(ar).forEach(k => { if (!live[k]) out.crewNames[k] = ar[k]; }); }
  if (u.role === 'admin') { try { dealOrphansClean_(); } catch (e) {} out.deals = dealsFor_(u); out.salesPeople = salesPeople_(u); try { out.crewDocs = crewDocsList_(); const P2 = PropertiesService.getScriptProperties(), cr = P2.getProperty('CREWDOCS_AUTO2_RES'); if (cr) { out.crewDocsAuto = JSON.parse(cr); P2.deleteProperty('CREWDOCS_AUTO2_RES'); } } catch (e) { out.crewDocs = []; } }   // az Értékesítés fül (a termelési vezető és a szakember nem kapja meg)
  if (u.role === 'admin') { try { migNickNandi_(); } catch (e) { Logger.log('migNick: ' + e); } }
  if (u.role === 'admin') { try { migNoteHead_(); } catch (e) { Logger.log('migNoteHead: ' + e); } }
  if (u.role === 'admin') { try { migRecSumPurge_(); } catch (e) { Logger.log('migRecSumPurge: ' + e); } }
  if (u.role === 'admin') { try { migVidNames_(); } catch (e) { Logger.log('migVidNames: ' + e); } }
  if (u.role === 'admin') { try { const r = migSelfAccept_(); if (r && r.fresh) MIG_NOTE_ = r.msg; } catch (e) { Logger.log('migSelfAccept: ' + e); } }
  if (MIG_NOTE_ && u.role === 'admin') out.migNote = MIG_NOTE_;
  return viewAsPick_(out, u);
}
/** Saját stábrekord azonosítása: fiók-kapcsolat, e-mail, majd egyedi teljes névegyezés. */
function inviteOwnCrewId_(u, crew) {
  if (!u) return '';
  const people = crew || readAll_('crew'), assigned = String(u.crewId || '');
  if (assigned && people.some(c => c.id === assigned)) return assigned;
  if (u.role !== 'admin' && u.role !== 'editor') return assigned;
  const email = String(u.email || '').trim().toLowerCase();
  if (email) {
    const byEmail = people.filter(c => String(c.email || '').trim().toLowerCase() === email);
    if (byEmail.length === 1) return String(byEmail[0].id || '');
  }
  const normalize = v => String(v || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ');
  const name = normalize(u.name);
  const byName = name ? people.filter(c => normalize(c.name) === name) : [];
  return byName.length === 1 ? String(byName[0].id || '') : '';
}
/** Ügyvezetői előnézetben a nézetválasztóhoz kell a teljes szakemberlista (csak név és szerep), hogy másik szakemberre válthasson. */
function viewAsPick_(out, u) {
  if (u.realRole === 'admin' || u.realRole === 'editor' || u.role === 'editor') out.viewAsCrew = readAll_('crew').map(c => ({ id: c.id, name: c.name, roles: c.roles }));
  if (u.realRole === 'admin' || u.role === 'admin') out.viewAsSales = loadUsers_().filter(x => x.role === 'sales' && !x.disabled).map(x => ({ id: x.id, name: x.name }));
  return out;
}

/* ===================== ÉRTÉKESÍTÉS =====================
   Lehetőségek (deals) a szerződésig: Új érdeklődő → Ajánlat kiküldve → Tárgyalás → Szerződve / Elveszett.
   Az ügyvezető mindet látja, az értékesítő csak a sajátjait. Szerződéskor az app projektet hoz létre (Tervezés),
   az értékesítő ezután csak azt látja, hogy szerződve lett – a projekt részleteit, díjait nem. */
const DEAL_STAGES = ['uj', 'ajanlat', 'targyalas', 'nyert', 'elveszett'];
const DEAL_CHANCE_ = { uj: 10, ajanlat: 30, targyalas: 60 };   // a szakasz legkisebb esélye (%) – a felületen DEAL_CHANCE ugyanez
/** Szakaszba lépéskor az esély legalább a szakasz alapértéke (pl. „Ajánlat kiküldve” → 30%); a magasabb kézi értéket nem csökkentjük. */
const dealChanceIn_ = (from, to, ch) => from === to || DEAL_CHANCE_[to] == null || ch === '' || ch == null ? ch : Math.max(Number(ch) || 0, DEAL_CHANCE_[to]);
const DEAL_SOURCES = ['Ajánlás', 'Visszatérő ügyfél', 'Weboldal', 'E-mail / telefon', 'Közösségi média', 'Rendezvényen', 'Hideg megkeresés', 'Egyéb'];
/** A szerződött lehetőség a projektjével együtt törlődik (ha a projektet kitörölték, a lehetőség is eltűnik). */
function dealOrphansClean_() {
  const ids = {}; readAll_('projects').forEach(p => { ids[p.id] = 1; });
  const sh = sheetFor_('deals'), gone = readAll_('deals').filter(d => d.projectId && !ids[d.projectId]);
  if (!gone.length) return;
  gone.forEach(d => { const r = findRow_(sh, d.id); if (r) sh.deleteRow(r); });
  dbFlush_();
}
/* ===== Többnapos rendezvény: a lehetőség utolsó napja külön lapon (dealDays) ===== */
const DEAL_DAYS_MAX = 14, DEAL_SPAN_MAX = 62;
/* Többnapos rendezvény: a kiválasztott munkanapok (nem kell egymás utániaknak lenniük – pl. 25., 27., 29.) */
const isoD_ = x => /^\d{4}-\d{2}-\d{2}$/.test(String(x || '').slice(0, 10)) ? String(x).slice(0, 10) : '';
const dayAdd_ = (iso, n) => Utilities.formatDate(new Date(new Date(iso + 'T12:00:00Z').getTime() + n * 864e5), 'UTC', 'yyyy-MM-dd');
/** a napok listája (az első nap = a rendezvény dátuma); egynaposnál üres lista. Szigorú: hibát dob a túl sok / túl szétszórt napra */
function dealDaysNorm_(start, list, strict) {
  start = isoD_(start); if (!start) return [];
  let L = (Array.isArray(list) ? list : String(list || '').split(',')).map(isoD_).filter(Boolean);
  L = L.concat([start]).filter((x, k, a) => a.indexOf(x) === k).sort().filter(x => x >= start);
  if (L.length > DEAL_DAYS_MAX) { if (strict) throw new Error('Legfeljebb ' + DEAL_DAYS_MAX + ' nap jelölhető ki (most ' + L.length + ').'); L = L.slice(0, DEAL_DAYS_MAX); }
  const far = L.filter(x => x > dayAdd_(start, DEAL_SPAN_MAX)); if (far.length) { if (strict) throw new Error('A kijelölt napok legfeljebb ' + DEAL_SPAN_MAX + ' napon belül lehetnek.'); L = L.filter(x => far.indexOf(x) < 0); }
  return L.length > 1 ? L : [];
}
/** régi forma (első–utolsó nap) → napok listája */
function dealRange_(start, end) { start = isoD_(start); end = isoD_(end); const L = []; if (!start || !end || end <= start) return L; for (let t = start; t <= end && L.length <= DEAL_SPAN_MAX; t = dayAdd_(t, 1)) L.push(t); return L; }
function dealDaysMap_() { const o = {}; try { readAll_('dealDays').forEach(x => { if (!x.id) return; o[String(x.id)] = { L: String(x.days || '').split(',').map(isoD_).filter(Boolean), end: isoD_(x.eventEnd) }; }); } catch (e) { } return o; }
/** a mentett napok listája (a korábbi, csak utolsó napos sorokból az első–utolsó tartomány) */
function dealDaysOf_(m, id, start) { const x = m[String(id)]; if (!x) return []; return x.L.length ? x.L : dealRange_(start, x.end); }
/** a kérésből: eventDays (lista) > eventEnd (régi, összefüggő tartomány) > a korábbi mentés */
function dealDaysFromReq_(a, start, old) {
  if (a.eventDays !== undefined) return dealDaysNorm_(start, a.eventDays, true);
  if (a.eventEnd !== undefined) { const r = dealRange_(start, a.eventEnd); if (r.length > DEAL_DAYS_MAX) throw new Error('A rendezvény legfeljebb ' + DEAL_DAYS_MAX + ' napos lehet (most ' + r.length + ' nap).'); return dealDaysNorm_(start, r, true); }
  return dealDaysNorm_(start, old || [], false);
}
/** zárolás alatt hívandó: a lehetőség napjainak mentése / törlése */
function dealDaysPut_(u, id, L) {
  const sh = sheetFor_('dealDays'), row = findRow_(sh, id);
  if (!L || L.length < 2) { if (row) sh.deleteRow(row); return; }
  const csv = L.join(','), old = row ? readRow_('dealDays', sh, row) : null; if (old && String(old.days || '') === csv) return;
  putRow_('dealDays', sh, { id: id, eventEnd: L[L.length - 1], updatedAt: now_(), updatedBy: u.name, days: csv }, row || null);
}
function dealsFor_(u) {
  const pids = {}, projectById = {}; readAll_('projects').forEach(p => { pids[p.id] = 1; projectById[p.id] = p; });
  // Szerződött lehetőségnél a projekten mentett aktuális nettó érték az irányadó; a korábbi, üres értékű ügyleteket is helyesen mutatja.
  const finalDealValue = d => {
    const p = d.stage === 'nyert' && d.projectId ? projectById[d.projectId] : null;
    if (!p) return d.value === '' || d.value == null ? null : Number(d.value);
    const ex = parseExtras_(p.extras).filter(x => x && x.kind !== 'org' && x.kind !== 'tov' && x.kind !== 'sajat');
    const total = Math.max(0, Math.round((Number(p.quotePrice) || 0) + ex.reduce((sum, x) => sum + (x.kind === 'le' ? -1 : 1) * (Number(x.amount) || 0), 0)));
    return total > 0 ? total : (d.value === '' || d.value == null ? null : Number(d.value));
  };
  const all = readAll_('deals').filter(d => !d.projectId || pids[d.projectId]);
  const uc = {}; if (u.role === 'admin') loadUsers_().forEach(x => { uc[x.id] = { crewId: x.crewId || '', sales: x.role === 'sales' }; });
  const adv = {}; try { readAll_('finInvoice').forEach(x => { const g = Number(x.invGross) || 0; if (!g || (Number(x.invPaid) || 0) < g - 1) return;   // kifizetett bizonylat (díjbekérő / foglaló / számla) → a lehetőség a „Díjbekérő kifizetve” oszlopba kerül
    [x.projectId].concat(String(x.projectIds || '').split(',')).map(v => String(v).trim()).filter(Boolean).forEach(pid => { const d = String(x.paidAt || x.date || '').slice(0, 10) || 'x'; if (!adv[pid] || d < adv[pid]) adv[pid] = d; }); }); } catch (e) { }
  const dct = dealCtMap_(), bst = {}; try { readAll_('finBilling').forEach(b => { if (b.contractStatus) bst[b.projectId] = b.contractStatus; }); } catch (e) { }
  const ck = v => String(v || '').trim().toLowerCase(), tigC = {};   // visszatérő, TIG-gel (teljesítésigazolással) számlázott ügyfél vagy keretszerződés: nem kap díjbekérőt
  try { readAll_('finTig').forEach(x => { if (ck(x.client)) tigC[ck(x.client)] = 'tig'; }); readAll_('finFramework').forEach(x => { if (ck(x.client) && String(x.mode || '') !== 'nemkell') tigC[ck(x.client)] = 'keret'; }); } catch (e) { }
  const dDays = dealDaysMap_();
  const qd = {}, qs = {}; try { const pr = PropertiesService.getScriptProperties().getProperties(); Object.keys(pr).forEach(k => { if (k.indexOf('QS_') === 0) { try { qs[k.slice(3)] = JSON.parse(pr[k]).at || '1'; } catch (e) { qs[k.slice(3)] = '1'; } } if (k.indexOf('QD_') === 0) { try { qd[k.slice(3)] = JSON.parse(pr[k]).at || '1'; } catch (e) { qd[k.slice(3)] = '1'; } } }); } catch (e) { }   // mentett, ki nem küldött árajánlat
  return (u.role === 'admin' ? all : all.filter(d => d.ownerId === u.id)).map(d => Object.assign({}, d, { ...(() => { const L = d.eventDate ? dealDaysNorm_(d.eventDate, dealDaysOf_(dDays, d.id, d.eventDate), false) : []; return { eventDays: L, eventEnd: L.length ? L[L.length - 1] : '' }; })(), qDraft: qd[d.id] || '', qSent: qs[d.id] || '', ctStatus: d.projectId && bst[d.projectId] ? bst[d.projectId] : (dct[d.id] ? dct[d.id].s : ''), ctAt: dct[d.id] ? dct[d.id].at : '', advPaidAt: d.stage === 'nyert' && d.projectId && adv[d.projectId] ? adv[d.projectId] : '', noAdv: d.stage === 'nyert' && tigC[ck(d.client)] ? tigC[ck(d.client)] : '', ownerCrewId: String(d.ownerId || '').indexOf('crew:') === 0 ? String(d.ownerId).slice(5) : (uc[d.ownerId] && !uc[d.ownerId].sales ? uc[d.ownerId].crewId : ''), value: finalDealValue(d), chance: d.chance === '' || d.chance == null ? null : Number(d.chance), commPct: d.commPct === '' || d.commPct == null ? null : Number(d.commPct), commAmt: Number(d.commAmt) || 0 }));
}
function salesBootstrap_(u) {
  const base = loadBase_();
  // Kifizetések: a saját díjai (ugyanúgy, mint egy szakembernek) – csak azok a projektek, amelyeken díja van, a szakemberi nézet szűrésével
  const cu = Object.assign({}, u, { role: 'crew' }), cid = String(u.crewId || '');
  const projects = cid ? base.projects.filter(p => parseFees_(p.fees).some(f => f.crewId === cid && Number(f.amount) > 0)).map(p => projectView_(p, cu)) : [];
  const own = k => cid ? readAll_(k).filter(x => x.crewId === cid) : [];
  return { me: publicUser_(u), myNotify: (() => { try { return salesNotifyOf_(loadUsers_().find(x => x.id === u.id)); } catch (e) { return null; } })(), projects: projects, crew: [], inventory: [], payStatus: own('payStatus'), payAdjust: own('payAdjust'), paySent: paySentList_(u), clients: (base.clients || []).map(c => ({ id: c.id, name: c.name, contactName: c.contactName, contactEmail: c.contactEmail, contactPhone: c.contactPhone, tax: c.tax, address: c.address })),
    deals: dealsFor_(u), salesPeople: salesPeople_(u), officeRent: [], timeoff: (() => { try { return timeoffList_(u); } catch (e) { return []; } })(), links: {}, crewOrder: [], mailOn: mailOn_(),
    capabilities: { deals: true }, serverTime: now_() };
}
function dealCan_(u, d) { if (u.role === 'admin') return; if (u.role !== 'sales' || (d && d.ownerId !== u.id)) throw new Error('FORBIDDEN: ehhez nincs jogosultságod.'); }
function saveDeal_(u, a) {
  a = a || {}; if (a.stage === 'targyalas') a.stage = 'ajanlat';   // a „Tárgyalás” szakasz megszűnt (2026-11-17): az „Ajánlat kiküldve” része
  const id = str_(a.id, 64) || Utilities.getUuid();
  let saved = null;
  const res = withLock_(() => {
    const sh = sheetFor_('deals'), row = findRow_(sh, id), old = row ? readRow_('deals', sh, row) : null;
    dealCan_(u, old);
    if (old && old.stage === 'nyert' && a.stage && a.stage !== 'nyert') throw new Error('Szerződött lehetőséget nem lehet visszaállítani – a projekt már elkészült.');
    const stage = DEAL_STAGES.indexOf(a.stage) >= 0 && a.stage !== 'nyert' ? a.stage : (old ? old.stage : 'uj');
    const users = loadUsers_(), owner = u.role === 'admin' && a.ownerId ? users.find(x => x.id === String(a.ownerId) && (x.role === 'sales' || x.role === 'admin')) : null;
    const num = (v, max) => { if (v === '' || v == null) return ''; const n = Math.round(Number(String(v).replace(/[^\d.-]/g, ''))); return isFinite(n) ? Math.max(0, Math.min(max, n)) : ''; };
    const d = {
      id: id, title: str_(a.title, 160), client: str_(a.client, 160), contactName: str_(a.contactName, 120), contactEmail: str_(a.contactEmail, 160), contactEmail2: str_(a.contactEmail2, 160).trim(), contactPhone: str_(a.contactPhone, 40),
      eventType: EVENT_TYPES.indexOf(a.eventType) >= 0 || a.eventType === 'Általános ajánlat' ? a.eventType : '', venue: a.eventType === 'Általános ajánlat' ? '' : str_(a.venue, 200), eventDate: a.eventType === 'Általános ajánlat' ? '' : iso_(a.eventDate),   /* általános ajánlat (árlista): nincs konkrét rendezvény */ value: num(a.value, VALUE_MAX), stage: stage,
      chance: num(a.chance, 100), source: str_(a.source, 80).trim(), nextStep: str_(a.nextStep, 200), nextDate: iso_(a.nextDate),
      ownerId: owner ? owner.id : old ? old.ownerId : u.id, ownerName: owner ? owner.name : old ? old.ownerName : u.name, note: str_(a.note, 20000), services: (Array.isArray(a.services) ? a.services : String(a.services || '').split(',')).map(x => str_(x, 60).trim()).filter(Boolean).slice(0, 20).join(', '),
      lostReason: stage === 'elveszett' ? str_(a.lostReason, 300) : '', projectId: old ? old.projectId : '', wonAt: old ? old.wonAt : '', commManual: old ? old.commManual : '', commAuto: old ? old.commAuto : '', commPct: old ? old.commPct : '', commAmt: old ? old.commAmt : '',
      closedAt: stage === 'elveszett' ? (old && old.stage === 'elveszett' ? old.closedAt : today_()) : (old && old.stage === 'nyert' ? old.closedAt : ''),
      createdAt: old ? old.createdAt : now_(), createdBy: old ? old.createdBy : u.name, updatedAt: now_(), updatedBy: u.name };
    if (old && old.stage === 'nyert') d.stage = 'nyert';
    d.chance = dealChanceIn_(old ? old.stage : '', d.stage, d.chance);   // pl. „Ajánlat kiküldve” szakaszba lépve legalább 30%
    if (d.title.length < 2) throw new Error('Add meg a lehetőség nevét.');
    if (['uj', 'ajanlat', 'targyalas'].indexOf(d.stage) >= 0 && (!d.nextStep || !d.nextDate)) throw new Error(!d.nextStep ? 'Add meg a következő lépést.' : 'Add meg a következő lépés dátumát.');   // nyitott lehetőségnél a következő lépés és a dátuma kötelező
    if (d.contactEmail2 && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.contactEmail2)) throw new Error('A másodlagos e-mail-cím érvénytelen.');
    if (d.stage === 'elveszett' && d.lostReason.length < 3) throw new Error('Írd be röviden, miért veszett el.');
    const oldDays = old ? dealDaysOf_(dealDaysMap_(), id, old.eventDate) : [];   /* részleges mentés (pl. szakaszváltás) a napok nélkül: a korábbi napok megmaradnak */
    const days = d.eventDate ? dealDaysFromReq_(a, d.eventDate, oldDays) : [], oldEnd = oldDays.join(','), end = days.join(',');
    putRow_('deals', sh, d, row || null); dealDaysPut_(u, id, days); dbFlush_();
    logEvent_(u, old ? (old.stage !== d.stage ? 'Értékesítés: ' + dealStageLbl_(d.stage) : 'Értékesítés módosítva') : 'Értékesítés: új lehetőség', d.title, d.client);
    const K = ['title', 'value', 'stage', 'eventDate', 'contactEmail', 'contactName', 'contactPhone', 'client', 'ownerId', 'note', 'source'];
    if (old && oldEnd !== end) logEvent_(u, 'Értékesítés: rendezvény napjai', d.title, days.length ? days.length + ' nap: ' + days.join(', ') : 'egynapos');
    if (!old || K.some(k => String(old[k] || '') !== String(d[k] || ''))) saved = Object.assign({}, d, { _oldNote: old ? old.note : '' });   // csak érdemi változásnál megy a HubSpotba
    return { deals: dealsFor_(u) };
  });
  if (saved) hsDealQueue_(saved);   /* a HubSpot-frissítés a háttérben fut (pár másodperc) – a mentés azonnal visszajelez */
  try { if (saved && saved.stage === 'elveszett') { const pp = readAll_('projects').find(x => x.preDeal === saved.id && ['lemondva', 'atadva'].indexOf(x.status) < 0); if (pp) preDealNotify_(pp.id, false); } } catch (e) {}   /* elmaradt előfoglalás: a meghívott szakemberek értesítése */
  return res;
}
/** A projekt értékesítője: szerződött („nyert”) lehetőség a projekthez az értékesítővel (jutalék, az értékesítő saját lehetőségei).
    Ha már van a projekthez lehetőség, csak az értékesítőt írja át; owner = null → a csak így létrehozott lehetőséget törli. */
/** Értékesítő a projekthez: értékesítő felhasználó, vagy (ha nincs fiókja) az „Értékesítő” szerepű munkatárs („crew:<id>”). */
function salesOwnerOf_(oid) {
  oid = String(oid || ''); if (!oid) return null;
  const users = loadUsers_().filter(x => x.disabled !== true);
  if (oid.indexOf('crew:') === 0) {
    const cid = oid.slice(5), c = readAll_('crew').find(x => x.id === cid); if (!c) return null;
    return users.find(x => x.role === 'sales' && x.crewId === cid) || { id: 'crew:' + cid, name: sval_(c.name), role: 'crew', crewId: cid };
  }
  return users.find(x => x.id === oid) || null;
}
function projSalesSet_(by, pid, owner, srcLabel) {
  const dsh = sheetFor_('deals'), ex = readAll_('deals').find(d => d.projectId === pid) || null;
  if (!owner) {
    if (!ex) return null;
    if (ex.source !== 'Projekttervező' && ex.source !== 'Sales App') throw new Error('Ez a lehetőség az Értékesítés fülön jött létre – ott módosítsd.');
    withLock_(() => { const r = findRow_(dsh, ex.id); if (r) dsh.deleteRow(r); }); dbFlush_();
    logEvent_(by, 'Értékesítés: értékesítő levéve', ex.title, ex.ownerName || ''); return null;
  }
  if (ex && ex.ownerId === owner.id) return ex;
  const p = readAll_('projects').find(x => x.id === pid); if (!p) throw new Error('A projekt nem található.');
  const value = Math.round(Number(p.projectValue) || 0);
  const d = ex ? Object.assign({}, ex) : { id: Utilities.getUuid(), title: sval_(p.name), client: sval_(p.client), contactName: sval_(p.contactName), contactEmail: sval_(p.contactEmail), contactPhone: sval_(p.contactPhone),
    eventType: sval_(p.eventType), venue: sval_(p.venue), eventDate: sval_(p.date), value: value, stage: 'nyert', chance: 100, source: srcLabel || 'Projekttervező', nextStep: '', nextDate: '', note: '', lostReason: '',
    projectId: pid, wonAt: today_(), closedAt: today_(), createdAt: now_(), createdBy: by.name, services: '' };
  d.ownerId = owner.id; d.ownerName = owner.name;
  if (owner.role === 'sales') { const c = salesCompOf_(owner), v = Number(d.value) || value, pct = v >= c.commLimit ? c.commHigh : c.commLow; d.commPct = pct; d.commAmt = Math.round(v * pct / 100); } else { d.commPct = ''; d.commAmt = ''; }
  d.updatedAt = now_(); d.updatedBy = by.name;
  withLock_(() => { const row = ex ? findRow_(dsh, ex.id) : null; putRow_('deals', dsh, d, row || null); }); dbFlush_();
  logEvent_(by, 'Értékesítés: értékesítő a projekten', d.title, owner.name);
  return d;
}
function dealStageLbl_(s) { return { uj: 'Új érdeklődő', ajanlat: 'Ajánlat kiküldve', targyalas: 'Tárgyalás', nyert: 'Szerződve', elveszett: 'Elveszett' }[s] || s; }
function deleteDeal_(u, a) {
  const id = str_(a && a.id, 64);
  return withLock_(() => {
    const sh = sheetFor_('deals'), row = findRow_(sh, id); if (!row) return { deals: dealsFor_(u) };
    const d = readRow_('deals', sh, row); dealCan_(u, d);
    if (d.stage === 'nyert') throw new Error('Szerződött lehetőséget nem lehet törölni.');
    sh.deleteRow(row); dataBump_(); dealDaysPut_(u, id, []); dbFlush_(); logEvent_(u, 'Értékesítés: törölve', d.title, d.client);
    return { deals: dealsFor_(u) };
  });
}
/** Szerződés: projekt jön létre a lehetőség adataiból (Tervezés szakasz), a projekt értéke a megállapodott összeg. */
/** Egyszeri takarítás: a korábban szerződött lehetőségek jegyzetei („Értékesítés (név): …”) kikerülnek a projektek jegyzeteiből – érzékeny értékesítési infó, a stáb is látja. */
function dealNotesCleanupOnce_() {
  const P = PropertiesService.getScriptProperties(); if (P.getProperty('DEAL_NOTES_CLEAN_1') === '1') return;
  withLock_(() => {
    const deals = readAll_('deals').filter(d => d.projectId && String(d.note || '').trim());
    if (deals.length) { const psh = sheetFor_('projects');
      deals.forEach(d => { const row = findRow_(psh, d.projectId); if (!row) return; const p = readRow_('projects', psh, row), blk = 'Értékesítés (' + d.ownerName + '): ' + d.note, n = String(p.notes || '');
        if (n.indexOf(blk) < 0) return; p.notes = n.replace(blk, '').replace(/\n{3,}/g, '\n\n').trim(); p.updatedAt = now_(); p.mutationId = Utilities.getUuid(); putRow_('projects', psh, p, row); });
      dbFlush_(); }
    P.setProperty('DEAL_NOTES_CLEAN_1', '1');
  });
}
function winDeal_(u, a) {
  a = a || {};
  const id = str_(a.id, 64), sh = sheetFor_('deals'), row = findRow_(sh, id);
  if (!row) throw new Error('A lehetőség nem található.');
  const d = readRow_('deals', sh, row); dealCan_(u, d);
  if (d.stage === 'nyert' && d.projectId) return { deals: dealsFor_(u), projectId: d.projectId };
  const value = Math.round(Number(String(a.value == null ? d.value : a.value).replace(/[^\d]/g, '')) || 0), date = iso_(a.eventDate) || iso_(d.eventDate);
  if (!value) throw new Error('Add meg a megállapodott (szerződött) nettó összeget.');
  const linkId = str_(a.projectId, 64);
  if (linkId) {   // meglévő projekthez kapcsolás (a projektet már létrehozták a projekttervezőben)
    if (u.role !== 'admin') throw new Error('FORBIDDEN: Meglévő projekthez csak az ügyvezető kapcsolhat.');
    if (readAll_('deals').some(x => x.id !== id && x.projectId === linkId)) throw new Error('Ehhez a projekthez már tartozik egy szerződött lehetőség.');
    withLock_(() => { const psh = sheetFor_('projects'), pr = findRow_(psh, linkId); if (!pr) throw new Error('A projekt nem található.');
      const p = readRow_('projects', psh, pr); if (p.quotePrice === '' || p.quotePrice == null) { p.quotePrice = value; putRow_('projects', psh, p, pr); } });
  }
  const linkP = linkId ? readAll_('projects').find(x => x.id === linkId) : null;
  const pdate = date || (linkP && iso_(linkP.date));
  if (!pdate) throw new Error('Add meg a rendezvény dátumát – ezzel kerül a naptárba.');
  const pid = linkId || Utilities.getUuid();
  /* többnapos rendezvény: a projekt további napjai az első naptól az utolsóig (az időpontok a projektben pontosíthatók) */
  let dl = []; try { dl = date ? dealDaysFromReq_(a, date, dealDaysOf_(dealDaysMap_(), id, d.eventDate || date)) : []; } catch (e) { dl = []; }
  const moreDays = dl.slice(1).map(x => ({ d: x, s: '', e: '' }));   /* csak a kijelölt napok (nem feltétlenül egymás utániak) */
  if (!linkId) saveProject_({ id: u.id, name: u.name, email: u.email, role: 'admin' }, { id: pid, mutationId: Utilities.getUuid(), name: str_(a.title, 160) || d.title, client: d.client, venue: d.venue, eventType: d.eventType,
    date: date, contactName: d.contactName, contactEmail: d.contactEmail, contactPhone: d.contactPhone, notes: '',   // a lehetőség jegyzetei (érzékeny értékesítési infó) NEM kerülnek a projektbe – a stáb is látja a projekt jegyzeteit
    status: 'tervezes', crew: [], equipment: [], baseUpdatedAt: '', projectValue: value, deferCal: true, days: moreDays });
  withLock_(() => { const r2 = findRow_(sh, id), q = readRow_('deals', sh, r2);
    const ow = loadUsers_().find(x => x.id === q.ownerId);
    if (ow && ow.role === 'sales') { const c = salesCompOf_(ow), pct = value >= c.commLimit ? c.commHigh : c.commLow; q.commPct = pct; q.commAmt = Math.round(value * pct / 100); } else { q.commPct = ''; q.commAmt = ''; }   // jutalék a szerződéskori beállítás szerint
    q.stage = 'nyert'; q.projectId = pid; q.value = value; q.eventDate = date || pdate; q.wonAt = today_(); q.closedAt = today_(); q.chance = 100; q.updatedAt = now_(); q.updatedBy = u.name; if (!q.eventDate) q.eventDate = pdate;
    putRow_('deals', sh, q, r2); if (a.eventDays !== undefined || a.eventEnd !== undefined) dealDaysPut_(u, id, dl); dbFlush_(); });
  logEvent_(u, 'Értékesítés: szerződve', d.title, d.client + (linkId ? ' · meglévő projekthez kapcsolva' : ' · projekt létrehozva'));
  if (!linkId) try { const p = readAll_('projects').find(x => x.id === pid); if (p) syncCalendar_(fullProject_(p)); } catch (e) {}
  let live = null; if (linkP && linkP.preDeal === id) {   /* véglegessé vált előfoglalás: előbb a már rendes meghívót kapottak értesítése, aztán a többiek meghívója */
    try { preDealNotify_(pid, true); } catch (e) {}
    try { live = preDealGoLive_(u, pid); } catch (e) { Logger.log('preDealGoLive_: ' + e); } }
  return { deals: dealsFor_(u), projectId: pid, live: live };
}

/* ===================== PÉNZÜGYEK (szerepkör szerint szűrve) =====================
   Projekt értéke (nettó, ÁFA nélkül): csak az ügyvezető látja és állítja (a táblában az „Ajánlati ár (nettó Ft)” oszlop).
   Termelői díjak (alvállalkozói díjak, eszközbérlés, egyéb): az ügyvezető és a termelési vezető látja és szerkeszti.
   A szakemberek egyiket sem kapják meg semmilyen válaszban. */
const FEE_MAX = 99999999, VALUE_MAX = 9999999999;
/** Van-e átadandó anyag (a felület needsDelivery függvényének megfelelője). */
function needsDelivery_(p) {
  if (p.dueAt) return true;
  if (['aftermovie', 'interju', 'int_sarok', 'int_resztvevo', 'short60', 'short30', 'short15', 'er_clips', 'er_subs', 'er_summary', 'foto_db'].some(k => Number(p[k]) > 0)) return true;
  return ['x_foto', 'x_dron', 'x_timelapse', 'x_pov', 'x_nyersVetel', 'er_post'].some(k => p[k] === true);
}
function parseFees_(raw) {
  let arr = raw;
  if (typeof raw === 'string') { try { arr = raw ? JSON.parse(raw) : []; } catch (e) { arr = []; } }
  if (!Array.isArray(arr)) return [];
  return arr.slice(0, 40).map(x => ({
    name: str_(x && x.name, 80), crewId: str_(x && x.crewId, 64), task: str_(x && x.task, 120), gear: str_(x && x.gear, 200),
    roles: Array.isArray(x && x.roles) ? x.roles.map(r => roleNorm_(str_(r, 40))).filter(r => CREW_ROLES.indexOf(r) >= 0 || r === 'Nem helyszíni').slice(0, 8) : [],
    kind: x && (x.kind === 'other' || x.kind === 'fixed') ? x.kind : '', key: str_(x && x.key, 20), refCrewId: str_(x && x.refCrewId, 64), autoTask: !!(x && x.autoTask),
    amount: int_(x && x.amount, 0, FEE_MAX, 0), post: int_(x && x.post, 0, FEE_MAX, 0), rent: int_(x && x.rent, 0, FEE_MAX, 0),
    dayAmounts: x && x.dayAmounts && typeof x.dayAmounts === 'object' ? Object.keys(x.dayAmounts).filter(k => /^\d{4}-\d{2}-\d{2}$/.test(k)).slice(0, 31).reduce((o, k) => { o[k] = int_(x.dayAmounts[k], 0, FEE_MAX, 0); return o; }, {}) : undefined
  })).filter(x => x.crewId || x.name || x.task || x.gear || x.amount || x.rent);
}
function parseLinks_(raw) {   // további átadási linkek (a fő link mellett legfeljebb 4)
  let arr = raw; if (typeof raw === 'string') { try { arr = raw ? JSON.parse(raw) : []; } catch (e) { arr = []; } }
  return Array.isArray(arr) ? arr.map(x => str_(x, 500).trim()).filter(x => /^https:\/\/\S+$/i.test(x)).slice(0, 4) : [];
}
function parseCrewDays_(raw) {   // több napos projekt: ki melyik napokon dolgozik ({ crewId: [nap, …] })
  let o = raw; if (typeof raw === 'string') { try { o = raw ? JSON.parse(raw) : {}; } catch (e) { o = {}; } }
  const out = {}; if (!o || typeof o !== 'object') return out;
  Object.keys(o).slice(0, 60).forEach(k => { if (Array.isArray(o[k])) out[str_(k, 64)] = o[k].map(d => str_(d, 10)).filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d)).slice(0, 31); });
  return out;
}
/** Előadásrögzítés termenként: [{ id, name, er_total, er_close (db), er_crowd, er_slides (0/1) }] – üres = régi (összesített) adatok. */
const ROOM_CAMS_ = { er_total: 10, er_close: 10, er_crowd: 1, er_slides: 1 };
function parseRooms_(raw) {
  let o = raw; if (typeof raw === 'string') { try { o = raw ? JSON.parse(raw) : null; } catch (e) { o = null; } }
  if (!Array.isArray(o)) return null;
  const seen = {};
  return o.slice(0, 10).map(r => { const x = { id: str_(r && r.id, 12), name: str_(r && r.name, 60) }; Object.keys(ROOM_CAMS_).forEach(k => { x[k] = int_(r && r[k], 0, ROOM_CAMS_[k], 0); { const eq = r && r[k + '_eq']; x[k + '_eq'] = Array.isArray(eq) ? eq.slice(0, x[k]).map(v => str_(v, 64)) : []; const ln = r && r[k + '_lens']; x[k + '_lens'] = Array.isArray(ln) ? ln.slice(0, x[k]).map(v => str_(v, 64)) : []; } }); return x; })   // a terem kamerái (leltári eszközök)
    .filter(x => /^r[a-z0-9]{1,10}$/.test(x.id) && !seen[x.id] && (seen[x.id] = 1));
}
function roomsLegacy_(p, rooms) {   // a termekből számolt összesített mezők (naptár, régi nézetek)
  p.er_rooms = rooms.filter(r => Object.keys(ROOM_CAMS_).some(k => r[k] > 0)).length;   // csak a kamerás termek számítanak
  Object.keys(ROOM_CAMS_).forEach(k => { const mx = Math.max.apply(null, [0].concat(rooms.map(r => r[k]))); p[k] = mx > 0; if (ROOM_CAMS_[k] > 1) p[k + '_n'] = mx > 0 ? mx : 0; });
}
function parseEditTasks_(raw) {   // vágói feladatok: { crewId: [munka kulcsa, …] }
  let o = raw; if (typeof raw === 'string') { try { o = raw ? JSON.parse(raw) : {}; } catch (e) { o = {}; } }
  const out = {}; if (!o || typeof o !== 'object' || Array.isArray(o)) return out;
  Object.keys(o).slice(0, 30).forEach(k => { if (ID_RE.test(k) && Array.isArray(o[k])) out[k] = o[k].map(x => str_(x, 40)).filter(x => /^[a-z_0-9]+$/i.test(x)).slice(0, 120); });   // kártyánkénti vágó (v_<fajta>_<sorszám>) miatt több kulcs is lehet
  return out;
}
function parseNotes_(raw) {
  let o = raw; if (typeof raw === 'string') { try { o = raw ? JSON.parse(raw) : {}; } catch (e) { o = {}; } }
  const out = {}; if (!o || typeof o !== 'object' || Array.isArray(o)) return out;
  Object.keys(o).slice(0, 60).forEach(k => { const v = str_(o[k], 1000); if (ID_RE.test(k) && v) out[k] = v; });
  return out;
}
/* Bérelt eszközök (nem a leltárból): név, bérbeadó cég, ár. Az árat a szakember nem kapja meg. */
function parseRentals_(raw) {
  let arr = raw; if (typeof raw === 'string') { try { arr = raw ? JSON.parse(raw) : []; } catch (e) { arr = []; } }
  if (!Array.isArray(arr)) return [];
  return arr.slice(0, 60).map(x => ({ id: str_(x && x.id, 40), crewId: str_(x && x.crewId, 64), name: str_(x && x.name, 120), company: x && x.own ? '' : str_(x && x.company, 120), price: x && x.own ? 0 : int_(x && x.price, 0, FEE_MAX, 0), own: !!(x && x.own), pos: x && x.pos != null && x.pos !== '' && isFinite(Number(x.pos)) ? Math.max(0, Math.min(999, Math.floor(Number(x.pos)))) : '' }))   // pos: hányadik raktári eszköz elé kerül a kártyán (közös sorrend)
    .filter(x => x.name);
}
let CREW_MAP_CACHE_ = null;

/* Egyszeri (Ervin kérése, 2026-11-25): a „Jégvarázs Klíma November” projekt vissza a Helyszíni munka lépésre, hogy a termelési vezető
   az új folyamattal (nyersanyag-kérdés + e-mail a vágónak) húzza át az Utómunkába; addig a vágó kártyái zárva (a már „Utómunka alatt” kártya is vissza „Utómunkára vár”-ba).
   Az eredmény az ügyvezető felületén egyszer megjelenik (bootstrap: migNote). */
function migJegvarazsBack_() { const P = PropertiesService.getScriptProperties(), K = 'MIG_JEGV_BACK_2'; if (P.getProperty(K)) return P.getProperty(K);
  const fold = x => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); let res = '';
  try { withLock_(() => { const L = readAll_('projects').filter(x => fold(x.name).indexOf('jegvarazs') >= 0 && fold(x.name).indexOf('november') >= 0 && x.status !== 'atadva' && x.status !== 'lemondva');
      if (L.length !== 1) { res = 'Jégvarázs: ' + L.length + ' találat – nem módosítottam.'; return; }
      const sh = sheetFor_('projects'), row = findRow_(sh, L[0].id); if (!row) { res = 'Jégvarázs: a projekt sora nem található.'; return; } const p = readRow_('projects', sh, row), vids = parseVideos_(p.videos);
      if (p.status === 'helyszin') { res = 'Jégvarázs: már a Helyszíni munkán van.'; return; }
      if (p.status !== 'utomunka') { res = 'Jégvarázs: a projekt állapota „' + p.status + '” – nem módosítottam.'; return; }
      const far = vids.filter(v => v.st && v.st !== 'vagasra' && v.st !== 'vagas'); if (far.length) { res = 'Jégvarázs: ' + far.length + ' videó már ellenőrzésen / tovább jár – nem módosítottam.'; return; }
      let back = 0; vids.forEach(v => { if (v.st === 'vagas') { v.st = 'vagasra'; back++; } });
      p.videos = JSON.stringify(vids); p.status = 'helyszin'; p.rawSentAt = ''; p.stepsDone = String(p.stepsDone || '').split(',').filter(x => x && x !== 'helyszin' && x !== 'utomunka' && x !== 'jovahagyas').join(',');
      putRow_('projects', sh, p, row); dataBump_(); dbFlush_(); res = '✓ Jégvarázs Klíma November visszakerült a Helyszíni munkára' + (back ? ' (' + back + ' kártya vissza az „Utómunkára vár” oszlopba)' : '') + ' – a vágó kártyái zárva, amíg a termelési vezető át nem húzza.'; }); }
  catch (e) { res = 'Jégvarázs visszaállítás hiba: ' + (e && e.message || e); }
  P.setProperty(K, res || 'ismeretlen'); try { logEvent_({ name: 'Rendszer', email: '' }, 'Jégvarázs visszaállítás', 'Jégvarázs Klíma November', res); } catch (e) {} return res; }

/* Egyszeri: a termelési vezető / ügyvezető saját beosztása mostantól azonnal elfogadott. A futó (nem lezárt, nem lemondott)
   projekteken a már meglévő, még „meghívandó / meghívott” saját beosztásokat is elfogadottra állítja – e-mail nélkül. */
function migSelfAccept_() { const P = PropertiesService.getScriptProperties(), K = 'MIG_SELF_ACCEPT_1'; if (P.getProperty(K)) return { fresh: false, msg: P.getProperty(K) };
  let msg = '';
  try { withLock_(() => { const crew = readAll_('crew'), asgAll = readAll_('crewAssign'), leads = loadUsers_().filter(x => x && (x.role === 'admin' || x.role === 'editor'));
      const own = leads.map(x => ({ u: x, cid: inviteOwnCrewId_(x, crew) })).filter(x => x.cid), done = [];
      if (!own.length) { msg = 'Saját beosztás: nincs munkatárshoz kötött vezető.'; return; }
      const sh = sheetFor_('projects');
      readAll_('projects').filter(p => p.status !== 'atadva' && p.status !== 'lemondva').forEach(p0 => { const asg = asgAll.filter(x => x.projectId === p0.id); let inv = null, ch = false;
        own.forEach(o => { const R = rolesOfCid_(p0.lead, asg, o.cid); if (!R.length) return; inv = inv || parseInvites_(p0.invites || ''); const cur = inv[o.cid]; if (cur && cur.st === 'yes' && !cur.pre) return;
          inv[o.cid] = { st: 'yes', at: now_(), by: o.u.name, bye: String(o.u.email || '').toLowerCase(), dl: '', ans: now_(), via: 'self', roles: R }; ch = true; done.push(o.u.name + ' – ' + p0.name); });
        if (!ch) return; const row = findRow_(sh, p0.id); if (!row) return; const p = readRow_('projects', sh, row); p.invites = JSON.stringify(inv); putRow_('projects', sh, p, row); });
      if (done.length) { dataBump_(); dbFlush_(); }
      msg = done.length ? '✓ Saját beosztás elfogadottra állítva (' + done.length + '): ' + done.join('; ') : '✓ Saját beosztás: nem volt függő saját meghívás.'; }); }
  catch (e) { msg = 'Saját beosztás átállítás hiba: ' + (e && e.message || e); return { fresh: true, msg: msg }; }   // hibánál nem jegyezzük meg: a következő betöltéskor újra próbálja
  P.setProperty(K, msg.slice(0, 8000)); try { logEvent_({ name: 'Rendszer', email: '' }, 'Saját beosztás átállítás', '', msg.slice(0, 400)); } catch (e) {} return { fresh: true, msg: msg }; }

/* Egyszeri: Koós Nándor beceneve „Nándi” (Ervin kérése, 2026-11-26) – a felületen így jelenik meg. */
/** Új, dátumozott bejegyzés a lehetőség jegyzetének elejére. A régi, fejléc nélküli jegyzet saját fejlécet kap (a lehetőség felvételének ideje),
 *  különben a felület az új bejegyzés folytatásának látná (és a mostani időponttal mutatná). */
const DNOTE_HEAD_RE_ = /^\[(\d{4}-\d{2}-\d{2} \d{2}:\d{2}|Korábbi)(?: · [^\]]*)?\]/;
function dealNoteFb_(x) {
  const c = x && x.createdAt; let d = c instanceof Date ? c : (c ? new Date(String(c).replace(' ', 'T')) : null);
  if (d && !isNaN(d.getTime())) return Utilities.formatDate(d, SHEET_TZ, 'yyyy-MM-dd HH:mm');
  const t = String(c || ''); return /^\d{4}-\d{2}-\d{2}/.test(t) ? t.slice(0, 10) + ' 00:00' : 'Korábbi';
}
function dealNotePrepend_(x, line) {
  let old = String(x.note || '').trim();
  if (old && !DNOTE_HEAD_RE_.test(old)) old = '[' + dealNoteFb_(x) + '] ' + old;
  x.note = (line + (old ? '\n' + old : '')).slice(0, 20000);
}
function noteHeadFix_(t, fb) { const L = String(t || '').split('\n'); let ch = false;
  for (let i = 0; i < L.length - 1; i++) if (DNOTE_HEAD_RE_.test(L[i]) && /\] (🎙️ .* rögzítve \(.*\)( – a beszélgetőpartner hozzájárult a rögzítéshez\.)?|📄 Árajánlat elküldve .*)$/.test(L[i]) && L[i + 1].trim() && !DNOTE_HEAD_RE_.test(L[i + 1])) { L[i + 1] = '[' + fb + '] ' + L[i + 1]; ch = true; }
  return ch ? L.join('\n') : String(t || ''); }
/** Egyszeri javítás: a felvétel / ajánlatküldés egysoros bejegyzése alá „ragadt” régi, fejléc nélküli jegyzet visszakapja a saját fejlécét. */
/* Egyszeri takarítás (2026-11-26, az ügyvezető kérésére): a bevezetés napján készült próba-összefoglalók („🎙️ Beszélgetés összefoglalója”) törlése a jegyzetekből.
   Csak a 2026-11-26-i ilyen bejegyzések – a valódi jegyzetek és a „rögzítve” sorok maradnak. */
function recSumPurge_(t) { const L = String(t || '').split('\n'), out = []; let skip = false;
  L.forEach(l => { if (DNOTE_HEAD_RE_.test(l)) { const m = /^\[(2026-11-26 \d{2}:\d{2})[^\]]*\] \u{1F399}\uFE0F? ?(.*)$/u.exec(l); skip = !!(m && m[1] < '2026-11-26 15:46' && /^(Beszélgetés összefoglalója|.* rögzítve \()/.test(m[2])); } if (!skip) out.push(l); });   // csak a bevezetés napi próbák (15:46 előtt): összefoglalók és „rögzítve” sorok
  return out.join('\n').replace(/(rögzítve \(\d+(?::\d+)+\)) – a beszélgetőpartner hozzájárult a rögzítéshez\./g, '$1'); }   // a rövidebb „rögzítve (3:15)” alak (az ügyvezető kérésére)
function noteFixAll_(t, fb) { return recSumPurge_(noteHeadFix_(t, fb)); }
/* egyszer: a meglévő projektek videóneveinek rendbetétele (vidNamesFix_) */
function migVidNames_() { const P = PropertiesService.getScriptProperties(), K = 'MIG_VID_NAMES_1'; if (P.getProperty(K)) return;
  withLock_(() => { const sh = sheetFor_('projects'); let n = 0;
    readAll_('projects').forEach(p => { if (p.status === 'atadva' || p.status === 'lemondva') return; const L = parseVideos_(p.videos); if (!L.length || !vidNamesFix_(L)) return; const row = findRow_(sh, p.id); if (!row) return; const x = readRow_('projects', sh, row); const L2 = parseVideos_(x.videos); if (!vidNamesFix_(L2)) return; x.videos = JSON.stringify(L2); putRow_('projects', sh, x, row); n++; });
    if (n) { dataBump_(); dbFlush_(); } Logger.log('migVidNames: ' + n); });
  P.setProperty(K, now_()); }
function migRecSumPurge_() { const P = PropertiesService.getScriptProperties(), K = 'MIG_RECSUM_PURGE_3'; if (P.getProperty(K)) return;
  withLock_(() => { const sh = sheetFor_('deals'); let n = 0;
    readAll_('deals').forEach(d => { const t = String(d.note || ''); if (recSumPurge_(t) === t) return; const row = findRow_(sh, d.id); if (!row) return; const x = readRow_('deals', sh, row); x.note = recSumPurge_(String(x.note || '')); putRow_('deals', sh, x, row); n++; });
    if (n) { dataBump_(); dbFlush_(); } Logger.log('migRecSumPurge: ' + n); });
  P.setProperty(K, now_()); }
/** Egy jegyzet-bejegyzés törlése a lehetőségből (ügyvezető vagy a lehetőség értékesítője): a: {dealId, at: 'ÉÉÉÉ-HH-NN ÓÓ:PP', head: a bejegyzés első sora} */
function dealNoteDel_(u, a) {
  const did = str_(a && a.dealId, 64), at = String(a && a.at || '').slice(0, 16), head = String(a && a.head || '').trim().slice(0, 80);
  if (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(at)) throw new Error('Hibás bejegyzés.');
  if (/^📄 Árajánlat elküldve/.test(head)) throw new Error('A kiküldött árajánlat naplósora nem törölhető.');   // az app által írt napló védett
  let note = null;
  withLock_(() => { const sh = sheetFor_('deals'), row = findRow_(sh, did); if (!row) throw new Error('A lehetőség nem található.'); const x = readRow_('deals', sh, row); dealCan_(u, x);
    const L = String(x.note || '').split('\n'), out = []; let skip = false, done = false;
    L.forEach(l => { if (DNOTE_HEAD_RE_.test(l)) { const m = /^\[([^\]·]+?)(?: · [^\]]*)?\] ?(.*)$/.exec(l); skip = !done && !!m && m[1].trim() === at && (!head || String(m[2] || '').trim().slice(0, 80) === head || String(m[2] || '').trim().startsWith(head.slice(0, 40))); if (skip) done = true; } if (!skip) out.push(l); });
    if (!done) throw new Error('A bejegyzés nem található (lehet, hogy közben már törölték) – frissítsd az oldalt.');
    x.note = out.join('\n').trim(); x.updatedAt = now_(); x.updatedBy = u.name; putRow_('deals', sh, x, row); dbFlush_(); note = x.note; });
  logEvent_(u, 'Jegyzet-bejegyzés törölve', did, at);
  return { note: note, deals: dealsFor_(u) };
}
function migNoteHead_() { const P = PropertiesService.getScriptProperties(), K = 'MIG_NOTE_HEAD_1'; if (P.getProperty(K)) return;
  withLock_(() => { const sh = sheetFor_('deals'); let n = 0;
    readAll_('deals').forEach(d => { const t = String(d.note || ''), f = noteHeadFix_(t, dealNoteFb_(d)); if (f === t) return;
      const row = findRow_(sh, d.id); if (!row) return; const x = readRow_('deals', sh, row); x.note = noteHeadFix_(String(x.note || ''), dealNoteFb_(x)); putRow_('deals', sh, x, row); n++; });
    if (n) { dataBump_(); dbFlush_(); } Logger.log('migNoteHead: ' + n); });
  P.setProperty(K, '1'); }
function migNickNandi_() { const P = PropertiesService.getScriptProperties(), K = 'MIG_NICK_NANDI_1'; if (P.getProperty(K)) return;
  withLock_(() => { const sh = sheetFor_('crew'), c = readAll_('crew').find(x => /^ko[oó]s\s+n[aá]ndor$/i.test(String(x.name || '').trim())); if (!c) return; const row = findRow_(sh, c.id); if (!row) return;
    const r = readRow_('crew', sh, row); if (!r.nick) { r.nick = 'Nándi'; r.updatedAt = now_(); putRow_('crew', sh, r, row); dataBump_(); dbFlush_(); } });
  P.setProperty(K, '1'); }
