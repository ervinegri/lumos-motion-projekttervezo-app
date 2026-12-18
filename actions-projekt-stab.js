'use strict';
/* Szakember hozzáadása: kereshető, csoportosított lista (név + szerepek), a natív legördülő helyett */
if(window.MutationObserver){let acT=0;new MutationObserver(()=>{if(acT)return;acT=requestAnimationFrame(()=>{acT=0;const el=$('add-crew-person');if(el&&!el._cmb)comboSelect(el,'Kezdj el gépelni a nevet…',id=>{const c=crewById(id);return c?(c.roles||[]).join(', '):'';});});}).observe(document.documentElement,{childList:true,subtree:true});}

/* Projekt összesítő: munkatárs hozzárendelése egy munkához → automatikusan bekerül a stábba a szereppel; utómunkánál a vágó kiosztása */
document.addEventListener('change',e=>{const t=e.target,d=S.draft;if(!d||ro()||projLocked())return;
  if(t.dataset&&t.dataset.osRole!==undefined){const id=t.value,role=t.dataset.osRole;if(!id)return;const c=crewById(id),crew=clone(d.crew||[]);
    if(crew.some(a=>a.crewId===id&&a.role===role)){toast('Már be van osztva ebben a szerepben.',true);render(true);return;}
    crew.push({crewId:id,role});setDraft({crew});toast((c?c.name:'')+' beosztva: '+role+' – megjelent a Stáb és eszközöknél');return;}
  if(t.dataset&&t.dataset.osCut){const k=t.dataset.osCut,id=t.value,crew=clone(d.crew||[]),et=etWithField(d),grp=k==='er_post_n'&&erSplit(d)?erKeys(d).concat(['er_post_n']):[k];const prevOwn=Object.keys(et).filter(x=>(et[x]||[]).some(y=>grp.includes(y)));Object.keys(et).forEach(x=>{et[x]=et[x].filter(y=>!grp.includes(y));});   /* több helyszínnél: az összes helyszín egyszerre */
    if(id){const fo=k==='foto_db';if(!crew.some(a=>a.crewId===id&&a.role===(fo?'Fotós':'Vágó')))crew.push({crewId:id,role:fo?'Fotós':'Vágó'});et[id]=(et[id]||[]).concat(grp.length>1?grp.filter(x=>x!=='er_post_n'):[k]);}   // fotók utómunkája: a fotós fotósként marad
    /* akit levettünk erről a vágnivalóról, és nem maradt más utómunkája: a „Vágó” szerepkör is lekerül róla (különben üresen a stábban marad) –
       kivéve, ha helyszíni vágó, vagy már elfogadta a meghívást (őt a ⚙ menüből, értesítéssel lehet levenni) */
    let dropped=[];prevOwn.filter(x=>x!==id).forEach(x=>{if((et[x]||[]).some(y=>!/^f_/.test(y)))return;const iv=(d.invites||{})[x];if(iv&&iv.st==='yes'&&iv.via!=='self')return;if(typeof onsiteCut==='function'&&onsiteCut(d,x))return;
      const i=crew.findIndex(a=>a.crewId===x&&a.role==='Vágó');if(i>=0){crew.splice(i,1);dropped.push(x);}});
    const y0=scrollY;setDraft({crew,editTasks:et});if(dropped.length&&!id)toast(dropped.map(x=>(crewById(x)||{}).name||'').join(', ')+' – a Vágó szerepkör is lekerült (nincs más vágnivalója)');requestAnimationFrame(()=>scrollTo(0,y0));
    const c=crewById(id);if(id)toast((c?c.name:'')+(k==='foto_db'?' készíti – ':' vágja – ')+(postTasks(d).find(x=>x.k===k)||{}).label);}});

/* Kártyánkénti szakember (Ervin, 2026-12-02): egy kártya (k fajta i. darabja) gazdájának beállítása a már frissített piszkozaton.
   Videó: a fajta eddigi vágója a többi kártyán megmarad (kártyánkénti bejegyzésként), ez az egy kártya a kiválasztotté; egyetlen darabnál a fajta kiosztása változik.
   Előadások utómunkája: helyszínenként (er_post_n_rN). Fotók: a fotós. Nyersanyag átadása: a projekt egy munkatársa (v_nyers). */
function postAssign(d,k,i,id){const crew=clone(d.crew||[]),et=etWithField(d),strip=f=>Object.keys(et).forEach(x=>{et[x]=et[x].filter(y=>!f(y));});let role='Vágó',prev=[];
  if(k==='x_nyersVetel'){prev=[nyersOwner(d)];strip(y=>y==='v_nyers');if(id)et[id]=(et[id]||[]).concat(['v_nyers']);role='';}
  else if(k==='foto_db'){prev=taskOwners(d,'foto_db');strip(y=>y==='foto_db');if(id)et[id]=(et[id]||[]).concat(['foto_db']);role='Fotós';}
  else if(k==='er_post_n'){const tk=erSplit(d)?erKey(i):'er_post_n';prev=[unitOwner(d,k,i)];strip(y=>y===tk);if(id)et[id]=(et[id]||[]).concat([tk]);}
  else{const n=unitN(d,k),pre='v_'+k+'_',key=unitKey(k,i);prev=Array.from({length:Math.max(n,i)},(_,j)=>unitOwner(d,k,j+1));
    if(n<=1){strip(y=>y===k||y.indexOf(pre)===0);if(id)et[id]=(et[id]||[]).concat([k]);}
    else{const to=taskOwners(d,k)[0]||'';if(to)for(let j=1;j<=n;j++){if(j!==i&&!unitOv(d,k,j))et[to]=(et[to]||[]).concat([unitKey(k,j)]);}
      strip(y=>y===k||y===key);if(id)et[id]=(et[id]||[]).concat([key]);}}
  if(id&&role&&!crew.some(a=>a.crewId===id&&a.role===role))crew.push({crewId:id,role});
  const dropped=[];[...new Set(prev.filter(Boolean))].filter(x=>x!==id).forEach(x=>{if((et[x]||[]).some(y=>!/^f_/.test(y)))return;const iv=(d.invites||{})[x];if(iv&&iv.st==='yes'&&iv.via!=='self')return;if(typeof onsiteCut==='function'&&onsiteCut(d,x))return;
    const j=crew.findIndex(a=>a.crewId===x&&a.role==='Vágó');if(j>=0){crew.splice(j,1);dropped.push(x);}});
  Object.keys(et).forEach(x=>{if(!et[x].length)delete et[x];});return {crew,editTasks:et,dropped};}
document.addEventListener('change',e=>{const t=e.target,d=S.draft;if(!t.dataset||!d||ro()||projLocked())return;let k,i=1;
  if(t.dataset.osUnit!==undefined){k=t.dataset.osUnit;i=Number(t.dataset.i)||1;}else if(t.dataset.osNyers!==undefined)k='x_nyersVetel';else return;
  const id=t.value,r=postAssign(d,k,i,id),y0=scrollY;setDraft({crew:r.crew,editTasks:r.editTasks});if(id){const sv=(projById(d.id)||{}).videos||[],vv=sv.find(x=>x.id===k+'-'+i);if(vv&&vv.nl){delete vv.nl;call('videoSet',{projectId:d.id,id:vv.id,nl:false}).catch(()=>{});}}requestAnimationFrame(()=>scrollTo(0,y0));const c=crewById(id);
  toast(id?(c?c.name:'')+(k==='x_nyersVetel'?' adja át a nyersanyagot':' vágja ezt a videót'):'A kártyáról lekerült a szakember'+(r.dropped.length?' – '+r.dropped.map(x=>(crewById(x)||{}).name||'').join(', ')+' Vágó szerepköre is (nincs más vágnivalója)':''));});

/* Ajánlói jutalék: projektopció – ki kap ajánlói jutalékot (külön sor az Egyéb költségek között) */
document.addEventListener('change',e=>{const t=e.target,d=S.draft;if(!d||!canSeeFees())return;
  if(t.dataset&&t.dataset.refToggle!==undefined){if(t.checked){(S.refOn=S.refOn||{})[d.id]=true;render(true);setTimeout(()=>{const s=$('ref-add');const i=s&&s.parentNode.querySelector('.cmb-in');if(i)i.focus();},80);}
    else{const n=(d.fees||[]).filter(f=>f.kind==='fixed'&&f.key==='ref').length;const off=()=>{if(S.refOn)delete S.refOn[d.id];setDraft({fees:(d.fees||[]).filter(f=>!(f.kind==='fixed'&&f.key==='ref'))});};
      if(n)confirmModal('Ajánlói jutalék törlése',`${n} ajánlói jutalék sor kikerül a díjtáblázatból. Biztosan?`,'Törlés',async()=>off());else off();render(true);}return;}
  if(t.id==='ref-add'&&t.value){const id=t.value,c=crewById(id);if((d.fees||[]).some(f=>f.kind==='fixed'&&f.key==='ref'&&f.refCrewId===id)){toast('Neki már van ajánlói jutalék sora.',true);return;}
    {const F=(d.fees||[]).slice(),row={kind:'fixed',key:'ref',refCrewId:id,name:(c?c.name:'Szakember')+' ajánlói jutaléka',amount:'',rent:''},j=F.findIndex(f=>f.kind==='fixed'&&/^egyeb/.test(f.key||''));if(j>=0)F.splice(j,0,row);else F.push(row);setDraft({fees:F});}   /* az „Egyéb tétel” sor marad az utolsó */toast((c?c.name:'')+' ajánlói jutaléka bekerült az Egyéb költségek közé – add meg az összeget');}});
ACT['ref-del']=b=>{const d=S.draft;if(!d)return;setDraft({fees:(d.fees||[]).filter(f=>!(f.kind==='fixed'&&f.key==='ref'&&f.refCrewId===b.dataset.id))});};

document.addEventListener('change',e=>{if(e.target.id!=='lead-pick'||!S.draft||!e.target.value)return;const c=crewById(e.target.value);setDraft({lead:e.target.value});toast((c?c.name:'')+' lett a projektvezető');});

/* editTasks összeállítása: a vágók mostani (akár kimondatlan) utómunkái + a terepi kiosztások (f_ kulcsok) megmaradnak */
function etWithField(d){const et0=editTasksOf(d),et={};Object.keys(et0).forEach(id=>{const f=(et0[id]||[]).filter(k=>/^[fv]_/.test(k));   /* terepi (f_) és kártyánkénti (v_) kiosztások */if(f.length)et[id]=f.slice();});
  cutterIds(d).forEach(id=>{et[id]=(et[id]||[]).concat(taskKeysOf(d,id));});return et;}
/* Eszköz kézi átadása (hozzárendelés / áthúzás): ha az eszköz egy terem kameraszögén van, a szög operatőre az új gazda lesz –
   így a Szolgáltatások rész is frissül, és az eszköz nem ugrik vissza a terem operatőréhez (Ervin, 2026-11-30). Visszaadja a módosított feladat-listát (vagy null). */
