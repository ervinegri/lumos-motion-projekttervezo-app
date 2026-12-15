/* ===================== NAV ONLINE SZÁMLA: bejövő számlák =====================
   A szakemberek a Lumos Motion adószámára állítják ki a számlát, ez a NAV-hoz is beérkezik. Naponta (és kérésre) lekérdezzük
   a cég bejövő számláit, és a kiküldött díjösszesítőkhöz párosítjuk: szállító adószáma = a munkatárs adószáma.
   Beállítás (Script Properties, a NAV Online Számla felületén létrehozott technikai felhasználó adatai):
     NAV_LOGIN, NAV_PASSWORD, NAV_SIGN_KEY   (a jelszót és a kulcsot soha ne küldd el senkinek). */
const NAV_URL_ = 'https://api.onlineszamla.nav.gov.hu/invoiceService/v3';
const NAV_SOFTWARE_ID_ = 'HU32701573LPM-0001';
function navConfig_() {
  const P = PropertiesService.getScriptProperties(), login = P.getProperty('NAV_LOGIN') || '', pass = P.getProperty('NAV_PASSWORD') || '', sign = P.getProperty('NAV_SIGN_KEY') || '';
  return { ok: !!(login && pass && sign), login: login, pass: pass, sign: sign, tax: String(PAY_COMPANY_.tax).slice(0, 8) };
}
/* SHA3-512 (Keccak, FIPS 202) – a NAV kérés-aláírásához; az Apps Script ezt nem ismeri beépítve */
function sha3_512Hex_(str) {
  /* 64 bites sávok 32 bites hi/lo párokban (BigInt nélkül – az Apps Script nem engedi a BigInt literálokat) */
  const RC = [1,0, 32898,0, 32906,2147483648, 2147516416,2147483648, 32907,0, 2147483649,0, 2147516545,2147483648, 32777,2147483648, 138,0, 136,0, 2147516425,0, 2147483658,0, 2147516555,0, 139,2147483648, 32905,2147483648, 32771,2147483648, 32770,2147483648, 128,2147483648, 32778,0, 2147483658,2147483648, 2147516545,2147483648, 32896,2147483648, 2147483649,0, 2147516424,2147483648];
  const R = [0, 1, 62, 28, 27, 36, 44, 6, 55, 20, 3, 10, 43, 25, 39, 41, 45, 15, 21, 8, 18, 2, 61, 56, 14];
  const bytes = []; const u = unescape(encodeURIComponent(String(str))); for (let i = 0; i < u.length; i++) bytes.push(u.charCodeAt(i));
  const rate = 72; bytes.push(0x06); while (bytes.length % rate) bytes.push(0); bytes[bytes.length - 1] |= 0x80;
  const lo = new Array(25).fill(0), hi = new Array(25).fill(0), Bl = new Array(25), Bh = new Array(25), Cl = new Array(5), Ch = new Array(5);
  const rot = (l, h, n) => { if (n === 0) return [l, h]; if (n >= 32) { const t = l; l = h; h = t; n -= 32; } if (n === 0) return [l, h];
    return [((l << n) | (h >>> (32 - n))) >>> 0, ((h << n) | (l >>> (32 - n))) >>> 0]; };
  const f = () => { for (let r = 0; r < 24; r++) {
    for (let x = 0; x < 5; x++) { Cl[x] = lo[x] ^ lo[x + 5] ^ lo[x + 10] ^ lo[x + 15] ^ lo[x + 20]; Ch[x] = hi[x] ^ hi[x + 5] ^ hi[x + 10] ^ hi[x + 15] ^ hi[x + 20]; }
    for (let x = 0; x < 5; x++) { const t = rot(Cl[(x + 1) % 5], Ch[(x + 1) % 5], 1), Dl = Cl[(x + 4) % 5] ^ t[0], Dh = Ch[(x + 4) % 5] ^ t[1];
      for (let y = 0; y < 25; y += 5) { lo[x + y] ^= Dl; hi[x + y] ^= Dh; } }
    for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) { const t = rot(lo[x + 5 * y], hi[x + 5 * y], R[x + 5 * y]), k = y + 5 * ((2 * x + 3 * y) % 5); Bl[k] = t[0]; Bh[k] = t[1]; }
    for (let y = 0; y < 25; y += 5) for (let x = 0; x < 5; x++) { lo[x + y] = Bl[x + y] ^ (~Bl[(x + 1) % 5 + y] & Bl[(x + 2) % 5 + y]); hi[x + y] = Bh[x + y] ^ (~Bh[(x + 1) % 5 + y] & Bh[(x + 2) % 5 + y]); }
    lo[0] ^= RC[2 * r]; hi[0] ^= RC[2 * r + 1]; } };
  for (let o = 0; o < bytes.length; o += rate) { for (let i = 0; i < rate / 8; i++) { const q = o + i * 8;
    lo[i] ^= (bytes[q] | (bytes[q + 1] << 8) | (bytes[q + 2] << 16) | (bytes[q + 3] << 24));
    hi[i] ^= (bytes[q + 4] | (bytes[q + 5] << 8) | (bytes[q + 6] << 16) | (bytes[q + 7] << 24)); } f(); }
  let hex = ''; for (let i = 0; i < 8; i++) for (const w of [lo[i], hi[i]]) for (let b = 0; b < 4; b++) hex += ((w >>> (8 * b)) & 255).toString(16).padStart(2, '0');
  return hex.toUpperCase();
}
function navHex_(bytes) { return bytes.map(b => ((b + 256) % 256).toString(16).padStart(2, '0')).join('').toUpperCase(); }
function navXmlEsc_(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
function navRequest_(cfg, body, page, dir) {
  const txt = navCall_(cfg, 'QueryInvoiceDigest', '<page>' + page + '</page><invoiceDirection>' + dir + '</invoiceDirection>' + body);
  const tag = (src, n) => { const m = new RegExp('<(?:\\w+:)?' + n + '\\b[^>]*>([\\s\\S]*?)</(?:\\w+:)?' + n + '>').exec(src); return m ? m[1].trim() : ''; };
  const items = []; const re = /<(?:\w+:)?invoiceDigest>([\s\S]*?)<\/(?:\w+:)?invoiceDigest>/g; let m;
  while ((m = re.exec(txt))) { const d = m[1];
    items.push({ number: tag(d, 'invoiceNumber'), operation: tag(d, 'invoiceOperation'), issueDate: tag(d, 'invoiceIssueDate'), deliveryDate: tag(d, 'invoiceDeliveryDate'), supplierTax: tag(d, 'supplierTaxNumber'), supplierName: tag(d, 'supplierName'), original: tag(d, 'originalInvoiceNumber'),
      net: Math.round(Number(tag(d, 'invoiceNetAmountHUF') || tag(d, 'invoiceNetAmount')) || 0), vat: Math.round(Number(tag(d, 'invoiceVatAmountHUF') || tag(d, 'invoiceVatAmount')) || 0) }); }
  return { items: items, pages: Number(tag(txt, 'availablePage')) || 1 };
}
/** Általános NAV Online Számla v3 hívás (op: pl. QueryInvoiceDigest, QueryInvoiceData); a válasz XML szövege */
function navCall_(cfg, op, inner) {
  const now = new Date(), ts = now.toISOString().replace(/\.\d+Z$/, '.000Z'), sigTs = ts.replace(/[-:T]/g, '').slice(0, 14);
  const rid = ('LPM' + now.getTime().toString(36) + Math.random().toString(36).slice(2, 10)).toUpperCase().slice(0, 30);
  const pw = navHex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_512, cfg.pass, Utilities.Charset.UTF_8));
  const sig = sha3_512Hex_(rid + sigTs + cfg.sign);
  const xml = '<?xml version="1.0" encoding="UTF-8"?><' + op + 'Request xmlns="http://schemas.nav.gov.hu/OSA/3.0/api" xmlns:common="http://schemas.nav.gov.hu/NTCA/1.0/common">'
    + '<common:header><common:requestId>' + rid + '</common:requestId><common:timestamp>' + ts + '</common:timestamp><common:requestVersion>3.0</common:requestVersion><common:headerVersion>1.0</common:headerVersion></common:header>'
    + '<common:user><common:login>' + navXmlEsc_(cfg.login) + '</common:login><common:passwordHash cryptoType="SHA-512">' + pw + '</common:passwordHash><common:taxNumber>' + cfg.tax + '</common:taxNumber><common:requestSignature cryptoType="SHA3-512">' + sig + '</common:requestSignature></common:user>'
    + '<software><softwareId>' + NAV_SOFTWARE_ID_ + '</softwareId><softwareName>Lumos Motion Projekttervezo</softwareName><softwareOperation>LOCAL_SOFTWARE</softwareOperation><softwareMainVersion>1.0</softwareMainVersion><softwareDevName>Lumos Motion Kft.</softwareDevName><softwareDevContact>' + navXmlEsc_(MAIL_REPLY_TO) + '</softwareDevContact><softwareDevCountryCode>HU</softwareDevCountryCode><softwareDevTaxNumber>' + cfg.tax + '</softwareDevTaxNumber></software>'
    + inner + '</' + op + 'Request>';
  const res = UrlFetchApp.fetch(NAV_URL_ + '/' + op.charAt(0).toLowerCase() + op.slice(1), { method: 'post', contentType: 'application/xml', payload: xml, muteHttpExceptions: true, headers: { Accept: 'application/xml' } });
  const txt = res.getContentText();
  const tag = (src, n) => { const m = new RegExp('<(?:\\w+:)?' + n + '\\b[^>]*>([\\s\\S]*?)</(?:\\w+:)?' + n + '>').exec(src); return m ? m[1].trim() : ''; };
  if (res.getResponseCode() !== 200 || tag(txt, 'funcCode') === 'ERROR') throw new Error('NAV: ' + (tag(txt, 'message') || tag(txt, 'errorCode') || ('HTTP ' + res.getResponseCode())));
  return txt;
}
/** Bejövő számla(ák) tartalma a NAV-ból (a megtekintéshez): eladó, vevő, dátumok, tételek, összesítő */
function navInvoices_(u, a) {
  const cfg = navConfig_(); if (!cfg.ok) throw new Error('A NAV-kapcsolat nincs beállítva.');
  const tax = String(a && a.tax || '').replace(/\D/g, '').slice(0, 8), nos = String(a && a.nos || '').split(/\s*,\s*/).filter(Boolean).slice(0, 6);
  if (tax.length !== 8 || !nos.length) throw new Error('Hiányzik a számlaszám vagy az adószám.');
  const tag = (src, n) => { const m = new RegExp('<(?:\\w+:)?' + n + '\\b[^>]*>([\\s\\S]*?)</(?:\\w+:)?' + n + '>').exec(src); return m ? m[1].trim() : ''; };
  const all = (src, n) => { const out = [], re = new RegExp('<(?:\\w+:)?' + n + '\\b[^>]*>([\\s\\S]*?)</(?:\\w+:)?' + n + '>', 'g'); let m; while ((m = re.exec(src))) out.push(m[1]); return out; };
  const un = s => String(s || '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
  const addr = s => { if (!s) return ''; const p = ['postalCode', 'city'].map(k => tag(s, k)).filter(Boolean).join(' '), rest = tag(s, 'additionalAddressDetail') || [tag(s, 'streetName'), tag(s, 'publicPlaceCategory'), tag(s, 'number'), tag(s, 'building'), tag(s, 'floor'), tag(s, 'door')].filter(Boolean).join(' '); return un([p, rest].filter(Boolean).join(', ')); };
  const taxStr = s => [tag(s, 'taxpayerId'), tag(s, 'vatCode'), tag(s, 'countyCode')].filter(Boolean).join('-');
  return nos.map(no => {
    const txt = navCall_(cfg, 'QueryInvoiceData', '<invoiceNumberQuery><invoiceNumber>' + navXmlEsc_(no) + '</invoiceNumber><invoiceDirection>INBOUND</invoiceDirection><supplierTaxNumber>' + tax + '</supplierTaxNumber></invoiceNumberQuery>');
    const b64 = tag(txt, 'invoiceData'); if (!b64) return { number: no, error: 'A NAV nem adta vissza a számla adatait.' };
    let bytes = Utilities.base64Decode(b64);
    if (tag(txt, 'compressedContentIndicator') === 'true') bytes = Utilities.ungzip(Utilities.newBlob(bytes, 'application/x-gzip')).getBytes();
    const x = Utilities.newBlob(bytes).getDataAsString('UTF-8');
    const sup = tag(x, 'supplierInfo'), cus = tag(x, 'customerInfo'), det = tag(x, 'invoiceDetail'), sum = tag(x, 'invoiceSummary');
    const lines = all(x, 'line').map(l => ({ name: un(tag(l, 'lineDescription')), qty: Number(tag(l, 'quantity')) || 0, unit: un(tag(l, 'unitOfMeasureOwn') || tag(l, 'unitOfMeasure')), price: Number(tag(l, 'unitPrice')) || 0,
      net: Number(tag(l, 'lineNetAmount')) || 0, vat: tag(l, 'vatPercentage') ? Math.round(Number(tag(l, 'vatPercentage')) * 100) + '%' : (tag(tag(l, 'vatExemption'), 'case') || (tag(l, 'vatOutOfScope') ? 'ÁKK' : '')), gross: Number(tag(l, 'lineGrossAmountNormal') || tag(l, 'lineGrossAmountSimplified')) || 0 }));
    return { number: tag(x, 'invoiceNumber') || no, issueDate: tag(x, 'invoiceIssueDate'), deliveryDate: tag(det, 'invoiceDeliveryDate'), dueDate: tag(det, 'paymentDate'), payMethod: tag(det, 'paymentMethod'),
      supplier: { name: un(tag(sup, 'supplierName')), tax: taxStr(tag(sup, 'supplierTaxNumber')), address: addr(tag(sup, 'supplierAddress')), bank: tag(sup, 'supplierBankAccountNumber') },
      customer: { name: un(tag(cus, 'customerName')), address: addr(tag(cus, 'customerAddress')) },
      lines: lines, net: Number(tag(sum, 'invoiceNetAmount')) || lines.reduce((s, l) => s + l.net, 0), vat: Number(tag(sum, 'invoiceVatAmount')) || 0, gross: Number(tag(sum, 'invoiceGrossAmount')) || lines.reduce((s, l) => s + (l.gross || l.net), 0) };
  });
}
/** A cég bejövő számlái kiállítási dátum szerint (a NAV egy lekérdezésben legfeljebb 35 napot enged, ezért szakaszokban). */
function navInbound_(cfg, from, to) {
  const out = [], day = 86400000, d0 = new Date(from + 'T00:00:00Z').getTime(), d1 = new Date(to + 'T00:00:00Z').getTime(), iso = t => new Date(t).toISOString().slice(0, 10);
  for (let a = d0; a <= d1; a += 35 * day) {
    const b = Math.min(d1, a + 34 * day), body = '<invoiceQueryParams><mandatoryQueryParams><invoiceIssueDate><dateFrom>' + iso(a) + '</dateFrom><dateTo>' + iso(b) + '</dateTo></invoiceIssueDate></mandatoryQueryParams></invoiceQueryParams>';
    let page = 1, pages = 1;
    do { const r = navRequest_(cfg, body, page, 'INBOUND'); r.items.forEach(x => out.push(x)); pages = r.pages; page++; } while (page <= pages && page <= 20);
  }
  return out;
}
/** Párosítás: a kiküldött díjösszesítőkhöz (hónap + munkatárs) a szállító adószáma alapján; az összeg egyezése a megbízhatóságot jelzi. */
function navSync_(u, a) {
  const cfg = navConfig_();
  if (!cfg.ok) throw new Error('A NAV-kapcsolat nincs beállítva: add meg a NAV_LOGIN, NAV_PASSWORD és NAV_SIGN_KEY szkripttulajdonságot (Projektbeállítások → Szkripttulajdonságok).');
  const today = today_(), sent = readAll_('paySent'), crew = byId_(readAll_('crew')), status = readAll_('payStatus');
  const want = str_(a && a.month, 7), one = str_(a && a.crewId, 64), months = {};   // one: egy munkatárs külön lekérdezése (újrapárosítás)
  sent.forEach(x => { const m = String(x.month); if (!/^\d{4}-\d{2}$/.test(m) || (one && x.crewId !== one)) return; if (want ? m === want : m >= addMonths_(today.slice(0, 7), -3)) (months[m] = months[m] || []).push(x); });
  if (one && want && !months[want]) throw new Error('Ehhez a munkatárshoz ebben a hónapban még nem ment ki díjösszesítő – előbb küldd ki, utána párosítható a számla.');
  const used = {}; status.forEach(s => { if (one && s.id === want + '|' + one) return; if (s.invoiceNo) String(s.invoiceNo).split(/\s*,\s*/).forEach(no => { used[no + '|' + String(s.invoiceTax || '')] = 1; }); });
  const found = [], missingTax = [], cleared = [];
  Object.keys(months).sort().forEach(m => {
    const from = m + '-01', endTry = addMonths_(m, 3) + '-01', to = endTry < today ? endTry : today;
    const all = navInbound_(cfg, from, to), inv0 = all.filter(x => x.operation !== 'STORNO' && x.operation !== 'MODIFY');
    /* sztornózott számla (Ervin, 2026-12-07): az eredeti nem számít kiállított számlának – a párosítás törlődik, és a helyettesítő számla párosul */
    const storn = {}; all.filter(x => x.operation === 'STORNO' || x.net < 0).forEach(x => { const t8 = String(x.supplierTax).slice(0, 8);
      if (x.original) { storn[x.original + '|' + t8] = x.number; return; }
      /* ha a NAV nem adja meg az eredeti számot: ugyanattól a szállítótól a korábbi, pontosan ellentett összegű (és még nem sztornózott) számla */
      const o = inv0.filter(i => String(i.supplierTax).slice(0, 8) === t8 && i.net === -x.net && i.issueDate <= x.issueDate && !storn[i.number + '|' + t8]).sort((a2, b2) => b2.issueDate.localeCompare(a2.issueDate))[0];
      if (o) storn[o.number + '|' + t8] = x.number; });
    Logger.log('NAV ' + m + ': ' + all.length + ' számla, ebből sztornó: ' + Object.keys(storn).length);
    const inv = inv0.filter(i => !storn[i.number + '|' + String(i.supplierTax).slice(0, 8)]);
    months[m].forEach(x => {
      const c = crew[x.crewId]; if (!c || isEmployee_(c)) return;   // alkalmazott: nem számláz
      let st = status.find(s => s.id === m + '|' + x.crewId) || {};
      { const t8 = (String(st.invoiceTax || '') || String(c.tax || '').replace(/\D/g, '')).slice(0, 8), hit = String(st.invoiceNo || '').split(/\s*,\s*/).filter(no => no && storn[no + '|' + t8]);
        if (hit.length) { if (st.paidAt) { logEvent_(u, 'NAV: sztornózott számla', c ? c.name : x.crewId, m + ': ' + hit.join(', ') + ' sztornózva, de már ki van fizetve – nézd meg'); return; }
          payStatusClear_(m, c); logEvent_(u, 'NAV: sztornózott számla', c ? c.name : x.crewId, m + ': ' + hit.join(', ') + ' sztornózva (' + hit.map(no => storn[no + '|' + t8]).join(', ') + ') – a párosítás törölve, a helyettesítő számlát várjuk');
          hit.forEach(no => { delete used[no + '|' + t8]; }); cleared.push({ name: c.name, month: m, number: hit.join(', ') }); st = {}; } }
      if (st.invoiceNo && !one) return;   // már párosítva (egyéni lekérdezésnél újrapárosít)
      const tax8 = String(c.tax || '').replace(/\D/g, '').slice(0, 8); if (tax8.length !== 8) { missingTax.push(c.name); return; }
      // nem nézünk visszamenőleg: csak a hónap utolsó napján vagy a díjösszesítő kiküldése után kiállított számlák számítanak (a hónap eleji számla az előző hónapé)
      const lastDay = new Date(Date.UTC(Number(m.slice(0, 4)), Number(m.slice(5, 7)), 0)).toISOString().slice(0, 10);
      const sentD = String(x.sentAt || '').slice(0, 10), thr = sentD && sentD < lastDay ? sentD : lastDay;
      const cand = inv.filter(i => String(i.supplierTax).slice(0, 8) === tax8 && !used[i.number + '|' + tax8] && i.issueDate >= thr)
        .sort((p, q) => p.issueDate.localeCompare(q.issueDate));
      if (!cand.length) { if (one && st.invoiceNo) payStatusClear_(m, c); return; }   // egyéni újrapárosítás: a rossz párosítás törlődik
      const exp = Math.round(Number(x.amount) || 0), exact = cand.find(i => i.net === exp), pick = exact ? [exact] : cand;   // több számla (pl. projektenként): együtt
      const net = pick.reduce((s, i) => s + i.net, 0), nos = pick.map(i => i.number).join(', ').slice(0, 300), ok = net === exp;
      pick.forEach(i => { used[i.number + '|' + tax8] = 1; });
      payStatusApply_(u, m, c, { invoicedAt: pick[pick.length - 1].issueDate, invoicedBy: 'NAV', invoiceNo: nos, invoiceNet: net, invoiceTax: tax8, invoiceMatch: ok ? 'ok' : 'diff' });
      found.push({ name: c.name, month: m, number: nos, net: net, expected: exp, match: ok });
    });
  });
  PropertiesService.getScriptProperties().setProperty('NAV_LAST_SYNC', now_());
  if (found.length) logEvent_(u, 'NAV-számlák párosítva', found.map(f => f.name).join(', '), found.map(f => f.month + ': ' + f.number).join(' · '));
  try { szBankCrewAuto_(); } catch (e) { Logger.log('szBankCrewAuto_: ' + e); }   // a most érkezett számlákhoz a már megtörtént utalások
  return { found: found, cleared: cleared, missingTax: missingTax.filter((v, i, arr) => arr.indexOf(v) === i), payStatus: readAll_('payStatus'), at: now_() };
}
function addMonths_(ym, n) { const y = Number(ym.slice(0, 4)), m = Number(ym.slice(5, 7)) - 1 + n; return new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 7); }
function payStatusClear_(month, c) {   // téves NAV-párosítás törlése
  withLock_(() => { const sh = sheetFor_('payStatus'), row = findRow_(sh, month + '|' + c.id); if (!row) return; const cur = readRow_('payStatus', sh, row);
    Object.assign(cur, { invoicedAt: '', invoicedBy: '', invoiceNo: '', invoiceNet: '', invoiceTax: '', invoiceMatch: '' }); putRow_('payStatus', sh, cur, row); });
}
function payStatusApply_(u, month, c, patch) {
  withLock_(() => {
    const sh = sheetFor_('payStatus'), id = month + '|' + c.id, row = findRow_(sh, id);
    const cur = row ? readRow_('payStatus', sh, row) : { id: id, month: month, crewId: c.id, crewName: c.name, invoicedAt: '', invoicedBy: '', paidAt: '', paidBy: '' };
    if (cur.invoicedAt && !patch.invoiceNo) return;
    Object.assign(cur, cur.invoicedAt ? { invoicedAt: patch.invoicedAt || cur.invoicedAt, invoiceNo: patch.invoiceNo, invoiceNet: patch.invoiceNet, invoiceTax: patch.invoiceTax, invoiceMatch: patch.invoiceMatch } : patch);   // kézi pipánál is a számla kiállítási dátuma kerül be
    putRow_('payStatus', sh, cur, row);
  });
}
/* Napi automatikus futás (időzítő): reggel 7 és 8 között */
function navDailySync() { if (!navConfig_().ok) return; try { navSync_({ name: 'NAV (automatikus)', role: 'admin', email: '' }, {}); } catch (e) { Logger.log('NAV szinkron hiba: ' + e); } if (DB_) dbFlush_(); }
function installNavTrigger_() {
  if (ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'navDailySync')) return;
  ScriptApp.newTrigger('navDailySync').timeBased().atHour(7).everyDays(1).inTimezone(SHEET_TZ).create();
}

