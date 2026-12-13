'use strict';
/* Az ügyfél jóváhagyó oldalon feltöltött fájljai (upPend) a videóadatok tisztításán (parseVideos_) is megmaradnak – különben nem kerülnek a döntése mellé (2026-12-13, Anna 3 fájlja) */
const vm = require('vm'), fs = require('fs'), path = require('path'), assert = require('assert');
const SRC = path.join(__dirname, '..', 'apps-script', 'src');
const ctx = { console: { log() {}, warn() {}, error() {} }, Intl, Date, JSON, Math }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, 'gas', 'mock.js'), 'utf8'), ctx);
vm.runInContext(fs.readdirSync(SRC).filter(f => f.endsWith('.gs')).sort().map(f => fs.readFileSync(path.join(SRC, f), 'utf8')).join('\n') + '\nthis.__p=parseVideos_;', ctx);
const v = ctx.__p(JSON.stringify([{ id: 'v1', name: 'Ének videó', st: 'leadva', upPend: [{ fid: 'abc123', name: 'a.mp3', size: '3,1 MB', url: 'https://drive.google.com/file/d/abc123/view', at: '2026-12-12T18:25:42Z', by: 'Anna' }] }]))[0];
assert.equal((v.upPend || []).length, 1, 'a várakozó feltöltés megmarad');
assert.equal(v.upPend[0].fid, 'abc123');
const v2 = ctx.__p(JSON.stringify(ctx.__p(JSON.stringify([v]))))[0];
assert.equal((v2.upPend || []).length, 1, 'többszöri mentés után is megmarad');
const w = ctx.__p(JSON.stringify([{ id: 'v2', name: 'x' }]))[0];
assert.ok(!('upPend' in w), 'üres listát nem ír a videóhoz');
console.log('cup-pend: rendben');
