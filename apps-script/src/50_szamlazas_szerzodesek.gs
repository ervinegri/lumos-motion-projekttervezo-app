/* ===================== SZÁMLÁZÁS (számlázz.hu Számla Agent) =====================
   Számla / díjbekérő kiállítása a projektből vagy a bevételi sorból, meglévő számla hozzárendelése,
   és a kifizetések követése: a számlázz.hu IPN-értesítése (doPost ?ipn=…) és lekérdezés (szSync).
   A kifizetés alapján a projekt / bevételi sor fizetési állapota magától frissül. Az Agent-kulcs: SZAMLAZZ_AGENT_KEY. */
const SZ_SETTINGS_PROPERTY = 'LUMOS_PM_SZ';
const SZ_KIND_LABEL_ = { szamla: 'Számla', dijbekero: 'Díjbekérő', eloleg: 'Foglalószámla', vegszamla: 'Végszámla', storno: 'Sztornó számla' };
const SZ_VATS = ['27', '18', '5', '0', 'AAM', 'TAM', 'EU', 'EUK', 'MAA', 'F.AFA', 'K.AFA', 'ÁKK', 'TEHK', 'HO', 'KBAET', 'EUFAD37', 'EUFADE', 'EUE'];
const SZ_PAYMETHODS = ['Átutalás', 'Készpénz', 'Bankkártya'];
function szSettings_() {
  let s = {}; try { s = JSON.parse(PropertiesService.getScriptProperties().getProperty(SZ_SETTINGS_PROPERTY) || '{}') || {}; } catch (e) { s = {}; }
  const due = Math.round(Number(s.dueDays));
  return { ipnToken: str_(s.ipnToken, 64), dueDays: isFinite(due) && due >= 0 && due <= 120 ? due : 8, vat: SZ_VATS.indexOf(String(s.vat)) >= 0 ? String(s.vat) : '27',
    unit: str_(s.unit, 20) || 'db', payMethod: SZ_PAYMETHODS.indexOf(s.payMethod) >= 0 ? s.payMethod : 'Átutalás',
    eInvoice: true,   /* mindig e-számla (2026-11-02: Ervin kérése) */ sendEmail: s.sendEmail !== false, comment: str_(s.comment, 500), lastSync: str_(s.lastSync, 30) };
}
function szSettingsView_() { const s = szSettings_(); s.hasKey = !!szamlazzKey_(); return s; }
function szStore_(s) { delete s.hasKey; PropertiesService.getScriptProperties().setProperty(SZ_SETTINGS_PROPERTY, JSON.stringify(s)); }
function szSaveSettings_(u, a) {
  a = a || {};
  const s = szSettings_();
  if (a.agentKey !== undefined && String(a.agentKey).trim()) {
    const k = String(a.agentKey).trim();
    if (!/^[A-Za-z0-9]{20,120}$/.test(k)) throw new Error('Az Agent-kulcs formátuma nem megfelelő (csak betűk és számok).');
    PropertiesService.getScriptProperties().setProperty(SZAMLAZZ_KEY_PROPERTY, k);
    logEvent_(u, 'Számlázás', '', 'Agent-kulcs beállítva');
  }
  if (a.dueDays !== undefined) { const n = Math.round(Number(a.dueDays)); if (!isFinite(n) || n < 0 || n > 120) throw new Error('A fizetési határidő 0–120 nap lehet.'); s.dueDays = n; }
  if (a.vat !== undefined) { if (SZ_VATS.indexOf(String(a.vat)) < 0) throw new Error('Ismeretlen ÁFA-kulcs.'); s.vat = String(a.vat); }
  if (a.unit !== undefined) s.unit = str_(a.unit, 20) || 'db';
  if (a.payMethod !== undefined) { if (SZ_PAYMETHODS.indexOf(a.payMethod) < 0) throw new Error('Ismeretlen fizetési mód.'); s.payMethod = a.payMethod; }
  if (a.eInvoice !== undefined) s.eInv2 = !!a.eInvoice;
  if (a.sendEmail !== undefined) s.sendEmail = !!a.sendEmail;
  if (a.comment !== undefined) s.comment = str_(a.comment, 500);
  if (!s.ipnToken || a.newIpnToken) s.ipnToken = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '').slice(0, 8);
  szStore_(s);
  return finData_();
}

/* --- kérés a számlázz.hu felé --- */
function szPost_(field, xml) {
  const payload = {}; payload[field] = Utilities.newBlob(xml, 'text/xml', 'request.xml');
  const res = UrlFetchApp.fetch(SZAMLAZZ_URL, { method: 'post', muteHttpExceptions: true, payload: payload });
  const h = {}; const raw = res.getAllHeaders ? res.getAllHeaders() : res.getHeaders();
  Object.keys(raw || {}).forEach(k => { h[k.toLowerCase()] = Array.isArray(raw[k]) ? raw[k][0] : raw[k]; });
  const dec = v => { try { return decodeURIComponent(String(v || '').replace(/\+/g, ' ')); } catch (e) { return String(v || ''); } };
  if (h.szlahu_error_code) throw new Error('számlázz.hu hiba (' + h.szlahu_error_code + '): ' + dec(h.szlahu_error));
  if (res.getResponseCode() !== 200) throw new Error('A számlázz.hu nem érhető el (HTTP ' + res.getResponseCode() + ').');
  return { headers: h, body: res.getContentText('UTF-8'), dec: dec };
}
const szXmlHead_ = (tag, dir) => '<?xml version="1.0" encoding="UTF-8"?><' + tag + ' xmlns="http://www.szamlazz.hu/' + tag + '" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.szamlazz.hu/' + tag + ' https://www.szamlazz.hu/szamla/docs/xsds/' + dir + '/' + tag + '.xsd">';
const szEl_ = (name, v) => v === undefined || v === null ? '' : '<' + name + '>' + xmlEsc_(v) + '</' + name + '>';
function szNeedKey_() { const k = szamlazzKey_(); if (!k) throw new Error('Nincs beállítva a számlázz.hu Agent-kulcs (Bevétel és kiadás → Beállítások → Számlázás).'); return k; }

/** Egy számla aktuális adatai a számlázz.hu-ból (összeg, határidő, kifizetések; kérésre a PDF base64-ben). */
function szQuery_(no, withPdf, order) {
  const key = szNeedKey_();
  const xml = szXmlHead_('xmlszamlaxml', 'agentxml') + szEl_('szamlaagentkulcs', key) + (no ? szEl_('szamlaszam', no) : '') + (!no && order ? szEl_('rendelesSzam', order) : '') + szEl_('pdf', withPdf ? 'true' : 'false') + '</xmlszamlaxml>';
  const r = szPost_('action-szamla_agent_xml', xml);
  return szParseQuery_(r.body, no, withPdf);
}
function szParseQuery_(body, no, withPdf) {
  const r = { body: body };
  let doc; try { doc = XmlService.parse(r.body).getRootElement(); } catch (e) { throw new Error('A számlázz.hu válasza nem értelmezhető: ' + r.body.slice(0, 200)); }
  if (xmlText_(doc, 'sikeres') === 'false' || xmlText_(doc, 'hibakod')) throw new Error('számlázz.hu: ' + (xmlText_(doc, 'hibauzenet') || xmlText_(doc, 'hibakod')));
  const alap = xmlFindAll_(doc, 'alap')[0] || doc, vevo = xmlFindAll_(doc, 'vevo')[0], tot = xmlFindAll_(doc, 'totalossz')[0];
  const nr = v => { const n = Number(String(v || '').replace(/\s/g, '').replace(',', '.')); return isFinite(n) ? Math.round(n) : 0; };
  let paid = 0, paidAt = '';
  xmlFindAll_(doc, 'kifizetes').forEach(k => { paid += nr(xmlText_(k, 'osszeg')); const d = xmlText_(k, 'datum'); if (d > paidAt) paidAt = d; });
  const out = { no: xmlText_(alap, 'szamlaszam') || no, tipus: xmlText_(alap, 'tipus'), date: xmlText_(alap, 'kelt').slice(0, 10), due: xmlText_(alap, 'fizh').slice(0, 10),
    payMethod: xmlText_(alap, 'fizmod'), buyer: vevo ? xmlText_(vevo, 'nev') : '', invNet: tot ? nr(xmlText_(tot, 'netto')) : 0, invGross: tot ? nr(xmlText_(tot, 'brutto')) : 0,
    invPaid: paid, paidAt: paidAt, fromDijbekero: xmlText_(alap, 'hivdijbekszam') };
  if (vevo) { out.buyerTax = xmlText_(vevo, 'adoszam'); out.buyerAddr = [xmlText_(vevo, 'irsz'), xmlText_(vevo, 'telepules')].filter(Boolean).join(' ') + (xmlText_(vevo, 'cim') ? ', ' + xmlText_(vevo, 'cim') : ''); out.buyerEmail = xmlText_(vevo, 'email'); }
  out.itemNames = xmlFindAll_(doc, 'tetel').map(t => xmlText_(t, 'nev') || xmlText_(t, 'megnevezes')).filter(Boolean);
  out.advReal = /^(true|1|igen)$/i.test(xmlText_(alap, 'elolegszamla'));   // valódi (végszámlán levonható) előlegszámla – a „SZÁMLA A … DÍJBEKÉRŐ ALAPJÁN” sima számla
  // típus felismerése: a számlázz.hu jelzői, a sorszám, végül a tételek szövege (foglaló / előleg / végszámla)
  const flag = t => /^(true|1|igen)$/i.test(xmlText_(alap, t)), names = xmlFindAll_(doc, 'tetel').map(t => xmlText_(t, 'megnevezes')).join(' ') + ' ' + xmlText_(alap, 'megjegyzes');
  out.kind = flag('dijbekero') || /^D-/i.test(out.no) || /^D/i.test(out.tipus) ? 'dijbekero' : flag('elolegszamla') || /^E/i.test(out.tipus) ? 'eloleg' : flag('vegszamla') ? 'vegszamla'
    : /végszámla/i.test(names) ? 'vegszamla' : /foglal[oó]|előleg/i.test(names) ? 'eloleg' : 'szamla';
  if (withPdf) { const p = doc.getChildren().find(c => c.getName() === 'pdf'); out.pdf = p ? String(p.getText() || '').replace(/\s/g, '') : ''; }
  return out;
}

/* --- fizetési állapot a számlák alapján --- */
const SZ_KINDS = ['szamla', 'dijbekero', 'eloleg', 'vegszamla'];
function szPayStatusFor_(list) {
  if (!list.length) return null;
  const fin = list.filter(x => x.kind === 'szamla' || x.kind === 'vegszamla' || !x.kind), adv = list.filter(x => x.kind === 'dijbekero' || x.kind === 'eloleg');
  const mPaid = x => x.kind === 'eloleg' && !!x.manual;   // kézi foglalószámla: a befizetés után készül
  const paidAll = l => l.length && l.every(x => mPaid(x) || (Number(x.invPaid) || 0) >= (Number(x.invGross) || 0) - 1 && (Number(x.invGross) || 0) > 0);
  const anyPaid = l => l.some(x => mPaid(x) || (Number(x.invPaid) || 0) > 0);
  if (fin.length) return paidAll(fin) ? 'teljes' : anyPaid(fin) || anyPaid(adv) ? 'eloleg' : 'var';
  return anyPaid(adv) ? 'eloleg' : 'var';
}
/** A megadott projektek / bevételi sorok fizetési állapotát a hozzájuk tartozó számlákból írja vissza (zárolás alatt hívandó). */
function szApplyPay_(targets) {
  const inv = readAll_('finInvoice');
  const seen = {};
  targets.forEach(t => {
    const key = (t.projectId ? 'p:' + t.projectId : 'i:' + t.incomeId); if (!t.projectId && !t.incomeId || seen[key]) return; seen[key] = 1;
    const li = inv.filter(x => t.projectId ? invHasProj_(x, t.projectId) : x.incomeId === t.incomeId);
    let st = szPayStatusFor_(li);
    if (st === 'eloleg' && t.projectId) {   // a foglaló/előleg a teljes összeget fedezi (pl. 100%-os foglaló) → kifizetve
      try { const pr = readAll_('projects').find(x => x.id === t.projectId), val = Number(pr && pr.quotePrice) || 0;
        // a fizetett díjbekérőből előlegszámla lesz – ugyanaz a befizetés kétszer ne számítson: a két csoport közül a nagyobb
        const pd = x => x.kind === 'eloleg' && x.manual ? (Number(x.invGross) || 0) : (Number(x.invPaid) || 0);
        const paid = Math.max(li.filter(x => x.kind === 'dijbekero').reduce((s2, x) => s2 + pd(x), 0), li.filter(x => x.kind === 'eloleg').reduce((s2, x) => s2 + pd(x), 0));
        const vx = li.find(x => (Number(x.invGross) || 0) > 0 && (Number(x.invNet) || 0) > 0), rt = vx ? Number(vx.invGross) / Number(vx.invNet) : 1.27;   // a bizonylat saját ÁFA-aránya (0% / AAM / EU-s ügyfélnél 1,0)
        if (val > 0 && paid >= Math.round(val * rt) - 5) st = 'teljes'; } catch (e) {}
    }
    if (!st) return;
    if (t.projectId) { let was = ''; try { const pp = readAll_('projects').find(x => x.id === t.projectId); was = String((pp && pp.payStatus) || ''); } catch (e) {}
      try { writeProjectPay_(t.projectId, st); } catch (e) {}
      if (st !== was && (st === 'teljes' || (st === 'eloleg' && was !== 'teljes'))) { salesNotify_(t.projectId, 'pay', st); try { const pp = readAll_('projects').find(x => x.id === t.projectId); if (pp) adminNtf_('payIn', '💰 Beérkezett kifizetés: ' + sval_(pp.name), (st === 'teljes' ? 'Kifizetve a teljes összeg.' : 'Beérkezett az előleg / díjbekérő.') + (pp.client ? '\nÜgyfél: ' + sval_(pp.client) : '') + '\n\n' + appUrl_() + '#p=' + pp.id); } catch (e) {} } }
    else { const sh = sheetFor_('finIncome'), row = findRow_(sh, t.incomeId); if (row) { const r = readRow_('finIncome', sh, row); if (r.payStatus !== st) { r.payStatus = st; putRow_('finIncome', sh, r, row); } } }
  });
  dataBump_();
}
/** Közös számla: a fő projekt mellett a további projektek (vesszővel elválasztva a projectIds oszlopban). */
function invHasProj_(x, pid) { return x.projectId === pid || String(x.projectIds || '').split(',').indexOf(pid) >= 0; }
function invTargets_(x) { const o = [{ projectId: x.projectId, incomeId: x.incomeId }]; String(x.projectIds || '').split(',').filter(String).forEach(id => o.push({ projectId: id, incomeId: '' })); return o; }
function szExtraProjects_(a, main) {
  const ids = (Array.isArray(a && a.projectIds) ? a.projectIds : String((a && a.projectIds) || '').split(',')).map(x => str_(x, 64)).filter(x => x && x !== main);
  const sh = sheetFor_('projects'), out = [];
  ids.forEach(id => { if (out.indexOf(id) < 0) { if (!findRow_(sh, id)) throw new Error('A közös számla egyik projektje nem található.'); out.push(id); } });
  return out.slice(0, 40).join(',');
}
/** Rendelésszám: a projekt azonosítója; ha a projekthez már van számla, sorszámmal (a számlázz.hu nem enged ismétlődő rendelésszámot). A díjbekérő a projekt azonosítóját kapja (a foglalószámla ez alapján található meg). */
/* A számlázz.hu-fiókban felvett bankszámlák (számlánként választható; ha nincs megadva, a számlázz.hu alapértelmezettje) – Ervin, 2026-12-10 */
/** Közösségi adószám országkóddal (Ervin, 2026-12-10): a számlázz.hu az előtag nélküli számot („0429063662”) nem fogadja el fordított adózásnál → „BE0429063662”. Görögország előtagja EL. */
function euVat_(tax, cc) { const t = String(tax || '').toUpperCase().replace(/[^A-Z0-9]/g, ''), p = String(cc || '').toUpperCase() === 'GR' ? 'EL' : String(cc || '').toUpperCase(); return /^[A-Z]{2}/.test(t) || !p ? t : p + t; }
/** Egy sorba írt cím szétbontása (Ervin, 2026-12-10): „Avenue Marnix 17, 1000 Brussels, Belgium” → irsz 1000, település Brussels, cím Avenue Marnix 17. Az ország (utolsó, szám nélküli rész) elmarad – a vevő országa külön mező. */
function addrSplit_(s) {
  let P = String(s || '').split(',').map(x => x.trim()).filter(Boolean); if (P.length < 2) return null;
  for (let i = P.length - 1; i >= 1; i--) {
    let m = /^(?:[A-Z]{1,2}[- ])?(\d{3,6}(?:[- ]?\d{2,4})?)\s+(\D.*)$/.exec(P[i]), zip = '', city = '';
    if (m) { zip = m[1]; city = m[2]; } else if ((m = /^(\D+?)\s+((?:[A-Z]{1,2}[- ])?\d{3,6})$/.exec(P[i]))) { city = m[1]; zip = m[2]; } else continue;
    const street = P.slice(0, i).join(', '); if (!street) return null;
    return { zip: zip.trim(), city: city.trim(), address: street };
  }
  const m0 = /^(\d{4})\s+(\D[^,]*)$/.exec(P[0]); return m0 ? { zip: m0[1], city: m0[2].trim(), address: P.slice(1).join(', ') } : null;   // magyar sorrend: „1136 Budapest, Tátra utca 20”
}
const SZ_BANKS_ = { binx: { bank: 'BinX', no: '30400001-00000000-48231646' }, otp: { bank: 'OTP Bank Nyrt., SWIFT: OTPVHUHB', no: 'HU10 1171 4006 2601 1093 0000 0000' } };
function szOrderNo_(tg, kind) {
  const base = tg.projectId || tg.incomeId;
  if (kind === 'dijbekero') return base;
  const n = readAll_('finInvoice').filter(x => (tg.projectId ? x.projectId === tg.projectId : x.incomeId === tg.incomeId) && x.kind !== 'dijbekero').length;
  return n ? base + '-' + (n + 1) : base;
}
function szTarget_(a) {
  const projectId = str_(a && a.projectId, 64), incomeId = str_(a && a.incomeId, 64);
  if (!projectId && !incomeId) throw new Error('Hiányzik, melyik projekthez vagy bevételhez tartozik a számla.');
  if (projectId && !findRow_(sheetFor_('projects'), projectId)) throw new Error('A projekt nem található.');
  if (!projectId && !findRow_(sheetFor_('finIncome'), incomeId)) throw new Error('A bevételi sor nem található.');
  return { projectId: projectId, incomeId: projectId ? '' : incomeId };
}

/* ── Ismétlésvédelem (2026-12-12; időkorlát nélkül, tartós tárolással – Ervin: „a pár perces időkorlátok nem okésak”) ──
   Egy kattintásra KÉT számla készült (E-LUMOS-2026-27 és -28): ugyanaz a kérés kétszer érkezett a háttérhez. Három, egymást kiegészítő védelem:
   1) kérésazonosító (_rid, a megerősítő ablak adja): ugyanaz a kérés soha nem fut le kétszer – a másodpéldány az első eredményét kapja,
      vagy ha az első még fut, „épp most készül”. Tartósan tárolva (Script Properties, zár alatt), nem gyorsítótárban: nem évül el, nem esik ki.
   2) a számlanyilvántartás: ha ugyanarra a projektre / bevételre, ugyanannak a vevőnek, ugyanazokkal a tételekkel már van ÉRVÉNYES
      (nem sztornózott) bizonylat, újat csak kifejezett megerősítéssel (force) állít ki – akármennyi idő telt el.
   3) futás közben / bizonytalan kimenetnél a tartalom is foglalt: amíg egy ugyanilyen bizonylat készül, a másik kérés nem indulhat el; ha a
      számlázz.hu-hoz elment a kérés, de a válasz elveszett (lehet, hogy elkészült), a foglalás megmarad, amíg meg nem erősíted (force) –
      előtte a számlázz.hu-ban kell ellenőrizni. Elakadt futás (a Google 6 percnél leállítja) is bizonytalannak számít, nem „elfelejtődik”. */
const SZ_RUN_MAX_MS_ = 7 * 60e3, SZ_RID_KEEP_ = 400;   // 7 perc: az Apps Script egy futása legfeljebb 6 percig tarthat; a kérésazonosítókból a legutóbbi 400 marad (darabszám, nem idő szerint)
let SZ_SENT_ = false, SZ_ISSUED_ = '';   // SZ_SENT_: a kérés elment a számlázz.hu-nak; SZ_ISSUED_: a számlázz.hu által már kiadott sorszám ebben a futásban (hiba esetén is tudjuk, hogy a bizonylat létrejött)
function szOnceKey_(s) { return sha256hex_(String(s)).slice(0, 40); }
function szOnceGet_(P, k) { try { const v = JSON.parse(P.getProperty(k) || 'null'); return v && v.st ? v : null; } catch (e) { return null; } }
function szOncePut_(P, k, st, no) { P.setProperty(k, JSON.stringify({ st: st, no: no || '', t: Date.now() })); }
function szOncePrune_(P) { try { const all = P.getProperties(), ks = Object.keys(all).filter(k => k.indexOf('szrid_') === 0); if (ks.length <= SZ_RID_KEEP_) return;
  ks.map(k => { let t = 0; try { const v = JSON.parse(all[k]); t = v.st === 'run' ? Infinity : Number(v.t) || 0; } catch (e) {} return { k: k, t: t }; }).sort((x, y) => x.t - y.t).slice(0, ks.length - SZ_RID_KEEP_).forEach(x => P.deleteProperty(x.k)); } catch (e) { Logger.log('szOncePrune: ' + e); } }
/** Állapot értelmezése: elakadt futás = bizonytalan. */
function szOnceState_(v) { return !v ? null : v.st === 'run' && Date.now() - Number(v.t || 0) > SZ_RUN_MAX_MS_ ? { st: 'bizonytalan', no: '' } : v; }
/** Egy bizonylatkészítő művelet futtatása ismétlésvédelemmel.
    sameSig: a tartalom azonosítója; existing(): a már meglévő érvényes bizonylat ugyanezzel a tartalommal (vagy null); dupOf(no): a már elkészült bizonylat eredménye (a másodpéldánynak). */
function szOnce_(a, sameSig, what, run, dupOf, existing) {
  const rid = str_(a && a._rid, 80), force = !!(a && a.force), kR = rid ? 'szrid_' + szOnceKey_(what + '|' + rid) : '', kS = sameSig ? 'szsame_' + szOnceKey_(what + '|' + sameSig) : '';
  /* ugyanaz a kérés: a korábbi eredmény */
  if (kR) { const v = szOnceState_(szOnceGet_(PropertiesService.getScriptProperties(), kR)); if (v && v.st === 'done' && dupOf) return dupOf(v.no); }
  /* érvényes bizonylat ugyanezzel a tartalommal – a számlanyilvántartás alapján, időkorlát nélkül */
  if (!force && existing) { const ex = existing(); if (ex) throw new Error('DUP_RECENT|' + ex.no + '|Ugyanez a ' + what + ' már ki van állítva: ' + ex.no + (ex.date ? ' (kelt: ' + String(ex.date).replace(/-/g, '. ') + '.)' : '') + ', és nincs sztornózva. Ha tényleg még egy kell, erősítsd meg.'); }
  const P = PropertiesService.getScriptProperties(), lock = LockService.getScriptLock(), own = !SC_.lock;
  if (own) lock.waitLock(30000);
  try {
    const r = kR ? szOnceState_(szOnceGet_(P, kR)) : null;
    if (r) { if (r.st === 'run') throw new Error('Ez a ' + what + ' épp most készül (ugyanaz a kérés kétszer érkezett) – nem indítom el újra. Várj pár másodpercet, és frissíts.');
      if (r.st === 'done' && dupOf) return dupOf(r.no);
      if (r.st === 'bizonytalan' && !force) throw new Error('DUP_RECENT|?|Ennél a kérésnél megszakadt a kapcsolat a számlázz.hu-val, ezért lehet, hogy a ' + what + ' elkészült. Nézd meg a számlázz.hu-ban, és csak akkor erősítsd meg, ha ott nincs meg.'); }
    const s0 = kS ? szOnceState_(szOnceGet_(P, kS)) : null;
    if (s0 && s0.st === 'run') throw new Error('Egy ugyanilyen ' + what + ' épp most készül – nem indítok még egyet. Várj pár másodpercet, és frissíts.');
    if (s0 && s0.st === 'bizonytalan' && !force) throw new Error('DUP_RECENT|?|Egy ugyanilyen ' + what + ' kiállításánál megszakadt a kapcsolat a számlázz.hu-val, ezért lehet, hogy elkészült. Nézd meg a számlázz.hu-ban, és csak akkor erősítsd meg, ha ott nincs meg.');
    if (kR) szOncePut_(P, kR, 'run'); if (kS) szOncePut_(P, kS, 'run');
  } finally { if (own) lock.releaseLock(); }
  SZ_ISSUED_ = ''; SZ_SENT_ = false;
  const fin = st => { try { if (kR) { if (st.rid) szOncePut_(P, kR, st.rid, st.no); else P.deleteProperty(kR); } if (kS) { if (st.same) szOncePut_(P, kS, st.same, st.no); else P.deleteProperty(kS); } } catch (e) { Logger.log('szOnce állapot: ' + e); } };
  try { const out = run(); fin({ rid: 'done', same: '', no: SZ_ISSUED_ || 'kész' }); szOncePrune_(P); return out; }   // siker: a bizonylat a nyilvántartásban van – a tartalom-foglalás feloldva (onnan véd tovább)
  catch (e) {
    const unsure = !SZ_ISSUED_ && SZ_SENT_ && !/számlázz\.hu hiba/.test(String(e && e.message));
    if (SZ_ISSUED_) fin({ rid: 'done', same: '', no: SZ_ISSUED_ });   // a számlázz.hu kiadta a sorszámot (a mentés hibázott): ugyanaz a kérés nem készít újat
    else if (unsure) fin({ rid: 'bizonytalan', same: 'bizonytalan', no: '' });   // elment, de nem tudjuk, elkészült-e: megerősítésig foglalt
    else fin({ rid: '', same: '', no: '' });   // elutasítva / el sem ment: újrapróbálható
    throw e;
  }
}

