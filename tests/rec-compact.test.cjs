/* Nagy hangfelvétel átirata (2026-12-15, Ervin: 50 MB feletti .m4a → „meghaladja a maximális fájlméretet”).
   A böngésző tömöríti (16 kHz mono MP3), a háttér az MP3-at ~10 perces bájttartományokban írja át, a túl nagy nem-MP3 fájlnál tömörítést kér. */
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert/strict'),crypto=require('crypto');
const root=path.resolve(__dirname,'..');
/* valódi lamejs-kimenet: 25 perc csend-közeli hang, 32 kbit/s, 16 kHz → keretméret 144 bájt */
const lc={};vm.createContext(lc);vm.runInContext(fs.readFileSync(path.join(root,'vendor/lamejs/lame.min.js'),'utf8')+';this.L=lamejs;',lc);
const enc=new lc.L.Mp3Encoder(1,16000,32),pcm=new Int16Array(16000*60);for(let i=0;i<pcm.length;i++)pcm[i]=Math.sin(i/9)*3000;
let one=[];for(let i=0;i<pcm.length;i+=11520){const b=enc.encodeBuffer(pcm.subarray(i,i+11520));if(b.length)one.push(Buffer.from(b));}one.push(Buffer.from(enc.flush()));one=Buffer.concat(one);
const MP3=Buffer.concat(Array(25).fill(one));
const FILES={},TR={};let fid=0,oaiCalls=[];
const mkFile=(id)=>({getSize:()=>FILES[id].bytes.length,getMimeType:()=>FILES[id].mime,getName:()=>FILES[id].name,getId:()=>id,setTrashed(){FILES[id].trashed=1;},
  getBlob:()=>{if(FILES[id].bytes.length>50*1024*1024)throw new Error('A fájl mérete meghaladja a maximális fájlméretet.');return {getDataAsString:()=>String(TR[id]||''),getBytes:()=>FILES[id].bytes,getContentType:()=>FILES[id].mime,copyBlob(){return this;}};},
  setContent(t){TR[id]=t;}});
const ctx=vm.createContext({console,Buffer,Logger:{log(){}},
  Utilities:{getUuid:()=>crypto.randomUUID(),formatDate:()=> '2026-12-15 18.47',newBlob:(b,m,n)=>({bytes:b,mime:m,name:n,getBytes:()=>b}),sleep(){}},
  CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){},removeAll(){}})},
  ScriptApp:{getOAuthToken:()=>'t'},
  PropertiesService:{getScriptProperties:()=>({getProperty:k=>k==='OPENAI_API_KEY'?'sk-test':'',setProperty(){},deleteProperty(){}})},
  DriveApp:{getFileById:id=>{if(!FILES[id])throw new Error('nincs '+id);return mkFile(id);}},
  UrlFetchApp:{fetch:(url,o)=>{const m=/files\/([^?]+)\?alt=media/.exec(url),r=/bytes=(\d+)-(\d+)/.exec(o.headers.Range);const f=FILES[decodeURIComponent(m[1])];
    return {getResponseCode:()=>206,getContent:()=>f.bytes.subarray(Number(r[1]),Number(r[2])+1)};}}});
