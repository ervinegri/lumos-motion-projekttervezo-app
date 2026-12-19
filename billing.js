'use strict';
/* ===== Szerződés és számlázás (csak ügyvezető) =====
   Projektenként: szerződés (feltöltés / link / állapot), díjbekérő → foglaló fizetve → végszámla → fizetve.
   A bizonylatok a számlázz.hu-ból jönnek (finance.js: szInvoiceModal, IPN, szSync), az adatok a finData-ban (billing, invoices). */
const CONTRACT_LABEL={'':'Szerződés hiányzik',kikuldve:'Kiküldve, aláírásra vár',visszakuldve:'Visszaküldve, módosítás alatt',alairva:'Aláírva',nemkell:'Nincs szerződés'};
const CONTRACT_CLS={'':'p-bad',kikuldve:'p-warn',visszakuldve:'p-info',alairva:'p-ok',nemkell:'p-mute'};
const billOn=()=>isAdmin()&&!!(S.capabilities&&S.capabilities.finance);
const billOf=pid=>((S.fin&&S.fin.billing)||[]).find(b=>b.projectId===pid)||{projectId:pid,contractStatus:'',mode:'eloleg',advancePct:50,poNumber:'',note:'',contractUrl:'',contractName:''};
const projDone=p=>['leadva','jovahagyas','atadva'].includes(p.status)||(pr(p)&&pr(p).end<todayISO());
const fmtMD=d=>d?d.slice(5).replace('-','.')+'.':'';
/* Ügyfél-hónap pénzügyi csoportja: kizárólag a bizonylatok tényleges kapcsolata számít igazolt közös foglalónak. */
function billClientMonthProjects(p){
  const d=pr(p),name=String(p.client||'').trim().toLocaleLowerCase('hu');
  if(!d||!name)return [p];
  return (S.projects||[]).filter(x=>x.status!=='lemondva'&&String(x.client||'').trim().toLocaleLowerCase('hu')===name&&pr(x)&&pr(x).start.slice(0,7)===d.start.slice(0,7));
}
function billGroupAdvance(rows){
  const ps=rows.map(x=>x.p||x).filter(x=>x&&x.id),ids=new Set(ps.map(p=>p.id));
  const total=ps.reduce((a,p)=>a+projTotal(p),0);
  const expected=ps.reduce((a,p)=>a+Math.round(projTotal(p)*Math.max(0,Math.min(100,num(billOf(p.id).advancePct)))/100),0);
  const all=((S.fin&&S.fin.invoices)||[]).filter(x=>(x.kind==='dijbekero'||x.kind==='eloleg')&&invPids(x).some(id=>ids.has(id)));
  const refs=new Set(all.filter(x=>x.kind==='eloleg'&&x.ref).map(x=>String(x.ref)));
  const docs=all.filter(x=>x.kind==='eloleg'||!refs.has(String(x.no||'')));
  const coveredFraction=x=>{const linked=invPids(x),linkedSum=linked.reduce((a,id)=>a+projTotal(projById(id)||{}),0);
    return linkedSum?linked.filter(id=>ids.has(id)).reduce((a,id)=>a+projTotal(projById(id)||{}),0)/linkedSum:1;};
  const paid=Math.min(total,Math.round(docs.reduce((a,x)=>{
    const amount=x.kind==='eloleg'&&x.manual&&invPaidOk(x)?num(x.invNet):num(x.invPaid)*invNetR(x);
    return a+Math.max(0,amount)*coveredFraction(x);
  },0)));
  const qualified=docs.filter(x=>invPaidOk(x));
  const sameDay=ps.length>1&&ps.every(p=>pr(p)&&pr(p).start===pr(ps[0]).start);
  const candidate=ps.length>1&&sameDay&&ps.every(p=>billOf(p.id).mode!=='egyben')
    &&docs.length===1&&qualified.length===1&&Math.abs(num(qualified[0].invNet)-expected)<=2
    &&invPids(qualified[0]).every(id=>ids.has(id))
    &&ps.some(p=>!invPids(qualified[0]).includes(p.id))?qualified[0]:null;
  const shared=qualified.find(x=>invPids(x).length>1&&ps.every(p=>invPids(x).includes(p.id)))||null;
  return {total,expected,paid,remaining:Math.max(0,total-paid),candidate,shared,projects:ps};
}
/* Egy projekt szerződés- és számlázási állapota */
function billInfo(p){
  const b=billOf(p.id),inv=invFor('project',p.id),last=k=>inv.filter(x=>x.kind===k).pop()||null;
  const db=last('dijbekero'),el=last('eloleg'),fin=b.mode==='egyben'?(last('szamla')||last('vegszamla')):(last('vegszamla')||last('szamla'));
  const finAll=inv.filter(x=>x.kind==='szamla'||x.kind==='vegszamla'||!x.kind).sort((a,c)=>String(a.date||'').localeCompare(String(c.date||''))),finExtra=finAll.filter(x=>x!==fin);   // utólag rendelt újabb termék: további számla ugyanarra a projektre
  // a szerződés opcionális: csak akkor lépés, ha van (kiküldve / aláírva); kiküldött szerződésnél az aláírás a következő teendő
  // alapból kell szerződés; ha a „Nincs szerződés” ki van pipálva, kimarad a lépések közül
  const fw=!b.contractStatus?fwFor(p):null;   // keretszerződés az ügyféllel → nem kell külön szerződés
  const contractOk=!(typeof isTent==='function'&&isTent(p))&&(b.contractStatus==='alairva'||b.contractStatus==='nemkell'||!!fw);   /* előfoglalásnál (tárgyalás alatt) a szerződés még nincs meg */
  const cStep=b.contractStatus==='nemkell'||(fw&&fw.mode==='nemkell')?[]:[['contract',fw?'Keretszerződés':'Szerződés aláírva',contractOk]];
  const matchingGroup=!db&&!el?billGroupAdvance(billClientMonthProjects(p)):null;
  const pendingGroupAdvance=matchingGroup&&matchingGroup.candidate&&!invPids(matchingGroup.candidate).includes(p.id);
  const advIssued=!!(db||el),advPaid=!!((db&&invPaidOk(db))||(el&&invPaidOk(el)));
  const advSkip=b.mode!=='egyben'&&!db&&!el&&!!fin;   // a rendezvény napjától díjbekérő helyett rögtön (teljes) számla is mehet: ekkor nincs foglaló-lépés
  const full=b.mode!=='egyben'&&!advSkip&&num(b.advancePct)>=100,noFin=(b.noFinal==='1'||full)&&!fin,finSteps=noFin?[]:b.mode==='egyben'||advSkip?[['finIssued','Számla kiállítva',!!fin],['finPaid','Számla kifizetve',!!fin&&finAll.every(invPaidOk)]]:[['finIssued','Végszámla kiállítva',!!fin],['finPaid','Végszámla kifizetve',!!fin&&finAll.every(invPaidOk)]];
  const free=isFree(p)&&!inv.length;   // nem fizetős projekt: nincs díjbekérő és számla
  const steps=free?[...cStep]:b.mode==='egyben'||advSkip?[...cStep,...finSteps]:[...cStep,['advIssued','Díjbekérő kiállítva',advIssued],['advPaid','Foglaló kifizetve',advPaid],...finSteps];
  const nextI=steps.findIndex(s=>!s[2]);
  /* lezárt (minden számla kiállítva és kifizetve) projektnél a kiszámlázott nettó összeg egyezzen a projekt értékével – pl. utólag megemelt érték (továbbszámlázott költség) */
  const billedNet=Math.round(inv.filter(x=>x.kind!=='dijbekero').reduce((a,x)=>a+num(x.invNet)*invShare(x,p.id),0)),orgAdj=typeof orgOffsetAdj==='function'?orgOffsetAdj(p):{amt:0,tip:''},gap0=!free&&nextI<0&&inv.some(x=>x.kind!=='dijbekero')?Math.round((projTotal(p)||0)-billedNet):0,gap=orgAdj.amt&&Math.abs(gap0-orgAdj.amt)<1?0:gap0,closed=nextI<0&&!gap;
  const open=inv.filter(x=>!(x.kind==='dijbekero'&&(x.ref||el))&&!invPaidOk(x)),late=open.filter(x=>x.due&&x.due<todayISO());
  const due=x=>Math.max(0,num(x.invGross)-num(x.invPaid))*invShare(x,p.id);
  let next=free?'Nem fizetős':gap>0?'Kiszámlázatlan: '+ftFmt(gap):gap<0?'Túlszámlázva: '+ftFmt(-gap):'Lezárva',nextCls=free?'p-mute':gap?'p-bad':'p-ok';
  if(!closed&&nextI>=0){const k=steps[nextI][0];
    next=k==='contract'?(b.contractStatus==='kikuldve'?'Szerződés aláírásra vár':b.contractStatus==='visszakuldve'?'Szerződés módosítása':'Szerződés hiányzik'):k==='advIssued'?'Díjbekérő kiállítása':k==='advPaid'?'Foglalóra vár':k==='finIssued'?(projDone(p)?(b.mode==='egyben'?'Számla kiállítása':'Végszámla kiállítása'):(b.mode==='egyben'?'Számla a projekt után':'Végszámla a projekt után')):'Fizetésre vár';
    nextCls=k==='contract'&&b.contractStatus!=='kikuldve'&&b.contractStatus!=='visszakuldve'?'p-bad':(k==='advIssued'||(k==='finIssued'&&projDone(p)))?'p-info':'p-warn';
    const tg=k==='finIssued'?tigOf(p.id):null;if(tg){next=tg.status==='jovahagyva'?'TIG jóváhagyva – számlázható':tg.status==='kiallitva'?'TIG elküldésre vár':'TIG jóváhagyásra vár';nextCls=tg.status==='jovahagyva'?'p-info':'p-warn';}
    if(k==='advIssued'&&pendingGroupAdvance){next='Közös foglaló párosítása';nextCls='p-warn';}
    if(late.length){next='Lejárt fizetés';nextCls='p-bad';}}
  return {gap,orgAdj,billedNet,p,b,fw,inv,db,el,fin,finAll,finExtra,noFin,full,free,advSkip,steps,nextI,closed,next,nextCls,open,late,openSum:open.reduce((s,x)=>s+due(x),0),lateSum:late.reduce((s,x)=>s+due(x),0),openNet:open.reduce((s,x)=>s+due(x)*invNetR(x),0),unbilledNet:!free&&!closed&&!pendingGroupAdvance&&!inv.some(x=>x.kind!=='storno')&&pr(p).start.slice(0,7)<=todayISO().slice(0,7)?Math.max(0,Math.round(projTotal(p)||0)):Math.max(0,gap),   // kintlévő akkor is, ha a hónapban már van összeg, de még semmilyen bizonylat nincs
    lateNet:late.reduce((s,x)=>s+due(x)*invNetR(x),0),todo:!pendingGroupAdvance&&!closed&&steps[nextI]&&(steps[nextI][0]==='advIssued'||(steps[nextI][0]==='finIssued'&&projDone(p))),noContract:!contractOk};   // noContract = aláírásra váró szerződés
}
/* A projekt legutóbbi, még nem számlázott TIG-je */
const tigList=()=>((S.fin&&S.fin.tigs)||[]);
const tigPids=t=>String(t.projectIds||'').split(',').filter(Boolean);
const tigDone=()=>{const n=x=>String(x||'').trim().toLowerCase(),out=new Set();tigList().forEach(t=>{const ids=tigPids(t);if(ids.length)ids.forEach(i=>out.add(i));else if(t.client&&t.month)S.projects.forEach(p=>{if(n(p.client)===n(t.client)&&pr(p)&&pr(p).start.slice(0,7)===t.month)out.add(p.id);});});return out;};   // azok a projektek, amelyekről már készült TIG
const tigOf=pid=>tigList().filter(t=>t.status!=='szamlazva'&&tigPids(t).includes(pid)).pop()||null;
/* A következő kiállítandó bizonylat típusa */
function billNextType(pid){const p=projById(pid);if(!p)return 'szamla';const i=billInfo(p);if(i.b.mode==='egyben')return 'szamla';if(!i.db&&!i.el)return 'dijbekero';if(i.db&&invPaidOk(i.db)&&!i.el&&!i.db.ref)return 'eloleg';return i.el&&i.el.advType==='szamla'?'szamla':'vegszamla';}   /* díjbekérő alapján készült sima számla után a maradékról sima számla (nincs mit levonni) */

function invLine(x,label){if(!x)return '';const s=invState(x);
  const st=s==='paid'?`<span class="statuspill p-ok">✅ Fizetve${x.paidAt?' '+fmtMD(x.paidAt):''}</span>`:s==='part'?`<span class="info-txt">Részben: ${ftFmt(num(x.invPaid))}</span>`:s==='late'?`<span class="bad-txt">⚠ Lejárt ${fmtMD(x.due)}</span>`:`<span class="bad-txt">Fizetésre vár${x.due?' · '+fmtMD(x.due):''}</span>`;
  return `<div class="bl-doc"><button class="bl-no" type="button" data-action="sz-inv" data-id="${esc(x.id)}" title="${esc((SZ_KIND[x.kind]||'')+' · bruttó '+ftFmt(num(x.invGross)))}">${label?`<span class="muted">${label}</span> `:''}${esc(x.no)}</button><span class="bl-sub">${ftFmt(num(x.invGross))} · ${st}</span>${invShared(x)?`<span class="bl-shared" title="${esc(invPids(x).map(id=>(projById(id)||{}).name||'?').join(' · '))}">🔗 közös számla · ${invPids(x).length} projekt</span>`:''}</div>`;}
const billAddBtn=(pid,type,label,strong,ids)=>typeof isTent==='function'&&isTent(projById(pid))?`<span class="bl-tent" data-tip="Előfoglalás – a lehetőség még tárgyalás alatt van. Számlázni a szerződés (Szerződve) után lehet.">🤝 Szerződés után</span>`:`<button class="btn ${strong?'primary':'outline'} small bl-add" type="button" data-action="bill-inv" data-id="${esc(pid)}"${ids&&ids.length>1?` data-ids="${esc(ids.join(','))}"`:''} data-type="${type}">+ ${label}</button>`;
/* Számlázás sor (a Projektek fül mintájára): dátumkártya, projekt + érték, a négy lépés egy-egy jelzéssel; kattintásra lenyílnak a lépések kártyái */
function bl2Chips(p,i,skip){skip=skip||{};if(i.free)return '<span class="bl2-chip mute">🎁 Nem fizetős</span>';
  const b=i.b,cs=b.contractStatus||'',k=(i.steps[i.nextI]||[])[0]||'',cur=x=>k&&{c:['contract'],a:['advIssued','advPaid'],f:['finIssued','finPaid']}[x].includes(k)?' cur':'';
  const ch=(cls,ico,t,tip,c)=>`<span class="bl2-chip ${cls}${c||''}"${tip?` data-tip="${esc(tip)}"`:''}><i>${ico}</i>${esc(t)}</span>`,L=[];
  // szerződés
  if(skip.c);else if(i.fw)L.push(i.fw.mode==='nemkell'?ch('mute','–','Szerződés','Az ügyfél nem igényel szerződést'):ch('ok','✓','Keretszerződés'));
  else if(cs!=='nemkell')L.push(cs==='alairva'?ch('ok','✓','Szerződés',b.signedAt?'Aláírva: '+b.signedAt:'Aláírva'):cs==='kikuldve'?ch('warn','⏳','Szerződés','Aláírásra vár',cur('c')):cs==='visszakuldve'?ch('bad','↩','Szerződés','Módosítást kértek',cur('c')):ch(isTent(p)?'mute':'bad','!','Szerződés','Hiányzik',cur('c')));
  // díjbekérő / foglaló
  if(!skip.a&&!(b.mode==='egyben'||i.advSkip)){const dx=i.db||i.el,paid=!!((i.db&&invPaidOk(i.db))||(i.el&&invPaidOk(i.el)));
    L.push(dx?(paid?ch('ok','✓','Foglaló','Foglaló kifizetve'):invState(i.el||i.db)==='late'?ch('bad','!','Foglaló','Lejárt fizetés',cur('a')):ch('warn','⏳','Foglaló','Díjbekérő elküldve, fizetésre vár',cur('a'))):ch(cur('a')?'todo':'mute','○','Díjbekérő','Még nincs kiállítva',cur('a')));}
  // TIG
  const tg=tigList().filter(t=>tigPids(t).includes(p.id)).pop()||null,need=!!tg||b.tigMode==='kell'||(b.tigMode!=='nemkell'&&tigList().some(t=>String(t.client||'').trim().toLowerCase()===String(p.client||'').trim().toLowerCase()));
  if(need&&!skip.t){const over=!!pr(p)&&pr(p).start.slice(0,7)<todayISO().slice(0,7);
    L.push(!tg?ch(over?'bad':'mute','○','TIG',over?'Letelt a hónap – még nincs TIG':'Még nincs kiállítva'):tg.status==='jovahagyva'||tg.status==='szamlazva'?ch('ok','✓','TIG','Jóváhagyva'):tg.sentAt||tg.status==='kikuldve'?ch('warn','⏳','TIG','Jóváhagyásra vár'):ch('warn','✉️','TIG','Elküldésre vár'));}
  // számla
  if(!skip.f&&!i.noFin&&!(i.full&&!i.fin)){const t=b.mode==='egyben'||i.advSkip?'Számla':'Végszámla',fa=i.finAll||[];
    L.push(i.fin?(fa.every(invPaidOk)?ch('ok','✓',t,'Kifizetve'):fa.some(x=>invState(x)==='late')?ch('bad','!',t,'Lejárt fizetés',cur('f')):ch('warn','⏳',t,'Kiállítva, fizetésre vár',cur('f'))):ch(cur('f')&&projDone(p)?'todo':'mute','○',t,projDone(p)?'Kiállítható':'A projekt után',cur('f')));}
  if(i.gap&&!skip.f)L.push(ch('bad','⚠',(i.gap>0?'Kiszámlázatlan ':'Túlszámlázva ')+ftFmt(Math.abs(i.gap))));
  return L.join('');}
const BL2_OPEN=new Set();
function billRow(i,o){o=o||{};const p=i.p,b=i.b,r=pr(p),val=projTotal(p),G=(o.rows||[]).length;
  // a teljes ügyfélcsoportra közös kártya (pl. egy TIG, egy számla a 3 projektre): egyszer, a csoport „Közös” sorában látszik
  const sh=sp=>G>1&&(sp===0||sp===G),SK={c:sh(o.cSpan),a:sh(o.aSpan),t:sh(o.tigSpan),f:sh(o.finSpan)},keys={c:'contract',a:'adv',t:'tig',f:'fin'};
  if(o.shared){const C=billCells(p,i,o),ks=Object.keys(o.shared),key='g:'+p.id,open=BL2_OPEN.has(key);
    const names=(o.rows||[]).map(x=>x.i.p.name).filter(Boolean);
    return `<div class="bl2-item bl2-shared${open?' open':''}"><div class="bl2-row" data-action="bl2-tog" data-id="${esc(key)}" role="button" tabindex="0" aria-expanded="${open}">
      <span class="bl2-sh-ic" aria-hidden="true">🔗</span><div class="bl2-main"><div class="bl2-title"><b>${G} projekt közös teendői</b></div><div class="bl2-sub" title="${esc(names.join(', '))}">${esc(names.join(' · '))}</div></div>
      <div class="bl2-chips">${bl2Chips(p,i,{c:!o.shared.c,a:!o.shared.a,t:!o.shared.t,f:!o.shared.f})}</div><span class="bl2-car" aria-hidden="true">${open?'▾':'▸'}</span></div>
      ${open?`<div class="bl2-det pb-grid">${ks.map(k=>k==='f'?`<div class="pb-stack">${C.fin}</div>`:C[keys[k]]).join('')}</div>`:''}</div>`;}
  const C=billCells(p,i,o),cell=k=>SK[k]?'':k==='f'?`<div class="pb-stack">${C.fin}</div>`:C[keys[k]];
  const open=BL2_OPEN.has(p.id),tone=i.late.length?'bad':i.closed?'ok':i.free?'mute':i.todo?'todo':'warn',nSh=Object.values(SK).filter(Boolean).length;
  const own=nSh<4;   // ha minden lépés közös, a projektsor csak a projektet mutatja (nincs mit lenyitni)
  if(!own&&G>1&&!BL2_OPEN.has('g:'+o.rows[0].i.p.id))return '';   // csukott „Közös” kártyánál a teljesen közös projektek nem látszanak külön (a nevük a kártya alcímében van); lenyitva jelennek meg – Ervin, 2026-12-08
  return `<div class="bl2-item bl2-${tone}${open&&own?' open':''}${i.closed?' bl-closed':''}${own?'':' bl2-noown'}${nSh?' bl2-thin':''}" data-pid="${esc(p.id)}"><div class="bl2-row"${own?` data-action="bl2-tog" data-id="${esc(p.id)}" role="button" tabindex="0" aria-expanded="${open}"`:''}>
    ${calBlock(r&&r.start)}<div class="bl2-main"><div class="bl2-title"><button class="linkbtn bl-name" type="button" data-action="open-project" data-id="${esc(p.id)}">${esc(p.name||'Névtelen projekt')}</button></div>
      <div class="bl2-sub">${val?ftFmt(val)+' <span class="muted">nettó</span>':isFree(p)?'<span class="muted">nem fizetős</span>':'<span class="muted">nincs érték megadva</span>'}${i.late.length?` · <span class="bad-txt">lejárt: ${ftFmt(i.lateSum)}</span>`:i.openSum?` · kintlévő: ${ftFmt(i.openSum)}`:''}${b.note?` · <span title="${esc(b.note)}">📝 ${esc(b.note.slice(0,40))}${b.note.length>40?'…':''}</span>`:''}</div></div>
    <div class="bl2-chips">${own?bl2Chips(p,i,SK):'<span class="bl2-chip mute" data-tip="A szerződés, a TIG és a számla a csoport „Közös” sorában">🔗 közös</span>'}</div>${own?`<span class="bl2-car" aria-hidden="true">${open?'▾':'▸'}</span>`:''}</div>
    ${open&&own?`<div class="bl2-det pb-grid${nSh?' bl2-det-n'+(4-nSh):''}">${cell('c')}${cell('a')}${cell('t')}${cell('f')}</div>`:''}</div>`;}
