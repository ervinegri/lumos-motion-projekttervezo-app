/* ===================== ÉRTÉKESÍTÉS =====================
   Lehetőségek a szerződésig: Új érdeklődő → Ajánlat kiküldve → Szerződve / Elveszett.
   Az ügyvezető mindet látja (és szűrhet értékesítőre), az értékesítő csak a sajátjait. Szerződéskor projekt jön létre
   (Tervezés szakasz) – az értékesítő ezután csak azt látja, hogy szerződve lett, a projekt részleteit és a díjakat nem. */
const DL_TOUCH=typeof matchMedia==='function'&&matchMedia('(pointer:coarse)').matches;   // érintőképernyő: saját húzás (lásd lent)
const DEAL_STAGES=[['uj','Új érdeklődő','💡'],['ajanlat','Ajánlat kiküldve','📨'],['nyert','Szerződve','✅'],['fizetve','Díjbekérő fizetve','💰'],['elveszett','Sikertelen','✕']];   // „Díjbekérő kifizetve”: szerződött lehetőség, amelynek projektjéhez kifizetett díjbekérő / számla tartozik (magától kerül ide)
/* ===== Többnapos rendezvény (napok száma, rövid kiírás) ===== */
const DEAL_DAYS_MAX=14;
const dDaysN=(a,b)=>a&&b&&b>a?Math.round((new Date(b+'T12:00:00')-new Date(a+'T12:00:00'))/864e5)+1:1;
const dIso=x=>{const z=n=>String(n).padStart(2,'0');return x.getFullYear()+'-'+z(x.getMonth()+1)+'-'+z(x.getDate());};
/* a lehetőség kijelölt napjai (nem kell egymás utániaknak lenniük); a régi, első–utolsó napos forma tartományként */
function dealDayList(d){if(!d||!d.eventDate)return [];const L=Array.isArray(d.eventDays)?d.eventDays.filter(Boolean):String(d.eventDays||'').split(',').filter(Boolean);
  if(L.length>1)return L.slice().sort();if(d.eventEnd>d.eventDate){const R=[];for(let t=new Date(d.eventDate+'T12:00:00');dIso(t)<=d.eventEnd&&R.length<62;t.setDate(t.getDate()+1))R.push(dIso(t));return R;}return [d.eventDate];}
function dealDays(d){return Math.max(1,dealDayList(d).length);}
/* napok kiírása: egymás utáni napok összevonva, hónaponként – „nov. 25., 27–29., dec. 1.” (long: „2026. november 25., 27–29., december 1.”) */
function dDaysFmt(L,long){L=(L||[]).filter(Boolean).slice().sort();if(!L.length)return '';const D=L.map(x=>new Date(x+'T12:00:00')),M=x=>long?new Intl.DateTimeFormat('hu-HU',{month:'long'}).format(x):fmtShort(dIso(x)).replace(/\s*\d+\.?\s*$/,'');
  const runs=[];D.forEach(x=>{const r=runs[runs.length-1];if(r&&x-r[1]===864e5&&x.getMonth()===r[1].getMonth())r[1]=x;else runs.push([x,x]);});
  let out=[],lastM=-1,lastY=-1;runs.forEach(([a,b])=>{const head=(a.getMonth()!==lastM||a.getFullYear()!==lastY)?((long&&a.getFullYear()!==lastY?a.getFullYear()+'. ':'')+M(a)+' '):'';lastM=a.getMonth();lastY=a.getFullYear();out.push(head+a.getDate()+(b>a?'–'+b.getDate():'')+'.');});
  return out.join(', ');}
function dealDateTxt(d){return d&&d.eventDate?(dealDays(d)>1?dDaysFmt(dealDayList(d)):fmtShort(d.eventDate)):'';}
const DEAL_OPEN=['uj','ajanlat','targyalas'],DEAL_CHANCE={uj:10,ajanlat:30,targyalas:60};
const DEAL_SOURCES=['Ajánlás','Visszatérő ügyfél','Weboldal','E-mail / telefon','Közösségi média','Rendezvényen','Hideg megkeresés','Egyéb'];
const DEAL_CT=[['','Még nincs kiküldve'],['kikuldve','Kiküldve, aláírásra vár'],['visszakuldve','Visszaküldték módosításra'],['alairva','Aláírva']];
const dealCtPill=d=>d.ctStatus?`<div class="dl-ct dl-ct-${esc(d.ctStatus)}">📝 ${({kikuldve:'Szerződés kiküldve',visszakuldve:'Szerződés: módosítás alatt',alairva:'Szerződés aláírva',nemkell:'Nem kell szerződés'})[d.ctStatus]||''}${d.ctAt&&!d.projectId?' · '+esc(fmtShort(d.ctAt)):''}</div>`:'';
const dealLbl=s=>(DEAL_STAGES.find(x=>x[0]===s)||[,s])[1];
const dealById=id=>(S.deals||[]).find(d=>d.id===id);
const dealVal=d=>{
  // Szerződés után a kapcsolt projekt aktuális nettó értéke az elsődleges adat.
  const p=d&&d.projectId&&d.stage==='nyert'&&typeof projById==='function'?projById(d.projectId):null;
  const live=p&&typeof projTotal==='function'?Math.round(projTotal(p)):0;
  return Math.max(0,live>0?live:Math.round(Number(d&&d.value)||0));
};
/* szakaszváltáskor az esély: legalább az új szakasz alapértéke (pl. „Ajánlat kiküldve” → 30%); a magasabb kézi értéket nem csökkentjük; visszalépésnél csak az előző szakasz alapértéke cserélődik */
const dealChanceFor=(from,to,cur)=>{if(to==='elveszett')return 0;const def=DEAL_CHANCE[to];if(def==null||from===to)return cur;if(cur===''||cur==null)return def;cur=+cur;return cur<def||cur===DEAL_CHANCE[from]?def:cur;};
const dealChance=d=>d.chance==null||d.chance===''?(DEAL_CHANCE[d.stage]??0):+d.chance;

/* A projekt szerződött jutaléka és a pénz beérkezése alapján elszámolt jutalék külön mutató. */
function salesCommissionPreview(d){
  if(!d||d.stage!=='nyert'||!d.projectId)return null;
  const p=typeof projById==='function'?projById(d.projectId):null;
  if(p&&isAdmin()&&typeof salesCommEst==='function'){
    const e=salesCommEst(p,d);
    if(e&&Number.isFinite(Number(e.amt)))return {amt:Math.max(0,Math.round(Number(e.amt))),pct:e.pct,base:e.base,source:'project'};
  }
  const base=dealVal(d),manual=String(d.commManual==null?'':d.commManual).trim();
  if(manual.startsWith('ft:')){
    const amount=Math.max(0,Number(manual.slice(3))||0);
    return {amt:Math.round(amount),pct:base>0?Math.round(amount/base*10000)/100:0,base,source:'manual'};
  }
  if(manual!==''&&Number.isFinite(Number(manual)))return {amt:Math.round(base*Number(manual)/100),pct:Number(manual),base,source:'manual'};
  if(d.commPct!==''&&d.commPct!=null&&Number.isFinite(Number(d.commPct)))return {amt:Math.round(base*Number(d.commPct)/100),pct:Number(d.commPct),base,source:'rate'};
  if(Number(d.commAmt)>0)return {amt:Math.round(Number(d.commAmt)),pct:base>0?Math.round(Number(d.commAmt)/base*10000)/100:0,base,source:'saved'};
  return null;
}

S.salesF=S.salesF||{q:'',owner:'',old:false};
if(!Object.prototype.hasOwnProperty.call(S.salesF,'month'))S.salesF.month=todayISO().slice(0,7);
/* Havi értékesítési nézet: az ügylet a rendezvény / projekt időpontjához tartozik.
   A dátum nélküli ügyek külön nézetben maradnak elérhetők. */
const salesShiftMonth=(m,d)=>{
  const base=/^\d{4}-\d{2}$/.test(String(m||''))?m:todayISO().slice(0,7);
  const [y,mo]=base.split('-').map(Number);
  return new Date(Date.UTC(y,mo-1+d,1)).toISOString().slice(0,7);
};
const salesDealMonth=d=>{   // Ervin döntése (2026-11-15): ahol van kifizetett díjbekérő (foglaló), annak a kifizetési hónapja; egyébként (TIG, keretszerződés, még nincs fizetés) a szerződéskötés hónapja; végül a projekt / rendezvény dátuma
  const p=d&&d.projectId&&typeof projById==='function'?projById(d.projectId):null,ok=v=>/^\d{4}-\d{2}-\d{2}/.test(String(v||''));
  const date=String(d&&!d.noAdv&&ok(d.advPaidAt)?d.advPaidAt:d&&ok(d.wonAt)?d.wonAt:p&&p.date||d&&d.eventDate||'');
  return /^\d{4}-\d{2}-\d{2}/.test(date)?date.slice(0,7):'';
};
const salesMonthText=m=>/^\d{4}-\d{2}$/.test(String(m||''))
  ?new Intl.DateTimeFormat('hu-HU',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(m+'-01T12:00:00Z'))
  :m==='undated'?'Dátum nélkül':'Összes hónap';

/* Értékesítők a szűrőhöz és a kiosztáshoz: az ügyvezető (saját lehetőségei), az értékesítők, és akinek van lehetősége */
const salesOwnerKey=s=>String(s||'').toLocaleLowerCase('hu').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim().split(/\s+/).filter(Boolean).sort().join(' ');
/* Egy személy régebbi teljes névvel és újabb rövidített fióknévvel is szerepelhet. A címzett e-mail előtagja pontosabb egyezést ad. */
function salesSelfIds(deals){
  const me=S.me||{},ids=new Set(me.id?[me.id]:[]);
  const parts=String(me.email||'').split('@')[0].split('+')[0].split(/[._-]+/).filter(Boolean);
  const emailName=parts.length>=2?salesOwnerKey(parts.join(' ')):'',current=salesOwnerKey(me.name);
  if(!emailName||!current||!parts.some(t=>salesOwnerKey(t)===current))return ids;
  (S.salesPeople||[]).forEach(x=>{if(x.userId&&salesOwnerKey(x.name)===emailName)ids.add(x.userId);});
  (deals||[]).forEach(d=>{if(d.ownerId&&salesOwnerKey(d.ownerName)===emailName)ids.add(d.ownerId);});
  return ids;
}
function salesOwners(deals){
  const m=new Map(),me=S.me||{},self=salesSelfIds(deals);
  const ownName=[...(S.salesPeople||[]).filter(x=>self.has(x.userId)).map(x=>x.name),...(deals||[]).filter(d=>self.has(d.ownerId)).map(d=>d.ownerName),me.name||'Én'].filter(Boolean).sort((a,b)=>String(b).length-String(a).length)[0];
  if(me.id)m.set(me.id,'⭐ '+ownName+' (saját)');
  (S.salesPeople||[]).forEach(x=>{const id=self.has(x.userId)?me.id:x.userId;if(id&&!m.has(id))m.set(id,'👤 '+x.name);});
  (deals||[]).forEach(d=>{const id=self.has(d.ownerId)?me.id:d.ownerId;if(id&&!m.has(id))m.set(id,'👤 '+(d.ownerName||'?'));});
  return [...m.entries()];
}
/* ===== Teljesítmény: értékesítőnként a hónap aktivitása (HubSpot), eredménye és bevétele (app) =====
   Az ügyvezető mindenkit lát, az értékesítő csak magát (a háttér is így szűr). */
function salesPerfPanel(all,owners,self,selected,m){
  const me=S.me||{},key=id=>self.has(id)?me.id:id,act=(S._hsAct||(S._hsAct={}))[m];
  if(!act&&!S._hsActBusy&&typeof call==='function'){S._hsActBusy=m;call('hsActivity',{month:m}).then(r=>{S._hsAct[m]=r||{people:[]};}).catch(e=>{S._hsAct[m]={people:[],error:errText(e)};}).finally(()=>{S._hsActBusy='';if(S.tab==='ertekesites')render(true);});}
  const isSeller=id=>id===me.id||(S.salesPeople||[]).some(x=>x.userId===id&&String(id).indexOf('crew:')!==0)||(String(id).indexOf('crew:')===0&&((crewById(String(id).slice(5))||{}).roles||[]).includes('Értékesítő'));   // csak értékesítők (+ az ügyvezető); az ajánlók (pl. „Ajánlói jutalék”) nem
  const hasComm=id=>(S.salesPeople||[]).some(x=>key(x.userId)===id&&(z=>z&&(num(z.amount)||num(z.base)))((x.comm||{})[m]));   /* az ajánló (nem értékesítő) is megjelenik, ha ebben a hónapban jutalék jár neki – így a felső „jutalék” csempe összege itt is kijön */
  const ids=owners.map(([id])=>id).filter(id=>(!selected||id===selected)&&(isSeller(id)||hasComm(id))).sort((a,b)=>(a===me.id&&isAdmin())-(b===me.id&&isAdmin()));   // az ügyvezető sora alul
  if(!ids.length)return '';
  const inM=v=>String(v||'').slice(0,7)===m,qRe=/^\[(\d{4}-\d{2})-\d{2}[^\]]*\] 📄 Árajánlat elküldve.*?(?:– ([\d\s]+) Ft)?/;
  const rows=ids.map(id=>{const ds=all.filter(d=>key(d.ownerId)===id),nm=(owners.find(o=>o[0]===id)||[])[1]||'?';
    const quotes=[],qL=[];ds.forEach(d=>String(d.note||'').split('\n').forEach(l=>{const x=qRe.exec(l);if(x&&x[1]===m){const v=num(String(x[2]||'').replace(/\s/g,''));quotes.push(v);qL.push((d.title||'?')+(v?' · '+ftFmt(v):''));}}));
    const won=ds.filter(d=>d.stage==='nyert'&&inM(d.wonAt)),lost=ds.filter(d=>d.stage==='elveszett'&&inM(d.closedAt));
    const sp=(S.salesPeople||[]).filter(x=>key(x.userId)===id),cm=sp.map(x=>(x.comm||{})[m]).filter(Boolean);
    const h=((act&&act.people)||[]).filter(x=>key(x.userId)===id),hs=k=>h.length&&h.some(x=>x.linked)?h.reduce((a,x)=>a+(num(x[k])||0),0):null;
    const nwL=ds.filter(d=>inM(d.createdAt)),negL=ds.filter(d=>d.stage==='ajanlat'||d.stage==='targyalas'),its=cm.flatMap(x=>x.items||[]);
    const tips={nw:nwL.map(d=>(d.title||'?')+(dealVal(d)?' · '+ftFmt(dealVal(d)):'')),q:qL,nego:negL.map(d=>(d.title||'?')+' · '+'ajánlat kiküldve'+(dealVal(d)?' · '+ftFmt(dealVal(d)):'')),
      won:won.map(d=>(d.title||'?')+' · '+ftFmt(dealVal(d))),conv:won.map(d=>'✅ '+(d.title||'?')).concat(lost.map(d=>'✕ '+(d.title||'?')+(d.lostReason?' – '+d.lostReason:''))),
      base:its.map(x=>x.name+' · '+(x.invNo||'számla')+' · '+String(x.paidAt||'').slice(5).replace('-','.')+'. · '+(num(x.paidNet)>num(x.base)?'befolyt '+ftFmt(x.paidNet)+' − '+ftFmt(num(x.paidNet)-num(x.base))+' szervezői jutalék / továbbszámlázott költség = ':'')+ftFmt(x.base))};
    return {tips,ref:!isSeller(id),boss:id===me.id&&isAdmin(),nm:nm.replace(/^[⭐👤🤝]\s*/u,'').replace(/\s*\(saját\)$/,''),linked:h.some(x=>x.linked),calls:hs('calls'),meet:hs('meetings'),mail:hs('emails'),cont:hs('contacts'),
      nw:ds.filter(d=>inM(d.createdAt)).length,nego:ds.filter(d=>d.stage==='ajanlat'||d.stage==='targyalas').length,qn:quotes.length,qv:quotes.reduce((a,b)=>a+b,0),
      wn:won.length,wv:won.reduce((a,d)=>a+dealVal(d),0),conv:won.length+lost.length?Math.round(won.length*100/(won.length+lost.length)):null,
      base:cm.reduce((a,x)=>a+num(x.base),0),comm:cm.reduce((a,x)=>a+num(x.amount),0)};});
  const tl=(head,L)=>head+(L&&L.length?':\n'+L.slice(0,15).map(x=>'• '+x).join('\n')+(L.length>15?'\n… és még '+(L.length-15):''):'\n(nincs)'),
    hsT=(r,what,head)=>!act?'HubSpot-adatok betöltése…':!r.linked?'Nincs párja a HubSpot-felhasználók között':head+' · '+salesMonthText(m);
  const c=(v,tip)=>`<td class="r"${tip?` data-tip="${esc(tip)}"`:''}>${v==null?'<span class="muted">–</span>':v}</td>`,ft=v=>v?ftFmt(v):'<span class="muted">0</span>';
  const err=act&&act.error?`<p class="hint bad-txt" style="margin:6px 0 0">HubSpot: ${esc(act.error)}</p>`:''+(act&&act.syncErr?`<p class="hint bad-txt" style="margin:6px 0 0">HubSpot-visszaírás hibája: ${esc(act.syncErr)}</p>`:'');
  return `<details class="panel sales-perf" ${S._perfOpen===false?'':'open'}><summary><h3>📈 Teljesítmény · ${esc(salesMonthText(m))}</h3><span class="aside">${act?'HubSpot-aktivitás + eredmény az appból':'HubSpot-adatok betöltése…'}</span></summary>
    <div class="sheet-wrap"><table class="sheet perf-tbl"><thead><tr><th rowspan="2">Értékesítő</th><th colspan="4" class="perf-g">Aktivitás <small>(HubSpot)</small></th><th colspan="3" class="perf-g">Megkeresés, tárgyalás</th><th colspan="2" class="perf-g">Eredmény</th><th colspan="2" class="perf-g">Bevétel <small>(nettó)</small></th></tr>
    <tr><th class="r">📞 Hívás</th><th class="r">🤝 Megbeszélés</th><th class="r">✉️ E-mail</th><th class="r">👤 Új kontakt</th><th class="r">💡 Új lehetőség</th><th class="r">📄 Ajánlat ki</th><th class="r">💬 Folyamatban</th><th class="r">✅ Szerződés</th><th class="r" data-tip="Sikerességi arány a hónapban: szerződött ÷ (szerződött + sikertelenként lezárt). A még nyitott lehetőségek nem számítanak bele.">🎯 Arány</th><th class="r" data-tip="A ténylegesen befolyt nettó ügyfélbevétel, a szervezőnek járó jutalék és a továbbszámlázott költségek nélkül – erre jár a jutalék">💰 Jutalékalap</th><th class="r">Jutalék</th></tr></thead>
    <tbody>${rows.map(r=>`<tr${r.boss?' class="perf-boss"':''}><td><b>${esc(r.nm)}</b>${r.boss?' <span class="muted" data-tip="Átmeneti: az értékesítést Péter viszi – ez a szám hónapról hónapra csökkenjen">· ügyvezető</span>':''}${r.ref?' <span class="muted" data-tip="Nem értékesítő: ajánlásért (pl. a projekten szerzett megrendelésért) jár neki jutalék">· ajánló</span>':''}${act&&!r.linked?' <span class="muted" data-tip="Nincs párja a HubSpot-felhasználók között (sem e-mail-cím, sem név alapján)">· nincs HubSpot</span>':''}</td>${c(r.calls,hsT(r,'hívás','A HubSpotban rögzített hívások (tulajdonos szerint)'))}${c(r.meet,hsT(r,'megbeszélés','A HubSpotban rögzített megbeszélések'))}${c(r.mail,hsT(r,'kimenő e-mail','A HubSpotban naplózott kimenő e-mailek'))}${c(r.cont,hsT(r,'új kapcsolattartó','A HubSpotban ebben a hónapban létrehozott, hozzá rendelt kapcsolattartók'))}${c(r.nw,tl('Ebben a hónapban létrehozott lehetőségek',r.tips.nw))}${c(r.qn?r.qn+(r.qv?' · '+ftFmt(r.qv):''):0,tl('Az appból kiküldött árajánlatok (nettó)',r.tips.q))}${c(r.nego,tl('Most „Ajánlat kiküldve” szakaszban',r.tips.nego))}${c(r.wn?r.wn+' · '+ftFmt(r.wv):0,tl('Ebben a hónapban szerződött lehetőségek',r.tips.won))}${c(r.conv==null?null:r.conv+'%',tl('Szerződött / (szerződött + sikertelen) ebben a hónapban',r.tips.conv))}${c(ft(r.base),tl('Jutalékalap = befolyt nettó ügyfélbevétel − szervezői jutalék − továbbszámlázott költség',r.tips.base))}${c(ft(r.comm),'A befolyt díj után járó jutalék ebben a hónapban (sávos / kézi %)')}</tr>`).join('')}</tbody>${rows.length>1?`<tfoot><tr class="perf-sum"><td><b>Összesen</b></td><td colspan="9"></td>${c('<b>'+ftFmt(rows.reduce((a,r)=>a+r.base,0))+'</b>')}${c('<b>'+ftFmt(rows.reduce((a,r)=>a+r.comm,0))+'</b>')}</tr></tfoot>`:''}</table></div>${err}</details>`;
}
/* Az „Elveszett” oszlop alapból becsukva (keskeny sáv); a nézőnként megjegyzett állapot csak kényelmi beállítás */
function salesPaidOpen(){try{return localStorage.getItem('lpm_paid_open')!=='0';}catch(e){return true;}}   /* a „Díjbekérő fizetve” oszlop is becsukható (alapból nyitva) */
function salesLostOpen(){try{return localStorage.getItem('lpm_lost_open')==='1';}catch(e){return false;}}
function viewSales(){
  const f=S.salesF,T=todayISO(),all=(S.deals||[]).filter(d=>!(d.projectId&&typeof isFree==='function'&&(q=>q&&isFree(q))(projById(d.projectId)))),admin=isAdmin();   // nem fizetős projekt nem értékesítés: nem jelenik meg a lehetőségek között
  const owners=salesOwners(all),self=salesSelfIds(all),selected=self.has(f.owner)&&S.me?S.me.id:f.owner;
  if(selected!==f.owner)f.owner=selected;  // régi szűrőérték átvezetése ugyanarra a személyre
  // Az értékesítési Kanban folyamatos: minden időpontból láthatók a lehetőségek.
  // A hónapválasztó kizárólag a havi eredmény- és jutalékmutatókat befolyásolja.
  const month=/^\d{4}-\d{2}$/.test(f.month)?f.month:f.month==='all'?'all':T.slice(0,7);
  f.month=month;
  let L=all.filter(d=>!selected||(selected===(S.me&&S.me.id)?self.has(d.ownerId):d.ownerId===selected));
  if(f.q.trim())L=L.filter(d=>fold([d.title,d.client,d.contactName,d.venue,d.note,d.ownerName].join(' ')).includes(fold(f.q.trim())));
  const open=L.filter(d=>DEAL_OPEN.includes(d.stage)),won=L.filter(d=>d.stage==='nyert'),lost=L.filter(d=>d.stage==='elveszett');
  const sum=a=>a.reduce((s,d)=>s+dealVal(d),0),weighted=open.reduce((s,d)=>s+dealVal(d)*dealChance(d)/100,0);
  const wonM=month==='all'?won:won.filter(d=>salesDealMonth(d)===month),rate=won.length+lost.length?Math.round(won.length*100/(won.length+lost.length)):null;
  const contractComms=wonM.map(salesCommissionPreview).filter(x=>x&&x.amt>0),contractedComm=contractComms.reduce((sum,x)=>sum+x.amt,0);
  const late=open.filter(d=>d.nextDate&&d.nextDate<T).length,noNext=open.filter(d=>!d.nextStep&&!d.nextDate).length;
  const stOf=d=>d.stage==='nyert'&&(d.advPaidAt||d.noAdv)?'fizetve':d.stage==='targyalas'?'ajanlat':d.stage;   /* a megszűnt „Tárgyalás” az „Ajánlat kiküldve” oszlopban */
  const byStage=s=>L.filter(d=>stOf(d)===s).sort((a,b)=>DEAL_OPEN.includes(s)?String(a.nextDate||'9999').localeCompare(String(b.nextDate||'9999'))||String(a.eventDate||'9999').localeCompare(String(b.eventDate||'9999')):String(b.closedAt||b.wonAt||'').localeCompare(String(a.closedAt||a.wonAt||'')));
  const lostOpen=salesLostOpen(),paidOpen=salesPaidOpen(),TOG={elveszett:['dl-lost-tog','Sikertelen lehetőségek kinyitása'],fizetve:['dl-paid-tog','Fizetett díjbekérős lehetőségek kinyitása']};
  const col=([s,lbl,ic])=>{const arr=byStage(s);if((s==='elveszett'&&!lostOpen)||(s==='fizetve'&&!paidOpen))return `<section class="dl-col dl-${s} dl-col-closed" data-stage="${s}"><button type="button" class="dl-col-tog" data-action="${TOG[s][0]}" aria-expanded="false" title="${TOG[s][1]}"><span class="dl-vert">${ic} ${lbl}</span><span class="dl-colc">${arr.length}</span></button></section>`;
    return `<section class="dl-col dl-${s}" data-stage="${s}"><header class="dl-colh">${TOG[s]?`<button type="button" class="dl-col-x" data-action="${TOG[s][0]}" aria-expanded="true" title="Oszlop becsukása">‹</button>`:''}<span>${ic} ${lbl}</span><span class="dl-colc">${arr.length}${DEAL_OPEN.includes(s)||s==='nyert'||s==='fizetve'?`<small>${arr.length?' · '+ftFmt(sum(arr)):''}</small>`:''}</span></header>
    ${DEAL_OPEN.includes(s)?`<button class="dl-add dl-add-top" type="button" data-action="deal-new" data-stage="${s}">＋ Hozzáadás</button>`:''}<div class="dl-list">${arr.map(dealCard).join('')||(DEAL_OPEN.includes(s)?'':`<p class="dl-empty">—</p>`)}</div></section>`;};
  return `<div class="page-head sales-head"><div class="grow">${admin?'':'<p class="sub">Csak a saját lehetőségeidet látod</p>'}</div>
      <div class="sales-monthbar">
      <div class="sales-monthnav" role="group" aria-label="Értékesítés havi nézete">
        <button class="btn outline sales-month-arrow" type="button" data-action="sales-month-shift" data-d="-1" aria-label="Előző hónap" title="Előző hónap">‹</button>
        <button class="mnav-chip on sales-month-title" type="button" data-action="sales-month-today" title="Ugrás az aktuális hónapra" aria-live="polite">${esc(salesMonthText(month))}</button>
        <button class="btn outline sales-month-arrow" type="button" data-action="sales-month-shift" data-d="1" aria-label="Következő hónap" title="Következő hónap">›</button>
        <button class="btn outline sales-month-all${month==='all'?' active':''}" type="button" data-action="sales-month-all" aria-pressed="${month==='all'}">Összes időszak</button>
      </div>
      <span class="sales-monthhint">Havi eredmények · a kártyák minden időszakból láthatók</span>
    </div>
      <div class="dl-hbtns"><button class="btn btn-ark" type="button" data-action="quote-pick" title="Árajánlat küldése egy lehetőséghez">📄 Árajánlat<span class="dl-lg">&nbsp;küldése</span></button>
      <button class="btn outline" type="button" data-action="ark-open" title="Árkalkulátor (árajánlat nélkül)">🧮 <span class="dl-lg">Árkalkulátor</span><span class="dl-sm">Kalkulátor</span></button>
      <button class="btn primary" type="button" data-action="deal-new">+ Új<span class="dl-lg">&nbsp;lehetőség</span></button></div></div>


    <div class="tiles fin-tiles">
      <div class="tile"><div class="tile-n">${open.length}</div><div class="tile-l">nyitott lehetőség · ${ftFmt(sum(open))}${late?` · <b class="bad-txt">${late} lejárt teendő</b>`:noNext?` · ${noNext} teendő nélkül`:''}</div></div>
      <div class="tile" data-tip="A nyitott lehetőségek értéke az esélyükkel súlyozva"><div class="tile-n">${ftFmt(weighted)}</div><div class="tile-l">várható bevétel (súlyozott)</div></div>
      <div class="tile${wonM.length?' ok':''}"><div class="tile-n">${ftFmt(sum(wonM))}</div><div class="tile-l">${month==='all'?'összes szerződött projekt':'szerződött projekt · '+salesMonthText(month)} · ${wonM.length} db</div></div>
      ${(()=>{const payMonth=month==='all'?T.slice(0,7):month,ow=admin&&selected,
        people=(S.salesPeople||[]).filter(x=>!ow||(ow===(S.me&&S.me.id)?self.has(x.userId)||self.has(x.id):x.userId===ow||x.id===ow)),
        records=people.map(x=>(x.comm||{})[payMonth]).filter(Boolean),
        paidBase=records.reduce((sum,x)=>sum+num(x.base),0),
        paidComm=records.reduce((sum,x)=>sum+num(x.amount),0),
        cl=wonM.map(d=>({d,c:salesCommissionPreview(d)})).filter(x=>x.c&&x.c.amt>0),its=records.flatMap(x=>x.items||[]),
        tip='A jutalék a fizetéstől számít: abban a hónapban jár, amikor az ügyfél kifizette a számlát (a befolyt nettó összeg után). A szerződött jutalék csak tájékoztató – az adott hónapban megkötött projektek teljes jutalékalapjára számolva.'
          +(cl.length?'\n\nSzerződött projektek:\n'+cl.map(x=>'• '+(x.d.title||'?')+' · alap '+ftFmt(x.c.base!=null?x.c.base:dealVal(x.d))+' · jutalék '+ftFmt(x.c.amt)+(x.c.pct!=null&&x.c.pct!==''?' ('+x.c.pct+'%)':'')).join('\n'):'')
          +(its.length?'\n\nBefolyt után elszámolt ('+payMonth+'):\n'+its.map(x=>'• '+x.name+' · '+(x.invNo||'számla')+' · '+String(x.paidAt||'').slice(5).replace('-','.')+'. · '+(num(x.paidNet)>num(x.base)?'befolyt '+ftFmt(x.paidNet)+' − '+ftFmt(num(x.paidNet)-num(x.base))+' (szervezői jutalék / továbbszámlázott) = ':'')+'alap '+ftFmt(x.base)).join('\n'):'');
        return '<div class="tile'+(paidComm?' ok':'')+'" data-tip="'+esc(tip)+'"><div class="tile-n">'+ftFmt(paidComm)+'</div><div class="tile-l">jutalék a befolyt összeg után ('+esc(salesMonthText(payMonth))+') · kifizetett alap: '+ftFmt(paidBase)+(contractedComm?'<div class="sales-comm-settled">tájékoztató: szerződött jutalék · '+contractComms.length+' projekt: '+ftFmt(contractedComm)+'</div>':'')+'</div></div>';})()}
    </div>
    ${salesPerfPanel(all,owners,self,selected,month==="all"?T.slice(0,7):month)}
    <div class="toolbar sales-tb"><input class="inp search" id="q-sales" type="search" placeholder="Keresés: név, ügyfél, kapcsolattartó…" value="${esc(f.q)}" aria-label="Keresés">
      ${admin?`<label class="sales-own"><span>Értékesítő:</span><select class="inp" id="sales-owner" data-cmb="Válassz értékesítőt…" aria-label="Kinek a lehetőségeit nézed"><option value="__all"${f.owner?'':' selected'}>👥 Mindenki</option>${owners.map(([id,n])=>`<option value="${esc(id)}"${f.owner===id?' selected':''}>${esc(n||'?')}</option>`).join('')}</select></label>`:''}</div>
    <div class="dl-board${lostOpen?'':' lost-closed'}${paidOpen?'':' paid-closed'}">${DEAL_STAGES.map(col).join('')}</div>
`;
}
/* kiküldött ajánlat ideje: a mentett adat, vagy (régebbi ajánlatnál) a jegyzet „📄 Árajánlat elküldve” sora */
const dealSentAt=d=>{if(d.qSent)return String(d.qSent).slice(0,10);const m=/\[(\d{4}-\d{2}-\d{2}) \d{2}:\d{2}[^\]]*\] 📄 Árajánlat elküldve/.exec(String(d.note||''));return m?m[1]:'';};
function dealCard(d){const T=todayISO(),od=d.nextDate&&d.nextDate<T&&DEAL_OPEN.includes(d.stage),td=d.nextDate===T;
  const foot=d.stage==='nyert'?`<div class="dl-won">✅ Szerződve${d.wonAt?' · '+esc(fmtShort(d.wonAt)):''}</div>${!d.advPaidAt&&d.noAdv?`<div class="dl-won dl-paid">📄 ${d.noAdv==='keret'?'Keretszerződés':'TIG-gel számlázzuk'} – nem kell díjbekérő</div>`:''}${d.advPaidAt?`<div class="dl-won dl-paid">💰 Díjbekérő kifizetve${/^\d{4}-\d\d-\d\d$/.test(d.advPaidAt)?' · '+esc(fmtShort(d.advPaidAt)):''}</div>`:''}`:d.stage==='elveszett'?`<div class="dl-lost">✕ ${esc(d.lostReason||'Sikertelen')}</div>`
    :(d.nextStep||d.nextDate)?`<div class="dl-next${od?' late':td?' today':''}">➜ ${esc(d.nextStep||'Teendő')}${d.nextDate?` · <b>${od?'lejárt: ':td?'ma':''}${td?'':esc(fmtShort(d.nextDate))}</b>`:''}</div>`:`<div class="dl-next none">➜ nincs következő lépés</div>`;
  return `<article class="dl-card${d.projectId?' dl-proj':''}"${d.projectId?' title="Ehhez az ügylethez már van projekt"':''} draggable="${d.stage==='nyert'||(typeof DL_TOUCH!=='undefined'&&DL_TOUCH)?'false':'true'}" data-deal="${esc(d.id)}" data-action="deal-open" data-id="${esc(d.id)}" tabindex="0">
    <div class="dl-t">${d.projectId&&!isSales()&&typeof projById==='function'&&projById(d.projectId)?`<button type="button" class="dl-project-link" data-action="deal-proj" data-id="${esc(d.projectId)}" title="Projekt megnyitása: ${esc(d.title)}" aria-label="Projekt megnyitása: ${esc(d.title)}">${esc(d.title)} <span aria-hidden="true">↗</span></button>`:esc(d.title)}</div>${d.contactName?`<div class="dl-c">${esc(d.contactName)}</div>`:d.client?`<div class="dl-c">${esc(d.client)}</div>`:''}
    ${(typeof dealSentAt==='function'&&dealSentAt(d))&&DEAL_OPEN.includes(d.stage)?`<button type="button" class="dl-qdraft dl-qsent" data-action="q-sent-open" data-id="${esc(d.id)}" data-work="Ajánlat betöltése – ${esc(d.title||'')}" title="A kiküldött árajánlat megnyitása">📨 Ajánlat kiküldve · ${esc(fmtShort(dealSentAt(d)))}</button>`:''}
    ${d.qDraft?`<button type="button" class="dl-qdraft" data-action="q-draft-cont" data-id="${esc(d.id)}" data-work="Mentett ajánlat betöltése – ${esc(d.title||'')}" title="Mentett, még ki nem küldött árajánlat – folytatás">📄 Mentett ajánlat</button>`:''}
    <div class="dl-m"><span>${d.eventDate?'📅 '+esc(dealDateTxt(d))+(dealDays(d)>1?' <small class="muted">· '+dealDays(d)+' nap</small>':''):'<span class="muted">nincs dátum</span>'}</span><b>${dealVal(d)?ftFmt(dealVal(d)):'<span class="muted">?</span>'}</b></div>
    ${dealCtPill(d)}${(()=>{const c=salesCommissionPreview(d);return c&&c.amt>0?'<div class="dl-comm" data-tip="A projekt szerződött jutaléka"><span>💼 Jutalék: <b>'+ftFmt(c.amt)+'</b></span>'+(c.pct!==''&&c.pct!=null?'<span class="dl-comm-pct">'+esc(String(c.pct).replace('.',','))+'%</span>':'')+'</div>':'';})()}${foot}${DEAL_OPEN.includes(d.stage)||isAdmin()||d.ownerName?`<div class="dl-f">${DEAL_OPEN.includes(d.stage)?`<span class="dl-ch" data-tip="Esély a szerződésre">${dealChance(d)}%</span>`:'<span></span>'}${d.ownerName?`<span class="dl-own-n">👤 ${esc(d.ownerName)}</span>`:''}</div>`:''}</article>`;}

