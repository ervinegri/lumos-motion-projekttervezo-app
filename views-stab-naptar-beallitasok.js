'use strict';
/* ===== Stáb ===== */
const prioNum=c=>9;   // a P1–P3 prioritás megszűnt (Ervin, 2026-11-10): a sorrend a húzással beállított sorrend, majd név
function prioBadge(c){return '';}
/* 3.7. pont: 12 hónapon belül 3 súlyos vagy kritikus hiba → azonnali felmondás joga */
function penStrikes(cid){const from=addDays(todayISO(),-365);let n=0;S.projects.forEach(p=>(p.penalties||[]).forEach(x=>{if(x.crewId===cid&&x.status==='approved'&&(x.kind==='severe'||x.kind==='critical')&&String(x.decidedAt||x.at).slice(0,10)>=from)n++;}));return n;}
function penStrikeNote(cid){   // az elmúlt 12 hónap összes jóváhagyott hibája, kategóriánként; a súlyos/kritikus darabszám a 3.7. pont miatt külön
  const from=addDays(todayISO(),-365),all=[];S.projects.forEach(p=>(p.penalties||[]).forEach(x=>{if(x.crewId===cid&&x.status==='approved'&&String(x.decidedAt||x.at).slice(0,10)>=from)all.push({p,x});}));
  if(!all.length)return '';const n=penStrikes(cid),by={};all.forEach(({x})=>{by[x.kind]=(by[x.kind]||0)+1;});
  const ORD=['critical','severe','unfit','prestige','light','damage'],SH={critical:'kritikus',severe:'súlyos',unfit:'alkalmatlan állapot',prestige:'presztízsveszteség',light:'enyhe',damage:'kártérítés'};
  const parts=ORD.filter(k=>by[k]).map(k=>by[k]+' '+SH[k]);
  const tip=all.sort((a,b)=>String(b.x.at).localeCompare(String(a.x.at))).map(({p,x})=>`${fmtShort(pr(p)?pr(p).start:String(x.at).slice(0,10))} · ${p.name||''} – ${(PEN_KINDS[x.kind]||{}).label||''}${x.kind==='damage'?' '+ftFmt(x.amount):' '+num(x.pct)+'%'}${x.reason?': '+penPlain(x.reason).replace(/\s+/g,' ').slice(0,90):''}`).join('\n');
  return `<p class="pen-strike${n>=3?' bad':''}" data-tip="${esc(tip)}" tabindex="0">⚠️ ${all.length} hiba az elmúlt 12 hónapban: ${parts.join(', ')}${n>=3?' – a szerződés 3.7. pontja szerint (3 súlyos/kritikus hiba) azonnali hatályú felmondásra van jogotok.':''}</p>`;}
/* Értékesítő a stábban: akinek értékesítői fiókja van, vagy csak értékesítői (és ajánlói) szerepe */
const isExtraCrew=c=>(c.roles||[]).some(r=>r==='Szereplő'||r==='Statiszta')&&(c.roles||[]).every(r=>r==='Szereplő'||r==='Statiszta');   /* statiszta / modell: külön alfül */
const isSalesCrew=c=>!(c.roles||[]).some(r=>r!=='Értékesítő'&&r!=='Ajánlói jutalék')&&((S.salesPeople||[]).some(x=>x.crewId===c.id)||(c.roles||[]).includes('Értékesítő'));   /* csak aki kizárólag értékesít: akinek gyártási szerepe is van (pl. operatőr), a Stábban marad – a jutaléka ettől változatlan */
/* Munkatársi szerződés (csak az ügyvezető látja – a háttér másnak nem is küldi el) */
const crewDocsOf=cid=>isAdmin()?(S.crewDocs||[]).filter(d=>d.crewId===cid).sort((a,b)=>String(b.signedAt||b.createdAt).localeCompare(String(a.signedAt||a.createdAt))):[];
function crewDocKv(c){if(!isAdmin()||!Array.isArray(S.crewDocs))return '';const L=crewDocsOf(c.id);
  return `<div class="kv"><span>Szerződés</span>${L.length?`<span class="cdoc-links">${L.map(d=>`<button class="cdoc-open" type="button" data-action="crew-doc-open" data-id="${esc(d.id)}" data-tip="${esc(d.fileName||'')}">📄 ${esc(d.title||'Szerződés')}${d.signedAt?` <span class="muted">(${esc(d.signedAt.replace(/-/g,'.'))}.)</span>`:''}</button>`).join('')}</span>`:`<button class="cdoc-open warn-txt" type="button" data-action="edit-crew" data-id="${esc(c.id)}" data-focus="cdoc">nincs feltöltve</button>`}</div>`;}
function crewDocIcon(c){if(!isAdmin())return '';const L=crewDocsOf(c.id);return L.length?`<button class="cdoc-ic" type="button" data-action="crew-doc-open" data-id="${esc(L[0].id)}" data-tip="Szerződés: ${esc(L[0].title||'')}" aria-label="${esc(c.name)} szerződése">📄</button>`:'';}
/* Naponta egyszer, a háttérben: a külsősök egyértelműen aláírt szerződései (fájlnévben „aláírt” + szerződés) bekerülnek a Gmailből */
/* Belépéskor egyszer a háttérben: Sales App szinkron (új megrendelések, értékesítő a csapatban) – ha változott valami, frissül a nézet */
/* háttér-szinkron legfeljebb N percenként, az összes nyitott lapra és újratöltésre együtt (a böngésző tárolja) – az újratöltések ne ébresszék fölöslegesen az adatbázist */
function bgThrottle(k,ms){try{const t=Number(localStorage.getItem('lpm_bg_'+k)||0);if(Date.now()-t<ms)return false;localStorage.setItem('lpm_bg_'+k,String(Date.now()));}catch(e){}return true;}
function salesSyncBg(){if(!isAdmin()||S._ssBg)return;S._ssBg=1;if(!bgThrottle('salessync',5*60000))return;setTimeout(async()=>{try{const r=await call('salesSyncNow');if(r&&(r.created||r.updated||r.deals||r.sellers||r.cancelled||r.orderForms||r.proformas))load(true);}catch(e){}},6000);}
function crewDocsAutoBg(){if(!isAdmin()||S._cdAuto)return;S._cdAuto=1;const k='lpm_cdauto',d=todayISO();let last='';try{last=localStorage.getItem(k)||'';}catch(e){}if(last===d)return;
  setTimeout(async()=>{try{const r=await call('crewDocsImport',{strict:true});try{localStorage.setItem(k,d);}catch(e){}const L=r.plan||[];if(r.crewDocs)S.crewDocs=r.crewDocs;
    if(L.length){toast('📥 '+L.length+' aláírt szerződés bekerült a Gmailből: '+L.map(x=>x.crew+' – '+x.title).join(', '));if(!$('modalRoot').innerHTML)render(true);}}catch(e){S._cdAuto=0;}},4000);}
function crewDocSection(c){if(!isAdmin()||!c)return '';const L=crewDocsOf(c.id);
  return `<div class="field full cdoc-sec" id="cdoc"><span class="lbl">📄 Szerződések és dokumentumok <span class="muted" style="font-weight:500">· csak az ügyvezető látja</span></span><div style="margin:4px 0 8px"><button type="button" class="btn small" data-action="crew-ctr" data-id="${esc(c.id)}">📝 Keretszerződés készítése / küldése</button> <button type="button" class="btn small outline" data-action="crew-ctr" data-kind="auto" data-id="${esc(c.id)}">🚐 Citan használati megállapodás</button></div>
    ${L.length?`<div class="cdoc-list">${L.map(d=>`<div class="cdoc-row"><button class="cdoc-open" type="button" data-action="crew-doc-open" data-id="${esc(d.id)}">📄 <b>${esc(d.title||'Szerződés')}</b></button><span class="muted">${d.signedAt?'aláírva '+esc(d.signedAt.replace(/-/g,'.'))+'.':'feltöltve '+esc(String(d.createdAt||'').slice(0,10).replace(/-/g,'.'))+'.'}${d.note?' · '+esc(d.note):''}</span><button class="x cdoc-ren" type="button" data-action="crew-doc-ren" data-id="${esc(d.id)}" aria-label="Átnevezés" data-tip="Átnevezés">✏️</button><button class="x" type="button" data-action="crew-doc-del" data-id="${esc(d.id)}" aria-label="Dokumentum törlése" data-tip="Törlés">×</button></div>`).join('')}</div>`:'<p class="hint" style="margin:0">Még nincs feltöltött szerződés vagy dokumentum.</p>'}
    <div class="cdoc-add"><input class="inp" id="cdoc-title" placeholder="Megnevezés (nem kötelező – a fájlnévből kitalálom)" maxlength="120"><input class="inp" id="cdoc-date" type="date" aria-label="Aláírás dátuma" title="Aláírás dátuma (nem kötelező)"></div>
    <label class="cdoc-drop" data-id="${esc(c.id)}"><input type="file" id="cdoc-file" data-id="${esc(c.id)}" accept=".pdf,.doc,.docx,.jpg,.jpeg,.png" multiple hidden><span class="cdoc-drop-t">📎 <b>Húzd ide a szerződést vagy dokumentumot</b>, vagy kattints a kiválasztáshoz</span><small class="muted" id="cdoc-fn">PDF, Word vagy kép · legfeljebb 30 MB · azonnal feltöltődik</small></label></div>`;}
function viewCrew(){
  const T=todayISO(),f=S.cf,q=f.q.trim().toLowerCase();
  const salesTab=S.tab==='ertekesitok',extraTab=S.tab==='statisztak';
  const LISTV=!salesTab;   /* a Stáb és a Szereplők mindig listában (a kártyanézet megszűnt); az Értékesítők kártyán – ott a jutalék és a havi fix is látszik */   // külön alfül: Stáb (szakemberek), Értékesítők (ügyvezető) és Statiszták
  const base=crewSorted().filter(c=>extraTab?isExtraCrew(c):!isExtraCrew(c)&&(!isAdmin()||(salesTab?isSalesCrew(c):!isSalesCrew(c))));let list=base;
  if(f.role&&!CREW_ROLES.includes(f.role)&&!CREW_SKILLS.includes(f.role))f.role='';   /* megszűnt / átnevezett szerepre beragadt szűrő ne rejtse el a listát */
  if(f.role)list=list.filter(c=>(c.roles||[]).includes(f.role)||(c.skills||[]).includes(f.role));
  if(q)list=list.filter(c=>fold([c.name,c.phone,c.email,c.company,(c.roles||[]).join(' '),(c.skills||[]).join(' '),c.note].join(' ')).includes(fold(q)));
  const internal=S.crew.filter(c=>(c.type==='Belsős'||isEmployee(c))).length;
  const nextOf=c=>S.projects.filter(p=>p.status!=='lemondva'&&pr(p)&&pr(p).end>=T&&crewIds(p).has(c.id)).sort(byStart);
  const cardsOf=L=>LISTV?'':L.map(c=>{
    const next=S.projects.filter(p=>p.status!=='lemondva'&&pr(p)&&pr(p).end>=T&&crewIds(p).has(c.id)).sort(byStart);
    const role=p=>p.lead===c.id?'projektvezető':((p.crew||[]).filter(a=>a.crewId===c.id).map(a=>a.role.toLowerCase()).join(', '));
    const sub=[c.type,c.company].filter(Boolean).join(' · ');
    return `<article class="pcard crew-card" data-crew-card="${esc(c.id)}"${ro()?'':' draggable="true" title="Húzd a kártyát a sorrend módosításához"'}>
      <div class="pc-top">${avatar(c)}<div class="pc-id"><div class="pc-name">${esc(c.name)} ${prioBadge(c)}</div>${sub?`<div class="pc-sub">${esc(sub)}</div>`:''}</div>
        <button class="pc-edit w" type="button" data-action="edit-crew" data-id="${esc(c.id)}" aria-label="${esc(c.name)} szerkesztése" title="Szerkesztés">✎</button></div>
      <div class="roles">${(c.roles||[]).map(r=>`<span class="statuspill">${esc(r)}</span>`).join('')||'<span class="muted" style="font-size:13px">Nincs szerep megadva</span>'}</div>
      ${(c.skills||[]).length?`<div class="skills">${c.skills.map(s=>`<span class="skill">${esc(s)}</span>`).join('')}</div>`:''}
      <div>${c.phone?`<div class="kv"><span>Telefon</span><button class="copy" type="button" data-action="copy" data-text="${esc(c.phone)}">${esc(c.phone)}</button></div>`:''}
        ${c.email?`<div class="kv"><span>E-mail</span><button class="copy mail" type="button" data-action="copy" data-text="${esc(c.email)}">${esc(c.email).replace('@','<wbr>@')}</button></div>`:'<div class="kv"><span>E-mail</span><span class="warn-txt">nincs megadva</span></div>'}
        ${crewDocKv(c)}${(()=>{const sp=isAdmin()&&(S.salesPeople||[]).find(x=>x.crewId===c.id);if(!sp)return '';   // értékesítő díjazása (csak az ügyvezető látja)
        return `<div class="kv"><span>Havi fix</span><b class="tnum">${(m=>salAt(sp,m)?huf(salAt(sp,m)):'nincs')(new Date().toISOString().slice(0,7))}</b></div><div class="kv"><span>Jutalék</span><b>${num(sp.commLow)}% · ${huf(sp.commLimit)} felett ${num(sp.commHigh)}%</b></div>`;})()}</div>
      ${c.note?`<p class="pc-note">${esc(c.note)}</p>`:''}
      ${penStrikeNote(c.id)}
    </article>`;}).join('');
  const rowsOf=L=>!LISTV?'':L.map(c=>{const n=nextOf(c)[0];
    return `<tr class="crew-row" data-action="edit-crew" data-id="${esc(c.id)}" title="${esc(c.name)} szerkesztése"><td><div class="nm" style="display:flex;gap:6px;align-items:center">${esc(c.name)} ${prioBadge(c)}${crewDocIcon(c)}</div>${c.company?`<div class="ser">${esc(c.company)}</div>`:''}</td>
      <td><span class="crw-l1">${esc((c.roles||[]).join(', '))||'<span class="muted">—</span>'}</span>${(c.skills||[]).length?`<div class="ser">${esc(c.skills.join(', '))}</div>`:''}</td>
      <td>${c.phone?`<button class="copy" style="text-align:left;white-space:nowrap" type="button" data-action="copy" data-text="${esc(c.phone)}">${esc(c.phone)}</button>`:''}</td>
      <td class="cl-em">${c.email?`<button class="copy mail" style="text-align:left" type="button" data-action="copy" data-text="${esc(c.email)}" title="${esc(c.email)}">${esc(c.email).replace('@','<wbr>@')}</button>`:'<span class="warn-txt">nincs</span>'}</td>
</tr>`;}).join('');
  const pc=n=>base.filter(c=>prioNum(c)===n).length;
  return `<div class="page-head crew-head"><div class="grow"><h2>${salesTab?'Értékesítők':extraTab?'Szereplők':'Stáb'}</h2></div>${ro()?'':undoBar()}
      ${!salesTab&&isAdmin()&&Array.isArray(S.crewDocs)?`<button class="btn outline w" type="button" data-action="crew-docs-gmail" title="A külsősök aláírt szerződéseit megkeresi a leveleid között, és feltölti őket" aria-label="Szerződések a Gmailből">📥<span class="ch-lbl"> Szerződések a Gmailből</span></button>`:''}
      ${!salesTab&&isAdmin()?`<button class="btn outline w" type="button" data-action="crew-ctr-new"${extraTab?' data-kind="modell"':''} title="${extraTab?'Szereplői keretszerződés':'Alvállalkozói keretszerződés'} a munkatárs adataival – letöltés vagy küldés e-mailben">📝 Új szerződés</button>`:''}
      <button class="btn primary w" type="button" data-action="new-crew">${salesTab?'+ Új értékesítő':extraTab?'+ Új szereplő':'+ Új munkatárs'}</button></div>
    <div class="toolbar crew-tools"><input class="inp search" id="q-crew" type="search" placeholder="Keresés: név, szerep, cég" value="${esc(f.q)}" aria-label="Stáb keresése">
      <select class="inp" id="crew-role-filter" style="width:auto" aria-label="Szűrés szerep szerint" data-cmb="Szerep…"><option value="" data-keep="1">Minden szerep</option><optgroup label="Szerep">${CREW_ROLES.map(r=>`<option${r===f.role?' selected':''}>${esc(r)}</option>`).join('')}</optgroup><optgroup label="Részletek">${CREW_SKILLS.map(r=>`<option${r===f.role?' selected':''}>${esc(r)}</option>`).join('')}</optgroup></select>
</div>
    ${(()=>{const block=L=>{const rows=rowsOf(L),cards=cardsOf(L);return rows?`<div class="tbl-wrap"><table class="crew-tbl"><thead><tr><th>Név</th><th>Szerepek</th><th>Telefon</th><th>E-mail</th></tr></thead><tbody>${rows}</tbody></table></div>`:cards?`<div class="cards">${cards}</div>`:'';};
      if(!list.length)return `<div class="panel">${empty(S.crew.length?'Nincs a szűrésnek megfelelő munkatárs.':'Még nincs munkatárs. Vedd fel a stábot az „Új munkatárs” gombbal.')}</div>`;
      return block(list);})()}`;
}

