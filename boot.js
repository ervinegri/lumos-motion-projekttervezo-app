'use strict';
/* ===== Indítás: minden szkript betöltése után (a felület kódja több fájlban van) ===== */
if(TOKEN){const fast=bootFromCache();load(fast);}else{VIEW.innerHTML='';showLogin('');}

/* Mobilon lehúzással frissítés (a lap tetején lefelé húzva; ablak nyitva vagy görgetett lista közben nem indul) */
(()=>{if(!('ontouchstart' in window))return;let y0=null,x0=0,armed=false,busy=false,PTR_MODAL=false,PTR_TBL=false;
  const ind=document.createElement('div');ind.className='ptr';ind.setAttribute('aria-hidden','true');ind.innerHTML='<span class="ptr-i">↓</span><span class="ptr-t">Húzd le a frissítéshez</span>';document.body.appendChild(ind);
  const txt=t=>{ind.querySelector('.ptr-t').textContent=t;};
  const reset=()=>{y0=null;armed=false;if(busy)return;ind.classList.remove('on','armed');ind.style.transform='';};
  const blocked=t=>{if(window.BD_BUSY>0&&Date.now()-(window.BD_AT||0)<60000){try{toast('Még folyamatban a videó áthelyezése / levele – egy pillanat, utána frissíthetsz.');}catch(_){}return true;}const mr=document.getElementById('modalRoot'),inModal=!!(mr&&mr.innerHTML&&t&&t.closest&&t.closest('#modalRoot'));if(window.scrollY>2&&!inModal)return true;if(inModal&&document.querySelector('#mform.m-video')&&window.matchMedia&&matchMedia('(orientation:landscape) and (max-height:560px)').matches)return true;   /* fekvő telefonon a videóablak nem húzható le (a videó a képernyő szélén áll – 2026-12-13) */   /* nyitott ablakban a mögötte lévő (legörgetett) lap nem számít – az ablak saját görgetése igen (lent) */if(mr&&mr.innerHTML&&!(window.matchMedia&&matchMedia('(max-width:760px), (pointer:coarse) and (max-width:1366px)').matches))return true;   /* tableten is (ott is teljes képernyősek az ablakok – Ervin, 2026-12-12) */   // mobilon a (teljes képernyős) ablakban is lehet lehúzással frissíteni; frissítés után az ablak visszajön
  /* táblázatból is lehet frissíteni (2026-12-09, Ervin: a Fizetések táblánál nem lehetett lehúzni) – ott csak egyértelműen függőleges húzás számít, az oldalra görgetés nem (lent) */
  if(t&&t.closest&&t.closest('.pcg-lb'))return true;   /* nagyított fotó: a húzás a képet mozgatja / bezárja, nem frissít */   /* táblázatból nem lehet lehúzással frissíteni */
  for(let n=t;n&&n!==document.body;n=n.parentElement){if(n.scrollTop>2&&n.scrollHeight>n.clientHeight+2&&/(auto|scroll)/.test(getComputedStyle(n).overflowY))return true;}   /* iOS-en a görgetési érték töredék is lehet (0,33) – csak a valóban legörgetett, függőlegesen görgethető elem tiltja */return false;};
  document.addEventListener('touchstart',e=>{if(busy||e.touches.length!==1||blocked(e.target)){y0=null;return;}PTR_MODAL=!!(e.target&&e.target.closest&&e.target.closest('#modalRoot'));PTR_TBL=!!(e.target&&e.target.closest&&e.target.closest('.pay-wrap,.sheet-wrap,.tbl-wrap'));y0=e.touches[0].clientY;x0=e.touches[0].clientX;},{passive:true});
  document.addEventListener('touchmove',e=>{if(y0==null||busy)return;const dy=e.touches[0].clientY-y0,dx=e.touches[0].clientX-x0;
    if(dy<=0||(window.scrollY>2&&!PTR_MODAL)||(Math.abs(dx)>Math.abs(dy)&&dy<24)||(PTR_TBL&&Math.abs(dx)*1.5>dy)){reset();return;}
    const d=Math.min(120,dy*.55);ind.classList.add('on');ind.style.transform=`translate(-50%,${d-44}px)`;armed=d>=52;   /* iOS-en a rugalmas túlhúzás miatt az ujj útja rövidebbnek tűnik – kisebb küszöb */ind.classList.toggle('armed',armed);txt(armed?'Engedd el a frissítéshez':'Húzd le a frissítéshez');},{passive:true});
  const end=()=>{if(y0==null&&!armed){return;}if(!armed){reset();return;}
    if(typeof REC!=='undefined'&&REC&&!REC.done){reset();toast('Rögzítés közben nem frissítek (a frissítés megszakítaná a felvételt). Előbb fejezd be.');return;}
    if(typeof S!=="undefined"&&(S.dirty||S.saving)){try{flushSave();}catch(_){}reset();toast('Előbb mentem a módosításaidat – húzd le újra egy pillanat múlva.');return;}
    busy=true;ind.classList.add('busy');ind.style.transform='translate(-50%,40px)';txt('Frissítés…');setTimeout(()=>location.reload(),120);};
  document.addEventListener('touchend',end,{passive:true});document.addEventListener('touchcancel',()=>{if(!busy)reset();},{passive:true});})();

/* Fekvő mobilnézetben (alacsony képernyő) lefelé görgetéskor a felső sáv eltűnik, felfelé görgetve visszajön */
(()=>{const mq=window.matchMedia&&matchMedia('(orientation:landscape) and (max-height:560px)');if(!mq)return;let last=window.scrollY,tick=false;
  const bar=()=>document.querySelector('.topbar');
  const upd=()=>{tick=false;const b=bar();if(!b)return;const y=window.scrollY;if(!mq.matches||y<60){b.classList.remove('tb-hide');last=y;return;}
    if(Date.now()-userAt>600){last=y;return;}   /* csak a felhasználó saját görgetésére tűnik el (menüváltáskor / programból görgetve nem) */
    if(y>last+12)b.classList.add('tb-hide');else if(y<last-6)b.classList.remove('tb-hide');last=y;};
  let userAt=0;['touchmove','wheel'].forEach(ev=>window.addEventListener(ev,()=>{userAt=Date.now();},{passive:true}));
  document.addEventListener('click',e=>{if(e.target&&e.target.closest&&e.target.closest('.topbar,[data-action=tab]')){const b=bar();if(b)b.classList.remove('tb-hide');userAt=0;}},true);
  window.addEventListener('scroll',()=>{if(!tick){tick=true;requestAnimationFrame(upd);}},{passive:true});
  if(mq.addEventListener)mq.addEventListener('change',upd);})();

