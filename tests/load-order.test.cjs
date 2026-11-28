// A views-*.js és a core.js az actions-*.js előtt töltődik be – betöltéskor futó ACT[...] = ... ott hibát dob („ACT is not defined”), és a fájl további része sem fut le.
const fs = require('node:fs'), path = require('node:path');
const dir = path.join(__dirname, '..'), bad = [];
fs.readdirSync(dir).filter(f => /^(views-.*|core)\.js$/.test(f)).forEach(f => {
  fs.readFileSync(path.join(dir, f), 'utf8').split('\n').forEach((l, i) => { if (/^\s*(ACT\[|Object\.assign\(ACT)/.test(l)) bad.push(f + ':' + (i + 1)); });
});
if (bad.length) { console.error('ACT használata betöltéskor a views/core fájlokban (az actions-*.js-be való):\n' + bad.join('\n')); process.exitCode = 1; }
else console.log('PASS: nincs betöltéskori ACT a views/core fájlokban');
