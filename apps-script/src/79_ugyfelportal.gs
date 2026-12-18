/* ===== Ügyfélportál (Ervin, 2026-12-15 – Eni / Prove javaslatára) =====
   Az ügyfél Google-fiókkal belép (ugyfel.html), és a saját cége projektjeinek videóit látja kanban-táblán: melyik hol tart, kinél a labda.
   Csak olvasás; a jóváhagyó e-maileket és linkeket NEM váltja ki (a „Visszajelzésetekre vár” kártyán a meglévő jóváhagyó link nyílik).
   Hozzáférés: az ügyfél adatlapján („🔑 Ügyfélportál”) felvett e-mail-címek – clients.portal = JSON {emails:[...]}.
   Biztonság: külön munkamenet (PSESS_), a fő app semmit nem fogad el tőle; a válasz szigorúan szűrt (nincs díj, belső jegyzet, szakembernév,
   belső ellenőrzés – az ügyfél felé „Utómunka alatt”). */
const PSESS_PREFIX_ = 'PSESS_', PSESS_DAYS_ = 30;
function portalEmails_(c) { let o = {}; try { o = JSON.parse(String((c && c.portal) || '') || '{}') || {}; } catch (e) { o = {}; } return (Array.isArray(o.emails) ? o.emails : []).map(x => String(x || '').trim().toLowerCase()).filter(x => MAIL_RE_.test(x)); }
function portalClientsFor_(email) { email = String(email || '').toLowerCase(); return readAll_('clients').filter(c => portalEmails_(c).indexOf(email) >= 0); }
/** a Google azonosító token ellenőrzése (ugyanaz az út, mint a fő app belépésénél) → e-mail */
function portalGoogleEmail_(credential) {
  const clientId = googleClientId_(); if (!clientId) throw new Error('A Google-belépés még nincs beállítva.');
  credential = String(credential || '');
  if (!/^[\w-]+\.[\w-]+\.[\w-]+$/.test(credential) || credential.length > 4096) throw new Error('Érvénytelen Google-belépés.');
  const cache = CacheService.getScriptCache();
  if (cache.get('pp_glock')) throw new Error('Túl sok sikertelen próbálkozás. Próbáld újra 10 perc múlva.');
  const fail = msg => { const n = Number(cache.get('pp_gfail') || 0) + 1; cache.put('pp_gfail', String(n), 600); if (n >= 30) cache.put('pp_glock', '1', 600); Utilities.sleep(400); throw new Error(msg); };
  const res = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(credential), { muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) fail('A Google-belépés nem sikerült. Próbáld újra.');
  const info = JSON.parse(res.getContentText()), iss = String(info.iss || '');
  if (info.aud !== clientId || (iss !== 'accounts.google.com' && iss !== 'https://accounts.google.com')) fail('Érvénytelen Google-belépés.');
  if (Number(info.exp || 0) * 1000 < Date.now()) fail('A Google-belépés lejárt. Próbáld újra.');
  if (String(info.email_verified) !== 'true') fail('Ez a Google-fiók nincs megerősítve.');
  PG_GIVEN_ = String(info.given_name || '').trim().slice(0, 40);   // keresztnév a fiókgombra (Ervin, 2026-12-17)
  return String(info.email || '').toLowerCase();
}
let PG_GIVEN_ = '';
/** keresztnév a fiókgombra: a Google-fiókból, régi munkamenetnél a belső felhasználó beceneve, végül az e-mail eleje */
function portalFirst_(s) { if (s && s.fn) return String(s.fn); const em = String(s && s.email || '');
  try { const u = loadUsers_().find(x => String(x.email || '').toLowerCase() === em); if (u) return nick_(u.name, u.email); } catch (e) { }
  const lp = em.split('@')[0].split(/[._-]/)[0]; return lp ? lp.charAt(0).toUpperCase() + lp.slice(1) : ''; }
