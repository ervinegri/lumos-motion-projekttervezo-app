'use strict';
/* ===== Ablakok ===== */
let modalSubmit=null,MD_KEY='';
/* Félbehagyott ablakok: amit beírtál, megmarad (bezárás, frissítés, másik munkamenet után is); a „Mégse” vagy a sikeres mentés törli. */
const mdKey=title=>'lpm_md_'+title+'|'+((S.draft&&S.draft.id)||S.tab||'');
function mdSave(){if(!MD_KEY)return;const f=$('mform');if(!f)return;const o={};
  f.querySelectorAll('input[name],textarea[name],select[name]').forEach(el=>{if(el.type==='hidden'||el.type==='password'||el.type==='file')return;const n=el.name;
    if(el.type==='checkbox'){(o[n]=o[n]||{c:[]}).c.push(el.checked?el.value:null);}else if(el.type==='radio'){if(el.checked)o[n]={v:el.value};else if(!o[n])o[n]={v:null};}else if(o[n]&&o[n].a)o[n].a.push(el.value);else o[n]={v:el.value,a:[el.value]};});
  try{localStorage.setItem(MD_KEY,JSON.stringify(o));}catch(e){}}
function mdSig(){const f=$('mform');if(!f)return '';let h=5381;const str=[...f.querySelectorAll('input[name],textarea[name],select[name]')].map(el=>el.name+'='+(el.type==='checkbox'||el.type==='radio'?(el.checked?1:0):el.value)).join('\u0001');
  for(let i=0;i<str.length;i++)h=((h<<5)+h+str.charCodeAt(i))|0;return (h>>>0).toString(36);}
function mdClear(k){try{localStorage.removeItem(k||MD_KEY);}catch(e){}}
function mdRestore(key){let o=null;try{o=JSON.parse(localStorage.getItem(key)||'null');}catch(e){}if(!o)return;const f=$('mform');if(!f||MD_KEY!==key)return;
  const undo=[];   /* a visszatöltés előtti értékek – az „Elvetés” ezekre állít vissza */
  Object.entries(o).forEach(([n,x])=>{if(/^b(Email2?|Name|Tax|Zip|City|Addr)$/.test(n))return;   // a számla vevőadatai mindig a friss ügyféladatokból jönnek (nem a félbehagyott űrlapból)
    const els=[...f.querySelectorAll(`[name="${CSS.escape(n)}"]`)];if(!els.length)return;
    els.forEach((el,i)=>{let ch=false;const before={el,v:el.value,c:el.checked};if(el.type==='checkbox'){if(x.c){const v=x.c.includes(el.value);if(el.checked!==v){el.checked=v;ch=true;}}}
      else if(el.type==='radio'){if(x.v!=null&&el.value===x.v&&!el.checked){el.checked=true;ch=true;}}else{const v=els.length>1?(x.a?x.a[i]:undefined):x.v;if(v!=null&&el.value!==v){el.value=v;ch=true;}}
      if(ch){undo.push(before);el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));}});});
  if(undo.length&&!f.querySelector('.md-restored')){const hasText=undo.some(u=>u.el.tagName==='TEXTAREA'||(u.el.type==='text'&&String(u.el.value).length>2));if(!hasText)return;
    f.insertAdjacentHTML('afterbegin','<div class="md-restored" role="status">↩️ Visszatöltöttem egy korábban félbehagyott, el nem küldött űrlap tartalmát. <button type="button" class="linkbtn" data-md-discard>Elvetés</button></div>');
    f.querySelector('[data-md-discard]').addEventListener('click',ev=>{ev.preventDefault();undo.forEach(u=>{if(u.el.type==='checkbox'||u.el.type==='radio')u.el.checked=u.c;else u.el.value=u.v;u.el.classList.remove('txt-restored');u.el.dispatchEvent(new Event('input',{bubbles:true}));u.el.dispatchEvent(new Event('change',{bubbles:true}));});
      const k=MD_KEY;setTimeout(()=>mdClear(k),350);const b=f.querySelector('.md-restored');if(b)b.remove();});}}
document.addEventListener('input',e=>{if(MD_KEY&&e.target.closest&&e.target.closest('#mform')){clearTimeout(mdSave._t);mdSave._t=setTimeout(mdSave,300);}});
document.addEventListener('change',e=>{if(MD_KEY&&e.target.closest&&e.target.closest('#mform'))setTimeout(mdSave,0);});
document.addEventListener('change',e=>{if(e.target.id==='m-endDate'&&e.target.value){const w=e.target.closest('.np-end');if(w&&w.hidden){w.hidden=false;const m=document.querySelector('.np-multi');if(m)m.hidden=true;}}});   // visszatöltött piszkozatnál is látsszon
/* Nyitott ablak visszaállítása frissítés után (az egész appban): az ablakot nyitó művelet és adatai a munkamenetben */
const MR_KEY='lpm_modal_open',MR_SKIP=/^(vid-view|bd-lane|vv-nav|modal-bg|close-modal)$|del|storno|send|reject|approve|sync|upload|pick|logout|copy|print|export|login|paid|done|move|toggle|accept|finalize|veglegesit|lock|close/i;
function mrNote(){const L=window._lastAct;if(!L||Date.now()-L.t>4000||MR_SKIP.test(L.a))return;try{sessionStorage.setItem(MR_KEY,JSON.stringify({a:L.a,d:L.d,tab:S.tab||''}));}catch(e){}}
function mrClear(){try{sessionStorage.removeItem(MR_KEY);}catch(e){}}
function modalRestore(){if(S._mrDone)return;S._mrDone=true;let o=null;try{o=JSON.parse(sessionStorage.getItem(MR_KEY)||'null');}catch(e){}if(!o||!o.a||!ACT[o.a])return;
  let n=0;const go=()=>{if($('mform')){if(++n<20)setTimeout(go,300);return;}if(!S.loaded&&!(S.projects||[]).length){if(++n<40)setTimeout(go,300);return;}if(o.tab&&S.tab!==o.tab)return;
    const fake={dataset:Object.assign({},o.d),tagName:'BUTTON',closest:()=>null,classList:{contains:()=>false,add(){},remove(){},toggle(){}},getAttribute:()=>null,setAttribute(){},removeAttribute(){},style:{}};
    try{window._lastAct={a:o.a,d:o.d,t:Date.now()};ACT[o.a](fake);}catch(e){mrClear();}};setTimeout(go,150);}
/* ===== Egymásra nyíló ablakok: az alsó ablak élő példánya (beírt adatokkal, eseménykezelőkkel) félrekerül, és a felső bezárásakor változatlanul visszajön =====
   Az alsó ablak halványan látszik a felső alatt; az azonosítói (#mform) átnevezve, hogy a felső ablak űrlapja legyen az elsődleges. */
let MD_STASH=null,MD_UNSTASHED=null;
/* Több szint is lehet (Ervin, 2026-12-14 – egységesen az egész appban): MD_STASH a legfelső félretett ablak, alatta MD_STK a korábbiak.
   auto: az ablakból nyitott újabb ablak miatt került félre – ✕ / Mégse esetén visszajön, sikeres mentés/küldés utáni bezáráskor vele együtt bezárul. */
let MD_STK=[];
function modalStash(auto){const root=$('modalRoot'),node=root&&root.firstElementChild;if(!node)return false;if(MD_STASH)MD_STK.push(MD_STASH);
  let box=$('modalStashBox');if(!box){box=document.createElement('div');box.id='modalStashBox';root.parentNode.insertBefore(box,root.nextSibling);}
  const f=node.querySelector('#mform');if(f)f.id='mform-stash';node.setAttribute('aria-hidden','true');node.inert=true;
  MD_STASH={node,submit:modalSubmit,key:MD_KEY,before:window.MODAL_BEFORE_CLOSE,auto:!!auto,title:((node.querySelector('.mhead h3')||{}).textContent||'').trim()};box.appendChild(node);modalSubmit=null;MD_KEY='';window.MODAL_BEFORE_CLOSE=null;return true;}
function modalUnstash(){const s=MD_STASH;if(!s)return false;MD_STASH=MD_STK.pop()||null;const root=$('modalRoot');root.innerHTML='';const f=s.node.querySelector('#mform-stash');if(f)f.id='mform';s.node.removeAttribute('aria-hidden');s.node.inert=false;
  root.appendChild(s.node);modalSubmit=s.submit;MD_KEY=s.key;window.MODAL_BEFORE_CLOSE=s.before;document.documentElement.style.overflow='hidden';MD_UNSTASHED={node:s.node,t:Date.now()};try{if(typeof dealHeadRefresh==='function')dealHeadRefresh(s.node);}catch(e){}return true;}   /* a lehetőség ablaka a friss ajánlat-állapottal jön vissza */
function modalStashDrop(){if(!MD_STASH)return;try{MD_STASH.node.remove();}catch(e){}MD_STASH=MD_STK.pop()||null;}
function modalStashDropAll(){while(MD_STASH)modalStashDrop();}
/* a Mentés után nyitva maradó ablak bezáró gombja „Vissza” (mentés után a „Mégse” félrevezető – Ervin, 2026-12-08) */
/* Háttérmentés közben az új ablak csak a mentés után nyílhat meg. Az olyan nyitó, amely a megnyitás után még alakít az ablakon (széles méret, fejléc –
   pl. a videótábla küldés után), egészében várakozik, különben a késleltetett ablak a régire tett beállítások nélkül, összezsugorodva jönne fel (2026-12-13). */
