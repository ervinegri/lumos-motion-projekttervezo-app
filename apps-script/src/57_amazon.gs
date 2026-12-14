/* ===================== AMAZON BUSINESS: bejövő számlák automatikusan (Ervin, 2026-12-11) =====================
   Az Amazon (külföldi eladó) nem jelent a NAV-nak, ezért a számlái a számlázz.hu bejövő listájába sem érkeznek.
   Ez a modul az Amazon Business API-val hozza be őket:
     1) Reconciliation API: a cég rendelései / terhelései (rendelésszám, dátum, összeg, eladó),
     2) Document API (Reports API, GET_AB_INVOICE_PDF): rendelésenként a számla PDF-je,
     3) a PDF a Drive „Bejövő” mappájába kerül, az adatai (számlaszám, eladó, nettó / ÁFA / bruttó, deviza) a Reconciliation adataiból
        (AI nélkül – 2026-12-14 óta az Amazon-adat nem megy az OpenAI-hoz), devizásnál MNB-árfolyammal forintra váltva,
     4) a számla a többi bejövő számla mellé kerül (szDocs, kind 'be', azonosító be_amz_…): a Bevétel és kiadás oldalon
        egy kattintással kiadásként rögzíthető; ha a kártyás terhelést már rögzítették, ahhoz kapcsolódik.
   Futás: óránként (amazonTick – csak ha van függő számla, vagy 6 óra eltelt), az éjszakai karbantartásban, és kézzel.
   A titkok (Client secret, frissítő token) csak a szkript tulajdonságaiban vannak, a böngészőnek szóló válaszba nem kerülnek. */

const AMZ_APP_PROP = 'AMAZON_APP_SECRET', AMZ_TOK_PROP = 'AMAZON_REFRESH_TOKEN', AMZ_INFO_PROP = 'AMAZON_INFO', AMZ_PEND_PROP = 'AMAZON_PENDING', AMZ_DONE_PROP = 'AMAZON_DONE';
const AMZ_API_ = 'https://eu.business-api.amazon.com', AMZ_LWA_ = 'https://api.amazon.com/auth/o2/token', AMZ_REDIRECT_ = 'https://projekttervezo.lumosmotion.hu/';
/* Amazon Business EU-s oldalai (a jóváhagyó oldal címe és a piactér-azonosító) */
const AMZ_SITES_ = {
  de: { host: 'www.amazon.de', mp: 'A1PA6795UKMFR9', name: 'amazon.de (Németország)' },
  fr: { host: 'www.amazon.fr', mp: 'A13V1IB3VIYZZH', name: 'amazon.fr (Franciaország)' },
  it: { host: 'www.amazon.it', mp: 'APJ6JRA9NG5V4', name: 'amazon.it (Olaszország)' },
  es: { host: 'www.amazon.es', mp: 'A1RKKUPIHCS9HS', name: 'amazon.es (Spanyolország)' },
  uk: { host: 'www.amazon.co.uk', mp: 'A1F83G8C2ARO7P', name: 'amazon.co.uk (Egyesült Királyság)' }
};
const AMZ_BACKFILL_DAYS_ = 90, AMZ_WINDOW_DAYS_ = 30, AMZ_RETRY_DAYS_ = 21, AMZ_MAX_CREATE_ = 10;

function amzJson_(k) { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty(k) || 'null'); } catch (e) { return null; } }
function amzPut_(k, v) { PropertiesService.getScriptProperties().setProperty(k, JSON.stringify(v)); }
/* nagy objektum több tulajdonságban (egy tulajdonság legfeljebb ~9 KB): k, k_1, k_2 … */
function amzBigGet_(k) { const P = PropertiesService.getScriptProperties(), o = {};
  for (let i = 0; i < 60; i++) { const v = P.getProperty(i ? k + '_' + i : k); if (v == null) break; try { Object.assign(o, JSON.parse(v)); } catch (e) { } }
  return o; }
function amzBigPut_(k, obj) { const P = PropertiesService.getScriptProperties(), parts = []; let cur = {}, len = 2;
  Object.keys(obj).forEach(x => { const s = JSON.stringify(x).length + JSON.stringify(obj[x]).length + 2; if (len + s > 8000 && Object.keys(cur).length) { parts.push(cur); cur = {}; len = 2; } cur[x] = obj[x]; len += s; });
  parts.push(cur);
  parts.forEach((o, i) => P.setProperty(i ? k + '_' + i : k, JSON.stringify(o)));
  for (let i = parts.length; i < 60; i++) { const kk = k + '_' + i; if (P.getProperty(kk) == null) break; P.deleteProperty(kk); } }
function amzBigDel_(k) { const P = PropertiesService.getScriptProperties(); P.deleteProperty(k); for (let i = 1; i < 60; i++) { if (P.getProperty(k + '_' + i) == null) break; P.deleteProperty(k + '_' + i); } }
function amzApp_() { const a = amzJson_(AMZ_APP_PROP); return a && a.cid && a.sec ? a : null; }
function amzRt_() { const t = amzJson_(AMZ_TOK_PROP); return t && t.rt ? String(t.rt) : ''; }
function amzSite_(app) { return AMZ_SITES_[(app && app.site) || 'de'] || AMZ_SITES_.de; }
/** be van-e kapcsolva (a gyors úton – Vercel – a titkot nem látjuk, csak azt, hogy be van-e állítva) */
function amazonOn_() {
  try { if (typeof __has === 'function') return !!(__has(AMZ_APP_PROP) && __has(AMZ_TOK_PROP)); } catch (e) { }
  try { return !!(amzApp_() && amzRt_()); } catch (e) { return false; }
}
function amzInfo_() { return amzJson_(AMZ_INFO_PROP) || {}; }
function amzInfoSet_(o) { const i = Object.assign(amzInfo_(), o); amzPut_(AMZ_INFO_PROP, i); return i; }

