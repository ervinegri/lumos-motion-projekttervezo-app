'use strict';
/* Közvetlen pCloud-feltöltés (Ervin, 2026-12-01): a vágó az Belső átnézésre küldés / linkcsere ablakba húzza a videót,
   a fájl a böngészőből egyenesen a céges pCloud projektmappájába megy (egyszer használható feltöltőlinkkel – a céges
   hozzáférés a háttérben marad), az app szabályos névre nevezi, megosztó linket készít, és beírja a link mezőbe.
   A régi út (a link kézi beillesztése) tartaléknak megmarad. Háttér: apps-script/src/77_pcloud.gs. */

/* ---- OAuth-visszatérés: a pCloud jóváhagyó oldala ide irányít vissza (?code=…&state=pc…&hostname=…).
   Az eredményt a böngésző tárolójába tesszük: a megnyitó ablak (Beállítások) a „storage” eseményből befejezi;
   ha nincs megnyitó ablak (pl. a felugró ablakot letiltották), az app indulás után maga fejezi be. ---- */
(function pcCallback(){try{const q=new URLSearchParams(location.search),st=q.get('state')||'';if(!/^pc[0-9a-f]{32}$/.test(st))return;
  const r={state:st,code:q.get('code')||'',hostname:q.get('hostname')||'',err:q.get('error')||'',at:Date.now()};
  try{localStorage.setItem('lpm_pc_cb',JSON.stringify(r));}catch(e){}
  history.replaceState(null,'',location.pathname+location.hash);
  if(window.opener&&!window.opener.closed){document.documentElement.classList.add('pc-cb');setTimeout(()=>{try{window.close();}catch(e){}},300);}
}catch(e){}})();
async function pcCbFinish(){let r=null;try{r=JSON.parse(localStorage.getItem('lpm_pc_cb')||'null');}catch(e){}if(!r||!isAdmin())return;
  try{localStorage.removeItem('lpm_pc_cb');}catch(e){}if(Date.now()-r.at>30*60*1000)return;
  if(r.err||!r.code){toast('A pCloud-jóváhagyás megszakadt'+(r.err?' ('+r.err+')':'')+' – próbáld újra az „Összekapcsolás” gombbal.',true);return;}
  try{S.pcloud=await call('pcloudAuthDone',{state:r.state,code:r.code,hostname:r.hostname});S.pcloudOn=!!(S.pcloud.on&&S.pcloud.upOn);render(true);toast(S.pcloud.upOn?'✓ pCloud összekapcsolva – a vágók mostantól közvetlenül feltölthetnek':'✓ pCloud összekapcsolva'+(S.pcloud.email?' ('+S.pcloud.email+')':'')+' – most jön a 2. lépés: a feltöltő alkalmazás');}
  catch(e){handleErr(e);}}
addEventListener('storage',e=>{if(e.key==='lpm_pc_cb'&&e.newValue)pcCbFinish();});

/* ---- Beállítások → pCloud (csak ügyvezető) ---- */
const pcGB=b=>(Number(b||0)/1073741824).toLocaleString('hu-HU',{maximumFractionDigits:1})+' GB';
function pcloudPanel(){if(!isAdmin()||!S.pcloud)return '';const g=S.pcloud;
  if(g.on&&!S._pcQ){S._pcQ=1;setTimeout(async()=>{try{const r=await call('pcloudStatus');if(r){S.pcloud=r;S.pcloudOn=!!(r.on&&r.upOn);render(true);}}catch(e){}},50);}   /* friss tárhely-adat megnyitáskor (egyszer) */
  const head=`<h3>☁️ pCloud – közvetlen videófeltöltés</h3>`;
  const redir=`<code>${esc(g.redirect||'https://projekttervezo.lumosmotion.hu/')}</code>`;
  let hint,body;
  if(!g.app){hint=`Kikapcsolva. A vágók így a videót a Belső átnézésre küldés ablakba húzhatják, és az app maga tölti fel a céges pCloudra, nevezi el szabályosan, és írja be a linket.<br>
      1. Lépj be a céges pCloud-fiókkal a <a href="https://docs.pcloud.com/my_apps/" target="_blank" rel="noopener">docs.pcloud.com → My Apps</a> oldalon, és hozz létre egy alkalmazást (teljes fiókhozzáféréssel). Redirect URI: ${redir}<br>
      2. Az alkalmazás <b>Client ID</b> és <b>Client secret</b> értékét másold be ide, majd kattints az „Összekapcsolás” gombra.`;
    body=`<div class="btns pc-app"><input class="inp" id="pc-cid" autocomplete="off" spellcheck="false" placeholder="Client ID" maxlength="80"><input class="inp" id="pc-sec" type="password" autocomplete="new-password" spellcheck="false" placeholder="Client secret" maxlength="200"><button type="button" class="btn primary small" data-action="pc-app-save">Mentés</button></div>`;}
  else if(!g.on){hint=`Az alkalmazás adatai mentve (Client ID: <code>${esc(g.cid)}</code>). Utolsó lépés: kattints az „Összekapcsolás” gombra, és a megnyíló pCloud-oldalon (a céges fiókkal belépve) engedélyezd a hozzáférést.`;
    body=`<div class="btns"><button type="button" class="btn primary small" data-action="pc-connect">🔗 Összekapcsolás a pCloud-dal</button><button type="button" class="btn ghost small" data-action="pc-app-reset">Client ID / secret cseréje</button></div>`;}
  else{const q='';
    hint=`${g.ok===false?`<span class="pc-err">⚠️ ${esc(g.err||'A kapcsolat nem működik.')}</span><br>`:'✓ Bekapcsolva'} – fiók: <b>${esc(g.email||'?')}</b> (${g.eu?'EU':'US'} szerver)${q}${g.at?` · összekapcsolta: ${esc(g.by||'')}, ${esc(fmtShort(String(g.at).slice(0,10)))}`:''}.<br>
      A videók helye: <code>${esc(g.root)}/&lt;év&gt;/&lt;hónapnap&gt;_&lt;projekt&gt;/&lt;videó&gt;/</code> (pl. <code>${esc(g.root)}/2026/1202_una_terra/short_1/</code>), a fájlnév a videó nevéből készül (pl. <code>short_1.mp4</code>, javításnál <code>short_1_v2.mp4</code>).${g.rootWeb?` <a href="${esc(g.rootWeb)}" target="_blank" rel="noopener">📂 A mappa megnyitása a pCloudban</a>`:''}`;
    body=`${pcQuotaBox(g)}${pcUpAppBox(g)}<div class="btns"><button type="button" class="btn ghost small" data-action="pc-check">Kapcsolat ellenőrzése</button><button type="button" class="btn ghost small" data-action="pc-disconnect">Kapcsolat bontása</button></div>`;}
  return `<div class="panel dwd-panel pc-panel"><div class="mp-head"><div class="grow">${head}<p class="hint">${hint}</p></div></div><div class="dwd-body">${body}</div></div>`;}
