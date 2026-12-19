'use strict';
/* ===== Események ===== */
/* Elfogadott meghívás: a munkatárs a projekten marad, törléskor tájékoztató ablak nyílik. */
/* Elfogadott meghívású szakember szerepkörének levétele: egy szerepkör → megerősítés + automatikus e-mail neki;
   az utolsó szerepkör (lekerül a projektről) → a Megrendelő lemondása (keretszerződés 2.7.: 7 napon belül a díj 50%-a jár) */
const posArt_=w=>/^[aáeéiíoóöőuúüű]/i.test(String(w||'').trim())?'az':'a';
function rolesOfCrew_(d,id){return [d.lead===id?'Projektvezető':''].concat((d.crew||[]).filter(a=>a.crewId===id).map(a=>a.role)).filter((x,i,l)=>x&&l.indexOf(x)===i);}
/* kiküldés előtti levél-előnézet (ugyanaz a levél, ami kimegy): fejléc + a levél a saját keretében */
function mailPrevShow(box,r){if(!box)return;if(!r){box.innerHTML='';return;}
  box.innerHTML=`<div class="inv-prev"><div class="inv-h"><div><span>Címzett:</span> ${esc(r.to||'')}${r.noMail?' <b style="color:var(--bad)">– nincs e-mail-címe, nem kap levelet</b>':''}</div><div><span>Tárgy:</span> <b>${esc(r.subject||'')}</b></div></div></div>`;
  const f=document.createElement('iframe');f.className='mail-frame';f.style.minHeight='220px';f.title='A kiküldendő levél';f.setAttribute('sandbox','allow-same-origin');f.srcdoc='<!DOCTYPE html><meta charset="utf-8"><body style="margin:0;padding:12px;font-family:Arial,sans-serif">'+String(r.html||'')+'</body>';
  f.onload=()=>{try{f.style.height=Math.min(520,f.contentDocument.body.scrollHeight+30)+'px';}catch(e){}};box.querySelector('.inv-prev').appendChild(f);}
async function posPrevLoad(args){const box=$('posPrev');if(!box)return;box.innerHTML='<p class="hint">Előnézet betöltése…</p>';try{const r=await call('crewPosNotify',Object.assign({},args,{preview:1}));if($('posPrev')===box)mailPrevShow(box,r);}catch(e){box.innerHTML='<p class="hint">Az előnézet most nem tölthető be.</p>';}}
function acceptedPosGate_(id,removed,proceed){const d=S.draft,iv=d&&d.invites&&d.invites[id];
  if(!iv||iv.st!=='yes'||iv.via==='self'){proceed();return;}
  const c=crewById(id),name=c&&c.name||'A munkatárs',first=huFirst(name)||name,all=rolesOfCrew_(d,id),kept=all.filter(r=>!removed.includes(r)),lc=a=>a.map(r=>String(r).toLowerCase()),rmT=lc(removed).join(' és ');
  window._posSilent=()=>{closeModal();proceed();if(S.dirty)saveDraft();toast('Levéve – értesítés nélkül');};
  if(kept.length){const line=`Módosult a beosztásod: ${posArt_(rmT)} ${rmT} szerepkör lekerült, ${posArt_(lc(kept)[0])} ${lc(kept).join(' és ')} marad.`;
    openModal('Szerepkör levétele',`<p style="margin:0 0 10px"><b>${esc(name)}</b> már elfogadta a meghívást. Ha leveszed ${posArt_(rmT)} <b>${esc(rmT)}</b> szerepkört, erről ezt az automatikus e-mailt kapja:</p><div id="posPrev"></div>`,
      {submitLabel:'Levétel és értesítés',cancelLabel:'Mégse',noDraft:true,left:'<button type="button" class="btn" data-action="pos-silent">Levétel értesítés nélkül</button>',submit:async()=>{closeModal();proceed();if(S.dirty)saveDraft();try{await call('crewPosNotify',{projectId:d.id,crewId:id,removed,kept});toast(first+' e-mailt kapott a módosításról');}catch(e){handleErr(e);}}});posPrevLoad({projectId:d.id,crewId:id,removed,kept});return;}
  window._posSilent=()=>{closeModal();proceed();if(S.dirty)saveDraft();toast('Levéve – értesítés nélkül');};
  const busy=(S.projects||[]).find(q=>q.id!==d.id&&q.status!=='lemondva'&&validISO(d.date)&&(q.date===d.date||(q.eventDays||[]).includes(d.date))&&(q.lead===id||(q.crew||[]).some(a=>a.crewId===id)));   /* aznap máshol dolgozik → nem esik el munkától */
  const days=validISO(d.date)?diffDays(todayISO(),d.date):99,f=(d.fees||[]).find(x=>x.crewId===id),fee=f?num(f.amount):0,late=days>=0&&days<=7,half=Math.round(fee/2);
  openModal('⚠️ Lekerül a projektről',`<p style="margin:0 0 10px"><b>${esc(name)}</b> már elfogadta a meghívást. Ha leveszed az utolsó szerepkörét is, lekerül a projektről – ez a mi részünkről a projekt lemondásának számít.</p>
    <div class="banner${late?' warn':''}" style="margin:0 0 10px"><p>${late?`A projekt <b>${days?days+' nap múlva':'ma'}</b> kezdődik. A keretszerződés 2.7. pontja szerint ilyenkor <b>a díja 50%-a${fee?' ('+huf(half)+', nettó)':''} kártalanításként jár neki</b> – ezt mi fizetjük neki, nem büntetés.${fee?`<label style="display:flex;gap:8px;align-items:center;margin-top:8px;font-weight:600"><input type="checkbox" name="lateFee"${busy?'':' checked'}> Kifizetjük neki a ${huf(half)} lemondási díjat (a projekt költségei közé kerül)</label>${busy?`<span class="hint" style="display:block;margin-top:4px">Aznap másik projekten dolgozik (${esc(busy.name||'')}) – nem esik el munkától, ezért alapból nem fizetjük.</span>`:''}`:''}`:`A projekt ${days} nap múlva kezdődik – 7 napnál korábbi lemondásnál nem jár lemondási díj.`}</p></div>
    <p class="hint" style="margin:0 0 4px">${esc(first)} ezt a levelet kapja:</p><div id="posPrev"></div>`,
    {submitLabel:'Levétel és értesítés',danger:true,cancelLabel:'Mégse',noDraft:true,left:'<button type="button" class="btn" data-action="pos-silent">Levétel értesítés nélkül</button>',submit:async fd=>{const pay=late&&half&&!!(fd&&fd.get('lateFee'));closeModal();proceed();
      if(pay)setDraft({fees:(S.draft.fees||[]).concat([{kind:'fixed',name:name+' – lemondási díj (keretszerződés 2.7.)',amount:half,rent:''}])});
      if(S.dirty)saveDraft();try{await call('crewPosNotify',{projectId:d.id,crewId:id,removed:all,kept:[],all:true,fee:pay?half:0});toast(first+' e-mailt kapott – lekerült a projektről');}catch(e){handleErr(e);}}});
  {const pa=()=>({projectId:d.id,crewId:id,removed:all,kept:[],all:true,fee:late&&half&&document.querySelector('#modalRoot input[name=lateFee]:checked')?half:0});posPrevLoad(pa());
    const cb=document.querySelector('#modalRoot input[name=lateFee]');if(cb)cb.addEventListener('change',()=>posPrevLoad(pa()));}   /* a pipa átállításakor a levél is frissül (díjjal / díj nélkül) */}
function crewAcceptedLock_(id) {
  const d=S.draft, iv=d&&d.invites&&d.invites[id];
  if (!iv||iv.st!=='yes'||iv.via==='self') return false;   /* saját beosztás: szabadon módosítható */
  const c=crewById(id), name=c&&c.name||'A munkatárs';
  openModal('🔒 Elfogadott meghívás',
    '<p style="margin:0"><b>'+esc(name)+'</b> már elfogadta a projektmeghívást. A beosztása rögzített, a projekten marad.</p>',
    {cancelLabel:'Rendben'});
  return true;
}
/* A meghívó e-mailben lévő Válaszolok link ismételt megnyitása: korábbi döntés megjelenítése. */
function inviteAlreadyModal_(status, projectName) {
  const yes=status==='yes';
  openModal('✉️ Már megválaszoltad',
    '<p style="margin:0 0 10px">Ezt a meghívást <b>már megválaszoltad</b>.</p>'+
    (projectName?'<p style="margin:0 0 10px"><b>'+esc(projectName)+'</b></p>':'')+
    '<p style="margin:0">Korábbi válaszod: <strong style="color:'+(yes?'#1f7a44':'#a33')+'">'+
    (yes?'✓ Elfogadtad':'✗ Nem vállalod')+'</strong>.</p>',
    {cancelLabel:'Rendben'});
}
/* A kiküldött nyersanyag-levél megjelenítése: fejléc (címzett, tárgy, idő), a levél törzse olvasható bekezdésekben, felsorolással, kattintható linkekkel; az aláírás halványabban */
function rawMailView(m){const d=new Date(m.at),ok=!isNaN(d),when=ok?d.toLocaleString('hu-HU',{year:'numeric',month:'long',day:'numeric',weekday:'short',hour:'2-digit',minute:'2-digit'}):String(m.at||'');
  const link=t=>t.replace(/(https?:\/\/[^\s<]+)/g,'<a href="$1" target="_blank" rel="noopener">$1</a>').replace(/([\w.+-]+@[\w-]+\.[\w.-]+)/g,'<a href="mailto:$1">$1</a>');
  const txt=String(m.text||'').replace(/\r/g,'').trim(),si=txt.search(/\n\s*(Üdvözlettel|Köszönettel|Üdv)[,!]?\s*\n/),body=si>=0?txt.slice(0,si):txt,sig=si>=0?txt.slice(si).trim():'';
  const paras=body.split(/\n{2,}/).map(pq=>{const L=pq.split('\n');if(L.every(l=>/^\s*[–•\-*]\s+/.test(l)))return '<ul class="rm-ul">'+L.map(l=>'<li>'+link(esc(l.replace(/^\s*[–•\-*]\s+/,'')))+'</li>').join('')+'</ul>';
    const head=L.length>1&&L.slice(1).every(l=>/^\s*[–•\-*]\s+/.test(l))?L[0]:null;if(head)return '<p class="rm-p">'+link(esc(head))+'</p><ul class="rm-ul">'+L.slice(1).map(l=>'<li>'+link(esc(l.replace(/^\s*[–•\-*]\s+/,'')))+'</li>').join('')+'</ul>';
    return '<p class="rm-p">'+L.map(l=>link(esc(l))).join('<br>')+'</p>';}).join('');
  const sigH=m.sigHtml?'<div class="rm-sightml">'+m.sigHtml+'</div>':sig?'<div class="rm-sig">'+sig.split(/\n{2,}/).map(pq=>'<p>'+pq.split('\n').map(l=>link(esc(l))).join('<br>')+'</p>').join('')+'</div>':'';
  return `<div class="rm-wrap"><div class="rm-head"><div class="rm-subj">${esc(m.subject||'')}</div><div class="rm-meta"><span><b>Címzett:</b> ${esc((m.to||[]).join(', '))}</span><span><b>Elküldve:</b> ${esc(when)}</span></div></div><div class="rm-body">${paras}${sigH}</div></div>`;}
