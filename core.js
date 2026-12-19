'use strict';
/* ===== Konstansok ===== */
const STAGES=[{id:'tervezes',label:'Tervezés'},{id:'helyszin',label:'Helyszíni munka'},{id:'utomunka',label:'Utómunka'},{id:'leadva',label:'Videók leadva'},{id:'jovahagyas',label:'Jóváhagyásra vár'},{id:'atadva',label:'Kész'}];
/* Kötelező alapadatok (a jegyzetek kivételével). Mentéskor a felület ellenőrzi. */
const REQ_FIELDS=[['name','Projekt neve'],['venue','Helyszín'],['client','Ügyfél'],['eventType','Rendezvény típusa'],['contactName','Kapcsolattartó'],['contactPhone','Kapcsolattartó telefonja'],['contactEmail','Kapcsolattartó e-mail-címe'],['date','Első nap'],['endDate','Utolsó nap'],['startTime','Kezdés'],['endTime','Hozzávetőleges végzés']];
function reqEmpty(p,k){const v=String(p[k]==null?'':p[k]).trim();
  if(k==='endDate')return !!(p._multi||p.endDate)&&!v;   // csak több napos projektnél
  if(k==='contactPhone')return v.replace(/\D/g,'').length<8;   // az országhívószám önmagában nem elég
  if(k==='contactEmail')return !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
  return !v;}
/* Videóvágás: nem terepi munka – nincs helyszín, érkezés/távozás; a dátum a leadási határidő */
const editOnly=p=>!!p&&p.eventType==='Videóvágás';
const projRoles=p=>editOnly(p)?['Projektvezető','Vágó']:CREW_ROLES.filter(r=>r!=='Értékesítő');   /* az eladó értékesítő a Pénzügyek → Értékesítés részben; szerepkörként csak a helyszíni értékesítő */
/* A projekt eladójának (jutalékos értékesítő) munkatárs-azonosítója – ő nem stábtag */
const dealSellerCid=p=>{const D=(S.deals||[]).filter(x=>x.projectId===p.id),d=D.find(x=>x.stage==='nyert')||D[0];const o=String((d&&d.ownerId)||'');if(!o)return '';if(o.indexOf('crew:')===0)return o.slice(5);const sp=(S.salesPeople||[]).find(x=>x.userId===o&&x.crewId);if(sp)return sp.crewId;return S.me&&S.me.id===o&&S.me.crewId?S.me.crewId:'';};
const isDealSellerAsg=(p,a)=>a.role==='Értékesítő'&&a.crewId===dealSellerCid(p);
const posLabel=r=>r==='Értékesítő'?'Helyszíni értékesítő':r;   // videóvágásnál csak projektvezető és vágó vehető fel
const missingReq=p=>p?REQ_FIELDS.filter(([k])=>!(editOnly(p)&&['venue','startTime','endTime','endDate'].includes(k))&&reqEmpty(p,k)):[];
/* Stáb kártyáinak sorrendje: a húzással beállított közös sorrend, utána prioritás és név. */
function crewOrderLocal(){try{const a=JSON.parse(localStorage.getItem('lumos_pm_crew_order')||'[]');return Array.isArray(a)?a:[];}catch(e){return [];}}
function crewSorted(){const ord=S.crewOrder||[],rank=id=>{const i=ord.indexOf(id);return i<0?1e6:i;};
  return S.crew.slice().sort((a,b)=>rank(a.id)-rank(b.id)||prioNum(a)-prioNum(b)||a.name.localeCompare(b.name,'hu'));}
/* Csapat véglegesítése: a stáb csak ekkor kerül a naptárba (értesítéssel). „changed”: azóta módosult a beosztás. */
const crewFinalOn=()=>false;   // a közös „Csapat véglegesítése” megszűnt: a szakembereket szerepkörönként, külön hívjuk meg / véglegesítjük (a figyelmeztetés, a címke, a lépés-zár és a doboz is ehhez igazodik)
const crewIdsNow=p=>[...new Set([p.lead].concat((p.crew||[]).map(a=>a.crewId)).filter(Boolean))].sort();
function crewSig(p,cid){const roles=(p.lead===cid?['Projektvezető']:[]).concat((p.crew||[]).filter(a=>a.crewId===cid).map(a=>a.role)).sort();
  const eq=(p.equipment||[]).filter(e=>(e.crewId||'')===cid).map(e=>e.itemId+'x'+(Number(e.qty)||1)).sort();
  const rent=(p.rentals||[]).filter(r=>(r.crewId||'')===cid&&r.name).map(r=>r.name).sort();
  const days=(((p.crewDays||{})[cid])||[]).slice().sort();
  return roles.join('+')+'|'+eq.join(',')+'|'+rent.join(',')+'|'+days.join(',');}
/* Kik kapnak értesítést újraélesítéskor: új tagok + akiknek a szerepe, eszközei vagy napjai változtak */
/* A csapat-véglegesítésnél csak a szerep és a munkanapok számítanak – az eszközöket külön, az eszközlistával küldjük */
const sigCore=s=>{const a=String(s||'').split('|');return (a[0]||'')+'|'+(a[3]||'');};
function crewFinalDiff(p){const f=p&&p.crewFinal,ids=crewIdsNow(p);if(!f||!Array.isArray(f.ids))return {added:ids,changed:[],removed:[]};
  const added=ids.filter(id=>!f.ids.includes(id)),removed=f.ids.filter(id=>!ids.includes(id)),changed=f.sigs?ids.filter(id=>f.ids.includes(id)&&f.sigs[id]!==undefined&&sigCore(f.sigs[id])!==sigCore(crewSig(p,id))):[];
  return {added,changed,removed};}
/* Vágónként: mit kell megvágnia (a véglegesítő levélbe) */
function cutTasksFor(p){const o={},cut=cutterIds(p);if(!cut.length)return o;const all=postTasks(p),due=typeof dueDate==='function'?dueDate(p):null;
  cut.forEach(cid=>{const items=myPostTasks(p,cid).map(t=>t.k==='er_post_n'?`${t.n} helyszín előadásainak utómunkája`:`${t.n}${t.k==='foto_db'?' db':'×'} ${t.label}`);if(items.length&&p.x_rush)items.push('villámgyors kézbesítés');
    o[cid]={items,due:due?fmtDay(due):''};});return o;}
const eqSig=p=>(p&&p.equipment||[]).map(e=>e.itemId+'|'+(e.crewId||'')+'|'+(num(e.qty)||1)).sort().join(',');
function eqFinalState(p){const f=p&&p.eqFinal;if(!f||!f.at)return 'none';return f.sig===eqSig(p)?'ok':'changed';}
const crewPast=p=>!!p&&!editOnly(p)&&!!pr(p)&&pr(p).end<todayISO();   // lezajlott rendezvény: a csapat (és az eszközök) már nem módosíthatók
const crewPastOpen=p=>!!p&&!!(S.crewPastEdit||{})[p.id];   /* lezajlott rendezvény: a Stáb és eszközök saját lakatjával utólag feloldható (Ervin, 2026-11-28) */
const crewLocked=p=>!ro()&&!!p&&(crewPast(p)&&!crewPastOpen(p)||crewFinalOn()&&crewFinalState(p)!=='none'&&!(S.crewEdit||{})[p.id]);   // véglegesítés után (módosult állapotban is) csak a „Csapat módosítása” után szerkeszthető   // véglegesített csapat: a kártyák szürkék, csak az eszközök módosíthatók
const eqLocked=p=>!ro()&&!!p&&(crewPast(p)&&!crewPastOpen(p)||eqFinalState(p)==='ok'&&!(S.eqEdit||{})[p.id]);
function crewFinalState(p){const f=p&&p.crewFinal;if(!f||!Array.isArray(f.ids))return 'none';const d=crewFinalDiff(p);return d.added.length||d.changed.length||d.removed.length?'changed':'ok';}
const POST_STAGES=['utomunka','leadva','jovahagyas'];   // utómunka utáni lépések (csak átadandó anyagnál)
const videoStagesOn=()=>!!(S.capabilities&&S.capabilities.videoStages);   // az új háttérkóddal aktiválódik (a régi háttér nem ismeri ezeket az állapotokat)
const STATUS_LABEL={egyeztetes:'Egyeztetés',tervezes:'Tervezés',helyszin:'Helyszíni munka',utomunka:'Utómunka',leadva:'Videók leadva',jovahagyas:'Jóváhagyásra vár',atadva:'Kész',lemondva:'Lemondva'};
const EVENT_TYPES=['Konferencia','Webinárium','Csoportos találkozó','Céges rendezvény','Gála, díjátadó','Kiállítás, expo','Termékbemutató','Sportesemény','Koncert','Short videó forgatás','Reklám','Videóvágás','Podcast','Interjú','Esküvő','Ingatlan'];
const OP_SUB=['Kreatív operatőr','Statív operatőr','Interjú operatőr'],isOpRole=r=>r==='Operatőr'||OP_SUB.includes(r);   // operatőr-altípusok: az „Operatőr” szerepű munkatársnál választhatók
/* Beosztáskor a feladatból adódó operatőr-típus kerül a kártyára: kreatív kamera / short felvétel → Kreatív, rögzített (statív) kamerák → Statív, interjúsarok → Interjúsarok */
const opRoleFor=(k,role)=>{if(role!=='Operatőr')return role;k=String(k||'');if(k==='er_creative'||/^rec_short/.test(k))return 'Kreatív operatőr';if(/int/.test(k)||/^i_/.test(k))return 'Interjú operatőr';if(/_op$/.test(k)||/^(r[a-z0-9]+_)?er_(total|close|crowd|slides)(_\d+)?$/.test(k))return 'Statív operatőr';return 'Kreatív operatőr';};   // sima „Operatőr” szerepkör a projekten nincs: mindig a konkrét típus (a kreatív extrák – timelapse, POV – kreatív operatőrt kérnek)
/* betöltetlen „operatőr” helyre / régi adatnál: a projekt terepi feladataiból a legvalószínűbb típus */
const opDefault=p=>{p=p||{};const st=['er_total','er_close','er_crowd','er_slides'].some(k=>p[k])||(Array.isArray(p.recRooms)&&p.recRooms.length>0),iv=!!(p.i_sarok||p.i_stand),kr=!!p.er_creative;return kr||!(st||iv)?'Kreatív operatőr':st?'Statív operatőr':'Interjú operatőr';};
const opFix=(p,r)=>r==='Operatőr'?opDefault(p):r;
const CREW_ROLES=['Projektvezető','Értékesítő','Helyszíni értékesítő','Operatőr','Kreatív operatőr','Statív operatőr','Interjú operatőr','Vágó','Fotós','Drónpilóta','Hangtechnikus','Fénytechnikus','Vizuáltechnikus','Képkeverő / streaming','Sofőr / rakodó','Key Account Manager','Szereplő'];   // az ajánlói jutalék nem szerep: a projektnél opcióként adható meg
const CREW_TYPES=['Belsős','Állandó külsős','Bérszámfejtett (munkaviszony / megbízás)'],CREW_EMP=CREW_TYPES[2];   /* az „Alkalmi freelancer” kikerült (2026-12-13): az „Állandó külsős” lett belőle */
const crewType=c=>{const t=String(c&&c.type||'');return isEmployee(c)?CREW_EMP:t==='Alkalmi freelancer'?'Állandó külsős':CREW_TYPES.includes(t)?t:'Belsős';};
const isEmployee=c=>/^(Alkalmazott|Bérszámfejtett)/.test(String(c&&c.type||''));   // bejelentett munkaviszony: munkabér – nincs díjösszesítő, számla
const CREW_SKILLS=['Statív','Gimbal','Előadásvágás','Kreatív vágás','Werk','Saját kamera','Eszközbérlés'];
const PRIO_LABEL={1:'Elsődleges',2:'Másodlagos',3:'Tartalék'};
const INV_CATS=['Kamera','Objektív','Hang','Fény','Drón','Képkeverés / stream','GoPro / akciókamera','Gimbal / állvány','Akku / powerbank / táp','Adathordozó','Laptop / tablet / telefon','Monitor / nyomtató','Kocsi / szállítás','Kábel','Egyéb'];
/* eszközkategóriák: a beépítettek + a leltárban már használt egyedi kategóriák (az ügyvezető / termelési vezető vihet fel újat); az „Egyéb” mindig a végén */
function invCats(){const base=INV_CATS.filter(c=>c!=='Egyéb'),seen=new Set(INV_CATS),x=[];(S.inventory||[]).forEach(i=>{const c=String(i&&i.category||'').trim();if(c&&!seen.has(c)){seen.add(c);x.push(c);}});return base.concat(x.sort((a,b)=>a.localeCompare(b,'hu')),['Egyéb']);}
const CONDITIONS={ok:'Üzemképes',javitas:'Javításra vár',szerviz:'Szervizben',selejt:'Selejtezett'};
const DELIVERABLES=[
  {k:'int_sarok',label:'Interjúsarok videók',w:.20,max:15,g:'int'},
  {k:'interju',label:'Kiállítói videók (imázsfilm)',w:.30,max:8,g:'int'},
  {k:'int_resztvevo',label:'Interjú',w:.10,max:15,g:'int'},
  {k:'aftermovie',label:'Aftermovie',w:.33,max:3},
  {k:'short60',label:'Short videó (40–60 mp)',w:.09,max:15},
  {k:'short30',label:'Short videó (30–40 mp)',w:.08,max:15},
  {k:'short15',label:'Short videó (15–20 mp)',w:.07,max:15}];
const EXTRAS=[
  {k:'x_vago',label:'Vágó a helyszínen',role:'Vágó'},
  {k:'x_dron',label:'Drónos felvételek',role:'Drónpilóta',base:true},
  {k:'x_timelapse',label:'Timelapse (GoPro)',base:true},
  {k:'x_pov',label:'POV felvétel (GoPro)',base:true},
  {k:'x_foto',label:'Fotós a helyszínen',role:'Fotós',base:true},
  {k:'x_nyersVetel',label:'Nyersanyag átadása',pct:'nyersVetel'},
  {k:'x_nyersTarolas',label:'Nyersanyag tárolása 5 évig',pct:'nyersTarolas'},
  {k:'x_rush',label:'Villámgyors kézbesítés',pct:'rush'}];
const REC_CAMS=[
  {k:'er_total',label:'Teljes alakos kamera szög',sub:'Alap színpadi plán'},
  {k:'er_close',label:'Közeli kamera szög',sub:'Arc és mimika'},
  {k:'er_creative',label:'Kreatív kamera',sub:'Mozgó, hangulati képek'},
  {k:'er_crowd',label:'Közönség kamera',sub:'Hangulat és reakciók'},
  {k:'er_slides',label:'Diák rögzítése / kivetítése',sub:'Tiszta jel a projektorról'}];
/* Élő kép: kivetítés és streaming külön választható; mindkettőhöz képkeverő kell (termenként). */
const REC_LIVE=[
  {k:'er_stream',label:'Élő kivetítés LED falra vagy projektorra',role:'Képkeverő / streaming'},
  {k:'t_kepkeveres',label:'Streaming',role:'Képkeverő / streaming'}];
const CAM_COUNTS=[{k:'er_total_n',flag:'er_total',label:'Teljes alakos kamerák',max:10,min:1},{k:'er_close_n',flag:'er_close',label:'Közeli kamerák',max:10,min:1},{k:'er_creative_n',flag:'er_creative',label:'Kreatív kamerák',max:10,min:1}];   // kameraszög darabszáma
const camN=(p,flag)=>p[flag]?Math.max(1,num(p[flag+'_n'])||1):0;
/* Előadásrögzítés termenként: minden teremnek saját neve, kamerái és szakemberei (beosztás kulcsa: <teremId>_<kamera>) */
const ROOM_CAMS=REC_CAMS.filter(c=>c.k!=='er_creative'),ROOM_CNT={er_total:1,er_close:4};   // közeliből több kamera is lehet ugyanazzal az operatőrrel   // egy kameraszöghöz egy kamera tartozik
/* Kameraszögeknél a darabszám helyett a konkrét kamerák (leltárból): r[<k>_eq] = [eszközId, …], a hossza a darabszám */
const ROOM_EQ={er_total:1,er_close:1,er_crowd:1,er_slides:1};   // a diák rögzítéséhez / kivetítéséhez is eszköz kell (képkeverő, laptop, monitor)
function roomEq(r,k){const n=num(r&&r[k]),a=Array.isArray(r&&r[k+'_eq'])?r[k+'_eq'].slice(0,n):[];while(a.length<n)a.push('');return a;}
function roomLens(r,k){const n=num(r&&r[k]),a=Array.isArray(r&&r[k+'_lens'])?r[k+'_lens'].slice(0,n):[];while(a.length<n)a.push('');return a;}
/* Szenzorméret: Full Frame (ff) vagy Crop (APS-C / Super 35). Crop objektív nem való Full Frame vázra. */
const FMT_LBL={ff:'Full Frame',crop:'Crop'};
const invFmt=it=>it&&(it.format==='ff'||it.format==='crop')?it.format:'';
const lensFits=(cam,lens)=>!(invFmt(cam)==='ff'&&invFmt(lens)==='crop');
const lensItems=()=>(S.inventory||[]).filter(it=>/^Objektív/i.test(it.category||'')&&it.condition!=='selejt').sort((a,b)=>String(a.name).localeCompare(String(b.name),'hu'));
const slideItems=()=>(S.inventory||[]).filter(it=>/^(Képkeverés|Laptop|Monitor)/i.test(it.category||'')&&it.condition!=='selejt').sort((a,b)=>String(a.category).localeCompare(String(b.category),'hu')||String(a.name).localeCompare(String(b.name),'hu'));
const camItems=()=>(S.inventory||[]).filter(it=>/^(Kamera|GoPro)/i.test(it.category||'')&&it.condition!=='selejt').sort((a,b)=>String(a.name).localeCompare(String(b.name),'hu'));
function recRoomsOf(p){if(!p)return [];if(Array.isArray(p.recRooms)&&p.recRooms.length){const keep=S._roomKeep||{};p.recRooms.forEach(r=>Object.keys(ROOM_EQ).forEach(k=>{if(num(r[k])>(ROOM_CNT[k]||1))r[k]=ROOM_CNT[k]||1;}));   // régebbi, több kamerás szögeknél is csak egy kamera
    return p.recRooms.filter((r,i)=>i===0||keep[r.id]||String(r.name||'').trim()||roomCams(r).length);}   // üres, névtelen pót-terem nem marad meg (csak amit most adtál hozzá)
  const r={id:'r1',name:''};ROOM_CAMS.forEach(c=>{r[c.k]=p[c.k]?(ROOM_CNT[c.k]?camN(p,c.k):1):0;});return [r];}   // alapból egy terem (régi projektnél a meglévő kamerákkal); továbbiak az „Új terem” gombbal
const roomName=(r,i)=>String(r&&r.name||'').trim()||(i+1)+'. Helyszín';   // név nélkül: „1. Helyszín”
const roomCams=r=>ROOM_CAMS.filter(c=>num(r[c.k])>0);
/* Előfoglalás: a projekt egy még nem szerződött lehetőséghez kötve (tárgyalás alatt) */
const preDealOf=p=>p&&p.preDeal?(S.deals||[]).find(d=>d.id===p.preDeal)||null:null;
const isTent=p=>{if(!p||!p.preDeal||['atadva','lemondva'].includes(p.status))return false;const d=preDealOf(p);return d?!['nyert','elveszett'].includes(d.stage):!!(p.preStage||p.tent);};
/* Eszközt igénylő helyszíni szerep: ha nincs nála eszköz, jelezzük (kamera, drón, fotó, technika) */
const FIELD_ROLES=['Operatőr','Kreatív operatőr','Statív operatőr','Interjú operatőr','Fotós','Drónpilóta','Hangtechnikus','Fénytechnikus','Vizuáltechnikus','Képkeverő / streaming'];   // terepi szerepkörök: fent a Terepi feladatoknál kell feladatot kapniuk
const GEAR_ROLES=['Operatőr','Kreatív operatőr','Statív operatőr','Interjú operatőr','Fotós','Drónpilóta','Fénytechnikus','Képkeverő / streaming'];
function gearNeed(p,cid){if(!p||!cid||editOnly(p))return '';const rl=(p.crew||[]).filter(a=>a.crewId===cid&&GEAR_ROLES.includes(a.role)).map(a=>a.role);if(!rl.length)return '';
  if((p.equipment||[]).some(e=>e.crewId===cid)||(p.rentals||[]).some(r=>r.crewId===cid))return '';return rl.map(r=>r.toLowerCase()).join(', ')+': nincs eszköz';}
const roomVidCams=r=>ROOM_CAMS.filter(c=>c.k!=='er_slides'&&num(r[c.k])>0);   /* videót rögzítő kameraszögek (a diák nem videófelvétel) */
const recPostNeed=p=>postN(p)>0||num(p.er_summary)>0||num(p.er_clips)>0;   /* előadásokból készülő utómunka */
const roomOps=r=>roomCams(r).length?1:0;
const camOwner=(p,rid,k,j)=>fieldOwners(p,rid+'_'+k)[0]||(slotOwners(p,rid+'_op')||[])[0]||'';   /* ha egy kameraszögnek saját operatőre van (pl. az eszközt kézzel neki adták), az övé */   // a kamera gazdája: a 2.+ közelinél a saját operatőre, egyébként a terem operatőre   // egy operatőr egy termet visz, akárhány kamera van
/* Egy beosztás-kulcs gazdái; a terem operatőreinél (<teremId>_op) a korábbi kameránkénti és régi (összesített) beosztások is számítanak */
function slotOwners(p,k){const m=/^(r[a-z0-9]+)_op$/.exec(k);if(!m)return fieldOwners(p,k);
  let ids=fieldOwners(p,k).concat(...ROOM_CAMS.map(c=>fieldOwners(p,m[1]+'_'+c.k)));
  const R=recRoomsOf(p);if(R[0]&&R[0].id===m[1]&&!(Array.isArray(p.recRooms)&&p.recRooms.length))ids=ids.concat(...ROOM_CAMS.map(c=>fieldOwners(p,c.k)));
  return [...new Set(ids)];}
function slotKeys(p,k){const m=/^(r[a-z0-9]+)_op$/.exec(k);if(!m)return ['f_'+k];const R=recRoomsOf(p),first=R[0]&&R[0].id===m[1];
  return ['f_'+k].concat(ROOM_CAMS.map(c=>'f_'+m[1]+'_'+c.k),first?ROOM_CAMS.map(c=>'f_'+c.k):[]);}
function roomsPatch(rooms){const ch={recRooms:rooms,er_rooms:rooms.filter(r=>roomCams(r).length).length};
  ROOM_CAMS.forEach(c=>{const mx=Math.max(0,...rooms.map(r=>num(r[c.k])));ch[c.k]=mx>0;if(ROOM_CNT[c.k])ch[c.k+'_n']=mx>0?mx:1;});return ch;}
