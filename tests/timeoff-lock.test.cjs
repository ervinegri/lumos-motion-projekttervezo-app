'use strict';
/* Foglalt napok „lakat” – a böngésző oldala (Ervin, 2026-12-01: „kijelölöm a szabadnapokat, lezárom a lakatot, de egyes napok eltűnnek”).
   A felület valódi kódját (core.js … actions-egyeb.js) futtatja egy lassú, kézzel léptetett „szerverrel”:
   – a futó mentés közben koppintott napok nem tűnnek el a válasz / háttérfrissítés után, és egy hívásban mennek el;
   – a sorban álló mentések nem öregszenek el (régen külön hívások álltak sorba, és a 2 perces korlát miatt elvesztek);
   – oda-vissza koppintás (foglalt → szabad → foglalt) után a válasz nem írja vissza a régi állapotot;
   – a még el nem küldött napok a függő listában vannak (oldalfrissítés után is elmennek). */
const vm = require('vm'), fs = require('fs'), path = require('path'), assert = require('assert');
const root = path.join(__dirname, '..');
const any = () => { const f = function () {}; return new Proxy(f, { get: (t, k) => k === Symbol.toPrimitive ? () => '' : k === 'then' ? undefined : any(), apply: () => any(), construct: () => any(), set: () => true }); };
const store = {}, toasts = [];
const ctx = { console: { log() {}, warn() {}, error() {} }, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {}, Intl, Date, JSON, Math, Promise, URL,
  localStorage: { getItem: k => k in store ? store[k] : null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } },
  document: any(), navigator: any(), location: { protocol: 'https:', search: '', hash: '', href: '' }, performance: { now: () => Date.now() }, fetch: () => new Promise(() => {}) };
ctx.window = ctx; ctx.self = ctx; ctx.addEventListener = () => {};
vm.createContext(ctx);
for (const f of ['config.js', 'core.js', 'views-alap.js', 'views-penzugy-vagas.js', 'views-stab-naptar-beallitasok.js', 'actions-ablakok.js', 'actions-dijcsokkentes.js', 'actions-projekt.js', 'actions-esemenyek.js', 'actions-egyeb.js'])
  vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx, { filename: f });
const run = s => vm.runInContext(s, ctx);
/* „szerver”: a napok halmaza; minden hívás kézzel engedhető el */
const SRV = new Set(), calls = [];
ctx.__srv = (name, a) => new Promise((res, rej) => calls.push({ name, a, go() {
  if (a.age > 15 * 60e3) return res({ timeoff: srvList(), stale: true });
  (a.del || []).forEach(d => SRV.delete(d)); (a.add || []).forEach(d => SRV.add(d)); res({ timeoff: srvList(), blocked: [], blockedDays: [] }); } }));
let nid = 0;
const srvList = () => { const L = [...SRV].sort(), R = []; L.forEach(d => { const r = R[R.length - 1]; if (r && ctx.addDays(r.to, 1) === d) r.to = d; else R.push({ id: 'srv' + (++nid), crewId: 'c1', crewName: 'K', from: d, to: d, half: '', kind: 'egyeb', note: '' }); }); return R; };
ctx.__toast = (m, e) => toasts.push(m);
run(`TOKEN='tok123';S.me={role:'crew',crewId:'c1',name:'K'};S.cal={busyOn:true,mode:'ido'};S.timeoff=[];S.tab='naptar';
  render=()=>{};load=()=>{};toast=(m,e)=>__toast(m,e);handleErr=()=>{};todayISO=()=>'2026-12-01';
  gs=(fn,tok,name,a)=>__srv(name,JSON.parse(JSON.stringify(a)));`);
const tick = async () => { for (let i = 0; i < 20; i++) await new Promise(r => setImmediate(r)); };
const shown = () => { const L = new Set(); run('timeoffMine()').forEach(o => run('toDaysOf')(o).forEach(d => L.add(d))); return [...L].sort(); };
const tap = d => run(`(d=>{if(busyOwnOn(d).length)busySet(d,false);else busySet(d,true);busyAfterTap();})('${d}')`);
const flush = () => run('busyFlush()');
const D = n => '2026-12-' + String(n).padStart(2, '0');

