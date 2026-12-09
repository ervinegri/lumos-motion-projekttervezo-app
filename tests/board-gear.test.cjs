/* Videótábla-ablak (2026-12-09): a fejléc frissítésekor (bdRefresh) nem lehet két fogaskerék – a cím utáni (.bl-gear) cserélődik. */
'use strict';
const fs = require('fs'), path = require('path'), assert = require('assert');
const src = fs.readFileSync(path.join(__dirname, '..', 'actions-vagas-jovahagyas.js'), 'utf8');
const m = src.match(/function bdRefresh\(\)\{[^\n]*/);
assert.ok(m, 'bdRefresh megvan');
assert.ok(/h3>\.bl-gear/.test(m[0]) && /replaceWith\(ng\)/.test(m[0]) && /og\.remove\(\)/.test(m[0]), 'bdRefresh a régi fogaskereket lecseréli / eltávolítja');
console.log('board-gear: rendben');