/* Új lehetőségnél: milyen szolgáltatások jöhetnek szóba (többet is lehet) */
const DEAL_SERVICES=['Előadásrögzítés','Élő közvetítés (stream)','Kreatív videózás','Aftermovie / összefoglaló videó','Interjúk / imázsfilm','Short videók','Fotózás','Drónfelvétel','Videóvágás / utómunka','Vizuál-, hang- és fénytechnika','Egyéb'];
/* Általános ajánlat (árlista): az érdeklődő nem konkrét rendezvényre kér árat, csak igényei vannak (pl. összehasonlításhoz) – nincs rendezvénytípus, helyszín, dátum;
   a megnevezés és a következő lépés magától kitöltődik. A „Rendezvény típusa” mezőben tároljuk (új oszlop nélkül). */
const DEAL_GEN='Általános ajánlat',dealGen=d=>!!d&&d.eventType===DEAL_GEN;
/* ===== Többnapos rendezvény: egy mezőben az első és (ha kell) az utolsó nap – naptárban két kattintás ===== */
function dRangeField(k,label,start,days){const L=(days&&days.length>1?days:[start]).filter(Boolean);return `<div class="field d-rangef"><label for="m-${k}R">${label}</label><input class="inp d-range" id="m-${k}R" type="text" readonly data-k="${k}"><input type="hidden" name="${k}" id="m-${k}" value="${esc(L[0]||'')}"><input type="hidden" name="${k}Days" id="m-${k}Days" value="${esc(L.length>1?L.join(','):'')}"><small class="hint d-rangeh" id="m-${k}H"></small></div>`;}
/* naptár: tetszőleges napok kijelölése (pl. 25., 27., 29.) – kattintás kijelöl, újrakattintás kivesz */
function dRangeInit(k){const el=$('m-'+k+'R'),a=$('m-'+k),b=$('m-'+k+'Days');if(!el||!a||!window.flatpickr)return;
  const cur=()=>(b.value?b.value.split(','):[a.value]).filter(Boolean);
  const hint=()=>{const h=$('m-'+k+'H');if(!h)return;const n=cur().length;h.textContent=n>1?'🗓️ '+n+' nap kijelölve – az árajánlat és a projekt is ennyi nappal számol. Újrakattintással kivehetsz egy napot.':'';h.hidden=!h.textContent;};
  const fp=flatpickr(el,{mode:'multiple',locale:fpLocale(),dateFormat:'Y-m-d',conjunction:',',altInput:true,altFormat:'Y. F j.',disableMobile:true,closeOnSelect:false,defaultDate:cur(),
    onChange:(sel,str,inst)=>{let L=sel.map(x=>inst.formatDate(x,'Y-m-d')).filter((x,i,A)=>A.indexOf(x)===i).sort();
      if(L.length>DEAL_DAYS_MAX){toast('Legfeljebb '+DEAL_DAYS_MAX+' nap jelölhető ki.',true);L=L.slice(0,DEAL_DAYS_MAX);inst.setDate(L,false);}
      if(L.length>1&&dDaysN(L[0],L[L.length-1])>62){toast('A kijelölt napok legfeljebb 2 hónapon belül lehetnek.',true);L=L.filter(x=>dDaysN(L[0],x)<=62);inst.setDate(L,false);}
      a.value=L[0]||'';b.value=L.length>1?L.join(','):'';hint();setTimeout(show,0);const f=a.form;if(f)f.dispatchEvent(new Event('input',{bubbles:true}));}});
  if(fp.altInput){fp.altInput.className=el.className+' fp-alt';fp.altInput.placeholder=el.placeholder;fp.altInput.setAttribute('aria-label',(document.querySelector('label[for="m-'+k+'R"]')||{}).textContent||'Dátum');}
  /* kiírás: egy napnál „2026. november 25., szerda”, többnél tömören: „2026. november 25., 27–29.” */
  function show(){if(!fp.altInput)return;const L=cur();fp.altInput.value=!L.length?'':L.length===1?new Intl.DateTimeFormat('hu-HU',{year:'numeric',month:'long',day:'numeric',weekday:'long'}).format(new Date(L[0]+'T12:00:00')):dDaysFmt(L,true)+' · '+L.length+' nap';}
  fp.config.onValueUpdate.push(()=>setTimeout(show,0));fp.config.onClose.push(()=>setTimeout(show,0));show();hint();}
function dGenApply(on){const f=$('mform');if(!f)return;f.classList.toggle('dl-gen',on);['m-dTitle','m-dType','m-dVenue','m-dDate','m-dValue','m-pre'].forEach(id=>{const el=$(id),fl=el&&el.closest('.field');if(fl)fl.hidden=on;});   /* árlistánál nincs megnevezés (magától: „Általános ajánlat – cég”), várható érték és előfoglalás sem */
  document.querySelectorAll('#mform .dl-kind label').forEach(l=>l.classList.toggle('on',l.querySelector('input').checked));
  if(on){const ns=$('m-dNext'),nn=$('m-dNextD');if(ns&&!ns.value.trim())ns.value='Árajánlat utánkövetése';if(nn&&!nn.value){const d=new Date();d.setDate(d.getDate()+7);const v=d.toISOString().slice(0,10);if(nn._flatpickr)nn._flatpickr.setDate(v,true);else nn.value=v;}}}
document.addEventListener('change',e=>{if(e.target&&e.target.name==='dKind')dGenApply(e.target.value==='gen');});
/* a lehetőség ablakában: az ügyfél összes ajánlata (kiküldött / mentett) és új ajánlat ugyanennek az ügyfélnek */
function dealQuotesBox(d){const k=fold(d.client||''),em=String(d.contactEmail||'').trim().toLowerCase();if(!k&&!em)return '';
  const L=(S.deals||[]).filter(x=>(k&&fold(x.client||'')===k)||(em&&String(x.contactEmail||'').trim().toLowerCase()===em)).filter(x=>dealSentAt(x)||x.qDraft).sort((a,b)=>String(dealSentAt(b)||b.updatedAt||'').localeCompare(String(dealSentAt(a)||a.updatedAt||'')));
  const st=x=>{const r=DEAL_STAGES.find(y=>y[0]===(x.stage==='targyalas'?'ajanlat':x.stage))||[];return (r[2]||'')+' '+(r[1]||'');};
  setTimeout(()=>{if(!d.qDraft&&!dealSentAt(d)&&(isAdmin()||(S.me&&d.ownerId===S.me.id)))call('quoteDraft',{dealId:d.id,op:'get'}).then(dr=>{if(!dr||!dr.q||d.qDraft)return;d.qDraft=dr.at||'1';const bx=document.querySelector('#mform .dl-qbox');if(bx){bx.outerHTML=dealQuotesBox(d);}try{dealHeadRefresh(document.querySelector('#modalRoot'));}catch(e){}}).catch(()=>{});   /* (2026-12-09) ha a lista még nem tudott a mentett ajánlatról, itt pótoljuk */
    dealQuoteMails(d.id);if(typeof qsGet==='function'){L.filter(x=>dealSentAt(x)).slice(0,3).forEach(x=>qsGet(x.id).catch(()=>{}));if(L.some(x=>dealSentAt(x))&&typeof pdfLib==='function')Promise.resolve().then(pdfLib).catch(()=>{});}},0);   // a lehetőség(ek) legutóbbi ajánlata már az ablak megnyitásakor töltődik – kattintásra azonnal nyílik
  const grp=x=>{const sent=dealSentAt(x);return `<div class="dl-qgrp" data-qg="${esc(x.id)}"><button type="button" class="dl-qrow${x.id===d.id?' cur':''}" data-action="${sent?'q-sent-open':'q-draft-cont'}" data-id="${esc(x.id)}" data-work="Ajánlat betöltése – ${esc(x.title||'')}"><span class="dl-qr-t">${esc(x.title||'Ajánlat')}${sent?' <small class="muted">· legutóbbi</small>':''}</span><span class="dl-qr-m">${[sent?'kiküldve '+esc(fmtShort(sent)):'📄 mentett, nincs kiküldve',dealVal(x)?ftFmt(dealVal(x)):'',sent&&['ajanlat','targyalas'].includes(x.stage)?'':esc(st(x))].filter(Boolean).join(' · ')}</span></button><div class="dl-qold"></div></div>`;};
  /* (Ervin, 2026-12-09: „ez már egy új ajánlat, és közben mutatja ezeket”) – kint csak ennek a lehetőségnek az ajánlatai; az ügyfél többi ajánlata egy becsukott sorban */
  const cur=L.filter(x=>x.id===d.id),oth=L.filter(x=>x.id!==d.id);
  setTimeout(()=>dealCtMails(d.id),0);
  return `<div class="field full dl-qbox${cur.length?'':' dl-qbox-min'}"${L.length?'':' hidden'}>${cur.length?`<div class="dl-qbox-h"><b>📨 Ajánlatok</b></div><div class="dl-qrows">${cur.map(grp).join('')}</div>`:''}<details class="dl-qother"${oth.length?'':' hidden'}><summary>📁 Az ügyfél korábbi ajánlatai <span class="dl-qother-n">(${oth.length})</span></summary><div class="dl-qrows">${oth.map(grp).join('')}</div></details><div class="dl-ctbox" data-did="${esc(d.id)}" hidden></div></div>`;}   /* ha nincs ajánlat (sem mentett, sem kiküldött levél), a doboz nem foglal helyet */
/* az ügyfélnek kiküldött szerződések (Gmail „Elküldött” – az appból és kézzel küldöttek is), kattintásra a csatolt szerződés (Ervin, 2026-12-13) */
const DCT_C={};
async function dealCtMails(did){const paint=R=>{const bx=document.querySelector('#mform .dl-ctbox[data-did="'+CSS.escape(did)+'"]');if(!bx)return;const L=(R&&R.list)||[];bx.hidden=!L.length;{const qb=bx.closest('.dl-qbox');if(qb&&L.length)qb.hidden=false;}if(!L.length){bx.innerHTML='';return;}
    const to=m=>esc(String(m.to||'').split(/\s*,\s*/)[0].replace(/^.*<([^>]+)>.*$/,'$1'));
    bx.innerHTML='<div class="dl-qbox-h"><b>📝 Kiküldött szerződések</b></div><div class="dl-qrows">'+L.map((m,i)=>`<button type="button" class="dl-qrow" data-action="deal-ct-open" data-did="${esc(did)}" data-msg="${esc(m.msg)}" data-work="Szerződés megnyitása"><span class="dl-qr-t">${esc(m.file.replace(/\.(pdf|docx?)$/i,''))}${i===0?' <small class="muted">· legutóbbi</small>':''}</span><span class="dl-qr-m">kiküldve ${esc(fmtShort(m.at.slice(0,10)))} ${esc(m.at.slice(11,16))}${m.to?' · '+to(m):''}</span></button>`).join('')+'</div>';};
  const c=DCT_C[did];if(c)paint(c);
  try{const R=await call('quoteSent',{dealId:did,op:'contracts',em:typeof dqmEmails==='function'?dqmEmails(did):[]});DCT_C[did]=R;paint(R);}catch(e){if(!c)console.warn('Szerződések:',e);}}
ACT['deal-ct-open']=async b=>{const w=window.open('about:blank','_blank');if(w)try{w.document.title='Szerződés';w.document.body.innerHTML='<p style="font:16px system-ui;padding:24px;color:#555">Szerződés betöltése…</p>';}catch(e){}
  try{const r=await call('quoteSent',{dealId:b.dataset.did,op:'ctpdf',msg:b.dataset.msg});if(!r||!r.b64)throw new Error('A levélben nem található a szerződés.');const bin=atob(r.b64),u8=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u8[i]=bin.charCodeAt(i);
    const url=URL.createObjectURL(new File([u8],r.name||'szerzodes.pdf',{type:r.mime||'application/pdf'}));
    if(w&&/pdf/.test(r.mime||'')){w.location.href=url;}else{if(w)w.close();const a=document.createElement('a');a.href=url;a.download=r.name||'szerzodes';document.body.appendChild(a);a.click();a.remove();}
    setTimeout(()=>URL.revokeObjectURL(url),120000);}catch(e){if(w)w.close();handleErr(e);}};
/* az ügyfélnek kiküldött ajánlat-levelek (Gmail „Elküldött”): minden kiküldés külön sor, kattintásra a PDF */
/* „Kiküldött ajánlatok” a lehetőség ablakában: a legutóbbi eredményt azonnal kirajzoljuk (nincs „Betöltés…”), a friss lista a háttérben jön, és csak változásnál rajzolódik újra.
   A lehetőség-kártyára mutatva már előtöltjük, így az első megnyitáskor is rögtön ott van. */
const DQM_C={},DQM_P={};
function dqmEmails(did){const d=(S.deals||[]).find(x=>x.id===did)||{},k=fold(d.client||''),em=[];(S.deals||[]).filter(x=>x.id===did||(k&&fold(x.client||'')===k)).forEach(x=>[x.contactEmail,x.contactEmail2].forEach(e=>String(e||'').split(/[,;\s]+/).forEach(y=>{y=y.trim().toLowerCase();if(/@/.test(y)&&em.indexOf(y)<0)em.push(y);})));return em.slice(0,6);}
function dqmFetch(did){return DQM_P[did]||(DQM_P[did]=call('quoteSent',{dealId:did,op:'all',em:dqmEmails(did)}).then(R=>{DQM_C[did]={R,at:Date.now()};return R;}).finally(()=>{setTimeout(()=>{delete DQM_P[did];},0);}));}
document.addEventListener('pointerover',e=>{const c=e.target&&e.target.closest&&e.target.closest('.dl-card[data-id]');if(!c)return;const id=c.dataset.id,x=DQM_C[id];if(x&&Date.now()-x.at<120000)return;if(!DQM_P[id])dqmFetch(id).catch(()=>{});},{passive:true});
function dqmRender(did,R){const L=((R&&R.list)||[]).slice().sort((a,b)=>String(b.at).localeCompare(String(a.at))),G=(R&&R.diag)||{},bx=document.querySelector('#mform .dl-qbox');if(!bx)return;
  /* egy lista (Ervin, 2026-11-28): a lehetőség sora maga a legutóbbi kiküldés (dátum, idő, összeg, címzett) – kattintásra annak PDF-je; a korábbi kiküldések alatta „↳” sorként */
  const to=m=>m.to?esc(String(m.to).split(/\s*,\s*/)[0].replace(/^.*<([^>]+)>.*$/,'$1')):'',when=m=>esc(fmtShort(m.at.slice(0,10)))+' '+esc(m.at.slice(11,16));
  const st=x=>{const r=DEAL_STAGES.find(y=>y[0]===(x.stage==='targyalas'?'ajanlat':x.stage))||[];return ((r[2]||'')+' '+(r[1]||'')).trim();};
  const by={};L.forEach(m=>{(by[m.dealId]=by[m.dealId]||[]).push(m);});const rest=[];
  Object.keys(by).forEach(id=>{const g=bx.querySelector('.dl-qgrp[data-qg="'+CSS.escape(id)+'"]'),ms=by[id];if(!g){rest.push(...ms);return;}
    const row=g.querySelector('.dl-qrow'),x=(S.deals||[]).find(y=>y.id===id)||{},m=ms[0],meta=g.querySelector('.dl-qr-m');
    if(row){row.dataset.action='q-sent-open';row.dataset.at=m.at;}
    if(meta)meta.innerHTML=['kiküldve '+when(m),qSentMoney(m)||(dealVal(x)?ftFmt(dealVal(x)):''),to(m),['ajanlat','targyalas'].includes(x.stage)?'':esc(st(x))].filter(Boolean).join(' · ');   /* „Ajánlat kiküldve” szakaszt nem írjuk ki – a „kiküldve” már mondja */
    const o=g.querySelector('.dl-qold');if(o){const h=ms.slice(1).map(k=>`<button type="button" class="dl-qrow dl-qrow-old" data-action="q-sent-open" data-id="${esc(id)}" data-at="${esc(k.at)}" data-work="Korábbi ajánlat betöltése"><span class="dl-qr-t">↳ korábbi kiküldés</span><span class="dl-qr-m">${['kiküldve '+when(k),qSentMoney(k),to(k)].filter(Boolean).join(' · ')}</span></button>`).join('');if(o.dataset.h!==h){o.innerHTML=h;o.dataset.h=h;}}});
  let w=bx.querySelector('.dl-qmails');
  if(!rest.length&&!G.err){if(w)w.remove();if(!L.length&&bx.hidden)bx.remove();else if(L.length)bx.hidden=false;if(typeof qsPrefetchRows==='function')qsPrefetchRows(bx);return;}
  bx.hidden=false;if(!w){w=document.createElement('div');w.className='dl-qmails';const od=bx.querySelector('.dl-qother');if(od&&rest.length){od.hidden=false;const n=od.querySelectorAll('.dl-qgrp').length+rest.length,sp=od.querySelector('.dl-qother-n');if(sp)sp.textContent='('+n+')';od.appendChild(w);}else bx.appendChild(w);}   /* a levelekből talált, más ajánlatok is a becsukott sorba */
  /* a levelek között talált, egyik itteni lehetőséghez sem tartozó ajánlatok külön sorokban */
  const html=(rest.length?'<div class="dl-qm-h">✉️ További kiküldött ajánlatok ('+rest.length+')'+(G.imp?' <small class="muted">· '+G.imp+' most elmentve a levelekből</small>':'')+'</div>'+rest.map(m=>`<button type="button" class="dl-qrow" data-action="q-sent-open" data-id="${esc(m.dealId)}" data-at="${esc(m.at)}" data-work="Ajánlat betöltése"><span class="dl-qr-t">${esc(m.subject||('Árajánlat – '+(m.title||'')))}</span><span class="dl-qr-m">${['kiküldve '+when(m),qSentMoney(m),to(m)].filter(Boolean).join(' · ')}</span></button>`).join(''):'')+(G.err?'<p class="hint bad-txt" style="margin:4px 0 0">A levelek átnézése nem sikerült: '+esc(G.err)+'</p>':'');
  if(w.dataset.h!==html){w.innerHTML=html;w.dataset.h=html;}if(typeof qsPrefetchRows==='function')qsPrefetchRows(bx);}
async function dealQuoteMails(did){const box=document.querySelector('#mform .dl-qbox');if(!box)return;
  const c=DQM_C[did];
  if(c)dqmRender(did,c.R);
  let R=null;try{R=await dqmFetch(did);}catch(e){if(c)return;const bx=document.querySelector('#mform .dl-qbox');if(bx&&bx.hidden){bx.remove();return;}const w=bx&&bx.querySelector('.dl-qmails');if(w)w.innerHTML='<div class="dl-qm-h">✉️ Kiküldött ajánlatok</div><p class="hint bad-txt" style="margin:0">Nem sikerült betölteni: '+esc(e&&e.message||String(e))+'</p>';return;}
  dqmRender(did,R);}
/* ugyanannál a lehetőségnél korábban kiküldött (felülírt) ajánlatok is: a napló alapján, a legutóbbi alatt */
async function dealQuotesHist(ids){for(const id of ids){let H=null;try{H=await call('quoteSent',{dealId:id,op:'hist'});}catch(e){continue;}const g=document.querySelector('.dl-qgrp[data-qg="'+CSS.escape(id)+'"] .dl-qold');if(!g||!Array.isArray(H))continue;const old=H.filter(x=>!x.cur);
  g.innerHTML=old.map(x=>`<button type="button" class="dl-qrow dl-qrow-old" data-action="q-sent-open" data-id="${esc(id)}" data-at="${esc(x.at)}" data-work="Korábbi ajánlat betöltése"><span class="dl-qr-t">↳ korábbi kiküldés</span><span class="dl-qr-m">kiküldve ${esc(fmtShort(x.at.slice(0,10)))} · ${qSentMoney(x,'')||'–'}</span></button>`).join('');}}
/* a lehetőség ablakának ajánlat-gombjai (mentett piszkozat / kiküldött / új) – egy helyen, hogy frissíthetők legyenek */
function dealQuoteBtns(d){return isAdmin()||(S.me&&d.ownerId===S.me.id)?`${d.qDraft?`<button type="button" class="btn q-cta" data-action="q-draft-cont" data-id="${esc(d.id)}">📄 Mentett ajánlat folytatása</button><button type="button" class="btn q-cta" data-action="q-draft-new" data-id="${esc(d.id)}">＋ Új árajánlat</button>`:(dealSentAt(d)?`<button type="button" class="btn q-cta" data-action="deal-more-quote" data-id="${esc(d.id)}" title="Új ajánlat ennél a lehetőségnél, a legutóbb kiküldött adataival – a korábbi kiküldés megmarad">＋ Új ajánlat</button>`:`<button type="button" class="btn q-cta" data-action="deal-quote" data-id="${esc(d.id)}">📄 Árajánlat készítése</button>`)}`:'';}
const DEAL_HT_SH={'rec-start':'🎙️ Rögzítés','deal-quote':'📄 Árajánlat','q-draft-cont':'📄 Folytatás','q-draft-new':'＋ Új ajánlat','deal-more-quote':'＋ Új ajánlat','q-sent-open':'📨 Kiküldött'};
function dealHtShort(bx){if(window.matchMedia&&matchMedia('(max-width:700px)').matches)bx.querySelectorAll('[data-action]').forEach(b=>{const t=DEAL_HT_SH[b.dataset.action];if(t){b.title=b.textContent.trim();b.textContent=t;}});}   /* telefonon rövid felirat, hogy egy sorba férjen a bezárással */
/* a félrerakott lehetőség-ablak (az ajánlatkészítés alatta várt) visszajövetelekor az ajánlat-gombok a friss állapotot mutatják:
   mentés után „Mentett ajánlat folytatása”, kiküldés után „Új ajánlat” (Ervin, 2026-12-08: a mentett ajánlat nem látszott) */
const DEAL_QB_SEL='[data-action=q-draft-cont],[data-action=q-draft-new],[data-action=deal-quote],[data-action=deal-more-quote]';
function dealHeadRefresh(node){const ht=node&&node.querySelector&&node.querySelector('.deal-ht');if(!ht)return;const ob=ht.querySelector(DEAL_QB_SEL),d=ob&&dealById(ob.dataset.id);if(!d)return;
  ht.querySelectorAll(DEAL_QB_SEL).forEach(b=>b.remove());const t=document.createElement('div');t.innerHTML=dealQuoteBtns(d);[...t.children].forEach(b=>{b.classList.remove('small');ht.appendChild(b);});dealHtShort(ht);}
/* a lehetőség ablakában az ajánlat- és a rögzítés-gomb a fejlécbe kerül (jobb felső sarok, a bezárás mellé) – így görgetés nélkül is elérhetők */
function dealHeadTools(){const mh=document.querySelector('#modalRoot .mbox .mhead');if(!mh||mh.querySelector('.deal-ht'))return;
  const bx=document.createElement('div');bx.className='deal-ht';
  document.querySelectorAll('#modalRoot .mfoot [data-action=q-sent-open],#modalRoot .mfoot [data-action=q-draft-cont],#modalRoot .mfoot [data-action=q-draft-new],#modalRoot .mfoot [data-action=deal-more-quote],#modalRoot .mfoot [data-action=deal-quote],#modalRoot .rec-sec [data-action=rec-start]').forEach(b=>{const w=b.parentElement;b.classList.remove('small');bx.appendChild(b);if(w&&w.classList.contains('btns')&&!w.children.length)w.remove();});
  if(!bx.children.length)return;dealHtShort(bx);
  const x=mh.querySelector('.x');if(x)mh.insertBefore(bx,x);else mh.appendChild(bx);}
