/* ===================== SZERZŐDÉS KÜLDÉSE AZ ÜGYFÉLNEK (Új szerződés, 3. lépés) ===================== */
function contractSender_(u) {
  const owner = loadUsers_().find(x => x.id === u.id) || u;
  const f = sigFields_(owner) || { name: owner.name || '', email: sigKey_(owner.email || ''), title: '', phone: '', photo: '' };
  const c = sigCustom_(owner.email || ''), sig = c ? { html: c, text: plainText_(c.replace(/<\/(div|tr|p|table)>/gi, '\n')).replace(/\n{3,}/g, '\n\n').trim() } : sigBuild_(f);
  return { owner: owner, f: f, sig: sig };
}
function contractSig_(u) { const r = contractSender_(u), o = mailOptsFor_(r.owner, ''); return { name: r.f.name || r.owner.name, email: r.owner.email || '', sigHtml: r.sig.html, from: o.__dwd || o.from || Session.getEffectiveUser().getEmail() || '' }; }
/** a: {client, to, cc, subject, body, pdf (base64), fileName, save, kind} – a szerződés PDF-je mellékletként; kérésre az ügyfél mappájába is mentjük */
function contractSend_(u, a) {
  a = a || {}; const r = contractSender_(u);
  const tos = str_(a.to, 600).split(/\s*,\s*/).filter(Boolean).slice(0, 8); if (!tos.length || !tos.every(x => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x))) throw new Error('Adj meg érvényes e-mail címet.');
  const b64 = String(a.pdf || ''); if (!b64 || b64.length > 12 * 1024 * 1024) throw new Error('Hiányzik a szerződés PDF-je.');
  const client = str_(a.client, 160).trim(), subj = str_(a.subject, 200).trim() || ('Szerződés – ' + client), body = str_(a.body, 6000);
  const fname = str_(a.fileName, 120).replace(/[\\/:*?"<>|]+/g, '-') || 'Szerzodes.pdf';
  const html = '<div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.55">' + mailTextHtml_(body) + '</div><br>' + r.sig.html;
  const opts = mailOptsFor_(r.owner, html); opts.__keepFrom = 1; opts.attachments = [Utilities.newBlob(Utilities.base64Decode(b64), 'application/pdf', fname)];
  if (a.cc && /@/.test(String(a.cc))) opts.cc = str_(a.cc, 300);
  const live = clientMailLive_(), to = live ? tos.join(', ') : String(u.email || '');
  const ok = gmailSend_(to, (live ? '' : '[TESZT – valójában neki: ' + tos.join(', ') + '] ') + subj, mailTextPlain_(body) + '\n\n' + r.sig.text, opts);
  if (!ok) throw new Error('Az e-mail nem ment ki (az e-mailek szünetelnek?).');
  logEvent_(u, 'Szerződés elküldve', client, tos.join(', '));
  let status = null; if (live && (a.dealId || a.projectId)) { try { status = ctStatusSet_(u, { dealId: a.dealId, projectId: a.projectId, status: 'kikuldve' }); } catch (e) { Logger.log('Szerződés-állapot: ' + e); } }
  let saved = null; if (a.save && client) { try { saved = clientDocUpload_(u, { client: client, b64: b64, name: fname, mime: 'application/pdf', kind: a.kind === 'keret' ? 'keret' : 'egyeb', draft: true });   // kiküldött tervezet – nem aláírt
    if (a.docx) { try { clientDocUpload_(u, { client: client, b64: String(a.docx), name: fname.replace(/\.pdf$/i, '') + '.docx', mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', plain: true }); } catch (e) { Logger.log('docx mentés: ' + e); } }
  } catch (e) { saved = { error: String(e && e.message || e) }; } }
  return { ok: true, test: !live, saved: saved, status: status };
}
function sigList_() { const o = {}; loadUsers_().filter(x => (x.role === 'admin' || x.role === 'editor' || x.role === 'sales') && !x.disabled).forEach(x => { const f = sigFields_(x) || { name: x.name, email: sigKey_(x.email), title: '', phone: '', photo: '' }; const c = sigCustom_(x.email); o[x.id] = Object.assign({}, f, { html: c || sigBuild_(f).html, base: sigBuild_(f).html, custom: !!c, set: !!c || !!sigFields_(x) }); }); return o; }
const FRONTEND_LABEL = FRONTEND_URL.replace(/^https?:\/\//, '').replace(/\/$/, '');   // a levelekben így látszik: projekttervezo.lumosmotion.hu

/** Nyersanyag feltöltve – e-mail a vágó(k)nak. a: {projectId, crewIds:[], link, text} */
/** A termelési vezető (vagy az ügyvezető) kipipálja: a nyersanyag fent van – ezzel indulhat a vágó (a kártya feloldódik). on=false: visszavonás. */
function rawMark_(u, a) { a = a || {}; const id = str_(a.projectId, 64), on = a.on !== false; let name = '';
  withLock_(() => { const sh = sheetFor_('projects'), row = findRow_(sh, id); if (!row) throw new Error('A projekt nem található.'); const p = readRow_('projects', sh, row); name = p.name; p.rawSentAt = on ? today_() : ''; putRow_('projects', sh, p, row); dataBump_(); dbFlush_(); });
  try { const P = PropertiesService.getScriptProperties(), k = 'rawMail:' + id, cur = P.getProperty(k), c = cur ? JSON.parse(cur) : null;   // kézi kipipálás: levél nem ment ki – ezt is megjegyezzük, hogy az „E-mail” gomb ne keressen hiába
    if (on && !c) P.setProperty(k, JSON.stringify({ manual: true, by: u.name || '', at: new Date().toISOString() })); else if (!on && c && c.manual) P.deleteProperty(k); } catch (e) {}
  logEvent_(u, on ? 'Nyersanyag feltöltve – kipipálva' : 'Nyersanyag kipipálás visszavonva', name, ''); return { rawSentAt: on ? today_() : '' }; }
/** Archived notification or exact historical sent-message match. */
function rawMailGet_(u, a) {
  const id = str_(a && a.projectId, 64), sh = sheetFor_('projects'), row = findRow_(sh,id);
  if (!row) throw new Error('A projekt nem található.');
  const p = readRow_('projects',sh,row), props = PropertiesService.getScriptProperties(), key = 'rawMail:'+id;
  const saved = props.getProperty(key); if (saved) return rawMailSig_(JSON.parse(saved));
  if (!p.rawSentAt) return null;
  /* régebbi levél: a küldő postafiókjának Elküldött mappájában keressük (a projekt nevével a tárgyban, a jelölés napja körül); a találatot megjegyezzük */
  const day = String(p.rawSentAt).slice(0,10), d0 = new Date(day + 'T00:00:00'), fmt = d => Utilities.formatDate(d, 'Europe/Budapest', 'yyyy/MM/dd');
  const q = 'in:sent subject:"Nyersanyag feltöltve" after:' + fmt(new Date(d0.getTime() - 3 * 864e5)) + ' before:' + fmt(new Date(d0.getTime() + 4 * 864e5));
  const want = ('Nyersanyag feltöltve – ' + p.name).toLowerCase(), hits = [];
  try { GmailApp.search(q, 0, 50).forEach(t => t.getMessages().forEach(m => { if (String(m.getSubject()).toLowerCase().indexOf(want) < 0) return;
    hits.push({ to: [m.getTo()], subject: m.getSubject(), text: m.getPlainBody(), at: m.getDate().toISOString() }); })); } catch (e) { Logger.log('rawMailGet: ' + e); }
  if (!hits.length) return { missing: true };   // nincs levél: valószínűleg kézzel lett kipipálva (vagy más postafiókjából ment ki)
  hits.sort((x, y) => y.at < x.at ? -1 : 1); try { props.setProperty(key, JSON.stringify(hits[0])); } catch (e) {}
  return rawMailSig_(hits[0]);
}
/** A kiküldött levél megjelenítéséhez a küldő rendes (képes, formázott) aláírása: a küldőt a mentett címből, régebbi levélnél az aláírásban szereplő
    e-mail-címből ismerjük fel; a szöveges aláírás ilyenkor lemarad a levél végéről, helyette a formázott jelenik meg. */
function rawMailSig_(m) {
  if (!m || m.manual || m.missing) return m;
  try { const txt = String(m.text || ''), si = txt.search(/\n\s*(Üdvözlettel|Köszönettel|Üdv)[,!]?\s*\n/), sigT = si >= 0 ? txt.slice(si) : '';
    let em = String(m.by || '').toLowerCase(); if (!em) { const x = /[\w.+-]+@lumosmotion\.(com|hu)/i.exec(sigT); em = x ? x[0].toLowerCase() : ''; }
    const us = em ? loadUsers_().find(x => String(x.email || '').toLowerCase() === em) : null, sig = us ? signatureFor_(us) : null;
    if (sig && sig.html) return Object.assign({}, m, { text: si >= 0 ? txt.slice(0, si).trim() : txt, sigHtml: sigSanitize_(sig.html, 30000), byName: us.name || '' }); } catch (e) { Logger.log('rawMailSig_: ' + e); }
  return m; }
function rawNotify_(u, a) {
  a = a || {};
  const sh = sheetFor_('projects'), row = findRow_(sh, str_(a.projectId, 64)); if (!row) throw new Error('A projekt nem található.');
  const p = readRow_('projects', sh, row), crew = byId_(readAll_('crew'));
  const ids = (Array.isArray(a.crewIds) ? a.crewIds : []).map(x => str_(x, 64)), to = ids.map(id => crew[id] && crew[id].email).filter(e => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(e || '')));
  /* nem kell nyersanyagot feltölteni (pl. a vágó a saját gépén dolgozik / maga forgatta): a vezető jelöli, levél nélkül – Ervin, 2026-12-04 */
  if (a.none) { if (!u || (u.role !== 'admin' && u.role !== 'editor')) throw new Error('Ezt csak az ügyvezető vagy a termelési vezető jelölheti.');
    withLock_(() => { const sh2 = sheetFor_('projects'), r2 = findRow_(sh2, p.id); if (!r2) return; const q = readRow_('projects', sh2, r2); if (!q.rawSentAt) { q.rawSentAt = today_(); putRow_('projects', sh2, q, r2); dataBump_(); dbFlush_(); } });
    PropertiesService.getScriptProperties().setProperty('rawMail:' + p.id, JSON.stringify({ manual: true, none: true, by: u.name, at: new Date().toISOString() })); logEvent_(u, 'Nyersanyag', p.name, 'nem kell feltölteni'); return { sentTo: [], none: true }; }
  /* a vágó maga a küldő (pl. a termelési vezető az egyetlen vágó): nincs levél, csak rögzítjük, hogy fent van a nyersanyag – Ervin, 2026-12-04 */
  if (a.self) { if (ids.length && ids.every(id => id === u.crewId)) { withLock_(() => { const sh2 = sheetFor_('projects'), r2 = findRow_(sh2, p.id); if (!r2) return; const q = readRow_('projects', sh2, r2); if (!q.rawSentAt) { q.rawSentAt = today_(); putRow_('projects', sh2, q, r2); dataBump_(); dbFlush_(); } });
      PropertiesService.getScriptProperties().setProperty('rawMail:' + p.id, JSON.stringify({ manual: true, by: u.name, at: new Date().toISOString() })); logEvent_(u, 'Nyersanyag feltöltve', p.name, 'saját vágás – e-mail nélkül'); return { sentTo: [], self: true }; }
    throw new Error('Ehhez a projekthez más vágó is tartozik – neki e-mailt kell küldeni.'); }
  if (!to.length && !a.none && !a.self) throw new Error('A kiválasztott vágónak nincs e-mail-címe a Stáb listában.');
  const link = /^https:\/\//i.test(String(a.link || '')) ? str_(a.link, 500) : '', text = str_(a.text, 5000), sig = signatureFor_(u);
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const rT = link ? mailBtnText_(text, link) : text;   // a nyersanyag linkje egységes Lumos-gomb (2026-12-13)
  const html = '<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;color:#111;line-height:1.5">' + (link ? mailBtnHtml_(mailTextHtml_(rT), link, 'Nyersanyag megnyitása') : mailTextHtml_(text)) + '</div>' + (sig ? '<br>' + sig.html : '');
  const opts = mailOptsFor_(u, html); { const own = ownDomain_(); if (to.length && to.every(x => isInternalMail_(x, own))) internalFrom_(opts, own); } delete opts.__actor;   // belső címzettek: az info@-ról
  sendAs_(to.join(','), subj_('Nyersanyag feltöltve – ' + p.name), (link ? mailBtnPlain_(rT, link) : text) + (sig ? '\n\n' + sig.text : ''), opts);
  logEvent_(u, 'Nyersanyag feltöltve', p.name, 'E-mail a vágónak: ' + to.join(', ') + (link ? ' · ' + link : ''));
  try { if (!p.rawSentAt) { withLock_(() => { const sh2 = sheetFor_('projects'), r2 = findRow_(sh2, p.id); if (!r2) return; const q = readRow_('projects', sh2, r2); q.rawSentAt = today_(); putRow_('projects', sh2, q, r2); dataBump_(); dbFlush_(); }); } } catch (e) {}   // a levél egyben a kipipálás is
  PropertiesService.getScriptProperties().setProperty('rawMail:'+p.id, JSON.stringify({to:to,subject:subj_('Nyersanyag feltöltve – '+p.name),text:text+(sig?'\n\n'+sig.text:''),at:new Date().toISOString(),by:String(u.email||'').toLowerCase()}));
  return { sentTo: to };
}
/** A kész videók linkjeinek módosítása (lezárt projektnél is): ügyvezető / termelési vezető. a: {projectId, link, links, pass} */
function setDeliveryLinks_(u, a) {
  a = a || {};
  if (u.role !== 'admin' && u.role !== 'editor') throw new Error('FORBIDDEN: ehhez nincs jogosultságod.');
  const pid = str_(a.projectId, 64), link = str_(a.link, 500);
  if (!/^https:\/\/\S+$/i.test(link)) throw new Error('A videók linkje https:// kezdetű legyen.');
  let p;
  withLock_(() => {
    const sh = sheetFor_('projects'), row = findRow_(sh, pid); if (!row) throw new Error('A projekt nem található.');
    p = readRow_('projects', sh, row);
    if (p.status === 'atadva' && u.role !== 'admin') throw new Error('A projekt már át van adva – a videók linkje nem módosítható (ügyvezetőként a projekt felnyitásával lehet).');   // az ügyvezető a felnyitott (Kész) projektnél módosíthatja
    p.deliveryLink = link; if (Array.isArray(a.links)) p.deliveryLinks = JSON.stringify(parseLinks_(a.links)); if (a.pass !== undefined) p.deliveryPass = str_(a.pass, 120);
    p.updatedAt = now_(); p.updatedBy = u.name; p.mutationId = Utilities.getUuid();
    putRow_('projects', sh, p, row); dataBump_(); dbFlush_();
  });
  logEvent_(u, 'Kész videók linkje módosítva', p.name, link);
  return { project: projectView_(fullProject_(p), u) };
}
/** A vágó leadja a videókat: link + értesítés az ügyvezetőnek és/vagy a termelési vezetőnek; a projekt „Videók jóváhagyásra várnak” lesz. a: {projectId, link, note, notify:['admin','editor']} */
/** A leadási értesítő lehetséges címzettjei (ügyvezető, termelési vezető) – a vágó a leadás ablakában látja, kik kapják. */
function deliverRecipients_(u) {
  return loadUsers_().filter(x => !x.disabled && x.email && (x.role === 'admin' || x.role === 'editor')).map(x => ({ role: x.role, name: x.name || '', email: x.email }));
}
function crewDeliver_(u, a) {
  a = a || {};
  const pid = str_(a.projectId, 64), link = str_(a.link, 500);
  if (!/^https:\/\/\S+$/i.test(link)) throw new Error('A videók linkje https:// kezdetű legyen.');
  const isCutter = readAll_('crewAssign').some(r => r.projectId === pid && r.crewId === u.crewId && r.role === 'Vágó');
  if (u.role !== 'admin' && u.role !== 'editor' && !isCutter) throw new Error('Csak a projekt vágója adhatja le a videókat.');
  const notify = (Array.isArray(a.notify) ? a.notify : []).filter(x => x === 'admin' || x === 'editor');
  const pick = Array.isArray(a.emails) ? a.emails.map(x => String(x || '').trim().toLowerCase()).filter(Boolean) : null;   // a leadás ablakában kipipált címzettek
  if (pick ? !pick.length : !notify.length) throw new Error('Válaszd ki, kinek menjen értesítés.');
  let p;
  withLock_(() => {
    const sh = sheetFor_('projects'), row = findRow_(sh, pid); if (!row) throw new Error('A projekt nem található.');
    p = readRow_('projects', sh, row);
    if (p.status === 'atadva' || p.status === 'lemondva') throw new Error('A projekt már le van zárva.');
    p.deliveryLink = link; if (Array.isArray(a.links)) p.deliveryLinks = JSON.stringify(parseLinks_(a.links)); p.deliveryPass = str_(a.pass, 120); if (a.note !== undefined) p.deliveryNotes = str_(a.note, 3000);
    p.status = 'jovahagyas'; p.leadvaAt = p.leadvaAt || today_();
    const sd = String(p.stepsDone || '').split(',').filter(String); ['tervezes', 'helyszin', 'utomunka'].forEach(x => { if (sd.indexOf(x) < 0) sd.push(x); }); p.stepsDone = sd.join(',');
    p.updatedAt = now_(); p.updatedBy = u.name; p.mutationId = Utilities.getUuid();
    putRow_('projects', sh, p, row); dataBump_(); dbFlush_();
  });
  const to = []; try { loadUsers_().forEach(x => { if (x.disabled || !x.email || (x.role !== 'admin' && x.role !== 'editor')) return; const ok = pick ? pick.indexOf(String(x.email).toLowerCase()) >= 0 : notify.indexOf(x.role) >= 0; if (ok && to.indexOf(x.email) < 0) to.push(x.email); }); } catch (e) { }
  if (to.length) {
    const url = projLink_(p), note = str_(a.note, 3000);
    const first = huFirst_(u.name) || String(u.name || '');   // csak a keresztnév: Fodor Kata → Kata
    const one = a.single === true;   // egyetlen videó: egyes szám
    let text = first + (one ? ' elkészítette a videót – jóváhagyásra vár.' : ' elkészítette a videókat – jóváhagyásra várnak.')   /* a projekt neve a tárgyban van */ + (note ? '\n\nMegjegyzés: ' + note : '') + '\n\n' + (one ? 'Videó: ' : 'Videók: ') + [link].concat(parseLinks_(p.deliveryLinks)).join('\n') + (p.deliveryPass ? '\nJelszó: ' + p.deliveryPass : '') + '\n\nProjekt: ' + url;
    const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const custom = sigSanitize_(String(a.html || ''), 30000);   // a vágó a leadás ablakában átírhatta a levelet
    const html = '<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;color:#111;line-height:1.5">' + (custom || esc(text).replace(/\n/g, '<br>').replace(/(https:\/\/[^\s<]+)/g, '<a href="$1">$1</a>')) + '</div>';
    if (custom) text = plainText_(custom);
    const opts = mailOptsFor_(u, html); { const own = ownDomain_(); if (to.length && to.every(x => isInternalMail_(x, own))) internalFrom_(opts, own); } delete opts.__actor;   // belső címzettek: az info@-ról
    try { sendAs_(to.join(','), subj_((a.single === true ? 'Videó' : 'Videók') + ' leadva – ' + p.name), text, opts); } catch (e) { Logger.log('Leadás e-mail hiba: ' + e); }
  }
  logEvent_(u, 'Videók leadva', p.name, link + (to.length ? ' · értesítve: ' + to.join(', ') : ''));
  return { project: projectView_(fullProject_(p), u), notified: to };
}
/** Meghívó Google-fiókos belépéshez (PIN nélkül). */
function sendInviteMail_(user, actor, editedHtml) {
  const m = inviteMailBuild_(user, actor);
  let html = m.html, text = m.text;
  if (editedHtml) { const h = payCleanHtml_(editedHtml); if (h.replace(/<[^>]*>/g, '').trim().length >= 20) { html = h; text = payHtmlText_(h); } }   // az előnézetben átírt változat
  let opts;
  if (actor && actor.email) opts = mailOptsFor_(actor, html);   // a meghívót küldő ügyvezető nevében, a saját aláírásával
  else { opts = { htmlBody: html, name: 'Lumos Motion', replyTo: MAIL_REPLY_TO }; try { if (GmailApp.getAliases().indexOf(MAIL_FROM) >= 0) opts.from = MAIL_FROM; } catch (e) {} }
  gmailSend_(user.email, m.subject, text, opts, 'invite');
}
/** A meghívó levél tartalma (a küldés és a Beállítások előnézete is ezt használja). */
function inviteMailBuild_(user, actor) {
  const url = appUrl_() || FRONTEND_URL, sig = signatureFor_(actor), first = huFirst_(String(user.name || '')) || user.name;
  const intro = 'Hozzáférést kaptál a ' + APP_TITLE + ' alkalmazáshoz.';
  const other = emailGoogleKind_(user.email) === 'other';   /* nem Google-os cím: leírjuk, hogyan lesz hozzá Google-fiók (a meglévő címmel, új Gmail nélkül) */
  const howT = other ? ['', 'Fontos: a belépéshez Google-fiók kell. Ha ehhez a címhez (' + user.email + ') még nincs Google-fiókod, pár perc alatt létrehozhatod, új Gmail-cím nélkül:',
    '1. Nyisd meg: https://accounts.google.com/signup', '2. Add meg a neved, majd a következő lépésnél válaszd a „Meglévő e-mail-cím használata” lehetőséget.', '3. Írd be ezt a címet: ' + user.email + ', és erősítsd meg a kódot, amit oda küld a Google.', 'Ezután már be tudsz lépni az appba.'] : [];
  const howH = other ? '<div style="margin:14px 0;padding:12px 14px;background:#fff7e6;border-left:4px solid #e0a100;border-radius:0 8px 8px 0"><p style="margin:0 0 6px"><b>Fontos:</b> a belépéshez Google-fiók kell. Ha ehhez a címhez (<b>' + escapeHtml_(user.email) + '</b>) még nincs Google-fiókod, pár perc alatt létrehozhatod, új Gmail-cím nélkül:</p><ol style="margin:0;padding-left:20px"><li>Nyisd meg: <a href="https://accounts.google.com/signup">accounts.google.com/signup</a></li><li>Add meg a neved, majd a következő lépésnél válaszd a <b>„Meglévő e-mail-cím használata”</b> lehetőséget.</li><li>Írd be ezt a címet: <b>' + escapeHtml_(user.email) + '</b>, és erősítsd meg a kódot, amit oda küld a Google.</li></ol><p style="margin:6px 0 0">Ezután már be tudsz lépni az appba.</p></div>' : '';
  const lines = ['Kedves ' + first + ',', '', intro, '',
    'Belépés: nyisd meg a ' + FRONTEND_LABEL + ' oldalt, és kattints a „Bejelentkezés Google-fiókkal” gombra.',
    'Ezzel a Google-fiókkal lépj be: ' + user.email].concat(howT, ['', sig ? sig.text : MAIL_SIGNATURE_TEXT]);
  const html = '<div style="font-family:Arial,Helvetica,sans-serif;color:#111111;line-height:1.5;font-size:14px"><p>Kedves ' + escapeHtml_(first) + ',</p><p>' + escapeHtml_(intro) + '</p>'
    + '<p>Belépés: nyisd meg a <a href="' + escapeHtml_(url) + '">' + escapeHtml_(FRONTEND_LABEL) + '</a> oldalt, és kattints a <b>„Bejelentkezés Google-fiókkal”</b> gombra.</p>'
    + '<p>Ezzel a Google-fiókkal lépj be: <b>' + escapeHtml_(user.email) + '</b></p>' + howH + '<div style="margin-top:18px">' + (sig ? sig.html : '<p>' + MAIL_SIGNATURE_HTML + '</p>') + '</div></div>';
  return { subject: APP_TITLE + ' App – meghívó', text: lines.join('\n'), html: html, from: actor && actor.email ? (actor.name || '') + ' · Lumos Motion <' + actor.email + '>' : 'Lumos Motion <' + MAIL_FROM + '>' };
}

/** Gyors letiltás / engedélyezés a felhasználólistából. Letiltáskor minden eszközön azonnal kilépteti. */
function setUserDisabled_(arg, self) {
  const id = String(arg && arg.id || ''), dis = !!(arg && arg.disabled);
  return withLock_(() => {
    const users = loadUsers_();
    const u = users.find(x => x.id === id);
    if (!u) throw new Error('A felhasználó nem található.');
    if (dis && self && u.id === self.id) throw new Error('Saját magadat nem tilthatod le.');
    if (dis && u.role === 'admin' && !u.disabled && users.filter(x => x.role === 'admin' && !x.disabled).length < 2) throw new Error('Legalább egy aktív ügyvezetőnek maradnia kell.');
    u.disabled = dis;
    if (dis) revokeSessionsOf_(u.id);
    saveUsers_(users);
    return { users: users.map(adminListUser_), name: u.name };
  });
}

/** EGYSZER FUTTATANDÓ a szerkesztőből: létrehozza a munkalapokat és a SETUP_USERS felhasználókat (meghívóval). */
function setup() {
  ownerOnly_();
  Object.keys(TABLES).forEach(k => {
    const sh = sheetFor_(k);
    sh.getRange(1, 1, Math.max(2, sh.getMaxRows()), TABLES[k].cols.length).setNumberFormat('@');
  });
  logSheet_();
  ['Sheet1', 'Munkalap1', 'Munkalap 1'].forEach(n => {
    const sh = ss_().getSheetByName(n);
    if (sh && sh.getLastRow() === 0 && ss_().getSheets().length > 1) ss_().deleteSheet(sh);
  });
  SETUP_USERS.forEach(r => {
    if (String(r[0]).trim().length < 2) throw new Error('Hibás név: ' + r[0]);
    if (ROLES.indexOf(r[1]) < 0) throw new Error('Hibás szerepkör: ' + r[1] + ' (admin | editor)');
  });
  if (!SETUP_USERS.some(r => r[1] === 'admin')) throw new Error('Legalább egy ügyvezető kell.');
  withLock_(() => {
    const users = loadUsers_();
    SETUP_USERS.forEach(r => {
      const name = String(r[0]).trim(), email = String(r[2] || '').trim().toLowerCase();
      if (!email) throw new Error('A SETUP_USERS listában mindenkinek kell e-mail-cím (ezzel lép be): ' + name);
      let u = users.find(x => String(x.email || '').toLowerCase() === email);
      if (u) { Logger.log('Már létezik, kihagyva: ' + name + ' (' + r[1] + ').'); return; }
      u = newUserRecord_(name, r[1], '', email);
      users.push(u);
      saveUsers_(users);
      Logger.log('Felhasználó létrehozva: ' + name + ' (' + r[1] + ')');
      if (email) { try { sendInviteMail_(u); Logger.log('Meghívó elküldve: ' + email); } catch (e) { Logger.log('A meghívó nem ment ki: ' + e); } }
    });
  });
  Logger.log('Kész. A munkalapok: ' + Object.keys(TABLES).map(k => TABLES[k].tab).join(', ') + ', ' + LOG_TAB);
}

function cleanupSessions_(props) {
  const now = Date.now(), all = props.getProperties();
  Object.keys(all).forEach(k => {
    if (k.indexOf('LUMOS_PM_LOCK_') === 0 || k === 'PIN_LOGIN_ENABLED') { props.deleteProperty(k); return; }   // a megszűnt PIN-es belépés maradványai
    if (k.indexOf(SESSION_PREFIX) !== 0) return;
    try { const s = JSON.parse(all[k]); if (!s || s.exp < now) props.deleteProperty(k); } catch (e) { props.deleteProperty(k); }
  });
}
function revokeSessionsOf_(uid) {
  const props = PropertiesService.getScriptProperties(), all = props.getProperties();
  Object.keys(all).forEach(k => {
    if (k.indexOf(SESSION_PREFIX) !== 0) return;
    try { if (JSON.parse(all[k]).uid === uid) props.deleteProperty(k); } catch (e) {}
  });
}
/* Napló: az app megnyitása mentett belépéssel is (felhasználónként legfeljebb félóránként egy bejegyzés). */
function appOpenMark_(u) { try { CacheService.getScriptCache().put('lpm_open_' + u.id, '1', 1800); } catch (e) { } }
function logAppOpen_(u) {
  try { const c = CacheService.getScriptCache(), k = 'lpm_open_' + u.id; if (c.get(k)) return; c.put(k, '1', 1800); } catch (e) { }
  logEvent_(u, 'Belépés (app megnyitva)', '', '');
}
function createSession_(u, logAction) {
  const token = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
  const exp = Date.now() + (SESSION_DAYS_BY_ROLE[u.role] || 2) * 86400000;
  const props = PropertiesService.getScriptProperties();
  cleanupSessions_(props);
  props.setProperty(SESSION_PREFIX + sha256hex_(token), JSON.stringify({ uid: u.id, exp: exp }));
  logEvent_(u, logAction, '', '');
  appOpenMark_(u);
  return { token: token, exp: exp, user: publicUser_(u) };
}

function googleClientId_() {
  return String(PropertiesService.getScriptProperties().getProperty('GOOGLE_CLIENT_ID') || GOOGLE_CLIENT_ID || '').trim();
}

/** Belépés Google-fiókkal: a Google által aláírt azonosító tokent a Google ellenőrző végpontjával hitelesítjük,
    majd az e-mail-cím alapján megkeressük a felhasználót. Céges címnél csak a Workspace-fiók (hd) fogadható el. */
function googleLogin(credential) {
  const clientId = googleClientId_();
  if (!clientId) throw new Error('A Google-belépés még nincs beállítva.');
  credential = String(credential || '');
  if (!/^[\w-]+\.[\w-]+\.[\w-]+$/.test(credential) || credential.length > 4096) throw new Error('Érvénytelen Google-belépés.');
  const cache = CacheService.getScriptCache();
  if (cache.get('pm_glock')) throw new Error('Túl sok sikertelen próbálkozás. Próbáld újra 10 perc múlva.');
  const fail = msg => { const n = Number(cache.get('pm_gfail') || 0) + 1; cache.put('pm_gfail', String(n), 600); if (n >= 20) cache.put('pm_glock', '1', 600); Utilities.sleep(500); throw new Error(msg); };
  let info;
  try {
    const res = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(credential), { muteHttpExceptions: true });
    if (res.getResponseCode() !== 200) fail('A Google-belépés nem sikerült. Próbáld újra.');
    info = JSON.parse(res.getContentText());
  } catch (e) { if (String(e.message || e).indexOf('Google-belépés') >= 0) throw e; throw new Error('A Google-belépés most nem érhető el. Próbáld újra.'); }
  const iss = String(info.iss || '');
  if (info.aud !== clientId || (iss !== 'accounts.google.com' && iss !== 'https://accounts.google.com')) fail('Érvénytelen Google-belépés.');
  if (Number(info.exp || 0) * 1000 < Date.now()) fail('A Google-belépés lejárt. Próbáld újra.');
  if (String(info.email_verified) !== 'true') fail('Ez a Google-fiók nincs megerősítve.');
  const email = String(info.email || '').toLowerCase();
  if (email.slice(-(COMPANY_DOMAIN.length + 1)) === '@' + COMPANY_DOMAIN && String(info.hd || '').toLowerCase() !== COMPANY_DOMAIN)
    fail('A céges címmel csak a Lumos Motion Google Workspace-fiókkal lehet belépni.');
  const u = loadUsers_().find(x => String(x.email || '').toLowerCase() === email && !x.disabled);
  if (!u) fail('Ehhez a Google-fiókhoz (' + email + ') nincs hozzáférésed.');
  return createSession_(u, 'Belépés Google-lel');
}

function authUser_(token) {
  token = String(token || '');
  if (!/^[0-9a-f]{64}$/.test(token)) throw new Error('AUTH_REQUIRED');
  const raw = PropertiesService.getScriptProperties().getProperty(SESSION_PREFIX + sha256hex_(token));
  let s = null; try { s = raw ? JSON.parse(raw) : null; } catch (e) {}
  if (!s || s.exp < Date.now()) throw new Error('AUTH_REQUIRED');
  const u = loadUsers_().find(x => x.id === s.uid);
  if (!u || u.disabled) throw new Error('AUTH_REQUIRED');
  /* csúszó lejárat (2026-12-12): használat közben a munkamenet nem jár le – naponta legfeljebb egyszer meghosszabbítjuk (csak az Apps Scriptben; a gyors út nem ír beállítást) */
  if (typeof isFastRt_ !== 'function' || !isFastRt_()) { const full = (SESSION_DAYS_BY_ROLE[u.role] || 2) * 864e5;
    if (s.exp - Date.now() < full - 864e5) { try { s.exp = Date.now() + full; PropertiesService.getScriptProperties().setProperty(SESSION_PREFIX + sha256hex_(token), JSON.stringify(s)); SESS_EXT_ = true; } catch (e) { } } }
  // Ügyvezetői előnézet: a munkamenet szerepköre átmenetileg termelési vezető vagy szakember, így a háttér pontosan
  // úgy szűr és engedélyez, mint annál a szerepkörnél. Csak ügyvezető kapcsolhatja be, és bármikor visszaállíthatja.
  if (s.viewAs && u.role === 'admin' && s.viewAs.role === 'sales' && s.viewAs.userId) {   // egy adott értékesítő szemével: az ő lehetőségei, jutaléka, kifizetései (a naplóban az ügyvezető neve marad)
    const su = loadUsers_().find(x => x.id === s.viewAs.userId && x.role === 'sales');
    if (su) return Object.assign({}, u, { id: su.id, role: 'sales', crewId: String(su.crewId || ''), realRole: 'admin', viewAs: s.viewAs });
  }
  if (s.viewAs && u.role === 'admin' && s.viewAs.role === 'sales') return Object.assign({}, u, { role: 'sales', crewId: u.crewId || ((readAll_('crew').find(c => String(c.email || '').toLowerCase() === String(u.email || '').toLowerCase() || c.name === u.name) || {}).id) || '', realRole: 'admin', viewAs: s.viewAs });
  if (s.viewAs && u.role === 'admin' && (s.viewAs.role === 'editor' || s.viewAs.role === 'crew'))
    return Object.assign({}, u, { role: s.viewAs.role, crewId: s.viewAs.role === 'crew' ? String(s.viewAs.crewId || '') : (u.crewId || ((readAll_('crew').find(c => String(c.email || '').toLowerCase() === String(u.email || '').toLowerCase() || c.name === u.name) || {}).id) || ''), realRole: 'admin', viewAs: s.viewAs });
  if (s.viewAs && u.role === 'editor' && s.viewAs.role === 'crew')   // a termelési vezető is megnézheti egy szakember szemével
    return Object.assign({}, u, { role: 'crew', crewId: String(s.viewAs.crewId || ''), realRole: 'editor', viewAs: s.viewAs });
  return u;
}

function setViewAs_(token, u, arg) {
  const ed = u.realRole ? u.realRole === 'editor' : u.role === 'editor';   /* a valódi szerepkör számít: az ügyvezető termelési v. nézetből is válthat értékesítőre */
  if (u.role !== 'admin' && u.realRole !== 'admin' && !ed) throw new Error('FORBIDDEN: ehhez nincs jogosultságod.');
  const role = String(arg && arg.role || '');
  if (ed && role && role !== 'crew' && role !== 'editor' && role !== 'admin') throw new Error('FORBIDDEN: termelési vezetőként csak szakember nézetre válthatsz.');
  let view = null;
  if (role === 'editor') view = ed ? null : { role: 'editor' };
  else if (role === 'sales') {
    const uid = str_(arg && arg.userId, 64), su = uid ? loadUsers_().find(x => x.id === uid && x.role === 'sales') : null;
    if (uid && !su) throw new Error('Az értékesítő nem található.');
    view = su ? { role: 'sales', userId: su.id, crewName: su.name } : { role: 'sales' };
  }
  else if (role === 'crew') {
    const cid = str_(arg && arg.crewId, 64), c = readAll_('crew').find(x => x.id === cid);
    if (!c) throw new Error('Válaszd ki, melyik szakember szemével nézed az appot.');
    view = { role: 'crew', crewId: cid, crewName: c.name };
  } else if (role && role !== 'admin') throw new Error('Ismeretlen nézet.');
  const props = PropertiesService.getScriptProperties(), key = SESSION_PREFIX + sha256hex_(String(token));
  const sess = JSON.parse(props.getProperty(key) || 'null');
  if (!sess) throw new Error('AUTH_REQUIRED');
  if (view) sess.viewAs = view; else delete sess.viewAs;
  props.setProperty(key, JSON.stringify(sess));
  return { ok: true };
}

function saveUser_(arg, actor) {
  const a = arg && typeof arg === 'object' ? arg : {};
  const name = String(a.name || '').trim().replace(/\s+/g, ' ');
  const role = String(a.role || '');
  const crewId = String(a.crewId || '').trim().slice(0, 64);
  const email = String(a.email || '').trim().toLowerCase();
  if (name.length < 2 || name.length > 60) throw new Error('A név 2–60 karakter lehet.');
  if (ROLES.indexOf(role) < 0) throw new Error('Válassz szerepkört: Ügyvezető, Termelési vezető, Szakember vagy Értékesítő.');
  if (role === 'crew' && !crewId) throw new Error('Szakembernél válaszd ki, melyik munkatárs a stáblistában – csak az ő beosztásait fogja látni.');
  if (!email || email.length > 160 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Érvényes e-mail-cím szükséges: ezzel a Google-fiókkal lép be a felhasználó.');
  const comp = role === 'sales' ? salesComp_(a) : null;   // értékesítő: fix fizetés és jutalék
  let target = null, list = null, isNew = false;
  withLock_(() => {
    const users = loadUsers_();
    if (users.some(u => u.id !== a.id && String(u.email || '').toLowerCase() === email)) throw new Error('Ezzel az e-mail-címmel már van felhasználó.');
    if (role === 'admin' && users.some(u => u.id !== a.id && u.role === 'admin')) throw new Error('Csak egy ügyvezető lehet. Válassz Termelési vezető vagy Szakember szerepkört.');
    const otherEd = users.find(u => u.id !== a.id && u.role === 'editor');
    if (role === 'editor' && otherEd) throw new Error('Csak egy termelési vezető lehet (jelenleg: ' + otherEd.name + '). Előbb töröld őt, vagy állítsd Szakemberre.');
    let u = a.id ? users.find(x => x.id === a.id) : null;
    if (a.id && !u) throw new Error('A felhasználó nem található.');
    if (!u) {
      u = newUserRecord_(name, role, crewId, email);
      if (comp) Object.assign(u, comp);
      users.push(u);
    } else {
      const willDisable = a.disabled === true;
      if (u.role === 'admin' && !u.disabled && (role !== 'admin' || willDisable) && users.filter(x => x.role === 'admin' && !x.disabled).length < 2)
        throw new Error('Legalább egy aktív ügyvezetőnek maradnia kell.');
      const roleChanged = u.role !== role, emailChanged = String(u.email || '').toLowerCase() !== email;
      u.name = name; u.role = role; u.crewId = crewId; u.disabled = willDisable; u.email = email;
      if (comp) {   // a fix fizetés változása hónaptól érvényes: a korábbi hónapok összege nem íródik át (alapból az aktuális hónaptól)
        const from = /^\d{4}-(0[1-9]|1[0-2])$/.test(String(a.salaryFrom || '')) ? String(a.salaryFrom) : Utilities.formatDate(new Date(), SHEET_TZ, 'yyyy-MM');
        const sal = comp.salary; delete comp.salary; Object.assign(u, comp);
        if (!roleChanged && (a.salaryFrom || sal !== (Number(u.salary) || 0))) salHistSet_(u, from, sal); else if (roleChanged || u.salary == null) { u.salary = sal; delete u.salHist; }
      } else { delete u.salary; delete u.commLow; delete u.commHigh; delete u.commLimit; delete u.salHist; }
      if (willDisable || roleChanged || emailChanged) revokeSessionsOf_(u.id);
    }
    saveUsers_(users);
    target = u; isNew = !a.id;
    list = users.map(adminListUser_);
  });
  let mail = null;
  if (((isNew && a.sendInvite !== false) || (!isNew && a.resendInvite === true)) && target && target.email) {   // új kolléga, vagy újraküldés (pl. javított e-mail-cím)   // új kolléga: meghívó a Google-fiókos belépéshez
    try { sendInviteMail_(target, actor, a.inviteHtml); mail = { sent: true, to: target.email, invite: true }; }
    catch (e) { mail = { sent: false, to: target.email, error: String((e && e.message) || e), invite: true }; }
  }
  return { users: list, mail: mail };
}

/* A termelési vezető is kezelheti a hozzáféréseket, de csak a szakemberekét (ügyvezetőt, termelési vezetőt nem hozhat létre és nem módosíthat). */
function editorUserGuard_(u, newRole, targetId) {
  if (!u || u.role !== 'editor') return;
  if (newRole !== undefined && newRole !== 'crew') throw new Error('Termelési vezetőként csak szakember hozzáférését kezelheted.');
  if (targetId) { const t = loadUsers_().find(x => x.id === String(targetId)); if (t && t.role !== 'crew') throw new Error('Termelési vezetőként csak szakember hozzáférését kezelheted.'); }
}
function deleteUser_(arg, self) {
  const id = String(arg && arg.id || '');
  return withLock_(() => {
    const users = loadUsers_();
    const u = users.find(x => x.id === id);
    if (!u) return users.map(adminListUser_);
    if (u.id === self.id) throw new Error('A saját felhasználódat nem törölheted.');
    if (u.role === 'admin' && !u.disabled && users.filter(x => x.role === 'admin' && !x.disabled).length < 2)
      throw new Error('Legalább egy aktív ügyvezetőnek maradnia kell.');
    const rest = users.filter(x => x.id !== id);
    saveUsers_(rest);
    revokeSessionsOf_(id);
    return rest.map(adminListUser_);
  });
}

/* ===================== AZ EGYETLEN BELÉPÉSI PONT A KLIENSBŐL ===================== */
const READ_ONLY_RPC_ = { perfStats: 1, postNotes: 1, szHistBuyers: 1, clientInvoices: 1, contractTpl: 1, ctTplList: 1, arkPricesGet: 1, arkPricesSet: 1, hubspotSources: 1, deliverRecipients: 1, dataVer: 1, dbPing: 1, geoSearch: 1, driveScan: 1, whoAmI: 1, bootstrap: 1, calendarEvents: 1, crewFinalPreview: 1, eqListPreview: 1, crewInvitePreview: 1, inviteStatus: 1, getLog: 1, listUsers: 1, setViewAs: 1, logout: 1, lookupTaxpayer: 1, hubspotContacts: 1, settingsData: 1, finData: 1, szPdf: 1, szRemindView: 1 };   // ezek nem módosítják a projektadatokat
function rpc(token, name, arg) {
  const res = rpcInner_(token, name, arg);
  if (dbOn_()) dbFlush_();   // biztonság kedvéért: a zároláson kívüli módosítások is mentődjenek
  if (!READ_ONLY_RPC_[String(name)]) dataBump_();   // módosítás után a betöltési gyorsítótár érvénytelen
  return res;
}
function rpcInner_(token, name, arg) {
  const u = authUser_(token); MAIL_ACTOR_ = u || null;
  const role = u.role;
  const deny = () => { throw new Error('FORBIDDEN: ehhez nincs jogosultságod.'); };
  const canEdit = () => { if (role !== 'admin' && role !== 'editor') deny(); };
  const adminOnly = () => { if (role !== 'admin') deny(); };
  switch (String(name)) {
    case 'whoAmI': return publicUser_(u);
    case 'arkPricesGet': adminOnly(); return arkPrices_();
    case 'arkPricesSet': adminOnly(); return arkPricesSet_(u, arg);
    case 'dwdSet': adminOnly(); return dwdSet_(u, arg);
    case 'dwdTest': adminOnly(); return dwdTest_(u, arg);
    case 'intMailTest': adminOnly(); return intMailTest_(u);
    case 'pushSub': return pushSub_(u, arg);   // valódi értesítések – minden szerepkör a saját eszközére
    case 'pushUnsub': return pushUnsub_(u, arg);
    case 'pushTest': return pushTest_(u, arg);
    case 'perfStats': adminOnly(); return perfStats_();   // sebességmérés: az elmúlt 6 óra műveletenként
    case 'dataVer': return { v: dataVer_() };   // olcsó változásfigyelés: a kliens ebből tudja, hogy frissítsen-e
    case 'viewBoot': {   // előtöltés: a termelési v. nézet adatai a munkamenet átkapcsolása nélkül (csak ügyvezetői nézetből), hogy a váltás azonnali legyen
      if (u.role !== 'admin' || u.viewAs) deny();
      const ev = Object.assign({}, u, { role: 'editor', crewId: u.crewId || ((readAll_('crew').find(c => String(c.email || '').toLowerCase() === String(u.email || '').toLowerCase() || c.name === u.name) || {}).id) || '', realRole: 'admin', viewAs: { role: 'editor' } });
      return bootstrap_(ev, true); }
    case 'setViewAs': { setViewAs_(token, u, arg); return { ok: true, boot: bootstrap_(authUser_(token), true) }; }   // egy körben: nézetváltás + az új nézet adatai
    case 'logout': PropertiesService.getScriptProperties().deleteProperty(SESSION_PREFIX + sha256hex_(String(token))); return { ok: true };
    case 'bootstrap': if (arg && arg.open) logAppOpen_(u); return bootstrap_(u);
    case 'saveDeal': if (role !== 'admin' && role !== 'sales') deny(); return saveDeal_(u, arg);
    case 'deleteDeal': if (role !== 'admin' && role !== 'sales') deny(); return deleteDeal_(u, arg);
    case 'winDeal': if (role !== 'admin' && role !== 'sales') deny(); return winDeal_(u, arg);
    case 'projSalesComm': {   // a projekt értékesítői jutaléka kézzel (%); üres = az értékesítő sávos szabálya
      adminOnly(); const pid = str_(arg && arg.projectId, 64), raw = String(arg && arg.pct == null ? '' : arg.pct).replace(',', '.').trim();
      const ft = /^ft:/.test(raw) ? Math.max(0, Math.min(VALUE_MAX, Math.round(Number(raw.slice(3)) || 0))) : null;   // kézzel megadott forintösszeg (pontosan)
      if (ft == null && raw !== '' && isNaN(Number(raw))) throw new Error('Érvénytelen százalék.');
      const pct = ft != null ? 'ft:' + ft : raw === '' ? '' : Math.max(0, Math.min(100, Math.round(Number(raw) * 100) / 100));
      withLock_(() => { const sh = sheetFor_('deals'), d = readAll_('deals').find(x => x.projectId === pid && x.stage === 'nyert'); if (!d) throw new Error('A projekthez nincs értékesítő.');
        const r = findRow_(sh, d.id), q = readRow_('deals', sh, r); q.commManual = pct === '' ? '' : String(pct); if (pct !== '' && ft == null) q.commPct = pct; if (ft != null) q.commAmt = ft; q.updatedAt = now_(); q.updatedBy = u.name; putRow_('deals', sh, q, r); }); dbFlush_();
      return { deals: dealsFor_(u), salesPeople: salesPeople_(u) };
    }
    case 'crewInvitePreview': canEdit(); return crewInvitePreview_(u, arg);   // e-mail-előnézet küldés előtt
    case 'crewInvite': canEdit(); return crewInvite_(u, arg);   // meghívás a projektre (naptár + e-mail)
    case 'inviteStatus': if (role !== 'crew' && role !== 'admin' && role !== 'editor') deny(); return inviteStatus_(u, arg);   // meghívólink: korábbi válasz ellenőrzése
    case 'inviteCancelInfo': if (role !== 'crew' && role !== 'admin' && role !== 'editor') deny(); return inviteCancelInfo_(u, arg);   // elfogadás utáni visszamondás feltételei
    case 'inviteCancel': if (role !== 'crew' && role !== 'admin' && role !== 'editor') deny(); return inviteCancel_(u, arg);
    case 'crewPosNotify': canEdit(); return crewPosNotify_(u, arg);   // elfogadott beosztásból szerepkör levétele: értesítés a szakembernek
    case 'preOffer': if (role !== 'crew' && role !== 'admin' && role !== 'editor') deny(); return preOffer_(u, arg);   // előfoglalás: más ajánlatot kapott (48 óra a döntésre)
    case 'preRelease': canEdit(); return preRelease_(u, arg);   // előfoglalás elengedése
    case 'inviteRespond': if (role !== 'crew' && role !== 'admin' && role !== 'editor') deny(); return inviteRespond_(u, arg);   // a szakember elfogadja / elutasítja
    case 'projSales': {   // a projekt értékesítője (Extrák → Értékesítői jutalék)
      adminOnly(); const pid = str_(arg && arg.projectId, 64), oid = str_(arg && arg.ownerId, 64);
      const owner = oid ? salesOwnerOf_(oid) : null; if (oid && !owner) throw new Error('Az értékesítő nem található.');
      projSalesSet_(u, pid, owner, 'Projekttervező'); return { deals: dealsFor_(u), salesPeople: salesPeople_(u) };
    }
    case 'calendarEvents': canEdit(); return calendarEvents_(arg);
    case 'syncCalendar': { canEdit(); const pid = str_(arg && arg.id, 64), sh = sheetFor_('projects'), r = findRow_(sh, pid); if (!r) return { calEventId: '' }; const q = syncCalendar_(fullProject_(readRow_('projects', sh, r))); return { calEventId: q.calEventId || '', calError: q.calError || '' }; }
    case 'saveCalEvent': canEdit(); return saveCalEvent_(u, arg);
    case 'moveCalEvent': canEdit(); return moveCalEvent_(u, arg);
    case 'deleteCalEvent': canEdit(); return deleteCalEvent_(u, arg);
    case 'saveCrewOrder': canEdit(); return saveCrewOrder_(u, arg);
    case 'finalizeCrew': canEdit(); return finalizeCrew_(u, arg);
    case 'finalizeEquipment': canEdit(); return finalizeEquipment_(u, arg);
    case 'eqListPreview': canEdit(); return eqListPreview_(u, arg);
    case 'logNote': canEdit(); logEvent_(u, 'Véglegesített csapat módosítása', str_(arg && arg.subject, 200), String((arg && arg.details) || '').trim().slice(0, 300)); return { ok: true };
    case 'crewFinalPreview': canEdit(); return crewFinalPreview_(u, arg);
    case 'saveSignature': canEdit(); return saveSignature_(u, arg);
    case 'finData': adminOnly(); return finDataCached_();
    case 'finUpsert': adminOnly(); return finUpsert_(u, arg);
    case 'finDelete': adminOnly(); return finDelete_(u, arg);
    case 'finSettings': adminOnly(); return finSaveSettings_(u, arg);
    case 'finSetPay': adminOnly(); return finSetPay_(u, arg);
    case 'projPreDeal': adminOnly(); return projPreDeal_(u, arg);
    case 'finImport': adminOnly(); return finImport_(u, arg);
    case 'szSettings': adminOnly(); return szSaveSettings_(u, arg);
    case 'szInvoice': adminOnly(); return szInvoice_(u, arg);
    case 'szLink': adminOnly(); return szLink_(u, arg);
    case 'szUnlink': adminOnly(); return szUnlink_(u, arg);
    case 'szMove': adminOnly(); return szMove_(u, arg);
    case 'szStorno': adminOnly(); return szStorno_(u, arg);
    case 'szManualStorno': adminOnly(); return szManualStorno_(u, arg);   // máshol kiállított (kézi) számla sztornója
    case 'szDbkDelete': adminOnly(); return szDbkDelete_(u, arg);
    case 'szManual': adminOnly(); return szManual_(u, arg);
    case 'szProofAuto': adminOnly(); return szProofAuto_(u);
    case 'szBankSet': adminOnly(); return szBankSet_(u, arg);
    case 'kulcsBank': adminOnly(); return kulcsBankData_(u, arg);
    case 'kulcsBankMark': adminOnly(); return kulcsBankMark_(u, arg);
    case 'kulcsSettings': adminOnly(); return kulcsSaveSettings_(u, arg);
    case 'szBankKey': adminOnly(); return szBankKeyGen_(u);
    case 'szDocSet': adminOnly(); return szDocSet_(u, arg);
    case 'bankExpense': adminOnly(); return szBankExpense_(u, arg);
    case 'bankExpLink': adminOnly(); return szBankExpLink_(u, arg);
    case 'bankAutoDel': adminOnly(); return szBankAutoDel_(u, arg);
    case 'bankFixLink': adminOnly(); return szBankFixLink_(u, arg);
    case 'szLinkBatch': adminOnly(); return szLinkBatch_(u, arg);
    case 'szPeek': adminOnly(); return szPeek_(u, arg);
    case 'szSearch': adminOnly(); return szSearch_(u, arg);
    case 'szSetKind': adminOnly(); return szSetKind_(u, arg);
    case 'szSync': adminOnly(); return szSync_(u, arg);
    case 'szPdf': adminOnly(); return szPdf_(u, arg);
    case 'szPdfNo': adminOnly(); return szPdfNo_(u, arg);
    case 'szRemindSend': adminOnly(); return szRemindSend_(u, arg);
    case 'szRemindView': adminOnly(); return szRemindView_(u, arg);
    case 'companyIndex': canEdit(); return companyIndex_();
    case 'videoVerFix': return videoVerFix_(u, arg);
    case 'videoVerAdd': return videoVerAdd_(u, arg);
    case 'reviewMailAdd': return reviewMailAdd_(u, arg);
    case 'videoNoteRestore': return videoNoteRestore_(u, arg);
    case 'taskNoticePreview': return taskNoticeRun_(u, arg, true);   // értesítő e-mailek előnézete (nem küld)
    case 'taskNoticeSend': return taskNoticeRun_(u, arg, false);   // azonnali cégkereső (saját adatokból)
    case 'billSave': adminOnly(); return billSave_(u, arg);
    case 'billUpload': adminOnly(); return billUpload_(u, arg);
    case 'extraFileUpload': adminOnly(); return extraFileUpload_(u, arg);
    case 'mySignature': { let su = u; if (arg && (arg.userId || arg.userName) && arg.userId !== u.id && arg.userName !== u.name) { if (u.role !== 'admin' && u.role !== 'editor') throw new Error('FORBIDDEN'); su = loadUsers_().find(x => (arg.userId ? x.id === arg.userId : x.name === arg.userName) && (x.role === 'admin' || x.role === 'editor')) || null; if (!su) return { html: '' }; }   // egy már elküldött levél a küldő aláírásával (2026-12-10)
      const sg0 = signatureFor_(su), sg = sg0 && arg && arg.lang === 'en' ? sigEn_(sg0, su.name) : sg0; return { html: sg ? sg.html : '' }; }   // a saját e-mail aláírás előnézete (pl. az ügyfélnek küldött levél alatt)
    case 'fwSave': adminOnly(); return fwSave_(u, arg);
    case 'crewDocSave': adminOnly(); return crewDocSave_(u, arg);
    case 'crewDocFromDrive': adminOnly(); return crewDocFromDrive_(u, arg);
    case 'crewDocGet': adminOnly(); return crewDocGet_(u, arg);
    case 'changesList': {   // az app változásnaplója – nem nyilvános, csak az ügyvezető kapja meg
      if (role !== 'admin' && u.realRole !== 'admin') deny(); const c = CacheService.getScriptCache(), hit = c.get('pm_changes');   // előnézetben (szakember/értékesítő nézet) is az ügyvezetőé if (hit) return JSON.parse(hit);
      const r = UrlFetchApp.fetch(FRONTEND_URL.replace(/\/$/, '') + '/api/changes', { muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() } });
      if (r.getResponseCode() !== 200) return { items: [] };
      const out = { items: ((JSON.parse(r.getContentText()) || {}).items || []).slice(0, 40) }; try { c.put('pm_changes', JSON.stringify(out), 120); } catch (e) {} return out;
    }
    case 'crewDocsImport': adminOnly(); return crewDocsImport_(u, arg);
    case 'crewContractTpl': adminOnly(); return crewContractTpl_(arg);
    case 'crewContractSend': adminOnly(); return crewContractSend_(u, arg);
    case 'crewDocDelete': adminOnly(); return crewDocDelete_(u, arg);
    case 'crewDocRename': adminOnly(); return crewDocRename_(u, arg);
    case 'setMail': adminOnly(); return setMail_(u, arg);
    case 'driveScan': adminOnly(); return driveScan_(arg);
    case 'driveOps': adminOnly(); return driveOps_(u, arg);
    case 'driveMoveFolder': adminOnly(); return driveMoveFolder_(u, arg);
    case 'fwDelete': adminOnly(); return fwDelete_(u, arg);
    case 'clientDocDelete': adminOnly(); return clientDocDelete_(u, arg);
    case 'clientPreview': return clientPreview_(u, arg);
    case 'clientLink': return clientLink_(u, arg);
    case 'clientDocUpload': adminOnly(); return clientDocUpload_(u, arg);
    case 'contractSig': adminOnly(); return contractSig_(u);
    case 'calResyncNow': adminOnly(); { const t0 = Date.now(); calResyncUpcoming(); logEvent_(u, 'Naptár újraszinkron', '', 'közelgő események leírása'); return { ok: true, ms: Date.now() - t0 }; }
    case 'contractPdf': adminOnly(); return contractPdf_(u, arg);
    case 'contractSend': adminOnly(); return contractSend_(u, arg);
    case 'triggerStatus': adminOnly(); return triggerStatus_();
    case 'triggerDelete': adminOnly(); return triggerDelete_(arg);
    case 'szHistScan': adminOnly(); return szHistScan_(u, arg);
    case 'szHistBuyers': adminOnly(); return szHistBuyers_();
    case 'clientInvoices': adminOnly(); return clientInvoices_(arg);
    case 'ctStatus': if (role !== 'admin' && role !== 'sales') deny(); if (role !== 'admin' && arg && arg.projectId && !arg.dealId) deny(); return ctStatusSet_(u, arg);
    case 'clientFolder': adminOnly(); return clientFolderUrl_(arg);
    case 'geoSearch': return geoSearch_(arg);
    case 'dbPing': adminOnly(); return dbPing_();
    case 'salesSyncNow': adminOnly(); return salesSync();
    case 'dbMigrate': adminOnly(); return dbMigrate_(u);
    case 'dbSetMode': adminOnly(); return dbSetMode_(u, arg);
    case 'dbBackup': adminOnly(); return dbBackup_();
    case 'clientDocs': adminOnly(); return clientDocs_(arg);
    case 'tigCreate': adminOnly(); return tigCreate_(u, arg);
    case 'tigSave': adminOnly(); return tigSave_(u, arg);
    case 'tigSend': adminOnly(); return tigSend_(u, arg);
    case 'tigReplies': adminOnly(); return tigReplies_(u);
    case 'requestBudgetChange': canEdit(); return requestBudgetChange_(u, arg);
    case 'decideBudgetChange': adminOnly(); return decideBudgetChange_(u, arg);
    case 'saveProject': canEdit(); return projectView_(saveProject_(u, arg), u);
    case 'rawNotify': canEdit(); return rawNotify_(u, arg);
    case 'rawMailGet': canEdit(); return rawMailGet_(u,arg);
    case 'rawMark': canEdit(); return rawMark_(u, arg);
    case 'crewDeliver': return crewDeliver_(u, arg);
    case 'videoSet': { const r = videoSet_(u, arg); try { if (arg && vidPruneProj_(str_(arg.projectId, 64))) { const pz = readAll_('projects').find(x => x.id === str_(arg.projectId, 64)); if (pz && r && r.project) r.project = projectView_(fullProject_(pz), u); } } catch (e) { Logger.log('vidPrune: ' + e); } return r; }
    case 'videoRemove': return videoRemove_(u, arg);
    case 'videoVerDelete': return videoVerDelete_(u, arg);   // próbából bent maradt korábbi verzió törlése
    case 'videoReview': return videoReview_(u, arg);
    case 'videoReviewBatch': return videoReviewBatch_(u, arg);
    case 'videoClient': return videoClient_(u, arg);
    case 'videoDeliver': return videoDeliver_(u, arg);
    case 'vidAutoPreview': return vidAutoPreview_(u, arg);
    case 'videoAuto': return videoAuto_(u, arg);   // jóváhagyás nélküli projekt: a kész videó automatikusan az ügyfélhez
    case 'vidFlowSet': return vidFlowSet_(u, arg);
    case 'vidExtSet': return vidExtSet_(u, arg);
    case 'clRemSet': return clRemSet_(u, arg);   // jóváhagyási emlékeztetők beállítása (Ervin, 2026-12-19)
    case 'clientRemindManual': return clientRemindManual_(u, arg);   // kézi emlékeztető (előnézettel)
    case 'rawHandAdd': return rawHandAdd_(u, arg);   // nyersanyag átadása az ügyfélnek (Ervin, 2026-12-09)
    case 'rawHandSend': return rawHandSend_(u, arg);
    case 'rawHandDel': return rawHandDel_(u, arg);
    case 'videoExtDone': return videoExtDone_(u, arg);
    case 'videoExtFlag': return videoExtFlag_(u, arg);
    case 'mentionList': return mentionList_(u, arg);
    case 'vidReviewerSet': return vidReviewerSet_(u, arg);
    case 'clientMailGet': return clientMailGet_(u, arg);
    case 'videoComment': return videoComment_(u, arg);
    case 'recList': return recList_(u, arg);   // beszélgetésrögzítés (Értékesítés) – a jogosultságot a lehetőség (dealCan_) dönti el
    case 'recUpStart': return recUpStart_(u, arg);
    case 'recUpChunk': return recUpChunk_(u, arg);
    case 'recUpDone': return recUpDone_(u, arg);
    case 'recProcess': return recProcess_(u, arg);
    case 'recApplyNext': return recApplyNext_(u, arg);
    case 'recDel': return recDel_(u, arg);
    case 'recAudio': return recAudio_(u, arg);
    case 'dealNoteDel': return dealNoteDel_(u, arg);
    case 'geminiSet': adminOnly(); return geminiSet_(u, arg);
    case 'openaiSet': adminOnly(); return openaiSet_(u, arg);
    case 'pvGhSet': adminOnly(); return pvGhSet_(u, arg);
    case 'portalSet': return portalSet_(u, arg);
    case 'portalInvite': return portalInvite_(u, arg);
    case 'pcRelink': return pcRelinkApi_(u, arg);   // nem lejátszható videó: a projekt pCloud-mappájából újrapárosítja (77_pcloud)
    case 'pcAdopt': return pcAdopt_(u, arg);   // a videó fájlja a kártya pCloud-mappájába (77_pcloud)
    case 'feErr': { const x = arg || {}; logEvent_(u, 'Felületi hiba', String(x.a || '').slice(0, 60), (String(x.m || '').slice(0, 200) + ' · ' + String(x.tab || '') + ' · ' + String(x.st || '').replace(/\s+/g, ' ').slice(0, 300))); return { ok: true }; }   // a felület váratlan hibái (actErr) – a Naplóban látszik (2026-12-15)
    case 'pcloudStatus': adminOnly(); return pcloudStatus_(arg && arg.full ? 'full' : true);   // full: a feltöltés lépéseinek próbája is   // közvetlen pCloud-feltöltés: beállítás (csak ügyvezető)
    case 'pcloudSet': adminOnly(); return pcloudSet_(u, arg);
    case 'pcloudAuthUrl': adminOnly(); return pcloudAuthUrl_(u, arg);
    case 'pcloudAuthDone': adminOnly(); return pcloudAuthDone_(u, arg);
    case 'amazonStatus': adminOnly(); return amazonStatus_(!!(arg && arg.check));   // Amazon Business bejövő számlák (csak ügyvezető)
    case 'amazonSet': adminOnly(); return amazonSet_(u, arg);
    case 'amazonAuthUrl': adminOnly(); return amazonAuthUrl_(u);
    case 'amazonAuthDone': adminOnly(); return amazonAuthDone_(u, arg);
    case 'amazonSync': adminOnly(); return amazonSync_(u, { wait: true });
    case 'pcloudUpStart': return pcloudUpStart_(u, arg);   // a jogosultságot (vezető / a projekt vágója, fotósa) a pcVidAccess_ ellenőrzi
    case 'pcloudUpDone': return pcloudUpDone_(u, arg);
    case 'pcloudUpCancel': return pcloudUpCancel_(u, arg);
    case 'pcloudUpDelete': return pcloudUpDelete_(u, arg);
    case 'pcloudProjLink': return pcloudProjLink_(u, arg);
    case 'pcloudProjLinkSet': return pcloudProjLinkSet_(u, arg);
    case 'pcVidRename': return pcVidRename_(u, arg);
    case 'pcVidEnsure': return pcVidEnsure_(u, arg);
    case 'pcloudProjCollect': return pcloudProjCollect_(u, arg);
    case 'pcloudProjTrFolders': return pcloudProjTrFolders_(u, arg);
    case 'pcLinkPw': return pcLinkPw_(u, arg);
    case 'rawUpStart': return rawUpStart_(u, arg);
    case 'rawUpDone': return rawUpDone_(u, arg);
    case 'pcLinkPwSet': return pcLinkPwSet_(u, arg);
    case 'pcloudProjLinkMail': return pcloudProjLinkMail_(u, arg);
    case 'vidUpPrep': return vidUpPrep_(u, arg);   // a feltöltés előkészítése, amíg a fájlt választja (gyorsabb indítás)
    case 'vidUpStart': return vidUpStart_(u, arg);   // fájl csatolása a videó hozzászólásához
    case 'vidUpChunk': return vidUpChunk_(u, arg);
    case 'vidUpDone': return vidUpDone_(u, arg);
    case 'vidUpDel': return vidUpDel_(u, arg);
    case 'vidUpOrphans': return vidUpOrphans_(u, arg);
    case 'vidShareFiles': return vidShareFiles_(u, arg);   // a csatolt fájlok megosztása a projekt vágójával (önjavító)
    case 'postNotes': return postNotes_(u, arg);
    case 'postNoteAct': return postNoteAct_(u, arg);
    case 'pnUpStart': return pnUpStart_(u, arg);   // dokumentum csatolása az instrukcióhoz (stáb / utómunka)
    case 'pnUpChunk': return pnUpChunk_(u, arg);
    case 'pnUpDone': return pnUpDone_(u, arg);
    case 'videoCommentDel': return videoCommentDel_(u, arg);
    case 'videoCmDone': return videoCmDone_(u, arg);
    case 'myNotify': return myNotify_(u, arg);
    case 'ntfMine': return ntfMine_(u, arg);   // egységes értesítési beállítások (kategória × csatorna)
    case 'bellState': { const P = PropertiesService.getScriptProperties(), K = 'BELL_' + String(u.id || u.email || u.name).replace(/[^\w@.-]/g, '').slice(0, 80); let o = {}; try { o = JSON.parse(P.getProperty(K) || '{}'); } catch (e) { }   /* a csengő olvasottsága eszközök között (Ervin, 2026-11-28): látott / olvasott időbélyeg */
      const s0 = Number(arg && arg.s) || 0, r0 = Number(arg && arg.r) || 0; if (s0 > (o.s || 0) || r0 > (o.r || 0)) { o = { s: Math.max(o.s || 0, s0), r: Math.max(o.r || 0, r0) }; P.setProperty(K, JSON.stringify(o)); } return o; }
    case 'dealQuoteSend': { const r = dealQuoteSend_(u, arg); try { qDel_('QD_' + str_(arg && arg.dealId, 64)); dataBump_(); } catch (e) {} return r; }   // elküldve: a piszkozat törlődik
    case 'quoteDraft': return quoteDraft_(u, arg);
    case 'quoteSent': return quoteSent_(u, arg);
    case 'dealQuoteSig': return dealQuoteSig_(u, arg);
    case 'wmPaidMail': adminOnly(); { const pid = str_(arg && arg.projectId, 64); const why = wmPaidMail_(pid); return { sent: !!PropertiesService.getScriptProperties().getProperty('WMPAID_' + pid), why: why }; }
    case 'contractTpl': adminOnly(); return ctTplGet_(String(arg && arg.k || ''), arg);
    case 'ctTplList': adminOnly(); return ctTplList_();
    case 'ctTplUpload': adminOnly(); return ctTplUpload_(u, arg);
    case 'deliverRecipients': return deliverRecipients_(u);
    case 'setDeliveryLinks': return setDeliveryLinks_(u, arg);
    case 'deleteProject': canEdit(); return deleteProject_(u, arg);
    case 'createProjectFolder': canEdit(); return createProjectFolder_(u, arg);
    case 'crewAddress': adminOnly(); return crewAddress_(arg);   // keretszerződés: a munkatárs székhelye (NAV adózói adat, különben a számlájáról)
    case 'lookupTaxpayer': canEdit(); return lookupTaxpayerApi_(arg);
    case 'hubspotContactLink': if (role !== 'admin' && role !== 'editor' && role !== 'sales') deny(); return hubspotContactLinkApi_(arg);
    case 'hubspotNotes': if (role !== 'admin' && role !== 'editor' && role !== 'sales') deny(); return hubspotNotesApi_(arg, u);
    case 'hsPull': if (role !== 'admin') deny(); return hsPull_(u, arg);   // HubSpot → app: párosított ügyfelek frissítése (óránként, háttérben)
    case 'hsClientLinks': if (role !== 'admin' && role !== 'editor') deny(); return { portal: hsOn_() ? hsPortal_() : '', links: readAll_('hsLinks').filter(x => x.hsCompany).map(x => ({ id: x.id, co: x.hsCompany, ct: x.hsContact, pull: x.hsPull || '' })) };
    case 'videoQuote': return videoQuote_(u, arg);
    case 'videoQuoteSend': return videoQuoteSend_(u, arg);   // fizetős javítás árajánlata (ügyvezető)
    case 'reviewSend': return reviewSend_(u, arg);
    case 'reviewSkip': adminOnly(); return reviewSkip_(u, arg);   // „Nem kell” emlékeztető   // kézi értékeléskérés
    case 'gbpList': canEdit(); return gbpList_(u, arg);   // a termelési vezető is látja (válaszolni / párosítani csak az ügyvezető)   // Google-értékelések
    case 'gbpConnect': adminOnly(); return gbpConnect_(u, arg);
    case 'gbpReply': adminOnly(); return gbpReply_(u, arg);
    case 'gbpMatch': adminOnly(); return gbpMatch_(u, arg);
    case 'gbpSecret': adminOnly(); return gbpSetSecret_(u, arg);
    case 'gbpDisconnect': adminOnly(); return gbpDisconnect_(u);
    case 'gbpInfo': adminOnly(); return gbpInfo_();
    case 'gbpCatSearch': adminOnly(); return gbpCatSearch_(arg);
    case 'gbpInfoSet': adminOnly(); return gbpInfoSet_(u, arg);   // nyilvános Cégprofil módosítás (leírás, kategóriák, szolgáltatások)
    case 'gbpPush': adminOnly(); return gbpPush_(u, arg);          // azonnali értesítés (Pub/Sub) be/ki
    case 'gbpPushInfo': adminOnly(); return gbpPushInfo_(u);
    case 'hubspotCompanies': if (role !== 'admin' && role !== 'editor' && role !== 'sales') deny(); return hubspotCompaniesApi_(arg);
    case 'hubspotSources': if (role !== 'admin' && role !== 'editor' && role !== 'sales') deny(); return hsSourceProp_();
    case 'hsActivity': if (role !== 'admin' && role !== 'sales') deny(); return hsActivity_(u, arg);   // értékesítői aktivitás (az értékesítő csak a sajátját)
    case 'hubspotContacts': if (role !== 'admin' && role !== 'editor' && role !== 'sales') deny(); return hubspotContactsApi_(arg);   // az értékesítő a lehetőségekhez keres kapcsolattartót
    case 'sendEquipmentList': canEdit(); return sendEquipmentList_(u, arg);
    case 'saveCrew': canEdit(); return saveCrew_(u, arg);
    case 'timeoffSave': return timeoffSave_(u, arg);   // a szakember a sajátját, a vezető bárkiét (a függvény ellenőrzi)
    case 'timeoffDelete': return timeoffDelete_(u, arg);
    case 'timeoffDays': return timeoffDays_(u, arg);   // naptár „lakat” mód: hozzáadott / törölt napok egyben
    case 'deleteCrew': canEdit(); return deleteCrew_(u, arg);
    case 'saveItem': canEdit(); return saveItem_(u, arg);
    case 'deleteItem': canEdit(); return deleteItem_(u, arg);
    case 'saveClient': canEdit(); return saveClient_(u, arg);
    case 'viesLookup': canEdit(); return viesLookup_(u, arg);
    case 'addPenalty': canEdit(); return addPenalty_(u, arg);
    case 'decidePenalty': adminOnly(); return decidePenalty_(u, arg);
    case 'deletePenalty': adminOnly(); return deletePenalty_(u, arg);
    case 'movePenaltyDay': adminOnly(); return movePenaltyDay_(u, arg);
    case 'objectPenalty': if (role !== 'crew' || !u.crewId) deny(); return objectPenalty_(u, arg);
    case 'saveOfficeRent': canEdit(); return saveOfficeRent_(u, arg);
    case 'savePayAdjust': canEdit(); return savePayAdjust_(u, arg);   // a termelési vezető is
    case 'invitePreview': canEdit(); return inviteMailBuild_({ name: str_(arg && arg.name, 60) || 'Kolléga', email: str_(arg && arg.email, 160) || '…' }, u);
    case 'payStatementPreview': adminOnly(); { const b = payStatementBuild_(u, arg); return { html: b.html, subject: b.subject, to: String(b.c.email || ''), from: (u.name || '') + ' · Lumos Motion <' + (u.email || MAIL_FROM) + '>' }; }
    case 'paySentHtml': return paySentHtml_(u, arg);
    case 'navSync': adminOnly(); { try { installNavTrigger_(); } catch (e) { } return navSync_(u, arg); }
    case 'navVsSz': {   /* ügyvezető, csak olvasás: a NAV-ból párosított szakemberszámlák megvannak-e a számlázz.hu bejövő bizonylatai között */
      adminOnly(); const t8 = x => String(x || '').replace(/\D/g, '').slice(0, 8), nrm = x => String(x || '').trim().toUpperCase().replace(/\s+/g, '');
      const docs = readAll_('szDocs').filter(d => d.kind === 'be'), idx = {}; docs.forEach(d => { idx[nrm(d.no) + '|' + t8(d.partnerTax)] = d; idx[nrm(d.no)] = idx[nrm(d.no)] || d; });
      const crew = {}; readAll_('crew').forEach(c => { crew[c.id] = c.name; });
      const rows = []; readAll_('payStatus').filter(s => s.invoiceNo && String(s.month) >= String(arg && arg.from || '2026-06')).forEach(s => String(s.invoiceNo).split(/\s*,\s*/).filter(Boolean).forEach(no => {
        const d = idx[nrm(no) + '|' + t8(s.invoiceTax)] || idx[nrm(no)]; rows.push({ month: s.month, crew: crew[s.crewId] || s.crewName || s.crewId, no: no, inSz: !!d, szStatus: d ? (d.status || '') : '', szCrew: d ? (crew[d.crewId] || '') : '', pdf: d ? !!d.pdfUrl : false }); }));
      const months = {}; docs.forEach(d => { const m = String(d.kelt || '').slice(0, 7); months[m] = (months[m] || 0) + 1; });
      const pfx = {}; docs.forEach(d => { const k = (/^([A-Za-z]+)-/.exec(String(d.no || '')) || [, '(egyéb)'])[1]; const o = pfx[k] = pfx[k] || { n: 0, pdf: 0 }; o.n++; if (d.pdfUrl) o.pdf++; });
      return { rows: rows, szBeByMonth: months, szBeTotal: docs.length, pdfAll: docs.filter(d => d.pdfUrl).length, pfx: pfx, noPdf: docs.filter(d => !d.pdfUrl).slice(-15).map(d => d.no + ' · ' + d.partnerName), lag: docs.filter(d => d.receivedAt && d.kelt && String(d.kelt) >= '2026-09-01').map(d => ({ no: d.no, kelt: String(d.kelt).slice(0, 10), rec: String(d.receivedAt).slice(0, 16) })) };
    }
    case 'navInvoices': {   /* ügyvezető: bármelyik; szakember / értékesítő: csak a saját, a Kifizetésekhez párosított számlája (a tárolt adószámmal) */
      if (u.role === 'admin' && !u.viewAs) return navInvoices_(u, arg);
      const cid = String(u.crewId || ''); if (!cid) throw new Error('FORBIDDEN: ehhez nincs jogosultságod.');
      const want = String((arg && arg.nos) || '').split(/\s*,\s*/).filter(Boolean), own = readAll_('payStatus').filter(x => x.crewId === cid && x.invoiceNo);
      const rec = own.find(x => { const have = String(x.invoiceNo).split(/\s*,\s*/); return want.length && want.every(n => have.indexOf(n) >= 0); });
      if (!rec) throw new Error('FORBIDDEN: csak a saját számládat nyithatod meg.');
      return navInvoices_(u, { nos: want.join(','), tax: rec.invoiceTax || '' }); }
    case 'navStatus': adminOnly(); { const c = navConfig_(); return { ok: c.ok, last: PropertiesService.getScriptProperties().getProperty('NAV_LAST_SYNC') || '' }; }
    case 'setPayStatus': adminOnly(); return setPayStatus_(u, arg);
    case 'sendPayStatements': adminOnly(); return sendPayStatements_(u, arg);
    case 'deleteClient': canEdit(); return deleteClient_(u, arg);
    case 'getLog': adminOnly(); return getLog_();
    case 'projectHistory': canEdit(); return projectHistory_(u, arg);   // a termelési vezető is (az árak / számlázás / jutalék nélkül – projectHistory_ szűri)
    case 'settingsData': canEdit(); return { users: loadUsers_().filter(x => role === 'admin' || x.role === 'crew' || x.id === u.id).map(adminListUser_), sigs: role === 'admin' ? sigList_() : (o => { const r = {}; if (o[u.id]) r[u.id] = o[u.id]; return r; })(sigList_()), log: role === 'admin' ? getLog_().slice(0, 600) : [], dwd: role === 'admin' ? dwdStatus_() : null, gemini: role === 'admin' ? geminiStatus_() : null, openai: role === 'admin' ? openaiStatus_() : null, pvgh: role === 'admin' && typeof pvGhStatus_ === 'function' ? pvGhStatus_() : null, pcloud: role === 'admin' ? pcloudStatus_() : null };   // a termelési vezető a hozzáféréseket látja, a naplót nem   // egy kérésben a Beállítások fülhöz
    case 'cancelRecipients': canEdit(); return loadUsers_().filter(x => (x.role === 'editor' || x.role === 'admin') && !x.disabled && /@/.test(String(x.email || '')) && String(x.email).toLowerCase() !== String(u.email || '').toLowerCase()).map(x => ({ name: String(x.name || x.email), role: x.role === 'admin' ? 'ügyvezető' : 'termelési vezető' }));   // a lemondás-értesítés címzettjei (csak nevek) – ugyanaz a kör, mint a cancelNotify_-ban
    case 'listUsers': adminOnly(); return loadUsers_().map(adminListUser_);
    case 'emailCheck': canEdit(); return { kind: emailGoogleKind_(arg && arg.email) };
    case 'saveUser': {
      canEdit(); editorUserGuard_(u, String(arg && arg.role || ''), arg && arg.id);
      { const em = String(arg && arg.email || '').trim().toLowerCase(), old = arg && arg.id ? loadUsers_().find(x => x.id === arg.id) : null;   /* csak Google-fiókkal lehet belépni: új / megváltozott cím csak Google-os lehet */
        if (em && (!old || String(old.email || '').trim().toLowerCase() !== em)) { const k = emailGoogleKind_(em); if (k === 'other' || k === 'bad' || k === 'nomail' || k === 'nouser') throw new Error(k === 'bad' ? 'Hibás e-mail-cím.' : k === 'nouser' ? 'Ilyen céges fiók nem létezik – ellenőrizd a címet (elírás?), vagy előbb hozd létre a fiókot a Google Workspace-ben.' : k === 'nomail' ? 'Ilyen e-mail-cím nem létezik: a domain (@ utáni rész) nem fogad leveleket – valószínűleg elírás.' : 'Ezzel az e-mail-címmel nem tud belépni (nem Google-fiók). Adj meg Gmail-címet, vagy olyan céges címet, amelynek levelezését a Google kezeli.'); } }
      const res = saveUser_(arg, u);
      const a = arg || {};
      logEvent_(u, 'Felhasználó mentve', String(a.name || ''), (a.id ? 'módosítva' : 'új') + ' · ' + (ROLE_NAMES_[a.role] || a.role) + (a.disabled === true ? ' · letiltva' : '') + (res.mail && res.mail.sent ? ' · Google-meghívó kiküldve' : ''));
      return res;
    }
    case 'setUserDisabled': {
      canEdit(); editorUserGuard_(u, undefined, arg && arg.id);
      const res = setUserDisabled_(arg, u);
      logEvent_(u, arg && arg.disabled ? 'Felhasználó letiltva' : 'Felhasználó engedélyezve', res.name, '');
      return res.users;
    }
    case 'deleteUser': {
      canEdit(); editorUserGuard_(u, undefined, arg && arg.id);
      let who = ''; try { const x = loadUsers_().find(z => z.id === String(arg && arg.id || '')); who = x ? x.name : ''; } catch (e) {}
      const res = deleteUser_(arg, u);
      logEvent_(u, 'Felhasználó törölve', who, '');
      return res;
    }
    default: throw new Error('Ismeretlen művelet.');
  }
}

/** magyar névelő: a / az (magánhangzó vagy 1, 5 kezdetű szám előtt az) */
/* huArt_: a 20_videok_email.gs-ben (egy példány – a/az a kiejtés szerint, betűszóval és számokkal együtt) */