const ACT={
  'mail-toggle':b=>{const on=!S.mailOn;const go=async()=>{b.disabled=true;try{const r=await call('setMail',{on});S.mailOn=r.mailOn;if(r.mailCats)S.mailCats=r.mailCats;render(true);toast(on?'E-mail értesítések bekapcsolva':'E-mailek szüneteltetve – senki nem kap e-mailt');}catch(e){handleErr(e);b.disabled=false;}};
    if(on)confirmModal('E-mailek bekapcsolása','Ettől kezdve a lent bepipált értesítések kimennek (a többi típus kikapcsolva marad).','Bekapcsolás',go);else go();},
  tab:b=>guard(()=>{S.finErr='';const fp=b.dataset.focus&&S.draft&&pr(S.draft);S.cal.focus=fp||null;if(fp)S.cal.month=fp.start.slice(0,7);S.tab=b.dataset.tab;S.projectId=null;S._fromTab='';S.draft=null;closeModal();
    /* azonnali visszajelzés: a fül már átvált és a régi tartalom elhalványul, a (nagy, pl. naptár) nézet a következő képkockában rajzolódik ki – nincs „beragadt” kattintás (Ervin, 2026-12-19) */
    const go=()=>{render(true);scrollTo(0,0);if(S.tab==='projektek')revJump();};if(typeof motionTabPress==='function'&&motionTabPress(b))requestAnimationFrame(()=>setTimeout(go,0));else go();}),
  home:(b,e)=>{if(e)e.preventDefault();if(!S.me)return;guard(()=>{S.tab='projektek';S.projectId=null;S.draft=null;render(true);scrollTo(0,0);});},
  'open-project':b=>{const id=b.dataset.id;if(S.projectId===id){closeModal();return;}guard(()=>openProject(id));},
  'np-file-del':b=>{NP_FILES.splice(Number(b.dataset.i),1);npFilesShow();},
  'extra-file-del':b=>{if(!S.draft||!isAdmin())return;const l=(S.draft.extras||[]).map(x=>Object.assign({},x)),i=Number(b.dataset.i);if(!l[i])return;l[i].fileUrl='';l[i].fileName='';setDraft({extras:l});render(true);toast('Csatolmány levéve (a fájl a Drive-ban megmarad)');},
  'extra-add':b=>{if(!S.draft||!isAdmin())return;setDraft({extras:[...(S.draft.extras||[]),Object.assign({id:uuid().slice(0,8),name:'',amount:0},b&&b.dataset&&b.dataset.le?{kind:'le'}:b&&b.dataset&&b.dataset.tov?{kind:'tov'}:b&&b.dataset&&b.dataset.sajat?{kind:'sajat'}:{})]});setTimeout(()=>{const l=document.querySelectorAll('[data-extra-name]');if(l.length)l[l.length-1].focus();},30);},
  'org-add':()=>{if(!S.draft||!isAdmin()||orgOf(S.draft))return;setDraft({extras:[...(S.draft.extras||[]),{id:uuid().slice(0,8),name:'',amount:10000,kind:'org',clientId:''}]});},
  'extra-del':b=>{if(!S.draft||!isAdmin())return;const l=(S.draft.extras||[]).slice();l.splice(Number(b.dataset.i),1);setDraft({extras:l});},
  back:()=>guard(()=>{S.projectId=null;S.draft=null;const ft=S._fromTab,fy=S._fromY||0;S._fromTab='';if(ft)S.tab=ft;render(true);scrollTo(0,ft?fy:0);}),
  reload:()=>load(),
  pf:b=>{S.pf.status=b.dataset.v;render(true);},
  'crew-prio':b=>{S.cf.prio=b.dataset.v;render(true);},
  'cal-first':()=>{if(S.cal.mode!=='ido')return;const w=document.querySelector('.tl-wrap'),b=w&&w.querySelector('.tl-cm');if(!b)return;   // az idővonalon a kiválasztott hónap 1. napjára ugrik
    const lw=(w.querySelector('.tl-lbl')||{}).offsetWidth||0,cw=(w.scrollWidth-lw)/Number(b.dataset.n);w.scrollTo({left:Math.max(0,diffDays(b.dataset.first,S.cal.month+'-01')*cw),behavior:'smooth'});},
  'cal-kind':b=>{S.cal.kind=b.dataset.v||'';try{localStorage.setItem('lpm_cal_kind',S.cal.kind);}catch(e){}render(true);},
  'cal-mode':b=>{S.cal.mode=b.dataset.v;if(S.cal.busyOn&&typeof calOffBtn==='function'&&!calOffBtn()&&ACT['cal-busy-mode'])ACT['cal-busy-mode']();   /* a lakat gombja nem látszik ebben a nézetben: lezárjuk (mentés) */if(S.cal.mode==='ido'){S.cal.month=todayISO().slice(0,7);S.cal.sel=todayISO();S.cal.tlPos=null;S.cal.tlKeep=null;}try{localStorage.setItem('lpm_cal_mode2',S.cal.mode);}catch(e){}render(true);},
  'crew-view':b=>{S.cf.view=b.dataset.v;try{localStorage.setItem('lumos_pm_crewview',S.cf.view);}catch(e){}render(true);},
  'new-project':()=>{if(!ro())guard(newProjectModal);},
  'np-draft':b=>npDraft(b),
  'crew-co-lookup':async b=>{const t=$('m-tax'),co=$('m-company');const v=String((t&&t.value)||'').replace(/\D/g,'');if(v.length<8){toast('Írd be az adószámot (legalább az első 8 számjegyét), és abból betöltöm a cég nevét.',true);if(t)t.focus();return;}
    b.disabled=true;try{const r=await call('lookupTaxpayer',{tax:v});if(co&&r.name)co.value=r.name;toast('Cégnév betöltve: '+(r.name||''));}catch(e){handleErr(e);}finally{b.disabled=false;}},
  'msel':b=>{const w=b.closest('.msel'),pop=w.querySelector('.msel-pop'),open=pop.hidden;document.querySelectorAll('.msel-pop').forEach(x=>{x.hidden=true;});pop.hidden=!open;w.classList.toggle('open',open);if(open){pop.scrollTop=0;const q=pop.querySelector('.msel-q');if(q){q.value='';pop.querySelectorAll('label').forEach(l=>{l.hidden=false;});const ad=pop.querySelector('.msel-add');if(ad)ad.hidden=true;setTimeout(()=>{q.focus({preventScroll:true});pop.scrollTop=0;},0);}}},
  'new-crew':()=>crewModal(S.tab==='ertekesitok'?{roles:['Értékesítő'],_new:true}:S.tab==='statisztak'?{roles:['Szereplő'],_new:true}:null),
  'edit-crew':b=>{const c=crewById(b.dataset.id);if(c){crewModal(c);if(b.dataset.focus)setTimeout(()=>{const x=$(b.dataset.focus);if(x)x.scrollIntoView({block:'center'});},60);}},
  'crew-doc-up':b=>{const fi=$('cdoc-file');if(fi)fi.click();},
  'crew-doc-open':async b=>{const d=(S.crewDocs||[]).find(x=>x.id===b.dataset.id);
    if(d&&/^[\w-]{20,}$/.test(d.fileId||'')){window.open('https://drive.google.com/file/d/'+encodeURIComponent(d.fileId)+'/view','_blank','noopener');return;}   /* azonnal: a Drive saját előnézete (nem kell megvárni, amíg a szerver letölti és átküldi a fájlt) */
    const w=window.open('about:blank','_blank');if(w)try{w.document.title=(d&&d.title)||'Dokumentum';w.document.body.innerHTML='<p style="font:16px system-ui;padding:24px;color:#555">Dokumentum betöltése…</p>';}catch(e){}
    try{const r=await call('crewDocGet',{id:b.dataset.id});const bin=atob(r.b64),u8=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u8[i]=bin.charCodeAt(i);
      const url=URL.createObjectURL(new Blob([u8],{type:r.mime||'application/pdf'}));
      if(w&&/pdf|image/.test(r.mime||'')){w.location.href=url;}else{if(w)w.close();const a=document.createElement('a');a.href=url;a.download=r.name||'szerzodes';document.body.appendChild(a);a.click();a.remove();}
      setTimeout(()=>URL.revokeObjectURL(url),120000);}catch(e){if(w)w.close();handleErr(e);}},
  'crew-doc-ren':b=>{const d=(S.crewDocs||[]).find(x=>x.id===b.dataset.id);if(!d)return;
    confirmLayer('Dokumentum átnevezése',`<div style="margin:0 16px"><input class="inp" id="cdoc-ren" maxlength="120" value="${esc(d.title||'')}" autocomplete="off" aria-label="Új név"></div>`,'Mentés',async()=>{const v=(($('cdoc-ren')||{}).value||'').trim();if(!v)return;
      try{const r=await call('crewDocRename',{id:d.id,title:v});S.crewDocs=r.crewDocs||[];const c=crewById(d.crewId),sec=$('cdoc');if(sec&&c)sec.outerHTML=crewDocSection(c);const l=$('modalRoot').querySelector('.cf-layer');if(l)l.remove();toast('Átnevezve');}catch(e){handleErr(e);}});
    setTimeout(()=>{const i=$('cdoc-ren');if(i){i.focus();i.select();i.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();const ok=document.querySelector('.cf-layer [data-cf=ok]');if(ok)ok.click();}});}},30);},
  'crew-doc-del':b=>{const d=(S.crewDocs||[]).find(x=>x.id===b.dataset.id);if(!d)return;
    confirmLayer('Dokumentum törlése',`<p style="margin:0 16px">Biztosan törlöd: <b>${esc(d.title||'Szerződés')}</b>? A fájl a Drive kukájába kerül (30 napig visszaállítható).</p>`,'Törlés',async()=>{try{const r=await call('crewDocDelete',{id:d.id});S.crewDocs=r.crewDocs||[];const c=crewById(d.crewId),sec=$('cdoc');if(sec&&c)sec.outerHTML=crewDocSection(c);const l=$('modalRoot').querySelector('.cf-layer');if(l)l.remove();toast('Dokumentum törölve');}catch(e){handleErr(e);}});},
  'new-item':()=>itemModal(null),
  'edit-item':b=>{const i=itemById(b.dataset.id);if(i)itemModal(i);},
  'new-user':()=>userModal(null),
  'crew-docs-gmail':async b=>{if(b.disabled)return;const t0=b.textContent;b.disabled=true;b.textContent='⏳ Keresés a levelek között…';
    try{const r=await call('crewDocsImport',{dry:true});const L=r.plan||[];
      const sk=(r.skipped||[]).length?`<p class="hint" style="margin:10px 16px 0">Nem találtam aláírt szerződést: ${esc(r.skipped.join(', '))}</p>`:'';
      if(!L.length){openModal('📥 Szerződések a Gmailből',`<p style="margin:0 0 6px">Nincs új, aláírt szerződés a levelek között azoknál, akiknél még nincs feltöltve.</p>${sk}`,{cancelLabel:'Bezárás'});return;}
      openModal('📥 Szerződések a Gmailből',`<p style="margin:0 0 10px">Ezeket találtam – pipáld ki, amelyeket feltöltsek (bizalmas mappába kerülnek, csak te látod):</p>
        <div class="alist">${L.map((x,i)=>`<label class="toggle" style="display:flex;gap:10px;align-items:flex-start;margin:6px 0"><input type="checkbox" name="pick" value="${i}" checked><span class="tl"><b>${esc(x.crew)}</b> – ${esc(x.title)} <span class="muted">· ${esc(x.date.replace(/-/g,'.'))}. · ${esc(x.name)} (${x.kb} KB)${x.byCrew?' · tőle érkezett':''}</span></span></label>`).join('')}</div>${sk}`,
        {submitLabel:'Feltöltés',submit:async fd=>{const pick=fd.getAll('pick').map(Number);if(!pick.length){toast('Nincs kijelölve semmi.',true);return;}
          const ids=[...new Set(pick.map(i=>L[i].crewId))];const want=new Set(pick.map(i=>L[i].crewId+'|'+L[i].title));
          try{const r2=await call('crewDocsImport',{crewIds:ids,only:[...want]});S.crewDocs=r2.crewDocs||S.crewDocs;closeModal();render(true);toast((r2.plan||[]).length+' szerződés feltöltve');}catch(e){handleErr(e);}}});}
    catch(e){handleErr(e);}finally{b.disabled=false;b.innerHTML=t0;}},
  'crew-comm':async b=>{const cid=b.dataset.id;if(!S.users)await loadSettings();const u=(S.users||[]).find(x=>x.crewId===cid);if(u){userModal(u);return;}
    userModal(null);const set=(id,v)=>{const e=$(id);if(e){e.value=v;e.dispatchEvent(new Event('change',{bubbles:true}));const ci=e.parentElement&&e.parentElement.querySelector('input.cmb-in,input');if(ci&&e.selectedOptions[0]&&ci!==e)ci.value=e.selectedOptions[0].textContent;}};set('m-crewId',cid);set('m-role','sales');},
  'toggle-user':async b=>{const dis=b.dataset.dis==='1';const u=(S.users||[]).find(x=>x.id===b.dataset.id);if(!u)return;
    const go=async()=>{try{S.users=await call('setUserDisabled',{id:u.id,disabled:dis});refreshLog();render(true);toast(dis?u.name+' letiltva – nem tud belépni':u.name+' újra beléphet');}catch(e){handleErr(e);}};
    if(dis)confirmModal('Letiltás',`${u.name} nem tud többé belépni, és minden eszközön azonnal kilép. Később újra engedélyezheted.`,'Letiltás',()=>{closeModal();go();});else go();},
  'edit-user':b=>{const u=(S.users||[]).find(x=>x.id===b.dataset.id);if(u)userModal(u);},
  'reload-log':async()=>{try{S.log=await call('getLog');render(true);}catch(e){handleErr(e);}},
  'del-crew':b=>arm(b,async()=>{try{const old=S.crew.find(c=>c.id===b.dataset.id);const dr=await call('deleteCrew',{id:b.dataset.id});if(dr&&dr.deleted===false){S.crew=S.crew.filter(c=>c.id!==b.dataset.id);closeModal();await load(true);toast('Ez a munkatárs a szerveren már nem volt meg – frissítettem a listát.',true);return;}if(old)entRec('crew','munkatárs törlése: '+old.name,old.id,clone(old),null);S.crew=S.crew.filter(c=>c.id!==b.dataset.id);closeModal();await load(true);toast('Munkatárs törölve');}catch(e){handleErr(e);}}),
  'del-item':b=>arm(b,async()=>{try{const old=S.inventory.find(i=>i.id===b.dataset.id);await call('deleteItem',{id:b.dataset.id});if(old)entRec('item','eszköz törlése: '+old.name,old.id,clone(old),null);S.inventory=S.inventory.filter(i=>i.id!==b.dataset.id);closeModal();await load(true);toast('Eszköz törölve');}catch(e){handleErr(e);}}),
  'del-user':b=>arm(b,async()=>{try{S.users=await call('deleteUser',{id:b.dataset.id});refreshLog();closeModal();render(true);toast('Felhasználó törölve');}catch(e){handleErr(e);}}),
  'modal-close':()=>{window._mdUserClose=1;closeModal(true);},
  'modal-bg':()=>{},   // mellékattintásra nem zárul be (a tartalom megmarad)
  'modal-cancel':()=>{const k=MD_KEY;MD_KEY='';mdClear(k);window._mdUserClose=1;closeModal(true);},
  save:()=>saveChecked(),
  'discard':()=>{histPush();discardDraft();render(true);toast('Módosítások elvetve');},
  'tpl-clear':()=>{const q=$('m-tplQ'),h=$('m-tplId'),x=document.querySelector('.tpl-clear');if(q)q.value='';if(h)h.value='';if(x)x.hidden=true;if(q)q.focus();},
  'db-ping':async b=>{b.disabled=true;try{const r=await call('dbPing');S.dbInfo={mode:r.mode,ok:true,fallback:r.fallback||null,lastBackup:r.lastBackup||'',msg:`Kapcsolat rendben · ${r.tables} tábla az adatbázisban · lekérdezés ${r.queryMs} ms`};render(true);}catch(e){handleErr(e);S.dbInfo={mode:(S.dbInfo||{}).mode||'sheet',msg:'Hiba: '+errText(e)};render(true);}},
  'db-backup':async b=>{b.disabled=true;b.textContent='Mentés…';try{const r=await call('dbBackup');S.dbInfo=Object.assign({},S.dbInfo,{msg:'Biztonsági mentés kész: '+r.at});render(true);toast('A táblázat frissítve');}catch(e){handleErr(e);b.disabled=false;}},
  'db-mode':b=>{const mode=b.dataset.mode;confirmModal(mode==='neon'?'Átköltöztetés a Neon adatbázisba':'Vissza a Google-táblázatra',mode==='neon'?'Az összes adat átkerül a Neon adatbázisba, és az app ettől kezdve onnan dolgozik. Az átköltöztetés alatt (kb. 1 perc) ne mentsen senki.':'A Neon adatbázis friss tartalma visszakerül a Google-táblázatba, és az app újra onnan dolgozik.',mode==='neon'?'Átköltöztetés':'Visszaállás',async()=>{toast('Folyamatban…');try{const r=await call('dbSetMode',{mode,migrate:mode==='neon'});S.dbInfo={mode:r.mode,msg:r.migrated?'Átköltöztetve: '+Object.entries(r.migrated.copied||{}).map(([k,v])=>k+' '+v).join(' · '):'Átkapcsolva'};render(true);toast(mode==='neon'?'Az app mostantól a Neon adatbázist használja':'Az app újra a Google-táblázatot használja');}catch(e){handleErr(e);}});},
  'merge-theirs':()=>{if(MERGE_THEIRS){const f=MERGE_THEIRS;MERGE_THEIRS=null;f();}},
  'guard-discard':()=>{const g=GUARD_NEXT;GUARD_NEXT=null;closeModal();discardDraft();if(g)g.fn();},
  'budget-request':()=>budgetRequestModal(),
  'link-add':b=>{const w=b.closest('.links-field');if(!w)return;const rows=w.querySelector('.link-rows');if(rows.querySelectorAll('input').length>=LINKS_MAX)return;
    rows.insertAdjacentHTML('beforeend',linkRowHtml(b.dataset.name,''));const ins=rows.querySelectorAll('input');ins[ins.length-1].focus();if(ins.length>=LINKS_MAX)b.hidden=true;},
  'link-del':b=>{const w=b.closest('.links-field');b.closest('.link-row').remove();if(w){const a=w.querySelector('.link-add');if(a)a.hidden=false;}},
  'pay-adj-row':b=>{S.adjNewRow=b.dataset.month;render(true);},
  'pay-adj':b=>{const cid=b.dataset.cid,m=b.dataset.month,c=crewById(cid),x=b.dataset.id?(S.payAdjust||[]).find(y=>y.id===b.dataset.id):null,v=x?num(x.amount):0;
    const noteOnly=!!x&&(S.paySent||[]).some(y=>y.crewId===cid&&String(y.month)===m);   // kiküldött díjösszesítő után a termelési vezető csak a megjegyzést írhatja át
    openModal('± Korrekció – '+(c?c.name:'')+' · '+F_YM.format(toDate(m+'-01')),`<p class="hint" style="margin:0 0 10px">Extra levonás vagy hozzáadás erre a hónapra.</p>
      <div class="fields"><div class="field"><label>Típus</label><div class="rolepick"><label><input type="radio" name="sign" value="-"${v<0?' checked':''}> − Levonás</label><label><input type="radio" name="sign" value="+"${v>=0?' checked':''}> + Hozzáadás</label></div></div>
      ${moneyField('adjAmt','Összeg (nettó)',v?Math.abs(v):'',{steps:false,ph:'pl. 20 000'})}
      <div class="field full"><label for="m-adjNote">Megjegyzés</label><input class="inp" id="m-adjNote" name="note" maxlength="300" value="${esc(x?x.note:'')}"></div>
      ${noteOnly?`<div class="field full"><p class="hint" style="margin:0">🔒 A díjösszesítő már kiment – ${isAdmin()?'az összeg már nem módosítható.':'az összeg módosítását jelezd az ügyvezetőnek.'}</p></div>`:''}</div>`,
      {submitLabel:'Mentés',left:x&&(!noteOnly||isAdmin())?`<button type="button" class="btn danger small" data-action="pay-adj-del" data-id="${esc(x.id)}">Törlés</button>`:'',submit:async fd=>{const a=noteOnly?Math.abs(v):(moneyVal(fd.get('adjAmt'))||0),amount=noteOnly?v:(fd.get('sign')==='-'?-a:a),note=String(fd.get('note')||'').trim();if(a&&note.length<3){toast('Írd be röviden, miért jár a korrekció.',true);$('m-adjNote').focus();return;}
        try{S.payAdjust=await call('savePayAdjust',{id:x?x.id:'',crewId:cid,month:m,amount,note});S.adjNewRow='';closeModal();render(true);toast(amount?'Korrekció mentve':'Korrekció törölve');}catch(e){handleErr(e);}}});if(noteOnly)setTimeout(()=>{document.querySelectorAll('#mform [name=sign],#mform [name=adjAmt]').forEach(e=>{e.disabled=true;});},0);},
  'pay-adj-del':b=>{const x=(S.payAdjust||[]).find(y=>y.id===b.dataset.id);if(!x)return;const c=crewById(x.crewId),sent=(S.paySent||[]).some(y=>y.crewId===x.crewId&&String(y.month)===String(x.month));
    confirmModal('Korrekció törlése',`${c?c.name+' · ':''}${F_YM.format(toDate(x.month+'-01'))}: ${num(x.amount)>0?'+':'−'}${ftFmt(Math.abs(num(x.amount)))} (nettó)${x.note?' – „'+x.note+'”':''} végleg törlődik.${sent?' A díjösszesítő már kiment, ezt a változást a szakembernek külön jelezd.':''}`,'Törlés',async()=>{
      try{S.payAdjust=await call('savePayAdjust',{id:x.id,crewId:x.crewId,month:String(x.month),del:true});S.adjNewRow='';render(true);toast('Korrekció törölve');}catch(e){handleErr(e);}});},
  'pay-mail':b=>payMailModal(b.dataset.month,b.dataset.cid||''),
  'nav-sync':async b=>{b.disabled=true;const t0=b.innerHTML;b.innerHTML=b.dataset.cid?'⏳':'⏳<span class="mlg"> NAV lekérdezés…</span><span class="msm"> NAV</span>';
    try{const one=b.dataset.cid||'',r=await call('navSync',{month:b.dataset.month,crewId:one||undefined});S.payStatus=r.payStatus||S.payStatus;render(true);
      if(one){const nm=(crewById(one)||{}).name||'';const f=r.found[0];
        toast(r.missingTax&&r.missingTax.length?`${nm}: hiányzik az adószám (Munkatársak → szerkesztés).`:f?`${nm}: ${f.number} · nettó ${ftFmt(f.net)}${f.match?' – egyezik':' – ⚠️ eltér a díjösszesítőtől ('+ftFmt(f.expected)+')'}`:`${nm}: a NAV-ban nincs ehhez a hónaphoz tartozó számlája.`,!f);return;}
      const cl=(r.cleared||[]).length?` · sztornózva: ${r.cleared.map(x=>x.name+' ('+x.number+')').join(', ')} – a párosítás törölve`:'';const msg=(r.found.length?`NAV: ${r.found.length} számla párosítva – ${r.found.map(x=>x.name+(x.match?'':' (⚠️ eltérő összeg)')).join(', ')}`:(cl?'NAV:':'NAV: nincs új, párosítható számla.'))+cl;
      toast(msg+(r.missingTax&&r.missingTax.length?` · Adószám hiányzik: ${r.missingTax.join(', ')}`:''),!!(r.missingTax&&r.missingTax.length));}
    catch(e){handleErr(e);b.disabled=false;b.textContent=t0;}},
  'pay-st-bulk':async b=>{const on=!!b.dataset.on,f=b.dataset.f,m=b.dataset.month,st=c=>(S.payStatus||[]).find(x=>x.crewId===c&&String(x.month)===m)||{};
    const ids=b.dataset.ids.split(',').filter(c=>c&&!!st(c)[f+'At']!==on&&!(f==='paid'&&c===ceoPayCid()));   // az ügyvezető bére automatikusan kifizetettif(!ids.length){toast(on?'Már mindenkinél be van pipálva.':'Senkinél nincs bepipálva.');return;}
    b.disabled=true;try{S.payStatus=await call('setPayStatus',{month:m,crewIds:ids,field:f,on});render(true);toast(`${f==='paid'?'Számla fizetve':'Számlát kiállította'}: ${on?'bepipálva':'visszavonva'} – ${ids.length} fő`);}catch(e){b.disabled=false;handleErr(e);}},
  'pm-all':b=>{const on=b.dataset.on==='1';document.querySelectorAll('#modalRoot input[name=pm]:not(:disabled)').forEach(x=>{x.checked=on;});},
  'invite-prev':async()=>{const box=$('invPrev');if(!box)return;{const f=$('mform'),g=$('m-gk');if(f&&f.dataset.gk==='bad'){box.innerHTML='';if(g){g.hidden=false;g.classList.remove('gk-shake');void g.offsetWidth;g.classList.add('gk-shake');}return;}}   /* hibás címre nincs előnézet sem */const c=crewById(($('m-crewId')||{}).value),email=(($('m-email')||{}).value||'').trim();
    box.innerHTML='<p class="hint">Előnézet betöltése…</p>';{const mb=document.querySelector('#modalRoot .mbox');if(mb)mb.classList.add('mbox-wide');}
    try{const r=await call('invitePreview',{name:c?c.name:'',email});
      box.innerHTML=`<div class="inv-prev"><div class="inv-h"><div><span>Feladó:</span> ${esc(r.from)}</div><div><span>Címzett:</span> ${esc(email||'(még nincs megadva)')}</div><div><span>Tárgy:</span> <b>${esc(r.subject)}</b></div><small class="hint">Kattints a levélbe, és írd át, ami kell – ez a változat megy ki. Ha másik munkatársat választasz, nyisd meg újra az előnézetet.</small></div></div>`;
      S._invEdit='';const f=document.createElement('iframe');f.className='mail-frame';f.style.minHeight='260px';f.title='Meghívó előnézet (szerkeszthető)';
      f.srcdoc='<!doctype html><html><head><meta charset="utf-8"><style>body{margin:14px;background:#fff}body:focus{outline:none}</style></head><body contenteditable="true" spellcheck="true">'+r.html+'</body></html>';
      const fit=()=>{try{f.style.height=ifrH(f)+'px';}catch(_){}};
      f.addEventListener('load',()=>{const d=f.contentDocument;if(!d)return;noNav(d);fit();setTimeout(fit,300);d.addEventListener('input',()=>{S._invEdit=d.body.innerHTML;fit();});});
      box.querySelector('.inv-prev').appendChild(f);}
    catch(e){box.innerHTML=`<p class="hint bad-txt">${esc(errText(e))}</p>`;}},
  'pay-mail-prev':b=>payPreview(b.dataset.month,b.dataset.cid,false),
  'pay-sent-view':async b=>{const box=$('payPrev');if(!box)return;const c=crewById(b.dataset.cid);box.innerHTML='<p class="hint">A kiküldött levél betöltése…</p>';
    try{const r=await call('paySentHtml',{month:b.dataset.month,crewId:b.dataset.cid});
      box.innerHTML=`<div class="pe-bar"><div><b>Kiküldött levél – ${esc(c?c.name:'')}</b><small>${esc('Kiküldve: '+r.sentAt+(r.sentBy?' · '+r.sentBy:'')+(r.email?' · '+r.email:''))}${r.subject?' · Tárgy: '+esc(r.subject):''}</small></div></div>`;
      if(!r.html){box.insertAdjacentHTML('beforeend','<p class="hint">Ennek a levélnek a szövegét még nem mentettük el (a funkció előtt ment ki). Az „Előnézet” a mostani adatokkal mutatja.</p>');return;}
      const f=document.createElement('iframe');f.className='mail-frame';f.title='Kiküldött díjösszesítő';f.setAttribute('sandbox','allow-same-origin');
      f.srcdoc='<!doctype html><html><head><meta charset="utf-8"><style>body{margin:16px;background:#fff}</style></head><body>'+r.html+'</body></html>';
      f.addEventListener('load',()=>{try{f.style.height=ifrH(f)+'px';}catch(_){}});box.appendChild(f);setTimeout(()=>f.scrollIntoView({block:'start',behavior:'smooth'}),50);}
    catch(e){box.innerHTML=`<p class="hint bad-txt">${esc(errText(e))}</p>`;}},
  'pay-mail-reset':b=>{const k=b.dataset.month+'|'+b.dataset.cid;if(S._payEdit)delete S._payEdit[k];payEditMark();payPreview(b.dataset.month,b.dataset.cid,true);},
  'eqdd':b=>{const wrap=b.parentElement,open=wrap.querySelector('.eqdd-pop');document.querySelectorAll('.eqdd-pop').forEach(x=>x.remove());if(open)return;
    const sel=$(b.dataset.for);if(!sel)return;const id=esc(sel.id);
    const it=o=>`<button type="button" class="eqdd-it" data-action="eqdd-pick" data-for="${id}" data-v="${esc(o.value)}"${o.disabled?' disabled':''}>${esc(o.textContent)}</button>`;
    const html=[...sel.querySelectorAll('optgroup')].map(g=>{const os=[...g.querySelectorAll('option')];if(g.label.startsWith('➕'))return `<div class="eqdd-more">${os.map(it).join('')}</div>`;
      const free=os.filter(o=>!o.disabled).length;return `<details class="eqdd-cat"><summary><span>${esc(g.label)}</span><small>${free}/${os.length} szabad</small></summary>${os.map(it).join('')}</details>`;}).join('');
    const pop=document.createElement('div');pop.className='eqdd-pop';pop.innerHTML=html||'<p class="hint">Nincs eszköz a leltárban.</p>';wrap.appendChild(pop);},
  'eqdd-pick':b=>{const sel=$(b.dataset.for);document.querySelectorAll('.eqdd-pop').forEach(x=>x.remove());if(!sel)return;sel.value=b.dataset.v;sel.dispatchEvent(new Event('change',{bubbles:true}));},
  'mnav-pick':b=>{const sel=$(b.dataset.for);if(!sel||sel.value===b.dataset.m)return;sel.value=b.dataset.m;sel.dispatchEvent(new Event('input',{bubbles:true}));if(sel.isConnected)sel.dispatchEvent(new Event('change',{bubbles:true}));},
  'mnav':b=>{const sel=$(b.dataset.for);if(!sel)return;const i=sel.selectedIndex+Number(b.dataset.d);if(i<0||i>=sel.options.length)return;sel.selectedIndex=i;sel.dispatchEvent(new Event('input',{bubbles:true}));if(sel.isConnected)sel.dispatchEvent(new Event('change',{bubbles:true}));},
  'pay-step':b=>{const sel=$('pay-month');if(!sel)return;const i=sel.selectedIndex+Number(b.dataset.d);if(i<0||i>=sel.options.length)return;setMonthAll(sel.options[i].value);render(true);},
  'budget-approve':b=>budgetDecision(b.dataset.id,true),
  'budget-reject':b=>budgetDecision(b.dataset.id,false),
  stage:b=>{const d=S.draft;if(!d||ro())return;if(projClosed(d)){toast('A projekt lezárva – feloldás a cím melletti lakattal.',true);return;}
    {const ids=STAGES.map(s=>s.id),ci=ids.indexOf(d.status||'tervezes'),ti=ids.indexOf(b.dataset.v);if(b.dataset.v==='tervezes'&&siteBackOk(d)){autoSiteStep._done=d.id;setDraft({status:'tervezes',prevStatus:'helyszin',siteOk:'',siteReport:'',stepsDone:String(d.stepsDone||'').split(',').filter(x=>x&&x!=='tervezes'&&x!=='helyszin').join(',')});setTimeout(()=>{if(S.dirty)saveDraft();},0);toast('Visszakerült a Tervezésre. Innen az app magától nem lépteti tovább: ha minden kész, húzd át a Helyszíni munkára.');return;}   /* még meg nem történt helyszíni munka: visszaléphet */
      if(d.status!=='lemondva'&&ti>=0&&ti<ci&&!projUnlocked(d)){toast('Egy elért lépésről nem lehet visszalépni.',true);return;}}   // csak előre
    const v=b.dataset.v,go=()=>{
      if((v==='leadva'||(v==='jovahagyas'&&!S.draft.deliveryLink))&&needsDelivery(S.draft)){deliveryModal('leadva');return;}   // a „Videók leadva” lépés megszűnt: a jóváhagyásra várás előtt kérjük a linket   // videók leadása: az Átadás ablak, utána „jóváhagyásra vár”
      if(v==='atadva'&&needsDelivery(S.draft)&&!(videoStagesOn()&&S.draft.deliveryLink)){deliveryModal();return;}   // ha a leadáskor még nem rögzítették, itt kérjük a linket
      if(v==='atadva'&&S.draft.t_kepkeveres&&!needsDelivery(S.draft)&&!/^https:\/\//i.test(S.draft.deliveryLink||'')){streamLinkModal(go);return;}   // streamnél is kell a videó linkje a lezáráshoz
      if(S.draft.status===v)return;
      setDraft({...(v==='tervezes'?{siteOk:'',siteReport:''}:{}),status:v,deliveredAt:v==='atadva'?(S.draft.deliveredAt||todayISO()):'',leadvaAt:['leadva','jovahagyas','atadva'].includes(v)?(S.draft.leadvaAt||(v==='atadva'?'':todayISO())):'',stepsDone:ticksUpTo(S.draft,v)});
      if(v==='atadva'){if(typeof unlockMark==='function')unlockMark(S.draft.id,null);confetti();setTimeout(()=>{if(S.dirty)saveDraft();},0);}};   // „Kész”: ünneplés és azonnali mentés   // lezáráskor ünneplünk (mentés a Mentés gombbal)
    if([...POST_STAGES,'atadva'].includes(v)&&siteFuture(d)){toast(siteFutureMsg(d),true);return;}
    if(['helyszin',...POST_STAGES,'atadva'].includes(v)&&!d.lead){toast('Előbb jelöld ki a projektvezetőt – minden projekthez kötelező.',true);const e=$('add-crew-role');if(e){FOLD.crew=true;const dd=e.closest('details');if(dd)dd.open=true;e.value='Projektvezető';e.dispatchEvent(new Event('change',{bubbles:true}));setTimeout(()=>{const e2=$('add-crew-role');if(e2){e2.scrollIntoView({block:'center',behavior:'smooth'});const pp=$('add-crew-person');if(pp)setTimeout(()=>pp.focus(),300);}},50);}return;}
    if(['helyszin',...POST_STAGES,'atadva'].includes(v)&&d.status!==v&&reqBlock())return;
    if(['helyszin',...POST_STAGES,'atadva'].includes(v)&&['egyeztetes','tervezes',''].includes(d.status||'')&&invBlock(d))return;   // helyszíni munkára csak akkor, ha mindenki elfogadta a meghívást
    if(crewFinalOn()&&['helyszin',...POST_STAGES,'atadva'].includes(v)&&['egyeztetes','tervezes',''].includes(d.status||'')&&crewFinalState(d)!=='ok'&&!finalSkipped(d)){
      crewFinalPopup(d,()=>ACT.stage({dataset:{v}}));return;}
    const closing=v==='atadva'&&d.status!=='atadva'&&!needsDelivery(d);   // „Kész”: lezáró ablak díjcsökkentéssel
    if(closing&&S._siteJust===d.id){S._siteJust=null;go();return;}   /* a beszámolót épp most adta meg (Helyszíni munka → Kész): ne kérdezzük meg még egyszer */
    if(closing||(v!=='helyszin'&&d.status!==v&&!d.siteOk&&!editOnly(d))){siteModal(go,closing);return;}   // a helyszíni beszámoló csak a Helyszíni munka kipipálásakor jön fel; a „Kész” lezárásnál a díjcsökkentés miatt   // előbb a helyszíni beszámoló
    go();},
  'site-report':()=>siteModal(null),
  'raw-mail-card':async b=>{const p=projById(b.dataset.pid);if(!p||ro())return;try{const m=await call('rawMailGet',{projectId:p.id});if(!m){rawMailModal(null,p);return;}
    if(m.manual||m.missing){const txt=m.manual?`A nyersanyagot ${m.by?esc(m.by)+' ':''}kézzel jelölte feltöltöttnek${m.at?' ('+esc(dshort(m.at.slice(0,10))||'')+')':''} – a vágó erről nem kapott e-mailt.`:'Ehhez a projekthez nem találtam kiküldött „Nyersanyag feltöltve” levelet – valószínűleg kézzel lett kipipálva, vagy egy kolléga saját postafiókjából ment ki.';
      openModal('Nyersanyag-értesítő',`<p>${txt}</p><p class="hint">Ha a vágónak még nem szóltál, innen elküldheted most.</p>`,{cancelLabel:'Bezárás',submitLabel:'✉️ E-mail küldése a vágónak',noDraft:true,submit:async()=>{setTimeout(()=>rawMailModal(null,p),0);}});return;}openModal('Kiküldött e-mail',rawMailView(m),{cancelLabel:'Bezárás'});}catch(e){handleErr(e);}},
  'step-done':b=>{const d=S.draft;if(!d||ro()||d.status==='atadva')return;const v=b.dataset.v,set=new Set(String(d.stepsDone||'').split(',').filter(Boolean)),on=!set.has(v);
    if(!on){toast('A kipipált lépés nem vonható vissza.',true);return;}
    const ORD=['tervezes','helyszin','utomunka','jovahagyas'],ix=ORD.indexOf(v);
    const apply=()=>{const s2=new Set(String(S.draft.stepsDone||'').split(',').filter(Boolean));
      if(on)ORD.slice(0,ix+1).forEach(x=>s2.add(x));else ORD.slice(ix).forEach(x=>s2.delete(x));   // előtte lévők is kipipálódnak, utána lévők visszavonódnak
      setDraft({stepsDone:ORD.filter(x=>s2.has(x)).join(',')});
      if(on){const cur=S.draft.status||'tervezes',ids=[...document.querySelectorAll('.stages .stage[data-v]')].map(x=>x.dataset.v),i=ids.indexOf(v);   // kipipált lépés → a következő lépésre lépünk (ha még ennél tartott vagy korábban)
        const ci=ids.indexOf(cur);if(i>=0&&i+1<ids.length&&ci<=i)setTimeout(()=>ACT.stage({dataset:{v:ids[i+1]}}),0);}};
    if(on&&v==='tervezes'){if(reqBlock()||invBlock(d))return;if(crewFinalOn()&&crewFinalState(d)!=='ok'&&!finalSkipped(d)){crewFinalPopup(d,()=>ACT['step-done'](b));return;}}   // a tervezés csak kitöltött adatokkal és véglegesített stábbal zárható
    if(on&&(v==='helyszin'||v==='utomunka')&&crewFinalOn()&&!set.has('helyszin')&&crewFinalState(d)!=='ok'&&!finalSkipped(d)){crewFinalPopup(d,()=>ACT['step-done'](b));return;}   // előbb a stáb véglegesítése
    const raw=next=>()=>{const eds=rawEditors(S.draft);if(v==='helyszin'&&eds.length&&needsDelivery(S.draft)&&!S.draft.rawSentAt)rawAskModal(next);else next();};   /* helyszíni munka → utómunka: beszámoló, majd „Feltöltötted a nyersanyagot?” – igen: a vágó e-mailt kap és indulhat; még nem: a projekt a helyszíni munkánál marad */   // vágói munka: e-mail a vágónak a nyersanyagról
    if(on&&(v==='helyszin'||v==='utomunka')&&siteFuture(d)){toast(siteFutureMsg(d),true);return;}
    if(on&&v==='helyszin'){siteModal(raw(apply));return;}   // a Helyszíni munka áthúzásakor mindig rákérdez (minden rendben ment-e), utána jön a nyersanyag
    if(on&&v==='utomunka'&&!set.has('helyszin')&&!editOnly(d)){toast('Előbb a helyszíni munkát pipáld ki – utána jöhet az utómunka.',true);return;}
    if(on&&v==='jovahagyas'&&!set.has('utomunka')){toast('Előbb az utómunkát pipáld ki.',true);return;}
    if(on&&v==='utomunka'&&needsDelivery(d)&&videoStagesOn()&&['utomunka','helyszin','tervezes'].includes(d.status||'tervezes')){deliveryModal('leadva');return;}   // egy ablak: utómunka kész + videók leadása (link, elakadás, észrevételek)
    if(on&&v==='utomunka'){postModal(apply);return;}   // az utómunka kipipálásakor: észrevételek és elakadás
    apply();},
  'goto-crew-final':()=>gotoCrewFinal(),
  'final-skip':()=>{const d=S.draft,r=S._finalRetry;if(!d)return;(S._finalSkip||(S._finalSkip={}))[d.id]=true;S._finalRetry=null;closeModal();toast('Véglegesítés kihagyva – a stáb nem kap értesítést, a díjak nem rögzülnek.',true);if(r)setTimeout(r,0);},
  'proj-rename':()=>{const d=S.draft;if(!d||ro())return;
    openModal('Projekt neve',`<div class="fields">${mf('name','Projekt neve',{full:true,v:d.name||'',max:160})}</div>`,{submitLabel:'Mentés',submit:async(fd,form)=>{
      if(!needName(form,'Add meg a projekt nevét.'))return;const n=String(fd.get('name')||'').trim();closeModal();
      if(n!==d.name){setDraft({name:n});setTimeout(()=>{if(S.dirty)saveDraft();},0);toast('Projekt neve módosítva');}}});
    setTimeout(()=>{const i=$('m-name');if(i){i.value=d.name||'';i.select();}},40);},
  'proj-manage':()=>{const p=S.draft;if(!p)return;
    openModal('Projekt kezelése',`${projClosed(p)?`<div class="unlock-box"><div><b>🔒 Lezárt projekt</b><small>${p.deliveredAt?'Lezárva: '+esc(fmtDay(p.deliveredAt))+'. ':''}${isAdmin()?'Felnyitás után a lépések és az adatok újra szerkeszthetők.':'Felnyitni csak az ügyvezető tudja.'}</small></div>${isAdmin()?'<button class="btn small" type="button" data-action="proj-unlock">🔓 Lezárt projekt felnyitása</button>':''}</div>`:''}<div class="fields" style="margin-bottom:14px">${mf('name','Projekt neve',{full:true,v:p.name||'',max:120})}</div><div class="btns" style="margin-bottom:10px">${p.folderId?`<a class="btn outline small" href="${esc(driveUrl(p.folderId))}" target="_blank" rel="noopener">📁 Projektmappa megnyitása ↗</a>`:`<button class="btn outline small" type="button" data-action="make-folder">📁 Projektmappa létrehozása</button>`}</div><div class="btns"><button class="btn outline small" type="button" data-action="cancel-toggle">${p.status==='lemondva'?'Visszaállítás':'Projekt lemondása'}</button><button class="btn danger small" type="button" data-action="del-project">Projekt törlése</button></div>
      ${p.updatedAt?`<p class="hint">Utoljára mentve: ${esc(p.updatedAt)}${p.updatedBy?' · '+esc(p.updatedBy):''}</p>`:''}`,{cancelLabel:'Bezárás',submitLabel:'Átnevezés',submit:async fd=>{
      const name=String(fd.get('name')||'').trim().replace(/\s+/g,' ');if(name.length<2){toast('Add meg a projekt nevét.',true);return;}
      closeModal();if(name===S.draft.name&&!S.dirty)return;setDraft({name});toast('Átnevezve – mentsd el a Mentés gombbal');}});},
  'cancel-toggle':async()=>{closeModal();const d=S.draft;if(!d)return;
    if(d.status==='lemondva'){setDraft({status:d.prevStatus||'tervezes',cancelReason:''});toast('Projekt visszaállítva – mentsd el a Mentés gombbal');return;}
    let rcp=null;try{rcp=await call('cancelRecipients');}catch(e){}   // a háttér adja a neveket (a termelési vezető a többi felhasználót nem látja)
    const who=Array.isArray(rcp)?(rcp.length?`<p class="cancel-notify">📧 Lemondáskor e-mailt kap: ${rcp.map(x=>typeof x==='string'?`<b>${esc(x)}</b>`:`<b>${esc(x.name)}</b> <span class="muted">(${esc(x.role)})</span>`).join(', ')} <span class="muted">– a lemondás okával együtt.</span></p>`:'<p class="cancel-notify">📧 Erről senki nem kap e-mailt.</p>'):'';
    openModal('Biztosan lemondod a projektet?',`<p style="margin:0 0 10px">A(z) <b>${esc(d.name||'projekt')}</b> lemondott projektként nem számít bele az ütközésekbe${isAdmin()?', a pénzügyekbe':''} és a határidőkbe. Később visszaállítható.</p>${who}
      <div class="fields"><div class="field full"><label for="m-cancelReason">Mi a lemondás oka? <span class="muted">(kötelező)</span></label><textarea class="inp" id="m-cancelReason" name="cancelReason" rows="3" maxlength="1000" data-tk="pl. az ügyfél lemondta / elhalasztotta a rendezvényt, más szolgáltatót választott; vagy mi nem tudjuk vállalni…"></textarea></div></div>`,
      {submitLabel:'🚫 Igen, lemondom',submit:async fd=>{const r=String(fd.get('cancelReason')||'').trim();if(r.length<3){toast('Írd be a lemondás okát.',true);const t=$('m-cancelReason');if(t)t.focus();return;}
        closeModal();setDraft({status:'lemondva',prevStatus:d.status||'tervezes',cancelReason:r});setTimeout(()=>{if(S.dirty)saveDraft();},0);toast('Projekt lemondva');}});},
  'del-project':()=>{const id=S.projectId,p=S.draft||projById(id);if(!p)return;const r=pr(p),inv=((S.fin&&S.fin.invoices)||[]).filter(x=>invPids(x).includes(id)).length,n=(p.crew||[]).length;
    confirmLayer('🗑️ Projekt törlése',`<div style="padding:4px 0 6px"><p style="margin:0 0 10px">Biztosan törlöd ezt a projektet?</p><p style="margin:0 0 10px"><b>${esc(p.name||'Névtelen projekt')}</b><br><span class="muted">${r?esc(fmtRange(p)):''}${p.client?' · '+esc(p.client):''}</span></p>
      <p class="hint" style="margin:0">A projekt, a stábbeosztás${n?' ('+n+' fő)':''} és az eszközbeosztás véglegesen törlődik, a naptárbejegyzés is.${inv?` <b class="bad-txt">${inv} számla / díjbekérő tartozik hozzá – ezek a számlázz.hu-ban megmaradnak.</b>`:''} Ez nem vonható vissza.</p></div>`,'Igen, törlöm',async(btn,layer)=>{btn.disabled=true;btn.textContent='Törlés…';
      try{await SAVE_Q;await call('deleteProject',{id});S.cal.events={};S.projects=S.projects.filter(x=>x.id!==id);S.deals=(S.deals||[]).filter(d=>d.projectId!==id);layer.remove();closeModal();S.projectId=null;S.draft=null;S.dirty=false;render(true);toast('Projekt törölve');}catch(e){btn.disabled=false;btn.textContent='Igen, törlöm';handleErr(e);}});
    const ok=document.querySelector('.cf-layer [data-cf=ok]');if(ok)ok.className='btn danger';},
  'foto-step':b=>{const d=S.draft;if(!d)return;const cur=fotoDb(d),up=Number(b.dataset.d)>0;let n=up?(cur?cur+FOTO_STEP:FOTO_DEF):cur-FOTO_STEP;n=Math.max(0,Math.min(FOTO_MAX,n));setDraft({foto_db:n});},
  'rec-step':b=>{const d=S.draft;if(!d)return;const it=REC_COUNTS.concat(CAM_COUNTS,[FOTO_COUNT]).find(x=>x.k===b.dataset.k);if(!it)return;const cur=it.flag?camN(d,it.flag):num(d[it.k]),n=Math.min(it.max,Math.max(it.min,cur+Number(b.dataset.d)));const patch=stepPatch(d,it.k,n);
    if(it.flag==='er_creative'&&n<cur){const own=slotOwners(d,'er_creative');if(own.length>n){const et=clone(editTasksOf(d)),last=own[own.length-1];if(Array.isArray(et[last]))et[last]=et[last].filter(x=>x!=='f_er_creative');patch.editTasks=et;}}   // a levett kreatív kamera operatőre is lekerül
    setDraft(patch);},
  dlv:b=>{const d=S.draft;if(!d)return;const it=DELIVERABLES.find(x=>x.k===b.dataset.k);const n=Math.min(it.max,Math.max(0,num(d[it.k])+Number(b.dataset.d))),pt=stepPatch(d,it.k,n);setDraft(pt);if(pt.i_sarok)toast('🎤 Az „Interjúsarok” felvétel is bekerült a helyszíni munkák közé (a vágáshoz rögzítés kell).');if(pt.er_creative)toast('🎥 A „Kreatív kamera” is bekerült a helyszíni munkák közé (az aftermovie-hoz felvétel kell).');},
  /* Utómunka kártyák (2026-12-02): ✕ – eggyel kevesebb darab (a fajta utolsó, még el nem kezdett kártyája), illetve a kiegészítő levétele */
  'pc-del':b=>{const d=S.draft;if(!d)return;const k=b.dataset.k;if(k==='x_nyersVetel'||k==='x_nyersTarolas'||k==='x_rush'){const pt={[k]:false};if(k==='x_nyersVetel'){const et=clone(editTasksOf(d));Object.keys(et).forEach(x=>{if(Array.isArray(et[x]))et[x]=et[x].filter(y=>y!=='v_nyers');});pt.editTasks=et;}setDraft(pt);return;}if(k==='foto'||k==='foto_db'){setDraft({foto_db:0});return;}
    const it=pcItem(k);if(!it)return;const cur=pcCount(d,k),n=Math.max(0,cur-1),pt=k==='er_subs'?{er_subs:0}:stepPatch(d,k,n);
    if(unitIsKind(k)){const et=clone(editTasksOf(d)),key=unitKey(k,cur);let ch=false;Object.keys(et).forEach(x=>{if(Array.isArray(et[x])&&et[x].includes(key)){et[x]=et[x].filter(y=>y!==key);ch=true;}});if(ch)pt.editTasks=et;}   // a törölt kártya saját vágó-bejegyzése is lekerül
    setDraft(pt);},
  'user-tab':b=>{S.userTab=b.dataset.v;render(true);},
  'sig-edit':b=>sigModal(b.dataset.id),
  'view-reset':()=>guard(()=>switchView('admin')),
  'crew-add-focus':()=>{const e=$('add-crew-person');if(!e)return;e.scrollIntoView({block:'center',behavior:'smooth'});setTimeout(()=>{const ci=e.parentNode&&e.parentNode.querySelector('.cmb-in');if(ci)ci.focus();else{e.focus();try{e.showPicker&&e.showPicker();}catch(_){}}},350);},
  'lead-remove':()=>{const d=S.draft;if(!d)return;if(eqLockGuard_(d))return;const id=d.lead;acceptedPosGate_(id,['Projektvezető'],()=>{setDraft({lead:''});toast('A projektvezető szerep lekerült – jelölj ki új projektvezetőt.');});},
  'crew-day-tab':b=>{S.crewDay=b.dataset.d||'';render(true);},
  'crew-person-remove':b=>{const d=S.draft;if(!d)return;if(eqLockGuard_(d))return;const id=b.dataset.id,c=crewById(id);{const iv=(d.invites||{})[id];if(iv&&iv.st==='yes'&&iv.via!=='self'&&!b.dataset.ok){acceptedPosGate_(id,rolesOfCrew_(d,id),()=>ACT['crew-person-remove']({dataset:{id,ok:'1'}}));return;}}
    if(!b.dataset.ok){const iv=(d.invites||{})[id],nm=c?c.name:'a munkatársat',rl=[d.lead===id?'Projektvezető':''].concat((d.crew||[]).filter(a=>a.crewId===id).map(a=>a.role)).filter(Boolean);   /* megerősítés törlés előtt */
      openModal('Biztosan törlöd?',`<p style="margin:0">Biztosan leveszed <b>${esc(nm)}</b>${rl.length?' ('+esc(rl.join(', ').toLowerCase())+')':''} munkatársat a projektről?${iv&&iv.st==='invited'?' A kiküldött meghívója is érvényét veszti.':''}${(d.equipment||[]).some(e=>e.crewId===id)?' A nála lévő eszközök gazdátlanok lesznek.':''}</p>`,
        {submitLabel:'Igen, törlöm',cancelLabel:'Mégse',noDraft:true,submit:()=>{closeModal();ACT['crew-person-remove']({dataset:{id,ok:'1'}});}});return;}
    {const day=projDays(d).includes(S.crewDay)?S.crewDay:'',cur=crewDaysOf(d,id);   // napi nézetben csak arról a napról vesszük le
      if(day&&cur.includes(day)&&cur.length>1&&b.closest('.pcrew')){const all=projDays(d),cd=Object.assign({},d.crewDays||{}),nx=cur.filter(x=>x!==day);cd[id]=all.filter(x=>nx.includes(x));
        const fees=(d.fees||[]).map(f=>{if(f.crewId!==id||!f.dayAmounts)return f;const g=Object.assign({},f);g.amount=nx.reduce((s,x)=>s+num(g.dayAmounts[x]),0);return g;});
        setDraft({crewDays:cd,fees});toast((c?c.name:'Munkatárs')+' lekerült erről a napról');return;}}
    const crew=(d.crew||[]).filter(a=>a.crewId!==id);let moved=0;const equipment=(d.equipment||[]).map(e=>{if(e.crewId===id){moved++;return Object.assign({},e,{crewId:''});}return e;});
    const fees=(d.fees||[]).filter(f=>f.crewId!==id);const crewNotes=Object.assign({},d.crewNotes||{});delete crewNotes[id];
    setDraft({crew,lead:d.lead===id?'':d.lead,equipment,fees,crewNotes});toast((c?c.name:'Munkatárs')+' lekerült a projektről'+(moved?', az eszközei gazdátlanok lettek – rendeld őket valaki máshoz':'')+'. Ctrl/⌘+Z visszahozza.');},
  'eq-open':b=>{FOLD['eq_'+b.dataset.id]=true;render(true);},
  'rent-remove':b=>{const d=S.draft;if(!d)return;setDraft({rentals:(d.rentals||[]).filter(r=>r.id!==b.dataset.id)});},
  'undo':()=>histStep(-1),
  'op-undo':()=>opStep(-1),
  'np-multi':b=>{const f=b.closest('form')||document;const dl=f.querySelector('label[for=m-date]');if(dl)dl.textContent='Első nap';const m=f.querySelector('.np-multi'),e=f.querySelector('.np-end');if(m)m.hidden=true;if(e){e.hidden=false;const i=e.querySelector('input'),d=f.querySelector('[name=date]');if(i){if(d&&d.value)i.min=d.value;i.focus();try{i.showPicker&&i.showPicker();}catch(_){}}}},
  'np-multi-off':b=>{const f=b.closest('form')||document;const dl=f.querySelector('label[for=m-date]');if(dl)dl.textContent='Dátum';const m=f.querySelector('.np-multi'),e=f.querySelector('.np-end');if(e){e.hidden=true;const i=e.querySelector('input');if(i)i.value='';}if(m)m.hidden=false;},
  'price-lock-open':b=>{const d=S.draft;if(!d)return;(S.priceEdit=S.priceEdit||{})[d.id]=true;render(true);toast('🔓 Az árak szerkeszthetők – a lakattal visszazárhatod');},
  'price-lock-close':b=>{const d=S.draft;if(!d)return;if(S.priceEdit)delete S.priceEdit[d.id];render(true);},
  'cut-task':b=>{const d=S.draft;if(!d||ro()||projLocked())return;if(svcLockOf(d,'post').on){toast('A vágónak már kiment a meghívó – fent az Utómunkánál a „✏️ Módosítás” gombbal oldhatod fel.',true);return;}const y0=scrollY;requestAnimationFrame(()=>{scrollTo(0,y0);requestAnimationFrame(()=>scrollTo(0,y0));});const cid=b.dataset.cid,k=b.dataset.k,et=etWithField(d);const cur=et[cid]||[],pre='v_'+k+'_';if(cur.includes(k)||(unitIsKind(k)&&postOwnersOf(d,k).includes(cid)))et[cid]=cur.filter(x=>x!==k&&x.indexOf(pre)!==0);else{const o=postOwnersOf(d,k).filter(x=>x!==cid);if(o.length){toast('Ezt a videót már '+((crewById(o[0])||{}).name||'más')+' vágja – ha másnak adnád, előbb nála vedd le.',true);return;}et[cid]=cur.concat([k]);}setDraft({editTasks:et});},   // egy videó = egy vágó: aki megkapja, attól a többinél lekerül
  'op-redo':()=>opStep(1),
  'redo':()=>histStep(1),
  'fee-add':()=>{const d=S.draft;if(!d)return;FOLD.fin=true;setDraft({fees:(d.fees||[]).concat([{name:'',crewId:'',task:'',gear:'',amount:'',rent:''}])});},
  'fee-remove':b=>{const d=S.draft;if(!d)return;const fees=(d.fees||[]).slice();fees.splice(Number(b.dataset.i),1);setDraft({fees});},
  'fee-fill':()=>{const d=S.draft;if(!d)return;const r=pr(d),days=r?diffDays(r.start,r.end)+1:1;const fees=(d.fees||[]).slice();let n=0;
    [...crewIds(d)].forEach(id=>{const c=crewById(id);if(!c||fees.some(f=>f.crewId===id||f.name===c.name))return;
      const roles=[];if(d.lead===id)roles.push('Projektvezető');(d.crew||[]).forEach(a=>{if(a.crewId===id)roles.push(a.role);});
      const gear=(d.equipment||[]).filter(e=>e.crewId===id).map(e=>{const it=itemById(e.itemId);return it?(num(e.qty)>1?e.qty+'× ':'')+it.name:'';}).filter(Boolean).join(', ');
      fees.push({name:c.name,crewId:id,task:roles.join(' + '),amount:num(c.dayRate)?num(c.dayRate)*days:'',gear,rent:''});n++;});
    if(!n){toast(crewIds(d).size?'Minden beosztott szerepel már a listában.':'Előbb osszál be stábot a projektre.',true);return;}
    setDraft({fees});toast(n+' tétel felvéve'+(days>1?' ('+days+' napra)':''));},
  'due-reset':()=>{if(S.draft)setDraft({dueAt:''});},
  'due-custom':()=>{const d=S.draft;if(!d)return;const r=pr(d);if(!r){toast('Előbb add meg a dátumot.',true);return;}setDraft({dueAt:addDays(r.end,1)});},
  'crew-invite':async b=>{
    const d=S.draft;
    if(!d||ro())return;
    if(S.dirty){toast('Előbb mentsd a projektet, utána nyisd meg a meghívót.',true);return;}
    const cid=b.dataset.id,c=crewById(cid);
    const isCut=(d.crew||[]).some(a=>a.crewId===cid&&a.role==='Vágó'),dd=isCut&&typeof dueDate==='function'?dueDate(d):null;
    const pre=b.dataset.pre==='1',args={projectId:d.id,crewId:cid,due:dd||'',pre};
    if(!pre&&cid&&S.me&&cid===S.me.crewId&&(isAdmin()||S.me.role==='editor')){b.disabled=true;   /* saját magát: e-mail nélkül, azonnal elfogadottként rögzíti */
      try{const sent=await call('crewInvite',args);if(sent.project){const i=S.projects.findIndex(x=>x.id===d.id);if(i>=0)S.projects[i]=normProj(sent.project);if(S.draft&&S.draft.id===d.id){S.draft.invites=sent.project.invites;if(S.draftBase)S.draftBase.invites=sent.project.invites;}}render(true);toast('✓ Saját beosztás rögzítve – e-mail nem ment ki');}catch(err){b.disabled=false;handleErr(err);}return;}
    b.disabled=true;
    try {
      const preview=await call('crewInvitePreview',args);
      b.disabled=false;
      const hasEmail=/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(preview.to||'');
      const body=`<div class="crew-mail-review">
        <div class="crew-mail-meta"><div><strong>Címzett</strong><span>${esc(c&&c.name||'')} &lt;${esc(preview.to||'Nincs e-mail-cím')}&gt;</span></div>
        <div><strong>Tárgy</strong><span>${esc(preview.subject||'')}</span></div></div>
        <div class="crew-mail-preview" aria-label="Kiküldendő e-mail előnézete">${preview.html||'<p>A meghívó szövege jelenleg üres.</p>'}</div>
        <p class="hint" style="margin:10px 0 0">A küldéssel a rendszer rögzíti a meghívást, és frissíti a naptárbejegyzést is.</p>
      </div>`;
      openModal(pre?'⏳ Előfoglaló e-mail előnézete':'✉️ Meghívó e-mail előnézete',body,hasEmail?{
        cancelLabel:'Mégse',submitLabel:'Küldés',noDraft:true,
        submit:async()=>{
          const sent=await call('crewInvite',args);
          if(sent.noEmail)throw new Error('A címzett e-mail-címe hiányzik. Add meg a stáblistában.');
          if(sent.project){
            const i=S.projects.findIndex(x=>x.id===d.id);
            if(i>=0)S.projects[i]=normProj(sent.project);
            if(S.draft&&S.draft.id===d.id){S.draft.invites=sent.project.invites;if(S.draftBase)S.draftBase.invites=sent.project.invites;}
          }
          closeModal();render(true);
          toast((pre?'Előfoglalás elküldve: ':'Meghívás elküldve: ')+(c?c.name:'')+(sent.cal?' (naptárba is)':''));
        }
      }:{cancelLabel:'Bezárás',noDraft:true});
    }catch(e){b.disabled=false;handleErr(e);}
  },
  'pre-release':b=>{const d=S.draft;if(!d||ro())return;const cid=b.dataset.id,c=crewById(cid),iv=(d.invites||{})[cid]||{};
    openModal(iv.st==='yes'?'Előfoglalás elengedése':'Előfoglalás visszavonása',`<p style="margin:0">${esc(c?c.name:'')} kap egy rövid levelet, hogy a(z) <b>${esc(fmtDay(d.date))}</b> napot már nem kell szabadon tartania. Az elengedés díjmentes (keretszerződés 2.8.3.).</p>`,{submitLabel:'Elengedés',noDraft:true,submit:async()=>{const r=await call('preRelease',{projectId:d.id,crewId:cid});if(r.project){const i=S.projects.findIndex(x=>x.id===d.id);if(i>=0)S.projects[i]=normProj(r.project);if(S.draft&&S.draft.id===d.id){S.draft.invites=r.project.invites;if(S.draftBase)S.draftBase.invites=r.project.invites;}}closeModal();render(true);toast('Elengedve – '+(c?c.name:'')+' értesítést kapott');}});},
  'pre-offer':b=>{const pid=b.dataset.id,p=projById(pid);
    openModal('Más ajánlatot kaptál?',`<p style="margin:0 0 8px">Jelezzük a projekt vezetőjének, hogy erre a napra más ajánlatot kaptál.</p><p class="hint" style="margin:0">48 órán belül véglegesítjük a foglalást (megkapod a részleteket és a díjat), vagy elengedünk. Ha addig nem döntünk, szabadon elfogadhatod a másik ajánlatot.</p>`,{submitLabel:'Jelzem',noDraft:true,submit:async()=>{const r=await call('preOffer',{projectId:pid});closeModal();toast('Jelezted – '+(r.due?r.due+'-ig ':'')+'döntünk');load(true);}});},
  'inv-cancel':async b=>{const pid=b.dataset.id;let t;b.disabled=true;try{t=await call('inviteCancelInfo',{projectId:pid});}catch(e){b.disabled=false;handleErr(e);return;}b.disabled=false;
    const TX={free:`A projekt kezdetéig még <b>${t.days} nap</b> van. 30 napnál korábbi visszamondásra évente 2 alkalommal van lehetőséged – idén eddig ${t.used}× éltél vele. <b>Ez a visszamondás díjmentes.</b>`,
      p50:t.days>30?`A projekt kezdetéig még <b>${t.days} nap</b> van, de idén már 2× visszamondtál díjmentesen. Ezért a keretszerződés szerint <b>a díjazás 50%-a kötbér</b>.`:`A projekt kezdetéig <b>${t.days} nap</b> van (30–15 nap). A keretszerződés szerint ilyenkor <b>a díjazás 50%-a kötbér</b>.`,
      p100:`A projekt kezdetéig már csak <b>${t.days} nap</b> van (15 napon belül). A keretszerződés szerint ilyenkor <b>a díjazás 100%-a kötbér</b>.`}[t.tier];
    openModal('Mégsem tudod vállalni?',`<p style="margin:0 0 10px"><b>${esc(t.name||'')}</b></p><div class="banner${t.tier==='free'?'':' warn'}" style="margin:0 0 12px"><p>${TX}${t.tier!=='free'?' A kötbért te választod meg: egy későbbi munkával ledolgozod, vagy kifizeted.':''}</p></div>
      <ul class="hint" style="margin:0 0 12px;padding-left:18px;line-height:1.5"><li>30 napnál korábban: évente 2× díjmentes</li><li>30–15 nappal előtte: a díjazás 50%-a kötbér</li><li>15 napon belül: a díjazás 100%-a kötbér</li><li>Igazolt, előre nem látható és elháríthatatlan ok (pl. betegség) esetén nincs kötbér – írd le az okot, és segíts helyettest találni.</li></ul>
      <div class="field full"><label for="m-cxWhy">Miért nem tudod vállalni?</label><textarea class="inp" id="m-cxWhy" name="why" rows="3" maxlength="600" data-tk="pl. megbetegedtem / ütközik egy másik munkával…" required></textarea></div>`,
      {submitLabel:'Visszamondás elküldése',danger:true,submit:async fd=>{const why=String(fd.get('why')||'').trim();if(why.length<5){toast('Írd le röviden, miért nem tudod vállalni.',true);return;}
        try{await call('inviteCancel',{projectId:pid,why});closeModal();toast('Visszamondtad – értesítettük a projekt vezetőjét.');load(true);}catch(e){handleErr(e);}}});},
  'inv-answer':async b=>{const yes=b.dataset.a==='yes',pid=b.dataset.id;b.disabled=true;try{const result=await call('inviteRespond',{projectId:pid,answer:yes?'yes':'no'});if(result&&result.alreadyAnswered){if(b.dataset.close)closeModal();inviteAlreadyModal_(result.status,result.name);return;}if(b.dataset.close)closeModal();S.myInvites=(S.myInvites||[]).filter(x=>x.id!==b.dataset.id);toast(b.dataset.pre||((projById(pid)||{}).invites||{})[S.me&&S.me.crewId]&&((projById(pid)||{}).invites||{})[S.me.crewId].pre?(yes?'Köszönjük – jeleztük, hogy szabadon tartod a napot':'Jelezted, hogy nem tudod szabadon tartani'):yes?'Elfogadtad – a meghívó visszajelzést kapott, és a projekt a naptáradba is bekerült':'Jelezted, hogy nem vállalod – a meghívó visszajelzést kapott');const was=S.projectId===pid;await load(true,false);if(yes&&projById(pid)){if(!was||S.projectId!==pid)openProject(pid);}else if(was&&ro()){S.projectId=null;S.draft=null;S.tab='projektek';render(true);}}catch(e){b.disabled=false;handleErr(e);}},
  'proj-tl':b=>{S.cal.mode='ido';ACT.tab({dataset:{tab:'naptar',focus:'1'}});},   /* projektből az idővonalra, a projekt időszakára állva */
  'crew-add':()=>{const d=S.draft;if(!d)return;const id=S.addCrew.person;if(!id){toast('Válassz munkatársat.',true);return;}
    const role=opFix(d,$('add-crew-role').value);const crew=clone(d.crew||[]);
    if(crew.some(a=>a.crewId===id&&a.role===role)){toast('Már be van osztva ebben a szerepben.',true);return;}
    crew.push({crewId:id,role});S.addCrew={person:'',role:''};setDraft({crew});slotAutoFill(id,role);},
  'crew-remove':b=>{const d=S.draft;if(!d)return;if(eqLockGuard_(d))return;const ref=(d.crew||[])[Number(b.dataset.i)];if(ref&&!b.dataset.ok&&!b.dataset.past&&crewPast(d)){openModal('Lezajlott projekt',`<p style="margin:0">A projekt már lezajlott. Biztosan leveszed ${esc((crewById(ref.crewId)||{}).name||'a munkatársat')} <b>${esc(posLabel(ref.role).toLowerCase())}</b> szerepkörét?</p>`,{submitLabel:'Levétel',cancelLabel:'Mégse',noDraft:true,submit:()=>{closeModal();ACT['crew-remove']({dataset:{i:b.dataset.i,past:'1'}});}});return;}if(ref&&!b.dataset.ok){acceptedPosGate_(ref.crewId,[ref.role],()=>ACT['crew-remove']({dataset:{i:b.dataset.i,ok:'1'}}));return;}const crew=clone(d.crew||[]);const gone=crew.splice(Number(b.dataset.i),1)[0];let equipment=d.equipment||[];
    if(gone&&gone.crewId!==d.lead&&!crew.some(a=>a.crewId===gone.crewId)&&equipment.some(e=>e.crewId===gone.crewId)){equipment=clone(equipment).map(e=>e.crewId===gone.crewId?Object.assign(e,{crewId:''}):e);toast('A nála lévő eszközök gazdátlanok lettek – rendeld őket valaki máshoz.');}
    setDraft({crew,equipment});},
  'eq-add':b=>{const d=S.draft;if(!d)return;const key=b.dataset.crew||'',sk=key||'common';const sel=$('add-eq-item-'+sk),qel=$('add-eq-qty-'+sk);const id=sel&&sel.value;if(!id){toast('Válassz eszközt.',true);if(sel)sel.focus();return;}
    const qty=Math.max(1,Math.round(num(qel&&qel.value)||1));const equipment=clone(d.equipment||[]);
    const ex=equipment.find(e=>e.itemId===id&&(e.crewId||'')===key);if(ex)ex.qty=num(ex.qty)+qty;else equipment.push({itemId:id,qty,crewId:key});
    setDraft({equipment});},
  'eq-remove':b=>{const equipment=clone(S.draft.equipment||[]);equipment.splice(Number(b.dataset.i),1);setDraft({equipment});},
  'send-list':()=>sendListModal(),
  'crew-finalize':()=>crewFinalizeModal(),
  'goto-field':()=>{const d=document.querySelector('details.svc-edit');if(d)d.open=true;setTimeout(()=>{const h=[...document.querySelectorAll('.content h4.sub-h')].find(x=>/Terepi feladatok/.test(x.textContent))||d;if(h){h.scrollIntoView({behavior:'smooth',block:'center'});const sec=h.closest('section');if(sec){sec.classList.add('flash');setTimeout(()=>sec.classList.remove('flash'),1600);}}},50);},
  'goto-post':()=>{const d=document.querySelector('details.svc-edit');if(d)d.open=true;setTimeout(()=>{const h=[...document.querySelectorAll('.content h4.sub-h')].find(x=>/Utómunka/.test(x.textContent))||d;if(h){h.scrollIntoView({behavior:'smooth',block:'center'});const sec=h.closest('section');if(sec){sec.classList.add('flash');setTimeout(()=>sec.classList.remove('flash'),1600);}}},50);},
  'make-lead':b=>{const d=S.draft;if(!d||ro()||projLocked())return;const id=b.dataset.id,c=crewById(id),old=d.lead&&crewById(d.lead);if(d.lead!==id&&d.lead&&crewAcceptedLock_(d.lead))return;
    const go=()=>{setDraft({lead:id});toast((c?c.name:'')+' lett a projektvezető');};
    if(old&&old.id!==id)confirmModal('Projektvezető cseréje',`${old.name} helyett ${c?c.name:''} legyen a projektvezető?`,'Igen, csere',async()=>go());else go();},
  'crew-edit':()=>{const d=S.draft;if(!d||crewPast(d))return;const n=(d.crewFinal&&d.crewFinal.ids||[]).length;
    openModal('⚠️ Biztosan módosítod a véglegesített csapatot?',`<div class="cf-gear" style="border-color:#e8a29b;background:#fdecec;color:#8e1a1a"><b style="display:block">A csapat már véglegesítve van, ${n} fő értesítést kapott a beosztásáról.</b><small>Utólagos módosításnál a stábnak újra e-mailt kell kapnia, a naptárbejegyzés is változik – ez zavart okozhat, és rontja a tervezés megbízhatóságát. Csak akkor módosíts, ha elkerülhetetlen.</small></div><p class="hint" style="margin:10px 0 0">A módosítás oka bekerül a naplóba.</p><div class="field" style="margin-top:8px"><label for="m-ceWhy">Miért kell módosítani?</label><input class="inp" id="m-ceWhy" name="ceWhy" maxlength="200"></div>`,
      {submitLabel:'Igen, módosítom',cancelLabel:'Mégse',submit:async fd=>{const why=String(fd.get('ceWhy')||'').trim();if(why.length<3){toast('Írd be röviden, miért kell módosítani.',true);$('m-ceWhy').focus();return;}
        closeModal();(S.crewEdit=S.crewEdit||{})[d.id]=true;try{await call('logNote',{action:'Véglegesített csapat módosítása',subject:d.name||'',details:why});}catch(_){}render(true);}});
    const sb=document.querySelector('#mform .mfoot button[type=submit]');if(sb)sb.className='btn alarm';},
  'eqp-open':b=>{const d=S.draft;if(!d)return;const cid=b.dataset.cid,c=crewById(cid);confirmModal('Eszközök módosítása',`${c?c.name:'A szakember'} már elfogadta a meghívót ezzel az eszközlistával. Ha végeztél (🔓 visszazárás vagy a projekt elhagyása), megmutatom az értesítő e-mailt, és te döntöd el, elküldöd-e.`,'✏️ Módosítom',()=>{noticeSnapTake(d.id);(S.eqPersonEdit=S.eqPersonEdit||{})[d.id+'|'+cid]=true;render(true);});},
  'eqp-close':b=>{const d=S.draft;if(!d||!S.eqPersonEdit)return;delete S.eqPersonEdit[d.id+'|'+b.dataset.cid];render(true);toast('Visszazárva');noticeMaybe(d.id);},
  'svc-lock-open':b=>{const d=S.draft;if(!d)return;const K=String(b.dataset.k||'').split(',').filter(Boolean);
    if(crewPast(d)){K.forEach(k=>{svcEditMap(k)[d.id]=true;});render(true);return;}   /* utólag nem küldünk értesítőt (Ervin, 2026-11-28) */
    if(K.length>1){const who=[...new Set(K.flatMap(k=>svcLockWho(d,k)))].map(id=>(crewById(id)||{}).name||'?').join(', ');   /* Szolgáltatások: egy lakat a terepi feladatokra és az utómunkára */
      const openAll=()=>{K.forEach(k=>{svcEditMap(k)[d.id]=true;});render(true);};if(!who){openAll();return;}
      confirmModal('Feladatok módosítása',`${who} már megkapta / elfogadta a meghívót ezekkel a feladatokkal. Ha végeztél (🔓 visszazárás vagy a projekt elhagyása), megmutatom az értesítő e-mailt (mi került le, mi jött hozzá), és te döntöd el, elküldöd-e.`,'✏️ Módosítom',()=>{noticeSnapTake(d.id);openAll();});return;}
    const k=K[0],who=svcLockWho(d,k).map(id=>(crewById(id)||{}).name||'?').join(', ');
    if(!who){svcEditMap(k)[d.id]=true;render(true);return;}   // nincs meghívott: nincs kit értesíteni, azonnal szerkeszthető
    confirmModal(k==='post'?'Vágnivalók módosítása':k==='basic'?'Alapadatok módosítása':'Terepi feladatok módosítása',k==='basic'?`${who} már megkapta / elfogadta a meghívót erre az időpontra és helyszínre. Ha végeztél (🔓 visszazárás vagy a projekt elhagyása), megmutatom az értesítő e-mailt a változásról, és te döntöd el, elküldöd-e.`:`${who} már megkapta / elfogadta a meghívót ezekkel a feladatokkal. Ha végeztél (🔓 visszazárás vagy a projekt elhagyása), megmutatom az értesítő e-mailt (mi került le, mi jött hozzá), és te döntöd el, elküldöd-e.`,'✏️ Módosítom',()=>{noticeSnapTake(d.id);svcEditMap(k)[d.id]=true;render(true);});},
  'crew-lock-open':()=>{const d=S.draft;if(!d)return;const r=pr(d),dd=r?diffDays(todayISO(),r.start):null,why=crewLockNeed(d);
    const when=why==='site'?'A projekt már a helyszíni munkánál tart.':dd<=0?'Ma van a forgatás.':dd===1?'Holnap lesz a forgatás.':dd+' nap múlva lesz a forgatás.';
    const acc=Object.keys(d.invites||{}).filter(k=>{const iv=d.invites[k];return iv&&!iv.pre&&iv.st==='yes'&&iv.via!=='self';}).map(k=>(crewById(k)||{}).name||'?').join(', ');
    const msg=(why?when+' Biztosan módosítod a stábot vagy új embert hívsz meg? Az új meghívó sürgősként megy ki, rövid válaszadási határidővel (a forgatás előtt).':'')+(acc?(why?' ':'')+acc+' már elfogadta a meghívót. Ha az eszközeiken változtatsz, visszazáráskor (🔓 vagy a projekt elhagyásakor) megmutatom az értesítő e-mailt, és te döntöd el, elküldöd-e.':'');
    confirmModal('Stáb módosítása',msg,'✏️ Módosítom',()=>{if(acc)noticeSnapTake(d.id);(S.crewEdit=S.crewEdit||{})[d.id]=true;render(true);});},
  'crew-past-open':()=>{const d=S.draft;if(!d)return;confirmModal('Stáb utólagos módosítása','A rendezvény már lezajlott. Utólag javítod a stábot vagy az eszközöket (pl. kimaradt valaki, vagy más eszköz volt kint)?','Feloldás',()=>{(S.crewPastEdit=S.crewPastEdit||{})[d.id]=true;render(true);});},
  'crew-past-close':()=>{const d=S.draft;if(!d)return;if(S.crewPastEdit)delete S.crewPastEdit[d.id];render(true);toast('Visszazárva');},
  'crew-lock-close':()=>{const d=S.draft;if(!d)return;if(S.crewEdit)delete S.crewEdit[d.id];render(true);toast('Visszazárva');noticeMaybe(d.id);},
  'svc-lock-close':b=>{const d=S.draft;if(!d)return;String(b.dataset.k||'').split(',').filter(Boolean).forEach(k=>{delete svcEditMap(k)[d.id];});render(true);toast('Visszazárva');noticeMaybe(d.id);},
  'eq-edit':()=>{if(!S.draft)return;(S.eqEdit=S.eqEdit||{})[S.draft.id]=true;render(true);},
  'eq-relock':()=>{if(!S.draft)return;(S.eqEdit=S.eqEdit||{})[S.draft.id]=false;render(true);toast('Visszazárva');},
  'eq-finalize':async()=>{const d=S.draft;if(!d)return;if(!(d.equipment||[]).length&&!(d.rentals||[]).length){toast('Nincs még eszköz hozzárendelve – nincs mit véglegesíteni.',true);return;}flushSave();await SAVE_Q;if(S.dirty){toast('Előbb mentődjenek el a módosítások, aztán próbáld újra.',true);return;}
    const p=projById(d.id)||d,list=(p.equipment||[]).map(e=>{const it=itemById(e.itemId);return `<li><b>${esc(it?it.name:'Törölt eszköz')}</b>${num(e.qty)>1?' ×'+num(e.qty):''} <span class="muted">· ${esc(e.crewId?((crewById(e.crewId)||{}).name||''):'közös')}</span></li>`;}).join('');
    confirmLayer('🎒 Eszközök véglegesítése',`<p style="margin:0 0 8px">${list?'Ezek az eszközök mennek a projektre:':'Még nincs eszköz hozzárendelve – így is véglegesíted?'}</p>${list?`<ul class="cf-list">${list}</ul>`:''}<div id="eqMailBox" style="margin-top:10px">${searchingHtml('Kimenő eszközlisták betöltése')}</div><p class="hint" style="margin:8px 0 0">Véglegesítés után az eszközök zárolva lesznek; az „Eszközök módosítása” gombbal bármikor újra szerkeszthetők.</p>`,'Véglegesítés',async(btn,layer)=>{
      try{const r=await call('finalizeEquipment',{projectId:d.id,sendList:true});const sp=r.project,i=S.projects.findIndex(x=>x.id===sp.id);if(i>=0)S.projects[i]=sp;S.draft=prepDraft(sp);S.draftBase=clone(S.draft);S.dirty=false;if(S.eqEdit)delete S.eqEdit[sp.id];if(layer)layer.remove();render(true);const ml=r.mail;toast(ml&&ml.error?'Eszközök véglegesítve, de az eszközlista nem ment ki: '+ml.error:'Eszközök véglegesítve'+(ml&&ml.names&&ml.names.length?' – eszközlista kiküldve: '+ml.names.join(', '):''),!!(ml&&ml.error));}catch(e){handleErr(e);}});eqPreviewLoad(d.id);},
  'cal-nav':b=>{const d=Number(b.dataset.d);if(!d){S.cal.month=todayISO().slice(0,7);S.cal.sel=todayISO();S.cal.tlPos=null;}else{const [y,m]=S.cal.month.split('-').map(Number);const n=new Date(Date.UTC(y,m-1+d,1));S.cal.month=n.toISOString().slice(0,7);}render(true);},
  'cal-retry':()=>{delete S.cal.err[S.cal.month];delete S.cal.events[S.cal.month];render(true);},
  'cal-event':b=>calEventModal(b.dataset.id),
  'cal-vevent':b=>{let ev=null;Object.values(S.cal.ev2||{}).forEach(l=>(l||[]).forEach(x=>{if(x.id===b.dataset.id)ev=x;}));if(!ev)return;
    const mp=vagoiProjects(ev);if(mp.open){ACT['open-project']({dataset:{id:mp.open.id}});return;}   // a vágói bejegyzés a projektjére visz
    const sug=mp.list.length?`<p class="muted" style="margin:10px 0 6px">Kapcsolódó projekt:</p>${mp.list.map(p=>`<button type="button" class="btn outline small" style="margin:0 6px 6px 0" data-action="open-project" data-id="${esc(p.id)}">${esc(p.name)}</button>`).join('')}`:'';
    openModal('✂️ '+(ev.title||'(nincs cím)'),`<div class="kv">${[['Naptár','Vágói Naptár Lumos Motion'],['Időpont',fmtShort(ev.date)+(ev.endDate&&ev.endDate!==ev.date?' – '+fmtShort(ev.endDate):'')+(ev.start?', '+ev.start+(ev.end?'–'+ev.end:''):'')],['Helyszín',ev.location],['Leírás',ev.description]].filter(x=>x[1]).map(([k,v])=>`<p style="margin:0 0 8px"><span class="muted">${esc(k)}:</span> ${esc(v).replace(/\n/g,'<br>')}</p>`).join('')}${sug}</div>`,{cancelLabel:'Bezárás'});},
  'cal-day':b=>{const d=b.dataset.d,its=calItems(S.cal.month).filter(it=>it.date<=d&&it.endDate>=d);openModal(F_FULL.format(toDate(d)),`<div class="cal-daylist">${its.map(it=>calChip(it,d)).join('')}</div>`,{cancelLabel:'Bezárás'});},
  'cal-import':b=>importCalEvent(b.dataset.id),
  'cal-new':b=>{if(!ro())guard(()=>newProjectModal(b.dataset.d||todayISO()));},
  'cal-edit':b=>{const e=calEventById(b.dataset.id);if(e)calFormModal(e);},
  'cal-del':b=>arm(b,async()=>{try{await call('deleteCalEvent',{id:b.dataset.id});S.cal.events={};closeModal();render(true);toast('Bejegyzés törölve');}catch(e){handleErr(e);}}),
  'money-step':b=>{const el=$(b.dataset.for);if(!el)return;const cur=Number(moneyVal(el.value)||0);const n=Math.max(0,Math.min(MONEY_MAX,(Math.round(cur/MONEY_STEP)+Number(b.dataset.d))*MONEY_STEP));el.value=moneyFmt(n);el.focus();},
  'copy-pack':()=>{if(S.draft)copyText(packingList(S.draft),'Pakolási lista a vágólapon');},
  'make-folder':async b=>{const d=S.draft;if(!d)return;b.disabled=true;b.textContent='Mappa létrehozása…';
    try{const r=await call('createProjectFolder',{id:d.id});const p=projById(d.id);if(p)p.folderId=r.folderId;d.folderId=r.folderId;render(true);if($('modalRoot').innerHTML)ACT['proj-manage']();toast(r.existed?'A mappa már létezett':'Projektmappa létrehozva');}
    catch(e){handleErr(e);b.disabled=false;b.textContent='📁 Projektmappa létrehozása';}},
  copy:b=>{copyText(b.dataset.text);b.classList.add('copied');clearTimeout(b._ct);b._ct=setTimeout(()=>b.classList.remove('copied'),1400);},
  'tax-lookup':()=>taxLookup(),
  'pen-new':b=>penModal(b.dataset.cid),
  'pen-pick':()=>{if(!S.draft||!isAdmin())return;const co=penCrewOpts(false);if(!co.length){toast('Ezen a projekten nincs beosztott munkatárs.',true);return;}if(co.length===1){penModal(co[0][0]);return;}
    openModal('Díjcsökkentés – kinek?',`<p class="hint" style="margin:0 0 10px">Válaszd ki, kinek a díját csökkented ezen a projekten.</p><div class="pen-chips">${co.map(([id,nm])=>`<button class="pen-chip" type="button" data-action="pen-new" data-cid="${esc(id)}"><span>${esc(nm)}</span><span class="pen-btn" aria-hidden="true">🚨</span></button>`).join('')}</div>`,{cancelLabel:'Mégse'});},   /* lezárt projekten is, felnyitás nélkül (a Pénzügyek fejlécéből) */
  'proj-unlock':()=>{const d=S.draft;if(!d||!isAdmin()||d.status!=='atadva')return;closeModal();unlockMark(d.id,{status:'atadva',deliveredAt:d.deliveredAt||''});   /* a lépés „Kész” marad (nem ugrik vissza az Utómunkára) – csak a szerkesztés nyílik meg (Ervin, 2026-12-02) */
    S._lkAnim=d.id;clearTimeout(S._lkAnimT);S._lkAnimT=setTimeout(()=>{if(S._lkAnim===d.id)S._lkAnim=null;},900);const y=scrollY;render(true);requestAnimationFrame(()=>{if(Math.abs(scrollY-y)>2)scrollTo(0,y);});},
  'proj-relock':()=>{const d=S.draft;if(!d||!isAdmin())return;const m=unlockGet(d.id);if(!m)return;unlockMark(d.id,null);S._lkAnim=null;
    if(d.status==='atadva'){const y=scrollY;render(true);requestAnimationFrame(()=>{if(Math.abs(scrollY-y)>2)scrollTo(0,y);});}else setDraft({status:'atadva',deliveredAt:m.deliveredAt||new Date().toISOString()});},
  'crew-day':b=>{const d=S.draft;if(!d)return;const cid=b.dataset.cid,day=b.dataset.d,all=projDays(d);let cur=crewDaysOf(d,cid).slice();
    if(cur.includes(day)){if(cur.length===1){toast('Legalább egy napot hagyj meg (vagy vedd le a projektről).',true);return;}cur=cur.filter(x=>x!==day);}else cur.push(day);
    const cd=Object.assign({},d.crewDays||{});if(cur.length===all.length)delete cd[cid];else cd[cid]=all.filter(x=>cur.includes(x));
    const fees=(d.fees||[]).map(f=>{if(f.crewId!==cid||!f.dayAmounts)return f;const g=Object.assign({},f);g.amount=cur.reduce((s,x)=>s+num(g.dayAmounts[x]),0);return g;});
    setDraft({crewDays:cd,fees});},
  'fee-move':b=>{const d=S.draft;if(!d)return;const i=Number(b.dataset.i),st=Number(b.dataset.d),f=(d.fees||[]).slice(),grp=x=>feePost(d,x.crewId);
    let j=i+st;while(j>=0&&j<f.length&&f[j].kind!=='fixed'&&grp(f[j])!==grp(f[i]))j+=st;   // ugyanabban a táblázatban lévő szomszéddal cserél
    if(j<0||j>=f.length||f[i].kind==='fixed'||f[j].kind==='fixed')return;[f[i],f[j]]=[f[j],f[i]];setDraft({fees:f});},
  'pen-row-add':b=>{const box=$('penRows');if(!box)return;box.insertAdjacentHTML('beforeend',penRowHtml());const row=box.lastElementChild,cs=row.querySelector('select');
    if(b.dataset.cid&&cs){cs.value=b.dataset.cid;cs.dispatchEvent(new Event('change',{bubbles:true}));const k=row.querySelector('[data-penkind]');if(k)k.focus();}else if(cs)cs.focus();},
  'pen-row-del':b=>{const r=b.closest('[data-penrow]');if(r)r.remove();},
  'pen-approve':async b=>{const d=S.draft;if(!d)return;b.disabled=true;try{const r=await call('decidePenalty',{projectId:d.id,id:b.dataset.id,approve:true});penApply(d.id,r.penalties);toast(r.mailed?'Jóváhagyva, a szakember e-mailt kapott':'Jóváhagyva (e-mailt nem sikerült küldeni)');}catch(e){b.disabled=false;handleErr(e);}},
  'pen-reject':b=>{const d=S.draft;if(!d)return;const id=b.dataset.id;openModal('Díjcsökkentés elutasítása',`<div class="fields"><div class="field full"><label for="m-note">Megjegyzés (nem kötelező)</label><textarea class="inp" maxlength="1000" id="m-note" name="note" rows="3"></textarea></div></div>`,
    {submitLabel:'Elutasítás',submit:async fd=>{try{const r=await call('decidePenalty',{projectId:d.id,id,approve:false,note:String(fd.get('note')||'')});closeModal();penApply(d.id,r.penalties);toast('Elutasítva');}catch(e){handleErr(e);}}});},
  'pen-del':b=>arm(b,async()=>{const d=S.draft;if(!d)return;try{const r=await call('deletePenalty',{projectId:d.id,id:b.dataset.id});penApply(d.id,r.penalties);toast('Törölve');}catch(e){handleErr(e);}}),
  'pen-object':b=>penObjectModal(b.dataset.pid,b.dataset.id),
  'pen-open':b=>{const id=b.dataset.pid;guard(()=>openProject(id));},
  'new-client':()=>newClientModal(null,null,true),
  'tl-wait-toggle':()=>{let o=true;try{o=localStorage.getItem('lpm_tl_wait')!=='0';localStorage.setItem('lpm_tl_wait',o?'0':'1');}catch(e){}const w=document.querySelector('.tl-wrap');if(w&&S.cal.tlPos)S.cal.tlPos.x=w.scrollLeft;render(true);},
  'ph-copy':async b=>{const row=b.closest('.phone-row');if(!row)return;const n=row.querySelector('.ph-num').value.trim();if(!n){toast('Nincs telefonszám.',true);return;}const v=phJoin(row.querySelector('.ph-cc').dataset.cc||'+36',n);   // a mező közben szerkeszthető marad
    try{await navigator.clipboard.writeText(v);}catch(e){const t=document.createElement('textarea');t.value=v;document.body.appendChild(t);t.select();try{document.execCommand('copy');}catch(x){}t.remove();}b.textContent='✓';b.classList.add('ok');setTimeout(()=>{b.textContent='⧉';b.classList.remove('ok');},1400);toast('Kimásolva: '+v);},
  'edit-client':b=>{const c=knownClients('').find(x=>x.company===b.dataset.name);if(!c)return;newClientModal(null,{id:c.id,client:c.company,clientTax:c.tax,clientAddress:c.address,contactName:c.name,contactPhone:c.phone,contactEmail:c.email,rep:c.rep,repPhone:c.repPhone,repEmail:c.repEmail,repTitle:c.repTitle,contactTitle:c.contactTitle},true);},
  'del-client':b=>arm(b,async()=>{try{const old=(S.clients||[]).find(c=>c.id===b.dataset.id);await call('deleteClient',{id:b.dataset.id});if(old)entRec('client','ügyfél törlése: '+old.name,old.id,clone(old),null);S.clients=(S.clients||[]).filter(x=>x.id!==b.dataset.id);closeModal();render(true);toast('Ügyfél törölve a nyilvántartásból');}catch(e){handleErr(e);}}),
  'hs-open':()=>hubspotModal(),
  'hs-inline':()=>{const b=$('hsInline');if(!b)return;b.style.display='';hsInline();},
  'hs-ipick':b=>{const it=(S._hsi||[])[Number(b.dataset.i)];if(!it)return;const set=(id,v)=>{const e=$(id);if(e)e.value=v||'';};
    set('m-contactName',it.name);set('m-contactEmail',it.email);if(it.title)set('m-contactTitle',it.title);
    const row=document.querySelector('#modalRoot .phone-row');if(row&&it.phone){const p=phParse(it.phone);row.querySelector('.ph-cc').dataset.cc=p.cc;row.querySelector('.ph-num').value=phJoin(p.cc,p.n).replace(p.cc+' ','');phSync(row,false);}
    if(!$('m-client').value&&it.company)set('m-client',it.company);
    $('hsInline').style.display='none';repCopy();toast('Kapcsolattartó kitöltve a HubSpotból');},
  'hs-rpick':b=>{const it=(S._hsr||[])[Number(b.dataset.i)];if(!it)return;const set=(id,v)=>{const e=$(id);if(e)e.value=v||'';};set('m-rep',it.name);set('m-repEmail',it.email);set('m-repTitle',it.title);
    const row=document.querySelector('.phone-row[data-ph="n:repPhone"]');if(row){const p=phParse(it.phone||'');row.querySelector('.ph-cc').dataset.cc=p.cc;row.querySelector('.ph-num').value=it.phone?phJoin(p.cc,p.n).replace(p.cc+' ',''):'';phSync(row,false);}
    const box=$('hsRep');if(box)box.innerHTML='';toast('Képviselő kitöltve a HubSpotból');},
  'hs-pick':b=>{const it=(S._hs||[])[Number(b.dataset.i)];if(!it||!S.draft)return;closeModal();setDraft({contactName:it.name,contactPhone:it.phone?phJoin(phParse(it.phone).cc,phParse(it.phone).n):'',contactEmail:it.email});toast('Kapcsolattartó kitöltve a HubSpotból');},
  'nav-search':()=>{const n=$('m-client'),q=n?n.value.trim():'';if(q){try{navigator.clipboard.writeText(q);}catch(e){}}
    window.open('https://nav.gov.hu/adatbazisok/multilekerdezo','_blank','noopener');
    toast(q?'A NAV keresője új lapon nyílt meg, a cégnév a vágólapon van – illeszd be, majd másold vissza az adószámot.':'A NAV keresője új lapon nyílt meg – keresd meg a céget, és másold vissza az adószámot.');const t=$('m-clientTax');if(t)t.focus();},
  'client-edit':()=>editClientModal(),
};
document.addEventListener('click',e=>{if(!e.target.closest('.eqdd'))document.querySelectorAll('.eqdd-pop').forEach(x=>x.remove());});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.querySelector('.eqdd-pop')){document.querySelectorAll('.eqdd-pop').forEach(x=>x.remove());e.stopPropagation();}},true);
/* Kattintáskor semmi ne ugorjon el a kurzor alól (Ervin, 2026-12-19 – egységesen az egész appban):
   ha egy gomb/lenyíló megnyomása után a fölötte lévő tartalom nő vagy zsugorodik, a görgetést annyival igazítjuk, hogy a megnyomott elem helyben maradjon.
   A középre igazított ablak (mbox) az első kattintáskor rögzül a mostani helyén, így ezután csak lefelé nő. Ha a művelet maga görget (pl. odaugrik valahová), vagy közben a felhasználó görget, nem nyúlunk hozzá. */
