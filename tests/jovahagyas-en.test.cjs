/* Angol jóváhagyó oldal (2026-12-09): a jovahagyas.html minden látható magyar szövegének legyen angol párja a jovahagyas-en.js-ben,
   és a számos mondatok minta szerint forduljanak. Ha új szöveg kerül az oldalra, ez a teszt szól, hogy az angolt is vedd fel. */
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const root = path.join(__dirname, '..');
const win = {}; vm.runInNewContext(fs.readFileSync(path.join(root, 'jovahagyas-en.js'), 'utf8'), { window: win });
const tr = win.LM_EN.tr;
const html = fs.readFileSync(path.join(root, 'jovahagyas.html'), 'utf8').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<script[\s\S]*?<\/script>/g, '');
const body = html.slice(html.indexOf('<body'));
const miss = [];
body.replace(/>([^<>]+)</g, (m, x) => { x = x.replace(/\s+/g, ' ').trim(); if (/[áéíóöőúüű]/i.test(x) && tr(x) == null) miss.push(x); });
body.replace(/(?:title|aria-label|alt)="([^"]+)"/g, (m, x) => { if (/[áéíóöőúüű]/i.test(x) && tr(x) == null) miss.push(x); });
assert.deepStrictEqual(miss, [], 'FAIL: angol fordítás hiányzik: ' + miss.join(' | '));
assert.strictEqual(tr('2. videó a 5-ből'), 'Video 2 of 5');
assert.strictEqual(tr('✓ 3 jóváhagyva'), '✓ 3 approved');
assert.strictEqual(tr('A többi videóra (2 db) is várjuk a visszajelzésedet – ha mindet jóváhagytad, a projektet lezárjuk.').startsWith('We are also waiting'), true);
assert.strictEqual(tr('A pCloud-megosztást a tulajdonosa törölte, ezért a fotók ezen a linken már nem érhetők el.').startsWith('This photo share'), true);
assert.strictEqual(tr('JÓVÁHAGYÁSRA – NEM VÉGLEGES'), 'FOR APPROVAL – NOT FINAL');
console.log('jovahagyas-en ok');