const BL2_GRP={};ACT['bl2-gtog']=b=>{BL2_GRP[b.dataset.k]=b.dataset.o!=='1';render(true);};
ACT['bl2-tog']=b=>{const id=b.dataset.id;if(BL2_OPEN.has(id))BL2_OPEN.delete(id);else BL2_OPEN.add(id);render(true);};
document.addEventListener('keydown',e=>{if(e.key!=='Enter'&&e.key!==' ')return;const c=e.target.classList;if(c&&c.contains('bl2-client')){e.preventDefault();ACT['bl2-gtog'](e.target);return;}const r=c&&c.contains('bl2-row')?e.target:null;if(!r)return;e.preventDefault();ACT['bl2-tog'](r);});
/* Egy hónapon belül az azonos megrendelő projektjei egymás után; a közös TIG és a közös végszámla egy (összevont) cellában */
const invNetR=x=>{const g=num(x.invGross),n=num(x.invNet);return g>0&&n>0?n/g:1/1.27;};   // bruttó → nettó arány a bizonylatból
function billMonthRows(arr){const n=s=>String(s||'').trim().toLowerCase(),by={},order=[];
  arr.forEach(i=>{const k=n(i.p.client)||('#'+i.p.id);if(!by[k]){by[k]=[];order.push(k);}by[k].push(i);});
  const invs=g=>g.flatMap(i=>(i.finAll||[]).concat(i.db?[i.db]:[],i.el?[i.el]:[])).filter(x=>x&&x.kind!=='storno');
  const rank=g=>{if(g.every(i=>i.free))return 4;const L=invs(g),un=L.filter(x=>!invPaidOk(x));if(un.some(x=>invState(x)==='late'))return 0;if(un.length)return 1;return L.length&&g.every(i=>(i.finAll||[]).length||i.full||i.noFin||i.free)?3:2;};   // lejárt kifizetetlen → kifizetetlen → még nincs számla → kifizetve → nem fizetős (a hónap alján)
  order.sort((a,b)=>rank(by[a])-rank(by[b]));
  const out=[];order.forEach((k,ci)=>{const g=by[k],L=g.length,merge=L>1&&g.every(i=>!i.free),advanceGroup=billGroupAdvance(g);
    const tk=i=>{const tg=tigList().filter(t=>tigPids(t).includes(i.p.id)).pop();return tg?'tig:'+tg.id:'none';};
    const fk=i=>{const f=(i.finAll||[])[0];return f?'inv:'+f.id:i.full||i.noFin?'':(i.db||i.el)?'adv:'+i.p.id:'none';};   // foglalós projekt végszámlája külön
    const sharedDeposit=advanceGroup.shared,sharedPendingFinal=merge&&!!sharedDeposit&&sharedDeposit.kind==='eloleg'&&invPids(sharedDeposit).length===L&&Math.abs(advanceGroup.paid-num(sharedDeposit.invNet))<=1&&g.every(i=>!i.fin&&!i.noFin&&!i.full&&i.b.mode!=='egyben'),
      tigSame=merge&&g.every(i=>tk(i)===tk(g[0])),finAllInv=false,finSame=sharedPendingFinal||finAllInv||merge&&g.every(i=>fk(i)&&fk(i)===fk(g[0])&&!/^adv:/.test(fk(i)));   // minden projektnek van számlája: egy kártya, az összes számlával
    const ak=i=>{const x=i.el||i.db;return x&&invPids(x).length>1?x.id:'';},advSame=merge&&(g.every(i=>i.b.mode==='egyben')||g.every(i=>ak(i)&&ak(i)===ak(g[0])));   // közös foglalószámla: egyetlen kártya a csoport összes projektjére
    const ck=i=>String(i.b.contractFileId||i.b.contractUrl||'');
    const cMerge=merge&&((!!g[0].fw&&g.every(i=>i.fw&&i.fw.id===g[0].fw.id))||(!!ck(g[0])&&g.every(i=>ck(i)===ck(g[0])))||g.every(i=>!i.fw&&!ck(i)&&String(i.b.contractStatus||'')===String(g[0].b.contractStatus||'')));   // ugyanaz a szerződés-állapot (pl. mindegyiknél „Nem kell”) fájl nélkül: egy kártya – Ervin, 2026-11-29   // projekt-specifikus „Nem kell” állapotokat külön mutatjuk
    out.push({head:{name:g[0].p.client||'—',n:L,sum:advanceGroup.total,deposit:advanceGroup,key:'c:'+g[0].p.id,done:g.every(i=>i.closed||i.free)}});
    const runSpan=x=>{if(finSame)return x?0:L;const k=fk(g[x]);if(!merge||!/^inv:/.test(k))return 1;if(x&&fk(g[x-1])===k)return 0;let e=x;while(e+1<L&&fk(g[e+1])===k)e++;return e-x+1;};   // ugyanaz a számla egymás alatti projekteknél: egy kártya
    const nI=g.find(i=>!i.fin&&!i.noFin&&!i.full&&!i.free&&(i.b.mode==='egyben'||i.advSkip||i.db||i.el)),newT=sharedPendingFinal?null:nI?{pid:nI.p.id,type:nI.b.mode==='egyben'?'szamla':'vegszamla',label:nI.b.mode==='egyben'?'Számla':'Végszámla',name:nI.p.name||''}:null;   // ügyfélcsoport: egyetlen gomb – először a még számlázatlan projekt
    const spans=g.map((_,x)=>runSpan(x)),lastFin=spans.map((s,x)=>s).reduce((a,s,x)=>s?x:a,0);
    const rowsG=[];g.forEach((i,x)=>{const it={i,o:{aSpan:advSame?(x?0:L):1,cfirst:!x&&ci>0,cshade:ci%2===1,cSpan:cMerge?(x?0:L):1,cIds:cMerge&&!x?g.map(y=>y.p.id):null,advGroup:advanceGroup,tigSpan:tigSame?(x?0:L):1,finSpan:spans[x],group:finSame?g:spans[x]>1?g.slice(x,x+spans[x]):null,moreBtn:!merge||x===lastFin,noAdd:merge&&L>1&&!finSame,moreNew:merge&&L>1&&!finSame&&x===lastFin?newT:null,finAllG:finAllInv&&!x?g:null,rows:rowsG,x}};rowsG.push(it);out.push(it);});
    const G=rowsG.length,o0=rowsG[0].o,shK={};if(G>1){if(o0.cSpan===G)shK.c=1;if(o0.aSpan===G)shK.a=1;if(o0.tigSpan===G)shK.t=1;if(o0.finSpan===G)shK.f=1;}
    if(Object.keys(shK).length)out.splice(out.indexOf(rowsG[0]),0,{i:rowsG[0].i,o:Object.assign({},o0,{shared:shK,cSpan:-1,aSpan:-1,tigSpan:-1})});});
  /* minden ügyfél projektjei egy keretben (fejléc + projektkártyák) */
  /* összecsukható ügyfélcsoport: a rendezett (lezárt / nem fizetős) csoport alapból csak a vékony fejlécet mutatja; a fejlécre kattintva nyílik */
  const GS=typeof BL2_GRP==='object'?BL2_GRP:{},gOpen=h=>GS[h.key]!=null?GS[h.key]:!h.done;
  let opened=false;return out.map(r=>r.head?(opened?'</div>':'')+((opened=true),`<div class="bl2-group${gOpen(r.head)?'':' bl2-coll'}${r.head.done?' bl2-gdone':''}">`)+(() => {
    const h=r.head,a=h.deposit;
    const metrics=h.n>1&&h.sum?`<span class="bl-gmetrics"><span>Teljes érték: <b>${ftFmt(h.sum)}</b> nettó</span><span>Foglaló beérkezett: <b>${ftFmt(a.paid)}</b> nettó</span><span>Foglaló után fennmaradó: <b>${ftFmt(a.remaining)}</b> nettó</span>${a.candidate?'<span class="bl-gwarning">⚠ Közös foglaló párosítása szükséges</span>':''}</span>`:'';
    return `<div class="bl2-client" data-action="bl2-gtog" data-k="${esc(h.key)}" data-o="${gOpen(h)?1:0}" role="button" tabindex="0" aria-expanded="${gOpen(h)}"><span class="bl2-gcar" aria-hidden="true">${gOpen(h)?'▾':'▸'}</span>${h.name&&h.name!=='—'?`<button type="button" class="linkbtn bl-cname" data-action="edit-client" data-name="${esc(h.name)}" title="Ügyfél adatai">🏢 ${esc(h.name)}</button>`:'<span class="bl-cname">🏢 —</span>'}<span class="muted"> · ${h.n} projekt${h.n===1&&h.sum?' · '+ftFmt(h.sum)+' nettó':''}</span>${metrics}${h.done?'<span class="bl2-chip ok bl2-gok"><i>✓</i>Rendezve</span>':''}</div>`;
  })():billRow(r.i,r.o)).join('')+(opened?'</div>':'');}
/* A táblázat cellái lépésenként: Szerződés (elküldve, aláírva), TIG (elküldve, jóváhagyva), Díjbekérő (elküldve, fizetve), Végszámla (elküldve, fizetve) */
const bsStep=(on,label,extra,act)=>`<div class="bs-step${on?' on':''}">${act?`<button type="button" class="bs-dot" ${act} aria-pressed="${on}" title="${on?'Visszavonás':'Megtörtént'}">${on?'✓':''}</button>`:`<span class="bs-dot">${on?'✓':''}</span>`}<span class="bs-l${/^\d{2}\.\d{2}\.$/.test(String(extra||''))?' inl':''}"><span>${label}</span>${extra?`<span class="bs-x">${extra}</span>`:''}</span></div>`;
const bsSent=(label,x)=>bsStep(true,`${x.date?`<span class="bs-sdate" data-tip="${esc(label+' elküldve')}">${fmtMD(x.date)}</span> · `:''}<button class="bl-no" type="button" data-action="sz-inv" data-id="${esc(x.id)}" title="${esc(label)} megnyitása (PDF)">${esc(x.no)}</button>`,'');   // tömören: a pipa után a küldés napja és a bizonylat száma (Ervin, 2026-12-08)
const bsPaidStep=x=>{const ok=invPaidOk(x),st=invState(x),d=x.paidAt||x.date;
  if(!ok)return bsStep(false,`${st==='part'?`Részben kifizetve <span class="bs-in">${ftFmt(num(x.invPaid))}</span>`:`Nincs kifizetve${x.due?` <span class="bs-in bs-due${st==='late'?' late':''}">· ${st==='late'?'lejárt':'határidő'} <b>${fmtMD(x.due)}</b></span>`:''}`}`)+bsRemind(x);
  const pf=x.issuer==='ev'?(x.payProof?` <a class="bs-in linkbtn" href="${esc(x.payProof)}" target="_blank" rel="noopener" title="Banki igazolás (Egri Ervin E.V.)">🏦 igazolás</a>`:` <button class="bs-in linkbtn bad-txt" type="button" data-action="sz-proof" data-id="${esc(x.id)}" title="Egri Ervin E.V. számla – a könyveléshez kell a banki igazolás">🏦 igazolás hiányzik</button>`):'';
  return bsStep(ok,ok?`Kifizetve${d?` <span class="bs-in">${fmtMD(d)}</span>`:''}${pf}`:st==='part'?`Részben kifizetve <span class="bs-in">${ftFmt(num(x.invPaid))}</span>`:`Nincs kifizetve${x.due?` <span class="bs-in bs-due${st==='late'?' late':''}">· ${st==='late'?'lejárt':'határidő'} <b>${fmtMD(x.due)}</b></span>`:''}`);};
/* Fizetési emlékeztető (Ervin, 2026-12-08): a lejárt, kifizetetlen bizonylat ⚙️ menüjében; küldés után a kártyán az utolsó emlékeztető napja */
const remLog=x=>{try{const l=JSON.parse(x.remindLog||'[]');return Array.isArray(l)?l:[];}catch(e){return [];}};
const remOk=x=>!!x&&isAdmin()&&!invPaidOk(x)&&!!x.due&&x.due<todayISO()&&!(x.kind==='eloleg'&&x.manual);   // a ⚙️ menüben: „Fizetési emlékeztető”
function bsRemind(x){if(!remOk(x)||!x.remindAt)return '';const L=remLog(x),n=L.length,at=String(x.remindAt).slice(0,10);   // a kártyán csak a küldés ténye; küldeni / újraküldeni a ⚙️ menüből
  const tip=L.map(r=>String(r.at||'').slice(0,16)+' → '+(r.to||'')+(r.by?' ('+r.by+')':'')).join('\n');
  return `<div class="bs-remind"><button type="button" class="linkbtn bs-x" data-action="sz-remind-view" data-id="${esc(x.id)}" data-tip="${esc(tip)}">✉️ ${n>1?n+'. emlékeztető':'Emlékeztető'} elküldve ${fmtMD(at)}</button></div>`;}
/* Opciók gomb (⚙️): fizetési emlékeztető, jelölés fizetettnek, sztornó – a kártyán nincs véletlenül kattintható művelet */
function bsOpts(x,all){if(!x)return '';const paid=num(x.invPaid)>0||invPaidOk(x),dbk=x.kind==='dijbekero',ref=dbk&&(all||[]).some(y=>y.ref===x.no);
  const pay=!invPaidOk(x),sto=!paid&&(dbk?!ref&&isAdmin():isAdmin()),rem=remOk(x);if(!pay&&!sto&&!rem)return '';
  return `<button class="bs-optbtn" type="button" data-action="bs-opts" data-id="${esc(x.id)}" data-pay="${pay?1:''}" data-sto="${sto?(dbk?'dbk':x.manual?'man':'inv'):''}" data-rem="${rem?(x.remindAt?'2':'1'):''}" aria-label="Opciók" aria-haspopup="menu" data-tip="Opciók">⚙️</button>`;}
