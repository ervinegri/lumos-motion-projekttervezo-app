/* Bérkalkulátor (Pénzügyek → Bérkalkulátor, csak az ügyvezetőnek)
   A projekt nettó összegéből kiszámolja a csúszkával / beírással megadott százalékú alkalmazotti bért,
   valamint a bér levonása után megmaradó részt. Az utolsó értékek a böngészőben megmaradnak. */
const BK_KEY='lpm-berkalk-v1';
const bkClean=s=>String(s==null?'':s).replace(/[\s  ]/g,'').replace(',','.');
const bkNum=s=>{const v=parseFloat(bkClean(s));return isFinite(v)&&v>0?v:0;};
const bkPct=s=>Math.min(100,bkNum(s));
const BK_AMIN=80000,BK_AMAX=500000,BK_PMIN=20,BK_PMAXP=50;   /* csúszkák: 80 e – 500 e Ft (10 000-esével), 20–50 % */
function bkState(){let s=null;try{s=JSON.parse(localStorage.getItem(BK_KEY)||'null');}catch(e){}
  return {a:s&&+s.a>0?+s.a:200000,c:s&&+s.c>0?Math.min(100,+s.c):45};}
const bkFill=el=>{if(!el)return;const mn=+el.min,mx=+el.max;el.style.setProperty('--p',((+el.value-mn)/(mx-mn)*100)+'%');};   /* a csúszka bal oldala kitöltve */
const bkPctTxt=c=>String(Math.round(c*10)/10).replace('.',',');   /* legfeljebb egy tizedes */
const bkWMin=a=>Math.ceil(a*BK_PMIN/100/5000)*5000,bkWMax=a=>Math.max(bkWMin(a),Math.floor(a*BK_PMAXP/100/5000)*5000);   /* a bér csúszkája a 20–50 %-nak megfelelő sáv, 5 000 Ft-os lépésekkel (kerek összegek) */
const bkFmtInt=t=>{const pos=t.value.length-(t.selectionStart==null?t.value.length:t.selectionStart);   /* ezres tagolás gépelés közben, a kurzor a helyén marad */
  const raw=bkClean(t.value).replace(/[^\d.]/g,''),[i,d]=raw.split('.');t.value=i?nf.format(+i)+(d!==undefined?','+d.slice(0,2):''):'';
  const p=Math.max(0,t.value.length-pos);try{t.setSelectionRange(p,p);}catch(_){}};
function bkSave(a,c){try{localStorage.setItem(BK_KEY,JSON.stringify({a,c}));}catch(e){}}
function viewBerkalk(){
  if(!isAdmin())return `<div class="panel">${empty('Ehhez nincs jogosultságod.')}</div>`;
  const st=bkState(),a=st.a,c=st.c,cw=a*c/100,pv=Math.max(BK_PMIN,Math.min(c,BK_PMAXP)),wmn=bkWMin(a),wmx=bkWMax(a),wv=Math.max(wmn,Math.min(Math.round(cw),wmx));
  return `<div class="page-head"><div class="grow"><div class="ph-ttl"><h2>Bérkalkulátor</h2></div></div></div>
  <div class="bk-wrap">
    <div class="bk-hero">
      <label for="bk-amt">Projekt összege (nettó)</label>
      <div class="bk-box"><input id="bk-amt" data-bk="amt" inputmode="decimal" autocomplete="off" maxlength="16" value="${esc(nf.format(a))}"><span>Ft</span></div>
      <input class="bk-rng" id="bk-rng" type="range" data-bk="rng" min="${BK_AMIN}" max="${BK_AMAX}" step="10000" value="${Math.max(BK_AMIN,Math.min(a,BK_AMAX))}" style="--p:${(Math.max(BK_AMIN,Math.min(a,BK_AMAX))-BK_AMIN)/(BK_AMAX-BK_AMIN)*100}%" aria-label="Projekt összege csúszkával">
    </div>
    <div class="bk-res bk-custom">
      <label class="bk-lbl" for="bk-cp">Százalék</label>
      <div class="bk-row"><input class="bk-rng" id="bk-cr" type="range" data-bk="crng" min="${BK_PMIN}" max="${BK_PMAXP}" step="1" value="${pv}" style="--p:${(pv-BK_PMIN)/(BK_PMAXP-BK_PMIN)*100}%" aria-label="Százalék csúszkával"><span class="bk-p"><input id="bk-cp" data-bk="pct" inputmode="decimal" autocomplete="off" maxlength="5" value="${esc(bkPctTxt(c))}"> %</span></div>
    </div>
    <div class="bk-res bk-custom">
      <label class="bk-lbl" for="bk-cv">Alkalmazotti bér (nettó)</label>
      <div class="bk-box bk-wbox"><input id="bk-cv" data-bk="wage" inputmode="decimal" autocomplete="off" maxlength="16" value="${esc(nf.format(Math.round(cw)))}"><span>Ft</span></div>
      <input class="bk-rng" id="bk-wr" type="range" data-bk="wrng" aria-label="Nettó bér csúszkával" min="${wmn}" max="${wmx}" step="5000" value="${wv}" style="--p:${wmx>wmn?(wv-wmn)/(wmx-wmn)*100:0}%">
      <div class="bk-k"><span></span><span id="bk-ck">Egyéb: ${huf(a-cw)}</span></div>
    </div>
    <button class="btn primary w bk-copy" type="button" data-bk-copy="1">Eredmény másolása</button>
    <p class="bk-note">A bért és a százalékot is állíthatod, a másik ehhez igazodik. Az „Egyéb” a projekt összegéből a bér levonása után megmaradó rész.</p>
  </div>`;}
