/* A felület szkriptjei egy közös globális térben futnak: ha két fájl ugyanazt a nevet deklarálja const/let/class-szal,
   a második fájl betöltése teljesen elhasal (pl. 2026-11-30: kétszeres pctFmt → „viewProject is not defined”). */
const fs=require('fs'),path=require('path'),assert=require('assert');
const root=path.join(__dirname,'..'),html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const files=[...html.matchAll(/<script[^>]+src="([^"?#]+)/g)].map(m=>m[1]).filter(f=>!/^https?:|vendor\//.test(f)&&fs.existsSync(path.join(root,f)));
const seen=new Map(),dups=[];
for(const f of files){const src=fs.readFileSync(path.join(root,f),'utf8');
  if(/^\s*[(!]\s*(?:function|\(\)\s*=>)/.test(src.replace(/\/\*[\s\S]*?\*\//g,'').replace(/^\s*\/\/.*$/gm,'')))continue;   // egész fájl saját függvényben (IIFE): nincs globális neve
  for(const m of src.matchAll(/^(?:const|let|class)\s+([A-Za-z_$][\w$]*)/gm)){const n=m[1];
    if(seen.has(n)&&seen.get(n)!==f)dups.push(`${n}: ${seen.get(n)} és ${f}`);else seen.set(n,f);}
  const local=new Set();for(const m of src.matchAll(/^(?:const|let|class)\s+([A-Za-z_$][\w$]*)/gm)){if(local.has(m[1]))dups.push(`${m[1]}: kétszer ${f}-ben`);local.add(m[1]);}}
assert.deepStrictEqual(dups,[],'Kétszer deklarált globális név: '+dups.join('; '));
console.log('PASS nincs kétszer deklarált globális név ('+files.length+' fájl)');
