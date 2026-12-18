/* Banki tétel elvetése / rögzítése frissítés közben (Ervin, 2026-12-18): a kérés a böngészőben megmarad, a tétel rejtve, betöltéskor újraküldés, nyugta után törlődik. */
const fs = require('fs'), path = require('path'), assert = require('assert');
const fe = fs.readFileSync(path.join(__dirname, '..', 'finance.js'), 'utf8');
const a = fe.indexOf('function bankPayHide('), b = fe.indexOf('function bankCountry(');
assert(a > 0 && b > a, 'a függő banki kérések blokkja nem található');
const store = {}, sent = [];
const env = { localStorage: { getItem: k => store[k] || null, setItem: (k, v) => { store[k] = v; } }, S: {},
  call: (fn, args) => { sent.push(fn + ':' + args.id); return Promise.resolve({}); }, finApply() {}, render() {}, handleErr(e) { throw e; }, finCall() {} };
const X = new Function(...Object.keys(env), fe.slice(a, b) + '\nreturn {bankPayHide,bpSend,bpPend,bpPendSet,bpPendFlush};')(...Object.values(env));
X.bpPendSet('t1', { fn: 'szBankSet', args: { id: 't1', status: 'elvetve' }, at: Date.now() });   // frissítés előtt elküldött, még nem nyugtázott elvetés
X.bpPendSet('old', { fn: 'szBankSet', args: { id: 'old', status: 'elvetve' }, at: Date.now() - 2 * 864e5 });
assert.deepStrictEqual(X.bankPayHide([{ id: 't1' }, { id: 't2' }]).map(t => t.id), ['t2'], 'a függő tétel frissítés után is rejtve');
X.bpPendFlush();
setTimeout(() => {
  assert.deepStrictEqual(sent, ['szBankSet:t1'], 'betöltéskor újraküldi (a régit nem)');
  assert.deepStrictEqual(Object.keys(X.bpPend()), [], 'nyugta után a függő lista üres');
  console.log('bank-pend: rendben');
}, 20);