/* ===== Naptár ===== */
const F_MONTH=new Intl.DateTimeFormat('hu-HU',{year:'numeric',month:'long',timeZone:'UTC'});
const WD_SHORT=['H','K','Sze','Cs','P','Szo','V'];
function calRange(month){const first=month+'-01';const wd=(toDate(first).getUTCDay()+6)%7;const start=addDays(first,-wd);return {first,start,end:addDays(start,41)};}
/* Naptár gyorsítás: a hónap eseményeit a böngésző is megjegyzi (azonnal megjelenik), a háttérben frissül;
   a szomszédos hónapokat előre betöltjük. */
const CAL_LS='lpm_cal_v1_';
function calCacheGet(m){try{const c=JSON.parse(localStorage.getItem(CAL_LS+m)||'null');if(c&&c.tk===String(TOKEN).slice(-16)&&Array.isArray(c.ev))return c;}catch(e){}return null;}
function calCacheSet(m,ev){try{localStorage.setItem(CAL_LS+m,JSON.stringify({tk:String(TOKEN).slice(-16),at:Date.now(),ev}));}catch(e){}}
function calCacheClear(){try{Object.keys(localStorage).filter(k=>k.indexOf(CAL_LS)===0).forEach(k=>localStorage.removeItem(k));}catch(e){}}
const shiftMonth=(m,d)=>{const [y,mo]=m.split('-').map(Number);const t=new Date(Date.UTC(y,mo-1+d,1));return t.toISOString().slice(0,7);};
const TL_DAY_WIDTH=44;
// A következő hónap eleje széles ablakban is elérhető legyen a rács végéről.
const tlMonthsAhead=()=>Math.max(1,Math.ceil(document.documentElement.clientWidth/(28*TL_DAY_WIDTH)));
window.addEventListener('resize',()=>{
  const w=document.querySelector('.tl-wrap');
  if(w&&Number(w.dataset.ahead)!==tlMonthsAhead())render(true);
});
function loadVagoi(month){if(ro())return;const k='v:'+month;S.cal.at=S.cal.at||{};if(S.cal.loading[k])return;if(S.cal.ev2[month]&&Date.now()-(S.cal.at[k]||0)<60000)return;
  if(S.cal.err[k]&&Date.now()-((S.cal.errAt||{})[k]||0)<60000)return;const r=calRange(month);S.cal.loading[k]=true;
  call('calendarEvents',{from:r.start,to:r.end,cal:'vagoi',fresh:!!(S.cal.fresh||{})[k]}).then(ev=>{S.cal.ev2[month]=ev||[];S.cal.at[k]=Date.now();if(S.cal.fresh)delete S.cal.fresh[k];delete S.cal.err[k];})
    .catch(e=>{S.cal.err[k]=errText(e);(S.cal.errAt=S.cal.errAt||{})[k]=Date.now();})
    .finally(()=>{delete S.cal.loading[k];if(S.tab==='naptar'&&!S.projectId&&!$('modalRoot').innerHTML)render(true);});}
function loadCalEvents(month){if(ro())return;loadVagoi(month);   // a szakember csak a saját projektjeit látja (a Google Naptárhoz nincs hozzáférése)
  const r=calRange(month),key=month;S.cal.at=S.cal.at||{};
  if(S.cal.loading[key])return;
  if(!S.cal.events[key]){const c=calCacheGet(month);if(c){S.cal.events[key]=c.ev;S.cal.at[key]=0;}}
  if(S.cal.events[key]&&Date.now()-(S.cal.at[key]||0)<60000)return;
  if(S.cal.err[key]&&Date.now()-(S.cal.errAt&&S.cal.errAt[key]||0)<60000)return;   // hiba után ne kérdezzük újra azonnal (különben végtelen újrarajzolás)
  S.cal.loading[key]=true;
  call('calendarEvents',{from:r.start,to:r.end,fresh:!!(S.cal.fresh||{})[key]}).then(ev=>{S.cal.events[key]=ev||[];S.cal.at[key]=Date.now();if(S.cal.fresh)delete S.cal.fresh[key];calCacheSet(month,S.cal.events[key]);delete S.cal.err[key];if(S.cal.errAt)delete S.cal.errAt[key];})
    .catch(e=>{S.cal.err[key]=errText(e);(S.cal.errAt=S.cal.errAt||{})[key]=Date.now();if(errText(e).indexOf('AUTH_REQUIRED')>=0)handleErr(e);})
    .finally(()=>{delete S.cal.loading[key];if(S.tab==='naptar'&&S.cal.month===month)render(true);});
}
/* Friss lekérés a Google Naptárból (a szerver 5 perces gyorsítótára nélkül): Frissítés gombra, és amikor visszatérsz az app fülére
   – így a Google Naptárban törölt / módosított esemény azonnal eltűnik / frissül itt is. */
function calForceFresh(){const m=S.cal.month;S.cal.at={};S.cal.fresh={};[m,'v:'+m].forEach(k=>{S.cal.fresh[k]=1;});}
/* ha az app (pl. mobilon a háttérben) átaludt egy napot: a naptár a mai napra ugrik */
let CAL_DAY=todayISO();
document.addEventListener('visibilitychange',()=>{if(document.visibilityState!=='visible')return;const t=todayISO();if(t===CAL_DAY)return;const was=CAL_DAY;CAL_DAY=t;if(S.cal&&(!S.cal.month||S.cal.month===was.slice(0,7))){S.cal.month=t.slice(0,7);if(!S.cal.sel||S.cal.sel===was)S.cal.sel=t;}if(S.cal)S.cal.tlPos=null;if(S.tab==='naptar')render(true);});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState!=='visible'||S.tab!=='naptar'||!TOKEN)return;calForceFresh();loadCalEvents(S.cal.month);});
function prefetchCal(m,ahead){if(ro()||!TOKEN)return;loadCalEvents(m);setTimeout(()=>{
  if(!TOKEN)return;
  loadCalEvents(shiftMonth(m,-1));
  for(let i=1;i<=ahead;i++)loadCalEvents(shiftMonth(m,i));
},800);}
/* Szakember: vágóként (is) dolgozik? – akkor a naptárban választhat a terepi és a vágói munkái között */
const crewCuts=(p,me)=>!!me&&(p.crew||[]).some(a=>a.crewId===me&&a.role==='Vágó');
/* Utómunka-felelős: vágó vagy a fotók utómunkájára ténylegesen kijelölt fotós. */
const photoPostWork=p=>postTasks(p).some(t=>t.k==='foto_db');
const crewPhotoPost=(p,id)=>!!id&&photoPostWork(p)&&taskOwners(p,'foto_db').includes(id);
/* Idővonal: a jóváhagyott videók aránya zöld kitöltésként a sávon (csak részleges jóváhagyásnál) */
const tlOkFill=(p,from)=>{if(!p||p.status==='atadva'||p.status==='lemondva')return '';const vs=Array.isArray(p.videos)?p.videos:[],tot=vs.length;if(!tot)return '';const ok=vs.filter(v=>v.st==='jovahagyva').length,wt=vs.filter(v=>v.st==='leadva').length;if(ok>=tot||(!ok&&!wt))return '';from=from||0;const w=100-from,a=ok/tot*w,b=wt/tot*w;   // a vágási (lila) rész: zöld = jóváhagyva, sárga = jóváhagyásra vár (arányosan)
  const nm=v=>'• '+String(v.name||'Videó'),tOk='✅ Jóváhagyva ('+ok+'):\n'+vs.filter(v=>v.st==='jovahagyva').map(nm).join('\n'),tWt='📤 Jóváhagyásra vár ('+wt+'):\n'+vs.filter(v=>v.st==='leadva').map(nm).join('\n');   // ráhúzva: melyik videók tartoznak az adott részhez
  return (ok?`<span class="tl-okfill" style="left:${from}%;width:${a.toFixed(1)}%" data-tip="${esc(tOk)}"></span>`:'')+(wt?`<span class="tl-okfill tl-waitfill" style="left:${(from+a).toFixed(1)}%;width:${b.toFixed(1)}%" data-tip="${esc(tWt)}"><i class="tl-hg">${wt>6?'⏳×'+wt:'⏳'.repeat(wt)}</i></span>`:'');};
const crewVideoPost=(p,id)=>!!id&&hasVideoCutWork(p)&&(
  myPostTasks(p,id).some(t=>t.k!=='foto_db')||
  ((p.crew||[]).some(a=>a.crewId===id)&&(p.videos||[]).some(v=>v.k!=='foto'&&v.editor===id)));   // csak a projekten lévő utómunkás
const crewPostWork=(p,id)=>crewVideoPost(p,id)||crewPhotoPost(p,id);
const crewOnSite=(p,me)=>!!me&&!editOnly(p)&&(p.lead===me||(p.crew||[]).some(a=>a.crewId===me&&(a.role!=='Vágó'||onsiteCut(p,me))));
function crewIsCutter(){const me=(S.me.viewAs&&S.me.viewAs.crewId)||S.me.crewId,c=crewById(me);return !!me&&((c&&(c.roles||[]).includes('Vágó'))||S.projects.some(p=>crewPostWork(p,me)));}
function calCutDue(){try{return localStorage.getItem('lpm_cal_cutdue')!=='0';}catch(e){return true;}}
function cutOkMine(p,me){const own=(p.videos||[]).filter(v=>vidOwner(p,v)===me);return own.length>0&&own.every(v=>v.st==='jovahagyva');}   // a vágó minden videóját jóváhagyták: nála már nem kell látszania
function calKind(){return ro()&&crewIsCutter()?(S.cal.kind||''):'';}   // szakember (vágó is): '' mind, 'site' terepi, 'cut' vágói munkák
function calItems(month){
  const r=calRange(month),items=[];
  const linked=new Set(S.projects.map(p=>p.calEventId).filter(Boolean));
  const me=ro()?((S.me.viewAs&&S.me.viewAs.crewId)||S.me.crewId):'',cutter=ro()&&crewIsCutter()&&calKind()!=='site',onlyCut=calKind()==='cut';
  S.projects.forEach(p=>{const q=pr(p);let pre='';
    if(cutter){const cut=crewPostWork(p,me)&&!cutOkMine(p,me);
      if(cut){const due=dueDate(p),q0=pr(p);let st=q0?addDays(q0.end,1):due;if(due&&st>due)st=due;   // a vágás a projekt utáni naptól a leadás napjáig tart
        if(S.cal.mode!=='ido')st=due;   /* havi nézetben csak a leadási határidő napja (mint a vezetői naptárban); az idővonalon a teljes vágási időszak */
        if(due&&st<=r.end&&due>=r.start)items.push({kind:'p',cut:true,id:p.id,title:(crewPhotoPost(p,me)&&!crewVideoPost(p,me)?'📷 ':'✂️ ')+(p.name||'Névtelen projekt'),date:st,endDate:due,time:'',status:p.status||'tervezes',venue:''});}   // a vágói leadási határidő külön, lilával
      if(editOnly(p))return;}
    if(!ro()&&!editOnly(p)&&(hasVideoCutWork(p)||photoPostWork(p))&&calCutDue()&&p.status!=='lemondva'&&(!S.cal.cutter||crewPostWork(p,S.cal.cutter))){const due=dueDate(p);   // vezetői havi naptár: a vágók leadási határideje (pipával ki-be kapcsolható)
      if(due&&due>=r.start&&due<=r.end)items.push({kind:'p',cut:true,id:p.id,title:((hasVideoCutWork(p)&&(!S.cal.cutter||crewVideoPost(p,S.cal.cutter)))?'✂️ ':'📷 ')+(p.name||'Névtelen projekt'),date:due,endDate:due,time:'',status:p.status||'tervezes',venue:''});}
    if(editOnly(p)){if(ro()||(S.cal.mode!=='ido'&&!calCutDue())||(S.cal.cutter&&!crewPostWork(p,S.cal.cutter))||!q||q.end<r.start||q.start>r.end)return;pre='✂️ ';}   // a „Vágói határidők” pipa ezt is elrejti   // videóvágás: nem terepi munka, lilán a leadás napján
    if(onlyCut)return;   // csak a vágói munkák
    if(calKind()==='site'&&!crewOnSite(p,me))return;   // terepi szűrő: csak a saját helyszíni munkák
    if(!q||q.end<r.start||q.start>r.end)return;   // terepen: a projekt a saját napjain, zölden (ahogy a többieknél)
    items.push({kind:'p',cut:pre!=='',id:p.id,title:pre+(p.name||'Névtelen projekt'),date:q.start,endDate:q.end,time:p.startTime||'',status:p.status||'tervezes',venue:p.venue||''});});
  const cutC=!ro()&&S.cal.cutter?crewById(S.cal.cutter):null,cutMail=cutC?String(cutC.email||'').toLowerCase():'',cutNm=cutC?fold(cutC.name):'';
  const vOk=e=>!cutC||(cutMail&&(e.guests||[]).includes(cutMail))||(!!cutNm&&fold((e.title||'')+' '+(e.description||'')).includes(cutNm));   // kiválasztott vágó: csak az ő vágói bejegyzései
  const myMail=me?String((crewById(me)||{}).email||'').toLowerCase():'';   /* szakember nézetben csak a saját vágói bejegyzései (ahol ő a vendég) */
  ((ro()&&calKind()!=='site')||(!ro()&&(S.cal.mode==='ido'||calCutDue()))?(S.cal.ev2[month]||[]):[]).filter(vOk)   /* a vágói naptár bejegyzései is a „Vágói határidők” pipához tartoznak */
    .filter(e=>!ro()||(!!myMail&&(e.guests||[]).includes(myMail))).filter(e=>!(e.projectId&&projById(e.projectId))&&!(typeof vagoiProjects==='function'&&vagoiProjects(e).open)).forEach(e=>{const dl=S.cal.mode!=='ido';items.push({kind:'v',id:e.id,title:e.title||'(nincs cím)',date:dl?(e.endDate||e.date):e.date,endDate:e.endDate||e.date,time:e.start||'',venue:e.location||'',lp:vLinkProj(e)});});
  /* szabadságok (a szakember csak a sajátját kapja meg a háttértől) – halvány sávként */
  timeoffMine().forEach(o=>{const t=o.to||o.from;if(!o.from||t<r.start||o.from>r.end)return;if(!ro()&&S.cal.cutter&&o.crewId!==S.cal.cutter)return;
    if(!ro()&&S.cal.busyOn&&typeof busyMe==='function'&&o.crewId!==busyMe())return;   /* vezető, nyitott lakat: csak a saját foglalt napjai látszanak (Ervin, 2026-12-01) */
    items.push({kind:'o',id:o.id,title:toIc(o)+' '+(ro()?'':shortName(o.crewName||'')+' – ')+(TIMEOFF_KIND[o.kind]||'foglalt')+(o.half==='de'?' (de.)':o.half==='du'?' (du.)':''),date:o.from,endDate:t,time:'',venue:''});});
  if(ro())return items.sort((a,b)=>a.date.localeCompare(b.date)||(a.time||'99').localeCompare(b.time||'99'));
  (S.cal.events[month]||[]).forEach(e=>{if(linked.has(e.id)||(e.projectId&&projById(e.projectId)))return;if(/^(🌴|🚫|💼|🤒)/.test(e.title||''))return;   // a szabadság az app saját listájából jön
    items.push({kind:'g',id:e.id,title:e.title||'(nincs cím)',date:e.date,endDate:e.endDate||e.date,time:e.start||'',venue:e.location||''});});
  return items.sort((a,b)=>a.date.localeCompare(b.date)||(a.time||'99').localeCompare(b.time||'99')||a.title.localeCompare(b.title,'hu'));
}
/* Épp zajló forgatás: ma van, és (ha van megadva) az érkezés és a távozás között vagyunk */
function calLive(p){if(!p||['atadva','lemondva','utomunka','leadva','jovahagyas'].includes(p.status))return false;const r=pr(p),T=todayISO();if(!r||r.start>T||r.end<T)return false;
  const now=new Date().toTimeString().slice(0,5),last=r.end===T&&r.end>r.start,st=String((T>r.start&&p.lastStartTime&&last?p.lastStartTime:p.startTime)||''),en=String((last&&p.lastEndTime)||p.endTime||'');
  return (!/^\d{2}:\d{2}$/.test(st)||now>=st)&&(!/^\d{2}:\d{2}$/.test(en)||now<en);}
