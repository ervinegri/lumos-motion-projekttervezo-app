'use strict';
/* ===== Indítás ===== */

/* Pénzügyek táblázat: oszlopszélesség húzással (egér és érintés), böngészőnként megjegyezve; dupla kattintás visszaállítja. */
document.addEventListener('pointerdown',e=>{
  const g=e.target.closest&&e.target.closest('.col-grip');if(!g)return;
  e.preventDefault();e.stopPropagation();
  const table=g.closest('table'),cols=[...table.querySelectorAll('col')],i=Number(g.dataset.col),startX=e.clientX;
  const widths=cols.map(c=>Math.round(c.getBoundingClientRect().width)||parseInt(c.style.width,10));const startW=widths[i];
  cols.forEach((c,k)=>c.style.width=widths[k]+'px');table.style.width=widths.reduce((a,b)=>a+b,0)+'px';table.style.minWidth='0';
  document.body.classList.add('col-resizing');
  const move=ev=>{const w=Math.max(40,Math.round(startW+ev.clientX-startX));widths[i]=w;cols[i].style.width=w+'px';table.style.width=widths.reduce((a,b)=>a+b,0)+'px';};
  const up=()=>{document.removeEventListener('pointermove',move);document.removeEventListener('pointerup',up);document.body.classList.remove('col-resizing');try{localStorage.setItem('lpm_fin_cols5',JSON.stringify(widths));}catch(err){}};
  document.addEventListener('pointermove',move);document.addEventListener('pointerup',up);
});
document.addEventListener('dblclick',e=>{const g=e.target.closest&&e.target.closest('.col-grip');if(!g)return;try{localStorage.removeItem('lpm_fin_cols5');}catch(err){}render(true);});

/* ===== Naptár: nap kijelölése, buborék a projektekről, jobb klikkes törlés ===== */
const CAL_MOB=()=>window.matchMedia&&matchMedia('(max-width:700px) and (pointer:coarse)').matches;   // mobilon (érintőképernyő) a havi rács alatt a kiválasztott nap listája
document.addEventListener('click',e=>{const day=e.target.closest&&e.target.closest('.cal-day');if(!day)return;if(e.target.closest('button')&&!CAL_MOB())return;if(CAL_MOB()){e.preventDefault();e.stopPropagation();}
  S.cal.sel=day.dataset.day;if(CAL_MOB()){const d=day.dataset.day;let hit=false;document.querySelectorAll('.cal-agenda .ag-day').forEach(x=>{const on=x.dataset.agd===d;x.classList.toggle('on',on);hit=hit||on;});if(!hit&&d.slice(0,7)===S.cal.month){render(true);return;}if(d.slice(0,7)!==S.cal.month){S.cal.month=d.slice(0,7);render(true);return;}}document.querySelectorAll('.cal-day.sel').forEach(x=>x.classList.remove('sel'));day.classList.add('sel');});
function calTipHtml(el){
  const id=el.dataset.tipid;
  if(el.dataset.kind==='p'){const p=projById(id);if(!p)return '';
    {let ge=null;Object.values(S.cal.events||{}).forEach(l=>(l||[]).forEach(x=>{if(!ge&&((p.calEventId&&x.id===p.calEventId)||(x.projectId&&x.projectId===p.id)))ge=x;}));   // a valódi Google Naptár-bejegyzés: amit a stáb is lát
      if(ge){const desc=String(ge.description||'').replace(/\n*Az appban:[\s\S]*$/,'').trim();
        return `<b>${esc(ge.title||p.name||'')}</b><div class="tip-src">📅 Google Naptár – így látja mindenki</div>${[['Időpont',fmtShort(ge.date)+(ge.endDate&&ge.endDate!==ge.date?' – '+fmtShort(ge.endDate):'')+(ge.start?', '+ge.start+(ge.end?'–'+ge.end:''):'')],['Helyszín',ge.location],['Vendégek',(ge.guests||[]).length?(ge.guests||[]).length+' fő':'']].filter(x=>x[1]).map(([k,v])=>`<div><span>${esc(k)}</span><em class="tv">${esc(v)}</em></div>`).join('')}${desc?`<div class="tip-desc">${esc(desc)}</div>`:''}`;}}const r=pr(p),lead=crewById(p.lead),due=dueDate(p),di=dueInfo(p);
    const rows=[['Ügyfél',p.client],['Időpont',r?fmtRange(p)+(p.startTime?', '+p.startTime+(p.endTime?'–'+p.endTime:''):''):''],['Helyszín',p.venue],['Állapot',STATUS_LABEL[p.status||'egyeztetes']],['Projektvezető',lead&&lead.name],
      ['Átadási határidő',due&&needsDelivery(p)?fmtDay(due)+(di&&p.status!=='atadva'?' · '+di.txt:''):''],['Kapcsolattartó',[p.contactName,p.contactPhone].filter(Boolean).join(', ')]].filter(x=>x[1]);
    const ids=[...crewIds(p)],crew=ids.map(cid=>{const c=crewById(cid),rl=[...new Set((p.lead===cid?['Projektvezető']:[]).concat((p.crew||[]).filter(a=>a.crewId===cid).map(a=>a.role==='Vágó'&&onsiteCut(p,cid)?'Helyszíni vágó':a.role).filter(Boolean)))];
      return `<div class="tip-crew"><span>${esc(c?c.name:'Ismeretlen')}</span>${esc(rl.join(', ')||'–')}</div>`;}).join('');   // a teljes stáb, mindenki a feladataival
    return `<b>${esc(p.name||'Névtelen projekt')}</b>${rows.map(([k,v])=>`<div><span>${esc(k)}</span><em class="tv">${esc(v)}</em></div>`).join('')}${ids.length?`<div class="tip-sec">👥 Stáb · ${ids.length} fő</div>${crew}`:''}`;}
  let ev=null;Object.values(S.cal.events||{}).concat(Object.values(S.cal.ev2||{})).forEach(l=>(l||[]).forEach(x=>{if(x.id===id)ev=x;}));if(!ev)return '';
  return `<b>${esc(ev.title||'(nincs cím)')}</b>${[['Időpont',fmtShort(ev.date)+(ev.endDate&&ev.endDate!==ev.date?' – '+fmtShort(ev.endDate):'')+(ev.start?', '+ev.start+(ev.end?'–'+ev.end:''):'')],['Helyszín',ev.location]].filter(x=>x[1]).map(([k,v])=>`<div><span>${esc(k)}</span><em class="tv">${esc(v)}</em></div>`).join('')}${ro()?"":`<div class="tip-hint">Jobb klikk: törlés</div>`}`;
}
document.addEventListener('mouseover',e=>{const el=e.target.closest&&e.target.closest('.cal-chip');if(!el){const t=$('calTip');if(t&&!e.target.closest('#calTip'))setTimeout(()=>{if(t.isConnected&&!t.matches(':hover')&&!document.querySelector('.cal-chip:hover')){t.remove();document.querySelectorAll('.cal-chip').forEach(x=>x._tip=false);}},250);return;}
  if(el._tip)return;document.querySelectorAll('.cal-chip').forEach(x=>x._tip=false);el._tip=true;
  clearTimeout(window._calTipT);window._calTipT=setTimeout(()=>{if(!el.isConnected||!el.matches(':hover'))return;   /* a naptár súgója kicsit később jelenik meg */
  const h=calTipHtml(el);let t=$('calTip');if(!h){if(t)t.remove();return;}
  if(!t){t=document.createElement('div');t.id='calTip';t.className='cal-tip';document.body.appendChild(t);}t.innerHTML=h;
  const r=el.getBoundingClientRect(),w=Math.min(300,innerWidth-16);t.style.width=w+'px';let x=r.left+scrollX;if(x+w>scrollX+innerWidth-8)x=scrollX+innerWidth-8-w;
  t.classList.remove('tip-sm');t.style.left=x+'px';t.style.maxHeight='';t.style.overflowY='';const th=t.offsetHeight,below=innerHeight-r.bottom-10,above=r.top-10;   /* ha lent nem fér el, fölé kerül; ha sehol, a nagyobb helyre görgethetően */
  if(th<=below)t.style.top=(r.bottom+scrollY+6)+'px';else if(th<=above)t.style.top=(r.top+scrollY-th-6)+'px';else if(calTipSide(t,r,w))return;else if(above>below){t.style.maxHeight=above+'px';t.style.overflowY='auto';t.style.top=(scrollY+4)+'px';}else{t.style.maxHeight=below+'px';t.style.overflowY='auto';t.style.top=(r.bottom+scrollY+6)+'px';}},550);});
/* ha se alatta, se fölötte nem fér el (pl. fekvő telefon): a sáv mellé kerül, függőlegesen a képernyőn belül; ha kell, kisebb betűvel */
function calTipSide(t,r,w){const H=innerHeight-8;let th=t.offsetHeight;if(th>H){t.classList.add('tip-sm');th=t.offsetHeight;}if(th>H){t.classList.remove('tip-sm');return false;}
  const cx=Math.max(r.left,0)+Math.min(r.width,innerWidth)/2,right=innerWidth-cx-12,left=cx-12;let x;if(right>=w)x=cx+12;else if(left>=w)x=cx-12-w;else x=innerWidth-8-w;
  t.style.left=(x+scrollX)+'px';t.style.top=(scrollY+Math.max(4,Math.min(r.top,innerHeight-th-4)))+'px';return true;}
document.addEventListener('mouseout',e=>{const tp=e.target.closest&&e.target.closest('#calTip');if(tp&&!(e.relatedTarget&&(tp.contains(e.relatedTarget)||e.relatedTarget.closest&&e.relatedTarget.closest('.cal-chip')))){setTimeout(()=>{if(tp.isConnected&&!tp.matches(':hover')){tp.remove();document.querySelectorAll('.cal-chip').forEach(x=>x._tip=false);}},250);return;}
  const el=e.target.closest&&e.target.closest('.cal-chip');if(el&&!el.contains(e.relatedTarget)&&!(e.relatedTarget&&e.relatedTarget.closest&&e.relatedTarget.closest('#calTip'))){const t=$('calTip');setTimeout(()=>{if(t&&t.isConnected&&!t.matches(':hover')&&!el.matches(':hover')){el._tip=false;t.remove();}else if(!t)el._tip=false;},250);}});
document.addEventListener('contextmenu',e=>{const el=e.target.closest&&e.target.closest('.cal-chip');if(!el)return;e.preventDefault();if(el.dataset.kind==='o')return;   /* a foglalt-sávnak nincs helyi menüje */
  const t=$('calTip');if(t)t.remove();
  const id=el.dataset.tipid||el.dataset.id,isP=el.dataset.kind==='p'||el.dataset.kind==='cut';let m=$('calMenu');if(m)m.remove();m=document.createElement('div');m.id='calMenu';m.className='cal-menu';
  m.innerHTML=isP?`<button type="button" data-action="open-project" data-id="${esc(id)}">Projekt megnyitása</button><button type="button" data-action="proj-newtab" data-id="${esc(id)}">↗ Megnyitás új lapon</button>`
    :`<button type="button" data-action="${el.dataset.kind==='v'?'cal-vevent':'cal-event'}" data-id="${esc(id)}">Részletek</button>${ro()?'':`<button type="button" class="bad-txt" data-action="cal-ctx-del" data-id="${esc(id)}" data-kind="${esc(el.dataset.kind||'g')}">🗑️ Törlés a naptárból</button>`}`;
  document.body.appendChild(m);m.style.left=Math.min(e.pageX,scrollX+innerWidth-200)+'px';m.style.top=e.pageY+'px';});
document.addEventListener('click',e=>{const m=$('calMenu');if(m&&!e.target.closest('#calMenu'))m.remove();else if(m&&e.target.closest('button'))setTimeout(()=>{const x=$('calMenu');if(x)x.remove();},0);},true);
ACT['cal-ctx-del']=b=>{if(ro())return;const id=b.dataset.id,vag=b.dataset.kind==='v';let ev=null;[S.cal.events||{},S.cal.ev2||{}].forEach(o=>Object.values(o).forEach(l=>(l||[]).forEach(x=>{if(x.id===id)ev=x;})));
  confirmModal('Bejegyzés törlése',`Biztosan törlöd ${huArt(ev&&ev.title)} „${ev?esc(ev.title||''):'bejegyzés'}” bejegyzést a${vag?' Vágói':' Google'} Naptárból?`,'Törlés',async()=>{
    try{await call('deleteCalEvent',vag?{id,cal:'vagoi'}:{id});[S.cal.events||{},S.cal.ev2||{}].forEach(o=>Object.keys(o).forEach(k=>{if(Array.isArray(o[k]))o[k]=o[k].filter(x=>x.id!==id);}));   // azonnal eltűnik
      if(typeof calForceFresh==='function')calForceFresh();S.cal.events={};render(true);toast('Bejegyzés törölve');}catch(e){handleErr(e);}});};

/* ===== Helyszín: címkereső (OpenStreetMap / Photon), gépelés közben ===== */
let ADDR_T=0,ADDR_SEQ=0,ADDR_ITEMS=[];
function addrFmt(f){const p=f.properties||{},street=[p.street,p.housenumber].filter(Boolean).join(' '),city=[p.postcode,p.city||p.town||p.village||p.county].filter(Boolean).join(' ');
  const name=p.name&&p.name!==p.street?p.name:'';return [name,street,city].filter(Boolean).join(', ')||p.name||'';}
async function addrSearch(input){const q=input.value.trim();if(q.length<3){pickClose();return;}const my=++ADDR_SEQ,id=input.id;
  const live=()=>my===ADDR_SEQ&&document.activeElement&&document.activeElement.id===id;   // újrarajzolás után a mező új elem lehet – azonosító szerint nézzük
  const seen=new Set();ADDR_ITEMS=[];let osmDone=false,gDone=false;
  const show=()=>{if(!live())return;const el=$(id)||input;
    if(!ADDR_ITEMS.length){if(osmDone&&gDone)pickShow(el,'<div class="hs-empty">Nincs találat – írd be a címet (pl. 1016 Budapest, Krisztina krt. 99.), vagy a helyszín nevét magyarul.</div>');else pickShow(el,'<div class="hs-empty">Keresés…</div>');return;}
    pickShow(el,ADDR_ITEMS.map((t,i)=>`<button type="button" class="addr-item" data-addr="${i}"><b>${esc(t.split(', ')[0])}</b><small>${esc(t.split(', ').slice(1).join(', '))}</small></button>`).join('')+'<div class="hs-empty" style="font-size:11px">Címadatok: © OpenStreetMap, Google</div>');};
  const add=list=>list.forEach(x=>{const k=x.toLowerCase();if(x&&!seen.has(k)){seen.add(k);ADDR_ITEMS.push(x);}});
  const osm=fetch('https://photon.komoot.io/api/?limit=6&lat=47.5&lon=19.05&bbox=16.1,45.7,22.9,48.6&q='+encodeURIComponent(q)).then(r=>r.json()).then(j=>{if(my!==ADDR_SEQ)return;add((j.features||[]).map(addrFmt));}).catch(()=>{}).finally(()=>{osmDone=true;show();});
  const g=call('geoSearch',{q}).then(r=>{if(my!==ADDR_SEQ)return;const before=ADDR_ITEMS.slice();ADDR_ITEMS=[];seen.clear();add((r&&r.items)||[]);add(before);}).catch(()=>{}).finally(()=>{gDone=true;show();});   // a Google-találatok előre kerülnek (pontosabbak a cég- és intézménynevekre)
  await Promise.all([osm,g]);}