function mdBgDefer(fn){if(!$('modalRoot').classList.contains('md-bg')||Date.now()-Number($('modalRoot').dataset.bgT||0)>=15000)return false;window._mdBgQ=fn;return true;}
function openModal(title,body,{submit,submitLabel='Mentés',left='',cancelLabel,noDraft=false,danger,fresh=false,keep}={}){title=fixArt(title);if(typeof body==='string')body=fixArt(body);   /* „a(z)” → a/az a kiejtés szerint, az egész appban */try{toastHideInfo(700);}catch(_){}if($('modalRoot').classList.contains('md-bg')&&Date.now()-Number($('modalRoot').dataset.bgT||0)<15000){const A=arguments;window._mdBgQ=()=>openModal.apply(null,A);toast('⏳ Az előző mentés még folyamatban – egy pillanat, utána megnyílik.');return;}   /* háttérmentés közben az új ablak a mentés után nyílik (különben a mentés vége bezárná); ha a mentés 15 mp-nél tovább tart (beragadt), az új ablak nem vár rá tovább – a mentés a háttérben fut tovább (2026-12-15) */const DNG=danger!==undefined?!!danger:/törl|levesz|lemond/i.test(submitLabel);   /* romboló művelet: piros gomb */mrNote();
  mdKeepFlush();   /* mentés után nyitva tartott ablak, amelynek a kezelője már bezárást kért: most tényleg bezárjuk (a saját bezárási teendőivel), mert másik ablak jön */
  {const u=MD_UNSTASHED,root=$('modalRoot');if(u&&!MD_STASH&&Date.now()-u.t<800&&root.firstElementChild===u.node)modalStash();MD_UNSTASHED=null;}   /* az épp visszahozott ablakot nem írjuk felül */
  /* ablakból nyitott újabb ablak: az előző félrekerül, a ✕ / Mégse oda visz vissza (nem tűnik el az egész). Ugyanannak a folyamatnak a következő lépése
     (azonos címkezdet, pl. „Új szerződés – 2/3”) a helyére lép; egy korábbi, félretett ablak újranyitásakor a köztes ablakok bezárulnak. */
  {const root=$('modalRoot'),cur=root.firstElementChild,ia=window._actInModal;window._actInModal=null;
    if(cur&&ia&&ia.n===cur&&Date.now()-ia.t<20000&&!/^modal-(close|cancel|bg)$/.test(ia.a||'')){const pre=t=>String(t||'').split(/ [–-] /)[0].trim(),curT=((cur.querySelector('.mhead h3')||{}).textContent||'').trim();
      const all=MD_STK.concat(MD_STASH?[MD_STASH]:[]),bi=all.map(x=>x.title).lastIndexOf(title);
      if(bi>=0){while(MD_STASH&&all.indexOf(MD_STASH)>=bi)modalStashDrop();}
      else if(pre(curT)!==pre(title))modalStash(true);}}
  modalSubmit=submit||null;MD_KEY=submit&&!noDraft?mdKey(title):'';if(noDraft)try{mdClear(mdKey(title));}catch(e){}   // noDraft: mindig üres űrlap (a félbehagyott nem töltődik vissza)
  $('modalRoot').innerHTML=`<div class="modal" data-action="modal-bg"><form class="mbox" id="mform" role="dialog" aria-modal="true" aria-label="${esc(title)}" novalidate>
    <div class="mhead"><h3>${esc(title)}</h3><button type="button" class="x" data-action="modal-close" aria-label="Bezárás">×</button></div>
    ${body}
    <div class="mfoot">${left?`<span class="left">${left}</span>`:''}<button type="button" class="btn outline" data-action="${submit?'modal-cancel':'modal-close'}">${esc(cancelLabel||(submit&&keep!==false&&(typeof keep==='function'||/^(💾\s*)?Mentés$/.test(submitLabel))?'Vissza':'Mégse'))}</button>${submit?`<button type="submit" class="btn primary${DNG?' btn-dng':''}">${esc(submitLabel)}</button>`:''}</div></form></div>`;
  {const f=$('mform');if(f&&submit&&keep!==false&&(typeof keep==='function'||/^(💾\s*)?Mentés$/.test(submitLabel))){const la=window._lastAct,bl=MD_BLD;MD_BLD=null;   /* „Mentés” után az ablak nyitva marad (Ervin, 2026-12-07) – honnan nyílt, hogy friss adatokkal újra ki tudjuk rajzolni */
    f._keep={reopen:typeof keep==='function'?keep:null,bld:bl&&Date.now()-bl.t<3000&&!(la&&la.t>bl.t)?bl:null,act:la&&Date.now()-la.t<1500&&!(bl&&bl.t>la.t&&Date.now()-bl.t<3000)?la:null};}}
  if(MD_KEY)MD_KEY+='|'+mdSig();   // a piszkozat csak ugyanarra a kiinduló űrlapra töltődik vissza (pl. másik munkatárs szerkesztésekor nem)
  const mdBase=MD_KEY?MD_KEY.slice(0,MD_KEY.lastIndexOf('|')):'';
  document.documentElement.style.overflow='hidden';
  {const lf=$('modalRoot').querySelector('.links-field'),pf=$('modalRoot').querySelector('.pass-field'),ad=lf&&lf.querySelector('.link-add');if(lf&&pf&&ad&&!lf.querySelector('.cd-linkrow')){const row=document.createElement('div');row.className='cd-linkrow';ad.replaceWith(row);row.append(ad,pf);}}   // „+ Újabb link” és a jelszó egy sorban (minden linkes ablakban)
  setTimeout(()=>{try{$('modalRoot').querySelectorAll('textarea.inp').forEach(t=>{if(typeof autoGrow==='function')autoGrow(t);});}catch(e){}},0);   /* az előre kitöltött szövegdoboz is a tartalmához igazodik (ne vágódjon le, görgetés nélkül) */
  const first=$('modalRoot').querySelector('input:not([type=checkbox]):not([type=radio]),textarea,select');if(first&&!(window.matchMedia&&matchMedia('(pointer:coarse)').matches))first.focus();   // érintőképernyőn nem ugrik fel magától a billentyűzet
  if(submit&&!fresh&&/^(💾\s*)?Mentés$/.test(submitLabel)){const f0=$('mform');setTimeout(()=>{if($('mform')!==f0)return;f0._snap=mfSnap(f0);mfIdle(f0);},350);}   /* amíg nincs mit menteni, a Mentés gomb szürke (kivéve: fresh – új adatot javaslunk, azt el lehet menteni változtatás nélkül is) */
  if(MD_KEY){const k0=MD_KEY;setTimeout(()=>{if(MD_KEY!==k0)return;MD_KEY=mdBase+'|'+mdSig();mdRestore(MD_KEY);},0);}   // az aláírás a már kitöltött űrlapból készül (sok ablak a megnyitás után tölti be az adatokat) – így egy ügyfél piszkozata nem kerül át egy másikra
}
/* Mentés gomb állapota: az űrlap a megnyitáskori állapotában van-e (akkor szürke, nem kattintható) */
function mfSnap(f){return [...f.elements].filter(e=>(e.name||e.id)&&e.type!=='submit'&&e.type!=='button').map(e=>(e.name||e.id)+'='+(e.type==='checkbox'||e.type==='radio'?e.checked:e.value)).join('\u0001');}
function mfIdle(f){if(!f||f._snap==null)return;const b=f.querySelector('.mfoot button[type=submit]');if(!b)return;const idle=mfSnap(f)===f._snap;b.disabled=idle;b.classList.toggle('btn-idle',idle);b.title=idle?'Nincs mit menteni':'';}
['input','change'].forEach(ev=>document.addEventListener(ev,e=>{const f=e.target&&e.target.closest&&e.target.closest('#mform');if(f&&f._snap!=null)setTimeout(()=>mfIdle(f),0);},true));
document.addEventListener('click',e=>{const f=e.target&&e.target.closest&&e.target.closest('#mform');if(f&&f._snap!=null)setTimeout(()=>mfIdle(f),60);},true);   // sor hozzáadása / törlése gombbal
/* ⌘/Ctrl + Enter: a felugró ablak fő gombja (Tovább / Mentés / Felvétel …), szövegmezőből is */
document.addEventListener('keydown',e=>{if(e.key!=='Enter'||!(e.metaKey||e.ctrlKey)||e.isComposing)return;
  {const t=e.target;if(t&&t.tagName==='TEXTAREA'){   /* saját küldőgombos szövegdoboz (hozzászólás, instrukció): ⌘/Ctrl+Enter azt küldi, nem az ablakot */
    if(t.dataset&&t.dataset.pnCm!==undefined){e.preventDefault();return;}   /* a hozzászólást a saját kezelője küldi */
    const own=txtOwnBtn(t);if(own){e.preventDefault();e.stopPropagation();if(!own.disabled)own.click();return;}}}
  const f=$('mform');if(!f||!modalSubmit)return;
  const b=f.querySelector('button[type=submit]');if(!b||b.disabled)return;e.preventDefault();if(f.requestSubmit)f.requestSubmit(b);else b.click();});
/* Megerősítő réteg a nyitott ablak fölött: „← Vissza” visszavisz (a beírt adatok megmaradnak), a fő gomb végrehajt */
function confirmLayer(title,html,okLabel,onOk){title=fixArt(title);html=fixArt(html);try{toastHideInfo(700);}catch(_){}const root=$('modalRoot');if(!root)return;const old=root.querySelector('.cf-layer');if(old)old.remove();
  const d=document.createElement('div');d.className='modal cf-layer';
  d.innerHTML=`<div class="mbox" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="mhead"><h3>${esc(title)}</h3></div>${html}<div class="mfoot"><button type="button" class="btn outline" data-cf="back">← Vissza</button>${okLabel?`<button type="button" class="btn primary" data-cf="ok">${esc(okLabel)}</button>`:''}</div></div>`;
  d.addEventListener('click',e=>{const b=e.target.closest('[data-cf]');if(!b){if(e.target===d&&![...d.querySelectorAll('textarea,input')].some(x=>String(x.value||'').trim()))d.remove();return;}   /* beírt szövegnél a háttérre koppintás (pl. telefonon a billentyűzet bezárásakor) nem zárja be – csak a Vissza gomb */e.stopPropagation();if(b.dataset.cf==='back'){d.remove();return;}if(b.dataset.working||b.disabled)return;   /* dupla kattintás: a művelet (pl. e-mail-küldés) csak egyszer fut */{const r=onOk(b,d);if(r&&typeof r.then==='function')workBtn(b,r);}});
  root.appendChild(d);(d.querySelector('[data-cf=ok]')||d.querySelector('[data-cf=back]')).focus();}   /* okLabel nélkül csak a Vissza gomb (pl. névjegy-QR) */