/* tárhely-kijelző: sáv a foglalt részről, jelölő a 90%-os figyelmeztetési határnál (Ervin, 2026-12-02) */
/* 2. lépés: a feltöltő alkalmazás (csak saját mappához hozzáférő) – a pCloud a feltöltőlinket OAuth-tal nem engedi, ezért ezzel tölt fel a böngésző */
function pcUpAppBox(g){const redir=`<code>${esc(g.redirect||'https://projekttervezo.lumosmotion.hu/')}</code>`;
  if(g.upOn)return `<p class="hint pc-up-ok">✓ Feltöltő alkalmazás összekapcsolva – a vágók közvetlenül feltölthetnek. <button type="button" class="linkbtn" data-action="pc-up-reset">csere</button></p>`;
  if(g.upApp)return `<div class="pc-up-box"><p class="hint"><b>2. lépés – feltöltő alkalmazás:</b> az adatok mentve (Client ID: <code>${esc(g.upCid)}</code>). Kattints az összekapcsolásra, és a pCloud-oldalon engedélyezd.</p><div class="btns"><button type="button" class="btn primary small" data-action="pc-connect" data-kind="up">🔗 Feltöltő alkalmazás összekapcsolása</button><button type="button" class="btn ghost small" data-action="pc-up-reset">Client ID / secret cseréje</button></div></div>`;
  return `<div class="pc-up-box"><p class="hint"><b>2. lépés – feltöltő alkalmazás.</b> A pCloud a vágók közvetlen feltöltését csak egy külön, korlátozott alkalmazással engedi:<br>
    1. A <a href="https://docs.pcloud.com/my_apps/" target="_blank" rel="noopener">My Apps</a> oldalon hozz létre egy <b>új</b> alkalmazást (pl. „Lumos Motion Feltöltő”), <b>Access: Private app folder</b> hozzáféréssel. Redirect URI: ${redir}<br>
    2. Másold be ide a Client ID-t és a Client secretet, majd kapcsold össze.</p>
    <div class="btns pc-app"><input class="inp" id="pc-ucid" autocomplete="off" spellcheck="false" placeholder="Client ID" maxlength="80"><input class="inp" id="pc-usec" type="password" autocomplete="new-password" spellcheck="false" placeholder="Client secret" maxlength="200"><button type="button" class="btn primary small" data-action="pc-up-save">Mentés</button></div></div>`;}
