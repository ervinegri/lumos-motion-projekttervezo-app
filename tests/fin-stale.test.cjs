'use strict';
/* „Kikattintottam a szerződést, visszaugrik, majd megint kikattan” (Ervin, 2026-12-08).
   1) Háttér: az Apps Script adatcsomag-gyorsítótárának kulcsa Neon-módban az adatbázis változatát is tartalmazza
      (a gyors úton mentett módosítás után ne a régi pénzügyi adat jöjjön vissza).
   2) Felület: a pénzügyi betöltés nem léptet vissza egy már elmentett, újabb számlázási sort, és nem dobja el az épp létrejöttet. */
const vm = require('vm'), fs = require('fs'), path = require('path'), assert = require('assert');
const root = path.join(__dirname, '..');
/* 1) dataVer_ */
{
  const src = fs.readFileSync(path.join(root, 'apps-script/src/10_adatok_ertekesites.gs'), 'utf8');
  const pick = n => { const i = src.indexOf('function ' + n + '('); assert(i >= 0, n); let d = 0, j = src.indexOf('{', i); for (; j < src.length; j++) { if (src[j] === '{') d++; else if (src[j] === '}' && --d === 0) break; } return src.slice(i, j + 1); };
  let neonVer = 5, queries = 0; const cache = { pm_data_ver: 'A' };
  const ctx = { CacheService: { getScriptCache: () => ({ get: k => cache[k] || null, put: (k, v) => { cache[k] = v; } }) }, dbOn_: () => true,
    neonSql_: () => { queries++; return [{ rows: [[String(neonVer), 'dv' + neonVer]] }]; } };
  vm.createContext(ctx);
  vm.runInContext('let DATA_VER_DB_ = null;\n' + pick('dataVerDb_') + '\n' + pick('dataVer_') + '\n' + pick('dataBump_'), ctx);
  const k1 = vm.runInContext('dataVer_()', ctx), k1b = vm.runInContext('dataVer_()', ctx);
  assert.strictEqual(k1, k1b); assert.strictEqual(queries, 1, 'egy kérésen belül egyszer kérdez');
  neonVer = 6; vm.runInContext('DATA_VER_DB_ = null', ctx);   // új kérés, közben a gyors út írt (a CacheService nem változott)
  const k2 = vm.runInContext('dataVer_()', ctx);
  assert.notStrictEqual(k1, k2, 'a gyors úti írás után új gyorsítótár-kulcs kell');
  ctx.dbOn_ = () => false; vm.runInContext('DATA_VER_DB_ = null', ctx);
  assert.strictEqual(vm.runInContext('dataVer_()', ctx), 'A', 'táblázat-módban a régi kulcs');
}
/* 2) finKeepNewer */
{
  const src = fs.readFileSync(path.join(root, 'finance.js'), 'utf8');
  const i = src.indexOf('function finKeepNewer('), j = src.indexOf('\nconst FIN_KEYS=', i); assert(i > 0 && j > i);
  const ctx = { console: { warn() {} }, S: { projects: [{ id: 'p1' }, { id: 'p2' }, { id: 'p3' }] } };
  ctx.projById = id => ctx.S.projects.find(p => p.id === id);
  vm.createContext(ctx); vm.runInContext(src.slice(i, j), ctx);
  ctx.S.fin = { billing: [{ projectId: 'p1', contractStatus: 'nemkell', updatedAt: '2026-12-08 19:00:05' }, { projectId: 'p2', contractStatus: '', updatedAt: '2026-12-08 10:00:00' }, { projectId: 'p3', contractStatus: 'nemkell', updatedAt: '2026-12-08 19:00:09' }] };
  const d = { billing: [{ projectId: 'p1', contractStatus: '', updatedAt: '2026-12-01 09:00:00' }, { projectId: 'p2', contractStatus: 'alairva', updatedAt: '2026-12-08 18:00:00' }] };
  ctx.finKeepNewer(d);
  const by = id => d.billing.find(b => b.projectId === id);
  assert.strictEqual(by('p1').contractStatus, 'nemkell', 'régi sor nem írja felül az újabbat');
  assert.strictEqual(by('p2').contractStatus, 'alairva', 'az újabb szerveradat érvényesül');
  assert.strictEqual(by('p3') && by('p3').contractStatus, 'nemkell', 'az épp létrejött sor megmarad');
}
console.log('fin-stale: rendben');