/* iframe tartalmának magassága: a body valós magassága + margók (a documentElement.scrollHeight a keretnél sosem kisebb, így minden gépeléskor nőne) */
function ifrH(f){const d=f.contentDocument,b=d&&d.body;if(!b)return 0;if(b.style.display!=='flow-root')b.style.display='flow-root';const cs=d.defaultView.getComputedStyle(b);return Math.ceil(b.getBoundingClientRect().height+(parseFloat(cs.marginTop)||0)+(parseFloat(cs.marginBottom)||0))+2;}
function closeModal(force){if(!force&&MD_SAVE&&MD_SAVE.form&&MD_SAVE.form===$('mform')){MD_SAVE.close=true;return;}const uc=window._mdUserClose;window._mdUserClose=0;if(!uc)while(MD_STASH&&MD_STASH.auto)modalStashDrop();   /* sikeres mentés / küldés után a közben félretett ablakok is bezárulnak; ✕ / Mégse: vissza az előzőhöz */   /* mentés közben a kezelő bezárná az ablakot: csak megjegyezzük – a mentés után nyitva marad (mdKeep) */
  if(MD_STASH)queueMicrotask(()=>{if(MD_STASH&&!$('modalRoot').firstElementChild)modalUnstash();});   /* mikrofeladat: még a következő képkocka előtt visszajön (nem villan üresre), de a bezárás után azonnal nyitott új ablak elsőbbséget kap */   /* félretett ablak (pl. lehetőség az ajánlatkészítés alatt): azonnal, változatlanul visszajön */{const mu=document.getElementById('modalUnder');if(mu)mu.innerHTML='';}let after=null;if(window.MODAL_BEFORE_CLOSE){const f=window.MODAL_BEFORE_CLOSE;window.MODAL_BEFORE_CLOSE=null;try{after=f();}catch(e){}}if(MD_KEY&&$('mform'))mdSave();$('modalRoot').innerHTML='';modalSubmit=null;MD_KEY='';document.documentElement.style.overflow='';if(typeof after==='function')try{after();}catch(e){}if(!$('mform'))mrClear();}   /* after: ugyanabban a lépésben nyíló következő ablak (nincs villanás) */
/* ── Mentés után nyitva marad az ablak – az egész appban (Ervin, 2026-12-07) ──
   A „Mentés” gombos ablak kezelője mentéskor eddig bezárta az ablakot. Most a bezárást csak megjegyezzük (closeModal → MD_SAVE.close),
   és a sikeres mentés után az ablakot a FRISS (elmentett) adatokkal rajzoljuk újra, a görgetési helyzettel együtt:
   1) az ablak saját újranyitója (openModal keep: fn) → 2) a megnyitó …Modal függvény újrahívása friss rekordokkal (boot.js csomagolja) →
   3) a megnyitó gomb műveletének újrafuttatása → 4) ha egyik sem megy: az ablak a helyén marad, a Mentés gomb szürke („nincs mit menteni”).
   Új tétel felvételekor (a mentés új rekordot hozott létre) újrarajzolás csak a rekord szerkesztő ablakával lehet; ha ilyen nincs,
   az ablak a helyén marad, de az újramentés le van zárva (különben kétszer jönne létre ugyanaz).
   Nem marad nyitva: ha a mentés másik ablakot nyit (pl. Szerződve, ajánlat), ha egy alatta várakozó ablakhoz térünk vissza (MD_STASH), hiba esetén (marad, mint eddig). */
let MD_SAVE=null,MD_BLD=null;
function mdIds(){const m=new Map(),walk=(o,p,dp)=>{if(!o||typeof o!=='object')return;for(const k of Object.keys(o)){const v=o[k];if(Array.isArray(v)){if(v.some(x=>x&&typeof x==='object'&&x.id!=null))m.set(p+k,new Set(v.map(x=>x&&x.id)));}else if(v&&typeof v==='object'&&dp<1)walk(v,p+k+'.',dp+1);}};try{walk(S,'',0);}catch(e){}return m;}
function mdFind(id){let r=null;const walk=(o,dp)=>{if(r||!o||typeof o!=='object')return;for(const k of Object.keys(o)){const v=o[k];if(Array.isArray(v)){const x=v.find(y=>y&&typeof y==='object'&&y.id===id);if(x){r=x;return;}}else if(v&&typeof v==='object'&&dp<1)walk(v,dp+1);}};try{walk(S,0);}catch(e){}return r;}
function mdNew(before){const now=mdIds(),out=[];now.forEach((set,k)=>{const b=before.get(k);if(!b)return;set.forEach(id=>{if(id!=null&&!b.has(id))out.push(id);});});return out;}
function mdKeepFlush(){const f=$('mform');if(f&&f._keepPending){f._keepPending=false;closeModal(true);}}
function mdKeep(form,ks){if(!form._keepPending)return;form._keepPending=false;const root=$('modalRoot');if($('mform')!==form||!form.isConnected||root.querySelector('.cf-layer'))return;
  const K=form._keep||{},created=mdNew(ks.ids).length>0,SEL=['#modalRoot .modal','#mform','#mform .mbody','#mform .fields'],Y=SEL.map(q=>{const e=document.querySelector(q);return e?e.scrollTop:0;});
  const old=root.firstElementChild,sub=modalSubmit,before=window.MODAL_BEFORE_CLOSE;let tries=[];
  if(K.reopen)tries.push(()=>K.reopen());
  if(K.bld&&typeof window[K.bld.name]==='function'){let hit=false;const args=K.bld.args.map(a=>{if(a&&typeof a==='object'&&a.id!=null){const x=mdFind(a.id);if(x){hit=true;return x;}}return a;});if(hit||!created)tries.push(()=>window[K.bld.name].apply(null,args));}
  if(K.act&&!created&&typeof ACT[K.act.a]==='function'){const d=Object.assign({},K.act.d);tries.push(()=>ACT[K.act.a]({dataset:d,closest:()=>null,getAttribute:k=>d[k]==null?null:String(d[k]),classList:{add(){},remove(){},toggle(){},contains:()=>false},disabled:false,textContent:'',parentElement:null}));}
  for(const t of tries){window.MODAL_BEFORE_CLOSE=before;closeModal(true);let ok=false;try{const r=t();ok=!!$('mform')&&$('mform')!==form;if(r&&typeof r.then==='function')r.catch(e=>console.error(e));}catch(e){console.error(e);}
    if(ok){const back=()=>SEL.forEach((q,k)=>{const e=document.querySelector(q);if(e&&Y[k]&&Math.abs(e.scrollTop-Y[k])>2)e.scrollTop=Y[k];});back();requestAnimationFrame(back);setTimeout(back,80);setTimeout(back,250);return;}
    if(root.firstElementChild&&root.firstElementChild!==old)return;   // más tartalom nyílt meg (pl. kérdés) – azt hagyjuk
    root.innerHTML='';root.appendChild(old);modalSubmit=sub;window.MODAL_BEFORE_CLOSE=before;document.documentElement.style.overflow='hidden';}
  /* újrarajzolás nem ment: az ablak a helyén marad */
  const b=form.querySelector('.mfoot button[type=submit]');
  if(created){modalSubmit=null;MD_KEY='';if(b){b.disabled=true;b.classList.add('btn-idle');b.textContent='✓ Mentve';b.title='Elmentve. További módosításhoz nyisd meg újra a tételt.';}const c=form.querySelector('.mfoot [data-action=modal-cancel]');if(c)c.textContent='Bezárás';}
  else{form._snap=mfSnap(form);mfIdle(form);}}
function confirmModal(title,text,okLabel,onOk){openModal(title,`<p style="margin:0">${esc(text)}</p>`,{submitLabel:okLabel,submit:async()=>{closeModal();await onOk();}});}
const mf=(name,label,o={})=>`<div class="field${o.full?' full':''}"><label for="m-${name}">${label}</label><input class="inp" id="m-${name}" name="${name}" type="${o.type||'text'}"${o.ac?` autocomplete="${o.ac}"`:''} value="${esc(o.v??'')}"${o.ph?``:''}${o.min!=null?` min="${o.min}"`:''}${o.im?` inputmode="${o.im}"`:''}${o.max?` maxlength="${o.max}"`:''}></div>`;
const ms=(name,label,opts,v,o={})=>`<div class="field${o.full?' full':''}"><label for="m-${name}">${label}</label><select class="inp" id="m-${name}" name="${name}"${o.cmb===false?'':` data-cmb="${esc(o.cmb||'Válassz…')}"`}>${o.empty!=null?`<option value="">${o.empty}</option>`:''}${opts.map(x=>{const [val,lab]=Array.isArray(x)?x:[x,x];return `<option value="${esc(val)}"${val===v?' selected':''}>${esc(lab)}</option>`;}).join('')}</select></div>`;
/* Forintmező: csak számjegy, ezres tagolás, ± gomb 1000 Ft-onként */
const MONEY_MAX=999999999,MONEY_STEP=1000;
const moneyFmt=n=>n==null||n===''?'':String(Math.round(+n)).replace(/\B(?=(\d{3})+(?!\d))/g,'\u00a0');   // mindig ezres tagolás (2 000 is)
const moneyVal=s=>{const d=String(s||'').replace(/\D/g,'');return d===''?'':Math.min(MONEY_MAX,Number(d));};
const moneyField=(name,label,v,o={})=>`<div class="field"><label for="m-${name}">${label}</label><div class="money">${o.steps===false?'':`<button type="button" class="money-btn" data-action="money-step" data-for="m-${name}" data-d="-1" aria-label="${label}: −1000 Ft">−</button>`}<input class="inp money-inp" id="m-${name}" name="${name}" type="text" inputmode="numeric" autocomplete="off" value="${esc(moneyFmt(v))}" data-money="1"><span class="money-unit">Ft</span>${o.steps===false?'':`<button type="button" class="money-btn" data-action="money-step" data-for="m-${name}" data-d="1" aria-label="${label}: +1000 Ft">+</button>`}</div></div>`;
/* a Beállítások naplója a felhasználók mentése után frissül */
function refreshLog(){if(S.tab!=='beallitasok'||!isAdmin())return;call('getLog').then(l=>{S.log=l;if(S.tab==='beallitasok'&&!$('modalRoot').innerHTML)render(true);}).catch(()=>{});}
function calEventById(id){for(const k in S.cal.events){const e=(S.cal.events[k]||[]).find(x=>x.id===id);if(e)return e;}return null;}
/* A Vágói naptár bejegyzéséhez tartozó projekt: a megjelölt projekt, vagy név (közös szavak) és időpont alapján a legvalószínűbb */
function vagoiProjects(ev){const P=(S.projects||[]).filter(p=>p.status!=='lemondva');
  if(ev.projectId){const p=P.find(x=>x.id===ev.projectId);if(p)return {open:p,list:[]};}
  const STOP=new Set(['a','az','es','de','2025','2026','2027','videok','video','short','shortok','shortja','aftermovie','vagas','vago','osszefoglalo','kivagasok']);
  const toks=t=>new Set(fold(t).replace(/[^a-z0-9 ]+/g,' ').split(/\s+/).filter(w=>w.length>1&&!STOP.has(w)));
  const et=toks(ev.title),ed=ev.endDate||ev.date;
  const sc=P.map(p=>{const q=pr(p);if(!q)return null;const gap=(toDate(ed)-toDate(q.end))/864e5;if(gap<-10||gap>75)return null;   // a vágás a forgatás körül / után van
    let n=0;toks(p.name).forEach(w=>{if(et.has(w))n++;});return n?{p,n,gap:Math.abs(gap)}:null;}).filter(Boolean).sort((a,b)=>b.n-a.n||a.gap-b.gap);
  const best=sc[0],second=sc[1];
  if(best&&(best.n>=2||(best.n===1&&et.size<=2))&&(!second||second.n<best.n||second.gap>best.gap+7))return {open:best.p,list:[]};
  return {open:null,list:sc.slice(0,3).map(x=>x.p)};}