ACT['pc-up-save']=b=>{const cid=(($('pc-ucid')||{}).value||'').trim(),sec=(($('pc-usec')||{}).value||'').trim();if(!cid||!sec){toast('Másold be a Client ID-t és a Client secretet is.',true);return;}pcSet({upCid:cid,upSecret:sec},b,'✓ Mentve – most kattints a „Feltöltő alkalmazás összekapcsolása” gombra');};
ACT['pc-up-reset']=()=>{S.pcloud=Object.assign({},S.pcloud,{upApp:false,upOn:false});render(true);};
const PC_WARN_PCT=90;   /* a teljes tárhely 90%-ánál figyelmeztetünk (Ervin, 2026-12-02) */
function pcQuotaBox(g){if(!g.quota)return '<p class="hint pc-q-none">A tárhely adatai a „Kapcsolat ellenőrzése” gombbal tölthetők be.</p>';
  const GB=1073741824,used=Number(g.used||0)/GB,tot=Number(g.quota||0)/GB,free=Math.max(0,tot-used),pct=tot?used/tot*100:0,warnGB=tot*PC_WARN_PCT/100,
    lvl=pct>=PC_WARN_PCT?'bad':pct>=PC_WARN_PCT-5?'warn':'ok',tb=x=>(x/1024).toLocaleString('hu-HU',{maximumFractionDigits:2})+' TB',left=Math.max(0,warnGB-used);
  return `<div class="pc-q pc-q-${lvl}"><div class="pc-q-top"><div><div class="pc-q-big">${tb(used)}<span> / ${tb(tot)}</span></div><div class="pc-q-sub">foglalt a céges pCloudon</div></div><div class="pc-q-pct">${pct.toLocaleString('hu-HU',{maximumFractionDigits:1})}%</div></div>
    <div class="pc-q-bar" role="meter" aria-valuemin="0" aria-valuemax="${Math.round(tot)}" aria-valuenow="${Math.round(used)}" aria-label="Foglalt tárhely"><i style="width:${Math.min(100,pct).toFixed(2)}%"></i><b class="pc-q-mark" style="left:${PC_WARN_PCT}%" data-tip="Figyelmeztetési határ: ${PC_WARN_PCT}%"></b></div>
    <div class="pc-q-leg"><span><i class="u"></i>Foglalt: ${tb(used)}</span><span><i class="f"></i>Szabad: ${tb(free)}</span></div>
    ${lvl==='bad'?`<p class="pc-q-msg">⚠️ A tárhely ${PC_WARN_PCT}%-a foglalt – már csak ${tb(free)} szabad. Érdemes régi projekteket archiválni vagy bővíteni a tárhelyet.</p>`:lvl==='warn'?`<p class="pc-q-msg">Közelít a ${PC_WARN_PCT}%-os határhoz – még ${tb(left)} van addig.</p>`:`<p class="pc-q-note">A ${PC_WARN_PCT}%-os határig még ${tb(left)} van. Ha eléri, a termelési vezető és az ügyvezető e-mailt kap.</p>`}</div>`;}
async function pcSet(arg,b,ok){if(b)b.disabled=true;try{S.pcloud=await call('pcloudSet',arg);S.pcloudOn=!!(S.pcloud.on&&S.pcloud.upOn);render(true);if(ok)toast(ok);}catch(e){handleErr(e);}finally{if(b)b.disabled=false;}}
ACT['pc-app-save']=b=>{const cid=(($('pc-cid')||{}).value||'').trim(),sec=(($('pc-sec')||{}).value||'').trim();if(!cid||!sec){toast('Másold be a Client ID-t és a Client secretet is.',true);return;}pcSet({cid,secret:sec},b,'✓ Mentve – most kattints az „Összekapcsolás” gombra');};
ACT['pc-app-reset']=()=>{S.pcloud=Object.assign({},S.pcloud,{app:false});render(true);};
ACT['pc-check']=async b=>{b.disabled=true;try{S.pcloud=await call('pcloudStatus',{full:true});render(true);toast(S.pcloud.ok===false?S.pcloud.err:'✓ A pCloud-kapcsolat működik',S.pcloud.ok===false);}catch(e){handleErr(e);}finally{b.disabled=false;}};
ACT['pc-disconnect']=()=>confirmLayer('Kapcsolat bontása','<p style="margin:0 16px">A vágók ezután nem tudnak közvetlenül feltölteni (a link kézi beillesztése továbbra is működik). Később újra összekapcsolhatod.</p>','Bontás',(b,layer)=>{layer.remove();pcSet({disconnect:true},null,'pCloud-kapcsolat bontva');});
ACT['pc-connect']=async b=>{const w=window.open('about:blank','pcloud_auth','width=560,height=720');b.disabled=true;
  try{const r=await call('pcloudAuthUrl',{kind:b.dataset.kind||''});if(w&&!w.closed)w.location.href=r.url;else location.href=r.url;toast('Engedélyezd a hozzáférést a pCloud ablakában – utána ez az oldal magától frissül.');}
  catch(e){if(w)try{w.close();}catch(_){}handleErr(e);}finally{b.disabled=false;}};

