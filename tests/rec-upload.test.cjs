/* Beszélgetés-felvétel feltöltése (2026-12-08, iPad: „Feltöltés… 0%” végig): valós százalék kell, és a hangszintmérő iPaden is működjön. */
const fs=require('fs'),path=require('path'),assert=require('assert'),vm=require('vm');
const R=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const src=R('sales.js');
const x=/function recXhr\([\s\S]*?\n  x\.send\(body\);\}\);\}/.exec(src);assert(x,'recXhr hiányzik');
assert(!/upload\.onprogress|upload\.addEventListener/.test(x[0]),'az Apps Script felé menő XHR-en nem lehet feltöltés-figyelő (CORS-előkérést kényszerít, a kérés elbukik)');
assert((src.match(/call\('recUpStart',\{[^}]*origin:location\.origin/g)||[]).length===3,'minden feltöltés (felvétel, fájl, tömörített másolat) kérje a közvetlen Drive-munkamenetet');
const a=src.indexOf('const recMB='),b=src.indexOf('async function recUpload');assert(a>0&&b>a);
const calls=[];const ctx={console:{warn(){}},Math,window:{},FileReader:class{readAsDataURL(){setTimeout(()=>{this.result='data:x;base64,QUJD';this.onload();},0);}},
  call:async n=>{calls.push(n);return {done:true}},recXhr:async(n,a,f)=>{f&&f(0.5);calls.push(n+'@'+a.offset);return a.offset+3>=10?{done:true}:{next:a.offset+3};}};
vm.createContext(ctx);vm.runInContext(src.slice(a,b)+';this.recSend=recSend;',ctx);
const blob={size:10,slice:(s,e)=>({size:Math.min(e,10)-s})};
(async()=>{
  let P=[];ctx.window.driveDirectPut=async(l,bl,p)=>{p(0.4);return {id:'F'};};
  await ctx.recSend({direct:'u',upId:'U',chunk:3},blob,pc=>P.push(pc));
  assert.deepStrictEqual(calls,['recUpDone']);assert(P.includes(40)&&P[P.length-1]===100,'közvetlen út: valós százalék '+P);
  calls.length=0;P=[];ctx.window.driveDirectPut=async()=>{throw Object.assign(new Error('cors'),{nd:1});};
  const r=await ctx.recSend({direct:'u',upId:'U',chunk:3},blob,pc=>P.push(pc));
  assert.deepStrictEqual(calls,['recUpChunk@0','recUpChunk@3','recUpChunk@6','recUpChunk@9']);assert(r&&r.done);
  assert(P.some(p=>p>0&&p<100),'tartalék út: köztes százalék is látszik');
  const gs=R('apps-script/src/75_beszelgetes.gs'),api=R('apps-script/src/80_szerzodes_kuldes_api.gs');
  assert(/function recUpDone_\(u, a\)[\s\S]*?upVerify_\(r, a\.fileId\)/.test(gs),'recUpDone_ ellenőrizze a feltöltött fájlt');
  assert(/case 'recUpDone': return recUpDone_\(u, arg\);/.test(api));
  assert(/REC_CHUNK = (\d+) \* 1024 \* 1024/.test(gs)&&Number(RegExp.$1)*4%1===0,'a darab 256 KB többszöröse');
  /* hangszintmérő: a mikrofon után, saját környezetben, néma jelnél újraépül */
  assert(/function recMeter\(/.test(src)&&/recMeter\(REC\.mstream,true\)/.test(src),'a hangszintmérő újraépül, ha néma');
  console.log('rec-upload OK');
})().catch(e=>{console.log('FAIL '+e.message);process.exit(1);});
