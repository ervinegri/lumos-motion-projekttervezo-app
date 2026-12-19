/* Valódi értesítések (Web Push) – Ervin, 2026-11-30.
   Eszközönként kapcsolható be (a 🔔 csengő ablakában, és egyszer felajánljuk egy kis sávban). Bekapcsolás után minden levél, ami a csapat
   tagjának megy (ellenőrzésre küldés, jóváhagyás, javításkérés, hozzászólás, meghívó…), értesítésként is megjelenik a telefonon / gépen,
   a zárolt képernyőn is; koppintásra a megfelelő helyre visz. iPhone-on csak a kezdőképernyőre tett appban működik (az Apple szabálya). */
const PUSH={st:'?',key:null,busy:false};
const pushIOS=()=>/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const pushStandalone=()=>!!(navigator.standalone||(window.matchMedia&&matchMedia('(display-mode: standalone)').matches));
const pushSupported=()=>'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;
const pushU8=b=>{const s=atob(String(b).replace(/-/g,'+').replace(/_/g,'/')+'==='.slice((String(b).length+3)%4));return Uint8Array.from(s,c=>c.charCodeAt(0));};
const pushDev=()=>{try{let d=localStorage.getItem('lpm_push_dev');if(!d){d=(crypto.randomUUID?crypto.randomUUID():String(Date.now())+Math.random().toString(36).slice(2));localStorage.setItem('lpm_push_dev',d);}return d;}catch(e){return '';}};   /* eszközazonosító – egy eszköz egy értesítést kap */
async function pushReg(){if(!('serviceWorker' in navigator))return null;try{return await navigator.serviceWorker.register('/sw.js',{scope:'/'});}catch(e){return null;}}
async function pushSub(){try{const r=await navigator.serviceWorker.getRegistration('/');return r?await r.pushManager.getSubscription():null;}catch(e){return null;}}
async function pushRefresh(){
  if(!pushSupported())PUSH.st=pushIOS()&&!pushStandalone()?'install':'na';
  else if(Notification.permission==='denied')PUSH.st='denied';
  else PUSH.st=(await pushSub())?'on':'off';
  try{const pop=$('bellPop');if(pop&&!pop.hidden){const r=pop.querySelector('.push-row');if(r)r.outerHTML=pushRowHtml();}}catch(e){}
  pushNudge();return PUSH.st;}
async function pushKey(){if(PUSH.key)return PUSH.key;const r=await fetch('/api/push?op=key',{cache:'no-store'});const j=await r.json().catch(()=>({}));if(!r.ok||!j.key)throw new Error(j.message||'Az értesítés-szolgáltatás most nem érhető el.');PUSH.key=j.key;return j.key;}
async function pushOn(){if(PUSH.busy)return;PUSH.busy=true;
  try{if(!pushSupported()){toast(pushIOS()&&!pushStandalone()?'iPhone-on az értesítéshez az appot a kezdőképernyőről kell megnyitni (Safari → Megosztás → Főképernyőhöz adás).':'Ez a böngésző nem támogatja az értesítéseket.',true);return;}
    const perm=await Notification.requestPermission();
    if(perm!=='granted'){toast(perm==='denied'?'Az értesítéseket a telefon / böngésző beállításaiban tiltottad le – ott tudod engedélyezni.':'Nem engedélyezted az értesítéseket.',true);await pushRefresh();return;}
    const reg=await pushReg();if(!reg)throw new Error('Az értesítés-kezelő nem indult el.');await navigator.serviceWorker.ready;
    let sub=await reg.pushManager.getSubscription();if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:pushU8(await pushKey())});
    const r=await call('pushSub',{sub:sub.toJSON(),ua:navigator.userAgent,dev:pushDev()});
    toast('✅ Értesítések bekapcsolva ezen az eszközön'+(r&&r.devices>1?' ('+r.devices+' eszközöd kap értesítést)':'')+'.');try{localStorage.setItem('lpm_push_nudge','x');}catch(e){}
  }catch(e){handleErr(e);}finally{PUSH.busy=false;await pushRefresh();}}