function billCells(p,i,o){i=i||billInfo(p);o=o||{};if(o.finAllG){const seen={},u=[];o.finAllG.forEach(y=>(y.finAll||[]).forEach(x=>{if(!seen[x.id]){seen[x.id]=1;u.push(x);}}));u.sort((a,c)=>String(a.date||'').localeCompare(String(c.date||'')));i=Object.assign({},i,{finAll:u,fin:u[u.length-1]||i.fin});}   // összevont kártya: a csoport összes számlája
  const b=i.b,pid=esc(p.id),val=num(p.projectValue),tot=projTotal(p),ex=extrasSum(p);
  const monthOver=!!pr(p)&&pr(p).start.slice(0,7)<todayISO().slice(0,7);   // a projekt hónapja letelt
  const tick=(k,on,lock,tip)=>lock?'':`<button class="stage-tick pb-tick${on?' on':''}" type="button" data-action="pb-skip" data-id="${pid}" data-k="${k}"${k==='contract'&&o.cIds?` data-ids="${esc(o.cIds.join(','))}"`:''} aria-pressed="${on}" data-tip="${on?'Mégis kell':tip}">${on?'–':''}</button>`;
  const box=(k,title,body,skip,lock,tip)=>`<div class="pb-box bs-box${skip?' skip':''}">${title?`<div class="pb-t">${title}</div>`:''}${skip?(k==='contract'?'<span class="statuspill p-mute" data-tip="Csak erre a projektre érvényes szerződéses beállítás">Nem kell · projekt</span>':'<span class="statuspill p-mute">Nem kell</span>'):body}${k?tick(k,skip,lock,tip):''}</div>`;
  const freeBox=t=>`<div class="pb-box bs-box skip"><div class="pb-t">${t}</div><span class="statuspill p-mute">🎁 Nem fizetős</span></div>`;
  // Szerződés
  const cs=b.contractStatus||'',sent=cs==='kikuldve'||cs==='alairva'||cs==='visszakuldve',signed=cs==='alairva',back=cs==='visszakuldve';
  const cAct=st=>`data-action="bl-cstep" data-id="${pid}"${o.cIds?` data-ids="${esc(o.cIds.join(','))}"`:''} data-st="${st}"`;
  const contract=i.fw?`<div class="cdrop${i.fw.mode==='nemkell'?'':' ctr-ok'}" data-cdrop="${pid}">${box('','Szerződés',fwCell(i.fw,'pb-c')+'<span class="cdrop-hint">📥 Engedd el a feltöltéshez</span>')}</div>`
    :(cs==='nemkell'?'':`<div class="cdrop${signed?' ctr-ok':''}" data-cdrop="${pid}">`)+box('contract','Szerződés',`${bsStep(sent,'Szerződés elküldve','',sent?'':cAct('kikuldve'))}${back?`<div class="bs-back">↩ Visszaküldték módosításra <button class="linkbtn" type="button" ${cAct('kikuldve')}>újra kiküldve</button></div>`:sent&&!signed?`<button class="linkbtn bs-backbtn" type="button" ${cAct('visszakuldve')} title="Az ügyfél módosítást kért">↩ Visszaküldték</button>`:''}${bsStep(signed,'Szerződés aláírva',b.signedAt?fmtMD(b.signedAt):'',signed?'':cAct('alairva'))}
      ${b.contractUrl?'<div class="bl-frow">':''}${b.contractUrl?`<a class="bl-file" href="${esc(b.contractUrl)}" target="_blank" rel="noopener" title="${esc(b.contractName||'Szerződés')}">📎 ${esc((b.contractName||'Megnyitás').replace(/\.[a-z0-9]{2,4}$/i,'').slice(0,26))}</a>`:''}${b.contractUrl?`<button class="linkbtn bl-up bl-new" type="button" data-action="cdrop-pick" data-id="${pid}" title="Vagy húzd ide a fájlt">⬆️ Új</button></div>`:'<span class="cdrop-tip">📥 Húzd ide a szerződést</span>'}<span class="cdrop-hint">📥 Engedd el a feltöltéshez</span>`,cs==='nemkell',signed||!!b.contractUrl,'Nem kell szerződés?')+(cs==='nemkell'?'':'</div>');
  // TIG
  const tg=tigList().filter(t=>tigPids(t).includes(p.id)).pop()||null,appr=!!tg&&(tg.status==='jovahagyva'||tg.status==='szamlazva'),r=pr(p);
  const tigNeed=!!tg||b.tigMode==='kell'||(b.tigMode!=='nemkell'&&tigList().some(t=>String(t.client||'').trim().toLowerCase()===String(p.client||'').trim().toLowerCase()));
  const tig=box('tig',tg?'':'TIG',tg?`${(()=>{const pdf=tg.url?`<a class="linkbtn" href="${esc(tg.url)}" target="_blank" rel="noopener" title="A TIG PDF megnyitása">PDF ↗</a>`:'';   /* egy sor: elküldve (dátum · PDF) – vagy még küldésre vár */
    if(!tg.sentAt&&appr)return bsStep(true,`TIG kiállítva${pdf?` <span class="bs-in">${pdf}</span>`:''}`,'');
    return tg.sentAt?bsStep(true,`TIG elküldve <span class="bs-in">${[fmtMD(String(tg.sentAt).slice(0,10)),pdf].filter(Boolean).join(' · ')}</span>`,''):bsStep(false,`TIG elküldése <button class="linkbtn" type="button" data-action="tig-mail" data-id="${esc(tg.id)}">✉️ Küldés</button>${pdf?` <span class="bs-in">· ${pdf}</span>`:''}`,'');})()}${bsStep(appr,appr?'Jóváhagyva':'Jóváhagyásra vár',appr&&tg.approvedAt?fmtMD(tg.approvedAt):'',tg.status==='szamlazva'?'':`data-action="${appr?'tig-unapprove':'tig-approve'}" data-id="${esc(tg.id)}"`)}${tg.status==='szamlazva'&&tg.invoiceNo?`<div class="bs-x">Számlázva: ${esc(tg.invoiceNo)}</div>`:''}${tigReplyHtml(tg)}`
    :`<button class="btn outline small bl-add" type="button" data-action="tig-new" data-pid="${esc(p.id)}" data-client="${esc(p.client||'')}" data-month="${r?r.start.slice(0,7):''}">📝 TIG kiállítása</button>`,!tigNeed,!!tg,'Nem kell TIG?');
  if(i.free)return {contract,tig,adv:freeBox('Díjbekérő'),fin:freeBox('Végszámla')};
  // Díjbekérő
  const dx=i.db||i.el,advPaid=!!((i.db&&invPaidOk(i.db))||(i.el&&invPaidOk(i.el))),skipA=b.mode==='egyben'||!!i.advSkip,started=!!(pr(p)&&pr(p).start<=todayISO());
  const advanceGroup=o.advGroup||billGroupAdvance(billClientMonthProjects(p));
  const candidate=!dx&&advanceGroup.candidate&&!invPids(advanceGroup.candidate).includes(p.id)?advanceGroup.candidate:null;
  const sharedPaid=[i.el,i.db].find(x=>x&&invShared(x)&&invPaidOk(x))||null;
  const elFirst=!!(i.el&&i.db&&invPaidOk(i.el));   /* kifizetés után a foglalószámla a hivatalos bizonylat: az kerül előre, a díjbekérő csak halvány hivatkozás */
  const adv=box('adv',`${candidate?'Közös foglaló':elFirst||(i.el&&!i.db)?'Foglalószámla':'Díjbekérő'}${!skipA&&val&&!candidate?(dx?` <span class="muted" title="A díjbekérő már ki van állítva – a foglaló %-a nem módosítható">${num(b.advancePct)}% · ${ftFmt(num(dx.invNet)||Math.round(val*num(b.advancePct)/100))}</span>`:` <span class="pb-pct"><input class="pb-pct-in" type="text" inputmode="numeric" maxlength="3" value="${num(b.advancePct)}" data-advpct="${pid}" aria-label="Foglaló %">%</span> <span class="muted">· ${ftFmt(Math.round(val*num(b.advancePct)/100))}</span>`):''}`,
    candidate?`<div class="bl-adv-shared needs-link"><span class="bl-adv-note">⚠ Lehetséges közös foglaló, összerendelés szükséges</span><span class="bl-adv-sub">Bizonylat: ${esc(candidate.no)} · ${ftFmt(num(candidate.invNet))} nettó</span><button class="btn outline small bl-adv-link" type="button" data-action="bill-adv-link" data-id="${pid}" data-inv="${esc(candidate.id)}">🔗 Közös foglaló párosítása</button></div>`
    :sharedPaid?`<div class="bl-adv-shared"><span class="statuspill p-ok">✓ Foglaló rendezve a közös számlában</span><button class="bl-no" type="button" data-action="sz-inv" data-id="${esc(sharedPaid.id)}">${esc(sharedPaid.no)}</button>${o.aSpan>1?'':`<span class="bl-adv-sub">Erre a projektre jutó nettó rész: ${ftFmt(Math.round(num(sharedPaid.invNet)*invShare(sharedPaid,p.id)))}</span>`}</div>`
    :!dx?billAddBtn(p.id,'dijbekero','Díjbekérő kiállítása',!i.closed&&i.steps[i.nextI]&&i.steps[i.nextI][0]==='advIssued')
      :elFirst?`${bsSent('Foglalószámla',i.el).replace('Foglalószámla elküldve','Foglalószámla kiállítva')}${bsPaidStep(i.el)}${i.db.manual&&i.db.createdBy==='számlázz.hu'?`<div class="bs-x bs-ref" title="Az app előtt kiállított díjbekérő – csak a belőle készült számla érhető el (fent)">díjbekérő: ${esc(i.db.no)}${i.db.date?' ('+fmtMD(i.db.date)+')':''}</div>`:`<div class="bs-x bs-ref bs-ref-on">díjbekérő: <button class="bl-no" type="button" data-action="sz-inv-db" data-id="${esc(i.db.id)}">${esc(i.db.no)}</button>${i.db.date?' ('+fmtMD(i.db.date)+')':''}</div>`}`
      :`${bsSent(i.db?'Díjbekérő':'Foglalószámla',i.db||i.el)}${bsPaidStep(i.el&&invPaidOk(i.el)?i.el:i.db||i.el)}${bsOpts(i.el&&invPaidOk(i.el)?i.el:i.db&&!i.el?i.db:i.el||i.db,(S.fin&&S.fin.invoices)||[])}${i.el&&i.db?`<div class="bs-x">Foglalószámla: <button class="bl-no" type="button" data-action="sz-inv" data-id="${esc(i.el.id)}">${esc(i.el.no)}</button></div>`:''}${i.db&&invPaidOk(i.db)&&!i.el&&!i.db.ref?`<button class="linkbtn" type="button" data-action="bill-inv" data-id="${pid}" data-type="eloleg">+ Foglalószámla</button>`:''}`,skipA,!!dx||!!candidate,'Nem kell díjbekérő?');
  // Végszámla
  const finT=skipA||(i.el&&i.el.advType==='szamla')?'Számla':'Végszámla',fx=i.fin,grp=o.group&&o.group.length>1?o.group:null;
  // végszámla = végső érték (szerződött + extrák) − a ténylegesen kiszámlázott foglaló (ennek hiányában a foglaló %-a a szerződött összegből)
  const advNet=i.el?Math.round(num(i.el.invNet)*invShare(i.el,p.id)):i.db?Math.round(num(i.db.invNet)*invShare(i.db,p.id)):0,
    grpTotal=grp?grp.reduce((sum,x)=>sum+projTotal(x.p),0):0,
    grpAdvance=grp&&o.advGroup&&o.advGroup.shared?Math.min(grpTotal,num(o.advGroup.paid)):0,
    finDue=grp?Math.max(0,grpTotal-grpAdvance):skipA?tot:Math.max(0,tot-(dx?advNet:Math.round(val*num(b.advancePct)/100)));
  const finCalc=grp&&grpAdvance&&!fx?`<div class="bs-x">Közös végelszámolás: ${ftFmt(grpTotal)} − foglaló ${ftFmt(grpAdvance)} = ${ftFmt(finDue)}</div>`:!skipA&&!fx&&tot&&(ex||dx)?`<div class="bs-x">${extrasOf(p).length?exBreak(p).replace('szerződött ',''):ftFmt(tot)} − foglaló ${ftFmt(dx?advNet:Math.round(val*num(b.advancePct)/100))}</div>`:'';
  let fin=i.full&&!fx?`<div class="pb-box bs-box skip"><div class="pb-t">Végszámla</div><span class="statuspill p-mute">Nem kell – 100% foglaló</span></div>`
    :box('fin',`${finT}${fx?(()=>{const shr=!grp&&i.finAll.some(x=>typeof invShared==='function'&&invShared(x)),n=Math.round(i.finAll.reduce((a,x)=>a+num(x.invNet)*(grp?1:invShare(x,p.id)),0)),d=Math.round(n-finDue);   /* közös számla: a projektre jutó rész számít (a projektértékek arányában) */const oa=orgOffsetAdj(p),d2=Math.round(n-(finDue-oa.amt));if(tot&&Math.abs(d)>1&&oa.amt&&Math.abs(d2)<=1)return ` <span class="muted">· ${ftFmt(n)} + ÁFA</span> <span class="bs-off" data-tip="${esc(oa.tip)}">ℹ beszámítással</span>`;return ` <span class="muted"${shr?` data-tip="${esc('Közös számla: a teljes nettó összegből ('+ftFmt(i.finAll.reduce((a,x)=>a+num(x.invNet),0))+') erre a projektre ennyi jut, a projektértékek arányában.')}"`:''}>· ${ftFmt(n)} + ÁFA${shr?' (rá jutó rész)':''}</span>${tot&&Math.abs(d)>1?` <span class="bs-mis" data-tip="${esc('A kiállított számla nettó összege ('+ftFmt(n)+') eltér a projekt értékétől ('+ftFmt(finDue)+'). Ellenőrizd, jó projekthez tartozik-e a számla, vagy javítsd a projekt értékét.')}">⚠ projekt: ${ftFmt(finDue)}</span>`:''}`;})():tot&&!i.noFin?` <span class="muted">· ${ftFmt(finDue)} + ÁFA</span>`:''}`,
      fx?`${i.finAll.map((x,k)=>{const body=`${bsSent(k&&!o.finAllG?'Újabb számla':finT,x)}${bsPaidStep(x)}${bsOpts(x)}`;
        if(!o.finAllG)return `${k?'<div class="bs-sep"></div>':''}${body}`;const pn=invPids(x).map(id=>(projById(id)||{}).name).filter(Boolean).join(' + ');
        return `<div class="bs-sub${invPaidOk(x)?' paid':''}"><div class="bs-subh"><span>${esc(pn||'')}</span><b>${ftFmt(num(x.invNet))}</b></div>${body}</div>`;}).join('')}`:`${finCalc}${tigNeed&&!appr?`<div class="bs-x warn-txt">⏳ ${tg?'A TIG jóváhagyása után':'A TIG kiállítása és jóváhagyása után'} állítható ki.</div>`:tg&&tg.status==='jovahagyva'?`<button class="btn primary small bl-add" type="button" data-action="tig-invoice" data-id="${esc(tg.id)}" title="A jóváhagyott TIG tételeivel (az összes érintett projekt)">+ ${finT} kiállítása a TIG alapján</button>`:!skipA&&!dx&&!grp?(started?billAddBtn(p.id,'szamla',`Számla díjbekérő nélkül (${ftFmt(tot)})`,true):`<div class="bs-x muted">A rendezvény napjától díjbekérő helyett rögtön számla is kiállítható.</div>`):o.noAdd?'':billAddBtn(p.id,skipA?'szamla':'vegszamla',finT+(grp?` kiállítása (${grp.length} projekt)`:' kiállítása'),projDone(p)&&(skipA||!!dx),grp?grp.map(x=>x.p.id):null)}`,i.noFin&&!fx,!!fx,`Nem kell ${finT.toLowerCase()}?`);
  // Másik számlázóból rögzített közös foglaló esetén a végszámla kiállítóját előbb egyeztetni kell.
  const externalShared=o.advGroup&&o.advGroup.shared&&o.advGroup.shared.manual&&o.advGroup.shared.issuer!=='kft';
  if(grp&&externalShared&&!fx){
    fin=box('', 'Végszámla', '<div class="bs-x warn-txt">⚠ A közös foglaló külső kiállítótól származik. A végszámla kiállítójának egyeztetése szükséges.</div>',false,true);
  }
  const multiFin=fx&&!o.finAllG&&i.finAll.length>1?i.finAll.map((x,k)=>{const cls=invState(x)==='late'?' bs-late':invPaidOk(x)?' bs-green':' bs-wait';   // több számla egy projekten: mindegyik külön kártyán
    return `<div class="pb-box bs-box${cls}"><div class="pb-t">${k?'Újabb számla':finT} <span class="muted">· ${ftFmt(num(x.invNet))} + ÁFA</span></div>${bsSent(finT,x)}${bsPaidStep(x)}${bsOpts(x)}</div>`;}).join(''):'';
  const late=(h,x)=>x&&invState(x)==='late'?h.replace('class="pb-box bs-box','class="pb-box bs-box bs-late'):h;   // lejárt, kifizetetlen bizonylat: piros kártya
  const paid=(h,ok)=>ok?h.replace('class="pb-box bs-box','class="pb-box bs-box bs-paid'):h,green=(h,ok)=>ok?h.replace('class="pb-box bs-box','class="pb-box bs-box bs-green'):h;   // kifizetett számla: zöld kártya   // kifizetve: szürke kártya (a linkek kattinthatók maradnak)
  const wait=(h,on)=>on&&!/bs-late|bs-green|bs-paid/.test(h.slice(0,120))?h.replace('class="pb-box bs-box','class="pb-box bs-box bs-wait'):h;   // kiállítva, kifizetésre vár: sárga kártya
  const cDone=!!i.fw||signed;   // aláírt szerződés / keretszerződés: szürke kártya
  const red=(h,on)=>on?h.replace('class="pb-box bs-box','class="pb-box bs-box bs-late'):h;   // letelt a hónap, és még nincs kész: piros kártya
  const tigOver=monthOver&&tigNeed&&!appr,finOver=monthOver&&!fx&&!i.noFin&&!i.full&&!i.free&&tot>0;
  const gapH=i.gap&&!o.finAllG?`<div class="bl-gap${i.gap<0?' over':''}"><b>⚠ ${i.gap>0?'Kiszámlázatlan':'Túlszámlázva'}: ${ftFmt(Math.abs(i.gap))} nettó</b><span>A számlák összesen ${ftFmt(i.billedNet)}, a projekt értéke ${ftFmt(projTotal(p))}${i.orgAdj&&i.orgAdj.amt?` (a szervezői jutalékkal csökkentve: ${ftFmt(projTotal(p)-i.orgAdj.amt)})`:''}.</span>${i.gap>0?`<button class="btn primary small" type="button" data-action="bill-inv" data-id="${pid}" data-type="szamla" data-amt="${i.gap}">＋ Számla a különbözetre (${ftFmt(i.gap)})</button>`:'<span>Ha az érték a helyes, jóváíró (sztornó) számla kellhet.</span>'}</div>`:'';
  return {contract:paid(contract,cDone),tig:paid(red(tig,tigOver),appr),adv:wait(paid(late(adv,i.db&&!invPaidOk(i.db)&&!i.el?i.db:null),advPaid),!!i.db&&!advPaid&&!invPaidOk(i.db)),fin:(o.moreNew?(h=>h+`<button class="bl-more-card" type="button" data-action="bill-inv" data-id="${esc(o.moreNew.pid)}" data-type="${o.moreNew.type}" title="${esc(o.moreNew.name)}">＋ ${o.moreNew.label} kiállítása</button>`):fx&&o.moreBtn!==false?(h=>h+`<button class="bl-more-card" type="button" data-action="bill-inv" data-id="${pid}" data-type="szamla" title="Ha az ügyfél utólag újabb terméket rendel ugyanerre a projektre">＋ Újabb számla</button>`):(h=>h))(multiFin?multiFin+gapH:wait(red(green(late(fin,(i.finAll||[]).find(x=>invState(x)==='late')||fx),!!fx&&i.finAll.every(invPaidOk)),finOver),!!fx&&!i.finAll.every(invPaidOk))+gapH)};}
ACT['bl-cstep']=async btn=>{const st=btn.dataset.st;if(!S.fin||!S.fin.billing)return;const arr=S.fin.billing;
  const pids=(btn.dataset.ids?btn.dataset.ids.split(','):[btn.dataset.id]).filter(Boolean);   // összevont cella: a megrendelő összes projektjére
  const undo=[];pids.forEach(pid=>{let b=arr.find(x=>x.projectId===pid);if(!b){b=Object.assign({},billOf(pid));arr.push(b);}
    const prev=Object.assign({},b),patch={contractStatus:st};if(st==='alairva'&&!b.signedAt)patch.signedAt=todayISO();if(st!=='alairva')patch.signedAt='';Object.assign(b,patch);undo.push({pid,b,prev,patch});});render(true);
  try{let d=null;for(const u of undo)d=await call('billSave',Object.assign({projectId:u.pid},u.patch));if(d&&d.billing)S.fin.billing=d.billing;render(true);}catch(e){undo.forEach(u=>Object.assign(u.b,u.prev));render(true);handleErr(e);}};

function tigRepliesLoad(force){if(!billOn()||(S._tigRep&&!force)||S._tigRepBusy)return;if(!tigList().some(t=>t.status==='kikuldve'))return;S._tigRepBusy=1;
  call('tigReplies',{}).then(r=>{S._tigRep=r||{};S._tigRepBusy=0;if(Object.keys(S._tigRep).length&&(S.tab==='szerzodes'||S.projectId))render(true);}).catch(()=>{S._tigRepBusy=0;S._tigRep={};});}
const tigReplyHtml=t=>{const r=S._tigRep&&S._tigRep[t.id];if(!r||t.status!=='kikuldve')return '';
  return `<div class="tig-reply${r.approve?' ok':''}" data-tip="${esc(r.from+' · '+r.at+'\n'+r.text)}">📩 <b>Válasz érkezett</b> <span class="muted">${esc(r.from)} · ${esc(String(r.at).slice(5,10).replace('-','.'))}.</span><div class="tig-rq">„${esc(r.text.slice(0,140))}${r.text.length>140?'…':''}”</div>${r.approve?`<button class="btn primary small" type="button" data-action="tig-approve" data-id="${esc(t.id)}">✓ Jóváhagyottnak jelölöm</button>`:''}</div>`;};
/* Egri Ervin E.V.: a kifizetett, igazolás nélküli számlákhoz a háttér megkeresi a Drive-ban a banki igazolást (közlemény = számlaszám) – munkamenetenként egyszer */
function szProofAutoRun(){if(S._proofAuto||!S.fin||!billOn())return;if(!((S.fin.invoices)||[]).some(x=>x.issuer==='ev'&&!x.payProof&&num(x.invPaid)>0&&x.projectId))return;S._proofAuto=1;
  call('szProofAuto',{}).then(d=>{finApply(d);if(d&&d.proofDone&&d.proofDone.length){toast('🏦 Banki igazolás csatolva: '+d.proofDone.join(', '));render(true);}}).catch(()=>{});}
function viewBilling(){
  setTimeout(()=>tigRepliesLoad(),0);setTimeout(szProofAutoRun,0);
  if(typeof szIdxEnsure==='function')setTimeout(szIdxEnsure,0);   // a számlajegyzék előtöltése a háttérben (gyors cégnév-kereséshez)
  if(!billOn())return `<div class="panel">${empty('Ez a fül a háttérkód frissítése után érhető el.')}</div>`;
  if(!S.fin)return finLoadingView();
  if(!S.fin.billing)return `<div class="panel">${empty('A Szerződés és számlázás a legújabb háttérkód (Code.gs) bemásolása és új verzióként való telepítése után érhető el.')}</div>`;
  const f=S.blf||(S.blf={v:'honap',q:''}),q=f.q.trim().toLowerCase();
  const all=S.projects.filter(p=>p.status!=='lemondva'&&pr(p)).map(billInfo);
  const curM=f.m||todayISO().slice(0,7);
  const sets={honap:all.filter(i=>pr(i.p).start.slice(0,7)===curM),teendo:all.filter(i=>!i.closed),kint:all.filter(i=>i.openSum>0||i.unbilledNet>0),kintb:all.filter(i=>i.openSum>0),kintn:all.filter(i=>i.unbilledNet>0),lejart:all.filter(i=>i.late.length),kiall:all.filter(i=>i.todo),szerzodes:all.filter(i=>i.noContract&&!i.closed),lezart:all.filter(i=>i.closed),mind:all};
  const labels=[['honap','📅 '+F_YM.format(toDate(curM+'-01'))],['teendo','Nyitott'],['kiall','Kiállítandó díjbekérő / végszámla'],['szerzodes','Szerződés hiányzik'],['kint','Kintlévő'],['kintb','Kintlévő (bizonylattal)'],['kintn','Kintlévő (bizonylat nélkül)'],['lejart','Lejárt'],['lezart','Lezárt'],['mind','Mind']];
  let list=sets[f.v]||all;if(q)list=list.filter(i=>fold([i.p.name,i.p.client,...i.inv.map(x=>x.no)].join(' ')).includes(fold(q)));
  list.sort((a,b)=>String(pr(b.p).start).localeCompare(String(pr(a.p).start)));
  const months=[];list.forEach(i=>{const m=pr(i.p).start.slice(0,7);let g=months.find(x=>x.m===m);if(!g)months.push(g={m,arr:[]});g.arr.push(i);});
  const cols=6,openSum=Math.round(all.reduce((s,i)=>s+i.openNet+i.unbilledNet,0)),unbilledSum=Math.round(all.reduce((s,i)=>s+i.unbilledNet,0)),lateSum=Math.round(all.reduce((s,i)=>s+i.lateNet,0)),todo=all.filter(i=>i.todo).length,noC=sets.szerzodes.length;
  const mRev=sets.honap.reduce((s,i)=>s+projTotal(i.p),0),mPaid=sets.honap.reduce((s,i)=>s+i.inv.filter(x=>x.kind!=='storno'&&!(x.kind==='dijbekero'&&(x.ref||i.el))).reduce((a,x)=>a+num(x.invPaid)*invShare(x,i.p.id)*invNetR(x),0),0);   // a kiválasztott hónap bevétele és befolyt összege
  const sz=S.fin.sz||{},nCl=l=>new Set(l.map(i=>String(i.p.client||'').trim().toLowerCase()||i.p.id)).size;   // ügyfelek száma
  return `<div class="page-head bill-head"><div class="grow"><h2>Szerződés és számlázás</h2>${monthNav('bill-month',[...new Set(all.map(i=>pr(i.p).start.slice(0,7)).concat([todayISO().slice(0,7)]))].sort().reverse(),curM)}</div>
      ${sz.hasKey?`<button class="btn outline small" type="button" data-action="sz-sync"${S._szSyncing?' disabled':''} title="${S._szSyncing?'Lekérdezés a számlázz.hu-ból…':esc(sz.lastSync?'Utoljára: '+sz.lastSync:'')}">${S._szSyncing?'<span class="spin sm"></span><span class="bh-lg2"> Kifizetések…</span>':'🔄<span class="bh-lg2"> Kifizetések</span>'}</button>`:''}
      <button class="btn outline small" type="button" data-action="sz-settings">🧾<span class="bh-lg"> Számlázás beállításai</span></button><button class="btn outline small" type="button" data-action="tig-new">📝 TIG<span class="bh-lg"> kiállítása</span></button></div>
    ${sz.hasKey?'':`<div class="banner"><p>A számlák kiállításához és a kifizetések követéséhez add meg a számlázz.hu Agent-kulcsot a <b>Számlázás beállításai</b> gombbal.</p></div>`}
    <div class="tiles fin-tiles">
      <div class="tile-search"><input class="inp search" id="q-bill" type="search" placeholder="🔍 Projekt, ügyfél, számlaszám…" value="${esc(f.q)}" aria-label="Keresés"></div>
      <button class="tile tile-btn" type="button" data-action="blf" data-v="honap"><div class="tile-n">${ftFmt(mRev)}</div><div class="tile-l">${esc(F_YM.format(toDate(curM+'-01')).replace(/^\d{4}\.\s*/,''))} havi bevétel</div></button>
      <button class="tile tile-btn${unbilledSum?' warn':''}${f.v==='kintn'?' on':''}" type="button" data-action="blf" data-v="kintn" aria-pressed="${f.v==='kintn'}" data-tip="Esedékes projektek (a mostani és korábbi hónapok), amelyekhez még semmilyen bizonylat nem készült"><div class="tile-n">${ftFmt(unbilledSum)}</div><div class="tile-l">kintlévőség bizonylat nélkül <span class="muted">nettó</span></div></button>
      <button class="tile tile-btn${f.v==='kintb'?' on':''}" type="button" data-action="blf" data-v="kintb" aria-pressed="${f.v==='kintb'}" data-tip="Kiállított, még nem (teljesen) kifizetett díjbekérők és számlák"><div class="tile-n">${ftFmt(openSum-unbilledSum)}</div><div class="tile-l">kintlévőség bizonylattal <span class="muted">nettó</span></div></button>
      <button class="tile tile-btn${lateSum?' bad':''}${f.v==='lejart'?' on':''}" type="button" data-action="blf" data-v="lejart" aria-pressed="${f.v==='lejart'}"><div class="tile-n">${ftFmt(lateSum)}</div><div class="tile-l">lejárt</div></button>
    </div>
    ${list.length?`<div class="bl2-list">${months.map(g=>`<div class="bl2-month"><span class="bm-name">${esc(F_YM.format(toDate(g.m+'-01')))}</span> <span class="muted">· ${g.arr.length} projekt</span></div>${billMonthRows(g.arr)}`).join('')}</div>`
      :`<div class="panel">${empty(all.length?'Nincs a szűrésnek megfelelő projekt.':'Még nincs dátummal rendelkező projekt.')}</div>`}
    `;
}
/* ===== Teljesítésigazolások: kiküldve → jóváhagyva → számla a TIG alapján (közös számla az összes tételre) ===== */
const TIG_ST={kiallitva:['Elküldésre vár','p-warn'],kikuldve:['Jóváhagyásra vár','p-warn'],jovahagyva:['Jóváhagyva','p-info'],szamlazva:['Számlázva','p-ok']};
/* TIG-számla teljesítési dátuma = a benne lévő munkák utolsó (rendezvény)napja, nem a hónap vége (Ervin, 2026-12-08: Kulcsár Akadémia, dec. 1–3. → dec. 31. lett).
   Csak a TIG hónapjába eső napok számítanak (hónap nélkül: bármely nap, üres eredmény = nincs dátum); ha egyik projektnek sincs dátuma, a hónap utolsó napja a tartalék. */
function tigFulfill(t,ps,rows){const mo=String(t.month||''),ids=new Set(ps);(rows||[]).forEach(r=>{if(r&&r.pid)ids.add(r.pid);});
  let best='';ids.forEach(id=>{const r=pr(projById(id));if(!r)return;const d=!mo||r.end.slice(0,7)===mo?r.end:r.start.slice(0,7)===mo?r.start:'';if(d>best)best=d;});
  if(best||!mo)return best;const [y,m]=mo.split('-').map(Number);return y&&m?new Date(Date.UTC(y,m,0)).toISOString().slice(0,10):todayISO();}
