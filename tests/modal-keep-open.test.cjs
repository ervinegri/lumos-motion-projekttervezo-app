/* Mentés után nyitva marad az ablak – az egész appban (Ervin, 2026-12-07).
   A „Mentés” gombos ablakban a kezelő closeModal() hívását mentés közben csak megjegyezzük, és a sikeres mentés után
   az ablakot friss adatokkal újrarajzoljuk (mdKeep). A felhasználói bezárás (×, Mégse/Vissza, Esc) mindig tényleg bezár. */
'use strict';
const fs = require('fs'), path = require('path'), assert = require('assert');
const rd = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const ab = rd('actions-ablakok.js'), dc = rd('actions-dijcsokkentes.js'), ev = rd('actions-esemenyek.js'), bt = rd('boot.js');
assert.ok(/function closeModal\(force\)\{if\(!force&&MD_SAVE&&MD_SAVE\.form&&MD_SAVE\.form===\$\('mform'\)\)\{MD_SAVE\.close=true;return;\}/.test(ab), 'FAIL: closeModal mentés közben bezár');
assert.ok(/function mdKeep\(form,ks\)/.test(ab) && /mdKeepFlush\(\);/.test(ab), 'FAIL: hiányzik az újrarajzolás (mdKeep / mdKeepFlush)');
assert.ok(/MD_SAVE=ks;/.test(dc) && /setTimeout\(\(\)=>mdKeep\(form,ks\),120\)/.test(dc), 'FAIL: a mentés-kezelő nem tartja nyitva az ablakot');
assert.ok(/'modal-close':\(\)=>\{window\._mdUserClose=1;closeModal\(true\);\}/.test(ev) && /mdClear\(k\);window\._mdUserClose=1;closeModal\(true\);\}/.test(ev), 'FAIL: a × / Mégse nem zár be mentés közben');
assert.ok(/classList\.contains\('md-bg'\)\)return;const cf=[^]*?closeModal\(true\);\}\);/.test(dc), 'FAIL: az Esc nem zár be');
assert.ok(/MD_BLD=\{name:n,args:a,t:Date\.now\(\)\}/.test(bt), 'FAIL: a …Modal függvények nincsenek megjegyezve');
console.log('modal-keep-open: rendben');