function eqSlotClaim(d,itemId,to){if(!d||!itemId)return null;const keys=[];recRoomsOf(d).forEach(r=>Object.keys(ROOM_EQ).forEach(k=>{if(roomEq(r,k).concat(roomLens(r,k)).includes(itemId))keys.push(r.id+'_'+k);}));if(!keys.length)return null;
  const et=etWithField(d);let ch=false;keys.forEach(key=>{const f='f_'+key;Object.keys(et).forEach(id=>{if(id!==to&&(et[id]||[]).includes(f)){et[id]=et[id].filter(x=>x!==f);ch=true;}});if(to&&!(et[to]||[]).includes(f)){(et[to]=et[to]||[]).push(f);ch=true;}});return ch?et:null;}
/* Terepi feladat kiosztása az összesítőben: a munkatárs a szereppel a stábba is bekerül; újra kiválasztva lekerül a feladatról */
document.addEventListener('change',e=>{const t=e.target,d=S.draft;if(!t.dataset||t.dataset.osField===undefined||!d||ro()||projLocked())return;const k=t.dataset.osField,role=opRoleFor(k,t.dataset.role),id=t.value;if(!id)return;
  const et=etWithField(d),crew=clone(d.crew||[]),c=crewById(id),has=(et[id]||[]).includes('f_'+k);
  if(has){et[id]=et[id].filter(x=>x!=='f_'+k);if(!et[id].length)delete et[id];toast((c?c.name:'')+' lekerült erről a feladatról');}
  else{et[id]=(et[id]||[]).concat(['f_'+k]);if(role&&!crew.some(a=>a.crewId===id&&a.role===role)){const gi=OP_SUB.includes(role)?crew.findIndex(a=>a.crewId===id&&a.role==='Operatőr'):-1;if(gi>=0)crew[gi]={crewId:id,role};else crew.push({crewId:id,role});}toast((c?c.name:'')+' beosztva: '+(t.dataset.label||role));}
  const y0=scrollY;setDraft({crew,editTasks:et});requestAnimationFrame(()=>scrollTo(0,y0));});

/* Stábkártya: a kártya bármely üres részére kattintva is megnyílik a szerkesztés (nem csak a ceruzával) */
document.addEventListener('click',e=>{const card=e.target.closest('.crew-card[data-crew-card]');if(!card||ro()||e.defaultPrevented)return;
  if(e.target.closest('button,a,input,select,textarea,label,[data-action]'))return;if(String(window.getSelection&&window.getSelection())!=='')return;   // gomb / másolás / link / kijelölés marad
  const b=card.querySelector('[data-action="edit-crew"]');if(b)b.click();});

/* „Vágó a helyszínen” ↔ a vágó kártyáján a „Helyszíni vágó”: egymást kapcsolják. Bekapcsoláskor a már beosztott vágó kapja a helyszíni feladatot
   (ha még senki), kikapcsoláskor lekerül róla. Véglegesített (zárolt) csapatnál a beosztáshoz nem nyúlunk. */
function onsiteCutCh(d,on){const ch={editOnsite:on};if(crewLocked(d))return ch;
  const et=etWithField(d),K='f_x_vago',owners=Object.keys(et).filter(id=>(et[id]||[]).includes(K));
  if(on){if(owners.length)return ch;const cut=[...new Set((d.crew||[]).filter(a=>a.role==='Vágó').map(a=>a.crewId))][0];if(!cut)return ch;
    et[cut]=(et[cut]||[]).concat([K]);ch.editTasks=et;const c=crewById(cut);setTimeout(()=>toast((c?c.name:'A vágó')+' beosztva: Vágó a helyszínen'),0);}
  else if(owners.length){owners.forEach(id=>{et[id]=et[id].filter(x=>x!==K);if(!et[id].length)delete et[id];});ch.editTasks=et;}
  return ch;}

/* Szolgáltatások: zárolt csapatnál a beosztás gombjára kattintva feloldás (indoklással), majd a választó azonnal lenyílik */
ACT['svc-unlock']=b=>{const d=S.draft;if(!d)return;const [t,k,ui]=String(b.dataset.pick||'').split(':'),sel=t==='n'?'select[data-os-nyers]':t==='f'?`select[data-os-field="${k}"]`:t==='u'?`select[data-os-unit="${k}"][data-i="${ui}"]`:`select[data-os-cut="${k}"]`;
  ACT['crew-edit']();let n=0;const iv=setInterval(()=>{n++;if(n>600||!S.draft||S.draft.id!==d.id){clearInterval(iv);return;}if(!(S.crewEdit||{})[d.id])return;clearInterval(iv);
    setTimeout(()=>{const s=document.querySelector(sel);if(!s)return;const i=s.parentNode.querySelector('.cmb-in')||s;i.scrollIntoView({block:'center'});i.focus();},80);},100);};

/* Előadásrögzítés termenként: terem hozzáadása / törlése / átnevezése, kamerák ki-be és darabszám */
function roomsEdit(fn){const d=S.draft;if(!d||ro()||projLocked())return;const first=!Array.isArray(d.recRooms),rooms=clone(recRoomsOf(d));if(fn(rooms)===false)return;const ch=roomsPatch(rooms);
  if(first){const et=etWithField(d);let mv=false;Object.keys(et).forEach(id=>{et[id]=et[id].map(k=>{const m=/^f_(er_total|er_close|er_crowd|er_slides)$/.exec(k);if(m&&rooms[0]){mv=true;return 'f_'+rooms[0].id+'_op';}return k;});et[id]=[...new Set(et[id])];});if(mv)ch.editTasks=et;}   // régi beosztás az első teremhez
  const y0=scrollY;setDraft(ch);requestAnimationFrame(()=>scrollTo(0,y0));}
const roomId=rooms=>{let id;do{id='r'+Math.random().toString(36).slice(2,8);}while(rooms.some(r=>r.id===id));return id;};
ACT['room-add']=()=>{roomsEdit(rooms=>{const id=roomId(rooms);(S._roomKeep=S._roomKeep||{})[id]=1;rooms.push({id,name:'',er_total:0,er_close:0,er_crowd:0,er_slides:0});});
  setTimeout(()=>{const L=document.querySelectorAll('.room-name');const x=L[L.length-1];if(x)x.focus();},60);};
ACT['room-del']=b=>{const d=S.draft;if(!d)return;const rooms=recRoomsOf(d),i=rooms.findIndex(r=>r.id===b.dataset.r);if(i<0)return;const r=rooms[i];
  const go=()=>roomsEdit(R=>{R.splice(R.findIndex(x=>x.id===r.id),1);const d2=S.draft,et=etWithField(d2);let ch=false;Object.keys(et).forEach(id=>{const n=et[id].filter(k=>k.indexOf('f_'+r.id+'_')!==0);if(n.length!==et[id].length){ch=true;et[id]=n;if(!n.length)delete et[id];}});if(ch)S.draft.editTasks=et;});
  if(roomCams(r).length)confirmModal('Helyszín törlése',`Törlöd: <b>${esc(roomName(r,i))}</b>? A kamerái és a beosztott operatőrei is lekerülnek róla.`,'Igen, törlöm',async()=>go());else go();};
ACT['room-eq-add']=b=>roomsEdit(rooms=>{const r=rooms.find(x=>x.id===b.dataset.r),k=b.dataset.k;if(!r)return false;const eq=roomEq(r,k);if(eq.length>=(ROOM_CNT[k]||1))return false;eq.push('');r[k]=eq.length;r[k+'_eq']=eq;});
ACT['room-eq-del']=b=>{const rid=b.dataset.r,k=b.dataset.k,i=Number(b.dataset.i),d=S.draft;
  if(k==='er_close'&&d){const r0=recRoomsOf(d).find(x=>x.id===rid),n=r0?roomEq(r0,k).length:0;if(n>1){const et=etWithField(d);   // a levett közeli kamera operatőre lekerül, a későbbiek egy hellyel feljebb lépnek
    Object.keys(et).forEach(id=>{et[id]=et[id].map(x=>{const m=new RegExp('^f_'+rid+'_er_close_(\\d+)$').exec(x);if(!m)return x;const j=Number(m[1])-1;return j===i?'':j>i?'f_'+rid+'_er_close_'+j:x;}).filter(Boolean);if(!et[id].length)delete et[id];});setDraft({editTasks:et});}}
  roomsEdit(rooms=>{const r=rooms.find(x=>x.id===rid);if(!r)return false;const eq=roomEq(r,k),l=roomLens(r,k);if(eq.length<2)return false;eq.splice(i,1);l.splice(i,1);r[k]=eq.length;r[k+'_eq']=eq;r[k+'_lens']=l;});};
ACT['room-step']=b=>roomsEdit(rooms=>{const r=rooms.find(x=>x.id===b.dataset.r),k=b.dataset.k;if(!r)return false;r[k]=Math.max(1,Math.min(ROOM_CNT[k]||1,num(r[k])+Number(b.dataset.d)));});
document.addEventListener('change',e=>{const t=e.target;if(!t.dataset)return;
  if(t.dataset.roomCam){const k=t.dataset.k,rid=t.dataset.roomCam,on=t.checked;roomsEdit(rooms=>{const r=rooms.find(x=>x.id===rid);if(!r)return false;r[k]=on?1:0;});
    if(!on){const d=S.draft,et=etWithField(d),key='f_'+rid+'_'+k;let ch=false;Object.keys(et).forEach(id=>{if(et[id].includes(key)){ch=true;et[id]=et[id].filter(x=>x!==key);if(!et[id].length)delete et[id];}});if(ch)setDraft({editTasks:et});}return;}
  if(t.dataset.roomLens){const rid=t.dataset.roomLens,k=t.dataset.k,i=Number(t.dataset.i),id=t.value;roomsEdit(rooms=>{const r=rooms.find(x=>x.id===rid);if(!r)return false;const l=roomLens(r,k);l[i]=id;r[k+'_lens']=l;});
    const d=S.draft;if(id&&d&&!(d.equipment||[]).some(e=>e.itemId===id&&(e.crewId||'')===camOwner(d,rid,k,i))){const op=camOwner(d,rid,k,i);S._noTick=1;try{setDraft({equipment:(d.equipment||[]).concat([{itemId:id,qty:1,crewId:op}])});}finally{S._noTick=0;}const it=itemById(id);toast((it?it.name:'Az objektív')+' bekerült a projekt eszközei közé.');}
    return;}
  if(t.dataset.roomEq){const rid=t.dataset.roomEq,k=t.dataset.k,i=Number(t.dataset.i),id=t.value;roomsEdit(rooms=>{const r=rooms.find(x=>x.id===rid);if(!r)return false;const eq=roomEq(r,k);eq[i]=id;r[k+'_eq']=eq;});
    const d=S.draft;if(id&&d&&!(d.equipment||[]).some(e=>e.itemId===id&&(e.crewId||'')===camOwner(d,rid,k,i))){const op=camOwner(d,rid,k,i);S._noTick=1;try{setDraft({equipment:(d.equipment||[]).concat([{itemId:id,qty:1,crewId:op}])});}finally{S._noTick=0;}const it=itemById(id);toast((it?it.name:'A kamera')+' bekerült a projekt eszközei közé'+(op?' – '+((crewById(op)||{}).name||'')+' viszi':'')+'.');}   // a kiválasztott kamera az eszközlistára is felkerül
    return;}
  if(t.dataset.roomIn){const rid=t.dataset.roomIn,k=t.dataset.k;let n=parseInt(String(t.value).replace(/\D/g,''),10);roomsEdit(rooms=>{const r=rooms.find(x=>x.id===rid);if(!r)return false;r[k]=Math.max(1,Math.min(ROOM_CNT[k]||1,isFinite(n)?n:1));});return;}
  if(t.dataset.roomName){const rid=t.dataset.roomName,v=String(t.value||'').trim().slice(0,60);roomsEdit(rooms=>{const r=rooms.find(x=>x.id===rid);if(!r||r.name===v)return false;r.name=v;});}});