/* Fizetési korrekció: havi extra levonás vagy hozzáadás szakemberenként (pl. valaki a saját keretéből kipótolja egy kolléga díját). 0 = törlés. */
function savePayAdjust_(u, a) {   // havonta szakemberenként több korrekciós sor is lehet (id: crewId|hónap[|xxxx])
  const crewId = str_(a && a.crewId, 64), month = str_(a && a.month, 7), reqId = str_(a && a.id, 100);
  if (!/^\d{4}-\d{2}$/.test(month)) throw new Error('Hibás hónap.');
  const c = readAll_('crew').find(x => x.id === crewId); if (!c) throw new Error('A munkatárs nem található.');
  const amount = Math.round(Number(String(a.amount == null ? '' : a.amount).replace(/[^\d-]/g, '')) || 0), note = str_(a.note, 300).trim();
  const old = reqId ? readAll_('payAdjust').find(x => x.id === reqId && x.crewId === crewId && String(x.month) === month) : null;
  if (reqId && !old) throw new Error('A korrekció nem található – frissítsd az oldalt.');
  const del = !!(a && a.del), sent = readAll_('paySent').some(x => x.id === month + '|' + crewId);   // del: a korrekció törlése a Törlés gombbal
  if (del) {
    if (!old) throw new Error('A korrekció nem található – frissítsd az oldalt.');
    if (sent && u.role !== 'admin') throw new Error('A díjösszesítő már kiment – a korrekció törlését jelezd az ügyvezetőnek.');
    return withLock_(() => {
      const sh = sheetFor_('payAdjust'), row = findRow_(sh, old.id); if (row) sh.deleteRow(row);
      dbFlush_();
      try { dataBump_(); } catch (e) {}
      logEvent_(u, 'Fizetési korrekció', c.name, month + ': törölve (' + ((Number(old.amount) || 0) > 0 ? '+' : '') + (Number(old.amount) || 0) + ' Ft · ' + String(old.note || '').slice(0, 120) + ')' + (sent ? ' – a díjösszesítő kiküldése után' : ''));
      return readAll_('payAdjust');
    });
  }
  if (sent) {
    if (!old) throw new Error('A díjösszesítő már kiment – új korrekció erre a hónapra nem vehető fel.');
    if (Math.round(Number(old.amount) || 0) !== amount) throw new Error('A díjösszesítő már kiment – az összeg nem módosítható, csak a megjegyzés.');
  }
  if (Math.abs(amount) > FEE_MAX) throw new Error('Túl nagy összeg.');
  if (amount && note.length < 3) throw new Error('Írd be röviden, miért jár a korrekció.');
  if (!old && !amount) return readAll_('payAdjust');
  return withLock_(() => {
    const sh = sheetFor_('payAdjust'), id = old ? old.id : crewId + '|' + month + '|' + Utilities.getUuid().slice(0, 8), row = old ? findRow_(sh, id) : 0;
    if (!amount) { if (row) sh.deleteRow(row); }
    else putRow_('payAdjust', sh, { id: id, month: month, crewId: crewId, crewName: c.name, amount: amount, note: note, updatedAt: now_(), updatedBy: u.name }, row || null);
    dbFlush_();
    try { dataBump_(); } catch (e) {}   // a többi megnyitott ablak / eszköz is frissüljön
    logEvent_(u, 'Fizetési korrekció', c.name, month + ': ' + (amount ? (amount > 0 ? '+' : '') + amount + ' Ft · ' + note : 'törölve'));
    return readAll_('payAdjust');
  });
}
function saveOfficeRent_(u, a) {
  const crewId = str_(a && a.crewId, 64), month = str_(a && a.month, 7);
  if (!/^\d{4}-\d{2}$/.test(month)) throw new Error('Hibás hónap.');
  const c = readAll_('crew').find(x => x.id === crewId); if (!c) throw new Error('A munkatárs nem található.');
  const clear = a.amount === '' || a.amount == null, amount = clear ? 0 : int_(a.amount, 0, FEE_MAX, 0);
  return withLock_(() => {
    const sh = sheetFor_('officeRent'), id = crewId + '|' + month, row = findRow_(sh, id);
    if (clear) { if (row) sh.deleteRow(row); }
    else putRow_('officeRent', sh, { id: id, crewId: crewId, crewName: c.name, month: month, amount: amount, updatedAt: now_(), updatedBy: u.name }, row);
    dbFlush_();
    logEvent_(u, 'Irodabérlet', c.name, month + ': ' + (clear ? 'törölve' : amount + ' Ft'));
    return readAll_('officeRent');
  });
}
function saveClient_(u, a) {
  if (!a || typeof a !== 'object') throw new Error('Hiányos adatok.');
  const id = str_(a.id, 64);
  if (!ID_RE.test(id)) throw new Error('Hibás azonosító.');
  const ctry = String(a.country || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 2), frn = !!ctry && ctry !== 'HU';   /* külföldi cég (Ervin, 2026-11-28): közösségi / külföldi adószám betűkkel */
  const c = { id: id, name: str_(a.name, 160).replace(/\s+/g, ' '), tax: frn ? str_(a.tax, 20).toUpperCase().replace(/[^A-Z0-9]/g, '') : str_(a.tax, 20).replace(/[^\d-]/g, ''), country: frn ? ctry : '', address: str_(a.address, 300),
    contactName: str_(a.contactName, 120), contactPhone: str_(a.contactPhone, 40), contactEmail: str_(a.contactEmail, 160).toLowerCase(), note: str_(a.note, 1000), rep: str_(a.rep, 120), repPhone: str_(a.repPhone, 40), repEmail: str_(a.repEmail, 160).toLowerCase(), contactTitle: str_(a.contactTitle, 120), repTitle: str_(a.repTitle, 120), billEmail: str_(a.billEmail, 500).toLowerCase(), finName: str_(a.finName, 120), finPhone: str_(a.finPhone, 40), finTitle: str_(a.finTitle, 120), tigMail: a.tigMail && typeof a.tigMail === 'object' ? JSON.stringify({ to: str_(a.tigMail.to, 300), cc: str_(a.tigMail.cc, 300), subject: str_(a.tigMail.subject, 200), text: str_(a.tigMail.text, 5000) }) : str_(typeof a.tigMail === 'string' ? a.tigMail : '', 6000) };
  if (c.name.length < 2) throw new Error('Add meg az ügyfél nevét.');
  if (c.contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.contactEmail)) throw new Error('Az e-mail-cím érvénytelen.');
  if (c.billEmail && c.billEmail.split(/[,;\s]+/).filter(Boolean).some(x => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x))) throw new Error('A pénzügyi e-mail-cím érvénytelen.');
  const oldName = str_(a.oldName, 160).trim();
  let hsSync = null;
  const res = withLock_(() => {
    const sh = sheetFor_('clients');
    let row = findRow_(sh, id), old = null;
    if (!row) {   // ugyanilyen nevű ügyfél már van → azt frissítjük (nem duplikálunk)
      const ex = readAll_('clients').find(x => String(x.name || '').trim().toLowerCase() === c.name.toLowerCase());
      if (ex) { c.id = ex.id; row = findRow_(sh, ex.id); }
    }
    if (row) { old = readRow_('clients', sh, row); c.createdAt = old.createdAt; if (a.tigMail === undefined) c.tigMail = old.tigMail || ''; c.vidMail = a.vidMail === undefined ? old.vidMail || '' : str_(a.vidMail, 6000); c.remindMail = old.remindMail || ''; c.dirMail = old.dirMail || ''; c.dlMail = old.dlMail || ''; c.portal = old.portal || '';   /* a videó- és az emlékeztető-sablon külön mentődik: az ügyféladatok mentése nem törölheti */ if (a.billEmail === undefined) c.billEmail = old.billEmail || ''; if (a.finName === undefined) c.finName = old.finName || ''; if (a.finPhone === undefined) c.finPhone = old.finPhone || ''; if (a.finTitle === undefined) c.finTitle = old.finTitle || ''; if (a.country === undefined) { c.country = old.country || ''; if (c.country) c.tax = String(a.tax == null ? old.tax || '' : a.tax).toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 20); } } else c.createdAt = now_();
    c.updatedAt = now_();
    putRow_('clients', sh, c, row);
    let renamed = 0;
    const from = (oldName || (old && old.name) || '').toLowerCase();
    if (from && from !== c.name.toLowerCase()) {   // átnevezés: a projektek ügyfélmezője is
      const ps = sheetFor_('projects'), col = TABLES.projects.cols.findIndex(x => x[0] === 'client') + 1, n = ps.getLastRow() - 1;
      if (n > 0) { const rg = ps.getRange(2, col, n, 1), vals = rg.getValues();
        vals.forEach(v => { if (String(v[0] || '').trim().toLowerCase() === from) { v[0] = c.name; renamed++; } });
        if (renamed) rg.setValues(vals); }
    }
    dbFlush_();
    logEvent_(u, old ? 'Ügyfél módosítva' : 'Ügyfél felvéve', c.name, renamed ? renamed + ' projekt átnevezve' : '');
    if (!old || ['name', 'contactEmail', 'contactName', 'contactPhone', 'contactTitle', 'address'].some(k => String(old[k] || '') !== String(c[k] || ''))) hsSync = c;   // új vagy módosult ügyfél → HubSpot
    return Object.assign({}, c, { renamed: renamed });
  });
  if (hsSync) hsClientSync_(hsSync);
  return res;
}
function deleteClient_(u, a) {
  const id = str_(a && a.id, 64);
  return withLock_(() => {
    const sh = sheetFor_('clients'), row = findRow_(sh, id);
    if (!row) return { deleted: false, id: id };
    const old = readRow_('clients', sh, row);
    sh.deleteRow(row); dataBump_(); dbFlush_();
    logEvent_(u, 'Ügyfél törölve', old.name, '');
    return { deleted: true, id: id };
  });
}

