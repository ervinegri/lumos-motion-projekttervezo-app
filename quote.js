/* 📄 Árajánlat a lehetőségből (Értékesítés): tételek → előnézet (levél + PDF) → küldés az értékesítő nevével, címével és aláírásával, PDF melléklettel.
   A PDF a böngészőben készül (html2pdf, vendor), a levelet az Apps Script küldi (dealQuoteSend). */
const Q_VAT=27;
/* kiállító (Ervin, 2026-12-08): Lumos Motion Kft. (27% ÁFA) vagy Egri Ervin E.V. – alanyi adómentes, ÁFA nélkül.
   Csak az ügyvezető látja és küldheti így; a többi értékesítőnek a választó sem jelenik meg (a háttér is elutasítja). */
const qCeo=()=>typeof isAdmin==='function'&&isAdmin();
const qEv=q=>!!q&&q.issuer==='ev'&&qCeo();
/* a lehetőséghez utoljára választott kiállító megmarad: új ajánlatnál is ez töltődik be (ezen a gépen azonnal, másikon a kiküldött / mentett ajánlatból) */
const Q_ISS='lpm_q_issuer';
function qIssKeep(q){if(!q||!q.dealId||!qCeo())return;try{const m=JSON.parse(localStorage.getItem(Q_ISS)||'{}');if(qEv(q))m[q.dealId]='ev';else delete m[q.dealId];localStorage.setItem(Q_ISS,JSON.stringify(m));}catch(e){}}
function qIssInit(q){if(!q||!qCeo())return;let v='';try{v=(JSON.parse(localStorage.getItem(Q_ISS)||'{}')||{})[q.dealId]||'';}catch(e){}
  if(v==='ev'){q.issuer='ev';return;}
  if(typeof qsGet==='function')qsGet(q.dealId).then(r=>{if(r&&r.q&&r.q.issuer==='ev'&&S.q===q&&!q._issTouched){q.issuer='ev';qIssKeep(q);if($('q-to'))qEdit(true);}}).catch(()=>{});
  call('quoteDraft',{dealId:q.dealId,op:'get'}).then(dr=>{if(dr&&dr.q&&dr.q.issuer==='ev'&&S.q===q&&!q._issTouched){q.issuer='ev';if($('q-to'))qEdit(true);}}).catch(()=>{});}