/* ---- Feltöltés ---- */
const PCUP={};   // pid|vid → {st:'up'|'fin'|'done'|'err', pct, loaded, total, t0, name, link, msg, xhr, up}
const pcKey=(pid,vid)=>pid+'|'+vid;
const pcMB=b=>(Number(b||0)/1048576).toLocaleString('hu-HU',{maximumFractionDigits:Number(b)>1073741824?0:1})+' MB';
const pcDur=s=>{s=Math.max(0,Math.round(s));return s<60?s+' mp':s<3600?Math.round(s/60)+' perc':Math.floor(s/3600)+' óra '+Math.round(s%3600/60)+' perc';};
const PC_VID_RE=/\.(mp4|mov|m4v|mxf|avi|mkv|webm|mts|m2ts|wmv|mpg|mpeg)$/i;
function pcStored(pid,vid){try{const r=JSON.parse(localStorage.getItem('lpm_pcup|'+pcKey(pid,vid))||'null');return r&&Date.now()-r.at<7*864e5?r:null;}catch(e){return null;}}
/* a feltöltő mező a link alatt – csak ha a pCloud be van kapcsolva, és videóról van szó (a fotógaléria több képből áll, az marad kézi) */
function pcUpZone(pid,vid,inputId){const p=projById(pid),v=p&&(p.videos||[]).find(x=>x.id===vid);if(!S.pcloudOn||!v||v.k==='foto')return '';
  setTimeout(()=>{pcLinkHide(inputId);pcUpSync(pid,vid);},0);
  return `<div class="pcup" data-pcup="${esc(inputId)}" data-pid="${esc(pid)}" data-vid="${esc(vid)}" data-pck="${esc(pcKey(pid,vid))}">${pcUpInner(pid,vid)}</div>`;}
function pcUpInner(pid,vid){const s=PCUP[pcKey(pid,vid)];
  if(s&&(s.st==='up'||s.st==='fin')){const el=(Date.now()-s.t0)/1000,sp=el>0.8&&s.loaded>0?s.loaded/el:0,left=sp?(s.total-s.loaded)/sp:0;
    const fin=s.st==='fin',pct=fin?100:Math.floor(s.pct);
    return `<div class="pcup-run${fin?' fin':''}"><div class="pcup-row"><span class="pcup-fic" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="13" height="14" rx="2.5"/><path d="m16 10 5-3v10l-5-3"/></svg></span>
      <span class="pcup-nm"><b title="${esc(s.name)}">${esc(s.name)}</b><small>${fin?'Elnevezés és megosztó link készítése…':`${pcMB(s.loaded)} / ${pcMB(s.total)}${s.retry?` · újrapróbálás (${s.retry}.)`:''}`}</small></span>
      <span class="pcup-pct">${fin?'<span class="pcup-spin" aria-hidden="true"></span>':pct+'<small>%</small>'}</span>
      <button type="button" class="pcup-x" data-action="pc-up-cancel" data-pid="${esc(pid)}" data-vid="${esc(vid)}" aria-label="Feltöltés megszakítása" title="Mégse">✕</button></div>
      <div class="pcup-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><i style="width:${fin?100:s.pct.toFixed(1)}%"></i></div>
      <div class="pcup-meta">${fin?'<span>☁️ Majdnem kész</span>':sp?`<span>⚡ ${pcMB(sp)}/mp</span><span>⏱ még kb. ${pcDur(left)}</span>`:`<span>${!s.up?'⏳ Előkészítés…':s.loaded>0?'⚡ Mérés…':'🔌 Kapcsolódás…'}</span>`}<span class="pcup-keep">Az ablakot bezárhatod – a háttérben folytatódik.</span></div></div>`;}
  if(s&&s.st==='done')return `<div class="pcup-ok"><span class="pcup-okic" aria-hidden="true">✓</span><span class="pcup-nm"><b title="${esc(s.name)}">${esc(s.name)}</b><small class="pcup-oktx">Feltöltve a rendszerbe.</small></span>${s.doneId||s.name?`<button type="button" class="pcup-x pcup-del" data-action="pc-up-del" data-pid="${esc(pid)}" data-vid="${esc(vid)}" aria-label="A feltöltött fájl törlése" title="Törlés a rendszerből">🗑</button>`:''}</div>${pcPicker()}`;
  return `${s&&s.st==='err'?`<div class="pcup-err" role="alert">⚠️ ${esc(s.msg)}</div>`:''}<div class="pcup-drop" data-action="pc-up-pick" tabindex="0" role="button" aria-label="Videó feltöltése a rendszerbe"><span class="pcup-ic" aria-hidden="true"><svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 18a4.5 4.5 0 0 1-.9-8.9A6 6 0 0 1 17.6 8 4 4 0 0 1 17 18"/><path d="M12 12v8"/><path d="m8.5 15.5 3.5-3.5 3.5 3.5"/></svg></span><span class="pcup-t"><b>Húzd ide a videót</b><span>vagy <u>kattints a kiválasztáshoz</u></span></span></div><button type="button" class="linkbtn pcup-other" data-action="pc-link-show">🔗 YouTube vagy más link</button>${pcPicker()}`;}
/* bekapcsolt pCloudnál a kézi link mező rejtve van (a feltöltés tölti ki); a „YouTube vagy más link” gombbal előhozható (Ervin, 2026-12-02).
   Ha üresen próbálják elküldeni (required), a mező magától előjön, hogy a böngésző jelezni tudjon. */
function pcLinkHide(id){const i=$(id);if(!i||i.dataset.pcHid)return;i.dataset.pcHid='1';const lb=document.querySelector('label[for="'+id+'"]');
  i.classList.add('pc-hid');if(lb)lb.classList.add('pc-hid');i.addEventListener('invalid',()=>pcLinkShow(id,true));}