/* ===== Új lehetőség meglévő projekt adataival (Ervin, 2026-12-19) =====
   Pl. évente visszatérő rendezvény: a projektből átjön a cég, a kapcsolattartó, a rendezvény típusa, a helyszín és a szóba jövő szolgáltatások;
   a dátum nem (új rendezvény), a megnevezésben a projekt évszáma a következő évre lép. A már beírt adatok közül csak azok cserélődnek, amelyeket a projekt megad. */
function dealProjCand(){return (S.projects||[]).filter(p=>p&&p.id&&String(p.name||'').trim()).slice().sort((a,b)=>String(b.date||'').localeCompare(String(a.date||''))||String(a.name).localeCompare(String(b.name),'hu'));}
function dealProjServices(p){const o=[],add=s=>{if(o.indexOf(s)<0)o.push(s);},n=k=>num(p[k])>0;
  if(p.t_eloadas||REC_CAMS.some(c=>p[c.k])||n('er_clips')||n('er_summary'))add('Előadásrögzítés');
  if(p.t_kepkeveres||p.er_stream)add('Élő közvetítés (stream)');
  if(n('aftermovie'))add('Aftermovie / összefoglaló videó');
  if(n('interju')||n('int_sarok')||n('int_resztvevo'))add('Interjúk / imázsfilm');
  if(n('short60')||n('short30')||n('short15'))add('Short videók');
  if(p.x_foto||n('foto_db'))add('Fotózás');
  if(p.x_dron)add('Drónfelvétel');
  if(editOnly(p))add('Videóvágás / utómunka');
  if(p.t_hang||p.t_feny)add('Vizuál-, hang- és fénytechnika');
  return o;}
function dealProjPreset(p){const dl=(S.deals||[]).find(x=>x.projectId===p.id&&x.stage==='nyert')||(S.deals||[]).find(x=>x.projectId===p.id)||(p.preDeal?(S.deals||[]).find(x=>x.id===p.preDeal):null)||{};
  const y=String(p.date||'').slice(0,4);let title=String(p.name||'').trim();if(/^\d{4}$/.test(y)&&new RegExp('\\b'+y+'\\b').test(title))title=title.replace(new RegExp('\\b'+y+'\\b','g'),String(+y+1));   /* „Konferencia 2026” → „Konferencia 2027” */
  const sv=dealProjServices(p);String(dl.services||'').split(',').map(x=>x.trim()).filter(Boolean).forEach(s=>{if(sv.indexOf(s)<0)sv.push(s);});
  const val=dealVal(dl)||num(p.quotePrice)||'';
  return {title,client:p.client||dl.client||'',contactName:p.contactName||dl.contactName||'',contactEmail:p.contactEmail||dl.contactEmail||'',contactEmail2:dl.contactEmail2||'',contactPhone:p.contactPhone||dl.contactPhone||'',
    source:'Visszatérő ügyfél',eventType:p.eventType||(dl.eventType&&!dealGen(dl)?dl.eventType:''),venue:p.venue||dl.venue||'',services:sv.join(', '),value:val||null};}
/* választáskor az ablak a projekt adataival újranyílik (ugyanazzal az azonosítóval); a fenti választó helyben marad, a beírt jegyzet megmarad */
document.addEventListener('change',e=>{const t=e.target;if(!t||t.id!=='m-dFromP')return;const p=(S.projects||[]).find(x=>x.id===t.value);if(!p)return;const f=$('mform');if(!f)return;
  const fd=new FormData(f),g=k=>String(fd.get(k)||'').trim(),pr=dealProjPreset(p);
  const typed={id:t.dataset.did||'',title:g('dTitle'),client:g('dClient'),contactName:g('dCName'),contactEmail:g('dCEmail'),contactEmail2:g('dCEmail2'),contactPhone:g('dCPhone'),source:g('dSource'),eventType:g('dType'),venue:g('dVenue'),
    services:fd.getAll('dServices').join(', '),eventDate:g('dDate'),eventDays:g('dDateDays').split(',').filter(Boolean),value:moneyVal(fd.get('dValue'))||null,stage:g('dStage')||'uj',chance:g('dChance'),nextStep:g('dNext'),nextDate:g('dNextD')};
  const pre=Object.assign({},typed);Object.keys(pr).forEach(k=>{if(pr[k]!==''&&pr[k]!=null)pre[k]=pr[k];});pre._fromProj=p.id;
  if(fd.get('dKind')==='gen')pre.eventType=pr.eventType||'';   /* projektből mindig konkrét rendezvény lesz */
  const note=g('dNoteNew'),q=S._qAfterNew;dealModal(null,pre);S._qAfterNew=q;
  const nn=$('m-dNoteNew');if(nn&&note&&!nn.value.trim())nn.value=note;
  toast('Kitöltve a projekt adataival: „'+p.name+'” – a rendezvény napját add meg.');});
function dealModal(d0,preset){const d=Object.assign({stage:'uj'},d0||{},preset||{}),isNew=!d0,won=d.stage==='nyert';if(isNew&&!d.id)d.id=uuid();   // az új lehetőség azonosítója már itt megvan: újrapróbálkozáskor sem jön létre kétszer
  const cl=knownClients('').map(c=>c.company),stOpts=DEAL_STAGES.filter(x=>x[0]!=='fizetve'&&(x[0]!=='nyert'||!isNew)).map(x=>[x[0],x[2]+' '+x[1]]);
  openModal(isNew?'+ Új lehetőség':(won?'✅ ':'')+(d.title||'Lehetőség'),`<div class="fields">
    ${isNew?'':dealQuotesBox(d)}
    ${isNew&&dealProjCand().length?`<div class="field full dl-fromp"><label for="m-dFromP">📋 Meglévő projekt alapján <span class="muted" style="font-weight:400">(ha egy korábbi projekthez hasonló – pl. visszatérő rendezvény)</span></label><select class="inp" id="m-dFromP" data-did="${esc(d.id)}" data-cmb="Válassz projektet – az adatai kitöltődnek…"><option value="" data-keep="1">— nem, üres lap —</option>${dealProjCand().map(q=>`<option value="${esc(q.id)}"${d._fromProj===q.id?' selected':''}>${esc(q.name)}${q.date?' · '+esc(fmtShort(q.date)):''}${q.client&&!String(q.name).includes(q.client)?' · '+esc(q.client):''}</option>`).join('')}</select></div>`:''}
    ${won?'':`<div class="field full"><div class="q-evsel dl-kind" role="radiogroup" aria-label="Az érdeklődés tárgya"><label class="${dealGen(d)?'':'on'}"><input type="radio" name="dKind" value="ev"${dealGen(d)?'':' checked'}> 🎉 Konkrét rendezvény <small>van időpont, helyszín vagy konkrét esemény</small></label><label class="${dealGen(d)?'on':''}"><input type="radio" name="dKind" value="gen"${dealGen(d)?' checked':''}> 📄 Általános ajánlat <small>árlista igények alapján, rendezvény nélkül</small></label></div></div>`}
    ${mf('dTitle','Megnevezés',{v:d.title,ph:'pl. Mlinárik – tavaszi konferencia felvétele',max:160})}
    <div class="field"><label for="m-dClient">Cég <button type="button" class="linkbtn dl-mkcl" data-action="deal-mk-client" style="font-size:12px;margin-left:6px"${dealClKnown(d.client)?' hidden':''}>+ Felvétel ügyfélként</button></label><input class="inp" id="m-dClient" name="dClient" value="${esc(d.client||'')}" maxlength="160" autocomplete="off"></div>
    <div class="field"><label for="m-dCName">Kapcsolattartó <span class="muted" style="font-weight:500;font-size:12px">– keresés a HubSpotban</span>${d.contactName?` <button type="button" class="linkbtn" data-action="hs-contact" style="font-size:12px;margin-left:6px">↗ Megnyitás a HubSpotban</button>`:''}</label><input class="inp" id="m-dCName" name="dCName" value="${esc(d.contactName||'')}" maxlength="120" autocomplete="off"></div>
    <div class="field"><label for="m-dCEmail">E-mail</label><div class="em-plus-row"><input class="inp" id="m-dCEmail" name="dCEmail" type="email" autocomplete="off" maxlength="160" value="${esc(d.contactEmail||'')}"><button type="button" class="btn ghost small em-plus" data-action="deal-em2" title="Másodlagos e-mail hozzáadása" aria-label="Másodlagos e-mail hozzáadása"${d.contactEmail2?' hidden':''}>＋</button></div><div class="em-plus-row em2-row" id="dl-em2"${d.contactEmail2?'':' hidden'}><input class="inp" id="m-dCEmail2" name="dCEmail2" type="email" autocomplete="off" maxlength="160" value="${esc(d.contactEmail2||'')}" placeholder="Másodlagos e-mail (pl. asszisztens, pénzügy)" aria-label="Másodlagos e-mail"><button type="button" class="btn ghost small em-plus" data-action="deal-em2-off" title="Másodlagos e-mail törlése" aria-label="Másodlagos e-mail törlése">×</button></div></div>
    ${ms('dSource','Honnan jött? <span class="muted" style="font-weight:500;font-size:12px">– a HubSpotból</span>',DEAL_SOURCES,d.source||'',{empty:'—',cmb:'Honnan jött?…'})}
    ${phoneField({name:'dCPhone',value:d.contactPhone||'',after:'<button class="btn ghost small vcf-btn" type="button" data-action="deal-vcf" title="Névjegy a telefonra (QR-kód)" aria-label="Névjegy a telefonra">📇</button>'})}
    ${ms('dType','Rendezvény típusa',d.eventType&&!dealGen(d)&&!EVENT_TYPES.includes(d.eventType)?EVENT_TYPES.concat([d.eventType]):EVENT_TYPES,dealGen(d)?'':d.eventType||'',{empty:'—',cmb:'Válassz típust…'})}
    <div class="field"><label for="m-dVenue">Helyszín <a class="linkbtn" id="dl-map" href="${d.venue?'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(d.venue):'#'}" target="_blank" rel="noopener" style="font-size:12px;margin-left:6px${d.venue?'':';display:none'}">📍 Térkép ↗</a></label><input class="inp" id="m-dVenue" name="dVenue" value="${esc(d.venue||'')}" maxlength="200" autocomplete="off"></div>
    <!-- Értékesítő: nem választható – aki felviszi, ő az értékesítő (Ervin, 2026-12-12); a nyert projekten a „Ki értékesítette?” résznél módosítható -->
    ${(()=>{const cur=String(d.services||'').split(',').map(x=>x.trim()).filter(Boolean);return mselField('dServices','Szóba jövő szolgáltatások',DEAL_SERVICES.concat(cur.filter(x=>!DEAL_SERVICES.includes(x))),cur,'Válaszd ki, mik jöhetnek szóba (többet is lehet)…',true).replace('<div class="field"','<div class="field full"');})()}   
    <div class="field full dl-top4${won?' dl-won':''}">${dRangeField('dDate','Rendezvény napja(i)',d.eventDate,dealDayList(d))}${moneyField('dValue','Várható érték (nettó)',d.value==null?'':d.value,{steps:false,ph:'pl. 450 000'})}${won?'':`${ms('dStage','Szakasz',stOpts,d.stage)}<div class="field"><label for="m-dChance">Esély (%)</label><input class="inp" id="m-dChance" name="dChance" type="number" min="0" max="100" step="5" value="${dealChance(d)}"></div>`}</div>
    ${won?'':`<div class="field full dl-next"><div class="field"><label for="m-dNext">Következő lépés <span class="req-star">*</span></label><input class="inp" id="m-dNext" name="dNext" value="${esc(d.nextStep||'')}" maxlength="200"></div><div class="field"><label for="m-dNextD">Mikor? <span class="req-star">*</span></label><input class="inp" id="m-dNextD" name="dNextD" type="date" value="${esc(d.nextDate||'')}" required></div></div>`}
    <div class="field full" id="dl-lostf"${d.stage==='elveszett'?'':' hidden'}><label for="m-dLost">Miért nem sikerült?</label><input class="inp" id="m-dLost" name="dLost" value="${esc(d.lostReason||'')}" maxlength="300"></div>
    ${isAdmin()&&d.id&&!['nyert','elveszett'].includes(d.stage)?(()=>{const cur=(S.projects||[]).find(q=>q.preDeal===d.id),cand=(S.projects||[]).filter(q=>!['atadva','lemondva'].includes(q.status)&&(!q.preDeal||q.preDeal===d.id)&&!(typeof projDeal==='function'&&projDeal(q))).sort((a,b)=>String(a.date||'9').localeCompare(String(b.date||'9')));
      return `<div class="field full"><label for="m-pre">🤝 Előfoglalt projekt <span class="muted" style="font-weight:400">(ha a dátum / stáb már foglalva van)</span>${cur||isNew?'':`<button type="button" class="linkbtn" data-action="deal-mk-proj" data-id="${esc(d.id)}" style="margin-left:8px;font-size:12.5px">＋ Új projekt előfoglalásként</button>`}</label><select class="inp" id="m-pre" name="preProj" data-cmb="Nincs – válassz projektet, ha már van előfoglalás…"><option value="" data-keep="1">— nincs (nincs előfoglalt projekt) —</option>${cand.map(q=>`<option value="${esc(q.id)}"${cur&&cur.id===q.id?' selected':''}>${esc(q.name)}${q.date?' · '+esc(fmtDay(q.date)):''}</option>`).join('')}</select></div>`;})():''}
    <div class="field full"><label for="m-dNoteNew">Jegyzetek</label><textarea class="inp" id="m-dNoteNew" name="dNoteNew" rows="2" maxlength="3000" data-tk="Új jegyzet: igények, egyeztetett részletek, ajánlat verziói… (mentéskor dátummal kerül a listába)"></textarea>
      <input type="hidden" name="dNote" id="m-dNote" value="${esc(d.note||'')}"><div class="dn-bar"><p class="hint" id="m-dHsSt" style="margin:0"></p><button type="button" class="linkbtn dn-fullbtn" data-action="dn-full" title="Jegyzetek és tevékenységek teljes képernyőn">⛶ Teljes képernyő</button></div><div class="dnotes" id="m-dNotes" data-did="${esc(d.id||'')}" data-fb="${esc(dNoteFb(d))}" data-by="${esc(d.ownerName||'')}">${dNotesHtml(dNoteFix(d.note,dNoteFb(d),d.ownerName))}</div></div>
    ${isNew?'':`<div class="field full rec-sec" data-did="${esc(d.id)}"><span class="lbl">🎙️ Beszélgetések</span><div class="rec-list" id="rec-list"><p class="hint" style="margin:0">Betöltés…</p></div><div class="btns" style="margin-top:8px"><button type="button" class="btn outline small" data-action="rec-start" data-id="${esc(d.id)}">🎙️ Beszélgetés rögzítése</button></div></div>`}
    ${won?`<div class="field full"><p class="hint" style="margin:0">✅ Szerződve ${d.wonAt?esc(fmtShort(d.wonAt)):''} – a projekt elkészült, a további részleteket a projektnél kezeli a csapat.${isAdmin()&&d.projectId&&projById(d.projectId)?` <button class="linkbtn" type="button" data-action="deal-proj" data-id="${esc(d.projectId)}">Projekt megnyitása →</button>`:''}</p></div>`:''}
    ${!isNew&&d.ctStatus!=='nemkell'&&(['nyert','fizetve'].includes(d.stage)||d.ctStatus)?`<div class="field"><label for="m-dCt">Szerződés állapota</label><select class="inp" id="m-dCt" name="dCt" data-cmb="Válassz…">${DEAL_CT.map(([v,l])=>`<option value="${v}"${(d.ctStatus||'')===v?' selected':''}>${l}</option>`).join('')}</select></div>`:''}
    ${!isNew?`<div class="field full"><p class="hint" style="margin:0">${esc(d.ownerName||'')}${d.createdAt?' · felvéve: '+esc(String(d.createdAt).slice(0,10)):''}${d.updatedAt?' · módosítva: '+esc(String(d.updatedAt).slice(0,16).replace('T',' '))+(d.updatedBy?' ('+esc(d.updatedBy)+')':''):''}</p></div>`:''}
  </div>`,{left:(!isNew&&!won?`<button type="button" class="btn danger small" data-action="deal-del" data-id="${esc(d.id)}">Törlés</button>`:'')+(!isNew?dealQuoteBtns(d):''),cancelLabel:'Vissza',submitLabel:'Mentés',keep:false,submit:async fd=>{   /* (Ervin, 2026-12-19: „eltűnt az ablak, majd visszajött”) a lehetőség ablaka mentés közben látható marad (nincs háttérbe rejtés), ✓ Mentve után bezárul, és nem nyílik újra */
    const nd=Object.assign({},d0||{},{id:d.id||'',title:String(fd.get('dTitle')||'').trim(),client:String(fd.get('dClient')||'').trim(),eventType:fd.get('dType')||'',contactName:String(fd.get('dCName')||'').trim(),contactEmail:String(fd.get('dCEmail')||'').trim(),contactEmail2:String(fd.get('dCEmail2')||'').trim(),contactPhone:String(fd.get('dCPhone')||'').trim(),
      venue:fd.get('dKind')==='gen'?'':String(fd.get('dVenue')||'').trim(),eventDate:fd.get('dKind')==='gen'?'':fd.get('dDate')||'',eventDays:fd.get('dKind')==='gen'?[]:String(fd.get('dDateDays')||'').split(',').filter(Boolean),value:moneyVal(fd.get('dValue')),source:fd.get('dSource')||'',services:fd.getAll('dServices').join(', '),note:dNoteAdd(dNoteFix(String(fd.get('dNote')||''),dNoteFb(d),d.ownerName),String(fd.get('dNoteNew')||''))});
    if(fd.get('dKind')==='gen'){nd.eventType=DEAL_GEN;if(nd.title.length<2||/^Általános ajánlat – /.test(nd.title))nd.title='Általános ajánlat – '+(nd.client||nd.contactName||'érdeklődő');}else if(fd.get('dKind')==='ev'&&nd.eventType===DEAL_GEN)nd.eventType='';
    /* az értékesítő nem választható: új lehetőségnél aki felviszi, meglévőnél a régi marad (a háttér így dönt) */
    if(!won){nd.stage=fd.get('dStage')||'uj';nd.chance=fd.get('dChance')===''?'':Number(fd.get('dChance'));nd.nextStep=String(fd.get('dNext')||'').trim();nd.nextDate=fd.get('dNextD')||'';nd.lostReason=String(fd.get('dLost')||'').trim();}
    const toWin=!won&&!isNew&&nd.stage==='nyert';if(toWin){nd.stage=d.stage;nd.chance=d.chance==null?'':d.chance;}   /* Szerződve: a többi módosítás mentése után a szerződés-ablak nyílik (összeg, projekt – az előfoglalt projekt válik élessé) */
    if(nd.title.length<2){toast('Add meg a lehetőség nevét.',true);$('m-dTitle').focus();return;}
    if(!won&&!toWin&&nd.stage!=='elveszett'){const ns=$('m-dNext'),nn=$('m-dNextD');[ns,nn].forEach(x=>{if(x)x.style.borderColor='';});   // a következő lépés és a dátuma kötelező
      const fp=x=>x&&x._flatpickr&&x._flatpickr.altInput||x;
      if(!nd.nextStep){toast('Add meg a következő lépést.',true);if(ns){ns.style.borderColor='var(--bad)';ns.focus();}return;}
      if(!nd.nextDate){toast('Add meg a következő lépés dátumát.',true);if(nn){fp(nn).style.borderColor='var(--bad)';fp(nn).focus();}return;}}
    if(nd.stage==='elveszett'&&nd.lostReason.length<3){toast('Írd be röviden, miért nem sikerült.',true);$('dl-lostf').hidden=false;$('m-dLost').focus();return;}
    /* meglévő lehetőség, további lépés nélkül: az ablak azonnal bezárul, a mentés a háttérben fut (a változás rögtön látszik);
       hiba esetén szólunk, és az ablak a beírt adatokkal újranyílik – semmi nem vész el */
    {const pp0=fd.get('preProj'),cur0=(S.projects||[]).find(q=>q.preDeal===d.id),ppCh=!isNew&&pp0!==null&&(cur0&&cur0.id)!==(pp0||undefined)&&!(!cur0&&!pp0),ct0=fd.get('dCt'),ctCh=!isNew&&ct0!==null&&ct0!==(d.ctStatus||'');
      if(!isNew&&!ppCh&&!ctCh&&!toWin){   /* (Ervin, 2026-12-18) mentés után a Mentés gomb zöld pipás lesz, és csak utána zárul be az ablak */
        try{const r=await call('saveDeal',nd);if(r&&r.deals)S.deals=r.deals;await saveOkBtn($('mform'));closeModal();render(true);if(nd.stage==='elveszett'&&d.stage!=='elveszett')setTimeout(()=>preLostOffer(d.id),80);}catch(e){handleErr(e);}return;}}
    try{const before=new Set((S.deals||[]).map(x=>x.id));const r=await call('saveDeal',nd);S.deals=r.deals||S.deals;if(isNew&&S._qAfterNew){S._qAfterNew=false;const nw=(S.deals||[]).find(x=>!before.has(x.id));if(nw)S._qAfterNewGo=true;if(nw)setTimeout(()=>ACT['deal-quote']({dataset:{id:nw.id}}),50);}const pp=fd.get('preProj');if(!isNew&&pp!==null){const cur=(S.projects||[]).find(q=>q.preDeal===d.id);if((cur&&cur.id)!==(pp||undefined)&&!(!cur&&!pp)){if(cur&&cur.id!==pp){await call('projPreDeal',{projectId:cur.id,dealId:''});cur.preDeal='';}if(pp){await call('projPreDeal',{projectId:pp,dealId:d.id});const q=projById(pp);if(q)q.preDeal=d.id;}}}   /* előfoglalás összekötése innen */
    const ct=fd.get('dCt');if(!isNew&&ct!==null&&ct!==(d.ctStatus||'')){const r2=await call('ctStatus',{dealId:d.id,status:ct});if(r2.deals)S.deals=r2.deals;if(r2.billing&&S.fin)S.fin.billing=r2.billing;}await saveOkBtn($('mform'));render(true);{const sv=(S.deals||[]).find(x=>x.id===d.id);closeModal();S._qAfterNewGo=false;}if(nd.stage==='elveszett'&&d.stage!=='elveszett')setTimeout(()=>preLostOffer(d.id),80);if(toWin){const sv=dealById(d.id)||Object.assign({},d,nd);setTimeout(()=>dealWinModal(sv),80);}else if(isNew)toast('Lehetőség felvéve');}catch(e){handleErr(e);}}});
  {const mf0=$('mform');if(mf0)mf0.dataset.noBg='1';}const mb=document.querySelector('#modalRoot .mbox');if(mb)mb.classList.add('mbox-wide','mbox-scroll','mbox-deal');if(!isNew)dealHeadTools();if(!isNew)setTimeout(dNotesLoadHs,50);dSourceLoad(d.source||'');dRangeInit('dDate');if(dealGen(d))setTimeout(()=>dGenApply(true),0);}

function dealWinModal(d){
  /* Ha a projekt már létezik a projekttervezőben, a lehetőség ahhoz kapcsolható (nem jön létre másodpéldány) */
  const linked=new Set((S.deals||[]).filter(x=>x.id!==d.id&&x.projectId).map(x=>x.projectId));
  const cand=isAdmin()?(S.projects||[]).filter(p=>p.status!=='lemondva'&&!linked.has(p.id)):[];
  const nf=x=>fold(String(x||'')).replace(/[^a-z0-9]+/g,' ').trim(),dn=nf(d.title),dc=nf(d.client);
  const score=p=>{let s=0;const pn=nf(p.name);if(dn&&pn&&(pn===dn||pn.includes(dn)||dn.includes(pn)))s+=3;if(dc&&nf(p.client)&&(nf(p.client).includes(dc)||dc.includes(nf(p.client))))s+=2;if(d.eventDate&&p.date===d.eventDate)s+=2;if(d.contactEmail&&String(p.contactEmail||'').toLowerCase()===String(d.contactEmail).toLowerCase())s+=2;return s;};
  const pre=cand.find(p=>p.preDeal===d.id),best=pre?{p:pre,s:99}:cand.map(p=>({p,s:score(p)})).filter(x=>x.s>=3).sort((a,b)=>b.s-a.s)[0];   /* előfoglalt projekt: ez válik élessé */
  const opts=cand.slice().sort((a,b)=>String(b.date||'').localeCompare(String(a.date||''))).map(p=>`<option value="${esc(p.id)}"${best&&best.p.id===p.id?' selected':''}>${esc(p.name)}${p.date?' · '+esc(fmtShort(p.date)):''}${p.client?' · '+esc(p.client):''}</option>`).join('');
  const linkF=cand.length?`<div class="field full"><label for="m-wProj">Projekt</label><select class="inp" id="m-wProj" name="wProj" data-cmb="Új projekt létrehozása…"><option value="">➕ Új projekt létrehozása</option>${opts}</select><small class="hint" style="margin:4px 0 0">Ha már létrehoztad a projektet, válaszd ki – a lehetőség ahhoz kapcsolódik, nem jön létre új projekt.</small></div>`:'';
  openModal('✅ Szerződve – '+d.title,`<p style="margin:0 0 10px">Gratulálok! 🎉 Mentés után a lehetőségből <b>projekt</b> lesz a Tervezés szakaszban (vagy egy meglévő projekthez kapcsolódik).</p><div class="fields">
    ${linkF}
    ${mf('wTitle','Projekt neve',{v:d.title,full:true,max:160}).replace('<div class="field','<div class="field w-new')}
    ${moneyField('wValue','Szerződött összeg (nettó)',dealVal(d)||'',{steps:false})}
    ${dRangeField('wDate','Rendezvény napja(i)',d.eventDate,dealDayList(d)).replace('<div class="field','<div class="field w-new')}</div>`,{submitLabel:'✅ Szerződve',submit:async fd=>{
    const value=moneyVal(fd.get('wValue')),date=fd.get('wDate')||'',title=String(fd.get('wTitle')||'').trim(),pid=String(fd.get('wProj')||'');
    if(!value){toast('Add meg a szerződött összeget.',true);return;}if(!pid&&!date){toast('Add meg a rendezvény napját.',true);return;}
    try{const r=await call('winDeal',{id:d.id,value,eventDate:date,eventDays:String(fd.get('wDateDays')||'').split(',').filter(Boolean),title,projectId:pid});S.deals=r.deals||S.deals;closeModal();render(true);{const lv=r.live;toast(lv&&(lv.invited||(lv.failed||[]).length)?'Szerződve – a foglalás éles.'+(lv.invited?' '+lv.invited+' szakember megkapta a meghívót.':'')+((lv.failed||[]).length?'\n⚠️ Nem ment ki a meghívó: '+lv.failed.join(', ')+' – a projektnél hívd meg kézzel.':''):pid?'Szerződve – a lehetőség a meglévő projekthez kapcsolódik.':'Szerződve – a projekt elkészült (Tervezés).',!!(lv&&(lv.failed||[]).length),!!(lv&&(lv.failed||[]).length));}
      if(isAdmin()&&typeof load==='function')setTimeout(()=>{try{load(true);}catch(x){}},300);}catch(e){handleErr(e);}}});
  dRangeInit('wDate');const sync=()=>{const sel=$('m-wProj'),on=!!(sel&&sel.value);document.querySelectorAll('#mform .w-new').forEach(x=>x.hidden=on);};sync();
  const sel=$('m-wProj');if(sel)sel.addEventListener('change',sync);}

async function dealMove(id,stage){const d=dealById(id);if(!d||d.stage===stage)return;
  if(stage==='fizetve'){toast('Ide magától kerül a lehetőség: ha a díjbekérőt (vagy számlát) kifizették, vagy ha az ügyfelet TIG-gel / keretszerződéssel számlázzuk.',true);return;}
  if(d.stage==='nyert'){toast('Szerződött lehetőséget nem lehet visszahúzni.',true);return;}
  if(stage==='nyert'){dealWinModal(d);return;}
  if(stage==='elveszett'){   // Sikertelen: csak az okát kérdezzük
    openModal('Sikertelen: '+d.title,`<div class="fields"><div class="field full"><label for="m-lostOnly">Miért nem sikerült?</label><input class="inp" id="m-lostOnly" name="lost" value="${esc(d.lostReason||'')}" maxlength="300" autocomplete="off"></div></div>`,{submitLabel:'Mentés – sikertelen',noDraft:true,submit:async fd=>{
      const nd=Object.assign({},d,{stage:'elveszett',lostReason:String(fd.get('lost')||'').trim(),chance:0});closeModal();const prev=S.deals;S.deals=S.deals.map(x=>x.id===id?nd:x);render(true);
      try{const r=await call('saveDeal',nd);S.deals=r.deals||S.deals;render(true);toast('Sikertelen: '+d.title);}catch(e){S.deals=prev;render(true);handleErr(e);}}});
    setTimeout(()=>{const x=$('m-lostOnly');if(x)x.focus();},60);return;}
  if(DEAL_OPEN.includes(stage)&&(!d.nextStep||!d.nextDate)){toast('Előbb add meg a következő lépést és a dátumát.',true);dealModal(d);return;}   // a következő lépés és a dátuma kötelező
  const nd=Object.assign({},d,{stage,chance:dealChanceFor(d.stage,stage,d.chance)});
  const prev=S.deals;S.deals=S.deals.map(x=>x.id===id?nd:x);render(true);
  try{const r=await call('saveDeal',nd);S.deals=r.deals||S.deals;render(true);toast(d.title+' → '+dealLbl(stage));}catch(e){S.deals=prev;render(true);handleErr(e);}}   // áthelyezés: melyik oszlopba került (nem „új érdeklődő” felvétel)