function calChip(it,day){
  const cont=it.date<day;
  const dim=it.kind==='p'&&crewDim(projById(it.id)||{});
  const live=it.kind==='p'&&calLive(projById(it.id));
  const drag=!ro()&&(it.kind==='g'||it.kind==='v'||(it.kind==='p'&&it.status!=='atadva'));   // a szabadság nem húzható
  const cls=it.kind==='o'?'cal-chip o':it.kind==='p'?`cal-chip p st-${esc(it.status)}${dim?' dim':''}${live?' live':''}${it.cut?' cut':''}${(q=>q&&isTent(q))(projById(it.id))?' tent':''}`:it.kind==='v'?'cal-chip v'+((q=>(q&&q.status==='atadva')||(!q&&(it.endDate||it.date)<todayISO())?' v-ok':'')(it.lp&&projById(it.lp))):'cal-chip g'+((it.endDate||it.date)<todayISO()?' g-past':'');
  return `<button type="button" class="${cls}${cont?' cont':''}"${drag?` draggable="true" data-drag-day="${day}"`:''} data-action="${it.kind==='o'?'cal-busy-chip':it.kind==='p'?(it.cut?'bd-lane':'open-project'):it.kind==='v'?'cal-vevent':'cal-event'}" data-id="${esc(it.id)}" data-kind="${it.kind}" data-tipid="${esc(it.id)}">${cont?'↳ ':it.time?`<b>${esc(it.time)}</b> `:''}${esc(it.title)}</button>`;
}
/* Idővonal nézet: soronként egy projekt / esemény, oszloponként a hónap napjai, függőleges vonal a mai napon */
/* Az idővonal bal felső sarkában a látható rész hónapja */
function tlCorner(w,scrolling){const b=w&&w.querySelector('.tl-cm');if(!b)return;const lw=(w.querySelector('.tl-lbl')||{}).offsetWidth||0,n=Number(b.dataset.n),cw=(w.scrollWidth-lw)/n;
  const d=addDays(b.dataset.first,Math.min(n-1,Math.max(0,Math.round(w.scrollLeft/cw)+3)));const t=d.slice(0,4)+'. '+F_MONTH.format(toDate(d)).replace(/^\d{4}\.\s*/,'').toLowerCase();if(b.textContent!==t)b.textContent=t;
  /* görgetés közben is képkockánként frissül a sorok szűrése és a hónapválasztó (Ervin, 2026-12-18 – „már a görgetés alatt is frissüljön”); csak az átrendezés (újrarajzolás a betöltött időszak szélén) vár a megállásra */
  /* csak azok a sorok látszanak, amelyeknek a sávja a látható időszakba esik – így nincs üres sor */
  const v0=Math.floor(w.scrollLeft/cw)+1,v1=Math.ceil((w.scrollLeft+w.clientWidth-lw)/cw);let k=0;
  if(!w._tlR||!w._tlR.length||!w._tlR[0].r.isConnected)w._tlR=[...w.querySelectorAll('.tl-it')].map(r=>({r,a:Number(r.dataset.a),b:Number(r.dataset.b),on:null}));   // a sorok egyszer kigyűjtve (görgetés közben nincs DOM-keresés)
  w._tlR.forEach(o=>{const on=o.b>=v0&&o.a<=v1;if(on)k++;if(on===o.on)return;o.on=on;o.r.classList.toggle('tl-out',!on);o.r.toggleAttribute('aria-hidden',!on);});   // csak a változó sor módosul   // animáltan tűnik el / jön vissza
  const tl0=w.querySelector('.tl.tl-noanim');if(tl0)requestAnimationFrame(()=>requestAnimationFrame(()=>tl0.classList.remove('tl-noanim')));   // első rajzoláskor nincs animáció
  const c=w.querySelector('.tl-cnt');if(c)c.textContent=k+' tétel látszik';
const e=w.querySelector('.tl-none');if(e)e.hidden=k>0;
  /* A hónapválasztó követi a görgetést, az ablak megállás után az új hónap köré rendeződik. */
  const vm=d.slice(0,7),MNf=x=>F_MONTH.format(toDate(x+'-01')).replace(/^\d{4}\.\s*/,'').toLowerCase(),yr=x=>x.slice(0,4)!==vm.slice(0,4)?x.slice(0,4)+'. ':'';
  const cur=document.querySelector('.cm-cur'),sides=document.querySelectorAll('.cm-side');
  if(cur){const tt=vm.slice(0,4)+'. '+MNf(vm);if(cur.textContent!==tt){cur.textContent=tt;if(sides[0])sides[0].textContent=yr(shiftMonth(vm,-1))+MNf(shiftMonth(vm,-1));if(sides[1])sides[1].textContent=yr(shiftMonth(vm,1))+MNf(shiftMonth(vm,1));}}
  if(scrolling){clearTimeout(w._tlHv);w._tlHv=setTimeout(()=>{if(w.isConnected)tlCorner(w,false);},260);return;}
  clearTimeout(window._tlRc);const pos0=w.scrollLeft/cw,near=pos0<12||pos0+(w.clientWidth-lw)/cw>n-12;   /* csak a betöltött időszak széle közelében rendezzük át (különben a görgetés közbeni újrarajzolás megakasztaná) */
  const tgt=!near?'':vm!==S.cal.month?vm:shiftMonth(vm,pos0<12?-1:1);   // a szélén mindig tovább tölt (akkor is, ha a látható hónap még a régi)
  if(tgt){const pos=pos0,idx=Math.floor(pos);const keep={d:addDays(b.dataset.first,idx),f:pos-idx,t:w.scrollTop};
    window._tlRc=setTimeout(function go(){if(!w.isConnected)return;if(w.classList.contains('panning')||(w._tlLast&&Date.now()-w._tlLast<500)){window._tlRc=setTimeout(go,250);return;}S.cal.month=tgt;S.cal.tlKeep=keep;S.cal.tlPos=null;render(true);},400);}}