(function(){let userMove=0;['wheel','touchmove','keydown'].forEach(t=>addEventListener(t,()=>{userMove=Date.now();},{passive:true,capture:true}));
  const scroller=el=>{for(let n=el.parentElement;n&&n!==document.body&&n!==document.documentElement;n=n.parentElement){const cs=getComputedStyle(n);if(/(auto|scroll)/.test(cs.overflowY)&&n.scrollHeight>n.clientHeight+1)return n;if(cs.position==='fixed')return null;}return document.scrollingElement||document.documentElement;};
  document.addEventListener('click',e=>{const el=e.target.closest&&e.target.closest('button,[data-action],summary,[role=button],label,a');if(!el||el.closest('[data-no-anchor]'))return;
    const mb=el.closest('.mbox');if(mb&&!mb.dataset.pinned){const cs=getComputedStyle(mb),mt=parseFloat(cs.marginTop)||0;if(mt>1){mb.style.marginTop=mt+'px';mb.style.marginBottom='auto';}mb.dataset.pinned='1';}
    const sc=scroller(el);if(!sc)return;const top0=el.getBoundingClientRect().top,st0=sc.scrollTop,t0=Date.now();
    const fix=()=>{if(!el.isConnected||userMove>t0||Math.abs(sc.scrollTop-st0)>1)return false;const r=el.getBoundingClientRect();if(!r.width&&!r.height)return false;const dy=r.top-top0;if(Math.abs(dy)>1)sc.scrollBy({top:dy,behavior:'instant'});return true;};
    requestAnimationFrame(()=>{if(fix()){const st1=sc.scrollTop;setTimeout(()=>{if(Math.abs(sc.scrollTop-st1)<=1&&el.isConnected&&userMove<=t0){const r=el.getBoundingClientRect(),dy=r.top-top0;if(Math.abs(dy)>1&&(r.width||r.height))sc.scrollBy({top:dy,behavior:'instant'});}},350);}});},true);})();