function portalLogin_(credential) {
  const email = portalGoogleEmail_(credential), staff = portalStaff_(email), cl = staff ? [] : portalClientsFor_(email);
  if (!staff && !cl.length) throw new Error('Ehhez a Google-fiókhoz (' + email + ') még nincs hozzáférés az ügyfélportálhoz. Kérd a Lumos Motion kapcsolattartódat, hogy vegye fel ezt a címet.');
  try { if (Math.random() < 0.1) { const P = PropertiesService.getScriptProperties(), all = P.getProperties(); Object.keys(all).filter(k => k.indexOf(PSESS_PREFIX_) === 0).forEach(k => { try { if (JSON.parse(all[k]).exp < Date.now()) P.deleteProperty(k); } catch (e) { P.deleteProperty(k); } }); } } catch (e) { }   // lejárt munkamenetek takarítása
  const tok = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
  PropertiesService.getScriptProperties().setProperty(PSESS_PREFIX_ + sha256hex_(tok), JSON.stringify({ email: email, fn: PG_GIVEN_, staff: !!staff, exp: Date.now() + (staff ? 2 : PSESS_DAYS_) * 864e5 }));
  try { logEvent_({ name: email }, 'Ügyfélportál: belépés', staff ? '(belső előnézet)' : cl.map(c => c.name).join(', '), ''); } catch (e) { }
  return { token: tok, email: email };
}
function portalAuth_(tok) {
  tok = String(tok || ''); if (!/^[0-9a-f]{64}$/.test(tok)) throw new Error('PORTAL_AUTH');
  let s = null; try { s = JSON.parse(PropertiesService.getScriptProperties().getProperty(PSESS_PREFIX_ + sha256hex_(tok)) || 'null'); } catch (e) { }
  if (!s || s.exp < Date.now()) throw new Error('PORTAL_AUTH');
  if (s.staff) { if (!portalStaff_(s.email)) throw new Error('PORTAL_AUTH'); return { email: s.email, fn: portalFirst_(s), staff: true, clients: [] }; }
  const cl = portalClientsFor_(s.email); if (!cl.length) throw new Error('PORTAL_AUTH');   // a hozzáférés visszavonása azonnal érvényes
  return { email: s.email, fn: portalFirst_(s), clients: cl };
}
/** belső előnézet (Ervin, 2026-12-15): az ügyvezető / termelési vezető a saját Google-fiókjával belép, és bármelyik ügyfél szemével megnézheti a portált.
    Ilyenkor a jóváhagyó linkek csak előnézetek (a gombok nem küldenek semmit) – nem lehet az ügyfél nevében dönteni. */
function portalStaff_(email) { email = String(email || '').toLowerCase(); const u = loadUsers_().find(x => String(x.email || '').toLowerCase() === email && !x.disabled); return !!(u && (u.role === 'admin' || u.role === 'editor')); }
function portalLogout_(tok) { try { if (/^[0-9a-f]{64}$/.test(String(tok || ''))) PropertiesService.getScriptProperties().deleteProperty(PSESS_PREFIX_ + sha256hex_(String(tok))); } catch (e) { } return { ok: true }; }
/** Az ügyfél felé mutatott oszlopok (a belső ellenőrzés és a vágói állapotok összevonva) */
/** rövid webcím (Ervin, 2026-12-15 – „túl hosszú”): a ?p= / ?c= az azonosító első 8 karaktere is lehet */
function portalIdEq_(id, q) { id = String(id || ''); q = String(q || '').trim().toLowerCase(); return !!q && (id.toLowerCase() === q || (q.length >= 6 && /^[0-9a-f-]+$/.test(q) && id.toLowerCase().indexOf(q) === 0)); }
const PORTAL_COLS_ = [
  { k: 'brief', l: 'Briefre vár', st: [], you: true },   // Ervin, 2026-12-15: a vágó az ügyfél briefjére vár (v.bw)
  { k: 'var', l: 'Utómunkára vár', st: ['vagasra'] },
  { k: 'vagas', l: 'Utómunka alatt', st: ['vagas', 'modositas', 'ellen'] },
  { k: 'ugyfel', l: 'Visszajelzésre vár', st: ['leadva'], you: true },
  { k: 'kesz', l: 'Jóváhagyva', st: ['jovahagyva'] }];