function tigInvoice(id){const t=tigList().find(x=>x.id===id);if(!t)return;let rows=[];try{rows=JSON.parse(t.rows||'[]');}catch(e){}
  let ps=tigPids(t).filter(projById);if(!ps.length)ps=tigProjects(t.client,t.month).map(p=>p.id);
  if(!ps.length){toast('A TIG-hez nem tartozik projekt az appban – a számlát a projektnél vagy a számlázz.hu-ban állítsd ki, majd rendeld hozzá.',true);return;}
  szInvoiceModal('project',ps[0],{type:'szamla',tigId:t.id,projectIds:ps.slice(1),fulfill:tigFulfill(t,ps,rows),
    items:rows.map(r=>({name:(String(r.task||'').replace(/\s+/g,' ').trim()+(r.period?' – '+r.period:'')).slice(0,300),qty:1,price:num(r.amount),pid:r.pid||''}))});}
async function tigAct(b,action){if(b)b.disabled=true;try{const d=await call('tigSave',{id:b.dataset.id,action});finApply(d);toast(action==='approve'?'TIG jóváhagyva – kiállíthatod a számlát.':action==='send'?'TIG elküldve – jóváhagyásra vár.':action==='unsend'?'TIG: elküldés visszavonva.':action==='delete'?'TIG törölve a listából.':'Jóváhagyás visszavonva.');}catch(e){handleErr(e);if(b)b.disabled=false;}}
/* TIG küldése e-mailben: címzett a megrendelő képviselője (és a kapcsolattartó), szöveg szerkeszthető, a PDF csatolva */
const TIG_MAIL_DEF={subject:'Teljesítésigazolás – Lumos Motion Kft. – {honap}',text:'Kedves {nev}!\n\nMellékelten küldöm a {honap} havi teljesítésigazolást ({ugyfel}). Kérlek, nézd át, és ha minden rendben, jelezz vissza, hogy jóváhagyjátok – ezután állítjuk ki a számlát.'};
const tigTpl=(s,v)=>String(s||'').replace(/\{(nev|ugyfel|honap|osszeg|tetelek)\}/g,(m,k)=>v[k]??m);
const clTigMail=c=>{try{const o=typeof c.tigMail==='string'?JSON.parse(c.tigMail||'null'):c.tigMail;return o&&typeof o==='object'?o:null;}catch(e){return null;}};
/* TIG küldése e-mailben: a sablon ügyfelenként személyre szabható ({nev}, {ugyfel}, {honap}, {osszeg}, {tetelek}), a PDF csatolva */
/* a TIG-levél adatai (ügyfél, hónap, tételek, összeg alapján) – a TIG-ablak és az utólagos küldés is ezt használja */
function tigMailCtx(client,month,rows,total){const n=s=>String(s||'').trim().toLowerCase(),c=(S.clients||[]).find(x=>n(x.name)===n(client))||{},own=clTigMail(c),def=(S.fin.settings&&S.fin.settings.tigMail)||TIG_MAIL_DEF;
  const MN=['január','február','március','április','május','június','július','augusztus','szeptember','október','november','december'];
  const v={nev:huFirst((c.rep||c.contactName||''))||'Partnerünk',ugyfel:client,honap:month?month.slice(0,4)+'. '+MN[Number(month.slice(5,7))-1]:'',osszeg:ftFmt(num(total))+' + ÁFA',tetelek:(rows||[]).map(r=>'• '+r.task+(r.period?' ('+r.period+')':'')).join('\n')};
  const tpl0=own||def,tpl=Object.assign({},tpl0,{text:String(tpl0.text||'').replace(/\s*\n\s*Köszönöm!?\s*$/i,'')}),to=own&&own.to?own.to:[c.repEmail,c.contactEmail].filter(Boolean).filter((x,i,l)=>l.indexOf(x)===i).join(', ');
  return {c,own,v,tpl,to,cc:own&&own.cc||''};}
/* a konkrét értékeket visszaírjuk helyőrzőkre, hogy a sablon más hónapra / más ügyfélre is jó legyen */
const tigMailBack=(s,v)=>{let o=String(s);[['tetelek',v.tetelek],['osszeg',v.osszeg],['honap',v.honap],['ugyfel',v.ugyfel],['nev',v.nev]].forEach(([k,val])=>{if(val&&String(val).length>2)o=o.split(val).join('{'+k+'}');});return o;};
const tigMailSave=(fd,x,a)=>{if(fd.get('saveCl')&&x.c.id)saveClientRec(Object.assign({},x.c,{oldName:'',tigMail:{to:a.to,cc:a.cc,subject:tigMailBack(a.subject,x.v),text:tigMailBack(a.text,x.v)}})).then(()=>toast('Sablon mentve: '+x.v.ugyfel)).catch(handleErr);
  if(fd.get('saveDef'))call('finSettings',{tigMail:{subject:tigMailBack(a.subject,x.v),text:tigMailBack(a.text,x.v)}}).then(r=>{finApply(r);toast('Alapsablon mentve');}).catch(handleErr);};
const tigMailFields=(x,file)=>`${mf('mto','Címzett',{v:x.to,ph:'nev@ceg.hu',max:300})}${mf('mcc','Másolat (nem kötelező)',{v:x.cc,max:300})}${mf('msubj','Tárgy',{full:true,v:tigTpl(x.tpl.subject,x.v),max:200})}
    <div class="field full"><label for="m-mtext">Üzenet <span class="muted">– így megy ki, az aláírásoddal (kattints bele és írd át)</span></label><div class="q-mail sz-mail"><div class="q-mb"><textarea class="sz-mtext tig-mtext" id="m-mtext" data-mail-rte name="mtext" rows="8" maxlength="5000">${esc(tigTpl(x.tpl.text,x.v))}</textarea><div class="sz-sig tig-sig">${S._mySig||''}</div></div></div></div>
    <div class="field full tm-save"><label><input type="checkbox" name="saveCl"><span>Mentés sablonként <b class="tm-cl">${esc(x.v.ugyfel)}</b> ügyfélhez (címzettek, másolat, szöveg)</span></label><label><input type="checkbox" name="saveDef"><span>Mentés alapsablonként minden ügyfélhez</span></label>
      <small class="hint" style="margin:2px 0 0">${x.own?'✓ Ennek az ügyfélnek saját sablonja van. ':''}A sablonban a nevek helyett helyőrzők kerülnek mentésre: {nev}, {ugyfel}, {honap}, {osszeg}, {tetelek}.</small></div>
    <p class="hint field full" style="margin:0">📎 Csatolva: <b>${esc(file||'a TIG PDF-je')}</b></p>`;
/* a levél szövegmezője pontosan akkora, mint a szöveg – az aláírás közvetlenül alatta, ahogy a levélben */
const tigTaFit=()=>document.querySelectorAll('textarea.tig-mtext').forEach(t=>{if(!t.offsetParent)return;t.style.height='0px';t.style.height=Math.max(60,t.scrollHeight+2)+'px';});
document.addEventListener('input',e=>{if(e.target.classList&&e.target.classList.contains('tig-mtext'))tigTaFit();});
const tigSigLoad=()=>(S._mySig!=null?Promise.resolve(S._mySig):call('mySignature').then(r=>(S._mySig=(r&&r.html)||'')).catch(()=>(S._mySig=''))).then(h=>{document.querySelectorAll('.tig-sig').forEach(g=>{g.innerHTML=h||'';});tigTaFit();});
const tigMailRead=fd=>({to:String(fd.get('mto')||'').trim(),cc:String(fd.get('mcc')||'').trim(),subject:String(fd.get('msubj')||'').trim(),text:String(fd.get('mtext')||'')});
function tigMailModal(id){const t=tigList().find(x=>x.id===id);if(!t){toast('A TIG még nem töltődött be – frissíts.',true);return;}
  let rows=[];try{rows=JSON.parse(t.rows||'[]');}catch(e){}const x=tigMailCtx(t.client,t.month,rows,t.total);
  openModal('TIG küldése e-mailben',`<div class="fields">${tigMailFields(x,t.fileName||'TIG.pdf')}</div>`,
    {submitLabel:'Küldés',submit:async fd=>{const a=Object.assign({id},tigMailRead(fd));
      if(!a.to){toast('Add meg a címzettet.',true);return;}
      try{const d=await call('tigSend',a);closeModal();finApply(d);toast('TIG elküldve: '+a.to);tigMailSave(fd,x,a);}
      catch(e){handleErr(e);}}});tigSigLoad();}
/* Fizetési emlékeztető levél: a TIG-levélhez hasonlóan szerkeszthető, a küldő saját címéről és aláírásával, a számla PDF-jével */
const REM_MAIL_DEF={subject:'Fizetési emlékeztető – {szamlaszam}',text:'Kedves {nev}!\n\nSzeretném jelezni, hogy {az} {szamlaszam} számú {bizonylat} ({projekt}) fizetési határideje {hatarido} volt, és nálunk még nem látjuk a {osszeg} beérkezését. Kérlek, nézzétek meg, és ha még nem történt meg, rendezzétek az utalást. A {bizonylat} PDF-jét mellékelten újra küldöm.\n\nHa közben már elutaltátok, köszönöm, és tekintsétek tárgytalannak ezt a levelet.'};
const remTpl=(s,v)=>String(s||'').replace(/\{(nev|ugyfel|szamlaszam|az|bizonylat|projekt|hatarido|kelt|osszeg)\}/g,(m,k)=>v[k]??m);
const huLong=d=>{if(!/^\d{4}-\d{2}-\d{2}/.test(String(d||'')))return '';const MN=['január','február','március','április','május','június','július','augusztus','szeptember','október','november','december'];return d.slice(0,4)+'. '+MN[Number(d.slice(5,7))-1]+' '+Number(d.slice(8,10))+'.';};
function remMailCtx(x){const n=s=>String(s||'').trim().toLowerCase(),p=projById(x.projectId),cn=(p&&p.client)||x.buyer||'',c=(S.clients||[]).find(y=>n(y.name)===n(cn))||(S.clients||[]).find(y=>n(y.name)===n(x.buyer))||{};
  const pn=invPids(x).map(id=>(projById(id)||{}).name).filter(Boolean).join(', ');
  const open=Math.max(0,num(x.invGross)-num(x.invPaid)),no=String(x.no||'');
  const v={nev:huFirst(c.finName||c.rep||c.contactName||'')||'Partnerünk',ugyfel:c.name||cn,szamlaszam:no,az:/^[aeiouáéíóöőúüű15]/i.test(no)?'az':'a',bizonylat:x.kind==='dijbekero'?'díjbekérő':'számla',projekt:pn||cn,hatarido:huLong(x.due),kelt:huLong(x.date),osszeg:'bruttó '+ftFmt(open)};
  const own=(()=>{try{const o=typeof c.remindMail==='string'?JSON.parse(c.remindMail||'null'):c.remindMail;return o&&typeof o==='object'&&o.text?o:null;}catch(e){return null;}})();
  const def=own||(S.fin&&S.fin.settings&&S.fin.settings.remindMail)||REM_MAIL_DEF,tpl=Object.assign({},def);
  if(x.remindAt&&/^Fizetési emlékeztető/.test(tpl.subject||''))tpl.subject='Ismételt f'+tpl.subject.slice(1);   // második emlékeztetőnél
  const fin=String(szFinEmail(c)||'').split(/[,;\s]+/).filter(e=>e.includes('@')),rep=String(szRepEmail(c,p)||'').trim();
  const to=(fin.length?fin:[rep]).filter(Boolean).filter((e,i,l)=>l.indexOf(e)===i),cc=fin.length&&rep&&!fin.map(n).includes(n(rep))?[rep]:[];
  return {c,own,v,tpl,to:to.join(', '),cc:cc.join(', ')};}   // a címzett mindig az ügyfél mostani adataiból jön (a sablon csak a tárgyat és a szöveget őrzi), így a javított cím azonnal érvényes
const remMailBack=(s,v)=>{let o=String(s);[['projekt',v.projekt],['osszeg',v.osszeg],['hatarido',v.hatarido],['kelt',v.kelt],['szamlaszam',v.szamlaszam],['ugyfel',v.ugyfel],['nev',v.nev],['bizonylat',v.bizonylat]].forEach(([k,val])=>{if(val&&String(val).length>2)o=o.split(val).join('{'+k+'}');});return o.replace(/\b(az|a) \{szamlaszam\}/g,'{az} {szamlaszam}').replace(/^Ismételt f/,'F');};
function remMailModal(id){const x=((S.fin&&S.fin.invoices)||[]).find(i=>i.id===id);if(!x){toast('A számla még nem töltődött be – frissíts.',true);return;}
  if(invPaidOk(x)){toast('Ez a számla már ki van fizetve.',true);return;}
  const m=remMailCtx(x),n=remLog(x).length;
  openModal('Fizetési emlékeztető – '+x.no,`<div class="fields">${n?`<p class="hint field full" style="margin:0">Eddig ${n} emlékeztető ment ki, utoljára ${esc(String(x.remindAt||'').slice(0,16).replace(/-/g,'.'))}.</p>`:''}${mf('mto','Címzett',{v:m.to,max:300})}${mf('mcc','Másolat (nem kötelező)',{v:m.cc,max:300})}${mf('msubj','Tárgy',{full:true,v:remTpl(m.tpl.subject,m.v),max:200})}
    <div class="field full"><div class="q-mail sz-mail"><div class="q-mb"><textarea class="sz-mtext tig-mtext" id="m-mtext" data-mail-rte name="mtext" rows="8" maxlength="5000" aria-label="Üzenet">${esc(remTpl(m.tpl.text,m.v))}</textarea><div class="sz-sig tig-sig">${S._mySig||''}</div></div></div></div>
    <div class="field full tm-save"><label><input type="checkbox" name="pdf" value="1" checked><span>📎 A ${esc(m.v.bizonylat)} PDF-jének csatolása (<b>${esc(x.no)}.pdf</b>)</span></label>${m.c.id?`<label><input type="checkbox" name="saveCl"><span>Mentés sablonként <b class="tm-cl">${esc(m.v.ugyfel)}</b> ügyfélhez (tárgy, szöveg)</span></label>`:''}
      <small class="hint" style="margin:2px 0 0">${m.own?'✓ Ennek az ügyfélnek saját emlékeztető-sablonja van. ':''}A sablonban a konkrét adatok helyett helyőrzők kerülnek mentésre: {nev}, {szamlaszam}, {bizonylat}, {projekt}, {hatarido}, {osszeg}. A címzett mindig az ügyfél adatlapjáról jön.</small></div></div>`,
    {submitLabel:'✉️ Emlékeztető küldése',submit:async fd=>{const a={id,to:String(fd.get('mto')||'').trim(),cc:String(fd.get('mcc')||'').trim(),subject:String(fd.get('msubj')||'').trim(),text:String(fd.get('mtext')||''),pdf:!!fd.get('pdf')};
      if(!a.to){toast('Add meg a címzettet.',true);$('m-mto')&&$('m-mto').focus();return;}if(!a.subject){toast('Add meg a levél tárgyát.',true);return;}
      const btn=document.querySelector('#mform button[type=submit]');if(btn){btn.disabled=true;btn.textContent='Küldés…';}
      if(fd.get('saveCl')&&m.c.id)a.saveCl={clientId:m.c.id,client:m.c.name,subject:remMailBack(a.subject,m.v),text:remMailBack(a.text,m.v)};
      try{const d=await call('szRemindSend',a);closeModal();if(d&&d.client){S.clients=(S.clients||[]).filter(c=>c.id!==d.client.id).concat([d.client]);}finApply(d);toast('✉️ Emlékeztető elküldve: '+a.to+(d&&d.client?' · sablon mentve: '+m.v.ugyfel:''));}
      catch(e){handleErr(e);if(btn){btn.disabled=false;btn.textContent='✉️ Emlékeztető küldése';}}}});tigSigLoad();}
ACT['sz-remind']=b=>remMailModal(b.dataset.id);
/* az elküldött emlékeztető levél(ek) megtekintése – a legutóbbi felül */
ACT['sz-remind-view']=async b=>{const x=((S.fin&&S.fin.invoices)||[]).find(i=>i.id===b.dataset.id);if(!x)return;
  const show=L=>{const one=(r,k)=>`<div class="rmv${k?' rmv-old':''}"><div class="rmv-h"><b>${esc(String(r.at||'').slice(0,16).replace(/-/g,'.'))}</b>${r.by?` · ${esc(r.by)}`:''}</div>
      <div class="rmv-m"><span class="muted">Címzett:</span> ${esc(r.to||'')}${r.cc?` · <span class="muted">Másolat:</span> ${esc(r.cc)}`:''}</div>${r.subject?`<div class="rmv-m"><span class="muted">Tárgy:</span> ${esc(r.subject)}</div>`:''}
      ${r.text?`<div class="rmv-t">${esc(r.text)}</div>${r.pdf?`<div class="rmv-m">📎 ${esc(x.no)}.pdf</div>`:''}`:'<div class="rmv-m muted">A levél szövege ennél a küldésnél nem érhető el.</div>'}</div>`;
    openModal('Elküldött emlékeztető'+(L.length>1?'k':'')+' – '+x.no,`<div class="rmv-list">${L.map(one).join('')}</div>`,{left:`<button type="button" class="btn outline" data-action="sz-remind" data-id="${esc(x.id)}">✉️ Újabb emlékeztető</button>`,cancelLabel:'Bezárás'});};
  const loc=remLog(x).slice().reverse();if(loc.length&&loc.every(r=>r.text)){show(loc);return;}
  b.disabled=true;try{const d=await call('szRemindView',{id:x.id});show((d&&d.log)||loc);}catch(e){handleErr(e);if(loc.length)show(loc);}finally{b.disabled=false;}};
Object.assign(ACT,{'tig-mail':b=>tigMailModal(b.dataset.id),'tig-send':b=>tigAct(b,b.dataset.st),'tig-approve':b=>tigAct(b,'approve'),'tig-unapprove':b=>tigAct(b,'unapprove'),'tig-invoice':b=>tigInvoice(b.dataset.id),
  'tig-del':b=>openModal('TIG törlése a listából?','<p style="margin:0">A PDF a Drive-ban megmarad, csak a nyilvántartásból kerül ki.</p>',{submitLabel:'Törlés',submit:async()=>{closeModal();await tigAct(b,'delete');}})});

/* Projekt szerződés- és számlázási beállításai + szerződés feltöltése */
function billModal(pid,focus){const p=projById(pid);if(!p)return;const b=billOf(pid),fw=fwFor(p),fwAny=fwOfClient(p.client);
  openModal('Szerződés és számlázás – '+(p.name||''),`<div class="fields">
    ${fw&&fw.mode==='nemkell'?`<div class="field full fw-note">🚫 <b>${esc(p.client)}</b> nem igényel szerződést – ennél a projektnél sem kérjük. <button class="linkbtn" type="button" data-action="fw-edit" data-id="${esc(fw.id)}">Módosítás</button></div>`:fw?`<div class="field full fw-note">🤝 <b>${esc(p.client)}</b> céggel keretszerződés van${fw.validTo?' (érvényes: '+esc(fw.validTo)+')':''} – ennél a projektnél nem kell külön szerződés. ${fw.url?`<a href="${esc(fw.url)}" target="_blank" rel="noopener">Megnyitás</a> · `:''}<button class="linkbtn" type="button" data-action="fw-edit" data-id="${esc(fw.id)}">Keretszerződés szerkesztése</button>
      <small class="hint" style="margin:4px 0 0">Ha mégis külön szerződés kell ehhez a projekthez, állítsd be lent az állapotát.</small></div>`:fwAny?`<div class="field full fw-note warn">⚠️ ${esc(p.client)} keretszerződése ${esc(fwAny.validTo)}-ig volt érvényes, ez a projekt utána van. <button class="linkbtn" type="button" data-action="fw-edit" data-id="${esc(fwAny.id)}">Meghosszabbítás</button></div>`:''}
    ${ms('contractStatus','Szerződés állapota',Object.entries(CONTRACT_LABEL).map(([k,l])=>[k,k===''&&fw?'Keretszerződés alapján':l]),b.contractStatus||'')}
    ${mf('signedAt','Aláírás dátuma',{type:'date',v:b.signedAt||''})}
    <div class="field full"><label for="m-cfile">Szerződés feltöltése (PDF, kép, Word – max. 30 MB)</label>
      <input class="inp" id="m-cfile" name="cfile" type="file" accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.heic">
      <small class="hint" style="margin:4px 0 0">${b.contractUrl?`Jelenleg: <a href="${esc(b.contractUrl)}" target="_blank" rel="noopener">${esc(b.contractName||b.contractUrl)}</a>${b.contractAt?' · '+esc(b.contractAt.slice(0,10)):''} – új fájllal lecseréled. <button class="linkbtn" type="button" data-action="bill-clear" data-id="${esc(pid)}">Leválasztás</button>`:'A projekt Drive-mappájába kerül (ha még nincs, létrehozzuk).'}</small></div>
    ${mf('contractUrl','…vagy szerződés linkje (pl. Drive, aláíró szolgáltatás)',{full:true,v:b.contractFileId?'':(b.contractUrl||''),ph:'https://…',max:500})}
    ${p.client&&!fw?`<div class="field full"><label class="bl-nocontract fw-chk"><input type="checkbox" name="asFw" id="m-asFw"> Ez keretszerződés – <b>${esc(p.client)}</b> további projektjeinél sem kérünk külön szerződést</label>
      <div class="fw-extra" hidden><div class="fields" style="margin-top:8px">${mf('fwValidTo','Érvényes eddig (üresen: határozatlan)',{type:'date'})}</div></div></div>`:''}
    ${ms('mode','Fizetési konstrukció',[['eloleg','Foglaló + végszámla'],['egyben','Egy számla (foglaló nélkül)']],b.mode||'eloleg')}
    ${(()=>{const ii=billInfo(p);return ii.db||ii.el?`<div class="field"><label>Foglaló (%)</label><div class="inp ro-inp" title="A díjbekérő / foglalószámla már ki van állítva – a foglaló nem módosítható">${num(b.advancePct)}% 🔒</div><input type="hidden" name="advancePct" value="${num(b.advancePct)}"></div>`:mf('advancePct','Foglaló (%)',{v:b.advancePct??50,im:'numeric'});})()}
    <div class="field full"><label for="m-note">Megjegyzés (fizetési feltétel, kapcsolattartó a pénzügyön stb.)</label><textarea class="inp" id="m-note" name="note" rows="2" maxlength="500">${esc(b.note||'')}</textarea></div>
  </div>`,{submitLabel:'Mentés',submit:async fd=>{
    const file=($('m-cfile')||{}).files&&$('m-cfile').files[0];
    const d={projectId:pid,contractStatus:fd.get('contractStatus'),signedAt:fd.get('signedAt')||'',mode:fd.get('mode'),advancePct:Number(fd.get('advancePct')),note:String(fd.get('note')||'').trim()};
    const url=String(fd.get('contractUrl')||'').trim();if(!file&&!b.contractFileId)d.contractUrl=url;else if(!file&&url)d.contractUrl=url;
    if(!(d.advancePct>=0&&d.advancePct<=100)){toast('A foglaló 0 és 100% között legyen.',true);return;}
    if(file&&file.size>30*1024*1024){toast('A fájl legfeljebb 30 MB lehet.',true);return;}
    const btn=document.querySelector('#mform button[type=submit]');if(btn){btn.disabled=true;btn.textContent=file?'Feltöltés…':'Mentés…';}
    const asFw=!!fd.get('asFw');
    try{
      if(asFw){   // keretszerződés: az ügyfélhez kerül, a projekt állapota „keretszerződés alapján” (üres) marad
        if(!file&&!url){toast('Töltsd fel a keretszerződést vagy add meg a linkjét.',true);if(btn){btn.disabled=false;btn.textContent='Mentés';}return;}
        const f={client:p.client,signedAt:d.signedAt,validTo:fd.get('fwValidTo')||''};
        if(file){f.b64=await readB64(file);f.name=file.name;f.mime=file.type||'application/octet-stream';}else f.url=url;
        await call('fwSave',f);d.contractStatus='';delete d.contractUrl;
        const r=await call('billSave',d);closeModal();finApply(r);toast('Keretszerződés rögzítve: '+p.client);return;}
      if(file){const b64=await readB64(file);
        await call('billUpload',{projectId:pid,name:file.name,mime:file.type||'application/octet-stream',b64,contractStatus:d.contractStatus||'alairva'});
        if(!d.contractStatus)d.contractStatus='alairva';}
      const r=await call('billSave',d);closeModal();finApply(r);toast(file?'Szerződés feltöltve':'Mentve');}
    catch(e){handleErr(e);if(btn){btn.disabled=false;btn.textContent='Mentés';}}}});
  if(focus==='file'){const f=$('m-cfile');if(f)setTimeout(()=>f.click(),50);}}