/* ---------- Hozzáférés (Login with Amazon) ---------- */
function amzLwa_(payload) {
  const r = UrlFetchApp.fetch(AMZ_LWA_, { method: 'post', payload: payload, muteHttpExceptions: true }), c = r.getResponseCode();
  let j = null; try { j = JSON.parse(r.getContentText()); } catch (e) { }
  if (c >= 300 || !j || !j.access_token) {
    const why = j && (j.error_description || j.error) ? String(j.error_description || j.error).slice(0, 200) : 'HTTP ' + c;
    const err = new Error('Az Amazon nem adott hozzáférést (' + why + ').' + (j && /invalid_grant/.test(String(j.error)) ? ' A jóváhagyás lejárt vagy visszavonták – kapcsold össze újra.' : j && /invalid_client/.test(String(j.error)) ? ' Ellenőrizd a Client ID-t és a Client secretet.' : ''));
    err.amzCode = c; err.grant = !!(j && /invalid_grant/.test(String(j.error))); throw err;
  }
  return j;
}
function amzAccess_(fresh) {
  const C = CacheService.getScriptCache(); if (!fresh) { const hit = C.get('amz_at'); if (hit) return hit; }
  const app = amzApp_(), rt = amzRt_(); if (!app || !rt) throw new Error('Az Amazon Business nincs összekapcsolva (Beállítások → Amazon Business).');
  const j = amzLwa_({ grant_type: 'refresh_token', refresh_token: rt, client_id: app.cid, client_secret: app.sec });
  C.put('amz_at', String(j.access_token), Math.max(60, Math.min(3000, (Number(j.expires_in) || 3600) - 300)));
  return String(j.access_token);
}
function amzErrMsg_(txt) {
  try { const j = JSON.parse(txt), e = (j.errors || [])[0] || j; return String(e.message || e.details || e.code || txt).slice(0, 300); } catch (e) { return String(txt || '').slice(0, 300); }
}
/** Hívás az Amazon Business API-ra: lejárt hozzáférésnél egyszer újat kér, korlátozásnál / szerverhibánál vár és újrapróbál. */
function amzApi_(method, path, query, body) {
  const qs = query ? Object.keys(query).filter(k => query[k] !== undefined && query[k] !== '').map(k => encodeURIComponent(k) + '=' + encodeURIComponent(query[k])).join('&') : '';
  const url = AMZ_API_ + path + (qs ? '?' + qs : ''), info = amzInfo_();
  let fresh = false, last = null;
  for (let i = 0; i < 4; i++) {
    const h = { 'x-amz-access-token': amzAccess_(fresh), 'user-agent': 'LumosMotionProjekttervezo/1.0 (Language=Apps Script)' };
    if (info.user) h['x-amz-user-email'] = String(info.user);
    const o = { method: method, headers: h, muteHttpExceptions: true }; if (body) { o.contentType = 'application/json'; o.payload = JSON.stringify(body); }
    const r = UrlFetchApp.fetch(url, o), c = r.getResponseCode(), txt = r.getContentText();
    if (c < 300) { try { return txt ? JSON.parse(txt) : {}; } catch (e) { throw new Error('Az Amazon válasza nem értelmezhető (' + path + ').'); } }
    last = { c: c, msg: amzErrMsg_(txt) };
    if ((c === 401 || c === 403) && !fresh && /token|expired|unauthori[sz]ed/i.test(txt)) { fresh = true; continue; }
    if (c === 429 || c >= 500) { Utilities.sleep(1500 * Math.pow(2, i)); continue; }
    break;
  }
  const nice = last.c === 403 ? ' – a fiókhoz vagy az alkalmazáshoz hiányzik a jogosultság (a fejlesztői profilban a „Business Purchase Reconciliation” szerep, és az Amazon Business-fiók admin jóváhagyása kell)'
    : last.c === 429 ? ' – az Amazon most korlátozza a kéréseket, a következő futás folytatja' : '';
  const err = new Error('Amazon Business API hiba (' + last.c + ', ' + path.split('?')[0] + '): ' + last.msg + nice); err.amzCode = last.c; throw err;
}

