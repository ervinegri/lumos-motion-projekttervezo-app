/* Telefonon (érintés) saját, letisztult lejátszó-felület: az iOS beépített vezérlői és a sötétítés nem kapcsolható ki, ezért a `controls` helyett
   saját gombok vannak: lejátszás közben semmi nem takarja a képet (csak vékony előrehaladás-vonal), koppintásra szünetel, és ilyenkor előjön a ▶, a csúszka és a teljes képernyő gomb */
(function(){if(!matchMedia('(hover:none)').matches)return;
  {const st=document.createElement('style');st.textContent=".cu{position:absolute;z-index:4;pointer-events:none;border-radius:12px;overflow:hidden}\n.cu .cu-play{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:68px;height:68px;border-radius:50%;border:0;background:rgba(0,0,0,.5);color:#fff;font-size:28px;line-height:68px;padding:0 0 0 5px;pointer-events:auto}\n.cu .cu-bar{position:absolute;left:0;right:0;bottom:0;display:flex;align-items:center;gap:8px;padding:8px 10px;background:linear-gradient(transparent,rgba(0,0,0,.55));color:#fff;font-size:12px;pointer-events:auto}\n.cu .cu-r{touch-action:none;flex:1;min-width:0;accent-color:#fff}.cu .cu-fs{background:none;border:0;color:#fff;font-size:18px;padding:0 2px}\n.cu .cu-line{position:absolute;left:0;right:0;bottom:0;height:3px;background:rgba(255,255,255,.25);display:none}.cu .cu-line i{display:block;height:100%;background:#fff}\n.cu.pl .cu-play,.cu.pl .cu-bar{display:none}.cu.pl .cu-line{display:block}";document.head.appendChild(st);}
  const fmt=t=>{t=Math.max(0,Math.floor(t||0));return Math.floor(t/60)+':'+String(t%60).padStart(2,'0');};
  function setup(v){if(v._cu||!v.parentElement)return;v._cu=1;v.removeAttribute('controls');
    const p=v.parentElement;if(!p)return;if(getComputedStyle(p).position==='static')p.style.position='relative';
    const o=document.createElement('div');o.className='cu';o.innerHTML='<button type="button" class="cu-play" aria-label="Lejátszás">▶</button><div class="cu-bar"><span class="cu-t">0:00</span><input type="range" class="cu-r" min="0" max="1000" value="0" aria-label="Tekerés"><span class="cu-d">0:00</span><button type="button" class="cu-fs" aria-label="Teljes képernyő">⛶</button></div><div class="cu-line"><i></i></div>';
    p.appendChild(o);const r=o.querySelector('.cu-r'),line=o.querySelector('.cu-line i');let drag=0;
    const pos=()=>{if(!v.isConnected){o.remove();return;}o.style.cssText='left:'+v.offsetLeft+'px;top:'+v.offsetTop+'px;width:'+v.offsetWidth+'px;height:'+v.offsetHeight+'px';};
    const upd=()=>{pos();o.classList.toggle('pl',!v.paused&&!v.ended);const d=v.duration||0,c=v.currentTime||0;o.querySelector('.cu-t').textContent=fmt(c);o.querySelector('.cu-d').textContent=fmt(d);
      if(!drag&&d)r.value=Math.round(c/d*1000);line.style.width=(d?c/d*100:0)+'%';};
    ['timeupdate','play','playing','pause','ended','loadedmetadata','durationchange','seeked','emptied'].forEach(n=>v.addEventListener(n,upd));addEventListener('resize',upd);upd();setTimeout(upd,300);setTimeout(upd,1200);
    const tog=()=>{if(v.paused||v.ended)v.play().catch(()=>{});else v.pause();};
    o.querySelector('.cu-play').onclick=e=>{e.stopPropagation();tog();};
    /* tekerés: egyszerre csak egy ugrás (a közben érkező kérés megvárja az előzőt) – különben a telefon böngészője elveszíti a pozíciót */
    let pend=null;const go=t=>{if(v.seeking){pend=t;return;}pend=null;try{v.currentTime=t;}catch(_){}};
    v.addEventListener('seeked',()=>{if(pend!=null){const t=pend;pend=null;if(Math.abs(t-v.currentTime)>0.02)go(t);}if(!pend&&drag===2)drag=0;upd();});
    r.addEventListener('input',()=>{drag=1;if(v.duration)go(r.value/1000*v.duration);o.querySelector('.cu-t').textContent=fmt(r.value/1000*(v.duration||0));});
    r.addEventListener('change',()=>{if(v.duration)go(r.value/1000*v.duration);drag=2;setTimeout(()=>{if(drag===2&&!v.seeking){drag=0;upd();}},700);});
    o.querySelector('.cu-fs').onclick=e=>{e.stopPropagation();try{if(v.webkitEnterFullscreen)v.webkitEnterFullscreen();else if(v.requestFullscreen)v.requestFullscreen();}catch(_){}};}
  /* koppintás a képen (érintés): indít / megállít – a lejátszó egész területén, a saját gombokon kívül (a vidScrub érintést nem kezel) */
  let dn=null;
  document.addEventListener('pointerdown',e=>{dn=e.pointerType==='touch'?{x:e.clientX,y:e.clientY,t:Date.now()}:null;},true);
  document.addEventListener('pointerup',e=>{const d=dn;dn=null;if(!d||e.pointerType!=='touch'||Math.abs(e.clientX-d.x)>10||Math.abs(e.clientY-d.y)>10||Date.now()-d.t>600)return;
    if(window._vvPinMode||(e.target.closest&&e.target.closest('.cu-play,.cu-bar,button,input,a,.vv-pin')))return;
    const v=[...document.querySelectorAll('video')].find(x=>x._cu&&x.isConnected&&(()=>{const q=x.getBoundingClientRect();return e.clientX>=q.left&&e.clientX<=q.right&&e.clientY>=q.top&&e.clientY<=q.bottom;})());if(!v)return;const r=v.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)return;
    if(v.paused||v.ended)v.play().catch(()=>{});else v.pause();},true);
  const scan=()=>document.querySelectorAll('video[controls],video').forEach(setup);
  new MutationObserver(scan).observe(document.body,{childList:true,subtree:true});scan();
})();