/* A névjelvény menüje: ⚙️ Beállítások és Kilépés (érintésre / kattintásra jelenik meg) */
const THEME_LBL=()=>{const p=window.lpmTheme?lpmTheme():'light';return '🌙 Sötét mód: '+(p==='dark'?'be':'ki');},THEME_NEXT=()=>{const p=window.lpmTheme?lpmTheme():'light';return p==='dark'?'light':'dark';};   /* ki → be → a rendszer szerint → ki */
const SETTINGS_TAB=()=>{try{const t=TABS().find(x=>x.label==='Beállítások');return t?t.id:'';}catch(e){return '';}};
(()=>{const close=()=>{const p=document.getElementById('ucPop');if(p)p.remove();};
  document.addEventListener('click',e=>{const chip=e.target.closest&&e.target.closest('#userChip');const pop=document.getElementById('ucPop');
    if(pop&&!e.target.closest('#ucPop')){close();if(chip)return;}
    if(!chip)return;e.preventDefault();const r=chip.getBoundingClientRect(),p=document.createElement('div');p.id='ucPop';p.className='uc-pop';const st=SETTINGS_TAB();
    const vs=document.getElementById('viewAs'),vOpts=vs&&!vs.classList.contains('hidden')?[...vs.querySelectorAll('option')].filter(o=>(o.value===vs.value||(!o.hidden&&!o.disabled))&&!/^__/.test(o.value)):[];   /* az aktuális nézet akkor is látszik (✓), ha a listában rejtett (pl. szakember nézet) */   /* a nézetváltó is ebben a menüben (egy gomb) */
    p.innerHTML=(vOpts.length?'<div class="uc-h">Nézet – így látja az appot</div>'+vOpts.map(o=>`<button type="button" class="uc-it${o.value===vs.value?' on':''}" data-uv="${o.value}">${o.value===vs.value?'✓ ':''}${o.value===vs.value&&o.value==='crew'&&!/^🔨/.test(o.textContent)?'🔨 Szakember: ':''}${o.value==='crew-other'?'↻ Másik szakember':o.textContent}</button>`).join('')+'<hr class="uc-hr">':'')+(st?'<button type="button" class="uc-it" data-uc="set">⚙️ Beállítások</button><button type="button" class="uc-it" data-uc="kk">📖 Kézikönyv</button>':'')+'<button type="button" class="uc-it" data-uc="theme">'+THEME_LBL()+'</button><button type="button" class="uc-it" data-uc="out">🚪 Kilépés</button>';p.style.top=(r.bottom+6)+'px';p.style.right=Math.max(8,innerWidth-r.right)+'px';document.body.appendChild(p);
    p.addEventListener('click',ev=>{const v=ev.target.closest('[data-uv]');if(v){close();const vs=document.getElementById('viewAs');if(vs){vs.value=v.dataset.uv;vs.dispatchEvent(new Event('change',{bubbles:true}));}return;}const b=ev.target.closest('[data-uc]');if(!b)return;close();if(b.dataset.uc==='set'||b.dataset.uc==='kk'){S.kkOn=b.dataset.uc==='kk';ACT.tab({dataset:{tab:SETTINGS_TAB()}});render(true);}else if(b.dataset.uc==='theme'){if(window.lpmTheme)lpmTheme(THEME_NEXT());}else{const lb=document.getElementById('logoutBtn');if(lb)lb.click();}});});
  window.addEventListener('scroll',close,{passive:true});})();

/* Mobilon (álló és fekvő nézetben) a Kilépés a nézetváltó („💼 Ügyvezető”) listájában van: érintésre a lista végén jelenik meg */
(()=>{const sel=document.getElementById('viewAs');if(!sel||!window.matchMedia)return;const mq=matchMedia('(max-width:760px),(orientation:landscape) and (max-height:560px)');let prev=sel.value;
  const sync=()=>{const keep=sel.value;sel.querySelectorAll('optgroup.va-acc').forEach(x=>x.remove());sel.querySelectorAll('option[value="__logout"],option[value="__settings"],option[value="__kk"],option[value="__theme"]').forEach(x=>x.remove());
    let rg=sel.querySelector('optgroup.va-roles');if(mq.matches&&!rg){rg=document.createElement('optgroup');rg.className='va-roles';rg.label='Szerepkör (nézet)';[...sel.children].filter(x=>x.tagName==='OPTION').forEach(o=>rg.appendChild(o));sel.appendChild(rg);}
    else if(!mq.matches&&rg){[...rg.children].forEach(o=>sel.insertBefore(o,rg));rg.remove();}
    if(mq.matches){const g=document.createElement('optgroup');g.className='va-acc';g.label='Fiók';if(SETTINGS_TAB()){const so=document.createElement('option');so.value='__settings';so.textContent='⚙️ Beállítások';g.appendChild(so);const ko=document.createElement('option');ko.value='__kk';ko.textContent='📖 Kézikönyv';g.appendChild(ko);}{const to=document.createElement('option');to.value='__theme';to.textContent=THEME_LBL();g.appendChild(to);}const o=document.createElement('option');o.value='__logout';o.textContent='🚪 Kilépés';g.appendChild(o);sel.appendChild(g);}if(keep&&!/^__/.test(keep))sel.value=keep;document.documentElement.classList.toggle('va-logout',mq.matches);};
  sync();if(mq.addEventListener)mq.addEventListener('change',sync);
  sel.addEventListener('focus',()=>{prev=sel.value;sync();});sel.addEventListener('pointerdown',()=>{prev=sel.value;sync();});
  document.addEventListener('change',e=>{if(e.target!==sel)return;if(sel.value==='__theme'){e.stopImmediatePropagation();sel.value=prev;if(window.lpmTheme)lpmTheme(THEME_NEXT());sync();return;}if(sel.value==='__settings'||sel.value==='__kk'){e.stopImmediatePropagation();S.kkOn=sel.value==='__kk';sel.value=prev;ACT.tab({dataset:{tab:SETTINGS_TAB()}});render(true);return;}if(sel.value!=='__logout'){prev=sel.value;return;}e.stopImmediatePropagation();sel.value=prev;const lb=document.getElementById('logoutBtn');if(lb)lb.click();},true);})();