Object.assign(ACT,{
  'deal-new':b=>(S._qAfterNew=false,dealModal(null,b&&b.dataset.stage?{stage:b.dataset.stage}:null)),
  'deal-open':b=>{if(S._dragDeal)return;const d=dealById(b.dataset.id);if(d)dealModal(d);},
  'deal-win':b=>{const d=dealById(b.dataset.id);if(d){closeModal();dealWinModal(d);}},
  'deal-del':b=>{const d=dealById(b.dataset.id);if(!d)return;confirmModal('Lehetőség törlése','Biztosan törlöd: „'+d.title+'”? Ha csak nem jött össze, inkább tedd a Sikertelen oszlopba – így a nyerési arány is pontos marad.','Törlés',async()=>{try{const r=await call('deleteDeal',{id:d.id});S.deals=r.deals||S.deals;render(true);toast('Törölve');}catch(e){handleErr(e);}});},
  'deal-proj':b=>{if(isSales()||typeof openProject!=='function'||!projById(b.dataset.id))return;openProject(b.dataset.id);},
  'sales-month-shift':b=>{S.salesF.month=salesShiftMonth(S.salesF.month,Number(b.dataset.d)||0);render(true);},
  'sales-month-today':()=>{S.salesF.month=todayISO().slice(0,7);render(true);},
  'sales-month-all':()=>{S.salesF.month='all';render(true);},
  'sales-owner':b=>{S.salesF.owner=b.dataset.id||'';render(true);},
  'sales-old':()=>{S.salesF.old=!S.salesF.old;render(true);}
});
document.addEventListener('input',e=>{if(e.target&&e.target.id==='q-sales'){S.salesF.q=e.target.value;const pos=e.target.selectionStart;render(true);const i=$('q-sales');if(i){i.focus();try{i.setSelectionRange(pos,pos);}catch(x){}}}});
document.addEventListener('change',e=>{const t=e.target;if(!t)return;
  if(t.id==='m-dStage'){const lf=$('dl-lostf');if(lf)lf.hidden=t.value!=='elveszett';const ch=$('m-dChance');if(ch){const from=t.dataset.prev||([...t.options].find(o=>o.defaultSelected)||{}).value||'';ch.value=dealChanceFor(from,t.value,ch.value);}t.dataset.prev=t.value;}
  if(t.id==='m-dClient'){const c=knownClients('').find(x=>fold(x.company)===fold(t.value.trim()));if(c){[['m-dCName',c.name],['m-dCEmail',c.email]].forEach(([id,v])=>{const el=$(id);if(el&&!el.value&&v)el.value=v;});{const ph=$('m-dCPhone');if(ph&&!ph.value&&c.phone)mPhoneSet('m-dCPhone',c.phone);}}}});
/* Húzd és ejtsd: a kártya a másik oszlopba kerül (Szerződve: projekt létrehozása, Elveszett: ok megadása) */
/* Telefon / tablet: hosszan nyomva a kártya „felemelhető”, és ujjal áthúzható egy másik oszlopba (a böngésző saját húzása érintőn megbízhatatlan, és szövegkijelölést indít) */
(()=>{let tm=null,st=null,card=null,ghost=null,over=null,sx=0,sy=0,dx=0,dy=0,raf=0,lx=0,ly=0;
  const colAt=(x,y)=>{if(ghost)ghost.style.visibility='hidden';const el=document.elementFromPoint(x,y);if(ghost)ghost.style.visibility='';return el&&el.closest&&el.closest('.dl-col');};
  const end=()=>{clearTimeout(tm);tm=null;if(card){card.removeEventListener('touchmove',mv);card.removeEventListener('touchend',fin);card.removeEventListener('touchcancel',fin);}cancelAnimationFrame(raf);const pend=S._dlDragRender;S._dlDrag=0;S._dlDragRender=0;if(pend)setTimeout(()=>render(true),0);if(ghost)ghost.remove();ghost=null;if(card)card.classList.remove('drag');document.querySelectorAll('.dl-col.over').forEach(x=>x.classList.remove('over'));document.body.classList.remove('dl-touchdrag');card=null;st=null;over=null;};
  document.addEventListener('touchstart',e=>{if(card){if(![...e.touches].some(x=>x.identifier===st.tid))end();return;}   /* a húzó ujj már nincs a kijelzőn (elveszett felengedés): a húzás véget ér */
    const c=e.target.closest&&e.target.closest('.dl-card');if(!c||e.touches.length>1||e.target.closest('a,button,input,select,textarea'))return;const d=dealById(c.dataset.id);if(!d||d.stage==='nyert')return;
    const t=e.touches[0];sx=t.clientX;sy=t.clientY;st={c,tid:t.identifier};
    tm=setTimeout(()=>{card=c;const r=c.getBoundingClientRect();dx=sx-r.left;dy=sy-r.top;ghost=c.cloneNode(true);ghost.classList.add('dl-ghost');Object.assign(ghost.style,{position:'fixed',left:r.left+'px',top:r.top+'px',width:r.width+'px',zIndex:9999,pointerEvents:'none'});document.body.appendChild(ghost);c.classList.add('drag');document.body.classList.add('dl-touchdrag');S._dlDrag=1;last=Date.now();c.addEventListener('touchmove',mv,{passive:false});c.addEventListener('touchend',fin);c.addEventListener('touchcancel',fin);   /* a kártyán is figyelünk: ha a dokumentumig nem jutna el az esemény, a húzás akkor se ragad be */
      clearInterval(wd);wd=setInterval(()=>{if(!card){clearInterval(wd);return;}if(Date.now()-last>8000)end();},1000);try{navigator.vibrate&&navigator.vibrate(15);}catch(x){}},380);},{passive:true});
  const scr=(ax,el)=>{let h=el;while(h&&h!==document.body&&h!==document.documentElement){const cs=getComputedStyle(h);if(ax==='x'?h.scrollWidth>h.clientWidth+2&&/(auto|scroll)/.test(cs.overflowX):h.scrollHeight>h.clientHeight+2&&/(auto|scroll)/.test(cs.overflowY))return h;h=h.parentElement;}return null;};
  const hScroller=()=>scr('x',document.querySelector('.dl-board'));
  const scrollXY=(vx,vy)=>{   /* görgetés oldalra (az oszlopok tartója) és fel-le (az a tartó, amelyik ténylegesen görög – telefonon nem mindig az ablak) */
    if(vx){const h=hScroller();if(h)h.scrollLeft+=vx;else scrollBy(vx,0);}
    if(vy){const v=scr('y',document.querySelector('.dl-board'));const before=v?v.scrollTop:scrollY;if(v)v.scrollTop+=vy;if(!v||v.scrollTop===before){const se=document.scrollingElement||document.documentElement;se.scrollTop+=vy;}}};
  let last=0,wd=0;const mv=e=>{if(!st)return;last=Date.now();const t=card&&st.tid!=null?[...e.touches].find(x=>x.identifier===st.tid)||e.touches[0]:e.touches[0];if(!card){if(Math.abs(t.clientX-sx)>8||Math.abs(t.clientY-sy)>8){clearTimeout(tm);st=null;}return;}
    e.preventDefault();
    const o=[...e.touches].find(x=>x.identifier!==st.tid);   /* a másik ujjal közben görgethető: oldalra az oszlopok, fel-le az oldal */
    if(o){if(st.o&&st.o.id===o.identifier){scrollXY(-(o.clientX-st.o.x)*1.6,-(o.clientY-st.o.y)*1.6);const col=colAt(t.clientX,t.clientY);if(col!==over){document.querySelectorAll('.dl-col.over').forEach(x=>x.classList.remove('over'));if(col)col.classList.add('over');over=col;}}st.o={id:o.identifier,x:o.clientX,y:o.clientY};}else st.o=null;ghost.style.left=(t.clientX-dx)+'px';ghost.style.top=(t.clientY-dy)+'px';
    const col=colAt(t.clientX,t.clientY);if(col!==over){document.querySelectorAll('.dl-col.over').forEach(x=>x.classList.remove('over'));if(col)col.classList.add('over');over=col;}
    cancelAnimationFrame(raf);lx=t.clientX;ly=t.clientY;const step=()=>{   /* a képernyő széléhez húzva: oldalra az oszlopok, fel-le az oldal görög (folyamatosan, amíg ott tartod) */
      const W=innerWidth,H=innerHeight,E=64,vx=lx<E?-Math.ceil((E-lx)/2)-4:lx>W-E?Math.ceil((lx-W+E)/2)+4:0,vy=ly<E+60?-Math.ceil((E+60-ly)/4):ly>H-E?Math.ceil((ly-H+E)/4):0;if(!vx&&!vy)return;
      scrollXY(vx,vy);
      const col=colAt(lx,ly);if(col!==over){document.querySelectorAll('.dl-col.over').forEach(x=>x.classList.remove('over'));if(col)col.classList.add('over');over=col;}
      raf=requestAnimationFrame(step);};raf=requestAnimationFrame(step);};
  document.addEventListener('touchmove',mv,{passive:false});
  const fin=e=>{if(!st||e._dlDone)return;e._dlDone=1;if(card&&![...e.changedTouches].some(x=>x.identifier===st.tid))return;   /* a görgető ujj felemelése nem ejti le a kártyát */
    if(card&&e.type==='touchend'){if(e.cancelable)e.preventDefault();   /* ne legyen utána „kattintás” a kártyán */
      const t=[...e.changedTouches].find(x=>x.identifier===st.tid)||e.changedTouches[0],col=colAt(t.clientX,t.clientY),id=card.dataset.deal;end();if(col&&col.dataset.stage)dealMove(id,col.dataset.stage);return;}end();};
  document.addEventListener('touchend',fin,true);document.addEventListener('touchcancel',fin,true);addEventListener('blur',()=>{if(card||st)end();});document.addEventListener('visibilitychange',()=>{if(document.hidden&&(card||st))end();});
  document.addEventListener('gesturestart',e=>{if(card)e.preventDefault();});   /* két ujjal görgetéskor ne nagyítson az iPhone */
  document.addEventListener('contextmenu',e=>{if(e.target.closest&&e.target.closest('.dl-card'))e.preventDefault();});})();
document.addEventListener('dragstart',e=>{const c=e.target.closest&&e.target.closest('.dl-card');if(!c)return;S._dragDeal=c.dataset.deal;c.classList.add('drag');try{e.dataTransfer.setData('text/plain',c.dataset.deal);e.dataTransfer.effectAllowed='move';}catch(x){}});
document.addEventListener('dragend',e=>{document.querySelectorAll('.dl-card.drag').forEach(x=>x.classList.remove('drag'));document.querySelectorAll('.dl-col.over').forEach(x=>x.classList.remove('over'));setTimeout(()=>{S._dragDeal='';},50);});
document.addEventListener('dragover',e=>{const col=e.target.closest&&e.target.closest('.dl-col');if(!col||!S._dragDeal)return;e.preventDefault();document.querySelectorAll('.dl-col.over').forEach(x=>{if(x!==col)x.classList.remove('over');});col.classList.add('over');});
document.addEventListener('drop',e=>{const col=e.target.closest&&e.target.closest('.dl-col');if(!col||!S._dragDeal)return;e.preventDefault();col.classList.remove('over');const id=S._dragDeal;S._dragDeal='';dealMove(id,col.dataset.stage);});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.classList&&e.target.classList.contains('dl-card')){const d=dealById(e.target.dataset.id);if(d)dealModal(d);}});

/* Lehetőség ablak: kapcsolattartó a HubSpotból (név, e-mail, telefon, és ha üres, az ügyfél cége) */
let DCT_ITEMS=[],DCT_SEQ=0,DCT_T=0;
async function dctSearch(input){const q=input.value.trim(),my=++DCT_SEQ,client=(($('m-dClient')||{}).value||'').trim();
  if(q.length<2&&client.length<2){pickShow(input,'<div class="hs-empty">Kezdd el gépelni a nevet vagy a céget – a HubSpotban keresek.</div>');return;}
  pickShow(input,searchingHtml('Keresés a HubSpotban'));
  try{const r=await call('hubspotContacts',q.length>=2?{q}:{q:'',client});if(my!==DCT_SEQ||document.activeElement!==input)return;
    DCT_ITEMS=(r||[]).slice(0,12);
    pickShow(input,DCT_ITEMS.length?DCT_ITEMS.map((c,i)=>`<button type="button" class="hs-item dct-item" data-dct="${i}"><b>${esc(c.name||c.email)}</b><small>${esc([c.company,c.title,c.phone,c.email].filter(Boolean).join(' · '))}</small></button>`).join(''):`<div class="hs-empty">${q.length>=2?'Nincs találat a HubSpotban – a beírt név marad.':'Ennél az ügyfélnél nincs kapcsolattartó a HubSpotban.'}</div>`);}
  catch(e){if(my===DCT_SEQ&&document.activeElement===input)pickShow(input,`<div class="hs-empty bad-txt">${esc(errText(e))}</div>`);}}