function portalBoard_(tok, pid, cid) {
  const A = portalAuth_(tok);
  let all = null; const PR = readAll_('projects'), nm = x => String(x || '').trim().toLowerCase(), ems = x => String(x || '').toLowerCase().split(/[\s,;]+/).filter(Boolean);
  /* melyik projekt kié (Ervin, 2026-12-15 – Tóth Enikő / Prove): az ügyfélnév egyezése VAGY a projekt kapcsolattartója az ügyfél portálos címe */
  const owns = (c, p, mails) => nm(p.client) === nm(c.name) || ems(p.contactEmail).some(e => mails.indexOf(e) >= 0);
  if (A.staff) {
    const VP = PR.filter(p => p.status !== 'lemondva' && String(p.videos || '').length > 2 && parseVideos_(p.videos).length), CL = readAll_('clients');
    all = CL.filter(c => VP.some(p => owns(c, p, portalEmails_(c))));
    const seen = {}; all.forEach(c => { seen[nm(c.name)] = 1; });   // videós projekt olyan ügyfélnévvel, amely nincs az ügyfelek között: névvel választható
    VP.forEach(p => { const n = nm(p.client); if (n && !seen[n] && !all.some(c => owns(c, p, portalEmails_(c)))) { seen[n] = 1; all.push({ id: '', name: String(p.client).trim(), portal: '' }); } });
    all.sort((a, b) => String(a.name).localeCompare(String(b.name), 'hu'));
    const lc = nm(cid), hay = c => [c.name, c.contactName, c.rep, c.finName, c.contactEmail, c.repEmail, c.billEmail].concat(portalEmails_(c), VP.filter(p => owns(c, p, portalEmails_(c))).reduce((x, p) => x.concat([p.contactName, p.contactEmail]), [])).map(nm).filter(Boolean);
    const byId = cid ? all.find(c => c.id && portalIdEq_(c.id, cid)) : null;
    const found = byId || (lc && (all.find(c => nm(c.name) === lc) || all.find(c => hay(c).some(h => h.indexOf(lc) >= 0))));
    /* keresett ügyfél nincs a videósok között: NEM váltunk szó nélkül másik ügyfélre (Ervin, 2026-12-15 – „Prove” helyett Aromadoki jött fel) */
    if (lc && !found) { const any = CL.find(c => portalIdEq_(c.id, cid) || [c.name, c.contactName, c.rep, c.finName, c.contactEmail, c.repEmail, c.billEmail].concat(portalEmails_(c)).map(nm).some(h => h && h.indexOf(lc) >= 0));
      A.clients = []; A.miss = String(cid).slice(0, 80); A.missWhy = any ? 'nov' : 'none'; A.missName = any ? String(any.name || '') : ''; }
    else {
      /* ha nincs kiválasztva: a legutóbb nézett ügyfél (eszközfüggetlenül, a háttérben megjegyezve), különben a legtöbb folyamatban lévő videójú – nem az ábécé eleje (Ervin, 2026-12-16 – „többet nem akarom látni az Aromadokit”) */
      const SP = PropertiesService.getScriptProperties(), sk = 'PSTAFF2_' + String(A.email || '').toLowerCase().slice(0, 80);
      let last = null; if (!found && !pid) { const lid = SP.getProperty(sk) || ''; if (lid) last = all.find(c => (c.id && portalIdEq_(c.id, lid)) || nm(c.name) === nm(lid)) || null; }
      const act = c => VP.filter(p => owns(c, p, portalEmails_(c)) && p.status !== 'atadva').reduce((s, p) => s + parseVideos_(p.videos).filter(v => v.st !== 'jovahagyva').length, 0);
      const busiest = () => all.slice().sort((a, b) => act(b) - act(a))[0];
      const pick = found || (pid && all.find(c => VP.some(p => portalIdEq_(p.id, pid) && owns(c, p, portalEmails_(c))))) || last || busiest() || all[0];
      A.clients = pick ? [pick] : []; A.miss = '';
      try { if (pick && (found || pid)) SP.setProperty(sk, pick.id || String(pick.name || '')); } catch (e) { } }
    A.mails = A.clients[0] ? portalEmails_(A.clients[0]) : [];
  } else A.mails = [nm(A.email)];
  const P = PR.filter(p => p.status !== 'lemondva' && A.clients.some(c => owns(c, p, A.mails)))
    .map(p => ({ p: p, vids: parseVideos_(p.videos).filter(v => v && v.st && v.st !== 'torolve') })).filter(x => x.vids.length)
    .sort((a, b) => String(b.p.date || '').localeCompare(String(a.p.date || '')));
  const list = P.map(x => { const n = { tot: x.vids.length, kesz: x.vids.filter(v => v.st === 'jovahagyva').length, you: x.vids.filter(v => v.st === 'leadva').length, brief: x.vids.filter(v => v.bw).length };
    return { id: x.p.id, name: String(x.p.name || ''), date: String(x.p.date || ''), done: x.p.status === 'atadva', n: n }; });
  const cur = P.find(x => portalIdEq_(x.p.id, pid)) || P.find(x => x.vids.some(v => v.st === 'leadva')) || P.find(x => x.p.status !== 'atadva') || P[0];   // alapból az, amelyik rájuk vár
  /* az összes projekt táblája egy válaszban (Ervin, 2026-12-15 – „nagyon lassan frissül”): a fülváltás a böngészőben, kérés nélkül történik */
  const now = Date.now(), mk = x => { const p = x.p, bd = { id: p.id, name: String(p.name || ''), date: String(p.date || ''), due: String(p.dueAt || ''), cols: PORTAL_COLS_.map(c => ({ k: c.k, l: c.l, you: !!c.you, cards: [] })) };
    let wmC = null; const wmOf = () => { if (wmC === null) { try { wmC = typeof wmActive_ === 'function' && !!wmActive_(p); } catch (e) { wmC = false; } } return wmC; };   // vízjel: projektenként egyszer
    x.vids.forEach(v => {
      const ci = v.bw && v.st === 'vagasra' ? 0 : PORTAL_COLS_.findIndex(c => c.st.indexOf(v.st) >= 0); if (ci < 0) return;
      /* belső verziószám SOHA nem megy ki (Ervin, 2026-12-15): csak az ügyfél javítási köre, ugyanúgy, mint a jóváhagyó oldal címében („– javítás N”) */
      let fix = 0; try { fix = typeof vidClientRounds_ === 'function' ? Number(vidClientRounds_(v)) || 0 : 0; } catch (e) { fix = 0; }
      const lk = v.st === 'leadva' || v.st === 'jovahagyva' ? (A.staff ? portalPreviewLink_(p.id, v.id) : portalVidLink_(A.email, p.id, v.id)) : '';   // a jóváhagyott is megnézhető (a portál saját ablakában nyílik)
      bd.cols[ci].cards.push({ ...(ci === 0 ? { vid: v.id } : {}), n: String(v.name || '').replace(/\s*\([^)]*\)/g, '').replace(/\s+/g, ' ').trim(),   // „Short videó 3”: hossz-jelölés nélkül
        foto: v.k === 'foto', fix: fix, lk: lk, i: lk ? portalInfo_(p, v, A.staff, fix, wmOf()) : null,
        fb: !lk && fix && typeof vidClientFbs_ === 'function' ? vidClientFbs_(v) : undefined, cv: !lk && fix ? portalSeenVid_(v) : undefined });   // javítás alatt: rákattintva az ügyfél saját kérései (Ervin, 2026-12-15)
    });
    return bd; };
  const boards = P.map(mk), board = cur ? boards[P.indexOf(cur)] : null;
  return Object.assign({ email: A.email, fn: A.fn || '', clients: A.clients.map(c => String(c.name || '')), list: list, board: board, boards: boards }, A.staff ? { staff: true, miss: A.miss || '', missWhy: A.missWhy || '', missName: A.missName || '', cid: A.clients[0] ? A.clients[0].id || String(A.clients[0].name || '') : '', all: all.map(c => ({ id: c.id || String(c.name || ''), name: String(c.name || ''), on: portalEmails_(c).length })) } : {});
}
/** javítás alatt: az a változat, amelyre az ügyfél a legutóbbi kérését írta (Ervin, 2026-12-15 – „ide be tudod tenni a jelenlegi videót?”).
    A belső, még át nem nézett új feltöltés SOHA nem látszik: ha a kérés óta új link került fel, a régit (vers) adjuk. */
