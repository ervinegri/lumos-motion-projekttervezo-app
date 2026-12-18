/* Ügyfélportál sötét mód – a <head>-ben fut, MIELŐTT az oldal kirajzolódik, így frissítéskor nem villan fehéren (Ervin, 2026-12-18).
   A CSP nem enged beágyazott szkriptet, ezért külön fájl. A jóváhagyó oldalon csak a portálba ágyazva (iframe) érvényes. */
(function(){try{var h=document.documentElement,emb=window.top!==window;var cs=document.currentScript;if(cs&&cs.dataset.emb&&!emb)return;if(localStorage.getItem('lm_pdark')==='1')h.classList.add('pdark');}catch(e){}})();