document.addEventListener('focusin',e=>{if(e.target.id==='m-dCName')dctSearch(e.target);});
document.addEventListener('input',e=>{if(e.target.id==='m-dCName'){clearTimeout(DCT_T);const t=e.target;DCT_T=setTimeout(()=>dctSearch(t),350);}
  if(e.target.id==='m-dVenue'){const m=$('dl-map'),v=e.target.value.trim();if(m){m.style.display=v?'':'none';m.href=v?'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(v):'#';}}});
document.addEventListener('mousedown',e=>{const it=e.target.closest&&e.target.closest('.dct-item');if(!it)return;e.preventDefault();e.stopPropagation();const c=DCT_ITEMS[Number(it.dataset.dct)];pickClose();if(!c)return;
  const set=(id,v,force)=>{const x=$(id);if(x&&v&&(force||!x.value.trim()))x.value=v;};
  set('m-dCName',c.name,true);set('m-dCEmail',c.email,true);if(c.phone)mPhoneSet('m-dCPhone',c.phone);set('m-dClient',c.company,false);dSourceSet(c.source);
  toast('Kapcsolattartó kitöltve a HubSpotból');},true);
document.addEventListener('focusout',e=>{if(e.target.id==='m-dCName')setTimeout(()=>{if((!document.activeElement||document.activeElement.id!==e.target.id)&&$('hsBox')&&$('hsBox').querySelector('.dct-item,.hs-empty'))pickClose();},150);});

document.addEventListener('change',e=>{if(e.target.id==='sales-owner'){S.salesF.owner=e.target.value==='__all'?'':e.target.value;render(true);}});

/* Lehetőség ügyfele: csak a beírt szövegre illeszkedő ügyfelek jönnek fel (a böngésző saját, pontatlan listája helyett) */
let DC_ITEMS=[],DC_SEQ=0,DC_T=0;
/* „Honnan jött?” kitöltése a CRM-ből (HubSpot eredeti forrás / visszatérő ügyfél) – csak ha még üres */
/* A „Honnan jött?” lehetőségei a HubSpotból (a CRM forrás-mezőjének értékei); hiba esetén marad az alap lista */
let HS_SRC=null;
function dSourceApply(cur){const sel=$('m-dSource');if(!sel||!HS_SRC||!HS_SRC.length)return;const L=HS_SRC.slice();if(cur&&!L.includes(cur))L.push(cur);
  sel.innerHTML='<option value="">—</option>'+L.map(x=>`<option value="${esc(x)}"${x===cur?' selected':''}>${esc(x)}</option>`).join('');const inp=sel.parentElement&&sel.parentElement.querySelector('.cmb-in');if(inp)inp.value=cur||'';}
function dSourceLoad(cur){if(HS_SRC){dSourceApply(cur);return;}call('hubspotSources').then(r=>{HS_SRC=r&&Array.isArray(r.options)?r.options.map(o=>o.label).filter(Boolean):[];const sel=$('m-dSource');if(sel)dSourceApply(sel.value||cur);}).catch(()=>{HS_SRC=[];});}
function dSourceSet(v){const sel=$('m-dSource');if(!sel||!v||sel.value||![...sel.options].some(o=>o.value===v))return;sel.value=v;const inp=sel.parentElement&&sel.parentElement.querySelector('.cmb-in');if(inp)inp.value=v;sel.dispatchEvent(new Event('change',{bubbles:true}));toast('„Honnan jött?” kitöltve: '+v);}
function dcRender(input,q,hs,loading){const fq=fold(q),loc=knownClients(q).sort((a,b)=>(fold(a.company).startsWith(fq)?0:1)-(fold(b.company).startsWith(fq)?0:1)).slice(0,6).map(c=>({company:c.company,sub:c.name||'',src:'app'}));
  const have=new Set(loc.map(x=>fold(x.company)));
  const fromHs=(hs||[]).filter(c=>!have.has(fold(c.name))).map(c=>({company:c.name,sub:[c.domain,c.city].filter(Boolean).join(' · '),src:'hs',address:c.address,source:c.source||'',deals:c.deals||0}));
  DC_ITEMS=loc.concat(fromHs).slice(0,12);
  if(!DC_ITEMS.length&&!loading){pickShow(input,'<div class="hs-empty">Nincs ilyen cég az appban és a HubSpotban – a beírt név marad.</div>');return;}
  pickShow(input,DC_ITEMS.map((it,i)=>`<div class="hs-row"><button type="button" class="hs-item dc-item" data-dc="${i}"><b>${esc(it.company)}${it.src==='hs'?' <span class="hs-tag">HubSpot</span>':''}</b>${it.sub?`<small>${esc(it.sub)}</small>`:''}</button></div>`).join('')+(loading?searchingHtml('Keresés a HubSpotban'):''));}
function dcSearch(input){const q=input.value.trim();clearTimeout(DC_T);if(q.length<2){DC_ITEMS=[];pickClose();return;}
  dcRender(input,q,null,true);const my=++DC_SEQ;   // az app ügyfelei azonnal, a HubSpot cégei kis késéssel
  DC_T=setTimeout(async()=>{let hs=[];try{hs=await call('hubspotCompanies',{q})||[];}catch(e){}if(my!==DC_SEQ||document.activeElement!==input)return;dcRender(input,q,hs,false);},300);}
function dcPick(i){const v=DC_ITEMS[i],inp=$('m-dClient');pickClose();if(v&&inp){inp.value=v.company;inp.dispatchEvent(new Event('change',{bubbles:true}));dSourceSet(v.src==='app'||v.deals>0?'Visszatérő ügyfél':v.source);const c=$('m-dCName');if(c&&!c.value)setTimeout(()=>c.focus(),30);}}   // ezután a kapcsolattartó mező a cég HubSpot-kapcsolattartóit ajánlja
document.addEventListener('input',e=>{if(e.target.id==='m-dClient')dcSearch(e.target);});
document.addEventListener('mousedown',e=>{const it=e.target.closest&&e.target.closest('.dc-item');if(!it)return;e.preventDefault();e.stopPropagation();dcPick(Number(it.dataset.dc));},true);
document.addEventListener('focusout',e=>{if(e.target.id==='m-dClient')setTimeout(()=>{if(document.activeElement!==e.target&&$('hsBox')&&$('hsBox').querySelector('.dc-item'))pickClose();},150);});
document.addEventListener('keydown',e=>{if(e.target.id!=='m-dClient'||!$('hsBox'))return;const its=[...document.querySelectorAll('.dc-item')];if(!its.length)return;let i=its.findIndex(x=>x.classList.contains('on'));
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();i=e.key==='ArrowDown'?Math.min(its.length-1,i+1):Math.max(0,i-1);its.forEach((x,j)=>x.classList.toggle('on',j===i));}
  else if(e.key==='Enter'&&i>=0){e.preventDefault();e.stopPropagation();dcPick(Number(its[i].dataset.dc));}
  else if(e.key==='Escape'||e.key==='Tab')pickClose();},true);

/* Lehetőség jegyzetei dátum szerint: „[2026-11-04 15:19 · Név] szöveg” bejegyzések, a legújabb felül (egy szövegmezőben tárolva) */
const DN_RE=/^\[(\d{4}-\d{2}-\d{2} \d{2}:\d{2}|Korábbi)(?: · ([^\]]*))?\] ?/;
function dNotesParse(t){t=String(t||'').trim();if(!t)return [];const out=[];let cur=null;
  t.split('\n').forEach(l=>{const m=DN_RE.exec(l);if(m){cur={at:m[1]==='Korábbi'?'':m[1],by:m[2]||'',text:l.slice(m[0].length)};out.push(cur);}else if(cur)cur.text+='\n'+l;else{cur={at:'',by:'',text:l};out.push(cur);}});
  return out.map(x=>Object.assign(x,{text:x.text.trim()})).filter(x=>x.text);}
const dNotesJoin=L=>L.map(x=>`[${x.at||'Korábbi'}${x.by?' · '+x.by:''}] `+x.text).join('\n');
function dNoteAdd(old,nw){nw=String(nw||'').trim();if(!nw)return String(old||'').trim();const d=new Date(),p=n=>String(n).padStart(2,'0');
  const at=`${todayISO()} ${p(d.getHours())}:${p(d.getMinutes())}`;return dNotesJoin([{at,by:(S.me&&S.me.name)||'',text:nw}].concat(dNotesParse(old)));}
/* A régi, dátum nélküli jegyzet a lehetőség felvételének (ennek híján utolsó módosításának) idejét kapja */
const dNoteFb=d=>{const t=String((d&&(d.createdAt||d.updatedAt))||'').replace('T',' ');return /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(t)?t.slice(0,16):/^\d{4}-\d{2}-\d{2}/.test(t)?t.slice(0,10)+' 00:00':'';};
function dNoteFix(t,fb,by){if(!fb)return String(t||'');const L=dNotesParse(t);if(!L.some(x=>!x.at))return String(t||'');L.forEach(x=>{if(!x.at){x.at=fb;x.by=x.by||by||'';}});return dNotesJoin(L);}
/* az app által írt naplósorok (pl. kiküldött árajánlat) nem törölhetők – csak a kézzel írt jegyzetek */
const DN_LOCK_RE=/^\s*📄 Árajánlat elküldve/;
/* Hosszú, egy bekezdéses jegyzet olvashatóbb tördelése (Ervin, 2026-12-17): mondatonként új sor, a „Címke:” félkövér, a pontosvesszős felsorolás pontokba szedve.
   Csak a megjelenítés változik – a mentett jegyzet szövege ugyanaz marad. */
function dnPretty(t){t=String(t||'');const plain=s=>esc(s).replace(/\n/g,'<br>');if(t.length<220||/\n/.test(t.trim()))return plain(t);
  const S=t.split(/(?<=[.!?])\s+(?=(?:[A-ZÁÉÍÓÖŐÚÜŰ]|\d{4}-\d{2}-\d{2}|\d{1,2}\.\s?\d{1,2}\.\s))/);if(S.length<2)return plain(t);
  return S.map(x=>{x=x.trim();let lb='',m=/^([A-ZÁÉÍÓÖŐÚÜŰ][^:.;]{1,40}):\s+(.*)$/s.exec(x);if(m&&!/\d$/.test(m[1])){lb=m[1];x=m[2];}
    const it=x.replace(/\.$/,'').split(/;\s+/);
    const body=it.length>=2?'<ul class="dn-ul">'+it.map(y=>'<li>'+esc(y.trim())+'</li>').join('')+'</ul>':esc(x);
    return '<div class="dn-p">'+(lb?'<b>'+esc(lb)+':</b> ':'')+body+'</div>';}).join('');}
function dNotesHtml(t,hs,did){const own=dNotesParse(t).map(x=>x.text);hs=(hs||[]).filter(x=>!(x.kind==='Jegyzet'&&/^\[Projekttervező/.test(String(x.text||''))&&own.some(o=>String(x.text).includes(o))));   /* az appból átküldött jegyzet ne látsszon kétszer */
  let L=dNotesParse(t).concat((hs||[]).map(x=>({at:x.at,by:x.by,text:x.text,hs:1,kind:x.kind||'',src:x.src||''}))).sort((a,b)=>String(b.at||'').localeCompare(String(a.at||'')));
  /* kiküldött ajánlat (Ervin, 2026-11-28): az app naplósora és a HubSpotba bekerült e-mail egy bejegyzés – az e-mail alján a csatolt PDF (kattintásra megnyílik) */
  {const mins=a=>{const d=Date.parse(String(a||'').replace(' ','T'));return isNaN(d)?NaN:d/60000;};
    L.filter(x=>!x.hs&&DN_LOCK_RE.test(String(x.text||''))).forEach(x=>{const m0=mins(x.at),em=L.find(y=>y.hs&&!y.att&&/mail/i.test(y.kind||'')&&Math.abs(mins(y.at)-m0)<=5&&/Árajánlat|Quotation|Angebot/i.test(String(y.text||'').split('\n')[0]));if(!em)return;
      const amt=(String(x.text).match(/ – (.+)$/)||[])[1]||'';em.att={at:x.at,amt};x._merged=1;});
    L=L.filter(x=>!x._merged);}if(!L.length)return '<p class="hint" style="margin:6px 0 0">Még nincs jegyzet.</p>';
  return L.map((x,i)=>`<div class="dn-item${x.hs?' dn-hs':''}"><div class="dn-h">${x.hs?`${x.src==='gmail'?'<span class="hs-tag gm-tag" style="margin:0">✉️ Gmail</span>':`<span class="hs-tag" style="margin:0">HubSpot${x.kind&&x.kind!=='Jegyzet'?' · '+esc(x.kind):''}</span>`}`:''}<span class="dn-at">${x.at?esc(fmtDay(x.at.slice(0,10))+(x.at.slice(11)&&x.at.slice(11)!=='00:00'?' '+x.at.slice(11):'')):'Korábbi jegyzet'}</span>${x.by?`<span class="dn-by">${esc(x.by)}</span>`:''}${!x.hs&&x.at&&!DN_LOCK_RE.test(String(x.text||''))?`<button type="button" class="dn-del" data-action="dn-del" data-at="${esc(x.at)}" data-h="${esc(String(x.text||'').split('\n')[0].slice(0,80))}" title="Bejegyzés törlése" aria-label="Bejegyzés törlése">🗑</button>`:''}</div><div class="dn-t">${x.hs?esc(x.text).replace(/\n/g,'<br>'):dnPretty(x.text)}</div>${x.att?`<button type="button" class="dn-att" ${did?`data-action="q-sent-open" data-id="${esc(did)}" data-at="${esc(x.att.at)}"`:'disabled'} data-work="Ajánlat betöltése">📎 <b>Csatolt árajánlat (PDF)</b>${x.att.amt?' · '+esc(x.att.amt):''}</button>`:''}</div>`).join('');}

/* jegyzet-bejegyzés törlése (pl. próba-összefoglaló) – azonnal, a háttérben; az ablak és a kártya is frissül */
ACT['dn-del']=b=>{const box=b.closest('#m-dNotes'),did=box&&box.dataset.did;if(!did)return;const at=b.dataset.at,h=b.dataset.h||'',item=b.closest('.dn-item');
  confirmLayer('🗑 Jegyzet törlése',`<p style="margin:0 16px">Törlöd ezt a bejegyzést?<br><small class="muted">${esc(at)} · ${esc(h.slice(0,80))}</small></p>`,'Törlés',(btn,l)=>{l.remove();
    /* azonnal eltűnik (a helyi jegyzetből is), a mentés a háttérben fut; hiba esetén visszajön */
    const hi=$('m-dNote'),old=hi?hi.value:'',d=(S.deals||[]).find(x=>x.id===did),oldD=d?d.note:'';
    const strip=t=>{const L=String(t||'').split('\n'),out=[];let skip=false,done=false;L.forEach(x=>{const m=DN_RE.exec(x);if(m){skip=!done&&m[1]===at&&x.slice(m[0].length).trim().slice(0,80)===h;if(skip)done=true;}if(!skip)out.push(x);});return out.join('\n');};
    if(item){item.style.transition='opacity .2s,max-height .25s';item.style.opacity='0';setTimeout(()=>item.remove(),200);}if(hi)hi.value=strip(old);if(d)d.note=strip(oldD);
    call('dealNoteDel',{dealId:did,at,head:h}).then(r=>{if(r&&r.deals){const keep=S.deals;S.deals=r.deals;}if(r&&typeof r.note==='string'){const h2=$('m-dNote');if(h2&&$('m-dNotes')&&$('m-dNotes').dataset.did===did)h2.value=r.note;}})
      .catch(e=>{if(hi&&$('m-dNote')===hi)hi.value=old;if(d)d.note=oldD;const bx=$('m-dNotes');if(bx&&bx.dataset.did===did){bx.innerHTML=dNotesHtml(dNoteFix(old,bx.dataset.fb,bx.dataset.by));if(typeof dNotesLoadHs==='function')dNotesLoadHs();}toast('A bejegyzést nem sikerült törölni: '+errText(e),true);});});};
/* Kapcsolattartó megnyitása a HubSpotban (kártyán és a lehetőség ablakában) */
ACT['hs-contact']=async(b,e)=>{if(e){e.stopPropagation();e.preventDefault();}
  const f=b.closest('form'),name=f?String(($('m-dCName')||{}).value||'').trim():b.dataset.name,email=f?String(($('m-dCEmail')||{}).value||'').trim():b.dataset.email,company=f?String(($('m-dClient')||{}).value||'').trim():b.dataset.company;
  if(!name&&!email){toast('Előbb add meg a kapcsolattartót.',true);return;}
  const w=window.open('about:blank','_blank');   // azonnal nyitjuk, hogy a böngésző ne tiltsa le
  try{const r=await call('hubspotContactLink',{name,email,company});if(w){w.opener=null;w.location.href=r.url;}else location.href=r.url;if(!r.found)toast('Pontos egyezés nincs – a HubSpot keresőjét nyitottam meg.');}
  catch(err){if(w)w.close();handleErr(err);}};

/* A lehetőség ablakában a kapcsolattartó és a cég HubSpot-jegyzetei is megjelennek (csak olvasható, nem mentődnek a lehetőségbe) */
let DN_HS_SEQ=0;
async function dNotesLoadHs(){const box=$('m-dNotes'),h=$('m-dNote');if(!box||!h)return;const name=String(($('m-dCName')||{}).value||'').trim(),email=String(($('m-dCEmail')||{}).value||'').trim(),company=String(($('m-dClient')||{}).value||'').trim();
  if(!name&&!email&&!company)return;const my=++DN_HS_SEQ;const st=$('m-dHsSt');if(st)st.textContent='HubSpot-tevékenységek betöltése…';
  try{const r=await call('hubspotNotes',{name,email,company,email2:String(($('m-dCEmail2')||{}).value||'').trim()});if(my!==DN_HS_SEQ||!$('m-dNotes'))return;box.innerHTML=dNotesHtml(dNoteFix(h.value,box.dataset.fb,box.dataset.by),r.notes||[],box.dataset.did);
    if(st){const n=(r.notes||[]).length,g=r.gmail||0;st.textContent=n?(g?`${g} levél a Gmailből`+(n-g?` · ${n-g} HubSpot-tevékenység`:''):`${n} HubSpot-tevékenység betöltve (jegyzetek, feladatok, e-mailek, hívások, megbeszélések)`):'Nincs levél és HubSpot-tevékenység ehhez a kapcsolattartóhoz / céghez';}}
  catch(e){if(st)st.textContent='A HubSpot-jegyzetek most nem érhetők el';}}

/* Árkalkulátor (kalkulator.lumosmotion.hu) az Értékesítés fülön: nagy ablakban; a két kalkulátor választója a címsorban, az „Árkalkulátor” szó mellett */
const ARK_URL='https://kalkulator.lumosmotion.hu/';
ACT['ark-open']=(b)=>{const qd=b&&b.dataset&&b.dataset.q;openModal(qd?'Árajánlat – számold ki az árat':'Árkalkulátor',`<iframe class="ark-frame" id="ark-frame" src="${ARK_URL}${qd&&S._arkPg||'rendezvenyvideok'}?embed=1${(()=>{if(!qd)return '';const dl=(S.deals||[]).find(z=>z.id===qd),n=S.q&&S.q.dealId===qd&&S.q.days?S.q.days:dealDays(dl);return n>1?'&days='+n:'';})()}" title="Lumos Motion árkalkulátor" loading="eager"></iframe>`,{cancelLabel:'Bezárás',noDraft:true,left:'<span class="ark-total" id="ark-total" hidden>Összesen <b></b></span><button type="button" class="btn outline" data-action="ark-msg" data-m="reset" title="Visszaállítás"><span class="msm">↺</span><span class="mlg">Visszaállítás</span></button>'+(qd?`<button type="button" class="btn ghost" data-action="q-skip" data-id="${esc(qd)}">${S.q&&S.q.dealId===qd&&(S.q.items||[]).some(it=>it.src!=='init'&&qNum(it.price))?'Vissza az árajánlathoz →':'Kalkulátor nélkül →'}</button><button type="button" class="btn primary" data-action="ark-msg" data-m="quote">Átvétel az árajánlatba →</button>`:'<button type="button" class="btn primary" data-action="ark-deal" title="Új értékesítési lehetőség az összeggel és a kiválasztott tételekkel">💾 Eredmény beküldése</button>')});window._arkQuoteDeal=qd||'';
  const mb=document.querySelector('#modalRoot .mbox');if(mb)mb.classList.add('mbox-ark');
  const h=document.querySelector('#modalRoot .mhead h3');if(h)h.insertAdjacentHTML('afterend','<div class="ark-tabs" role="tablist"><button type="button" data-action="ark-tab" data-p="rendezvenyvideok" role="tab" aria-selected="false">Rendezvény<span class="mlg"> videó</span></button><button type="button" data-action="ark-tab" data-p="eloadas-rogzites" role="tab" aria-selected="false">Előadás<span class="mlg"> rögzítés</span></button><button type="button" data-action="ark-tab" data-p="short-videok" role="tab" aria-selected="false">Short<span class="mlg"> videó</span></button>'+(isAdmin()?'<button type="button" data-action="ark-admin" role="tab" aria-selected="false" title="Ügyvezetői nézet: a kalkulátorok árainak szerkesztése">Árak</button>':'')+'</div>');{const cur=(qd&&S._arkPg)||'rendezvenyvideok';document.querySelectorAll('.ark-tabs [data-p]').forEach(x=>{const on=x.dataset.p===cur;x.classList.toggle('on',on);x.setAttribute('aria-selected',on?'true':'false');});}};
/* a kalkulátor elküldi a végösszeget: a gombsorban látszik */
window.addEventListener('message',e=>{if(e.origin!=='https://kalkulator.lumosmotion.hu')return;const d=e.data||{};if(typeof d.arkTotal!=='string')return;const el=$('ark-total');if(!el)return;const m=/^(.*?Ft)\s*(.*)$/.exec(d.arkTotal);el.querySelector('b').textContent=m?m[1]:d.arkTotal;el.hidden=false;el.lastChild&&el.lastChild.nodeType===3&&el.lastChild.remove();el.insertAdjacentText('beforeend',m&&m[2]?' '+m[2]:'');});
/* Árkalkulátor → új lehetőség: a kalkulátortól elkérjük a tételeket, és kitöltött „Új lehetőség” ablakot nyitunk (érték, szolgáltatások, tételek a jegyzetben) */
ACT['ark-deal']=()=>{const f=$('ark-frame');if(!f||!f.contentWindow)return;window._arkDealNew=Date.now();f.contentWindow.postMessage({ark:'quote'},'https://kalkulator.lumosmotion.hu');
  setTimeout(()=>{if(window._arkDealNew){window._arkDealNew=0;toast('A kalkulátor nem válaszolt – próbáld újra.',true);}},4000);};
const ARK_SVC=[[/előadás/i,'Előadásrögzítés'],[/stream|közvetít/i,'Élő közvetítés (stream)'],[/kreatív/i,'Kreatív videózás'],[/aftermovie|összefoglaló/i,'Aftermovie / összefoglaló videó'],[/interjú|imázs/i,'Interjúk / imázsfilm'],[/short/i,'Short videók'],[/fotó/i,'Fotózás'],[/drón/i,'Drónfelvétel'],[/vágás|utómunk/i,'Videóvágás / utómunka'],[/hang|fény|vizuál/i,'Vizuál-, hang- és fénytechnika']];
function arkDealPreset(x){const ft=v=>ftFmt(Math.round(num(v))),rows=(x.rows||[]).filter(r=>num(r.amount)>0),tot=(x.totals||[]),t=tot.find(z=>/összesen/i.test(z.label||''))||tot[tot.length-1]||{};
  const val=Math.round(num(t.amount))||rows.reduce((a,r)=>a+Math.round(num(r.amount)),0),svc=[];
  rows.forEach(r=>ARK_SVC.forEach(([re,n])=>{if(re.test(r.name||'')&&!svc.includes(n))svc.push(n);}));
  if(/előadás/i.test(x.title||'')&&!svc.includes('Előadásrögzítés'))svc.unshift('Előadásrögzítés');
  const note='🧮 Árkalkulátor ('+(x.title||'')+'):\n'+rows.map(r=>'• '+r.name+(r.qty&&r.qty!=='1 db'?' ('+r.qty+')':'')+': '+ft(r.amount)).join('\n')+'\nÖsszesen nettó: '+ft(val);
  return {title:x.title||'Árkalkulátor',value:val,services:svc.join(', '),note,nextStep:'Árajánlat küldése az ügyfélnek',nextDate:addDays(todayISO(),1)};}
window.addEventListener('message',e=>{if(e.origin!=='https://kalkulator.lumosmotion.hu'||!window._arkDealNew)return;const x=(e.data||{}).arkQuoteData;if(!x)return;window._arkDealNew=0;
  const pre=arkDealPreset(x);if(!pre.value){toast('Előbb válassz tételeket a kalkulátorban.',true);return;}closeModal();setTimeout(()=>dealModal(null,pre),0);});
ACT['ark-msg']=b=>{const f=$('ark-frame');if(f&&f.contentWindow)f.contentWindow.postMessage({ark:b.dataset.m},'https://kalkulator.lumosmotion.hu');};   // a kalkulátor saját gombjait indítja
/* ügyvezetői nézet: a két kalkulátor árai (a kalkulátor-oldalak a háttérből töltik be; üres mező = alapár) */
const ARK_FIELDS={
  r:{t:'🎉 Rendezvény videó',g:[['Operatőri munka',[['hour','Operatőr óradíja','Ft/óra',9900],['labmin','Operatőri munkadíj alapdíja (operatőrönként)','Ft',19000],['equip','Eszköztár operatőrönként','Ft/fő',39000],['deliv','Kiszállás alapdíja (Budapesten / zónán belül)','Ft',19000],['perkm','Kiszállás a zónán túl (oda-vissza számolva)','Ft/km',75],['zone','Alapdíjas zóna Budapesttől','km',10]]],
    ['Helyszíni extrák',[['i4','Vágó a helyszínre jön','Ft',89000],['i5','Drónos felvételek + drónpilóta','Ft',119000],['i6','Timelapse videó GoProval','Ft',79000],['i7','POV felvétel GoProval','Ft',79000],['i10','Profi fotók','Ft',219000]]],
    ['Utómunka (darabár)',[['i0','Aftermovie','Ft/db',189000],['i1','Interjúk / kiállítói imázsfilmek','Ft/db',109000],['i3','Short videók (40–60 mp)','Ft/db',39000],['i2','Short videók (20–40 mp)','Ft/db',29000]]],
    ['Nyersanyag és felár',[['buyb','Nyersanyag megvásárlása: alapdíj','Ft',40000],['buyp','Nyersanyag megvásárlása: a megrendelés %-a, ha több (kiszállás nélkül)','%',10],['keepb','Nyersanyag tárolása 5 évig: alapdíj','Ft',40000],['keepp','Nyersanyag tárolása: a megrendelés %-a, ha több (0 = csak alapdíj)','%',0],['rush','Villámgyors kézbesítés (felár)','%',30]]]]},
  e:{t:'🎤 Előadás rögzítés',g:[['Operatőri munka',[['hour','Operatőr óradíja','Ft/óra',9900],['labmin','Operatőri munkadíj alapdíja (operatőrönként)','Ft',19000],['deliv','Kiszállás alapdíja (Budapesten / zónán belül)','Ft',19000],['perkm','Kiszállás a zónán túl (oda-vissza számolva)','Ft/km',75],['zone','Alapdíjas zóna Budapesttől','km',10]]],
    ['Rögzítés eszközei',[['i3','Teljes alakos kameraszög','Ft',39000],['i4','Közeli kameraszög','Ft',39000],['i5','Közönségkamera','Ft',39000],['i6','Diák rögzítése','Ft',39000],['i12','Élő közvetítés (alapár)','Ft',189000],['streamx','Élő közvetítés: további eszközönként','Ft',19000]]],
    ['Utómunka',[['edit','Előadások utómunkája: vágói óradíj','Ft/óra',9900],['i2','Kivágások (40–60 mp short)','Ft/db',29000],['i1','Feliratozás','Ft/db',49000]]],
    ['Nyersanyag és felár',[['buyb','Nyersanyag megvásárlása: alapdíj','Ft',40000],['buyp','Nyersanyag megvásárlása: a megrendelés %-a, ha több (kiszállás nélkül)','%',10],['keepb','Nyersanyag tárolása 5 évig: alapdíj','Ft',40000],['keepp','Nyersanyag tárolása: a megrendelés %-a, ha több (0 = csak alapdíj)','%',0],['rush','Villámgyors kézbesítés (felár)','%',30]]]]},
  s:{t:'📱 Short videó',g:[['Utómunka (darabár)',[['edit','Vágói munka','Ft/db',29000],['script','Forgatókönyvírás','Ft/db',9000]]],
    ['Operatőri munka',[['hour','Operatőr óradíja','Ft/óra',9900],['labmin','Operatőri munkadíj alapdíja (operatőrönként)','Ft',40000],['cine','Mozikamera + stabilizátor','Ft/fő',39000],['drone','Drón','Ft',29000],['deliv','Kiszállás alapdíja (Budapesten / zónán belül)','Ft',19000],['perkm','Kiszállás a zónán túl (oda-vissza számolva)','Ft/km',75],['zone','Alapdíjas zóna Budapesttől','km',10]]]]}
};
const arkNum=v=>String(v).replace(/\B(?=(\d{3})+(?!\d))/g,' ');
function arkAdminHTML(o){
  const col=pg=>{const F=ARK_FIELDS[pg],cur=(o&&o[pg])||{};
    return `<section class="arkp-col"><h4>${F.t}</h4>${F.g.map(([gt,rows])=>`<div class="arkp-grp"><div class="arkp-gt">${esc(gt)}</div>${rows.map(([k,l,u,d])=>`<label class="arkp-row"><span>${esc(l)}</span><span class="arkp-in"><input class="inp" inputmode="decimal" data-pg="${pg}" data-k="${k}" value="${cur[k]!=null?esc(String(cur[k])):''}" placeholder="${esc(arkNum(d))}"><em>${esc(u)}</em></span></label>`).join('')}</div>`).join('')}</section>`;};
  return `<div class="arkp"><p class="hint arkp-hint">Minden ár nettó. Az üres mező az alapárat (szürkén látszik) használja. Mentés után a kalkulátorok – a weboldalon is – az új árakkal számolnak.${o&&o.updatedAt?` <span class="arkp-upd">Utoljára módosította: ${esc(o.updatedBy||'')} · ${esc(String(o.updatedAt).slice(0,16).replace(/-/g,'.'))}</span>`:''}</p><div class="arkp-cols">${col('r')}${col('e')}${col('s')}</div><div class="arkp-foot"><button type="button" class="btn primary" data-action="ark-save">💾 Árak mentése</button></div></div>`;
}
ACT['ark-admin']=async b=>{
  document.querySelectorAll('.ark-tabs button').forEach(x=>{const on=x===b;x.classList.toggle('on',on);x.setAttribute('aria-selected',on?'true':'false');});
  const mb=document.querySelector('#modalRoot .mbox');if(mb)mb.classList.add('ark-adm');
  let box=$('ark-admin');const f=$('ark-frame');
  if(!box){f.insertAdjacentHTML('afterend','<div id="ark-admin" class="ark-admin"><p class="hint">Betöltés…</p></div>');box=$('ark-admin');}
  try{box.innerHTML=arkAdminHTML(await call('arkPricesGet'));}catch(e){box.innerHTML='';handleErr(e);}
};
ACT['ark-save']=async b=>{
  const o={r:{},e:{},s:{}};let bad=null;
  document.querySelectorAll('#ark-admin input[data-k]').forEach(i=>{const v=i.value.replace(/\s/g,'').replace(',','.');i.classList.remove('err');if(v==='')return;if(!/^\d+(\.\d+)?$/.test(v)){i.classList.add('err');bad=bad||i;return;}o[i.dataset.pg][i.dataset.k]=v;});
  if(bad){bad.focus();return toast('Csak számot adj meg (pl. 39000).',true);}
  b.disabled=true;try{const r=await call('arkPricesSet',o);$('ark-admin').innerHTML=arkAdminHTML(r);toast('Árak mentve – a kalkulátorok már ezekkel számolnak.');
    const f=$('ark-frame');if(f&&f.contentWindow)f.contentWindow.postMessage({arkPrices:r},'https://kalkulator.lumosmotion.hu');}
  catch(e){handleErr(e);}finally{b.disabled=false;}
};
ACT['ark-tab']=b=>{const f=$('ark-frame');if(!f)return;const mb=document.querySelector('#modalRoot .mbox');if(mb)mb.classList.remove('ark-adm');f.src=ARK_URL+b.dataset.p+'?embed=1';S._arkPg=b.dataset.p;document.querySelectorAll('.ark-tabs button').forEach(x=>{const on=x===b;x.classList.toggle('on',on);x.setAttribute('aria-selected',on?'true':'false');});};

/* Küldés a kollégák saját címéről – a Beállítások panel gombjai (az ACT objektum az actions.js-ben jön létre, ezért itt) */
ACT['dwd-save']=async b=>{const t=$('dwd-json');const v=t?t.value.trim():'';if(!v)return toast('Másold be a JSON-kulcsot.',true);b.disabled=true;try{S.dwd=await call('dwdSet',{json:v});toast('Kulcs mentve – most teszteld a kapcsolatot.');render(true);}catch(e){handleErr(e);}finally{b.disabled=false;}};
ACT['dwd-clear']=async()=>{if(!confirm('Kikapcsolod? A levelek ezután ismét a központi fiókról mennek.'))return;try{S.dwd=await call('dwdSet',{clear:true});render(true);toast('Kikapcsolva.');}catch(e){handleErr(e);}};
ACT['int-mail-test']=async b=>{b.disabled=true;try{const r=await call('intMailTest');if(!r.ok)toast('⚠️ A levél nem ment ki (az e-mail-küldés szünetelhet).');else toast(r.on?'✅ Elküldve '+r.to+' címre, feladó: '+r.from:'Elküldve '+r.to+' címre – a régi feladóról, mert az info@ még nincs beállítva.');}catch(e){handleErr(e);}finally{b.disabled=false;}};
ACT['dwd-test']=async b=>{const m=($('dwd-mail')||{}).value||'';b.disabled=true;try{const r=await call('dwdTest',{email:m});toast('✅ Működik: az app küldhet '+r.email+' nevében.');}catch(e){handleErr(e);}finally{b.disabled=false;}};

/* Árajánlat küldése: előbb kiválasztod a lehetőséget (kártyák), utána nyílik az árajánlat */
ACT['quote-pick']=()=>{const L=(S.deals||[]).filter(d=>DEAL_OPEN.includes(d.stage)&&(isAdmin()||(S.me&&d.ownerId===S.me.id))).sort((a,b)=>DEAL_OPEN.indexOf(a.stage)-DEAL_OPEN.indexOf(b.stage)||String(b.updatedAt||'').localeCompare(String(a.updatedAt||'')));
  const st=k=>(DEAL_STAGES.find(x=>x[0]===k)||[])[2]+' '+dealLbl(k);
  /* korábbi ügyfél, akinek most nincs nyitott lehetősége: új lehetőség az ügyfél adataival, majd az árajánlat */
  const openC=new Set(L.map(d=>fold(d.client||''))),CL=(isAdmin()&&typeof knownClients==='function'?knownClients(''):[]).filter(c=>!openC.has(fold(c.company))).sort((a,b)=>a.company.localeCompare(b.company,'hu'));
  openModal('📄 Árajánlat küldése',`<div class="field full"><label for="m-qpDeal">Melyik lehetőséghez?</label><select class="inp" id="m-qpDeal" name="deal" data-cmb="Kezdd el gépelni a lehetőség vagy a cég nevét…"><option value="" selected></option>${L.length?`<optgroup label="Nyitott lehetőségek">${L.map(d=>`<option value="${esc(d.id)}">${esc(st(d.stage))} · ${esc(d.title)}${d.client&&!String(d.title).includes(d.client)?' – '+esc(d.client):''}</option>`).join('')}</optgroup>`:''}${CL.length?`<optgroup label="Korábbi ügyfél – új ajánlat">${CL.map((c,i)=>`<option value="cl:${i}">🏢 ${esc(c.company)}${c.name?' · '+esc(c.name):''}</option>`).join('')}</optgroup>`:''}</select></div><div class="field full qp-new" style="flex-direction:row;align-items:center;gap:10px;flex-wrap:wrap"><span class="hint" style="margin:0">Nincs még a listában?</span><button type="button" class="btn outline small" style="width:auto" data-action="quote-new">＋ Új érdeklődő felvétele</button></div>`,
    {submitLabel:'Tovább →',noDraft:true,submit:fd=>{const id=String(fd.get('deal')||'');if(!id){toast('Válaszd ki a lehetőséget.',true);return;}if(id==='__new'||id.indexOf('cl:')===0)closeModal();if(id==='__new'){S._qAfterNew=true;setTimeout(()=>dealModal(null,{stage:'uj'}),0);return;}if(id.indexOf('cl:')===0){const c=CL[+id.slice(3)];if(!c)return;S._qAfterNew=true;setTimeout(()=>dealModal(null,{stage:'uj',title:c.company,client:c.company,contactName:c.name,contactEmail:c.email,contactPhone:c.phone,source:'Visszatérő ügyfél'}),0);return;}const b=document.querySelector('#mform .mfoot button[type=submit]');if(b){b.disabled=true;b.textContent='⏳ Ajánlat betöltése…';}return ACT['deal-quote']({dataset:{id}}).catch(e=>{if(b){b.disabled=false;b.textContent='Tovább →';}handleErr(e);});}});};
/* ugyanannak az ügyfélnek egy másik szolgáltatásra: új lehetőség az ügyfél / kapcsolattartó adataival, mentés után rögtön az árajánlat (a meglévő ajánlat érintetlen marad) */
/* „＋ Új ajánlat” (Ervin, 2026-11-28): ugyanennél a lehetőségnél, az utoljára kiküldött ajánlat adataival nyílik az ajánlatszerkesztő; a korábbi kiküldés előzményként megmarad */
ACT['deal-more-quote']=async b=>{const d=(S.deals||[]).find(x=>x.id===b.dataset.id);if(!d)return;
  let r=null;try{r=await qsGet(d.id);}catch(e){r=null;}
  if(!r||!r.q){return ACT['deal-quote']({dataset:{id:d.id},closest:b&&b.closest?s=>b.closest(s):null});}
  if(b&&b.closest&&b.closest('#mform'))modalStash();
  const q=JSON.parse(JSON.stringify(r.q));delete q._pdf;delete q._pdfP;delete q.sig;q.dealId=d.id;q.no='A-'+todayISO().replace(/-/g,'')+'-'+String(d.id||'').replace(/[^a-z0-9]/gi,'').slice(0,4).toUpperCase();
  S.q=q;qSig(d.id);qEdit();toast('Új ajánlat a legutóbb kiküldött alapján – módosítsd, majd küldd ki');};
ACT['quote-new']=()=>{closeModal();S._qAfterNew=true;setTimeout(()=>dealModal(null,{stage:'uj'}),0);};
ACT['dl-paid-tog']=()=>{const v=!salesPaidOpen();try{localStorage.setItem('lpm_paid_open',v?'1':'0');}catch(e){}render(true);};
ACT['dl-lost-tog']=()=>{const v=!salesLostOpen();try{localStorage.setItem('lpm_lost_open',v?'1':'0');}catch(e){}render(true);};

/* Elveszett lehetőség előfoglalt projekttel: felajánljuk a projekt lemondását */
function preLostOffer(did){const p=(S.projects||[]).find(x=>x.preDeal===did&&!['lemondva','atadva'].includes(x.status));if(!p)return;
  openModal('Előfoglalt projekt',`<p style="margin:0">A lehetőséghez a(z) <b>${esc(p.name)}</b> projekt tartozik előfoglalásként${pr(p)?' ('+esc(fmtRange(p))+')':''}. Lemondod a projektet is?</p>`,
    {submitLabel:'Projekt megnyitása a lemondáshoz',cancelLabel:'Most nem',noDraft:true,submit:()=>{closeModal();openProject(p.id);setTimeout(()=>{const c=document.querySelector('[data-action="cancel-toggle"]');if(c)c.click();},500);}});}

/* 📇 a lehetőség kapcsolattartójának névjegye QR-kóddal (a lehetőség ablaka fölött nyílik, a beírt adatok megmaradnak) */
ACT['deal-vcf']=async()=>{const v=id=>String(($(id)||{}).value||'').trim(),row=document.querySelector('[data-ph="n:dCPhone"]');
  const tel=row?(((row.querySelector('.ph-cc')||{}).dataset||{}).cc||'+36')+String((row.querySelector('.ph-num')||{}).value||'').replace(/\s/g,''):'';
  const o={name:v('m-dCName'),tel:/\d{6,}/.test(tel)?tel:'',email:v('m-dCEmail'),org:v('m-dClient'),note:''};
  if(!o.name&&!o.tel&&!o.email){toast('Előbb add meg a kapcsolattartó adatait.',true);return;}
  let img='';try{await loadQr();qrcode.stringToBytes=qrcode.stringToBytesFuncs['UTF-8'];const q=qrcode(0,'M');q.addData(vcfText(o),'Byte');q.make();img=q.createDataURL(6,8);}catch(e){}
  confirmLayer('📇 Névjegy a telefonra',`<div class="vcf-box" style="text-align:center">${img?`<img class="vcf-qr" src="${img}" alt="QR-kód: ${esc(o.name)} névjegye"><p class="hint">Olvasd be a telefon kamerájával, majd koppints a „Kapcsolat hozzáadása” gombra.</p>`:'<p class="hint">A QR-kód most nem készíthető el.</p>'}<p style="margin:6px 0 0"><b>${esc(o.name)}</b>${o.org?' · '+esc(o.org):''}<br>${esc(o.tel)}${o.email?' · '+esc(o.email):''}</p></div>`,'',null);};

/* ===== Beszélgetésrögzítés (Értékesítés, 2026-11-26) =====
   Személyes megbeszélés / kihangosított telefonhívás: mikrofon; online megbeszélés: mikrofon + a megosztott böngészőfül / képernyő hangja.
   A felvétel közben az app használható (lebegő sáv), a darabok a böngészőben (IndexedDB) is megmaradnak – lefagyás / újratöltés után feltölthető.
   Feltöltés után (ha be van állítva a Gemini) szó szerinti átirat + összefoglaló + javasolt következő lépés készül. A partner hozzájárulása kötelező. */
const REC_KINDS=[['mic','📞🤝 Telefonhívás vagy személyes megbeszélés','a készülék mikrofonja rögzít – telefonhívásnál kapcsold be a kihangosítót, és tedd a telefont a készülék mellé'],['online','💻 Online megbeszélés','Meet / Zoom / Teams: a megosztott böngészőfül hangja + a mikrofonod'],['file','📁 Felvétel feltöltése','más eszközzel (telefon, diktafon, Zoom) rögzített hang- vagy videófájl']];
let REC=null;   // a futó felvétel
const recDur=s=>{s=Math.max(0,Math.round(s||0));const h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=s%60;return (h?h+':'+String(m).padStart(2,'0'):m)+':'+String(x).padStart(2,'0');};
function recDb(){return new Promise((ok,no)=>{try{const q=indexedDB.open('lpm_rec',1);q.onupgradeneeded=()=>{const db=q.result;if(!db.objectStoreNames.contains('c'))db.createObjectStore('c',{autoIncrement:true});if(!db.objectStoreNames.contains('m'))db.createObjectStore('m',{keyPath:'sid'});};q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error);}catch(e){no(e);}});}
async function recDbDo(store,mode,fn){try{const db=await recDb();return await new Promise((ok,no)=>{const t=db.transaction(store,mode),st=t.objectStore(store);let r;try{r=fn(st);}catch(e){no(e);return;}t.oncomplete=()=>ok(r&&r.result!==undefined?r.result:r);t.onerror=()=>no(t.error);});}catch(e){return null;}}
async function recDbChunks(sid){const all=[];try{const db=await recDb();await new Promise(ok=>{const t=db.transaction('c','readonly'),q=t.objectStore('c').openCursor();q.onsuccess=()=>{const c=q.result;if(!c){ok();return;}if(c.value&&c.value.sid===sid)all.push(c.value);c.continue();};q.onerror=()=>ok();});}catch(e){}return all.sort((a,b)=>a.i-b.i).map(x=>x.b);}
async function recDbClear(sid){try{const db=await recDb();await new Promise(ok=>{const t=db.transaction(['c','m'],'readwrite'),q=t.objectStore('c').openCursor();q.onsuccess=()=>{const c=q.result;if(!c)return;if(c.value&&c.value.sid===sid)c.delete();c.continue();};t.objectStore('m').delete(sid);t.oncomplete=ok;t.onerror=ok;});}catch(e){}}

/* a háttér javította a jegyzetet (régi szöveg a felvétel bejegyzése alá ragadt) → a nyitott ablak is a javítottat mutassa és mentse */
function recNoteSync(did,note){const d=(S.deals||[]).find(x=>x.id===did);if(d)d.note=note;const h=$('m-dNote'),box=$('m-dNotes');if(!h||!box||h.value===note)return;h.value=note;
  box.innerHTML=dNotesHtml(dNoteFix(note,box.dataset.fb,box.dataset.by));if(typeof dNotesLoadHs==='function')dNotesLoadHs();}
/* lista a lehetőség ablakában */
async function recLoad(did){const box=document.getElementById('rec-list');if(!box||box.dataset.did===did&&box.dataset.loading)return;box.dataset.did=did;box.dataset.loading='1';
  try{const r=await call('recList',{dealId:did});S._recAi=!!r.ai;recFill(did,r.list||[]);if(typeof r.note==='string')recNoteSync(did,r.note);}catch(e){const b=document.getElementById('rec-list');if(b)b.innerHTML=`<p class="bad-txt" style="margin:0">${esc(errText(e))}</p>`;}}
function recFill(did,list){const box=document.getElementById('rec-list');if(!box)return;delete box.dataset.loading;try{recPrefetch(did,list);}catch(_){}
  box.innerHTML=list.length?list.map(r=>`<div class="rec-row" data-rid="${esc(r.id)}"><div class="rec-h"><b>${esc(r.kindTxt||'Beszélgetés')}</b> <span class="muted">· ${esc(String(r.at).slice(0,16))} · ${esc(recDur(r.dur))} · ${esc(nmShort(r.by||''))}</span>
      <span class="rec-st st-${r.st==='kész'?'ok':r.st==='hiba'?'bad':'wait'}">${r.st==='kész'?'✓ átirat kész':r.st==='hiba'?'⚠️ hiba':r.st==='várakozik'?'⏳ újrapróbálás '+String(r.retryAt||'').slice(11)+' körül':r.st==='átirat készül'||/összefoglal/.test(r.st||'')?'⏳ '+recPctTxt(r):'🎧 felvéve'}</span></div>
    <div class="rec-a">${r.url?`<button type="button" class="linkbtn" data-action="rec-play" data-did="${esc(did)}" data-rid="${esc(r.id)}" data-url="${esc(r.url)}" data-dur="${esc(String(r.dur||0))}">▶︎ Visszahallgatás</button>`:''}${r.trUrl?`<a class="linkbtn" href="${esc(r.trUrl)}" target="_blank" rel="noopener">📄 Teljes átirat</a>`:''}${r.st!=='kész'&&S._recAi?`<button type="button" class="linkbtn" data-action="rec-proc" data-did="${esc(did)}" data-rid="${esc(r.id)}">✨ ${r.st==='hiba'||r.st==='átirat készül'||r.st==='várakozik'?'Átirat folytatása':'Átirat és összefoglaló'}</button>`:''}${r.next?`<button type="button" class="linkbtn" data-action="rec-next" data-did="${esc(did)}" data-n="${esc(r.next)}" data-d="${esc(r.nextDate||'')}">➜ Következő lépésnek</button>`:''}<button type="button" class="linkbtn bad-txt" data-action="rec-del" data-did="${esc(did)}" data-rid="${esc(r.id)}">Törlés</button></div>
    ${r.err&&r.st==='hiba'?`<p class="bad-txt" style="margin:4px 0 0;font-size:13px">${esc(r.err)}</p>`:''}${r.st==='várakozik'?`<p class="hint" style="margin:4px 0 0;font-size:13px">A Google Gemini épp túlterhelt volt – az átiratot automatikusan folytatom ${esc(String(r.retryAt||'').slice(11))} körül (akkor is, ha bezárod az appot). Ha sietős, az „Átirat folytatása” gombbal most is megpróbálhatod.</p>`:''}${r.summary?`<details class="rec-sum"><summary>Összefoglaló</summary><div>${esc(r.summary).replace(/\n/g,'<br>')}${r.needs?`<p style="margin:8px 0 0"><b>Az ügyfél igényei</b><br>${esc(r.needs).replace(/\n/g,'<br>')}</p>`:''}${r.next?`<p style="margin:8px 0 0"><b>Következő lépés:</b> ${esc(r.next)}${r.nextDate?' ('+esc(r.nextDate)+')':''}</p>`:''}</div></details>`:''}</div>`).join('')
    :`<p class="hint" style="margin:0">Még nincs rögzített beszélgetés.${S._recAi?'':' (Átirat és összefoglaló akkor készül, ha az ügyvezető megadja az átirat-kulcsot a Beállításokban – a hangfelvétel enélkül is megmarad.)'}</p>`;}
try{new MutationObserver(()=>{const b=document.getElementById('rec-list');if(b&&!b.dataset.did){const s=b.closest('.rec-sec');if(s)recLoad(s.dataset.did);}}).observe(document.getElementById('modalRoot')||document.body,{childList:true,subtree:true});}catch(e){}

/* indítás: forrás + hozzájárulás */
ACT['rec-start']=b=>{const did=b.dataset.id;if(REC){toast('Már fut egy felvétel – előbb fejezd be.',true);return;}
  const deal=(S.deals||[]).find(x=>x.id===did)||{};
  confirmLayer('🎙️ Beszélgetés rögzítése',`<div style="margin:0 16px"><p class="hint" style="margin:0 0 10px"><b>${esc(deal.title||'')}</b></p>
    <div class="rec-kinds">${REC_KINDS.map((k,i)=>`<label class="rec-kind"><input type="radio" name="recKind" value="${k[0]}"${i===0?' checked':''}> <b>${k[1]}</b><small>${k[2]}</small></label>`).join('')}</div>
    <label class="rec-mic"><span class="hint" style="display:block;margin:10px 0 4px">Mikrofon</span><select id="rec-mic" data-cmb="Alapértelmezett mikrofon"><option value="" data-keep="1">Alapértelmezett mikrofon</option></select></label>
    <div class="cdoc-drop rec-drop" data-rec-drop role="button" tabindex="0" hidden><span style="font-size:26px" aria-hidden="true">📁</span><b class="cdoc-drop-t">Húzd ide a felvételt</b><small class="muted">vagy kattints ide a fájl kiválasztásához · hang- vagy videófájl, legfeljebb 120 MB</small></div>
    <p class="hint rec-onl" style="margin:8px 0 0" hidden>A következő ablakban válaszd ki a megbeszélés <b>böngészőfülét</b>, és kapcsold be a <b>„Fül hangjának megosztása”</b> lehetőséget (Chrome). A partner hangja így tisztán rögzül.</p>
    <label class="rec-consent"><input type="checkbox" id="rec-ok" checked> <span>A beszélgetőpartner(ek) <b>hozzájárult(ak) a rögzítéshez</b>. <small class="muted">Kérdezd meg a beszélgetés elején: „Rögzíthetem a beszélgetést, hogy ne maradjon ki semmi?” – a hozzájárulás ténye a lehetőség jegyzetébe is bekerül.</small></span></label>
    <p class="hint rec-live" style="margin:8px 0 0">Felvétel közben az app használható (alul egy sáv mutatja). Telefonon a böngésző a hívás hangját nem éri el – hívásnál kihangosíts, és a gépen indítsd a rögzítést.</p></div>`,'● Rögzítés indítása',async(btn,lay)=>{
    const ok=document.getElementById('rec-ok');if(!ok||!ok.checked){toast('A rögzítéshez a partner hozzájárulása kell – pipáld be, ha megkérdezted.',true);return;}
    if(((lay.querySelector('input[name=recKind]:checked')||{}).value)==='file'){recFilePick(did,lay);return;}   /* kész felvétel feltöltése (Ervin, 2026-12-07) */
    if(!navigator.mediaDevices||!window.MediaRecorder){toast('Ez a böngésző nem tud hangot rögzíteni (használj Chrome-ot vagy Safarit) – kész felvételt a „Felvétel feltöltése” lehetőséggel tölthetsz fel.',true);return;}
    const kind=(lay.querySelector('input[name=recKind]:checked')||{}).value||'mic',ms=document.getElementById('rec-mic'),dev=ms?ms.value:'';try{localStorage.setItem('lpm_rec_mic',dev);}catch(e){}lay.remove();let actx=null;try{actx=new (window.AudioContext||window.webkitAudioContext)();actx.resume&&actx.resume();}catch(e){}recBegin(did,kind,deal.title||'',dev,actx);});   /* a hangkörnyezet a kattintáskor indul (iPhone-on csak így él – különben a hullámforma áll) */
  setTimeout(recMicFill,0);
  setTimeout(()=>{const L=document.querySelector('.cf-layer');if(!L)return;L.querySelectorAll('input[name=recKind]').forEach(x=>x.addEventListener('change',()=>{const o=L.querySelector('.rec-onl');if(o)o.hidden=x.value!=='online'||!x.checked;const f=x.checked&&x.value==='file',mw=L.querySelector('.rec-mic'),bt=L.querySelector('[data-cf=ok]'),dz=L.querySelector('[data-rec-drop]'),lv=L.querySelector('.rec-live');if(mw)mw.style.display=f?'none':'';if(dz)dz.hidden=!f;if(lv)lv.hidden=f;if(bt)bt.textContent=f?'📁 Fájl kiválasztása…':'● Rögzítés indítása';}));
    recDropWire(L,did);},0);};

/* Behúzás (Ervin, 2026-12-08): a „Felvétel feltöltése” lehetőségnél a fájlt egyszerűen az ablakba lehet húzni – a feltöltés azonnal indul.
   Ha más lehetőség volt kiválasztva, a behúzás átvált a feltöltésre. A hozzájárulás itt is kell; csak hang- és videófájl fogadható el. */
const recHasFiles=e=>!!(e.dataTransfer&&[...(e.dataTransfer.types||[])].includes('Files'));
const recFileOk=f=>!!f&&(/^(audio|video)\//.test(f.type||'')||/\.(m4a|mp3|wav|ogg|oga|opus|aac|flac|amr|webm|mp4|m4v|mov|3gp)$/i.test(f.name||''));
function recFileGo(did,lay,f){if(!recFileOk(f)){toast('Ez nem hang- vagy videófájl ('+(f&&f.name||'ismeretlen')+') – a beszélgetés felvételét töltsd fel (pl. .m4a, .mp3, .wav, .mp4, .mov).',true);return;}
  const ok=lay&&lay.querySelector('#rec-ok');if(ok&&!ok.checked){toast('A feltöltéshez a partner hozzájárulása kell – pipáld be, ha megkérdezted.',true);return;}
  if(lay)lay.remove();recFileUpload(did,f);}
function recDropWire(L,did){const dz=L.querySelector('[data-rec-drop]');let depth=0;
  const toFile=()=>{const r=L.querySelector('input[name=recKind][value=file]');if(r&&!r.checked){r.checked=true;r.dispatchEvent(new Event('change',{bubbles:true}));}};
  const hi=on=>{if(dz)dz.classList.toggle('over',on);};
  L.addEventListener('dragenter',e=>{if(!recHasFiles(e))return;e.preventDefault();depth++;toFile();hi(true);});
  L.addEventListener('dragover',e=>{if(!recHasFiles(e))return;e.preventDefault();try{e.dataTransfer.dropEffect='copy';}catch(_){}});
  L.addEventListener('dragleave',e=>{if(!recHasFiles(e))return;depth=Math.max(0,depth-1);if(!depth)hi(false);});
  L.addEventListener('drop',e=>{if(!recHasFiles(e))return;e.preventDefault();e.stopPropagation();depth=0;hi(false);const fs=[...(e.dataTransfer.files||[])];if(!fs.length)return;
    if(fs.length>1){const a=fs.filter(recFileOk);if(a.length!==1){toast('Egyszerre egy felvételt húzz be.',true);return;}recFileGo(did,L,a[0]);return;}recFileGo(did,L,fs[0]);});
  if(dz){dz.addEventListener('click',()=>recFilePick(did,L));dz.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();recFilePick(did,L);}});}
}

