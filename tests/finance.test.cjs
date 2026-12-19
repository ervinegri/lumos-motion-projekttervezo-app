const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
/* Apps Script környezet: csak a teszthez szükséges, hálózat nélküli helyettesítők (a valódi háttér a Google szolgáltatásait használja) */
const ctx = vm.createContext({console,
  Utilities:{getUuid:()=>crypto.randomUUID(),base64EncodeWebSafe:x=>Buffer.from(x).toString('base64'),
    computeDigest:(alg,s)=>[...crypto.createHash('sha256').update(String(s)).digest()].map(b=>b>127?b-256:b),DigestAlgorithm:{SHA_256:'SHA_256'},Charset:{UTF_8:'UTF_8'},
    formatDate:(d,tz,f)=>new Date(d).toISOString().slice(0,10)},
  SpreadsheetApp:{flush(){}}, Logger:{log(){}},
  CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},
  UrlFetchApp:{fetch(){throw new Error('A tesztben nincs hálózat');}},
  Session:{getEffectiveUser:()=>({getEmail:()=>''}),getScriptTimeZone:()=>'Europe/Budapest'}});
vm.runInContext(fs.readdirSync(path.join(root,'apps-script/src')).filter(f=>f.endsWith('.gs')).sort().map(f=>fs.readFileSync(path.join(root,'apps-script/src',f),'utf8')).join('\n'),ctx);
vm.runInContext(`
  var DB={projects:[],crew:[],inventory:[],crewAssign:[],eqAssign:[]}, USER={role:'editor',name:'Dávid',crewId:'david-123'}, LOG=[], tick=0;
  readAll_=key=>DB[key]||[];
  sheetFor_=key=>({key});
  findRow_=(sh,id)=>{const i=DB[sh.key].findIndex(x=>x.id===id);return i<0?0:i+1;};
  readRow_=(key,sh,row)=>Object.assign({},DB[key][row-1]);
  putRow_=(key,sh,obj,row)=>{if(row)DB[key][row-1]=Object.assign({},obj);else DB[key].push(Object.assign({},obj));};
  rewriteAssign_=(key,keep,add)=>{DB[key]=DB[key].filter(keep).concat(add);};
  withLock_=fn=>fn(); now_=()=>String(++tick); today_=()=> '2026-10-29';
  authUser_=()=>USER; dataBump_=()=>{}; logEvent_=(...a)=>LOG.push(a);
  DB.crew=[{id:'david-123',name:'Dávid'},{id:'bence-123',name:'Bence'},{id:'ervin-123',name:'Ervin'}];
  DB.projects=[{id:'project-123',name:'Test',status:'egyeztetes',date:'2026-10-02',endDate:'2026-10-03',quotePrice:400000,budgetMode:'ft',budgetVal:160000,updatedAt:'original',fees:'[]',crewDays:'{}'}];
  DB.crewAssign=DB.crew.map(c=>({projectId:'project-123',crewId:c.id,role:'Operatőr'}));
`,ctx);
const run=s=>vm.runInContext(s,ctx);
const json=s=>JSON.parse(JSON.stringify(run(s)));
function test(name,fn){fn();console.log('PASS',name);}

