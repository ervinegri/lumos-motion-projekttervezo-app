/* Tagi kölcsön: a bank neve a számlaszámból (felület bankNameOf ↔ háttér bankNameOf_ egyezik), és az út iránya (honnan → hova). */
const fs = require('fs'), path = require('path'), assert = require('assert');
const root = path.join(__dirname, '..');
const pick = (src, start) => { const i = src.indexOf(start); assert(i >= 0, 'nincs: ' + start); let d = 0, j = src.indexOf('{', i); for (; j < src.length; j++) { if (src[j] === '{') d++; else if (src[j] === '}' && --d === 0) break; } return src.slice(i, j + 1); };
const fe = fs.readFileSync(path.join(root, 'finance.js'), 'utf8'), be = fs.readFileSync(path.join(root, 'apps-script/src/50_szamlazas_szerzodesek.gs'), 'utf8');
const codes = fe.slice(fe.indexOf('const BANK_CODES='), fe.indexOf(';', fe.indexOf('const BANK_CODES=')) + 1);
const loanBankLine = fe.slice(fe.indexOf('const loanBank='), fe.indexOf('\n', fe.indexOf('const loanBank=')));
const accLine = fe.slice(fe.indexOf('const BANK_ACC='), fe.indexOf('\n', fe.indexOf('const BANK_ACC=')));
const F = new Function(codes + '\n' + accLine + '\n' + loanBankLine + '\n' + pick(fe, 'function bankNameOf(') + '\n' + pick(fe, 'function loanSides(') + '\n' + pick(fe, 'function loanRoute(') + '\nreturn {bankNameOf,loanRoute};')();
const B = new Function(pick(be, 'function bankNameOf_(') + '\nreturn bankNameOf_;')();
const cases = [
  ['HU17 3040 0001 0000 0000 4823 1646', 'Binx'], ['11714006-26011093', 'OTP'], ['11773016-12345678-00000000', 'OTP'], ['HU42117730161111101800000000', 'OTP'],
  ['12010000-11111111', 'Raiffeisen'], ['LT12 3250 0123 4567 8901', 'Revolut'], ['GB33REVO00996912345678', 'Revolut'], ['DE89370400440532013000', ''], ['116000060000000002977889', 'Revolut'], ['504530701000079500000000', 'Takarékbank'], ['11600006-00000000-12345678', 'Erste'], ['', ''], ['123', '']
];
let fail = 0;
for (const [acc, want] of cases) {
  for (const [nm, fn] of [['felület', F.bankNameOf], ['háttér', B]]) { const got = fn(acc); if (got !== want) { fail++; console.log('FAIL ' + nm + ': ' + acc + ' → ' + got + ' (várt: ' + want + ')'); } }
}
const tx = { account: 'HU17304000010000000048231646', partnerAccount: '11773016-12345678' };
const chk = (got, want, msg) => { if (got !== want) { fail++; console.log('FAIL ' + msg + ': ' + got + ' (várt: ' + want + ')'); } };
chk(F.loanRoute({ kind: 'vissza' }, tx), 'Binx → OTP', 'visszafizetés a bankból');
chk(F.loanRoute({ kind: 'be' }, tx), 'OTP → Binx', 'kölcsön a bankból');
chk(F.loanRoute({ kind: 'vissza', bank: 'Revolut', bank2: 'Revolut' }, tx), 'Revolut → Revolut', 'a rögzített bank az elsődleges');
chk(F.loanRoute({ kind: 'be' }), '', 'bank nélkül üres');
chk(F.loanRoute({ kind: 'be', note: 'Revolut' }), '? → Revolut', 'csak az egyik oldal ismert');
if (fail) { console.log(fail + ' hiba'); process.exit(1); }
console.log('loan-bank: rendben');
/* párosítás: két részlet, korábbi időszak kiszűrése */
{
  const P = new Function('S', pick(fe, 'function loanBankPairs(') + '\nreturn loanBankPairs();');
  const S = { fin: { loan: [{ id: 'a', date: '2026-02-16', kind: 'be', amount: 7300000 }, { id: 'b', date: '2026-02-21', kind: 'vissza', amount: 1200000 }],
    bankTxLoan: [{ id: 't1', valueDate: '2026-02-16', dir: 'BE', amount: 7290000 }, { id: 't2', valueDate: '2026-02-16', dir: 'BE', amount: 10000 }, { id: 't3', valueDate: '2026-02-21', dir: 'KI', amount: -1200000 }, { id: 'old', valueDate: '2025-07-04', dir: 'KI', amount: -200000 }] } };
  const r = P(S);
  chk(r.byLoan.a && r.byLoan.a.parts && r.byLoan.a.parts.length, 2, 'két részletben érkezett kölcsön');
  chk(r.byLoan.b && r.byLoan.b.id, 't3', 'pontos összeg');
  chk(r.pend.length, 0, 'a tábla előtti (2025-ös) utalás nem vár rögzítésre');
  if (fail) { console.log(fail + ' hiba'); process.exit(1); }
}