async function pushOff(){if(PUSH.busy)return;PUSH.busy=true;
  try{const s=await pushSub();if(s){try{await call('pushUnsub',{endpoint:s.endpoint});}catch(e){}await s.unsubscribe();}toast('Értesítések kikapcsolva ezen az eszközön.');}
  catch(e){handleErr(e);}finally{PUSH.busy=false;await pushRefresh();}}
function pushRowHtml(){const st=PUSH.st;
  /* bekapcsolt állapotban nincs sáv a harangban (Ervin, 2026-12-01: „már nem kell ez a kikapcsolás rész”) */
  const body=st==='off'?`<span>📲 Kapj értesítést erre az eszközre is – a zárolt képernyőn is</span><button type="button" class="btn small primary" data-action="push-on">Bekapcsolás</button>`
    :st==='install'?`<span>📲 Értesítésekhez nyisd meg az appot a <b>kezdőképernyőről</b> (Safari → Megosztás → Főképernyőhöz adás)</span>`
    :st==='denied'?`<span>📲 Az értesítések le vannak tiltva – a telefon / böngésző beállításaiban engedélyezheted</span>`:'';
  return body?`<div class="push-row">${body}</div>`:'<div class="push-row" hidden></div>';}
/* egyszeri, kis felajánló sáv (eszközönként; ×-szel vagy bekapcsolással eltűnik) */
function pushNudge(){const old=document.getElementById('pushNudge');
  let show=PUSH.st==='off'&&!!(S&&S.me)&&!(S.me&&S.me.viewAs);try{if(localStorage.getItem('lpm_push_nudge'))show=false;}catch(e){}
  if(!show){if(old)old.remove();return;}if(old)return;
  const d=document.createElement('div');d.id='pushNudge';d.className='push-nudge';d.setAttribute('role','status');
  d.innerHTML='<span class="pn-t">📲 <b>Értesítések a telefonra</b><small>új videó, jóváhagyás, üzenet</small></span><button type="button" class="btn small primary" data-action="push-on">Bekapcsolás</button><button type="button" class="bt-x" data-action="push-nudge-x" aria-label="Most nem">×</button>';
  document.body.appendChild(d);}
Object.assign(ACT,{
  'push-on':()=>pushOn(),'push-off':()=>pushOff(),
  'push-test-video':async()=>{try{const r=await call('pushTest',{video:1});toast(r&&r.sent?'📲 Elküldve'+(r.video?': '+r.video+' · '+r.project:'')+' – zárd le a telefont, és koppints az értesítésre.':'Nem ment ki értesítés (nincs feliratkozott eszköz).',!(r&&r.sent));}catch(e){handleErr(e);}},
  'push-nudge-x':()=>{try{localStorage.setItem('lpm_push_nudge','x');}catch(e){}const d=document.getElementById('pushNudge');if(d)d.remove();}});
/* értesítésre koppintva (az app már nyitva van): a megfelelő helyre ugrunk */
/* Értesítésre koppintva a megfelelő oldal nyíljon (pl. Mai teendők → Értékesítés). Futó appnál újratöltés nélkül váltunk; ha az értesítés
   indította el az appot, a service worker eltárolja a címet, és indításkor innen vesszük – iOS-en az openWindow a címből a #részt elhagyhatja (2026-12-01). */
/* 2026-12-01 (Ervin: „nem hozza be a szóban forgó projektet”): a videós értesítés címe #p=projekt&v=videó – ezt a futó app útválasztója
   (csak #p= / #t=) nem ismerte, ezért a projektlistára esett. Most szétbontjuk: a projekt a címbe kerül, a videó a meglévő függő-videó úton nyílik meg;
   nyitott felugró ablakot előbb bezárunk (a beírt szöveg nem vész el – akkor maradunk), és ha az elem még nincs az adatokban, frissítünk. */