test('editor saves own, colleague and CEO fees and receives them after reload',()=>{
  run(`var saved=rpc('token','saveProject',{...DB.projects[0],baseUpdatedAt:'original',mutationId:'mutation-123',deferCal:true,crew:DB.crewAssign,fees:[{crewId:'david-123',name:'Dávid',amount:60000},{crewId:'bence-123',name:'Bence',amount:40000},{crewId:'ervin-123',name:'Ervin',amount:50000}]});`);
  assert.deepEqual(json('saved.fees.map(x=>x.amount)'),[60000,40000,50000]);
  assert.deepEqual(json("parseFees_(DB.projects[0].fees).map(x=>x.amount)"),[60000,40000,50000]);
});
test('direct editor project save preserves approved budget and hides project value',()=>{
  run(`saved=rpc('token','saveProject',{...DB.projects[0],baseUpdatedAt:DB.projects[0].updatedAt,mutationId:'mutation-456',deferCal:true,crew:DB.crewAssign,budgetMode:'ft',budgetVal:1,projectValue:1});`);
  assert.equal(run('DB.projects[0].budgetVal'),160000);
  assert.equal(run('DB.projects[0].quotePrice'),400000);
  assert.equal(run('saved.projectValue'),undefined);
  assert.equal(run('saved.budgetMode'),undefined);
});
test('editor requests a budget; effective budget remains until approval',()=>{
  run(`var pending=rpc('token','requestBudgetChange',{projectId:'project-123',baseUpdatedAt:DB.projects[0].updatedAt,amount:150000,reason:'Egyeztetett módosítás'});`);
  assert.equal(run('pending.budgetRequest.status'),'pending');
  assert.equal(run('DB.projects[0].budgetVal'),160000);
  assert.equal(run('pending.budgetFt'),160000);
  assert.equal(run('pending.projectValue'),undefined);
});
test('editor cannot approve own request',()=>{
  assert.throws(()=>run(`rpc('token','decideBudgetChange',{projectId:'project-123',id:pending.budgetRequest.id,approve:true})`),/FORBIDDEN/);
});
test('only matching pending request can be approved; decision cannot be replayed',()=>{
  run(`USER={role:'admin',name:'Ervin'};`);
  assert.throws(()=>run(`rpc('token','decideBudgetChange',{projectId:'project-123',id:'wrong',approve:true})`),/módosult/);
  run(`saved=rpc('token','decideBudgetChange',{projectId:'project-123',id:pending.budgetRequest.id,approve:true});`);
  assert.equal(run('DB.projects[0].budgetVal'),150000);
  assert.equal(run('saved.budgetRequest.status'),'approved');
  assert.throws(()=>run(`rpc('token','decideBudgetChange',{projectId:'project-123',id:pending.budgetRequest.id,approve:true})`),/módosult/);
});
test('crew cannot submit requests and receives no request, budget, or colleague fees',()=>{
  run(`USER={role:'crew',crewId:'david-123'};var crewView=projectView_(fullProject_(DB.projects[0]),USER);`);
  for(const field of ['fees','budgetRequest','budgetFt','budgetMode','budgetVal','projectValue','quotePrice'])assert.equal(run(`crewView.${field}`),undefined,field);
  assert.equal(run('crewView.myFee.amount'),60000);
  assert.throws(()=>run(`rpc('token','requestBudgetChange',{projectId:'project-123',amount:1,reason:'test request'})`),/FORBIDDEN/);
});
test('rejected requests keep existing budget; stale and duplicate requests are blocked',()=>{
  run(`USER={role:'editor',name:'Dávid'};var rejected=rpc('token','requestBudgetChange',{projectId:'project-123',baseUpdatedAt:DB.projects[0].updatedAt,amount:170000,reason:'Második javaslat'});`);
  assert.throws(()=>run(`rpc('token','requestBudgetChange',{projectId:'project-123',baseUpdatedAt:DB.projects[0].updatedAt,amount:190000,reason:'Másik javaslat'})`),/jóváhagyásra/);
  run(`USER={role:'admin',name:'Ervin'};rpc('token','decideBudgetChange',{projectId:'project-123',id:rejected.budgetRequest.id,approve:false});`);
  assert.equal(run('DB.projects[0].budgetVal'),150000);
  assert.equal(run("parseBudgetRequest_(DB.projects[0].budgetRequest).status"),'rejected');
  run(`USER={role:'editor',name:'Dávid'};`);
  assert.throws(()=>run(`rpc('token','requestBudgetChange',{projectId:'project-123',baseUpdatedAt:'outdated',amount:190000,reason:'Másik javaslat'})`),/CONFLICT/);
});
test('changed effective budget invalidates approval; new admin budget supersedes request',()=>{
  run(`USER={role:'editor',name:'Dávid'};var req=rpc('token','requestBudgetChange',{projectId:'project-123',baseUpdatedAt:DB.projects[0].updatedAt,amount:180000,reason:'Friss javaslat'}); DB.projects[0].budgetVal=155000;USER={role:'admin',name:'Ervin'};`);
  assert.throws(()=>run(`rpc('token','decideBudgetChange',{projectId:'project-123',id:req.budgetRequest.id,approve:true})`),/CONFLICT/);
  run(`rpc('token','saveProject',{...DB.projects[0],crew:DB.crewAssign,baseUpdatedAt:DB.projects[0].updatedAt,mutationId:'mutation-789',deferCal:true,budgetMode:'ft',budgetVal:151000});`);
  assert.equal(run("parseBudgetRequest_(DB.projects[0].budgetRequest).status"),'superseded');
});
test('Queens Night day two deduction is 30000; missing day map splits total instead of charging twice',()=>{
  run(`var qp={date:'2026-10-02',endDate:'2026-10-03',crewDays:'{}',fees:[{crewId:'david-123',amount:120000,dayAmounts:{'2026-10-02':60000,'2026-10-03':60000}}]}, pen={crewId:'david-123',kind:'severe',pct:50,day:'2026-10-03'};`);
  assert.equal(run('penAmount_(qp,pen)'),30000);
  run('delete qp.fees[0].dayAmounts;');
  assert.equal(run('penAmount_(qp,pen)'),30000);
  run(`qp.crewDays={'david-123':['2026-10-02']};`);
  assert.equal(run('penAmount_(qp,pen)'),0);
});
test('logs contain no financial amounts',()=>{
  assert(!/150000|160000|180000/.test(JSON.stringify(json('LOG'))));
});

// Evaluate actual frontend handlers without a network connection or live app data.
const listeners={};const nodes=new Map();
const element=()=>({innerHTML:'',value:'',getAttribute(){return null},hasAttribute(){return false},remove(){},classList:{toggle(){},add(){},remove(){}},style:{},addEventListener(){},querySelectorAll(){return []},querySelector(){return element()},contains(){return false},setAttribute(){},appendChild(){},focus(){},scrollLeft:0});
const doc={getElementById(id){if(!nodes.has(id))nodes.set(id,element());return nodes.get(id)},addEventListener(n,fn){(listeners[n]||=[]).push(fn)},querySelectorAll(){return []},querySelector(){return null},createElement:element,body:element(),documentElement:element(),visibilityState:'visible'};
let timers=[];