/* Szolgáltatások: egy választó = egy ember (annyi választó, ahány ember kell). A fotós kiválasztásakor a fotók utómunkáját is ő kapja (ha még senki). */
document.addEventListener('change',e=>{const t=e.target,d=S.draft;if(!t.dataset||t.dataset.osSlot===undefined||!d||ro()||projLocked())return;
  const k=t.dataset.osSlot,i=Number(t.dataset.i)||0,role=opRoleFor(t.dataset.osSlot,t.dataset.role),id=t.value,cur=slotOwners(d,k)[i]||'';if(id===cur)return;
  const et=etWithField(d),crew=clone(d.crew||[]),K='f_'+k,KS=slotKeys(d,k);
  if(cur){et[cur]=(et[cur]||[]).filter(x=>!KS.includes(x));if(!et[cur].length)delete et[cur];}
  if(id){et[id]=(et[id]||[]).concat([K]);if(role&&!crew.some(a=>a.crewId===id&&a.role===role)){const gi=role!=='Operatőr'&&OP_SUB.includes(role)?crew.findIndex(a=>a.crewId===id&&a.role==='Operatőr'):-1;if(gi>=0)crew[gi]={crewId:id,role};else crew.push({crewId:id,role});}}   /* a sima „Operatőr” szerep a konkrét típusra cserélődik */
  let extra='';
  const ex=editTasksOf(d);if(k==='x_foto'&&id&&num(d.foto_db)>0&&!Object.keys(ex).some(x=>x!==id&&(ex[x]||[]).includes('foto_db'))&&!(et[id]||[]).includes('foto_db')){   // fotós → a fotók utómunkája is az övé
    Object.keys(et).forEach(x=>{et[x]=et[x].filter(y=>y!=='foto_db');if(!et[x].length)delete et[x];});et[id]=(et[id]||[]).concat(['foto_db']);extra=' + fotók utómunkája';}
  const ch={crew,editTasks:et};if(k==='x_vago'){const any=Object.keys(et).some(x=>(et[x]||[]).includes(K));ch.editOnsite=any;}   /* helyszíni vágó jelölő a kártyán is */
  const c=crewById(id||cur),y0=scrollY;setDraft(ch);requestAnimationFrame(()=>scrollTo(0,y0));
  toast(id?(c?c.name:'')+' beosztva: '+(t.dataset.label||role)+extra:(c?c.name:'')+' lekerült erről a feladatról');});

