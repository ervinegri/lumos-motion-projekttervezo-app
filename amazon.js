'use strict';
/* Amazon Business – bejövő számlák automatikusan (Ervin, 2026-12-11). Háttér: apps-script/src/57_amazon.gs.
   Beállítások → Amazon Business (csak ügyvezető): az alkalmazás adatai, összekapcsolás, állapot, kézi lekérés.
   A számlák a Bevétel és kiadás oldal „Beérkezett szállítói számlák” dobozába kerülnek (onnan kiadásként rögzíthetők). */

/* ---- OAuth-visszatérés: az Amazon jóváhagyó oldala ide irányít vissza (?state=amz…&code=…) – ugyanúgy, mint a pCloudnál ---- */
(function amzCallback(){try{const q=new URLSearchParams(location.search),st=q.get('state')||'';if(!/^amz[0-9a-f]{32}$/.test(st))return;
  const r={state:st,code:q.get('code')||q.get('spapi_oauth_code')||q.get('auth_code')||'',err:q.get('error_description')||q.get('error')||'',at:Date.now()};
  try{localStorage.setItem('lpm_amz_cb',JSON.stringify(r));}catch(e){}
  history.replaceState(null,'',location.pathname+location.hash);
  if(window.opener&&!window.opener.closed){document.documentElement.classList.add('pc-cb');setTimeout(()=>{try{window.close();}catch(e){}},300);}
}catch(e){}})();
async function amzCbFinish(){let r=null;try{r=JSON.parse(localStorage.getItem('lpm_amz_cb')||'null');}catch(e){}if(!r||!isAdmin())return;
  try{localStorage.removeItem('lpm_amz_cb');}catch(e){}if(Date.now()-r.at>30*60*1000)return;
  if(r.err||!r.code){toast('Az Amazon-jóváhagyás megszakadt'+(r.err?' ('+r.err+')':'')+' – próbáld újra az „Összekapcsolás” gombbal.',true);return;}
  try{S.amz=await call('amazonAuthDone',{state:r.state,code:r.code});render(true);toast('✓ Amazon Business összekapcsolva – most kattints a „Számlák lekérése most” gombra');}catch(e){handleErr(e);}}
addEventListener('storage',e=>{if(e.key==='lpm_amz_cb'&&e.newValue)amzCbFinish();});
setTimeout(()=>{try{if(localStorage.getItem('lpm_amz_cb'))amzCbFinish();}catch(e){}},2500);   /* ha nem felugró ablakban hagyta jóvá: indulás után fejezzük be */

