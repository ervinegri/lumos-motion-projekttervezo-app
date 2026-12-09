'use strict';
/* Ütközéskori soronkénti egyesítés (00_alap.gs rowMerge3_, 2026-12-09): ha közben más egy MÁSIK sort (pl. másik projektet) mentett
   ugyanabba a lapba, mindkét módosítás megmarad, és nincs „CONFLICT_DB” hiba; csak ugyanannak a sornak eltérő módosítása valódi ütközés. */
const fs = require('fs'), path = require('path'), assert = require('assert'), vm = require('vm');
const src = fs.readFileSync(path.join(__dirname, '..', 'apps-script', 'src', '00_alap.gs'), 'utf8');
const m = /function rowMerge3_[\s\S]*?\n}\n/.exec(src); assert.ok(m, 'rowMerge3_ megvan');
const ctx = {}; vm.createContext(ctx); vm.runInContext(m[0], ctx);
const M = (b, a, t, set) => { const x = ctx.rowMerge3_(b, a, t, !!set); return x == null ? x : JSON.parse(JSON.stringify(x)); };
const H = ['id', 'név', 'állapot'];
const base = [H, ['p1', 'A', 'x'], ['p2', 'B', 'x'], ['p3', 'C', 'x']];
// más-más sor: mindkettő megmarad
let r = M(base, [H, ['p1', 'A', 'MINE'], ['p2', 'B', 'x'], ['p3', 'C', 'x']], [H, ['p1', 'A', 'x'], ['p2', 'B', 'THEIRS'], ['p3', 'C', 'x']]);
assert.deepStrictEqual(r, [H, ['p1', 'A', 'MINE'], ['p2', 'B', 'THEIRS'], ['p3', 'C', 'x']]);
// új sor nálunk, közben ők töröltek egy másikat
r = M(base, base.concat([['p4', 'D', 'új']]), [H, ['p1', 'A', 'x'], ['p3', 'C', 'x']]);
assert.deepStrictEqual(r, [H, ['p1', 'A', 'x'], ['p3', 'C', 'x'], ['p4', 'D', 'új']]);
// mi töröltünk, ők másikat módosítottak
r = M(base, [H, ['p1', 'A', 'x'], ['p3', 'C', 'x']], [H, ['p1', 'A', 'T'], ['p2', 'B', 'x'], ['p3', 'C', 'x']]);
assert.deepStrictEqual(r, [H, ['p1', 'A', 'T'], ['p3', 'C', 'x']]);
// ugyanaz a sor, ugyanarra: egyesíthető
r = M(base, [H, ['p1', 'A', 'y'], ['p2', 'B', 'x'], ['p3', 'C', 'x']], [H, ['p1', 'A', 'y'], ['p2', 'B', 'x'], ['p3', 'C', 'x']]);
assert.deepStrictEqual(r[1], ['p1', 'A', 'y']);
// ugyanaz a sor, eltérően: valódi ütközés
assert.strictEqual(M(base, [H, ['p1', 'A', 'MINE'], ['p2', 'B', 'x'], ['p3', 'C', 'x']], [H, ['p1', 'A', 'THEIRS'], ['p2', 'B', 'x'], ['p3', 'C', 'x']]), null);
// mi módosítottuk, ők törölték: ütközés
assert.strictEqual(M(base, [H, ['p1', 'A', 'MINE'], ['p2', 'B', 'x'], ['p3', 'C', 'x']], [H, ['p2', 'B', 'x'], ['p3', 'C', 'x']]), null);
// eltérő fejléc (új oszlop közben): nem egyesítünk
assert.strictEqual(M(base, base, [H.concat(['új']), ['p1', 'A', 'x']]), null);
// ismétlődő kulcs: nem egyesítünk
assert.strictEqual(M(base, base.concat([['p1', 'Z', 'z']]), base), null);
// üres sorvégi cellák nem számítanak eltérésnek
r = M(base, [H, ['p1', 'A', 'x', ''], ['p2', 'B', 'M'], ['p3', 'C', 'x']], [H, ['p1', 'A', 'x'], ['p2', 'B', 'x'], ['p3', 'C', 'T']]);
assert.deepStrictEqual(r.map(x => x[2]), ['állapot', 'x', 'M', 'T']);
// beosztás-lap (halmaz): mi hozzáadunk, ők mást törölnek
const AH = ['projectId', 'crewId', 'role'], ab = [AH, ['p1', 'c1', 'Vágó'], ['p1', 'c2', 'Operatőr']];
r = M(ab, ab.concat([['p2', 'c1', 'Vágó']]), [AH, ['p1', 'c1', 'Vágó']], true);
assert.deepStrictEqual(r, [AH, ['p1', 'c1', 'Vágó'], ['p2', 'c1', 'Vágó']]);
// a zárolt mentés az utolsó próbánál egyesít, a hibaüzenet nem kér oldalfrissítést
assert.ok(/DB_\.mergeOk = att >= 2/.test(src));
assert.ok(!/frissítsd az oldalt, és próbáld újra/.test(src));
console.log('ok  soronkénti egyesítés ütközéskor');