function calEventModal(id){
  const e=calEventById(id);if(!e)return;S._calEv=e;   // az ablak nyitva tartása alatt a naptár frissülhet – megjegyezzük az eseményt
  const when=e.date===e.endDate?F_FULL.format(toDate(e.date)):F_FULL.format(toDate(e.date))+' – '+F_FULL.format(toDate(e.endDate));
  const crewOf=m=>S.crew.find(c=>String(c.email||'').toLowerCase()===m);
  const guests=(e.guests||[]).map(m=>{const c=crewOf(m);return c?`<span class="statuspill">${esc(c.name)}</span>`:`<span class="statuspill" style="opacity:.7">${esc(m)}</span>`;}).join('');
  openModal(e.title||'Esemény',`<div class="kv"><span>Időpont</span><b>${esc(when)}${e.start?' · '+esc(e.start)+'–'+esc(e.end):''}</b></div>
    ${e.location?`<div class="kv"><span>Helyszín</span><b>${esc(e.location)}</b></div>`:''}
    ${guests?`<div><span class="lbl">Résztvevők</span><div class="roles" style="margin-top:6px">${guests}</div></div>`:''}
    ${e.description?`<p class="pc-note" style="max-height:220px;overflow:auto">${esc(e.description)}</p>`:''}
    ${ro()?'':`${tplFieldHtml('Ha ez egy visszatérő munka, válaszd ki a sablont: az ügyfél, a kapcsolattartó, a tartalmak, a stáb, az eszközök és a díjak a sablonból jönnek, a dátum, az időpont és a helyszín a naptáreseményből.')}`}
    <p class="hint" style="margin:0">Ez az esemény még nincs az appban. Ha projektet csinálsz belőle, a dátum, a helyszín, a leírás és a stábként felismert résztvevők átkerülnek, és ettől kezdve az app frissíti ezt a naptáreseményt.</p>`,
  {left:`<button type="button" class="btn primary small" data-action="cal-import" data-id="${esc(e.id)}">Projekt létrehozása ebből</button> <button type="button" class="btn outline small" data-action="cal-edit" data-id="${esc(e.id)}">Szerkesztés</button> <button type="button" class="btn danger small" data-action="cal-del" data-id="${esc(e.id)}">Törlés</button>`,cancelLabel:'Bezárás'});
}
function calFormModal(e,day){
  const v=e||{},d0=v.date||day||(S.cal.month===todayISO().slice(0,7)?todayISO():S.cal.month+'-01');
  const allDay=e?!!e.allDay:true;
  const crewMails=S.crew.filter(c=>EMAIL_RE.test(c.email||'')).sort((a,b)=>a.name.localeCompare(b.name,'hu'));
  const sel=new Set(v.guests||[]);
  const others=[...sel].filter(m=>!crewMails.some(c=>c.email.toLowerCase()===m));
  openModal(e?'Naptárbejegyzés szerkesztése':'Új naptárbejegyzés',`<div class="fields">
    ${mf('title','Cím',{full:true,v:v.title,ph:'pl. Helyszínbejárás – Hungexpo',max:200})}
    ${mf('date','Kezdő nap',{type:'date',v:d0})}
    ${mf('endDate','Utolsó nap (ha több napos)',{type:'date',v:v.endDate&&v.endDate!==v.date?v.endDate:''})}
    <div class="field full"><div class="rolepick"><label><input type="checkbox" name="allDay" id="m-allDay"${allDay?' checked':''}> Egész napos</label></div></div>
    <div class="field cal-time"${allDay?' hidden':''}><label for="m-start">Kezdés</label><input class="inp" id="m-start" name="start" type="time" value="${esc(v.start||'09:00')}"></div>
    <div class="field cal-time"${allDay?' hidden':''}><label for="m-end">Vége</label><input class="inp" id="m-end" name="end" type="time" value="${esc(v.end||'10:00')}"></div>
    ${mf('location','Helyszín',{full:true,v:v.location})}
    <div class="field full"><label for="m-description">Leírás</label><textarea class="inp" maxlength="5000" id="m-description" name="description">${esc(v.description||'')}</textarea></div>
    <div class="field full"><span class="lbl">Résztvevők a stábból</span><div class="rolepick">${crewMails.map(c=>`<label><input type="checkbox" name="guests" value="${esc(c.email.toLowerCase())}"${sel.has(c.email.toLowerCase())?' checked':''}>${esc(c.name)}</label>`).join('')||'<span class="hint" style="margin:0">Nincs e-mail-címmel rendelkező munkatárs.</span>'}</div></div>
    ${mf('extra','További résztvevők (e-mail-címek vesszővel)',{full:true,v:others.join(', '),ph:'pl. ugyfel@ceg.hu'})}
    ${e?'':`<div class="field full"><div class="rolepick"><label><input type="checkbox" name="sendInvites"> Meghívó e-mail küldése a résztvevőknek</label></div></div>`}
  </div><p class="hint" style="margin:0">A bejegyzés a „Terepi Munkák Lumos Motion” naptárba kerül.</p>`,
  {submitLabel:e?'Mentés':'Létrehozás',submit:async fd=>{
    const title=String(fd.get('title')||'').trim();if(title.length<2){toast('Add meg a címet.',true);$('m-title').focus();return;}
    if(!fd.get('date')){toast('Add meg a dátumot.',true);return;}
    const ad=fd.get('allDay')==='on';
    const extra=String(fd.get('extra')||'').split(/[,;\s]+/).map(s=>s.trim().toLowerCase()).filter(Boolean);
    const bad=extra.filter(m=>!EMAIL_RE.test(m));if(bad.length){toast('Hibás e-mail-cím: '+bad.join(', '),true);return;}
    const data={id:e?e.id:'',title,date:fd.get('date'),endDate:fd.get('endDate')||fd.get('date'),allDay:ad,start:ad?'':fd.get('start'),end:ad?'':fd.get('end'),
      location:String(fd.get('location')||'').trim(),description:String(fd.get('description')||'').trim(),guests:[...new Set(fd.getAll('guests').concat(extra))],sendInvites:fd.get('sendInvites')==='on'};
    try{await call('saveCalEvent',data);S.cal.events={};S.cal.month=data.date.slice(0,7);closeModal();S.tab='naptar';render(true);toast(e?'Bejegyzés mentve':'Bejegyzés létrehozva a naptárban');}
    catch(err){handleErr(err);}
  }});
}
document.addEventListener('change',e=>{if(e.target.id==='m-allDay'){document.querySelectorAll('.cal-time').forEach(x=>x.hidden=e.target.checked);}});
/* ===== Ügyfél-választó: a korábbi projektek megrendelői, a legutóbbi kapcsolattartóval ===== */
let pickItems=[];
function pickClose(){const b=$('hsBox');if(b)b.remove();pickItems=[];}
function pickShow(input,html){let b=$('hsBox');if(!b){b=document.createElement('div');b.id='hsBox';b.className='hs-box';b.setAttribute('role','listbox');document.body.appendChild(b);}
  const r=input.getBoundingClientRect();b.style.left=(r.left+scrollX)+'px';b.style.top=(r.bottom+scrollY+4)+'px';b.style.width=r.width+'px';b.innerHTML=html;}
/* Másik lapon (pl. a TIG-ből megnyitott projekt) mentett projekt: ez a lap is frissül, a nyitott TIG-sorok is */
const PROJ_BC=(()=>{try{return new BroadcastChannel('lumos-pm-proj');}catch(e){return null;}})();
function projBroadcast(p){try{if(PROJ_BC)PROJ_BC.postMessage({p});}catch(e){}}
if(PROJ_BC)PROJ_BC.onmessage=ev=>{const p=ev.data&&ev.data.p;if(!p||!p.id||!S.projects)return;const k=S.projects.findIndex(x=>x.id===p.id);
  if(k>=0){if(String(S.projects[k].updatedAt||'')>String(p.updatedAt||''))return;S.projects[k]=p;}else S.projects.push(p);
  if(typeof tigSyncRows==='function'&&$('tig-rows'))tigSyncRows(p);else if(!$('mform')&&S.projectId!==p.id)render(true);};