/* Idővonal sávjának felirata: a távozás (végzés) ideje; ha nincs megadva, az érkezésé */
function tlTimes(it,p){const ok=t=>/^\d{2}:\d{2}$/.test(t||'');const en=p?(it.endDate>it.date&&p.lastEndTime?p.lastEndTime:p.endTime):'';return ok(en)?en:(ok(it.time)?it.time:'');}
const tlGrpClosed=()=>{try{return JSON.parse(localStorage.getItem('lpm_tl_grp_closed')||'[]')||[];}catch(e){return [];}};   // idővonal: lecsukott vágó-csoportok
function calTimeline(m,items0,T,ahead){
  const months=Array.from({length:ahead+5},(_,i)=>shiftMonth(m,i-2));   /* szélesebb betöltött időszak (2 hónap vissza, +2 előre): ritkán kell görgetés közben újrarajzolni */
  const first=months[0]+'-01',last=addDays(shiftMonth(m,ahead+3)+'-01',-1),N=diffDays(first,last)+1,days=[];for(let i=0;i<N;i++)days.push(addDays(first,i));
  const col=d=>diffDays(first,d)+1;
  const items=[],ik=new Set();months.forEach(month=>(month===m?items0:calItems(month)).forEach(it=>{if(it.kind==='o')return;   /* a foglalt nap az idővonalon nem külön sor – a projektsávok áthúzása jelzi */const k=it.kind+':'+it.id+(it.cut?':c':'');if(!ik.has(k)){ik.add(k);items.push(it);}}));
  /* Vágás: a projekt utáni naptól a leadási határidőig lila sáv a projekt sorában; ha a határidő a projekt napjára esik, alatta */
  const me=ro()?((S.me.viewAs&&S.me.viewAs.crewId)||S.me.crewId):'';
  const cutOf=p=>{
    if(!p||p.status==='lemondva'||calKind()==='site')return null;
    const person=ro()?me:S.cal.cutter;
    const video=hasVideoCutWork(p)&&(!person||crewVideoPost(p,person));
    const photo=photoPostWork(p)&&(!person||crewPhotoPost(p,person));
    if(!video&&!photo)return null;
    const q=pr(p),due=dueDate(p);if(!q||!due)return null;
    if(editOnly(p)){const c0=String(p.createdAt||'').slice(0,10);return {st:validISO(c0)&&c0<due?c0:due,due,same:false,video,photo};}   // videóvágás: a felvételtől a leadásig
    const st=due>q.end?addDays(q.end,1):due;return {st,due,same:due<=q.end,video,photo};};
  const rows=items.filter(it=>!it.cut&&it.endDate>=first&&it.date<=last&&!(it.kind==='p'&&it.status==='lemondva')&&!(!ro()&&S.cal.cutter&&it.kind!=='v'&&(it.kind!=='p'||!crewPostWork(projById(it.id)||{},S.cal.cutter))));   // a lemondott projekt itt nem látszik; vágó kiválasztásakor csak az ő vágói munkái
  if(calKind()==='site'){for(let i=rows.length-1;i>=0;i--){const it=rows[i];if(it.kind==='v'||(it.kind==='p'&&!crewOnSite(projById(it.id)||{},me)))rows.splice(i,1);}}   // terepi szűrő: csak ahol ő is a helyszínen dolgozik
  const seen=new Set(rows.filter(it=>it.kind==='p').map(it=>it.id));
  S.projects.forEach(p=>{if(seen.has(p.id))return;const c=cutOf(p),q=pr(p);if(!c||c.due<first||c.st>last)return;   // a vágás ide esik, a forgatás korábban volt
    rows.push({kind:'p',id:p.id,title:p.name||'Névtelen projekt',date:q.start,endDate:q.end,time:p.startTime||'',status:p.status||'tervezes',venue:p.venue||'',cutOnly:editOnly(p)||(ro()&&(!crewOnSite(p,me)||calKind()==='cut'))});});
  const vis=it=>{const p=it.kind==='p'?projById(it.id):null,c=p&&cutOf(p);return p&&editOnly(p)&&c?c.st:(c&&c.st<it.date?c.st:it.date);};   // a sorrend a sáv látható kezdete szerint (videóvágásnál a vágás eleje)
  rows.sort((a,b)=>vis(a).localeCompare(vis(b))||(a.time||'99').localeCompare(b.time||'99'));
  /* Jóváhagyásra vár: külön kategória legfelül, lapozástól függetlenül mindig látszik (amíg az ügyfél jóvá nem hagyja) */
  const wCut=!ro()&&S.cal.cutter,wVids=p=>(p.videos||[]).filter(v=>v.st==='leadva'&&(!wCut||vidOwner(p,v)===wCut)),wSince=p=>{const d=wVids(p).map(v=>String(v.at||'').slice(0,10)).filter(validISO).sort()[0];return d||String(p.leadvaAt||p.deliveredAt||'').slice(0,10);};   // jóváhagyásra váró videók (akkor is, ha a projekt többi videója még készül)
  const waitL=S.projects.filter(p=>!['atadva','lemondva'].includes(p.status)&&(wVids(p).length||(!wCut&&(p.status==='leadva'||p.status==='jovahagyas')&&cutOf(p)&&!((p.videos||[]).length&&(p.videos||[]).every(v=>v.st==='jovahagyva')))))   /* a már mind jóváhagyott projekt nem vár */.sort((a,b)=>wSince(a).localeCompare(wSince(b)));
  let wOpen=true;try{wOpen=localStorage.getItem('lpm_tl_wait')!=='0';}catch(e){}
  const waitRows=waitL.length&&(isAdmin()||(S.me&&S.me.role==='editor'))?(()=>{   /* „Jóváhagyásra vár”: egyetlen sor – a cím és mellette a projektek címkéi (nincs külön „Idővonal” sor) */
    const pills=!wOpen?'':waitL.map(p=>{const ld=wSince(p),wn=wVids(p).length,n=validISO(ld)?diffDays(ld,T):null,cu=(p.crew||[]).filter(x=>x.role==='Vágó'&&!(ro()&&x.crewId===me)&&!(!ro()&&S.cal.cutter&&x.crewId===S.cal.cutter)).map(x=>{const c=crewById(x.crewId);return c?huFirst(String(c.name)):'';}).filter(Boolean);
      return `<button type="button" class="tl-pinnote"${wn?` data-tip="${esc('📤 Jóváhagyásra vár:\n'+wVids(p).map(v=>'• '+String(v.name||'Videó')).join('\n'))}"`:''} data-action="${(p.videos||[]).length?'bd-lane':'open-project'}" data-id="${esc(p.id)}"><span class="tl-nm">${esc(p.name||'Névtelen projekt')}</span>${n!=null?(n<=0?'Ma leadva':n+' napja leadva'):'Leadva'}${wn?(()=>{const L=wVids(p).map(v=>String(v.name||'Videó'));return ` · <span class="tl-wv">${esc(L.slice(0,3).join(', '))}${L.length>3?` +${L.length-3}`:''}</span>`;})():''}${cu.length?` · ✂️ ${esc(cu.join(', '))}`:''}</button>`;}).join('');
    return `<div class="tl-row tl-sec tl-wsec"><div class="tl-lbl tl-wline"><button type="button" class="tl-wtog" data-action="tl-wait-toggle" aria-expanded="${wOpen}"><b>${wOpen?'▾':'▸'} ⏳ Jóváhagyásra vár</b><small>${waitL.length}${wOpen?'':' · elrejtve'}</small></button>${pills}</div><div class="tl-track"></div></div>`;})():'';
  const wk=d=>{const w=toDate(d).getUTCDay();return w===0||w===6;};
  const MN=d=>F_MONTH.format(toDate(d)).replace(/^\d{4}\.\s*/,'').toLowerCase();
  /* foglalt napok: a szakember (ill. a kiválasztott utómunka-felelős) foglalt napjain az egész oszlop piros csíkos – a projektek fölött is (Ervin, 2026-12-01) */
  const offWho=ro()?((S.me&&S.me.viewAs&&S.me.viewAs.crewId)||(S.me&&S.me.crewId)||''):(S.cal.cutter||''),offSet=new Set();
  if(offWho&&typeof timeoffMine==='function')(ro()?timeoffMine():(S.timeoff||[]).filter(o=>o.crewId===offWho)).forEach(o=>toDaysOf(o).forEach(d=>offSet.add(d)));
  /* a projektsáv foglalt napjai átlósan pirossal áthúzva: a sáv ::after rétege, napokra bontott háttérrel */
  /* a foglalt nap egész oszlopa egyetlen, folytonos satírozott réteg a fejléctől az aljáig, a sávok fölött is (Ervin, 2026-12-01: „az egész oszlop az aljáig”,
     „optikailag kellemetlen” – a napcellánként / sávonként újrainduló minták helyett összefüggő napoknál egy blokk, egy minta) */
  const offPaint=()=>'';
  const offCols=(()=>{const R=[];days.forEach((d,k)=>{if(!offSet.has(d))return;const r=R[R.length-1];if(r&&r.b===k)r.b=k+1;else R.push({a:k+1,b:k+1});});
    return R.map(r=>`<div class="tl-offcol" style="--i:${r.a};--w:${r.b-r.a+1}" aria-hidden="true"></div>`).join('');})();
  const head=days.map(d=>`<div class="tl-d${wk(d)?' we':''}${offSet.has(d)?' off':''}${d===T?' today':''}${d.slice(8)==='01'?' mstart':''}${d.slice(0,7)!==m?' oth':''}">${Number(d.slice(8))}${d.slice(8)==='01'?`<small class="tl-dmn">${['jan.','febr.','márc.','ápr.','máj.','jún.','júl.','aug.','szept.','okt.','nov.','dec.'][+d.slice(5,7)-1]}</small>`:`<small>${esc(WD_SHORT[(toDate(d).getUTCDay()+6)%7])}</small>`}</div>`).join('');   // a hónap neve az 1-jén, a napok sorában (nincs külön hónapsor)
  const bands=months.map(x=>{const a=col(x+'-01'),b=col(addDays(shiftMonth(x,1)+'-01',-1));return `<div class="tl-mband${x===m?' cur':''}" style="grid-column:${a} / ${b+1}"><span>${esc((x.slice(0,4)!==T.slice(0,4)?x.slice(0,4)+'. ':'')+MN(x+'-01'))}</span></div>`;}).join('');   // a hónap neve a látható rész bal szélén marad
  const bg=days.map(d=>`<i class="${wk(d)?'we':''}${d.slice(8)==='01'?' mstart':''}"></i>`).join('');
  const bodyRows=rows.map(it=>{const a=it.date<first?first:it.date,b=it.endDate>last?last:it.endDate,c0=col(a),c1=col(b);
    const p=it.kind==='p'?projById(it.id):null,sub=p?[p.client,p.venue].filter(Boolean).join(' · '):(it.venue||'');
    const dim=p&&crewDim(p),live=p&&calLive(p);
    const cls=it.kind==='o'?'cal-chip o':it.kind==='p'?`cal-chip p st-${esc(it.status)}${dim?' dim':''}${live?' live':''}${it.cut?' cut':''}${(q=>q&&isTent(q))(projById(it.id))?' tent':''}`:it.kind==='v'?'cal-chip v'+((q=>(q&&q.status==='atadva')||(!q&&(it.endDate||it.date)<todayISO())?' v-ok':'')(it.lp&&projById(it.lp))):'cal-chip g'+((it.endDate||it.date)<todayISO()?' g-past':'');
    const act=it.kind==='o'?'cal-busy-chip':it.kind==='p'?((p&&(p.videos||[]).length)?'bd-lane':'open-project'):it.kind==='v'?'cal-vevent':'cal-event';
    const showBar=it.date<=last&&it.endDate>=first&&!it.cutOnly&&!(p&&editOnly(p));
    const pOk=!!(p&&['leadva','jovahagyas','atadva'].includes(p.status)&&p.status!=='atadva'&&(v=>v&&v.tot&&v.ok===v.tot)(vidProg(p)));   // minden videó jóváhagyva: a forgatási sáv is zöld
    const cc0=p&&cutOf(p),join=!!(showBar&&cc0&&!cc0.same&&cc0.st>=first&&cc0.st<=last&&it.endDate>=first&&it.endDate<last);   // a forgatás vége és a vágás kezdete egybeolvad
    const sDone=!!(p&&!live&&(p.status==='atadva'||(pr(p)&&pr(p).end<T))),sTodo=!!(p&&!live&&!sDone);   // forgatás: még nincs leforgatva → szürke, leforgatva → zöld (a dátum dönt)   // a helyszíni munka már lezajlott: a forgatási sáv zöld (kész)
    const FROM=live?'#d93025':dim?'#c2c3c6':sDone?'#cdeedd':'#c9cfd5';   // az új designban minden forgatási sáv pára-kék (élő: piros, halvány: szürke) – az átmenet ebből indul   // az átmenet a forgatási sáv tényleges színéből indul (élő: piros, lezajlott/halvány: szürke)
    /* ugyanazon a napon forgatás + vágás: egy sáv, ferdén kettéosztva (bal: forgatás, jobb: vágás) */
    const split=showBar&&cc0&&cc0.same&&c0===c1&&cc0.st>=first&&cc0.st<=last?(['leadva','jovahagyas','atadva'].includes(p.status)?'color-mix(in srgb,var(--violet,#7e57c2) 62%,#fff)':!editOnly(p)&&pr(p)&&pr(p).end>=T?'color-mix(in srgb,var(--violet,#7e57c2) 38%,#fff)':'var(--violet,#7e57c2)'):'';
    const cc=cc0,spanA=Math.min(c0,cc?col(cc.st<first?first:cc.st):c0),spanB=Math.max(c1,cc?col(cc.due>last?last:cc.due):c1);
    return `<div class="tl-row tl-it" data-a="${spanA}" data-b="${spanB}"><button type="button" class="tl-lbl" data-action="${act}" data-id="${esc(it.id)}"><b>${esc(it.title)}</b>${sub?`<small>${esc(sub)}</small>`:''}</button>
      <div class="tl-track" data-first="${first}" data-n="${N}" data-id="${esc(it.id)}"><div class="tl-bg">${bg}</div>${showBar?`<button type="button" class="${cls}${pOk?' p-ok':''}${sDone?' shoot-done':sTodo?' shoot-todo':''} tl-bar${join?' tl-join':''}${split?' tl-split':''}${offPaint(c0,c1)?' has-off':''}" style="grid-column:${c0} / ${c1+1}${offPaint(c0,c1)};grid-row:1;--nmw:calc(${((spanB-c0+1)/(c1-c0+1)*100).toFixed(1)}% - 12px)${split?';--from:'+FROM+';--cutc:'+split:''}"${!ro()&&(it.kind==='g'||it.kind==='v'||(it.kind==='p'&&it.status!=='atadva'))?' draggable="true"':''} data-action="${act}" data-id="${esc(it.id)}" data-kind="${it.kind}" data-tipid="${esc(it.id)}">${it.kind==='p'&&split?tlOkFill(p,52):''}${it.date<first?'‹ ':''}<span class="tl-nm">${esc(it.title)}</span>${it.date>=first?esc(tlTimes(it,p)):''}${(()=>{if(it.kind==='p')return it.status==='atadva'&&!cc0?'<span class="tl-ok">✓</span>':'';   /* ha van vágási sáv, a pipa csak azon látszik */const q=it.kind==='v'&&it.lp&&projById(it.lp);return q?(q.status==='atadva'?'<span class="tl-ok">✓</span>':' ⏳'):'';})()}${it.endDate>last?' ›':''}</button>`:''}${(()=>{const c=p&&cutOf(p);if(!c||c.due<first||c.st>last||split)return '';
        const cdone=['leadva','jovahagyas','atadva'].includes(p.status);   // a vágás kész: ✓
        const ld=String(p.leadvaAt||p.deliveredAt||'').slice(0,10),cEnd=cdone&&validISO(ld)&&ld<c.due?(ld<c.st?c.st:ld):c.due;   // leadás után a további napok eltűnnek (a határidő már nem él)
        const a2=c.st<first?first:c.st,b2=cEnd>last?last:cEnd;
        if(cEnd<first)return '';
        const pend=!cdone&&!editOnly(p)&&pr(p)&&pr(p).end>=T;   // még nincs leforgatva: a vágó még nem dolgozhat rajta
        const vp=c.video?vidProg(p):null,fv=(Array.isArray(p.videos)?p.videos:[]).find(v=>v.k==='foto'),allOk=p.status==='atadva'||(c.video?!!(vp&&vp.ok===vp.tot):!!(fv&&fv.st==='jovahagyva')),cutIcon=c.video?'✂️':'📷',cutTitle=c.video?'Vágási határidő':'Fotók utómunkájának határideje';
        return `<button type="button" class="cal-chip p cut st-${esc(p.status||'')} tl-bar tl-cut${showBar?' tl-withmain':''}${join?' tl-joined':''}${pend?' cut-pending':''}${cdone?' cut-done':''}${cdone&&allOk?' cut-ok':''}${offPaint(col(a2),col(b2))?' has-off':''}" style="grid-column:${col(a2)} / ${col(b2)+1}${offPaint(col(a2),col(b2))};grid-row:${c.same?2:1}${join?';--from:'+FROM:''}"${ro()?'':' draggable="true"'} data-kind="cut" data-action="bd-lane" data-id="${esc(p.id)}" data-tip="${esc(p.name||'Névtelen projekt')}\n\n${esc(cutWhat(p))}${cutIcon} ${cutTitle}: ${esc(fmtDay(c.due))}${vp?esc(vp.tip)+'\n\nKattints a videók táblájáért':''}${ro()?'':' · húzd el a határidő módosításához'}${tlPrN(p)?'\n🔴 Legsürgősebb videó: '+tlPrN(p)+'. prioritás':''}">${c.video?tlOkFill(p):''}${!cdone&&c.video&&(tlPrN(p)||(!ro()&&(isAdmin()||(S.me&&S.me.role==='editor'))))?`<span class="bd-pr pr-${tlPrN(p)||0} tl-pr"${!ro()&&(isAdmin()||(S.me&&S.me.role==='editor'))?` data-action="tl-prio" data-id="${esc(p.id)}" role="button" title="Prioritás – kattints a beállításhoz"`:''}>${tlPrN(p)?tlPrN(p)+'.':'P'}</span>`:''}${c.st<first?'‹ ':''}${!showBar||c1-c0<2?`<span class="tl-nm">${esc(p.name||'Névtelen projekt')}</span>`:''}${cdone?(allOk?'<span class="tl-ok" title="Jóváhagyva">✓</span>':'<span title="Leadva – jóváhagyásra vár">⏳</span>'):pend?'':cutIcon}${(()=>{const n=diffDays(c.st>T?c.st:T,c.due)+1;return n>0&&!c.same&&!pend&&!cdone?' '+n+' nap':'';})()}${vp&&!pend&&!(cdone&&vp.ok===vp.tot)?(cdone?` · ✅ ${vp.ok}/${vp.tot}`:` · ${vp.done}/${vp.tot}`):''}${c.due>last?' ›':''}${vp&&!pend?vp.html:''}</button>`;})()}</div></div>`;});
  /* Sorok összevonása: amelyik projektnek nincs közös napja az előzővel, ugyanabba a sorba kerül (kompaktabb idővonal) */
  const BGH=`<div class="tl-bg">${bg}</div>`;
  /* Vágónkénti csoportok (ha nincs kiválasztott vágó): minden vágó projektjei külön blokkban, a végén a vágás nélküliek */
  const cutKey=it=>{if(it.kind!=='p')return '';const q=projById(it.id);if(!q)return '';const o=[...new Set((q.videos||[]).filter(v=>v.k!=='foto').map(v=>vidOwner(q,v)).filter(Boolean))];return o[0]||cutterIds(q)[0]||'';};
  const grp=!S.cal.cutter&&!ro(),keys=grp?rows.map(cutKey):rows.map(()=>''),order=[...new Set(keys)].sort((a,b)=>!a?1:!b?-1:String((crewById(a)||{}).name||'').localeCompare(String((crewById(b)||{}).name||''),'hu'));
  const packed=order.map(key=>{const lanes=[];bodyRows.forEach((h,ix)=>{if(keys[ix]!==key)return;const a=Number((/data-a="(\d+)"/.exec(h)||[])[1]||0),b=Number((/data-b="(\d+)"/.exec(h)||[])[1]||0),k=h.indexOf(BGH),bars=k>=0?h.slice(k+BGH.length,h.length-'</div></div>'.length):'';
    const L=lanes.find(x=>x.end<a);if(L&&bars){L.bars+=bars;L.end=Math.max(L.end,b);L.b=Math.max(L.b,b);L.n++;}else lanes.push({head:k>=0?h.slice(0,k+BGH.length):h,bars,a,b,end:b,n:1,raw:k<0?h:''});});
    const html=lanes.map(L=>L.raw||L.head.replace(/data-b="\d+"/,'data-b="'+L.b+'"').replace('class="tl-row tl-it"',L.n>1?'class="tl-row tl-it tl-multi"':'class="tl-row tl-it"')+L.bars+'</div></div>').join('');
    const n=keys.filter(x=>x===key).length,nm=key?((crewById(key)||{}).name||'Vágó'):'Vágás nélkül / egyéb',gk=key||'__none',shut=grp&&order.length>1&&tlGrpClosed().includes(gk);   // a csoport le- / felnyitható (megjegyzi)
    return (grp&&order.length>1?`<div class="tl-row tl-sec tl-csec"><div class="tl-lbl tl-wline"><button type="button" class="tl-wtog" data-action="tl-grp-tog" data-k="${esc(gk)}" aria-expanded="${!shut}"><b>${shut?'▸':'▾'} ${key?'✂️ ':''}${esc(nm)}</b><small>${n} tétel${shut?' · elrejtve':''}</small></button></div><div class="tl-track"></div></div>`:'')+(shut?'':html);});
  const body=packed.join('');
  const ti=T>=first&&T<=last?col(T):0;
  (window.POST_RENDER=window.POST_RENDER||[]).push(()=>{const w=document.querySelector('.tl-wrap');if(!w)return;const c=S.cal.tlPos;
    if(S.cal.tlKeep){const k=S.cal.tlKeep;S.cal.tlKeep=null;const lw0=(w.querySelector('.tl-lbl')||{}).offsetWidth||0,cw0=(w.scrollWidth-lw0)/N;w.scrollLeft=Math.max(0,(col(k.d)-1+k.f)*cw0);w.scrollTop=k.t||0;S.cal.tlPos={m,x:w.scrollLeft,d:todayISO()};tlCorner(w);return;}   // végtelen görgetés: ugyanott marad a kép
    if(c&&c.m===m&&c.d===T){w.scrollLeft=c.x;if(c.y)w.scrollTop=c.y;tlCorner(w);return;}   // újrarajzoláskor ott marad, ahol voltál
    const lw=(w.querySelector('.tl-lbl')||{}).offsetWidth||0,cw=(w.scrollWidth-lw)/N,isNow=T.slice(0,7)===m,target=isNow?col(T)-1:col(m+'-01')-1;   // a mai nap piros vonala középen
    w.scrollLeft=Math.max(0,isNow?(target+0.5)*cw-(w.clientWidth-lw)/2:target*cw);S.cal.tlPos={m,x:w.scrollLeft,d:todayISO()};tlCorner(w);});
  return `<div class="tl-wrap" data-ahead="${ahead}"><div class="tl tl-noanim" style="--n:${N};--dw:${TL_DAY_WIDTH}px">
    <div class="tl-row tl-head"><div class="tl-lbl tl-corner"><b class="tl-cm" data-first="${first}" data-n="${N}"></b><small><span class="tl-cnt">${rows.length} tétel</span> · húzd oldalra ↔</small></div><div class="tl-track tl-htrack">${bands}${head}</div></div>
    ${waitRows}${body}<div class="tl-empty tl-none"${rows.length?' hidden':''}>${empty('Ebben az időszakban nincs esemény – húzd oldalra az idővonalat.')}</div><div class="tl-row tl-fill" aria-hidden="true"><div class="tl-lbl"></div><div class="tl-track"><div class="tl-bg">${bg}</div></div></div>
    ${offCols}${ti?`<div class="tl-now" style="--i:${ti}" title="Ma"></div>`:''}</div></div>`;
}
/* Kézzel felvett vágói naptár-esemény (nincs projekt-azonosítója): a cím első szava és a határidő alapján megkeressük a projektjét,
   hogy a sávon látszódjon, ha a videók jóváhagyásra várnak (⏳) vagy már átadva (✓) */
function vLinkProj(e){const w=fold(String(e.title||'').trim().split(/\s+/)[0]||'');if(w.length<3)return '';const end=e.endDate||e.date;
  const c=S.projects.filter(p=>['leadva','jovahagyas','atadva'].includes(p.status)&&fold(String(p.name||'').trim().split(/\s+/)[0]||'')===w).filter(p=>{const d=dueDate(p);return !d||!end||Math.abs(diffDays(d,end))<=21;});
  return c.length===1?c[0].id:'';}