/* Nézetváltó: nincs külön „Másik szakember / értékesítő…” sor – másikat a sárga sáv „↻ Másik …” gombjával lehet választani */
(()=>{const sel=document.getElementById('viewAs');if(!sel)return;sel.querySelectorAll('option[value="sales-other"]').forEach(o=>o.remove());})();
ACT['view-other']=b=>{if(b.dataset.r==='sales')viewAsSalesModal();else viewAsCrewModal();};
/* fekvő telefon: a kiválasztott menüfül mindig teljesen látszódjon (a fülsor oldalra görgethető) */
(()=>{const t=document.getElementById('tabs');if(!t||!window.MutationObserver)return;const mq=matchMedia('(orientation:landscape) and (max-height:560px),(max-width:700px)');
  const edge=()=>{const ov=t.scrollWidth>t.clientWidth+2;t.classList.toggle('fl',ov&&t.scrollLeft>4);t.classList.toggle('fr',ov&&t.scrollLeft<t.scrollWidth-t.clientWidth-4);};
  const fix=()=>{if(mq.matches){const a=t.querySelector('.tab[aria-selected="true"]');const pe=t.parentElement,sc=(pe&&getComputedStyle(pe).display==='flex'&&/auto|scroll/.test(getComputedStyle(pe).overflowX))?pe:t;if(a){const tr=sc.getBoundingClientRect(),ar=a.getBoundingClientRect(),pad=sc===t?28:150;if(ar.left<tr.left+pad)sc.scrollLeft-=tr.left+pad-ar.left;else if(ar.right>tr.right-28)sc.scrollLeft+=ar.right-(tr.right-28);}}edge();};
  t.addEventListener('scroll',edge,{passive:true});
  setTimeout(fix,0);setTimeout(fix,600);addEventListener('load',()=>setTimeout(fix,100));if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>setTimeout(fix,50));
  new MutationObserver(()=>requestAnimationFrame(fix)).observe(t,{childList:true});mq.addEventListener&&mq.addEventListener('change',()=>setTimeout(fix,250));addEventListener('resize',()=>setTimeout(fix,250));})();
/* telefon: a görgethető táblázatkeretek (Fizetések, Bevételek) pontosan a képernyő aljáig érnek – így a táblázat minden sora elérhető a saját keretében, és nem kell az oldalt is görgetni */
(()=>{const v=document.getElementById('view');if(!v||!window.matchMedia)return;const mq=matchMedia('(max-width:700px),(orientation:landscape) and (max-height:560px)');let q=false;
  const fit=()=>{q=false;const ws=v.querySelectorAll('.pay-wrap');ws.forEach(w=>{if(!mq.matches){w.style.removeProperty('max-height');w.style.removeProperty('height');w.classList.remove('vfit');return;}
    const top=w.getBoundingClientRect().top+scrollY,vh=(window.visualViewport&&visualViewport.height)||innerHeight;const h=Math.max(220,Math.round(vh-top-6));w.style.setProperty('max-height',h+'px','important');w.style.removeProperty('height');w.classList.remove('vfit');});};
  const sch=()=>{if(!q){q=true;requestAnimationFrame(fit);}};new MutationObserver(sch).observe(v,{childList:true,subtree:true});const later=()=>{[60,250,600,1200].forEach(t=>setTimeout(fit,t));};addEventListener('resize',later);addEventListener('orientationchange',later);if(window.visualViewport)visualViewport.addEventListener('resize',later);mq.addEventListener&&mq.addEventListener('change',later);matchMedia('(orientation:portrait)').addEventListener&&matchMedia('(orientation:portrait)').addEventListener('change',later);setTimeout(fit,500);})();
/* telefon: a szövegmezőbe koppintva a mező – gépelés közben pedig a kurzor sora – mindig a billentyűzet fölött, a látható részben van
   (Ervin, 2026-12-09). iPhone-on a billentyűzet nem kicsinyíti az oldalt, csak a látható részt (visualViewport): ehhez mérünk, és a mezőt
   tartalmazó görgethető keretet gördítjük. Minden szövegmezőre érvényes (sima mező, szövegdoboz, formázott szerkesztő). */
(()=>{if(!window.matchMedia||!matchMedia('(pointer:coarse)').matches)return;const vv=window.visualViewport,NOKB=/^(checkbox|radio|file|range|color|button|submit|reset|image|hidden|date|time|datetime-local|month|week)$/,MG=14;
  const edit=a=>!!(a&&!a.readOnly&&!a.disabled&&(a.isContentEditable||a.tagName==='TEXTAREA'||(a.tagName==='INPUT'&&!NOKB.test(a.type||''))));
  const scroller=el=>{for(let n=el.parentElement;n&&n!==document.body&&n!==document.documentElement;n=n.parentElement){const st=getComputedStyle(n);if(/(auto|scroll)/.test(st.overflowY)&&n.scrollHeight>n.clientHeight+1)return n;}return null;};
  const caret=a=>{if(!a.isContentEditable)return null;const g=getSelection();if(!g.rangeCount||!g.focusNode||!a.contains(g.focusNode)||g.focusNode===a)return null;
    const r=g.getRangeAt(0).cloneRange();r.collapse(false);let rc=r.getClientRects()[0];if(!rc||!rc.height){const n=g.focusNode.nodeType===1?g.focusNode:g.focusNode.parentElement;rc=n&&n!==a&&n.getBoundingClientRect();}return rc&&rc.height&&rc.height<200?rc:null;};
  const ensure=()=>{const a=document.activeElement;if(!edit(a)||!a.isConnected)return;const top=vv?vv.offsetTop:0,h=vv?vv.height:innerHeight,bot=top+h,er=a.getBoundingClientRect();if(!er.height)return;
    const cr=caret(a),lt=cr?cr.top:er.top,lb=cr?cr.bottom:er.top+Math.min(er.height,h-2*MG);
    let d=0;if(lb>bot-MG)d=lb-(bot-MG);if(lt-d<top+MG)d=lt-(top+MG);if(Math.abs(d)<2)return;
    for(let sc=scroller(a);sc&&Math.abs(d)>=2;sc=scroller(sc)){const b4=sc.scrollTop;sc.scrollTop=b4+d;d-=sc.scrollTop-b4;}   /* ha a belső keret már a végén van, a külsőt gördítjük tovább */if(Math.abs(d)>=2&&!a.closest('#modalRoot'))try{scrollBy(0,d);}catch(_){}};
  let q=0;const soon=()=>{if(!q)q=requestAnimationFrame(()=>{q=0;ensure();});};
  document.addEventListener('focusin',e=>{if(!edit(e.target))return;[60,320,650,1000].forEach(t=>setTimeout(ensure,t));});   /* a billentyűzet beúszása kb. 300–600 ms */
  document.addEventListener('input',e=>{if(edit(e.target))soon();},true);
  document.addEventListener('selectionchange',()=>{const a=document.activeElement;if(a&&a.isContentEditable)soon();});
  if(vv)vv.addEventListener('resize',()=>{setTimeout(ensure,60);setTimeout(ensure,300);});})();