/* ---------- Rendelések a Reconciliation API-ból ---------- */
function amzMoney_(x) {
  if (x == null || x === '') return null;
  if (typeof x === 'number' || typeof x === 'string') { const v = Number(String(x).replace(',', '.')); return isFinite(v) ? { v: v, cur: '' } : null; }
  if (typeof x === 'object') { const v = Number(x.amount != null ? x.amount : x.value != null ? x.value : x.currencyAmount); if (!isFinite(v)) return null; return { v: v, cur: String(x.currencyCode || x.currency || '').toUpperCase() }; }
  return null;
}
function amzPick_(o, keys) { for (const k of keys) { const p = k.split('.'); let v = o; for (const n of p) v = v && v[n]; if (v != null && v !== '') return v; } return null; }
/** A Reconciliation-válaszból rendelésenként: rendelésszám, dátum, végösszeg (devizával), eladó, tételek. (Tiszta függvény – teszt őrzi.) */
function amzOrdersFrom_(j) {
  const txs = (j && (j.transactions || (j.payload && j.payload.transactions) || j.transactionList)) || [], M = {};
  txs.forEach(tx => {
    const type = String(tx.transactionType || tx.type || ''), date = String(amzPick_(tx, ['transactionDate', 'orderDate', 'feedDate', 'postedDate']) || '').slice(0, 10);
    const lines = tx.transactionLineItems || tx.lineItems || tx.transactionLines || [tx];
    lines.forEach(li => {
      const oid = String(amzPick_(li, ['orderId', 'orderID', 'orderDetails.orderId', 'orderLineItem.orderId']) || amzPick_(tx, ['orderId', 'orderID']) || '').trim();
      if (!/^[\w-]{6,40}$/.test(oid)) return;
      const o = M[oid] = M[oid] || { orderId: oid, date: date, total: 0, cur: '', seller: '', items: [], refund: 0, charge: 0, lines: [], ships: [] };
      if (date && (!o.date || date < o.date)) o.date = date;
      const m = amzMoney_(amzPick_(li, ['totalAmount', 'transactionAmount', 'amount', 'itemTotal', 'chargeAmount', 'principalAmount'])) || amzMoney_(amzPick_(tx, ['transactionAmount', 'totalAmount', 'amount']));
      if (m) { const neg = /refund|credit|return/i.test(type); o.total += neg ? -Math.abs(m.v) : m.v; if (m.cur) o.cur = m.cur; if (neg) o.refund++; else o.charge++; }
      else if (/refund|credit|return/i.test(type)) o.refund++; else o.charge++;
      const s = amzPick_(li, ['sellerInfo.sellerName', 'sellerName', 'seller.name', 'merchantName', 'sellerDetails.sellerName']); if (s && !o.seller) o.seller = String(s).slice(0, 120);
      const t = amzPick_(li, ['productTitle', 'itemTitle', 'title', 'itemDescription', 'productDetails.title']); if (t && o.items.length < 5) o.items.push(String(t).slice(0, 80));
      const lid = amzPick_(li, ['orderLineItemId', 'orderLineItemID', 'lineItemId']); if (lid && o.lines.indexOf(String(lid)) < 0) o.lines.push(String(lid));
      const sid = amzPick_(li, ['shipmentId', 'shipmentID', 'shipmentDetails.shipmentId']); if (sid && o.ships.indexOf(String(sid)) < 0) o.ships.push(String(sid));
    });
  });
  return Object.keys(M).map(k => M[k]).sort((a, b) => String(a.date).localeCompare(String(b.date)));
}
function amzIso_(d) { return Utilities.formatDate(d, 'UTC', "yyyy-MM-dd'T'HH:mm:ss'Z'"); }
/** A cég rendelései az adott időszakban (30 napos szakaszokban, lapozással). */
function amzOrders_(fromDate, toDate) {
  const out = {}, seen = {}; let sample = '';
  for (let a = new Date(fromDate.getTime()); a < toDate; a = new Date(a.getTime() + AMZ_WINDOW_DAYS_ * 864e5)) {
    const b = new Date(Math.min(toDate.getTime(), a.getTime() + AMZ_WINDOW_DAYS_ * 864e5)); let tok = '', guard = 0;
    do {
      const j = amzApi_('get', '/reconciliation/2021-01-08/transactions', tok ? { nextPageToken: tok } : { feedStartDate: amzIso_(a), feedEndDate: amzIso_(b) });
      if (!sample && j && (j.transactions || []).length) sample = JSON.stringify(j).slice(0, 4000);
      const fresh = ((j && (j.transactions || (j.payload && j.payload.transactions))) || []).filter(tx => { const k = String(tx.transactionId || tx.id || '') || JSON.stringify(tx); if (seen[k]) return false; seen[k] = 1; return true; });   // az időszakok határán ne számoljuk kétszer
      amzOrdersFrom_({ transactions: fresh }).forEach(o => { const c = out[o.orderId]; if (!c) out[o.orderId] = o; else { c.total += o.total; c.refund += o.refund; c.charge += o.charge; if (!c.seller) c.seller = o.seller; if (!c.cur) c.cur = o.cur; o.items.forEach(x => { if (c.items.length < 5 && c.items.indexOf(x) < 0) c.items.push(x); }); o.lines.forEach(x => { if (c.lines.indexOf(x) < 0) c.lines.push(x); }); o.ships.forEach(x => { if (c.ships.indexOf(x) < 0) c.ships.push(x); }); if (o.date < c.date) c.date = o.date; } });
      tok = String((j && (j.nextPageToken || (j.pagination && j.pagination.nextPageToken))) || '');
    } while (tok && ++guard < 50);
  }
  if (sample) amzInfoSet_({ sample: sample, sampleAt: now_() });
  return Object.keys(out).map(k => out[k]);
}