function viewCalendar(){
  const m=S.cal.month,r=calRange(m),T=todayISO();
  const ahead=S.cal.mode==='ido'?tlMonthsAhead():1;
  prefetchCal(m,ahead);
  const items=calItems(m),loading=!!S.cal.loading[m]&&!S.cal.events[m],err=S.cal.err[m];
  const days=[];for(let i=0;i<42;i++)days.push(addDays(r.start,i));
  const onDay=d=>items.filter(it=>it.date<=d&&it.endDate>=d);
  const grid=days.map(d=>{const its=onDay(d),out=d.slice(0,7)!==m;
    return `<div class="cal-day${out?' out':''}${its.some(x=>x.kind==='o')?' off-day':''}${S.cal.busyOn&&d<T?' to-past':''}${d===T?' today':''}${S.cal.sel===d?' sel':''}${S.cal.focus&&d>=S.cal.focus.start&&d<=S.cal.focus.end&&!out?' focus':''}" data-day="${d}"><div class="cal-dh"><span class="cal-dn">${Number(d.slice(8))}</span>${ro()?'':`<button type="button" class="cal-add" data-action="cal-new" data-d="${d}" aria-label="Új bejegyzés: ${esc(d)}" title="Új bejegyzés erre a napra">+</button>`}</div>${its.map((it,i)=>i<4?calChip(it,d):calChip(it,d).replace(/^<([a-zA-Z]+)/,'<$1 data-cx="1"')).join('')}${its.length?`<button type="button" class="cal-more" data-action="cal-day" data-d="${d}" data-n="${its.length}"${its.length>4?'':' hidden'}>+${Math.max(0,its.length-4)} további</button>`:''}</div>`;   /* minden esemény a cellában (a 4. utániak rejtve); teljes képernyős naptárnál a calFit annyit mutat, amennyi kifér */}).join('');
  const selD=S.cal.sel&&S.cal.sel.slice(0,7)===m?S.cal.sel:(T.slice(0,7)===m?T:m+'-01');   // mobilon (havi rács alatt) a kiválasztott nap eseményei látszanak
  const agenda=days.filter(d=>d.slice(0,7)===m).map(d=>{const its=onDay(d);if(!its.length&&d!==selD)return '';
    return `<div class="ag-day${d===T?' today':''}${d===selD?' on':''}${its.length?'':' ag-none'}" data-agd="${d}"><div class="ag-date">${esc(F_FULL.format(toDate(d)).replace(/^\d{4}\. /,''))}</div>${its.length?its.map(it=>calChip(it,d)).join(''):`<p class="hint ag-nohint">Ezen a napon nincs esemény.</p>`}${ro()?'':`<button type="button" class="btn outline small ag-new" data-action="cal-new" data-d="${d}">＋ Új projekt erre a napra</button>`}</div>`;}).join('');
  const nP=items.filter(i=>i.kind==='p'&&i.date.slice(0,7)<=m&&i.endDate.slice(0,7)>=m).length,nG=items.filter(i=>i.kind==='g'&&i.date.slice(0,7)<=m&&i.endDate.slice(0,7)>=m).length;
  const readOnly=ro(),postOwners=new Set(S.projects.flatMap(p=>taskOwners(p,'foto_db'))),
    cutters=readOnly?[]:S.crew.filter(c=>(c.roles||[]).includes('Vágó')||postOwners.has(c.id));const cutN=id=>S.projects.filter(q=>!['atadva','lemondva'].includes(q.status)&&crewPostWork(q,id)).length;cutters.sort((a,b)=>cutN(b.id)-cutN(a.id)||a.name.localeCompare(b.name,'hu'));   // a legtöbb aktív projekttel rendelkező vágó felül
  const cutterError=readOnly?'':S.cal.err['v:'+m];
  return `<div class="page-head cal-toolbar">${(()=>{const mn=x=>F_MONTH.format(toDate(x+'-01')).replace(/^\d{4}\.\s*/,'').toLowerCase(),pm=shiftMonth(m,-1),nm=shiftMonth(m,1),yr=()=>'';   /* az oldalsó gombokon csak a hónap neve (az évet a középső felirat mutatja) – így nem tördel év-váltáskor */
      return `<div class="cal-mnav" role="group" aria-label="Hónap választása"><span class="cm-tools"><div class="seg" role="group" aria-label="Nézet"><button type="button" data-action="cal-mode" data-v="ido" aria-pressed="${S.cal.mode==='ido'}" title="Idővonal">☰<span class="cm-lbl"> Idővonal</span></button><button type="button" data-action="cal-mode" data-v="honap" aria-pressed="${S.cal.mode!=='ido'}" title="Havi nézet">▦<span class="cm-lbl"> Havi</span></button></div><button class="btn outline cm-today" type="button" data-action="cal-nav" data-d="0" title="Ugrás a mai napra">Ma</button></span><button class="btn outline cm-arr" type="button" data-action="cal-nav" data-d="-1" aria-label="Előző hónap">‹</button><button class="btn outline cm-side" type="button" data-action="cal-nav" data-d="-1"><span class="mn-l">${esc(yr(pm)+mn(pm))}</span></button><h2 class="cm-cur-h"><button type="button" class="cm-cur" data-action="cal-first" title="${S.cal.mode==='ido'?'Ugrás a hónap első napjára':'Ugrás a mai hónapra'}"><span class="mn-l mn-cur">${esc(m.slice(0,4)+'. '+mn(m))}</span></button></h2><button class="btn outline cm-side" type="button" data-action="cal-nav" data-d="1"><span class="mn-l">${esc(yr(nm)+mn(nm))}</span></button><button class="btn outline cm-arr" type="button" data-action="cal-nav" data-d="1" aria-label="Következő hónap">›</button>${calOffBtn()?`<button class="btn outline small cal-off-btn cob-mob${S.cal.busyOn?' on':''}" type="button" data-action="cal-busy-mode" aria-pressed="${!!S.cal.busyOn}" title="${S.cal.busyOn?'Foglalt napok jelölése nyitva – koppints a napokra; ide koppintva lezárod':'Saját foglalt napjaid (szabadnap): kinyitod, majd a napokra koppintva foglalt / szabad'}" aria-label="${S.cal.busyOn?'Foglalt napok jelölése nyitva – lezárás':'Foglalt napok jelölése – kinyitás'}"><span class="lk-i" aria-hidden="true">${S.cal.busyOn?'🔓':'🔒'}</span><span class="cm-lbl"> Foglalt napok</span></button>`:''}</div>`;})()}
      ${readOnly&&crewIsCutter()?`<div class="seg cal-kind" role="group" aria-label="Munkák szűrése">${[['','Minden munka'],['site','📍 Helyszíni'],['cut','✂️ Utómunka']].map(([k,l])=>`<button type="button" data-action="cal-kind" data-v="${k}" aria-pressed="${calKind()===k}">${l}</button>`).join('')}</div>`:''}
      ${calOffBtn()?`<button class="btn outline small cal-off-btn cob-desk${S.cal.busyOn?' on':''}" type="button" data-action="cal-busy-mode" aria-pressed="${!!S.cal.busyOn}" title="${S.cal.busyOn?'Foglalt napok jelölése nyitva – koppints a napokra; ide koppintva lezárod':'Saját foglalt napjaid (szabadnap): kinyitod, majd a napokra koppintva foglalt / szabad'}" aria-label="${S.cal.busyOn?'Foglalt napok jelölése nyitva – lezárás':'Foglalt napok jelölése – kinyitás'}"><span class="lk-i" aria-hidden="true">${S.cal.busyOn?'🔓':'🔒'}</span><span class="cm-lbl"> Foglalt napok</span></button>`:''}
      ${!readOnly?`<label class="cal-tog"${S.cal.mode==='ido'?' style="visibility:hidden" aria-hidden="true"':''}><input type="checkbox" id="cal-cutdue"${calCutDue()?' checked':''}${S.cal.mode==='ido'?' tabindex="-1"':''}> 🎬 <span class="ct-lg">Utómunka-határidők</span><span class="ct-sm">Határidők</span></label>`:''}
      ${cutters.length?`<span class="cal-cutsel"><select class="inp" id="cal-cutter" data-cmb="Utómunka-felelős kiválasztása…" data-cmb-hover="1" aria-label="Melyik utómunka-felelős munkáit mutassa"><option value="__all"${S.cal.cutter?'':' selected'}>🎬 Minden utómunka felelős</option>${cutters.map(c=>{const n=cutN(c.id);return `<option value="${esc(c.id)}"${S.cal.cutter===c.id?' selected':''}>${esc(c.name)} (${n})</option>`;}).join('')}</select></span>`:''}
      ${readOnly?'':`<div class="btns"><button class="btn primary small" type="button" data-action="cal-new">+<span class="cm-lbl"> Új projekt</span></button>
        <a class="btn ghost small" href="https://calendar.google.com/calendar/u/0/r/month/${r.first.replace(/-/g,'/')}" target="_blank" rel="noopener" title="Google Naptár">Google<span class="cm-lbl"> Naptár</span> ↗</a></div>`}</div>
    ${cutterError?`<div class="bad-txt">A Vágói naptár most nem érhető el: ${esc(cutterError)}</div>`:''}
    ${err&&!ro()?`<div class="banner"><p>A Google Naptár most nem érhető el: ${esc(err)}</p><button class="btn outline small" type="button" data-action="cal-retry">Újra</button></div>`:''}
    ${S.cal.mode==='ido'?calTimeline(m,items,T,ahead):`<div class="cal-wrap"><div class="cal-grid">${WD_SHORT.map(w=>`<div class="cal-wd">${w}</div>`).join('')}${grid}</div></div>
    <div class="cal-agenda">${agenda||empty('Ebben a hónapban nincs esemény.')}</div>`}`;
}

/* ===== Leltár ===== */
function viewInventory(){
  const T=todayISO(),f=S.inf,q=f.q.trim().toLowerCase();
  let list=S.inventory.slice();
  if(f.cat)list=list.filter(i=>(i.category||'Egyéb')===f.cat);
  if(f.cond)list=list.filter(i=>(i.condition||'ok')===f.cond);
  if(q)list=list.filter(i=>fold([i.name,i.serial,i.category,i.note,i.location].join(' ')).includes(fold(q)));
  const totalQty=S.inventory.reduce((s,i)=>s+num(i.qty),0);
  const value=S.inventory.reduce((s,i)=>s+num(i.value)*num(i.qty),0);
  const broken=S.inventory.filter(i=>i.condition==='javitas'||i.condition==='szerviz').length;
  const rows=invCats().map(cat=>{const items=list.filter(i=>(i.category||'Egyéb')===cat).sort((a,b)=>a.name.localeCompare(b.name,'hu'));if(!items.length)return '';
    return `<tr class="grp"><td colspan="6">${esc(cat)} · ${items.reduce((s,i)=>s+num(i.qty),0)} db</td></tr>`+items.map(i=>{
      const cond=i.condition||'ok';
      const condCls=cond==='ok'?'p-ok':cond==='selejt'?'':cond==='szerviz'?'p-bad':'p-warn';
      return `<tr class="inv-row" data-action="edit-item" data-id="${esc(i.id)}" title="${esc(i.name)} szerkesztése"><td><div class="nm">${esc(i.name)}${invFmt(i)?` <span class="fmt-tag fmt-${invFmt(i)}">${FMT_LBL[invFmt(i)]}</span>`:''}</div>${i.note?`<div class="ser">${esc(i.note)}</div>`:''}</td>
        <td class="num">${num(i.qty)}</td>
        <td><span class="statuspill ${condCls}">${esc(CONDITIONS[cond]||cond)}</span></td>
        <td>${i.location?esc(i.location):'<span class="muted">—</span>'}</td>
        <td><span class="ser">${esc(i.serial||'')}</span></td>
        <td class="num"><button class="btn ghost small w" type="button" data-action="edit-item" data-id="${esc(i.id)}">Szerkesztés</button></td></tr>`;}).join('');}).join('');
  return `<div class="page-head inv-head crew-head"><div class="grow"><h2>Leltár</h2>${broken?`<p class="sub"><span class="warn-txt">${broken} javításra vár / szervizben</span></p>`:''}</div>${ro()?'':undoBar()}
      <button class="btn primary w" type="button" data-action="new-item">+ Új<span class="mlg"> eszköz</span></button></div>
    <div class="toolbar inv-tb"><input class="inp search" id="q-inv" type="search" placeholder="Keresés név, hely vagy sorozatszám szerint" value="${esc(f.q)}" aria-label="Leltár keresése">
      <select class="inp" id="inv-cat" data-cmb="Minden kategória" aria-label="Kategória"><option value="">Minden kategória</option>${invCats().map(c=>`<option${c===f.cat?' selected':''}>${esc(c)}</option>`).join('')}</select>
      <select class="inp" id="inv-cond" data-cmb="Minden állapot" aria-label="Állapot"><option value="">Minden állapot</option>${Object.entries(CONDITIONS).map(([k,v])=>`<option value="${k}"${k===f.cond?' selected':''}>${v}</option>`).join('')}</select></div>
    ${rows?`<div class="tbl-wrap inv-wrap"><table><thead><tr><th>Eszköz</th><th class="num">Db</th><th>Állapot</th><th>Tárolási hely</th><th>Azonosító</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`:`<div class="panel">${empty(S.inventory.length?'Nincs a szűrésnek megfelelő eszköz.':'Még üres a leltár. Vedd fel az eszközöket az „Új eszköz” gombbal.')}</div>`}`;
}

/* ===== Ügyfelek ===== */
/* Ügyfél fizetési fegyelme (ügyvezető): a kifizetett számlák határidőhöz mért átlagos késése és a lejárt, nyitott számlák */
function clPayDisc(name){const n=String(name||'').trim().toLowerCase(),T=todayISO(),L=((S.fin&&S.fin.invoices)||[]).filter(x=>String(x.buyer||'').trim().toLowerCase()===n&&Number(x.invGross)>0&&validISO(String(x.due||'').slice(0,10)));if(!L.length)return '';
  const dd=(a,b)=>Math.round((toDate(a)-toDate(b))/864e5),paid=L.filter(x=>Number(x.invPaid)>=Number(x.invGross)&&validISO(String(x.paidAt||'').slice(0,10))),late=paid.map(x=>Math.max(0,dd(String(x.paidAt).slice(0,10),String(x.due).slice(0,10))));
  const over=L.filter(x=>Number(x.invPaid)<Number(x.invGross)&&String(x.due).slice(0,10)<T).length,avg=late.length?Math.round(late.reduce((s,v)=>s+v,0)/late.length):null,nLate=late.filter(v=>v>0).length;
  const txt=[avg==null?'':avg===0?'mindig határidőre fizet':'átl. '+avg+' nap késés',over?over+' lejárt számla':''].filter(Boolean).join(' · ');if(!txt)return '';
  return `<div class="cl-pay${over||avg>7?' bad':avg>0?' warn':' ok'}" data-tip="${esc(paid.length+' kifizetett számla, ebből '+nLate+' késve'+(over?' · '+over+' lejárt, nyitott':''))}">⏱ ${esc(txt)}</div>`;}
/* Google-értékelés az ügyfél-listában: értékelt (csillag + ki, mikor), megnyitotta a linket, kértük, vagy semmi */
function clReview(c,ps){const k=String(c.company||'').trim().toLowerCase(),R=S.gbp&&(S.gbp.reviews||[]).filter(r=>String(r.client||'').trim().toLowerCase()===k)||[],d=x=>fmtMD(String(x).slice(0,10));
  if(R.length){const r=R[0],tr=R.find(x=>!x.reply)||r;return `<button type="button" class="cl-rv ok" data-action="gbp-reply" data-id="${esc(tr.id)}" data-tip="${esc((R.length>1?R.length+' értékelés · ':'')+r.author+' · '+d(r.createdAt)+(r.text?'\n„'+String(r.text).slice(0,160)+(String(r.text).length>160?'…':'')+'”':'')+(r.reply?'':'\n(még nem válaszoltunk)')+'\nKattints a válaszhoz.')}">⭐ ${esc(String(r.stars||''))}${R.length>1?' ×'+R.length:''}</button>`;}   /* kattintásra: az értékelés és a válasz megírása */
  const ck=ps.filter(p=>p.reviewClick).map(p=>p.reviewClick).sort().pop(),rq=ps.filter(p=>p.reviewAt).map(p=>p.reviewAt).sort().pop();
  if(ck)return `<span class="cl-rv click" data-tip="${esc('Megnyitotta az értékelés linkjét: '+d(ck)+' – értékelést még nem találtunk tőle (ha mégis írt, az értékeléseknél párosítsd az ügyfélhez)')}">👆 megnyitotta</span>`;
  if(rq)return `<span class="cl-rv sent" data-tip="${esc('Értékelést kértünk: '+d(rq))}">✉️ kértük</span>`;
  return '<span class="muted">—</span>';}
function viewClients(){
  const q=S.clf.q.trim().toLowerCase(),T=todayISO();
  let list=knownClients('');
  if(q){const R=n=>(S.clients||[]).find(r=>String(r.name||'').trim().toLowerCase()===String(n||'').toLowerCase())||{};   /* keresés a képviselőre (ügyvezető), a pénzügyi kapcsolattartóra és a projektek kapcsolattartóira is (Ervin, 2026-12-10) */
    list=list.filter(c=>{const r=R(c.company),pc=S.projects.filter(p=>String(p.client||'').trim().toLowerCase()===c.company.toLowerCase()).map(p=>[p.contactName,p.contactEmail].join(' '));
      return fold([c.company,c.tax,c.address,c.name,c.email,c.phone,c.rep,c.repEmail,c.repPhone,r.finName,r.finEmail,r.billEmail,r.contactName,r.contactEmail].concat(pc).join(' ')).includes(fold(q));});}
  const projOf=c=>S.projects.filter(p=>String(p.client||'').trim().toLowerCase()===c.company.toLowerCase()).sort((a,b)=>byStart(b,a));
  const adm=isAdmin()&&S.capabilities&&S.capabilities.finance;if(adm&&!S.fin&&!S.finErr)setTimeout(()=>finLoad().then(()=>{if(S.tab==='ugyfelek')render(true);}),0);
  const gAdm=isAdmin();if(gbpCan()&&!S.gbp&&typeof gbpLoad==='function')gbpLoad(false);
  const rows=list.map(c=>{const ps=projOf(c),next=ps.filter(p=>p.status!=='lemondva'&&pr(p)&&pr(p).end>=T).sort(byStart)[0],last=next||ps[0];
    /* ugyanaz a felépítés, mint a Források táblázatában (Ervin, 2026-12-10): név vastagon + alatta a cím, kapcsolattartó, telefon / e-mail másolható, ✎ a sor végén */
    return `<tr class="crew-row cl-row" data-action="edit-client" data-name="${esc(c.company)}" title="${esc(c.company)} – ügyfél adatai"><td class="cl-main"><div class="nm cl-name">${esc(c.company)}</div>${adm?clPayDisc(c.company):''}${c.address?`<div class="ser">${esc(c.address)}</div>`:''}</td>
      <td class="cl-ct"><span class="crw-l1">${c.name?esc(c.name):'<span class="muted">—</span>'}</span></td>
      <td class="cl-ph">${c.phone?`<button class="copy" style="text-align:left;white-space:nowrap" type="button" data-action="copy" data-text="${esc(c.phone)}">${esc(c.phone)}</button>`:'<span class="muted">—</span>'}</td>
      <td>${c.email?`<button class="copy mail" style="text-align:left" type="button" data-action="copy" data-text="${esc(c.email)}" title="${esc(c.email)}">${esc(c.email).replace('@','<wbr>@')}</button>`:'<span class="muted">—</span>'}</td>
      ${gAdm?`<td class="cl-g">${clReview(c,ps)}</td>`:''}</tr>`;}).join('');
  const all=knownClients('').length;
  return `<div class="page-head cl-head"><div class="cl-ttl"><h2>Ügyfelek</h2></div><input class="inp search cl-q" id="q-cl" type="search" placeholder="Keresés: cég, ügyvezető, kapcsolattartó, adószám…" autocomplete="off" name="cl-kereso" enterkeyhint="search" value="${esc(S.clf.q)}" aria-label="Ügyfelek keresése">${ro()?'':undoBar()}
      ${gbpBtn()}${isAdmin()?'<button class="btn outline w" type="button" data-action="new-contract">📝 <span class="mlg">Új szerződés</span><span class="msm">Szerződés</span></button>':''}<button class="btn primary w" type="button" data-action="new-client">+ Új<span class="mlg"> ügyfél</span></button></div>
    ${rows?`<div class="tbl-wrap cl-wrap"><table class="crew-tbl"><thead><tr><th>Ügyfél</th><th>Kapcsolattartó</th><th>Telefon</th><th>E-mail</th>${gAdm?'<th class="cl-g">Google</th>':''}</tr></thead><tbody>${rows}</tbody></table></div>`:`<div class="panel">${empty(all?'Nincs a keresésnek megfelelő ügyfél.':'Még nincs ügyfél. Vegyél fel egyet, vagy adj meg ügyfelet egy projektnél.')}</div>`}`;
}

