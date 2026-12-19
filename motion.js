/* Mozgás az egész appban (Ervin, 2026-12-19: „nem csak a naptárhoz kellenének az új animációk, hanem mindenhez – az app struktúráján ne változtass”).
   Csak megjelenés: a felület szerkezete, adatai, működése változatlan. Minden rövid (0,2–0,5 mp), és a rendszer „kevesebb mozgás” beállításánál kikapcsol.
   – nézetváltás (fül, projekt, hónap): a nézet elemei finoman, egymás után úsznak be; a listák első sorai, a kártyák, az idővonal sávjai is
   – összesítő számok (csempék): felpörögnek az új értékre
   – felugró ablak: lágy nyitás; lenyitott szakasz: a tartalma beúszik
   A beúszás Web Animations API-val megy (nem osztállyal), így egy közben érkező újrarajzolás nem villantja újra a tartalmat. */
const MOTION={key:null,nums:{},clickAt:0};
const M_EASE='cubic-bezier(.2,.8,.2,1)';
function motionOff(){try{return matchMedia('(prefers-reduced-motion: reduce)').matches;}catch(e){return true;}}
function mAnim(el,frames,opt){try{if(el&&el.animate)return el.animate(frames,Object.assign({easing:M_EASE,fill:'backwards'},opt));}catch(e){}return null;}
function motionKey(){const c=S.cal||{};return [S.tab,S.projectId||'',S.payMonth||'',c.month||'',c.mode||'',S.salesMonth||''].join('|');}

/* render() végén hívódik */
function motionAfterRender(){
  const V=document.getElementById('view');if(!V)return;
  if(MOTION.dim){MOTION.dim=0;V.style.opacity='';setTimeout(()=>{V.style.transition='';},150);}
  if(motionOff()||typeof S==='undefined')return;
  const k=motionKey(),first=MOTION.key===null,enter=k!==MOTION.key;MOTION.key=k;
  motionNums(enter);
  if(!enter||first&&document.documentElement.classList.contains('booting'))return;
  /* a nézet fő részei egymás után */
  const top=[...V.children].filter(c=>c.offsetHeight>0).slice(0,9);
  /* a képernyő aljáig méretezett görgető keretek (naptár idővonala, fizetések tábla) csak elhalványulnak, nem csúsznak: a magasságukat a render épp most méri */
  top.forEach((c,i)=>{const fixed=c.matches('.tl-wrap,.pay-wrap')||c.querySelector(':scope .tl-wrap,:scope .pay-wrap');mAnim(c,fixed?[{opacity:0},{opacity:1}]:[{opacity:0,transform:'translateY(10px)'},{opacity:1,transform:'none'}],{duration:170,delay:i*22});});
  const base=Math.min(top.length,4)*22;
  /* listák, kártyák: az első néhány sor / kártya kis késéssel */
  /* listák, kártyák: MINDEN sor / kártya beúszik (nem csak az első néhány); hosszú listánál a lépcső rövidül, így az egész legfeljebb kb. 0,3 mp alatt lefut */
  const stag=(sel,max,step,frames,dur)=>{const A=V.querySelectorAll(sel);if(!A.length||A.length>(max||70))return;   /* sok elemnél (pl. a teljes naptár) nem soronként – az ugyanúgy késleltetné a megjelenést */
    const L=[...A].filter(e=>e.offsetHeight>0);if(!L.length)return;const st=Math.min(step,300/L.length);L.forEach((e,i)=>mAnim(e,frames,{duration:dur||160,delay:base/2+i*st}));};
  const up=[{opacity:0,transform:'translateY(6px)'},{opacity:1,transform:'none'}];
  stag('.issues>.issue',0,15,up);
  stag(':is(.tbl-wrap,.sheet-wrap,.pay-wrap,.dock-wrap) table>:is(tbody,tfoot)>tr',0,11,[{opacity:0},{opacity:1}],130);
  stag('.dl-card',0,15,up);
  stag('.bd-card',0,15,up);
  stag('.tiles>.tile',0,20,up);
  /* idővonal és naptár sávjai: balról kirajzolódnak */
  stag('.tl .cal-chip',0,6,[{clipPath:'inset(0 100% 0 0 round 6px)'},{clipPath:'inset(0 0 0 0 round 6px)'}],260);
  /* haladásjelző csíkok (videók jóváhagyása) */
  stag('.pt-vbar',0,15,[{clipPath:'inset(0 100% 0 0)'},{clipPath:'inset(0 0 0 0)'}],300);
}