Object.assign(ACT,{
  'blf':b=>{const f=S.blf||(S.blf={v:'honap',q:''});f.v=f.v===b.dataset.v?'honap':b.dataset.v;render(true);},   // a csempe ki-be kapcsolja a szűrőt
  'blf-m':b=>{const f=S.blf||(S.blf={v:'honap',q:''});f.m=shiftMonth(f.m||todayISO().slice(0,7),Number(b.dataset.d));f.v='honap';render(true);},
  'bill-edit':b=>billModal(b.dataset.id,b.dataset.focus),
  'bill-adv-link':b=>{
    const p=projById(b.dataset.id),invoice=((S.fin&&S.fin.invoices)||[]).find(x=>x.id===b.dataset.inv);
    if(!p||!invoice)return;
    szLinkModal('project',p.id,'eloleg');
    const input=$('m-no');if(input){input.value=invoice.no;input.focus();}
  },
  'bill-inv':b=>{
    const project=projById(b.dataset.id);
    if(b.dataset.type==='dijbekero'&&project){
      const candidate=billGroupAdvance(billClientMonthProjects(project)).candidate;
      if(candidate&&!invPids(candidate).includes(project.id)){ACT['bill-adv-link']({dataset:{id:project.id,inv:candidate.id}});return;}
    }
    if(!S.fin.sz||!S.fin.sz.hasKey){szSettingsModal('Az Agent-kulcs megadása után tudsz bizonylatot kiállítani.');return;}
    const ids=(b.dataset.ids||'').split(',').filter(id=>id&&projById(id)).sort((x,y)=>String((pr(projById(x))||{}).start).localeCompare(String((pr(projById(y))||{}).start)));   // időrendben   // összevont kártya: egy közös számla, projektenként egy tétellel
    if(ids.length>1){szInvoiceModal('project',ids[0],{type:b.dataset.type,projectIds:ids.slice(1),items:ids.map(id=>{const p=projById(id);return {name:szItemName(p),qty:1,price:projTotal(p),pid:id};})});return;}
    if(b.dataset.amt&&project){szInvoiceModal('project',b.dataset.id,{type:'szamla',items:[{name:szItemName(project),qty:1,price:num(b.dataset.amt),pid:project.id}]});return;}   /* a projekt megemelt értékének kiszámlázatlan része */
    szInvoiceModal('project',b.dataset.id,{type:b.dataset.type});},
  'bill-clear':b=>{const id=b.dataset.id;closeModal();confirmModal('Szerződés leválasztása','A fájl a Drive-ban megmarad, csak a projektről kerül le a hivatkozás.','Leválasztás',()=>finCall('billSave',{projectId:id,clearFile:true},'Leválasztva'));}
});
document.addEventListener('input',e=>{if(e.target.id==='q-bill'){(S.blf||(S.blf={v:'honap',q:''})).q=e.target.value;const pos=e.target.selectionStart;render(true);const n=$('q-bill');if(n){n.focus();try{n.setSelectionRange(pos,pos);}catch(x){}}}});

/* Projekt oldalán (csak ügyvezető): az aktuális projekt szerződése és számlázása */
/* A szerződés- és számlázási kártyák (projektoldal és a Szerződés és számlázás táblázat közös elemei) */
function billBoxes(p){
  const i=billInfo(p),b=i.b,pid=esc(p.id),val=num(p.projectValue);
  const skipC=b.contractStatus==='nemkell'&&!i.fw,skipA=b.mode==='egyben',skipF=i.noFin;
  const tick=(k,on,lock,tip)=>lock?'':`<button class="stage-tick pb-tick${on?' on':''}" type="button" data-action="pb-skip" data-id="${pid}" data-k="${k}" aria-pressed="${on}" data-tip="${on?'Mégis kell':tip}">${on?'✓':''}</button>`;
  const box=(k,title,body,on,lock,tip)=>`<div class="pb-box${on?' skip':''}"><div class="pb-t">${title}</div>${on?'<span class="statuspill p-mute">Nem kell</span>':body}${tick(k,on,lock,tip)}</div>`;
  const contract=i.fw?fwCell(i.fw,'pb-c'):`<div class="pb-c"><span class="statuspill ${CONTRACT_CLS[b.contractStatus||'']}">${CONTRACT_LABEL[b.contractStatus||'']}</span>
    ${b.contractUrl?`<a class="bl-file" href="${esc(b.contractUrl)}" target="_blank" rel="noopener">📎 ${esc(b.contractName||'Szerződés megnyitása')}</a>`:''}${b.contractUrl?'':'<span class="cdrop-tip">📥 Húzd ide a szerződést</span>'}<span class="cdrop-hint">📥 Engedd el a feltöltéshez</span>
    ${b.signedAt?`<span class="bl-meta">aláírva: ${esc(b.signedAt)}</span>`:''}</div>`;
  const suspected=billGroupAdvance(billClientMonthProjects(p)).candidate;
  const adv=(i.db||i.el)?invLine(i.db)+(i.el?invLine(i.el,'Foglaló:'):(i.db&&invPaidOk(i.db)&&!i.db.ref?`<button class="linkbtn" type="button" data-action="bill-inv" data-id="${pid}" data-type="eloleg">+ Foglalószámla</button>`:''))
    :suspected&&!invPids(suspected).includes(p.id)?`<button class="btn outline small bl-adv-link" type="button" data-action="bill-adv-link" data-id="${pid}" data-inv="${esc(suspected.id)}">🔗 Közös foglaló párosítása</button>`
    :billAddBtn(p.id,'dijbekero','Díjbekérő',!i.closed&&i.steps[i.nextI]&&i.steps[i.nextI][0]==='advIssued');
  const fin=i.fin?i.finAll.map(x=>invLine(x)).join('')+`<button class="linkbtn bl-more" type="button" data-action="bill-inv" data-id="${pid}" data-type="szamla">+ Újabb számla</button>`:billAddBtn(p.id,b.mode==='egyben'?'szamla':'vegszamla',b.mode==='egyben'?'Számla':'Végszámla',projDone(p)&&(b.mode==='egyben'||!!(i.db||i.el)));
  const dots=`<div class="bl-dots">${i.steps.map((s,k)=>`<span class="bl-dot${s[2]?' on':''}${k===i.nextI?' cur':''}" title="${esc(s[1])}${s[2]?' ✓':''}"></span>`).join('')}</div>`;
  return {i,b,contract:`${skipC?'':`<div class="cdrop" data-cdrop="${pid}">`}${box('contract','Szerződés',i.fw?contract+'<span class="cdrop-hint">📥 Engedd el a feltöltéshez</span>':contract,skipC,!!i.fw||b.contractStatus==='alairva'||!!b.contractUrl,'Nem kell szerződés?')}${skipC?'':'</div>'}`,adv:`${i.free?`<div class="pb-box skip"><div class="pb-t">Díjbekérő / foglaló</div><span class="statuspill p-mute">🎁 Nem fizetős projekt</span></div><div class="pb-box skip"><div class="pb-t">Végszámla</div><span class="statuspill p-mute">🎁 Nem fizetős projekt</span></div>`:`${box('adv',`Díjbekérő / foglaló${!skipA&&val?` <span class="pb-pct"><input class="pb-pct-in" type="text" inputmode="numeric" maxlength="3" value="${num(b.advancePct)}" data-advpct="${pid}" aria-label="Foglaló %">%</span> <span class="muted">· ${ftFmt(Math.round(val*num(b.advancePct)/100))}</span>`:''}`,adv,skipA,!!(i.db||i.el),'Nem kell díjbekérő?')}
${i.full&&!i.fin?`<div class="pb-box skip"><div class="pb-t">Végszámla</div><span class="statuspill p-mute">Nem kell – 100% foglaló</span></div>`:box('fin',`${skipA?'Számla':'Végszámla'}${val&&!skipF?(skipA?` <span class="muted">${ftFmt(val)} nettó</span>`:` <span class="muted">${100-num(b.advancePct)}% · ${ftFmt(Math.round(val*(100-num(b.advancePct))/100))} nettó</span>`):''}`,fin,skipF,!!i.fin,skipA?'Nem kell számla?':'Nem kell végszámla?')}`}`,state:`<div class="pb-box"><div class="pb-t">Állapot</div>${dots}<span class="statuspill ${i.nextCls}">${esc(i.next)}</span>${i.openSum?`<div class="bl-meta">kintlévő: <b>${ftFmt(i.openSum)}</b>${i.lateSum?` · <span class="bad-txt">lejárt: ${ftFmt(i.lateSum)}</span>`:''}</div>`:''}${i.unbilledNet?`<div class="bl-meta">kintlévő (még nincs bizonylat): <b>${ftFmt(i.unbilledNet)}</b> <span class="muted">nettó</span></div>`:''}</div>`};
}
function projBillingPanel(p){
  if(!billOn()||!p||!p.id||!projById(p.id))return '';
  const wrap=inner=>`<details class="panel fold billing-fold" id="proj-bill" data-fold="billing"${FOLD.billing===true?' open':''}>${inner}</details>`;
  if(!S.fin){if(!S.finErr)finLoad();return wrap(`<summary><h3>📄 Szerződés és számlázás <span class="aside">${S.finErr?'nem sikerült betölteni':'betöltés…'}</span></h3></summary>${S.finErr?`<div class="btns"><button class="btn outline small" type="button" data-action="fin-retry">Újrapróbálás</button></div>`:'<div class="loading"><span class="spin"></span>Betöltés…</div>'}`);}
  if(!S.fin.billing)return wrap(`<summary><h3>📄 Szerződés és számlázás</h3></summary><p class="hint">A legújabb háttérkód (Code.gs) telepítése után érhető el.</p>`);
  const B=billBoxes(p),i=B.i,b=B.b;
  return wrap(`<summary><h3>📄 Szerződés és számlázás <span class="aside">${intlBadge(p.client)}<span class="statuspill ${i.nextCls}">${esc(i.next)}</span></span></h3></summary>
    <div class="pb-grid">${(()=>{const C=billCells(p,i);return C.contract+C.adv+C.tig+`<div class="pb-stack">${C.fin}</div>`;})()}
    </div>${b.note?`<div class="pb-foot"><span class="bl-meta">📝 ${esc(b.note)}</span></div>`:''}`);
}

/* „Nincs szerződés” pipa: a projekthez nem kérünk szerződést (kivéve, ha visszaveszed a pipát) */
document.addEventListener('change',async e=>{const t=e.target;if(!t.dataset||!t.dataset.nocontract||!S.fin||!S.fin.billing)return;
  const pid=t.dataset.nocontract,st=t.checked?'nemkell':'',arr=S.fin.billing;let b=arr.find(x=>x.projectId===pid);const prev=b?b.contractStatus:'';
  if(!b){b=Object.assign({},billOf(pid));arr.push(b);}b.contractStatus=st;render(true);   // azonnal látszik, a mentés a háttérben fut
  try{const d=await call('billSave',{projectId:pid,contractStatus:st});if(d&&d.billing){S.fin.billing=d.billing;render(true);}toast(st?'Ehhez a projekthez nem kell szerződés':'Szerződés kérve');}
  catch(err){b.contractStatus=prev;render(true);handleErr(err);}});

/* ===== Keretszerződések ===== */
const fwNorm=s=>String(s||'').trim().toLowerCase().replace(/\s+/g,' ');
const fwOfClient=c=>c?((S.fin&&S.fin.frameworks)||[]).find(f=>fwNorm(f.client)===fwNorm(c))||null:null;
/* üres sor (pl. a „Nem kell” pipa ki-be kapcsolása után): se szerződés, se „nem igényel” – nem számít keretszerződésnek */
const fwReal=f=>!!f&&(f.mode==='nemkell'||!!f.url||!!f.fileId);
function fwFor(p){const f=fwOfClient(p&&p.client);if(!fwReal(f))return null;const r=pr(p);return !f.validTo||!r||f.validTo>=r.start?f:null;}
const readB64=file=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(String(r.result).split(',')[1]||'');r.onerror=()=>no(new Error('A fájl nem olvasható.'));r.readAsDataURL(file);});
const fwCell=(f,cls)=>f.mode==='nemkell'?`<div class="${cls}"><span class="statuspill p-mute" title="Az ügyfél nem igényel szerződést">🚫 Nem igényel szerződést</span></div>`:`<div class="${cls}">${f.url?`<a class="statuspill p-ok fw-link" href="${esc(f.url)}" target="_blank" rel="noopener" title="${esc(f.fileName||'Keretszerződés megnyitása')}">🤝 Keretszerződés ↗</a>`:`<span class="statuspill p-ok" title="Keretszerződés az ügyféllel">🤝 Keretszerződés</span>`}${f.validTo?`<span class="bl-meta">érvényes: ${esc(f.validTo)}</span>`:''}</div>`;
function fwModal(f){const v=f||{},isNew=!v.id,nk=v.mode==='nemkell',names=[...new Set([...(S.clients||[]).map(c=>c.name),...S.projects.map(p=>p.client)].filter(Boolean))].sort((a,b)=>a.localeCompare(b,'hu'));
  openModal(!isNew?'Szerződés – '+v.client:v.client?'Szerződés – '+v.client:'Új keretszerződés',`<div class="fields">
    <div class="field full"><label for="m-fwClient">Ügyfél</label><input class="inp" id="m-fwClient" name="client" list="fw-clients" value="${esc(v.client||'')}" maxlength="160" autocomplete="off"${!isNew?' readonly':''}><datalist id="fw-clients">${names.map(n=>`<option value="${esc(n)}">`).join('')}</datalist></div>
    <div class="field full"><label class="bl-nocontract fw-chk"><input type="checkbox" id="m-fwNone" name="fwNone"${nk?' checked':''}> Ez az ügyfél nem igényel szerződést – a projektjeinél nem kérjük</label></div>
    <div class="fw-files fields field full"${nk?' hidden':''}><div class="field full"><label for="m-fwFile">Keretszerződés feltöltése (max. 30 MB)</label><input class="inp" id="m-fwFile" type="file" accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.heic">
      ${v.url?`<small class="hint" style="margin:4px 0 0">Jelenleg: <a href="${esc(v.url)}" target="_blank" rel="noopener">${esc(v.fileName||v.url)}</a> – új fájllal lecseréled.</small>`:''}</div>
    ${mf('fwUrl','…vagy link',{full:true,v:v.fileId?'':(v.url||''),ph:'https://…',max:500})}
    ${mf('fwSigned','Aláírás dátuma',{type:'date',v:v.signedAt||''})}${mf('fwValid','Érvényes eddig (üresen: határozatlan)',{type:'date',v:v.validTo||''})}
    </div>${mf('fwNote','Megjegyzés',{full:true,v:v.note||'',max:500})}</div>`,{submitLabel:'Mentés',submit:async fd=>{
    const client=String(fd.get('client')||'').trim(),file=($('m-fwFile')||{}).files&&$('m-fwFile').files[0],url=String(fd.get('fwUrl')||'').trim();
    if(client.length<2){toast('Add meg az ügyfelet.',true);return;}if(file&&file.size>30*1024*1024){toast('A fájl legfeljebb 30 MB lehet.',true);return;}
    const none=!!($('m-fwNone')||{}).checked;const a={id:v.id||'',client,mode:none?'nemkell':'',signedAt:fd.get('fwSigned')||'',validTo:fd.get('fwValid')||'',note:String(fd.get('fwNote')||'').trim()};
    if(file){a.b64=await readB64(file);a.name=file.name;a.mime=file.type||'application/octet-stream';}else if(!v.fileId||url)a.url=url;
    const btn=document.querySelector('#mform button[type=submit]');if(btn){btn.disabled=true;btn.textContent='Mentés…';}
    try{const d=await call('fwSave',a);closeModal();if(a.b64){S.clDocs=null;S._clDocsForce=true;S._clDocsLoading=false;}finApply(d);toast((none?'Nem igényel szerződést: ':'Szerződés mentve: ')+client);}catch(e){handleErr(e);if(btn){btn.disabled=false;btn.textContent='Mentés';}}}});}
Object.assign(ACT,{
  'fw-new':()=>fwModal(null),
  'cl-folder':async b=>{const w=window.open('about:blank','_blank');   // azonnal nyitjuk (különben a böngésző letiltja), a mappa linkje utána érkezik
    try{const r=await call('clientFolder',{client:b.dataset.client});if(w)w.location.href=r.url;else location.href=r.url;}catch(e){if(w)w.close();handleErr(e);}},
  'cl-docs':b=>clDocsModal(b.dataset.client),
  'fw-client':b=>{const f=fwOfClient(b.dataset.client);closeModal();fwModal(f||{client:b.dataset.client});},
  'fw-edit':b=>{const f=((S.fin&&S.fin.frameworks)||[]).find(x=>x.id===b.dataset.id);if(f){closeModal();fwModal(f);}},
  'fw-del':b=>{const id=b.dataset.id,f=((S.fin&&S.fin.frameworks)||[]).find(x=>x.id===id);confirmModal('Keretszerződés törlése',`${f?f.client+': ':''}a projektjeinél újra kérni fogjuk a szerződést. A Drive-fájl megmarad.`,'Törlés',()=>finCall('fwDelete',{id},'Törölve'));}
});
document.addEventListener('change',e=>{if(e.target.id==='m-fwNone'){const x=document.querySelector('.fw-files');if(x)x.hidden=e.target.checked;}if(e.target.id==='m-asFw'){const x=document.querySelector('.fw-extra');if(x)x.hidden=!e.target.checked;}});

/* Ügyfelek fül: „Nem kell szerződés” pipa – azonnal látszik, a mentés a háttérben fut */
document.addEventListener('change',async e=>{const t=e.target;if(!t.dataset||t.dataset.clnone===undefined||!S.fin)return;
  const client=t.dataset.clnone,on=t.checked,list=S.fin.frameworks=(S.fin.frameworks||[]).slice();let f=fwOfClient(client);const prev=f?Object.assign({},f):null;
  if(f){Object.assign(f,{mode:on?'nemkell':''});}else{f={id:'',client,mode:on?'nemkell':'',url:''};list.push(f);}render(true);
  try{const d=await call('fwSave',{id:f.id||'',client,mode:on?'nemkell':''});finApply(d);toast(on?client+': nem kell szerződés':client+': szerződés kérve');}
  catch(err){if(prev)Object.assign(f,prev);else list.splice(list.indexOf(f),1);render(true);handleErr(err);}});

/* Projektoldal: a kártyák pipája = „nem kell” (szerződés / díjbekérő / végszámla) – azonnal látszik, a mentés a háttérben fut */
ACT['pb-skip']=async btn=>{const ids=String(btn.dataset.ids||'').split(',').filter(Boolean);if(ids.length>1){for(const id of ids)await ACT['pb-skip']({dataset:{id,k:btn.dataset.k},getAttribute:a=>btn.getAttribute(a)});return;}   /* összevont kártya: mindegyik projektre */
  const pid=btn.dataset.id,k=btn.dataset.k,on=btn.getAttribute('aria-pressed')!=='true';if(!S.fin||!S.fin.billing)return;
  const arr=S.fin.billing;let b=arr.find(x=>x.projectId===pid);if(!b){b=Object.assign({},billOf(pid));arr.push(b);}const prev=Object.assign({},b);
  const patch=k==='contract'?{contractStatus:on?'nemkell':''}:k==='adv'?{mode:on?'egyben':'eloleg'}:k==='tig'?{tigMode:on?'nemkell':'kell'}:{noFinal:on?'1':''};
  Object.assign(b,patch);const repaint=()=>setTimeout(()=>{const p=S.draft&&S.draft.id===pid?S.draft:projById(pid);const el=$('proj-bill');if(el&&el.isConnected&&p){try{el.outerHTML=projBillingPanel(p)||'';}catch(e){render(true);}}else render(true);},0);repaint();
  try{const d=await call('billSave',Object.assign({projectId:pid},k==='fin'?{noFinal:on}:patch));if(d&&d.billing)S.fin.billing=d.billing;repaint();}
  catch(e){Object.assign(b,prev);repaint();handleErr(e);}};