/** Bizonylat tartalmának azonosítója (a kérésből és a nyilvántartás sorából ugyanúgy számolva). */
function szItemsSig_(items) { return (Array.isArray(items) ? items : []).map(it => [String(it.name || '').trim().toLowerCase(), Number(String(it.qty).replace(',', '.')), Math.round(Number(String(it.price).replace(/\s/g, '').replace(',', '.'))), String(it.vat || '')]); }
function szInvSig_(projectId, incomeId, kind, buyer, items) { return JSON.stringify([projectId || '', incomeId || '', kind || 'szamla', String(buyer || '').trim().toLowerCase(), szItemsSig_(items)]); }
/** Számla vagy díjbekérő kiállítása. a: {projectId|incomeId, kind, buyer:{name,tax,zip,city,address,email}, items:[{name,qty,unit,price,vat}], fulfill, due, payMethod, comment, eInvoice, sendEmail, _rid, force} */
function szInvoice_(u, a) {
  a = a || {};
  const sig = szInvSig_(a.projectId, a.incomeId, SZ_KINDS.indexOf(a.kind) >= 0 ? a.kind : 'szamla', (a.buyer || {}).name, a.items);
  return szOnce_(a, sig, 'számla', () => szInvoiceRun_(u, a), no => {
    const row = readAll_('finInvoice').find(x => x.no === no);
    return Object.assign(finData_(), { invoice: row || { no: no }, mail: null, dup: true });
  }, () => readAll_('finInvoice').find(x => { let it = []; try { it = JSON.parse(x.items || '[]'); } catch (e) {} return szInvSig_(x.projectId, x.incomeId, x.kind, x.buyer, it) === sig; }) || null);
}
function szInvoiceRun_(u, a) {
  const key = szNeedKey_(), tg = szTarget_(a), set = szSettings_();
  const b = a.buyer || {}, kind = SZ_KINDS.indexOf(a.kind) >= 0 ? a.kind : 'szamla';
  const dijbekeroNo = kind === 'eloleg' ? str_(a.dijbekeroNo, 60) : '', elolegNo = kind === 'vegszamla' ? str_(a.elolegNo, 60) : '';
  const buyer = { name: str_(b.name, 200), tax: str_(b.tax, 20), zip: str_(b.zip, 10), city: str_(b.city, 80), address: str_(b.address, 200), email: str_(b.email, 300), country: String(b.country || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 2), countryName: str_(b.countryName, 60) };
  const frn = !!buyer.country && buyer.country !== 'HU', frnEU = frn && ['AT', 'BE', 'BG', 'CY', 'CZ', 'DE', 'DK', 'EE', 'GR', 'ES', 'FI', 'FR', 'HR', 'IE', 'IT', 'LT', 'LU', 'LV', 'MT', 'NL', 'PL', 'PT', 'RO', 'SE', 'SI', 'SK'].indexOf(buyer.country) >= 0;   /* külföldi vevő (Ervin, 2026-11-28) */
  if (buyer.name.length < 2) throw new Error('Add meg a vevő nevét.');
  if ((!buyer.zip || !buyer.city) && buyer.address) { const sp = addrSplit_(buyer.address); if (sp) { buyer.zip = buyer.zip || sp.zip; buyer.city = buyer.city || sp.city; buyer.address = sp.address; } }   // egy sorba írt (külföldi) cím: „Utca 17, 1000 Brussels, Belgium”
  if (!buyer.zip || !buyer.city || !buyer.address) throw new Error('Add meg a vevő teljes címét (irányítószám, település, cím).');
  if (buyer.email && !buyer.email.split(/[,;]\s*/).every(e => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e))) throw new Error('Hibás e-mail-cím a vevőnél.');
  const items = (Array.isArray(a.items) ? a.items : []).slice(0, 30).map(it => {
    const qty = Number(String(it.qty).replace(',', '.')), price = Math.round(Number(String(it.price).replace(/\s/g, '').replace(',', '.'))), vat = String(it.vat || set.vat);
    if (str_(it.name, 300).length < 2) throw new Error('Minden tételnek adj megnevezést.');
    if (!isFinite(qty) || qty <= 0) throw new Error('Hibás mennyiség: ' + it.name);
    if (!isFinite(price)) throw new Error('Hibás egységár: ' + it.name);
    if (SZ_VATS.indexOf(vat) < 0) throw new Error('Ismeretlen ÁFA-kulcs: ' + vat);
    const net = Math.round(price * qty), rate = /^\d+$/.test(vat) ? Number(vat) : 0, vatAmt = Math.round(net * rate / 100);
    return { name: str_(it.name, 300), qty: qty, unit: str_(it.unit, 20) || set.unit, price: price, vat: vat, net: net, vatAmt: vatAmt, gross: net + vatAmt, note: str_(it.note, 300) };
  });
  if (!items.length) throw new Error('Adj meg legalább egy tételt.');
  const today = today_(), fulfill = iso_(a.fulfill) || today, due = iso_(a.due) || today;
  const payMethod = SZ_PAYMETHODS.indexOf(a.payMethod) >= 0 ? a.payMethod : set.payMethod;
  const eInvoice = true,   // mindig e-számla
    sendEmail = mailOn_('invoice') && !!buyer.email && (a.sendEmail === undefined ? set.sendEmail : !!a.sendEmail);
  const viaSz = sendEmail && (a.mailSz === true || a.mailVia === 'szamlazz'), ownMail = sendEmail && (a.mailLumos !== undefined ? !!a.mailLumos : a.mailVia !== 'szamlazz');   // ki küldi: a számlázz.hu, vagy mi a Lumos címéről (PDF melléklettel)   // kikapcsolt e-mailnél a számlázz.hu sem küldi ki
  const taxDigits = buyer.tax.replace(/\D/g, '');
  const xml = szXmlHead_('xmlszamla', 'agent')
    + '<beallitasok>' + szEl_('szamlaagentkulcs', key) + szEl_('eszamla', eInvoice ? 'true' : 'false') + szEl_('szamlaLetoltes', ownMail ? 'true' : 'false') + szEl_('valaszVerzio', '2') + '</beallitasok>'
    + '<fejlec>' + szEl_('keltDatum', today) + szEl_('teljesitesDatum', fulfill) + szEl_('fizetesiHataridoDatum', due) + szEl_('fizmod', payMethod) + szEl_('penznem', 'Ft')
    + szEl_('szamlaNyelve', frn ? 'en' : 'hu') + szEl_('megjegyzes', szPayNote_((str_(a.po, 60) ? 'PO / Job Number: ' + str_(a.po, 60) + '\n' : '') + str_(a.comment, 1000), payMethod, frn)) + szEl_('arfolyamBank', '') + szEl_('arfolyam', '0') + (kind === 'dijbekero' ? szEl_('rendelesSzam', szOrderNo_(tg, kind)) : '')   /* a belső azonosító („Order number: 001c…”) ne kerüljön a számlára (Ervin, 2026-12-10); csak a díjbekérőn marad – arról készíti a számlázz.hu a foglalószámlát, és ezzel találjuk meg */
    + (dijbekeroNo ? szEl_('dijbekeroSzamlaszam', dijbekeroNo) : '') + szEl_('elolegszamla', kind === 'eloleg' ? 'true' : 'false') + szEl_('vegszamla', kind === 'vegszamla' ? 'true' : 'false')
    + (elolegNo ? szEl_('elolegSzamlaszam', elolegNo) : '') + szEl_('dijbekero', kind === 'dijbekero' ? 'true' : 'false') + (a.paid ? szEl_('fizetve', 'true') : '') + '</fejlec>'
    + '<elado>' + (SZ_BANKS_[a.bank] ? szEl_('bank', SZ_BANKS_[a.bank].bank) + szEl_('bankszamlaszam', SZ_BANKS_[a.bank].no) : '') + szEl_('emailReplyto', /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(u && u.email || '')) ? u.email : 'ervin.egri@lumosmotion.com') + '</elado>'   // a számlázz.hu kötelezően kéri az <elado> elemet; a vevő válasza hozzánk jön
    + '<vevo>' + szEl_('nev', buyer.name) + szEl_('irsz', buyer.zip) + szEl_('telepules', buyer.city) + szEl_('cim', buyer.address)
    + (buyer.email ? szEl_('email', buyer.email) : '') + szEl_('sendEmail', viaSz ? 'true' : 'false')   // a számlázz.hu nem küldi: a Lumos címéről megy (PDF melléklettel)
   
    + (frn ? (buyer.countryName ? szEl_('orszag', buyer.countryName) : '') + szEl_('adoalany', '7') + (frnEU && buyer.tax ? szEl_('adoszamEU', euVat_(buyer.tax, buyer.country)) : '')   // külföldi adóalany: közösségi adószám, ország
      : szEl_('adoalany', taxDigits.length >= 11 ? '1' : '-1') + (taxDigits.length >= 11 ? szEl_('adoszam', taxDigits.slice(0, 8) + '-' + taxDigits[8] + '-' + taxDigits.slice(9, 11)) : '')) + '</vevo>'
    + '<tetelek>' + items.map(it => '<tetel>' + szEl_('megnevezes', it.name) + szEl_('mennyiseg', String(it.qty)) + szEl_('mennyisegiEgyseg', it.unit) + szEl_('nettoEgysegar', String(it.price))
      + szEl_('afakulcs', it.vat) + szEl_('nettoErtek', String(it.net)) + szEl_('afaErtek', String(it.vatAmt)) + szEl_('bruttoErtek', String(it.gross)) + (it.note ? szEl_('megjegyzes', it.note) : '') + '</tetel>').join('') + '</tetelek>'
    + '</xmlszamla>';
  SZ_SENT_ = true;
  const r = szPost_('action-xmlagentxmlfile', xml);
  let pdfB64 = '';
  let no = r.dec(r.headers.szlahu_szamlaszam); if (no) SZ_ISSUED_ = no;
  let gross = Number(r.headers.szlahu_bruttovegosszeg) || 0, net = Number(r.headers.szlahu_nettovegosszeg) || 0, open = null, url = r.dec(r.headers.szlahu_vevoifiokurl);
  try {
    const doc = XmlService.parse(r.body).getRootElement();
    if (xmlText_(doc, 'sikeres') === 'false') throw new Error('számlázz.hu hiba (' + xmlText_(doc, 'hibakod') + '): ' + xmlText_(doc, 'hibauzenet'));
    no = xmlText_(doc, 'szamlaszam') || no; gross = Number(xmlText_(doc, 'szamlabrutto')) || gross; net = Number(xmlText_(doc, 'szamlanetto')) || net;
    pdfB64 = String(xmlText_(doc, 'pdf') || '').replace(/\s+/g, '');
    const k = xmlText_(doc, 'kintlevoseg'); if (k !== '') open = Number(k); url = r.dec(xmlText_(doc, 'vevoifiokurl')) || url;
  } catch (e) { if (/számlázz\.hu hiba/.test(String(e.message))) throw e; }
  if (!no) throw new Error('A számlázz.hu nem adott vissza számlaszámot: ' + r.body.slice(0, 200));
  SZ_ISSUED_ = no;
  const row = { id: Utilities.getUuid(), no: no, kind: kind, advType: kind === 'eloleg' ? 'elolegszamla' : '', projectId: tg.projectId, incomeId: tg.incomeId, buyer: buyer.name, date: today, due: due,
    invNet: Math.round(net) || items.reduce((s, x) => s + x.net, 0), invGross: Math.round(gross) || items.reduce((s, x) => s + x.gross, 0), invPaid: 0, paidAt: '', payMethod: payMethod,
    createdAt: now_(), createdBy: u.name, checkedAt: now_(), note: url ? 'Vevői fiók: ' + url : '',
    items: JSON.stringify(items.map(x => ({ name: x.name, qty: x.qty, unit: x.unit, price: x.price, vat: x.vat }))), ref: dijbekeroNo || elolegNo,
    projectIds: tg.projectId ? szExtraProjects_(a, tg.projectId) : '', tigId: str_(a.tigId, 64) };
  if (open !== null && isFinite(open)) row.invPaid = Math.max(0, row.invGross - Math.round(open));
  if (a.paid && !row.invPaid) { row.invPaid = row.invGross; row.paidAt = today; }
  withLock_(() => { putRow_('finInvoice', sheetFor_('finInvoice'), row, 0); szApplyPay_(invTargets_(row)); if (row.tigId) tigMark_(row.tigId, { status: 'szamlazva', invoiceNo: no }); dbFlush_(); });
  logEvent_(u, 'Számlázás', buyer.name, SZ_KIND_LABEL_[kind] + ' kiállítva: ' + no);
  let mail = null;
  if (ownMail) { try { mail = szInvoiceMail_(u, { no: no, kind: kind, buyer: buyer, due: due, gross: row.invGross, net: row.invNet, payMethod: payMethod, projectId: tg.projectId, lang: a.mailLang === 'en' ? 'en' : '', pdfB64: pdfB64, subject: str_(a.mailSubject, 200).trim(), text: str_(a.mailText, 4000).trim() }); logEvent_(u, 'Számlázás', buyer.name, SZ_KIND_LABEL_[kind] + ' e-mailben elküldve (Lumos címéről): ' + no + ' → ' + buyer.email); }
    catch (e) { mail = { ok: false, error: String(e && e.message || e) }; Logger.log('Számla-levél hiba: ' + e); } }
  return Object.assign(finData_(), { invoice: row, mail: mail });
}

/** Meglévő (a számlázz.hu-ban kiállított) számla hozzárendelése egy projekthez / bevételi sorhoz. */
function szLink_(u, a) {
  const tg = szTarget_(a), no = str_(a && a.no, 60);
  if (!no) throw new Error('Add meg a számlaszámot.');
  const ex = readAll_('finInvoice').find(x => x.no === no);
  if (ex) {   // már hozzá van rendelve: ha projekthez, közös számlává bővítjük ezzel a projekttel (és a bejelöltekkel)
    if (!tg.projectId || !ex.projectId) throw new Error('Ez a számla már hozzá van rendelve egy bevételi sorhoz.');
    let added = [];
    withLock_(() => { const sh = sheetFor_('finInvoice'), row = findRow_(sh, ex.id), r = readRow_('finInvoice', sh, row);
      const ids = String(r.projectIds || '').split(',').filter(String);
      [tg.projectId].concat(szExtraProjects_(a, r.projectId).split(',').filter(String)).forEach(id => { if (id && id !== r.projectId && ids.indexOf(id) < 0) { ids.push(id); added.push(id); } });
      r.projectIds = ids.join(',');
      // ugyanehhez a projekthez újra hozzárendelve, másik helyről (Díjbekérő / Végszámla kártya): a helyét is igazítjuk
      if (a.slot === 'dijbekero' || a.slot === 'eloleg') { if (r.kind === 'szamla' || r.kind === 'vegszamla') r.kind = 'eloleg'; }
      else if (a.slot === 'vegszamla' || a.slot === 'szamla') { if (r.kind === 'eloleg') r.kind = 'vegszamla'; }
      putRow_('finInvoice', sh, r, row); szApplyPay_(invTargets_(r)); dbFlush_(); Object.assign(ex, r); });
    logEvent_(u, 'Számlázás', ex.buyer, 'Közös számla bővítve: ' + no + (added.length ? ' (+' + added.length + ' projekt)' : ''));
    return Object.assign(finData_(), { invoice: ex, extended: added.length, mail: szLinkMail_(u, a, ex, null) });
  }
  const q = szQuery_(no, false);
  let kind = SZ_KINDS.indexOf(a.kind) >= 0 ? a.kind : q.kind || 'szamla';
  const advSlot = a.slot === 'dijbekero' || a.slot === 'eloleg';
  if (kind === 'szamla' && advSlot) kind = 'eloleg';   // a Díjbekérő helyére tett rendes számla = előre kiállított (foglaló)számla
  if (kind === 'szamla' && !advSlot && tg.projectId && readAll_('finInvoice').some(x => invHasProj_(x, tg.projectId) && (x.kind === 'eloleg' || x.kind === 'dijbekero'))) kind = 'vegszamla';   // foglaló után a sima számla a végszámla
  const row = { id: Utilities.getUuid(), no: q.no, kind: kind, advType: kind === 'eloleg' ? (q.advReal ? 'elolegszamla' : 'szamla') : '', ref: kind === 'eloleg' && q.fromDijbekero ? q.fromDijbekero : '', projectId: tg.projectId, incomeId: tg.incomeId, buyer: q.buyer, date: q.date, due: q.due,
    invNet: q.invNet, invGross: q.invGross, invPaid: q.invPaid, paidAt: q.paidAt, payMethod: q.payMethod, createdAt: now_(), createdBy: u.name, checkedAt: now_(), note: '',
    projectIds: tg.projectId ? szExtraProjects_(a, tg.projectId) : '', tigId: str_(a && a.tigId, 64) };
  withLock_(() => { putRow_('finInvoice', sheetFor_('finInvoice'), row, 0); szApplyPay_(invTargets_(row)); if (row.tigId) tigMark_(row.tigId, { status: 'szamlazva', invoiceNo: row.no }); dbFlush_(); });
  logEvent_(u, 'Számlázás', q.buyer, 'Számla hozzárendelve: ' + q.no);
  return Object.assign(finData_(), { invoice: row, mail: szLinkMail_(u, a, Object.assign({ buyer: q.buyer }, row), null) });
}
/** Meglévő / kézi bizonylat elküldése a vevőnek a Lumos címéről (csatolt PDF-fel) – pl. az Egri Ervin E.V. számlája, amit a számlázz.hu nem küldhet.
    a.mailTo: címzett(ek), vesszővel; pdfB64: a feltöltött PDF (különben a számlázz.hu-ból kérjük le). Hiba esetén a rögzítés megmarad, a választ jelzi. */
function szLinkMail_(u, a, inv, pdfB64) {
  const to = str_(a && a.mailTo, 300).split(/[,;\s]+/).map(x => x.trim()).filter(x => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x));
  if (!to.length) return null;
  try {
    const r = szInvoiceMail_(u, { no: inv.no, kind: inv.kind, buyer: { email: to.join(',') }, due: inv.due, gross: inv.invGross, net: inv.invNet, payMethod: inv.payMethod || '', projectId: inv.projectId || (a && a.projectId) || '', pdfB64: pdfB64 || '' });
    logEvent_(u, 'Számlázás', inv.buyer || '', (SZ_KIND_LABEL_[inv.kind] || 'Számla') + ' e-mailben elküldve (Lumos címéről): ' + inv.no + ' → ' + to.join(', '));
    return r;
  } catch (e) { Logger.log('Számla-levél hiba: ' + e); return { ok: false, error: String(e && e.message || e) }; }
}
/** Kézi bizonylat (pl. az Egri Ervin E.V. által, nem az összekötött számlázz.hu-fiókból kiállított): rögzítés vagy (id-vel) a kifizetés módosítása.
    a: {projectId|incomeId, projectIds, no, kind, issuer, date, due, invNet, invGross, paid, paidAt, b64, name, mime} */