function pcLinkShow(id,focus){const i=$(id);if(!i)return;i.classList.remove('pc-hid');const lb=document.querySelector('label[for="'+id+'"]');if(lb)lb.classList.remove('pc-hid');
  document.querySelectorAll('.pcup[data-pcup="'+CSS.escape(id)+'"]').forEach(z=>{if(!z.querySelector('.pcup-run'))z.classList.add('pc-hid');});
  if(!document.querySelector('.pc-link-back[data-for="'+CSS.escape(id)+'"]')){const bk=document.createElement('button');bk.type='button';bk.className='linkbtn pc-link-back';bk.dataset.action='pc-link-back';bk.dataset.for=id;bk.textContent='Mégse – vissza a feltöltéshez';i.insertAdjacentElement('afterend',bk);}   /* kézi link: a feltöltő mező eltűnik (futó feltöltésnél nem) */if(focus)setTimeout(()=>{try{i.focus();}catch(e){}},0);}
/* „Mégse”: vissza a feltöltőhöz – a link mező újra elrejtve (a beírt link törlődik, hogy ne menjen el véletlenül) */
function pcLinkBack(id){const i=$(id);if(!i)return;i.value='';i.classList.add('pc-hid');const lb=document.querySelector('label[for="'+id+'"]');if(lb)lb.classList.add('pc-hid');
  document.querySelectorAll('.pc-link-back[data-for="'+CSS.escape(id)+'"]').forEach(x=>x.remove());
  document.querySelectorAll('.pcup[data-pcup="'+CSS.escape(id)+'"]').forEach(z=>{z.classList.remove('pc-hid');const pid=z.dataset.pid,vid=z.dataset.vid;if(pid&&vid)z.innerHTML=pcUpInner(pid,vid);});}
ACT['pc-link-back']=b=>pcLinkBack(b.dataset.for);
ACT['pc-link-show']=b=>{const z=b.closest('.pcup');if(z)pcLinkShow(z.dataset.pcup,true);};
const pcPicker=()=>'<input type="file" class="pcup-file" accept="video/*,.mxf,.mts,.m2ts,.mkv" hidden>';
/* feltöltés közben a kártyát nem rajzoljuk újra, csak a számokat és a sáv szélességét frissítjük – így a sáv folyamatosan (animálva) nő, nem ugrál */
/* a videótábla kártyáján is látszik a futó feltöltés (Ervin, 2026-12-03) */
function pcBdBar(pid,vid){const s=PCUP[pcKey(pid,vid)];
  if(!s||s.st==='done'){const r=s&&s.st==='done'?s:pcStored(pid,vid),p=projById(pid),v=p&&(p.videos||[]).find(x=>x.id===vid);   /* kész, de még el nem küldött feltöltés: a kártyán is látszik */
    return r&&r.link&&v&&v.link!==r.link&&['vagas','modositas','vagasra'].includes(v.st)?`<div class="bd-up fin done"><span class="bd-up-t">✓ Feltöltve – küldésre vár</span></div>`:'';}
  if(!(s.st==='up'||s.st==='fin'||s.st==='err'))return '';
  const fin=s.st==='fin',err=s.st==='err',pct=fin?100:Math.floor(s.pct||0);
  return `<div class="bd-up${fin?' fin':''}${err?' err':''}" data-bdup="${esc(pcKey(pid,vid))}"><div class="bd-up-bar"><i style="width:${err?100:fin?100:(s.pct||0).toFixed(1)}%"></i></div><span class="bd-up-t">${err?'⚠️ Feltöltés megszakadt':fin?'☁️ Majdnem kész…':!s.up||!s.loaded?'☁️ Feltöltés indul…':'☁️ '+pct+'%'}</span></div>`;}
function pcBdPaint(pid,vid){const k=pcKey(pid,vid),html=pcBdBar(pid,vid);
  document.querySelectorAll(`.bd-card[data-bd-pid="${CSS.escape(pid)}"][data-bd-vid="${CSS.escape(vid)}"]`).forEach(c=>{const o=c.querySelector('.bd-up');
    if(!html){if(o)o.remove();return;}if(!o){c.insertAdjacentHTML('beforeend',html);return;}
    const t=document.createElement('div');t.innerHTML=html;const n=t.firstElementChild;o.className=n.className;const bi=o.querySelector('.bd-up-bar i'),ni=n.querySelector('.bd-up-bar i');if(bi&&ni)bi.style.width=ni.style.width;const ot=o.querySelector('.bd-up-t'),nt=n.querySelector('.bd-up-t');if(ot&&nt&&ot.textContent!==nt.textContent)ot.textContent=nt.textContent;});}
