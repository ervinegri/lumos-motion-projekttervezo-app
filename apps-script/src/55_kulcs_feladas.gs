/* ===================== KULCS-KÖNYVELÉS: BANKI FELADÁS (Főkönyvi Adatimporter, 6-os „Bank” típus) ===================== */
/* Csak a Lumos Motion Kft. beérkező vevői befizetései (az Egri Ervin E.V. nem). A könyvelő (Szilvi) a Kulcs Főkönyvi Adatimporterével olvassa be:
   .csv = fejléc (egy sor = egy banki jóváírás), .001 = tételek (ellenszámla 311 + „Kipontozandó számla száma”), .002 = ügyfelek; a három fájl neve azonos.
   A „Kipontozandó számla száma” mezőben a kiegyenlített számla száma áll: így a Kulcs magától párosítja a jóváírást a (NAV-ból beolvasott) számlával.
   Árfolyam (Szilvi, 2026-12-07): forintszámlára érkező devizás tételnél a bank tényleges árfolyama (= forintösszeg / devizaösszeg),
   devizaszámlán az aznapi MNB-árfolyam. A kimenő számlákat Szilvi a NAV-ból könyveli, azokat nem adjuk fel.
   Szerkezet: Kulcs – Könyvelés Modul Főkönyvi Adatimporter struktúra leírás (új_03.xlsx), a „Bank” oszlop. */

const KULCS_DEF_ = { accounts: { '1171400626011093': '38431' }, customerGl: '311', payMode: 'átutalás', enc: 'cp1250' };   // OTP Ft: 38431 (Szilvi); a Binx-számlát Ervin állítja be (Konverziós 38441 / Rendelkezési 38442)
const KULCS_FX_ = ['EUR', 'USD', 'GBP', 'CHF'];
/* megszüntetett bankszámlák (a kulcsAcc_ alakjában): sem a beállításokban, sem a feladásban, sem a kimaradók között nem jelennek meg */
const KULCS_CLOSED_ = { '120102400202604600100009': 'Raiffeisen – zárolva (Ervin, 2026-12-12)' };
/** A bankszámlaszám összehasonlítható alakja: IBAN-nál az országkód és az ellenőrző szám nélkül, csak a számjegyek (HU17 3040 0001 … → 304000010000000048231646). */
function kulcsAcc_(s) { let d = String(s || '').replace(/\s+/g, '').toUpperCase(); if (/^[A-Z]{2}\d{2}/.test(d)) d = d.slice(4); d = d.replace(/\D/g, ''); return d.replace(/0{8}$/, ''); }   // a 16 jegyű (8+8) számla IBAN-ban 24 jegyű, 8 nullával a végén
function kulcsSettings_() {
  const s = finSettings_().kulcs || {}, acc = {};
  Object.keys(KULCS_DEF_.accounts).forEach(k => { acc[k] = KULCS_DEF_.accounts[k]; });
  if (s.accounts && typeof s.accounts === 'object') Object.keys(s.accounts).forEach(k => { const g = String(s.accounts[k] == null ? '' : s.accounts[k]).replace(/\D/g, '').slice(0, 10); acc[kulcsAcc_(k)] = g; });   // üres = nem adjuk fel
  return { accounts: acc, customerGl: /^\d{2,10}$/.test(String(s.customerGl || '')) ? String(s.customerGl) : KULCS_DEF_.customerGl,
    payMode: str_(s.payMode || KULCS_DEF_.payMode, 15), enc: s.enc === 'utf8' ? 'utf8' : 'cp1250' };
}
function kulcsSaveSettings_(u, a) {
  const P = PropertiesService.getScriptProperties(); let raw = {}; try { raw = JSON.parse(P.getProperty(FIN_SETTINGS_PROPERTY) || '{}') || {}; } catch (e) { raw = {}; }
  const k = Object.assign({}, raw.kulcs && typeof raw.kulcs === 'object' ? raw.kulcs : {});
  if (a && a.accounts && typeof a.accounts === 'object') { const acc = Object.assign({}, k.accounts || {});
    Object.keys(a.accounts).slice(0, 30).forEach(n => { const key = kulcsAcc_(n), g = String(a.accounts[n] == null ? '' : a.accounts[n]).trim(); if (key.length < 8) return; if (g && !/^\d{2,10}$/.test(g)) throw new Error('A főkönyvi szám csak számjegy lehet (pl. 38441).'); acc[key] = g; });
    k.accounts = acc; }
  if (a && a.customerGl !== undefined) { const g = String(a.customerGl || '').trim(); if (!/^\d{2,10}$/.test(g)) throw new Error('A vevők főkönyvi száma csak számjegy lehet (pl. 311).'); k.customerGl = g; }
  if (a && a.payMode !== undefined) { const p = String(a.payMode || '').trim(); if (!p) throw new Error('Add meg a fizetési mód nevét (ahogy a Kulcsban szerepel).'); if (p.length > 15) throw new Error('A fizetési mód neve legfeljebb 15 karakter (Kulcs).'); k.payMode = p; }
  if (a && a.enc !== undefined) k.enc = a.enc === 'utf8' ? 'utf8' : 'cp1250';
  raw.kulcs = k; P.setProperty(FIN_SETTINGS_PROPERTY, JSON.stringify(raw));
  logEvent_(u, 'Pénzügyi beállítások', 'Kulcs banki feladás', 'főkönyvi beállítások módosítva');
  return kulcsBankData_(u, a);
}