vm.runInContext(fs.readdirSync(path.join(root,'apps-script/src')).filter(f=>f.endsWith('.gs')).sort().map(f=>fs.readFileSync(path.join(root,'apps-script/src',f),'utf8')).join('\n'),ctx);
ctx.FILES=FILES;ctx.oaiCalls=oaiCalls;ctx.TR=TR;
vm.runInContext(`
  var KV={}; qGet_=k=>KV[k]?JSON.parse(KV[k]):null; qPut_=(k,v)=>{KV[k]=JSON.stringify(v);}; withLock_=fn=>fn(); now_=()=> '2026-12-15 18:47'; today_=()=> '2026-12-15';
  readAll_=k=>k==='deals'?[{id:'D1',title:'Sunfleet media',client:'Sunfleet'}]:[]; dealCan_=()=>{}; logEvent_=()=>{}; dealsFor_=()=>[]; recNote_=()=>{};
  recFolder_=()=>({getId:()=> 'FOLDER',createFile:b=>{const id='TR'+Object.keys(TR).length;TR[id]=b.getDataAsString?b.getDataAsString():String(b.bytes);FILES[id]={bytes:Buffer.from(''),mime:'text/plain',name:b.name};return {getId:()=>id};}});
  oaiTranscribe_=(blob,mime,name,c,off)=>{oaiCalls.push({len:blob.bytes.length,off,c,first:blob.bytes[0]&255});return '['+off+'] szöveg '+oaiCalls.length;};
  oaiJson_=()=>({summary:'• összefoglaló',needs:'',next:'',nextDate:''});
`,ctx);
const U={id:'u1',name:'Ervin',role:'admin'};
FILES.BIG={bytes:Buffer.alloc(60*1024*1024,1),mime:'audio/mp4',name:'2026-12-15 18.47 – Sunfleet media – Feltöltött felvétel.m4a'};
ctx.qPut_('REC_D1',{list:[{id:'R1',uid:'u1',kind:'file',dur:1500,size:60*1024*1024,mime:'audio/mp4',fileId:'BIG',st:'felvéve'}]});
/* 1) túl nagy m4a: nem a nyers Apps Script-hiba, hanem tömörítési kérés */
let r=ctx.recProcess_(U,{dealId:'D1',id:'R1'});
assert.equal(r.compact,true,'60 MB-os m4a: a kliens tömörítsen');assert.equal(r.more,false);assert(/tömörít/.test(r.rec.err),r.rec.err);
/* 2) a tömörített MP3 ugyanahhoz a bejegyzéshez kerül, az eredeti megmarad (origId) */
FILES.MP3={bytes:MP3,mime:'audio/mpeg',name:'x (tömörített).mp3'};
const out=ctx.recUpFinish_(U,{did:'D1',rep:'R1',mime:'audio/mpeg',size:MP3.length,dur:1500,name:'x.mp3'},'MP3','UP1');
assert.equal(out.rec.st,'felvéve');let rec=ctx.qGet_('REC_D1').list[0];assert.equal(rec.origId,'BIG');assert.equal(rec.fileId,'MP3');assert.equal(ctx.qGet_('REC_D1').list.length,1,'nem lesz új bejegyzés');
/* 3) szakaszos átirat: 25 perc → 3 szakasz, keret-határon, helyes időeltolással, majd összefoglaló */
let n=0;do{r=ctx.recProcess_(U,{dealId:'D1',id:'R1'});n++;}while(r.more&&n<20);
assert.equal(r.rec.st,'kész');assert.equal(oaiCalls.length,3,'3 szakasz');
assert.deepEqual(oaiCalls.map(c=>c.off),[0,600,1200]);assert(oaiCalls.every(c=>c.first===0xff),'minden szakasz MP3-keret elején kezdődik');
assert.equal(oaiCalls[0].len%144,0);assert.equal(oaiCalls.reduce((s,c)=>s+c.len,0),MP3.length);
assert(/Az előző rész vége/.test(oaiCalls[1].c),'a következő szakasz megkapja az előző végét');
rec=ctx.qGet_('REC_D1').list[0];const tr=TR[rec.trId];assert(/\[0\][\s\S]*\[600\][\s\S]*\[1200\]/.test(tr),'a teljes átirat mindhárom szakaszt tartalmazza');
/* 4) ID3-fejléces, idegen MP3: az első keret megtalálása */
const id3=Buffer.concat([Buffer.from([0x49,0x44,0x33,3,0,0,0,0,0,20]),Buffer.alloc(20),one]);
const inf=ctx.recMp3Info_(id3,id3.length,60);assert.equal(inf.start,30);assert.equal(inf.frame,144);assert.equal(inf.bps,4000);
/* 5) törléskor az eredeti is a kukába kerül */
ctx.recDel_(U,{dealId:'D1',id:'R1'});assert(FILES.BIG.trashed&&FILES.MP3.trashed);
/* kliens: a tömörítés munkaszála és a felület bekötése */
const s=fs.readFileSync(path.join(root,'sales.js'),'utf8');
assert(/new Worker\('vendor\/lamejs\/mp3-worker\.js'\)/.test(s)&&fs.existsSync(path.join(root,'vendor/lamejs/mp3-worker.js')));
assert(/if\(r\.compact\)\{[^}]*recCompactReplace\(did,rid\)/.test(s),'az „Átirat folytatása” tömörít és folytat');
assert(/replaceId:rid/.test(s));
console.log('rec-compact: rendben');