/* Ügyfélmappák a Drive-ban (02 Ügyfelek) – név vagy zárójeles név alapján párosítva, mint a háttérben */
const clNorm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9]+/g,' ').replace(/\b(kft|bt|zrt|nyrt|kkt|llc|ltd|s l|sl|egyesulet|nonprofit)\b/g,' ').replace(/\s+/g,' ').trim();
/* Ügyfél ↔ mappa: egyezés vagy szóhatáros előtag (pl. „Bagen” ↔ „Bagen Invest Kft.”); a zárójeles név is számít */
const clMatch=(company,folder)=>{const w=clNorm(company);if(!w)return false;return [folder.replace(/\s*\(.*\)\s*$/,''),(/\(([^)]*)\)/.exec(folder)||[])[1]||''].map(clNorm).some(f=>f&&(f===w||(Math.min(f.length,w.length)>=4&&((w+' ').startsWith(f+' ')||(f+' ').startsWith(w+' ')))));};
function clDocsLoad(force){if(S._clDocsLoading)return;S._clDocsLoading=true;S._clDocsBusy=true;
  call('clientDocs',{force:!!force}).then(r=>{S.clDocs=r.folders||[];S._clDocsAt=r.at||0;
    if(!force&&Date.now()-(r.at||0)>30*60000){S._clDocsLoading=false;clDocsLoad(true);return;}   // régi a tárolt lista → a háttérben frissítjük
    S._clDocsBusy=false;S._clDocsLoading=false;}).catch(()=>{S.clDocs=S.clDocs||[];S._clDocsBusy=false;S._clDocsLoading=false;}).finally(()=>{if(S.tab==='ugyfelek'&&!$('modalRoot').innerHTML)render(true);});}
function clDir(company){if(!S.clDocs){clDocsLoad(!!S._clDocsForce);S._clDocsForce=false;return null;}
  const hits=S.clDocs.filter(d=>clMatch(company,d.name));if(hits.length<2)return hits[0]||null;   // több mappa is tartozhat egy ügyfélhez (pl. márkanév + cégnév)
  return {name:hits[0].name,url:hits[0].url,docs:[].concat(...hits.map(h=>h.docs||[])).sort((x,y)=>String(y.date).localeCompare(String(x.date)))};}
/* Ügyfél szerződései: a Drive-mappa Szerződések / Keretszerződés almappái + az appban rögzített linkek (ismétlés nélkül) */
const driveId=u=>(/[-\w]{25,}/.exec(String(u||''))||[])[0]||u;
function clDocs(c,ps){const f=fwOfClient(c.company),dir=clDir(c.company),docs=((dir&&dir.docs)||[]).slice(),have=new Set(docs.map(d=>driveId(d.url)));
  const add=(url,name,kind)=>{if(url&&!have.has(driveId(url))){have.add(driveId(url));docs.push({url,name:name||'Szerződés',kind,date:''});}};
  if(f&&f.url)add(f.url,f.fileName||'Keretszerződés','keret');ps.forEach(p=>{const b=billOf(p.id);add(b.contractUrl,b.contractName||('Szerződés – '+(p.name||'')),'sz');});
  return {f,dir,docs};}
const docLabel=d=>(d.kind==='keret'?'Keretszerződés':'Szerződés')+(/_EV([_.\s]|$)/.test(d.name)?' (E.V.)':'');
function clContract(c,ps){
  const {f,dir,docs}=clDocs(c,ps),cl=esc(c.company),edit='';
  if(f&&f.mode==='nemkell')return `<div class="cl-ctr"><label class="bl-nocontract"><input type="checkbox" data-clnone="${cl}" checked> Nem kell szerződés</label></div>`;
  if(docs.length>1)return `<div class="cl-ctr" data-cldrop="${cl}"><button class="bl-file linkbtn" type="button" data-action="cl-docs" data-client="${cl}">📑 ${docs.length} szerződés</button>${edit}</div>`;
  if(docs.length)return `<div class="cl-ctr" data-cldrop="${cl}"><button class="bl-file linkbtn" type="button" data-action="cl-docs" data-client="${cl}" data-tip="${esc(docs[0].name)}">📄 ${esc(docLabel(docs[0]))}</button></div>`;
  return `<div class="cl-ctr cl-dropcell" data-cldrop="${cl}"><span class="cdrop-tip">📥 Húzd ide</span></div>`;
}
/* Ügyfél adatlapja (csak ügyvezető): a szerződései */
function clientDocsHtml(name){if(!name)return '';const c=knownClients('').find(x=>x.company===name)||{company:name};const ps=S.projects.filter(p=>String(p.client||'').trim().toLowerCase()===String(name).toLowerCase());
  if(!S.clDocs){clDocsLoad(false);setTimeout(()=>{const b=$('cl-docs-sec');if(b&&S.clDocs)b.outerHTML=clientDocsHtml(name);},2500);}
  const {f,docs,dir}=clDocs(c,ps);
  const body=f&&f.mode==='nemkell'?'<p class="hint" style="margin:0">Ennél az ügyfélnél nem kell szerződés.</p>':docs.length?`<div class="cl-docs">${docs.map(d=>`<div class="cl-doc-row"><a class="cl-doc" href="${esc(d.url)}" target="_blank" rel="noopener"><span class="cl-doc-k">${d.folder?'🗂️':'📄'}</span><span class="cl-doc-n">${esc(d.name)}</span><span class="cl-doc-d">${esc(d.date||'')}</span></a>${d.folder||!isAdmin()?'':`<button class="trash" type="button" data-action="cl-doc-del" data-inline="1" data-url="${esc(d.url)}" data-name="${esc(d.name)}" data-client="${esc(name)}" aria-label="Szerződés törlése" title="Törlés">🗑️</button>`}</div>`).join('')}</div>`:`<p class="hint" style="margin:0">${S.clDocs?'Még nincs feltöltött szerződés.':'Betöltés…'}</p>`;
  return `<div class="cl-work cl-docs-drop" id="cl-docs-sec"><h4>📑 Szerződések${docs.length?` <span class="muted">· ${docs.length} db</span>`:''} ${dir&&dir.url?`<a class="mini" href="${esc(dir.url)}" target="_blank" rel="noopener" style="margin-left:8px">📁 Ügyfél mappája ↗</a>`:''}</h4>${body}${isAdmin()&&!(f&&f.mode==='nemkell')?`<button type="button" class="btn outline small cl-ct-new" data-action="ct-new-client" data-client="${esc(name)}">📝 Új szerződés létrehozása</button><button type="button" class="cl-drop-box" data-action="cl-doc-pick" data-client="${esc(name)}" data-cldrop="${esc(name)}" data-inline="1"><span class="cl-drop-ic">📥</span><span><b>Új szerződés feltöltése</b><small>Húzd ide a fájlt (PDF, Word, kép), vagy kattints a tallózáshoz</small></span></button>`:''}</div>`;}
function clDocsModal(name){const c=knownClients('').find(x=>x.company===name)||{company:name};const ps=S.projects.filter(p=>String(p.client||'').trim().toLowerCase()===name.toLowerCase());
  const {dir,docs}=clDocs(c,ps);
  openModal('Szerződések – '+name,`<div class="cl-docs">${docs.map(d=>`<div class="cl-doc-row"><a class="cl-doc" href="${esc(d.url)}" target="_blank" rel="noopener"><span class="cl-doc-k">${d.folder?'🗂️':'📄'}</span><span class="cl-doc-n">${esc(d.name)}</span><span class="cl-doc-d">${esc(d.date||'')}</span></a>${d.folder?'':`<button class="trash" type="button" data-action="cl-doc-del" data-url="${esc(d.url)}" data-name="${esc(d.name)}" data-client="${esc(name)}" aria-label="Szerződés törlése" title="Törlés">🗑️</button>`}</div>`).join('')||'<p class="hint" style="margin:0">Még nincs szerződés.</p>'}</div>
    <div class="cl-drop" data-cldrop="${esc(name)}">📥 Új szerződés: húzd ide a fájlt<span class="cdrop-hint">Engedd el a feltöltéshez</span></div>
    <div class="btns" style="margin-top:12px">${dir?`<a class="mini" href="${esc(dir.url)}" target="_blank" rel="noopener">📁 Ügyfél mappája ↗</a>`:''}</div>`,{cancelLabel:'Bezárás'});
  if(S.tab==='ugyfelek'&&ACT['edit-client'])window.MODAL_BEFORE_CLOSE=()=>()=>{if(!$('mform'))ACT['edit-client']({dataset:{name}});};}   /* bezáráskor vissza az ügyfél adatlapjára */

/* ===== Szakember: saját értesítési beállítások ===== */
function viewMyNotify(){const pv=!!S.me.viewAs;
  return `<div class="ntf-page"><div class="page-head"><div class="grow"><h2>Beállítások</h2></div></div>${pv?'<div class="banner"><p>👁 Előnézet – így látja a felhasználó. A kapcsolókat csak ő állíthatja át a saját fiókjában.</p></div>':''}
    ${ntfPanel()}<p class="hint">A díjösszesítő és a belépési meghívó mindig megérkezik.</p></div>`;}
/* ===== Beállítások (admin) ===== */
/* Neon adatbázis kártya: kapcsolat-teszt, átváltás, és az automatikus visszaesés jelzése */
/* ⚡ Sebesség: mennyi ideig tartanak a mentések és lekérések (ezen az eszközön, ill. a háttérben minden felhasználónál) */
const PERF_NAMES={saveProject:'Projekt mentése',saveDeal:'Lehetőség mentése',bootstrap:'Betöltés (indulás)',dataVer:'Változásfigyelés',finData:'Pénzügyek betöltése',calendarEvents:'Naptár lekérése',videoSet:'Videó módosítása',saveCrew:'Szakember mentése',saveClient:'Ügyfél mentése',setPayStatus:'Kifizetés jelölése',finUpsert:'Pénzügyi tétel mentése',crewInvite:'Meghívás',videoComment:'Hozzászólás',settingsData:'Beállítások betöltése',perfStats:'Sebesség-kimutatás'};
function perfPanel(){const P=typeof perfLoad==='function'?perfLoad():{ops:{},last:[]},sv=S.perfSrv,nm=k=>esc(PERF_NAMES[k]||k),sec=v=>(v/1000).toFixed(1).replace('.',',')+' mp';
  const loc=Object.entries(P.ops).sort((a,b)=>b[1][0]-a[1][0]).slice(0,14).map(([k,r])=>{const n=r[0]||1,t=r[1]/n,sv2=r[2]/n,db=r[3]/n;return `<tr><td>${nm(k)}</td><td class="num">${r[0]}</td><td class="num"><b>${sec(t)}</b></td><td class="num">${sec(Math.max(0,t-sv2))}</td><td class="num">${sec(sv2)}</td><td class="num">${sec(db)}</td><td class="num">${sec(r[4])}</td></tr>`;}).join('');
  const srv=sv&&sv.ops?Object.entries(sv.ops).sort((a,b)=>b[1][1]-a[1][1]).slice(0,14).map(([k,r])=>{const n=r[0]||1;return `<tr><td>${nm(k)}</td><td class="num">${r[0]}</td><td class="num"><b>${sec(r[1]/n)}</b></td><td class="num">${sec(r[2]/n)}</td><td class="num">${sec((r[8]||0)/n)}</td><td class="num">${(r[3]/n).toFixed(1).replace('.',',')}</td><td class="num">${sec(r[5]/n)}</td><td class="num">${sec(r[4]/n)}</td><td class="num">${sec(r[6])}</td></tr>`;}).join(''):'';
  return `<details class="panel perf-panel"${S.perfOpen?' open':''}><summary><h3>⚡ Sebesség</h3><span class="hint">mennyi ideig tartanak a mentések és lekérések – és mire megy el az idő</span></summary>
    <p class="hint">A kérések először a gyors úton mennek (a saját szerverünkön, közvetlenül az adatbázis mellett). Ami Google-szolgáltatást igényel (naptár, Drive, feltöltés…), az a Google-on (Apps Script) fut – ezek „↪” jellel szerepelnek.</p><h4>Ezen az eszközön (az elmúlt 7 nap)</h4>${loc?`<div class="tbl-wrap"><table class="tbl perf-tbl"><thead><tr><th>Művelet</th><th class="num">Db</th><th class="num">Átlag</th><th class="num" title="A böngésző és a Google szervere közötti út, a Google indítási ideje">Hálózat + Google</th><th class="num">Háttér</th><th class="num" title="A háttéren belül az adatbázis-lekérdezések">ebből adatbázis</th><th class="num">Leglassabb</th></tr></thead><tbody>${loc}</tbody></table></div>`:'<p class="hint">Még nincs mérés ezen az eszközön.</p>'}
    <h4>A háttérben, minden felhasználónál (az elmúlt 6 óra)</h4>${sv?srv?`<div class="tbl-wrap"><table class="tbl perf-tbl"><thead><tr><th>Művelet</th><th class="num">Db</th><th class="num">Átlag</th><th class="num" title="Az adatbázis-hívások teljes ideje (a közvetítőn át)">Adatbázis</th><th class="num" title="Ebből maga a Neon (a többi az út oda-vissza)">ebből Neon</th><th class="num" title="Adatbázis-lekérdezések száma kérésenként">Lekérdezés</th><th class="num">Betöltés</th><th class="num">Zárra várás</th><th class="num">Leglassabb</th></tr></thead><tbody>${srv}</tbody></table></div>`:'<p class="hint">Az elmúlt 6 órában nem volt mérés.</p>':`<p class="hint"><span class="spin"></span> Betöltés…</p>`}
    <div class="btns"><button class="btn outline small" type="button" data-action="perf-load">↻ Frissítés</button></div></details>`;}
function dbPanel(){const d=S.dbInfo||{},m=d.mode,fb=d.fallback;
  const st=m?`<p class="hint">Jelenleg: <b>${m==='neon'?'Neon adatbázis':'Google-táblázat'}</b>${m==='neon'&&d.lastBackup?` · utolsó mentés a táblázatba: ${esc(d.lastBackup)}`:''}</p>`:'';
  const fbTxt=fb&&m!=='neon'?`<p class="bad-txt">⚠️ ${esc(fb.at||'')}: a Neon nem volt elérhető, ezért az app automatikusan visszaváltott a táblázatra${fb.backup?` (a táblázat a ${esc(fb.backup)}-i mentés állapotával folytatta)`:''}. Az azóta a Neonba írt változások a Neonban maradtak – Neonra váltáskor a táblázat tartalma felülírja őket.</p>`:'';
  const sw=m==='sheet'&&d.ok?`<button class="btn primary small" type="button" data-action="db-mode" data-mode="neon">Átváltás Neonra</button>`:m==='neon'?`<button class="btn outline small" type="button" data-action="db-mode" data-mode="sheet">Vissza a táblázatra</button>`:'';
  return `<div class="panel db-panel"><h3>🗄️ Neon adatbázis</h3><p class="hint">A Kapcsolat-teszt csak megnézi, elérhető-e a Neon – nem kapcsol át. Ha a Neon leáll, az app nem vált át magától (a táblázat csak az éjszakai mentés állapotát tartalmazza) – e-mailben szól, és itt te döntesz.</p>${st}${fbTxt}<div class="btns"><button class="btn outline small" type="button" data-action="db-ping">Kapcsolat-teszt</button>${sw}</div>${d.msg?`<p class="${/^Hiba/.test(d.msg)?'bad-txt':'hint'}">${esc(d.msg)}</p>`:''}</div>`;}