document.addEventListener('click',e=>{const b=e.target.closest('[data-action]');if(!b||b.disabled||b.dataset.working)return;if(b.tagName==='TR'){const t=e.target.closest('a,input,label,select,textarea,button,[data-cldrop],.cl-drop,.cl-ctr');if(t&&b.contains(t)&&t!==b)return;const sel=window.getSelection&&String(window.getSelection());if(sel&&sel.trim())return;}const fn=ACT[b.dataset.action];if(fn&&b.tagName==='A'&&b.getAttribute('href'))e.preventDefault();if(fn&&b.tagName==='BUTTON'&&b.dataset.action!=='cal-busy-chip'){const now=Date.now();if(now-(+b.dataset.tap||0)<700)return;b.dataset.tap=now;b.classList.add('tapped');setTimeout(()=>b.classList.remove('tapped'),450);}   /* gombnyomás: azonnal szürke visszajelzés, és fél másodpercen belül a második nyomás nem fut le */
  if(fn){window._lastAct={a:b.dataset.action,d:Object.assign({},b.dataset),t:Date.now()};{const mr=document.getElementById('modalRoot'),n=mr&&mr.firstElementChild;window._actInModal=n&&n.contains(b)?{n,t:Date.now(),a:b.dataset.action}:null;}   /* ablakból indított művelet: ha új ablakot nyit, az előző félrekerül (openModal) */let r;try{r=fn(b,e);}catch(err){actErr(b,err);return;}if(r&&typeof r.then==='function'){workBtn(b,r);r.catch(err=>actErr(b,err));}}});
