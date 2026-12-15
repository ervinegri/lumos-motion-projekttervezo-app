/* Ügyfélportál (2026-12-15): Google-belépés → a cég projektjeinek videói kanban-táblán (csak olvasás). Háttér: 79_ugyfelportal.gs */
(function(){
  const API=window.LUMOS_API_URL,GID=window.LUMOS_GOOGLE_CLIENT_ID,KEY='lm_portal_tok',$=id=>document.getElementById(id);
  const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const fmt=d=>{const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(String(d||''));return m?`${m[1]}. ${['jan.','febr.','márc.','ápr.','máj.','jún.','júl.','aug.','szept.','okt.','nov.','dec.'][+m[2]-1]} ${+m[3]}.`:'';};
  let tok='';try{tok=localStorage.getItem(KEY)||'';}catch(e){}
  let cur='',ccid='',pin=false;try{const q=new URLSearchParams(location.search);cur=q.get('p')||'';ccid=q.get('c')||'';pin=!!cur;if(!ccid)ccid=localStorage.getItem('lm_portal_c')||'';}catch(e){}   /* belső előnézet: a legutóbb nézett ügyfél jön vissza */
  const sid=x=>/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(String(x||''))?String(x).slice(0,8):String(x||'');   /* rövid webcím: az azonosító első 8 karaktere is elég (79_ugyfelportal portalIdEq_) */
  async function api(fn,args){const ac=new AbortController(),t=setTimeout(()=>ac.abort(),40000);let r;try{r=await fetch(API,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({fn,args}),redirect:'follow',signal:ac.signal});}catch(e){throw new Error(e&&e.name==='AbortError'?'A szerver most lassan válaszol – próbáld újra.':'Nincs kapcsolat – próbáld újra.');}finally{clearTimeout(t);}const j=await r.json();if(!j.ok)throw new Error(j.error||'Hiba');return j.data;}
  function showLogin(err){$('who').innerHTML='';$('ttl').textContent='';$('sub').textContent='';
    $('main').innerHTML=`<div class="login"><p>Lépj be a Google fiókoddal.</p><div id="gbtn"></div>${err?`<div class="err">${esc(err)}</div>`:''}</div>`;
    const go=()=>{if(!window.google||!google.accounts||!google.accounts.id){setTimeout(go,200);return;}
      google.accounts.id.initialize({client_id:GID,callback:async r=>{try{$('gbtn').innerHTML='<p class="note">Belépés…</p>';const d=await api('portalLogin',[r.credential]);tok=d.token;try{localStorage.setItem(KEY,tok);}catch(e){}load();}catch(e){showLogin(String(e.message||e));}},ux_mode:'popup'});
      google.accounts.id.renderButton($('gbtn'),{theme:'outline',size:'large',text:'signin_with',shape:'pill',locale:'hu'});};go();}
  let D=null,AT='';   /* D: a legutóbbi válasz (minden projekt táblája benne van), AT: mikor jött */
  function render(d){D=d;
    $('who').innerHTML=`${esc(d.email)}<br><button type="button" id="out">Kilépés</button>`;$('out').onclick=async()=>{try{await api('portalLogout',[tok]);}catch(e){}try{localStorage.removeItem(KEY);localStorage.removeItem(CK);}catch(e){}tok='';D=null;showLogin('');};
    $('ttl').textContent=d.clients.join(', ');
    const sbar=d.staff?`<div class="staff">👁️ <b>Belső előnézet</b> – így látja az ügyfél. A jóváhagyó gombok itt nem küldenek semmit. <span>Ügyfél:</span> <input id="cpick" list="clist" placeholder="Ügyfél neve vagy e-mail-címe…" value="${esc((d.all.find(c=>c.id===d.cid)||{}).name||d.miss||'')}"><datalist id="clist">${d.all.map(c=>`<option value="${esc(c.name)}">${c.on?c.on+' fő beléphet':'még senki nem léphet be'}</option>`).join('')}</datalist>${d.miss?`<div style="flex-basis:100%;color:#a4520b">${d.missWhy==='nov'?`„${esc(d.miss)}” alapján ${esc(d.missName)} jön fel, de neki nincs videós projektje (vagy a projektjein más ügyfélnév szerepel).`:`„${esc(d.miss)}” nevű / című ügyfelet nem találtam.`} Írd be a cég nevét vagy egy e-mail-címét.</div>`:''}</div>`:'';
    const wire=()=>{const i=$('cpick');if(!i)return;i.onchange=()=>{const v=i.value.trim();if(!v)return;const c=d.all.find(x=>x.name===v);if(c&&c.id===d.cid)return;ccid=c?c.id:v;cur='';pin=false;load();};i.onfocus=()=>i.select();};
    if(!d.board){$('sub').textContent='';$('main').innerHTML=sbar+(d.staff&&d.miss?'':'<div class="login"><p>Jelenleg nincs folyamatban lévő anyagotok.</p></div>');wire();return;}
    const B=(cur&&(d.boards||[]).find(b=>b.id===cur||b.id.indexOf(cur)===0))||d.board;cur=B.id;if(d.staff){ccid=d.cid;try{localStorage.setItem('lm_portal_c',ccid);}catch(e){}}try{const q=[];if(d.staff&&ccid)q.push('c='+encodeURIComponent(sid(ccid)));if(pin)q.push('p='+encodeURIComponent(sid(cur)));history.replaceState(null,'',location.pathname+(q.length?'?'+q.join('&'):''));}catch(e){}
    $('sub').textContent=AT?'Frissítve: '+AT:'Frissítés…';
    /* projektválasztó (Ervin, 2026-12-15): fülek helyett legördülő; elöl a rájuk várók, aztán a legfrissebb */
    const PL=d.list.slice().sort((a,b)=>(b.n.you>0)-(a.n.you>0)||String(b.date||'').localeCompare(String(a.date||''))),pi=p=>`<span class="pn">${esc(p.name)}</span><small>${p.n.kesz}/${p.n.tot} kész</small>${p.n.you?`<span class="y">${p.n.you} rátok vár</span>`:''}`,curL=PL.find(p=>p.id===B.id)||{name:B.name,n:{kesz:0,tot:0,you:0}};
    const tabs=PL.length>1?`<div class="pdd"><button type="button" class="pdd-b" aria-haspopup="listbox" aria-expanded="false">${pi(curL)}<span class="car">▾</span></button><div class="pdd-l" role="listbox" hidden>${PL.map(p=>`<button type="button" role="option" class="pdd-o${p.id===B.id?' on':''}" data-p="${esc(p.id)}">${pi(p)}</button>`).join('')}</div></div>`:`<div class="pdd one">${pi(curL)}</div>`;
    const cnt=k=>(B.cols.find(c=>c.k===k)||{cards:[]}).cards.length,you=cnt('ugyfel');
    const sum='';   /* az összesítő sor kivéve (Ervin, 2026-12-15) – a projekt neve a fülön látszik */
    const card=(c,k)=>`<div class="kc${c.lk?' go':''}"${c.lk?` data-lk="${esc(c.lk)}"`:''}>${c.foto?'📷 ':''}${esc(c.n)}<div class="m">${c.ver>1?`<span class="b">v${c.ver}</span>`:''}${c.fix?`<span class="b fix">${c.fix}. javítás</span>`:''}</div></div>`;   /* nincs külön gomb: az egész kártya kattintható (Ervin, 2026-12-15) */
    $('main').innerHTML=sbar+tabs+sum+`<div class="kb">${B.cols.map(c=>`<div class="col k-${esc(c.k)}${c.you?' you':''}"><h3>${esc(c.l)} <i>${c.cards.length}</i>${c.you&&c.cards.length?'<em>Ti jöttök</em>':''}</h3>${c.cards.map(x=>card(x,c.k)).join('')||'<div class="empty">–</div>'}</div>`).join('')}</div>`;
    {const L=[];B.cols.filter(c=>c.k==='ugyfel').concat(B.cols.filter(c=>c.k!=='ugyfel')).forEach(c=>c.cards.forEach(x=>{if(x.lk)L.push(x.lk);}));preload(L);}
    document.querySelectorAll('.kc.go').forEach(el=>el.onclick=ev=>{if(ev.metaKey||ev.ctrlKey){window.open(el.dataset.lk,'_blank','noopener');return;}openVid(el.dataset.lk);});
    {const bt=document.querySelector('.pdd-b'),ls=document.querySelector('.pdd-l');if(bt&&ls){const tg=o=>{ls.hidden=!o;bt.setAttribute('aria-expanded',o?'true':'false');};bt.onclick=e=>{e.stopPropagation();tg(ls.hidden);};document.onclick=()=>tg(false);document.onkeydown=e=>{if(e.key==='Escape')tg(false);};
      ls.querySelectorAll('.pdd-o').forEach(o=>o.onclick=()=>{cur=o.dataset.p;pin=true;render(D);});}}wire();}
  /* a jóváhagyó oldal a portál saját ablakában (Ervin, 2026-12-15): ugyanarról a címről (/KÓD), a háttérben ELŐRE betöltve (?pf=1),
     így kattintásra azonnal látszik. Az előtöltés nem számít megnyitásnak: a megnyitást 'lm-show' üzenettel jelezzük a keretnek. */
  const PFR={};let OV=null,OPEN='',DIRTY=false;
  const srcOf=lk=>{try{const u=new URL(lk,location.href);return u.pathname+(u.search?u.search+'&':'?')+'pf=1';}catch(e){return '';}};
  function ov(){if(OV)return OV;OV=document.createElement('div');OV.id='vov';OV.hidden=true;OV.innerHTML='<div class="vbox"><button type="button" class="vx" aria-label="Bezárás">✕ Bezárás</button><div class="vfr"></div></div>';document.body.appendChild(OV);
    OV.querySelector('.vx').onclick=closeVid;OV.onclick=e=>{if(e.target===OV)closeVid();};document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!OV.hidden)closeVid();});return OV;}
  function frame(lk){const src=srcOf(lk);if(!src)return null;if(PFR[lk])return PFR[lk];const f=document.createElement('iframe');f.src=src;f.title='Videó';f.setAttribute('allow','autoplay; fullscreen; clipboard-write');f.setAttribute('allowfullscreen','');f.hidden=true;ov().querySelector('.vfr').appendChild(f);PFR[lk]=f;return f;}
  /* előtöltés: a rájuk várók elöl, egyszerre egy, hogy a portál maga ne lassuljon */
  let PQ=[];function preload(lks){PQ=lks.filter(l=>!PFR[l]);Object.keys(PFR).forEach(l=>{if(lks.indexOf(l)<0&&l!==OPEN){PFR[l].remove();delete PFR[l];}});next();}
  function next(){const l=PQ.shift();if(!l)return;const f=frame(l);if(!f){next();return;}let done=false;const go=()=>{if(done)return;done=true;setTimeout(next,300);};f.addEventListener('load',go,{once:true});setTimeout(go,8000);}
  function openVid(lk){const f=frame(lk);if(!f)return;ov();Object.values(PFR).forEach(x=>{x.hidden=x!==f;});OPEN=lk;OV.hidden=false;document.body.style.overflow='hidden';
    try{f.contentWindow.postMessage('lm-show',location.origin);}catch(e){}f.addEventListener('load',()=>{if(OPEN===lk)try{f.contentWindow.postMessage('lm-show',location.origin);}catch(e){}},{once:true});}
  function closeVid(){if(!OV||OV.hidden)return;OV.hidden=true;document.body.style.overflow='';const f=PFR[OPEN];
    /* a megnézett videó kerete újratöltődik (döntés után friss állapot, a lejátszás is megáll) */
    if(f){f.remove();delete PFR[OPEN];}OPEN='';load();}
  const CK='lm_portal_last';   /* gyorsítótár: belépéskor azonnal a legutóbbi állapot látszik, közben frissül */
  async function load(){if(!tok){showLogin('');return;}
    if(!D){try{const c=JSON.parse(localStorage.getItem(CK)||'null');if(c&&c.t===tok.slice(-12)&&(!ccid||c.c===ccid)&&c.d){AT='';render(c.d);}}catch(e){}}
    const bt=setTimeout(()=>{const m=$('main');if(m&&!m.querySelector('.kb,.err'))m.innerHTML='<div class="login"><p>Betöltés…</p></div>';},400);
    if(D)$('sub').textContent='Frissítés…';
    try{const d=await api('portalBoard',[tok,cur,ccid]);clearTimeout(bt);AT=new Date().toLocaleTimeString('hu-HU',{hour:'2-digit',minute:'2-digit'});render(d);try{localStorage.setItem(CK,JSON.stringify({t:tok.slice(-12),c:d.staff?d.cid:'',d}));}catch(e){}}
    catch(e){clearTimeout(bt);const m=String(e.message||e);if(/PORTAL_AUTH/.test(m)){try{localStorage.removeItem(KEY);localStorage.removeItem(CK);}catch(_){}tok='';D=null;showLogin('');}
      else if(D&&$('main').querySelector('.kb')){$('sub').innerHTML=`<span class="err" style="font-size:13px">Nem sikerült frissíteni: ${esc(m)}</span> <button type="button" class="tab" id="re">Újra</button>`;$('re').onclick=load;}
      else{$('main').innerHTML=`<div class="login"><p class="err">${esc(m)}</p><p><button type="button" class="tab" id="re">Újra</button></p></div>`;$('re').onclick=load;}}}
  load();
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&tok)load();});   /* visszatéréskor friss állapot */
})();