/* ---------- Számla-PDF a Document API-ból ---------- */
/** Jelentés kérése egy rendelés számláira. A kérés formáját (piactér-azonosítóval / anélkül, tételazonosítókkal) az első sikeres alakhoz igazítja, és megjegyzi. */
function amzReportCreate_(o) {
  const mp = amzSite_(amzApp_()).mp, info = amzInfo_();
  const opts = { orderId: o.orderId }, full = Object.assign({}, opts, o.lines && o.lines.length === 1 ? { orderLineItemId: o.lines[0] } : {}, o.ships && o.ships.length === 1 ? { shipmentId: o.ships[0] } : {});
  const V = [{ reportType: 'GET_AB_INVOICE_PDF', marketplaceIds: [mp], reportOptions: opts }, { reportType: 'GET_AB_INVOICE_PDF', reportOptions: opts }, { reportType: 'GET_AB_INVOICE_PDF', marketplaceIds: [mp], reportOptions: full }];
  const first = Number(info.variant) || 0, order = [first].concat([0, 1, 2].filter(i => i !== first));
  let last = null;
  for (const i of order) {
    try { const j = amzApi_('post', '/reports/2021-09-30/reports', null, V[i]); const rid = String(j.reportId || (j.payload && j.payload.reportId) || ''); if (!rid) throw new Error('Az Amazon nem adott jelentés-azonosítót.'); if (i !== first) amzInfoSet_({ variant: i }); return rid; }
    catch (e) { last = e; if (e.amzCode !== 400) throw e; }
  }
  throw last;
}
function amzReportGet_(rid) { const j = amzApi_('get', '/reports/2021-09-30/reports/' + encodeURIComponent(rid)); return j.payload || j; }
/** A jelentés fájlja → PDF-ek (közvetlen PDF, ZIP, GZIP, vagy PDF-linkeket tartalmazó JSON). */
function amzReportPdfs_(docId) {
  const d = amzApi_('get', '/reports/2021-09-30/documents/' + encodeURIComponent(docId)), doc = d.payload || d;
  if (!doc.url) throw new Error('A számla-jelentéshez nincs letöltési cím.');
  const r = UrlFetchApp.fetch(String(doc.url), { muteHttpExceptions: true }); if (r.getResponseCode() >= 300) throw new Error('A számla letöltése nem sikerült (HTTP ' + r.getResponseCode() + ').');
  return amzPdfsOf_(r.getBlob(), 0);
}
function amzPdfsOf_(blob, depth) {
  const b = blob.getBytes(), sig = String.fromCharCode.apply(null, b.slice(0, 4).map(x => x & 255));
  if (sig === '%PDF') return [blob.setContentType('application/pdf')];
  if (depth > 2) return [];
  if (sig.slice(0, 2) === 'PK') return Utilities.unzip(blob).reduce((a, x) => a.concat(amzPdfsOf_(x, depth + 1)), []);
  if ((b[0] & 255) === 0x1f && (b[1] & 255) === 0x8b) return amzPdfsOf_(Utilities.ungzip(blob.setContentType('application/x-gzip')), depth + 1);
  let txt = ''; try { txt = blob.getDataAsString('UTF-8'); } catch (e) { }
  const urls = (txt.match(/https:\/\/[^\s"'<>]+/g) || []).filter(u => /\.pdf|invoice|document/i.test(u)).slice(0, 10);
  return urls.reduce((a, u) => { try { const r = UrlFetchApp.fetch(u, { muteHttpExceptions: true }); if (r.getResponseCode() < 300) return a.concat(amzPdfsOf_(r.getBlob(), depth + 1)); } catch (e) { } return a; }, []);
}

/* ---------- A számla adatai ---------- */
const AMZ_FIELDS_ = { invoiceNo: 'A számla (vagy jóváíró számla) száma, pontosan ahogy a PDF-en áll', seller: 'Az eladó / számlakibocsátó cég neve', sellerVat: 'Az eladó közösségi adószáma (pl. LU20260743), ha van',
  issueDate: 'A számla kelte ÉÉÉÉ-HH-NN formában', deliveryDate: 'A teljesítés (szállítás) dátuma ÉÉÉÉ-HH-NN formában; ha nincs külön, a kelte', currency: 'A számla devizája háromjegyű kóddal (EUR, HUF, GBP…)',
  net: 'Nettó végösszeg számként, pont tizedesjellel, ezres elválasztó nélkül', vat: 'Az ÁFA összesen számként (0, ha fordított adózás / nincs ÁFA)', gross: 'Bruttó végösszeg (fizetendő) számként',
  vatRate: 'Az ÁFA-kulcs százalékban számként (pl. 27, 19, 0); több kulcsnál a legnagyobb', creditNote: '"igen", ha ez jóváíró számla / credit note, különben "nem"', items: 'A tételek rövid felsorolása magyarul, legfeljebb 150 karakter' };
/** A PDF adatai az OpenAI-jal (ha van kulcs). Hibánál null – ilyenkor a Reconciliation adatai maradnak. */
/* 2026-12-14 (Ervin döntése): az Amazon Business-adat NEM mehet külső AI-hoz (OpenAI) – az Amazon API-hozzáférési kérdőívben is így vállaltuk.
   Ezért a PDF-et nem olvastatjuk AI-jal: a számla adatai a Reconciliation API-ból jönnek. Visszakapcsolni csak az Amazon felé tett bejelentés után szabad. */
const AMZ_AI_OFF_ = true;
function amzPdfData_(pdf) {
  if (AMZ_AI_OFF_) return null;
  if (typeof openaiKey_ !== 'function' || !openaiKey_()) return null;
  try {
    const schema = { type: 'object', properties: {}, required: Object.keys(AMZ_FIELDS_), additionalProperties: false };
    Object.keys(AMZ_FIELDS_).forEach(k => { schema.properties[k] = { type: 'string', description: AMZ_FIELDS_[k] }; });
    const body = { model: oaiChatModel_(), max_completion_tokens: 2000, response_format: { type: 'json_schema', json_schema: { name: 'szamla', strict: true, schema: schema } },
      messages: [{ role: 'user', content: [{ type: 'text', text: 'Ez egy Amazon-vásárlás számlája (PDF). Olvasd ki belőle a kért adatokat. Ha egy adat nincs rajta, üres szöveget adj.' },
        { type: 'file', file: { filename: 'szamla.pdf', file_data: 'data:application/pdf;base64,' + Utilities.base64Encode(pdf.getBytes()) } }] }] };
    const j = JSON.parse(oaiFetch_('chat/completions', { method: 'post', contentType: 'application/json', payload: JSON.stringify(body) }).getContentText());
    return JSON.parse((((j.choices || [])[0] || {}).message || {}).content || 'null');
  } catch (e) { Logger.log('Amazon-számla olvasása (OpenAI): ' + e); return null; }
}
function amzNum_(x) { const s = String(x == null ? '' : x).replace(/\s/g, ''); if (!s) return null; const v = Number(/,\d{1,2}$/.test(s) ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '')); return isFinite(v) ? v : null; }
function amzDay_(x) { const m = /(\d{4})-(\d{2})-(\d{2})/.exec(String(x || '')); return m ? m[0] : ''; }
/** A bejövő-számla sor (szDocs) összeállítása. Devizás számla: MNB-árfolyammal forintra. Nettó a mi könyveinkben: magyar 27%-os ÁFÁnál a nettó,
    külföldi (itthon le nem vonható) ÁFÁnál a bruttó, fordított adózásnál (0 ÁFA) a nettó = bruttó. (A rate paraméter a teszthez.) */
function amzDocRow_(o, x, idx, pdfUrl, rate) {
  x = x || {}; const credit = /^igen|^yes|^true/i.test(String(x.creditNote || '')) || (!x.gross && o.total < 0);
  const cur = String(x.currency || o.cur || 'EUR').toUpperCase().slice(0, 3), kelt = amzDay_(x.issueDate) || o.date || today_(), telj = amzDay_(x.deliveryDate) || kelt;
  let gross = amzNum_(x.gross), net = amzNum_(x.net), vat = amzNum_(x.vat);
  const guess = gross == null;   // a PDF adatai nélkül: a rendelés végösszege (több PDF-nél csak az elsőhöz – a többi összegét a PDF-ből kell átírni)
  if (gross == null) gross = idx ? 0 : Math.abs(o.total || 0);
  if (net == null) net = vat != null ? gross - vat : gross;
  if (vat == null) vat = Math.max(0, gross - net);
  gross = Math.abs(gross); net = Math.abs(net); vat = Math.abs(vat);
  const vr = amzNum_(x.vatRate), hu27 = (vr != null ? Math.abs(vr - 27) < 0.6 : false) || (net > 0 && Math.abs(vat - net * 0.27) <= Math.max(0.02, net * 0.005));
  const bookNet = hu27 ? net : gross;   // külföldi ÁFA itthon nem vonható le: a költség a bruttó
  let r = 1; if (cur !== 'HUF') { r = rate != null ? rate : (mnbRate_(cur, kelt) || {}).rate; if (!(r > 0)) throw new Error('Nincs MNB-árfolyam (' + cur + ', ' + kelt + ') – a következő futás újrapróbálja.'); }
  const huf = v => Math.round(v * r) * (credit ? -1 : 1);
  let seller = String(x.seller || o.seller || 'Amazon').trim().slice(0, 100); if (!/amazon/i.test(seller)) seller = 'Amazon · ' + seller;
  const orig = cur !== 'HUF' ? 'eredeti: ' + (credit ? '−' : '') + gross.toFixed(2).replace('.', ',') + ' ' + cur + ' bruttó (MNB ' + String(r).replace('.', ',') + ' Ft/' + cur + ', ' + kelt + ')' : '';
  const note = [guess && idx ? 'az összeget a PDF-ből írd át' : guess ? 'összeg az Amazon rendelési adataiból' : '', orig, !hu27 && vat > 0 ? 'külföldi ÁFA – költség a bruttó' : '', 'rendelés: ' + o.orderId, String(x.items || o.items.join(', ') || '').slice(0, 160)].filter(Boolean).join(' · ');
  const oid = o.orderId.replace(/[^\w-]/g, '').slice(0, 40);
  return { id: 'be_amz_' + oid + (idx ? '_' + idx : ''), kind: 'be', szId: 'amz:' + o.orderId + (idx ? '#' + idx : ''), no: String(x.invoiceNo || o.orderId).trim().slice(0, 60), type: credit ? 'J' : 'SZ',
    kelt: kelt, telj: telj, fizh: '', payMethod: 'bankkártya (Amazon Business)', partnerName: seller, partnerTax: String(x.sellerVat || '').replace(/\s/g, '').slice(0, 30), partnerAccount: '',
    net: huf(bookNet), vat: huf(hu27 ? vat : 0), gross: huf(gross), currency: 'HUF', paid: huf(gross), paidAt: kelt, storno: '', items: note.slice(0, 400), pdfUrl: pdfUrl || '', receivedAt: now_(),
    crewId: '', status: '', expenseId: '', handledBy: '', handledAt: '' };
}
/** Egy rendelés számlái: PDF a Drive-ra, sor a bejövő számlák közé. Visszaadja, hány új számla lett. */
function amzSaveInvoices_(o, pdfs) {
  const docs0 = readAll_('szDocs'); let n = 0;
  pdfs.forEach((pdf, i) => {
    const x = amzPdfData_(pdf), row = amzDocRow_(o, x, i, '');
    if (docs0.some(d => d.id === row.id || (d.kind === 'be' && row.no !== o.orderId && d.no === row.no && /amazon/i.test(String(d.partnerName))))) return;   // már megvan (újrafutás, vagy ugyanaz a számla más rendelésnél)
    try { row.pdfUrl = szDocPdf_(row, Utilities.base64Encode(pdf.getBytes())); } catch (e) { Logger.log('Amazon-számla PDF mentése: ' + e); }
    let added = false;
    withLock_(() => { const sh = sheetFor_('szDocs'); if (findRow_(sh, row.id)) return; putRow_('szDocs', sh, row, 0); dbFlush_(); added = true; });
    if (added) n++;
  });
  return n;
}

/* ---------- Szinkron ---------- */
/** A teljes kör: új rendelések → számla-jelentés kérése; a függők lekérdezése → PDF → bejövő számla. Egyszerre csak egy futás. */
function amazonSync_(u, a) {
  if (!amazonOn_()) throw new Error('Az Amazon Business nincs összekapcsolva (Beállítások → Amazon Business).');
  const C = CacheService.getScriptCache(); if (C.get('amz_run')) return Object.assign(amazonStatus_(), { busy: true });
  C.put('amz_run', '1', 330);
  const t0 = Date.now(), budget = (a && a.budgetMs) || 270000, res = { added: 0, asked: 0, waiting: 0, failed: [] };
  try {
    const info = amzInfo_(), P = amzBigGet_(AMZ_PEND_PROP), D = amzBigGet_(AMZ_DONE_PROP), now = new Date();
    const from = info.cursor ? new Date(info.cursor) : info.from ? new Date(info.from + 'T00:00:00Z') : new Date(now.getTime() - AMZ_BACKFILL_DAYS_ * 864e5);
    /* 1) rendelések: az utolsó lekérdezéstől (3 nap átfedéssel – a terhelések késve jelenhetnek meg) */
    const orders = amzOrders_(from, now);
    orders.forEach(o => { if (D[o.orderId] || P[o.orderId]) return; if (o.charge === 0 && o.refund > 0) return;   // csak visszatérítés: a jóváíró számla a rendelés jelentésével jön
      P[o.orderId] = { o: o, rid: '', at: now_(), first: now_(), tries: 0, next: 0 }; });
    amzBigPut_(AMZ_PEND_PROP, P);
    /* 2) jelentések kérése (korlátozva, a legrégebbitől) és a függők lekérdezése */
    const step = () => {
      let created = 0;
      Object.keys(P).sort((x, y) => String(P[x].o.date).localeCompare(String(P[y].o.date))).forEach(k => {
        const p = P[k]; if (Date.now() - t0 > budget) return;
        try {
          if (!p.rid) { if (created >= AMZ_MAX_CREATE_ || (p.next && Date.now() < p.next)) return; p.rid = amzReportCreate_(p.o); p.tries++; p.at = now_(); created++; res.asked++; return; }
          const r = amzReportGet_(p.rid), st = String(r.processingStatus || '');
          if (st === 'DONE' && r.reportDocumentId) {
            const pdfs = amzReportPdfs_(String(r.reportDocumentId));
            if (!pdfs.length) throw new Error('A jelentésben nem volt PDF.');
            res.added += amzSaveInvoices_(p.o, pdfs); D[k] = now_(); delete P[k]; return;
          }
          if (st === 'CANCELLED' || st === 'FATAL') {   // jellemzően: a számla még nem készült el (pl. nincs feladva) – később újra
            const age = (Date.now() - new Date(String(p.first).replace(' ', 'T')).getTime()) / 864e5;
            if (age > AMZ_RETRY_DAYS_ || p.tries >= 12) { D[k] = now_() + ' (nincs számla)'; delete P[k]; res.failed.push(k + ': ' + AMZ_RETRY_DAYS_ + ' nap alatt sem készült számla'); return; }
            p.rid = ''; p.next = Date.now() + 12 * 3600e3; p.last = st; return;
          }
          res.waiting++;
        } catch (e) {
          p.err = String(e && e.message || e).slice(0, 300); p.rid = ''; p.next = Date.now() + 6 * 3600e3; res.failed.push(k + ': ' + p.err);
          if (e.amzCode === 401 || e.amzCode === 403 || e.grant) throw e;   // hozzáférési hiba: a többit se próbáljuk
        }
      });
    };
    step();
    /* kézi futásnál pár kör várakozás, hogy az eredmény azonnal látsszon */
    for (let i = 0; i < 4 && a && a.wait && Object.keys(P).some(k => P[k].rid) && Date.now() - t0 < budget - 30000; i++) { Utilities.sleep(8000); res.waiting = 0; step(); }
    Object.keys(D).forEach(k => { const d = new Date(String(D[k]).slice(0, 10)); if (d.getTime() < Date.now() - 400 * 864e5) delete D[k]; });   // a nagyon régiek kimaradhatnak (a szDocs úgyis őrzi)
    amzBigPut_(AMZ_PEND_PROP, P); amzBigPut_(AMZ_DONE_PROP, D);
    amzInfoSet_({ cursor: new Date(now.getTime() - 3 * 864e5).toISOString(), lastSync: now_(), lastErr: res.failed.length ? res.failed.slice(0, 3).join(' · ') : '', errAt: res.failed.length ? now_() : '', lastAdded: res.added, total: (Number(info.total) || 0) + res.added, mailed: res.failed.length ? info.mailed : '' });
    if (res.added) { try { dataBump_(); } catch (e) { } logEvent_(u || { name: 'Rendszer' }, 'Bevétel és kiadás', 'Amazon Business', res.added + ' új számla'); }
    return Object.assign(amazonStatus_(), { run: res });
  } catch (e) {
    const msg = String(e && e.message || e).slice(0, 400), info = amzInfoSet_({ lastErr: msg, errAt: now_(), lastSync: now_() });
    if (!u && !info.mailed) { amzErrMail_(msg); amzInfoSet_({ mailed: now_() }); }   // időzített futás: egyszer szólunk e-mailben, a hiba javulásáig nem többször
    throw e;
  } finally { C.remove('amz_run'); }
}
function amzErrMail_(msg) {
  try { const to = loadUsers_().filter(x => x && x.role === 'admin' && !x.disabled && /@/.test(String(x.email || ''))).map(x => String(x.email).trim().toLowerCase());
    if (to.length) gmailSend_(to.join(','), '⚠️ Amazon Business: a számlák lekérése nem sikerült', 'Az Amazon Business számláinak automatikus lekérése hibára futott:\n\n' + msg + '\n\nAz app óránként újrapróbálja. Részletek és kapcsolat-ellenőrzés: Projekttervező → Beállítások → Amazon Business.', { __nk: 'amzErr' }); }
  catch (e) { Logger.log('Amazon-hiba e-mail: ' + e); }
}
/** Időzített futás (óránként): csak ha van függő számla, vagy 6 órája nem futott. Az éjszakai karbantartás is hívja. */
function amazonTick() {
  if (!amazonOn_()) return;
  const info = amzInfo_(), P = amzBigGet_(AMZ_PEND_PROP), last = info.lastSync ? new Date(String(info.lastSync).replace(' ', 'T')).getTime() : 0;
  if (!Object.keys(P).length && last && Date.now() - last < 6 * 3600e3) return;
  try { amazonSync_(null, {}); } catch (e) { Logger.log('Amazon Business szinkron: ' + e); }
}
function amzTrigger_(on) {
  try { const T = ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'amazonTick');
    if (on && !T.length) ScriptApp.newTrigger('amazonTick').timeBased().everyHours(1).create();
    if (!on) T.forEach(t => ScriptApp.deleteTrigger(t)); } catch (e) { Logger.log('Amazon-időzítő: ' + e); }
}

/* ---------- Beállítás (ügyvezető) ---------- */
function amazonStatus_(check) {
  const app = amzJson_(AMZ_APP_PROP) || {}, rt = amzRt_(), info = amzInfo_(), P = amzBigGet_(AMZ_PEND_PROP);
  const out = { app: !!(app.cid && app.sec), cid: app.cid || '', appId: app.appId || '', site: app.site || 'de', sites: Object.keys(AMZ_SITES_).map(k => ({ k: k, name: AMZ_SITES_[k].name })),
    on: !!(app.cid && app.sec && rt), at: info.at || '', by: info.by || '', user: info.user || '', from: info.from || '', lastSync: info.lastSync || '', lastErr: info.lastErr || '', errAt: info.errAt || '',
    lastAdded: Number(info.lastAdded) || 0, total: Number(info.total) || 0, pending: Object.keys(P).length, redirect: AMZ_REDIRECT_,
    pendList: Object.keys(P).slice(0, 20).map(k => ({ o: k, d: P[k].o && P[k].o.date || '', err: P[k].err || '', last: P[k].last || '' })) };
  if (check && out.on) {
    out.test = [];
    const step = (n, f) => { try { f(); out.test.push({ s: n, ok: true }); return true; } catch (e) { out.test.push({ s: n, ok: false, err: String(e && e.message || e).slice(0, 300) }); return false; } };
    if (step('hozzáférés (Login with Amazon)', () => amzAccess_(true))) step('rendelések (Reconciliation API, utolsó 7 nap)', () => { out.found = amzOrders_(new Date(Date.now() - 7 * 864e5), new Date()).length; });
    out.ok = out.test.every(x => x.ok); if (!out.ok) out.err = out.test.filter(x => !x.ok).map(x => x.s + ': ' + x.err).join(' · ');
    out.sample = String(amzInfo_().sample || '').slice(0, 4000);
  }
  return out;
}
function amazonSet_(u, a) {
  a = a || {}; const P = PropertiesService.getScriptProperties();
  if (a.disconnect) { P.deleteProperty(AMZ_TOK_PROP); amzBigDel_(AMZ_PEND_PROP); amzInfoSet_({ at: '', by: '', cursor: '', lastErr: '' }); CacheService.getScriptCache().remove('amz_at'); amzTrigger_(false); logEvent_(u, 'Amazon Business', '', 'kapcsolat bontva'); return amazonStatus_(); }
  if (a.cid !== undefined || a.secret !== undefined || a.appId !== undefined) {
    const cid = String(a.cid || '').trim(), sec = String(a.secret || '').trim(), appId = String(a.appId || '').trim(), site = AMZ_SITES_[a.site] ? a.site : 'de';
    if (!/^amzn1\.[\w.-]{8,200}$/.test(cid)) throw new Error('Ez nem tűnik Client ID-nak (amzn1.application-oa2-client.… – a Solution Provider Portalon, az alkalmazás „LWA credentials” részénél; szóköz nélkül másold be).');
    if (!/^[\w.-]{16,300}$/.test(sec)) throw new Error('Ez nem tűnik Client secretnek (amzn1.oa2-cs.… – a Client ID mellett; szóköz nélkül másold be).');
    if (appId && !/^amzn1\.[\w.-]{8,200}$/.test(appId)) throw new Error('Ez nem tűnik alkalmazás-azonosítónak (amzn1.sp.solution.… – az alkalmazás neve alatt látszik).');
    const old = amzJson_(AMZ_APP_PROP);
    amzPut_(AMZ_APP_PROP, { cid: cid, sec: sec, appId: appId, site: site });
    if (old && old.cid && old.cid !== cid) { P.deleteProperty(AMZ_TOK_PROP); amzTrigger_(false); }   // másik alkalmazás: a régi jóváhagyás nem érvényes
    CacheService.getScriptCache().remove('amz_at'); logEvent_(u, 'Amazon Business', '', 'alkalmazás adatai mentve');
  }
  if (a.site !== undefined && a.cid === undefined) { const app = amzJson_(AMZ_APP_PROP); if (app && AMZ_SITES_[a.site]) { app.site = a.site; amzPut_(AMZ_APP_PROP, app); } }
  if (a.user !== undefined) { const m = String(a.user || '').trim().toLowerCase(); if (m && !/^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,}$/.test(m)) throw new Error('Ez nem tűnik e-mail-címnek.'); amzInfoSet_({ user: m }); }
  if (a.from !== undefined) { const f = String(a.from || '').trim(); if (f && !/^\d{4}-\d{2}-\d{2}$/.test(f)) throw new Error('A kezdő dátum formája: ÉÉÉÉ-HH-NN.'); amzInfoSet_({ from: f, cursor: '' }); }
  if (a.rt !== undefined) {   // tartalék út: a Solution Provider Portal által adott frissítő token közvetlen beillesztése
    const rt = String(a.rt || '').trim(); if (!/^Atzr\|[\w|.~+/=-]{20,2000}$/.test(rt)) throw new Error('Ez nem tűnik frissítő tokennek (Atzr|… kezdetű; szóköz nélkül másold be).');
    if (!amzApp_()) throw new Error('Előbb mentsd el a Client ID-t és a Client secretet.');
    amzLwa_({ grant_type: 'refresh_token', refresh_token: rt, client_id: amzApp_().cid, client_secret: amzApp_().sec });   // próba: elfogadja-e
    amzPut_(AMZ_TOK_PROP, { rt: rt }); amzInfoSet_({ at: now_(), by: u.name, mailed: '' }); amzTrigger_(true); logEvent_(u, 'Amazon Business', '', 'összekapcsolva (frissítő tokennel)');
  }
  return amazonStatus_();
}
/* jóváhagyó oldal: az ügyvezető (az Amazon Business-fiók adminjaként belépve) engedélyezi az appnak a hozzáférést */
function amazonAuthUrl_(u) {
  const app = amzApp_(); if (!app) throw new Error('Előbb mentsd el a Client ID-t és a Client secretet.');
  if (!app.appId) throw new Error('Az összekapcsoláshoz kell az alkalmazás azonosítója (amzn1.sp.solution.…).');
  const st = 'amz' + Utilities.getUuid().replace(/-/g, '');
  CacheService.getScriptCache().put('amz_state_' + st, String(u.id), 1800);
  return { url: 'https://' + amzSite_(app).host + '/b2b/abws/oauth?state=' + st + '&redirect_uri=' + encodeURIComponent(AMZ_REDIRECT_) + '&applicationId=' + encodeURIComponent(app.appId), state: st };
}
function amazonAuthDone_(u, a) {
  a = a || {}; const st = str_(a.state, 80), code = str_(a.code, 1000), C = CacheService.getScriptCache(), who = C.get('amz_state_' + st);
  if (!/^amz[0-9a-f]{32}$/.test(st) || !who) throw new Error('Az Amazon-jóváhagyás lejárt vagy nem innen indult – kattints újra az „Összekapcsolás” gombra.');
  if (who !== String(u.id)) throw new Error('FORBIDDEN: a jóváhagyást az fejezheti be, aki elindította.');
  if (!/^[\w.~|+/=-]{4,1000}$/.test(code)) throw new Error('Hibás jóváhagyási kód – kattints újra az „Összekapcsolás” gombra.');
  const app = amzApp_(); if (!app) throw new Error('Hiányzik a Client ID / Client secret.');
  const j = amzLwa_({ grant_type: 'authorization_code', code: code, redirect_uri: AMZ_REDIRECT_, client_id: app.cid, client_secret: app.sec });
  if (!j.refresh_token) throw new Error('Az Amazon nem adott frissítő tokent – próbáld újra az összekapcsolást.');
  C.remove('amz_state_' + st);
  amzPut_(AMZ_TOK_PROP, { rt: String(j.refresh_token) }); C.put('amz_at', String(j.access_token), 3000);
  amzInfoSet_({ at: now_(), by: u.name, lastErr: '', mailed: '' }); amzTrigger_(true);
  logEvent_(u, 'Amazon Business', '', 'összekapcsolva');
  return amazonStatus_();
}
