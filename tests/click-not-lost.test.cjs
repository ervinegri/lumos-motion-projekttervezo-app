/* Menüpont kattintása nem veszhet el (2026-12-01): ha a háttérből érkező újrarajzolás a lenyomás és a felengedés között
   kicseréli a menüpontot, a böngésző nem küld kattintást. Ezért (1) a felső menü csak változáskor rajzolódik újra,
   (2) lenyomott egérgomb / ujj mellett a render() vár a felengedésig (legfeljebb 600 ms). */
'use strict';
const fs = require('fs'), path = require('path'), assert = require('assert');
const src = fs.readFileSync(path.join(__dirname, '..', 'views-alap.js'), 'utf8');
assert.ok(/function render\(force\)\{if\(PTR\.down&&Date\.now\(\)-PTR\.down<600\)\{PTR\.pend=1;return;\}/.test(src), 'FAIL: render() nem vár a kattintás végéig');
assert.ok(/'pointerup','pointercancel','dragstart'/.test(src) && /function ptrFlush\(\)\{PTR\.down=0;if\(PTR\.pend\)/.test(src), 'FAIL: a felengedés után nem rajzol újra');
assert.ok(/if\(tabsEl\._h!==h\|\|tabsEl\.innerHTML===''\)\{tabsEl\.innerHTML=h;tabsEl\._h=h;\}/.test(src), 'FAIL: a felső menü minden rajzoláskor kicserélődik');
assert.ok(!/\$\('tabs'\)\.innerHTML=NAV_TABS\(\)/.test(src), 'FAIL: feltétel nélküli menücsere');
console.log('click-not-lost: rendben');