function tigRowsRead(){return [...document.querySelectorAll('#tig-rows .tig-row')].filter(r=>r.querySelector('.tig-on').checked).map(r=>({period:r.querySelector('.tig-per').value.trim(),task:r.querySelector('.tig-task').value.trim(),link:r.querySelector('.tig-link').value.trim(),amount:(v=>(/^\s*[-−]/.test(v)?-1:1)*(moneyVal(v)||0))(r.querySelector('.tig-amt').value),pid:r.dataset.pid||''})).filter(r=>r.task);}
/* előnézet: a benne lévő linkek (pl. a videó) új lapon nyílnak – a keretben a YouTube nem jelenhet meg */
function tigPrevDoc(h){h=String(h||'');const b='<base target="_blank">';return /<head[^>]*>/i.test(h)?h.replace(/<head[^>]*>/i,m=>m+b):b+h;}
let TIG_PREV_SEQ=0,TIG_PREV_T=0;
/* előnézet: gombra, illetve ha már látszik, minden tétel-változás (pipa, szöveg, összeg, kelt, szolgáltató) után magától frissül */
async function tigPreview(btn,auto){const f=$('mform');if(!f)return;const fd=new FormData(f),client=String(fd.get('client')||''),rows=tigRowsRead(),box=$('tig-prev');
  if(!client){if(!auto)toast('Válaszd ki az ügyfelet.',true);return;}
  if(!rows.length){if(auto){const fr=box&&box.querySelector('iframe');if(fr)fr.srcdoc='<p style="font:14px Arial;color:#666;padding:20px">Nincs kijelölt tétel.</p>';}else toast('Legalább egy tétel kell.',true);return;}
  const seq=++TIG_PREV_SEQ,head=t=>{const h=box&&box.querySelector('.tig-prev-st');if(h)h.textContent=t;};
  if(btn&&!auto){btn.disabled=true;btn.textContent='Előnézet…';}else head(' · frissül…');
  try{const r=await call('tigCreate',{preview:true,client,month:fd.get('tigMonth'),issuer:fd.get('tigIssuer'),date:fd.get('tigDate'),clientAddress:fd.get('tigAddr'),clientTax:fd.get('tigTax'),clientRep:fd.get('tigRep'),rows});
    if(seq!==TIG_PREV_SEQ||!$('tig-prev'))return;   // közben újabb változás jött: azt mutatjuk
    let fr=box.querySelector('iframe');
    if(!fr){box.innerHTML='<div class="tig-prev-h"><b>Előnézet</b> <span class="muted">– így néz ki a PDF; a tételek változásával magától frissül</span><span class="muted tig-prev-st"></span></div><iframe class="tig-frame" title="TIG előnézet" sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"></iframe>';fr=box.querySelector('iframe');}
    fr.srcdoc=tigPrevDoc(r.html);head('');if(!auto)box.scrollIntoView({block:'nearest',behavior:'smooth'});}
  catch(e){if(auto)head(' · nem sikerült frissíteni');else handleErr(e);}finally{if(btn&&!auto){btn.disabled=false;btn.textContent='👁 Előnézet';}}}
function tigAutoPrev(){if(!document.querySelector('#tig-prev iframe'))return;clearTimeout(TIG_PREV_T);TIG_PREV_T=setTimeout(()=>tigPreview(null,true),600);}
/* ===== Teljesítésigazolás (TIG): az ügyfél adott havi munkái egy dokumentumban (PDF a Drive-ba, az ügyfél mappájába) ===== */
const TIG_MN=['január','február','március','április','május','június','július','augusztus','szeptember','október','november','december'];
function tigProjects(client,month,sel){const n=s=>String(s||'').trim().toLowerCase();
  const done=tigDone();return S.projects.filter(p=>p.status!=='lemondva'&&n(p.client)===n(client)&&pr(p)&&pr(p).start.slice(0,7)===month&&(!done.has(p.id)||p.id===sel)).sort(byStart);}
/* az ügyfél további, még nem igazolt, de már teljesített (lezajlott) munkái más hónapokból – évzáráskor egy TIG-re vehetők (Ervin, 2026-12-10) */
function tigMoreProjects(client,month){const n=s=>String(s||'').trim().toLowerCase(),done=tigDone(),T=todayISO();
  return S.projects.filter(p=>p.status!=='lemondva'&&!isFree(p)&&n(p.client)===n(client)&&pr(p)&&pr(p).start.slice(0,7)!==month&&pr(p).end<=T&&!done.has(p.id)&&pr(p).start.slice(0,7)>=shiftMonth(month,-3)).sort(byStart);}
const tigMonthName=m=>['január','február','március','április','május','június','július','augusztus','szeptember','október','november','december'][Number(String(m).slice(5,7))-1]||'';
function tigRowsHtml(client,month,sel){const ps=tigProjects(client,month,sel);
  const more=tigMoreProjects(client,month);
  const moreHtml=more.length?`<div class="tig-more"><div class="tig-more-h">📅 <b>Az ügyfél további, már teljesített munkái</b> <span class="muted">– még nincs róluk TIG; jelöld be, ha ezeket is most igazolod / számlázod (pl. évzáráskor az e havit is)</span> <button type="button" class="linkbtn" data-action="tig-more-all">Mind bejelölése</button></div>${more.map((p,i)=>tigProjRows(p,100+i,true,true)).join('')}</div>`:'';
  if(!ps.length)return `<p class="hint">Ebben a hónapban nincs olyan projekt ennél az ügyfélnél, amelyről még nem készült TIG.</p>`+moreHtml;
  return ps.map((p,i)=>tigProjRows(p,i,false,false)).join('')+moreHtml;}
function tigProjRows(p,i,off,showM){{const r=pr(p),per=r.start===r.end?`${TIG_MN[Number(r.start.slice(5,7))-1]} ${Number(r.start.slice(8))}.`:`${TIG_MN[Number(r.start.slice(5,7))-1]} ${Number(r.start.slice(8))}–${Number(r.end.slice(8))}.`;
    /* a kedvezmény külön tételként (negatív összeg) – a projekt sora a kedvezmény előtti értéket mutatja, így az összesen változatlan (Ervin, 2026-12-10) */
    const disc=extrasOf(p).filter(x=>exSign(x)<0&&num(x.amount));
    return tigRow({period:per,task:p.name||'',link:tigVidLink(p),amount:projTotal(p)+disc.reduce((s,x)=>s+num(x.amount),0),pid:p.id,off},i)
      +disc.map(x=>{const nm=String(x.name||'').trim();return tigRow({period:per,task:/kedvezm/i.test(nm)?nm:'Kedvezmény'+(nm?' – '+nm:''),link:'',amount:-num(x.amount),pid:p.id,off,disc:true},i);}).join('');}}
const tigRow=(r,i)=>`<div class="tig-row${r.disc?' tig-disc':''}"${r.pid?` data-pid="${esc(r.pid)}"`:''}><input type="checkbox" class="tig-on"${r.off?'':' checked'} aria-label="Bekerül"><input class="inp tig-per" value="${esc(r.period||'')}" placeholder="pl. október 6." aria-label="Időszak">${r.pid?`<span class="tig-lw"><input class="inp tig-task" value="${esc(r.task||'')}" placeholder="Feladat" aria-label="Feladat"><a class="tig-open" href="${location.pathname}#p=${esc(r.pid)}" target="_blank" rel="noopener" title="Projekt megnyitása új lapon">📂</a></span>`:`<input class="inp tig-task" value="${esc(r.task||'')}" placeholder="Feladat" aria-label="Feladat">`}<span class="tig-lw"><input class="inp tig-link" value="${esc(r.link||'')}" placeholder="Videó linkje (https://…)" aria-label="Link"><a class="tig-open" href="${esc(/^https:\/\//i.test(r.link||'')?r.link:'#')}" target="_blank" rel="noopener" title="Videó megnyitása"${/^https:\/\//i.test(r.link||'')?'':' hidden'}>↗</a></span>${r.pid?`<span class="tig-aw"><input class="inp tig-amt" readonly tabindex="-1" title="A projekt nettó értéke – a projektben módosítható" value="${esc(moneyFmt(r.amount||''))}" inputmode="numeric" data-money="1" aria-label="Díjazás (nettó Ft)"><span class="tig-afa">Ft + ÁFA</span></span>`:`<span class="tig-aw"><input class="inp tig-amt" value="${esc(moneyFmt(r.amount||''))}" inputmode="numeric" data-money="1" aria-label="Díjazás (nettó Ft)"><span class="tig-afa">Ft + ÁFA</span></span>`}</div>`;
function tigModal(pre){const prevM=shiftMonth(todayISO().slice(0,7),-1),m0=(pre&&pre.month)||(todayISO().slice(8)<'15'?prevM:todayISO().slice(0,7));
  /* projekt szerint választunk (Ervin, 2026-11-29): az ügyfél és a hónap a projektből jön; a hónap többi projektje bejelölhető */
  const lim=shiftMonth(todayISO().slice(0,7),-14),curM=todayISO().slice(0,7),tigged=tigDone(),projs=S.projects.filter(p=>p.client&&p.status!=='lemondva'&&!isFree(p)&&pr(p)&&pr(p).start.slice(0,7)>=lim&&pr(p).start.slice(0,7)<=curM&&(!tigged.has(p.id)||(pre&&pre.pid===p.id))).sort((a,b)=>String(pr(b).start).localeCompare(String(pr(a).start)));
  /* ügyfél + hónap szerint választunk (Ervin, 2026-11-30): egy TIG = egy ügyfél egy havi munkái; a hónap projektjei tételként jelennek meg */
  const grps=[];projs.forEach(p=>{const c=p.client.trim(),m=pr(p).start.slice(0,7),k=c+'|'+m;let g=grps.find(x=>x.k===k);if(!g)grps.push(g={k,c,m,n:0,sum:0});g.n++;g.sum+=projTotal(p);});
  grps.sort((a,b)=>b.m.localeCompare(a.m)||a.c.localeCompare(b.c,'hu'));
  const p0=pre&&pre.pid?projById(pre.pid):pre&&pre.client?projs.find(p=>p.client.trim()===pre.client&&(!pre.month||pr(p).start.slice(0,7)===pre.month)):null,c0=p0?p0.client.trim():'',m00=p0?pr(p0).start.slice(0,7):'',k0=c0?c0+'|'+m00:'';
  const ymL=m=>{const MN=['január','február','március','április','május','június','július','augusztus','szeptember','október','november','december'];return m.slice(0,4)+'. '+MN[Number(m.slice(5,7))-1];};
  openModal('Teljesítésigazolás (TIG) kiállítása',`<div class="fields">
    <div class="field full"><label for="m-tigGrp">Ügyfél és hónap</label><select class="inp" id="m-tigGrp" data-cmb="Keress ügyfélre…"><option value=""></option>${grps.map(g=>`<option value="${esc(g.k)}"${g.k===k0?' selected':''}>${esc(g.c)} · ${esc(ymL(g.m))} · ${g.n} projekt${g.sum?' · '+esc(ftFmt(g.sum))+' nettó':''}</option>`).join('')}</select></div>
    <input type="hidden" id="m-tigClient" name="client" value="${esc(c0)}"><input type="hidden" id="m-tigMonth" name="tigMonth" value="${esc(m00||m0)}">
    ${ms('tigIssuer','Szolgáltató',[['kft','Lumos Motion Kft.'],['ev','Egri Ervin E.V.']],'kft')}
    ${mf('tigDate','Kelt',{type:'date',v:todayISO()})}
    <input type="hidden" id="m-tigAddr" name="tigAddr"><input type="hidden" id="m-tigTax" name="tigTax"><input type="hidden" id="m-tigRep" name="tigRep"><div class="field full" id="tig-cl"></div>
    <div class="field full"><label>Tételek <span class="muted">– díjazás: a projekt nettó értéke + ÁFA (a projektben módosítható); a videó linkje a feladat alá kerül</span></label><div id="tig-rows">${c0?tigRowsHtml(c0,m00,p0.id):'<p class="hint">Válaszd ki az ügyfelet.</p>'}</div>
      <div class="tig-sum" id="tig-sum"></div></div>
  </div><div id="tig-prev"></div><div class="tig-mail-h"><b>✉️ A levél</b> <span class="muted">– a PDF az ügyfél Drive-mappájába is bekerül (Teljesítésigazolások / év)</span></div><div class="fields" id="tig-mail">${c0?tigMailFields(tigMailCtx(c0,m00,[],0)):'<p class="hint field full">Válaszd ki az ügyfelet.</p>'}</div>`,{left:'<button type="button" class="btn outline" data-action="tig-preview">👁 Előnézet</button>',submitLabel:'✉️ TIG küldése e-mailben',submit:async fd=>{
    const client=String(fd.get('client')||''),rows=tigRowsRead();
    if(!client){toast('Válaszd ki az ügyfelet.',true);return;}if(!rows.length){toast('Legalább egy tétel kell.',true);return;}
    const rep=String(fd.get('tigRep')||'').trim();if(rep.length<3){toast('Az ügyfélnél nincs megadva a cég képviselője – pótold az Ügyfelek fülön.',true);return;}
    const mail=tigMailRead(fd);if(!mail.to){toast('Add meg a levél címzettjét.',true);$('m-mto')&&$('m-mto').focus();return;}if(!mail.subject){toast('Add meg a levél tárgyát.',true);return;}
    const ml=v=>String(v||'').split(/[,;]\s*/).map(z=>z.trim()).filter(Boolean);if(!ml(mail.to).concat(ml(mail.cc)).every(z=>/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(z))){toast('Hibás e-mail-cím a címzettnél vagy a másolatnál.',true);return;}
    const btn=document.querySelector('#mform button[type=submit]'),lbl=t=>{if(btn)btn.textContent=t;};if(btn)btn.disabled=true;lbl('PDF készül…');
    /* ha más hónap munkája is bekerült: a TIG időszaka a legkorábbi és a legkésőbbi hónap */
    const mons=[...new Set(rows.map(x=>{const q=x.pid&&projById(x.pid);return q&&pr(q)?pr(q).start.slice(0,7):'';}).filter(Boolean).concat([String(fd.get('tigMonth')||'')]))].filter(Boolean).sort();
    let r;try{r=await call('tigCreate',{client,month:mons[0]||fd.get('tigMonth'),monthTo:mons.length>1?mons[mons.length-1]:'',issuer:fd.get('tigIssuer'),date:fd.get('tigDate'),clientAddress:fd.get('tigAddr'),clientTax:fd.get('tigTax'),clientRep:fd.get('tigRep'),rows});}
    catch(e){handleErr(e);if(btn){btn.disabled=false;lbl('✉️ TIG küldése e-mailben');}return;}
    finApply(r);S.clDocs=null;S._clDocsForce=true;S._clDocsLoading=false;const tid=r.tig&&r.tig.id||'',x=tigMailCtx(client,String(fd.get('tigMonth')||''),rows,r.total);
    lbl('Küldés…');
    try{const d=await call('tigSend',Object.assign({id:tid},mail));closeModal();finApply(d);tigMailSave(fd,x,mail);
      toast(`✓ TIG elküldve: ${mail.to}`);}
    catch(e){closeModal();handleErr(e);toast('A TIG elkészült, de a levél nem ment ki – próbáld újra innen.',true);if(tid)setTimeout(()=>tigMailModal(tid),50);}}});
  setTimeout(()=>{try{cmbAuto();}catch(e){}tigFill();tigSigLoad();},30);}
/* Másik lapon módosított projekt: a TIG-sor neve, összege, linkje frissül */
function tigSyncRows(p){document.querySelectorAll(`#tig-rows .tig-row[data-pid="${CSS.escape(p.id)}"]`).forEach(r=>{const t=r.querySelector('.tig-task'),a=r.querySelector('.tig-amt'),l=r.querySelector('.tig-link');
  if(t)t.value=p.name||'';if(a)a.value=moneyFmt(projTotal(p));if(l&&/^https:\/\//i.test(p.deliveryLink||'')){l.value=p.deliveryLink;l.dispatchEvent(new Event('input',{bubbles:true}));}
  r.classList.add('tig-flash');setTimeout(()=>r.classList.remove('tig-flash'),1200);});tigSum();}
/* a TIG-sor videólinkje (Ervin, 2026-12-07): a megadott átadási link; ha nincs, egyetlen jóváhagyott videónál annak a linkje;
   több videónál a projekt pCloud-mappájának megosztott linkje (ezt a háttérből kérjük le – tigLinkFill) */
function tigVidLink(p){if(/^https:\/\//i.test(p.deliveryLink||''))return p.deliveryLink;const V=(p.videos||[]).filter(v=>v.st==='jovahagyva'&&/^https:\/\//i.test(v.link||''));return V.length===1?V[0].link:'';}
function tigLinkFill(){document.querySelectorAll('#tig-rows .tig-row[data-pid]').forEach(r=>{const inp=r.querySelector('.tig-link');if(!inp||inp.value.trim()||inp.dataset.lkTried)return;inp.dataset.lkTried='1';const pid=r.dataset.pid,p=projById(pid);
  if(!p||!(p.videos||[]).some(v=>v.st==='jovahagyva'||v.st==='leadva'))return;
  call('pcloudProjLink',{projectId:pid}).then(x=>{if(x&&x.link&&!inp.value.trim()&&document.body.contains(inp)){inp.value=x.link;inp.dispatchEvent(new Event('input',{bubbles:true}));}}).catch(()=>{});});}
function tigFill(){setTimeout(tigLinkFill,0);const c=($('m-tigClient')||{}).value;if(!c)return tigSum();const it=knownClients('').find(x=>x.company===c)||{};
  const a=$('m-tigAddr'),t=$('m-tigTax'),r=$('m-tigRep'),rep=[it.rep,it.repTitle].filter(Boolean).join(', ');if(a)a.value=it.address||'';if(t)t.value=it.tax||'';if(r)r.value=rep;
  const box=$('tig-cl');if(box)box.innerHTML=`<div class="tig-cl"><span>Megrendelő adatai <span class="muted">(az ügyfél adataiból)</span></span><b>${esc(it.address||'⚠️ nincs székhely')} · ${esc(it.tax?'adószám: '+it.tax:'⚠️ nincs adószám')} · ${it.rep?esc('aláíró: '+rep):'<span class="bad-txt">⚠️ nincs megadva a cég képviselője</span>'}</b>${!it.rep||!it.address?`<small class="hint" style="margin:2px 0 0">Pótold az Ügyfelek fülön a cég adatainál, majd nyisd meg újra a TIG-et.</small>`:''}</div>`;tigSum();}
/* a TIG-ablak levélrésze: ügyfélváltáskor újra kitöltjük; tétel- / összegváltozáskor a tárgy és a szöveg frissül, amíg kézzel nem írtad át */
function tigMailRefresh(full){const box=$('tig-mail'),c=($('m-tigClient')||{}).value;if(!box||!c)return;const m=($('m-tigMonth')||{}).value,rows=tigRowsRead(),tot=rows.reduce((a,r)=>a+(num(r.amount)||0),0),x=tigMailCtx(c,m,rows,tot);
  if(full||box.dataset.cl!==c){box.dataset.cl=c;box.innerHTML=tigMailFields(x);tigSigLoad();return;}
  const sj=$('m-msubj'),tx=$('m-mtext');if(sj&&!sj.dataset.touched)sj.value=tigTpl(x.tpl.subject,x.v);if(tx&&!tx.dataset.touched){tx.value=tigTpl(x.tpl.text,x.v);tigTaFit();}}
document.addEventListener('input',e=>{const t=e.target;if(t&&(t.id==='m-msubj'||t.id==='m-mtext')&&t.closest('#tig-mail'))t.dataset.touched='1';if(t&&t.closest&&t.closest('#tig-rows')){tigMailRefresh();tigAutoPrev();}});
function tigSum(){tigMailRefresh();tigAutoPrev();const el=$('tig-sum');if(!el)return;const s=[...document.querySelectorAll('#tig-rows .tig-row')].filter(r=>r.querySelector('.tig-on').checked).reduce((a,r)=>a+(moneyVal(r.querySelector('.tig-amt').value)||0),0);el.innerHTML=`Díjazás összesen: <b>${ftFmt(s)}</b> + ÁFA`;}
document.addEventListener('change',e=>{const id=e.target.id;if(id==='m-tigGrp'){const v=String(e.target.value||''),i=v.lastIndexOf('|'),c=$('m-tigClient'),m=$('m-tigMonth'),box=$('tig-rows');if(i<1||!c||!m)return;
    c.value=v.slice(0,i);m.value=v.slice(i+1);['m-tigAddr','m-tigTax','m-tigRep'].forEach(k=>{const x=$(k);if(x)x.value='';});if(box)box.innerHTML=tigRowsHtml(c.value,m.value);tigFill();return;}
  if(id==='m-tigProj'){const p=projById(e.target.value),c=$('m-tigClient'),m=$('m-tigMonth'),box=$('tig-rows');if(!p||!c||!m)return;
    c.value=p.client.trim();m.value=pr(p).start.slice(0,7);['m-tigAddr','m-tigTax','m-tigRep'].forEach(k=>{const x=$(k);if(x)x.value='';});if(box)box.innerHTML=tigRowsHtml(c.value,m.value,p.id);tigFill();return;}
  if(id==='m-tigClient'||id==='m-tigMonth'){const c=($('m-tigClient')||{}).value,m=($('m-tigMonth')||{}).value,box=$('tig-rows');
    if(id==='m-tigClient'){['m-tigAddr','m-tigTax','m-tigRep'].forEach(k=>{const x=$(k);if(x)x.value='';});}
    if(box&&c&&/^\d{4}-\d{2}$/.test(m))box.innerHTML=tigRowsHtml(c,m);tigFill();}
  if(e.target.classList&&e.target.classList.contains('tig-on'))tigSum();
  if(id==='m-tigIssuer'||id==='m-tigDate')tigAutoPrev();});
document.addEventListener('input',e=>{if(e.target.classList&&e.target.classList.contains('tig-amt'))tigSum();
  if(e.target.classList&&e.target.classList.contains('tig-link')){const a=e.target.parentNode.querySelector('.tig-open'),v=e.target.value.trim(),ok=/^https:\/\/\S+$/i.test(v);if(a){a.hidden=!ok;a.href=ok?v:'#';}}});
Object.assign(ACT,{'tig-new':b=>tigModal(b&&b.dataset&&(b.dataset.pid||b.dataset.client)?{pid:b.dataset.pid||'',client:b.dataset.client||'',month:b.dataset.month||''}:null),
  'tig-preview':b=>tigPreview(b),
  'tig-add':()=>{const box=$('tig-rows');if(!box)return;const p=box.querySelector('p.hint');if(p&&!box.querySelector('.tig-row'))p.remove();box.insertAdjacentHTML('beforeend',tigRow({},0));tigSum();}});

/* Foglaló % közvetlenül a kártyán (ablak nélkül) */
document.addEventListener('change',async e=>{const t=e.target;if(!t.dataset||!t.dataset.advpct||!S.fin||!S.fin.billing)return;
  const pid=t.dataset.advpct,v=Math.max(0,Math.min(100,Math.round(Number(t.value)||0)));{const pp=projById(pid),ii=pp&&billInfo(pp);if(ii&&(ii.db||ii.el)){toast('A díjbekérő már ki van állítva – a foglaló nem módosítható.',true);render(true);return;}}const arr=S.fin.billing;let b=arr.find(x=>x.projectId===pid);if(!b){b=Object.assign({},billOf(pid));arr.push(b);}
  const prev=b.advancePct;b.advancePct=v;const repaint=()=>setTimeout(()=>{const p=S.draft&&S.draft.id===pid?S.draft:projById(pid);const el=$('proj-bill');if(el&&el.isConnected&&p){try{el.outerHTML=projBillingPanel(p)||'';}catch(e){render(true);}}else render(true);},0);repaint();
  try{const d=await call('billSave',{projectId:pid,advancePct:v});if(d&&d.billing)S.fin.billing=d.billing;repaint();toast('Foglaló: '+v+'%');}catch(err){b.advancePct=prev;repaint();handleErr(err);}});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.dataset&&e.target.dataset.advpct){e.preventDefault();e.target.blur();}});