/* Egy gomb mögötti váratlan hiba ne maradjon néma (Ervin, 2026-12-15: „rákattintok egy projektre és nem nyílik meg”): szól, és a háttér naplójába is bekerül */
function actErr(b,err){const a=b&&b.dataset?b.dataset.action:'',m=String(err&&err.message||err||'');console.error('['+a+']',err);
  if(err&&(err.handled||/FORBIDDEN|AUTH|bejelentkez/i.test(m))){try{handleErr(err);}catch(_){}return;}
  if(/Nincs kapcsolat|szerver/i.test(m)){try{handleErr(err);}catch(_){toast(m,true);}return;}
  toast('⚠️ Ez most nem sikerült ('+(a||'művelet')+'): '+m.slice(0,140)+' – frissítsd az oldalt; ha újra előjön, küldj róla képet.',true);
  try{call('feErr',{a,m:m.slice(0,300),st:String(err&&err.stack||'').slice(0,600),tab:S.tab||''}).catch(()=>{});}catch(_){}}
/* Folyamatban lévő művelet: ha egy gomb mögötti munka nem azonnali, a gomb forog („…”), és fent egy „Dolgozom…” jelzés is látszik */
let WORK_N=0,WORK_T=0;
function workPill(){let w=$('workPill');if(!w){w=document.createElement('div');w.id='workPill';w.className='work-pill';w.setAttribute('role','status');w.setAttribute('aria-live','polite');w.innerHTML='<i></i>Dolgozom…';document.body.appendChild(w);}return w;}
function workTrack(pr,lbl){WORK_N++;clearTimeout(WORK_T);WORK_T=setTimeout(()=>{if(WORK_N>0){const w=workPill(),L=String(lbl||'Dolgozom…'),k=L.indexOf(' – ');w.innerHTML='<i></i><span class="wp-t">'+(k>0?'<b>'+esc(L.slice(0,k))+'</b><small>'+esc(L.slice(k+3))+'</small>':esc(L))+'</span>';w.classList.add('on');}},250);   /* a jelzés kiírja, mi folyik (pl. „Ajánlat betöltése – …”) */
  const done=()=>{WORK_N=Math.max(0,WORK_N-1);if(!WORK_N){clearTimeout(WORK_T);const w=$('workPill');if(w)w.classList.remove('on');}};Promise.resolve(pr).then(done,done);return pr;}
