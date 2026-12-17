/* Ügyfélportál (2026-12-15): Google-belépés → a cég projektjeinek videói kanban-táblán (csak olvasás). Háttér: 79_ugyfelportal.gs */
(function(){
  const API=window.LUMOS_API_URL,GID=window.LUMOS_GOOGLE_CLIENT_ID,KEY='lm_portal_tok',$=id=>document.getElementById(id);
  const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const fmt=d=>{const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(String(d||''));return m?`${m[1]}. ${['jan.','febr.','márc.','ápr.','máj.','jún.','júl.','aug.','szept.','okt.','nov.','dec.'][+m[2]-1]} ${+m[3]}.`:'';};
  let tok='';try{tok=localStorage.getItem(KEY)||'';}catch(e){}
  let cur='',ccid='',pin=false;try{const q=new URLSearchParams(location.search);cur=q.get('p')||'';ccid=q.get('c')||'';pin=!!cur;try{localStorage.removeItem('lm_portal_c');}catch(_){}}catch(e){}   /* belső előnézet: a legutóbb nézett ügyfelet a háttér jegyzi meg (minden eszközön ugyanaz) */
  const sid=x=>/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(String(x||''))?String(x).slice(0,8):String(x||'');   /* rövid webcím: az azonosító első 8 karaktere is elég (79_ugyfelportal portalIdEq_) */
  async function api(fn,args){const ac=new AbortController(),t=setTimeout(()=>ac.abort(),40000);let r;try{r=await fetch(API,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({fn,args}),redirect:'follow',signal:ac.signal});}catch(e){throw new Error(e&&e.name==='AbortError'?'A szerver most lassan válaszol – próbáld újra.':'Nincs kapcsolat – próbáld újra.');}finally{clearTimeout(t);}const j=await r.json();if(!j.ok)throw new Error(j.error||'Hiba');return j.data;}
  function showLogin(err){$('who').innerHTML='';$('ttl').textContent='';document.body.classList.add('lg-mode');   /* üveghatású belépés, mint a Projekttervezőben (Ervin, 2026-12-17) */
    /* látványosabb belépés (Ervin, 2026-12-16) */
    $('main').innerHTML=`<div class="login lg2"><div class="lg-hero"><div class="lg-badge"><img src="logo-ugyfelportal.png" alt="Lumos Motion Ügyfélportál"></div><h1>Belépés</h1></div>
      <div id="gbtn"></div>${err?`<div class="err">${esc(err)}</div>`:''}</div>`;
    const go=()=>{if(!window.google||!google.accounts||!google.accounts.id){setTimeout(go,200);return;}
      google.accounts.id.initialize({client_id:GID,callback:async r=>{try{$('gbtn').innerHTML='<div class="lg-dots on" role="status" aria-label="Belépés folyamatban"><i></i><i></i><i></i></div>';const d=await api('portalLogin',[r.credential]);tok=d.token;try{localStorage.setItem(KEY,tok);}catch(e){}load();}catch(e){showLogin(String(e.message||e));}},ux_mode:'popup'});
      google.accounts.id.renderButton($('gbtn'),{theme:'outline',size:'large',text:'signin_with',shape:'pill',locale:'hu',width:Math.min(320,Math.max(220,($('gbtn').clientWidth||300)))});};go();}
  let D=null,AT='';   /* D: a legutóbbi válasz (minden projekt táblája benne van), AT: mikor jött */
  function render(d){D=d;
    $('who').innerHTML=`<button type="button" class="av" id="avb" aria-haspopup="menu" aria-label="Fiók: ${esc(d.email)}">${esc(d.fn||String(d.email||'?').charAt(0).toUpperCase())}</button><div class="avm" id="avm" hidden><div class="avm-e">${esc(d.email)}</div><span class="sub" id="sub"></span><button type="button" id="out">Kilépés</button></div>`;   /* egy sorban: logó · cégnév · fiók-gomb (Ervin, 2026-12-16 – „legyen elegánsabb”) */
    {const ab=$('avb'),am=$('avm');ab.onclick=e=>{e.stopPropagation();am.hidden=!am.hidden;};if(!window._avDoc){window._avDoc=1;document.addEventListener('pointerdown',e=>{const m=$('avm');if(m&&!m.hidden&&!(e.target.closest&&e.target.closest('.who')))m.hidden=true;},{capture:true});}}   /* a „Frissítve” a Kilépés sorában (Ervin, 2026-12-15) */$('out').onclick=async()=>{const ob=$('out');ob.disabled=true;ob.textContent='Kilépés…';try{await api('portalLogout',[tok]);}catch(e){}try{localStorage.removeItem(KEY);localStorage.removeItem(CK);}catch(e){}tok='';D=null;showLogin('');};
    $('ttl').textContent=d.clients.join(', ');
    const sbar=d.staff?`<div class="staff">👁️ <b>Belső előnézet</b> – így látja az ügyfél. A jóváhagyó gombok itt nem küldenek semmit. <span>Ügyfél:</span> <span class="cpw"><input id="cpick" autocomplete="off" placeholder="Cég neve vagy e-mail-címe…" value="${esc((d.all.find(c=>c.id===d.cid)||{}).name||d.miss||'')}"><button type="button" class="cpb" id="cpb" aria-label="Cégek listája">▾</button><div class="cpl" id="cpl" hidden></div></span>${d.miss?`<div style="flex-basis:100%;color:#a4520b">${d.missWhy==='nov'?`„${esc(d.miss)}” alapján ${esc(d.missName)} jön fel, de neki nincs videós projektje (vagy a projektjein más ügyfélnév szerepel).`:`„${esc(d.miss)}” nevű / című ügyfelet nem találtam.`} Írd be a cég nevét vagy egy e-mail-címét.</div>`:''}</div>`:'';
    /* cégválasztó (Ervin, 2026-12-16 – „az én belépésemmel lehessen választani a cégeket”): koppintásra a teljes lista, gépeléssel szűr – telefonon is */
    const wire=()=>{const i=$('cpick'),L=$('cpl'),B=$('cpb');if(!i||!L)return;const go=c=>{L.hidden=true;i.value=c.name;if(c.id&&c.id===d.cid)return;ccid=c.id||c.name;cur='';pin=false;load();};
      const nz=x=>String(x||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
      const show=q=>{const Q=nz(q),A=d.all.filter(c=>!Q||nz(c.name).includes(Q));L.innerHTML=A.length?A.map((c,k)=>`<button type="button" data-k="${d.all.indexOf(c)}" class="${c.id===d.cid?'on':''}"><b>${esc(c.name)}</b><small>${c.on?c.on+' fő beléphet':'még senki nem léphet be'}</small></button>`).join(''):'<div class="cpn">Nincs ilyen cég – Enterrel név / e-mail szerint keresek.</div>';L.hidden=false;
        L.querySelectorAll('button').forEach(b=>b.onclick=()=>go(d.all[+b.dataset.k]));};
      i.onfocus=()=>{i.select();show('');};i.oninput=()=>show(i.value);B.onclick=e=>{e.preventDefault();if(L.hidden){show('');i.focus();}else L.hidden=true;};
      i.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();const v=i.value.trim();if(!v)return;const c=d.all.find(x=>nz(x.name)===nz(v))||d.all.filter(x=>nz(x.name).includes(nz(v)))[0];if(c)go(c);else{L.hidden=true;ccid=v;cur='';pin=false;load();}}else if(e.key==='Escape'){L.hidden=true;i.blur();}};
      if(!window._cpDoc){window._cpDoc=1;document.addEventListener('pointerdown',e=>{if(!e.target.closest||!e.target.closest('.cpw')){const l=$('cpl');if(l)l.hidden=true;}},{capture:true});}};
    if(!d.board){$('sub').textContent='';$('main').innerHTML=sbar+(d.staff&&d.miss?'':'<div class="login"><p>Jelenleg nincs folyamatban lévő anyagotok.</p></div>');wire();return;}
    const B=(cur&&(d.boards||[]).find(b=>b.id===cur||b.id.indexOf(cur)===0))||d.board;cur=B.id;if(d.staff){ccid=d.cid;}try{history.replaceState(null,'',location.pathname);}catch(e){}   /* az ügyfél NEM kerül a címsorba (Ervin, 2026-12-15 – a böngésző egy régi, ?c=… címet ajánlott fel, és az Aromadoki jött be): a legutóbb nézett ügyfelet a böngésző jegyzi meg; ?c= csak kifejezett linkként számít */
    $('sub').textContent=AT?'Frissítve: '+AT:'Frissítés…';
    /* az összes projekt egyszerre, külön blokkban (Ervin, 2026-12-15): elöl a visszajelzésre várók, aztán a legfrissebb; sok kártyánál az oszlop görgethető */
    const BS=(d.boards&&d.boards.length?d.boards:[d.board]),LI={};(d.list||[]).forEach(p=>{LI[p.id]=p;});
    const nYou=b=>(b.cols.find(c=>c.k==='ugyfel')||{cards:[]}).cards.length,nBr=b=>(b.cols.find(c=>c.k==='brief')||{cards:[]}).cards.length,nOk=b=>(b.cols.find(c=>c.k==='kesz')||{cards:[]}).cards.length,nAll=b=>b.cols.reduce((x,c)=>x+c.cards.length,0);
    const ORD=BS.slice().sort((x,y)=>(nYou(y)+nBr(y)>0)-(nYou(x)+nBr(x)>0)||String(y.date||'').localeCompare(String(x.date||'')));
    ORD.forEach(b=>b.cols.forEach(c=>c.cards.forEach(x=>{if(x.lk&&x.i)LKI[x.lk]=x.i;})));
    const FB=[],BR=[];const card=(c,k,pid)=>{const fi=!c.lk&&c.fb&&c.fb.length?FB.push(c)-1:-1,bi=k==='brief'&&c.vid?BR.push({pid,vid:c.vid,n:c.n})-1:-1;return `<div class="kc${c.lk||fi>=0||bi>=0?' go':''}${bi>=0?` " data-br="${bi}`:''}${c.fix&&!c.lk?' fixing':''}"${c.lk?` data-lk="${esc(c.lk)}"`:''}${fi>=0?` data-fb="${fi}"`:''}>${c.foto?'📷 ':''}${esc(c.n)}<div class="m">${k==='kesz'?'<span class="b ok" title="Jóváhagyva">✓</span>':c.fix?`<span class="b fix">${c.fix}. javítás</span>`:''}${bi>=0?'<span class="b go2 br">Brief megírása ▸</span>':''}</div></div>`;};   /* nincs külön gomb: az egész kártya kattintható; javítás alatt: az ügyfél kérései */
    const sec=b=>`<section class="pj"><h2><span class="pn">${esc(b.name)}</span><small>${nOk(b)}/${nAll(b)} kész</small>${nBr(b)?`<span class="y">${nBr(b)} briefre vár</span>`:''}${nYou(b)?`<span class="y">${nYou(b)} visszajelzésre vár</span>`:''}</h2><div class="kb">${b.cols.map(c=>`<div class="col k-${esc(c.k)}${c.you?' you':''}"><h3>${esc(c.l)} <i>${c.cards.length}</i></h3><div class="cc">${c.cards.map(x=>card(x,c.k,b.id)).join('')||'<div class="empty">–</div>'}</div></div>`).join('')}</div></section>`;
    $('main').innerHTML=sbar+ORD.map(sec).join('');
    {const L=[];ORD.forEach(b=>b.cols.filter(c=>c.k==='ugyfel').forEach(c=>c.cards.forEach(x=>{if(x.lk)L.push(x.lk);})));ORD.forEach(b=>b.cols.filter(c=>c.k!=='ugyfel').forEach(c=>c.cards.forEach(x=>{if(x.lk&&L.indexOf(x.lk)<0)L.push(x.lk);})));preload(L.slice(0,24));}
    document.querySelectorAll('.kc[data-fb]').forEach(el=>el.onclick=()=>fbShow(FB[+el.dataset.fb]));
    document.querySelectorAll('.kc[data-br]').forEach(el=>el.onclick=()=>brShow(BR[+el.dataset.br],!!d.staff));
    document.querySelectorAll('.kc.go[data-lk]').forEach(el=>el.onclick=ev=>{if(ev.metaKey||ev.ctrlKey){window.open(el.dataset.lk,'_blank','noopener');return;}openVid(el.dataset.lk);});
    wire();}
  /* a jóváhagyó oldal a portál saját ablakában (Ervin, 2026-12-15): ugyanarról a címről (/KÓD), a háttérben ELŐRE betöltve (?pf=1),
     így kattintásra azonnal látszik. Az előtöltés nem számít megnyitásnak: a megnyitást 'lm-show' üzenettel jelezzük a keretnek. */
  const PFR={};let OV=null,OPEN='',DIRTY=false;
  const srcOf=lk=>{try{const u=new URL(lk,location.href);return u.pathname+(u.search?u.search+'&':'?')+'pf=1';}catch(e){return '';}};
  function ov(){if(OV)return OV;OV=document.createElement('div');OV.id='vov';OV.hidden=true;OV.innerHTML='<div class="vbox"><button type="button" class="vx" aria-label="Bezárás">✕ Bezárás</button><div class="vfr"></div></div>';document.body.appendChild(OV);
    OV.querySelector('.vx').onclick=closeVid;window.addEventListener('message',e=>{if(e.origin===location.origin&&e.data==='lm-esc'&&!OV.hidden)closeVid();});OV.onclick=e=>{if(e.target===OV)closeVid();};document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!OV.hidden)closeVid();});return OV;}
  const LKI={};
  function frame(lk){const src=srcOf(lk);if(!src)return null;if(PFR[lk])return PFR[lk];try{const code=(/\/([A-Za-z0-9]{6,16})(?:\?|$)/.exec(src)||[])[1];if(code&&LKI[lk])localStorage.setItem('lpm_pfi_'+code,JSON.stringify({i:LKI[lk],at:Date.now()}));}catch(e){}   /* az adatok előre a keretnek */
  const f=document.createElement('iframe');f.src=src;f.title='Videó';f.setAttribute('allow','autoplay; fullscreen; clipboard-write');f.setAttribute('allowfullscreen','');f.hidden=true;ov().querySelector('.vfr').appendChild(f);PFR[lk]=f;return f;}
  /* előtöltés: a rájuk várók elöl, egyszerre egy, hogy a portál maga ne lassuljon */
  let PQ=[];function preload(lks){PQ=lks.filter(l=>!PFR[l]);Object.keys(PFR).forEach(l=>{if(lks.indexOf(l)<0&&l!==OPEN){PFR[l].remove();delete PFR[l];}});next();next();next();}   /* egyszerre 3 */
  function next(){const l=PQ.shift();if(!l)return;const f=frame(l);if(!f){next();return;}let done=false;const go=()=>{if(done)return;done=true;setTimeout(next,300);};f.addEventListener('load',go,{once:true});setTimeout(go,8000);}
  /* billentyűk a megnyitott videóhoz (Ervin, 2026-12-15 – „space indít és megállít”): ha a fókusz a portálon van, a keretbe továbbítjuk (szóköz, F, ←/→) */
  const KF=e=>{if(!OV||OV.hidden||!OPEN)return;const k=e.key,ok=k===' '||e.code==='Space'||k==='f'||k==='F'||k==='ArrowLeft'||k==='ArrowRight';if(!ok||e.metaKey||e.ctrlKey||e.altKey)return;
    const a=document.activeElement;if(a&&(a.tagName==='INPUT'||a.tagName==='TEXTAREA'))return;const f=PFR[OPEN];if(!f||!f.contentWindow)return;e.preventDefault();e.stopPropagation();
    try{f.contentWindow.dispatchEvent(new f.contentWindow.KeyboardEvent(e.type,{key:k,code:e.code,shiftKey:e.shiftKey,repeat:e.repeat,bubbles:true,cancelable:true}));if(e.type==='keydown'&&(k==='f'||k==='F'))f.contentDocument.dispatchEvent(new f.contentWindow.KeyboardEvent('keydown',{key:k,bubbles:true,cancelable:true}));}catch(_){}};
  window.addEventListener('keydown',KF,true);
  /* a javítás-ablak videója: szóköz = indít / megállít (Ervin, 2026-12-15) */
  window.addEventListener('keydown',e=>{const m=$('fbov');if(!m||m.hidden||(e.key!==' '&&e.code!=='Space')||e.metaKey||e.ctrlKey||e.altKey)return;const a=document.activeElement;if(a&&(a.tagName==='INPUT'||a.tagName==='TEXTAREA'||a.isContentEditable))return;
    const v=m.querySelector('.fbv video');if(!v)return;e.preventDefault();e.stopPropagation();if(e.repeat)return;if(v.paused)v.play().catch(()=>{});else v.pause();},true);
  window.addEventListener('keydown',e=>{const m=$('fbov');if(!m||m.hidden||(e.key!=='f'&&e.key!=='F')||e.metaKey||e.ctrlKey||e.altKey)return;const a=document.activeElement;if(a&&(a.tagName==='INPUT'||a.tagName==='TEXTAREA'))return;const bx=m.querySelector('.fbv');if(bx&&bx._fs){e.preventDefault();bx._fs();}},true);window.addEventListener('keyup',KF,true);
  function openVid(lk){const f=frame(lk);if(!f)return;ov();Object.values(PFR).forEach(x=>{x.hidden=x!==f;});OPEN=lk;setTimeout(()=>{try{if(OPEN===lk)f.contentWindow.focus();}catch(_){}},60);OV.hidden=false;document.body.style.overflow='hidden';
    try{f.contentWindow.postMessage('lm-show',location.origin);}catch(e){}f.addEventListener('load',()=>{if(OPEN===lk)try{f.contentWindow.postMessage('lm-show',location.origin);}catch(e){}},{once:true});}
  function closeVid(){if(!OV||OV.hidden)return;OV.hidden=true;document.body.style.overflow='';const f=PFR[OPEN];
    /* a keret bezáráskor MEGMARAD (Ervin, 2026-12-15: újranyitáskor ne kelljen újra várni): csak a lejátszás áll meg,
       a betöltött videó és a beírt szöveg megmarad, a videó az elejére áll; döntés után a keret maga mutatja a friss állapotot */
    if(f){try{const v=f.contentDocument&&f.contentDocument.querySelector('video');if(v){v.pause();try{v.currentTime=0;}catch(_){}}}catch(e){}}OPEN='';load();}
  /* javítás alatt lévő videó: rákattintva az ügyfél saját módosítási kérései (Ervin, 2026-12-15) – csak olvasható */
  /* Brief megírása (Ervin, 2026-12-15): a „Briefre vár” kártyán az ügyfél megírja, mit szeretne a videóban – a csapat azonnal megkapja */
  function brShow(c,staff){if(!c)return;let m=$('brov');if(!m){m=document.createElement('div');m.id='brov';m.hidden=true;m.innerHTML='<div class="fbx brx" role="dialog" aria-modal="true"><button type="button" class="vx">✕ Bezárás</button><div class="brc"></div></div>';document.body.appendChild(m);
      const cl=()=>{m.hidden=true;document.body.style.overflow='';};m.querySelector('.vx').onclick=cl;m.onclick=e=>{if(e.target===m)cl();};document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!m.hidden)cl();});m._cl=cl;}
    const K='lm_brief_'+c.pid+'_'+c.vid;let saved='';try{saved=localStorage.getItem(K)||'';}catch(e){}
    m.querySelector('.brc').innerHTML=`<h3>📝 Brief – ${esc(c.n)}</h3><p class="fbs">A vágó a briefetekre vár. Írjátok meg, mit szeretnétek ebben a videóban: mi legyen a fókusz, kik / mi szerepeljen benne, milyen hangulat, hossz, felirat, zene, és ha van, minta vagy referencia (linkkel).</p>
      ${staff?'<p class="fbs" style="color:#a4520b">👁️ Belső előnézet: itt az ügyfél írja meg a briefet – innen nem küldhető el.</p>':''}
      <textarea id="brT" maxlength="6000" rows="9" placeholder="Pl. Fókusz: …&#10;Szerepeljen benne: …&#10;Hangulat: …"></textarea><div class="brf"><span class="brn" id="brN"></span><span class="err" id="brE" hidden></span><button type="button" class="brs" id="brS">Brief küldése</button></div>`;
    const ta=$('brT'),n=$('brN'),cnt=()=>{n.textContent=ta.value.length>5500?ta.value.length+' / 6000':'';try{if(ta.value.trim())localStorage.setItem(K,ta.value);else localStorage.removeItem(K);}catch(e){}};ta.value=saved;ta.oninput=cnt;cnt();
    $('brS').onclick=async()=>{const t=ta.value.trim(),E=$('brE');E.hidden=true;if(!t){E.hidden=false;E.textContent='Írjátok meg a briefet.';return;}if(staff){E.hidden=false;E.textContent='Belső előnézetben nem küldhető el.';return;}
      const b=$('brS');b.disabled=true;b.textContent='Küldés…';try{await api('portalBrief',[tok,c.pid,c.vid,t]);try{localStorage.removeItem(K);}catch(e){}
        m.querySelector('.brc').innerHTML=`<h3>✓ Köszönjük!</h3><p class="fbs">Megkaptuk a briefet a(z) <b>${esc(c.n)}</b> videóhoz – a vágó már dolgozhat rajta. Ha elkészült, itt és e-mailben is jelezzük.</p>`;load();}
      catch(e){E.hidden=false;E.textContent=String(e.message||e);b.disabled=false;b.textContent='Brief küldése';}};
    m.hidden=false;document.body.style.overflow='hidden';setTimeout(()=>{try{ta.focus();}catch(e){}},50);}
  function fbShow(c){if(!c)return;let m=$('fbov');if(!m){m=document.createElement('div');m.id='fbov';m.hidden=true;m.innerHTML='<div class="fbx" role="dialog" aria-modal="true"><button type="button" class="vx">✕ Bezárás</button><div class="fbc"></div></div>';document.body.appendChild(m);
      const cl=()=>{m.hidden=true;document.body.style.overflow='';const vv=m.querySelector('video');if(vv)vv.pause();const fi=m.querySelector('.fbv iframe');if(fi)fi.remove();};m.querySelector('.vx').onclick=cl;m.onclick=e=>{if(e.target===m)cl();};document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!m.hidden)cl();});}
    const dt=a=>{const f=fmt(a);return f?f+(String(a).length>11?' '+String(a).slice(11,16):''):'';};
    /* időkódok kattinthatók ([perc:mp] / [perc:mp:képkocka] – ahogy a jóváhagyó oldalon írták); álló videónál a kérések oldalt (Ervin, 2026-12-15) */
    const tcT=t=>esc(t).replace(/\[(\d{1,3}):(\d{2})(?:[.,:](\d{1,3}))?\]/g,(x,mi,se,fr)=>`<button type="button" class="tc" data-t="${(+mi)*60+(+se)+(fr?Math.min(+fr,29)/25:0)}">▶ ${mi}:${se}</button>`).replace(/\n/g,'<br>');
    m.querySelector('.fbx').classList.toggle('vert',!!(c.cv&&c.cv.vert));   /* álló videó: rögtön álló elrendezés (ha még nem tudjuk, a pCloud adataiból / betöltéskor dől el) */
    m.querySelector('.fbc').innerHTML=`<h3>${esc(c.n)}</h3><p class="fbs fbtop">${c.cv?'Ez a változat, amelyre a kéréseiteket küldtétek'+(c.fb.some(f=>/\[\d{1,3}:\d{2}/.test(f.t))?' – az időkódra kattintva oda ugrik a videó':'')+'. A javított változat hamarosan érkezik.':'A videó most javítás alatt van. Ezeket a kéréseket küldtétek:'}</p><div class="fbg">${c.cv?'<div class="fbl"><div class="fbv"><div class="fbvl">Betöltés…</div></div></div>':''}<div class="fbr">`+c.fb.slice().reverse().map(f=>`<div class="fbi"><div class="fbh"><b>${f.r}. javítás</b>${dt(f.at)?' · '+esc(dt(f.at)):''}</div><div class="fbt">${tcT(f.t)}</div></div>`).join('')+'</div></div>';
    m.querySelectorAll('.fbc .tc').forEach(b=>b.onclick=()=>{const v=m.querySelector('.fbv video');if(!v){return;}try{v.currentTime=Number(b.dataset.t)||0;v.play().catch(()=>{});}catch(e){}});
    m.hidden=false;document.body.style.overflow='hidden';if(c.cv){const fb=m.querySelector('.fbv');if(fb)fb.dataset.vn=c.n||'';fbVid(fb,c.cv);}}
  /* a jelenlegi (az ügyfél által látott) változat lejátszása: könnyített előnézet, ha van; pCloud közvetlen fájl; Drive / YouTube / Vimeo beágyazva; különben link */
  /* pCloud: mappalinknél (a kártya mappája) a videó kiválasztása a mappából – ugyanúgy, mint a jóváhagyó oldalon */