/* --- 2026-10-29: visszajelzések javításai --- */
test('backend: photographer and lecture post-production counts drive the flags (legacy flag = 1)',()=>{
  run(`USER={role:'admin',name:'Ervin'};var legacy={...DB.projects[0]};delete legacy.x_foto_n;delete legacy.er_post_n;var ph=rpc('token','saveProject',{...legacy,baseUpdatedAt:DB.projects[0].updatedAt,mutationId:'mutation-foto',deferCal:true,crew:DB.crewAssign,x_foto:true,foto_db:0});`);
  assert.equal(run('DB.projects[0].x_foto'),true);
  assert.equal(run('DB.projects[0].x_foto_n'),1);
  assert.equal(run('DB.projects[0].foto_db'),0);
  run(`rpc('token','saveProject',{...DB.projects[0],baseUpdatedAt:DB.projects[0].updatedAt,mutationId:'mutation-foto2',deferCal:true,crew:DB.crewAssign,x_foto_n:2,er_post_n:3,foto_db:0});`);
  assert.equal(run('DB.projects[0].x_foto'),true);assert.equal(run('DB.projects[0].x_foto_n'),2);
  assert.equal(run('DB.projects[0].er_post'),true);assert.equal(run('DB.projects[0].er_post_n'),3);
  run(`rpc('token','saveProject',{...DB.projects[0],baseUpdatedAt:DB.projects[0].updatedAt,mutationId:'mutation-foto3',deferCal:true,crew:DB.crewAssign,x_foto_n:0,er_post_n:0});`);
  assert.equal(run('DB.projects[0].x_foto'),false);assert.equal(run('DB.projects[0].er_post'),false);
});
test('backend accepts the new video delivery stages',()=>{
  run(`DB.projects[0].crewFinal=JSON.stringify({at:'1',by:'Ervin',ids:['david-123']});`);
  for(const st of ['leadva','jovahagyas']){
    run(`rpc('token','saveProject',{...DB.projects[0],status:'${st}',siteOk:'igen',lead:'david-123',baseUpdatedAt:DB.projects[0].updatedAt,mutationId:'mutation-${st}',deferCal:true,crew:DB.crewAssign});`);
    assert.equal(run('DB.projects[0].status'),st);
  }
});
test('executive moves a penalty to day two without changing anything else',()=>{
  run(`DB.projects[0].fees=JSON.stringify([{crewId:'david-123',name:'Dávid',amount:120000,dayAmounts:{'2026-10-02':60000,'2026-10-03':60000}}]);
    DB.projects[0].penalties=JSON.stringify([{id:'pen-1',crewId:'david-123',kind:'severe',pct:50,day:'',status:'approved',by:'Ervin',at:'1',reason:'Helyszíni elakadás'}]);
    penMutate_=(pid,fn)=>{const p=DB.projects.find(x=>x.id===pid);const list=parsePen_(p.penalties);const res=fn(list,p);p.penalties=JSON.stringify(list);return {list,p,res};};
    var before=DB.projects[0].updatedAt;var mv=rpc('token','movePenaltyDay',{projectId:'project-123',id:'pen-1',day:'2026-10-03'});`);
  assert.equal(run('mv.penalties[0].day'),'2026-10-03');
  assert.equal(run('penAmount_(DB.projects[0],parsePen_(DB.projects[0].penalties)[0])'),30000);
  assert.equal(run('DB.projects[0].updatedAt'),run('before'));
  assert.throws(()=>run(`rpc('token','movePenaltyDay',{projectId:'project-123',id:'pen-1',day:'2026-11-01'})`),/időtartamán kívül/);
  run(`USER={role:'editor',name:'Dávid',crewId:'david-123'};`);
  assert.throws(()=>run(`rpc('token','movePenaltyDay',{projectId:'project-123',id:'pen-1',day:''})`));
  run(`USER={role:'admin',name:'Ervin'};`);
});
test('crew card order is saved, de-duplicated and limited to existing crew',()=>{
  run(`var PROPS={};PropertiesService={getScriptProperties:()=>({getProperty:k=>PROPS[k]||null,setProperty:(k,v)=>{PROPS[k]=v;}})};
    var ord=rpc('token','saveCrewOrder',{order:['bence-123','ghost','bence-123','david-123']});`);
  assert.deepEqual(json('ord.crewOrder'),['bence-123','david-123']);
  assert.deepEqual(json('crewOrder_()'),['bence-123','david-123']);
});


test('users: no PIN anywhere – new user gets only a Google invite, old PIN hashes are stripped',()=>{
  run(`var INV=[];sendInviteMail_=u=>INV.push(u.email);PROPS['LUMOS_PM_USERS_V1']=JSON.stringify([{id:'old-1',name:'Régi',role:'editor',email:'regi@x.hu',salt:'s',hash:'h',disabled:false}]);
    var su=saveUser_({name:'Új Kolléga',role:'crew',crewId:'bence-123',email:'uj@x.hu',sendInvite:true});`);
  assert.deepEqual(json('INV'),['uj@x.hu']);
  const stored=JSON.parse(run("PROPS['LUMOS_PM_USERS_V1']"));
  assert(stored.every(u=>!('salt' in u)&&!('hash' in u)));
  assert.equal(typeof run('typeof login'),'string');assert.equal(run('typeof login'),'undefined');
  assert.equal(run('typeof requestPinReset'),'undefined');assert.equal(run('typeof changePin_'),'undefined');
});