/* idővonal: a forgatási nap sávjában lévő projektnév a mellette lévő vágási sáv végéig érhet */
(()=>{const v=document.getElementById('view');if(!v||!window.MutationObserver)return;let q=false;
  const fit=()=>{q=false;v.querySelectorAll('.tl-track').forEach(t=>{const b=t.querySelector('.tl-bar:not(.tl-cut)'),c=t.querySelector('.tl-cut');if(!b||!c)return;const br=b.getBoundingClientRect(),cr=c.getBoundingClientRect();const w=Math.max(br.right,cr.right)-br.left-16;if(w>20)b.style.setProperty('--nmw',w+'px');});};
  new MutationObserver(()=>{if(!q){q=true;requestAnimationFrame(fit);}}).observe(v,{childList:true,subtree:true});addEventListener('resize',()=>setTimeout(fit,100));})();
/* idővonal: balra görgetéskor a részben kilógó sáv felirata (projekt neve) a látható rész elején marad */
(()=>{let q=false;const fix=w=>{q=false;const wr=w.getBoundingClientRect(),L=wr.left;w.querySelectorAll('.tl-track .tl-bar').forEach(b=>{if(b.style.paddingLeft)b.style.removeProperty('padding-left');});   /* a név tapadását már a CSS (position:sticky) végzi – simán, ugrálás nélkül */
    if(window.tlNameFix)return;   /* a lenti (tlNameFix) kezeli: a régi, ugyanazt író megoldás ütközött vele (dupla név) */
    w.querySelectorAll('.tl-track').forEach(t=>{const b=t.querySelector('.tl-bar:not(.tl-cut)'),c=t.querySelector('.tl-cut'),n=b&&c&&b.querySelector('.tl-nm');if(!n)return;   // forgatási nap + vágás: a név a teljes (közös) sáv látható elejére kerül
      const br=b.getBoundingClientRect(),right=Math.max(br.right,c.getBoundingClientRect().right);let off=0;if(br.left<L&&right>L+60)off=Math.min(L-br.left,right-br.left-90);
      if(off>0){b.style.removeProperty('padding-left');n.style.transform='translateX('+off+'px)';n.style.maxWidth=Math.max(40,right-br.left-off-16)+'px';}else{n.style.transform='';n.style.maxWidth='';}});};
  document.addEventListener('scroll',e=>{const w=e.target;if(!w||!w.classList||!w.classList.contains('tl-wrap'))return;if(!q){q=true;requestAnimationFrame(()=>fix(w));}},true);
  const v=document.getElementById('view');if(v&&window.MutationObserver)new MutationObserver(()=>{const w=v.querySelector('.tl-wrap');if(w&&!q){q=true;requestAnimationFrame(()=>fix(w));}}).observe(v,{childList:true});})();
/* menüpontok, fülek, belső linkek: ne lehessen őket elhúzni (iPhone hosszú érintés) */
document.addEventListener('dragstart',e=>{const t=e.target;if(t&&t.closest&&t.closest('a[href^="#"],.tab,.subtab,.brand-link,.topbar a,.topbar img')&&!t.closest('[draggable="true"]'))e.preventDefault();},true);
/* Meghívó levél linkje (#inv=<projekt>): betöltés után felugrik a meghívás – Elfogadom / Nem vállalom; ha már elfogadta, a projekt nyílik meg */
/* E-mailes meghívólink: a szerveren ellenőrizzük a korábbi választ, mielőtt válaszgombokat mutatunk. */
(()=>{const pid=window.__INV;if(!pid)return;let n=0;
  const go=async()=>{
    if(!(typeof S!=='undefined'&&S.me&&Array.isArray(S.projects)&&(S._fresh||n>60))){if(++n<160)setTimeout(go,500);return;}
    try{if(/inv=/.test(location.hash))history.replaceState(null,'',location.pathname+location.search);}catch(e){}
    if(S.me.viewAs&&(S.me.realRole==='admin'||S.me.realRole==='editor')&&typeof switchView==='function'&&!go._sw){
      go._sw=1;switchView(S.me.realRole).then(()=>{S._fresh=true;n=0;setTimeout(go,300);}).catch(handleErr);return;
    }
    let status;
    try{status=await call('inviteStatus',{projectId:pid});}
    catch(e){handleErr(e);return;}
    if(status&&['yes','no'].includes(status.st)){inviteAlreadyModal_(status.st,status.name);return;}
    if(!status||status.st!=='invited'){
      openModal('Meghívás állapota','<p style="margin:0">Ehhez a fiókhoz jelenleg tartozó meghívást a projektben tudod ellenőrizni.</p>',{cancelLabel:'Rendben'});return;
    }
    const x=(S.myInvites||[]).find(i=>i.id===pid);
    // A válaszra váró meghívás mindig a válaszadó felugró ablakban nyílik meg.
    S.tab='projektek';render(true);
    const name=status.name||(x&&x.name)||'Projektmeghívás';
    openModal(x&&x.pre?'⏳ Előfoglalás':'✉️ Meghívás',
      `<div class="inv-modal"><p style="margin:0 0 6px">${x&&x.pre?'Szeretnénk előre lefoglalni erre a projektre':'Meghívást kaptál erre a projektre'}${x&&(x.roles||[]).length?', mint <b>'+esc(x.roles.map(r=>r.toLowerCase()).join(' és '))+'</b>':''}:</p><h3 style="margin:0 0 4px">${esc(name)}</h3>${x?`<p class="hint" style="margin:0">${esc(fmtDay(x.date))}${x.startTime?' · '+esc(x.startTime)+(x.endTime?'–'+esc(x.endTime):''):''}${x.venue?' · '+esc(x.venue):''}</p>`:''}${(()=>{const pj=projById(pid),f=pj&&myFeeOf(pj);return f&&num(f.amount)?`<p class="hint" style="margin:6px 0 0">💰 Díjad: <b>${ftFmt(num(f.amount))}</b> nettó – az elfogadással ezt a díjat fogadod el.</p>`:'';})()}<div class="btns" style="margin-top:14px;display:flex;gap:8px"><button type="button" class="btn primary" data-action="inv-answer" data-id="${esc(pid)}" data-a="yes" data-close="1"${x&&x.pre?' data-pre="1"':''}>${x&&x.pre?'✓ Szabadon tartom':'✓ Elfogadom'}</button><button type="button" class="btn outline" data-action="inv-answer" data-id="${esc(pid)}" data-a="no" data-close="1"${x&&x.pre?' data-pre="1"':''}>${x&&x.pre?'Nem tudom':'Nem vállalom'}</button></div></div>`,
      {cancelLabel:'Később'});
  };
  setTimeout(go,300);})();