/* ---- Beállítások → Amazon Business ---- */
const amzDT=x=>x?esc(String(x).replace('T',' ').slice(0,16)):'';
function amazonPanel(){if(!isAdmin())return '';
  if(!S.amz){if(!S._amzQ){S._amzQ=1;setTimeout(async()=>{try{S.amz=await call('amazonStatus');render(true);}catch(e){S._amzQ=0;}},60);}return '';}
  const g=S.amz,redir=`<code>${esc(g.redirect||'https://projekttervezo.lumosmotion.hu/')}</code>`;let hint,body;
  const site=`<div class="field"><label for="amz-site">Amazon-oldal, ahol a cég vásárol</label><select class="inp" id="amz-site" data-cmb="Válassz oldalt…">${(g.sites||[]).map(s=>`<option value="${esc(s.k)}"${s.k===g.site?' selected':''}>${esc(s.name)}</option>`).join('')}</select></div>`;
  if(!g.app){hint=`Kikapcsolva. Bekapcsolva az app naponta többször lekéri a cég Amazon Business számláit (PDF), és a Bevétel és kiadás oldalon a többi bejövő számla mellé teszi – egy kattintással kiadás lesz belőlük.<br>
      A lépéseket (Amazon Business fiók, fejlesztői regisztráció) a lenti útmutató írja le. Ha megvan az alkalmazás, másold be ide az adatait. Visszairányítási cím (Redirect URI / OAuth Login URI): ${redir}`;
    body=`<div class="fields">
      <div class="field full"><label for="amz-cid">Client ID (LWA)</label><input class="inp" id="amz-cid" autocomplete="off" spellcheck="false" maxlength="210"></div>
      <div class="field full"><label for="amz-sec">Client secret (LWA)</label><input class="inp" id="amz-sec" type="password" autocomplete="new-password" spellcheck="false" maxlength="300"></div>
      <div class="field full"><label for="amz-app">Alkalmazás azonosító (amzn1.sp.solution.…)</label><input class="inp" id="amz-app" autocomplete="off" spellcheck="false" maxlength="210"></div>
      ${site}</div><div class="btns"><button type="button" class="btn primary small" data-action="amz-app-save">Mentés</button></div>${amzGuide()}`;}
  else if(!g.on){hint=`Az alkalmazás adatai mentve (Client ID: <code>${esc(g.cid)}</code>). Utolsó lépés: kattints az „Összekapcsolás” gombra, és a megnyíló Amazon-oldalon (a cég Amazon Business-fiókjának adminjaként belépve) engedélyezd a hozzáférést.`;
    body=`<div class="btns"><button type="button" class="btn primary small" data-action="amz-connect">🔗 Összekapcsolás az Amazon Business-szel</button><button type="button" class="btn ghost small" data-action="amz-app-reset">Adatok cseréje</button></div>
      <details class="amz-alt"><summary>Frissítő tokenem van a Solution Provider Portalról</summary><div class="fields"><div class="field full"><label for="amz-rt">Frissítő token (Atzr|…)</label><input class="inp" id="amz-rt" type="password" autocomplete="new-password" spellcheck="false" maxlength="2000"></div></div><div class="btns"><button type="button" class="btn outline small" data-action="amz-rt-save">Mentés és ellenőrzés</button></div></details>${amzGuide()}`;}
  else{const err=g.lastErr?`<span class="pc-err">⚠️ ${esc(g.lastErr)}${g.errAt?` (${amzDT(g.errAt)})`:''}</span><br>`:'';
    hint=`${err}✓ Bekapcsolva${g.at?` – összekapcsolta: ${esc(g.by||'')}, ${esc(fmtShort(String(g.at).slice(0,10)))}`:''}.<br>
      Utolsó lekérés: <b>${g.lastSync?amzDT(g.lastSync):'még nem volt'}</b>${g.lastSync?` · ${g.lastAdded} új számla`:''} · eddig összesen <b>${g.total}</b> számla${g.pending?` · <b>${g.pending}</b> rendelés számlájára vár (az Amazon a szállítás után készíti el; óránként újrapróbálja)`:''}.<br>
      A számlák a <b>Bevétel és kiadás</b> oldalon, a „Beérkezett szállítói számlák” között jelennek meg (PDF-fel, forintra váltva); a PDF a Drive „Bejövő” mappájába kerül.`;
    const tst=g.test?`<ul class="amz-test">${g.test.map(t=>`<li>${t.ok?'✓':'✗'} ${esc(t.s)}${t.ok?'':': '+esc(t.err||'')}</li>`).join('')}${g.found!=null?`<li>Rendelés az utolsó 7 napban: ${g.found}</li>`:''}</ul>`:'';
    const pend=(g.pendList||[]).length?`<details><summary>Számlára váró rendelések (${g.pending})</summary><ul class="amz-test">${g.pendList.map(p=>`<li>${esc(p.o)}${p.d?' · '+esc(fmtShort(p.d)):''}${p.err?' – '+esc(p.err):p.last?' – még nincs számla':''}</li>`).join('')}</ul></details>`:'';
    body=`${tst}<div class="fields"><div class="field"><label for="amz-from">Számlák ettől a naptól</label><input class="inp" id="amz-from" type="date" value="${esc(g.from||'')}"></div>
      <div class="field"><label for="amz-user">Amazon Business felhasználó e-mail-címe (ha az Amazon kéri)</label><input class="inp" id="amz-user" type="email" autocomplete="off" spellcheck="false" maxlength="254" value="${esc(g.user||'')}"></div></div>
      <div class="btns"><button type="button" class="btn primary small" data-action="amz-sync"${S._amzRun?' disabled':''}>${S._amzRun?'Lekérés folyamatban…':'🔄 Számlák lekérése most'}</button><button type="button" class="btn outline small" data-action="amz-opt-save">Mentés</button><button type="button" class="btn ghost small" data-action="amz-check">Kapcsolat ellenőrzése</button><button type="button" class="btn ghost small" data-action="amz-disconnect">Kapcsolat bontása</button></div>
      ${pend}${g.sample?`<details><summary>Technikai részletek (az Amazon válaszának eleje)</summary><pre class="amz-sample">${esc(g.sample)}</pre></details>`:''}`;}
  return `<div class="panel dwd-panel amz-panel"><div class="mp-head"><div class="grow"><h3>📦 Amazon Business – bejövő számlák</h3><p class="hint">${hint}</p></div></div><div class="dwd-body">${body}</div></div>`;}