function viewSettings(){
  if(S.users===null||S.log===null){loadSettings();return '<div class="loading"><span class="spin"></span>Betöltés…</div>';}
  if(Date.now()-(S._settingsAt||0)>30000)setTimeout(loadSettings,0);
  const crewName=id=>{const c=crewById(id);return c?c.name:'';};
  const UT=[['all','Mind'],['admin','Ügyvezető'],['editor','Termelési vezető'],['crew','Szakemberek'],['sales','Értékesítők']].filter(([k])=>k==='all'||S.users.some(u=>u.role===k));
  const ut=UT.some(([k])=>k===S.userTab)?S.userTab:'all',showSig=ut==='admin'||ut==='editor'||ut==='sales';
  const userTabs=`<div class="chips log-tabs">${UT.map(([k,l])=>`<button class="chip" type="button" data-action="user-tab" data-v="${k}" aria-pressed="${ut===k}">${l}<span class="c">${k==='all'?S.users.length:S.users.filter(u=>u.role===k).length}</span></button>`).join('')}</div>`;
  const sigOf=u=>{const sg=(S.sigs||{})[u.id];if(!sg)return '';const can=isAdmin()||u.id===S.me.id;
    return `<div class="sig-box"><div class="sig-h"><b>✍️ E-mail aláírás</b>${sg.set?'':' <span class="muted">– még nincs beállítva, a levelek „Üdvözlettel, név” zárással mennek</span>'}${can?`<button class="mini" type="button" data-action="sig-edit" data-id="${esc(u.id)}">Szerkesztés</button>`:''}</div>${sg.set?`<div class="sig-prev" data-sig="${esc(u.id)}"></div>`:''}</div>`;};
  const RO_={admin:0,editor:1,crew:2},users=S.users.filter(u=>isAdmin()||u.role==='crew'||u.id===S.me.id).filter(u=>!S.userTab||S.userTab==='all'||u.role===S.userTab||!S.users.some(x=>x.role===S.userTab)).slice().sort((a,b)=>(!!a.disabled-!!b.disabled)||((RO_[a.role]??3)-(RO_[b.role]??3))||a.name.localeCompare(b.name,'hu')).map(u=>`<div class="arow${u.disabled?' off':''}"><div class="who"><b>${esc(u.name)} <span class="statuspill ${u.disabled?'p-bad':'p-ok'}">${u.disabled?'letiltva':'aktív'}</span>${u.id===S.me.id?' <span class="muted" style="font-weight:600">(te)</span>':''}</b><small>${esc(roleLabel(u.role))}${u.crewId?' · stáb: '+esc(crewName(u.crewId)||'törölt munkatárs'):''}${u.email?' · '+esc(u.email):''}${(u.gk==='other'||u.gk==='nomail'||u.gk==='nouser')&&!u.disabled?` <span class="gk-warn" data-tip="Nem Google-fiók: ezzel a címmel nem tud belépni – írd át Gmail-címre (vagy Google által kezelt céges címre).">⛔ nem Google-cím</span>`:''}</small></div>
    <div class="arow-btns">${!isAdmin()&&u.role!=='crew'?'':`${u.id!==S.me.id?`<button class="mini${u.disabled?'':' warn'}" type="button" data-action="toggle-user" data-id="${esc(u.id)}" data-dis="${u.disabled?'0':'1'}">${u.disabled?'Engedélyezés':'Letiltás'}</button>`:''}<button class="mini" type="button" data-action="edit-user" data-id="${esc(u.id)}">Szerkesztés</button>`}</div>${(S.userTab==='admin'||S.userTab==='editor')&&(u.role==='admin'||u.role==='editor')&&!u.disabled?sigOf(u):''}</div>`).join('');
  const logActors=new Map(S.users.filter(u=>u.name).map(u=>[u.name,{name:u.name,role:u.role,count:0,login:0,last:0}]));   // login/last 0-val indul, különben a rendezés nem működik (NaN)
  for(const l of S.log){
    if(!l.who)continue;
    if(!logActors.has(l.who))logActors.set(l.who,{name:l.who,role:l.role,count:0,login:0,last:0});
    const A=logActors.get(l.who),tk=cmTk(l.at);A.count++;if(tk>A.last)A.last=tk;if(/^Belépés/.test(l.action||'')&&tk>A.login)A.login=tk;
  }
  const actors=[...logActors.values()].sort((a,b)=>(b.count-a.count)||a.name.localeCompare(b.name,'hu'));   // csökkenő sorrend: a legtöbb bejegyzésű felül
  const logUser=S.logTab??(actors.find(u=>u.role==='admin'||u.role==='editor')?.name||'__all');
  const lt=logActors.has(logUser)?logUser:'__all';
  const logSel=lt==='__all'?S.log:S.log.filter(l=>l.who===lt);
  const logFilter=`<div class="log-tabs"><select class="inp" id="log-user" data-cmb="Felhasználó keresése…" aria-label="Napló szűrése felhasználó szerint">
    <option value="__all"${lt==='__all'?' selected':''}>Összes felhasználó (${S.log.length})</option>
    ${actors.map(u=>`<option value="${esc(u.name)}"${lt===u.name?' selected':''}>${esc(u.name)}${u.role?' · '+esc(roleLabel(u.role)):''} (${u.count})</option>`).join('')}</select></div>`;
  const log=logSel.slice(0,200).map(l=>`<div class="logrow"><span class="when">${esc(l.at)}</span><span><b>${esc(l.who)}</b> · ${esc(l.action)}${l.subject?': '+esc(l.subject):''}${l.details?`<br><span class="muted">${esc(l.details)}</span>`:''}</span></div>`).join('');
  if(!isAdmin())return `<div class="page-head"><div class="grow"><h2>Beállítások</h2><p class="sub">Hozzáférések</p></div></div>
    <div class="panel"><h3>👤 Hozzáférések – ki léphet be <span class="aside"><button class="btn primary small" type="button" data-action="new-user">+ Szakember felvétele</button></span></h3>
      <p class="hint" style="margin:0 0 10px">Csak az itt felvett, aktív e-mail-címekkel lehet belépni (Google-fiókkal). Szakemberek hozzáférését veheted fel, módosíthatod, tilthatod le vagy törölheted; az ügyvezető és a termelési vezető fiókját csak az ügyvezető kezeli.</p>
      ${userTabs}<div class="alist">${users||empty('Nincs felhasználó.')}</div></div>`;   // termelési vezető: csak a hozzáférések
  return `<div class="page-head"><div class="grow"><h2>Beállítások</h2></div></div>
    ${ntfPanel()}${dwdPanel()}${typeof openaiPanel==='function'?openaiPanel():''}${typeof pvGhPanel==='function'?pvGhPanel():''}${typeof pcloudPanel==='function'?pcloudPanel():''}${typeof amazonPanel==='function'?amazonPanel():''}${isAdmin()?dbPanel()+perfPanel():''}
    ${S.links.folder?`<div class="btns"><a class="mini" href="${esc(S.links.folder)}" target="_blank" rel="noopener">📁 Projektek mappa ↗</a></div>`:''}
    <div class="grid2">
      <div class="panel"><h3>👤 Hozzáférések – ki léphet be <span class="aside"><button class="btn primary small" type="button" data-action="new-user">+ Kolléga felvétele</button></span></h3>
        <p class="hint" style="margin:0 0 10px">Csak az itt felvett, aktív e-mail-címekkel lehet belépni (Google-fiókkal). Letiltáskor a kolléga minden eszközön azonnal kilép. Ügyvezető: mindent lát és kezel, a Beállításokat is. Termelési vezető: projekteket, stábot és leltárt szerkeszt, eszközlistát küld. Szakember: csak a saját beosztásait látja (helyszín, időpont, stáb, eszközök), szerkeszteni nem tud.</p>
        ${userTabs}<div class="alist">${users||empty('Nincs felhasználó.')}</div></div>
      <details class="panel fold log-panel"${logOpen()?' open':''}><summary><h3>🧾 Napló</h3></summary>
        <div class="log-bar">${logFilter}<button class="btn ghost small" type="button" data-action="reload-log" aria-label="Napló frissítése" title="Napló frissítése">↻</button></div><div class="log-scroll">${log||empty('Még nincs bejegyzés.')}</div></details>
    </div>`;
}
async function loadSettings(){   // egy kérés; a már betöltött adatot azonnal mutatjuk, a háttérben frissítjük
  if(S._settingsLoading)return;S._settingsLoading=true;
  try{const r=await call('settingsData');S.users=r.users||[];S.sigs=r.sigs||{};S.log=r.log||[];S.dwd=r.dwd||null;S.gemini=r.gemini||null;S.openai=r.openai||null;S.pvgh=r.pvgh||null;S.pcloud=r.pcloud||null;if(S.pcloud)S.pcloudOn=!!(S.pcloud.on&&S.pcloud.upOn);if(typeof pcCbFinish==='function')setTimeout(pcCbFinish,0);S._settingsAt=Date.now();}
  catch(e){handleErr(e);S.users=S.users||[];S.log=S.log||[];S._settingsAt=Date.now();}   // hiba után se próbálja újra minden kirajzolásnál (30 mp múlva újra)
  finally{S._settingsLoading=false;if(S.tab==='beallitasok'&&!$('modalRoot').innerHTML)render(true);}
}


/* Küldés a kollégák saját címéről (Google Workspace domainszintű megbízás) – ügyvezetői panel */
function dwdPanel(){if(!isAdmin()||!S.dwd)return '';const d=S.dwd;
  return `<div class="panel dwd-panel"><div class="mp-head"><div class="grow"><h3>📨 Küldés a kollégák saját címéről</h3><p class="hint">${d.on?`Bekapcsolva – a kollégák (pl. az értékesítők) ajánlatai és levelei a <b>saját postafiókjukból</b> mennek ki, és az ő Elküldött mappájukban is ott lesznek.`:'Kikapcsolva – a levelek a központi fiókról mennek, a kolléga nevével és válaszcímével. A bekapcsoláshoz egy Google Cloud szolgáltatásfiók kulcsa és a Workspace admin engedélye kell (lásd a lépéseket).'}</p></div></div>
    ${d.on?`<dl class="dwd-kv"><div><dt>Szolgáltatásfiók</dt><dd><code>${esc(d.clientEmail)}</code></dd></div>${d.clientId?`<div><dt>Ügyfél-azonosító</dt><dd><code>${esc(d.clientId)}</code></dd></div>`:''}${d.scope?`<div><dt>Engedélyezendő jogosultság (Workspace admin)</dt><dd><code>${esc(d.scope)}</code></dd></div>`:''}</dl>`:''}
    <p class="hint" style="margin:4px 0 8px">Belső levelek (ellenőrzésre küldés, jóváhagyás, hozzászólás, instrukció) feladója: ${d.intOn?(d.intDwd&&d.intDwd.ok?`<b>${esc(d.intMail)}</b>, közvetlenül az info@ postafiókjából ✓`:`<b>${esc(d.intMail)}</b> – ⚠️ de csak álnévként, a te fiókodból (ezért a te Elküldött mappádban is látszanak), mert az info@ postafiókjához nincs megbízás${d.intDwd&&d.intDwd.err?`: <i>${esc(d.intDwd.err)}</i>`:''}`):`<b>${esc(d.intMail||'info@lumosmotion.com')}</b> – még nincs „Küldés másként” címként beállítva a Gmailben, addig a régi feladóról mennek`}${d.lastErr&&d.lastErr.err?`<br><span style="color:var(--danger,#b3261e)">Utolsó sikertelen közvetlen küldés (${esc(d.lastErr.email||'')}, ${esc(String(d.lastErr.at||'').slice(0,16).replace('T',' '))}): ${esc(d.lastErr.err)}</span>`:''}</p>
    <div class="btns dwd-int"><button type="button" class="btn ghost small" data-action="int-mail-test">✉️ Próbalevél küldése magamnak</button></div>
    <div class="dwd-body">${d.on?`<label class="hint dwd-lbl" for="dwd-mail">Kapcsolat tesztelése ezzel a címmel</label><div class="btns dwd-test"><input class="inp" id="dwd-mail" type="email" value="peter.farkas@lumosmotion.com"><button type="button" class="btn outline small" data-action="dwd-test">🔎 Kapcsolat tesztelése (levelet nem küld)</button><button type="button" class="btn ghost small" data-action="dwd-clear">Kikapcsolás</button></div>`
      :`<label class="hint" for="dwd-json" style="display:block;margin:4px 0">A szolgáltatásfiók letöltött JSON-kulcsfájljának teljes tartalma (nem jelenik meg újra, biztonságosan tároljuk):</label><textarea class="inp" id="dwd-json" rows="4" spellcheck="false" autocomplete="off" style="font-family:monospace;font-size:12px"></textarea><div class="btns" style="margin-top:8px"><button type="button" class="btn primary small" data-action="dwd-save">💾 Kulcs mentése</button></div>`}</div></div>`;}


/* ===== Google-értékelések (Ügyfelek fül, csak ügyvezető): a Cégprofil értékelései, ügyfélhez párosítva, válasz az appból ===== */
const gbpStars=n=>{n=Math.round(Number(n)||0);return '<span class="gbp-st" aria-label="'+n+' csillag">'+'★'.repeat(n)+'<i>'+'★'.repeat(Math.max(0,5-n))+'</i></span>';};
function gbpLoad(sync,quiet){if(S._gbpL)return;S._gbpL=sync?2:1;S._gbpAt=Date.now();if(sync)gbpRefresh();call('gbpList',{sync:!!sync}).then(r=>{S.gbp=r;if(sync&&r.syncRes){const x=r.syncRes;if(x.error){if(!quiet)toast('Frissítés sikertelen: '+x.error,true);}else if(x.added||!quiet)toast(x.added?x.added+' új értékelés behúzva ✓':'Az értékelések naprakészek ✓');}}).catch(e=>{S.gbp=Object.assign({reviews:[]},S.gbp||{},{err:errText(e)});}).finally(()=>{S._gbpL=0;gbpRefresh();if(S.tab==='ugyfelek'&&$('gbp-modal'))render(true);});}
/* párosítás, ha nem ügyfél írta az értékelést */
const GBP_CATS=[['~szereplo','🎭 Szereplő / modell / statiszta'],['~munkatars','🛠️ Munkatárs / alvállalkozó'],['~vendeg','🎟️ Rendezvény résztvevője / vendég']];
const gbpClLabel=c=>(GBP_CATS.find(x=>x[0]===c)||[0,c])[1];
const gbpCan=()=>!!S.me&&(S.me.role==='admin'||S.me.role==='editor');   // a termelési vezető is látja az értékeléseket és kérhet értékelést
function gbpBody(){const g0=S.gbp;if(!g0)return '<div class="gbp-hd"><span class="gbp-tools"><button type="button" class="btn outline small" data-action="rev-mail" title="Értékelés kérése e-mailben">✉️ Küldés</button><button type="button" class="btn outline small" data-action="rev-link-copy" title="Értékelési link másolása">🔗 Link</button><button type="button" class="btn outline small" data-action="rev-qr" title="Értékelési QR-kód">▦ QR</button></span></div><p class="hint"><span class="spin" style="width:12px;height:12px"></span> Betöltés…</p>';   /* a link és a QR betöltés közben is elérhető */
  const g=S.gbp,R=g.reviews||[],noRep=R.filter(r=>!r.reply).length,shown=S._gbpAll?R:R.slice(0,12);
  const cls=[...new Set(knownClients('').map(c=>c.company).concat((S.deals||[]).map(d=>String(d.client||'').trim()),(S.projects||[]).map(p=>String(p.client||'').trim())).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'hu'));   /* bővebb kör: ügyfelek + lehetőségek + projektek ügyfelei */
  const head=g.connected?`${g.avg?`<b class="gbp-avg">${(Math.round(g.avg*10)/10).toFixed(1).replace('.',',')}</b> ${gbpStars(g.avg)} `:''}<span class="muted">${g.total||R.length} értékelés${noRep?` · <b>${noRep} válasz nélkül</b>`:''}</span>`:'<span class="muted">nincs összekötve</span>';
  let body;
  if(!g.connected&&!isAdmin())body='<p class="hint" style="margin:0">A Google Cégprofil még nincs összekötve.</p>';
  else if(!g.connected)body=`<p class="hint" style="margin:0 0 10px">Kösd össze a Lumos Motion Google Cégprofilját: az app naponta behúzza az értékeléseket, az ügyfélhez párosítja őket (aki már értékelt, annak nem megy emlékeztető), és innen válaszolhatsz rájuk.</p>${g.secret?'':'<div class="gbp-sec"><label for="gbp-secret">1. Az OAuth-kliens titkos kulcsa (Client secret, „GOCSPX-…”)</label><div class="gbp-sec-row"><input class="inp" id="gbp-secret" type="password" autocomplete="off" spellcheck="false"><button class="btn outline small" type="button" data-action="gbp-secret">Mentés</button></div><span class="hint" style="margin:0">Csak a háttérben tárolódik, utána senki nem látja.</span></div>'}<button class="btn primary small" type="button" data-action="gbp-connect"${g.secret?'':' disabled'}>🔗 Google Cégprofil összekötése</button>`;
  else body=(g.err?`<p class="hint warn-txt" style="margin:0 0 10px">⚠️ ${esc(g.err)}</p>`:'')+(R.length?`<div class="gbp-list">${shown.map(r=>`<div class="gbp-r"><div class="gbp-rh">${gbpStars(r.stars)}<b>${esc(r.author||'Névtelen')}</b><span class="muted">${esc(fmtDay(String(r.createdAt).slice(0,10)))}</span>
      <span class="gbp-cl">${isAdmin()?`<select class="inp" data-gbpmatch="${esc(r.id)}" data-cmb="Melyik ügyfél?" aria-label="Melyik ügyfélé ez az értékelés?"><option value=""${r.client?'':' selected'}>${r.client?'– nincs párosítva –':'Ügyfél párosítása…'}</option>${GBP_CATS.map(([v,l])=>`<option value="${v}"${v===r.client?' selected':''}>${l}</option>`).join('')}${cls.map(c=>`<option${c===r.client?' selected':''}>${esc(c)}</option>`).join('')}${r.client&&!cls.includes(r.client)&&!GBP_CATS.some(x=>x[0]===r.client)?`<option selected>${esc(r.client)}</option>`:''}</select>`:(r.client?`<span class="gbp-cl-ro">${esc(gbpClLabel(r.client))}</span>`:'')}</span></div>
      ${r.text?`<div class="gbp-tx">${esc(r.text)}</div>`:''}
      ${r.reply?`<div class="gbp-rep"><b>Válaszunk:</b> ${esc(r.reply)}${isAdmin()?` <button class="linkbtn" type="button" data-action="gbp-reply" data-id="${esc(r.id)}">Szerkesztés</button>`:''}</div>`:isAdmin()?`<button class="btn outline small" type="button" data-action="gbp-reply" data-id="${esc(r.id)}">↩︎ Válasz</button>`:''}</div>`).join('')}</div>
      ${R.length>12?`<button class="linkbtn" type="button" data-action="gbp-more">${S._gbpAll?'Kevesebb':'Mind a '+R.length+' értékelés'}</button>`:''}`:'<p class="hint" style="margin:0">Még nincs behúzott értékelés.</p>')
    +`<div class="gbp-foot"><span class="muted">${g.sync?'Frissítve: '+esc(g.sync.slice(0,16).replace(/-/g,'.')):''}${g.push?(g.pushErr||g.pushMiss?` · <b class="warn-txt" title="${esc(g.pushErr||g.pushMiss)}">⚠️ az azonnali Google-értesítés elakadt – óránként frissül</b>`:` · <span title="${esc(g.pushLast?'Utolsó Google-jelzés: '+g.pushLast:'Még nem jött jelzés')}${g.pushOk?' · ellenőrizve: '+esc(g.pushOk.slice(0,16)):''}">⚡ azonnal (Google-értesítés)</span>`):' · óránként magától'}</span></div>`;
  const rb=g.connected?`<button class="btn outline small gbp-rf" type="button" data-action="gbp-sync"${S._gbpL?' disabled':''}>${S._gbpL===2?'<span class="spin" style="width:11px;height:11px"></span> Frissítés…':'🔄 Frissítés'}</button>`:'';
  const lk='<span class="gbp-tools"><button type="button" class="btn outline small" data-action="rev-mail" title="Értékelés kérése e-mailben">✉️ Küldés</button><button type="button" class="btn outline small" data-action="rev-link-copy" title="Értékelési link másolása">🔗 Link</button><button type="button" class="btn outline small" data-action="rev-qr" title="Értékelési QR-kód">▦ QR</button>'+rb+'</span>';
  setTimeout(()=>gbpTitle(head),0);   /* az átlag és a darabszám a címsorba kerül (egy sor: ⭐ Google-értékelések 4,9 ★★★★★ 31 értékelés ×) */
  return `<div class="gbp-hd">${lk}</div>${body}`;}
