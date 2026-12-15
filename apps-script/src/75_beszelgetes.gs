/* ===== Beszélgetésrögzítés az Értékesítésben (2026-11-26) =====
   A lehetőség kártyáján: személyes megbeszélés / kihangosított telefonhívás (mikrofon) vagy online megbeszélés (mikrofon + a megosztott fül hangja).
   A hangfelvétel a Drive „Lumos – beszélgetések” mappájába kerül (darabolt, folytatható feltöltés). Ha az ügyvezető megadta a Google Gemini
   API-kulcsot, a felvételből szó szerinti átirat (beszélőkkel, időbélyeggel) és összefoglaló készül, lépésenként (minden lépés külön kérés,
   így hosszú felvételnél sem fut ki az Apps Script időkorlátja). Az adatok a lehetőséghez kötve: qPut_('REC_' + dealId).
   Hozzájárulás nélkül nem indulhat felvétel (GDPR) – a tény a lehetőség jegyzetébe is bekerül. */
const REC_MAX = 120 * 1024 * 1024, REC_CHUNK = 2 * 1024 * 1024, REC_SEG = 8 * 60, GEMINI_PROP = 'GEMINI_API_KEY', GEMINI_MODEL_PROP = 'GEMINI_MODEL';
const REC_KIND = { mic: 'Telefonhívás / személyes megbeszélés', phone: 'Telefonhívás (kihangosítva)', online: 'Online megbeszélés', file: 'Feltöltött felvétel (más eszközzel rögzítve)' };
function recFolder_() {
  const P = PropertiesService.getScriptProperties(); let f = null; try { const id = P.getProperty('REC_FOLDER'); f = id ? DriveApp.getFolderById(id) : null; } catch (e) { f = null; }
  if (!f) { f = DriveApp.createFolder('Lumos – beszélgetések'); P.setProperty('REC_FOLDER', f.getId()); }
  return f;
}
function recDeal_(u, dealId) { const d = readAll_('deals').find(x => x.id === dealId); if (!d) throw new Error('A lehetőség nem található.'); dealCan_(u, d); return d; }
function recList_(u, a) { const did = str_(a && a.dealId, 64), d = recDeal_(u, did), o = qGet_('REC_' + did) || {}, out = { list: (o.list || []).map(recPub_), ai: !!(geminiKey_() || openaiKey_()) };
  try {   // a felvétel bejegyzése alá ragadt régi jegyzet szétválasztása (a felület a javított jegyzetet kapja vissza, hogy mentéskor ne írja vissza a régit)
    if (noteFixAll_(d && d.note, 'x') !== String(d && d.note || '')) withLock_(() => { const sh = sheetFor_('deals'), row = findRow_(sh, did); if (!row) return; const x = readRow_('deals', sh, row), f = noteFixAll_(x.note, dealNoteFb_(x));
      if (f !== String(x.note || '')) { x.note = f; putRow_('deals', sh, x, row); dataBump_(); dbFlush_(); } out.note = f; });
  } catch (e) { Logger.log('recList noteFix: ' + e); }
  return out; }
function recPub_(r) { return { id: r.id, at: r.at, by: r.by, kind: r.kind, kindTxt: REC_KIND[r.kind] || '', dur: r.dur || 0, size: r.size || 0, url: r.fileId ? 'https://drive.google.com/file/d/' + r.fileId + '/view' : '',
  st: r.st || 'felvéve', seg: r.seg || 0, segs: r.segs || 0, summary: r.summary || '', needs: r.needs || '', next: r.next || '', nextDate: r.nextDate || '', err: r.err || '', retryAt: r.retryAt || '',
  trUrl: r.trId ? 'https://drive.google.com/file/d/' + r.trId + '/view' : '', mime: r.mime || '' }; }
function recEdit_(did, rid, fn) { let out = null; withLock_(() => { const o = qGet_('REC_' + did) || { list: [] }, r = (o.list || []).find(x => x.id === rid); if (!r) throw new Error('A felvétel nem található.'); fn(r, o); qPut_('REC_' + did, o); out = r; }); return out; }
function recNote_(u, did, txt) {   // a lehetőség jegyzetének elejére (mint az ajánlatküldésnél)
  withLock_(() => { const sh = sheetFor_('deals'), row = findRow_(sh, did); if (!row) return; const x = readRow_('deals', sh, row);
    const line = '[' + Utilities.formatDate(new Date(), SHEET_TZ, 'yyyy-MM-dd HH:mm') + ' · ' + (u.name || '') + '] ' + txt;
    dealNotePrepend_(x, line); x.updatedAt = now_(); x.updatedBy = u.name; putRow_('deals', sh, x, row); dbFlush_(); });
}
const recDurTxt_ = s => { s = Math.round(Number(s) || 0); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), ss = s % 60; return (h ? h + ':' + ('0' + m).slice(-2) : m) + ':' + ('0' + ss).slice(-2); };