/* Kész felvétel feltöltése (más eszközzel rögzítve): ugyanaz az út, mint a saját felvételnél – Drive-ba, majd átirat és összefoglaló */
function recFilePick(did,lay){const ok=lay&&lay.querySelector('#rec-ok');if(ok&&!ok.checked){toast('A feltöltéshez a partner hozzájárulása kell – pipáld be, ha megkérdezted.',true);return;}
  const inp=document.createElement('input');inp.type='file';inp.accept='audio/*,video/*,.m4a,.mp3,.wav,.ogg,.oga,.opus,.aac,.flac,.amr,.webm,.mp4,.m4v,.mov,.3gp';
  inp.onchange=()=>{const f=inp.files&&inp.files[0];if(f)recFileGo(did,lay&&lay.isConnected?lay:null,f);};inp.click();}
async function recFileUpload(did,file){
  let mime=file.type||(/\.m4a$/i.test(file.name)?'audio/mp4':/\.mp3$/i.test(file.name)?'audio/mpeg':/\.wav$/i.test(file.name)?'audio/wav':'audio/webm');
  let dur=await new Promise(ok=>{try{const a=document.createElement('audio');a.preload='metadata';a.onloadedmetadata=()=>{const d=a.duration;URL.revokeObjectURL(a.src);ok(isFinite(d)?d:0);};a.onerror=()=>ok(0);a.src=URL.createObjectURL(file);setTimeout(()=>ok(0),5000);}catch(e){ok(0);}});
  const tst=t=>toast(t);
  /* nagy fájl (pl. telefonos diktafon, videó): a böngésző beszédhez elég minőségre tömöríti (16 kHz mono MP3) – gyorsabb feltöltés, és az átirat sem akad el a méretkorláton (2026-12-15) */
  if(file.size>REC_CMP_MIN){let lastC=-1;tst('🗜️ A felvétel tömörítése indul: '+file.name);
    try{const c=await recCompact(file,(pc,t)=>{if(pc>=lastC+20){lastC=pc;tst('🗜️ '+t+' '+pc+'%');}});file=new File([c.blob],file.name.replace(/\.\w+$/,'')+'.mp3',{type:'audio/mpeg'});mime='audio/mpeg';if(c.dur)dur=c.dur;}
    catch(e){console.warn('Tömörítés:',e);if(file.size>REC_BIG_UP){toast('A felvételt nem sikerült tömöríteni ('+errText(e)+'), az eredeti pedig túl nagy (legfeljebb 120 MB). Próbáld Chrome-ban, vagy vágd kisebb részekre.',true);return;}
      tst('A tömörítés nem sikerült ('+errText(e)+') – az eredeti fájlt töltöm fel.');}}
  if(file.size>REC_BIG_UP){toast('A fájl túl nagy (legfeljebb 120 MB).',true);return;}
  tst('📁 Feltöltés indul: '+file.name);
  try{const st=await call('recUpStart',{dealId:did,size:file.size,mime,kind:'file',dur:Math.round(dur||0),consent:true,origin:location.origin});let lastPc=-1;
    const res=await recSend(st,file,(pc,t)=>{if(pc>=lastPc+25||pc>=100){lastPc=pc;tst('📁 '+t);}});
    if(res&&res.deals)S.deals=res.deals;recLoadIf(did);if(res&&res.ai&&res.rec){recStatus('✓ Feltöltve · átirat készül…');recRun(did,res.rec.id);}else toast('✓ A felvétel feltöltve');}
  catch(e){toast('A feltöltés nem sikerült: '+errText(e),true);}}

/* Mikrofon-választó: a böngésző a rendszer alapértelmezettjét adná (Macen ez lehet a közeli iPhone is – Continuity). A választás megmarad;
   ha még nincs, a gép beépített mikrofonja az alapértelmezett. A nevekhez egyszer engedély kell – ezt a párbeszéd megnyitásakor kérjük. */
async function recMicFill(){const sel=document.getElementById('rec-mic');if(!sel||!navigator.mediaDevices||!navigator.mediaDevices.enumerateDevices)return;
  let L=(await navigator.mediaDevices.enumerateDevices().catch(()=>[])).filter(d=>d.kind==='audioinput');
  if(recMobile()){const w=sel.closest('.rec-mic');if(w)w.hidden=true;return;}   /* telefonon nincs mit választani – és iPhone-on a kattintás nélküli mikrofon-kérés tiltást okozhat az egész munkamenetre */
  if(L.length&&!L.some(d=>d.label)){try{const t=await navigator.mediaDevices.getUserMedia({audio:true});t.getTracks().forEach(x=>x.stop());L=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='audioinput');}catch(e){}}
  if(!document.getElementById('rec-mic'))return;
  L=L.filter(d=>d.deviceId&&d.deviceId!=='default'&&d.deviceId!=='communications');
  let saved='';try{saved=localStorage.getItem('lpm_rec_mic')||'';}catch(e){}
  const builtin=L.find(d=>/beépített|built-?in|macbook|internal|belső|integrált|integrated/i.test(d.label)&&!/iphone|ipad|airpods|continuity|bluetooth/i.test(d.label));
  const pick=(saved&&L.some(d=>d.deviceId===saved))?saved:builtin?builtin.deviceId:'';
  sel.innerHTML=`<option value="" data-keep="1">Alapértelmezett mikrofon</option>`+L.map((d,i)=>`<option value="${esc(d.deviceId)}"${d.deviceId===pick?' selected':''}>${esc(d.label||('Mikrofon '+(i+1)))}</option>`).join('');
  if(!sel._cmb&&typeof cmbAuto==='function')cmbAuto();const ci=sel.parentNode&&sel.parentNode.querySelector('.cmb-in');if(ci&&document.activeElement!==ci)ci.value=sel.value===''?'':(sel.selectedOptions[0]||{}).textContent||'';}
async function recBegin(did,kind,title,dev,actx){let mic=null,disp=null,ctx=null,stream;const acStop=()=>{try{if(actx&&actx.close)actx.close();}catch(e){}};
  const ac0={echoCancellation:false,noiseSuppression:true,autoGainControl:true};
  try{try{mic=await navigator.mediaDevices.getUserMedia({audio:dev?Object.assign({deviceId:{exact:dev}},ac0):ac0});}catch(e0){if(dev&&e0&&(e0.name==='OverconstrainedError'||e0.name==='NotFoundError'))mic=await navigator.mediaDevices.getUserMedia({audio:ac0});else throw e0;}}
  catch(e){const n=e&&e.name;toast(n==='NotFoundError'?'Nem található mikrofon ezen az eszközön.':n==='NotReadableError'?'A mikrofont most egy másik alkalmazás használja (pl. Zoom / Teams) – zárd be ott, vagy válaszd a megosztást.':(/iPhone|iPad|iPod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)?(navigator.standalone?'A mikrofon most nem engedélyezett. '+(/iPad/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)?'iPad':'iPhone')+' Beállítások → Appok → Safari → Mikrofon: „Kérdezzen” vagy „Engedélyezés” (a kezdőképernyőről indított app a Safari beállítását használja). Utána zárd be teljesen az appot (felhúzással az appváltóban), nyisd meg újra, és a kérdésnél válaszd az Engedélyezést. Addig a felvételt hangfájlként is feltöltheted.':'A mikrofon most nem engedélyezett. Koppints a címsorban az „aA” ikonra → Webhely-beállítások → Mikrofon: Engedélyezés, majd próbáld újra.'):'A mikrofon használata le van tiltva. Engedélyezd a böngésző címsorában a lakat / beállítások ikonnal (Mikrofon: Engedélyezés), majd próbáld újra.'),true);acStop();return;}
  if(kind==='online'){try{disp=await navigator.mediaDevices.getDisplayMedia({video:true,audio:true});}catch(e){mic.getTracks().forEach(t=>t.stop());toast('A megosztást megszakítottad – a felvétel nem indult el.',true);acStop();return;}
    if(!disp.getAudioTracks().length){toast('A megosztásban nincs hang – a „Fül hangjának megosztása” kapcsolót kapcsold be. Most csak a mikrofont rögzítem.',true);}
    disp.getVideoTracks().forEach(t=>{t.onended=()=>{if(REC&&REC.disp===disp)recStop();};});
    ctx=actx||new (window.AudioContext||window.webkitAudioContext)();const dst=ctx.createMediaStreamDestination();ctx.createMediaStreamSource(mic).connect(dst);if(disp.getAudioTracks().length)ctx.createMediaStreamSource(new MediaStream(disp.getAudioTracks())).connect(dst);stream=dst.stream;}
  else stream=mic;
  const mime=['audio/webm;codecs=opus','audio/webm','audio/mp4','audio/ogg;codecs=opus'].find(m=>MediaRecorder.isTypeSupported&&MediaRecorder.isTypeSupported(m))||'';
  let mr;try{mr=new MediaRecorder(stream,mime?{mimeType:mime,audioBitsPerSecond:32000}:{audioBitsPerSecond:32000});}catch(e){try{mr=new MediaRecorder(stream);}catch(e2){toast('A felvétel nem indítható: '+(e2.message||e2),true);acStop();return;}}
  const sid='r'+Date.now().toString(36);recHbStart(sid);REC={sid,did,kind,title,mr,mic,disp,ctx,chunks:[],i:0,t0:Date.now(),acc:0,paused:false,mime:(mr.mimeType||mime||'audio/webm')};
  if(actx&&actx!==ctx){if(actx.state==='closed'){}else REC.mctx=actx;}else if(ctx)REC.mctx=ctx;recMeter(stream);   /* a hangszintmérő a gombnyomáskor létrehozott (a böngésző által „feloldott”) hangkörnyezetet használja – iPaden / iPhone-on / Safariban a később, gombnyomás nélkül létrehozott felfüggesztve marad, és a sáv nem mozog (2026-12-12) */   /* élő hullámforma a sávon */
  await recDbDo('m','readwrite',st=>st.put({sid,did,kind,title,mime:REC.mime,start:REC.t0}));
  mr.ondataavailable=e=>{if(!e.data||!e.data.size||!REC)return;REC.chunks.push(e.data);const i=REC.i++;recDbDo('c','readwrite',st=>st.add({sid,i,b:e.data}));if(i%10===9)recDbDo('m','readwrite',st=>st.put({sid,did,kind,title,mime:REC.mime,start:REC.t0,last:Date.now(),dur:Math.round(recElapsed())}));};   /* a meta időnként frissül: frissítés után látszik, mikor rögzített utoljára és meddig */
  mr.onstop=()=>recFinish();mr.start(1000);recBar();window.addEventListener('beforeunload',recUnload);
  REC.tick=setInterval(recBar,1000);recGuard();{const rs=()=>{if(!REC)return;[REC.ctx,REC.mctx].forEach(c=>{try{if(c&&c.state!=='running'&&c.state!=='closed')c.resume();}catch(e){}});};document.addEventListener('touchend',rs,{passive:true});document.addEventListener('click',rs);}document.body.classList.add('rec-on');let mn='';try{mn=(mic.getAudioTracks()[0]||{}).label||'';}catch(e){}toast('● Rögzítés elindult'+(mn?' – mikrofon: '+mn:''));}
const recUnload=e=>{if(REC){e.preventDefault();e.returnValue='Fut a beszélgetés rögzítése.';}};
const recElapsed=()=>!REC?0:(REC.acc+(REC.paused?0:Date.now()-REC.t0))/1000;
function recBar(){let bar=document.getElementById('rec-bar');if(!REC){if(bar)bar.remove();document.body.classList.remove('rec-on');return;}document.body.classList.add('rec-on');
  if(!bar){bar=document.createElement('div');bar.id='rec-bar';bar.className='rec-bar';document.body.appendChild(bar);}
  if(REC.up){if(bar.dataset.m!=='up'){bar.dataset.m='up';bar.innerHTML=`<span class="rec-dot up"></span><span class="rec-t"></span>`;}bar.querySelector('.rec-t').textContent=REC.up;return;}
  if(bar.dataset.m!=='rec'){bar.dataset.m='rec';bar.innerHTML=`<span class="rec-dot"></span><b class="rec-t"></b><canvas class="rec-wave" width="240" height="56" aria-hidden="true"></canvas><span class="rec-n">${esc(REC.title||'Beszélgetés')}${(()=>{const d=(S.deals||[]).find(x=>x.id===REC.did)||{};return d.contactName?` · <b>${esc(d.contactName)}</b>`:'';})()}</span><button type="button" class="btn small rec-pz" data-action="rec-pause"></button><button type="button" class="btn small rec-del" data-action="rec-discard" aria-label="Felvétel törlése">🗑 Törlés</button><button type="button" class="btn small primary" data-action="rec-stop">⏹ Befejezés</button>`;recWave();}
  bar.querySelector('.rec-dot').classList.toggle('p',REC.paused);bar.querySelector('.rec-t').textContent=recDur(recElapsed());bar.querySelector('.rec-pz').textContent=REC.paused?'▶ Folytatás':'⏸ Szünet';}
/* feldolgozás-jelző ugyanott, ahol a felvétel sávja volt: feltöltés után az átirat / összefoglaló állapotát mutatja, amíg kész nem lesz */
function recStatus(t){if(REC)return;let bar=document.getElementById('rec-bar');if(!t){if(bar&&bar.dataset.m==='st')bar.remove();document.body.classList.remove('rec-on');return;}
  if(!bar){bar=document.createElement('div');bar.id='rec-bar';bar.className='rec-bar';document.body.appendChild(bar);}document.body.classList.add('rec-on');
  if(bar.dataset.m!=='st'){bar.dataset.m='st';bar.innerHTML=`<span class="rec-spin" aria-hidden="true"></span><span class="rec-t"></span>`;}bar.querySelector('.rec-t').textContent=t;}
/* Hangszintmérő a hullámformához – saját hangkörnyezetben, külön a felvételtől (a felvételt sosem zavarja).
   iPad / iPhone Safari: a mikrofon megnyitása előtt létrehozott AudioContext csendet kaphat (a rendszer közben átvált felvételi módba),
   ezért a környezet a mikrofon után készül; ha „suspended” / „interrupted”, folyamatosan próbáljuk folytatni, és a következő érintés is elindítja. */
function recMeter(stream,rebuild){if(!REC||!stream)return;REC.mstream=stream;REC.flat=0;
  try{const old=REC.mctx;if(old&&old.state==='closed'){REC.mctx=null;}   /* újraépítéskor a (feloldott) hangkörnyezet marad, csak a forrás és a sávmásolat cserélődik */
    let ac=REC.mctx;if(!ac){ac=new (window.AudioContext||window.webkitAudioContext)();REC.mctx=ac;}
    /* iPad / iPhone: ha ugyanazt a mikrofonsávot a felvevő és a hangszintmérő is használja, a mérő gyakran csak csendet kap – a mérő a sáv másolatát figyeli (2026-12-10) */
    let ms=stream;try{if(recMobile()||rebuild){(REC.mclone||[]).forEach(t=>{try{t.stop();}catch(_){}});const cl=stream.getAudioTracks().map(t=>t.clone?t.clone():t);REC.mclone=cl.filter((t,i)=>t!==stream.getAudioTracks()[i]);if(cl.length)ms=new MediaStream(cl);}}catch(_){ms=stream;}
    const src=ac.createMediaStreamSource(ms),an=ac.createAnalyser();an.fftSize=1024;an.smoothingTimeConstant=0.6;src.connect(an);
    try{const g=ac.createGain();g.gain.value=0;an.connect(g);g.connect(ac.destination);}catch(e){}
    if(REC.msrc){try{REC.msrc.disconnect();}catch(e){}}REC.msrc=src;REC.an=an;
    const wake=()=>{try{if(REC&&REC.mctx===ac&&ac.state!=='running'&&ac.state!=='closed')ac.resume().catch(()=>{});}catch(e){}};
    ac.onstatechange=wake;wake();setTimeout(wake,300);setTimeout(wake,1200);
    if(!document.querySelector('#rec-bar .rec-wave')&&document.getElementById('rec-bar'))recBar();}catch(e){}}
/* élő hullámforma: a mikrofon (és a megosztott hang) hangereje oszlopokban, jobbról balra gördülve */
/* élő hangszint-sáv (újraépítve 2026-12-12): pontos (lebegőpontos) minták, a hangerő decibelben – így a halk iPad-mikrofon (visszhangszűrő és automatikus
   erősítés nélkül) is jól látszik, és nem függ a mikrofon érzékenységétől. −66 dB (csend) → alacsony, −26 dB-től teli oszlop (halk beszéd is látszik).
   Ha ~2,5 mp-ig teljesen néma (0) a jel, a mérőt újraépítjük (legfeljebb 3×) – iPaden a hangkörnyezet „megakadhat”. */
function recWave(){const cv=document.querySelector('#rec-bar .rec-wave');if(!cv||!REC||!REC.an||REC.up)return;const g=cv.getContext('2d');const hist=REC.wave=REC.wave||[];
  const W=cv.width,H=cv.height,bw=6,gap=3,n=Math.floor(W/(bw+gap));let buf=null,sm=0;
  (function f(){if(!REC||!cv.isConnected||REC.up)return;const an=REC.an;if(!an)return setTimeout(()=>requestAnimationFrame(f),200);
    if(!buf||buf.length!==an.fftSize)buf=new Float32Array(an.fftSize);let rms=0,pk=0;
    try{if(an.getFloatTimeDomainData){an.getFloatTimeDomainData(buf);}else{const b8=new Uint8Array(an.fftSize);an.getByteTimeDomainData(b8);for(let i=0;i<b8.length;i++)buf[i]=(b8[i]-128)/128;}}catch(e){}
    for(let i=0;i<buf.length;i++){const v=buf[i];rms+=v*v;const a=v<0?-v:v;if(a>pk)pk=a;}rms=Math.sqrt(rms/buf.length);
    if(!REC.paused&&pk===0){if(++REC.flat>=35&&(REC.mtry||0)<3){REC.flat=0;REC.mtry=(REC.mtry||0)+1;recMeter(REC.mstream,true);}}else REC.flat=0;
    const db=rms>0?20*Math.log10(rms):-100,raw=Math.pow(Math.max(0,Math.min(1,(db+66)/40)),0.8);   /* −66 dB (csend) → 0, −26 dB → teli oszlop; a halk beszéd is jól látszik (Ervin, 2026-12-12) */sm=raw>sm?raw:sm*0.75+raw*0.25;   /* gyors felfutás, lágyabb lecsengés */
    const lv=REC.paused?0:sm;hist.push(lv);while(hist.length>n)hist.shift();g.clearRect(0,0,W,H);
    for(let i=0;i<hist.length;i++){const h=Math.max(3,hist[i]*(H-4)),x=W-(hist.length-i)*(bw+gap);g.fillStyle=REC.paused?'rgba(255,255,255,.3)':'rgba(255,110,110,'+(0.45+hist[i]*0.55)+')';const y=(H-h)/2;if(g.roundRect){g.beginPath();g.roundRect(x,y,bw,h,3);g.fill();}else g.fillRect(x,y,bw,h);}
    setTimeout(()=>requestAnimationFrame(f),60);})();}
ACT['rec-pause']=()=>{if(!REC||!REC.mr)return;if(REC.paused){REC.mr.resume();REC.t0=Date.now();REC.paused=false;}else{REC.mr.pause();REC.acc+=Date.now()-REC.t0;REC.paused=true;}recBar();};
ACT['rec-stop']=()=>recStop();
/* másodlagos e-mail: csak a ＋ gombra jelenik meg (alapból nem foglal helyet) */
ACT['deal-em2-off']=()=>{const f=document.getElementById('dl-em2');if(!f)return;const i=f.querySelector('input');if(i){i.value='';i.dispatchEvent(new Event('input',{bubbles:true}));}f.hidden=true;const pb=document.querySelector('[data-action="deal-em2"]');if(pb)pb.hidden=false;};   /* a másodlagos e-mail eltüntetése (mentéskor törlődik) – Ervin, 2026-12-17 */
ACT['deal-em2']=b=>{const f=document.getElementById('dl-em2');if(!f)return;f.hidden=false;b.hidden=true;const i=f.querySelector('input');if(i)setTimeout(()=>i.focus(),30);};
/* Felvétel törlése (Ervin, 2026-12-12): félrenyomás ellen megerősítéssel; a felvétel nem kerül feltöltésre, a mikrofon felszabadul, a helyi másolat is törlődik */
ACT['rec-discard']=()=>{if(!REC||REC.up||REC.done)return;   /* NEM rec-del: az a mentett felvételek törlése */const len=recDur(recElapsed());
  confirmLayer('Felvétel törlése',`<p style="margin:0">Biztosan törlöd ezt a felvételt (${esc(len)})? <b>Nem lesz feltöltve, és nem állítható vissza.</b></p>`,'🗑 Igen, törlöm',()=>{recDiscard();const l=document.querySelector('#modalRoot .cf-layer');if(l)l.remove();});{const l=document.querySelector('#modalRoot .cf-layer');if(l)l.classList.add('cf-sm');}};