function workBtn(b,pr){b.dataset.working='1';let marked=false,txt='';
  const t=setTimeout(()=>{if(!b.isConnected||b.disabled)return;marked=true;txt=b.textContent;if(txt.trim().length>2&&!/…\s*$/.test(txt)){b.textContent=txt.replace(/\s+$/,'')+'…';}b.dataset.busy='1';b.classList.add('is-busy');b.setAttribute('aria-busy','true');},120);
  workTrack(pr,b.dataset.work||(()=>{const x=String(b.textContent||'').replace(/[…\s]+$/,'').trim();return x.length>2&&x.length<40?x+'…':'';})());const done=()=>{clearTimeout(t);delete b.dataset.working;if(marked&&b.isConnected){delete b.dataset.busy;if(b.textContent===txt.replace(/\s+$/,'')+'…')b.textContent=txt;b.classList.remove('is-busy');b.removeAttribute('aria-busy');}};Promise.resolve(pr).then(done,done);}   // linkként megjelenő gomb (fülek): sima kattintásra az app kezeli, jobb klikkre / új lapra a böngésző
function fieldValue(t){
  const k=t.dataset.field;
  if(t.type==='number'){if(t.value==='')return k==='hours'?8:null;const n=Math.round(num(t.value));return k==='hours'?Math.min(16,Math.max(1,n)):Math.max(0,n);}
  return t.value;
}
function moneyBigFmt(t){const pos=t.value.length-t.selectionStart;const d=String(t.value).replace(/\D/g,'');t.value=d===''?'':moneyFmt(Math.min(9999999999,Number(d)));try{const p=Math.max(0,t.value.length-pos);t.setSelectionRange(p,p);}catch(e){}}   // nagy összeg: ezres tagolás, a kurzor a helyén marad
document.addEventListener('input',e=>{
  const t=e.target;
  if(t.dataset.crewNote!==undefined&&S.draft&&!ro()){histTyping('note|'+t.dataset.crewNote);const n=Object.assign({},S.draft.crewNotes||{});if(t.value.trim())n[t.dataset.crewNote]=t.value;else delete n[t.dataset.crewNote];S.draft.crewNotes=n;if(!S.dirty){S.dirty=true;renderChrome();}return;}
  if((t.dataset.extraName!==undefined||t.dataset.extraAmt!==undefined)&&S.draft&&isAdmin()){const l=S.draft.extras=(S.draft.extras||[]).map(x=>Object.assign({},x)),k=Number(t.dataset.extraName??t.dataset.extraAmt);if(l[k]){if(t.dataset.extraName!==undefined)l[k].name=t.value;else l[k].amount=moneyVal(t.value)||0;}
    if(!S.dirty){S.dirty=true;renderChrome();}const et=$('ex-total');if(et)et.innerHTML=exTotTxt(S.draft);refreshFinSums(S.draft);if(t.dataset.extraAmt!==undefined&&t.dataset.money==='big')moneyBigFmt(t);return;}   // az összeg gépelés közben is ezres tagolással (20 000)
  if(S.draft&&!ro()&&(t.dataset.field!==undefined||t.dataset.feeI!==undefined||t.dataset.fin))histTyping((t.dataset.field||'')+'|'+(t.dataset.feeI||'')+'|'+(t.dataset.feeK||'')+'|'+(t.dataset.fin||''));
  if(t.dataset.field!==undefined&&S.draft&&!ro()&&t.tagName!=='SELECT'){S.draft[t.dataset.field]=t.type==='number'?(t.value===''?null:num(t.value)):t.value;if(!S.dirty){S.dirty=true;renderChrome();}return;}
  if((t.dataset.feeI!==undefined||t.dataset.fin)&&S.draft&&!ro()){
    const val=prodBase(S.draft);   /* hatékonyság / keret: a szervezői jutalék (és a továbbszámlázott) utáni összegből */
    if(t.dataset.fin==='budgetPct'){let v=String(t.value).replace(/[^\d,.]/g,'').replace('.',',');if(t.value!==v)t.value=v;const n=parseFloat(v.replace(',','.'));
      S.draft.budgetMode=v===''?'':'pct';S.draft.budgetVal=v===''||!isFinite(n)?'':Math.min(100,n);const o=$('f-budgetFt');if(o)o.value=S.draft.budgetVal!==''&&val>0?moneyFmt(Math.round(val*S.draft.budgetVal/100)):'';}
    else if(t.dataset.fin==='budgetFt'){const dg=String(t.value).replace(/\D/g,'');S.draft.budgetMode=dg===''?'':'ft';S.draft.budgetVal=dg===''?'':Math.min(9999999999,Number(dg));const o=$('f-budgetPct');if(o)o.value=dg!==''&&val>0?pctInFmt(S.draft.budgetVal/val*100):'';}
    else if(t.dataset.fin==='projectValue'){const dg=String(t.value).replace(/\D/g,'');S.draft.projectValue=dg===''||Number(dg)===0?null:Math.min(9999999999,Number(dg));const nv=prodBase(S.draft);   // 0 Ft helyett a „Nem fizetős” pipa

      if(S.draft.budgetMode==='pct'){const o=$('f-budgetFt');if(o)o.value=nv>0&&S.draft.budgetVal!==''?moneyFmt(Math.round(nv*S.draft.budgetVal/100)):'';}else if(S.draft.budgetMode==='ft'){const o=$('f-budgetPct');if(o)o.value=nv>0?pctInFmt(num(S.draft.budgetVal)/nv*100):'';}}

    else{const fees=S.draft.fees=(S.draft.fees||[]).map(x=>Object.assign({},x)),f=fees[Number(t.dataset.feeI)];if(f){const k=t.dataset.feeK;
      if(k.startsWith('day:')){f.dayAmounts=Object.assign({},f.dayAmounts||{});const v=moneyVal(t.value);if(v==='')delete f.dayAmounts[k.slice(4)];else f.dayAmounts[k.slice(4)]=v;f.amount=feeDaySum(S.draft,f);}
      else if(k==='onsite'){f.amount=num(moneyVal(t.value))+postAmt(f);}
      else if(k==='post'){const old=postAmt(f);f.post=moneyVal(t.value);f.amount=f.dayAmounts&&projDays(S.draft).length?feeDaySum(S.draft,f):Math.max(0,num(f.amount)-old)+postAmt(f);}
      else if(k==='amount'||k==='rent')f[k]=moneyVal(t.value);else{f[k]=t.value;if(k==='name'){const c=S.crew.find(x=>x.name===t.value.trim());f.crewId=c?c.id:'';}}}}
    if(!S.dirty){S.dirty=true;renderChrome();}
    refreshFinSums(S.draft);   // egységes, azonnali frissítés minden részösszesítőnél
  }
  if(t.dataset.money==='big'){moneyBigFmt(t);return;}
  if(t.dataset.money){const pos=t.value.length-t.selectionStart;const v=moneyVal(t.value),neg=t.name==='it_price'&&/^\s*[-−]/.test(t.value);t.value=(neg?'-':'')+(neg&&v===''?'':moneyFmt(v));try{const p=Math.max(0,t.value.length-pos);t.setSelectionRange(p,p);}catch(e){}return;}
  if(t.id==='q-projects'){S.pf.q=t.value;render(true);}
  else if(t.id==='q-crew'){S.cf.q=t.value;render(true);}
  else if(t.id==='q-inv'){S.inf.q=t.value;render(true);}
  else if(t.id==='q-cl'){S.clf.q=t.value;render(true);}
  else if(t.id==='pay-month'){setMonthAll(t.value);render(true);}
  else if(t.id==='add-eq-qty'){S.addEq.qty=t.value;}
});
/* telefonmező: országhívószám + szám → egy érték */
function phSync(row,commit){const v=phJoin(row.querySelector('.ph-cc').dataset.cc||'+36',row.querySelector('.ph-num').value),[kind,k]=row.dataset.ph.split(':');
  if(kind==='n'){const h=row.querySelector('input[type=hidden]');if(h)h.value=v;}else if(commit&&S.draft&&(S.draft[k]||'')!==v)setDraft({[k]:v});}