document.addEventListener('input',e=>{if(e.target.id==='f-venue'&&!ro()){clearTimeout(ADDR_T);const t=e.target;ADDR_T=setTimeout(()=>addrSearch(t),350);}});
document.addEventListener('mousedown',e=>{const it=e.target.closest&&e.target.closest('.addr-item');if(!it)return;e.preventDefault();e.stopPropagation();const v=ADDR_ITEMS[Number(it.dataset.addr)];pickClose();
  const mv=$('m-venue');if(mv&&document.activeElement===mv){if(v)mv.value=v;return;}
  const dv=$('m-dVenue');if(dv&&document.activeElement===dv){if(v){dv.value=v;const m=$('dl-map');if(m){m.style.display='';m.href='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(v);}}return;}   // új projekt ablak
  const inp=$('f-venue');if(inp&&v){inp.value=v;setDraft({venue:v});}},true);
document.addEventListener('focusout',e=>{if(e.target.id==='f-venue')setTimeout(()=>{if((!document.activeElement||document.activeElement.id!==e.target.id)&&$('hsBox')&&$('hsBox').querySelector('.addr-item'))pickClose();},150);});

/* Telefonmező kitöltése az ablakban (országkód + szám, a rejtett mezővel együtt); üres értékkel törli */
function mPhoneSet(id,phone){const ph=$(id);if(!ph)return;const row=ph.closest('.phone-row'),pr2=phParse(phone||'');
  if(row&&row.querySelector('.ph-cc')){row.querySelector('.ph-cc').dataset.cc=pr2.cc;}ph.value=phone?phJoin(pr2.cc,pr2.n).replace(pr2.cc+' ',''):'';
  if(row&&typeof phSync==='function'){try{phSync(row,false);}catch(e){}}
  const hid=row&&row.querySelector('input[type=hidden]');if(hid)hid.value=phone?phJoin(pr2.cc,pr2.n):'';ph.dispatchEvent(new Event('input',{bubbles:true}));}
/* ===== Kapcsolattartó: HubSpot-lenyíló (mint az Ügyfél mezőnél) ===== */
let CT_T=0,CT_SEQ=0,CT_ITEMS=[];
async function ctSearch(input){if(!S.draft)return;const q=input.value.trim(),my=++CT_SEQ;
  pickShow(input,searchingHtml('Keresés a HubSpotban'));
  try{const r=await call('hubspotContacts',q.length>=2?{q}:{q:'',client:String(S.draft.client||'')});if(my!==CT_SEQ||document.activeElement!==input)return;
    CT_ITEMS=(r||[]).slice(0,12);
    pickShow(input,CT_ITEMS.length?CT_ITEMS.map((c,i)=>`<button type="button" class="ct-item hs-item" data-ct="${i}"><b>${esc(c.name)}</b><small>${esc([c.company,c.title,c.phone?phJoin(phParse(c.phone).cc,phParse(c.phone).n):'',c.email].filter(Boolean).join(' · '))}</small></button>`).join(''):`<div class="hs-empty">${q.length>=2?'Nincs találat a HubSpotban – a beírt név marad.':'Kezdd el gépelni a nevet…'}</div>`);}
  catch(e){if(my===CT_SEQ&&document.activeElement===input)pickShow(input,`<div class="hs-empty bad-txt">${esc(errText(e))}</div>`);}}
document.addEventListener('focusin',e=>{if(e.target.id==='f-contactName'&&!ro()&&!projLocked()){e.target.setAttribute('autocomplete','off');ctSearch(e.target);}});
document.addEventListener('input',e=>{if(e.target.id==='f-contactName'&&!ro()){clearTimeout(CT_T);const t=e.target;CT_T=setTimeout(()=>ctSearch(t),350);}});
document.addEventListener('mousedown',e=>{const it=e.target.closest&&e.target.closest('.ct-item');if(!it)return;e.preventDefault();e.stopPropagation();const c=CT_ITEMS[Number(it.dataset.ct)];pickClose();if(!c||!S.draft)return;
  const ph=c.phone?phJoin(phParse(c.phone).cc,phParse(c.phone).n):'';const inp=$('f-contactName');if(inp)inp.value=c.name||'';
  setDraft({contactName:c.name||'',contactPhone:ph,contactEmail:c.email||''});render(true);toast('Kapcsolattartó kitöltve a HubSpotból');},true);
document.addEventListener('focusout',e=>{if(e.target.id==='f-contactName')setTimeout(()=>{if((!document.activeElement||document.activeElement.id!==e.target.id)&&$('hsBox')&&$('hsBox').querySelector('.ct-item,.hs-empty'))pickClose();},150);});

/* Időpont gépelése: „1000” → „10:00”, „930” → „09:30” (minden böngészőben ugyanúgy) */
function timeNorm(v){const d=String(v||'').replace(/\D/g,'').slice(0,4);if(!d)return '';let h,m;
  if(d.length<=2){h=+d;m=0;}else if(d.length===3){h=+d.slice(0,1);m=+d.slice(1);}else{h=+d.slice(0,2);m=+d.slice(2);}
  if(h>23||m>59)return null;return String(h).padStart(2,'0')+':'+String(m).padStart(2,'0');}
document.addEventListener('input',e=>{const t=e.target;if(!t.dataset||!t.dataset.time)return;const d=t.value.replace(/\D/g,'').slice(0,4);
  const v=d.length>2?d.slice(0,d.length-2)+':'+d.slice(-2):d;if(v!==t.value){t.value=v;try{t.setSelectionRange(v.length,v.length);}catch(_){}}},true);
document.addEventListener('change',e=>{const t=e.target;if(!t.dataset||!t.dataset.time)return;const n=timeNorm(t.value);
  if(n===null){toast('Érvénytelen időpont – például 10:00 vagy 930.',true);t.value=S.draft&&S.draft[t.dataset.field]||'';return;}t.value=n;},true);

/* Stáb fül: kártyák átrendezése húzással (a sorrend mindenkinél ugyanaz, ha a háttér már ismeri). */
let CREW_DRAG=null;
function crewDropPos(card,e){const r=card.getBoundingClientRect();return e.clientX<r.left+r.width/2?'before':'after';}
function crewDropClear(){document.querySelectorAll('.crew-card.drop-before,.crew-card.drop-after').forEach(x=>x.classList.remove('drop-before','drop-after'));}
document.addEventListener('dragstart',e=>{const c=e.target.closest&&e.target.closest('[data-crew-card]');if(!c||ro())return;CREW_DRAG=c.dataset.crewCard;c.classList.add('dragging');try{e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',CREW_DRAG);}catch(_){}});
document.addEventListener('dragend',()=>{document.querySelectorAll('.crew-card.dragging').forEach(x=>x.classList.remove('dragging'));crewDropClear();CREW_DRAG=null;});
document.addEventListener('dragover',e=>{if(!CREW_DRAG)return;const c=e.target.closest&&e.target.closest('[data-crew-card]');if(!c||c.dataset.crewCard===CREW_DRAG)return;e.preventDefault();crewDropClear();c.classList.add(crewDropPos(c,e)==='before'?'drop-before':'drop-after');});
document.addEventListener('drop',async e=>{if(!CREW_DRAG)return;const c=e.target.closest&&e.target.closest('[data-crew-card]');const from=CREW_DRAG;crewDropClear();if(!c||c.dataset.crewCard===from)return;e.preventDefault();
  const ids=crewSorted().map(x=>x.id).filter(id=>id!==from),ti=ids.indexOf(c.dataset.crewCard);if(ti<0)return;
  ids.splice(crewDropPos(c,e)==='before'?ti:ti+1,0,from);
  S.crewOrder=ids;try{localStorage.setItem('lumos_pm_crew_order',JSON.stringify(ids));}catch(_){}render(true);
  if(S.capabilities&&S.capabilities.crewOrder){try{const r=await call('saveCrewOrder',{order:ids});if(r&&Array.isArray(r.crewOrder))S.crewOrder=r.crewOrder;}catch(err){toast('A sorrend mentése nem sikerült: '+errText(err),true);}}
});
document.addEventListener('change',async e=>{const t=e.target,id=t.dataset&&t.dataset.penDay;if(!id||!S.draft||!isAdmin())return;const pid=S.draft.id;
  try{const r=await call('movePenaltyDay',{projectId:pid,id,day:t.value});penApply(pid,r.penalties);toast(t.value?'Levonás áthelyezve: '+dayLbl(t.value):'Levonás a teljes díjból');}catch(err){handleErr(err);render(true);}});

/* Automatikus mentés indítása minden felhasználói módosítás után (a fenti kezelők után fut). */
document.addEventListener('input',()=>{if(S.dirty)autoSave(900);});
document.addEventListener('change',()=>{if(S.dirty)autoSave(200);});
document.addEventListener('click',()=>setTimeout(()=>{if(S.dirty)autoSave(300);},0));
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')flushSave();});
window.addEventListener('pagehide',flushSave);
window.addEventListener('pagehide',()=>{try{mdSave();}catch(e){}});   // frissítéskor / bezáráskor a nyitott ablak tartalma megmarad (újranyitáskor visszajön)

/* ===== Új projekt ablak: ugyanazok a keresők, mint az Alapadatoknál (ügyfél, helyszín, kapcsolattartó) ===== */
let MC_ITEMS=[];
function mcSetClient(it){   // ügyfél kiválasztva (ismert ügyfél: a kapcsolattartó és az adószám is kitöltődik)
  const q=$('m-clientQ'),sel=$('m-clientSel'),nb=$('m-clientNew');if(!q||!sel)return;
  if(it.isNew){sel.value='__new';q.value=it.company||q.value;if(nb)nb.style.display='';const c=$('m-client');if(c)c.value=it.company||'';setTimeout(()=>{const t=$('m-clientTax');if(t)t.focus();},30);return;}
  sel.value=it.company;q.value=it.company;if(nb)nb.style.display='none';
  const set=(id,v)=>{const e2=$(id);if(e2&&v)e2.value=v;};set('m-contactName',it.name);set('m-contactEmail',it.email);
  const ph=$('m-contactPhone');if(ph&&it.phone){const pr2=phParse(it.phone);ph.value=pr2.n;const hid=document.querySelector('#mform input[type=hidden][name=contactPhone]');if(hid)hid.value=phJoin(pr2.cc,pr2.n);}
}
function mcSearch(input){const q=input.value.trim();MC_ITEMS=knownClients(q);if(!q||!MC_ITEMS.some(c=>fold(c.company).trim()===fold(q).trim()))MC_ITEMS.push({isNew:true,company:q});
  pickShow(input,MC_ITEMS.map((it,i)=>it.isNew?`<button type="button" class="hs-item hs-new mc-item" data-mc="${i}"><b>+ Új ügyfél felvétele${q?`: „${esc(q)}”`:'…'}</b></button>`
    :`<div class="hs-row"><button type="button" class="hs-item mc-item" data-mc="${i}"><b>${esc(it.company)}</b><small>${esc([it.name,it.phone,it.email].filter(Boolean).join(' · ')||it.address||'nincs kapcsolattartó megadva')}</small></button></div>`).join('')+(MC_ITEMS.length===1&&q?'<div class="hs-empty">Nincs ilyen ügyfél.</div>':''));}
document.addEventListener('focusin',e=>{if(e.target.id==='m-clientQ')mcSearch(e.target);});
document.addEventListener('input',e=>{if(e.target.id==='m-clientQ'){const s2=$('m-clientSel');if(s2&&s2.value!=='__new')s2.value='';mcSearch(e.target);}});
document.addEventListener('mousedown',e=>{const it=e.target.closest&&e.target.closest('.mc-item');if(!it)return;e.preventDefault();e.stopPropagation();const v=MC_ITEMS[Number(it.dataset.mc)];pickClose();if(v)mcSetClient(v);},true);
document.addEventListener('focusout',e=>{if(e.target.id==='m-clientQ'){const t=e.target;setTimeout(()=>{if(document.activeElement===t)return;if($('hsBox')&&$('hsBox').querySelector('.mc-item'))pickClose();
  const s2=$('m-clientSel');if(s2&&!s2.value&&t.value.trim()){const ex=knownClients('').find(c=>c.company.toLowerCase()===t.value.trim().toLowerCase());mcSetClient(ex||{isNew:true,company:t.value.trim()});}},200);}});   // választás nélkül: ismert név → az az ügyfél, új név → új ügyfél
document.addEventListener('keydown',e=>{if(e.target.id!=='m-clientQ'||!$('hsBox'))return;const its=[...document.querySelectorAll('.mc-item')];let i=its.findIndex(x=>x.classList.contains('on'));
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();i=e.key==='ArrowDown'?Math.min(its.length-1,i+1):Math.max(0,i-1);its.forEach((x,j)=>x.classList.toggle('on',j===i));}
  else if(e.key==='Enter'&&i>=0){e.preventDefault();e.stopPropagation();const v=MC_ITEMS[Number(its[i].dataset.mc)];pickClose();if(v)mcSetClient(v);}
  else if(e.key==='Escape'||e.key==='Tab')pickClose();},true);
/* helyszín: címkereső az ablakban is */
document.addEventListener('input',e=>{if(e.target.id==='m-venue'||e.target.id==='m-dVenue'){clearTimeout(ADDR_T);const t=e.target;ADDR_T=setTimeout(()=>addrSearch(t),350);}});
document.addEventListener('focusout',e=>{if(e.target.id==='m-venue'||e.target.id==='m-dVenue')setTimeout(()=>{if((!document.activeElement||document.activeElement.id!==e.target.id)&&$('hsBox')&&$('hsBox').querySelector('.addr-item'))pickClose();},150);});
/* kapcsolattartó: HubSpot-kereső az ablakban is */
let MCT_ITEMS=[],MCT_SEQ=0,MCT_T=0;
async function mctSearch(input){const q=input.value.trim(),my=++MCT_SEQ,client=(($('m-clientSel')||{}).value==='__new'?($('m-client')||{}).value:($('m-clientSel')||{}).value)||'';
  pickShow(input,searchingHtml('Keresés a HubSpotban'));
  try{const r=await call('hubspotContacts',q.length>=2?{q}:{q:'',client:String(client)});if(my!==MCT_SEQ||document.activeElement!==input)return;
    MCT_ITEMS=(r||[]).slice(0,12);
    pickShow(input,MCT_ITEMS.length?MCT_ITEMS.map((c,i)=>`<button type="button" class="hs-item mct-item" data-mct="${i}"><b>${esc(c.name)}</b><small>${esc([c.company,c.title,c.phone?phJoin(phParse(c.phone).cc,phParse(c.phone).n):'',c.email].filter(Boolean).join(' · '))}</small></button>`).join(''):`<div class="hs-empty">${q.length>=2?'Nincs találat a HubSpotban – a beírt név marad.':'Kezdd el gépelni a nevet…'}</div>`);}
  catch(e){if(my===MCT_SEQ&&document.activeElement===input)pickShow(input,`<div class="hs-empty bad-txt">${esc(errText(e))}</div>`);}}
document.addEventListener('focusin',e=>{if(e.target.id==='m-contactName'&&$('m-clientQ'))mctSearch(e.target);});
document.addEventListener('input',e=>{if(e.target.id==='m-contactName'&&$('m-clientQ')){clearTimeout(MCT_T);const t=e.target;MCT_T=setTimeout(()=>mctSearch(t),350);}});
document.addEventListener('mousedown',e=>{const it=e.target.closest&&e.target.closest('.mct-item');if(!it)return;e.preventDefault();e.stopPropagation();const c=MCT_ITEMS[Number(it.dataset.mct)];pickClose();if(!c)return;
  const set=(id,v)=>{const e2=$(id);if(e2)e2.value=v||'';};set('m-contactName',c.name);set('m-contactEmail',c.email);   /* a választott kapcsolattartó minden adata cserélődik (a régi telefonszám nem marad bent) */
  mPhoneSet('m-contactPhone',c.phone||'');
  toast('Kapcsolattartó kitöltve a HubSpotból');},true);
document.addEventListener('focusout',e=>{if(e.target.id==='m-contactName'&&$('m-clientQ'))setTimeout(()=>{if((!document.activeElement||document.activeElement.id!==e.target.id)&&$('hsBox')&&$('hsBox').querySelector('.mct-item,.hs-empty'))pickClose();},150);});
document.addEventListener('scroll',e=>{if($('hsBox')&&e.target&&e.target.classList&&e.target.classList.contains('modal'))pickClose();},true);
/* Projekttáblázat: a sor Enterrel is megnyitható */
document.addEventListener('keydown',e=>{if(e.key!=='Enter')return;const r=e.target.closest&&e.target.closest('.pt-row');if(!r)return;e.preventDefault();ACT['open-project'](r);});

/* 🎉 Konfetti a projekt lezárásakor (könyvtár nélkül, vászonra rajzolva, ~3 mp) */
function confetti(){try{if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;}catch(e){}
  const c=document.createElement('canvas'),x=c.getContext('2d'),W=c.width=innerWidth,H=c.height=innerHeight;
  c.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:9999';document.body.appendChild(c);
  const cols=['#1f5c3f','#2e7d52','#f2c14e','#e4572e','#4a90d9','#b05cc5','#ffffff'],P=[];
  for(let i=0;i<520;i++){const left=i%2===0;P.push({x:left?-10:W+10,y:H*0.65,vx:(left?1:-1)*(4+Math.random()*9),vy:-(9+Math.random()*12),w:6+Math.random()*6,h:8+Math.random()*10,r:Math.random()*6,vr:(Math.random()-.5)*.35,c:cols[i%cols.length],t:Math.random()*Math.PI*2});}
  const t0=performance.now();
  (function f(now){const el=now-t0;x.clearRect(0,0,W,H);
    P.forEach(p=>{p.vy+=0.32;p.vx*=0.985;p.x+=p.vx+Math.sin(p.t+=0.08)*0.8;p.y+=p.vy;p.r+=p.vr;x.save();x.translate(p.x,p.y);x.rotate(p.r);x.globalAlpha=Math.max(0,1-Math.max(0,el-2600)/900);x.fillStyle=p.c;x.fillRect(-p.w/2,-p.h/2,p.w,p.h*Math.abs(Math.cos(p.t)));x.restore();});
    if(el<3500)requestAnimationFrame(f);else c.remove();})(t0);
  if(!confetti._rain){confetti._rain=1;setTimeout(()=>{confetti._rain=0;confettiRain();},350);}}
/* második hullám: felülről hulló konfetti */
function confettiRain(){const c=document.createElement('canvas'),x=c.getContext('2d'),W=c.width=innerWidth,H=c.height=innerHeight;c.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:9999';document.body.appendChild(c);
  const cols=['#1f5c3f','#2e7d52','#f2c14e','#e4572e','#4a90d9','#b05cc5','#ffffff'],P=[];for(let i=0;i<320;i++)P.push({x:Math.random()*W,y:-20-Math.random()*H*0.8,vx:(Math.random()-.5)*2,vy:2+Math.random()*4,w:5+Math.random()*6,h:8+Math.random()*9,r:Math.random()*6,vr:(Math.random()-.5)*.3,c:cols[i%cols.length],t:Math.random()*6});
  const t0=performance.now();(function f(now){const el=now-t0;x.clearRect(0,0,W,H);P.forEach(p=>{p.x+=p.vx+Math.sin(p.t+=0.06)*1.2;p.y+=p.vy;p.r+=p.vr;x.save();x.translate(p.x,p.y);x.rotate(p.r);x.globalAlpha=Math.max(0,1-Math.max(0,el-3600)/900);x.fillStyle=p.c;x.fillRect(-p.w/2,-p.h/2,p.w,p.h*Math.abs(Math.cos(p.t)));x.restore();});if(el<4500)requestAnimationFrame(f);else c.remove();})(t0);}

/* Naptár: üres napra kattintva új projekt (sablonnal is) – a bejegyzésekre kattintva azok nyílnak meg */
document.addEventListener('click',e=>{if(ro()||S.tab!=='naptar'||CAL_MOB())return;const d=e.target.closest&&e.target.closest('.cal-day');if(!d||e.target.closest('button,a,.cal-chip'))return;
  const day=d.dataset.day;if(day)guard(()=>newProjectModal(day));});

/* E-mail értesítések típusonként (Beállítások) */
document.addEventListener('change',async e=>{const t=e.target;if(!t.dataset||!t.dataset.mailcat)return;const cat=t.dataset.mailcat,on=t.checked;
  S.mailCats=Object.assign({},S.mailCats||{},{[cat]:on});
  try{const r=await call('setMail',{cat,on});if(r.mailCats)S.mailCats=r.mailCats;render(true);toast(on?'Bekapcsolva':'Kikapcsolva');}catch(err){S.mailCats[cat]=!on;t.checked=!on;handleErr(err);}});

/* Másolat (CC) beállítása típusonként */
document.addEventListener('change',async e=>{const t=e.target;if(!t.dataset||!t.dataset.mailcc)return;const cat=t.dataset.mailcc;
  const cur=new Set((S.mailCc&&S.mailCc[cat])||[]);if(t.checked)cur.add(t.dataset.role);else cur.delete(t.dataset.role);const list=[...cur];
  S.mailCc=Object.assign({},S.mailCc||{},{[cat]:list});t.closest('.cc-chip').classList.toggle('on',t.checked);
  try{const r=await call('setMail',{cat,cc:list});if(r.mailCc)S.mailCc=r.mailCc;toast('Másolat mentve');}catch(err){handleErr(err);render(true);}});

/* Díjtáblázat sorainak sorrendje: húzással (a ⠿ fogantyúnál fogva) – csak ugyanazon a táblázaton belül */
let FEE_DRAG=null;
document.addEventListener('mousedown',e=>{const h=e.target.closest&&e.target.closest('[data-drag-fee]');if(!h)return;const tr=h.closest('tr');if(tr)tr.draggable=true;});
document.addEventListener('dragstart',e=>{const tr=e.target.closest&&e.target.closest('tr[data-fee-row]');if(!tr||!tr.draggable)return;FEE_DRAG={i:Number(tr.dataset.feeRow),tbody:tr.parentNode};tr.classList.add('dragging');try{e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain','fee');}catch(_){}});
document.addEventListener('dragover',e=>{if(!FEE_DRAG)return;const tr=e.target.closest&&e.target.closest('tr[data-fee-row]');if(!tr||tr.parentNode!==FEE_DRAG.tbody)return;e.preventDefault();
  document.querySelectorAll('tr.drop-above,tr.drop-below').forEach(x=>x.classList.remove('drop-above','drop-below'));const r=tr.getBoundingClientRect();tr.classList.add(e.clientY<r.top+r.height/2?'drop-above':'drop-below');});
document.addEventListener('drop',e=>{if(!FEE_DRAG)return;const tr=e.target.closest&&e.target.closest('tr[data-fee-row]');const src=FEE_DRAG;FEE_DRAG=null;
  document.querySelectorAll('tr.drop-above,tr.drop-below,tr.dragging').forEach(x=>x.classList.remove('drop-above','drop-below','dragging'));
  if(!tr||tr.parentNode!==src.tbody||!S.draft)return;e.preventDefault();const r=tr.getBoundingClientRect(),after=e.clientY>=r.top+r.height/2;
  const f=(S.draft.fees||[]).slice(),from=src.i;let to=Number(tr.dataset.feeRow);if(from===to)return;const item=f.splice(from,1)[0];if(from<to)to--;if(after)to++;f.splice(to,0,item);setDraft({fees:f});});
document.addEventListener('dragend',()=>{FEE_DRAG=null;document.querySelectorAll('tr[data-fee-row]').forEach(x=>{x.draggable=false;x.classList.remove('dragging','drop-above','drop-below');});});
/* Naptár: lapozás húzással (jobbra-balra mindig; fel-le a lap tetején / alján) és trackpad oldalirányú görgetéssel */
(()=>{let sx=0,sy=0,st=0,on=false;const nav=d=>{if(S.tab!=='naptar'||$('mform'))return;ACT['cal-nav']({dataset:{d:String(d)}});const g=document.querySelector('.cal-grid');if(g){g.classList.remove('cal-slide-l','cal-slide-r');void g.offsetWidth;g.classList.add(d>0?'cal-slide-l':'cal-slide-r');}};
  document.addEventListener('touchstart',e=>{const g=e.target.closest&&e.target.closest('.cal-grid');on=!!g&&e.touches.length===1;if(!on)return;sx=e.touches[0].clientX;sy=e.touches[0].clientY;st=Date.now();},{passive:true});
  document.addEventListener('touchend',e=>{if(!on)return;on=false;const t=e.changedTouches[0],dx=t.clientX-sx,dy=t.clientY-sy;if(Date.now()-st>800)return;
    if(Math.abs(dx)>60&&Math.abs(dx)>1.5*Math.abs(dy)){nav(dx<0?1:-1);return;}
    /* függőleges húzással nem lapozunk (rosszul mutatott) – csak oldalra */},{passive:true});
  let acc=0,accY=0,lock=0,wt=0;const gridEl=()=>document.querySelector('.cal-grid');
  const follow=(g,dx)=>{g.style.transition='none';g.style.transform=`translateX(${Math.max(-160,Math.min(160,-dx))}px)`;g.style.opacity=String(1-Math.min(.35,Math.abs(dx)/600));};
  const snap=g=>{g.style.transition='transform .18s ease-out,opacity .18s';g.style.transform='';g.style.opacity='';};
  document.addEventListener('wheel',e=>{const tipEl=e.target.closest&&e.target.closest('#calTip'),lk=document.documentElement.classList.contains('cal-lock');if(tipEl&&tipEl.scrollHeight>tipEl.clientHeight+1)return;   /* görgethető súgó: abban görget */if(S.tab!=='naptar'||!(e.target.closest&&(e.target.closest('.cal-grid')||(lk&&tipEl))))return;   /* a rács fölött nyitva maradt súgó se akassza meg a hónapváltást */if(lk){e.preventDefault();{const tp=$('calTip');if(tp){tp.remove();document.querySelectorAll('.cal-chip').forEach(x=>x._tip=false);}clearTimeout(window._calTipT);}   /* teljes képernyős havi nézet: az oldal és a rács fix (nincs követés, visszarugózás, utómozgás); egy görgetés = egy hónapváltás, a régi hónap kicsúszik, az új becsúszik */const hz=Math.abs(e.deltaX)>Math.abs(e.deltaY),dv=hz?e.deltaX:e.deltaY,ad=Math.abs(dv),now=Date.now(),W=window._calW||(window._calW={last:0,prev:0,hold:0,at:0});const gap=now-W.last,notch=e.deltaMode!==0||(!hz&&e.wheelDeltaY&&e.wheelDeltaY%120===0);W.last=now;const H=W.h||(W.h=[]);if(gap>140)H.length=0;H.push(ad);if(H.length>16)H.shift();if(W.hold){const av=a=>a.reduce((x,y)=>x+y,0)/Math.max(1,a.length),rec=av(H.slice(-4)),old=av(H.slice(-12,-4));if(gap>140)W.fresh=1;const rel=notch?now-W.at>280:(now-W.at>450&&(W.fresh||(H.length>=10&&rec>=18&&rec>old*2.4)));if(!rel)return;W.hold=0;accY=0;}if(accY&&Math.sign(dv)!==Math.sign(accY))accY=0;accY+=dv;clearTimeout(wt);wt=setTimeout(()=>{accY=0;},700);if(Math.abs(accY)<(notch?1:(hz?16:10)))return;const d=accY>0?1:-1;accY=0;W.hold=1;W.at=now;W.fresh=0;H.length=0;const ax=hz?'X':'Y',g0=gridEl(),rm=matchMedia('(prefers-reduced-motion: reduce)').matches;const go=()=>{nav(d);{const gx=gridEl();if(gx)gx.classList.remove('cal-slide-l','cal-slide-r');}if(rm)return;requestAnimationFrame(()=>{const g1=gridEl();if(!g1)return;g1.classList.remove('cal-slide-l','cal-slide-r');g1.style.transition='none';g1.style.transform=`translate${ax}(${d*48}px)`;g1.style.opacity='0';void g1.offsetHeight;g1.style.transition='transform .2s cubic-bezier(.2,.7,.2,1),opacity .16s';g1.style.transform='';g1.style.opacity='';});};if(g0&&!rm){g0.style.transition='transform .11s ease-in,opacity .11s';g0.style.transform=`translate${ax}(${-d*48}px)`;g0.style.opacity='0';setTimeout(go,110);}else go();return;}if(Math.abs(e.deltaX)<=Math.abs(e.deltaY)){const de=document.documentElement,up=e.deltaY<0,sc=de.classList.contains('cal-lock')&&document.querySelector('.cal-wrap');   /* zárt lapnál (asztali havi nézet) a naptár saját görgetése számít */
      const atTop=sc?sc.scrollTop<=0:scrollY<=0,atBot=sc?sc.scrollTop+sc.clientHeight>=sc.scrollHeight-1:innerHeight+scrollY>=de.scrollHeight-1;if(!((up&&atTop)||(!up&&atBot))){accY=0;return;}e.preventDefault();   /* fel-le görgetés: ha a lap már nem görgethető tovább, a rács követi, és elég nagy mozdulatnál hónapot vált (le = következő) */
      const g=gridEl();if(Date.now()<lock){accY=0;return;}accY+=e.deltaY;if(g){g.style.transition='none';g.style.transform=`translateY(${Math.max(-90,Math.min(90,-accY/2))}px)`;g.style.opacity=String(1-Math.min(.3,Math.abs(accY)/700));}clearTimeout(wt);wt=setTimeout(()=>{const g2=gridEl();if(g2)snap(g2);accY=0;},180);
      if(Math.abs(accY)>120){const d=accY>0?1:-1;accY=0;lock=Date.now()+650;clearTimeout(wt);nav(d);const g3=gridEl();if(g3)snap(g3);}return;}e.preventDefault();
    const g=gridEl();if(Date.now()<lock){acc=0;return;}acc+=e.deltaX;if(g)follow(g,acc);clearTimeout(wt);wt=setTimeout(()=>{const g2=gridEl();if(g2)snap(g2);acc=0;},160);   // a rács követi a görgetést, elég nagy mozdulatnál hónapot vált
    if(Math.abs(acc)>140){const d=acc>0?1:-1;acc=0;lock=Date.now()+650;clearTimeout(wt);nav(d);}},{passive:false});
  /* egérrel húzva is lapozható (mint az idővonal): a rács követi az egeret, elengedéskor hónapot vált */
  let dg=null;document.addEventListener('mousedown',e=>{if(e.button!==0||S.tab!=='naptar')return;const g=e.target.closest&&e.target.closest('.cal-grid');if(!g||e.target.closest('[draggable=true],button,a,input'))return;dg={x:e.clientX,g,moved:false};});
  document.addEventListener('mousemove',e=>{if(!dg)return;const dx=e.clientX-dg.x;if(!dg.moved&&Math.abs(dx)<6)return;if(!dg.moved){dg.moved=true;document.body.classList.add('cal-panning');}e.preventDefault();follow(dg.g,-dx);});
  document.addEventListener('mouseup',e=>{if(!dg)return;const d=dg;dg=null;document.body.classList.remove('cal-panning');if(!d.moved)return;const dx=e.clientX-d.x;
    const blk=ev=>{ev.stopPropagation();ev.preventDefault();};document.addEventListener('click',blk,{capture:true,once:true});setTimeout(()=>document.removeEventListener('click',blk,true),50);   // húzás után ne jelöljön ki napot
    if(Math.abs(dx)>Math.max(70,d.g.offsetWidth*.12))nav(dx<0?1:-1);else snap(d.g);});})();

ACT['raw-skip']=()=>{const n=S._rawNext;closeModal();if(n)n();};

ACT['copy-pass']=async b=>{const v=b.dataset.pass||'';try{await navigator.clipboard.writeText(v);}catch(e){const t=document.createElement('textarea');t.value=v;document.body.appendChild(t);t.select();try{document.execCommand('copy');}catch(e2){}t.remove();}toast('Jelszó a vágólapon');};
document.addEventListener('mouseover',e=>{const w=e.target.closest&&e.target.closest('.pass-wrap');if(!w)return;const pop=w.querySelector('.pass-pop'),r=w.getBoundingClientRect();if(pop){pop.style.left=Math.max(8,Math.min(r.left,innerWidth-260))+'px';pop.style.top=(r.bottom+48>innerHeight?r.top-44:r.bottom+6)+'px';}});   // a jelszó-buborék a görgethető táblázatból se lógjon ki
/* Eszközlista: előnézet – pontosan az a levél, amit a kiválasztott címzett kap (a mentett adatokkal) */
ACT['eq-preview']=async b=>{const f=$('mform'),p=S.draft||projById(S.projectId);if(!f||!p)return;const fd=new FormData(f),to=fd.getAll('to');if(!to.length){toast('Válassz ki legalább egy címzettet.',true);return;}
  const box=$('eq-prev');if(box)box.innerHTML='<div class="sz-searching"><span class="sz-radar"></span><span>Előnézet készül<span class="sz-dots"><i>.</i><i>.</i><i>.</i></span></span></div>';
  try{if(S.dirty&&!ro())saveDraft();await SAVE_Q;
    const r=await call('sendEquipmentList',{projectId:p.id,recipients:to,message:String(fd.get('message')||'').trim(),includePlan:fd.get('plan')==='on',preview:true});S._eqPrev=r.previews||[];
    if(!$('eq-prev'))return;$('eq-prev').innerHTML=`<div class="tig-prev-h"><b>Előnézet</b> <span class="muted">– így kapja meg:</span> <select class="inp eq-prev-sel" id="eq-prev-sel" style="width:auto;display:inline-block;padding:5px 8px;font-size:13px" data-cmb="Címzett…">${S._eqPrev.map((x,i)=>`<option value="${i}">${esc(x.name)} · ${esc(x.email)}</option>`).join('')}</select></div><div class="eq-prev-subj"></div><iframe class="tig-frame" title="E-mail előnézet" sandbox></iframe>`;eqPrevShow(0);$('eq-prev').scrollIntoView({behavior:'smooth',block:'start'});}
  catch(e){if($('eq-prev'))$('eq-prev').innerHTML='';handleErr(e);}};
function eqPrevShow(i){const x=(S._eqPrev||[])[i];const box=$('eq-prev');if(!x||!box)return;box.querySelector('.eq-prev-subj').innerHTML=`<span class="muted">Tárgy:</span> <b>${esc(x.subject)}</b>`;box.querySelector('iframe').srcdoc='<html><head><meta charset="utf-8"></head><body style="margin:16px">'+x.html+'</body></html>';}
document.addEventListener('change',e=>{if(e.target.id==='eq-prev-sel')eqPrevShow(Number(e.target.value));});
/* Keresés folyamatban: forgó jel, pontok és fénycsík (HubSpot, számlázz.hu, …) */
function searchingHtml(t){return `<div class="sz-searching"><span class="sz-radar"></span><span>${esc(t)}<span class="sz-dots"><i>.</i><i>.</i><i>.</i></span></span></div>`;}

/* Ctrl/⌘/Shift + kattintás vagy középső gomb: a projekt / fül megnyitása új lapon */
function actHref(el){const a=el&&el.dataset&&el.dataset.action;if(!a)return null;
  if(a==='open-project'&&el.dataset.id)return '#p='+projSlug(projById(el.dataset.id)||{id:el.dataset.id});
  if(a==='tab'&&el.dataset.tab)return '#t='+encodeURIComponent(el.dataset.tab);
  if(a==='pen-open'&&el.dataset.pid)return '#p='+projSlug(projById(el.dataset.pid)||{id:el.dataset.pid});
  return null;}
function openNewTab(e){const el=e.target.closest&&e.target.closest('[data-action]'),h=actHref(el);if(!h)return false;e.preventDefault();e.stopImmediatePropagation();window.open(location.pathname+location.search+h,'_blank','noopener');return true;}
document.addEventListener('click',e=>{if(e.ctrlKey||e.metaKey||e.shiftKey)openNewTab(e);},true);
document.addEventListener('auxclick',e=>{if(e.button===1)openNewTab(e);},true);
document.addEventListener('mousedown',e=>{if(e.button===1&&actHref(e.target.closest&&e.target.closest('[data-action]')))e.preventDefault();},true);   // középső gombnál ne induljon görgetés

/* NAV-ból párosított bejövő számla megnyitása új lapon (a NAV-ban tárolt számlaadatokból) */
/* 2026-12-15 (Ervin, iPhone: „nem tudok kilépni innen”): a kezdőképernyőre tett appban az új lapnak nincs vissza / bezárás gombja – ezért az app saját ablakában nyílik (✕-szel zárható), a nyomtatás gombbal */
ACT['nav-inv']=async b=>{let fr=null;const H=h=>{if(fr&&fr.isConnected)fr.srcdoc='<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+h;};
  openModal('🧾 Bejövő számla (NAV)','<iframe class="nav-inv-f" title="Számla" sandbox="allow-same-origin allow-modals" style="width:100%;height:min(75vh,900px);border:0;background:#fff;border-radius:10px"></iframe>',{noDraft:true,cancelLabel:'Bezárás',left:'<button type="button" class="btn outline" data-action="nav-inv-print">🖨️ Nyomtatás</button>'});
  fr=document.querySelector('#mform .nav-inv-f');const mb=document.querySelector('#mform');if(mb)mb.classList.add('m-wide');
  const css='body{font:14px/1.45 system-ui,-apple-system,Segoe UI,sans-serif;color:#1d2b36;max-width:860px;margin:24px auto;padding:0 20px}h1{font-size:24px;margin:0 0 2px}.muted{color:#6b7782}.box{border:1px solid #dfe4e7;border-radius:10px;padding:12px 14px}.two{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin:16px 0}table{width:100%;border-collapse:collapse;margin-top:14px}th,td{padding:7px 8px;border-bottom:1px solid #eceff1;text-align:left}th{font-size:11px;text-transform:uppercase;color:#6b7782;background:#f5f7f8}.r{text-align:right}.tot{margin-left:auto;width:300px;margin-top:10px}.tot div{display:flex;justify-content:space-between;padding:3px 0}.tot .g{font-size:18px;font-weight:800;border-top:2px solid #1d2b36;margin-top:6px;padding-top:8px}.inv{page-break-after:always;margin-bottom:40px}.lbl{font-size:11px;text-transform:uppercase;color:#6b7782;margin-bottom:4px}.meta{display:flex;gap:28px;flex-wrap:wrap}.meta b{display:block}';
  H(`<title>Számla betöltése…</title><style>${css}</style><p class="muted">Számla betöltése a NAV-ból…</p>`);
  try{const list=await call('navInvoices',{nos:b.dataset.nos,tax:b.dataset.tax});const F=n=>ftFmt(Math.round(num(n)));const PM={TRANSFER:'Átutalás',CASH:'Készpénz',CARD:'Bankkártya',VOUCHER:'Utalvány',OTHER:'Egyéb'};
    H(`<title>${esc(list.map(x=>x.number).join(', '))}</title><style>${css}</style>`+list.map(x=>x.error?`<div class="inv"><h1>${esc(x.number)}</h1><p>${esc(x.error)}</p></div>`:`<div class="inv"><h1>Számla · ${esc(x.number)}</h1><div class="muted">A NAV Online Számla rendszerében tárolt adatok alapján</div>
      <div class="two"><div class="box"><div class="lbl">Eladó</div><b>${esc(x.supplier.name)}</b><br>${esc(x.supplier.address)}<br>Adószám: ${esc(x.supplier.tax)}${x.supplier.bank?'<br>Bankszámla: '+esc(x.supplier.bank):''}</div><div class="box"><div class="lbl">Vevő</div><b>${esc(x.customer.name)}</b>${x.customer.address?'<br>'+esc(x.customer.address):''}</div></div>
      <div class="meta"><div>Kelt<b>${esc(x.issueDate)}</b></div><div>Teljesítés<b>${esc(x.deliveryDate)}</b></div><div>Fizetési határidő<b>${esc(x.dueDate||'–')}</b></div><div>Fizetési mód<b>${esc(PM[x.payMethod]||x.payMethod||'–')}</b></div></div>
      <table><thead><tr><th>Megnevezés</th><th class="r">Menny.</th><th class="r">Egységár</th><th class="r">Nettó</th><th class="r">ÁFA</th><th class="r">Bruttó</th></tr></thead><tbody>${x.lines.map(l=>`<tr><td>${esc(l.name)}</td><td class="r">${esc(String(l.qty))} ${esc(l.unit||'')}</td><td class="r">${F(l.price)}</td><td class="r">${F(l.net)}</td><td class="r">${esc(l.vat||'')}</td><td class="r">${F(l.gross||l.net)}</td></tr>`).join('')}</tbody></table>
      <div class="tot"><div><span>Nettó</span><b>${F(x.net)}</b></div><div><span>ÁFA</span><b>${F(x.vat)}</b></div><div class="g"><span>Bruttó</span><span>${F(x.gross)}</span></div></div></div>`).join(''));}
  catch(e){closeModal(true);handleErr(e);}};
ACT['nav-inv-print']=()=>{const f=document.querySelector('#mform .nav-inv-f');try{f.contentWindow.focus();f.contentWindow.print();}catch(e){toast('A nyomtatás itt nem indítható.',true);}};

ACT['pay-sent-open']=b=>{const c=crewById(b.dataset.cid);openModal('📧 Kiküldött díjösszesítő'+(c?' – '+c.name:''),'<div id="payPrev"></div>',{cancelLabel:'Bezárás'});
  const mb=document.querySelector('#modalRoot .mbox');if(mb)mb.classList.add('mbox-wide');ACT['pay-sent-view'](b);};

/* Kész videók linkjei – lezárt projektnél is módosíthatók */
ACT['dl-edit']=b=>{const p=projById(b.dataset.id)||S.draft;if(!p)return;
  openModal('🎬 Kész videók linkjei – '+(p.name||''),`<div class="fields">${linksField('deliveryLink','A videók linkje',p.deliveryLink,p.deliveryLinks)}${passField(p.deliveryPass)}</div>`,
    {submit:async fd=>{const link=String(fd.get('deliveryLink')||'').trim();if(!/^https:\/\/\S+$/i.test(link)){toast('A link https:// kezdetű legyen.',true);return;}
      const links=linksVal(fd,'deliveryLink');if(linksBad(links)){toast('Minden link https:// kezdetű legyen.',true);return;}if(fd.get('hasPass')&&!passVal(fd)){toast('Add meg a jelszót.',true);return;}
      try{const r=await call('setDeliveryLinks',{projectId:p.id,link,links,pass:passVal(fd)});const k=S.projects.findIndex(x=>x.id===p.id);if(k>=0&&r.project)S.projects[k]=normProj(r.project);
        if(S.projectId===p.id&&r.project&&!S.dirty){S.draft=prepDraft(r.project);S.draftBase=clone(S.draft);}closeModal();render(true);toast('Linkek mentve');}catch(e){handleErr(e);}}});};

ACT['nav-unpair']=b=>{const nm=(crewById(b.dataset.cid)||{}).name||'';
  confirmModal('Párosítás törlése',`A(z) ${b.dataset.nos} számla nem ${nm} ehavi számlája? A párosítás törlődik, a „Számlát kiállította” újra üres lesz. (A számla a NAV-ban és a számlázóban változatlan.)`,'Törlés',async()=>{
    try{S.payStatus=await call('setPayStatus',{month:b.dataset.month,crewId:b.dataset.cid,field:'invoiced',on:false});closeModal();render(true);toast(`${nm}: párosítás törölve`);}catch(e){handleErr(e);}});};

/* Projekt részletei: létrehozás, módosítások, naplóbejegyzések */
ACT['proj-history']=async b=>{const p=projById(b.dataset.id)||S.draft;if(!p)return;
  openModal('ℹ️ Részletek – '+(p.name||''),'<div id="ph-body"><p class="hint">Betöltés…</p></div>',{cancelLabel:'Bezárás'});const mb=document.querySelector('#modalRoot .mbox');if(mb)mb.classList.add('mbox-wide');
  try{const r=await call('projectHistory',{id:p.id});const box=$('ph-body');if(!box)return;const d=s=>String(s||'').replace(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}:\d{2}).*/,'$1. $2. $3. $4');
    box.innerHTML=`<div class="sz-info"><div><span>Létrehozta</span><b>${esc(r.createdBy||'–')}</b></div><div><span>Létrehozva</span><b>${esc(d(r.createdAt)||'–')}</b></div><div><span>Utoljára módosította</span><b>${esc(r.updatedBy||'–')}</b></div><div><span>Utoljára módosítva</span><b>${esc(d(r.updatedAt)||'–')}</b></div><div><span>Azonosító</span><b style="font-weight:500;font-size:12px">${esc(r.id)}</b></div></div>
      <div class="sec-lbl" style="margin:14px 0 6px">Előzmények (${r.log.length})</div>
      ${r.log.length?`<div class="ph-list">${r.log.map(x=>`<div class="ph-row"><div class="ph-at">${esc(d(x.at))}</div><div class="ph-main"><b>${esc(x.action)}</b> <span class="muted">· ${esc(x.who)}${x.role?' ('+esc(x.role)+')':''}</span>${x.details?`<div class="ph-det">${esc(x.details).replace(/; /g,'<br>')}</div>`:''}</div></div>`).join('')}</div>`:'<p class="hint">Ehhez a projekthez még nincs naplóbejegyzés.</p>'}`;}
  catch(e){const box=$('ph-body');if(box)box.innerHTML=`<p class="bad-txt">${esc(errText(e))}</p>`;}};

const salesOnly=roles=>roles.length>0&&roles.every(r=>r==='Értékesítő'||r==='Ajánlói jutalék');   // csak értékesítői szerep: a gyártási részletek és a napidíj nem kell
function crewSalesToggle(){const w=document.querySelector('.msel[data-msel=roles]');if(!w)return;const rl=[...w.querySelectorAll('input:checked')].map(i=>i.value),so=salesOnly(rl),ex=rl.length>0&&rl.every(r=>r==='Szereplő'||r==='Statiszta');['f-skills','f-dayRate'].forEach(id=>{const x=$(id);if(x)x.hidden=so||(ex&&id==='f-skills');});}   /* értékesítőnél nincs eszköz és napidíj; szereplőnél nincs eszköz (részletek) */
document.addEventListener('change',e=>{const w=e.target.closest&&e.target.closest('.msel');if(!w)return;if(w.dataset.msel==='roles')crewSalesToggle();const ph=w.dataset.ph||(w.dataset.msel==='roles'?'Válassz szerepet…':'Válassz részleteket…');w.querySelector('.msel-v').innerHTML=mselSum([...w.querySelectorAll('input:checked')].map(i=>i.value),ph);});
document.addEventListener('click',e=>{if(!e.target.closest('.msel'))document.querySelectorAll('.msel-pop').forEach(x=>{if(!x.hidden){x.hidden=true;x.closest('.msel').classList.remove('open');}});});

/* Eszközök véglegesítése: ki milyen eszközlistát kap – a „✉️ Levél ▾” gomb kinyitja a teljes levelet */
let EQ_PREV=[];
async function eqPreviewLoad(pid){const box=$('eqMailBox');let L=[];try{L=await call('eqListPreview',{projectId:pid})||[];}catch(e){if(box)box.innerHTML=`<p class="hint bad-txt" style="margin:10px 0 0">Az előnézet most nem érhető el: ${esc(errText(e))}</p>`;return;}
  EQ_PREV=L;const b=$('eqMailBox');if(!b)return;
  b.innerHTML=L.length?`<p style="margin:12px 0 4px"><b>✉️ Eszközlistát kap e-mailben:</b> <span class="muted">– a <b>✉️ Levél ▾</b> gombbal megnézheted, mi megy ki</span></p><ul class="cf-list">${L.map((x,i)=>`<li><b>${esc(x.name)}</b> <span class="muted">· ${esc(x.email)}</span><button class="btn sm cf-open" type="button" data-action="eq-open" data-i="${i}" aria-expanded="false">✉️ Levél ▾</button><div class="cf-prev" data-eqp="${i}" hidden></div></li>`).join('')}</ul>`
    :`<p class="hint" style="margin:10px 0 0">✉️ Senki nem kap eszközlistát e-mailben${S.mailOn===false?' (a levelezés ki van kapcsolva)':' (nincs kinél eszköz, vagy nincs e-mail-címe)'}.</p>`;}
ACT['eq-open']=b=>{const i=Number(b.dataset.i),x=EQ_PREV[i],box=document.querySelector(`[data-eqp="${i}"]`);if(!x||!box)return;
  const open=box.hidden;box.hidden=!open;b.setAttribute('aria-expanded',String(open));b.classList.toggle('on',open);b.textContent=open?'✉️ Levél ▴':'✉️ Levél ▾';
  if(open&&!box.dataset.done){box.dataset.done='1';box.innerHTML=`<div class="cf-prev-box"><div class="cf-prev-meta"><span>Címzett:</span> <b>${esc(x.name)}</b> &lt;${esc(x.email)}&gt;<br><span>Tárgy:</span> <b>${esc(x.subject)}</b></div><div class="cf-prev-frame"></div></div>`;
    const sr=box.querySelector('.cf-prev-frame').attachShadow({mode:'open'});sr.innerHTML=`<style>:host{display:block}.m{font:14px/1.5 Arial,Helvetica,sans-serif;color:#111;padding:10px 4px}a{color:#1a5fb4;pointer-events:none}p{margin:0 0 10px}td{vertical-align:top}</style><div class="m">${x.html}</div>`;}};

/* Csapat élesítése: a kiküldendő levél teljes előnézete tagonként, élőben frissül a tárgy / bevezető / megjegyzés szerkesztésekor */
let CF_PREV=[],CF_EDIT={};
async function cfPreviewLoad(p,defSubj,defIntro){CF_PREV=[];CF_EDIT={};
  try{CF_PREV=await call('crewFinalPreview',{projectId:p.id,cutTasks:cutTasksFor(projById(p.id)||p)})||[];}catch(e){const b=$('cfPrev');if(b)b.innerHTML=`<p class="hint bad-txt" style="margin:0">Az előnézet most nem érhető el: ${esc(errText(e))}</p>`;return;}
  const sel=$('cfPrevWho');if(!sel)return;
  if(!CF_PREV.length){$('cfPrev').innerHTML='<p class="hint" style="margin:0">Senki nem kap levelet (nincs e-mail-cím, vagy nem kell új értesítés).</p>';return;}
  sel.innerHTML=CF_PREV.map((x,i)=>`<option value="${i}">${esc(x.name)} · ${esc(x.email)}</option>`).join('');sel.hidden=true;
  cfPreviewRender(defSubj,defIntro);}
function cfPreviewRender(defSubj,defIntro){const box=$('cfPrev'),sel=$('cfPrevWho');if(!box||!sel||!CF_PREV.length)return;
  const x=CF_PREV[Number(sel.value)||0]||CF_PREV[0],v=id=>String(($(id)||{}).value||'').trim();
  const subj=v('m-cfSubj')&&v('m-cfSubj')!==defSubj?v('m-cfSubj'):x.subject,intro=x.changed?'Módosult a beosztásod ezen a projekten:':'Véglegesítettük a csapatot, és beosztottunk erre a projektre:',note=v('m-cfNote');
  const nl=s=>esc(s).replace(/\n/g,'<br>');
  let html=x.html.replace('@@INTRO@@',nl(intro));html=note?html.replace('@@NOTE@@',nl(note)):html.replace(/<p>@@NOTE@@<\/p>/,'');
  if(CF_EDIT[x.id])html=CF_EDIT[x.id];   // kézzel átírva: a megjegyzés mező már nem írja felül
  const rb=$('cfPrevReset');if(rb){rb.hidden=!CF_EDIT[x.id];rb.onclick=()=>{delete CF_EDIT[x.id];cfPreviewRender(defSubj,defIntro);};}
  box.innerHTML=`<div class="cf-prev-meta"><span>Címzett:</span> <b>${esc(x.name)}</b> &lt;${esc(x.email)}&gt;<br><span>Tárgy:</span> <b>${esc(subj)}</b></div><div class="cf-prev-frame"></div>`;
  const host=box.querySelector('.cf-prev-frame'),sr=host.attachShadow({mode:'open'});   // saját stílus, az app CSS-e nem hat rá (mint egy levelezőben)
  sr.innerHTML=`<style>:host{display:block}.m{font:14px/1.5 Arial,Helvetica,sans-serif;color:#111;padding:10px 4px}a{color:#1a5fb4}.m:focus{outline:2px solid #2e7d52;outline-offset:2px;border-radius:6px}p{margin:0 0 10px}table{margin:0 0 10px}td{vertical-align:top}td p{margin:0}</style><div class="m" contenteditable="true" spellcheck="true">${html}</div>`;
  const m=sr.querySelector('.m');m.addEventListener('input',()=>{CF_EDIT[x.id]=m.innerHTML;const r2=$('cfPrevReset');if(r2)r2.hidden=false;});
  m.addEventListener('paste',e=>{const cd=e.clipboardData;if(!cd)return;e.preventDefault();document.execCommand('insertText',false,cd.getData('text/plain')||'');});}
document.addEventListener('input',e=>{if(['m-cfSubj','m-cfNote'].includes(e.target.id)){const s=$('m-cfSubj'),i=$('m-cfIntro');cfPreviewRender(s&&s.defaultValue,i&&i.defaultValue);}});
document.addEventListener('change',e=>{if(e.target.id==='cfPrevWho'){const s=$('m-cfSubj'),i=$('m-cfIntro');cfPreviewRender(s&&s.defaultValue,i&&i.defaultValue);}});

/* E-mail aláírás (ügyvezető, termelési vezetők): beosztás, telefon, fotó – élő előnézettel */
function sigRender(el,html){if(!el)return;const sr=el.shadowRoot||el.attachShadow({mode:'open'});sr.innerHTML=`<style>:host{display:block}a{pointer-events:none}</style>${html}`;}
function sigPreviewHtml(f){const e=esc,F='font-family:Arial,Helvetica,sans-serif;',ph=/^https:\/\//i.test(f.photo||'');
  return `<table cellpadding="0" cellspacing="0" style="border-collapse:collapse;width:375px;${F}color:#111"><tr><td colspan="2" style="padding:0 0 5pt;font-size:10pt">Üdvözlettel,</td></tr><tr>${ph?`<td style="width:116px;padding:8px 0 8px 8px;vertical-align:middle;background:#f2f2f2;border-left:4px solid #111"><img alt="" src="${e(f.photo)}" style="display:block;width:108px;height:108px;border-radius:54px;object-fit:cover"></td>`:''}<td style="padding:8px 8px 8px ${ph?'0':'12px'};vertical-align:middle;white-space:nowrap;background:#f2f2f2;${ph?'':'border-left:4px solid #111;'}"><div style="font-size:14pt;font-weight:700;margin:0 0 4pt">${e(f.name)}</div>${f.title?`<div style="font-size:10pt;margin:0 0 4pt">${e(f.title)}</div>`:''}<div style="font-size:10pt;font-weight:700;margin:0 0 4pt">Lumos Motion Kft.</div>${f.phone?`<div style="font-size:10pt;margin:0 0 4pt">Tel.: <a style="color:#1155cc">${e(f.phone)}</a></div>`:''}<div style="font-size:10pt">Email: <a style="color:#1155cc">${e(f.email)}</a></div></td></tr><tr><td colspan="2" style="padding:6pt 0 0"><img alt="Lumos Motion" src="https://projekttervezo.lumosmotion.hu/sig/lumos-motion.png" style="display:block;width:224px;height:23px"></td></tr></table>`;}
function sigModal(uid){const sg=(S.sigs||{})[uid];if(!sg)return;
  openModal('✍️ E-mail aláírás – '+sg.name,`<div class="fields">
    ${sg.custom?'<div class="field full"><p class="hint warn-txt" style="margin:0">Most a felhasználónál beillesztett aláírás van érvényben – ezek a mezők csak akkor számítanak, ha ott visszaállítod az alap aláírásra.</p></div>':''}
    <div class="field full"><label for="m-sgName">Név az aláírásban</label><input class="inp" id="m-sgName" name="sgName" maxlength="80" value="${esc(sg.name||'')}"></div>
    <div class="field"><label for="m-sgTitle">Beosztás</label><input class="inp" id="m-sgTitle" name="sgTitle" maxlength="80" value="${esc(sg.title||'')}"></div>
    <div class="field"><label for="m-sgPhone">Telefon</label><input class="inp" id="m-sgPhone" name="sgPhone" maxlength="40" value="${esc(sg.phone||'')}"></div>
    <div class="field full"><label for="m-sgPhoto">Fotó linkje <span class="muted">(nem kötelező, https://…)</span></label><input class="inp" id="m-sgPhoto" name="sgPhoto" maxlength="400" value="${esc(sg.photo||'')}"></div>
    <div class="field full"><span class="lbl">Előnézet <span class="muted">– az e-mail-cím a felhasználói fiókból jön</span></span><div class="sig-prev" id="sgPrev"></div></div></div>`,
    {submitLabel:'Mentés',submit:async fd=>{try{S.sigs=await call('saveSignature',{userId:uid,name:String(fd.get('sgName')||'').trim(),title:String(fd.get('sgTitle')||'').trim(),phone:String(fd.get('sgPhone')||'').trim(),photo:String(fd.get('sgPhoto')||'').trim()});closeModal();render(true);toast('Aláírás mentve – a következő levelektől ezt használja az app');}catch(e){handleErr(e);}}});
  const upd=()=>sigRender($('sgPrev'),sigPreviewHtml({name:($('m-sgName')||{}).value||sg.name,email:sg.email,title:($('m-sgTitle')||{}).value,phone:($('m-sgPhone')||{}).value,photo:($('m-sgPhoto')||{}).value}));upd();
  ['m-sgName','m-sgTitle','m-sgPhone','m-sgPhoto'].forEach(id=>{const x=$(id);if(x)x.addEventListener('input',upd);});}
if(window.MutationObserver){let sgT=0;new MutationObserver(()=>{if(sgT)return;sgT=requestAnimationFrame(()=>{sgT=0;document.querySelectorAll('[data-sig]').forEach(el=>{if(el.shadowRoot)return;const sg=(S.sigs||{})[el.dataset.sig];if(sg)sigRender(el,sg.html);});});}).observe(document.documentElement,{childList:true,subtree:true});}

/* Élesítés: a névsorban a „✉️ Levél ▾” gomb az illető levelét nyitja ki a neve alatt (újra kattintva bezárja) */
ACT['cf-open']=b=>{const id=b.dataset.id,box=document.querySelector('#mform .cf-prev'),li=b.closest('li'),sel=$('cfPrevWho');if(!box||!li||!sel)return;
  const open=li.contains(box)&&!box.hidden;
  document.querySelectorAll('#mform .cf-open').forEach(x=>{x.setAttribute('aria-expanded','false');x.classList.remove('on');});
  if(open){box.hidden=true;return;}
  const i=CF_PREV.findIndex(x=>x.id===id);
  if(i<0){toast(CF_PREV.length?'Ő most nem kap levelet (nem új tag, és a beosztása sem változott).':'Az előnézet még töltődik – egy pillanat, és próbáld újra.');return;}
  sel.value=String(i);li.appendChild(box);box.hidden=false;b.setAttribute('aria-expanded','true');b.classList.add('on');
  const h=$('cfPrevHint');if(h)h.hidden=true;const s=$('m-cfSubj'),it=$('m-cfIntro');cfPreviewRender(s&&s.defaultValue,it&&it.defaultValue);};

/* Aláírás beillesztése (pl. Google-dokumentumból): csak biztonságos elemek maradnak; a beágyazott (data:) képeket kihagyjuk, mert a levelezők nem mutatják */
let SIG_ED={dirty:false,reset:false};
function sigClean(html){const doc=new DOMParser().parseFromString('<div>'+String(html||'')+'</div>','text/html'),root=doc.body.firstChild;let dropped=0;
  const OK=new Set(['TABLE','TBODY','THEAD','TR','TD','TH','DIV','SPAN','P','BR','B','STRONG','I','EM','U','A','IMG','FONT','SMALL','SUB','SUP','HR']),ATTR=new Set(['style','href','src','width','height','alt','colspan','rowspan','cellpadding','cellspacing','border','align','valign','bgcolor','color','face','size','target']);
  const walk=el=>{[...el.children].forEach(c=>{
    if(!OK.has(c.tagName)){if(['SCRIPT','STYLE','META','LINK','IFRAME','OBJECT','TITLE'].includes(c.tagName)){c.remove();return;}walk(c);c.replaceWith(...c.childNodes);return;}
    [...c.attributes].forEach(at=>{const n=at.name.toLowerCase(),v=at.value.trim();if(!ATTR.has(n)||((n==='href')&&!/^(https?:|mailto:|tel:)/i.test(v))||(n==='style'&&/expression|url\(\s*['"]?\s*(javascript|data):/i.test(v)))c.removeAttribute(at.name);});
    if(c.tagName==='IMG'&&!/^https:\/\//i.test(c.getAttribute('src')||'')){dropped++;c.remove();return;}
    walk(c);});};
  walk(root);return {html:root.innerHTML.trim(),dropped};}
function sigEdInit(u){const ed=$('m-sigEd');if(!ed||!u)return;SIG_ED={dirty:false,reset:false};const sg=(S.sigs||{})[u.id]||{};ed.innerHTML=sigClean(sg.html||'').html;
  const msg=t=>{const m=$('m-sigMsg');if(m)m.textContent=t;};
  ed.addEventListener('paste',e=>{const cd=e.clipboardData;if(!cd)return;const h=cd.getData('text/html');e.preventDefault();
    const r=h?sigClean(h):{html:esc(cd.getData('text/plain')||'').replace(/\n/g,'<br>'),dropped:0};
    document.execCommand('insertHTML',false,r.html);SIG_ED.dirty=true;SIG_ED.reset=false;
    msg(r.dropped?`Beillesztve – ${r.dropped} beágyazott képet kihagytam (a levelezők nem mutatják). A képek legyenek linkként a dokumentumban.`:'Beillesztett aláírás – mentéskor ez kerül a levelekbe');});
  ed.addEventListener('input',()=>{SIG_ED.dirty=true;SIG_ED.reset=false;});
  const rb=$('m-sigReset');if(rb)rb.addEventListener('click',()=>{ed.innerHTML=sigClean(sg.base||'').html;SIG_ED.dirty=true;SIG_ED.reset=true;msg('Alap aláírás – mentéskor visszaáll');});}

/* Naptár: projektek és Google-bejegyzések áthúzása másik napra (mint a Google Naptárban) */
let CAL_DRAG=null;
/* Új projekt: Videóvágásnál nincs helyszín, érkezés/távozás – a dátum a leadási határidő */
document.addEventListener('change',e=>{const t=e.target;if(!t||t.id!=='m-eventType')return;const f=t.closest('form')||document,ed=t.value==='Videóvágás';
  f.querySelectorAll('.np-onsite').forEach(x=>{x.hidden=ed;});if(ed){const ne=f.querySelector('.np-end');if(ne)ne.hidden=true;}
  const dl=f.querySelector('label[for=m-date]');if(dl)dl.textContent=ed?'✂️ Leadási határidő':(f.querySelector('.np-end:not([hidden])')?'Első nap':'Dátum');});
/* Idővonal húzása egérrel (oldalra görgetés); a sávok áthúzása és a kattintás megmarad */
(()=>{let w=null,x0=0,s0=0,y0=0,t0=0,wy0=0,moved=false;   // oldalra és fel-le is húzható
  document.addEventListener('mousedown',e=>{if(e.button!==0)return;const ww=e.target.closest&&e.target.closest('.tl-wrap');if(!ww||e.target.closest('[draggable=true]'))return;w=ww;x0=e.clientX;s0=w.scrollLeft;y0=e.clientY;t0=w.scrollTop;wy0=scrollY;moved=false;});
  document.addEventListener('mousemove',e=>{if(!w)return;const dx=e.clientX-x0,dy=e.clientY-y0;if(!moved&&Math.abs(dx)<5&&Math.abs(dy)<5)return;if(!moved){moved=true;w.classList.add('panning');const t=$('calTip');if(t)t.remove();}w.scrollLeft=s0-dx;
    if(w.scrollHeight>w.clientHeight+2)w.scrollTop=t0-dy;else window.scrollTo(scrollX,wy0-dy);e.preventDefault();});
  document.addEventListener('mouseup',()=>{if(!w)return;w.classList.remove('panning');if(moved){const m=S.cal.month;S.cal.tlPos={m,x:w.scrollLeft,d:todayISO()};}w=null;});
  document.addEventListener('click',e=>{if(moved&&e.target.closest&&e.target.closest('.tl-wrap')){e.stopPropagation();e.preventDefault();moved=false;}},true);   // húzás után ne nyíljon meg a projekt
  let cq=0;document.addEventListener('scroll',e=>{const t=e.target;if(t&&t.classList&&t.classList.contains('tl-wrap')&&!cq){cq=requestAnimationFrame(()=>{cq=0;S.cal.tlPos={m:S.cal.month,x:t.scrollLeft,y:t.scrollTop,d:todayISO()};t._tlLast=Date.now();tlCorner(t,true);});}},{capture:true,passive:true});})();   // képkockánként egyszer
/* Idővonal: melyik napra mutat az egér (oszlop a sávon belül) */
function tlDay(e){const t=e.target.closest&&e.target.closest('.tl-track[data-first]');if(!t)return '';const r=t.getBoundingClientRect(),n=Number(t.dataset.n)||30;
  const i=Math.max(0,Math.min(n-1,Math.floor((e.clientX-r.left)/(r.width/n))));return addDays(t.dataset.first,i);}
document.addEventListener('dragstart',e=>{const c=e.target.closest&&e.target.closest('.cal-chip[draggable=true]');if(!c)return;CAL_DRAG={kind:c.dataset.kind,id:c.dataset.id,from:c.closest('.tl-track')?tlDay(e):c.dataset.dragDay,track:c.closest('.tl-track[data-first]')};   /* idővonalon csak a saját sorában mozgatható (más szakember sorára nem) */c.classList.add('dragging');const t=$('calTip');if(t)t.remove();try{e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',c.dataset.id);}catch(_){}});
document.addEventListener('dragend',()=>{document.querySelectorAll('.cal-chip.dragging').forEach(x=>x.classList.remove('dragging'));const z=$('tlDrop');if(z)z.remove();document.querySelectorAll('.cal-day.drop').forEach(x=>x.classList.remove('drop'));CAL_DRAG=null;});
document.addEventListener('dragover',e=>{if(!CAL_DRAG)return;const tt=e.target.closest&&e.target.closest('.tl-track[data-first]');
  if(tt&&CAL_DRAG.track&&tt!==CAL_DRAG.track){const z=$('tlDrop');if(z)z.remove();return;}
  if(tt){e.preventDefault();const day=tlDay(e),n=Number(tt.dataset.n),i=diffDays(tt.dataset.first,day);let z=$('tlDrop');if(!z){z=document.createElement('div');z.id='tlDrop';z.className='tl-drop';}
    if(z.parentNode!==tt)tt.appendChild(z);z.style.left=(i*100/n)+'%';z.style.width=(100/n)+'%';return;}   // az idővonalon a célnap kiemelve
  const d=e.target.closest&&e.target.closest('.cal-day[data-day]');if(!d)return;e.preventDefault();document.querySelectorAll('.cal-day.drop').forEach(x=>{if(x!==d)x.classList.remove('drop');});d.classList.add('drop');});
document.addEventListener('drop',async e=>{if(!CAL_DRAG)return;const d=e.target.closest&&e.target.closest('.cal-day[data-day]'),tt0=e.target.closest&&e.target.closest('.tl-track[data-first]'),tday=CAL_DRAG.track&&tt0&&tt0!==CAL_DRAG.track?'':tlDay(e);const g=CAL_DRAG;CAL_DRAG=null;document.querySelectorAll('.cal-day.drop').forEach(x=>x.classList.remove('drop'));{const z=$('tlDrop');if(z)z.remove();}if(!d&&!tday)return;e.preventDefault();
  const days=diffDays(g.from,d?d.dataset.day:tday);if(!days)return;const sh=x=>validISO(x)?addDays(x,days):x;
  if(g.kind==='cut'){const p=projById(g.id),q=pr(p),due=p&&dueDate(p);if(!p||!due)return;   // vágási sáv: a leadási határidő tolódik
    if(S.dirty&&S.draft&&S.draft.id===p.id){toast('Előbb mentődjenek el a projekt módosításai.',true);return;}
    let nd=addDays(due,days);if(q&&nd<q.start)nd=q.start;if(nd===due)return;const old=p.dueAt;p.dueAt=nd;render(true);
    try{const saved=await call('saveProject',Object.assign(clone(p),{baseUpdatedAt:p.updatedAt||'',mutationId:uuid(),deferCal:true}));const k=S.projects.findIndex(x=>x.id===p.id);if(k>=0)S.projects[k]=normProj(saved);
      if(S.draft&&S.draft.id===p.id){S.draft=prepDraft(saved);S.draftBase=clone(S.draft);}render(true);toast(`„${p.name}” leadási határideje: ${fmtDay(nd)}`);}
    catch(err){p.dueAt=old;render(true);handleErr(err);}
    return;}
  if(g.kind==='p'){const p=projById(g.id);if(!p)return;
    if(S.dirty&&S.draft&&S.draft.id===p.id){toast('Előbb mentődjenek el a projekt módosításai.',true);return;}
    const fin=p.crewFinal&&Array.isArray(p.crewFinal.ids)?p.crewFinal.ids:[],me=S.me&&S.me.crewId,rcpt=fin.map(id=>crewById(id)).filter(c=>c&&c.id!==me),withMail=rcpt.filter(c=>EMAIL_RE.test(c.email||''));
    const rng=(a,b)=>fmtDay(a)+(b&&b>a?' – '+fmtDay(b):''),oldR=rng(p.date,p.endDate),newR=rng(sh(p.date),p.endDate?sh(p.endDate):'');
    const info=!fin.length?'<p class="hint" style="margin:0">A csapat még nincs véglegesítve, ezért <b>senki nem kap értesítést</b>. Az új időpont a véglegesítéskor kerül a stáb levelébe.</p>'
      :`<p style="margin:0 0 6px">📅 A „Terepi Munkák” naptárbejegyzés az új időpontra kerül – a beosztottak naptárában is átkerül.</p>
        ${withMail.length?'<p style="margin:6px 0 4px"><b>✉️ A stáb e-mailben értesítést kap az új időpontról:</b></p>':''}
        ${withMail.length?`<ul class="cf-list" style="margin:4px 0 0">${withMail.map(c=>`<li><b>${esc(c.name)}</b> <span class="muted">· ${esc(c.email)}</span></li>`).join('')}</ul>`:'<p class="hint" style="margin:0">Nincs kinek levelet küldeni (nincs e-mail-cím).</p>'}
        ${rcpt.length>withMail.length?`<p class="hint warn-txt" style="margin:6px 0 0">Nincs e-mail-címe: ${esc(rcpt.filter(c=>!withMail.includes(c)).map(c=>c.name).join(', '))}</p>`:''}
        ${S.mailOn===false?'<p class="hint warn-txt" style="margin:6px 0 0">⏸ Az e-mail értesítések szünetelnek (Beállítások), ezért levél nem megy ki.</p>':''}
        ${me&&fin.includes(me)?'<p class="hint" style="margin:6px 0 0">Te nem kapsz levelet magadtól.</p>':''}`;
    const go=await new Promise(res=>{openModal('📅 Projekt áthelyezése',`<p style="margin:0 0 10px"><b>${esc(p.name||'')}</b><br>${esc(oldR)} → <b>${esc(newR)}</b></p>${info}`,{submitLabel:'Áthelyezés',cancelLabel:'Mégse',submit:async()=>{closeModal();res({notify:fin.length>0});},onClose:()=>res(null)});});
    if(!go)return;
    const patch={date:sh(p.date),endDate:p.endDate?sh(p.endDate):p.endDate};
    const cd=p.crewDays&&typeof p.crewDays==='object'?Object.fromEntries(Object.entries(p.crewDays).map(([k,v])=>[k,Array.isArray(v)?v.map(sh):v])):p.crewDays;   // a stáb munkanapjai is tolódnak
    const old={date:p.date,endDate:p.endDate,crewDays:p.crewDays};Object.assign(p,patch,{crewDays:cd});render(true);
    try{const saved=await call('saveProject',Object.assign(clone(p),{baseUpdatedAt:p.updatedAt||'',mutationId:uuid(),deferCal:true}));const k=S.projects.findIndex(x=>x.id===p.id);if(k>=0)S.projects[k]=normProj(saved);
      if(S.draft&&S.draft.id===p.id){S.draft=prepDraft(saved);S.draftBase=clone(S.draft);}
      render(true);
      if(go.notify){try{const r=await call('finalizeCrew',{projectId:p.id,dateMoved:true,cutTasks:cutTasksFor(projById(p.id)||p)});const sp=r.project,k2=S.projects.findIndex(x=>x.id===sp.id);if(k2>=0)S.projects[k2]=sp;if(S.draft&&S.draft.id===sp.id&&!S.dirty)S.draft=prepDraft(sp);S.cal.events={};render(true);
          toast(`„${p.name}” áthelyezve: ${fmtDay(patch.date)} – értesítést kapott: ${(r.sent||[]).join(', ')||'senki'}`);}catch(err){handleErr(err);}}
      else{syncCal(p.id);toast(`„${p.name}” áthelyezve: ${fmtDay(patch.date)}${fin.length?' – a stáb nem kapott e-mailt':''}`);}}
    catch(err){Object.assign(p,old);render(true);handleErr(err);}
    return;}
  if(g.kind==='g'){const m=S.cal.month;try{await call('moveCalEvent',{id:g.id,days});S.cal.events={};render(true);toast('Bejegyzés áthelyezve');}catch(err){handleErr(err);}}
  if(g.kind==='v'){const m=S.cal.month,L=S.cal.ev2[m]||[],ev=L.find(x=>x.id===g.id);if(!ev)return;const old={date:ev.date,endDate:ev.endDate};   // Vágói naptár: azonnal átkerül, a háttérben mentődik
    ev.date=sh(ev.date);if(ev.endDate)ev.endDate=sh(ev.endDate);render(true);
    try{await call('moveCalEvent',{id:g.id,days,cal:'vagoi'});calForceFresh();loadCalEvents(m);toast(`„${ev.title||'Bejegyzés'}” áthelyezve: ${fmtDay(ev.date)}`);}catch(err){Object.assign(ev,old);render(true);handleErr(err);}}});

/* Google-értékelések: műveletek (a panel a views-stab-naptar-beallitasok.js-ben) */
document.addEventListener('change',e=>{const t=e.target;if(!t||!t.dataset||!t.dataset.gbpmatch)return;const id=t.dataset.gbpmatch,cl=t.value;
  const r=(S.gbp&&S.gbp.reviews||[]).find(x=>x.id===id);if(r){r.client=cl;r.manual='1';}
  call('gbpMatch',{id,client:cl}).then(x=>{S.gbp=x;gbpRefresh();toast(cl?'Párosítva: '+(typeof gbpClLabel==='function'?gbpClLabel(cl):cl):'Párosítás törölve');}).catch(handleErr);});
Object.assign(ACT,{
  'gbp-secret':async b=>{const i=$('gbp-secret'),v=i&&i.value.trim();if(!v){toast('Másold be a titkos kulcsot.',true);return;}b.disabled=true;try{S.gbp=await call('gbpSecret',{secret:v});toast('Titkos kulcs elmentve ✓');gbpRefresh();}catch(e){b.disabled=false;handleErr(e);}},
  'perf-load':()=>{call('perfStats',{}).then(r=>{S.perfSrv=r||{ops:{}};render(true);},e=>handleErr(e));},
  'gbp-open':()=>{openModal('⭐ Google-értékelések',`<div id="gbp-modal" class="gbp">${gbpBody()}</div>`,{cancelLabel:'Bezárás',noDraft:true});const mb=document.querySelector('#modalRoot .mbox');if(mb)mb.classList.add('mbox-wide','mbox-scroll');if(typeof cmbAuto==='function')cmbAuto();if(S.gbp&&S.gbp.connected&&!(S._gbpAt&&Date.now()-S._gbpAt<10*60e3))gbpLoad(true,true);},   /* ha az elmúlt 10 percben (pl. induláskor) már frissült, megnyitáskor nem frissít újra */   // megnyitáskor magától frissít (csak új értékelésnél szól)
  'gbp-more':()=>{S._gbpAll=!S._gbpAll;gbpRefresh();},
  'gbp-sync':b=>{if(b)b.disabled=true;gbpLoad(true);},
  'gbp-connect':()=>{if(!(window.google&&google.accounts&&google.accounts.oauth2)){toast('A Google-belépés még töltődik – próbáld újra pár másodperc múlva.',true);return;}
    const cc=google.accounts.oauth2.initCodeClient({client_id:G_CLIENT,scope:'https://www.googleapis.com/auth/business.manage',ux_mode:'popup',login_hint:(S.me&&S.me.email)||'',
      callback:async r=>{if(!r||!r.code){if(r&&r.error)toast('A Google-engedélyezés megszakadt.',true);return;}toast('Összekötés…');
        try{await call('gbpConnect',{code:r.code});S._gbpL=0;gbpLoad(false);toast('A Google Cégprofil összekötve ✓');}catch(e){handleErr(e);}}});
    cc.requestCode();},
  'gbp-reply':b=>{const r=(S.gbp&&S.gbp.reviews||[]).find(x=>x.id===b.dataset.id);if(!r)return;
    openModal('Válasz: '+(r.author||'értékelés'),`<div class="fields"><div class="field full"><div class="gbp-r" style="margin:0">${gbpStars(r.stars)} <b>${esc(r.author||'')}</b>${r.text?`<div class="gbp-tx">${esc(r.text)}</div>`:''}</div></div>
      <div class="field full"><div style="display:flex;align-items:center;justify-content:space-between;gap:8px"><label for="m-gbpRep">Válaszunk (nyilvánosan megjelenik a Google-ben)</label>${r.reply?'<button type="button" class="lock-badge" id="gbp-replock" data-action="gbp-rep-unlock" aria-label="A válasz zárolva" data-tip="A közzétett válasz zárolva – kattints a módosításhoz">'+LOCK_SVG+'</button>':''}</div><textarea class="inp" id="m-gbpRep" name="rep" rows="5" maxlength="4000" data-tk="pl. Köszönjük szépen, öröm volt veletek dolgozni!"${r.reply?' readonly tabindex="-1"':''}>${esc(r.reply||'')}</textarea></div></div>`,
      {submitLabel:r.reply?'Válasz mentése':'Válasz közzététele',noDraft:true,left:r.reply?`<button type="button" class="btn danger small" data-action="gbp-rep-del" data-id="${esc(r.id)}" id="gbp-repdel" style="display:none">Válasz törlése</button>`:'',
       submit:async fd=>{const x0=$('m-gbpRep');if(x0&&x0.readOnly){toast('A válasz zárolva – kattints a lakatra a módosításhoz.');return;}const t=String(fd.get('rep')||'').trim();if(!t){toast('Írd be a választ.',true);return;}try{S.gbp=await call('gbpReply',{id:r.id,text:t});closeModal();toast('A válasz megjelent a Google-ben ✓');}catch(e){handleErr(e);}}});
    window.MODAL_BEFORE_CLOSE=()=>()=>{if(!$('mform'))ACT['gbp-open']();};
    setTimeout(()=>{const x=$('m-gbpRep');if(x){if(!x.readOnly)x.focus();if(typeof autoGrow==='function')autoGrow(x);}},60);},
  /* a már közzétett válasz zárolva: csak a lakat feloldása után módosítható vagy törölhető (Ervin, 2026-12-19) */
  'gbp-rep-unlock':b=>{const x=$('m-gbpRep');if(!x)return;x.readOnly=false;x.removeAttribute('tabindex');x.focus();try{x.setSelectionRange(x.value.length,x.value.length);}catch(e){}const d=$('gbp-repdel');if(d)d.style.display='';b.classList.add('open');b.innerHTML=UNLOCK_SVG;b.dataset.action='gbp-rep-relock';b.setAttribute('data-tip','Szerkeszthető – kattints a visszazáráshoz (a közzétett válasz marad)');b.setAttribute('aria-label','Visszazárás');},
  'gbp-rep-relock':b=>{const x=$('m-gbpRep');if(!x)return;x.value=x.defaultValue;x.readOnly=true;x.setAttribute('tabindex','-1');x.blur();const d=$('gbp-repdel');if(d)d.style.display='none';b.classList.remove('open');b.innerHTML=LOCK_SVG;b.dataset.action='gbp-rep-unlock';b.setAttribute('data-tip','A közzétett válasz zárolva – kattints a módosításhoz');b.setAttribute('aria-label','A válasz zárolva');},
  'gbp-rep-del':async b=>{if(!confirm('Törlöd a válaszunkat a Google-ről?'))return;try{S.gbp=await call('gbpReply',{id:b.dataset.id,text:''});closeModal();toast('A válasz törölve.');}catch(e){handleErr(e);}}
});

/* Kézi Google-értékelés kérés a videótábla „⭐ Értékelés” oszlopából: a levelet az ügyvezető / termelési vezető nézi át és küldi el */
ACT['rv-send']=b=>{const p=S.projects.find(x=>x.id===b.dataset.pid);if(!p)return;window._rvCo=p.client||'';const rem=b.dataset.rem==='1',first=String(p.contactName||'').trim().split(/\s+/).slice(-1)[0]||'',hi=first?'Kedves '+first+'!':'Kedves Ügyfelünk!';
  const txt=rem?hi+'\n\nNemrég kértünk tőled egy rövid Google-értékelést a(z) „'+(p.name||'projekt')+'” kapcsán. Tudom, hogy sok a dolgod – ha van egy perced, nagyon sokat segítene nekünk, ha leírnád néhány mondatban, mit csináltunk nálatok – az alábbi gombra kattintva.\n\nKöszönjük!'
    :hi+'\n\nKöszönjük, hogy minket választottatok! Ha elégedett voltál a munkánkkal, nagyon sokat segítene nekünk egy rövid Google-értékelés – egy perc az egész. Akár csak pár szóban leírhatod, mit csináltunk nálatok – az alábbi gombra kattintva.\n\nKöszönjük!';
  const subj=rem?'Emlékeztető: egy perc a(z) '+(p.name||'projekt')+' kapcsán':'Egy kérés a(z) '+(p.name||'projekt')+' kapcsán';
  openModal((rem?'⏰ Emlékeztető – ':'⭐ Értékelés kérése – ')+(p.name||''),`
    ${p.reviewAt&&!rem?`<p class="hint warn-txt" style="margin:0 0 8px">Ennél a projektnél már kértünk értékelést (${esc(fmtDay(String(p.reviewAt).slice(0,10)))}).</p>`:''}
    ${rem?`<p class="hint" style="margin:0 0 8px">Kérve: ${esc(fmtDay(String(p.reviewAt).slice(0,10)))}${p.reviewClick?' · megnyitotta: '+esc(fmtDay(String(p.reviewClick).slice(0,10))):' · a linket még nem nyitotta meg'}.</p>`:''}
    ${rvMailBox('rv',{toId:'m-rvTo',to:p.contactEmail,subjId:'m-rvSubj',subj})}
    <p class="hint" style="margin:6px 0 0">Kattints a levélbe és írd át – pontosan így kapja meg, alatta az aláírásoddal.</p>
    <textarea id="m-rvText" name="text" hidden data-no-keep maxlength="6000">${esc(txt)}</textarea>`,
    {submitLabel:rem?'⏰ Emlékeztető küldése':'✉️ Levél küldése',noDraft:true,submit:async fd=>{const to=String(fd.get('to')||'').trim();if(!to){toast('Add meg a címzettet.',true);return;}const text=String(fd.get('text')||'');
      try{const r=await call('reviewSend',{projectId:p.id,to,subject:String(fd.get('subject')||''),text,reminder:rem});if(rem)p.reviewRemAt=r.reviewAt;else p.reviewAt=r.reviewAt;{let M=p.reviewMail;if(typeof M==='string'){try{M=JSON.parse(M||'[]');}catch(e){M=[];}}M=(Array.isArray(M)?M:[]).concat([{at:r.reviewAt,by:(S.me&&S.me.name)||'',to,subject:String(fd.get('subject')||''),text,rem:rem?1:0}]);p.reviewMail=JSON.stringify(M);}closeModal();render(true);setTimeout(()=>{try{if(typeof bdRefresh==='function')bdRefresh();}catch(_){}},80);toast((rem?'Emlékeztető elküldve: ':'Elküldve: ')+to);   /* a videótábla (ha alatta volt) is frissüljön: „Értékelést kértünk” */}catch(e){handleErr(e);}}});
  rvMailWire('rv','m-rvText');};

ACT['co-pick']=b=>coPick(b);   /* azonnali cégkereső találata (actions-ablakok.js) */

/* ===== Értesítő a meghívott stábnak a zárolt adatok változásáról – mindig előnézettel, kézi küldéssel =====
   Feloldáskor elmentjük a projekt állapotát; visszazáráskor (az utolsó zár) vagy a projekt elhagyásakor a háttér összeveti a mostanival,
   és ha valakit érint, megmutatjuk a leveleket: elküldöd vagy nem. Magától semmi nem megy ki. */
function noticeSnapTake(pid){S.noticeSnap=S.noticeSnap||{};if(!S.noticeSnap[pid]){const p=projById(pid);if(p)S.noticeSnap[pid]=clone(p);}}
function noticeOpen(pid){const ks=['postEdit','fieldEdit','basicEdit'].some(k=>S[k]&&S[k][pid]);return ks||Object.keys(S.eqPersonEdit||{}).some(k=>k.indexOf(pid+'|')===0);}
function noticeMaybe(pid){const p=projById(pid);if(p&&crewPast(p))return;if(!noticeOpen(pid))noticeCheck(pid);}   // lezajlott rendezvény: utólag nem megy értesítő
async function noticeCheck(pid,next){const snap=S.noticeSnap&&S.noticeSnap[pid];const done=()=>{if(next)next();};if(!snap){done();return;}
  const clear=()=>{delete S.noticeSnap[pid];['postEdit','fieldEdit','basicEdit'].forEach(k=>{if(S[k])delete S[k][pid];});Object.keys(S.eqPersonEdit||{}).forEach(k=>{if(k.indexOf(pid+'|')===0)delete S.eqPersonEdit[k];});};
  try{if(S.dirty&&S.draft&&S.draft.id===pid&&!ro())saveDraft();await SAVE_Q;
    const args={projectId:pid,old:snap,taskLabels:Object.assign({},window.SLOT_LABEL||{})},r=await call('taskNoticePreview',args),M=(r&&r.messages)||[];
    if(!M.length){clear();done();return;}
    const pn=(projById(pid)||{}).name||'';
    openModal('📧 Értesítő a változásról – '+pn,`<p class="hint" style="margin:0 0 10px">A zárolt adatok változása ${M.length} meghívott szakembert érint. Nézd át a leveleket – csak akkor mennek ki, ha elküldöd.</p>
      ${M.map(m=>`<div class="nt-mail"><div class="nt-head"><div><span>Címzett:</span> <b>${esc(m.name||'')}</b> &lt;${esc(m.to)}&gt;</div><div><span>Tárgy:</span> <b>${esc(m.subject)}</b></div></div><div class="nt-body">${m.html}</div></div>`).join('')}`,
      {left:'<button type="button" class="btn ghost" data-action="nt-revert" title="A projekt visszaáll a feloldás előtti állapotra, értesítő nem megy ki">↩️ Változtatások elvetése</button><button type="button" class="btn ghost" data-action="nt-skip">Nem küldök értesítőt</button>',submitLabel:'✉️ '+(M.length>1?M.length+' értesítő':'Értesítő')+' küldése',cancelLabel:'Később',noDraft:true,
       submit:async()=>{try{const s2=await call('taskNoticeSend',args);clear();closeModal();toast('Elküldve: '+((s2&&s2.messages)||[]).map(m=>m.name||m.to).join(', '));render(true);done();}catch(e){handleErr(e);}}});
    {const mb=document.querySelector('#modalRoot .mbox');if(mb)mb.classList.add('mbox-wide');}
    S._ntSkip=()=>{clear();closeModal();toast('Értesítő nélkül – a változás mentve.');render(true);done();};
    S._ntRevert=()=>{if(!confirm('Elveted a feloldás óta tett változtatásokat? A projekt visszaáll a feloldás előtti állapotra, értesítő nem megy ki.'))return;
      const cur=projById(pid),rest=Object.assign(clone(snap),{updatedAt:cur?cur.updatedAt:snap.updatedAt});
      if(S.draft&&S.draft.id===pid){S.draft=prepDraft(rest);S.dirty=true;saveDraft();}
      else{const k=S.projects.findIndex(x=>x.id===pid);if(k>=0)S.projects[k]=rest;call('saveProject',Object.assign({},rest,{baseUpdatedAt:rest.updatedAt,mutationId:uuid(),deferCal:true})).catch(handleErr);}
      clear();closeModal();toast('A változtatások elvetve – visszaállt a feloldás előtti állapot.');render(true);done();};
  }catch(e){handleErr(e);done();}}
ACT['nt-skip']=()=>{if(S._ntSkip)S._ntSkip();};
ACT['nt-revert']=()=>{if(S._ntRevert)S._ntRevert();};

/* videó-ablak → projekt linkje: a projekt nyíljon meg (ne ugorjon vissza a projekt videótáblája) */
ACT['vv-proj-open']=b=>{const id=b.dataset.id;window.MODAL_BEFORE_CLOSE=null;window._clLane='';closeModal();{const mu=document.getElementById('modalUnder');if(mu)mu.innerHTML='';}
  if(S.projectId===id){if(S.tab!=='projektek')S.tab='projektek';render(true);scrollTo(0,0);return;}guard(()=>openProject(id));};

/* Értékelés kártya: részletek (kérés, címzett, megnyitás, emlékeztető, maga az értékelés) */
ACT['rv-skip']=async b=>{const p=projById(b.dataset.pid);if(!p)return;const prev=p.reviewRemAt;p.reviewRemAt='nemkell';render();
  try{await call('reviewSkip',{projectId:p.id});toast('Rendben – ennél a projektnél nem javaslunk emlékeztetőt.');}
  catch(e){p.reviewRemAt=prev;render();handleErr(e);}};
ACT['rv-detail']=b=>{const p=projById(b.dataset.pid);if(!p)return;const st=rvState(p)||(rvReview(p)?'reviewed':p.reviewClick?'click':p.reviewAt?'sent':'todo'),r=rvReview(p),d=x=>x?esc(String(x).slice(0,16).replace('T',' ')):'–';
  const row=(k,v)=>`<div class="rv-dt-r"><span class="muted">${k}</span><span>${v}</span></div>`;
  const html=`<div class="mbody rv-dt">${row('Állapot',{reviewed:'⭐ Értékelt a Google-ben',remind:'⏰ Emlékeztető javasolt',click:'👆 Megnyitotta az értékelést',sent:'✉️ Értékelést kértünk',todo:'Még nem kértünk értékelést'}[st]||'–')}${row('Ügyfél',esc(p.client||'–'))}${row('Kérve',d(p.reviewAt))}<div id="rv-dt-to">${p.reviewAt&&isAdmin()?row('Címzett','<span class="muted">betöltés…</span>'):''}</div>${row('Megnyitotta',d(p.reviewClick))}${row('Emlékeztető',p.reviewRemAt==='nemkell'?'nem kell':d(p.reviewRemAt))}
    ${(()=>{let M=p.reviewMail;if(typeof M==='string'){try{M=JSON.parse(M||'[]');}catch(e){M=[];}}M=Array.isArray(M)?M:[];return M.length?M.slice().reverse().map(m=>`<details class="rv-dt-mail"${M.length===1?' open':''}><summary>${m.rem?'⏰ Emlékeztető':'✉️ Kérő levél'} · ${d(m.at)} · ${esc(m.to||'')}</summary><div class="rv-dt-subj"><span class="muted">Tárgy:</span> ${esc(m.subject||'')}</div><div class="rv-dt-body">${esc(m.text||'')}</div></details>`).join(''):(p.reviewAt?'<div class="muted" style="font-size:13px;margin-top:6px">A kiküldött levél tartalma nincs elmentve.</div>':'');})()}
    ${r?`<div class="rv-dt-rv"><div><b${+r.stars===5?' class="rv-st5"':''}>${'★'.repeat(+r.stars||0)}</b> · ${esc(r.author||'')} · <span class="muted">${d(r.createdAt)}</span></div>${r.text?`<p>${esc(r.text)}</p>`:''}${r.reply?`<div class="rv-dt-rep"><span class="muted">A válaszunk:</span> ${esc(r.reply)}</div>`:'<div class="muted">Még nem válaszoltunk rá.</div>'}</div>`:''}</div>`;
  /* amíg nem értékelt, mindig újra kiküldhető (Ervin, 2026-12-18): először emlékeztetőként, ha már volt emlékeztető, az eredeti kérő levéllel */
  const reminded=!!p.reviewRemAt&&p.reviewRemAt!=='nemkell',again=['remind','sent','click'].includes(st),ok=!again?'Rendben':reminded?'✉️ Újraküldés':'⏰ Emlékeztető küldése';
  confirmLayer('⭐ Értékelés – '+(p.name||''),html,ok,(btn,layer)=>{layer.remove();if(ok!=='Rendben')ACT['rv-send']({dataset:{pid:p.id,rem:again&&!reminded?'1':''}});});
  if(p.reviewAt&&isAdmin())call('getLog').then(L=>{const box=$('rv-dt-to');if(!box)return;const to=[...new Set((L||[]).filter(x=>x.subject===p.name&&/Google-értékelés/.test(x.action||'')).map(x=>String(x.details||'')).filter(Boolean))];box.innerHTML=row('Címzett',to.length?esc(to.join(', ')):'<span class="muted">nem található a naplóban</span>');}).catch(()=>{const box=$('rv-dt-to');if(box)box.innerHTML='';});};

/* Lakatolt Alapadatok: kijelölhető, másolható, a linkek és a másolás gombok működnek – de semmi nem módosítható (nem „inert”, csak olvasható). */
(()=>{const IN=e=>e.target&&e.target.closest&&e.target.closest('[data-ro-lock]');const OK=t=>t.closest('a[href],[data-action*="copy"],[data-action="vcf"],.ph-copy,.em-copy,.cp-copy,.vcf-btn');   /* zárva is: telefonszám / e-mail másolása, névjegy (Ervin, 2026-12-12) */let lastT=0;
  const tip=()=>{const n=Date.now();if(n-lastT>2500){lastT=n;toast('🔒 Az Alapadatok zárva vannak – a lakattal oldhatod fel a módosításhoz.');}};
  const stop=e=>{e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();};
  ['click','mousedown','pointerdown','touchstart'].forEach(t=>document.addEventListener(t,e=>{const L=IN(e);if(!L)return;const x=e.target;if(OK(x))return;
    if(x.closest('button,select,[role="option"],[role="listbox"],[data-action],.cmb-btn')||x.matches('input[type="date"],input[type="time"],input[type="checkbox"],input[type="radio"]')){stop(e);if(t==='click')tip();}},true));
  ['beforeinput','paste','drop','cut'].forEach(t=>document.addEventListener(t,e=>{if(IN(e)){stop(e);tip();}},true));
  ['input','change'].forEach(t=>document.addEventListener(t,e=>{if(IN(e))stop(e);},true));
  document.addEventListener('keydown',e=>{if(!IN(e))return;const k=e.key;if((e.metaKey||e.ctrlKey)&&/^[ac]$/i.test(k))return;if(['Tab','Shift','Meta','Control','Alt','ArrowLeft','ArrowRight','Home','End','Escape'].includes(k))return;stop(e);if(k.length===1||k==='Backspace'||k==='Delete')tip();},true);
  ['focus','focusin'].forEach(t=>document.addEventListener(t,e=>{if(IN(e))e.stopImmediatePropagation();},true));   /* a keresőlisták (ügyfél, helyszín…) ne nyíljanak le */
})();

/* Google-értékelési link: másolás és QR-kód (pl. rendezvényen kitenni, névjegyre, e-mail aláírásba) */
ACT['rev-link-copy']=async()=>{try{await navigator.clipboard.writeText(REVIEW_URL);toast('✓ Az értékelési link a vágólapon: '+REVIEW_URL);}catch(e){prompt('Másold ki a linket:',REVIEW_URL);}};
/* Értékelési QR-kártya – az ügyfélnek mutatjuk (Ervin, 2026-11-28): logó, öt csillag, rövid kérés, nagy QR-kód; a letöltés és a Bezárás gomb Ervin kérésére kikerült (2026-12-01) */
ACT['rev-qr']=async()=>{let img='',qr=null;try{await loadQr();qr=qrcode(0,'M');qr.addData(REVIEW_URL);qr.make();img=qr.createDataURL(12,0);}catch(e){toast('A QR-kód most nem készíthető el.',true);return;}
  const ov=document.createElement('div');ov.className='rq-ov';ov.setAttribute('role','dialog');ov.setAttribute('aria-modal','true');ov.setAttribute('aria-label','Értékelési QR-kód');
  ov.innerHTML=`<div class="rq-wrap"><div class="rq-card"><img class="rq-logo" src="mail/lumos-motion-stacked.png?v=2" alt="Lumos Motion"><div class="rq-stars" aria-label="5 csillag">${[0,1,2,3,4].map(i=>`<span style="--i:${i}">★</span>`).join('')}</div>
    <h2 class="rq-t">Értékelj minket a Google-ben!</h2>
    <div class="rq-qr"><img src="${img}" alt="QR-kód: Google-értékelés"></div></div></div>`;   /* gombok nélkül: tisztán a kártya, az ügyfélnek mutatható; bezárás a kártyán kívülre koppintva vagy Esc-cel */
  const tc=document.querySelector('meta[name="theme-color"]'),tc0=tc&&tc.getAttribute('content');if(tc)tc.setAttribute('content','#15191f');   /* a telefon felső sávja is sötét a kártya mögött (Ervin: teljesen homályos háttér) */
  const close=()=>{ov.remove();if(tc&&tc0!=null)tc.setAttribute('content',tc0);document.removeEventListener('keydown',kd,true);},kd=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();}};
  ov.addEventListener('click',e=>{if(!e.target.closest('.rq-card'))close();});
  document.addEventListener('keydown',kd,true);document.body.appendChild(ov);rqBurst(ov);};
/* „Lepj meg” (Ervin, 2026-12-01): a csillagok felragyogása után kis csillagszórás a csillagok körül – a QR-kód mozdulatlan marad; csökkentett mozgásnál nincs */
function rqBurst(ov){try{if(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches)return;}catch(e){}
  setTimeout(()=>{const st=ov.querySelector('.rq-stars'),card=ov.querySelector('.rq-card');if(!st||!card||!ov.isConnected)return;const cr=card.getBoundingClientRect(),sr=st.getBoundingClientRect(),cx=sr.left-cr.left+sr.width/2,cy=sr.top-cr.top+sr.height/2;
    const C=['#ffd23f','#ffb400','#a8e063','#2fbf71','#fff3b0'];for(let i=0;i<22;i++){const p=document.createElement('i');p.className='rq-spark';p.textContent=i%3?'✦':'★';const a=Math.PI*2*i/22+Math.random()*.4,d=60+Math.random()*90;
      p.style.cssText=`left:${cx}px;top:${cy}px;color:${C[i%C.length]};--dx:${Math.cos(a)*d*1.4}px;--dy:${Math.sin(a)*d*.8-20}px;--r:${Math.round(Math.random()*360-180)}deg;font-size:${10+Math.random()*10}px;animation-delay:${Math.random()*120}ms`;card.appendChild(p);setTimeout(()=>p.remove(),1500);}},700);}

/* Értékelés-kérő levél: a szokásos levélnézet (Feladó / Címzett / Tárgy fejléc + a levél szerkeszthetően, formázva, alatta az aláírásod).
   A szerkesztett szöveg a rejtett „text” mezőbe kerül vissza; a háttér ugyanígy, az aláírással küldi ki. */
function rvMailBox(pre,o){return `<div class="cl-prev-box rv-mbox"><div class="inv-h pe-head mail-head rv-mhead"><div><span>Feladó:</span> ${esc((S.me&&S.me.name)||'')} · Lumos Motion &lt;${esc((S.me&&S.me.email)||'')}&gt;</div>
  <label class="rv-hf"><span>Címzett:</span><input class="inp" id="${o.toId}" name="to" type="email" maxlength="300" value="${esc(o.to||'')}"></label>
  <label class="rv-hf"><span>Tárgy:</span><input class="inp" id="${o.subjId}" name="subject" maxlength="200" value="${esc(o.subj||'')}"></label></div><div id="${pre}-pb"></div></div>`;}   /* címzett és tárgy a levél fejlécében szerkeszthető – nincs külön mező és ismétlés (Ervin, 2026-12-01) */
/* a levél szerkesztője: a közös formázó sáv (félkövér, dőlt, szín, lista…) – mint minden kiküldött levélnél (Ervin, 2026-12-10); alatta az aláírásod */
function rvMailBody(pre,taId){const box=$(pre+'-pb'),ta=$(taId);if(!box||!ta)return;
  if(!ta._rte&&typeof rteAttach==='function'){ta.hidden=false;if(!(ta.parentElement&&ta.parentElement.classList.contains('vv-cm-new'))){const w=document.createElement('div');w.className='vv-cm-new dl-ed';ta.parentNode.insertBefore(w,ta);w.appendChild(ta);}
    try{rteAttach(ta,{cls:'vv-rte'});}catch(e){console.warn('Formázó:',e);}
    const host=ta.parentElement;if(host&&box.previousElementSibling!==host&&host.nextElementSibling!==box)box.parentNode.insertBefore(host,box);}
  box.innerHTML='<div class="raw-prev">'+clBtnHtml('Google-értékelés írása')+'</div><div class="dl-sig rv-sig">'+(S._mySig||'<span style="color:#888">(az aláírásod)</span>')+'</div>';{const a=box.querySelector('[data-vbtn]');if(a)a.addEventListener('click',e=>{e.preventDefault();window.open(REVIEW_URL,'_blank','noopener');});}}   /* a levélben a link helyén egységes gomb (2026-12-13) */
function rvMailWire(pre,taId){rvMailBody(pre,taId);
  {const mb=document.querySelector('#modalRoot .mbox');if(mb)mb.classList.add('mbox-wide');}
  if(S._mySig==null)call('mySignature').then(r=>{S._mySig=(r&&r.html)||'';}).catch(()=>{S._mySig='';}).then(()=>rvMailBody(pre,taId));}

/* értékelés kérése e-mailben, projekt nélkül (Google-értékelések ablakból) */
ACT['rev-mail']=()=>{const txt='Kedves …!\n\nKöszönjük, hogy minket választottatok! Ha elégedett voltál a munkánkkal, nagyon sokat segítene nekünk egy rövid Google-értékelés – egy perc az egész. Akár csak pár szóban leírhatod, mit csináltunk nálatok – az alábbi gombra kattintva.\n\nKöszönjük!';
  window.MODAL_BEFORE_CLOSE=null;
  openModal('✉️ Értékelés kérése e-mailben',`${rvMailBox('rm',{toId:'m-rmTo',toPh:'Név, cég vagy e-mail – válassz ügyfelet vagy szereplőt',subjId:'m-rmSubj',subj:'Egy kérés: egy perc a Lumos Motionre'})}
    <p class="hint" style="margin:6px 0 0">Kattints a levélbe és írd át – így megy ki. A megszólítást („Kedves …!”) ne felejtsd el.</p>
    <textarea id="m-rmText" name="text" hidden data-no-keep maxlength="6000">${esc(txt)}</textarea>`,
    {submitLabel:'✉️ Levél küldése',noDraft:true,submit:async fd=>{const to=String(fd.get('to')||'').trim(),text=String(fd.get('text')||'');if(!to){toast('Add meg a címzettet.',true);const i=$('m-rmTo');if(i)i.focus();return;}
      if(/Kedves …!/.test(text)&&!confirm('A megszólítás még „Kedves …!” – így küldöd el?'))return;
      try{await call('reviewSend',{to,subject:String(fd.get('subject')||''),text});closeModal();toast('Elküldve: '+to);setTimeout(()=>{if(!$('mform'))ACT['gbp-open']();},50);}catch(e){handleErr(e);}}});
  rvMailWire('rm','m-rmText');const ti=$('m-rmTo');if(ti)ti.setAttribute('autocomplete','off');};

/* Projekt megnyitása új lapon (Ervin, 2026-11-28): jobb klikk a projektsoron → menü; Ctrl/⌘ + kattintás vagy középső gomb → azonnal új lap */
const projTabUrl=id=>{const p=projById(id);return location.origin+location.pathname+'#p='+(p?projSlug(p):id);};
ACT['proj-newtab']=b=>{window.open(projTabUrl(b.dataset.id),'_blank','noopener');};
document.addEventListener('contextmenu',e=>{const row=e.target.closest&&e.target.closest('.pt-row[data-action="open-project"][data-id]');if(!row||e.target.closest('a[href],input,textarea'))return;e.preventDefault();
  let m=$('calMenu');if(m)m.remove();m=document.createElement('div');m.id='calMenu';m.className='cal-menu';const id=row.dataset.id;
  m.innerHTML=`<button type="button" data-action="open-project" data-id="${esc(id)}">Projekt megnyitása</button><button type="button" data-action="proj-newtab" data-id="${esc(id)}">↗ Megnyitás új lapon</button>`;
  document.body.appendChild(m);m.style.left=Math.min(e.pageX,scrollX+innerWidth-220)+'px';m.style.top=e.pageY+'px';});
document.addEventListener('click',e=>{if(!(e.ctrlKey||e.metaKey))return;const row=e.target.closest&&e.target.closest('.pt-row[data-action="open-project"][data-id],.cal-chip[data-kind="p"]');if(!row)return;const inner=e.target.closest('button,a[href]');if(inner&&inner!==row)return;
  const id=row.dataset.id||row.dataset.tipid;if(!id)return;e.preventDefault();e.stopPropagation();window.open(projTabUrl(id),'_blank','noopener');},true);
document.addEventListener('auxclick',e=>{if(e.button!==1)return;const row=e.target.closest&&e.target.closest('.pt-row[data-action="open-project"][data-id],.cal-chip[data-kind="p"]');if(!row)return;const id=row.dataset.id||row.dataset.tipid;if(!id)return;e.preventDefault();window.open(projTabUrl(id),'_blank','noopener');});

/* Értékelés kérése: címzett választása az ügyfelek kapcsolattartói / képviselői és a szereplők (modell, statiszta) közül (Ervin, 2026-11-28).
   Választáskor a „Kedves …!” megszólítás is kitöltődik a keresztnévvel. */
let RM_ITEMS=[];
function rmPeople(co){const L=[],seen=new Set(),add=(name,email,sub,ic,own)=>{email=String(email||'').trim();if(!/^\S+@\S+\.\S+$/.test(email))return;const k=email.toLowerCase()+'|'+String(name||'').toLowerCase();if(seen.has(k))return;seen.add(k);L.push({name:String(name||'').trim(),email,sub,ic,own:!!own});};
  /* a projekt cégéhez kötött személyek: az ügyfélkartya kapcsolattartója és képviselője, valamint a cég többi projektjének kapcsolattartói */
  if(co){const cn=String(co).trim().toLowerCase();if(cn){(S.clients||[]).filter(c=>String(c.name||'').trim().toLowerCase()===cn).forEach(c=>{add(c.contactName||c.name,c.contactEmail,(c.name||'')+(c.contactName?' · kapcsolattartó':''),'🏢',1);if(c.repEmail)add(c.rep||c.name,c.repEmail,(c.name||'')+' · képviselő','🏢',1);});
    (S.projects||[]).filter(q=>String(q.client||'').trim().toLowerCase()===cn).forEach(q=>add(q.contactName,q.contactEmail,(q.client||'')+' · '+(q.name||'projekt'),'🏢',1));
    return L;}}   /* projekthez kért értékelésnél csak a projekt cégének kapcsolattartói jönnek fel, más cégeké / szereplőké nem (Ervin, 2026-12-02) */
  (S.clients||[]).forEach(c=>{add(c.contactName||c.name,c.contactEmail,(c.name||'')+(c.contactName?' · kapcsolattartó':''),'🏢');if(c.repEmail)add(c.rep||c.name,c.repEmail,(c.name||'')+' · képviselő','🏢');});
  (S.crew||[]).filter(c=>typeof isExtraCrew==='function'?isExtraCrew(c):(c.roles||[]).some(r=>/Szereplő|Statiszta/.test(r))).forEach(c=>add(c.name,c.email,'Szereplő / modell','🎭'));
  return L;}
function rmPick(el){const co=el.id==='m-rvTo'?window._rvCo:'',q=String(el.value||'').trim().toLowerCase(),nq=x=>String(x||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,''),Q=nq(q);
  RM_ITEMS=rmPeople(co).filter(p=>!Q||nq(p.name+' '+p.email+' '+p.sub).includes(Q)).sort((a,b)=>(a.own===b.own?0:a.own?-1:1)||(a.ic===b.ic?0:a.ic==='🏢'?-1:1)||a.name.localeCompare(b.name,'hu')).slice(0,14);
  if(!RM_ITEMS.length){pickClose();return;}
  pickShow(el,RM_ITEMS.map((p,i)=>`<button type="button" class="addr-item rm-item" data-rm="${i}"><b>${p.ic} ${esc(p.name||p.email)}</b><small>${esc(p.sub)} · ${esc(p.email)}</small></button>`).join(''));}
const RMID=e=>e.target.id==='m-rmTo'||e.target.id==='m-rvTo';
document.addEventListener('focusin',e=>{if(RMID(e))rmPick(e.target);});
document.addEventListener('input',e=>{if(RMID(e))rmPick(e.target);});
document.addEventListener('focusout',e=>{if(RMID(e))setTimeout(()=>{if(document.activeElement&&/^m-r[mv]To$/.test(document.activeElement.id))return;const b=$('hsBox');if(b&&b.querySelector('.rm-item'))pickClose();},150);});
document.addEventListener('keydown',e=>{if(RMID(e)&&e.key==='Escape'&&$('hsBox')){e.stopPropagation();pickClose();}},true);
document.addEventListener('mousedown',e=>{const it=e.target.closest&&e.target.closest('.rm-item');if(!it)return;e.preventDefault();e.stopPropagation();const p=RM_ITEMS[Number(it.dataset.rm)];pickClose();if(!p)return;
  const rv=!!$('m-rvTo'),ti=$(rv?'m-rvTo':'m-rmTo');if(ti){ti.value=p.email;ti.dispatchEvent(new Event('input',{bubbles:true}));pickClose();}
  const ta=$(rv?'m-rvText':'m-rmText'),fn=huFirst(p.name),re=rv?/Kedves [^!\n]*!/:/Kedves …!/;if(ta&&fn&&re.test(ta.value)){ta.value=ta.value.replace(re,'Kedves '+fn+'!');rvMailBody(rv?'rv':'rm',rv?'m-rvText':'m-rmText');}},true);

/* Szabadság (2026-11-30) – az ablakok a views-stab-naptar-beallitasok.js-ben */
ACT['cal-busy-chip']=()=>{};   /* a naptárban a foglalt-sáv kattintásra nem nyit ablakot (Ervin, 2026-12-01) – szerkesztés: a lakat */
ACT['timeoff-open']=b=>{const id=b&&b.dataset?b.dataset.id:'';const back=!!(b&&b.closest&&b.closest('#modalRoot')&&document.querySelector('#modalRoot .to-list'));if(back)modalStash();timeoffModal(id||'',back);};   /* a listából nyitva Mégse / × után a lista jön vissza */   // a listából közvetlenül nyílik (a bezárás + késleltetett nyitás eltüntette az új ablakot)
ACT['timeoff-del']=b=>{const id=b.dataset.id,rg=b.dataset.range;confirmLayer(rg?'Az egész bejegyzést törlöd?':'Törlöd ezt a bejegyzést?',rg?'<p style="margin:0">Ez a bejegyzés több napos (<b>'+esc(rg)+'</b>), az <b>összes napja</b> törlődik, a Google Naptárból is.</p><p class="muted" style="margin:8px 0 0">Ha csak egy napot szeretnél kivenni: a bejegyzésben kattints a napra a „Napok” naptárban, hogy kikerüljön, és nyomj Mentést.</p>':'<p style="margin:0">A Google Naptárból is kikerül.</p>','Törlés',()=>{   /* azonnal eltűnik (a háttér közben töröl – a naptárbejegyzés törlése lassú); hiba esetén visszakerül (Ervin, 2026-11-30) */
    const before=(S.timeoff||[]).slice(),fromList=b.dataset.from==='list';S.timeoff=before.filter(x=>x.id!==id);if(fromList)modalStashDrop();closeModal();render(true);if(fromList)setTimeout(timeoffListModal,60);toast('Bejegyzés törölve');
    call('timeoffDelete',{id}).then(r=>{if(r&&Array.isArray(r.timeoff)){S.timeoff=r.timeoff;render(true);}}).catch(e=>{S.timeoff=before;render(true);handleErr(e);toast('A törlés nem sikerült – a bejegyzés visszakerült.',true);});});};

/* Foglalt napok kijelölése a naptárban (🚫 gomb → koppintás a napokra → Tovább) – Ervin, 2026-11-30 */
/* Foglalt napok – „lakat” (Ervin, 2026-11-30): a 🚫 gombbal kinyitod → a napokra koppintva azonnal foglalt / szabad lesz
   (a változások rövid szünet után egyben mennek a háttérbe); újra a 🚫-re koppintva lezárod, és a naptár a szokásos módon működik.
   Mindenki a saját napjaira: a szakember (és a szakember-nézet), és a vezető is (Ervin, 2026-12-01: a „Ki mikor foglalt” lista helyett
   ő is maga jelölhesse a szabadnapjait). A vezetőnél, ha a fiókjához nincs munkatárs rendelve, az e-mail-cím / név alapján keressük meg. */
const busyMe=()=>{const me=S.me;if(!me)return '';if(me.viewAs&&me.viewAs.crewId)return me.viewAs.crewId;if(me.crewId)return me.crewId;if(ro())return '';
  const em=String(me.email||'').toLowerCase(),L=(S.crew||[]).filter(c=>!c.archived);
  return ((em&&L.find(c=>String(c.email||'').toLowerCase()===em))||(me.name&&L.find(c=>c.name===me.name))||{}).id||'';};
/* helyszíni beosztás ezen a napon (a vezető ezt nem engedi felülírni foglaltsággal) – a projekt neve, vagy '' */
const busySiteOn=day=>{const me=busyMe();if(!me||!ro())return '';   /* a vezetőt (ahogy a háttér sem) nem tiltjuk */const p=(S.projects||[]).find(p=>p.status!=='lemondva'&&!editOnly(p)&&(r=>r&&day>=r.start&&day<=r.end)(pr(p))&&onSiteIds(p).has(me));return p?p.name:'';};
const busyOwnOn=day=>{const me=busyMe();return me&&typeof timeoffMine==='function'?timeoffMine().filter(o=>o.crewId===me&&day>=o.from&&day<=(o.to||o.from)):[];};   /* a vezető mindenkiét látja – csak a sajátja számít */
let BUSY_T=null,BUSY_Q={add:new Set(),del:new Set()},BUSY_INF=null,BUSY_PEND=0;const BUSY_INFD=new Set(),BUSY_PK='busyq';
const busyRuns=L=>{const R=[];L.slice().sort().forEach(d=>{const r=R[R.length-1];if(r&&addDays(r.to,1)===d)r.to=d;else R.push({from:d,to:d});});return R;};
function busyLocalDel(day){S.timeoff=(S.timeoff||[]).flatMap(o=>{if(o.crewId!==busyMe()||day<o.from||day>(o.to||o.from))return [o];const rest=toDaysOf(o).filter(d=>d!==day);return busyRuns(rest).map((r,k)=>Object.assign({},o,{id:k?o.id+'~'+r.from:o.id,from:r.from,to:r.to,half:r.from===r.to?o.half:''}));});}
/* A még el nem küldött koppintások azonnal a „függő” listába kerülnek (localStorage): így minden beérkező adatra (egy korábbi mentés válasza,
   háttérfrissítés, oldalfrissítés) rávezetődnek – a kijelölt nap nem tűnik el a képernyőről, és oldalfrissítés / bezárás után is elmegy
   (Ervin, 2026-12-01: „kijelölöm a szabadnapokat, lezárom a lakatot, de egyes napok eltűnnek”). */
function busyQSave(){try{const add=[...BUSY_Q.add],del=[...BUSY_Q.del];pendSet(BUSY_PK,'timeoffDays',add.length||del.length?{add,del,crewId:busyMe()}:null);}catch(e){}}
/* egy nap foglaltra (mk=true) / szabadra állítása: a képernyőn azonnal, a küldendők közé nettósítva (oda-vissza koppintás = nincs teendő) */
function busySet(day,mk){if(mk){S.timeoff=(S.timeoff||[]).concat([{id:'tmp-'+day,crewId:busyMe(),crewName:'',from:day,to:day,half:'',kind:'egyeb',note:''}]);if(BUSY_Q.del.has(day))BUSY_Q.del.delete(day);else BUSY_Q.add.add(day);}
  else{busyLocalDel(day);if(BUSY_Q.add.has(day))BUSY_Q.add.delete(day);else BUSY_Q.del.add(day);}
  if(!BUSY_Q.at)BUSY_Q.at=Date.now();}   /* az első koppintás ideje: a nagyon régi (alvó lapon ragadt) módosítást a háttér elutasítja */
function busyAfterTap(){busyQSave();render(true);clearTimeout(BUSY_T);BUSY_T=setTimeout(busyFlush,800);}
/* Küldés: egyszerre egy mentés fut; ami közben jön, összegyűlik, és a futó mentés után EGY hívásban megy (régebben minden szünet külön hívás lett,
   a hívások sorban álltak, és a sor végén lévők a 2 perces „elavult” korlát miatt elvesztek). par: lap elrejtésekor / bezárásakor a maradék
   párhuzamosan is mehet, ha nincs közös napja a futó mentéssel (a sorrend így nem számít). */
function busyFlush(par){clearTimeout(BUSY_T);BUSY_T=null;
  if(!BUSY_Q.add.size&&!BUSY_Q.del.size)return BUSY_INF||Promise.resolve();
  if(BUSY_PEND>0&&!(par&&[...BUSY_Q.add,...BUSY_Q.del].every(d=>!BUSY_INFD.has(d))))return BUSY_INF||Promise.resolve();
  const add=[...BUSY_Q.add],del=[...BUSY_Q.del],age=Date.now()-(BUSY_Q.at||Date.now());BUSY_Q={add:new Set(),del:new Set()};
  return busySend(add,del,age,0);}
function busySend(add,del,age,retry){const all=add.concat(del);all.forEach(d=>BUSY_INFD.add(d));BUSY_PEND++;
  /* a küldött napok a hívás saját függő bejegyzésébe kerülnek (call), a „még nem küldött” bejegyzésben csak a maradék marad – egy lépésben, rés nélkül */
  const p=call('timeoffDays',{add,del,age,crewId:busyMe()});busyQSave();
  const q=p.then(r=>{
      if(r&&r.stale){toast('Ez a módosítás egy régóta nyitva hagyott, alvó lapról jött – nem mentettem. Jelöld újra a napokat.',true);try{load(true);}catch(_){}return;}
      /* önellenőrzés: a szerver tényleg azt tárolja-e, amit kértünk (a közben koppintott, még nem küldött napokat nem számítjuk) */
      const me=busyMe(),cov=new Set();(r&&r.timeoff||[]).filter(o=>o.crewId===me&&!String(o.id).startsWith('tmp-')).forEach(o=>toDaysOf(o).forEach(d=>cov.add(d)));
      const bl=new Set((r&&r.blockedDays)||[]),miss=add.filter(d=>!cov.has(d)&&!bl.has(d)&&!BUSY_Q.del.has(d)),left=del.filter(d=>cov.has(d)&&!BUSY_Q.add.has(d));
      if(r&&r.blocked&&r.blocked.length)toast('Helyszíni beosztás miatt nem lett foglalt: '+r.blocked.join(', '),true);
      if(r&&Array.isArray(r.timeoff)){S.timeoff=r.timeoff;render(true);}   /* a válaszra a még nem küldött koppintások már rá vannak vezetve (függő lista) */
      if(miss.length||left.length){
        if(!retry){miss.forEach(d=>{if(!BUSY_Q.del.has(d))BUSY_Q.add.add(d);});left.forEach(d=>{if(!BUSY_Q.add.has(d))BUSY_Q.del.add(d);});if(!BUSY_Q.at)BUSY_Q.at=Date.now();BUSY_Q.retry=1;busyQSave();try{pendPatchState();render(true);}catch(_){}}   /* önjavítás: egyszer újraküldjük */
        else{toast('Nem minden nap mentődött: '+miss.concat(left).sort().map(d=>d.slice(5).replace('-','.')+'.').join(', ')+' – frissítsd az oldalt, és nézd meg újra.',true);try{load(true);}catch(_){}}}
      else if(!S.cal.busyOn&&BUSY_PEND===1&&!BUSY_Q.add.size&&!BUSY_Q.del.size)toast('✓ Foglalt napok mentve');},
    e=>{handleErr(e);toast('A foglalt napok mentése nem sikerült – frissítsd az oldalt.',true);})
    .finally(()=>{BUSY_PEND--;all.forEach(d=>BUSY_INFD.delete(d));if(BUSY_INF===q)BUSY_INF=null;
      if(!BUSY_PEND&&!BUSY_T&&(BUSY_Q.add.size||BUSY_Q.del.size)){const rt=BUSY_Q.retry;delete BUSY_Q.retry;if(rt){const a2=[...BUSY_Q.add],d2=[...BUSY_Q.del],ag=Date.now()-(BUSY_Q.at||Date.now());BUSY_Q={add:new Set(),del:new Set()};busySend(a2,d2,ag,1);}else busyFlush();}});
  BUSY_INF=q;return q;}
/* amíg a mentés tart (vagy van még el nem küldött koppintás), az oldal elhagyása / frissítése előtt szólunk – a függő lista miatt akkor sem vész el */
window.addEventListener('beforeunload',e=>{if(BUSY_PEND>0||BUSY_T||BUSY_Q.add.size||BUSY_Q.del.size){try{busyFlush(true);}catch(_){}e.preventDefault();e.returnValue='';}});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'){try{busyFlush(true);}catch(_){}}});
ACT['cal-busy-mode']=()=>{if(!S.cal.busyOn&&!busyMe()){toast(S.me&&S.me.viewAs&&!S.me.viewAs.crewId?'Ebben a nézetben nincs saját naptár.':'A fiókodhoz nincs munkatárs rendelve (Stáb) – így nem tudok foglalt napot jelölni.',true);return;}
  if(S.cal.busyOn){S.cal.busyOn=false;busyFlush();render(true);toast(BUSY_PEND||BUSY_Q.add.size||BUSY_Q.del.size?'🔒 Lezárva – mentés…':'🔒 Lezárva');return;}
  S.cal.busyOn=true;render(true);toast('🔓 Koppints a napokra: foglalt / szabad. A 🔓 gombbal zárod le.');};
/* melyik napra koppintott: havi rácson a cella, idővonalon az oszlop (sáv, üres sor vagy a nap fejléce) – 2026-12-01 */
function busyDayAt(e){const t=e.target;if(!t||!t.closest)return '';const c=t.closest('.cal-grid .cal-day[data-day]');if(c)return c.dataset.day;
  const tr=t.closest('.tl-track[data-first]')||(t.closest('.tl-row')&&t.closest('.tl-row').querySelector('.tl-track[data-first]'));
  if(tr&&!t.closest('.tl-lbl')){const r=tr.getBoundingClientRect(),n=Number(tr.dataset.n)||0;if(!n||e.clientX<r.left||e.clientX>r.right)return '';return addDays(tr.dataset.first,Math.min(n-1,Math.floor((e.clientX-r.left)/r.width*n)));}
  /* idővonal: az üres részen (a sorok alatt) is – az oszlopot a vízszintes helyzet adja */
  if(S.cal.mode==='ido'&&!t.closest('.tl-lbl,.cal-toolbar,.busy-bar,button:not(.tl-bar),a,input,select,label')){const ft=document.querySelector('.tl-track[data-first]'),hd=document.querySelector('.tl-d');
    if(ft&&hd){const r=ft.getBoundingClientRect(),n=Number(ft.dataset.n)||0,top=hd.getBoundingClientRect().top;if(n&&e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=top&&t.closest('#view'))return addDays(ft.dataset.first,Math.min(n-1,Math.floor((e.clientX-r.left)/r.width*n)));}}
  const h=t.closest('.tl-d');if(h&&h.parentElement){const ft=document.querySelector('.tl-track[data-first]');if(!ft)return '';const i=[...h.parentElement.children].filter(x=>x.classList.contains('tl-d')).indexOf(h);return i>=0?addDays(ft.dataset.first,i):'';}
  return '';}
/* húzás (az idővonal lapozása / görgetése) nem jelöl ki napot – csak a helyben maradó koppintás / kattintás (Ervin, 2026-12-01) */
let BUSY_DOWN=null;document.addEventListener('pointerdown',e=>{BUSY_DOWN={x:e.clientX,y:e.clientY};},true);
const busyDragged=e=>!!BUSY_DOWN&&Math.hypot(e.clientX-BUSY_DOWN.x,e.clientY-BUSY_DOWN.y)>4;
document.addEventListener('click',e=>{if(!S.cal||!S.cal.busyOn||S.tab!=='naptar')return;if(Date.now()-(window.BUSY_SKIP||0)<500)return;if(busyDragged(e))return;const day=busyDayAt(e);if(!day)return;
  e.preventDefault();e.stopImmediatePropagation();if(day<todayISO()){toast('Múltbeli nap nem jelölhető.',true);return;}
  if(busyOwnOn(day).length)busySet(day,false);
  else if(busySiteOn(day)){toast('Erre a napra helyszíni munkára vagy beosztva ('+busySiteOn(day)+') – nem jelölhető foglaltnak. Ha mégsem tudsz menni, szólj a projektvezetőnek.',true);return;}
  else busySet(day,true);
  busyAfterTap();},true);
window.addEventListener('pagehide',()=>{try{busyFlush(true);}catch(e){}});
/* Lakat nyitva: hosszan nyomva tartva (érintés / toll) csoportos kijelölés – a nyomva tartott naptól az ujj alatti napig; felengedéskor az összes nap
   foglalt lesz (ha a kezdőnap szabad volt), vagy szabad (ha foglalt volt). Egérrel a kattintás marad (Ervin, 2026-12-01). */
(()=>{let st=null,tm=0,skip=0;const cells=()=>[...document.querySelectorAll('.cal-grid .cal-day[data-day]')];
  const rng=(a,b)=>{if(a>b)[a,b]=[b,a];const L=[];for(let d=a;d<=b&&L.length<120;d=addDays(d,1))L.push(d);return L;};
  const paint=()=>{const L=st&&st.on?new Set(rng(st.a,st.b)):new Set();cells().forEach(c=>c.classList.toggle('to-sel',L.has(c.dataset.day)));};
  const cellAt=(x,y)=>{const el=document.elementFromPoint(x,y);return el&&el.closest?el.closest('.cal-grid .cal-day[data-day]'):null;};
  const stop=()=>{clearTimeout(tm);st=null;document.documentElement.classList.remove('to-selecting');paint();};
  document.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'||!S.cal||!S.cal.busyOn||S.tab!=='naptar')return;const d=e.target.closest&&e.target.closest('.cal-grid .cal-day[data-day]');if(!d)return;
    stop();st={a:d.dataset.day,b:d.dataset.day,on:false,x:e.clientX,y:e.clientY,id:e.pointerId};
    tm=setTimeout(()=>{if(!st)return;st.on=true;st.mode=busyOwnOn(st.a).length?'free':'busy';document.documentElement.classList.add('to-selecting');try{navigator.vibrate&&navigator.vibrate(15);}catch(_){}paint();},380);},true);
  document.addEventListener('pointermove',e=>{if(!st)return;if(!st.on){if(Math.abs(e.clientX-st.x)>10||Math.abs(e.clientY-st.y)>10)stop();return;}   /* mozgás a hosszú nyomás előtt = görgetés, nem kijelölés */
    const d=cellAt(e.clientX,e.clientY);if(d&&d.dataset.day!==st.b){st.b=d.dataset.day;paint();}},true);
  document.addEventListener('touchmove',e=>{if(st&&st.on&&e.cancelable)e.preventDefault();},{passive:false,capture:true});
  document.addEventListener('contextmenu',e=>{if(st&&st.on)e.preventDefault();},true);
  const end=e=>{if(!st)return;const s=st;stop();if(!s.on)return;skip=window.BUSY_SKIP=Date.now();const T=todayISO(),L=rng(s.a,s.b).filter(d=>d>=T);
    if(!L.length){toast('Múltbeli nap nem jelölhető.',true);return;}
    L.forEach(day=>{const has=busyOwnOn(day).length>0;
      if(s.mode==='free'&&has)busySet(day,false);
      else if(s.mode==='busy'&&!has&&!busySiteOn(day))busySet(day,true);});
    busyAfterTap();};
  document.addEventListener('pointerup',end,true);document.addEventListener('pointercancel',stop,true);
  document.addEventListener('click',e=>{if(Date.now()-skip<500&&e.target.closest&&e.target.closest('.cal-grid')){e.stopImmediatePropagation();e.preventDefault();}},true);
})();