async function recDiscard(){if(!REC||REC.done)return;const r=REC;r.done=1;
  try{(r.mclone||[]).forEach(t=>{try{t.stop();}catch(_){}});clearInterval(r.tick);recWakeOff();if(r.onVis)document.removeEventListener('visibilitychange',r.onVis);}catch(e){}
  try{if(r.mr&&r.mr.state!=='inactive')r.mr.stop();}catch(e){}
  [r.mic,r.disp].forEach(x=>{try{if(x)x.getTracks().forEach(t=>t.stop());}catch(e){}});
  try{if(r.ctx)r.ctx.close();}catch(e){}try{if(r.mctx&&r.mctx!==r.ctx)r.mctx.close();}catch(e){}
  try{recHbStop(r.sid);}catch(e){}try{await recDbClear(r.sid);}catch(e){}
  if(REC===r){REC=null;recBar();}toast('🗑 A felvétel törölve.');}
/* Telefonon (iPhone) lezárt képernyőnél / másik appban a böngésző nem rögzít. Ezért: 1) amíg fut a felvétel, a képernyő ébren marad (Wake Lock);
   2) ha mégis megszakadt (lezárás, appváltás, bejövő hívás, a mikrofon elengedése), visszatéréskor szólunk, és nem rögzítünk tovább csendet. */
async function recWakeOn(){try{if(!REC||REC.done||document.visibilityState!=='visible'||!navigator.wakeLock)return;if(REC.wl&&!REC.wl.released)return;REC.wl=await navigator.wakeLock.request('screen');}catch(e){}}
function recWakeOff(){try{if(REC&&REC.wl){REC.wl.release();REC.wl=null;}}catch(e){}}
const recMobile=()=>/iPhone|iPad|iPod|Android/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
function recGuard(){if(!REC)return;recWakeOn();const tr=REC.mic&&REC.mic.getAudioTracks()[0];
  if(tr){tr.addEventListener('ended',()=>recBroken('A mikrofon leállt (pl. hívás jött, vagy a rendszer elvette a mikrofont).'));tr.addEventListener('mute',()=>{if(REC&&!REC.done)REC.mutedAt=Date.now();});tr.addEventListener('unmute',()=>{if(REC)REC.mutedAt=0;});}
  if(REC.mr)REC.mr.addEventListener('error',()=>recBroken('A felvétel hibával leállt.'));
  REC.onVis=()=>{if(!REC||REC.done)return;if(document.visibilityState==='hidden'){REC.hidAt=Date.now();return;}
    recWakeOn();const away=REC.hidAt?Math.round((Date.now()-REC.hidAt)/1000):0;REC.hidAt=0;const t=REC.mic&&REC.mic.getAudioTracks()[0];
    const dead=!t||t.readyState==='ended'||(REC.mr&&REC.mr.state==='inactive'),muted=!!(t&&t.muted)||!!REC.mutedAt;
    if(dead)recBroken('A felvétel megállt, amíg a képernyő ki volt kapcsolva / másik appban voltál.',away);
    else if((recMobile()&&away>=3)||muted)recBroken('Kb. '+recDur(away)+' ideig valószínűleg nem rögzült hang (a képernyő ki volt kapcsolva / másik appban voltál).',away,true);};
  document.addEventListener('visibilitychange',REC.onVis);}
function recBroken(why,away,canGo){if(!REC||REC.done||REC.brk)return;REC.brk=1;if(REC.mr&&REC.mr.state==='recording'&&!canGo){try{REC.mr.pause();REC.acc+=Date.now()-REC.t0;REC.paused=true;}catch(e){}}recBar();
  const L=document.querySelector('.cf-layer');if(L)L.remove();
  confirmLayer('⚠️ A felvétel megszakadt',`<div style="margin:0 16px"><p style="margin:0 0 8px">${esc(why)}</p><p class="hint" style="margin:0">Az eddig rögzített rész (${esc(recDur(recElapsed()))}) megvan.${canGo?' Folytathatod ugyanebben a felvételben, vagy befejezheted és feltöltheted.':' Fejezd be és töltsd fel – ha a beszélgetés folytatódik, indíts új rögzítést.'} Telefonon rögzítés közben ne kapcsold ki a képernyőt, és maradj az appban.</p></div>`,
    '⏹ Befejezés és feltöltés',(b,l)=>{l.remove();if(REC)REC.brk=0;recStop();});
  setTimeout(()=>{const lay=document.querySelector('.cf-layer');if(!lay)return;const c=lay.querySelector('.btn:not(.primary)');
    if(canGo){const go=document.createElement('button');go.type='button';go.className='btn';go.textContent='▶ Folytatás';go.onclick=()=>{lay.remove();if(REC){REC.brk=0;if(REC.paused&&REC.mr&&REC.mr.state==='paused'){REC.mr.resume();REC.t0=Date.now();REC.paused=false;}recBar();}};(c&&c.parentNode||lay.querySelector('.btns')||lay).insertBefore(go,c||null);if(c)c.hidden=true;}
    if(c&&!canGo){c.onclick=()=>{lay.remove();if(REC)REC.brk=0;};}},0);}
function recStop(){if(!REC||!REC.mr||REC.mr.state==='inactive')return;if(!REC.paused)REC.acc+=Date.now()-REC.t0;REC.paused=true;REC.dur=REC.acc/1000;try{REC.mr.stop();}catch(e){recFinish();}}
async function recFinish(){if(!REC||REC.done)return;REC.done=1;(REC.mclone||[]).forEach(t=>{try{t.stop();}catch(_){}});REC.mclone=[];clearInterval(REC.tick);recWakeOff();if(REC.onVis)document.removeEventListener('visibilitychange',REC.onVis);[REC.mic,REC.disp].forEach(s=>{if(s)s.getTracks().forEach(t=>t.stop());});try{if(REC.ctx)REC.ctx.close();}catch(e){}try{if(REC.mctx&&REC.mctx!==REC.ctx)REC.mctx.close();}catch(e){}
  const blob=new Blob(REC.chunks,{type:REC.mime.split(';')[0]});REC.up='Feltöltés előkészítése…';recBar();
  await recUpload({sid:REC.sid,did:REC.did,kind:REC.kind,title:REC.title,mime:REC.mime,dur:REC.dur||recElapsed()},blob);}
/* darab feltöltése XHR-rel; hálózati hibánál a szokásos úton próbálja.
   FIGYELEM: x.upload.onprogress-t NEM szabad beállítani – a feltöltés-figyelő a böngészőben (spec szerint, iPad/iPhone Safariban is) CORS-előkérést (OPTIONS) kényszerít,
   amit az Apps Script nem szolgál ki: a kérés elbukott, a tartalék út ment, a sáv pedig végig 0%-on állt (2026-12-08). A haladást ezért a darabok és
   a darabon belül a mért sebesség alapján becsült érték mutatja (legfeljebb a darab 95%-áig, a valódi befejezésig). */
const recBps=()=>Math.max(60000,Math.min(5e6,Number(S._recBps)||250000));   /* utoljára mért feltöltési sebesség (bájt/mp) */
function recXhr(name,arg,onProg){return new Promise((ok,no)=>{let x,tm=null;const body=JSON.stringify({fn:'rpc',args:[TOKEN,name,arg]}),t0=Date.now(),done=()=>{if(tm){clearInterval(tm);tm=null;}};
  try{x=new XMLHttpRequest();x.open('POST',API_URL);x.setRequestHeader('Content-Type','text/plain;charset=utf-8');}catch(e){call(name,arg).then(ok,no);return;}
  if(onProg){const est=1500+body.length/recBps()*1000;tm=setInterval(()=>onProg(Math.min(0.95,1-Math.exp(-(Date.now()-t0)/est))),250);}
  x.timeout=240000;
  x.onload=()=>{done();if(body.length>200000){const sec=(Date.now()-t0)/1000;if(sec>0.5)S._recBps=Math.round(body.length/Math.max(0.5,sec-1));}let j=null;try{j=JSON.parse(x.responseText);}catch(e){}if(!j){call(name,arg).then(ok,no);return;}if(!j.ok){no(new Error(j.error||'Ismeretlen hiba.'));return;}ok(j.data);};
  x.onerror=()=>{done();call(name,arg).then(ok,no);};x.ontimeout=()=>{done();no(new Error('A feltöltés túl sokáig tartott – próbáld újra.'));};
  x.send(body);});}
/* A felvétel feltöltése. Elsődleges út: közvetlenül a böngészőből a Google Drive-ba, a böngésző valós feltöltési százalékával (mint a videók mellékleteinél);
   ha ez nem indul vagy elbukik (hálózat / CORS), a darabolós út az appon át (2 MB-os darabok, a darabon belül becsült haladással). onPct(százalék, felirat). */
const recMB=n=>n>=1048576?(n/1048576).toFixed(1).replace('.',',')+' MB':Math.max(1,Math.round(n/1024))+' KB';
async function recSend(st,blob,onPct){const tot=blob.size,lab=(f,x)=>{const pc=Math.min(100,Math.round(f*100));onPct(pc,'Feltöltés… '+pc+'% · '+recMB(tot*Math.min(1,f))+' / '+recMB(tot)+(x||''));};
  if(st.direct&&typeof window.driveDirectPut==='function'){try{lab(0);const j=await window.driveDirectPut(st.direct,blob,f=>lab(Math.min(0.99,f)));
      onPct(100,'Feltöltés… 100% · mentés');return await call('recUpDone',{upId:st.upId,fileId:j.id});}
    catch(e){if(!e||!e.nd)throw e;console.warn('Közvetlen feltöltés nem sikerült, darabolós út –',e.message);}}
  else if(st.dErr)console.warn('Közvetlen feltöltés nem indult –',st.dErr);
  let off=0,res=null;lab(0);
  while(off<tot){const part=blob.slice(off,off+st.chunk),b64=await new Promise((ok,no)=>{const fr=new FileReader();fr.onload=()=>ok(String(fr.result).split(',')[1]||'');fr.onerror=()=>no(fr.error);fr.readAsDataURL(part);});
    const o0=off,pz=part.size,last=o0+pz>=tot;res=await recXhr('recUpChunk',{upId:st.upId,offset:off,b64},f=>lab(Math.min(0.99,(o0+f*pz)/tot)));
    off=res&&res.next!=null?res.next:off+pz;if(res&&res.done)break;lab(off/tot);if(last&&!(res&&res.done))break;}
  onPct(100,'Feltöltés… 100%');return res;}
async function recUpload(m,blob,bg){
  const setUp=t=>{if(!bg&&REC){REC.up=t;recBar();}};
  try{if(!blob.size)throw new Error('A felvétel üres.');
    const st=await call('recUpStart',{dealId:m.did,size:blob.size,mime:m.mime,kind:m.kind,dur:Math.round(m.dur||0),consent:true,origin:location.origin});
    setUp('Feltöltés… 0%');const res=await recSend(st,blob,(pc,t)=>setUp(t));
    await recDbClear(m.sid);recHbStop(m.sid);if(!bg)window.removeEventListener('beforeunload',recUnload);
    if(res&&res.deals)S.deals=res.deals;if(bg)toast('✓ Az előző rész feltöltve');else{REC=null;recBar();if(res&&res.ai&&res.rec)recStatus('✓ Feltöltve · átirat készül…');else toast('✓ A felvétel feltöltve');}
    recLoadIf(m.did);if(res&&res.ai&&res.rec)recRun(m.did,res.rec.id);}
  catch(e){recHbStop(m.sid);if(bg){toast('Az előző rész feltöltése nem sikerült ('+errText(e)+') – a rögzítés után felajánlom újra.',true);return;}window.removeEventListener('beforeunload',recUnload);REC=null;recBar();
    confirmLayer('⚠️ A felvétel feltöltése nem sikerült',`<div style="margin:0 16px"><p class="bad-txt" style="margin:0 0 8px">${esc(errText(e))}</p><p class="hint" style="margin:0">A felvétel a böngészőben megmaradt – próbáld újra most, vagy később (az app induláskor is felajánlja).</p></div>`,'Újrapróbálás',(b,l)=>{l.remove();recRetry(m.sid);});}}
function recLoadIf(did){const b=document.getElementById('rec-list');if(b&&b.dataset.did===did){delete b.dataset.loading;recLoad(did);}}
/* az átirat állapota százalékkal (Ervin, 2026-12-10): feltöltés a Geminibe → szakaszonkénti átirat → összefoglaló */
function recPctTxt(r){const segs=Number(r&&r.segs)||0,seg=Number(r&&r.seg)||0,sum=/összefoglal/.test(r&&r.st||'')||(segs&&seg>=segs);
  const pct=sum?95:segs?Math.round(8+Math.min(seg,segs)/segs*84):r&&r.gName?6:3;return (sum?'Összefoglaló készül…':'Átirat készül…')+' '+pct+'%'+(segs&&!sum?' ('+seg+'/'+segs+' szakasz)':'');}
/* Túl nagy felvétel tömörítése (2026-12-15): az Apps Script 50 MB-nál nagyobb fájlt nem tud beolvasni, az OpenAI 25 MB-ot fogad.
   A böngésző dekódolja a hangot (16 kHz, mono), és külön szálakon 32 kbit/s-os MP3-ba kódolja (~14 MB / óra) – beszédhez bőven elég. */
const REC_CMP_MIN=20*1024*1024,REC_BIG_UP=120*1024*1024;
async function recCompact(blob,onPct){const C=window.OfflineAudioContext||window.webkitOfflineAudioContext;
  if(!C||!window.Worker)throw new Error('ez a böngésző nem tud hangot tömöríteni');
  onPct(0,'Hang beolvasása…');const ab=await blob.arrayBuffer(),SR=16000;
  const buf=await new Promise((ok,no)=>{try{const p=new C(1,SR,SR).decodeAudioData(ab,ok,e=>no(e||new Error('dekódolás')));if(p&&p.then)p.then(ok,no);}catch(e){no(e);}})
    .catch(e=>{throw new Error('a böngésző nem tudja beolvasni ezt a hangfájlt'+(e&&e.message?' ('+e.message+')':''));});
  const ch=buf.numberOfChannels,cs=[];for(let c=0;c<ch;c++)cs.push(buf.getChannelData(c));
  const ratio=buf.sampleRate/SR,n=Math.floor(buf.length/ratio),pcm=new Int16Array(n);   /* a dekódolás már 16 kHz-re hoz; ha a böngésző mégsem, itt igazítjuk */
  for(let i=0;i<n;i++){const j=ratio===1?i:Math.min(buf.length-1,Math.round(i*ratio));let v=0;for(let c=0;c<ch;c++)v+=cs[c][j];v/=ch;pcm[i]=v<=-1?-32768:v>=1?32767:v*32767;}
  if(!n)throw new Error('a felvételben nincs hang');
  const W=Math.max(1,Math.min(4,(navigator.hardwareConcurrency||2)-1)),FR=576*100,per=Math.ceil(n/W/FR)*FR,parts=[],prog=new Array(W).fill(0);
  onPct(0,'Tömörítés…');
  await Promise.all([...Array(W)].map((_,k)=>new Promise((ok,no)=>{const a=k*per,b=Math.min(n,a+per);if(a>=b){parts[k]=new Uint8Array(0);return ok();}
    const w=new Worker('vendor/lamejs/mp3-worker.js'),sl=pcm.slice(a,b);
    w.onmessage=e=>{const m=e.data||{};if(m.p!=null){prog[k]=m.p*(b-a);onPct(Math.min(99,Math.round(prog.reduce((x,y)=>x+y,0)/n*100)),'Tömörítés…');return;}
      w.terminate();if(m.err)no(new Error(m.err));else{parts[k]=m.mp3;ok();}};
    w.onerror=e=>{w.terminate();no(new Error(e&&e.message||'a tömörítés nem sikerült'));};
    w.postMessage({pcm:sl,sr:SR,kbps:32},[sl.buffer]);})));
  onPct(100,'Tömörítés…');return {blob:new Blob(parts,{type:'audio/mpeg'}),dur:n/SR};}
/* a már feltöltött, túl nagy felvétel: letöltés (a visszahallgatás gyorsítótárát használja) → tömörítés → feltöltés ugyanahhoz a bejegyzéshez */
async function recCompactReplace(did,rid){
  const t0=setInterval(()=>{const P=REC_PROG[rid];recStatus('A felvétel betöltése a tömörítéshez… '+(P&&P.n?Math.round(P.d/P.n*100):0)+'%');},500);
  let src;try{const url=await recAudioLoad(did,rid);src=await (await fetch(url)).blob();}finally{clearInterval(t0);}
  const c=await recCompact(src,(pc,t)=>recStatus('🗜️ '+t+' '+pc+'%'));
  const st=await call('recUpStart',{dealId:did,size:c.blob.size,mime:'audio/mpeg',kind:'file',dur:Math.round(c.dur||0),consent:true,origin:location.origin,replaceId:rid});
  const res=await recSend(st,c.blob,(pc,t)=>recStatus('🗜️ Tömörített '+t.charAt(0).toLowerCase()+t.slice(1)));
  if(!(res&&res.done))throw new Error('a tömörített felvétel feltöltése nem fejeződött be');recLoadIf(did);}
/* átirat lépésenként (a háttér minden lépést külön kérésben végez) */
async function recRun(did,rid){if(S._recRun)return;S._recRun=rid;let last=null;
  try{let wait=null,cmp=0;recStatus('Átirat készül… 0%');for(let n=0;n<200;n++){const r=await call('recProcess',{dealId:did,id:rid});last=r.rec;recLoadIf(did);
    if(r.compact){if(cmp++)throw new Error((last&&last.err)||'a felvétel túl nagy');await recCompactReplace(did,rid);recStatus('Átirat készül…');continue;}if(r.more&&last)recStatus(recPctTxt(last));if(!r.more){if(r.deals)S.deals=r.deals;if(r.wait)wait=r.retryAt||'';break;}}
    if(wait!==null){toast('⏳ A Google Gemini most túlterhelt – az átiratot automatikusan folytatom'+(wait?' '+wait.slice(11)+' körül':'')+', nem kell semmit tenned.');}   /* átmeneti hiba: nem hiba, a háttér magától újrapróbálja */
    else if(last&&last.st==='kész'){recResult(did,last);}   /* az összefoglaló ablaka maga a jelzés – külön értesítés nem kell */}
  catch(e){toast('Az átirat most nem készült el: '+errText(e)+' – a „Átirat folytatása” gombbal később folytatható.',true);recLoadIf(did);}
  finally{S._recRun=null;recStatus('');}}
function recResult(did,r){const deal=(S.deals||[]).find(x=>x.id===did)||{};
  confirmLayer('✨ Beszélgetés összefoglalója',`<div style="margin:0 16px"><p class="hint" style="margin:0 0 8px"><b>${esc(deal.title||'')}</b> · ${esc(recDur(r.dur))}</p><div class="rec-res">${esc(r.summary||'').replace(/\n/g,'<br>')}</div>${r.needs?`<p style="margin:10px 0 0"><b>Az ügyfél igényei</b><br>${esc(r.needs).replace(/\n/g,'<br>')}</p>`:''}${r.next?`<p style="margin:10px 0 0"><b>Javasolt következő lépés:</b> ${esc(r.next)}${r.nextDate?' ('+esc(r.nextDate)+')':''}</p>`:''}${r.trUrl?`<p style="margin:10px 0 0"><a class="linkbtn" href="${esc(r.trUrl)}" target="_blank" rel="noopener">📄 Teljes, szó szerinti átirat</a></p>`:''}</div>`,
    r.next?'➜ Átveszem következő lépésnek':'Rendben',async(b,l)=>{l.remove();if(r.next)recApply(did,r.next,r.nextDate);});}
async function recApply(did,next,nd){next=String(next||'').trim();if(next.length>200)next=next.slice(0,199).replace(/\s+\S*$/,'')+'…';   /* a mező 200 karakteres – a gépi javaslatot rövidítjük, különben a mentés elutasítja */
  try{const r=await call('recApplyNext',{dealId:did,next,nextDate:nd||''});if(r.deals)S.deals=r.deals;
    /* nyitott lehetőség-ablaknál a mezők is frissülnek (különben a régi érték látszott, és mentéskor visszaírta) – 2026-12-10 */
    const f=$('mform'),ni=$('m-dNext'),di=$('m-dNextD');if(f&&ni){ni.value=next;ni.dispatchEvent(new Event('input',{bubbles:true}));if(di){const d=(S.deals||[]).find(x=>x.id===did);const v=nd||(d&&d.nextDate)||'';if(v){di.value=v;di.dispatchEvent(new Event('input',{bubbles:true}));di.dispatchEvent(new Event('change',{bubbles:true}));}}}
    toast('✓ Következő lépés: '+next);if(!f)render(true);}catch(e){handleErr(e);}}
/* visszahallgatás az appban: a Drive saját lejátszója a felvétel alatt (Ervin, 2026-12-10) */
const REC_AUD={};
/* saját lejátszó (Ervin, 2026-12-10): az iPad beépített vezérlőjén sötét háttéren nem látszott a sáv – vastag, jól fogható csúszka, idő, ±10 mp */
function recPlayer(box,url,dur0){const t=s=>{s=Math.max(0,Math.floor(s||0));return Math.floor(s/60)+':'+('0'+s%60).slice(-2);};
  box.innerHTML=`<div class="rp"><audio preload="auto" src="${url}"></audio><button type="button" class="rp-b rp-back" aria-label="Vissza 10 mp">↺10</button><button type="button" class="rp-b rp-pp" aria-label="Lejátszás">▶︎</button><button type="button" class="rp-b rp-fwd" aria-label="Előre 10 mp">10↻</button><span class="rp-t rp-cur">0:00</span><input type="range" class="rp-sl" min="0" max="1000" step="1" value="0" aria-label="Lejátszási pozíció"><span class="rp-t rp-dur">${t(dur0)}</span><button type="button" class="rp-b rp-spd" aria-label="Lejátszási sebesség">1×</button></div>`;
  const a=box.querySelector('audio'),pp=box.querySelector('.rp-pp'),sl=box.querySelector('.rp-sl'),cur=box.querySelector('.rp-cur'),du=box.querySelector('.rp-dur');let drag=false;
  const D=()=>isFinite(a.duration)&&a.duration>0?a.duration:dur0;
  const paint=()=>{const d=D();if(!drag&&d)sl.value=String(Math.round(a.currentTime/d*1000));cur.textContent=t(a.currentTime);if(d)du.textContent=t(d);sl.style.setProperty('--p',(sl.value/10)+'%');pp.textContent=a.paused?'▶︎':'❚❚';};
  pp.onclick=()=>{if(a.paused)a.play().catch(()=>{});else a.pause();};
  /* sebesség: 1× → 1,5× → 2× (Ervin, 2026-12-10); a választást megjegyzi */
  {const sp=box.querySelector('.rp-spd'),SP=[1,1.5,2];let v=1;try{v=Number(localStorage.getItem('lpm_rec_spd'))||1;}catch(_){}if(!SP.includes(v))v=1;
    const set=x=>{v=x;a.playbackRate=v;a.defaultPlaybackRate=v;try{a.preservesPitch=true;a.webkitPreservesPitch=true;}catch(_){}sp.textContent=String(v).replace('.',',')+'×';sp.classList.toggle('on',v!==1);try{localStorage.setItem('lpm_rec_spd',String(v));}catch(_){}};
    sp.onclick=()=>set(SP[(SP.indexOf(v)+1)%SP.length]);set(v);a.addEventListener('play',()=>{if(a.playbackRate!==v)a.playbackRate=v;});}
  box.querySelector('.rp-back').onclick=()=>{a.currentTime=Math.max(0,a.currentTime-10);paint();};
  box.querySelector('.rp-fwd').onclick=()=>{a.currentTime=Math.min(D()||a.currentTime+10,a.currentTime+10);paint();};
  sl.addEventListener('input',()=>{drag=true;const d=D();if(d)cur.textContent=t(sl.value/1000*d);sl.style.setProperty('--p',(sl.value/10)+'%');});
  sl.addEventListener('change',()=>{const d=D();if(d)a.currentTime=sl.value/1000*d;drag=false;paint();});
  ['timeupdate','play','pause','loadedmetadata','durationchange','ended'].forEach(e=>a.addEventListener(e,paint));a.play().catch(()=>{});paint();}   // rid → blob URL (egyszer töltjük le)
/* a hangfájl letöltése: darabokban, párhuzamosan; a kész fájlt a böngésző tárolja (Cache Storage), így legközelebb azonnal szól (2026-12-10) */
const REC_AUD_P={},REC_PROG={};
async function recAudioLoad(did,rid){if(REC_AUD[rid])return REC_AUD[rid];if(REC_AUD_P[rid])return REC_AUD_P[rid];
  return REC_AUD_P[rid]=(async()=>{const key='/__rec_audio/'+rid;let cache=null;try{cache=window.caches&&await caches.open('lpm-rec');}catch(_){}
    try{const hit=cache&&await cache.match(key);if(hit){const bl=await hit.blob();if(bl.size)return REC_AUD[rid]=URL.createObjectURL(bl);}}catch(_){}
    const dec=b64=>{const bin=atob(b64),u8=new Uint8Array(bin.length);for(let k=0;k<bin.length;k++)u8[k]=bin.charCodeAt(k);return u8;};
    const prog=()=>{const P=REC_PROG[rid];document.querySelectorAll(`.rec-pl-st[data-rid="${CSS.escape(rid)}"]`).forEach(x=>{x.textContent='⏳ A felvétel betöltése… '+(P&&P.n?Math.round(P.d/P.n*100):0)+'%';});};
    const r0=await call('recAudio',{dealId:did,id:rid,part:0}),n=r0.parts,parts=new Array(n);parts[0]=dec(r0.b64);REC_PROG[rid]={d:1,n};prog();
    let next=1;const worker=async()=>{while(next<n){const i=next++;const r=await call('recAudio',{dealId:did,id:rid,part:i});parts[i]=dec(r.b64);REC_PROG[rid].d++;prog();}};
    await Promise.all([worker(),worker(),worker()]);
    const blob=new Blob(parts,{type:r0.mime||'audio/mp4'});try{if(cache)await cache.put(key,new Response(blob,{headers:{'Content-Type':blob.type}}));}catch(_){}
    return REC_AUD[rid]=URL.createObjectURL(blob);})().catch(e=>{delete REC_AUD_P[rid];throw e;});}
/* előtöltés: a lehetőség megnyitásakor a két legutóbbi felvétel a háttérben letöltődik (kérésre) */
function recPrefetch(did,list){(list||[]).filter(r=>r.url&&!(r.size>150e6)).slice(0,2).forEach((r,i)=>setTimeout(()=>{recAudioLoad(did,r.id).catch(()=>{});},1500+i*800));}
ACT['rec-play']=b=>{const row=b.closest('.rec-a')||b.parentNode,ex=row.parentNode.querySelector('.rec-player');if(ex){const au=ex.querySelector('audio');if(au)au.pause();ex.remove();b.textContent='▶︎ Visszahallgatás';return;}
  const did=b.dataset.did,rid=b.dataset.rid;const P=REC_PROG[rid];row.insertAdjacentHTML('afterend',`<div class="rec-player"><div class="rec-pl-st" data-rid="${esc(rid)}">⏳ A felvétel betöltése…${P&&P.n?' '+Math.round(P.d/P.n*100)+'%':''}</div></div>`);const box=row.parentNode.querySelector('.rec-player');b.textContent='■ Lejátszó bezárása';
  recAudioLoad(did,rid).then(url=>{if(box.isConnected)recPlayer(box,url,Number(b.dataset.dur)||0);})
    .catch(e=>{if(box.isConnected)box.innerHTML=`<div class="rec-pl-st bad-txt">A felvétel most nem tölthető be: ${esc(errText(e))}. <a class="linkbtn" href="${esc(b.dataset.url)}" target="_blank" rel="noopener">↗ Megnyitás a Drive-ban</a></div>`;});};
ACT['rec-proc']=b=>recRun(b.dataset.did,b.dataset.rid);
ACT['rec-next']=b=>recApply(b.dataset.did,b.dataset.n,b.dataset.d);
ACT['rec-del']=b=>{const did=b.dataset.did,rid=b.dataset.rid;confirmLayer('Felvétel törlése','<p style="margin:0 16px">A hangfelvétel és az átirat a Drive kukájába kerül (30 napig visszaállítható). A jegyzetben lévő összefoglaló megmarad.</p>','Törlés',async(x,l)=>{l.remove();try{const r=await call('recDel',{dealId:did,id:rid});recFill(did,r.list||[]);toast('Felvétel törölve');}catch(e){handleErr(e);}});{const l=document.querySelector('#modalRoot .cf-layer');if(l)l.classList.add('cf-sm');}};
/* félbemaradt (fel nem töltött) felvétel: induláskor felajánljuk */
/* Több fül: a felvételt (és a feltöltését) végző fül 2 mp-enként jelzi, hogy él – a többi fül ezt nem ajánlja fel „félbemaradt” felvételként */
const REC_HB={};   /* felvételenként (egy új felvétel mellett az előző rész a háttérben töltődhet fel) */
const recHb=sid=>{try{localStorage.setItem('lpm_rec_hb_'+sid,String(Date.now()));}catch(e){}};
const recHbLive=sid=>{try{return Date.now()-Number(localStorage.getItem('lpm_rec_hb_'+sid)||0)<10000;}catch(e){return false;}};
function recHbStart(sid){recHbStop(sid);recHb(sid);REC_HB[sid]=setInterval(()=>recHb(sid),2000);}
window.addEventListener('pagehide',()=>{Object.keys(REC_HB).forEach(k=>{try{localStorage.removeItem('lpm_rec_hb_'+k);}catch(e){}});});   /* frissítéskor / bezáráskor a jelzés azonnal megszűnik – az új lap rögtön felajánlhatja */
function recHbStop(sid){if(!sid||!REC_HB[sid])return;clearInterval(REC_HB[sid]);delete REC_HB[sid];try{localStorage.removeItem('lpm_rec_hb_'+sid);}catch(e){}}
async function recRetry(sid){if(recHbLive(sid)&&!REC_HB[sid]){toast('Ezt a felvételt egy másik böngészőfül még rögzíti / tölti fel.',true);return;}const m=await recDbDo('m','readonly',st=>st.get(sid));if(!m){toast('A felvétel már nincs meg a böngészőben.',true);return;}const parts=await recDbChunks(sid);if(!parts.length){await recDbClear(sid);toast('A felvétel üres volt.',true);return;}
  REC={sid,did:m.did,kind:m.kind,title:m.title,up:'Feltöltés előkészítése…',done:1};recHbStart(sid);recBar();await recUpload({sid,did:m.did,kind:m.kind,title:m.title,mime:m.mime,dur:m.dur||Math.round(parts.length)},new Blob(parts,{type:String(m.mime||'audio/webm').split(';')[0]}));}