function pcUpPaint(pid,vid){const s=PCUP[pcKey(pid,vid)];try{pcBdPaint(pid,vid);}catch(e){}
  document.querySelectorAll(`.pcup[data-pck="${CSS.escape(pcKey(pid,vid))}"]`).forEach(z=>{const run=z.querySelector('.pcup-run:not(.fin)');
    if(s&&s.st==='up'&&run){const tmp=document.createElement('div');tmp.innerHTML=pcUpInner(pid,vid);const nw=tmp.querySelector('.pcup-run');if(!nw){z.innerHTML=tmp.innerHTML;return;}
      const bi=run.querySelector('.pcup-bar i'),nb=nw.querySelector('.pcup-bar i');if(bi&&nb)bi.style.width=nb.style.width;
      const bar=run.querySelector('.pcup-bar');if(bar)bar.setAttribute('aria-valuenow',nw.querySelector('.pcup-bar').getAttribute('aria-valuenow'));
      ['.pcup-pct','.pcup-nm small','.pcup-meta'].forEach(q=>{const o=run.querySelector(q),n=nw.querySelector(q);if(o&&n&&o.innerHTML!==n.innerHTML)o.innerHTML=n.innerHTML;});return;}
    z.innerHTML=pcUpInner(pid,vid);});}
/* megnyitáskor: a korábban (pl. bezárt ablak mellett) befejezett feltöltés linkje a mezőbe kerül, ha még nincs beírva */
function pcUpSync(pid,vid){const r=pcStored(pid,vid),p=projById(pid),v=p&&(p.videos||[]).find(x=>x.id===vid);if(!r)return;
  if(v&&v.link===r.link){try{localStorage.removeItem('lpm_pcup|'+pcKey(pid,vid));}catch(e){}return;}   // már elmentve a videóhoz
  document.querySelectorAll(`.pcup[data-pck="${CSS.escape(pcKey(pid,vid))}"]`).forEach(z=>{const i=$(z.dataset.pcup);if(i&&(!i.value.trim()||i.value.trim()===(v&&v.link)))pcFill(i,r.link);
    if(!PCUP[pcKey(pid,vid)]){PCUP[pcKey(pid,vid)]={st:'done',name:r.name,link:r.link};z.innerHTML=pcUpInner(pid,vid);}});}
function pcFill(i,link){i.value=link;i.dispatchEvent(new Event('input',{bubbles:true}));i.dispatchEvent(new Event('change',{bubbles:true}));const bad=$('vid-link-bad');if(bad)bad.innerHTML='';}
async function pcUpStart(z,f){const pid=z.dataset.pid,vid=z.dataset.vid,k=pcKey(pid,vid);if(!f)return;
  if(PCUP[k]&&(PCUP[k].st==='up'||PCUP[k].st==='fin')){toast('Ehhez a videóhoz már fut egy feltöltés.',true);return;}
  if(!PC_VID_RE.test(f.name)){toast('Ez nem videófájl ('+f.name+'). Videót húzz ide (pl. .mp4, .mov).',true);return;}
  if(!f.size){toast('A fájl üres.',true);return;}
  const s=PCUP[k]={st:'up',pct:0,loaded:0,total:f.size,t0:Date.now(),name:f.name,retry:0};pcUpPaint(pid,vid);
  try{const r=await call('pcloudUpStart',{projectId:pid,id:vid,name:f.name,size:f.size});if(PCUP[k]!==s)return;s.up=r.up;s.url=r.url;s.direct=!!r.direct;s.tok=r.token||'';s.folderid=r.folderid;s.filename=r.filename||f.name;s.t0=Date.now();pcUpSend(pid,vid,s,f);}
  catch(e){if(PCUP[k]===s){s.st='err';s.msg=pcHide(String(e&&e.message||e).replace(/^FORBIDDEN:\s*/,''));pcUpPaint(pid,vid);}}}