function deleteItem_(u, a) {
  const id = str_(a && a.id, 64);
  return withLock_(() => {
    const sh = sheetFor_('inventory'), row = findRow_(sh, id);
    if (!row) return { deleted: false, id: id };
    const old = readRow_('inventory', sh, row);
    sh.deleteRow(row); dataBump_();
    rewriteAssign_('eqAssign', r => r.itemId !== id, []);
    dbFlush_();
    logEvent_(u, 'Eszköz törölve', old.name, '');
    return { deleted: true, id: id };
  });
}

/* ===================== ESZKÖZLISTA KIKÜLDÉSE ===================== */
/** A levél feladója admin@ (ha be van állítva aliasként), a megjelenő név a küldő kolléga, a válasz hozzá megy. */
function mailOptsFor_(u, html) {
  const opts = { htmlBody: html, name: (u && u.name ? u.name + ' · ' : '') + 'Lumos Motion', replyTo: (u && u.email) || MAIL_REPLY_TO, __actor: (u && u.email) || '' };
  try {   // a küldő a művelet végzője (pl. a termelési vezető), ha a címe „Küldés másként” álnévként be van állítva a telepítő Gmail-fiókjában
    const al = GmailApp.getAliases().map(x => String(x).toLowerCase()), me = String(u && u.email || '').toLowerCase();
    if (me && al.indexOf(me) >= 0) opts.from = me; else { if (me && dwdOn_() && dwdDomainOk_(me)) opts.__dwd = me; if (al.indexOf(String(MAIL_FROM).toLowerCase()) >= 0) opts.from = MAIL_FROM; }   // álnév híján: domainszintű megbízással a kolléga saját postafiókjából
  } catch (e) {}
  return opts;
}
function fmtHuDate_(iso) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(iso || ''))) return '';
  const d = Utilities.parseDate(iso, SHEET_TZ, 'yyyy-MM-dd');
  const days = ['vasárnap', 'hétfő', 'kedd', 'szerda', 'csütörtök', 'péntek', 'szombat'];
  const months = ['január', 'február', 'március', 'április', 'május', 'június', 'július', 'augusztus', 'szeptember', 'október', 'november', 'december'];
  return d.getFullYear() + '. ' + months[d.getMonth()] + ' ' + d.getDate() + '., ' + days[d.getDay()];
}
function sendEquipmentList_(u, a) {
  const id = str_(a && a.projectId, 64);
  if (!ID_RE.test(id)) throw new Error('Hibás projektazonosító.');
  const wanted = (Array.isArray(a.recipients) ? a.recipients : []).map(x => str_(x, 64)).slice(0, 40);
  const message = str_(a.message, 2000), includePlan = a.includePlan !== false;
  const sh = sheetFor_('projects'), row = findRow_(sh, id);
  if (!row) throw new Error('A projekt nem található.');
  const p = fullProject_(readRow_('projects', sh, row));
  const crewMap = byId_(readAll_('crew')), invMap = byId_(readAll_('inventory'));
  const onProject = {};
  if (p.lead) onProject[p.lead] = ['Projektvezető'];
  p.crew.forEach(c => { (onProject[c.crewId] = onProject[c.crewId] || []).push(c.role); });
  const recipients = wanted.filter(cid => onProject[cid] && crewMap[cid] && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(crewMap[cid].email || '')));
  if (!recipients.length) throw new Error('Nincs olyan kiválasztott stábtag, akinek van e-mail-címe.');
  const resend = !!p.listSentAt;
  const dateTxt = fmtHuDate_(p.date) + (p.endDate && p.endDate !== p.date ? ' – ' + fmtHuDate_(p.endDate) : '');
  const subject = (resend ? 'Frissített eszközlista' : 'Eszközlista') + ' – ' + p.name + (p.date ? ' (' + p.date.replace(/-/g, '.') + '.)' : '');
  const e = escapeHtml_;
  const rentals = parseRentals_(p.rentals);
  // eszközök kategóriánként – a projektvezető a teljes listát kapja, a többiek csak a sajátjukat
  const buildEq = only => {
  const byCat = {};
  p.equipment.forEach(x => { const it = invMap[x.itemId]; if (!it) return; if (only && x.crewId !== only) return; (byCat[it.category] = byCat[it.category] || []).push({ it: it, qty: x.qty, who: x.crewId && crewMap[x.crewId] ? crewMap[x.crewId].name : '' }); });
  let eqHtml = '', eqTxt = '';
  INV_CATS.concat(Object.keys(byCat).filter(c => INV_CATS.indexOf(c) < 0)).forEach(cat => {
    const items = byCat[cat]; if (!items) return;
    eqHtml += '<tr><td colspan="2" style="padding:12px 0 4px;font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#5f7381">' + e(cat) + '</td></tr>';
    eqTxt += '\n' + cat.toUpperCase() + '\n';
    items.forEach(x => {
      eqHtml += '<tr><td style="padding:5px 0;border-top:1px solid #e3e9ee;width:28px;font-size:16px">☐</td><td style="padding:5px 0;border-top:1px solid #e3e9ee"><b>' + x.qty + '×</b> ' + e(x.it.name) + (x.it.serial ? ' <span style="color:#5f7381">(' + e(x.it.serial) + ')</span>' : '') + (x.who ? ' <span style="color:#1f5a3d;font-weight:600">– ' + e(x.who) + '</span>' : '') + '</td></tr>';
      eqTxt += '☐ ' + x.qty + '× ' + x.it.name + (x.it.serial ? ' (' + x.it.serial + ')' : '') + (x.who ? ' – ' + x.who : '') + '\n';
    });
  });
  [['Saját eszközök', rentals.filter(r => r.own && (!only || r.crewId === only))], ['Bérelt eszközök', rentals.filter(r => !r.own && (!only || r.crewId === only))]].forEach(([title, list]) => { if (!list.length) return;
    eqHtml += '<tr><td colspan="2" style="padding:12px 0 4px;font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#5f7381">' + title + '</td></tr>';
    eqTxt += '\n' + title.toUpperCase() + '\n';
    list.forEach(r => { const who = r.crewId && crewMap[r.crewId] ? crewMap[r.crewId].name : '';
      eqHtml += '<tr><td style="padding:5px 0;border-top:1px solid #e3e9ee;width:28px;font-size:16px">☐</td><td style="padding:5px 0;border-top:1px solid #e3e9ee">' + e(r.name) + (r.company ? ' <span style="color:#5f7381">(' + e(r.company) + ')</span>' : '') + (who ? ' – ' + e(who) : '') + '</td></tr>';
      eqTxt += '☐ ' + r.name + (r.company ? ' (' + r.company + ')' : '') + (who ? ' – ' + who : '') + '\n'; });
  });
  if (!eqHtml) { eqHtml = '<tr><td style="color:#5f7381">' + (only ? 'Ehhez a projekthez nálad nincs eszköz.' : 'Ehhez a projekthez még nincs eszköz rendelve.') + '</td></tr>'; eqTxt = '\n(' + (only ? 'nálad nincs eszköz' : 'nincs eszköz rendelve') + ')\n'; }
  return { html: eqHtml, txt: eqTxt }; };
  const crewRows = Object.keys(onProject).filter(cid => crewMap[cid]).map(cid => ({ c: crewMap[cid], roles: onProject[cid] }));
  const crewHtml = crewRows.map(r => '<tr><td style="padding:4px 12px 4px 0"><b>' + e(r.c.name) + '</b></td><td style="padding:4px 12px 4px 0;color:#5f7381">' + e(r.roles.join(', ')) + '</td><td style="padding:4px 0">' + e(r.c.phone || '') + '</td></tr>').join('');
  const crewTxt = crewRows.map(r => '• ' + r.c.name + ' – ' + r.roles.join(', ') + (r.c.phone ? ' – ' + r.c.phone : '')).join('\n');
  // kapcsolattartó: a projektvezető az ügyfél valódi kapcsolattartóját kapja, a többi szakember a projektvezető elérhetőségét
  const leadC = p.lead && crewMap[p.lead] ? crewMap[p.lead] : null;
  const contactFor = cid => cid === p.lead ? [p.contactName, p.contactPhone, p.contactEmail].filter(Boolean).join(', ')
    : (leadC ? [leadC.name + ' (projektvezető)', leadC.phone, leadC.email].filter(Boolean).join(', ') : '');
  const infoOf = cid => [['Időpont', dateTxt], ['Kezdés', p.startTime], ['Helyszín', p.venue], ['Kapcsolattartó', contactFor(cid)]].filter(x => x[1]);
  const infoHtmlOf = cid => infoOf(cid).map(x => '<tr><td style="padding:3px 14px 3px 0;color:#5f7381;white-space:nowrap">' + x[0] + '</td><td style="padding:3px 0"><b>' + e(x[1]) + '</b></td></tr>').join('');
  const planHtml = includePlan && String(p.techPlan || '').trim() ? '<h3 style="font-size:15px;margin:24px 0 6px">Forgatási és technikai terv</h3><div style="white-space:pre-wrap">' + e(p.techPlan) + '</div>' : '';   // csak ha van terv; a jegyzetek nem kerülnek a levélbe
  const planTxt = includePlan && String(p.techPlan || '').trim() ? '\nFORGATÁSI ÉS TECHNIKAI TERV\n' + p.techPlan + '\n' : '';
  const sentTo = [];
  const mine = cid => p.equipment.filter(x => x.crewId === cid && invMap[x.itemId]).map(x => x.qty + '× ' + invMap[x.itemId].name)
    .concat(rentals.filter(r => r.crewId === cid).map(r => r.name + (r.own ? ' (saját)' : ' (bérelt' + (r.company ? ', ' + r.company : '') + ')')));
  const sig = signatureFor_(u), pNotes = parseNotes_(p.crewNotes), previews = [];
  recipients.forEach(cid => {
    const c = crewMap[cid];
    const first = nick_(c.name, c.email);
    const isLead = cid === p.lead, EQ = buildEq(isLead ? null : cid);
    const html = '<div style="font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#173042;font-size:14px;line-height:1.5;max-width:640px">'
      + '<p>Szia ' + e(first) + '!</p>'
      + (message ? '<p>' + mailTextHtml_(message) + '</p>' : '<p>' + (resend ? 'Frissült' : 'Itt az') + ' eszközlista a következő forgatáshoz:</p>')
      /* a projekt neve és dátuma a tárgyban van */
      + '<table style="border-collapse:collapse;font-size:14px">' + infoHtmlOf(cid) + '</table>'
      + '<p style="margin:10px 0 0">A te szereped: <b>' + e(onProject[cid].join(', ')) + '</b></p>'
      + (pNotes[cid] ? '<p style="margin:10px 0 0;padding:10px 12px;background:#fff6e0;border-radius:10px"><b>Neked szóló megjegyzés:</b><br>' + e(pNotes[cid]).replace(/\n/g, '<br>') + '</p>' : '')
      + '<h3 style="font-size:15px;margin:24px 0 2px">' + (isLead ? 'Eszközlista (teljes)' : 'A te eszközeid') + '</h3><table style="border-collapse:collapse;width:100%;font-size:14px">' + EQ.html + '</table>'
      + '<h3 style="font-size:15px;margin:24px 0 6px">Stáb</h3><table style="border-collapse:collapse;font-size:14px">' + crewHtml + '</table>'
      + planHtml
      + (sig ? '<div style="margin-top:26px">' + sig.html + '</div></div>' : '<p style="margin-top:26px">Üdvözlettel,<br>' + e(u.name) + '<br>Lumos Motion</p></div>');
    const text = 'Szia ' + first + '!\n\n' + (mailTextPlain_(message) || ((resend ? 'Frissült' : 'Itt az') + ' eszközlista a következő forgatáshoz:')) + '\n'
      + infoOf(cid).map(x => x[0] + ': ' + x[1]).join('\n') + '\nA te szereped: ' + onProject[cid].join(', ') + (pNotes[cid] ? '\nNeked szóló megjegyzés: ' + pNotes[cid] : '') + '\n\n' + (isLead ? 'ESZKÖZLISTA (TELJES)' : 'A TE ESZKÖZEID') + EQ.txt + '\nSTÁB\n' + crewTxt + '\n' + planTxt
      + '\n' + (sig ? sig.text : 'Üdvözlettel,\n' + u.name + '\nLumos Motion');
    if (a.preview) { previews.push({ id: cid, name: c.name, email: c.email, subject: subject, html: html }); return; }   // előnézet: nem küldjük el
    const opts = mailOptsFor_(u, html);
    if (gmailSend_(c.email, subject, text, opts, 'eqlist')) sentTo.push(c.name);
  });
  if (a.preview) return { previews: previews };
  const when = now_(), info2 = sentTo.length + ' fő: ' + sentTo.join(', ');
  withLock_(() => {
    const r2 = findRow_(sh, id);
    if (!r2) return;
    const cols = TABLES.projects.cols.map(c => c[0]);
    sh.getRange(r2, cols.indexOf('listSentAt') + 1, 1, 2).setNumberFormat('@').setValues([[when, cell_(info2)]]);   // a módosítás idejét szándékosan nem írjuk át
  });
  logEvent_(u, resend ? 'Eszközlista újraküldve' : 'Eszközlista kiküldve', p.name, info2);
  return { sent: sentTo.length, names: sentTo, listSentAt: when, listSentTo: info2, from: mailOptsFor_(u, '').from || '' };
}

