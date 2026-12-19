/* ===================== Videónkénti vágói követés ===================== */
const VIDEO_KINDS_ = [['int_sarok', 'Interjúsarok videó'], ['interju', 'Kiállítói videó (imázsfilm)'], ['int_resztvevo', 'Interjú'], ['aftermovie', 'Aftermovie'],
  ['short60', 'Short videó (40–60 mp)'], ['short30', 'Short videó (30–40 mp)'], ['short15', 'Short videó (15–20 mp)'],
  ['er_post_n', 'Előadás utómunkája'], ['er_summary', 'Összefoglaló videó az előadásokból'], ['er_clips', 'Kivágás az előadásból (short)']];   // előadásrögzítés: helyszínenként az előadások utómunkája, az összefoglalók és a kivágások is kártyát kapnak
const flagOn_ = v => v === true || v === 1 || /^(1|true|igen)$/i.test(String(v == null ? '' : v).trim());
/** Van-e a projektnek leadandó anyaga (videó, fotó, felvétel)? Ha nincs (csak helyszíni technika: fény, hang, vizuál, képkeverés, élő közvetítés), a rendezvény után rögtön kész. */
function hasDeliverables_(p) {
  if (p.eventType === 'Videóvágás') return true;
  if (VIDEO_KINDS_.some(kn => Number(p[kn[0]]) > 0) || ['er_summary', 'er_clips', 'er_subs', 'x_foto_n'].some(k => Number(p[k]) > 0)) return true;
  if (['t_eloadas', 'x_foto', 'x_timelapse', 'x_dron', 'x_pov', 'x_nyersVetel', 'i_sarok', 'i_stand', 'er_total', 'er_close', 'er_creative', 'er_crowd', 'er_slides', 'er_zoom', 'er_post', 'er_drone'].some(k => flagOn_(p[k]))) return true;
  return parseVideos_(p.videos).length > 0;
}
const VIDEO_STATES_ = ['vagasra', 'vagas', 'ellen', 'leadva', 'jovahagyva', 'modositas'];
/** Új link a videóhoz: a régi link verzióként megmarad (a hozzászólások verziónként csoportosíthatók). */
function vidLinkKey_(l) { l = String(l || '').trim(); var m = l.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:[^#]*&)?id=)([\w-]{10,})/) || l.match(/[?&]id=([\w-]{20,})/) || l.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|shorts\/|embed\/))([\w-]{6,})/) || l.match(/vimeo\.com\/(?:video\/)?(\d+)/) || l.match(/[?&]code=([\w-]{6,})/); if (m) return m[1];   /* pCloud: a code paraméter a fájl */ return l.replace(/[?#].*$/, '').replace(/\/+$/, '').replace(/^https?:\/\/(www\.)?/, '').toLowerCase(); }   // ugyanaz a fájl más paraméterrel = nem új verzió
/** Volt-e érdemi visszajelzés (ügyfél / belső hozzászólás, jóváhagyás, visszadobás) az utolsó verzióhatár óta? Ha nem, a linkcsere ugyanannak a körnek az újramegosztása, nem új verzió. */
function vidRoundFb_(v) { const vs = v.vers || [], b = vs.length ? vs[vs.length - 1].at : ''; return (v.cm || []).some(c => c.at > b && c.k !== 'note' && !/^(Ügyfélnek elküldve|TESZT:|👁️|💧|📄)/.test(String(c.t || ''))); }
function vidSetLink_(v, link) { link = String(link || ''); if (v.link && link && vidLinkKey_(v.link) !== vidLinkKey_(link) && vidRoundFb_(v)) { v.vers = (v.vers || []).concat([{ at: now_(), link: v.link }]).slice(-30); v.seenAt = ''; v.seenLast = ''; v.seenN = 0; } v.link = link; }   // új verzió: a megnyitás újra számít
function parseVideos_(v) { let l = v; if (typeof v === 'string') { try { l = JSON.parse(v || '[]'); } catch (e) { l = []; } }
  return (Array.isArray(l) ? l : []).slice(0, 120).map(x => ({ ...(x && x.extD === true ? { extD: true } : {}), ...(x && x.bw && (x.st === 'vagasra' || !x.st) ? { bw: 1 } : {}), ...(x && x.nl ? { nl: 1 } : {}),   /* nl: „Később választok” – nincs automatikus vágó */   /* bw: az ügyfél briefjére vár (Ervin, 2026-12-15) – utómunka előtt / alatt; leadáskor magától megszűnik */ id: str_(x && x.id, 40), k: str_(x && x.k, 30), name: str_(x && x.name, 120), editor: str_(x && x.editor, 64),
    st: x && x.st === 'modositas' ? 'vagas' : VIDEO_STATES_.indexOf(x && x.st) >= 0 ? x.st : 'vagasra', at: str_(x && x.at, 30),
    link: str_(x && x.link, 500), cl: /^[A-Za-z0-9]{6,16}$/.test(String(x && x.cl || '')) ? String(x.cl) : '', clX: Number(x && x.clX) || 0, note: str_(x && x.note, 6000), rvTo: str_(x && x.rvTo, 300), rvBy: str_(x && x.rvBy, 120), rvAt: str_(x && x.rvAt, 30),
    fb: str_(x && x.fb, 6000), fbBy: str_(x && x.fbBy, 120), fbAt: str_(x && x.fbAt, 30), okAt: str_(x && x.okAt, 30), okBy: ['client', 'team', 'auto'].indexOf(x && x.okBy) >= 0 ? x.okBy : '', pq: ['wait', 'sent', 'ok', 'no'].indexOf(x && x.pq) >= 0 ? x.pq : '', pqAt: str_(x && x.pqAt, 30), pqSent: str_(x && x.pqSent, 30), pqOk: str_(x && x.pqOk, 30), pqNo: str_(x && x.pqNo, 40), pqTo: str_(x && x.pqTo, 300), pqTotal: Math.max(0, Math.round(Number(x && x.pqTotal) || 0)), pqItems: (Array.isArray(x && x.pqItems) ? x.pqItems : []).slice(0, 20).map(r => ({ name: str_(r && r.name, 200), net: Math.max(0, Math.round(Number(r && r.net) || 0)) })).filter(r => r.name), pqDec: str_(x && x.pqDec, 30), pqNote: str_(x && x.pqNote, 2000), pqReq: str_(x && x.pqReq, 6000), vers: (Array.isArray(x && x.vers) ? x.vers : []).slice(-30).map(r => ({ at: str_(r && r.at, 30), link: str_(r && r.link, 500) })).filter(r => r.at), cn: x && x.cn ? 1 : 0, pr: [1, 2, 3].indexOf(Number(x && x.pr)) >= 0 ? Number(x.pr) : 0, seenAt: str_(x && x.seenAt, 30), remAt: str_(x && x.remAt, 30), remK: [1, 2].indexOf(Number(x && x.remK)) >= 0 ? Number(x.remK) : 0, seenLast: str_(x && x.seenLast, 30), seenN: Math.max(0, Math.round(Number(x && x.seenN) || 0)),
    dn: (Array.isArray(x && x.dn) ? x.dn : []).slice(-300).map(k => str_(k, 60)).filter(Boolean),
    dnBy: (() => { const o = {}, src = x && x.dnBy && typeof x.dnBy === 'object' ? x.dnBy : {}; Object.keys(src).slice(-300).forEach(k => { const r = src[k]; if (r && typeof r === 'object') o[str_(k, 60)] = { by: str_(r.by, 120), at: str_(r.at, 30) }; }); return o; })(),   // ki és mikor pipálta ki   // kipipált (elvégzett) időkódos észrevételek: „<hozzászólás ideje>#<sorszám>”
    /* az ügyfél jóváhagyó oldalon feltöltött, még el nem küldött fájljai (cupDone_ → döntéskor cupPendTake_) – ezt a mezőt a tisztítás korábban kidobta, ezért nem kerültek a kérése mellé (2026-12-13) */
    ...((() => { const L = (Array.isArray(x && x.upPend) ? x.upPend : []).slice(-30).map(f => ({ fid: str_(f && f.fid, 80), name: str_(f && f.name, 200), size: str_(f && f.size, 30), url: str_(f && f.url, 300), at: str_(f && f.at, 40), by: str_(f && f.by, 120) })).filter(f => f.fid); return L.length ? { upPend: L } : {}; })()),
    cm: (Array.isArray(x && x.cm) ? x.cm : []).slice(-100).map(c => ({ by: str_(c && c.by, 120), at: str_(c && c.at, 30), t: str_(c && c.t, 6000), k: c && c.k === 'note' ? 'note' : '', ts: c && c.ts !== '' && c.ts != null && isFinite(Number(c.ts)) ? Math.max(0, Math.round(Number(c.ts))) : '' })).filter(c => c.t) })).filter(x => x.id); }   // fb: visszadobás indoka   // rv*: belső ellenőrzésre küldés
/** A megrendelt darabszámokból videósorok: a megkezdett munkák megmaradnak; a korábban csak vágóhoz rendelt, de már nem kért és érintetlen feladatok törlődnek.
    Ha a projektnek pontosan egy vágója van, a vágó nélküli sorok az övéi. */
function videosEnsure_(p, cutters) {
  const cur = parseVideos_(p.videos), byId = {}; cur.forEach(x => { byId[x.id] = x; });
  const want = [];
  VIDEO_KINDS_.forEach(kn => { const n = Math.max(0, Math.min(40, Math.floor(Number(p[kn[0]]) || 0)));
    for (let i = 1; i <= n; i++) { const id = kn[0] + '-' + i, x = byId[id] || { id: id, k: kn[0], editor: '', st: 'vagasra', at: '' }; if (!x.cn) x.name = kn[1] + (n > 1 ? ' ' + i : ''); /* átnevezett videó neve megmarad */ want.push(x); } });
  if ((flagOn_(p.x_foto) || Number(p.x_foto_n) > 0) && !(String(p.foto_db == null ? '' : p.foto_db).trim() !== '' && Number(p.foto_db) === 0)) want.push(byId['foto-1'] || { id: 'foto-1', k: 'foto', name: 'Fotók', editor: '', st: 'vagasra', at: '' });   // a fotógaléria is leadandó / jóváhagyandó elem
  const ids = {}; want.forEach(x => { ids[x.id] = 1; });
  cur.forEach(x => { if (!ids[x.id] && (x.st !== 'vagasra' || x.link || (x.cm || []).length || (x.vers || []).length || x.fb || x.rvAt || x.okAt)) want.push(x); });   // a ténylegesen megkezdett munka megmarad; önmagában a kijelölt vágó nem tart fenn megszűnt feladatot
  const one = cutters && cutters.length === 1 ? cutters[0] : '';
  if (one) want.forEach(x => { if (!x.editor && x.k !== 'foto' && !x.nl) x.editor = one; });   // a fotók nem a vágóé
  vidNamesFix_(want);
  return want;
}
/** Kártyánkénti vágó (Ervin, 2026-12-02): egy videó (fajta k, sorszám i) vágója – a kártyára szóló bejegyzés (v_k_i), különben a fajta vágója (helyszínenkénti előadás-utómunkánál er_post_n_rI). vg: a projekt vágóinak azonosítói. */
function unitOwner_(et, vg, k, i) {
  const has = key => Object.keys(et).find(id => vg.indexOf(id) >= 0 && (et[id] || []).indexOf(key) >= 0) || '';
  if (k === 'er_post_n') return has('er_post_n_r' + i) || has('er_post_n');
  return has('v_' + k + '_' + i) || has(k);
}
/** A videók vágója a kiosztásból (editTasks) – így a kártyán választott vágó kapja meg a videót (a szakember is csak a sajátját látja). */
function videosOwnerSync_(vids, et, vg) {
  return vids.map(x => { if (!x || x.k === 'foto' || !VIDEO_KINDS_.some(kn => kn[0] === x.k)) return x; const ix = Number(String(x.id).split('-').pop()) || 1;
    if (x.nl) { const has = key => Object.keys(et).find(id => vg.indexOf(id) >= 0 && (et[id] || []).indexOf(key) >= 0) || ''; const ov = x.k === 'er_post_n' ? has('er_post_n_r' + ix) : has('v_' + x.k + '_' + ix); if (!ov) return x.editor ? Object.assign({}, x, { editor: '' }) : x; const y = Object.assign({}, x, { editor: ov }); delete y.nl; return y; }   /* „Később választok”: csak a kifejezetten erre a kártyára választott vágó */
    const o = unitOwner_(et, vg, x.k, ix); return o && o !== x.editor ? Object.assign({}, x, { editor: o }) : x; });
}
/** Videónevek rendbetétele (Ervin, 2026-11-28): ha egy fajtából csak egy videó maradt (pl. csökkentett darabszám után a „… 2”), sorszám nélküli nevet kap; ha több van, mindegyik a saját sorszámát (az azonosítóból). A kézzel átnevezett (cn) nevek nem változnak. */
function vidNamesFix_(list) { const lbl = {}; VIDEO_KINDS_.forEach(k => { lbl[k[0]] = k[1]; }); const cnt = {}; list.forEach(x => { if (lbl[x.k]) cnt[x.k] = (cnt[x.k] || 0) + 1; });
  let ch = false; list.forEach(x => { if (!lbl[x.k] || x.cn) return; const m = /-(\d+)$/.exec(String(x.id || '')), nm = lbl[x.k] + (cnt[x.k] > 1 && m ? ' ' + m[1] : ''); if (x.name !== nm) { x.name = nm; ch = true; } }); return ch; }
/** Egy videó állapotának / vágójának módosítása. Vezetők mindent; a vágó csak a saját (vagy gazdátlan) sorainak vágási állapotát. a: {projectId, id, st?, editor?} */
/** Videósorok a régebbi (a videókövetés előtt mentett) aktív projekteknek is: a megrendelt darabszámokból; a vágó a vágói feladatkiosztásból (vagy az egyetlen vágó). */
/** Fiók nélküli értékesítő (munkatárs) jutalékai projektenként: kézi összeg, vagy kézi % × termelői alap. A szakember csak az összeget kapja meg. */
function mySalesComm_(cid) {
  if (!cid) return [];
  const pm = byId_(readAll_('projects'));
  return readAll_('deals').filter(d => d.stage === 'nyert' && d.ownerId === 'crew:' + cid).map(d => { const p = pm[d.projectId]; if (!p || p.status === 'lemondva') return null;
    const mp = String(d.commManual == null ? '' : d.commManual).trim(), amt = /^ft:/.test(mp) ? Number(mp.slice(3)) || 0 : mp !== '' && !isNaN(Number(mp)) ? Math.round(prodBase_(p) * Number(mp) / 100) : 0;
    return amt > 0 ? { projectId: p.id, name: sval_(p.name), date: sval_(p.date), endDate: sval_(p.endDate), amount: amt } : null; }).filter(Boolean);
}
/** Az admin/termelési vezető betöltéskor a régi, befejezetlen, már lemondott videófeladatok beosztásait is helyreállítja. */
function videosBackfill_() {
  const sh = sheetFor_('projects'), ca = readAll_('crewAssign'); let changed = false;
  readAll_('projects').forEach(p => {
    if (p.status === 'atadva' || p.status === 'lemondva') return;
    const cur0 = parseVideos_(p.videos), wantF = flagOn_(p.x_foto) || Number(p.x_foto_n) > 0;
    if (cur0.length) {
      // A régi, érintetlen (csak vágóhoz rendelt) sorok is eltűnnek, ha a megrendelésből kikerültek.
      const wantIds = new Set(videosEnsure_(p, []).map(x => x.id));
      if (cur0.every(x => wantIds.has(x.id)) && (!wantF || cur0.some(x => x.k === 'foto'))) return;
      withLock_(() => {
        const r = findRow_(sh, p.id); if (!r) return;
        const q = readRow_('projects', sh, r), l = parseVideos_(q.videos);
        const ids = new Set(videosEnsure_(q, []).map(x => x.id));
        const kept = l.filter(x => ids.has(x.id));
        if ((flagOn_(q.x_foto) || Number(q.x_foto_n) > 0) && !(String(q.foto_db == null ? '' : q.foto_db).trim() !== '' && Number(q.foto_db) === 0) && !kept.some(x => x.k === 'foto'))
          kept.push({ id: 'foto-1', k: 'foto', name: 'Fotók', editor: '', st: 'vagasra', at: '' });
        if (JSON.stringify(kept) === JSON.stringify(l)) return;
        q.videos = JSON.stringify(kept);
        putRow_('projects', sh, q, r); changed = true;
      });
      return;
    }
    if (!VIDEO_KINDS_.some(kn => Number(p[kn[0]]) > 0) && !wantF) return;
    const cutters = [...new Set(ca.filter(r => r.projectId === p.id && r.role === 'Vágó').map(r => String(r.crewId || '')))].filter(String);
    const vids = videosEnsure_(p, cutters), et = parseEditTasks_(p.editTasks);
    vids.forEach(x => { if (!x.editor) { const kk = x.k === 'er_post_n' ? ['er_post_n_r' + String(x.id).split('-').pop(), 'er_post_n'] : [x.k]; const o = Object.keys(et).find(id => (et[id] || []).some(k => kk.indexOf(k) >= 0)); if (o) x.editor = o; } });   /* helyszínenkénti előadás-utómunka */
    if (!vids.length) return;
    withLock_(() => { const r = findRow_(sh, p.id); if (!r) return; const q = readRow_('projects', sh, r); if (parseVideos_(q.videos).length) return; q.videos = JSON.stringify(vids); putRow_('projects', sh, q, r); changed = true; });
  });
  if (changed) dataBump_();
  dbFlush_();
}
/** Belső ellenőrzésre küldés: a videó „Belső ellenőrzés” állapotba kerül, a link és a megjegyzés mentődik, a kiválasztott vezető e-mailt kap. */
const REVIEWERS_ = { ervin: 'ervin.egri@lumosmotion.com', david: 'david.zajacz@lumosmotion.com' };
/** Az ellenőrzők (egy vagy több): a: 'david' | 'david,ervin' | ['david','ervin'] → e-mail-címek */
const rvList_ = a => (Array.isArray(a) ? a : String(a || '').split(',')).map(k => REVIEWERS_[String(k).trim()]).filter((m, i, arr) => m && arr.indexOf(m) === i);
/* ismétlésvédelem: ugyanaz a küldés (ugyanaz a link, állapot és szöveg) 3 percen belül másodszor is megérkezett (újrapróbált / dupla kérés) → nem küldjük el újra (2026-12-02) */
function sentAgo_(at) { const t = Date.parse(String(at || '').replace(' ', 'T')), n = Date.parse(now_().replace(' ', 'T')); return isNaN(t) ? 1e12 : n - t; }
function vidRepeat_(pid, vid, test) { try { const p0 = readAll_('projects').find(x => x.id === pid); const v0 = p0 && parseVideos_(p0.videos).find(x => x.id === vid); return !!(p0 && v0 && test(v0, p0)) ? { p: p0, v: v0 } : null; } catch (e) { return null; } }
function videoReview_(u, a) {
  a = a || {};
  { const lk = str_(a.link, 500).trim(), nt = str_(a.note, 6000).trim(), rep = vidRepeat_(str_(a.projectId, 64), str_(a.id, 40), v => v.st === 'ellen' && v.rvBy === u.name && String(v.note || '') === nt && sentAgo_(v.rvAt) < 180000 && (v.link === lk || (v.vers || []).some(x => x && x.link === lk)));
    if (rep && !a.noMail) { Logger.log('Ismételt átnézésre küldés kihagyva: ' + rep.p.name + ' – ' + rep.v.name); return { project: projectView_(fullProject_(rep.p), u), mail: true, repeat: true }; } }
  const tos = rvTos_(str_(a.projectId, 64), a.to), to = tos.join(','); if (!tos.length) throw new Error('Válaszd ki, ki kapja az értesítést.');
  const link = str_(a.link, 500).trim(); if (!/^https?:\/\/\S+$/i.test(link)) throw new Error('Illeszd be a videó linkjét (https://…).');
  const note = str_(a.note, 6000).trim();
  const res = videoSet_(u, { projectId: a.projectId, id: a.id, st: 'ellen', _rvTo: to });   // _rvTo: az ellenőrzők a saját „Átnézésre vár” levelüket kapják, a „Videók útja” értesítést nem
  const pid = str_(a.projectId, 64), vid = str_(a.id, 40); let p, v;
  withLock_(() => { const sh = sheetFor_('projects'), row = findRow_(sh, pid); p = readRow_('projects', sh, row); const vids = parseVideos_(p.videos); v = vids.find(x => x.id === vid);
    if (v) { if (v.note && v.rvAt && !(v.cm || []).some(c => c.k === 'note' && c.at === v.rvAt)) v.cm = (v.cm || []).concat([{ by: v.rvBy || '', at: v.rvAt, t: v.note, k: 'note', ts: '' }]).slice(-100);   // az előző leadás kísérőszövege megmarad (a saját verziójánál látszik)
      vidSetLink_(v, link); v.note = note; v.rvTo = to; v.rvBy = u.name; v.rvAt = now_(); }
    p.videos = JSON.stringify(vids); p.updatedAt = now_(); p.updatedBy = u.name; putRow_('projects', sh, p, row); dataBump_(); dbFlush_(); });
  const url = appUrl_() + '#p=' + pid + '&v=' + encodeURIComponent(vid);
  const mk = em => { const first = nick_(String((SIG_DEFAULTS_[em] || {}).name || ''), em);
    const vn = vShort_(v ? v.name : 'videó'), who = nick_(u.name, u.email) || u.name;
    /* a levél rögtön az utómunkás üzenetével kezdődik (a munka neve a tárgyban van); üzenet nélkül egy rövid sor */
    const text = (note ? note : who + ' átnézésre küldte.') + '\n\n' + url;   /* a feladó neve már a küldő (pl. „Fodor Kata · Lumos Motion”) – nem ismételjük */
    const html = '<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#202124;max-width:520px">' + (note ? '<p style="margin:0 0 16px">' + mdMail_(note) + '</p>' : '<p style="margin:0 0 16px">' + escapeHtml_(who) + ' átnézésre küldte.</p>')
      + '<p style="margin:0 0 18px"><a href="' + escapeHtml_(url) + '" style="display:inline-block;background:#1f2933;color:#fff;text-decoration:none;font-weight:bold;padding:10px 18px;border-radius:8px">▶ Megnézem</a></p></div>';
    return { text: text, html: html }; };
  if (a.noMail) return { project: projectView_(fullProject_(p), u), mail: false, name: v ? v.name : 'videó', pname: p.name, pid: pid, vid: vid, link: link };   // csoportos küldés: egy közös levél megy
  let mail = false; tos.forEach(em => { const m = mk(em); try { if (gmailSend_(em, 'Átnézésre vár: ' + vShort_(v ? v.name : 'videó') + ' · ' + p.name, m.text, mailOptsFor_(u, m.html))) mail = true;   /* a küldő az utómunkás: az ő neve a feladó, a válasz hozzá megy */ } catch (e) { Logger.log('Ellenőrzés e-mail hiba: ' + e); } });
  logEvent_(u, 'Videó belső ellenőrzésre', p.name, (v ? v.name : '') + ' → ' + tos.map(em => (SIG_DEFAULTS_[em] || {}).name || em).join(', '));
  return { project: projectView_(fullProject_(p), u), mail: mail };
}
/** Több videó egyszerre belső ellenőrzésre – egyetlen e-mail az ellenőrzőnek. a: {to, note, items:[{projectId, id, link}]} */
function videoReviewBatch_(u, a) {
  a = a || {}; const it0 = Array.isArray(a.items) && a.items[0], tos = rvTos_(it0 ? str_(it0.projectId, 64) : '', a.to); if (!tos.length) throw new Error('Válaszd ki, ki kapja az értesítést.');
  const items = (Array.isArray(a.items) ? a.items : []).slice(0, 40); if (!items.length) throw new Error('Nincs kiválasztott videó.');
  items.forEach(x => { if (!/^https?:\/\/\S+$/i.test(String(x && x.link || '').trim())) throw new Error('Minden videóhoz illeszd be a linket (https://…).'); });
  const note = str_(a.note, 6000).trim(), done = [], projects = {};
  items.forEach(x => { const r = videoReview_(u, { to: a.to, note: note, projectId: x.projectId, id: x.id, link: x.link, noMail: true }); done.push(r); projects[r.pid] = r.project; });
  const pn = done.map(r => r.pname).filter((x, i, arr) => arr.indexOf(x) === i).join(', ');
  let mail = false;
  tos.forEach(to => { const first = nick_(String((SIG_DEFAULTS_[to] || {}).name || ''), to);
  const text = 'Kedves ' + first + '!\n\n' + nick_(u.name, u.email) + ' átnézésre küldte:\n\n' + done.map(r => '• ' + r.name).join('\n') + (note ? '\n\nMegjegyzés:\n' + note : '') + '\n\nA projekt: ' + appUrl_() + '#p=' + done[0].pid + '\n\nEzt az értesítést a Lumos Motion Kft. Projekttervező szoftvere küldte.';
  const html = '<p>Kedves ' + escapeHtml_(first) + '!</p><p><b>' + escapeHtml_(nick_(u.name, u.email)) + '</b> átnézésre küldte:</p><ul>' + done.map(r => '<li><a href="' + escapeHtml_(appUrl_() + '#p=' + r.pid + '&v=' + encodeURIComponent(r.vid)) + '">' + escapeHtml_(r.name) + '</a></li>').join('') + '</ul>' + (note ? '<p><b>Megjegyzés:</b><br>' + mdMail_(note) + '</p>' : '') + '<p><a href="' + escapeHtml_(appUrl_() + '#p=' + done[0].pid) + '">A projekt megnyitása</a></p><p style="color:#7b8794;font-size:12px;font-style:italic;margin-top:18px">Ezt az értesítést a Lumos Motion Kft. Projekttervező szoftvere küldte.</p>';
  try { if (gmailSend_(to, 'Átnézésre vár: ' + done.length + ' videó · ' + pn, text, mailOptsFor_(u, html))) mail = true; } catch (e) { Logger.log('Ellenőrzés e-mail hiba: ' + e); } });
  return { projects: Object.keys(projects).map(k => projects[k]), mail: mail, n: done.length };
}
/** Hozzászólás egy videóhoz (vezető vagy a projekt vágója); ts: másodperc a videóban, ha a lejátszóból időponthoz kötötték. A vágó e-mailt kap, ha más írt; ha ő írt, az ellenőrző. */
const pinStrip_ = t => String(t || '').replace(/^\[file\](https:\/\/\S+?)\|([^|\n]*)\|([^\n]*)$/gm, 'Csatolt fájl: $2 ($3) – $1').replace(/\s*@\d{1,3}(?:\.\d)?,\d{1,3}(?:\.\d)?\]/g, ' – jelölés]');   // az e-mailben nincs emoji (a levelezők elrontják)   // a tű koordinátái az e-mailben nem kellenek
/* hozzászólás az értesítésben (Ervin, 2026-12-09): a válaszjelölő („⤷{…}”) nem kell; a rövid (telefon, csengő) változatban a megszólítás sem – „Kata: Igen, most…” */
const cmMail_ = t => pinStrip_(String(t || '').replace(/^⤷\{[^}]{1,60}\} ?/, ''));
const cmLead_ = t => { const L = cmMail_(t).split('\n'); while (L.length > 1 && (!L[0].trim() || /^(kedves|szia|sziasztok|szius|helló|hello|hali|halihó|üdv|üdvözlöm|jó napot|jó reggelt|hé)\b[^\n]{0,40}$/i.test(L[0].trim()))) L.shift(); return L.join('\n').trim(); };
function videoComment_(u, a) {
  a = a || {};
  const pid = str_(a.projectId, 64), vid = str_(a.id, 40), mgr = u.role === 'admin' || u.role === 'editor', appr = a.appr === true && mgr, t0 = str_(a.text, 6000).trim(), t = appr && t0 ? '✅ Jóváhagyva – megjegyzés: ' + t0 : t0;   // appr: jóváhagyáskor írt tájékoztató megjegyzés a vágónak
  if (t.length < 1) throw new Error('Írj valamit a hozzászólásba.');
  if (/^\[file\]/m.test(t)) { try { vupShareProject_(pid, t); } catch (e) { Logger.log('Megosztás (hozzászólás): ' + e); } }   // a csatolt fájlt az utómunkások is megnyithassák
  if (!mgr && !readAll_('crewAssign').some(r => r.projectId === pid && r.crewId === u.crewId && r.role === 'Vágó')) throw new Error('FORBIDDEN: Csak a vezetők és a projekt vágója szólhat hozzá.');
  const ts = a.ts !== '' && a.ts != null && isFinite(Number(a.ts)) ? Math.max(0, Math.round(Number(a.ts))) : '';
  let p, v, dup = false, askAt = '';
  withLock_(() => { const sh = sheetFor_('projects'), row = findRow_(sh, pid); if (!row) throw new Error('A projekt nem található.');
    p = readRow_('projects', sh, row); const vids = parseVideos_(p.videos); v = vids.find(x => x.id === vid); if (!v) throw new Error('A videó nem található.');
    const isRep = /^⤷\{/.test(t);   // ask: vezető kérdése/üzenete belső ellenőrzésben, állapotváltás nélkül (Ervin, 2026-12-01)
    // válasz egy meglévő hozzászólásra: minden állapotban mehet (beszélgetés)
    if (appr && v.st !== 'leadva' && v.st !== 'jovahagyva') throw new Error('A jóváhagyási megjegyzés csak jóváhagyott videóhoz küldhető.');
    if (!appr && mgr && a.ask !== true && v.st === 'ellen') throw new Error('Belső ellenőrzésben nincs külön hozzászólás: írd be az észrevételeket, és ✏️ Módosítás kérése (vagy ✅ Jóváhagyás).');
    if (!isRep && !appr && v.st === 'leadva') throw new Error('Az ügyfél jóváhagyására váró videóhoz nem lehet hozzászólni.');
    if (!isRep && !mgr && v.st !== 'vagas' && v.st !== 'ellen') throw new Error('A videó már le van adva – most nem lehet hozzászólni.');   // belső ellenőrzés alatt a vágó írhat az ellenőrzőnek (2026-12-02)
    /* ugyanaz a hozzászólás kétszer (duplán kattintott küldés, visszatöltött szöveg újraküldése): 15 percen belül nem kerül be újra, e-mail sem megy */
    const last = (v.cm || []).slice().reverse().find(c => c && c.by === u.name && c.k !== 'note');
    if (last && String(last.t || '').trim() === t && Date.parse(now_().replace(' ', 'T')) - Date.parse(String(last.at || '').replace(' ', 'T')) < 15 * 60000) { dup = true; return; }
    /* korábban már elküldött, szó szerint ugyanaz a szöveg (pl. a megőrzött piszkozat újra elküldve – 2026-12-04, Nóri): rákérdezünk, és csak megerősítésre (force) kerül be újra */
    { const prev = (v.cm || []).slice().reverse().find(c => c && c.by === u.name && c.k !== 'note' && String(c.t || '').trim() === t); if (prev && a.force !== true) { askAt = String(prev.at || ''); return; } }
    v.cm = (v.cm || []).concat([{ by: u.name, at: now_(), t: t, ts: ts }]).slice(-100);
    p.videos = JSON.stringify(vids); p.updatedAt = now_(); p.updatedBy = u.name; p.mutationId = Utilities.getUuid(); putRow_('projects', sh, p, row); dataBump_(); dbFlush_(); });
  if (askAt) return { dupAsk: true, at: askAt };
  if (dup) return { project: projectView_(fullProject_(p), u), dup: true };
  let sentTo = '', cmTo = '';
  try { const c = v.editor ? readAll_('crew').find(x => x.id === v.editor) : null, own = c && u.crewId && c.id === u.crewId;
    const to = own ? String(v.rvTo || '').trim() : c ? String(c.email || '').trim() : '';
    if (to && to.toLowerCase() !== String(u.email || '').toLowerCase()) { const url = appUrl_() + '#p=' + pid + '&v=' + encodeURIComponent(vid), tl = ts !== '' ? ' [' + Math.floor(ts / 60) + ':' + ('0' + ts % 60).slice(-2) + ']' : '';
      gmailSend_(to, (appr ? '✅ Jóváhagyva: ' : 'Hozzászólás: ') + vShort_(v.name) + ' · ' + p.name, nick_(u.name, u.email) + (appr ? ' (jóváhagyta)' : '') + ': ' + tl.trim() + (tl ? ' ' : '') + cmLead_(t) + '\n\n' + url,   /* név, majd rögtön az üzenet – a „hozzászólt” és a teljes videónév csak helyet foglalt (Ervin, 2026-12-09) */
        Object.assign(mailOptsFor_(u, '<p><b>' + escapeHtml_(nick_(u.name, u.email)) + '</b>' + (appr ? ' jóváhagyta' : ' hozzászólt') + '</p><p style="padding:10px 12px;background:#f3f6fb;border-left:4px solid #2f6fdf">' + (tl ? '<b>' + escapeHtml_(tl.trim()) + '</b> ' : '') + mdMail_(cmMail_(t)) + '</p><p><a href="' + escapeHtml_(url) + '">A videó megnyitása</a></p>'), { __nk: 'vidCm' }));
      sentTo = cmRcptNames_(to); cmTo = to; } } catch (e) { Logger.log('Hozzászólás e-mail hiba: ' + e); }
  /* @-os megjelölés (Ervin, 2026-12-06): a megjelöltek külön levelet kapnak – csak a megengedett körből (mentionTargets_), a címeket a háttér oldja fel */
  try { const want = (Array.isArray(a.mention) ? a.mention : []).map(x => str_(x, 60)).slice(0, 10);
    if (want.length) { const T = mentionTargets_(u, p), me = String(u.email || '').toLowerCase(), done = String(cmTo || '').toLowerCase().split(',').map(x => x.trim());
      const url = appUrl_() + '#p=' + pid + '&v=' + encodeURIComponent(vid), names = [];
      want.forEach(id => { const t2 = T.find(x => x.id === id); if (!t2 || !t2.email || t2.email.toLowerCase() === me || done.includes(t2.email.toLowerCase())) return; done.push(t2.email.toLowerCase());
        gmailSend_(t2.email, '📣 ' + nick_(u.name, u.email) + ' megemlített: ' + vShort_(v.name) + ' · ' + p.name, nick_(u.name, u.email) + ': ' + cmLead_(t) + '\n\n' + url,
          Object.assign(mailOptsFor_(u, '<p><b>' + escapeHtml_(nick_(u.name, u.email)) + '</b> megemlített egy hozzászólásban: <b>' + escapeHtml_(vShort_(v.name)) + '</b> – ' + escapeHtml_(p.name) + '</p><p style="padding:10px 12px;background:#f3f6fb;border-left:4px solid #2f6fdf">' + mdMail_(cmMail_(t)) + '</p><p><a href="' + escapeHtml_(url) + '">Megnyitás és válasz</a></p>'), { __nk: 'vidCm' }));
        names.push(t2.name); });
      if (names.length) sentTo = [sentTo].concat(names).filter(Boolean).join(', '); } } catch (e) { Logger.log('Megjelölés e-mail hiba: ' + e); }
  logEvent_(u, 'Videó hozzászólás', p.name, v.name);
  return { project: projectView_(fullProject_(p), u), sentTo: sentTo };   // a küldő látja, kinek ment ki (Ervin, 2026-12-04)
}
/* a hozzászólás címzettjeinek neve (a stáblistából; ha ott nincs, az e-mail-cím) – a küldő saját választása / a projekt vágója */
function cmRcptNames_(to) { let cr = []; try { cr = readAll_('crew'); } catch (e) {}
  return String(to || '').split(/\s*[,;]\s*/).filter(Boolean).map(em => { const c = cr.find(x => String(x.email || '').toLowerCase().split(/[,;\s]+/).indexOf(em.toLowerCase()) >= 0); return c && String(c.name || '').trim() ? nick_(c.name, em) : em; }).join(', '); }
/** Hozzászólás törlése: mindenki csak a sajátját. a: {projectId, id, idx, at} – az at a véletlen rossz törlés ellen. */
function videoCommentDel_(u, a) {
  a = a || {};
  const pid = str_(a.projectId, 64), vid = str_(a.id, 40), idx = Math.floor(Number(a.idx)), at = str_(a.at, 30);
  let p;
  withLock_(() => { const sh = sheetFor_('projects'), row = findRow_(sh, pid); if (!row) throw new Error('A projekt nem található.');
    p = readRow_('projects', sh, row); const vids = parseVideos_(p.videos), v = vids.find(x => x.id === vid); if (!v) throw new Error('A videó nem található.');
    const kind = str_(a.kind, 10);
    if (kind === 'note') throw new Error('Az ellenőrzésre küldés megjegyzése nem törölhető.');
    if (v.st === 'leadva' || v.st === 'jovahagyva') throw new Error('A leadott videó hozzászólásai már nem törölhetők.');
    { const c0 = (v.cm || []).find(c => c.at === at); if (c0 && /\[\d{1,3}:\d{2}/.test(String(c0.t || ''))) throw new Error('Az időkódos észrevétel nem törölhető (a vágó ez alapján dolgozik).'); }
    if (kind === 'fb' || kind === 'note') {   // a régi visszadobási indok / az ellenőrzésre küldés megjegyzése
      const by = kind === 'fb' ? v.fbBy : v.rvBy, w = kind === 'fb' ? v.fbAt : v.rvAt;
      if (by !== u.name) throw new Error('FORBIDDEN: Csak a saját hozzászólásodat törölheted.'); if (String(w || '') !== at) throw new Error('A hozzászólás közben megváltozott – frissíts, és próbáld újra.');
      if (kind === 'fb') v.fb = ''; else v.note = '';
    } else {
    let k = (v.cm || [])[idx] && v.cm[idx].at === at && v.cm[idx].by === u.name ? idx : (v.cm || []).findIndex(c => c.at === at && c.by === u.name);   // az időbélyeg + szerző azonosít (a sorszám közben elcsúszhat)
    if (k < 0) { if ((v.cm || []).some(c => c.at === at)) throw new Error('FORBIDDEN: Csak a saját hozzászólásodat törölheted.'); k = -1; }
    if (k >= 0) v.cm.splice(k, 1);   // ha már nincs meg (pl. kétszer küldött törlés), nincs teendő
    } p.videos = JSON.stringify(vids); p.updatedAt = now_(); p.updatedBy = u.name; p.mutationId = Utilities.getUuid(); putRow_('projects', sh, p, row); dataBump_(); dbFlush_(); });
  logEvent_(u, 'Videó hozzászólás törölve', p.name, vid);
  return { project: projectView_(fullProject_(p), u) };
}
/** Időkódos észrevétel kipipálása (elvégezve): a vezető vagy a videó vágója. a: {projectId, id, key, on} */
function videoCmDone_(u, a) {
  a = a || {};
  const pid = str_(a.projectId, 64), vid = str_(a.id, 40), key = str_(a.key, 60), on = a.on === true || a.on === 'true';
  if (!key) throw new Error('Hiányzik az észrevétel azonosítója.');
  let p;
  withLock_(() => { const sh = sheetFor_('projects'), row = findRow_(sh, pid); if (!row) throw new Error('A projekt nem található.');
    p = readRow_('projects', sh, row); const vids = parseVideos_(p.videos), v = vids.find(x => x.id === vid); if (!v) throw new Error('A videó nem található.');
    const mgr = u.role === 'admin' || u.role === 'editor';
    if (u.role === 'admin' || !(v.editor && v.editor === u.crewId)) throw new Error('FORBIDDEN: Az észrevételeket csak a videó vágója pipálhatja ki.');
    if (!mgr && v.st !== 'vagas') throw new Error('A videó már le van adva – a pipákat most nem lehet módosítani.');
    const d = (v.dn || []).filter(k => k !== key); if (on) d.push(key); v.dn = d.slice(-300);
    v.dnBy = v.dnBy || {}; if (on) v.dnBy[key] = { by: u.name, at: now_() }; else delete v.dnBy[key];
    p.videos = JSON.stringify(vids); p.updatedAt = now_(); p.updatedBy = u.name; p.mutationId = Utilities.getUuid(); putRow_('projects', sh, p, row); dataBump_(); dbFlush_(); });
  return { project: projectView_(fullProject_(p), u) };
}
/** Küldés az ügyfélnek jóváhagyásra: a videó „Ügyfél jóváhagyására vár” állapotba kerül, a kapcsolattartó e-mailt kap a linkkel (és a megjegyzéssel). a: {projectId, id, to, link, note, text} */
let VC_FINAL_ = false, VC_QUIET_ = false, VC_DELIVER_ = false, VC_MD_ = false, VC_DL_ = null;   // VC_MD_: a vezető átírta (formázta) a levelet a kiküldő ablakban   // VC_DELIVER_: a már jóváhagyott videók végleges kiküldése (nem állít át, a jóváhagyást nem írja felül)   // videoAuto_ állítja: véglegesként (jóváhagyás nélkül) megy; a vágó saját kiküldésénél nincs „jóváhagyták” levél neki
/** „Az összes videót … az ügyfélportálon is …” sor, ha a címzettek közül valakinek van portál-hozzáférése (különben üres) */
function portalMailLine_(p, to) {
  try { const cn = String(p && p.client || '').trim().toLowerCase(), c = cn ? readAll_('clients').find(x => String(x.name || '').trim().toLowerCase() === cn) : null; if (!c || typeof portalEmails_ !== 'function') return '';
    const pe = portalEmails_(c), rc = String(to || '').split(/\s*,\s*/).map(x => x.trim().toLowerCase()).filter(Boolean); if (!rc.some(x => pe.indexOf(x) >= 0)) return '';
    return clientEn_(p) ? 'You can follow all your videos in one place on our client portal: ' + CLIENT_URL.replace(/^https?:\/\//, '') : 'Az összes videótokat egy helyen, az ügyfélportálon is követheted: ' + CLIENT_URL.replace(/^https?:\/\//, ''); } catch (e) { return ''; } }
/** Ügyfélportál-gomb a „Videó megtekintése” gomb mellé (Ervin, 2026-12-19): csak ha a címzettek közül valakinek van portál-hozzáférése –
 *  a portálon a belépő a saját Google-fiókjával csak a saját cége anyagait látja (79_ugyfelportal.gs). Különben üres. */
function portalMailBtn_(p, to) {
  if (!portalMailLine_(p, to)) return ''; const en = clientEn_(p);
  return '<a class="lmpbtn" href="' + escapeHtml_(CLIENT_URL) + '" style="display:inline-block;vertical-align:middle;margin:6px 0 6px 8px;background:#ffffff;border:1px solid #d9dee6;border-radius:10px;padding:19px 18px;text-decoration:none;color:#1d2a38;font-family:Montserrat,Arial,sans-serif;font-size:14px;font-weight:600;line-height:22px;white-space:nowrap">'
    + (en ? 'Sign in to the client portal &nbsp;&rarr;' : 'Belépés az ügyfélportálra &nbsp;&rarr;') + '</a>'; }
/** a levél HTML-sorai: a portál-mondat helyett (és az előtte álló üres sor helyett) a gomb az első megtekintő gomb mellé kerül; ha nincs ilyen gomb, a mondat marad */
function portalMailMerge_(lines, pl, pb, isBtn) {
  if (!pb || !pl) return lines.map(x => x.h); const k = lines.findIndex(x => isBtn(x.l)); if (k < 0) return lines.map(x => x.h);
  const j = lines.findIndex(x => String(x.l).trim() === pl), skip = {}; if (j >= 0) { skip[j] = 1; if (j > 0 && !String(lines[j - 1].l).trim()) skip[j - 1] = 1; }
  return lines.map((x, i) => i === k ? x.h + pb : x).filter((x, i) => !skip[i]).map(x => typeof x === 'string' ? x : x.h); }
function videoClient_(u, a) {
  a = a || {}; const fin = VC_FINAL_;
  { const lk = str_(a.link, 500).trim(), tl = str_(a.to, 600).trim().toLowerCase(), rep = vidRepeat_(str_(a.projectId, 64), str_(a.id, 40), v => v.st === (fin ? 'jovahagyva' : 'leadva') && v.link === lk && (v.cm || []).some(c => c && c.by === u.name && /^(Ügyfélnek elküldve|TESZT: az ügyfélnek)/.test(String(c.t || '')) && String(c.t || '').toLowerCase().indexOf(tl) >= 0 && sentAgo_(c.at) < 180000));
    if (rep) { Logger.log('Ismételt ügyfélküldés kihagyva: ' + rep.p.name + ' – ' + rep.v.name); return { project: projectView_(fullProject_(rep.p), u), mail: true, repeat: true }; } }
  if (u.role !== 'admin' && u.role !== 'editor') throw new Error('FORBIDDEN: Az ügyfélnek a projektvezető küldheti el.');
  const tos = str_(a.to, 600).split(/\s*,\s*/).map(x => x.trim()).filter(Boolean).slice(0, 8), to = tos.join(', '); if (!tos.length || !tos.every(x => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x))) throw new Error('Adj meg érvényes e-mail címet.');   // több címzett is lehet
  const link = str_(a.link, 500).trim(); if (!/^https?:\/\/\S+$/i.test(link)) throw new Error('Illeszd be a videó linkjét (https://…).');
  const pid = str_(a.projectId, 64), vid = str_(a.id, 40), note = str_(a.note, 6000).trim(); let text = str_(a.text, 6000).trim();
  const ids = (Array.isArray(a.ids) && a.ids.length > 1 ? a.ids : [vid]).map(x => str_(x, 40)).filter(Boolean).slice(0, 30);   // több videó egy levélben (közös jóváhagyó oldal)
  let apprOk = false; if (!VC_DELIVER_) ids.forEach(id => { const r0 = videoSet_(u, Object.assign({ projectId: pid, id: id, st: fin ? 'jovahagyva' : 'leadva', _via: 'client' }, VC_QUIET_ ? { _quiet: 1 } : {}, id === vid && a.apprNote ? { apprNote: a.apprNote } : {})); if (r0 && r0.apprNote) apprOk = true; });   /* a belső jóváhagyás megjegyzése a vágónak szóló EGY levélben megy (Ervin, 2026-11-26) */
  const clCode = clientShort_(clientToken_(Object.assign({ p: pid, v: vid, s: String(u.email || ''), c: to }, ids.length > 1 ? { vs: ids } : {}, fin ? { f: 1 } : {}))), clX = Date.now() + 59 * 864e5;   // a jóváhagyó link kódja a videón is megmarad (azonnal másolható újra – Ervin, 2026-12-10)
  let p, v, names = [], fwd = []; const cmAt = now_();
  withLock_(() => { const sh = sheetFor_('projects'), row = findRow_(sh, pid); p = readRow_('projects', sh, row); const vids = parseVideos_(p.videos); v = vids.find(x => x.id === vid);
    ids.forEach(id => { const w = vids.find(x => x.id === id); if (!w) return; names.push(w.name); if (id === vid || ids.length === 1) w.link = link; fwd.push({ n: w.name, l: String(w.link || '').trim() }); w.cl = clCode; w.clX = clX; w.seenAt = ''; w.seenLast = ''; w.seenN = 0; if (fin && !VC_DELIVER_) { w.okBy = 'auto'; w.okAt = w.okAt || now_(); }   // jóváhagyás nélkül, véglegesként átadva
      w.cm = (w.cm || []).concat([{ by: u.name, at: cmAt, t: (clientMailLive_() ? (VC_DELIVER_ ? 'Végleges anyagok elküldve (' + to + ')' : 'Ügyfélnek elküldve (' + to + ')') : 'TESZT: az ügyfélnek szóló levél (' + to + ') csak neked ment ki') + (ids.length > 1 ? ' – ' + ids.length + ' videó egy levélben' : '') + (fin && !VC_DELIVER_ ? ' – véglegesként, jóváhagyás nélkül' : '') + (note ? ': ' + note : ''), ts: '' }]).slice(-100); });
    p.videos = JSON.stringify(vids); p.updatedAt = now_(); p.updatedBy = u.name; putRow_('projects', sh, p, row); dataBump_(); dbFlush_(); });
  const live = clientMailLive_(), sendTo = live ? to : String(u.email || '');   // TESZT: amíg nincs élesítve, a levél a küldőhöz megy, nem az ügyfélhez
  if (!sendTo) throw new Error('Tesztüzemben a levél neked menne, de nincs e-mail címed.');
  const pageUrl = CLIENT_URL + '/' + clCode;   // rövid link: /v/<kód> → jóváhagyó oldal   // egyetlen link: a jóváhagyó oldal (ott nézi meg a videót, és ott dönt)
  text = text.split(link).join(pageUrl); if (text.indexOf(pageUrl) < 0 && !(VC_DELIVER_ && (VC_DL_ || /https?:\/\/\S+/i.test(text)))) text = text + '\n\n' + pageUrl;
  const mdN = VC_DELIVER_ ? 1e9 : (VC_MD_ || (a && a.md)) ? text.split('\n').length : 0;   // a.md: a kiküldő ablak formázó sávval írt levele (2026-12-10)   // ennyi sor formázott (a vezető szerkesztette); az utána fűzött továbbküldő linkek sima szövegek
  /* az ügyfélportál linkje is (ügyfél kérése, 2026-12-17): ha a címzettek között van portál-hozzáférésű, a levél végére – a felület előnézete ugyanezt mutatja */
  const pl = portalMailLine_(p, to), pb = portalMailBtn_(p, to); if (pl && text.indexOf(pl) < 0) text = text + '\n\n' + pl;   // a kész anyagok kiküldésében is (Ervin, 2026-12-19); a HTML-ben gombként a megtekintő gomb mellett
  /* véglegesként (ügyfél-jóváhagyás nélkül): a videó saját linkje is a levélbe kerül, hogy az ügyfél csak kimásolja és továbbküldje (Ervin, 2026-12-04 – Szilvi kérése) */
  if (fin && !VC_DELIVER_) { const F = fwd.filter(x => /^https?:\/\/\S+$/i.test(x.l)).filter((x, i, l) => l.findIndex(y => y.l === x.l) === i);
    if (F.length) text = text + '\n\n' + (clientEn_(p) ? (F.length > 1 ? 'To share – anyone can open these links, just copy and forward them:' : 'To share – anyone can open this link, just copy and forward it:') : (F.length > 1 ? 'Továbbküldéshez – ezeket a linkeket bárki megnyithatja, csak másold ki és küldd tovább:' : 'Továbbküldéshez – ezt a linket bárki megnyithatja, csak másold ki és küldd tovább:')) + '\n' + (F.length > 1 ? F.map(x => vShort_(x.n) + ': ' + x.l).join('\n') : F[0].l); }
  const btn = '<a class="lmbtn" href="' + escapeHtml_(pageUrl) + '" style="display:inline-block;background:#f6efe1;border:1px solid #e3d3b0;border-radius:10px;padding:6px 22px 6px 10px;text-decoration:none;color:#1d2a38;font-family:Montserrat,Arial,sans-serif;line-height:1.2">'
    + '<img class="lmstamp" src="' + FRONTEND_URL + '/mail/stamp.png" width="48" height="48" alt="Lumos Motion" style="vertical-align:middle;border:0;display:inline-block">'
    + '<span style="display:inline-block;vertical-align:middle;border-left:1px solid #e3d3b0;padding-left:14px;margin-left:12px">'
    + '<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="display:inline-table;border-collapse:collapse;vertical-align:middle"><tr><td style="vertical-align:middle;font-size:15px;font-weight:600;color:#1d2a38;line-height:26px;white-space:nowrap">' + (clientEn_(p) ? (ids.length > 1 ? 'Watch the videos' : v && v.k === 'foto' ? 'View the photos' : 'Watch the video') : (ids.length > 1 ? 'Videók' : v && v.k === 'foto' ? 'Fotók' : 'Videó') + ' megtekintése') + '</td>'
    + '<td style="vertical-align:middle;padding-left:12px;line-height:0;font-size:0"><span style="display:inline-block;padding:7px 7px 7px 10px;border-radius:50%;background:#1d2a38;line-height:0;font-size:0"><span style="display:block;width:0;height:0;border-style:solid;border-width:6px 0 6px 10px;border-color:transparent transparent transparent #ffffff"></span></span></td></tr></table></span></a>';   // CSS-sel rajzolt lejátszás gomb (a ▶ jelet a Gmail sárga emojivá alakítja)   // Lumos postabélyegzős „levél” gomb (a pecsét kép: /mail/stamp.png)
  const btnCss = '<style>.lmbtn:hover{background:#efe3c6!important;border-color:#d4b97c!important;box-shadow:0 4px 12px rgba(29,42,56,.16)}.lmbtn:active{background:#e6d4ab!important;box-shadow:inset 0 2px 5px rgba(29,42,56,.18)}.lmbtn .lmstamp{transition:transform .2s}.lmbtn:hover .lmstamp{transform:rotate(-8deg) scale(1.06)}.lmbtn:active .lmstamp{transform:rotate(-8deg) scale(.96)}</style>';
  const sig0 = signatureFor_(u), sig = sig0 && clientEn_(p) ? sigEn_(sig0, u.name) : sig0, html = portalMailMerge_(text.split(/\n/).map((l, i) => ({ l: l, h: l.trim() === pageUrl ? btn : VC_DL_ && l.trim() === LMBTN_TOK_ ? lmMailBtn_(VC_DL_.url, VC_DL_.label) : i < mdN ? mdMailUrl_(l) : escapeHtml_(l).replace(/(https?:\/\/\S+)/g, '<a href="$1">$1</a>').replace(/(^|[\s(])(ugyfelportal\.lumosmotion\.hu)(?=$|[\s.,)])/g, '$1<a href="https://$2">$2</a>') })), pl, pb, l => l.trim() === pageUrl || !!(VC_DL_ && l.trim() === LMBTN_TOK_)).join('<br>');   /* a kiküldő ablak formázott szövege (félkövér, lista…) */
  const subj = (live ? '' : '[TESZT – valójában neki: ' + to + '] ') + (str_(a.subject, 200).trim() || (ids.length > 1 ? 'Elkészültek: ' + ids.length + ' db videó – ' + p.name : 'Elkészült: ' + (v ? vShort_(v.name) : 'videó') + ' – ' + p.name));
  if (VC_DL_) text = mailBtnPlain_(text, VC_DL_.url);
  MAIL_CAP_ = [];
  let mail = false; try { mail = gmailSend_(sendTo, subj, text + (sig ? '\n\n' + sig.text : ''), Object.assign(mailOptsFor_(u, btnCss + '<div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.55">' + html + '</div>' + (sig ? '<br>' + sig.html : '')), { name: u.name || 'Lumos Motion', __keepFrom: 1 })); } catch (e) { Logger.log('Ügyfél e-mail hiba: ' + e); }   /* ügyfélnek: a küldő saját címéről (álnév / domainszintű megbízás), nem az info@-ról és nem a telepítő címéről más nevével (Ervin, 2026-12-01) */
  { const cap = MAIL_CAP_; MAIL_CAP_ = null; if (mail && cap && cap.length) mailCopyPut_(ids.map(id => pid + '|' + id + '|' + String(cmAt).replace('T', ' ').slice(0, 16)), cap[cap.length - 1]); }   // a kiküldött levél másolata – bárki küldte, a vezető később megnézheti (2026-12-14)
  const tpl = ids.length > 1 ? '' : str_(a.tpl, 4000).trim();   // a kiküldött levél sablonként megmarad az ügyfélnél ({video}, {projekt}, {link} helyőrzőkkel)
  if (tpl) { try { const cn = String(p.client || '').trim().toLowerCase(), csh = sheetFor_('clients'); withLock_(() => { const c = readAll_('clients').find(x => String(x.name || '').trim().toLowerCase() === cn); if (!c) return; const r = findRow_(csh, c.id); if (!r) return; const q = readRow_('clients', csh, r); q.vidMail = tpl; q.updatedAt = now_(); putRow_('clients', csh, q, r); dbFlush_(); }); } catch (e) { Logger.log('Sablon mentése: ' + e); } }
  logEvent_(u, fin ? 'Kész videó elküldve az ügyfélnek (jóváhagyás nélkül)' : 'Videó ügyfélnek elküldve', p.name, (ids.length > 1 ? names.join(', ') : (v ? v.name : '')) + ' → ' + to);
  return { project: projectView_(fullProject_(p), u), mail: mail, test: !live, apprNote: apprOk };
}
/* ===== Jóváhagyás nélküli átadás (Ervin, 2026-12-01) – projektenként, az Utómunka táblán kapcsolható =====
   ni = belső jóváhagyás nélkül: a vágó „kész” jelzésére a videó belső ellenőrzés nélkül, rögtön az ügyfélhez megy.
   nc = ügyfél-jóváhagyás nélkül: az ügyfél véglegesként kapja meg (e-mail a linkkel), a videó jóváhagyott lesz, az utolsó után a projekt Kész.
   Mindkettő bekapcsolva: a vágó „kész” jelzésére a végleges videó megy ki. A levél annak a vezetőnek a nevében megy, aki a beállítást mentette (s). */
function vidFlowOf_(p) { let o = {}; const raw = p && p.vidFlow; if (raw && typeof raw === 'object') o = raw; else { try { o = JSON.parse(String(raw || '') || '{}') || {}; } catch (e) { o = {}; } }
  return { ni: o.ni === true, nc: o.nc === true, to: String(o.to || ''), s: String(o.s || ''), sn: String(o.sn || ''), at: String(o.at || ''), by: String(o.by || ''), ext: o.ext === true, rv: String(o.rv || '').split(',').map(x => x.trim()).filter((x, i, l) => REVIEWERS_[x] && l.indexOf(x) === i).join(','), rm: clRemCfg_(o.rm) }; }
const MAIL_RE_ = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** Projektfelelős(ök) (Ervin, 2026-12-02): a belső jóváhagyásra küldés nekik megy (a vágó nem választ). Az ügyvezető és a termelési vezető állítja. a: {projectId, rv: 'david,ervin' | 'david' | ''} */
function vidReviewerSet_(u, a) {
  a = a || {}; if (u.role !== 'admin' && u.role !== 'editor') throw new Error('FORBIDDEN: Az utómunka-felelőst a termelési vezető vagy az ügyvezető állítja.');
  const pid = str_(a.projectId, 64), ks = str_(a.rv, 60).split(',').map(x => x.trim()).filter(Boolean); if (ks.some(k => !REVIEWERS_[k])) throw new Error('Ismeretlen utómunka-felelős.');
  const rv = ks.filter((k, i) => ks.indexOf(k) === i).join(',');   // több projektfelelős is lehet: mindenki megkapja
  let p;
  withLock_(() => { const sh = sheetFor_('projects'), row = findRow_(sh, pid); if (!row) throw new Error('A projekt nem található.');
    p = readRow_('projects', sh, row); let o = {}; try { o = typeof p.vidFlow === 'object' && p.vidFlow ? p.vidFlow : JSON.parse(String(p.vidFlow || '') || '{}') || {}; } catch (e) { o = {}; }
    if (rv) o.rv = rv; else delete o.rv; p.vidFlow = Object.keys(o).length ? JSON.stringify(o) : '';
    p.updatedAt = now_(); p.updatedBy = u.name; putRow_('projects', sh, p, row); dataBump_(); dbFlush_(); });
  logEvent_(u, 'Utómunka-felelős', p.name, rv ? rv.split(',').map(k => (SIG_DEFAULTS_[REVIEWERS_[k]] || {}).name || k).join(', ') : 'nincs');
  return { project: projectView_(fullProject_(p), u) };
}
/* a belső ellenőrzés címzettje: a projektfelelős, ha be van állítva; különben akit a vágó kiválasztott */
function rvTos_(pid, to) { try { const p0 = readAll_('projects').find(x => x.id === pid); const fl = p0 ? vidFlowOf_(p0) : null; if (fl && fl.rv) return rvList_(fl.rv); } catch (e) { } return rvList_(to); }
function vidFlowSet_(u, a) {
  a = a || {};
  if (u.role !== 'admin' && u.role !== 'editor') throw new Error('FORBIDDEN: A jóváhagyás nélküli átadást a termelési vezető vagy az ügyvezető kapcsolhatja be.');
  const pid = str_(a.projectId, 64), ni = a.ni === true, nc = a.nc === true;
  const tos = str_(a.to, 600).split(/\s*,\s*/).map(x => x.trim()).filter(Boolean).filter((x, i, arr) => arr.indexOf(x) === i).slice(0, 8);
  if (tos.some(x => !MAIL_RE_.test(x))) throw new Error('Érvénytelen e-mail-cím: ' + tos.find(x => !MAIL_RE_.test(x)));
  if ((ni || nc) && !tos.length) throw new Error('Add meg, kinek menjen a kész videó (az ügyfél e-mail-címe).');
  if ((ni || nc) && !String(u.email || '').trim()) throw new Error('A levél a te nevedben menne ki, de nincs e-mail-címed.');
  let p;
  withLock_(() => { const sh = sheetFor_('projects'), row = findRow_(sh, pid); if (!row) throw new Error('A projekt nem található.');
    p = readRow_('projects', sh, row); if (p.status === 'lemondva') throw new Error('A projekt le van mondva.');
    const old = vidFlowOf_(p), on = ni || nc;
    p.vidFlow = on ? JSON.stringify(Object.assign({ ni: ni, nc: nc, to: tos.join(', '), s: String(u.email || '').trim(), sn: String(u.name || ''), at: now_(), by: String(u.name || '') }, old.rv ? { rv: old.rv } : {}, old.ext ? { ext: true } : {}, old.rm.set ? { rm: clRemRaw_(old.rm) } : {})) : (tos.length || old.rv || old.ext || old.rm.set ? JSON.stringify(Object.assign(tos.length ? { to: tos.join(', ') } : {}, old.rv ? { rv: old.rv } : {}, old.ext ? { ext: true } : {}, old.rm.set ? { rm: clRemRaw_(old.rm) } : {})) : '');   // a projektfelelős megmarad
    if (!on && !old.ni && !old.nc && !tos.length && !old.to) return;
    p.updatedAt = now_(); p.updatedBy = u.name; putRow_('projects', sh, p, row); dataBump_(); dbFlush_(); });
  logEvent_(u, 'Videó-átadás menete', p.name, (ni ? 'belső jóváhagyás nélkül' : 'belső jóváhagyással') + ', ' + (nc ? 'ügyfél-jóváhagyás nélkül' : 'ügyfél-jóváhagyással') + (tos.length ? ' · címzett: ' + tos.join(', ') : ''));
  return { project: projectView_(fullProject_(p), u) };
}
/* névelő a következő szó kiejtése szerint (a felület huArt függvényének megfelelője) */
/* „a(z)” → a kiejtés szerinti névelő (Ervin, 2026-12-12: „a zárójeles z gyagyi – az app határozza meg”). HTML-címkén és nyitó idézőjelen átlát (pl. „a(z) <b>„Aftermovie”</b>” → „az …”). */
const fixArt_ = t => String(t == null ? '' : t).replace(/(^|[^0-9A-Za-zÀ-ž])([Aa])\(z\)(\s+)((?:<[^>]*>|[„"'(«»“‚‘]|\s)*)([^\s<]+)/g, (m, pre, a, sp, mid, w) => { if (/^[\[{]/.test(w)) return m; const r = huArt_(w); return pre + (a === 'A' ? r[0].toUpperCase() + r.slice(1) : r) + sp + mid + w; });
/* Az automatikus levél szövege: véglegesnél „megnézheted és letöltheted”; jóváhagyásnál az ügyfél mentett mintája (ha általános), különben az alapszöveg */
/* külföldi ügyfél (az Ügyfelek listában magyartól eltérő ország) */
function clientEn_(p) { try { const cn = String(p && p.client || '').trim().toLowerCase(), c = cn ? readAll_('clients').find(x => String(x.name || '').trim().toLowerCase() === cn) : null; return !!(c && c.country && String(c.country).toUpperCase() !== 'HU'); } catch (e) { return false; } }
function vidAutoText_(p, vs, fin, to, link) {
  const one = vs.length === 1, v = vs[0], foto = one && v.k === 'foto', nev = clientFirst_(p, String(to || '').split(',')[0]);
  let t, subj = '';
  if (clientEn_(p)) {   /* külföldi ügyfél: angolul (Ervin, 2026-12-04) */
    const cn = String(p.contactName || '').trim(), em = String(to || '').split(',')[0].trim().toLowerCase(), lp = em.split('@')[0].split(/[._-]/)[0];
    const nm = cn && (!em || String(p.contactEmail || '').trim().toLowerCase() === em) ? cn.split(/\s+/)[0] : (lp ? lp.charAt(0).toUpperCase() + lp.slice(1) : 'Client');
    const what = one ? (foto ? 'The photos for the ' + p.name + ' project are' : 'The video “' + vShort_(v.name) + '” for the ' + p.name + ' project is') : 'The videos of the ' + p.name + ' project are';
    const list = one ? '' : '\n\n' + vs.map(x => '• ' + x.name).join('\n');
    const ask = fin ? (one && !foto ? 'You can view and download it using the button below.' : 'You can view and download them using the button below.') : (one && !foto ? 'Please take a look and let us know if you approve it, or if you would like any changes.' : 'Please take a look and let us know if you approve them, or if you would like any changes.');
    return { text: 'Dear ' + nm + ',\n\n' + what + ' ready' + (one ? '.' : ':') + list + '\n\n' + ask + '\n\n' + link, subject: (one ? (foto ? 'Your photos are ready – ' : 'Your video is ready: ' + vShort_(v.name) + ' – ') : 'Your videos are ready – ') + p.name };
  }
  if (!one) { t = 'Kedves {nev},\n\nElkészültek a(z) {projekt} projekt videói:\n\n' + vs.map(x => '• ' + x.name).join('\n') + '\n\n' + (fin ? 'Az alábbi gombra kattintva megnézheted és letöltheted őket.' : 'Nézd meg őket, kérlek, és jelezd, ha jóváhagyod, vagy ha valamelyiken módosítást szeretnél.') + '\n\n{link}'; subj = 'Elkészültek: ' + vs.length + ' db videó – ' + p.name; }
  else if (fin) { t = foto ? 'Kedves {nev},\n\nElkészültek a fotók a(z) {projekt} projekthez. Az alábbi gombra kattintva megnézheted és letöltheted őket.\n\n{link}' : 'Kedves {nev},\n\nElkészült a(z) „{video}” videó a(z) {projekt} projekthez. Az alábbi gombra kattintva megnézheted és letöltheted.\n\n{link}'; if (foto) subj = 'Elkészültek a fotók – ' + p.name; }
  else if (vidClientRounds_(v) > 0) { t = 'Kedves {nev},\n\nElkészült a(z) „{video}” javított változata a kért módosításokkal. Nézd meg, kérlek, és jelezd, ha így már jóváhagyod, vagy ha még valamit módosítanál.\n\n{link}'; subj = 'Javítás elkészült: ' + vShort_(v.name) + ' – ' + p.name; }
  else { let sv = ''; try { const cn = String(p.client || '').trim().toLowerCase(), c = cn ? readAll_('clients').find(x => String(x.name || '').trim().toLowerCase() === cn) : null; sv = String((c && c.vidMail) || ''); } catch (e) { sv = ''; }
    const okTpl = sv && sv.indexOf('{link}') >= 0 && sv.indexOf('{video}') >= 0 && !(foto ? /vide[oó]/i.test(sv) : /\bfotók\b/i.test(sv));   // csak általános (helyőrzős) minta jöhet automatikusan
    t = okTpl ? sv.replace(/\n+\s*Köszönöm!?\s*$/, '') : foto ? 'Kedves {nev},\n\nElkészültek a fotók a(z) {projekt} projekthez. Nézd meg őket, kérlek, és jelezd, ha jóváhagyod, vagy ha módosítást szeretnél.\n\n{link}' : 'Kedves {nev},\n\nElkészült a(z) „{video}” videó a(z) {projekt} projekthez. Nézd meg, kérlek, és jelezd, ha jóváhagyod, vagy ha módosítást szeretnél.\n\n{link}';
    if (foto) subj = 'Elkészültek a fotók – ' + p.name; }
  const text = fixArt_(t.replace(/\{nev\}/g, nev).replace(/\{video\}/g, one ? vShort_(v.name) : '').replace(/\{projekt\}/g, String(p.name || '')).replace(/\{link\}/g, link));
  return { text: text, subject: subj };
}
/** A vágó (vagy a vezető) „kész” jelzése jóváhagyás nélküli projektnél: a videó automatikusan az ügyfélhez megy.
 *  a: {projectId, id, ids?, link?, note?}. A felület előtte rákérdez („Ez a végleges változat?”). */
function videoAuto_(u, a) {
  a = a || {}; const pid = str_(a.projectId, 64), vid = str_(a.id, 40), mgr = u.role === 'admin' || u.role === 'editor';
  const ids = (Array.isArray(a.ids) && a.ids.length > 1 ? a.ids : [vid]).map(x => str_(x, 40)).filter((x, i, arr) => x && arr.indexOf(x) === i).slice(0, 30);
  const link = str_(a.link, 500).trim(), note = str_(a.note, 6000).trim();
  if (link && !/^https?:\/\/\S+$/i.test(link)) throw new Error('Illeszd be a videó linkjét (https://…).');
  if (!ids.length) throw new Error('A videó nem található.');
  const p0 = readAll_('projects').find(x => x.id === pid); if (!p0) throw new Error('A projekt nem található.');
  if (p0.status === 'atadva' || p0.status === 'lemondva') throw new Error('A projekt már le van zárva.');
  const fl = vidFlowOf_(p0); if (!fl.ni && !fl.nc) throw new Error('Ennél a projektnél nincs bekapcsolva a jóváhagyás nélküli átadás – frissítsd az oldalt.');
  /* a vezető a küldőablakban választhat a felvett címzettek közül (Ervin, 2026-12-15) – csak érvényes címek; üresen a beállított címzett megy */
  const toPick = mgr && a.to ? String(a.to).split(/\s*[,;]\s*/).map(x => x.trim()).filter(x => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x)).filter((x, i, arr) => arr.findIndex(y => y.toLowerCase() === x.toLowerCase()) === i).slice(0, 10).join(', ') : '';
  if (mgr && a.to !== undefined && String(a.to).trim() && !toPick) throw new Error('Válassz legalább egy érvényes címzettet.');
  if (toPick) fl.to = toPick;
  if (!fl.to) throw new Error('Nincs megadva, kinek menjen a kész videó – a termelési vezető az Utómunka táblán állíthatja be.');
  const all = parseVideos_(p0.videos), vs = ids.map(id => all.find(x => x.id === id)); if (vs.some(x => !x)) throw new Error('A videó nem található.');
  const PRE = ['vagasra', 'vagas', 'modositas'], asg = readAll_('crewAssign').filter(r => r.projectId === pid && r.crewId === u.crewId), et = parseEditTasks_(p0.editTasks);
  let fin = null;
  vs.forEach(v => {
    if (v.pq === 'wait' || v.pq === 'sent') throw new Error('„' + v.name + '”: ez a fizetős javítás árajánlatra vár – az árajánlat elfogadása előtt nem küldhető ki.');
    let f;
    if (PRE.indexOf(v.st) >= 0) { if (!fl.ni && !(mgr && fl.nc)) throw new Error('„' + v.name + '”: ennél a projektnél a videó előbb belső ellenőrzésre megy.'); f = fl.nc; }   // a vezető saját utómunkája belső ellenőrzés nélkül is mehet
    else if (v.st === 'ellen') { if (!mgr) throw new Error('FORBIDDEN: A belső ellenőrzésben lévő videót a vezető küldi tovább.'); if (!fl.nc) throw new Error('„' + v.name + '”: ennél a projektnél az ügyfél jóváhagyja a videót – a szokásos küldéssel menjen.'); f = true; }
    else throw new Error('„' + v.name + '” már az ügyfélnél van (vagy jóvá van hagyva).');
    if (fin !== null && fin !== f) throw new Error('A kijelölt videók más-más módon mennének ki – küldd őket külön.'); fin = f;
    if (!mgr) { const own = v.k === 'foto' ? asg.some(r => r.role === 'Fotós') && (et[u.crewId] || []).indexOf('foto_db') >= 0 : asg.some(r => r.role === 'Vágó') && (!v.editor || v.editor === u.crewId);
      if (!own) throw new Error('FORBIDDEN: Ezt a videót a hozzá rendelt utómunka-felelős küldheti ki.'); }
  });
  if (ids.length > 1 && vs.some(x => !x.link)) throw new Error('Minden videónak legyen linkje, mielőtt az ügyfélnek küldöd.');
  if (ids.length === 1 && !link && !vs[0].link) throw new Error('Illeszd be a videó linkjét (https://…).');
  /* a küldő: aki a beállítást mentette (az ő nevében, az ő aláírásával megy) – vezetőnél ő maga */
  const users = loadUsers_(), active = x => x && !x.disabled && (x.role === 'admin' || x.role === 'editor') && String(x.email || '').trim();
  /* az utómunka-felelős nevében megy a levél az ügyfélnek (Ervin, 2026-12-05); ha nincs kijelölve: a beállított küldő, végül az ügyvezető */
  const rvMail = String(fl.rv || '').split(',').map(k => REVIEWERS_[k.trim()]).filter(Boolean)[0] || '', byMail = m => m ? users.find(x => active(x) && String(x.email).trim().toLowerCase() === String(m).toLowerCase()) : null;
  const su = mgr ? u : (byMail(rvMail) || byMail(fl.s) || users.find(x => active(x) && x.role === 'admin'));
  if (!su) throw new Error('Nincs, akinek a nevében a levél kimenne – szólj a termelési vezetőnek.');
  const sender = mgr ? u : { id: su.id || 'auto', name: su.name || 'Lumos Motion', email: String(su.email || '').trim(), role: su.role, crewId: su.crewId || '' };
  /* a leadás adatai (mint az átnézésre küldésnél): link, kísérő megjegyzés, a leadás ideje (a vágói kifizetés hónapjához) */
  withLock_(() => { const sh = sheetFor_('projects'), row = findRow_(sh, pid); const p = readRow_('projects', sh, row), L = parseVideos_(p.videos);
    ids.forEach(id => { const v = L.find(x => x.id === id); if (!v) return;
      if (ids.length === 1 && link) vidSetLink_(v, link);
      if (PRE.indexOf(v.st) >= 0) { if (v.note && v.rvAt && !(v.cm || []).some(c => c.k === 'note' && c.at === v.rvAt)) v.cm = (v.cm || []).concat([{ by: v.rvBy || '', at: v.rvAt, t: v.note, k: 'note', ts: '' }]).slice(-100);
        v.note = note; v.rvTo = ''; v.rvBy = u.name; v.rvAt = now_(); if (!v.editor && !mgr && v.k !== 'foto') v.editor = u.crewId; }
      else if (note) v.cm = (v.cm || []).concat([{ by: u.name, at: now_(), t: note, ts: '' }]).slice(-100); });
    p.videos = JSON.stringify(L); p.updatedAt = now_(); p.updatedBy = u.name; putRow_('projects', sh, p, row); dataBump_(); dbFlush_(); });
  const fresh = parseVideos_((readAll_('projects').find(x => x.id === pid) || {}).videos), vs2 = ids.map(id => fresh.find(x => x.id === id)).filter(Boolean), lk = vs2[0].link;
  const m = vidAutoText_(p0, vs2, fin, fl.to, lk);
  let r; VC_FINAL_ = fin; VC_QUIET_ = !mgr;
  /* a vezető átírhatja a levelet (Ervin, 2026-12-08); a {link} helyére a megtekintő gomb kerül */
  /* prevLink: az ablak megnyitásakor a szövegbe került link; ha közben új link került a mezőbe, a régi (vagy a „https://…” jelölő) helyére az új kerül (2026-12-08) */
  const pl = str_(a.prevLink, 500).trim(), ed = mgr && !!str_(a.text, 6000).trim();
  const tx = ed ? str_(a.text, 6000).trim().split('{link}').join(lk).split(pl && pl !== lk ? pl : '\u0000').join(lk) : m.text, sj = mgr && str_(a.subject, 200).trim() ? str_(a.subject, 200).trim() : m.subject;
  VC_MD_ = ed;
  try { r = videoClient_(sender, Object.assign({ projectId: pid, id: ids[0], to: fl.to, link: lk, text: tx, subject: sj, note: '' }, ids.length > 1 ? { ids: ids } : {})); }
  finally { VC_FINAL_ = false; VC_QUIET_ = false; VC_MD_ = false; }
  /* belső értesítés, ha a vágó maga küldte ki (Ervin, 2026-12-06 – „nem kaptam értesítést, hogy a vágó javította”):
     a projekt felelőse és aki a javítást kérte / rögzítette (ha vezető) – a vágó és a levél nevében küldő nem duplán */
  if (!mgr) try { const me = String(u.email || '').toLowerCase(), act = users.filter(x => x && !x.disabled && String(x.email || '').trim()), to = [];
    const add = x => { const e = x && String(x.email || '').trim(); if (e && e.toLowerCase() !== me && to.indexOf(e) < 0) to.push(e); };
    if (p0.lead) add(act.find(x => x.crewId === p0.lead) || (readAll_('crew').find(c => c.id === p0.lead) || null));
    vs.forEach(v => { const fb = String(v.fbBy || ''); if (!fb) return; act.filter(x => (x.role === 'admin' || x.role === 'editor') && (fb === x.name || fb.indexOf(nick_(x.name, x.email) + ' rögzítette') >= 0)).forEach(add); });
    if (to.length) { const fix = vs.some(v => (v.cm || []).some(c => /^↩/.test(String(c.t || '')))), nm = vs2.map(x => x.name).join(', ');
      gmailSend_(to.join(','), (fix ? '✅ Javítva és kiküldve: ' : '📤 Kiküldve az ügyfélnek: ') + nm + ' – ' + p0.name,
        nick_(u.name, u.email) + (fix ? ' elkészítette a javítást, és ' : ' ') + 'kiküldte az ügyfélnek' + (fin ? ' (végleges)' : ' jóváhagyásra') + ': ' + nm + ' (' + p0.name + ').' + (note ? '\n\nMegjegyzés: ' + note : '') + '\n\n' + appUrl_() + '#p=' + pid + '&v=' + encodeURIComponent(ids[0]), { __nk: 'vidOk' }); } } catch (e) { Logger.log('Belső értesítés (kiküldés): ' + e); }
  logEvent_(u, fin ? 'Végleges videó automatikusan az ügyfélnek' : 'Videó belső ellenőrzés nélkül az ügyfélnek', p0.name, vs2.map(x => x.name).join(', ') + (mgr ? '' : ' (a levél ' + sender.name + ' nevében)'));
  const pz = readAll_('projects').find(x => x.id === pid);
  return { project: projectView_(fullProject_(pz), u), mail: !!(r && r.mail), test: !!(r && r.test), fin: !!fin, done: !!pz && pz.status === 'atadva' };
}
/* ===== Kiküldött ügyfél-levelek másolata (Ervin, 2026-12-14 – „ezt Dávid küldte ki, akkor most hogy látom?”) =====
   A kolléga a saját postafiókjából küld (domainszintű megbízás), így a levél a központi fiók „Elküldött” mappájában nincs meg.
   Ezért küldéskor a levél másolata a Drive-ra kerül (a szkript tulajdonosának „Projekttervező – kiküldött levelek” mappájába), kulcs: projekt|videó|időpont. */
let MAIL_CAP_ = null;
function mailCopyDir_() { const P = PropertiesService.getScriptProperties(), id = P.getProperty('MAILCOPY_DIR');
  if (id) try { const f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (e) { }
  const f = DriveApp.createFolder('Projekttervező – kiküldött levelek (másolat)'); P.setProperty('MAILCOPY_DIR', f.getId()); return f; }
const mailCopyName_ = k => 'cm_' + sha256hex_(k).slice(0, 40) + '.json';
function mailCopyPut_(keys, m) { try { const d = mailCopyDir_(), js = JSON.stringify(m); keys.forEach(k => d.createFile(mailCopyName_(k), js, 'application/json')); } catch (e) { Logger.log('Levélmásolat mentése: ' + e); } }
function mailCopyGet_(k) { try { const it = mailCopyDir_().getFilesByName(mailCopyName_(k)); if (it.hasNext()) return JSON.parse(it.next().getBlob().getDataAsString('UTF-8')); } catch (e) { Logger.log('Levélmásolat: ' + e); } return null; }
/** a küldéskor eltett másolatok közül a megadott időponthoz (±20 perc) legközelebbi, ugyanannak a címzettnek szóló levél */
function mailCopyNear_(t0, to, v) {
  try { const d = mailCopyDir_(), iso = ms => new Date(ms).toISOString(), it = d.searchFiles("modifiedDate > '" + iso(t0 - 25 * 60000) + "' and modifiedDate < '" + iso(t0 + 25 * 60000) + "'");
    const tl = String(to || '').toLowerCase(), nm = v ? String(vShort_(v.name) || '').toLowerCase() : ''; let best = null, bd = Infinity, n = 0;
    while (it.hasNext() && n++ < 60) { const f = it.next(); let m; try { m = JSON.parse(f.getBlob().getDataAsString('UTF-8')); } catch (e) { continue; }
      if (tl && String(m.to || '').toLowerCase().indexOf(tl) < 0) continue;
      const ms = Utilities.parseDate(String(m.date || ''), SHEET_TZ, 'yyyy-MM-dd HH:mm').getTime(); let dd = Math.abs(ms - t0); if (!(dd <= 20 * 60000)) continue;
      if (nm && String(m.subject || '').toLowerCase().indexOf(nm) < 0) dd += 30 * 60000;   // a videó neve a tárgyban: előnyben
      if (dd < bd) { bd = dd; best = m; } }
    return best; } catch (e) { Logger.log('Levélmásolat (keresés): ' + e); return null; } }
/** régebbi levél a küldő kolléga saját postafiókjából (Gmail API, domainszintű megbízás gmail.readonly jogosultsággal – ha az adminban engedélyezve van) */
const DWD_READ_SCOPE = 'https://www.googleapis.com/auth/gmail.readonly';
function dwdMailFind_(email, q, t0, to) {
  const tok = dwdToken_(email, DWD_READ_SCOPE), H = { Authorization: 'Bearer ' + tok }, G = 'https://gmail.googleapis.com/gmail/v1/users/me/messages';
  const r = UrlFetchApp.fetch(G + '?maxResults=30&q=' + encodeURIComponent(q), { headers: H, muteHttpExceptions: true }); if (r.getResponseCode() >= 300) throw new Error('Gmail ' + r.getResponseCode());
  let best = null, bd = Infinity; (JSON.parse(r.getContentText() || '{}').messages || []).forEach(x => {
    const g = UrlFetchApp.fetch(G + '/' + x.id + '?format=full', { headers: H, muteHttpExceptions: true }); if (g.getResponseCode() >= 300) return; const m = JSON.parse(g.getContentText() || '{}');
    if (to) { const H2 = n => ((m.payload && m.payload.headers) || []).filter(h => /^(to|cc|bcc)$/i.test(h.name)).map(h => h.value).join(' ').toLowerCase(); if (H2().indexOf(String(to).toLowerCase()) < 0) return; }   // csak a valóban az ügyfélnek küldött levél (egy továbbított levél a szálban nem – Ervin, 2026-12-18)
    const d = Math.abs(+m.internalDate - t0); if (d < bd && d <= 20 * 60000) { bd = d; best = m; } });
  if (!best) return null;
  const hd = n => ((best.payload && best.payload.headers) || []).filter(h => String(h.name).toLowerCase() === n).map(h => h.value)[0] || '';
  const dec = b => Utilities.newBlob(Utilities.base64DecodeWebSafe(String(b).replace(/=+$/, '') + '==='.slice((String(b).replace(/=+$/, '').length + 3) % 4))).getDataAsString('UTF-8');
  let html = '', txt = ''; (function walk(pt) { if (!pt) return; const mt = String(pt.mimeType || ''); if (pt.body && pt.body.data) { if (mt === 'text/html' && !html) html = dec(pt.body.data); else if (mt === 'text/plain' && !txt) txt = dec(pt.body.data); } (pt.parts || []).forEach(walk); })(best.payload);
  return { subject: hd('subject'), from: hd('from'), to: hd('to'), date: Utilities.formatDate(new Date(+best.internalDate), SHEET_TZ, 'yyyy-MM-dd HH:mm'), html: html || ('<pre style="white-space:pre-wrap;font-family:Arial,sans-serif">' + txt.replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</pre>') };
}
/** A kiküldött ügyfél-levél előkeresése a hozzászólás-bejegyzéshez (Ervin, 2026-11-28): a levelek a szkript tulajdonosának postafiókjából mennek ki (álnévvel is),
 *  így az „Elküldött” mappában a címzett + időpont alapján megtalálható – a régebbi küldéseknél is. Csak projektvezető / ügyvezető. */
function clientMailGet_(u, a) {
  if (u.role !== 'admin' && u.role !== 'editor') throw new Error('FORBIDDEN: Ezt csak a projektvezető láthatja.');
  const pid = str_(a.projectId, 64), vid = str_(a.id, 40), at = String(a.at || '').slice(0, 19);
  const ck = 'cmail2_' + sha256hex_(pid + '|' + vid + '|' + at).slice(0, 32), C = CacheService.getScriptCache();
  try { const h = C.get(ck); if (h) return JSON.parse(h); } catch (e) { }
  mailCopyDir_();   /* a Drive-on tárolt másolatokhoz az Apps Script kell: a gyors úton (Vercel) ez itt átadja neki a kérést – különben a lenti try/catch-ek csendben elnyelték, és nem találta meg a meglévő másolatot (Ervin, 2026-12-18) */
  const p = readAll_('projects').find(x => String(x.id) === pid); if (!p) throw new Error('A projekt nem található.');
  const v = parseVideos_(p.videos).find(x => x.id === vid); if (!v) throw new Error('A videó nem található.');
  const nrm = x => String(x || '').replace('T', ' ').slice(0, 16), SEND_RE = /^(Ügyfélnek elküldve|TESZT: az ügyfélnek|⏰ Jóváhagyási emlékeztető elküldve|TESZT: a jóváhagyási emlékeztető)/;
  /* a bejegyzés a videó (vagy egy korábbi változatának) hozzászólásai között; ha nincs meg pontosan, a megadott időpont és címzett alapján keresünk */
  const all = [].concat(v.cm || [], ...((v.vers || []).map(r => (r && r.cm) || []))).filter(x => SEND_RE.test(String(x.t || '')));
  const c = all.find(x => nrm(x.at) === nrm(at)) || all.sort((x, y) => Math.abs(new Date(nrm(x.at).replace(' ', 'T')) - new Date(nrm(at).replace(' ', 'T'))) - Math.abs(new Date(nrm(y.at).replace(' ', 'T')) - new Date(nrm(at).replace(' ', 'T'))))[0] || { at: at, t: 'Ügyfélnek elküldve (' + str_(a.to, 300) + ')' };
  const m = /\(([^)]*@[^)]*)\)/.exec(String(c.t || '')), to = m ? m[1].split(/\s*,\s*/)[0] : String(a.to || '').split(/\s*,\s*/)[0];
  if (!/^\S+@\S+$/.test(to) && !/^TESZT/.test(String(c.t))) throw new Error('A küldés címzettje nem állapítható meg.');
  const t0 = Utilities.parseDate(nrm(at), SHEET_TZ, 'yyyy-MM-dd HH:mm').getTime(), day = ms => Utilities.formatDate(new Date(ms), SHEET_TZ, 'yyyy/MM/dd');
  const q = 'in:sent ' + (to && !/^TESZT/.test(String(c.t)) ? 'to:' + to + ' ' : '') + 'after:' + day(t0 - 864e5) + ' before:' + day(t0 + 2 * 864e5);
  let out = mailCopyGet_(pid + '|' + vid + '|' + nrm(c.at || at));   // küldéskor eltett másolat (2026-12-14 óta)
  if (!out) out = mailCopyNear_(t0, to, v);
  const remind = REMIND_RE_.test(String(c.t || ''));
  if (!out && remind) { out = clientRemindRebuild_(p, v, c); if (!out) throw new Error('Az emlékeztető levél nem állítható elő újra (nincs előtte ügyfélnek küldött levél).'); return out; }   /* a 2026-12-18 előtt kiküldött emlékeztetőnek nincs másolata: a küldés adataiból ugyanúgy felépítjük */   /* tartalék: a másolatok között időpont + címzett alapján (ha a kulcs nem egyezik, pl. a kártya azonosítója közben változott) – Ervin, 2026-12-17 */
  if (!out) { let best = null, bd = Infinity;
    const toL = /^TESZT/.test(String(c.t)) ? '' : String(to || '').toLowerCase();
    GmailApp.search(q, 0, 30).forEach(th => th.getMessages().forEach(msg => { if (toL && (String(msg.getTo() || '') + ' ' + String(msg.getCc() || '') + ' ' + String(msg.getBcc() || '')).toLowerCase().indexOf(toL) < 0) return; const d = Math.abs(msg.getDate().getTime() - t0); if (d < bd && d <= 20 * 60000) { bd = d; best = msg; } }));
    if (best) out = { subject: best.getSubject(), from: best.getFrom(), to: best.getTo(), date: Utilities.formatDate(best.getDate(), SHEET_TZ, 'yyyy-MM-dd HH:mm'), html: best.getBody() }; }
  const ckey = pid + '|' + vid + '|' + nrm(c.at || at);
  let fresh = !!out && !mailCopyGet_(ckey);
  if (!out) {   /* a kolléga a saját postafiókjából küldte: először a küldőnél, aztán a többi kollégánál keressük (Ervin, 2026-12-18 – „ezt Dávid küldte, nézd a többiek levelét is”) */
    const by = String(c.by || ''), me = String(Session.getEffectiveUser().getEmail() || '').toLowerCase(), byL = by.toLowerCase(), first = n => (huFirst_(n) || '').toLowerCase();
    const us = loadUsers_().filter(x => x && String(x.email || '').trim());
    const su = us.find(x => x.name === by) || us.find(x => nick_(x.name, x.email) === by) || us.find(x => byL && (String(x.name || '').toLowerCase() === byL || first(x.name) === byL));
    const se = su ? String(su.email).trim() : '';
    const cand = [se].concat(us.map(x => String(x.email).trim())).map(x => x.toLowerCase()).filter((x, k, arr) => x && x !== me && arr.indexOf(x) === k && dwdDomainOk_(x)).slice(0, 10);
    let authErr = null;
    if (dwdOn_()) for (const em of cand) { try { out = dwdMailFind_(em, q, t0, /^TESZT/.test(String(c.t)) ? '' : to); } catch (e) { if (/unauthorized_client|not authorized|engedélyezve/i.test(String(e))) { authErr = e; break; } Logger.log('Levél keresése (' + em + '): ' + e); } if (out) break; }
    if (!out && authErr) throw new Error('A levelet ' + (by || 'egy kolléga') + ' a saját postafiókjából küldte. A régebbi levél csak akkor nyitható meg innen, ha a Google Workspace adminban (Biztonság → API-hozzáférés → Domainszintű delegálás) a szolgáltatásfiókhoz hozzáadod ezt a jogosultságot is: ' + DWD_READ_SCOPE + '. Az újonnan kiküldött levelek másolatát az app már magánál tárolja.');
    if (!out) throw new Error('A levél nem található sem a közös, sem ' + (cand.length ? 'a kollégák (' + cand.length + ' postafiók)' : 'a küldő') + ' elküldött levelei között (lehet, hogy törölték).');
    fresh = true; }
  if (fresh) mailCopyPut_([ckey], out);   // megtalált levél: elmentjük, legközelebb azonnal jön (és akkor is megmarad, ha a postafiókból törlik)
  try { const js = JSON.stringify(out); if (js.length < 95000) C.put(ck, js, 21600); } catch (e) { }
  return out;
}
/* Az ügyfél jóváhagyó oldala (jovahagyas.html): aláírt, 60 napig érvényes kulcs – bejelentkezés nélkül csak ezt az egy videót látja és döntheti el. */
/** Ügyfél-levelek élesen mennek (Ervin, 2026-11-09). Tesztüzem visszakapcsolása: Script Property LUMOS_CLIENT_MAIL_LIVE = '0' */
function clientMailLive_() { return PropertiesService.getScriptProperties().getProperty('LUMOS_CLIENT_MAIL_LIVE') !== '0'; }
function clientSecret_() { const P = PropertiesService.getScriptProperties(); let k = P.getProperty('LUMOS_CLIENT_SECRET'); if (!k) { k = Utilities.getUuid() + Utilities.getUuid(); P.setProperty('LUMOS_CLIENT_SECRET', k); } return k; }
function clientToken_(o) { o.x = Date.now() + (o.pv ? 3 : 60) * 864e5;   // a belső előnézet linkje 3 napig él (nem gyűlik a tárolóban)
  const b = Utilities.base64EncodeWebSafe(JSON.stringify(o)).replace(/=+$/, ''), sg = Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(b, clientSecret_())).replace(/=+$/, ''); return b + '.' + sg; }
/** Rövid kód a hosszú, aláírt kulcshoz (Script Properties: CS_<kód>); a 60 napnál régebbieket kitakarítja. */
function clientShort_(tok) {
  const pr = PropertiesService.getScriptProperties(), abc = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  let code = ''; for (let k = 0; k < 20; k++) { code = ''; const r = Utilities.getUuid().replace(/-/g, ''); for (let i = 0; i < 10; i++) code += abc[parseInt(r.substr(i * 3, 3), 16) % abc.length]; if (!pr.getProperty('CS_' + code)) break; }
  pr.setProperty('CS_' + code, tok);
  /* takarítás óránként legfeljebb egyszer (korábban minden új linknél végigment az összesen – a tároló növekedésével egyre lassult): a lejárt kódok törlése a kulcs aláírás-ellenőrzése nélkül, csak a lejárati időből */
  try { const cc = CacheService.getScriptCache(); if (!cc.get('cs_clean')) { cc.put('cs_clean', '1', 3600); const all = pr.getProperties(), now = Date.now(); Object.keys(all).forEach(k => { if (k.indexOf('CS_') !== 0) return; try { const b = String(all[k]).split('.')[0], o = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(b + '==='.slice((b.length + 3) % 4))).getDataAsString()); if (!o || (o.x && now > o.x)) pr.deleteProperty(k); } catch (e) { pr.deleteProperty(k); } }); } } catch (e) { }
  return code;
}
function clientTokenRead_(t) { if (/^[A-Za-z0-9]{6,16}$/.test(String(t || ''))) { t = PropertiesService.getScriptProperties().getProperty('CS_' + t); if (!t) throw new Error('Érvénytelen link.'); }   // rövid link kódja
  const m = /^([\w-]+)\.([\w-]+)$/.exec(String(t || '')); if (!m) throw new Error('Érvénytelen link.');
  const sg = Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(m[1], clientSecret_())).replace(/=+$/, ''); if (sg !== m[2]) throw new Error('Érvénytelen link.');
  const o = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(m[1] + '==='.slice((m[1].length + 3) % 4))).getDataAsString()); if (!o || !o.p || !o.v) throw new Error('Érvénytelen link.'); if (o.x && Date.now() > o.x) throw new Error('A link lejárt – kérj újat.'); return o; }
/* a jóváhagyó oldal egy lekérésén belül a projekteket csak egyszer olvassuk az adatbázisból (korábban 3×) */
let CI_ON_ = false, CI_PROJ_ = null;
function ciProjects_() { return CI_ON_ ? (CI_PROJ_ || (CI_PROJ_ = readAll_('projects'))) : readAll_('projects'); }
function clientVideo_(o) { const p = ciProjects_().find(x => x.id === o.p); if (!p) throw new Error('A videó nem található.'); const v = parseVideos_(p.videos).find(x => x.id === o.v); if (!v) throw new Error('A videó nem található.'); return { p: p, v: v }; }
/* Vízjel a jóváhagyó lejátszón: pipával kérhető; a Sales Appból jött projekteknél alapból be van kapcsolva; kifizetés (teljes) után lekerül */
let WM_PAID_ = [];
/** Kifizetés után lekerült a vízjel: az ügyfél (akinek a jóváhagyó linket küldtük) egyszer e-mailt kap a végleges videók linkjével. */
function wmPaidMailFlush_() {
  const ids = WM_PAID_.filter((x, i, a) => a.indexOf(x) === i); WM_PAID_ = [];
  ids.forEach(pid => { try { wmPaidMail_(pid); } catch (e) { Logger.log('Vízjel-levél: ' + e); } });
}
function wmPaidMail_(pid) {
  const P = PropertiesService.getScriptProperties(), key = 'WMPAID_' + pid; if (P.getProperty(key)) return 'már elküldve';
  const p = readAll_('projects').find(x => x.id === pid); if (!p) return 'nincs projekt';
  const vids = parseVideos_(p.videos).filter(v => v.link && (v.st === 'leadva' || v.st === 'jovahagyva')); if (!vids.length) return 'nincs leadott videó linkkel';
  let to = '', by = '';
  vids.forEach(v => (v.cm || []).forEach(c => { const m = /^Ügyfélnek elküldve \(([^)]+)\)/.exec(String(c.t || '')); if (m && String(c.at) >= String((to && to.at) || '')) { to = { list: m[1], at: c.at }; by = c.by; } }));
  const tos = (to ? to.list : String(p.contactEmail || '')).split(/\s*,\s*/).filter(x => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x)); if (!tos.length) return 'nincs címzett';
  const users = loadUsers_(), sender = users.find(x => x.name === by && x.email) || users.find(x => x.role === 'admin' && x.email && !x.disabled) || { name: 'Lumos Motion', email: '' };
  const ids = vids.map(v => v.id), url = CLIENT_URL + '/' + clientShort_(clientToken_(Object.assign({ p: pid, v: ids[0], s: String(sender.email || ''), c: tos.join(', ') }, ids.length > 1 ? { vs: ids } : {})));
  const fn = clientFirst_(p, tos[0]), multi = ids.length > 1, live = clientMailLive_();
  const btn = '<a href="' + escapeHtml_(url) + '" style="display:inline-block;background:#f6efe1;border:1px solid #e3d3b0;border-radius:10px;padding:6px 22px 6px 10px;text-decoration:none;color:#1d2a38;font-family:Montserrat,Arial,sans-serif;line-height:1.2"><img src="' + FRONTEND_URL + '/mail/stamp.png" width="48" height="48" alt="Lumos Motion" style="vertical-align:middle;border:0;display:inline-block"><span style="display:inline-block;vertical-align:middle;border-left:1px solid #e3d3b0;padding-left:14px;margin-left:12px"><table role="presentation" cellpadding="0" cellspacing="0" border="0" style="display:inline-table;border-collapse:collapse;vertical-align:middle"><tr><td style="vertical-align:middle;font-size:15px;font-weight:600;color:#1d2a38;line-height:26px;white-space:nowrap">' + (multi ? 'Végleges videók' : 'Végleges videó') + '</td><td style="vertical-align:middle;padding-left:12px;line-height:0;font-size:0"><span style="display:inline-block;padding:7px 7px 7px 10px;border-radius:50%;background:#1d2a38;line-height:0;font-size:0"><span style="display:block;width:0;height:0;border-style:solid;border-width:6px 0 6px 10px;border-color:transparent transparent transparent #ffffff"></span></span></td></tr></table></span></a>';
  const lines = ['Kedves ' + fn + '!', '', 'Köszönjük a kiegyenlítést! ' + (multi ? 'A videókról' : 'A videóról') + ' levettük a vízjelet – a végleges ' + (multi ? 'változatokat' : 'változatot') + ' itt nézheted meg és töltheted le:'];
  const sig = signatureFor_(sender), html = '<div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.55">' + lines.map(escapeHtml_).join('<br>') + '<br><br>' + btn + '</div>' + (sig ? '<br>' + sig.html : '<p>Üdvözlettel,<br>' + escapeHtml_(sender.name) + '<br>Lumos Motion</p>');
  const subj = (live ? '' : '[TESZT – valójában neki: ' + tos.join(', ') + '] ') + 'Elkészült a végleges ' + (multi ? 'videók' : 'videó') + ' – ' + sval_(p.name);
  const sendTo = live ? tos.join(', ') : String(sender.email || ''); if (!sendTo) return 'nincs küldő cím';
  const opts = sender.email ? Object.assign(mailOptsFor_(sender, html), { name: sender.name || 'Lumos Motion', __keepFrom: 1 }) : { htmlBody: html, name: 'Lumos Motion' };   // ügyfélnek: a küldő saját címéről
  const sent = gmailSend_(sendTo, subj, lines.join('\n') + '\n\n' + url + '\n\n' + (sig ? sig.text : 'Üdvözlettel,\n' + sender.name + '\nLumos Motion'), opts);
  if (!sent) return 'a levél nem ment ki (e-mailek szünetelnek?)';
  {
    P.setProperty(key, now_());
    try { withLock_(() => { const sh = sheetFor_('projects'), row = findRow_(sh, pid); if (!row) return; const q = readRow_('projects', sh, row), vv = parseVideos_(q.videos); vv.filter(v => ids.indexOf(v.id) >= 0).forEach(v => { v.cm = (v.cm || []).concat([{ by: 'Lumos Motion', at: now_(), t: (live ? '💧 Vízjel levéve – értesítő elküldve (' : 'TESZT: vízjel-értesítő csak neked ment ki (') + tos.join(', ') + ')', ts: '' }]).slice(-100); }); q.videos = JSON.stringify(vv); putRow_('projects', sh, q, row); dataBump_(); dbFlush_(); }); } catch (e) { }
  }
  return 'ok';
}
/* ===== Jóváhagyási emlékeztető és automatikus elfogadás (Ervin, 2026-12-11 / 12-12) =====
   A szerződés szerint az ügyfél a leadástól számított 5 munkanapon belül kérhet javítást; utána a munka elfogadottnak számít.
   • A leadás utáni 3. munkanapon (munkaidőben, 9–17 óra) egyszer emlékeztető megy ki ugyanazoknak a címzetteknek, ugyanazzal a jóváhagyó
     oldallal, az eredeti küldő nevében és aláírásával – benne a pontos dátum, ameddig visszajelezhet.
   • Ha az 5. munkanap végéig sem jóváhagyás, sem javításkérés nem érkezik, a rendszer jóváhagyottnak jelöli (a videó előzményeiben látszik),
     és a küldőt értesíti.
   Munkanap: hétfő–péntek, a magyar munkaszüneti napok (és a rendeletben pihenőnappá tett napok) nélkül; a ledolgozós szombatok nem számítanak
   munkanapnak (az ügyfél javára). Újraküldésnél (új „Ügyfélnek elküldve”) a számolás újraindul.
   Ez a 2026-12-12-től kiküldött tételekre vonatkozik; a korábban kiküldötteknek (3 héten belül) a régi, határidő nélküli emlékeztető megy 5 nap után. */
const CL_REM_DAYS_ = 5, CL_REM_MAXDAYS_ = 21, CL_DL_FROM_ = '2026-12-12', CL_REM_WD_ = 3, CL_ACC_WD_ = 5;
const HU_REST_DAYS_ = { '2026-01-02': 1, '2026-08-21': 1 };   // rendeletben pihenőnappá tett (áthelyezett) napok – évente bővítendő
function easter_(y) { const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), mo = Math.floor((h + l - 7 * m + 114) / 31), da = ((h + l - 7 * m + 114) % 31) + 1; return new Date(Date.UTC(y, mo - 1, da)); }
function huHoliday_(k) {   // k: 'yyyy-MM-dd'
  const y = Number(k.slice(0, 4)), md = k.slice(5);
  if (['01-01', '03-15', '05-01', '08-20', '10-23', '11-01', '12-25', '12-26'].indexOf(md) >= 0 || (md === '12-24' && y >= 2026) || HU_REST_DAYS_[k]) return true;
  const E = easter_(y), f = n => new Date(E.getTime() + n * 864e5).toISOString().slice(0, 10);
  return k === f(-2) || k === f(1) || k === f(50);   // nagypéntek, húsvéthétfő, pünkösdhétfő
}
function isWorkday_(k) { const dw = new Date(k + 'T00:00:00Z').getUTCDay(); return dw >= 1 && dw <= 5 && !huHoliday_(k); }
/** A k napot követő n. munkanap ('yyyy-MM-dd'). */
function addWorkdays_(k, n) { let d = new Date(k.slice(0, 10) + 'T00:00:00Z'), c = 0; while (c < n) { d = new Date(d.getTime() + 864e5); if (isWorkday_(d.toISOString().slice(0, 10))) c++; } return d.toISOString().slice(0, 10); }
/** névelő: „a” vagy „az” a kiejtés szerint (magánhangzó; 1 = egy, 5 = öt, 1000 = ezer…; betűszónál a betű neve: F, L, M, N, R, S, X, Y → „az”). */
function huArt_(w) {
  const t = String(w || '').replace(/^[\s"'„“”‚‘’«»(\[]+/, ''); if (!t) return 'a';
  const num = /^\d[\d\s. ]*/.exec(t);
  if (num) { const ds = num[0].replace(/[\s. ]/g, ''), n = ds.length, c = ds[0];
    if (c === '5') return 'az'; if (c !== '1') return 'a';
    return (n === 1 || n === 4 || n === 7 || n === 10) ? 'az' : 'a'; }   // egy, ezer, egymillió, egymilliárd → az; tíz, száz, tízezer, százezer → a
  const w0 = (/^[A-Za-zÀ-ž]+/.exec(t) || [''])[0];
  if (w0.length >= 2 && w0 === w0.toUpperCase() && !/[AÁEÉIÍOÓÖŐUÚÜŰ]/.test(w0.slice(1))) return /^[AÁEÉIÍOÓÖŐUÚÜŰFLMNRSXY]/.test(w0) ? 'az' : 'a';   // betűszó (pl. LED, MTV, HVG)
  return /^[aáeéiíoóöőuúüű]/i.test(t) ? 'az' : 'a';
}
/* dátum + rag: 1-jén, 2-án, 3-án, 4-én … (a sorszámnév kiejtése szerint) */
const HU_DAY_SFX_ = ['', 'jén', 'án', 'án', 'én', 'én', 'án', 'én', 'án', 'én', 'én', 'én', 'én', 'án', 'én', 'én', 'án', 'én', 'án', 'én', 'án', 'én', 'én', 'án', 'én', 'én', 'án', 'én', 'án', 'én', 'án', 'én'];
function huArtW_(w) { return huArt_(w) + ' ' + w; }
function huDateLong_(k) { const d = new Date(k.slice(0, 10) + 'T00:00:00Z'); return d.getUTCFullYear() + '. ' + HU_MONTHS_[d.getUTCMonth()] + ' ' + d.getUTCDate() + '.'; }
function huDayName_(k) { return ['vasárnap', 'hétfő', 'kedd', 'szerda', 'csütörtök', 'péntek', 'szombat'][new Date(k.slice(0, 10) + 'T00:00:00Z').getUTCDay()]; }
function enDate_(k) { const d = new Date(k.slice(0, 10) + 'T00:00:00Z'); return ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][d.getUTCDay()] + ', ' + d.getUTCDate() + ' ' + ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][d.getUTCMonth()] + ' ' + d.getUTCFullYear(); }
/* stage 1: finomabb emlékeztető (határidővel); stage 2 (alapértelmezés): a határidő előtti, a következményeket is leíró levél (Ervin, 2026-12-19) */
function clientRemindTexts_(en, fn, multi, foto, pname, vname, sentK, dlK, stage, dl) {
  stage = stage === 1 ? 1 : 2; dl = Number(dl) || CL_ACC_WD_;
  const sD = new Date(sentK.slice(0, 10) + 'T00:00:00Z'), sentHu = HU_MONTHS_[sD.getUTCMonth()].replace(/^./, c => c.toUpperCase()) + ' ' + sD.getUTCDate() + '-' + HU_DAY_SFX_[sD.getUTCDate()];   // pl. „December 7-én”
  const pl = foto || multi;
  if (en) {
    const what = foto ? 'the photos' : multi ? 'the videos' : 'the video “' + vname + '”', it = pl ? 'them' : 'it', noun = foto ? 'the photos' : multi ? 'the videos' : 'the video', subjW = foto ? 'photos' : multi ? 'videos' : vname;
    if (stage === 1) return { subj: 'Awaiting your feedback – ' + subjW + ' – ' + pname,
      lines: ['Dear ' + (fn || 'Client') + ',', '', 'We would like to remind you that ' + what + ' for the ' + pname + ' project ' + (pl ? 'are' : 'is') + ' ready and awaiting your feedback. If you would like any changes, please let us know by ' + enDate_(dlK) + '. If everything is fine, you can approve ' + it + ' with a single click.'] };
    const sentEn = sD.getUTCDate() + ' ' + ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][sD.getUTCMonth()];
    return { subj: 'Final reminder: awaiting your feedback – ' + subjW + ' – ' + pname,
      lines: ['Dear ' + (fn || 'Client') + ',', '', 'On ' + sentEn + ' we completed ' + what + ' for the ' + pname + ' project. Please take a look and let us know on the page below whether you approve ' + it + ' or would like any changes.', '',
        'Changes can be requested within ' + dl + ' working day' + (dl > 1 ? 's' : '') + ' of delivery. If we receive no feedback by ' + enDate_(dlK) + ', the system will automatically consider ' + noun + ' accepted and close the project. After that, changes can only be made for an additional fee. The ' + (foto ? 'raw files' : 'raw footage') + ' will be permanently deleted 15 days after the project is closed.'] };
  }
  const obj = foto ? 'a fotókat' : multi ? 'a videókat' : huArtW_('„' + vname + '”') + ' videót', noun = foto ? 'a fotókat' : multi ? 'a videókat' : 'a videót', proj = huArtW_(pname) + ' projekthez', subjW = foto ? 'fotók' : multi ? 'videók' : vname, dlHu = huDateLong_(dlK).replace(/\.$/, '') + '-ig (' + huDayName_(dlK) + ')';
  if (stage === 1) { const subj1 = foto ? 'a fotók elkészültek és várják' : multi ? 'a videók elkészültek és várják' : huArtW_('„' + vname + '”') + ' videó elkészült és várja';
    return { subj: 'Visszajelzésedet várjuk – ' + subjW + ' – ' + pname,
      lines: ['Kedves ' + (fn || 'Ügyfelünk') + '!', '', 'Szeretnénk emlékeztetni, hogy ' + subj1 + ' a visszajelzésedet. Ha bármit módosítanál ' + (pl ? 'rajtuk' : 'rajta') + ', ' + dlHu + ' jelezd nekünk. Ha minden rendben van, egy kattintással jóvá is hagyhatod.'] }; }
  return { subj: 'Utolsó emlékeztető: visszajelzésedet várjuk – ' + subjW + ' – ' + pname,
    lines: ['Kedves ' + (fn || 'Ügyfelünk') + '!', '', sentHu + ' elkészítettük neked ' + obj + ' ' + proj + '. Kérlek, nézd meg, és az alábbi oldalon jelezd, hogy jóváhagyod-e, vagy szeretnél-e még módosítást.', '',
      'A leadástól számított ' + dl + ' munkanapon belül van lehetőség javítást kérni. Ha ' + dlHu + ' nem érkezik visszajelzés, a rendszer ' + noun + ' automatikusan elfogadottnak tekinti és a projektet lezárja. Ezt követően módosítást csak felár ellenében tudunk vállalni. A lezárást követő 15 nap elteltével a nyersanyagot véglegesen töröljük.'] };
}
/* Jóváhagyási emlékeztetők projektenkénti beállítása (vidFlow.rm, a videótábla ⚙️ menüjében – Ervin, 2026-12-19):
   off = nincs emlékeztető és automatikus elfogadás; dl = határidő (munkanap a leadástól); r1 / r2 = az 1. / 2. emlékeztető munkanapja (0 = nem megy). */
function clRemCfg_(o) { o = o && typeof o === 'object' ? o : {}; const int = (x, lo, hi) => { const n = Math.round(Number(x)); return isFinite(n) && x !== '' && x !== null && x !== undefined && n >= lo && n <= hi ? n : null; };
  const dl = int(o.dl, 1, 20) || CL_ACC_WD_; let r1 = int(o.r1, 0, dl), r2 = int(o.r2, 0, dl);
  if (r1 === null) r1 = Math.min(CL_REM_WD_, dl - 1); if (r2 === null) r2 = dl - 1; if (r1 && r2 && r1 >= r2) r1 = 0;
  return { off: o.off === true, dl: dl, r1: Math.max(0, r1), r2: Math.max(0, r2), set: Object.keys(o).length > 0 }; }
function clRemRaw_(c) { return { off: !!c.off, dl: c.dl, r1: c.r1, r2: c.r2 }; }
function clRemSet_(u, a) {
  a = a || {}; if (u.role !== 'admin' && u.role !== 'editor') throw new Error('FORBIDDEN: Ezt a termelési vezető vagy az ügyvezető állítja.');
  const pid = str_(a.projectId, 64), n = x => Math.round(Number(x)), dl = n(a.dl), r1 = n(a.r1), r2 = n(a.r2);
  if (!(dl >= 1 && dl <= 20)) throw new Error('A határidő 1 és 20 munkanap között lehet.');
  if (!(r1 >= 0 && r1 <= dl) || !(r2 >= 0 && r2 <= dl)) throw new Error('Az emlékeztető napja 0 (nem megy) és a határidő (' + dl + '. munkanap) között lehet.');
  if (r1 && r2 && r1 >= r2) throw new Error('Az 1. emlékeztető a 2. előtt menjen ki.');
  let p;
  withLock_(() => { const sh = sheetFor_('projects'), row = findRow_(sh, pid); if (!row) throw new Error('A projekt nem található.');
    p = readRow_('projects', sh, row); let o = {}; try { o = typeof p.vidFlow === 'object' && p.vidFlow ? p.vidFlow : JSON.parse(String(p.vidFlow || '') || '{}') || {}; } catch (e) { o = {}; }
    o.rm = { off: a.off === true, dl: dl, r1: r1, r2: r2 }; p.vidFlow = JSON.stringify(o);
    p.updatedAt = now_(); p.updatedBy = u.name; putRow_('projects', sh, p, row); dataBump_(); dbFlush_(); });
  logEvent_(u, 'Jóváhagyási emlékeztetők', p.name, a.off === true ? 'kikapcsolva' : 'határidő: ' + dl + ' munkanap, emlékeztetők: ' + (r1 ? r1 + '.' : '–') + ' / ' + (r2 ? r2 + '.' : '–') + ' munkanap');
  return { project: projectView_(fullProject_(p), u) };
}
/* melyik emlékeztető következik: auto = az időzítés szerint (0 = még semmi); kézi küldésnél mindig van (az első után a második) */
function clRemStage_(C, sentK, todayK, done, manual) {
  const at = n => addWorkdays_(sentK, n);
  if (manual) return C.r2 && (done >= 1 || !C.r1 || todayK >= at(C.r2)) ? 2 : C.r1 ? 1 : 2;
  if (C.r2 && done < 2 && todayK >= at(C.r2)) return 2;
  if (C.r1 && done < 1 && todayK >= at(C.r1)) return 1;
  return 0;
}
/* az ügyfélnek utoljára elküldött levél (ehhez képest számolunk) */
function clLastSend_(v) { let last = null; (v.cm || []).forEach(c => { const m = /^Ügyfélnek elküldve \(([^)]+)\)/.exec(String(c.t || '')); if (m && (!last || String(c.at) >= String(last.at))) last = { at: String(c.at), to: m[1], by: c.by }; }); return last; }
const clRemDone_ = (v, last) => v.remAt && String(v.remAt) >= last.at ? (Number(v.remK) || 1) : 0;
/* régi (határidő nélküli) emlékeztető a 2026-12-12 előtt kiküldött tételekre */
function clientRemindTextsOld_(en, fn, multi, foto, pname, vname) {
  const what = en ? (foto ? 'the photos' : multi ? 'the videos' : 'the video “' + vname + '”') : (foto ? 'a fotókat' : multi ? 'a videókat' : huArtW_('„' + vname + '”') + ' videót');
  return en ? { subj: 'Reminder: ' + (foto ? 'photos' : multi ? 'videos' : vname) + ' awaiting your approval – ' + pname,
      lines: ['Dear ' + (fn || 'Client') + ',', '', 'A few days ago we sent you ' + what + ' for the ' + pname + ' project. If you have had a chance to look ' + (foto || multi ? 'at them' : 'at it') + ', please let us know if you approve ' + (foto || multi ? 'them' : 'it') + ', or if you would like any changes – you can do both on the page below.'] }
    : { subj: 'Emlékeztető: jóváhagyásra vár – ' + (foto ? 'fotók' : multi ? 'videók' : vname) + ' – ' + pname,
      lines: ['Kedves ' + (fn || 'Ügyfelünk') + '!', '', 'Néhány napja elküldtük ' + what + ' ' + huArtW_(pname) + ' projekthez. Ha már megnézted, kérlek, jelezd, hogy jóváhagyod-e, vagy szeretnél-e még módosítást – mindkettőt az alábbi oldalon teheted meg.'] };
}
function clientRemindRun_() {
  const d = new Date(), h = Number(Utilities.formatDate(d, SHEET_TZ, 'H')), todayK = today_(), work = isWorkday_(todayK) && h >= 9 && h < 17;
  const users = loadUsers_(), live = clientMailLive_(), out = [];
  readAll_('projects').forEach(p => { if (/^(torolt|archiv)/.test(String(p.status || ''))) return;
    const vids = parseVideos_(p.videos), groups = {}, accept = [], C = vidFlowOf_(p).rm;
    if (C.off) return;   /* a projektnél kikapcsolva: se emlékeztető, se automatikus elfogadás */
    vids.forEach(v => { if (v.st !== 'leadva' || !v.cl || v.okAt) return;
      const last = clLastSend_(v); if (!last) return; const sentK = last.at.slice(0, 10);
      if (sentK >= CL_DL_FROM_) {   /* határidős szabály: emlékeztetők a beállított munkanapokon, a határidő után automatikus elfogadás */
        const dlK = addWorkdays_(sentK, C.dl);
        if (todayK > dlK) { accept.push({ v: v, last: last, dlK: dlK, dl: C.dl }); return; }
        if (!work) return;
        const stage = clRemStage_(C, sentK, todayK, clRemDone_(v, last), false); if (!stage) return;
        if (v.clX && Number(v.clX) < Date.now()) return;
        const key = v.cl + '|' + stage; (groups[key] = groups[key] || { code: v.cl, last: last, vs: [], dlK: dlK, stage: stage, dl: C.dl }).vs.push(v); return; }
      /* régi tételek: határidő nélküli emlékeztető 5 nap után (3 héten belül kiküldve) */
      if (!work) return; const ago = sentAgo_(last.at);
      if (ago < CL_REM_DAYS_ * 864e5 || ago > CL_REM_MAXDAYS_ * 864e5) return;
      if (v.remAt && String(v.remAt) >= last.at) return;
      if (v.clX && Number(v.clX) < Date.now()) return;
      (groups[v.cl] = groups[v.cl] || { code: v.cl, last: last, vs: [], dlK: '' }).vs.push(v); });
    Object.keys(groups).forEach(k => { const g = groups[k];
      try { const r = clientRemindSend_(p, g.code, g, users, live); out.push(p.name + ': ' + r); } catch (e) { Logger.log('Jóváhagyási emlékeztető (' + p.name + '): ' + e); } });
    accept.forEach(x => { try { out.push(p.name + ': ' + clientAutoAccept_(p, x, users)); } catch (e) { Logger.log('Automatikus elfogadás (' + p.name + '): ' + e); } }); });
  return out.length ? out.join(' | ') : 'nincs teendő';
}
/** Kézi emlékeztető a videóablakból (Ervin, 2026-12-19: „legyen gomb az emlékeztető kiküldésére”). a: {projectId, id, preview}
    Ugyanaz a levél, ami magától menne (a soron következő: az 1. után a 2.), a kattintó vezető nevében; preview-ra küldés nélkül visszaadja. */
function clientRemindManual_(u, a) {
  a = a || {}; if (u.role !== 'admin' && u.role !== 'editor') throw new Error('FORBIDDEN: Az emlékeztetőt a termelési vezető vagy az ügyvezető küldheti.');
  const pid = str_(a.projectId, 64), vid = str_(a.id, 40), p = readAll_('projects').find(x => x.id === pid); if (!p) throw new Error('A projekt nem található.');
  const vids = parseVideos_(p.videos), v = vids.find(x => x.id === vid); if (!v) throw new Error('A videó nem található.');
  if (v.st !== 'leadva' || v.okAt) throw new Error('Ez a videó már nem vár az ügyfél jóváhagyására.');
  const last = clLastSend_(v); if (!last || !v.cl) throw new Error('Ezt a videót még nem küldtük el az ügyfélnek.');
  if (v.clX && Number(v.clX) < Date.now()) throw new Error('A jóváhagyó link lejárt – küldd ki újra a videót.');
  if (!String(u.email || '').trim()) throw new Error('A levél a te nevedben menne ki, de nincs e-mail-címed.');
  const C = vidFlowOf_(p).rm, sentK = last.at.slice(0, 10), todayK = today_(), useDl = !C.off && sentK >= CL_DL_FROM_, dlK = useDl ? addWorkdays_(sentK, C.dl) : '';
  const vs = vids.filter(x => x.cl === v.cl && x.st === 'leadva' && !x.okAt && (x.id === v.id || ((y => y && y.at === last.at)(clLastSend_(x)))));
  const g = { code: v.cl, last: last, vs: vs, dlK: dlK, stage: useDl ? clRemStage_(C, sentK, todayK, clRemDone_(v, last), true) : 0, dl: C.dl, by: u.name };
  { const subj = str_(a.subject, 300).trim(), text = str_(a.text, 6000).trim(); if (subj || text) g.custom = { subj: subj, text: text }; }   /* a levél szerkesztett tárgya / szövege (a gomb és az aláírás marad) */
  const users = loadUsers_(), sender = users.find(x => x.email && String(x.email).toLowerCase() === String(u.email).toLowerCase() && !x.disabled) || { name: u.name, email: u.email }, live = clientMailLive_();
  const tos = String(last.to).split(/\s*,\s*/).filter(x => MAIL_RE_.test(x)); if (!tos.length) throw new Error('Nincs érvényes címzett.');
  if (a.preview) { const M = clientRemindMail_(p, v.cl, g, sender, tos);
    return { from: (sender.name || 'Lumos Motion') + ' <' + sender.email + '>', to: live ? tos.join(', ') : sender.email + ' (teszt – valójában neki: ' + tos.join(', ') + ')', subject: (live ? '' : '[TESZT – valójában neki: ' + tos.join(', ') + '] ') + M.T.subj, html: M.html, stage: g.stage, subj: M.T.subj, text: M.T.lines.join('\n') }; }
  g.sender = sender; const r = clientRemindSend_(p, v.cl, g, users, live); if (r !== 'ok') throw new Error('Az emlékeztető nem ment ki: ' + r);
  const p2 = readAll_('projects').find(x => x.id === pid);
  return { project: projectView_(fullProject_(p2), u), stage: g.stage };
}
/** a jóváhagyási emlékeztető levele (küldéshez és a már kiküldött levél visszanézéséhez is – Ervin, 2026-12-18: „mutasd a szöveget is”) */
function clientRemindMail_(p, code, g, sender, tos) {
  const en = clientEn_(p), multi = g.vs.length > 1, foto = !multi && g.vs[0].k === 'foto', url = CLIENT_URL + '/' + code, pname = sval_(p.name), vname = vShort_(g.vs[0].name);
  let T = g.dlK ? clientRemindTexts_(en, clientFirst_(p, tos[0]), multi, foto, pname, vname, g.last.at, g.dlK, g.stage, g.dl) : clientRemindTextsOld_(en, clientFirst_(p, tos[0]), multi, foto, pname, vname);
  if (g.custom) T = { subj: g.custom.subj || T.subj, lines: g.custom.text ? String(g.custom.text).replace(/\r/g, '').split('\n') : T.lines };   /* kézi küldésnél a vezető átírhatja (Ervin, 2026-12-19) */
  const btn = '<a href="' + escapeHtml_(url) + '" style="display:inline-block;background:#f6efe1;border:1px solid #e3d3b0;border-radius:10px;padding:6px 22px 6px 10px;text-decoration:none;color:#1d2a38;font-family:Montserrat,Arial,sans-serif;line-height:1.2"><img src="' + FRONTEND_URL + '/mail/stamp.png" width="48" height="48" alt="Lumos Motion" style="vertical-align:middle;border:0;display:inline-block"><span style="display:inline-block;vertical-align:middle;border-left:1px solid #e3d3b0;padding-left:14px;margin-left:12px;font-size:15px;font-weight:600;color:#1d2a38;line-height:26px;white-space:nowrap">'
    + (en ? (multi ? 'Watch the videos' : foto ? 'View the photos' : 'Watch the video') : (multi ? 'Videók' : foto ? 'Fotók' : 'Videó') + ' megtekintése') + '</span></a>';
  const sig0 = signatureFor_(sender), sig = sig0 && en ? sigEn_(sig0, sender.name) : sig0;
  const dlRe = /( by [A-Z][a-z]+day, \d+ [A-Z][a-z]+ \d{4}| \d{4}\. [a-zá-ű]+ \d+-ig \([a-zá-ű]+\))/;   // a határidő félkövéren
  const lineHtml = l => { const m = dlRe.exec(l); return m ? escapeHtml_(l.slice(0, m.index)) + ' <b>' + escapeHtml_(m[0].trim()) + '</b>' + escapeHtml_(l.slice(m.index + m[0].length)) : escapeHtml_(l); };
  const html = '<div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.55">' + T.lines.map(lineHtml).join('<br>') + '<br><br>' + btn + portalMailBtn_(p, tos.join(', ')) + '</div>' + (sig ? '<br>' + sig.html : '');
  return { T: T, url: url, sig: sig, html: html };
}
const REMIND_RE_ = /^(⏰ Jóváhagyási emlékeztető elküldve|TESZT: a jóváhagyási emlékeztető)/;
/** régebbi (másolat nélküli) emlékeztető visszanézése: a bejegyzés + az előtte lévő ügyfélnek küldés alapján ugyanaz a levél */
function clientRemindRebuild_(p, v, c) {
  const at = String(c.at || ''), m = /\(([^)]*@[^)]*)\)/.exec(String(c.t || '')); if (!m) return null;
  const tos = m[1].split(/\s*,\s*/).filter(x => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x)); if (!tos.length) return null;
  let last = null; (v.cm || []).forEach(x => { const mm = /^Ügyfélnek elküldve \(([^)]+)\)/.exec(String(x.t || '')); if (mm && String(x.at) <= at && (!last || String(x.at) >= last.at)) last = { at: String(x.at), to: mm[1], by: x.by }; });
  if (!last) return null;
  const C = vidFlowOf_(p).rm, sentK = last.at.slice(0, 10), dlK = sentK >= CL_DL_FROM_ ? addWorkdays_(sentK, C.dl) : '', stage = /– 1\. emlékeztető/.test(String(c.t || '')) ? 1 : 2;
  let vs = parseVideos_(p.videos).filter(y => y.cl && y.cl === v.cl && (y.cm || []).some(z => String(z.at) === at && REMIND_RE_.test(String(z.t || '')))); if (!vs.length) vs = [v];
  const users = loadUsers_(), sender = users.find(x => x.name === last.by && x.email && !x.disabled) || users.find(x => x.role === 'admin' && x.email && !x.disabled); if (!sender) return null;
  const M = clientRemindMail_(p, v.cl || '', { last: last, vs: vs, dlK: dlK, stage: stage, dl: C.dl }, sender, tos), test = /^TESZT/.test(String(c.t || ''));
  return { subject: (test ? '[TESZT – valójában neki: ' + tos.join(', ') + '] ' : '') + M.T.subj, from: (sender.name || 'Lumos Motion') + ' <' + sender.email + '>', to: test ? String(sender.email) : tos.join(', '), date: at.replace('T', ' ').slice(0, 16), html: M.html, rebuilt: true };
}
function clientRemindSend_(p, code, g, users, live) {
  const tos = String(g.last.to).split(/\s*,\s*/).filter(x => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x)); if (!tos.length) return 'nincs címzett';
  const sender = g.sender || users.find(x => x.name === g.last.by && x.email && !x.disabled) || users.find(x => x.role === 'admin' && x.email && !x.disabled); if (!sender) return 'nincs küldő';
  const M = clientRemindMail_(p, code, g, sender, tos), T = M.T, url = M.url, sig = M.sig, html = M.html;
  const sendTo = live ? tos.join(', ') : String(sender.email || ''); if (!sendTo) return 'nincs küldő cím';
  const subj = (live ? '' : '[TESZT – valójában neki: ' + tos.join(', ') + '] ') + T.subj;
  MAIL_CAP_ = []; let sent, cap;
  try { sent = gmailSend_(sendTo, subj, T.lines.join('\n') + '\n\n' + url + (portalMailLine_(p, tos.join(', ')) ? '\n\n' + portalMailLine_(p, tos.join(', ')) : '') + (sig ? '\n\n' + sig.text : ''), Object.assign(mailOptsFor_(sender, html), { name: sender.name || 'Lumos Motion', __keepFrom: 1 })); } finally { cap = MAIL_CAP_; MAIL_CAP_ = null; }
  if (!sent) return 'a levél nem ment ki (e-mailek szünetelnek?)';
  const ids = g.vs.map(v => v.id), dlTxt = (g.stage ? ' – ' + g.stage + '. emlékeztető' : '') + (g.dlK ? ' – határidő: ' + huDateLong_(g.dlK) : '') + (g.by ? ' – kézzel' : ' – automatikusan'), cmAt = now_();   /* a bejegyzés szerzője a küldő (az ő postafiókjából megy), a végén a jel, hogy automatikus vagy kézi volt (Ervin, 2026-12-19) */
  if (cap && cap.length) mailCopyPut_(ids.map(id => p.id + '|' + id + '|' + String(cmAt).replace('T', ' ').slice(0, 16)), cap[cap.length - 1]);   // a kiküldött emlékeztető másolata: a hozzászólásoknál visszanézhető
  withLock_(() => { const sh = sheetFor_('projects'), row = findRow_(sh, p.id); if (!row) return; const q = readRow_('projects', sh, row), vv = parseVideos_(q.videos);
    vv.filter(v => ids.indexOf(v.id) >= 0).forEach(v => { v.remAt = cmAt; v.remK = g.stage || 0; v.cm = (v.cm || []).concat([{ by: sender.name || 'Lumos Motion', at: cmAt, t: (live ? '⏰ Jóváhagyási emlékeztető elküldve (' + tos.join(', ') + ')' + dlTxt : 'TESZT: a jóváhagyási emlékeztető csak a küldőnek ment ki (' + tos.join(', ') + ')' + dlTxt), ts: '' }]).slice(-100); });
    q.videos = JSON.stringify(vv); putRow_('projects', sh, q, row); dataBump_(); dbFlush_(); });
  logEvent_(g.by ? { name: g.by, role: 'admin' } : { name: 'Automatikus', role: 'admin' }, (g.stage ? g.stage + '. j' : 'J') + 'óváhagyási emlékeztető az ügyfélnek' + (g.by ? ' (kézzel)' : ''), p.name, tos.join(', '));
  return 'ok';
}
/** Az 5. munkanap végéig nem jött visszajelzés: a rendszer jóváhagyottnak jelöli, és a küldőt értesíti. */
function clientAutoAccept_(p, x, users) {
  const who = { id: 'system', name: 'Automatikus elfogadás', email: '', role: 'editor', crewId: '' }, v = x.v;
  videoSet_(who, { projectId: p.id, id: v.id, st: 'jovahagyva' });
  withLock_(() => { const sh = sheetFor_('projects'), row = findRow_(sh, p.id); if (!row) return; const q = readRow_('projects', sh, row), vv = parseVideos_(q.videos), w = vv.find(y => y.id === v.id); if (!w) return;
    w.cm = (w.cm || []).concat([{ by: 'Lumos Motion', at: now_(), t: '✅ Automatikusan elfogadva – a leadástól számított ' + (x.dl || CL_ACC_WD_) + ' munkanapon belül (' + huDateLong_(x.dlK) + '-ig) nem érkezett visszajelzés', ts: '' }]).slice(-100);
    q.videos = JSON.stringify(vv); putRow_('projects', sh, q, row); dataBump_(); dbFlush_(); });
  try { const s = users.find(u => u.name === x.last.by && u.email && !u.disabled), url = appUrl_() + '#p=' + p.id + '&v=' + encodeURIComponent(v.id);
    if (s) gmailSend_(s.email, vShort_(v.name) + ' ✓ Automatikusan elfogadva · ' + p.name, p.name + ' – ' + v.name + '\n\nAz ügyfél ' + huDateLong_(x.dlK) + '-ig nem jelzett vissza, ezért a rendszer a szerződés szerint elfogadottnak tekinti.\n\n' + url,
      { htmlBody: '<div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.55;color:#202124"><div style="font-size:16px;font-weight:bold;color:#1e7a46;margin:0 0 8px">✓ ' + escapeHtml_(v.name) + '</div><div style="font-size:13px;color:#4a5866;margin:0 0 12px">' + escapeHtml_(p.name) + '</div><p>Az ügyfél ' + huDateLong_(x.dlK) + '-ig nem jelzett vissza, ezért a rendszer a szerződés szerint <b>elfogadottnak</b> tekinti.</p><a href="' + escapeHtml_(url) + '" style="display:inline-block;background:#1d2a38;color:#fff;text-decoration:none;padding:9px 18px;border-radius:8px;font-weight:bold">▶ Megnyitás</a></div>', name: 'Lumos Motion Projekttervező', __nk: 'cliDec' }); } catch (e) { Logger.log('Automatikus elfogadás értesítő: ' + e); }
  logEvent_({ name: 'Automatikus', role: 'admin' }, 'Automatikus elfogadás (' + (x.dl || CL_ACC_WD_) + ' munkanap)', p.name, v.name);
  return 'elfogadva: ' + v.name;
}
function wmActive_(p) { const b = readAll_('finBilling').find(x => x.projectId === p.id), w = String((b && b.watermark) || '');
  const sales = String(p.id || '').indexOf('sales-') === 0 || /Forrás: Sales App/.test(String(p.notes || ''));
  return (w === '1' || (w !== '0' && sales)) && ['teljes', 'beszamitva'].indexOf(p.payStatus) < 0; }
/* Megnyitotta-e az ügyfél: a jóváhagyó oldal betöltésekor (amíg jóváhagyásra vár) feljegyezzük – első és utolsó megnyitás, darabszám */
function clientSeen_(o) {
  try { withLock_(() => { const sh = sheetFor_('projects'), row = findRow_(sh, o.p); if (!row) return; const p = readRow_('projects', sh, row), vids = parseVideos_(p.videos); let ch = false;
    (o.vs && o.vs.length ? o.vs : [o.v]).forEach(id => { const v = vids.find(x => x.id === id);
      if (!v || v.st !== 'leadva') return; ch = true; const t = now_(), first = !v.seenAt; v.seenAt = v.seenAt || t; v.seenLast = t; v.seenN = (Number(v.seenN) || 0) + 1;
      if (first) v.cm = (v.cm || []).concat([{ by: clientFirst_(p, String(o.c || '').split(',')[0]), at: t, t: '👁️ Megnyitotta a jóváhagyó oldalt', ts: '' }]).slice(-100); });
    if (!ch) return; p.videos = JSON.stringify(vids); putRow_('projects', sh, p, row); dataBump_(); dbFlush_(); }); } catch (e) { Logger.log('clientSeen_: ' + e); }
}
/** Érvényes Projekttervező-munkamenet (a csapat tagja nyitja meg az ügyfél linkjét ugyanabban a böngészőben). */
function staffTok_(tok) { if (!tok) return false; try { authUser_(tok); return true; } catch (e) { return false; } }
/** Hányszor kért már javítást az ügyfél ennél a videónál (↩ megjegyzés, amit nem a csapat írt). */
/** az ügyfél utolsó módosítási kérésének szövege (a köszönő üzenet alatt visszaigazolásként) */
/** a csapat neveinek halmaza (a csapat hozzászólása nem ügyfél-kör) – egy futáson belül egyszer olvassuk (a portál sok videónál hívja) */
let VCST_ = null, VCSTAT_ = 0;
function vidStaffNames_() { if (VCST_ && Date.now() - VCSTAT_ < 60000) return VCST_; const st = {}; try { readAll_('crew').concat(loadUsers_()).forEach(x => { const n = String(x && x.name || '').trim().toLowerCase(); if (n) { st[n] = 1; n.split(/\s+/).forEach(w => { st[w] = 1; }); } }); } catch (e) {} VCST_ = st; VCSTAT_ = Date.now(); return st; }
function vidClientLastFb_(v) { const st = vidStaffNames_();
  const L = (v && v.cm || []).filter(c => /^↩/.test(String(c.t || '')) && !st[String(c.by || '').trim().toLowerCase()]); return L.length ? String(L[L.length - 1].t).replace(/^↩\s*/, '') : ''; }
/** az ügyfélnek korábban elküldött változatok (a mostani nélkül) – az ügyfélportálon / jóváhagyó oldalon visszanézhetők (Ervin, 2026-12-18).
 *  Csak az a változat, amelyik az ügyfélnél is járt (az élettartama alatt „Ügyfélnek elküldve” történt) – a belső köztes vágások nem. */
function vidClientVers_(v) { try { const vs = (v && v.vers || []).slice().sort((a, b) => String(a.at).localeCompare(String(b.at))), cm = (v && v.cm || []).filter(c => /^(Ügyfélnek elküldve|Végleges anyagok elküldve)/.test(String(c && c.t || ''))).map(c => String(c.at || ''));
  const out = []; let from = '';
  vs.forEach(x => { const to = String(x.at || ''), lk = String(x.link || ''); const sentAt = cm.filter(a => a > from && a <= to).sort()[0]; if (lk && sentAt) out.push({ at: sentAt.slice(0, 16), link: lk }); from = to; });
  return out.slice(-8).map((x, i) => Object.assign({ n: i + 1 }, x)); } catch (e) { return []; } }
/** az ügyfél saját módosítási kérései körönként (ügyfélportál, Ervin 2026-12-15) – csak az ügyfél írása: belső megjegyzés / csapattag hozzászólása soha */
function vidClientFbs_(v) { const st = vidStaffNames_(); let sent = false;
  /* az ügyfél kérése az is, amit egy kolléga rögzített helyette (telefon, e-mail) – ha a videó épp az ügyfélnél volt (elküldés után, a következő változat előtt);
     a belső ellenőrzés visszaküldése (az ügyfélhez még el sem ment) soha nem kerül ide (Ervin, 2026-12-17) */
  const L = []; [].concat(v && v.cm || []).sort((a, b) => String(a.at || '').localeCompare(String(b.at || ''))).forEach(c => { const t = String(c && c.t || '');
    if (/^(Ügyfélnek elküldve|Végleges anyagok elküldve)/.test(t)) { sent = true; return; }
    if (!/^↩/.test(t) || /^↩\s*Kivéve a Jóváhagyva/.test(t)) return;
    if (!st[String(c.by || '').trim().toLowerCase()] || sent) { L.push(c); sent = false; } });
  return L.map((c, i) => ({ r: i + 1, at: String(c.at || '').slice(0, 16), t: String(c.t).replace(/^↩\s*/, '').slice(0, 6000) })); }
function vidClientRounds_(v) { const st = vidStaffNames_();
  return (v && v.cm || []).filter(c => /^↩/.test(String(c.t || '')) && !st[String(c.by || '').trim().toLowerCase()]).length; }
/** A jóváhagyó oldal adatai + hány videó vár még a projektben ezen a linken kívül (a „projektet lezártuk” csak akkor jelenik meg, ha mind jóvá van hagyva). */
/* ===== Google-értékelés: a jóváhagyó oldalon (ha a projekt minden videója jóváhagyva) és egyszeri emlékeztető levélben az átadás után ===== */
const REVIEW_URL_ = 'https://g.page/r/CTVRfe8K1Q20EBM/review', REVIEW_WAIT_DAYS_ = 4, REVIEW_CLIENT_GAP_DAYS_ = 180;
/** Az ügyfél a jóváhagyó oldalon megnyitotta az értékelést: rögzítjük (így emlékeztető már nem megy). */
function clientReview_(t) { const o = clientTokenRead_(t); if (o.pv) return { ok: true };
  withLock_(() => { const sh = sheetFor_('projects'), row = findRow_(sh, o.p); if (!row) return; const p = readRow_('projects', sh, row); if (p.reviewClick) return;
    p.reviewClick = now_(); putRow_('projects', sh, p, row); dataBump_(); dbFlush_(); });
  return { ok: true }; }
/** Naponta: az átadás után REVIEW_WAIT_DAYS_ nappal egyetlen kérő levél a kapcsolattartónak, ha még nem nyitotta meg az értékelést, és az ügyféltől fél éven belül nem kértünk. */
const REVIEW_START_ = '2026-11-21';
function reviewDaily_() { return;   /* KIKAPCSOLVA (2026-11-21, Ervin): semmilyen Google-értékeléssel kapcsolatos e-mail nem mehet ki */ if (!clientMailLive_()) return;
  const all = readAll_('projects'), today = today_(), dd = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5), key = p => String(p.client || '').trim().toLowerCase();
  const recent = gbpReviewed_(); all.forEach(p => { const k = key(p), at = String(p.reviewAt || p.reviewClick || '').slice(0, 10); if (k && at && dd(at, today) < REVIEW_CLIENT_GAP_DAYS_) recent[k] = 1; });
  all.filter(p => p.status === 'atadva' && p.deliveredAt && !p.reviewAt && !p.reviewClick && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(p.contactEmail || '').trim())).forEach(p => {
    if (String(p.deliveredAt).slice(0, 10) < REVIEW_START_) return;   // csak a funkció indulása után átadott projektek (a régieket nem kérjük utólag)
    const age = dd(String(p.deliveredAt).slice(0, 10), today); if (age < REVIEW_WAIT_DAYS_ || age > 14 || recent[key(p)]) return;
    const to = String(p.contactEmail).trim(), first = String(p.contactName || '').trim().split(/\s+/).slice(-1)[0] || '';
    const subj = 'Egy kérés a ' + sval_(p.name) + ' kapcsán';
    const txt = (first ? 'Kedves ' + first + ',' : 'Kedves Ügyfelünk,') + '\n\nköszönjük, hogy minket választottatok! Ha elégedett voltál a munkánkkal, nagyon sokat segítene nekünk egy rövid Google-értékelés – egy perc az egész:\n' + REVIEW_URL_ + '\n\nKöszönjük!\nLumos Motion';
    const html = '<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.55;color:#202124">' + (first ? 'Kedves ' + escapeHtml_(first) + ',' : 'Kedves Ügyfelünk,') + '<br><br>köszönjük, hogy minket választottatok! Ha elégedett voltál a munkánkkal, nagyon sokat segítene nekünk egy rövid Google-értékelés – egy perc az egész.<br><br><a href="' + REVIEW_URL_ + '" style="display:inline-block;background:#1c1c22;color:#fff;text-decoration:none;font-weight:600;padding:11px 20px;border-radius:999px">⭐ Értékelés írása</a><br><br>Köszönjük!<br>Lumos Motion</div>';
    let sent = false; try { sent = gmailSend_(to, subj, txt, { name: 'Lumos Motion', htmlBody: html }); } catch (e) { Logger.log('Értékelés-kérés: ' + e); }
    if (!sent) return; recent[key(p)] = 1;
    withLock_(() => { const sh = sheetFor_('projects'), row = findRow_(sh, p.id); if (!row) return; const q = readRow_('projects', sh, row); if (q.reviewAt) return; q.reviewAt = now_(); reviewMailPush_(q, { at: now_(), by: 'Automatikus', to: to, subject: subj, text: txt, rem: 0 }); putRow_('projects', sh, q, row); dataBump_(); dbFlush_(); });
    logEvent_({ name: 'Automatikus', role: 'admin' }, 'Google-értékelés kérése', p.name, to); });
}
/** KÉZI értékeléskérés (2026-11-21, Ervin: csak kézzel, a videótábla „⭐ Értékelés” oszlopából). a: {projectId, to, subject, text} – a szöveget az ügyvezető írja / nézi át. */
/** A kiküldött értékelés-kérő levelek (tárgy, címzett, szöveg) a projektnél – a részletek ablakban visszanézhetők. */
function reviewMailList_(p) { try { const l = JSON.parse(p.reviewMail || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return []; } }
function reviewMailPush_(q, m) { q.reviewMail = JSON.stringify(reviewMailList_(q).concat([{ at: str_(m.at, 30), by: str_(m.by, 120), to: str_(m.to, 300), subject: str_(m.subject, 200), text: str_(m.text, 6000), rem: m.rem ? 1 : 0 }]).slice(-10)); }
/** Utólagos pótlás (ügyvezető): a korábban kiküldött levél tartalma a Gmail „Elküldött” mappájából. a: {projectId, at, by, to, subject, text, rem} */
function reviewMailAdd_(u, a) {
  if (u.role !== 'admin') throw new Error('Csak az ügyvezető pótolhatja.');
  const pid = str_(a && a.projectId, 64); if (!str_(a && a.text, 6000).trim()) throw new Error('Üres levél.');
  withLock_(() => { const sh = sheetFor_('projects'), row = findRow_(sh, pid); if (!row) throw new Error('A projekt nem található.'); const q = readRow_('projects', sh, row);
    if (reviewMailList_(q).some(x => x.at === a.at)) throw new Error('Ez a levél már megvan.'); reviewMailPush_(q, a); putRow_('projects', sh, q, row); dataBump_(); dbFlush_(); });
  return { ok: true };
}
/** Google-értékelés: az ügyvezető úgy dönt, hogy ennek az ügyfélnek nem küld emlékeztetőt (a figyelmeztetés eltűnik). a: {projectId, undo} */
function reviewSkip_(u, a) { const pid = str_(a && a.projectId, 64); let name = '';
  withLock_(() => { const sh = sheetFor_('projects'), row = findRow_(sh, pid); if (!row) throw new Error('A projekt nem található.'); const q = readRow_('projects', sh, row); name = q.name;
    if (a && a.undo) { if (q.reviewRemAt === 'nemkell') q.reviewRemAt = ''; } else if (!q.reviewRemAt) q.reviewRemAt = 'nemkell'; putRow_('projects', sh, q, row); dataBump_(); dbFlush_(); });
  logEvent_(u, a && a.undo ? 'Értékelés-emlékeztető újra javasolt' : 'Értékelés-emlékeztető: nem kell', name, ''); return { ok: true }; }
function reviewSend_(u, a) {
  if (!(u.role === 'admin' || u.role === 'editor')) throw new Error('Nincs jogosultságod.');
  const pid = str_(a && a.projectId, 64), to = String(a && a.to || '').split(/[,;\s]+/).map(x => x.trim()).filter(Boolean);
  if (!to.length || !to.every(e => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e))) throw new Error('Hibás e-mail-cím.');
  const subject = str_(a && a.subject, 200).trim(), text = str_(a && a.text, 6000).trim(); if (!subject || !text) throw new Error('A tárgy és a szöveg nem lehet üres.');
  const p = pid ? readAll_('projects').find(x => x.id === pid) : null; if (pid && !p) throw new Error('A projekt nem található.');   // projekt nélkül is küldhető (Google-értékelések ablak)
  const sig = signatureFor_(u), esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const rvT = mailBtnText_(text, REVIEW_URL_), rvL = p && clientEn_(p) ? 'Write a Google review' : 'Google-értékelés írása';   // az értékelés linkje a levélben egységes Lumos-gomb (2026-12-13)
  const html = '<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;color:#111;line-height:1.5">' + mailBtnHtml_(mailTextHtml_(rvT), REVIEW_URL_, rvL) + '</div>' + (sig ? '<br>' + sig.html : '');
  const opts = mailOptsFor_(u, html); delete opts.__actor;
  sendAs_(to.join(','), subj_(subject), mailTextPlain_(mailBtnPlain_(rvT, REVIEW_URL_)) + (sig ? '\n\n' + sig.text : ''), opts);
  if (p) withLock_(() => { const sh = sheetFor_('projects'), row = findRow_(sh, pid); if (!row) return; const q = readRow_('projects', sh, row); if (a && a.reminder) q.reviewRemAt = now_(); else q.reviewAt = now_(); reviewMailPush_(q, { at: now_(), by: u.name, to: to.join(', '), subject: subject, text: text, rem: a && a.reminder ? 1 : 0 }); putRow_('projects', sh, q, row); dataBump_(); dbFlush_(); });
  logEvent_(u, a && a.reminder ? 'Google-értékelés emlékeztető (kézi)' : 'Google-értékelés kérése (kézi)', p ? p.name : 'projekt nélkül', to.join(', '));
  return { ok: true, reviewAt: now_(), reminder: !!(a && a.reminder) };
}
/* ===== Google Cégprofil: értékelések behúzása, ügyfélhez párosítása, válasz (2026-11-20) =====
   Hozzáférés: a Lumos Motion Projekttervezo Cloud projekt (236393101415) OAuth-ügyfelével, egyszeri ügyvezetői engedélyezéssel (tartós token a Script Propertiesben).
   Kell hozzá: GBP_CLIENT_SECRET Script Property (az OAuth-ügyfél titkos kulcsa – az ügyvezető másolja be, az app nem kéri el). */
const GBP_SCOPE_ = 'https://www.googleapis.com/auth/business.manage';
const STARS_ = { ONE: 1, TWO: 2, THREE: 3, FOUR: 4, FIVE: 5 };
function gbpProps_() { return PropertiesService.getScriptProperties(); }
function gbpErr_(e) { const m = String(e && e.message || e).slice(0, 400); try { gbpProps_().setProperty('GBP_ERR', now_() + ' · ' + m); } catch (x) {} return m; }
function gbpTokenPost_(payload) {
  const r = UrlFetchApp.fetch('https://oauth2.googleapis.com/token', { method: 'post', payload: payload, muteHttpExceptions: true }), j = JSON.parse(r.getContentText() || '{}');
  if (r.getResponseCode() >= 300) throw new Error('Google-engedély: ' + (j.error_description || j.error || r.getResponseCode()));
  return j;
}
function gbpSecret_() { const s = String(gbpProps_().getProperty('GBP_CLIENT_SECRET') || '').trim(); if (!s) throw new Error('Hiányzik a GBP_CLIENT_SECRET (az OAuth-ügyfél titkos kulcsa) az Apps Script beállításaiból.'); return s; }
function gbpTok_() {
  const C = CacheService.getScriptCache(), hit = C.get('gbpTok'); if (hit) return hit;
  const rt = gbpProps_().getProperty('GBP_REFRESH'); if (!rt) throw new Error('A Google Cégprofil nincs összekötve.');
  const j = gbpTokenPost_({ client_id: googleClientId_(), client_secret: gbpSecret_(), refresh_token: rt, grant_type: 'refresh_token' });
  C.put('gbpTok', j.access_token, Math.max(60, Math.min(3000, (j.expires_in || 3600) - 300))); return j.access_token;
}
function gbpApi_(method, url, body) {
  const o = { method: method, headers: { Authorization: 'Bearer ' + gbpTok_() }, muteHttpExceptions: true, contentType: 'application/json' }; if (body) o.payload = JSON.stringify(body);
  const r = UrlFetchApp.fetch(url, o), t = r.getContentText() || '{}', c = r.getResponseCode();
  if (c >= 300) { let m = t; try { const j = JSON.parse(t); m = (j.error && (j.error.message || j.error.status)) || t; } catch (e) {} throw new Error('Google Cégprofil (HTTP ' + c + '): ' + String(m).slice(0, 300)); }
  return JSON.parse(t);
}
/* ===== Cégprofil adatai (kategóriák, leírás, szolgáltatások): olvasás és módosítás – csak ügyvezető, a módosítás nyilvános ===== */
const GBP_BI_ = 'https://mybusinessbusinessinformation.googleapis.com/v1/';
function gbpLocShort_() { return 'locations/' + String(gbpLocation_()).split('/locations/')[1]; }
function gbpInfo_() { return gbpApi_('get', GBP_BI_ + gbpLocShort_() + '?readMask=title,categories,profile,serviceItems,storefrontAddress,serviceArea,websiteUri,metadata'); }
function gbpCatSearch_(a) { const q = str_(a && a.q, 60); if (!q) return { categories: [] };
  return gbpApi_('get', GBP_BI_ + 'categories?regionCode=HU&languageCode=' + (a && a.lang === 'en' ? 'en' : 'hu') + '&view=BASIC&pageSize=20&filter=' + encodeURIComponent('displayName=' + q)); }
/** a.mask: 'profile.description' | 'categories' | 'serviceItems' (vesszővel több); a.loc: a módosított mezők. */
function gbpInfoSet_(u, a) {
  const ok = ['profile.description', 'categories', 'serviceItems'], mask = String(a && a.mask || '').split(',').map(x => x.trim()).filter(x => ok.indexOf(x) >= 0);
  if (!mask.length) throw new Error('Nincs módosítható mező.');
  const loc = a.loc || {}; if (mask.indexOf('profile.description') >= 0 && String((loc.profile || {}).description || '').length > 750) throw new Error('A leírás legfeljebb 750 karakter lehet.');
  const r = gbpApi_('patch', GBP_BI_ + gbpLocShort_() + '?updateMask=' + encodeURIComponent(mask.join(',')), loc);
  logEvent_(u, 'Google Cégprofil módosítva', mask.join(', '), JSON.stringify(loc).slice(0, 900));
  return r;
}
/** Egyszeri összekötés: a böngészőben kapott engedélykódból tartós token, majd a Lumos Motion cégprofil megkeresése. */
function gbpConnect_(u, a) {
  const code = String(a && a.code || ''); if (!code) throw new Error('Hiányzó engedélykód.');
  const j = gbpTokenPost_({ code: code, client_id: googleClientId_(), client_secret: gbpSecret_(), redirect_uri: 'postmessage', grant_type: 'authorization_code' });
  if (!j.refresh_token) throw new Error('A Google nem adott tartós hozzáférést. Vond vissza a Projekttervező hozzáférését a myaccount.google.com/permissions oldalon, és kösd össze újra.');
  const P = gbpProps_(); P.setProperty('GBP_REFRESH', j.refresh_token); CacheService.getScriptCache().put('gbpTok', j.access_token, 3000);
  P.deleteProperty('GBP_LOCATION'); P.deleteProperty('GBP_ERR'); P.setProperty('GBP_BY', (u && (u.email || u.name)) || '');
  gbpLocation_(); logEvent_(u, 'Google Cégprofil összekötve', P.getProperty('GBP_TITLE') || '', '');
  return gbpSync_(u);
}
/** accounts/…/locations/… – az első olyan hely, amelynek a nevében szerepel a „Lumos”, különben az első. */
function gbpLocation_() {
  const P = gbpProps_(), have = P.getProperty('GBP_LOCATION'); if (have) return have;
  const accs = (gbpApi_('get', 'https://mybusinessaccountmanagement.googleapis.com/v1/accounts').accounts) || []; let pick = null;
  accs.forEach(acc => { if (pick && /lumos/i.test(pick.title)) return; let tok = '';
    do { const r = gbpApi_('get', 'https://mybusinessbusinessinformation.googleapis.com/v1/' + acc.name + '/locations?readMask=name,title&pageSize=100' + (tok ? '&pageToken=' + encodeURIComponent(tok) : ''));
      (r.locations || []).forEach(l => { if (!pick || (!/lumos/i.test(pick.title) && /lumos/i.test(l.title || ''))) pick = { path: acc.name + '/' + l.name, title: l.title || '' }; }); tok = r.nextPageToken || ''; } while (tok); });
  if (!pick) throw new Error('Ehhez a Google-fiókhoz nem tartozik Cégprofil.');
  P.setProperty('GBP_LOCATION', pick.path); P.setProperty('GBP_TITLE', pick.title); return pick.path;
}
const gbpFold_ = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').replace(/\b(kft|bt|zrt|nyrt|kkt|llc|ltd|egyesulet|nonprofit|dr)\b/g, ' ').replace(/\s+/g, ' ').trim();
/** Az értékelő neve → ügyfél: cégnév, kapcsolattartó vagy képviselő (a projektek kapcsolattartói is). Csak egyértelmű egyezés. */
function gbpGuess_(author, clients, projects, createdAt) {
  const a = gbpFold_(author); if (a.length < 3) return '';
  const sameName = (x) => { const f = gbpFold_(x); if (!f) return false; if (f === a) return true; const w1 = f.split(' ').sort().join(' '), w2 = a.split(' ').sort().join(' '); return w1 === w2 && f.indexOf(' ') > 0; };   // „Kiss Anna” = „Anna Kiss”
  const hits = {};
  clients.forEach(c => { if (sameName(c.name) || sameName(c.contactName) || sameName(c.rep)) hits[c.name] = 1; });
  projects.forEach(p => { if (p.client && sameName(p.contactName)) hits[String(p.client).trim()] = 1; });
  let k = Object.keys(hits); if (k.length === 1) return k[0];
  /* tartalék (Ervin, 2026-11-28): akinek értékelést kértünk – a levél címzettjének e-mail-címe (pl. martahegedus@…) vagy a megszólítás („Kedves Márta!”) egyezik a névvel, és az értékelés a kérés után jött */
  const toks = a.split(' ').filter(w => w.length >= 3), at = String(createdAt || ''), hit2 = {};
  projects.forEach(p => { if (!p.client || !p.reviewAt) return; if (at && at.slice(0, 10) < String(p.reviewAt).slice(0, 10)) return; let L = []; try { L = JSON.parse(p.reviewMail || '[]'); } catch (e) { }
    L.forEach(m => { const locs = String(m.to || '').split(/\s*,\s*/).map(x => gbpFold_(x.split('@')[0]).replace(/[^a-z]/g, '')).filter(Boolean), gm = /Kedves\s+([^\s,!.]+)/i.exec(String(m.text || '')), greet = gm ? gbpFold_(gm[1]) : '';
      const byMail = toks.length && locs.some(l => toks.every(w => l.indexOf(w.replace(/[^a-z]/g, '')) >= 0)), byGreet = toks.length === 1 && greet && greet === toks[0] || toks.length > 1 && greet && toks.indexOf(greet) >= 0 && locs.some(l => toks.some(w => w !== greet && l.indexOf(w.replace(/[^a-z]/g, '')) >= 0));
      if (byMail || byGreet) hit2[String(p.client).trim()] = 1; }); });
  k = Object.keys(hit2); return k.length === 1 ? k[0] : '';
}
/** Naponta (és kérésre): az értékelések behúzása. */
function gbpSync_(u) {
  const P = gbpProps_(); if (!P.getProperty('GBP_REFRESH')) return { connected: false };
  try {
    const loc = gbpLocation_(), out = []; let tok = '';
    do { const r = gbpApi_('get', 'https://mybusiness.googleapis.com/v4/' + loc + '/reviews?pageSize=50' + (tok ? '&pageToken=' + encodeURIComponent(tok) : '')); (r.reviews || []).forEach(x => out.push(x)); tok = r.nextPageToken || ''; if (r.averageRating != null) { P.setProperty('GBP_AVG', String(r.averageRating)); P.setProperty('GBP_TOTAL', String(r.totalReviewCount || 0)); } } while (tok && out.length < 1000);
    const clients = readAll_('clients'), projects = readAll_('projects'); let added = 0; const fresh = [];
    withLock_(() => { const sh = sheetFor_('gReviews'), old = {}; readAll_('gReviews').forEach(x => { old[x.id] = x; });
      out.forEach(x => { const id = String(x.reviewId || x.name || ''); if (!id) return; const o = old[id], au = (x.reviewer && x.reviewer.displayName) || '';
        const row = { id: id, author: au, stars: STARS_[x.starRating] || '', text: gbpText_(x.comment), createdAt: String(x.createTime || '').slice(0, 19).replace('T', ' '), updatedAt: String(x.updateTime || '').slice(0, 19).replace('T', ' '),
          reply: (x.reviewReply && x.reviewReply.comment) || '', replyAt: x.reviewReply ? String(x.reviewReply.updateTime || '').slice(0, 19).replace('T', ' ') : '', photo: (x.reviewer && x.reviewer.profilePhotoUrl) || '',
          client: o && o.manual ? o.client : ((o && o.client) || gbpGuess_(au, clients, projects, String(x.createTime || '').slice(0, 10))), manual: o && o.manual ? o.manual : '' };
        if (!o) { added++; if (Object.keys(old).length) fresh.push(row); } if (!o || JSON.stringify(Object.assign({}, o)) !== JSON.stringify(Object.assign({}, o, row))) putRow_('gReviews', sh, row, findRow_(sh, id) || null); });
      dataBump_(); dbFlush_(); });
    P.setProperty('GBP_SYNC', now_()); P.deleteProperty('GBP_ERR');
    { const lim = Utilities.formatDate(new Date(Date.now() - 7 * 864e5), SHEET_TZ, 'yyyy-MM-dd');   /* a link magát az értékelést nyitja meg (válaszablak) – Ervin, 2026-12-03 */
      fresh.filter(r => String(r.createdAt).slice(0, 10) >= lim).slice(0, 5).forEach(r => adminNtf_('gReview', '⭐ Új Google-értékelés: ' + (r.author || 'Névtelen') + ' · ' + '★'.repeat(Math.round(Number(r.stars) || 0)), (r.text ? String(r.text).slice(0, 400) + '\n\n' : '') + appUrl_() + '#g=' + encodeURIComponent(r.id))); }
    if (added && u) logEvent_(u, 'Google-értékelések behúzva', added + ' új', '');
    return { connected: true, added: added, total: out.length };
  } catch (e) { return { connected: true, error: gbpErr_(e) }; }
}
/** A Google a nem magyar nyelvű fiókoknál fordítással küldi: „(Translated by Google) … (Original) …” – az eredeti szöveg kell. */
function gbpText_(c) { c = String(c || '').trim(); const m = /\(Original\)\s*([\s\S]*)$/.exec(c); if (m) return m[1].trim(); return c.replace(/\s*\(Translated by Google\)[\s\S]*$/, '').trim(); }
function gbpList_(u, a) {
  const P = gbpProps_(); const syncRes = (a && a.sync) ? gbpSync_(u) : null;
  let rows = []; try { rows = readAll_('gReviews'); } catch (e) {}
  rows.sort((x, y) => String(y.createdAt).localeCompare(String(x.createdAt)));
  return { connected: !!P.getProperty('GBP_REFRESH'), secret: !!P.getProperty('GBP_CLIENT_SECRET'), title: P.getProperty('GBP_TITLE') || '', avg: Number(P.getProperty('GBP_AVG') || 0), total: Number(P.getProperty('GBP_TOTAL') || rows.length), sync: P.getProperty('GBP_SYNC') || '', err: P.getProperty('GBP_ERR') || '', url: REVIEW_URL_, reviews: rows, syncRes: syncRes, push: !!P.getProperty('GBP_PUSH_TOPIC'), pushLast: P.getProperty('GBP_PUSH_LAST') || '', pushOk: P.getProperty('GBP_PUSH_OK') || '', pushErr: P.getProperty('GBP_PUSH_ERR') || '', pushMiss: P.getProperty('GBP_PUSH_MISS') || '' };
}
function gbpReply_(u, a) {
  const id = String(a && a.id || ''), txt = String(a && a.text || '').trim(); if (!id) throw new Error('Hiányzó értékelés.'); if (txt.length > 4000) throw new Error('A válasz legfeljebb 4000 karakter lehet.');
  const url = 'https://mybusiness.googleapis.com/v4/' + gbpLocation_() + '/reviews/' + encodeURIComponent(id) + '/reply';
  if (txt) gbpApi_('put', url, { comment: txt }); else gbpApi_('delete', url);
  withLock_(() => { const sh = sheetFor_('gReviews'), r = findRow_(sh, id); if (!r) return; const x = readRow_('gReviews', sh, r); x.reply = txt; x.replyAt = txt ? now_() : ''; putRow_('gReviews', sh, x, r); dataBump_(); dbFlush_(); });
  logEvent_(u, txt ? 'Válasz Google-értékelésre' : 'Google-válasz törölve', id, txt.slice(0, 120)); return gbpList_(u);
}
function gbpMatch_(u, a) {
  const id = String(a && a.id || ''), cl = String(a && a.client || '').trim();
  withLock_(() => { const sh = sheetFor_('gReviews'), r = findRow_(sh, id); if (!r) throw new Error('Az értékelés nem található.'); const x = readRow_('gReviews', sh, r); x.client = cl; x.manual = '1'; putRow_('gReviews', sh, x, r); dataBump_(); dbFlush_(); });
  return gbpList_(u);
}
/** A titkos kulcs beállítása az appból (az Apps Script felülete 50 tulajdonság fölött csak olvasható). Visszaolvasni nem lehet. */
function gbpSetSecret_(u, a) { const v = String(a && a.secret || '').trim(); if (!/^[\w-]{20,100}$/.test(v)) throw new Error('Ez nem tűnik érvényes titkos kulcsnak (általában „GOCSPX-” kezdetű).');
  gbpProps_().setProperty('GBP_CLIENT_SECRET', v); CacheService.getScriptCache().remove('gbpTok'); logEvent_(u, 'Google Cégprofil: titkos kulcs beállítva', '', ''); return gbpList_(u); }
function gbpDisconnect_(u) { const P = gbpProps_(); ['GBP_REFRESH', 'GBP_LOCATION', 'GBP_TITLE', 'GBP_ERR'].forEach(k => P.deleteProperty(k)); CacheService.getScriptCache().remove('gbpTok'); logEvent_(u, 'Google Cégprofil leválasztva', '', ''); return gbpList_(u); }
/* ===== Azonnali értesítés új értékelésről: Google Cloud Pub/Sub → https://projekttervezo.lumosmotion.hu/api/gbp-push?t=… → doPost =====
   Beállítás (egyszer): a Google Cloudban Pub/Sub téma, a mybusiness-api-pubsub@system.gserviceaccount.com publikálhat bele,
   push-feliratkozás a fenti címre; utána a gbpPush API (téma neve) beállítja a Cégprofil értesítéseit. */
const GBP_PUSH_URL_ = 'https://projekttervezo.lumosmotion.hu/api/gbp-push';
function gbpPushToken_() { const P = gbpProps_(); let t = P.getProperty('GBP_PUSH_TOKEN'); if (!t) { t = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '').slice(0, 8); P.setProperty('GBP_PUSH_TOKEN', t); } return t; }
function gbpPushIn_(e) {
  const ok = () => ContentService.createTextOutput('OK');
  try {
    const P = gbpProps_(), t = P.getProperty('GBP_PUSH_TOKEN'); if (!t || String(e.parameter.gbppush) !== t) return ok();
    const C = CacheService.getScriptCache(); if (C.get('gbpPushBusy')) return ok(); C.put('gbpPushBusy', '1', 20);   // több értesítés egyszerre: egy behúzás elég
    P.setProperty('GBP_PUSH_LAST', now_() + (e.parameter.type ? ' · ' + String(e.parameter.type).slice(0, 40) : '')); P.deleteProperty('GBP_PUSH_MISS');
    gbpSync_(null);
  } catch (x) { Logger.log('gbpPushIn: ' + x); }
  return ok();
}
/** a.topic = „projects/<projekt>/topics/<téma>” → bekapcsolja; a.off → kikapcsolja. Visszaadja a push-feliratkozás címét. */
function gbpPush_(u, a) {
  const P = gbpProps_(), acc = String(gbpLocation_()).split('/').slice(0, 2).join('/');
  const topic = a && a.off ? '' : str_(a && a.topic, 200);
  if (topic && !/^projects\/[a-z0-9-]+\/topics\/[A-Za-z0-9._~%+-]+$/.test(topic)) throw new Error('A téma neve így néz ki: projects/<projekt-azonosító>/topics/<téma>');
  const body = { name: acc + '/notificationSetting', pubsubTopic: topic, notificationTypes: topic ? ['NEW_REVIEW', 'UPDATED_REVIEW'] : [] };
  const r = gbpApi_('patch', 'https://mybusinessnotifications.googleapis.com/v1/' + acc + '/notificationSetting?updateMask=pubsubTopic,notificationTypes', body);
  if (topic) P.setProperty('GBP_PUSH_TOPIC', topic); else P.deleteProperty('GBP_PUSH_TOPIC');
  logEvent_(u, topic ? 'Google-értékelések: azonnali értesítés be' : 'Google-értékelések: azonnali értesítés ki', topic, '');
  return { topic: r.pubsubTopic || '', types: r.notificationTypes || [], pushUrl: GBP_PUSH_URL_ + '?t=' + gbpPushToken_() };
}
/** Naponta: az azonnali értesítés beállítása még él-e a Cégprofilon (a Google ritkán, de elejti) – ha nem, visszaállítja; hibánál GBP_PUSH_ERR. */
function gbpPushCheck_() {
  const P = gbpProps_(), topic = P.getProperty('GBP_PUSH_TOPIC'); if (!topic || !P.getProperty('GBP_REFRESH')) return;
  try { const acc = String(gbpLocation_()).split('/').slice(0, 2).join('/'), cur = gbpApi_('get', 'https://mybusinessnotifications.googleapis.com/v1/' + acc + '/notificationSetting');
    const ok = cur.pubsubTopic === topic && (cur.notificationTypes || []).indexOf('NEW_REVIEW') >= 0;
    if (!ok) { gbpApi_('patch', 'https://mybusinessnotifications.googleapis.com/v1/' + acc + '/notificationSetting?updateMask=pubsubTopic,notificationTypes', { name: acc + '/notificationSetting', pubsubTopic: topic, notificationTypes: ['NEW_REVIEW', 'UPDATED_REVIEW'] }); P.setProperty('GBP_PUSH_FIXED', now_()); }
    P.setProperty('GBP_PUSH_OK', now_()); P.deleteProperty('GBP_PUSH_ERR');
  } catch (e) { P.setProperty('GBP_PUSH_ERR', now_() + ' · ' + String(e.message || e).slice(0, 300)); }
}
/** Ha az óránkénti tartalék talál új értékelést, amiről a Google nem szólt, az jelzés, hogy az azonnali út elakadt. */
function gbpPushMissed_(added) { const P = gbpProps_(); if (!added || !P.getProperty('GBP_PUSH_TOPIC')) return; P.setProperty('GBP_PUSH_MISS', now_() + ' · ' + added + ' értékelés jelzés nélkül'); try { gbpPushCheck_(); } catch (e) {} }
function gbpPushInfo_(u) { const P = gbpProps_(); let cur = null; try { cur = gbpApi_('get', 'https://mybusinessnotifications.googleapis.com/v1/' + String(gbpLocation_()).split('/').slice(0, 2).join('/') + '/notificationSetting'); } catch (e) { cur = { error: String(e.message || e).slice(0, 300) }; }
  return { account: String(gbpLocation_()).split('/').slice(0, 2).join('/'), setting: cur, pushUrl: GBP_PUSH_URL_ + '?t=' + gbpPushToken_(), last: P.getProperty('GBP_PUSH_LAST') || '' }; }
/** Ügyfelek, akik már írtak értékelést (kisbetűs cégnév) – nekik nem megy emlékeztető. */
function gbpReviewed_() { const o = {}; try { readAll_('gReviews').forEach(x => { if (x.client) o[String(x.client).trim().toLowerCase()] = 1; }); } catch (e) {} return o; }
function clientInfo_(t, seen, vid) { CI_ON_ = true; CI_PROJ_ = null; try { const r = clientInfoRun_(t, seen, vid); try { if (r && r.link && typeof pvLinkOf_ === 'function') { const pv = pvLinkOf_(r.link); if (pv) r.pvl = pv; } } catch (e) { } return r; } finally { CI_ON_ = false; CI_PROJ_ = null; } }   // pvl: könnyített előnézet (78_elonezet)
function clientInfoRun_(t, seen, vid) { { const o0 = clientTokenRead_(t); if (o0.r) return rawClientInfo_(o0, seen); }   // nyersanyag-link: megnyitás feljegyzése, az oldal továbbvisz a mappába
  const r = clientInfoCore_(t, seen, vid);
  try { if (r && !r.preview && clientTokenRead_(t).f) r.fin = true; } catch (e) {}
  try { if (r) { const o = clientTokenRead_(t), p = ciProjects_().find(x => x.id === o.p); if (p && clientEn_(p)) r.en = true; } } catch (e) { Logger.log('clientInfo en: ' + e); }   // külföldi ügyfél: a jóváhagyó oldal angolul (Ervin, 2026-12-09)   // jóváhagyás nélkül, véglegesként küldött videó: az oldal „Elkészült” szöveget mutat
  try { if (r && !r.preview) { const o = clientTokenRead_(t), p = ciProjects_().find(x => x.id === o.p), on = {}; (o.vs && o.vs.length ? o.vs : [o.v]).concat([r.cur || o.v]).forEach(id => { on[id] = 1; });
    r.projRest = p ? parseVideos_(p.videos).filter(v => !on[v.id] && v.st !== 'jovahagyva').length : 0; } } catch (e) { Logger.log('projRest: ' + e); }
  /* értékelés-doboz: nem jelenik meg, ha az ügyfél már írt értékelést (párosítva), vagy bármelyik projektjénél rákattintott már az értékelés gombra */
  if (r) { let show = true; try { const o = clientTokenRead_(t), all = ciProjects_(), p = all.find(x => x.id === o.p), k = String((p && p.client) || '').trim().toLowerCase();
      if (k && (gbpReviewed_()[k] || all.some(x => String(x.client || '').trim().toLowerCase() === k && x.reviewClick))) show = false; } catch (e) {}
    if (show && false) r.review = REVIEW_URL_; }   // a jóváhagyó oldalon nem kérünk értékelést
  return r; }
/** Külföldi ügyfél jóváhagyó oldala: a fotógaléria (pCloud) mappacímei angolul (Ervin, 2026-12-09).
 *  Nyilvános (aláírt kulccsal), csak angol ügyfélnél fordít; a fordítás tartósan megmarad (TRF_ tulajdonság), így egy nevet csak egyszer kérünk az OpenAI-tól.
 *  Kulcs nélkül / hibánál az eredeti nevek jönnek vissza (az oldal magyar mappacímmel működik tovább). */
function clientTrFolders_(t, names) {
  const o = clientTokenRead_(t), p = ciProjects_().find(x => x.id === o.p); if (!p || !clientEn_(p)) return {};
  return trFolderNames_(names);
}
/** magyar mappanevek angolul (OpenAI, gyorsítótárazva) – a jóváhagyó oldal és a pCloud-átnevezés közös fordítója */
function trFolderNames_(names) {
  const L = (Array.isArray(names) ? names : []).map(x => String(x || '').replace(/\s+/g, ' ').trim().slice(0, 140)).filter(Boolean).slice(0, 80);
  const P = PropertiesService.getScriptProperties(), all = P.getProperties();
  const key = n => 'TRF_' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, n, Utilities.Charset.UTF_8)).slice(0, 22);   // egy név = egy tulajdonság (a 9 KB-os értékhatár miatt)
  const out = {}, need = [];
  L.forEach(n => { if (!/[a-záéíóöőúüű]/i.test(n)) return; const v = all[key(n)]; if (v) out[n] = v; else if (need.indexOf(n) < 0) need.push(n); });
  if (need.length && openaiKey_()) {
    const lock = LockService.getScriptLock(); let locked = false; try { locked = lock.tryLock(20000); } catch (e) {}
    try {
      const props = {}; need.slice(0, 40).forEach((n, i) => { props['n' + i] = 'English translation of the folder name: ' + JSON.stringify(n); });
      const r = oaiJson_('Translate these Hungarian photo-gallery folder names (event photography: e.g. award ceremony, guests, speakers, venue) into short, natural British English titles. Keep proper names, brand names and numbers unchanged; do not add quotes or explanations. Use Title Case only if the original is capitalised like a title.', props);
      const put = {}; need.slice(0, 40).forEach((n, i) => { const v = String((r && r['n' + i]) || '').replace(/^["“„']+|["”']+$/g, '').trim().slice(0, 140); if (v) { put[key(n)] = v; out[n] = v; } });
      if (Object.keys(put).length) P.setProperties(put, false);
    } catch (e) { Logger.log('clientTrFolders: ' + e); } finally { if (locked) try { lock.releaseLock(); } catch (e) {} }
  }
  return out;
}
function clientInfoCore_(t, seen, vid) { const o = clientTokenRead_(t); if (seen && !o.pv) clientSeen_(o);
  const stOf = st => st === 'jovahagyva' ? 'ok' : st === 'leadva' ? 'wait' : 'mod';
  if (o.vs && o.vs.length > 1) {   // több videó egy linken: a kiválasztott (vagy az első még döntésre váró) videó + a lista
    const p0 = ciProjects_().find(x => x.id === o.p); if (!p0) throw new Error('A videó nem található.'); const all = parseVideos_(p0.videos);
    const items = o.vs.map(id => all.find(x => x.id === id)).filter(Boolean).map(x => ({ id: x.id, name: x.name, state: stOf(x.st) }));
    if (!items.length) throw new Error('A videó nem található.');
    const cur = (vid && items.find(x => x.id === vid)) || items.find(x => x.state === 'wait') || items[0]; o.v = cur.id;
    const r2 = clientVideo_(o); let wm2 = false; try { wm2 = wmActive_(r2.p); } catch (e) { }
    return { preview: !!o.pv, items: items.map(x => o.pv ? Object.assign({}, x, { state: 'wait' }) : x), cur: cur.id, wm: wm2, wmName: wm2 ? sval_(r2.p.client) : '', project: sval_(r2.p.name), video: r2.v.name, k: r2.v.k, link: r2.v.link, state: o.pv ? 'wait' : stOf(r2.v.st), rounds: vidClientRounds_(r2.v), fbs: vidClientFbs_(r2.v).slice(-6), vold: vidClientVers_(r2.v), fbLast: !o.pv && stOf(r2.v.st) === 'mod' ? vidClientLastFb_(r2.v) : '', up: o.pv ? [] : cupPendList_(r2.v) };
  }
  const r = clientVideo_(o); let wm = false; try { wm = wmActive_(r.p); } catch (e) { }
  if (o.pv) return { preview: true, wm: wm, wmName: wm ? sval_(r.p.client) : '', project: sval_(r.p.name), video: r.v.name, k: r.v.k, link: o.l || r.v.link, state: o.s === 'portal' ? (r.v.st === 'jovahagyva' ? 'ok' : r.v.st === 'leadva' ? 'wait' : 'mod') : 'wait', rounds: vidClientRounds_(r.v), fbs: vidClientFbs_(r.v).slice(-6), vold: vidClientVers_(r.v) };   // belső előnézetben is látszik, mit kért az ügyfél (Ervin, 2026-12-17)   // a portál belső előnézetében a valódi állapot (a jóváhagyotton nincs gomb)   // belső előnézet: nem számít megnyitásnak, döntés nincs
  return { wm: wm, wmName: wm ? sval_(r.p.client) : '', project: sval_(r.p.name), video: r.v.name, k: r.v.k, link: r.v.link, state: r.v.st === 'jovahagyva' ? 'ok' : r.v.st === 'leadva' ? 'wait' : 'mod', rounds: vidClientRounds_(r.v), fbs: vidClientFbs_(r.v).slice(-6), fbLast: r.v.st !== 'jovahagyva' && r.v.st !== 'leadva' ? vidClientLastFb_(r.v) : '', up: cupPendList_(r.v) }; }
/** Belső előnézet a küldő ablakból: ugyanaz az oldal, amit az ügyfél kap – megnyitásnak nem számít, dönteni nem lehet. */
function clientPreview_(u, a) {
  if (u.role !== 'admin' && u.role !== 'editor') throw new Error('FORBIDDEN');
  const pid = str_(a && a.projectId, 64), vid = str_(a && a.id, 40), l = str_(a && a.link, 500).trim();
  clientVideo_({ p: pid, v: vid });
  /* ugyanarra a videóra / linkre a korábbi előnézeti kód újrahasználva (6 órán át) – nem kell új rövid linket írni */
  const ck = 'pv_' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, JSON.stringify([pid, vid, l, (a && a.ids) || [], String(u.email || '')]))).slice(0, 22), cc = CacheService.getScriptCache();
  let code = cc.get(ck); if (code && !PropertiesService.getScriptProperties().getProperty('CS_' + code)) code = '';
  if (!code) { code = clientShort_(clientToken_(Object.assign({ p: pid, v: vid, s: String(u.email || ''), c: '', pv: 1, l: /^https?:\/\/\S+$/i.test(l) ? l : '' }, Array.isArray(a.ids) && a.ids.length > 1 ? { vs: a.ids.map(x => str_(x, 40)).slice(0, 30) } : {}))); cc.put(ck, code, 6 * 3600); }
  let info = null; try { info = clientInfo_(code, false, ''); } catch (e) { }   // az oldal adatai is: a megnyíló lap azonnal kirajzolja (nem kell újra a szerverhez fordulnia)
  return { url: CLIENT_URL + '/' + code, info: info };
}
/** Jóváhagyó link újra (Ervin, 2026-12-10): ha az ügyfél nem találja a levelet, a vezető friss, 60 napig érvényes linket kér, és maga küldi el.
   A címzett (a döntő neve a jóváhagyó oldalon) az utolsó „Ügyfélnek elküldve (…)” bejegyzésből jön; ugyanarra a videóra egy napig ugyanazt a kódot adja. */
function clientLink_(u, a) {
  if (u.role !== 'admin' && u.role !== 'editor') throw new Error('FORBIDDEN');
  const pid = str_(a && a.projectId, 64), vid = str_(a && a.id, 40), r = clientVideo_({ p: pid, v: vid });
  if (r.v.st !== 'leadva' && r.v.st !== 'jovahagyva') throw new Error('Jóváhagyó link csak az ügyfélnek elküldött videóhoz kérhető.');
  let to = ''; (r.v.cm || []).forEach(c => { const m = /^(?:Ügyfélnek elküldve|Végleges anyagok elküldve) \(([^)]+)\)/.exec(String(c && c.t || '')); if (m) to = m[1].trim(); });
  if (!to) to = String(r.p.contactEmail || '').trim();
  let code = r.v.cl && r.v.clX > Date.now() + 864e5 && PropertiesService.getScriptProperties().getProperty('CS_' + r.v.cl) ? r.v.cl : '';
  if (!code) { code = clientShort_(clientToken_({ p: pid, v: vid, s: String(u.email || ''), c: to }));
    withLock_(() => { const sh = sheetFor_('projects'), row = findRow_(sh, pid); if (!row) return; const p = readRow_('projects', sh, row), vids = parseVideos_(p.videos), w = vids.find(x => x.id === vid); if (!w) return; w.cl = code; w.clX = Date.now() + 59 * 864e5; p.videos = JSON.stringify(vids); putRow_('projects', sh, p, row); dataBump_(); dbFlush_(); }); }
  logEvent_(u, 'Jóváhagyó link kérve', r.p.name, r.v.name);
  return { url: CLIENT_URL + '/' + code, code: code, clX: Date.now() + 59 * 864e5, to: to, st: r.v.st };
}
/* Az ügyfél megjelenő neve: csak a keresztneve (a kapcsolattartó nevéből, ha az e-mail egyezik; különben az e-mail cím elejéből) – e-mail cím nem látszik */
function clientFirst_(p, em) { em = String(em || '').trim().toLowerCase(); const cn = String(p && p.contactName || '').trim();
  const deac = x => String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''), lp0 = deac(em.split('@')[0].split(/[._-]/)[0]);
  if (cn && lp0) { const hit = cn.replace(/\([^)]*\)/g, ' ').split(/\s+/).find(w => w.length > 1 && deac(w) === lp0); if (hit) return hit; }   // anna@… + „Zabezsinszkij Anna” / „Anna Zabezsinszkij” → Anna (2026-12-08)
  if (cn && (!em || String(p.contactEmail || '').trim().toLowerCase() === em)) return huFirst_(cn);
  const lp = em.split('@')[0].split(/[._-]/)[0]; return lp ? lp.charAt(0).toUpperCase() + lp.slice(1) : 'Ügyfél'; }
let PAID_Q_ = false, PAID_N_ = 0;
function clientDecide_(t, d, fb, vid) { PAID_Q_ = false;
  if (clientTokenRead_(t).pv) throw new Error('Ez csak előnézet – itt a gombok nem küldenek semmit.');
  const o = clientTokenRead_(t); if (o.vs && o.vs.length > 1) { vid = str_(vid, 40); if (o.vs.indexOf(vid) < 0) throw new Error('Válaszd ki a videót.'); o.v = vid; }   // közös link: a kiválasztott videóról dönt
  const r = clientVideo_(o); fb = str_(fb, 6000).trim();
  if (d === 'note') throw new Error('Üzenetet a jóváhagyással együtt tudsz küldeni.');   // külön üzenet jóváhagyás után már nincs
  if (r.v.st !== 'leadva') return clientInfo_(t, false, o.v);   // már döntöttek (vagy visszakerült az utómunkába)
  const who = { id: 'client', name: clientFirst_(r.p, String(o.c || '').split(',')[0]), email: '', role: 'editor', crewId: '' };
  if (d === 'mod' && !fb.length) throw new Error('Írd le röviden, mit módosítsunk.');
  { const F = (d === 'ok' || d === 'mod') ? cupPendTake_(o) : []; if (F.length) fb = (fb ? fb + '\n' : (d === 'ok' ? 'Csatolt fájlok:\n' : '')) + F.join('\n'); }   // a csatolt (várakozó) fájlok az üzenettel együtt mennek
  if (d === 'ok') { videoSet_(who, { projectId: o.p, id: o.v, st: 'jovahagyva' });
    withLock_(() => { const sh = sheetFor_('projects'), row = findRow_(sh, o.p); if (!row) return; const p = readRow_('projects', sh, row), vids = parseVideos_(p.videos), v = vids.find(x => x.id === o.v); if (!v) return;
      v.cm = (v.cm || []).concat([{ by: who.name, at: now_(), t: v.k === 'foto' ? '✅ Jóváhagyta a fotókat' : '✅ Jóváhagyta a videót', ts: '' }]).slice(-100); p.videos = JSON.stringify(vids); putRow_('projects', sh, p, row); dataBump_(); dbFlush_(); });   // a hozzászólásoknál is látszik a jóváhagyás
    if (fb) withLock_(() => { const sh = sheetFor_('projects'), row = findRow_(sh, o.p); if (!row) return; const p = readRow_('projects', sh, row), vids = parseVideos_(p.videos), v = vids.find(x => x.id === o.v); if (!v) return;
      v.cm = (v.cm || []).concat([{ by: who.name, at: now_(), t: '💬 ' + fb, ts: '' }]).slice(-100); p.videos = JSON.stringify(vids); putRow_('projects', sh, p, row); dataBump_(); dbFlush_(); }); }   // jóváhagyáshoz írt üzenet
  else if (d === 'mod') { if (!fb.length) throw new Error('Írd le röviden, mit módosítsunk.'); const nR_ = vidClientRounds_(r.v); PAID_Q_ = nR_ >= 2; PAID_N_ = nR_ + 1; videoSet_(who, { projectId: o.p, id: o.v, st: 'vagas', fb: fb });
    if (PAID_Q_) withLock_(() => { const sh = sheetFor_('projects'), row = findRow_(sh, o.p); if (!row) return; const p = readRow_('projects', sh, row), vids = parseVideos_(p.videos), v = vids.find(x => x.id === o.v); if (!v) return;   /* 3. kör: fizetős – árajánlatig zárolva */
      v.pq = 'wait'; v.pqAt = now_(); v.pqSent = ''; v.pqOk = ''; v.pqReq = fb; v.cm = (v.cm || []).concat([{ by: 'Rendszer', at: now_(), t: '💰 Fizetős javítás – árajánlatra vár. A javítás az árajánlat elfogadása után indulhat.', ts: '' }]).slice(-100); p.videos = JSON.stringify(vids); putRow_('projects', sh, p, row); dataBump_(); dbFlush_(); }); }
  else throw new Error('Ismeretlen döntés.');
  if (d === 'ok') { try {   // a videó vágója is értesül a jóváhagyásról (üzenet és link nélkül)
      const c = readAll_('crewAssign').some(z => z.projectId === r.p.id && z.crewId === r.v.editor) ? readAll_('crew').find(x => x.id === r.v.editor) : null, em = c && String(c.email || '').trim(), fn = c ? nick_(c.name, c.email) : '';
      if (em && /@/.test(em)) { const when = Utilities.formatDate(new Date(), SHEET_TZ, 'yyyy. MM. dd. HH:mm'), subj = '✅ Jóváhagyva: ' + r.v.name + ' – ' + r.p.name;
        const html = '<div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.55;color:#202124"><p style="margin:0 0 12px">Kedves ' + escapeHtml_(fn || 'Kolléga') + '!</p><table cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:0 0 14px"><tr><td style="background:#eaf7ef;border-left:4px solid #2e9e62;padding:12px 16px;border-radius:0 8px 8px 0;color:#1e6b43">✓ Jó hír: a videót <b>jóváhagyták</b>.</td></tr></table>'   /* zöldes kiemelés (Ervin, 2026-11-30) */   /* a videó és a projekt neve a tárgyban van */
          + '<p style="margin:0 0 18px">Köszönjük a munkádat!</p><p style="margin:22px 0 0;font-size:12px;color:#80868b;font-style:italic">Ezt az értesítést a Lumos Motion Kft. Projekttervező szoftvere küldte.</p></div>';
        gmailSend_(em, subj, 'Kedves ' + (fn || 'Kolléga') + '!\n\nJó hír: a videót jóváhagyták.\n\nKöszönjük a munkádat!', { htmlBody: html, name: 'Lumos Motion Projekttervező', __nk: 'vidOk' }); } } catch (e) { Logger.log('Vágó értesítés (jóváhagyás): ' + e); } }
  try { if (o.s) { const ok = d === 'ok', vs = vShort_(r.v.name) || r.v.name, subj = (who.name || 'Az ügyfél') + (ok ? ' jóváhagyta' : PAID_Q_ ? ' fizetős javítást kér' : ' módosítást kér') + ': ' + vs, url = appUrl_() + '#p=' + o.p + '&v=' + encodeURIComponent(o.v);   /* sorrend (Ervin, 2026-12-15): „Enikő módosítást kér: Short videó 3” / „Enikő jóváhagyta: Interjú” – alatta a projekt neve és az ügyfél szövege (a telefonos értesítés és a csengő is így mutatja) */
      const msg = fb ? pinStrip_(fb) : '';
      const html = '<div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.55;color:#202124">'
        + '<div style="font-size:16px;font-weight:bold;color:' + (ok ? '#1e7a46' : '#b3261e') + ';margin:0 0 8px">' + (ok ? '✓ ' : '✎ ') + escapeHtml_(r.v.name) + '</div>'
        + '<div style="font-size:13px;color:#4a5866;margin:0 0 12px">' + escapeHtml_(r.p.name || '') + (who.name ? ' · ' + escapeHtml_(who.name) + (ok ? ' jóváhagyta' : PAID_Q_ ? ' fizetős javítást kér' : ' módosítást kér') : '') + '</div>'
        + (msg ? '<div style="background:' + (ok ? '#eaf7ef;border-left:4px solid #2e9e62' : '#fff4f2;border-left:4px solid #d93025') + ';padding:12px 16px;border-radius:0 8px 8px 0;margin:0 0 16px;white-space:pre-wrap">' + mdMail_(msg) + '</div>' : '<p style="margin:0 0 16px;color:#4a5866">' + (ok ? 'Az ügyfél jóváhagyta, megjegyzés nélkül.' : 'Az ügyfél módosítást kért (üzenet nélkül).') + '</p>')
        + (PAID_Q_ ? '<div style="background:#fff8e1;border:1px solid #f0d48a;border-radius:8px;padding:10px 14px;margin:0 0 16px">💰 <b>Ez már a ' + (vidClientRounds_(r.v)) + '. javítási kör</b>, ami nem része a csomagnak – az ügyfélnek azt írtuk, hogy hamarosan jelentkezünk az ajánlattal.<br>Teendő: nyisd meg a videót, és kattints a <b>„📄 Árajánlat készítése és küldése”</b> gombra. A vágó csak az árajánlat elfogadása után kap értesítést.</div>' : '')
        + '<a href="' + escapeHtml_(url) + '" style="display:inline-block;background:#1d2a38;color:#fff;text-decoration:none;padding:9px 18px;border-radius:8px;font-weight:bold">▶ Megnyitás</a></div>';
      gmailSend_(o.s, subj, (r.p.name || '') + (vs !== r.v.name ? ' – ' + r.v.name : '') + '\n\n' + (msg || (ok ? 'Jóváhagyva, megjegyzés nélkül.' : 'Módosítást kért (üzenet nélkül).')) + '\n\n' + url, { htmlBody: html, name: 'Lumos Motion Projekttervező', __nk: ok ? 'cliDec' : PAID_Q_ ? 'quote' : 'cliDec' }); 
      if (!ok && !PAID_Q_) { try { const c = readAll_('crewAssign').some(z => z.projectId === r.p.id && z.crewId === r.v.editor) ? readAll_('crew').find(x => x.id === r.v.editor) : null, em = c && String(c.email || '').trim(), fn = c ? nick_(c.name, c.email) : '';   // a vágó is megkapja (ügyfél említése nélkül)
        if (em && /@/.test(em) && em.toLowerCase() !== String(o.s).trim().toLowerCase()) { const fbc = pinStrip_(fb);
          const h2 = '<div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.55;color:#202124"><p style="margin:0 0 12px">Kedves ' + escapeHtml_(fn || 'Kolléga') + '!</p><p style="margin:0 0 14px"><b>Módosítást kértek</b> a videón.</p>'
            + '<table cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:0 0 16px"><tr><td style="background:#fff4f2;border-left:4px solid #d93025;padding:12px 16px;border-radius:0 8px 8px 0">' + (fbc ? '<div style="font-size:14px;color:#202124"><span style="font-size:12px;color:#6b7680">A kért módosítás:</span><br>' + mdMail_(fbc) + '</div>' : '<span style="color:#6b7680">(üzenet nélkül)</span>') + '</td></tr></table>'
            + '<p style="margin:22px 0 0;font-size:12px;color:#80868b;font-style:italic">Ezt az értesítést a Lumos Motion Kft. Projekttervező szoftvere küldte.</p></div>';
          gmailSend_(em, 'Kérlek, javítsd: ' + vShort_(r.v.name) + ' · ' + r.p.name, 'Kedves ' + (fn || 'Kolléga') + '!\n\nMódosítást kértek a videón.' + (fbc ? '\n\nA kért módosítás:\n' + fbc : ''), { htmlBody: h2, name: 'Lumos Motion Projekttervező', __nk: 'vidMod' }); } } catch (e) { Logger.log('Vágó értesítés (módosítás): ' + e); } } } } catch (e) { Logger.log('Ügyfél-döntés értesítés: ' + e); }
  clientSummary_(o, t);   // ha minden videóról döntött: visszaigazoló összefoglaló az ügyfélnek
  return clientInfo_(t, false, o.v);
}
/** Visszaigazolás az ügyfélnek: amikor a linken szereplő összes videóról döntött, egy összefoglaló levél megy (jóváhagyott/módosítandó videók, a saját üzeneteivel). */
function clientSummary_(o, t) {
  try {
    const p = readAll_('projects').find(x => x.id === o.p); if (!p) return;
    const all = parseVideos_(p.videos), ids = o.vs && o.vs.length > 1 ? o.vs : [o.v], vs = ids.map(id => all.find(x => x.id === id)).filter(Boolean);
    if (!vs.length || vs.some(v => v.st === 'leadva')) return;   // még van döntésre váró videó
    const tos = String(o.c || '').split(/\s*,\s*/).filter(x => /@/.test(x)); if (!tos.length) return;
    const nm = clientFirst_(p, tos[0]);
    const rows = vs.map(v => { const ok = v.st === 'jovahagyva'; let msg = '';
      if (ok) { const c = (v.cm || []).filter(x => x.by === nm && /^💬 /.test(String(x.t || '')) && (!v.okAt || String(x.at) >= String(v.okAt))).pop(); msg = c ? String(c.t).replace(/^💬 /, '') : ''; }
      else if (v.fbBy === nm) msg = String(v.fb || ''); else return null;   // nem az ügyfél döntött róla
      return { v: v, ok: ok, msg: pinStrip_(msg).trim() }; }).filter(Boolean);
    if (!rows.length) return;
    const nOk = rows.filter(r => r.ok).length, nMod = rows.length - nOk, multi = rows.length > 1;
    const code = /^[A-Za-z0-9]{6,16}$/.test(String(t || '')) ? String(t) : clientShort_(String(t)), url = CLIENT_URL + '/' + code;
    const art = w => /^[aáeéiíoóöőuúüű]/i.test(String(w || '').replace(/^[\s„"'(]+/, '')) ? 'az' : 'a', vn = rows[0].v.name;
    const lead = multi ? 'Köszönjük a visszajelzésedet: ' + [nOk ? nOk + ' videót jóváhagytál' : '', nMod ? nMod + ' videóhoz módosítást kértél' : ''].filter(Boolean).join(', ') + '.'
      : nOk ? 'Köszönjük, rögzítettük, hogy jóváhagytad ' + art(vn) + ' „' + vn + '” videót.' : 'Köszönjük, rögzítettük a módosítási kérésedet ' + art(vn) + ' „' + vn + '” videóhoz.';
    const next = nMod ? 'A kért módosításokon dolgozunk, és szólunk, amint elkészültek.' : 'Köszönjük a jóváhagyást!';
    const box = r => '<table cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:0 0 10px;width:100%;max-width:560px"><tr><td style="background:' + (r.ok ? '#eaf7ef;border-left:4px solid #2e9e62' : '#fff4f2;border-left:4px solid #d93025') + ';padding:12px 16px;border-radius:0 8px 8px 0">'
      + '<div style="font-size:15px;font-weight:bold;color:' + (r.ok ? '#1e7a46' : '#b3261e') + '">' + (r.ok ? '✓ ' : '✎ ') + escapeHtml_(r.v.name) + '</div><div style="font-size:13px;color:#4a5866;margin-top:3px">' + (r.ok ? 'Jóváhagyva' : 'Módosítást kértél') + '</div>'
      + (r.msg ? '<div style="font-size:14px;color:#202124;margin-top:10px;padding-top:10px;border-top:1px solid ' + (r.ok ? '#cfe9d9' : '#f3d0cb') + '"><span style="font-size:12px;color:#6b7680">Az üzeneted:</span><br>' + mdMail_(r.msg) + '</div>' : '') + '</td></tr></table>';
    const html = '<div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.55;color:#202124"><p style="margin:0 0 12px">Kedves ' + escapeHtml_(nm) + '!</p><p style="margin:0 0 14px">' + escapeHtml_(lead) + '</p>'
      + rows.map(box).join('')   /* a projekt neve a tárgyban van */
      + '<p style="margin:16px 0 14px">' + escapeHtml_(next) + '</p><p style="margin:0 0 10px">A videókat bármikor visszanézheted:</p><p style="margin:0">' + lmMailBtn_(url, multi ? 'Videók megtekintése' : 'Videó megtekintése') + portalMailBtn_(p, tos.join(', ')) + '</p>'
      + '<p style="margin:22px 0 0;font-size:12px;color:#80868b;font-style:italic">Ezt az értesítést a Lumos Motion Kft. Projekttervező szoftvere küldte.</p></div>';
    const text = 'Kedves ' + nm + '!\n\n' + lead + '\n' + rows.map(r => '\n' + (r.ok ? '✓ ' : '✎ ') + r.v.name + ' – ' + (r.ok ? 'jóváhagyva' : 'módosítást kértél') + (r.msg ? '\nAz üzeneted: ' + r.msg : '')).join('\n') + '\n\n' + next + '\n\nA jóváhagyó oldal: ' + url;
    const live = clientMailLive_(), to = live ? tos.join(', ') : String(o.s || ''); if (!to) return;
    const subj = (live ? '' : '[TESZT – valójában neki: ' + tos.join(', ') + '] ') + 'Visszaigazolás: ' + sval_(p.name) + (multi ? ' – ' + rows.length + ' videó' : ' – ' + rows[0].v.name);
    const opts = { htmlBody: html, name: 'Lumos Motion', __info: 1 }; if (o.s && /@/.test(o.s)) opts.replyTo = o.s;   // az ügyfél visszaigazolása is az info@-ról (Ervin, 2026-11-30); a válasz annak megy, aki a videót küldte
    gmailSend_(to, subj, text, opts);
  } catch (e) { Logger.log('Ügyfél visszaigazolás: ' + e); }
}
/** Rövid videónév az e-mailekhez: „Short videó (40–60 mp) 2” → „Short videó 2” */
const vShort_ = n => String(n || '').replace(/\s*\([^)]*\)/g, '').replace(/\s+/g, ' ').trim();
/** Egyszerű, telefonon is áttekinthető értesítés: egy rövid mondat, opcionális kiemelt doboz, egy gomb. */
/** Az ügyfél-levelek egységes gombja (Lumos-bélyegző, felirat, lejátszás-jel) – ugyanaz, mint a jóváhagyó és a nyersanyag-levélben (2026-12-12). */
function lmMailBtn_(url, label) {
  return '<a class="lmbtn" href="' + escapeHtml_(url) + '" style="display:inline-block;background:#f6efe1;border:1px solid #e3d3b0;border-radius:10px;padding:6px 22px 6px 10px;text-decoration:none;color:#1d2a38;font-family:Montserrat,Arial,sans-serif;line-height:1.2">'
    + '<img src="' + FRONTEND_URL + '/mail/stamp.png" width="48" height="48" alt="Lumos Motion" style="vertical-align:middle;border:0;display:inline-block">'
    + '<span style="display:inline-block;vertical-align:middle;border-left:1px solid #e3d3b0;padding-left:14px;margin-left:12px;font-size:15px;font-weight:600;color:#1d2a38;line-height:26px;white-space:nowrap">' + escapeHtml_(label) + '</span></a>';
}
/** Egységes levélgomb (Ervin, 2026-12-13 – „mindenhol gomb, ne nyers link”): a szövegben a link saját sora (vagy ha nincs, a szöveg vége) a Lumos-gomb helye.
 *  Visszaad: {text: a jelölővel, plain: a sima szöveges változat (ott a link marad), html(htmlOfText): a jelölő helyén a gomb}. */
const LMBTN_TOK_ = '%%LMBTN%%';
function mailBtnText_(text, url) {
  const u = String(url || '').trim(); let hit = false;
  const L = String(text || '').split('\n').map(l => { const y = l.trim(); if (u && (y === u || y === '{link}')) { if (hit) return null; hit = true; return LMBTN_TOK_; } return l; }).filter(l => l !== null);
  let t = L.join('\n').replace(/\n{3,}/g, '\n\n').replace(/\s+$/, ''); if (!hit) t = t + '\n\n' + LMBTN_TOK_;
  return t;
}
function mailBtnHtml_(html, url, label) { return String(html).split(LMBTN_TOK_).join(lmMailBtn_(url, label)); }
function mailBtnPlain_(text, url) { return String(text).split(LMBTN_TOK_).join(String(url || '')); }
function mailCard_(first, line, box, btnUrl, btnLabel, boxColor) {
  return '<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#202124;max-width:520px">' + (first ? '<p style="margin:0 0 10px">Kedves ' + escapeHtml_(first) + '!</p>' : '') + '<p style="margin:0 0 14px">' + line + '</p>'
    + (box ? '<p style="margin:0 0 16px;padding:10px 12px;background:' + (boxColor || '#f3f6fb') + ';border-radius:8px;font-size:14px">' + mdMail_(box) + '</p>' : '')
    + '<p style="margin:0 0 18px"><a href="' + escapeHtml_(btnUrl) + '" style="display:inline-block;background:#1f2933;color:#fff;text-decoration:none;font-weight:bold;padding:10px 18px;border-radius:8px">' + escapeHtml_(btnLabel) + '</a></p></div>';
}
let FB_MAIL_ = null;
let OK_MAIL_ = null, APPR_NOTE_OK_ = false, VACT_ = [];   // jóváhagyási értesítés a vágónak (a mentés után megy ki)
/* ===== Fizetős (3.+) javítás árajánlata – az ügyvezető készíti és küldi, az ügyfél egy linken fogadja el vagy utasítja el (2026-11-21) =====
   Elfogadáskor a javítás automatikusan feloldódik (a vágó / termelési vezető onnantól mozgathatja), az összeg extraként a projekthez kerül (számlázandó).
   Elutasításkor a videó visszakerül „Jóváhagyásra vár” állapotba (az utolsó változat jóváhagyható). */
let QUOTE_SYS_ = false;
function vqEdit_(pid, vid, fn) { let out = null; withLock_(() => { const sh = sheetFor_('projects'), row = findRow_(sh, pid); if (!row) throw new Error('A projekt nem található.'); const p = readRow_('projects', sh, row), vids = parseVideos_(p.videos), v = vids.find(x => x.id === vid); if (!v) throw new Error('A videó nem található.');
  fn(p, v); p.videos = JSON.stringify(vids); p.updatedAt = now_(); putRow_('projects', sh, p, row); dataBump_(); dbFlush_(); out = { p: p, v: v }; }); return out; }
const ftHu_ = n => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' Ft';
/** a: {projectId, id, items:[{name, net}], to, subject, text} – csak az ügyvezető */
function videoQuoteSend_(u, a) {
  if (u.role !== 'admin') throw new Error('FORBIDDEN: Az árajánlatot csak az ügyvezető küldheti.');
  const pid = str_(a && a.projectId, 64), vid = str_(a && a.id, 40), to = String(a && a.to || '').split(/[,;\s]+/).map(x => x.trim()).filter(Boolean);
  if (!to.length || !to.every(e => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e))) throw new Error('Hibás e-mail-cím.');
  const items = (Array.isArray(a && a.items) ? a.items : []).slice(0, 20).map(r => ({ name: str_(r && r.name, 200).trim(), net: Math.max(0, Math.round(Number(r && r.net) || 0)) })).filter(r => r.name && r.net > 0);
  if (!items.length) throw new Error('Adj meg legalább egy tételt összeggel.');
  const total = items.reduce((s, r) => s + r.net, 0), subject = str_(a && a.subject, 200).trim(), text = str_(a && a.text, 6000).trim(); if (!subject || !text) throw new Error('A tárgy és a szöveg nem lehet üres.');
  const no = 'JA-' + Utilities.formatDate(new Date(), SHEET_TZ, 'yyyyMMdd') + '-' + Utilities.getUuid().slice(0, 4).toUpperCase();
  const r0 = vqEdit_(pid, vid, (p, v) => { if (!(v.pq === 'wait' || v.pq === 'sent')) throw new Error('Ehhez a videóhoz nem tartozik függő fizetős javítás.');
    v.pq = 'sent'; v.pqSent = now_(); v.pqNo = no; v.pqTo = to.join(','); v.pqItems = items; v.pqTotal = total; v.pqDec = ''; v.pqNote = '';
    v.cm = (v.cm || []).concat([{ by: u.name, at: now_(), t: '📄 Árajánlat elküldve (' + no + ', nettó ' + ftHu_(total) + ') – ' + to.join(', '), ts: '' }]).slice(-100); });
  const link = appUrl_().replace(/\/+$/, '') + '/ajanlat.html?t=' + clientShort_(clientToken_({ p: pid, v: vid, q: no }));
  const sig = signatureFor_(u), esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const rows = items.map(r => '<tr><td style="padding:6px 10px;border-bottom:1px solid #e6e9ee">' + esc(r.name) + '</td><td style="padding:6px 10px;border-bottom:1px solid #e6e9ee;text-align:right;white-space:nowrap">' + ftHu_(r.net) + '</td></tr>').join('');
  const req = r0.v.pqReq || '';
  const html = '<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;color:#111;line-height:1.5">' + mailTextHtml_(text) +
    (req ? '<div style="margin:14px 0;padding:10px 12px;background:#f3f6f9;border-left:3px solid #9aa7b4;border-radius:6px"><b>A kért módosítás:</b><br>' + esc(req).replace(/\n/g, '<br>') + '</div>' : '') +
    '<table style="border-collapse:collapse;margin:16px 0;min-width:320px"><tr><th style="text-align:left;padding:6px 10px;border-bottom:2px solid #1d2a38">Tétel</th><th style="text-align:right;padding:6px 10px;border-bottom:2px solid #1d2a38">Nettó</th></tr>' + rows +
    '<tr><td style="padding:8px 10px"><b>Összesen (nettó)</b></td><td style="padding:8px 10px;text-align:right"><b>' + ftHu_(total) + '</b></td></tr></table>' +
    '<p>' + lmMailBtn_(link, 'Ajánlat megtekintése és elfogadása') + '</p></div>' + (sig ? '<br>' + sig.html : '');
  const plain = text + (req ? '\n\nA kért módosítás:\n' + req : '') + '\n\n' + items.map(r => '• ' + r.name + ': ' + ftHu_(r.net)).join('\n') + '\nÖsszesen (nettó): ' + ftHu_(total) + '\n\nAz ajánlat elfogadása: ' + link + (sig ? '\n\n' + sig.text : '');
  const opts = mailOptsFor_(u, html); delete opts.__actor; sendAs_(to.join(','), subj_(subject), plain, opts);
  logEvent_(u, 'Fizetős javítás: árajánlat elküldve', r0.p.name, no + ' · ' + ftHu_(total) + ' · ' + to.join(', '));
  return { project: projectView_(fullProject_(r0.p), u) };
}
/** Egy korábbi videóverzió törlése (pl. próbából feltöltött fájl) – ügyvezető / termelési vezető. a: {projectId, id, at} */
function videoVerDelete_(u, a) {
  if (!(u.role === 'admin' || u.role === 'editor')) throw new Error('FORBIDDEN: Verziót csak az ügyvezető vagy a termelési vezető törölhet.');
  const at = str_(a && a.at, 30); let gone = null;
  const r = vqEdit_(str_(a && a.projectId, 64), str_(a && a.id, 40), (p, v) => { const i = (v.vers || []).findIndex(x => x && x.at === at); if (i < 0) throw new Error('A verzió nem található.'); gone = v.vers.splice(i, 1)[0]; });
  logEvent_(u, 'Videóverzió törölve', r.p.name, r.v.name + ' · ' + (gone && gone.link || ''));
  return { project: projectView_(fullProject_(r.p), u) };
}
/** Kézi elfogadás (pl. telefonon fogadta el) – csak az ügyvezető */
function videoQuote_(u, a) {
  if (u.role !== 'admin') throw new Error('FORBIDDEN: Az árajánlatot csak az ügyvezető kezelheti.');
  const r = vqDecide_(str_(a && a.projectId, 64), str_(a && a.id, 40), a && a.action === 'no' ? 'no' : 'ok', u.name, '');
  return { project: projectView_(fullProject_(r.p), u) };
}
function vqDecide_(pid, vid, dec, by, note) {
  let prevSt = '';
  const r = vqEdit_(pid, vid, (p, v) => { if (!(v.pq === 'wait' || v.pq === 'sent')) throw new Error('Erről az ajánlatról már döntöttek.');
    v.pq = dec; v.pqDec = now_(); v.pqNote = str_(note, 2000); prevSt = v.st;
    if (dec === 'ok') { v.pqOk = now_(); const ex = parseExtras_(p.extras); if (v.pqTotal > 0) { ex.push({ id: Utilities.getUuid().slice(0, 8), name: 'Fizetős javítás – ' + v.name + (v.pqNo ? ' (' + v.pqNo + ')' : ''), amount: v.pqTotal, kind: '' }); p.extras = JSON.stringify(parseExtras_(ex)); } }

    v.cm = (v.cm || []).concat([{ by: by, at: now_(), t: (dec === 'ok' ? '✅ Árajánlat elfogadva – mehet a javítás.' : '✖ A fizetős javítást nem kérte – az utolsó változat automatikusan jóváhagyva.') + (note ? '\n💬 ' + note : ''), ts: '' }]).slice(-100); });
  if (dec === 'no') { try { videoSet_({ id: 'client', name: by, email: '', role: 'editor', crewId: '' }, { projectId: pid, id: vid, st: 'jovahagyva' }); } catch (e) { Logger.log('Automatikus jóváhagyás: ' + e); } }   /* nem kéri a fizetős javítást: az utolsó változat automatikusan jóváhagyva */
  try { logEvent_({ name: by, role: 'admin' }, dec === 'ok' ? 'Fizetős javítás: árajánlat elfogadva' : 'Fizetős javítás: árajánlat elutasítva', r.p.name, r.v.name); } catch (e) {}
  try {   // értesítés: ügyvezető + termelési vezető(k); elfogadáskor a vágó is
    const users = loadUsers_().filter(x => (x.role === 'admin' || x.role === 'editor') && !x.disabled && /@/.test(String(x.email || ''))).map(x => String(x.email).trim());
    const ed = dec === 'ok' && r.v.editor ? (readAll_('crew').find(c => c.id === r.v.editor) || {}).email : '';
    const to = users.concat(ed && /@/.test(ed) ? [ed] : []).filter((x, i, A) => A.indexOf(x) === i);
    const url = appUrl_() + '#p=' + pid + '&v=' + encodeURIComponent(vid), subj = (dec === 'ok' ? '✅ Elfogadták az árajánlatot – mehet a javítás: ' : '✖ Nem kérték a fizetős javítást (az utolsó változat jóváhagyva): ') + r.v.name + ' – ' + r.p.name;
    const body = (dec === 'ok' ? 'Az ügyfél elfogadta a fizetős javítás árajánlatát (' + ftHu_(r.v.pqTotal) + ' nettó). A javítás elindulhat.' : 'Az ügyfél nem kérte a fizetős javítást, ezért az utolsó változat automatikusan jóváhagyva lett.') + (note ? '\n\nÜzenete: ' + note : '') + '\n\n' + url;
    to.forEach(em => { try { gmailSend_(em, subj, body, { name: 'Lumos Motion Projekttervező', htmlBody: escapeHtml_(body).replace(/\n/g, '<br>') }); } catch (e) {} });
  } catch (e) { Logger.log('Árajánlat-értesítés: ' + e); }
  return r;
}
/** Nyilvános (ajanlat.html): az ajánlat adatai */
function clientQuote_(t) { const o = clientTokenRead_(t); if (!o || !o.q) throw new Error('Érvénytelen link.');
  const p = readAll_('projects').find(x => x.id === o.p), v = p && parseVideos_(p.videos).find(x => x.id === o.v); if (!v || v.pqNo !== o.q) throw new Error('Ez az ajánlat már nem érvényes.');
  return { project: sval_(p.name), client: sval_(p.client), video: v.name, no: v.pqNo, items: v.pqItems, total: v.pqTotal, req: v.pqReq || '', sent: v.pqSent, state: v.pq === 'sent' ? 'open' : v.pq, decided: v.pqDec }; }
/** Nyilvános: elfogadás / elutasítás */
function clientQuoteDecide_(t, dec, note) { const o = clientTokenRead_(t); if (!o || !o.q) throw new Error('Érvénytelen link.');
  const p = readAll_('projects').find(x => x.id === o.p), v = p && parseVideos_(p.videos).find(x => x.id === o.v); if (!v || v.pqNo !== o.q) throw new Error('Ez az ajánlat már nem érvényes.');
  if (v.pq !== 'sent') return clientQuote_(t);
  vqDecide_(o.p, o.v, dec === 'ok' ? 'ok' : 'no', clientFirst_(p, '') || 'Ügyfél', str_(note, 2000).trim()); return clientQuote_(t); }
/** Adatjavítás (ügyvezető): egy korábbi verzió határidőpontjának igazítása – ha a verzió rossz időponttal rögzült (pl. a pCloud-linkek régi összevetési hibája miatt), a hozzászólások rossz verziónál látszanak. */
/** Adatjavítás (ügyvezető): elveszett leadási kísérőszöveg visszaállítása a hozzászólások közé (pl. az értesítő levélből). */
function videoNoteRestore_(u, a) {
  if (u.role !== 'admin') throw new Error('Csak az ügyvezető javíthatja.');
  const pid = str_(a && a.projectId, 64), vid = str_(a && a.id, 40), at = str_(a && a.at, 30), by = str_(a && a.by, 120), t = str_(a && a.text, 6000).trim();
  if (!t || !/^\d{4}-\d\d-\d\d \d\d:\d\d(:\d\d)?$/.test(at)) throw new Error('Hiányzó szöveg vagy hibás időpont.');
  withLock_(() => { const sh = sheetFor_('projects'), row = findRow_(sh, pid); if (!row) throw new Error('A projekt nem található.'); const p = readRow_('projects', sh, row);
    const L = parseVideos_(p.videos), v = L.find(x => x.id === vid); if (!v) throw new Error('A videó nem található.');
    if (!(v.cm || []).some(c => c.k === 'note' && c.at === at)) v.cm = (v.cm || []).concat([{ by: by, at: at, t: t, k: 'note', ts: '' }]).slice(-100);
    p.videos = JSON.stringify(L); putRow_('projects', sh, p, row); dataBump_(); dbFlush_(); logEvent_(u, 'Leadási kísérőszöveg visszaállítva', p.name, v.name + ' · ' + at); });
  return { ok: true };
}
/** Hiányzó verzióhatár pótlása (a régi pCloud-hiba miatt nem rögzült): a: {projectId, id, at, link?} – az előző verzió linkje, ha ismert */
function videoVerAdd_(u, a) {
  if (u.role !== 'admin') throw new Error('Csak az ügyvezető javíthatja.');
  const pid = str_(a && a.projectId, 64), vid = str_(a && a.id, 40), at = str_(a && a.at, 30), link = str_(a && a.link, 500);
  if (!/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(at)) throw new Error('Hibás időpont.');
  let out = null;
  withLock_(() => { const sh = sheetFor_('projects'), row = findRow_(sh, pid); if (!row) throw new Error('A projekt nem található.'); const p = readRow_('projects', sh, row);
    const L = parseVideos_(p.videos), v = L.find(x => x.id === vid); if (!v) throw new Error('A videó nem található.');
    if ((v.vers || []).some(r => r.at === at)) throw new Error('Ez a verzióhatár már megvan.');
    v.vers = (v.vers || []).concat([{ at: at, link: link }]).sort((x, y) => String(x.at).localeCompare(String(y.at))).slice(-30);
    p.videos = JSON.stringify(L); putRow_('projects', sh, p, row); dataBump_(); dbFlush_(); out = { vers: v.vers.length + 1 }; logEvent_(u, 'Hiányzó videóverzió pótolva', p.name, v.name + ': verzióhatár ' + at + ', most ' + (v.vers.length + 1) + ' verzió'); });
  return out;
}
function videoVerFix_(u, a) {
  if (u.role !== 'admin') throw new Error('Csak az ügyvezető javíthatja.');
  const pid = str_(a && a.projectId, 64), vid = str_(a && a.id, 40), idx = Number(a && a.idx), at = str_(a && a.at, 30);
  if (!/^\d{4}-\d\d-\d\d \d\d:\d\d(:\d\d)?$/.test(at)) throw new Error('Hibás időpont.');
  let out = null;
  withLock_(() => { const sh = sheetFor_('projects'), row = findRow_(sh, pid); if (!row) throw new Error('A projekt nem található.'); const p = readRow_('projects', sh, row);
    const L = parseVideos_(p.videos), v = L.find(x => x.id === vid); if (!v || !v.vers || !v.vers[idx]) throw new Error('A verzió nem található.');
    const old = v.vers[idx].at; v.vers[idx].at = at; p.videos = JSON.stringify(L); putRow_('projects', sh, p, row); dataBump_(); dbFlush_(); out = { old: old, at: at }; logEvent_(u, 'Videóverzió időpont javítva', p.name, v.name + ' v' + (idx + 1) + ': ' + old + ' → ' + at); });
  return out;
}
/** Kártya (videó / fotó-utómunka) törlése bármelyik oszlopból (Ervin, 2026-12-04) – csak ügyvezető / termelési vezető.
    A megrendelt darabszám eggyel csökken; a törölt utáni azonos típusú videók egy hellyel előbbre lépnek (azonosító + vágó-hozzárendelés is), így nem keletkezik helyettük üres kártya. */
/* ── Leadás az ügyfél saját tárhelyére (Ervin, 2026-12-05 – PP Konferencia: a saját Drive-jukba töltjük fel) ──
   Projekt-beállítás (vidFlow.ext): ilyenkor a vágó nem tölt fel és nem küld levelet, csak jelzi, hogy leadta; a kártya Jóváhagyva lesz. */
let EXT_OK_ = false;
function vidExtSet_(u, a) {
  a = a || {}; if (u.role !== 'admin' && u.role !== 'editor') throw new Error('FORBIDDEN: Ezt a termelési vezető vagy az ügyvezető állítja.');
  const pid = str_(a.projectId, 64), on = a.on === true; let p;
  withLock_(() => { const sh = sheetFor_('projects'), row = findRow_(sh, pid); if (!row) throw new Error('A projekt nem található.');
    p = readRow_('projects', sh, row); let o = {}; try { o = typeof p.vidFlow === 'object' && p.vidFlow ? p.vidFlow : JSON.parse(String(p.vidFlow || '') || '{}') || {}; } catch (e) { o = {}; }
    if (on) o.ext = true; else delete o.ext; p.vidFlow = Object.keys(o).length ? JSON.stringify(o) : '';
    p.updatedAt = now_(); p.updatedBy = u.name; putRow_('projects', sh, p, row); dataBump_(); dbFlush_(); });
  logEvent_(u, 'Leadás az ügyfél tárhelyére', p.name, on ? 'bekapcsolva' : 'kikapcsolva');
  return { project: projectView_(fullProject_(p), u) };
}
/** a: {projectId, ids:[…] | id, link?, note?} – a vágó / fotós (saját tétel) vagy a vezető jelzi, hogy leadta az ügyfél tárhelyére */
function videoExtDone_(u, a) {
  a = a || {}; const pid = str_(a.projectId, 64), mgr = u.role === 'admin' || u.role === 'editor';
  const ids = (Array.isArray(a.ids) && a.ids.length ? a.ids : [a.id]).map(x => str_(x, 40)).filter((x, i, l) => x && l.indexOf(x) === i).slice(0, 30);
  const link = str_(a.link, 500).trim(), note = str_(a.note, 2000).trim();
  if (link && !/^https?:\/\/\S+$/i.test(link)) throw new Error('A mappa linkje https://-sel kezdődjön (vagy hagyd üresen).');
  const p0 = readAll_('projects').find(x => x.id === pid); if (!p0) throw new Error('A projekt nem található.');
  if (p0.status === 'atadva' || p0.status === 'lemondva') throw new Error('A projekt már le van zárva.');
  const all = parseVideos_(p0.videos), vs = ids.map(id => all.find(x => x.id === id)); if (!ids.length || vs.some(x => !x)) throw new Error('A videó nem található.');
  if (!vidFlowOf_(p0).ext && vs.some(x => !x.extD)) throw new Error('Ennél a videónál nincs bekapcsolva a „Leadás az ügyfél saját tárhelyére” – frissítsd az oldalt.');
  if (!mgr) { const asg = readAll_('crewAssign').filter(r => r.projectId === pid && r.crewId === u.crewId), et = parseEditTasks_(p0.editTasks);
    vs.forEach(v => { const own = v.k === 'foto' ? asg.some(r => r.role === 'Fotós') && (et[u.crewId] || []).indexOf('foto_db') >= 0 : asg.some(r => r.role === 'Vágó') && (!v.editor || v.editor === u.crewId); if (!own) throw new Error('FORBIDDEN: Ezt a tételt a hozzá rendelt utómunka-felelős jelezheti leadottnak.'); }); }
  withLock_(() => { const sh = sheetFor_('projects'), row = findRow_(sh, pid); const p = readRow_('projects', sh, row), L = parseVideos_(p.videos);
    ids.forEach(id => { const v = L.find(x => x.id === id); if (!v) return; if (link) vidSetLink_(v, link);
      v.ext = { at: now_(), by: u.name, link: link, note: note }; v.rvBy = u.name; v.rvAt = now_(); if (!v.editor && !mgr && v.k !== 'foto') v.editor = u.crewId;
      v.cm = (v.cm || []).concat([{ by: u.name, at: now_(), t: '📦 Leadva az ügyfél saját tárhelyére' + (link ? ': ' + link : '') + (note ? '\n' + note : ''), ts: '' }]).slice(-100); });
    p.videos = JSON.stringify(L); p.updatedAt = now_(); p.updatedBy = u.name; putRow_('projects', sh, p, row); dbFlush_(); });
  const sys = { id: 'ext', name: u.name, role: 'admin', email: u.email || '', crewId: u.crewId || '' };
  EXT_OK_ = true; try { ids.forEach(id => { const v = (parseVideos_((readAll_('projects').find(x => x.id === pid) || {}).videos)).find(x => x.id === id); if (v && v.st !== 'jovahagyva') videoSet_(sys, { projectId: pid, id: id, st: 'jovahagyva', _quiet: true }); }); } finally { EXT_OK_ = false; }
  logEvent_(u, 'Leadva az ügyfél tárhelyére', p0.name, vs.map(x => x.name).join(', '));
  try { /* csak a projektfelelős kap levelet (Ervin, 2026-12-05: az ügyvezető kiszáll a termelési levelekből); felelős nélkül a termelési vezető */
    const me = String(u.email || '').toLowerCase(), US = loadUsers_().filter(x => x && !x.disabled);
    const lc = p0.lead ? (readAll_('crew').find(c => c.id === p0.lead) || {}) : {}, lu = p0.lead ? US.find(x => x.crewId === p0.lead) : null;
    let to = [String((lu && lu.email) || lc.email || '').trim()].filter(Boolean);
    if (!to.length && !(p0.lead && p0.lead === u.crewId)) to = US.filter(x => x.role === 'editor' && String(x.email || '').trim()).map(x => String(x.email).trim());
    to = to.filter(x => x.toLowerCase() !== me);
    if (to.length) gmailSend_(to.join(','), '📦 Leadva az ügyfél tárhelyére: ' + vs.map(x => x.name).join(', ') + ' – ' + p0.name, nick_(u.name, u.email) + ' leadta az ügyfél saját tárhelyére: ' + vs.map(x => x.name).join(', ') + ' (' + p0.name + ').' + (link ? '\nMappa: ' + link : '') + (note ? '\nMegjegyzés: ' + note : '') + '\n\n' + appUrl_() + '#p=' + pid, { __nk: 'vidOk' }); } catch (e) { Logger.log('Értesítés (tárhely): ' + e); }
  const pz = readAll_('projects').find(x => x.id === pid);
  return { project: projectView_(fullProject_(pz), u), done: !!pz && pz.status === 'atadva' };
}
/** Egyes videók az ügyfél saját tárhelyére (Ervin, 2026-12-05 – PP Konferencia: Dávid a saját Drive-járól küldi): a: {projectId, id, on} */
function videoExtFlag_(u, a) {
  a = a || {}; if (u.role !== 'admin' && u.role !== 'editor') throw new Error('FORBIDDEN: Ezt a termelési vezető vagy az ügyvezető állítja.');
  const pid = str_(a.projectId, 64), vid = str_(a.id, 40), on = a.on === true; let p, v;
  withLock_(() => { const sh = sheetFor_('projects'), row = findRow_(sh, pid); if (!row) throw new Error('A projekt nem található.');
    p = readRow_('projects', sh, row); const L = parseVideos_(p.videos); v = L.find(x => x.id === vid); if (!v) throw new Error('A videó nem található.');
    if (v.st === 'jovahagyva') throw new Error('A videó már jóvá van hagyva.');
    if (on) v.extD = true; else delete v.extD;
    p.videos = JSON.stringify(L); p.updatedAt = now_(); p.updatedBy = u.name; p.mutationId = Utilities.getUuid(); putRow_('projects', sh, p, row); dataBump_(); dbFlush_(); });
  logEvent_(u, 'Videó az ügyfél tárhelyére', p.name, v.name + (on ? ' – bekapcsolva' : ' – kikapcsolva'));
  return { project: projectView_(fullProject_(p), u) };
}
/* @-os megjelölés: kit jelölhet meg a felhasználó ennél a projektnél.
   Vezető (ügyvezető / termelési vezető): a vezetők és a projekt stábja. Szakember: csak a vezetők és a projekt felelőse – más szakembert nem (adatvédelem). */
function mentionTargets_(u, p) {
  const out = [], seen = {}, add = (id, name, email, tag) => { const e = String(email || '').trim(); if (!e || seen[e.toLowerCase()]) return; seen[e.toLowerCase()] = 1; out.push({ id: id, name: name, email: e, tag: tag }); };
  const US = loadUsers_().filter(x => x && !x.disabled), mgr = u.role === 'admin' || u.role === 'editor', cr = readAll_('crew');
  US.filter(x => x.role === 'admin' || x.role === 'editor').forEach(x => add('u:' + (x.id || x.email), nick_(x.name, x.email), x.email, x.role === 'admin' ? 'ügyvezető' : 'termelési vezető'));
  if (p.lead) { const c = cr.find(x => x.id === p.lead), us = US.find(x => x.crewId === p.lead); if (c || us) add('c:' + p.lead, nick_((c && c.name) || us.name, (us && us.email) || (c && c.email)), (us && us.email) || (c && c.email), 'projektvezető'); }
  if (mgr) { const A = readAll_('crewAssign').filter(r => r.projectId === p.id), ids = A.map(r => r.crewId).filter((x, i, l) => x && l.indexOf(x) === i);
    ids.forEach(cid => { const c = cr.find(x => x.id === cid), us = US.find(x => x.crewId === cid), roles = A.filter(r => r.crewId === cid).map(r => String(r.role || '').toLowerCase()).filter((x, i, l) => x && l.indexOf(x) === i).join(', ');   // a konkrét feladat(ok) ezen a projekten (Ervin, 2026-12-06)
      if (c) add('c:' + cid, nick_(c.name, (us && us.email) || c.email), (us && us.email) || c.email, roles || 'stáb'); }); }
  return out.filter(x => x.email.toLowerCase() !== String(u.email || '').toLowerCase());
}
function mentionList_(u, a) {
  const pid = str_((a || {}).projectId, 64), p = readAll_('projects').find(x => x.id === pid); if (!p) throw new Error('A projekt nem található.');
  if (u.role !== 'admin' && u.role !== 'editor' && !(u.crewId && (p.lead === u.crewId || readAll_('crewAssign').some(r => r.projectId === pid && r.crewId === u.crewId)))) throw new Error('FORBIDDEN');
  return { list: mentionTargets_(u, p).map(x => ({ id: x.id, name: x.name, tag: x.tag })) };   // e-mail-cím nem megy ki
}
/** Az összes jóváhagyott videó kiküldése az ügyfélnek egy levélben (Ervin, 2026-12-07): a jóváhagyó oldal linkje + a továbbküldhető videólinkek.
 *  a: {projectId, to, subject, text} – a videók állapota nem változik, a jóváhagyás adatai megmaradnak. */
/* Ügyfelenként megjegyzett levélszöveg (Ervin, 2026-12-14): a sikeres küldés után a helyőrzős szöveg a clients[f] JSON-jába kerül.
 *  f: 'dirMail' (proj / card – mappa-link levél) | 'dlMail' (one / many – videók kiküldése). Túl hosszú vagy hibás sablont nem mentünk (nem vágjuk le). */
function clientMailTplSave_(p, f, a) {
  if (['dirMail', 'dlMail'].indexOf(f) < 0 || !a) return; const k = String(a.tplKey || ''); if (!/^(proj|card|one|many)$/.test(k)) return;
  const t = String(a.tplText || ''), s = String(a.tplSubj || ''); if (!t.trim() || t.length > 7000 || s.length > 300) return;
  try { const cn = String(p.client || '').trim().toLowerCase(); if (!cn) return; const csh = sheetFor_('clients');
    withLock_(() => { const c = readAll_('clients').find(x => String(x.name || '').trim().toLowerCase() === cn); if (!c) return; const r = findRow_(csh, c.id); if (!r) return;
      const q = readRow_('clients', csh, r); let o = {}; try { o = JSON.parse(String(q[f] || '') || '{}') || {}; } catch (e) { o = {}; }
      o[k] = { t: t, s: s, at: now_() }; q[f] = JSON.stringify(o); q.updatedAt = now_(); putRow_('clients', csh, q, r); dbFlush_(); });
  } catch (e) { Logger.log('Levélsablon mentése: ' + e); }
}
function videoDeliver_(u, a) {
  a = a || {}; if (u.role !== 'admin' && u.role !== 'editor') throw new Error('FORBIDDEN: Az ügyfélnek a projektvezető küldheti el.');
  const pid = str_(a.projectId, 64), p = readAll_('projects').find(x => x.id === pid); if (!p) throw new Error('A projekt nem található.');
  const L = parseVideos_(p.videos).filter(v => v.st === 'jovahagyva' && /^https?:\/\/\S+$/i.test(String(v.link || '').trim()));
  if (!L.length) throw new Error('Nincs jóváhagyott, linkkel rendelkező videó.');
  const m = vidAutoText_(p, L, true, str_(a.to, 600), L[0].link);
  const dl = /^https?:\/\/\S+$/i.test(String(a.dl || '').trim()) ? String(a.dl).trim().slice(0, 500) : '';
  if (dl) { const en = clientEn_(p); VC_DL_ = { url: dl, label: en ? (L.length > 1 ? 'Watch and download the videos' : (L[0].k === 'foto' ? 'View and download the photos' : 'Watch and download the video')) : (L.length > 1 ? 'Videók megtekintése és letöltése' : (L[0].k === 'foto' ? 'Fotók megtekintése és letöltése' : 'Videó megtekintése és letöltése')) };
    a = Object.assign({}, a, { text: mailBtnText_(String(a.text || ''), dl) }); }   // a pCloud-mappa linkje a levélben egységes gomb (2026-12-13)
  else a = Object.assign({}, a, { text: String(a.text || '').split('{link}').join(L[0].link) });   // a szerkesztőben {link} áll: a levélben a közös megtekintő oldal gombja lesz (mind a videó)
  VC_FINAL_ = true; VC_DELIVER_ = true;
  try { const res = videoClient_(u, Object.assign({ projectId: pid, id: L[0].id, to: a.to, link: L[0].link, text: str_(a.text, 6000).trim() || m.text, subject: str_(a.subject, 200).trim() || m.subject, note: '' }, L.length > 1 ? { ids: L.map(v => v.id) } : {})); clientMailTplSave_(p, 'dlMail', a); return res; }
  finally { VC_FINAL_ = false; VC_DELIVER_ = false; VC_DL_ = null; }
}
/* Ha a projekt minden videója jóvá van hagyva, a korábbi verziók kikerülnek – csak a végleges marad (Ervin, 2026-12-07).
   A hozzászólások megmaradnak; csak a verzióváltó (Belső 1…, v1 ügyfél…) korábbi elemei tűnnek el. */
function vidPruneNeeded_(p) { const L = parseVideos_(p.videos); return L.length > 0 && L.every(v => v.st === 'jovahagyva') && L.some(v => (v.vers || []).length); }
function vidPruneProj_(pid) {
  const p0 = readAll_('projects').find(x => x.id === pid); if (!p0 || !vidPruneNeeded_(p0)) return false; let ok = false;
  withLock_(() => { const sh = sheetFor_('projects'), row = findRow_(sh, pid); if (!row) return; const p = readRow_('projects', sh, row); if (!vidPruneNeeded_(p)) return;
    const L = parseVideos_(p.videos); L.forEach(v => { v.vers = []; }); p.videos = JSON.stringify(L); putRow_('projects', sh, p, row); dataBump_(); dbFlush_(); ok = true; });
  if (ok) try { logEvent_({ name: 'Rendszer', role: 'admin' }, 'Korábbi videóverziók törölve (minden videó jóváhagyva)', p0.name, ''); } catch (e) { }
  return ok;
}
function vidPruneAll_() { let n = 0; readAll_('projects').filter(vidPruneNeeded_).forEach(p => { if (vidPruneProj_(p.id)) n++; }); return n; }
/** Az automatikus ügyfél-levél előnézete a kiküldés előtt (Ervin, 2026-12-07 – „jöjjön fel az email előnézete, és lássuk, kinek megy ki”).
 *  a: {projectId, ids:[…], link?} → {to, toTxt, from, subject, html, fin}. A szakember a címzett e-mail-címét nem látja, csak hogy az ügyfél kapja. */
function vidAutoPreview_(u, a) {
  a = a || {}; const pid = str_(a.projectId, 64), mgr = u.role === 'admin' || u.role === 'editor';
  const p = readAll_('projects').find(x => x.id === pid); if (!p) throw new Error('A projekt nem található.');
  const fl = vidFlowOf_(p), all = parseVideos_(p.videos), ids = (Array.isArray(a.ids) ? a.ids : []).map(x => str_(x, 40)).slice(0, 30), vs = ids.map(id => all.find(x => x.id === id)).filter(Boolean);
  if (!vs.length) throw new Error('A videó nem található.');
  if (!mgr && !(u.crewId && readAll_('crewAssign').some(r => r.projectId === pid && r.crewId === u.crewId))) throw new Error('FORBIDDEN');
  const pre = vs.every(v => ['vagasra', 'vagas', 'modositas'].indexOf(v.st) >= 0), fin = pre ? !!fl.nc : true;
  const link = str_(a.link, 500).trim() || vs[0].link || 'https://…';
  const users = loadUsers_(), active = x => x && !x.disabled && (x.role === 'admin' || x.role === 'editor') && String(x.email || '').trim();
  const rvMail = String(fl.rv || '').split(',').map(k => REVIEWERS_[k.trim()]).filter(Boolean)[0] || '', byMail = m => m ? users.find(x => active(x) && String(x.email).trim().toLowerCase() === String(m).toLowerCase()) : null;
  const su = mgr ? u : (byMail(rvMail) || byMail(fl.s) || users.find(x => active(x) && x.role === 'admin')) || u;
  const m = vidAutoText_(p, vs, fin, fl.to, link); { const pl = portalMailLine_(p, fl.to); if (pl && m.text.indexOf(pl) < 0) m.text += '\n\n' + pl; }   // ugyanaz a portál-sor, ami kimegy
  const sig0 = signatureFor_(su), sig = sig0 && clientEn_(p) ? sigEn_(sig0, su.name) : sig0;
  const btn = '<span style="display:inline-block;background:#f6efe1;border:1px solid #e3d3b0;border-radius:10px;padding:8px 18px;font-weight:600;color:#1d2a38">' + (clientEn_(p) ? (vs.length > 1 ? 'Watch the videos' : 'Watch the video') : (vs.length > 1 ? 'Videók megtekintése' : vs[0].k === 'foto' ? 'Fotók megtekintése' : 'Videó megtekintése')) + ' ▶</span>';
  const html = '<div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.55">' + portalMailMerge_(String(m.text).split(/\n/).map(l => ({ l: l, h: l.trim() === link ? btn : escapeHtml_(l) })), portalMailLine_(p, fl.to), portalMailBtn_(p, fl.to), l => l.trim() === link).join('<br>') + '</div>' + (sig ? '<br>' + sig.html : '');
  const tos = String(fl.to || '').split(/\s*,\s*/).filter(Boolean);
  const subjD = m.subject || (vs.length > 1 ? 'Elkészültek: ' + vs.length + ' db videó – ' + p.name : 'Elkészült: ' + vs[0].name + ' – ' + p.name);
  return { text: mgr ? String(m.text) : '', link: mgr ? link : '', subject: subjD, sig: sig ? sig.html : '', fin: fin, to: mgr ? tos.join(', ') : '', toTxt: mgr ? '' : (tos.length > 1 ? 'az ügyfél (' + tos.length + ' címzett)' : 'az ügyfél'), from: nick_(su.name, su.email) + (mgr ? ' <' + String(su.email || '') + '>' : ''), html: html, test: !clientMailLive_() };
}
function videoRemove_(u, a) {
  if (!(u.role === 'admin' || u.role === 'editor')) throw new Error('FORBIDDEN: Kártyát csak az ügyvezető vagy a termelési vezető törölhet.');
  a = a || {}; const pid = str_(a.projectId, 64), vid = str_(a.id, 40); let p, nm = '', gone = null;
  withLock_(() => {
    const sh = sheetFor_('projects'), row = findRow_(sh, pid); if (!row) throw new Error('A projekt nem található.');
    p = readRow_('projects', sh, row); if (p.status === 'atadva' || p.status === 'lemondva') throw new Error('A projekt már le van zárva.');
    let vids = parseVideos_(p.videos); const v = vids.find(x => x.id === vid); if (!v) throw new Error('A kártya nem található.'); nm = v.name || ''; gone = Object.assign({}, v);
    const et = parseEditTasks_(p.editTasks);
    if (v.k === 'foto') { vids = vids.filter(x => x.id !== vid); p.foto_db = 0; Object.keys(et).forEach(c => { et[c] = (et[c] || []).filter(k => k !== 'foto_db'); }); }
    else {
      const k = v.k, i = Number(String(vid).split('-').pop()) || 1, n = Math.max(i, Math.floor(Number(p[k]) || 0));
      const by = {}; vids.forEach(x => { by[x.id] = x; });
      for (let j = i; j < n; j++) { const nx = by[k + '-' + (j + 1)]; if (nx) by[k + '-' + j] = Object.assign({}, nx, { id: k + '-' + j }); else delete by[k + '-' + j]; }
      delete by[k + '-' + n];
      vids = vids.filter(x => x.k !== k).concat(Object.keys(by).filter(id => id.indexOf(k + '-') === 0).sort((x, y) => Number(x.split('-').pop()) - Number(y.split('-').pop())).map(id => by[id]));
      p[k] = Math.max(0, n - 1); if (k === 'er_post_n') p.er_post = n - 1 > 0;
      const uk = j => 'v_' + k + '_' + j;
      Object.keys(et).forEach(c => { et[c] = (et[c] || []).filter(x => x !== uk(i)).map(x => { const m = new RegExp('^v_' + k + '_(\\d+)$').exec(x); return m && Number(m[1]) > i ? uk(Number(m[1]) - 1) : x; }); });
    }
    p.editTasks = JSON.stringify(et);
    p.videos = JSON.stringify(vids); p.videos = JSON.stringify(videosEnsure_(p, []));   // nevek újraszámozása (az átnevezettek maradnak)
    p.updatedAt = now_(); p.updatedBy = u.name; p.mutationId = Utilities.getUuid();
    putRow_('projects', sh, p, row); dbFlush_();
  });
  try { dataBump_(); } catch (e) { }
  /* a pCloudon is törlődik (Ervin, 2026-12-14): a videó mappája (ha más kártya nem használja), különben csak a saját fájljai – a pCloud kukájába kerülnek, onnan visszaállíthatók */
  let pc = null; try { if (gone && pcTok_()) pc = pcVidDelete_(p, gone, parseVideos_(p.videos)); } catch (e) { pc = { err: String(e.message || e) }; Logger.log('pCloud törlés: ' + e); }
  logEvent_(u, 'Kártya törölve', p.name, nm + (pc && pc.done ? ' · pCloud: ' + pc.done : ''));
  return { project: projectView_(fullProject_(p), u), pc: pc };
}
function videoSet_(u, a) {
  a = a || {};
  APPR_NOTE_OK_ = false;
  const pid = str_(a.projectId, 64), vid = str_(a.id, 40), mgr = u.role === 'admin' || u.role === 'editor';
  const myAssignment = readAll_('crewAssign').filter(r => r.projectId === pid && r.crewId === u.crewId);
  const isCutter = myAssignment.some(r => r.role === 'Vágó');
  const isPhotographer = myAssignment.some(r => r.role === 'Fotós');
  if (!mgr && !isCutter && !isPhotographer) throw new Error('FORBIDDEN: Csak a kijelölt utómunka-felelős módosíthatja a kártyáját.');
  let p, changed = '';
  withLock_(() => {
    const sh = sheetFor_('projects'), row = findRow_(sh, pid); if (!row) throw new Error('A projekt nem található.');
    p = readRow_('projects', sh, row);
    const vids = parseVideos_(p.videos), v = vids.find(x => x.id === vid);
    /* a Kész projektben az ügyvezető kiveheti a videót a Jóváhagyva oszlopból (⚙️ – Ervin, 2026-12-09): a projekt ilyenkor újra megnyílik */
    const reopen = p.status === 'atadva' && u.role === 'admin' && !!v && v.st === 'jovahagyva' && a.st !== undefined && a.st !== 'jovahagyva';
    if ((p.status === 'atadva' && !reopen) || p.status === 'lemondva') throw new Error('A projekt már le van zárva.');
    if (!v) throw new Error('A videó nem található.');
    // A fotógaléria a fotók utómunkájához rendelt fotósé, a régebbi videószerkesztő-adatot is felülírja.
    const et = parseEditTasks_(p.editTasks), photoOwner = v.k === 'foto' && isPhotographer && (et[u.crewId] || []).includes('foto_db') ? u.crewId : '';
    if (!mgr && (v.k === 'foto' ? !photoOwner : !isCutter)) throw new Error('FORBIDDEN: A kártyát a kijelölt utómunka-felelős kezelheti.');
    if (v.editor && !readAll_('crewAssign').some(r => r.projectId === pid && r.crewId === v.editor)) v.editor = '';   /* a projektről levett vágó régi bejegyzése nem számít (pl. ne kapjon értesítést) */
    if (photoOwner && v.editor !== photoOwner) v.editor = photoOwner;
    const assignedEditor = v.k === 'foto' ? photoOwner : v.editor;
    if (a.editor !== undefined) {
      if (!mgr) throw new Error('FORBIDDEN: A vágót a projektvezető jelöli ki.');
      const ed = str_(a.editor, 64); if (ed && !readAll_('crew').some(c => c.id === ed)) throw new Error('Ismeretlen szakember.');
      v.editor = ed; if (ed) delete v.nl; changed += 'vágó: ' + ed;
    }
    if (a.pr !== undefined) { if (!mgr) throw new Error('FORBIDDEN: A prioritást a projektvezető állítja.'); const n = Number(a.pr); v.pr = [1, 2, 3].indexOf(n) >= 0 ? n : 0; changed += (changed ? ', ' : '') + 'prioritás: ' + (v.pr || '–'); }   // utómunka-prioritás: 1 (legsürgősebb) – 3
    if (a.nl !== undefined) { if (!mgr) throw new Error('FORBIDDEN: A vágót a projektvezető jelöli ki.'); if (a.nl) { v.nl = 1; v.editor = ''; } else delete v.nl; changed += (changed ? ', ' : '') + (a.nl ? 'vágó később' : 'vágó választható'); }
    if (a.bw !== undefined) { if (a.bw && v.st !== 'vagasra') throw new Error('Briefre csak az utómunka megkezdése előtt várhat a videó.'); if (a.bw) v.bw = 1; else delete v.bw; changed += (changed ? ', ' : '') + (a.bw ? 'briefre vár' : 'brief megérkezett'); }   // a vezető vagy a videó vágója jelöli (Ervin, 2026-12-15)
    if (a.name !== undefined) { if (!mgr) throw new Error('FORBIDDEN: A videó nevét a projektvezető módosíthatja.'); const nm = str_(a.name, 120).trim(); if (!nm) throw new Error('Adj nevet a videónak.'); v.name = nm; v.cn = 1; changed += (changed ? ', ' : '') + 'név: ' + nm; }   // a pCloud-mappa / fájl átnevezése külön hívásban (pcVidRename) – a felület azonnal utána kéri, és jelzi az eredményt
    if (a.link !== undefined && a.st === undefined) {   // új link (pl. lejárt / forgalmi limites pCloud-link helyett): a vezető vagy a videó vágója
      if (!mgr && !(assignedEditor && assignedEditor === u.crewId)) throw new Error('FORBIDDEN: A linket a vezető vagy a videó vágója cserélheti.');
      if (v.st !== 'vagas' && v.st !== 'ellen' && !mgr) throw new Error('Linket csak „Utómunka alatt” állapotban lehet beilleszteni (vagy belső ellenőrzésre küldéskor).');   // a vezető a hiányzó linket bármikor pótolhatja
      const ln = String(a.link || '').trim(); if (!/^https?:\/\/\S+$/i.test(ln)) throw new Error('Illeszd be a videó linkjét (https://…).');
      if (v.st === 'leadva' || v.st === 'jovahagyva') { v.link = str_(ln, 500); v.cm = (v.cm || []).concat([{ by: u.name, at: now_(), t: v.k === 'foto' ? '🔗 A fotók linkje cserélve (ugyanazok a fotók, új helyen).' : '🔗 A videó linkje cserélve (ugyanaz a változat, új helyen).', ts: '' }]).slice(-100); }   // pl. elfogyott a pCloud forgalmi kerete: nem új verzió, csak új hely
      else vidSetLink_(v, str_(ln, 500)); changed += (changed ? ', ' : '') + 'új link';
      if (v.st === 'ellen') v.cm = (v.cm || []).concat([{ by: u.name, at: now_(), t: '🔗 Új változat feltöltve (a link frissült).', ts: '' }]).slice(-100);   // belső ellenőrzés alatt cserélt link: az ellenőrző lássa a beszélgetésben
    }
    if (a.st !== undefined) {
      if (VIDEO_STATES_.indexOf(a.st) < 0) throw new Error('Ismeretlen állapot.');
      if ((v.pq === 'wait' || v.pq === 'sent') && a.st !== v.st && u.id !== 'client' && !QUOTE_SYS_) throw new Error('Ez a fizetős javítás árajánlatra vár – csak az árajánlat elfogadása után indulhat (az ügyvezető jelzi).');   /* 3. körtől: árajánlat nélkül senki nem mozdíthatja */
      if (v.st === 'jovahagyva' && a.st !== 'jovahagyva' && u.role !== 'admin') throw new Error('A jóváhagyott videót csak az ügyvezető veheti vissza.');
      if (v.st === 'jovahagyva' && a.st !== 'jovahagyva') { v.okAt = ''; v.okBy = '';   /* kivétel a Jóváhagyva oszlopból: a beszélgetésben is látszik */
        const lbl = { leadva: 'Jóváhagyásra vár', vagas: 'Utómunka alatt', modositas: 'Módosítást kér', ellen: 'Belső ellenőrzés', vagasra: 'Utómunkára vár' }[a.st] || a.st;
        v.cm = (v.cm || []).concat([{ by: u.name, at: now_(), t: '↩ Kivéve a Jóváhagyva oszlopból → ' + lbl, ts: '' }]).slice(-100); }
      { const PRE = ['vagasra', 'vagas', 'ellen', 'modositas'];   /* az első oszlopok között csak a videóhoz rendelt vágó mozgat; a vezető a belső ellenőrzésből visszaküldheti (javítandó) */
        /* az ügyvezető és a termelési vezető bárki kártyáját mozgathatja az utómunka oszlopai között (Ervin, 2026-12-04) */ }
      if (a.st === 'jovahagyva' && !v.link && !EXT_OK_ && !(a.link && /^https?:\/\/\S+$/i.test(String(a.link).trim()))) throw new Error('Jóváhagyottnak csak linkkel jelölhető a videó.');
      if (!mgr && !(a.st === 'vagasra' && v.st === 'vagas' && (!assignedEditor || assignedEditor === u.crewId)) && (['vagas', 'ellen'].indexOf(a.st) < 0 || v.st === 'jovahagyva' || v.st === 'leadva' || (assignedEditor && assignedEditor !== u.crewId))) throw new Error('FORBIDDEN: ezt az állapotot nem állíthatod be.');
      if (mgr && (a.st === 'modositas' || a.st === 'vagas') && a.fb) { const cliBy = a.cli === true ? 'Ügyfél (' + nick_(u.name, u.email) + ' rögzítette)' : u.name;   /* a vezető rögzíti az ügyfél (telefonon, e-mailben kért) módosítását: ügyfél-javításnak számít, nem belsőnek (Ervin, 2026-12-06) */
        v.fb = str_(a.fb, 6000); v.fbBy = cliBy; v.fbAt = now_(); v.cm = (v.cm || []).concat([{ by: cliBy, at: v.fbAt, t: '↩ ' + v.fb, ts: '' }]).slice(-100); if (u.id !== 'client') FB_MAIL_ = { v: v, by: cliBy }; }   /* az ügyfél kérésénél a vágó az új stílusú levelet kapja (clientDecide_) */   // visszadobás indokkal → a vágó e-mailt kap
      if (mgr && a.link !== undefined && /^https?:\/\/\S+$/i.test(String(a.link).trim())) vidSetLink_(v, str_(String(a.link).trim(), 500));   // e-mail nélküli áthelyezésnél is a videó linkje
      if (u.id !== 'client' && !a._quiet && v.editor && ((a.st === 'jovahagyva' && v.st !== 'jovahagyva') || (mgr && a.st === 'leadva' && v.st === 'ellen'))) OK_MAIL_ = { v: v, by: u.name, kind: a.st === 'jovahagyva' ? 'ok' : 'rv' };   /* a vágó értesítést kap: átment a belső ellenőrzésen / jóváhagyták (az ügyfél döntésénél a clientDecide_ küldi) */
      if (mgr && u.id !== 'client' && v.st === 'ellen' && (a.st === 'leadva' || a.st === 'jovahagyva') && a.apprNote) { const n = str_(a.apprNote, 6000).trim();   /* jóváhagyáskor írt megjegyzés: hozzászólásként is bekerül, és a vágó egyetlen levélben kapja meg (nem külön „Jóváhagyva” levélben) */
        if (n) { v.cm = (v.cm || []).concat([{ by: u.name, at: now_(), t: '✅ Jóváhagyva – megjegyzés: ' + n, ts: '' }]).slice(-100); APPR_NOTE_OK_ = true; if (OK_MAIL_ && OK_MAIL_.v === v) OK_MAIL_.note = n; } }
      if (OK_MAIL_ && OK_MAIL_.v === v && a._via === 'client') OK_MAIL_.via = 'client';
      if (a.st === 'jovahagyva' && v.st !== 'jovahagyva' && v.k !== 'foto') PC_PRUNE_.push([pid, v.id]);   /* végleges jóváhagyás: a korábbi verziók törlése a pCloudról (kukába) – Ervin, 2026-12-04 */
      if (a.st === 'jovahagyva' && v.st !== 'jovahagyva') { v.okAt = now_(); v.okBy = (u.id === 'client' || v.st === 'leadva') ? 'client' : 'team'; }   // a jóváhagyás időpontja; okBy: az ügyfél hagyta jóvá (a jóváhagyó oldalon, vagy az ügyfélnek elküldött videónál a vezető rögzítette) vagy belső jóváhagyás
      if (a.st === 'leadva' && v.st !== 'leadva') { v.seenAt = ''; v.seenLast = ''; v.seenN = 0; }   // újbóli leadás: a korábbi megnyitás már nem számít
      if (u.id !== 'client' && v.st === 'ellen' && (a.st === 'leadva' || a.st === 'jovahagyva') && !v.rvAt) v.rvAt = today_();   /* átment a belső ellenőrzésen – csak vágásos projektnél ennek a napja a kifizetés hónapja */
      if (a.st !== v.st && !a._quiet) VACT_.push({ from: v.st, to: a.st, name: v.name, k: v.k, vid: v.id, fb: str_(a.fb || '', 6000), cli: u.id === 'client' || a.cli === true, rvTo: a.st === 'ellen' ? String(a._rvTo || '') : '', sentBy: (function () { let b = ''; (v.cm || []).forEach(c => { if (/^(Ügyfélnek elküldve|Végleges anyagok elküldve)/.test(String(c && c.t || ''))) b = String(c.by || ''); }); return b; })() });   /* vezetői értesítés (lent, mentés után) */
      v.st = a.st; if (a.st === 'leadva') v.at = today_(); if (!v.editor && !mgr && v.k !== 'foto') v.editor = u.crewId; changed += (changed ? ', ' : '') + v.name + ': ' + a.st;
    }
    p.videos = JSON.stringify(vids);
    if (reopen && p.status === 'atadva') { p.prevStatus = 'atadva'; p.status = 'utomunka'; p.deliveredAt = '';   /* a Kész projekt újra megnyílik (lent: ha minden leadva, Jóváhagyásra vár lesz) */
      p.stepsDone = String(p.stepsDone || '').split(',').filter(x => x && ['leadva', 'jovahagyas', 'atadva'].indexOf(x) < 0).join(','); changed += (changed ? ', ' : '') + 'a projekt újra megnyílt'; }
    /* a helyszíni munka már lezajlott, és egy tétel már munkában / ellenőrzésen van (pl. a fotós leadta a fotókat): a projekt magától az Utómunka lépésbe kerül (Ervin, 2026-12-04) */
    if ((p.status === 'tervezes' || p.status === 'helyszin') && vids.some(x => ['vagas', 'ellen', 'leadva', 'jovahagyva'].indexOf(x.st) >= 0) && (function () { try { return projFieldOver_(p); } catch (e) { return false; } })()) {
      p.prevStatus = p.status; p.status = 'utomunka'; const sd0 = String(p.stepsDone || '').split(',').filter(String); ['tervezes', 'helyszin'].forEach(x => { if (sd0.indexOf(x) < 0) sd0.push(x); }); p.stepsDone = sd0.join(','); }
    const allDel = vids.length > 0 && vids.every(x => x.st === 'leadva' || x.st === 'jovahagyva');   // minden videó leadva → a projekt jóváhagyásra vár; ha újra nyitnak egyet, vissza az utómunkába
    if (p.status === 'utomunka' && allDel) { p.status = 'jovahagyas'; p.leadvaAt = p.leadvaAt || today_();
      const sd = String(p.stepsDone || '').split(',').filter(String); ['tervezes', 'helyszin', 'utomunka'].forEach(x => { if (sd.indexOf(x) < 0) sd.push(x); }); p.stepsDone = sd.join(','); }
    else if ((p.status === 'jovahagyas' || p.status === 'leadva') && vids.length && !allDel) { p.status = 'utomunka'; p.leadvaAt = ''; }
    if (vids.length && vids.every(x => x.st === 'jovahagyva') && ['utomunka', 'leadva', 'jovahagyas'].indexOf(p.status) >= 0 && (p.siteOk || p.eventType === 'Videóvágás')) {   // az utolsó tételt is jóváhagyták: a projekt automatikusan „Kész”
      p.status = 'atadva'; p.deliveredAt = p.deliveredAt || today_(); p.leadvaAt = p.leadvaAt || today_();
      const sd = String(p.stepsDone || '').split(',').filter(String); ['tervezes', 'helyszin', 'utomunka', 'leadva', 'jovahagyas', 'atadva'].forEach(x => { if (sd.indexOf(x) < 0) sd.push(x); }); p.stepsDone = sd.join(',');
      SALES_DONE_ = pid; changed += (changed ? ', ' : '') + 'minden tétel jóváhagyva → a projekt kész'; }
    p.updatedAt = now_(); p.updatedBy = u.name; p.mutationId = Utilities.getUuid();
    putRow_('projects', sh, p, row); dataBump_(); dbFlush_();
  });
  { const L = PC_PRUNE_.splice(0); L.forEach(x => { try { pcPruneQueue_(x[0], x[1]); } catch (e) { Logger.log('Régi verziók törlése: ' + e); } }); }
  logEvent_(u, 'Videó állapota', p.name, changed);
  { const L = VACT_.splice(0); if (L.length) { try { vidActNotify_(u, pid, p, L); } catch (e) { Logger.log('Videó-esemény értesítés: ' + e); } } }
  if (SALES_DONE_) { const sd = SALES_DONE_; SALES_DONE_ = null; salesNotify_(sd, 'done'); }   // automatikus lezárás: az értékesítő értesül az átadásról
  if (OK_MAIL_) { const om = OK_MAIL_; OK_MAIL_ = null; try { const c = readAll_('crew').find(x => x.id === om.v.editor), em = c && String(c.email || '').trim();
    if (em && em.toLowerCase() !== String(u.email || '').toLowerCase()) { const url = appUrl_() + '#p=' + pid + '&v=' + encodeURIComponent(om.v.id), first = nick_(c.name, c.email), ok = om.kind === 'ok', fwd = !ok && om.via === 'client';
      /* EGY levél (Ervin, 2026-11-26): jóváhagyás + (ha volt) a megjegyzés és az időkódos észrevételek; ügyfélnek küldésnél a tárgy „Ügyfélnek továbbküldve: …” */
      const head = ok ? 'Jó hír: a videót jóváhagyták' : fwd ? '✅ ' + om.by + ' jóváhagyta, és továbbküldte az ügyfélnek jóváhagyásra' : '✅ ' + om.by + ' jóváhagyta – az ügyfél jóváhagyására vár';
      const subj = (ok ? '✅ Jóváhagyva: ' : fwd ? 'Ügyfélnek továbbküldve: ' : '✅ Jóváhagyva: ') + vShort_(om.v.name) + ' · ' + p.name, nt = om.note ? pinStrip_(om.note) : '', vn = vShort_(om.v.name) !== om.v.name ? om.v.name : '';
      const ntH = escapeHtml_(nt).replace(/\[(\d{1,3}:\d{2}(?:[–-]\d{1,3}:\d{2})?)\]/g, '<b>[$1]</b>').replace(/\n/g, '<br>'), tail = ok ? 'Köszönjük a munkádat!' : 'Ha az ügyfél módosítást kér, értesítünk.';
      gmailSend_(em, subj, 'Kedves ' + first + '!\n\n' + head + (vn ? '\n' + vn : '') + (nt ? '\n\nMegjegyzés:\n' + nt : '') + '\n\n' + tail + '\n\n' + url,
        { htmlBody: '<p>Kedves ' + escapeHtml_(first) + '!</p><div style="padding:10px 12px;background:#eaf7ef;border-left:4px solid #2e9e62;margin:0 0 14px"><b>' + escapeHtml_(head) + '</b>' + (vn ? '<br>' + escapeHtml_(vn) : '') + (nt ? '<div style="margin-top:8px"><span style="font-size:12px;color:#5f6b76">Megjegyzés:</span><br>' + ntH + '</div>' : '') + '</div><p>' + tail + '</p><p><a href="' + escapeHtml_(url) + '">A videó megnyitása</a></p>', name: 'Lumos Motion Projekttervező' }); } } catch (e) { Logger.log('Vágói értesítés: ' + e); } }
  if (FB_MAIL_) { const fm = FB_MAIL_; FB_MAIL_ = null; try { const c = readAll_('crew').find(x => x.id === fm.v.editor), em = c && String(c.email || '').trim();
    /* a saját kérésedről nem kapsz értesítést (Ervin, 2026-12-15: ő a vágó és ő rögzítette az ügyfél kérését → magának szólt a csengő) */
    if (em && /@/.test(em) && em.toLowerCase() !== String(u.email || '').trim().toLowerCase()) { const url = appUrl_() + '#p=' + pid + '&v=' + encodeURIComponent(fm.v.id), first = nick_(c.name, c.email);
      const cliRec = /^Ügyfél \(/.test(String(fm.by || '')), whoT = cliRec ? 'Az ügyfél módosítást kér (' + nick_(u.name, u.email) + ' rögzítette)' : fm.by + ' átnézte, és módosítást kér', whoH = cliRec ? '<b>Az ügyfél módosítást kér</b> (' + escapeHtml_(nick_(u.name, u.email)) + ' rögzítette)' : '<b>' + escapeHtml_(fm.by) + '</b> átnézte, és módosítást kér';
      gmailSend_(em, 'Kérlek, javítsd: ' + vShort_(fm.v.name) + ' · ' + p.name, 'Kedves ' + first + '!\n\n' + whoT + (vShort_(fm.v.name) !== fm.v.name ? ': ' + fm.v.name : '.') + (fm.v.fb ? '\n\n' + pinStrip_(fm.v.fb) : '') + '\n\n' + url,
        { htmlBody: '<p>Kedves ' + escapeHtml_(first) + '!</p><p>' + whoH + (vShort_(fm.v.name) !== fm.v.name ? ': <b>' + escapeHtml_(fm.v.name) + '</b>' : '.') + '</p>' + (fm.v.fb ? '<p style="padding:10px 12px;background:#fff4f2;border-left:4px solid #d93025">' + mdMail_(pinStrip_(fm.v.fb)) + '</p>' : '') + '<p><a href="' + escapeHtml_(url) + '">A videó megnyitása</a></p>', name: 'Lumos Motion Projekttervező', __nk: 'vidMod' }); } } catch (e) { Logger.log('Visszadobás e-mail hiba: ' + e); } }
  try { if (a.link !== undefined && typeof pvKick_ === 'function' && pvIsPcloud_(a.link)) pvKick_('link'); } catch (e) { }   // új pCloud-link: könnyített ügyfél-előnézet (78_elonezet)
  return Object.assign({ project: projectView_(fullProject_(p), u) }, APPR_NOTE_OK_ ? { apprNote: true } : {});
}
function projectView_(p, u) {
  const q = Object.assign({}, p);
  const role = u && u.role;
  if (role === 'crew' && q.lead !== u.crewId) {   // szakember: kapcsolattartóként a projektvezetőt látja (a projektvezető az ügyfélét)
    const m = CREW_MAP_CACHE_ || (CREW_MAP_CACHE_ = byId_(readAll_('crew'))), l = m[q.lead];
    q.contactName = l ? l.name + ' (projektvezető)' : ''; q.contactPhone = l ? String(l.phone || '') : ''; q.contactEmail = l ? String(l.email || '') : '';
  }
  // személyes jegyzetek: a szakember csak a sajátját kapja meg
  const notes = parseNotes_(q.crewNotes);
  q.crewNotes = role === 'crew' ? (u.crewId && notes[u.crewId] ? { [u.crewId]: notes[u.crewId] } : {}) : notes;
  q.crewDays = parseCrewDays_(q.crewDays);
  q.deliveryLinks = parseLinks_(q.deliveryLinks);
  q.videos = parseVideos_(q.videos);
  if (role !== 'admin' && role !== 'editor') q.videos = q.videos.map(x => x.cl ? Object.assign({}, x, { cl: '', clX: 0 }) : x);   // az ügyfél jóváhagyó linkje csak a vezetőknek
  if (role === 'crew') {
    const et = parseEditTasks_(q.editTasks), photoMine = u.crewId && (et[u.crewId] || []).includes('foto_db') &&
      (q.crew || []).some(a => a.crewId === u.crewId && a.role === 'Fotós');
    q.videos = q.videos.filter(x => u.crewId && (x.k === 'foto' ? photoMine : x.editor === u.crewId)).map(x => Object.assign({}, x, { seenAt: '', seenLast: '', seenN: 0, cm: (x.cm || []).filter(c => !/^👁️ Megnyitotta a jóváhagyó oldalt/.test(String(c.t || ''))).map(c => Object.assign({}, c, { t: /^(Ügyfélnek elküldve|TESZT: az ügyfélnek)/.test(String(c.t || '')) ? (/véglegesként, jóváhagyás nélkül/.test(String(c.t || '')) ? 'Továbbküldve az ügyfélnek véglegesként' : 'Továbbküldve jóváhagyásra') : String(c.t || '').replace(/\s*\([^()]*@[^()]*\)/g, '').replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '…') })) }));   // a vágó nem látja az ügyfél e-mail címét   // a vágó csak a saját videóit látja
  }
  q.editTasks = parseEditTasks_(q.editTasks);
  { const inv = parseInvites_(q.invites); try { invPostFix_(q, inv, q.crew || [], ''); } catch (e) { }   /* lezajlott helyszíni munka: nincs függő meghívás (utólagos javítás) */   // meghívások: a vezetők mindet látják; a szakember csak a sajátját, és csak azokat a munkatársakat, akik elfogadták (vagy nem kaptak meghívást)
    if (role === 'crew') { const use = Object.keys(inv).some(k => inv[k] && inv[k].via !== 'self' && inv[k].via !== 'post');   /* a vezető saját (automatikusan elfogadott) beosztása nem teszi a régi projektet meghívásossá */ q.invUse = use; q.invites = u.crewId && inv[u.crewId] ? { [u.crewId]: inv[u.crewId] } : {}; if (Array.isArray(q.crew)) q.crew = q.crew.filter(a => a.crewId === u.crewId || (use ? !!(inv[a.crewId] && inv[a.crewId].st === 'yes') : true)); }   // meghívásos projektnél csak az elfogadott munkatársak látszanak
    else q.invites = inv; }
  q.recRooms = parseRooms_(q.recRooms);
  q.rentals = parseRentals_(q.rentals).map(r => role === 'crew' ? { id: r.id, crewId: r.crewId, name: r.name, company: r.company, own: r.own } : r);
  if (!q.status || q.status === 'egyeztetes') q.status = 'tervezes';   // az „Egyeztetés” lépés megszűnt: a tervezés az első
  if (role === 'admin') { const v = Number(q.quotePrice); q.projectValue = q.quotePrice === '' || q.quotePrice == null || !isFinite(v) ? null : v; q.extras = parseExtras_(q.extras); } else delete q.extras;
  delete q.quotePrice;
  if (role === 'admin' || role === 'editor') q.fees = parseFees_(q.fees);
  else { const mine = role === 'crew' && u.crewId ? parseFees_(q.fees).find(f => f.crewId === u.crewId) : null; if (mine && mine.amount && !((parseInvites_(q.invites)[u.crewId] || {}).pre)) q.myFee = { amount: mine.amount, dayAmounts: mine.dayAmounts };   /* előfoglalásnál még nincs díj */ delete q.fees; }   // a szakember csak a saját díját látja
  // díjcsökkentések: vezetők mindet, a szakember csak a saját, jóváhagyott tételeit látja
  const pens = parsePen_(q.penalties);
  q.penalties = role === 'crew' ? pens.filter(x => x.crewId === u.crewId && x.status === 'approved').map(x => Object.assign({}, x, { copyEmail: '' })) : (role === 'admin' || role === 'editor' ? pens : []);
  // termelői keret: az ügyvezető a beállítást (% vagy Ft) látja, a termelési vezető csak a kiszámolt forintösszeget
  const mode = q.budgetMode === 'pct' ? 'pct' : q.budgetMode === 'ft' ? 'ft' : '', bv = Number(q.budgetVal);
  const val = Number(p.quotePrice);
  const budgetFt = !mode || q.budgetVal === '' || q.budgetVal == null || !isFinite(bv) ? null
    : mode === 'pct' ? (isFinite(val) && val > 0 ? Math.round(prodBase_(p) * bv / 100) : null) : Math.round(bv);
  if (role === 'admin') { q.budgetMode = mode; q.budgetVal = mode && isFinite(bv) && q.budgetVal !== '' ? bv : null; q.budgetFt = budgetFt; }
  else { delete q.budgetMode; delete q.budgetVal; if (role === 'editor') q.budgetFt = budgetFt; }
  if (role === 'admin' || role === 'editor') q.crewFinal = parseCrewFinal_(q.crewFinal); else delete q.crewFinal;
  { let ef = null; try { ef = q.eqFinal ? JSON.parse(q.eqFinal) : null; } catch (e) {} q.eqFinal = role === 'admin' || role === 'editor' ? ef : null; }
  if (role === 'crew') { delete q.client; delete q.clientTax; delete q.clientAddress; }   // a szakember nem látja az ügyfelet
  { const fl = vidFlowOf_(p); q.vidFlow = role === 'admin' || role === 'editor' ? fl : Object.assign({ ni: fl.ni, nc: fl.nc }, fl.ext ? { ext: true } : {}, fl.rv ? { rv: fl.rv } : {}); }   // a projektfelelős neve a vágónak is látszik (neki küldi)   // jóváhagyás nélküli átadás: a szakember csak a kapcsolókat kapja (címzett nélkül)
  if (role === 'admin' || role === 'editor') q.rawHand = rawOf_(p); else delete q.rawHand;   // nyersanyag átadása: csak a vezetők (ügyfélcím, jelszó)
  if (role !== 'admin') delete q.payStatus;   // a fizetési állapotot csak az ügyvezető látja
  const request = parseBudgetRequest_(q.budgetRequest);
  if (role === 'admin' || role === 'editor') q.budgetRequest = request;
  else delete q.budgetRequest;
  return q;
}

function fullProject_(p) {
  const q = Object.assign({}, p);
  q.crew = readAll_('crewAssign').filter(r => r.projectId === p.id).map(r => ({ crewId: r.crewId, role: r.role }));
  q.equipment = readAll_('eqAssign').filter(r => r.projectId === p.id).map(r => ({ itemId: r.itemId, qty: r.qty || 1, crewId: r.crewId || '' }));
  delete q.mutationId;
  return q;
}

/* ===================== CSAPAT VÉGLEGESÍTÉSE ===================== */
/* A beosztott stáb csak a „Csapat véglegesítése” gombra kerül be a projekt naptár-eseményébe vendégként.
   Ekkor minden tag e-mailt kap az appból, és a Google Naptár is értesíti (ha a Calendar speciális szolgáltatás be van kapcsolva). */
function parseCrewFinal_(raw) {
  let x = raw; if (typeof raw === 'string') { try { x = JSON.parse(raw || 'null'); } catch (e) { return null; } }
  if (!x || !x.at || !Array.isArray(x.ids)) return null;
  const sigs = {}; if (x.sigs && typeof x.sigs === 'object') Object.keys(x.sigs).forEach(k => { sigs[str_(k, 64)] = str_(x.sigs[k], 2000); });
  return { at: str_(x.at, 30), by: str_(x.by, 120), ids: x.ids.map(i => str_(i, 64)).filter(Boolean), notified: Array.isArray(x.notified) ? x.notified.map(n => str_(n, 120)) : [], sentTo: Array.isArray(x.sentTo) ? x.sentTo.slice(0, 60).map(o => ({ name: str_(o && o.name, 120), email: str_(o && o.email, 160) })) : [], sigs: sigs };
}
/* Egy tag „lenyomata”: szerepek, eszközök, bérelt/saját eszközök, napok. Ha változik, újra értesítjük.
   Ugyanez a számítás fut a felületen is (core.js: crewSig), hogy a „módosult” jelzés egyezzen. */
function sigCore_(s) { const a = String(s || '').split('|'); return (a[0] || '') + '|' + (a[3] || ''); }
function crewSig_(p, cid) {
  const roles = (p.lead === cid ? ['Projektvezető'] : []).concat((p.crew || []).filter(a => a.crewId === cid).map(a => a.role)).sort();
  const eq = (p.equipment || []).filter(e => (e.crewId || '') === cid).map(e => e.itemId + 'x' + (Number(e.qty) || 1)).sort();
  const rent = parseRentals_(p.rentals).filter(r => (r.crewId || '') === cid).map(r => r.name).sort();
  const days = (parseCrewDays_(p.crewDays)[cid] || []).slice().sort();
  return roles.join('+') + '|' + eq.join(',') + '|' + rent.join(',') + '|' + days.join(',');
}
function crewMembers_(p) {
  const crewMap = byId_(readAll_('crew')), roles = {};
  if (p.lead && crewMap[p.lead]) roles[p.lead] = ['Projektvezető'];
  (p.crew || []).forEach(c => { if (crewMap[c.crewId] && c.role !== 'Értékesítő') (roles[c.crewId] = roles[c.crewId] || []).push(c.role); });   /* az értékesítő nem kap beosztásos levelet / naptármeghívót */
  const days = parseCrewDays_(p.crewDays);
  return Object.keys(roles).map(id => ({ id: id, name: crewMap[id].name, phone: crewMap[id].phone || '', email: String(crewMap[id].email || '').trim().toLowerCase(), roles: roles[id], days: days[id] || [] }));
}
/* ===== E-mail kapcsoló: amíg nincs bekapcsolva (Beállítások → E-mail értesítések), az app SEMMILYEN e-mailt nem küld:
   sem a szakembereknek, sem az ügyfeleknek (számlázz.hu), sem naptár-meghívót. Alapértelmezés: kikapcsolva. */
const MAIL_ON_PROPERTY = 'LUMOS_PM_MAIL_ON';
/* E-mail értesítések: főkapcsoló + típusonként külön kapcsoló (alapból mind be, ha a főkapcsoló be van kapcsolva) */
const MAIL_CATS_PROPERTY = 'LUMOS_PM_MAIL_CATS';
const MAIL_CATS_ = ['assign', 'calendar', 'eqlist', 'penalty', 'penAdmin', 'invoice', 'invite', 'payStatement', 'dealNext'];
function mailCats_() { let o = {}; try { o = JSON.parse(PropertiesService.getScriptProperties().getProperty(MAIL_CATS_PROPERTY) || '{}') || {}; } catch (e) { o = {}; } const out = {}; MAIL_CATS_.forEach(k => { out[k] = o[k] !== false; }); return out; }
const MAIL_CC_PROPERTY = 'LUMOS_PM_MAIL_CC';
const MAIL_CC_DEFAULT_ = { assign: [], eqlist: ['actor'], penalty: [], penAdmin: [], payStatement: [] };   // másolat (CC): admin = ügyvezetők, editor = termelési vezetők, actor = aki a műveletet végzi
function mailCc_() { let o = {}; try { o = JSON.parse(PropertiesService.getScriptProperties().getProperty(MAIL_CC_PROPERTY) || '{}') || {}; } catch (e) { o = {}; }
  const out = {}; Object.keys(MAIL_CC_DEFAULT_).forEach(k => { out[k] = Array.isArray(o[k]) ? o[k].filter(x => ['admin', 'editor', 'actor'].indexOf(x) >= 0) : MAIL_CC_DEFAULT_[k].slice(); }); return out; }
function mailCcList_(cat, actor) {
  const want = mailCc_()[cat] || []; if (!want.length) return [];
  const out = []; if (want.indexOf('actor') >= 0 && actor) out.push(String(actor).toLowerCase());
  try { loadUsers_().forEach(x => { if (!x.disabled && x.email && want.indexOf(x.role) >= 0) out.push(String(x.email).toLowerCase()); }); } catch (e) { }
  return out.filter((m, i) => out.indexOf(m) === i);
}
function mailOn_(cat) { try { if (PropertiesService.getScriptProperties().getProperty(MAIL_ON_PROPERTY) !== '1') return false; return !cat || mailCats_()[cat] !== false; } catch (e) { return false; } }
/* A szakember saját értesítési beállításai (Stáb lap „notify” oszlop, JSON): e-mail és appon belüli értesítések típusonként ki-be kapcsolhatók. */
const NOTIFY_KEYS_ = ['assign', 'eqlist', 'penalty', 'vidOk', 'vidMod', 'vidCm', 'appSent', 'appOk', 'appToast'];
const SALES_NOTIFY_KEYS_ = ['salePay', 'saleDone', 'appPay', 'appToast'];   // értékesítő: kifizetés érkezett, projekt átadva (e-mail), kifizetés a csengőben, felugró értesítés
function salesNotifyOf_(us) { const n = (us && us.notify) || {}; const o = {}; SALES_NOTIFY_KEYS_.forEach(k => { o[k] = n[k] !== false; }); return o; }
function crewNotifyOf_(c) { let n = {}; try { n = JSON.parse(String((c && c.notify) || '{}')) || {}; } catch (e) { n = {}; } const o = {}; NOTIFY_KEYS_.forEach(k => { o[k] = n[k] !== false; }); return o; }
function crewNotifyOk_(to, key) { try { const em = String(to || '').trim().toLowerCase(); if (!em || em.indexOf(',') >= 0) return true; const c = readAll_('crew').find(x => String(x.email || '').trim().toLowerCase() === em); return !c || crewNotifyOf_(c)[key] !== false; } catch (e) { return true; } }
/* ===== Értesítési beállítások – egységes, csatornánként (Ervin, 2026-11-30; mint a HubSpotban) =====
   Kategória (miről) × csatorna (📧 e-mail, 📲 telefon, 🔔 az appban). Mindenkinek a saját beállítása, az e-mail-címéhez kötve
   (Script Properties: NTF:<email> – csak a kikapcsolt tételek). Alapból minden be van kapcsolva. A régi (csak e-mail) kapcsolók
   kikapcsolt állapota is érvényes marad. A kategóriát a levél tárgyából / típusából ismerjük fel – így minden meglévő levélre működik. */
const NTF_KEYS_ = ['assign', 'eqlist', 'penalty', 'vidMod', 'vidOk', 'vidCm', 'vidIns', 'vidSent', 'rev', 'cliDec', 'vidAct', 'quote', 'crewResp', 'salePay', 'dealNext', 'payIn', 'gReview', 'timeoff'];
const NTF_MAIL_LEGACY_ = { assign: 'assign', eqlist: 'eqlist', penalty: 'penalty', vidOk: 'vidOk', vidMod: 'vidMod', vidCm: 'vidCm', salePay: 'salePay' };
const NTF_APP_LEGACY_ = { vidSent: 'appSent', vidOk: 'appOk', salePay: 'appPay' };
/* azoknál, ahol az e-mail / telefon új lehetőség, alapból ki van kapcsolva (ne érjen meglepetés) */
const NTF_DEF_OFF_ = { payIn: { m: 1, p: 1 }, gReview: { m: 1, p: 1 }, vidAct: { m: 1, p: 1 } };
/* a csengő („az appban”) ezeknél a szerveren gyűlik (a többit – ellenőrzésre vár, a videóid útja, kifizetés, értékelés – az app maga számolja) */
const NTF_FEED_KEYS_ = ['timeoff', 'assign', 'eqlist', 'crewResp', 'cliDec', 'vidAct', 'quote', 'vidMod', 'vidCm', 'vidIns', 'penalty', 'dealNext'];
function ntfFeedAdd_(emails, key, subject, text, opts) {
  if (!emails.length || NTF_FEED_KEYS_.indexOf(key) < 0) return;
  const d = ntfDigest_(subject, text, opts), it = { id: Utilities.getUuid().slice(0, 12), k: key, t: String(subject || '').replace(/^\[TESZT[^\]]*\]\s*/, '').slice(0, 140), b: d.body.slice(0, 200), u: d.url, at: now_() };
  withLock_(() => { const P = PropertiesService.getScriptProperties();
    emails.forEach(em => { const k = 'NTFF:' + em; let L = []; try { L = JSON.parse(P.getProperty(k) || '[]') || []; } catch (e) {}
      if (L.some(x => x.t === it.t && x.b === it.b && String(x.at).slice(0, 15) === String(it.at).slice(0, 15))) return;   // ugyanaz ne kerüljön be kétszer
      L.unshift(it); P.setProperty(k, JSON.stringify(L.slice(0, 30))); }); }); }
function ntfFeed_(email) { try { const lim = Utilities.formatDate(new Date(Date.now() - 21 * 864e5), SHEET_TZ, 'yyyy-MM-dd'); return (JSON.parse(PropertiesService.getScriptProperties().getProperty('NTFF:' + String(email || '').trim().toLowerCase()) || '[]') || []).filter(x => String(x.at).slice(0, 10) >= lim); } catch (e) { return []; } }
function ntfKey_(subject, cat) {
  const s = String(subject || '').replace(/^\[TESZT[^\]]*\]\s*/, '');
  if (cat === 'eqlist') return 'eqlist'; if (cat === 'penalty') return 'penalty'; if (cat === 'payStatement' || cat === 'invite' || cat === 'invoice' || cat === 'penAdmin') return '';
  if (/^🎬 /.test(s)) return 'vidAct';
  if (/^[^:]{1,60} (jóváhagyta|módosítást kér): /.test(s)) return 'cliDec';   // ügyfél döntése: „Enikő módosítást kér: Short videó 3” (2026-12-15)
  if (/^[^:]{1,60} fizetős javítást kér: /.test(s)) return 'quote';
  if (/ [✓✎] (Jóváhagyva|Módosítást kér)( · |$)/.test(s)) return 'cliDec';   // régi formátum: „Interjú ✓ Jóváhagyva · Andi” (2026-12-09) – a videó neve elöl áll, ezért ez előbb jön
  if (/ 💰 Fizetős javítást kér( · |$)/.test(s)) return 'quote';
  if (/^Jóváhagyásra vár:/.test(s)) return 'rev';
  if (/^Kérlek, javítsd:/.test(s)) return 'vidMod';
  if (/^✅ Jóváhagyva:/.test(s)) return 'vidOk';
  if (/^Ügyfélnek továbbküldve/.test(s)) return 'vidSent';
  if (/Fizetős|árajánlat/i.test(s)) return 'quote';
  if (/^(Jóváhagyta|Módosítást kér):/.test(s)) return 'cliDec';
  if (/instrukció/i.test(s)) return 'vidIns';
  if (/^Hozzászólás/.test(s)) return 'vidCm';
  if (/^(Kifizetés érkezett|Átadva):/.test(s)) return 'salePay';
  if (/^📅 Mai teendők/.test(s)) return 'dealNext';
  if (/^💰 Beérkezett kifizetés/.test(s)) return 'payIn';
  if (/^⭐ Új Google-értékelés/.test(s)) return 'gReview';
  if (/^(🌴 Szabadság|🚫 Nem ér rá|🚫 Elfoglalt|🚫 Foglalt)/.test(s)) return 'timeoff';
  if (/vállalta|visszamond|véglegesítsd|a naptárban|szabadon tart|más ajánlatot|Előfoglalás megszűnt ·/i.test(s)) return 'crewResp';
  if (cat === 'assign' || /beosztás|meghív|Előfoglalás|Lekerültél|Lemondva|Fogadd el|feladatod|Változás a projektben|^Véglegesítve:|^Elmarad:/i.test(s)) return 'assign';
  return ''; }
function ntfPrefs_(email) {
  const em = String(email || '').trim().toLowerCase(), out = {}; if (!em) return out;
  Object.keys(NTF_DEF_OFF_).forEach(k => { out[k] = {}; Object.keys(NTF_DEF_OFF_[k]).forEach(c => { out[k][c] = false; }); });
  try { const legacy = {}; const c = readAll_('crew').find(x => String(x.email || '').trim().toLowerCase() === em); if (c) Object.assign(legacy, crewNotifyOf_(c));
    const us = loadUsers_().find(x => String(x.email || '').trim().toLowerCase() === em); if (us && us.notify) Object.keys(us.notify).forEach(k => { if (us.notify[k] === false) legacy[k] = false; });
    Object.keys(NTF_MAIL_LEGACY_).forEach(k => { if (legacy[NTF_MAIL_LEGACY_[k]] === false) (out[k] = out[k] || {}).m = false; });
    Object.keys(NTF_APP_LEGACY_).forEach(k => { if (legacy[NTF_APP_LEGACY_[k]] === false) (out[k] = out[k] || {}).a = false; });
    if (legacy.appToast === false) out.toast = { a: false }; } catch (e) {}
  try { const st = JSON.parse(PropertiesService.getScriptProperties().getProperty('NTF:' + em) || '{}') || {};
    Object.keys(st).forEach(k => { out[k] = Object.assign(out[k] || {}, st[k]); }); } catch (e) {}
  return out; }
function ntfOn_(email, key, ch) { if (!key) return true; const p = ntfPrefs_(email)[key]; return !(p && p[ch] === false); }
/** saját beállítások: lekérés, ill. egy kapcsoló átállítása. a: {key, ch: 'm'|'p'|'a', on} */
function ntfMine_(u, a) {
  const em = String(u && u.email || '').trim().toLowerCase(); if (!/@/.test(em)) throw new Error('A fiókodhoz nincs e-mail-cím.');
  if (a && a.key != null) {
    if (u.realRole) throw new Error('Előnézetben csak megnézni lehet – a beállítást a felhasználó maga módosíthatja.');
    const key = String(a.key), ch = String(a.ch || ''), on = !!a.on;
    if ((NTF_KEYS_.indexOf(key) < 0 && key !== 'toast') || ['m', 'p', 'a'].indexOf(ch) < 0) throw new Error('Ismeretlen értesítéstípus.');
    withLock_(() => { const P = PropertiesService.getScriptProperties(), k = 'NTF:' + em; let st = {}; try { st = JSON.parse(P.getProperty(k) || '{}') || {}; } catch (e) {}
      const dOff = !!(NTF_DEF_OFF_[key] && NTF_DEF_OFF_[key][ch]); st[key] = st[key] || {}; if (on === !dOff) delete st[key][ch]; else st[key][ch] = on; if (!Object.keys(st[key]).length) delete st[key]; P.setProperty(k, JSON.stringify(st)); });
    /* a régi kapcsolók is igazodnak (a csengő és a régebbi részek ezeket olvassák) */
    const lk = ch === 'm' ? NTF_MAIL_LEGACY_[key] : ch === 'a' ? (key === 'toast' ? 'appToast' : NTF_APP_LEGACY_[key]) : '';
    if (lk) { try { if (u.role === 'sales' ? SALES_NOTIFY_KEYS_.indexOf(lk) >= 0 : (u.crewId && NOTIFY_KEYS_.indexOf(lk) >= 0)) myNotify_(u, { key: lk, on: on }); } catch (e) { Logger.log('ntf legacy: ' + e); } }
    try { logEvent_(u, 'Értesítési beállítás', key + '/' + ch, on ? 'be' : 'ki'); } catch (e) {} }
  let legacy = null; try { legacy = u.role === 'sales' ? salesNotifyOf_(loadUsers_().find(x => x.id === u.id)) : u.crewId ? crewNotifyOf_(readAll_('crew').find(x => x.id === u.crewId)) : null; } catch (e) {}
  return { prefs: ntfPrefs_(em), notify: legacy, feed: ntfFeed_(em) }; }
/** Saját értesítési beállítások lekérése / módosítása (a bejelentkezett szakember). a: {key, on} – kulcs nélkül csak lekérés. */
function myNotify_(u, a) {
  if (u.role === 'sales') { const key = a && a.key; if (key != null && SALES_NOTIFY_KEYS_.indexOf(key) < 0) throw new Error('Ismeretlen értesítéstípus.');
    if (key == null) return { notify: salesNotifyOf_(loadUsers_().find(x => x.id === u.id)) };
    if (u.realRole) throw new Error('Értékesítő nézetben csak megnézni lehet – a beállítást az értékesítő maga módosíthatja.');
    let out; withLock_(() => { const us = loadUsers_(), me = us.find(x => x.id === u.id); if (!me) throw new Error('A felhasználó nem található.'); const n = salesNotifyOf_(me); n[key] = !!a.on; const st = {}; SALES_NOTIFY_KEYS_.forEach(k => { if (n[k] === false) st[k] = false; }); me.notify = st; saveUsers_(us); out = n; });
    return { notify: out }; }
  if (!u.crewId) throw new Error('Ehhez a fiókhoz nem tartozik szakember a stáblistában.');
  const key = a && a.key; if (key != null && NOTIFY_KEYS_.indexOf(key) < 0) throw new Error('Ismeretlen értesítéstípus.');
  let out;
  if (key != null && u.realRole) throw new Error('Szakember nézetben csak megnézni lehet – a beállítást a szakember maga módosíthatja.');
  if (key == null) { out = crewNotifyOf_(readAll_('crew').find(x => x.id === u.crewId)); return { notify: out }; }
  withLock_(() => { const sh = sheetFor_('crew'), row = findRow_(sh, u.crewId); if (!row) throw new Error('A szakember nem található.'); const c = readRow_('crew', sh, row);
    const n = crewNotifyOf_(c); n[key] = !!a.on; const st = {}; NOTIFY_KEYS_.forEach(k => { if (n[k] === false) st[k] = false; }); c.notify = JSON.stringify(st); putRow_('crew', sh, c, row); dbFlush_(); out = n; });
  return { notify: out };
}
/** Videó állapotváltozása → az ügyvezető értesítése (a termelési vezető nem – Ervin, 2026-12-17) – aki a műveletet végezte, az nem kap.
 *  (Ervin, 2026-12-17: „legyen értesítés, ha valaki elfogadta a videót, javítást kér, módosítást kér, visszadobta…”) Alapból csak a csengőben (az appban). */
function vidActNotify_(u, pid, p, L) {
  const me = String(u && u.email || '').trim().toLowerCase(), pn = sval_(p && p.name) || '', who = u && u.id === 'client' ? String(u.name || '') : nick_(u.name, u.email);
  const mg = loadUsers_().filter(x => x && x.role === 'admin' && !x.disabled && /@/.test(String(x.email || '')) && String(x.email).trim().toLowerCase() !== me);
  if (!mg.length) return;
  L.forEach(e => { const f = e.from, t = e.to, foto = e.k === 'foto', nm = vShort_(e.name) || e.name;
    let what = '';
    if (t === 'jovahagyva') what = e.cli ? '✅ Az ügyfél jóváhagyta' : '✅ Jóváhagyva';
    else if (t === 'leadva' && f === 'ellen') what = '📤 Belső ellenőrzésen átment, az ügyfélnek elküldve';
    else if (t === 'leadva') what = '📤 Elküldve az ügyfélnek jóváhagyásra';
    else if (t === 'ellen') what = '🔍 Belső ellenőrzésre küldve';
    else if ((t === 'vagas' || t === 'modositas') && f === 'ellen') what = '↩️ Visszadobva a belső ellenőrzésből – javítás kell';
    else if ((t === 'vagas' || t === 'modositas') && (f === 'leadva' || e.cli)) what = '✎ Módosítást kér' + (e.cli ? ' az ügyfél' : '');
    else if (f === 'jovahagyva') what = '↩️ Kivéve a Jóváhagyva oszlopból';
    else if (t === 'vagas') what = '✂️ Utómunka elkezdve';
    else if (t === 'vagasra') what = '⏸ Visszatéve: utómunkára vár';
    if (!what) return;
    /* az ügyfél döntéséről a kiküldő a „⭐ Az ügyfél döntött” levelet kapja – ő itt nem kap még egyet; a többi vezető igen (Ervin, 2026-12-17) */
    const rv = String(e.rvTo || '').toLowerCase().split(',').map(m => m.trim()).filter(Boolean);   /* ellenőrzésre küldésnél az ellenőrző már megkapta az „Átnézésre vár” levelet – ugyanarról nem kap még egyet (Ervin, 2026-12-19) */
    const to = mg.filter(x => !(e.cli && e.sentBy && String(x.name || '').trim() === String(e.sentBy).trim()) && !(t === 'ellen' && rv.indexOf(String(x.email).trim().toLowerCase()) >= 0)).map(x => String(x.email).trim()); if (!to.length) return;
    const subj = '🎬 ' + nm + ' · ' + what.replace(/^\S+\s/, '') + (who ? ' · ' + who : '') + ' (' + pn + ')', url = appUrl_() + '#p=' + pid + '&v=' + encodeURIComponent(e.vid);
    const body = what + (foto ? ' (fotók)' : '') + (who ? ' – ' + who : '') + '\n' + pn + (nm !== e.name ? ' – ' + e.name : '') + (e.fb ? '\n\n' + pinStrip_(e.fb).slice(0, 600) : '') + '\n\n' + url;
    gmailSend_(to.join(','), subj, body, { name: 'Lumos Motion Projekttervező', __nk: 'vidAct', __info: 1 }); });
}
/** az ügyvezetők értesítése (beérkezett kifizetés, új Google-értékelés) – mindenki a saját beállítása szerint kapja (alapból csak az appban) */
function adminNtf_(key, subject, text) {
  try { const to = loadUsers_().filter(x => x && x.role === 'admin' && !x.disabled && /@/.test(String(x.email || ''))).map(x => String(x.email).trim()).filter(em => ntfOn_(em, key, 'm') || ntfOn_(em, key, 'p'));
    if (to.length) gmailSend_(to.join(','), subject, text, { __nk: key }); } catch (e) { Logger.log('Ügyvezetői értesítés: ' + e); } }
/** Értékesítő értesítése a saját (megnyert) lehetőségéhez tartozó projektről: kifizetés érkezett / átadva. */
function salesNotify_(pid, kind, st) {
  if (kind === 'done') return;   // az átadásról az értékesítő nem kap e-mailt (Ervin döntése)
  try {
    const p = readAll_('projects').find(x => x.id === pid); if (!p) return;
    const owners = readAll_('deals').filter(d => d.projectId === pid && d.stage === 'nyert').map(d => String(d.ownerId || '')).filter((x, i, a) => x && a.indexOf(x) === i);
    if (!owners.length) return; const us = loadUsers_();
    owners.forEach(oid => { const su = us.find(x => x.id === oid && x.role === 'sales' && !x.disabled); const em = su && String(su.email || '').trim(); if (!em || !/@/.test(em)) return;
      const nk = kind === 'pay' ? 'salePay' : 'saleDone'; if (salesNotifyOf_(su)[nk] === false) return;
      const fn = nick_(su.name, su.email), pn = sval_(p.name), cl = sval_(p.client);
      const head = kind === 'pay' ? (st === 'teljes' ? 'Jó hír: az ügyfeled <b>kifizette</b> a teljes összeget.' : 'Jó hír: az ügyfeled <b>kifizette</b> az előleget / díjbekérőt.') : 'A projekted <b>elkészült és átadtuk</b> az ügyfélnek.';
      const html = '<div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.55;color:#202124"><p style="margin:0 0 12px">Kedves ' + escapeHtml_(fn || 'Kolléga') + '!</p><p style="margin:0 0 14px">' + head + '</p>'
        + '<table cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:0 0 16px"><tr><td style="background:#eaf7ef;border-left:4px solid #2e9e62;padding:12px 16px;border-radius:0 8px 8px 0"><div style="font-size:15px;font-weight:bold;color:#1e7a46">' + (kind === 'pay' ? '💰 ' : '✓ ') + escapeHtml_(cl || '') + '</div></td></tr></table>'
        + '<p style="margin:22px 0 0;font-size:12px;color:#80868b;font-style:italic">Ezt az értesítést a Lumos Motion Kft. Projekttervező szoftvere küldte.</p></div>';
      gmailSend_(em, (kind === 'pay' ? 'Kifizetés érkezett: ' : 'Átadva: ') + pn, 'Kedves ' + (fn || 'Kolléga') + '!\n\n' + head.replace(/<\/?b>/g, '') + (cl ? '\n\nÜgyfél: ' + cl : ''), { htmlBody: html, name: 'Lumos Motion Projekttervező' }); });
  } catch (e) { Logger.log('Értékesítő értesítés: ' + e); }
}
/** Lemondott projekt: e-mail a termelési vezető(k)nek és az ügyvezető(k)nek (a rögzítő kivételével), a lemondás okával. */
function cancelNotify_(pid, u) {
  try {
    const p = readAll_('projects').find(x => x.id === pid); if (!p) return;
    const me = String(u && u.email || '').toLowerCase();
    const to = loadUsers_().filter(x => (x.role === 'editor' || x.role === 'admin') && !x.disabled && /@/.test(String(x.email || '')) && String(x.email).toLowerCase() !== me).map(x => String(x.email).trim());
    if (!to.length) return;
    const pn = sval_(p.name), cl = sval_(p.client), dt = /^\d{4}-\d{2}-\d{2}$/.test(String(p.date || '')) ? String(p.date).replace(/-/g, '.') + '.' : '', why = sval_(p.cancelReason), who = u && u.name ? nick_(u.name, u.email) : '';
    const html = '<div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.55;color:#202124"><p style="margin:0 0 12px">Szia!</p><p style="margin:0 0 14px">A projekt <b>lemondásra került</b>.</p>'
      + '<table cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:0 0 16px"><tr><td style="background:#fdecea;border-left:4px solid #c0392b;padding:12px 16px;border-radius:0 8px 8px 0"><div style="font-size:15px;font-weight:bold;color:#a0281c">🚫 ' + escapeHtml_([cl, dt].filter(Boolean).join(' · ') || 'Lemondva') + '</div>' + (why ? '<div style="margin-top:8px"><b>A lemondás oka:</b> ' + escapeHtml_(why) + '</div>' : '') + (who ? '<div style="margin-top:6px;font-size:12px;color:#80868b">Az appban rögzítette: ' + escapeHtml_(who) + '</div>' : '') + '</td></tr></table>'
      + '<p style="margin:0">A projekt lekerült a naptárból, és nem számít bele az ütközésekbe és a határidőkbe. Ha volt beosztott stáb vagy lefoglalt eszköz, érdemes velük egyeztetni.</p>'
      + '<p style="margin:22px 0 0;font-size:12px;color:#80868b;font-style:italic">Ezt az értesítést a Lumos Motion Kft. Projekttervező szoftvere küldte.</p></div>';
    gmailSend_(to.join(','), 'Lemondva: ' + pn, 'Szia!\n\nA projekt lemondásra került.' + ([cl, dt].filter(Boolean).length ? '\n' + [cl, dt].filter(Boolean).join(' · ') : '') + (why ? '\nA lemondás oka: ' + why : '') + (who ? '\nAz appban rögzítette: ' + who : ''), { htmlBody: html, name: 'Lumos Motion Projekttervező' });
  } catch (e) { Logger.log('Lemondás-értesítés: ' + e); }
}
let CANCEL_DONE_ = null;
/** Egyszeri, csendes lezárás: a már teljesen jóváhagyott (videó / fotó) projektek „Kész” állapotba kerülnek – e-mail nélkül. */
function doneBackfillOnce_() {
  const P = PropertiesService.getScriptProperties(); if (P.getProperty('DONE_BACKFILL_1')) return;
  withLock_(() => {
    const sh = sheetFor_('projects');
    readAll_('projects').forEach(x => {
      if (['utomunka', 'leadva', 'jovahagyas'].indexOf(x.status) < 0 || !(x.siteOk || x.eventType === 'Videóvágás')) return;
      const vids = parseVideos_(x.videos); if (!vids.length || !vids.every(v => v.st === 'jovahagyva')) return;
      const row = findRow_(sh, x.id); if (!row) return; const p = readRow_('projects', sh, row);
      p.status = 'atadva'; p.deliveredAt = p.deliveredAt || today_(); p.leadvaAt = p.leadvaAt || today_();
      const sd = String(p.stepsDone || '').split(',').filter(String); ['tervezes', 'helyszin', 'utomunka', 'leadva', 'jovahagyas', 'atadva'].forEach(k => { if (sd.indexOf(k) < 0) sd.push(k); }); p.stepsDone = sd.join(',');
      p.updatedAt = now_(); p.updatedBy = 'Automatikus lezárás'; p.mutationId = Utilities.getUuid(); putRow_('projects', sh, p, row);
      Logger.log('Kész (minden tétel jóváhagyva): ' + p.name);
    });
    dataBump_(); dbFlush_();
  });
  P.setProperty('DONE_BACKFILL_1', new Date().toISOString());
}
let SALES_DONE_ = null;
const AUTO_FOOT_ = 'Ezt az értesítést a Lumos Motion Kft. Projekttervező szoftvere küldte.';
/* belső címzett: céges (saját domain) cím, vagy a stáb / felhasználók valamelyike – nekik nem kell az „Ezt az értesítést … küldte” lábléc; az ügyfeleknek igen */
let INT_MAILS_ = null;
function isInternalMail_(em, own) {
  em = String(em || '').trim().toLowerCase(); if (!em) return false; if (own && em.split('@')[1] === own) return true;
  if (!INT_MAILS_) { INT_MAILS_ = {}; try { readAll_('crew').forEach(c => String(c.email || '').split(/[,;\s]+/).forEach(x => { x = x.trim().toLowerCase(); if (x) INT_MAILS_[x] = 1; })); } catch (e) {}
    try { loadUsers_().forEach(u => { const x = String(u.email || '').trim().toLowerCase(); if (x) INT_MAILS_[x] = 1; }); } catch (e) {} }
  return !!INT_MAILS_[em];
}
/** Belső levelek feladója (Ervin kérése, 2026-11-29): a csapaton belüli értesítések (ellenőrzésre küldés, jóváhagyás, hozzászólás, instrukció…)
    az info@lumosmotion.com címről mennek – ha az a telepítő Gmail-fiókjában „Küldés másként” címként be van állítva. Aki saját céges címmel
    küld (pl. david.zajacz@), annak a címe marad; Ervin (a telepítő) belső levelei is az info@-ról mennek. Ügyfélnek menő levelekhez nem nyúl. A megjelenő név és a válaszcím a küldőé marad. */
const MAIL_INTERNAL = 'info@lumosmotion.com';
function internalFrom_(opts, own) {
  if (opts.__keepFrom) { delete opts.__keepFrom; return; }   // szerződés / ajánlat: mindig a küldő saját címéről (Ervin döntése, 2026-11-29)
  try {
    const actor = String(opts.__actor || '').trim().toLowerCase();
    let me = ''; try { me = String(Session.getEffectiveUser().getEmail() || '').toLowerCase(); } catch (e) {}
    if (actor && own && actor !== me && actor.split('@')[1] === own) return;   // más saját céges címmel (pl. Dávid): arról megy; a telepítő (Ervin) belső levelei is az info@-ról
    const al = GmailApp.getAliases().map(x => String(x).toLowerCase()), isAl = al.indexOf(MAIL_INTERNAL) >= 0;
    let dwdOk = false; try { dwdOk = dwdOn_() && !CacheService.getScriptCache().get('dwdfail:' + MAIL_INTERNAL); } catch (e) {}
    if (!isAl && !dwdOk) return;   // se álnév, se megbízás: marad a megszokott feladó
    /* álnév nélkül is mehet az info@ postafiókjából (megbízással). Ha a telepítő Gmailjében az info@ „Küldés másként” cím, a Gmail a neki
       (a telepítőnek) címzett info@-s leveleket „Elküldött”-nek is jelöli – ezért az álnév elhagyható (Ervin, 2026-12-01) */
    delete opts.__dwd; if (isAl) opts.from = MAIL_INTERNAL; else delete opts.from;
    /* ha be van állítva a domainszintű megbízás, egyenesen az info@ postafiókjából megy – így az info@ Elküldött mappájában is ott van;
       ha az info@ nem önálló postafiók (pl. csoport) vagy hibázik, a fenti „Küldés másként” úton megy (a hibát 6 órára megjegyezzük) */
    try { if (dwdOn_() && !CacheService.getScriptCache().get('dwdfail:' + MAIL_INTERNAL)) opts.__dwd = MAIL_INTERNAL; } catch (e) {}
  } catch (e) {}
}
/* aki a levelet kiváltotta (a bejelentkezett felhasználó, aki a műveletet végezte) – a belső levelek feladóneve: „Ervin · Projekttervező” */
let MAIL_ACTOR_ = null;
function gmailSend_(to, subject, text, opts, cat) {
  opts = opts || {};
  subject = fixArt_(subject); text = fixArt_(text); if (opts.htmlBody) opts.htmlBody = fixArt_(opts.htmlBody);   // minden kimenő levélben a/az a kiejtés szerint (sablonok, beírt szöveg is)
  { const own = ownDomain_(), rc = String(to || '').split(',').concat(opts.cc ? String(opts.cc).split(',') : []).map(x => x.trim().toLowerCase()).filter(Boolean);
    if (opts.__info || (rc.length && rc.every(x => isInternalMail_(x, own)))) internalFrom_(opts, own); delete opts.__info;   /* belső levél: az info@ címről (kivéve, ha a küldőnek saját céges címe van) */
    if (rc.length && rc.every(x => isInternalMail_(x, own))) {   /* csak belső (céges) címzett: nincs „Ezt az értesítést … küldte” lábléc – csak helyet foglal */
      opts.__noFoot = 1; if (opts.htmlBody) opts.htmlBody = String(opts.htmlBody).replace(/<p[^>]*>\s*Ezt az értesítést a Lumos Motion Kft\. Projekttervező szoftvere küldte\.\s*<\/p>/g, '');
      text = String(text || '').replace(/\n*Ezt az értesítést a Lumos Motion Kft\. Projekttervező szoftvere küldte\.\s*$/, ''); } }
  if (!opts.__noFoot && opts.name === 'Lumos Motion Projekttervező' && String(opts.htmlBody || '').indexOf(AUTO_FOOT_) < 0) {   // automatikus értesítés: egységes lábléc (dőlt)
    if (opts.htmlBody) opts.htmlBody += '<p style="color:#7b8794;font-size:12px;font-style:italic;margin-top:18px">' + AUTO_FOOT_ + '</p>';
    text = String(text || '') + '\n\n' + AUTO_FOOT_; }
  try { const own = ownDomain_(), rc = String(to || '').split(',').concat(opts.cc ? String(opts.cc).split(',') : []).map(x => x.trim().toLowerCase()).filter(Boolean), A = MAIL_ACTOR_;
    if (A && A.name && !A.realRole && rc.length && rc.every(x => isInternalMail_(x, own)) && (!opts.name || opts.name === 'Lumos Motion Projekttervező')) opts.name = nick_(A.name, A.email) + ' · Projekttervező'; } catch (e) {}   /* belső levél egy kolléga műveletéről: az ő neve a feladó */
  try { const own = ownDomain_(), rc = String(to || '').split(',').concat(opts.cc ? String(opts.cc).split(',') : []).map(x => x.trim().toLowerCase()).filter(Boolean), mm = /^(.+) · Lumos Motion$/.exec(String(opts.name || ''));
    if (mm && opts.__actor && rc.length && rc.every(x => isInternalMail_(x, own))) opts.name = nick_(mm[1], opts.__actor) + ' · Projekttervező'; } catch (e) {}   /* belső levél: a küldő beceneve, „Projekttervező” jelöléssel (pl. „Nóri · Projekttervező”) – Ervin, 2026-12-01 */
  const actor = opts.__actor; delete opts.__actor; delete opts.__keepFrom; delete opts.__noFoot;
  let pushTo = [];
  { const nk = opts.__nk; delete opts.__nk; const key = ntfKey_(subject, cat) || (nk && NTF_KEYS_.indexOf(nk) >= 0 ? nk : ''), own = ownDomain_();
    const rcs = String(to || '').split(',').map(x => x.trim()).filter(Boolean), keep = [];
    const feedTo = [];
    rcs.forEach(r => { const internal = isInternalMail_(r.toLowerCase(), own); if (internal && ntfOn_(r, key, 'p')) pushTo.push(r.toLowerCase()); if (internal && key && ntfOn_(r, key, 'a')) feedTo.push(r.toLowerCase()); if (!internal || ntfOn_(r, key, 'm')) keep.push(r); else Logger.log('A címzett kikapcsolta az e-mailt (' + key + '): ' + r + ' – ' + subject); });
    try { ntfFeedAdd_(feedTo, key, subject, text, opts); } catch (e) { Logger.log('Csengő: ' + e); }
    opts.__push = { to: pushTo, key: key };
    if (!keep.length) { try { pushFromMail_(pushTo.join(','), subject, text, opts); } catch (e) { Logger.log('Push: ' + e); } return false; }   // e-mailt nem kér, telefonra igen
    to = keep.join(','); }   // a szakember saját beállítása
  if (!mailOn_(cat)) { Logger.log('E-mail szünetel, nem ment ki: ' + to + ' – ' + subject); if (opts.__push && opts.__push.to.length) { try { pushFromMail_(opts.__push.to.join(','), subject, text, opts); } catch (e) {} } delete opts.__push; return false; }
  if (cat) { const toL = String(to).toLowerCase().split(','), cc = mailCcList_(cat, actor).concat(opts.cc ? String(opts.cc).split(',') : []).map(x => x.trim().toLowerCase()).filter(x => x && toL.indexOf(x) < 0);
    const uniq = cc.filter((m, k) => cc.indexOf(m) === k); if (uniq.length) opts.cc = uniq.join(','); else delete opts.cc; }
  // a GmailApp a 4 bájtos karaktereket (emojik, pl. 😔) hibásan kódolja (������): a HTML-ben számkóddal (&#x1F614;) adjuk át, a szöveges változatból kivesszük
  if (opts.htmlBody) opts.htmlBody = String(opts.htmlBody).replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]/g, c => '&#x' + c.codePointAt(0).toString(16).toUpperCase() + ';').replace(/[\uD800-\uDFFF]/g, '');
  text = String(text || '').replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]/g, '').replace(/[\uD800-\uDFFF]/g, '');
  const pz = opts.__push; delete opts.__push; opts.__auto = 1; MAIL_DUP_ = false; const sent = sendAs_(to, subj_(subject), text, opts);
  if (pz && pz.to.length && !MAIL_DUP_) { try { pushFromMail_(pz.to.join(','), subject, text, opts); } catch (e) { Logger.log('Push: ' + e); } }   // a csapatnak menő levél a telefonra is (valódi értesítésként)
  return sent;
}
/* ===== Valódi (telefonos / asztali) értesítések – Web Push (Ervin, 2026-11-30) =====
   Minden levél, ami a csapat egy tagjának (céges cím, szakember, az app felhasználója) megy ki, értesítésként is megérkezik azokra
   az eszközeire, ahol bekapcsolta az értesítéseket. Ugyanaz a tartalom, mint a levélben – így az adatvédelem is ugyanaz.
   A küldés és a titkosítás a Vercelen (api/push.js), a feliratkozások és a kulcs a Neonban vannak; az Apps Script a saját Google-tokenjével hitelesít. */
const PUSH_API_URL = FRONTEND_URL.replace(/\/$/, '') + '/api/push';
function pushApi_(op, body) {
  const r = UrlFetchApp.fetch(PUSH_API_URL + '?op=' + encodeURIComponent(op), { method: 'post', contentType: 'application/json', muteHttpExceptions: true, payload: JSON.stringify(body || {}), headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() } });
  let j = {}; try { j = JSON.parse(r.getContentText() || '{}'); } catch (e) {}
  if (r.getResponseCode() >= 300) throw new Error(j.message || ('Értesítés-szolgáltatás: ' + r.getResponseCode()));
  return j; }
/** az értesítés rövid változata (telefonra, csengőbe): link az appba + a levél lényege egy sorban */
function ntfDigest_(subject, text, opts) {
  const base = FRONTEND_URL.replace(/\/$/, ''), html = String(opts && opts.htmlBody || ''), m = new RegExp('href="(' + base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[^"]*)"').exec(html) || new RegExp('(' + base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\S*)').exec(String(text || ''));
  const url = m ? m[1].replace(/&amp;/g, '&') : base + '/';
  const lines = String(text || '').split('\n').map(l => l.trim()).filter(l => l && !/^(Kedves|Szia|Hello|Üdv|Köszön|Ezt az értesítést)/i.test(l) && l.indexOf(base) < 0 && !/^https?:\/\//.test(l));
  const body = lines.join(' · ').replace(/\*\*|\[\/?(u|s|color[^\]]*|font[^\]]*|size[^\]]*)\]/g, '').slice(0, 220);
  return { url: url, body: body }; }
function pushFromMail_(to, subject, text, opts) {
  const own = ownDomain_(), rc = String(to || '').split(',').map(x => x.trim().toLowerCase()).filter(x => /@/.test(x) && isInternalMail_(x, own));
  if (!rc.length) return;
  try { const C = CacheService.getScriptCache(), k = 'pdup_' + mailHash_(rc.slice().sort().join(',') + '\n' + subject + '\n' + String(text || '').replace(/\s+/g, ' ').slice(0, 400)); if (C.get(k)) return; C.put(k, '1', 900); } catch (e) {}   // ugyanaz az értesítés 15 percen belül nem megy ki kétszer
  const d = ntfDigest_(subject, text, opts), url = d.url, body = d.body;
  pushApi_('send', { emails: rc, payload: { title: String(subject || 'Lumos Motion').slice(0, 120), body: body, url: url, tag: url.slice(0, 200) + '|' + Date.now() } });   /* egyedi címke: az iPhone az azonos címkéjű értesítést némán lecserélné (hang / felugrás nélkül) – Ervin, 2026-12-04 */
}
/** a bejelentkezett felhasználó feliratkozása erről az eszközről (a böngésző adja az adatokat) */
function pushSub_(u, a) {
  const em = String(u && u.email || '').trim().toLowerCase(); if (!/@/.test(em)) throw new Error('A fiókodhoz nincs e-mail-cím – kérd meg az ügyvezetőt, hogy adja meg.');
  const r = pushApi_('sub', { email: em, sub: a && a.sub, ua: String(a && a.ua || '').slice(0, 200), dev: String(a && a.dev || '').slice(0, 64) }); if (!a || !a.quiet) { try { logEvent_(u, 'Értesítések bekapcsolva', String(a && a.ua || '').slice(0, 80), ''); } catch (e) {} }
  return r; }
function pushUnsub_(u, a) { return pushApi_('unsub', { endpoint: String(a && a.endpoint || '').slice(0, 1000) }); }
/** próbaértesítés a saját eszközeimre */
function pushTest_(u, a) {
  const em = String(u && u.email || '').trim().toLowerCase(); if (!/@/.test(em)) throw new Error('A fiókodhoz nincs e-mail-cím.');
  if (a && a.video && u.role === 'admin') {   /* ügyvezetői próba (2026-12-01): egy valódi videóra mutat – a koppintás útjának ellenőrzéséhez */
    let best = null; readAll_('projects').forEach(p => { if (p.status === 'lemondva') return; parseVideos_(p.videos).forEach(v => { if (!v.id) return; const t = String(v.rvAt || v.at || p.updatedAt || ''); if (!best || t > best.t) best = { t: t, p: p, v: v }; }); });
    if (best) { const url = FRONTEND_URL.replace(/\/$/, '') + '/#p=' + best.p.id + '&v=' + encodeURIComponent(best.v.id);
      const r = pushApi_('send', { emails: [em], payload: { title: '🔔 Próba: ' + vShort_(best.v.name) + ' · ' + best.p.name, body: 'Koppints rá – ennek a videónak kell megnyílnia.', url: url, tag: 'teszt-video' } });
      return Object.assign({}, r, { project: best.p.name, video: best.v.name }); } }
  return pushApi_('send', { emails: [em], payload: { title: '🔔 Próbaértesítés', body: 'Így fognak megérkezni az értesítések a Projekttervezőből.', url: FRONTEND_URL.replace(/\/$/, '') + '/', tag: 'teszt' } }); }
/** Tényleges küldés: ha van domainszintű megbízás (opts.__dwd), a kolléga saját postafiókjából, különben a központi fiókból. A tárgyat a hívó már összeállította. */
/* ===== Hiábavaló levelek elleni védőháló (minden kimenő levél ezen megy át) =====
   1) ugyanaz a levél (címzett + tárgy + szöveg) 15 percen belül nem megy ki még egyszer – dupla kattintás, újraküldött kérés, visszatöltött szöveg ellen;
   (a hozzászólás-értesítőket nem ritkítjuk: minden hozzászólás külön levélben, azonnal kimegy – Ervin, 2026-12-02) */
let MAIL_DUP_ = false;   // az utolsó sendAs_ ismétlés miatt maradt el → a telefonos értesítés sem megy ki újra
function mailHash_(k) { return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, k, Utilities.Charset.UTF_8)).slice(0, 40); }
function mailGuard_(to, subject, text) {
  let c = null; try { c = CacheService.getScriptCache(); } catch (e) { return ''; }
  const rc = String(to || '').toLowerCase().split(',').map(x => x.trim()).filter(Boolean).sort().join(',');
  /* az app saját linkjei (pl. az ügyfél jóváhagyó oldalának minden küldéskor új rövid kódja) nem számítanak – különben az újraküldött kérés „más” levélnek látszana (2026-12-02: 9 azonos levél) */
  const body = String(text || '').replace(new RegExp(FRONTEND_URL.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\/[^\\s"\'<>)]*', 'g'), FRONTEND_URL + '/…')
    .replace(new RegExp(CLIENT_URL.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\/[^\\s"\'<>)]*', 'g'), CLIENT_URL + '/…');   // az ügyfélportál címén küldött linkek is
  const kd = 'mdup_' + mailHash_(rc + '\n' + subject + '\n' + body.replace(/\s+/g, ' ').trim());
  let lk = null; try { if (!(typeof SC_ !== 'undefined' && SC_.lock)) { lk = LockService.getScriptLock(); if (!lk.tryLock(5000)) lk = null; } } catch (e) { lk = null; }   /* már zárolt futásban nem zárolunk újra (és nem is oldjuk fel a külsőt) */   // két egyszerre futó kérés se küldje ki kétszer
  try { if (c.get(kd)) return 'dup'; c.put(kd, '1', 900); } catch (e) { } finally { try { if (lk) lk.releaseLock(); } catch (e) { } }
  return '';
}
function sendAs_(to, subject, text, opts) {
  const auto = opts.__auto; delete opts.__auto;
  { const g = mailGuard_(to, subject, text);
    if (g) { Logger.log('Levél kihagyva (ugyanez 15 percen belül már kiment): ' + to + ' – ' + subject); MAIL_DUP_ = true;
      if (auto) return false;
      throw new Error('Ugyanez a levél ugyanennek a címzettnek az elmúlt 15 percben már kiment – nem küldtük el újra.'); } }
  return sendAsRaw_(to, subject, text, opts);
}
/** a védőháló utáni tényleges küldés */
function sendAsRaw_(to, subject, text, opts) {
  const dwd = opts.__dwd; delete opts.__dwd; delete opts.__actor;
  if (MAIL_CAP_) try { MAIL_CAP_.push({ subject: String(subject || ''), from: (opts.name ? opts.name + ' ' : '') + '<' + (dwd || opts.from || Session.getEffectiveUser().getEmail()) + '>', to: String(to || '') + (opts.cc ? ', ' + opts.cc : ''), date: Utilities.formatDate(new Date(), SHEET_TZ, 'yyyy-MM-dd HH:mm'), html: String(opts.htmlBody || '') || ('<pre style="white-space:pre-wrap;font-family:Arial,sans-serif">' + String(text || '').replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</pre>') }); } catch (e) { }   // az ügyfél-levél másolata (clientMailGet_)
  if (dwd && !opts.inlineImages) { try { dwdSend_(dwd, to, subject, text, opts); return true; } catch (e) { Logger.log('Domainszintű küldés sikertelen (' + dwd + '), a központi fiókról megy: ' + e); try { PropertiesService.getScriptProperties().setProperty('DWD_LASTERR', JSON.stringify({ at: now_(), email: String(dwd), err: String(e && e.message || e).slice(0, 300) })); } catch (_) {} try { CacheService.getScriptCache().put('dwdfail:' + String(dwd).toLowerCase(), '1', 21600); } catch (_) {} } }
  GmailApp.sendEmail(to, subject, text, opts); return true;
}

/* ===================== KÜLDÉS A KOLLÉGA SAJÁT CÍMÉRŐL (Google Workspace domainszintű megbízás) =====================
   Egy szolgáltatásfiók (JSON-kulcs a Beállításokban) a Workspace adminban engedélyezett gmail.send jogosultsággal
   a kolléga nevében, az ő postafiókjából küld (az Elküldött mappájában is ott lesz). Ha nincs beállítva vagy hibázik,
   a levél a megszokott módon, a központi fiókról megy (a kolléga nevével, válaszcímével). */
const DWD_PROPERTY = 'LUMOS_DWD_SA';
const DWD_SCOPE = 'https://www.googleapis.com/auth/gmail.send';
function dwdKey_() { try { const o = JSON.parse(PropertiesService.getScriptProperties().getProperty(DWD_PROPERTY) || 'null'); return o && o.client_email && o.private_key ? o : null; } catch (e) { return null; } }
function dwdOn_() { return !!dwdKey_(); }
function dwdDomainOk_(email) { const d = String(email || '').toLowerCase().split('@')[1] || ''; return !!d && d === String(Session.getEffectiveUser().getEmail() || '').toLowerCase().split('@')[1]; }
const b64url_ = bytes => Utilities.base64EncodeWebSafe(bytes).replace(/=+$/, '');
function dwdToken_(email, scope) {
  scope = scope || DWD_SCOPE; const k = dwdKey_(); if (!k) throw new Error('Nincs beállítva szolgáltatásfiók.');
  const ck = 'dwd_' + (scope === DWD_SCOPE ? '' : 'r_') + Utilities.base64EncodeWebSafe(email).slice(0, 200), c = CacheService.getScriptCache(), hit = c.get(ck); if (hit) return hit;
  const now = Math.floor(Date.now() / 1000);
  const head = b64url_(Utilities.newBlob(JSON.stringify({ alg: 'RS256', typ: 'JWT' })).getBytes());
  const body = b64url_(Utilities.newBlob(JSON.stringify({ iss: k.client_email, scope: scope, aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600, sub: email })).getBytes());
  const sig = b64url_(Utilities.computeRsaSha256Signature(head + '.' + body, k.private_key));
  const r = UrlFetchApp.fetch('https://oauth2.googleapis.com/token', { method: 'post', muteHttpExceptions: true, payload: { grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: head + '.' + body + '.' + sig } });
  const j = JSON.parse(r.getContentText() || '{}');
  if (r.getResponseCode() !== 200 || !j.access_token) throw new Error(scope === DWD_SCOPE ? dwdErr_(j) : 'unauthorized_client: ' + String(j.error_description || j.error || ''));
  c.put(ck, j.access_token, 3000); return j.access_token;
}
function dwdErr_(j) {
  const e = String((j && (j.error_description || j.error)) || 'ismeretlen hiba');
  if (/unauthorized_client|not authorized/i.test(e)) return 'A Workspace adminban még nincs engedélyezve (Domainszintű delegálás: ügyfél-azonosító + ' + DWD_SCOPE + ').';
  if (/invalid_grant/i.test(e)) return 'A Google elutasította (' + e + ') – létező lumosmotion.com-os címről küldünk? Pontos a szerver órája / a kulcs érvényes?';
  return e;
}
const mimeWord_ = t => /^[\x20-\x7e]*$/.test(t) ? t : '=?UTF-8?B?' + Utilities.base64Encode(Utilities.newBlob(String(t)).getBytes()) + '?=';
const mimeB64_ = bytes => Utilities.base64Encode(bytes).replace(/.{76}/g, '$&\r\n');
function dwdSend_(from, to, subject, text, opts) {
  const tok = dwdToken_(from), bd = 'lm' + Utilities.getUuid().replace(/-/g, ''), alt = 'la' + Utilities.getUuid().replace(/-/g, '');
  const name = opts.name ? '"' + mimeWord_(String(opts.name).replace(/"/g, '')) + '" ' : '';
  const H = ['From: ' + name + '<' + from + '>', 'To: ' + to];
  if (opts.cc) H.push('Cc: ' + opts.cc); if (opts.bcc) H.push('Bcc: ' + opts.bcc);
  if (opts.replyTo && String(opts.replyTo).toLowerCase() !== from.toLowerCase()) H.push('Reply-To: ' + opts.replyTo);
  H.push('Subject: ' + mimeWord_(subject), 'MIME-Version: 1.0', 'Content-Type: multipart/mixed; boundary="' + bd + '"');
  const P = [H.join('\r\n'), '', '--' + bd, 'Content-Type: multipart/alternative; boundary="' + alt + '"', '',
    '--' + alt, 'Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', mimeB64_(Utilities.newBlob(String(text || '')).getBytes())];
  if (opts.htmlBody) P.push('--' + alt, 'Content-Type: text/html; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', mimeB64_(Utilities.newBlob(String(opts.htmlBody)).getBytes()));
  P.push('--' + alt + '--');
  (opts.attachments || []).forEach(b => { const n = mimeWord_(b.getName() || 'melleklet');
    P.push('--' + bd, 'Content-Type: ' + (b.getContentType() || 'application/octet-stream') + '; name="' + n + '"', 'Content-Disposition: attachment; filename="' + n + '"', 'Content-Transfer-Encoding: base64', '', mimeB64_(b.getBytes())); });
  P.push('--' + bd + '--', '');
  const r = UrlFetchApp.fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', { method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + tok }, payload: JSON.stringify({ raw: b64url_(Utilities.newBlob(P.join('\r\n')).getBytes()) }) });
  if (r.getResponseCode() >= 300) throw new Error('Gmail API ' + r.getResponseCode() + ': ' + r.getContentText().slice(0, 300));
  return true;
}
/** Beállítások: állapot / kulcs mentése / teszt (csak az ügyvezető). A kulcsot soha nem adjuk vissza. */
function intMailOn_() { try { if (GmailApp.getAliases().map(x => String(x).toLowerCase()).indexOf(MAIL_INTERNAL) >= 0) return true; } catch (e) {} try { return dwdOn_() && intDwdCheck_(dwdKey_()).ok; } catch (e) { return false; } }
function dwdStatus_() { const k = dwdKey_(); return { on: !!k, clientEmail: k ? k.client_email : '', clientId: k ? String(k.client_id || '') : '', scope: DWD_SCOPE, intMail: MAIL_INTERNAL, intOn: intMailOn_(), intDwd: intDwdCheck_(k), lastErr: (function () { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('DWD_LASTERR') || 'null'); } catch (e) { return null; } })() }; }
/* az info@ saját postafiókja elérhető-e megbízással (különben a belső levelek álnévként a telepítő fiókjából mennek, és az ő Elküldött mappájában is látszanak) */
function intDwdCheck_(k) { if (!k) return { ok: false, err: 'Nincs beállítva szolgáltatásfiók.' };
  try { dwdToken_(MAIL_INTERNAL); try { CacheService.getScriptCache().remove('dwdfail:' + MAIL_INTERNAL); } catch (_) {} return { ok: true }; } catch (e) { return { ok: false, err: String(e && e.message || e).slice(0, 300) }; } }
/** Próbalevél a belső feladó ellenőrzésére: az ügyvezető saját címére megy, pontosan úgy, mint egy belső értesítés. */
function intMailTest_(u) {
  const to = String(u.email || '').trim(); if (!to) throw new Error('A fiókodhoz nincs e-mail-cím.');
  const on = intMailOn_(), when = Utilities.formatDate(new Date(), 'Europe/Budapest', 'yyyy.MM.dd. HH:mm:ss');
  const html = '<p>Ez egy próbalevél a Projekttervezőből (' + when + ').</p><p>' + (on ? 'Ha a feladó <b>' + MAIL_INTERNAL + '</b>, a belső levelek beállítása rendben van.' : 'A(z) ' + MAIL_INTERNAL + ' még nincs „Küldés másként” címként beállítva, ezért a régi feladóról ment.') + '</p>';
  const ok = gmailSend_(to, 'Próbalevél – belső feladó', 'Próbalevél a Projekttervezőből (' + when + ').', mailOptsFor_(u, html));
  logEvent_(u, 'Belső feladó próbalevél', to, on ? MAIL_INTERNAL : 'régi feladó');
  return { ok: ok !== false, to: to, from: on ? MAIL_INTERNAL : '', on: on };
}
function dwdSet_(u, a) {
  a = a || {};
  if (a.clear) { PropertiesService.getScriptProperties().deleteProperty(DWD_PROPERTY); logEvent_(u, 'Küldés a kollégák címéről', '', 'kikapcsolva'); return dwdStatus_(); }
  let o; try { o = JSON.parse(String(a.json || '')); } catch (e) { throw new Error('Ez nem érvényes JSON – a szolgáltatásfiók letöltött kulcsfájljának teljes tartalmát másold be.'); }
  if (!o || o.type !== 'service_account' || !o.client_email || !/BEGIN PRIVATE KEY/.test(o.private_key || '')) throw new Error('Ez nem szolgáltatásfiók-kulcs (type: service_account, client_email, private_key kell).');
  PropertiesService.getScriptProperties().setProperty(DWD_PROPERTY, JSON.stringify({ type: o.type, client_email: o.client_email, client_id: o.client_id || '', private_key: o.private_key }));
  logEvent_(u, 'Küldés a kollégák címéről', o.client_email, 'kulcs mentve'); return dwdStatus_();
}
/** a: {email} – csak tokent kér a kolléga nevében (levelet nem küld) */
function dwdTest_(u, a) {
  const email = String((a && a.email) || u.email || '').trim().toLowerCase();
  if (!dwdDomainOk_(email)) throw new Error('Csak a saját domain (lumosmotion.com) címeivel működik.');
  CacheService.getScriptCache().remove('dwd_' + Utilities.base64EncodeWebSafe(email).slice(0, 200));
  dwdToken_(email); return { ok: true, email: email };
}
function setMail_(u, a) {
  a = a || {};
  if (a.cat && Array.isArray(a.cc)) {
    if (!MAIL_CC_DEFAULT_[a.cat]) throw new Error('Ehhez a típushoz nem állítható másolat.');
    const c = mailCc_(); c[a.cat] = a.cc.filter(x => ['admin', 'editor', 'actor'].indexOf(x) >= 0); PropertiesService.getScriptProperties().setProperty(MAIL_CC_PROPERTY, JSON.stringify(c));
    logEvent_(u, 'E-mail másolat', a.cat, c[a.cat].join(', ') || 'nincs');
  } else if (a.cat) {
    if (MAIL_CATS_.indexOf(a.cat) < 0) throw new Error('Ismeretlen értesítéstípus.');
    const c = mailCats_(); c[a.cat] = !!a.on; PropertiesService.getScriptProperties().setProperty(MAIL_CATS_PROPERTY, JSON.stringify(c));
    logEvent_(u, 'E-mail értesítések', a.cat, a.on ? 'bekapcsolva' : 'kikapcsolva');
  } else {
    PropertiesService.getScriptProperties().setProperty(MAIL_ON_PROPERTY, a.on ? '1' : '0');
    logEvent_(u, 'E-mail értesítések', '', a.on ? 'bekapcsolva' : 'kikapcsolva');
  }
  return { mailOn: mailOn_(), mailCats: mailCats_(), mailCc: mailCc_() };
}
function calGuestsSet_(ev, emails, allCrewEmails) {   // vendéglista beállítása; a nem stábhoz tartozó vendégekhez (pl. ügyfél) nem nyúlunk
  const want = {}; emails.forEach(m => { want[m] = 1; });
  if (typeof Calendar !== 'undefined' && Calendar.Events) {   // speciális szolgáltatás: a Google értesítést is küld (sendUpdates: all)
    const eid = String(ev.getId()).replace(/@google\.com$/, '');
    const CID = evCalId_(ev), cur = Calendar.Events.get(CID, eid);
    const keep = (cur.attendees || []).filter(x => !allCrewEmails[String(x.email || '').toLowerCase()] || want[String(x.email || '').toLowerCase()]);
    const have = {}; keep.forEach(x => { have[String(x.email || '').toLowerCase()] = 1; });
    const added = emails.filter(m => !have[m]), removed = (cur.attendees || []).length - keep.length + added.length;
    if (!added.length && !removed) return false;   // nincs változás a vendéglistában: nem frissítünk, így senki nem kap újabb értesítőt
    added.forEach(m => keep.push({ email: m }));
    Calendar.Events.patch({ attendees: keep }, CID, eid, { sendUpdates: 'none' });   // a Google nem küld külön meghívólevelet – az értesítés a saját beosztásos levelünk (benne a naptárlinkkel)
    return false;
  }
  if (!mailOn_('calendar')) return false;   // speciális szolgáltatás nélkül (tartalék): a vendégek felvétele értesítést küldhet – kikapcsolt naptárlevélnél kihagyjuk
  const have = {}; ev.getGuestList().forEach(g => { have[String(g.getEmail()).toLowerCase()] = 1; });
  Object.keys(want).forEach(m => { if (!have[m]) ev.addGuest(m); });
  Object.keys(have).forEach(m => { if (allCrewEmails[m] && !want[m]) ev.removeGuest(m); });
  return false;
}
function calEventLink_(ev) {   // a naptárbejegyzés megnyitása a Google Naptárban
  const eid = String(ev.getId()).replace(/@google\.com$/, '');
  const CID = evCalId_(ev);
  try { if (typeof Calendar !== 'undefined' && Calendar.Events) { const x = Calendar.Events.get(CID, eid); if (x && x.htmlLink) return x.htmlLink; } } catch (e) {}
  return 'https://calendar.google.com/calendar/event?eid=' + Utilities.base64EncodeWebSafe(eid + ' ' + CID).replace(/=+$/, '');
}
/** A szakember helyszíni feladatai a beosztó levélbe: előadásrögzítés termenként (kameraszög + kamera / objektív), kreatív kamera, fotózás. */
function siteTasks_(p, cid) {
  const et = parseEditTasks_(p.editTasks), mine = et[cid] || [], out = [];
  if (!mine.length) return out;
  let inv = {}; try { readAll_('inventory').forEach(x => { inv[x.id] = x.name; }); } catch (e) { }
  const RL = { er_total: 'Teljes alakos kamera', er_close: 'Közeli kamera', er_crowd: 'Közönség kamera', er_slides: 'Diák rögzítése / kivetítése' };
  const rooms = parseRooms_(p.recRooms) || [], recs = [];
  rooms.forEach((r, i) => {
    const legacy = i === 0 && Object.keys(RL).some(k => mine.indexOf('f_' + k) >= 0);
    const isOp = mine.indexOf('f_' + r.id + '_op') >= 0 || legacy || Object.keys(RL).some(k => mine.indexOf('f_' + r.id + '_' + k) >= 0);
    const cs = [];
    Object.keys(RL).forEach(k => {
      const n = Number(r[k]) || 0, eq = Array.isArray(r[k + '_eq']) ? r[k + '_eq'] : [], ln = Array.isArray(r[k + '_lens']) ? r[k + '_lens'] : [];
      for (let j = 0; j < n; j++) {
        if (!isOp) continue;   // a helyszín összes kamerája a helyszín operatőréé
        const dev = [inv[eq[j]], inv[ln[j]]].filter(Boolean).join(' + ');
        cs.push(RL[k] + (dev ? ' (' + dev + ')' : ''));
      }
    });
    if (cs.length) { if (rooms.length > 1 || r.name) recs.push((i + 1) + '. helyszín' + (r.name ? ' – ' + r.name : '') + ':'); cs.forEach(x => recs.push(x)); }
  });
  if (recs.length) out.push(['Előadásrögzítés', recs.join('\n')]);   // minden kamera / eszköz külön sorban
  if (mine.indexOf('f_er_creative') >= 0 && p.er_creative === true) out.push(['Kreatív videózás', 'kreatív kamera']);
  if (mine.indexOf('f_x_foto') >= 0 && p.x_foto === true) out.push(['Fotózás', Number(p.foto_db) > 0 ? p.foto_db + ' db fotó' : 'rendezvényfotózás']);
  return out;
}
function crewFinalBuild_(p, m, lead, link, changed, cm, u) {
  const sig = signatureFor_(u), sigText = sig ? sig.text : 'Üdvözlettel,\n' + ((u && u.name) || '') + '\nLumos Motion', sigHtml = sig ? sig.html : '<p>Üdvözlettel,<br>' + escapeHtml_((u && u.name) || '') + '<br>Lumos Motion</p>';   // a szignó azé, aki élesít
  cm = cm || {};   // a felugró ablakban szerkesztett tárgy / bevezető / megjegyzés (üres = alapértelmezett)
  const range = fmtHuDate_(p.date) + (p.endDate && p.endDate > p.date ? ' – ' + fmtHuDate_(p.endDate) : '');
  const sj0 = String(cm.subject || ''), inSubj = !sj0 || (sj0.indexOf(String(p.name)) >= 0 && sj0.indexOf(range) >= 0);   /* a tárgyban már szereplő projektnév és időpont nem ismétlődik a levélben */
  const rows = [['Projekt', inSubj && (!sj0 || sj0.indexOf(String(p.name)) >= 0) ? '' : p.name], ['Időpont', m.days.length ? (inSubj ? '' : range + ' ') + '(a te napjaid: ' + m.days.map(fmtHuDate_).join(', ') + ')' : inSubj ? '' : range],
    ['Kezdés', p.startTime || ''], ['Végzés (kb.)', p.endTime || ''], ['Helyszín', p.venue || ''], ['Szereped', m.roles.join(', ')],
    ['Projektvezető', lead && lead.id !== m.id ? lead.name + (lead.phone ? ' · ' + lead.phone : '') : '']].filter(r => r[1]);   // a projektvezető a saját levelében nem kapja meg a saját nevét / számát
  siteTasks_(p, m.id).forEach(t => rows.push(t));   // helyszíni feladat: melyik teremben, milyen kameraszöggel, milyen eszközzel
  const ct = cm.cutTasks && cm.cutTasks[m.id];   // vágó: mit kell megvágnia + leadási határidő (a felület számolja)
  if (ct && ct.items && ct.items.length) { rows.push(['Vágnivaló', ct.items.join('\n')]); if (ct.due) rows.push(['Leadási határidő', ct.due]); }
  if (postOnly_(p, m.id)) { const pn = parseNotes_(p.crewNotes)[m.id]; if (pn) rows.push(['Neked szóló megjegyzés', String(pn)]); }   // nem kap eszközlistát: a személyes jegyzet ide kerül
  const intro = cm.intro || (changed ? 'Módosult a beosztásod ezen a projekten:' : 'Véglegesítettük a csapatot, és beosztottunk erre a projektre:');
  const note = String(cm.note || '').trim(), first = nick_(m.name, m.email);
  const text = ['Kedves ' + first + ',', '', intro].concat(note ? ['', note] : []).concat([''])   // megszólítás → bevezető → megjegyzés → beosztás   // a megjegyzés rögtön a megszólítás után
    .concat(rows.map(r => /\n/.test(String(r[1])) ? r[0] + ':\n  • ' + String(r[1]).replace(/\n/g, '\n  • ') : r[0] + ': ' + r[1])).concat(link ? ['', 'Részletek a naptárbejegyzésben: ' + link] : []).concat(['', sigText]).join('\n');
  const html = '<p>Kedves ' + escapeHtml_(first) + ',</p><p>' + escapeHtml_(intro).replace(/\n/g, '<br>') + '</p>' + (note ? '<p>' + mdMail_(note) + '</p>' : '') + '<table cellpadding="4" style="border-collapse:collapse">'
    + rows.map(r => '<tr><td style="color:#555;vertical-align:top">' + escapeHtml_(r[0]) + '</td><td><b>' + escapeHtml_(r[1]).replace(/\n/g, '<br>') + '</b></td></tr>').join('') + '</table>'   // több tétel: soronként
    + (link ? '<p><a href="' + link + '">Részletek a naptárbejegyzésben</a></p>' : '') + sigHtml;
  const subj = cm.subject || ((changed ? 'Módosult beosztás: ' : 'Beosztás: ') + p.name + ' – ' + range);
  return { subject: subj, text: text, html: html };
}
function crewFinalMail_(u, p, m, lead, link, changed, cm) {
  const b = crewFinalBuild_(p, m, lead, link, changed, cm, u);
  const ch = cm && cm.custom && cm.custom[m.id];
  if (ch) { b.html = ch; b.text = plainText_(ch.replace(/<\/td>\s*<td[^>]*>/gi, ': ').replace(/<\/(div|tr|p|table)>/gi, '\n').replace(/<br\s*\/?>/gi, '\n')).replace(/\n{3,}/g, '\n\n').trim(); }
  return gmailSend_(m.email, b.subject, b.text, mailOptsFor_(u, b.html), 'assign');
}
/** Az élesítéskor kiküldendő levelek előnézete tagonként (a bevezető és a megjegyzés helyén jelölővel – a felület élőben cseréli). */
/** A tag maga a műveletet végző felhasználó-e (stábazonosító vagy e-mail-cím szerint, az álnevekkel együtt). */
function isSelf_(u, m) {
  if (!u || !m) return false;
  if (u.crewId && String(u.crewId) === String(m.id)) return true;
  const n = e => { const x = String(e || '').trim().toLowerCase(); return SIG_ALIAS_[x] || x; };
  return !!u.email && n(u.email) === n(m.email);
}
function crewFinalPreview_(u, a) {
  const pid = str_(a && a.projectId, 64), sh = sheetFor_('projects'), row = findRow_(sh, pid);
  if (!row) throw new Error('A projekt nem található.');
  const p = fullProject_(readRow_('projects', sh, row)), members = crewMembers_(p), lead = members.find(m => m.id === p.lead) || null;
  const prev = parseCrewFinal_(p.crewFinal), link = p.calEventId ? (() => { try { const ev = calEvent_(p.calEventId); return ev ? calEventLink_(ev) : ''; } catch (e) { return ''; } })() : '';
  return members.filter(m => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m.email) && !isSelf_(u, m)).map(m => {
    const isNew = !prev || prev.ids.indexOf(m.id) < 0, changed = !isNew && prev.sigs && prev.sigs[m.id] !== undefined && sigCore_(prev.sigs[m.id]) !== sigCore_(crewSig_(p, m.id));   // eszközváltozás nem csapatmódosítás (külön eszközlista)
    const b = crewFinalBuild_(p, m, lead, link || 'https://calendar.google.com/', changed, { intro: '@@INTRO@@', note: '@@NOTE@@', cutTasks: cutTasksArg_(a) }, u);
    return { id: m.id, name: m.name, email: m.email, changed: changed, isNew: isNew, subject: b.subject, html: b.html };
  });
}
/** Eszközök véglegesítése (a csapat után): rögzíti, ki mikor véglegesítette, és a beosztás lenyomatát (módosítás felismeréséhez). */
/** Csak utómunkás (vágó, nem helyszíni) vagy értékesítő: nem visz eszközt, nem kap eszközlistát. */
function postOnly_(p, cid) { if (!cid || p.lead === cid) return false; const et = parseEditTasks_(p.editTasks), own = Object.keys(et).filter(id => et[id].indexOf('f_x_vago') >= 0); if (own.length ? own.indexOf(cid) >= 0 : p.editOnsite === true) return false; /* helyszíni vágó személyenként */ const r = (p.crew || []).filter(a => a.crewId === cid).map(a => a.role); return r.length > 0 && r.every(x => x === 'Vágó' || x === 'Értékesítő'); }
function cutTasksArg_(a) { const o = {}; const x = a && a.cutTasks; if (x && typeof x === 'object') Object.keys(x).slice(0, 20).forEach(k => { const v = x[k] || {}; o[str_(k, 64)] = { items: (Array.isArray(v.items) ? v.items : []).slice(0, 30).map(i => str_(i, 160)).filter(Boolean), due: str_(v.due, 60) }; }); return o; }
/** Kik kapnak eszközlistát: akiknél eszköz van (nem csak utómunkás, és nem te magad). */
function eqRecipients_(u, fp) {
  const holders = {}; (fp.equipment || []).forEach(e => { if (e.crewId) holders[e.crewId] = 1; }); parseRentals_(fp.rentals).forEach(r => { if (r.crewId) holders[r.crewId] = 1; });
  const cm = byId_(readAll_('crew'));
  return Object.keys(holders).filter(cid => !postOnly_(fp, cid)).filter(cid => !isSelf_(u, { id: cid, email: (cm[cid] || {}).email }));
}
/** Az eszközök véglegesítésekor kimenő eszközlisták előnézete (semmit nem küld el). */
function eqListPreview_(u, a) {
  const pid = str_(a && a.projectId, 64), sh = sheetFor_('projects'), r = findRow_(sh, pid); if (!r) throw new Error('A projekt nem található.');
  const rcp = eqRecipients_(u, fullProject_(readRow_('projects', sh, r)));
  if (!rcp.length || !mailOn_()) return [];
  try { return sendEquipmentList_(u, { projectId: pid, recipients: rcp, message: '', includePlan: true, preview: true }).previews || []; } catch (e) { return []; }
}
function finalizeEquipment_(u, a) {
  const pid = str_(a && a.projectId, 64);
  const saved = withLock_(() => {
    const sh = sheetFor_('projects'), r = findRow_(sh, pid); if (!r) throw new Error('A projekt nem található.');
    const q = readRow_('projects', sh, r);
    if (!parseCrewFinal_(q.crewFinal)) throw new Error('Előbb a csapatot véglegesítsd, utána az eszközöket.');
    const eq = fullProject_(q).equipment || [];
    q.eqFinal = JSON.stringify({ at: now_(), by: u.name, sig: eq.map(e => e.itemId + '|' + (e.crewId || '') + '|' + (Number(e.qty) || 1)).sort().join(',') });
    q.updatedAt = now_(); q.updatedBy = u.name; putRow_('projects', sh, q, r); dbFlush_(); return q;
  });
  let mail = null;
  if (a && a.sendList) {   // eszközlista e-mailben azoknak, akiknél eszköz van (magadnak nem)
    const rcp = eqRecipients_(u, fullProject_(saved));
    if (rcp.length) { try { mail = sendEquipmentList_(u, { projectId: pid, recipients: rcp, message: '', includePlan: true }); } catch (e) { mail = { error: String(e && e.message || e) }; } }
  }
  logEvent_(u, 'Eszközök véglegesítve', saved.name, '');
  return { project: projectView_(fullProject_(saved), u), mail: mail };
}
function finalizeCrew_(u, a) {
  const pid = str_(a && a.projectId, 64);
  const sh = sheetFor_('projects'), row = findRow_(sh, pid);
  if (!row) throw new Error('A projekt nem található.');
  let p = fullProject_(readRow_('projects', sh, row));
  if (p.status === 'lemondva') throw new Error('Lemondott projekt csapatát nem lehet véglegesíteni.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(p.date || ''))) throw new Error('Előbb add meg a projekt első napját.');
  const members = crewMembers_(p);
  if (!members.length) throw new Error('Még nincs beosztva senki a projektre.');
  p = syncCalendar_(p);   // az esemény biztosan létezzen
  const ev = calEvent_(p.calEventId); if (!ev) throw new Error('A naptárbejegyzést nem sikerült létrehozni. Próbáld újra.' + (p.calError ? ' (' + p.calError + ')' : ''));   // videóvágásnál a Vágói naptár eseménye
  const allCrewEmails = {}; readAll_('crew').forEach(c => { const e = String(c.email || '').trim().toLowerCase(); if (e) allCrewEmails[e] = 1; });
  const valid = members.filter(m => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m.email));
  const calNotified = ev ? calGuestsSet_(ev, valid.map(m => m.email), allCrewEmails) : false;
  const lead = members.find(m => m.id === p.lead) || null;
  // újraélesítés: csak az új tagok kapnak értesítést, és azok a régiek, akiknek a szerepe, eszközei vagy napjai változtak
  const prev = parseCrewFinal_(p.crewFinal), sigs = {}; members.forEach(m => { sigs[m.id] = crewSig_(p, m.id); });
  const moved = !!(a && a.dateMoved);   // a naptárban áthúzott projekt: minden korábbi tag értesítést kap az új időpontról
  const isNewM = m => !prev || prev.ids.indexOf(m.id) < 0, isChanged = m => !isNewM(m) && (moved || (prev.sigs && prev.sigs[m.id] !== undefined && prev.sigs[m.id] !== sigs[m.id]));
  const toNotify = valid.filter(m => (isNewM(m) || isChanged(m)) && !isSelf_(u, m));   // aki élesít, magának nem küld levelet (a naptárba bekerül)
  const link = ev ? calEventLink_(ev) : '';
  const cutTasks = cutTasksArg_(a);
  const cm = { subject: str_(a && a.subject, 200).trim() || (a && a.dateMoved ? 'Új időpont: ' + p.name + ' – ' + fmtHuDate_(p.date) + (p.endDate && p.endDate > p.date ? ' – ' + fmtHuDate_(p.endDate) : '') : ''), intro: str_(a && a.intro, 1000).trim() || (a && a.dateMoved ? 'Módosult a projekt időpontja – az új beosztásod:' : ''), note: str_(a && a.note, 3000).trim(), custom: {}, cutTasks: cutTasks };
  if (a && a.custom && typeof a.custom === 'object') Object.keys(a.custom).slice(0, 60).forEach(k => { const h = sigSanitize_(String(a.custom[k] || ''), 30000); if (h) cm.custom[k] = h; });   // kézzel átírt levelek
  const sent = [], failed = [], changedNames = []; let stepped = false;
  const sentTo = [];
  toNotify.forEach(m => { const ch = isChanged(m); try { if (crewFinalMail_(u, p, m, lead, link, ch, cm)) { sent.push(m.name); sentTo.push({ name: m.name, email: m.email }); if (ch) changedNames.push(m.name); } } catch (e) { failed.push(m.name); } });
  const saved = withLock_(() => {
    const r2 = findRow_(sh, pid), q = readRow_('projects', sh, r2);
    q.crewFinal = JSON.stringify({ at: now_(), by: u.name, ids: members.map(m => m.id).sort(), notified: sent, sentTo: sentTo, sigs: sigs });
    if (p.calEventId && !q.calEventId) q.calEventId = p.calEventId;
    if (!q.status || q.status === 'tervezes' || q.status === 'egyeztetes') { q.prevStatus = q.status || 'tervezes'; q.status = q.eventType === 'Videóvágás' ? 'utomunka' : 'helyszin'; stepped = true;   // videóvágás: rögtön Utómunka
      const sd = String(q.stepsDone || '').split(',').filter(String); if (sd.indexOf('tervezes') < 0) sd.push('tervezes'); q.stepsDone = sd.join(','); }   // véglegesített csapat → Helyszíni munka
    q.updatedAt = now_(); q.updatedBy = u.name;
    putRow_('projects', sh, q, r2); dbFlush_();
    return q;
  });
  logEvent_(u, 'Csapat véglegesítve', p.name, members.length + ' fő · e-mail: ' + sent.length + (failed.length ? ' · sikertelen: ' + failed.length : '') + (stepped ? ' · Állapot: Tervezés → ' + (p.eventType === 'Videóvágás' ? 'Utómunka' : 'Helyszíni munka') : ''));
  return { project: projectView_(fullProject_(saved), u), sent: sent, sentTo: sentTo, changed: changedNames, failed: failed, noEmail: members.filter(m => valid.indexOf(m) < 0).map(m => m.name), calendarNotified: calNotified, link: link, mailPaused: !mailOn_(), stepped: stepped };
}


/* ===== Utómunka-instrukciók a projekten (az összes videóra / fotóra vonatkozó megjegyzések a vágónak) =====
 * Tárolás: bigPut_('PN_<projekt>') – [{id, at, by, t, done:{by,at}|null, cm:[{at, by, t}]}], a legfrissebb elöl. A munkalap oszlopai érintetlenek. */
const PN_PFX_ = kind => kind === 'crew' ? 'SN_' : kind === 'shoot' ? 'FB_' : 'PN_';
function pnLoad_(pid, kind) { try { const l = JSON.parse(bigGet_(PN_PFX_(kind) + pid) || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return []; } }
function pnSave_(pid, l, kind) { bigPut_(PN_PFX_(kind) + pid, JSON.stringify(l.slice(0, 40))); }
function pnPost_(pid, kind) {   // a projekt utómunkásai: a vágói beosztás és a videók / fotók kijelölt utómunkása; kind 'crew': a projekt stábja (projektvezető + minden nem értékesítői szerep; a vágó is látja – Ervin, 2026-12-01)
  const ids = {}; readAll_('crewAssign').forEach(r => { if (r.projectId !== pid) return; const rl = String(r.role || ''); if (kind === 'shoot' ? /operatőr|drón/i.test(rl) : kind === 'crew' ? ['Értékesítő', 'Ajánlói jutalék'].indexOf(rl) < 0 : /vágó|utómunk|fotós/i.test(rl)) ids[r.crewId] = 1; });   // shoot: a projekt operatőrei (a vágó visszajelzésének címzettjei)
  const sh = sheetFor_('projects'), row = findRow_(sh, pid), p = row ? readRow_('projects', sh, row) : null; if (!p) throw new Error('A projekt nem található.');
  if (kind === 'shoot') { readAll_('crewAssign').forEach(r => { if (r.projectId === pid && r.role === 'Vágó') delete ids[r.crewId]; }); }   /* a vágó maga nem címzett, akkor sem, ha ő is forgatott (Ervin, 2026-12-01) */
  else if (kind === 'crew') { if (p.lead) ids[p.lead] = 1; } else { const onP = {}; readAll_('crewAssign').forEach(r => { if (r.projectId === pid) onP[r.crewId] = 1; }); parseVideos_(p.videos).forEach(v => { if (v.editor && onP[v.editor]) ids[v.editor] = 1; }); }
  return { p: p, crew: readAll_('crew').filter(c => ids[c.id]) };
}
function pnCan_(u, pid, write, kind) {
  if (u.role === 'admin' || u.role === 'editor') return pnPost_(pid, kind);
  if (kind === 'shoot') {   /* Visszajelzés a forgatásról: a projekt vágója írja, a projekt operatőrei olvassák és hozzászólhatnak; más nem látja (Ervin, 2026-12-01) */
    const x = pnPost_(pid, 'shoot'), cut = !!u.crewId && readAll_('crewAssign').some(r => r.projectId === pid && r.crewId === u.crewId && r.role === 'Vágó'), op = !!u.crewId && x.crew.some(c => c.id === u.crewId);
    if (!(cut || (op && write !== 'lead'))) throw new Error('FORBIDDEN: ehhez nincs jogosultságod.');
    x.writer = cut; return x; }
  const x = pnPost_(pid, kind); if (write === 'lead' || !u.crewId || !x.crew.some(c => c.id === u.crewId)) throw new Error('FORBIDDEN: ehhez nincs jogosultságod.');
  return x;
}
function postNotes_(u, a) { const pid = str_(a && a.projectId, 64), kind = a && a.kind === 'crew' ? 'crew' : a && a.kind === 'shoot' ? 'shoot' : 'post', x = pnCan_(u, pid, '', kind), L = pnLoad_(pid, kind);
  /* aki később került a projektre (pl. a vágó a stáb-instrukcióknál), a korábbi bejegyzések csatolmányaihoz is megkapja a csendes megtekintési jogot – csak a saját projektjénél, csak a saját címére */
  if (u.crewId && u.role !== 'admin' && u.role !== 'editor') { try { const em = String(u.email || '').trim().toLowerCase(), ids = []; L.forEach(n => (n.files || []).forEach(f => { if (f && /^[\w-]{10,200}$/.test(String(f.id || ''))) ids.push(String(f.id)); }));
    if (ids.length && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) vupShare_(ids.slice(0, 60), [em]); } catch (e) { Logger.log('Instrukció-megosztás (utólag): ' + e); } }
  return pnOut_(u, x, L); }
/* a projektvezető / ügyvezető a levél címzettjeit is látja (pipálható lista); a szakember nem (adatvédelem) */
function pnOut_(u, x, notes) { const o = { notes: notes }; if (u.role === 'admin' || u.role === 'editor' || x.writer) {   /* a forgatási visszajelzést író vágó is kiválaszthatja, melyik operatőr kapjon levelet – csak becenév, e-mail-cím nélkül (Ervin, 2026-12-01) */ const me = String(u.email || '').trim().toLowerCase(); o.rcpt = x.crew.filter(c => String(c.email || '').trim().toLowerCase() !== me || !me).map(c => ({ id: c.id, name: String(c.nick || c.name || ''), mail: /@/.test(String(c.email || '')) })); } return o; }
function postNoteAct_(u, a) {
  a = a || {}; const kind = a.kind === 'crew' ? 'crew' : a.kind === 'shoot' ? 'shoot' : 'post', LBL = kind === 'crew' ? 'stáb' : 'utómunka', pid = str_(a.projectId, 64), act = String(a.act || ''), t = str_(a.text, act === 'add' ? 12000 : 1000).trim();
  const plain = v => String(v || '').replace(/<\s*br\s*\/?>/gi, '\n').replace(/<\/(p|div|li|h\d)>/gi, '\n').replace(/<li[^>]*>/gi, '• ').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/\n{3,}/g, '\n\n').replace(/\*\*(?=\S)(.+?)\*\*/g, '$1').replace(/\[(\/?(u|s|color|font|size)(=[^\]]*)?|center|right|justify|indent=\d)\]/g, '').trim();   // a formázott instrukció az e-mailben szövegként (a jelölések nélkül)
  const x = pnCan_(u, pid, act === 'add' || act === 'del' ? 'lead' : 'any', kind);
  const files = act === 'add' ? pnFilesCheck_(u, pid, kind, a.files) : [];   // csatolt dokumentumok: csak a projekt saját anyag-mappájába feltöltött fájl
  if (files.length) { try { vupShare_(files.map(f => f.id), x.crew.map(c => String(c.email || '').trim().toLowerCase()).concat(x.writer ? [String(u.email || '').trim().toLowerCase()] : []).filter(e => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)).slice(0, 25)); } catch (e) { Logger.log('Instrukció-megosztás: ' + e); } }   // csak az adott projekt stábja kap (csendes) megtekintési jogot
  let note = null;
  withLock_(() => {
    const l = pnLoad_(pid, kind);
    if (act === 'add') { if (plain(t).length < 2 && !files.length) throw new Error('Írd be az instrukciót.');
      { const dup = l.find(n => n.by === u.name && n.t === t && String(n.at) >= Utilities.formatDate(new Date(Date.now() - 600000), SHEET_TZ, 'yyyy-MM-dd HH:mm:ss')); if (dup) { note = dup; a.notify = false; return; } }   /* ugyanaz a bejegyzés másodszor (dupla koppintás / hálózati újrapróbálás): nem kerül be újra, levél sem megy ki kétszer */
      note = { id: Utilities.getUuid().slice(0, 8), at: now_(), by: u.name, t: t, done: null, cm: [] }; if (files.length) note.files = files; l.unshift(note); }
    else { note = l.find(n => n.id === str_(a.id, 20)); if (!note) throw new Error('A bejegyzés nem található.');
      if (act === 'comment') { if (t.length < 1) throw new Error('Írj valamit.'); { const lc = (note.cm || [])[(note.cm || []).length - 1]; if (lc && lc.by === u.name && lc.t === t && String(lc.at) >= Utilities.formatDate(new Date(Date.now() - 600000), SHEET_TZ, 'yyyy-MM-dd HH:mm:ss')) { a.__dup = 1; return; } } note.cm = (note.cm || []).concat([{ at: now_(), by: u.name, t: t }]).slice(-30); }
      else if (act === 'done') note.done = a.done ? { by: u.name, at: now_() } : null;
      else if (act === 'del') throw new Error('Az instrukció nem törölhető.');   /* a stáb már megkapta – a nyom megmarad */
      else throw new Error('Ismeretlen művelet.'); }
    pnSave_(pid, l, kind); dataBump_();
  });
  // értesítés: új instrukciónál az utómunkásoknak; hozzászólásnál a bejegyzés írójának és a többi hozzászólónak (aki nem maga)
  try {
    const url = appUrl_() + '#p=' + pid, pn = x.p.name, me = String(u.email || '').toLowerCase();
    let to = [];
    if (act === 'add' && a.notify !== false) { const skip = Array.isArray(a.skip) ? a.skip.map(v => String(v)) : []; to = x.crew.filter(c => skip.indexOf(String(c.id)) < 0).map(c => String(c.email || '').trim()); }   // a kipipált címzettek nem kapják meg (Ervin, 2026-11-28)
    if (act === 'comment' && !a.__dup) { const names = [note.by].concat((note.cm || []).map(c => c.by)); const users = loadUsers_(); to = names.map(n => { const us = users.find(z => z.name === n), cr = readAll_('crew').find(c => c.name === n); return String((us && us.email) || (cr && cr.email) || '').trim(); }); }
    to = to.filter((m, i) => m && /@/.test(m) && m.toLowerCase() !== me && to.indexOf(m) === i);
    if (to.length) {
      const head = kind === 'shoot' ? (act === 'add' ? nick_(u.name, u.email) + ' visszajelzést írt a forgatásról' : nick_(u.name, u.email) + ' hozzászólt egy forgatási visszajelzéshez') : act === 'add' ? nick_(u.name, u.email) + ' új ' + LBL + '-instrukciót írt' : nick_(u.name, u.email) + ' hozzászólt egy ' + LBL + '-instrukcióhoz', tt = act === 'add' ? plain(t) : t, nt = plain(note.t), body = act === 'add' ? tt : tt + '\n\n(Az instrukció: ' + nt + ')';
      const F = act === 'add' ? (note.files || []) : [], ft = F.length ? '\n\nCsatolt dokumentumok:\n' + F.map(f => '• ' + f.name + ' (' + f.size + '): ' + f.url).join('\n') : '', fh = F.length ? '<p style="margin:12px 0 4px"><b>Csatolt dokumentumok:</b></p><ul style="margin:0 0 12px;padding-left:18px">' + F.map(f => '<li>📎 <a href="' + escapeHtml_(f.url) + '">' + escapeHtml_(f.name) + '</a> <span style="color:#667788">(' + escapeHtml_(f.size) + ')</span></li>').join('') + '</ul>' : '';
      gmailSend_(to.join(','), (act === 'add' ? (kind === 'shoot' ? 'Visszajelzés a forgatásról: ' : kind === 'crew' ? 'Stáb-instrukció: ' : 'Utómunka-instrukció: ') : kind === 'shoot' ? 'Hozzászólás a visszajelzéshez: ' : 'Hozzászólás az instrukcióhoz: ') + pn, (act === 'comment' ? nick_(u.name, u.email) + ': ' + body : head + '\n\n' + body) + ft + '\n\n' + url,   /* hozzászólásnál név, majd rögtön az üzenet (Ervin, 2026-12-09) */   /* a projekt neve a tárgyban van – a levélben nem ismételjük */
        mailOptsFor_(u, '<p><b>' + escapeHtml_(head) + '</b></p><div style="padding:10px 12px;background:#fff7e0;border-left:4px solid #e0a800">' + (act === 'add' ? pnMailHtml_(t) : mdMail_(tt)) + '</div>' + (act === 'comment' ? '<div style="color:#666;font-size:13px">Az instrukció: ' + pnMailHtml_(note.t) + '</div>' : '') + fh + '<p><a href="' + escapeHtml_(url) + '">A projekt megnyitása</a></p>'));
    }
  } catch (e) { Logger.log('Instrukció e-mail: ' + e); }
  logEvent_(u, kind === 'shoot' ? 'Visszajelzés a forgatásról' : kind === 'crew' ? 'Stáb-instrukció' : 'Utómunka-instrukció', x.p.name, { add: 'új', comment: 'hozzászólás', done: a.done ? 'kész' : 'visszavonva', del: 'törölve' }[act] || act);
  return pnOut_(u, x, pnLoad_(pid, kind));
}

/* a formázott instrukció a levélben is formázva (Ervin, 2026-12-01): csak az engedélyezett jelölések maradnak (félkövér, dőlt, aláhúzott,
   felsorolás, bekezdés, sortörés, http(s)/mailto link) – minden más címke és tulajdonság kimarad; a régi, sima szöveges bejegyzés a mdMail_-lel */
function pnMailHtml_(t) { t = String(t || ''); if (!/<\/?(b|i|u|ul|ol|li|div|br|a|p|strong|em)\b/i.test(t)) return mdMail_(t);
  return t.split(/(<[^>]*>)/).map(x => { if (x.charAt(0) !== '<') return x.replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const m = /^<\s*(\/?)\s*([a-z0-9]+)([^>]*)>$/i.exec(x); if (!m) return ''; const cl = m[1], tg = m[2].toLowerCase();
    if (tg === 'br') return '<br>'; if (tg === 'strong') return '<' + cl + 'b>'; if (tg === 'em') return '<' + cl + 'i>';
    if (tg === 'div' || tg === 'p') return cl ? '</div>' : '<div style="margin:0 0 8px">';
    if (tg === 'ul' || tg === 'ol') return cl ? '</' + tg + '>' : '<' + tg + ' style="margin:4px 0 8px;padding-left:22px">';
    if (/^(b|i|u|li)$/.test(tg)) return '<' + cl + tg + '>';
    if (tg === 'a') { if (cl) return '</a>'; const h = /href\s*=\s*"([^"]*)"/i.exec(m[3]) || /href\s*=\s*'([^']*)'/i.exec(m[3]); const u = h ? h[1].replace(/&amp;/g, '&') : ''; return /^(https?:|mailto:|tel:)/i.test(u) ? '<a href="' + escapeHtml_(u) + '" style="color:#2f5f9e">' : '<a>'; }
    return ''; }).join(''); }

/* ===== Dokumentumok csatolása az instrukcióhoz (Ervin, 2026-12-01: „lehessen dokumentumokat feltölteni”) =====
   Ugyanaz a feltöltés, mint a videó hozzászólásánál: a böngésző közvetlenül a Drive-ba tölt (tartalék: darabolva az appon át).
   Helye: a projekt Drive-mappája / „Stáb-anyagok” (stáb-instrukció) vagy „Utómunka-anyagok”. Csak a vezetők csatolhatnak; a fájlt a bejegyzés
   mentésekor a projekt adott csapata (és csak az) kapja meg csendes megtekintési joggal. */
const PN_SUB_ = kind => kind === 'crew' ? 'Stáb-anyagok' : kind === 'shoot' ? 'Visszajelzés a forgatásról' : 'Utómunka-anyagok';
function pnUpStart_(u, a) {
  a = a || {}; const kind = a.kind === 'crew' ? 'crew' : a.kind === 'shoot' ? 'shoot' : 'post', pid = str_(a.projectId, 64); pnCan_(u, pid, 'lead', kind);
  const name = String(a.name || '').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '-').trim().slice(0, 150) || 'dokumentum', size = Math.round(Number(a.size) || 0);
  if (CUP_BAD.test(name)) throw new Error('Ilyen típusú fájl (program, parancsfájl) nem tölthető fel. Ha mégis szükséges, csomagold ZIP-be.');
  if (!(size > 0)) throw new Error('Üres fájl nem tölthető fel.'); if (size > CUP_MAX) throw new Error('A fájl legfeljebb 300 MB lehet. Nagyobb anyagot letöltési linkkel küldj.');
  const C = CacheService.getScriptCache(), dk = 'vupN_' + u.id + '_' + today_(), n = Number(C.get(dk) || 0); if (n >= 150) throw new Error('Mára elérted a feltölthető fájlok számát.'); C.put(dk, String(n + 1), 21600);
  const mime = /^[\w.+-]+\/[\w.+-]+$/.test(String(a.mime || '')) ? String(a.mime) : 'application/octet-stream';
  const folder = upFolder_(u, pid, PN_SUB_(kind)), fname = uniqueName_(folder, name);
  const og = upOrigin_(a.origin), meta = { name: fname, parents: [folder.getId()], mimeType: mime, description: u.name + ' csatolta az instrukcióhoz' };
  let dErr = og ? '' : 'origin: ' + String(a.origin || '').slice(0, 80);
  const dloc = og ? (() => { try { return upSession_(meta, mime, size, og); } catch (e) { dErr = String(e.message || e).slice(0, 200); return ''; } })() : '', loc = dloc ? '' : upSession_(meta, mime, size, '');
  const id = Utilities.getUuid(); C.put('pup_' + id, JSON.stringify({ loc: loc, meta: meta, mime: mime, p: pid, kind: kind, name: fname, size: size, uid: u.id }), 21600);
  return { upId: id, chunk: CUP_CHUNK, name: fname, direct: dloc, dErr: dErr };
}
function pnUpRec_(u, upId) { const raw = CacheService.getScriptCache().get('pup_' + str_(upId, 64)); if (!raw) throw new Error('A feltöltés lejárt – kérlek, kezdd újra.'); const r = JSON.parse(raw); if (r.uid !== u.id) throw new Error('Hibás feltöltés.'); return r; }
function pnUpOut_(r, fid) { const mb = r.size / 1048576; return { done: true, fileId: fid, name: r.name, url: 'https://drive.google.com/file/d/' + fid + '/view', size: mb >= 1 ? (Math.round(mb * 10) / 10).toString().replace('.', ',') + ' MB' : Math.max(1, Math.round(r.size / 1024)) + ' KB' }; }
function pnUpChunk_(u, a) {
  a = a || {}; const upId = str_(a.upId, 64), r = pnUpRec_(u, upId);
  const bytes = Utilities.base64Decode(String(a.b64 || '')), off = Math.round(Number(a.offset) || 0), end = off + bytes.length - 1;
  if (!bytes.length || end >= r.size || (bytes.length !== CUP_CHUNK && end !== r.size - 1)) throw new Error('Hibás feltöltési darab.');
  const res = UrlFetchApp.fetch(upLoc_(r, 'pup_' + upId), { method: 'put', contentType: 'application/octet-stream', payload: bytes, muteHttpExceptions: true, headers: { 'Content-Range': 'bytes ' + off + '-' + end + '/' + r.size } });
  const code = res.getResponseCode();
  if (code === 308) { const rg = String(res.getHeaders()['Range'] || res.getHeaders()['range'] || ''), m = /-(\d+)$/.exec(rg); return { next: m ? Number(m[1]) + 1 : end + 1 }; }
  if (code !== 200 && code !== 201) throw new Error('A feltöltés megszakadt (' + code + ') – kérlek, próbáld újra.');
  const f = JSON.parse(res.getContentText() || '{}'); CacheService.getScriptCache().remove('pup_' + upId); return pnUpOut_(r, f.id);
}
function pnUpDone_(u, a) { a = a || {}; const upId = str_(a.upId, 64), r = pnUpRec_(u, upId), fid = upVerify_(r, a.fileId); CacheService.getScriptCache().remove('pup_' + upId); return pnUpOut_(r, fid); }
/* a bejegyzéshez csatolt fájlok ellenőrzése: legfeljebb 10, mindegyik a projekt adott anyag-mappájában van (más fájlt így nem lehet „csatolni”) */
function pnFilesCheck_(u, pid, kind, L) {
  if (!Array.isArray(L) || !L.length) return []; if (L.length > 10) throw new Error('Egy instrukcióhoz legfeljebb 10 dokumentum csatolható.');
  const folderId = upFolder_(u, pid, PN_SUB_(kind)).getId();
  return L.map(x => { const id = String(x && x.id || ''); if (!/^[\w-]{10,200}$/.test(id)) throw new Error('Hibás csatolmány.');
    const f = DriveApp.getFileById(id), par = f.getParents(); let ok = false; while (par.hasNext()) if (par.next().getId() === folderId) { ok = true; break; }
    if (!ok || f.isTrashed()) throw new Error('A csatolmány nem található – töltsd fel újra.');
    const mb = f.getSize() / 1048576; return { id: id, name: String(f.getName()).slice(0, 150), url: 'https://drive.google.com/file/d/' + id + '/view', size: mb >= 1 ? (Math.round(mb * 10) / 10).toString().replace('.', ',') + ' MB' : Math.max(1, Math.round(f.getSize() / 1024)) + ' KB' }; });
}

/** Egyszeri pótlás: a nyitott projekteknél az előadásrögzítés utómunkái (előadások, összefoglaló, kivágások) is megjelennek a vágási táblán. */
function erVideosOnce_() {
  const P = PropertiesService.getScriptProperties(); if (P.getProperty('ER_VIDEOS_1')) return;
  withLock_(() => {
    const sh = sheetFor_('projects'), asg = readAll_('crewAssign');
    readAll_('projects').forEach(x => { if (['atadva', 'lemondva'].indexOf(x.status) >= 0) return; if (!(Number(x.er_post_n) > 0 || Number(x.er_summary) > 0 || Number(x.er_clips) > 0 || flagOn_(x.er_post))) return;
      const row = findRow_(sh, x.id); if (!row) return; const p = readRow_('projects', sh, row);
      if (!(Number(p.er_post_n) > 0) && flagOn_(p.er_post)) p.er_post_n = 1;
      const cut = [...new Set(asg.filter(a => a.projectId === x.id && a.role === 'Vágó').map(a => String(a.crewId)))];
      const before = String(p.videos || ''); p.videos = JSON.stringify(videosEnsure_(p, cut)); if (p.videos !== before) putRow_('projects', sh, p, row); });
    dataBump_(); dbFlush_();
  });
  P.setProperty('ER_VIDEOS_1', new Date().toISOString());
}

/* ===== Ügyfél fájlfeltöltése a jóváhagyó oldalon (logó, grafika, arculat, segédlet) =====
   A fájl darabokban (≤ 8 MB) jön; a szerver a Drive „folytatható feltöltés” munkamenetébe írja, így nagy fájl is átmegy (max. 300 MB).
   Helye: a projekt Drive-mappája / „Ügyféltől kapott anyagok”. Kész feltöltés után: bejegyzés a videó hozzászólásai közé (linkkel) és e-mail annak, aki a videót kiküldte. */
const CUP_MAX = 300 * 1024 * 1024, CUP_CHUNK = 8 * 1024 * 1024, CUP_BAD = /\.(exe|msi|bat|cmd|com|scr|ps1|vbs|js|jse|wsf|jar|apk|app|dmg|pkg|sh|cpl|reg|lnk|hta|iso)$/i;
function cupCtx_(t, vid) {
  const o = clientTokenRead_(t); if (o.pv) throw new Error('Ez csak előnézet – itt nem lehet fájlt feltölteni.');
  if (o.vs && o.vs.length > 1) { vid = str_(vid, 40); if (o.vs.indexOf(vid) < 0) throw new Error('Válaszd ki a videót.'); o.v = vid; }
  const r = clientVideo_(o); return { o: o, r: r, who: { id: 'client', name: clientFirst_(r.p, String(o.c || '').split(',')[0]), email: '', role: 'editor', crewId: '' } };
}
/* Közvetlen feltöltés (2026-11-29): a böngésző a fájlt egyenesen a Google Drive-ba küldi (a háttér csak a feltöltési munkamenetet nyitja meg
   és a végén ellenőrzi a fájlt) – így nem megy át minden 8 MB-os darab base64-ben a Vercelen és az Apps Scripten, ami lassú volt.
   A munkamenetet a böngésző saját címével (Origin) nyitjuk, ezért a Drive engedi a böngészőből érkező feltöltést. Ha mégsem megy,
   a felület automatikusan a régi, darabolós úton tölt fel. */
function upOrigin_(o) { o = String(o || '').trim().replace(/\/+$/, ''); return /^https:\/\/([a-z0-9-]+\.)*lumosmotion\.(hu|com)$/i.test(o) || o === FRONTEND_URL ? o : ''; }
function upSession_(meta, mime, size, origin) {
  const h = { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), 'X-Upload-Content-Type': mime, 'X-Upload-Content-Length': String(size) }; if (origin) h.Origin = origin;
  const res = UrlFetchApp.fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&supportsAllDrives=true&fields=id,name,size', { method: 'post', contentType: 'application/json; charset=UTF-8', muteHttpExceptions: true, headers: h, payload: JSON.stringify(meta) });
  const loc = res.getHeaders()['Location'] || res.getHeaders()['location']; if (res.getResponseCode() >= 300 || !loc) throw new Error('A feltöltés most nem indítható (' + res.getResponseCode() + '). Kérlek, próbáld újra.');
  return loc; }
/** a böngészőből közvetlenül feltöltött fájl ellenőrzése: ugyanaz a név és méret, mint amire a munkamenet szólt (más fájlt így nem lehet „késznek” jelenteni) */
function upVerify_(rec, fileId) {
  fileId = String(fileId || ''); if (!/^[\w-]{10,200}$/.test(fileId)) throw new Error('Hibás feltöltés.');
  const res = UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(fileId) + '?fields=id,name,size,trashed&supportsAllDrives=true', { muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() } });
  if (res.getResponseCode() !== 200) throw new Error('A feltöltött fájl nem található – kérlek, próbáld újra.');
  const f = JSON.parse(res.getContentText() || '{}'); if (f.trashed || f.name !== rec.name || Number(f.size) !== Number(rec.size)) throw new Error('A feltöltés nem lett teljes – kérlek, próbáld újra.');
  return f.id; }
/** a feltöltési almappa (pl. „Anyagok a vágáshoz”) azonosítója 6 óráig gyorsítótárban – a feltöltés indítása így nem keresgél minden alkalommal a Drive-ban */
function upFolder_(who, pid, sub) {
  const C = CacheService.getScriptCache(), k = 'upf_' + pid + '_' + Utilities.base64EncodeWebSafe(sub).slice(0, 40), id = C.get(k);
  if (id) { try { const f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (e) {} }
  const f = folderPath_(DriveApp.getFolderById(createProjectFolder_(who, { id: pid }).folderId), sub, {}); C.put(k, f.getId(), 21600); return f; }
/** a darabolós (tartalék) munkamenet csak akkor nyílik meg, ha a közvetlen feltöltés nem sikerült – az indítás így egy Drive-hívással rövidebb */
function upLoc_(r, key) { if (r.loc) return r.loc; r.loc = upSession_(r.meta, r.mime, r.size, ''); CacheService.getScriptCache().put(key, JSON.stringify(r), 21600); return r.loc; }
function clientUpStart_(t, vid, name, mime, size, origin) {
  const c = cupCtx_(t, vid); name = String(name || '').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '-').trim().slice(0, 150) || 'fajl'; size = Math.round(Number(size) || 0);
  if (CUP_BAD.test(name)) throw new Error('Ilyen típusú fájl (program, parancsfájl) nem tölthető fel. Ha mégis szükséges, csomagold ZIP-be.');
  if (!(size > 0)) throw new Error('Üres fájl nem tölthető fel.'); if (size > CUP_MAX) throw new Error('A fájl legfeljebb 300 MB lehet. Nagyobb anyagot (pl. videót) kérlek, letöltési linkkel küldj.');
  const C = CacheService.getScriptCache(), dk = 'cupN_' + c.o.p + '_' + Utilities.formatDate(new Date(), SHEET_TZ, 'yyyyMMdd'), n = Number(C.get(dk) || 0); if (n >= 40) throw new Error('Mára elérted a feltölthető fájlok számát. Kérlek, holnap folytasd, vagy küldj letöltési linket.'); C.put(dk, String(n + 1), 21600);
  mime = /^[\w.+-]+\/[\w.+-]+$/.test(String(mime || '')) ? String(mime) : 'application/octet-stream';
  const folder = upFolder_(c.who, c.o.p, 'Ügyféltől kapott anyagok');
  const fname = uniqueName_(folder, name);
  const og = upOrigin_(origin), meta = { name: fname, parents: [folder.getId()], mimeType: mime, description: 'Az ügyfél töltötte fel a jóváhagyó oldalon · ' + c.r.p.name + ' · ' + c.r.v.name };
  const dloc = og ? (() => { try { return upSession_(meta, mime, size, og); } catch (e) { return ''; } })() : '', loc = dloc ? '' : upSession_(meta, mime, size, '');   // közvetlen munkamenet; a darabolós csak ha az nem nyílt meg
  const id = Utilities.getUuid(); C.put('cup_' + id, JSON.stringify({ loc: loc, meta: meta, mime: mime, p: c.o.p, v: c.o.v, name: fname, size: size, t: String(t).slice(0, 40) }), 21600);
  return { upId: id, chunk: CUP_CHUNK, name: fname, direct: dloc };
}
function clientUpChunk_(t, upId, offset, b64) {
  const C = CacheService.getScriptCache(), raw = C.get('cup_' + str_(upId, 64)); if (!raw) throw new Error('A feltöltés lejárt – kérlek, kezdd újra.');
  const u = JSON.parse(raw); if (String(t).slice(0, 40) !== u.t) throw new Error('Hibás feltöltés.');
  const bytes = Utilities.base64Decode(String(b64 || '')), off = Math.round(Number(offset) || 0), end = off + bytes.length - 1;
  if (!bytes.length || end >= u.size || (bytes.length !== CUP_CHUNK && end !== u.size - 1)) throw new Error('Hibás feltöltési darab.');
  const res = UrlFetchApp.fetch(upLoc_(u, 'cup_' + str_(upId, 64)), { method: 'put', contentType: 'application/octet-stream', payload: bytes, muteHttpExceptions: true, headers: { 'Content-Range': 'bytes ' + off + '-' + end + '/' + u.size } });
  const code = res.getResponseCode();
  if (code === 308) { const rg = String(res.getHeaders()['Range'] || res.getHeaders()['range'] || ''), m = /-(\d+)$/.exec(rg); return { next: m ? Number(m[1]) + 1 : end + 1 }; }
  if (code !== 200 && code !== 201) throw new Error('A feltöltés megszakadt (' + code + ') – kérlek, próbáld újra.');
  const f = JSON.parse(res.getContentText() || '{}'); C.remove('cup_' + upId);
  return cupDone_(t, u, f.id);
}
function clientUpDone_(t, upId, fileId) {
  const C = CacheService.getScriptCache(), raw = C.get('cup_' + str_(upId, 64)); if (!raw) throw new Error('A feltöltés lejárt – kérlek, kezdd újra.');
  const u = JSON.parse(raw); if (String(t).slice(0, 40) !== u.t) throw new Error('Hibás feltöltés.');
  const fid = upVerify_(u, fileId); C.remove('cup_' + upId); return cupDone_(t, u, fid);
}
/** kész feltöltés: PISZKOZAT – a videónál várakozik (upPend), és az ügyfél döntésével (módosításkérés / jóváhagyás) együtt kerül a hozzászólásba és az értesítőbe.
    Ha 24 órán belül nem küldi el, az éjszakai karbantartás a Drive kukájába teszi (cupPendCleanup_). */
const CUP_SZ_ = n => { const mb = n / 1048576; return mb >= 1 ? (Math.round(mb * 10) / 10).toString().replace('.', ',') + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; };
function cupPendList_(v) { const lim = Date.now() - 24 * 3600e3; return (v.upPend || []).filter(x => x && x.fid && new Date(x.at).getTime() > lim).map(x => ({ id: x.fid, name: x.name, size: x.size })); }
function cupDone_(t, u, fileId) {
  const c = cupCtx_(t, u.v), url = 'https://drive.google.com/file/d/' + fileId + '/view', sz = CUP_SZ_(u.size);
  withLock_(() => { const sh = sheetFor_('projects'), row = findRow_(sh, u.p); if (!row) return; const p = readRow_('projects', sh, row), vids = parseVideos_(p.videos), v = vids.find(x => x.id === u.v); if (!v) return;
    v.upPend = (v.upPend || []).concat([{ fid: fileId, name: String(u.name), size: sz, url: url, at: new Date().toISOString(), by: c.who.name }]).slice(-30); p.videos = JSON.stringify(vids); putRow_('projects', sh, p, row); dbFlush_(); });
  try { vupShare_([fileId], vupEditorEmails_(u.p)); } catch (e) {}
  return { done: true, id: fileId, name: u.name, size: sz };
}
/** az ügyfél leveszi a még el nem küldött fájlt: kikerül a várakozók közül, és a Drive kukájába kerül */
function clientUpDel_(t, vid, fid) {
  const c = cupCtx_(t, str_(vid, 40)), o = clientTokenRead_(t); fid = str_(fid, 100); let hit = false;
  withLock_(() => { const sh = sheetFor_('projects'), row = findRow_(sh, o.p); if (!row) return; const p = readRow_('projects', sh, row), vids = parseVideos_(p.videos), v = vids.find(x => x.id === c.r.v.id); if (!v) return;
    const L = v.upPend || []; hit = L.some(x => x.fid === fid); if (!hit) return; v.upPend = L.filter(x => x.fid !== fid); p.videos = JSON.stringify(vids); putRow_('projects', sh, p, row); dbFlush_(); });
  if (hit) { try { DriveApp.getFileById(fid).setTrashed(true); } catch (e) {} }
  return { ok: hit };
}
/** döntéskor: a várakozó fájlok sorai ([file]link|név|méret) – a hozzászólásba és a levelekbe ezekkel együtt kerül az üzenet; utána a várakozó lista kiürül */
function cupPendTake_(o) { let L = [];
  withLock_(() => { const sh = sheetFor_('projects'), row = findRow_(sh, o.p); if (!row) return; const p = readRow_('projects', sh, row), vids = parseVideos_(p.videos), v = vids.find(x => x.id === o.v); if (!v || !(v.upPend || []).length) return;
    L = v.upPend; v.upPend = []; p.videos = JSON.stringify(vids); putRow_('projects', sh, p, row); dbFlush_(); });
  return L.map(x => '[file]' + x.url + '|' + String(x.name).replace(/[|\n]/g, ' ') + '|' + x.size); }
/** éjszakai karbantartás: a 24 óránál régebbi, el nem küldött ügyfél-feltöltések a Drive kukájába (30 napig visszaállítható) */
function cupPendCleanup_() { const lim = Date.now() - 24 * 3600e3, trash = [];
  withLock_(() => { const sh = sheetFor_('projects'); readAll_('projects').forEach(p0 => { if (String(p0.videos || '').indexOf('upPend') < 0) return; const row = findRow_(sh, p0.id); if (!row) return;
    const p = readRow_('projects', sh, row), vids = parseVideos_(p.videos); let ch = false;
    vids.forEach(v => { const L = v.upPend || [], keep = L.filter(x => new Date(x.at).getTime() > lim); if (keep.length !== L.length) { L.filter(x => keep.indexOf(x) < 0).forEach(x => trash.push(x.fid)); v.upPend = keep; ch = true; } });
    if (ch) { p.videos = JSON.stringify(vids); putRow_('projects', sh, p, row); } }); dbFlush_(); });
  trash.forEach(fid => { try { DriveApp.getFileById(fid).setTrashed(true); } catch (e) {} }); return trash.length; }

/* ===== Belső fájlcsatolás a videó hozzászólásához (vezetők és a projekt vágója): logó, grafika, segédanyag a vágáshoz =====
   Ugyanúgy darabokban, a Drive folytatható feltöltésével (max. 300 MB); helye: a projekt Drive-mappája / „Anyagok a vágáshoz”.
   Kész feltöltés után a link a hozzászólás szövegébe kerül (a felület teszi be), és a hozzászólással együtt megy ki. */
function vupCheck_(u, pid, vid) {
  const mgr = u.role === 'admin' || u.role === 'editor';
  if (!mgr && !readAll_('crewAssign').some(r => r.projectId === pid && r.crewId === u.crewId && r.role === 'Vágó')) throw new Error('FORBIDDEN: Csak a vezetők és a projekt vágója csatolhat fájlt.');
  const p = readAll_('projects').find(x => x.id === pid); if (!p) throw new Error('A projekt nem található.');
  const v = parseVideos_(p.videos).find(x => x.id === vid); if (!v) throw new Error('A videó nem található.');
  return { p: p, v: v };
}
/* Előkészítés (Ervin, 2026-12-01: „sokat kell várni a feltöltés indítására”): amíg a felhasználó a fájlt választja / húzza, a felület
   ezt hívja – a jogosultság-ellenőrzés és a projekt „Anyagok a vágáshoz” mappájának megkeresése/létrehozása (gyorsítótárba) így már megvan,
   mire a fájl kiválasztása után a feltöltés indul; a vidUpStart_ ekkor csak a munkamenetet nyitja meg. */
function vidUpPrep_(u, a) {
  a = a || {}; const pid = str_(a.projectId, 64), vid = str_(a.id, 40); vupCheck_(u, pid, vid);
  upFolder_(u, pid, 'Anyagok a vágáshoz'); return { ok: true };
}
function vidUpStart_(u, a) {
  a = a || {}; const pid = str_(a.projectId, 64), vid = str_(a.id, 40), x = vupCheck_(u, pid, vid);
  const name = String(a.name || '').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '-').trim().slice(0, 150) || 'fajl', size = Math.round(Number(a.size) || 0);
  if (CUP_BAD.test(name)) throw new Error('Ilyen típusú fájl (program, parancsfájl) nem tölthető fel. Ha mégis szükséges, csomagold ZIP-be.');
  if (!(size > 0)) throw new Error('Üres fájl nem tölthető fel.'); if (size > CUP_MAX) throw new Error('A fájl legfeljebb 300 MB lehet. Nagyobb anyagot letöltési linkkel küldj.');
  const C = CacheService.getScriptCache(), dk = 'vupN_' + u.id + '_' + today_(), n = Number(C.get(dk) || 0); if (n >= 150) throw new Error('Mára elérted a feltölthető fájlok számát.'); C.put(dk, String(n + 1), 21600);
  const mime = /^[\w.+-]+\/[\w.+-]+$/.test(String(a.mime || '')) ? String(a.mime) : 'application/octet-stream';
  const folder = upFolder_(u, pid, 'Anyagok a vágáshoz'), fname = uniqueName_(folder, name);
  const og = upOrigin_(a.origin), meta = { name: fname, parents: [folder.getId()], mimeType: mime, description: u.name + ' csatolta a videóhoz · ' + x.p.name + ' · ' + x.v.name };
  let dErr = og ? '' : 'origin: ' + String(a.origin || '').slice(0, 80);
  const dloc = og ? (() => { try { return upSession_(meta, mime, size, og); } catch (e) { dErr = String(e.message || e).slice(0, 200); return ''; } })() : '', loc = dloc ? '' : upSession_(meta, mime, size, '');   // közvetlen munkamenet; a darabolós csak ha az nem nyílt meg
  const id = Utilities.getUuid(); C.put('vup_' + id, JSON.stringify({ loc: loc, meta: meta, mime: mime, p: pid, v: vid, name: fname, size: size, uid: u.id }), 21600);
  return { upId: id, chunk: CUP_CHUNK, name: fname, direct: dloc, dErr: dErr };
}
function vidUpChunk_(u, a) {
  a = a || {}; const C = CacheService.getScriptCache(), upId = str_(a.upId, 64), raw = C.get('vup_' + upId); if (!raw) throw new Error('A feltöltés lejárt – kérlek, kezdd újra.');
  const r = JSON.parse(raw); if (r.uid !== u.id) throw new Error('Hibás feltöltés.');
  const bytes = Utilities.base64Decode(String(a.b64 || '')), off = Math.round(Number(a.offset) || 0), end = off + bytes.length - 1;
  if (!bytes.length || end >= r.size || (bytes.length !== CUP_CHUNK && end !== r.size - 1)) throw new Error('Hibás feltöltési darab.');
  const res = UrlFetchApp.fetch(upLoc_(r, 'vup_' + upId), { method: 'put', contentType: 'application/octet-stream', payload: bytes, muteHttpExceptions: true, headers: { 'Content-Range': 'bytes ' + off + '-' + end + '/' + r.size } });
  const code = res.getResponseCode();
  if (code === 308) { const rg = String(res.getHeaders()['Range'] || res.getHeaders()['range'] || ''), m = /-(\d+)$/.exec(rg); return { next: m ? Number(m[1]) + 1 : end + 1 }; }
  if (code !== 200 && code !== 201) throw new Error('A feltöltés megszakadt (' + code + ') – kérlek, próbáld újra.');
  const f = JSON.parse(res.getContentText() || '{}'); C.remove('vup_' + upId);
  return vupFinish_(u, r, f.id);
}
function vidUpDone_(u, a) {
  a = a || {}; const C = CacheService.getScriptCache(), upId = str_(a.upId, 64), raw = C.get('vup_' + upId); if (!raw) throw new Error('A feltöltés lejárt – kérlek, kezdd újra.');
  const r = JSON.parse(raw); if (r.uid !== u.id) throw new Error('Hibás feltöltés.');
  const fid = upVerify_(r, a.fileId); C.remove('vup_' + upId); return vupFinish_(u, r, fid);
}
function vupFinish_(u, r, fid) {
  const f = { id: fid };
  const mb = r.size / 1048576, sz = mb >= 1 ? (Math.round(mb * 10) / 10).toString().replace('.', ',') + ' MB' : Math.max(1, Math.round(r.size / 1024)) + ' KB';
  try { logEvent_(u, 'Fájl csatolva a videóhoz', r.name, sz); } catch (e) {}
  try { vupShare_([f.id], vupEditorEmails_(r.p)); } catch (e) {}
  return { done: true, name: r.name, url: 'https://drive.google.com/file/d/' + f.id + '/view', fileId: f.id, size: sz };
}
/* A csatolt fájlok (belső és ügyféltől kapott) az utómunkásoknak is megnyithatók legyenek: csendes (a Google NEM küld értesítő levelet) megtekintési jog
   a projekt vágóinak és a videókhoz rendelt vágók e-mail-címére – a szokásos értesítő levélben lévő linkre kattintva megnyitják. Feltöltéskor, hozzászóláskor és a videó megnyitásakor is lefut (önjavító: későbbi vágó-hozzárendelésnél is). */
function vupEditorEmails_(pid) { const p = readAll_('projects').find(x => x.id === pid), ids = readAll_('crewAssign').filter(r => r.projectId === pid && r.role === 'Vágó').map(r => r.crewId);   // csak az utómunkások: a projekt vágói és a videókhoz rendelt vágók (Ervin, 2026-11-25)
  if (p) parseVideos_(p.videos).forEach(v => { if (v.editor) ids.push(v.editor); }); const C = readAll_('crew');
  return ids.map(id => (C.find(c => c.id === id) || {}).email).map(e => String(e || '').trim().toLowerCase()).filter(e => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)).filter((e, i, A) => A.indexOf(e) === i).slice(0, 25); }
function vupShare_(fileIds, emails) { const C = CacheService.getScriptCache(); let n = 0;
  fileIds.forEach(fid => emails.forEach(em => { const k = 'vsh_' + fid + '_' + em; if (C.get(k)) return;
    try { const r = UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(fid) + '/permissions?sendNotificationEmail=false&supportsAllDrives=true', { method: 'post', contentType: 'application/json', muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, payload: JSON.stringify({ role: 'reader', type: 'user', emailAddress: em }) });
      if (r.getResponseCode() < 300) { C.put(k, '1', 21600); n++; } else Logger.log('Megosztás (' + em + '): ' + r.getResponseCode() + ' ' + r.getContentText().slice(0, 200)); } catch (e) { Logger.log('Megosztás: ' + e); } }));
  return n; }
const FILE_ID_RE_ = /^\[file\]https:\/\/drive\.google\.com\/file\/d\/([\w-]{10,})\//gm;
function vupShareProject_(pid, onlyText) { const em = vupEditorEmails_(pid); if (!em.length) return 0; const ids = [];
  const scan = t => { let m; FILE_ID_RE_.lastIndex = 0; while ((m = FILE_ID_RE_.exec(String(t || '')))) ids.push(m[1]); };
  if (onlyText != null) scan(onlyText); else { const p = readAll_('projects').find(x => x.id === pid); if (!p) return 0; parseVideos_(p.videos).forEach(v => { (v.cm || []).forEach(c => scan(c.t)); scan(v.fb); (v.upPend || []).forEach(x => ids.push(x.fid)); }); }
  return vupShare_(ids.filter((x, i, A) => A.indexOf(x) === i).slice(0, 60), em); }
function vidShareFiles_(u, a) { a = a || {}; const pid = str_(a.projectId, 64); vupCheck_(u, pid, str_(a.id, 40)); return { shared: vupShareProject_(pid) }; }

/* Feltöltött, de hozzászólásba nem került fájlok (pl. régi verzióval küldött módosításkérésnél lemaradtak; Ervin, 2026-11-28):
   a projekt „Anyagok a vágáshoz” mappájából a felhasználó által ehhez a videóhoz az elmúlt 14 napban csatolt fájlok, amelyekre egyik hozzászólás sem hivatkozik. */
function vidUpOrphans_(u, a) {
  a = a || {}; const pid = str_(a.projectId, 64), vid = str_(a.id, 40), x = vupCheck_(u, pid, vid);
  const used = new Set(), scan = t => { let m; FILE_ID_RE_.lastIndex = 0; while ((m = FILE_ID_RE_.exec(String(t || '')))) used.add(m[1]); };
  (x.v.cm || []).forEach(c => scan(c.t)); scan(x.v.fb);
  const root = DriveApp.getFolderById(createProjectFolder_(u, { id: pid }).folderId), it = root.getFoldersByName('Anyagok a vágáshoz'); if (!it.hasNext()) return { files: [] };
  const folder = it.next(), pre = u.name + ' csatolta a videóhoz', suf = ' · ' + x.v.name, lim = Date.now() - 14 * 864e5, out = [], fi = folder.getFiles();
  while (fi.hasNext() && out.length < 30) { const f = fi.next(); if (f.isTrashed() || f.getDateCreated().getTime() < lim || used.has(f.getId())) continue; const d = String(f.getDescription() || '');
    if (d.indexOf(pre) !== 0 || d.slice(-suf.length) !== suf) continue; const mb = f.getSize() / 1048576;
    out.push({ fileId: f.getId(), name: f.getName(), url: 'https://drive.google.com/file/d/' + f.getId() + '/view', size: mb >= 1 ? (Math.round(mb * 10) / 10).toString().replace('.', ',') + ' MB' : Math.max(1, Math.round(f.getSize() / 1024)) + ' KB', at: f.getDateCreated().getTime() }); }
  out.sort((p1, p2) => p1.at - p2.at); return { files: out };
}
/* a még el nem küldött csatolmány levétele: a fájl a Drive kukájába kerül (csak a saját, „Anyagok a vágáshoz” mappába feltöltött fájl) */
function vidUpDel_(u, a) {
  a = a || {}; vupCheck_(u, str_(a.projectId, 64), str_(a.id, 40));
  const f = DriveApp.getFileById(str_(a.fileId, 100)), par = f.getParents(), inMat = par.hasNext() && par.next().getName() === 'Anyagok a vágáshoz';
  if (!inMat || String(f.getDescription() || '').indexOf(u.name + ' csatolta a videóhoz') !== 0) throw new Error('Ezt a fájlt nem lehet innen törölni.');
  f.setTrashed(true); return { ok: true };
}

/** az ügyfél formázott üzenete e-mailben: **félkövér**, _dőlt_, „- ” felsorolás → HTML (biztonságosan, előbb escape) */
/* Gmail-szerű formázás jelölései (a jóváhagyó oldallal és az appal egyezően) */
var BB_FONT={sans:'Arial,Helvetica,sans-serif',serif:"'Times New Roman',Times,serif",mono:"'Courier New',Courier,monospace",wide:"'Arial Black',Arial,sans-serif",narrow:"'Arial Narrow',Arial,sans-serif",comic:"'Comic Sans MS',cursive",georgia:'Georgia,serif',verdana:'Verdana,sans-serif'};
var BB_SIZE={small:'0.82em',large:'1.3em',huge:'1.75em'};
function bbInl(h){h=String(h);for(let k=0;k<6;k++){const p=h;h=h.replace(/\[u\]([\s\S]*?)\[\/u\]/g,'<u>$1</u>').replace(/\[s\]([\s\S]*?)\[\/s\]/g,'<s>$1</s>').replace(/\[color=(#[0-9a-fA-F]{6})\]([\s\S]*?)\[\/color\]/g,'<span style="color:$1">$2</span>')
  .replace(/\[font=([a-z]+)\]([\s\S]*?)\[\/font\]/g,(m,f,x)=>BB_FONT[f]?'<span style="font-family:'+BB_FONT[f]+'">'+x+'</span>':x).replace(/\[size=([a-z]+)\]([\s\S]*?)\[\/size\]/g,(m,z,x)=>BB_SIZE[z]?'<span style="font-size:'+BB_SIZE[z]+'">'+x+'</span>':x);if(h===p)break;}return h;}
function bbLine(L){L=String(L);let al='',ind=0,m;while((m=/^\[(center|right|justify|indent=([1-6]))\]/.exec(L))){if(m[2])ind=+m[2];else al=m[1];L=L.slice(m[0].length);}return {t:L,st:(al?'text-align:'+al+';':'')+(ind?'padding-left:'+(ind*2)+'em;':'')};}
function bbStrip(t){return String(t||'').replace(/\[(\/?(u|s|color|font|size)(=[^\]]*)?|center|right|justify|indent=\d)\]/g,'');}
function mdMail_(t) { return String(t || '').split('\n').map(L => { const fm = /^\[file\](https:\/\/\S+?)\|([^|]*)\|(.*)$/.exec(L); if (fm) return '📎 <a href="' + escapeHtml_(fm[1]) + '"><b>' + escapeHtml_(fm[2]) + '</b></a> <span style="color:#667788">(' + escapeHtml_(fm[3]) + ')</span>'; const q = bbLine(L); let h = bbInl(escapeHtml_(q.t).replace(/\*\*(?=\S)(.+?)\*\*/g, '<b>$1</b>').replace(/_(?=\S)([^_]*?\S)_/g, '<i>$1</i>'));
  const b = /^\s*[-•*]\s+(.*)$/.exec(h); h = b ? '&nbsp;&nbsp;•&nbsp;' + b[1] : h; return q.st ? '<span style="display:block;' + q.st + '">' + h + '</span>' : h; }).join('<br>'); }
/* formázott sor linkekkel: a linkeket a jelölések (pl. _ a címben) nem bontják szét, kattinthatók maradnak (2026-12-08) */
/* a formázó sávos levélszöveg → HTML / sima szöveg (minden kiküldött levélhez, 2026-12-10) */
function mailTextHtml_(t) { return String(t || '').split('\n').map(l => mdMailUrl_(l)).join('<br>'); }
function mailTextPlain_(t) { return bbStrip(String(t || '')).replace(/\*\*(?=\S)(.+?)\*\*/g, '$1'); }
function mdMailUrl_(l) { const U = []; const h = mdMail_(String(l || '').replace(/https?:\/\/[^\s<>"]+/g, x => { U.push(x); return '\u0001' + (U.length - 1) + '\u0001'; }));
  return h.replace(/\u0001(\d+)\u0001/g, (m, k) => { const x = escapeHtml_(U[+k]); return '<a href="' + x + '">' + x + '</a>'; }); }
/* ===== Nyersanyag átadása az ügyfélnek (Ervin, 2026-12-09 – Business Bash: az ügyfél a nyersanyagot kérte) =====
   A projekt ⚙️ menüjéből „Nyersanyag átadása” kártya jön létre (projects.rawHand, JSON lista). A vezető beilleszti a pCloud-linket, és az app
   a saját postafiókjából (soha nem az info@-ról) elküldi az ügyfélnek – külföldi ügyfélnek angolul. Jóváhagyás nincs; a kártyán látszik,
   mikor küldtük, és mikor nyitotta meg az ügyfél (a levél gombja a mi rövid linkünkön át visz a pCloud-mappába, így a megnyitás mérhető).
   Csak az ügyvezető és a termelési vezető látja és kezeli (projectView_ a többieknek törli). */
function rawOf_(p) { let L = []; try { const r = p && p.rawHand; L = Array.isArray(r) ? r : JSON.parse(String(r || '') || '[]'); } catch (e) { L = []; } if (!Array.isArray(L)) L = [];
  return L.filter(x => x && x.id).slice(0, 20).map(x => ({ id: String(x.id).slice(0, 40), at: String(x.at || ''), by: String(x.by || ''), link: String(x.link || ''), pw: String(x.pw || ''), to: String(x.to || ''),
    sentAt: String(x.sentAt || ''), sentBy: String(x.sentBy || ''), sentN: Number(x.sentN) || 0, seenAt: String(x.seenAt || ''), seenLast: String(x.seenLast || ''), seenN: Number(x.seenN) || 0,
    text: String(x.text || '').slice(0, 6000), sentById: String(x.sentById || ''), dir: String(x.dir || ''), web: String(x.web || ''), files: (Array.isArray(x.files) ? x.files : []).slice(0, 500).map(f => ({ n: String(f && f.n || '').slice(0, 200), s: Number(f && f.s) || 0 })) })); }
function rawMgr_(u) { if (!u || (u.role !== 'admin' && u.role !== 'editor')) throw new Error('FORBIDDEN: A nyersanyag átadását a termelési vezető vagy az ügyvezető intézi.'); }
function rawEdit_(u, pid, fn) { let p, out;
  withLock_(() => { const sh = sheetFor_('projects'), row = findRow_(sh, pid); if (!row) throw new Error('A projekt nem található.');
    p = readRow_('projects', sh, row); const L = rawOf_(p); out = fn(L, p); p.rawHand = L.length ? JSON.stringify(L) : '';
    p.updatedAt = now_(); p.updatedBy = u.name; putRow_('projects', sh, p, row); dataBump_(); dbFlush_(); });
  return { p: p, out: out }; }
/** a: {projectId} → új, még el nem küldött nyersanyag-kártya */
function rawHandAdd_(u, a) {
  rawMgr_(u); a = a || {}; const pid = str_(a.projectId, 64), id = 'raw-' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
  const r = rawEdit_(u, pid, (L, p) => { if (p.status === 'lemondva') throw new Error('A projekt le van mondva.'); if (L.length >= 20) throw new Error('Ennél a projektnél már 20 nyersanyag-átadás van.'); L.push({ id: id, at: now_(), by: String(u.name || '') }); });
  logEvent_(u, 'Nyersanyag-átadás kártya létrehozva', r.p.name, '');
  return { project: projectView_(fullProject_(r.p), u), id: id };
}
/** a: {projectId, id} – a kártya törlése (a már elküldött link az ügyfélnél ezután nem nyílik meg) */
function rawHandDel_(u, a) {
  rawMgr_(u); a = a || {}; const pid = str_(a.projectId, 64), id = str_(a.id, 40);
  const r = rawEdit_(u, pid, L => { const i = L.findIndex(x => x.id === id); if (i < 0) throw new Error('A kártya már nem létezik – frissítsd az oldalt.'); L.splice(i, 1); });
  logEvent_(u, 'Nyersanyag-átadás kártya törölve', r.p.name, '');
  return { project: projectView_(fullProject_(r.p), u) };
}
/** a: {projectId, id, link, pw?, to, text, subject?} – kiküldés az ügyfélnek a küldő saját címéről */
function rawHandSend_(u, a) {
  rawMgr_(u); a = a || {}; const pid = str_(a.projectId, 64), id = str_(a.id, 40);
  const link = str_(a.link, 500).trim(); if (!/^https:\/\/\S+$/i.test(link)) throw new Error('Illeszd be a nyersanyag mappájának linkjét (https://…).');
  const pw = str_(a.pw, 100).trim(), text = str_(a.text, 6000).trim(); if (!text) throw new Error('Írd meg a levelet.');
  const tos = str_(a.to, 600).split(/\s*[,;]\s*/).map(x => x.trim()).filter(Boolean).filter((x, i, l) => l.indexOf(x) === i).slice(0, 8), to = tos.join(', ');
  if (!tos.length || !tos.every(x => MAIL_RE_.test(x))) throw new Error('Adj meg érvényes e-mail-címet.');
  const p0 = readAll_('projects').find(x => x.id === pid); if (!p0) throw new Error('A projekt nem található.'); if (!rawOf_(p0).some(x => x.id === id)) throw new Error('A kártya már nem létezik – frissítsd az oldalt.');
  const en = clientEn_(p0), live = clientMailLive_(), sendTo = live ? to : String(u.email || ''); if (!sendTo) throw new Error('Tesztüzemben a levél neked menne, de nincs e-mail címed.');
  const pageUrl = CLIENT_URL + '/' + clientShort_(clientToken_({ p: pid, v: 'raw', r: id, s: String(u.email || ''), c: to }));
  const btn = '<a class="lmbtn" href="' + escapeHtml_(pageUrl) + '" style="display:inline-block;background:#f6efe1;border:1px solid #e3d3b0;border-radius:10px;padding:6px 22px 6px 10px;text-decoration:none;color:#1d2a38;font-family:Montserrat,Arial,sans-serif;line-height:1.2">'
    + '<img src="' + FRONTEND_URL + '/mail/stamp.png" width="48" height="48" alt="Lumos Motion" style="vertical-align:middle;border:0;display:inline-block">'
    + '<span style="display:inline-block;vertical-align:middle;border-left:1px solid #e3d3b0;padding-left:14px;margin-left:12px;font-size:15px;font-weight:600;color:#1d2a38;line-height:26px;white-space:nowrap">' + (en ? 'Open the raw footage' : 'Nyersanyag megnyitása') + '</span></a>';
  const pwL = pw ? (en ? 'Password: ' : 'Jelszó: ') + pw : '';
  const sig0 = signatureFor_(u), sig = sig0 && en ? sigEn_(sig0, u.name) : sig0;
  const html = '<div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.55">' + text.split('\n').map(l => mdMailUrl_(l)).join('<br>') + '<br><br>' + btn + (pwL ? '<br><br>' + escapeHtml_(pwL) : '') + '</div>' + (sig ? '<br>' + sig.html : '');
  const plain = mailTextPlain_(text) + '\n\n' + pageUrl + (pwL ? '\n' + pwL : '') + (sig ? '\n\n' + sig.text : '');
  const subj = (live ? '' : '[TESZT – valójában neki: ' + to + '] ') + (str_(a.subject, 200).trim() || (en ? 'Raw footage – ' : 'Nyersanyag – ') + sval_(p0.name));
  let mail = false; try { mail = gmailSend_(sendTo, subj, plain, Object.assign(mailOptsFor_(u, html), { name: u.name || 'Lumos Motion', __keepFrom: 1 })); } catch (e) { Logger.log('Nyersanyag e-mail hiba: ' + e); }   // ügyfélnek: a küldő saját címéről (Ervin, 2026-12-01)
  if (!mail) throw new Error('A levél nem ment ki – próbáld újra pár perc múlva.');
  const r = rawEdit_(u, pid, L => { const x = L.find(y => y.id === id); if (!x) return; x.link = link; x.pw = pw; x.to = to; x.sentAt = now_(); x.sentBy = String(u.name || ''); x.sentById = String(u.id || ''); x.text = text; x.sentN = (x.sentN || 0) + 1; x.seenAt = ''; x.seenLast = ''; x.seenN = 0; });   // újraküldésnél a megnyitás újra számít
  logEvent_(u, live ? 'Nyersanyag elküldve az ügyfélnek' : 'Nyersanyag-levél (TESZT, csak a küldőnek)', r.p.name, to);
  return { project: projectView_(fullProject_(r.p), u), mail: true, test: !live };
}
/** Az ügyfél a levél gombjára kattintott: feljegyezzük a megnyitást, és az oldal továbbviszi a pCloud-mappába. */
function rawClientInfo_(o, seen) {
  const p = ciProjects_().find(x => x.id === o.p), x = p && rawOf_(p).find(y => y.id === o.r);
  if (!x || !x.link) throw new Error('Ez a link már nem érvényes – kérj újat attól, aki küldte.');
  if (seen) try { withLock_(() => { const sh = sheetFor_('projects'), row = findRow_(sh, o.p); if (!row) return; const q = readRow_('projects', sh, row), L = rawOf_(q), y = L.find(z => z.id === o.r); if (!y) return;
    const t = now_(); y.seenAt = y.seenAt || t; y.seenLast = t; y.seenN = (y.seenN || 0) + 1; q.rawHand = JSON.stringify(L); putRow_('projects', sh, q, row); dataBump_(); dbFlush_(); }); } catch (e) { Logger.log('rawClientInfo_: ' + e); }
  return { raw: true, link: x.link, project: String(p.name || ''), en: clientEn_(p) };
}