test('crew finalize: guests only on finalize, everyone with e-mail notified, on-site stage allowed after finalize',()=>{
  run(`DB.crew=[{id:'david-123',name:'Zajácz Dávid',email:'david@x.hu',phone:'+36 30 1'},{id:'bence-123',name:'Kiss Bence',email:'bence@x.hu'},{id:'ervin-123',name:'Ervin',email:''}];
    DB.projects.push({id:'final-1234',name:'Final',status:'tervezes',date:'2026-12-01',lead:'david-123',updatedAt:'f0',fees:'[]',crewDays:'{}',calEventId:''});
    DB.crewAssign.push({projectId:'final-1234',crewId:'bence-123',role:'Operatőr'},{projectId:'final-1234',crewId:'ervin-123',role:'Vágó'});
    var GUESTS=[],MAILS=[];var EV={getId:()=>'ev1@google.com',getGuestList:()=>GUESTS.map(e=>({getEmail:()=>e})),addGuest:e=>GUESTS.push(e),removeGuest:e=>{GUESTS=GUESTS.filter(x=>x!==e);}};
    syncCalendar_=p=>{p.calEventId='ev1@google.com';return p;};calEvent_=id=>id?EV:null;
    GmailApp={sendEmail:(to,sub)=>MAILS.push([to,sub]),getAliases:()=>[]};
    Utilities.parseDate=(iso)=>new Date(iso+'T12:00:00');
    USER={role:'editor',name:'Dávid',crewId:'david-123'};`);
  // kikapcsolt e-mail (alapértelmezés): semmi nem megy ki
  assert.equal(run(`mailOn_()`),false);assert.equal(run(`gmailSend_('x@y.hu','t','b',{})`),false);assert.equal(run(`MAILS.length`),0);
  run(`PROPS['LUMOS_PM_MAIL_ON']='1';`);   // bekapcsolva: a véglegesítés értesít
  // 2026-11-16 óta a háttér nem kér csapat-véglegesítést a helyszíni munkához (1cce8d2) – a régi „véglegesítsd a csapatot” elvárás kikerült
  run(`var fin=rpc('token','finalizeCrew',{projectId:'final-1234'});`);
  assert.deepEqual(json('GUESTS.sort()'),['bence@x.hu','david@x.hu']);
  assert.deepEqual(json('MAILS.map(m=>m[0]).sort()'),['bence@x.hu']);
  assert.deepEqual(json('fin.noEmail'),['Ervin']);
  assert.deepEqual(json('fin.project.crewFinal.ids'),['bence-123','david-123','ervin-123']);
  const pr=json("DB.projects.find(x=>x.id==='final-1234')");
  run(`rpc('token','saveProject',{...DB.projects.find(x=>x.id==='final-1234'),status:'helyszin',siteOk:'igen',baseUpdatedAt:DB.projects.find(x=>x.id==='final-1234').updatedAt,mutationId:'mutation-final2',deferCal:true,crew:[{crewId:'bence-123',role:'Operatőr'},{crewId:'ervin-123',role:'Vágó'}]})`);
  assert.equal(run("DB.projects.find(x=>x.id==='final-1234').status"),'helyszin');
  assert(run("!!parseCrewFinal_(DB.projects.find(x=>x.id==='final-1234').crewFinal)"));
});

test('equipment list: lead gets the client contact, others get the lead as contact; crew app view too',()=>{
  run(`var DB2P=DB.projects.find(x=>x.id==='final-1234');DB2P.contactName='Ügyfél Anna';DB2P.contactPhone='+36 1 999';DB2P.contactEmail='anna@ugyfel.hu';
    MAILS=[];var BODIES={};GmailApp={sendEmail:(to,sub,text)=>{MAILS.push([to,sub]);BODIES[to]=text;},getAliases:()=>[]};
    USER={role:'editor',name:'Dávid',crewId:'david-123',email:''};var _sf=sheetFor_;sheetFor_=key=>({key,getRange:()=>({setNumberFormat(){return this;},setValues(){}})});
    rpc('token','sendEquipmentList',{projectId:'final-1234',recipients:['david-123','bence-123'],message:''});`);
  run('sheetFor_=_sf;CREW_MAP_CACHE_=null;');const b=json('BODIES');
  assert.match(b['david@x.hu'],/Kapcsolattartó: Ügyfél Anna/);
  assert.match(b['bence@x.hu'],/Kapcsolattartó: Zajácz Dávid \(projektvezető\)/);
  assert.doesNotMatch(b['bence@x.hu'],/Ügyfél Anna|anna@ugyfel/);
  const crewView=json(`projectView_(fullProject_(DB2P),{role:'crew',crewId:'bence-123'})`);
  assert.match(crewView.contactName,/Zajácz Dávid/);assert.notEqual(crewView.contactEmail,'anna@ugyfel.hu');
  const leadView=json(`projectView_(fullProject_(DB2P),{role:'crew',crewId:'david-123'})`);
  assert.equal(leadView.contactName,'Ügyfél Anna');
});