/* ===================== NAPLÓ ===================== */
const LOG_TAB = 'Napló';
const LOG_HEADERS = ['Mikor', 'Ki', 'Szerepkör', 'Művelet', 'Tárgy', 'Részletek'];
function logSheet_() {
  if (SHEET_MEMO_.__log) return SHEET_MEMO_.__log;
  const ss = ss_();
  let sh = ss.getSheetByName(LOG_TAB);
  if (!sh) {
    sh = ss.insertSheet(LOG_TAB);
    try { sh.protect().setDescription('A naplót csak a program írja').setWarningOnly(true); } catch (e) {}
  }
  ensureHeader_(sh, LOG_HEADERS, LOG_TAB);
  return (SHEET_MEMO_.__log = sh);
}
function logEvent_(u, action, subject, details) {
  if (dbOn_()) { try { dbLog_([now_(), u ? u.name : '', u ? (u.id === 'client' ? 'Ügyfél' : (ROLE_NAMES_[u.role] || u.role) + (u.realRole ? ' (ügyvezetői előnézet)' : '')) : '', action, cell_(subject || ''), cell_(String(details || '').slice(0, 3000))]); } catch (e) { Logger.log('Napló hiba: ' + e); } return; }
  try {
    const sh = logSheet_();
    const rg = sh.getRange(sh.getLastRow() + 1, 1, 1, LOG_HEADERS.length);
    rg.setNumberFormat('@');
    rg.setValues([[now_(), u ? u.name : '', u ? (u.id === 'client' ? 'Ügyfél' : (ROLE_NAMES_[u.role] || u.role) + (u.realRole ? ' (ügyvezetői előnézet)' : '')) : '', action, cell_(subject || ''), cell_(String(details || '').slice(0, 2000))]]);
  } catch (e) { Logger.log('Napló hiba: ' + e); }
}
/** Projekt részletei és története: létrehozás, utolsó módosítás, a naplóbejegyzések (átnevezés előtti néven is). */
function projectHistory_(u, a) {
  const id = str_(a && a.id, 64), p = readAll_('projects').find(x => x.id === id); if (!p) throw new Error('A projekt nem található.');
  const names = {}; names[String(p.name || '').trim()] = 1;
  const fetch = () => {
    const ns = Object.keys(names).filter(Boolean);
    if (dbOn_()) { const r = neonSql_([{ query: "SELECT at, who, role, action, subject, details FROM lpm_log WHERE btrim(ltrim(subject, '''')) IN (SELECT jsonb_array_elements_text($1::jsonb)) ORDER BY id DESC LIMIT 400", params: [JSON.stringify(ns)] }])[0];
      return (r.rows || []).map(x => ({ at: x[0], who: x[1], role: x[2], action: x[3], subject: String(x[4]).replace(/^'/, ''), details: String(x[5]).replace(/^'/, '') })); }
    const sh = logSheet_(), n = sh.getLastRow(); if (n < 2) return [];
    return sh.getRange(2, 1, n - 1, LOG_HEADERS.length).getDisplayValues().reverse().map(r => ({ at: r[0], who: r[1], role: r[2], action: r[3], subject: String(r[4]).replace(/^'/, ''), details: String(r[5]).replace(/^'/, '') })).filter(x => names[x.subject.trim()]);
  };
  let L = fetch();
  let more = false; L.forEach(x => { const m = /(?:Projekt neve|Név): (.+?) → /.exec(x.details); if (m && !names[m[1].trim()]) { names[m[1].trim()] = 1; more = true; } });   // korábbi név
  if (more) L = fetch();
  if (u.role !== 'admin') {   // a termelési vezető nem látja az árakat és a számlázást
    const hideAct = /számláz|bevétel|keretszerződés|díjbekér|jutalék|árajánlat|ajánlat küld|kifizet/i, hideSeg = /^(Ajánlati ár|Extra szolgáltatások|Projekt értéke|Termelői keret módja|Termelői keret \(% vagy Ft\)|Fizetési állapot|Értékesítői jutalék|Jutalék|Hatékonyság|Árrés|Kedvezmény)/;   // a % alapú keretből az ár visszaszámolható lenne
    L = L.filter(x => !hideAct.test(x.action)).map(x => {
      const sep = / → /.test(x.details) ? '; ' : ', ', parts = String(x.details || '').split(sep), keep = parts.filter(s => !hideSeg.test(s.trim()));
      return keep.length === parts.length ? x : Object.assign({}, x, { details: keep.join(sep), _cut: !keep.length });
    }).filter(x => !x._cut);
  }
  const created = L.slice().reverse().find(x => /létrehozva|felvéve/i.test(x.action));
  return { id: p.id, name: p.name, createdAt: p.createdAt || (created ? created.at : ''), createdBy: created ? created.who : '', updatedAt: p.updatedAt || '', updatedBy: p.updatedBy || '', status: p.status, log: L.slice(0, 300) };
}
function getLog_() { const rows = getLogRaw_(), nm = {}; try { loadUsers_().forEach(x => { nm[String(x.name || '').trim()] = 1; }); } catch (e) { }
  return rows.map(x => (x.role === ROLE_NAMES_.editor && x.who && !nm[String(x.who).trim()]) ? Object.assign(x, { role: 'Ügyfél' }) : x); }   // a jóváhagyó oldalról döntő ügyfél korábban „termelési vezetőként” került a naplóba
function getLogRaw_() {
  if (dbOn_()) return dbGetLog_().map(x => Object.assign(x, { subject: String(x.subject).replace(/^'/, ''), details: String(x.details).replace(/^'/, '') }));
  const sh = logSheet_(), n = sh.getLastRow();
  if (n < 2) return [];
  const from = Math.max(2, n - 599);
  return sh.getRange(from, 1, n - from + 1, LOG_HEADERS.length).getDisplayValues().reverse()
    .map(r => ({ at: r[0], who: r[1], role: r[2], action: r[3], subject: String(r[4]).replace(/^'/, ''), details: String(r[5]).replace(/^'/, '') }));
}

/* ===================== FELHASZNÁLÓK ÉS BELÉPÉS (a Sales App mintájára) ===================== */
const USERS_PROPERTY = 'LUMOS_PM_USERS_V1';
const SESSION_PREFIX = 'LUMOS_PM_SESS_';
const ROLES = ['admin', 'editor', 'crew', 'sales'];   // + Értékesítő: csak az Értékesítés fület látja, a saját lehetőségeivel   // Ügyvezető, Termelési vezető, Szakember (csak a saját beosztásait látja, nem szerkeszt)
const ROLE_NAMES_ = { admin: 'Ügyvezető', editor: 'Termelési vezető', crew: 'Szakember', sales: 'Értékesítő' };
const SESSION_DAYS_BY_ROLE = { admin: 7, editor: 30, crew: 30, sales: 30 };

function ownerOnly_() {
  let active = '', effective = '';
  try { active = Session.getActiveUser().getEmail() || ''; } catch (e) {}
  try { effective = Session.getEffectiveUser().getEmail() || ''; } catch (e) {}
  if (!active || !effective || active.toLowerCase() !== effective.toLowerCase())
    throw new Error('Ezt a függvényt csak a szkript tulajdonosa futtathatja az Apps Script szerkesztőből.');
}
function sha256hex_(text) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, text, Utilities.Charset.UTF_8)
    .map(b => ('0' + (b & 0xff).toString(16)).slice(-2)).join('');
}
function loadUsers_() {
  try { const a = JSON.parse(PropertiesService.getScriptProperties().getProperty(USERS_PROPERTY) || '[]'); return Array.isArray(a) ? a : []; }
  catch (e) { return []; }
}
function saveUsers_(users) {
  users.forEach(u => { delete u.salt; delete u.hash; });   // a régi PIN-kódok nyoma is törlődik
  const json = JSON.stringify(users);
  if (json.length > 8500) throw new Error('Elérted a felhasználók maximális számát (kb. 30).');
  PropertiesService.getScriptProperties().setProperty(USERS_PROPERTY, json);
}
function publicUser_(u) {
  const o = { id: u.id, name: u.name, role: u.role, crewId: String(u.crewId || ''), email: String(u.email || '') };   // a saját címe (levél-előnézet feladója, csengő)
  if (u.realRole) { o.realRole = u.realRole; o.viewAs = u.viewAs; }
  return o;
}
/** Belépni csak Google-fiókkal lehet. Megnézi, hogy az e-mail-cím Google-os-e: gmail.com, vagy olyan domain, amelynek levelezését a Google kezeli (Workspace, MX-rekord alapján).
 *  'nomail' → a domain nem létezik / nem fogad levelet (elírás); 'nouser' → a saját Workspace-domainen nincs ilyen fiók;
 *  'gmail' | 'workspace' → biztosan Google-fiók; 'other' → csak akkor tud belépni, ha ehhez a címhez külön Google-fiókot hozott létre; 'bad' → hibás cím; '' → nem sikerült ellenőrizni.
 *  Csak a domain megy ki (a Google nyilvános DNS-ének), a cím nem; az eredmény domainenként 6 órára tárolva. */
function emailGoogleKind_(email) {
  const em = String(email || '').trim().toLowerCase(), m = /^[^\s@]+@([a-z0-9.-]+\.[a-z]{2,})$/.exec(em);
  if (!m) return 'bad';
  const dom = m[1];
  if (dom === 'gmail.com' || dom === 'googlemail.com') return 'gmail';
  if (dom === ownDomain_()) { const ex = wsUserExists_(em); if (ex === false) return 'nouser'; if (ex === true) return 'workspace'; }   // saját domain: a konkrét fiókot is megnézzük
  const ck = 'gk1_' + dom, cache = CacheService.getScriptCache(), hit = cache.get(ck); if (hit) return hit === '-' ? '' : hit;
  let kind = '';
  try {
    const r = UrlFetchApp.fetch('https://dns.google/resolve?type=MX&name=' + encodeURIComponent(dom), { muteHttpExceptions: true, followRedirects: true });
    if (r.getResponseCode() === 200) { const j = JSON.parse(r.getContentText() || '{}'), mx = (j.Answer || []).map(a => String(a.data || '').toLowerCase());
      kind = j.Status === 3 || (j.Status === 0 && !mx.length) ? 'nomail' : !mx.length ? '' : mx.some(x => /(google\.com|googlemail\.com|smtp\.google\.com)\.?$/.test(x)) ? 'workspace' : 'other'; }   // MX nélkül nem tudjuk eldönteni
  } catch (e) { Logger.log('MX-ellenőrzés (' + dom + '): ' + e); }
  try { cache.put(ck, kind || '-', kind ? 21600 : 600); } catch (e) {}
  return kind;
}
/** Saját Workspace-domain (pl. lumosmotion.com): létezik-e ilyen felhasználó? A naptár szabad/foglalt lekérdezése a domainen belül minden valódi fióknál válaszol,
 *  nem létező címnél (vagy csoportnál / álnévnél, amivel belépni sem lehet) „notFound” hibát ad. true / false / null (nem eldönthető). Új jogosultság nem kell (a Naptár szolgáltatás már engedélyezett). */
