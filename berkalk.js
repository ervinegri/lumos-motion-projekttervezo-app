/* Bérkalkulátor (Pénzügyek → Bérkalkulátor, csak az ügyvezetőnek)
   A projekt nettó összegéből kiszámolja a csúszkával / beírással megadott százalékú alkalmazotti bért,
   valamint a bér levonása után megmaradó részt. Az utolsó értékek a böngészőben megmaradnak. */
const BK_KEY='lpm-berkalk-v1',BK_PKEY='lpm-berkalk-presets',BK_PRESETS_DEF=[120000,150000,180000,200000,300000,400000],BK_PMAX=8;
/* A gyorsgombok az ügyvezető pénzügyi beállításaiban vannak (minden eszközén ugyanazok); a böngészőben is megmarad egy másolat, hogy azonnal látszódjanak */
function bkPresets(){const sv=S.fin&&S.fin.settings&&Array.isArray(S.fin.settings.bkPresets)?S.fin.settings.bkPresets:null;
  if(sv){try{localStorage.setItem(BK_PKEY,JSON.stringify(sv));}catch(e){}return sv;}
  try{const l=JSON.parse(localStorage.getItem(BK_PKEY)||'null');if(Array.isArray(l))return l;}catch(e){}
  return BK_PRESETS_DEF;}
const bkClean=s=>String(s==null?'':s).replace(/[\s  ]/g,'').replace(',','.');
const bkNum=s=>{const v=parseFloat(bkClean(s));return isFinite(v)&&v>0?v:0;};
const bkPct=s=>Math.min(100,bkNum(s));
const BK_AMIN=80000,BK_AMAX=500000,BK_PMIN=20,BK_PMAXP=50;   /* csúszkák: 80 e – 500 e Ft (10 000-esével), 20–50 % */
const bkShort=n=>n>=1e6&&n%1e4===0?String(n/1e6).replace('.',',')+' M':n%1000===0?nf.format(n/1000)+' e':nf.format(n);
function bkState(){let s=null;try{s=JSON.parse(localStorage.getItem(BK_KEY)||'null');}catch(e){}
  return {a:s&&+s.a>0?+s.a:200000,c:s&&+s.c>0?Math.min(100,+s.c):45};}
function bkSave(a,c){try{localStorage.setItem(BK_KEY,JSON.stringify({a,c}));}catch(e){}}
function viewBerkalk(){
  if(!isAdmin())return `<div class="panel">${empty('Ehhez nincs jogosultságod.')}</div>`;
  if(typeof finOn==='function'&&finOn()&&!S.fin&&!S._bkFinLoad){S._bkFinLoad=true;setTimeout(()=>{Promise.resolve(finLoad()).then(()=>{if(S.tab==='berkalk')render(true);}).catch(()=>{});},0);}   /* a gyorsgombok a pénzügyi beállításokból jönnek */
  const st=bkState(),a=st.a,c=st.c,cw=a*c/100,pr=bkPresets();
  return `<div class="page-head"><div class="grow"><div class="ph-ttl"><h2>Bérkalkulátor</h2></div></div></div>
  <div class="bk-wrap">
    <div class="bk-hero">
      <label for="bk-amt">Projekt összege (nettó)</label>
      <div class="bk-box"><input id="bk-amt" data-bk="amt" inputmode="decimal" autocomplete="off" maxlength="16" value="${esc(nf.format(a))}"><span>Ft</span></div>
      <input class="bk-rng" id="bk-rng" type="range" data-bk="rng" min="${BK_AMIN}" max="${BK_AMAX}" step="10000" value="${Math.max(BK_AMIN,Math.min(a,BK_AMAX))}" aria-label="Projekt összege csúszkával">
      <div class="bk-chips">${pr.map(p=>`<button class="bk-chip" type="button" data-bk-preset="${p}">${bkShort(p)}</button>`).join('')}<button class="bk-chip bk-chip-ed" type="button" data-bk-edit="1" title="Gyorsgombok módosítása" aria-label="Gyorsgombok módosítása">✏️</button></div>
    </div>
    <h3 class="bk-h">Alkalmazotti bér (nettó)</h3>
    <div class="bk-res bk-custom">
      <div class="bk-t"><span class="bk-p"><input id="bk-cp" data-bk="pct" inputmode="decimal" autocomplete="off" maxlength="5" value="${esc(String(c).replace('.',','))}" aria-label="Saját százalék"> %</span><b class="bk-v" id="bk-cv">${huf(cw)}</b></div>
      <input class="bk-rng" id="bk-cr" type="range" data-bk="crng" min="${BK_PMIN}" max="${BK_PMAXP}" step="1" value="${Math.max(BK_PMIN,Math.min(c,BK_PMAXP))}" aria-label="Saját százalék csúszkával">
      <div class="bk-k"><span></span><span id="bk-ck">Egyéb: ${huf(a-cw)}</span></div>
    </div>
    <button class="btn primary w bk-copy" type="button" data-bk-copy="1">Eredmény másolása</button>
    <p class="bk-note">A bér a projekt összegének megadott százaléka; az „Egyéb” a projekt összegéből a bér levonása után megmaradó rész.</p>
  </div>`;}