/** MNB hivatalos árfolyam az adott napra (hétvégén / ünnepnapon az előző jegyzés) – az MNB SOAP-szolgáltatásából, gyorsítótárazva. */
function mnbRate_(cur, date) {
  cur = String(cur || '').toUpperCase(); if (KULCS_FX_.indexOf(cur) < 0 || !/^\d{4}-\d{2}-\d{2}$/.test(String(date || ''))) return null;
  const ck = 'mnb_' + cur + '_' + date, C = CacheService.getScriptCache(), hit = C.get(ck); if (hit) return JSON.parse(hit);
  const d0 = Utilities.formatDate(new Date(new Date(date + 'T12:00:00Z').getTime() - 10 * 864e5), 'UTC', 'yyyy-MM-dd');
  const body = '<?xml version="1.0" encoding="utf-8"?><soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/" xmlns:web="http://www.mnb.hu/webservices/"><soap:Body><web:GetExchangeRates>'
    + '<web:startDate>' + d0 + '</web:startDate><web:endDate>' + date + '</web:endDate><web:currencyNames>' + cur + '</web:currencyNames></web:GetExchangeRates></soap:Body></soap:Envelope>';
  let txt = '';
  for (let i = 0; i < 3 && !txt; i++) { try { const r = UrlFetchApp.fetch('https://www.mnb.hu/arfolyamok.asmx', { method: 'post', contentType: 'text/xml; charset=utf-8', payload: body, muteHttpExceptions: true,
    headers: { SOAPAction: 'http://www.mnb.hu/webservices/MNBArfolyamServiceSoap/GetExchangeRates' } }); if (r.getResponseCode() === 200) txt = r.getContentText(); } catch (e) { Logger.log('MNB: ' + e); } if (!txt && i < 2) Utilities.sleep(700 * (i + 1)); }
  const q = kulcsMnbParse_(txt, cur, date); if (q) C.put(ck, JSON.stringify(q), 21600);
  return q;
}
/** Az MNB-válaszból (a XML a SOAP-válaszban escape-elve érkezik) a kért nap vagy az előtte lévő utolsó jegyzés. */
function kulcsMnbParse_(txt, cur, date) {
  const x = String(txt || '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
  const re = /<Day date="(\d{4}-\d{2}-\d{2})">([\s\S]*?)<\/Day>/g; let m, best = null;
  while ((m = re.exec(x))) { if (m[1] > date) continue; const r = new RegExp('<Rate[^>]*unit="(\\d+)"[^>]*curr="' + cur + '"[^>]*>([\\d.,]+)<\\/Rate>|<Rate[^>]*curr="' + cur + '"[^>]*unit="(\\d+)"[^>]*>([\\d.,]+)<\\/Rate>').exec(m[2]);
    if (!r) continue; const unit = Number(r[1] || r[3]) || 1, v = Number(String(r[2] || r[4]).replace(/\./g, '').replace(',', '.')) / unit; if (v > 0 && (!best || m[1] > best.date)) best = { rate: Math.round(v * 10000) / 10000, date: m[1] }; }
  return best;
}

/** A közleményben szereplő eredeti devizaösszeg (pl. „… 1.840,00 EUR”, „EUR 1840.00”, „1840 EUR”). */
function kulcsFxInNote_(note) {
  const n = String(note || ''), num = s => { s = String(s).replace(/\s/g, ''); if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(/,/g, ''); const v = Number(s); return v > 0 ? v : 0; };
  let m = /(?:^|[^\d.,])(\d{1,3}(?:[ .]\d{3})+(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?)(?![\d.,]\d)\s*(EUR|USD|GBP|CHF)\b/i.exec(n);
  if (m && num(m[1])) return { amount: num(m[1]), cur: m[2].toUpperCase() };
  m = /\b(EUR|USD|GBP|CHF)\s*(\d{1,3}(?:[ .]\d{3})+(?:,\d{1,2})?(?![\d.,]\d)|\d+(?:[.,]\d{1,2})?(?![\d.,]\d))/i.exec(n);
  if (m && num(m[2])) return { amount: num(m[2]), cur: m[1].toUpperCase() };
  return null;
}
/** Bankszámlaszám a 002 fájlba (legfeljebb 26 karakter): magyar IBAN → 8-8(-8) alak, egyébként ahogy van, ha belefér. */
function kulcsAccOut_(s) { const raw = String(s || '').replace(/\s+/g, '').toUpperCase(); if (!raw) return '';
  if (/^HU\d{26}$/.test(raw)) { const d = raw.slice(4), p = [d.slice(0, 8), d.slice(8, 16), d.slice(16)]; return (p[2] === '00000000' ? p.slice(0, 2) : p).join('-'); }
  if (/^\d{8}-?\d{8}(-?\d{8})?$/.test(raw)) return raw.replace(/-/g, '').match(/.{8}/g).join('-');
  return raw.length <= 26 ? raw : ''; }
const kulcsCur_ = c => { c = String(c || '').trim().toUpperCase(); return !c || c === 'FT' || c === 'HUF' ? 'HUF' : c; };

/** A feladás tartalma (tiszta függvény – a teszt is ezt hívja).
    txs: banki tételek, docs: számlázz.hu bizonylatok, invs: az app számlái, clients: ügyfelek, cfg: kulcsSettings_(), rateFn(cur, date) → {rate,date}|null.
    Vissza: { rows: [{tx, ok, reason, warn, lines:[{no, fx, huf}], cur, fx, huf, rate, rateSrc, gl, buyer, tax, …}] } */
function kulcsBuild_(txs, docs, invs, clients, cfg, rateFn) {
  const key = szNoKey_, byNo = {};
  (docs || []).forEach(d => { if (d.kind !== 'ki' || String(d.storno || '') === '1' || /^(SS|ES|D)/.test(String(d.type || '')) || !(Number(d.gross) > 0)) return;
    byNo[key(d.no)] = { no: d.no, cur: kulcsCur_(d.currency), gross: Number(d.gross) || 0, paid: Number(d.paid) || 0, buyer: d.partnerName || '', tax: d.partnerTax || '', paidAt: iso_(d.paidAt) || '' }; });
  const invById = {}, evNo = {};
  (invs || []).forEach(x => { invById[x.id] = x; if (x.issuer === 'ev') { evNo[key(x.no)] = 1; return; }
    if (x.kind === 'dijbekero') return; const k = key(x.no); if (!k || k.length < 4) return;
    if (!byNo[k]) byNo[k] = { no: x.no, cur: 'HUF', gross: Number(x.invGross) || 0, paid: Number(x.invPaid) || 0, buyer: x.buyer || '', tax: '', paidAt: iso_(x.paidAt) || '' };
    else if (!byNo[k].buyer) byNo[k].buyer = x.buyer || ''; });
  /* díjbekérő → a belőle készült (végleges / foglaló) számla: a Kulcsban csak a számla létezik */
  const fromDb = {}; (invs || []).forEach(x => { if (x.issuer === 'ev') return;
    if (x.kind !== 'dijbekero' && x.ref) fromDb[key(x.ref)] = x.no;
    if (x.kind === 'dijbekero' && x.ref && !fromDb[key(x.no)] && key(x.ref) !== key(x.no)) fromDb[key(x.no)] = x.ref; });
  const all = Object.keys(byNo).map(k => Object.assign({ key: k }, byNo[k]));
  const ix = {}; all.forEach(d => { ix[d.key] = [d]; }); Object.defineProperty(ix, '_all', { value: all, enumerable: false });
  Object.keys(evNo).forEach(k => { if (!ix[k]) ix[k] = [{ key: k, no: k, cur: 'HUF', gross: 0, paid: 0, buyer: '' }]; });   // csak azért, hogy felismerjük (és kihagyjuk)
  Object.keys(fromDb).forEach(k => { const t = byNo[key(fromDb[k])]; if (t && !ix[k]) ix[k] = [Object.assign({ key: key(t.no) }, t)]; });   // a közleményben a díjbekérő száma áll
  const cl = clients || [], norm = szBankNorm_;
  const clientOf = (name, tax) => { const td = String(tax || '').replace(/\D/g, '').slice(0, 8); return cl.find(c => td.length === 8 && String(c.tax || '').replace(/\D/g, '').slice(0, 8) === td) || cl.find(c => norm(c.name) && norm(c.name) === norm(name)) || null; };
  const pw = s => norm(s).split(' ').filter(w => w.length > 3);
  const rows = [], used = {};
  (txs || []).forEach(t => {
    if (t.dir !== 'BE' || t.technical) return;
    const accK = kulcsAcc_(t.account), gl = cfg.accounts[accK] || ''; if (KULCS_CLOSED_[accK]) return;
    const r = { id: t.id, szId: t.szId, date: iso_(t.valueDate) || '', account: t.account || '', accKey: accK, gl: gl, huf: 0, partner: t.partnerName || '', partnerAccount: t.partnerAccount || '', note: t.note || '', done: t.kulcsAt || '', lines: [], warn: [] };
    rows.push(r);
    const txCur = kulcsCur_(t.currency), amt = Math.round((Number(t.amount) || 0) * 100) / 100;
    r.huf = Math.round(amt); if (txCur !== 'HUF') { r.cur = txCur; r.fx = amt; }
    const skip = why => { r.ok = false; r.reason = why; };
    if (!gl) return skip('Ennek a bankszámlának nincs főkönyvi száma (Beállítások).');
    if (t.status === 'kolcson' || szLoanNote_(t.note)) return skip('Tagi kölcsön – nem vevői befizetés.');
    if (t.status === 'elvetve') return skip('A banki tételeknél elvetve (nem számlához tartozik).');
    if (/lumos\s*motion/i.test(t.partnerName || '') || /(bankok|sz[aá]ml[aá]k)\s+k[oö]z[oö]tti/i.test(t.note || '')) return skip('Saját számlák közötti átvezetés.');
    if (/refund|visszat[eé]r[ií]t/i.test(String(t.type || '') + ' ' + (t.note || '')) || /^card/i.test(String(t.type || ''))) return skip('Kártyás visszatérítés – nem vevői befizetés.');
    if (/^kamat$/i.test(String(t.note || '').trim())) return skip('Kamat – nem vevői befizetés.');
    /* melyik számlá(ka)t egyenlíti ki */
    let refs = [];
    const mi = String(t.matchInvoice || '');
    if (t.status === 'parositva' && mi && !/^(pay|exp|sz):/.test(mi) && invById[mi]) { const x = invById[mi]; const k = key(x.kind === 'dijbekero' ? (fromDb[key(x.no)] || '') : x.no); if (byNo[k]) refs = [byNo[k]]; else if (x.kind === 'dijbekero') refs = []; }
    if (!refs.length && /^sz:/.test(mi)) refs = mi.slice(3).split(',').map(n => byNo[key(n)]).filter(Boolean);
    if (!refs.length) refs = szBankRefs_(t.note, ix).filter((d, i, a) => a.findIndex(z => z.key === d.key) === i);
    const fxN = kulcsFxInNote_(t.note), w0 = pw(t.partnerName);
    if (!refs.length && w0.length && txCur === 'HUF') {   // csak a sorszámokat írták („64 66”): a partner számlái közül, amelyek összege pontosan a befizetés
      const nums = String(t.note || '').match(/(?:^|[^0-9-])(\d{1,4})(?![0-9])/g) || [], yr = String(r.date || '').slice(0, 4), pd = all.filter(d => w0.some(x => norm(d.buyer).split(' ').indexOf(x) >= 0));
      if (nums.length && pd.length) { const pick = nums.map(x => { const n = x.replace(/\D/g, ''), h = pd.filter(d => d.key.slice(-(n.length + 1)) === '-' + n); return h.find(d => d.key.indexOf('-' + yr + '-') >= 0) || (h.length === 1 ? h[0] : null); });
        if (pick.every(Boolean) && Math.abs(pick.reduce((s2, d) => s2 + Math.round(d.gross), 0) - Math.round(amt)) <= 1) refs = pick.filter((d, i) => pick.indexOf(d) === i); }
    }
    if (!refs.length) {   // nincs felismerhető számlaszám: a partner neve és az összeg (forintban ±1 Ft, devizában ±0,01)
      const w = pw(t.partnerName), hits = w.length ? all.filter(d => w.some(x => norm(d.buyer).split(' ').indexOf(x) >= 0) && (d.cur === 'HUF' ? txCur === 'HUF' && Math.abs(Math.round(d.gross) - Math.round(amt)) <= 1 : (txCur === d.cur ? Math.abs(d.gross - amt) < 0.015 : fxN ? fxN.cur === d.cur && Math.abs(d.gross - fxN.amount) < 0.015 : txCur === 'HUF' && d.paid < d.gross - 0.01))) : [];
      const near = hits.filter(d => !d.paidAt || !r.date || Math.abs((new Date(d.paidAt) - new Date(r.date)) / 864e5) <= 10), pick = near.length === 1 ? near : hits.filter(d => d.paid < d.gross - 0.01).length === 1 ? hits.filter(d => d.paid < d.gross - 0.01) : [];
      if (pick.length === 1) { refs = pick; r.warn.push('A számlát a partner neve és az összeg alapján találtam (a közleményben nincs számlaszám).'); }
    }
    if (refs.some(d => evNo[d.key])) return skip('Egri Ervin E.V. számlája – nem a Kft. könyvelése.');
    if (!refs.length) return skip('Nem találtam hozzá kiállított számlát (nem vevői befizetés, vagy hiányzik a közlemény).');
    const curs = refs.map(d => d.cur).filter((c, i, a) => a.indexOf(c) === i);
    if (curs.length > 1) return skip('A közlemény különböző pénznemű számlákra hivatkozik – kézzel kell rögzíteni.');
    const cur = curs[0], c0 = clientOf(refs[0].buyer, refs[0].tax);
    r.cur = cur; r.buyer = refs[0].buyer || t.partnerName || ''; r.tax = refs[0].tax || (c0 && c0.tax) || ''; r.client = c0 ? { address: c0.address || '', country: c0.country || '', email: c0.billEmail || c0.contactEmail || '', phone: c0.contactPhone || '', contact: c0.finName || c0.contactName || '' } : null;
    if (cur === 'HUF') {
      if (txCur !== 'HUF') return skip('Forintos számla, de devizás jóváírás – kézzel kell rögzíteni.');
      r.huf = Math.round(amt); r.fx = r.huf; r.rate = 1; r.rateSrc = '';
    } else if (txCur === 'HUF') {   // devizás számla forintszámlára: a bank tényleges árfolyama
      r.huf = Math.round(amt);
      let fx = fxN && fxN.cur === cur ? fxN.amount : 0;
      if (!fx) { const open = refs.reduce((s, d) => s + Math.max(0, (d.paidAt && d.paid >= d.gross - 0.01 ? d.gross : d.gross - d.paid)), 0); fx = Math.round(open * 100) / 100; if (fx) r.warn.push('A devizaösszeg nem szerepel a közleményben: a számla összegével (' + fx + ' ' + cur + ') számoltam – ellenőrizd, hogy a teljes összeg érkezett-e.'); }
      if (!fx) return skip('A devizaösszeg nem állapítható meg.');
      r.fx = fx; r.rate = Math.round(r.huf / fx * 10000) / 10000; r.rateSrc = 'bank';
    } else if (txCur === cur) {   // devizaszámlán: az aznapi MNB-árfolyam
      r.fx = amt; const q = rateFn ? rateFn(cur, r.date) : null;
      if (!q || !(q.rate > 0)) return skip('Az MNB-árfolyam nem kérhető le (' + cur + ', ' + r.date + ') – próbáld újra később.');
      r.rate = q.rate; r.rateSrc = 'mnb' + (q.date !== r.date ? ' (' + q.date + ')' : ''); r.huf = Math.round(amt * q.rate);
    } else return skip('A jóváírás pénzneme (' + txCur + ') eltér a számláétól (' + cur + ').');
    /* felosztás a számlák között: sorban a számla nyitott összegéig, a maradék az utolsóra */
    let left = r.fx; const cents = v => Math.round(v * 100) / 100;
    refs.forEach((d, i) => { const want = cur === 'HUF' ? Math.round(d.gross) : cents(d.gross), v = i === refs.length - 1 ? cents(left) : cents(Math.min(want, left)); left = cents(left - v); r.lines.push({ no: d.no, fx: v }); });
    const tot = refs.reduce((s, d) => s + d.gross, 0);
    if (Math.abs(tot - r.fx) > (cur === 'HUF' ? 1 : 0.01)) r.warn.push('A befizetés (' + r.fx + (cur === 'HUF' ? ' Ft' : ' ' + cur) + ') eltér a ' + (refs.length > 1 ? 'számlák összegétől' : 'számla összegétől') + ' (' + cents(tot) + ') – részfizetés, vagy a közleményben más számla is szerepel.');
    if (r.lines.some(l => !(l.fx > 0))) return skip('A befizetés nem osztható fel a számlák között – kézzel kell rögzíteni.');
    refs.forEach((d, i) => { const u0 = used[d.key] || 0, v = r.lines[i].fx; used[d.key] = u0 + v; if (u0 > 0 && used[d.key] > d.gross + (cur === 'HUF' ? 1 : 0.01)) r.warn.push(d.no + ' egy másik befizetésnél is szerepel ebben az időszakban – ellenőrizd.'); });
    r.ok = true;
  });
  rows.sort((a, b) => String(a.date).localeCompare(String(b.date)) || String(a.id).localeCompare(String(b.id)));
  return { rows: rows };
}

/** A három fájl szövege (pontosvesszővel tagolt; dátum ÉÉÉÉ.HH.NN; tizedesvessző). */
function kulcsFiles_(rows, cfg) {
  const clean = (s, n) => String(s == null ? '' : s).replace(/[;\r\n\t"]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
  const dt = s => String(s || '').replace(/-/g, '.'), num = v => { const x = Math.round(Number(v) * 10000) / 10000; return String(x).replace('.', ','); };
  const csv = [], f1 = [], f2 = [], cust = {};
  let lineId = 0, custId = 0;
  rows.filter(r => r.ok).forEach(r => {
    const ck = (String(r.tax || '').replace(/\W/g, '') || clean(r.buyer, 40).toLowerCase()) + '|' + String(r.partnerAccount || '').replace(/\s/g, '');
    if (!cust[ck]) { custId++; const c = r.client || {}, tax = String(r.tax || '').trim(), hu = !/[A-Z]/i.test(tax) && tax.replace(/\D/g, '').length === 11;
      const iso = (String(c.country || '').trim().toUpperCase().slice(0, 2)) || (hu ? 'HU' : (/^[A-Z]{2}/i.test(tax) ? tax.slice(0, 2).toUpperCase().replace('EL', 'GR') : ''));
      const am = /^\s*(\d{4})\s+([^,]+),\s*(.+)$/.exec(String(c.address || ''));
      cust[ck] = custId;
      f2.push([custId, hu ? clean(tax, 14) : '', clean(c.address, 60), clean(c.contact, 30), clean(c.phone, 20), clean(String(c.email || '').split(/[,;\s]/)[0], 30), kulcsAccOut_(r.partnerAccount), hu ? '' : clean(tax, 20),
        iso, iso === 'HU' ? 'Magyarország' : '', am && iso === 'HU' ? am[1] : '', am && iso === 'HU' ? clean(am[2], 255) : '', am && iso === 'HU' ? clean(am[3], 255) : '', '', '', '', '', '', '', hu ? 1 : (tax ? 0 : (iso && iso !== 'HU' ? 0 : 2)), ''].join(';')); }
    const fej = 'BT' + String(r.szId || r.id).replace(/[^\w-]/g, '').slice(0, 40);
    csv.push([6, clean(r.buyer, 40), r.gl, fej, '', fej, clean(cfg.payMode, 15), dt(r.date), dt(r.date), '', '', num(r.fx), r.cur, num(r.rate), '', '', 'K', '', '', r.huf, r.huf, '', '', '', '', cust[ck], '', clean(r.partner && r.partner !== r.buyer ? r.partner + ' – ' + r.note : r.note, 80), 0, 0, '', '', ''].join(';'));
    r.lines.forEach(l => { lineId++; f1.push([lineId, cfg.customerGl, num(l.fx), 0, fej, '', '', '', 0, clean(l.no, 30), '', '', '', '', 0, '', '', '', '', '', '', 0].join(';')); });
  });
  return { csv: csv.join('\r\n') + (csv.length ? '\r\n' : ''), f001: f1.join('\r\n') + (f1.length ? '\r\n' : ''), f002: f2.join('\r\n') + (f2.length ? '\r\n' : '') };
}

/** A felületnek: a megadott időszak beérkező tételei a feladás szerint, a fájlok szövegével (ügyvezető). */
function kulcsBankData_(u, a) {
  const from = iso_(a && a.from) || Utilities.formatDate(new Date(Date.now() - 31 * 864e5), SHEET_TZ, 'yyyy-MM-01'), to = iso_(a && a.to) || today_();
  if (from > to) throw new Error('A kezdő dátum a záró dátum után van.');
  const cfg = kulcsSettings_(), rd = k => { try { return readAll_(k); } catch (e) { return []; } };
  const all = rd('bankTx').filter(t => !KULCS_CLOSED_[kulcsAcc_(t.account)]), txs = all.filter(t => String(t.valueDate || '') >= from && String(t.valueDate || '') <= to);
  const seen = {}; all.forEach(t => { const k = kulcsAcc_(t.account); if (!k) return; const o = seen[k] = seen[k] || { key: k, account: t.account, n: 0, last: '' }; o.n++; if (String(t.valueDate || '') > o.last) o.last = String(t.valueDate || ''); });
  Object.keys(cfg.accounts).forEach(k => { if (!seen[k] && !KULCS_CLOSED_[k]) seen[k] = { key: k, account: k, n: 0, last: '' }; });
  const b = kulcsBuild_(txs, rd('szDocs'), rd('finInvoice'), rd('clients'), cfg, (c, d) => { try { return mnbRate_(c, d); } catch (e) { return null; } });
  const only = !(a && a.all), rows = b.rows.filter(r => !only || !r.done || !r.ok);   // a már feladott tételek alapból kimaradnak (nem kerülnek kétszer a Kulcsba)
  const files = kulcsFiles_(rows, cfg);
  return { kulcs: { from: from, to: to, all: !only, cfg: cfg, accounts: Object.keys(seen).map(k => Object.assign({ gl: cfg.accounts[k] || '' }, seen[k])),
    rows: rows.map(r => ({ id: r.id, date: r.date, partner: r.partner, buyer: r.buyer || '', huf: r.huf, cur: r.cur || '', fx: r.fx || 0, rate: r.rate || 0, rateSrc: r.rateSrc || '', gl: r.gl, accKey: r.accKey, note: String(r.note || '').slice(0, 140),
      ok: !!r.ok, reason: r.reason || '', warn: r.warn, lines: r.lines, done: r.done })),
    skippedDone: only ? b.rows.filter(r => r.done && r.ok).length : 0, files: files, name: 'lumos-bank-' + from.replace(/-/g, '') + '-' + to.replace(/-/g, '') } };
}
/** Letöltés után: a feladott tételek megjelölése (dátum + ki), hogy a következő feladásba ne kerüljenek be újra. */
function kulcsBankMark_(u, a) {
  const ids = (a && Array.isArray(a.ids) ? a.ids : []).slice(0, 2000).map(x => str_(x, 64)).filter(Boolean); if (!ids.length) throw new Error('Nincs megjelölendő tétel.');
  const stamp = today_() + ' · ' + str_(u && u.name, 40); let n = 0;
  withLock_(() => { const sh = sheetFor_('bankTx'); ids.forEach(id => { const r = findRow_(sh, id); if (!r) return; const x = readRow_('bankTx', sh, r); if (x.kulcsAt) return; x.kulcsAt = stamp; putRow_('bankTx', sh, x, r); n++; }); dbFlush_(); });
  logEvent_(u, 'Számlázás', 'Kulcs banki feladás', n + ' banki tétel feladva (' + str_(a && a.name, 60) + ')');
  return { marked: n };
}