function szManual_(u, a) {
  a = a || {};
  let proofUrl = '';
  if (a.id && a.paid) {   /* Egri Ervin E.V. számlája: a kifizetéshez a banki tranzakció igazolása kell (a könyveléshez) – a Drive-ba, az ügyfél „Számlák / év / Banki igazolások” mappájába */
    const r1 = readAll_('finInvoice').find(x => x.id === str_(a.id, 64));
    if (r1 && r1.issuer === 'ev' && !r1.payProof) {
      if (!a.b64) throw new Error('Egri Ervin E.V. számlájánál töltsd fel a banki tranzakció igazolását (PDF vagy kép).');
      const b64 = String(a.b64); if (b64.length > 41 * 1024 * 1024) throw new Error('A fájl legfeljebb 30 MB lehet.');
      const mime = /^[\w.+-]+\/[\w.+-]+$/.test(String(a.mime || '')) ? String(a.mime) : 'application/pdf';
      const pid = r1.projectId, p0 = pid ? readRow_('projects', sheetFor_('projects'), findRow_(sheetFor_('projects'), pid)) : null;
      const cf = p0 && p0.client ? clientFolder_(p0.client) : null, year = String(iso_(a.paidAt) || today_()).slice(0, 4), ext = (/\.[a-z0-9]{2,5}$/i.exec(String(a.name || '')) || ['.pdf'])[0];
      const folder = cf ? folderPath_(cf, 'Számlák/' + year + '/Banki igazolások', {}) : pid ? DriveApp.getFolderById(createProjectFolder_(u, { id: pid }).folderId) : null;
      if (!folder) throw new Error('Nem található mappa az igazolásnak (a bizonylat nincs projekthez kötve).');
      const f = folder.createFile(Utilities.newBlob(Utilities.base64Decode(b64), mime, uniqueName_(folder, String(r1.no || 'szamla').replace(/[\\/:*?"<>|]+/g, '-') + ' – fizetési igazolás' + ext)));
      proofUrl = f.getUrl();
    }
  }
  if (a.id && a.paid) {   /* számlázz.hu-s bizonylat: a kifizetést ott is rögzítjük (jóváírás), és csak siker esetén jelöljük nálunk */
    const r0 = readAll_('finInvoice').find(x => x.id === str_(a.id, 64)), rest = r0 ? Math.round((Number(r0.invGross) || 0) - (Number(r0.invPaid) || 0)) : 0;
    if (r0 && !r0.manual && r0.no && rest > 0) szCredit_(r0.no, iso_(a.paidAt) || today_(), rest, r0.payMethod);
  }
  if (a.id) {
    withLock_(() => { const sh = sheetFor_('finInvoice'), row = findRow_(sh, str_(a.id, 64)); if (!row) throw new Error('A bizonylat nem található.'); const r = readRow_('finInvoice', sh, row);
      if (proofUrl) r.payProof = proofUrl;
      if (!r.manual && !a.paid) r.checkedAt = '';   // számlázz.hu-s számla: visszavonásnál a következő frissítés újra lekérdezi
      r.invPaid = a.paid ? r.invGross : 0; r.paidAt = a.paid ? (iso_(a.paidAt) || today_()) : ''; r.checkedAt = now_(); putRow_('finInvoice', sh, r, row); szApplyPay_(invTargets_(r)); dbFlush_();
      logEvent_(u, 'Számlázás', r.buyer, 'Kézi bizonylat ' + r.no + (a.paid ? ' kifizetve' : ' – kifizetés visszavonva')); });
    return finData_();
  }
  const tg = szTarget_(a), no = str_(a.no, 60);
  if (!no) throw new Error('Add meg a bizonylatszámot.');
  { const ex = readAll_('finInvoice').find(x => x.no === no);
    if (ex) {   /* már rögzítve (pl. a másik projekthez): közös számla lesz – ehhez a projekthez is hozzárendeljük (Ervin, 2026-11-29) */
      if (!tg.projectId || !ex.projectId) throw new Error('Ez a bizonylatszám már szerepel (egy bevételi sornál).');
      let added = 0;
      withLock_(() => { const sh = sheetFor_('finInvoice'), row = findRow_(sh, ex.id), r = readRow_('finInvoice', sh, row), ids = String(r.projectIds || '').split(',').filter(String);
        [tg.projectId].concat(szExtraProjects_(a, r.projectId).split(',').filter(String)).forEach(id => { if (id && id !== r.projectId && ids.indexOf(id) < 0) { ids.push(id); added++; } });
        r.projectIds = ids.join(','); putRow_('finInvoice', sh, r, row); szApplyPay_(invTargets_(r)); dbFlush_(); Object.assign(ex, r); });
      logEvent_(u, 'Számlázás', ex.buyer, 'Közös számla bővítve: ' + no + (added ? ' (+' + added + ' projekt)' : ''));
      return Object.assign(finData_(), { invoice: ex, extended: added }); } }
  const money = v => Math.round(Number(String(v == null ? '' : v).replace(/\s/g, '').replace(',', '.'))) || 0;
  const net = money(a.invNet), gross = money(a.invGross) || net;
  if (!net) throw new Error('Add meg a nettó összeget.');
  let fileUrl = '';
  if (a.b64) {
    const b64 = String(a.b64); if (b64.length > 41 * 1024 * 1024) throw new Error('A fájl legfeljebb 30 MB lehet.');
    const mime = /^[\w.+-]+\/[\w.+-]+$/.test(String(a.mime || '')) ? String(a.mime) : 'application/pdf';
    const p0 = tg.projectId ? readRow_('projects', sheetFor_('projects'), findRow_(sheetFor_('projects'), tg.projectId)) : null;
    const cf = p0 && p0.client ? clientFolder_(p0.client) : null, year = String(iso_(a.date) || today_()).slice(0, 4), ext = (/\.[a-z0-9]{2,5}$/i.exec(String(a.name || '')) || ['.pdf'])[0];
    const folder = cf ? folderPath_(cf, 'Számlák/' + year, {}) : DriveApp.getFolderById(createProjectFolder_(u, { id: tg.projectId }).folderId);
    const f = folder.createFile(Utilities.newBlob(Utilities.base64Decode(b64), mime, uniqueName_(folder, no.replace(/[\\/:*?"<>|]+/g, '-') + ext)));
    fileUrl = f.getUrl();
  }
  const kind0 = SZ_KINDS.indexOf(a.kind) >= 0 ? a.kind : 'szamla', paid = kind0 === 'eloleg' || !!a.paid, today = today_();
  const row = { id: Utilities.getUuid(), no: no, kind: SZ_KINDS.indexOf(a.kind) >= 0 ? a.kind : 'szamla', projectId: tg.projectId, incomeId: tg.incomeId, buyer: str_(a.buyer, 200), date: iso_(a.date) || today, due: iso_(a.due) || '',
    invNet: net, invGross: gross, invPaid: paid ? gross : 0, paidAt: paid ? (iso_(a.paidAt) || iso_(a.date) || today) : '', payMethod: str_(a.payMethod, 40), createdAt: now_(), createdBy: u.name, checkedAt: now_(), note: str_(a.note, 500), items: '', ref: '',
    projectIds: tg.projectId ? szExtraProjects_(a, tg.projectId) : '', tigId: '', manual: '1', issuer: a.issuer === 'kft' ? 'kft' : 'ev', fileUrl: fileUrl };
  withLock_(() => { putRow_('finInvoice', sheetFor_('finInvoice'), row, 0); szApplyPay_(invTargets_(row)); dbFlush_(); });
  logEvent_(u, 'Számlázás', row.buyer, 'Kézi bizonylat rögzítve: ' + no + (row.issuer === 'ev' ? ' (Egri Ervin E.V.)' : ''));
  return Object.assign(finData_(), { invoice: row, mail: szLinkMail_(u, a, row, a.b64 && /pdf/i.test(String(a.mime || 'application/pdf')) ? String(a.b64) : null) });
}
/** Egri Ervin E.V. – a már kifizetett számlák banki igazolásainak automatikus összegyűjtése (önjavítás):
 *  a Drive-ban keresi azt a PDF-et (pl. az OTP „transaction….pdf” értesítőjét), amelynek közleményében a számla sorszáma szerepel,
 *  és átmásolja az ügyfél „Számlák / év / Banki igazolások” mappájába; a másolat linkje a számla igazolása lesz.
 *  Az eredeti fájl a helyén marad. Egy hívás legfeljebb 10 számlát dolgoz fel. */
function szProofAuto_(u) {
  const todo = readAll_('finInvoice').filter(x => x.issuer === 'ev' && !x.payProof && x.no && Number(x.invPaid) > 0 && x.projectId).slice(0, 10);
  const done = [], miss = [];
  todo.forEach(x => {
    try {
      const no = String(x.no).replace(/["'\\]/g, ''), it = DriveApp.searchFiles('fullText contains "' + no + '" and mimeType = "application/pdf" and trashed = false');
      let src = null; while (it.hasNext()) { const f = it.next(); if (/fizetési igazolás/i.test(f.getName())) continue; if (!src || /^transaction/i.test(f.getName())) src = f; }
      if (!src) { miss.push(x.no); return; }
      const p0 = readRow_('projects', sheetFor_('projects'), findRow_(sheetFor_('projects'), x.projectId)), cf = p0 && p0.client ? clientFolder_(p0.client) : null;
      if (!cf) { miss.push(x.no); return; }
      const folder = folderPath_(cf, 'Számlák/' + String(x.paidAt || x.date || today_()).slice(0, 4) + '/Banki igazolások', {});
      const cp = src.makeCopy(uniqueName_(folder, String(x.no).replace(/[\\/:*?"<>|]+/g, '-') + ' – fizetési igazolás.pdf'), folder);
      withLock_(() => { const sh = sheetFor_('finInvoice'), row = findRow_(sh, x.id); if (!row) return; const r = readRow_('finInvoice', sh, row); if (r.payProof) return; r.payProof = cp.getUrl(); putRow_('finInvoice', sh, r, row); dbFlush_(); });
      done.push(x.no);
    } catch (e) { miss.push(x.no); }
  });
  if (done.length) logEvent_(u, 'Számlázás', 'Egri Ervin E.V.', 'Banki igazolások csatolva: ' + done.join(', '));
  return Object.assign(finData_(), { proofDone: done, proofMiss: miss });
}
/** Több meglévő számla hozzárendelése egyszerre (import): a: {items:[{projectId|incomeId, projectIds, no, kind}]} – kb. 20 mp-ig dolgozik, a többit a felület újra elküldi. */
function szLinkBatch_(u, a) {
  const items = (Array.isArray(a && a.items) ? a.items : []).slice(0, 60), started = Date.now(), have = {}, rows = [], done = [], errors = [];
  readAll_('finInvoice').forEach(x => { have[x.no] = 1; });
  items.forEach(it => {
    const no = str_(it && it.no, 60); if (!no) return;
    if (Date.now() - started > 20000) return;
    if (have[no]) { done.push(no); return; }
    try { const tg = szTarget_(it), q = szQuery_(no, false);
      rows.push({ id: Utilities.getUuid(), no: q.no || no, kind: SZ_KINDS.indexOf(it.kind) >= 0 ? it.kind : q.kind || 'szamla', projectId: tg.projectId, incomeId: tg.incomeId, buyer: q.buyer, date: q.date, due: q.due,
        invNet: q.invNet, invGross: q.invGross, invPaid: q.invPaid, paidAt: q.paidAt, payMethod: q.payMethod, createdAt: now_(), createdBy: u.name + ' (import)', checkedAt: now_(), note: 'Importálva', items: '', ref: '',
        projectIds: tg.projectId ? szExtraProjects_(it, tg.projectId) : '', tigId: '' });
      have[no] = 1; done.push(no);
    } catch (e) { errors.push(no + ': ' + e.message); done.push(no); }
  });
  if (rows.length) withLock_(() => { const sh = sheetFor_('finInvoice'); rows.forEach(r => putRow_('finInvoice', sh, r, 0)); szApplyPay_([].concat.apply([], rows.map(invTargets_))); dbFlush_(); });
  if (rows.length) logEvent_(u, 'Számlázás', '', 'Számlák importálva: ' + rows.map(r => r.no).join(', '));
  return Object.assign(finData_(), { batch: { done: done, linked: rows.map(r => r.no), errors: errors } });
}
/** Számla előnézete a hozzárendelés előtt: vevő, kelt, összeg (a számlázz.hu-tól). Rövidített számot is megpróbál (pl. LUMOS-26-75 → LUMOS-2026-75). */
/** Számla keresése vevő (cégnév) szerint. A számlázz.hu Agent nem listáz, ezért a számlaszámokat sorban lekérdezzük
    (idei és tavalyi év), és a vevőket egy tárolt jegyzékbe gyűjtjük – csak az első keresés lassú, utána csak az új számlák jönnek.
    a: {q, prefix} → {items:[{no,buyer,date,invNet,invGross,paid,linked}], partial, indexed} */
function szSearch_(u, a) {
  szNeedKey_();
  const q = String(a && a.q || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
  const prefix = (str_(a && a.prefix, 20) || 'LUMOS').toUpperCase().replace(/[^A-Z0-9]/g, '');
  let idx = {}; try { idx = JSON.parse(bigGet_('SZ_INDEX') || '{}'); } catch (e) { idx = {}; }
  if (idx.p !== prefix) idx = { p: prefix, it: {}, max: {} };
  const started = Date.now(), y0 = Number(today_().slice(0, 4));
  let partial = false, changed = false;
  if (a && a.cached) return { index: idx.it, partial: !idx.full, at: idx.at || 0 };   // csak a tárolt jegyzék (azonnal)
  const key = szNeedKey_(), B = 20;
  const req = no => { const payload = {}; payload['action-szamla_agent_xml'] = Utilities.newBlob(szXmlHead_('xmlszamlaxml', 'agentxml') + szEl_('szamlaagentkulcs', key) + szEl_('szamlaszam', no) + szEl_('pdf', 'false') + '</xmlszamlaxml>', 'text/xml', 'request.xml');
    return { url: SZAMLAZZ_URL, method: 'post', muteHttpExceptions: true, payload: payload }; };
  [y0, y0 - 1].forEach(y => {   // párhuzamos lekérdezés (20 számla egyszerre)
    let n = (idx.max[y] || 0) + 1, miss = 0;
    while (miss < 3) {
      if (Date.now() - started > 20000) { partial = true; break; }
      const nos = []; for (let i = 0; i < B; i++) nos.push(prefix + '-' + y + '-' + (n + i));
      let res; try { res = UrlFetchApp.fetchAll(nos.map(req)); } catch (e) { partial = true; break; }
      for (let i = 0; i < nos.length; i++) {
        const h = res[i].getAllHeaders ? res[i].getAllHeaders() : res[i].getHeaders(), err = Object.keys(h || {}).some(k => k.toLowerCase() === 'szlahu_error_code');
        let r = null; if (!err && res[i].getResponseCode() === 200) { try { r = szParseQuery_(res[i].getContentText('UTF-8'), nos[i], false); } catch (e) { r = null; } }
        if (r) { idx.it[r.no || nos[i]] = [r.buyer, r.date, r.invNet, r.invGross, r.invPaid]; idx.max[y] = n + i; miss = 0; changed = true; }
        else if (++miss >= 3) break;
      }
      n += B;
    }
  });
  idx.full = !partial; idx.at = Date.now();
  try { bigPut_('SZ_INDEX', JSON.stringify(idx)); } catch (e) { }
  if (a && a.all) return { index: idx.it, partial: partial, at: idx.at };   // a teljes jegyzék: a kereső a böngészőben szűr (azonnali)
  const norm = v => String(v || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const linked = readAll_('finInvoice'), words = q.split(/\s+/).filter(Boolean);
  const items = Object.keys(idx.it).map(no => { const v = idx.it[no]; return { no: no, buyer: v[0], date: v[1], invNet: v[2], invGross: v[3], invPaid: v[4] }; })
    .filter(x => words.length && words.every(w => norm(x.buyer).indexOf(w) >= 0 || norm(x.no).indexOf(w) >= 0))
    .sort((x, y) => String(y.date).localeCompare(String(x.date))).slice(0, 15)
    .map(x => { const l = linked.find(z => z.no === x.no); return Object.assign(x, { linked: l ? invTargets_(l).map(t => t.projectId || t.incomeId) : [] }); });
  return { items: items, partial: partial, indexed: Object.keys(idx.it).length };
}
function szPeek_(u, a) {
  const raw = str_(a && a.no, 60).toUpperCase().replace(/\s+/g, ''), y = today_().slice(0, 4), tries = [raw];
  let m = /^([A-Z]+)-(\d{2})-(\d+)$/.exec(raw); if (m) tries.push(m[1] + '-20' + m[2] + '-' + m[3]);
  m = /^([A-Z]+)-(\d{1,4})$/.exec(raw); if (m && m[2].length < 4) tries.push(m[1] + '-' + y + '-' + m[2]);
  if (/^\d{1,4}$/.test(raw)) tries.push(str_(a.prefix, 20).toUpperCase() + '-' + y + '-' + raw);
  let last = null;
  const linked = readAll_('finInvoice');
  for (let i = 0; i < tries.length; i++) { try { const q = szQuery_(tries[i], false), l = linked.find(x => x.no === (q.no || tries[i])); return { linked: l ? invTargets_(l).map(t => t.projectId || t.incomeId) : [], no: q.no || tries[i], buyer: q.buyer, date: q.date, due: q.due, invNet: q.invNet, invGross: q.invGross, invPaid: q.invPaid, tipus: q.tipus, kind: q.kind }; } catch (e) { last = e; } }
  throw new Error('Nem található ilyen számla a számlázz.hu-ban (' + tries.join(', ') + ').');
}
/** Hozzárendelt bizonylat helyének módosítása (díjbekérő / foglaló ↔ végszámla). */
function szSetKind_(u, a) {
  const kind = SZ_KINDS.indexOf(a && a.kind) >= 0 ? a.kind : '';
  if (!kind) throw new Error('Ismeretlen típus.');
  withLock_(() => { const sh = sheetFor_('finInvoice'), row = findRow_(sh, str_(a.id, 64)); if (!row) throw new Error('A bizonylat nem található.'); const r = readRow_('finInvoice', sh, row);
    r.kind = kind; putRow_('finInvoice', sh, r, row); szApplyPay_(invTargets_(r)); dbFlush_(); logEvent_(u, 'Számlázás', r.buyer, r.no + ' típusa: ' + kind); });
  return finData_();
}
/** Számla sztornózása a számlázz.hu-ban (Agent, xmlszamlast); az eredeti kikerül az appból (a projekt újra számlázható). */
/** Sztornó. a: {id, email, mailSubject, mailText, mailSz, _rid} – a levél alapból a Lumos címéről megy (a kiküldő ablakban látható, szerkeszthető szöveggel, a sztornó PDF-fel); mailSz: a számlázz.hu saját értesítője. */
function szStorno_(u, a) {
  return szOnce_(a, 'storno|' + str_(a && a.id, 64), 'sztornó', () => szStornoRun_(u, a), no => Object.assign(finData_(), { stornoNo: no, dup: true }));
}
function szStornoRun_(u, a) {
  const key = szNeedKey_(), id = str_(a && a.id, 64), all = readAll_('finInvoice'), x = all.find(r => r.id === id);
  if (!x) throw new Error('A számla nem található.');
  if (x.manual) throw new Error('Kézzel rögzített bizonylatot a kiállító programjában lehet sztornózni.');
  if (x.kind === 'dijbekero') throw new Error('A díjbekérő nem számla – nem kell sztornózni, elég törölni a hozzárendelést.');
  if (Number(x.invPaid) > 0) throw new Error('Kifizetett számlát nem lehet sztornózni.');
  const set = szSettings_(), today = today_();
  const mails = mailOn_('invoice') ? String(a && a.email || '').split(/[,;]\s*/).map(x => x.trim().toLowerCase()).filter(x => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x)).join(',') : '';   // a sztornót a vevő e-mailben kapja (ha kéred)
  const viaSz = !!mails && a.mailSz === true, ownMail = !!mails && a.mailLumos !== false;   /* alapból a Lumos címéről, a kiküldő ablakban látható, szerkeszthető levéllel (Ervin, 2026-12-12: „sztornózáskor mutasd az emailt”) */
  const xml = szXmlHead_('xmlszamlast', 'agentst')
    + '<beallitasok>' + szEl_('szamlaagentkulcs', key) + szEl_('eszamla', set.eInvoice ? 'true' : 'false') + szEl_('szamlaLetoltes', ownMail ? 'true' : 'false') + szEl_('valaszVerzio', '2') + '</beallitasok>'
    + '<fejlec>' + szEl_('szamlaszam', x.no) + szEl_('keltDatum', today) + szEl_('tipus', 'SS') + '</fejlec>'
    + '<elado>' + szEl_('emailReplyto', /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(u && u.email || '')) ? u.email : 'ervin.egri@lumosmotion.com') + '</elado>'
    + '<vevo>' + (mails ? szEl_('email', mails) : '') + szEl_('sendEmail', viaSz ? 'true' : 'false') + '</vevo></xmlszamlast>';
  SZ_SENT_ = true;
  const r = szPost_('action-szamla_agent_st', xml);
  let no = r.dec(r.headers.szlahu_szamlaszam), pdfB64 = ''; if (no) SZ_ISSUED_ = no;
  try { const doc = XmlService.parse(r.body).getRootElement(); if (xmlText_(doc, 'sikeres') === 'false') throw new Error('számlázz.hu hiba (' + xmlText_(doc, 'hibakod') + '): ' + xmlText_(doc, 'hibauzenet')); no = xmlText_(doc, 'szamlaszam') || no; pdfB64 = String(xmlText_(doc, 'pdf') || '').replace(/\s+/g, ''); }
  catch (e) { if (/számlázz\.hu hiba/.test(String(e.message))) throw e; }
  if (!no) throw new Error('A számlázz.hu nem adott vissza sztornó számlaszámot: ' + String(r.body || '').slice(0, 200));
  SZ_ISSUED_ = no;
  withLock_(() => { const sh = sheetFor_('finInvoice'), row = findRow_(sh, id); if (row) sh.deleteRow(row); if (x.tigId) tigMark_(x.tigId, { status: 'jovahagyva', invoiceNo: '' }); dbFlush_(); });
  logEvent_(u, 'Számlázás', x.buyer, 'Sztornózva: ' + x.no + ' → ' + no);
  let mail = null;
  if (ownMail) { try { mail = szInvoiceMail_(u, { no: no, kind: 'storno', buyer: { name: x.buyer, email: mails }, due: '', gross: -Number(x.invGross || 0), net: -Number(x.invNet || 0), payMethod: '', projectId: x.projectId, lang: a.mailLang === 'en' ? 'en' : '', pdfB64: pdfB64,
      subject: str_(a.mailSubject, 200).trim() || 'Sztornó számla – ' + no + ' (' + x.no + ' érvénytelenítése) – Lumos Motion', text: str_(a.mailText, 4000).trim() || ('Sziasztok!\n\nCsatolva küldöm a(z) [számlaszám] számú sztornó számlát, amely a(z) ' + x.no + ' számú számlát érvényteleníti. Ezt a számlát kérlek, ne fizessétek ki.\n\nHa bármi kérdésed van, válaszolj erre a levélre.'),
      origNo: x.no });
    logEvent_(u, 'Számlázás', x.buyer, 'Sztornó e-mailben elküldve (Lumos címéről): ' + no + ' → ' + mails); }
    catch (e) { mail = { ok: false, error: String(e && e.message || e) }; Logger.log('Sztornó-levél hiba: ' + e); } }
  return Object.assign(finData_(), { stornoNo: no, original: x, mail: mail });
}
/** Kézzel rögzített (pl. Egri Ervin E.V. nevére, más programban kiállított) számla sztornója: a sztornó a kiállító programjában készült,
    itt csak a hozzárendelést szüntetjük meg – a projekt újra számlázható, vagy a már rögzített helyettesítő számla lesz az érvényes. a: {id, stornoNo} */
function szManualStorno_(u, a) {
  const id = str_(a && a.id, 64), all = readAll_('finInvoice'), x = all.find(r => r.id === id);
  if (!x) throw new Error('A számla nem található.');
  if (!x.manual) throw new Error('Ezt a számlát a számlázz.hu-ban sztornózd (Opciók → Sztornó).');
  if (x.kind === 'dijbekero') throw new Error('A díjbekérő nem számla – nem kell sztornózni.');
  if (Number(x.invPaid) > 0) throw new Error('Kifizetett számlát nem lehet sztornózni.');
  const sno = str_(a && a.stornoNo, 60);
  const repNo = str_(a && a.replaceNo, 60);
  withLock_(() => { const sh = sheetFor_('finInvoice'), row = findRow_(sh, id); if (row) sh.deleteRow(row); if (x.tigId) tigMark_(x.tigId, { status: 'jovahagyva', invoiceNo: '' });
    /* a helyettesítő számla átveszi a sztornózott projektjeit is (közös számla esetén mindkét projekthez tartozik) */
    if (repNo) { const rr = readAll_('finInvoice').find(y => y.no === repNo); if (rr) { const rrow = findRow_(sh, rr.id), r = readRow_('finInvoice', sh, rrow), ids = String(r.projectIds || '').split(',').filter(String);
      [x.projectId].concat(String(x.projectIds || '').split(',')).filter(String).forEach(pid => { if (pid !== r.projectId && ids.indexOf(pid) < 0) ids.push(pid); }); r.projectIds = ids.join(','); putRow_('finInvoice', sh, r, rrow); szApplyPay_(invTargets_(r)); } }
    szApplyPay_(invTargets_(x)); dbFlush_(); });
  logEvent_(u, 'Számlázás', x.buyer, 'Kézi számla sztornózva: ' + x.no + (sno ? ' → sztornó számla: ' + sno : '') + (repNo ? ' · helyette: ' + repNo : '') + (x.issuer === 'ev' ? ' (Egri Ervin E.V.)' : ''));
  return Object.assign(finData_(), { original: x });
}
/** Díjbekérő „sztornó”: a számlázz.hu-ban törli a díjbekérőt (Agent, xmlszamladbkdel), és kikerül az appból (a projekthez újra kiállítható). */
function szDbkDelete_(u, a) {
  const id = str_(a && a.id, 64), all = readAll_('finInvoice'), x = all.find(r => r.id === id);
  if (!x) throw new Error('A díjbekérő nem található.');
  if (x.kind !== 'dijbekero') throw new Error('Ez nem díjbekérő.');
  if (Number(x.invPaid) > 0) throw new Error('Kifizetett díjbekérőt nem lehet sztornózni.');
  if (all.some(y => y.ref && y.ref === x.no)) throw new Error('Ehhez a díjbekérőhöz már foglalószámla készült.');
  if (!x.manual) {
    const key = szNeedKey_(), xml = szXmlHead_('xmlszamladbkdel', 'dijbekerodel') + '<beallitasok>' + szEl_('szamlaagentkulcs', key) + '</beallitasok><fejlec>' + szEl_('szamlaszam', x.no) + '</fejlec></xmlszamladbkdel>';
    let r; try { r = szPost_('action-szamla_agent_dijbekero_torlese', xml); } catch (e) { if (!/\(335\)/.test(String(e.message))) throw e; }   // 335: már nincs ilyen díjbekérő → az appból is törölhető
    if (r) { try { const doc = XmlService.parse(r.body).getRootElement(); if (xmlText_(doc, 'sikeres') === 'false' && xmlText_(doc, 'hibakod') !== '335') throw new Error('számlázz.hu hiba (' + xmlText_(doc, 'hibakod') + '): ' + xmlText_(doc, 'hibauzenet')); }
      catch (e) { if (/számlázz\.hu hiba/.test(String(e.message))) throw e; } }
  }
  withLock_(() => { const sh = sheetFor_('finInvoice'), row = findRow_(sh, id); if (row) sh.deleteRow(row); dataBump_(); dbFlush_(); });
  logEvent_(u, 'Számlázás', x.buyer, 'Díjbekérő sztornózva (törölve): ' + x.no);
  return Object.assign(finData_(), { deletedNo: x.no });
}
/** Bizonylat áthelyezése másik projekthez (pl. két projekt számlái fel voltak cserélve). a: {id, projectId} */
function szMove_(u, a) {
  const id = str_(a && a.id, 64), pid = str_(a && a.projectId, 64);
  if (!pid || !findRow_(sheetFor_('projects'), pid)) throw new Error('A cél projekt nem található.');
  withLock_(() => { const sh = sheetFor_('finInvoice'), row = findRow_(sh, id); if (!row) throw new Error('A számla nem található.'); const r = readRow_('finInvoice', sh, row), old = invTargets_(r);
    r.projectId = pid; r.incomeId = ''; r.projectIds = String(r.projectIds || '').split(',').filter(x => x && x !== pid).join(',');
    putRow_('finInvoice', sh, r, row); szApplyPay_(old.concat(invTargets_(r))); dbFlush_();
    const p = readAll_('projects').find(x => x.id === pid);
    logEvent_(u, 'Számlázás', r.buyer, r.no + ' áthelyezve: ' + (p ? p.name : pid)); });
  return finData_();
}
function szUnlink_(u, a) {
  const id = str_(a && a.id, 64);
  withLock_(() => { const sh = sheetFor_('finInvoice'), row = findRow_(sh, id); if (!row) throw new Error('A számla nem található.'); const r = readRow_('finInvoice', sh, row); sh.deleteRow(row); if (r.tigId) tigMark_(r.tigId, { status: 'jovahagyva', invoiceNo: '' }); dbFlush_(); logEvent_(u, 'Számlázás', r.buyer, 'Hozzárendelés törölve: ' + r.no + ' (a számlázz.hu-ban a számla megmarad)'); });
  return finData_();
}

/** Kifizetések frissítése a számlázz.hu-ból: a még nem teljesen kifizetett számlák (legfeljebb 25 egy körben). */
function szSync_(u, a) {
  szNeedKey_();
  const started = Date.now(), all = readAll_('finInvoice');
  const ids = a && a.id ? [str_(a.id, 64)] : null;
  const noAdv = x => x.kind === 'dijbekero' && (Number(x.invPaid) || 0) >= (Number(x.invGross) || 0) - 1 && !all.some(y => y.ref === x.no) && String(x.checkedAt || '') < new Date(Date.now() - 3 * 3600e3).toISOString() && (!x.paidAt || String(x.paidAt).slice(0, 10) >= new Date(Date.now() - 3 * 864e5).toISOString().slice(0, 10));   // csak a kifizetés utáni 3 napban   // kifizetett díjbekérő, amelyhez még nincs foglalószámla (3 óránként újra megnézzük)
  const advUnk = x => x.kind === 'eloleg' && !x.advType;   // régi foglalószámla: egyszer lekérdezzük, valódi előlegszámla-e, és ha díjbekérő alapján készült, a díjbekérő is bekerül
  const todo = all.filter(x => !x.manual && (ids ? ids.indexOf(x.id) >= 0 : (Number(x.invPaid) || 0) < (Number(x.invGross) || 0) - 1 || noAdv(x) || advUnk(x)))
    .sort((x, y) => String(x.checkedAt).localeCompare(String(y.checkedAt))).slice(0, 25);
  const changed = [], errors = [], created = [];
  todo.forEach(x => {
    if (Date.now() - started > 22000) return;
    try { let q;
      try { q = szQuery_(x.no, false); }
      catch (e0) {   // a kifizetett díjbekérőt a számlázz.hu automatikus számlázáskor törli – ilyenkor a rendelésszám alapján a foglalószámlát kapjuk
        if (x.kind !== 'dijbekero') throw e0;
        const o = szAdvFor_(x);
        if (!o) throw new Error('a díjbekérő a számlázz.hu-ban már nem található (valószínűleg kifizették, és a foglalószámla még nem párosítható) – jelöld kézzel fizetettnek');
        szAddAdvance_(all, x, o, created);
        q = { invPaid: Number(x.invGross) || o.invGross, paidAt: o.paidAt || o.date, invGross: x.invGross, invNet: x.invNet, due: x.due };
      }
      if (x.kind === 'dijbekero' && (Number(q.invPaid) || 0) >= (Number(q.invGross || x.invGross) || 0) - 1 && !all.some(y => y.ref === x.no)) { try { const o2 = szAdvFor_(x); if (o2 && o2.kind !== 'dijbekero') szAddAdvance_(all, x, o2, created); } catch (eA) { } }   // a kifizetett díjbekérőből készült foglalószámla is bekerül
      if (x.kind === 'eloleg' && q.no) { x.advType = q.advReal ? 'elolegszamla' : 'szamla';
        if (q.fromDijbekero && !x.ref) x.ref = q.fromDijbekero;
        if (q.fromDijbekero && !all.some(y => y.no === q.fromDijbekero) && !created.some(y => y.no === q.fromDijbekero)) { const r0 = { id: Utilities.getUuid(), no: q.fromDijbekero, kind: 'dijbekero', projectId: x.projectId, incomeId: x.incomeId, buyer: x.buyer || q.buyer, date: '', due: '', invNet: q.invNet || x.invNet, invGross: q.invGross || x.invGross,
            invPaid: q.invGross || x.invGross, paidAt: q.paidAt || x.paidAt, payMethod: q.payMethod || '', createdAt: now_(), createdBy: 'számlázz.hu', checkedAt: now_(), note: 'A ' + x.no + ' számlából (a díjbekérő alapján készült)', items: '', ref: x.no, projectIds: x.projectIds || '', manual: '1', advType: '', issuer: x.issuer || 'kft' };
          created.push(r0); all.push(r0); } }   // a díjbekérő is bekerül (kifizetettként, a számlázz.hu már nem adja vissza)
      const was = Number(x.invPaid) || 0;
      Object.assign(x, { invPaid: q.invPaid, paidAt: q.paidAt || x.paidAt, invGross: q.invGross || x.invGross, invNet: q.invNet || x.invNet, due: q.due || x.due, checkedAt: now_() });
      x._dirty = true; if (q.invPaid !== was) changed.push(x);
    } catch (e) { errors.push(x.no + ': ' + e.message); }
  });
  withLock_(() => {
    const sh = sheetFor_('finInvoice');
    todo.filter(x => x._dirty).forEach(x => { const row = findRow_(sh, x.id); if (row) { delete x._dirty; putRow_('finInvoice', sh, x, row); } });
    const have = {}; readAll_('finInvoice').forEach(x => { if (x.no) have[x.kind + '|' + x.no] = 1; });
    created.forEach(x => { if (x.no && have[x.kind + '|' + x.no]) return; have[x.kind + '|' + x.no] = 1; putRow_('finInvoice', sh, x, 0); });   // két egyszerre futó lekérdezés se hozza be kétszer
    { const seen = {}, dup = []; readAll_('finInvoice').forEach(x => { if (!x.no || x.manual) return; const k = x.kind + '|' + x.no; if (seen[k]) dup.push(x.id); else seen[k] = 1; });   // korábban kétszer bekerült bizonylat: a másodpéldány törlődik
      dup.forEach(id => { const row = findRow_(sh, id); if (row) sh.deleteRow(row); }); }
    szApplyPay_([].concat.apply([], todo.map(invTargets_)));
    const s = szSettings_(); s.lastSync = now_(); szStore_(s);
    dbFlush_();
  });
  if (changed.length || created.length) logEvent_(u, 'Számlázás', '', [changed.length ? 'Kifizetés frissítve: ' + changed.map(x => x.no).join(', ') : '', created.length ? 'Foglalószámla behozva: ' + created.map(x => x.no).join(', ') : ''].filter(String).join(' · '));
  return Object.assign(finData_(), { synced: { checked: todo.length, changed: changed.map(x => ({ no: x.no, buyer: x.buyer, paid: x.invPaid, gross: x.invGross })), created: created.map(x => ({ no: x.no, ref: x.ref })), errors: errors } });
}
/** A díjbekérőből készült foglalószámla a számlázz.hu-ban, rendelésszám alapján: a projekt azonosítója, a Sales App díjbekérőinél a Sales-rendelés azonosítója (sales-<id>, vagy az lx_link párosítás). */
function szAdvFor_(x) {
  const pid0 = x.projectId || x.incomeId, cands = [pid0];
  if (/^sales-/.test(String(pid0))) cands.push(String(pid0).slice(6));
  try { (neonSql_([{ query: 'SELECT order_id FROM lx_link WHERE project_id = $1', params: [String(pid0)] }])[0].rows || []).forEach(r => cands.push(r[0])); } catch (eL) { }
  { const yrs = [String(x.date || '').slice(0, 4), String(new Date().getFullYear())].filter(y => /^\d{4}$/.test(y)); cands.slice().forEach(c => { if (c && !/^LM-/.test(c) && !/^sales-/.test(c)) yrs.forEach(y => cands.push('LM-' + y + '-' + c)); }); }   // a Sales App rendelésszáma: LM-<év>-<rendelés-azonosító>
  for (const c of cands.filter((v, i, a) => v && a.indexOf(v) === i)) { try { const t = szQuery_('', false, c); if (t && (t.fromDijbekero === x.no || (t.kind !== 'dijbekero' && Math.abs((Number(t.invGross) || 0) - (Number(x.invGross) || 0)) <= 1 && szSameBuyer_(t.buyer, x.buyer)))) return t; } catch (eQ) { } }
  return null;
}
/** Ugyanaz a vevő-e (ékezet, kis-nagybetű, cégforma nélkül): a foglalószámla csak ugyanannak a vevőnek a díjbekérőjéhez párosítható */
function szSameBuyer_(a, b) { const n = v => String(v || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\b(kft|zrt|bt|nyrt|kkt|korlatolt felelossegu tarsasag|zartkoruen mukodo reszvenytarsasag)\b\.?/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  const x = n(a), y = n(b); return !!x && !!y && (x === y || x.indexOf(y) >= 0 || y.indexOf(x) >= 0); }
/** Díjbekérőből (automatikusan) készült foglalószámla felvétele, ha még nincs nálunk. */
function szAddAdvance_(all, db, q, out) {
  if (!q || !q.no || all.some(x => x.no === q.no) || out.some(x => x.no === q.no)) return;
  const r = { id: Utilities.getUuid(), no: q.no, kind: 'eloleg', projectId: db.projectId, incomeId: db.incomeId, buyer: q.buyer || db.buyer, date: q.date, due: q.due, invNet: q.invNet, invGross: q.invGross,
    invPaid: q.invPaid || q.invGross, paidAt: q.paidAt || q.date, payMethod: q.payMethod, createdAt: now_(), createdBy: 'számlázz.hu', checkedAt: now_(), note: 'A díjbekérő kifizetése után automatikusan', items: '', ref: db.no, projectIds: db.projectIds || '', advType: q.advReal ? 'elolegszamla' : 'szamla' };
  out.push(r); all.push(r);
}
/** Számla PDF a számlaszám alapján (régi, csak a számlázz.hu-ban lévő számlákhoz is) – ügyvezető. */
function szPdfNo_(u, a) {
  const no = str_(a && a.no, 64).trim(); if (!no) throw new Error('Hiányzó számlaszám.');
  const r = readAll_('finInvoice').find(x => x.no === no); if (r) return szPdf_(u, { id: r.id });
  const q = szQuery_(no, true); if (q && q.pdf) return { name: no.replace(/[^\w.-]+/g, '_') + '.pdf', b64: q.pdf };
  throw new Error('A számla PDF-je nem érhető el a számlázz.hu-ban.');
}
function szPdf_(u, a) {
  const r = readAll_('finInvoice').find(x => x.id === str_(a && a.id, 64));
  if (!r) throw new Error('A számla nem található.');
  let q = null, err = null;
  try { q = szQuery_(r.no, true); } catch (e) { err = e; }
  if (q && q.pdf) return { name: r.no.replace(/[^\w.-]+/g, '_') + '.pdf', b64: q.pdf };
  /* a kifizetett díjbekérőt a számlázz.hu már nem adja vissza: a kiállításkor kapott másolatot keressük a levelek között (Sales App / számlázz.hu e-mail melléklete) */
  if (r.kind === 'dijbekero') { try {
    const th = GmailApp.search('"' + r.no + '" has:attachment filename:pdf', 0, 10);
    for (const t of th) for (const m of t.getMessages()) for (const at of m.getAttachments()) {
      const n = String(at.getName() || ''); if (/\.pdf$/i.test(n) && n.replace(/[^A-Za-z0-9]/g, '').toUpperCase().indexOf(r.no.replace(/[^A-Za-z0-9]/g, '').toUpperCase()) >= 0) return { name: r.no.replace(/[^\w.-]+/g, '_') + '.pdf', b64: Utilities.base64Encode(at.getBytes()) }; }
  } catch (eG) { Logger.log('Díjbekérő PDF a levelekből: ' + eG); } }
  if (err) throw err;
  throw new Error('A számlázz.hu nem adta vissza a PDF-et.');
}

/** Fizetési emlékeztető egy lejárt, kifizetetlen számlára / díjbekérőre (Ervin, 2026-12-08).
    Az ügyfélnek a kattintó kolléga saját címéről megy (álnév / domainszintű megbízás – soha nem az info@-ról), az aláírásával,
    kérésre a számla PDF-jével. A küldés idejét és címzettjét a számla sora megőrzi (remindAt, remindLog).
    a: {id, to, cc, subject, text, pdf} */
function szRemindSend_(u, a) {
  a = a || {};
  const r0 = readAll_('finInvoice').find(x => x.id === str_(a.id, 64)); if (!r0) throw new Error('A számla nem található.');
  const g = Number(r0.invGross) || 0, paid = Number(r0.invPaid) || 0;
  if (g && paid >= g - 1) throw new Error('Ez a számla már ki van fizetve – nem kell emlékeztető.');
  const okMail = s => String(s || '').split(/[,;]\s*/).map(x => x.trim()).filter(Boolean);
  const to = okMail(a.to), cc = okMail(a.cc);
  if (!to.length) throw new Error('Add meg a címzettet.');
  if (!to.concat(cc).every(e => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e))) throw new Error('Hibás e-mail-cím.');
  const subject = str_(a.subject, 200), text = str_(a.text, 5000).replace(/\s+$/, '');
  if (!subject) throw new Error('Add meg a levél tárgyát.');
  if (!text.trim()) throw new Error('Üres a levél szövege.');
  const atts = [];
  if (a.pdf) {
    let pdf = null, why = '';
    try { const p = szPdf_(u, { id: r0.id }); if (p && p.b64) pdf = Utilities.newBlob(Utilities.base64Decode(p.b64), 'application/pdf', p.name || (r0.no + '.pdf')); } catch (e) { why = String(e && e.message || e); }
    if (!pdf && r0.fileUrl) { try { const fid = (/[-\w]{25,}/.exec(String(r0.fileUrl)) || [])[0]; if (fid) pdf = DriveApp.getFileById(fid).getBlob(); } catch (e) { why = why || String(e && e.message || e); } }   // máshol kiállított, kézzel rögzített számla: a feltöltött fájl
    if (!pdf) throw new Error('A számla PDF-je most nem érhető el' + (why ? ' (' + why.slice(0, 120) + ')' : '') + '. Próbáld újra később, vagy vedd ki a pipát a „PDF csatolása” elől, és küldd el melléklet nélkül.');
    atts.push(pdf);
  }
  const sig = signatureFor_(u), esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const html = '<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;color:#111;line-height:1.5">' + mailTextHtml_(text) + '</div>' + (sig ? '<br>' + sig.html : '');
  const opts = Object.assign(mailOptsFor_(u, html), { name: (u && u.name) || 'Lumos Motion', __keepFrom: 1 });   // ügyfélnek: a küldő saját címéről, nem az info@-ról
  if (atts.length) opts.attachments = atts; if (cc.length) opts.cc = cc.join(',');
  if (!gmailSend_(to.join(','), subject, text + (sig ? '\n\n' + sig.text : ''), opts)) throw new Error('Az e-mail nem ment ki (az e-mailek szünetelnek?).');
  const at = now_();
  withLock_(() => {
    const sh = sheetFor_('finInvoice'), row = findRow_(sh, r0.id); if (!row) return;
    const r = readRow_('finInvoice', sh, row); let log = []; try { log = JSON.parse(r.remindLog || '[]'); } catch (e) { log = []; } if (!Array.isArray(log)) log = [];
    log.push({ at: at, to: to.join(', ').slice(0, 300), cc: cc.join(', ').slice(0, 300), by: String((u && u.name) || '').slice(0, 80), from: String((u && u.email) || '').slice(0, 120), subject: subject, text: text, pdf: atts.length ? 1 : 0 });
    log = log.slice(-10).map((x, k, l) => k < l.length - 5 ? Object.assign({}, x, { text: '' }) : x);   // a levél szövege az utolsó 5 emlékeztetőnél marad meg (cellaméret)
    r.remindAt = at; r.remindLog = JSON.stringify(log); putRow_('finInvoice', sh, r, row); dataBump_(); dbFlush_();
  });
  let saved = null;
  if (a.saveCl && typeof a.saveCl === 'object') {   // sablon mentése ehhez az ügyfélhez (tárgy, szöveg – helyőrzőkkel; a címzett mindig az ügyfél adatlapjáról jön)
    try { withLock_(() => {
      const csh = sheetFor_('clients'), cid = str_(a.saveCl.clientId, 64), cn = str_(a.saveCl.client, 160).trim().toLowerCase();
      const c = readAll_('clients').find(x => (cid && x.id === cid) || (cn && String(x.name || '').trim().toLowerCase() === cn)); if (!c) return;
      const crow = findRow_(csh, c.id); if (!crow) return;
      const cr = readRow_('clients', csh, crow);
      cr.remindMail = JSON.stringify({ subject: str_(a.saveCl.subject, 200), text: str_(a.saveCl.text, 5000) });
      cr.updatedAt = now_(); putRow_('clients', csh, cr, crow); dataBump_(); dbFlush_(); saved = cr;
    }); } catch (e) { Logger.log('Emlékeztető-sablon mentése: ' + e); }
  }
  logEvent_(u, 'Fizetési emlékeztető', r0.buyer || '', r0.no + ' → ' + to.join(', '));
  return Object.assign(finPart_(['invoices']), saved ? { client: saved } : {});
}
/** Az elküldött fizetési emlékeztetők (a kártyán a „Emlékeztető elküldve” sorra kattintva). A régebbi, szöveg nélkül naplózott levelet
    a küldő Elküldött mappájában keressük (ha a szkript az ő fiókjával fut). a: {id} */
function szRemindView_(u, a) {
  const r = readAll_('finInvoice').find(x => x.id === str_(a && a.id, 64)); if (!r) throw new Error('A számla nem található.');
  let log = []; try { log = JSON.parse(r.remindLog || '[]'); } catch (e) { log = []; } if (!Array.isArray(log)) log = [];
  if (log.some(x => !x.text)) {
    let msgs = []; try { GmailApp.search('in:sent "' + r.no + '" emlékeztető', 0, 10).forEach(t => t.getMessages().forEach(m => msgs.push(m))); } catch (e) { Logger.log('Emlékeztető keresése: ' + e); }
    log.forEach(x => { if (x.text) return; let t0 = 0; try { t0 = Utilities.parseDate(String(x.at).slice(0, 19), SHEET_TZ, 'yyyy-MM-dd HH:mm:ss').getTime(); } catch (e) { return; }
      const m = msgs.filter(m => Math.abs(m.getDate().getTime() - t0) < 15 * 60000).sort((p, q) => Math.abs(p.getDate().getTime() - t0) - Math.abs(q.getDate().getTime() - t0))[0];
      if (m) { x.subject = x.subject || m.getSubject(); x.text = String(m.getPlainBody() || '').slice(0, 8000); x.pdf = m.getAttachments().length ? 1 : 0; x.found = 1; } });
  }
  return { no: r.no, log: log.reverse() };
}
/** A számlázz.hu IPN-értesítése (a beállításokban megadott URL: …/exec?ipn=<titkos kulcs>).
    Az értesítésben kapott összeget a számlázz.hu-tól lekérdezve ellenőrizzük; mindig 200-zal válaszolunk. */
function szIpn_(e) {
  const ok = () => ContentService.createTextOutput('OK');
  try {
    const s = szSettings_(), p = e.parameter || {};
    if (!s.ipnToken || String(p.ipn) !== s.ipnToken) return ok();
    const no = str_(p.szlahu_szamlaszam, 60), order = str_(p.szlahu_rendelesszam, 64);
    if (!no) return ok();
    const sys = { name: 'számlázz.hu (IPN)', role: 'admin' };
    withLock_(() => {
      const sh = sheetFor_('finInvoice'), all = readAll_('finInvoice');
      const dbNo = str_(p.szlahu_dijbekero_szama, 60), db = dbNo ? all.find(x => x.no === dbNo) : null;
      let r = all.find(x => x.no === no);
      if (!r && db) {   // kifizetett díjbekérőből automatikusan készült foglalószámla
        const extra = [];
        let q = null; try { q = szQuery_(no, false); } catch (err) { q = { no: no, date: today_(), due: '', invNet: 0, invGross: Math.round(Number(p.szlahu_bruttovegosszeg) || 0), invPaid: Math.round(Number(p.szlahu_kifizetettbrutto) || 0), paidAt: iso_(p.szlahu_kifizdat) || today_(), payMethod: str_(p.szlahu_fizetesmod, 40), buyer: db.buyer }; }
        szAddAdvance_(all, db, q, extra);
        extra.forEach(x => putRow_('finInvoice', sh, x, 0));
        db.invPaid = Number(db.invGross) || q.invPaid; db.paidAt = (p.szlahu_kifizdat ? iso_(p.szlahu_kifizdat) : '') || q.paidAt || today_();   /* az IPN kifizetési dátuma (ha a számlázz.hu küldi) */ db.checkedAt = now_(); db.ref = no;
        putRow_('finInvoice', sh, db, findRow_(sh, db.id));
        szApplyPay_(invTargets_(db));
        dbFlush_();
        logEvent_(sys, 'Számlázás', db.buyer, 'Díjbekérő kifizetve: ' + dbNo + ' → foglalószámla ' + no);
        return;
      }
      if (!r && order) {   // az appból kiállított számla rendelésszáma a projekt / bevételi sor azonosítója
        const isProj = !!findRow_(sheetFor_('projects'), order), isInc = !isProj && !!findRow_(sheetFor_('finIncome'), order);
        if (isProj || isInc) r = { id: Utilities.getUuid(), no: no, kind: 'szamla', projectId: isProj ? order : '', incomeId: isInc ? order : '',
          buyer: '', date: today_(), due: '', invNet: 0, invGross: 0, invPaid: 0, paidAt: '', payMethod: str_(p.szlahu_fizetesmod, 40), createdAt: now_(), createdBy: sys.name, checkedAt: '', note: '' };
      }
      if (!r) return;
      try { const q = szQuery_(no, false); Object.assign(r, { invPaid: q.invPaid, paidAt: q.paidAt || r.paidAt, invGross: q.invGross || r.invGross, invNet: q.invNet || r.invNet, due: q.due || r.due, buyer: r.buyer || q.buyer, date: r.date || q.date }); }
      catch (err) {   // ha a lekérdezés nem megy, az értesítés adatait használjuk
        const n = v => Math.round(Number(String(v || '').replace(',', '.'))) || 0;
        r.invPaid = n(p.szlahu_kifizetettbrutto); r.invGross = n(p.szlahu_bruttovegosszeg) || r.invGross; if (p.szlahu_kifizdat) r.paidAt = iso_(p.szlahu_kifizdat);
        if (!r.paidAt && r.invPaid) r.paidAt = today_();
      }
      r.checkedAt = now_();
      putRow_('finInvoice', sh, r, findRow_(sh, r.id));
      szApplyPay_(invTargets_(r));
      dbFlush_();
      logEvent_(sys, 'Számlázás', r.buyer, 'Kifizetési értesítés: ' + no + ' – kifizetve ' + r.invPaid + ' / ' + r.invGross + ' Ft');
    });
  } catch (err) { Logger.log('IPN hiba: ' + err); }
  return ok();
}

/* ===================== SZERZŐDÉS ÉS SZÁMLÁZÁS (projektenkénti adatok) ===================== */
const BILL_CONTRACT = ['', 'kikuldve', 'alairva', 'nemkell', 'visszakuldve'];
const CT_STATUS = ['', 'kikuldve', 'visszakuldve', 'alairva'];
/* A még projekt nélküli lehetőségek szerződés-állapota (a munkalap oszlopai érintetlenek): {dealId: {s, at}} a Script Properties-ben */
function dealCtMap_() { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('DEAL_CT') || '{}'); } catch (e) { return {}; } }
function dealCtPut_(id, st) { const m = dealCtMap_(); if (st) m[id] = { s: st, at: today_() }; else delete m[id]; PropertiesService.getScriptProperties().setProperty('DEAL_CT', JSON.stringify(m)); }
function billRow_(projectId) {
  const sh = sheetFor_('finBilling'), all = readAll_('finBilling'), r = all.find(x => x.projectId === projectId);
  return { sh: sh, r: r || { id: Utilities.getUuid(), projectId: projectId, contractStatus: '', contractUrl: '', contractName: '', contractFileId: '', contractAt: '', contractBy: '',
    mode: 'eloleg', advancePct: 50, poNumber: '', note: '', updatedAt: '', updatedBy: '', signedAt: '', ceoPct: '', rezsiPct: '' } };
}
/** Szerződés állapota (kiküldve / visszaküldve / aláírva): a projekten (Szerződések lap) és az értékesítési lehetőségen.
 *  a: {projectId?, dealId?, status}. A lehetőség projektje is frissül; a projekt állapota a hozzá kapcsolt lehetőségen is látszik. */
function ctStatusSet_(u, a) {
  a = a || {}; const st = String(a.status || ''); if (CT_STATUS.indexOf(st) < 0) throw new Error('Ismeretlen szerződés-állapot.');
  let pid = str_(a.projectId, 64), did = str_(a.dealId, 64), title = '';
  withLock_(() => {
    if (did) { const sh = sheetFor_('deals'), row = findRow_(sh, did); if (row) { const d = readRow_('deals', sh, row); dealCan_(u, d); title = d.title; dealCtPut_(did, st); if (!pid && d.projectId) pid = d.projectId; } }
    if (pid && ID_RE.test(pid) && findRow_(sheetFor_('projects'), pid)) { const b = billRow_(pid), r = b.r; r.contractStatus = st; if (st === 'alairva' && !r.signedAt) r.signedAt = today_(); if (st !== 'alairva') r.signedAt = ''; r.updatedAt = now_(); r.updatedBy = u.name; putRow_('finBilling', b.sh, r, findRow_(b.sh, r.id)); }
    dbFlush_();
  });
  logEvent_(u, 'Szerződés állapota', title || pid || '', ({ '': 'törölve', kikuldve: 'kiküldve', visszakuldve: 'visszaküldve módosításra', alairva: 'aláírva' })[st]);
  return Object.assign(finPart_(['billing']), u.role === 'admin' || u.role === 'sales' ? { deals: dealsFor_(u) } : {});
}
function billSave_(u, a) {
  const pid = str_(a && a.projectId, 64);
  if (!ID_RE.test(pid) || !findRow_(sheetFor_('projects'), pid)) throw new Error('A projekt nem található.');
  withLock_(() => {
    const b = billRow_(pid), r = b.r;
    if (a.contractStatus !== undefined) { if (BILL_CONTRACT.indexOf(a.contractStatus) < 0) throw new Error('Ismeretlen szerződés-állapot.'); r.contractStatus = a.contractStatus; }
    if (a.contractUrl !== undefined) { const v = str_(a.contractUrl, 500); if (v && !/^https:\/\//.test(v)) throw new Error('A szerződés linkje https:// kezdetű legyen.'); if (v !== r.contractUrl) { r.contractUrl = v; r.contractFileId = ''; r.contractName = v ? (r.contractName && !r.contractFileId ? r.contractName : 'Link') : ''; } }
    if (a.clearFile) { r.contractUrl = ''; r.contractFileId = ''; r.contractName = ''; r.contractAt = ''; r.contractBy = ''; }
    if (a.mode !== undefined) r.mode = a.mode === 'egyben' ? 'egyben' : 'eloleg';
    if (a.noFinal !== undefined) r.noFinal = a.noFinal ? '1' : '';
    if (a.watermark !== undefined) r.watermark = a.watermark === '1' || a.watermark === true ? '1' : a.watermark === '0' || a.watermark === false ? '0' : '';   // vízjel az ügyfél jóváhagyó lejátszóján
    if (a.mktProject !== undefined) r.mktProject = a.mktProject === '0' ? '0' : a.mktProject && a.mktProject !== '' ? '1' : '';   // '0': kifejezetten nem marketing (az érték nélküli projekt is a bevételek közt marad)   // saját marketing projekt: a termelési költség a marketing alapból megy
    if (a.tigMode !== undefined) r.tigMode = a.tigMode === 'kell' || a.tigMode === 'nemkell' ? a.tigMode : '';
    if (a.advancePct !== undefined) { const n = Math.round(Number(a.advancePct)); if (!isFinite(n) || n < 0 || n > 100) throw new Error('A foglaló 0–100% lehet.'); r.advancePct = n; }
    if (a.poNumber !== undefined) r.poNumber = str_(a.poNumber, 80);
    if (a.note !== undefined) r.note = str_(a.note, 1000);
    if (a.signedAt !== undefined) r.signedAt = iso_(a.signedAt);
    ['ceoPct', 'rezsiPct'].forEach(k => { if (a[k] === undefined) return; if (a[k] === '' || a[k] === null) { r[k] = ''; return; }
      const n = Math.round(Number(a[k]) * 10) / 10; if (!isFinite(n) || n < 0 || n > 100) throw new Error('A százalék 0 és 100 között legyen.'); r[k] = String(n); });
    if (r.contractStatus === 'alairva' && !r.signedAt) r.signedAt = today_();
    r.updatedAt = now_(); r.updatedBy = u.name;
    putRow_('finBilling', b.sh, r, findRow_(b.sh, r.id));
    dbFlush_();
  });
  logEvent_(u, 'Szerződés és számlázás', (readRow_('projects', sheetFor_('projects'), findRow_(sheetFor_('projects'), pid)) || {}).name || pid, 'módosítva');
  return finPart_(['billing']);
}
/** Szerződés feltöltése a projekt Drive-mappájába (a mappát szükség esetén létrehozza). a: {projectId, name, mime, b64, contractStatus} */
/** Extra tétel (pl. továbbszámlázott költség) csatolmánya: a projekt Drive-mappájának „Továbbszámlázott” almappájába */
function extraFileUpload_(u, a) {
  const pid = str_(a && a.projectId, 64), name = (str_(a && a.name, 150).replace(/[\\/]/g, '-') || 'csatolmany.pdf'), b64 = String(a && a.b64 || '');
  if (!b64) throw new Error('Nincs feltöltendő fájl.');
  if (b64.length > 41 * 1024 * 1024) throw new Error('A fájl legfeljebb 30 MB lehet.');
  const mime = /^[\w.+-]+\/[\w.+-]+$/.test(String(a.mime || '')) ? String(a.mime) : 'application/octet-stream';
  const root = DriveApp.getFolderById(createProjectFolder_(u, { id: pid }).folderId), folder = folderPath_(root, a.folder === 'Csatolmányok' ? 'Csatolmányok' : 'Továbbszámlázott', {});
  const file = folder.createFile(Utilities.newBlob(Utilities.base64Decode(b64), mime, uniqueName_(folder, name)));
  logEvent_(u, a.folder === 'Csatolmányok' ? 'Csatolmány feltöltve (új projekt)' : 'Csatolmány feltöltve (extra tétel)', name, pid);
  return { url: file.getUrl(), name: name };
}
function billUpload_(u, a) {
  const pid = str_(a && a.projectId, 64);
  const name = str_(a && a.name, 150).replace(/[\\/]/g, '-') || 'szerzodes.pdf', b64 = String(a && a.b64 || '');
  if (!b64) throw new Error('Nincs feltöltendő fájl.');
  if (b64.length > 41 * 1024 * 1024) throw new Error('A fájl legfeljebb 30 MB lehet.');
  const mime = /^[\w.+-]+\/[\w.+-]+$/.test(String(a.mime || '')) ? String(a.mime) : 'application/octet-stream';
  const pr0 = readRow_('projects', sheetFor_('projects'), findRow_(sheetFor_('projects'), pid));
  const cf = pr0 && pr0.client ? clientFolder_(pr0.client) : null;   // a főmappában: 02 Ügyfelek / <ügyfél> / Szerződések / <év>
  const year = String(pr0 && pr0.date || today_()).slice(0, 4), ext = (/\.[a-z0-9]{2,5}$/i.exec(name) || ['.pdf'])[0];
  const folder = cf ? folderPath_(cf, 'Szerződések/' + year, {}) : DriveApp.getFolderById(createProjectFolder_(u, { id: pid }).folderId);
  const fname = cf ? uniqueName_(folder, today_() + '_' + shortName_(pr0.client) + '_szerzodes_KFT' + (a.contractStatus === 'kikuldve' ? '' : '_alairt') + ext) : name;
  const file = folder.createFile(Utilities.newBlob(Utilities.base64Decode(b64), mime, fname));
  withLock_(() => {
    const b = billRow_(pid), r = b.r;
    Object.assign(r, { contractUrl: file.getUrl(), contractName: name, contractFileId: file.getId(), contractAt: now_(), contractBy: u.name, updatedAt: now_(), updatedBy: u.name });
    if (BILL_CONTRACT.indexOf(a.contractStatus) > 0) r.contractStatus = a.contractStatus; else if (!r.contractStatus) r.contractStatus = 'alairva';
    if (r.contractStatus === 'alairva' && !r.signedAt) r.signedAt = today_();
    putRow_('finBilling', b.sh, r, findRow_(b.sh, r.id));
    dbFlush_();
  });
  logEvent_(u, 'Szerződés feltöltve', name, '');
  return finPart_(['billing']);
}

/* ===================== MUNKATÁRSI SZERZŐDÉSEK (csak az ügyvezető) =====================
   A fájlok a script tulajdonosának saját Drive-jában, egy nem megosztott mappában vannak (nem a közös Lumos mappában),
   és csak az alkalmazáson keresztül, ügyvezetői jogosultsággal nyithatók meg. */
const CREW_DOCS_FOLDER_PROPERTY = 'LUMOS_PM_CREW_DOCS_FOLDER';
function crewDocsFolder_() {
  const P = PropertiesService.getScriptProperties(), id = P.getProperty(CREW_DOCS_FOLDER_PROPERTY);
  if (id) { try { const f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (e) { } }
  const f = DriveApp.getRootFolder().createFolder('Lumos Projekttervező – Munkatársi szerződések (bizalmas)');
  try { f.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE); } catch (e) { }
  P.setProperty(CREW_DOCS_FOLDER_PROPERTY, f.getId()); return f;
}
function crewDocsList_() { return readAll_('crewDocs').map(d => ({ id: d.id, crewId: String(d.crewId || ''), title: d.title || '', fileName: d.fileName || '', fileId: String(d.fileId || ''), mime: d.mime || '', signedAt: iso_(d.signedAt) || '', note: d.note || '', createdAt: d.createdAt || '', createdBy: d.createdBy || '' })); }
/* ===== Alvállalkozói keretszerződés a Stáb adataiból: sablon (Templates.gs „alv_keret”), küldés e-mailben, mentés a munkatárs dokumentumai közé ===== */
function crewContractTpl_(a) { const k = a && (a.k === 'modell_keret' || a.k === 'auto_hasznalat' || a.k === 'vago_keret') ? a.k : 'alv_keret';   /* vago_keret: vágói, utómunka alvállalkozói keretszerződés (2026-11-30) */ if (typeof CONTRACT_TPL_ === 'undefined' || !CONTRACT_TPL_[k]) throw new Error('Hiányzik a keretszerződés-sablon.'); return { zip: CONTRACT_TPL_[k] }; }   // alvállalkozói vagy modell (statiszta) keretszerződés
function crewContractSend_(u, a) {
  a = a || {}; const cid = str_(a.crewId, 64), c = readAll_('crew').find(x => x.id === cid); if (!c) throw new Error('A munkatárs nem található.');
  const ok = e => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e), to = String(a.to || '').split(/[,;\s]+/).filter(ok), cc = String(a.cc || '').split(/[,;\s]+/).filter(ok);
  if (!to.length) throw new Error('Adj meg érvényes címzettet.'); if (!a.docx || String(a.docx).length > 14 * 1024 * 1024) throw new Error('Hiányzik a szerződés.');
  const name = str_(a.fileName, 150).replace(/[\\/]/g, '-') || 'Keretszerzodes.docx', subj = str_(a.subject, 200) || 'Alvállalkozói keretszerződés', body = String(a.body || '').slice(0, 20000);
  let blob = Utilities.newBlob(Utilities.base64Decode(String(a.docx)), DOCX_MIME_, name), pdfB64 = '', pdfName = name.replace(/\.docx$/i, '') + '.pdf';
  try { pdfB64 = contractPdf_(u, { docx: String(a.docx) }).pdf || ''; if (pdfB64) blob = Utilities.newBlob(Utilities.base64Decode(pdfB64), 'application/pdf', pdfName); } catch (e) { Logger.log('Keretszerződés PDF hiba (Word megy ki): ' + e); }   // a szerződés PDF-ben megy ki (ha az átalakítás nem sikerül, Wordben)
  const r0 = contractSender_(u), html = '<div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.55">' + mailTextHtml_(body) + '</div><br>' + r0.sig.html;   // a küldő saját aláírásával, a saját címéről
  const opts = mailOptsFor_(r0.owner, html); opts.__keepFrom = 1; opts.attachments = [blob]; if (cc.length) opts.cc = cc.join(',');
  if (!gmailSend_(to.join(','), subj, body + '\n\n' + r0.sig.text, opts)) throw new Error('Az e-mail nem ment ki (az e-mailek szünetelnek?).');
  const r = crewDocSave_(u, { crewId: cid, b64: pdfB64 || a.docx, mime: pdfB64 ? 'application/pdf' : DOCX_MIME_, name: pdfB64 ? pdfName : name, title: (str_(a.title, 80) || 'Alvállalkozói keretszerződés') + ' (aláírásra elküldve)', note: 'Elküldve ' + today_() + ' → ' + to.join(', ') });
  logEvent_(u, 'Keretszerződés elküldve', c.name || cid, to.join(', '));
  return r;
}
/** Drive-on már meglévő fájl felvétele a munkatárs dokumentumai közé (ügyvezető) – a: {crewId, fileId, title, signedAt} */
function crewDocFromDrive_(u, a) { const f = DriveApp.getFileById(str_(a && a.fileId, 100)), b = f.getBlob();
  return crewDocSave_(u, { crewId: a.crewId, title: a.title, signedAt: a.signedAt, name: f.getName(), mime: b.getContentType() || 'application/pdf', b64: Utilities.base64Encode(b.getBytes()) }); }
function crewDocSave_(u, a) {
  a = a || {};
  const cid = str_(a.crewId, 64), c = readAll_('crew').find(x => x.id === cid);
  if (!c) throw new Error('A munkatárs nem található.');
  if (!a.b64) throw new Error('Válaszd ki a szerződés fájlját.');
  if (String(a.b64).length > 41 * 1024 * 1024) throw new Error('A fájl legfeljebb 30 MB lehet.');
  const mime = /^[\w.+-]+\/[\w.+-]+$/.test(String(a.mime || '')) ? String(a.mime) : 'application/octet-stream';
  const name = str_(a.name, 150).replace(/[\\/]/g, '-') || 'szerzodes.pdf';
  const ext = (/\.[a-z0-9]{2,5}$/i.exec(name) || ['.pdf'])[0];
  const folder = childFolder_(crewDocsFolder_(), String(c.name || cid).replace(/[\\/]/g, '-'));
  const file = folder.createFile(Utilities.newBlob(Utilities.base64Decode(String(a.b64)), mime, (iso_(a.signedAt) || today_()) + '_' + shortName_(c.name) + '_' + (String(a.title || 'szerzodes').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'dokumentum') + ext));
  return withLock_(() => {
    const sh = sheetFor_('crewDocs');
    const r = { id: Utilities.getUuid(), crewId: cid, crewName: c.name || '', title: str_(a.title, 120) || 'Szerződés', fileName: name, fileId: file.getId(), mime: mime,
      signedAt: iso_(a.signedAt) || '', note: str_(a.note, 500), createdAt: now_(), createdBy: u.name };
    putRow_('crewDocs', sh, r, 0); dbFlush_();
    logEvent_(u, 'Munkatársi szerződés feltöltve', c.name || cid, r.title);
    return { crewDocs: crewDocsList_() };
  });
}
/** Naponta egyszer: a külsősök egyértelműen aláírt szerződései (a fájlnévben „aláírt” + szerződés) automatikusan bekerülnek.
    A bejelentkezés után egy háttérfeladat futtatja; az eredmény a következő betöltéskor az ügyvezetőnek üzenetként jelenik meg. */
function crewDocsAuto_() {
  const P = PropertiesService.getScriptProperties(), d = today_();
  if (P.getProperty('CREWDOCS_AUTO2_AT') === d) return;
  P.setProperty('CREWDOCS_AUTO2_AT', d);
  try {
    const r = crewDocsImport_({ id: 'gmail-auto', name: 'Gmail-begyűjtés', role: 'admin', email: '' }, { strict: true });
    P.setProperty('CREWDOCS_AUTO2_RES', JSON.stringify({ at: now_(), n: r.plan.length, list: r.plan.map(x => x.crew + ' – ' + x.title).slice(0, 20) }));
  } catch (e) { P.setProperty('CREWDOCS_AUTO2_RES', JSON.stringify({ at: now_(), err: String((e && e.message) || e).slice(0, 300) })); P.deleteProperty('CREWDOCS_AUTO2_AT'); }
}
function crewDocsAutoRun() { ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'crewDocsAutoRun').forEach(t => { try { ScriptApp.deleteTrigger(t); } catch (e) {} }); crewDocsAuto_(); }
/** Aláírt munkatársi szerződések begyűjtése a Gmailből (külsősök, akiknek még nincs feltöltött szerződésük). a: {dry, crewIds?} */
function crewDocsImport_(u, a) {
  a = a || {};
  const have = {}; readAll_('crewDocs').forEach(d => { have[d.crewId] = 1; });
  /* a postafiók gazdájának saját címével nem keresünk: arra a teljes levelezése illeszkedne (így került pl. a MŰSZOL keretszerződése Egri Ervinhez) */
  let me = ''; try { me = String(Session.getEffectiveUser().getEmail() || '').toLowerCase(); } catch (e) { }
  const own = em => { em = String(em || '').trim().toLowerCase(); return !!em && em === me; };
  const crew = readAll_('crew').filter(c => c.email && !own(c.email) && c.type !== 'Belsős' && !have[c.id] && (!a.crewIds || a.crewIds.indexOf(c.id) >= 0));
  const KW = /szerz|megb[ií]z|keret|contract|v[aá]llalk/i, SIGNED = /al[aá][ií]rt|signed|alairva|aláírva/i, DRAFT = /tervezet|draft|minta/i;
  const titleOf = n => /m[oó]dos[ií]t/i.test(n) ? 'Szerződésmódosítás' : /mell[eé]klet/i.test(n) ? 'Szerződés melléklet' : /keret/i.test(n) ? 'Keretszerződés' : /megb[ií]z/i.test(n) ? 'Megbízási szerződés' : /v[aá]llalk/i.test(n) ? 'Vállalkozási szerződés' : 'Szerződés';
  const plan = [];
  crew.forEach(c => {
    const em = String(c.email).trim().toLowerCase();
    let threads = []; try { threads = GmailApp.search('{from:' + em + ' to:' + em + '} has:attachment filename:pdf', 0, 15); } catch (e) { return; }
    const cands = [];
    threads.forEach(t => {
      const subjOk = KW.test(t.getFirstMessageSubject() || '');
      t.getMessages().forEach(m => {
        const from = String(m.getFrom() || '').toLowerCase(), byCrew = from.indexOf(em) >= 0, body = subjOk;
        m.getAttachments({ includeInlineImages: false }).forEach(at => {
          const n = at.getName() || '', isPdf = /\.pdf$/i.test(n) || at.getContentType() === 'application/pdf';
          if (!isPdf) return;
          const signedName = SIGNED.test(n), kwName = KW.test(n);
          if (/sz[aá]mla|invoice|igazol|teljes[ií]t/i.test(n)) return;
          if (!(signedName && (kwName || body)) && !(byCrew && (kwName || body) && !DRAFT.test(n))) return;
          if (DRAFT.test(n) && !signedName) return;
          if (a.strict && !(signedName && kwName)) return;
          cands.push({ at: at, name: n, size: at.getSize(), date: Utilities.formatDate(m.getDate(), SHEET_TZ, 'yyyy-MM-dd'), ts: m.getDate().getTime(), byCrew: byCrew, signedName: signedName });
        });
      });
    });
    /* fajtánként (megnevezés) a legfrissebb aláírt példány */
    const best = {};
    cands.sort((x, y) => y.ts - x.ts).forEach(x => { const k = titleOf(x.name); if (!best[k]) best[k] = x; });
    Object.keys(best).forEach(k => { const x = best[k]; if (a.only && a.only.indexOf(c.id + '|' + k) < 0) return; plan.push({ crewId: c.id, crew: c.name, title: k, name: x.name, date: x.date, kb: Math.round(x.size / 1024), byCrew: x.byCrew, _x: x }); });
  });
  if (!a.dry) plan.forEach(p => {
    const b = p._x.at.copyBlob();
    crewDocSave_(u, { crewId: p.crewId, title: p.title, signedAt: p.date, name: p.name, mime: 'application/pdf', b64: Utilities.base64Encode(b.getBytes()), note: 'Gmailből begyűjtve' });
  });
  return { plan: plan.map(p => { const o = Object.assign({}, p); delete o._x; return o; }), skipped: readAll_('crew').filter(c => c.type !== 'Belsős' && c.email && !have[c.id] && !plan.some(p => p.crewId === c.id)).map(c => c.name), crewDocs: a.dry ? undefined : crewDocsList_() };
}
function crewDocGet_(u, a) {
  const d = readAll_('crewDocs').find(x => x.id === str_(a && a.id, 64)); if (!d) throw new Error('A szerződés nem található.');
  const b = DriveApp.getFileById(String(d.fileId)).getBlob();
  if (b.getBytes().length > 30 * 1024 * 1024) throw new Error('A fájl túl nagy a megnyitáshoz.');
  return { name: d.fileName || b.getName(), mime: b.getContentType() || d.mime || 'application/pdf', b64: Utilities.base64Encode(b.getBytes()) };
}
function crewDocRename_(u, a) {
  const title = str_(a && a.title, 120).replace(/\s+/g, ' ').trim();
  if (!title) throw new Error('Add meg a dokumentum nevét.');
  return withLock_(() => {
    const sh = sheetFor_('crewDocs'), d = readAll_('crewDocs').find(x => x.id === str_(a && a.id, 64));
    if (!d) throw new Error('A dokumentum nem található.');
    const old = d.title || '';
    d.title = title; putRow_('crewDocs', sh, d, findRow_(sh, d.id)); dbFlush_();
    logEvent_(u, 'Munkatársi dokumentum átnevezve', d.crewName || d.crewId, old + ' → ' + title);
    return { crewDocs: crewDocsList_() };
  });
}
function crewDocDelete_(u, a) {
  return withLock_(() => {
    const sh = sheetFor_('crewDocs'), d = readAll_('crewDocs').find(x => x.id === str_(a && a.id, 64));
    if (!d) return { crewDocs: crewDocsList_() };
    try { DriveApp.getFileById(String(d.fileId)).setTrashed(true); } catch (e) { }   // a kukába kerül (30 napig visszaállítható)
    sh.deleteRow(findRow_(sh, d.id)); dataBump_(); dbFlush_();
    logEvent_(u, 'Munkatársi szerződés törölve', d.crewName || d.crewId, d.title || '');
    return { crewDocs: crewDocsList_() };
  });
}

/* ===================== KERETSZERZŐDÉSEK (ügyfelenként) =====================
   Ha egy ügyféllel keretszerződés van, a projektjeinél nem kell külön szerződés (a lejárati dátumig, ha van). */
function fwSave_(u, a) {
  a = a || {};
  const client = str_(a.client, 160).replace(/\s+/g, ' ');
  if (client.length < 2) throw new Error('Hiányzik az ügyfél neve.');
  const url = str_(a.url, 500); if (url && !/^https:\/\//.test(url)) throw new Error('A link https:// kezdetű legyen.');
  let file = null;
  if (a.b64) {   // feltöltés a Projektek / Keretszerződések mappába
    if (String(a.b64).length > 41 * 1024 * 1024) throw new Error('A fájl legfeljebb 30 MB lehet.');
    const mime = /^[\w.+-]+\/[\w.+-]+$/.test(String(a.mime || '')) ? String(a.mime) : 'application/octet-stream';
    const name = str_(a.name, 150).replace(/[\\/]/g, '-') || 'keretszerzodes.pdf';
    const cf = clientFolder_(client);   // a főmappában: 02 Ügyfelek / <ügyfél> / Keretszerződés
    const folder = cf ? childFolder_(cf, 'Keretszerződés') : childFolder_(DriveApp.getFolderById(PROJECTS_FOLDER_ID), 'Keretszerződések');
    const ext = (/\.[a-z0-9]{2,5}$/i.exec(name) || ['.pdf'])[0];
    file = folder.createFile(Utilities.newBlob(Utilities.base64Decode(String(a.b64)), mime, cf ? (iso_(a.signedAt) || today_()) + '_' + shortName_(client) + '_keretszerzodes_KFT_alairt' + ext : client.replace(/[\\/]/g, '-') + ' – ' + name));
  }
  return withLock_(() => {
    const sh = sheetFor_('finFramework'), all = readAll_('finFramework');
    const old = (a.id && all.find(x => x.id === str_(a.id, 64))) || all.find(x => String(x.client).trim().toLowerCase() === client.toLowerCase());
    const r = Object.assign({ id: Utilities.getUuid(), client: client, url: '', fileName: '', fileId: '', signedAt: '', validTo: '', note: '', createdAt: now_(), createdBy: u.name, mode: '' }, old || {});
    r.client = client;
    if (a.mode !== undefined) r.mode = a.mode === 'nemkell' ? 'nemkell' : '';
    if (file) { r.url = file.getUrl(); r.fileName = str_(a.name, 150); r.fileId = file.getId(); }
    else if (a.url !== undefined && url !== r.url) { r.url = url; r.fileId = ''; r.fileName = url ? 'Link' : ''; }
    if (a.signedAt !== undefined) r.signedAt = iso_(a.signedAt);
    if (a.validTo !== undefined) r.validTo = iso_(a.validTo);
    if (a.note !== undefined) r.note = str_(a.note, 500);
    if (r.mode !== 'nemkell' && !r.url && !r.fileId) { if (old) sh.deleteRow(findRow_(sh, old.id)); dbFlush_(); return finPart_(['frameworks']); }   // se szerződés, se „nem kell”: nincs mit tárolni
    putRow_('finFramework', sh, r, old ? findRow_(sh, old.id) : 0);
    dbFlush_();
    logEvent_(u, 'Keretszerződés', client, old ? 'módosítva' : 'felvéve');
    return finPart_(['frameworks']);
  });
}
/** Az ügyfél mappája (02 Ügyfelek / <ügyfél>) – ha több szerződés van, ezt nyitja meg az app. */
function clientFolderUrl_(a) {
  const f = clientFolder_(str_(a && a.client, 160)); if (!f) throw new Error('Még nincs beállítva a LUMOS MOTION AUTOMATIZÁLT főmappa.');
  return { url: f.getUrl() };
}
/** Ügyfélmappák áttekintése: mappánként a link és a valódi szerződések listája (csak a Szerződések és Keretszerződés almappákból;
   a _munka piszkozatai, teljesítésigazolások, számlák, ajánlatok, szereplői nyilatkozatok nem számítanak). Egy évszám nélküli almappa (pl. több oldalas fotózott szerződés) egy szerződésnek számít. 10 percig gyorsítótárban. */
/* Nagy JSON tartós tárolása a Script-tulajdonságokban, darabolva (egy érték max. 9 KB) */
function bigPut_(key, str) { const P = PropertiesService.getScriptProperties(), n = Math.ceil(str.length / 8000), o = {}; for (let i = 0; i < n; i++) o[key + '_' + i] = str.slice(i * 8000, (i + 1) * 8000); o[key + '_n'] = String(n); P.setProperties(o); }
function bigGet_(key) { const P = PropertiesService.getScriptProperties(), n = Number(P.getProperty(key + '_n') || 0); if (!n) return ''; let s = ''; for (let i = 0; i < n; i++) s += P.getProperty(key + '_' + i) || ''; return s; }
/** Egy ügyfélmappa szerződései (Szerződések és Keretszerződés almappák). */
function clientDocsOf_(f) {
  const fmt = d => d ? Utilities.formatDate(d, SHEET_TZ, 'yyyy-MM-dd') : '';
  const walk = (f, kind, out, depth) => {
    const fi = f.getFiles(); while (fi.hasNext()) { const x = fi.next(); if (x.isTrashed && x.isTrashed()) continue; out.push({ name: x.getName(), url: x.getUrl(), kind: kind, date: (/^(\d{4}-\d{2}-\d{2})/.exec(x.getName()) || [])[1] || fmt(x.getDateCreated()) }); }
    const di = f.getFolders(); while (di.hasNext()) { const d = di.next(), n = d.getName();
      if (/^_munka/i.test(n)) continue;
      if (/^\d{4}$/.test(n) && depth < 3) walk(d, kind, out, depth + 1);
      else out.push({ name: n, url: d.getUrl(), kind: kind, folder: true, date: (/^(\d{4}-\d{2}-\d{2})/.exec(n) || [])[1] || fmt(d.getDateCreated()) }); }
  };
  const docs = [], sub = f.getFolders();
  while (sub.hasNext()) { const d = sub.next(), n = d.getName(); if (/^Szerződések$/i.test(n)) walk(d, 'sz', docs, 0); else if (/^Keretszerződés/i.test(n)) walk(d, 'keret', docs, 0); }
  docs.sort((x, y) => String(y.date).localeCompare(String(x.date)));
  return docs;
}
/** Gyors frissítés: csak az adott ügyfél mappáját olvassa újra, a többi a gyorsítótárból jön (a teljes bejárás lassú). */
function clientDocsRefresh_(client) {
  const res = clientDocs_({}), cf = client ? clientFolder_(client) : null;
  if (!cf) return res;
  const ent = { name: cf.getName(), url: cf.getUrl(), docs: clientDocsOf_(cf) }, i = (res.folders || []).findIndex(x => x.url === ent.url || x.name === ent.name);
  res.folders = res.folders || []; if (i >= 0) res.folders[i] = ent; else res.folders.push(ent); res.at = Date.now();
  const js = JSON.stringify(res); try { CacheService.getScriptCache().put('clientDocs_v2', js, 21600); } catch (e) { } try { bigPut_('CLIENT_DOCS', js); } catch (e) { }
  return res;
}
function clientDocs_(a) {
  const cache = CacheService.getScriptCache(), key = 'clientDocs_v2';
  if (!(a && a.force)) { const c = cache.get(key) || bigGet_('CLIENT_DOCS'); if (c) { try { return JSON.parse(c); } catch (e) { } } }
  const root = lumosRoot_(); if (!root) return { folders: [] };
  const base = findFolder_(root, '02 Ügyfelek'); if (!base) return { folders: [] };
  const out = [], it = base.getFolders();
  while (it.hasNext()) { const f = it.next(); out.push({ name: f.getName(), url: f.getUrl(), docs: clientDocsOf_(f) }); }
  const res = { folders: out, at: Date.now() }, js = JSON.stringify(res);
  try { cache.put(key, js, 21600); } catch (e) { }
  try { bigPut_('CLIENT_DOCS', js); } catch (e) { }
  return res;
}
/* Helyszínkereső: Google geokódoló (a cégek, intézmények angol vagy magyar nevét is ismeri); 6 órás gyorsítótár */
function geoSearch_(a) {
  const q = str_(a && a.q, 160); if (q.length < 3) return { items: [] };
  const c = CacheService.getScriptCache(), key = 'geo_' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, q.toLowerCase()));
  const hit = c.get(key); if (hit) return JSON.parse(hit);
  let items = [];
  try {
    const r = Maps.newGeocoder().setRegion('hu').setLanguage('hu').setBounds(45.7, 16.1, 48.6, 22.9).geocode(q);
    items = (r && r.results || []).slice(0, 5).map(x => {
      const poi = (x.address_components || []).find(k => (k.types || []).some(t => t === 'point_of_interest' || t === 'establishment' || t === 'premise'));
      const addr = String(x.formatted_address || '').replace(/,\s*Magyarország$/, '');
      return poi && addr.indexOf(poi.long_name) < 0 ? poi.long_name + ', ' + addr : addr;
    }).filter(Boolean);
  } catch (e) { items = []; }
  const out = { items: items };
  try { c.put(key, JSON.stringify(out), 21600); } catch (e) { }
  return out;
}
/* ===== Teljesítésigazolás (TIG) =====
   Az ügyfél adott havi munkáit összegző PDF a megszokott formában; az ügyfél mappájába kerül: 02 Ügyfelek / <ügyfél> / Teljesítésigazolások / <év>. */
const TIG_ISSUERS_ = {
  kft: { name: 'Lumos Motion Kft.', seat: '1136 Budapest, Tátra utca 20/B 3/5', tax: '32701573-2-41', rep: 'Egri Ervin, ügyvezető', code: 'KFT' },
  ev: { name: 'Egri Ervin E.V.', seat: '1136 Budapest, Tátra utca 20/B 3/5', tax: '92286571-1-41', rep: 'Egri Ervin', code: 'EV' }
};
function tigCreate_(u, a) {
  a = a || {};
  const h = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const ft = n => { const v = Math.round(Number(n) || 0); return (v < 0 ? '−' : '') + String(Math.abs(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' Ft + ÁFA'; };   // a kedvezmény negatív tétel
  const client = str_(a.client, 160); if (client.length < 2) throw new Error('Válaszd ki az ügyfelet.');
  const month = /^\d{4}-\d{2}$/.test(String(a.month || '')) ? String(a.month) : ''; if (!month) throw new Error('Hiányzik a hónap.');
  const iss = TIG_ISSUERS_[a.issuer === 'ev' ? 'ev' : 'kft'];
  const rows = (Array.isArray(a.rows) ? a.rows : []).slice(0, 80).map(r => ({ period: str_(r.period, 60), task: str_(r.task, 300), link: /^https:\/\//i.test(String(r.link || '')) ? str_(r.link, 500) : '', amount: Math.round(Number(r.amount) || 0), pid: str_(r.pid, 64) })).filter(r => r.task);
  if (!rows.length) throw new Error('Legalább egy tétel kell.');
  const total = rows.reduce((s, r) => s + r.amount, 0);
  const MN = ['Január', 'Február', 'Március', 'Április', 'Május', 'Június', 'Július', 'Augusztus', 'Szeptember', 'Október', 'November', 'December'];
  /* több hónap egy TIG-en (Ervin, 2026-12-10: évzáráskor a decemberi, már teljesített munka is a novemberivel együtt) */
  const monthTo = /^\d{4}-\d{2}$/.test(String(a.monthTo || '')) && String(a.monthTo) > month ? String(a.monthTo) : '';
  const mLabel = month.slice(0, 4) + ' ' + MN[Number(month.slice(5, 7)) - 1] + (monthTo ? ' – ' + (monthTo.slice(0, 4) !== month.slice(0, 4) ? monthTo.slice(0, 4) + ' ' : '') + MN[Number(monthTo.slice(5, 7)) - 1] : '');
  const kelt = iso_(a.date) || today_();
  const cSeat = str_(a.clientAddress, 300).replace(/[.;,\s]+$/, ''), cTax = str_(a.clientTax, 20), cRep = str_(a.clientRep, 120);
  const html = '<html><head><meta charset="utf-8"><style>body{font-family:Georgia,"Times New Roman",serif;font-size:11pt;color:#222;margin:36px 48px}'
    + '.top{font-size:8pt;color:#777;border-bottom:2px solid #8a1c1c;padding-bottom:4px;margin-bottom:28px}h1{text-align:center;font-size:20pt;margin:0 0 4px}.sub{text-align:center;font-size:10pt;margin-bottom:22px}'
    + 'p{text-align:justify;line-height:1.55}table{border-collapse:collapse;width:100%;margin:8px 0 18px;font-size:10pt}th,td{border:1px solid #444;padding:5px 7px;vertical-align:middle}th{background:#f2f2f2}td.c{text-align:center}td.r{text-align:right;white-space:nowrap}'
    + 'a{color:#1a4fa0}.sig{margin-top:56px;width:100%;border:0}.sig td{border:0;width:50%;text-align:center;padding-top:6px;font-size:10pt}.sig .ln{border-top:1px solid #444;width:70%;margin:0 auto 4px}.small{font-size:8pt;color:#555}</style></head><body>'
    + '<div class="top">' + h(client) + ' – ' + h(iss.name) + ' – Teljesítés igazolás</div>'
    + '<h1>Teljesítés Igazolás</h1><div class="sub">' + h(client) + ' – ' + h(iss.name) + ' – TIG – ' + h(mLabel) + '</div>'
    + '<p>E jegyzőkönyv rögzíti, hogy a <b>' + h(client) + '</b> Megrendelő' + ((cSeat || cTax) ? ' (' + [cSeat ? 'székhely: ' + h(cSeat) : '', cTax ? 'adószám: ' + h(cTax) : ''].filter(String).join('; ') + ')' : '') + ' által, <b>' + h(iss.name) + '</b> (székhely: ' + h(iss.seat) + '; adószám: ' + h(iss.tax) + ') szolgáltatási feladatok maradéktalanul teljesültek. A megrendelő a hiánytalan és pontos teljesítést elismeri.</p>'
    + '<p><b>Elvégzett feladatok:</b></p><table><tr><th>Időszak</th><th>Feladat</th><th>Díjazás</th></tr>'
    + rows.map(r => '<tr><td class="c">' + h(r.period) + '</td><td class="c">' + h(r.task) + (r.link ? '<br><a href="' + h(r.link) + '">' + h(r.link) + '</a>' : '') + '</td><td class="r">' + ft(r.amount) + '</td></tr>').join('')
    + '<tr><td></td><td class="r"><b>Díjazás összesen:</b></td><td class="r"><b>' + ft(total) + '</b></td></tr></table>'
    + '<p>Teljesítéskor: fizetendő, a számla átvételétől számított 8 naptári napon belül.</p><p>Kelt: Budapest, ' + h(kelt.replace(/-/g, '.')) + '</p>'
    + '<table class="sig"><tr><td><div class="ln"></div>' + h(iss.name) + '<div class="small">Képviseli: ' + h(iss.rep) + '<br><b>Szolgáltató</b></div></td><td><div class="ln"></div>' + h(client) + '<div class="small">' + (cRep ? 'Képviseli: ' + h(cRep) + '<br>' : '') + '<b>Megrendelő</b></div></td></tr></table>'
    + '</body></html>';
  if (a.preview) return { html: html, total: total };   // előnézet: fájl nélkül
  const pdf = Utilities.newBlob(html, 'text/html', 'tig.html').getAs('application/pdf');
  const cf = clientFolder_(client); if (!cf) throw new Error('Még nincs beállítva a főmappa.');
  const folder = folderPath_(cf, 'Teljesítésigazolások/' + month.slice(0, 4), {});
  const name = uniqueName_(folder, shortName_(iss.name).replace(/-E-V$/, '-EV') + '-' + shortName_(client) + '_TIG_' + month + '.pdf');   // pl. Lumos-Motion-Kulcsár-Akadémia_TIG_2026-10.pdf
  const f = folder.createFile(pdf.setName(name));
  try { CacheService.getScriptCache().remove('clientDocs_v2'); } catch (e) { }
  const rec = { id: Utilities.getUuid(), client: client, month: month, issuer: a.issuer === 'ev' ? 'ev' : 'kft', projectIds: rows.map(r => r.pid).filter(String).filter((x, i, l) => l.indexOf(x) === i).join(','),
    rows: JSON.stringify(rows), total: total, url: f.getUrl(), fileId: f.getId(), fileName: name, status: 'kiallitva', approvedAt: '', invoiceNo: '', createdAt: now_(), createdBy: u.name, clientAddress: cSeat, clientTax: cTax };
  withLock_(() => { putRow_('finTig', sheetFor_('finTig'), rec, 0); dataBump_(); dbFlush_(); });
  logEvent_(u, 'Teljesítésigazolás', client, mLabel + ' · ' + rows.length + ' tétel · ' + total + ' Ft');
  return Object.assign(finPart_(['tigs']), { url: f.getUrl(), name: name, total: total, tig: rec });
}
/** TIG elküldése e-mailben a PDF-fel (a küldő a bejelentkezett felhasználó, ha a címe álnévként be van állítva). a: {id, to, cc, subject, text} */
/** A kiküldött (jóváhagyásra váró) TIG-ekre érkezett válaszok a Gmailből: ki, mikor, mit írt, és jóváhagyásnak tűnik-e. */
function tigReplies_(u) {
  const out = {}, me = String(Session.getEffectiveUser().getEmail() || '').toLowerCase();
  readAll_('finTig').filter(t => t.status === 'kikuldve' && t.sentAt && t.sentTo).slice(0, 15).forEach(t => {
    const addrs = String(t.sentTo).split(/[,;]\s*/).map(x => x.trim().toLowerCase()).filter(x => /@/.test(x)); if (!addrs.length) return;
    const d = String(t.sentAt).slice(0, 10).replace(/-/g, '/');
    let threads = []; try { threads = GmailApp.search('from:(' + addrs.join(' OR ') + ') after:' + d + ' (teljesítésigazolás OR TIG OR jóváhagy)', 0, 8); } catch (e) { return; }
    let best = null;
    threads.forEach(th => th.getMessages().forEach(m => {
      const from = String(m.getFrom() || ''), fe = (/<([^>]+)>/.exec(from) || [, from])[1].trim().toLowerCase();
      if (fe === me || addrs.indexOf(fe) < 0) return;
      const dt = m.getDate(); if (Utilities.formatDate(dt, SHEET_TZ, 'yyyy-MM-dd HH:mm:ss') < String(t.sentAt)) return;
      if (best && best.dt > dt) return;
      const body = String(m.getPlainBody() || '').split(/\n\s*(?:>|On .+wrote:|.+ ezt írta|-----Original|Feladó:|From:)/)[0].replace(/\s+/g, ' ').trim().slice(0, 300);
      best = { dt: dt, from: from.replace(/<[^>]+>/, '').replace(/"/g, '').trim() || fe, at: Utilities.formatDate(dt, SHEET_TZ, 'yyyy-MM-dd HH:mm'), text: body,
        approve: /jóváhagy|rendben|elfogad|egyetért|mehet|oké|\bok\b|aláír|köszön/i.test(body) && !/nem (fogad|hagy)|javít|hibá|módosít/i.test(body) };
    }));
    if (best) { delete best.dt; out[t.id] = best; }
  });
  return out;
}
function tigSend_(u, a) {
  a = a || {};
  const t = readAll_('finTig').find(x => x.id === str_(a.id, 64)); if (!t) throw new Error('A teljesítésigazolás nem található.');
  const okMail = s => String(s || '').split(/[,;]\s*/).map(x => x.trim()).filter(Boolean);
  const to = okMail(a.to), cc = okMail(a.cc);
  if (!to.length) throw new Error('Add meg a címzettet.');
  if (!to.concat(cc).every(e => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e))) throw new Error('Hibás e-mail-cím.');
  const fid = t.fileId || ((/\/d\/([\w-]{20,})/.exec(String(t.url || '')) || [])[1]);
  if (!fid) throw new Error('Nem található a TIG PDF-je a Drive-ban.');
  const pdf = DriveApp.getFileById(fid).getBlob().setName(t.fileName || 'TIG.pdf');
  const text = str_(a.text, 5000).replace(/\s+$/, ''), sig = signatureFor_(u), esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const html = '<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;color:#111;line-height:1.5">' + mailTextHtml_(text) + '</div>' + (sig ? '<br>' + sig.html : '');   // egy üres sor a szöveg és az aláírás („Üdvözlettel,”) között
  const opts = mailOptsFor_(u, html); delete opts.__actor; opts.attachments = [pdf]; if (cc.length) opts.cc = cc.join(',');
  sendAs_(to.join(','), subj_(str_(a.subject, 200) || 'Teljesítésigazolás'), text + (sig ? '\n\n' + sig.text : ''), opts);
  withLock_(() => { tigMark_(t.id, Object.assign({ sentAt: now_(), sentTo: to.concat(cc).join(', ') }, t.status === 'kiallitva' ? { status: 'kikuldve' } : {})); dbFlush_(); });
  logEvent_(u, 'Teljesítésigazolás', t.client, 'E-mailben elküldve: ' + to.join(', '));
  return finPart_(['tigs']);
}
/** TIG állapotának módosítása (zárolás alatt hívandó). */
function tigMark_(id, patch) { const sh = sheetFor_('finTig'), row = findRow_(sh, id); if (!row) return; const r = readRow_('finTig', sh, row); Object.assign(r, patch); putRow_('finTig', sh, r, row); dataBump_(); }
/** a: {id, action: 'approve' | 'unapprove' | 'delete'} */
function tigSave_(u, a) {
  const id = str_(a && a.id, 64), act = String(a && a.action || '');
  withLock_(() => {
    const sh = sheetFor_('finTig'), row = findRow_(sh, id); if (!row) throw new Error('A teljesítésigazolás nem található.');
    const r = readRow_('finTig', sh, row);
    if (act === 'delete') { if (r.status === 'szamlazva') throw new Error('Már kiállítottál számlát erre a TIG-re.'); sh.deleteRow(row); }
    else if (act === 'approve') { if (r.status !== 'szamlazva') { r.status = 'jovahagyva'; r.approvedAt = today_(); putRow_('finTig', sh, r, row); } }
    else if (act === 'unapprove') { if (r.status === 'jovahagyva') { r.status = 'kikuldve'; r.approvedAt = ''; putRow_('finTig', sh, r, row); } }
    else if (act === 'send') { if (r.status === 'kiallitva' || !r.status) { r.status = 'kikuldve'; putRow_('finTig', sh, r, row); } }
    else if (act === 'unsend') { if (r.status === 'kikuldve') { r.status = 'kiallitva'; putRow_('finTig', sh, r, row); } }
    else throw new Error('Ismeretlen művelet.');
    dataBump_(); dbFlush_();
    logEvent_(u, 'Teljesítésigazolás', r.client, (act === 'delete' ? 'Törölve (a PDF megmarad): ' : act === 'approve' ? 'Jóváhagyva: ' : act === 'send' ? 'Elküldve: ' : act === 'unsend' ? 'Elküldés visszavonva: ' : 'Jóváhagyás visszavonva: ') + r.month);
  });
  return finPart_(['tigs']);
}
/** Ügyfél szerződésének törlése: a Drive-fájl a kukába kerül (30 napig visszaállítható), a hivatkozások lekerülnek a projektekről / keretszerződésből.
    Csak olyan fájl törölhető, amely az ügyfélmappák szerződései között szerepel, vagy az app rögzítette. a: {url} */
/** Ügyfélszerződés feltöltése a választott módon: keretszerződésként (fwSave_) vagy egyéb szerződésként (02 Ügyfelek / <ügyfél> / Szerződések / <év>).
 *  replace: egy meglévő szerződés (Drive-fájl) helyett – a rá mutató hivatkozások az újra állnak át, a régi fájl a Drive kukába kerül. */
function clientDocUpload_(u, a) {
  a = a || {};
  const client = str_(a.client, 160).replace(/\s+/g, ' '); if (client.length < 2) throw new Error('Hiányzik az ügyfél neve.');
  const b64 = String(a.b64 || ''); if (!b64) throw new Error('Nincs feltöltendő fájl.'); if (b64.length > 41 * 1024 * 1024) throw new Error('A fájl legfeljebb 30 MB lehet.');
  const did = x => (/[-\w]{25,}/.exec(String(x || '')) || [])[0] || '', rep = did(a.replace);
  if (rep) { const fw = readAll_('finFramework').some(r => r.fileId === rep || did(r.url) === rep), bl = readAll_('finBilling').some(r => r.contractFileId === rep || did(r.contractUrl) === rep);
    if (!fw && !bl && !(clientDocs_({}).folders || []).some(f => (f.docs || []).some(d => !d.folder && did(d.url) === rep))) throw new Error('A lecserélendő fájl nem szerepel az ügyfél szerződései között.'); }
  let newId = '', newUrl = '';
  const name = str_(a.name, 150).replace(/[\\/]/g, '-') || 'szerzodes.pdf';
  if (a.plain) {   // kísérőfájl (pl. a szerződés szerkeszthető .docx változata): csak a mappába kerül, nyilvántartás nélkül, a megadott néven
    const mime = /^[\w.+-]+\/[\w.+-]+$/.test(String(a.mime || '')) ? String(a.mime) : 'application/octet-stream';
    const cf = clientFolder_(client); if (!cf) throw new Error('Az ügyfél mappája nem található.');
    const folder = folderPath_(cf, 'Szerződések/' + today_().slice(0, 4), {});
    const f = folder.createFile(Utilities.newBlob(Utilities.base64Decode(b64), mime, uniqueName_(folder, name)));
    return { ok: true, url: f.getUrl(), id: f.getId(), name: f.getName() };
  }
  if (a.kind === 'keret' && !a.draft) {
    fwSave_(u, { client: client, b64: b64, name: name, mime: a.mime });
    const r = readAll_('finFramework').find(x => String(x.client).trim().toLowerCase() === client.toLowerCase()); newId = r ? r.fileId : ''; newUrl = r ? r.url : '';
  } else {
    const mime = /^[\w.+-]+\/[\w.+-]+$/.test(String(a.mime || '')) ? String(a.mime) : 'application/octet-stream', ext = (/\.[a-z0-9]{2,5}$/i.exec(name) || ['.pdf'])[0];
    const cf = clientFolder_(client); if (!cf) throw new Error('Az ügyfél mappája nem található.');
    const folder = folderPath_(cf, 'Szerződések/' + today_().slice(0, 4), {});
    const f = folder.createFile(Utilities.newBlob(Utilities.base64Decode(b64), mime, uniqueName_(folder, today_() + '_' + shortName_(client) + (a.kind === 'keret' ? '_keretszerzodes_KFT' : '_szerzodes_KFT') + ext)));   // a.draft: aláíratlan tervezet (kiküldve / csak mentve) – nem „_alairt”, és nem kerül a keretszerződés-nyilvántartásba (2026-12-14)
    newId = f.getId(); newUrl = f.getUrl();
  }
  let trashed = false;
  if (rep && newId && rep !== newId) {
    withLock_(() => {
      const fsh = sheetFor_('finFramework');
      readAll_('finFramework').filter(r => r.fileId === rep || did(r.url) === rep).forEach(r => { const row = findRow_(fsh, r.id); if (!row) return; const x = readRow_('finFramework', fsh, row); Object.assign(x, { url: newUrl, fileId: newId, fileName: name }); putRow_('finFramework', fsh, x, row); });
      const bsh = sheetFor_('finBilling');
      readAll_('finBilling').filter(r => r.contractFileId === rep || did(r.contractUrl) === rep).forEach(r => { const row = findRow_(bsh, r.id); if (!row) return; const x = readRow_('finBilling', bsh, row); Object.assign(x, { contractUrl: newUrl, contractFileId: newId, contractName: name, contractAt: now_(), contractBy: u.name, updatedAt: now_(), updatedBy: u.name }); putRow_('finBilling', bsh, x, row); });
      dbFlush_();
    });
    try { DriveApp.getFileById(rep).setTrashed(true); trashed = true; } catch (e) { }
  }
  const docs = clientDocsRefresh_(client);
  logEvent_(u, 'Szerződés feltöltve', client, (a.kind === 'keret' ? 'keretszerződés' : 'szerződés') + (rep ? ' – a korábbi helyett' + (trashed ? ' (a régi a Drive kukába került)' : '') : ''));
  return Object.assign(finPart_(['frameworks', 'billing']), { folders: docs.folders, at: docs.at, replaced: !!rep, trashed: trashed });
}
function clientDocDelete_(u, a) {
  const raw = str_(a && a.url, 500), id = (/[-\w]{25,}/.exec(raw) || [])[0];
  if (!id) throw new Error('Ismeretlen fájl.');
  const did = x => (/[-\w]{25,}/.exec(String(x || '')) || [])[0] || '';
  let known = false, name = '';
  withLock_(() => {
    const fsh = sheetFor_('finFramework');
    readAll_('finFramework').filter(r => r.fileId === id || did(r.url) === id).forEach(r => { known = true; name = name || r.client; const row = findRow_(fsh, r.id); if (row) fsh.deleteRow(row); dataBump_(); });
    const bsh = sheetFor_('finBilling');
    readAll_('finBilling').filter(r => r.contractFileId === id || did(r.contractUrl) === id).forEach(r => { known = true; const row = findRow_(bsh, r.id); if (!row) return;
      const x = readRow_('finBilling', bsh, row); Object.assign(x, { contractUrl: '', contractFileId: '', contractName: '', contractAt: '', contractBy: '', updatedAt: now_(), updatedBy: u.name }); putRow_('finBilling', bsh, x, row); });
    dbFlush_();
  });
  if (!known && a && a.client) { const cf = clientFolder_(str_(a.client, 160)); known = !!cf && clientDocsOf_(cf).some(d => !d.folder && did(d.url) === id); }   // gyors: csak az ügyfél saját mappája
  if (!known) { const docs = clientDocs_({}); known = (docs.folders || []).some(f => (f.docs || []).some(d => !d.folder && did(d.url) === id)); }
  if (!known) throw new Error('Ez a fájl nem szerepel az ügyfelek szerződései között.');
  let trashed = false;
  try { const f = DriveApp.getFileById(id); name = f.getName(); f.setTrashed(true); trashed = true; } catch (e) { }
  const docs = a && a.client ? clientDocsRefresh_(str_(a.client, 160)) : clientDocs_({});
  logEvent_(u, 'Szerződés törölve', name, trashed ? 'A Drive-fájl a kukába került' : 'Csak a hivatkozás került le');
  return Object.assign(finPart_(['frameworks', 'billing']), { folders: docs.folders, at: docs.at, trashed: trashed });
}
function fwDelete_(u, a) {
  withLock_(() => { const sh = sheetFor_('finFramework'), row = findRow_(sh, str_(a && a.id, 64)); if (!row) throw new Error('A keretszerződés nem található.'); const r = readRow_('finFramework', sh, row); sh.deleteRow(row); dataBump_(); dbFlush_(); logEvent_(u, 'Keretszerződés törölve', r.client, 'a Drive-fájl megmarad'); });
  return finPart_(['frameworks']);
}



/* ===== Számlatörténet ügyfelenként: az összes számla a számlázz.hu-ból (sorszám szerint végigkérdezve, darabokban) =====
 * Tárolás: bigPut_('SZ_HIST') = { inv: {sorszám: [kelt, vevő, adószám, cím, nettó, bruttó, tételek, típus, e-mail]}, pos: {"LUMOS-2025": {n, done}} } */
const SZ_HIST_PREFIXES_ = ['LUMOS', 'E-LUMOS'], SZ_HIST_FROM_ = 2021;
function szHistLoad_() { try { const h = JSON.parse(bigGet_('SZ_HIST') || '{}'); h.inv = h.inv || {}; h.pos = h.pos || {}; return h; } catch (e) { return { inv: {}, pos: {} }; } }
function szHistScan_(u, a) {
  const key = szNeedKey_(), h = szHistLoad_(), started = Date.now(), y0 = Number(today_().slice(0, 4)), B = 20;
  if (a && a.reset) { h.inv = {}; h.pos = {}; }
  const req = no => { const payload = {}; payload['action-szamla_agent_xml'] = Utilities.newBlob(szXmlHead_('xmlszamlaxml', 'agentxml') + szEl_('szamlaagentkulcs', key) + szEl_('szamlaszam', no) + szEl_('pdf', 'false') + '</xmlszamlaxml>', 'text/xml', 'request.xml');
    return { url: SZAMLAZZ_URL, method: 'post', muteHttpExceptions: true, payload: payload }; };
  let partial = false;
  outer: for (const pf of SZ_HIST_PREFIXES_) for (let y = y0; y >= SZ_HIST_FROM_; y--) {
    const k = pf + '-' + y, st = h.pos[k] || (h.pos[k] = { n: 1, done: false, found: 0 });
    if (st.done && y < y0) continue;   // a folyó év mindig újra megnézi a végét (új számlák)
    let miss = 0; st.done = false;
    while (true) {
      if (Date.now() - started > 22000) { partial = true; break outer; }
      const nos = []; for (let i = 0; i < B; i++) nos.push(k + '-' + (st.n + i));
      let res; try { res = UrlFetchApp.fetchAll(nos.map(req)); } catch (e) { partial = true; break outer; }
      let last = -1;
      for (let i = 0; i < nos.length; i++) {
        const hd = res[i].getAllHeaders ? res[i].getAllHeaders() : res[i].getHeaders(), err = Object.keys(hd || {}).some(x => x.toLowerCase() === 'szlahu_error_code');
        let r = null; if (!err && res[i].getResponseCode() === 200) { try { r = szParseQuery_(res[i].getContentText('UTF-8'), nos[i], false); } catch (e) { r = null; } }
        if (r) { h.inv[r.no || nos[i]] = [r.date, r.buyer, r.buyerTax || '', r.buyerAddr || '', r.invNet, r.invGross, (r.itemNames || []).join(' · ').slice(0, 300), r.kind, r.buyerEmail || '']; st.found++; last = i; miss = 0; }
        else miss++;
      }
      if (last >= 0) st.n += last + 1; else st.n += 0;
      if (last < 0 || miss >= 3) { st.done = true; break; }   // 3 egymás utáni hiány (vagy egy üres köteg): vége a sorozatnak
    }
  }
  h.at = now_(); h.full = !partial;
  bigPut_('SZ_HIST', JSON.stringify(h));
  return { partial: partial, count: Object.keys(h.inv).length, pos: h.pos };
}
const clNorm2_ = v => String(v || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/["'„”.,]/g, ' ').replace(/\b(kft|zrt|bt|nyrt|kht|nonprofit|egyesulet|alapitvany|ev)\b/g, ' ').replace(/\s+/g, ' ').trim();
const tax8_ = v => String(v || '').replace(/\D/g, '').slice(0, 8);
/** A számlatörténet vevői, a hozzájuk tartozó ügyféllel (adószám, majd név szerint). */
function szHistBuyers_() {
  const h = szHistLoad_(), cls = readAll_('clients'), out = {};
  Object.keys(h.inv).forEach(no => { const v = h.inv[no], key = tax8_(v[2]) || 'n:' + clNorm2_(v[1]);
    const o = out[key] || (out[key] = { name: v[1], tax: v[2], addr: v[3], email: v[8] || '', count: 0, net: 0, last: '' });
    o.count++; o.net += Number(v[4]) || 0; if (v[0] > o.last) { o.last = v[0]; o.name = v[1]; o.addr = v[3] || o.addr; o.tax = v[2] || o.tax; } });
  return Object.keys(out).map(k => { const o = out[k], c = cls.find(x => (tax8_(o.tax) && tax8_(x.tax) === tax8_(o.tax)) || clNorm2_(x.name) === clNorm2_(o.name)); return Object.assign(o, { clientId: c ? c.id : '', client: c ? c.name : '' }); })
    .sort((x, y) => y.net - x.net);
}
/** Egy ügyfél számlái (számlázz.hu-történet + az appban rögzítettek, pl. E.V.), projekttel vagy a tételek nevével. a: {name} */
/** Azonnali cégkereső a saját adatainkból: ügyfelek, projektek ügyféladatai, minden számlázz.hu-s vevő (adószámmal), app-számlák vevői.
    Egyszer letölti a felület, utána gépelés közben helyben szűr (nincs várakozás). */
function companyIndex_() {
  const out = {}, k = (n, t) => { const t8 = String(t || '').replace(/\D/g, '').slice(0, 8); return t8.length === 8 ? 't' + t8 : 'n' + String(n || '').trim().toLowerCase().replace(/\s+/g, ' '); };
  const add = (n, t, a, src) => { n = String(n || '').trim(); if (n.length < 2) return; const key = k(n, t), o = out[key];
    if (!o) out[key] = { n: n, t: String(t || '').trim(), a: String(a || '').trim(), s: src };
    else { if (!o.t && t) o.t = String(t).trim(); if (!o.a && a) o.a = String(a).trim(); if (src === 'ügyfél') { o.n = n; o.s = src; } } };
  readAll_('clients').forEach(c => add(c.name, c.tax, c.address, 'ügyfél'));
  readAll_('projects').forEach(p => add(p.client, p.clientTax, p.clientAddress, 'projekt'));
  try { const h = szHistLoad_(); Object.keys(h.inv).forEach(no => { const v = h.inv[no]; add(v[1], v[2], '', 'számla'); }); } catch (e) {}
  try { readAll_('finInvoice').forEach(x => add(x.buyer, x.buyerTax || '', x.buyerAddress || '', 'számla')); } catch (e) {}
  const nk = n => String(n || '').trim().toLowerCase().replace(/\s+/g, ' ').replace(/[.,]/g, ''), byName = {};
  Object.keys(out).forEach(key => { if (key[0] === 't') byName[nk(out[key].n)] = out[key]; });
  Object.keys(out).forEach(key => { if (key[0] !== 'n') return; const t = byName[nk(out[key].n)]; if (t) { if (!t.a && out[key].a) t.a = out[key].a; delete out[key]; } });   // ugyanaz a cég adószám nélkül is: összevonva
  return Object.keys(out).map(key => out[key]);
}
function clientInvoices_(a) {
  const name = str_(a && a.name, 160).trim(); if (!name) return { items: [] };
  const c = readAll_('clients').find(x => String(x.name || '').trim().toLowerCase() === name.toLowerCase()) || { name: name, tax: '' };
  const t8 = tax8_(c.tax), nn = clNorm2_(c.name), mine = (buyer, tax) => (t8 && tax8_(tax) === t8) || clNorm2_(buyer) === nn;
  const h = szHistLoad_(), app = readAll_('finInvoice'), byNo = {}; app.forEach(x => { byNo[x.no] = x; });
  const pn = {}, pc = {}; readAll_('projects').forEach(p => { pn[p.id] = p.name; pc[p.id] = String(p.client || '').trim().toLowerCase(); });
  const projOf = x => x ? invTargets_(x).map(t => pn[t.projectId]).filter(Boolean) : [];
  const items = [];
  Object.keys(h.inv).forEach(no => { const v = h.inv[no]; if (!mine(v[1], v[2])) return; const ax = byNo[no];
    items.push({ no: no, date: v[0], net: Number(v[4]) || 0, gross: Number(v[5]) || 0, kind: v[7], projects: projOf(ax), what: v[6] }); });
  app.forEach(x => { if (h.inv[x.no] || x.kind === 'dijbekero' || x.kind === 'storno') return; if (!mine(x.buyer, '') && !invTargets_(x).some(t => pc[t.projectId] === name.toLowerCase())) return;
    items.push({ no: x.no, date: x.date, net: Number(x.invNet) || 0, gross: Number(x.invGross) || 0, kind: x.kind, projects: projOf(x), what: (() => { try { const l = JSON.parse(x.items || '[]'); return Array.isArray(l) ? l.map(i => i && i.name).filter(Boolean).join(' · ') : String(x.items || ''); } catch (e) { return String(x.items || ''); } })() }); });
  items.sort((x, y) => String(y.date).localeCompare(String(x.date)));
  return { items: items, total: items.reduce((s2, x) => s2 + x.net, 0), at: h.at || '', full: !!h.full };
}

/** A kiállított számla / díjbekérő kiküldése a Lumos címéről (a számlázz.hu helyett), PDF melléklettel. (Ervin, 2026-11-14) */
function szInvoiceMail_(u, o) {
  let b64 = o.pdfB64;
  if (!b64) { const q = szQuery_(o.no, true); b64 = q && q.pdf; }
  if (!b64) throw new Error('A számlázz.hu nem adta vissza a PDF-et – a levél nem ment ki.');
  const blob = Utilities.newBlob(Utilities.base64Decode(b64), 'application/pdf', String(o.no).replace(/[^\w.-]+/g, '_') + '.pdf');
  const label = SZ_KIND_LABEL_[o.kind] || 'Számla', lbl = label.toLowerCase();
  const p = o.projectId ? readAll_('projects').find(x => x.id === o.projectId) : null, pn = p ? String(p.name || '') : '';
  const ft = n => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' Ft';
  const dd = String(o.due || '').replace(/^(\d{4})-(\d{2})-(\d{2})$/, '$1. $2. $3.');
  const fn = p && p.contactName ? huFirst_(p.contactName) : '';
  const lines = [fn ? 'Kedves ' + fn + '!' : 'Sziasztok!', '', 'Csatolva küldöm ' + huArt_(o.no) + ' ' + o.no + ' számú ' + ({ szamla: 'számlát', dijbekero: 'díjbekérőt', eloleg: 'foglalószámlát', vegszamla: 'végszámlát' }[o.kind] || lbl + 'ot') + (pn ? ' (' + pn + ')' : '') + '.', '',
    'Nettó összeg: ' + ft(o.net), 'Fizetendő: ' + ft(o.gross) + ' (bruttó)', dd ? 'Fizetési határidő: ' + dd : null, o.payMethod ? 'Fizetési mód: ' + o.payMethod : null].filter(l => l !== null).concat(/átutal/i.test(String(o.payMethod || '')) ? ['Közleménybe kérlek, írd be: ' + o.no] : []).concat(['', 'Ha bármi kérdésed van, válaszolj erre a levélre.']);
  const fillNo = t => String(t).replace(/a\(z\)\s*\[számlaszám\]/g, huArt_(o.no) + ' ' + o.no).split('[számlaszám]').join(o.no).split('[invoice no.]').join(o.no);   // angol levélben [invoice no.]   // a szerkesztett levélben a sorszám helye
  let body = o.text ? fillNo(o.text) : lines.join('\n');
  if (/átutal/i.test(String(o.payMethod || '')) && body.indexOf(String(o.no)) >= 0 && !/közlemény/i.test(body)) body = body.replace(/(Fizetési mód:[^\n]*)/, '$1\nKözleménybe kérlek, írd be: ' + o.no);   /* a korábban szerkesztett levélbe is bekerül */
  let sig = signatureFor_(u);
  if (sig && o.lang === 'en') sig = sigEn_(sig, u.name);   /* angol levél: teljes angol aláírás (Best regards, Managing Director, Phone:, angol névsorrend) – Ervin, 2026-12-10 */
  /* a kiküldő ablakban formázott levél (félkövér, dőlt, szín, lista… – ugyanaz a szerkesztő, mint a többi levélnél; Ervin, 2026-12-10) */
  const text = bbStrip(body).replace(/\*\*(?=\S)(.+?)\*\*/g, '$1') + (sig ? '\n\n' + sig.text : '');
  const html = '<div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.55">' + mdMailUrl_(body) + '</div>' + (sig ? '<br>' + sig.html : '');
  const subj = o.subject ? fillNo(o.subject) : label + ' – ' + o.no + (pn ? ' – ' + pn : '') + ' – Lumos Motion';
  const ok = gmailSend_(o.buyer.email.split(/[;]\s*/).join(','), subj, text, { htmlBody: html, attachments: [blob], name: (u && u.name ? u.name + ' · ' : '') + 'Lumos Motion', replyTo: /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(u && u.email || '')) ? u.email : undefined }, 'invoice');
  if (!ok) throw new Error('Az e-mail-küldés szünetel – a levél nem ment ki.');
  return { ok: true, to: o.buyer.email };
}

/** Átutalásnál a számla/díjbekérő megjegyzésébe: a közleményben a teljes sorszámot kérjük (a banki párosításhoz). A sorszámot a számlázz.hu a kiállításkor adja, ezért itt általánosan. */
function szPayNote_(c, pm, en) { c = String(c || '').trim(); if (!/átutal/i.test(String(pm || '')) || /közlemény|payment reference/i.test(c)) return c;
  const n = en ? 'Please quote the full invoice number (including the letters at the start) as the payment reference.' : 'Átutaláskor kérjük, a közleményben a bizonylat teljes sorszámát tüntesse fel, az elején lévő betűkkel együtt.'; return c ? c + '\n' + n : n; }   // angol számlán angol közlemény-kérés

/** Kifizetés (jóváírás) rögzítése egy számlázz.hu-s számlán / díjbekérőn – a korábbi jóváírások megmaradnak (additiv). */
function szCredit_(no, date, amount, method) {
  const key = szNeedKey_(), jog = /k[eé]szp/i.test(String(method || '')) ? 'készpénz' : /k[aá]rty/i.test(String(method || '')) ? 'bankkártya' : 'átutalás';
  const xml = szXmlHead_('xmlszamlakifiz', 'agentkifiz') + '<beallitasok>' + szEl_('szamlaagentkulcs', key) + szEl_('szamlaszam', no) + szEl_('additiv', 'true') + '</beallitasok>'
    + '<kifizetes>' + szEl_('datum', date) + szEl_('jogcim', jog) + szEl_('osszeg', String(Math.round(amount))) + szEl_('leiras', 'Projekttervezőben kifizetettnek jelölve') + '</kifizetes></xmlszamlakifiz>';
  szPost_('action-szamla_agent_kifiz', xml);
}

/* ===================== BANKI TRANZAKCIÓK (számlázz.hu Online pénzügyi adatkapcsolat) =====================
   A számlázz.hu a fiók banki tételeit (a számlához nem párosítottakat is) egyenként küldi a /api/szbank végpontra (Vercel),
   az továbbítja ide. Az azonosító kulcsot az app generálja (csak a hash-e tárolódik), az ügyvezető másolja be a számlázz.hu-ba.
   A beérkező jóváírásokhoz összeg + partnernév + közlemény alapján nyitott bizonylatot javaslunk; a kifizetést az ügyvezető erősíti meg. */
const SZ_BANK_POSTFIX = 'LUMPT';   // a regisztrációkor megadott 5 karakteres kulcsutótag
function szBankKeyGen_(u) {
  const P = PropertiesService.getScriptProperties(), key = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '').slice(0, 35) + SZ_BANK_POSTFIX;
  P.setProperty('SZ_BANK_KEY_H', sha256hex_(key)); P.setProperty('SZ_BANK_KEY_AT', now_());
  logEvent_(u, 'Számlázás', 'Banki adatkapcsolat', 'Új azonosító kulcs generálva');
  return { key: key, at: P.getProperty('SZ_BANK_KEY_AT') };   // a kulcs csak most látszik (utána nem kérhető vissza)
}
/** Kártyás tétel kereskedője a közleményből, szóköz nélkül normalizálva („…BARIONP*YettelSzla\…” → „barionpyettelszla”) – a bejövő számla szállítójához hasonlításhoz */
function szCardMerchant_(t) { const n = String(t && t.note || ''); const m = /^\d{6}\*{3,}\d{4}\s+([^\\]*)/.exec(n) || /^\d{4}\.\d{2}\.\d{2}\s+\d{6,}\s+(.+?)\s+\d/.exec(n); return m ? szBankNorm_(m[1]).replace(/\s+/g, '') : ''; }
const SZ_STOPW_ = ['magyarorszag', 'hungary', 'hungaria', 'szolgaltato', 'kereskedelmi', 'korlatolt', 'felelossegu', 'tarsasag', 'international', 'europe', 'services', 'group', 'consulting', 'tanacsado', 'budapest'];
/** a bejövő számla szállítója (Bolt-számlánál a „bolt” szóval) ugyanaz-e, mint a banki tétel partnere / kártyás kereskedője */
function szPartnerMatch_(d, t) {
  const A = szBankNorm_(String(d && d.partnerName || '') + (szDocTaxi_(d) === 'Bolt taxi' ? ' bolt' : '')).split(' ').filter(w => w.length >= 3), B = szBankNorm_(t && t.partnerName).split(' ').filter(w => w.length >= 3);
  if (A.some(w => B.indexOf(w) >= 0)) return true;
  const cm = szCardMerchant_(t); return !!cm && A.some(w => w.length >= 4 && SZ_STOPW_.indexOf(w) < 0 && cm.indexOf(w) >= 0);
}
const szDayDiff_ = (a, b) => Math.abs((new Date(String(a || '').slice(0, 10)) - new Date(String(b || '').slice(0, 10))) / 864e5) || 0;
function szBankNorm_(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\b(kft|bt|zrt|nyrt|kkt|ev|e\.v|egyeni vallalkozo|alapitvany|egyesulet)\b\.?/g, ' ').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim(); }
function szBankMatch_(t, invoices) {
  const amt = Math.round(Number(t.amount) || 0), note = String(t.note || ''), noteN = note.replace(/\s+/g, '').toUpperCase(), pn = szBankNorm_(t.partnerName).split(' ').filter(w => w.length > 3);
  let best = null;
  invoices.forEach(x => {
    const rest = Math.round((Number(x.invGross) || 0) - (Number(x.invPaid) || 0)); if (rest <= 0 || !x.no) return;
    const no = String(x.no).replace(/\s+/g, '').toUpperCase(), tail = ((no.match(/(\d+)\D*$/) || [])[1] || '').replace(/^0+/, '');   // a számlaszám végi sorszám, kezdő nullák nélkül
    let sc = 0;
    if (Math.abs(rest - amt) <= 1) sc += 50; else if (Math.abs(Math.round(Number(x.invGross) || 0) - amt) <= 1) sc += 35;
    if (noteN.indexOf(no) >= 0) sc += 45; else if (tail.length >= 3 && new RegExp('(^|\\D)0*' + tail + '(\\D|$)').test(note)) sc += 15;   // legalább 3 jegy (a „000” vagy egy dátum napja ne egyezzen)
    const bn = szBankNorm_(x.buyer).split(' ').filter(w => w.length > 3); if (pn.length && bn.some(w => pn.indexOf(w) >= 0)) sc += 25;
    if (sc >= 50 && (!best || sc > best.sc)) best = { id: x.id, sc: sc };
  });
  return best;
}
/** Belépési pont (a Vercel /api/szdata ill. /api/szbank továbbítja): kulcs-ellenőrzés, majd a gyökérelem szerint feldolgozás. */
function szDataIn_(key, xml) {
  const h = PropertiesService.getScriptProperties().getProperty('SZ_BANK_KEY_H');
  const root = XmlService.parse(String(xml || '')).getRootElement(), kind = root.getName();
  const g0 = (el, path) => { let e = el; const ns = root.getNamespace(); for (const n of path.split('/')) { e = e && e.getChild(n, ns); } return e ? String(e.getText() || '').trim() : ''; };
  const docId = kind === 'banktranz' ? g0(root, 'id') : g0(root, 'alap/id');
  if (!h || !key || sha256hex_(String(key)) !== h) return { kind: kind, id: docId, hibakod: 'KEY_ERR' };
  if (kind === 'banktranz') { szBankIn_(root); }
  else if (kind === 'szamla' || kind === 'szamlabe') szDocIn_(root, kind === 'szamla' ? 'ki' : 'be');
  else return { kind: kind, id: docId };   // ismeretlen bizonylattípus (pl. nyugta): elfogadjuk, nem dolgozzuk fel
  try { dataBump_(); } catch (e) {}
  return { kind: kind, id: docId, ok: true };
}
function szBankIn_(root) {
  const ns = root.getNamespace();
  const g = (el, n) => { const c = el.getChild(n, ns); return c ? String(c.getText() || '').trim() : ''; }, pe = root.getChild('partner', ns);
  const t = { szId: g(root, 'id'), account: g(root, 'bankszamla'), valueDate: iso_(g(root, 'erteknap').slice(0, 10)), dir: g(root, 'irany'), type: g(root, 'tipus'), technical: /^(true|1)$/i.test(g(root, 'technikai')) ? '1' : '',
    amount: Number(g(root, 'osszeg')) || 0, currency: g(root, 'devizanem') || 'HUF', partnerName: pe ? g(pe, 'nev') : '', partnerAccount: pe ? g(pe, 'bankszamla') : '', note: g(root, 'kozlemeny').slice(0, 500), receivedAt: now_() };
  if (!t.szId) throw new Error('Hiányzó tranzakció-azonosító.');
  t.id = 'bt_' + t.szId.replace(/[^\w-]/g, '').slice(0, 40);
  withLock_(() => {
    const sh = sheetFor_('bankTx'); if (findRow_(sh, t.id)) return;   // ugyanaz a tétel másodszor: nem duplikáljuk
    if (t.dir === 'BE' && !t.technical && /^HUF$/i.test(t.currency)) { const m = szBankMatch_(t, readAll_('finInvoice')); if (m) { t.matchInvoice = m.id; t.matchScore = m.sc; t.status = 'javaslat'; } }
    if (t.dir === 'KI' && !t.technical && /^HUF$/i.test(t.currency)) { const m = szBankCrewMatch_(t); if (m) { t.matchInvoice = 'pay:' + m.id; t.matchScore = m.sc; t.status = 'javaslat'; } }   // kimenő utalás: melyik szakember melyik havi díja
    putRow_('bankTx', sh, t, 0); dbFlush_();
  });
  if (t.dir === 'KI') { try { szBankCrewAuto_(); } catch (e) { Logger.log('szBankCrewAuto_: ' + e); } }
  if (t.dir === 'BE') { try { szBankBeAuto_(); } catch (e) { Logger.log('szBankBeAuto_: ' + e); } }
}
const szDigits_ = s => String(s || '').replace(/\D/g, '');
/** Kimenő utalás → szakember havi díja: a szakember bankszámlája (a bejövő számláiból tanulva) vagy neve / vállalkozása, és a kiállított, még ki nem fizetett számlájának összege. */
function szBankCrewMatch_(t) {
  const crew = readAll_('crew'), docs = readAll_('szDocs').filter(d => d.kind === 'be' && d.crewId), acc = szDigits_(t.partnerAccount), pn = szBankNorm_(t.partnerName), amt = Math.abs(Math.round(Number(t.amount) || 0));   // a kimenő tétel összege negatív
  const byAcc = acc.length >= 16 ? docs.filter(d => szDigits_(d.partnerAccount) === acc).map(d => d.crewId) : [];
  const toks = x => szBankNorm_(x).split(' ').filter(w => w.length >= 3), pt = toks(t.partnerName);
  const nameHit = n => { const w = szBankNorm_(n); if (!w) return false; if (w === pn || (w.length > 5 && pn.indexOf(w) >= 0) || (pn.length > 5 && w.indexOf(pn) >= 0)) return true;
    const ct = toks(n); return ct.length >= 2 && ct.every(x => pt.indexOf(x) >= 0); };   // fordított névsorrend is (pl. „Csanád Lakatos” / „LAKATOS CSANÁD E.V.”)
  const byName = crew.filter(c => pn && [c.name, c.company].some(nameHit)).map(c => c.id);
  const noteK = szNoKey_(t.note);
  let best = null;
  const vd = String(t.valueDate || '').slice(0, 10);
  readAll_('payStatus').filter(p => p.invoicedAt && !p.paidAt && !(vd && /^\d{4}-\d{2}$/.test(String(p.month || '')) && vd < p.month + '-01')).forEach(p => {   // a hónap előtti utalás nem lehet annak a hónapnak a kifizetése (Ervin, 2026-12-04: novemberi utalás → decemberi számla)
    const nos = String(p.invoiceNo || '').split(/\s*,\s*/).filter(Boolean), dd = docs.filter(d => d.crewId === p.crewId && nos.indexOf(d.no) >= 0);
    const inNote = nos.some(n => { const k = szNoKey_(n); return k.length >= 4 && noteK.indexOf(k) >= 0; });   // a közleményben a számla száma
    const ac = byAcc.indexOf(p.crewId) >= 0, nm = byName.indexOf(p.crewId) >= 0; if (!ac && !nm && !inNote) return;
    const exp = dd.length ? dd.reduce((s, d) => s + Math.round(Number(d.gross) || 0), 0) : Math.round(Number(p.invoiceNet) || 0);
    const net = Math.round(Number(p.invoiceNet) || 0), amtOk = Math.abs(exp - amt) <= 1 || (net && Math.abs(net - amt) <= 1) || (net && Math.abs(Math.round(net * 1.27) - amt) <= 1);
    const sc = (amtOk ? 60 : 0) + (inNote ? 40 : 0) + (ac ? 35 : nm ? 20 : 0);
    /* biztos (magától kifizetettnek jelöljük): egyezik az összeg, és a közleményben a számla száma vagy a szakember bankszámlája / neve */
    const strong = amtOk && (inNote || ac || nm);
    if (sc >= 80 && (!best || sc > best.sc || (sc === best.sc && p.month < best.month))) best = { id: p.id, sc: sc, month: p.month, strong: strong };
  });
  return best;
}
/** Kimenő utalások → szakemberek díja (2026-11-26): ha az utalás biztosan egy kiállított, még ki nem fizetett számlához tartozik (egyezik az összeg,
    és a közleményben a számla száma vagy a szakember bankszámlája / neve), a díj magától „kifizetve” lesz az utalás napjával; ha csak valószínű, javaslat.
    Újra is lefut (NAV-szinkron, banki tétel érkezése, Pénzügyek megnyitása), mert a számla gyakran az utalás után érkezik a NAV-ból. */
/** Beérkező utalás automatikus párosítása (Ervin, 2026-12-18): csak ha minden egyezik – a még nyitott összeg forintra pontosan, a feladó a számla vevője,
 *  és a közleményben ott a számlaszám (teljesen, vagy legalább az „év-sorszám” vége, pl. „2026-15” az E-LUMOS-2026-15-höz) – és csak egyetlen számla felel meg.
 *  Minden más javaslat marad jóváhagyásra. Az elmúlt 60 nap függő javaslatait is végignézi. */
function szBankBeExact_(t, invoices) {
  const amt = Math.round(Number(t.amount) || 0), noteN = String(t.note || '').replace(/\s+/g, '').toUpperCase(), pn = szBankNorm_(t.partnerName).split(' ').filter(w => w.length > 3);
  if (!amt || !pn.length) return null;
  const hit = invoices.filter(x => { const rest = Math.round((Number(x.invGross) || 0) - (Number(x.invPaid) || 0)); if (rest <= 0 || !x.no || Math.abs(rest - amt) > 0) return false;
    const bn = szBankNorm_(x.buyer).split(' ').filter(w => w.length > 3); if (!bn.some(w => pn.indexOf(w) >= 0)) return false;
    const no = String(x.no).replace(/\s+/g, '').toUpperCase(), yq = (/(\d{4}-0*\d+)$/.exec(no) || [])[1] || '';
    return noteN.indexOf(no) >= 0 || (yq && new RegExp('(^|[^0-9])' + yq.replace(/-0*/, '-0*') + '([^0-9]|$)').test(noteN)); });
  return hit.length === 1 ? hit[0] : null;
}
function szBankBeAuto_() {
  let txs = []; try { txs = readAll_('bankTx'); } catch (e) { return 0; }
  const lim = Utilities.formatDate(new Date(Date.now() - 60 * 864e5), SHEET_TZ, 'yyyy-MM-dd'), bot = { name: 'Bank (automatikus)', role: 'admin', id: '', email: '' }; let n = 0;
  txs.filter(t => t.dir === 'BE' && !t.technical && /^HUF$/i.test(t.currency || 'HUF') && String(t.valueDate || '') >= lim && (!t.status || t.status === 'javaslat')).forEach(t => {
    const x = szBankBeExact_(t, readAll_('finInvoice')); if (!x) return;
    try { szBankSet_(bot, { id: t.id, status: 'parositva', invoiceId: x.id }); n++; } catch (e) { Logger.log('Automatikus párosítás (' + t.id + '): ' + e); } });
  return n;
}
function szBankCrewAuto_() {
  let txs = []; try { txs = readAll_('bankTx'); } catch (e) { return 0; }
  /* önjavítás: a gép korábban a hónap kezdete előtti utalást is párosította (pl. nov. 13-i utalás a decemberi díjhoz) – ezeket visszabontjuk */
  try { const PS = readAll_('payStatus'), bot0 = { name: 'Bank (automatikus)', role: 'admin', id: '', email: '' }; let fx = 0;
    txs.filter(t => t.status === 'parositva' && /^pay:/.test(t.matchInvoice || '') && t.handledBy === 'Bank (automatikus)').forEach(t => {
      const p = PS.find(x => x.id === String(t.matchInvoice).slice(4)), vd = String(t.valueDate || '').slice(0, 10);
      if (!p || !/^\d{4}-\d{2}$/.test(String(p.month || '')) || !vd || vd >= p.month + '-01') return;
      if (p.paidAt && String(p.paidAt).slice(0, 10) === vd) setPayStatus_(bot0, { month: p.month, crewId: p.crewId, field: 'paid', on: false });
      withLock_(() => { const sh = sheetFor_('bankTx'), r = findRow_(sh, t.id); if (!r) return; const row = readRow_('bankTx', sh, r); row.status = ''; row.matchInvoice = ''; row.matchScore = ''; row.handledBy = ''; row.handledAt = ''; putRow_('bankTx', sh, row, r); dbFlush_(); });
      t.status = ''; t.matchInvoice = ''; fx++; Logger.log('Kimenő utalás visszabontva (hónap előtti): ' + t.id + ' → ' + p.id); });
    if (fx) { try { logEvent_(bot0, 'Kifizetés-párosítás javítva', fx + ' db', 'a hónap kezdete előtti utalás nem az adott havi díj kifizetése'); } catch (e) { } }
  } catch (e) { Logger.log('Párosítás-javítás: ' + e); }
  const lim = Utilities.formatDate(new Date(Date.now() - 120 * 864e5), SHEET_TZ, 'yyyy-MM-dd'), bot = { name: 'Bank (automatikus)', role: 'admin', id: '', email: '' };
  let n = 0;
  txs.filter(t => t.dir === 'KI' && !t.technical && /^HUF$/i.test(t.currency || 'HUF') && String(t.valueDate || '') >= lim && (!t.status || (t.status === 'javaslat' && /^pay:/.test(t.matchInvoice || ''))) && Math.abs(Number(t.amount) || 0) >= 1000)
    .forEach(t => { try {
      const m = szBankCrewMatch_(t); if (!m) return;
      if (m.strong) { const p = readAll_('payStatus').find(x => x.id === m.id); if (!p || p.paidAt) return;
        setPayStatus_(bot, { month: p.month, crewId: p.crewId, field: 'paid', on: true, date: t.valueDate });
        withLock_(() => { const sh = sheetFor_('bankTx'), r = findRow_(sh, t.id); if (!r) return; const row = readRow_('bankTx', sh, r); row.status = 'parositva'; row.matchInvoice = 'pay:' + m.id; row.matchScore = m.sc; row.handledBy = bot.name; row.handledAt = now_(); putRow_('bankTx', sh, row, r); dbFlush_(); });
        n++; }
      else if (!t.status) withLock_(() => { const sh = sheetFor_('bankTx'), r = findRow_(sh, t.id); if (!r) return; const row = readRow_('bankTx', sh, r); if (row.status) return; row.status = 'javaslat'; row.matchInvoice = 'pay:' + m.id; row.matchScore = m.sc; putRow_('bankTx', sh, row, r); dbFlush_(); });
    } catch (e) { Logger.log('Kimenő utalás párosítása (' + t.id + '): ' + e); } });
  if (n) try { dataBump_(); } catch (e) { }
  return n;
}
/** Kimenő / bejövő számla a számlázz.hu-ból: tárolás (PDF a Drive-ra), kimenőnél a kifizetések átvétele, bejövőnél a szakember havi díjához párosítás. */
function szDocIn_(root, kind) {
  const ns = root.getNamespace(), ch = (el, n) => el ? el.getChild(n, ns) : null, tx = (el, path) => { let e = el; for (const n of path.split('/')) e = ch(e, n); return e ? String(e.getText() || '').trim() : ''; };
  const alap = ch(root, 'alap'), partner = ch(root, kind === 'ki' ? 'vevo' : 'szallito'), tot = ch(ch(root, 'osszegek'), 'totalossz');
  const pays = ((ch(root, 'kifizetesek') || { getChildren: () => [] }).getChildren('kifizetes', ns) || []).map(k => ({ d: iso_(tx(k, 'datum').slice(0, 10)), a: Number(tx(k, 'osszeg')) || 0 }));
  const items = (ch(root, 'tetelek') ? ch(root, 'tetelek').getChildren('tetel', ns) : []).map(t => tx(t, 'nev')).filter(Boolean).join(' · ').slice(0, 400);
  const d = { id: kind + '_' + tx(alap, 'id').replace(/[^\w-]/g, '').slice(0, 40), kind: kind, szId: tx(alap, 'id'), no: tx(alap, 'szamlaszam'), type: tx(alap, 'tipus'), kelt: iso_(tx(alap, 'kelt').slice(0, 10)), telj: iso_(tx(alap, 'telj').slice(0, 10)), fizh: iso_(tx(alap, 'fizh').slice(0, 10)),
    payMethod: tx(alap, 'fizmodunified') || tx(alap, 'fizmod'), partnerName: tx(partner, 'nev'), partnerTax: tx(partner, 'adoszam'), partnerAccount: tx(partner, 'bank/bankszamla'),
    net: Number(tx(tot, 'netto')) || 0, vat: Number(tx(tot, 'afa')) || 0, gross: Number(tx(tot, 'brutto')) || 0, currency: tx(alap, 'devizanem') || 'HUF',
    paid: Math.round(pays.reduce((s, p) => s + p.a, 0)), paidAt: pays.map(p => p.d).filter(Boolean).sort().pop() || '', storno: /^true$/i.test(tx(alap, 'sztornozott')) ? '1' : '', items: items, receivedAt: now_() };
  if (!d.szId) throw new Error('Hiányzó bizonylat-azonosító.');
  const pdf = tx(root, 'pdf');
  withLock_(() => {
    const sh = sheetFor_('szDocs'), r = findRow_(sh, d.id), cur = r ? readRow_('szDocs', sh, r) : null;
    if (cur) ['pdfUrl', 'crewId', 'status', 'expenseId', 'handledBy', 'handledAt'].forEach(k => { d[k] = cur[k] || ''; });
    if (!d.pdfUrl && pdf.length > 100) { try { d.pdfUrl = szDocPdf_(d, pdf); } catch (e) { Logger.log('Bizonylat-PDF: ' + e); } }
    if (kind === 'be' && !d.crewId) { const c = szCrewOfDoc_(d, readAll_('crew')); if (c) { d.crewId = c.id; d.status = 'stab'; } }
    putRow_('szDocs', sh, d, r || 0);
    if (kind === 'ki' && d.no && d.paid > 0) {   // a számlázz.hu-ban rögzített kifizetés (banki párosítás, kézi jóváírás) az app bizonylatán is
      const fs = sheetFor_('finInvoice'), fr = findRow_(fs, (readAll_('finInvoice').find(x => x.no === d.no) || {}).id || '-');
      if (fr) { const x = readRow_('finInvoice', fs, fr), paid = Math.min(Math.round(Number(x.invGross) || d.gross), d.paid);
        if (paid !== Math.round(Number(x.invPaid) || 0)) { x.invPaid = paid; x.paidAt = d.paidAt || x.paidAt || today_(); x.checkedAt = now_(); putRow_('finInvoice', fs, x, fr); szApplyPay_(invTargets_(x)); } }
    }
    dbFlush_();
  });
  if (kind === 'be' && d.crewId && !d.storno && /^(SZ|VS|HS)$/.test(d.type || 'SZ')) { try { szDocCrewApply_(d); } catch (e) { Logger.log('Szakember-számla párosítás: ' + e); } }
}
function szDocPdf_(d, b64) {
  const P = PropertiesService.getScriptProperties(); let fid = P.getProperty('SZ_DOCS_FOLDER'), folder = null;
  try { folder = fid ? DriveApp.getFolderById(fid) : null; } catch (e) { folder = null; }
  if (!folder) { folder = DriveApp.createFolder('Lumos – számlázz.hu bizonylatok'); P.setProperty('SZ_DOCS_FOLDER', folder.getId()); }   // a szkript tulajdonosának saját (nem megosztott) mappája
  const sub = d.kind === 'ki' ? 'Kimenő' : 'Bejövő', it = folder.getFoldersByName(sub), f = it.hasNext() ? it.next() : folder.createFolder(sub);
  const name = (d.kelt || '') + ' ' + String(d.no || d.szId).replace(/[\/\\]/g, '-') + ' – ' + String(d.partnerName || '').slice(0, 60) + '.pdf';
  return f.createFile(Utilities.newBlob(Utilities.base64Decode(b64.replace(/\s+/g, '')), 'application/pdf', name)).getUrl();
}
/** Bejövő szakember-számla → a havi díj „számlát kiállította” jelölése (ugyanazzal a szabállyal, mint a NAV-os párosítás). */
function szDocCrewApply_(d) {
  const c = readAll_('crew').find(x => x.id === d.crewId); if (!c || isEmployee_(c)) return;
  const status = readAll_('payStatus'), sent = readAll_('paySent').filter(x => x.crewId === c.id && /^\d{4}-\d{2}$/.test(String(x.month)));
  if (status.some(s => s.crewId === c.id && String(s.invoiceNo || '').split(/\s*,\s*/).indexOf(d.no) >= 0)) return;   // már párosítva
  const months = sent.map(x => x).sort((a, b) => String(b.month).localeCompare(String(a.month)));
  for (const x of months) {
    const m = String(x.month), st = status.find(s => s.id === m + '|' + c.id) || {}; if (st.invoicedAt) continue;
    const lastDay = new Date(Date.UTC(Number(m.slice(0, 4)), Number(m.slice(5, 7)), 0)).toISOString().slice(0, 10), sentD = String(x.sentAt || '').slice(0, 10), thr = sentD && sentD < lastDay ? sentD : lastDay;
    if (d.kelt && d.kelt < thr) continue;
    const exp = Math.round(Number(x.amount) || 0), net = Math.round(Number(d.net) || 0);
    payStatusApply_({ name: 'számlázz.hu' }, m, c, { invoicedAt: d.kelt || today_(), invoicedBy: 'számlázz.hu', invoiceNo: d.no, invoiceNet: net, invoiceTax: szDigits_(d.partnerTax).slice(0, 8), invoiceMatch: net === exp ? 'ok' : 'diff' });
    logEvent_({ name: 'számlázz.hu', role: 'admin' }, 'Szakember-számla beérkezett', c.name, m + ': ' + d.no);
    return;
  }
}
/** Bejövő (nem szakemberes) számla: kiadásként rögzítés vagy elvetés. */
/** A banki utalásból (becsült nettóval) rögzített kiadás a megérkezett számla adatait kapja: a számla szerinti nettó (valódi ÁFA-kulcs), a forrás és a PDF.
 *  A megnevezés marad (pl. „Yettel – telefonszámla”, vagy amit kézzel írtál), csak a számlaszám kerül mögé. Zár alatt hívandó. */
function szExpFromDoc_(d, expId) {
  const sh = sheetFor_('finExpense'), r = findRow_(sh, expId); if (!r) return false; const e = readRow_('finExpense', sh, r), bank = /^banki utalás/.test(String(e.note || '')); if (e.kind === 'fix') return true;   // havi fix tétel: a számla hozzá tartozik, de a fix neve / összege nem íródik át
  e.name = szDocTaxi_(d) === 'Bolt taxi' ? 'Bolt taxi' : bank ? String(e.name || szDocName_(d)) + (d.no && String(e.name || '').indexOf(d.no) < 0 ? ' – ' + d.no : '') : szDocName_(d);
  e.amount = Math.round(Number(d.net) || 0) || e.amount;
  e.note = szDocSrc_(d) + ' · bruttó ' + Math.round(Number(d.gross) || 0) + ' Ft' + (d.pdfUrl ? ' · ' + d.pdfUrl : '') + (bank ? ' · előre kifizetve (banki utalás)' : ' · előre kifizetve (díjbekérő)');
  putRow_('finExpense', sh, e, r); return true;
}
/** a kiadás megjegyzésében a számla forrása */
/** a bejövő számlából rögzített kiadás neve; a Bolt a sofőr nevében számláz („…TXFYB…”), ezért ott elé kerül, hogy taxi volt (Ervin, 2026-12-18) */
function szDocTaxi_(d) { return /TXFYB/i.test(String(d && d.no || '')) ? 'Bolt taxi' : /taxi/i.test(String(d && d.items || '')) ? 'Taxi' : ''; }
function szDocName_(d) { const tx = szDocTaxi_(d); if (tx === 'Bolt taxi') return tx;   /* Bolt: csak „Bolt taxi” (Ervin, 2026-12-18) – a sofőr és a számlaszám a számlánál látszik */ return (tx ? tx + ' – ' : '') + (d.partnerName || 'Szállító') + (d.no ? ' – ' + d.no : ''); }
function szDocSrc_(d) { return /^be_amz_/.test(String(d && d.id || '')) ? 'Amazon Business számla' : 'számlázz.hu bejövő számla'; }
function szDocSet_(u, a) {
  const id = str_(a && a.id, 64), st = a && a.status === 'kiadas' ? 'kiadas' : 'elvetve';
  const d = readAll_('szDocs').find(x => x.id === id); if (!d) throw new Error('A bizonylat nem található.');
  if (d.status) return finData_();   // már kezelve (pl. többszöri kattintás): nem rögzítjük újra
  let expId = '';
  const pre = st === 'kiadas' ? szBankExpOf_(d) : null;   /* a díjbekérő alapján már kifizetve és kiadásként rögzítve: a számla ahhoz a kiadáshoz kapcsolódik */
  if (pre && readAll_('finExpense').some(e => e.id === pre)) {
    withLock_(() => { szExpFromDoc_(d, pre); dbFlush_(); });
    expId = pre;
  } else if (st === 'kiadas') { const r = finClean_('finExpense', { name: szDocName_(d), fund: a.fund === 'marketing' ? 'marketing' : 'rezsi', kind: 'egyszeri', month: String(d.telj || d.kelt || today_()).slice(0, 7), amount: Math.round(Number(d.net) || 0), note: szDocSrc_(d) + ' · bruttó ' + Math.round(Number(d.gross) || 0) + ' Ft' + (d.pdfUrl ? ' · ' + d.pdfUrl : '') });
    let dup = false; withLock_(() => { const cur = readAll_('szDocs').find(x => x.id === id); if (cur && cur.status) { dup = true; return; } const sh = sheetFor_('finExpense'); putRow_('finExpense', sh, r, 0); dbFlush_(); }); if (dup) return finData_(); expId = r.id; }
  withLock_(() => { const sh = sheetFor_('szDocs'), r = findRow_(sh, id); if (!r) return; const row = readRow_('szDocs', sh, r); row.status = st; row.expenseId = expId; row.handledBy = u.name; row.handledAt = now_(); putRow_('szDocs', sh, row, r); dbFlush_(); });
  logEvent_(u, 'Bevétel és kiadás', d.partnerName || 'Bejövő számla', st === 'kiadas' ? 'Kiadásként rögzítve: ' + d.no : 'Elvetve: ' + d.no);
  dataBump_();
  return finData_();
}
/** Pénzügyek: kezeletlen bejövő számlák, havi banki forgalom, és az ügyfelek fizetési fegyelméhez a kimenő számlák kifizetési adatai. */
/** Bejövő számla → szakember: adószám (első 8 jegy), ha az nincs meg, a név vagy a számlázó cég neve (pontos egyezés, ékezet és cégforma nélkül; csak ha egyértelmű). */
function szCrewOfDoc_(d, crew) {
  const tax8 = szDigits_(d.partnerTax).slice(0, 8);
  if (tax8.length === 8) { const c = crew.find(x => szDigits_(x.tax).slice(0, 8) === tax8); if (c) return c; }
  const pn = szBankNorm_(String(d.partnerName || '').replace(/,\s*\d[\d\s-]*$/, '')); if (pn.length < 5) return null;   // „MAJOR BENCE ANDRÁS, 61382152” → major bence andras
  let hit = crew.filter(x => x.type !== 'Belsős' && [x.name, x.company].some(n => n && szBankNorm_(n) === pn));
  if (!hit.length) {   // a számlán a teljes név (pl. második keresztnévvel) – a szakember minden névtagja szerepeljen benne; a már nem aktív (törölt) szakemberek is
    const pw = pn.split(' '), ids = {}; crew.forEach(x => { ids[x.id] = 1; });
    const ar = (typeof crewArchive_ === 'function' ? crewArchive_() : {}), all = crew.concat(Object.keys(ar).filter(k => !ids[k]).map(k => ({ id: k, name: ar[k], type: '' })));
    const sub = n => { const w = szBankNorm_(n || '').split(' ').filter(Boolean); return w.length >= 2 && w.every(x => pw.indexOf(x) >= 0); };
    hit = all.filter(x => x.type !== 'Belsős' && (sub(x.name) || sub(x.company)));
  }
  return hit.length === 1 ? hit[0] : null;
}
/** Egyszeri (2026-11-18): a már beérkezett, de szakemberhez nem kötött bejövő számlák újrapróbálása (név szerinti egyezéssel is). */
function szDocCrewRetryOnce_() {
  const P = PropertiesService.getScriptProperties(); if (P.getProperty('SZ_DOC_CREW_RETRY_2')) return;   // 2: névtag-egyezés + a már nem aktív szakemberek is let n = 0;
  const crew = readAll_('crew'), todo = readAll_('szDocs').filter(d => d.kind === 'be' && !d.crewId && !d.status && !d.storno);
  todo.forEach(d0 => { const c = szCrewOfDoc_(d0, crew); if (!c) return;
    let d = null; withLock_(() => { const sh = sheetFor_('szDocs'), r = findRow_(sh, d0.id); if (!r) return; const x = readRow_('szDocs', sh, r); if (x.crewId || x.status) return; x.crewId = c.id; x.status = 'stab'; putRow_('szDocs', sh, x, r); dbFlush_(); n++; d = x; });
    if (d && /^(SZ|VS|HS)$/.test(d.type || 'SZ')) { try { szDocCrewApply_(d); } catch (e) { Logger.log('Szakember-számla párosítás: ' + e); } } });
  P.setProperty('SZ_DOC_CREW_RETRY_2', now_() + ' · ' + n); if (n) dataBump_();
}
/** Egyszeri (2026-11-18): a bejövő számlából többszöri kattintással többször rögzített kiadás – csak a számlához kötött sor marad. */
function szDocExpDupOnce_() {
  const P = PropertiesService.getScriptProperties(); if (P.getProperty('SZ_EXP_DUP_1')) return; let n = 0;
  const docs = readAll_('szDocs').filter(d => d.kind === 'be' && d.expenseId && d.no);
  withLock_(() => { const sh = sheetFor_('finExpense'), E = readAll_('finExpense');
    docs.forEach(d => { const keep = E.find(e => e.id === d.expenseId); if (!keep) return;
      E.filter(e => e.id !== keep.id && e.name === keep.name && e.month === keep.month && Math.round(Number(e.amount) || 0) === Math.round(Number(keep.amount) || 0) && e.kind === 'egyszeri')
        .forEach(e => { const r = findRow_(sh, e.id); if (r) { sh.deleteRow(r); n++; } }); });
    if (n) dbFlush_(); });
  P.setProperty('SZ_EXP_DUP_1', now_() + ' · ' + n); if (n) { dataBump_(); logEvent_({ name: 'Rendszer', role: 'admin' }, 'Bevétel és kiadás', 'Bejövő számlák', n + ' duplikált kiadás törölve'); }
}
function szDocsView_() {
  let docs = []; try { docs = readAll_('szDocs'); } catch (e) { return { open: [], bankMonths: {} }; }
  const lim = Utilities.formatDate(new Date(Date.now() - 120 * 864e5), SHEET_TZ, 'yyyy-MM-dd');
  { const crew0 = (() => { try { return readAll_('crew'); } catch (e) { return []; } })(), linked = {};   // a még szakemberhez nem kötött bejövő számlák: ha most már felismerhető a szakember (pl. névtag-egyezés, volt munkatárs), azonnal hozzákötjük
    docs.filter(d => d.kind === 'be' && !d.crewId && !d.status && !d.storno && String(d.kelt || '') >= lim).forEach(d0 => { const c = szCrewOfDoc_(d0, crew0); if (!c) return; let d = null;
      try { withLock_(() => { const sh = sheetFor_('szDocs'), r = findRow_(sh, d0.id); if (!r) return; const x = readRow_('szDocs', sh, r); if (x.crewId || x.status) return; x.crewId = c.id; x.status = 'stab'; putRow_('szDocs', sh, x, r); dbFlush_(); d = x; }); } catch (e) { Logger.log('szDocsView párosítás: ' + e); }
      if (d) { linked[d.id] = 1; d0.crewId = d.crewId; d0.status = d.status; if (/^(SZ|VS|HS)$/.test(d.type || 'SZ')) { try { szDocCrewApply_(d); } catch (e) {} } } });
    if (Object.keys(linked).length) dataBump_(); }
  /* díjbekérő → végszámla: ha a díjbekérőt már kiadásként rögzítették, a később érkező végszámla magától ahhoz a kiadáshoz kapcsolódik (nem lesz kétszer) */
  try { const t8 = x => szDigits_(x).slice(0, 8), am = x => Math.round(Number(x) || 0);
    docs.filter(d => d.kind === 'be' && !d.crewId && !d.status && !d.storno && d.type !== 'D').forEach(d0 => {
      const pf = docs.find(x => x.kind === 'be' && x.type === 'D' && x.status === 'kiadas' && x.expenseId && !x.finalId && t8(x.partnerTax) && t8(x.partnerTax) === t8(d0.partnerTax) && Math.abs(am(x.gross) - am(d0.gross)) <= 1);
      if (!pf) return;
      withLock_(() => { const sh = sheetFor_('szDocs'), r = findRow_(sh, d0.id); if (!r) return; const x = readRow_('szDocs', sh, r); if (x.status) return; x.status = 'kiadas'; x.expenseId = pf.expenseId; x.handledBy = 'Rendszer (díjbekérő ' + (pf.no || '') + ')'; x.handledAt = now_(); putRow_('szDocs', sh, x, r);
        const sE = sheetFor_('finExpense'), rE = findRow_(sE, pf.expenseId); if (rE) { const e = readRow_('finExpense', sE, rE); e.name = szDocName_(d0); e.note = 'számlázz.hu bejövő számla · bruttó ' + am(d0.gross) + ' Ft' + (d0.pdfUrl ? ' · ' + d0.pdfUrl : '') + ' · díjbekérő: ' + (pf.no || ''); putRow_('finExpense', sE, e, rE); }
        dbFlush_(); d0.status = 'kiadas'; pf.finalId = d0.id; });
    }); } catch (e) { Logger.log('Díjbekérő → végszámla: ' + e); }
  /* banki utalás → számla (Ervin, 2026-12-18: „hogy oldod meg, hogy minden számlát külön csekkolj?”): ha egy kártyás / számla nélküli utalást már kiadásként
     rögzítettél (becsült ÁFÁ-val), a később megérkező számla magától hozzákapcsolódik, és a kiadás a számla szerinti nettót kapja (5%-os könyv, alanyi mentes stb.) */
  try { const kiAm = {}; readAll_('bankTx').forEach(t => { if (t.status === 'kiadas' && /^exp:/.test(t.matchInvoice || '')) kiAm[Math.round(Math.abs(Number(t.amount) || 0))] = 1; });
    let n = 0; docs.filter(d => d.kind === 'be' && !d.crewId && !d.status && !d.storno && d.type !== 'D' && (kiAm[Math.round(Number(d.gross) || 0)] || /^be_amz_/.test(String(d.id || '')))).forEach(d0 => {
      const pre = szBankExpOf_(d0); if (!pre) return;
      withLock_(() => { const sh = sheetFor_('szDocs'), r = findRow_(sh, d0.id); if (!r) return; const x = readRow_('szDocs', sh, r); if (x.status) return; if (!szExpFromDoc_(d0, pre)) return;
        x.status = 'kiadas'; x.expenseId = pre; x.handledBy = 'Rendszer (banki utalás)'; x.handledAt = now_(); putRow_('szDocs', sh, x, r); dbFlush_(); d0.status = 'kiadas'; d0.expenseId = pre; n++; });
    }); if (n) dataBump_(); } catch (e) { Logger.log('Banki kiadás → számla: ' + e); }
  /* kifizetve? – a szállítónak indított kimenő utalás (azonos bruttó összeg, a szállító bankszámlájára vagy nevére), a kiállítás után */
  const kiTx = (() => { try { return readAll_('bankTx').filter(t => t.dir === 'KI' && !t.technical); } catch (e) { return []; } })();
  const paidOf = d => { const am = Math.round(Number(d.gross) || 0), acc = szDigits_(d.partnerAccount), pn = szBankNorm_(d.partnerName + (szDocTaxi_(d) === 'Bolt taxi' ? ' bolt' : '')).split(' ').filter(w => w.length >= 3);
    const tol = /^be_amz_/.test(String(d.id || '')) ? Math.max(1, am * 0.03) : 1;
    const t = kiTx.find(t => Math.abs(Math.round(Math.abs(Number(t.amount) || 0)) - am) <= tol && String(t.valueDate || '') >= String(d.kelt || '').slice(0, 10) && ((acc && szDigits_(t.partnerAccount).slice(-16) === acc.slice(-16)) || szBankNorm_(t.partnerName).split(' ').some(w => pn.indexOf(w) >= 0) || (szPartnerMatch_(d, t) && szDayDiff_(d.kelt, t.valueDate) <= 45)));
    return t ? t.valueDate : ''; };
  const open = docs.filter(d => d.kind === 'be' && !d.crewId && !d.status && !d.storno && String(d.kelt || '') >= lim).slice(-200)
    .map(d => ({ id: d.id, no: d.no, type: d.type, kelt: d.kelt, telj: d.telj, fizh: d.fizh, partnerName: d.partnerName, net: d.net, gross: d.gross, items: d.items, pdfUrl: d.pdfUrl, payMethod: d.payMethod, paidTx: paidOf(d), amz: /^be_amz_/.test(String(d.id || '')) ? 1 : 0 }));
  const bankMonths = {}; try { readAll_('bankTx').forEach(t => { if (t.technical || !/^HUF$/i.test(t.currency || 'HUF')) return; const m = String(t.valueDate || '').slice(0, 7); if (!m) return; const o = bankMonths[m] = bankMonths[m] || { be: 0, ki: 0 }; o[t.dir === 'KI' ? 'ki' : 'be'] += Math.round(Number(t.amount) || 0); }); } catch (e) {}
  const byExp = {}, txs = (() => { try { return readAll_('bankTx').filter(t => t.dir === 'KI' && !t.technical); } catch (e) { return []; } })();
  docs.filter(d => d.kind === 'be' && d.expenseId).forEach(d => { const g = Math.round(Number(d.gross) || 0), pn = szBankNorm_(d.partnerName).split(' ').filter(w => w.length > 3);
    const tx = txs.filter(t => Math.round(Number(t.amount) || 0) === g && String(t.valueDate || '') >= String(d.kelt || '') && (pn.some(w => szBankNorm_(t.partnerName).indexOf(w) >= 0) || String(t.note || '').indexOf(d.no) >= 0)).sort((a, b) => String(a.valueDate).localeCompare(String(b.valueDate)))[0];
    byExp[d.expenseId] = { no: d.no, partnerName: d.partnerName, partnerTax: d.partnerTax, kelt: d.kelt, telj: d.telj, fizh: d.fizh, net: d.net, gross: d.gross, items: d.items, pdfUrl: d.pdfUrl, payMethod: d.payMethod, paid: d.paid, paidAt: d.paidAt, handledBy: d.handledBy, handledAt: d.handledAt,
      tx: tx ? { id: tx.id, valueDate: tx.valueDate, amount: tx.amount, partnerName: tx.partnerName, partnerAccount: tx.partnerAccount, note: tx.note, account: tx.account, szId: tx.szId } : null }; });
  const crewGross = {}; docs.filter(d => d.kind === 'be' && d.crewId && d.no && String(d.kelt || '') >= lim).forEach(d => { crewGross[d.no] = Math.round(Number(d.gross) || 0); });   // a szakemberek számláinak bruttója (Fizetések – buborék)
  /* banki utalásból (számla nélkül) rögzített kiadások eredeti banki tétele – a kiadás ablakában látszik (Ervin, 2026-12-18) */
  const bankByExp = {}; txs.filter(t => t.status === 'kiadas' && /^exp:/.test(t.matchInvoice || '')).forEach(t => { const k = String(t.matchInvoice).slice(4); if (!byExp[k]) bankByExp[k] = { id: t.id, valueDate: t.valueDate, amount: t.amount, partnerName: t.partnerName, partnerAccount: t.partnerAccount, note: t.note, account: t.account }; });
  return { open: open, bankMonths: bankMonths, byExp: byExp, bankByExp: bankByExp, crewGross: crewGross };
}
/** Az ügyvezető döntése egy jóváírásról: párosítás egy bizonylathoz (kifizetettre állítja, a számlázz.hu-ban is jóváírja) vagy elvetés. */
/** Csak a számlázz.hu-ban kiállított (az appban nem szereplő) számlák kifizetése egy banki tételből: jóváírás a számlázz.hu-ban, és nálunk is. */
function szBankSzPay_(u, t, nos) {
  let left = Math.round(Number(t.amount) || 0);
  nos.slice(0, 10).map(n => str_(n, 60)).forEach(no => {
    const d = readAll_('szDocs').find(x => x.kind === 'ki' && x.no === no && !x.storno); if (!d) throw new Error('A számla nem található: ' + no);
    const rest = Math.round((Number(d.gross) || 0) - (Number(d.paid) || 0)), amt = Math.min(rest, left); if (amt <= 0) return;
    szCredit_(no, t.valueDate || today_(), amt, d.payMethod); left -= amt;
    withLock_(() => { const sh = sheetFor_('szDocs'), r = findRow_(sh, d.id); if (!r) return; const x = readRow_('szDocs', sh, r); x.paid = (Number(x.paid) || 0) + amt; x.paidAt = t.valueDate || today_(); putRow_('szDocs', sh, x, r); dbFlush_(); });
    logEvent_(u, 'Számlázás', d.partnerName || '', 'Banki tételből kifizetve (számlázz.hu-ban is): ' + no + ' – ' + amt + ' Ft');
  });
}
function szBankSet_(u, a) {
  const id = str_(a && a.id, 64), st = ({ parositva: 1, kolcson: 1, vissza: 1 })[a && a.status] ? a.status : 'elvetve', inv = str_(a && a.invoiceId, 64);
  const t = readAll_('bankTx').find(x => x.id === id); if (!t) throw new Error('A tétel nem található.');
  if (st === 'kolcson') {   // tagi kölcsön (vagy annak visszafizetése): a Tagi kölcsön táblába kerül
    const kind = t.dir === 'KI' ? 'vissza' : 'be', amount = Math.round(Math.abs(Number(t.amount) || 0)), date = t.valueDate || today_(), note = [t.partnerName, t.note].filter(Boolean).join(' – ').slice(0, 300);
    const LL = readAll_('finLoan'), sameAmt = l => l.kind === kind && Math.round(Number(l.amount) || 0) === amount, dd = l => Math.abs(new Date(l.date) - new Date(date)) / 864e5;
    const closeAmt = l => l.kind === kind && Math.abs(Math.round(Number(l.amount) || 0) - amount) <= Math.max(1000, amount * 0.01) && dd(l) <= 3;   // banki díj miatt kicsit eltérő összeg (7 300 000 küldve → 7 290 000 érkezett)
    const near = LL.filter(l => (sameAmt(l) && l.date !== date && !l.note && dd(l) <= 40) || (!sameAmt(l) && closeAmt(l)));   // kézzel, elírt dátummal rögzítve (pl. 06-06 a 07-06 helyett): az lesz javítva
    const same = LL.find(l => l.date === date && sameAmt(l)) || (near.length === 1 ? Object.assign({}, near[0], { date: date }) : null);   // kézzel már rögzítve: nem lesz második sor, csak a közlemény kerül rá
    const bank = bankNameOf_(t.account), bank2 = bankNameOf_(t.partnerAccount);   // honnan → hova (Ervin, 2026-12-18): a cég saját számlája és a tag számlája a bankkódból
    finUpsert_(u, { table: 'loan', row: same ? Object.assign({}, same, { note: same.note || note, bank: same.bank || bank, bank2: same.bank2 || bank2 }) : { id: Utilities.getUuid(), date: date, kind: kind, amount: amount, note: note, bank: bank, bank2: bank2 } });
  }
  if (st === 'parositva' && /^pay:/.test(inv)) { const pid = inv.slice(4), p = readAll_('payStatus').find(x => x.id === pid); if (!p) throw new Error('A díj nem található.'); setPayStatus_(u, { month: p.month, crewId: p.crewId, field: 'paid', on: true, date: t.valueDate }); }   // kimenő utalás: a szakember havi díja kifizetve
  else if (st === 'parositva' && Array.isArray(a.szNos) && a.szNos.length) szBankSzPay_(u, t, a.szNos);
  else if (st === 'parositva') { if (!inv) throw new Error('Válaszd ki a bizonylatot.'); szManual_(u, { id: inv, paid: true, paidAt: t.valueDate }); }
  withLock_(() => { const sh = sheetFor_('bankTx'), r = findRow_(sh, id); if (!r) return; const row = readRow_('bankTx', sh, r); row.status = st === 'vissza' ? '' : st; if (inv) row.matchInvoice = inv; else if (st === 'parositva' && Array.isArray(a.szNos) && a.szNos.length) row.matchInvoice = 'sz:' + a.szNos.slice(0, 10).map(n => str_(n, 60)).join(',');   /* a Kulcs banki feladáshoz: melyik számlá(ka)t egyenlítette ki */   /* vissza: az elvetett tétel újra a párosításra várók közé */ row.handledBy = u.name; row.handledAt = now_(); putRow_('bankTx', sh, row, r); dbFlush_(); });
  logEvent_(u, 'Számlázás', t.partnerName || 'Banki tétel', ({ parositva: 'Banki tétel párosítva: ', kolcson: 'Banki tétel → tagi kölcsön: ', vissza: 'Elvetett banki tétel visszaállítva: ' }[st] || 'Banki tétel elvetve: ') + t.amount + ' Ft' + (t.note ? ' – ' + t.note : ''));
  dataBump_();
  return finData_();
}
/** Számlaszám → bizonylatok (az app számlái és a számlázz.hu-ból érkezett kimenő számlák, díjbekérők), a közleményben keresve: szóköz nélkül, nagybetűvel. */
const szNoKey_ = s => String(s || '').replace(/\s+/g, '').toUpperCase().replace(/-0+(\d)/g, '-$1');
function szBankDocIndex_(invoices) {
  const ix = {}, all = [], add = (no, d) => { const k = szNoKey_(no); if (k.length >= 4) { (ix[k] = ix[k] || []).push(d); d.key = k; all.push(d); } };
  Object.defineProperty(ix, '_all', { value: all, enumerable: false });
  invoices.forEach(x => add(x.no, { no: x.no, inv: x, buyer: x.buyer, gross: Number(x.invGross) || 0, paid: Number(x.invPaid) || 0, paidAt: iso_(x.paidAt) || '' }));
  const inApp = {}; invoices.forEach(x => { inApp[szNoKey_(x.no)] = 1; });
  let sd = []; try { sd = readAll_('szDocs'); } catch (e) {}
  sd.forEach(d => { if (d.kind === 'ki' && !d.storno && !inApp[szNoKey_(d.no)]) add(d.no, { no: d.no, sz: d.id, buyer: d.partnerName, gross: Number(d.gross) || 0, paid: Number(d.paid) || 0, paidAt: iso_(d.paidAt) || '' }); });   // a csak a számlázz.hu-ban kiállított számlák
  return ix;
}
/** A közleményben hivatkozott számlaszámok („E-LUMOS-2026-5, 6” → …-5 és …-6; „Lumos -2026-81” is). */
function szBankRefs_(note, docs) {
  const n = String(note || '').toUpperCase().replace(/\s*-\s*/g, '-'), out = [], seen = {}, take = k => { if (docs[k] && !seen[k]) { seen[k] = 1; out.push.apply(out, docs[k]); } };
  const re = /([A-Z][A-Z0-9]*(?:-[A-Z0-9]+)*-)(\d+)((?:\s*[,;&]\s*\d+)*)/g; let m;
  while ((m = re.exec(n))) { take(szNoKey_(m[1] + m[2])); (m[3].match(/\d+/g) || []).forEach(x => take(szNoKey_(m[1] + x))); }
  if (!out.length && docs._all) {   // csak a sorszám végét írták („2026-84”, „Sz. 2026-75”): a számlaszám vége egyezzen
    const re2 = /(?:^|[^A-Z0-9-])(\d{4})-0*(\d{1,6})(?!\d)/g; let m2;
    while ((m2 = re2.exec(n))) { const suf = '-' + m2[1] + '-' + m2[2], hit = docs._all.filter(d => d.key.slice(-suf.length) === suf); if (hit.length && hit.every(d => d.key === hit[0].key)) take(hit[0].key); }
  }
  return out;
}
/** Ha a közleményben szereplő számla(k) már ki vannak fizetve (pl. a számlázz.hu maga párosította), a tétel nem vár párosításra;
    ha pontosan egy nyitott app-számlára hivatkozik, az lesz a javaslat. */
function szBankRefFix_(t, inv, docs) {
  if (t.dir !== 'BE' || t.status === 'javaslat' && t.matchInvoice) return t;
  let refs = szBankRefs_(t.note, docs);
  if (!refs.length && docs._all) {   // csak a sorszámokat írták („64 66”): a partner számlái közül azok, amelyek összege pontosan a befizetés
    const amt = Math.round(Number(t.amount) || 0), pw = szBankNorm_(t.partnerName).split(' ').filter(w => w.length > 3), nums = String(t.note || '').match(/(?:^|[^0-9-])(\d{1,4})(?![0-9])/g) || [];
    if (pw.length && nums.length) {
      const yr = String(iso_(t.valueDate) || today_()).slice(0, 4), pd = docs._all.filter(d => pw.some(w => szBankNorm_(d.buyer || '').split(' ').indexOf(w) >= 0));
      const pick = nums.map(x => { const n = x.replace(/\D/g, ''), h = pd.filter(d => d.key.slice(-(n.length + 1)) === '-' + n); return h.find(d => d.key.indexOf('-' + yr + '-') >= 0) || (h.length === 1 ? h[0] : null); });
      if (pick.every(Boolean) && Math.abs(pick.reduce((s2, d) => s2 + Math.round(d.gross), 0) - amt) <= 1) refs = pick.filter((d, i) => pick.indexOf(d) === i);
    }
  }
  if (!refs.length && docs._all) {   // nincs (felismerhető) számlaszám: a partner neve és az összeg (bruttó, ±1 Ft) alapján
    const amt = Math.round(Number(t.amount) || 0), pw = szBankNorm_(t.partnerName).split(' ').filter(w => w.length > 3);
    const hit = pw.length ? docs._all.filter(d => Math.abs(Math.round(d.gross) - amt) <= 1 && pw.some(w => szBankNorm_(d.buyer || '').split(' ').indexOf(w) >= 0)) : [];
    const open = hit.filter(d => d.paid < d.gross - 1); refs = open.length === 1 ? open : [];
    if (!open.length && hit.length) { const td = iso_(t.valueDate); if (td && hit.some(d => d.paidAt && Math.abs((new Date(d.paidAt) - new Date(td)) / 864e5) <= 5)) return null; }   // a számlázz.hu már kifizetettnek jelölte (a befizetés napja körül): nem vár párosításra   // csak javaslat (egy már kifizetett, azonos összegű számla miatt nem rejtjük el)
  }
  if (!refs.length) return t;
  if (refs.every(r => r.gross > 0 && r.paid >= r.gross - 1)) return null;
  const open = refs.filter(r => r.paid < r.gross - 1), app = open.filter(r => r.inv);
  if (app.length === 1 && open.length === 1) return Object.assign({}, t, { matchInvoice: app[0].inv.id, matchScore: 95, status: 'javaslat' });
  if (!app.length && open.length) return Object.assign({}, t, { matchSz: open.map(r => ({ no: r.no, buyer: r.buyer || '', rest: Math.round(r.gross - r.paid) })) });   // csak a számlázz.hu-ban lévő nyitott számla(k)
  return t;
}
const szLoanNote_ = n => /tagi\s*(k[öo]lcs[öo]n|hitel)/i.test(String(n || ''));   // „Tagi hitel …” közleménnyel is ment (Binx-kivonat 2026-02-16, 05-12, 10-18)
/** Bankszámlaszámból a bank neve (magyar számlánál a GIRO-bankkód: az első 3 jegy; IBAN-nál az országkód utáni rész). A felület bankNameOf párja. */
function bankNameOf_(acc) {
  const s = String(acc || '').replace(/[\s-]+/g, '').toUpperCase(); if (!s) return '';
  if (/^LT\d{2}325/.test(s) || /^(GB|IE)\d{2}REVO/.test(s)) return 'Revolut'; if (/^BE\d{2}967/.test(s)) return 'Wise';
  if (/^[A-Z]{2}\d{2}/.test(s) && !/^HU/.test(s)) return '';
  const d = s.replace(/^HU\d{2}/, '').replace(/\D/g, ''); if (d.length < 16) return '';
  const C = { '117': 'OTP', '304': 'Binx', '120': 'Raiffeisen', '121': 'Raiffeisen', '104': 'K&H', '107': 'CIB', '109': 'UniCredit', '116': 'Erste', '100': 'MÁK' };
  const ACC = { '116000060000000002977889': 'Revolut' };   // ismert közvetítő (gyűjtő) számla: a bankkód nem a küldő bankját mutatja (a felület BANK_ACC párja)
  if (ACC[d] !== undefined) return ACC[d];
  return C[d.slice(0, 3)] || (d[0] === '5' ? 'Takarékbank' : '');   // 5xx: takarékszövetkezetek / Takarékbank
}
/** Az utóbbi 90 nap elvetett banki tételei (visszaállíthatók, vagy tagi kölcsönként rögzíthetők). */
function szBankDismissed_() {
  let all = []; try { all = readAll_('bankTx'); } catch (e) { return []; }
  const lim = Utilities.formatDate(new Date(Date.now() - 90 * 864e5), SHEET_TZ, 'yyyy-MM-dd');
  return all.filter(t => t.status === 'elvetve' && !t.technical && String(t.valueDate || '') >= lim).slice(-60);
}
/** A Pénzügyek oldalra: a kezeletlen beérkező jóváírások (90 napra visszamenőleg); ami közben máshogy kifizetetté vált, kimarad. */
function szBankOpen_() {
  let all = []; try { all = readAll_('bankTx'); } catch (e) { return []; }
  const lim = Utilities.formatDate(new Date(Date.now() - 90 * 864e5), SHEET_TZ, 'yyyy-MM-dd'), inv = {}; readAll_('finInvoice').forEach(x => { inv[x.id] = x; });
  const docs = szBankDocIndex_(Object.keys(inv).map(k => inv[k]));
  /* kimenő utalás, amely érkezésekor még nem volt párosítható (pl. a szakember számlája később került be): most újra megnézzük */
  all = all.map(t => { if (t.dir !== 'KI' || t.status || t.technical || String(t.valueDate || '') < lim || !/^HUF$/i.test(t.currency || 'HUF')) return t; let m = null; try { m = szBankCrewMatch_(t); } catch (e) { } return m ? Object.assign({}, t, { matchInvoice: 'pay:' + m.id, matchScore: m.sc, status: 'javaslat' }) : t; });
  return all.filter(t => (t.dir === 'BE' || (t.dir === 'KI' && (t.status === 'javaslat' || szLoanNote_(t.note)))) && !t.technical && (!t.status || t.status === 'javaslat') && String(t.valueDate || '') >= lim)
    .map(t => szBankRefFix_(t, inv, docs)).filter(t => t)
    .filter(t => { const x = t.matchInvoice && inv[t.matchInvoice]; return !(x && t.status === 'javaslat' && (Number(x.invPaid) || 0) >= (Number(x.invGross) || 0) && Number(t.matchScore) >= 95); })   // a számlázz.hu közben magától párosította
    .slice(-200);
}

/* ===== Kifizetett, de még számla nélküli kimenő utalások (pl. díjbekérő alapján fizetett szállító) =====
   A díjbekérő nem számla, ezért a számlázz.hu-ba nem érkezik bejövő számlaként – a kiadás eddig csak a végszámla megérkezésekor jelent meg.
   Most a banki utalásból azonnal rögzíthető kiadásként; amikor a végszámla megérkezik, ugyanahhoz a kiadáshoz kapcsolódik (nem lesz kétszer). */
function szBankPayNoDoc_() {
  let all = []; try { all = readAll_('bankTx'); } catch (e) { return []; }
  const lim = Utilities.formatDate(new Date(Date.now() - 90 * 864e5), SHEET_TZ, 'yyyy-MM-dd');
  let docs = []; try { docs = readAll_('szDocs').filter(d => d.kind === 'be' && !d.storno); } catch (e) { }
  const pw = n => szBankNorm_(n).split(' ').filter(w => w.length >= 3);
  const sameP = (a, b) => { const A = pw(a), B = pw(b); return A.length && B.length && A.some(w => B.indexOf(w) >= 0); };
  /* van-e már hozzá bejövő számla: azonos bruttó, ugyanaz a szállító (kártyásnál a közleményben szereplő kereskedő is), a dátum 45 napon belül;
     egy számla csak egy utaláshoz tartozhat (pl. a havonta azonos összegű Yettel-számla a saját hónapja terheléséhez) – 2026-12-18 */
  const usedDoc = {};
  /* a közleményben a számla sorszáma áll, és ugyanaz a szállító (név vagy bankszámla): akkor is a számlához tartozik, ha részletekben ment
     (Ervin, 2026-12-18: az E-GUFA-2026-84 nettója és ÁFA-ja két külön utalásban – szakember számlája, a Fizetésekhez tartozik, nem kiadás) */
  const byNo = t => { const n = String(t.note || '').toUpperCase().replace(/\s+/g, ''), acc = szDigits_(t.partnerAccount).slice(-16);
    return docs.some(d => String(d.no || '').length >= 5 && n.indexOf(String(d.no).toUpperCase().replace(/\s+/g, '')) >= 0 && (sameP(d.partnerName, t.partnerName) || (acc && szDigits_(d.partnerAccount).slice(-16) === acc))); };
  const hasDoc = t => { if (byNo(t)) return true; const am = Math.round(Math.abs(Number(t.amount) || 0));
    const c = docs.filter(d => !usedDoc[d.id] && Math.abs(Math.round(Number(d.gross) || 0) - am) <= 1 && (sameP(d.partnerName, t.partnerName) || szPartnerMatch_(d, t)) && szDayDiff_(d.kelt || d.telj, t.valueDate) <= 45)
      .sort((a, b) => szDayDiff_(a.kelt || a.telj, t.valueDate) - szDayDiff_(b.kelt || b.telj, t.valueDate))[0];
    if (c) usedDoc[c.id] = 1; return !!c; };
  all = all.slice().sort((a, b) => String(a.valueDate).localeCompare(String(b.valueDate)));
  const base = all.filter(t => t.dir === 'KI' && !t.technical && !t.status && /^HUF$/i.test(t.currency || 'HUF') && String(t.valueDate || '') >= lim
      && !szLoanNote_(t.note) && !/\bNAV\b|ad[óo]hivatal|kincst[áa]r/i.test(String(t.partnerName || '')) && !hasDoc(t));
  /* automatikus szabály (Ervin, 2026-12-18: „ez automatikusan menjen a rezsibe”): az ilyen tétel magától kiadás lesz, a beállított alappal és ÁFA-kulccsal */
  const rules = szBankAutoRules_(), done = {};
  if (rules.length) base.forEach(t => { const k = szAutoKey_(t), r = k && rules.find(x => x.key === k && x.mode !== 'fix'); if (!r) return;
    const gross = Math.round(Math.abs(Number(t.amount) || 0)); if (!gross) return;
    try { if (szBankExpenseDo_({ name: 'Automatikus szabály (' + (r.by || 'ügyvezető') + ')' }, t, { fund: r.fund, net: Math.round(gross / (1 + (Number(r.vat) || 0) / 100)), name: r.name })) done[t.id] = 1; } catch (e) { Logger.log('Automatikus banki kiadás: ' + e); } });
  /* havi fix kiadás része (Ervin, 2026-12-18: a „Yettel üzlet” 4 200 Ft a tablet eSim-je, ami a rezsiben havi fixként már szerepel – „vesd el visszamenőleg azokat amik gyanúsan hasonlóak”):
     a kártyás terhelés ugyanazé a szolgáltatóé, mint egy abban a hónapban érvényes fix tétel, és az összege annak 90–135%-a (nettó vagy bruttó, kis árváltozás) → magától elvetve, „fix:<id>” jelöléssel; havonta fix tételenként egy */
  let fixes = []; try { fixes = readAll_('finExpense').filter(e => e.kind === 'fix' && e.from && Number(e.amount) > 0); } catch (e) { }
  if (fixes.length) { const used = {}; all.forEach(t => { const m = /^fix:(.+)$/.exec(String(t.matchInvoice || '')); if (m) used[m[1] + '|' + String(t.valueDate || '').slice(0, 7)] = 1; });
    base.forEach(t => { if (done[t.id]) return; const f = szFixOf_(t, fixes, rules, used); if (!f) return;
      if (szBankFixDo_({ name: 'Automatikus – havi fix: ' + String(f.name || '').slice(0, 80) }, t, f)) { done[t.id] = 1; used[f.id + '|' + String(t.valueDate || '').slice(0, 7)] = 1; } }); }
  if (Object.keys(done).length) { dataBump_(); try { SC_.memo = {}; } catch (e) { } }
  return base.filter(t => !done[t.id] && Math.abs(Number(t.amount) || 0) >= 500)
    .sort((a, b) => String(b.valueDate).localeCompare(String(a.valueDate))).slice(0, 100);
}
/* a fix tétel nevéből a szolgáltató: a termék neve mellé a számlázó cég (Claude → Anthropic, ChatGPT → OpenAI, eSim / internet → mobilszolgáltató) */
const SZ_FIX_SYN_ = { claude: ['anthropic'], chatgpt: ['openai'], gpt: ['openai'], esim: ['yettel', 'telekom', 'vodafone', 'one'], internet: ['yettel', 'telekom', 'vodafone', 'digi', 'one'], telefon: ['yettel', 'telekom', 'vodafone', 'one'], mobil: ['yettel', 'telekom', 'vodafone', 'one'], podcast: ['adobe'] };
const SZ_FIX_STOP_ = ['elofizetes', 'eves', 'havi', 'havidij', 'dij', 'tabletbe', 'tablet', 'berlet', 'brutto', 'netto'];
function szFixWords_(name) { const W = szBankNorm_(name).split(' ').filter(w => w.length >= 3 && SZ_FIX_STOP_.indexOf(w) < 0); let o = W.slice(); W.forEach(w => { if (SZ_FIX_SYN_[w]) o = o.concat(SZ_FIX_SYN_[w]); }); return o; }
/** melyik (abban a hónapban érvényes) havi fix tételhez tartozik a banki terhelés – tanult szabály (kereskedő → fix) vagy név + összeg alapján */
function szFixOf_(t, fixes, rules, used) {
  const m = String(t.valueDate || '').slice(0, 7), g = Math.round(Math.abs(Number(t.amount) || 0)); if (!m || !g) return null;
  const act = fixes.filter(f => f.from <= m && (!f.to || f.to >= m) && !used[f.id + '|' + m] && g >= Number(f.amount) * 0.9 && g <= Number(f.amount) * 1.35);
  if (!act.length) return null;
  const k = szAutoKey_(t), r = k && (rules || []).find(x => x.mode === 'fix' && x.key === k); if (r) { const f = act.find(x => x.id === r.fixId); if (f) return f; }
  const T = szBankNorm_(String(t.partnerName || '') + ' ' + szCardMerchant_(t)).split(' ').filter(w => w.length >= 3);
  return act.filter(f => szFixWords_(f.name).some(w => T.indexOf(w) >= 0)).sort((a, b) => Math.abs(Number(a.amount) - g) - Math.abs(Number(b.amount) - g))[0] || null;
}
/** a banki tétel elvetése, mert egy havi fix kiadás része (nem lesz belőle második kiadás); true, ha most történt */
function szBankFixDo_(u, t, f) {
  let ok = false;
  withLock_(() => { const sh = sheetFor_('bankTx'), row = findRow_(sh, t.id); if (!row) return; const x = readRow_('bankTx', sh, row); if (x.status) return;
    x.status = 'elvetve'; x.matchInvoice = 'fix:' + f.id; x.handledBy = u.name; x.handledAt = now_(); putRow_('bankTx', sh, x, row); dbFlush_(); ok = true; });
  if (ok) logEvent_(u, 'Bevétel és kiadás', t.partnerName || 'Banki utalás', 'Havi fix tétel része (' + (f.name || '') + '), elvetve: ' + Math.round(Math.abs(Number(t.amount) || 0)) + ' Ft');
  return ok;
}
/** kézzel: „ez a havi fix része” – elveti, és megjegyzi a kereskedőt, így a következő hónapok ilyen terhelése magától kerül ide */
function szBankFixLink_(u, a) {
  const id = str_(a && a.id, 64), fixId = str_(a && a.fixId, 64), t = readAll_('bankTx').find(x => x.id === id); if (!t) throw new Error('A tétel nem található.');
  const f = readAll_('finExpense').find(x => x.id === fixId && x.kind === 'fix'); if (!f) throw new Error('A havi fix tétel nem található – frissítsd az oldalt.');
  szBankFixDo_(u, t, f);
  const k = szAutoKey_(t); if (k) withLock_(() => { const L = szBankAutoRules_().filter(r => r.key !== k); L.push({ key: k, mode: 'fix', fixId: f.id, label: (t.partnerName || k) + ' → havi fix: ' + (f.name || ''), by: u.name, at: now_() }); szBankAutoSave_(L); });
  dataBump_(); try { SC_.memo = {}; } catch (e) { }
  return finData_();
}
/* ===== Automatikus banki kiadás-szabályok (ScriptProperties: BANK_AUTO_RULES) ===== */
const BANK_AUTO_PROP_ = 'BANK_AUTO_RULES';
/** a szabály kulcsa: kártyásnál a kereskedő (a „*…” / „/…” rendelésszám és a számjegyek nélkül), egyébként a partner neve */
function szAutoKey_(t) { const n = String(t && t.note || ''); const m = /^\d{6}\*{3,}\d{4}\s+([^\\]*)/.exec(n) || /^\d{4}\.\d{2}\.\d{2}\s+\d{6,}\s+(.+?)(?:\s+\d+(?:[.,]\d+)?\s?[A-Z]{3}.*)?\s*$/.exec(n);
  const raw = m ? String(m[1]).replace(/\s+-APPLE$/i, '').split(/[*\/]/)[0] : String(t && t.partnerName || ''); return szBankNorm_(raw).replace(/[\d\s]+/g, ''); }
function szBankAutoRules_() { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty(BANK_AUTO_PROP_) || '[]') || []; } catch (e) { return []; } }
function szBankAutoSave_(L) { PropertiesService.getScriptProperties().setProperty(BANK_AUTO_PROP_, JSON.stringify(L.slice(0, 200))); }
/** szabály törlése (a már rögzített kiadások maradnak) */
function szBankAutoDel_(u, a) { const k = str_(a && a.key, 200); withLock_(() => szBankAutoSave_(szBankAutoRules_().filter(r => r.key !== k))); logEvent_(u, 'Bevétel és kiadás', 'Automatikus szabály', 'Törölve: ' + k); return finData_(); }
/** a banki tétel kiadásként rögzítése (kézi és automatikus út közös része); true, ha most rögzült */
function szBankExpenseDo_(u, t, a) {
  const gross = Math.round(Math.abs(Number(t.amount) || 0)), net = Math.min(gross, Math.round(Number(a.net) || 0)); if (!(net > 0)) throw new Error('Add meg a nettó összeget.');
  const r = finClean_('finExpense', { name: str_(a.name, 200) || ((t.partnerName || 'Szállító') + (t.note ? ' – ' + t.note : '')), fund: a.fund === 'marketing' ? 'marketing' : 'rezsi', kind: 'egyszeri',
    month: String(t.valueDate || today_()).slice(0, 7), amount: net, note: 'banki utalás ' + (t.valueDate || '') + ' · bruttó ' + gross + ' Ft · a számla még nem érkezett meg · ' + t.id });
  let ok = false;
  withLock_(() => { const sh = sheetFor_('bankTx'), row = findRow_(sh, t.id); if (!row) return; const x = readRow_('bankTx', sh, row); if (x.status) return;
    putRow_('finExpense', sheetFor_('finExpense'), r, 0); x.status = 'kiadas'; x.matchInvoice = 'exp:' + r.id; x.handledBy = u.name; x.handledAt = now_(); putRow_('bankTx', sh, x, row); dbFlush_(); ok = true; });
  if (ok) logEvent_(u, 'Bevétel és kiadás', t.partnerName || 'Banki utalás', 'Kiadásként rögzítve banki utalásból (számla nélkül): ' + gross + ' Ft');
  return ok;
}
/** Kimenő utalás → kiadás (a végszámla később ehhez kapcsolódik). */
function szBankExpense_(u, a) {
  const id = str_(a && a.id, 64), t = readAll_('bankTx').find(x => x.id === id); if (!t) throw new Error('A tétel nem található.');
  if (t.status) return finData_();   // már kezelve (többszöri kattintás)
  const gross = Math.round(Math.abs(Number(t.amount) || 0)), net = Math.round(Number(a.net) || 0); if (!(net > 0)) throw new Error('Add meg a nettó összeget.');
  if (net > gross) throw new Error('A nettó összeg nem lehet nagyobb az utalt bruttó összegnél (' + gross + ' Ft).');
  szBankExpenseDo_(u, t, a);
  if (a.auto) { const k = szAutoKey_(t); if (k) withLock_(() => { const L = szBankAutoRules_().filter(r => r.key !== k);   // „ezután az ilyet magától” – a szabály kulcsa a kereskedő / partner
    L.push({ key: k, label: str_(a.ruleName || a.name, 200) || t.partnerName || k, name: str_(a.ruleName || a.name, 200), fund: a.fund === 'marketing' ? 'marketing' : 'rezsi', vat: [27, 18, 5, 0].indexOf(Number(a.vat)) >= 0 ? Number(a.vat) : Math.round((gross / net - 1) * 100), by: u.name, at: now_() }); szBankAutoSave_(L); }); }
  dataBump_(); try { SC_.memo = {}; } catch (e) { }   // a választ már a módosított adatból számoljuk (a korábbi olvasás memóriája nem hozhatja vissza a tételt)
  return finData_();
}
/** Banki utalás összekapcsolása egy már meglévő (pl. kézzel rögzített) kiadással – így nem kerül be kétszer.
 *  Akkor is használható, ha a tétel korábban egy (azóta duplikátumként törölt) saját kiadáshoz kapcsolódott. */
function szBankExpLink_(u, a) {
  const id = str_(a && a.id, 64), expId = str_(a && a.expId, 64);
  const t = readAll_('bankTx').find(x => x.id === id); if (!t) throw new Error('A banki tétel nem található.');
  const e = readAll_('finExpense').find(x => x.id === expId); if (!e) throw new Error('A kiadás nem található – frissítsd az oldalt.');
  if (t.status && t.status !== 'kiadas') throw new Error('Ez a banki tétel már máshogy van kezelve.');
  withLock_(() => { const sh = sheetFor_('bankTx'), row = findRow_(sh, id); if (!row) return; const x = readRow_('bankTx', sh, row);
    x.status = 'kiadas'; x.matchInvoice = 'exp:' + expId; x.handledBy = u.name; x.handledAt = now_(); putRow_('bankTx', sh, x, row); dbFlush_(); });
  logEvent_(u, 'Bevétel és kiadás', t.partnerName || 'Banki utalás', 'Banki utalás összekapcsolva a meglévő kiadással: ' + (e.name || '') + ' (nem került be újra)');
  dataBump_(); try { SC_.memo = {}; } catch (er) { }
  return finData_();
}
/** A végszámla megérkezett: van-e hozzá már (banki utalásból rögzített) kiadás – azonos bruttó összeg és szállító */
function szBankExpOf_(d) {
  const am = Math.round(Number(d.gross) || 0), pw = n => szBankNorm_(n).split(' ').filter(w => w.length >= 3), D = pw(d.partnerName + (szDocTaxi_(d) === 'Bolt taxi' ? ' bolt' : ''));   // Bolt-számla a sofőr nevén – a kártyás terhelésen „BOLT.EU/…” áll
  let tx = []; try { tx = readAll_('bankTx').filter(t => t.status === 'kiadas' && /^exp:/.test(t.matchInvoice || '')); } catch (e) { return null; }
  const tol = /^be_amz_/.test(String(d.id || '')) ? Math.max(1, Math.abs(am) * 0.03) : 1;   // Amazon: euróban számláz, a kártyás terhelés forintban – kis árfolyam-eltérés
  /* kártyás tételnél a partner neve nyers (pl. „BARIONP*YettelSzla”): a kiadás (már olvasható) megnevezésének szavai is számítanak */
  let exN = {}; try { readAll_('finExpense').forEach(e => { exN[e.id] = String(e.name || '').split(' – ')[0]; }); } catch (e) { }
  /* egy kiadáshoz csak egy számla: a már számlához kötött kiadás kimarad; a havonta azonos összegű tételnél (pl. Yettel) a dátumban legközelebbi, 45 napon belül */
  let linked = {}; try { readAll_('szDocs').forEach(x => { if (x.expenseId && x.id !== d.id) linked[x.expenseId] = 1; }); } catch (e) { }
  const t = tx.filter(t => !linked[t.matchInvoice.slice(4)] && Math.abs(Math.round(Math.abs(Number(t.amount) || 0)) - am) <= tol && szDayDiff_(d.kelt || d.telj, t.valueDate) <= 45
      && (pw(t.partnerName).concat(pw(exN[t.matchInvoice.slice(4)])).some(w => D.indexOf(w) >= 0) || szPartnerMatch_(d, t)))
    .sort((a, b) => szDayDiff_(d.kelt || d.telj, a.valueDate) - szDayDiff_(d.kelt || d.telj, b.valueDate))[0];
  return t ? t.matchInvoice.slice(4) : null;
}