/* Extrák: egy „＋ Hozzáadás…” menüből (extra, kedvezmény, továbbszámlázott költség, ajánlói jutalék) */
/* Utómunka kártyák (2026-12-02): az „Utómunka hozzáadása” kártyán kategória → típus → ki végzi (Ervin: ne ugorjon el, kérje tovább a szakembert) */
/* videó elnevezése az utómunka-kártyán (Ervin, 2026-12-04): a már létező videó azonnal átnevezve; az új (még nem mentett) kártyánál a név a projekt mentése után kerül rá */
ACT['pc-rename']=b=>{const d=S.draft;if(!d||ro())return;const card=b.closest('.pc-card'),bx=card&&card.querySelector('.pc-name>b');if(!bx||bx.querySelector('input'))return;const vid=b.dataset.vid,key=d.id+'|'+vid;
  const sv=(projById(d.id)||{}).videos||[],v=sv.find(x=>x.id===vid),cur=(S._pcNm||{})[key]||(v&&v.name)||bx.textContent.trim();
  const inp=document.createElement('input');inp.className='inp pc-nm-in';inp.maxLength=120;inp.value=cur;bx.textContent='';bx.appendChild(inp);
  const okB=document.createElement('button');okB.type='button';okB.className='btn primary small pc-nm-ok';okB.textContent='✓ Mentés';okB.addEventListener('mousedown',e=>e.preventDefault());okB.addEventListener('click',e=>{e.stopPropagation();fin(true);});bx.appendChild(okB);
  inp.focus();inp.select();let done=false;
  const fin=async ok=>{if(done)return;done=true;const nm=inp.value.trim();if(!ok||!nm||nm===cur){render(true);return;}
    if(!v){(S._pcNm=S._pcNm||{})[key]=nm;render(true);toast('✏️ A név a projekt mentésekor kerül rá');return;}
    S._pcNm=S._pcNm||{};S._pcNm[key]=nm;render(true);
    try{const r=await call('videoSet',{projectId:d.id,id:vid,name:nm});const pr2=r&&r.project;if(pr2){const i=S.projects.findIndex(x=>x.id===d.id);if(i>=0)S.projects[i]=normProj(pr2);[S.draft,S.draftBase].forEach(x=>{if(x&&x.id===d.id)['videos','updatedAt','updatedBy'].forEach(f=>{x[f]=pr2[f];});});}delete S._pcNm[key];render(true);toast('✏️ Átnevezve');}
    catch(e){delete S._pcNm[key];render(true);handleErr(e);}};
  inp.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Enter'){e.preventDefault();fin(true);}else if(e.key==='Escape'){e.preventDefault();fin(false);}});inp.addEventListener('blur',()=>fin(true));inp.addEventListener('click',e=>e.stopPropagation());};
/* mentés után: az új kártyákra adott nevek rákerülnek a létrejött videókra */
function pcNmApply(saved){const N=S._pcNm||{},P=[];{const L=S._pcLater||{};Object.keys(L).forEach(k=>{const [pid,vid]=k.split('|');if(pid!==saved.id)return;if(!(saved.videos||[]).some(x=>x.id===vid))return;delete L[k];P.push(call('videoSet',{projectId:pid,id:vid,nl:true}).then(r=>{const pr2=r&&r.project;if(pr2){const i=S.projects.findIndex(x=>x.id===pid);if(i>=0)S.projects[i]=normProj(pr2);[S.draft,S.draftBase].forEach(x=>{if(x&&x.id===pid)['videos','updatedAt','updatedBy'].forEach(f=>{x[f]=pr2[f];});});render(true);}}).catch(handleErr));});}Object.keys(N).forEach(k=>{const [pid,vid]=k.split('|');if(pid!==saved.id)return;const v=(saved.videos||[]).find(x=>x.id===vid);if(!v)return;const nm=N[k];delete N[k];if(v.name===nm)return;
  P.push(call('videoSet',{projectId:pid,id:vid,name:nm}).then(r=>{const pr2=r&&r.project;if(pr2){const i=S.projects.findIndex(x=>x.id===pid);if(i>=0)S.projects[i]=normProj(pr2);[S.draft,S.draftBase].forEach(x=>{if(x&&x.id===pid)['videos','updatedAt','updatedBy'].forEach(f=>{x[f]=pr2[f];});});render(true);}}).catch(handleErr));});return Promise.all(P);}
/* új kártya: a pCloud-mappája rögtön létrejön (a végleges névvel), nem csak az első feltöltéskor (Ervin, 2026-12-14) */
function pcNewDirs(pid,ids){if(!ids||!ids.length||ro())return;call('pcVidEnsure',{projectId:pid,ids}).then(r=>{if(r&&r.made&&r.made.length)toast('☁️ pCloud-mappa létrehozva: '+r.made.join(', '));else if(r&&r.note)toast('☁️ pCloud: '+r.note,true);}).catch(e=>toast('☁️ A pCloud-mappát nem sikerült létrehozni: '+((e&&e.message)||e),true));}
ACT['pc-add-open']=b=>{const pid=(b&&b.dataset&&b.dataset.pid)||(S.draft&&S.draft.id);
  /* a tábláról / sávablakból: a projekt oldala nyílik meg, és ott rögtön kinyílik a hozzáadó kártya (Ervin, 2026-12-15 – „nem működik az utómunka hozzáadása”) */
  if(pid&&!(S.draft&&S.draft.id===pid&&S.projectId===pid)){ACT['vv-proj-open']({dataset:{id:pid}});let n=0;const w=()=>{if(S.draft&&S.draft.id===pid&&S.projectId===pid){ACT['pc-add-open']({dataset:{pid}});setTimeout(()=>{const c=document.querySelector('.pc-add-card');if(c)c.scrollIntoView({block:'center',behavior:'smooth'});},120);return;}if(++n<50)setTimeout(w,100);};setTimeout(w,100);return;}
  const d=S.draft;if(!d)return;postUnlock(d);S.pcAdd={pid:d.id,cat:'',k:''};render(true);setTimeout(()=>{const s=document.querySelector('select[data-pc-cat]'),i=s&&s.parentNode.querySelector('.cmb-in');if(i)i.focus();},60);};
ACT['pc-cat-re']=()=>{if(S.pcAdd){S.pcAdd.cat='';S.pcAdd.k='';}render(true);setTimeout(()=>{const s=document.querySelector('select[data-pc-cat]'),i=s&&s.parentNode.querySelector('.cmb-in');if(i)i.focus();},60);};
/* zárolt utómunka (már meghívott vágó): hozzáadás / törlés előtt magától feloldja – visszazáráskor jön az értesítő-ajánlat (Ervin, 2026-12-04) */
function postUnlock(d){try{if(!svcLockOf(d,'post').on)return;if(!crewPast(d)&&svcLockWho(d,'post').length)noticeSnapTake(d.id);svcEditMap('post')[d.id]=true;}catch(e){}}
ACT['bd-del']=b=>{const k=b.dataset.k,nm=b.dataset.nm||'',vid=b.dataset.vid,pid=b.dataset.pid;
  if(vid){const full=!!b.dataset.full,T='Kártya törlése',M='Törlöd: „'+nm+'”?'+(full?' A rajta lévő munka (hozzászólások, verziók, link) is törlődik.':'')+' A megrendelt darabszám eggyel csökken. A pCloudon a kártya mappája / fájljai is törlődnek (a pCloud kukájából visszaállíthatók).',
      go=async()=>{try{const r=await call('videoRemove',{projectId:pid,id:vid});const p2=r&&r.project;if(p2){const i=S.projects.findIndex(x=>x.id===pid);if(i>=0)S.projects[i]=normProj(p2);[S.draft,S.draftBase].forEach(x=>{if(x&&x.id===pid)Object.keys(p2).forEach(f=>{if(/^(videos|editTasks|updatedAt|updatedBy|foto_db|er_post|er_post_n|int_sarok|interju|int_resztvevo|aftermovie|short60|short30|short15|er_summary|er_clips)$/.test(f))x[f]=p2[f];});});}render(true);toast('🗑️ Törölve: '+nm+(r&&r.pc&&r.pc.done?' · pCloud: '+r.pc.done+' a kukába':''));if(r&&r.pc&&r.pc.err)toast('☁️ A pCloudon nem sikerült törölni: '+r.pc.err,true);}catch(e){handleErr(e);}};
    if($('mform'))confirmLayer(T,'<p style="margin:0">'+esc(M)+'</p>','Törlés',(bt,l)=>{l.remove();go();});else confirmModal(T,M,'Törlés',go);return;}
  const go=()=>{postUnlock(S.draft);ACT['pc-del']({dataset:{k}});};if($('mform'))confirmLayer('Kártya törlése','<p style="margin:0">Törlöd: „'+esc(nm)+'”?</p>','Törlés',(bt,l)=>{l.remove();go();});else confirmModal('Kártya törlése','Törlöd: „'+nm+'”?','Törlés',go);};
ACT['pc-type-re']=()=>{if(S.pcAdd){S.pcAdd.k='';S.pcAdd.nm='';}render(true);};
ACT['pc-add-x']=()=>{S.pcAdd=null;render(true);};   /* félbehagyott hozzáadás bezárása (Ervin, 2026-12-04) */
function pcAddDo(k,who){const d=S.draft;if(!k||!d||ro()||projLocked())return;{const ni=document.querySelector('input[data-pc-nm]');S.pcAdd0={nm:ni&&ni.value.trim()!==String(ni.dataset.def||'')?ni.value:''};}S.pcAdd=null;
  let pt;if(k==='x_nyersVetel'||k==='x_nyersTarolas')pt={[k]:true};else if(k==='foto_db')pt=fotoN(d)>0?{foto_db:FOTO_DEF}:Object.assign(stepPatch(d,'x_foto_n',1),{foto_db:FOTO_DEF});   /* fotózás nélkül: a helyszíni fotós is bekerül */else if(k==='er_subs')pt=stepPatch(d,'er_subs',1);
  else{const it=pcItem(k);if(!it)return;const cur=pcCount(d,k);if(cur>=it.max){toast('Ebből legfeljebb '+it.max+' lehet.',true);render(true);return;}pt=stepPatch(d,k,cur+1);}
  const i=pcItem(k)&&k!=='er_subs'?pcCount(Object.assign({},d,pt),k):1;
  {const nm=String((S.pcAdd0&&S.pcAdd0.nm)||'').trim();S.pcAdd0=null;if(nm&&pcItem(k)&&k!=='er_subs')(S._pcNm=S._pcNm||{})[d.id+'|'+k+'-'+i]=nm;}   /* létrehozáskor adott név (Ervin, 2026-12-04) – mentés után kerül a videóra */
  if(who){const r=postAssign(Object.assign({},d,pt),k,i,who);pt=Object.assign({},pt,{crew:r.crew,editTasks:r.editTasks});}
  else if(k!=='x_nyersVetel'&&k!=='x_nyersTarolas'&&k!=='foto_db'&&k!=='er_subs')(S._pcLater=S._pcLater||{})[d.id+'|'+k+'-'+i]=1;   /* „Később választok”: ne kapja meg magától senki (Ervin, 2026-12-15) */
  setDraft(pt);const c=crewById(who);
  if(pt.i_sarok)toast('🎤 Az „Interjúsarok” felvétel is bekerült a helyszíni munkák közé (a vágáshoz rögzítés kell).');else if(pt.x_foto_n&&!fotoN(d))toast('📷 A „Fotós a helyszínen” is bekerült a terepi feladatok közé (a fotó utómunkájához fotózás kell).');else if(pt.er_creative)toast('🎥 A „Kreatív kamera” is bekerült a helyszíni munkák közé (az aftermovie-hoz felvétel kell).');else if(c)toast(pcLabel(k)+' – '+c.name);}
document.addEventListener('input',e=>{const t=e.target;if(t&&t.dataset&&t.dataset.pcNm!==undefined&&S.pcAdd)S.pcAdd.nm=t.value;});
document.addEventListener('keydown',e=>{const t=e.target;if(e.key==='Enter'&&t&&t.dataset&&t.dataset.pcNm!==undefined){e.preventDefault();const s=document.querySelector('select[data-pc-who]'),i=s&&s.parentNode.querySelector('.cmb-in');if(i)i.focus();}});
document.addEventListener('change',e=>{const t=e.target;if(!t.dataset||!S.draft)return;const pid=S.draft.id;
  if(t.dataset.pcCat!==undefined){S.pcAdd={pid,cat:t.value||'',k:''};render(true);setTimeout(()=>{const s=document.querySelector('select[data-pc-type]'),i=s&&s.parentNode.querySelector('.cmb-in');if(i)i.focus();},60);return;}   /* kategória után ugyanott a típus (Ervin, 2026-12-04) */
  if(t.dataset.pcType!==undefined){const k=t.value;if(!k)return;if(pcNeedsWho(k)){S.pcAdd={pid,cat:(S.pcAdd||{}).cat,k};render(true);setTimeout(()=>{const n=document.querySelector('input[data-pc-nm]');if(n){n.focus();n.select();return;}const s=document.querySelector('select[data-pc-who]'),i=s&&s.parentNode.querySelector('.cmb-in');if(i)i.focus();},60);return;}pcAddDo(k,'');return;}
  if(t.dataset.pcWho!==undefined){const v=t.value;if(!v)return;pcAddDo((S.pcAdd||{}).k,v==='__later'?'':v);}});
document.addEventListener('change',e=>{const t=e.target;if(!t.dataset||t.dataset.exMenu===undefined)return;const v=t.value;t.value='';if(!v||!S.draft)return;
  if(v==='ref'){(S.refOn=S.refOn||{})[S.draft.id]=true;render(true);setTimeout(()=>{const s=$('ref-add');const i=s&&s.parentNode.querySelector('.cmb-in');if(i)i.focus();},80);return;}
  if(v==='sales'){(S.salesOn=S.salesOn||{})[S.draft.id]=true;render(true);setTimeout(()=>{const s=$('sales-sel');const i=s&&s.parentNode.querySelector('.cmb-in');if(i)i.focus();},80);return;}
  if(v==='free'){setDraft({projectValue:0});toast('🎁 Nem fizetős projekt');return;}
  if(isFree(S.draft)&&['plus','le','tov','sajat','org'].includes(v)){setDraft({projectValue:null});toast('A projekt újra fizetős – add meg a nettó szerződött értéket.');}   // fizetős tétel a nem fizetős projekten: visszaáll fizetősre
  if(v==='org'){if(ACT['org-add'])ACT['org-add']();setTimeout(()=>{const s=$('org-sel');const i=s&&s.parentNode.querySelector('.cmb-in');if(i)i.focus();},80);return;}
  ACT['extra-add']({dataset:v==='le'?{le:'1'}:v==='tov'?{tov:'1'}:v==='sajat'?{sajat:'1'}:{}});});
/* A fejléc magassága (a ragadós projektcímhez), és árnyék, amikor a cím fent ragad */
(()=>{const setH=()=>{const t=document.querySelector('.topbar'),v=$('viewBanner');if(!t)return;const th=t.offsetHeight,vh=v&&!v.classList.contains('hidden')?v.offsetHeight:0;   // a sárga „nézet” sáv is fent marad: a ragadós elemek alatta kezdődnek
    document.documentElement.style.setProperty('--tbh0',th+'px');document.documentElement.style.setProperty('--tbh',(th+vh)+'px');};
  window.addEventListener('resize',setH);setTimeout(setH,0);setInterval(setH,3000);
  try{const ro=new ResizeObserver(setH);const t=document.querySelector('.topbar'),v=$('viewBanner');if(t)ro.observe(t);if(v){ro.observe(v);new MutationObserver(setH).observe(v,{attributes:true,attributeFilter:['class']});}}catch(e){}
  /* görgetéskor a projekt neve fent marad: vékony sáv a fejléc alatt, amikor a cím kicsúszik a képből */
  const bar=()=>{let b=$('ptbar');if(!b){b=document.createElement('div');b.id='ptbar';b.className='ptbar';b.innerHTML='<div class="ptbar-in"><button type="button" class="ptbar-back" data-action="back" aria-label="Vissza">←</button><b></b><span></span></div>';b.querySelector('b').onclick=()=>scrollTo({top:0,behavior:'smooth'});(document.querySelector('.topbar')||document.body).appendChild(b);}return b;};   // a felső sávon belül: rugózáskor együtt mozognak, nem válnak szét
  const upd=()=>{const d=document.querySelector('.dtitle');const b=$('ptbar');if(!d||ro()){   // szakember nézetben nincs ragadós címsáv: a cím a többi tartalommal görgetődik
if(b)b.classList.remove('on');return;}const top=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--tbh'))||58,on=(()=>{const r=d.getBoundingClientRect();if(r.height)return r.bottom<top;   /* gépen a .dtitle csak csoportosít (display:contents, nincs saját doboza) – ilyenkor a név és a leírás alja számít */
      return Math.max(...[...d.querySelectorAll('h2,.sub,.cal,.back-ic')].map(x=>x.getBoundingClientRect().bottom).concat([-1]))<top;})();
    const x=bar();if(on){const h=d.querySelector('h2'),sub=d.querySelector('.sub');const t=h?h.childNodes[0].textContent.trim():'',st=sub?sub.textContent.trim():'',lh=h?[...h.querySelectorAll('.proj-lock,.sec-master')].map(x=>x.outerHTML).join(''):'';if(x._t!==t+st+lh){x._t=t+st+lh;x.querySelector('b').textContent=t;x.querySelector('span').textContent=st;let L=x.querySelector('.ptbar-lk');if(!L){L=document.createElement('span');L.className='ptbar-lk';x.querySelector('.ptbar-in b').after(L);}L.innerHTML=lh;}   /* a projekt lakatja a ragadós címsávban is (Ervin, 2026-12-04) */}{const bb=x.querySelector('.ptbar-back'),db=d.querySelector('[data-action=back]');if(bb){bb.hidden=!db;if(db){const l=db.getAttribute('aria-label')||'Vissza';if(bb.getAttribute('aria-label')!==l){bb.setAttribute('aria-label',l);bb.dataset.tip=db.dataset.tip||'';}}}}   /* vissza gomb a ragadós címsávban is (Ervin, 2026-12-13) */x.classList.toggle('on',on);};
  window.addEventListener('scroll',upd,{passive:true});setInterval(upd,1500);})();

