/* Fix fizetés hónaptól (2026-12-08): a változás / megszüntetés a korábbi hónapokat nem írja át. */
const fs = require('fs'), path = require('path'), assert = require('assert');
const gs = fs.readFileSync(path.join(__dirname, '../apps-script/src/70_nav_naplo_felhasznalok.gs'), 'utf8');
const grab = (src, name) => { const i = src.indexOf('function ' + name + '('); assert(i >= 0, name); let d = 0, j = src.indexOf('{', i);
  for (let k = j; k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}' && !--d) return src.slice(i, k + 1); } };
const salHistOf_ = eval('(' + grab(gs, 'salHistOf_') + ')'), salHistSet_ = eval('(' + grab(gs, 'salHistSet_').replace('salHistOf_', 'salHistOf_') + ')');
const fe = fs.readFileSync(path.join(__dirname, '../views-alap.js'), 'utf8'), num = v => Number(v) || 0;
const salAt = eval('(' + grab(fe, 'salAt') + ')');
const u = { salary: 50000 };
salHistSet_(u, '2026-12', 0);
assert.deepStrictEqual(u.salHist, [{ from: '', salary: 50000 }, { from: '2026-12', salary: 0 }]);
assert.strictEqual(u.salary, 0);
assert.strictEqual(salAt(u, '2026-10'), 50000); assert.strictEqual(salAt(u, '2026-11'), 50000);
assert.strictEqual(salAt(u, '2026-12'), 0); assert.strictEqual(salAt(u, '2027-03'), 0);
salHistSet_(u, '2027-02', 80000); assert.strictEqual(salAt(u, '2027-01'), 0); assert.strictEqual(salAt(u, '2027-02'), 80000);
salHistSet_(u, '2026-12', 50000);   // visszaállítás decembertől: a későbbi bejegyzések helyére lép, az ismétlődés összevonódik
assert.deepStrictEqual(u.salHist, [{ from: '', salary: 50000 }]); assert.strictEqual(salAt(u, '2027-05'), 50000);
assert.strictEqual(salAt({ salary: 30000 }, '2026-11'), 30000);   // régi rekord, előzmény nélkül
console.log('Fix fizetés hónaptól: rendben');