const pcHits=(L,name)=>{L=L.slice().sort((a,b)=>String(a.name).localeCompare(String(b.name),'hu',{numeric:true}));if(L.length<2)return {f:L[0]||null,alts:[]};const ns=String(name||'').match(/\d+/g),n=ns?String(Number(ns[ns.length-1])):'',re=n?new RegExp('(^|\\D)0*'+n+'(\\D|$)'):null;
  const hit=re?L.filter(f=>re.test(String(f.name||'').replace(/\.[^.]+$/,'').replace(/(^|[_\-\s.(])v(?:er(?:zi[oó])?)?[\s_\-]*\d+/gi,'$1').replace(/\d+\s*[x:×]\s*\d+|(^|\D)(?:1[-_]1|16[-_]9|9[-_]16|4[-_]5|5[-_]4|21[-_]9)(?!\d)|\d{3,4}p\b|\b[48]k\b/gi,'$1 '))):[],tm=f=>Date.parse(f.modified||f.created||'')||0;
  if(hit.length===1)return {f:hit[0],alts:[]};if(hit.length>1){const nw=hit.slice().sort((a,b)=>tm(b)-tm(a)||String(b.name).localeCompare(String(a.name),'hu',{numeric:true}))[0];return {f:nw,alts:hit};}return {f:L[0],alts:L};};
const pcPick=(L,name)=>pcHits(L,name).f;
  let pcDimCb=null;const pcDim=md=>{try{const w=Number(md&&md.width),h=Number(md&&md.height);if(w&&h&&pcDimCb)pcDimCb(h>w*1.1);}catch(e){}};
  async function pcResolve(l,name){const m=/(?:^|\/\/)(e\.)?(?:u\.)?pcloud\.link\/publink\/show\?code=([\w-]+)/i.exec(String(l||''));if(!m)return '';const code=m[2],hosts=m[1]?['eapi','api']:['api','eapi'];
    for(const h of hosts){try{const sj=await (await fetch(`https://${h}.pcloud.com/showpublink?code=${encodeURIComponent(code)}`,{referrerPolicy:'no-referrer'})).json();if(!sj||sj.result!==0)continue;
      let fid='';if(sj.metadata&&sj.metadata.isfolder){const L=[];(function w(c){(c||[]).forEach(y=>{if(y.isfolder)w(y.contents);else if(/^video\//.test(y.contenttype||'')||/\.(mp4|mov|m4v|webm)$/i.test(y.name||''))L.push(y);});})(sj.metadata.contents);const f=pcPick(L,name);if(!f)return '';fid='&fileid='+f.fileid;pcDim(f);}else pcDim(sj.metadata);
      const r=await fetch(`https://${h}.pcloud.com/getpublinkdownload?code=${encodeURIComponent(code)}&forcedownload=0${fid}`,{referrerPolicy:'no-referrer'}).then(x=>x.json());if(r&&r.result===0&&r.hosts&&r.hosts.length&&r.path)return 'https://'+r.hosts[0]+r.path;}catch(e){}}return '';}
  async function pcDirect(l){const mm=/code=([\w-]+)/.exec(String(l||''));if(!mm)return '';for(const h of ['eapi','api']){try{const j=await fetch(`https://${h}.pcloud.com/getpublinkdownload?code=${encodeURIComponent(mm[1])}&forcedownload=0`,{referrerPolicy:'no-referrer'}).then(r=>r.json());if(j&&j.result===0&&j.hosts&&j.hosts.length&&j.path)return 'https://'+j.hosts[0]+j.path;}catch(e){}}return '';}
  /* ugyanaz a lejátszó, mint a jóváhagyó oldalon: zöld ▶ Lejátszás, zöld csúszka (kattintásra nem áll meg), sebesség (1× / 1,5× / 2×), saját teljes képernyő, kattintás = indít / megállít */
  function pPlayer(pl,v){let RATE=1;try{RATE=Number(localStorage.getItem('jvSpeed'))||1;}catch(e){}v.defaultPlaybackRate=RATE;v.playbackRate=RATE;v.addEventListener('loadedmetadata',()=>{v.playbackRate=RATE;});
    pl.classList.add('own-fs','has-sbar');
    const bp=document.createElement('button');bp.type='button';bp.className='bigplay';bp.setAttribute('aria-label','Videó lejátszása');bp.innerHTML='<span class="bp-i">▶</span><span class="bp-t">Lejátszás</span>';bp.onclick=e=>{e.stopPropagation();bp.remove();v.play().catch(()=>{});};pl.appendChild(bp);
    v.addEventListener('play',()=>{if(bp.isConnected)bp.remove();});
    const b=document.createElement('div');b.className='sbar';b.innerHTML='<div class="strack"><div class="sbuf"></div><div class="sfill"></div><div class="shead"></div></div>';pl.appendChild(b);
    const fill=b.querySelector('.sfill'),head=b.querySelector('.shead'),buf=b.querySelector('.sbuf'),tr=b.querySelector('.strack');
    const upd=()=>{const d=v.duration||0,p=d?Math.min(1,v.currentTime/d):0;fill.style.width=(p*100)+'%';head.style.left=(p*100)+'%';try{if(d&&v.buffered.length)buf.style.width=(v.buffered.end(v.buffered.length-1)/d*100)+'%';}catch(e){}};
    ['timeupdate','loadedmetadata','progress','seeked'].forEach(t=>v.addEventListener(t,upd));(function loop(){if(!pl.isConnected)return;if(!v.paused)upd();requestAnimationFrame(loop);})();
    let drag=false;const seek=e=>{const r=tr.getBoundingClientRect(),x=Math.max(0,Math.min(1,(e.clientX-r.left)/r.width));if(v.duration)v.currentTime=x*v.duration;upd();};
    b.addEventListener('pointerdown',e=>{drag=true;b.classList.add('drag');b.setPointerCapture(e.pointerId);seek(e);e.stopPropagation();});b.addEventListener('pointermove',e=>{if(drag)seek(e);});['pointerup','pointercancel'].forEach(t=>b.addEventListener(t,()=>{drag=false;b.classList.remove('drag');}));
    const w=document.createElement('div');w.className='pctl';w.innerHTML='<button type="button" class="pspd" title="Lejátszási sebesség"></button><button type="button" class="pfs" title="Teljes képernyő (F)"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg></button>';
    const mark=()=>{const s=w.querySelector('.pspd');s.textContent=String(RATE).replace('.',',')+'×';s.classList.toggle('on',RATE!==1);};mark();
    w.querySelector('.pspd').onclick=e=>{e.stopPropagation();const L=[1,1.5,2];RATE=L[(L.indexOf(RATE)+1)%L.length];try{localStorage.setItem('jvSpeed',String(RATE));}catch(_){}v.defaultPlaybackRate=RATE;v.playbackRate=RATE;mark();};
    const fs=()=>{if(document.fullscreenElement)document.exitFullscreen();else if(pl.requestFullscreen)pl.requestFullscreen();else if(v.webkitEnterFullscreen)v.webkitEnterFullscreen();};
    w.querySelector('.pfs').onclick=e=>{e.stopPropagation();fs();};pl.appendChild(w);pl._fs=fs;
    {let t=0;const mv=()=>{pl.classList.add('mv');clearTimeout(t);t=setTimeout(()=>pl.classList.remove('mv'),2000);};['mousemove','touchstart','pointerdown'].forEach(e=>pl.addEventListener(e,mv,{passive:true}));pl.addEventListener('mouseleave',()=>{clearTimeout(t);pl.classList.remove('mv');});}
    v.addEventListener('click',e=>{const r=v.getBoundingClientRect();if(e.clientY>r.bottom-64)return;e.preventDefault();if(v.paused||v.ended)v.play().catch(()=>{});else v.pause();});
    const pp=()=>pl.classList.toggle('pp',!v.paused&&!v.ended);['play','pause','ended'].forEach(e=>v.addEventListener(e,pp));pp();}
  async function fbVid(box,cv){if(!box)return;pcDimCb=vt=>{const x=box.closest('.fbx');if(x&&box.isConnected)x.classList.toggle('vert',vt);};const l=String(cv.link||'');let mm;
    const ifr=src=>{box.innerHTML=`<iframe src="${esc(src)}" allow="autoplay; fullscreen" allowfullscreen></iframe>`;};
    if((mm=/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?id=)([\w-]{10,})/.exec(l)))return ifr('https://drive.google.com/file/d/'+mm[1]+'/preview');
    if((mm=/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|shorts\/|embed\/))([\w-]{6,})/.exec(l)))return ifr('https://www.youtube.com/embed/'+mm[1]);
    if((mm=/vimeo\.com\/(?:video\/)?(\d+)/.exec(l)))return ifr('https://player.vimeo.com/video/'+mm[1]);
    let src=cv.pvl?await pcDirect(cv.pvl):'',orig='';const getOrig=async()=>orig||(orig=/pcloud\.link/i.test(l)?await pcResolve(l,box.dataset.vn||''):'');if(!src)src=await getOrig();
    /* belső előnézetben látszik, honnan játszik (hibakereséshez – Ervin, 2026-12-16 „miért tölt lassan?”) */
    try{if(D&&D.staff){const m=box.closest('.fbc');let n=m&&m.querySelector('.fbsrc');if(m&&!n){n=document.createElement('p');n.className='fbs fbsrc';n.style.cssText='font-size:11.5px;color:#8a96a3;margin:6px 0 0';box.after(n);}if(n)n.textContent='👁️ Belső: '+(cv.pvl&&src&&src!==orig?'könnyített előnézetből játszik':cv.pvl?'az előnézet nem érhető el – az eredeti fájlból játszik':'még nincs könnyített előnézet – az eredeti fájlból játszik (készül)');}}catch(_){}if(!src&&/\.(mp4|webm|mov|m4v)(\?|$)/i.test(l))src=l;
    if(!box.isConnected)return;
    /* az első kép rögtön látszódjon (Ervin, 2026-12-16 – „nem jelenik meg a videó egyből”): pCloud bélyegkép posztornak + az első képkocka előtöltése */
    const thumb=(()=>{const L=cv.pvl||l,m=/(?:^|\/\/)(e\.)?(?:u\.)?pcloud\.link\/publink\/show\?code=([\w-]+)/i.exec(String(L||''));if(!m||(!cv.pvl&&box.dataset.fid===undefined&&/isfolder/.test('')))return '';const vt=box.closest('.fbx')&&box.closest('.fbx').classList.contains('vert');return `https://${m[1]?'eapi':'api'}.pcloud.com/getpubthumb?code=${encodeURIComponent(m[2])}&size=${vt?'720x1280':'1280x720'}&type=auto&crop=0`;})();
    if(src){box.innerHTML=`<video controls playsinline preload="auto" controlslist="nofullscreen nodownload"${thumb?` poster="${esc(thumb)}"`:''} src="${esc(src)}#t=0.001"></video>`;const v=box.querySelector('video');pPlayer(box,v);
      /* nem játszható forrás (pl. törölt előnézet): az eredetire vált, ha az sem megy, link */
      let tried=false;v.addEventListener('error',async()=>{if(!tried&&cv.pvl){tried=true;const o=await getOrig();if(o&&o!==v.src){v.src=o;v.load();return;}}if(box.isConnected)box.innerHTML=`<a class="fbvo" href="${esc(l)}" target="_blank" rel="noopener">▶ A videó megnyitása ↗</a>`;});let was=null,t0=0;v.addEventListener('pointerdown',()=>{if(Date.now()-t0>400)was=!v.paused;t0=Date.now();});
      v.addEventListener('dblclick',e=>{e.preventDefault();if(was!==null){if(was&&v.paused)v.play().catch(()=>{});else if(!was&&!v.paused)v.pause();}if(box._fs)box._fs();});v.addEventListener('loadedmetadata',()=>{const x=box.closest('.fbx');if(x&&v.videoHeight>v.videoWidth*1.1)x.classList.add('vert');},{once:true});return;}
    box.innerHTML=`<a class="fbvo" href="${esc(l)}" target="_blank" rel="noopener">▶ A videó megnyitása ↗</a>`;}
  const CK='lm_portal_last';   /* gyorsítótár: belépéskor azonnal a legutóbbi állapot látszik, közben frissül */
  async function load(){if(!tok){showLogin('');return;}document.body.classList.remove('lg-mode');
    if(!D){try{const c=JSON.parse(localStorage.getItem(CK)||'null');if(c&&c.t===tok.slice(-12)&&(c.c?(ccid&&c.c===ccid):!ccid)&&c.d){AT='';render(c.d);}   /* belső előnézetben a gyorsítótár nem dönthet az ügyfélről (Ervin, 2026-12-16 – megint az Aromadoki jött be) */}catch(e){}}
    const bt=setTimeout(()=>{const m=$('main');if(m&&!m.querySelector('.kb,.err'))m.innerHTML='<div class="login"><p>Betöltés…</p></div>';},400);
    if(D)$('sub').textContent='Frissítés…';
    try{const d=await api('portalBoard',[tok,cur,ccid]);clearTimeout(bt);AT=new Date().toLocaleTimeString('hu-HU',{hour:'2-digit',minute:'2-digit'});render(d);try{localStorage.setItem(CK,JSON.stringify({t:tok.slice(-12),c:d.staff?d.cid:'',d}));}catch(e){}}
    catch(e){clearTimeout(bt);const m=String(e.message||e);if(/PORTAL_AUTH/.test(m)){try{localStorage.removeItem(KEY);localStorage.removeItem(CK);}catch(_){}tok='';D=null;showLogin('');}
      else if(D&&$('main').querySelector('.kb')){$('sub').innerHTML=`<span class="err" style="font-size:13px">Nem sikerült frissíteni: ${esc(m)}</span> <button type="button" class="tab" id="re">Újra</button>`;$('re').onclick=load;}
      else{$('main').innerHTML=`<div class="login"><p class="err">${esc(m)}</p><p><button type="button" class="tab" id="re">Újra</button></p></div>`;$('re').onclick=load;}}}
  load();
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&tok)load();});   /* visszatéréskor friss állapot */
})();