function portalSeenVid_(v) {
  try { const fb = typeof vidClientFbs_ === 'function' ? vidClientFbs_(v) : [], F = fb.length ? String(fb[fb.length - 1].at || '') : '';
    const old = (v.vers || []).find(x => F && String(x.at || '').slice(0, 16) > F), link = String((old ? old.link : v.link) || '');
    if (!/^https:\/\//i.test(link)) return undefined;
    const o = { link: link }; try { if (typeof pvLinkOf_ === 'function') { const pv = pvLinkOf_(link); if (pv) o.pvl = pv; } } catch (e) { }
    try { const r0 = pvGet_(link), m = /(\d{3,5})x(\d{3,5})/.exec(String(r0 && r0.info || '')); if (m) o.vert = Number(m[2]) > Number(m[1]) * 1.1 ? 1 : 0; } catch (e) { }   /* álló-e – az ablak rögtön jó alakban nyílik (Ervin, 2026-12-16) */
    /* nincs még könnyített előnézet ehhez a változathoz: most rögtön elindítjuk az elkészítését (Ervin, 2026-12-15 – „csak lassan tölt be”), linkenként félóránként legfeljebb egyszer */
    try { if (!o.pvl && typeof pvKick_ === 'function' && pvIsPcloud_(link)) { const r = pvGet_(link); if (!(r && (r.st === 'skip' || (r.st === 'hiba' && (Number(r.n) || 0) >= PV_MAX_TRY_)))) { const C = CacheService.getScriptCache(), k = 'pvp_' + pvKey_(link); if (!C.get(k)) { C.put(k, '1', 1800); pvKick_('portál'); } } } } catch (e) { }
    return o; } catch (e) { return undefined; }
}
/** a jóváhagyó oldal adatai előre (Ervin, 2026-12-15 – „egyből töltse be”): a portál átadja a keretnek, így nem kell rá várni.
    Ugyanaz, mint a clientInfo_ egy videós linknél; belső előnézetben a valódi állapot látszik (a jóváhagyott videón nincs gomb), dönteni ott sem lehet. */
function portalInfo_(p, v, staff, rounds, wm) {
  const stOf = st => st === 'jovahagyva' ? 'ok' : st === 'leadva' ? 'wait' : 'mod';
  const o = { wm: !!wm, wmName: wm ? String(p.client || '').trim() : '', project: String(p.name || '').trim(), video: String(v.name || ''), k: v.k || '', link: v.link || '', state: stOf(v.st), rounds: rounds };
  try { if (o.link && typeof pvLinkOf_ === 'function') { const pv = pvLinkOf_(o.link); if (pv) o.pvl = pv; } } catch (e) { }   // könnyített előnézet: ezt játssza le (a letöltés az eredeti marad)
  try { o.fbs = typeof vidClientFbs_ === 'function' ? vidClientFbs_(v).slice(-6) : []; o.vold = typeof vidClientVers_ === 'function' ? vidClientVers_(v) : []; } catch (e) { }   // a korábbi kérések és változatok itt is (Ervin, 2026-12-18 – a portálon előre átadott adatokból hiányzott)
  if (staff) o.preview = true; else { try { o.up = typeof cupPendList_ === 'function' ? cupPendList_(v) : []; } catch (e) { o.up = []; } }
  return o;
}
/** A portálról is jóváhagyhat (Ervin, 2026-12-15): a rá váró videóhoz saját jóváhagyó link – a döntés az ő nevén (e-mail) kerül a videóhoz.
    Személyenként és videónként egy kód (PL_…), amíg él, újra azt adjuk. */
function portalVidLink_(email, pid, vid) {
  try { const P = PropertiesService.getScriptProperties(), k = 'PL_' + sha256hex_(email + '|' + pid + '|' + vid).slice(0, 24);
    let o = null; try { o = JSON.parse(P.getProperty(k) || 'null'); } catch (e) { }
    if (o && o.c && o.x > Date.now() + 864e5 && P.getProperty('CS_' + o.c)) return CLIENT_URL + '/' + o.c;
    const code = clientShort_(clientToken_({ p: pid, v: vid, s: 'portal', c: email })); P.setProperty(k, JSON.stringify({ c: code, x: Date.now() + 59 * 864e5 }));
    return CLIENT_URL + '/' + code;
  } catch (e) { Logger.log('Portál jóváhagyó link: ' + e); return ''; }
}
function portalPreviewLink_(pid, vid) { try { const P = PropertiesService.getScriptProperties(), k = 'PLV_' + sha256hex_(pid + '|' + vid).slice(0, 24); let o = null; try { o = JSON.parse(P.getProperty(k) || 'null'); } catch (e) { }
  if (o && o.c && o.x > Date.now() + 3600e3 && P.getProperty('CS_' + o.c)) return CLIENT_URL + '/' + o.c;
  const code = clientShort_(clientToken_({ p: pid, v: vid, s: 'portal', pv: 1 })); P.setProperty(k, JSON.stringify({ c: code, x: Date.now() + 2.5 * 864e5 })); return CLIENT_URL + '/' + code; } catch (e) { return ''; } }
/** az ügyfél adatlapján: kik léphetnek be (csak ügyvezető / termelési vezető) */
function portalSet_(u, a) {
  if (u.role !== 'admin' && u.role !== 'editor') throw new Error('FORBIDDEN');
  a = a || {}; const cid = str_(a.clientId, 64);
  const em = (Array.isArray(a.emails) ? a.emails : []).map(x => String(x || '').trim().toLowerCase()).filter((x, i, arr) => MAIL_RE_.test(x) && arr.indexOf(x) === i).slice(0, 30);
  if (em.some(x => x.slice(-('@' + COMPANY_DOMAIN).length) === '@' + COMPANY_DOMAIN)) throw new Error('Saját (Lumos Motion) cím nem adható meg ügyfélként.');
  let out = null;
  withLock_(() => { const sh = sheetFor_('clients'), row = findRow_(sh, cid); if (!row) throw new Error('Az ügyfél nem található.');
    const c = readRow_('clients', sh, row); let inv = {}; try { const o0 = JSON.parse(c.portal || '{}') || {}; Object.keys(o0.inv || {}).forEach(e => { if (em.indexOf(e) >= 0) inv[e] = o0.inv[e]; }); } catch (e) { }   // a meghívások nyoma megmarad
    c.portal = em.length ? JSON.stringify(Object.assign({ emails: em, at: now_(), by: u.name }, Object.keys(inv).length ? { inv: inv } : {})) : ''; c.updatedAt = now_(); putRow_('clients', sh, c, row); dbFlush_(); out = c; });
  logEvent_(u, 'Ügyfélportál hozzáférés', String(out.name || ''), em.join(', ') || '(nincs)');
  return { client: out, emails: em };
}
/** Meghívó az ügyfélportálra (Ervin, 2026-12-15: „legyen meghívó kiküldése”): a kipipált (már mentett) címekre, címzettenként külön levél,
 *  a küldő kolléga saját címéről (nem info@), külföldi ügyfélnek angolul, a szokásos aláírással. Ki kapott meghívót és mikor: clients.portal.inv. a: {clientId, to:[{e,n}]} */
function portalInvite_(u, a) {
  if (u.role !== 'admin' && u.role !== 'editor') throw new Error('FORBIDDEN');
  a = a || {}; const cid = str_(a.clientId, 64);
  const c0 = readAll_('clients').find(x => x.id === cid); if (!c0) throw new Error('Az ügyfél nem található.');
  let cur = []; try { cur = (JSON.parse(c0.portal || '{}').emails || []).map(x => String(x).toLowerCase()); } catch (e) { cur = []; }
  const to = (Array.isArray(a.to) ? a.to : []).map(x => ({ e: String(x && x.e || '').trim().toLowerCase(), n: str_(x && x.n, 120).trim() })).filter((x, i, l) => MAIL_RE_.test(x.e) && l.findIndex(y => y.e === x.e) === i).slice(0, 30);
  if (!to.length) throw new Error('Pipáld ki, kinek menjen meghívó.');
  const miss = to.filter(x => cur.indexOf(x.e) < 0); if (miss.length && !a.preview) throw new Error('Előbb mentsd a hozzáférést (Hozzáférés mentése) – ' + miss.map(x => x.e).join(', ') + ' még nem léphet be.');
  const en = clientEn_({ client: c0.name }), live = clientMailLive_(), sig0 = signatureFor_(u), sig = sig0 && en ? sigEn_(sig0, u.name) : sig0;
  /* saját gomb a meghívóhoz (nem a jóváhagyó pecsétes gomb) – Ervin, 2026-12-15 */
  const btn = '<a href="' + escapeHtml_(CLIENT_URL) + '" style="display:inline-block;background:#1d2a38;border-radius:10px;padding:13px 26px;text-decoration:none;color:#ffffff;font-family:Montserrat,Arial,sans-serif;font-size:15px;font-weight:700;line-height:1.2;white-space:nowrap">'
    + (en ? '🔑&nbsp; Sign in to the client portal &nbsp;→' : '🔑&nbsp; Belépés az ügyfélportálra &nbsp;→') + '</a>';
  /* a levél szövege szerkeszthető ({nev} = a címzett keresztneve, {email} = a címe); üresen az alapszöveg */
  const T0 = en   // Ervin szövege (2026-12-15)
    ? 'Dear {nev},\n\nI would like to warmly invite you to the Lumos Motion client portal. Here you can see your videos in one place – where each one is and which ones are waiting for your feedback.\n\nPlease sign in with your Google account ({email}).'
    : 'Kedves {nev}!\n\nSzeretettel meghívlak Téged a Lumos Motion ügyfélportáljára. Itt egy helyen láthatod a videókat – melyik hol tart, melyik vár a visszajelzésetekre.\n\nA belépéshez a Google-fiókodat használd ({email}).';
  const S0 = en ? 'Invitation to the Lumos Motion client portal' : 'Meghívó a Lumos Motion ügyfélportáljára';
  const tplT = String(a.text || '').trim() ? str_(a.text, 4000) : T0, tplS = String(a.subject || '').trim() ? str_(a.subject, 200) : S0;
  if (a.preview && a.tpl) return { tpl: { text: T0, subject: S0 }, firsts: to.map(x => clientFirst_({ contactName: x.n, contactEmail: x.e }, x.e)), btn: btn, sig: sig ? sig.html : '', from: (u.name || '') + ' · Lumos Motion <' + (u.email || '') + '>', test: !live, en: !!en };
  const sent = [], fail = [], prev = [];   // a.preview: kiküldés előtti előnézet – ugyanaz a levél, ami kimegy (Ervin: „mindig mutasd az emailt”)
  to.forEach(x => {
    const first = clientFirst_({ contactName: x.n, contactEmail: x.e }, x.e);
    const text = tplT.replace(/\{nev\}/g, first).replace(/\{email\}/g, x.e);
    const html = '<div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.55">' + mailTextHtml_(text) + '<br><br>' + btn + '</div>' + (sig ? '<br>' + sig.html : '');
    const plain = mailTextPlain_(text) + '\n\n' + CLIENT_URL + (sig ? '\n\n' + sig.text : '');
    const sendTo = live ? x.e : String(u.email || ''), subj = (live ? '' : '[TESZT – valójában neki: ' + x.e + '] ') + tplS;
    if (a.preview) { prev.push({ to: x.n ? x.n + ' <' + x.e + '>' : x.e, subject: subj, html: html, from: (u.name || '') + ' <' + (u.email || '') + '>' }); return; }
    let ok = false; try { ok = !!sendTo && gmailSend_(sendTo, subj, plain, Object.assign(mailOptsFor_(u, html), { name: u.name || 'Lumos Motion', __keepFrom: 1 })); } catch (e) { Logger.log('Portál-meghívó hiba: ' + e); }   // a küldő saját címéről
    (ok ? sent : fail).push(x.e);
  });
  if (a.preview) return { list: prev, test: !live };
  let out = null;
  if (sent.length && live) withLock_(() => { const sh = sheetFor_('clients'), row = findRow_(sh, cid); if (!row) return; const c = readRow_('clients', sh, row);
    let o = {}; try { o = JSON.parse(c.portal || '{}') || {}; } catch (e) { o = {}; } o.inv = o.inv || {}; sent.forEach(e => { o.inv[e] = { at: now_(), by: String(u.name || '') }; });
    c.portal = JSON.stringify(o); c.updatedAt = now_(); putRow_('clients', sh, c, row); dbFlush_(); out = c; });
  logEvent_(u, live ? 'Ügyfélportál meghívó' : 'Ügyfélportál meghívó (TESZT, csak a küldőnek)', String(c0.name || ''), sent.join(', ') + (fail.length ? ' · nem ment ki: ' + fail.join(', ') : ''));
  if (!sent.length) throw new Error('A meghívó nem ment ki – próbáld újra pár perc múlva.');
  return { client: out || readAll_('clients').find(x => x.id === cid), sent: sent, fail: fail, test: !live };
}

/** Brief az ügyfélportálról (Ervin, 2026-12-15 – „ha briefre vár, akkor az ügyfél kell megadja a briefet”):
 *  a „Briefre vár” kártyán az ügyfél megírja, a videó hozzászólásai közé kerül (📝 Brief), a jelzés lekerül, a vágó és az ügyvezető levelet kap.
 *  Belső előnézetben nem küldhető. */
function portalBrief_(tok, pid, vid, text) {
  const A = portalAuth_(tok); if (A.staff) throw new Error('Belső előnézetben a brief nem küldhető el – ezt az ügyfél írja meg.');
  pid = String(pid || '').slice(0, 64); vid = String(vid || '').slice(0, 40); const t = str_(text, 6000).trim();
  if (!t) throw new Error('Írd meg a briefet.');
  const B = portalBoard_(tok, pid, ''), ok = (B.boards || []).some(b => b.id === pid && b.cols[0] && b.cols[0].cards.some(c => c.vid === vid));
  if (!ok) throw new Error('Ehhez a videóhoz most nem vár briefet a csapat.');
  let p = null, v = null; const who = String(A.email || '').trim();
  withLock_(() => { const sh = sheetFor_('projects'), row = findRow_(sh, pid); if (!row) throw new Error('A projekt nem található.');
    p = readRow_('projects', sh, row); const vids = parseVideos_(p.videos); v = vids.find(x => x.id === vid); if (!v) throw new Error('A videó nem található.');
    let nm = who; try { nm = clientFirst_(p, who) || who; } catch (e) { }
    v.cm = (v.cm || []).concat([{ by: nm, at: now_(), t: '📝 Brief: ' + t, ts: '' }]).slice(-100); delete v.bw;
    p.videos = JSON.stringify(vids); putRow_('projects', sh, p, row); dataBump_(); dbFlush_(); });
  const vs = vShort_(v.name), url = appUrl_() + '#p=' + pid + '&v=' + encodeURIComponent(vid), subj = '📝 Megjött a brief: ' + vs + ' · ' + (p.name || '');
  const body = who + ' megírta a briefet az ügyfélportálon:\n\n' + t + '\n\n' + url;
  const html = '<div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.55"><b>' + escapeHtml_(who) + '</b> megírta a briefet az ügyfélportálon:<br><br>' + escapeHtml_(t).replace(/\n/g, '<br>') + '<br><br><a href="' + escapeHtml_(url) + '">A videó megnyitása a Projekttervezőben</a></div>';
  try { const c = v.editor && readAll_('crewAssign').some(z => z.projectId === pid && z.crewId === v.editor) ? readAll_('crew').find(x => x.id === v.editor) : null, em = c && String(c.email || '').trim();
    if (em && /@/.test(em)) gmailSend_(em, subj, body, { htmlBody: html, name: 'Lumos Motion Projekttervező', __nk: 'vidBrief' }); } catch (e) { Logger.log('Brief – vágó értesítése: ' + e); }
  try { adminNtf_('vidBrief', subj, body); } catch (e) { }
  try { logEvent_({ name: who }, 'Ügyfélportál: brief', String(p.name || '') + ' – ' + vs, t.slice(0, 200)); } catch (e) { }
  return { ok: true };
}