async function recOrphanCheck(again){try{if(!S.me||!(isAdmin()||isSales()))return;const L=await recDbDo('m','readonly',st=>st.getAll());if(!again&&(L||[]).some(x=>(!REC||x.sid!==REC.sid)&&recHbLive(x.sid)))setTimeout(()=>recOrphanCheck(true),11000);   /* ha egy másik fül jelzése még friss: 11 mp múlva újra megnézzük */
  if(document.querySelector('.cf-layer'))return;(L||[]).filter(x=>(!REC||x.sid!==REC.sid)&&!recHbLive(x.sid)).slice(0,1).forEach(m=>{
  const fresh=Date.now()-Number(m.last||m.start||0)<10*60000;   /* néhány perce még rögzített: valószínűleg frissítés / bezárás szakította meg */
  confirmLayer(fresh?'🎙️ A rögzítés megszakadt':'🎙️ Fel nem töltött felvétel',`<p style="margin:0 16px">${fresh?'Az oldal frissítése / bezárása megszakította a rögzítést':'Van egy félbemaradt beszélgetés-felvétel'} (${esc(m.title||'')}, ${esc(new Date(m.start).toLocaleString('hu-HU'))}). Az eddig rögzített rész megvan – feltöltöm most?${fresh?' Ha a beszélgetés még tart, a „Feltöltés és folytatás” egy új felvételt indít ugyanehhez a lehetőséghez.':''}</p>`,'Feltöltés',(b,l)=>{l.remove();recRetry(m.sid);});
  /* „Vissza” helyett „Törlés” (Ervin, 2026-12-12) – félrenyomás ellen megerősítéssel; a felvétel a készülékről is törlődik */
  setTimeout(()=>{const lay=document.querySelector('#modalRoot .cf-layer');const bk=lay&&lay.querySelector('[data-cf=back]');if(!bk)return;bk.textContent='🗑 Törlés';bk.classList.add('rec-orph-del');bk.removeAttribute('data-cf');
    bk.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();lay.remove();
      confirmLayer('Felvétel törlése',`<p style="margin:0">Biztosan törlöd ezt a fel nem töltött felvételt (${esc(m.title||'')}, ${esc(new Date(m.start).toLocaleString('hu-HU'))})? <b>Nem lesz feltöltve, és nem állítható vissza.</b></p>`,'🗑 Igen, törlöm',async(b2,l2)=>{l2.remove();try{recHbStop(m.sid);}catch(_){}await recDbClear(m.sid);toast('🗑 A felvétel törölve.');});
      {const l3=document.querySelector('#modalRoot .cf-layer');if(l3)l3.classList.add('cf-sm');}});},0);
  if(fresh&&m.did)setTimeout(()=>{const lay=document.querySelector('.cf-layer');if(!lay)return;const ok=lay.querySelector('[data-cf=ok]');if(!ok)return;const go=document.createElement('button');go.type='button';go.className='btn';go.textContent='🎙️ Feltöltés és folytatás';
    go.onclick=e=>{e.stopPropagation();lay.remove();const d=(S.deals||[]).find(x=>x.id===m.did)||{};let actx=null;try{actx=new (window.AudioContext||window.webkitAudioContext)();actx.resume&&actx.resume();}catch(_){}let dev='';try{dev=recMobile()?'':(localStorage.getItem('lpm_rec_mic')||'');}catch(_){}
      const up=async()=>{try{const parts=await recDbChunks(m.sid);if(!parts.length){await recDbClear(m.sid);return;}recHbStart(m.sid);await recUpload({sid:m.sid,did:m.did,kind:m.kind,title:m.title,mime:m.mime,dur:m.dur||Math.round(parts.length)},new Blob(parts,{type:String(m.mime||'audio/webm').split(';')[0]}),true);}catch(_){}};
      recBegin(m.did,m.kind||'mic',d.title||m.title||'',dev,actx).then(up);};   /* az új felvétel a kattintásra indul (mikrofon-engedély), az előző rész közben a háttérben feltöltődik */
    ok.parentNode.insertBefore(go,ok);},0);});}catch(e){}}
setTimeout(()=>recOrphanCheck(false),1500);

/* Beállítások: OpenAI-kulcs (elsődleges átirat + összefoglaló) – csak az ügyvezető */
function openaiPanel(){if(!isAdmin()||!S.openai)return '';const g=S.openai;
  return `<div class="panel dwd-panel"><div class="mp-head"><div class="grow"><h3>🎙️ Beszélgetés-átirat (OpenAI)</h3><p class="hint">${g.on?`Bekapcsolva – a rögzített beszélgetésekből az OpenAI készít szó szerinti átiratot és összefoglalót (kulcs: …${esc(g.tail)}). Díj: kb. 2 Ft / perc (nettó), az OpenAI-egyenlegből.`:'Kikapcsolva. A kulcsot a <a href="https://platform.openai.com/api-keys" target="_blank" rel="noopener">platform.openai.com → API keys</a> oldalon hozhatod létre („Create new secret key”), majd ide másold be. Az egyenleget a Billing oldalon töltheted fel.'}</p></div></div>
    <div class="dwd-body">${g.on?`<div class="btns"><button type="button" class="btn ghost small" data-action="oai-clear">Kikapcsolás</button></div>`:`<div class="btns"><input class="inp" id="oai-key" type="password" autocomplete="off" spellcheck="false" style="max-width:340px"><button type="button" class="btn primary small" data-action="oai-save">Mentés és ellenőrzés</button></div>`}</div></div>`;}
ACT['oai-save']=async b=>{const t=document.getElementById('oai-key'),v=t?t.value.trim():'';if(!v){toast('Másold be a kulcsot.',true);return;}b.disabled=true;try{S.openai=await call('openaiSet',{key:v});render(true);toast('✓ A kulcs működik – mostantól az OpenAI készíti az átiratot');}catch(e){handleErr(e);}finally{b.disabled=false;}};
ACT['oai-clear']=async()=>{try{S.openai=await call('openaiSet',{clear:true});render(true);toast('Kikapcsolva');}catch(e){handleErr(e);}};
/* Ügyfélportál hozzáférés az ügyfél adatlapján (2026-12-15): kik léphetnek be Google-lel az ugyfel.html-re (a cég projektjeinek kanbanja, csak olvasás) */
const PORTAL_URL='https://ugyfelportal.lumosmotion.hu';   /* saját cím (vercel.json: / → ugyfel.html) */
/* Google-fiók-e a cím (Ervin, 2026-12-15): a portálra csak Google-fiókkal lehet belépni – a lista minden címénél jelöljük (gkCheck: Gmail / a Google kezeli a domain levelezését) */
const PGK_T={gmail:['ok','✅ Google-fiók – be tud lépni'],workspace:['ok','✅ Google-fiók – be tud lépni'],other:['warn','⚠️ Nem Google-fiók – csak akkor tud belépni, ha ehhez a címhez Google-fiókot hozott létre'],nomail:['bad','⛔ ilyen cím nem létezik'],bad:['bad','⛔ hibás cím'],nouser:['bad','⛔ ilyen fiók nem létezik']};
function pgkScan(){document.querySelectorAll('[data-pgk]:not([data-done])').forEach(async el=>{el.dataset.done='1';el.textContent='Google-fiók? …';el.className='pgk pgk-wait';const k=await gkCheck(el.dataset.pgk),t=PGK_T[k];
  el.textContent=t?t[1]:'❔ nem eldönthető, hogy Google-fiók-e';el.className='pgk '+(t?'pgk-'+t[0]:'pgk-wait');});}
/* a lista később, aszinkron is bekerülhet az ablakba: figyeljük, és minden új címet ellenőrzünk */
try{new MutationObserver(()=>{if(document.querySelector('[data-pgk]:not([data-done])'))pgkScan();}).observe(document.documentElement,{childList:true,subtree:true});}catch(e){}
function portalHtml(name){setTimeout(pgkScan,0);const nm=String(name||'').trim().toLowerCase(),c=(S.clients||[]).find(x=>String(x.name||'').trim().toLowerCase()===nm);if(!c||!c.id)return '';
  let cur=[],inv={};try{const o=JSON.parse(c.portal||'{}')||{};cur=(o.emails||[]).map(x=>String(x).toLowerCase());inv=o.inv||{};}catch(e){cur=[];}
  const L=[];const add=(e,n,t)=>{e=String(e||'').trim();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)||L.some(x=>x.e.toLowerCase()===e.toLowerCase()))return;L.push({e,n:n||'',t:t||''});};
  add(c.contactEmail,c.contactName,'kapcsolattartó');add(c.repEmail,c.rep,'képviselő');add(c.billEmail,c.finName,'pénzügy');
  (S.projects||[]).filter(p=>String(p.client||'').trim().toLowerCase()===nm).forEach(p=>add(p.contactEmail,p.contactName,'projekt-kapcsolattartó'));
  cur.forEach(e=>add(e,'',''));
  return `<div class="cl-work portal-card" id="cl-portal" data-cid="${esc(c.id)}"><h4>🔑 Ügyfélportál <span class="muted">· ${cur.length?cur.length+' fő léphet be':'még senki nem léphet be'}</span></h4>
    <p class="hint" style="margin:0 0 8px">Akit kipipálsz, az a saját Google-fiókjával belép, és kanban-táblán látja a cég projektjeinek videóit (hol tart, mikor vár rájuk valami). A rájuk váró videókat ott is jóváhagyhatják. Díj, belső jegyzet, szakembernév nem látszik; a jóváhagyó e-mailek is maradnak.</p>
    <div class="cl-pick">${L.map(x=>`<label class="cl-opt"><input type="checkbox" name="portalTo" value="${esc(x.e)}"${cur.includes(x.e.toLowerCase())?' checked':''}> <span><b>${esc(x.n||x.e)}</b>${x.n?` <small>${esc(x.e)}</small>`:''}<span class="pgk" data-pgk="${esc(x.e)}"></span>${x.t?` <small class="muted">· ${esc(x.t)}</small>`:''}${inv[x.e.toLowerCase()]?` <small class="muted">· ✉️ meghívva ${esc(fmtDay(String(inv[x.e.toLowerCase()].at||'').slice(0,10)))}${inv[x.e.toLowerCase()].by?' ('+esc(inv[x.e.toLowerCase()].by)+')':''}</small>`:''}</span></label>`).join('')}</div>
    <div style="margin-top:8px"><input class="inp" id="portal-new" type="email" placeholder="Másik e-mail cím (Google-fiók)" style="max-width:280px"></div></div>`;}
/* a portál gombjai az ablak alsó sorában, a Vissza mellett (Ervin, 2026-12-15) */
function portalBtns(name){const nm=String(name||'').trim().toLowerCase();if(!(S.clients||[]).some(x=>x.id&&String(x.name||'').trim().toLowerCase()===nm))return '';
  return `<span class="portal-btns" title="Ügyfélportál"><span class="pb-l">🔑 Portál</span><button type="button" class="btn primary small" data-action="portal-save">Hozzáférés mentése</button><button type="button" class="btn ghost small" data-action="portal-invite">✉️ Meghívó kiküldése</button><button type="button" class="btn ghost small" data-action="portal-copy">📋 Portál linkje</button></span>`;}
ACT['portal-save']=async b=>{const box=$('cl-portal');if(!box)return;const cid=box.dataset.cid,em=[...box.querySelectorAll('[name=portalTo]:checked')].map(x=>x.value),nw=String(($('portal-new')||{}).value||'').trim();
  if(nw){if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nw)){toast('Érvénytelen e-mail cím.',true);return;}em.push(nw);}
  b.disabled=true;try{const r=await call('portalSet',{clientId:cid,emails:em});const i=(S.clients||[]).findIndex(x=>x.id===cid);if(i>=0)S.clients[i]=r.client;box.outerHTML=portalHtml(r.client.name);toast(r.emails.length?'✓ Mentve – '+r.emails.length+' fő léphet be az ügyfélportálra':'Senki nem léphet be az ügyfélportálra');}catch(e){handleErr(e);b.disabled=false;}};
/* meghívó: a kipipáltak hozzáférését előbb menti, aztán címzettenként külön levél a küldő saját címéről */
ACT['portal-invite']=b=>{const box=$('cl-portal');if(!box)return;const cid=box.dataset.cid,ch=[...box.querySelectorAll('[name=portalTo]:checked')],nw=String(($('portal-new')||{}).value||'').trim();
  const to=ch.map(x=>({e:x.value,n:((x.closest('label')||{}).querySelector&&x.closest('label').querySelector('b')||{}).textContent||''})).map(x=>({e:x.e,n:x.n===x.e?'':x.n}));if(nw){if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nw)){toast('Érvénytelen e-mail cím.',true);return;}to.push({e:nw,n:''});}
  if(!to.length){toast('Pipáld ki, kinek menjen meghívó.',true);return;}
  /* kiküldés előtt mindig a levél maga, szerkeszthetően (Ervin, 2026-12-15: „mindig mutasd az emailt”, „legyen szerkeszthető”) */
  const one=to.length===1,fill=(t,m)=>one?String(t).replace(/\{nev\}/g,(m.firsts||[])[0]||'').replace(/\{email\}/g,to[0].e):t;
  const send=async(subject,text)=>{b.disabled=true;try{await call('portalSet',{clientId:cid,emails:[...new Set(ch.map(x=>x.value).concat(nw?[nw]:[]))]});
      const r=await call('portalInvite',{clientId:cid,to,subject,text});try{txtMarkSent([$('m-pinvText')].filter(Boolean));}catch(_){}closeModal();const i=(S.clients||[]).findIndex(x=>x.id===cid);if(i>=0&&r.client)S.clients[i]=r.client;const nb=$('cl-portal');if(nb&&r.client)nb.outerHTML=portalHtml(r.client.name);
      toast(r.test?'🧪 Tesztüzem: a meghívó csak neked ment ki':'✉️ Meghívó elküldve: '+r.sent.join(', ')+(r.fail&&r.fail.length?' · nem ment ki: '+r.fail.join(', '):''),!!(r.fail&&r.fail.length));}catch(e){handleErr(e);}b.disabled=false;};
  (async()=>{let m;try{m=await call('portalInvite',{clientId:cid,to,preview:1,tpl:1});}catch(e){handleErr(e);return;}
    openModal('Meghívó kiküldése – ügyfélportál',`<div class="cl-prev-box"><div class="inv-h pe-head mail-head"><div><span>Feladó:</span> ${esc(m.from||'')}</div><div><span>Címzett:</span> ${to.map(x=>esc(x.n?x.n+' <'+x.e+'>':x.e)+`<span class="pgk" data-pgk="${esc(x.e)}"></span>`).join(', ')}${one?'':` <span class="muted">(címzettenként külön levél)</span>`}</div></div></div>
      ${m.test?'<p class="hint" style="margin:6px 0">🧪 Tesztüzem: valójában csak neked megy ki.</p>':''}
      <div class="field full"><label for="m-pinvSubj">Tárgy</label><input class="inp" id="m-pinvSubj" name="subject" maxlength="200" value="${esc(m.tpl.subject)}"></div>
      <div class="field full"><label for="m-pinvText">A levél <span class="muted">– így megy ki, kattints bele és írd át${one?'':'; {nev} helyére a címzett keresztneve, {email} helyére a címe kerül'}</span></label>
        <div class="q-mail sz-mail"><div class="q-mb"><textarea class="sz-mtext" id="m-pinvText" data-mail-rte name="text" rows="8" maxlength="4000">${esc(fill(m.tpl.text,m))}</textarea><div style="margin:14px 0 4px">${m.btn||''}</div><div class="sz-sig">${m.sig||''}</div></div></div></div>`,
      {submitLabel:one?'Meghívó kiküldése':`Meghívók kiküldése (${to.length})`,cancelLabel:'Vissza',noDraft:true,submit:async fd=>{const t=String(fd.get('text')||'').trim(),sj=String(fd.get('subject')||'').trim();if(!t){toast('Írd meg a levelet.',true);return;}if(!sj){toast('Add meg a tárgyat.',true);return;}await send(sj,t);}});setTimeout(pgkScan,0);})();};
ACT['portal-copy']=()=>{try{navigator.clipboard.writeText(PORTAL_URL);}catch(e){}toast('📋 A portál linkje a vágólapon: '+PORTAL_URL);};
/* Beállítások: könnyített ügyfél-előnézet indítása feltöltéskor (GitHub-kulcs) – csak az ügyvezető (2026-12-15) */
function pvGhPanel(){if(!isAdmin()||!S.pvgh)return '';const g=S.pvgh;
  return `<div class="panel dwd-panel"><div class="mp-head"><div class="grow"><h3>🎞️ Könnyített ügyfél-előnézet</h3><p class="hint">${g.on?`Bekapcsolva – amikor a vágó feltölti a videót, pár percen belül elkészül a kisebb, gyorsan betöltő előnézet (kulcs: …${esc(g.tail)}).${g.err?` <span class="red">⚠️ Utolsó indítás nem sikerült: ${esc(g.err.slice(0,140))}</span>`:g.last?` Utolsó indítás: ${esc(g.last.slice(0,40))}.`:''}`:'Feltöltéskor azonnal induljon az előnézet-készítő: hozz létre egy GitHub-kulcsot a <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">github.com → Fine-grained token</a> oldalon: Repository access → <b>Only select repositories</b> → lumos-motion-projekttervezo-app; Permissions → <b>Actions: Read and write</b>; lejárat: 1 év. Majd ide másold be. Kulcs nélkül óránként egyszer fut le.'}</p></div></div>
    <div class="dwd-body">${g.on?`<div class="btns"><button type="button" class="btn ghost small" data-action="pvgh-clear">Kulcs törlése</button></div>`:`<div class="btns"><input class="inp" id="pvgh-key" type="password" autocomplete="off" spellcheck="false" style="max-width:340px"><button type="button" class="btn primary small" data-action="pvgh-save">Mentés és ellenőrzés</button></div>`}</div></div>`;}
ACT['pvgh-save']=async b=>{const t=document.getElementById('pvgh-key'),v=t?t.value.trim():'';if(!v){toast('Másold be a kulcsot.',true);return;}b.disabled=true;try{S.pvgh=await call('pvGhSet',{key:v});render(true);toast('✓ A kulcs működik – mostantól feltöltéskor indul az előnézet-készítő');}catch(e){handleErr(e);}finally{b.disabled=false;}};
ACT['pvgh-clear']=()=>confirmModal('GitHub-kulcs törlése','Törlöd a kulcsot? Utána csak óránként egyszer készül előnézet.','Törlés',async()=>{try{S.pvgh=await call('pvGhSet',{clear:true});render(true);toast('Kulcs törölve');}catch(e){handleErr(e);}});
/* Beállítások: Gemini-kulcs (átirat + összefoglaló) – csak az ügyvezető */
function geminiPanel(){if(!isAdmin()||!S.gemini)return '';const g=S.gemini;
  return `<div class="panel dwd-panel"><div class="mp-head"><div class="grow"><h3>🎙️ Beszélgetés-átirat (Google Gemini)${S.openai&&S.openai.on?' <span class="muted" style="font-weight:400">– tartalék, az OpenAI az elsődleges</span>':''}</h3><p class="hint">${g.on?`Bekapcsolva – a rögzített beszélgetésekből szó szerinti átirat és összefoglaló készül (modell: ${esc(g.model)}, kulcs: …${esc(g.tail)}).`:'Kikapcsolva – a beszélgetések hangfelvétele elkészül, de átirat és összefoglaló nem. A kulcsot a <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">Google AI Studióban</a> hozhatod létre (Create API key), majd ide másold be.'}</p></div></div>
    <div class="dwd-body">${g.on?`<div class="btns"><button type="button" class="btn ghost small" data-action="gem-clear">Kikapcsolás</button></div>`:`<div class="btns"><input class="inp" id="gem-key" type="password" autocomplete="off" spellcheck="false" style="max-width:340px"><button type="button" class="btn primary small" data-action="gem-save">Mentés és ellenőrzés</button></div>`}</div></div>`;}
ACT['gem-save']=async b=>{const t=document.getElementById('gem-key'),v=t?t.value.trim():'';if(!v){toast('Másold be a kulcsot.',true);return;}b.disabled=true;try{S.gemini=await call('geminiSet',{key:v});render(true);toast('✓ A kulcs működik – mostantól készül az átirat');}catch(e){handleErr(e);}finally{b.disabled=false;}};
ACT['gem-clear']=async()=>{try{S.gemini=await call('geminiSet',{clear:true});render(true);toast('Kikapcsolva');}catch(e){handleErr(e);}};

/* Lehetőségből ügyfél (Ervin, 2026-11-28): a „Cég” mező mellett „+ Felvétel ügyfélként”, ha a cég még nincs az Ügyfelek között.
   A lehetőség ablaka félreteszi magát (változatlanul visszajön), az Új ügyfél ablak a lehetőség adataival (cégnév, kapcsolattartó, e-mail, telefon) töltődik ki;
   külföldi hívószámnál (pl. +32) a „Külföldi cég” is be van jelölve a megfelelő országgal. */
function dealClKnown(n){const k=String(n||'').trim().toLowerCase();return !k||(S.clients||[]).some(c=>String(c.name||'').trim().toLowerCase()===k);}
function dealMkClSync(){const f=$('mform'),b=f&&f.querySelector('.dl-mkcl'),i=$('m-dClient');if(b&&i)b.hidden=dealClKnown(i.value);}
document.addEventListener('input',e=>{if(e.target&&e.target.id==='m-dClient')dealMkClSync();});
document.addEventListener('focusout',e=>{if(e.target&&e.target.id==='m-dClient')setTimeout(dealMkClSync,250);});
ACT['deal-mk-client']=()=>{const f=$('mform');if(!f)return;const v=id=>{const e=$(id);return e?String(e.value||'').trim():'';};
  const name=v('m-dClient');if(name.length<2){toast('Előbb írd be a cég nevét.',true);return;}
  const prow=f.querySelector('.phone-row[data-ph="n:dCPhone"]'),ph=prow?{cc:prow.querySelector('.ph-cc').dataset.cc||'+36',html:prow.querySelector('.ph-cc').innerHTML,n:prow.querySelector('.ph-num').value.trim()}:null;
  const pre={contactName:v('m-dCName'),contactEmail:v('m-dCEmail')};
  if(!modalStash()){toast('Nem sikerült megnyitni az ügyfél ablakát.',true);return;}
  newClientModal(name,null,true);
  setTimeout(()=>{[['m-contactName',pre.contactName],['m-contactEmail',pre.contactEmail]].forEach(([id,x])=>{const e=$(id);if(e&&x&&!e.value)e.value=x;});
    const dst=document.querySelector('#mform .phone-row[data-ph="n:contactPhone"]');
    if(dst&&ph&&ph.n){const dc=dst.querySelector('.ph-cc');dc.dataset.cc=ph.cc;dc.innerHTML=ph.html;dst.querySelector('.ph-num').value=ph.n;try{phSync(dst,false);}catch(e){}}
    if(ph&&ph.n&&ph.cc!=='+36'){const iso=((typeof PH_CC!=='undefined'?PH_CC:[]).find(x=>x[2]===ph.cc)||[])[0];if(iso&&iso!=='HU')frnApply(true,iso);}
    window.MODAL_BEFORE_CLOSE=()=>()=>setTimeout(dealMkClSync,60);},0);};


/* Projekt a lehetőségből még az értékesítés alatt (Ervin, 2026-11-28): előfoglalásként jön létre (a lehetőséghez kötve, „előfoglalás” jelzéssel),
   az Új projekt ablak a lehetőség adataival töltődik ki; nyertesnél ugyanez a projekt válik élessé, elveszettnél felajánljuk a lemondást. */
ACT['deal-mk-proj']=b=>{const f=$('mform');if(!f||!isAdmin())return;const fd=new FormData(f),g=k=>String(fd.get(k)||'').trim();
  const days=g('dDateDays').split(',').filter(Boolean).sort(),first=g('dDate')||days[0]||'',last=days.length>1?days[days.length-1]:'';
  const did=b&&b.dataset&&b.dataset.id;
  const prow=f.querySelector('.phone-row[data-ph="n:dCPhone"]'),ph=prow?{cc:prow.querySelector('.ph-cc').dataset.cc||'+36',html:prow.querySelector('.ph-cc').innerHTML,n:prow.querySelector('.ph-num').value.trim()}:null;
  const P={name:g('dTitle'),client:g('dClient'),type:g('dType'),venue:fd.get('dKind')==='gen'?'':g('dVenue'),cName:g('dCName'),cEmail:g('dCEmail'),note:g('dNoteNew')};
  if(!did||!(S.deals||[]).some(x=>x.id===did)){toast('Előbb mentsd a lehetőséget.',true);return;}
  closeModal();newProjectModal(first||'');window._npDeal=did;
  setTimeout(()=>{const set=(id,v)=>{const e=$(id);if(e&&v)e.value=v;};   // esemény nélkül: ne nyíljon fel a HubSpot / címkereső
    set('m-name',P.name);set('m-venue',P.venue);set('m-contactName',P.cName);set('m-contactEmail',P.cEmail);
    if(P.client&&typeof mcSetClient==='function'){const ex=knownClients('').find(c=>c.company.toLowerCase()===P.client.toLowerCase());const q=$('m-clientQ');if(q)q.value=P.client;mcSetClient(ex||{isNew:true,company:P.client});}
    if(ph&&ph.n&&ph.cc!=='+36'&&$('m-foreign')&&typeof frnApply==='function'&&!$('m-foreign').checked&&!(S.clients||[]).some(c=>String(c.name||'').toLowerCase()===P.client.toLowerCase())){const iso=((typeof PH_CC!=='undefined'?PH_CC:[]).find(x=>x[2]===ph.cc)||[])[0];if(iso&&iso!=='HU')frnApply(true,iso);}
    {const t=$('m-eventType');if(t&&P.type&&[...t.options].some(o=>o.value===P.type)){t.value=P.type;t.dispatchEvent(new Event('change',{bubbles:true}));const ci=t.parentNode.querySelector('.cmb-in');if(ci)ci.value=P.type;}}
    if(last&&last>first){const b=document.querySelector('#mform [data-action="np-multi"]');if(b)b.click();setTimeout(()=>set('m-endDate',last),50);}
    const dst=document.querySelector('#mform .phone-row[data-ph="n:contactPhone"]');if(dst&&ph&&ph.n){const dc=dst.querySelector('.ph-cc');dc.dataset.cc=ph.cc;dc.innerHTML=ph.html;dst.querySelector('.ph-num').value=ph.n;try{phSync(dst,false);}catch(e){}}
    const h=document.querySelector('#mform .fields');if(h)h.insertAdjacentHTML('afterbegin','<div class="field full fw-note">🤝 <b>Előfoglalás a lehetőségből.</b> A projekt a lehetőséghez kötve jön létre, „előfoglalás” jelzéssel; ha a lehetőség nyert lesz, ez a projekt válik élessé.</div>');},0);};

/* Jegyzetek és HubSpot-tevékenységek teljes képernyőn (Ervin, 2026-11-28) – csak olvasható nézet; Esc / × bezárja, a lehetőség ablaka alatta változatlan marad */
ACT['dn-full']=()=>{const src=$('m-dNotes');if(!src)return;const t=String(($('m-dTitle')||{}).value||'').trim();
  const ov=document.createElement('div');ov.className='dn-full-ov';ov.setAttribute('role','dialog');ov.setAttribute('aria-modal','true');
  ov.innerHTML=`<div class="dn-full-box"><div class="dn-full-h"><b>📝 Jegyzetek és tevékenységek${t?' – '+esc(t):''}</b><button type="button" class="x" aria-label="Bezárás">×</button></div><div class="dn-full-b dnotes"></div></div>`;
  const b=ov.querySelector('.dn-full-b');b.innerHTML=src.innerHTML;b.querySelectorAll('[data-action]').forEach(x=>{if(/del/i.test(x.dataset.action))x.remove();else x.removeAttribute('data-action');});
  const close=()=>{ov.remove();document.removeEventListener('keydown',kd,true);};const kd=e=>{if(e.key==='Escape'){e.stopPropagation();e.preventDefault();close();}};
  ov.addEventListener('click',e=>{if(e.target===ov||e.target.closest('.dn-full-h .x'))close();});document.addEventListener('keydown',kd,true);document.body.appendChild(ov);ov.querySelector('.x').focus();};

/* felvétel közben bármely érintés / kattintás „felébreszti” a hangszintmérőt, ha a böngésző felfüggesztette (iOS / Safari csak felhasználói művelettel engedi) */
['pointerdown','touchend','keydown'].forEach(ev=>document.addEventListener(ev,()=>{try{if(REC&&!REC.done){[REC.mctx,REC.ctx].forEach(a=>{if(a&&a.state==='suspended')a.resume().catch(()=>{});});}}catch(e){}},{capture:true,passive:true}));