function wsUserExists_(em) {
  const ck = 'wsu1_' + em, cache = CacheService.getScriptCache(), hit = cache.get(ck); if (hit) return hit === '1' ? true : hit === '0' ? false : null;
  let res = null;
  try { const t0 = new Date(), r = Calendar.Freebusy.query({ timeMin: t0.toISOString(), timeMax: new Date(t0.getTime() + 3600000).toISOString(), items: [{ id: em }] }), c = r && r.calendars && (r.calendars[em] || r.calendars[em.toLowerCase()]);
    if (c) res = (c.errors || []).some(e => e && e.reason === 'notFound') ? false : !(c.errors || []).length ? true : null; } catch (e) { Logger.log('Fiók-ellenőrzés (' + em + '): ' + e); }
  try { cache.put(ck, res === true ? '1' : res === false ? '0' : '-', res === null ? 300 : res ? 21600 : 600); } catch (e) {}
  return res;
}
function ownDomain_() { try { return String(Session.getEffectiveUser().getEmail() || '').toLowerCase().split('@')[1] || ''; } catch (e) { return ''; } }
function adminListUser_(u) { return Object.assign({ id: u.id, name: u.name, role: u.role, crewId: String(u.crewId || ''), email: String(u.email || ''), gk: emailGoogleKind_(u.email), disabled: !!u.disabled, createdAt: u.createdAt || '' }, u.role === 'sales' ? salesCompOf_(u) : {}); }
/** Értékesítő díjazása: fix havi fizetés (nettó) + jutalék szerződésenként: a határ alatti értéknél commLow %, felette commHigh %. */
function salesComp_(a) {
  const pct = v => { const n = Number(String(v == null ? '' : v).replace(',', '.')); return isFinite(n) && n >= 0 && n <= 100 ? Math.round(n * 100) / 100 : NaN; };
  const lo = pct(a.commLow), hi = pct(a.commHigh), sal = Math.round(Number(String(a.salary == null ? '' : a.salary).replace(/\D/g, '')) || 0), lim = Math.round(Number(String(a.commLimit == null ? '' : a.commLimit).replace(/\D/g, '')) || 1000000);
  if (String(a.commLow == null ? '' : a.commLow).trim() === '' || isNaN(lo)) throw new Error('Értékesítőnél add meg a jutalék %-át (a határ alatt).');
  if (String(a.commHigh == null ? '' : a.commHigh).trim() === '' || isNaN(hi)) throw new Error('Értékesítőnél add meg a jutalék %-át (a határ felett).');
  if (String(a.salary == null ? '' : a.salary).trim() === '') throw new Error('Értékesítőnél add meg a fix havi fizetést (ha nincs, írj 0-t).');
  return { salary: Math.min(sal, FEE_MAX), commLow: lo, commHigh: hi, commLimit: Math.max(1, Math.min(lim, VALUE_MAX)) };
}
function salesCompOf_(u) { return { salary: Number(u.salary) || 0, commLow: Number(u.commLow) || 0, commHigh: u.commHigh == null ? Number(u.commLow) || 0 : Number(u.commHigh) || 0, commLimit: Number(u.commLimit) || 1000000, salHist: salHistOf_(u) }; }
/* A fix fizetés hónaptól érvényes változásai (Ervin, 2026-12-08): [{ from: 'ÉÉÉÉ-HH' (üres = kezdettől), salary }], időrendben.
   Egy hónapra a legutolsó, addig már érvényes bejegyzés számít, így a fizetés megszüntetése / változása a múlt hónapokat nem írja át. */
function salHistOf_(u) {
  const h = (Array.isArray(u && u.salHist) ? u.salHist : []).filter(x => x && (x.from === '' || /^\d{4}-\d{2}$/.test(String(x.from)))).map(x => ({ from: String(x.from), salary: Math.max(0, Math.round(Number(x.salary) || 0)) }));
  return h.length ? h.sort((a, b) => a.from.localeCompare(b.from)) : [{ from: '', salary: Number(u && u.salary) || 0 }];
}
/** A fix fizetés új összege a megadott hónaptól: az onnantól kezdődő korábbi bejegyzések helyére lép, a korábbi hónapok változatlanok. */
function salHistSet_(u, from, salary) {
  const h = salHistOf_(u).filter(x => x.from < from); h.push({ from: from, salary: salary });
  const out = h.filter((x, i) => !i || x.salary !== h[i - 1].salary);   // az egymás után ismétlődő összeg felesleges
  u.salHist = out; u.salary = out[out.length - 1].salary;
}
/** Az értékesítők díjazása a Kifizetésekhez: ügyvezetőnek mindenkié, értékesítőnek a sajátja (más szerepkör nem kapja meg). */
function salesPeople_(u) {
  const list = loadUsers_().filter(x => x.role === 'sales' && x.crewId && !x.disabled && (u.role === 'admin' || x.id === u.id));
  if (u.role === 'admin') {   // fiók nélküli értékesítő (munkatárs): csak a projektenként kézzel megadott jutalék % számít
    const cm = byId_(readAll_('crew')), seen = {};
    readAll_('deals').forEach(d => { const o = String(d.ownerId || ''); if (d.stage !== 'nyert' || o.indexOf('crew:') !== 0 || seen[o]) return; seen[o] = 1;
      const cid = o.slice(5), c = cm[cid]; if (c && !list.some(x => x.crewId === cid)) list.push({ id: o, name: sval_(c.name), role: 'crew', crewId: cid, salary: 0, commLow: 0, commHigh: 0, commLimit: VALUE_MAX }); });
  }
  if (!list.length) return [];
  const ctx = salesCommCtx_();
  return list.map(x => Object.assign({ userId: x.id, crewId: String(x.crewId), name: x.name, since: String(x.createdAt || '').slice(0, 7) }, salesCompOf_(x), { comm: salesCommOf_(x, ctx) }));
}
/* Értékesítői jutalék (keretszerződés 3. pont): havonta, a ténylegesen kifizetett nettó ügyfélbevétel után, sávosan
   (a havi alap határig terjedő része commLow %, a felette lévő része commHigh %). A jutalékalapba nem számít bele
   a továbbszámlázott költség (a projekt „továbbszámlázott” extrái, arányosan), és a ki nem fizetett számla sem. */