/* maga a feltöltés: XHR (a folyamatjelzőhöz), hálózati hibánál magától újrakezdi (a feltöltőlink érvényes marad, félbeszakadt fájl nem marad a pCloudon) */
function pcUpSend(pid,vid,s,f){const k=pcKey(pid,vid),x=new XMLHttpRequest();s.xhr=x;
  if(s.direct)x.open('POST',s.url+'?access_token='+encodeURIComponent(s.tok)+'&folderid='+encodeURIComponent(s.folderid)+'&nopartial=1');   /* közvetlen: a feltöltő alkalmazás (csak az átmeneti mappához hozzáférő) tokenjével */
  else x.open('POST',s.url+'&nopartial=1&names='+encodeURIComponent((S.me&&S.me.name)||'Lumos Motion'));
  let last=0;x.upload.onprogress=e=>{if(PCUP[k]!==s||!e.lengthComputable)return;s.loaded=e.loaded;s.total=e.total||s.total;s.pct=Math.min(99.9,e.loaded/(e.total||1)*100);const n=Date.now();if(n-last>400){last=n;pcUpPaint(pid,vid);}};
  const retry=why=>{if(PCUP[k]!==s)return;if(s.retry<3){s.retry++;s.loaded=0;s.pct=0;s.t0=Date.now()+[5,15,30][s.retry-1]*1000;pcUpPaint(pid,vid);setTimeout(()=>{if(PCUP[k]===s&&s.st==='up')pcUpSend(pid,vid,s,f);},[5,15,30][s.retry-1]*1000);}
    else pcUpFail(pid,vid,s,why+' Ellenőrizd az internetkapcsolatot, és húzd be újra a videót.');};
  x.onerror=()=>retry('A feltöltés megszakadt (hálózati hiba).');
  x.ontimeout=()=>retry('A feltöltés időtúllépés miatt megszakadt.');
  x.onload=()=>{if(PCUP[k]!==s)return;let j=null;try{j=JSON.parse(x.responseText);}catch(e){}
    if(x.status>=500||!j){retry('A tárhely hibát jelzett ('+x.status+').');return;}
    if(j.result===0||j.result===7008){if(s.direct){const md=Array.isArray(j.metadata)?j.metadata[0]:j.metadata;s.fileid=md&&(md.fileid||md.id&&String(md.id).replace(/^f/,''))||'';}pcUpFinish(pid,vid,s);return;}
    if(s.direct&&(j.result===1000||j.result===2000||j.result===2094||j.result===2095)){pcUpFail(pid,vid,s,'A feltöltés most nem elérhető – szólj az ügyvezetőnek.');return;}   // 7008: a fájl már fent van (pl. a válasz veszett el egy korábbi próbálkozásnál)
    if(j.result===5000||j.result===5001||j.result===2041){retry('Átmeneti hiba a feltöltésnél.');return;}
    pcUpFail(pid,vid,s,j.result===7004||j.result===2012||j.result===7002?'A feltöltőlink lejárt – húzd be újra a videót.':j.result===7007?'A fájl nagyobb, mint amire a feltöltés szólt – húzd be újra.':'Feltöltési hiba: '+(j.error||j.result));};
  const fd=new FormData();fd.append('file',f,s.direct?s.filename:f.name);x.send(fd);}
/* a frissen feltöltött fájl törlése (még nem ment ki): a pCloudról is törlődik, a link mező kiürül, és újra a feltöltő látszik */
ACT['pc-up-del']=b=>{const pid=b.dataset.pid,vid=b.dataset.vid,k=pcKey(pid,vid),s=PCUP[k];if(!s||!(s.doneId||s.name))return;
  /* azonnal eltűnik a felületről (a tényleges törlés a háttérben fut, a tárhely lassú lehet); hiba esetén visszajön és szól – Ervin, 2026-12-04 */
  const fill=[];document.querySelectorAll(`.pcup[data-pck="${CSS.escape(k)}"]`).forEach(z=>{const inp=$(z.dataset.pcup);if(inp&&inp.value===s.link){fill.push(inp);inp.value='';inp.dispatchEvent(new Event('input',{bubbles:true}));}});
  delete PCUP[k];let st=null;try{st=localStorage.getItem('lpm_pcup|'+k);localStorage.removeItem('lpm_pcup|'+k);}catch(e){}pcUpPaint(pid,vid);toast('🗑 A feltöltött fájl törölve');
  call('pcloudUpDelete',{projectId:pid,id:vid,fileid:s.doneId||0,name:s.name||''}).catch(e=>{if(PCUP[k])return;PCUP[k]=s;try{if(st)localStorage.setItem('lpm_pcup|'+k,st);}catch(_){}fill.forEach(i=>{if(i.isConnected&&!i.value)pcFill(i,s.link);});pcUpPaint(pid,vid);toast('A fájlt nem sikerült törölni: '+pcHide(String(e&&e.message||e)),true);});};
/* a felületen a vágók nem látják a tárhely nevét (Ervin, 2026-12-03): a hibaüzenetben „pCloud” helyett „tárhely” – az ügyvezető a pontos szöveget kapja */
const pcHide=m=>{m=String(m||'');if(typeof isAdmin==='function'&&isAdmin()&&!(S.me&&S.me.viewAs))return m;return m.replace(/\(Beállítások → pCloud[^)]*\)/g,'').replace(/pCloud-([a-záéíóöőúüű]+)/gi,'$1').replace(/céges pCloud/gi,'céges').replace(/pCloud/g,'tárhely').replace(/\s{2,}/g,' ');};
function pcUpFail(pid,vid,s,msg){const k=pcKey(pid,vid);if(PCUP[k]!==s)return;s.st='err';s.msg=pcHide(msg);pcUpPaint(pid,vid);if(s.up&&!s.keep)call('pcloudUpCancel',{up:s.up}).catch(()=>{});
  if(!document.querySelector(`.pcup[data-pck="${CSS.escape(k)}"]`))toast('A feltöltés nem sikerült: '+msg,true);}