document.addEventListener('change',e=>{if(e.target&&e.target.id==='org-sel'&&e.target.value==='__new'&&S.draft&&isAdmin()){e.stopImmediatePropagation();e.target.value='';   // új szervező: felvétel az Ügyfelek közé, majd kiválasztjuk
  const before=new Set((S.clients||[]).map(c=>c.id)),pid=S.draft.id;newClientModal(null,null,true);let n=0;const iv=setInterval(()=>{n++;const nc=(S.clients||[]).find(c=>!before.has(c.id));
    if(nc&&S.draft&&S.draft.id===pid){clearInterval(iv);setDraft({extras:(S.draft.extras||[]).map(x=>x.kind==='org'?Object.assign({},x,{clientId:nc.id,name:nc.name}):x)});toast('Szervező: '+nc.name);}
    else if(n>600||(n>10&&!$('mform')))clearInterval(iv);},200);}},true);
document.addEventListener('change',e=>{if(e.target&&e.target.id==='org-sel'&&S.draft&&isAdmin()){const c=(S.clients||[]).find(x=>x.id===e.target.value);S.draft.extras=(S.draft.extras||[]).map(x=>x.kind==='org'?Object.assign({},x,{clientId:c?c.id:'',name:c?c.name:''}):x);setDraft({extras:S.draft.extras});}});
document.addEventListener('change',async e=>{const t=e.target;if(!t||!t.dataset||(t.dataset.vidSt===undefined&&t.dataset.vidEd===undefined))return;
  const pid=S.projectId||(S.draft&&S.draft.id),id=t.dataset.vidSt!==undefined?t.dataset.vidSt:t.dataset.vidEd;if(!pid||!id)return;
  if(t.dataset.vidSt!==undefined&&t.value==='ellen'){const p0=projById(pid),v0=p0&&(p0.videos||[]).find(x=>x.id===id);if(v0)t.value=v0.st;reviewModal(pid,id);return;}   // belső ellenőrzés: kinek, link, megjegyzés
  const a={projectId:pid,id};if(t.dataset.vidSt!==undefined)a.st=t.value;else a.editor=t.value;
  try{const r=await call('videoSet',a);const pr2=r&&r.project;if(pr2){const k=S.projects.findIndex(x=>x.id===pid);if(k>=0)S.projects[k]=normProj(pr2);   // a szerkesztés alatt lévő űrlapot nem írjuk felül: csak a videók és a lépés frissül
      [S.draft,S.draftBase].forEach(d=>{if(d&&d.id===pid){['videos','status','leadvaAt','stepsDone','updatedAt','updatedBy'].forEach(f=>{d[f]=pr2[f];});}});}
    render(true);toast('Videó frissítve');}catch(err){handleErr(err);render(true);}});
document.addEventListener('change',e=>{if(e.target&&e.target.id==='cal-cutter'){S.cal.cutter=e.target.value==='__all'?'':e.target.value;render(true);}});

document.addEventListener('change',e=>{if(e.target&&e.target.id==='m-category'){const f=$('m-fmtF');if(f)f.hidden=!/^(Kamera|Objektív)/i.test(e.target.value);}});

/* Visszaállítás a kiküldött (véglegesített) állapotra: szerepek, eszközök, munkanapok úgy, ahogy a munkatársak megkapták */
ACT['crew-revert']=()=>{const d=S.draft,f=d&&d.crewFinal;if(!d||ro()||!f||!f.sigs||!Array.isArray(f.ids))return;
  confirmModal('Visszaállítás a kiküldött állapotra','A stáb szerepei és munkanapjai visszaállnak arra, amit a munkatársak a véglegesítéskor megkaptak (az eszközök maradnak – azokat az eszközlistával küldöd). Az azóta felvett szakemberek lekerülnek. (Mentés előtt még visszavonható.)','Visszaállítás',()=>{
    const crew=[],eq=[],days={};let lead='';
    f.ids.forEach(id=>{const s=crewSigParse(f.sigs[id]);s.roles.forEach(r=>{if(r==='Projektvezető')lead=id;else crew.push({crewId:id,role:r});});if(s.days.length)days[id]=s.days;});
    closeModal();setDraft({lead:lead||d.lead,crew,crewDays:Object.keys(days).length?days:d.crewDays});toast('Visszaállítva a kiküldött állapotra – mentsd el.');});};   // az eszközök maradnak (azokat az eszközlista kezeli); a lekerült tagok eszközei gazdátlanok lesznek