function bkUpdate(){const ai=document.getElementById('bk-amt'),ci=document.getElementById('bk-cp');if(!ai||!ci)return;
  const a=bkNum(ai.value),c=bkPct(ci.value),cw=a*c/100;
  const cv=document.getElementById('bk-cv'),ck=document.getElementById('bk-ck'),rg=document.getElementById('bk-rng'),cr=document.getElementById('bk-cr');
  if(cv)cv.textContent=huf(cw);if(ck)ck.textContent='Egyéb: '+huf(a-cw);
  if(rg&&document.activeElement!==rg)rg.value=String(Math.max(BK_AMIN,Math.min(a,BK_AMAX)));if(cr&&document.activeElement!==cr)cr.value=String(Math.max(BK_PMIN,Math.min(c,BK_PMAXP)));
  bkSave(a,c);}
function bkText(){const ai=document.getElementById('bk-amt'),ci=document.getElementById('bk-cp');const a=bkNum(ai&&ai.value),c=bkPct(ci&&ci.value);
  return [`Projekt (nettó): ${huf(a)}`].concat([`${String(c).replace('.',',')}%: ${huf(a*c/100)}`]).join('\n');}
document.addEventListener('input',e=>{const t=e.target;if(!t||!t.dataset||!t.dataset.bk)return;
  if(t.dataset.bk==='amt'){   /* ezres tagolás gépelés közben, a kurzor a helyén marad */
    const pos=t.value.length-(t.selectionStart==null?t.value.length:t.selectionStart);
    const raw=bkClean(t.value).replace(/[^\d.]/g,''),[i,d]=raw.split('.');
    t.value=i?nf.format(+i)+(d!==undefined?','+d.slice(0,2):''):'';
    const p=Math.max(0,t.value.length-pos);try{t.setSelectionRange(p,p);}catch(_){}}
  else if(t.dataset.bk==='rng'){const ai=document.getElementById('bk-amt');if(ai)ai.value=nf.format(+t.value);}
  else if(t.dataset.bk==='crng'){const ci=document.getElementById('bk-cp');if(ci)ci.value=String(+t.value);}
  else if(bkNum(t.value)>100){t.value='100';toast('A százalék legfeljebb 100 lehet.');}
  bkUpdate();});
document.addEventListener('focusin',e=>{const t=e.target;if(t&&t.dataset&&t.dataset.bk==='amt')setTimeout(()=>{try{t.select();}catch(_){}},0);});
document.addEventListener('click',async e=>{const t=e.target&&e.target.closest?e.target:null;if(!t)return;
  const pb=t.closest('[data-bk-preset]');if(pb){const ai=document.getElementById('bk-amt');if(ai){ai.value=nf.format(+pb.dataset.bkPreset);bkUpdate();}return;}
  if(t.closest('[data-bk-copy]')){try{await navigator.clipboard.writeText(bkText());toast('✓ Kimásolva');}catch(_){toast('A másolás itt nem sikerült.',true);}}});
/* Gyorsgombok módosítása: az összegek ezer forintban; az üresen hagyott mező nem lesz gomb */
function bkEditModal(){const pr=bkPresets(),v=i=>pr[i]!=null?String(pr[i]/1000).replace('.',','):'';
  openModal('Gyorsgombok módosítása',`<p class="hint" style="margin:0 0 10px">Az összegeket ezer forintban add meg (nettó), pl. 120 = 120 000 Ft. Az üresen hagyott mezőből nem lesz gomb.</p>
  <div class="fields">${Array.from({length:BK_PMAX},(_,i)=>`<div class="field"><label for="m-bkp${i}">${i+1}. gomb (ezer Ft)</label><input class="inp" id="m-bkp${i}" name="bkp${i}" inputmode="decimal" autocomplete="off" maxlength="9" value="${esc(v(i))}"></div>`).join('')}</div>`,
  {left:`<button type="button" class="btn outline small" data-bk-reset="1">Alapértékek</button>`,submitLabel:'Mentés',submit:async fd=>{
    const l=[];for(let i=0;i<BK_PMAX;i++){const raw=String(fd.get('bkp'+i)||'').trim();if(!raw)continue;const n=bkNum(raw);if(!n){toast(`A(z) ${i+1}. gomb összege nem érvényes szám.`,true);return;}l.push(Math.round(n*1000));}
    if(!l.length){toast('Legalább egy gyorsgomb kell.',true);return;}
    if(typeof finOn==='function'&&finOn()){if(!await finCall('finSettings',{bkPresets:l},'Gyorsgombok mentve'))return;}
    else{try{localStorage.setItem(BK_PKEY,JSON.stringify(l));}catch(e){}toast('Gyorsgombok mentve');}
    closeModal();render(true);}});}
document.addEventListener('click',e=>{const t=e.target&&e.target.closest?e.target:null;if(!t)return;
  if(t.closest('[data-bk-edit]')){bkEditModal();return;}
  if(t.closest('[data-bk-reset]')){for(let i=0;i<BK_PMAX;i++){const f=document.getElementById('m-bkp'+i);if(f)f.value=BK_PRESETS_DEF[i]!=null?String(BK_PRESETS_DEF[i]/1000):'';}}});