const PUSH_DIAG=(ev,d)=>{try{fetch('/api/push?op=diag',{method:'POST',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify(Object.assign({src:'app',js:'2026-12-10a',ev,href:location.href,loaded:!!((typeof S!=="undefined")&&S.loaded),me:!!((typeof S!=="undefined")&&S.me),pid:(typeof S!=="undefined")&&S.projectId||'',modal:!!document.querySelector('#modalRoot .mbox'),sa:!!navigator.standalone,vis:document.visibilityState},d||{}))}).catch(()=>{});}catch(_){}};   /* ideiglenes hibakeresés (iPhone-értesítés, 2026-12-01) */
function pushTarget(url){try{const u=new URL(url,location.href);if(u.origin!==location.origin)return null;const h=u.hash||'';
  let m=/^#p=([A-Za-z0-9-]{8,120})(?:&v=([^&#]{1,120}))?$/.exec(h);if(m){let v=m[2]||'';try{v=decodeURIComponent(v);}catch(_){}return {h:'#p='+m[1],pid:m[1],vid:v};}
  m=/^#g=([A-Za-z0-9_%.-]{4,300})$/.exec(h);if(m){let g=m[1];try{g=decodeURIComponent(g);}catch(_){}return {h:'#t=ertekesites',gid:g};}   /* új Google-értékelés: az értékelés (válaszablak) nyílik meg */
  m=/^#t=([a-z]+)$/.exec(h);return m?{h}:null;}catch(_){return null;}}
const pushReady=()=>!!((typeof S!=="undefined")&&S.me&&S.loaded);
function pushGo(url){const t=pushTarget(url);PUSH_DIAG('go',{url,t});if(!t)return;setTimeout(()=>{const b=document.querySelector('.vv-cm');PUSH_DIAG('result',{t,vv:b?b.dataset.vid:''});},6000);
  if(pushReady()){pushNav(t,0);return;}
  try{history.replaceState(null,'',location.pathname+location.search+t.h);}catch(_){}   /* még töltődik: az első megjelenés már a projekt lesz */
  let n=0;const w=()=>{if(pushReady())pushNav(t,0);else if(++n<400)setTimeout(w,250);};setTimeout(w,250);}   /* bejelentkezésre is vár (max. ~100 mp) */
function pushNav(t,tries){
  if(t.gid){if(document.querySelector('#modalRoot .mbox')){if(tries>=3)return;try{mdHistBack();}catch(_){try{closeModal();}catch(e){}}setTimeout(()=>pushNav(t,tries+1),450);return;}
    if((location.hash||'')!==t.h||S.projectId){S.projectId=null;try{history.pushState(null,'',location.pathname+location.search+t.h);}catch(_){}dispatchEvent(new PopStateEvent('popstate'));}
    let n=0;const go=()=>{const r=(S.gbp&&S.gbp.reviews||[]).find(x=>x.id===t.gid);if(r){ACT['gbp-reply']({dataset:{id:t.gid}});return;}
      if(n===0||(n===12&&!S._gbpL)){S._gbpL=0;try{gbpLoad(n>0,true);}catch(_){}}   /* friss lista (az új értékelés még nincs benne): előbb a tárolt, majd behúzással */
      if(++n<60)setTimeout(go,500);else{try{ACT['gbp-open']();}catch(_){}}};go();return;}
  if(t.vid){const box=document.querySelector('.vv-cm');if(box&&box.dataset.vid===t.vid)return;}   /* ez a videó már nyitva van */
  if(document.querySelector('#modalRoot .mbox')){if(tries>=3)return;try{mdHistBack();}catch(_){try{closeModal();}catch(e){}}setTimeout(()=>pushNav(t,tries+1),450);return;}
  const p=t.pid?projFromHash(t.pid):null;
  PUSH_DIAG('nav',{t,tries,found:!!p,hasVid:!!(p&&t.vid&&(p.videos||[]).some(x=>x.id===t.vid)),nproj:(S.projects||[]).length});
  if((location.hash||'')!==t.h||(p&&S.projectId!==p.id)||(!t.pid&&S.projectId)){
    try{history.pushState(null,'',location.pathname+location.search+t.h);}catch(_){}dispatchEvent(new PopStateEvent('popstate'));}
  if(t.vid){S._vvPend={o:{pid:p?p.id:t.pid,vid:t.vid,raw:t.pid},until:Date.now()+120000};
    if(!p||!(p.videos||[]).some(x=>x.id===t.vid)){try{load(true);}catch(_){}}else{try{vvPendCheck();}catch(_){}}}   /* új videó: friss adat kell – a betöltés végén magától megnyílik */
  else if(t.pid&&!p){let n=0;const r=()=>{const q=projFromHash(t.pid);if(q){if(S.projectId!==q.id){try{history.pushState(null,'',location.pathname+location.search+t.h);}catch(_){}dispatchEvent(new PopStateEvent('popstate'));}return;}if(++n<40)setTimeout(r,500);};try{load(true);}catch(_){}setTimeout(r,800);}}   /* új projekt (pl. most kaptál meghívót) */
if('serviceWorker' in navigator){navigator.serviceWorker.addEventListener('message',e=>{const m=e.data||{};if(m.type!=='push-open'||!m.url)return;PUSH_DIAG('msg',{url:m.url});try{caches.open('lpm-open').then(c=>c.delete('/__open'));}catch(_){}pushGo(m.url);});
  try{navigator.serviceWorker.startMessages();}catch(_){}}   /* addEventListener mellett a böngésző (iOS) e nélkül visszatarthatja a service worker üzeneteit */
const pushPending=async()=>{try{if(!('caches' in window))return;const c=await caches.open('lpm-open'),r=await c.match('/__open');if(!r){await pushLast(c);return;}await c.delete('/__open');try{await c.delete('/__last');}catch(_){}const j=await r.json();PUSH_DIAG('pending',{url:j&&j.url,age:Date.now()-((j&&j.at)||0)});
  if(j&&j.url&&Date.now()-(j.at||0)<120000){pushGo(j.url);}}catch(_){}};
/* Tartalék (2026-12-10, Ervin: „bejött a mai teendők értesítő, ráérintek, és a projektlistát tölti be”): iOS-en a nem futó appnál a koppintás
   eseménye néha nem fut le, így a service worker nem adja át a címet. Ilyenkor az értesítés megérkezésekor eltett címet használjuk – de csak ha
   az app 15 percen belül nyílik meg, és az értesítés már nincs az értesítési központban (rákoppintottak); ha még ott van, az ikonról nyitották, maradunk. */
async function pushLast(c){const r=await c.match('/__last');if(!r)return;const j=await r.json().catch(()=>null);
  if(!j||!j.url||Date.now()-(j.at||0)>900000){await c.delete('/__last');return;}
  let still=false,known=false;try{const reg=await navigator.serviceWorker.getRegistration('/');if(reg&&reg.getNotifications){known=true;still=(await reg.getNotifications()).some(n=>n.tag===j.tag);}}catch(_){}
  PUSH_DIAG('last',{url:j.url,age:Date.now()-(j.at||0),still,known});
  if(!known||still)return;
  await c.delete('/__last');pushGo(j.url);}
pushPending();document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')setTimeout(pushPending,150);});
/* induláskor: ha már engedélyezve van, a kezelő regisztrálva marad; az állapot kiderül (a csengő ablakához és a felajánláshoz) */
setTimeout(async()=>{if(pushSupported()&&Notification.permission==='granted'){await pushReg();const sb=await pushSub();if(sb&&S&&S.me&&!S.me.viewAs){try{if(sessionStorage.getItem('lpm_push_sync')!==sb.endpoint){await call('pushSub',{sub:sb.toJSON(),ua:navigator.userAgent,dev:pushDev(),quiet:1});sessionStorage.setItem('lpm_push_sync',sb.endpoint);}}catch(e){}}}pushRefresh();try{if(navigator.clearAppBadge)navigator.clearAppBadge();}catch(e){}},2500);

/* ===== Értesítési beállítások – kategória × csatorna (mint a HubSpotban) – Ervin, 2026-11-30 =====
   Sorok: miről szól az értesítés; oszlopok: 📧 E-mail · 📲 Telefon · 🔔 Az appban (csengő). Mindenki a sajátját állítja (az e-mail-címéhez kötve). */
const NTF_ROWS=[
  {g:'Beosztás',k:'assign',l:'👥 Meghívó és beosztás',d:'Meghívás, előfoglalás, beosztás változása, lemondás.',who:'crew',ch:'mpa'},
  {g:'Beosztás',k:'eqlist',l:'🎒 Eszközlista',d:'Milyen eszköz lesz nálad egy forgatáson.',who:'crew',ch:'mpa'},
  {g:'Beosztás',k:'timeoff',l:'🚫 Foglalt',d:'Egy munkatárs beírta (vagy módosította), mikor foglalt (szabadság, más munka…) – benne, ha arra az időre már be van osztva.',who:'mgr',ch:'mpa'},
  {g:'Beosztás',k:'crewResp',l:'🙋 Szakember válasza',d:'Vállalta, visszamondta, a naptárban jelzett, lejár az előfoglalás.',who:'mgr',ch:'mpa'},
  {g:'Videók',k:'rev',l:'🔍 Belső ellenőrzésre vár',d:'Egy vágó ellenőrzésre küldött egy videót vagy fotókat.',who:'mgr',ch:'mpa'},
  {g:'Videók',k:'cliDec',l:'⭐ Az ügyfél döntött',d:'Az ügyfél jóváhagyta a videót, vagy javítást kért.',who:'mgr',ch:'mpa'},
  {g:'Videók',k:'vidAct',l:'🎬 Videók útja',d:'Egy kolléga vagy az ügyfél jóváhagyta, ellenőrzésre küldte, visszadobta, javítást kért vagy elküldte az ügyfélnek egy videót.',who:'admin',ch:'mpa'},
  {g:'Videók',k:'quote',l:'💰 Fizetős javítás',d:'3. javítási kör kérése, árajánlat elfogadása vagy elutasítása.',who:'mgr',ch:'mpa'},
  {g:'Videók',k:'vidMod',l:'✎ Javítást kértek',d:'Javítást kértek a videódon.',who:'cut',ch:'mpa'},
  {g:'Videók',k:'vidOk',l:'✅ Videó jóváhagyva',d:'Jóváhagyták a videódat.',who:'cut',ch:'mpa'},
  {g:'Videók',k:'vidSent',l:'📤 Továbbküldve az ügyfélnek',d:'A videódat elküldték az ügyfélnek jóváhagyásra.',who:'cut',ch:'mpa'},
  {g:'Videók',k:'vidCm',l:'💬 Hozzászólás',d:'Valaki hozzászólt egy videóhoz.',who:'cut,mgr',ch:'mpa'},
  {g:'Videók',k:'vidIns',l:'📝 Instrukció',d:'Új utómunka- vagy stáb-instrukció, hozzászólás az instrukcióhoz.',who:'crew,mgr',ch:'mpa'},
  {g:'Pénzügy',k:'penalty',l:'➖ Díjcsökkentés',d:'Ha csökken a díjad egy projekten.',who:'crew',ch:'mpa'},
  {g:'Pénzügy',k:'salePay',l:'💰 Kifizetés érkezett',d:'Az ügyfeled fizetett (díjbekérő, előleg, teljes összeg), ill. átadtuk a projektet.',who:'sales',ch:'mpa'},
  {g:'Pénzügy',k:'payIn',l:'💰 Beérkezett kifizetés',d:'Kifizették egy projekt díjbekérőjét, előlegét vagy a teljes összeget.',who:'admin',ch:'mpa'},
  {g:'Értékesítés',k:'dealNext',l:'📅 Mai teendők',d:'Reggeli összefoglaló a mai és lejárt teendőidről.',who:'sales,admin',ch:'mpa'},
  {g:'Értékesítés',k:'gReview',l:'⭐ Új Google-értékelés',d:'Új értékelés a Google-profilon.',who:'admin',ch:'mpa'}];
const ntfOn=(k,ch)=>{const p=S.myNtf&&S.myNtf[k];return !(p&&p[ch]===false);};
const ntfA=k=>ntfOn(k,'a');
function ntfWho(){const r=S.me&&S.me.role,cut=typeof crewIsCutter==='function'&&!isSales()&&crewIsCutter();const w=new Set();
  if(isSales())w.add('sales');else if(isAdmin()){w.add('admin');w.add('mgr');}else if(r==='editor')w.add('mgr');else{w.add('crew');if(cut)w.add('cut');}
  if(S.me&&S.me.crewId&&!isSales())w.add('crew');return w;}
async function ntfLoad(){if(S._ntfL)return;S._ntfL=1;try{const r=await call('ntfMine',{});S.myNtf=r.prefs||{};S.ntfFeed=r.feed||[];if(r.notify)S.myNotify=r.notify;}catch(e){S._ntfL=0;}if(S.tab==='ertesitesek'||S.tab==='beallitasok')render();try{bellRender();}catch(e){}}
function ntfPanel(){if(!S.myNtf){ntfLoad();return '<div class="panel ntf-panel"><h3>🔔 Értesítések</h3>'+skelHtml('rows')+'</div>';}
  const W=ntfWho(),pv=!!(S.me&&S.me.viewAs),rows=NTF_ROWS.filter(r=>r.who.split(',').some(x=>W.has(x)));
  const cell=(r,ch)=>r.ch.indexOf(ch)<0?'<td class="ntf-na" title="Ehhez nincs ilyen értesítés">—</td>':`<td><label class="ntf-sw"><input type="checkbox" data-ntf="${r.k}|${ch}"${ntfOn(r.k,ch)?' checked':''}${pv?' disabled':''} aria-label="${esc(r.l.replace(/^\S+\s/,''))} – ${ch==='m'?'e-mail':ch==='p'?'telefon':'az appban'}"><i></i></label></td>`;
  let g='';const body=rows.map(r=>{const h=r.g!==g?(g=r.g,`<tr class="ntf-g"><th colspan="4">${esc(r.g)}</th></tr>`):'';return h+`<tr><td class="ntf-l"><b>${esc(r.l)}</b><small>${esc(r.d)}</small></td>${cell(r,'m')}${cell(r,'p')}${cell(r,'a')}</tr>`;}).join('');
  const st=PUSH.st;const pnote=st==='on'?'<span class="ntf-ok">✓ ezen az eszközön bekapcsolva</span>':st==='off'?'<button type="button" class="btn small primary" data-action="push-on">Bekapcsolás ezen az eszközön</button>':st==='install'?'<span class="muted">iPhone-on a kezdőképernyőről megnyitva</span>':st==='denied'?'<span class="muted">a telefon beállításaiban letiltva</span>':'';
  return `<div class="panel ntf-panel ntf-matrix"><h3>🔔 Értesítések</h3><p class="hint">Állítsd be, miről és hogyan kapj értesítést. 📲 Telefon: a zárolt képernyőn is megjelenik – eszközönként kell bekapcsolni. ${pnote}</p>
    <div class="tbl-wrap"><table class="ntf-tbl"><thead><tr><th></th><th>📧<span> E-mail</span></th><th>📲<span> Telefon</span></th><th>🔔<span> Az appban</span></th></tr></thead><tbody>${body}
    </tbody></table></div>
    <label class="ntf-row ntf-toast"><span class="ntf-tx"><b>🔔 Felugró ablak az appban</b><small>Új értesítésnél felugró ablak a jobb felső sarokban (ha a 🔔 oszlopban be van kapcsolva).</small></span><span class="ntf-sw"><input type="checkbox" data-ntf="toast|a"${ntfOn('toast','a')?' checked':''}${pv?' disabled':''}><i></i></span></label>${pv?'<p class="hint">👁 Előnézet – a kapcsolókat csak a felhasználó maga állíthatja át.</p>':''}${!pv&&isAdmin()&&PUSH.st==='on'?'<div class="btns" style="margin-top:10px"><button type="button" class="btn small ghost" data-action="push-test-video">📲 Próbaértesítés egy videóra (koppintás próbája)</button></div>':''}</div>`;}
document.addEventListener('change',async e=>{const t=e.target;if(!t||!t.dataset||!t.dataset.ntf)return;const [k,ch]=t.dataset.ntf.split('|'),on=t.checked;
  S.myNtf=S.myNtf||{};S.myNtf[k]=Object.assign({},S.myNtf[k]||{});if(on)delete S.myNtf[k][ch];else S.myNtf[k][ch]=false;
  try{const r=await call('ntfMine',{key:k,ch,on});S.myNtf=r.prefs||S.myNtf;if(r.notify)S.myNotify=r.notify;toast(on?'Bekapcsolva':'Kikapcsolva');try{bellRender();}catch(_){}}
  catch(err){t.checked=!on;if(on)S.myNtf[k][ch]=false;else delete S.myNtf[k][ch];handleErr(err);}});
setTimeout(()=>{if(S&&S.me)ntfLoad();},3500);

/* 🔔 a szerveren gyűlő csengő-tételek (beosztás, ügyfél döntése, hozzászólás, instrukció…) – a beállításod szerint */
const NTF_IC={vidAct:'🎬',timeoff:'🚫',assign:'👥',eqlist:'🎒',crewResp:'🙋',cliDec:'⭐',quote:'💰',vidMod:'✎',vidCm:'💬',vidIns:'📝',penalty:'➖',dealNext:'📅'};
/* „Belső ellenőrzésre küldve” (Videók útja) ugyanaz, mint a „🔍 Ellenőrzésre vár” tétel – akinél az látszik, ott nem jelenik meg még egyszer (Ervin, 2026-12-19) */
const bellRvDup=x=>x&&x.k==='vidAct'&&/Belső ellenőrzésre küldve/.test(String(x.t||''))&&typeof crewBell==='function'&&!crewBell()&&!salesBell()&&!ro()&&!isSales()&&(isAdmin()||(S.me&&S.me.role==='editor'))&&ntfA('rev');
function bellFeed(){if(!S.me||S.me.viewAs)return [];return (S.ntfFeed||[]).filter(x=>ntfA(x.k)&&!bellRvDup(x)).map(x=>({f:x,at:String(x.at||''),key:'nf|'+x.id}));}
/* egy kalap alá (Ervin, 2026-12-17): a módosítás- és javításkérés egy fajta (piros), a jóváhagyás egy fajta (zöld) – akárki kérte/hagyta jóvá */
function bellGrp(f){const t=String(f.t||'');if(f.k==='vidMod'||((f.k==='cliDec'||f.k==='vidAct')&&/Módosítást kér|módosítást kér|fizetős javítás|Visszadobva|javítás kell/i.test(t)))return {c:'g-fix',l:'✎ Javítást kértek'};
  if((f.k==='cliDec'||f.k==='vidAct')&&/jóváhagy(ta|va)|✓/i.test(t)&&!/Kivéve/.test(t))return {c:'g-ok',l:'✅ Jóváhagyva'};return null;}
function bellFeedHtml(x){const f=x.f,G=bellGrp(f),kl=G?G.l.replace(/^\S+\s/,''):(NTF_ROWS.find(r=>r.k===f.k)||{l:''}).l.replace(/^\S+\s/,''),dup=kl&&String(f.t||'').replace(/^\W+/u,'').trim().toLowerCase().startsWith(kl.toLowerCase());   /* ha a cím már kimondja a fajtát (pl. „📅 Mai teendők – …”), a címke nem kell kétszer (2026-12-15) */
  return `<button type="button" class="bell-it k-${esc(f.k||'')}${G?' '+G.c:''}" data-action="bell-feed" data-u="${esc(f.u||'')}">${dup?'':`<span class="bell-k">${G?G.l.split(' ')[0]:(NTF_IC[f.k]||'🔔')} ${esc(kl)}</span>`}<b>${esc(f.k==='vidAct'?String(f.t||'').replace(/^🎬\s*/u,''):f.t)}</b><small>${esc(String(f.at).slice(5,16).replace('-','.').replace('T',' '))}</small></button>`;}
ACT['bell-feed']=b=>{const pop=$('bellPop');if(pop)pop.hidden=true;try{pushGo(b.dataset.u||'/');}catch(e){}};   /* ugyanaz az út, mint a telefonos értesítésnél: projekt + videó (a „#p=…&v=…” címet a régi HASH_P nem ismerte fel – Ervin, 2026-12-09) */
async function ntfFeedPoll(){if(!S||!S.me||S.me.viewAs||document.hidden)return;try{const r=await call('ntfMine',{});S.myNtf=r.prefs||S.myNtf;S.ntfFeed=r.feed||[];bellRender();}catch(e){}}
setInterval(ntfFeedPoll,120000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)ntfFeedPoll();});