const REC_COUNTS=[{k:'er_post_n',label:'Helyszínek előadásainak utómunkája',max:10,min:0},{k:'er_summary',label:'Rövid összefoglaló videó az előadás anyagából',max:10,min:0},{k:'er_clips',label:'Kivágások (40–60 mp short videók)',max:20,min:0},{k:'er_subs',label:'Feliratozás (videónként)',max:10,min:0},{k:'er_rooms',label:'Rögzített helyszínek száma',max:10,min:0}];
const FOTO_COUNT={k:'x_foto_n',label:'Fotós a helyszínen',max:10,min:0};
const postN=p=>num(p.er_post_n)||(p.er_post?1:0),fotoN=p=>num(p.x_foto_n)||(p.x_foto?1:0);   // régi adatnál a pipa = 1
/* Léptetős tartalommezők: a hozzájuk tartozó pipát is beállítjuk (a régi háttér a pipát menti). */
function stepPatch(d,k,n){if(k==='er_post_n')return {er_post_n:n,er_post:n>0};if(k==='x_foto_n')return Object.assign({x_foto_n:n,x_foto:n>0},n>0?(num(d&&d.foto_db)>0?{}:{foto_db:200}):{foto_db:0});   // fotózással automatikusan jár a fotók utómunkája (200 kép), fotózás nélkül nincs   // fotózás nélkül nincs fotó-utómunka
  if((k==='er_clips'||k==='er_subs'||k==='er_summary')&&n>0)return {[k]:n,er_post:true,er_post_n:Math.max(1,postN(d))};
  if(k==='int_sarok'&&n>0&&!(d&&d.i_sarok))return {[k]:n,i_sarok:true};
  if(k==='aftermovie'&&n>0&&!(d&&d.er_creative))return {[k]:n,er_creative:true};   // aftermovie-hoz kreatív kamera kell a helyszínen (Ervin, 2026-11-30)   // interjúsarok videóhoz a helyszínen interjúsarok-felvétel kell (Ervin, 2026-11-30)
  return {[k]:n};}
const hasRec=p=>REC_CAMS.some(c=>p[c.k])||REC_LIVE.some(c=>p[c.k]);
/* Terepi interjúforgatás (Interjúk / imázsfilmek videózása) */
const INT_FLAGS=[
  {k:'i_sarok',label:'Interjúsarok',sub:'Fix beállítás, fény és hang a helyszínen'},
  {k:'i_stand',label:'Interjúztatás a standnál',sub:'Kiállítók megszólaltatása a saját standjuknál'}];
/* Vágói munkák: a megrendelt utómunka tételei (kulcs, megnevezés, darab) */
/* Helyszínek előadásainak utómunkája: 2+ helyszínnél helyszínenként külön feladat (kulcs: er_post_n_r1, er_post_n_r2 …) */
const erSplit=p=>{const n=postN(p);return n>1?Math.min(n,20):0;},erKey=i=>'er_post_n_r'+i,erKeys=p=>Array.from({length:erSplit(p)},(_,i)=>erKey(i+1));
const erExpand=(p,l)=>{const sp=erSplit(p);if(sp&&l.includes('er_post_n'))return l.filter(k=>k!=='er_post_n').concat(erKeys(p).filter(k=>!l.includes(k)));if(!sp&&l.some(k=>/^er_post_n_r\d+$/.test(k)))return l.filter(k=>!/^er_post_n_r\d+$/.test(k)).concat(l.includes('er_post_n')?[]:['er_post_n']);return l.filter(k=>!/^er_post_n_r(\d+)$/.test(k)||Number(k.slice(11))<=sp);};
const vidTaskKey=(p,v)=>v&&v.k==='er_post_n'&&erSplit(p)?erKey(Number(String(v.id).split('-').pop())||1):v&&v.k;
/* a gazdátlan utómunka megnevezése: a fotók utómunkája nem „videó”, és nem vágóhoz kerül */
function freePostTxt(free){const ph=free.filter(t=>t.k==='foto_db').length>0,v=free.filter(t=>t.k!=='foto_db').length;
  return v&&ph?`${v} videó és a fotók utómunkája még nincs utómunkáshoz rendelve`:ph?'A fotók utómunkája még nincs senkihez rendelve':`${v} videó még nincs vágóhoz rendelve`;}
function postTasks(p){const t=[];if(!p)return t;
  if(p.er_post&&!num(p.er_post_n))t.push({k:'er_post_n',label:'Helyszínek előadásainak utómunkája',n:1});
  REC_COUNTS.filter(it=>it.k!=='er_rooms'&&num(p[it.k])>0).forEach(it=>{if(it.k==='er_post_n'&&erSplit(p)){const RR=recRoomsOf(p);for(let i=1;i<=erSplit(p);i++)t.push({k:erKey(i),label:(RR[i-1]?roomName(RR[i-1],i-1):i+'. helyszín')+' előadásainak utómunkája',n:1});return;}t.push({k:it.k,label:it.label,n:num(p[it.k])});});   /* több helyszínnél helyszínenként külön kiosztható */
  DELIVERABLES.forEach(it=>{const n=num(p[it.k]);if(n>0)t.push({k:it.k,label:it.label,n});});
  if(num(p.foto_db)>0&&fotoN(p)>0)t.push({k:'foto_db',label:'Fotók utómunkája',n:num(p.foto_db)});   // fotózás nélkül nincs fotó-utómunka
  return t;}
/** Vágói naptárba csak tényleges videó-utómunka kerüljön: a fotózás és a fotók leadása külön átadási feladat. */
function hasVideoCutWork(p){
  if(!p||p.status==='lemondva')return false;
  if(editOnly(p))return true;
  if(postTasks(p).some(t=>t.k!=='foto_db'))return true;
  return (Array.isArray(p.videos)?p.videos:[]).some(v=>v.k!=='foto'&&
    (v.st!=='vagasra'||v.link||(v.cm||[]).length||(v.vers||[]).length||v.fb||v.rvAt||v.okAt));
}
const editTasksOf=p=>{let o=p&&p.editTasks;if(typeof o==='string')try{o=o?JSON.parse(o):{};}catch(e){o={};}return o&&typeof o==='object'&&!Array.isArray(o)?o:{};};
/* a fotók utómunkája alapból a kiválasztott (első) fotósé, amíg kézzel senkihez nincs rendelve */
const fotoAuto=p=>{if(!p||!(num(p.foto_db)>0&&fotoN(p)>0))return '';const et=editTasksOf(p),on=new Set((p.crew||[]).map(a=>a.crewId));
  if(Object.keys(et).some(id=>on.has(id)&&Array.isArray(et[id])&&et[id].includes('foto_db')))return '';const f=(p.crew||[]).find(a=>a.role==='Fotós');return f?f.crewId:'';};
const cutterIds=p=>{const v=(p&&p.crew||[]).filter(a=>a.role==='Vágó').map(a=>a.crewId),et=editTasksOf(p),on=new Set((p&&p.crew||[]).map(a=>a.crewId));   // utómunkások: a vágók, és a fotók utómunkáját kapó fotós
  return [...new Set(v.concat(Object.keys(et).filter(id=>on.has(id)&&Array.isArray(et[id])&&et[id].includes('foto_db'))).concat(fotoAuto(p)||[]))];};
/* Ki melyik munkát vágja: ha senkihez nincs semmi rendelve és egy vágó van, minden az övé */
const postKeysOf=l=>(Array.isArray(l)?l:[]).filter(k=>!/^[fv]_/.test(k));   // f_: terepi feladat, v_: egyetlen videó (kártya) kiosztása   // az f_ kezdetű kulcsok a terepi feladatok kiosztásai (ugyanabban a mezőben)
function fieldOwners(p,k){const et=editTasksOf(p),on=new Set([p.lead].concat((p.crew||[]).map(a=>a.crewId)).filter(Boolean));return Object.keys(et).filter(id=>on.has(id)&&Array.isArray(et[id])&&et[id].includes('f_'+k));}
function taskKeysOf(p,cid){if(!(p&&(p.lead===cid||(p.crew||[]).some(a=>a.crewId===cid))))return [];   // aki már nincs a projekten (régi, bennmaradt kiosztás), annak nincs feladata
  const et0=editTasksOf(p),et={};Object.keys(et0).forEach(id=>{if(Array.isArray(et0[id])&&postKeysOf(et0[id]).length)et[id]=erExpand(p,postKeysOf(et0[id]));});const cut=cutterIds(p),any=cut.some(id=>Array.isArray(et[id]));
  const fa=fotoAuto(p),ex=fa===cid?['foto_db']:[],cutV=cut.filter(id=>id!==fa||(p.crew||[]).some(a=>a.crewId===id&&a.role==='Vágó'));
  if(!any)return (cutV.length===1&&cutV[0]===cid?postTasks(p).filter(t=>t.k!=='foto_db').map(t=>t.k):[]).concat(ex);   // a fotók utómunkája sosem a vágóé (csak ha ő a fotós is)
  const before=cut.slice(0,cut.indexOf(cid));   // egy videót csak egy vágó vághat: ha (régi adatban) többnél is szerepel, az elsőé
  const fo=(p.crew||[]).some(a=>a.crewId===cid&&a.role==='Fotós');   // fotók utómunkája csak fotósé
  return (et[cid]||[]).filter(k=>(k!=='foto_db'||fo)&&!before.some(o=>(et[o]||[]).includes(k))).concat(ex);}
function taskOwners(p,k){return cutterIds(p).filter(id=>taskKeysOf(p,id).includes(k));}
/* ===== Vágó kártyánként (Ervin, 2026-12-02) =====
   A fajta (pl. short60) kiosztása az alapértelmezés; egy-egy kártya (videó) saját vágót kaphat: editTasks[vágó] ∋ 'v_short60_2'.
   Az előadások utómunkája helyszínenként (er_post_n_rN) már eleve kártyánkénti. */
const UNIT_KINDS=['int_sarok','interju','int_resztvevo','aftermovie','short60','short30','short15','er_summary','er_clips'];
const unitKey=(k,i)=>'v_'+k+'_'+i;
const unitN=(p,k)=>k==='er_post_n'?postN(p):num(p&&p[k]);
function unitOv(p,k,i){const et=editTasksOf(p),key=unitKey(k,i),vg=new Set((p&&p.crew||[]).filter(a=>a.role==='Vágó').map(a=>a.crewId));return Object.keys(et).find(id=>vg.has(id)&&Array.isArray(et[id])&&et[id].includes(key))||'';}
function unitOwner(p,k,i){if(k==='er_post_n')return taskOwners(p,erSplit(p)?erKey(i):'er_post_n')[0]||'';return unitOv(p,k,i)||taskOwners(p,k)[0]||'';}
/* ki készíti a fajta darabjait: [{id, n}] (n: hány darabot) – üres id: még senkié */
function unitSplit(p,k){const n=unitN(p,k),m=new Map();for(let i=1;i<=n;i++){const o=unitOwner(p,k,i);m.set(o,(m.get(o)||0)+1);}return [...m].map(([id,c])=>({id,n:c}));}
const unitIsKind=k=>UNIT_KINDS.includes(k);
/* egy munkatárs utómunkái darabszámmal (a kártyánkénti kiosztással együtt) */
function myPostTasks(p,cid){const mine=taskKeysOf(p,cid);return postTasks(p).map(t=>{if(unitIsKind(t.k)){const x=unitSplit(p,t.k).find(z=>z.id===cid);return x?Object.assign({},t,{n:x.n}):null;}return mine.includes(t.k)?t:null;}).filter(Boolean);}
/* a még senkihez nem rendelt utómunka (darabszámmal) */
function freePostTasks(p){return postTasks(p).map(t=>{if(unitIsKind(t.k)){const x=unitSplit(p,t.k).find(z=>!z.id);return x?Object.assign({},t,{n:x.n}):null;}return taskOwners(p,t.k).length?null:t;}).filter(Boolean);}
/* a fajta összes készítője (alapértelmezett + kártyánkénti) */
function postOwnersOf(p,k){return unitIsKind(k)?unitSplit(p,k).map(z=>z.id).filter(Boolean):taskOwners(p,k);}
const TECH=[
  {k:'t_vizual',label:'Vizuáltechnika',role:'Vizuáltechnikus'},
  {k:'t_hang',label:'Hangtechnika',role:'Hangtechnikus'},
  {k:'t_feny',label:'Fénytechnika',role:'Fénytechnikus'}];
const USER_ROLES={admin:'Ügyvezető',editor:'Termelési vezető',crew:'Szakember',sales:'Értékesítő'};
const roleLabel=r=>USER_ROLES[r]||r;
const TOKEN_KEY='lumos_pm_token_v1';

/* ===== Állapot ===== */
const $=id=>document.getElementById(id);
const VIEW=$('view');
const S={me:null,projects:[],crew:[],inventory:[],links:{},loaded:false,loading:false,
  tab:'projektek',projectId:null,draft:null,dirty:false,saving:false,
  pf:{status:'mind',q:''},cf:{q:'',role:'',prio:'',view:(()=>{try{return localStorage.getItem('lumos_pm_crewview')||'cards';}catch(e){return 'cards';}})()},inf:{q:'',cat:'',cond:''},clf:{q:''},clients:[],
  addCrew:{person:'',role:''},addEq:{item:'',qty:1},users:null,log:null,lastLoad:0,
  cal:{month:todayISO().slice(0,7),mode:(()=>{try{return localStorage.getItem('lpm_cal_mode2')||'ido';}catch(e){return 'ido';}})(),kind:(()=>{try{return localStorage.getItem('lpm_cal_kind')||'';}catch(e){return '';}})(),events:{},ev2:{},loading:{},err:{}}};
let TOKEN='';
try{TOKEN=localStorage.getItem(TOKEN_KEY)||'';}catch(e){}

/* ===== Segédfüggvények ===== */
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nf=new Intl.NumberFormat('hu-HU');
const huf=n=>nf.format(Math.round(+n||0))+' Ft';
const num=v=>{const n=Number(v);return Number.isFinite(n)?n:0;};
const validISO=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s);
function todayISO(){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function toDate(iso){const [y,m,d]=iso.split('-').map(Number);return new Date(Date.UTC(y,m-1,d));}
function addDays(iso,n){const d=toDate(iso);d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);}
function diffDays(a,b){return Math.round((toDate(b)-toDate(a))/864e5);}
const F_SHORT=new Intl.DateTimeFormat('hu-HU',{month:'short',day:'numeric',timeZone:'UTC'});
const F_DAY=new Intl.DateTimeFormat('hu-HU',{month:'short',day:'numeric',weekday:'short',timeZone:'UTC'});
const F_FULL=new Intl.DateTimeFormat('hu-HU',{year:'numeric',month:'long',day:'numeric',weekday:'long',timeZone:'UTC'});
const F_MON=new Intl.DateTimeFormat('hu-HU',{month:'short',timeZone:'UTC'});
const F_WD=new Intl.DateTimeFormat('hu-HU',{weekday:'short',timeZone:'UTC'});
const fmtShort=iso=>validISO(iso)?F_SHORT.format(toDate(iso)):'—';
const fmtDay=iso=>validISO(iso)?F_DAY.format(toDate(iso)):'—';
function fmtRange(p){const r=pr(p);if(!r)return 'Nincs dátum';return r.start===r.end?fmtDay(r.start):fmtShort(r.start)+' – '+fmtShort(r.end);}
const crewById=id=>S.crew.find(c=>c.id===id);
const itemById=id=>S.inventory.find(i=>i.id===id);
const projById=id=>S.projects.find(p=>p.id===id);
const isOpen=p=>p.status!=='atadva'&&p.status!=='lemondva';
/* További napok (az első napon túl): [{d,s,e}]. Régi projektnél a dátumtartományból áll elő (a közbülső napok az első nap idejével). */
function daysOf(p){if(!p)return [];let L=p.days;if(typeof L==='string'){try{L=JSON.parse(L||'[]');}catch(e){L=[];}}if(Array.isArray(L)&&L.length)return L.filter(x=>x&&x.d).map(x=>({d:x.d,s:x.s||'',e:x.e||''}));
  if(!validISO(p.date)||!validISO(p.endDate)||p.endDate<=p.date)return [];const out=[];for(let d=addDays(p.date,1);d<=p.endDate&&out.length<20;d=addDays(d,1))out.push({d,s:d===p.endDate?(p.lastStartTime||p.startTime||''):(p.startTime||''),e:d===p.endDate?(p.lastEndTime||p.endTime||''):(p.endTime||'')});return out;}