document.addEventListener('input',e=>{const t=e.target;if(!t.dataset||!t.dataset.advpct)return;let v=t.value.replace(/\D/g,'').slice(0,3);if(Number(v)>100)v=v.slice(0,2);if(t.value!==v)t.value=v;});   // csak 0–100

/* ===== Régi számlák importálása: a számlázz.hu „csoportos letöltés” ZIP-je (vagy PDF-ek) → javasolt projekt / bevételi sor → jóváhagyás → hozzárendelés =====
   A PDF-eket a böngésző olvassa (pdf.js), a hozzárendelést a szerver a számlázz.hu-tól lekérve hitelesíti (összeg, kifizetés). */
let JSZIPP=null;
const jszipLib=()=>JSZIPP||(JSZIPP=new Promise((ok,no)=>{const sc=document.createElement('script');sc.src='vendor/jszip.min.js';sc.onload=()=>ok(window.JSZip);sc.onerror=()=>{JSZIPP=null;no(new Error('A ZIP-olvasó nem töltődött be.'));};document.head.appendChild(sc);}));
const IMP_STOP=new Set(['kft','zrt','bt','nyrt','kkt','ev','e.v','nonprofit','egyesulet','hungaria','hungary','magyar','video','videó','szolgaltatas','forgatas','es','a','az','the','ltd','gmbh','sztori']);
const impTok=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9 ]+/g,' ').split(/\s+/).filter(w=>w.length>=3&&!IMP_STOP.has(w));
function impName(text,name){const A=impTok(text),B=impTok(name);if(!A.length||!B.length)return 0;
  const m=b=>A.some(a=>{const n=Math.min(a.length,b.length);return n>=4?a.slice(0,n)===b.slice(0,n):a===b;}),hit=B.filter(m).length;
  return hit?Math.max(hit/B.length,m(B[0])?0.6:0):0;}   // az első szó (jellemzően az ügyfél, pl. „Kulcs. Ak.”) egyezése már erős jel
const impDays=(a,b)=>a&&b?Math.abs((toDate(a)-toDate(b))/864e5):999;
/* Lehetséges célok: a projektek és a régi (nem az appból jött) bevételi sorok */
function impTargets(){const T=[];const fromApp=new Set();
  S.projects.filter(p=>p.status!=='lemondva'&&pr(p)).forEach(p=>{T.push({k:'p',id:p.id,label:`${p.name||'Projekt'} · ${p.client||''}`,name:(p.client||'')+' '+(p.name||''),client:p.client||'',date:pr(p).start,amt:projTotal(p),adv:Math.round(num(p.projectValue)*num(billOf(p.id).advancePct||50)/100)});fromApp.add(p.id);});
  ((S.fin&&S.fin.income)||[]).forEach(r=>{if(typeof incProj==='function'&&incProj(r))return;const d=/^\d+/.exec(String(r.day||''));const date=r.month?r.month+'-'+String(d?d[0]:'15').padStart(2,'0'):'';
    if(!date||!/^\d{4}-\d{2}-\d{2}$/.test(date))return;T.push({k:'i',id:r.id,label:`${r.name} · ${r.month} (régi bevétel)`,name:r.name||'',client:'',date,amt:num(r.amount),adv:0});});
  return T;}
function impMatch(o,T){const txt=(o.buyer||'')+' '+(o.items||''),d0=o.fulfill||o.date,net=Math.abs(num(o.invNet)),huf=!o.currency||o.currency==='HUF';
  const sc=T.map(t=>{const nm=Math.max(impName(txt,t.name),t.client?impName(o.buyer||'',t.client)*1.1:0),dd=impDays(d0,t.date);
    let am=0;if(huf&&net){if(net===t.amt)am=45;else if(t.adv&&net===t.adv)am=35;else if(t.amt&&Math.abs(net-t.amt)/t.amt<0.02)am=30;}
    const s=nm*50+am*(nm>0?1:0.4)+(dd<=60?25*(1-dd/60):-30);return {t,s,nm,am,dd};}).filter(x=>x.nm>=0.34||(x.am>=35&&x.dd<=20)).sort((a,b)=>b.s-a.s);
  const best=sc[0];let multi=null;
  if(huf&&net){   // összesítő számla több projektre / sorra (pl. Kulcsár havi, két Lurdy-ügyelet egy számlán) (pl. Kulcsár): azonos ügyfél, a teljesítés hónapja / előtte
    const HM=['január','február','március','április','május','június','július','augusztus','szeptember','október','november','december'],mi=HM.findIndex(h=>new RegExp(h,'i').test(o.items||''));
    const mon=mi>=0?(()=>{let y=Number(d0.slice(0,4));if(mi+1>Number(d0.slice(5,7))+1)y--;return y+'-'+String(mi+1).padStart(2,'0');})():'';
    const c=sc.filter(x=>x.nm>=0.5&&x.t.amt>0&&(mon?x.t.date.slice(0,7)===mon:x.dd<=45&&x.t.date<=addDays(d0,3))).slice(0,16).map(x=>x.t);
    const rec=(i,sum,pick)=>{if(sum===net&&pick.length>1)return pick;if(i>=c.length||sum>net||pick.length>=8)return null;return rec(i+1,sum+c[i].amt,[...pick,c[i]])||rec(i+1,sum,pick);};
    let m=rec(0,0,[]);
    if(!m&&mon&&c.length>1){const sum=c.reduce((s,t)=>s+t.amt,0);if(Math.abs(sum-net)/net<=0.05)m=c;}   // a hónap összes tétele, ha az összeg majdnem egyezik (pl. közben módosult egy díj)
    if(m&&m.every(x=>x.k===m[0].k)){const md=Math.max(...m.map(t=>impDays(d0,t.date)));if(!best||best.am<35||md<best.dd)multi=m;}}
  return {cands:sc.slice(0,8),best,multi,conf:multi?80:best?Math.round(best.s):0};}
async function impRead(files){const out=[],pdfs=[];const st=$('imp-st');const say=t=>{if(st)st.textContent=t;};
  for(const f of files){if(/\.zip$/i.test(f.name)){say('ZIP kicsomagolása…');const Z=await jszipLib(),z=await Z.loadAsync(f);for(const n of Object.keys(z.files).filter(n=>/\.pdf$/i.test(n)&&!z.files[n].dir))pdfs.push({name:n.split('/').pop(),buf:()=>z.files[n].async('arraybuffer')});}
    else if(/\.pdf$/i.test(f.name))pdfs.push({name:f.name,buf:()=>f.arrayBuffer()});}
  const lib=await pdfLib(),nw=Math.min(4,Math.max(1,(navigator.hardwareConcurrency||4)-1)),W=Array.from({length:nw},()=>{try{return new lib.PDFWorker();}catch(e){return null;}});
  let n=0,k=0;const one=async w=>{while(k<pdfs.length){const f=pdfs[k++];try{const r=await pdfItems(await f.buf(),w);const o=invParseItems(r.it,r.W);o.file=f.name;if(o.no)out.push(o);}catch(e){}say(`Számlák beolvasása… ${++n} / ${pdfs.length}`);}};
  await Promise.all(W.flatMap(w=>[one(w),one(w)]));W.forEach(w=>{try{w&&w.destroy();}catch(e){}});
  return out;}
document.addEventListener('change',async e=>{if(e.target.id!=='m-impf')return;const files=[...(e.target.files||[])];if(!files.length)return;
  let L;try{L=await impRead(files);}catch(err){toast(errText(err),true);return;}
  const have=new Set(((S.fin&&S.fin.invoices)||[]).map(x=>x.no)),stornoed=new Set(L.filter(o=>o.storno&&o.storno!=='?').map(o=>o.storno));
  // negatív összegű (helyesbítő / sztornó) számla: az azonos vevő korábbi, ugyanekkora számláját is kihagyjuk
  const nrm=s=>impTok(s).join(' ');L.filter(o=>num(o.invNet)<0).forEach(o=>{o.storno=o.storno||'?';if(o.storno!=='?')return;const orig=L.filter(x=>x!==o&&num(x.invNet)===-num(o.invNet)&&nrm(x.buyer)===nrm(o.buyer)&&String(x.date)<=String(o.date)&&!stornoed.has(x.no)&&num(x.invNet)>0).sort((a,b)=>String(b.date).localeCompare(String(a.date)))[0];if(orig)stornoed.add(orig.no);});
  const T=impTargets();S._imp=L.sort((a,b)=>String(b.date).localeCompare(String(a.date))).map(o=>{const skip=o.storno?'sztornó':stornoed.has(o.no)?'sztornózva':have.has(o.no)?'már az appban':o.issuer==='ev'?'E.V. – kézi rögzítéssel':'';
    const m=skip?{cands:[],conf:0}:impMatch(o,T);const sel=m.multi?'m:'+m.multi.map(t=>t.k+':'+t.id).join(','):m.best?m.best.t.k+':'+m.best.t.id:'';
    return Object.assign(o,{skip,m,sel,on:!skip&&!!sel&&m.conf>=60});});
  // egy cél (projekt / bevételi sor) csak egy foglaló- és egy végszámlát kaphat: a legbiztosabb párosítás nyer, a többi a következő szabad jelöltre lép
  const used={},cls=k=>k==='eloleg'||k==='dijbekero'?'a':'f',key=(v,k)=>v+'|'+cls(k);
  S._imp.filter(o=>!o.skip&&o.sel).sort((a,b)=>b.m.conf-a.m.conf).forEach(o=>{const ok=v=>v.replace(/^m:/,'').split(',').every(t=>!used[key(t,o.kind)]);
    if(!ok(o.sel)){const alt=(o.m.cands||[]).map(c=>c.t.k+':'+c.t.id).find(ok);o.sel=alt||'';o.on=false;}
    if(o.sel)o.sel.replace(/^m:/,'').split(',').forEach(t=>used[key(t,o.kind)]=1);});
  impRender();});
function impRender(){const box=$('imp-list');if(!box||!S._imp)return;const L=S._imp,ok=L.filter(o=>!o.skip),on=ok.filter(o=>o.on).length;
  const st=$('imp-st');if(st)st.innerHTML=`<b>${L.length}</b> számla beolvasva · <b>${ok.length}</b> importálható · <b>${on}</b> kijelölve${L.length-ok.length?` · ${L.length-ok.length} kihagyva (sztornó / már bent / E.V.)`:''}`;
  const opt=o=>{const m=o.m,opts=[];if(m.multi)opts.push([`m:${m.multi.map(t=>t.k+':'+t.id).join(',')}`,`🔗 Közös: ${m.multi.map(t=>t.label.split(' · ')[0]).join(' + ')}`]);
    (m.cands||[]).forEach(c=>opts.push([c.t.k+':'+c.t.id,(c.t.k==='p'?'📁 ':'📒 ')+c.t.label+` · ${ftFmt(c.t.amt)}`]));
    return `<select class="inp imp-sel" data-imp="${esc(o.no)}"><option value="">— nincs párosítva —</option>${opts.map(([v,l])=>`<option value="${esc(v)}"${v===o.sel?' selected':''}>${esc(l)}</option>`).join('')}</select>`;};
  box.innerHTML=`<div class="imp-tools"><button class="linkbtn" type="button" data-action="imp-all" data-v="1">Mind ki</button> · <button class="linkbtn" type="button" data-action="imp-all" data-v="0">Egyik sem</button> <label class="imp-show"><input type="checkbox" id="imp-skipshow"${S._impShowSkip?' checked':''}> kihagyottak mutatása</label></div>
    <div class="sheet-wrap imp-wrap"><table class="sheet imp-tbl"><thead><tr><th></th><th>Számla</th><th>Vevő · tétel</th><th class="r">Nettó</th><th>Típus</th><th>Hozzárendelés</th></tr></thead><tbody>
    ${L.filter(o=>!o.skip||S._impShowSkip).map(o=>`<tr${o.skip?' class="imp-skip"':''}><td>${o.skip?'':`<input type="checkbox" data-impon="${esc(o.no)}"${o.on?' checked':''} aria-label="Importálás">`}</td>
      <td><b>${esc(o.no)}</b><div class="bl-meta">${esc((o.date||'').replace(/-/g,'.'))}</div></td><td>${esc(o.buyer||'—')}<div class="bl-meta">${esc((o.items||'').slice(0,70))}</div></td>
      <td class="r">${o.currency&&o.currency!=='HUF'?esc(o.invNet+' '+o.currency):ftFmt(o.invNet||0)}</td>
      <td>${o.skip?'':`<select class="inp imp-kind" data-impk="${esc(o.no)}">${['szamla','eloleg','vegszamla','dijbekero'].map(k=>`<option value="${k}"${k===o.kind?' selected':''}>${SZ_KIND[k]}</option>`).join('')}</select>`}</td>
      <td>${o.skip?`<span class="muted">${esc(o.skip)}</span>`:opt(o)}</td></tr>`).join('')}</tbody></table></div>`;}
document.addEventListener('change',e=>{const t=e.target;if(!S._imp)return;const f=no=>S._imp.find(o=>o.no===no);
  if(t.dataset.impon){const o=f(t.dataset.impon);if(o){o.on=t.checked;impRender();}}
  else if(t.dataset.imp){const o=f(t.dataset.imp);if(o){o.sel=t.value;o.on=!!t.value;impRender();}}
  else if(t.dataset.impk){const o=f(t.dataset.impk);if(o)o.kind=t.value;}
  else if(t.id==='imp-skipshow'){S._impShowSkip=t.checked;impRender();}});
ACT['imp-all']=b=>{(S._imp||[]).forEach(o=>{if(!o.skip)o.on=b.dataset.v==='1'&&!!o.sel;});impRender();};
async function impRun(){const L=(S._imp||[]).filter(o=>o.on&&!o.skip&&o.sel);if(!L.length){toast('Nincs kijelölt, párosított számla.',true);return;}
  const items=L.map(o=>{const parts=o.sel.replace(/^m:/,'').split(','),first=parts[0].split(':'),it={no:o.no,kind:o.kind};
    if(first[0]==='p'){it.projectId=first[1];it.projectIds=parts.slice(1).map(x=>x.split(':')[1]);}else it.incomeId=first[1];return it;});
  const btn=document.querySelector('#mform button[type=submit]');if(btn)btn.disabled=true;let left=items.slice(),linked=0,errs=[];
  try{while(left.length){const st=$('imp-st');if(st)st.innerHTML=`Hozzárendelés a számlázz.hu-tól ellenőrizve… ${items.length-left.length} / ${items.length}`;
      const d=await call('szLinkBatch',{items:left.slice(0,40)});const b=d.batch||{done:[]};linked+=(b.linked||[]).length;errs.push(...(b.errors||[]));
      if(!b.done.length)throw new Error('A szerver nem dolgozott fel egy számlát sem.');left=left.filter(x=>!b.done.includes(x.no));finApply(d);}
    closeModal();S._imp=null;toast(`${linked} számla importálva${errs.length?` · ${errs.length} hiba`:''}`,!!errs.length);
    if(errs.length)openModal('Import – hibák',`<ul class="imp-err">${errs.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`,{cancelLabel:'Bezárás'});}
  catch(e){handleErr(e);if(btn)btn.disabled=false;}}

/* Szerződés behúzása a Szerződés kártyára: utána rákérdez, keretszerződés vagy projekt alapú */
const CDROP_OK=/\.(pdf|docx?|jpe?g|png|heic)$/i;
const hasFiles=e=>!!(e.dataTransfer&&[...(e.dataTransfer.types||[])].includes('Files'));
document.addEventListener('dragover',e=>{if(!hasFiles(e))return;const z=e.target.closest&&e.target.closest('[data-cdrop],[data-cldrop]');document.querySelectorAll('.over[data-cdrop],.over[data-cldrop]').forEach(x=>{if(x!==z)x.classList.remove('over');});if(!z)return;e.preventDefault();e.dataTransfer.dropEffect='copy';z.classList.add('over');});
document.addEventListener('dragleave',e=>{const z=e.target.closest&&e.target.closest('[data-cdrop],[data-cldrop]');if(z&&!z.contains(e.relatedTarget))z.classList.remove('over');});
document.addEventListener('drop',e=>{if(!hasFiles(e))return;const z=e.target.closest&&e.target.closest('[data-cdrop],[data-cldrop]');document.querySelectorAll('.over[data-cdrop],.over[data-cldrop]').forEach(x=>x.classList.remove('over'));if(!z)return;e.preventDefault();
  const f=e.dataTransfer.files&&e.dataTransfer.files[0];if(!f)return;
  if(!CDROP_OK.test(f.name)){toast('Szerződésként PDF, Word vagy kép tölthető fel.',true);return;}
  if(f.size>30*1024*1024){toast('A fájl legfeljebb 30 MB lehet.',true);return;}
  if(z.dataset.cldrop!==undefined)clientContractDrop(z.dataset.cldrop,f,z);else contractDropModal(z.dataset.cdrop,f);});
function contractDropModal(pid,file){const p=projById(pid);if(!p)return;const b=billOf(pid);
  openModal('Szerződés feltöltése – '+(p.name||''),`<p class="cd-file">📎 <b>${esc(file.name)}</b> <span class="muted">· ${Math.max(1,Math.round(file.size/1024))} KB</span></p>
    <div class="fields"><div class="field full"><span class="lbl">Milyen szerződés ez?</span><div class="cd-pick">
      <label class="cd-opt"><input type="radio" name="kind" value="projekt" checked><span><b>📄 Projekt alapú</b><small>Csak erre a projektre szól.</small></span></label>
      ${p.client?`<label class="cd-opt"><input type="radio" name="kind" value="keret"><span><b>🤝 Keretszerződés</b><small>${esc(p.client)} további projektjeinél sem kérünk külön szerződést.</small></span></label>`:''}</div></div>
    <div class="field full cd-valid" hidden>${'<label for="m-fwValidTo">Érvényes eddig (üresen: határozatlan)</label><input class="inp" id="m-fwValidTo" name="fwValidTo" type="date">'}</div></div>`,
  {submitLabel:'Feltöltés',submit:async fd=>{const btn=document.querySelector('#mform button[type=submit]');if(btn){btn.disabled=true;btn.textContent='Feltöltés…';}
    try{const b64=await readB64(file);
      if(fd.get('kind')==='keret'){await call('fwSave',{client:p.client,validTo:fd.get('fwValidTo')||'',b64,name:file.name,mime:file.type||'application/octet-stream'});
        const r=await call('billSave',{projectId:pid,contractStatus:''});closeModal();S.clDocs=null;finApply(r);toast('Keretszerződés rögzítve: '+p.client);return;}
      await call('billUpload',{projectId:pid,name:file.name,mime:file.type||'application/octet-stream',b64,contractStatus:'alairva'});
      const r=await call('billSave',{projectId:pid,contractStatus:'alairva'});closeModal();finApply(r);toast('Szerződés feltöltve: '+p.name);}
    catch(err){handleErr(err);if(btn){btn.disabled=false;btn.textContent='Feltöltés';}}}});}
document.addEventListener('change',e=>{if(e.target.name==='kind'&&e.target.closest('.cd-pick')){const v=document.querySelector('.cd-valid');if(v)v.hidden=e.target.value!=='keret';}});

function clientContractChoose(client,file,ex,inl){const back=!inl&&!!document.querySelector('.cl-docs');
  const opt=(d,i)=>`<label class="cd-opt"><input type="radio" name="mode" value="rep:${i}"${i===0?' checked':''}><span><b>🔁 Felülírja: ${esc(docLabel(d))}</b><small>${esc(d.name)}${d.date?' · '+esc(d.date):''} – a régi fájl a Drive kukába kerül</small></span></label>`;
  const html=`<p class="cd-file">📎 <b>${esc(file.name)}</b> <span class="muted">· ${Math.max(1,Math.round(file.size/1024))} KB</span></p>
    <div class="fields"><div class="field full"><span class="lbl">Ennél az ügyfélnél már van szerződés. Mi legyen az újjal?</span><div class="cd-pick">${ex.map(opt).join('')}
      <label class="cd-opt"><input type="radio" name="mode" value="new"><span><b>➕ Új, külön szerződésként</b><small>A meglévő is megmarad (pl. egy másik, vagy még nem mindkét fél által aláírt példány).</small></span></label></div></div>
    <div class="field full cd-newkind" hidden><span class="lbl">Milyen szerződés?</span><div class="cd-pick">
      <label class="cd-opt"><input type="radio" name="nkind" value="keret" checked><span><b>🤝 Keretszerződés</b><small>Ez lesz az ügyfél érvényes keretszerződése.</small></span></label>
      <label class="cd-opt"><input type="radio" name="nkind" value="egyeb"><span><b>📄 Egyéb szerződés</b><small>Csak az ügyfél szerződései közé kerül.</small></span></label></div></div></div>`;
  const run=async(fd,btn,done)=>{if(btn){btn.disabled=true;btn.textContent='Feltöltés…';}
    const m=String(fd.get('mode')||'new'),rd=m.startsWith('rep:')?ex[+m.slice(4)]:null,kind=rd?(rd.kind==='keret'?'keret':'egyeb'):(fd.get('nkind')==='egyeb'?'egyeb':'keret');
    try{const b64=await readB64(file);const d=await call('clientDocUpload',{client,b64,name:file.name,mime:file.type||'application/octet-stream',kind,replace:rd?rd.url:''});
      finApply(d);S.clDocs=d.folders||null;S._clDocsAt=d.at||Date.now();toast(rd?'Szerződés lecserélve: '+client:'Új szerződés feltöltve: '+client);done();}
    catch(err){handleErr(err);if(btn){btn.disabled=false;btn.textContent='Feltöltés';}}};
  if(inl){confirmLayer('Szerződés feltöltése – '+client,`<form class="cf-form">${html}</form>`,'Feltöltés',(bt,layer)=>run(new FormData(layer.querySelector('.cf-form')),null,()=>{layer.remove();const sec=$('cl-docs-sec');if(sec)sec.outerHTML=clientDocsHtml(client);}));return;}   /* az ügyfél adatlapján: rétegként, az adatlap nyitva marad */
  openModal('Szerződés feltöltése – '+client,html,{submitLabel:'Feltöltés',submit:fd=>run(fd,document.querySelector('#mform button[type=submit]'),()=>{closeModal();if(back)clDocsReopen(client);else render(true);})});}
