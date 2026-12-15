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
  return String(info.email || '').toLowerCase();
}
function portalLogin_(credential) {
  const email = portalGoogleEmail_(credential), cl = portalClientsFor_(email);
  if (!cl.length) throw new Error('Ehhez a Google-fiókhoz (' + email + ') még nincs hozzáférés az ügyfélportálhoz. Kérd a Lumos Motion kapcsolattartódat, hogy vegye fel ezt a címet.');
  try { if (Math.random() < 0.1) { const P = PropertiesService.getScriptProperties(), all = P.getProperties(); Object.keys(all).filter(k => k.indexOf(PSESS_PREFIX_) === 0).forEach(k => { try { if (JSON.parse(all[k]).exp < Date.now()) P.deleteProperty(k); } catch (e) { P.deleteProperty(k); } }); } } catch (e) { }   // lejárt munkamenetek takarítása
  const tok = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
  PropertiesService.getScriptProperties().setProperty(PSESS_PREFIX_ + sha256hex_(tok), JSON.stringify({ email: email, exp: Date.now() + PSESS_DAYS_ * 864e5 }));
  try { logEvent_({ name: email }, 'Ügyfélportál: belépés', cl.map(c => c.name).join(', '), ''); } catch (e) { }
  return { token: tok, email: email };
}
function portalAuth_(tok) {
  tok = String(tok || ''); if (!/^[0-9a-f]{64}$/.test(tok)) throw new Error('PORTAL_AUTH');
  let s = null; try { s = JSON.parse(PropertiesService.getScriptProperties().getProperty(PSESS_PREFIX_ + sha256hex_(tok)) || 'null'); } catch (e) { }
  if (!s || s.exp < Date.now()) throw new Error('PORTAL_AUTH');
  const cl = portalClientsFor_(s.email); if (!cl.length) throw new Error('PORTAL_AUTH');   // a hozzáférés visszavonása azonnal érvényes
  return { email: s.email, clients: cl };
}
function portalLogout_(tok) { try { if (/^[0-9a-f]{64}$/.test(String(tok || ''))) PropertiesService.getScriptProperties().deleteProperty(PSESS_PREFIX_ + sha256hex_(String(tok))); } catch (e) { } return { ok: true }; }
/** Az ügyfél felé mutatott oszlopok (a belső ellenőrzés és a vágói állapotok összevonva) */
const PORTAL_COLS_ = [
  { k: 'var', l: 'Utómunkára vár', st: ['vagasra'] },
  { k: 'vagas', l: 'Utómunka alatt', st: ['vagas', 'modositas', 'ellen'] },
  { k: 'ugyfel', l: 'Visszajelzésetekre vár', st: ['leadva'], you: true },
  { k: 'kesz', l: 'Jóváhagyva', st: ['jovahagyva'] }];
function portalBoard_(tok, pid) {
  const A = portalAuth_(tok), names = A.clients.map(c => String(c.name || '').trim().toLowerCase());
  const P = readAll_('projects').filter(p => names.indexOf(String(p.client || '').trim().toLowerCase()) >= 0 && p.status !== 'lemondva')
    .map(p => ({ p: p, vids: parseVideos_(p.videos).filter(v => v && v.st && v.st !== 'torolve') })).filter(x => x.vids.length)
    .sort((a, b) => String(b.p.date || '').localeCompare(String(a.p.date || '')));
  const list = P.map(x => { const n = { tot: x.vids.length, kesz: x.vids.filter(v => v.st === 'jovahagyva').length, you: x.vids.filter(v => v.st === 'leadva').length };
    return { id: x.p.id, name: String(x.p.name || ''), date: String(x.p.date || ''), done: x.p.status === 'atadva', n: n }; });
  const cur = P.find(x => x.p.id === pid) || P.find(x => x.p.status !== 'atadva') || P[0];
  let board = null;
  if (cur) {
    const now = Date.now(), p = cur.p;
    board = { id: p.id, name: String(p.name || ''), date: String(p.date || ''), due: String(p.dueAt || ''), cols: PORTAL_COLS_.map(c => ({ k: c.k, l: c.l, you: !!c.you, cards: [] })) };
    cur.vids.forEach(v => {
      const ci = PORTAL_COLS_.findIndex(c => c.st.indexOf(v.st) >= 0); if (ci < 0) return;
      const ver = Array.isArray(v.vers) ? v.vers.length + 1 : 1, fix = Math.max(0, ver - 1);
      const lk = (v.st === 'leadva' || v.st === 'jovahagyva') && v.cl && Number(v.clX || 0) > now ? FRONTEND_URL + '/' + v.cl : '';
      board.cols[ci].cards.push({ n: String(v.name || ''), foto: v.k === 'foto', ver: ver, fix: (v.st === 'modositas' || (ci === 1 && fix > 0)) ? fix : 0, lk: lk });
    });
  }
  return { email: A.email, clients: A.clients.map(c => String(c.name || '')), list: list, board: board };
}
/** az ügyfél adatlapján: kik léphetnek be (csak ügyvezető / termelési vezető) */
function portalSet_(u, a) {
  if (u.role !== 'admin' && u.role !== 'editor') throw new Error('FORBIDDEN');
  a = a || {}; const cid = str_(a.clientId, 64);
  const em = (Array.isArray(a.emails) ? a.emails : []).map(x => String(x || '').trim().toLowerCase()).filter((x, i, arr) => MAIL_RE_.test(x) && arr.indexOf(x) === i).slice(0, 30);
  if (em.some(x => x.slice(-('@' + COMPANY_DOMAIN).length) === '@' + COMPANY_DOMAIN)) throw new Error('Saját (Lumos Motion) cím nem adható meg ügyfélként.');
  let out = null;
  withLock_(() => { const sh = sheetFor_('clients'), row = findRow_(sh, cid); if (!row) throw new Error('Az ügyfél nem található.');
    const c = readRow_('clients', sh, row); c.portal = em.length ? JSON.stringify({ emails: em, at: now_(), by: u.name }) : ''; c.updatedAt = now_(); putRow_('clients', sh, c, row); dbFlush_(); out = c; });
  logEvent_(u, 'Ügyfélportál hozzáférés', String(out.name || ''), em.join(', ') || '(nincs)');
  return { client: out, emails: em };
}