/* útmutató: mit kell egyszer beállítani az Amazonnál */
function amzGuide(){return `<details class="amz-guide"><summary>Útmutató: mit kell beállítani az Amazonnál (egyszer)</summary><ol>
  <li><b>Amazon Business fiók a cégnek.</b> Az amazon.de-n (vagy ahol vásároltok) a cég nevével, adószámával – a sima Amazon-fiók átalakítható. A vásárlások ebben a fiókban legyenek.</li>
  <li><b>Fejlesztői regisztráció:</b> a <a href="https://solutionproviderportal.amazon.com/" target="_blank" rel="noopener">Solution Provider Portalon</a> az Amazon Business-fiók admin felhasználójával. Szerepnél: <b>„Build applications that use SP APIs”</b> (NEM az „Offer services”), üzleti egységnél <b>Amazon Business</b>, kért API-jogosultság: <b>Business Purchase Reconciliation</b>. Az Amazon személyazonosság-ellenőrzést kér (videóhívás, a feltöltött eredeti dokumentumokkal), és jóváhagyja – ez néhány naptól pár hétig tarthat.</li>
  <li><b>Alkalmazás:</b> jóváhagyás után az <i>Apps</i> résznél hozz létre egy éles (production) alkalmazást, a Business Purchase Reconciliation szereppel. OAuth Login / Redirect URI: <code>${esc((S.amz&&S.amz.redirect)||'https://projekttervezo.lumosmotion.hu/')}</code></li>
  <li>Az alkalmazás <b>LWA Client ID</b>, <b>Client secret</b> és <b>alkalmazás-azonosító</b> (amzn1.sp.solution.…) értékét másold be ide (a titkot soha ne küldd el chatben vagy e-mailben), majd kattints az „Összekapcsolás” gombra.</li></ol>
  <p class="hint">Ha van OpenAI-kulcs (Beállítások → OpenAI), az app a PDF-ből olvassa ki a számlaszámot, az eladót és az ÁFÁ-t; nélküle az Amazon rendelési adataival dolgozik.</p></details>`;}
async function amzSet(arg,b,ok){if(b)b.disabled=true;try{S.amz=await call('amazonSet',arg);render(true);if(ok)toast(ok);}catch(e){handleErr(e);}finally{if(b)b.disabled=false;}}
ACT['amz-app-save']=b=>{const v=id=>(($(id)||{}).value||'').trim(),cid=v('amz-cid'),sec=v('amz-sec'),appId=v('amz-app'),site=v('amz-site')||'de';
  if(!cid||!sec||!appId){toast('Másold be a Client ID-t, a Client secretet és az alkalmazás azonosítóját is.',true);return;}
  amzSet({cid,secret:sec,appId,site},b,'✓ Mentve – most kattints az „Összekapcsolás” gombra');};
ACT['amz-app-reset']=()=>{S.amz=Object.assign({},S.amz,{app:false});render(true);};
ACT['amz-rt-save']=b=>{const rt=(($('amz-rt')||{}).value||'').trim();if(!rt){toast('Másold be a frissítő tokent.',true);return;}amzSet({rt},b,'✓ Amazon Business összekapcsolva');};
ACT['amz-opt-save']=b=>{const from=(($('amz-from')||{}).value||'').trim(),user=(($('amz-user')||{}).value||'').trim();amzSet({from,user},b,'✓ Mentve');};
ACT['amz-check']=async b=>{b.disabled=true;try{S.amz=await call('amazonStatus',{check:true});render(true);toast(S.amz.ok===false?S.amz.err:'✓ Az Amazon Business-kapcsolat működik',S.amz.ok===false);}catch(e){handleErr(e);}finally{b.disabled=false;}};
ACT['amz-sync']=async b=>{if(S._amzRun)return;S._amzRun=true;render(true);toast('Lekérem az Amazon-számlákat – ez egy-két percig is eltarthat…');
  try{const r=await call('amazonSync');S.amz=r;const x=r.run||{};
    toast(r.busy?'Épp fut egy lekérés – pár perc múlva nézd meg újra.':x.added?`✓ ${x.added} új Amazon-számla – a Bevétel és kiadás oldalon rögzítheted kiadásként`:(x.waiting||r.pending)?`Nincs még új számla; ${r.pending} rendelés számlájára vár (óránként újrapróbálja)`:x.failed&&x.failed.length?'⚠️ '+x.failed[0]:'Nincs új Amazon-számla',!!(x.failed&&x.failed.length&&!x.added));
    if(x.added&&typeof finLoad==='function')try{finLoad(true);}catch(e){}}
  catch(e){handleErr(e);try{S.amz=await call('amazonStatus');}catch(_){}}finally{S._amzRun=false;render(true);}};
ACT['amz-disconnect']=()=>confirmLayer('Kapcsolat bontása','<p style="margin:0 16px">Az app ezután nem kéri le az Amazon-számlákat (a már behozottak megmaradnak). Később újra összekapcsolhatod.</p>','Bontás',(b,layer)=>{layer.remove();amzSet({disconnect:true},null,'Amazon Business-kapcsolat bontva');});
ACT['amz-connect']=async b=>{const w=window.open('about:blank','amazon_auth','width=620,height=760');b.disabled=true;
  try{const r=await call('amazonAuthUrl');if(w&&!w.closed)w.location.href=r.url;else location.href=r.url;toast('Engedélyezd a hozzáférést az Amazon ablakában – utána ez az oldal magától frissül.');}
  catch(e){if(w)try{w.close();}catch(_){}handleErr(e);}finally{b.disabled=false;}};