/* Telefon, Fizetések tábla (payDock): a menüsáv a tábla görgetésével együtt, 1:1-ben csúszik ki / vissza – csak eltolás (GPU), így
   lendületes görgetésnél sem akad; a felső (állapotsor alatti) sötét sáv megmarad */
(()=>{let raf=0,W=null;const upd=()=>{raf=0;const tb=document.querySelector('.topbar');if(!tb||!W||!document.body.classList.contains('pay-dock'))return;
    const safe=parseFloat(getComputedStyle(tb).paddingTop)||0,max=Math.max(0,tb.offsetHeight-safe),y=Math.min(max,Math.max(0,W.scrollTop));
    tb.style.transition='none';tb.style.transform=y?'translate3d(0,'+(-y)+'px,0)':'';};
  document.addEventListener('scroll',e=>{const w=e.target;if(!w||!w.classList||!w.classList.contains('dock-wrap')||!document.body.classList.contains('pay-dock'))return;W=w;if(!raf)raf=requestAnimationFrame(upd);},{capture:true,passive:true});
  window.payDockSync=w=>{W=w;upd();};   /* újrarajzolás után a menüsáv helyzete a (visszaállított) görgetéshez igazodik */
})();

/* Fizetések tábla telefonon: a tábla tetején lefelé / alján felfelé húzva (gyors görgetésnél is) az iPhone az egész oldalt
   „rugóztatta”, és üres sáv nyílt a tábla fölött vagy alatt – a tábla szélén a további függőleges húzást elnyeljük */
(()=>{if(!('ontouchstart' in window))return;let w=null,x0=0,y0=0;
  document.addEventListener('touchstart',e=>{w=e.touches.length===1&&e.target.closest?e.target.closest('.pay-wrap,.dock-wrap'):null;if(w){x0=e.touches[0].clientX;y0=e.touches[0].clientY;}},{passive:true});
  document.addEventListener('touchmove',e=>{if(!w||e.touches.length!==1)return;const t=e.touches[0],dx=t.clientX-x0,dy=t.clientY-y0;if(Math.abs(dy)<=Math.abs(dx))return;
    if(w.scrollHeight<=w.clientHeight+1)return;   /* ha a tábla nem görget függőlegesen (pl. tableten az oldal görget), nem fogjuk meg */
    const atTop=w.scrollTop<=0,atBot=w.scrollTop+w.clientHeight>=w.scrollHeight-1;if((dy>0&&atTop)||(dy<0&&atBot)){if(e.cancelable)e.preventDefault();}},{passive:false});
  document.addEventListener('touchend',()=>{w=null;},{passive:true});})();

/* Tablet (701–1180 px): minden oldalra görgethető táblában a projekt neve oszlop (és az előtte lévő keskeny oszlopok, pl. „Nap”) a helyén
   marad vízszintes görgetéskor – a cellák háttere a sor saját színe, hogy alattuk ne látszódjon át a görgetett tartalom */
(()=>{const mq=window.matchMedia&&matchMedia('(min-width:701px) and (max-width:1180px)');if(!mq)return;let q=false;
  const bg=el=>{for(let n=el;n&&n.tagName!=='DIV';n=n.parentElement){const c=getComputedStyle(n).backgroundColor;if(c&&c!=='transparent'&&!/rgba\(\s*0,\s*0,\s*0,\s*0\s*\)/.test(c))return c;}return '#fff';};
  const clear=t=>{t.querySelectorAll('[data-stk]').forEach(c=>{c.style.position='';c.style.left='';c.style.zIndex='';c.style.backgroundColor='';c.style.boxShadow='';c.removeAttribute('data-stk');});t.removeAttribute('data-stk-n');};
  const fix=()=>{q=false;const v=document.getElementById('view');if(!v)return;
    v.querySelectorAll('table.sheet').forEach(t=>{const w=t.parentElement;if(!mq.matches||!w||w.classList.contains('dock-wrap')||w.scrollWidth<=w.clientWidth+2){if(t.hasAttribute('data-stk-n'))clear(t);return;}
      /* oszloptérkép a fejlécből – a több soros (rowspan / colspan) fejlécnél is a valódi oszlop szerint (pl. Értékesítők teljesítménytáblája) */
      const grid=[];[...(t.tHead?t.tHead.rows:[])].forEach((r,ri)=>{grid[ri]=grid[ri]||[];let col=0;for(const c of r.cells){while(grid[ri][col])col++;const cs=c.colSpan||1,rs=c.rowSpan||1;for(let a=0;a<rs;a++){grid[ri+a]=grid[ri+a]||[];for(let b=0;b<cs;b++)grid[ri+a][col+b]=c;}col+=cs;}});
      const last=grid[grid.length-1]||[];if(!last.length)return;const hs=last.map((c,i)=>last[i-1]===c&&(c.colSpan||1)>1?null:c);
      let n=last.findIndex(c=>(c.colSpan||1)===1&&/projekt|megnevez|értékesítő|ügyfél/i.test(c.textContent||''))+1;if(n<1)n=1;if(n>3)n=1;
      const br=t.tBodies[0]&&t.tBodies[0].rows[0],lefts=[];let x=0;for(let i=0;i<n;i++){lefts.push(x);const bc=br&&br.cells[i]&&(br.cells[i].colSpan||1)===1?br.cells[i]:null;x+=(bc||last[i])?(bc||last[i]).getBoundingClientRect().width:0;}
      t.setAttribute('data-stk-n',n);
      const occ={};[...t.rows].forEach((r,ri)=>{let col=0;for(const c of r.cells){while(occ[ri+'_'+col])col++;if(col>=n)break;for(let a=1;a<(c.rowSpan||1);a++)for(let b=0;b<(c.colSpan||1);b++)occ[(ri+a)+'_'+(col+b)]=1;const span=c.colSpan||1;if(col+span>n&&span>1){col+=span;continue;}
        c.setAttribute('data-stk','1');c.style.position='sticky';c.style.left=lefts[col]+'px';c.style.zIndex=r.parentElement.tagName==='THEAD'?'7':'4';c.style.backgroundColor=bg(c);
        if(col+span===n)c.style.boxShadow='1px 0 0 var(--line,#d6dee6)';col+=span;}});});};
  const sch=()=>{if(!q){q=true;requestAnimationFrame(fix);}};
  window.tabStick=sch;   /* a render() hívja (nem figyelünk minden DOM-változást – nagy tábláknál az akasztana) */
  window.addEventListener('resize',sch);if(mq.addEventListener)mq.addEventListener('change',sch);})();