/* „A kapcsolattartó és a cég képviselője ugyanaz”: a képviselő mezői a kapcsolattartóéit másolják (nem írhatók); pipa nélkül kézzel kell kitölteni */
function repCopy(){const ck=$('m-repSame'),box=document.querySelector('.rep-box');if(!ck||!box)return;const same=ck.checked;box.classList.toggle('rep-same',same);
  ['m-rep','m-repTitle','m-repEmail','m-repPhone'].forEach(id=>{const x=$(id);if(x)x.readOnly=same;});if(!same)return;
  const g=id=>($(id)||{}).value||'';const r=$('m-rep'),em=$('m-repEmail');if(r)r.value=g('m-contactName');if(em)em.value=g('m-contactEmail');{const t=$('m-repTitle');if(t)t.value=g('m-contactTitle');}
  const src=document.querySelector('.phone-row[data-ph="n:contactPhone"]'),dst=document.querySelector('.phone-row[data-ph="n:repPhone"]');
  if(src&&dst){const sc=src.querySelector('.ph-cc'),dc=dst.querySelector('.ph-cc');dc.dataset.cc=sc.dataset.cc;dc.innerHTML=sc.innerHTML;dst.querySelector('.ph-num').value=src.querySelector('.ph-num').value;
    const sh=src.querySelector('input[type=hidden]'),dh=dst.querySelector('input[type=hidden]');if(sh&&dh)dh.value=sh.value;}}
document.addEventListener('change',e=>{if(e.target.id!=='m-repSame')return;if(!e.target.checked){['m-rep','m-repTitle','m-repEmail','m-repPhone'].forEach(id=>{const x=$(id);if(x)x.value='';});const h=document.querySelector('.phone-row[data-ph="n:repPhone"] input[type=hidden]');if(h)h.value='';}repCopy();if(!e.target.checked){const r=$('m-rep');if(r)r.focus();}});
document.addEventListener('input',e=>{if(['m-contactName','m-contactTitle','m-contactEmail','m-contactPhone'].includes(e.target.id))setTimeout(repCopy,0);});
/* A képviselő neve is a HubSpotban keres (név alapján, üresen a cég kapcsolatai) */
let HSR_T=0,HSR_SEQ=0;
async function hsRep(){const box=$('hsRep'),inp=$('m-rep');if(!box||!inp||inp.readOnly)return;const my=++HSR_SEQ,q=inp.value.trim(),client=(($('m-client')||{}).value||'').trim();
  if(q.length<2&&client.length<2){box.innerHTML='';return;}box.innerHTML=searchingHtml('Keresés a HubSpotban');
  try{const r=await call('hubspotContacts',q.length>=2?{q}:{q:'',client});if(my!==HSR_SEQ||!$('hsRep'))return;S._hsr=r||[];
    $('hsRep').innerHTML=S._hsr.length?S._hsr.slice(0,8).map((c,i)=>`<button type="button" class="hs-item" data-action="hs-rpick" data-i="${i}"><b>${esc(c.name)}</b><small>${esc([c.company,c.title,c.phone,c.email].filter(Boolean).join(' · '))}</small></button>`).join(''):'<p class="hint">Nincs találat a HubSpotban.</p>';}
  catch(e){if($('hsRep'))$('hsRep').innerHTML=`<p class="hint bad-txt">${esc(errText(e))}</p>`;}}
document.addEventListener('input',e=>{if(e.target.id==='m-rep'){clearTimeout(HSR_T);HSR_T=setTimeout(hsRep,400);}});

function knownClients(q){
  const ql=fold(q),seen={},out=[];
  (S.clients||[]).forEach(r=>{const c=String(r.name||'').trim();if(!c)return;const k=c.toLowerCase();if(seen[k]||(ql&&fold(c).indexOf(ql)<0))return;
    seen[k]=1;out.push({id:r.id,company:c,name:r.contactName||'',phone:r.contactPhone||'',email:r.contactEmail||'',tax:r.tax||'',address:r.address||'',note:r.note||'',rep:r.rep||'',repPhone:r.repPhone||'',repEmail:r.repEmail||'',repTitle:r.repTitle||'',contactTitle:r.contactTitle||''});});
  S.projects.slice().sort((a,b)=>String(b.updatedAt||'').localeCompare(String(a.updatedAt||''))).forEach(p=>{
    const c=String(p.client||'').trim();if(!c)return;const k=c.toLowerCase();if(seen[k]||(ql&&fold(c).indexOf(ql)<0))return;
    seen[k]=1;out.push({company:c,name:p.contactName||'',phone:p.contactPhone||'',email:p.contactEmail||'',tax:p.clientTax||'',address:p.clientAddress||''});});
  return out.sort((a,b)=>a.company.localeCompare(b.company,'hu'));
}
/* Új ügyfél: adószámból a cégnév és a székhely a NAV-ból (számlázz.hu-n keresztül, mint a Sales Appban). */
/* Külföldi cég (Ervin, 2026-11-28): „Külföldi cég” kapcsoló → országválasztó, közösségi adószám (VIES-ellenőrzés), a NAV-gombok eltűnnek */
const EU_CC=['AT','BE','BG','CY','CZ','DE','DK','EE','GR','ES','FI','FR','HR','IE','IT','LT','LU','LV','MT','NL','PL','PT','RO','SE','SI','SK'];
const ccHu=c=>{try{return new Intl.DisplayNames(['hu'],{type:'region'}).of(c)||c;}catch(e){return c;}};
const COUNTRY_OPTS=()=>{const all=[...new Set(EU_CC.concat((typeof PH_CC!=='undefined'?PH_CC:[]).map(x=>x[0])))].filter(c=>c!=='HU'),fl=c=>((typeof PH_CC!=='undefined'?PH_CC:[]).find(x=>x[0]===c)||[])[1]||'';
  const o=c=>`<option value="${c}">${fl(c)} ${esc(ccHu(c))}</option>`,eu=all.filter(c=>EU_CC.includes(c)).sort((a,b)=>ccHu(a).localeCompare(ccHu(b),'hu')),rest=all.filter(c=>!EU_CC.includes(c)).sort((a,b)=>ccHu(a).localeCompare(ccHu(b),'hu'));
  return `<optgroup label="EU">${eu.map(o).join('')}</optgroup><optgroup label="EU-n kívül">${rest.map(o).join('')}</optgroup>`;};
const taxBlock=()=>`${mf('client','Cégnév',{max:160})}<div class="field"><div class="tax-hd"><label for="m-clientTax"><span class="tax-lbl-hu">Adószám</span><span class="tax-lbl-fr">Közösségi adószám</span></label><label class="frn-chk"><input type="checkbox" id="m-foreign" name="foreign"> Külföldi cég</label></div><div class="tax-row"><input class="inp" id="m-clientTax" name="clientTax" inputmode="numeric" maxlength="13" autocomplete="off"><button class="btn outline small" type="button" data-action="tax-lookup" title="Cégadatok betöltése az adószám alapján (NAV / EU VIES)">Betöltés</button></div>
  <button class="linkbtn tax-nav" type="button" data-action="nav-search" style="align-self:flex-start;font-size:13px">🔎 Adószám keresése név alapján (NAV)</button></div>
  <div class="field frn-ctry" hidden><label for="m-country">Ország</label><select class="inp" id="m-country" name="country" data-cmb="Ország kiválasztása…"><option value="">Ország kiválasztása…</option>${COUNTRY_OPTS()}</select></div>
  ${mf('clientAddress','Székhely',{full:true,max:300})}`;
function frnApply(on,cc){const f=$('mform');if(!f)return;const t=$('m-clientTax'),cb=$('m-foreign'),cw=f.querySelector('.frn-ctry'),sel=$('m-country');if(cb)cb.checked=!!on;if(cw)cw.hidden=!on;f.classList.toggle('frn-on',!!on);
  if(sel&&cc!==undefined){sel.value=cc||'';const ci=sel.parentNode&&sel.parentNode.querySelector('.cmb-in');if(ci)ci.value=sel.value&&sel.selectedOptions[0]?sel.selectedOptions[0].textContent:'';}
  if(t){t.maxLength=on?20:13;t.inputMode=on?'text':'numeric';}
  const b=f.querySelector('[data-action=tax-lookup]');if(b){const cc2=sel&&sel.value;b.hidden=!!on&&!!cc2&&!EU_CC.includes(cc2);b.title=on?'Ellenőrzés az EU VIES rendszerében (cégnév, cím)':'Cégadatok betöltése az adószám alapján (NAV)';}}
