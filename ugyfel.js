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
    const tabs=d.list.length>1?`<div class="tabs">${d.list.map(p=>`<button type="button" class="tab${p.id===B.id?' on':''}" data-p="${esc(p.id)}">${esc(p.name)}<small>${p.n.kesz}/${p.n.tot}</small>${p.n.you?`<span class="y">${p.n.you} rátok vár</span>`:''}</button>`).join('')}</div>`:'';
    const cnt=k=>(B.cols.find(c=>c.k===k)||{cards:[]}).cards.length,you=cnt('ugyfel');
    const sum=`<div class="sum"><span><b>${esc(B.name)}</b>${B.date?' · '+esc(fmt(B.date)):''}</span>${you?`<span class="yy">🟢 ${you} anyag a visszajelzésetekre vár</span>`:''}<span>🔵 ${cnt('var')+cnt('vagas')} nálunk</span><span>✅ ${cnt('kesz')} jóváhagyva</span>${B.due?`<span>Leadási határidő: ${esc(fmt(B.due))}</span>`:''}</div>`;
    const card=(c,k)=>`<div class="kc${c.lk?' go':''}"${c.lk?` data-lk="${esc(c.lk)}"`:''}>${c.foto?'📷 ':''}${esc(c.n)}<div class="m">${c.ver>1?`<span class="b">v${c.ver}</span>`:''}${c.fix?`<span class="b fix">${c.fix}. javítás</span>`:''}</div>${c.lk?`<a href="${esc(c.lk)}" target="_blank" rel="noopener">${k==='ugyfel'&&!c.foto?'Megnézem és jóváhagyom':'Megnézem'}</a>`:''}</div>`;
    $('main').innerHTML=sbar+tabs+sum+`<div class="kb">${B.cols.map(c=>`<div class="col k-${esc(c.k)}${c.you?' you':''}"><h3>${esc(c.l)} <i>${c.cards.length}</i>${c.you&&c.cards.length?'<em>Ti jöttök</em>':''}</h3>${c.cards.map(x=>card(x,c.k)).join('')||'<div class="empty">–</div>'}</div>`).join('')}</div>`;
    document.querySelectorAll('.kc.go').forEach(el=>el.onclick=ev=>{if(ev.metaKey||ev.ctrlKey||ev.shiftKey||ev.button===1)return;ev.preventDefault();openVid(el.dataset.lk);});
    document.querySelectorAll('.tab').forEach(b=>b.onclick=()=>{cur=b.dataset.p;pin=true;render(D);});wire();}
  /* a jóváhagyó oldal a portál saját ablakában (Ervin, 2026-12-15): ugyanarról a címről töltődik (/KÓD), bezáráskor a tábla frissül */
  function openVid(lk){let u;try{u=new URL(lk,location.href);}catch(e){return;}const src=u.pathname+u.search;
    const o=document.createElement('div');o.id='vov';o.innerHTML=`<div class="vbox"><button type="button" class="vx" aria-label="Bezárás">✕ Bezárás</button><iframe src="${esc(src)}" title="Videó" allow="autoplay; fullscreen; clipboard-write" allowfullscreen></iframe></div>`;
    document.body.appendChild(o);document.body.style.overflow='hidden';
    const close=()=>{o.remove();document.body.style.overflow='';document.removeEventListener('keydown',esc_);load();};const esc_=e=>{if(e.key==='Escape')close();};
    o.querySelector('.vx').onclick=close;o.onclick=e=>{if(e.target===o)close();};document.addEventListener('keydown',esc_);}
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