/* Naptár idővonal: ha balra (korábbra) görgetsz és egy sáv eleje kicsúszik a képből, a projekt neve a sáv látható részének elejére
   csúszik – így mindig olvasható (a sáv levágja a tartalmát, ezért a CSS-es „sticky” itt nem működik). */
(()=>{let raf=0,W=null,C=null;
  /* Egyszer (rajzoláskor / átméretezéskor) lemérjük a sávokat a görgetett tartalom koordinátáiban; görgetéskor már csak számolunk
     és a transform-ot írjuk (nincs elrendezés-olvasás) – így a görgetés nem akad. */
  /* Előbb minden írás, aztán minden olvasás (nem felváltva): így egy nagy naptárnál sem kell soronként újra elrendezni a lapot –
     korábban ez a naptár megnyitását másodpercekig is megfoghatta (Ervin, 2026-12-19: „késve jön be a naptár”). */
  const build=w=>{const nms=[...w.querySelectorAll('.tl-bar>.tl-nm')];nms.forEach(n=>{if(n.style.transform)n.style.transform='';});
    const wr=w.getBoundingClientRect(),sl=w.scrollLeft,X=v=>v-wr.left+sl,lb=w.querySelector('.tl-row.tl-it>.tl-lbl'),lw=lb&&lb.offsetWidth&&getComputedStyle(lb).position==='sticky'?lb.offsetWidth:0;
    const BX=new Map(),box=e=>{let q=BX.get(e);if(!q){const r=e.getBoundingClientRect();q={l:X(r.left),r:X(r.right),w:r.width};BX.set(e,q);}return q;};
    const cuts0=[...w.querySelectorAll('.tl-cut')].map(c=>{const cn=c.querySelector(':scope>.tl-nm'),tr=c.closest('.tl-track'),b=box(c),txt=cn?cn.textContent.trim():'',jn=c.classList.contains('tl-joined'),wm=c.classList.contains('tl-withmain');
      const ms=tr?[...tr.querySelectorAll('.tl-bar:not(.tl-cut)')].filter(x=>{const n=x.querySelector('.tl-nm');if(!n)return false;const q=box(x);return (x.dataset.id===c.dataset.id||(txt&&n.textContent.trim()===txt))&&q.l<b.l+4&&b.l-q.r<80;}):[];
      const mr=ms.length?Math.max(...ms.map(x=>box(x).r)):-1e9;return {c,b,mr,jn,dup:jn||ms.length>0||wm,always:!ms.length&&!wm,on:null};});
    cuts0.forEach(k=>{k.c.classList.toggle('nm-dup',k.dup);if(k.jn)k.c.classList.remove('nm-show');});   /* írások egy menetben */
    const cuts=cuts0.filter(k=>!k.jn);BX.clear();
    const names=nms.filter(n=>n.offsetParent).map(n=>{const p=n.parentElement,b=box(p);let right=b.r;
      if(p.classList.contains('tl-join')){const cj=[...p.parentElement.querySelectorAll('.tl-cut.tl-joined')].find(x=>x.dataset.id===p.dataset.id);if(cj)right=Math.max(right,box(cj).r);}
      const nat=b.l+n.offsetLeft;return {n,p,b,right,nat,join:p.classList.contains('tl-join'),cut:cuts.find(k=>k.c===p),last:''};});
    return {w,wl:Math.max(0,wr.left)-wr.left+lw,cuts,names};};
  const fix=()=>{raf=0;const w=W;if(!w||!document.contains(w))return;if(!C||C.w!==w)C=build(w);const vis=w.scrollLeft+C.wl;
    C.cuts.forEach(k=>{const on=k.always||k.mr<vis+30&&k.b.r>vis+60;if(on!==k.on){k.on=on;k.c.classList.toggle('nm-show',on);}});
    C.names.forEach(o=>{let x=0;const show=o.cut?o.cut.on:false;if(o.right>vis&&(o.nat<vis+4||show))x=Math.max(vis,o.b.l)+6-o.nat;
      const av=Math.round(o.right-(o.nat+x)-8),lim=x||o.join,key=Math.round(x)+'|'+(lim?Math.max(0,av):'');if(key===o.last)return;o.last=key;
      o.n.style.transform=x?'translateX('+Math.round(x)+'px)':'';o.n.style.maxWidth=lim?Math.max(0,av)+'px':'';o.n.style.visibility=lim&&av<22?'hidden':'';});};   /* a név a látható rész elején, sosem lóg túl a sáv végén */
  const go=()=>{if(!raf)raf=requestAnimationFrame(fix);};
  document.addEventListener('scroll',e=>{const t=e.target;if(!t||!t.classList||!t.classList.contains('tl-wrap'))return;if(W!==t){W=t;C=null;}go();},{capture:true,passive:true});
  window.addEventListener('resize',()=>{C=null;go();},{passive:true});
  window.tlNameFix=()=>{W=document.querySelector('#view .tl-wrap');C=null;if(W)go();};})();
/* (a videó hozzászólásai is kijelölhetők – Ervin, 2026-11-30) */
/* érintőképernyő: hosszú nyomásra semmi ne jelölődjön ki (a CSS user-select:none-t az iOS nem minden elemnél tartja be) –
   kivétel: beviteli mezők, szerkeszthető szöveg, jegyzetek, átiratok (.selectable) */