document.addEventListener('change',e=>{if(e.target.id==='m-foreign')frnApply(e.target.checked);else if(e.target.id==='m-country')frnApply(true);});   /* cégnév és adószám egy sorban */
async function taxLookup(){
  const t=$('m-clientTax'),b=document.querySelector('[data-action=tax-lookup]');if(!t)return;
  if($('m-foreign')&&$('m-foreign').checked){const sel=$('m-country'),v=t.value.trim();if(!v){toast('Írd be a közösségi adószámot (pl. ATU12345678).',true);t.focus();return;}   /* EU VIES */
    if(b){b.disabled=true;b.textContent='Ellenőrzés…';}
    try{const r=await call('viesLookup',{vat:v,country:sel?sel.value:''});t.value=r.vat;if(sel&&r.country&&sel.value!==r.country)frnApply(true,r.country);
      if(!r.valid){toast('A VIES szerint ez a közösségi adószám nem érvényes.',true);return;}
      if(r.name&&$('m-client')&&!$('m-client').value.trim())$('m-client').value=r.name;else if(r.name&&$('m-client'))$('m-client').value=r.name;if(r.address&&$('m-clientAddress'))$('m-clientAddress').value=r.address;
      toast('✓ Érvényes közösségi adószám'+(r.name?' – cégadatok betöltve':' (a cégnevet ez az ország nem adja meg)'));}
    catch(e){handleErr(e);}finally{if(b){b.disabled=false;b.textContent='Betöltés';}}return;}const v=t.value.replace(/\D/g,'');
  if(v.length<8){toast('Az adószám első 8 számjegye szükséges.',true);t.focus();return;}
  if(b){b.disabled=true;b.textContent='Betöltés…';}
  try{const r=await call('lookupTaxpayer',{tax:v});$('m-client').value=r.name||'';$('m-clientAddress').value=r.address||'';toast('Cégadatok betöltve');}
  catch(e){toast(errText(e),true);}
  finally{if(b){b.disabled=false;b.textContent='Betöltés';}}
}
document.addEventListener('input',e=>{if(e.target.id==='m-clientTax'){const t=e.target,d=t.value.replace(/\D/g,'');if(d.length===11&&!t._done){t._done=1;t.value=d.slice(0,8)+'-'+d[8]+'-'+d.slice(9);taxLookup();}else if(d.length<11)t._done=0;}});   // teljes adószámnál magától betölt
async function saveClientRec(rec){
  const saved=await call('saveClient',rec);S.clients=(S.clients||[]).filter(x=>x.id!==saved.id&&x.id!==rec.id).concat([saved]);
  if(rec.oldName&&saved.renamed){const o=rec.oldName.trim().toLowerCase();S.projects.forEach(p=>{if(String(p.client||'').trim().toLowerCase()===o)p.client=saved.name;});}
  if(S.tab==='ugyfelek')render(true);return saved;
}
function editClientModal(){
  const d=S.draft;if(!d)return;newClientModal(null,d);
}
/* HubSpot: kapcsolattartó keresése; üres keresőnél az ügyfél cégéhez kapcsolt kapcsolatok */
function hubspotModal(){
  const d=S.draft;if(!d)return;
  openModal('Kapcsolattartó a HubSpotból',`<div class="field"><label for="m-hsq">Keresés (név, e-mail, cég)</label><input class="inp" id="m-hsq" autocomplete="off"></div><div id="hsList" class="hs-list"><p class="hint">Keresés…</p></div>`,{cancelLabel:'Bezárás'});
  hsSearch('');
}
let HS_T=0,HS_SEQ=0;
async function hsInline(){   // az Új ügyfél / Ügyfél adatai ablakban: a beírt név vagy a cégnév alapján
  const box=$('hsInline');if(!box||box.style.display==='none')return;const my=++HS_SEQ;
  const q=($('m-contactName')||{}).value||'',client=($('m-client')||{}).value||'';
  if(q.trim().length<2&&client.trim().length<2){box.innerHTML='<p class="hint">Írd be a cégnevet vagy a kapcsolattartó nevét, és itt megjelennek a HubSpot-találatok.</p>';return;}
  box.innerHTML=searchingHtml('Keresés a HubSpotban');
  try{const r=await call('hubspotContacts',q.trim().length>=2?{q:q.trim()}:{q:'',client:client.trim()});if(my!==HS_SEQ||!$('hsInline'))return;S._hsi=r||[];
    $('hsInline').innerHTML=S._hsi.length?S._hsi.map((c,i)=>`<button type="button" class="hs-item" data-action="hs-ipick" data-i="${i}"><b>${esc(c.name)}</b><small>${esc([c.company,c.title,c.phone,c.email].filter(Boolean).join(' · '))}</small></button>`).join(''):'<p class="hint">Nincs találat a HubSpotban.</p>';}
  catch(e){if($('hsInline'))$('hsInline').innerHTML=`<p class="hint bad-txt">${esc(errText(e))}</p>`;}
}
async function hsSearch(q){
  const box=$('hsList');if(!box)return;const my=++HS_SEQ;box.innerHTML=searchingHtml('Keresés a HubSpotban');
  try{const r=await call('hubspotContacts',{q,client:(S.draft&&S.draft.client)||''});if(my!==HS_SEQ||!$('hsList'))return;S._hs=r||[];
    $('hsList').innerHTML=S._hs.length?S._hs.map((c,i)=>`<button type="button" class="hs-item" data-action="hs-pick" data-i="${i}"><b>${esc(c.name)}</b><small>${esc([c.company,c.title,c.phone,c.email].filter(Boolean).join(' · '))}</small></button>`).join('')
      :`<p class="hint">${q?'Nincs találat.':'Az ügyfél cégéhez nincs kapcsolattartó a HubSpotban – keress név vagy e-mail alapján.'}</p>`;}
  catch(e){if($('hsList'))$('hsList').innerHTML=`<p class="hint bad-txt">${esc(errText(e))}</p>`;}
}
document.addEventListener('focusin',e=>{if(e.target.id==='m-contactName'&&!e.target.readOnly){const b=$('hsInline');if(b&&b.style.display==='none'){b.style.display='';hsInline();}}});   /* a kapcsolattartó mezőbe lépve rögtön a cég HubSpot-kapcsolatai */
document.addEventListener('input',e=>{if(e.target.id==='m-contactName'){const b=$('hsInline');if(b)b.style.display='';}if(e.target.id==='m-contactName'||e.target.id==='m-client'){clearTimeout(HS_T);HS_T=setTimeout(hsInline,400);}if(e.target.id==='m-hsq'){clearTimeout(HS_T);const v=e.target.value.trim();HS_T=setTimeout(()=>hsSearch(v.length>=2?v:''),350);}});

/* Szabad szöveg megőrzése: bármelyik szövegdobozba (textarea) írt, el nem küldött szöveg megmarad, ha közben máshová kattintasz,
   másik ablakot nyitsz vagy újratöltöd az oldalt. Visszatöltés csak üres mezőbe; küldés (Küldés / Hozzáadás / Mentés gomb, ⌘/Ctrl+Enter) után törlődik.
   A Mentés-gombos űrlapokat (MD_KEY) és a projekt mezőit (data-field) a saját mentésük kezeli. */
const TXT_PFX='lpm_txt_',TXT_TTL=14*864e5,TXT_SENT={};
try{Object.keys(localStorage).forEach(k=>{if(k.indexOf(TXT_PFX)===0&&k.indexOf('|m-notes|notes|')>=0)localStorage.removeItem(k);});}catch(e){}   /* az új projekt jegyzete nem marad meg (régi, beragadt példányok törlése) */
function txtSkip(el){return !el||el.tagName!=='TEXTAREA'||el.readOnly||el.disabled||el.dataset.field!==undefined||el.dataset.crewNote!==undefined||el.dataset.noKeep!==undefined||(MD_KEY&&el.closest('#mform'));}
function txtKey(el){const ctx=[],seen=new Set();for(let n=el;n&&n!==document.body;n=n.parentElement){if(!n.dataset)continue;['pid','vid','id','k','cid','lane'].forEach(a=>{const v=n.dataset[a];if(v&&!seen.has(a)){seen.add(a);ctx.push(a+'='+v);}});}
  const f=el.closest('#mform'),t=f?f.getAttribute('aria-label')||'':'';
  return TXT_PFX+[t,(S&&S.projectId)||'',ctx.join(','),el.id||'',el.name||'',el.dataset.tk||el.getAttribute('placeholder')||''].join('|');}
function txtGet(k){try{const o=JSON.parse(localStorage.getItem(k)||'null');if(!o)return '';if(Date.now()-o.t>TXT_TTL){localStorage.removeItem(k);return '';}return o.v||'';}catch(e){return '';}}
/* csak időkód(ok)ból álló, szöveg nélküli tartalom (pl. „[0:00:01] ”) nem félbehagyott szöveg: nem mentjük, nem töltjük vissza */
const tcOnly=v=>{const x=String(v||'');return /\[\d{1,3}:\d{2}/.test(x)&&!x.replace(/\[\d{1,3}:\d{2}(?::\d{2})?(?:[.,]\d{1,3})?\]/g,'').replace(/[\s\u200b]+/g,'');};
function txtPut(k,v){try{if(String(v).trim()&&!tcOnly(v))localStorage.setItem(k,JSON.stringify({v,t:Date.now()}));else localStorage.removeItem(k);}catch(e){}}
function txtRestore(root){(root.querySelectorAll?root.querySelectorAll('textarea'):[]).forEach(el=>{if(txtSkip(el)||el.value)return;const k=txtKey(el);
  const v=txtGet(k),sn=TXT_SENT[k];
  if(v&&tcOnly(v)){txtPut(k,'');return;}if(sn&&(Date.now()-sn.t<20000||(v&&v.trim()===sn.v&&Date.now()-sn.t<6*3600e3))){delete TXT_SENT[k];txtPut(k,'');return;}   /* elküldve: a kiürült mezőbe nem töltjük vissza (később, egy frissítéskor sem) */if(v){el.value=v;el.classList.add('txt-restored');el.title='Visszaállítva a félbehagyott szöveg';}});}
document.addEventListener('input',e=>{const el=e.target;if(txtSkip(el))return;const k=txtKey(el);delete TXT_SENT[k];txtPut(k,el.value);el.classList.remove('txt-restored');},true);
const txtMarkSent=els=>els.forEach(el=>{if(txtSkip(el))return;const k=txtKey(el),v=String(el.value||'').trim();TXT_SENT[k]={t:Date.now(),v};
  /* a küldés után a program üríti a mezőt (input esemény nélkül): ha kiürült vagy eltűnt, a mentett példány is törlődik – különben egy későbbi frissítés visszatöltené, és újra elküldhetnék */
  [600,2000,6000,15000].forEach(ms=>setTimeout(()=>{const cur=String(el.value||'').trim();if(!el.isConnected||!cur||cur!==v){if(txtGet(k).trim()===v)txtPut(k,'');}},ms));});
document.addEventListener('click',e=>{const b=e.target&&e.target.closest&&e.target.closest('button');if(!b)return;
  const lbl=(b.textContent||'')+' '+(b.dataset.action||'')+' '+(b.type==='submit'?'submit':'');if(!/küld|hozzáad|mentés|ment\b|send|add|post|save|submit|reply|comment|válasz/i.test(lbl))return;
  let c=b.parentElement;while(c&&c!==document.body&&!c.querySelector('textarea'))c=c.parentElement;if(!c||c===document.body)return;const L=[...c.querySelectorAll('textarea')],pre=L.filter(t=>t.compareDocumentPosition(b)&Node.DOCUMENT_POSITION_FOLLOWING);txtMarkSent([pre.length?pre[pre.length-1]:L[0]]);},true);   /* a gombhoz tartozó (előtte álló) szövegdoboz */
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&(e.metaKey||e.ctrlKey)&&e.target&&e.target.tagName==='TEXTAREA')txtMarkSent([e.target]);},true);
/* Formázott (contenteditable) új bejegyzés-mezők – pl. Stáb- / Utómunka-instrukciók: ugyanúgy megmaradnak, mint a szövegdobozok
   (újrarajzolás, adatfrissítés, oldalfrissítés után visszatöltődnek; sikeres küldés után törlődnek). Jelölés: data-keep="…" */