test('re-finalize: only new members and members with changed role/equipment are notified; link points to the calendar',()=>{
  run(`DB.crew.push({id:'anna-123',name:'Nagy Anna',email:'anna@x.hu'});MAILS=[];var BODIES2={};GmailApp={sendEmail:(to,sub,text)=>{MAILS.push([to,sub]);BODIES2[to]=text;},getAliases:()=>[]};

    USER={role:'editor',name:'Dávid',crewId:'david-123',email:''};
    DB.crewAssign.push({projectId:'final-1234',crewId:'anna-123',role:'Fotós'});
    var r1=rpc('token','finalizeCrew',{projectId:'final-1234'});`);
  assert.deepEqual(json('MAILS.map(m=>m[0])'),['anna@x.hu']);
  assert.match(json("BODIES2['anna@x.hu']"),/calendar\.google\.com\/calendar\/event\?eid=/);
  assert.doesNotMatch(json("BODIES2['anna@x.hu']"),/projekttervezo\.lumosmotion\.hu\/#p=/);
  run(`MAILS=[];DB.crewAssign.find(a=>a.projectId==='final-1234'&&a.crewId==='bence-123').role='Drónpilóta';var r2=rpc('token','finalizeCrew',{projectId:'final-1234'});`);
  assert.deepEqual(json('MAILS.map(m=>m[0])'),['bence@x.hu']);
  assert.match(json('MAILS[0][1]'),/Módosult beosztás/);
  run(`MAILS=[];var r3=rpc('token','finalizeCrew',{projectId:'final-1234'});`);
  assert.deepEqual(json('MAILS'),[]);
});

test('finance: legacy sheet import (two header rows, status column, expenses, carry, loans)',()=>{
  run(`
    var HDR1=['','','','','','','Dávid','','Operatőr','','Vágó','','Ervin','','Külsős','','Eszköz, Rezsi','','Marketing','',''];
    var HDR2=['','Nap','Forgatás','','Díjazás','Nyereség 30%','%','Ft.','%','Ft.','%','Ft.','%','Ft.','%','Ft.','%','Ft.','%','Ft.','Teszt'];
    var okt=[HDR1,HDR2,
      ['','1','','','','','','','','','','','','','','','','','','','OK'],
      ['','2','Queens Night','Teljes Fizetve',899000,269700,16.7,150133,0,0,8.1,72819,5,44950,6.7,60233,28.5,256215,5,44950,899000],
      ['','6','Kulcs. Ak. levelező','Fizetésre vár',199000,59700,30,59700,0,0,0,0,5,9950,0,0,30,59700,5,9950,199000],
      ['','TOTAL:','','',1098000,'','','','','','','','','','','','','','','',''],
      ['','Kiadások:','','','','','','','','','','','','','','','','','','',''],
      ['','Rezsi','','','','','','','','','','','','','','','','','','',''],
      ['','Könyvelő','',30000,'','Facebook hirdetés','',15000,'','','','','','','','','','','','',''],
      ['','iPad Air','',284000,'','','','','','','','','','','','','','','','',''],
      ['','Total Kiadás:','',314000,'','Total Kiadás:','',15000,'','','','','','','','','','','','',''],
      ['','Megtakarítás/Tartozás előző hónapból:','',-7728648,102005,'','','','','','','','','','','','','','','',''],
      ['','Tagi Kölcsön Egri Ervin Részéről:','','','','','','','','','','','','','','','','','','',''],
      ['','2026.02.05','',100000,'','','','','','','','','','','','','','','','',''],
      ['','2026.02.16','',7300000,'','','','','','','','','','','','','','','','',''],
      ['','Összesen:','',7400000,'','','','','','','','','','','','','','','','',''],
      ['','Visszafizetve:','','','','','','','','','','','','','','','','','','',''],
      ['','2026.03.04','',1000000,'','','','','','','','','','','','','','','','',''],
      ['','2026.10.18','Binx',160000,'','','','','','','','','','','','','','','','',''],
      ['','Maradt:','',6240000,'','','','','','','','','','','','','','','','','']];
    var apr=[['','','','','','Gácsa','','Márk','','Ervin','','Eszköz, Rezsi','','Marketing',''],['','Nap','Forgatás','Díjazás','Nyereség 30%','%','Ft.','%','Ft.','%','Ft.','%','Ft.','%','Ft.'],
      ['','3','Kulcs. Ak. Csop. Tal.',119000,35700,0,0,35,41650,10,11900,20,23800,5,5950]];
    var szept=okt.slice(0,2).concat([['','Kiadások:'],['','Könyvelő','',30000,'','','',''],['','Total Kiadás:','',30000,'','Total Kiadás:','',0]]);
    var nov=okt.slice(0,2).concat([['','5','Novemberi projekt','Fizetésre vár',100000,30000,0,0,0,0,0,0,5,5000,0,0,60,60000,5,5000,100000]]);
    var mk=(n,V)=>({getName:()=>n,getDataRange:()=>({getValues:()=>V})});
    SpreadsheetApp.openByUrl=()=>({getSheets:()=>[mk('November 26',nov),mk('Október 26',okt),mk('Szeptember 26',szept),mk('Április 25',apr),mk('Munkalap',[[1]])]});
    DB.finIncome=[{id:'keep-1',month:'2026-10',name:'Kézi',amount:5000,legacy:false}];DB.finExpense=[];DB.finLoan=[];
    var _sf2=sheetFor_;sheetFor_=key=>({key,getLastRow:()=>(DB[key]||[]).length+1,getRange:()=>({clearContent(){DB[key]=[];},setNumberFormat(){return this;},setValues(vals){DB[key]=vals.map(v=>fromRow_(TABLES[key],v));}})});
    readAll_=key=>(DB[key]||[]).map(x=>Object.assign({},x));
    USER={role:'admin',name:'Ervin'};
    var imp=rpc('token','finImport',{url:'https://docs.google.com/spreadsheets/d/x',appFromMonth:'2026-11'});
    sheetFor_=_sf2;`);
  const inc=json('DB.finIncome');
  assert.equal(inc.length,4);   // kézi + 2 októberi + 1 áprilisi; a novemberi (app hónap) nem
  const q=inc.find(r=>r.name==='Queens Night');
  assert.equal(q.month,'2026-10');assert.equal(q.payStatus,'teljes');assert.equal(q.amount,899000);assert.equal(q.prod,150133+72819+60233);assert.equal(q.ceo,44950);assert.equal(q.rezsi,256215);assert.equal(q.marketing,44950);assert.equal(q.profit,269700);
  assert.equal(inc.find(r=>r.name==='Kulcs. Ak. levelező').payStatus,'var');
  const a=inc.find(r=>r.month==='2025-04');assert.equal(a.prod,41650);assert.equal(a.ceo,11900);assert.equal(a.rezsi,23800);assert.equal(a.payStatus,'teljes');
  const ex=json('DB.finExpense');
  const legacyEx=ex.filter(e=>e.legacy).map(e=>[e.name,e.fund,e.amount,e.month]);
  assert.deepEqual(legacyEx.filter(e=>e[3]==='2026-10'),[['Könyvelő','rezsi',30000,'2026-10'],['Facebook hirdetés','marketing',15000,'2026-10'],['iPad Air','rezsi',284000,'2026-10']]);
  assert.deepEqual(ex.filter(e=>e.kind==='fix').map(e=>[e.name,e.from,e.amount]),[['Könyvelő','2026-11',30000]]);   // havi fix az app hónaptól
  const lo=json('DB.finLoan');assert.equal(lo.length,4);assert.equal(lo.filter(l=>l.kind==='be').length,2);assert.equal(lo.find(l=>l.amount===160000).note,'Binx');
  const st=json('finSettings_()');assert.equal(st.openMonth,'2025-04');assert.equal(st.appFromMonth,'2026-11');
});
const front=vm.createContext({HTMLTextAreaElement:class{get value(){return ''}set value(v){}},HTMLInputElement:class{},Element:class{},addEventListener(){},removeEventListener(){},matchMedia:()=>({matches:false,addEventListener(){}}),navigator:{},console,document:doc,window:{addEventListener(){},LUMOS_API_URL:'https://example.test'},localStorage:{getItem(){return null}},sessionStorage:{getItem(){return null}},location:{hash:'',pathname:'/'},history:{replaceState(){}},setInterval(){},setTimeout(fn){timers.push(fn);return timers.length},clearTimeout(){},crypto,scrollTo(){},requestAnimationFrame(){},URL,URLSearchParams});
for(const f of ['core.js','views-alap.js','views-penzugy-vagas.js','views-stab-naptar-beallitasok.js','actions-ablakok.js','actions-dijcsokkentes.js','actions-projekt.js','actions-esemenyek.js','actions-egyeb.js','actions-projekt-stab.js','pcgallery.js','rte.js','actions-vagas-jovahagyas.js','ertesites.js','finance.js','kulcs.js','berkalk.js','kezikonyv.js','pcloud.js','amazon.js','motion.js']){
  let source=fs.readFileSync(path.join(root,f),'utf8');
  source=source.replace("if(TOKEN){const fast=bootFromCache();load(fast);}else{VIEW.innerHTML='';showLogin('');}",'');
  vm.runInContext(source,front,{filename:f});
}
const fr=s=>vm.runInContext(s,front);
fr(`render=()=>{};renderChrome=()=>{};syncCal=()=>{};toast=()=>{};S.me={role:'editor',crewId:'david-123'};S.tab='projektek';S.crew=[{id:'david-123',name:'Dávid'},{id:'bence-123',name:'Bence'}];S.draft={id:'test-project',name:'Test',date:'2026-10-10',status:'utomunka',budgetFt:150000,fees:[{crewId:'david-123',amount:0},{crewId:'bence-123',amount:0}],crew:[],equipment:[]};`);
test('frontend records fee edits in the draft and does NOT autosave (manual save button)',()=>{
  const target={dataset:{feeI:'0',feeK:'amount',money:'1'},value:'60 000',tagName:'INPUT',selectionStart:6,closest(){return null},setSelectionRange(){},getAttribute(){return null},hasAttribute(){return false}};
  listeners.input.forEach(fn=>fn({target}));
  assert.equal(fr('S.draft.fees[0].amount'),60000);
  assert.equal(fr('S.dirty'),true);
  fr('var autoSaved=false;saveDraft=()=>{autoSaved=true;};');
  listeners.change.forEach(fn=>fn({target}));
  for(const fn of timers.splice(0))fn();
  assert.equal(fr('autoSaved'),false);
  assert.equal(fr('S.dirty'),true);
});
test('frontend rejects server responses that silently lose entered fees',()=>{
  assert.throws(()=>fr(`verifySavedFees(S.draft,{fees:[{crewId:'david-123',amount:0},{crewId:'bence-123',amount:0}]})`),/eltérő díjat/);
});
test('frontend computes day two penalty identically for leader and crew views',()=>{
  fr(`var p={date:'2026-10-02',endDate:'2026-10-03',fees:[{crewId:'david-123',amount:120000,dayAmounts:{'2026-10-02':60000,'2026-10-03':60000}}]},x={crewId:'david-123',kind:'severe',pct:50,day:'2026-10-03'};`);
  assert.equal(fr('penAmt(p,x)'),30000);
  fr('p.myFee=p.fees[0];delete p.fees;');
  assert.equal(fr('penAmt(p,x)'),30000);
  fr('delete p.myFee.dayAmounts;');
  assert.equal(fr('penAmt(p,x)'),30000);
});
test('production manager no longer sees the budget change request panel',()=>{
  assert.equal(fr("budgetRequestPanel({})"),'');
});
test('frontend: required basics are checked, notes are optional',()=>{
  fr(`var rp={name:'X',venue:'V',client:'C',eventType:'Konferencia',contactName:'K',contactPhone:'+36 30 123 4567',contactEmail:'a@b.hu',date:'2026-10-10',startTime:'10:00',endTime:'18:00'};`);
  assert.deepEqual(JSON.parse(fr('JSON.stringify(missingReq(rp))')),[]);
  fr(`rp.contactPhone='+36 ';rp.endDate='';rp._multi=true;`);
  assert.deepEqual(JSON.parse(fr('JSON.stringify(missingReq(rp).map(x=>x[0]))')),['contactPhone','endDate']);
});
test('frontend: payouts mark the penalised item and show the kept amount to leaders',()=>{
  fr(`S.me={role:'admin'};S.crew=[{id:'david-123',name:'Dávid'}];S.payMonth='2026-10';S.projects=[{id:'q',name:'Queens',status:'atadva',date:'2026-10-02',endDate:'2026-10-03',crewDays:{},fees:[{crewId:'david-123',name:'Dávid',amount:120000,dayAmounts:{'2026-10-02':60000,'2026-10-03':60000}}],penalties:[{crewId:'david-123',kind:'severe',pct:50,day:'2026-10-03',status:'approved',reason:'Helyszíni elakadás'}]}];`);
  const html=fr('viewPayouts()');
  assert.doesNotMatch(html,/Nem kerül kifizetésre/);   // a sort az ügyvezető kérésére kivettük
  assert.match(html,/30\s?000/);
  assert.match(html,/🚨 −30\s?000/);
  assert.match(html,/data-tip="[^"]*Helyszíni elakadás/);
  assert.doesNotMatch(html,/kezdőnapjuk/);
  fr(`S.me={role:'editor'};`);
  assert.doesNotMatch(fr('viewPayouts()'),/Nem kerül kifizetésre/);
});
test('frontend: daily totals include the day-two deduction and match the grand total',()=>{
  fr(`S.me={role:'admin'};var q=S.projects[0];q.fees.push({crewId:'bence-123',name:'Bence',amount:50000,dayAmounts:{'2026-10-02':25000,'2026-10-03':25000}},{kind:'fixed',key:'fuvar',name:'Fuvar',amount:10000});`);
  assert.equal(fr("daySumOf(q,'2026-10-02')"),85000);
  assert.equal(fr("daySumOf(q,'2026-10-03')"),55000);
  assert.equal(fr('otherSumOf(q)'),10000);
  assert.equal(fr("daySumOf(q,'2026-10-02')+daySumOf(q,'2026-10-03')+otherSumOf(q)"),fr('feeSum(q)'));
});
test('frontend: long names are shortened to fit the fixed payout column',()=>{
  assert.equal(fr("shortName('Gál Flóra')"),'G. Flóra');   // mindig „E. Ervin” forma (Ervin kérése, 2026-11-09)
  assert.equal(fr("shortName('Gáspár-Kovács Flóra')"),'G. Flóra');
  assert.equal(fr("shortName('Nagy Kis Bernadett')"),'N. K. Bernadett');
});
test('frontend: crew sees only their own payout column',()=>{
  fr(`S.me={role:'crew',crewId:'bence-123'};S.crew=[{id:'david-123',name:'Zajácz Dávid'},{id:'bence-123',name:'Kiss Bence'}];S.payMonth='2026-10';
    S.projects=[{id:'q',name:'Queens',status:'atadva',date:'2026-10-02',endDate:'2026-10-03',crewDays:{},myFee:{amount:50000},penalties:[]}];`);
  const html=fr('viewPayouts()');
  assert.match(html,/Kiss Bence/);assert.doesNotMatch(html,/Zajácz/);assert.match(html,/50\s?000/);assert.doesNotMatch(html,/Projekt összesen/);
  assert(fr("TABS().some(t=>t.id==='kifizetesek')"));
});
test('frontend: crew final state tracks changes after finalizing',()=>{
  assert.equal(fr("crewFinalState({lead:'a',crew:[{crewId:'b'}]})"),'none');
  assert.equal(fr("crewFinalState({lead:'a',crew:[{crewId:'b'}],crewFinal:{ids:['b','a']}})"),'ok');
  assert.equal(fr("crewFinalState({lead:'a',crew:[{crewId:'b'},{crewId:'c'}],crewFinal:{ids:['a','b']}})"),'changed');
});
test('crew signature is identical in the backend and the frontend',()=>{
  const proj={lead:'a',crew:[{crewId:'a',role:'Operatőr'},{crewId:'b',role:'Vágó'}],equipment:[{itemId:'i1',qty:2,crewId:'a'}],rentals:[{crewId:'a',name:'Drón'}],crewDays:{a:['2026-12-02','2026-12-01']}};
  ctx.__P=JSON.parse(JSON.stringify(proj));ctx.__P.rentals=JSON.stringify(proj.rentals);ctx.__P.crewDays=JSON.stringify(proj.crewDays);
  const back=vm.runInContext("crewSig_(__P,'a')",ctx);
  front.__P=proj;const fr2=vm.runInContext("crewSig(__P,'a')",front);
  assert.equal(back,fr2);
});
test('frontend: delivered videos show waiting days instead of the delivery deadline',()=>{
  const t=fr('todayISO()');
  fr(`var lp={status:'jovahagyas',date:'2026-10-01',leadvaAt:addDays(todayISO(),-3),dueAt:todayISO()};`);
  assert.match(fr('dueInfo(lp).txt'),/3 napja jóváhagyásra vár/);
  fr(`lp.status='utomunka';`);assert.doesNotMatch(fr('dueInfo(lp).txt'),/videók/);
});
test('frontend: warnings compute for overdue, delivered and normal projects without errors',()=>{
  fr(`S.me={role:'admin'};S.crew=[];S.draft=null;S.projectId=null;S.projects=[{id:'o1',name:'Lejárt',status:'utomunka',date:'2026-09-01',createdAt:'2026-08-20',aftermovie:1,crew:[],fees:[]},{id:'o2',name:'Leadva',status:'jovahagyas',date:'2026-09-01',leadvaAt:addDays(todayISO(),-10),aftermovie:1,crew:[],fees:[]}];`);
  const iss=JSON.parse(fr('JSON.stringify(computeIssues().map(i=>i.text))'));
  assert(iss.some(t=>/napja lejárt/.test(t)));assert(iss.some(t=>/10 napja leadva/.test(t)));
  assert.doesNotThrow(()=>fr('viewProjects()'));
});
test('finance frontend: split, legacy/app cut-over, recurring expenses and fund balances',()=>{
  fr(`S.me={role:'admin'};S.capabilities={finance:true};S.crew=[];
    S.projects=[{id:'p1',name:'Novemberi',status:'tervezes',date:'2026-11-05',projectValue:100000,fees:[{crewId:'x',name:'X',amount:20000}],penalties:[]}];
    S.fin={settings:{profitPct:30,ceoPct:5,marketingPct:5,openMonth:'2026-10',openRezsi:-1000,openMarketing:500,appFromMonth:'2026-11'},
      income:[{id:'l1',month:'2026-10',name:'Régi',amount:50000,prod:0,profit:15000,ceo:2500,rezsi:30000,marketing:2500,legacy:true},{id:'l2',month:'2026-11',name:'Régi nov',amount:999,legacy:true}],
      expense:[{id:'e1',name:'Könyvelő',fund:'rezsi',kind:'fix',from:'2026-10',to:'',amount:30000},{id:'e2',name:'Hirdetés',fund:'marketing',kind:'egyszeri',month:'2026-11',amount:1000}],loan:[]};`);
  const nov=JSON.parse(fr("JSON.stringify(finIncomeFor('2026-11'))"));
  assert.deepEqual(nov.map(r=>r.name),['Novemberi']);   // a régi novemberi sor nem számít, az app számol
  assert.equal(nov[0].ceo,0);   // értékesítő nélkül nincs jutalék (2026-11-14, 5a98e3d)
  assert.equal(nov[0].rezsi,100000-30000-0-5000-20000);
  assert.equal(JSON.parse(fr("JSON.stringify(finIncomeFor('2026-10'))")).length,1);
  const b=JSON.parse(fr("JSON.stringify(finBalances('2026-11'))"));
  assert.equal(b.carryRezsi,-1000+30000-30000);assert.equal(b.endRezsi,-1000+45000-30000);assert.equal(b.carryMkt,500+2500);assert.equal(b.endMkt,500+2500+5000-1000);
  assert.doesNotThrow(()=>fr("S.finMonth='2026-11';viewFinance()"));
});
console.log('All finance checks passed.');