(()=>{let mq=null;try{mq=matchMedia('(hover:none)');}catch(e){}if(!mq)return;
  const OK=n=>{const el=n&&(n.nodeType===1?n:n.parentElement);return !!(el&&el.closest&&el.closest('input,textarea,select,[contenteditable="true"],[contenteditable=""],.dn-t,.rec-res,.selectable,.vv-cm-l,.vv-cm-i'));};
  document.addEventListener('selectstart',e=>{if(mq.matches&&!OK(e.target))e.preventDefault();},true);
  document.addEventListener('selectionchange',()=>{if(!mq.matches)return;const s=document.getSelection&&document.getSelection();if(!s||s.isCollapsed||!s.rangeCount)return;if(OK(s.anchorNode)||OK(s.focusNode)||OK(document.activeElement))return;try{s.removeAllRanges();}catch(e){}});
})();
/* Fizetések táblázat: a görgethető keret pontosan a képernyő aljáig ér (iPaden a dvh / eszköztár miatt eddig túllógott, és az alja nem volt elérhető – Ervin, 2026-11-28) */
{let pfT=0;const payFit=()=>{const w=document.querySelector('#view .pay-wrap:not(.dock-wrap)');if(!w)return;if(typeof payHFit==='function'&&innerWidth>700){try{payHFit();}catch(e){}return;}   /* gépen a payHFit számol – két eltérő képlet felváltva átállította a keret magasságát, és a görgetett tábla frissítés után ugrott egyet (Ervin, 2026-12-01) */if(innerWidth<=700||innerHeight<=560){w.style.removeProperty('max-height');return;}
    const top=w.getBoundingClientRect().top+scrollY,h=Math.max(260,Math.round(innerHeight-top-12));w.style.setProperty('max-height',h+'px','important');};
  const sch=()=>{clearTimeout(pfT);pfT=setTimeout(payFit,120);};addEventListener('resize',sch);addEventListener('orientationchange',sch);
  try{new MutationObserver(sch).observe(document.getElementById('view')||document.body,{childList:true,subtree:false});}catch(e){}}

/* iOS (kezdőképernyős app): elforgatás után néha üres sáv marad a lap tetején (az álló nézet állapotsorának helye) –
   elforgatáskor egy apró görgetéssel újraszámoltatjuk a nézetet, így a felső menü a képernyő tetejére kerül */
(()=>{let lastO=innerWidth>innerHeight;const fix=()=>{const y=scrollY;try{scrollTo(0,y+1);scrollTo(0,y);}catch(e){}
  try{document.documentElement.style.minHeight='calc(100% + 1px)';requestAnimationFrame(()=>{document.documentElement.style.minHeight='';});}catch(e){}};
  const chk=()=>{const o=innerWidth>innerHeight;if(o===lastO)return;lastO=o;[50,300,700].forEach(t=>setTimeout(fix,t));};
  addEventListener('orientationchange',()=>[100,400,900].forEach(t=>setTimeout(fix,t)));addEventListener('resize',chk);})();
/* böngészőfül címe: amin épp vagy – videó, projekt vagy a fül neve (Ervin, 2026-12-04) */
(function(){const base='Lumos Motion';let last='';const tick=()=>{let t='';try{
  const b=document.querySelector('#modalRoot .vv-cm');if(b){const p=projById(b.dataset.pid),v=p&&(p.videos||[]).find(x=>x.id===b.dataset.vid);if(v)t=(v.name||'Videó')+' · '+(p.name||'');}
  if(!t&&S.projectId){const p=(S.draft&&S.draft.id===S.projectId)?S.draft:projById(S.projectId);if(p)t=p.name||'Új projekt';}
  if(!t&&S.loaded){const tb=(TABS()||[]).find(x=>x.id===S.tab);if(tb)t=String(tb.label||'').replace(/<[^>]*>/g,'').trim();}}catch(e){}
  const nt=t?t+' · '+base:base+' Projekttervező';if(nt!==last){last=nt;document.title=nt;}};
  setInterval(tick,800);document.addEventListener('click',()=>setTimeout(tick,50),true);})();
/* Szakasz-lakatok (Ervin, 2026-12-04): a szakaszokban nem látszanak; helyettük egy lakat a projekt címe mellett. Kattintásra lista: melyik szakasz zárt / nyitott, onnan oldható fel vagy zárható vissza. */
(function(){const NM=b=>{const d=b.closest('details');const h=d&&d.querySelector(':scope>summary h3');let t=h?h.cloneNode(true):null;if(t){t.querySelectorAll('.aside,button,.vf-mini').forEach(x=>x.remove());t=t.textContent.replace(/\s+/g,' ').trim();}return t||'Szakasz';};
  const locks=()=>[...document.querySelectorAll('.dhead .dtitle h2 .proj-lock')].concat([...document.querySelectorAll('main .sec-lock')]);   /* a lezárt projekt lakatja is ide tartozik – egyetlen lakat (2026-12-09) */
  const sync=()=>{const h=document.querySelector('.dhead .dtitle h2');if(!h)return;const L=locks();let m=h.querySelector('.sec-master');
    if(!L.length){if(m)m.remove();return;}const shut=L.some(b=>!b.classList.contains('open'));
    if(!m){m=document.createElement('button');m.type='button';m.className='lock-badge sec-master';m.dataset.action='sec-master';const pl=h.querySelector('.proj-lock');(pl||h.querySelector('.pname')).after(m);}
    const key=(shut?'1':'0')+L.length;if(m.dataset.k!==key){m.dataset.k=key;m.classList.toggle('open',!shut);m.innerHTML=shut?LOCK_SVG:UNLOCK_SVG;m.setAttribute('data-tip',shut?'Zárolva – kattints, és minden szakasz feloldódik':'Feloldva – kattints a visszazáráshoz');m.setAttribute('aria-label',m.getAttribute('data-tip'));}};
  window.secMasterSync=sync;   /* újrarajzoláskor azonnal (a render hívja) – különben a fejléc-lakat minden frissítéskor eltűnt, és csak 0,7 mp múlva jelent meg újra (villogott – Ervin, 2026-12-19) */
  setInterval(sync,700);document.addEventListener('click',()=>setTimeout(sync,60),true);
  const close=()=>{const x=document.getElementById('secMasterMenu');if(x)x.remove();};
  /* egy kattintás: minden szakasz feloldása (kérdések nélkül; visszazáráskor jön az értesítő-ajánlat) – ha minden nyitva, mindent visszazár (Ervin, 2026-12-04) */
  ACT['sec-master']=b=>{close();const d=S.draft;if(!d)return;const L=locks(),shut=L.filter(x=>!x.classList.contains('open'));
    if(shut.length){let snap=false;shut.forEach(x=>{const a=x.dataset.action;
        if(a==='svc-lock-open'){String(x.dataset.k||'').split(',').filter(Boolean).forEach(k=>{try{if(!crewPast(d)&&svcLockWho(d,k).length)snap=true;}catch(e){}svcEditMap(k)[d.id]=true;});}
        else if(a==='crew-lock-open'){if(Object.keys(d.invites||{}).some(k=>{const iv=d.invites[k];return iv&&!iv.pre&&iv.st==='yes'&&iv.via!=='self';}))snap=true;(S.crewEdit=S.crewEdit||{})[d.id]=true;}
        else if(a==='crew-past-open'){(S.crewPastEdit=S.crewPastEdit||{})[d.id]=true;}
        else{try{x.click();}catch(e){}}});
      if(snap){try{noticeSnapTake(d.id);}catch(e){}}render(true);toast('🔓 Minden feloldva'+(snap?' – visszazáráskor megmutatom az értesítő e-mailt':''));return;}
    L.forEach(x=>{const a=x.dataset.action;if(a==='svc-lock-close')String(x.dataset.k||'').split(',').filter(Boolean).forEach(k=>{delete svcEditMap(k)[d.id];});else if(a==='crew-lock-close'){if(S.crewEdit)delete S.crewEdit[d.id];}else if(a==='crew-past-close'){if(S.crewPastEdit)delete S.crewPastEdit[d.id];}else{try{x.click();}catch(e){}}});
    render(true);toast('🔒 Visszazárva');try{noticeMaybe(d.id);}catch(e){}};
  ACT['sec-master-list']=b=>{if(document.getElementById('secMasterMenu')){close();return;}const L=locks();if(L.length===1){L[0].click();return;}
    const m=document.createElement('div');m.id='secMasterMenu';m.className='sec-menu';
    m.innerHTML=L.map((x,i)=>{const op=x.classList.contains('open');return `<button type="button" data-i="${i}">${op?'🔓':'🔒'} <b>${esc(NM(x))}</b> <span class="muted">– ${op?'visszazárás':'feloldás'}</span></button>`;}).join('');
    document.body.appendChild(m);const r=b.getBoundingClientRect();m.style.top=(r.bottom+6+scrollY)+'px';m.style.left=Math.max(8,Math.min(r.left+scrollX,innerWidth-m.offsetWidth-8))+'px';
    m.addEventListener('click',e=>{const t=e.target.closest('[data-i]');if(!t)return;e.stopPropagation();close();const x=locks()[+t.dataset.i];if(x)x.click();});};
  document.addEventListener('click',e=>{if(!e.target.closest('#secMasterMenu,.sec-master'))close();},true);window.addEventListener('scroll',close,{passive:true});})();