(async () => {
  /* 1) futó mentés közben koppintott napok */
  tap(D(7)); flush();
  assert.strictEqual(calls.length, 1);
  tap(D(8)); flush(); tap(D(9)); flush();
  assert.strictEqual(calls.length, 1, 'amíg az első mentés fut, nem indul újabb hívás');
  assert.deepStrictEqual(shown(), [D(7), D(8), D(9)]);
  calls[0].go(); await tick();
  assert.deepStrictEqual(shown(), [D(7), D(8), D(9)], 'az első válasz után a közben koppintott napok nem tűnnek el');
  assert.strictEqual(calls.length, 2, 'a közben koppintott napok egy hívásban mennek');
  assert.deepStrictEqual(calls[1].a.add.slice().sort(), [D(8), D(9)]);
  assert.ok(calls[1].a.age < 60e3, 'a sorban álló mentés kora a koppintástól számít, nem öregszik el');
  /* háttérfrissítés (régi adattal) a 2. mentés közben, egy még el nem küldött koppintással */
  tap(D(10));
  run(`S.timeoff=pendPatch({timeoff:${JSON.stringify(srvList())}}).timeoff`);
  assert.deepStrictEqual(shown(), [D(7), D(8), D(9), D(10)], 'háttérfrissítés után is látszik minden kijelölt nap');
  assert.ok(JSON.parse(store.lpm_pend_v1 || '[]').some(x => x.id === 'busyq' && x.a.add.includes(D(10))), 'a még el nem küldött nap a függő listában (oldalfrissítést is túlél)');
  /* lakat lezárása */
  run(`ACT['cal-busy-mode']()`);
  calls[1].go(); await tick();
  assert.strictEqual(calls.length, 3); assert.deepStrictEqual(calls[2].a.add, [D(10)]);
  calls[2].go(); await tick();
  assert.deepStrictEqual([...SRV].sort(), [D(7), D(8), D(9), D(10)], 'minden nap elmentve');
  assert.deepStrictEqual(shown(), [D(7), D(8), D(9), D(10)]);
  assert.ok(toasts.includes('✓ Foglalt napok mentve'));
  assert.ok(!toasts.some(t => /Nem minden nap|nem mentettem/.test(t)), 'nincs hibaüzenet');
  /* 2) oda-vissza: foglalt → szabad → foglalt (a régebbi, megerősített módosítás nem írja vissza a régit) */
  run('S.cal.busyOn=true');
  tap(D(8)); flush(); calls[3].go(); await tick();
  assert.ok(!shown().includes(D(8)));
  tap(D(8)); flush(); calls[4].go(); await tick();
  assert.ok(shown().includes(D(8)), 'újra foglalt nap nem tűnik el a válasz után');
  assert.ok(SRV.has(D(8)));
  tap(D(8)); flush(); calls[5].go(); await tick();
  assert.ok(!shown().includes(D(8)) && !SRV.has(D(8)), 'újra szabad nap nem jön vissza');
  /* 3) oda-vissza koppintás küldés előtt: nincs teendő */
  tap(D(20)); tap(D(20)); flush();
  assert.strictEqual(calls.length, 6, 'oda-vissza koppintás nem küld semmit');
  /* 4) önjavítás: ha a szerver nem tárolta a napot, egyszer magától újraküldi */
  tap(D(22)); flush(); const c = calls[6]; c.a.add = []; SRV.delete(D(22)); c.go(); await tick();
  assert.strictEqual(calls.length, 8, 'hiányzó nap: automatikus újraküldés');
  assert.deepStrictEqual(calls[7].a.add, [D(22)]); calls[7].go(); await tick();
  assert.ok(SRV.has(D(22)) && shown().includes(D(22)));
  /* 5) a vezető (ügyvezető) is a saját napjait jelöli – a „Ki mikor foglalt” lista helyett (Ervin, 2026-12-01) */
  run(`S.cal.busyOn=false;S.me={role:'admin',crewId:'',email:'Ervin@X.hu',name:'Egri Ervin'};S.crew=[{id:'c2',name:'Más Valaki',email:'m@x.hu'},{id:'c9',name:'Egri Ervin',email:'ervin@x.hu'}];
    S.timeoff=[{id:'o1',crewId:'c2',crewName:'Más Valaki',from:'${D(15)}',to:'${D(16)}',half:'',kind:'egyeb',note:''}];timeoffListModal=()=>{throw new Error('lista nem nyílhat');};`);
  assert.strictEqual(run('busyMe()'), 'c9', 'a vezető saját munkatárs-azonosítója az e-mail alapján');
  run(`ACT['cal-busy-mode']()`); assert.strictEqual(run('S.cal.busyOn'), true, 'a vezetőnél is a lakat nyílik');
  assert.strictEqual(run(`busyOwnOn('${D(15)}').length`), 0, 'más foglalt napja nem számít a vezető sajátjának');
  const n0 = calls.length; tap(D(15)); flush();
  assert.strictEqual(calls.length, n0 + 1); assert.strictEqual(calls[n0].a.crewId, 'c9'); assert.deepStrictEqual(calls[n0].a.add, [D(15)]);
  console.log('✓ timeoff-lock: futó mentés közbeni koppintás, háttérfrissítés, oda-vissza, önjavítás, vezető saját napjai rendben');
})().catch(e => { console.error(e); process.exit(1); });