const qIssuerName=q=>qEv(q)?'Egri Ervin E.V.':'Lumos Motion Kft.';
/* a kalkulátorból átvett tételek rövid, ügyfélnek szóló leírása */
function qDescOf(r,n){let name=String(r.name||'').trim();const det=String(r.detail||''),hrs=+r.hours||+((/(\d+)\s*óra/.exec(det)||[])[1])||0,ops=+r.ops||+((/^(\d+)\s*fő/.exec(String(r.qty||''))||[])[1])||0;let d='';
  const db=n+' db';
  if(/^Aftermovie/i.test(name))d=db+', 90–120 másodperces rendezvényösszefoglaló videó';
  else if(/Interjú|Imázs/i.test(name))d=db+' interjú- vagy imázsfilm, külön mikrofonnal rögzítve';
  else if(/Short.*40.?60/i.test(name))d=db+', 40–60 másodperces közösségi média videó';
  else if(/Short.*20.?40/i.test(name))d=db+', 20–40 másodperces közösségi média videó';
  else if(/^Profi fotó/i.test(name)){const m=/\((\d+)\s*db/.exec(name);name='Profi fotózás';d=(m?m[1]+' db ':'')+'válogatott fotó átadása';}
  else if(/^Operatőri (szolgáltatások|munka)/i.test(name))d=[ops?ops+' fő operatőr':'',hrs?hrs+' óra rendelkezésre állás':''].filter(Boolean).join(', ');
  else if(/^Előadások utómunkája/i.test(name))d=hrs?'Az előadások teljes anyagának vágása ('+hrs+' óra felvétel)':'';
  else if(/^Kivágások/i.test(name))d=db+', 40–60 másodperces klip feliratozással';
  else if(/^Feliratozás/i.test(name))d=db+' videó feliratozása (SRT és beégetett)';
  else if(/^Short videók vágása/i.test(name))d=db+' rövid videó: vágás, színezés, zene, feliratozás';
  else if(/^Forgatókönyv/i.test(name))d=db+' videó szövege és jelenetei';
  else if(/^Vágó a helyszín/i.test(name))d='Már a rendezvény napján posztolható videók';
  else if(/Drón/i.test(name))d='Légifelvételek képesített pilótával';
  else if(/^Timelapse/i.test(name))d='Gyorsított videó a helyszín megteléséről';
  else if(/^POV/i.test(name))d='Első személyű, „ott-lét” felvételek';
  else if(/Nyersanyag megvásárlása/i.test(name))d='Minden felvétel szerkesztetlenül, eredeti minőségben';
  else if(/Nyersanyag tárolása/i.test(name))d='5 évig, biztonsági mentéssel';
  else if(/Villámgyors/i.test(name))d='Az első változat 24 órán belül';
  else if(/Élő közvetítés/i.test(name))d='Kivetítőre vagy YouTube / Facebook / LinkedIn felé';
  else if(/^Kiszállás/i.test(name))d=det&&!/Ft/.test(det)?det:'';
  else if(det&&!/Ft|×/.test(det))d=det;
  return {name,desc:d};}
const Q_SRC={rendezvenyvideok:'Kreatív videózás és fotózás','eloadas-rogzites':'Előadás rögzítés','short-videok':'Short videók'};   // kalkulátor → opció neve
const qFt=n=>String(Math.round(num(n))).replace(/\B(?=(\d{3})+(?!\d))/g,' ');
const qNum=v=>num(String(v==null?'':v).replace(/[^\d.,-]/g,'').replace(',','.'));
const Q_FX=['EUR','USD','GBP'];   // devizás ajánlat (az MNB napi árfolyamával, a fizetés forintban)
const qCurrency=q=>Q_FX.includes(q&&q.currency)?q.currency:'HUF';
const qLang=q=>['en','de'].includes(q&&q.lang)?q.lang:'hu';
function qMnbRate(q){
  const rate=Number(q.eurRate);
  return /^\d{4}-\d{2}-\d{2}$/.test(q.eurRateDate||'')&&rate>0&&rate<=1000000&&(q.eurRateCur||'EUR')===(Q_FX.includes(q.currency)?q.currency:'EUR')?rate:0;   // az árfolyam a választott devizáé
}
function qEurCents(value){
  const m=/^(-?)(\d*)(?:[.,](\d{0,2}))?$/.exec(String(value??'').replace(/\s/g,''));
  if(!m||!(m[2]||m[3]))return null;
  const cents=Number(m[2]+(m[3]||'').padEnd(2,'0'));
  return Number.isSafeInteger(cents)?(m[1]?-cents:cents):null;
}
const qRoundCents=n=>Math.sign(n)*Math.round(Math.abs(n)*(1+Number.EPSILON));
const qHufFromEur=(cents,rate)=>Math.round(cents*rate/100);
const qMoneyEn=new Intl.NumberFormat('en-GB',{minimumFractionDigits:2,maximumFractionDigits:2});
const qMoneyHu=new Intl.NumberFormat('hu-HU',{minimumFractionDigits:2,maximumFractionDigits:2});
const qMoneyDe=new Intl.NumberFormat('de-DE',{minimumFractionDigits:2,maximumFractionDigits:2}),qIntDe=new Intl.NumberFormat('de-DE',{maximumFractionDigits:0});
/* en: true / 'en' → „EUR 790.00”, 'de' → „790,00 EUR”, egyébként magyar: „790,00 EUR” / „292 063 Ft” */
function qMoney(n,currency,en=false){const L=en==='de'?'de':en?'en':'hu';
  if(Q_FX.includes(currency))return L==='en'?currency+' '+qMoneyEn.format(n/100):(L==='de'?qMoneyDe:qMoneyHu).format(n/100)+' '+currency;
  return L==='en'?'HUF '+qFtEn(n):L==='de'?qIntDe.format(Math.round(num(n)))+' HUF':qFt(n)+' Ft';
}
function qSentMoney(r,hufSuffix=' + ÁFA'){
  return Q_FX.includes(r.currency)&&Number(r.eurCents)
    ?qMoney(Number(r.eurCents),r.currency)+' (nettó)'
    :Number(r.total)?qMoney(r.total,'HUF')+(r.netOnly?' (nettó)':hufSuffix):'';
}
const qDate=d=>d.getFullYear()+'. '+String(d.getMonth()+1).padStart(2,'0')+'. '+String(d.getDate()).padStart(2,'0')+'.';
let H2P=null;const h2pLib=()=>H2P||(H2P=new Promise((ok,no)=>{if(window.html2pdf)return ok(window.html2pdf);const s=document.createElement('script');s.src='vendor/html2pdf.bundle.min.js';s.onload=()=>ok(window.html2pdf);s.onerror=()=>{H2P=null;no(new Error('A PDF-készítő nem tölthető be.'));};document.head.appendChild(s);}));
function qFirst(n){return huFirst(n);}
/* ajánlaton: a rendezvény dátuma évvel, teljes hónapnévvel és napnévvel (pl. 2027. március 4., csütörtök) */
const qEvDate=iso=>{if(!/^\d{4}-\d{2}-\d{2}/.test(String(iso||'')))return '';const d=new Date(String(iso).slice(0,10)+'T12:00:00');return new Intl.DateTimeFormat('hu-HU',{year:'numeric',month:'long',day:'numeric',weekday:'long'}).format(d);};
/* többnapos rendezvény az ajánlaton: „2027. március 4–6. (3 nap)” / „2027. március 30. – április 1. (3 nap)” */
/* az ajánlat napjainak száma: a lehetőség kijelölt napjai, ennek híján a kalkulátorban beállított napok, végül a tételek „N nap” mennyisége */
function qDaysQ(d){const a=d&&d.eventDate?dealDays(d):0;if(a>1)return a;const q=S.q||{};if(q.days>1)return q.days;
  let m=1;(q.items||[]).forEach(it=>{const x=/^(\d+)\s*nap\b/i.exec(String(it.qty||'').trim());if(x)m=Math.max(m,+x[1]);});return m;}
/* az ajánlaton: egy napnál „2027. február 3., szerda”, többnél a kijelölt napok: „2027. február 3–4., 6.” (+ „(3 nap)”) */
function qEvRange(d,noN){if(!d||!d.eventDate)return '';const L=dealDayList(d);if(L.length<2)return qEvDate(d.eventDate);const t=dDaysFmt(L,true);return noN?t:t+' ('+L.length+' nap)';}
/* tételnévben a szóközök közötti kötőjel nagykötőjel (–) */
const qDash=t=>String(t||'').replace(/ - /g,' – ');
function qInit(d){const sv=String(d.services||'').split(',').map(x=>x.trim()).filter(Boolean),v=num(d.value);
  const items=sv.length?sv.map((x,i)=>({name:x,qty:'1',price:sv.length===1&&v?String(v):'',src:'init'})):[{name:d.title||'Videós szolgáltatás',qty:'1',price:v?String(v):'',src:'init'}];
  const no='A-'+todayISO().replace(/-/g,'')+'-'+String(d.id||'').replace(/[^a-z0-9]/gi,'').slice(0,4).toUpperCase();
  const ev=!!d.title&&d.eventType!=='Általános ajánlat',lang=qIntlOf(d.client,d.contactPhone)?'en':'hu',a=qAuto(d,ev,null,null,lang);   /* általános ajánlatnál (árlista) nincs rendezvény a levélben / PDF-en */S.q={lang,evName:d.title||'',dealId:d.id,to:d.contactEmail||'',cc:d.contactEmail2||'',subject:a.subject,items,opts:[{title:'',items}],oi:0,rc:{name:d.client||d.contactName||'',person:d.client&&d.contactName?d.contactName:'',addr:'',email:''},valid:'20',note:'',no,ev,body:a.body,sig:null};if(lang!=='hu')items.forEach(it=>qItemTr(it,lang));qIssInit(S.q);}
/* több opció (pl. 1 / 3 / 5 short): S.q.opts = [{title, items}], az aktív opció tételei = S.q.items */
/* a kedvezmény opciónként külön (régi mentésnél az ajánlat-szintű beállítás minden opcióra átkerül) */
function qMig(q){if(q&&('discOn' in q||'disc' in q||'discLbl' in q)){(q.opts||[]).forEach(o=>{if(!('discOn' in o)){o.discOn=!!q.discOn;o.disc=q.disc||'';o.discLbl=q.discLbl||'';}});delete q.discOn;delete q.disc;delete q.discLbl;}return q;}
const qO=()=>{const q=qMig(S.q);if(q&&q.opts)q.opts.forEach(o=>{if(o&&o.discMode==='items'){delete o.discMode;o.disc='';if(o.discLbl==='Kedvezmény')o.discLbl='';}});   /* (2026-12-19) a régi „tételenként” mód: a tételkedvezmények megmaradnak, az egészre szóló kedvezmény üres */return (q&&q.opts&&q.opts[q.oi])||{};};
function qSetOpt(i){const q=S.q;q.oi=Math.max(0,Math.min(q.opts.length-1,i));q.items=q.opts[q.oi].items;}
/* konkrét rendezvényre szóló vagy általános ajánlat: a tárgy és a levél alapszövege ehhez igazodik */
function qAuto(d,ev,nm,val,lang){const T=nm!=null?nm:d.title,V=Math.max(1,parseInt(val,10)||20);if((lang||(S.q&&S.q.lang))==='de')return {subject:ev&&T?'Angebot – '+T:'Angebot – Lumos Motion',
  body:`Guten Tag ${String(d.contactName||'').trim().split(/\s+/)[0]||''},\n\nvielen Dank für Ihre Anfrage! Im Anhang finden Sie unser Angebot${ev&&T?' für die Veranstaltung „'+T+'“':''}. Das Angebot ist ${V} Tage gültig. Bei Fragen helfe ich Ihnen gerne weiter.`.replace('Guten Tag ,','Guten Tag,')};if((lang||(S.q&&S.q.lang))==='en')return {subject:ev&&T?'Quotation – '+T:'Quotation – Lumos Motion',
  body:`Dear ${String(d.contactName||'').trim().split(/\s+/)[0]||'Sir or Madam'},\n\nThank you for your enquiry! Please find attached our quotation${ev&&T?' for the “'+T+'” event':''}. The quotation is valid for ${V} days. If you have any questions, I am happy to help.`};return {subject:ev&&T?'Árajánlat – '+T:'Árajánlat – Lumos Motion',
  body:`Kedves ${qFirst(d.contactName)||'Ügyfelünk'}!\n\nKöszönöm az érdeklődést! Csatolva küldöm az árajánlatunkat${ev&&T?' '+huArt(T)+' „'+T+'” rendezvényhez':''}. Az ajánlat ${V} napig érvényes. Ha bármi kérdés felmerül, szívesen segítek.`};}
function qRead(fd,changedPrice){const q=S.q;if(!q.rc)q.rc={name:'',person:'',addr:'',email:''};['name','person','addr','email'].forEach(k=>{if(fd.has('qrc_'+k))q.rc[k]=String(fd.get('qrc_'+k)||'').trim();});if(fd.has('q_ev'))q.ev=fd.get('q_ev')==='1';if(fd.has('q_evname'))q.evName=String(fd.get('q_evname')||'').trim();if(fd.has('q_venue')){const dd=(S.deals||[]).find(x=>x.id===q.dealId)||{},v=String(fd.get('q_venue')||'').trim(),lg=qLang(q);if(v&&v!==qPlaceTr(dd.venue,lg)){q.venueTr=v;q.venueLang=lg;}else{delete q.venueTr;delete q.venueLang;}}if($('q-discOn'))qO().discOn=fd.has('q_discOn');if(fd.has('q_dmode')){if(fd.get('q_dmode')==='items')qO().discMode='items';else delete qO().discMode;}if($('q-totOn'))qO().noTot=!fd.has('q_totOn');if($('q-qtyCol'))q.qtyCol=fd.has('q_qtyCol');if(fd.has('q_cc'))q.cc=fd.getAll('q_cc').map(x=>String(x||'').trim()).filter(Boolean).join(', ');['to','subject','valid','note','body'].forEach(k=>{if(fd.has('q_'+k))q[k]=String(fd.get('q_'+k)||'').trim();});['disc','discLbl'].forEach(k=>{if(fd.has('q_'+k))qO()[k]=String(fd.get('q_'+k)||'').trim();});
  (q.opts||[]).forEach(o=>{if(o.discLbl==='Mennyiségi '+'kedvezmény')o.discLbl='Csomagkedvezmény';});   // a régi alapfelirat helyett
  if(fd.has('q_otitle'))q.opts[q.oi].title=String(fd.get('q_otitle')||'').trim();
  if(fd.has('qi_name_0')){
    const old=q.items||[],a=qAmounts(q),items=[];
    for(let i=0;fd.has('qi_name_'+i);i++){
      const prev=old[i]||{},it={...prev,
        name:String(fd.get('qi_name_'+i)||'').trim(),qty:String(fd.get('qi_qty_'+i)||'').trim(),
        desc:String(fd.get('qi_desc_'+i)||'').trim()};
      if(fd.has('qi_dp_'+i)){const v=String(fd.get('qi_dp_'+i)||'').trim();if(v)it.dp=v;else delete it.dp;}
      const eurField='qi_eurprice_'+i;
      if(fd.has(eurField)){
        const value=String(fd.get(eurField)||'').trim();
        if(!value)delete it.eurPrice;
        else if(prev.eurPrice!=null||eurField===changedPrice||value!==qEurPriceInput(prev,a))it.eurPrice=value;
      }else it.price=String(fd.get('qi_price_'+i)||'').replace(/\s/g,'');
      items.push(it);
    }
    q.items=q.opts[q.oi].items=items;
  }
}
// A forintárak és a kézzel beírt euróárak külön mezők. Átváltáskor az MNB jegyzése az alap, az EUR-számítás egész centben történik.
function qAmounts(q){
  const eur=qCurrency(q)!=='HUF',rate=eur?qMnbRate(q):0,round=eur?qRoundCents:Math.round;
  const unit=it=>{
    if(!eur)return qNum(it.price);
    if(it.eurPrice!=null)return qEurCents(it.eurPrice);
    return rate&&String(it.price??'').trim()?round(qNum(it.price)*100/rate):null;
  };
  const row=it=>{const price=unit(it);if(price===null)return null;const n=qNum(it.qty||1)*price;return eur?round(n):n;};
  const vat=n=>round(n*Q_VAT/100);
  /* tételenkénti kedvezmény: a tétel nettójából vonjuk le (kerekítve), az opció kedvezménye ezek összege */
  const rowDisc=(o,it)=>{const n=row(it),p=qItemDiscPct(o,it);if(n===null||!p)return {n,p:0,d:0,net:n};const d=round(n*p/100);return {n,p,d,net:n-d};};
  const option=o=>{
    const full=o.items.reduce((sum,it)=>sum+(row(it)??0),0);
    /* (2026-12-19) a kettő együtt is megy: előbb a tételkedvezmények, majd a maradékra az egészre szóló (csomag)kedvezmény */
    const itemDisc=o.items.reduce((sum,it)=>sum+rowDisc(o,it).d,0),sub=full-itemDisc,pct=qDiscPct(o),pack=round(sub*pct/100),discount=itemDisc+pack,total=sub-pack;
    return {full,itemDisc,pct,pack,discount,total,on:discount>0};
  };
  return {eur,rate,unit,row,vat,option,rowDisc};
}
function qEurPriceInput(it,a){
  const price=a.unit(it);
  return price===null?String(it.eurPrice??''):qMoneyHu.format(price/100);
}
const qMnbRequests=new WeakMap();
function qMnbHtml(q){
  const rate=qMnbRate(q);
  if(rate)return 'MNB-árfolyam · 1 '+qCurrency(q)+' = '+qMoneyHu.format(rate)+' HUF · '+qDate(new Date(q.eurRateDate+'T12:00:00'));
  return qMnbRequests.get(q)?.failed
    ? 'Az MNB-árfolyam lekérése sikertelen. <button type="button" class="linkbtn" data-action="q-rate-retry">Újrapróbálom</button>'
    : 'MNB-árfolyam lekérése…';
}
/* MNB-árfolyamok előre (Ervin, 2026-11-28): az app indulásakor és az ajánlat megnyitásakor mindhárom deviza árfolyama letöltődik, így devizaváltáskor nincs várakozás */
const MNB_C={},MNB_P={};
/* egy deviza árfolyama: közös (előtöltés és ajánlat ugyanazt használja), hibánál magától újrapróbálja (3×) */
function qMnbGet(c){const x=MNB_C[c];if(x&&Date.now()-x.t<3*3600e3)return Promise.resolve(x);if(MNB_P[c])return MNB_P[c];
  const wait=ms=>new Promise(r=>typeof setTimeout==='function'?setTimeout(r,ms):r());
  MNB_P[c]=(async()=>{for(let i=0;i<3;i++){try{const r=await fetch('/api/mnb-eur?c='+c,{signal:AbortSignal.timeout?.(15000)});if(r.ok){const j=await r.json();if(j&&j.rate>0&&/^\d{4}-\d{2}-\d{2}$/.test(j.date||'')){MNB_C[c]={rate:j.rate,date:j.date,t:Date.now()};return MNB_C[c];}}}catch(e){}if(i<2)await wait(800*(i+1));}throw new Error('MNB');})().finally(()=>{delete MNB_P[c];});
  return MNB_P[c];}
function qMnbPrefetch(){Q_FX.forEach(c=>{qMnbGet(c).catch(()=>{});});}
function qMnbApply(q){const c=qCurrency(q);if(c==='HUF'||qMnbRate(q))return;const x=MNB_C[c];if(x){q.eurRate=x.rate;q.eurRateDate=x.date;q.eurRateCur=c;}}
if(typeof setTimeout==='function')setTimeout(function pf(){if(typeof S==='undefined'||!S.me){setTimeout(pf,3000);return;}if(isAdmin()||isSales())qMnbPrefetch();},4000);
function qLoadMnb(q){
  qMnbApply(q);if(qMnbRate(q))return Promise.resolve();
  const pending=qMnbRequests.get(q);
  if(pending)return pending.promise;
  const state={failed:false};
  qMnbRequests.set(q,state);
  state.promise=(async()=>{
    try{
      const cur=qCurrency(q),{rate,date}=await qMnbGet(cur);
      if(!qMnbRate({eurRate:rate,eurRateDate:date,eurRateCur:cur,currency:cur})||qCurrency(q)!==cur)throw new Error('MNB');
      if(S.q===q&&$('q-rate-status'))qRead(new FormData($('mform')));
      q.eurRate=rate;q.eurRateDate=date;q.eurRateCur=cur;
    }catch(e){state.failed=true;}
    const status=S.q===q&&$('q-rate-status');
    if(status){status.innerHTML=qMnbHtml(q);qRefreshRows($('mform'),true);}
  })();
  return state.promise;
}
ACT['q-rate-retry']=()=>{
  const q=S.q,status=$('q-rate-status');if(!q||!status)return;
  qMnbRequests.delete(q);status.innerHTML=qMnbHtml(q);qLoadMnb(q);
};
const Q_DISC_MAX=20;
const qClampDisc=v=>Math.min(Q_DISC_MAX,Math.max(0,qNum(v)));
const qDiscPct=o=>o&&o.discOn&&o.discMode!=='items'?qClampDisc(o.disc):0;
const qItemDiscPct=(o,it)=>o&&o.discOn?qClampDisc(it.dp):0;
/* az egészre szóló kedvezmény alapfelirata „Csomagkedvezmény” (átírható); a tételkedvezmények összege külön sorban */
const qDiscDef=()=>'Csomagkedvezmény';
const qDiscLbl=o=>o.discLbl||qDiscDef(o);
/* a tétel nettó összege a szerkesztőben: kedvezménynél az eredeti áthúzva, alatta a kedvezményes */
function qSumCell(a,o,it,currency){const r=a.rowDisc(o,it);return qEditorMoney(r.net,currency);   /* (2026-12-19, A változat) az eredeti ár és a % a mellette lévő mezőkben látszik */   /* a kedvezmény az összeg alatt */}
function qQuoteTotals(q){
  if(q.opts.length>1)return {total:0,eurCents:0};
  const amounts=qAmounts(q),total=amounts.option(q.opts[0]).total;
  return amounts.eur?{total:qHufFromEur(total,amounts.rate),eurCents:total}:{total,eurCents:0};
}
/* az árajánlat az árkalkulátorral indul: a kiszámolt tételek kerülnek az ajánlatba (vagy kihagyható) */
/* a lehetőség ablakából indított ajánlatkészítés: bezáráskor (küldés nélkül) vissza a lehetőséghez, nem a listára */
ACT['deal-quote']=async b=>{const d=(S.deals||[]).find(x=>x.id===b.dataset.id);if(!d)return;if(b&&b.closest&&b.closest('#mform'))modalStash();   /* a lehetőség ablaka félrekerül, és az ajánlatkészítés bezárásakor változatlanul visszajön */
  const fresh=()=>{if(!S.q||S.q.dealId!==d.id)qInit(d);qSig(d.id);ACT['ark-open']({dataset:{q:d.id}});};
  if(S.q&&S.q.dealId===d.id){fresh();return;}
  /* nincs ismert mentett ajánlat: a kalkulátor azonnal nyílik (nem várunk a szerverre); a háttérben azért ellenőrizzük, hátha másik gépen mentettek egyet */
  /* (2026-12-09) a mentett ajánlatot mindig megkérdezzük, mielőtt üreset nyitnánk – különben egy üres mentés felülírhatná */
  let dr=null;try{dr=await call('quoteDraft',{dealId:d.id,op:'get'});}catch(e){}   /* mentett, még ki nem küldött ajánlat: folytatható */
  if(!dr||!dr.q){fresh();return;}
  openModal('Mentett ajánlat',`<p style="margin:0">Ehhez a lehetőséghez van egy mentett, még ki nem küldött ajánlat (${esc(String(dr.at||'').slice(0,16))}${dr.by?' · '+esc(dr.by):''}).</p>`,{submitLabel:'Folytatom',noDraft:true,left:`<button type="button" class="btn outline" data-action="q-draft-new" data-id="${esc(d.id)}">Újat kezdek</button>`,
    submit:()=>{closeModal();S.q=dr.q;delete S.q.sig;qSig(d.id);qEdit();}});};
ACT['q-draft-cont']=async b=>{const d=(S.deals||[]).find(x=>x.id===b.dataset.id);if(!d)return;b.disabled=true;let dr=null;try{dr=await call('quoteDraft',{dealId:d.id,op:'get'});}catch(e){handleErr(e);}finally{b.disabled=false;}
  closeModal();if(dr&&dr.q){S.q=dr.q;delete S.q.sig;qSig(d.id);qEdit();}else{d.qDraft='';qInit(d);qSig(d.id);ACT['ark-open']({dataset:{q:d.id}});}};
ACT['q-draft-new']=b=>{const d=(S.deals||[]).find(x=>x.id===b.dataset.id);closeModal();if(!d)return;d.qDraft='';call('quoteDraft',{dealId:d.id,op:'del'}).catch(()=>{});qInit(d);qSig(d.id);ACT['ark-open']({dataset:{q:d.id}});};
ACT['q-save']=async b=>{const f=$('mform');if(!S.q||!f)return;try{qRead(new FormData(f));}catch(e){}b.disabled=true;
  try{const st=Object.assign({},S.q);delete st._pdf;delete st._pdfP;delete st.sig;delete st._issTouched;if(!qCeo())delete st.issuer;qIssKeep(S.q);const r=await call('quoteDraft',{dealId:S.q.dealId,q:st});{const dd=(S.deals||[]).find(x=>x.id===S.q.dealId);if(dd)dd.qDraft=(r&&r.at)||'1';}try{if(typeof dealHeadRefresh==='function')dealHeadRefresh($('modalStashBox'));if(S.tab==='ertekesites')render();}catch(e){}toast('Ajánlat mentve – a lehetőségnél később folytathatod');}catch(e){handleErr(e);}finally{b.disabled=false;}};
async function qSig(id){if(S.q&&S.q.sig&&S.q.sig.name)return;try{const s=await call('dealQuoteSig',{dealId:id});if(S.q&&S.q.dealId===id){S.q.sig=s;const h=document.querySelector('#q-body+.hint');if(h)h.textContent='Alá automatikusan bekerül '+s.name+' aláírása, a PDF pedig mellékletként megy.';}}catch(e){handleErr(e);}}
ACT['q-lc-open']=()=>{const f=$('mform');if(!S.q||!f)return;try{qRead(new FormData(f));}catch(e){}S.q.lcOpen=1;qEdit(true);};
ACT['q-skip']=b=>{window._arkQuoteDeal='';qEdit();};
window.addEventListener('message',e=>{if(e.origin!=='https://kalkulator.lumosmotion.hu')return;const x=(e.data||{}).arkQuoteData;if(!x||!S.q||!window._arkQuoteDeal)return;window._arkQuoteDeal='';
  const rooms=Math.max(1,num(x.rooms)||1),items=(x.rows||[]).filter(r=>num(r.amount)>0).map(r=>{const amt=Math.round(num(r.amount)),m=/^(\d+)\s*db$/.exec(String(r.qty||'').trim()),n=m?Number(m[1]):1,
    nd=qDescOf(r,n),D=Math.max(1,Math.round(num(r.days))||1);   // a tétel neve tömör, alatta rövid leírás (darabszám, terjedelem, óraszám, létszám)
    if(D>1){   /* többnapos rendezvény: napi egységár × napok száma (a helyszíni munka naponta számít) */
      const dsc=/naponta/.test(nd.desc||'')?nd.desc:[nd.desc,'naponta'].filter(Boolean).join(', ');
      if(amt%D===0)return rooms===1?{name:nd.name,desc:dsc,qty:D+' nap',price:String(amt/D)}:{name:nd.name,desc:dsc+' ('+rooms+' terem × '+D+' nap)',qty:String(rooms*D),price:String(amt/D)};
      return {name:nd.name,desc:[nd.desc,D+' napra'].filter(Boolean).join(', '),qty:String(rooms),price:String(amt)};}
    return rooms===1&&n>1&&amt%n===0?{name:nd.name,desc:nd.desc,qty:String(n),price:String(amt/n)}:{name:nd.name,desc:nd.desc,qty:String(rooms),price:String(amt)};});
  if(!items.length){toast('A kalkulátorban nincs kiválasztott tétel.',true);window._arkQuoteDeal=S.q.dealId;return;}
  {const xd=Math.max(1,Math.round(num(x.days))||1),dl=(S.deals||[]).find(z=>z.id===S.q.dealId),dd=dealDays(dl);S.q.days=xd;   /* a kalkulátor és a lehetőség napjainak száma eltér: szólunk */
    if(dl&&dl.eventDate&&xd!==dd)setTimeout(()=>toast('Figyelem: a kalkulátorban '+xd+' nap van beállítva, a lehetőségnél '+dd+' napos a rendezvény.',true),400);}
  /* több kalkulátorból is gyűjthetsz egy ajánlatba: az ugyanebből a kalkulátorból korábban átvett tételek frissülnek, a többi (másik kalkulátor, kézzel írt) megmarad */
  const fr=$('ark-frame'),pg=((fr&&fr.src)||'').replace(/^.*\.hu\//,'').replace(/[?#].*$/,'').replace(/\/$/,'')||'ark';items.forEach(it=>it.src=pg);if(qLang(S.q)!=='hu')items.forEach(it=>qItemTr(it,qLang(S.q)));
  /* minden kalkulátor a saját opciójába kerül (Kreatív videózás és fotózás / Előadás rögzítés / Short videók) – egy levélben több szolgáltatás is mehet */
  const q=S.q,real=it=>it.src!=='init'&&(String(it.name||'').trim()||qNum(it.price)||it.eurPrice);let k=q.opts.findIndex(o=>o.src===pg);
  if(k<0){k=q.opts.findIndex(o=>!o.src&&!o.items.some(real));if(k<0){q.opts.push({title:'',items:[]});k=q.opts.length-1;}else if(q.opts.length>1||q.opts.some(o=>o.src))setTimeout(()=>toast('Új opció: '+(Q_SRC[pg]||pg)),300);}
  else if(q.opts.length>1)setTimeout(()=>toast((Q_SRC[pg]||pg)+' – frissítve'),300);
  const o=q.opts[k];{const dp={};o.items.forEach(it=>{if(it.src===pg&&it.dp)dp[it.name]=it.dp;});items.forEach(it=>{if(dp[it.name])it.dp=dp[it.name];});}   /* a frissített tételek tételenkénti kedvezménye megmarad */
  const all=o.items.filter(it=>it.src!==pg&&real(it)).concat(items);o.items=all;o.src=pg;{const at=pg==='rendezvenyvideok'?(items.some(it=>/fot[oó]/i.test(it.name))?'Kreatív videózás és fotózás':'Kreatív videózás'):(Q_SRC[pg]||'');if(!o.title||o.title===Q_SRC[pg]||o.title==='Kreatív videózás')o.title=at;}qSetOpt(k);if(rooms>1)S.q.note=(S.q.note?S.q.note+'\n':'')+'A tételek termenként értendők ('+rooms+' terem).';qEdit();});
/* újrarajzoláskor (tétel hozzáadása / törlése / áthelyezése) az ablak ne ugorjon a tetejére */
function qScrollKeep(){const els=[...document.querySelectorAll('#mform .mbody,#mform,#modalRoot .modal')];return els.map(e=>[e.className+'|'+(e.id||''),e.scrollTop]);}
function qScrollBack(S0){if(!S0)return;const els=[...document.querySelectorAll('#mform .mbody,#mform,#modalRoot .modal')];S0.forEach(([k,t])=>{const e=els.find(x=>(x.className+'|'+(x.id||''))===k);if(e)e.scrollTop=t;});}
/* tételek sorrendje húzással (a sorszámot fogd meg) */
function qDnd(){const box=document.querySelector('#mform .q-rows')||document.querySelector('#mform');if(!box)return;let from=-1;
  box.querySelectorAll('.q-no[draggable]').forEach(h=>{h.addEventListener('dragstart',e=>{const r=h.closest('.q-row');from=+r.dataset.qi;r.classList.add('q-dragging');try{e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',String(from));e.dataTransfer.setDragImage(r,20,20);}catch(_){}});
    h.addEventListener('dragend',()=>{box.querySelectorAll('.q-row').forEach(x=>x.classList.remove('q-dragging','q-over-top','q-over-bot'));from=-1;});});
  box.querySelectorAll('.q-row[data-qi]').forEach(r=>{r.addEventListener('dragover',e=>{if(from<0)return;e.preventDefault();const rc=r.getBoundingClientRect(),top=e.clientY<rc.top+rc.height/2;box.querySelectorAll('.q-row').forEach(x=>x.classList.remove('q-over-top','q-over-bot'));r.classList.add(top?'q-over-top':'q-over-bot');});
    r.addEventListener('drop',e=>{if(from<0)return;e.preventDefault();const rc=r.getBoundingClientRect(),top=e.clientY<rc.top+rc.height/2;let to=+r.dataset.qi+(top?0:1);const f=$('mform');if(f)qRead(new FormData(f));const it=S.q.items.splice(from,1)[0];if(to>from)to--;S.q.items.splice(to,0,it);from=-1;qEdit(true);});});}
function qEdit(keep){if(S.q&&S.q.issuer&&S.me&&!qCeo())delete S.q.issuer;   /* más értékesítő soha nem örökli az E.V. kiállítót */if(S.q){qMnbApply(S.q);qMnbPrefetch();}const SK=keep?qScrollKeep():null;const q=S.q,d=(S.deals||[]).find(x=>x.id===q.dealId)||{},currency=qCurrency(q),eur=currency!=='HUF',amounts=qAmounts(q),intl=qQuoteIntl(q,d),ev=qEv(q),showGross=!intl&&!ev,huHide=!q.lcOpen&&qLang(q)==='hu'&&!eur&&qHuClient(q,d),dOn=!!qO().discOn;
  openModal('📄 Árajánlat – '+(d.title||''),`<div class="fields">
    ${huHide?'':`<div class="field"><label>Az ajánlat nyelve</label><div class="q-seg" role="radiogroup" aria-label="Az ajánlat nyelve">${[['hu','🇭🇺 Magyar'],['en','🇬🇧 Angol'],['de','🇩🇪 Német']].map(([v,l])=>`<label class="${qLang(q)===v?'on':''}"><input type="radio" name="q_lang" value="${v}"${qLang(q)===v?' checked':''}> ${l}</label>`).join('')}</div></div>
    <div class="field"><label>Deviza</label><div class="q-seg" role="radiogroup" aria-label="Az ajánlat devizája">${[['HUF','Forint','Ft'],['EUR','Euró','€'],['USD','Dollár','$'],['GBP','Font','£']].map(([v,l,sy])=>`<label class="${currency===v?'on':''}" title="${v}"><input type="radio" name="q_cur" value="${v}"${currency===v?' checked':''}> <span class="q-sym">${sy}</span> ${l}</label>`).join('')}</div></div>`}
    ${(intl&&!ev)||qLang(q)!=='hu'||eur?`<div class="field full q-lc-hints">${intl&&!ev?`<span class="hint">${intl.flag||'🌍'} Külföldi ügyfél · nettó árak${intl.eu?' · fordított adózás':''}</span>`:''}${qLang(q)!=='hu'?`<span class="hint">A PDF és a levél ${qLang(q)==='de'?'német':'angol'}. A kalkulátorból átvett tételek lefordítva jelennek meg; a kézzel írt tételeket és a megjegyzést ${qLang(q)==='de'?'németül':'angolul'} írd be.</span>`:''}${eur?`<span class="hint" id="q-rate-status" role="status">${qMnbHtml(q)}</span>`:''}</div>`:''}
    ${qCeo()?`<div class="field full"><label>Ajánlatot adja</label><div class="q-seg" role="radiogroup" aria-label="Ajánlatot adja">${[['kft','Lumos Motion Kft.',''],['ev','Egri Ervin E.V.',' <small class="muted">alanyi adómentes, ÁFA nélkül</small>']].map(([v,l,x])=>`<label class="${(ev?'ev':'kft')===v?'on':''}"><input type="radio" name="q_issuer" value="${v}"${(ev?'ev':'kft')===v?' checked':''}> ${l}${x}</label>`).join('')}</div></div>`:''}
    <div class="field"><label for="q-to">Címzett</label><input class="inp" id="q-to" name="q_to" type="email" value="${esc(q.to)}"></div>
    <div class="field"><label for="q-cc" class="q-cclbl">Másolat (nem kötelező)<button type="button" class="linkbtn q-ccadd" data-action="q-cc-add">＋ Újabb másolat</button></label>${(()=>{const L=String(q.cc||'').split(',').map(x=>x.trim()).filter(Boolean);while(L.length<Math.max(1,q.ccN||0))L.push('');return L.map((v,i)=>`<span class="q-ccw"><input class="inp q-ccin"${i?'':' id="q-cc"'} name="q_cc" type="email" value="${esc(v)}" aria-label="Másolat ${i+1}">${L.length>1?`<button type="button" class="q-ccdel" data-action="q-cc-del" data-i="${i}" aria-label="Másolat törlése" title="Eltávolítás">✕</button>`:''}</span>`).join('');})()}</div>
    ${d.title?`<div class="field full"><label>Az ajánlat tárgya</label><div class="q-evsel" role="radiogroup"><label class="${q.ev?'on':''}"><input type="radio" name="q_ev" value="1"${q.ev?' checked':''}> 🎉 Erre a rendezvényre <small>${d.eventDate?esc(qEvRange(d)):''}</small></label><label class="${q.ev?'':'on'}"><input type="radio" name="q_ev" value="0"${q.ev?'':' checked'}> 📄 Általános ajánlat <small>rendezvény megnevezése nélkül</small></label></div>${`<input class="inp q-evname"${q.ev?'':' hidden'} name="q_evname" value="${esc(q.evName!=null?q.evName:d.title)}" placeholder="A rendezvény neve" aria-label="A rendezvény neve (így szerepel az ajánlaton)" style="margin-top:8px">`}${d.venue&&qLang(q)!=='hu'?`<label class="q-venuel"${q.ev?'':' hidden'} style="display:block;margin-top:8px"><small class="muted">Helyszín az ajánlaton (${qLang(q)==='de'?'németül':'angolul'})</small><input class="inp q-venue" name="q_venue" maxlength="200" value="${esc(qVenueOut(q,d,qLang(q)))}" placeholder="${esc(d.venue)}"></label>`:''}</div>`:''}
    <div class="field full"><label class="q-cclbl"><span>Ajánlatot kapja <small class="muted">(így szerepel a PDF-en)</small></span>${huHide?'<button type="button" class="linkbtn q-ccadd" data-action="q-lc-open" title="Magyar ügyfél: az ajánlat magyar nyelvű, forintban">🌐 Más nyelv / deviza</button>':''}</label><div class="q-rc"><input class="inp" name="qrc_name" value="${esc((q.rc||{}).name||'')}" placeholder="Cég neve" aria-label="Cég neve"><input class="inp" name="qrc_person" value="${esc((q.rc||{}).person||'')}" placeholder="Kapcsolattartó (nem kötelező)" aria-label="Kapcsolattartó"><input class="inp" name="qrc_addr" value="${esc((q.rc||{}).addr||'')}" placeholder="Cím (nem kötelező)" aria-label="Cím" style="grid-column:1/-1"${q.ev?'':' hidden'}></div></div>
    <div class="field"><label for="q-subject">Tárgy</label><input class="inp" id="q-subject" name="q_subject" value="${esc(q.subject)}"></div>
    <div class="field"><label for="q-valid">Érvényesség (nap)</label><input class="inp" id="q-valid" name="q_valid" value="${esc(q.valid)}" inputmode="numeric"></div>
    <div class="field full"><div class="q-opts"><span class="q-opts-l">Opciók:</span>${q.opts.length>1?`<button type="button" class="q-nav" data-action="q-opt" data-i="${q.oi-1}"${q.oi?'':' disabled'} aria-label="Előző opció" title="Előző opció">‹</button>`:''}${q.opts.map((o,i)=>`<button type="button" class="chip${i===q.oi?' on':''}" data-action="q-opt" data-i="${i}">${o.title?esc(o.title):(i+1)+'. opció'}<small data-q-opt-total="${i}">${qEditorMoney(amounts.option(o).total,currency)}</small></button>`).join('')}${q.opts.length>1?`<button type="button" class="q-nav" data-action="q-opt" data-i="${q.oi+1}"${q.oi<q.opts.length-1?'':' disabled'} aria-label="Következő opció" title="Következő opció">›</button>`:''}<button type="button" class="chip q-opt-add" data-action="q-opt-add" title="Az aktív opció másolata – pl. más darabszámmal">⧉ Opció másolása</button><span class="q-cat"><button type="button" class="chip q-opt-add" data-action="q-cat-menu" aria-haspopup="true">＋ Új kategória ▾</button><span class="q-cat-menu" hidden>${Object.keys(Q_SRC).map(k=>`<button type="button" data-action="q-cat-add" data-p="${k}"${q.opts.some(o=>o.src===k)?' disabled title="Már van ilyen opció"':''}>${esc(Q_SRC[k])} <small>– kalkulátorból</small></button>`).join('')}<button type="button" data-action="q-cat-add" data-p="">Üres opció <small>– kézi tételek</small></button></span></span>${q.opts.length>1?`<button type="button" class="linkbtn q-opt-del" data-action="q-opt-del">Opció törlése</button>`:''}</div>
      ${q.opts.length>1?`<div class="q-otitle"><label for="q-otitle">Az opció neve <small class="muted">(kötelező · a PDF-ben is látszik)</small></label><input class="inp" id="q-otitle" name="q_otitle" required value="${esc(q.opts[q.oi].title)}" maxlength="80"></div>`:''}
      <label for="q-nolbl">Tételek (nettó)${q.opts.length>1?' – '+(q.opts[q.oi].title?esc(q.opts[q.oi].title):(q.oi+1)+'. opció'):''} <span aria-hidden="true">🧮</span> <button type="button" class="linkbtn" data-action="q-calc">Árkalkulátorból</button></label><div class="q-items q-pdfl${showGross?'':' q-netonly'}${q.qtyCol?'':' q-noqty'}"><div class="q-row q-hd"><span>#</span><span>Megnevezés</span><span>Menny.</span><span class="q-unit-h">Egységár (nettó) · ${currency}</span><span class="q-net-h">Nettó</span>${showGross?`<span class="q-bh">Bruttó <span class="nw">(${Q_VAT}%&nbsp;ÁFA)</span></span>`:''}<span></span></div>
      ${q.items.map((it,i)=>`<div class="q-row" data-qi="${i}"><span class="q-no" draggable="true" title="Fogd meg és húzd a sorrend módosításához" aria-label="${i+1}. tétel – húzással áthelyezhető"><i class="q-grip" aria-hidden="true">⠿</i><b>${i+1}.</b></span><span class="q-namew"><input class="inp" name="qi_name_${i}" value="${esc(it.name)}"><textarea class="inp q-desc" name="qi_desc_${i}" rows="1" data-no-keep placeholder="Leírás (nem kötelező) – pl. 1 db, 90–120 másodperces videó" maxlength="500">${esc(it.desc||'')}</textarea></span><input class="inp" name="qi_qty_${i}" value="${esc(it.qty)}" inputmode="decimal">${dOn?'<span class="q-pricew">':''}<input class="inp q-price" name="qi_${eur?'eurprice':'price'}_${i}" value="${esc(eur?qEurPriceInput(it,amounts):(it.price?qFt(it.price):''))}" inputmode="${eur?'decimal':'numeric'}" aria-label="${i+1}. tétel nettó egységára (${currency})">${dOn?`<span class="q-idisc"><input class="inp" name="qi_dp_${i}" value="${esc(it.dp||'')}" inputmode="decimal" maxlength="5" aria-label="${i+1}. tétel kedvezménye százalékban (legfeljebb ${Q_DISC_MAX}%)" title="Kedvezmény erre a tételre (legfeljebb ${Q_DISC_MAX}%)"><em>% kedv.</em></span></span>`:''}<span class="q-sum">${qSumCell(amounts,qO(),it,currency)}</span>${showGross?`<span class="q-sumb">${qEditorMoney(qGrossWithVat(amounts.rowDisc(qO(),it).net,amounts),currency)}</span>`:''}${q.items.length>1?`<button type="button" class="mini" data-action="q-del" data-i="${i}" aria-label="Tétel törlése" title="Tétel törlése">✕</button>`:'<span></span>'}</div>`).join('')}
      <div class="q-foot"><button type="button" class="linkbtn" data-action="q-add">+ Tétel</button></div><div class="q-sumg" id="q-sumg">${qSumRows(showGross)}</div></div></div>
    ${1?`<div class="field full"><div class="q-disc-on"><input type="checkbox" id="q-qtyCol" name="q_qtyCol"${q.qtyCol?' checked':''}><span aria-hidden="true">🔢</span><label for="q-qtyCol">Mennyiség (Qty) oszlop az ajánlatban</label></div><div class="muted" style="font-size:12.5px;margin-top:4px">Az ajánlatban a tételsor összege látszik; ezzel a mennyiség is kiírható.</div></div>`:''}
    <div class="field full"><div class="q-disc-on"><input type="checkbox" id="q-totOn" name="q_totOn"${qO().noTot?'':' checked'}><span aria-hidden="true">🧮</span><label for="q-totOn">Összesen sor az ajánlatban</label></div><div class="muted q-tot-h" style="font-size:12.5px;margin-top:4px"${qO().noTot?'':' hidden'}>Az ajánlatban csak a tételek és az egységárak látszanak (pl. napidíj, ha még nem tudni, hány nap lesz).</div></div>
    <div class="field full"><div class="q-disc-on"><input type="checkbox" id="q-discOn" name="q_discOn"${qO().discOn?' checked':''}><span aria-hidden="true">💸</span><label for="q-discOn">${q.opts.length>1?'Kedvezmény erre az opcióra':'Kedvezmény az ajánlatban'}</label></div><div class="q-disc"${qO().discOn?'':' hidden'}><input class="inp" id="q-discLbl" name="q_discLbl" value="${esc(qDiscLbl(qO()))}" maxlength="60" aria-label="Az egészre szóló kedvezmény megnevezése"><span class="q-disc-p"><input class="inp" id="q-disc" name="q_disc" value="${esc(qO().disc||'')}" inputmode="decimal" aria-label="Kedvezmény százalékban (legfeljebb 20%)" title="Legfeljebb 20%"><em>%</em>${[5,10,15,20].map(x=>`<button type="button" class="chip" data-action="q-discset" data-v="${x}">${x}%</button>`).join('')}</span></div><span class="hint q-disc-h"${qO().discOn?'':' hidden'}>Ez az egészre szóló kedvezmény (legfeljebb 20%; hagyd üresen, ha nem kell). Egy-egy tételre a tétel egységára melletti „% kedv.” mezőben adhatsz külön kedvezményt – a kettő együtt is megy: előbb a tételkedvezmények jönnek le, aztán a maradékból az egészre szóló. Az ajánlaton mindegyik látszik.</span></div>
    <div class="field full"><label for="q-note">Megjegyzés az ajánlatban (nem kötelező)</label><textarea class="inp" maxlength="2000" id="q-note" name="q_note" rows="2" data-tk="pl. Az ár tartalmazza a stáb utazását Budapesten belül.">${esc(q.note)}</textarea></div>
    </div>`,
    {submitLabel:'Előnézet →',noDraft:true,left:`<button type="button" class="btn ghost" data-action="q-back">← Vissza az árkalkulátorhoz</button><button type="button" class="btn outline" data-action="q-save">💾 Mentés</button>`,submit:async fd=>{
      const form=$('mform');
      qRead(fd);
      if(eur&&!qMnbRate(q)){
        await qLoadMnb(q);
        if(S.q!==q||$('mform')!==form)return;
        if(!qMnbRate(q)){
          toast('A fizetendő forintösszeghez szükség van az MNB-árfolyamra. Próbáld újra a lekérést az árfolyamsornál.',true);
          $('q-rate-status')?.scrollIntoView({block:'nearest'});
          return;
        }
        qRead(new FormData(form));
      }
      if(eur){
        const issue=qEurPriceIssue(q);
        if(issue){
          toast((q.opts.length>1?(issue.option+1)+'. opció: ':'')+issue.message,true);
          if(issue.option!==q.oi){qSetOpt(issue.option);qEdit(true);}
          if(issue.field)document.querySelector('#mform [name="'+issue.field+'"]')?.focus();
          return;
        }
      }
      if(!/@/.test(q.to)){toast('Add meg a címzett e-mail-címét.',true);return;}{const nt=q.opts.length>1?q.opts.findIndex(o=>!String(o.title||'').trim()):-1;if(nt>=0){toast((nt+1)+'. opció: add meg az opció nevét.',true);if(nt!==q.oi){qSetOpt(nt);qEdit();}setTimeout(()=>{const i=$('q-otitle');if(i){i.classList.add('err');i.focus();}},60);return;}}{const bad=q.opts.findIndex(o=>!o.items.some(it=>it.name&&qAmounts(q).unit(it)));if(bad>=0){toast((q.opts.length>1?(bad+1)+'. opció: ':'')+'adj meg legalább egy tételt árral.',true);if(bad!==q.oi){qSetOpt(bad);qEdit();}return;}}qPreview();}});
  const mb=document.querySelector('#modalRoot .mbox');if(mb)mb.classList.add('mbox-wide','mbox-scroll');qScrollBack(SK);qDnd();if(eur)qLoadMnb(q);}
/* összesítő a PDF-fel azonos szerkezetben: teljes ár → kedvezmény → kedvezményes ár (vagy csak Összesen) */
function qEurPriceIssue(q){
  const a=qAmounts(q);
  for(const [option,o] of q.opts.entries()){
    for(const [i,it] of o.items.entries()){
      if(it.name&&!Number.isSafeInteger(a.row(it)))return {option,field:'qi_eurprice_'+i,message:(i+1)+'. tétel: adj meg '+qCurrency(q)+' egységárat, legfeljebb két tizedesjeggyel.'};
      if(!it.name&&a.unit(it)!==null)return {option,field:'qi_name_'+i,message:(i+1)+'. tétel: add meg a megnevezést.'};
    }
    const total=a.option(o).total;
    if(!Number.isSafeInteger(total)||total<0)return {option,message:'Ellenőrizd az opció '+qCurrency(q)+' végösszegét.'};
  }
  return null;
}
const qEditorMoney=(n,currency)=>n===null?'–':qMoney(n,currency);
const qGrossWithVat=(n,a)=>n===null?null:a.eur?n+a.vat(n):Math.round(n*(1+Q_VAT/100));
/* az összesítő kedvezménysorában a név helyben átírható; a fenti megnevezés-mezővel együtt mozog */
const qDiscLblInp=o=>{const v=qDiscLbl(o);return `<input class="q-s-dlbl" data-q-dlbl value="${esc(v)}" size="${Math.max(4,v.length+1)}" maxlength="60" aria-label="A kedvezmény neve (átírható)" title="Kattints, és írd át a kedvezmény nevét">`;};
document.addEventListener('input',e=>{const t=e.target;if(!t||!S.q)return;
  if(t.matches&&t.matches('[data-q-dlbl]')){const top=$('q-discLbl');if(top)top.value=t.value;qO().discLbl=t.value.trim();t.size=Math.max(4,t.value.length+1);return;}
  if(t.id==='q-discLbl')document.querySelectorAll('[data-q-dlbl]').forEach(x=>{x.value=t.value;x.size=Math.max(4,t.value.length+1);});});
document.addEventListener('change',e=>{const t=e.target;if(!t||!S.q||!(t.id==='q-discLbl'||(t.matches&&t.matches('[data-q-dlbl]'))))return;
  if(!t.value.trim()){const d=qDiscDef(qO());qO().discLbl='';[$('q-discLbl'),...document.querySelectorAll('[data-q-dlbl]')].forEach(x=>{if(x){x.value=d;if(x.matches('[data-q-dlbl]'))x.size=Math.max(4,d.length+1);}});}});
document.addEventListener('keydown',e=>{const t=e.target;if(e.key==='Enter'&&t&&t.matches&&t.matches('[data-q-dlbl]')){e.preventDefault();t.blur();}});
function qSumRows(showGross){
  const q=S.q,currency=qCurrency(q),a=qAmounts(q),{full,itemDisc,pct,pack,total,on}=a.option(qO());
  const r=(c,label,n,gross=qGrossWithVat(n,a))=>`<div class="q-row q-srow ${c}"><span></span><span>${label}</span><span></span><span></span><span class="q-sum">${qEditorMoney(n,currency)}</span>${showGross?`<span class="q-sumb">${qEditorMoney(gross,currency)}</span>`:''}<span></span></div>`;
  return on?r('q-s-full','Teljes ár',full)+(itemDisc?r('q-s-disc','Tételkedvezmények',-itemDisc):'')+(pct?r('q-s-disc',qDiscLblInp(qO())+' ('+String(pct).replace('.',',')+'%)',-pack):'')+r('q-s-fin','Kedvezményes ár',total,total+a.vat(total)):r('q-s-full','Összesen',total,total+a.vat(total));
}
function qTotUi(){
  const q=S.q,currency=qCurrency(q),a=qAmounts(q),el=$('q-sumg');
  if(el)el.innerHTML=qSumRows(!el.closest('.q-netonly'));
  document.querySelectorAll('#mform [data-q-opt-total]').forEach(el=>{el.textContent=qEditorMoney(a.option(q.opts[+el.dataset.qOptTotal]).total,currency);});
}
function qRefreshRows(form,refreshPrices=false){
  const q=S.q,currency=qCurrency(q),a=qAmounts(q);
  form.querySelectorAll('.q-row[data-qi]').forEach(row=>{
    const it=q.items[+row.dataset.qi],n=a.rowDisc(qO(),it).net,gross=row.querySelector('.q-sumb');
    row.querySelector('.q-sum').innerHTML=qSumCell(a,qO(),it,currency);
    if(gross)gross.textContent=qEditorMoney(qGrossWithVat(n,a),currency);
    if(refreshPrices&&it.eurPrice==null)row.querySelector('.q-price').value=qEurPriceInput(it,a);
  });
  qTotUi();
}
document.addEventListener('input',e=>{
  const t=e.target;
  if(!t||!S.q||!t.name||!/^(qi_(qty|price|eurprice|dp)_|q_disc$)/.test(t.name))return;
  const f=$('mform');if(!f)return;
  qRead(new FormData(f),t.name);qRefreshRows(f);
});
document.addEventListener('change',e=>{const t=e.target;if(!t||(t.name!=='q_ev'&&t.name!=='q_evname')||!S.q)return;const prev=S.q.ev,pn=S.q.evName,f=$('mform');if(f)qRead(new FormData(f));const q=S.q,d=(S.deals||[]).find(x=>x.id===q.dealId)||{},ev=t.name==='q_ev'?t.value==='1':prev,old=qAuto(d,prev,pn,q.valid),nw=qAuto(d,ev,q.evName,q.valid);
  if(q.subject===old.subject)q.subject=nw.subject;if(q.body===old.body)q.body=nw.body;q.ev=ev;   // csak a saját (nem átírt) alapszöveget cseréljük
  const sj=$('q-subject'),bd=$('q-body');if(sj)sj.value=q.subject;if(bd)bd.value=q.body;document.querySelectorAll('.q-evsel label').forEach(l=>l.classList.toggle('on',l.querySelector('input').checked));const en=document.querySelector('.q-evname');if(en)en.hidden=!q.ev;{const vl=document.querySelector('.q-venuel');if(vl)vl.hidden=!q.ev;}const ad=document.querySelector('#mform [name=qrc_addr]');if(ad)ad.hidden=!q.ev;});   /* általános ajánlatnál cím sincs */
document.addEventListener('change',e=>{const t=e.target;if(t&&t.id==='q-totOn'&&S.q){qO().noTot=!t.checked;document.querySelectorAll('.q-tot-h').forEach(x=>x.hidden=t.checked);}});
document.addEventListener('change',e=>{const t=e.target;
  if(t&&t.name&&t.name.startsWith('qi_dp_')&&S.q&&qNum(t.value)>Q_DISC_MAX){t.value=String(Q_DISC_MAX);const f=$('mform');if(f){qRead(new FormData(f));qRefreshRows(f);}toast('A kedvezmény legfeljebb '+Q_DISC_MAX+'% lehet.');return;}
  if(t&&t.id==='q-discOn'&&S.q){const f=$('mform');if(f)qRead(new FormData(f));const o=qO();o.discOn=t.checked;if(t.checked&&!qNum(o.disc)&&!o.items.some(it=>qNum(it.dp)))o.disc='10';qEdit(true);   /* a tételsorok „% kedv.” mezője is megjelenik / eltűnik */
    if(t.checked)setTimeout(()=>{const i=$('q-disc');if(i)i.focus({preventScroll:true});},40);return;}if(t&&t.name==='q_disc'&&S.q&&qNum(t.value)>Q_DISC_MAX){t.value=String(Q_DISC_MAX);qO().disc=t.value;qTotUi();toast('A kedvezmény legfeljebb '+Q_DISC_MAX+'% lehet.');}});
document.addEventListener('change',e=>{
  const t=e.target;if(!t?.classList?.contains('q-price')||!S.q)return;
  if(t.name.startsWith('qi_eurprice_')){
    const f=$('mform');qRead(new FormData(f),t.name);
    t.value=qEurPriceInput(S.q.items[Number(t.name.split('_').pop())],qAmounts(S.q));
    qRefreshRows(f);
  }else{const n=qNum(t.value);t.value=n?qFt(n):'';}
});
Object.assign(ACT,{
  'q-cc-del':b=>{const L=[...document.querySelectorAll('.q-ccin')].map(x=>x.value.trim());L.splice(Number(b.dataset.i),1);const f=$('mform');if(f)qRead(new FormData(f));S.q.cc=L.filter(Boolean).join(', ');S.q.ccN=Math.max(1,L.length);qEdit();},
  'q-cc-add':()=>{const f=$('mform');if(f)qRead(new FormData(f));const q=S.q;q.ccN=String(q.cc||'').split(',').filter(x=>x.trim()).length+1;qEdit();setTimeout(()=>{const a=document.querySelectorAll('.q-ccin');if(a.length)a[a.length-1].focus();},50);},
  'q-cat-menu':b=>{const m=b.parentNode.querySelector('.q-cat-menu');m.hidden=!m.hidden;},
  /* új kategória: a kalkulátor az adott fülön nyílik, az átvett tételek új opcióba kerülnek; üres = kézi tételek */
  'q-cat-add':b=>{const f=$('mform');if(f)qRead(new FormData(f));const q=S.q,pg=b.dataset.p;
    if(!pg){q.opts.push({title:'',items:[{name:'',qty:'1',price:''}]});qSetOpt(q.opts.length-1);qEdit();setTimeout(()=>{const i=$('q-otitle');if(i)i.focus();},60);return;}
    S._arkPg=pg;ACT['ark-open']({dataset:{q:q.dealId}});},
  'q-add':()=>{const f=$('mform');if(f)qRead(new FormData(f));S.q.items.push({name:'',qty:'1',price:''});qEdit(true);const n=S.q.items.length-1;setTimeout(()=>{const i=document.querySelector('#mform [name="qi_name_'+n+'"]');if(i){i.focus({preventScroll:true});i.scrollIntoView({block:'nearest'});}},30);},
  'q-del':b=>{const f=$('mform');if(f)qRead(new FormData(f));S.q.items.splice(Number(b.dataset.i),1);qEdit(true);},
  'q-back':()=>{const f=$('mform');if(f&&$('q-to'))qRead(new FormData(f));ACT['ark-open']({dataset:{q:S.q.dealId}});},   // az ajánlat megmarad: a kalkulátorból további tételek vehetők át
  'q-edit':()=>qEdit(),
  'q-opt':b=>{const f=$('mform');if(f)qRead(new FormData(f));qSetOpt(Number(b.dataset.i));qEdit();},
  'q-opt-add':()=>{const f=$('mform');if(f)qRead(new FormData(f));const q=S.q;{const c=qO();q.opts.push({title:'',items:q.items.map(it=>Object.assign({},it)),discOn:!!c.discOn,noTot:!!c.noTot,disc:c.disc||'',discLbl:c.discLbl||'',});}qSetOpt(q.opts.length-1);qEdit();toast('Új opció: az előző másolata – írd át a darabszámot / tételeket.');},
  'q-opt-del':()=>{const f=$('mform');if(f)qRead(new FormData(f));const q=S.q;if(q.opts.length<2)return;if(!confirm((q.oi+1)+'. opció törlése?'))return;q.opts.splice(q.oi,1);qSetOpt(Math.min(q.oi,q.opts.length-1));qEdit();},
  'q-calc':()=>{const f=$('mform');if(f)qRead(new FormData(f));ACT['ark-open']({dataset:{q:S.q.dealId}});},   // a kalkulátor tételei az aktív opcióba kerülnek
  'q-discset':b=>{const i=$('q-disc');if(!i)return;i.value=b.dataset.v;qO().disc=b.dataset.v;qTotUi();},
  /* a PDF-et az előnézet megnyitásakor (előtérben) készítjük el: háttérlapon a rajzoló üres oldalt adna */
  'q-dl':async b=>{if(!S.q)return;b.disabled=true;const t=b.textContent;b.textContent='PDF készül…';try{const b64=await qPdfCached(),bin=atob(b64),u8=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u8[i]=bin.charCodeAt(i);const url=URL.createObjectURL(new Blob([u8],{type:'application/pdf'})),a=document.createElement('a');a.href=url;a.download=qFileName();document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}catch(e){handleErr(e);}finally{b.disabled=false;b.textContent=t;}},   /* szép fájlnévvel (Ervin, 2026-12-09) */
  'q-open':async b=>{const toUrl=b64=>{const bin=atob(b64),u8=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u8[i]=bin.charCodeAt(i);return URL.createObjectURL(new File([u8],qFileName(),{type:'application/pdf'}));};
    const q=S.q;if(!q)return;if(q._pdf){window.open(toUrl(q._pdf),'_blank');return;}
    b.disabled=true;const t=b.textContent;b.textContent='PDF készül…';try{const b64=await qPdfCached();const w=window.open(toUrl(b64),'_blank');if(!w)toast('A böngésző letiltotta az új lapot – kattints újra.',true);}catch(e){handleErr(e);}finally{b.disabled=false;b.textContent=t;}}
});
const qFileName=()=>qFileNameOf(S.q);
const qFileNameOf=(Q,d0)=>{const d=d0||(S.deals||[]).find(x=>x.id===Q.dealId)||{},evn=Q.evName!=null?Q.evName:d.title,who=Q.ev&&evn?evn:((Q.rc&&Q.rc.name)||d.client||'');   // rendezvényre szóló: a rendezvény neve; általános: a cég neve
  return (Q.lang==='de'?'Angebot_':Q.lang==='en'?'Quotation_':'Arajanlat_')+(who?String(who).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^\w]+/g,'_').replace(/^_|_$/g,'').slice(0,50)+'_':'')+(qEv(Q)?'Egri_Ervin_EV.pdf':'Lumos_Motion.pdf');};
/* az ajánlat A4-es oldala (a PDF és az előnézet ugyanez) */
function qPageHtml(){
  const q=S.q,d=(S.deals||[]).find(x=>x.id===q.dealId)||{},LG=qLang(q),EN=LG!=='hu',DE=LG==='de',T=(h,e,g)=>DE&&g!=null?g:EN?e:h,DT=x=>DE?qDateDe(x):qDateEn(x);
  const currency=qCurrency(q),a=qAmounts(q),IX=qEv(q)?null:qQuoteIntl(q,d),EV=qEv(q),BR=!IX&&!EV,s=q.sig||{};
  const now=new Date(),until=new Date(Date.now()+Math.max(1,qNum(q.valid)||20)*864e5);
  const M=n=>qMoney(n,currency,DE?'de':EN);
  const H=n=>qMoney(qHufFromEur(n,a.rate),'HUF',DE?'de':EN);
  const notes=[];
  if(IX)notes.push(`<b>${esc(DE?(IX.eu?'Alle Preise sind Nettopreise. Umsatzsteuer: Reverse-Charge – die Steuer schuldet der Leistungsempfänger (Art. 196 der Richtlinie 2006/112/EG).':'Alle Preise sind Nettopreise; es wird keine ungarische Umsatzsteuer berechnet, da der Leistungsort außerhalb Ungarns liegt.'):EN?(IX.eu?'All prices are net. VAT: reverse charge – VAT is to be accounted for by the client (Article 196, Council Directive 2006/112/EC).':'All prices are net; no Hungarian VAT is charged, as the place of supply is outside Hungary.'):(IX.eu?'Az árak nettó árak; fordított adózás – az áfát a megrendelő fizeti (2006/112/EK irányelv 196. cikk).':'Az árak nettó árak; magyar áfa nélkül (a teljesítés helye külföld).'))}</b>`);
  if(EV)notes.push(`<b>${esc(T('Egri Ervin E.V. alanyi adómentes: az árakat ÁFA nem terheli, a feltüntetett összegek a fizetendő végösszegek.','Egri Ervin E.V. is VAT-exempt under the Hungarian small business scheme: no VAT is charged, the amounts shown are the final amounts payable.','Egri Ervin E.V. ist nach der ungarischen Kleinunternehmerregelung von der Umsatzsteuer befreit: Es wird keine Umsatzsteuer berechnet, die angegebenen Beträge sind Endbeträge.'))}</b>`);
  if(a.eur||qQuoteIntl(q,d)){
    const lead=T('A fizetés magyar forintban (HUF) esedékes.','Payment must be made in Hungarian forints (HUF).','Die Zahlung erfolgt in ungarischen Forint (HUF).');
    const terms=T(
      'Az átváltási és banki utalási díjakat a megrendelő viseli. Az ajánlatban megadott teljes forintösszegnek jóvá kell íródnia '+(EV?'az ':'a ')+qIssuerName(q)+' bankszámláján.',
      'The client is responsible for all currency conversion and bank transfer fees. The full HUF amount specified in this quotation must be credited to '+qIssuerName(q)+'’s bank account.',
      'Sämtliche Umrechnungs- und Überweisungsgebühren trägt der Auftraggeber. Der im Angebot angegebene volle HUF-Betrag muss dem Bankkonto '+(EV?'von ':'der ')+qIssuerName(q)+' gutgeschrieben werden.'
    );
    let rateNote='';
    if(a.rate){
      const rateDate=new Date(q.eurRateDate+'T12:00:00');
      rateNote='<br>'+T(
        'MNB-árfolyam · 1 '+currency+' = '+qMoneyHu.format(a.rate)+' HUF · '+qDate(rateDate),
        'MNB exchange rate · '+currency+' 1 = HUF '+qMoneyEn.format(a.rate)+' · '+qDateEn(rateDate),
        'MNB-Wechselkurs · 1 '+currency+' = '+qMoneyDe.format(a.rate)+' HUF · '+qDateDe(rateDate)
      );
    }
    notes.push(`<span class="qp-payment-terms"><b>${lead}</b> ${terms}${rateNote}</span>`);
  }
  if(q.note)notes.push(esc(q.note).replace(/\n/g,'<br>'));
  const P=p=>EN&&!DE?String(p):String(p).replace('.',',');
  const discName=o=>{const l=qDiscLbl(o);return EN&&l==='Csomagkedvezmény'?T('','Package discount','Paketrabatt'):EN&&l==='Kedvezmény'?T('','Discount','Rabatt'):l;};
  /* devizás (külföldi) ajánlat: csak a tételsor nettó összege; a mennyiség oszlop választható (Ervin, 2026-12-09) */
  const SUo=()=>false,SQ=!!q.qtyCol,HDo=o=>o.items.some(it=>it.name&&a.rowDisc(o,it).d);   /* (2026-12-19, A) tételkedvezménynél külön „Ár” és „Kedv.” oszlop, áthúzás nélkül */   /* egységár-oszlop nincs; a mennyiség oszlop minden ajánlatnál választható (Ervin, 2026-12-09) */
  const row=(it,i,showHuf,o)=>{
    const price=n=>M(n)+(showHuf?`<small class="qp-desc">${H(n)}</small>`:''),r=a.rowDisc(o,it);
    return `<tr><td>${i+1}.</td><td><b class="qp-iname">${esc(qDash(it.name))}</b>${it.desc?`<small class="qp-desc">${esc(qDash(it.desc))}</small>`:''}</td>${SQ?`<td class="r">${esc(DE?qQtyDe(it.qty||'1'):EN?qQtyEn(it.qty||'1'):(it.qty||'1'))}</td>`:''}${SUo(o)?`<td class="r">${price(a.unit(it))}</td>`:''}${HDo(o)?`<td class="r qp-c-o">${SQ?price(a.unit(it)):price(r.n)}</td><td class="r qp-c-k">${r.d?'−'+P(r.p)+'%':'–'}</td>`:''}<td class="r"><b>${M(r.net)}</b>${showHuf?`<small class="qp-desc">${H(r.net)}</small>`:''}</td>${BR?`<td class="r qp-br">${price(qGrossWithVat(r.net,a))}</td>`:''}</tr>`;
  };
  return `<div class="qp"><div class="qp-head">${EV?'<span></span>':'<img src="mail/lumos-motion-stacked.png?v=2" alt="Lumos Motion" class="qp-logo">'}<div class="qp-meta"><b>${T('ÁRAJÁNLAT','QUOTATION','ANGEBOT')}</b><span>${esc(q.no)}</span><span class="qp-dates"><i>${T('Kelt:','Date:','Datum:')}</i><i>${EN?DT(now):qDate(now)}</i></span></div></div>
    <div class="qp-parties">${(()=>{const rc=q.rc||{name:d.client||d.contactName||'',person:d.client&&d.contactName?d.contactName:''},em=q.to;return `<div><small>${T('Ajánlatot kapja','Prepared for','Angebot für')}</small><b>${esc(rc.name||'')}</b>${rc.person?`<span>${esc(rc.person)}</span>`:''}${rc.addr&&q.ev?`<span>${esc(rc.addr)}</span>`:''}${em?`<span>${esc(em)}</span>`:''}</div>`;})()}
      <div><small>${T('Ajánlatot adja','Prepared by','Angebot von')}</small><b>${esc(qIssuerName(q))}</b>${s.name?`<span>${esc(EN?qNameEn(s.name):s.name)}</span>`:''}${s.email?`<span>${esc(s.email)}</span>`:''}</div></div>
    ${q.ev&&((q.evName!=null?q.evName:d.title)||d.eventDate||d.venue)?`<div class="qp-ev"><small>${T('Rendezvény','Event','Veranstaltung')}</small><b>${esc(q.evName!=null?q.evName:(d.title||''))}</b><span>${[d.eventDate?esc(DE?qEvRangeDe(d):EN?qEvRangeEn(d):qEvRange(d,true)):'',d.venue?esc(qVenueOut(q,d,DE?'de':EN?'en':'hu')):''].filter(Boolean).join(' · ')}</span>${qDaysQ(d)>1?`<em class="qp-days">🗓️ ${DE?qDaysQ(d)+'-tägige Veranstaltung':EN?qDaysQ(d)+'-day event':qDaysQ(d)+' napos rendezvény'}</em>`:''}</div>`:''}
    ${q.opts.map((o,oi)=>{
      const {full:g,pct:dp,itemDisc:idc,pack:dc,total:t,on:don}=a.option(o),v=a.vat(t),multi=q.opts.length>1,SU=SUo(o),HD=HDo(o),NC=1+(SQ?1:0)+(SU?1:0)+(HD?2:0);
      const hufTotal=a.rate
        ?`<tr class="qp-net qp-huf-payable"><td></td><td colspan="${BR?NC+1:NC}">${T('Fizetendő forintban','Amount payable in HUF','Zu zahlender Betrag in HUF')}</td><td class="r">${H(BR?t+v:t)}</td></tr>`
        :'';
      return `<div class="${multi?'qp-opt':''}">${multi?`<div class="qp-opt-h"><b>${o.title?esc(o.title):(EN?'Option '+(oi+1):(oi+1)+'. opció')}</b></div>`:''}<table class="qp-tbl${BR?'':' qp-nobr'}"><thead><tr><th class="qp-c-no">#</th><th class="qp-c-d">${T('Megnevezés','Description','Beschreibung')}</th>${SQ?`<th class="r qp-c-q">${T('Menny.','Qty','Menge')}</th>`:''}${SU?`<th class="r qp-c-u">${T('Egységár (nettó)','Unit price (net)','Einzelpreis (netto)')}</th>`:''}${HD?`<th class="r qp-c-o">${SQ?T('Egységár','Unit price','Einzelpreis'):T('Ár','Price','Preis')}</th><th class="r qp-c-k">${T('Kedv.','Disc.','Rabatt')}</th>`:''}<th class="r qp-c-n">${T('Nettó','Net','Netto')}</th>${BR?`<th class="r qp-c-b">${T('Bruttó','Gross','Brutto')} <span class="nw">(${Q_VAT}%&nbsp;${T('ÁFA','VAT','USt')})</span></th>`:''}</tr></thead><tbody>${o.items.filter(it=>it.name).map((it,i)=>row(it,i,a.rate&&o.noTot,o)).join('')}</tbody>${o.noTot?'':`<tfoot>${don?`<tr class="qp-fullbig"><td></td><td colspan="${NC}">${T('Teljes ár','Full price','Gesamtpreis')}</td><td class="r">${M(g)}</td>${BR?`<td class="r">${M(qGrossWithVat(g,a))}</td>`:''}</tr>${idc?`<tr class="qp-disc"><td></td><td colspan="${NC}">${T('Tételkedvezmények','Item discounts','Positionsrabatte')}</td><td class="r">−${M(idc)}</td>${BR?`<td class="r">−${M(qGrossWithVat(idc,a))}</td>`:''}</tr>`:''}${dp?`<tr class="qp-disc"><td></td><td colspan="${NC}">${esc(discName(o))} (${P(dp)}%)</td><td class="r">−${M(dc)}</td>${BR?`<td class="r">−${M(qGrossWithVat(dc,a))}</td>`:''}</tr>`:''}`:''}<tr class="${don?'qp-final':'qp-net'}"><td></td><td colspan="${NC}">${don?T('Kedvezményes ár','Discounted price','Rabattierter Preis'):T('Összesen','Total','Gesamt')}</td><td class="r">${M(t)}</td>${BR?`<td class="r">${M(t+v)}</td>`:''}</tr>${hufTotal}</tfoot>`}</table>
    <div></div></div>`;}).join('')}
    ${notes.length?`<div class="qp-note">${notes.join('<br><br>')}</div>`:''}
    <div class="qp-foot">${DE?`Dieses Angebot ist gültig bis ${qDateDe(until)}.`:EN?`This quotation is valid until ${qDateEn(until)}.`:`Az ajánlat ${qDate(until).replace(/\.$/,'')}-ig érvényes.`}</div></div>`;}
/* mindig egyetlen A4-es oldal: a lap pontosan oldalméretű; ha a tartalom hosszabb, arányosan kicsinyítjük, hogy elférjen */
const Q_PH=1120;
/* oldalakra bontás: a blokkok (fejléc, felek, opciók, megjegyzés, aláírás) egészben kerülnek egy-egy A4-es oldalra; ami nem fér el, új oldalra megy */
function qPages(){const m=document.createElement('div');m.style.cssText='position:fixed;left:-10000px;top:0;width:794px;visibility:hidden;pointer-events:none';m.innerHTML=qPageHtml();document.body.appendChild(m);
  try{const pg=m.firstElementChild;pg.style.minHeight='0';const kids=[...pg.children],foot=kids.pop(),cs=getComputedStyle(pg),padT=parseFloat(cs.paddingTop)||0,padB=parseFloat(cs.paddingBottom)||0;
    const tops=kids.map(k=>k.getBoundingClientRect().top),ft=foot.getBoundingClientRect(),hs=kids.map((k,i)=>(i<kids.length-1?tops[i+1]:ft.top)-tops[i]);
    const cap=Q_PH-padT-padB-ft.height-24,pages=[];let cur=[],used=0;
    /* a tételtáblázat oldalhatáron sorok mentén kettéválik (a folytatásban újra a fejléc), így az első oldal nem marad üresen */
    const split=(k,h)=>{const tb=k.querySelector('table.qp-tbl tbody'),rows=tb?[...tb.children]:[];if(rows.length<2)return null;const kr=k.getBoundingClientRect(),tr=tb.getBoundingClientRect(),th=k.querySelector('table.qp-tbl thead'),
        oh=k.querySelector('.qp-opt-h'),head=tr.top-kr.top,thH=th?th.getBoundingClientRect().height:0,ohH=oh?oh.getBoundingClientRect().bottom-kr.top:0,foot=h-(tr.bottom-kr.top),rh=rows.map(r=>r.getBoundingClientRect().height);
      const part=(from,to,withHead,withFoot)=>{const c=k.cloneNode(true),cb=c.querySelector('table.qp-tbl tbody');[...cb.children].forEach((r,j)=>{if(j<from||j>=to)r.remove();});if(!withFoot){const tf=c.querySelector('tfoot');if(tf)tf.remove();}if(!withHead){const o=c.querySelector('.qp-opt-h');if(o)o.remove();}return c.outerHTML;};
      return {rows:rows.length,rh,head,thH,ohH,foot,part};};
    kids.forEach((k,i)=>{let h=hs[i];
      if(cur.length&&used+h>cap){const sp=split(k,h);
        if(sp){let from=0,first=true;
          while(from<sp.rows){const hh=first?sp.head:sp.head-sp.ohH;let n=0,sum=hh;while(from+n<sp.rows&&sum+sp.rh[from+n]<=cap-used)sum+=sp.rh[from+n++];
            const last=from+n>=sp.rows;if(last&&sum+sp.foot>cap-used&&n>0){n--;sum-=sp.rh[from+n];}
            if(!n&&!cur.length){n=1;sum=hh+sp.rh[from];}   // egy sor önmagában is túl magas: akkor is továbblépünk
            if(n>=1&&(n>=2||!cur.length||from+n>=sp.rows)){cur.push(sp.part(from,from+n,first,from+n>=sp.rows));used+=sum+(from+n>=sp.rows?sp.foot:0);from+=n;first=false;}
            if(from<sp.rows){pages.push(cur);cur=[];used=0;}}
          return;}
        pages.push(cur);cur=[];used=0;}
      cur.push(k.outerHTML);used+=h;});pages.push(cur);
    return pages.map((p,i)=>`<div class="qp${i?' qp-cont':''}">${p.join('')}<div class="qp-foot"><span>${foot.innerHTML}</span>${pages.length>1?`<span class="qp-pn">${S.q&&S.q.lang==='de'?'Seite '+(i+1)+'/'+pages.length:S.q&&S.q.lang==='en'?'Page '+(i+1)+'/'+pages.length:(i+1)+'/'+pages.length+'. oldal'}</span>`:''}</div></div>`);}
  finally{m.remove();}}
async function qPdf(){const lib=await h2pLib(),pages=qPages(),host=document.createElement('div');host.style.cssText='position:fixed;left:0;top:0;z-index:-1;width:794px;background:#fff';
  host.innerHTML=pages.map(h=>'<div style="width:794px;height:'+Q_PH+'px;overflow:hidden;position:relative;background:#fff">'+h+'</div>').join('');document.body.appendChild(host);
  try{const boxes=[...host.children];await Promise.all([...host.querySelectorAll('img')].map(im=>im.complete?0:new Promise(r=>{im.onload=im.onerror=r;})));if(document.fonts&&document.fonts.ready)await document.fonts.ready;
    boxes.forEach(box=>{const pg=box.firstElementChild;pg.style.minHeight=Q_PH+'px';const h=pg.scrollHeight;   // egy blokk önmagában sem fér el egy oldalra: arányosan kicsinyítjük
      if(h>Q_PH){const k=Q_PH/h;pg.style.width=(794/k)+'px';pg.style.minHeight=(Q_PH/k)+'px';pg.style.transformOrigin='0 0';pg.style.transform='scale('+k+')';}else pg.style.height=Q_PH+'px';});
    let w=lib().set({margin:0,filename:qFileName(),image:{type:'jpeg',quality:.93},html2canvas:{scale:3.5,scrollX:0,scrollY:0,useCORS:true},jsPDF:{unit:'mm',format:'a4',orientation:'portrait'}}).from(boxes[0]).toPdf();
    for(let i=1;i<boxes.length;i++){const b=boxes[i];w=w.get('pdf').then(p=>{p.addPage();}).from(b).toContainer().toCanvas().toPdf();}
    const uri=await w.outputPdf('datauristring');return String(uri).split(',')[1]||'';}
  finally{host.remove();}}
function qPdfCached(){
  const q=S.q;
  if(q._pdf)return Promise.resolve(q._pdf);
  if(q._pdfP)return q._pdfP;
  const pending=qPdf().then(b=>{if(S.q===q&&q._pdfP===pending)q._pdf=b;return b;})
    .finally(()=>{if(q._pdfP===pending)q._pdfP=null;});
  q._pdfP=pending;
  return pending;
}
function qPreview(){const q=S.q;if(qCurrency(q)!=='HUF'&&(!qMnbRate(q)||qEurPriceIssue(q))){qEdit();return;}const s=q.sig||{};q._pdf=null;q._pdfP=null;if(!s.name&&q.dealId){q.sig=null;qSig(q.dealId).then(()=>{if(S.q===q&&q.sig&&q.sig.name&&document.querySelector('.q-prev'))qPreview();});}   /* ha még nincs meg az aláírás (pl. mentett vagy korábbi ajánlatból nyitva), lekérjük, és az előnézet frissül */
  openModal('📄 Árajánlat – előnézet',`<div class="q-prev"><div class="q-mail"><div class="q-mh"><div><span>Feladó:</span> ${esc((s.name||'')+' · Lumos Motion')} &lt;${esc(s.from||s.email||'')}&gt;${s.from&&s.email&&s.from.toLowerCase()!==s.email.toLowerCase()?` <small class="q-from-note">(a válaszok ${esc(s.email)} címre mennek – a saját címéről küldéshez „Küldés másként” álnév kell)</small>`:''}</div><div><span>Címzett:</span> ${esc(q.to)}${q.cc?' · Másolat: '+esc(q.cc):''}</div><div><span>Tárgy:</span> <b>${esc(q.subject)}</b></div><div><span>Melléklet:</span> 📎 ${esc(qFileName())}</div></div>
      <div class="q-mb"><div class="vv-cm-new dl-ed"><textarea id="q-mtext" data-mail-rte data-no-keep maxlength="6000" aria-label="A levél szövege">${esc(q.body)}</textarea></div><br>${qLang(q)!=='hu'?qSigL(s.sigHtml||'',s.name,qLang(q)):(s.sigHtml||'')}</div></div>
    <div class="q-pdf"><div class="q-pdf-h"><span>📎 A csatolt PDF</span><span><button type="button" class="linkbtn" data-action="q-dl">⬇ Letöltés</button> &nbsp; <button type="button" class="linkbtn" data-action="q-open">↗ Megnyitás új lapon</button></span></div><div class="q-pdf-page">${qPages().join('')}</div></div></div>`,
    {submitLabel:'📨 Küldés',noDraft:true,
     submit:async()=>{const btn=document.querySelector('#mform button[type=submit]');if(btn){btn.disabled=true;btn.textContent='Küldés…';}
       try{
         const currency=qCurrency(q),pdf=await qPdfCached();
         const {_pdf,_pdfP,sig,...state}=q;
         if(!qMnbRate(q)){delete state.eurRate;delete state.eurRateDate;}delete state._issTouched;if(!qCeo())delete state.issuer;qIssKeep(q);
         const d=(S.deals||[]).find(x=>x.id===q.dealId)||{};
         modalStashDrop();
         const r=await call('dealQuoteSend',{lang:qLang(q),dealId:q.dealId,to:q.to,cc:q.cc,subject:q.subject,body:q.body,pdf,fileName:qFileName(),...qQuoteTotals(q),currency,netOnly:!!qQuoteIntl(q,d)||qEv(q),opts:q.opts.length,q:state});
         if(r&&r.deals)S.deals=r.deals;{const dd=(S.deals||[]).find(x=>x.id===q.dealId);if(dd)dd.qDraft='';}delete QS_C[q.dealId];closeModal();S.q=null;render(true);toast(r&&r.test?'TESZT: az ajánlat csak neked ment ki':'Árajánlat elküldve: '+q.to);}
       catch(e){if(btn){btn.disabled=false;btn.textContent='📨 Küldés';}handleErr(e);}}});
  const mb=document.querySelector('#modalRoot .mbox');if(mb)mb.classList.add('mbox-wide','mbox-scroll','mbox-q');
  {const sb=document.querySelector('#mform .mfoot button[type=submit]');if(sb)sb.insertAdjacentHTML('beforebegin','<button type="button" class="btn outline" data-action="q-save" title="Az ajánlat a levél szövegével együtt mentődik – a lehetőségnél később folytathatod">💾 Mentés</button><button type="button" class="btn outline" data-action="q-edit">← Vissza</button>');}   // Mégse · Mentés · Vissza · Küldés
  const fit=()=>{const w=document.querySelector('.q-pdf-page');if(!w)return;const z=String(Math.min(1,(w.clientWidth-24)/794));w.querySelectorAll('.qp').forEach(pg=>{pg.style.zoom=z;});};requestAnimationFrame(fit);setTimeout(fit,300);setTimeout(()=>{if(S.q===q&&document.querySelector('#mform .q-prev'))qPdfCached().catch(()=>{});},400);}   /* a PDF-oldal kicsinyítve, teljes szélességben látszik */
/* az előnézetben a levél szövege és tárgya is szerkeszthető – így megy ki */
document.addEventListener('input',e=>{const t=e.target;if(!S.q||!t)return;
  if(t.id==='q-mbody')S.q.body=t.innerText.replace(/ /g,' ').replace(/\n{3,}/g,'\n\n').replace(/\s+$/,'');
  if(t.id==='q-mtext'&&S.q)S.q.body=String(t.value||'').replace(/\s+$/,'');
  else if(t.id==='q-subj-ed')S.q.subject=t.value;});
document.addEventListener('paste',e=>{const t=e.target&&e.target.closest&&e.target.closest('#q-mbody');if(!t)return;e.preventDefault();const x=(e.clipboardData||window.clipboardData).getData('text/plain');document.execCommand('insertText',false,x);});

/* Frissítés (pl. Cmd+Shift+R) után a nyitott árajánlat visszajön: kilépéskor elmentjük az állapotát, betöltéskor újranyitjuk */
const Q_KEY='lpm_q_state';
window.addEventListener('pagehide',()=>{try{const q=S.q,ed=document.getElementById('q-to'),pv=document.getElementById('q-mtext')||document.getElementById('q-mbody');if(!q||(!ed&&!pv)){sessionStorage.removeItem(Q_KEY);return;}
  const f=$('mform');if(ed&&f){try{qRead(new FormData(f));}catch(e){}}if(pv){q.body=pv.tagName==='TEXTAREA'?String(pv.value||'').replace(/\s+$/,''):pv.innerText.replace(/\n{3,}/g,'\n\n').trim();}   /* a szövegdoboz innerText-je a nyitáskori szöveg – a beírt szöveg a value-ban van */
  const st=Object.assign({},q);delete st._pdf;delete st._pdfP;sessionStorage.setItem(Q_KEY,JSON.stringify({q:st,stage:pv?'preview':'edit',at:Date.now()}));}catch(e){}});
function qRestore(){if(S._qRestored)return;S._qRestored=true;let o=null;try{o=JSON.parse(sessionStorage.getItem(Q_KEY)||'null');sessionStorage.removeItem(Q_KEY);}catch(e){}
  if(!o||!o.q||Date.now()-o.at>3600000)return;S._mrDone=true;try{mrClear();}catch(e){}let n=0;const go=()=>{if(!(S.deals||[]).some(d=>d.id===o.q.dealId)||$('mform')){if(++n<40)setTimeout(go,300);return;}
    S.q=o.q;delete S.q.sig;qSig(o.q.dealId);if(o.stage==='preview')qPreview();else qEdit();};setTimeout(go,200);}

/* Érvényesség módosítása: az e-mail szövegében is frissül a napok száma */
document.addEventListener('change',e=>{const t=e.target;if(!t||t.name!=='q_valid'||!S.q)return;const n=Math.max(1,parseInt(t.value,10)||20);S.q.valid=String(n);
  S.q.body=String(S.q.body||'').replace(/Az ajánlat \d+ napig érvényes\./,'Az ajánlat '+n+' napig érvényes.').replace(/The quotation is valid for \d+ days\./,'The quotation is valid for '+n+' days.').replace(/Das Angebot ist \d+ Tage gültig\./,'Das Angebot ist '+n+' Tage gültig.');const bd=$('q-body');if(bd)bd.value=S.q.body;});

/* Kiküldött ajánlat: a lehetőség kártyáján / ablakában – a PDF megnyitása, vagy új verzió az elküldött ajánlatból */
/* a kiküldött ajánlat PDF-je: rámutatáskor előre letöltjük, és megjegyezzük – kattintásra azonnal nyílik */
const QS_C={};const qsGet=id=>QS_C[id]||(QS_C[id]=call('quoteSent',{dealId:id,op:'pdf'}).catch(e=>{delete QS_C[id];throw e;}));
/* egy adott kiküldés PDF-je (a lehetőség ablakának „Kiküldött ajánlatok” sorai): megjegyezzük, és már a sorok megjelenésekor / rámutatáskor előtöltjük – kattintásra azonnal nyílik */
const QS_A={};const qsGetAt=(id,at)=>{const k=id+'|'+at;if(QS_A[k])return QS_A[k];
  /* a legutóbbi kiküldés ugyanaz, mint a lehetőség „kiküldött ajánlata”: ha az már betöltődött / töltődik, azt használjuk (nincs második letöltés) */
  const viaLatest=QS_C[id]?QS_C[id].then(r=>String(r&&r.at||'').slice(0,16)===at?r:call('quoteSent',{dealId:id,op:'pdf',at})):call('quoteSent',{dealId:id,op:'pdf',at});
  return QS_A[k]=viaLatest.catch(e=>{delete QS_A[k];throw e;});};
function qsPrefetchRows(root){[...(root||document).querySelectorAll('[data-action="q-sent-open"][data-at]:not([data-msg])')].slice(0,4).forEach(b=>{if(b.dataset.id&&b.dataset.at)qsGetAt(b.dataset.id,b.dataset.at).catch(()=>{});});}
document.addEventListener('pointerover',e=>{const b=e.target&&e.target.closest&&e.target.closest('[data-action="q-sent-open"][data-at]:not([data-msg])');if(b&&b.dataset.id)qsGetAt(b.dataset.id,b.dataset.at).catch(()=>{});},{passive:true});
document.addEventListener('pointerover',e=>{const c=e.target&&e.target.closest&&e.target.closest('.dl-card'),b=(c&&c.querySelector('[data-action="q-sent-open"]'))||(e.target&&e.target.closest&&e.target.closest('[data-action="q-sent-open"]'));   /* már a kártyára mutatva előtölt */if(b&&b.dataset.id&&!QS_C[b.dataset.id])qsGet(b.dataset.id).catch(()=>{});},{passive:true});
ACT['q-sent-open']=async b=>{const d=(S.deals||[]).find(x=>x.id===b.dataset.id);if(!d)return;const AT=b.dataset&&b.dataset.at||'',MSG=b.dataset&&b.dataset.msg||'';
  /* betöltés közben egy másik ajánlatra kattintva: mindig az utoljára kért nyílik meg (a korábbi betöltés eredménye elvész, nem ugrik fel később) */
  const tok=S._qsTok=(S._qsTok||0)+1;document.querySelectorAll('.dl-qsent.qs-loading').forEach(x=>x.classList.remove('qs-loading'));if(b.classList)b.classList.add('qs-loading');
  let r=null;try{r=Object.assign({},await (MSG?call('quoteSent',{dealId:d.id,op:'mailpdf',msg:MSG}):AT?qsGetAt(d.id,AT):qsGet(d.id)));}catch(e){if(tok===S._qsTok){if(b.classList)b.classList.remove('qs-loading');handleErr(e);}return;}
  if(b.classList)b.classList.remove('qs-loading');if(tok!==S._qsTok)return;
  if((AT||MSG)&&(!r||!r.b64)){toast('Ennek a korábbi kiküldésnek a PDF-jét nem találtam (a levélből tölthető le).',true);return;}
  if(!r||!r.b64){delete QS_C[d.id];   /* nem találtuk: a PDF feltölthető (pl. az értékesítő elküldött leveléből letöltve) */
    qsStashDeal();openModal('📨 Kiküldött ajánlat – PDF feltöltése',`<p style="margin:0 0 10px">Ennek az ajánlatnak a PDF-jét nem találtam a levelek között – valószínűleg ${esc(d.ownerName||'az értékesítő')} saját postafiókjából ment ki, ahhoz az app nem fér hozzá.</p><p class="hint" style="margin:0 0 12px">Ha megvan a PDF (pl. az elküldött levél mellékletéből letöltve), töltsd fel ide – utána a kártyáról is megnyitható lesz.</p><input class="inp" id="m-qsFile" type="file" accept="application/pdf,.pdf">`,
      {submitLabel:'Feltöltés',noDraft:true,submit:async()=>{const fi=$('m-qsFile'),f=fi&&fi.files&&fi.files[0];if(!f){toast('Válaszd ki a PDF-et.',true);return;}if(f.size>9*1024*1024){toast('A fájl túl nagy (max. 9 MB).',true);return;}
        const b64=await new Promise((ok,no)=>{const rd=new FileReader();rd.onload=()=>ok(String(rd.result).split(',')[1]||'');rd.onerror=no;rd.readAsDataURL(f);});
        try{QS_C[d.id]=call('quoteSent',{dealId:d.id,op:'upload',b64,name:f.name});await QS_C[d.id];closeModal();toast('PDF feltöltve');ACT['q-sent-open']({dataset:{id:d.id}});}catch(e){delete QS_C[d.id];handleErr(e);}}});return;}
  const bin=atob(r.b64),u8=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u8[i]=bin.charCodeAt(i);const qsName=r.q?qFileNameOf(r.q,d):'Quotation_'.replace('Quotation_',/^(en|de)$/.test(String(r.lang||''))?'Quotation_':'Arajanlat_')+String(d.title||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^\w]+/g,'_').replace(/^_|_$/g,'').slice(0,50)+'_Lumos_Motion.pdf',url=URL.createObjectURL(new File([u8],qsName,{type:'application/pdf'}));delete r.b64;S._qSent=r;
  qsStashDeal();{const lm=/\[(\d{4}-\d{2}-\d{2} \d{2}:\d{2})[^\]]*\] 📄 Árajánlat elküldve/.exec(String(d.note||''));if(r.old&&!MSG&&lm&&String(r.at||'').slice(0,16)===lm[1])r.old=false;}   /* a legutóbbi kiküldés nem „korábbi változat” */
  openModal('📨 '+(MSG&&r.subject?r.subject:(d.title||'Kiküldött ajánlat')+(r.old?' – korábbi változat':'')),`<p class="hint qs-meta" style="margin:0 0 8px">Kiküldve: ${esc(String(r.at||'').slice(0,16))}${r.by?' · küldte: '+esc(r.by):''} · ${(()=>{const ext=String(r.to||'').split(/\s*,\s*/).filter(x=>x&&!/@lumosmotion\.(com|hu)$/i.test(x));   /* a belső (saját) címeket nem mutatjuk */
    return ext.length?'<b>címzett: '+esc(ext.join(', '))+'</b>':'<span class="bad-txt">az appból csak belső címre ment ki – az ügyfélnek ('+esc(d.contactEmail||d.client||'?')+') az app nem küldte el</span>';})()}${qSentMoney(r,' + ÁFA (nettó)')?' · '+qSentMoney(r,' + ÁFA (nettó)'):''}</p><div class="qs-pdf" id="qs-pdf"><p class="hint" style="margin:20px">Betöltés…</p></div>`,
    {cancelLabel:'Bezárás',noDraft:true,left:`<a class="btn ghost" href="${url}" download="${esc(qsName)}">⬇ Letöltés</a><a class="btn ghost qs-newtab" href="${url}" target="_blank" rel="noopener">↗ Új lapon</a><button type="button" class="btn ghost qs-fs" data-action="qs-full" title="Teljes képernyő"><span class="qs-fs-i">⛶</span><span class="qs-fs-t"> Teljes képernyő</span></button>${r.q?`<button type="button" class="btn outline" data-action="q-sent-new" data-id="${esc(d.id)}">✏️ Új verzió ebből</button>`:''}`});
  const mb=document.querySelector('#modalRoot .mbox');if(mb){mb.classList.add('mbox-wide','qs-box');const mh=mb.querySelector('.mhead'),mt=mb.querySelector('.qs-meta');if(mh&&mt){const h=mh.querySelector('h2,h3,.mtitle')||mh.firstElementChild;if(h){h.insertAdjacentElement('afterend',mt);}}}   /* kompakt fejléc: a cím és a kiküldés adatai egy sávban */
  QS_DOC={u8,z:0};qsRender();};
ACT['q-sent-new']=b=>{const d=(S.deals||[]).find(x=>x.id===b.dataset.id),r=S._qSent;closeModal();if(!d||!r||!r.q)return;const q=r.q;q.dealId=d.id;q.no='A-'+todayISO().replace(/-/g,'')+'-'+String(d.id||'').replace(/[^a-z0-9]/gi,'').slice(0,4).toUpperCase();S.q=q;qSig(d.id);qEdit();toast('Új verzió az elküldött ajánlatból – módosítsd, majd küldd ki');};

/* teljes képernyő: csak az ajánlat és egy kilépés gomb marad; ahol a böngésző engedi, valódi teljes képernyő is */
function qsRefit(){const D=QS_DOC,box=$('qs-pdf'),wr=box&&box.querySelector('.qs-pages');if(!D||!wr||!D.W)return;const pad=box.clientWidth<700?16:32;D.W=Math.max(200,box.clientWidth-pad);wr.style.width=Math.round(D.W*(D.z||100)/100)+'px';}
function qsFullSet(on){const mb=document.querySelector('#modalRoot .qs-box');if(!mb)return;mb.classList.toggle('qs-full',on);const b=mb.querySelector('.qs-fs');
  if(b){b.querySelector('.qs-fs-t').textContent=on?' Kilépés':' Teljes képernyő';b.querySelector('.qs-fs-i').textContent=on?'✕':'⛶';b.title=on?'Kilépés a teljes képernyőből':'Teljes képernyő';}
  requestAnimationFrame(()=>{qsRefit();const bx=$('qs-pdf');if(bx)bx.scrollTo({top:0,left:0});});}
ACT['qs-full']=()=>{const mb=document.querySelector('#modalRoot .qs-box');if(!mb)return;const on=!mb.classList.contains('qs-full');qsFullSet(on);
  try{if(on){const el=document.documentElement;if(el.requestFullscreen)el.requestFullscreen().catch(()=>{});else if(el.webkitRequestFullscreen)el.webkitRequestFullscreen();}
    else if(document.fullscreenElement||document.webkitFullscreenElement){(document.exitFullscreen||document.webkitExitFullscreen).call(document);}}catch(x){}};
['fullscreenchange','webkitfullscreenchange'].forEach(ev=>document.addEventListener(ev,()=>{const mb=document.querySelector('#modalRoot .qs-box.qs-full');if(mb&&!(document.fullscreenElement||document.webkitFullscreenElement))qsFullSet(false);}));
window.addEventListener('resize',()=>{if(document.querySelector('#modalRoot .qs-box'))qsRefit();});   /* forgatáskor / teljes képernyőnél az ajánlat a szélességhez igazodik */
{const mr=document.getElementById('modalRoot');if(mr&&window.MutationObserver)new MutationObserver(()=>{if(!mr.querySelector('.qs-box')&&(document.fullscreenElement||document.webkitFullscreenElement))try{(document.exitFullscreen||document.webkitExitFullscreen).call(document);}catch(x){}}).observe(mr,{childList:true});}   /* az ablak bezárásakor a teljes képernyő is megszűnik */
document.addEventListener('click',e=>{if(e.target&&e.target.closest&&e.target.closest('.qs-newtab'))setTimeout(()=>{try{closeModal();}catch(x){}},0);});   /* új lapon nyitva: az ablak bezárul */

/* kiküldött ajánlat nézője: a PDF oldalait maga az app rajzolja ki (pdf.js) – telefonon is működik; nagyítás / kicsinyítés / teljes szélesség */
/* kiküldött ajánlat nézője: a PDF oldalait egyszer, nagy felbontással rajzoljuk ki (pdf.js); a nagyítás csak a méretet állítja
   (nincs újrarajzolás, ezért elengedéskor sem ugrik), és a két ujj közötti pont mindig az ujjak alatt marad */
let QS_DOC=null;
/* kijelölhető szöveg a PDF-oldalak fölött (Ervin, 2026-12-14): átlátszó szövegréteg, a helyek és a betűméret az oldal szélességéhez arányos
   (cqw), így nagyításkor is a kép fölött marad; a szélességet egyszer, megjelenítés után igazítjuk a PDF-beli szélességhez */
async function qsTextLayer(lib,pg){const v0=pg.getViewport({scale:1}),tc=await pg.getTextContent(),tl=document.createElement('div');tl.className='qs-tl';
  tc.items.forEach(it=>{if(it.str==null)return;if(it.str!==''){const t=lib.Util.transform(v0.transform,it.transform),fh=Math.hypot(t[2],t[3]);if(fh>0&&Math.abs(t[1])<0.01*fh){
      const sp=document.createElement('span');sp.textContent=it.str;sp.style.left=(t[4]/v0.width*100)+'%';sp.style.top=((t[5]-fh*0.82)/v0.height*100)+'%';sp.style.fontSize=(fh/v0.width*100)+'cqw';sp.dataset.w=it.width/v0.width;tl.appendChild(sp);}}
    if(it.hasEOL)tl.appendChild(document.createElement('br'));});return tl;}
function qsTextFit(wr){const S=[...wr.querySelectorAll('.qs-tl span')],M=S.map(sp=>[sp,sp.offsetWidth,sp.parentNode.clientWidth]);
  M.forEach(([sp,w,pw])=>{const tw=(+sp.dataset.w||0)*pw;if(w>0&&tw>0)sp.style.transform='scaleX('+(tw/w).toFixed(4)+')';});}
async function qsRender(){const box=$('qs-pdf'),D=QS_DOC;if(!box||!D)return;try{const lib=await pdfLib();D.doc=D.doc||await lib.getDocument({data:D.u8.slice(),isEvalSupported:false}).promise;const doc=D.doc;
    const mob=box.clientWidth<700,pad=mob?16:32,W=Math.max(200,box.clientWidth-pad),dpr=Math.min(3,window.devicePixelRatio||1),wr=document.createElement('div');wr.className='qs-pages';
    for(let n=1;n<=doc.numPages;n++){const pg=await doc.getPage(n),v1=pg.getViewport({scale:1}),vp=pg.getViewport({scale:Math.min(W/v1.width*dpr*2,4000/v1.width)}),c=document.createElement('canvas');
      c.width=Math.floor(vp.width);c.height=Math.floor(vp.height);await pg.render({canvasContext:c.getContext('2d'),viewport:vp}).promise;
      const pw=document.createElement('div');pw.className='qs-page';pw.appendChild(c);try{pw.appendChild(await qsTextLayer(lib,pg));}catch(e){}wr.appendChild(pw);}
    if($('qs-pdf')!==box||QS_DOC!==D)return;   /* közben másik ajánlat nyílt meg */
    D.W=W;D.z=100;wr.style.width=W+'px';box.innerHTML='';box.appendChild(wr);qsTextFit(wr);}catch(e){box.innerHTML='<p class="bad-txt" style="margin:20px">A PDF nem jeleníthető meg itt – nyisd meg új lapon vagy töltsd le.</p>';}}
/* a függőlegesen ténylegesen görgető elem (telefonon a felugró ablak vagy a háttere) */
function qsScroller(el){if(el&&/(auto|scroll)/.test(getComputedStyle(el).overflowY)&&el.scrollHeight>el.clientHeight+1)return el;let e=el&&el.parentElement;while(e&&e!==document.body){const cs=getComputedStyle(e);if(/(auto|scroll)/.test(cs.overflowY)&&e.scrollHeight>e.clientHeight+1)return e;e=e.parentElement;}return document.scrollingElement||document.documentElement;}
/* nagyítás: a (cx,cy) képernyőpont alatti rész a helyén marad */
function qsZoomAt(z,cx,cy){const D=QS_DOC,box=$('qs-pdf'),wr=box&&box.querySelector('.qs-pages');if(!D||!wr||!D.W)return;z=Math.max(100,Math.min(400,z));
  const r1=wr.getBoundingClientRect(),px=(cx-r1.left)/r1.width,py=(cy-r1.top)/r1.height;D.z=z;wr.style.width=Math.round(D.W*z/100)+'px';
  const r2=wr.getBoundingClientRect(),dx=r2.left+px*r2.width-cx,dy=r2.top+py*r2.height-cy;box.scrollLeft+=dx;const sc=qsScroller(box);if(sc)sc.scrollTop+=dy;}
document.addEventListener('wheel',e=>{const box=e.target&&e.target.closest&&e.target.closest('#qs-pdf');if(!box||!e.ctrlKey||!QS_DOC)return;e.preventDefault();qsZoomAt((QS_DOC.z||100)*Math.exp(-e.deltaY*0.01),e.clientX,e.clientY);},{passive:false});
let QS_PZ=null;const qsMid=t=>({x:(t[0].clientX+t[1].clientX)/2,y:(t[0].clientY+t[1].clientY)/2,d:Math.hypot(t[0].clientX-t[1].clientX,t[0].clientY-t[1].clientY)});
document.addEventListener('touchstart',e=>{const box=e.target&&e.target.closest&&e.target.closest('#qs-pdf');if(!box||!QS_DOC||e.touches.length!==2)return;const m=qsMid(e.touches);QS_PZ={d:m.d,z:QS_DOC.z||100,x:m.x,y:m.y};},{passive:true});
document.addEventListener('touchmove',e=>{if(!QS_PZ||e.touches.length!==2)return;e.preventDefault();const m=qsMid(e.touches);
  qsZoomAt(QS_PZ.z*m.d/QS_PZ.d,m.x,m.y);const box=$('qs-pdf'),sc=box&&qsScroller(box);if(box){box.scrollLeft-=m.x-QS_PZ.x;}if(sc)sc.scrollTop-=m.y-QS_PZ.y;QS_PZ.x=m.x;QS_PZ.y=m.y;},{passive:false});   /* csippentés közben két ujjal mozgatni is lehet */
document.addEventListener('touchend',e=>{if(QS_PZ){if(e.touches.length<2)QS_PZ=null;return;}
  /* nagyítás nélkül görgetés után az ablak pontosan visszaáll a megnyitáskori helyzetébe */
  const mb=e.target&&e.target.closest&&e.target.closest('.qs-box');if(!mb||e.touches.length||!QS_DOC||(QS_DOC.z||100)>100)return;
  setTimeout(()=>{try{const bx=$('qs-pdf'),sc=qsScroller(bx);   /* csak ha nincs mit görgetni (a tartalom elfér) – különben a görgetett helyzet marad */
    if(sc&&sc!==bx&&sc.scrollHeight<=sc.clientHeight+2)sc.scrollTo({top:0,behavior:'smooth'});if(bx&&bx.scrollWidth<=bx.clientWidth+2&&bx.scrollLeft)bx.scrollTo({left:0,behavior:'smooth'});}catch(x){}},60);},{passive:true});

/* ===== Angol nyelvű árajánlat (külföldi ügyfélnek, Ervin 2026-11-28) ===== */
const qFtEn=n=>String(Math.round(num(n))).replace(/\B(?=(\d{3})+(?!\d))/g,',');
const qDateEn=d=>new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'long',year:'numeric'}).format(d);
const qEvDateEn=iso=>{if(!/^\d{4}-\d{2}-\d{2}/.test(String(iso||'')))return '';return new Intl.DateTimeFormat('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(new Date(String(iso).slice(0,10)+'T12:00:00'));};
function qEvRangeEn(d){if(!d||!d.eventDate)return '';const L=dealDayList(d).slice().sort();if(L.length<2)return qEvDateEn(d.eventDate);return qDaysIntl(L,'en');}
/* több nap tömören (Ervin, 2026-12-09): „2–3 March 2027”, „30 March – 1 April 2027”, „2, 4–5 March 2027”; németül „2.–3. März 2027” */
function qDaysIntl(L,lg){const DE=lg==='de',loc=DE?'de-DE':'en-GB',dt=x=>new Date(x+'T12:00:00'),M=x=>new Intl.DateTimeFormat(loc,{month:'long'}).format(dt(x)),Y=x=>x.slice(0,4),D=x=>String(+x.slice(8,10))+(DE?'.':'');
  const runs=[];L.forEach(x=>{const r=runs[runs.length-1];if(r&&(dt(x)-dt(r[r.length-1]))/864e5===1)r.push(x);else runs.push([x]);});
  const sameM=L.every(x=>x.slice(0,7)===L[0].slice(0,7)),sameY=L.every(x=>Y(x)===Y(L[0]));
  if(sameM)return runs.map(r=>r.length>1?D(r[0])+'–'+D(r[r.length-1]):D(r[0])).join(', ')+' '+M(L[0])+' '+Y(L[0]);
  const one=(x,y)=>D(x)+' '+M(x)+(y?' '+Y(x):'');
  return runs.map(r=>r.length>1?(r[0].slice(0,7)===r[r.length-1].slice(0,7)?D(r[0])+'–'+one(r[r.length-1],!sameY):one(r[0],!sameY)+' – '+one(r[r.length-1],!sameY)):one(r[0],!sameY)).join(', ')+(sameY?' '+Y(L[0]):'');}
const qQtyEn=x=>String(x).replace(/^(\d+)\s*nap$/i,(m,n)=>n+(n==='1'?' day':' days')).replace(/^(\d+)\s*db$/i,'$1').replace(/^(\d+)\s*óra$/i,'$1 h').replace(/^(\d+)\s*fő$/i,'$1');
/* külföldi ügyfél: az Ügyfelek között megadott ország, ennek híján a kapcsolattartó külföldi hívószáma */
function qIntlOf(client,phone){const x=typeof clientIntl==='function'&&clientIntl(client);if(x)return x;
  const p=String(phone||'').replace(/\s/g,'');if(!/^\+/.test(p)||/^\+36/.test(p))return null;const L=(typeof PH_CC!=='undefined'?PH_CC:[]).filter(c=>p.startsWith(c[2])).sort((a,b)=>b[2].length-a[2].length);
  if(!L.length)return null;const cc=L[0][0];return cc==='HU'?null:{cc,eu:(typeof EU_CC!=='undefined'?EU_CC:[]).includes(cc),flag:L[0][1]};}
const qQuoteIntl=(q,d)=>qIntlOf(q.rc?.name,'')||qIntlOf(d.client,d.contactPhone);
/* magyar ügyfél (Ervin 2026-12-08): ilyenkor a nyelv- és devizaválasztó rejtve (magyar, forint). Csak biztos jelnél rejtjük; ha nem tudni, látszik. */
function qHuClient(q,d){if(qQuoteIntl(q,d))return false;const nm=[q.rc?.name,d.client].map(x=>String(x||'').trim()).filter(Boolean);
  const c=nm.map(n=>(S.clients||[]).find(x=>String(x.name||'').trim().toLowerCase()===n.toLowerCase())).find(Boolean);if(c&&c.country&&c.country!=='HU')return false;
  if(c&&c.country==='HU')return true;
  const tax=String(c&&c.tax||'').replace(/\s/g,'');if(/^\d{8}-?\d-?\d{2}$/.test(tax)||/^HU\d{8}$/i.test(tax))return true;
  if(nm.some(n=>/(^|[\s,.])(kft|zrt|nyrt|bt|kkt|kht|e\.?v)\.?($|[\s,.])/i.test(n)||/(egyesület|alapítvány|önkormányzat|egyetem|intézet|hivatal|minisztérium|iskola|kórház|szövetség|kamara|társaság)/i.test(n)))return true;
  const ad=String((c&&c.address)||q.rc?.addr||'');if(/magyarország|hungary|budapest/i.test(ad)||/(^|\D)[1-9]\d{3}\s+\p{Lu}\p{Ll}+.*\b(utca|út|útja|tér|körút|krt|köz|sor|fasor|sétány|u\.)/iu.test(ad))return true;
  const ph=String(d.contactPhone||(c&&c.contactPhone)||'').replace(/[\s()-]/g,'');if(/^(\+36|0036|06)\d{7,}/.test(ph))return true;
  return /\.hu$/i.test(String(q.to||d.contactEmail||'').trim());}
const Q_TITLE_EN=[[/^ügyvezető igazgató$/i,'Managing Director'],[/^ügyvezető$/i,'Managing Director'],[/^értékesítő$/i,'Sales Manager'],[/^értékesítési vezető$/i,'Head of Sales'],[/^termelési vezető$/i,'Head of Production'],[/^produkciós vezető$/i,'Head of Production']];
const qTitleEn=t=>{const x=String(t||'').trim();const m=Q_TITLE_EN.find(([r])=>r.test(x));return m?m[1]:x;};
/* helyszín angolul / németül (Ervin, 2026-12-09: „magyarul írja a helyszínt”): gyakori helynevek szótárból; az ajánlaton kézzel is átírható */
const Q_PLACE={'Magyarország':['Hungary','Ungarn'],'Ausztria':['Austria','Österreich'],'Németország':['Germany','Deutschland'],'Svájc':['Switzerland','Schweiz'],'Szlovákia':['Slovakia','Slowakei'],'Csehország':['Czech Republic','Tschechien'],'Lengyelország':['Poland','Polen'],'Románia':['Romania','Rumänien'],'Horvátország':['Croatia','Kroatien'],'Szlovénia':['Slovenia','Slowenien'],'Szerbia':['Serbia','Serbien'],'Olaszország':['Italy','Italien'],'Franciaország':['France','Frankreich'],'Spanyolország':['Spain','Spanien'],'Portugália':['Portugal','Portugal'],'Hollandia':['Netherlands','Niederlande'],'Belgium':['Belgium','Belgien'],'Luxemburg':['Luxembourg','Luxemburg'],'Dánia':['Denmark','Dänemark'],'Svédország':['Sweden','Schweden'],'Norvégia':['Norway','Norwegen'],'Finnország':['Finland','Finnland'],'Egyesült Királyság':['United Kingdom','Vereinigtes Königreich'],'Anglia':['England','England'],'Írország':['Ireland','Irland'],'Görögország':['Greece','Griechenland'],'Törökország':['Turkey','Türkei'],'Ukrajna':['Ukraine','Ukraine'],'Bulgária':['Bulgaria','Bulgarien'],'Egyesült Arab Emírségek':['United Arab Emirates','Vereinigte Arabische Emirate'],'Egyesült Államok':['United States','Vereinigte Staaten'],
  'Bécs':['Vienna','Wien'],'Pozsony':['Bratislava','Bratislava'],'Prága':['Prague','Prag'],'Varsó':['Warsaw','Warschau'],'Krakkó':['Kraków','Krakau'],'Berlin':['Berlin','Berlin'],'München':['Munich','München'],'Zürich':['Zurich','Zürich'],'Genf':['Geneva','Genf'],'Róma':['Rome','Rom'],'Milánó':['Milan','Mailand'],'Velence':['Venice','Venedig'],'Párizs':['Paris','Paris'],'Brüsszel':['Brussels','Brüssel'],'Lisszabon':['Lisbon','Lissabon'],'Koppenhága':['Copenhagen','Kopenhagen'],'Stockholm':['Stockholm','Stockholm'],'London':['London','London'],'Athén':['Athens','Athen'],'Isztambul':['Istanbul','Istanbul'],'Bukarest':['Bucharest','Bukarest'],'Kolozsvár':['Cluj-Napoca','Klausenburg'],'Belgrád':['Belgrade','Belgrad'],'Zágráb':['Zagreb','Zagreb'],'Ljubljana':['Ljubljana','Laibach'],'Grác':['Graz','Graz'],'Kassa':['Košice','Kaschau'],'Temesvár':['Timișoara','Temeswar'],'Szabadka':['Subotica','Subotica'],'Nagyvárad':['Oradea','Großwardein'],'Dubaj':['Dubai','Dubai'],'Budapest':['Budapest','Budapest'],'Balaton':['Lake Balaton','Plattensee']};
function qPlaceTr(v,lg){const i=lg==='de'?1:0;return String(v||'').split(/(\s*[,·\/–-]\s*)/).map(t=>{const k=t.trim(),m=Q_PLACE[k];return m?t.replace(k,m[i]):t;}).join('');}
const qVenueOut=(q,d,lg)=>lg==='hu'?String(d.venue||''):(q.venueTr!=null&&q.venueLang===lg?q.venueTr:qPlaceTr(d.venue,lg));
/* magyar névsorrend → angol (Egri Ervin → Ervin Egri) */
const qNameEn=n=>{const t=String(n||'').trim().split(/\s+/);return t.length>=2&&t.length<=3?t.slice(1).concat(t[0]).join(' '):String(n||'');};
function qSigEn(h,nm){let x=String(h||'');if(nm&&qNameEn(nm)!==nm)x=x.split(esc(nm)).join(esc(qNameEn(nm)));x=x.replace(/Üdvözlettel,/g,'Best regards,').replace(/>Tel\.:/g,'>Phone:');Q_TITLE_EN.forEach(([r,e])=>{x=x.replace(new RegExp('>\\s*'+r.source.replace(/^\^|\$$/g,'')+'\\s*<','gi'),'>'+e+'<');});return x;}
/* tételnevek és -leírások angolul (a kalkulátor szövegei); amit nem ismerünk, változatlan marad – kézzel átírható */
const Q_NAME_EN=[[/^Profi fotózás$/i,'Professional photography'],[/^Fotózás$/i,'Photography'],[/^Operatőri (szolgáltatások|munka)$/i,'Camera crew'],[/^Előadások utómunkája$/i,'Post-production of presentations'],[/^Kivágások.*$/i,'Highlight clips'],[/^Feliratozás.*$/i,'Subtitling'],[/^Short videók vágása.*$/i,'Short video editing'],[/^Short videók?$/i,'Short videos'],[/^Forgatókönyv.*$/i,'Script writing'],[/^Vágó a helyszínen.*$/i,'On-site editor'],[/^Drón.*$/i,'Drone footage'],[/^Timelapse.*$/i,'Time-lapse'],[/^POV.*$/i,'POV footage'],[/^Nyersanyag megvásárlása.*$/i,'Raw footage purchase'],[/^Nyersanyag tárolása.*$/i,'Raw footage archiving'],[/^Villámgyors.*$/i,'Express delivery'],[/^Élő közvetítés.*$/i,'Live streaming'],[/^Élő képkeverés.*$/i,'Live vision mixing'],[/^Kiszállás.*$/i,'Travel costs'],[/^Interjú.*$/i,'Interview film'],[/^Imázs.*$/i,'Image film'],[/^Előadás ?rögzítés$/i,'Presentation recording'],[/^Konferencia ?rögzítés$/i,'Conference recording'],[/^Kreatív videózás és fotózás$/i,'Creative video and photography'],[/^Videós szolgáltatás$/i,'Video services'],[/^Videózás$/i,'Videography'],[/^Rendezvényvideó.*$/i,'Event video'],[/^Reklámfilm.*$/i,'Commercial'],[/^Social media videó.*$/i,'Social media video']];
const Q_DESC_EN=[[/(\d+) db, 90–120 másodperces rendezvényösszefoglaló videó/g,'$1 × 90–120-second event recap video'],[/(\d+) db interjú- vagy imázsfilm, külön mikrofonnal rögzítve/g,'$1 × interview or image film, recorded with separate microphones'],[/(\d+) db, (\d+)–(\d+) másodperces közösségi média videó/g,'$1 × $2–$3-second social media video'],[/(\d+) db válogatott fotó átadása/g,'$1 selected, edited photos'],[/válogatott fotó átadása/g,'selected, edited photos'],[/(\d+) fő operatőr/g,(m,n)=>n+(n==='1'?' camera operator':' camera operators')],[/(\d+) óra rendelkezésre állás/g,'$1 hours on site'],[/Az előadások teljes anyagának vágása \((\d+) óra felvétel\)/g,'Editing of the full presentations ($1 hours of footage)'],[/(\d+) db, 40–60 másodperces klip feliratozással/g,'$1 × 40–60-second clip with subtitles'],[/(\d+) db videó feliratozása \(SRT és beégetett\)/g,'Subtitles for $1 video(s) (SRT and burned-in)'],[/(\d+) db rövid videó: vágás, színezés, zene, feliratozás/g,'$1 short video(s): editing, colour grading, music, subtitles'],[/(\d+) db videó szövege és jelenetei/g,'Script and scenes for $1 video(s)'],[/Már a rendezvény napján posztolható videók/g,'Videos ready to post on the day of the event'],[/Légifelvételek képesített pilótával/g,'Aerial footage by a licensed pilot'],[/Gyorsított videó a helyszín megteléséről/g,'Time-lapse of the venue filling up'],[/Első személyű, „ott-lét” felvételek/g,'First-person, “being there” footage'],[/Minden felvétel szerkesztetlenül, eredeti minőségben/g,'All footage unedited, in original quality'],[/(\d+) évig, biztonsági mentéssel/g,'For $1 years, with backup'],[/Az első változat 24 órán belül/g,'First version within 24 hours'],[/Kivetítőre vagy YouTube \/ Facebook \/ LinkedIn felé/g,'To a projector or to YouTube / Facebook / LinkedIn'],[/\((\d+) terem × (\d+) nap\)/g,'($1 rooms × $2 days)'],[/(\d+) napra/g,'for $1 days'],[/naponta/g,'per day'],[/(\d+) db/g,'$1 ×']];
/* tételek fordítása: az eredeti (magyar) szöveget megőrizzük; amit kézzel átírtak, azt nem bántjuk */
const Q_NAME_DE={'Professional photography':'Professionelle Fotografie','Photography':'Fotografie','Camera crew':'Kamerateam','Post-production of presentations':'Postproduktion der Vorträge','Highlight clips':'Highlight-Clips','Subtitling':'Untertitelung','Short video editing':'Schnitt von Kurzvideos','Short videos':'Kurzvideos','Script writing':'Drehbuch','On-site editor':'Cutter vor Ort','Drone footage':'Drohnenaufnahmen','Time-lapse':'Zeitraffer','POV footage':'POV-Aufnahmen','Raw footage purchase':'Kauf des Rohmaterials','Raw footage archiving':'Archivierung des Rohmaterials','Express delivery':'Expresslieferung','Live streaming':'Livestreaming','Live vision mixing':'Live-Bildregie','Travel costs':'Reisekosten','Interview film':'Interviewfilm','Image film':'Imagefilm','Presentation recording':'Vortragsaufzeichnung','Conference recording':'Konferenzaufzeichnung','Creative video and photography':'Kreatives Video und Fotografie','Video services':'Videoleistungen','Videography':'Videografie','Event video':'Eventvideo','Commercial':'Werbefilm','Social media video':'Social-Media-Video'};
const Q_DESC_DE=[[/(\d+) db, 90–120 másodperces rendezvényösszefoglaló videó/g,'$1 × Event-Recap-Video (90–120 Sekunden)'],[/(\d+) db interjú- vagy imázsfilm, külön mikrofonnal rögzítve/g,'$1 × Interview- oder Imagefilm, mit separaten Mikrofonen aufgenommen'],[/(\d+) db, (\d+)–(\d+) másodperces közösségi média videó/g,'$1 × Social-Media-Video ($2–$3 Sekunden)'],[/(\d+) db válogatott fotó átadása/g,'$1 ausgewählte, bearbeitete Fotos'],[/válogatott fotó átadása/g,'ausgewählte, bearbeitete Fotos'],[/(\d+) fő operatőr/g,(m,n)=>n+(n==='1'?' Kameramann':' Kameraleute')],[/(\d+) óra rendelkezésre állás/g,'$1 Stunden vor Ort'],[/Az előadások teljes anyagának vágása \((\d+) óra felvétel\)/g,'Schnitt aller Vorträge ($1 Stunden Material)'],[/(\d+) db, 40–60 másodperces klip feliratozással/g,'$1 × Clip (40–60 Sekunden) mit Untertiteln'],[/(\d+) db videó feliratozása \(SRT és beégetett\)/g,'Untertitel für $1 Video(s) (SRT und eingebrannt)'],[/(\d+) db rövid videó: vágás, színezés, zene, feliratozás/g,'$1 Kurzvideo(s): Schnitt, Farbkorrektur, Musik, Untertitel'],[/(\d+) db videó szövege és jelenetei/g,'Drehbuch und Szenen für $1 Video(s)'],[/Már a rendezvény napján posztolható videók/g,'Videos, die schon am Veranstaltungstag gepostet werden können'],[/Légifelvételek képesített pilótával/g,'Luftaufnahmen durch lizenzierten Piloten'],[/Gyorsított videó a helyszín megteléséről/g,'Zeitraffer vom Füllen des Veranstaltungsorts'],[/Első személyű, „ott-lét” felvételek/g,'Aufnahmen aus der Ich-Perspektive'],[/Minden felvétel szerkesztetlenül, eredeti minőségben/g,'Alle Aufnahmen unbearbeitet, in Originalqualität'],[/(\d+) évig, biztonsági mentéssel/g,'$1 Jahre, mit Sicherung'],[/Az első változat 24 órán belül/g,'Erste Version innerhalb von 24 Stunden'],[/Kivetítőre vagy YouTube \/ Facebook \/ LinkedIn felé/g,'Auf Leinwand oder zu YouTube / Facebook / LinkedIn'],[/\((\d+) terem × (\d+) nap\)/g,'($1 Säle × $2 Tage)'],[/(\d+) napra/g,'für $1 Tage'],[/naponta/g,'pro Tag'],[/(\d+) db/g,'$1 ×']];
function qItemTr(it,to){if(!it)return it;
  const cur={name:String(it.name||''),desc:String(it.desc||'')},tr=it.tr||it.en,untouched=!tr||(cur.name===tr.name&&cur.desc===String(tr.desc||''));
  if(!untouched){delete it.hu;delete it.tr;delete it.en;return it;}   // kézzel átírva: marad, ahogy van
  const base=it.hu||cur;
  if(to==='hu'){it.name=base.name;it.desc=base.desc;delete it.hu;delete it.tr;delete it.en;return it;}
  let nn=base.name;Q_NAME_EN.some(([r,e])=>{if(r.test(base.name.trim())){nn=e;return true;}return false;});
  let dd=base.desc;(to==='de'?Q_DESC_DE:Q_DESC_EN).forEach(([r,e])=>{dd=dd.replace(r,e);});
  if(to==='de'&&Q_NAME_DE[nn])nn=Q_NAME_DE[nn];
  if(nn===base.name&&dd===base.desc){delete it.hu;delete it.tr;delete it.en;return it;}
  it.hu=base;it.name=nn;it.desc=dd;it.tr={name:nn,desc:dd};delete it.en;return it;}
const qItemToEn=it=>qItemTr(it,'en'),qItemToHu=it=>qItemTr(it,'hu');
/* német dátum, mennyiség, beosztás, aláírás */
const qDateDe=d=>new Intl.DateTimeFormat('de-DE',{day:'numeric',month:'long',year:'numeric'}).format(d);
const qEvDateDe=iso=>{if(!/^\d{4}-\d{2}-\d{2}/.test(String(iso||'')))return '';return new Intl.DateTimeFormat('de-DE',{weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(new Date(String(iso).slice(0,10)+'T12:00:00'));};
function qEvRangeDe(d){if(!d||!d.eventDate)return '';const L=dealDayList(d).slice().sort();if(L.length<2)return qEvDateDe(d.eventDate);return qDaysIntl(L,'de');}
const qQtyDe=x=>String(x).replace(/^(\d+)\s*nap$/i,(m,n)=>n+(n==='1'?' Tag':' Tage')).replace(/^(\d+)\s*db$/i,'$1').replace(/^(\d+)\s*óra$/i,'$1 Std.').replace(/^(\d+)\s*fő$/i,'$1');
const Q_TITLE_DE=[[/^ügyvezető igazgató$/i,'Geschäftsführer'],[/^ügyvezető$/i,'Geschäftsführer'],[/^értékesítő$/i,'Vertrieb'],[/^értékesítési vezető$/i,'Vertriebsleiter'],[/^termelési vezető$/i,'Produktionsleiter'],[/^produkciós vezető$/i,'Produktionsleiter']];
const qTitleDe=t=>{const x=String(t||'').trim();const m=Q_TITLE_DE.find(([r])=>r.test(x));return m?m[1]:x;};
function qSigL(h,nm,lg){if(lg!=='de')return qSigEn(h,nm);let x=String(h||'');if(nm&&qNameEn(nm)!==nm)x=x.split(esc(nm)).join(esc(qNameEn(nm)));x=x.replace(/Üdvözlettel,/g,'Mit freundlichen Grüßen');Q_TITLE_DE.forEach(([r,e])=>{x=x.replace(new RegExp('>\\s*'+r.source.replace(/^\^|\$$/g,'')+'\\s*<','gi'),'>'+e+'<');});return x;}
/* nyelvváltás: a saját (át nem írt) tárgy és levélszöveg, valamint a kalkulátoros tételek az új nyelven */
function qLangSwitch(to){const q=S.q,d=(S.deals||[]).find(x=>x.id===q.dealId)||{},from=qLang(q);if(from===to)return;
  const old=qAuto(d,q.ev,q.evName,q.valid,from),nw=qAuto(d,q.ev,q.evName,q.valid,to);if(q.subject===old.subject)q.subject=nw.subject;if(q.body===old.body)q.body=nw.body;
  q.lang=to;(q.opts||[]).forEach(o=>(o.items||[]).forEach(it=>qItemTr(it,to)));}
/* két választó (Ervin, 2026-11-28): nyelv (magyar / angol / német) és deviza (forint / euró / dollár / font) */
document.addEventListener('change',e=>{const t=e.target;if(t&&S.q&&t.name==='q_issuer'&&qCeo()){const f=$('mform');if(f)qRead(new FormData(f));if(t.value==='ev')S.q.issuer='ev';else delete S.q.issuer;S.q._issTouched=1;qIssKeep(S.q);S.q._pdf=null;qEdit(true);}});
document.addEventListener('change',e=>{const t=e.target;if(!t||!S.q||(t.name!=='q_lang'&&t.name!=='q_cur'))return;const f=$('mform');if(f)qRead(new FormData(f));
  if(t.name==='q_lang')qLangSwitch(['en','de'].includes(t.value)?t.value:'hu');
  else{const to=Q_FX.includes(t.value)?t.value:'HUF',from=qCurrency(S.q);if(to!==from){(S.q.opts||[]).forEach(o=>(o.items||[]).forEach(it=>{it.fx=it.fx||{};if(from!=='HUF'){if(it.eurPrice!=null){it.fx[from]=it.eurPrice;const rt=qMnbRate(S.q),c=qEurCents(it.eurPrice);if(!String(it.price??'').trim()&&rt&&c!=null)it.price=String(Math.round(c*rt/100));}else delete it.fx[from];}delete it.eurPrice;if(to!=='HUF'&&it.fx[to]!=null)it.eurPrice=it.fx[to];}));S.q.currency=to;}}   // devizánként megmarad a kézzel beírt ár: visszaváltáskor visszajön; másik devizánál a forintárból számol
  qEdit(true);});

/* a lehetőség ablakából nyitott kiküldött ajánlat: bezáráskor a lehetőség ablaka (változatlanul) visszajön */
function qsStashDeal(){if(document.querySelector('#modalRoot #mform #m-dTitle')&&typeof modalStash==='function')modalStash();}

/* Tétel-leírás: többsoros mező, ami a szöveghez nő (Ervin, 2026-12-09: „ha hosszabb a szöveg, legyen nagyobb a textbox”); Enter nem tör sort */
const Q_FS=typeof CSS!=='undefined'&&CSS.supports&&CSS.supports('field-sizing','content');   /* a böngésző maga méretezi (Chrome) – nincs mérés */
function qDescFit(t){if(!t||t.tagName!=='TEXTAREA'||!t.isConnected||Q_FS)return;t.style.height='auto';t.style.height=(t.scrollHeight+2)+'px';
  if(!t._qro&&typeof ResizeObserver!=='undefined'){t._qw=t.clientWidth;t._qro=new ResizeObserver(()=>{if(!t.isConnected){t._qro.disconnect();return;}if(t.clientWidth!==t._qw){t._qw=t.clientWidth;qDescFit(t);}});t._qro.observe(t);}}   /* a magasság a tényleges szélességhez igazodik (megnyitáskor még keskeny lehet) */
document.addEventListener('input',e=>{if(e.target&&e.target.classList&&e.target.classList.contains('q-desc'))qDescFit(e.target);});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target&&e.target.classList&&e.target.classList.contains('q-desc')&&e.target.tagName==='TEXTAREA'){e.preventDefault();}});
if(typeof MutationObserver!=="undefined")new MutationObserver(ms=>{for(const m of ms)for(const n of m.addedNodes){if(n.nodeType!==1)continue;if(n.matches&&n.matches('textarea.q-desc'))qDescFit(n);else if(n.querySelector){const L=n.querySelectorAll('textarea.q-desc');if(L.length)requestAnimationFrame(()=>L.forEach(qDescFit));}}}).observe(document.documentElement,{childList:true,subtree:true});
document.addEventListener('change',e=>{const t=e.target;if(t&&t.id==='q-qtyCol'&&S.q){S.q.qtyCol=t.checked;document.querySelectorAll('.q-items.q-pdfl').forEach(x=>x.classList.toggle('q-noqty',!t.checked));}});   /* a szerkesztőben is azonnal (2026-12-09) */

/* az ajánlatlevél formázó sávval (2026-12-10): a szerkesztő változásait a mező értékéből olvassuk */
document.addEventListener('input',e=>{const h=e.target&&e.target.closest&&e.target.closest('.rte-host');if(!h)return;const ta=h.querySelector('textarea#q-mtext');if(ta&&S.q)setTimeout(()=>{S.q.body=String(ta.value||'').replace(/\s+$/,'');},0);},true);