/* videótábla: a kártyán a „ki végzi” címkére kattintva kis ablak – ugyanaz a kártya, mint régen fent (vágó, darabszám, törlés) – Ervin, 2026-12-04 */
(function(){const close=()=>{const x=document.getElementById('bdWhoPop');if(x)x.remove();};
  ACT['bd-who']=b=>{const was=document.getElementById('bdWhoPop');close();if(was&&was.dataset.vid===b.dataset.vid)return;const d=S.draft;if(!d||d.id!==b.dataset.pid)return;
    const h=postCards(d,projLocked(),svcLockOf(d,'post'),{vid:b.dataset.vid});if(!h)return;const m=document.createElement('div');m.id='bdWhoPop';m.className='bd-who-pop';m.dataset.vid=b.dataset.vid;m.innerHTML=h;document.body.appendChild(m);try{cmbAuto();}catch(e){}
    const r=b.getBoundingClientRect();m.style.top=(r.bottom+6+scrollY)+'px';m.style.left=Math.max(8,Math.min(r.left+scrollX,innerWidth-m.offsetWidth-8))+'px';};
  document.addEventListener('click',e=>{if(!e.target.closest('#bdWhoPop,[data-action=bd-who],.cmb-list,.cmb-pop'))close();},true);
  document.addEventListener('change',e=>{if(e.target.closest&&e.target.closest('#bdWhoPop'))setTimeout(close,0);});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')close();});})();

/* Mentés után nyitva maradó ablak (2026-12-07): minden …Modal függvény hívását megjegyezzük, hogy mentés után ugyanazzal – friss adatokkal – újra ki tudjuk rajzolni (mdKeep) */
Object.getOwnPropertyNames(window).filter(n=>/Modal$/.test(n)&&!/^(openModal|closeModal|confirmModal)$/.test(n)&&typeof window[n]==='function').forEach(n=>{const o=window[n];if(o._mdw)return;const w=function(...a){MD_BLD={name:n,args:a,t:Date.now()};return o.apply(this,a);};w._mdw=1;try{window[n]=w;}catch(e){}});
/* érintőképernyőn az oldal soha nem marad oldalra elgörgetve (frissítéskor a böngésző visszaállította a vízszintes helyzetet – 2026-12-10) */
try{if('scrollRestoration' in history)history.scrollRestoration='manual';
  const fixX=()=>{if(window.scrollX)window.scrollTo(0,window.scrollY);};window.addEventListener('load',()=>{fixX();setTimeout(fixX,300);setTimeout(fixX,1500);});
  window.addEventListener('scroll',()=>{if(window.scrollX&&matchMedia('(pointer:coarse)').matches)fixX();},{passive:true});window.addEventListener('orientationchange',()=>setTimeout(fixX,400));}catch(e){}

/* Érintőképernyőn a húzható (draggable) naptársávok / kártyák koppintása néha nem ad „click”-et (iOS Safari): ha a koppintás után
   nem jön kattintás, mi indítjuk el (Ervin, 2026-12-16 – „nem tudok a projektekre lépni, nem hozza be, amikor érintem”). */
(()=>{let T=null;document.addEventListener('touchstart',e=>{const el=e.target.closest&&e.target.closest('[draggable="true"][data-action]');if(!el||e.touches.length!==1){T=null;return;}const t=e.touches[0];T={el,x:t.clientX,y:t.clientY,at:Date.now(),clicked:false};},{passive:true,capture:true});
  document.addEventListener('touchmove',e=>{if(!T)return;const t=e.touches[0];if(t&&Math.hypot(t.clientX-T.x,t.clientY-T.y)>10)T=null;},{passive:true,capture:true});
  document.addEventListener('click',e=>{if(T&&e.target.closest&&e.target.closest('[data-action]')===T.el)T.clicked=true;},true);
  document.addEventListener('touchend',e=>{if(!T)return;const t0=T;if(Date.now()-t0.at>600){T=null;return;}setTimeout(()=>{if(!t0.clicked&&t0.el.isConnected&&T===t0){T=null;t0.el.click();}},380);},{passive:true,capture:true});})();