/* összesítő számok: az előző értékről (nézetváltáskor nulláról) felpörögnek */
function motionNums(enter){
  const V=document.getElementById('view');if(!V)return;
  V.querySelectorAll('.tile-n').forEach((el,i)=>{
    if(el.children.length)return;
    const tx=el.textContent,m=tx.match(/^([^\d-]*)(-?\d[\d\u00a0\u202f .]*\d|-?\d)(.*)$/s);if(!m)return;
    const to=parseInt(m[2].replace(/[^\d-]/g,''),10);if(!isFinite(to))return;
    const key=MOTION.key+'#'+i,prev=MOTION.nums[key];MOTION.nums[key]=to;
    const from=enter?0:prev;if(from===undefined||from===to||Math.abs(to)<2&&enter)return;
    const sep=(m[2].match(/[\u00a0\u202f ]/)||[' '])[0];
    const fmt=v=>String(Math.abs(v)).replace(/\B(?=(\d{3})+(?!\d))/g,sep);
    const t0=performance.now(),dur=enter?650:450;
    const step=t=>{if(!el.isConnected)return;const q=Math.min(1,(t-t0)/dur),v=Math.round(from+(to-from)*(1-Math.pow(1-q,3)));
      el.textContent=m[1]+(v<0?'-':'')+fmt(v)+m[3];if(q<1)requestAnimationFrame(step);else el.textContent=tx;};
    requestAnimationFrame(step);
    if(!enter)mAnim(el,[{transform:'scale(1)'},{transform:'scale(1.06)'},{transform:'scale(1)'}],{duration:380,fill:'none'});
  });
}

/* felugró ablak nyitása: lágy beúszás (csak amikor tényleg most nyílik, nem tartalomcserénél) */
(function(){if(typeof document==='undefined'||typeof MutationObserver==='undefined')return;
  const go=()=>{const R=document.getElementById('modalRoot');if(!R){setTimeout(go,300);return;}let had=!!R.querySelector('.modal');
    new MutationObserver(()=>{const m=R.querySelector('.modal');if(m&&!had&&!motionOff()){const b=m.querySelector('.mbox');
      mAnim(m,[{backgroundColor:'rgba(0,0,0,0)'},{}],{duration:220});
      if(b)mAnim(b,[{opacity:0,transform:'translateY(12px) scale(.985)'},{opacity:1,transform:'none'}],{duration:260});}
      had=!!m;}).observe(R,{childList:true});};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',go);else go();
  /* lenyitott szakasz: a tartalma beúszik – csak kattintásra (a mentett nyitott állapot visszaállításánál nem) */
  document.addEventListener('click',e=>{if(e.target.closest&&e.target.closest('summary'))MOTION.clickAt=Date.now();},true);
  document.addEventListener('toggle',e=>{const d=e.target;if(!d||d.tagName!=='DETAILS'||!d.open||motionOff()||Date.now()-MOTION.clickAt>600)return;
    [...d.children].filter(c=>c.tagName!=='SUMMARY').slice(0,8).forEach((c,i)=>mAnim(c,[{opacity:0,transform:'translateY(-6px)'},{opacity:1,transform:'none'}],{duration:260,delay:i*35}));},true);
})();

/* fülváltás: a kattintott fül azonnal kiválasztottá válik, a régi tartalom elhalványul – a render a következő képkockában jön.
   true: a hívó halassza el a renderelést; false: azonnal rajzoljon (pl. nem a felső menüből jött a kattintás). */
function motionTabPress(b){
  try{const nav=b&&b.closest&&b.closest('.tabs');if(!nav||!b.dataset.tab)return false;
    nav.querySelectorAll('[aria-selected]').forEach(x=>x.setAttribute('aria-selected',x===b?'true':'false'));
    try{tabSlide();}catch(e){}
    const V=document.getElementById('view');if(V){V.style.transition='opacity .12s';V.style.opacity='.45';MOTION.dim=1;}
    return true;}catch(e){return false;}
}