function bkUpdate(src){const ai=document.getElementById('bk-amt'),ci=document.getElementById('bk-cp'),wi=document.getElementById('bk-cv');if(!ai||!ci)return;
  const a=bkNum(ai.value);let c=bkPct(ci.value);
  if(src==='wage'&&wi){const w=bkNum(wi.value);c=a?Math.min(100,w/a*100):0;ci.value=bkPctTxt(c);}   /* a bért módosítva a százalék számolódik */
  const cw=src==='wage'&&wi?Math.min(bkNum(wi.value),a):a*c/100;
  const ck=document.getElementById('bk-ck'),rg=document.getElementById('bk-rng'),cr=document.getElementById('bk-cr'),wr=document.getElementById('bk-wr');
  if(wi&&src!=='wage')wi.value=nf.format(Math.round(cw));if(ck)ck.textContent='Egyéb: '+huf(a-cw);
  if(rg&&document.activeElement!==rg)rg.value=String(Math.max(BK_AMIN,Math.min(a,BK_AMAX)));
  if(cr&&document.activeElement!==cr)cr.value=String(Math.max(BK_PMIN,Math.min(c,BK_PMAXP)));
  if(wr){wr.min=String(bkWMin(a));wr.max=String(bkWMax(a));if(document.activeElement!==wr)wr.value=String(Math.max(bkWMin(a),Math.min(Math.round(cw),bkWMax(a))));}
  bkFill(rg);bkFill(cr);bkFill(wr);
  bkSave(a,c);}
function bkText(){const ai=document.getElementById('bk-amt'),ci=document.getElementById('bk-cp');const wi=document.getElementById('bk-cv'),a=bkNum(ai&&ai.value),c=bkPct(ci&&ci.value),w=wi?bkNum(wi.value):a*c/100;
  return [`Projekt (nettó): ${huf(a)}`,`Nettó bér (${bkPctTxt(c)}%): ${huf(w)}`,`Egyéb: ${huf(a-w)}`].join('\n');}
document.addEventListener('input',e=>{const t=e.target;if(!t||!t.dataset||!t.dataset.bk)return;const k=t.dataset.bk;let src='';
  if(k==='amt')bkFmtInt(t);
  else if(k==='wage'){bkFmtInt(t);src='wage';}
  else if(k==='rng'){const ai=document.getElementById('bk-amt');if(ai)ai.value=nf.format(+t.value);}
  else if(k==='crng'){const ci=document.getElementById('bk-cp');if(ci)ci.value=String(+t.value);}
  else if(k==='wrng'){const wi=document.getElementById('bk-cv');if(wi)wi.value=nf.format(+t.value);src='wage';}
  else if(bkNum(t.value)>100){t.value='100';toast('A százalék legfeljebb 100 lehet.');}
  bkUpdate(src);});
document.addEventListener('focusin',e=>{const t=e.target;if(t&&t.dataset&&(t.dataset.bk==='amt'||t.dataset.bk==='wage'))setTimeout(()=>{try{t.select();}catch(_){}},0);});
document.addEventListener('click',async e=>{const t=e.target&&e.target.closest?e.target:null;if(!t)return;
  if(t.closest('[data-bk-copy]')){try{await navigator.clipboard.writeText(bkText());toast('✓ Kimásolva');}catch(_){toast('A másolás itt nem sikerült.',true);}}});