/* gépelés közben tagolja a magyar számot: 20 123 4567, Budapesten 1 234 5678 */
function phLive(t){const before=t.value.slice(0,t.selectionStart||0).replace(/\D/g,'').length;let d=t.value.replace(/\D/g,'');
  if(/^06/.test(d))d=d.slice(2);else if(/^36/.test(d)&&d.length>9)d=d.slice(2);
  d=d.slice(0,9);const g=d[0]==='1'?[1,3,4]:[2,3,4];let out='',i=0;for(const n of g){if(i>=d.length)break;out+=(out?' ':'')+d.slice(i,i+n);i+=n;}
  if(out===t.value)return;t.value=out;let c=0,k=0;while(c<out.length&&k<before){if(/\d/.test(out[c]))k++;c++;}try{t.setSelectionRange(c,c);}catch(_){}}
document.addEventListener('input',e=>{const r=e.target.closest&&e.target.closest('.phone-row');if(r){if(e.target.classList.contains('ph-num')&&!e.isComposing&&(r.querySelector('.ph-cc').dataset.cc||'+36')==='+36')phLive(e.target);phSync(r,false);}});
document.addEventListener('change',e=>{
  const t=e.target,d=S.draft;
  {const r=t.closest&&t.closest('.phone-row');if(r){if(t.tagName==='SELECT')try{t.blur();}catch(_){}phSync(r,true);return;}}
  if(t.tagName==='SELECT'&&t.id!=='viewAs')try{t.blur();}catch(_){}   // tableten (iPad) a kiválasztás után zárjuk be a listát
  if(t.id==='log-user'){S.logTab=t.value;render(true);return;}
  if(t.dataset.clientSel&&d){if(t.value==='__new'){t.value=d.client||'';newClientModal();return;}
    const it=knownClients('').find(c=>c.company===t.value),patch={client:t.value,clientTax:it?it.tax:'',clientAddress:it?it.address:''};if(it&&(it.name||it.phone||it.email)){patch.contactName=it.name;patch.contactPhone=it.phone;patch.contactEmail=it.email;}setDraft(patch);return;}
  if(t.id==='m-clientSel'){const n=$('m-clientNew');if(n){const on=t.value==='__new';n.style.display=on?'':'none';if(on)$('m-clientTax').focus();}
    const it=knownClients('').find(c=>c.company===t.value),set=(id,v)=>{const e2=$(id);if(e2&&!e2.value&&v)e2.value=v;};
    if(it){set('m-contactName',it.name);set('m-contactEmail',it.email);const ph=$('m-contactPhone');if(ph&&!ph.value&&it.phone){const pr2=phParse(it.phone);ph.value=pr2.n;const hid=document.querySelector('input[type=hidden][name=contactPhone]');if(hid)hid.value=phJoin(pr2.cc,pr2.n);}}
    return;}
  if(t.dataset.field!==undefined&&d){const fv=fieldValue(t);if(t.tagName!=='SELECT'&&String(d[t.dataset.field]??'')===String(fv??'')&&!['date','endDate','client'].includes(t.dataset.field)){renderChrome();return;}setDraft(Object.assign({[t.dataset.field]:fv},t.dataset.field==='eventType'&&fv==='Videóvágás'?{endDate:''}:{}));return;}   // gépelt szövegnél már a draftban van – ne rajzoljuk újra (különben elveszhet a következő kattintás)
  if(t.dataset.flag&&d){const k=t.dataset.flag,ch={[k]:t.checked};
    if(t.checked&&(REC_CAMS.some(c=>c.k===k)||REC_LIVE.some(c=>c.k===k))&&!num(d.er_rooms))ch.er_rooms=1;   // rögzítési opció → legalább 1 terem
    if(k==='x_vago'){Object.assign(ch,onsiteCutCh(d,t.checked));}
    setDraft(ch);return;}
  if(t.dataset.leadRemote&&d){const iv=(d.invites||{})[d.lead];if(iv&&iv.st==='yes'){t.checked=!t.checked;toast('Már elfogadta a meghívást – a beosztás jellege nem módosítható',true);return;}setDraft({leadRemote:t.checked});return;}
  if(t.dataset.editOnsite&&d){const cid=t.dataset.editOnsite,K='f_x_vago',et=etWithField(d);   // csak ennek a vágónak a jelölője
    if(!fieldOwners(d,'x_vago').length&&d.editOnsite)cutterIds(d).forEach(id=>{if(id!==cid&&(d.crew||[]).some(a=>a.crewId===id&&a.role==='Vágó'))et[id]=(et[id]||[]).concat([K]);});   // régi (projekt szintű) jelölés → a többiek megtartják
    et[cid]=(et[cid]||[]).filter(x=>x!==K);if(t.checked)et[cid].push(K);if(!et[cid].length)delete et[cid];
    const any=Object.keys(et).some(id=>(et[id]||[]).includes(K));setDraft({editTasks:et,x_vago:any,editOnsite:any});return;}
  if(t.dataset.free&&d&&isAdmin()){setDraft({projectValue:t.checked?0:null});if(!t.checked)setTimeout(()=>{const e=$('f-projectValue');if(e)e.focus();},0);return;}
  if(t.dataset.multi&&d){if(t.checked){d._multi=true;setDraft({endDate:d.endDate||(validISO(d.date)?addDays(d.date,1):'')});setTimeout(()=>{const e=$('f-endDate');if(e)e.focus();},0);}else{d._multi=false;setDraft({endDate:''});}return;}
  if((t.dataset.feeI!==undefined||t.dataset.fin)&&d){if(t.dataset.feeI!==undefined){const f=(d.fees||[])[Number(t.dataset.feeI)];if(f&&isOther(f)&&!(d.fees||[]).some(g=>isOther(g)&&otherEmpty(g))){d.fees=orderFees(d.fees);setTimeout(()=>render(true),0);}}   // kitöltött egyéb sor után új üres sor
    return;}
  if(t.dataset.stepK&&d){const k=t.dataset.stepK,min=num(t.dataset.min),max=num(t.dataset.max);let n=parseInt(String(t.value).replace(/\D/g,''),10);if(!isFinite(n))n=min;n=Math.max(min,Math.min(max,n));
    setDraft(k==='foto_db'?{foto_db:n}:stepPatch(d,k,n));return;}
  if(t.dataset.crewAddrole!==undefined&&d){if(!t.value)return;if(t.value==='Projektvezető'){setDraft({lead:t.dataset.crewAddrole});return;}const crew=clone(d.crew||[]);if(!crew.some(a=>a.crewId===t.dataset.crewAddrole&&a.role===t.value))crew.push({crewId:t.dataset.crewAddrole,role:t.value});setDraft({crew});slotAutoFill(t.dataset.crewAddrole,t.value);return;}
  if(t.dataset.crewRole!==undefined&&d){const crew=clone(d.crew||[]);crew[Number(t.dataset.crewRole)].role=t.value;setDraft({crew});slotAutoFill(crew[Number(t.dataset.crewRole)].crewId,t.value);return;}
  if(t.dataset.eqI!==undefined&&d){const q=Math.max(1,Math.round(num(t.value)||1));const equipment=clone(d.equipment||[]);const ex=equipment[Number(t.dataset.eqI)];if(ex){ex.qty=q;setDraft({equipment});}return;}
  if(t.id==='add-crew-role'){S.addCrew.role=t.value;render(true);setTimeout(()=>{const e=$('add-crew-person'),ci=e&&e.parentNode&&e.parentNode.querySelector('.cmb-in');if(ci)ci.focus();else if(e)e.focus();},60);return;}
  if((t.id==='add-crew-person'||(t.dataset&&t.dataset.slotRole))&&d){const id=t.value;if(!id)return;const role=opFix(d,t.dataset&&t.dataset.slotRole?t.dataset.slotRole:($('add-crew-role').value||'Operatőr'));const c=crewById(id);   // a betöltetlen szerepkör-kártya választója is ide fut
    if(role==='Projektvezető'){setDraft({lead:id});toast((c?c.name:'')+' projektvezető');return;}
    const crew=clone(d.crew||[]),day=projDays(d).includes(S.crewDay)?S.crewDay:'',was=crew.some(a=>a.crewId===id)||d.lead===id;
    if(day){const all=projDays(d),cd=Object.assign({},d.crewDays||{});let cur=was?crewDaysOf(d,id).slice():[];if(!cur.includes(day))cur.push(day);
      if(cur.length===all.length)delete cd[id];else cd[id]=all.filter(x=>cur.includes(x));
      if(!crew.some(a=>a.crewId===id&&a.role===role))crew.push({crewId:id,role});setDraft({crew,crewDays:cd});toast((c?c.name:'')+' beosztva a '+(all.indexOf(day)+1)+'. napra: '+role);return;}
    if(crew.some(a=>a.crewId===id&&a.role===role)){toast('Már be van osztva ebben a szerepben.',true);render(true);return;}
    crew.push({crewId:id,role});setDraft({crew});toast((c?c.name:'')+' beosztva: '+role);slotAutoFill(id,role);return;}
  if(t.dataset.eqAuto!==undefined&&d&&t.value==='__rent'){const key=t.dataset.eqAuto;t.value='';rentalModal(key);return;}
  if(t.dataset.eqAuto!==undefined&&d&&t.value==='__own'){const key=t.dataset.eqAuto;t.value='';ownGearModal(key);return;}
  if(t.dataset.eqAuto!==undefined&&d&&t.value==='__new'){const key=t.dataset.eqAuto;t.value='';itemModal(null,saved=>{if(!S.draft)return;const equipment=clone(S.draft.equipment||[]);equipment.push({itemId:saved.id,qty:1,crewId:key});setDraft({equipment});toast('Felvéve a leltárba és hozzárendelve: '+saved.name);});return;}
  if(t.dataset.eqAuto!==undefined&&d){const id=t.value;if(!id)return;const key=t.dataset.eqAuto,equipment=clone(d.equipment||[]);
    let moved=false;if(key){const ui=equipment.findIndex(e=>e.itemId===id&&!e.crewId&&num(e.qty)>0);if(ui>=0){moved=true;equipment[ui].qty=num(equipment[ui].qty)-1;if(equipment[ui].qty<=0)equipment.splice(ui,1);}}   // a senkihez nem rendelt darab kerül hozzá (nem foglal újat)
    const ex=equipment.find(e=>e.itemId===id&&(e.crewId||'')===key);
    const et=key?eqSlotClaim(d,id,key):null;
    if(et&&!moved){/* terem kameraszögén lévő eszköz: nem foglalunk új darabot, hanem átkerül az új emberhez (a szöggel együtt) */
      const prev=equipment.find(e=>e.itemId===id&&(e.crewId||'')!==key);if(prev){const pc=prev.crewId;if(num(prev.qty)>1)prev.qty=num(prev.qty)-1;else equipment.splice(equipment.indexOf(prev),1);
        if(ex)ex.qty=num(ex.qty)+1;else equipment.push({itemId:id,qty:1,crewId:key});setDraft({equipment,editTasks:et});const it=itemById(id),c=crewById(key),o=crewById(pc);toast((it?it.name:'Eszköz')+' → '+(c?c.name:'')+(o?' (eddig '+o.name+' vitte – a Szolgáltatásoknál is átírva)':''));return;}}
    if(ex)ex.qty=num(ex.qty)+1;else equipment.push({itemId:id,qty:1,crewId:key});setDraft(et?{equipment,editTasks:et}:{equipment});if(moved){const it=itemById(id),c=crewById(key);toast((it?it.name:'Eszköz')+' → '+(c?c.name:'')+' (a senkihez nem rendeltek közül)');}return;}
  if(t.id==='add-eq-item'){S.addEq.item=t.value;return;}
  if(t.id==='crew-role-filter'){S.cf.role=t.value;render(true);return;}
  if(t.id==='inv-cat'){S.inf.cat=t.value;render(true);return;}
  if(t.id==='inv-cond'){S.inf.cond=t.value;render(true);return;}
});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.classList&&e.target.classList.contains('step-in')){e.preventDefault();e.target.blur();return;}
  if((e.ctrlKey||e.metaKey)&&S.draft&&S.projectId&&S.tab==='projektek'&&!ro()&&!$('modalRoot').innerHTML){const k=e.key.toLowerCase();
    if(k==='z'&&!e.shiftKey){e.preventDefault();histStep(-1);return;}
    if((k==='z'&&e.shiftKey)||k==='y'){e.preventDefault();histStep(1);return;}}
  else if((e.ctrlKey||e.metaKey)&&!e.altKey&&!(S.draft&&S.projectId&&S.tab==='projektek')&&!$('modalRoot').innerHTML&&!(e.target&&(e.target.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)))&&!ro()){const k=e.key.toLowerCase();
    if(k==='z'&&!e.shiftKey){e.preventDefault();opStep(-1);return;}
    if((k==='z'&&e.shiftKey)||k==='y'){e.preventDefault();opStep(1);return;}}if((e.ctrlKey||e.metaKey)&&!e.altKey&&e.key.toLowerCase()==='s'&&!(S.draft&&!ro())){e.preventDefault();const a=document.activeElement;if(a&&a.blur&&/^(INPUT|TEXTAREA)$/.test(a.tagName)){a.dispatchEvent(new Event('change',{bubbles:true}));}toast('✓ Minden mentve');return;}   /* projekten kívül se nyíljon meg a böngésző „Weboldal mentése” ablaka – itt minden magától mentődik */
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'&&S.draft&&!ro()){e.preventDefault();commitActive();if(S.dirty)saveChecked();else setTimeout(()=>{if(!S.dirty)toast('✓ Minden mentve');},300);/* a külön mentődő mezők (pl. jutalék %, hatékonyság) a mezőből kilépve maguk mentenek */}});

/* A helyszíni munka napja még nem jött el: addig nem lehet utómunkára (vagy tovább) lépni */
function siteFuture(d){return !!d&&!editOnly(d)&&validISO(d.date)&&d.date>todayISO()&&['','egyeztetes','tervezes','helyszin'].includes(d.status||'');}
function siteFutureMsg(d){return `A helyszíni munka napja (${fmtShort(d.date)}) még nem jött el – a projekt csak utána léphet utómunkára.`;}

/* Napok hozzáadása / törlése / módosítása (Alapadatok) */
function setDays(L){const d=S.draft;if(!d)return;L=L.filter(x=>x&&x.d).sort((a,b)=>a.d<b.d?-1:1);const last=L[L.length-1];setDraft({days:L,endDate:last?last.d:'',lastStartTime:last?last.s||'':'',lastEndTime:last?last.e||'':''});}
ACT['day-add']=()=>{const d=S.draft;if(!d||!validISO(d.date))return;const L=daysOf(d).slice(),last=L.length?L[L.length-1]:{d:d.date,s:d.startTime||'',e:d.endTime||''};L.push({d:addDays(last.d,1),s:last.s,e:last.e});setDays(L);};
ACT['day-del']=b=>{const d=S.draft;if(!d)return;const L=daysOf(d).slice();L.splice(Number(b.dataset.i),1);setDays(L);};
document.addEventListener('change',e=>{const t=e.target;if(!t.dataset||t.dataset.dayI===undefined||!S.draft)return;const L=daysOf(S.draft).map(x=>Object.assign({},x)),i=Number(t.dataset.dayI);if(!L[i])return;
  L[i][t.dataset.dayF]=t.value;if(t.dataset.dayF==='d'&&validISO(S.draft.date)&&t.value<=S.draft.date){toast('A további nap az első nap után legyen.',true);render(true);return;}setDays(L);});

