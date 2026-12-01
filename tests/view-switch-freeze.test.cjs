/* Nézetváltás után beragadt várakozás (2026-12-01): ha a nézetváltás-ígéret (S._viewP) lezárult, de fent maradt
   (pl. hiba a váltás közben), a call() újra és újra rá várt – végtelen mikrofeladat-hurok, a lap lefagyott, semmire sem
   lehetett kattintani. A call() a lezárult ígéretre csak egyszer várhat. */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const root = path.join(__dirname, '..');
const core = fs.readFileSync(path.join(root, 'core.js'), 'utf8');
const a = core.indexOf('const call=(name,arg)=>'), b = core.indexOf('\nconst errRaw=', a);
const line = a >= 0 && b > a ? core.slice(a, b) : '';
assert.ok(line, 'a call() definíciója a core.js-ben');
let reads = 0, vp = Promise.resolve();
const S = {};
Object.defineProperty(S, '_viewP', { get() { if (++reads > 1000) throw new Error('FAIL: végtelen várakozás a nézetváltásra'); return vp; }, set(v) { vp = v; } });
const sent = [];
const ctx = { S, OPT: {}, BG_RE: /^$/, FIN_MUT_RE: /^$/, READ_RE: /^clientDocs$/, TOKEN: 't', Date, setTimeout, pendPatch: r => r, pendDone: () => {}, bootCachePatch: () => {},
  gs: (_m, _t, name) => { sent.push(name); return Promise.resolve({ ok: name }); } };
vm.createContext(ctx);
vm.runInContext(line.replace(/^const call=/, 'var call='), ctx);
(async () => {
  const r = await ctx.call('clientDocs', {});
  assert.deepStrictEqual(r, { ok: 'clientDocs' });
  assert.strictEqual(vp, null, 'a lezárult várakozás törlődik');
  assert.deepStrictEqual(sent, ['clientDocs']);
  /* elutasított nézetváltás után is továbbmegy a kérés */
  vp = Promise.reject(new Error('x')); vp.catch(() => {}); reads = 0;
  await ctx.call('clientDocs', {});
  assert.strictEqual(vp, null);
  /* a nézetváltás hibája esetén a switchView is törli a várakozást */
  const sv = fs.readFileSync(path.join(root, 'actions-dijcsokkentes.js'), 'utf8');
  assert.ok(/\}catch\(e\)\{S\._viewP=null;document\.body\.classList\.remove\('switching'\)/.test(sv), 'switchView hibaága törli S._viewP-t');
  console.log('view-switch-freeze: rendben');
})().catch(e => { console.error(e); process.exit(1); });