/** Feltöltés indítása: a: {dealId, size, mime, kind, dur, consent} */
function recUpStart_(u, a) {
  a = a || {}; const did = str_(a.dealId, 64), d = recDeal_(u, did);
  if (a.consent !== true) throw new Error('A rögzítéshez a beszélgetőpartner hozzájárulása szükséges.');
  const size = Math.round(Number(a.size) || 0); if (!(size > 0)) throw new Error('Üres felvétel.'); if (size > REC_MAX) throw new Error('A felvétel túl nagy (legfeljebb 120 MB).');
  let mime = /^(audio|video)\/[\w.+-]+(;[\w=.,+ -]*)?$/.test(String(a.mime || '')) ? String(a.mime).split(';')[0] : 'audio/webm', kind = REC_KIND[a.kind] ? a.kind : 'mic';
  if (/^video\//.test(mime)) mime = mime === 'video/webm' ? 'audio/webm' : 'audio/mp4';   // feltöltött videófájl (pl. telefonos felvétel): a hangja kell
  if (mime === 'audio/x-m4a') mime = 'audio/mp4';
  const ext = /mp4|m4a|aac/.test(mime) ? 'm4a' : /ogg/.test(mime) ? 'ogg' : /mpeg|mp3/.test(mime) ? 'mp3' : /wav/.test(mime) ? 'wav' : 'webm';
  /* a túl nagy felvétel tömörített másolata (2026-12-15): ugyanahhoz a bejegyzéshez kerül, az eredeti fájl megmarad (origId) */
  const repId = a.replaceId ? str_(a.replaceId, 64) : '', rep0 = repId ? ((qGet_('REC_' + did) || {}).list || []).find(x => x.id === repId) : null;
  if (repId && !rep0) throw new Error('A felvétel nem található.');
  if (rep0 && u.role !== 'admin' && rep0.uid !== u.id) throw new Error('FORBIDDEN: csak a saját felvételedet dolgozhatod fel újra.');
  let fname = Utilities.formatDate(new Date(), SHEET_TZ, 'yyyy-MM-dd HH.mm') + ' – ' + String(d.title || 'Lehetőség').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '-').slice(0, 90) + ' – ' + (REC_KIND[kind] || '') + '.' + ext;
  if (rep0) { kind = rep0.kind; try { fname = DriveApp.getFileById(rep0.origId || rep0.fileId).getName().replace(/\.\w+$/, '') + ' (tömörített).' + ext; } catch (e) { } }
  const meta = { name: fname, parents: [recFolder_().getId()], mimeType: mime, description: u.name + ' rögzítette · ' + (d.title || '') + ' · a partner hozzájárult' + (rep0 ? ' · tömörített másolat az átirathoz' : '') };
  /* közvetlen feltöltés a böngészőből a Drive-ba, valós százalékkal (mint a videók mellékleteinél); ha a munkamenet nem nyílik meg, a darabolós út marad (2026-12-08) */
  const og = upOrigin_(a.origin); let dErr = og ? '' : 'origin: ' + String(a.origin || '').slice(0, 80);
  const dloc = og ? (() => { try { return upSession_(meta, mime, size, og); } catch (e) { dErr = String(e.message || e).slice(0, 200); return ''; } })() : '', loc = dloc ? '' : upSession_(meta, mime, size, '');
  const id = Utilities.getUuid(); CacheService.getScriptCache().put('rec_' + id, JSON.stringify({ loc: loc, meta: meta, did: did, size: size, uid: u.id, mime: mime, kind: kind, dur: Math.round(Number(a.dur) || 0), name: fname, rep: rep0 ? repId : '' }), 21600);
  return { upId: id, chunk: REC_CHUNK, direct: dloc, dErr: dErr };
}
/** Darab feltöltése: a: {upId, offset, b64}. Az utolsó darab után a felvétel bekerül a lehetőséghez. */
function recUpChunk_(u, a) {
  a = a || {}; const C = CacheService.getScriptCache(), upId = str_(a.upId, 64), raw = C.get('rec_' + upId);
  if (!raw) { const dn = C.get('recdone_' + upId); if (dn) { const x = JSON.parse(dn); let deals = null; try { deals = dealsFor_(u); } catch (e) {} return { done: true, rec: x.rec, ai: x.ai, deals: deals }; }   // ugyanaz a befejező darab másodszor (pl. megszakadt válasz után): nem lesz kétszer felvéve
    throw new Error('A feltöltés lejárt – kezdd újra (a felvétel a böngészőben megmaradt).'); }
  const r = JSON.parse(raw); if (r.uid !== u.id) throw new Error('Hibás feltöltés.');
  const bytes = Utilities.base64Decode(String(a.b64 || '')), off = Math.round(Number(a.offset) || 0), end = off + bytes.length - 1;
  if (!bytes.length || end >= r.size || (bytes.length !== REC_CHUNK && end !== r.size - 1)) throw new Error('Hibás feltöltési darab.');
  const res = UrlFetchApp.fetch(upLoc_(r, 'rec_' + upId), { method: 'put', contentType: 'application/octet-stream', payload: bytes, muteHttpExceptions: true, headers: { 'Content-Range': 'bytes ' + off + '-' + end + '/' + r.size } });
  const code = res.getResponseCode();
  if (code === 308) { const rg = String(res.getHeaders()['Range'] || res.getHeaders()['range'] || ''), m = /-(\d+)$/.exec(rg); return { next: m ? Number(m[1]) + 1 : end + 1 }; }
  if (code !== 200 && code !== 201) throw new Error('A feltöltés megszakadt (' + code + ') – próbáld újra.');
  const f = JSON.parse(res.getContentText() || '{}'); return recUpFinish_(u, r, f.id, upId);
}
/** A böngészőből közvetlenül a Drive-ba feltöltött felvétel lezárása: a: {upId, fileId}. Ugyanaz a név és méret kell, mint amire a munkamenet szólt. */
function recUpDone_(u, a) {
  a = a || {}; const C = CacheService.getScriptCache(), upId = str_(a.upId, 64), raw = C.get('rec_' + upId);
  if (!raw) { const dn = C.get('recdone_' + upId); if (dn) { const x = JSON.parse(dn); let deals = null; try { deals = dealsFor_(u); } catch (e) {} return { done: true, rec: x.rec, ai: x.ai, deals: deals }; }
    throw new Error('A feltöltés lejárt – kezdd újra (a felvétel a böngészőben megmaradt).'); }
  const r = JSON.parse(raw); if (r.uid !== u.id) throw new Error('Hibás feltöltés.');
  return recUpFinish_(u, r, upVerify_(r, a.fileId), upId);
}
function recUpFinish_(u, r, fileId, upId) {
  const C = CacheService.getScriptCache(), f = { id: fileId }; C.remove('rec_' + upId);
  if (r.rep) {   // tömörített másolat: a meglévő bejegyzés új hangfájlt kap, az átirat elölről indul (a régi fájl origId-ként megmarad, törléskor az is a kukába kerül)
    const x = recEdit_(r.did, r.rep, x => { if (!x.origId) x.origId = x.fileId; else if (x.fileId && x.fileId !== x.origId) { try { DriveApp.getFileById(x.fileId).setTrashed(true); } catch (e) { } }
      x.fileId = f.id; x.mime = r.mime; x.size = r.size; if (r.dur) x.dur = r.dur; x.st = 'felvéve'; x.err = ''; x.retries = 0; x.retryAt = '';
      ['trRaw', 'mp3', 'trTail', 'gUri', 'gName', 'gMime', 'gReady', 'tr'].forEach(k => { delete x[k]; }); x.seg = 0; x.segs = 0; });
    logEvent_(u, 'Beszélgetés-felvétel tömörítve', r.name, recDurTxt_(x.dur));
    const out = { done: true, rec: recPub_(x), ai: !!(geminiKey_() || openaiKey_()) }; try { C.put('recdone_' + upId, JSON.stringify({ rec: out.rec, ai: out.ai }), 3600); } catch (e) {}
    return out;
  }
  const rec = { id: Utilities.getUuid(), at: now_(), by: u.name, uid: u.id, kind: r.kind, dur: r.dur, size: r.size, mime: r.mime, fileId: f.id, st: 'felvéve', consent: true };
  withLock_(() => { const o = qGet_('REC_' + r.did) || { list: [] }; o.list = [rec].concat(o.list || []).slice(0, 200); qPut_('REC_' + r.did, o); });
  /* ha lesz összefoglaló, az kerül a jegyzetbe – a külön „rögzítve” bejegyzés felesleges lenne (Ervin, 2026-12-10) */
  if (!(geminiKey_() || openaiKey_())) { try { recNote_(u, r.did, '🎙️ ' + (REC_KIND[r.kind] || 'Beszélgetés') + ' rögzítve (' + recDurTxt_(r.dur) + ')'); } catch (e) { Logger.log('recNote: ' + e); } }
  logEvent_(u, 'Beszélgetés rögzítve', r.name, recDurTxt_(r.dur));
  let deals = null; try { deals = dealsFor_(u); } catch (e) {}
  const out = { done: true, rec: recPub_(rec), ai: !!(geminiKey_() || openaiKey_()), deals: deals }; try { C.put('recdone_' + upId, JSON.stringify({ rec: out.rec, ai: out.ai }), 3600); } catch (e) {}
  return out;
}
/** Felvétel törlése (GDPR): a hangfájl és az átirat a Drive kukájába kerül. */
function recDel_(u, a) {
  const did = str_(a && a.dealId, 64), rid = str_(a && a.id, 64); recDeal_(u, did);
  withLock_(() => { const o = qGet_('REC_' + did) || { list: [] }, r = (o.list || []).find(x => x.id === rid); if (!r) return; if (u.role !== 'admin' && r.uid !== u.id) throw new Error('FORBIDDEN: csak a saját felvételedet törölheted.');
    [r.fileId, r.trId, r.origId].forEach(id => { if (id) try { DriveApp.getFileById(id).setTrashed(true); } catch (e) {} }); o.list = o.list.filter(x => x.id !== rid); qPut_('REC_' + did, o); });
  logEvent_(u, 'Beszélgetés-felvétel törölve', did, ''); return recList_(u, { dealId: did });
}