/* Lépések húzással: az aktuális lépés kártyáját a következő (vagy egy későbbi) lépésre húzva halad a projekt */
(()=>{let from=null;
  document.addEventListener('dragstart',e=>{const c=e.target.closest&&e.target.closest('.stage.stage-drag');if(!c)return;from=c.dataset.v;c.classList.add('dragging');try{e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain','stage:'+from);}catch(_){}});
  let noAt=null;   /* tiltott célra húzva (pl. meghívások nincsenek elfogadva): áthúzott jel, elengedéskor középen a magyarázat */
  const blockedTo=v=>{const d=S.draft;return !!d&&!ro()&&['helyszin',...POST_STAGES,'atadva'].includes(v)&&['egyeztetes','tervezes',''].includes(d.status||'')&&invBlocked(d);};
  document.addEventListener('dragend',()=>{const nb=noAt;noAt=null;from=null;document.querySelectorAll('.stage.dragging,.stage.drop-hi,.stage.drop-no').forEach(x=>x.classList.remove('dragging','drop-hi','drop-no'));if(nb&&S.draft)invBlock(S.draft);});
  document.addEventListener('dragover',e=>{if(!from)return;const t=e.target.closest&&e.target.closest('.stage.stage-target');document.querySelectorAll('.stage.drop-hi,.stage.drop-no').forEach(x=>{if(x!==t)x.classList.remove('drop-hi','drop-no');});if(!t){noAt=null;return;}e.preventDefault();
    if(blockedTo(t.dataset.v)){try{e.dataTransfer.dropEffect='none';}catch(_){}t.classList.add('drop-no');noAt=t.dataset.v;return;}noAt=null;t.classList.add('drop-hi');});
  document.addEventListener('drop',e=>{if(!from)return;const t=e.target.closest&&e.target.closest('.stage.stage-target');const cur=from;from=null;document.querySelectorAll('.stage.dragging,.stage.drop-hi').forEach(x=>x.classList.remove('dragging','drop-hi'));if(!t)return;e.preventDefault();
    if(ro()){if(t.dataset.v==='jovahagyas'&&cur==='utomunka')cutDeliverModal();return;}   // vágó: a leadás ablaka (link + értesítés)
    const d=S.draft;if(!d||ro())return;const ids=[...document.querySelectorAll('.stages .stage[data-v]')].map(x=>x.dataset.v),ci=ids.indexOf(cur),ti=ids.indexOf(t.dataset.v);if(cur==='atadva'&&ti<ci&&projUnlocked(d)){ACT.stage({dataset:{v:t.dataset.v}});return;}if(cur==='helyszin'&&t.dataset.v==='tervezes'&&siteBackOk(d)){ACT.stage({dataset:{v:'tervezes'}});return;}   /* még meg nem történt helyszíni munka → vissza a Tervezésre */if(ti<=ci)return;   /* felnyitott Kész projekt: visszahúzás az előző lépésre */
    const done=new Set(String(d.stepsDone||'').split(',').filter(Boolean)),TK=['tervezes','helyszin','utomunka','jovahagyas'];
    const to=t.dataset.v,st0=d.status||'',k0=d.stepsDone||'';
    try{if(ti===ci+1&&TK.includes(cur)&&!done.has(cur))ACT['step-done']({dataset:{v:cur}});   // a következő lépésre: mintha kipipálnád (a beszámoló, nyersanyag-levél stb. ugyanúgy feljön)
      else if(cur==='helyszin'&&to==='utomunka'&&typeof rawPending==='function'&&rawPending(d)&&rawEditors(d).length)rawAskModal(()=>ACT.stage({dataset:{v:to}}));   /* a helyszíni munka már ki volt pipálva, de a nyersanyag még nincs fent: most is rákérdez */
      else ACT.stage({dataset:{v:to}});}catch(err){console.error('Lépés áthúzása',err);toast('A lépést nem sikerült áthúzni: '+(err&&err.message||err),true);return;}
    /* soha ne maradjon néma: ha semmi nem nyílt meg és nem is változott semmi, megmondjuk */
    setTimeout(()=>{const D=S.draft;if(!D||document.querySelector('#modalRoot .mbox')||($('toast')&&$('toast').classList.contains('show')))return;if((D.status||'')!==st0||(D.stepsDone||'')!==k0)return;
      toast('A projekt nem lépett tovább – nézd meg a fenti piros jelzéseket (pl. hiányzó adat, stáb véglegesítése), vagy pipáld ki a lépést a kártyán.',true);},700);});})();

/* Eszköz áthúzása egyik munkatárs kártyájáról a másikra (vagy a közös eszközökhöz). Leltári és bérelt eszköz is (a saját eszköz a tulajdonosánál marad).
   Elfogadott meghívásnál is: a két érintett kártya módosíthatóvá válik, mentéskor mindketten e-mailt kapnak a változásról (Ervin, 2026-11-30). */
(()=>{let from=null,kind='eq';const clr=()=>document.querySelectorAll('.pcrew.eq-drop-hi').forEach(x=>x.classList.remove('eq-drop-hi'));
  const L=()=>kind==='rent'?(S.draft.rentals||[]):(S.draft.equipment||[]);
  document.addEventListener('dragstart',e=>{const r=e.target.closest&&e.target.closest('.eqrow[data-eq-drag],.eqrow[data-rent-drag]');if(!r||ro()||!S.draft)return;kind=r.dataset.rentDrag!=null?'rent':'eq';from=Number(kind==='rent'?r.dataset.rentDrag:r.dataset.eqDrag);r.classList.add('dragging');try{e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',kind+':'+from);}catch(_){}});
  document.addEventListener('dragend',()=>{document.querySelectorAll('.eqrow.dragging').forEach(x=>x.classList.remove('dragging'));clr();from=null;});
  const tgt=e=>{if(from==null)return null;const c=e.target.closest&&e.target.closest('.pcrew[data-eq-drop]');if(!c)return null;const it=L()[from];if(!it||(it.crewId||'')===c.dataset.eqDrop)return null;return c;};
  /* nem helyszíni munkatárs (csak vágó, remote vezető…) nem kaphat eszközt: az eszköz az eredeti gazdájánál marad (Ervin, 2026-11-30) */
  const offSite=c=>{const to=c&&c.dataset.eqDrop;return !!to&&!!S.draft&&!onSiteIds(S.draft).has(to)&&!((S.draft.crew||[]).some(a=>a.crewId===to)&&feeSales(S.draft,to));};
  /* sorrend: bármelyik eszközsorra húzva elé / mögé kerül – a saját / bérelt és a raktári eszközök közös sorrendben (ord), másik kártyán is (Ervin, 2026-12-04) */
  const rowInfo=r=>r.dataset.rentDrag!=null?{k:'rent',i:Number(r.dataset.rentDrag)}:{k:'eq',i:Number(r.dataset.eqDrag)};
  const rowT=e=>{if(from==null)return null;const r=e.target.closest&&e.target.closest('.eqrow[data-eq-drag],.eqrow[data-rent-drag]');if(!r)return null;const ri=rowInfo(r);if(ri.k===kind&&ri.i===from)return null;
    const src=L()[from],dl=ri.k==='rent'?(S.draft.rentals||[]):(S.draft.equipment||[]),dst=dl[ri.i];if(!src||!dst)return null;if((dst.crewId||'')!==(src.crewId||'')){const c=r.closest('.pcrew[data-eq-drop]');if(!c||offSite(c))return null;}return r;};
  const rowClr=()=>document.querySelectorAll('.eqrow.eq-ins-before,.eqrow.eq-ins-after').forEach(x=>x.classList.remove('eq-ins-before','eq-ins-after'));
  /* élő előnézet: húzás közben a sor már a helyére csúszik (Ervin, 2026-12-04) */
  let moved=false;const dragEl=()=>document.querySelector('.eqrow.dragging');
  document.addEventListener('dragstart',()=>{moved=false;},true);
  document.addEventListener('dragover',e=>{const el=dragEl();if(el&&e.target.closest&&(e.target.closest('.eqrow.dragging')||(()=>{const c=e.target.closest('.pcrew[data-eq-drop]'),s0=from!=null&&S.draft?L()[from]:null;return c&&s0&&(s0.crewId||'')===c.dataset.eqDrop&&!e.target.closest('.eqrow');})())){e.preventDefault();e.stopImmediatePropagation();return;}
    const r=rowT(e);if(!r)return;e.preventDefault();e.stopImmediatePropagation();try{e.dataTransfer.dropEffect='move';}catch(_){}const b=r.getBoundingClientRect(),after=e.clientY>b.top+b.height/2;
    if(el&&r!==el){if(after){if(r.nextElementSibling!==el)r.after(el);}else if(r.previousElementSibling!==el)r.before(el);moved=true;}clr();},true);
  /* félrehúzott állapotban, érvényes hely nélkül elengedve: a sor láthatóan visszacsúszik a helyére (Ervin, 2026-12-04) */
  document.addEventListener('dragend',()=>{if(!moved)return;moved=false;const el=dragEl(),sel=from==null?'':(kind==='rent'?'.eqrow[data-rent-drag="'+from+'"]':'.eqrow[data-eq-drag="'+from+'"]'),r0=el?el.getBoundingClientRect():null;
    setTimeout(()=>{render(true);if(!sel||!r0)return;requestAnimationFrame(()=>{const n=document.querySelector(sel);if(!n)return;const r1=n.getBoundingClientRect(),dx=r0.left-r1.left,dy=r0.top-r1.top;if(!dx&&!dy)return;
      n.style.transition='none';n.style.transform=`translate(${dx}px,${dy}px)`;n.style.position='relative';n.style.zIndex='5';n.style.boxShadow='0 8px 20px rgba(16,25,35,.18)';
      requestAnimationFrame(()=>{n.style.transition='transform .32s cubic-bezier(.2,.8,.2,1), box-shadow .32s';n.style.transform='';n.style.boxShadow='';setTimeout(()=>{n.style.transition='';n.style.position='';n.style.zIndex='';},360);});});},0);},true);
  document.addEventListener('drop',e=>{const el=dragEl();let r=null,after=false;
    if(moved&&el){const isRow=x=>x&&x.classList&&x.classList.contains('eqrow')&&(x.dataset.eqDrag!=null||x.dataset.rentDrag!=null);let n=el.nextElementSibling;while(n&&!isRow(n))n=n.nextElementSibling;if(n){r=n;after=false;}else{let q=el.previousElementSibling;while(q&&!isRow(q))q=q.previousElementSibling;if(q){r=q;after=true;}}}
    if(!r){r=rowT(e);if(r)after=r.classList.contains('eq-ins-after');}
    if(!r&&from!=null&&S.draft){const c=e.target.closest&&e.target.closest('.pcrew[data-eq-drop]'),src0=L()[from];if(c&&src0&&(src0.crewId||'')===c.dataset.eqDrop){const rows=[...c.querySelectorAll('.eqrow[data-eq-drag],.eqrow[data-rent-drag]')].filter(x=>!x.classList.contains('dragging'));if(rows.length){r=rows[rows.length-1];after=true;}}}   /* a saját kártya üres részére: a lista végére */
    if(!r)return;
    moved=false;e.preventDefault();e.stopImmediatePropagation();rowClr();clr();const d=S.draft;if(!d||ro()||projLocked()||eqLocked(d))return;
    const EQ=clone(d.equipment||[]),RE=clone(d.rentals||[]),ri=rowInfo(r),src=(kind==='rent'?RE:EQ)[from],dst=(ri.k==='rent'?RE:EQ)[ri.i];const sk=kind;from=null;if(!src||!dst)return;
    const fromCid=src.crewId||'',to=dst.crewId||'',move=fromCid!==to;S.eqPersonEdit=S.eqPersonEdit||{};[fromCid,to].forEach(cid=>{if(cid)S.eqPersonEdit[d.id+'|'+cid]=true;});
    const nm=sk==='rent'?(src.name||'Eszköz'):((itemById(src.itemId)||{}).name||'Eszköz');let et=null;
    if(move&&sk==='eq'){const j=EQ.findIndex(x=>x!==src&&x.itemId===src.itemId&&(x.crewId||'')===to);if(j>=0){EQ[j].qty=num(EQ[j].qty)+num(src.qty);EQ.splice(EQ.indexOf(src),1);et=eqSlotClaim(d,src.itemId,to);setDraft(Object.assign({equipment:EQ},et?{editTasks:et}:{}));toast(nm+' → '+((crewById(to)||{}).name||'')+' – mentsd a módosítást');return;}et=eqSlotClaim(d,src.itemId,to);}
    if(move)src.crewId=to;
    /* a célkártya közös sorrendje */
    const isR=x=>RE.includes(x);let rk=0;const eqRank=new Map();EQ.forEach(x=>{if((x.crewId||'')===to&&x!==src)eqRank.set(x,rk++);});
    const ordOf=x=>isR(x)?((x.pos!=null&&x.pos!==''?Number(x.pos)-0.5:1000)+RE.indexOf(x)*0.001):eqRank.get(x);
    const all=EQ.concat(RE).filter(x=>(x.crewId||'')===to&&x!==src).sort((a,b)=>ordOf(a)-ordOf(b));
    let k=all.indexOf(dst);if(after)k++;all.splice(k,0,src);
    /* tárolás: a raktári eszközök tömb-sorrendje + a saját / bérelt eszköz „pos”-a (hányadik raktári eszköz elé kerül) */
    const eqT=all.filter(x=>!isR(x)),first=EQ.findIndex(x=>(x.crewId||'')===to||x===src);const restEQ=EQ.filter(x=>!eqT.includes(x));const at=first<0?restEQ.length:Math.min(restEQ.length,EQ.slice(0,first).filter(x=>!eqT.includes(x)).length);restEQ.splice(at,0,...eqT);EQ.length=0;restEQ.forEach(x=>EQ.push(x));
    let ne=0;all.forEach(x=>{if(isR(x))x.pos=ne;else ne++;});const reT=all.filter(isR),restRE=RE.filter(x=>!reT.includes(x));RE.length=0;restRE.concat(reT).forEach(x=>RE.push(x));
    setDraft(Object.assign({equipment:EQ,rentals:RE},et?{editTasks:et}:{}));if(move)toast(nm+' → '+((crewById(to)||{}).name||'')+' – mentsd a módosítást');},true);
  document.addEventListener('dragend',rowClr);
  document.addEventListener('dragover',e=>{const c=tgt(e);if(!c)return;e.preventDefault();if(offSite(c)){try{e.dataTransfer.dropEffect='none';}catch(_){}clr();return;}try{e.dataTransfer.dropEffect='move';}catch(_){}if(!c.classList.contains('eq-drop-hi')){clr();c.classList.add('eq-drop-hi');}});
  document.addEventListener('drop',e=>{const c=tgt(e);clr();if(!c)return;e.preventDefault();const d=S.draft;if(!d||ro()||projLocked()||eqLocked(d))return;
    if(offSite(c)){const it=L()[from],own=it&&it.crewId?(crewById(it.crewId)||{}).name:'';from=null;toast(`${(crewById(c.dataset.eqDrop)||{}).name||'Ő'} nincs a helyszínen, nem kaphat eszközt – az eszköz ${own?own+' kártyáján':'a helyén'} maradt.`,true);return;}
    const to=c.dataset.eqDrop,list=clone(L()),src=list[from];if(!src)return;const fromCid=src.crewId||'';from=null;
    S.eqPersonEdit=S.eqPersonEdit||{};[fromCid,to].forEach(cid=>{if(cid)S.eqPersonEdit[d.id+'|'+cid]=true;});   // elfogadott meghívásnál: a kártya módosíthatóvá válik (mentéskor értesítés megy)
    let name='';
    if(kind==='rent'){src.crewId=to;name=src.name||'Bérelt eszköz';setDraft({rentals:list});}
    else{const j=list.findIndex((x,k)=>x.itemId===src.itemId&&(x.crewId||'')===to);if(j>=0){list[j].qty=num(list[j].qty)+num(src.qty);list.splice(list.indexOf(src),1);}else src.crewId=to;const it=itemById(src.itemId);name=it?it.name:'Eszköz';const et=eqSlotClaim(d,src.itemId,to);setDraft(et?{equipment:list,editTasks:et}:{equipment:list});}
    const who=to?(crewById(to)||{}).name:'a közös eszközökhöz';if(typeof toast==='function')toast(`${name} → ${who} – mentsd a módosítást`);});
})();

/* Több választós legördülő: gépeléssel szűr, és ahol engedett (data-add), Enterrel új elemet is fel lehet venni */
(()=>{const lbls=w=>[...w.querySelectorAll('.msel-pop label')];
  const filt=(w,q)=>{const fq=fold(q.trim());lbls(w).forEach(l=>{l.hidden=!!fq&&!fold(l.textContent).includes(fq);});const ad=w.querySelector('.msel-add');if(!ad)return;
    const exact=lbls(w).some(l=>fold(l.textContent.trim())===fq);if(w.dataset.add&&fq&&!exact){ad.hidden=false;ad.innerHTML=`<button type="button" class="msel-addbtn">＋ „${esc(q.trim())}” hozzáadása</button>`;}else{ad.hidden=true;ad.innerHTML='';}};
  const addNew=(w,q)=>{const v=q.trim();if(!v)return;const nm=w.dataset.msel,ex=lbls(w).find(l=>fold(l.textContent.trim())===fold(v));
    if(ex){const cb=ex.querySelector('input');if(!cb.checked){cb.checked=true;cb.dispatchEvent(new Event('change',{bubbles:true}));}}
    else{const l=document.createElement('label');l.innerHTML=`<input type="checkbox" name="${esc(nm)}" value="${esc(v)}" checked>${esc(v)}`;w.querySelector('.msel-pop').appendChild(l);l.querySelector('input').dispatchEvent(new Event('change',{bubbles:true}));}
    const qi=w.querySelector('.msel-q');qi.value='';filt(w,'');qi.focus();};
  document.addEventListener('input',e=>{if(!e.target.classList||!e.target.classList.contains('msel-q'))return;filt(e.target.closest('.msel'),e.target.value);});
  document.addEventListener('keydown',e=>{if(!e.target.classList||!e.target.classList.contains('msel-q'))return;const w=e.target.closest('.msel');
    if(e.key==='Enter'){e.preventDefault();e.stopPropagation();const vis=lbls(w).filter(l=>!l.hidden);if(w.dataset.add)addNew(w,e.target.value);else if(vis.length===1){const cb=vis[0].querySelector('input');cb.checked=!cb.checked;cb.dispatchEvent(new Event('change',{bubbles:true}));e.target.value='';filt(w,'');}}
    else if(e.key==='Escape'){const pop=w.querySelector('.msel-pop');pop.hidden=true;w.classList.remove('open');}},true);
  document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('.msel-addbtn');if(!b)return;e.preventDefault();const w=b.closest('.msel');addNew(w,w.querySelector('.msel-q').value);});
})();

/* „Feltöltve a NAS-ra”: ha van vágó, akinek kell, jön az értesítő; különben csak kipipálja */
/* Munkatársi szerződés feltöltése: kiválasztás vagy behúzás után azonnal (több fájl is mehet egyszerre) */
// a megnevezés a fájlnévből: ismert iratok (szerződések, egyéni vállalkozói igazolás, kamarai igazolás…), egyébként a fájlnév maga
const cdocTitle=n=>{n=String(n||'');const b=n.replace(/\.[a-z0-9]{2,5}$/i,'');
  return /m[oó]dos[ií]t/i.test(b)?'Szerződésmódosítás':/mell[eé]klet/i.test(b)?'Szerződés melléklet':/keret/i.test(b)?'Keretszerződés':/megb[ií]z/i.test(b)?'Megbízási szerződés':/v[aá]llalkoz[aá]si/i.test(b)?'Vállalkozási szerződés':
    /(^|[^a-z])(evb|evny|uevb)([^a-z]|$)|egy[eé]ni.?v[aá]llalkoz/i.test(b)?'Egyéni vállalkozói igazolás':/kamar/i.test(b)?'Kamarai igazolás':/szerz/i.test(b)?'Szerződés':
    /nda|titoktart/i.test(b)?'Titoktartási nyilatkozat':(b.replace(/[_]+/g,' ').replace(/\s+/g,' ').trim()||'Dokumentum');};
async function crewDocUpload(cid,files){files=[...(files||[])].filter(Boolean);if(!files.length)return;const zone=document.querySelector('.cdoc-drop'),fn=$('cdoc-fn');
  const big=files.find(f=>f.size>30*1024*1024);if(big){toast(big.name+': a fájl legfeljebb 30 MB lehet.',true);return;}
  if(zone)zone.classList.add('busy');let ok=0;
  try{for(const f of files){if(fn)fn.textContent='⏳ Feltöltés: '+f.name+(files.length>1?` (${ok+1}/${files.length})`:'')+'…'+(f.size>2e6?' Nagyobb fájlnál ez akár 1 perc is lehet – ne zárd be az ablakot.':'');
      const tt=($('cdoc-title')||{}).value||'';const r=await call('crewDocSave',{crewId:cid,title:(files.length===1&&tt.trim())||cdocTitle(f.name),signedAt:($('cdoc-date')||{}).value||'',b64:await readB64(f),name:f.name,mime:f.type||'application/octet-stream'});
      S.crewDocs=r.crewDocs||S.crewDocs;ok++;}
    const c=crewById(cid),sec=$('cdoc');if(sec&&c)sec.outerHTML=crewDocSection(c);render(true);toast(ok>1?ok+' szerződés feltöltve':'Szerződés feltöltve');}
  catch(e){handleErr(e);if(fn)fn.textContent=ok?ok+' fájl feltöltve, a többi nem sikerült.':'A feltöltés nem sikerült – próbáld újra.';const c=crewById(cid);if(ok&&c){const sec=$('cdoc');if(sec)sec.outerHTML=crewDocSection(c);render(true);}}
  finally{const z=document.querySelector('.cdoc-drop');if(z)z.classList.remove('busy');}}
document.addEventListener('change',e=>{if(e.target&&e.target.id==='cdoc-file'){const fs=e.target.files;crewDocUpload(e.target.dataset.id,fs);}});
['dragenter','dragover'].forEach(ev=>document.addEventListener(ev,e=>{const z=e.target.closest&&e.target.closest('#mform')&&document.querySelector('.cdoc-drop');if(!z||!e.dataTransfer||![...e.dataTransfer.types].includes('Files'))return;e.preventDefault();e.dataTransfer.dropEffect='copy';z.classList.add('over');}));
document.addEventListener('dragleave',e=>{const z=document.querySelector('.cdoc-drop');if(z&&(!e.relatedTarget||!e.relatedTarget.closest||!e.relatedTarget.closest('#mform')))z.classList.remove('over');});
document.addEventListener('drop',e=>{const z=document.querySelector('.cdoc-drop');if(!z||!e.target.closest||!e.target.closest('#mform')||!e.dataTransfer||!e.dataTransfer.files.length)return;e.preventDefault();z.classList.remove('over');crewDocUpload(z.dataset.id,e.dataTransfer.files);});

ACT['cl-open-proj']=b=>{closeModal();openProject(b.dataset.id);};

/* Szervezői jutalék kikapcsolása a fejléc jelölőjével (ugyanúgy, mint az ajánlói jutaléknál) */
document.addEventListener('change',e=>{const t=e.target;if(!t.dataset||t.dataset.orgToggle===undefined||t.checked)return;ACT['extra-del']({dataset:{i:t.dataset.orgToggle}});});

ACT['free-off']=()=>{if(!S.draft||!isAdmin())return;setDraft({projectValue:null});setTimeout(()=>{const e=$('f-projectValue');if(e)e.focus();},50);};

/* Értékesítői jutalék: az értékesítő kiválasztása / levétele (az Értékesítés fül szerződött lehetősége) */
function commPendApply(){const P=S._commPend||{};Object.keys(P).forEach(pid=>{const d=(S.deals||[]).find(x=>x.projectId===pid&&x.stage==='nyert');if(d)d.commManual=P[pid];});}   /* a még mentés alatt álló jutalék % ne vesszen el egy közben érkező válasz miatt */
async function projSalesSet(ownerId){const p=S.draft||projById(S.projectId);if(!p)return;
  {const d=typeof projDeal==='function'?projDeal(p):null,sp=(S.salesPeople||[]).find(x=>x.userId===ownerId)||{},nm=sp.name||(((S.crew||[]).find(c=>'crew:'+c.id===ownerId))||{}).name||'';   // azonnal látszik, a szerver a háttérben ment
    if(ownerId){if(d){d.ownerId=ownerId;d.ownerName=nm;}else (S.deals=S.deals||[]).push({id:'tmp-'+p.id,projectId:p.id,stage:'nyert',ownerId,ownerName:nm,title:p.name||'',client:p.client||''});   // ideiglenes lehetőség: az Összeg és a Jutalék mező azonnal megjelenik
      render(true);setTimeout(()=>{const i=$('f-salesPct');if(i){i.focus();i.select&&i.select();}},60);}
    toast(ownerId?'Értékesítő: '+nm:'Értékesítői jutalék levéve');}
  try{const r=await call('projSales',{projectId:p.id,ownerId:ownerId||''});if(r.deals){S.deals=r.deals;commPendApply();}if(r.salesPeople)S.salesPeople=r.salesPeople;if(!ownerId&&S.salesOn)delete S.salesOn[p.id];render(true);}catch(e){handleErr(e);render(true);}}
document.addEventListener('change',e=>{const t=e.target;if(!t)return;
  if(t.id==='sales-sel'&&isAdmin()){projSalesSet(t.value);return;}
  if(t.dataset&&t.dataset.salesToggle!==undefined&&!t.checked&&isAdmin()){const p=S.draft||projById(S.projectId);if(p&&projDeal(p))projSalesSet('');else{if(S.salesOn&&p)delete S.salesOn[p.id];render(true);}}});

/* Értékesítői jutalék kézzel: % vagy Ft (a beírt Ft pontosan megmarad); üres = az értékesítő sávos szabálya. Gépelés közben a másik mező azonnal frissül. */
document.addEventListener('input',e=>{const t=e.target;if(!t.dataset||(t.dataset.salesPct===undefined&&t.dataset.salesFt===undefined))return;const p=S.draft||projById(S.projectId);if(!p)return;const b=salesBase(p);
  if(t.dataset.salesPct!==undefined){const n=parseFloat(String(t.value).replace(/[^\d,.]/g,'').replace(',','.')),o=$('f-salesFt');if(o)o.value=isFinite(n)?moneyFmt(Math.round(b*n/100)):'';}
  else{const ft=Number(String(t.value).replace(/\D/g,'')),o=$('f-salesPct');if(o)o.value=b>0&&String(t.value).trim()?String(Math.round(ft/b*10000)/100).replace('.',','):'';}});
/* A jutalék a többi módosítással együtt, a mentés-sávval mentődik (Mentés / ⌘S); Elvetésre visszaáll */
document.addEventListener('change',e=>{const t=e.target;if(!t.dataset||(t.dataset.salesPct===undefined&&t.dataset.salesFt===undefined)||!isAdmin())return;const p=S.draft||projById(S.projectId);if(!p)return;
  let val='';const raw=String(t.value||'').trim();
  if(raw!==''){if(t.dataset.salesPct!==undefined){const n=parseFloat(raw.replace(/[^\d,.]/g,'').replace(',','.'));if(!isFinite(n)){toast('Érvénytelen érték.',true);return;}val=String(Math.round(n*100)/100);}else val='ft:'+Number(raw.replace(/\D/g,''));}
  const d=projDeal(p);if(!d)return;if(!S._commDraft||S._commDraft.pid!==p.id)S._commOrig={pid:p.id,v:d.commManual};
  d.commManual=val;S._commDraft={pid:p.id,val};if(!S.dirty){S.dirty=true;}renderChrome();});
async function commSave(cd){S._commPend=S._commPend||{};S._commPend[cd.pid]=cd.val;const tk=S._commTk=(S._commTk||0)+1;
  try{const r=await call('projSalesComm',{projectId:cd.pid,pct:cd.val});if(tk===S._commTk)delete S._commPend[cd.pid];if(r.deals){S.deals=r.deals;commPendApply();}if(r.salesPeople)S.salesPeople=r.salesPeople;render(true);}catch(err){handleErr(err);render(true);}}
function commDiscard(){const o=S._commOrig;if(S._commDraft&&o){const d=(S.deals||[]).find(x=>x.projectId===o.pid&&x.stage==='nyert');if(d)d.commManual=o.v;}S._commDraft=null;S._commOrig=null;}

/* Ha a stábba felveszel valakit egy szerepre (pl. Kreatív operatőr), a Szolgáltatásoknál az első üres, ugyanilyen szerepű feladatra is automatikusan ő kerül */
function slotAutoFill(id,role){if(!id||!role)return;setTimeout(()=>{const d=S.draft;if(!d)return;
  const sels=[...document.querySelectorAll('select[data-os-slot]')].filter(s=>!s.value&&!s.disabled);
  const match=s=>{const r=opRoleFor(s.dataset.osSlot,s.dataset.role);return r===role||(role==='Operatőr'&&isOpRole(r))||s.dataset.role===role;};
  const taken=s=>slotOwners(d,s.dataset.osSlot).includes(id);
  const s=sels.find(x=>match(x)&&!taken(x)&&[...x.options].some(o=>o.value===id));if(!s)return;
  s.value=id;s.dispatchEvent(new Event('change',{bubbles:true}));},60);}

/* Előfoglalás: projekt ↔ nyitott lehetőség összekötése / bontása (ügyvezető) */
ACT['pre-deal-link']=()=>{const p=S.draft||projById(S.projectId);if(!p)return;const nk=x=>fold(String(x||''));
  const open=(S.deals||[]).filter(d=>['uj','ajanlat','targyalas'].includes(d.stage)&&!S.projects.some(q=>q.preDeal===d.id)).sort((a,b)=>(nk(b.client)===nk(p.client))-(nk(a.client)===nk(p.client))||String(a.title).localeCompare(String(b.title),'hu'));
  openModal('🤝 Előfoglalás – lehetőség hozzárendelése',`<p class="hint" style="margin:0 0 10px">Melyik ajánlathoz / tárgyaláshoz tartozik ez a projekt? A szerződésig előfoglalásként kezeljük: nincs stáb- és eszközfigyelmeztetés, és nem lehet számlázni.</p><div class="field full"><label for="m-pre">Lehetőség</label><select class="inp" id="m-pre" name="deal" data-cmb="Kezdd el gépelni a lehetőség vagy a cég nevét…"><option value=""></option>${open.map(d=>`<option value="${esc(d.id)}">${esc(d.title||'')}${d.client&&!String(d.title).includes(d.client)?' – '+esc(d.client):''} · ${esc(dealLbl(d.stage))}</option>`).join('')}</select></div>`,
    {submitLabel:'Összekötés',noDraft:true,submit:async fd=>{const id=String(fd.get('deal')||'');if(!id){toast('Válaszd ki a lehetőséget.',true);return;}
      try{await call('projPreDeal',{projectId:p.id,dealId:id});[projById(p.id),S.draft].forEach(x=>{if(x&&x.id===p.id)x.preDeal=id;});if(S.draftBase&&S.draftBase.id===p.id)S.draftBase.preDeal=id;closeModal();render(true);toast('Összekötve – előfoglalásként kezeljük a szerződésig');}catch(e){handleErr(e);}}});};
ACT['pre-deal-unlink']=async()=>{const p=S.draft||projById(S.projectId);if(!p)return;try{await call('projPreDeal',{projectId:p.id,dealId:''});[projById(p.id),S.draft,S.draftBase].forEach(x=>{if(x&&x.id===p.id){x.preDeal='';x.preStage='';}});render(true);toast('Kapcsolat bontva');}catch(e){handleErr(e);}};
ACT['pre-deal-open']=b=>{const d=(S.deals||[]).find(x=>x.id===b.dataset.id);if(d&&typeof dealModal==='function')dealModal(d);};

/* projekt fejléc (gép): a gombok csak akkor kerülnek külön sorba, ha mellettük már nem férne ki a projekt teljes neve */
(()=>{const fit=()=>{const d=document.querySelector('#view .dhead');if(!d||!matchMedia('(min-width:701px)').matches){if(d)d.classList.remove('dh-wrap');return;}
  const h=d.querySelector('.dtitle h2'),b=d.querySelector(':scope>.btns'),bk=d.querySelector('.dtitle>.back-ic'),c=d.querySelector('.dtitle>.cal');if(!h||!b)return;
  const nm=h.querySelector('.pname'),ed=h.querySelector('.title-edit');const need=(nm?nm.scrollWidth:h.scrollWidth)+(ed?ed.offsetWidth+8:0)+4;
  const bw=b.scrollWidth,side=(bk?bk.offsetWidth:0)+(c?c.offsetWidth:0)+36;   /* 3 oszlopköz (12 px) */
  d.classList.toggle('dh-wrap',d.clientWidth-side-bw<need);};
  let raf=0;const q=()=>{if(!raf)raf=requestAnimationFrame(()=>{raf=0;try{fit();}catch(e){}});};
  window.addEventListener('resize',q);try{new MutationObserver(q).observe(document.getElementById('view')||document.body,{childList:true,subtree:true});}catch(e){}setInterval(q,2000);})();

/* lezajlott rendezvény: a helyszínen kért, már teljesített feladat utólagos rögzítése (Ervin, 2026-11-28) */
ACT['past-field-open']=()=>{const id=S.projectId;if(!id)return;(S.pastField=S.pastField||{})[id]=true;render(true);};

/* Terepi feladat automatikus kiosztása: ha a feladatra a projekten egyetlen szóba jöhető ember van (Dávid, 2026-12-05) – egyszer próbáljuk feladatonként */
let FIELD_AQ=[],FIELD_AT=0;const FIELD_DONE={};
const fieldAutoOk=()=>S.draft&&!S.dirty&&!ro()&&!projLocked()&&(isAdmin()||(S.me&&S.me.role==='editor'));   /* csak nyitott (nem zárolt) projektnél, és ha nincs mentetlen kézi módosítás: ilyenkor rögtön el is mentjük – ne jöjjön „Mentetlen módosítások” (2026-12-05) */
function fieldAutoQ(pid,k,role,label,id){const key=pid+'|'+k;if(FIELD_DONE[key]||!fieldAutoOk())return;FIELD_DONE[key]=1;FIELD_AQ.push({pid,k,role,label,id});clearTimeout(FIELD_AT);FIELD_AT=setTimeout(fieldAutoRun,0);}
function fieldHealQ(pid){const key='heal|'+pid;if(FIELD_DONE[key]||!fieldAutoOk())return;FIELD_DONE[key]=1;clearTimeout(FIELD_AT);FIELD_AT=setTimeout(fieldAutoRun,0);}
/* Javítás (2026-12-05): az első automatikus kiosztás tévesen a KI NEM VÁLASZTOTT szolgáltatásokra is beosztott (pl. kreatív kamera) – ezt visszacsináljuk:
   a ki nem választott szolgáltatás terepi feladata lekerül, és ha a szerepkört emiatt kapta, visszaáll a megfelelőre */
function fieldHeal(d,et,crew){const keys=[...new Set([].concat(typeof REC_CAMS!=='undefined'?REC_CAMS:[],typeof INT_FLAGS!=='undefined'?INT_FLAGS:[]).map(c=>c.k))].filter(k=>!d[k]&&!(k==='er_creative'&&camN(d,k)>0));if(!keys.length)return 0;
  const roomCam=recRoomsOf(d).some(r=>roomVidCams(r).length)||REC_CAMS.some(c=>c.k!=='er_creative'&&d[c.k]),intOn=INT_FLAGS.some(c=>d[c.k]);let n=0;
  Object.keys(et).forEach(id=>{const rm=(et[id]||[]).filter(x=>keys.some(k=>x==='f_'+k));if(!rm.length)return;et[id]=et[id].filter(x=>!rm.includes(x));if(!et[id].length)delete et[id];n++;
    const roles=[...new Set(rm.map(x=>opRoleFor(x.slice(2),'Operatőr')))];
    crew.forEach((a,i)=>{if(a.crewId!==id||!roles.includes(a.role))return;const ok=a.role==='Kreatív operatőr'?false:a.role==='Interjú operatőr'?intOn:a.role==='Statív operatőr'?roomCam:true;if(ok)return;
      const alt=roomCam?'Statív operatőr':intOn?'Interjú operatőr':'Operatőr';if(crew.some((b,j)=>j!==i&&b.crewId===id&&isOpRole(b.role)))crew[i]=null;else crew[i]={crewId:id,role:alt};});});
  for(let i=crew.length-1;i>=0;i--)if(!crew[i])crew.splice(i,1);return n;}
function fieldAutoRun(){const L=FIELD_AQ;FIELD_AQ=[];const d=S.draft;if(!fieldAutoOk())return;
  const et=etWithField(d),crew=clone(d.crew||[]),done=[];const healed=fieldHeal(d,et,crew);
  L.filter(x=>x.pid===d.id&&!slotOwners(d,x.k).length).forEach(({k,role,label,id})=>{const r=opRoleFor(k,role);et[id]=(et[id]||[]).concat(['f_'+k]);
    if(r&&!crew.some(a=>a.crewId===id&&a.role===r)){const gi=r!=='Operatőr'&&OP_SUB.includes(r)?crew.findIndex(a=>a.crewId===id&&a.role==='Operatőr'):-1;if(gi>=0)crew[gi]={crewId:id,role:r};else if(!(r==='Operatőr'&&crew.some(a=>a.crewId===id&&isOpRole(a.role))))crew.push({crewId:id,role:r});}
    done.push(label||k);});
  if(!done.length&&!healed)return;const y0=scrollY;S._noTick=true;try{setDraft({crew,editTasks:et});}finally{S._noTick=false;}requestAnimationFrame(()=>scrollTo(0,y0));try{saveDraft();}catch(e){console.warn('Automatikus beosztás mentése:',e);}
  if(done.length){const c=crewById(L[0].id);toast('👥 '+(c?c.name:'')+' magától beosztva: '+done.join(', '));}}
