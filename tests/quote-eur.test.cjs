const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const mnbEur = require('../api/mnb-eur.js');

async function test() {
  const S = { me: { role: 'admin' }, deals: [{ id: 'demo', client: 'Example SA', contactPhone: '+32 2 555 0100' }] };
  let editor = '', rateRequests = 0;
  const ctx = vm.createContext({
    AbortSignal, S, ACT: {}, PH_CC: [['BE', '🇧🇪', '+32']], EU_CC: ['BE'],
    isAdmin: () => true, num: v => Number(v) || 0, esc: v => String(v ?? ''), $: () => null,
    window: { addEventListener() {} },
    document: { addEventListener() {}, getElementById() {}, querySelector() {} },
    openModal: (_, html) => { editor = html; },
    fetch: async url => {
      assert.equal(url, '/api/mnb-eur?c=EUR');
      rateRequests++;
      return { ok: true, json: async () => ({ date: '2026-11-27', rate: 369.7 }) };
    }
  });
  const run = expr => vm.runInContext(expr, ctx);
  run(fs.readFileSync(path.join(__dirname, '../quote.js'), 'utf8'));
  run(`
    const items=[{name:'Photography',qty:'2',price:'250000'}];
    S.q={currency:'EUR',eurRate:'400',lang:'en',dealId:'demo',items,opts:[{items}],oi:0,rc:{name:'Example SA'},sig:{name:'Egri Ervin'}};
    qEdit();
  `);
  assert.match(editor, /name="qi_eurprice_0" value=""[^>]*inputmode="decimal"/);
  assert.doesNotMatch(editor, /name="q_rate"|class="q-bh"|class="q-sumb"/);
  await run('qLoadMnb(S.q)');
  assert.equal(rateRequests, 1);
  run('qEdit()');
  assert.match(editor, /MNB-árfolyam · 1 EUR = 369,70 HUF · 2026\. 11\. 27\./);
  assert.match(editor, /name="qi_eurprice_0" value="676,22"/);

  run(`
    const fields=new Map([['qi_name_0','Photography'],['qi_qty_0','2'],['qi_eurprice_0','725,50']]);
    qRead(fields,'qi_eurprice_0');
    S.q=JSON.parse(JSON.stringify(S.q));
  `);
  assert.equal(run('qQuoteTotals(S.q).eurCents'), 145100);
  assert.equal(run('S.q.items[0].price'), '250000');
  assert.match(run('qPageHtml()'), /EUR 1,451\.00/);
  assert.doesNotMatch(run('qPageHtml()'), /EUR 725\.50|Unit price|>Qty</);   // devizás: csak a sor összege
  run('S.q.qtyCol=true');assert.match(run('qPageHtml()'), />Qty<.*<td colspan="2">Total/);run('S.q.qtyCol=false');
  assert.doesNotMatch(run('qPageHtml()'), /class="r qp-br"/);
  assert.match(run('qPageHtml()'), /Amount payable in HUF<\/td><td class="r">HUF 536,435/);
  assert.equal(run('qQuoteTotals(S.q).total'), 536435);
  assert.match(run('qPageHtml()'), /Payment must be made in Hungarian forints \(HUF\)\./);
  assert.match(run('qPageHtml()'), /all currency conversion and bank transfer fees/);
  assert.match(run('qPageHtml()'), /full HUF amount specified.*credited to Lumos Motion Kft/);
  assert.match(run('qPageHtml()'), /EUR 1 = HUF 369\.70 · 27 November 2026/);

  run('S.q.opts[0].discOn=true; S.q.opts[0].disc="10"');
  assert.match(run('qPageHtml()'), /Amount payable in HUF<\/td><td class="r">HUF 482,791/);
  assert.equal(run('qQuoteTotals(S.q).total'), 482791);
  // tételenkénti kedvezmény: a tételnél áthúzott eredeti ár, az összesítésben százalék nélküli „Discount” sor
  run('S.q.opts[0].discMode="items"; S.q.opts[0].items[0].dp="10"');
  assert.match(run('qPageHtml()'), /<th class="r qp-c-o">Price<\/th><th class="r qp-c-k">Disc\.<\/th>.*<td class="r qp-c-o">EUR 1,451\.00<\/td><td class="r qp-c-k">−10%<\/td><td class="r"><b>EUR 1,305\.90<\/b>/);
  assert.match(run('qPageHtml()'), /<td colspan="3">Item discounts<\/td><td class="r">−EUR 145\.10/);
  assert.equal(run('qQuoteTotals(S.q).total'), 482791);
  // (2026-12-19) tételkedvezmény + egészre szóló együtt: előbb a tételek, aztán a maradékból a csomagkedvezmény
  run('delete S.q.opts[0].discMode; S.q.opts[0].disc="5"');
  assert.match(run('qPageHtml()'), /Item discounts<\/td><td class="r">−EUR 145\.10.*Package discount \(5%\)<\/td><td class="r">−EUR 65\.30/);
  run('S.q.opts[0].disc=""; S.q.opts[0].discMode="items"');
  run('S.q.opts[0].items[0].dp="35"');
  assert.equal(run('qQuoteTotals(S.q).eurCents'), 116080);   // legfeljebb 20%
  run('S.q.opts[0].items[0].dp=""');
  assert.doesNotMatch(run('qPageHtml()'), /qp-was|qp-disc/);
  run('delete S.q.opts[0].discMode; delete S.q.opts[0].items[0].dp');
  run('S.q.opts[0].discOn=false; S.q.opts[0].noTot=true');
  assert.match(run("qPageHtml()"), /EUR 1,451\.00<\/b><small class="qp-desc">HUF 536,4\d\d/);
  assert.doesNotMatch(run('qPageHtml()'), /qp-huf-payable/);
  run('S.q.opts[0].noTot=false; S.q.lang="hu"');
  assert.match(run('qPageHtml()'), /Fizetendő forintban.*536 435 Ft/);
  assert.match(run('qPageHtml()'), /A fizetés magyar forintban \(HUF\) esedékes/);

  run('S.q.currency="HUF"; S.q.lang="en"; qEdit()');
  assert.match(editor, /name="qi_price_0" value="250 000"/);
  assert.doesNotMatch(editor, /class="q-bh"/);
  run('S.deals[0].contactPhone="+36 1 555 0100";qEdit()');
  assert.match(editor, /class="q-bh"/);
  assert.doesNotMatch(run('qPageHtml()'), /qp-payment-terms/);
  run('S.q.currency="EUR"');
  assert.match(run('qPageHtml()'), /Amount payable in HUF<\/td><td class="r">HUF 681,272/);

  /* Egri Ervin E.V. (alanyi adómentes): nincs bruttó oszlop, a nettó a végösszeg, a kiállító és a fájlnév az E.V.-é */
  run('S.q.currency="HUF"; S.q.lang="hu"; S.q.issuer="ev"; S.q.opts[0].discOn=true; S.q.opts[0].disc="10"; qEdit()');
  assert.doesNotMatch(editor, /class="q-bh"|class="q-sumb"/);
  assert.match(editor, /name="q_issuer" value="ev" checked/);
  const evPage = run('qPageHtml()');
  assert.doesNotMatch(evPage, /qp-br|Bruttó|27%|lumos-motion-stacked/);
  assert.match(evPage, /Ajánlatot adja<\/small><b>Egri Ervin E\.V\.<\/b>/);
  assert.match(evPage, /alanyi adómentes: az árakat ÁFA nem terheli/);
  assert.match(evPage, /Kedvezményes ár<\/td><td class="r">450 000 Ft<\/td><\/tr>/);
  assert.match(run('qFileName()'), /_Egri_Ervin_EV\.pdf$/);
  run('S.q.lang="en"');
  assert.match(run('qPageHtml()'), /Prepared by<\/small><b>Egri Ervin E\.V\.<\/b>.*VAT-exempt/s);
  run('S.q.lang="de"; S.q.currency="EUR"');
  assert.match(run('qPageHtml()'), /Kleinunternehmerregelung.*Bankkonto von Egri Ervin E\.V\./s);
  /* más értékesítő: nem látja a választót, és az E.V. beállítás sem érvényesül */
  run('isAdmin=()=>false; S.q.currency="HUF"; S.q.lang="hu"; qEdit()');
  assert.doesNotMatch(editor, /q_issuer|Egri Ervin E\.V\./);
  assert.equal(run('S.q.issuer'), undefined);
  assert.doesNotMatch(run('qPageHtml()'), /Egri Ervin E\.V\./);
  run('isAdmin=()=>true');
  run('delete S.q.issuer; S.q.currency="HUF"; S.q.lang="hu"');
  assert.match(run('qPageHtml()'), /Lumos Motion Kft\..*Bruttó/s);

  global.fetch = async () => new Response(`
    <table><caption class="ttl">Napi árfolyamok: 2026. november 27., péntek</caption>
    <tbody><tr><td class="fw-b">EUR</td><td>euro</td><td>1</td><td>369,70</td></tr></tbody></table>
  `);
  let result;
  const res = { setHeader() {}, end(value) { result = JSON.parse(value); } };
  await mnbEur({ method: 'GET' }, res);
  assert.equal(res.statusCode, 200);
  assert.deepEqual(result, { rate: 369.7, date: '2026-11-27' });
  global.fetch = async () => new Response(`
    <table><caption class="ttl">Napi árfolyamok: 2026. november 27., péntek</caption>
    <tbody><tr><td class="fw-b">EUR</td><td>euro</td><td>1</td><td>369,70</td></tr><tr><td class="fw-b">USD</td><td>USA-dollár</td><td>1</td><td>355,12</td></tr><tr><td class="fw-b">GBP</td><td>angol font</td><td>1</td><td>440,05</td></tr></tbody></table>
  `);
  await mnbEur({ method: 'GET', query: { c: 'USD' } }, res);
  assert.deepEqual(result, { rate: 355.12, date: '2026-11-27' });
  await mnbEur({ method: 'GET', query: { c: 'gbp' } }, res);
  assert.deepEqual(result, { rate: 440.05, date: '2026-11-27' });
  console.log('PASS direct EUR, MNB payable amount, HUF payment terms, and tax display');
}
test().catch(error => { console.error(error); process.exitCode = 1; });
