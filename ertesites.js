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
  const body=st==='on'?`<span>📲 <b>Értesítések bekapcsolva</b> ezen az eszközön</span><span class="push-btns"><button type="button" class="btn small ghost" data-action="push-test">Próba</button><button type="button" class="btn small ghost" data-action="push-off">Kikapcsolás</button></span>`
    :st==='off'?`<span>📲 Kapj értesítést erre az eszközre is – a zárolt képernyőn is</span><button type="button" class="btn small primary" data-action="push-on">Bekapcsolás</button>`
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
  'push-test':async b=>{if(b)b.disabled=true;try{const r=await call('pushTest',{});toast(r&&r.sent?'🔔 Próbaértesítés elküldve – pár másodpercen belül megérkezik.':'Nincs olyan eszközöd, ahol be vannak kapcsolva az értesítések.',!(r&&r.sent));}catch(e){handleErr(e);}finally{if(b)b.disabled=false;}},
  'push-nudge-x':()=>{try{localStorage.setItem('lpm_push_nudge','x');}catch(e){}const d=document.getElementById('pushNudge');if(d)d.remove();}});
/* értesítésre koppintva (az app már nyitva van): a megfelelő helyre ugrunk */
if('serviceWorker' in navigator)navigator.serviceWorker.addEventListener('message',e=>{const m=e.data||{};if(m.type!=='push-open'||!m.url)return;try{const u=new URL(m.url,location.href);if(u.origin!==location.origin)return;if(u.hash&&u.hash!==location.hash){history.replaceState(null,'',u.pathname+u.search+u.hash);location.reload();}}catch(_){}});
/* induláskor: ha már engedélyezve van, a kezelő regisztrálva marad; az állapot kiderül (a csengő ablakához és a felajánláshoz) */
setTimeout(async()=>{if(pushSupported()&&Notification.permission==='granted'){await pushReg();const sb=await pushSub();if(sb&&S&&S.me&&!S.me.viewAs){try{if(sessionStorage.getItem('lpm_push_sync')!==sb.endpoint){await call('pushSub',{sub:sb.toJSON(),ua:navigator.userAgent,dev:pushDev(),quiet:1});sessionStorage.setItem('lpm_push_sync',sb.endpoint);}}catch(e){}}}pushRefresh();try{if(navigator.clearAppBadge)navigator.clearAppBadge();}catch(e){}},2500);