function pr(p){if(!p||!validISO(p.date))return null;const end=validISO(p.endDate)&&p.endDate>=p.date?p.endDate:p.date;return {start:p.date,end};}
const overlap=(a,b)=>a&&b&&a.start<=b.end&&b.start<=a.end;
/* Időablak egynapos projektnél: érkezés + helyszíni munkaidő. Ha nincs érkezési idő, egész naposnak vesszük. */
function timeWin(p){const m=/^(\d{2}):(\d{2})$/.exec(p.startTime||'');if(!m)return null;const s=+m[1]*60+ +m[2];const x=/^(\d{2}):(\d{2})$/.exec(p.endTime||'');if(x){let e=+x[1]*60+ +x[2];if(e<=s)e+=1440;return {s,e};}return {s,e:s+Math.max(1,num(p.hours)||8)*60};}
/* Két projekt ütközik-e: átfedő napok, de ugyanazon a napon (mindkettő egynapos) a délelőtti és a délutáni munka nem ütközik. */
/* Ugyanaz a helyszín: a szakember egy nap több munkát is vállalhat ugyanott – nem ütközés, és helyszínváltás sincs */
const fold=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');   // ékezet nélküli kereséshez (á=a, ő=o …)
/* Rövid, olvasható projektlink: #p=ecommerce-expo-promo-shortok-d3f68107 – a régi (teljes azonosítós) linkek is működnek */
const projSlug=p=>String((p&&p.id)||'').slice(0,8);   // rövid projektlink: #p=d3f68107 (a régi, hosszabb linkek is működnek)
const HASH_P=/^#p=([A-Za-z0-9-]{8,120})$/;
/* iOS (iOS 26.2 hiba – elhomályosodó felső menü): menet közben nem írjuk át a címet; frissítéskor a betöltés elején egyszer visszaírjuk a megjegyzett helyet */
try{if((/iP(hone|ad|od)/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1))){const z=JSON.parse(sessionStorage.getItem('lpm_hash')||'null'),h=z&&z.h;   /* csak ha a cím azóta nem változott (egy levélből megnyitott új link elsőbbséget kap) */
  if(z&&(location.hash||'')===(z.base||'')&&h!==(location.hash||'')&&(!h||/^#[pt]=[\w-]+$/.test(h)))history.replaceState(null,'',location.pathname+location.search+(h||''));}}catch(e){}
window.__INV=((/[#&]inv=([\w-]+)/.exec(location.hash||''))||[])[1]||'';   // meghívó levél linkje – még mielőtt a fülváltás átírja a címet
{const m=/^#p=([A-Za-z0-9-]{8,120})&v=([^&#]{1,120})$/.exec(location.hash||'');if(m){try{let vd=m[2];try{vd=decodeURIComponent(vd);}catch(_){}const j=JSON.stringify({pid:m[1],vid:vd,t:Date.now()});localStorage.setItem('lpm_hash_vid',j);sessionStorage.setItem('lpm_hash_vid',j);history.replaceState(null,'',location.pathname+location.search+'#p='+m[1]);}catch(e){}}}   /* levélből: #p=projekt&v=videó → a projekt, és rajta a videó a hozzászólásokkal */
function projFromHash(x){x=String(x||'');if(!x)return null;const p0=(S.projects||[]).find(p=>p.id===x);if(p0)return p0;x=x.toLowerCase();return (S.projects||[]).find(p=>{const k=String(p.id).slice(0,8).toLowerCase();return k.length===8&&(x===k||x.endsWith('-'+k));})||null;}
const fhas=(hay,q)=>fold(hay).includes(fold(q));
const venueKey=v=>String(v||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
/* Ugyanaz a helyszín, akkor is, ha másképp van beírva (pl. „Europa Event Center, Hárshegyi út 5-7, 1021” = „Europa Congress Center, Hárshegyi út, 1021 Budapest”):
   egyező szöveg, vagy egyező irányítószám + utcanév, vagy egyező első tag (helyszín neve) */
function venueSig(v){const k=venueKey(v),zip=(k.match(/\b(\d{4})\b/)||[])[1]||'',st=(k.match(/([a-z]+)\s+(?:ut|utca|u|krt|korut|ter|sor|fasor|setany|rakpart)\b/)||[])[1]||'',first=venueKey(String(v||'').split(',')[0]);return {k,zip,st,first};}
const evKey=p=>{const n=String(p&&p.name||''),i=n.lastIndexOf(' – ');return venueKey(i>=0?n.slice(i+3):n);};   // „Synlab – Vegan Summit 2026” → „vegan summit 2026”
function sameVenue(p,q){const e1=evKey(p),e2=evKey(q);if(e1.length>=6&&e1===e2&&(String(p.name).includes(' – ')||String(q.name).includes(' – ')))return true;   // ugyanannak a rendezvénynek a videói
  const a=venueSig(p&&p.venue),b=venueSig(q&&q.venue);if(!a.k||!b.k)return false;if(a.k===b.k)return true;
  if(a.zip&&a.zip===b.zip&&a.st&&a.st===b.st)return true;return a.first.length>=6&&a.first===b.first;}
function clash(p,q){
  if(!p||!q)return false;if(p.id&&p.id===q.id)return true;
  const a=pr(p),b=pr(q);if(!overlap(a,b))return false;
  if(a.start===a.end&&b.start===b.end){const x=timeWin(p),y=timeWin(q);if(x&&y)return x.s<y.e&&y.s<x.e;}
  return true;
}
const byStart=(a,b)=>(pr(a)?.start||'9999').localeCompare(pr(b)?.start||'9999');
function noDefDue(p){const c=String(p&&p.createdAt||'');return !c||c.slice(0,10)>='2026-11-12';}   // az ennél újabb projekteknél nincs automatikus (másnapi) vágási határidő – kézzel kell megadni
function defaultDue(p){const r=pr(p);if(!r)return null;return addDays(r.end,1);}   // alapból a forgatás utáni nap
/* Van-e átadandó anyag: kreatív tartalom, fotó, drón/GoPro felvétel, nyersanyag, vagy előadás-utómunka / kivágás / felirat.
   Csak helyszíni munkánál (pl. élő stream, utómunka nélküli rögzítés) nincs átadási határidő. Egyedi határidő mindig számít. */
function needsDelivery(p){
  if(!p)return false;if(editOnly(p))return true;if(validISO(p.dueAt))return true;
  if(DELIVERABLES.some(it=>num(p[it.k])>0))return true;
  if(num(p.foto_db)>0||p.x_foto)return true;
  if(['x_dron','x_timelapse','x_pov','x_nyersVetel','er_post'].some(k=>p[k]))return true;
  return num(p.er_clips)>0||num(p.er_subs)>0||num(p.er_summary)>0;
}
function dueDate(p){if(editOnly(p))return validISO(p.date)?p.date:null;if(validISO(p.dueAt))return p.dueAt;return needsDelivery(p)&&!noDefDue(p)?defaultDue(p):null;}   // egyedi határidő felülírja az alapértelmezettet
function crewIds(p){return new Set([p.lead,...(p.crew||[]).map(c=>c.crewId)].filter(Boolean));}
/* A helyszínen lévők: a távolról vezető projektvezető (ha nincs más szerepe a projekten) nem ütközik más munkával */
const remoteLead=p=>!!(p&&p.leadRemote&&p.lead&&(p.crew||[]).filter(c=>c.crewId===p.lead).every(c=>POST_ROLES.includes(c.role)&&!(c.role==='Vágó'&&onsiteCut(p,p.lead))));   // remote projektvezető: nincs a helyszínen (legfeljebb otthonról vág) – nem ütközik más projekttel
/* Helyszíni vágó személyenként: akinél a „Vágó a helyszínen” feladat van (régi adatnál a projekt szintű jelölő) */
function onsiteCut(p,id){const o=fieldOwners(p,'x_vago');return o.length?o.includes(id):!!p.editOnsite;}
function onSiteIds(p){if(editOnly(p))return new Set();const s=crewIds(p);if(remoteLead(p))s.delete(p.lead);[...s].forEach(id=>{if(isPostOnly(p,id)&&!onsiteCut(p,id)&&!(feeSales(p,id)&&(p.equipment||[]).some(e=>e.crewId===id)))s.delete(id);});/* eszközzel kiküldött értékesítő a helyszínen van */return s;}   // a vágó otthonról dolgozik, kivéve ha helyszíni vágó
const eqUnassigned=(p,id)=>(p.equipment||[]).filter(e=>e.itemId===id&&!e.crewId).reduce((s,e)=>s+num(e.qty),0);   // a projekten lévő, senkihez nem rendelt darab: emberhez rendelhető (nem foglal újat)
const eqQty=(p,id)=>(p.equipment||[]).filter(e=>e.itemId===id).reduce((s,e)=>s+num(e.qty),0);
const eqCount=p=>(p.equipment||[]).reduce((s,e)=>s+num(e.qty),0);
const clone=x=>JSON.parse(JSON.stringify(x));
const ro=()=>!S.me||S.me.role==='crew';
const isAdmin=()=>S.me&&S.me.role==='admin';
const isSales=()=>!!S.me&&S.me.role==='sales';
const projUnlocked=p=>!!(p&&p.status==='atadva'&&isAdmin()&&typeof unlockGet==='function'&&unlockGet(p.id));   // felnyitott Kész projekt: a lépés marad „Kész”, de az adatok szerkeszthetők (Ervin, 2026-12-02)
const projClosed=p=>!!p&&p.status==='atadva'&&!projUnlocked(p);
const projLocked=()=>!!(S.tab==='projektek'&&S.draft&&projClosed(S.draft));   // lezárt projekt: semmi sem módosítható (a pénzügyek sem) – az ügyvezető felnyithatja
const D=()=>ro()||projLocked()?' disabled':'';
function uuid(){try{if(crypto.randomUUID)return crypto.randomUUID();}catch(e){}return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const r=Math.random()*16|0;return (c==='x'?r:(r&3|8)).toString(16);});}
function initials(n){const p=String(n||'?').trim().split(/\s+/);return ((p[0]||'?')[0]+(p.length>1?p[p.length-1][0]:'')).toUpperCase();}
function hue(s){let h=0;for(const ch of String(s))h=(h*31+ch.charCodeAt(0))%360;return h;}
function avatar(c){const n=c?c.name:'?';return `<span class="av" style="background:hsl(${hue(n)} 42% 38%)" aria-hidden="true">${esc(initials(n))}</span>`;}
const empty=t=>`<p class="empty">${t}</p>`;
const driveUrl=id=>'https://drive.google.com/drive/folders/'+encodeURIComponent(id);

/* ===== Létszámigény (árak nélkül: a Projekttervező nem fér hozzá az árakhoz) ===== */
function calc(p){
  const hours=Math.min(16,Math.max(1,num(p.hours)||8));
  const units=DELIVERABLES.reduce((s,it)=>s+num(p[it.k])*it.w,0);
  const ops=units>=3?4:units>=2?3:units>=1?2:units>0?1:0;   // ha nem kérnek videót, operatőr sem kell
  return {ops,hours};
}
function staffing(p){
  const c=calc(p),need={'Operatőr':c.ops};
  EXTRAS.forEach(e=>{if(e.role&&p[e.k])need[e.role]=(need[e.role]||0)+(e.k==='x_foto'?Math.max(1,fotoN(p)):1);});
  TECH.forEach(t=>{if(t.role&&p[t.k])need[t.role]=Math.max(need[t.role]||0,1);});
  const rooms=Math.max(1,num(p.er_rooms)||1);
  REC_CAMS.concat(REC_LIVE).forEach(t=>{if(t.role&&p[t.k])need[t.role]=Math.max(need[t.role]||0,rooms);});
  {const RR=recRoomsOf(p),ops=RR.reduce((s,r)=>s+roomOps(r),0)+camN(p,'er_creative');   // helyszínenként egy operatőr, akárhány kamera   // termenként kamerásonként 1 operatőr
    if(ops)need['Operatőr']=Math.max(need['Operatőr']||0,ops);}
  if(hasVideoPost(p))need['Vágó']=Math.max(need['Vágó']||0,1);   // bármilyen videós utómunkához vágó kell
  if(editOnly(p)){Object.keys(need).forEach(k=>{if(k!=='Vágó')delete need[k];});need['Vágó']=Math.max(need['Vágó']||0,1);}   // videóvágás: csak vágó (és projektvezető) kell, helyszíni stáb nem
  const have={};if(p.lead)have['Projektvezető']=1;
  (p.crew||[]).forEach(a=>{const r=OP_SUB.includes(a.role)?'Operatőr':a.role;have[r]=(have[r]||0)+1;});   // az operatőr-altípusok is operatőrnek számítanak
  need['Projektvezető']=1;   // projektvezető mindig kell, egyszemélyes stábnál is
  const order=['Projektvezető'].concat(Object.keys(need).filter(r=>r!=='Projektvezető'));
  return order.filter(r=>r in need&&need[r]>0).map(r=>({role:r,need:need[r],have:have[r]||0}));
}
/* A projektlistában a szerkesztés alatt álló vázlatot használjuk, hogy az ütközések azonnal látszódjanak. */
function allProjects(){if(!S.draft)return S.projects;return S.projects.map(p=>p.id===S.draft.id?S.draft:p);}
function liveProjects(){const T=todayISO();return allProjects().filter(p=>p.status!=='lemondva'&&p.status!=='atadva'&&pr(p)&&pr(p).end>=T);}
/* Utazási tartalék: azonos napon, egymás után következő munkák között ennyi perc kell (utazás + esetleges késés). */
const TRAVEL_BUFFER_MIN=60,TRAVEL_RED_MIN=30;   // 60 perc alatt figyelmeztetés, 30 perc alatt piros: ennyi idő alatt nem lehet helyszínt váltani
const hhmm=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
/* Két egynapos, azonos napi, nem átfedő munka közötti szünet percben (ha értelmezhető), különben null. */
function gapBetween(p,q){
  const a=pr(p),b=pr(q);if(!a||!b||a.start!==a.end||b.start!==b.end||a.start!==b.start)return null;
  const x=timeWin(p),y=timeWin(q);if(!x||!y||(x.s<y.e&&y.s<x.e))return null;
  return x.e<=y.s?{gap:y.s-x.e,first:p,second:q,end:x.e,start:y.s}:{gap:x.s-y.e,first:q,second:p,end:y.e,start:x.s};
}
function tightFor(personId,p){if(!pr(p)||!onSiteIds(p).has(personId))return [];/* aki ezen a projekten nincs a helyszínen (remote vezető, otthonról vágó), annak nincs helyszínváltása */return allProjects().filter(q=>q.id!==p.id&&q.status!=='lemondva'&&!sameVenue(p,q)&&onSiteIds(q).has(personId)).map(q=>gapBetween(p,q)).filter(g=>g&&g.gap<TRAVEL_BUFFER_MIN);}
const tightText=g=>g.gap<TRAVEL_RED_MIN?`Nincs idő a helyszínváltásra: ${esc(g.first.name||'projekt')} vége ${hhmm(g.end)}, ${esc(g.second.name||'projekt')} kezdete ${hhmm(g.start)} – csak ${g.gap} perc. Ennyi idő alatt nem lehet eljutni az egyik helyszínről a másikra, módosítsátok a beosztást vagy az időpontokat.`:`Szoros váltás: ${esc(g.first.name||'projekt')} vége ${hhmm(g.end)}, ${esc(g.second.name||'projekt')} kezdete ${hhmm(g.start)} – csak ${g.gap} perc. Győződjetek meg róla, hogy lesz elég idő eljutni az egyik helyszínről a másikra, és számoljatok esetleges csúszással is.`;
function busyFor(personId,p){const r=pr(p);if(!r||editOnly(p))return [];if(remoteLead(p)&&p.lead===personId)return [];if(isPostOnly(p,personId)&&!onsiteCut(p,personId))return [];return allProjects().filter(q=>q.id!==p.id&&q.status!=='lemondva'&&clash(p,q)&&!sameVenue(p,q)&&onSiteIds(q).has(personId));}
/* Egy időben futó másik projektekben lefoglalt darabszám. Ugyanaz a munkatárs ugyanazzal az eszközzel két egy időben futó projektben (pl. egy rendezvényen belül egy másik ügyfélnek is videózunk) = ugyanaz a fizikai eszköz, ezért ez nem számít foglaltnak.
   cid: annak a munkatársnak, akihez épp eszközt rendelünk, a másik projektben nála lévő darabok is választhatók. */
function eqQtyBy(q,itemId,cid){return (q.equipment||[]).filter(e=>e.itemId===itemId&&(e.crewId||'')===(cid||'')).reduce((s,e)=>s+num(e.qty),0);}
/* egy időben futó projektek együttes eszközigénye: munkatársanként a legnagyobb darabszám (nála ugyanaz az eszköz), a senkihez nem rendelteké összeadva */
function eqNeed(ps,itemId){const by={};let un=0;ps.forEach(q=>(q.equipment||[]).filter(e=>e.itemId===itemId).forEach(e=>{if(!e.crewId){un+=num(e.qty);return;}by[q.id+'|'+e.crewId]=(by[q.id+'|'+e.crewId]||0)+num(e.qty);}));const mx={};Object.keys(by).forEach(k=>{const c=k.split('|')[1];mx[c]=Math.max(mx[c]||0,by[k]);});return un+Object.values(mx).reduce((s,x)=>s+x,0);}
function usedElsewhere(itemId,p,cid){const r=pr(p);if(!r)return 0;const mine=c=>c?eqQtyBy(p,itemId,c):0;
  return allProjects().filter(q=>q.id!==p.id&&q.status!=='lemondva'&&clash(p,q)).reduce((s,q)=>{const holders=[...new Set((q.equipment||[]).filter(e=>e.itemId===itemId&&e.crewId).map(e=>e.crewId))];
    let used=eqQty(q,itemId);holders.forEach(h=>{const inQ=eqQtyBy(q,itemId,h),inP=eqQtyBy(p,itemId,h);used-=Math.min(inQ,inP);if(h===cid)used-=Math.max(0,inQ-inP);});return s+Math.max(0,used);},0);}
/* a forgatás előtti szakaszok: a hiányzó meghívó / beosztás itt is jelzendő (pl. ha a projekt már „Helyszíni munka”, de valakit utólag osztottak be vagy a meghívása megszűnt) */
const PRE_SHOOT=new Set(['tervezes','helyszin']);
/* Mi hiányzik még egy közelgő (30 napon belüli, tervezés alatti) projektből: projektvezető, szerepkörök, meghívók – a figyelmeztetésekhez és a listához */
function prepIssues(p){if(!p||ro()||isTent(p)||!PRE_SHOOT.has(p.status||'tervezes'))return null;const r=pr(p),T=todayISO();if(!r||r.start<T)return null;const left=diffDays(T,r.start);if(left>30)return null;
  const nm=id=>huFirst((crewById(id)||{}).name||'?'),items=[];
  if(!p.lead)items.push('nincs projektvezető');
  staffing(p).filter(x=>x.role!=='Projektvezető'&&x.have<x.need).forEach(x=>items.push(`${x.role.toLowerCase()}: ${x.have}/${x.need}`));
  const ids=[...new Set([p.lead].concat((p.crew||[]).map(a=>a.crewId)).filter(Boolean))],inv=p.invites||{},G={none:[],unsent:[],wait:[],no:[]};
  ids.forEach(id=>{const iv=inv[id];if(!iv)G.none.push(id);else if(iv.st==='no')G.no.push(id);else if(iv.st==='invited'||iv.pre)(iv.at&&!iv.pre?G.wait:G.unsent).push(id);});
  if(G.none.length)items.push('nincs meghívva: '+G.none.map(nm).join(', '));
  if(G.unsent.length)items.push('meghívó nincs kiküldve: '+G.unsent.map(nm).join(', '));
  if(G.wait.length)items.push('nem válaszolt: '+G.wait.map(nm).join(', '));
  if(G.no.length)items.push('visszautasította: '+G.no.map(nm).join(', '));
  return items.length?{left,items}:null;}
function computeIssues(){if(typeof ro==='function'&&ro())return [];   /* csak a vezetőknek – a szakember mások ügyeit nem láthatja */
  const T=todayISO(),out=[],live=liveProjects();
  for(let i=0;i<live.length;i++)for(let j=i+1;j<live.length;j++){
    const a=live[i],b=live[j];if(!clash(a,b)||sameVenue(a,b))continue;
    const B=onSiteIds(b);
    for(const id of onSiteIds(a))if(B.has(id)){const c=crewById(id);
      out.push({level:'bad',text:`${c?c.name:'Egy munkatárs'} egyszerre két projektre van beosztva (${fmtShort(pr(a).start>pr(b).start?pr(a).start:pr(b).start)}).`,pids:[a.id,b.id]});}
  }
  for(let i=0;i<live.length;i++)for(let j=i+1;j<live.length;j++){
    if(sameVenue(live[i],live[j]))continue;const g=gapBetween(live[i],live[j]);if(!g||g.gap>=TRAVEL_BUFFER_MIN)continue;
    const B=onSiteIds(live[j]);const names=[...onSiteIds(live[i])].filter(id=>B.has(id)).map(id=>(crewById(id)||{}).name).filter(Boolean);
    if(names.length&&g.gap<TRAVEL_RED_MIN)out.push({level:'bad',text:`${names.join(', ')}: nincs idő a helyszínváltásra ${fmtShort(pr(g.first).start)} – ${g.first.name} vége ${hhmm(g.end)}, ${g.second.name} kezdete ${hhmm(g.start)} (csak ${g.gap} perc). Ennyi idő alatt nem lehet eljutni az egyik helyszínről a másikra, módosítsátok a beosztást vagy az időpontokat.`,pids:[live[i].id,live[j].id]});
    else if(names.length)out.push({level:'warn',text:`${names.join(', ')}: szoros váltás ${fmtShort(pr(g.first).start)} – ${g.first.name} vége ${hhmm(g.end)}, ${g.second.name} kezdete ${hhmm(g.start)} (csak ${g.gap} perc). Győződjetek meg róla, hogy lesz elég idő eljutni az egyik helyszínről a másikra, és számoljatok esetleges csúszással is.`,pids:[live[i].id,live[j].id]});
  }
  /* szabály: minden stábtagnak legyen e-mail-címe (meghívó, nyersanyag-levél, csatolt fájlok) – akik a futó projekteken dolgoznak és nincs címük */
  if((S.crew||[]).some(c=>'email' in c))/* csak ha a stáb e-mail-címei betöltődtek (különben mindenkit hiányzónak látnánk) */{const seen=new Set();allProjects().filter(p=>p.status!=='lemondva'&&p.status!=='atadva').forEach(p=>(p.crew||[]).forEach(a=>{const c=crewById(a.crewId);if(!c||seen.has(c.id)||/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(c.email||'').trim()))return;seen.add(c.id);
    out.push({level:'bad',text:`✉️ ${c.name}: nincs e-mail-címe a Stáb listában – nem kap meghívót, nyersanyag-levelet és nem nyithatja meg a csatolt fájlokat. Add meg a Források → Stáb résznél.`,pids:allProjects().filter(q=>q.status!=='lemondva'&&q.status!=='atadva'&&(q.crew||[]).some(x=>x.crewId===c.id)).map(q=>q.id)});}));}
  /* a forgatás már lezajlott, de a projekt még a Helyszíni munkánál áll: a nyersanyag nincs feltöltve – a vágó nem tudja elkezdeni a munkát (piros) */
  allProjects().filter(p=>p.status==='helyszin').forEach(p=>{try{if(typeof rawPending!=='function'||!rawPending(p))return;const r=pr(p),end=r&&(r.end||r.start);if(!end||end>=T)return;const n=diffDays(end,T),eds=typeof rawEditors==='function'?rawEditors(p).map(c=>huFirst(String(c.name||''))).filter(Boolean):[];
    out.push({level:'bad',text:`🚨 ${p.name||'Névtelen projekt'}: a forgatás óta ${n} napja nincs feltöltve a nyersanyag – ${eds.length?eds.join(', ')+' nem tudja':'a vágó nem tudja'} elkezdeni a vágást.`,pids:[p.id],...(typeof isAdmin==='function'&&(isAdmin()||(S.me&&S.me.role==='editor'))&&!ro()?{act2:{action:'raw-none',label:'Nem kell nyersanyag',data:{pid:p.id}}}:{})});}catch(e){}});
  /* előfoglalás (tárgyalás alatt) csendes; a felszerelési figyelmeztetések csak 30 nappal a rendezvény előtt */
  const liveOps=live.filter(p=>!isTent(p)),liveEq=liveOps.filter(p=>diffDays(T,pr(p).start)<30);
  /* előadások utómunkája rögzítés nélkül: nincs miből vágni */
  liveEq.forEach(p=>{if(postN(p)>0&&!hasRec(p))out.push({level:'warn',text:`${p.name||'Névtelen projekt'}: az előadások utómunkája ki van választva, de az előadásrögzítés nincs. Jelöld be a Terepi feladatok → Előadásrögzítés résznél a kamerákat (vagy vedd ki az utómunkát, ha nem mi rögzítünk).`,pids:[p.id]});});
  /* előadásrögzítés: kamera az utómunkához, operatőr és eszköz minden kamerás helyszínhez */
  liveEq.forEach(p=>{if(!hasRec(p)&&!recRoomsOf(p).some(r=>roomCams(r).length))return;const RR=recRoomsOf(p),nm=(r,i)=>roomName(r,i),P=p.name||'Névtelen projekt';
    if(recPostNeed(p)){const noCam=RR.map((r,i)=>({r,i})).filter(x=>!roomVidCams(x.r).length);
      if(noCam.length)out.push({level:'warn',text:`🎙️ ${P}: az előadások utómunkájához felvétel kell, de ${noCam.map(x=>nm(x.r,x.i)).join(', ')} helyszínen nincs kamera kiválasztva (Terepi feladatok → Előadásrögzítés).`,pids:[p.id]});}
    const noOp=RR.map((r,i)=>({r,i})).filter(x=>roomCams(x.r).length&&!slotOwners(p,x.r.id+'_op').length);
    if(noOp.length)out.push({level:'warn',text:`🎥 ${P}: ${noOp.map(x=>nm(x.r,x.i)).join(', ')} – van kamera, de nincs operatőr, így az eszközök senki eszközlistáján nem szerepelnek.`,pids:[p.id]});
    const noEq=RR.map((r,i)=>({r,i,m:roomCams(r).filter(c=>ROOM_EQ[c.k]&&roomEq(r,c.k).some(id=>!id))})).filter(x=>x.m.length);
    if(noEq.length)out.push({level:'warn',text:`🎥 ${P}: nincs eszköz kiválasztva – ${noEq.map(x=>nm(x.r,x.i)+': '+x.m.map(c=>c.label.toLowerCase()).join(', ')).join('; ')}. Válassz eszközt, vagy töröld a felesleges sort.`,pids:[p.id]});});
  /* számlázás: a kiszámlázott nettó összeg eltér a (megemelt) projekt értékétől */
  if(isAdmin()&&typeof billInfo==='function'&&S.fin&&S.fin.invoices)S.projects.forEach(p=>{if(p.status==='lemondva'||!pr(p)||pr(p).start<addDays(todayISO(),-400))return;try{const g=billInfo(p).gap;if(g)out.push({level:'warn',text:`🧾 ${p.name||'Névtelen projekt'}: ${g>0?'kiszámlázatlan '+huf(g):'túlszámlázva '+huf(-g)} nettó – a számlák összege eltér a projekt értékétől.`,pids:[p.id]});}catch(e){}});
  /* eszközt igénylő szerep eszköz nélkül (kreatív kamera, drón, fotó, technika) */
  if(!ro())liveEq.forEach(p=>{const ids=[...new Set((p.crew||[]).map(a=>a.crewId))].filter(id=>gearNeed(p,id));
    if(ids.length)out.push({level:'warn',text:`🎒 ${p.name||'Névtelen projekt'}: nincs eszköz – ${ids.map(id=>((crewById(id)||{}).name||'?')+' ('+(p.crew||[]).filter(a=>a.crewId===id&&GEAR_ROLES.includes(a.role)).map(a=>a.role.toLowerCase()).join(', ')+')').join('; ')}.`,pids:[p.id]});});
  /* olyan szerepkör, amihez nincs kiválasztott szolgáltatás */
  if(!ro())liveEq.forEach(p=>{if(editOnly(p))return;const roomCam=recRoomsOf(p).some(r=>roomVidCams(r).length)||REC_CAMS.some(c=>c.k!=='er_creative'&&p[c.k]);
    const has={'Kreatív operatőr':camN(p,'er_creative')>0||!!p.er_creative,'Interjú operatőr':INT_FLAGS.some(c=>p[c.k]),'Statív operatőr':roomCam};
    const bad=(p.crew||[]).filter(a=>a.role in has&&!has[a.role]);
    if(bad.length)out.push({level:'warn',text:`👥 ${p.name||'Névtelen projekt'}: ${bad.map(a=>((crewById(a.crewId)||{}).name||'Valaki')+' – '+a.role.toLowerCase()).join(', ')}, de ehhez nincs kiválasztott szolgáltatás. Jelöld be a feladatot, vagy állítsd át a szerepkört.`,pids:[p.id]});});
  /* közelgő projekt (30 napon belül), ami még nincs készen: projektvezető, betöltetlen szerepkör, meghívók */
  if(!ro())liveOps.forEach(p=>{const pi=prepIssues(p);if(!pi)return;out.push({level:pi.left<=14?'bad':'warn',prep:1,text:`⏰ ${p.name||'Névtelen projekt'} – ${pi.left===0?'ma':pi.left===1?'holnap':pi.left+' nap múlva'}, még nincs kész: ${pi.items.join('; ')}.`,pids:[p.id]});});
  /* távolabbi projekt (30 napon túl): ha már kiküldtük a meghívót, és valaki még nem válaszolt, azt is jelezzük (a teljes készültséget csak 30 napon belül) */
  if(!ro())liveOps.forEach(p=>{if(!p||isTent(p)||(p.status||'tervezes')!=='tervezes')return;const r=pr(p),T=todayISO();if(!r||r.start<T)return;const left=diffDays(T,r.start);if(left<=30)return;
    const inv=p.invites||{},ids=[...new Set([p.lead].concat((p.crew||[]).map(a=>a.crewId)).filter(Boolean))],w=ids.filter(id=>{const iv=inv[id];return iv&&iv.st==='invited'&&iv.at&&!iv.pre;}),no=ids.filter(id=>(inv[id]||{}).st==='no');
    if(!w.length&&!no.length)return;const nm=id=>huFirst((crewById(id)||{}).name||'?'),it=[];if(w.length)it.push('nem válaszolt: '+w.map(nm).join(', '));if(no.length)it.push('visszautasította: '+no.map(nm).join(', '));
    out.push({level:'warn',prep:1,text:`✉️ ${p.name||'Névtelen projekt'} – ${fmtDay(r.start)}: ${it.join('; ')}.`,pids:[p.id]});});
  /* Google-értékelés: 7 napja kértük, nem értékelt → egy emlékeztető javasolt (csak ügyvezető, a videótábla ⭐ Értékelés oszlopából küldhető) */
  /* belső ellenőrzésre váró videók: érthetően, egy kattintással megnyitható (a fül piros száma ezt számolja) – Ervin, 2026-11-29 */
  if(typeof revWaitN==='function')S.projects.forEach(p=>{if(!revWaitN(p))return;(p.videos||[]).filter(v=>v.st==='ellen').forEach(v=>{const ed=v.editor&&typeof crewById==='function'?crewById(v.editor):null;
    const du=dueDate(p),dl=du?diffDays(todayISO(),du):99,hot=dl<=2;   /* 2 napon belül a leadási határidő: piros (Ervin, 2026-11-30) */
    const vn=String(v.name||'Videó').replace(/\s*\([^)]*\)/g,'').replace(/\s+/g,' ').trim()||'Videó';   /* a kártya címe maga az értesítés: „Kampányfilm · Belső ellenőrzésre vár · Kata”, alatta kisebben a projekt (Ervin, 2026-12-09) */
    out.push({level:hot?'bad':'warn',title:`🔍 ${vn} · Belső ellenőrzésre vár${ed&&ed.name?' · '+ed.name.split(' ').slice(-1)[0]:''}`,text:hot?`A leadási határidő ${dl<0?'lejárt ('+fmtDay(du)+')':dl===0?'ma van':dl===1?'holnap':'2 nap múlva'}!`:'',pids:[p.id],rev:1,act:{action:'vid-view',label:'▶️ Megnézem',data:{pid:p.id,vid:v.id}}});});});
  if(isAdmin()&&typeof rvState==='function')S.projects.forEach(p=>{try{if(rvState(p)==='remind')out.push({level:'warn',text:`${diffDays(String(p.reviewAt).slice(0,10),todayISO())} napja kértünk Google-értékelést, még nem írt.`,pids:[p.id],rv:1,act:{action:'rv-send',label:'✉️ Emlékeztető küldése',data:{pid:p.id,rem:'1'}},act2:{action:'rv-skip',label:'Nem kell',data:{pid:p.id}}});}catch(e){}});
  /* felelős nélküli eszköz: minden eszköznek valakinél kell lennie */
  if(!ro())liveEq.forEach(p=>{const ids=new Set(crewIds(p));const n=(p.equipment||[]).filter(e=>!e.crewId||!ids.has(e.crewId)).length+(p.rentals||[]).filter(r=>!r.crewId).length;
    if(n)out.push({level:'warn',text:`🧰 ${p.name||'Névtelen projekt'}: ${n} eszköz nincs senkihez rendelve – húzd egy munkatárs kártyájára (vagy töröld).`,pids:[p.id]});});
  const seen=new Set();
  for(const it of S.inventory){
    const users=live.filter(p=>eqQty(p,it.id)>0);
    for(const p of users){
      const ov=users.filter(q=>clash(p,q));
      const need=eqNeed(ov,it.id);   /* ugyanannál a munkatársnál több egy idejű projektben: egy eszköz */
      if(need>num(it.qty)){const key=it.id+':'+ov.map(q=>q.id).sort().join(',');if(seen.has(key))continue;seen.add(key);
        out.push({level:'bad',text:`${it.name}: ${need} db kellene egyszerre, de csak ${num(it.qty)} db van.`,pids:ov.map(q=>q.id)});}
    }
    if(it.condition&&it.condition!=='ok'&&users.length)out.push({level:'warn',text:`${it.name} állapota: ${CONDITIONS[it.condition]||it.condition}, de be van osztva.`,pids:users.map(q=>q.id)});
  }
  if(!ro())for(const p of liveOps){if(['atadva','lemondva'].includes(p.status)||postTasks(p).length)continue;const cut=[...new Set((p.crew||[]).filter(a=>a.role==='Vágó').map(a=>a.crewId))];   // vágó van, vágnivaló nincs
    if(cut.length)out.push({level:'warn',text:`✂️ ${cut.map(id=>(crewById(id)||{}).name||'A vágó').join(', ')} vágóként be van osztva, de nincs kiválasztva vágnivaló (Utómunka).`,pids:[p.id]});}
  if(!ro())for(const p of liveOps){if(diffDays(T,pr(p).start)>=30||!cutterIds(p).length)continue;const free=freePostTasks(p);   // van vágó, de egyes videók gazdátlanok
    if(free.length)out.push({level:'warn',text:free.every(t=>t.k==='foto_db')?`📷 ${freePostTxt(free)}.`:`✂️ ${freePostTxt(free)}: ${free.map(t=>t.label).join(', ')}.`,pids:[p.id]});}
  if(!ro()&&typeof crewFinalOn==='function'&&crewFinalOn())for(const p of liveOps){if(['atadva','lemondva'].includes(p.status))continue;const r=pr(p);if(!r||r.end<T)continue;const left=diffDays(T,r.start);if(left>=30)continue;   // stáb nincs véglegesítve (a projektlista piros címkéjével azonos feltétel)
    const st=crewFinalState(p);if(st==='ok')continue;
    out.push({level:left<14?'bad':'warn',text:`👥 ${st==='changed'?'A stáb a véglegesítés óta módosult – véglegesítsd újra':'A stáb nincs véglegesítve'}${left<=0?' – a rendezvény már elkezdődött!':` (${left===1?'holnap kezdődik':'még '+left+' nap a rendezvényig'})`}.`,pids:[p.id]});}
  if(!ro())for(const p of liveOps){const miss=staffing(p).filter(s=>s.have<s.need);
    if(miss.length)out.push({level:'warn',text:`Hiányzó stáb: ${miss.map(m=>(m.need-m.have)+' '+m.role.toLowerCase()).join(', ')}.`,pids:[p.id]});}
  for(const p of allProjects().filter(p=>(p.status==='leadva'||p.status==='jovahagyas')&&validISO(p.leadvaAt))){const n=diffDays(p.leadvaAt,T);   // leadott videók: sürgető figyelmeztetés, ha az ügyfél egy hete nem hagyta jóvá
    if(n>=7)out.push({level:'bad',text:`${n>=14?'🚨 ':''}A videók ${n} napja leadva, az ügyfél még nem hagyta jóvá.`,pids:[p.id]});}
  for(const p of allProjects().filter(isOpen)){const r=pr(p);if(!r||r.end>=T||!dueDate(p)||p.status==='leadva'||p.status==='jovahagyas')continue;const left=diffDays(T,dueDate(p));   // leadott videóknál nincs lejárt határidő
    if(left<0)out.push({level:'bad',text:`Az átadási határidő ${-left} napja lejárt (${fmtShort(dueDate(p))}).`,pids:[p.id]});}
  if(isAdmin())for(const p of allProjects().filter(isOpen)){const m=[];if(p.projectValue==null||p.projectValue==='')m.push('büdzsé (a projekt értéke)');if(budgetFt(p)==null&&!isFree(p))m.push('termelői keret');   // a nem fizetős projekt (0 Ft) érvényes   // csak az ügyvezető látja
    if(m.length)out.push({level:'warn',text:`💰 Még nincs megadva: ${m.join(' és ')}.`,pids:[p.id]});}
  /* a rendezvény előtti utolsó 14 napban minden projektre szóló figyelmeztetés piros (sürgős) */
  out.forEach(i=>{if(i.level!=='warn'||!(i.pids||[]).length)return;const soon=i.pids.some(id=>{const q=projById(id),r=q&&pr(q);if(!r||['atadva','lemondva'].includes(q.status))return false;const d=diffDays(T,r.start);return d>=0&&d<=14;});if(soon){i.level='bad';i.urgent=1;}});
  return out.sort((a,b)=>(a.level==='bad'?0:1)-(b.level==='bad'?0:1));
}

/* ===== Szerverhívások ===== */
const API_URL=String(window.LUMOS_API_URL||'').trim();
/* Átmeneti hiba (pl. épp frissül a háttér, megszakadt a kapcsolat, túlterhelés): a hívás magától újrapróbálkozik, így a mentés nem vész el */
const GS_TRANSIENT=/Nincs kapcsolat a szerverrel|nem a várt választ|Service (?:invoked too many times|unavailable|Spreadsheets)|Script function not found|timed? ?out|Túl sok|Lock|zárolás|try again|Internal error|Server error|HTTP 5\d\d|Exceeded maximum execution|Address unavailable/i;
/* Sebességmérés (2026-11-26): minden kérés teljes ideje ezen az eszközön (hálózat + Google + háttér) és a háttér saját mérése (pf).
   Műveletenként összesítve (localStorage, 7 nap) – az ügyvezető a Beállítások → Sebesség alatt látja. */
const PERF_KEY='lpm_perf_v1';let PERF_MEM=null,PERF_T=0;
function perfLoad(){if(PERF_MEM)return PERF_MEM;try{const o=JSON.parse(localStorage.getItem(PERF_KEY)||'null');PERF_MEM=o&&o.at&&Date.now()-o.at<7*864e5?o:{at:Date.now(),ops:{},last:[]};}catch(e){PERF_MEM={at:Date.now(),ops:{},last:[]};}return PERF_MEM;}
function perfRec(op,ms,pf,bad){const P=perfLoad(),r=P.ops[op]||(P.ops[op]=[0,0,0,0,0,0]);ms=Math.round(ms);   // [db, összidő, háttéridő, adatbázis, max, hiba]
  r[0]++;r[1]+=ms;r[2]+=pf&&pf.ms||0;r[3]+=pf&&pf.db||0;r[4]=Math.max(r[4],ms);if(bad)r[5]++;
  P.last.unshift({op,ms,s:pf&&pf.ms||0,db:pf&&pf.db||0,n:pf&&pf.dbN||0,ld:pf&&pf.load||0,lk:pf&&pf.lock||0,at:Date.now()});if(P.last.length>40)P.last.length=40;
  clearTimeout(PERF_T);PERF_T=setTimeout(()=>{try{localStorage.setItem(PERF_KEY,JSON.stringify(P));}catch(e){}},1500);}
/* Gyors út (2026-11-26): a kérés először a saját szerverünkre (Vercel, közvetlenül a Neon mellett) megy – ~0,2–0,5 mp a 3–4 mp helyett.
   Ha a művelet Google-szolgáltatást igényel (levél, naptár, Drive…), a gyors út semmit nem ír, és jelzi: ilyenkor az Apps Script végzi, mint eddig.
   Kikapcsolható: localStorage lpm_fast = '0'. Ismétlődő szerverhibánál a munkamenetre magától kikapcsol. */
const FAST_DENY=/^(timeoff\w+|clientLink|push\w+|viesLookup|bellState|clientMailGet|calendarEvents|settingsData|googleLogin|logout|setViewAs|viewBoot|\w*Upload\w*|vidUp\w+|pnUp\w+|clientUp\w+|pcloud\w+|rec(Up\w+|List|Process|ApplyNext|Del|Audio)|rawUp\w+|gemini\w*|openai\w*|reviewSend|\w*Preview|syncCalendar|szSync|salesSyncNow|navSync|crewDocsImport|hubspot\w*|gbp\w*|sendEquipmentList|crewInvite|finalizeCrew|szPdf|szRemind\w*|contractPdf)$/;
let FAST_BAD=0;const FAST_SKIP={};
function fastOn(){try{if(localStorage.getItem('lpm_fast')==='0')return false;}catch(e){}return FAST_BAD<3&&location.protocol==='https:';}
async function gsFast(name,body){const t0=performance.now();let res,j=null;
  try{res=await fetch('/api/fast',{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body,keepalive:body.length<60000});}
  catch(e){return {net:true};}   // a kérés el sem jutott (vagy megszakadt): a hívó dönti el, mehet-e az Apps Scripthez
  if(!res.ok){FAST_BAD++;return {fallback:true};}
  try{j=await res.json();}catch(e){FAST_BAD++;return {fallback:true};}
  if(!j||j.fallback){try{perfRec(name+' ↪',performance.now()-t0,null,false);}catch(_){}if(j&&j.gas&&READ_RE.test(name))FAST_SKIP[name]=(FAST_SKIP[name]||0)+1;return {fallback:true,why:j&&j.why};}   /* olvasás, amely kétszer is a Google-ra szorult: ebben a munkamenetben egyből oda megy (nincs fölösleges kör) */
  FAST_BAD=0;delete FAST_SKIP[name];try{perfRec(name,performance.now()-t0,j.pf,!j.ok);}catch(_){}
  return {j};}
async function gs(fn,...args){const rid=fn==='rpc'&&args[3]?String(args[3]):'',waits=rid?[1500,3000,5000,8000,12000,15000,20000,25000]:[1500,4000,8000];   /* azonosítós írás: a háttér ugyanazt legfeljebb egyszer futtatja le, így hálózati hiba / „még fut” után is biztonságosan újraküldhető (kb. 1,5 percig) */
  if(fn==='rpc'&&fastOn()&&!FAST_DENY.test(String(args[1]||''))&&(FAST_SKIP[String(args[1]||'')]||0)<2){const name=String(args[1]||''),f=await gsFast(name,JSON.stringify({fn,args}));
    if(f.j){if(f.j.pf&&f.j.pf.jobs)setTimeout(()=>{gsOnce('jobsRun').catch(()=>{});},50);   /* sorba tett levél / szinkron: az Apps Script most rögtön elküldi (a háttérben) */
      if(!f.j.ok)throw new Error(f.j.error||'Ismeretlen hiba.');return f.j.data;}
    if(f.net&&!READ_RE.test(name)&&!rid)throw new Error('Nincs kapcsolat a szerverrel. Ellenőrizd az internetet, és próbáld újra.');}   /* íráskor bizonytalan hálózati hibánál azonosító nélkül nem küldjük el másodszor; azonosítóval igen (a háttér kiszűri, ha már lefutott) */
  for(let i=0;;i++){try{return await gsOnce(fn,...args);}
    catch(e){const m=String((e&&e.message)||e),nm=fn==='rpc'?String(args[1]||''):'';
      /* írást csak akkor küldünk újra, ha a szerver biztosan NEM hajtotta végre (zárolás / túlterhelés elutasítás). Kapcsolati hiba, időtúllépés után
         nem: a művelet (pl. az ügyfélnek szóló levél) lehet, hogy már lefutott – 2026-12-02: az újrapróbálások miatt 9 azonos levél ment ki */
      const retry=(e&&e.srvBusy)||/^RID_RUN/.test(m)||(GS_TRANSIENT.test(m)&&(fn!=='rpc'||READ_RE.test(nm)||!!rid||/Lock|zárolás|Túl sok|Service invoked too many times/i.test(m)));
      if(/^RID_RUN/.test(m)&&i>=waits.length){const e2=new Error('CONFLICT_DB: A művelet még fut a háttérben – frissítettem az adatokat, pár másodperc múlva nézd meg az eredményt.');throw e2;}
      if(i>=waits.length||!retry)throw e;await new Promise(r=>setTimeout(r,waits[i]));}}}
async function gsOnce(fn,...args){
  if(!API_URL)throw new Error('Az app még nincs összekötve az Apps Script háttérrel.');
  const body=JSON.stringify({fn,args}),pt0=performance.now();
  /* Írás SOHA nem megy GET-tel (2026-12-12: egy kattintásra KÉT számla – E-LUMOS-2026-27/28 – készült): a GET-et a böngésző és a Google szervere
     ismételhetőnek tekinti, hálózati döccenésnél / lassú válasznál magától újraküldi, így a háttér kétszer futott le. A POST-ot nem ismétlik.
     GET csak az olvasásokhoz marad (gyorsabb), és ha arra nem a kérésre érkezik válasz, POST-tal próbáljuk – olvasásnál ez veszélytelen. */
  const isRead=fn==='rpc'&&READ_RE.test(String(args[1]||''));
  const modes=isRead&&body.length<6000?['get','post']:['post'];
  let j=null,netErr=false,srvBusy=false;
  for(const mode of modes){
    /* időkorlát: telefonon (alvás / háttérbe tétel) egy kérés válasz nélkül „beragadhat” – ilyenkor az app sosem frissülne. 90 mp után hibának vesszük. */
    const ac=typeof AbortController==='function'?new AbortController():null,tm=ac?setTimeout(()=>{try{ac.abort();}catch(_){}},90000):0;
    try{
      const res=mode==='get'
        ?await fetch(API_URL+(API_URL.indexOf('?')>=0?'&':'?')+'p='+encodeURIComponent(body),{redirect:'follow',keepalive:body.length<8000,signal:ac?ac.signal:undefined})
        :await fetch(API_URL,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body,redirect:'follow',keepalive:body.length<60000,signal:ac?ac.signal:undefined});   // keepalive: frissítés/bezárás közben is végigmegy a mentés
      let tx='';try{tx=await res.text();j=JSON.parse(tx);}catch(pe){j=null;if(res&&performance.now()-pt0<6000){srvBusy=true;}throw pe;}netErr=false;
    }catch(e){j=null;netErr=true;break;}
    finally{if(tm)clearTimeout(tm);}
    if(j&&j.ok&&!('data' in j))continue; /* nem a kérésre érkezett válasz: próbáljuk a másik módon */
    break;
  }
  if(srvBusy&&!j){const e=new Error('A szerver épp nem válaszolt rendesen (pl. frissítés közben) – próbáld újra pár másodperc múlva.');e.srvBusy=true;throw e;}   /* gyors, nem JSON válasz: a háttér el sem indult (pl. telepítés alatt) – biztonságosan újrapróbálható, íráskor is */
  if(netErr||!j)throw new Error('Nincs kapcsolat a szerverrel. Ellenőrizd az internetet, és próbáld újra.');
  try{perfRec(fn==='rpc'?String(args[1]||''):fn,performance.now()-pt0,j.pf,!j.ok);}catch(_){}
  if(!j.ok)throw new Error(j.error||'Ismeretlen hiba.');
  if(!('data' in j))throw new Error('A szerver nem a várt választ adta. Töltsd újra az oldalt, és próbáld újra.');
  return j.data;
}
/* Névelő a kiejtés szerint („a” / „az”; Ervin, 2026-12-12: „a zárójeles z gyagyi – az app határozza meg”): magánhangzó; számnál 1 (egy), 5 (öt), 1000 (ezer)… → az;
   betűszónál a betű neve (F, L, M, N, R, S, X, Y → „az”, pl. az MTV). fixArt: a szövegben minden „a(z)”-t lecserél (HTML-címkén, nyitó idézőjelen átlát). */
const huArt=w=>{const t=String(w||'').replace(/^[\s"'„“”‚‘’«»(\[]+/,'');if(!t)return 'a';const num=/^\d[\d\s. ]*/.exec(t);
  if(num){const ds=num[0].replace(/[\s. ]/g,''),n=ds.length,c=ds[0];if(c==='5')return 'az';if(c!=='1')return 'a';return (n===1||n===4||n===7||n===10)?'az':'a';}
  const w0=(/^[A-Za-zÀ-ž]+/.exec(t)||[''])[0];if(w0.length>=2&&w0===w0.toUpperCase()&&!/[AÁEÉIÍOÓÖŐUÚÜŰ]/.test(w0.slice(1)))return /^[AÁEÉIÍOÓÖŐUÚÜŰFLMNRSXY]/.test(w0)?'az':'a';
  return /^[aáeéiíoóöőuúüű]/i.test(t)?'az':'a';};
const fixArt=t=>String(t==null?'':t).replace(/(^|[^0-9A-Za-zÀ-ž])([Aa])\(z\)(\s+)((?:<[^>]*>|[„"'(«»“‚‘]|\s)*)([^\s<]+)/g,(m,pre,a,sp,mid,w)=>{if(/^[\[{]/.test(w))return m;   /* helyőrző ([számlaszám], {projekt}): a kitöltés után dől el */const r=huArt(w);return pre+(a==='A'?r[0].toUpperCase()+r.slice(1):r)+sp+mid+w;});
/* kérésazonosító (ismétlésbiztos íráshoz) – véletlen, egyedi */
function newRid(){let r='';try{const a=new Uint32Array(3);crypto.getRandomValues(a);r=[...a].map(x=>x.toString(36)).join('');}catch(e){r=Math.random().toString(36).slice(2)+Math.random().toString(36).slice(2);}return 'r'+Date.now().toString(36)+'-'+r;}
const FIN_MUT_RE=/^(bill(Save|Upload)|fw(Save|Delete)|clientDoc(Delete|Upload)|fin(?!Data$)[A-Z]\w*|sz(Invoice|Link|Unlink|Sync|Manual|LinkBatch|SetKind|BankSet|DocSet)|tig(Create|Save|Send)|inc\w*|exp\w*|loan\w*)$/;
const READ_RE=/^(recAudio|pcLinkPw|vidAutoPreview|mentionList|perfStats|pcloudProjLink|vidUpChunk|vidUpStart|vidUpPrep|vidUpOrphans|pnUpChunk|pnUpStart|recUpChunk|recUpStart|recList|vidShareFiles|emailCheck|contractPdf|gbpList|companyIndex|hsClientLinks|ctTplList|clientInvoices|inviteStatus|crewAddress|crewContractTpl|inviteCancelInfo|viewBoot|hsActivity|contractTpl|bootstrap|finData|calendarEvents|dataVer|dbPing|geoSearch|getLog|settingsData|szPdf|szSearch|szPeek|lookupTaxpayer|hubspot(?!ContactLink)\w*|changesList|projectHistory|\w*Preview|mySignature|crewDocGet|clientDocs|clientFolder|deliverRecipients|cancelRecipients|navInvoices|tigReplies|paySentHtml|arkPricesGet|projSales|setViewAs|logout|whoAmI)$/;   /* CSAK olvasó (és ismételhető) műveletek: GET-tel is mehetnek, és hiba esetén magától újrapróbálható. Írás nem lehet itt (2026-12-12: a rawNotify – ügyfélnek szóló levél –, a projSalesComm, a hubspotContactLink és a feltöltések lezárása / törlése innen kikerült) */
const BG_RE=/^(szSync|salesSyncNow|crewDocsImport|navSync|syncCalendar|ntfMine|bellState|pushSub|pushUnsub|pushTest)$/;   /* + a csengő / értesítési beállítások / push-feliratkozás (2026-12-05): nem projektadat – belépéskor a lassú bellState (Apps Script) miatt a friss adat 8–10 mp-ig várt */   // háttér-szinkronok: nem tartják vissza a betöltést
/* ===== AZONNALI MÓDOSÍTÁSOK, VISSZAUGRÁS NÉLKÜL (2026-11-21) =====
   A regisztrált műveletek (állapotváltások) azonnal látszanak, és egy helyi „függő” listába kerülnek (localStorage – oldalfrissítést is túlél).
   Amíg a szerver nem erősítette meg, MINDEN beérkező adatra (betöltés, gyorsítótár, más műveletek válasza) újra rávezetjük őket → nincs visszaugrás.
   Siker: kikerül a listából. Hiba: kikerül, az adatok frissülnek (a valós állapot látszik) és hibaüzenet jön. Oldalfrissítés után a még
   meg nem erősített, ismételhető műveleteket újraküldjük (a szerver ezeknél ismétlésbiztos), a többit legfeljebb 3 percig vezetjük rá. */
const PEND_KEY='lpm_pend_v1',PEND_TTL=3*60*1000;
const vidPatch=(L,a)=>{(L||[]).forEach(p=>{if(!p||p.id!==a.projectId||!Array.isArray(p.videos))return;const v=p.videos.find(x=>x.id===a.id);if(!v)return;['st','name','link'].forEach(k=>{if(a[k]!==undefined)v[k]=a[k];});});};
const OPT={
  szDocSet:{replay:true,patch:(b,a)=>{const D=b.szDocs;if(D&&Array.isArray(D.open))D.open=D.open.filter(x=>x.id!==a.id);}},
  saveDeal:{replay:a=>!!a.id,patch:(b,a)=>{if(!a.id||!Array.isArray(b.deals))return;const d=b.deals.find(x=>x.id===a.id);if(d)Object.keys(a).forEach(k=>{if(k!=='updatedAt')d[k]=a[k];});}},
  setPayStatus:{replay:true,patch:(b,a)=>{const L=Array.isArray(b)?(b.length&&b[0]&&'invoicedAt' in b[0]?b:null):b.payStatus;if(!L||!/^(invoiced|paid)$/.test(a.field||''))return;
    (Array.isArray(a.crewIds)?a.crewIds:[a.crewId]).forEach(cid=>{const id=a.month+'|'+cid;let r=L.find(x=>x.id===id);if(!r){r={id,month:a.month,crewId:cid,invoicedAt:'',invoicedBy:'',paidAt:'',paidBy:''};L.push(r);}r[a.field+'At']=a.on?(a.date||new Date().toISOString().slice(0,10)):'';r[a.field+'By']=a.on?((S.me&&S.me.name)||''):'';});}},
  /* törlések: az elem azonnal eltűnik */
  deleteDeal:{replay:true,patch:(b,a)=>{if(Array.isArray(b.deals))b.deals=b.deals.filter(x=>x.id!==a.id);}},
  deleteItem:{replay:true,patch:(b,a)=>{if(Array.isArray(b.inventory))b.inventory=b.inventory.filter(x=>x.id!==a.id);}},
  deleteClient:{replay:true,patch:(b,a)=>{if(Array.isArray(b.clients))b.clients=b.clients.filter(x=>x.id!==a.id);}},
  deleteCrew:{replay:false,patch:(b,a)=>{if(Array.isArray(b.crew))b.crew=b.crew.filter(x=>x.id!==a.id);}},
  crewDocDelete:{replay:true,patch:(b,a)=>{if(Array.isArray(b.crewDocs))b.crewDocs=b.crewDocs.filter(x=>x.id!==a.id);}},
  finDelete:{replay:true,patch:(b,a)=>{if(a.table&&Array.isArray(b[a.table]))b[a.table]=b[a.table].filter(x=>x.id!==a.id);}},
  /* mentések meglévő elemre: az új értékek azonnal látszanak */
  saveClient:{replay:false,patch:(b,a)=>{if(!a.id||!Array.isArray(b.clients))return;const x=b.clients.find(y=>y.id===a.id);if(x)Object.keys(a).forEach(k=>{if(k!=='updatedAt')x[k]=a[k];});}},
  saveItem:{replay:false,patch:(b,a)=>{if(!a.id||!Array.isArray(b.inventory))return;const x=b.inventory.find(y=>y.id===a.id);if(x)Object.keys(a).forEach(k=>{if(k!=='updatedAt'&&k!=='value')x[k]=a[k];});}},
  saveCrew:{replay:false,patch:(b,a)=>{if(!a.id||!Array.isArray(b.crew))return;const x=b.crew.find(y=>y.id===a.id);if(x)Object.keys(a).forEach(k=>{if(k!=='updatedAt')x[k]=a[k];});}},
  finUpsert:{replay:a=>(a.rows||[a.row]).every(r=>r&&r.id),patch:(b,a)=>{const L=a.table&&b[a.table];if(!Array.isArray(L))return;(a.rows||[a.row]).forEach(r=>{if(!r||!r.id)return;const x=L.find(y=>y.id===r.id);if(x)Object.assign(x,r);});}},
  crewDocRename:{replay:true,patch:(b,a)=>{const x=(b.crewDocs||[]).find(y=>y.id===a.id);if(x)x.title=a.title;}},
  /* kapcsolók, állapotok */
  videoCmDone:{replay:true,patch:(b,a)=>{[].concat(b.projects||[],b.project?[b.project]:[]).forEach(p=>{if(!p||p.id!==a.projectId||!Array.isArray(p.videos))return;const v=p.videos.find(x=>x.id===a.id);if(!v)return;const dn=new Set(v.dn||[]);if(a.on)dn.add(a.key);else dn.delete(a.key);v.dn=[...dn];});}},
  szSetKind:{replay:true,patch:(b,a)=>{const x=(b.invoices||[]).find(y=>y.id===a.id);if(x)x.kind=a.kind;}},
  setUserDisabled:{replay:true,patch:(b,a)=>{const x=(b.users||[]).find(y=>y.id===a.id);if(x)x.disabled=a.disabled;}},
  saveCrewOrder:{replay:true,patch:(b,a)=>{if('crewOrder' in b&&Array.isArray(a.order))b.crewOrder=a.order.slice();}},
  /* foglalt napok (naptár „lakat”): a hozzáadott / törölt napok rávezetése – ismétlésbiztos */
  timeoffDays:{replay:true,patch:(b,a)=>{if(!Array.isArray(b.timeoff)||typeof toDaysOf!=='function')return;const cid=a.crewId||(S.me&&S.me.viewAs&&S.me.viewAs.crewId)||(S.me&&S.me.crewId)||'';if(!cid)return;
    const del=new Set(a.del||[]),runs=L=>{const R=[];L.slice().sort().forEach(d=>{const r=R[R.length-1];if(r&&addDays(r.to,1)===d)r.to=d;else R.push({from:d,to:d});});return R;};
    let L=b.timeoff;if(del.size)L=L.flatMap(o=>{if(o.crewId!==cid)return [o];const all=toDaysOf(o),rest=all.filter(d=>!del.has(d));if(rest.length===all.length)return [o];return runs(rest).map((r,k)=>Object.assign({},o,{id:k?o.id+'~'+r.from:o.id,from:r.from,to:r.to}));});
    const cov=new Set();L.forEach(o=>{if(o.crewId===cid)toDaysOf(o).forEach(d=>cov.add(d));});
    (a.add||[]).forEach(d=>{if(!cov.has(d)&&!del.has(d)){L=L.concat([{id:'tmp-'+d,crewId:cid,crewName:'',from:d,to:d,half:'',kind:'egyeb',note:''}]);cov.add(d);}});b.timeoff=L;}},
  timeoffDelete:{replay:true,patch:(b,a)=>{if(Array.isArray(b.timeoff))b.timeoff=b.timeoff.filter(x=>x.id!==a.id);}},
  /* belső átnézésre küldés: gyors frissítés után se ugorjon vissza (a szerver 3 percen belül ugyanazt a küldést nem ismétli meg, ezért újraküldhető) – Ervin, 2026-12-04 */
  videoReview:{replay:true,patch:(b,a)=>{const x=Object.assign({projectId:a.projectId,id:a.id,st:'ellen'},a.link?{link:a.link}:{});vidPatch(b.projects,x);if(b.project)vidPatch([b.project],x);}},
  videoSet:{replay:false,patch:(b,a)=>{if(a.st===undefined&&a.name===undefined&&a.link===undefined)return;vidPatch(b.projects,a);if(b.project)vidPatch([b.project],a);}}
};
/* a megerősített művelet még PEND_GRACE ideig rávezetődik a beérkező adatokra: a még a mentés előtt elindult (régi állapotot hozó) frissítés se ugrassa vissza (Ervin, 2026-12-01) */
const PEND_GRACE=25*1000;
function pendGet(){try{const L=JSON.parse(localStorage.getItem(PEND_KEY)||'[]'),now=Date.now();return Array.isArray(L)?L.filter(x=>x&&OPT[x.n]&&now-x.at<PEND_TTL&&!(x.ok&&now-x.ok>PEND_GRACE)&&x.tk===String(TOKEN).slice(-16)):[];}catch(e){return [];}}
function pendPut(L){try{if(L.length)localStorage.setItem(PEND_KEY,JSON.stringify(L));else localStorage.removeItem(PEND_KEY);}catch(e){}}
function pendAdd(n,a,rid){const id='p'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);const L=pendGet();L.push({id,n,a,rid:rid||'',at:Date.now(),tk:String(TOKEN).slice(-16)});pendPut(L);return id;}
/* rögzített azonosítójú függő módosítás (pl. a még el nem küldött foglalt napok): felülírja az előzőt, a lista végére kerül; a=null → törlés */
function pendSet(id,n,a){const L=pendGet().filter(x=>x.id!==id);if(a&&OPT[n])L.push({id,n,a,at:Date.now(),tk:String(TOKEN).slice(-16)});pendPut(L);}
function pendDone(id,fail){pendPut(fail?pendGet().filter(x=>x.id!==id):pendGet().map(x=>x.id===id?Object.assign({},x,{ok:Date.now()}):x));}   /* siker: még egy darabig rávezetjük; hiba: azonnal kikerül */
/* a függő módosítások ráírása egy adatcsomagra (szerverválasz, gyorsítótár) – skip: a saját, épp megerősített művelet */
/* t0: a kérés indulásának ideje – az azelőtt már megerősített módosításokat a válasz tartalmazza, azokat nem vezetjük rá újra
   (különben egy régebbi, azóta felülírt módosítás – pl. egy nap foglaltra, majd szabadra állítása – visszaírná a régi állapotot; 2026-12-01) */
function pendPatch(b,skip,t0){if(!b||typeof b!=='object')return b;pendGet().forEach(x=>{if(x.id===skip)return;if(t0&&x.ok&&x.ok<=t0)return;try{OPT[x.n].patch(b,x.a);}catch(e){}});return b;}
/* a függő módosítások ráírása az élő állapotra */
function pendPatchState(){const L=pendGet();if(!L.length)return;const projs=(S.projects||[]).concat([S.draft,S.draftBase].filter(Boolean));
  const b=Object.assign({},S.fin||{},{deals:S.deals,projects:projs,payStatus:Array.isArray(S.payStatus)?S.payStatus:null,inventory:S.inventory,clients:S.clients,crew:S.crew,crewDocs:S.crewDocs,users:S.users,crewOrder:S.crewOrder,timeoff:S.timeoff});
  L.forEach(x=>{try{OPT[x.n].patch(b,x.a);}catch(e){}});
  ['deals','inventory','clients','crew','crewDocs','users','crewOrder','timeoff'].forEach(k=>{if(b[k]!==undefined&&b[k]!==null)S[k]=b[k];});
  if(S.fin&&typeof FIN_KEYS!=='undefined')FIN_KEYS.forEach(k=>{if(b[k]!==undefined)S.fin[k]=b[k];});}
/* oldalfrissítés után: a meg nem erősített, ismételhető műveletek újraküldése */
let PEND_REPLAYED=false;
function pendReplay(){if(PEND_REPLAYED||!TOKEN)return;PEND_REPLAYED=true;const L=pendGet();if(!L.length)return;let n=0;
  L.forEach(x=>{if(x.ok)return;const o=OPT[x.n],rp=typeof o.replay==='function'?o.replay(x.a):o.replay;if(!rp)return;n++;
    gs('rpc',TOKEN,x.n,x.a,x.rid||newRid()).then(()=>{pendDone(x.id);},()=>{pendDone(x.id,true);})   /* pl. „már törölve” – a friss betöltés úgyis a valós állapotot mutatja */.finally(()=>{if(--n===0)setTimeout(()=>{try{load(true);if(S.fin&&typeof finLoad==='function')finLoad(true);}catch(e){}},300);});});}
const call=(name,arg)=>{if(S._viewP&&name!=='setViewAs'){const vp=S._viewP,go=()=>{if(S._viewP===vp)S._viewP=null;return call(name,arg);};return vp.then(go,go);}   /* a lezárult nézetváltás-ígéretre csak egyszer várunk: ha valamiért fent maradna, a kérés újra rá várna – végtelen mikrofeladat-hurok, a lap lefagy, semmire sem lehet kattintani (2026-12-01) */   /* nézetváltás közben (a gyorsítótárból már látszik az új nézet) minden kérés megvárja, hogy a háttér is átálljon */if(BG_RE.test(name)){if(FIN_MUT_RE.test(name))S._finMut=(S._finMut||0)+1;return gs('rpc',TOKEN,name,arg===undefined?null:arg,READ_RE.test(name)?'':newRid());}const fm=FIN_MUT_RE.test(name),wm=fm||!READ_RE.test(name);if(fm){S._finMut=(S._finMut||0)+1;S._finLive=(S._finLive||0)+1;}if(wm){S._mut=(S._mut||0)+1;S._mutLive=(S._mutLive||0)+1;S._mutLiveAt=Date.now();}
  const rid=READ_RE.test(name)?'':newRid();   /* ismétlésbiztos írás: ugyanaz a kérés (ugyanaz az azonosító) a háttérben legfeljebb egyszer fut le – így hálózati hiba után is nyugodtan újraküldhető */
  const pid0=OPT[name]&&arg?pendAdd(name,arg,rid):'';if(pid0){try{pendPatchState();setTimeout(()=>{try{if(!$('modalRoot').innerHTML&&typeof render==='function')render(true);}catch(e){}},0);}catch(e){}}
  /* olvasásnál egy rövid adatbázis-kiesés ne dobjon hibaüzenetet: csendben újrapróbáljuk (4 s, 10 s, 20 s) – írást nem ismétlünk (Ervin / Dávid, 2026-12-16) */
  const dbDown=e=>/adatbázis most nem érhető el|Adatbázis-hiba/i.test(errRaw(e)),gsR=(n=0)=>gs('rpc',TOKEN,name,arg===undefined?null:arg,rid).catch(e=>{if(rid||n>=3||!dbDown(e))throw e;return new Promise(r=>setTimeout(r,[4000,10000,20000][n])).then(()=>gsR(n+1));});
  const t0=Date.now(),pr=gsR().then(r=>{if(pid0)pendDone(pid0);return pendPatch(r,pid0,t0);},e=>{if(pid0){pendDone(pid0,true);setTimeout(()=>{try{load(true);if(S.fin&&typeof finLoad==='function')finLoad(true);}catch(_){}},200);}throw e;});if(wm){const done=()=>{if(fm){S._finLive--;S._finMut++;}S._mutLive--;S._mut++;};pr.then(r=>{done();try{const pj=r&&(r.project||(name==='saveProject'&&r.id&&r.updatedAt?r:null));if(pj&&pj.id&&typeof bootCachePatch==='function')bootCachePatch(pj);}catch(e){}},done);}return pr;};   /* a sikeres módosítás a helyi gyorsítótárba is bekerül: frissítéskor nem a régi állapot villan fel */   /* módosítás közben / alatt indult betöltés eredménye ne írja felül a friss mentést (eltűnik, majd visszajön) */   // pénzügyi módosítás: a közben futó finData-betöltés eredménye ne írja felül
const errRaw=e=>String((e&&e.message)||e||'').replace(/^(Exception|Error):\s*/,'');
const errText=e=>{const m=errRaw(e);if(/^FORBIDDEN/.test(m)){try{forbiddenHeal();}catch(_){}}const why=String(m).replace(/^FORBIDDEN:?\s*/,'').replace(/^ehhez nincs jogosultságod\.?$/i,'').trim();return /^FORBIDDEN/.test(m)?(why?'Ehhez nincs jogosultságod: '+why:'Ehhez nincs jogosultságod – frissítem az adataidat, próbáld újra.'):m;};   /* a háttér pontos indoka is látsszon */   // nyers hibakód nem jut a felhasználó elé
function handleErr(e){
  const m=errRaw(e);
  if(m.indexOf('AUTH_REQUIRED')>=0){try{localStorage.removeItem('lpm_boot_v1');}catch(err){}showLogin('Lépj be újra.');return true;}
  if(m.indexOf('FORBIDDEN')===0){forbiddenHeal();const why=m.replace(/^FORBIDDEN:?\s*/,'').replace(/^ehhez nincs jogosultságod\.?$/i,'').trim();toast(why?'Ehhez nincs jogosultságod: '+why:'Ehhez nincs jogosultságod – frissítettem az adataidat, próbáld újra.',true);try{console.warn('FORBIDDEN',window._lastAct&&window._lastAct.a,m);}catch(_){}return true;}
  if(/^CONFLICT_DB/.test(m)){setTimeout(()=>{try{load(true);if(S.fin&&typeof finLoad==='function')finLoad(true);}catch(_){}},150);}   /* valódi (ugyanazon soron) ütközés: az adatokat magától frissíti, nem kell az oldalt újratölteni */
  toast(m.replace(/^CONFLICT(_DB)?:\s*/,'')||'Hiba történt. Próbáld újra.',true);return false;
}
/* Jogosultsági hiba: többnyire elavult munkamenet / nézet (pl. közben megváltozott a szerepkör) – csendben újratöltjük az adatokat (legfeljebb percenként egyszer) */
let FORB_T=0;function forbiddenHeal(){if(Date.now()-FORB_T<60000)return;FORB_T=Date.now();try{if(typeof load==='function')load(true);}catch(e){}}
let toastTimer=0;
/* töltés: csillogó vázak a „Betöltés…” felirat helyett (Ervin, 2026-12-18) – a felolvasóknak marad a szöveg */
function skelHtml(kind){const L=(w,h,c)=>`<span class="skel${c?' '+c:''}" style="width:${w};height:${h}px"></span>`;
  if(kind==='rows')return `<div class="skel-wrap" aria-busy="true"><span class="sr-only">Betöltés…</span>${[0,1,2,3,4,5].map(i=>`<div class="skel-row">${L('18%',14)}${L((40+i*7%30)+'%',14)}${L('14%',14,'skel-r')}</div>`).join('')}</div>`;
  return `<div class="skel-wrap" aria-busy="true"><span class="sr-only">Betöltés…</span><div class="skel-head">${L('34%',22)}${L('18%',14)}</div><div class="skel-grid">${[0,1,2,3,4,5].map(()=>`<div class="skel-card">${L('70%',14)}${L('45%',11)}${L('100%',46,'skel-blk')}</div>`).join('')}</div></div>`;}
/* azonnali pipa (Ervin, 2026-12-18): a projektben szerkesztett mezők mellett mentéskor egy kis zöld pipa villan fel */
const EDITED_F=new Set();
document.addEventListener('change',e=>{const t=e.target;if(!t||!t.closest||!t.closest('#view'))return;const d=t.dataset||{};if(d.feeI===undefined&&d.field===undefined&&!d.fin&&!/^f-/.test(t.id||''))return;const k=t.id||(d.feeI!==undefined?'fee-'+d.feeI+'-'+(d.feeK||''):'');if(k)EDITED_F.add(k);},true);
function fieldTicks(){const ks=[...EDITED_F];EDITED_F.clear();ks.forEach(k=>{const el=document.getElementById(k);const host=el&&el.closest('td,.field,.fin-field,.grp-b>*');if(!host)return;host.classList.remove('fld-ok');void host.offsetWidth;host.classList.add('fld-ok');setTimeout(()=>host.classList.remove('fld-ok'),1500);});}
/* csúszó fül-kiemelés: a kiemelés az előző fül helyéről csúszik át az újra (FLIP) */
const TAB_POS={};
/* A projekt szakaszcímeinek elején álló emoji ikondobozba kerül (csak megjelenés): az ismert szakaszoknál színes doboz fehér vonalikonnal (Ervin, 2026-12-19 – kártyastílus 2), egyébként az emoji szürke dobozban. */
const SEC_SVG={'📋':['k','<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/>'],'🧾':['g','<path d="M8 6h12M8 12h12M8 18h12"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>'],'👥':['b','<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M21.5 20a6.5 6.5 0 0 0-4-6"/>'],'🎬':['v','<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M10 9l5 3-5 3z"/>'],'💰':['o','<path d="M12 2v20M17 6H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>'],'📄':['r','<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>']};
function secIcons(){const re=/^(\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic}\uFE0F?)*)\s*/u;document.querySelectorAll('#view .panel.fold>summary>h3,#view .dfull>.panel>h3,#view .crew-wide>.panel>h3').forEach(h=>{if(h.querySelector('.sec-ic'))return;const n=h.firstChild;if(!n||n.nodeType!==3)return;const m=n.nodeValue.match(re);if(!m)return;n.nodeValue=n.nodeValue.slice(m[0].length);const s=document.createElement('span');s.className='sec-ic';s.setAttribute('aria-hidden','true');const ic=SEC_SVG[m[1].replace(/\uFE0F/g,'')];if(ic){s.className='sec-ic sv c-'+ic[0];s.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+ic[1]+'</svg>';}else s.textContent=m[1];h.insertBefore(s,n);});}
(function(){if(typeof MutationObserver==='undefined'||typeof document==='undefined')return;let q=0;const mo=new MutationObserver(()=>{if(q)return;q=requestAnimationFrame(()=>{q=0;try{secIcons();}catch(e){}});});const st=()=>{const v=document.getElementById('view');if(v)mo.observe(v,{childList:true,subtree:true});else setTimeout(st,300);};st();})();   /* később betöltődő szakaszcímeknél is */
function tabSlide(){if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;document.querySelectorAll('.tabs,.subtabs,.seg').forEach((g,gi)=>{if(getComputedStyle(g).position==='static')g.style.position='relative';const a=g.querySelector('[aria-selected="true"],[aria-current="page"],:scope>[aria-pressed="true"]');const key=(g.id||g.className)+gi;if(!a){delete TAB_POS[key];return;}
  const cur={x:a.offsetLeft,y:a.offsetTop,w:a.offsetWidth,h:a.offsetHeight},prev=TAB_POS[key];TAB_POS[key]=cur;if(!prev||(prev.x===cur.x&&prev.w===cur.w)||Math.abs(prev.y-cur.y)>4)return;
  const cs=getComputedStyle(a);if(!cs.backgroundColor||/rgba\(0, 0, 0, 0\)|transparent/.test(cs.backgroundColor))return;
  g.style.isolation='isolate';
  const ind=document.createElement('span');ind.className='tab-ind';Object.assign(ind.style,{position:'absolute',left:prev.x+'px',top:cur.y+'px',width:prev.w+'px',height:cur.h+'px',background:cs.backgroundColor,borderRadius:cs.borderRadius,zIndex:'-1',pointerEvents:'none'});
  g.appendChild(ind);const bg=a.style.background;a.style.background='transparent';
  const an=ind.animate([{left:prev.x+'px',width:prev.w+'px'},{left:cur.x+'px',width:cur.w+'px'}],{duration:230,easing:'cubic-bezier(.2,.8,.2,1)',fill:'forwards'});
  const done=()=>{a.style.background=bg;ind.remove();};an.onfinish=done;an.oncancel=done;});}
function toast(msg,isErr,center){msg=fixArt(msg);if(isErr){center=true;msg=String(msg||'');if(!/^[\u2190-\u2BFF\u{1F000}-\u{1FAFF}]/u.test(msg))msg='⚠️ '+msg;}   /* minden figyelmeztető / tiltó üzenet: ⚠️, középen, elsötétített háttérrel */
  const t=$('toast');t.textContent=msg;t.classList.toggle('error',!!isErr);
  {const sent=!isErr&&/(^|[^a-záéíóöőúüű])(el|ki|újra)küldve|elküldtük|kiküldtük|elküldtem|kiment\b/i.test(msg)&&!/nincs kiküldve|nem (ment|küld)|folyamatban|előbb|kiküldött (állapot|alapján)|elküldött ajánlatból/i.test(msg);t.classList.remove('t-sent');if(sent){void t.offsetWidth;t.classList.add('t-sent');}}   /* „elküldve”: kis papírrepülő száll ki a visszajelzésből (Ervin, 2026-12-18) */t.classList.toggle('center',!!center);t.classList.toggle('mid',!center);   /* a sima visszajelzés is középen jelenik meg, de magától eltűnik (háttér-sötétítés nélkül) */   /* center: fontos, blokkoló üzenet a képernyő közepén */t.classList.add('show');t._at=Date.now();clearTimeout(toastTimer);
  const ms=Math.min(15000,Math.max(isErr?6000:3500,String(msg||'').length*70));   // hosszabb üzenet tovább marad (kb. olvasási idő)
  let dim=document.getElementById('toastDim');if(center&&!dim){dim=document.createElement('div');dim.id='toastDim';dim.addEventListener('click',()=>{clearTimeout(toastTimer);t.classList.remove('show');dim.remove();});document.body.appendChild(dim);}else if(!center&&dim)dim.remove();   /* középre kitett üzenetnél elsötétül a háttér; kattintásra bezárul */
  const hide=()=>{if(center)return;toastTimer=setTimeout(()=>{t.classList.remove('show');const z=document.getElementById('toastDim');if(z)z.remove();},ms);};hide();   /* a középre kitett figyelmeztetés csak kattintásra tűnik el */
  t.onclick=()=>{clearTimeout(toastTimer);t.classList.remove('show');const z=document.getElementById('toastDim');if(z)z.remove();};
  if(!t._wired){t._wired=1;t.title='Kattints a bezáráshoz';t.addEventListener('mouseenter',()=>clearTimeout(toastTimer));t.addEventListener('mouseleave',()=>{if(t.classList.contains('center'))return;clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('show'),2500);});t.addEventListener('click',()=>{clearTimeout(toastTimer);t.classList.remove('show');});}}

/* a sima (nem figyelmeztető) visszajelzés eltűnik, amint bárhová kattintasz vagy új ablak nyílik – ne takarja a következő lépést */
function toastHideInfo(minAge){const t=$('toast');if(!t||!t.classList.contains('show')||t.classList.contains('center'))return;if(minAge&&Date.now()-(t._at||0)<minAge)return;   /* a most megjelent (pl. „Elküldve”, majd új ablak) maradjon */
  clearTimeout(toastTimer);t.classList.remove('show');}
document.addEventListener('pointerdown',e=>{const t=$('toast');if(t&&e.target&&t.contains(e.target))return;toastHideInfo();},true);

/* ===== Telefonszám országhívószámmal (alapból +36) ===== */
const PH_CC=[['HU','🇭🇺','+36'],['AT','🇦🇹','+43'],['SK','🇸🇰','+421'],['RO','🇷🇴','+40'],['RS','🇷🇸','+381'],['HR','🇭🇷','+385'],['SI','🇸🇮','+386'],['UA','🇺🇦','+380'],
  ['DE','🇩🇪','+49'],['CZ','🇨🇿','+420'],['PL','🇵🇱','+48'],['IT','🇮🇹','+39'],['FR','🇫🇷','+33'],['ES','🇪🇸','+34'],['PT','🇵🇹','+351'],['GB','🇬🇧','+44'],['IE','🇮🇪','+353'],
  ['NL','🇳🇱','+31'],['BE','🇧🇪','+32'],['LU','🇱🇺','+352'],['CH','🇨🇭','+41'],['LI','🇱🇮','+423'],['DK','🇩🇰','+45'],['SE','🇸🇪','+46'],['NO','🇳🇴','+47'],['FI','🇫🇮','+358'],
  ['IS','🇮🇸','+354'],['EE','🇪🇪','+372'],['LV','🇱🇻','+371'],['LT','🇱🇹','+370'],['GR','🇬🇷','+30'],['BG','🇧🇬','+359'],['MK','🇲🇰','+389'],['AL','🇦🇱','+355'],['BA','🇧🇦','+387'],
  ['ME','🇲🇪','+382'],['XK','🇽🇰','+383'],['MD','🇲🇩','+373'],['MT','🇲🇹','+356'],['CY','🇨🇾','+357'],['TR','🇹🇷','+90'],['IL','🇮🇱','+972'],['AE','🇦🇪','+971'],['SA','🇸🇦','+966'],
  ['QA','🇶🇦','+974'],['US','🇺🇸','+1'],['MX','🇲🇽','+52'],['BR','🇧🇷','+55'],['AR','🇦🇷','+54'],['AU','🇦🇺','+61'],['NZ','🇳🇿','+64'],['JP','🇯🇵','+81'],['KR','🇰🇷','+82'],
  ['CN','🇨🇳','+86'],['HK','🇭🇰','+852'],['SG','🇸🇬','+65'],['IN','🇮🇳','+91'],['TH','🇹🇭','+66'],['VN','🇻🇳','+84'],['ZA','🇿🇦','+27'],['EG','🇪🇬','+20'],['MA','🇲🇦','+212']];
function phParse(v){
  v=String(v||'').trim();if(!v)return {cc:'+36',n:''};
  if(/^00/.test(v))v='+'+v.slice(2);
  if(v[0]==='+'){const d='+'+v.slice(1).replace(/\D/g,'');let best='';PH_CC.forEach(([,,c])=>{if(d.startsWith(c)&&c.length>best.length)best=c;});
    if(best){const re=new RegExp('^\\+\\s*'+best.slice(1).split('').join('[\\s-]*')+'[\\s-]*');return {cc:best,n:v.replace(re,'').trim()};}
    return {cc:'+36',n:v};}
  if(/^06/.test(v.replace(/\s/g,'')))return {cc:'+36',n:v.replace(/^0\s*6[\s-]*/,'').trim()};
  return {cc:'+36',n:v};
}
function phJoin(cc,n){n=String(n||'').trim();
  if(/^(\+|00)/.test(n)){const p=phParse(n);cc=p.cc;n=p.n;}            // ha teljes nemzetközi számot írtak/másoltak be
  if(cc==='+36')n=n.replace(/^0\s*6[\s-]*/,'');                       // magyar „06” előtag
  n=n.replace(/^0+\s*/,'');
  if(cc==='+36'&&/^\d+$/.test(n)){if(n.length===9)n=n.replace(/^(\d{2})(\d{3})(\d{4})$/,'$1 $2 $3');else if(n.length===8&&n[0]==='1')n=n.replace(/^1(\d{3})(\d{4})$/,'1 $1 $2');else if(n.length===8)n=n.replace(/^(\d{2})(\d{3})(\d{3})$/,'$1 $2 $3');}   // magyar szám tagolása
  return n?cc+' '+n:'';}
/* key: projektmező (azonnal a vázlatba), name: űrlapmező (rejtett inputban a teljes szám) */
function phoneField(o){
  const {cc,n}=phParse(o.value),id=o.key?'f-'+o.key:'m-'+o.name,dis=o.disabled?' disabled':'';
  return `<div class="field${o.full?' full':''}"><label for="${id}">${o.label||'Telefon'}</label><div class="phone-row" data-ph="${o.key?'k:'+o.key:'n:'+o.name}">
    <span class="inp ph-cc" data-cc="${cc}" aria-label="Országhívószám">${(PH_CC.find(x=>x[2]===cc)||['','🇭🇺'])[1]} ${cc}</span>
    <input class="inp ph-num" id="${id}" type="tel" inputmode="tel" autocomplete="off" value="${esc(n?phJoin(cc,n).replace(cc+' ',''):'')}" placeholder=" "${dis}><button type="button" class="ph-copy" data-action="ph-copy" data-tip="Telefonszám másolása" aria-label="Telefonszám másolása">⧉</button>
    ${o.name?`<input type="hidden" name="${o.name}" value="${esc(phJoin(cc,n))}">`:''}</div>${o.after||''}</div>`;
}

/* ===== Díjcsökkentés (megbízási szerződés minőségi melléklete) ===== */
/* Az indoklás formázott (rte-jelölések: **félkövér**, _dőlt_, [u]…): listában formázva, buborékban / sima szövegben jelölések nélkül */
function penPlain(t){return String(t||'').replace(/\[(\/?(u|s|color|font|size)(=[^\]]*)?|center|right|justify|indent=\d)\]/g,'').replace(/\*\*(?=\S)([\s\S]*?\S)\*\*/g,'$1').replace(/(^|[^\w])_(?=\S)([^_\n]*?\S)_(?!\w)/g,'$1$2');}
function penRich(t){return typeof rteHtml==='function'?rteHtml(String(t||'')):esc(String(t||'')).replace(/\n/g,'<br>');}
const PEN_KINDS={
  /* esetek: [szöveg, területek] – a szerződés 10.2–10.4. pontjainak „különösen” felsorolása + forgatási példák; az ablak csak az illető munkájához illőket mutatja (penScopes) */
  light:{label:'Enyhe szakmai hiba',pct:10,ref:'3.1.',cases:[
    ['A leadott fotók / videók legfeljebb 5%-át érintő életlenség, hibás expozíció vagy színhőmérséklet, elmosódás (az anyag összességében felhasználható)','rec foto'],
    ['A kért képtípusok, snittek, kompozíciók vagy darabszám kisebb mértékű hiánya','rec foto'],
    ['Rossz keretezés, ferde horizont, zavaró elem a képen','rec foto'],
    ['Felismerhető zúgás, recsegés, torzítás, túl halk hang vagy más kisebb hanghiba','rec snd vt'],
    ['A nyersanyag késve vagy hiányosan került fel (NAS), ami a vágót kisebb mértékben hátráltatja','rec foto'],
    ['A leadási határidő legfeljebb 2 napos túllépése','post foto'],
    ['Betekintő monitor, projektor, LED-fal vagy kijelző rövid időn belül javítható beállítási / esztétikai hibája','vt live'],
    ['Prezentáció, menekülőkép, léptető, kábelezés vagy rendezvénytechnikai elem kisebb kezelési / elhelyezési hibája','vt'],
    ['Késés a helyszínről / a megbeszélt kezdésről','all'],
    ['Helyszínen javítható, de beavatkozást igénylő technikai hiányosság','all'],
    ['A Megrendelő dokumentált szakmai vagy esztétikai elvárásainak kisebb mértékű megsértése','all']]},
  severe:{label:'Súlyos szakmai hiba',pct:50,ref:'3.2.',cases:[
    ['Enyhe hibák ismétlődése / korábban jelzett hiányosság ismételt elkövetése','all'],
    ['Huzamosabb ideig zajos, torz, túl halk vagy más módon nem megfelelő hangminőség','rec snd vt live'],
    ['A leadási határidő több mint 2 napos túllépése','post foto'],
    ['A felvételek / fotók legfeljebb 5%-ának elvesztése, vagy a leadott anyag több mint 5%-át érintő technikai hiba','rec foto post'],
    ['Fontos eseményrészlet, előadásrészlet, interjú vagy programelem részleges rögzítési hiánya','rec foto'],
    ['A felvételi lista / forgatókönyv lényeges részének elmaradása','rec foto'],
    ['A nyersanyag jelentős késéssel vagy hiányosan került fel, ami a vágást akadályozza','rec foto'],
    ['Előírt ellenőrzőlista vagy munkautasítás elmulasztása','all'],
    ['Helytelen kamera-, hang-, streaming- vagy prezentációs beállítás','rec snd live vt'],
    ['A rendezvény menetét megzavaró technikai vagy szakmai hiba','vt live snd'],
    ['Jelentős utómunkát vagy részleges újraforgatást igénylő hiba','rec foto post']]},
  critical:{label:'Kritikus hiba vagy meghiúsulás',pct:100,ref:'3.3.',cases:[
    ['A felvételek / fotók több mint 5%-ának vagy egy kiemelt programelem teljes anyagának elvesztése','rec foto post'],
    ['A lényeges hangrögzítés teljes hiánya vagy használhatatlansága','rec snd'],
    ['Előadás, interjú, keynote vagy kiemelt programelem rögzítésének teljes elmaradása','rec'],
    ['Élő közvetítés, streaming vagy rendezvénytechnikai szolgáltatás leállása','live vt'],
    ['Adathordozó vagy felvételi adat elvesztése / sérülése, ami a teljesítést ellehetetleníti','rec foto post'],
    ['A nyersanyag egyáltalán nem került fel / nem adható át','rec foto'],
    ['Objektíven igazolt mulasztás, ami miatt az ügyfél felé nem vagy csak jelentős kompenzációval teljesíthető','all']]},
  prestige:{label:'Presztízsveszteség, jó hírnév sérelme',min:10,max:50,ref:'3.4.',cases:['Tiszteletlen, sértő vagy nem professzionális kommunikáció','Ügyfél előtti felkészületlenség vagy szakmai bizonytalanság','Öltözködési, megjelenési vagy viselkedési elvárások megszegése','Indokolatlan konfliktus vagy vita kezdeményezése','A Lumos Motion jó hírnevét sértő nyilatkozat vagy megjegyzés','Ügyfélpanaszt vagy bizalomvesztést okozó magatartás']},
  unfit:{label:'Munkavégzésre alkalmatlan állapot',pct:100,ref:'3.5.',cases:['Alkohol vagy tudatmódosító szer hatása alatt a helyszínen','Munkavégzésre alkalmatlan állapot alapos gyanúja']},
  damage:{label:'Kártérítés / eszközkár',ref:'4–5.',cases:['Ügyfélnek adott árengedmény vagy visszatérítés','Újraforgatás, pótfelvétel költsége','Helyettesítő szakember költsége','Sürgősségi utómunka költsége','Ügyfél által érvényesített kötbér / kártérítés','Eszköz javítási vagy pótlási költsége','Adatmentés, helyreállítás költsége','Egyéb dokumentált többletköltség']}};
/* a díjcsökkentési esetek szűrése: az illető szerepei ezen a projekten → területek (a projektvezetőnél a projekt összes területe) */
const PEN_ROLE_SC={'Operatőr':'rec','Kreatív operatőr':'rec','Statív operatőr':'rec','Interjú operatőr':'rec','Drónpilóta':'rec','Fotós':'foto','Hangtechnikus':'snd vt','Vizuáltechnikus':'vt','Fénytechnikus':'vt','Képkeverő / streaming':'live vt','Vágó':'post'};
function penScopes(p,cid){if(!p||!cid)return null;const sc=new Set(),add=r=>String(PEN_ROLE_SC[r]||'').split(' ').filter(Boolean).forEach(x=>sc.add(x));
  const mine=(p.crew||[]).filter(a=>a.crewId===cid).map(a=>a.role);mine.forEach(add);if(p.lead===cid||mine.includes('Projektvezető'))(p.crew||[]).forEach(a=>add(a.role));return sc.size?sc:null;}
const penCaseList=(kind,sc)=>{const k=PEN_KINDS[kind];if(!k)return [];return k.cases.map(c=>Array.isArray(c)?c:[c,'all']).filter(([t,a])=>!sc||a==='all'||a.split(' ').some(x=>sc.has(x))).map(c=>c[0]);};
const OFFICE_RENT=[{name:'Zajácz Dávid',amount:60000}];   // fix havi irodabérlet: a Kifizetéseknél Dávid díjához adódik; a Bevétel és kiadás fülön NEM termelési költség, hanem kiadás („Irodabérlés”, Eszköz, rezsi alapból)
const penOf=(p,cid,st)=>(p.penalties||[]).filter(x=>x.crewId===cid&&(!st||x.status===st));
const penPct=(p,cid,st)=>Math.min(100,penOf(p,cid,st||'approved').filter(x=>x.kind!=='damage').reduce((s,x)=>s+num(x.pct),0));
const penDamage=(p,cid)=>penOf(p,cid,'approved').filter(x=>x.kind==='damage').reduce((s,x)=>s+num(x.amount),0);
const penBase=(p,x,total)=>{const f=(p.fees||[]).find(r=>r.crewId===x.crewId&&r.kind!=='fixed')||(S.me&&S.me.crewId===x.crewId?p.myFee:null),amount=num(total!=null?total:f&&f.amount);if(!x.day)return amount;
  const days=projDays(p).length?crewDaysOf(p,x.crewId):[p.date];if(!days.includes(x.day))return 0;
  const da=f&&f.dayAmounts;if(da&&Object.keys(da).length)return num(da[x.day]);
  const per=Math.floor(amount/days.length);return x.day===days[days.length-1]?amount-per*(days.length-1):per;};
const penAmt=(p,x,total)=>x.kind==='damage'?num(x.amount):Math.round(penBase(p,x,total)*num(x.pct)/100);
const penDeduct=(p,cid,fee)=>Math.min(num(fee),penOf(p,cid,'approved').filter(x=>x.kind!=='damage').reduce((s,x)=>s+penAmt(p,x,fee),0));   // jóváhagyott levonás forintban (legfeljebb a teljes díj)

/* ===== Több napos projekt: napok, ki melyik napon dolgozik ===== */
function projDays(p){const r=pr(p);if(!r||r.start===r.end)return [];const out=[];for(let d=r.start;d<=r.end&&out.length<31;d=addDays(d,1))out.push(d);return out;}
function crewDaysOf(p,cid){const all=projDays(p),c=(p.crewDays||{})[cid];return Array.isArray(c)&&c.length?all.filter(d=>c.includes(d)):all;}
const dayLbl=d=>{const x=toDate(d);return (x.getUTCMonth()+1)+'.'+String(x.getUTCDate()).padStart(2,'0')+'. '+F_WD.format(x);};
/* Egy szakember napi levonása: a napra szabott jóváhagyott díjcsökkentések, az első munkanapján a teljes díjra szólók is. */
function penDayDeduct(p,f,dd){if(!f||!f.crewId)return 0;const first=crewDaysOf(p,f.crewId)[0]===dd;
  return penOf(p,f.crewId,'approved').filter(x=>x.kind!=='damage'&&(x.day?x.day===dd:first)).reduce((s,x)=>s+penAmt(p,x,f.amount),0);}
/* Napi összesen (levonások után) – a napi táblázat alján, gépelés közben is ugyanezzel számolunk. */
function daySumOf(p,dd){const first=projDays(p)[0];
  return (p.fees||[]).filter(g=>g.kind!=='fixed'&&!feePost(p,g.crewId)).reduce((s,g)=>g.crewId&&!feeSales(p,g.crewId)?(crewDaysOf(p,g.crewId).includes(dd)?s+num((g.dayAmounts||{})[dd])-penDayDeduct(p,g,dd):s):(dd===first?s+num(g.amount):s),0);}
/* Egyéb költségek összesen: fix sorok (fuvar, étel, egyéb) + közös bérelt eszközök. */
const otherSumOf=p=>(p.fees||[]).filter(f=>f.kind==='fixed'&&f.key!=='ref').reduce((s,f)=>s+num(f.amount),0)+rentalSum(p,'');
/* Helyszíni stáb összesen (egynapos projekt), levonások után */
const postAmt=f=>num(f&&f.post);   // a helyszíni stábban is dolgozó vágó vágási díja (az amount része)
const isSplitCut=(p,f)=>!!f&&f.kind!=='fixed'&&!!f.crewId&&!isPostOnly(p,f.crewId)&&(p.crew||[]).some(a=>a.crewId===f.crewId&&a.role==='Vágó');
const postSumOf=p=>(p.fees||[]).filter(x=>x.kind!=='fixed').reduce((s,x)=>s+(feePost(p,x.crewId)?num(x.amount)-penDeduct(p,x.crewId,x.amount):isSplitCut(p,x)?postAmt(x):0),0);
const fieldSumOf=p=>(p.fees||[]).filter(f=>f.kind!=='fixed'&&!feePost(p,f.crewId)).reduce((s,f)=>s+num(f.amount)-postAmt(f)-(f.crewId?penDeduct(p,f.crewId,f.amount):0),0);
function feeDaySum(p,f){const ds=crewDaysOf(p,f.crewId),a=f.dayAmounts||{};return ds.reduce((s,d)=>s+num(a[d]),0)+postAmt(f);}

/* Utómunka: csak vágóként beosztott munkatárs (nem a projektvezető) – nem napokhoz kötött, külön táblázatba kerül */
const POST_ROLES=['Vágó','Értékesítő'];
/* Díjtáblázat: az értékesítő a helyszíni stábban szerepel (egy összeggel), csak a vágó kerül az Utómunkába */
const feeSales=(p,cid)=>isPostOnly(p,cid)&&!(p.crew||[]).some(a=>a.crewId===cid&&a.role==='Vágó');
const feePost=(p,cid)=>isPostOnly(p,cid)&&!feeSales(p,cid);
/* A helyszíni csapat (szakember-nézet): a projektvezető mindig (távolról vezetve is), a többiek csak ha a helyszínen dolgoznak
   (a csak utómunkás vágó / értékesítő nem). A háttér a szakembernek már csak az elfogadott meghívású munkatársakat küldi. */
function teamOnSite(p,me){const ids=[],add=id=>{if(id&&id!==me&&!ids.includes(id))ids.push(id);};add(p.lead);
  (p.crew||[]).forEach(a=>{const cid=a.crewId;if(!cid||cid===p.lead)return;const r=(p.crew||[]).filter(x=>x.crewId===cid).map(x=>x.role);
    if(r.every(x=>POST_ROLES.includes(x)&&!(x==='Vágó'&&typeof onsiteCut==='function'&&onsiteCut(p,cid))))return;add(cid);});
  return ids.map(id=>{const c=crewById(id);return c&&c.name?{id,name:c.name,lead:id===p.lead}:null;}).filter(Boolean);}
function isPostOnly(p,cid){if(!cid||p.lead===cid)return false;const r=(p.crew||[]).filter(a=>a.crewId===cid).map(a=>a.role);return r.length>0&&r.every(x=>POST_ROLES.includes(x));}
function hasVideoPost(p){return !!p.er_post||num(p.er_summary)>0||num(p.er_clips)>0||num(p.er_subs)>0||DELIVERABLES.some(it=>num(p[it.k])>0);}

/* Azonnali súgó: [data-tip] elemek fölé víve (vagy fókuszban) késleltetés nélkül megjelenik */
(function(){let tip=null,cur=null;
  const show=el=>{const t=el.getAttribute('data-tip');if(!t)return;cur=el;if(!tip){tip=document.createElement('div');tip.className='qtip';tip.setAttribute('role','tooltip');document.body.appendChild(tip);}
  window.tipShow=el=>{try{show(el);}catch(_){}};   /* kódból is megjeleníthető (pl. kattintásra a videókártyán, telefonon is) */
    tip.textContent=t;tip.style.display='block';const r=el.getBoundingClientRect(),w=tip.offsetWidth,h=tip.offsetHeight;
    let x=r.left+r.width/2-w/2;x=Math.max(8,Math.min(x,innerWidth-w-8));let y=r.top-h-8;if(y<8)y=r.bottom+8;tip.style.left=x+'px';tip.style.top=y+'px';};
  const hide=()=>{cur=null;if(tip)tip.style.display='none';};
  /* érintőképernyőn a súgó csak hosszú érintésre jön fel (sima koppintás = a szokásos művelet) */
  let lastTouch=0,lpT=null,lpShown=false,sx=0,sy=0;const recentTouch=()=>Date.now()-lastTouch<900;
  document.addEventListener('touchstart',e=>{lastTouch=Date.now();clearTimeout(lpT);lpShown=false;if(cur)hide();const el=e.target.closest&&e.target.closest('[data-tip]');if(!el||e.target.closest('.bd-card[draggable]'))return;const t=e.touches[0];sx=t.clientX;sy=t.clientY;
    lpT=setTimeout(()=>{lpShown=true;show(el);},480);},{passive:true,capture:true});
  document.addEventListener('touchmove',e=>{const t=e.touches[0];if(t&&Math.hypot(t.clientX-sx,t.clientY-sy)>10)clearTimeout(lpT);},{passive:true,capture:true});
  document.addEventListener('touchend',e=>{lastTouch=Date.now();clearTimeout(lpT);if(lpShown&&e.cancelable)e.preventDefault();},{capture:true});   /* hosszú érintés után ne nyíljon meg az elem */
  document.addEventListener('click',e=>{if(lpShown&&Date.now()-lastTouch<700){e.preventDefault();e.stopPropagation();lpShown=false;}},true);
  document.addEventListener('contextmenu',e=>{if(lpShown||(recentTouch()&&e.target.closest&&e.target.closest('[data-tip]')))e.preventDefault();},true);
  let hovT=0,hovEl=null;document.addEventListener('mouseover',e=>{if(recentTouch()&&!lpShown)return;const el=e.target.closest&&e.target.closest('[data-tip]');if(el){if(el!==cur&&el!==hovEl){clearTimeout(hovT);hovEl=el;if(cur)hide();hovT=setTimeout(()=>{hovEl=null;if(el.isConnected&&el.matches(':hover'))show(el);},550);}}else{clearTimeout(hovT);hovEl=null;if(cur)hide();}});   /* a súgó kicsit később jelenik meg (nem villan fel minden rámutatáskor) */
  document.addEventListener('focusin',e=>{if(recentTouch())return;const el=e.target.closest&&e.target.closest('[data-tip]');if(el)show(el);});
  document.addEventListener('focusout',hide);document.addEventListener('scroll',hide,true);})();

/* Egységes hónapválasztó (minden pénzügyi fülön a cím alatt): ‹ [hónap] ›; months: újabb elöl */
function monthNav(id,months,sel){const sh=(m,d)=>{const y=Number(m.slice(0,4)),k=Number(m.slice(5,7))-1+d;return new Date(Date.UTC(y,k,1)).toISOString().slice(0,7);};
  const ms=[...new Set(months.concat([sel,sh(sel,-1),sh(sel,1)]))].sort().reverse(),lbl=m=>F_YM.format(toDate(m+'-01'));
  const chip=(m,cur)=>`<button class="mnav-chip${cur?' on':''}" type="button" data-action="mnav-pick" data-for="${id}" data-m="${m}"${cur?' aria-current="true"':''}><span class="mn-l${cur?' mn-cur':''}">${esc(cur?lbl(m):lbl(m).replace(/^\d{4}\.\s*/,m.slice(0,4)===sel.slice(0,4)?'':'$&'))}</span></button>`;
  return `<div class="mnav-row"><div class="month-nav"><button class="btn outline small mn-arrow" type="button" data-action="mnav" data-for="${id}" data-d="1" aria-label="Előző hónap" title="Előző hónap">‹</button>${chip(sh(sel,-1))}${chip(sel,true)}${chip(sh(sel,1))}<button class="btn outline small mn-arrow" type="button" data-action="mnav" data-for="${id}" data-d="-1" aria-label="Következő hónap" title="Következő hónap">›</button><select class="mnav-sel" id="${id}" hidden aria-hidden="true">${ms.map(m=>`<option value="${m}"${m===sel?' selected':''}>${m}</option>`).join('')}</select></div></div>`;}

/* a felső sáv magassága a ragadós táblázatfejlécekhez */
(function(){const set=()=>{const t=document.querySelector('.topbar');if(t)document.documentElement.style.setProperty('--topbar-h',t.offsetHeight+'px');};window.addEventListener('resize',set);document.addEventListener('DOMContentLoaded',set);setTimeout(set,500);setTimeout(set,2000);})();

function setMonthAll(m){if(!/^\d{4}-\d{2}$/.test(m||''))return;S.payMonth=m;S.finMonth=m;(S.blf||(S.blf={v:'honap',q:''})).m=m;}   // a három pénzügyi nézet közös hónapja
const PAY_START='2026-10';   // a Termelői fizetések ettől a hónaptól érvényesek az appban
/* Adószám gépelés közben: 12345678-1-42 formára (csak ha számokból áll – közösségi / külföldi adószámhoz nem nyúl) */
function fmtTax(v){const d=String(v||'').replace(/\D/g,'').slice(0,11);return d.length>9?d.slice(0,8)+'-'+d.slice(8,9)+'-'+d.slice(9):d.length>8?d.slice(0,8)+'-'+d.slice(8):d;}
document.addEventListener('input',e=>{const t=e.target;if(!t||t.tagName!=='INPUT'||!/tax/i.test(t.name||t.id||''))return;const v=t.value;if(!/^[\d\s-]*$/.test(v))return;
  const atEnd=t.selectionStart===v.length,f=fmtTax(v);if(f===v)return;const digitsBefore=v.slice(0,t.selectionStart).replace(/\D/g,'').length;t.value=f;
  if(!atEnd){let n=0,i=0;while(i<f.length&&n<digitsBefore){if(/\d/.test(f[i]))n++;i++;}try{t.setSelectionRange(i,i);}catch(x){}}},true);
/* Gépelhető legördülő: a <select> helyén szövegmező, gépelésre szűr (ékezet nélkül is), nyilakkal és Enterrel is választható.
   A <select> megmarad (rejtve), így a meglévő change-kezelők ugyanúgy működnek. */
function comboSelect(sel,ph,subOf,opt){opt=opt||{};if(!sel||sel._cmb)return;sel._cmb=1;const wrap=document.createElement('div');wrap.className='cmb';sel.parentNode.insertBefore(wrap,sel);wrap.appendChild(sel);sel.hidden=true;
  const inp=document.createElement('input');inp.className='inp cmb-in';inp.type='text';inp.autocomplete='off';inp.placeholder=ph||'Kezdj el gépelni…';const box=document.createElement('div');box.className='cmb-box';box.hidden=true;box._inp=inp;wrap.prepend(inp);wrap.appendChild(box);
  if(sel.dataset.cmbRo){inp.readOnly=true;inp.style.cursor='pointer';inp.addEventListener('mousedown',()=>{if(document.activeElement===inp){inp.blur();}});}   // csak választani lehet, gépelni nem
  if(!inp.readOnly&&window.matchMedia&&matchMedia('(pointer:coarse)').matches&&sel.options.length<=40){inp.readOnly=true;inp.inputMode='none';inp.style.cursor='pointer';inp.style.caretColor='transparent';}   // érintőképernyőn rövid listánál nincs billentyűzet és szövegkijelölés: csak választani kell
  if(!inp.readOnly&&sel.dataset.cmbHover){inp.readOnly=true;inp.style.cursor='pointer';inp.style.caretColor='transparent';}   // rámutatásra nyíló: nincs villogó kurzor, csak választani kell (rövid listában is lehet gépelni – Ervin, 2026-11-30)
  if(sel.dataset.cmbHover){let hov=0,lt=0;wrap.addEventListener('mouseenter',()=>{clearTimeout(lt);if(document.activeElement!==inp){hov=1;inp.focus({preventScroll:true});}});
    wrap.addEventListener('mouseleave',()=>{clearTimeout(lt);lt=setTimeout(()=>{if(hov&&document.activeElement===inp&&!wrap.matches(':hover'))inp.blur();hov=0;},350);});inp.addEventListener('keydown',()=>{hov=0;});}   // a mezőről a listára húzva (a köztes résen át) nem csukódik be   // rámutatásra lenyílik (pl. vágóválasztó)
  const opts=()=>[...sel.options].filter(o=>o.value!==''||o.dataset.keep),cur=()=>sel.selectedOptions[0]&&sel.value!==''?sel.selectedOptions[0].textContent:'';inp.value=cur();let hi=0,L=[],typed=false;   // typed: a megnyitás (kattintás / fókusz) után csak a tényleges gépelés szűr – kattintásra mindig a teljes lista gördül le
  /* beágyazott tételek: data-parent="X" opciók csak X-re kattintva nyílnak le (X ezután újabb kattintással választható) */
  let exp=!!(sel.selectedOptions[0]&&sel.selectedOptions[0].dataset.parent);const kidsOf=o=>[...sel.options].some(x=>x.dataset.parent===o.value);
  const draw=()=>{const q=typed?fold(inp.value.trim()):'',all=opts();L=q&&inp.value!==cur()?all.filter(o=>o.value!=='__new'&&fold(o.textContent).includes(q)).concat(all.filter(o=>o.value==='__new')):all.filter(o=>!o.dataset.parent||exp);hi=hi<0&&!(q&&inp.value!==cur())?-1:Math.min(Math.max(hi,0),Math.max(0,L.length-1));
    let lastG=null;box.innerHTML=L.length?L.map((o,i)=>{const sub=subOf?subOf(o.value):'',g=o.parentElement&&o.parentElement.tagName==='OPTGROUP'?o.parentElement.label:'';const gh=g&&g!==lastG?`<div class="cmb-grp">${esc(g)}</div>`:'';lastG=g;
      const kid=kidsOf(o);return `${gh}<button type="button" class="cmb-it${i===hi?' on':''}${o.value===sel.value?' sel':''}${o.disabled?' dis':''}${o.dataset.parent?' cmb-child':''}${kid?' cmb-par':''}" data-i="${i}"${o.disabled?' aria-disabled="true"':''}><b>${esc(o.textContent)}</b>${kid?`<span class="cmb-caret" title="${exp?'Kattints újra a kiválasztáshoz':'Kattints: további lehetőségek'}">${exp?'▾':'▸'}</span>`:''}${sub?`<small>${esc(sub)}</small>`:''}</button>`;}).join(''):'<p class="cmb-none">Nincs találat</p>';box.hidden=false;pos();const a=box.querySelector('.on');if(a)a.scrollIntoView({block:'nearest'});};
  const pos=()=>{{const r=inp.getBoundingClientRect(),vv=window.visualViewport,vb=vv?vv.offsetTop+vv.height:innerHeight,below=vb-r.bottom-12,up=below<200&&r.top-(vv?vv.offsetTop:0)>below;   /* nyitott billentyűzetnél a látható rész alja számít (iPhone) */box.style.left=Math.min(r.left,innerWidth-Math.max(r.width,260)-8)+'px';box.style.width=Math.max(r.width,260)+'px';box.style.maxHeight=Math.min(340,(up?r.top:below)-8)+'px';box.style.top=up?'':(r.bottom+2)+'px';box.style.bottom=up?(innerHeight-r.top+4)+'px':'';}
    /* önellenőrzés: ha egy szülő (pl. contain / transform) „elkapja” a fixed pozíciót, a lista rossz helyre kerülne és levágódna – ilyenkor a lista
       nyitva tartásáig a <body>-ba költözik (2026-12-10: tableten az Extrák „＋ Hozzáadás…” menüje emiatt nem volt használható) */
    if(box.parentNode===wrap&&!box.hidden){const bl=parseFloat(box.style.left)||0,br=box.getBoundingClientRect();if(Math.abs(br.left-bl)>2){box.classList.add('cmb-port');document.body.appendChild(box);}}};
  const hideBox=()=>{box.hidden=true;if(box.parentNode!==wrap){box.classList.remove('cmb-port');wrap.appendChild(box);}};
  const pick=o=>{if(!o||o.disabled)return;if(kidsOf(o)&&!exp&&!(fold(inp.value.trim())&&inp.value!==cur())){exp=true;hi=L.indexOf(o);draw();return;}sel.value=o.value;inp.value=o.textContent;hideBox();sel.dispatchEvent(new Event('change',{bubbles:true}));};
  /* a szöveg nincs kijelölve (nem kékül be); az első leütött betű/törlés lecseréli a teljes szöveget, mintha ki lett volna jelölve */
  let fresh=false;inp.addEventListener('focus',()=>{typed=false;fresh=!inp.readOnly;if(fresh){try{const n=inp.value.length;inp.setSelectionRange(n,n);}catch(e){}}hi=sel.value!==''?Math.max(0,L.indexOf(sel.selectedOptions[0])):-1;draw();});   /* üres mezőnél semmi nincs előre kijelölve – különben egy Enter (pl. mentés) csendben az első elemet választaná */
  inp.addEventListener('keydown',e=>{if(!fresh||inp.readOnly)return;if(e.ctrlKey||e.metaKey||e.altKey)return;if(e.key.length===1||e.key==='Backspace'||e.key==='Delete'){if(inp.selectionStart===inp.selectionEnd){inp.value='';if(e.key==='Backspace'||e.key==='Delete'){e.preventDefault();inp.dispatchEvent(new Event('input',{bubbles:true}));}}fresh=false;}else if(e.key==='ArrowLeft'||e.key==='ArrowRight'||e.key==='Home'||e.key==='End')fresh=false;},true);
  inp.addEventListener('mousedown',()=>{if(document.activeElement===inp){fresh=false;if(box.hidden){typed=false;draw();}}});   // már fókuszban lévő, becsukott mezőre kattintva is legördül a teljes lista
  inp.addEventListener('input',()=>{typed=true;hi=0;draw();});
  inp.addEventListener('keydown',e=>{if(box.hidden&&(e.key==='ArrowDown'||e.key==='ArrowUp')){draw();e.preventDefault();return;}
    if(e.key==='ArrowDown'){hi=Math.min(L.length-1,hi+1);draw();e.preventDefault();}else if(e.key==='ArrowUp'){hi=Math.max(0,hi-1);draw();e.preventDefault();}
    else if(e.key==='Enter'){if(!box.hidden&&hi<0){hideBox();return;}if(!box.hidden){e.preventDefault();pick(L[hi]);if(opt.enterSubmit&&sel.value&&sel.form)setTimeout(()=>sel.form.requestSubmit(),0);}}else if(e.key==='Escape'&&!box.hidden){e.stopPropagation();e.preventDefault();hideBox();inp.value=cur();}},true);
  box.addEventListener('mousedown',e=>{const b=e.target.closest('.cmb-it');if(!b)return;e.preventDefault();pick(L[+b.dataset.i]);if(opt.clickSubmit&&sel.value&&sel.form)setTimeout(()=>sel.form.requestSubmit(),0);});   // clickSubmit: kattintásra azonnal el is küldi
  inp.addEventListener('blur',()=>setTimeout(()=>{hideBox();if(inp.value!==cur())inp.value=cur();},120));
  addEventListener('scroll',e=>{if(!box.hidden&&!box.contains(e.target)&&inp.isConnected)pos();},true);}   // oldalgörgetés: csak követi a mezőt, a lista görgetése megmarad
/* Szép (kereshető) legördülő automatikusan: minden <select data-cmb="helykitöltő"> ilyen lesz.
   data-cmb-cls: a kereső mező kapja (pl. színes „pirula” stílus), data-cmb-sub="crew": a név alatt a szerepek. */
function cmbAuto(){document.querySelectorAll('body>.cmb-port').forEach(b=>{if(!b._inp||!b._inp.isConnected)b.remove();});   /* a <body>-ba költözött lista, ha a mezője közben eltűnt (újrarajzolás) */
  document.querySelectorAll('select[data-cmb]').forEach(s=>{if(s._cmb)return;comboSelect(s,s.dataset.cmb,s.dataset.cmbSub==='crew'?(id=>{const c=crewById(id);return c?(c.roles||[]).join(', '):'';}):null,{});
  const i=s.parentNode&&s.parentNode.querySelector('.cmb-in');if(i){if(s.dataset.cmbCls)i.className+=' '+s.dataset.cmbCls;if(s.disabled)i.disabled=true;i.setAttribute('aria-label',s.getAttribute('aria-label')||s.dataset.cmb);}});}
if(window.MutationObserver){let cT=0;new MutationObserver(()=>{if(cT)return;cT=requestAnimationFrame(()=>{cT=0;cmbAuto();});}).observe(document.documentElement,{childList:true,subtree:true});}
/* Szebb dátumválasztó: minden dátummező (type=date) magyar nyelvű naptárat kap. Az eredeti mező (rejtve) kapja az értéket,
   így a meglévő input/change kezelők változatlanul működnek. Újrarajzolás után az új mezőket is átalakítja. */
function fpLocale(){const hu=flatpickr.l10ns&&flatpickr.l10ns.hu;if(!hu)return 'default';const lc=a=>a.map(x=>x.toLowerCase());   // magyarul kisbetűvel: november, szombat
  return Object.assign({},hu,{months:{shorthand:lc(hu.months.shorthand),longhand:lc(hu.months.longhand)},weekdays:{shorthand:hu.weekdays.shorthand,longhand:lc(hu.weekdays.longhand)}});}
function fpEnhance(root){if(!window.flatpickr)return;(root||document).querySelectorAll('input[type=date]:not([data-fp])').forEach(el=>{el.dataset.fp='1';
  try{const fp=flatpickr(el,{locale:fpLocale(),dateFormat:'Y-m-d',altInput:true,altFormat:'Y. F j., l',disableMobile:true,allowInput:false,
    minDate:el.min||null,maxDate:el.max||null,clickOpens:!el.disabled,
    onChange:()=>{el.dispatchEvent(new Event('input',{bubbles:true}));}});   // a change eseményt a flatpickr maga küldi
    if(fp.altInput){fp.altInput.className=el.className+' fp-alt';fp.altInput.disabled=el.disabled;fp.altInput.placeholder=el.placeholder||'';if(el.id)fp.altInput.setAttribute('aria-label',(document.querySelector('label[for="'+el.id+'"]')||{}).textContent||'Dátum');}}catch(e){}});}
if(window.MutationObserver){let fpT=0;new MutationObserver(()=>{if(fpT)return;fpT=requestAnimationFrame(()=>{fpT=0;fpEnhance(document);});}).observe(document.documentElement,{childList:true,subtree:true});}

/* „Csapat módosítása” / „Eszközök módosítása” feloldás: oldalfrissítés után is megmarad (böngészőnként, 3 napig) – amíg újra nem véglegesíted */
(()=>{const K='lpm_edit_unlock_v1',TTL=3*86400000;
  try{const o=JSON.parse(localStorage.getItem(K)||'null');if(o&&Date.now()-(o.at||0)<TTL){S.crewEdit=Object.assign({},o.crew||{});S.eqEdit=Object.assign({},o.eq||{});}}catch(e){}
  const save=()=>{try{const c=S.crewEdit||{},q=S.eqEdit||{};if(Object.keys(c).length||Object.keys(q).length)localStorage.setItem(K,JSON.stringify({at:Date.now(),crew:c,eq:q}));else localStorage.removeItem(K);}catch(e){}};
  window.addEventListener('pagehide',save);document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')save();});
  document.addEventListener('click',()=>setTimeout(save,0),true);})();

/* Adatvédelem: a böngésző automatikus kitöltése / korábbi beírások felajánlása kikapcsolva az egész appban
   (különben a gépen korábban beírt – akár érzékeny – szövegek a következő felhasználónak is felugranak). */
(()=>{const off=root=>{(root.querySelectorAll?root.querySelectorAll('input,textarea,form'):[]).forEach(el=>{if(el.getAttribute('autocomplete')!=='off')el.setAttribute('autocomplete','off');});
    if(root.matches&&root.matches('input,textarea,form')&&root.getAttribute('autocomplete')!=='off')root.setAttribute('autocomplete','off');};
  const go=()=>{off(document);if(window.MutationObserver)new MutationObserver(ms=>ms.forEach(m=>m.addedNodes.forEach(n=>{if(n.nodeType===1)off(n);}))).observe(document.documentElement,{childList:true,subtree:true});};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',go);else go();})();
/* Összeg-mezők: számolás is beírható (pl. 150 000 + 56 100, 3 * 59 000, 412 200 / 2). Gépelés közben a kifejezés érintetlen marad,
   Enterre vagy a mezőből kilépve kiszámolódik, és onnan a mező a szokásos módon (formázva, mentve) frissül. */
/* százalék egy tizedessel, magyar tizedesvesszővel (38,0 helyett 38; 37,9) – a felesleges nullák nélkül (40, 37,5) */
const pctInFmt=x=>{const r=Math.round(x*10)/10;return isFinite(r)?r.toFixed(1).replace('.',','):'';};
const MONEY_EXPR_SEL='[data-money],.money-inp:not([data-fin="budgetPct"]):not([data-sales-pct]),[data-extra-amt],[data-sales-ft]';
const moneyExprHas=v=>/[\d)]\s*[+\-−*×xX÷/:(]/.test(String(v||'').replace(/^\s*[-−]/,''))||/^\s*\(/.test(String(v||''));
function moneyExprEval(v){let s=String(v||'').replace(/[\s\p{Z}\u200b\u2060\ufeff]/gu,'').replace(/[−–]/g,'-').replace(/[×xX]/g,'*').replace(/[÷:]/g,'/').replace(/Ft$/i,'').replace(/(\d),(\d)/g,'$1.$2')
    .replace(/(\d+(?:\.\d+)?)(?:ezer|e|k)(?![a-z])/gi,'($1*1000)').replace(/(\d+(?:\.\d+)?)(?:millió|m)(?![a-z])/gi,'($1*1000000)')   // 400e, 400k, 1,2M
    .replace(/[+\-*/]+$/,'');   // a végén maradt műveleti jel (pl. „400000+”) nem hiba
  if(!s)return null;
  if(!/^[\d.+\-*/()]+$/.test(s))return null;
  /* saját kis számoló (a biztonsági beállítás – CSP – miatt a böngésző nem futtathat szövegből kódot, ezért nem Function/eval) */
  let i=0;const peek=()=>s[i],num=()=>{const m=/^\d+(?:\.\d+)?|^\.\d+/.exec(s.slice(i));if(!m)throw 0;i+=m[0].length;return parseFloat(m[0]);};
  const fac=()=>{const c=peek();if(c==='+'){i++;return fac();}if(c==='-'){i++;return -fac();}if(c==='('){i++;const v=add();if(peek()!==')')throw 0;i++;return v;}return num();};
  const mul=()=>{let v=fac();while(peek()==='*'||peek()==='/'){const o=s[i++],w=fac();v=o==='*'?v*w:v/w;}return v;};
  const add=()=>{let v=mul();while(peek()==='+'||peek()==='-'){const o=s[i++],w=mul();v=o==='+'?v+w:v-w;}return v;};
  try{const r=add();if(i!==s.length)return null;return isFinite(r)?Math.round(r):null;}catch(e){return null;}}
function moneyExprApply(t){if(!t||!t.dataset||t.dataset.mexpr!=='1')return;delete t.dataset.mexpr;t.classList.remove('mexpr');const r=moneyExprEval(t.value);
  if(r==null){if(!String(t.value).trim())return;   // üres mező: nincs mit kiszámolni, nincs hibaüzenet
    toast('A számolást nem értem – pl. 150000+56100, 3*59000, 120000/2. A beírt szöveg megmaradt, javítsd ki.',true);t.classList.add('mexpr','mexpr-bad');t.dataset.mexpr='1';return;}   // a beírt szöveg nem vész el
  t.classList.remove('mexpr-bad');t.value=String(Math.max(0,r));
  t.dispatchEvent(new Event('input',{bubbles:true}));t.dispatchEvent(new Event('change',{bubbles:true}));}
document.addEventListener('input',e=>{const t=e.target;if(!t||!t.matches||!t.matches(MONEY_EXPR_SEL))return;
  if(moneyExprHas(t.value)){t.dataset.mexpr='1';t.classList.add('mexpr');t.title='Enter: kiszámolás';e.stopImmediatePropagation();
    const pos=t.value.length-(t.selectionStart==null?t.value.length:t.selectionStart),nv=t.value.replace(/(\d)[\s\u00a0\u202f](?=\d)/g,'$1').replace(/(^|[^\d,.])(\d{4,})/g,(m,a,d)=>a+d.replace(/\B(?=(\d{3})+(?!\d))/g,' '));   // a számok a kifejezésben is ezres tagolással
    if(nv!==t.value){t.value=nv;try{const p=Math.max(0,nv.length-pos);t.setSelectionRange(p,p);}catch(_){}}}else if(t.dataset.mexpr==='1'){delete t.dataset.mexpr;t.classList.remove('mexpr');}},true);
/* a jelzőt a mező tartalmából is felismerjük (pl. visszatöltött piszkozat, újratöltés után) – nem csak gépeléskor */
const moneyExprArm=t=>{if(t&&t.matches&&t.matches(MONEY_EXPR_SEL)&&moneyExprHas(t.value))t.dataset.mexpr='1';return t&&t.dataset&&t.dataset.mexpr==='1';};
document.addEventListener('keydown',e=>{const t=e.target;if(e.key==='Enter'&&moneyExprArm(t)){e.preventDefault();e.stopImmediatePropagation();moneyExprApply(t);}},true);
document.addEventListener('blur',e=>{moneyExprArm(e.target);moneyExprApply(e.target);},true);
document.addEventListener('change',e=>{const t=e.target;if(t&&t.dataset&&t.dataset.mexpr==='1'){e.stopImmediatePropagation();moneyExprApply(t);}},true);

/* Formázott jegyzet: beillesztéskor a félkövér, dőlt, aláhúzott, felsorolás, címsor és link megmarad – minden más (stílus, betűtípus, szín) kimarad.
   A régi, sima szöveges jegyzet sortörésekkel jelenik meg. Megjelenítéskor is tisztítjuk (más felhasználó beírt HTML-je nem futhat). */
const RT_HTML_RE=/<\/?(p|div|br|b|strong|i|em|u|ul|ol|li|a|h[1-6])\b/i;
function rtClean(html){const doc=new DOMParser().parseFromString('<div>'+String(html||'')+'</div>','text/html'),out=document.createElement('div');
  const walk=(n,to)=>{n.childNodes.forEach(c=>{if(c.nodeType===3){to.appendChild(document.createTextNode(c.nodeValue.replace(/\u00a0/g,' ')));return;}if(c.nodeType!==1)return;
    const tg=c.tagName,st=(c.getAttribute('style')||'').toLowerCase();if(/^(SCRIPT|STYLE|META|LINK|TITLE|HEAD|O:P|XML)$/.test(tg))return;
    let el=null;if(tg==='BR'){to.appendChild(document.createElement('br'));return;}
    if(/^(B|STRONG)$/.test(tg)&&!/font-weight:\s*(normal|[1-5]00)/.test(st))el=document.createElement('b');else if(/^(I|EM)$/.test(tg))el=document.createElement('i');else if(tg==='U')el=document.createElement('u');
    else if(tg==='UL'||tg==='OL'||tg==='LI')el=document.createElement(tg.toLowerCase());else if(/^H[1-6]$/.test(tg)){el=document.createElement('div');const b=document.createElement('b');el.appendChild(b);walk(c,b);to.appendChild(el);return;}
    else if(tg==='P'||tg==='DIV'||tg==='TR'||tg==='BLOCKQUOTE')el=document.createElement('div');
    else if(tg==='A'){const h=c.getAttribute('href')||'';if(/^(https?:|mailto:|tel:)/i.test(h)){el=document.createElement('a');el.href=h;el.target='_blank';el.rel='noopener';}}
    if(!el&&/font-weight:\s*(bold|[6-9]00)/.test(st))el=document.createElement('b');if(!el&&/font-style:\s*italic/.test(st))el=document.createElement('i');
    if(el){walk(c,el);to.appendChild(el);}else walk(c,to);});};
  walk(doc.body.firstChild||doc.body,out);let h=out.innerHTML.replace(/(<div><\/div>)+$/,'').replace(/^(\s|<br>)+|(\s|<br>)+$/g,'');return h;}
function notesHtml(v){const s=String(v||'');if(!s)return '';return RT_HTML_RE.test(s)?rtClean(s):esc(s).replace(/\n/g,'<br>');}

/* Megszólítás: a (magyar sorrendű) név első keresztneve – „Gál Norbert Sándor” → Norbert, „Dr. Kiss Anna” → Anna */
/* rövid név a felületen (Dávid, Kata, Ervin): keresztnév – ha két ismert embernek ugyanaz, a teljes név marad */
function nmShort(n){const full=String(n||'').trim(),nk=((S.crew||[]).find(c=>String(c.name||'').trim()===full)||{}).nick;if(nk)return nk;const f=huFirst(full);if(!f||f===full)return full;
  const all=[...(S.crew||[]).map(c=>c.name),...Object.keys(S.leads||{}),(S.me&&S.me.name)||''].filter(Boolean),same=new Set(all.filter(x=>huFirst(x)===f).map(x=>String(x).trim()));
  if(!all.some(x=>String(x).trim()===full))return full;   // csak a csapat tagjait rövidítjük (az ügyfél neve teljes marad)
  return same.size>1?full:f;}
function huFirst(n){const w=String(n||'').replace(/\([^)]*\)/g,' ').split(',')[0].trim().split(/\s+/).filter(x=>x&&!/^(dr|prof|ifj|id|özv|med|habil)\.?$/i.test(x));return w.length>1?w[1]:w[0]||'';}

/* Meghívások: a helyszíni munkára lépés feltétele, hogy a projekt minden szereplője (projektvezető + szerepkörök) elfogadta a meghívást */
function invMissing(d){const inv=(()=>{const x=d&&d.invites;if(!x)return {};if(typeof x==='string'){try{return JSON.parse(x)||{};}catch(e){return {};}}return x;})();
  const ids=[...new Set([d&&d.lead].concat((d&&d.crew||[]).map(a=>a.crewId)).filter(Boolean))];
  const me=invSelf();return ids.filter(id=>id!==me&&!(inv[id]&&inv[id].st==='yes'&&!inv[id].pre)).map(id=>({id,name:(crewById(id)||{}).name||(S.crewNames||{})[id]||'Ismeretlen',st:inv[id]?(inv[id].pre&&inv[id].st==='yes'?'pre':inv[id].st||'invited'):''}));}   /* az előfoglalás még nem elfogadott meghívás */
/* a bejelentkezett ügyvezető / termelési vezető saját magát nem hívja meg: a saját beosztása elfogadottnak számít */
/* az ügyvezető saját bére: a kifizetés napja mindig a hónapot követő hónap elseje (pl. november → dec. 1.) */
const ceoPayCid=()=>isAdmin()&&S.me&&S.me.crewId?S.me.crewId:'';
const nextMonthFirst=m=>{const y=Number(String(m).slice(0,4)),k=Number(String(m).slice(5,7));return new Date(Date.UTC(y,k,1)).toISOString().slice(0,10);};
function invSelf(){return S.me&&S.me.crewId&&(S.me.role==='admin'||S.me.role==='editor')?S.me.crewId:'';}
/* lépéskor a saját beosztást a háttérben is elfogadottként rögzítjük (e-mail nélkül, mint a „Meghívás” gomb saját magára) */
function invSelfAccept(d){const me=invSelf();if(!me||!d||!d.id)return;const inRole=d.lead===me||(d.crew||[]).some(a=>a.crewId===me);if(!inRole)return;
  const iv=(()=>{const x=d.invites;if(!x)return {};if(typeof x==='string'){try{return JSON.parse(x)||{};}catch(e){return {};}}return x;})()[me];if(iv&&iv.st==='yes'&&!iv.pre)return;
  call('crewInvite',{projectId:d.id,crewId:me,due:'',pre:false}).then(r=>{if(r&&r.project){const i=S.projects.findIndex(x=>x.id===d.id);if(i>=0)S.projects[i]=normProj(r.project);if(S.draft&&S.draft.id===d.id){S.draft.invites=r.project.invites;if(S.draftBase)S.draftBase.invites=r.project.invites;}}}).catch(()=>{});}
/* csendes ellenőrzés (húzás közben): elakadna-e a helyszíni munkára lépés a meghívások miatt */
function invBlocked(d){if(!d)return false;const ids=[d.lead].concat((d.crew||[]).map(a=>a.crewId)).filter(Boolean);return !ids.length||invMissing(d).length>0;}
function invBlock(d){if(!d)return false;const ids=[d.lead].concat((d.crew||[]).map(a=>a.crewId)).filter(Boolean);
  if(!ids.length){toast('⚠️ Előbb oszd be és hívd meg a stábot – helyszíni munkára csak elfogadott meghívásokkal lehet lépni.',true,true);return true;}
  const m=invMissing(d);if(!m.length){invSelfAccept(d);return false;}
  const t=m.map(x=>'• '+x.name+(x.st==='pre'?' (előfoglalás – még véglegesíteni kell)':x.st==='no'?' (nem vállalja)':x.st?' (még nem válaszolt)':' (nincs meghívva)')).join('\n');   /* minden név külön sorban */
  toast('⚠️ Helyszíni munkára csak akkor léphet, ha mindenki elfogadta a meghívást. Hiányzik:\n'+t,true,true);return true;}

/* a Helyszíni munkára lépett, de még meg nem történt (ki nem pipált) helyszíni munka visszahúzható a Tervezésre */
const siteBackOk=d=>!!d&&!ro()&&(d.status||'')==='helyszin'&&!editOnly(d)&&!d.siteOk&&!String(d.stepsDone||'').split(',').includes('helyszin');
/* Automatikus lépés: ha a tervezés minden feltétele teljesül (projektvezető, kötelező alapadatok, mindenki elfogadta a meghívást,
   nincs nyitott figyelmeztetés a projekten), a projekt magától a Helyszíni munkára lép és mentődik. Csak megnyitott, mentett állapotú projektnél. */
function autoSiteStep(){try{const d=S.draft;if(!d||ro()||S.dirty||S.saving>0||!projById(d.id)||(d.status||'tervezes')!=='tervezes')return;
  if(editOnly(d)||!d.lead||missingReq(d).length||invBlocked(d))return;
  if(d.prevStatus==='helyszin')return;   /* kézzel visszahúzták a Tervezésre: az app magától többé nem lépteti tovább */
  if(!(d.crew||[]).length||staffing(d).some(x=>x.have<x.need))return;   /* csak teljes stábbal: a saját magát projektvezetőnek beosztó termelési vezető még nem „mindenki elfogadta” (Dávid, 2026-12-18) */
  if(typeof computeIssues==='function'&&computeIssues().some(i=>!i.prep&&(i.pids||[]).includes(d.id)))return;
  if(autoSiteStep._done===d.id)return;autoSiteStep._done=d.id;
  setDraft({status:'helyszin',stepsDone:ticksUpTo(d,'helyszin')});S._autoStep=d.id;setTimeout(()=>{if(S.dirty)saveDraft();},0);
  toast('✓ Minden feltétel teljesült – a projekt átlépett a Helyszíni munkára');}catch(e){}}

/* „Statiszta” szerep → „Szereplő” (statiszta, modell és beszélő szereplő gyűjtőneve, 2026-11-20): a régi adatokat betöltéskor átnevezzük, mentéskor már az új név megy */
function fixLegacyRoles(){const f=a=>{if(Array.isArray(a))for(let i=0;i<a.length;i++)if(a[i]==='Statiszta')a[i]='Szereplő';};
  (S.crew||[]).forEach(c=>f(c.roles));if(S.cf&&S.cf.role==='Statiszta')S.cf.role='Szereplő';(S.projects||[]).forEach(p=>(p.crew||[]).forEach(x=>{if(x&&x.role==='Statiszta')x.role='Szereplő';}));if(S.draft)(S.draft.crew||[]).forEach(x=>{if(x&&x.role==='Statiszta')x.role='Szereplő';});}

/* a háttér határai az egyértelmű nevű mezőkre, ha a mezőn nincs maxlength (fókuszkor kapja meg) */
const TXT_MAX={location:300,clientAddress:300,address:300,lostReason:300,cc:300,description:5000,message:2000,techPlan:5000,deliveryNotes:3000,siteReport:3000,cancelReason:1000,notes:20000};
document.addEventListener('focusin',e=>{const el=e.target;if(!el||!(el.tagName==='TEXTAREA'||(el.tagName==='INPUT'&&/^(text|search|email|url|tel|)$/.test(el.type||'')))||el.hasAttribute('maxlength'))return;
  const k=el.dataset.field||el.name||String(el.id||'').replace(/^m-/,'');if(TXT_MAX[k])el.setAttribute('maxlength',TXT_MAX[k]);},true);
/* ÁLTALÁNOS SZABÁLY: szöveget nem vágunk le csendben. A maxlength-es mezőknél az írás megáll a határon, és szólunk;
   a túl hosszú beillesztést nem csonkítjuk, hanem megállítjuk (a vágólap tartalma megmarad, rövidíthető). */
(function(){let last=0;const warn=(el,msg)=>{const now=Date.now();if(now-last<2500)return;last=now;try{toast(msg,true);}catch(e){}};
  document.addEventListener('paste',e=>{const el=e.target;if(!el||!(el.tagName==='TEXTAREA'||el.tagName==='INPUT'))return;const max=+el.getAttribute('maxlength');if(!max||max<50)return;
    const add=(e.clipboardData&&e.clipboardData.getData('text'))||'',sel=(el.selectionEnd||0)-(el.selectionStart||0),len=el.value.length-sel+add.length;
    if(len>max){e.preventDefault();warn(el,'A beillesztett szöveg túl hosszú: ebben a mezőben legfeljebb '+max.toLocaleString('hu-HU')+' karakter fér el (most '+len.toLocaleString('hu-HU')+' lenne). Rövidítsd, vagy oszd két részre.');}},true);
  document.addEventListener('input',e=>{const el=e.target;if(!el||!(el.tagName==='TEXTAREA'||el.tagName==='INPUT'))return;const max=+el.getAttribute('maxlength');if(!max||max<50)return;
    if(el.value.length>=max)warn(el,'Elérted a mező határát ('+max.toLocaleString('hu-HU')+' karakter) – innen nem lehet tovább írni.'+(el.closest&&el.closest('.vv-cm-new,.pn-new')&&!el.closest('.q-mb,.dl-ed')?' Ha több mondanivaló van, küldd el, és folytasd egy új hozzászólásban.':' Rövidíts a szövegen, hogy elférjen.'));},true);})();
/* A háttérkód (Apps Script) telepítésének állapota – csak az ügyvezetőnek: ha egy frissítés nem települt (pl. betelt a 200 verzió),
   piros sáv jelzi, hogy a legutóbbi háttér-változások NEM élnek; 185 verzió fölött sárga figyelmeztetés, hogy takarítani kell. */
async function beStatusCheck(){try{if(!isAdmin()||Date.now()-(S._beAt||0)<600000)return;S._beAt=Date.now();
  const r=await fetch('/backend-status.json?'+Date.now(),{cache:'no-store'});if(!r.ok)return;const o=await r.json();let el=document.getElementById('be-status');
  const bad=o&&o.ok===false,warn=o&&o.ok&&Number(o.n)>=185;if(!bad&&!warn){if(el)el.remove();return;}
  if(!el){el=document.createElement('div');el.id='be-status';el.setAttribute('role','alert');el.style.cssText='position:sticky;top:0;z-index:9999;padding:10px 16px;font-size:14px;line-height:1.4;color:#fff;display:flex;gap:12px;align-items:center;flex-wrap:wrap';document.body.prepend(el);}
  el.style.background=bad?'#c62828':'#b26a00';
  el.innerHTML=bad?'⚠️ <b>A háttérkód legutóbbi frissítései nem települtek</b> – '+esc(o.msg||'')+'. Amíg ez fennáll, az új funkciók háttér-része nem működik. Teendő: Apps Script szerkesztő → Projekt előzményei → Verziók tömeges törlése (a régieket), majd szólj Claude-nak.':'⚠️ Az Apps Script verziók száma '+esc(String(o.n))+'/200 – hamarosan takarítani kell (Projekt előzményei → Verziók tömeges törlése).';
  const a=document.createElement('a');a.href='https://script.google.com/home';a.target='_blank';a.rel='noopener';a.textContent='Apps Script megnyitása ↗';a.style.cssText='color:#fff;font-weight:600;text-decoration:underline';el.appendChild(a);}catch(e){}}
/* Külföldi ügyfél jelzése a pénzügyeknél (Ervin, 2026-11-28): EU-s partnernél fordított adózás, EU-n kívülinél áfa nélküli (export) számla – hogy a számlázásnál ne maradjon le */
function clientIntl(name){const k=String(name||'').trim().toLowerCase();if(!k)return null;const c=(S.clients||[]).find(x=>String(x.name||'').trim().toLowerCase()===k);if(!c||!c.country||c.country==='HU')return null;
  const eu=(typeof EU_CC!=='undefined'?EU_CC:[]).includes(c.country),fl=((typeof PH_CC!=='undefined'?PH_CC:[]).find(x=>x[0]===c.country)||[])[1]||'🌍';
  return {cc:c.country,eu,flag:fl,tax:c.tax||'',label:eu?'EU-s partner – fordított adózás':'EU-n kívüli partner – áfa nélküli számla'};}
function intlBadge(name){const x=clientIntl(name);if(!x)return '';
  const tip=x.eu?`Közösségi adószámmal rendelkező EU-s cég${x.tax?' ('+x.tax+')':''}: a számla áfa nélkül, „fordított adózás” megjegyzéssel és a vevő közösségi adószámával megy ki. A pontos áfakódot egyeztesd a könyvelővel.`:`EU-n kívüli cég: a szolgáltatás teljesítési helye általában a vevő országa, így a számla áfa nélkül megy ki. A pontos áfakódot egyeztesd a könyvelővel.`;
  return `<span class="intl-badge${x.eu?'':' noneu'}" data-tip="${esc(tip)}">${x.flag} ${esc(x.label)}</span>`;}

/* Időpont-mezők telefonon/tableten (Ervin, 2026-12-17 – „nem elég intuitív” a számbillentyűzet): érintőképernyőn a rendszer saját óraválasztója
   (iPhone-on görgethető óra/perc) nyílik. Az érték ugyanúgy „ÓÓ:PP”, a mentés és az ellenőrzés változatlan. Asztali gépen marad a gépelés (930 → 09:30). */
const TIME_SEL='input[data-time],input[data-npd],#mform input[name=startTime],#mform input[name=endTime]';
function timePick(root){try{if(!matchMedia('(pointer:coarse)').matches)return;(root.matches&&root.matches(TIME_SEL)?[root]:[...(root.querySelectorAll?root.querySelectorAll(TIME_SEL):[])]).forEach(i=>{if(i.type==='time'||i.readOnly)return;
  const raw=String(i.value||''),v=typeof timeNorm==='function'?timeNorm(raw):raw;i.removeAttribute('maxlength');i.removeAttribute('inputmode');i.type='time';i.step=300;i.value=/^\d\d:\d\d$/.test(v||'')?v:'';i.classList.add('inp-time');});}catch(e){}}
(function(){const go=()=>{timePick(document);if(typeof MutationObserver!=='undefined')new MutationObserver(ms=>{for(const m of ms)for(const n of m.addedNodes)if(n.nodeType===1)timePick(n);}).observe(document.body,{childList:true,subtree:true});};if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',go);else go();})();


/* Sikeres mentés jelzése a Mentés gombon: zöld, pipával, rövid ideig – utána zárható az ablak (Ervin, 2026-12-18) */
function saveOkBtn(form,ms){const b=(form||document).querySelector('button[type=submit]');if(!b)return Promise.resolve();b.dataset.okTxt=b.dataset.okTxt||b.innerHTML;b.classList.add('btn-saved');b.innerHTML='✓ Mentve';b.disabled=true;return new Promise(r=>setTimeout(r,ms||650));}