/* ---- Gemini: átirat + összefoglaló ---- */
function geminiKey_() { return PropertiesService.getScriptProperties().getProperty(GEMINI_PROP) || ''; }
function geminiStatus_() { const k = geminiKey_(); return { on: !!k, tail: k ? k.slice(-4) : '', model: k ? (PropertiesService.getScriptProperties().getProperty(GEMINI_MODEL_PROP) || '') : '' }; }
/** A legújabb stabil „gemini-X.Y-flash” modell, amit a kulcs használhat (a Google időnként kivezeti a régieket → nem égetjük be). */
function geminiPickModel_(k, avoid) {
  let tok = '', all = [];
  for (let i = 0; i < 10; i++) {
    const r = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000' + (tok ? '&pageToken=' + encodeURIComponent(tok) : ''), { muteHttpExceptions: true, headers: { 'x-goog-api-key': k } });
    if (r.getResponseCode() !== 200) throw new Error('A kulcs nem működik (' + r.getResponseCode() + '): ' + r.getContentText().slice(0, 200));
    const j = JSON.parse(r.getContentText()); all = all.concat(j.models || []); tok = j.nextPageToken || ''; if (!tok) break;
  }
  const ok = all.filter(m => (m.supportedGenerationMethods || []).indexOf('generateContent') >= 0).map(m => String(m.name || '').replace(/^models\//, ''))
    .filter(n => avoid.indexOf(n) < 0);
  const ver = n => { const m = n.match(/^gemini-(\d+)(?:\.(\d+))?-flash$/); return m ? Number(m[1]) * 100 + Number(m[2] || 0) : -1; };
  let best = ok.filter(n => ver(n) >= 0).sort((a, b) => ver(b) - ver(a))[0];
  if (!best) best = ok.filter(n => /^gemini-[\d.]+-flash(-latest)?$/.test(n) || n === 'gemini-flash-latest')[0];
  if (!best) best = ok.filter(n => /^gemini-[\d.]+-flash/.test(n) && !/lite|image|tts|live|audio|embed/.test(n)).sort().reverse()[0];
  if (!best) throw new Error('A kulccsal nem érhető el Gemini Flash modell.');
  return best;
}
/** Tartalék-sorrend túlterheléshez: a kulccsal elérhető Flash modellek (stabil, újabb elöl → „latest” → előzetes → lite); 6 órára megjegyezve. */
function geminiCandidates_() {
  const C = CacheService.getScriptCache(); try { const c = C.get('gem_cands'); if (c) return JSON.parse(c); } catch (e) { }
  const k = geminiKey_(); let tok = '', all = [];
  for (let i = 0; i < 10; i++) { const r = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000' + (tok ? '&pageToken=' + encodeURIComponent(tok) : ''), { muteHttpExceptions: true, headers: { 'x-goog-api-key': k } });
    if (r.getResponseCode() !== 200) return []; const j = JSON.parse(r.getContentText()); all = all.concat(j.models || []); tok = j.nextPageToken || ''; if (!tok) break; }
  const ok = all.filter(m => (m.supportedGenerationMethods || []).indexOf('generateContent') >= 0).map(m => String(m.name || '').replace(/^models\//, ''))
    .filter(n => /^gemini-/.test(n) && /flash/.test(n) && !/image|tts|live|audio|embed|thinking|exp/.test(n));
  const ver = n => { const m = n.match(/^gemini-(\d+)(?:\.(\d+))?/); return m ? Number(m[1]) * 100 + Number(m[2] || 0) : 0; };
  const rank = n => (/lite/.test(n) ? 3 : /preview/.test(n) ? 2 : /latest/.test(n) ? 1 : 0);
  const out = ok.sort((a, b) => rank(a) - rank(b) || ver(b) - ver(a) || a.localeCompare(b));
  try { C.put('gem_cands', JSON.stringify(out), 6 * 3600); } catch (e) { } return out;
}
function geminiModel_(force, avoid) {
  const P = PropertiesService.getScriptProperties(); let m = force ? '' : P.getProperty(GEMINI_MODEL_PROP);
  if (!m) { m = geminiPickModel_(geminiKey_(), avoid || []); P.setProperty(GEMINI_MODEL_PROP, m); }
  return m;
}
function geminiSet_(u, a) {
  a = a || {}; const P = PropertiesService.getScriptProperties();
  if (a.clear) { P.deleteProperty(GEMINI_PROP); P.deleteProperty(GEMINI_MODEL_PROP); logEvent_(u, 'Beszélgetés-átirat (Gemini)', '', 'kikapcsolva'); return geminiStatus_(); }
  const k = String(a.key || '').trim(); if (!/^[\w.\-]{20,300}$/.test(k)) throw new Error('Ez nem tűnik Gemini API-kulcsnak (a Google AI Studióban létrehozott kulcsot másold be, szóköz nélkül).');   // a régi „AIza…” és az új „AQ.…” formátum is
  const m = geminiPickModel_(k, []);
  const t = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models/' + m + ':generateContent', { method: 'post', contentType: 'application/json', muteHttpExceptions: true, headers: { 'x-goog-api-key': k }, payload: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: 'Válaszolj egy szóval: ok' }] }], generationConfig: { maxOutputTokens: 20 } }) });
  if (t.getResponseCode() !== 200) throw new Error('A kulcs nem működik (' + t.getResponseCode() + '): ' + t.getContentText().slice(0, 200));
  P.setProperty(GEMINI_PROP, k); P.setProperty(GEMINI_MODEL_PROP, m); logEvent_(u, 'Beszélgetés-átirat (Gemini)', '', 'kulcs mentve'); return geminiStatus_();
}
function gemFetch_(url, opt) {
  const k = geminiKey_(); if (!k) throw new Error('Az átirathoz az ügyvezetőnek meg kell adnia a Gemini API-kulcsot (Beállítások).');
  const o = Object.assign({ muteHttpExceptions: true }, opt || {}); o.headers = Object.assign({}, o.headers || {}, { 'x-goog-api-key': k });   // a kulcs fejlécben (nem az URL-ben)
  const r = UrlFetchApp.fetch(url, o);
  const c = r.getResponseCode(); if (c < 300) return r;
  let msg = ''; try { msg = String((JSON.parse(r.getContentText()).error || {}).message || ''); } catch (e) {} if (!msg) msg = r.getContentText().slice(0, 300);
  const nice = c === 503 ? 'A Google Gemini most túlterhelt (ez átmeneti) – pár perc múlva próbáld újra.' : c === 429 ? 'Elértük a Gemini percenkénti / napi keretét – kicsit később próbáld újra.' : c >= 500 ? 'A Google Gemini szervere most hibát adott (átmeneti) – próbáld újra később.' : '';
  try { const C = CacheService.getScriptCache(), L = JSON.parse(C.get('gem_errs') || '[]'); L.unshift(now_() + ' ' + c + ' ' + String(url).replace(/^https:\/\/generativelanguage\.googleapis\.com\//, '').replace(/[?].*$/, '').slice(0, 90) + ' – ' + msg.slice(0, 160)); C.put('gem_errs', JSON.stringify(L.slice(0, 12)), 21600); } catch (x) { }   // hibakereséshez (kulcs nélkül): /api/dbstatus
  const err = new Error('Gemini hiba (' + c + '): ' + (nice || msg.slice(0, 300))); err.gCode = c; err.gMsg = msg; throw err;
}
function gemJson_(parts, schema, maxTok) {
  const body = { contents: [{ role: 'user', parts: parts }], generationConfig: { temperature: 0.2, maxOutputTokens: maxTok || 16000, responseMimeType: 'application/json', responseSchema: schema } };
  const call = m => gemFetch_('https://generativelanguage.googleapis.com/v1beta/models/' + m + ':generateContent', { method: 'post', contentType: 'application/json', payload: JSON.stringify(body) });
  /* Modell-sorrend: ami legutóbb válaszolt (gem_ok) → a választott → a többi elérhető Flash. A kimerült keretű (429 „quota”) modellt 6 órára,
     a túlterheltet (503) 10 percre félretesszük, így nem azzal kezdünk újra és újra. Minden kísérlet egy próbálkozás – a sorrend a tartalék. */
  const C = CacheService.getScriptCache(), main = geminiModel_(), okM = C.get('gem_ok') || '';
  let order = [okM, main].concat(geminiCandidates_()).filter((x, i, A) => x && A.indexOf(x) === i);
  const bad = C.getAll(order.map(x => 'gem_bad_' + x)); order = order.filter(x => !bad['gem_bad_' + x]).concat(order.filter(x => bad['gem_bad_' + x]));
  let r = null, last = null; const tried = [], t0 = Date.now();
  for (const m of order.slice(0, 7)) {
    if (tried.length && Date.now() - t0 > 60000) break;   // a böngésző 90 mp-es várakozásán belül maradunk (a háttér később folytatja)
    tried.push(m);
    try { r = call(m); if (m !== main) C.put('gem_ok', m, 3 * 3600); else C.remove('gem_ok'); C.remove('gem_bad_' + m); break; }
    catch (e) { last = e;
      if (!e.gCode) { try { const L = JSON.parse(C.get('gem_errs') || '[]'); L.unshift(now_() + ' – ' + m + ': ' + String(e.message || e).slice(0, 160)); C.put('gem_errs', JSON.stringify(L.slice(0, 12)), 21600); } catch (x) { } }
      if (e.gCode === 429 && /quota/i.test(e.gMsg || '')) C.put('gem_bad_' + m, 'quota', 6 * 3600);
      else if (e.gCode === 503 || e.gCode === 500 || !e.gCode) C.put('gem_bad_' + m, 'busy', 600);
      else if ((e.gCode === 404 || e.gCode === 400) && /model/i.test(e.gMsg || '')) { C.put('gem_bad_' + m, 'gone', 6 * 3600); if (m === main) try { PropertiesService.getScriptProperties().deleteProperty(GEMINI_MODEL_PROP); } catch (x) { } }
      else if (e.gCode !== 429) throw e;   // nem modell-függő hiba (pl. rossz kérés, kulcs): nincs értelme a többit próbálni
    }
  }
  if (!r) { const quota = last && last.gCode === 429 && /quota/i.test(last.gMsg || '');
    const err = new Error((quota ? 'Gemini hiba (429): elfogyott a Gemini-kulcs ingyenes kerete' : String((last && last.message) || last || 'Gemini hiba')) + ' (kipróbált modellek: ' + tried.join(', ') + ')');
    err.gCode = last ? last.gCode || 503 : 503; err.gMsg = last ? last.gMsg : ''; throw err; }
  const j = JSON.parse(r.getContentText()), t = (((j.candidates || [])[0] || {}).content || {}).parts || [];
  const txt = t.map(x => x.text || '').join(''); try { return JSON.parse(txt); } catch (e) { throw new Error('A Gemini válasza nem értelmezhető – próbáld újra.'); }
}
/* Összefoglaló – közös (Gemini és OpenAI): a kérés szövege, a mezők, és a befejezés (átirat-fájl, a lehetőség jegyzete) */
const RECSUM_FIELDS_ = { summary: 'tömör összefoglaló legfeljebb 8 pontban, soronként „• ” kezdettel', needs: 'az ügyfél elhangzott igényei soronként (szolgáltatás, dátum, helyszín, létszám, keret, határidő)', next: 'a következő konkrét lépés egy mondatban, ha elhangzott (különben üres)', nextDate: 'a következő lépés dátuma ÉÉÉÉ-HH-NN formában, ha elhangzott vagy egyértelműen következik (különben üres)' };
function recSumPrompt_(d) { return 'Az alábbi egy magyar nyelvű értékesítési beszélgetés átirata (Lumos Motion – rendezvény- és videógyártás). Lehetőség: „' + (d.title || '') + '”' + (d.client ? ', ügyfél: ' + d.client : '') + '. Mai dátum: ' + today_() + '.\n'
      + 'Készíts magyarul: summary – tömör összefoglaló legfeljebb 8 pontban („• ” kezdettel, soronként); needs – az ügyfél igényei, ami elhangzott (szolgáltatás, dátum, helyszín, létszám, keret, határidő), soronként; next – a következő konkrét lépés egy mondatban (ha elhangzott); nextDate – a következő lépés dátuma ÉÉÉÉ-HH-NN formában, ha elhangzott vagy egyértelműen következik, különben üres. Csak az átiratban elhangzottakra támaszkodj.'; }
function recFinish_(u, did, rid, d, r0, full, sum, trId) {
  const head = (d.title || '') + ' – ' + (REC_KIND[r0.kind] || 'beszélgetés') + '\n' + r0.at + ' · rögzítette: ' + r0.by + ' · hossz: ' + recDurTxt_(r0.dur) + '\n\nÖSSZEFOGLALÓ\n' + (sum.summary || '') + '\n\nAZ ÜGYFÉL IGÉNYEI\n' + (sum.needs || '–') + '\n\nKÖVETKEZŐ LÉPÉS\n' + (sum.next || '–') + (sum.nextDate ? ' (' + sum.nextDate + ')' : '') + '\n\nSZÓ SZERINTI ÁTIRAT\n' + full + '\n';
  try { if (trId) DriveApp.getFileById(trId).setContent(head); else trId = recFolder_().createFile(Utilities.newBlob(head, 'text/plain', DriveApp.getFileById(r0.fileId).getName().replace(/\.\w+$/, '') + ' – átirat.txt')).getId(); } catch (e) { Logger.log('Átirat-fájl: ' + e); }
  const nd = /^\d{4}-\d{2}-\d{2}$/.test(String(sum.nextDate || '')) ? sum.nextDate : '';
  const r = recEdit_(did, rid, x => { x.retries = 0; x.retryAt = ''; x.summary = String(sum.summary || '').slice(0, 4000); x.needs = String(sum.needs || '').slice(0, 3000); x.next = String(sum.next || '').slice(0, 300); x.nextDate = nd; x.trId = trId; x.st = 'kész'; x.err = ''; delete x.tr; });
  try { recNote_(u, did, '🎙️ Beszélgetés összefoglalója (' + recDurTxt_(r0.dur) + '):\n' + String(sum.summary || '').slice(0, 1500) + (sum.next ? '\n➜ ' + sum.next : '')); } catch (e) {}
  let deals = null; try { deals = dealsFor_(u); } catch (e) {}
  return { rec: recPub_(r), more: false, deals: deals };
}
/** Lépésenkénti feldolgozás (a kliens hívja egymás után): a: {dealId, id}. Lépések: feltöltés a Geminibe → szakaszonkénti átirat → összefoglaló. */
function recProcess_(u, a) {
  const did = str_(a && a.dealId, 64), rid = str_(a && a.id, 64), d = recDeal_(u, did);
  const o0 = qGet_('REC_' + did) || {}, r0 = (o0.list || []).find(x => x.id === rid); if (!r0) throw new Error('A felvétel nem található.');
  if (r0.st === 'várakozik' || r0.retryAt) recRetryDrop_(did, rid);   // kézzel folytatva / az időzítő hívta: nem fut kétszer
  if (r0.st === 'kész') return { rec: recPub_(r0), more: false };   // már elkészült (pl. közben kézzel folytatták) – nem készül új összefoglaló
  try {
    if (openaiKey_()) return recProcessOai_(u, did, rid, d, r0);   // OpenAI-kulccsal az OpenAI készíti (a félig Geminivel feldolgozott felvétel is átvált)
    if (!r0.gUri) {   // 1) a hangfájl a Gemini Files API-ba
      if (DriveApp.getFileById(r0.fileId).getSize() > REC_BIG) throw recTooBig_();
      const blob = DriveApp.getFileById(r0.fileId).getBlob(), bytes = blob.getBytes(), mime = r0.mime || blob.getContentType() || 'audio/webm';
      const st = gemFetch_('https://generativelanguage.googleapis.com/upload/v1beta/files', { method: 'post', contentType: 'application/json',
        headers: { 'X-Goog-Upload-Protocol': 'resumable', 'X-Goog-Upload-Command': 'start', 'X-Goog-Upload-Header-Content-Length': String(bytes.length), 'X-Goog-Upload-Header-Content-Type': mime },
        payload: JSON.stringify({ file: { display_name: 'rec-' + rid } }) });
      const up = st.getHeaders()['X-Goog-Upload-URL'] || st.getHeaders()['x-goog-upload-url']; if (!up) throw new Error('A Gemini feltöltés nem indult el.');
      const fin = UrlFetchApp.fetch(up, { method: 'post', contentType: mime, payload: bytes, muteHttpExceptions: true, headers: { 'X-Goog-Upload-Command': 'upload, finalize', 'X-Goog-Upload-Offset': '0' } });
      if (fin.getResponseCode() >= 300) throw new Error('A Gemini feltöltés hibás (' + fin.getResponseCode() + ').');
      const fj = JSON.parse(fin.getContentText()).file || {}, segs = Math.max(1, Math.ceil((Number(r0.dur) || 60) / REC_SEG));
      const r = recEdit_(did, rid, x => { x.retries = 0; x.retryAt = ''; x.gUri = fj.uri; x.gName = fj.name; x.gMime = mime; x.segs = segs; x.seg = 0; x.st = 'átirat készül'; x.err = ''; x.tr = []; });
      return { rec: recPub_(r), more: true };
    }
    if (r0.gName && r0.seg === 0 && !r0.gReady) {   // a feltöltött fájl feldolgozása (ACTIVE állapotig)
      const s = JSON.parse(gemFetch_('https://generativelanguage.googleapis.com/v1beta/' + r0.gName).getContentText());
      if (s.state === 'FAILED') throw new Error('A Gemini nem tudta feldolgozni a hangfájlt.');
      if (s.state !== 'ACTIVE') { Utilities.sleep(3000); return { rec: recPub_(r0), more: true }; }
      const r = recEdit_(did, rid, x => { x.retries = 0; x.retryAt = ''; x.gReady = 1; }); return { rec: recPub_(r), more: true };
    }
    if ((r0.seg || 0) < (r0.segs || 1)) {   // 2) szakaszonkénti szó szerinti átirat
      const i = r0.seg || 0, from = i * REC_SEG, to = Math.min((i + 1) * REC_SEG, Math.max(Number(r0.dur) || 0, (i + 1) * REC_SEG)), mmss = s => ('0' + Math.floor(s / 60)).slice(-2) + ':' + ('0' + s % 60).slice(-2);
      const prompt = 'Ez egy magyar nyelvű üzleti beszélgetés hangfelvétele (Lumos Motion – rendezvény- és videógyártás, értékesítés). Írd le SZÓ SZERINT a felvétel ' + mmss(from) + ' és ' + mmss(to) + ' közötti részét (csak ezt a részt!). '
        + 'Minden beszélőváltásnál új sor: [pp:mm] Beszélő: szöveg. A beszélőket jelöld „Beszélő 1”, „Beszélő 2”… néven, de ha a beszélgetésből kiderül a nevük, használd a nevet. Ne foglald össze, ne javítsd ki a mondatokat, ne találj ki semmit; az érthetetlen részt [érthetetlen] jelöld. Ha ebben a szakaszban nincs beszéd, a lines legyen üres.';
      const out = gemJson_([{ file_data: { mime_type: r0.gMime || 'audio/webm', file_uri: r0.gUri } }, { text: prompt }], { type: 'OBJECT', properties: { lines: { type: 'STRING' } }, required: ['lines'] }, 24000);
      const r = recEdit_(did, rid, x => { x.retries = 0; x.retryAt = ''; x.tr = (x.tr || []).concat([String(out.lines || '').trim()]); x.seg = i + 1; });
      return { rec: recPub_(r), more: true };
    }
    // 3) összefoglaló + átirat-fájl
    const full = (r0.tr || []).filter(Boolean).join('\n');
    const sum = gemJson_([{ text: recSumPrompt_(d) + '\n\nÁTIRAT:\n' + full.slice(0, 400000) }],
      { type: 'OBJECT', properties: { summary: { type: 'STRING' }, needs: { type: 'STRING' }, next: { type: 'STRING' }, nextDate: { type: 'STRING' } }, required: ['summary', 'needs', 'next', 'nextDate'] }, 4000);
    try { gemFetch_('https://generativelanguage.googleapis.com/v1beta/' + r0.gName, { method: 'delete' }); } catch (e) {}   // a Gemini-példány törlése (a felvétel a Drive-on marad)
    return recFinish_(u, did, rid, d, r0, full, sum, r0.trId || '');
  } catch (e) {
    if (e.compact) {   // túl nagy fájl: a böngésző tömöríti (16 kHz mono MP3), és ugyanehhez a bejegyzéshez tölti fel – utána innen folytatódik
      let r = null; try { r = recEdit_(did, rid, x => { x.st = 'hiba'; x.retryAt = ''; x.err = String(e.message).slice(0, 300); }); } catch (_) {}
      return { rec: recPub_(r || r0), more: false, compact: true };
    }
    /* átmeneti Gemini-hiba (túlterhelés, keret, szerverhiba): nem hiba, hanem várakozás – a háttér magától újrapróbálja (2, 5, 10, 20, 40, 60 perc múlva) */
    const tries = (Number(r0.retries) || 0) + 1;
    if ((e.gCode === 429 || e.gCode >= 500) && tries <= REC_RETRY_MIN.length) {
      const at = new Date(Date.now() + REC_RETRY_MIN[tries - 1] * 60000), atTxt = Utilities.formatDate(at, SHEET_TZ, 'yyyy-MM-dd HH:mm');
      let r = null; try { r = recEdit_(did, rid, x => { x.st = 'várakozik'; x.retries = tries; x.retryAt = atTxt; x.uid = u.id; x.err = String(e && e.message || e).slice(0, 300); }); } catch (_) {}
      recRetryAdd_(did, rid, u.id, at.getTime());
      return { rec: recPub_(r || r0), more: false, wait: true, retryAt: atTxt };
    }
    try { recEdit_(did, rid, x => { x.err = String(e && e.message || e).slice(0, 300); x.st = 'hiba'; x.retryAt = ''; }); } catch (_) {}
    throw e;
  }
}
/* Az Apps Script legfeljebb 50 MB-os fájlt tud egyben beolvasni, az OpenAI 25 MB-ot fogad: a nagyobb felvételt a böngésző tömöríti (2026-12-15). */
const REC_BIG = 45 * 1024 * 1024;
function recTooBig_() { const e = new Error('A felvétel túl nagy az átirathoz – az „Átirat folytatása” gomb előbb tömöríti (beszédhez elég minőségre), utána elkészül az átirat.'); e.compact = true; return e; }
/** A Drive-fájl egy bájttartománya (a getBlob 50 MB-os korlátja nélkül). */
function recRange_(fileId, from, to) {
  const res = UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(fileId) + '?alt=media&supportsAllDrives=true', { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), Range: 'bytes=' + from + '-' + to }, muteHttpExceptions: true });
  if (res.getResponseCode() >= 300) throw new Error('A hangfájl most nem olvasható (' + res.getResponseCode() + ').');
  return res.getContent();
}
/** MP3: az első keret helye, mérete és a bájtsebesség (CBR-nél pontos; különben a hosszból becsülve). */
function recMp3Info_(head, size, dur) {
  const b = i => head[i] & 255; let p = 0;
  if (b(0) === 0x49 && b(1) === 0x44 && b(2) === 0x33) p = 10 + ((b(6) & 127) << 21 | (b(7) & 127) << 14 | (b(8) & 127) << 7 | (b(9) & 127));
  const BR1 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320], BR2 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160];
  const SR = { 3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000] };
  for (; p + 4 <= head.length; p++) {
    if (b(p) !== 255 || (b(p + 1) & 0xE0) !== 0xE0) continue;
    const v = (b(p + 1) >> 3) & 3, l = (b(p + 1) >> 1) & 3, bi = b(p + 2) >> 4, si = (b(p + 2) >> 2) & 3;
    if (v === 1 || l !== 1 || bi === 0 || bi === 15 || si === 3) continue;
    const br = (v === 3 ? BR1 : BR2)[bi], sr = SR[v][si], frame = Math.floor((v === 3 ? 144 : 72) * br * 1000 / sr);
    const n = p + frame; if (n + 2 <= head.length && !(b(n) === 255 && (b(n + 1) & 0xE0) === 0xE0)) continue;   // a következő keret is ott kell kezdődjön
    const cbrBps = br * 1000 / 8, estBps = dur > 0 ? (size - p) / dur : 0;
    const cbr = !estBps || Math.abs(estBps - cbrBps) / cbrBps < 0.1;
    return { start: p, frame: cbr ? frame : 0, bps: cbr ? cbrBps : estBps };
  }
  return { start: 0, frame: 0, bps: dur > 0 ? size / dur : 16000 };
}

/* ---- automatikus újrapróbálás (2026-11-26): átmeneti Gemini-hibánál a háttér magától folytatja, nem kell gombot nyomni ---- */
const REC_RETRY_MIN = [2, 5, 10, 20, 40, 60];
function recRetryList_() { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('REC_RETRY') || '[]'); } catch (e) { return []; } }
function recRetrySave_(L) { PropertiesService.getScriptProperties().setProperty('REC_RETRY', JSON.stringify(L.slice(-50))); recRetrySchedule_(L); }
function recRetryAdd_(did, rid, uid, atMs) { const L = recRetryList_().filter(x => !(x.did === did && x.rid === rid)); L.push({ did: did, rid: rid, uid: uid, at: atMs }); recRetrySave_(L); }
function recRetryDrop_(did, rid) { const L = recRetryList_(), M = L.filter(x => !(x.did === did && x.rid === rid)); if (M.length !== L.length) recRetrySave_(M); }
function recRetrySchedule_(L) {   // egyetlen egyszeri időzítő a legkorábbi esedékességre
  try { ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'recRetryTick').forEach(t => ScriptApp.deleteTrigger(t));
    if (!L.length) return; const ms = Math.max(60000, Math.min.apply(null, L.map(x => x.at)) - Date.now());
    ScriptApp.newTrigger('recRetryTick').timeBased().after(ms).create(); } catch (e) { Logger.log('Átirat-újrapróbálás időzítő: ' + e); }
}
function recRetryTick() {
  const t0 = Date.now(), users = loadUsers_(); let L = recRetryList_();
  const due = L.filter(x => x.at <= Date.now() + 30000); L = L.filter(x => due.indexOf(x) < 0); recRetrySave_(L);   // a sorra kerülőket kivesszük (újabb átmeneti hibánál a feldolgozás visszateszi)
  due.forEach(x => { const u = users.find(v => v.id === x.uid && !v.disabled); if (!u) return;
    try { let done = false; for (let n = 0; n < 60 && Date.now() - t0 < 4.5 * 60000; n++) { const r = recProcess_(u, { dealId: x.did, id: x.rid }); if (!r.more) { done = true; break; } }
      if (!done) recRetryAdd_(x.did, x.rid, x.uid, Date.now() + 60000); }   // időkeret vége: egy perc múlva folytatja
    catch (e) { Logger.log('Átirat-újrapróbálás (' + x.rid + '): ' + e); } });
}