function salesCommCtx_() {
  return { deals: readAll_('deals').filter(d => d.stage === 'nyert' && d.projectId), inv: readAll_('finInvoice'), proj: byId_(readAll_('projects')) };
}
function salesCommOf_(user, ctx) {
  const c = salesCompOf_(user), pids = {};
  ctx.deals.filter(d => d.ownerId === user.id).forEach(d => { pids[d.projectId] = d; });
  const months = {}, n = v => Number(v) || 0;
  const share = (x, pid) => {   // közös számlánál a projekt része a szerződött értékek arányában
    const ids = [String(x.projectId || '')].concat(String(x.projectIds || '').split(',')).filter(String);
    if (ids.length < 2) return 1;
    const w = id => { const p = ctx.proj[id]; return p ? Math.max(0, n(p.quotePrice)) : 0; }, tot = ids.reduce((a, id) => a + w(id), 0);
    return tot > 0 ? w(pid) / tot : 1 / ids.length;
  };
  const passRatio = pid => {   // a továbbszámlázott költség aránya a projekt teljes (nettó) értékében
    const p = ctx.proj[pid]; if (!p) return 0;
    const ex = parseExtras_(p.extras), tov = ex.filter(e => e.kind === 'tov' || e.kind === 'sajat').reduce((a, e) => a + n(e.amount), 0);
    const total = n(p.quotePrice) + ex.reduce((a, e) => a + (e.kind === 'org' || e.kind === 'tov' || e.kind === 'sajat' ? 0 : e.kind === 'le' ? -1 : 1) * n(e.amount), 0);
    const org = ex.filter(e => e.kind === 'org').reduce((a, e) => a + n(e.amount), 0);   // a szervezői jutalék sem része a jutalékalapnak
    return total > 0 ? Math.min(1, (tov + org) / total) : 0;
  };
  const projBase = pid => { const p = ctx.proj[pid]; if (!p) return 0; const ex = parseExtras_(p.extras); const total = n(p.quotePrice) + ex.reduce((a, e) => a + (e.kind === 'org' || e.kind === 'tov' || e.kind === 'sajat' ? 0 : e.kind === 'le' ? -1 : 1) * n(e.amount), 0); return Math.max(0, total * (1 - passRatio(pid))); };
  Object.keys(pids).forEach(pid => {
    const p = ctx.proj[pid]; if (!p || p.status === 'lemondva') return;   // lemondott ügylet után nem jár jutalék
    const L = ctx.inv.filter(x => x.projectId === pid || String(x.projectIds || '').split(',').indexOf(pid) >= 0);
    const hasAdvInv = L.some(x => x.kind === 'eloleg');
    L.forEach(x => {
      if (x.kind === 'dijbekero' && hasAdvInv) return;   // a fizetett díjbekérőből előlegszámla lesz – egyszer számít
      const manual = x.kind === 'eloleg' && !!x.manual, gross = n(x.invGross), net = n(x.invNet);
      const paid = manual ? gross : Math.min(gross, n(x.invPaid));
      if (!(net > 0) || !(paid > 0) || !(gross > 0)) return;
      const when = String(x.paidAt || (manual ? x.date : '') || '').slice(0, 7); if (!/^\d{4}-\d{2}$/.test(when)) return;
      const paidNet = Math.round(net * paid / gross * share(x, pid)), base = Math.round(paidNet * (1 - passRatio(pid)));
      const m = months[when] || (months[when] = { base: 0, amount: 0, items: [], manBase: 0, manAmt: 0 });
      const mp = String(pids[pid].commManual == null ? '' : pids[pid].commManual).trim();   // a projektnél kézzel megadott jutalék % (nem sávos)
      if (/^ft:/.test(mp)) { const pb = projBase(pid); m.manBase += base; m.manAmt += pb > 0 ? Number(mp.slice(3)) * Math.min(1, base / pb) : 0; }   // kézi összeg: a befolyt rész arányában
      else if (mp !== '' && !isNaN(Number(mp))) { m.manBase += base; m.manAmt += base * Number(mp) / 100; }
      m.base += base; m.items.push({ projectId: pid, name: String(p.name || ''), invNo: String(x.no || ''), paidAt: String(x.paidAt || x.date || '').slice(0, 10), paidNet: paidNet, base: base });
    });
  });
  Object.keys(months).forEach(k => { const m = months[k], lim = c.commLimit;
    const ab = m.base - (m.manBase || 0);   // a sávos rész csak a kézi % nélküli projektekből
    m.amount = Math.round(Math.min(ab, lim) * c.commLow / 100 + Math.max(0, ab - lim) * c.commHigh / 100 + (m.manAmt || 0)); delete m.manBase; delete m.manAmt;
    m.items.sort((a, b) => a.paidAt < b.paidAt ? -1 : 1); });
  return months;
}
function newUserRecord_(name, role, crewId, email) {
  return { id: Utilities.getUuid(), name: name, role: role, crewId: crewId || '', email: String(email || ''), disabled: false, createdAt: new Date().toISOString() };
}
function escapeHtml_(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
/* E-mail tárgy: a GmailApp a tárgyban az emojikat hibásan kódolja (����) – ezeket kivesszük */
function subj_(t) { return String(t || '').replace(/[\uD800-\uDFFF]/g, '').replace(/[\u2600-\u27BF\uFE0F\u200D]/g, '').replace(/\s{2,}/g, ' ').trim(); }
function appUrl_() { return FRONTEND_URL; }
/* Rövid, olvasható projektlink: …/#p=ecommerce-expo-promo-shortok-d3f68107 (a név + az azonosító első 8 karaktere) */
function projSlug_(p) { return String((p && p.id) || '').slice(0, 8); }   // rövid projektlink: #p=d3f68107
function projLink_(p) { return FRONTEND_URL.replace(/\/$/, '') + '/#p=' + projSlug_(p); }
/* Személyes e-mail-aláírások (a küldő e-mail-címe szerint): az ügyvezető és a termelési vezetők a Beállítások → Hozzáférések
   alatt szerkesztik (beosztás, telefon, fotó). A képek a projekttervezo.lumosmotion.hu/sig/ alól töltődnek. */
const SIG_PROPERTY = 'LUMOS_PM_SIGS';
const SIG_DEFAULTS_ = {
  'david.zajacz@lumosmotion.com': { name: 'Zajácz Dávid', title: 'Produkciós koordinátor', phone: '+36 20 599 5583', photo: 'https://projekttervezo.lumosmotion.hu/sig/david.jpg' },
  'ervin.egri@lumosmotion.com': { name: 'Egri Ervin', title: 'Ügyvezető igazgató', phone: '+36 70 617 8235', photo: 'https://projekttervezo.lumosmotion.hu/sig/ervin.jpg' },
  'peter.farkas@lumosmotion.com': { name: 'Farkas Péter Ervin', title: 'Üzletfejlesztési menedzser', phone: '+36 20 454 1242', photo: 'https://projekttervezo.lumosmotion.hu/sig/peter.jpg' }
};
const SIG_ALIAS_ = { 'zajacz.david@lumosmotion.com': 'david.zajacz@lumosmotion.com' };   // ugyanaz a postafiók más címmel
const sigKey_ = e => { const m = String(e || '').trim().toLowerCase(); return SIG_ALIAS_[m] || m; };
function sigStore_() { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty(SIG_PROPERTY) || '{}') || {}; } catch (e) { return {}; } }
/** Az aláírás adatai egy felhasználóhoz (mentett → alapértelmezett), vagy null, ha nincs beállítva. */
function sigFields_(user) {
  if (!user || !user.email) return null;
  const k = sigKey_(user.email), st = sigStore_()[k], d = SIG_DEFAULTS_[k];
  if (!st && !d) return null;
  const f = Object.assign({ title: '', phone: '', photo: '' }, d || {}, st || {});
  return { name: String(f.name || user.name || ''), email: k, title: String(f.title || ''), phone: String(f.phone || ''), photo: String(f.photo || '') };
}
function sigBuild_(f) {
  const e = escapeHtml_, tel = String(f.phone || '').replace(/[^\d+]/g, ''), F = 'font-family:Arial,Helvetica,sans-serif;';
  const photo = /^https:\/\//i.test(f.photo) ? '<td style="width:116px;padding:8px 0 8px 8px;vertical-align:middle;background:#f2f2f2;border-left:4px solid #111111;" valign="middle" width="116"><img alt="" height="108" src="' + e(f.photo) + '" style="display:block;width:108px;height:108px;border:0;border-radius:54px;outline:none;text-decoration:none;object-fit:cover;" width="108"/></td>' : '';
  const html = '<table border="0" cellpadding="0" cellspacing="0" role="presentation" style="border-collapse:collapse;width:375px;' + F + 'color:#111111;" width="375"><tr><td colspan="2" style="padding:0 0 5pt 0;' + F + 'font-size:10pt;line-height:12pt;color:#111111;">Üdvözlettel,</td></tr><tr>' + photo
    + '<td style="padding:8px 8px 8px ' + (photo ? '0' : '12px') + ';vertical-align:middle;white-space:nowrap;background:#f2f2f2;' + (photo ? '' : 'border-left:4px solid #111111;') + F + 'color:#111111;" valign="middle">'
    + '<div style="font-size:14pt;line-height:16.8pt;font-weight:700;margin:0 0 4pt 0;">' + e(f.name) + '</div>'
    + (f.title ? '<div style="font-size:10pt;line-height:12pt;margin:0 0 4pt 0;">' + e(f.title) + '</div>' : '')
    + '<div style="font-size:10pt;line-height:12pt;font-weight:700;margin:0 0 4pt 0;">Lumos Motion Kft.</div>'
    + (f.phone ? '<div style="font-size:10pt;line-height:12pt;margin:0 0 4pt 0;">Tel.: <a href="tel:' + e(tel) + '" style="color:#1155cc;text-decoration:underline;">' + e(f.phone) + '</a></div>' : '')
    + '<div style="font-size:10pt;line-height:12pt;margin:0;">Email: <a href="mailto:' + e(f.email) + '" style="color:#1155cc;text-decoration:underline;font-size:10pt;">' + e(f.email) + '</a></div></td></tr>'
    + '<tr><td colspan="2" style="padding:6pt 0 0 0;"><a href="https://lumosmotion.com/" style="text-decoration:none;border:0;"><img alt="Lumos Motion" height="23" src="https://projekttervezo.lumosmotion.hu/sig/lumos-motion.png" style="display:block;width:224px;height:23px;border:0;outline:none;text-decoration:none;background:#ffffff;" width="224"/></a></td></tr></table>';
  const text = ['Üdvözlettel,', '', f.name, f.title, 'Lumos Motion Kft.', f.phone ? 'Tel.: ' + f.phone : '', 'Email: ' + f.email, 'https://lumosmotion.com/'].filter((x, i) => i < 2 || x).join('\n');
  return { html: html, text: text };
}
/* Beillesztett (pl. a szignó-dokumentumból másolt) aláírás: tisztított HTML, felhasználónként külön tulajdonságban */
const SIG_HTML_PREFIX = 'LUMOS_PM_SIGHTML_';
function sigCustom_(email) { try { return PropertiesService.getScriptProperties().getProperty(SIG_HTML_PREFIX + sigKey_(email)) || ''; } catch (e) { return ''; } }
function sigSanitize_(h, max) {
  let x = String(h || '');
  x = x.replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style|iframe|object|embed|form|input|button|textarea|select|meta|link|base)[\s\S]*?(<\/\1>|\/?>)/gi, '');
  x = x.replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '').replace(/(href|src)\s*=\s*("|')\s*(javascript|data|vbscript):[^"']*\2/gi, '');
  return x.trim().slice(0, max || 8500);
}
const signatureFor_ = u => {
  const c = u && u.email ? sigCustom_(u.email) : '';
  if (c) return { html: c, text: plainText_(c.replace(/<\/(div|tr|p|table)>/gi, '\n')).replace(/\n{3,}/g, '\n\n').trim() };
  const f = sigFields_(u); return f ? sigBuild_(f) : null; };
/** Aláírás mentése: az ügyvezető bármelyik vezetőét, a termelési vezető a sajátját. a: {userId, title, phone, photo} */
function saveSignature_(u, a) {
  const users = loadUsers_(), t = users.find(x => x.id === String(a && a.userId || ''));
  if (!t || (t.role !== 'admin' && t.role !== 'editor' && t.role !== 'sales')) throw new Error('Aláírás csak az ügyvezetőnek és a termelési vezetőknek állítható be.');
  if (u.role !== 'admin' && t.id !== u.id) throw new Error('FORBIDDEN: csak a saját aláírásodat módosíthatod.');
  if (a && a.html !== undefined) {   // beillesztett aláírás (üres: vissza az alap, mezőkből épített aláírásra)
    const h = sigSanitize_(a.html), P = PropertiesService.getScriptProperties(), k = SIG_HTML_PREFIX + sigKey_(t.email);
    if (h.length >= 8500) throw new Error('Az aláírás túl hosszú – a képeket linkként (https://…) illeszd be, ne beágyazva.');
    if (h) P.setProperty(k, h); else P.deleteProperty(k);
    logEvent_(u, 'E-mail aláírás', t.name, h ? 'beillesztett aláírás mentve' : 'visszaállítva az alapra');
    return sigList_();
  }
  const photo = str_(a.photo, 400);
  if (photo && !/^https:\/\/\S+$/i.test(photo)) throw new Error('A fotó linkje https:// kezdetű legyen (vagy hagyd üresen).');
  const st = sigStore_(); st[sigKey_(t.email)] = { name: str_(a.name, 80), title: str_(a.title, 80), phone: str_(a.phone, 40), photo: photo };
  PropertiesService.getScriptProperties().setProperty(SIG_PROPERTY, JSON.stringify(st));
  logEvent_(u, 'E-mail aláírás', t.name, 'módosítva');
  return sigList_();
}
/* 📄 Árajánlat a lehetőségből: az értékesítő (a lehetőség gazdája) a saját nevével, címével és aláírásával küldi; a PDF a böngészőben készül. */
function dealQuoteSender_(u, a) {
  const d = readAll_('deals').find(x => x.id === str_(a && a.dealId, 64)); if (!d) throw new Error('A lehetőség nem található.');
  if (u.role !== 'admin' && d.ownerId !== u.id) throw new Error('FORBIDDEN: Csak a saját lehetőségedhez küldhetsz ajánlatot.');
  const us = loadUsers_(), owner = us.find(x => x.id === u.id && x.email && !x.disabled) || us.find(x => x.id === d.ownerId && x.email && !x.disabled) || u;   // a bejelentkezett felhasználó nevében megy (az ügyvezetőnél is), az aláírása is az övé
  const f = sigFields_(owner) || { name: owner.name || '', email: sigKey_(owner.email || ''), title: owner.role === 'sales' ? 'Értékesítő' : '', phone: '', photo: '' };
  const c = sigCustom_(owner.email || ''), sig = c ? { html: c, text: plainText_(c.replace(/<\/(div|tr|p|table)>/gi, '\n')).replace(/\n{3,}/g, '\n\n').trim() } : sigBuild_(f);
  return { d: d, owner: owner, f: f, sig: sig };
}
/** Az ajánlat előnézetéhez: ki küldi, és milyen aláírással. */
function dealQuoteSig_(u, a) { const r = dealQuoteSender_(u, a); return { name: r.f.name || r.owner.name, email: r.owner.email || '', title: r.f.title || '', phone: r.f.phone || '', sigHtml: r.sig.html, from: (function () { const o = mailOptsFor_(r.owner, ''); return o.__dwd || o.from || Session.getEffectiveUser().getEmail() || ''; })() }; }   // from: a tényleges feladó (álnév, ha be van állítva)
/** a: {dealId, to, cc, subject, body, pdf (base64), fileName, total} */
function quoteFolder_() {
  const P = PropertiesService.getScriptProperties(); let f = null; try { const id = P.getProperty('QUOTE_FOLDER'); f = id ? DriveApp.getFolderById(id) : null; } catch (e) { f = null; }
  if (!f) { f = DriveApp.createFolder('Lumos – kiküldött árajánlatok'); P.setProperty('QUOTE_FOLDER', f.getId()); }
  return f;
}
/* Ajánlat-adatok (QS_ kiküldött, QD_ piszkozat): a teljes adat egy JSON-fájl a Drive-on, a beállítás-tárban csak egy rövid mutató
   ({at, f}) – a beállítás-tár összesen 500 KB, a teljes ajánlatokkal pár tucat után betelne. A régi (teljes) bejegyzéseket is olvassa. */
function qPtr_(k) { const v = PropertiesService.getScriptProperties().getProperty(k); if (!v) return null; try { return JSON.parse(v); } catch (e) { return null; } }
function qGet_(k) {
  const p = qPtr_(k); if (!p) return null; if (!p.f) return p;
  try { return JSON.parse(DriveApp.getFileById(p.f).getBlob().getDataAsString()); } catch (e) { Logger.log('Ajánlat-adat olvasása (' + k + '): ' + e); return null; }
}
function qPut_(k, obj) {
  const txt = JSON.stringify(obj), old = qPtr_(k); let fid = old && old.f ? old.f : '';
  if (fid) { try { DriveApp.getFileById(fid).setContent(txt); } catch (e) { fid = ''; } }
  if (!fid) fid = quoteFolder_().createFile(Utilities.newBlob(txt, 'application/json', k + '.json')).getId();
  PropertiesService.getScriptProperties().setProperty(k, JSON.stringify({ at: obj.at || now_(), f: fid }));
}
function qDel_(k) { const p = qPtr_(k); PropertiesService.getScriptProperties().deleteProperty(k); if (p && p.f) { try { DriveApp.getFileById(p.f).setTrashed(true); } catch (e) {} } }
/** Egyszeri: a beállítás-tárban lévő teljes ajánlat-adatok átköltöztetése Drive-fájlba (a tárban csak a mutató marad). */
function quoteStoreMigrateOnce_() {
  const P = PropertiesService.getScriptProperties(); if (P.getProperty('QSTORE_MIG_1')) return; const all = P.getProperties(); let n = 0;
  Object.keys(all).forEach(k => { if (!/^Q[SD]_/.test(k)) return; let o = null; try { o = JSON.parse(all[k]); } catch (e) { return; } if (!o || o.f) return; try { qPut_(k, o); n++; } catch (e) { Logger.log('Ajánlat-adat költöztetése (' + k + '): ' + e); } });
  P.setProperty('QSTORE_MIG_1', now_() + ' · ' + n);
}
/** Régebben kiküldött ajánlat visszakeresése: a lehetőség jegyzetében lévő „📄 Árajánlat elküldve (címzett)” sor alapján
    a levelezésben (elküldött levél vagy másolat) megkeressük a PDF-mellékletet, és elmentjük, mint az újonnan küldötteket. */
function quoteSentRecover_(d) {
  const m = quoteSends_(d)[0]; if (!m) return null;
  const to = m.to.split(/\s*,\s*/).filter(x => /@/.test(x)); if (!to.length) return null;
  const day = m.at.slice(0, 10).replace(/-/g, '/'), next = Utilities.formatDate(new Date(new Date(m.at.slice(0, 10) + 'T12:00:00').getTime() + 2 * 864e5), SHEET_TZ, 'yyyy/MM/dd');
  const th = GmailApp.search('to:' + to[0] + ' {subject:Árajánlat subject:Quotation subject:Angebot} has:attachment filename:pdf after:' + day + ' before:' + next, 0, 5);
  for (const t of th) for (const msg of t.getMessages().reverse()) {
    const att = msg.getAttachments().find(a => /pdf$/i.test(a.getName()) || a.getContentType() === 'application/pdf'); if (!att) continue;
    const fid = quoteFolder_().createFile(att.copyBlob().setName(m.at.slice(0, 10) + ' ' + att.getName())).getId();
    const json = JSON.stringify(Object.assign({}, m, { to: to.join(', '), fileId: fid, q: null, recovered: true }));
    qPut_('QS_' + d.id, JSON.parse(json)); return json;
  }
  return null;
}
/** Kiküldött ajánlat: adatai (get) vagy a PDF (pdf) – csak az ügyvezető és a lehetőség értékesítője. */
function quoteSent_(u, a) {
  const d = readAll_('deals').find(x => x.id === str_(a && a.dealId, 64)); if (!d) throw new Error('A lehetőség nem található.');
  if (u.role !== 'admin' && d.ownerId !== u.id) throw new Error('FORBIDDEN: Csak a saját lehetőséged ajánlatát nézheted meg.');
  if (a.op === 'upload') {   // régi ajánlat, amelynek a PDF-je nem volt meg a levelek között: kézzel feltöltve
    const b64 = String(a.b64 || ''); if (!b64 || b64.length > 12 * 1024 * 1024) throw new Error('Hiányzik a PDF (vagy túl nagy).');
    const bytes = Utilities.base64Decode(b64); if (String.fromCharCode.apply(null, bytes.slice(0, 4)) !== '%PDF') throw new Error('Ez nem PDF-fájl.');
    const nm = quoteSends_(d)[0] || {};
    const fid = quoteFolder_().createFile(Utilities.newBlob(bytes, 'application/pdf', (nm.at ? nm.at.slice(0, 10) + ' ' : '') + str_(a.name, 120).replace(/[\\/:*?"<>|]+/g, '-'))).getId();
    qPut_('QS_' + d.id, Object.assign({}, nm, { at: nm.at || now_(), by: nm.by || u.name, fileId: fid, q: null, uploaded: u.name }));
    try { dataBump_(); } catch (e) {} a = { dealId: d.id, op: 'pdf' };
  }
  if (a.op === 'hist') return quoteHist_(d);
  if (a.op === 'mails') return quoteMails_(d);
  if (a.op === 'all') return quoteAll_(u, d, a.em);
  if (a.op === 'contracts') return dealContracts_(u, d, a.em);   // az ügyfélnek kiküldött szerződések (Gmail „Elküldött”) – 2026-12-13
  if (a.op === 'ctpdf') {
    const em = dealCtEmails_(u, d, a.em), msg = GmailApp.getMessageById(str_(a.msg, 40)); if (!msg) return null;
    const to = String(msg.getTo() + ',' + msg.getCc()).toLowerCase(); if (!em.some(e => to.indexOf(e) >= 0)) throw new Error('FORBIDDEN: Ez a levél nem ennek az ügyfélnek szólt.');
    const att = msg.getAttachments().filter(x => CT_FILE_RE_.test(x.getName()) || x.getContentType() === 'application/pdf').sort((x, y) => (/\.pdf$/i.test(y.getName()) ? 1 : 0) - (/\.pdf$/i.test(x.getName()) ? 1 : 0))[0]; if (!att) return null;
    return { name: att.getName(), mime: att.getContentType() || 'application/pdf', b64: Utilities.base64Encode(att.getBytes()) }; }
  if (a.op === 'mailpdf') {   // egy elküldött ajánlat-levél PDF-je (csak az ügyfél címére ment levél)
    const em = quoteClientEmails_(d), msg = GmailApp.getMessageById(str_(a.msg, 40)); if (!msg) return null;
    const to = String(msg.getTo() + ',' + msg.getCc()).toLowerCase(); if (!em.some(e => to.indexOf(e) >= 0)) throw new Error('FORBIDDEN: Ez a levél nem ennek az ügyfélnek szólt.');
    const att = msg.getAttachments().find(x => /pdf$/i.test(x.getName()) || x.getContentType() === 'application/pdf'); if (!att) return null;
    return { at: Utilities.formatDate(msg.getDate(), SHEET_TZ, 'yyyy-MM-dd HH:mm'), by: '', to: msg.getTo(), subject: msg.getSubject(), total: 0, b64: Utilities.base64Encode(att.getBytes()), old: true, q: null }; }
  if (a.at) {   // egy korábbi kiküldés PDF-je
    const m0 = quoteSentAt_(d, str_(a.at, 30)); if (!m0) return null; const b64 = Utilities.base64Encode(DriveApp.getFileById(m0.fileId).getBlob().getBytes()); const r0 = Object.assign({}, m0); delete r0.fileId; r0.b64 = b64; r0.old = true; return r0; }
  let v = qGet_('QS_' + d.id); v = v ? JSON.stringify(v) : null;
  if (!v) { try { v = quoteSentRecover_(d); } catch (e) { Logger.log('Ajánlat visszakeresése: ' + e); } }   // a funkció előtt küldött ajánlat: a PDF visszakeresése a levelek közül
  if (!v) return null;
  const m = JSON.parse(v);
  if (a.op === 'pdf') { const b64 = Utilities.base64Encode(DriveApp.getFileById(m.fileId).getBlob().getBytes()); delete m.fileId; m.b64 = b64; return m; }   // a PDF az adataival együtt
  delete m.fileId; return m;
}
/* Az ügyfél (cég) összes kiküldött ajánlat-levele a Gmail „Elküldött” mappájából – minden lehetőségéhez, a legújabb elöl. */
function quoteClientEmails_(d) { const k = String(d.client || '').trim().toLowerCase(), S0 = new Set(); const add = e => String(e || '').split(/[,;\s]+/).forEach(x => { x = x.trim().toLowerCase(); if (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x)) S0.add(x); });
  add(d.contactEmail); add(d.contactEmail2); if (k) readAll_('deals').filter(x => String(x.client || '').trim().toLowerCase() === k).forEach(x => { add(x.contactEmail); add(x.contactEmail2); }); return [...S0].slice(0, 6); }
function quoteMails_(d) { const em = quoteClientEmails_(d); if (!em.length) return { empty: true, em: [], n: 0, me: '' };
  const qy = '(' + em.map(e => 'to:' + e).join(' OR ') + ') filename:pdf', th = GmailApp.search(qy, 0, 40), out = [];
  th.forEach(t => t.getMessages().forEach(m => { const to = String(m.getTo() + ',' + m.getCc()).toLowerCase(), fr = String(m.getFrom()).toLowerCase(); if (!em.some(e => to.indexOf(e) >= 0) || em.some(e => fr.indexOf(e) >= 0)) return; if (!m.getAttachments().some(x => /pdf$/i.test(x.getName()) || x.getContentType() === 'application/pdf')) return;
    out.push({ id: m.getId(), at: Utilities.formatDate(m.getDate(), SHEET_TZ, 'yyyy-MM-dd HH:mm'), subject: m.getSubject(), to: m.getTo() }); }));
  out.sort((a, b) => b.at.localeCompare(a.at)); if (!out.length) return { empty: true, em: em, n: th.length, me: Session.getEffectiveUser().getEmail() }; return out.slice(0, 30); }
/* Az ügyfél ÖSSZES kiküldött ajánlata, tartósan elmentve. Minden megnyitáskor: az ügyfél címeire a postafiókból kiment, PDF-et tartalmazó
   levelek közül amelyik még nincs elmentve, annak a PDF-je a Drive mappába kerül és a lehetőség előzményei közé (QSH_) – így a régebbi,
   a funkció előtt vagy felülírva küldött ajánlatok is megmaradnak, és a lista nem a levelekből, hanem a mentett adatokból áll. */
/* csak ajánlat-levél kerülhet be (Ervin, 2026-11-28: a számlák is bekerültek): a tárgyban vagy a PDF nevében „ajánlat / quotation / angebot / offer”, és nem számla / díjbekérő / szerződés */
const CT_FILE_RE_ = /\.(pdf|docx?)$/i, CT_LIKE_RE_ = /szerz[oő]d[eé]s|keretszerz|megb[ií]z[aá]si|megállapod|contract|agreement|vertrag/i;
function dealCtEmails_(u, d, extra) { const S0 = new Set(quoteClientEmails_(d)); if (u.role === 'admin') (Array.isArray(extra) ? extra : []).slice(0, 6).forEach(e => { e = String(e || '').trim().toLowerCase(); if (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) S0.add(e); }); return [...S0].slice(0, 8); }
/** Az ügyfélnek kiküldött szerződések: a nekik címzett, szerződés tárgyú / nevű csatolmányos levelek (az alkalmazásból és a Gmailből küldöttek is), legújabb elöl */
function dealContracts_(u, d, extra) {
  const em = dealCtEmails_(u, d, extra); if (!em.length) return { list: [] };
  const out = [], seen = new Set();
  const th = GmailApp.search('(' + em.map(e => 'to:' + e + ' OR cc:' + e).join(' OR ') + ') has:attachment', 0, 40);
  th.forEach(t => t.getMessages().forEach(m => {
    if (seen.has(m.getId())) return; seen.add(m.getId());
    const to = String(m.getTo() + ',' + m.getCc()).toLowerCase(), fr = String(m.getFrom()).toLowerCase();
    if (!em.some(e => to.indexOf(e) >= 0) || em.some(e => fr.indexOf(e) >= 0)) return;   // csak a nekik küldött levelek
    const subj = String(m.getSubject() || '').replace(/^((Fwd?|Re|Vá|Továbbítás):\s*)+/i, '');
    const atts = m.getAttachments().filter(x => CT_FILE_RE_.test(x.getName()) || x.getContentType() === 'application/pdf');
    const att = atts.find(x => CT_LIKE_RE_.test(x.getName())) || (CT_LIKE_RE_.test(subj) ? atts[0] : null); if (!att) return;
    if (/sz[aá]mla|invoice|d[ií]jbek[eé]r|proforma/i.test(subj + ' ' + att.getName()) && !CT_LIKE_RE_.test(att.getName())) return;
    out.push({ at: Utilities.formatDate(m.getDate(), SHEET_TZ, 'yyyy-MM-dd HH:mm'), to: String(m.getTo() || ''), subject: subj.slice(0, 200), file: att.getName(), msg: m.getId() });
  }));
  out.sort((a, b) => String(b.at).localeCompare(String(a.at)));
  return { list: out.slice(0, 20) };
}
function quoteLike_(subj, file) { const t = (String(subj || '') + ' ' + String(file || '')).toLowerCase();
  if (/sz[aá]mla|invoice|rechnung|d[ií]jbek[eé]r|proforma|szerz[oő]d[eé]s|contract|vertrag|teljes[ií]t[eé]s|nyugta|receipt|fizet[eé]si|payment/.test(t)) return false;
  return /[aá]raj[aá]nlat|aj[aá]nlat|quotation|\bquote\b|angebot|\boffer\b|offerte/.test(t); }
/* a korábban tévesen elmentett (nem ajánlat) levelek kiszűrése az előzményekből – egyszer, majd tartósan */
function quotePrune_(x) { const H = qGet_('QSH_' + x.id); if (!H || !Array.isArray(H.list)) return; const L = H.list.filter(r => !r || !r.imported || quoteLike_(r.subject, r.file)); if (L.length !== H.list.length) qPut_('QSH_' + x.id, { at: now_(), list: L }); }
function quoteAll_(u, d, extra) {
  const k = String(d.client || '').trim().toLowerCase(), deals = readAll_('deals').filter(x => x.id === d.id || (k && String(x.client || '').trim().toLowerCase() === k));
  const S0 = new Set(quoteClientEmails_(d));
  if (u.role === 'admin') (Array.isArray(extra) ? extra : []).slice(0, 6).forEach(e => { e = String(e || '').trim().toLowerCase(); if (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) S0.add(e); });
  const em = [...S0].slice(0, 8), diag = { em: em, n: 0, imp: 0, me: '' }; try { diag.me = Session.getEffectiveUser().getEmail(); } catch (e) {}
  const store = {}; deals.forEach(x => { try { quotePrune_(x); } catch (e) {} store[x.id] = quoteStore_(x); });
  const tm = s => new Date(String(s || '').slice(0, 16).replace(' ', 'T') + ':00').getTime();
  if (em.length) { try {
    const th = GmailApp.search('(' + em.map(e => 'to:' + e + ' OR cc:' + e).join(' OR ') + ') has:attachment filename:pdf', 0, 50); diag.n = th.length;
    const known = new Set(); Object.keys(store).forEach(id => store[id].forEach(r => { if (r.msgId) known.add(r.msgId); }));
    th.forEach(t => t.getMessages().forEach(m => {
      if (known.has(m.getId())) return;
      const to = String(m.getTo() + ',' + m.getCc()).toLowerCase(), fr = String(m.getFrom()).toLowerCase();
      if (!em.some(e => to.indexOf(e) >= 0) || em.some(e => fr.indexOf(e) >= 0)) return;   // csak a nekik küldött levelek (az ő válaszaik nem)
      const att = m.getAttachments().find(x => /\.pdf$/i.test(x.getName()) || x.getContentType() === 'application/pdf'); if (!att) return;
      const at = Utilities.formatDate(m.getDate(), SHEET_TZ, 'yyyy-MM-dd HH:mm'), t0 = tm(at), subj = String(m.getSubject() || '').replace(/^((Fwd?|Re|Vá|Továbbítás):\s*)+/i, '');
      if (!quoteLike_(subj, att.getName())) return;   // számla, szerződés stb. nem ajánlat
      const sl = subj.toLowerCase(), tgt = deals.filter(x => x.title && sl.indexOf(String(x.title).toLowerCase()) >= 0).sort((a, b) => String(b.title).length - String(a.title).length)[0] || deals.find(x => quoteSends_(x).some(y => Math.abs(tm(y.at) - t0) < 15 * 60e3)) || d;
      const L0 = store[tgt.id] || []; if (L0.some(r => r.fileId && Math.abs(tm(r.at) - t0) < 10 * 60e3)) return;   // az alkalmazásból küldött – már megvan
      const sd = quoteSends_(tgt).filter(y => Math.abs(tm(y.at) - t0) < 15 * 60e3)[0];
      const fid = quoteFolder_().createFile(att.copyBlob().setName(at.slice(0, 10) + ' ' + att.getName())).getId();
      const meta = { at: at, by: sd ? sd.by : '', to: String(m.getTo() || ''), subject: subj, total: sd ? sd.total : 0, currency: sd && sd.currency, eurCents: sd && sd.eurCents, netOnly: !!(sd && sd.netOnly), fileId: fid, file: att.getName(), q: null, msgId: m.getId(), imported: true };
      const H = qGet_('QSH_' + tgt.id), L = (H && H.list) || []; L.push(meta); L.sort((a, b) => String(b.at).localeCompare(String(a.at))); qPut_('QSH_' + tgt.id, { at: now_(), list: L.slice(0, 40) });
      store[tgt.id] = L0.concat([meta]); known.add(m.getId()); diag.imp++;
    }));
  } catch (e) { diag.err = String(e && e.message || e); } }
  const out = [], seen = new Set();
  deals.forEach(x => (store[x.id] || []).forEach(r => { if (!r || !r.fileId) return; const kk = x.id + '|' + String(r.at || '').slice(0, 16); if (seen.has(kk)) return; seen.add(kk);
    out.push({ dealId: x.id, title: x.title || '', at: String(r.at || '').slice(0, 16), subject: r.subject || '', to: r.to || '', total: Number(r.total) || 0, currency: r.currency, eurCents: r.eurCents, netOnly: !!r.netOnly, by: r.by || '' }); }));
  out.sort((a, b) => b.at.localeCompare(a.at));
  if (diag.imp) { try { dataBump_(); } catch (e) {} }
  return { list: out, diag: diag };
}
/* A lehetőség összes kiküldött ajánlata a napló sorai alapján (újabb elöl); amelyiknek a PDF-je megvan, az megnyitható. */
function quoteSends_(d) {
  const re = /\[(\d{4}-\d{2}-\d{2} \d{2}:\d{2})(?: · ([^\]]*))?\] 📄 Árajánlat elküldve \(([^)]*)\)(?: – ([\d \u00a0\u202f]+) Ft(?: (\+ ÁFA|\(ajánlati árfolyamon\)|nettó))?)?(?: – (\d+)\.(\d{2}) (EUR|USD|GBP) nettó)?/g;
  const out = []; let m; const t = String(d.note || '');
  while ((m = re.exec(t))) out.push({ at: m[1], by: m[2] || '', to: m[3] || '', total: Number(String(m[4] || '').replace(/\s/g, '')) || 0, currency: m[6] ? (m[8] || 'EUR') : 'HUF', eurCents: m[6] ? Number(m[6] + m[7]) : 0, netOnly: m[5] === 'nettó' });
  return out;
}
function quoteStore_(d) { const L = []; const c = qGet_('QS_' + d.id); if (c) L.push(c); const H = qGet_('QSH_' + d.id); ((H && H.list) || []).forEach(x => L.push(x)); return L; }
function quoteSentAt_(d, at) { at = String(at || '').slice(0, 16); const st = quoteStore_(d), hit = st.find(x => String(x.at || '').slice(0, 16) === at && x.fileId); if (hit) return hit;
  const sd = quoteSends_(d).find(x => x.at === at); if (!sd) return null;
  /* a funkció előtt felülírt kiküldés: a PDF a Drive mappában (a küldéskor mentett fájl) – a küldés ideje körül létrehozott, azonos napi fájl */
  const t0 = new Date(at.replace(' ', 'T') + ':00').getTime(), it = quoteFolder_().getFilesByType('application/pdf'); let best = null, bd = 1e12;
  while (it.hasNext()) { const f = it.next(); if (f.getName().indexOf(at.slice(0, 10)) !== 0) continue; const dt = Math.abs(f.getDateCreated().getTime() - t0); if (dt < 20 * 60e3 && dt < bd) { best = f; bd = dt; } }
  if (!best) return null; const meta = Object.assign({}, sd, { fileId: best.getId(), q: null, recovered: true });
  const H = qGet_('QSH_' + d.id); const L = (H && H.list) || []; L.push(meta); qPut_('QSH_' + d.id, { at: now_(), list: L.slice(0, 20) }); return meta; }
function quoteHist_(d) { const st = quoteStore_(d), cur = qGet_('QS_' + d.id); return quoteSends_(d).map(x => ({ at: x.at, by: x.by, to: x.to, total: x.total, currency: x.currency, eurCents: x.eurCents, netOnly: x.netOnly, cur: !!(cur && String(cur.at || '').slice(0, 16) === x.at), has: st.some(y => String(y.at || '').slice(0, 16) === x.at) })); }
/* Árajánlat-piszkozat: lehetőségenként egy mentett (még ki nem küldött) ajánlat – bármelyik eszközről folytatható; küldéskor törlődik. */
function quoteDraft_(u, a) {
  const d = readAll_('deals').find(x => x.id === str_(a && a.dealId, 64)); if (!d) throw new Error('A lehetőség nem található.');
  if (u.role !== 'admin' && d.ownerId !== u.id) throw new Error('FORBIDDEN: Csak a saját lehetőséged ajánlatát mentheted.');
  const P = PropertiesService.getScriptProperties(), k = 'QD_' + d.id;
  if (a.op === 'get') { const g = qGet_(k); if (g && g.q && u.role !== 'admin') delete g.q.issuer; return g; }   // Egri Ervin E.V. kiállító: csak az ügyvezetőé
  if (a.op === 'del') { qDel_(k); try { dataBump_(); } catch (e) {} return { ok: true }; }
  const q = a.q || {}; ['_pdf', '_pdfP', 'sig'].forEach(x => { delete q[x]; }); if (u.role !== 'admin') delete q.issuer;
  const json = JSON.stringify({ q: q, at: now_(), by: u.name });
  qPut_(k, JSON.parse(json)); try { dataBump_(); } catch (e) {} return { ok: true, at: now_() };
}
function dealQuoteSend_(u, a) {
  a = a || {}; const r = dealQuoteSender_(u, a), d = r.d; if (a.lang === 'en' || a.lang === 'de') r.sig = sigEn_(r.sig, r.f && r.f.name, a.lang);   // angol / német ajánlat: az aláírás is azon a nyelven
  const tos = str_(a.to, 600).split(/\s*,\s*/).filter(Boolean).slice(0, 8); if (!tos.length || !tos.every(x => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x))) throw new Error('Adj meg érvényes e-mail címet.');
  const b64 = String(a.pdf || ''); if (!b64 || b64.length > 12 * 1024 * 1024) throw new Error('Hiányzik az ajánlat PDF-je.');
  const subj = str_(a.subject, 200).trim() || ('Árajánlat – ' + d.title), body = str_(a.body, 6000);
  const currency = ['EUR', 'USD', 'GBP'].indexOf(a.currency) >= 0 ? a.currency : 'HUF', multiple = Number(a.opts) > 1, netOnly = a.netOnly === true;
  const q = a.q && typeof a.q === 'object' ? a.q : null;
  if (q && q.issuer === 'ev' && u.role !== 'admin') throw new Error('FORBIDDEN: Egri Ervin E.V. nevében csak az ügyvezető küldhet ajánlatot.');
  let total = Number(a.total) || 0, eurCents = 0;
  if (currency !== 'HUF') {
    const rateText = String(q && q.eurRate || '').trim(), rate = Number(rateText.replace(',', '.'));
    eurCents = Number(a.eurCents);
    const validRate = rateText === '' || (/^\d+(?:[.,]\d{1,6})?$/.test(rateText) && rate > 0 && rate <= 1000000);
    if (!q || q.currency !== currency || !validRate || !Number.isSafeInteger(eurCents) || eurCents < 0 || (multiple && eurCents !== 0)) throw new Error('Ellenőrizd a devizás (' + currency + ') ajánlat végösszegét.');
    // A kézzel megadott EUR-ár árfolyamkieséskor is küldhető. A lehetőség forintértékéhez árfolyam kell.
    total = Math.round(eurCents * rate / 100);
    if (!Number.isSafeInteger(total)) throw new Error('Ellenőrizd az ajánlat forintra átszámított értékét.');
  }
  const hufSuffix = currency !== 'HUF' ? ' Ft (ajánlati árfolyamon)' : (netOnly ? ' Ft nettó' : ' Ft + ÁFA');
  const hufLog = total ? ' – ' + String(Math.round(total)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + hufSuffix : '';
  const eurLog = eurCents ? ' – ' + Math.floor(eurCents / 100) + '.' + String(eurCents % 100).padStart(2, '0') + ' ' + currency + ' nettó' : '';
  const fname = str_(a.fileName, 120).replace(/[\\/:*?"<>|]+/g, '-') || 'Arajanlat.pdf';
  const html = '<div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.55">' + mailTextHtml_(body) + '</div><br>' + r.sig.html;
  const opts = mailOptsFor_(r.owner, html); opts.__keepFrom = 1; opts.attachments = [Utilities.newBlob(Utilities.base64Decode(b64), 'application/pdf', fname)];
  if (a.cc && /@/.test(String(a.cc))) opts.cc = str_(a.cc, 300);
  const live = clientMailLive_(), to = live ? tos.join(', ') : String(u.email || r.owner.email || '');
  const ok = gmailSend_(to, (live ? '' : '[TESZT – valójában neki: ' + tos.join(', ') + '] ') + subj, mailTextPlain_(body) + '\n\n' + r.sig.text, opts);
  if (!ok) throw new Error('Az e-mail nem ment ki (az e-mailek szünetelnek?).');
  let deals; withLock_(() => { const sh = sheetFor_('deals'), row = findRow_(sh, d.id); if (!row) return; const x = readRow_('deals', sh, row);
    const line = '[' + Utilities.formatDate(new Date(), SHEET_TZ, 'yyyy-MM-dd HH:mm') + ' · ' + (u.name || '') + '] 📄 Árajánlat elküldve (' + tos.join(', ') + ')' + hufLog + eurLog + (multiple ? ' – ' + Number(a.opts) + ' opcióval' : '');
    dealNotePrepend_(x, line); if (x.stage === 'uj') x.stage = 'ajanlat'; if (x.stage === 'ajanlat') x.chance = dealChanceIn_('', 'ajanlat', x.chance);   /* kiküldött ajánlat: legalább 30% esély */ if (total > 0 && x.stage !== 'nyert') x.value = Math.round(total); x.updatedAt = now_(); x.updatedBy = u.name; putRow_('deals', sh, x, row); dbFlush_(); });
  logEvent_(u, 'Árajánlat elküldve', d.title, tos.join(', '));
  try {   // a kiküldött ajánlat megmarad: PDF a Drive-on (a szkript tulajdonosának saját mappájában), az adatai a lehetőséghez kötve
    const fid = quoteFolder_().createFile(Utilities.newBlob(Utilities.base64Decode(b64), 'application/pdf', Utilities.formatDate(new Date(), SHEET_TZ, 'yyyy-MM-dd') + ' ' + fname)).getId();
    if (q) ['_pdf', '_pdfP', 'sig'].forEach(k => { delete q[k]; });
    const meta = { at: now_(), by: u.name, to: tos.join(', '), subject: str_(a.subject, 200), total: total, currency: currency, eurCents: eurCents, netOnly: netOnly, fileId: fid, q: q };
    { const old = qGet_('QS_' + d.id); if (old && old.fileId) { const H = qGet_('QSH_' + d.id); const L = (H && H.list) || []; L.unshift(old); qPut_('QSH_' + d.id, { at: now_(), list: L.slice(0, 20) }); } }   // a korábbi kiküldött ajánlat megmarad (előzmények)
    qPut_('QS_' + d.id, meta);
  } catch (e) { Logger.log('Kiküldött ajánlat mentése: ' + e); }
  try { qDel_('QD_' + d.id); } catch (e) { }   // elküldve: a piszkozat már a visszaadott listában se látsszon „Mentett ajánlat”-ként
  try { deals = dealsFor_(u); } catch (e) { }
  return { ok: true, test: !live, deals: deals };
}
/** A kitöltött szerződés (docx) PDF-be alakítása a Google-lel (ideiglenes Google-dokumentum → PDF export → törlés). a: {docx: base64} */
function contractPdf_(u, a) {
  const b64 = String((a && a.docx) || ''); if (!b64 || b64.length > 15 * 1024 * 1024) throw new Error('Hiányzik a szerződés fájlja.');
  const tok = ScriptApp.getOAuthToken(), auth = { Authorization: 'Bearer ' + tok }, bd = 'lm' + Utilities.getUuid().replace(/-/g, '');
  const meta = { name: 'Lumos_szerzodes_ideiglenes_' + Date.now(), mimeType: 'application/vnd.google-apps.document' };
  const payload = '--' + bd + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + JSON.stringify(meta) + '\r\n--' + bd +
    '\r\nContent-Type: application/vnd.openxmlformats-officedocument.wordprocessingml.document\r\nContent-Transfer-Encoding: base64\r\n\r\n' + b64 + '\r\n--' + bd + '--';
  const up = UrlFetchApp.fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id', { method: 'post', contentType: 'multipart/related; boundary=' + bd, payload: payload, headers: auth, muteHttpExceptions: true });
  const id = (JSON.parse(up.getContentText() || '{}') || {}).id; if (up.getResponseCode() >= 300 || !id) throw new Error('A PDF nem készült el (feltöltés): ' + up.getContentText().slice(0, 200));
  try {
    const ex = UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/' + id + '/export?mimeType=application/pdf', { headers: auth, muteHttpExceptions: true });
    if (ex.getResponseCode() !== 200) throw new Error('A PDF nem készült el (export): ' + ex.getContentText().slice(0, 200));
    return { pdf: Utilities.base64Encode(ex.getContent()) };
  } finally { try { UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/' + id, { method: 'delete', headers: auth, muteHttpExceptions: true }); } catch (e) { } }
}

/** Egyszeri pótlás: az érték nélküli nyitott lehetőségek megkapják a legutóbb elküldött árajánlat nettó összegét (a jegyzet „Árajánlat elküldve … – N Ft + ÁFA” sorából). */
function quoteValueOnce_() {
  const P = PropertiesService.getScriptProperties(); if (P.getProperty('QUOTE_VALUE_1')) return;
  withLock_(() => { const sh = sheetFor_('deals');
    readAll_('deals').forEach(d => { if (d.stage === 'nyert' || d.stage === 'elveszett' || (d.value !== '' && d.value != null && Number(d.value) > 0)) return;
      const m = /Árajánlat elküldve[^\n]*? – ([\d ]+) Ft \+ ÁFA/.exec(String(d.note || '')); if (!m) return; const v = Number(m[1].replace(/\s/g, '')); if (!(v > 0)) return;
      const row = findRow_(sh, d.id); if (!row) return; const x = readRow_('deals', sh, row); x.value = v; putRow_('deals', sh, x, row); });
    dbFlush_(); });
  P.setProperty('QUOTE_VALUE_1', new Date().toISOString());
}

/** Keretszerződéshez: a munkatárs székhelye – csak az adószámból (NAV adózói adat, számlázz.hu). */
function crewAddress_(a) {
  const cid = str_(a && a.crewId, 64), c = cid ? readAll_('crew').find(x => x.id === cid) : null;
  const tax8 = String((a && a.tax) || (c && c.tax) || '').replace(/\D/g, '').slice(0, 8); if (tax8.length !== 8) return { address: '' };
  const C = CacheService.getScriptCache(), hit = C.get('cadr2_' + tax8); if (hit) return { address: hit, src: 'cache' };
  let address = '', src = '';
  try { if (szamlazzKey_()) { const t = szamlazzTaxpayer_(tax8); address = prettyAddress_(t); src = 'nav'; } } catch (e) {}
  if (address) { try { C.put('cadr2_' + tax8, address, 21600); } catch (e) {} }
  return { address: address, src: src };
}

/** EU-s közösségi adószám ellenőrzése a VIES rendszerben (Ervin, 2026-11-28). a: {vat, country} → {valid, name, address, country, vat} */
function viesLookup_(u, a) {
  let v = String(a && a.vat || '').toUpperCase().replace(/[^A-Z0-9]/g, ''), cc = String(a && a.country || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 2);
  if (/^[A-Z]{2}/.test(v)) { cc = v.slice(0, 2); v = v.slice(2); }
  if (cc === 'GR') cc = 'EL';
  const EU = ['AT', 'BE', 'BG', 'CY', 'CZ', 'DE', 'DK', 'EE', 'EL', 'ES', 'FI', 'FR', 'HR', 'HU', 'IE', 'IT', 'LT', 'LU', 'LV', 'MT', 'NL', 'PL', 'PT', 'RO', 'SE', 'SI', 'SK', 'XI'];
  if (!cc || EU.indexOf(cc) < 0) throw new Error('A VIES csak EU-s közösségi adószámot ellenőriz (pl. ATU12345678, DE123456789).');
  if (v.length < 4) throw new Error('Írd be a teljes közösségi adószámot (országkóddal, pl. ATU12345678).');
  const r = UrlFetchApp.fetch('https://ec.europa.eu/taxation_customs/vies/rest-api/ms/' + cc + '/vat/' + encodeURIComponent(v), { muteHttpExceptions: true, headers: { Accept: 'application/json' } });
  if (r.getResponseCode() !== 200) throw new Error('A VIES most nem érhető el (' + r.getResponseCode() + ') – próbáld újra később.');
  const j = JSON.parse(r.getContentText() || '{}'), clean = x => { x = String(x || '').replace(/\s*\n\s*/g, ', ').replace(/\s+/g, ' ').trim(); return x === '---' ? '' : x; };
  if (j.userError && j.userError !== 'VALID' && j.userError !== 'INVALID') throw new Error('A VIES nem tudta ellenőrizni (' + j.userError + ') – próbáld újra később.');
  return { valid: !!j.isValid, name: clean(j.name), address: clean(j.address), country: cc === 'EL' ? 'GR' : cc, vat: cc + v };
}

/** Angol nyelvű levél aláírása (külföldi ügyfélnek küldött árajánlat): köszönés, beosztás, „Tel.” */
function sigEn_(sig, name, lang) {
  if (lang === 'de') {   // német: köszönés és beosztás; a „Tel.:” marad
    const TD = [[/ügyvezető igazgató/gi, 'Geschäftsführer'], [/ügyvezető/gi, 'Geschäftsführer'], [/értékesítési vezető/gi, 'Vertriebsleiter'], [/értékesítő/gi, 'Vertrieb'], [/termelési vezető/gi, 'Produktionsleiter'], [/produkciós vezető/gi, 'Produktionsleiter']];
    const g = x => { let y = String(x || '').replace(/Üdvözlettel,/g, 'Mit freundlichen Grüßen'); TD.forEach(t => { y = y.replace(t[0], t[1]); }); const p = String(name || '').trim().split(/\s+/); if (p.length >= 2 && p.length <= 3) { const en = p.slice(1).concat(p[0]).join(' '); y = y.split(escapeHtml_(String(name).trim())).join(escapeHtml_(en)); } return y; };
    return { html: g(sig && sig.html), text: g(sig && sig.text) };
  }
  const T = [[/ügyvezető igazgató/gi, 'Managing Director'], [/ügyvezető/gi, 'Managing Director'], [/értékesítési vezető/gi, 'Head of Sales'], [/értékesítő/gi, 'Sales Manager'], [/termelési vezető/gi, 'Head of Production'], [/produkciós vezető/gi, 'Head of Production']];
  const f = x => { let y = String(x || '').replace(/Üdvözlettel,/g, 'Best regards,').replace(/Tel\.:/g, 'Phone:'); T.forEach(t => { y = y.replace(t[0], t[1]); }); const p = String(name || '').trim().split(/\s+/); if (p.length >= 2 && p.length <= 3) { const en = p.slice(1).concat(p[0]).join(' '); y = y.split(escapeHtml_(String(name).trim())).join(escapeHtml_(en)); } return y; };
  return { html: f(sig && sig.html), text: f(sig && sig.text) };
}