test('invoice search by company name: indexes numbers in order, then finds by buyer',()=>{
  run(`var PROPS2={};bigGet_=k=>PROPS2[k]||'';bigPut_=(k,v)=>{PROPS2[k]=v;};szNeedKey_=()=>'k';DB.finInvoice=DB.finInvoice||[];var QN=0;
    var INV={'LUMOS-2026-1':'Kulcsár Akadémia Kft.','LUMOS-2026-2':'Yolongevity Kft.','LUMOS-2026-3':'Kulcsár Akadémia Kft.','LUMOS-2025-1':'Régi Ügyfél Bt.'};
    Utilities.newBlob=(x)=>x;UrlFetchApp={fetchAll:reqs=>reqs.map(r=>{const no=/<szamlaszam>([^<]+)</.exec(r.payload['action-szamla_agent_xml'])[1];QN++;return {getAllHeaders:()=>INV[no]?{}:{szlahu_error_code:'7'},getResponseCode:()=>200,getContentText:()=>no};})};
    szParseQuery_=(body,no)=>({no:no,buyer:INV[no],date:no.indexOf('2026')>0?'2026-10-0'+no.slice(-1):'2025-05-01',invNet:100,invGross:127,invPaid:0});
    var r1=szSearch_(USER,{q:'kulcsar',prefix:'LUMOS'});var q1=QN;var r2=szSearch_(USER,{q:'yolong',prefix:'LUMOS'});var q2=QN-q1;`);
  assert.deepEqual(json('r1.items.map(x=>x.no)'),['LUMOS-2026-3','LUMOS-2026-1']);
  assert.equal(json('r1.partial'),false);
  assert.deepEqual(json('r2.items.map(x=>x.no)'),['LUMOS-2026-2']);
  assert.equal(json('q2'),40);   // a második keresés csak az új számlák egy-egy 20-as csomagját kérdezi le évente
});

require('./billing-shared.test.cjs');
require('./sales-owner-revenue.test.cjs');
require('./sales-month.test.cjs');
require('./finance-cost-allocation.test.cjs');
require('./project-sales-panel.test.cjs');
require('./budget-live.test.cjs');