/** A javasolt következő lépés átvétele a lehetőséghez: a: {dealId, next, nextDate} */
function recApplyNext_(u, a) {
  const did = str_(a && a.dealId, 64); recDeal_(u, did); const ns = str_(a.next, 300).trim(), nd = /^\d{4}-\d{2}-\d{2}$/.test(String(a.nextDate || '')) ? a.nextDate : '';
  if (!ns) throw new Error('Nincs következő lépés.');
  withLock_(() => { const sh = sheetFor_('deals'), row = findRow_(sh, did); if (!row) throw new Error('A lehetőség nem található.'); const x = readRow_('deals', sh, row);
    x.nextStep = ns; if (nd) x.nextDate = nd; else if (!x.nextDate) x.nextDate = today_(); x.updatedAt = now_(); x.updatedBy = u.name; putRow_('deals', sh, x, row); dbFlush_(); });
  return { deals: dealsFor_(u) };
}

/* ===== Visszahallgatás az appban (Ervin, 2026-12-10): a Drive beágyazott lejátszója iPaden bejelentkezést kért (harmadik féltől származó sütik).
   Ezért a hangfájlt az app maga adja át darabokban (a jogosultságot a lehetőség dönti el, mint a listánál); a böngésző összerakja és lejátssza. */
const REC_PART_ = 8000000;   // ~8 MB nyers → ~10,7 MB base64 (a hívás közvetlenül az Apps Scripthez megy, a Vercel-korlát nem számít)
function recAudio_(u, a) {
  const did = str_(a && a.dealId, 64), rid = str_(a && a.id, 40); recDeal_(u, did);
  const o = qGet_('REC_' + did) || {}, r = (o.list || []).find(x => x.id === rid); if (!r || !r.fileId) throw new Error('A felvétel nem található.');
  const f = DriveApp.getFileById(r.fileId), size = f.getSize(), parts = Math.max(1, Math.ceil(size / REC_PART_)), i = Math.max(0, Math.min(parts - 1, Number(a.part) || 0));
  const from = i * REC_PART_, to = Math.min(size, from + REC_PART_) - 1;
  const res = UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(r.fileId) + '?alt=media&supportsAllDrives=true', { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), Range: 'bytes=' + from + '-' + to }, muteHttpExceptions: true });
  if (res.getResponseCode() >= 300) throw new Error('A hangfájl most nem olvasható (' + res.getResponseCode() + ').');
  return { b64: Utilities.base64Encode(res.getContent()), part: i, parts: parts, size: size, mime: f.getMimeType() || 'audio/mp4' };
}
