/* Értesítésre koppintás: a #p=projekt&v=videó cím a projektre és a videóra vigyen (Ervin, 2026-12-01) */
const fs=require('fs'),path=require('path'),assert=require('assert');
const src=fs.readFileSync(path.join(__dirname,'..','ertesites.js'),'utf8');
const m=/function pushTarget\(url\)\{[\s\S]*?return m\?\{h\}:null;\}catch\(_\)\{return null;\}\}/.exec(src);assert(m,'pushTarget hiányzik');
const location={href:'https://projekttervezo.lumosmotion.hu/',origin:'https://projekttervezo.lumosmotion.hu'};
const pushTarget=new Function('location',m[0]+';return pushTarget;')(location);
const B='https://projekttervezo.lumosmotion.hu/';
assert.deepStrictEqual(pushTarget(B+'#p=d3f68107&v=abc_12'),{h:'#p=d3f68107',pid:'d3f68107',vid:'abc_12'});
assert.deepStrictEqual(pushTarget(B+'#p=d3f68107'),{h:'#p=d3f68107',pid:'d3f68107',vid:''});
assert.deepStrictEqual(pushTarget(B+'#t=ertekesites'),{h:'#t=ertekesites'});
assert.strictEqual(pushTarget(B),null);
assert.strictEqual(pushTarget('https://mas.example.com/#p=d3f68107'),null);
assert(/pushGo\(j\.url\)/.test(src),'a függő (zárt appból indított) értesítés is a pushGo-n menjen');
const core=fs.readFileSync(path.join(__dirname,'..','core.js'),'utf8');
assert(/startMessages\(\)/.test(src),'iOS: a service worker üzenetei azonnal érkezzenek');
assert.strictEqual(pushTarget(B+'#p=d3f68107&v=a%20b').vid,'a b');
const va=fs.readFileSync(path.join(__dirname,'..','views-alap.js'),'utf8');assert(/&v=\(\[\^&#\]\{1,120\}\)\$\/\.exec\(location\.hash\|\|''\);if\(vm&&typeof pushGo/.test(va),'címváltásként érkező videólink (iOS) is a pushGo-n menjen');
assert(/lpm_hash_vid',j\);history\.replaceState\(null,'',location\.pathname\+location\.search\+'#p='\+m\[1\]\)/.test(core),'levél/értesítés videólinkje a projektet is nyissa meg');
console.log('push-open: rendben');
/* a core.js-ben az S „const” – nem window-tulajdonság: a window.S mindig undefined (ezért nem nyílt meg semmi, 2026-12-01) */
for(const f of ['ertesites.js','boot.js'])assert(!/window\.S\b/.test(fs.readFileSync(path.join(__dirname,'..',f),'utf8')),f+': window.S helyett typeof S');