function ceKey(el){const ctx=[];for(let n=el;n&&n!==document.body;n=n.parentElement){if(!n.dataset)continue;['pnNew','pid','id','vid','k'].forEach(a=>{if(n.dataset[a])ctx.push(a+'='+n.dataset[a]);});}return TXT_PFX+'ce|'+(el.dataset.keep||'')+'|'+((S&&S.projectId)||'')+'|'+ctx.join(',');}
const CE_SENT={};
function ceRestore(root){(root.querySelectorAll?root.querySelectorAll('[contenteditable="true"][data-keep]'):[]).forEach(el=>{if((el.innerText||'').trim())return;const k=ceKey(el),v=txtGet(k),sn=CE_SENT[k];
  if(sn&&Date.now()-sn<20000)return;   /* épp küldés alatt: a mentés utáni újrarajzolásnál nem töltjük vissza */
  if(v){el.innerHTML=v;el.classList.add('txt-restored');el.title='Visszaállítva a félbehagyott szöveg';}});}
document.addEventListener('input',e=>{const el=e.target&&e.target.closest&&e.target.closest('[contenteditable="true"][data-keep]');if(!el)return;const k=ceKey(el);delete CE_SENT[k];txtPut(k,(el.innerText||'').trim()?el.innerHTML:'');el.classList.remove('txt-restored');},true);
/* küldés: a gombhoz tartozó formázott mező tartalma akkor törlődik, ha a küldés után a mező kiürült / eltűnt (sikeres mentés) – hibánál megmarad */
document.addEventListener('click',e=>{const b=e.target&&e.target.closest&&e.target.closest('button');if(!b)return;const lbl=(b.textContent||'')+' '+(b.dataset.action||'');if(!/küld|hozzáad|mentés|ment\b|send|add|post|save/i.test(lbl))return;
  let c=b.parentElement;while(c&&c!==document.body&&!c.querySelector('[contenteditable="true"][data-keep]'))c=c.parentElement;if(!c||c===document.body)return;const el=c.querySelector('[contenteditable="true"][data-keep]'),k=ceKey(el),v=el.innerHTML;
  CE_SENT[k]=Date.now();txtPut(k+'|bak',v);txtPut(k,'');   /* küldés: a tárolt példány félre (ha a küldés nem sikerül, a mező a helyén marad, és 20 mp múlva visszakerül a tárolóba) */
  setTimeout(()=>{delete CE_SENT[k];if(el.isConnected&&(el.innerText||'').trim()&&!txtGet(k))txtPut(k,el.innerHTML);txtPut(k+'|bak','');},20000);},true);
try{new MutationObserver(ms=>{for(const m of ms)for(const n of m.addedNodes)if(n.nodeType===1)ceRestore(n.matches&&n.matches('[data-keep]')?(n.parentElement||n):n);}).observe(document.documentElement,{childList:true,subtree:true});}catch(e){}
(function(){const go=()=>{try{new MutationObserver(ms=>{for(const m of ms)for(const n of m.addedNodes)if(n.nodeType===1){if(n.tagName==='TEXTAREA')txtRestore(n.parentElement||n);else txtRestore(n);}}).observe(document.body,{childList:true,subtree:true});txtRestore(document.body);}catch(e){}};
  if(document.body)go();else document.addEventListener('DOMContentLoaded',go);})();

/* A szövegdobozhoz tartozó saját küldőgomb (Hozzáadás / Küldés …) a legközelebbi közös szülőn belül, az ablak fő gombja nélkül */
function txtOwnBtn(t){const f=t.closest('#mform');for(let c=t.parentElement,i=0;c&&c!==f&&c!==document.body&&i<5;c=c.parentElement,i++){
  const L=[...c.querySelectorAll('button')].filter(b=>b.type!=='submit'&&/küld|hozzáad|send|add|post|comment|válasz/i.test((b.textContent||'')+' '+(b.dataset.action||'')));if(L.length)return L[0];}return null;}

/* iPhone: ha a látható terület el van tolva (pl. a billentyűzet bezárása után, vagy görgetés közben megérintve), a felugró ablak
   nem a képernyő tetejétől indult, hanem feljebb csúszott, és alatta kilátszott az oldal – az ablakot mindig a látható területhez igazítjuk */
(function(){const vv=window.visualViewport;if(!vv||!(window.matchMedia&&matchMedia('(pointer:coarse)').matches))return;
  const pin=()=>{const m=document.querySelector('#modalRoot>.modal');if(!m)return;const off=Math.round(vv.offsetTop);
    const ae=document.activeElement,ed=!!ae&&(/^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)&&!ae.readOnly||ae.isContentEditable);   /* csak ha tényleg gépel valamibe – különben a beragadt billentyűzet-magasság miatt az ablak félképernyős maradt (Ervin, 2026-12-18) */
    if(ed&&(off>0||vv.height<innerHeight-100)){m.style.top=off+'px';m.style.bottom='auto';m.style.height=Math.round(vv.height)+'px';}else{m.style.top='';m.style.bottom='';m.style.height='';}};
  vv.addEventListener('resize',pin);vv.addEventListener('scroll',pin);document.addEventListener('focusout',()=>{[120,450,900].forEach(t=>setTimeout(pin,t));},true);   /* nyitott billentyűzetnél (iPhone) az ablak a látható részre szűkül, így a görgetés a billentyűzet fölött marad */
  const mr=document.getElementById('modalRoot');if(mr&&window.MutationObserver)new MutationObserver(()=>{pin();requestAnimationFrame(pin);setTimeout(pin,300);}).observe(mr,{childList:true});})();
/* Beillesztés szövegdobozba: Wordből / Google Docsból / levélből másolt szövegnél a felsorolás (•, 1.), a bekezdések és az üres sorok megmaradnak (a szövegdoboz csak sima szöveget tud). */
function htmlPasteText(h){try{const d=new DOMParser().parseFromString(h,'text/html');const B=/^(P|DIV|H[1-6]|LI|TR|BLOCKQUOTE|PRE|UL|OL|TABLE|SECTION|ARTICLE|HEADER|FOOTER)$/;let out='';const nl=()=>{if(out&&!out.endsWith('\n'))out+='\n';};
  const IND='    ',lvl=(el,d)=>{const a=parseInt(el.getAttribute('aria-level'),10);if(a>0)return a-1;const st=el.getAttribute('style')||'',m=/level(\d)/.exec(st);if(m)return +m[1]-1;const ml=el.tagName==='P'&&/margin-left:\s*([\d.]+)(pt|px)/.exec(st);if(ml){const v=+ml[1]*(ml[2]==='px'?.75:1);return Math.max(0,Math.round(v/36)-1);}return d;};   /* behúzás: Google Docs (aria-level), Word (mso-list levelN / margin-left), vagy a lista beágyazása */
  const walk=(n,depth,ol)=>{for(const c of n.childNodes){if(c.nodeType===3){out+=c.nodeValue.replace(/\s+/g,' ');continue;}if(c.nodeType!==1)continue;const t=c.tagName;if(t==='STYLE'||t==='SCRIPT'||t==='HEAD'||t==='META'||t==='TITLE')continue;
    if(t==='BR'){out+='\n';continue;}
    if(t==='UL'||t==='OL'){nl();let k=Math.max(0,(parseInt(c.getAttribute('start'),10)||1)-1);for(const li of c.children){if(li.tagName!=='LI'){walk(/^(UL|OL)$/.test(li.tagName)?{childNodes:[li]}:li,depth+1,t==='OL');continue;}k++;nl();out+=IND.repeat(lvl(li,depth)+1)+(t==='OL'?k+'. ':'• ');walk(li,depth+1,t==='OL');nl();}if(!depth&&!(c.nextElementSibling&&/^(UL|OL)$/.test(c.nextElementSibling.tagName)))out+='\n';continue;}
    if(t==='LI'){nl();out+='  '.repeat(Math.max(0,depth-1))+'• ';walk(c,depth,ol);nl();continue;}
    if(t==='TD'||t==='TH'){walk(c,depth,ol);out+='\t';continue;}
    const inLi=c.parentElement&&c.parentElement.tagName==='LI'&&!c.previousElementSibling,blk=B.test(t)&&!inLi;if(blk)nl();if(t==='P'&&/mso-list/.test(c.getAttribute('style')||'')){out+=IND.repeat(lvl(c,0)+1);walk(c,depth,ol);nl();continue;}walk(c,depth,ol);if(blk){nl();if((t==='P'||/^H/.test(t))&&!(c.parentElement&&c.parentElement.tagName==='LI'))out+='\n';}}};
  walk(d.body,0,false);return out.replace(/[ \t]+\n/g,'\n').replace(/\n[ ]+(?=\S)/g,m=>m).replace(/\n{3,}/g,'\n\n').replace(/^\s*\n|\s+$/g,'');}catch(e){return '';}}
document.addEventListener('paste',e=>{const ta=e.target;if(!ta||ta.tagName!=='TEXTAREA'||e.defaultPrevented)return;const cd=e.clipboardData;if(!cd)return;const h=cd.getData('text/html');if(!h||!/<(li|p|br|h[1-6]|div)\b/i.test(h))return;
  const t=htmlPasteText(h);if(!t)return;e.preventDefault();const s=ta.selectionStart,en=ta.selectionEnd;ta.setRangeText(t,s,en,'end');ta.dispatchEvent(new Event('input',{bubbles:true}));},true);