function gbpTitle(head){const h=document.querySelector('#modalRoot .mhead h3');if(!h||!document.getElementById('gbp-modal'))return;
  /* gépen a gombok (Küldés · Link · QR · Frissítés) a címsorba kerülnek – egy sor */
  const mh=h.parentElement,old=mh.querySelector('.gbp-tools.in-head');if(old)old.remove();const t=document.querySelector('#gbp-modal .gbp-tools');
  if(t&&matchMedia('(min-width:701px)').matches){t.classList.add('in-head');h.after(t);const hd=document.querySelector('#gbp-modal .gbp-hd');if(hd&&!hd.children.length)hd.remove();}h.innerHTML='⭐ <span class="gbp-lbl">Google-értékelések</span> <span class="gbp-ttl">'+head+'</span>';}
function gbpBtn(){if(!gbpCan())return '';if(!S.gbp)gbpLoad(false);const g=S.gbp||{},R=g.reviews||[],noRep=R.filter(r=>!r.reply).length;
  return `<button class="btn outline w" type="button" data-action="gbp-open" title="Google-értékelések">⭐ <span class="mlg">${g.connected&&g.avg?(Math.round(g.avg*10)/10).toFixed(1).replace('.',',')+' · '+(g.total||R.length)+' értékelés':'Értékelések'}</span><span class="msm">${g.connected&&g.avg?(Math.round(g.avg*10)/10).toFixed(1).replace('.',','):''}</span>${noRep?` <span class="gbp-badge">${noRep}</span>`:''}</button>`;}
/* a nyitott értékelés-ablak frissítése (újrarajzolás nélkül) */
/* háttérfrissítés (percenként, csak ügyvezető): a Google azonnal szól a háttérnek (Pub/Sub), az behúzza az új értékelést, a csengő innen tudja meg */
/* a csengő értékelés-jelzése: csak éppen használt, látható lapon, legfeljebb 10 percenként (az új értékeléseket a háttér óránként behúzza) – a nyitva hagyott fül ne tartsa ébren az adatbázist */
function gbpPoll(){if(!isAdmin()||S._gbpL||document.visibilityState!=='visible'||(typeof userActive==='function'&&!userActive())||(S._gbpAt&&Date.now()-S._gbpAt<600000))return;S._gbpAt=Date.now();call('gbpList',{}).then(r=>{const was=!!S.gbp;S.gbp=r;if(!was){const ae=document.activeElement;if(!(ae&&ae.matches&&ae.matches('input,textarea,select,[contenteditable]'))&&!$('mform'))render(true);}const b=$('gbp-modal');if(b){b.innerHTML=gbpBody();if(typeof cmbAuto==='function')cmbAuto();}}).catch(()=>{});}
function gbpRefresh(){const b=$('gbp-modal');if(b){b.innerHTML=gbpBody();if(typeof cmbAuto==='function')cmbAuto();}else if(S.tab==='ugyfelek'&&!$('modalRoot').innerHTML)render(true);}

/* A Napló becsukható (2026-12-09, Ervin): alapból csukva, az állapotot az eszköz megjegyzi */
const LOG_OPEN_KEY='lpm_log_open';
function logOpen(){try{return localStorage.getItem(LOG_OPEN_KEY)==='1';}catch(e){return false;}}
document.addEventListener('toggle',e=>{const d=e.target;if(!d||!d.classList||!d.classList.contains('log-panel'))return;try{localStorage.setItem(LOG_OPEN_KEY,d.open?'1':'0');}catch(_){}},true);
document.addEventListener('toggle',e=>{const d=e.target;if(!d||!d.classList||!d.classList.contains('perf-panel'))return;S.perfOpen=d.open;if(d.open&&!S.perfSrv&&ACT['perf-load'])ACT['perf-load']();},true);   /* a Sebesség panel megnyitásakor tölti be a háttér mérését */

/* idővonal: a vágási sávon a projekt legsürgősebb, még le nem adott videójának prioritása (1–3) */
function tlPrN(p){let m=9;(p.videos||[]).forEach(v=>{if(v.st==='leadva'||v.st==='jovahagyva')return;const n=+v.pr;if([1,2,3].includes(n)&&n<m)m=n;});return m<9?m:0;}



/* ===== Szabadság / nem elérhető napok (Ervin, 2026-11-30) – a szakember a sajátját írja be, jóváhagyás nincs;
   a vezető (ügyvezető, termelési vezető) bárkiét látja és írhatja. A háttér a közös Google Naptárba is beteszi. ===== */
const TIMEOFF_KIND={szabadsag:'szabadság',munka:'más munka',beteg:'betegség',egyeb:'foglalt'},TIMEOFF_IC={szabadsag:'🌴',munka:'💼',beteg:'🤒',egyeb:'🚫'};   /* univerzális: bármi, ami miatt foglalt (Ervin, 2026-11-30) */
const toIc=o=>TIMEOFF_IC[o&&o.kind]||'🚫';
const timeoffMgr=()=>!ro()&&!!S.me&&(S.me.role==='admin'||S.me.role==='editor');
/* látható bejegyzések: a vezetőnek mind; szakember-nézetben (az ügyvezető „szemével” is) csak az adott szakemberé */
const timeoffMine=()=>{const L=S.timeoff||[];if(timeoffMgr())return L;const me=(S.me&&S.me.viewAs&&S.me.viewAs.crewId)||(S.me&&S.me.crewId)||'';return me?L.filter(o=>o.crewId===me):[];};
const toRange=o=>{const f=o.from,t=o.to||o.from,fm=d=>F_SHORT.format(toDate(d));return f===t?fm(f):fm(f)+' – '+fm(t);};
/* egy munkatárs szabadsága a megadott napok egyikén (beosztásnál jelezzük) */
function offOn(cid,days){if(!cid||!days||!days.length)return null;return (S.timeoff||[]).find(o=>o.crewId===cid&&days.some(d=>d>=o.from&&d<=(o.to||o.from)))||null;}
function offForProj(cid,p){const r=p&&pr(p);if(!r)return null;const ds=[];for(let d=r.start;d<=r.end&&ds.length<60;d=addDays(d,1))ds.push(d);return offOn(cid,ds);}
/* a naptár „Foglalt napok” lakatgombja: az ügyvezetőnél csak a havi nézetben (Ervin, 2026-12-01: „nekem nem kell az idővonalba, csak a naptárba”) – a többieknél mindkettőben */
const calOffBtn=()=>!(S.me&&S.me.role==='admin'&&!ro()&&S.cal.mode==='ido');
function timeoffListModal(){const T=todayISO(),mgr=timeoffMgr(),L=timeoffMine().filter(o=>(o.to||o.from)>=T).sort((a,b)=>a.from.localeCompare(b.from));
  const row=o=>`<div class="to-rw"><button type="button" class="to-row" data-action="timeoff-open" data-id="${esc(o.id)}"><span class="to-d">${esc(toRange(o))}${o.half?` <small>(${o.half==='de'?'délelőtt':'délután'})</small>`:''}</span>${mgr?`<b>${esc(o.crewName||'')}</b>`:''}<span class="to-k">${toIc(o)} ${esc(TIMEOFF_KIND[o.kind]||'foglalt')}</span>${o.note?`<span class="muted to-n">${esc(o.note)}</span>`:''}</button><button type="button" class="to-del" data-action="timeoff-del" data-id="${esc(o.id)}" data-from="list" title="Törlés" aria-label="Bejegyzés törlése">🗑</button></div>`;
  openModal('🚫 '+(mgr?'Ki mikor foglalt':'Mikor vagyok foglalt'),`<p class="hint" style="margin:0 0 10px">${mgr?'A munkatársak által beírt (és az általad felvett) napok, amikor foglaltak – szabadság, más munka, betegség. Beosztásnál a munkatárs neve mellett jelezzük.':'Írd be, mely napokon vagy foglalt (szabadság, más munka, bármi) – így ezekre a napokra nem osztanak be.'}</p>
    <div class="to-list">${L.length?L.map(row).join(''):`<p class="muted" style="margin:6px 0">${mgr?'Nincs bejegyzés.':'Még nem írtál be semmit.'}</p>`}</div>`,
    {cancelLabel:'Bezárás'});}
/* egy bejegyzés napjai (az első és utolsó nap között) */
function toDaysOf(o){const L=[],t=o.to||o.from;for(let d=o.from;d&&d<=t&&L.length<370;d=addDays(d,1))L.push(d);return L;}
/* naptár: tetszőleges napok kijelölése (egymás utáni és külön állók is) */
function toDaysInit(){const el=$('m-toDaysR'),h=$('m-toDays');if(!el||!h||!window.flatpickr||el._flatpickr)return;
  const cur=()=>h.value.split(',').filter(Boolean);
  const fmt=L=>!L.length?'':L.length===1?new Intl.DateTimeFormat('hu-HU',{year:'numeric',month:'long',day:'numeric',weekday:'long'}).format(new Date(L[0]+'T12:00:00')):(typeof dDaysFmt==='function'?dDaysFmt(L,true):L.join(', '))+' · '+L.length+' nap';
  const halfF=()=>{};
  const fp=flatpickr(el,{mode:'multiple',locale:fpLocale(),dateFormat:'Y-m-d',conjunction:',',altInput:true,altFormat:'Y. F j.',disableMobile:true,closeOnSelect:false,defaultDate:cur(),minDate:(c=>c.length&&c[0]<todayISO()?c[0]:todayISO())(cur()),
    onChange:(sel,str,inst)=>{const L=sel.map(x=>inst.formatDate(x,'Y-m-d')).filter((x,i,A)=>A.indexOf(x)===i).sort();h.value=L.join(',');halfF();setTimeout(show,0);const f=h.form;if(f)f.dispatchEvent(new Event('input',{bubbles:true}));}});
  if(fp.altInput){fp.altInput.className=el.className+' fp-alt';fp.altInput.placeholder=el.placeholder;fp.altInput.setAttribute('aria-label','Napok');}
  function show(){if(fp.altInput)fp.altInput.value=fmt(cur());}
  fp.config.onValueUpdate.push(()=>setTimeout(show,0));fp.config.onClose.push(()=>setTimeout(show,0));show();halfF();}
function timeoffModal(id,back,pre){const asCid=ro()&&S.me&&S.me.viewAs?S.me.viewAs.crewId||'':'';   /* szakember-nézetben (ügyvezetőként) az épp nézett szakemberé lesz */const o=id?timeoffMine().find(x=>x.id===id):null,mgr=timeoffMgr(),T=todayISO();if(id&&!o){toast('A bejegyzés nem található – frissíts.',true);return;}
  const people=mgr?(S.crew||[]).filter(c=>!c.archived).sort((a,b)=>a.name.localeCompare(b.name,'hu')):[];
  openModal(o?'🚫 Foglalt vagyok – módosítás':'🚫 Foglalt vagyok',`<div class="fields">
    ${mgr?`<div class="field full"><label for="m-toCrew">Munkatárs</label><select class="inp" id="m-toCrew" name="crewId" data-cmb="Kezdj el gépelni a nevet…"><option value=""></option>${people.map(c=>`<option value="${esc(c.id)}"${o&&o.crewId===c.id?' selected':''}>${esc(c.name)}</option>`).join('')}</select></div>`:''}
    <div class="field full"><label for="m-toDaysR">Napok</label><input class="inp" id="m-toDaysR" type="text" readonly><input type="hidden" name="days" id="m-toDays" value="${esc(o?toDaysOf(o).join(','):(Array.isArray(pre)?pre.join(','):''))}"><small class="hint">Egymás utáni és külön álló napokat is kijelölhetsz; újrakattintással kiveheted. Minden összefüggő szakasz külön bejegyzés lesz.</small></div>
    ${mf('note','Megjegyzés (nem kötelező)',{full:true,v:o?o.note:'',max:300,ph:'pl. külföldön leszek'})}</div>`,
    {left:o?'<button type="button" class="btn outline bad" data-action="timeoff-del" data-id="'+esc(o.id)+'"'+(back?' data-from="list"':'')+((o.to||o.from)!==o.from?' data-range="'+esc(toRange(o))+'"':'')+'>🗑️ '+((o.to||o.from)!==o.from?'Az egész bejegyzés törlése':'Törlés')+'</button>':'',submitLabel:o?'Mentés':'Napok mentése',submit:async fd=>{   /* új bejegyzésnél (a naptárból kijelölt napokkal) a gomb azonnal aktív – a „Mentés” felirat a változásig tiltaná */
      const days=String(fd.get('days')||'').split(',').filter(Boolean).sort();
      if(mgr&&!String(fd.get('crewId')||'')){toast('Válaszd ki a munkatársat.',true);return;}if(!days.length){toast('Válassz ki legalább egy napot.',true);return;}
      const runs=[];days.forEach(d=>{const r=runs[runs.length-1];if(r&&addDays(r.to,1)===d)r.to=d;else runs.push({from:d,to:d});});
      const base={crewId:mgr?String(fd.get('crewId')||''):asCid,kind:o&&o.kind?o.kind:'egyeb',note:String(fd.get('note')||'').trim()},half=days.length===1&&o&&o.half?o.half:'';
      try{const r=await call('timeoffSave',Object.assign({id:o?o.id:''},base,{runs:runs,half:half})),clash=r.clash||[];
        S.timeoff=r.timeoff||S.timeoff;if(back)modalStashDrop();closeModal();if(back)setTimeout(timeoffListModal,80);toast('✓ Mentve'+(runs.length>1?' ('+runs.length+' bejegyzés)':'')+(clash.length&&mgr?' – figyelem, erre az időre be van osztva: '+clash.join(', '):''),!!(clash.length&&mgr));render(true);}
      catch(e){handleErr(e);}}});
  setTimeout(()=>{try{cmbAuto();}catch(e){}toDaysInit();},30);}

/* Beosztásaim fölött: a saját közelgő szabadságok + beírás gomb */
function myTimeoffStrip(){const T=todayISO(),L=timeoffMine().filter(o=>(o.to||o.from)>=T).sort((a,b)=>a.from.localeCompare(b.from)).slice(0,4);
  return `<div class="to-strip"><span class="to-strip-h">🚫 Mikor vagyok foglalt</span>${L.map(o=>`<button type="button" class="chip to-chip" data-action="timeoff-open" data-id="${esc(o.id)}">${toIc(o)} ${esc(toRange(o))}${o.half?(o.half==='de'?' de.':' du.'):''}</button>`).join('')}<button type="button" class="btn outline small" data-action="timeoff-open">＋ Beírás</button></div>`;}