/* Stábkártya ⚙️ menü: távolról vezeti, helyszíni vágó, meghívó, projektvezető, levétel. Elfogadott meghívás után a beosztás jellege (távoli / helyszíni) már nem módosítható. */
function crewGearClose(){const m=document.getElementById('crewGearMenu');if(m)m.remove();}
ACT['crew-gear']=b=>{const d=S.draft;if(!d)return;const was=document.getElementById('crewGearMenu');crewGearClose();if(was&&was.dataset.cid===b.dataset.id)return;
  const cid=b.dataset.id,iv=(d.invites||{})[cid],acc=!!(iv&&iv.st==='yes'),lead=d.lead===cid,cut=(d.crew||[]).some(a=>a.crewId===cid&&a.role==='Vágó'),me=cid===(S.me&&S.me.crewId),lockTip='Már elfogadta a meghívást – a beosztás jellege nem módosítható';
  const it=(act,lbl,o={})=>`<button type="button" class="cg-it${o.dis?' dis':''}${o.bad?' bad':''}${o.chk?' on':''}" data-cg="${act}"${o.tip?` data-tip="${esc(o.tip)}"`:''}>${lbl}${o.chk?'<span class="cg-on">✓ be</span>':''}</button>`;
  const h=[lead?it('remote','🛰️ Távolról vezeti',{chk:!!d.leadRemote,dis:acc,tip:acc?lockTip:'Nem kell a helyszínen lennie, így nem ütközik más munkával'}):'',
    cut?it('onsite','📍 Helyszíni vágó',{chk:onsiteCut(d,cid),dis:acc,tip:acc?lockTip:'A helyszínen vág (különben otthonról dolgozik)'}):'',
    iv&&iv.st==='invited'&&(iv.at||iv.pre)&&!me?it('resend',iv.pre?'↻ Előfoglalás újraküldése':'↻ Meghívó újraküldése'):'',
    !lead?it('lead','★ Projektvezetőnek jelölöm'):'',
    '<hr>',it('addrole','➕ Új szerepkör hozzáadása'),((d.lead===cid?1:0)+(d.crew||[]).filter(a=>a.crewId===cid).length>1)?it('rmrole','➖ Szerepkör eltávolítása'):'',(d.crew||[]).some(a=>a.crewId===cid)?it('role','🔁 Szerepkör cseréje'):'',it('swap','👤 Beosztás átadása másnak'),
    (d.equipment||[]).some(e=>e.crewId===cid)&&projById(d.id)?it('eqlist','✉️ Eszközlista küldése neki'):'',
    it('vcf','📇 Névjegy'),isAdmin()?it('fee','💰 Díj megadása'):'',isAdmin()&&projById(d.id)?it('pen','🚨 Díjcsökkentés'):'',
    '<hr>',it('remove','🗑️ Levétel a projektről',{bad:true})].join('');
  const m=document.createElement('div');m.id='crewGearMenu';m.className='cg-menu';m.dataset.cid=cid;m.innerHTML=h;document.body.appendChild(m);
  const r=b.getBoundingClientRect();m.style.top=(window.scrollY+r.bottom+4)+'px';m.style.left=Math.max(8,window.scrollX+r.right-m.offsetWidth)+'px';
  m.addEventListener('click',e=>{const x=e.target.closest('[data-cg]');if(!x)return;e.stopPropagation();if(x.classList.contains('dis')){toast(lockTip,true);return;}const a=x.dataset.cg;crewGearClose();
    if(a==='remote'){setDraft({leadRemote:!S.draft.leadRemote});return;}
    if(a==='onsite'){const t=document.createElement('input');t.type='checkbox';t.dataset.editOnsite=cid;t.checked=!onsiteCut(S.draft,cid);t.style.display='none';document.body.appendChild(t);t.dispatchEvent(new Event('change',{bubbles:true}));t.remove();return;}
    if(a==='resend'){const iv2=(d.invites||{})[cid];ACT['crew-invite']({dataset:{id:cid,pre:iv2&&iv2.pre?'1':''},disabled:false});return;}
    if(a==='lead'){const btn=document.querySelector(`[data-action="make-lead"][data-id="${CSS.escape(cid)}"]`);if(btn)btn.click();return;}
    if(a==='role'){crewRoleSwap(cid);return;}
    if(a==='addrole'){crewRoleAdd(cid);return;}
    if(a==='rmrole'){crewRoleRemove(cid);return;}
    if(a==='swap'){crewHandover(cid);return;}
    if(a==='eqlist'){sendListModal(cid);return;}
    if(a==='vcf'){ACT.vcf({dataset:{cid}});return;}
    if(a==='pen'){penModal(cid);return;}
    if(a==='fee'){const mp=document.querySelector('.money-panel,details[data-fold="money"]');if(mp&&mp.tagName==='DETAILS')mp.open=true;setTimeout(()=>{const i=(S.draft.fees||[]).findIndex(f=>f.crewId===cid),el=i>=0?$('fee-'+i+'-amount'):null;if(el){el.scrollIntoView({block:'center'});el.focus();el.select&&el.select();}else toast('Még nincs díjsora – mentés után jelenik meg a Pénzügyekben.',true);},120);return;}
    if(a==='remove')ACT['crew-person-remove']({dataset:{id:cid}});});};
/* Szerepkör cseréje: az egyik szerepköre helyett másik (elfogadott meghívásnál az új szerepkört külön el kell fogadnia) */
/* ⚙️ → Új szerepkör hozzáadása: ugyanaz a munkatárs még egy szerepkörben (elfogadott meghívásnál az új szerepkört külön el kell fogadnia) */
function crewRoleAdd(cid){const d=S.draft;if(!d)return;const c=crewById(cid),have=rolesOfCrew_(d,cid),opts=projRoles(d).filter(r=>!have.includes(r)&&!(r==='Projektvezető'&&d.lead));
  openModal('Új szerepkör – '+(c?c.name:''),`<div class="field full"><label for="m-radd">Szerepkör</label><select class="inp" id="m-radd" name="role" data-cmb="Válassz szerepkört…"><option value=""></option>${opts.map(r=>`<option>${esc(r)}</option>`).join('')}</select></div>
    <p class="hint" style="margin:6px 0 0">Jelenleg: ${esc(have.join(', ')||'—')}. ${crewPast(d)?'A helyszíni munka már lezajlott – ez utólagos javítás, nem kell újra meghívni.':((d.invites||{})[cid]||{}).st==='yes'&&((d.invites||{})[cid]||{}).via!=='self'?'Már elfogadta a meghívást – az új szerepkörre külön meghívót kap („Meghívás · új szerepkör”), a korábbi megmarad.':''} Az eladó értékesítő jutaléka a Pénzügyek → Értékesítés részben adható meg; itt a <b>Helyszíni értékesítő</b> szerepkör választható.</p>`,
    {submitLabel:'Hozzáadás',noDraft:true,submit:fd=>{const role=String(fd.get('role')||'');if(!role){toast('Válassz szerepkört.',true);return;}if(role==='Projektvezető'){closeModal();setDraft({lead:cid});toast('Projektvezető lett – mentsd a módosítást');return;}
      const crew=clone(d.crew||[]);crew.push({crewId:cid,role});closeModal();setDraft({crew});if(typeof slotAutoFill==='function')slotAutoFill(cid,role);toast(role+' szerepkör hozzáadva – mentsd a módosítást');}});
  if(typeof cmbAuto==='function')cmbAuto();setTimeout(()=>{const w=$('m-radd'),i=w&&w.closest('.cmb')&&w.closest('.cmb').querySelector('input');if(i)i.focus();},60);}   /* a lista azonnal lenyílik */
function crewRoleSwap(cid){const d=S.draft;if(!d)return;const mine=(d.crew||[]).map((a,i)=>({a,i})).filter(x=>x.a.crewId===cid);if(!mine.length)return;const c=crewById(cid);
  openModal('Szerepkör cseréje – '+(c?c.name:''),`${mine.length>1?`<div class="field full"><label for="m-rfrom">Melyik szerepkör helyett?</label><select class="inp" id="m-rfrom" name="from" data-cmb="Szerepkör…">${mine.map(x=>`<option value="${x.i}">${esc(posLabel(x.a.role))}</option>`).join('')}</select></div>`:`<p class="hint" style="margin:0 0 8px">Jelenleg: <b>${esc(posLabel(mine[0].a.role))}</b></p><input type="hidden" name="from" value="${mine[0].i}">`}
    <div class="field full"><label for="m-rto">Új szerepkör</label><select class="inp" id="m-rto" name="to" data-cmb="Válassz szerepkört…"><option value=""></option>${projRoles(d).filter(r=>!mine.some(x=>x.a.role===r)).map(r=>`<option>${esc(r)}</option>`).join('')}</select></div>${((d.invites||{})[cid]||{}).st==='yes'?'<p class="hint" style="margin:6px 0 0">Már elfogadta a meghívást: az új szerepkört mentés után külön el kell fogadnia.</p>':''}`,
    {submitLabel:'Csere',noDraft:true,submit:fd=>{const i=Number(fd.get('from')),to=String(fd.get('to')||'');if(!to){toast('Válaszd ki az új szerepkört.',true);return;}const crew=clone(d.crew||[]);if(!crew[i])return;crew[i].role=to;closeModal();setDraft({crew});toast('Szerepkör cserélve – mentsd a módosítást');}});}
/* Beosztás átadása: ugyanazok a szerepkörök, feladatok és eszközök egy másik munkatárshoz */
function crewHandover(cid){const d=S.draft;if(!d)return;const c=crewById(cid),ids=new Set([d.lead].concat((d.crew||[]).map(a=>a.crewId)));
  const cand=(S.crew||[]).filter(x=>!x.inactive&&!ids.has(x.id)).sort((a,b)=>String(a.name).localeCompare(String(b.name),'hu'));
  openModal('Beosztás átadása – '+(c?c.name:''),`<p class="hint" style="margin:0 0 8px">Az új munkatárs megkapja a szerepköreit, a vágói feladatait és a nála lévő eszközöket. A meghívást neki külön kell elküldeni.</p><div class="field full"><label for="m-ho">Kinek adod át?</label><select class="inp" id="m-ho" name="to" data-cmb="Kezdd el gépelni a nevet…" data-cmb-sub="crew"><option value=""></option>${cand.map(x=>`<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('')}</select></div>`,
    {submitLabel:'Átadás',noDraft:true,submit:fd=>{const to=String(fd.get('to')||'');if(!to){toast('Válaszd ki, kinek adod át.',true);return;}const go=()=>{const d=S.draft;
      const crew=(d.crew||[]).map(a=>a.crewId===cid?Object.assign({},a,{crewId:to}):a),equipment=(d.equipment||[]).map(e=>e.crewId===cid?Object.assign({},e,{crewId:to}):e),et=etWithField(d);if(et[cid]){et[to]=(et[to]||[]).concat(et[cid]);delete et[cid];}
      const ch={crew,equipment,editTasks:et};if(d.lead===cid)ch.lead=to;setDraft(ch);toast('Átadva '+((crewById(to)||{}).name||'')+' részére – mentés után küldd ki neki a meghívót');};
      closeModal();acceptedPosGate_(cid,rolesOfCrew_(d,cid),go);}});}   /* elfogadott meghívásnál: ugyanaz, mint a levételnél – megerősítés, értesítő e-mail, 7 napon belül lemondási díj (Ervin, 2026-11-30) */
document.addEventListener('click',e=>{if(e.target.closest&&!e.target.closest('#crewGearMenu')&&!e.target.closest('[data-action="crew-gear"]'))crewGearClose();},true);
/* Projektfejléc ⚙️ „Projekt beállításai” menü: a fejlécben renderelt <template> elemei (névmódosítás, projektmappa, részletek, naptár, lemondás, törlés) a body-ba kerülnek, így a mobilon görgethető gombsor nem vágja le. Az elemek a megszokott data-action akciókat hívják. */
function projGearClose(){const m=document.getElementById('projGearMenu');if(m)m.remove();document.querySelectorAll('.proj-gear[aria-expanded]').forEach(x=>x.removeAttribute('aria-expanded'));}
ACT['proj-gear']=b=>{const was=document.getElementById('projGearMenu');projGearClose();if(was)return;const t=b.parentNode&&b.parentNode.querySelector('template.pg-tpl');if(!t)return;
  const m=document.createElement('div');m.id='projGearMenu';m.className='cg-menu pg-menu';m.setAttribute('role','menu');m.innerHTML='<div class="cg-h">Projekt beállításai</div>'+t.innerHTML;document.body.appendChild(m);b.setAttribute('aria-expanded','true');
  const r=b.getBoundingClientRect();m.style.top=(window.scrollY+r.bottom+4)+'px';m.style.left=Math.max(8,window.scrollX+r.right-m.offsetWidth)+'px';
  m.addEventListener('click',e=>{if(e.target.closest('.cg-it'))setTimeout(projGearClose,0);});};   /* előbb lefut az elem saját akciója, utána csukódik */
document.addEventListener('click',e=>{if(e.target.closest&&!e.target.closest('#projGearMenu')&&!e.target.closest('[data-action="proj-gear"]'))projGearClose();},true);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.getElementById('projGearMenu'))projGearClose();});

/* lezárt (véglegesített) eszközlista: szerepkör / ember levétele csak feloldás után */
function eqLockGuard_(d){if(!ro()&&eqFinalState(d)==='ok'&&!(S.eqEdit||{})[d.id]){toast('Az eszközök véglegesítve – a módosításhoz előbb oldd fel (🔓 Feloldás a Stáb és eszközök alján).',true);return true;}return false;}

/* ⚙️ → Szerepkör eltávolítása: a munkatárs egyik szerepköre lekerül (a többi marad); a meglévő szabályok (elfogadott meghívás, lakat) érvényesek */
function crewRoleRemove(cid){const d=S.draft;if(!d||eqLockGuard_(d))return;const L=[];if(d.lead===cid)L.push({k:'lead',lbl:'Projektvezető'});(d.crew||[]).forEach((a,i)=>{if(a.crewId===cid)L.push({k:String(i),lbl:a.role||'Szerepkör'});});
  if(L.length<2){toast('Ez az egyetlen szerepköre – a projektről a „Levétel a projektről” menüponttal veheted le.',true);return;}
  const go=k=>{if(k==='lead')ACT['lead-remove']();else ACT['crew-remove']({dataset:{i:k}});};
  /* minden szerepköre rögtön látszik, mindegyiken ×  (Ervin, 2026-12-04) */
  const c=crewById(cid);window._rmRoleGo=go;openModal('Szerepkörei – '+(c?c.name:''),`<p class="hint" style="margin:0 0 10px">Kattints a × gombra annál a szerepkörnél, amelyiket leveszed. A többi marad.</p><div class="rm-roles">${L.map(x=>`<span class="rm-role"><span>${esc(x.lbl)}</span><button type="button" class="rm-role-x" data-action="rm-role-x" data-k="${esc(x.k)}" aria-label="${esc(x.lbl)} levétele" data-tip="${esc(x.lbl)} levétele">×</button></span>`).join('')}</div>`,
    {cancelLabel:'Bezárás',noDraft:true});}
ACT['rm-role-x']=b=>{const k=b.dataset.k,go=window._rmRoleGo;closeModal();if(go)go(k);};

/* Felnyitott (korábban lezárt) projektek – hogy vissza lehessen zárni ugyanarra a dátumra. Böngészőnként megjegyezve. */
function unlockAll(){try{return JSON.parse(localStorage.getItem('lm_unlocked')||'{}')||{};}catch(e){return S._unl||{};}}
function unlockGet(id){return unlockAll()[id]||null;}
function unlockMark(id,v){const m=unlockAll();if(v)m[id]=v;else delete m[id];S._unl=m;try{localStorage.setItem('lm_unlocked',JSON.stringify(m));}catch(e){}}
/* Országhívószám választása (Ervin, 2026-11-28): a zászlóra kattintva kereshető lista (ország neve, kód, hívószám) */
{const ccName=c=>{try{return new Intl.DisplayNames(['hu'],{type:'region'}).of(c)||c;}catch(e){return c;}};let CC_ROW=null;
  const ccList=q=>{const Q=String(q||'').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/^\+/,'');
    const L=PH_CC.map(([c,f,d])=>({c,f,d,n:ccName(c)})).filter(x=>!Q||(x.n+' '+x.c+' '+x.d).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').includes(Q)||x.d.slice(1).startsWith(Q));
    return L.map(x=>`<button type="button" class="addr-item cc-item" data-cc="${x.d}"><b>${x.f} ${esc(x.n)}</b><small>${x.d}</small></button>`).join('')||'<div class="hs-empty">Nincs ilyen ország.</div>';};
  const open=row=>{CC_ROW=row;const sp=row.querySelector('.ph-cc');pickShow(sp,`<div class="cc-q-wrap"><input class="inp cc-q" type="text" placeholder="Ország vagy hívószám…" autocomplete="off"></div><div class="cc-l">${ccList('')}</div>`);
    const b=$('hsBox');if(b){b.style.width=Math.max(260,sp.getBoundingClientRect().width)+'px';b.classList.add('cc-box');const q=b.querySelector('.cc-q');if(q){q.focus();q.addEventListener('input',()=>{b.querySelector('.cc-l').innerHTML=ccList(q.value);});q.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();pickClose();}if(e.key==='Enter'){e.preventDefault();const f=b.querySelector('.cc-item');if(f)f.dispatchEvent(new MouseEvent('mousedown',{bubbles:true}));}});}}};
  document.addEventListener('click',e=>{const sp=e.target.closest&&e.target.closest('.phone-row .ph-cc');if(!sp)return;const row=sp.closest('.phone-row'),num=row.querySelector('.ph-num');if(num&&num.disabled)return;e.preventDefault();setTimeout(()=>open(row),0);},true);   // a kattintás lefutása után (más „kívülre kattintás” bezáró ne zárja be rögtön)
  document.addEventListener('mousedown',e=>{const it=e.target.closest&&e.target.closest('.cc-item');if(!it||!CC_ROW)return;e.preventDefault();e.stopPropagation();const row=CC_ROW,sp=row.querySelector('.ph-cc'),d=it.dataset.cc;
    sp.dataset.cc=d;sp.innerHTML=((PH_CC.find(x=>x[2]===d)||['',''])[1])+' '+d;pickClose();CC_ROW=null;const num=row.querySelector('.ph-num');if(num){num.focus();}phSync(row,true);},true);
  document.addEventListener('mousedown',e=>{if(!CC_ROW)return;if(e.target.closest&&(e.target.closest('#hsBox')||e.target.closest('.ph-cc')))return;pickClose();CC_ROW=null;},true);}

/* szerepkör levétele értesítő e-mail nélkül (Ervin, 2026-12-04) – pl. ha szóban már megbeszéltétek */
ACT['pos-silent']=()=>{if(typeof window._posSilent==='function')window._posSilent();};
/* ⓘ információs jel: a hosszabb magyarázat csak koppintásra nyílik (Ervin, 2026-12-18) */
ACT['info-toggle']=b=>{const f=b.closest('.field')||b.parentElement;const t=f&&f.querySelector('.info-txt');if(!t)return;t.hidden=!t.hidden;b.setAttribute('aria-expanded',String(!t.hidden));};