/* ===== Azonnali cégkereső (Ügyfél adatai / Új ügyfél → Cégnév): a saját adatainkból (ügyfelek, projektek, számlázz.hu-s vevők), gépelés közben helyben szűr ===== */
let CO_IDX=null,CO_LOAD=null;
const CO_KEY='lpm_coidx_v1';try{const c=JSON.parse(localStorage.getItem(CO_KEY)||'null');if(c&&Array.isArray(c.l))CO_IDX=c.l;}catch(e){}   /* az előző index azonnal kéznél (a frissítés a háttérben jön) */
const coFetch=()=>CO_LOAD||(CO_LOAD=call('companyIndex',{}).then(r=>{CO_IDX=Array.isArray(r)?r:[];try{localStorage.setItem(CO_KEY,JSON.stringify({at:Date.now(),l:CO_IDX}));}catch(e){}CO_LOAD=null;return CO_IDX;}).catch(()=>{CO_LOAD=null;return CO_IDX||[];}));
const coLoad=()=>{if(CO_IDX){if(!coLoad._fresh){coLoad._fresh=1;coFetch().then(()=>{if($('coSug')&&!$('coSug').hidden)coRender();});}return Promise.resolve(CO_IDX);}return coFetch();};
setTimeout(()=>{try{if(typeof canEditNow==='function'?canEditNow():!ro())coLoad();}catch(e){}},4000);   /* az app indulása után a háttérben előtöltve – az első gépelésnél már nincs várakozás */
function coRender(){const inp=$('m-client');if(!inp||inp.readOnly)return;let box=$('coSug');const fld=inp.closest('.field');if(!fld)return;
  if(!box){fld.style.position='relative';fld.insertAdjacentHTML('beforeend','<div id="coSug" class="co-sug" role="listbox"></div>');box=$('coSug');}
  const q=fold(inp.value.trim());if(q.length<2||!CO_IDX){box.innerHTML='';box.hidden=true;return;}
  const qd=inp.value.replace(/\D/g,''),L=CO_IDX.map(c=>{const n=fold(c.n);let sc=n.startsWith(q)?3:n.split(/[\s.,-]+/).some(w=>w.startsWith(q))?2:n.includes(q)?1:0;if(!sc&&qd.length>=4&&String(c.t).replace(/\D/g,'').startsWith(qd))sc=2;return {c,sc};}).filter(x=>x.sc).sort((a,b)=>b.sc-a.sc||(b.c.t?1:0)-(a.c.t?1:0)||a.c.n.localeCompare(b.c.n,'hu')).slice(0,8);
  S._coL=L.map(x=>x.c);
  if(!L.length){box.innerHTML='<p class="hint" style="margin:6px 10px">Nincs ilyen cég a saját adatainkban – az adószámmal töltsd be (NAV).</p>';box.hidden=false;return;}
  box.innerHTML=S._coL.map((c,i)=>`<button type="button" class="co-it" data-action="co-pick" data-i="${i}"><b>${esc(c.n)}</b><small>${esc([c.t?'Adószám: '+c.t:'',c.a].filter(Boolean).join(' · ')||c.s)}</small></button>`).join('');box.hidden=false;}
document.addEventListener('focusin',e=>{if(e.target.id==='m-client'&&$('mform')&&$('m-clientTax')){coLoad();}});   /* megnyitáskor / fókuszkor csak előtölt – a találatok gépeléskor jelennek meg (Ervin, 2026-11-30) */
document.addEventListener('input',e=>{if(e.target.id==='m-client'&&$('m-clientTax')){if(CO_IDX)coRender();else coLoad().then(coRender);}});
document.addEventListener('keydown',e=>{if(e.target.id==='m-client'&&e.key==='Escape'){const b=$('coSug');if(b&&!b.hidden){b.hidden=true;e.stopPropagation();}}},true);
document.addEventListener('mousedown',e=>{const b=$('coSug');if(b&&!b.hidden&&!e.target.closest('#coSug')&&e.target.id!=='m-client')b.hidden=true;});
function coPick(btn){const c=(S._coL||[])[Number(btn.dataset.i)];if(!c)return;const set=(id,v)=>{const x=$(id);if(x&&v)x.value=v;};set('m-client',c.n);
  const t=$('m-clientTax');if(t&&c.t){t.value=c.t;t._done=1;}set('m-clientAddress',c.a);const b=$('coSug');if(b)b.hidden=true;
  if(c.t&&!c.a&&typeof taxLookup==='function')taxLookup();   // ha csak adószám van, a címet a NAV-ból tölti be
  toast(c.t?'Cégadatok kitöltve':'Cégnév kitöltve – az adószám nincs meg, add meg vagy keresd a NAV-ban');}
/* ⌘/Ctrl+Enter a levél-előnézetben (szerkeszthető iframe) is elküldi / menti az ablakot – az iframe billentyűi nem jutnak ki maguktól (Ervin, 2026-12-04) */
document.addEventListener('load',e=>{const f=e.target;if(!f||f.tagName!=='IFRAME'||!f.closest||!f.closest('#modalRoot'))return;let d;try{d=f.contentDocument;}catch(_){return;}if(!d||d._cmdEnter)return;d._cmdEnter=1;
  d.addEventListener('keydown',ev=>{if(ev.key!=='Enter'||!(ev.metaKey||ev.ctrlKey)||ev.isComposing)return;ev.preventDefault();const fm=f.closest('form')||$('mform'),b=fm&&fm.querySelector('.mfoot button[type=submit]');if(b&&!b.disabled){try{f.blur();}catch(_){}if(fm.requestSubmit)fm.requestSubmit(b);else b.click();}});},true);

/* Mobilon gépelés közben (billentyűzet nyitva) az ablak ragadós alsó gombsora és a projekt Mentés-sávja eltűnik, hogy ne takarja a szöveget; a mezőből kilépve
   (vagy ha a billentyűzetet a mező elhagyása nélkül csukják be) visszajön. Az iframe-es levélszerkesztőkre (contenteditable) is vonatkozik. (Ervin, 2026-12-09) */
(function(){
  const mq=window.matchMedia&&window.matchMedia('(hover:none) and (pointer:coarse)'),vv=window.visualViewport,NOKB=/^(checkbox|radio|file|range|color|button|submit|reset|image|hidden|date|time|datetime-local|month|week)$/;
  let base=vv?vv.height:0,small=false;
  function edEl(el,depth){if(!el||depth>2)return null;
    if(el.tagName==='IFRAME'){try{const d=el.contentDocument;return d?edEl(d.activeElement,depth+1):null;}catch(_){return null;}}
    if(el.readOnly||el.disabled)return null;
    if(el.tagName==='TEXTAREA'||(el.tagName==='INPUT'&&!NOKB.test(el.type||''))||el.isContentEditable)return el;return null;}
  function typing(){const a=document.activeElement;if(!a||!edEl(a,0))return false;return !(a.closest&&a.closest('.mfoot,#saveBar'));}   /* az ablakok gombsora és a projekt Mentés-sávja is */
  function upd(){const on=!!(mq&&mq.matches)&&typing();let hide=on;
    if(on&&vv){if(vv.height<base-120)small=true;if(small)hide=vv.height<base-120;}   /* a billentyűzet már megjelent: annak csukása is visszahozza a gombokat */
    if(!on&&vv){small=false;base=vv.height;}
    document.documentElement.classList.toggle('kb-typing',hide);}
  function hook(f){try{const d=f.contentDocument;if(!d||d._kbHook)return;d._kbHook=1;d.addEventListener('focusin',()=>setTimeout(upd,0));d.addEventListener('focusout',()=>setTimeout(upd,60));}catch(_){}}
  document.addEventListener('focusin',e=>{if(e.target&&e.target.tagName==='IFRAME')hook(e.target);small=false;setTimeout(upd,0);});
  document.addEventListener('focusout',()=>setTimeout(upd,60));   /* mezőről mezőre lépve ne villanjon fel */
  window.addEventListener('blur',()=>setTimeout(()=>{const a=document.activeElement;if(a&&a.tagName==='IFRAME'){hook(a);small=false;}upd();},0));   /* az iframe-be lépés a szülőben csak ablak-blurként látszik */
  window.addEventListener('focus',()=>setTimeout(upd,0));
  if(vv)vv.addEventListener('resize',upd);
  window.addEventListener('orientationchange',()=>{base=0;small=false;setTimeout(()=>{if(vv)base=vv.height;upd();},400);});
  if(mq&&mq.addEventListener)mq.addEventListener('change',upd);
})();
/* Forgatás után (iPhone) a teljes képernyős ablak a régi magasságon ragadt: alatta előjött a lap, a görgetés furcsa lett (Ervin, 2026-12-13).
   Az ablak magassága mindig a mostani képernyőé (JS-ből mérve), forgatáskor és átméretezéskor újraszámolva, többször is (az iOS késve adja az új méretet). */
(function(){const fit=()=>{try{const h=window.innerHeight;document.documentElement.style.setProperty('--app-h',h+'px');const vv=window.visualViewport,kb=!!vv&&(Math.round(vv.offsetTop)>0||vv.height<h-100);
    /* (Ervin, 2026-12-17 – „lebegnek a gombok”): billentyűzet nélkül NEM írunk fix magasságot az ablakra – a CSS inset:0 mindig a mostani képernyőt tölti ki;
       a beragadt (pl. eszköztár- vagy billentyűzet-állapotban mért) magasság miatt a gombsor a képernyő alja fölött lebegett, alatta látszott a tartalom */
    if(!kb)document.querySelectorAll('#modalRoot .modal').forEach(m=>{m.style.height='';m.style.bottom='';m.style.top='';});
    if(document.querySelector('#modalRoot .modal')&&window.scrollY&&matchMedia('(pointer:coarse)').matches)window.scrollTo(window.scrollX,window.scrollY);}catch(e){}};
  const later=()=>{fit();[60,250,600,1200].forEach(t=>setTimeout(fit,t));};
  window.addEventListener('resize',later,{passive:true});window.addEventListener('orientationchange',later);
  try{if(window.visualViewport)visualViewport.addEventListener('resize',fit,{passive:true});}catch(e){}
  const start=()=>{const r=document.getElementById('modalRoot');if(r&&typeof MutationObserver==='function')new MutationObserver(fit).observe(r,{childList:true});fit();};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();})();