document.addEventListener('change',e=>{if(e.target.name==='mode'&&e.target.closest('.cd-pick')){const k=document.querySelector('.cd-newkind');if(k)k.hidden=e.target.value!=='new';}});

/* Ügyfél szerződése: behúzással egyből feltöltjük (az ügyfél Keretszerződés mappájába) */
async function clientContractDrop(client,file,zone){if(!client)return;
  {const c=knownClients('').find(x=>x.company===client)||{company:client},ps=S.projects.filter(p=>String(p.client||'').trim().toLowerCase()===client.toLowerCase()),ex=(clDocs(c,ps).docs||[]).filter(d=>!d.folder&&d.url);
   if(ex.length&&!(zone&&zone.dataset.inline))return clientContractChoose(client,file,ex,null);
   if(ex.length){/* az adatlapon: kérdés nélkül, új szerződésként (a meglévők megmaradnak, a 🗑️-val törölhetők) */
     if(zone)zone.classList.add('busy');try{const b64=await readB64(file);const d=await call('clientDocUpload',{client,b64,name:file.name,mime:file.type||'application/octet-stream',kind:ex.some(x=>x.kind==='keret')?'egyeb':'keret'});
       finApply(d);S.clDocs=d.folders||S.clDocs;S._clDocsAt=d.at||Date.now();toast('Szerződés feltöltve: '+client);const sec=$('cl-docs-sec');if(sec)sec.outerHTML=clientDocsHtml(client);}
     catch(e){handleErr(e);}finally{if(zone)zone.classList.remove('busy');}return;}}   /* van már szerződés: rákérdezünk, felülírja-e vagy újként kerüljön be */
  if(zone){zone.classList.add('busy');zone.dataset.txt=zone.textContent;}
  try{const b64=await readB64(file);const d=await call('fwSave',{client,b64,name:file.name,mime:file.type||'application/octet-stream'});finApply(d);
    S.clDocs=null;S._clDocsForce=true;S._clDocsLoading=false;toast('Szerződés feltöltve: '+client);
    if(zone&&zone.dataset.inline){S.clDocs=d.folders||S.clDocs;const go=()=>{const sec=$('cl-docs-sec');if(!sec)return;if(S.clDocs)sec.outerHTML=clientDocsHtml(client);else setTimeout(go,500);};clDocsLoad(true);go();}
    else if($('modalRoot').innerHTML&&document.querySelector('.cl-docs')){closeModal();clDocsReopen(client);}else render(true);}
  catch(e){handleErr(e);}finally{if(zone)zone.classList.remove('busy');}}
function clDocsReopen(client){const go=()=>{if(S.clDocs){render(true);clDocsModal(client);}else setTimeout(go,400);};clDir(client);go();}
ACT['cl-doc-pick']=b=>{const z=b.closest('[data-cldrop]'),i=document.createElement('input');i.type='file';i.accept='.pdf,.doc,.docx,.jpg,.jpeg,.png,.heic';
  i.onchange=()=>{const f=i.files&&i.files[0];if(!f)return;if(!CDROP_OK.test(f.name)){toast('Szerződésként PDF, Word vagy kép tölthető fel.',true);return;}if(f.size>30*1024*1024){toast('A fájl legfeljebb 30 MB lehet.',true);return;}clientContractDrop(b.dataset.client,f,z);};i.click();};
ACT['cl-doc-del']=b=>{const url=b.dataset.url,name=b.dataset.name,client=b.dataset.client;
  if(b.dataset.inline){confirmLayer('Szerződés törlése',`<p style="margin:0 0 4px">A(z) „<b>${esc(name)}</b>” fájl a Drive kukájába kerül (30 napig visszaállítható), és lekerül a projektekről, illetve a keretszerződésből.</p>`,'Törlés',(bt,layer)=>{
    /* azonnal eltűnik a listából, a Drive-törlés a háttérben fut */
    layer.remove();const row=b.closest('.cl-doc-row');if(row){row.style.transition='opacity .2s';row.style.opacity='0';setTimeout(()=>row.remove(),200);}
    (S.clDocs||[]).forEach(f=>{if(f.docs)f.docs=f.docs.filter(x=>x.url!==url);});
    call('clientDocDelete',{url,client}).then(d=>{finApply(d);S.clDocs=d.folders||S.clDocs;S._clDocsAt=d.at||Date.now();toast(d.trashed?'Szerződés törölve (Drive kuka)':'Szerződés leválasztva');const sec=$('cl-docs-sec');if(sec)sec.outerHTML=clientDocsHtml(client);})
      .catch(e=>{handleErr(e);clDocsLoad(true);setTimeout(()=>{const sec=$('cl-docs-sec');if(sec&&S.clDocs)sec.outerHTML=clientDocsHtml(client);},2500);});});return;}   /* az ügyfél szerkesztő ablakában: a szerkesztés nem vész el */
  confirmModal('Szerződés törlése',`A(z) „${name}” fájl a Drive kukájába kerül (30 napig visszaállítható), és lekerül a projektekről, illetve a keretszerződésből.`,'Törlés',async()=>{
    try{const d=await call('clientDocDelete',{url,client});finApply(d);S.clDocs=d.folders||[];S._clDocsAt=d.at||Date.now();closeModal();toast(d.trashed?'Szerződés törölve (Drive kuka)':'Szerződés leválasztva');render(true);clDocsModal(client);}
    catch(e){handleErr(e);}});};

ACT['cdrop-pick']=b=>{const pid=b.dataset.id,i=document.createElement('input');i.type='file';i.accept='.pdf,.doc,.docx,.jpg,.jpeg,.png,.heic';
  i.onchange=()=>{const f=i.files&&i.files[0];if(!f)return;if(f.size>30*1024*1024){toast('A fájl legfeljebb 30 MB lehet.',true);return;}contractDropModal(pid,f);};i.click();};
/* Új verzió figyelése: ha közben frissült az app (új telepítés), egy sáv jelzi, egy kattintással betölthető */
(function(){const files=[...document.querySelectorAll('script[src]')].map(x=>x.getAttribute('src')).filter(x=>x&&!/^(https?:)?\/\//.test(x)&&!/^vendor\//.test(x)).concat('index.html');   // az összes saját szkript (a felület több fájlban van)
  let base=null,shown=false;const T0=Date.now()-60000;   // a betöltött változat ideje (≈) – az ennél újabb változások az újak
  async function sig(){const r=await Promise.all(files.map(f=>fetch(f,{method:'HEAD',cache:'no-store'}).then(x=>x.headers.get('etag')||x.headers.get('last-modified')||'').catch(()=>'')));return r.join('|');}
  async function check(thenReload){if(shown||document.hidden||location.protocol==='file:')return;try{const s=await sig();if(!s.replace(/\|/g,''))return;if(base===null){base=s;return;}
    if(s!==base){shown=true;const d=document.createElement('div');d.className='upd-bar';d.innerHTML='<div class="upd-head"><span class="upd-msg">🔄 Elérhető az app új verziója.</span><span class="upd-btns"><button type="button" class="linkbtn upd-what" aria-expanded="false">Mi változott? <span class="upd-car">▾</span></button><button type="button" class="btn primary small upd-go">Frissítés most</button><button type="button" class="upd-x" aria-label="Bezárás" data-tip="Bezárás">✕</button></span></div>';
      /* érintésre is látszik, mi az újdonság (Ervin, 2026-12-10) – az ügyvezető a teljes változásnaplót, a többiek a válogatott újdonságokat */
      /* a lista a sáv megjelenésekor azonnal előtöltődik, így kattintásra már kész (Ervin, 2026-12-18: „ne kelljen várni a betöltésére”) */
      const isAdm=()=>!!(S.me&&(S.me.role==='admin'||S.me.realRole==='admin'));let LP=null,LV=null;
      const loadL=()=>LP||(LP=(async()=>{let L=[];if(isAdm()){L=(((await call('changesList'))||{}).items||[]).filter(x=>Date.parse(x.at)>T0).map(x=>String(x.msg||'').split('\n')[0]);}
          else{const r=await fetch('hirek.json',{cache:'no-store'});const it=((await r.json())||{}).items||[],role=(S.me&&S.me.role)||'',lim=new Date(Date.now()-3*864e5).toISOString().slice(0,10);L=it.filter(x=>String(x.at||'')>=lim&&(!Array.isArray(x.roles)||x.roles.includes(role))).map(x=>String(x.msg||''));}
          return LV=L;})().catch(e=>{LP=null;throw e;}));
      const listHtml=L=>L&&L.length?L.slice(0,12).map(m=>`<li>${esc(m)}</li>`).join(''):'<li>Kisebb javítások és gyorsítások.</li>';
      loadL().catch(()=>{});
      /* kinyitáskor a gombok helyben maradnak: a sáv szélessége rögzül, a lista a gombsor FÖLÉ nyílik (a sáv alja a képernyő aljához rögzített) – Ervin, 2026-12-19 */
      const wb=d.querySelector('.upd-what');
      wb.onclick=async ev=>{ev.stopPropagation();const old=d.querySelector('.upd-list');if(old){old.remove();wb.setAttribute('aria-expanded','false');return;}wb.setAttribute('aria-expanded','true');
        if(innerWidth>700)d.style.width=d.getBoundingClientRect().width+'px';
        const ul=document.createElement('ul');ul.className='upd-list';ul.innerHTML=LV?listHtml(LV):'<li class="muted">Betöltés…</li>';d.insertBefore(ul,d.firstChild);if(LV)return;
        try{ul.innerHTML=listHtml(await loadL());}catch(e){ul.innerHTML=listHtml(null);}};
      /* X: a sáv bezárható (Ervin, 2026-12-19); az új verzió egy nyugodt pillanatban így is betöltődik */
      d.querySelector('.upd-x').onclick=ev=>{ev.stopPropagation();d.style.transition='opacity .15s';d.style.opacity='0';setTimeout(()=>d.remove(),160);};
      d.querySelector('.upd-go').onclick=()=>{try{if(typeof mdSave==='function')mdSave();}catch(e){}location.reload();};document.body.appendChild(d);
      /* lefelé húzással eltüntethető (mobil) */
      let y0=null,dy=0;d.addEventListener('touchstart',e=>{if(e.target.closest('button'))return;y0=e.touches[0].clientY;dy=0;d.style.transition='none';e.stopPropagation();},{passive:true});
      d.addEventListener('touchmove',e=>{if(y0===null)return;dy=Math.max(0,e.touches[0].clientY-y0);d.style.translate=`0 ${dy}px`;d.style.opacity=String(Math.max(.2,1-dy/120));e.stopPropagation();},{passive:true});
      d.addEventListener('touchend',()=>{if(y0===null)return;y0=null;d.style.transition='translate .2s,opacity .2s';if(dy>40){d.style.translate='0 160%';d.style.opacity='0';setTimeout(()=>d.remove(),220);}else{d.style.translate='';d.style.opacity='';}});
      /* az újdonságok csak a „Mi változott?” listában látszanak – nincs külön hover-buborék, hogy ne jelenjen meg kétszer (Ervin, 2026-12-19) */
      if(thenReload)autoReload();}}catch(e){}}
  /* önfrissítés: ha a sávra nem kattintanak (pl. reggel óta nyitott lap), az új verzió magától betöltődik egy nyugodt pillanatban –
     nincs nyitott ablak, nem gépel, nincs folyamatban lévő mentés; a lap visszatérésekor (más lapról / alvásból) vagy percenként */
  function idle(){try{if(typeof REC!=='undefined'&&REC)return false;   /* rögzítés / feltöltés közben nincs automatikus újratöltés */const mr=document.getElementById('modalRoot');if(mr&&mr.children.length)return false;const a=document.activeElement;if(a&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)&&String(a.value||'').trim())return false;
    if(document.querySelector('.cf-layer,.flatpickr-calendar.open,#bellPop.open'))return false;if(S&&(S._mutLive||S.loading))return false;return true;}catch(e){return false;}}
  function autoReload(){if(!shown||!idle())return;try{if(typeof mdSave==='function')mdSave();}catch(e){}try{sessionStorage.setItem('lpm_autoreload',String(Date.now()));}catch(e){}location.reload();}
  setTimeout(check,4000);setInterval(check,180000);let lastAct=Date.now(),blockClick=0;
  /* visszatérés hosszabb tétlenség után (pl. reggel a tegnap nyitva hagyott laphoz – Ervin, 2026-12-12: „nem akarok frissíteni”): ha közben új változat jött,
     az első érintésre / kattintásra előbb az új változat töltődik be (az a kattintás nem a régi kóddal fut le); ha nyitott ablak / beírt szöveg van, nem töltünk újra
     (a háttér a régi kódból érkező írást is biztonságosan kezeli). Ha még nem tudjuk, van-e új változat, azonnal megnézzük. */
  const back=e=>{const was=Date.now()-lastAct>10*60000;if(e.type!=='wheel')lastAct=Date.now();if(!was)return;
    if(shown&&idle()){if(e.cancelable&&e.type!=='wheel'){try{e.preventDefault();e.stopImmediatePropagation();}catch(_){}blockClick=Date.now();}autoReload();}else if(!shown)check(true);};
  ['pointerdown','keydown','touchstart'].forEach(ev=>document.addEventListener(ev,back,{passive:false,capture:true}));document.addEventListener('wheel',()=>{lastAct=Date.now();},{passive:true,capture:true});
  document.addEventListener('click',e=>{if(blockClick&&Date.now()-blockClick<3000){e.preventDefault();e.stopImmediatePropagation();}},true);
  setInterval(()=>{if(!document.hidden&&Date.now()-lastAct>90000&&Date.now()-lastAct<10*60000)autoReload();},60000);   /* rég nem használt (nyitva hagyott) lapot sem töltünk újra: az új verzió a visszatéréskor a sávról tölthető – így a telepítések nem ébresztik fel az adatbázist */   /* éppen használt lapot nem töltünk újra alóla */
  document.addEventListener('visibilitychange',()=>{if(document.hidden)return;if(shown)autoReload();else check(true);});})();
/* önfrissítés után: rövid jelzés, hogy miért villant az oldal */
try{const t=Number(sessionStorage.getItem('lpm_autoreload')||0);if(t){sessionStorage.removeItem('lpm_autoreload');if(Date.now()-t<60000)setTimeout(()=>{try{toast('🔄 Közben frissült az app – betöltöttem az új változatot.');}catch(e){}},1500);}}catch(e){}

document.addEventListener('change',e=>{if(e.target&&e.target.id==='bill-month'){const f=S.blf||(S.blf={v:'honap',q:''});setMonthAll(e.target.value);f.v='honap';render(true);}});

/* „Az app frissült” értesítés: új verzió első betöltésekor megmutatjuk, mi változott – csak az ügyvezetőnek (a változásnapló nem nyilvános) */
(function(){const K='lpm_seen_ver';
  async function run(){try{if(!S.me){setTimeout(run,1500);return;}if(S.me.role!=='admin'){news();return;}   /* nézetváltáskor (pl. termelési v. nézet) is azt látod, amit az a szerepkör kapna */const items=(((await call('changesList'))||{}).items)||[];if(!items.length)return;
    let seen=null;try{seen=localStorage.getItem(K);localStorage.setItem(K,items[0].id);}catch(e){return;}
    if(!seen||seen===items[0].id)return;   // első látogatás vagy nincs újdonság
    const i=items.findIndex(x=>x.id===seen),news=(i<0?items.slice(0,6):items.slice(0,i)).slice(0,10),staff=true;
    const d=document.createElement('div');d.className='upd-done';d.setAttribute('role','status');
    d.innerHTML=`<div class="ud-h"><b>✅ Az app frissült</b><button type="button" class="x" aria-label="Bezárás">✕</button></div>`+(staff&&news.length?`<ul>${news.map(x=>`<li>${esc(x.msg)}</li>`).join('')}</ul>`:'<p>Az új változat már be van töltve.</p>');
    d.querySelector('.x').onclick=()=>d.remove();document.body.appendChild(d);setTimeout(()=>{if(d.isConnected&&!d.matches(':hover')){d.classList.add('ud-fade');setTimeout(()=>d.remove(),900);}},40000);}catch(e){}}
  /* a többi felhasználónak (szakember, termelési vezető, értékesítő): a hirek.json válogatott újdonságai – pénzügyi és értékesítési tételek nélkül */
  async function news(){try{const r=await fetch('hirek.json',{cache:'no-store'});if(!r.ok)return;const items=((await r.json())||{}).items||[];if(!items.length)return;
    const KN='lpm_seen_news',lim=new Date(Date.now()-21*864e5).toISOString().slice(0,10);let seen=[];try{seen=JSON.parse(localStorage.getItem(KN)||'[]');}catch(e){}
    const myRole=(typeof S!=='undefined'&&S.me&&S.me.role)||'',fresh=items.filter(x=>x&&x.id&&!seen.includes(x.id)&&String(x.at||'')>=lim&&(!Array.isArray(x.roles)||x.roles.includes(myRole))).slice(0,8);try{localStorage.setItem(KN,JSON.stringify(items.map(x=>x.id)));}catch(e){return;}if(!fresh.length)return;
    const d=document.createElement('div');d.className='upd-done';d.setAttribute('role','status');
    d.innerHTML=`<div class="ud-h"><b>✨ Újdonságok az appban</b><button type="button" class="x" aria-label="Bezárás">✕</button></div><ul>${fresh.map(x=>`<li>${esc(x.msg)}</li>`).join('')}</ul>`;
    d.querySelector('.x').onclick=()=>d.remove();document.body.appendChild(d);}catch(e){}}
  setTimeout(run,1500);})();

/* Sablonból létrehozott projekt: ami a sablonnál nem volt (szerződés, díjbekérő, TIG), az újnál sem kérjük */
async function tplBillCopy(tplId,newPid){try{if(!billOn()||!S.fin||!S.fin.billing||!tplId||!newPid)return;const tp=projById(tplId);if(!tp)return;
  const tb=billOf(tplId),i=billInfo(tp),a={projectId:newPid};
  const hadContract=['kikuldve','alairva','visszakuldve'].includes(tb.contractStatus)||!!tb.contractUrl;
  if(!hadContract&&!fwFor(tp))a.contractStatus='nemkell';
  if(!i.db&&!i.el)a.mode='egyben';else if(tb.advancePct!=null&&tb.advancePct!=='')a.advancePct=num(tb.advancePct);
  if(!tigList().some(t=>tigPids(t).includes(tplId)))a.tigMode='nemkell';
  if(Object.keys(a).length<2)return;const d=await call('billSave',a);if(d&&d.billing){S.fin.billing=d.billing;render(true);}}catch(e){console.warn('Sablon számlázási beállításai:',e);}}
/* Bizonylat-kártya: az üres részére kattintva is megnyílik a bizonylat (díjbekérő, számla PDF) */
document.addEventListener('click',e=>{const box=e.target.closest&&e.target.closest('.bs-box');if(!box||e.target.closest('button,a,input,label,select,textarea,.cmb,.bs-ref'))return;
  const b=box.querySelector('[data-action="sz-inv"]');if(b)b.click();});

/* A végszámlából levont szervezői jutalék: az ugyanennél a szervezőnél (ügyfélnél), ugyanazon a rendezvényen (±1 nap) eladott projektek szervezői jutaléka,
   csökkentve a jutalékból „vásárolt”, ebbe a projektbe beszámított projektek értékével. Így a kisebb számla nem hibának számít. */
function orgOffsetAdj(p){const nk=x=>fold(String(x||'')).replace(/\s+/g,' ').trim(),cl=nk(p.client),r=pr(p);if(!cl||!r)return {amt:0,tip:''};
  const near=q=>{const x=pr(q);return x&&Math.abs(diffDays(x.start,r.start))<=1;},cName=id=>((S.clients||[]).find(c=>c.id===id)||{}).name||'';
  const fees=S.projects.filter(q=>q.id!==p.id&&q.status!=='lemondva'&&near(q)).map(q=>({q,f:extrasRaw(q).filter(x=>x&&x.kind==='org'&&nk(cName(x.clientId))===cl).reduce((a,x)=>a+num(x.amount),0)})).filter(x=>x.f>0);
  const offs=S.projects.filter(q=>q.id!==p.id&&q.payStatus==='beszamitva'&&q.payOffset===p.id).map(q=>({q,v:projTotal(q)}));
  const sumF=fees.reduce((a,x)=>a+x.f,0),sumO=offs.reduce((a,x)=>a+x.v,0),amt=sumF-sumO;if(amt<=0)return {amt:0,tip:''};
  const tip='A végszámla a szervezői jutalékkal csökkentve: −'+ftFmt(sumF)+' szervezői jutalék ('+fees.length+' projekt)'+(sumO?', +'+ftFmt(sumO)+' beszámítva ('+offs.map(x=>x.q.name).join(', ')+')':'')+' = −'+ftFmt(amt)+'.';
  return {amt,tip};}

ACT['tig-more-all']=()=>{document.querySelectorAll('#tig-rows .tig-more .tig-on').forEach(c=>{if(!c.checked){c.checked=true;c.dispatchEvent(new Event('change',{bubbles:true}));}});try{tigSum();}catch(e){}};