async function pcUpFinish(pid,vid,s){const k=pcKey(pid,vid);s.st='fin';s.pct=100;pcUpPaint(pid,vid);
  for(let i=0;;i++){try{const r=await call('pcloudUpDone',{up:s.up,fileid:s.fileid||''});if(PCUP[k]!==s)return;s.st='done';s.link=r.link;s.name=r.name;s.doneId=r.fileid||0;s.web=r.web||'';s.dir=r.dir||'';
      try{localStorage.setItem('lpm_pcup|'+k,JSON.stringify({link:r.link,name:r.name,at:Date.now()}));}catch(e){}
      const zs=document.querySelectorAll(`.pcup[data-pck="${CSS.escape(k)}"]`);zs.forEach(z=>{const inp=$(z.dataset.pcup);if(inp)pcFill(inp,r.link);});pcUpPaint(pid,vid);
      const p=projById(pid),v=p&&(p.videos||[]).find(x=>x.id===vid);if(!zs.length)toast('✓ A videó feltöltve ('+(v?v.name:r.name)+') – a link a Belső átnézésre küldés ablakban vár');return;}   /* nyitott ablaknál a zöld kártya már mutatja – nincs külön felugró üzenet */
    catch(e){const m=String(e&&e.message||e);if(/PC_NOT_YET/.test(m)&&i<12){await new Promise(r=>setTimeout(r,2500+i*500));continue;}
      /* kapcsolati hiba / időtúllépés a lezáráskor (pl. épp frissült a háttér): a fájl fent van, a lezárás ismételhető (ugyanazt adja) – újrapróbáljuk, és NEM töröljük a feltöltött fájlt */
      if(/Nincs kapcsolat|nem érhető el|Lock|zárolás|Túl sok|Service invoked/i.test(m)&&(s.netTry=(s.netTry||0)+1)<=6){await new Promise(r=>setTimeout(r,4000*s.netTry));continue;}
      if(/Nincs kapcsolat|nem érhető el/i.test(m)){if(PCUP[k]!==s)return;s.st='err';s.msg='A feltöltés megérkezett, de a lezárás most nem sikerült – nyomd meg újra a „Küldés” gombot pár perc múlva, vagy húzd be újra a videót.';s.keep=1;pcUpPaint(pid,vid);return;}
      pcUpFail(pid,vid,s,m.replace(/^PC_NOT_YET:\s*/,'').replace(/^FORBIDDEN:\s*/,''));return;}}}
ACT['pc-up-pick']=b=>{const z=b.closest('.pcup');const i=z&&z.querySelector('.pcup-file');if(i){i.value='';i.click();}};
ACT['pc-up-cancel']=b=>{const k=pcKey(b.dataset.pid,b.dataset.vid),s=PCUP[k];if(!s)return;delete PCUP[k];try{s.xhr&&s.xhr.abort();}catch(e){}if(s.up)call('pcloudUpCancel',{up:s.up}).catch(()=>{});pcUpPaint(b.dataset.pid,b.dataset.vid);toast('Feltöltés megszakítva');};
document.addEventListener('change',e=>{const t=e.target;if(!t||!t.classList||!t.classList.contains('pcup-file'))return;const z=t.closest('.pcup');if(z&&t.files&&t.files[0])pcUpStart(z,t.files[0]);});
document.addEventListener('keydown',e=>{const d=e.target&&e.target.closest&&e.target.closest('.pcup-drop');if(d&&(e.key==='Enter'||e.key===' ')){e.preventDefault();ACT['pc-up-pick'](d);}});
document.addEventListener('dragover',e=>{const z=e.target.closest&&e.target.closest('.pcup');if(z&&e.dataTransfer&&[...e.dataTransfer.types].includes('Files')){e.preventDefault();e.dataTransfer.dropEffect='copy';z.classList.add('over');}});
document.addEventListener('dragleave',e=>{const z=e.target.closest&&e.target.closest('.pcup');if(z&&!z.contains(e.relatedTarget))z.classList.remove('over');});
document.addEventListener('drop',e=>{const z=e.target.closest&&e.target.closest('.pcup');if(!z||!e.dataTransfer||!e.dataTransfer.files.length)return;e.preventDefault();z.classList.remove('over');
  if(e.dataTransfer.files.length>1)toast('Egyszerre egy videót húzz ide – az elsőt töltöm fel.');pcUpStart(z,e.dataTransfer.files[0]);});
/* a link mezőre ejtett fájl is ide menjen (ne nyissa meg a böngésző a videót) */
document.addEventListener('drop',e=>{if(!e.dataTransfer||!e.dataTransfer.files.length||(e.target.closest&&e.target.closest('.pcup')))return;const i=e.target.closest&&e.target.closest('input[type=url]');if(!i)return;
  const z=document.querySelector(`.pcup[data-pcup="${CSS.escape(i.id)}"]`);if(!z)return;e.preventDefault();pcUpStart(z,e.dataTransfer.files[0]);});
addEventListener('beforeunload',e=>{if(Object.values(PCUP).some(s=>s.st==='up'||s.st==='fin')){e.preventDefault();e.returnValue='';}});
/* a jóváhagyás után ugyanebben az ablakban tért vissza (nem felugró ablakban): belépés után befejezzük */
(function(){let has=false;try{has=!!localStorage.getItem('lpm_pc_cb');}catch(e){}if(!has)return;let n=0;const t=setInterval(()=>{if(S.me||++n>90){clearInterval(t);if(S.me)pcCbFinish();}},1000);})();
