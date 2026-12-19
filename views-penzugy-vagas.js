'use strict';
/* ===== Stáb és eszközök egy panelen: munkatársanként a nála lévő eszközök ===== */
function eqNote(e,it,p){
  if(!it)return '';const free=num(it.qty)-usedElsewhere(it.id,p)-(eqQty(p,it.id)-num(e.qty));   /* ugyanannál a munkatársnál két egy időben futó projektben: egy eszköz */
  if(num(e.qty)>free)return `<span class="bad-txt">Csak ${Math.max(0,free)} db szabad ezen a napon</span>`;
  if(it.condition&&it.condition!=='ok')return `<span class="warn-txt">${esc(CONDITIONS[it.condition])}</span>`;
  return '';   // kiválasztott eszköznél nem kell a kategória / tárolási hely sor
}
const CAT_ICON={'Kamera':'📷','Objektív':'🔭','Hang':'🎤','Fény':'💡','Drón':'🚁','Képkeverés / stream':'🎛️','GoPro / akciókamera':'🎥','Gimbal / állvány':'🎚️','Akku / powerbank / táp':'🔋','Adathordozó':'💾','Laptop / tablet / telefon':'💻','Monitor / nyomtató':'🖥️','Kocsi / szállítás':'🚐','Kábel':'🔌','Egyéb':'📦'};
const catLbl=c=>(CAT_ICON[c]||'📦')+' '+c;
function itemOptions(p,cid){
  return invCats().map(cat=>{const items=S.inventory.filter(i=>(i.category||'Egyéb')===cat&&i.condition!=='selejt').sort((a,b)=>a.name.localeCompare(b.name,'hu'));
    if(!items.length)return '';return `<optgroup label="${esc(catLbl(cat))}">${items.map(i=>{const un=eqUnassigned(p,i.id),free=num(i.qty)-usedElsewhere(i.id,p,cid)-eqQty(p,i.id);return `<option value="${esc(i.id)}"${free+un<=0?' disabled':''}>${esc(i.name)} — ${un?un+' itt, senkinél'+(free>0?' · ':''):''}${un&&free<=0?'':Math.max(0,free)+'/'+num(i.qty)+' szabad'}${i.condition&&i.condition!=='ok'?' ('+CONDITIONS[i.condition].toLowerCase()+')':''}${cid&&pr(p)?(()=>{const q=allProjects().find(q=>q.id!==p.id&&q.status!=='lemondva'&&clash(p,q)&&eqQtyBy(q,i.id,cid)>0);return q?' · nála van ekkor: '+esc(q.name):'';})():''}</option>`;}).join('')}</optgroup>`;}).join('');
}
/* elfogadott meghívó után a szakember eszközei zárolva (kártyánként „✏️ Módosítás”); mentéskor e-mailt kap a változásról */
const eqPersonLocked=(p,cid)=>{if(!cid||ro()||projLocked()||(S.crewEdit||{})[p.id]||(S.me&&!S.me.viewAs&&S.me.crewId===cid))return false;   /* a saját beosztásomnál nincs mit védeni – nem kell értesítő magamnak (Dávid, 2026-12-05) */const iv=(p.invites||{})[cid];return !!iv&&!iv.pre&&iv.st==='yes'&&!(S.eqPersonEdit||{})[p.id+'|'+cid];};
const eqPersonOpen=(p,cid)=>{if(!cid||ro()||projLocked())return false;const iv=(p.invites||{})[cid];return !!iv&&!iv.pre&&iv.st==='yes'&&!!(S.eqPersonEdit||{})[p.id+'|'+cid];};
/* a saját / bérelt és a raktári eszközök közös sorrendben (data-ord) – Ervin, 2026-12-04 */
function eqMerge(h){if(!h)return h;try{const t=document.createElement('div');t.innerHTML=h;const R=[...t.children];if(R.length<2)return h;R.sort((a,b)=>(Number(a.dataset.ord)||0)-(Number(b.dataset.ord)||0));return R.map(x=>x.outerHTML).join('');}catch(e){return h;}}
function eqRowsFor(p,key){const PL=eqPersonLocked(p,key);
  return (p.equipment||[]).map((e,i)=>({e,i})).filter(x=>(x.e.crewId||'')===key).map(({e,i})=>{const it=itemById(e.itemId);
    const dg=!ro()&&!projLocked()&&!eqLocked(p);   /* elfogadott meghívásnál is áthúzható – a két kártya módosítható lesz, mentéskor mindketten e-mailt kapnak */
    return `<div class="eqrow${dg?' eq-drag':''}" data-ord="${(p.equipment||[]).slice(0,i).filter(x=>(x.crewId||'')===key).length}"${dg?` draggable="true" data-eq-drag="${i}" title="Húzd egy másik munkatárs kártyájára az átadáshoz"`:''}><div class="who"><b>${dg?'<span class="eq-grip" aria-hidden="true">⠿</span>':''}${esc(it?it.name:'Törölt eszköz')}</b>${eqNote(e,it,p)}</div>
      <input class="inp qty" type="number" min="1" inputmode="numeric" data-eq-i="${i}" value="${num(e.qty)}" aria-label="Darabszám"${PL?' disabled':D()}>
      ${PL?'':`<button class="x w" type="button" data-action="eq-remove" data-i="${i}" aria-label="Eszköz eltávolítása">×</button>`}</div>`;}).join('');
}
function eqAddRow(p,key,opts){
  if(ro())return '';
  const sid='add-eq-item-'+(key||'common');
  return `<div class="eqadd eqdd"><button type="button" class="inp eqdd-btn" data-action="eqdd" data-for="${esc(sid)}" aria-haspopup="true">+ Eszköz hozzárendelése…</button><select class="inp" hidden id="${esc(sid)}" data-eq-auto="${esc(key)}" aria-label="Eszköz hozzáadása"><option value="">+ Eszköz hozzárendelése…</option>${opts}<optgroup label="➕ Más eszköz"><option value="__new">🆕 Új eszköz felvétele a leltárba…</option><option value="__own">🎒 Saját eszköz…</option><option value="__rent">🏷️ Bérelt eszköz…</option></optgroup></select></div>`;
}
/* ===== Pénzügyek: ügyvezető = projekt értéke + termelői díjak + fedezet; termelési vezető = csak termelői díjak; szakember = semmi.
   (A háttér is így szűr: a projekt értékét csak az ügyvezető, a díjakat a szakember egyáltalán nem kapja meg.) ===== */
const ftFmt=n=>String(Math.round(+n||0)).replace(/\B(?=(\d{3})+(?!\d))/g,'\u00a0')+'\u00a0Ft';
/* Bérelt eszközök (nem leltári): a díjtáblázatban a felelős ember „Eszközbérlés” oszlopába számítanak. */
const rentalsOf=(p,cid)=>(p.rentals||[]).filter(r=>(r.crewId||'')===(cid||''));
const rentalSum=(p,cid)=>rentalsOf(p,cid).reduce((s,r)=>s+num(r.price),0);
const rentOf=(p,f)=>f.crewId&&rentalsOf(p,f.crewId).some(r=>!r.own)?rentalSum(p,f.crewId):num(f.rent);
const feeSum=p=>(p.fees||[]).reduce((s,f)=>s+num(f.amount)-(f.crewId?penDeduct(p,f.crewId,f.amount):0)+rentOf(p,f),0)+rentalSum(p,'');   // jóváhagyott díjcsökkentéssel
const canSeeFees=()=>!!S.me&&(S.me.role==='admin'||S.me.role==='editor');
/* Termelői keret forintban: az ügyvezetőnél a beállításból (% a projekt értékéből vagy fix összeg), a termelési vezetőnél a háttér által kiszámolt összeg. */
/* Ügyvezetőnek: hiányzó büdzsé / termelői keret (nyitott projekteknél) */
function budgetMissing(p){if(!isAdmin()||!isOpen(p))return '';const m=[];if(p.projectValue==null||p.projectValue==='')m.push('büdzsé');if(budgetFt(p)==null&&!isFree(p))m.push('keret');return m.join(' és ');}
/* Nem fizetős projekt: a büdzsé 0 Ft (a „Nem fizetős” pipával állítható) */
/* Extra szolgáltatások: a szerződött érték (projectValue) felett; a végső érték = szerződött + extrák (a termelői keret a szerződöttből számol) */
const extrasRaw=p=>(p&&Array.isArray(p.extras)?p.extras:[]);   // minden sor, a szervezői jutalékkal együtt
/* tov / sajat: a szerződött értékből levont (nem számlázott) költségek – továbbszámlázott és saját költség (pl. tankolás) */
const extrasOf=p=>extrasRaw(p).filter(x=>x&&x.kind!=='org'&&!(x.kind==='tov'||x.kind==='sajat'));   // a számlán külön szereplő extrák (a szervezői jutalék nem; a továbbszámlázott költség a szerződött érték része)
/* Szervezői jutalék: rendezvényszervezőnek fizetett összeg; nem része a számlának, a termelői alapot csökkenti (a termelői % a levonás utáni összegből számolódik) */
const orgOf=p=>extrasRaw(p).find(x=>x&&x.kind==='org')||null;
const orgFee=p=>extrasRaw(p).filter(x=>x&&x.kind==='org').reduce((s,x)=>s+num(x.amount),0);
const prodBase=p=>p?salesBase(p):0;   // termelői alap = a „…után” mező: végső érték − szervezői jutalék − továbbszámlázott
const exSign=x=>x&&x.kind==='le'?-1:1;   // le = kedvezmény / jutalék (a végszámlából levonva)
const extrasPlus=p=>extrasOf(p).filter(x=>exSign(x)>0).reduce((s,x)=>s+num(x.amount),0);
const extrasMinus=p=>extrasOf(p).filter(x=>exSign(x)<0).reduce((s,x)=>s+num(x.amount),0);
const extrasSum=p=>extrasPlus(p)-extrasMinus(p);
const exBreak=p=>`szerződött ${ftFmt(num(p.projectValue))}${extrasPlus(p)?' + extra '+ftFmt(extrasPlus(p)):''}${extrasMinus(p)?' − kedvezmény '+ftFmt(extrasMinus(p)):''}`;
const projTotal=p=>num(p&&p.projectValue)+extrasSum(p);
const exTotTxt=p=>`Végső érték: <b>${ftFmt(projTotal(p))}</b> <span class="muted">(${exBreak(p)})</span>`;
const extrasMenu=p=>ro()||projLocked()?'':`<select class="inp ex-menu" data-ex-menu data-cmb="＋ Hozzáadás…" data-cmb-cls="ex-menu" aria-label="Hozzáadás az extrákhoz"><option value="">＋ Hozzáadás…</option><option value="plus">＋ Extra szolgáltatás</option><option value="le">− Kedvezmény / jutalék</option><option value="tov">＋ Továbbszámlázott költség (utazás, szállás, eszközbérlés…)</option><option value="sajat">⛽ Saját költség – a teljes összegből levonva (tankolás, parkolás…)</option>${isFree(p)?'':'<option value="free">🎁 Nem fizetős projekt</option>'}${refOn(p)?'':'<option value="ref">🤝 Ajánlói jutalék szakembernek</option>'}${extrasRaw(p).some(x=>x&&x.kind==='org')?'':'<option value="org">🎪 Szervezői jutalék</option>'}${isAdmin()&&!isFree(p)&&!((d=>d&&d.ownerId)(projDeal(p)))&&!(S.salesOn&&S.salesOn[p.id])?'<option value="sales">💼 Értékesítői jutalék</option>':''}</select>`;   // „＋ Hozzáadás…” menü (a büdzsé sorában)
/* Továbbszámlázott költség: a szervezői jutalékhoz hasonló mező a büdzsé sorában (a csatolmány az Új projekt ablakban tölthető fel) */
function tovFields(p){if(!isAdmin())return '';const dis=ro()||projLocked(),raw=extrasRaw(p);
  return raw.map((x,i)=>{if(!x||!(x.kind==='tov'||x.kind==='sajat'))return '';const sj=x.kind==='sajat';
    const file=x.fileUrl?` <a class="tov-file-l" href="${esc(x.fileUrl)}" target="_blank" rel="noopener" title="${esc(x.fileName||'Csatolmány')}">📎</a>`:'';
    return `<div class="field fin-org fin-tov"><label>${sj?'⛽ Saját költség':'🔁 Továbbszámlázott'}${file}${dis?'':` <button class="x w" type="button" data-action="extra-del" data-i="${i}" title="Tétel törlése" aria-label="Tétel törlése">✕</button>`}</label>
      <div class="org-line org-g"><input class="inp" data-extra-name="${i}" value="${esc(x.name||'')}" maxlength="200" aria-label="${sj?'Saját költség':'Továbbszámlázott költség'} megnevezése"${dis?' disabled':''}>
      <div class="money"><span class="ex-sign">−</span><input class="inp money-inp" data-extra-amt="${i}" data-money="big" inputmode="numeric" value="${esc(moneyFmt(x.amount||''))}" aria-label="${sj?'Saját költség':'Továbbszámlázott költség'} nettó összege (a szerződött értékből levonva)"${dis?' disabled':''}><span class="money-unit">Ft</span></div></div></div>`;}).join('');}
function extrasRows(p){const l=extrasRaw(p);return l.map((x,i)=>{if(x.kind==='org'||(x.kind==='tov'||x.kind==='sajat'))return '';const le=exSign(x)<0;return `<div class="ex-row${le?' ex-minus':''}"><input class="inp" data-extra-name="${i}" value="${esc(x.name||'')}" maxlength="200" aria-label="${le?'Kedvezmény / jutalék':'Extra szolgáltatás'} megnevezése"><div class="money"><span class="ex-sign">${le?'−':'+'}</span><input class="inp money-inp" data-extra-amt="${i}" data-money="big" inputmode="numeric" value="${esc(moneyFmt(x.amount||''))}" aria-label="Nettó összeg"><span class="money-unit">Ft</span></div><button class="trash" type="button" data-action="extra-del" data-i="${i}" aria-label="Törlés">🗑️</button>${x.kind==='tov'?'<span class="ex-tov" title="Az értékesítői jutalék alapjába nem számít bele">továbbszámlázott</span>':''}</div>`;}).join('');}   // extra / kedvezmény sorok: a Szerződés és a Termelés kártya közti „Extrák és kedvezmények” kártyán
function extrasHtml(p){if(!extrasOf(p).length&&!refOn(p))return '';   // alatta csak az ajánlói jutalék és a végső érték
  return `<div class="extras" id="proj-extras">
    ${refOption(p,true)}
    <div class="ex-foot">${extrasOf(p).length?`<span class="ex-tot" id="ex-total">${exTotTxt(p)}</span>`:''}</div></div>`;}
const isFree=p=>!!p&&p.projectValue!=null&&p.projectValue!==''&&num(p.projectValue)===0;
function budgetFt(p){
  if(!isAdmin())return p.budgetFt==null?null:num(p.budgetFt);
  const v=p.budgetVal;if(v===''||v==null||!p.budgetMode)return null;
  if(p.budgetMode==='pct'){if(p.projectValue==null||p.projectValue==='')return null;return Math.round(prodBase(p)*num(v)/100);}   // 0 Ft-os projektnél a keret is 0
  return num(v);
}
const pctFmt=x=>(Math.round(x*10)/10).toLocaleString('hu-HU')+'%';
function finPanelBody(p){
  const adm=isAdmin(),val=prodBase(p),k=budgetFt(p);
  const pctV=p.budgetMode==='pct'?(p.budgetVal===''||p.budgetVal==null?'':String(p.budgetVal).replace('.',',')):(k!=null&&val>0?pctInFmt(k/val*100):'');
  const ftV=k!=null?moneyFmt(k):'';
  if(!adm)return `<div class="fin-sum"></div>`;
  const free=isFree(p),org=!free&&orgOf(p),tov=!free&&extrasRaw(p).some(x=>x&&(x.kind==='tov'||x.kind==='sajat')),two=!!(org||tov);   // két sor csak szervezői jutaléknál / továbbszámlázott költségnél
  const valF=free?`<div class="field fin-val fin-free"><div class="free-card"><span class="free-ic">🎁</span><span class="free-t"><b>Nem fizetős projekt</b><small>0 Ft · nincs számlázás</small></span></div>${D()?'':'<button class="linkbtn free-undo" type="button" data-action="free-off">↩ Mégis fizetős</button>'}</div>`   // díjmentes projekt: tiszta jelölés üres beviteli mező helyett
    :`<div class="field fin-val${p.projectValue==null||p.projectValue===''?' missing req':''}"><label for="f-projectValue">Nettó szerződött érték</label><div class="money"><input class="inp money-inp" id="f-projectValue" type="text" data-money="big" data-fin="projectValue" inputmode="numeric" autocomplete="off" value="${esc(moneyFmt(p.projectValue))}"><span class="money-unit">Ft</span></div></div>`;
  const exR=free?'':extrasRows(p),exMn=ro()||projLocked()?'':extrasMenu(p);
  const exm=!exR&&!exMn?'':`<div class="fin-grp grp-ex"><div class="grp-h" title="A szerződött összegen felül / levonva, nettó; a végszámlára külön tételként kerülnek">➕ Extrák és kedvezmények</div><div class="grp-b">${exR}${exMn}</div></div>`;   // a Szerződés és a Termelés kártya között: a szerződött értéket módosítja
  const sc=salesCommFields(p),salesG=sc?`<div class="fin-grp grp-sales"><div class="grp-h">💼 Ki értékesítette?</div><div class="grp-b">${sc}</div></div>`:'';
  const prodG=`<div class="fin-grp grp-prod"><div class="grp-h">🎬 Termelés</div><div class="grp-b"><div class="field fin-eff"><label for="f-budgetPct">Hatékonyság</label>
          <div class="money"><input class="inp money-inp" id="f-budgetPct" type="text" data-fin="budgetPct" inputmode="decimal" autocomplete="off" value="${esc(pctV)}" aria-label="Keret a projekt értékének százalékában"><span class="money-unit">%</span></div></div>
        <div class="field fin-budget${budgetFt(p)==null&&!free?' missing req':''}"><label for="f-budgetFt">Termelői keret</label>
          <div class="money"><input class="inp money-inp" id="f-budgetFt" type="text" data-money="big" data-fin="budgetFt" inputmode="numeric" autocomplete="off" value="${esc(ftV)}" aria-label="Keret forintban"><span class="money-unit">Ft</span></div></div></div></div>`;
  const valG=`<div class="fin-grp grp-val"><div class="grp-h">💰 Szerződés</div><div class="grp-b">${valF}</div></div>`;   // a nettó érték is kártyán, mint a Termelés és az Értékesítés
  const dedG=two?`<div class="fin-grp grp-ded"><div class="grp-h">➖ Levonások</div><div class="grp-b">${org?orgOption(p):''}${tov?tovFields(p):''}</div></div>`:'',   /* szervezői jutalék és továbbszámlázott költség egy kártyán */
    netG=two?`<div class="fin-grp grp-net"><div class="grp-h">＝ Levonások után</div><div class="grp-b">${finNet(p)}</div></div>`:'';
  const rows=two?`<div class="fin-r">${valG}${exm}${dedG}<div class="fin-br" aria-hidden="true"></div>${netG}${salesG}${prodG}</div>`   /* 1. sor: Szerződés → Extrák → Levonások; 2. sor: Levonások után → (Értékesítés) → Termelés */:`<div class="fin-r">${valG}${exm}${salesG}${prodG}</div>`;
  return `<div class="fin-sum">${typeof priceLockBtn==='function'?priceLockBtn(p):''}<div class="fin-inputs fin-v2${two?' two':''}">${rows}</div>${free?(refOn(p)?`<div class="extras" id="proj-extras">${refOption(p,true)}</div>`:''):extrasHtml(p)}</div>`;
}
/* Oszlopszélességek: a fejléc szélén húzva állíthatók, böngészőnként megjegyezzük. */
const FIN_COLS_DEF=[52,250,220,170,250,150];
/* Az „Eszközbérlés (Ft)” oszlop nem jelenik meg (a bérelt eszközök a stábkártyán) – nem csak CSS-sel rejtjük, hanem ki is vesszük a táblázatból:
   Safari a rejtett oszlopnak is adott helyet, ezért az Eszköz neve oszlop mellett üres sáv maradt (tablet, 2026-12-10). */
function finDrop6(html){const t=document.createElement('template');t.innerHTML=html;t.content.querySelectorAll('table.fin-sheet').forEach(tb=>{tb.querySelectorAll('colgroup').forEach(cg=>{if(cg.children[5])cg.children[5].remove();});
  tb.querySelectorAll('tr').forEach(tr=>{let c=0;for(const td of [...tr.children]){const sp=td.colSpan||1;if(c<=5&&5<c+sp){if(sp>1)td.colSpan=sp-1;else td.remove();break;}c+=sp;}});});return t.innerHTML;}
function finCols(){let w=null;try{w=JSON.parse(localStorage.getItem('lpm_fin_cols5')||'null');}catch(e){}if(Array.isArray(w)&&w.length===FIN_COLS_DEF.length-1)w=w.concat(FIN_COLS_DEF.slice(-1));   /* húzáskor már csak 5 oszlop van */
  return Array.isArray(w)&&w.length===FIN_COLS_DEF.length?w:FIN_COLS_DEF.slice();}
/* A keretmaradék minden összesítőben előjeles: túlköltésnél negatív forintösszeg jelenik meg. */
const budgetRemainingFmt=left=>left==null?'':(left<0?'−':'')+(moneyFmt(Math.abs(left))||0);
/* Termelői keret és maradék a táblázat „Összesen” sora alatt, a Díj oszlopban (mint az Excelben). */
function keretRows(p){
  const k=budgetFt(p),sum=feeSum(p),left=k==null?null:k-sum,val=prodBase(p);
  const pct=isAdmin()&&k!=null?(p.budgetMode==='pct'?pctFmt(num(p.budgetVal)):val>0?pctInFmt(k/val*100):''):'';
  return `<tr class="keret-tr${left==null?'':left<0?' left-over':' left-ok'}"><td></td><td></td><td class="r tf-lbl fin-left-lbl">Maradt a keretből</td><td class="r fin-left ${left==null?'':left<0?'bad-txt':'ok-txt'}">${left==null?'':Math.round(left)===0?'<b class="perfekt">Pontos 🎯</b>':budgetRemainingFmt(left)}</td><td colspan="2"></td></tr>
        <tr class="keret-tr"><td></td><td></td><td class="r tf-lbl">Termelői keret</td><td class="r fin-keret-v">${k!=null?moneyFmt(k)+(pct?` <span class="muted">(${pct})</span>`:''):''}</td><td colspan="2"></td></tr>`;
}
/* Termelési vezető: a termelői keret, a díjak összege és a maradék fent, jól láthatóan; gépelés közben a refreshFinSums ugyanezzel cseréli. */
function keretTop(p){const k=budgetFt(p),sum=feeSum(p),left=k==null?null:k-sum;
  return `<div class="keret-top${left!=null&&left<0?' over':''}"><div class="kt-budget"><span>Termelői keret</span><b>${k!=null?moneyFmt(k)+' Ft':'nincs megadva'}</b></div><div class="kt-spent"><span>Díjak összesen</span><b>${moneyFmt(sum)||0} Ft</b></div>${left!=null?`<div class="kt-left"><span>Maradt a keretből</span><b class="${left<0?'bad-txt':''}">${budgetRemainingFmt(left)} Ft</b></div>`:''}</div>`;}
function totalCell(p){const amt=feeSum(p),val=prodBase(p);return (moneyFmt(amt)||0)+(isAdmin()&&val>0?` <span class="muted">(${pctFmt(feeSum(p)/val*100)})</span>`:'');}
function finAside(p){
  const sum=feeSum(p),val=prodBase(p),k=budgetFt(p),parts=[];
  if(sum)parts.push('díjak '+ftFmt(sum));
  if(k!=null)parts.push((sum>k?'⚠️ keret ':'keret ')+ftFmt(k));
  return parts.join(' · ')||'nincs kitöltve';
}
/* Pénzügyek: lenyíló táblázat (ügyvezető: érték, díjak, keret, fedezet; termelési vezető: díjak és keret Ft-ban). */
function financePanel(p,inner){
  if(!canSeeFees())return '';
  const cols=finCols();{   /* a szakember- és a díjoszlop mindig a tartalomhoz igazodik; a maradék hely a feladat és az eszköz oszlopé */
    const nms=(p.fees||[]).map(f=>(crewById(f.crewId)||{}).name||f.label||f.name||'').concat(['Szakember','Egyéb tétel neve']),nW=Math.max(...nms.map(x=>String(x).length));
    const fW=Math.max(8,...(p.fees||[]).map(f=>String(moneyFmt(num(f.amount))||'').length),String(moneyFmt(feeSum(p))||'').length+1);
    cols[1]=Math.min(280,Math.max(150,Math.round(nW*7.6+64)));cols[3]=Math.min(150,Math.max(96,Math.round(fW*8.4+26)));}
  const th=(t,i,cls)=>`<th${cls?` class="${cls}"`:''}>${t}${i<cols.length-1?`<span class="col-grip" data-col="${i}" title="Húzd az oszlop szélességéhez (dupla kattintás: alaphelyzet)"></span>`:''}</th>`;
  const fees=p.fees||[],adm=isAdmin();
  const tin=(i,k,v,ph,o={})=>`<input class="cell-in${o.money?' num':''}" type="text" id="fee-${i}-${esc(k)}" data-fee-i="${i}" data-fee-k="${k}"${o.money?' data-money="1" inputmode="numeric"':''}${o.list?` list="${o.list}"`:''} autocomplete="off" value="${o.money?(num(v)?esc(moneyFmt(v)):''):esc(v||'')}" placeholder="${ph}" aria-label="${ph}">`;
  const ro_=t=>`<div class="cell-ro">${t}</div>`;
  const gearOf=f=>f.crewId?(p.equipment||[]).filter(e=>e.crewId===f.crewId).map(e=>{const it=itemById(e.itemId);return it?(num(e.qty)>1?num(e.qty)+'× ':'')+it.name:'';}).filter(Boolean).concat(rentalsOf(p,f.crewId).map(r=>r.name+(r.own?' (saját)':' (bérelt)'))).join(', '):'';
  const nameCell=(f,i)=>{const fixed=f.kind==='fixed';return fixed&&/^egyeb/.test(f.key||'')?tin(i,'name',f.name,'Egyéb tétel neve'):!f.crewId&&!fixed?`<div class="cell-ro cell-flex"><span>${esc(f.name||'')}</span><button class="trash" type="button" data-action="fee-remove" data-i="${i}" title="Sor törlése" aria-label="Sor törlése">🗑️</button></div>`:f.crewId&&!fixed?`<div class="cell-ro cell-flex"><span>${esc(f.name||'')}</span></div>`:ro_(esc(f.name||''));};
  const rentCell=(f,i)=>f.kind==='fixed'?ro_(''):f.crewId&&rentalsOf(p,f.crewId).some(r=>!r.own)?ro_(`<span class="num-ro" title="A stábkártyán felvett bérelt eszközökből">${moneyFmt(rentalSum(p,f.crewId))}</span>`):tin(i,'rent',f.rent,'0',{money:1});
  const commonRow=()=>rentalsOf(p,'').length?`<tr class="fixed-row"><td class="n"></td><td><div class="cell-ro">Senkihez nem rendelt eszközök</div></td><td><div class="cell-ro">${esc(rentalsOf(p,'').map(r=>r.name).join(', '))}</div></td><td><div class="cell-ro"></div></td><td></td><td><div class="cell-ro"><span class="num-ro">${moneyFmt(rentalSum(p,''))}</span></div></td></tr>`:'';
  const nf=fees.filter(x=>x.kind!=='fixed').length,days=projDays(p);
  const head=`<colgroup>${cols.map((w,i)=>i===2||i===4?'<col>':`<col style="width:${w}px">`).join('')}</colgroup><thead><tr>${th('#',0,'n')}${th('Szakember',1)}${th('Termelői feladat',2)}${th('Díj (Ft)',3,'r')}${th('Eszköz neve',4)}${th('Eszközbérlés (Ft)',5,'r')}</tr></thead>`;
  const tbl=(body,foot,cls,noHead)=>finDrop6(`<div class="sheet-wrap${cls?' '+cls:''}"><table class="sheet fin-sheet" style="width:100%;min-width:${cols[0]+cols[1]+cols[3]+Math.max(170,cols[2]||0)+Math.max(170,cols[4]||0)}px">${noHead?`<colgroup>${cols.map((w,i)=>i===2||i===4?'<col>':`<col style="width:${w}px">`).join('')}</colgroup>`:head}<tbody>${body}</tbody>${foot||''}</table></div>`);
  const sumTbl=()=>`<div class="day-tbl-h">Összesítés</div>`+tbl('',foot,'sum-sheet',true);
  const foot=`<tfoot><tr><td></td><td></td><td class="r tf-lbl">Összesen</td><td class="r fin-amt">${totalCell(p)}</td><td></td><td class="r fin-rent">${moneyFmt(fees.reduce((s,f)=>s+rentOf(p,f),0)+rentalSum(p,''))||0}</td></tr>${keretRows(p)}</tfoot>`;
  const postRows=fees.map((f,i)=>({f,i})).filter(x=>x.f.kind!=='fixed'&&feePost(p,x.f.crewId));
  const hasCutter=(p.crew||[]).some(a=>a.role==='Vágó');   // a vágó a helyszíni stábban is lehet (pl. operatőr + vágó) – ilyenkor a díja a napi táblázatban van
  const splitRows=fees.map((f,i)=>({f,i})).filter(x=>isSplitCut(p,x.f));   // helyszínen is dolgozó vágó: a vágás külön sorban
  const postTbl=()=>{const all=postRows.length+splitRows.length;
    if(!all)return hasVideoPost(p)&&!hasCutter?`<div class="day-tbl-h">✂️ Utómunka</div>`+tbl(`<tr><td colspan="6" class="empty-row">Van megrendelt utómunka, de még nincs vágó beosztva – a stábnál a Beosztásban válaszd a „Vágó” szerepet.</td></tr>`,'','day-sheet'):'';
    const body=postRows.map((x,n)=>`<tr><td class="n">${n+1}</td><td>${nameCell(x.f,x.i)}</td><td>${ro_(esc(x.f.task||''))}</td><td>${tin(x.i,'amount',x.f.amount,'0',{money:1})}${penCellNote(p,x.f)}</td><td>${ro_(esc(gearOf(x.f)||''))}</td><td>${rentCell(x.f,x.i)}</td></tr>`)
      .concat(splitRows.map((x,n)=>`<tr><td class="n">${postRows.length+n+1}</td><td>${ro_(esc(x.f.name||((crewById(x.f.crewId)||{}).name)||''))}</td><td>${ro_('Vágás')}</td><td>${tin(x.i,'post',x.f.post,'0',{money:1})}</td><td>${ro_('')}</td><td>${ro_('')}</td></tr>`)).join('');
    return `<div class="day-tbl-h">✂️ Utómunka</div>`+tbl(body,`<tfoot><tr class="day-sub"><td></td><td></td><td></td><td class="r" data-post-sum="1">${moneyFmt(postSumOf(p))||0}</td><td colspan="2"></td></tr></tfoot>`,'day-sheet');};
  let tables='';
  if(days.length){   // több napos projekt: minden napnak saját táblázata, a végén az egyéb költségek és az összesítő
    const crewF=fees.map((f,i)=>({f,i})).filter(x=>x.f.kind!=='fixed'&&!feePost(p,x.f.crewId)).sort((a,b)=>(b.f.crewId===p.lead)-(a.f.crewId===p.lead)),SOx=x=>!!x.f.crewId&&feeSales(p,x.f.crewId);
    tables=days.map((dd,k)=>{const on=crewF.filter(x=>!x.f.crewId||SOx(x)?k===0:crewDaysOf(p,x.f.crewId).includes(dd));
      const firstDay=x=>!x.f.crewId||SOx(x)||crewDaysOf(p,x.f.crewId)[0]===dd;
      const daySum=daySumOf(p,dd);
      const body=on.map((x,n)=>`<tr><td class="n">${n+1}</td><td>${nameCell(x.f,x.i)}</td><td>${ro_(esc(x.f.task||(x.f.roles||[]).join(' + ')||''))}</td><td>${x.f.crewId&&!SOx(x)?tin(x.i,'day:'+dd,(x.f.dayAmounts||{})[dd],'0',{money:1}):tin(x.i,'amount',x.f.amount,'0',{money:1})}${x.f.crewId&&!SOx(x)?penCellNote(p,x.f,dd,firstDay(x)):''}</td><td>${ro_(esc(gearOf(x.f)||x.f.gear||''))}</td><td>${firstDay(x)?rentCell(x.f,x.i):ro_('')}</td></tr>`).join('')||`<tr><td colspan="6" class="empty-row">Erre a napra még nincs beosztva senki.</td></tr>`;
      return `<div class="day-tbl-h">${k+1}. nap – ${esc(dayLbl(dd))}</div>`+tbl(body,`<tfoot><tr class="day-sub"><td></td><td></td><td class="r tf-lbl">Napi összesen<small class="muted tf-sub">díjcsökkentés után</small></td><td class="r" data-day-sum="${dd}">${moneyFmt(daySum)||0}</td><td colspan="2"></td></tr></tfoot>`,'day-sheet');}).join('');
    const fixedRows=fees.map((f,i)=>({f,i})).filter(x=>x.f.kind==='fixed'&&x.f.key!=='ref').sort((a,b)=>(/^egyeb/.test(a.f.key||'')?1:0)-(/^egyeb/.test(b.f.key||'')?1:0)).map(x=>`<tr class="fixed-row"><td class="n"></td><td>${nameCell(x.f,x.i)}</td><td>${ro_('')}</td><td>${tin(x.i,'amount',x.f.amount,'0',{money:1})}</td><td>${ro_('')}</td><td>${ro_('')}</td></tr>`).join('');
    tables+=`<div class="day-tbl-h">Egyéb költségek</div>`+tbl(commonRow()+fixedRows,`<tfoot><tr class="day-sub"><td></td><td></td><td></td><td class="r" data-other-sum="1">${moneyFmt(otherSumOf(p))||0}</td><td colspan="2"></td></tr></tfoot>`,'day-sheet')+postTbl()+sumTbl();
  }else{
    if(true){const field=fees.map((f,i)=>({f,i})).filter(x=>x.f.kind!=='fixed'&&!feePost(p,x.f.crewId)).sort((a,b)=>(b.f.crewId===p.lead)-(a.f.crewId===p.lead));   // a projektvezető mindig elöl
      const fr=field.map((x,n)=>`<tr data-fee-row="${x.i}"><td class="n"><div class="mv-cell"><span>${n+1}</span>${field.length>1&&!ro()?`<span class="drag-h" data-drag-fee="${x.i}" title="Húzd a sorrend módosításához" aria-label="Sor áthelyezése">⠿</span>`:''}</div></td><td>${nameCell(x.f,x.i)}</td><td>${ro_(esc((t=>isSplitCut(p,x.f)?t.split(/\s*\+\s*/).filter(z=>z!=='Vágó').join(' + '):t)(x.f.task||(x.f.roles||[]).join(' + ')||'')))}</td><td>${(isSplitCut(p,x.f)?tin(x.i,'onsite',num(x.f.amount)-postAmt(x.f),'0',{money:1}):tin(x.i,'amount',x.f.amount,'0',{money:1}))}${x.f.crewId?penCellNote(p,x.f):''}</td><td>${ro_(esc(gearOf(x.f)||x.f.gear||''))}</td><td>${rentCell(x.f,x.i)}</td></tr>`).join('')||`<tr><td colspan="6" class="empty-row">Ha beosztasz valakit a stábba, automatikusan bekerül ide.</td></tr>`;
      const fixedRows=fees.map((f,i)=>({f,i})).filter(x=>x.f.kind==='fixed'&&x.f.key!=='ref').sort((a,b)=>(/^egyeb/.test(a.f.key||'')?1:0)-(/^egyeb/.test(b.f.key||'')?1:0)).map(x=>`<tr class="fixed-row"><td class="n"></td><td>${nameCell(x.f,x.i)}</td><td>${ro_('')}</td><td>${tin(x.i,'amount',x.f.amount,'0',{money:1})}</td><td>${ro_('')}</td><td>${ro_('')}</td></tr>`).join('');
      tables=(editOnly(p)?'':`<div class="day-tbl-h">📍 Helyszíni stáb</div>`+tbl(fr,field.length?`<tfoot><tr class="day-sub"><td></td><td></td><td></td><td class="r" data-field-sum="1">${moneyFmt(fieldSumOf(p))||0}</td><td></td><td class="r"><b>${moneyFmt(field.reduce((s,x)=>s+(x.f.crewId&&rentalsOf(p,x.f.crewId).some(r=>!r.own)?rentalSum(p,x.f.crewId):num(x.f.rent)),0))||0}</b></td></tr></tfoot>`:'','day-sheet')+`<div class="day-tbl-h">Egyéb költségek</div>`+tbl(commonRow()+fixedRows,`<tfoot><tr class="day-sub"><td></td><td></td><td></td><td class="r" data-other-sum="1">${moneyFmt(otherSumOf(p))||0}</td><td colspan="2"></td></tr></tfoot>`,'day-sheet'))+postTbl()+sumTbl();   // videóvágásnál nincs helyszíni stáb és egyéb költség
    }else{
    const rows=fees.map((f,i)=>{const fixed=f.kind==='fixed';if(fixed&&f.key==='ref')return '';   // az ajánlói jutalék a saját dobozában
      const sep=fixed&&(i===0||fees[i-1].kind!=='fixed'||fees[i-1].key==='ref'&&!fees.slice(0,i).some(x=>x.kind==='fixed'&&x.key!=='ref'))?`<tr class="sep-row"><td colspan="6">Egyéb költségek</td></tr>${commonRow()}`:'';
      return sep+`<tr class="${fixed?'fixed-row':''}"${fixed?'':` data-fee-row="${i}"`}><td class="n">${fixed?'':`<div class="mv-cell"><span>${i+1}</span>${nf>1&&!ro()?`<span class="drag-h" data-drag-fee="${i}" title="Húzd a sorrend módosításához" aria-label="Sor áthelyezése">⠿</span>`:''}</div>`}</td><td>${nameCell(f,i)}</td><td>${ro_(fixed?'':esc(f.task||(f.roles||[]).join(' + ')||''))}</td><td>${tin(i,'amount',f.amount,'0',{money:1})}${f.crewId?penCellNote(p,f):''}</td><td>${ro_(fixed?'':esc(gearOf(f)||f.gear||''))}</td><td>${rentCell(f,i)}</td></tr>`;}).join('');
    tables=tbl(rows||`<tr><td colspan="6" class="empty-row">Ha beosztasz valakit a stábba, automatikusan bekerül ide.</td></tr>`,foot);
    }
  }
  return `<div class="${inner?'fin-inline fin':'panel fin'}">
    <p class="hint fin-lock" style="margin:10px 0 8px">🔒 ${adm?'A projekt értékét és a százalékokat csak te látod. A termelési vezető a termelői díjakat és a keretet forintban látja, a szakemberek semmit.':'A szakemberek az alábbi táblázatot nem látják.'} Minden összeg nettó, ÁFA nélkül.</p>
    ${adm?'':keretTop(p)}
    <datalist id="fee-names">${S.crew.slice().sort((a,b)=>a.name.localeCompare(b.name,'hu')).map(c=>`<option value="${esc(c.name)}">`).join('')}</datalist>
    ${finPanelBody(p)}
    ${budgetRequestPanel(p)}
    ${tables}
    ${penPanel(p)}
  </div>`;
}
/* a saját díj a meghívásnál: csak a valódi szakember látja (a háttér neki küldi: myFee); „szakemberként nézve” (ügyvezetői nézetváltás) nem jelenik meg */
function myFeeOf(p){return p.myFee||null;}
function myFeePanel(p){
  const cid=S.me&&S.me.crewId,a=num(p.myFee.amount),pens=(p.penalties||[]).filter(x=>x.crewId===cid);
  if(!pens.length)return `<div class="panel my-fee-panel"><h3>💰 Díjad ezen a projekten <span class="muted" style="font-weight:600">· nettó</span></h3><div class="my-fee-amt">${ftFmt(a)} <span class="fee-net">nettó</span></div></div>`;
  const d=penDeduct(p,cid,a),dmg=penDamage(p,cid);
  return `<div class="panel my-fee-panel"><h3>💰 Díjad ezen a projekten <span class="muted" style="font-weight:600">· nettó</span></h3>
    <div class="kv"><span>Eredeti díj</span><b>${ftFmt(a)} nettó</b></div>${d?`<div class="kv"><span>Díjcsökkentés${pens.some(x=>x.day)?'':` (${penPct(p,cid)}%)`}</span><b class="bad-txt">−${ftFmt(d)}</b></div>`:''}
    <div class="kv"><span>Kifizetendő</span><b class="my-fee-amt">${ftFmt(a-d)} <span class="fee-net">nettó</span></b></div>${dmg?`<div class="kv"><span>Kártérítési követelés</span><b class="bad-txt">${ftFmt(dmg)}</b></div>`:''}
    ${pens.map(x=>{const k=PEN_KINDS[x.kind]||{};return `<div class="pen-row approved"><div class="pen-main"><b>${esc(k.label||'')}</b>${x.kind==='damage'?' · '+ftFmt(x.amount):' · '+num(x.pct)+'%'+(x.day?' a '+esc(dayLbl(x.day))+' napi díjból':'')} <span class="muted">(szerződés ${esc(k.ref||'')} pont)</span>
      ${x.caseText?`<div class="pen-case">${esc(x.caseText)}</div>`:''}<div class="pen-reason">${penRich(x.reason)}</div>${x.link?`<a class="linkbtn" href="${esc(x.link)}" target="_blank" rel="noopener">Bizonyíték ↗</a>`:''}
      ${x.objection?`<div class="pen-obj"><b>Kifogásod</b> (${esc(x.objection.at)}): ${esc(x.objection.text)}</div>`:`<button class="btn outline small" type="button" data-action="pen-object" data-pid="${esc(p.id)}" data-id="${esc(x.id)}" style="margin-top:8px">Kifogásolom</button>`}</div></div>`;}).join('')}</div>`;
}
function penCellNote(p,f,dd,first){   // dd: napi táblázat (több napos projekt) – a napra szabott levonás ott jelenik meg
  const all=penOf(p,f.crewId,'approved').filter(x=>x.kind!=='damage'),pend=penOf(p,f.crewId,'pending').length,dmg=penDamage(p,f.crewId),tot=num(f.amount);
  const tip=arr=>esc(arr.map(penTipText).join('\n\n'));
  const line=(arr,base,pre)=>{if(!arr.length)return '';const pc=Math.min(100,arr.reduce((s,x)=>s+num(x.pct),0)),d=Math.min(base,Math.round(base*pc/100));return `<span class="bad-txt pen-tip" data-tip="${tip(arr)}" tabindex="0">${pre||''}−${moneyFmt(d)||0} (${pc}%) → ${moneyFmt(base-d)||0}</span>`;};
  let h='';
  if(dd){h=line(all.filter(x=>x.day===dd),num((f.dayAmounts||{})[dd]))+(first?line(all.filter(x=>!x.day),tot,'teljes díjból: '):'');if(!first)return h?`<div class="pen-sub">${h}</div>`:'';}
  else if(all.some(x=>x.day)){const d=penDeduct(p,f.crewId,tot);h=d?`<span class="bad-txt pen-tip" data-tip="${tip(all)}" tabindex="0">−${moneyFmt(d)} → ${moneyFmt(tot-d)||0}</span>`:'';}
  else h=line(all,tot);
  if(!h&&!pend&&!dmg)return '';
  return `<div class="pen-sub">${h}${dmg?`<span class="bad-txt pen-tip" data-tip="${tip(penOf(p,f.crewId,'approved').filter(x=>x.kind==='damage'))}" tabindex="0">kártérítés: ${moneyFmt(dmg)}</span>`:''}${pend?`<span class="warn-txt pen-tip" data-tip="${tip(penOf(p,f.crewId,'pending'))}" tabindex="0">${pend} jóváhagyásra vár</span>`:''}</div>`;
}
/* A díjcsökkentés részletei a súgóban (a piros összeg fölé víve) */
function penTipText(x){const k=PEN_KINDS[x.kind]||{};
  return [`${k.label||'Díjcsökkentés'}${x.kind==='damage'?' · '+ftFmt(x.amount):' · '+num(x.pct)+'%'}${x.day?' · '+dayLbl(x.day)+' napi díjából':''}${k.ref?' (szerződés '+k.ref+' pont)':''}`,
    x.caseText?'Eset: '+x.caseText:'',x.reason?'Indoklás: '+penPlain(x.reason):'',`Kirótta: ${x.by||''}${x.at?' · '+x.at:''}${x.status==='approved'&&x.decidedBy&&x.decidedBy!==x.by?' · jóváhagyta: '+x.decidedBy:''}`].filter(Boolean).join('\n');}
/* Díjcsökkentések listája a pénzügyi panel alján (vezetőknek) */
/* Ügyvezető: a levonás áthelyezhető másik napra (több napos projektnél). */
function penDaySelect(p,x){
  if(x.kind==='damage'||!(S.capabilities&&S.capabilities.penaltyDay)||projDays(p).length<2||isPostOnly(p,x.crewId))return '';
  const days=crewDaysOf(p,x.crewId);if(days.length<2&&!x.day)return '';
  return `<select class="inp pen-day" data-pen-day="${esc(x.id)}" aria-label="Melyik napi díjból" title="Melyik napi díjból vonjuk le">${days.map(d=>`<option value="${d}"${x.day===d?' selected':''}>${esc(dayLbl(d))}</option>`).join('')}<option value=""${x.day?'':' selected'}>Teljes díj</option></select>`;
}
function penPanel(p){
  const list=(p.penalties||[]).slice().sort((a,b)=>String(b.at).localeCompare(String(a.at)));if(!list.length)return '';
  return `<div class="pen-panel"><h4 class="sub-h">🚨 Díjcsökkentések</h4>${list.map(x=>{const k=PEN_KINDS[x.kind]||{},c=crewById(x.crewId),amt=penAmt(p,x);
    const pill=x.status==='approved'?'<span class="statuspill p-bad">Jóváhagyva</span>':x.status==='rejected'?'<span class="statuspill">Elutasítva</span>':'<span class="statuspill p-warn">Jóváhagyásra vár</span>';
    return `<div class="pen-row ${x.status}"><div class="pen-main"><b>${esc(c?c.name:(S.crewNames||{})[x.crewId]||'Munkatárs')}</b> · ${esc(k.label||'')}${x.kind==='damage'?'':` <b>${num(x.pct)}%</b>`}${x.day?' · '+esc(dayLbl(x.day))+' napi díjából':''} · ${x.kind==='damage'?'kártérítés':'levonás'}: <b>${ftFmt(amt)}</b> ${pill}
      ${x.caseText?`<div class="pen-case">${esc(x.caseText)}</div>`:''}<div class="pen-reason">${penRich(x.reason)}</div>
      ${x.link?`<a class="linkbtn" href="${esc(x.link)}" target="_blank" rel="noopener">Bizonyíték ↗</a>`:''}
      <div class="ser">Kirótta: ${esc(x.by)} · ${esc(x.at)}${x.decidedAt&&x.status!=='pending'?` · ${x.status==='approved'?'jóváhagyta':'elutasította'}: ${esc(x.decidedBy)}${x.decisionNote?' – '+esc(x.decisionNote):''}`:''}</div>
      ${x.objection?`<div class="pen-obj"><b>Kifogás</b> (${esc(x.objection.at)}): ${esc(x.objection.text)}</div>`:''}</div>
      ${isAdmin()?`<div class="pen-act">${x.status==='pending'?`<button class="btn primary small" type="button" data-action="pen-approve" data-id="${esc(x.id)}">Jóváhagyás</button><button class="btn outline small" type="button" data-action="pen-reject" data-id="${esc(x.id)}">Elutasítás</button>`:''}${penDaySelect(p,x)}<button class="trash" type="button" data-action="pen-del" data-id="${esc(x.id)}" title="Törlés" aria-label="Törlés">🗑️</button></div>`:''}</div>`;}).join('')}</div>`;
}
/* Csapat véglegesítése doboz a stáb alatt */
/* Szervezői jutalék: a rendezvényszervezőnek (ügyfél a listából) fizetett összeg; csak az ügyvezető látja */
function orgOption(p){if(!isAdmin())return '';const dis=ro()||projLocked(),raw=extrasRaw(p),i=raw.findIndex(x=>x&&x.kind==='org'),x=i>=0?raw[i]:null;
  if(!x)return '';   // a „＋ Hozzáadás…” menüből kapcsolható be; a szerződött érték alatt jelenik meg
  const opts=(S.clients||[]).slice().sort((a,b)=>String(a.name||'').localeCompare(String(b.name||''),'hu')).map(c=>`<option value="${esc(c.id)}"${c.id===x.clientId?' selected':''}>${esc(c.name||'')}</option>`).join('');
  return `<div class="field fin-org"><label>🎪 Szervezői jutalék${dis?'':` <button class="x w" type="button" data-action="extra-del" data-i="${i}" title="Szervezői jutalék törlése" aria-label="Szervezői jutalék törlése">✕</button>`}</label>
    <div class="org-line org-g"><select class="inp" id="org-sel" data-cmb="Szervező (kezdj el gépelni)…"${dis?' disabled':''}><option value="">Szervező…</option>${opts}${dis?'':'<option value="__new" data-keep="1">＋ Új ügyfél felvétele…</option>'}</select>
    <div class="money"><span class="ex-sign">−</span><input class="inp money-inp" data-extra-amt="${i}" data-money="big" inputmode="numeric" value="${esc(moneyFmt(x.amount||''))}" aria-label="Szervezői jutalék nettó összege"${dis?' disabled':''}><span class="money-unit">Ft</span></div></div></div>`;}
function finNet(p){if(!isAdmin())return '';const of=orgOf(p),tvs=extrasRaw(p).filter(x=>x&&(x.kind==='tov'||x.kind==='sajat'));if(!of&&!tvs.length)return '';
  const names=(of?['szervezői jutalék']:[]).concat(tvs.map(x=>String(x.name||'').trim()||(x.kind==='sajat'?'saját költség':'továbbszámlázott költség'))),lbl=(names.length>2?names.slice(0,-1).join(', ')+' és '+names[names.length-1]:names.join(' és '))+' után';
  const L=lbl.charAt(0).toUpperCase()+lbl.slice(1),tip='Végső érték − szervezői jutalék − továbbszámlázott költség (nettó). Ebből számolódik az értékesítői jutalék.';
  return `<div class="field fin-net"><label title="${esc(tip)}">${esc(L)}</label><div class="money"><input class="inp money-inp" type="text" value="${esc(moneyFmt(salesBase(p)))}" readonly tabindex="-1" aria-label="${esc(L)}"><span class="money-unit">Ft</span></div></div>`;}
/* Értékesítői jutalék: a projekthez tartozó szerződött lehetőség (Értékesítés fül) értékesítője és várható jutaléka */
const projDeal=p=>(S.deals||[]).find(d=>d.projectId===p.id&&d.stage==='nyert')||null;
/* Ár-lakat (Ervin, 2026-12-12: „ha lakatolva van, akkor ne lehessen módosítani az árakat”): szerződött (nyert) projektnél a pénzügyi rész –
   szerződött érték, extrák, levonások, értékesítő és jutalék, termelői keret, díjak és költségek – zárolva. Ugyanaz a fejléc-lakat oldja fel és zárja vissza,
   mint a stábot és a feladatokat (rejtett szakasz-lakat: sec-lock, amit a fejléc-lakat összegyűjt). Feloldás az adott projektre, amíg vissza nem zárod. */
const priceLockOn=p=>!!p&&!!p.id&&!!projDeal(p)&&!(S.priceEdit||{})[p.id];
const priceLocked=()=>!!(S.tab==='projektek'&&S.draft&&!ro()&&!projLocked()&&priceLockOn(S.draft));
const priceLockBtn=p=>ro()||projLocked()||!p||!projDeal(p)?'':priceLockOn(p)
  ?`<button class="lock-badge sec-lock" type="button" data-action="price-lock-open" aria-label="Árak zárolva" data-tip="Szerződött projekt – az árak zárolva. Kattints a módosításhoz.">${LOCK_SVG}</button>`
  :`<button class="lock-badge sec-lock open" type="button" data-action="price-lock-close" aria-label="Árak visszazárása" data-tip="Az árak szerkeszthetők – kattints a visszazáráshoz.">${UNLOCK_SVG}</button>`;
/* a zárolt pénzügyi mezők: csak olvashatók, a legördülők és gombok tiltva; kattintásra jelzés, hogyan oldható fel */
function priceLockApply(root){if(!priceLocked())return;
  const els=[...root.querySelectorAll('.fin-sum input,.fin-sum select,.fin-sum textarea,.fin-sum button:not(.sec-lock),input[data-fee-k="amount"],input[data-fee-k="rent"],[data-action="fee-remove"],[data-action="fee-add"],[data-action^="free-"]')];
  els.forEach(i=>{if(i.tagName==='INPUT'||i.tagName==='TEXTAREA'){i.readOnly=true;i.classList.add('lk-ro','price-lk');i.setAttribute('aria-readonly','true');}else{i.disabled=true;i.classList.add('price-lk');}});
  root.querySelectorAll('.fin-sum').forEach(x=>x.classList.add('price-lk-box'));}
document.addEventListener('pointerdown',e=>{const t=e.target&&e.target.closest&&e.target.closest('.price-lk-box,.price-lk');if(!t||!priceLocked())return;
  const now=Date.now();if(now-(window._pLkT||0)<2500)return;window._pLkT=now;toast('🔒 Az árak zárolva (szerződött projekt) – a projekt neve melletti lakattal oldhatod fel.');},true);
const salesOn=p=>!!projDeal(p)||!!(S.salesOn||{})[p.id];
const salesBase=p=>Math.max(0,projTotal(p)-orgFee(p)-extrasRaw(p).filter(e=>e&&(e.kind==='tov'||e.kind==='sajat')).reduce((s,e)=>s+num(e.amount),0));   // jutalékalap: a szervezői jutalék és a továbbszámlázott költség után   // jutalékalap: a továbbszámlázott költség nélkül
function salesCommEst(p,d){if(!d)return null;const base=salesBase(p),man=String(d.commManual==null?'':d.commManual).trim();
  if(/^ft:/.test(man)){const a=num(man.slice(3));return {amt:a,pct:base>0?Math.round(a/base*10000)/100:0,base,manual:true};}   // kézzel megadott összeg
  if(man!==''&&!isNaN(Number(man)))return {amt:Math.round(base*Number(man)/100),pct:Number(man),base,manual:true};
  const sp=(S.salesPeople||[]).find(x=>x.userId===d.ownerId);if(!sp)return num(d.commAmt)?{amt:num(d.commAmt),pct:d.commPct,base}:null;
  const pct=base>=num(sp.commLimit)?num(sp.commHigh):num(sp.commLow);return {amt:Math.round(base*pct/100),pct,base};}
function salesPpl(){const nmK=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();
  return (S.salesPeople||[]).filter((x,i,a)=>a.findIndex(y=>nmK(y.name)===nmK(x.name))===i).concat((S.crew||[]).filter(c=>(c.roles||[]).includes('Értékesítő')&&!(S.salesPeople||[]).some(x=>x.crewId===c.id||nmK(x.name)===nmK(c.name))).map(c=>({userId:'crew:'+c.id,name:c.name,crewId:c.id}))).filter((x,i,a)=>a.findIndex(y=>nmK(y.name)===nmK(x.name))===i).sort((a,b)=>String(a.name).localeCompare(String(b.name),'hu'));}
function salesCommFields(p){
  if(!isAdmin()||isFree(p))return '';
  const d=projDeal(p),assigned=!!(d&&d.ownerId),disabled=ro()||projLocked(),dis=disabled?' disabled':'',
    shown=assigned||(typeof S!=='undefined'&&S.salesOn&&S.salesOn[p.id]);   /* ha a lehetőségből jött (van értékesítője), magától megjelenik a beállított %-kal; különben az Extrák menüből adható hozzá */
  if(!shown)return '';
  const
    ppl=salesPpl(),nmK=x=>String(x||'').toLocaleLowerCase('hu').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim(),
    me0=typeof S!=='undefined'&&S.me,meC=new Set(me0?(S.crew||[]).filter(c=>(S.me.crewId&&c.id===S.me.crewId)||(S.me.email&&String(c.email||'').toLowerCase()===String(S.me.email).toLowerCase())).map(c=>c.id):[]),   // az ügyvezető felhasználója = a saját munkatárs-sora (pl. „Ervin” = „Egri Ervin”): egy értékesítőként jelenik meg
    match=x=>assigned&&(d.ownerId===x.userId||(me0&&d.ownerId===me0.id&&meC.has(x.crewId))||(!ppl.some(y=>y.userId===d.ownerId)&&nmK(d.ownerName)===nmK(x.name)));
  const opts=ppl.map(x=>`<option value="${esc(x.userId)}"${match(x)?' selected':''}>${esc(x.name)}</option>`).join('')
    +(assigned&&!ppl.some(x=>match(x))?`<option value="${esc(d.ownerId)}" selected>${esc(d.ownerName||'Értékesítő')}</option>`:'');
  const select=`<div class="field fin-ssel"><label for="sales-sel">Értékesítő</label><select class="inp" id="sales-sel" data-cmb="Válassz…"${dis}><option value="">Válassz…</option>${opts}</select></div>`;
  if(!assigned)return select;
  const e=salesCommEst(p,d)||{amt:0,pct:''},
    tip=`${esc(d.ownerName||'Értékesítő')} jutaléka${e.manual?' (ennél a projektnél kézzel megadva)':' (az értékesítő sávos szabálya szerint)'} – jutalékalap: ${ftFmt(salesBase(p))}. Üresre törölve visszaáll a szabályra.`;
  return select+`<div class="field fin-scp"><label title="${tip}">Jutalék</label><div class="money"><input class="inp money-inp" id="f-salesPct" type="text" inputmode="decimal" data-sales-pct value="${esc(String(e.pct===''?'':e.pct).replace('.',','))}" aria-label="Értékesítői jutalék százaléka"${dis}><span class="money-unit">%</span></div></div>
    <div class="field fin-scf"><label title="${tip}">Összeg</label><div class="money"><input class="inp money-inp" id="f-salesFt" type="text" inputmode="numeric" data-money="big" data-sales-ft value="${esc(moneyFmt(e.amt))}" aria-label="Értékesítői jutalék összege"${dis}><span class="money-unit">Ft</span></div></div>`;
}
/* Ajánlói jutalék: projektopció (nem munkatársi szerep) */
const refOn=p=>(p.fees||[]).some(f=>f.kind==='fixed'&&f.key==='ref')||!!(S.refOn||{})[p.id];
function refOption(p,inEx){if(!isAdmin()||!inEx)return '';   // csak az ügyvezető látja: az Extrák és kedvezmények alatt (díjmentes projektnél lent)
  const refs=(p.fees||[]).filter(f=>f.kind==='fixed'&&f.key==='ref'),on=refOn(p),dis=ro()||projLocked();
  if(inEx&&!on)return '';   // a „＋ Hozzáadás…” menüből kapcsolható be
  const opts=(S.crew||[]).filter(c=>!refs.some(f=>f.refCrewId===c.id)).sort((a,b)=>a.name.localeCompare(b.name,'hu')).map(c=>`<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('');
  return `<div class="ref-opt${inEx?' in-ex':''}"><label class="toggle"><input type="checkbox" data-ref-toggle${on?' checked':''}${dis?' disabled':''}><span class="tl">🤝 Ajánlói jutalék szakembernek</span></label>
    ${on?`<div class="ref-list">${refs.map(f=>`<span class="ref-chip">🤝 ${esc((crewById(f.refCrewId)||{}).name||(S.crewNames||{})[f.refCrewId]||f.name)} ${dis?(num(f.amount)?'· '+ftFmt(num(f.amount)):'· <span class="warn-txt">összeg?</span>'):`<span class="money ref-amt"><input class="inp money-inp" type="text" id="fee-${(p.fees||[]).indexOf(f)}-amount" data-fee-i="${(p.fees||[]).indexOf(f)}" data-fee-k="amount" data-money="1" inputmode="numeric" autocomplete="off" value="${num(f.amount)?esc(moneyFmt(f.amount)):''}" aria-label="Ajánlói jutalék összege"><span class="money-unit">Ft</span></span>`}${dis?'':`<button class="x w" type="button" data-action="ref-del" data-id="${esc(f.refCrewId)}" aria-label="Törlés">×</button>`}</span>`).join('')}
      ${dis?'':`<select class="inp" id="ref-add" data-cmb="+ szakember kiválasztása (kezdj el gépelni)…" data-cmb-sub="crew"><option value="">+ szakember kiválasztása…</option>${opts}</select>`}</div><p class="hint" style="margin:4px 0 0">Az összeg itt adható meg (nettó); a jutalék a szakember Kifizetéseiben és a Bevétel és kiadás táblában külön oszlopban jelenik meg.</p>`:''}</div>`;}
function crewFinalBox(p,ids){
  if(!ids.length)return '';
  if(crewPast(p)&&crewPastOpen(p))return '';
  if(crewPast(p))return '';   /* a lezajlott rendezvénynél nem kell külön sáv – a zárolást a projekt neve melletti lakat mutatja (Ervin, 2026-12-04) */
  if(!crewFinalOn()){   // közös csapat-véglegesítés nincs többé – de a kiküldött eszközlista zárja az eszközöket: itt oldható fel (ügyvezető, termelési vezető)
    const es=eqFinalState(p),ef=p.eqFinal||{},ed=!!(S.eqEdit||{})[p.id],can=!ro()&&!projLocked()&&(isAdmin()||(S.me&&S.me.role==='editor'));if(es==='none'||ro())return '';
    return `<div class="crew-final ${es}" id="eq-final">${can?(es==='ok'&&!ed?`<button class="lock-badge sec-lock" type="button" data-action="eq-edit" aria-label="Eszközök zárolva" data-tip="A kiküldött eszközlista zárolva – kattints a módosításhoz">${LOCK_SVG}</button>`:`<button class="btn ${es==='changed'?'alarm':'outline'} small" type="button" data-action="eq-finalize">🔁 Eszközök újra véglegesítése</button>${es==='ok'&&ed?'<button class="lock-badge sec-lock open" type="button" data-action="eq-relock" aria-label="Visszazárás" data-tip="Szerkeszthető – kattints a visszazáráshoz (nem változott semmi: újraküldés nélkül)">'+UNLOCK_SVG+'</button>':''}`):''}<div class="cf-msg">${es==='ok'&&!ed?`<b>🔒 Eszközök véglegesítve – a kártyákon zárolva</b><small>${esc(ef.at||'')}${ef.by?' · '+esc(ef.by):''}${can?' · módosításhoz oldd fel':''}</small>`:es==='ok'?'<b>🔓 Feloldva – az eszközök módosíthatók</b><small>Módosítás után véglegesítsd újra, hogy a stáb a friss eszközlistát kapja.</small>':'<b>⚠️ Az eszközök módosultak a véglegesítés óta</b><small>Véglegesítsd újra, hogy a stáb a friss eszközlistát kapja.</small>'}</div></div>`;}
  const st=crewFinalState(p),f=p.crewFinal,freeL=freePostTasks(p),freeCut=freeL.length,on=crewFinalOn()&&!freeCut;
  // a véglegesítő ablak nem ugrik fel magától – csak a „Módosítások véglegesítése” gombra
  const sentL=(f&&(f.sentTo&&f.sentTo.length?f.sentTo:(f.notified||[]).map(n=>({name:n,email:((S.crew||[]).find(c=>c.name===n)||{}).email||''}))))||[];
  const msg=st==='ok'?`<b>✅ Csapat véglegesítve</b><small>${esc(f.at||'')}${f.by?' · '+esc(f.by):''} · a tagok a naptárban vannak${S.mailOn===false?' · <span class="warn-txt">⏸ az e-mail értesítések szünetelnek (Beállítások), ezért e-mailt nem kaptak</span>':''}</small>${S.mailOn===false?'':sentL.length?`<div class="cf-sent">✉️ E-mail kiküldve: ${sentL.map(x=>`<span class="nowrap"><b>${esc(x.name)}</b>${x.email?` <span class="muted">(${esc(x.email)})</span>`:''}</span>`).join(', ')}</div>`:'<div class="cf-sent muted">✉️ Ennél a véglegesítésnél nem kellett új e-mailt küldeni.</div>'}`
    :st==='changed'?`<b>⚠️ A csapat módosult a véglegesítés óta</b><small>Véglegesítsd újra, hogy a naptár és az értesítések az új csapatot kövessék – vagy állítsd vissza arra, amit a munkatársak megkaptak.</small>${crewDiffHtml(p)}${ro()||projLocked()||!(f&&f.sigs)?'':'<div class="btns" style="margin-top:8px"><button class="btn outline small" type="button" data-action="crew-revert">↶ Visszaállítás a kiküldött állapotra</button></div>'}`
    :`<b>⚠️ A csapat még nincs véglegesítve</b><small>A tagok csak véglegesítéskor kerülnek a naptárba, és csak akkor kapnak e-mailt és naptárértesítést. A helyszíni munkára lépéshez kötelező.</small>`;
  const ef=p.eqFinal,es=eqFinalState(p),noEq=!(p.equipment||[]).length&&!(p.rentals||[]).length&&es==='none',eqBox=st==='ok'&&!noEq?`<div class="crew-final ${es}" id="eq-final">${es==='ok'&&!(S.eqEdit||{})[p.id]?`<button class="btn outline small" type="button" data-action="eq-edit">✏️ Eszközök módosítása</button>`:`<button class="btn ${es==='none'?'primary':'outline'} small" type="button" data-action="eq-finalize">${es==='changed'?'🔁 Eszközök újra véglegesítése':'🎒 Eszközök véglegesítése'}</button>`}<div class="cf-msg">${es==='ok'?`<b>✅ Eszközök véglegesítve</b><small>${esc(ef.at||'')}${ef.by?' · '+esc(ef.by):''}${(S.eqEdit||{})[p.id]?' · szerkesztés alatt – módosítás után véglegesítsd újra':''}</small>`:es==='changed'?'<b>⚠️ Az eszközök módosultak a véglegesítés óta</b><small>Véglegesítsd újra.</small>':'<b>🎒 Az eszközök még nincsenek véglegesítve</b><small>Rendeld hozzá a kamerákat, objektíveket és a többi eszközt, aztán véglegesítsd.</small>'}</div></div>`:'';
  const editBtn=st==='ok'?((S.crewEdit||{})[p.id]?'<small class="bad-txt"><b>⚠️ A csapat szerkesztés alatt</b> – módosítás után véglegesítsd újra, a stáb újra értesítést kap.</small>':`<button class="btn alarm small" type="button" data-action="crew-edit">⚠️ Csapat módosítása</button>`):'';
  const editing=!!(S.crewEdit||{})[p.id];
  if(st==='changed'&&!editing)return `<div class="crew-final changed" id="crew-final"><button class="btn alarm small" type="button" data-action="crew-edit">⚠️ Csapat módosítása</button><div class="cf-msg"><b>⚠️ A csapat a véglegesítés óta módosult</b><small>A változások csak a „Csapat módosítása” után (indoklással) véglegesíthetők – vagy állítsd vissza arra, amit a munkatársak megkaptak.</small>${crewDiffHtml(p)}${projLocked()||!(f&&f.sigs)?'':'<div class="btns" style="margin-top:8px"><button class="btn outline small" type="button" data-action="crew-revert">↶ Visszaállítás a kiküldött állapotra</button></div>'}</div></div>${eqBox}`;
  return `<div class="crew-final ${st}" id="crew-final">${st==='ok'?editBtn:`<button class="btn ${st==='none'?'primary':'outline'} small" type="button" data-action="crew-finalize"${on?'':' disabled'}>${st==='changed'?'✅ Módosítások véglegesítése':'✅ Csapat véglegesítése'}</button>`}<div class="cf-msg">${msg}${freeCut&&st!=='ok'?`<small class="bad-txt"><b>⛔ Nem véglegesíthető:</b> ${freePostTxt(freeL)}${cutterIds(p).length?'':' (nincs vágó beosztva)'}.</small>`:on||freeCut?'':'<small>A háttérkód frissítése után kapcsol be.</small>'}</div></div>${eqBox}`;
}
/* Meghívó súgó: kiküldés + válaszadási határidő rövid, egysoros dátumformátumban. */
/* Előfoglalás (keretszerződés 2.8.): a szakember a részletek előtt szabadon tartja a napot; legkésőbb 20 nappal előtte véglegesítjük vagy elengedjük */
const PRE_DAYS=20;
function preOk(p){return !!(p&&validISO(p.date)&&addDays(p.date,-PRE_DAYS)>=todayISO());}
function preOffDue(iv){const t=new Date(String(iv&&iv.off||'').replace(' ','T'));if(isNaN(t))return '';const d=new Date(t.getTime()+48*3600e3),z=n=>String(n).padStart(2,'0');return `${d.getFullYear()}-${z(d.getMonth()+1)}-${z(d.getDate())} ${z(d.getHours())}:${z(d.getMinutes())}`;}
function preBtn(p,cid){return preOk(p)?`<button type="button" class="btn outline small inv-btn inv-pre" aria-label="Előfoglalás" data-action="crew-invite" data-pre="1" data-id="${esc(cid)}" data-tip="${esc('Előfoglalás: még a részletek (feladat, időbeosztás, díj) előtt lefoglalod – a szakember visszaigazolja, hogy szabadon tartja a napot.\nLegkésőbb '+fmtDay(addDays(p.date,-PRE_DAYS))+'-ig véglegesíteni kell (rendes meghívó), különben megszűnik. Keretszerződés 2.8.')}">⏳<span class="inv-lbl"> Előfoglalás</span></button>`:'';}
/* 30 napon belüli, tervezés alatti projekt: a meg nem hívott stábtagnál a kártyán is piros jelzés (a Figyelmeztetésekkel azonos feltétel) */
function invUrgent(p){if(!p||ro()||isTent(p)||!PRE_SHOOT.has(p.status||'tervezes'))return '';const r=pr(p),T=todayISO();if(!r||r.start<T)return '';const l=diffDays(T,r.start);return l>30?'':l===0?'ma a forgatás':l===1?'holnap a forgatás':l+' nap múlva';}
function preInvHtml(p,cid,iv){const me=S.me&&S.me.crewId,pd=iv.pd?fmtDay(iv.pd):'',od=iv.off?preOffDue(iv):'';
  if(ro()){if(cid!==me)return '';
    if(iv.st==='invited')return `<div class="pcrew-inv inv-ask"><span class="inv-ask-q">⏳ Előfoglalás – szabadon tartod?</span><button type="button" class="inv-ask-b yes" data-action="inv-answer" data-id="${esc(p.id)}" data-a="yes">✓ Igen</button><button type="button" class="inv-ask-b no" data-action="inv-answer" data-id="${esc(p.id)}" data-a="no">✗ Nem</button></div>`;
    if(iv.st==='yes')return `<div class="pcrew-inv"><span class="inv-st yes" data-tip="${esc('Szabadon tartod ezt a napot.'+(pd?'\nA részleteket legkésőbb '+pd+'-ig megkapod, vagy szólunk, ha mégsem lesz rád szükség.':''))}">⏳ Előfoglalva</span>${od?`<span class="inv-st wait" data-tip="${esc('Jelezted, hogy más ajánlatot kaptál. '+inviteHintDate(od)+'-ig döntünk – ha addig nem, szabadon elfogadhatod a másikat.')}">Döntés: ${esc(inviteHintDate(od))}</span>`:`<button type="button" class="linkbtn" data-action="pre-offer" data-id="${esc(p.id)}" data-tip="Ha más munkát kaptál erre a napra: 48 órán belül véglegesítjük vagy elengedünk">Más ajánlatot kaptam</button>`}</div>`;
    return '';}
  if(iv.st==='invited')return `<div class="pcrew-inv"><span class="inv-pending"><span class="inv-pending-top"><span class="inv-st wait inv-status-badge" data-tip="${esc('Előfoglalás elküldve'+(iv.at?': '+inviteHintDate(iv.at):'')+(iv.dl?'\n⏰ Válaszadási határidő: '+inviteHintDate(iv.dl):''))}">⏳ Előfoglalás elküldve</span></span></span><button type="button" class="linkbtn" data-action="pre-release" data-id="${esc(cid)}">Visszavonás</button></div>`;
  if(iv.st==='yes')return `<div class="pcrew-inv"><span class="inv-st yes" data-tip="${esc('Visszaigazolta, hogy szabadon tartja'+(iv.ans?' ('+inviteHintDate(iv.ans)+')':'')+'.'+(pd?'\nVéglegesítés legkésőbb: '+pd+' – utána magától megszűnik.':''))}">⏳ Előfoglalva${pd?' · '+esc(pd.replace(/^\d{4}\.\s*/,'')):''}</span>${od?`<span class="inv-st no" data-tip="${esc('Más ajánlatot kapott – '+inviteHintDate(od)+'-ig véglegesítsd vagy engedd el, különben megszűnik.')}">⚠️ Más ajánlat · döntés: ${esc(inviteHintDate(od))}</span>`:''}<button type="button" class="btn outline small inv-btn" data-action="crew-invite" data-id="${esc(cid)}" data-tip="Rendes meghívó a részletekkel és a díjjal – újra el kell fogadnia">✉️ Véglegesítés</button><button type="button" class="linkbtn" data-action="pre-release" data-id="${esc(cid)}">Elengedés</button></div>`;
  const lbl={elengedve:'Elengedve','pre-exp':'⌛ Előfoglalás lejárt','pre-off':'⌛ Megszűnt (más ajánlat)',lejart:'⌛ Nem válaszolt'}[iv.via]||'✗ Nem tudja szabadon tartani';
  return `<div class="pcrew-inv"><span class="inv-st no">${lbl}</span><button type="button" class="btn outline small inv-btn" data-action="crew-invite" data-id="${esc(cid)}" aria-label="Meghívás">✉️<span class="inv-lbl"> Meghívás</span></button>${preBtn(p,cid)}</div>`;}
function inviteHintDate(v){
  const s=String(v||'').trim();
  const months=['Január','Február','Március','Április','Május','Június','Július','Augusztus','Szeptember','Október','November','December'];
  let m=/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}:\d{2})/.exec(s);
  let year=0,month=0,day=0,time='';
  if(m){year=Number(m[1]);month=Number(m[2]);day=Number(m[3]);time=m[4];}
  else {
    m=/^(\d{4})\s+([^\s]+)\s+(\d{1,2}),\s*(\d{1,2}:\d{2})$/.exec(s);
    if(m){year=Number(m[1]);month=months.findIndex(x=>x.toLowerCase()===m[2].toLowerCase())+1;day=Number(m[3]);time=m[4];}
  }
  if(!year||month<1||month>12||day<1||day>31)return s;
  return (year<new Date().getFullYear()?year+'. ':'')+months[month-1]+' '+day+'., '+time;
}
/* Szerepkör-címke finom színe szerepcsoportonként */
/* sok szerepkörnél rövid címke (a teljes név a súgóban) */
/* Key Account Manager csak az lehet, akinek a Forrásokban ez a szerepköre (Ervin, Dávid); ha ilyen nincs, a belsős munkatársak */
const kamPeople=people=>{const k=people.filter(x=>(x.roles||[]).includes('Key Account Manager'));return k.length?k:people.filter(x=>x.type==='Belsős');};
/* szűkített szerepek: csak az arra jogosultak választhatók (nincs „Egyéb munkatársak”) – KAM: Ervin/Dávid; értékesítő: az értékesítők */
const ROLE_ONLY={'Key Account Manager':kamPeople,'Helyszíni értékesítő':ps=>ps.filter(x=>(x.roles||[]).some(r=>r==='Értékesítő'||r==='Helyszíni értékesítő')),'Értékesítő':ps=>ps.filter(x=>(x.roles||[]).some(r=>r==='Értékesítő'||r==='Helyszíni értékesítő'))};
const roleOnly=(role,people)=>{const f=ROLE_ONLY[role];if(!f)return null;const r=f(people);return r.length?r:null;};
const posShort=r=>({'Key Account Manager':'KAM','Kreatív operatőr':'Kreatív op.','Statív operatőr':'Statív op.','Interjú operatőr':'Interjú op.','Drónpilóta':'Drón','Képkeverő / streaming':'Képkeverő','Hangtechnikus':'Hang','Fénytechnikus':'Fény','Vizuáltechnikus':'Vizuál','Helyszíni értékesítő':'Helyszíni ért.','Sofőr / rakodó':'Sofőr'})[r]||r;
function posTone(r){r=String(r||'');return /vágó/i.test(r)?'pt-cut':/fotó/i.test(r)?'pt-photo':/drón/i.test(r)?'pt-drone':/hang|fény|vizuál|képkever|stream/i.test(r)?'pt-tech':/sofőr|rakod/i.test(r)?'pt-drive':/értékes|ajánl/i.test(r)?'pt-sales':'pt-cam';}
function crewEquipPanel(p,st,c,sortedCrew,leadOpts,leadBusy,personOpts,selRole,inner){
  const ROLES=projRoles(p);if(!ROLES.includes(selRole))selRole=ROLES.includes('Vágó')?'Vágó':ROLES[0];   // videóvágásnál csak projektvezető és vágó
  const opts=itemOptions(p);
  const ids=[];if(p.lead)ids.push(p.lead);(p.crew||[]).forEach(a=>{if(!isDealSellerAsg(p,a)&&!ids.includes(a.crewId))ids.push(a.crewId);});
  const PD=projDays(p),selDay=PD.includes(S.crewDay)?S.crewDay:'',shownIds=selDay?ids.filter(id=>isPostOnly(p,id)||crewDaysOf(p,id).includes(selDay)):ids;   // utómunkás (pl. vágó) nem napokhoz kötött: minden napnál látszik   // több napos: napokra bontott stáb
  const dayTabs=PD.length?`<div class="day-tabs" role="tablist" aria-label="Stáb napok szerint"><button type="button" class="day-tab${selDay?'':' on'}" data-action="crew-day-tab" data-d="" role="tab" aria-selected="${!selDay}">Minden nap <span class="c">${ids.length}</span></button>${PD.map((dd,k)=>{const n=ids.filter(id=>!isPostOnly(p,id)&&crewDaysOf(p,id).includes(dd)).length;return `<button type="button" class="day-tab${selDay===dd?' on':''}" data-action="crew-day-tab" data-d="${dd}" role="tab" aria-selected="${selDay===dd}">${k+1}. nap · ${esc(dayLbl(dd))} <span class="c">${n}</span></button>`;}).join('')}</div>${selDay&&!ro()?`<p class="hint" style="margin:6px 0 0">A ${PD.indexOf(selDay)+1}. napra beosztott stáb. Akit most veszel fel, csak erre a napra kerül.</p>`:''}`:'';
  const CL=crewLocked(p),EL=eqLocked(p);
  const LKC=(()=>{try{const b=crewLockOf(p).btn||'';return b.indexOf('crew-lock-open')>=0;}catch(e){return false;}})();   /* zárt lakat: a szerepkör hozzáadása szürke, nem használható */
  const cardFor=(cid,slot,all)=>{all=all||[slot];const cr=crewById(cid),busy=busyFor(cid,p),tight=tightFor(cid,p),sec=false,isLeadCard=all.some(z=>z.role==='Projektvezető');   // személyenként egy kártya: minden szerepköre címkeként a fejlécben   // szerepkör-kártya: egy kártya = egy szerepkör; több szerepkörnél az eszköz, jegyzet, meghívó az első kártyán
    const roles=(p.crew||[]).map((a,i)=>({a,i})).filter(x=>x.a.crewId===cid&&!(x.a.role==='Projektvezető'&&p.lead===cid));   /* a projektvezetőt a jelvény mutatja – ne jelenjen meg tévesen más szerepként */
    const rolesV=slot.idx!=null?roles.filter(x=>x.i===slot.idx):[];
    const fieldR=roles.filter(({a})=>FIELD_ROLES.includes(a.role)||isOpRole(a.role)),noField=!ro()&&fieldR.length&&!sec&&!(editTasksOf(p)[cid]||[]).some(k=>/^f_/.test(k));   /* szakember-nézetben nincs ilyen jelzés (adatvédelem) */   /* terepi szerepkör, de egyetlen terepi feladat sincs rajta → fent a szolgáltatásoknál nem látszik */
    const noFieldHtml=noField?`<div class="no-field"><p class="warn-txt" style="margin:6px 0 4px"><b>⚠️ ${esc(fieldR.map(({a})=>posLabel(a.role)).join(', '))}ként be van osztva, de nincs terepi feladata.</b> Fent a Terepi feladatoknál rendeld hozzá (pl. kreatív kamera, előadásrögzítés) – addig nem látszik a szolgáltatásoknál, és nem tudja, mit forgat.</p>${ro()||crewLocked(p)?'':`<div class="btns"><button class="btn primary small" type="button" data-action="goto-field">📍 Terepi feladat kiválasztása</button>${fieldR.length===1&&all.length>1?`<button class="btn outline small" type="button" data-action="crew-remove" data-i="${fieldR[0].i}">${esc(posLabel(fieldR[0].a.role))} szerep levétele</button>`:''}</div>`}</div>`:'';
    const roleHtml=noFieldHtml+roles.map(({a,i})=>`${a.role==='Vágó'&&!ro()?(onsiteCut(p,cid)?`<span class="role-flag" data-tip="A helyszínen vág – a ⚙️ menüben állítható">📍 Helyszíni vágó</span>`:''):''}`).join('');
    const free=(p.lead===cid?[]:['Projektvezető']).concat(CREW_ROLES.filter(r=>r!=='Projektvezető'&&(ROLES.includes(r)||(OP_SUB.includes(r)&&ROLES.includes('Operatőr')))&&!roles.some(x=>x.a.role===r)));
    const addRole='';
    const rows=eqRowsFor(p,cid),leadOnly=p.lead===cid&&!roles.length,note=(p.crewNotes||{})[cid]||'';
    const first=cr?huFirst(String(cr.name)):'';
    const rentHtml=rentalsOf(p,cid).map(r=>`<div data-ord="${(r.pos!=null&&r.pos!==''?Number(r.pos)-0.5:1000)+(p.rentals||[]).indexOf(r)*0.001}" class="eqrow rent${!ro()&&!projLocked()&&!eqLocked(p)?' eq-drag':''}"${!ro()&&!projLocked()&&!eqLocked(p)?` draggable="true" data-rent-drag="${(p.rentals||[]).indexOf(r)}" title="Húzd egy másik munkatárs kártyájára az átadáshoz"`:''}><div class="who"><b><span class="eq-grip${!ro()&&!projLocked()&&!eqLocked(p)?'':' eq-grip-off'}" aria-hidden="true">⠿</span>${esc(r.name)} <small class="eq-rent-sub"><span class="eq-own-tag ${r.own?'own':'rent'}">${r.own?'👤 saját':'🏷️ bérelt'}</span>${r.company?' · '+esc(r.company):''}${canSeeFees()&&num(r.price)?' · '+ftFmt(r.price):''}</small></b></div><input class="inp qty" type="number" value="1" disabled aria-label="Darabszám">${ro()||eqPersonLocked(p,cid)?'':`<button class="x w" type="button" data-action="rent-remove" data-id="${esc(r.id)}" aria-label="Eszköz törlése">×</button>`}</div>`).join('');   /* egységes sor, mint a többi eszköz (Ervin, 2026-12-04) */
    const postOnly=(feePost(p,cid)&&!onsiteCut(p,cid)&&!rows&&!rentHtml)||(p.lead!==cid&&(p.crew||[]).some(a=>a.crewId===cid)&&(p.crew||[]).filter(a=>a.crewId===cid).every(a=>a.role==='Szereplő'||a.role==='Statiszta')&&!rows&&!rentHtml);   /* szereplőnek nincs eszköze */   // az értékesítő kaphat eszközt (pl. tablet a standhoz)   // csak vágó (utómunka) / értékesítő: nincs eszköz, nem kap eszközlistát
    const eqBlock=sec||postOnly?'':`<div class="pcrew-eq">${rows||rentHtml||leadOnly||ro()?'':gearNeed(p,cid)?`<p class="warn-txt gear-need" style="margin:2px 0 0">⚠️ ${esc(gearNeed(p,cid))} – rendelj hozzá eszközt.</p>`:''}${eqMerge(rows+rentHtml)}${eqPersonLocked(p,cid)?'':eqAddRow(p,cid,itemOptions(p,cid))}</div>`;
    const noteBlock=sec?`<p class="hint pos-sec">Eszközök: a(z) <b>${esc(String(slot.primaryRole||'').toLowerCase())}</b> kártyán. A meghívó egy és ugyanaz – minden szerepkörére szól.</p>`:ro()&&note?`<div class="pcrew-note-ro"><b>Neked szóló jegyzet:</b> ${esc(note)}</div>`:'';
    const iv=(p.invites||{})[cid],ivTip=iv?[iv.cx?'↩️ Elfogadás után visszamondta ('+inviteHintDate(iv.cx.at)+', '+iv.cx.days+' nappal előtte · '+({free:'díjmentes',p50:'kötbér: 50%',p100:'kötbér: 100%'}[iv.cx.tier]||'')+'): '+iv.cx.why:'',iv.at&&iv.via!=='self'?'✉️ Meghívó kiküldve: '+inviteHintDate(iv.at):'',iv.dl&&!['yes','no'].includes(iv.st)?'⏰ Válaszadási határidő: '+inviteHintDate(iv.dl):'',iv.st==='no'&&iv.ans?'✗ Visszautasította: '+inviteHintDate(iv.ans):''].filter(Boolean).join('\n'):'',saved=!!projById(p.id),invHtml=iv&&iv.pre&&saved?preInvHtml(p,cid,iv):ro()?(p.invPending&&cid===(S.me&&S.me.crewId)?`<div class="pcrew-inv inv-ask"><span class="inv-ask-q">⏳ Elfogadod?</span><button type="button" class="inv-ask-b yes" data-action="inv-answer" data-id="${esc(p.id)}" data-a="yes">✓ Igen</button><button type="button" class="inv-ask-b no" data-action="inv-answer" data-id="${esc(p.id)}" data-a="no">✗ Nem</button></div>`:''):!saved||(crewPast(p)&&!iv)?'':`<div class="pcrew-inv">${(!iv||iv.st==='invited')&&cid===(S.me&&S.me.crewId)&&(isAdmin()||(S.me&&S.me.role==='editor'))?`<button type="button" class="btn outline small inv-btn" data-action="crew-invite" data-id="${esc(cid)}" data-tip="Saját magadat nem kell meghívnod – e-mail nélkül elfogadottként rögzíti">✓ Saját beosztás</button>`:!iv?(cid===(S.me&&S.me.crewId)&&(isAdmin()||(S.me&&S.me.role==='editor'))?`<button type="button" class="btn outline small inv-btn" data-action="crew-invite" data-id="${esc(cid)}" data-tip="Saját magadat nem kell meghívnod – e-mail nélkül elfogadottként rögzíti">✓ Saját beosztás</button>`:isTent(p)?`<span class="inv-st wait inv-tent" data-tip="${esc('A projekt még tárgyalás alatt van (előfoglalás), ezért még nincs meghívva.\nAmikor a lehetőség Szerződve állapotba kerül, magától megkapja a meghívó e-mailt, és a foglalás élessé válik.')}">🤝 Előfoglalva · még nincs meghívva</span>${preBtn(p,cid)}`:`${invUrgent(p)?`<span class="inv-st no inv-urgent-l">⚠️ Még nincs meghívva · ${esc(invUrgent(p))}</span>`:''}<button type="button" class="btn outline small inv-btn${invUrgent(p)?' inv-urgent':''}" data-action="crew-invite" data-id="${esc(cid)}" data-tip="Meghívó e-mail és naptárbejegyzés – a projektet csak az elfogadás után látja">✉️ Meghívás</button>${preBtn(p,cid)}`):iv.st==='invited'&&!iv.at?`<button type="button" class="btn outline small inv-btn inv-new" data-action="crew-invite" data-id="${esc(cid)}" data-tip="${esc('Új szerepkört kapott – ezt külön el kell fogadnia.'+((iv.prev||[]).length?'\nEddig elfogadott: '+iv.prev.join(', '):'')+'\nA meghívóban az eddigi és az új szerepkör is szerepel.')}">✉️ Meghívás · új szerepkör</button>`:iv.st==='yes'?`<span class="inv-st yes" data-tip="${esc([(iv.via==='self'?'✓ Saját magát osztotta be':'✓ Elfogadta'+(iv.via==='cal'?' a Google Naptárban':iv.via==='app'?' az appban':''))+(iv.ans?': '+inviteHintDate(iv.ans):''),ivTip].filter(Boolean).join('\n'))}">${iv.via==='self'?'✓ Saját beosztás':'✓ Elfogadta'}</span>`:iv.st==='no'?`<span class="inv-st no"${ivTip||iv.via==='lejart'?` data-tip="${esc(iv.via==='lejart'?'⌛ A válaszadási határidőig nem válaszolt – elutasításnak számít':ivTip)}"`:''}>${iv.via==='lejart'?'⌛ Nem válaszolt':'✗ Nem vállalja'}</span><button type="button" class="linkbtn" data-action="crew-invite" data-id="${esc(cid)}">↻ Újra</button>`:`<span class="inv-pending"><span class="inv-pending-top"><span class="inv-st wait inv-status-badge" ${ivTip?`data-tip="${esc(ivTip)}"`:''}>⏳ Meghívva</span></span></span>`}</div>`;
    const wide=false;   // az utómunka nem a stábkártyán látszik   // vágó + helyszíni szerepkör: dupla széles (bal: helyszín, jobb: vágnivalók)
    return `<div class="pcrew pos-card${isLeadCard?' is-lead':''}${ro()&&cid!==((S.me.viewAs&&S.me.viewAs.crewId)||S.me.crewId)?(p.invUse===false?' inv-neutral':' inv-ok'):iv&&iv.st==='yes'?' inv-ok':iv&&iv.st==='invited'?(iv.at||iv.pre?' inv-wait':' inv-none'):iv&&iv.st==='no'?' inv-no':!iv?(isTent(p)?' inv-wait':' inv-none'):''}${wide?' pos-wide':''}${CL?' locked':''}${eqPersonLocked(p,cid)?' eq-locked':''}" data-eq-drop="${esc(cid)}">${iv&&(iv.decl||[]).length&&!sec?`<p class="inv-decl" data-tip="A korábbi szerepkörét megtartja, az újat nem vállalta – oszd be másnak, vagy vedd le róla">✗ Nem vállalta: ${esc(iv.decl.join(', '))}</p>`:''}<div class="pos-hs">${(()=>{const shortP=all.length>2||all.map(z=>posLabel(opShow(p,cid,z.role))).join('').length>26;return all.map(z=>{const acc=!!(iv&&iv.st==='yes'&&(!(iv.roles||[]).length||(iv.roles||[]).includes(z.role)));   /* elfogadott meghívás: az elvállalt szerepkör nem vehető le (csak a később hozzáadott, még el nem fogadott) */
      const can=!acc&&!ro()&&!projLocked()&&(!CL||crewPast(p))&&!(eqFinalState(p)==='ok'&&!(S.eqEdit||{})[p.id])&&all.length>1,x=can?(z.role==='Projektvezető'?`<button type="button" class="pos-x" data-action="lead-remove" aria-label="Projektvezető szerepkör levétele" data-tip="Levétel erről a szerepkörről (a többi marad)">×</button>`:`<button type="button" class="pos-x" data-action="crew-remove" data-i="${z.idx}" aria-label="${esc(z.role)} szerepkör levétele" data-tip="Levétel erről a szerepkörről (a többi marad)">×</button>`):'';const lt=acc&&!ro()?' · elfogadta – nem vehető le':'';return z.role==='Projektvezető'?`<span class="lead-badge" data-tip="Projektvezető${lt}">★ P.V.${p.leadRemote?' · 🛰️ Remote':''}${x}</span>`:`<span class="pos-h ${posTone(z.role)}"${shortP||lt?` data-tip="${esc(posLabel(opShow(p,cid,z.role))+lt)}"`:''}>${esc(shortP?posShort(posLabel(opShow(p,cid,z.role))):posLabel(opShow(p,cid,z.role)))}${x}</span>`;}).join('');})()}</div><div class="pcrew-person"${CL?' inert':''}><div class="pcrew-top">${avatar(cr)}${ro()||p.lead?'':`<button class="lead-star" type="button" data-action="make-lead" data-id="${esc(cid)}" data-tip="Kijelölés projektvezetőnek – ő lesz a stáb kapcsolattartója" aria-label="${esc(cr?cr.name:'')} kijelölése projektvezetőnek">☆</button>`}${ro()||projLocked()||CL?'':`<button class="pcrew-del pcrew-gear" type="button" data-action="crew-gear" data-id="${esc(cid)}" aria-label="Beállítások" data-tip="Beállítások">⚙️</button>${''}`}<div class="who"><b>${esc(cr?cr.name:'Törölt munkatárs')}</b>${!ro()&&(o=>o?`<span class="bad-txt to-warn" data-action="timeoff-open" data-id="${esc(o.id)}" role="button" tabindex="0">${toIc(o)} ${esc(TIMEOFF_KIND[o.kind]||'foglalt')}: ${esc(toRange(o))}</span>`:'')(offForProj(cid,p))||''}${busy.length?`<span class="bad-txt">Ütközik: ${busy.map(q=>`<button class="linkbtn bad-link" type="button" data-action="open-project" data-id="${esc(q.id)}" title="${esc(q.name||'')} megnyitása">${esc(q.name||'projekt')}</button>`).join(', ')}</span>`:''}</div>${sec||!invHtml?'':`<div class="pcrew-inv-slot">${invHtml}</div>`}</div>
      ${tight.map(g=>`<p class="tight-note${g.gap<TRAVEL_RED_MIN?' bad':''}">${g.gap<TRAVEL_RED_MIN?'⛔':'⏱️'} ${tightText(g)}</p>`).join('')}
      <div class="pcrew-roles">${isLeadCard?`${ro()?'':`${p.leadRemote?'<span class="role-flag" data-tip="A projektet távolról vezeti – a ⚙️ menüben állítható">🛰️ Távolról vezeti</span>':''}${p.leadRemote&&!remoteLead(p)?(()=>{const on=[...new Set((p.crew||[]).filter(a=>a.crewId===cid&&!(POST_ROLES.includes(a.role)&&!(a.role==='Vágó'&&onsiteCut(p,cid)))).map(a=>a.role==='Vágó'?'helyszíni vágó':String(a.role).toLowerCase()))];return `<p class="hint warn-txt" style="margin:4px 0 0">⚠️ Remote vezeti, de ${esc(on.join(', ')||'helyszíni szerepben')}ként is be van osztva, ezért a helyszínen kell lennie – ezért ütközhet. Ha nem megy ki, vedd le ezt a szerepet.</p>`;})():''}`}`:''}${roleHtml}${addRole}</div>
      ${!sec&&projDays(p).length&&!isPostOnly(p,cid)?`<div class="pcrew-days" aria-label="Munkanapok">${projDays(p).map(dd=>{const on=crewDaysOf(p,cid).includes(dd);return ro()?(on?`<span class="day-chip on">${esc(dayLbl(dd))}</span>`:''):`<button type="button" class="day-chip${on?' on':''}" data-action="crew-day" data-cid="${esc(cid)}" data-d="${dd}" aria-pressed="${on}" title="${on?'Dolgozik ezen a napon – kattints, ha mégsem':'Nem dolgozik ezen a napon'}">${esc(dayLbl(dd))}</button>`;}).join('')}</div>`:''}
      </div>${!ro()&&CL&&iv&&iv.st==='yes'?`<button class="trash pcrew-del" type="button" data-action="crew-person-remove" data-id="${esc(cid)}" aria-label="Elfogadott meghívású munkatárs eltávolítása" data-tip="A meghívó már elfogadva – kattints a tájékoztatáshoz">🗑️</button>`:''}<div class="pcrew-eqwrap"${EL?' inert':''}>${eqBlock}</div><div class="pcrew-cutwrap"${CL?' inert':''}>${cutTasksBlock(p,cid)}</div><div class="pcrew-eqwrap"${EL?' inert':''}>${noteBlock}</div></div>`;};
  // szerepkörök: projektvezető, majd a szolgáltatások által igényelt szerepek (betöltött + betöltetlen), végül a további beosztások
  const slots=[];if(p.lead&&shownIds.includes(p.lead))slots.push({role:'Projektvezető',cid:p.lead});
  const order=st.map(x=>x.role).filter(r=>r!=='Projektvezető'),entries=(p.crew||[]).map((a,i)=>({a,i})).filter(x=>!(x.a.role==='Projektvezető'&&p.lead===x.a.crewId)&&!isDealSellerAsg(p,x.a));   /* az eladó értékesítő nem stábtag: a Pénzügyek → Értékesítés részben szerepel (a helyszíni értékesítő igen) */
  const roleKeys=[...order,...entries.map(x=>x.a.role).filter((r,k,arr)=>!order.includes(r)&&arr.indexOf(r)===k)];
  roleKeys.forEach(rl=>{const filled=entries.filter(x=>x.a.role===rl||(rl==='Operatőr'&&OP_SUB.includes(x.a.role)&&!order.includes(x.a.role)));
    filled.forEach(x=>{if(shownIds.includes(x.a.crewId)&&!slots.some(z=>z.idx===x.i))slots.push({role:x.a.role,cid:x.a.crewId,idx:x.i});});
    const need=(st.find(z=>z.role===rl)||{}).need||0;for(let k=filled.length;k<need;k++)slots.push({role:rl,cid:null});});
  {for(let k=slots.length-1;k>=0;k--){const z=slots[k];if(z.role==='Vágó'&&!(z.cid&&onsiteCut(p,z.cid)))slots.splice(k,1);}}   /* a Stábban nem látszik az utómunka (a vágót az Utómunka szakasz kezeli) – a helyszíni vágó marad (Ervin, 2026-12-04) */
  slots.sort((a,b)=>(!a.cid)-(!b.cid));   /* a betöltetlen szerepkörök a végére kerülnek (a többi sorrend marad) */
  const seenP={};slots.forEach(z=>{if(!z.cid)return;if(seenP[z.cid]){z.secondary=true;z.primaryRole=seenP[z.cid];}else seenP[z.cid]=z.role;});
  const emptyCard=z=>{const people=(S.crew||[]).filter(c=>!c.archived),only=roleOnly(z.role,people),fit=only||people.filter(x=>(x.roles||[]).includes(z.role)||(OP_SUB.includes(z.role)&&(x.roles||[]).includes('Operatőr'))),rest=only?[]:people.filter(x=>!fit.includes(x)),offL=a=>a.sort((x,y)=>!!offForProj(x.id,p)-!!offForProj(y.id,p));offL(fit);offL(rest);   /* a szabadságon lévők a lista végére */
    const opt=x=>{const busy=busyFor(x.id,p),already=(p.crew||[]).some(a=>a.crewId===x.id&&a.role===z.role);return `<option value="${esc(x.id)}"${already?' disabled':''}>${esc(x.name)}${already?' – már ebben a szerepben':offForProj(x.id,p)?' – '+(o=>toIc(o)+' '+(o.kind==='szabadsag'?'szabadságon':TIMEOFF_KIND[o.kind]||'foglalt'))(offForProj(x.id,p)):busy.length?' – foglalt':ids.includes(x.id)?' – már a projekten':''}</option>`;};
    return `<div class="pcrew pos-card pos-empty"><span class="pos-h ${posTone(z.role)}">${esc(z.role)} · betöltetlen</span>${ro()||projLocked()||CL?'<p class="hint">Még nincs betöltve.</p>':`<div class="field" style="margin-top:22px"><select class="inp" data-slot-role="${esc(z.role)}" data-cmb="Kezdj el gépelni a nevet…" data-cmb-sub="crew"><option value="">Kezdj el gépelni a nevet…</option>${fit.length?`<optgroup label="${esc(z.role)}">${fit.map(opt).join('')}</optgroup>`:''}${rest.length?`<optgroup label="Egyéb munkatársak">${rest.map(opt).join('')}</optgroup>`:''}</select></div>`}</div>`;};
  const cards=slots.filter(z=>!z.secondary).map(z=>z.cid?cardFor(z.cid,z,slots.filter(y=>y.cid===z.cid)):emptyCard(z)).join('');
  const commonRows=eqRowsFor(p,'')+(p.equipment||[]).map((e,i)=>({e,i})).filter(x=>x.e.crewId&&!ids.includes(x.e.crewId)).map(({e,i})=>{const it=itemById(e.itemId);
    return `<div class="eqrow"><div class="who"><b>${esc(it?it.name:'Törölt eszköz')}</b><small>${esc((crewById(e.crewId)||{}).name||'')} – már nincs a projekten</small></div><input class="inp qty" type="number" min="1" inputmode="numeric" data-eq-i="${i}" value="${num(e.qty)}" aria-label="Darabszám"${D()}><button class="x w" type="button" data-action="eq-remove" data-i="${i}" aria-label="Eszköz eltávolítása">×</button></div>`;}).join('');
  const eqN=eqCount(p),hasEq=(p.equipment||[]).length;
  const aside=`${ids.length} fő · ${eqN} eszköz`;
  const body=`
    
    ${!p.lead&&!ro()?`<div class="need-lead-box"><b>⚠️ Nincs projektvezető</b><span>Minden projektnek kell egy vezető – ő a stáb kapcsolattartója, és nélküle a projekt nem léphet tovább.</span>${projLocked()||crewLocked(p)?'':`<select class="inp" id="lead-pick" data-cmb="★ Projektvezető kijelölése…"><option value=""></option>${(()=>{const on=new Set(ids),all=(S.crew||[]).filter(c=>!c.disabled&&!c.archived).slice().sort((a,b)=>a.name.localeCompare(b.name,'hu')),a=all.filter(c=>on.has(c.id)),b=all.filter(c=>!on.has(c.id)&&(c.roles||[]).includes('Projektvezető')),r=all.filter(c=>!on.has(c.id)&&!(c.roles||[]).includes('Projektvezető'));return [...a,...b,...r].map(c=>`<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('');})()}</select>`}</div>`:''}
    ${leadBusy.length?`<p class="bad-txt" style="margin:6px 0 0">A projektvezető ütközik: ${esc(leadBusy.map(q=>q.name).join(', '))}</p>`:''}
    ${dayTabs}
    ${!inner&&projById(p.id)&&typeof pnBox==='function'&&!editOnly(p)?pnBox('crew:'+p.id):''}
    <div class="pcrew-list">${cards}${ro()||projLocked()||CL?(cards?'':empty('Még nincs beosztva senki.')):`<div class="pcrew pcrew-add-card${LKC?' add-locked':''}"${LKC?' aria-disabled="true"':''}><div class="pcrew-add-h"><span class="plus">+</span><span>Szerepkör hozzáadása${selDay?' erre a napra':''}</span></div>${LKC?'<p class="add-lock-hint">🔒 A stáb zárolva – a jobb felső lakattal nyithatod ki.</p>':''}${ro()?'':S.crew.length?(()=>{const people=sortedCrew.slice().sort((x,y)=>prioNum(x)-prioNum(y)||x.name.localeCompare(y.name,'hu'));
      const on=new Set(ids),only=roleOnly(selRole,people),fit=only||people.filter(x=>(x.roles||[]).includes(selRole)),rest=only?[]:people.filter(x=>!(x.roles||[]).includes(selRole));[fit,rest].forEach(a=>a.sort((x,y)=>!!offForProj(x.id,p)-!!offForProj(y.id,p)));   /* a szabadságon lévők a lista végére */   /* KAM: csak Ervin / Dávid (akinek ez a szerepköre) – Ervin, 2026-11-30 */
      const opt=x=>{const busy=busyFor(x.id,p),already=selRole==='Projektvezető'?p.lead===x.id:(p.crew||[]).some(a=>a.crewId===x.id&&a.role===selRole)&&(!selDay||crewDaysOf(p,x.id).includes(selDay));return `<option value="${esc(x.id)}"${already?' disabled':''}>${prioNum(x)<9?'P'+prioNum(x)+' · ':''}${esc(x.name)}${already?' – már be van osztva':offForProj(x.id,p)?' – '+(o=>toIc(o)+' '+(o.kind==='szabadsag'?'szabadságon':TIMEOFF_KIND[o.kind]||'foglalt'))(offForProj(x.id,p)):busy.length?' – foglalt':on.has(x.id)?' – már a projekten':''}</option>`;};
      return `<div class="addrow labeled add-in-card"${LKC?' inert':''}><div class="field"><label for="add-crew-role">Beosztás</label><select class="inp" id="add-crew-role" data-cmb="Beosztás…">${ROLES.filter(rl=>rl!=='Operatőr').map(rl=>{const o=`<option${opFix(p,selRole)===rl?' selected':''}>${esc(rl)}</option>`;return rl===OP_SUB[0]?'<optgroup label="Operatőr">'+o:rl===OP_SUB[OP_SUB.length-1]?o+'</optgroup>':o;}).join('')}</select></div>
      <div class="field"><label for="add-crew-person">Munkatárs</label><select class="inp" id="add-crew-person"><option value="">Munkatárs kiválasztása…</option>${fit.length?`<optgroup label="${esc(selRole)}">${fit.map(opt).join('')}</optgroup>`:''}${rest.length?`<optgroup label="Egyéb munkatársak">${rest.map(opt).join('')}</optgroup>`:''}</select></div></div>`;})():`<p class="hint">Előbb vegyél fel munkatársakat a <button class="linkbtn" type="button" data-action="tab" data-tab="stab">Stáb</button> fülön.</p>`}</div>`}</div>
    ${commonRows||rentalsOf(p,'').length?`<div class="pcrew pcrew-common pcrew-orphan" data-eq-drop=""${EL?' inert':''}><div class="pcrew-top"><div class="who"><b>⚠️ Senkihez nem rendelt eszközök</b><small>Minden eszköz egy munkatársnál legyen: húzd át a kártyájára, vagy töröld.</small></div></div><div class="pcrew-eq">${commonRows}${rentalsOf(p,'').map(r=>`<div class="eqrow rent"><div class="who"><b>${esc(r.name)}</b><small>${r.own?'Saját eszköz':'Bérelt'}${r.company?' · '+esc(r.company):''}${canSeeFees()&&num(r.price)?' · '+ftFmt(r.price):''}</small></div>${ro()?'':`<button class="trash" type="button" data-action="rent-remove" data-id="${esc(r.id)}" aria-label="Bérelt eszköz törlése">🗑️</button>`}</div>`).join('')}</div></div>`:''}
    ${!S.inventory.length&&!ro()?`<p class="hint">Eszközt a <button class="linkbtn" type="button" data-action="tab" data-tab="leltar">Leltár</button> fülön tudsz felvenni.</p>`:''}
    ${ro()?'':crewFinalBox(p,ids)}
    ${p.listSentAt?`<p class="hint">Eszközlista kiküldve: ${esc(p.listSentAt)} · ${esc(p.listSentTo||'')}</p>`:''}`;
  if(inner)return {body,aside,pn:projById(p.id)&&typeof pnBox==='function'&&!editOnly(p)?pnBox('crew:'+p.id):''};   /* a stáb-instrukciók a lakaton kívül (bármikor küldhetők, a forgatás napján is – Ervin, 2026-11-28) */
  return `<div class="panel"><h3>👥 Stáb és eszközök <span class="aside">${aside}</span></h3>${body}</div>`;
}
/* Szakember nézet: csak a kiválasztott (pipált / nem nulla) tételek látszanak, üres panel nem jelenik meg. */
function roList(items){return `<ul class="ro-list">${items.map(t=>`<li>${t}</li>`).join('')}</ul>`;}
/* a projekten kért videós / átadandó szolgáltatások (Átadás ablak, vágó nézete) */
/* Átadandó anyagok: a drónos, timelapse és POV felvétel nem önálló átadandó – csak nyersanyag az utómunkázott videókhoz */
function deliverItems(p){
  const items=[];
  DELIVERABLES.forEach(it=>{const n=num(p[it.k]);if(n>0)items.push(`${esc(it.label)}: <b>${n}</b>`);});
  if(p.er_post&&!num(p.er_post_n))items.push('<b>1</b> helyszín előadásainak utómunkája');
  REC_COUNTS.filter(it=>it.k!=='er_rooms'&&num(p[it.k])>0).forEach(it=>items.push(it.k==='er_post_n'?`<b>${num(p[it.k])}</b> helyszín előadásainak utómunkája`:`${esc(it.label)}: <b>${num(p[it.k])}</b>`));
  if(num(p.foto_db)>0)items.push(`Fotók utómunkája: <b>${num(p.foto_db)}</b> db`);
  ['x_nyersVetel','x_nyersTarolas','x_rush'].forEach(k=>{const e=EXTRAS.find(x=>x.k===k);if(e&&p[k])items.push(esc(e.label));});
  return items;
}
/* Videónkénti vágói követés: a megrendelt darabszámokból sorok (háttér hozza létre); a vezető a vágót és az állapotot, a vágó a saját videóinak vágási állapotát állítja */
const VID_ST=[['vagasra','Utómunkára vár'],['vagas','Utómunka alatt'],['ellen','Belső ellenőrzés'],['leadva','Jóváhagyásra vár'],['jovahagyva','Jóváhagyva'],['modositas','Módosítást kér']];
const VID_CLS={vagasra:'p-mute',vagas:'p-warn',ellen:'p-warn',leadva:'p-ok',jovahagyva:'p-ok',modositas:'p-bad'};
/* ===== Vágás – Trello-szerű tábla: videónként egy kártya, oszloponként az állapotok; húzással (vagy a → gombbal) léptethető ===== */
/* Ügyfél jóváhagyására vár: megnyitotta-e már a levélben kapott linket */
/* Visszadobások száma: az ügyfél javítást kért (↩, nem a csapat írta) / belső ellenőrzésből visszaküldve (↩, a csapat írta) */
function vidRounds(v){const st=new Set();(S.crew||[]).concat(S.users||[]).concat(S.me?[S.me]:[]).forEach(x=>{const n=String((x&&x.name)||'').trim().toLowerCase();if(n){st.add(n);n.split(/\s+/).forEach(w=>st.add(w));}});
  const L=(v&&v.cm||[]).filter(c=>/^↩/.test(String(c.t||''))&&!/^↩ Kivéve a Jóváhagyva oszlopból/.test(String(c.t||''))),cl=L.filter(c=>!st.has(String(c.by||'').trim().toLowerCase()));
  /* javítási kör = visszadobás egy olyan változatra, amelyet az ügyfél is megkapott (akárki rögzítette), vagy az ügyfél saját kérése.
     A csak belső változatok (Belső 1, 2 …) visszadobása nem számít bele (2026-12-18: a Kampányfilm 3 ügyfél-kör + belső körök = „9.” / „8. javítás” lett, helyesen 3.) */
  let fx=cl.length;try{if(typeof vvExt==='function'&&typeof vvBounds==='function'&&typeof cmTk==='function'){const E=vvExt(v),st=[-Infinity].concat(vvBounds(v).VS.map(cmTk));
    fx=L.filter(c=>{if(cl.includes(c))return true;const t=cmTk(c.at);let k=1;for(let i=0;i<st.length;i++)if(st[i]<=t)k=i+1;return E.has(k);}).length;}}catch(e){}
  return {cl:cl.length,int:L.length-cl.length,fx,clL:cl};}
function revPill(v){if(!v||v.st==='jovahagyva')return '';if(v.pq==='wait'||v.pq==='sent')return `<span class="bd-rev pq" data-tip="${esc(v.pq==='sent'?'Fizetős javítás – az árajánlatot elküldtük, az ügyfél döntésére vár. Az elfogadásig a kártya nem mozdítható.':'Fizetős javítás – árajánlatra vár. Az árajánlat elfogadásáig a kártya nem mozdítható.')}">💰 ${v.pq==='sent'?'Ajánlat elküldve':'Árajánlatra vár'}</span>`;const r=vidRounds(v);
  if(r.fx){const n=r.fx;return `<span class="bd-rev${n===1?' r1':''}" data-tip="${esc((n>r.cl?n+'. javítási kör az ügyfélnek elküldött változat után ('+(r.cl?'az ügyfél '+r.cl+'× kért, ':'')+(n-r.cl)+'× visszadobva)':'Az ügyfél '+r.cl+'× kért javítást')+(r.int>3?'\nBelső ellenőrzésből összesen '+r.int+'× ment vissza – a díjban foglalt 3 belső kör elfogyott.':'')+(r.clL.length?'\nAz ügyfél kérései:\n'+r.clL.map(c=>'• '+String(c.t||'').replace(/^↩\s*/,'').slice(0,140)).join('\n'):''))}">🔁 ${n}. javítás</span>`;}   /* a belső visszadobás is javítási kör (2026-12-18: két ügyfél-kör + egy belső visszadobás = 3. javítás, nem 2.) */
  if(r.int&&(v.st==='vagas'||v.st==='ellen'))return `<span class="bd-rev int${r.int>3?' over':''}" data-tip="${esc(r.int>3?'A díjban foglalt 3 belső javítási kör elfogyott – a további belső kérés többletmunka (a vágó saját hibájának javítása kivétel).':'Belső ellenőrzés után módosítást kértünk – a díj legfeljebb 3 belső javítási kört tartalmaz.')}">✏️ ${r.int}. belső javítás</span>`;return '';}
function seenPill(v){if(!v||v.st!=='leadva'||ro()||!(isAdmin()||(S.me&&S.me.role==='editor'))||!(v.cm||[]).some(x=>/Ügyfélnek elküldve/.test(x.t||'')))return '';const f=x=>String(x||'').slice(0,16).replace('T',' ').replace(/^\d{4}-(\d\d)-(\d\d)/,(m,a,b)=>['Jan.','Febr.','Márc.','Ápr.','Máj.','Jún.','Júl.','Aug.','Szept.','Okt.','Nov.','Dec.'][+a-1]+' '+(+b)+'.');
  const seen=v.seenAt&&String(v.seenLast||v.seenAt).slice(0,10)>=String(v.at||'').slice(0,10);
  const sentAt=((v.cm||[]).filter(x=>/Ügyfélnek elküldve/.test(x.t||'')&&x.at).map(x=>String(x.at)).sort().pop())||'';   // a korábbi (pl. V1) megnyitás az újbóli leadás után már nem számít
  return seen?`<span class="bd-seen on" data-tip="${esc('A jóváhagyó oldalt megnyitották\nElőször: '+f(v.seenAt)+(v.seenN>1?'\nUtoljára: '+f(v.seenLast)+' · összesen '+v.seenN+'×':''))}">👁️ ${esc(f(v.seenAt))}</span>`:`<span class="bd-seen" data-tip="${(sentAt?'Kiküldve: '+esc(f(sentAt))+'\n':'')+(v.seenAt?'Az újbóli leadás óta még nem nyitották meg (korábban: '+esc(f(v.seenAt))+')':'A levélben kapott linket még nem nyitották meg')}">✉️ ${sentAt?esc(f(sentAt)):'nem nyitották meg'}</span>`;}   /* tömör jelzés (Ervin, 2026-12-18): 👁️ + mikor nyitották meg; ✉️ + mikor küldtük ki (a részletek a buborékban) */
const BOARD_COLS=[['modositas','🔁 Módosítást kér'],['vagasra','Utómunkára vár'],['vagas','✂️ Utómunka alatt'],['ellen','🔍 Belső ellenőrzés'],['leadva','📤 Jóváhagyásra vár'],['jovahagyva','✅ Jóváhagyva']];
const boardMe=()=>ro()?((S.me.viewAs&&S.me.viewAs.crewId)||S.me.crewId):'';
/* Ki mozgathatja a kártyát: az első oszlopok (Utómunkára vár, Utómunka alatt, Belső ellenőrzés, Módosítás) között csak a videóhoz rendelt vágó;
   a Belső ellenőrzésből a Jóváhagyásra vár / Jóváhagyva oszlopba (és onnan tovább) csak az ügyvezető és a termelési vezető. */
const BD_PRE=['vagasra','vagas','ellen','modositas'];
/* jóváhagyás nélküli átadás beállítása (ni: belső, nc: ügyfél-jóváhagyás nélkül; to: címzett, sn: akinek a nevében megy) */
const vfOf=p=>{let o=p&&p.vidFlow;if(typeof o==='string'){try{o=JSON.parse(o||'{}');}catch(e){o={};}}o=o||{};return {ni:o.ni===true,nc:o.nc===true,ext:o.ext===true,to:String(o.to||''),sn:String(o.sn||''),rv:String(o.rv||'').split(',').map(x=>x.trim()).filter((x,i,l)=>/^(david|ervin)$/.test(x)&&l.indexOf(x)===i).join(',')};};
/* a tábla kártyájáról törlés (Ervin, 2026-12-04): csak a még el nem kezdett, utolsó darab (különben átszámozódnának a többiek), a projekt oldalán, feloldott utómunkánál */
function bdDelBtn(c,isNew){try{const d=S.draft,v=c.v;if(ro()||!d||d.id!==c.p.id||(!isNew&&!(S.bdDel||{})[d.id])||projLocked()||!(isAdmin()||(S.me&&S.me.role==='editor')))return '';
  if(!isNew)return `<button type="button" class="bd-del" data-action="bd-del" data-vid="${esc(v.id)}" data-pid="${esc(c.p.id)}" data-nm="${esc(v.k==='foto'&&/^Fotók?$/i.test(String(v.name||'').trim())?'Fotó utómunkája':v.name||'')}" data-full="${vidStarted(v)||v.link||(v.cm||[]).length||(v.vers||[]).length?1:''}" aria-label="Törlés" data-tip="Kártya törlése">×</button>`;   /* bármelyik oszlopban (Ervin, 2026-12-04) */
  if(v.k==='foto')return `<button type="button" class="bd-del" data-action="bd-del" data-k="foto" data-nm="${esc(v.name||'Fotó utómunkája')}" aria-label="Törlés" data-tip="Kártya törlése">×</button>`;
  const idx=Number(String(v.id).split('-').pop())||1;if(!pcItem(v.k)||idx!==pcCount(d,v.k))return '';
  return `<button type="button" class="bd-del" data-action="bd-del" data-k="${esc(v.k)}" data-nm="${esc(v.name||'')}" aria-label="Törlés" data-tip="Kártya törlése">×</button>`;}catch(e){return '';}}
/* Jóváhagyott kártya ⚙️ menüje (Ervin, 2026-12-09): az ügyvezető kiveheti a Jóváhagyva oszlopból (a háttér is csak neki engedi) */
/* minden kártyán ⚙️ (Ervin, 2026-12-15): pCloud-mappa, kártya törlése, jóváhagyottnál a kivétel – a vezetőknek (ügyvezető / termelési vezető) */
function bdGearBtn(c){if(!c||!c.v||!c.p||c.v._new||ro()||!(isAdmin()||(S.me&&S.me.role==='editor'))||c.p.status==='lemondva')return '';
  return `<button type="button" class="bd-gear" data-action="bd-gear" data-pid="${esc(c.p.id)}" data-vid="${esc(c.v.id)}" aria-label="Kártya műveletei" aria-haspopup="menu" data-tip="Kártya műveletei">⚙️</button>`;}
function bdAllowed(p,v,to){if(v&&(v.pq==='wait'||v.pq==='sent'))return false;   /* fizetős javítás: az árajánlat elfogadásáig zárolva */if(!p||!v||p.status==='atadva'||p.status==='lemondva'||v.st==='jovahagyva')return false;if(v.st==='vagasra'&&typeof rawWait==='function'&&rawWait(p,v))return false;
  const mgr=!ro()&&(isAdmin()||(S.me&&S.me.role==='editor')),me=ro()?boardMe():String(S.me&&S.me.crewId||''),ow=vidOwner(p,v),mine=!ow||(!!me&&ow===me);
  if(['vagasra','vagas','modositas'].includes(v.st)&&to==='leadva'&&mgr)return true;   /* a saját utómunkáját az ügyvezető / termelési vezető belső ellenőrzés nélkül, egyenesen az ügyfélnek adhatja */
  if(['vagasra','vagas','modositas'].includes(v.st)&&vfOf(p).ni&&(to==='leadva'||(to==='jovahagyva'&&vfOf(p).nc))&&mine)return true;   /* belső jóváhagyás nélkül: a vágó egyenesen az ügyfélnek adja (a kiküldő ablak rákérdez) */
  if(['vagasra','vagas','modositas'].includes(v.st)&&to==='jovahagyva'&&mgr)return true;   /* a vezető közvetlenül jóváhagyottnak jelölheti (pl. az ügyfél máshol jóváhagyta) – Ervin, 2026-12-04 */
  if(BD_PRE.includes(v.st)&&BD_PRE.includes(to)){if(mgr)return true;if(!mine)return false;   /* a vezető bárki kártyáját mozgathatja (Ervin, 2026-12-04) */
    if(to==='vagasra')return v.st==='vagas';return ['vagas','ellen'].includes(to)&&!(v.st==='ellen'&&to!=='ellen');}
  if(v.st==='ellen')return mgr&&['leadva','jovahagyva'].includes(to);
  if(v.st==='leadva')return mgr;   /* jóváhagyva, vagy az ügyfél kérésére vissza a vágóhoz */
  return false;}
/* A fotógaléria a fotók utómunkájára kijelölt fotóshoz tartozik; a videók a vágóikhoz. */
const vidOwner=(p,v)=>{
  if(v.nl&&v.k!=='foto'){const i=Number(String(v.id).split('-').pop())||1;return v.k==='er_post_n'?(erSplit(p)?(taskOwners(p,erKey(i))[0]||''):''):(unitOv(p,v.k,i)||'');}   /* „Később választok”: csak a kifejezetten erre a kártyára választott vágó */
  if(v.k==='foto')return taskOwners(p,'foto_db')[0]||'';
  {const i=Number(String(v.id).split('-').pop())||1;if(unitIsKind(v.k)){const o=unitOwner(p,v.k,i);if(o)return o;}else if(v.k==='er_post_n'){const o=unitOwner(p,'er_post_n',i);if(o)return o;}}   // kártyánkénti kiosztás (Ervin, 2026-12-02)
  if(v.editor&&(p.crew||[]).some(a=>a.crewId===v.editor))return v.editor;   // a projektről levett vágó (régi bejegyzés) nem számít
  const owners=taskOwners(p,vidTaskKey(p,v));if(owners.length===1)return owners[0];
  const cutters=(p.crew||[]).filter(a=>a.role==='Vágó').map(a=>a.crewId);
  return cutters.length===1?cutters[0]:'';
};
/* Utómunkára vár: a kártya addig szürke és nem mozdítható, amíg nincs fent a nyersanyag (vagy még nem volt a forgatás) */
function rawWait(p,v){const r=pr(p);if(!r||editOnly(p))return '';if(r.start>todayISO())return '⏳ Még nem volt a forgatás – a nyersanyag feltöltése után indulhat az utómunka';
  if(v&&v.k==='foto')return '';   /* a fotók utómunkája: a fotós a saját képeit dolgozza fel – nem kell a nyersanyag-feltöltésre várni */
  if(typeof rawPending==='function'&&rawPending(p))return '⏳ A nyersanyag még nincs feltöltve – amint a termelési vezető a projektet az Utómunka lépésbe teszi, indulhat a vágás';return '';}
/* Mentés előtti előnézet (Ervin, 2026-11-28): a projektoldalon a darabszám módosítása azonnal látszik az Utómunka táblán – az új videók szaggatott kártyán („mentéskor jön létre”), a feleslegessé váló, még el nem kezdett videók eltűnnek. A háttér (videosEnsure_) szabályát követi. */
const VK_FE=[['int_sarok','Interjúsarok videó'],['interju','Kiállítói videó (imázsfilm)'],['int_resztvevo','Interjú'],['aftermovie','Aftermovie'],['short60','Short videó (40–60 mp)'],['short30','Short videó (30–40 mp)'],['short15','Short videó (15–20 mp)'],['er_post_n','Előadás utómunkája'],['er_summary','Összefoglaló videó az előadásokból'],['er_clips','Kivágás az előadásból (short)']];
function vidPreview(saved,d){const cur=Array.isArray(saved.videos)?saved.videos:[],byId={};cur.forEach(x=>{byId[x.id]=x;});const want=[],fl=v=>v===true||v===1||/^(1|true|igen)$/i.test(String(v==null?'':v).trim());
  VK_FE.forEach(([k,lbl])=>{const n=Math.max(0,Math.min(40,Math.floor(Number(d[k])||0)));for(let i=1;i<=n;i++){const id=k+'-'+i,x=byId[id]||{id,k,editor:'',st:'vagasra',at:'',_new:1};const y=Object.assign({},x);if(!y.cn)y.name=lbl+(n>1?' '+i:'');want.push(y);}});
  if((fl(d.x_foto)||Number(d.x_foto_n)>0)&&!(String(d.foto_db==null?'':d.foto_db).trim()!==''&&Number(d.foto_db)===0))want.push(byId['foto-1']||{id:'foto-1',k:'foto',name:'Fotók',editor:'',st:'vagasra',at:'',_new:1});
  const ids={};want.forEach(x=>{ids[x.id]=1;});cur.forEach(x=>{if(!ids[x.id]&&(x.st!=='vagasra'||x.link||(x.cm||[]).length||(x.vers||[]).length||x.fb||x.rvAt||x.okAt))want.push(x);});
  const cut=[...new Set((d.crew||[]).filter(a=>a.role==='Vágó').map(a=>a.crewId))];{const L=S._pcLater||{};want.forEach(x=>{if(L[d.id+'|'+x.id])x.nl=1;});}if(cut.length===1)want.forEach(x=>{if(x._new&&!x.editor&&x.k!=='foto'&&!x.nl)x.editor=cut[0];});
  return want;}
function boardCards(only){const me=boardMe(),f=S.boardCut||'';const out=[];   // only: egy projekt videói (a lezárt / Kész projekté is – pl. a naptárból megnyitva)
  S.projects.forEach(p0=>{if(only&&p0.id!==only)return;const pv=only&&(S.dirty||(typeof SAVE_PENDING!=='undefined'&&SAVE_PENDING[p0.id]>0))&&S.draft&&S.draft.id===p0.id&&S.projectId===p0.id&&!ro(),p=pv?Object.assign({},p0,S.draft,{videos:vidPreview(p0,S.draft)}):p0;   /* mentés előtt is a piszkozat kiosztása (kártyán választott vágó) látszik */if(p.status==='lemondva'||(p.status==='atadva'&&!only)||!Array.isArray(p.videos))return;p.videos.forEach(v=>{const ow=vidOwner(p,v);if(me&&ow!==me)return;if(!me&&f&&ow!==f)return;out.push({p,v,ow});});});
  return out;}
/* Sávos tábla: soronként egy projekt (határidő szerint, mint az idővonalon), oszloponként a vágás állapotai */
/* „Utómunkára vár” kártya a vágónál: nem nyílik meg ablak, csak ez a hint jelenik meg a kártyán (Ervin, 2026-12-01) */
const BD_START_HINT=drag=>'✂️ A kezdéshez húzd át az „Utómunka alatt” oszlopba'+(drag?' (vagy nyomd meg a → gombot)':'')+'.';
function boardLanes(cards,opt){opt=opt||{};const mgr=!ro()&&(isAdmin()||(S.me&&S.me.role==='editor')),T=todayISO();
  const showMod=cards.some(c=>c.v.st==='modositas'),allF=f=>cards.length>0&&cards.every(c=>vfOf(c.p)[f]),noCol={ellen:allF('ni')&&!cards.some(c=>c.v.st==='ellen'),leadva:allF('nc')&&!cards.some(c=>c.v.st==='leadva')},COLS=BOARD_COLS.filter(([k])=>(k!=='modositas'||showMod)&&!noCol[k]);   /* az Értékelés oszlop megszűnt (Ervin, 2026-12-18 – bele lehetett húzni a kártyákat): helyette a projekt fejlécében egy gomb / állapotjelző (rvChip) */
  const canMove=(c,to)=>bdAllowed(c.p,c.v,to);   // a vágó csak „Utómunka alatt” és „Belső ellenőrzés” oszlopba húzhat; az ügyfél-jóváhagyásba csak ügyvezető / termelési vezető
  const nextOf=(st,p)=>{const F=vfOf(p);return ({modositas:'vagas',vagasra:'vagas',vagas:F.ni?(F.nc?'jovahagyva':'leadva'):'ellen',ellen:mgr?(F.nc?'jovahagyva':'leadva'):''})[st]||'';};   /* jóváhagyás nélküli projektnél a kihagyott oszlop helyett a következőbe */
  const card=c=>{const nx=nextOf(c.v.st,c.p),nl=nx?(BOARD_COLS.find(x=>x[0]===nx)||[])[1]:'',drag=canMove(c,nx||c.v.st)||BOARD_COLS.some(x=>x[0]!==c.v.st&&canMove(c,x[0]));
    const rw=c.v.st==='vagasra'?rawWait(c.p,c.v):'';
    if(c.v._new)return `<div class="bd-card bd-new st-vagasra" data-tip="Mentéskor jön létre">${bdDelBtn(c,true)}<div class="bd-t">${esc(vNameShort(c.v,c.p))}</div><div class="bd-m"><span class="bd-who">${esc((c.v.k==='foto'?'📷 ':'✂️ ')+(nmShort((crewById(c.ow||c.v.editor)||{}).name||'')||'Kiosztásra vár'))}</span><span class="bd-newtag">új · mentéskor</span></div></div>`;
    return `<div class="bd-card st-${esc(c.v.st)}${c.v.link?' has-link':''}${rw?' bd-wait':''}"${rw?` data-tip="${esc(rw)}"`:!mgr&&c.v.st==='vagasra'?` data-tip="${esc(BD_START_HINT(drag))}"`:''}${drag?' draggable="true"':''} data-action="vid-view" data-pid="${esc(c.p.id)}" data-vid="${esc(c.v.id)}" data-bd-pid="${esc(c.p.id)}" data-bd-vid="${esc(c.v.id)}" data-bd-st="${esc(c.v.st)}">${bdDelBtn(c)}<div class="bd-t"${c.v.k==='foto'?'':` title="${esc(c.v.name)}"`}>${prChip(c.p,c.v,mgr)}${c.v.extD?'<span class="bd-ext" data-tip="Az ügyfél saját tárhelyére megy – leadáskor csak jelezni kell">📦</span> ':''}${esc(c.v.k==='foto'?'📷 Fotó utómunkája':vNameShort(c.v,c.p))}</div>${(()=>{const tg=(c.v.bw&&c.v.st==='vagasra'?'<span class="bd-brief" title="Az ügyfél briefjére vár">📝 Briefre vár</span>':'')+(mgr||nx?'':revPill(c.v))+seenPill(c.v);return tg?`<div class="bd-tags">${tg}</div>`:'';})()}
      ${mgr||nx?`<div class="bd-m">${mgr?`<span class="bd-who${S.draft&&S.draft.id===c.p.id&&!projLocked()&&c.v.st!=='jovahagyva'?' bd-who-ed':''}"${S.draft&&S.draft.id===c.p.id&&!projLocked()&&c.v.st!=='jovahagyva'?` data-action="bd-who" data-pid="${esc(c.p.id)}" data-vid="${esc(c.v.id)}" data-tip="Ki végzi? (kattints a módosításhoz)"`:''}>${esc((c.v.k==='foto'?'📷 ':'✂️ ')+(nmShort((crewById(c.ow)||{}).name||'')||'Kiosztásra vár'))}</span>`:''}${revPill(c.v)}${nx&&canMove(c,nx)?`<button type="button" class="bd-next" data-action="bd-move" data-pid="${esc(c.p.id)}" data-vid="${esc(c.v.id)}" data-st="${nx}" title="Tovább: ${esc(nl.replace(/^\S+\s/,''))}">→</button>`:''}${bdGearBtn(c)}</div>`:''}${typeof pcBdBar==='function'?pcBdBar(c.p.id,c.v.id):''}</div>`;};
  const byP=new Map();cards.forEach(c=>{if(!byP.has(c.p.id))byP.set(c.p.id,{p:c.p,L:[]});byP.get(c.p.id).L.push(c);});
  const lanes=[...byP.values()].sort((a,b)=>(prLane(a.L)-prLane(b.L))||String(dueDate(a.p)||'9999').localeCompare(String(dueDate(b.p)||'9999')));   /* a sürgősebb (1-es prioritású) munkát tartalmazó projekt kerül felülre, utána határidő szerint */
  const lane=({p,L})=>{const due=dueDate(p),di=dueInfo(p),done=L.filter(c=>c.v.st==='leadva'||c.v.st==='jovahagyva').length;
    const q=pr(p),st=q?addDays(q.end,1):T,tot=due&&validISO(st)?Math.max(1,diffDays(st,due)+1):0,left=due?diffDays(T,due):null;let pct=tot?Math.max(0,Math.min(100,Math.round((1-Math.max(0,left)/tot)*100))):0;
    let tone=left==null?'':left<0?'bad':left<=1?'bad':left<=3?'warn':'ok';
    if(L.length&&done===L.length){pct=100;tone='ok';}   // minden videó leadva: a sáv végigér és zöld
    const lbl=`${opt.noLink?`<b>${esc(p.name||'Névtelen projekt')}</b>`:`<button type="button" class="linkbtn bl-nm" data-action="open-project" data-id="${esc(p.id)}">${esc(p.name||'Névtelen projekt')}</button>`}
        <div class="bl-sub">${di?`<span class="statuspill p-${di.cls}">${esc(di.txt)}</span>`:''}<span class="bl-cnt">${done}/${L.length} leadva</span>${mgr?rvChip(p):''}</div>${tot?`<div class="bl-clock ${tone}" title="Határidő: ${esc(fmtDay(due))}"><i style="width:${pct}%"></i></div>`:''}`;if(opt.single)opt.headLbl=`<div class="bl-sub">${di?`<span class="statuspill p-${di.cls}">${esc(di.txt)}</span>`:''}<span class="bl-cnt">${done}/${L.length} leadva</span>${mgr?rvChip(p):''}</div>${tot?`<div class="bl-clock ${tone}" title="Határidő: ${esc(fmtDay(due))}"><i style="width:${pct}%"></i></div>`:''}`;
    return `<div class="bl-row" data-bl-pid="${esc(p.id)}"><div class="bl-lbl${opt.single?' bl-empty':''}">${opt.single?'':lbl}</div>
      ${COLS.map(([k])=>`<div class="bl-cell c-${k}" data-bd-col="${k}" data-bd-lane="${esc(p.id)}">${L.filter(c=>c.v.st===k).sort(prCmp).map(card).join('')}${k==='vagasra'&&mgr&&S.draft&&S.draft.id===p.id&&!projLocked()&&!document.querySelector('#modalRoot .bd-modal')?(()=>{try{return postCards(S.draft,false,svcLockOf(S.draft,'post'),{addOnly:true,mini:true});}catch(e){return '';}})():''}</div>`).join('')}</div>`;};
  const body=lanes.map(lane).join('');   /* egyetlen projekt (videótábla ablak): a projekt kártyája a fejléc sorába kerül */
  /* egy projekt táblája (projektoldal): a kártyát tartalmazó oszlop szélesebb, az üres keskenyebb – tableten is olvasható marad a kártya (Ervin, 2026-12-10) */
  /* (Ervin, 2026-12-10 később): az oszlopok mégis egyforma szélesek – a változó szélesség ki van kapcsolva */
  const tpl=false&&opt.single?COLS.map(([k])=>{const full=cards.some(c=>c.v.st===k)||(k==='vagasra'&&mgr&&!!S.draft&&lanes.some(x=>x.p.id===S.draft.id)&&!projLocked());return full?'minmax(150px,2.2fr)':'minmax(64px,1fr)';}).join(' '):'';
  return `<div class="bl${opt.single?' bl-single':''}" style="--bl-n:${COLS.length}${tpl?';--bl-tpl:'+tpl:''}"><div class="bl-row bl-head"><div class="bl-lbl${opt.headLbl?' bl-hl':''}">${opt.headLbl||''}${opt.head2||''}</div>${COLS.map(([k,l])=>{const n=k==='ertekeles'?lanes.filter(x=>['todo','remind'].includes(rvState(x.p))).length:cards.filter(c=>c.v.st===k).length;return `<div class="bl-h c-${k}"><span class="bl-ht" title="${esc(String(l).replace(/<[^>]+>/g,''))}">${l}</span><span class="bd-n">${n}</span></div>`;}).join('')}</div>${body}</div>`;}
/* ⭐ Értékelés oszlop: csak kézi küldés (2026-11-21). Állapot: '' (nincs minden videó jóváhagyva) · todo · sent · click · reviewed */
const REVIEW_URL='https://g.page/r/CTVRfe8K1Q20EBM/review';
const rvFold=x=>String(x||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').replace(/\b(kft|bt|zrt|nyrt|kkt|llc|ltd)\b/g,' ').replace(/\s+/g,' ').trim();
function rvReview(p){const k=rvFold(p.client);return k&&S.gbp&&(S.gbp.reviews||[]).find(r=>rvFold(r.client)===k)||null;}   // „Kft.” / „Kft” / ékezet eltérés sem számít
function rvState(p){const vs=(p.videos||[]).filter(v=>v.k!=='foto'||true);if(!vs.length||!vs.every(v=>v.st==='jovahagyva'))return '';if(rvReview(p))return 'reviewed';if(p.reviewAt&&!p.reviewRemAt&&S.gbp&&diffDays(String(p.reviewAt).slice(0,10),todayISO())>=7)return 'remind';if(p.reviewClick)return 'click';if(p.reviewAt)return 'sent';if(rvSib(p))return 'sib';return 'todo';}
/* ugyanattól az ügyféltől egy másik projektnél már kértünk értékelést (fél éven belül) – ilyenkor nem kérünk újra */
function rvSib(p){const k=String(p.client||'').trim().toLowerCase();if(!k)return null;return (S.projects||[]).filter(q=>q.id!==p.id&&String(q.client||'').trim().toLowerCase()===k&&(q.reviewAt||q.reviewClick)&&diffDays(String(q.reviewAt||q.reviewClick).slice(0,10),todayISO())<180).sort((a,b)=>String(b.reviewAt||b.reviewClick).localeCompare(String(a.reviewAt||a.reviewClick)))[0]||null;}   /* remind: 7 napja kértük, nem értékelt, még nem emlékeztettük */
/* Google-értékelés a projekt fejlécében: egy gomb (kérés) vagy egy kis állapotjelző – nem oszlop, így kártyát sem lehet bele húzni (Ervin, 2026-12-18) */
function rvChip(p){const st=rvState(p);if(!st)return '';const d=x=>esc(fmtMD(String(x).slice(0,10))),det=(id,cls,t,tip)=>`<button type="button" class="rv-chip${cls?' '+cls:''}" data-action="rv-detail" data-pid="${esc(id)}" data-tip="${esc(tip||'Részletek')}">${t}</button>`;
  if(st==='reviewed'){const r=rvReview(p);return det(p.id,'ok',`⭐ ${+r.stars===5?'★★★★★':'★'.repeat(+r.stars||0)} értékelt`,'Értékelt a Google-ben'+(r.author?': '+r.author:''));}
  if(st==='remind')return det(p.id,'warn','⏰ Emlékeztető javasolt','Kérve: '+fmtMD(String(p.reviewAt).slice(0,10)))+`<button type="button" class="rv-chip act" data-action="rv-send" data-pid="${esc(p.id)}" data-rem="1">Küldés</button>`;
  if(st==='click')return det(p.id,'','👆 Megnyitotta az értékelést · '+d(p.reviewClick));
  if(st==='sent')return det(p.id,'','✉️ Értékelést kértünk · '+d(p.reviewAt));
  if(st==='sib'){const q=rvSib(p);return det(q.id,'','✉️ Az ügyféltől már kértünk','Projekt: '+q.name);}
  if(typeof gbpCan==='function'&&gbpCan()&&!S.gbp&&typeof gbpLoad==='function')gbpLoad(false);
  return `<button type="button" class="rv-chip act" data-action="rv-send" data-pid="${esc(p.id)}">⭐ Értékelés kérése</button>`;}
function rvCard(p){if(typeof gbpCan==='function'&&gbpCan()&&!S.gbp&&typeof gbpLoad==='function')gbpLoad(false);const st=rvState(p);if(!st)return '';const d=x=>esc(fmtMD(String(x).slice(0,10)));
  if(st==='reviewed'){const r=rvReview(p);return `<div class="bd-card bd-rv ok rv-clk" data-action="rv-detail" data-pid="${esc(p.id)}" title="Részletek"><div class="bd-t">⭐ Értékelt a Google-ben</div><div class="bd-m"><span class="bd-who">${+r.stars===5?'<span class="rv-st5">★★★★★</span>':'★'.repeat(+r.stars||0)} · ${esc(r.author||'')}</span></div></div>`;}
  if(st==='remind')return `<div class="bd-card bd-rv remind rv-clk" data-action="rv-detail" data-pid="${esc(p.id)}" title="Részletek"><div class="bd-t">⏰ Emlékeztető javasolt</div><div class="bd-m"><span class="bd-who">kérve: ${d(p.reviewAt)}${p.reviewClick?' · megnyitotta: '+d(p.reviewClick):''}</span></div><button type="button" class="btn small primary" data-action="rv-send" data-pid="${esc(p.id)}" data-rem="1">⏰ Emlékeztető küldése</button></div>`;
  const remL=p.reviewRemAt==='nemkell'?' · emlékeztető: nem kell':p.reviewRemAt?' · emlékeztettük: '+d(p.reviewRemAt):'';
  if(st==='click')return `<div class="bd-card bd-rv rv-clk" data-action="rv-detail" data-pid="${esc(p.id)}" title="Részletek"><div class="bd-t">👆 Megnyitotta az értékelést</div><div class="bd-m"><span class="bd-who">${d(p.reviewClick)}${p.reviewAt?' · kérve: '+d(p.reviewAt):''}${remL}</span></div></div>`;
  if(st==='sent')return `<div class="bd-card bd-rv rv-clk" data-action="rv-detail" data-pid="${esc(p.id)}" title="Részletek"><div class="bd-t">✉️ Értékelést kértünk</div><div class="bd-m"><span class="bd-who">${d(p.reviewAt)}${remL}</span>${p.reviewRemAt?'':`<button type="button" class="linkbtn" data-action="rv-send" data-pid="${esc(p.id)}">Újra</button>`}</div></div>`;
  if(st==='sib'){const q=rvSib(p);return `<div class="bd-card bd-rv rv-clk" data-action="rv-detail" data-pid="${esc(q.id)}" title="Részletek"><div class="bd-t">✉️ Az ügyféltől már kértünk</div><div class="bd-m"><span class="bd-who">${esc(q.name)} · ${d(q.reviewAt||q.reviewClick)}</span></div></div>`;}
  return `<div class="bd-card bd-rv todo"><button type="button" class="btn small primary" data-action="rv-send" data-pid="${esc(p.id)}">⭐ Értékelés kérése</button></div>`;}
function viewCutBoard(){const me=boardMe(),mgr=!ro()&&(isAdmin()||(S.me&&S.me.role==='editor')),cards=boardCards();
  const cutters=mgr?(S.crew||[]).filter(c=>S.projects.some(p=>Array.isArray(p.videos)&&p.videos.some(v=>vidOwner(p,v)===c.id))).sort((a,b)=>String(a.name).localeCompare(String(b.name),'hu')):[];
  const filt=mgr?`<select class="inp" id="bd-cut" style="width:auto" data-cmb="Utómunka-felelős szerint…" data-cmb-hover="1"><option value="__all"${S.boardCut?'':' selected'}>Minden utómunka-felelős</option>${cutters.map(c=>`<option value="${esc(c.id)}"${S.boardCut===c.id?' selected':''}>${esc(c.name)}</option>`).join('')}</select>`:'';
  return `<div class="page-head"><div class="grow"><h2>Vágás</h2><p class="sub">${me?'A saját videóid':'Videók állapot szerint'}, projektenként a határidő sorrendjében · húzd át a kártyát a projekt sorában, vagy nyomd meg a → gombot</p></div>${filt}</div>
    ${cards.length?boardLanes(cards):`<div class="panel">${empty(me?'Most nincs vágandó videód.':'Nincs vágás alatt lévő videó.')}</div>`}`;}
/* Idővonal: a vágássáv alján a videók állapota színes szakaszokban */
const VPROG_ORDER=['jovahagyva','leadva','ellen','vagas','vagasra','modositas'];
function vidProg(p){const vs=(Array.isArray(p.videos)?p.videos:[]).filter(v=>!ro()||vidOwner(p,v)===boardMe());if(!vs.length)return null;
  const n=k=>vs.filter(v=>v.st===k).length,segs=VPROG_ORDER.map(k=>[k,n(k)]).filter(x=>x[1]);
  return {done:n('leadva')+n('jovahagyva'),ok:n('jovahagyva'),tot:vs.length,html:`<span class="tl-prog">${segs.map(([k,c])=>`<i class="vp-${k}" style="flex:${c}"></i>`).join('')}</span>`,tip:'\n\n🎞️ Videók állapota:\n'+VID_ST.filter(([k])=>n(k)).map(([k,l])=>'• '+l+': '+n(k)).join('\n')};}
function videosPanel(p){const vs=Array.isArray(p.videos)?p.videos:[];if(!vs.length||ro())return '';   // szakembernél nem kell (az Utómunka panel már mutatja)
  const mgr=!ro()&&(isAdmin()||(S.me&&S.me.role==='editor')),me=S.me&&S.me.crewId,lock=projLocked()||p.status==='atadva'||p.status==='lemondva';
  const done=vs.filter(v=>v.st==='leadva'||v.st==='jovahagyva').length,appr=vs.filter(v=>v.st==='jovahagyva').length;
  const cutters=(S.crew||[]).filter(c=>(c.roles||[]).includes('Vágó')||(p.crew||[]).some(a=>a.crewId===c.id&&a.role==='Vágó')).sort((a,b)=>String(a.name).localeCompare(String(b.name),'hu'));
  const rows=vs.map(v=>{
    const photo=v.k==='foto',who=vidOwner(p,v),own=!who||who===me,
      canSt=!lock&&(mgr||(own&&v.st!=='jovahagyva'&&v.st!=='modositas')),
      stOpts=(mgr?VID_ST:VID_ST.slice(0,4)).map(([k,l])=>`<option value="${k}"${k===v.st?' selected':''}>${l}</option>`).join('');
    const ed=photo?`<span>📷 ${esc((crewById(who)||{}).name||'Kiosztásra vár')}</span>`:
      mgr&&!lock?`<select class="inp" data-vid-ed="${esc(v.id)}" data-cmb="Vágó…"><option value="">— nincs vágó —</option>${cutters.map(c=>`<option value="${esc(c.id)}"${c.id===v.editor?' selected':''}>${esc(c.name)}</option>`).join('')}</select>`:`<span>${esc((crewById(who)||{}).name||'—')}</span>`;
    const stl=(VID_ST.find(x=>x[0]===v.st)||[,'Utómunkára vár'])[1],okv=v.st==='jovahagyva';
    const itemLabel=photo?'Fotók utómunkája':v.name;
    return `<div class="vid-row vr-${esc(v.st||'vagasra')}"><button type="button" class="vid-n" data-action="${v.link?'vid-view':'bd-lane'}" data-pid="${esc(p.id)}" data-vid="${esc(v.id)}" data-id="${esc(p.id)}">${v.link?'▶':photo?'📷':'🎞️'} ${esc(itemLabel)}</button><span class="vid-st">${okv?'<span class="tl-ok">✓</span> ':''}${esc(stl)}</span>${mgr||photo?`<span class="vid-ed">${ed}</span>`:who?`<span class="vid-ed muted">✂️ ${esc((crewById(who)||{}).name||'')}</span>`:''}</div>`;}).join('');
  const pct=vs.length?Math.round(done/vs.length*100):0;
  return `<section class="panel content vid-panel" id="proj-videos"><div class="vp-head"><h3>🎞️ Videók</h3><span class="vp-prog" title="${done}/${vs.length} leadva"><i style="width:${pct}%"></i></span><span class="vp-cnt">${done}/${vs.length} leadva${appr?` · ${appr} ✓`:''}</span><span class="vp-btns"><button type="button" class="btn outline small" data-action="bd-lane" data-id="${esc(p.id)}">📋 Videótábla</button><button type="button" class="btn outline small" data-action="proj-tl" data-id="${esc(p.id)}">🗓️ Idővonal</button></span></div>${typeof pnBox==='function'?pnBox(p.id):''}<div class="vid-list">${rows}</div></section>`;}
function roContentPanel(p){window._roKanban='';
  // A fotók utómunkájára beosztott fotós a vágóval azonos Kanban-hozzáférést kap a saját feladataihoz.
  const me=boardMe(),isEditor=!!me&&(crewPostWork(p,me)||(p.videos||[]).some(v=>vidOwner(p,v)===me));
  if(!isEditor){if(typeof pnBox==='function'&&!editOnly(p))window._roKanban=`<div class="panel content pn-solo">${pnBox('shoot:'+p.id)}</div>`;return '';}   /* operatőr: a vágói visszajelzés a forgatásáról neki is szól */
  const mineCards=(p.videos||[]).filter(v=>vidOwner(p,v)===me).map(v=>({p,v,ow:me}));
  const tasks=myPostTasks(p,me);
  const rows=tasks.map(t=>`<div class="op-row"><span class="op-n">${t.n}${t.k==='foto_db'?' db':'×'}</span><span class="op-l">${esc(t.label)}</span></div>`);
  if(rows.length&&p.x_rush)rows.push(`<div class="op-row"><span class="op-n">⚡</span><span class="op-l">Villámgyors kézbesítés</span></div>`);
  // terepi felvételek: miből dolgozhat a vágó (kamerák, interjúk, kreatív felvételek, fotó)
  const field=[];recRoomsOf(p).forEach((r,i)=>{const cs=roomCams(r);if(cs.length)field.push(`<b>${esc(roomName(r,i))}</b>: `+cs.map(c=>esc(c.label)+(num(r[c.k])>1?' ×'+num(r[c.k]):'')).join(', '));});
  if(p.er_creative)field.push('Kreatív kamera'+(camN(p,'er_creative')>1?' ×'+camN(p,'er_creative'):''));
  INT_FLAGS.forEach(c=>{if(p[c.k])field.push(esc(c.label));});
  EXTRAS.filter(e=>!['x_foto','x_rush','x_nyersTarolas','x_nyersVetel'].includes(e.k)&&p[e.k]).forEach(e=>field.push(esc(e.label)));
  if(fotoN(p)>0)field.push('Fotós a helyszínen'+(fotoN(p)>1?' ×'+fotoN(p):''));
  REC_LIVE.forEach(c=>{if(p[c.k])field.push(esc(c.label));});
  const due=dueDate(p),di=due?dueInfo(p):null,r=pr(p);
  const dueHtml=due?`<div class="cut-due${di&&di.cls!=='ok'?' late':''}"><span>📅 Utómunka leadási határideje</span><b>${esc(fmtDay(due))}</b>${cutLeft(p)&&p.status!=='atadva'?`<span class="cd-left">⏳ ${esc(cutLeft(p).txt)}</span>`:''}</div>`:'';
  const showField=!editOnly(p)&&field.length>0;   // nincs megadott terepi felvétel: a rész nem jelenik meg (a forgatás napja az utómunka alatt)
  /* egy szekció (Ervin, 2026-12-04 – redundancia): határidő + terepi felvételek + a saját kanban; a külön „Utómunka anyagok” lista kimarad */
  window._roKanban=`<section class="panel content crew-board-panel"><h3>✂️ Utómunka</h3>${dueHtml}${typeof pnBox==='function'&&!editOnly(p)?pnBox('shoot:'+p.id):''}${p.x_rush&&tasks.length?'<p class="hint" style="margin:8px 0 0">⚡ Villámgyors kézbesítés</p>':''}${mineCards.length?`<div class="crew-board-scroll">${boardLanes(mineCards,{noLink:true,single:true})}</div>`:`<p class="hint" style="margin:10px 0 0">${postTasks(p).length?'Ehhez a projekthez még nincs hozzád rendelt utómunka.':'Ehhez a projekthez nincs megrendelt utómunka.'}</p>`}</section>`;
  return `${videosPanel(p)}`;   /* a fenti szekció a Stáb és eszközök alatt jelenik meg */   /* a kanban a Stáb és eszközök alá kerül (Ervin, 2026-12-04) */

}
/* Tartalmak témánként: minden téma egy kártya – bal oldalt a helyszíni feladat, jobb oldalt a hozzá tartozó utómunka.
   Csak a kiválasztott tételek látszanak, a többi a „+ hozzáadás” alatt; a csukott kártya fejlécében címkéken az összefoglaló. */
/* Felelős választó egy kiválasztott szolgáltatáshoz: terepi feladat → szakember(ek), utómunka → egy vágó. A választott ember a szereppel a stábba is bekerül. */
/* Zárolt (véglegesített) csapatnál a név / „nincs beosztva” gomb: kattintásra a „Csapat módosítása”, utána rögtön lenyílik a választó */
function svcUnlockBtn(p,attr,txt,none){const can=!ro()&&!projLocked()&&!crewPast(p)&&!!S.draft&&S.draft.id===p.id&&crewLocked(p);
  return can?`<button type="button" class="op-cut op-unl${none?' none':''}" data-action="svc-unlock" ${attr} data-tip="A csapat véglegesítve van – kattints a módosításhoz">${esc(txt)} ▾</button>`:`<span class="op-cut${none?' none':''}">${esc(txt)}</span>`;}
function svcCanPost(p){return !ro()&&!projLocked()&&crewPast(p)&&!!S.draft&&S.draft.id===p.id;}   /* lezajlott rendezvény: az utómunkás (vágó) még kijelölhető – utólag kért extra videóhoz */
function pastField(p){return !!p&&crewPast(p)&&(!!(S.pastField||{})[p.id]||!!svcEditMap('field')[p.id]);}   // a Szolgáltatások lakatjának feloldása is ide számít   /* lezajlott rendezvény: a helyszínen kért, már teljesített feladat utólagos rögzítése – csak a már ott dolgozó stábhoz (Ervin, 2026-11-28) */
function svcCanField(p){return svcCan(p)||(pastField(p)&&!ro()&&!projLocked()&&!!S.draft&&S.draft.id===p.id);}
function svcCan(p){return !ro()&&!projLocked()&&!crewLocked(p)&&!crewPast(p)&&!!S.draft&&S.draft.id===p.id;}
function fieldAsg(p,k,role,label,n,only){const ids=slotOwners(p,k),nm=id=>(crewById(id)||{}).name||'?',slots=Math.max(1,n||1,ids.length);
  /* Egyetlen szóba jöhető ember a projekten (pl. egy operatőr): magától őt osztjuk be a feladatra (Dávid, 2026-12-05 – „ez lehet automatikus”) */
  if(S.draft&&S.draft.id===p.id&&!ro()&&typeof fieldHealQ==='function')fieldHealQ(p.id);
  if(!ids.length&&(only==null||only===0)&&k!=='x_vago'&&S.draft&&S.draft.id===p.id&&!ro()){const el=[...new Set((p.crew||[]).filter(a=>a.role===role||(role==='Operatőr'&&isOpRole(a.role))).map(a=>a.crewId).concat(role==='Operatőr'&&p.lead&&!(p.crew||[]).some(a=>a.crewId!==p.lead&&isOpRole(a.role))&&(p.crew||[]).some(a=>a.crewId===p.lead&&isOpRole(a.role))?[p.lead]:[]))];
    if(el.length===1&&typeof fieldAutoQ==='function')fieldAutoQ(p.id,k,role,label,el[0]);}   // annyi választó, ahány ember kell (pl. 2 kamera → 2 operatőr)
  if(!svcCanField(p))return svcUnlockBtn(p,`data-pick="f:${esc(k)}"`,ids.length?'👥 '+ids.map(nm).join(', '):'👥 nincs beosztva',!ids.length);
  const onPr=new Set([p.lead].concat((p.crew||[]).map(a=>a.crewId)).filter(Boolean)),all=(S.crew||[]).filter(c=>!pastField(p)||svcCan(p)||onPr.has(c.id)).slice().sort((x,y)=>prioNum(x)-prioNum(y)||x.name.localeCompare(y.name,'hu'));   // utólagos rögzítésnél csak a helyszínen dolgozók
  (window.SLOT_ROLE||(window.SLOT_ROLE={}))[k]=opRoleFor(k,role);(window.SLOT_LABEL||(window.SLOT_LABEL={}))[k]=String(label||'');   /* melyik feladathoz milyen szerepkör kell – a szerepkör levételekor a feladat is lekerül róla */
  const sel=i=>{const cur=ids[i]||'',free=all.filter(c=>c.id===cur||!ids.includes(c.id)),strict=k==='x_vago'||k==='x_foto',onP=new Set((p.crew||[]).filter(a=>a.role===role||(role==='Operatőr'&&isOpRole(a.role))).map(a=>a.crewId).concat(role==='Operatőr'&&p.lead?[p.lead]:[])),here=strict?[]:free.filter(c=>onP.has(c.id)),fit=free.filter(c=>!here.includes(c)&&((c.roles||[]).includes(role)||(strict&&c.id===cur))),rest=strict?[]:free.filter(c=>!here.includes(c)&&!(c.roles||[]).includes(role)),o=c=>`<option value="${esc(c.id)}"${c.id===cur?' selected':''}>${esc(c.name)}</option>`;
    const ph='👥 '+role.toLowerCase()+(/_op$/.test(k)?'':' kiválasztása');
    return `<select class="inp op-cutsel${cur?'':' none'}" data-cmb="${esc(ph)}" data-cmb-sub="crew" data-cmb-cls="op-cutsel${cur?'':' none'}" data-os-slot="${esc(k)}" data-i="${i}" data-role="${esc(role)}" data-label="${esc(label)}" aria-label="${esc(label)}: ${esc(role.toLowerCase())}"><option value=""${cur?' data-keep="1"':''}>${cur?'— senki (levétel) —':esc(ph)}</option>${here.length?`<optgroup label="Már a projekten">${here.map(o).join('')}</optgroup>`:''}${fit.length?`<optgroup label="${esc(role)}">${fit.map(o).join('')}</optgroup>`:''}${rest.length?`<optgroup label="Egyéb munkatársak">${rest.map(o).join('')}</optgroup>`:''}</select>`;};
  if(only!=null)return sel(only);   // egyetlen választó (pl. a 2. kreatív kamera saját sorában)
  return Array.from({length:slots},(_,i)=>sel(i)).join('');}
function cutAsg(p,k){const o=k==='er_post_n'&&erSplit(p)?[...new Set(erKeys(p).flatMap(x=>taskOwners(p,x)))]:taskOwners(p,k),cutters=cutterIds(p),FO=k==='foto_db',rl=FO?['Fotós']:['Vágó'];   // a fotók utómunkáját csak fotós végezheti
  if(!(svcCan(p)||svcCanPost(p)))return svcUnlockBtn(p,`data-pick="c:${esc(k)}"`,o.length?(k==='foto_db'?'📷 ':'✂️ ')+o.map(id=>(crewById(id)||{}).name||'?').join(', '):(k==='foto_db'?'📷 nincs fotós':'✂️ nincs vágóhoz rendelve'),!o.length);
  const all=(S.crew||[]).filter(c=>(c.roles||[]).some(r=>rl.includes(r))||(!FO&&cutters.includes(c.id))||o.includes(c.id)).sort((x,y)=>prioNum(x)-prioNum(y)||x.name.localeCompare(y.name,'hu'));
  const ic=FO?'📷':'✂️',ph=ic+(FO?' fotós kiválasztása':' vágó kiválasztása');
  return `<select class="inp op-cutsel${o.length?'':' none'}" data-cmb="${ph}" data-cmb-sub="crew" data-cmb-cls="op-cutsel${o.length?'':' none'}" data-os-cut="${k}" aria-label="${FO?'Fotós':'Vágó'}"><option value="">${ph}</option>${all.map(c=>`<option value="${esc(c.id)}"${o[0]===c.id?' selected':''}>${ic} ${esc(c.name)}</option>`).join('')}</select>`;}
/* egy kártya (videó) vágója – kártyánként választható (Ervin, 2026-12-02) */
function unitAsg(p,k,i){const o=unitOwner(p,k,i),cutters=cutterIds(p),nm=id=>(crewById(id)||{}).name||'?';
  if(!(svcCan(p)||svcCanPost(p)))return svcUnlockBtn(p,`data-pick="u:${esc(k)}:${i}"`,o?'✂️ '+nm(o):'✂️ nincs vágóhoz rendelve',!o);
  const all=(S.crew||[]).filter(c=>(c.roles||[]).includes('Vágó')||cutters.includes(c.id)||c.id===o).sort((x,y)=>prioNum(x)-prioNum(y)||x.name.localeCompare(y.name,'hu')),ph='✂️ vágó kiválasztása';
  return `<select class="inp op-cutsel${o?'':' none'}" data-cmb="${ph}" data-cmb-sub="crew" data-cmb-cls="op-cutsel${o?'':' none'}" data-os-unit="${esc(k)}" data-i="${i}" aria-label="Vágó"><option value="">${o?'— senki (levétel) —':ph}</option>${all.map(c=>`<option value="${esc(c.id)}"${o===c.id?' selected':''}>✂️ ${esc(c.name)}</option>`).join('')}</select>`;}
/* mai projektek kerete: a táblázat fölé rajzolt réteg, így a táblázat elrendezése nem változik */
function ptFrames(){document.querySelectorAll('.pt-tf-ov').forEach(e=>e.remove());let pill=true;
  document.querySelectorAll('#view tr.pt-tf-first').forEach(a=>{const tb=a.closest('table'),w=tb&&tb.parentElement;if(!w)return;let b=a;while(b&&!b.classList.contains('pt-tf-last')){b=b.nextElementSibling;}if(!b)b=a;
    w.classList.add('pt-has-tf');w.style.overflowX=tb.scrollWidth<=w.clientWidth+1?'hidden':'';   /* a keret a szegélyre is ráfed – ettől ne legyen vízszintesen görgethető a lista */const wr=w.getBoundingClientRect(),ra=a.getBoundingClientRect(),rb=b.getBoundingClientRect(),tr=tb.getBoundingClientRect();
    const o=document.createElement('div');o.className='pt-tf-ov';o.style.cssText=`left:${w.scrollLeft-w.clientLeft}px;top:${Math.round(ra.top-wr.top-w.clientTop+w.scrollTop)-1}px;width:${w.offsetWidth}px;height:${Math.round(rb.bottom-ra.top)+1}px`;   /* fent is ráfed az előző sor elválasztó vonalára (lent a saját sorvonalát fedi) – így a keret körben egyforma vastag */
    if(pill){pill=false;o.innerHTML=`<span class="pt-tf-pill">📍 Ma · ${esc(fmtDay(todayISO()))} · <span class="pt-clock">${nowHM()}</span></span>`;}w.appendChild(o);});}
window.addEventListener('resize',()=>{clearTimeout(window._ptfT);window._ptfT=setTimeout(()=>{if(document.querySelector('#view tr.pt-tf-first'))ptFrames();},120);});
/* a „Ma” sávon a pontos idő, percenként frissül */
function nowHM(){const d=new Date();return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');}
setInterval(()=>document.querySelectorAll('.pt-clock').forEach(e=>{e.textContent=nowHM();}),15000);
/* Meghívó után a szakember feladatai zárolva: aki már meghívót kapott / elfogadta, annak a vágnivalói (Utómunka) és terepi feladatai
   csak a „Módosítás” gombbal szerkeszthetők; mentéskor a háttér e-mailben értesíti a változásról (saveProject_ → taskNotice_). */
const invActive=(p,cid)=>{const iv=(p.invites||{})[cid];return !!iv&&!iv.pre&&(iv.st==='yes'||(iv.st==='invited'&&!!iv.at));};
/* régi adat: a projekten még sima „Operatőr” szerepkör – a kártyán a terepi feladatából adódó típus látszik (az adat a következő kiosztáskor cserélődik) */
function opShow(p,cid,r){if(r!=='Operatőr')return r;const held=(p.crew||[]).filter(a=>a.crewId===cid&&a.role!=='Operatőr').map(a=>a.role),EX=(typeof EXTRAS!=='undefined'?EXTRAS:[]).concat(typeof TECH!=='undefined'?TECH:[]);
  const rs=(editTasksOf(p)[cid]||[]).filter(x=>/^f_/.test(x)).map(k=>{const kk=k.slice(2),sr=(window.SLOT_ROLE||{})[kk]||(EX.find(e=>e.k===kk)||{}).role;return sr&&sr!=='Operatőr'?sr:opRoleFor(kk,'Operatőr');});
  return rs.find(x=>!held.includes(x))||r;}   // az a feladat számít, amelyhez még nincs külön szerepköre (pl. kreatív mellé interjú)
const svcEditMap=kind=>kind==='post'?(S.postEdit=S.postEdit||{}):kind==='basic'?(S.basicEdit=S.basicEdit||{}):(S.fieldEdit=S.fieldEdit||{});
/* az Alapadatok mindig zárva nyílik (véletlen átírás ellen) – a még nem mentett (új) projekt kivétel; a többi szakasz csak meghívott esetén zár */
const basicAlways=(p,kind)=>kind==='basic'&&!!projById(p.id);
function svcLockOf(p,kind){if(ro()||projLocked()||svcEditMap(kind)[p.id])return {on:false,who:[],open:!ro()&&!projLocked()&&(svcLockWho(p,kind).length>0||basicAlways(p,kind))};
  const who=svcLockWho(p,kind);return {on:who.length>0||basicAlways(p,kind),who,open:false};}
function svcLockWho(p,kind){const et=editTasksOf(p);
  if(kind==='basic')return [...new Set([p.lead].concat((p.crew||[]).map(a=>a.crewId)).filter(Boolean))].filter(id=>invActive(p,id));   // időpont, helyszín: mindenkit érint, aki már meghívót kapott
  const ids=kind==='post'?cutterIds(p):[...new Set([p.lead].concat((p.crew||[]).map(a=>a.crewId)).filter(Boolean))].filter(id=>(et[id]||[]).some(k=>/^f_/.test(k)));
  return ids.filter(id=>invActive(p,id));}
/* zár ikonok: nyitott állapotban jól láthatóan nyitott lakat (a 🔓 emoji kis méretben zártnak látszik) */
const LOCK_SVG='<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><rect x="4.5" y="10.5" width="15" height="10.5" rx="2.2" fill="#d9a520" stroke="#9a6b00" stroke-width="1.4"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" fill="none" stroke="#6b7684" stroke-width="2.2" stroke-linecap="round"/></svg>',UNLOCK_SVG='<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><rect x="4.5" y="10.5" width="15" height="10.5" rx="2.2" fill="#7cc79a" stroke="#2e8b57" stroke-width="1.4"/><path d="M8 10.5V6.5a4 4 0 0 1 7.6-1.7" fill="none" stroke="#6b7684" stroke-width="2.2" stroke-linecap="round"/></svg>';
function svcLockBar(p,kind,lk){const nm=id=>huFirst(String((crewById(id)||{}).name||'?')),who=lk.on?lk.who:svcLockWho(p,kind);if(ro()||projLocked())return '';
  if(!who.length){if(!basicAlways(p,kind))return '';   // senki nincs meghívva: egyszerű zár, értesítő nélkül
    return lk.on?`<button class="lock-badge sec-lock" type="button" data-action="svc-lock-open" data-k="${kind}" aria-label="Zárolva" data-tip="Az alapadatok zárolva, hogy véletlenül se íródjanak át. Kattints a módosításhoz.">${LOCK_SVG}</button>`
      :`<button class="lock-badge sec-lock open" type="button" data-action="svc-lock-close" data-k="${kind}" aria-label="Visszazárás" data-tip="Szerkeszthető – kattints a visszazáráshoz.">${UNLOCK_SVG}</button>`;}
  const ws=who.map(id=>{const iv=(p.invites||{})[id];return nm(id)+' '+(iv.st==='yes'?'elfogadta':'megkapta');}).join(', '),what=kind==='post'?'a vágnivalók':kind==='basic'?'az alapadatok (időpont, helyszín)':'a terepi feladatok';
  /* csak egy kis lakat a szakasz jobb felső sarkában (mint a stábkártyán); rámutatva a magyarázat, kattintva feloldás / visszazárás */
  return lk.on?`<button class="lock-badge sec-lock" type="button" data-action="svc-lock-open" data-k="${kind}" aria-label="Zárolva" data-tip="${esc(ws+' a meghívót – '+what+' zárolva. Kattints a módosításhoz.')}">${LOCK_SVG}</button>`
    :`<button class="lock-badge sec-lock open" type="button" data-action="svc-lock-close" data-k="${kind}" aria-label="Visszazárás" data-tip="${esc('Szerkeszthető – '+ws+' a meghívót. Mentés előtt megmutatjuk az értesítő e-mailt. Kattints a visszazáráshoz.')}">${UNLOCK_SVG}</button>`;}
/* Stáb és eszközök: a forgatás előtti utolsó 3 napban, illetve a Helyszíni munkától kezdve zárva nyílik – a módosítás (új ember, szerepkör, eszköz) egy kattintás és megerősítés után */
function crewLockNeed(p){if(ro()||projLocked()||!p||!projById(p.id)||['atadva','lemondva'].includes(p.status)||crewPast(p))return '';   /* lezajlott rendezvénynél a helyszíni stáb már amúgy sem módosítható – nincs lakat */const T=todayISO(),r=pr(p);
  if(['helyszin','utomunka','leadva','jovahagyas'].includes(p.status))return 'site';if(r&&r.end>=T&&diffDays(T,r.start)<=3)return 'soon';return '';}
function crewLockOf(p){if(!ro()&&!projLocked()&&p&&projById(p.id)&&crewPast(p)&&!['lemondva'].includes(p.status)){const open=crewPastOpen(p);   /* lezajlott rendezvény: saját lakat (utólagos javításhoz) */
    return {on:!open,btn:open?`<button class="lock-badge sec-lock open" type="button" data-action="crew-past-close" aria-label="Visszazárás" data-tip="A rendezvény már lezajlott – a stáb utólag szerkeszthető. Kattints a visszazáráshoz.">${UNLOCK_SVG}</button>`
      :`<button class="lock-badge sec-lock" type="button" data-action="crew-past-open" aria-label="Zárolva" data-tip="A rendezvény már lezajlott – a stáb és az eszközök zárolva. Kattints az utólagos módosításhoz.">${LOCK_SVG}</button>`};}
  const why=crewLockNeed(p),acc=!ro()&&!projLocked()&&!crewPast(p)&&Object.keys(p.invites||{}).some(k=>{const iv=p.invites[k];return iv&&!iv.pre&&iv.st==='yes'&&iv.via!=='self';});if(!why&&!acc)return {on:false,btn:''};const open=!!(S.crewEdit||{})[p.id];
  const r=pr(p),d=r?diffDays(todayISO(),r.start):null,when=!why?'Van, aki már elfogadta a meghívót (az eszközei zárolva)':why==='site'?'A projekt már a helyszíni munkánál tart':d<=0?'Ma van a forgatás':d===1?'Holnap lesz a forgatás':d+' nap múlva lesz a forgatás';
  return {on:!open&&!!why,btn:open?`<button class="lock-badge sec-lock open" type="button" data-action="crew-lock-close" aria-label="Visszazárás" data-tip="${esc(when+' – a stáb szerkeszthető. Kattints a visszazáráshoz.')}">${UNLOCK_SVG}</button>`
    :`<button class="lock-badge sec-lock" type="button" data-action="crew-lock-open" aria-label="Zárolva" data-tip="${esc(when+' – a stáb zárolva, hogy véletlenül se változzon. Kattints a módosításhoz.')}">${LOCK_SVG}</button>`};}
/* Szolgáltatások: egyetlen lakat a panel jobb felső sarkában (mint az Alapadatoknál) – a terepi feladatokat és az utómunkát együtt zárja / nyitja */
function svcLockBoth(p,L){if(ro()||projLocked())return '';const nm=id=>huFirst(String((crewById(id)||{}).name||'?'));
  const act=L.filter(([k,lk])=>lk.on||lk.open);if(!act.length)return '';const ks=L.map(x=>x[0]).join(','),on=act.some(([k,lk])=>lk.on);
  const who=[...new Set(act.flatMap(([k,lk])=>lk.on?lk.who:svcLockWho(p,k)))],ws=who.map(id=>{const iv=(p.invites||{})[id]||{};return nm(id)+' '+(iv.st==='yes'?'elfogadta':'megkapta');}).join(', ');
  return on?`<button class="lock-badge sec-lock" type="button" data-action="svc-lock-open" data-k="${ks}" aria-label="Zárolva" data-tip="${esc(ws+' a meghívót – a feladatok zárolva. Kattints a módosításhoz.')}">${LOCK_SVG}</button>`
    :`<button class="lock-badge sec-lock open" type="button" data-action="svc-lock-close" data-k="${ks}" aria-label="Visszazárás" data-tip="${esc('Szerkeszthető – '+ws+' a meghívót. Mentés előtt megmutatjuk az értesítő e-mailt. Kattints a visszazáráshoz.')}">${UNLOCK_SVG}</button>`;}
/* ===== Utómunka kártyákon (Ervin, 2026-12-02) =====
   A megrendelt utómunka minden darabja egy kártya – ugyanaz, ami az Utómunka táblán (kanban) megjelenik. Egyetlen adatforrás: a darabszámok
   (er_post_n, short60 …) adják a kártyákat (háttér: videosEnsure_, felület: vidPreview), így a díjazás, az ajánlat és a tábla is ugyanebből dolgozik.
   ＋ menü: eggyel több darab (új kártya); ✕: eggyel kevesebb – csak a fajta utolsó, még el nem kezdett kártyáján (a megkezdett munka nem törölhető).
   A vágó kártyánként választható (editTasks: v_<fajta>_<sorszám>, ld. core.js unitOwner). */
/* kategóriák és alkategóriák az „Utómunka hozzáadása” kártyán (a stáb „Szerepkör hozzáadása” kártyájának mintájára) */
const POST_CATS=[
  {key:'rec',title:'🎙️ Előadás utómunkája',tag:'Előadás',items:['er_post_n','er_summary','er_clips','er_subs']},
  {key:'krea',title:'🎞️ Kreatív tartalmak',tag:'Kreatív',items:['aftermovie','short60','short30','short15','x_rush']},
  {key:'int',title:'🎤 Interjúk / imázsfilmek',tag:'Interjú',items:['int_sarok','interju','int_resztvevo']},
  {key:'foto',title:'📷 Fotó utómunkája',tag:'Fotó',items:['foto_db']},
  {key:'raw',title:'📦 Nyersanyag',tag:'Nyersanyag',items:['x_nyersVetel','x_nyersTarolas']}];
const pcItem=k=>REC_COUNTS.concat(DELIVERABLES).find(x=>x.k===k);
const pcCount=(p,k)=>k==='er_post_n'?postN(p):num(p[k]);
/* a kártyákon és a hozzáadásnál egyes számban (Ervin, 2026-12-02) */
const PC_LBL={er_post_n:'Előadás utómunkája (helyszínenként)',er_summary:'Rövid összefoglaló videó az előadás anyagából',er_clips:'Kivágás (40–60 mp short videó)',er_subs:'Feliratozás (videónként)',int_sarok:'Interjúsarok videó',interju:'Kiállítói videó (imázsfilm)',int_resztvevo:'Interjú',foto_db:'Fotó utómunkája',x_nyersVetel:'Nyersanyag átadása',x_nyersTarolas:'Nyersanyag tárolása 5 évig'};
const pcLabel=k=>PC_LBL[k]||(pcItem(k)||EXTRAS.find(e=>e.k===k)||{}).label||k;
/* hozzáadható-e még (a villámgyors kézbesítés az ajánlatból jön – itt csak levehető; fotó-utómunka csak helyszíni fotózással) */
function pcCanAdd(p,k){if(k==='x_rush')return false;if(k==='x_nyersVetel'||k==='x_nyersTarolas')return !p[k];if(k==='er_subs')return !num(p[k]);if(k==='foto_db')return !fotoDb(p);   /* helyszíni fotózás nélkül is: hozzáadáskor a fotós is bekerül a terepi feladatok közé */const it=pcItem(k);return !!it&&pcCount(p,k)<it.max;}
const vidStarted=v=>!!v&&(v.st!=='vagasra'||!!v.link||(v.cm||[]).length>0||(v.vers||[]).length>0||!!v.fb||!!v.rvAt||!!v.okAt);
/* a kártyák listája: szerkesztés közben a mentés előtti állapot (ugyanaz az előnézet, mint a táblán) */
function pcVideos(p){const saved=projById(p.id),ed=S.draft&&S.draft.id===p.id&&!ro();let L=ed?vidPreview(saved||{videos:[]},p):(Array.isArray(p.videos)?p.videos:[]);
  if(p.er_post&&!num(p.er_post_n)&&!L.some(v=>v.k==='er_post_n'))L=[{id:'er_post_n-1',k:'er_post_n',name:'Előadás utómunkája',st:'vagasra',editor:'',_old:1}].concat(L);   // régi adat: pipa, darabszám nélkül
  return L;}
/* kinek kell választani szakembert az új kártyához: videók (vágó), fotók (fotós), nyersanyag átadása (a projekt egy munkatársa) */
const pcNeedsWho=k=>k==='foto_db'||k==='x_nyersVetel'||k==='er_post_n'||unitIsKind(k);
/* nyersanyag átadása: ki adja át (editTasks: v_nyers) */
function nyersOwner(p){const et=editTasksOf(p),on=new Set([p.lead].concat((p.crew||[]).map(a=>a.crewId)).filter(Boolean));return Object.keys(et).find(id=>on.has(id)&&Array.isArray(et[id])&&et[id].includes('v_nyers'))||'';}
function pcWhoList(p,k){const cut=cutterIds(p),on=new Set([p.lead].concat((p.crew||[]).map(a=>a.crewId)).filter(Boolean)),srt=(x,y)=>prioNum(x)-prioNum(y)||x.name.localeCompare(y.name,'hu'),act=(S.crew||[]).filter(c=>!c.archived);
  if(k==='x_nyersVetel')return act.filter(c=>on.has(c.id)).sort(srt);
  if(k==='foto_db')return act.filter(c=>(c.roles||[]).includes('Fotós')||(p.crew||[]).some(a=>a.crewId===c.id&&a.role==='Fotós')).sort(srt);
  return act.filter(c=>(c.roles||[]).includes('Vágó')||cut.includes(c.id)).sort(srt);}
function nyersAsg(p){const o=nyersOwner(p),nm=id=>(crewById(id)||{}).name||'?';
  if(!(svcCan(p)||svcCanPost(p)))return svcUnlockBtn(p,'data-pick="n:x_nyersVetel"',o?'👤 '+nm(o):'👤 nincs kiválasztva',!o);
  const L=pcWhoList(p,'x_nyersVetel'),ph='👤 ki adja át?';
  return `<select class="inp op-cutsel${o?'':' none'}" data-cmb="${ph}" data-cmb-sub="crew" data-cmb-cls="op-cutsel${o?'':' none'}" data-os-nyers="1" aria-label="Ki adja át a nyersanyagot"><option value="">${o?'— senki (levétel) —':ph}</option>${L.map(c=>`<option value="${esc(c.id)}"${o===c.id?' selected':''}>👤 ${esc(c.name)}</option>`).join('')}</select>${L.length?'':'<span class="hint">Előbb vegyél fel munkatársat a stábba.</span>'}`;}
function postCards(p,dis,lkP,opt){opt=opt||{};const L=pcVideos(p),RR=recRoomsOf(p),lock=dis||lkP.on,pv={videos:L},catOf=k=>POST_CATS.find(c=>c.items.includes(k==='foto'?'foto_db':k))||{};
  const xBtn=(k,lbl)=>lock?'':`<button class="pcrew-del pc-x" type="button" data-action="pc-del" data-k="${esc(k)}" aria-label="${esc(lbl)} törlése" data-tip="Kártya törlése">×</button>`;
  const shell=(k,nm,sub,inner,o)=>{o=o||{};const c=catOf(k);return `<div class="pcrew pos-card pc-card${o.isNew?' pc-new':''}${o.st?' st-'+esc(o.st):''}"${o.tip?` data-tip="${esc(o.tip)}"`:''}><span class="pos-h ${k==='foto'||k==='foto_db'?'pt-photo':'pt-cut'}">${esc(c.tag||'Utómunka')}</span>${o.x?xBtn(k,nm):''}<div class="pc-name"><b${o.ren?` class="pc-nm" data-action="pc-rename" data-vid="${esc(o.ren)}" data-tip="Átnevezés"`:''}>${esc(nm)}</b>${sub?`<small>${esc(sub)}</small>`:''}</div>${inner||''}${o.isNew?'<span class="bd-newtag pc-newtag">új · mentéskor jön létre</span>':''}</div>`;};
  const stepper=(k,n,mx,act,min)=>`<div class="stepper"><button type="button" data-action="${act}" data-k="${k}" data-d="-1" aria-label="kevesebb"${n<=min||lock?' disabled':''}>−</button><input class="step-in" type="text" inputmode="numeric" pattern="[0-9]*" data-step-k="${k}" data-min="0" data-max="${mx}" aria-label="${esc(pcLabel(k))} (db)" value="${n}"${lock?' disabled':''}><button type="button" data-action="${act}" data-k="${k}" data-d="1" aria-label="több"${n>=mx||lock?' disabled':''}>+</button></div>`;
  const vCard=v=>{const tk=v.k==='foto'?'foto_db':vidTaskKey(p,v),idx=Number(String(v.id).split('-').pop())||1,n=pcCount(p,v.k),over=v.k!=='foto'&&!v._old&&idx>n,last=!over&&v.k!=='foto'&&idx===n&&!vidStarted(v);
    if(v.k==='foto'&&!fotoDb(p))return '';   // helyszíni fotózás, de nincs kért fotó-utómunka: a ＋ kártyán vehető fel
    const sub=v.k==='er_post_n'&&erSplit(p)&&RR[idx-1]?roomName(RR[idx-1],idx-1):'',pend=(S._pcNm||{})[p.id+'|'+v.id],nm=v.k==='foto'?'Fotó utómunkája':pend||vNameShort(v,pv);
    const tip=over?'A megrendelt darabszámon felül – már elkezdett munka, ezért megmarad':vidStarted(v)&&v.k!=='foto'?'Már elkezdődött – nem törölhető':'';
    const inner=(v.k==='foto'?`<div class="pc-row"><span>${fotoDb(p)} db fotó</span>${stepper('foto_db',fotoDb(p),FOTO_MAX,'foto-step',FOTO_STEP)}</div>`:'')+`<div class="pc-asg">${unitIsKind(v.k)?unitAsg(p,v.k,idx):cutAsg(p,tk)}</div>`;
    return shell(v.k,nm,sub,inner,{x:last||(v.k==='foto'&&!lock),st:v.st||'vagasra',isNew:!!v._new,tip,ren:v.k!=='foto'&&!ro()&&(isAdmin()||(S.me&&S.me.role==='editor'))?v.id:''});};
  const order=POST_CATS.flatMap(c=>c.items).map(k=>k==='foto_db'?'foto':k),pos=v=>order.indexOf(v.k),ix=v=>Number(String(v.id).split('-').pop())||0;
  const vs=L.filter(v=>pos(v)>=0).sort((a,b)=>pos(a)-pos(b)||ix(a)-ix(b));
  if(opt.vid){const v=vs.find(x=>x.id===opt.vid);return v?vCard(v):'';}   /* a videótábla kártyájáról nyíló kis ablak: ugyanez a kártya (vágó, darabszám, törlés) */
  const ex=[];if(num(p.er_subs)>0)ex.push({k:'er_subs',h:shell('er_subs','Feliratozás','',`<div class="pc-row"><span>hány videóhoz</span>${stepper('er_subs',num(p.er_subs),pcItem('er_subs').max,'rec-step',1)}</div>`,{x:true})});
  ['x_rush','x_nyersVetel','x_nyersTarolas'].forEach(k=>{if(p[k])ex.push({k,h:shell(k,pcLabel(k),'',k==='x_nyersVetel'?`<div class="pc-asg">${nyersAsg(p)}</div>`:'',{x:true})});});
  /* a kártyák kategória-sorrendben: a kiegészítők a saját kategóriájuk végén */
  const all=(opt.top?[]:vs.map(v=>({c:POST_CATS.indexOf(catOf(v.k)),h:vCard(v)}))).concat(ex.map(x=>({c:POST_CATS.indexOf(catOf(x.k)),h:x.h}))).sort((a,b)=>a.c-b.c).map(x=>x.h).join('');
  const st=S.pcAdd&&S.pcAdd.pid===p.id?S.pcAdd:{},cats=POST_CATS.filter(c=>c.items.some(k=>pcCanAdd(p,k))),cat=cats.find(c=>c.key===st.cat),selK=cat&&st.k&&cat.items.includes(st.k)&&pcCanAdd(p,st.k)?st.k:'';
  const whoL=selK?pcWhoList(p,selK):[],whoLbl=selK==='foto_db'?'Ki végzi a fotók utómunkáját?':selK==='x_nyersVetel'?'Ki adja át a nyersanyagot?':'Ki végzi az utómunkát?';
  const addOpen=!opt.mini||(S.pcAdd&&S.pcAdd.pid===p.id);
  const add=(opt.mini?dis:lock)||!cats.length?'':!addOpen?`<button type="button" class="pc-add-mini" data-action="pc-add-open" data-pid="${esc(p.id)}">+ Utómunka hozzáadása</button>`:`<div class="pcrew pcrew-add-card pc-add-card${opt.mini?' pc-add-in':''}"><div class="pcrew-add-h"><span class="plus">+</span><span>Utómunka hozzáadása</span>${cat||opt.mini?`<button type="button" class="pc-add-x" data-action="pc-add-x" title="Mégse" aria-label="Mégse">×</button>`:''}</div><div class="addrow labeled add-in-card">${cat?'':`<div class="field"><label>Kategória</label><select class="inp" data-pc-cat data-cmb="Kategória…"><option value="">Kategória…</option>${cats.map(c=>`<option value="${c.key}"${cat===c?' selected':''}>${esc(c.title)}</option>`).join('')}</select></div>`}
    ${cat&&!(selK&&pcItem(selK)&&selK!=='er_subs')?`<div class="field"><label>${esc(cat.title)} <button type="button" class="linkbtn pc-type-re" data-action="pc-cat-re">más kategória</button></label><select class="inp" data-pc-type data-cmb="Típus…"><option value="">Típus…</option>${cat.items.filter(k=>pcCanAdd(p,k)).map(k=>`<option value="${k}"${k===selK?' selected':''}>${esc(pcLabel(k))}${pcItem(k)&&k!=='er_subs'&&pcCount(p,k)?' – még egy':''}</option>`).join('')}</select></div>`:''}
    ${selK&&pcItem(selK)&&selK!=='er_subs'?`<div class="field"><label>Videó típusa és neve <button type="button" class="linkbtn pc-type-re" data-action="pc-type-re">más típus</button></label><input class="inp" data-pc-nm data-def="${esc(pcLabel(selK)+' '+(pcCount(p,selK)+1))}" maxlength="120" value="${esc(st.nm!=null&&st.nm!==''?st.nm:pcLabel(selK)+' '+(pcCount(p,selK)+1))}"></div>`:''}
    ${selK?`<div class="field"><label>${whoLbl}</label><select class="inp" data-pc-who data-cmb="Kezdj el gépelni a nevet…"><option value="">Kezdj el gépelni a nevet…</option>${whoL.map(c=>`<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('')}<option value="__later">Később választok</option></select></div>`:''}</div></div>`;
  if(opt.addOnly)return add;   /* a tábla „Utómunkára vár” oszlopának alján, diszkréten (Ervin, 2026-12-04) */
  return `<div class="pc-wrap${lkP.on?' svc-locked':''}"${lkP.on?' inert':''}><div class="pcrew-list pc-list">${all}${opt.top?'':add}</div>${!all&&lock?'<p class="hint">Nincs megrendelt utómunka.</p>':''}</div>`;}
function topicCards(p,{camRow,dlRow,D}){
  const tgl=(k,label)=>`<label class="toggle"><input type="checkbox" data-flag="${k}"${p[k]?' checked':''}${D()}><span class="tl">${esc(label)}</span></label>`;
  const A=(it,asg)=>{if(!it.on||!asg)return it;const a=`<div class="tc-asg">${asg}</div>`,h=it.html,i=h.lastIndexOf('<div class="stepper');   // kiválasztva: név · felelős · darabszám egy sorban
    return Object.assign({},it,{html:i>=0?h.slice(0,i)+a+h.slice(i):`<div class="tc-line">${h}${a}</div>`});};
  const OP='Operatőr',F=(it,k,role,label,n)=>it.on?A(it,fieldAsg(p,k,role,label,n)):it;   /* csak a kiválasztott szolgáltatásnál (a kiválasztatlanra nem osztunk be senkit – 2026-12-05) */
  const cam=c=>{if(c.k==='er_creative'&&p[c.k]){const can=svcCanField(p),own=slotOwners(p,c.k),nm=id=>(crewById(id)||{}).name||'?';   // kreatív kamera: minden kamera külön sor, saját operatőrrel; „+ kamera” új sort nyit
      const cc=CAM_COUNTS.find(x=>x.flag===c.k),n=camN(p,c.k),rows=Math.max(n,slotOwners(p,c.k).length),dis=!!D();
      const html=Array.from({length:rows},(_,i)=>`<div class="tc-line cam-multi">${i===0?tgl(c.k,c.label):`<span class="tl cam-n">${i+1}. ${esc(c.label.toLowerCase())}</span>`}<div class="tc-asg">${can?fieldAsg(p,c.k,OP,c.label,rows,i):i===0?fieldAsg(p,c.k,OP,c.label,rows):`<span class="op-cut${own[i]?'':' none'}">👥 ${esc(own[i]?nm(own[i]):'nincs beosztva')}</span>`}</div>${i>0&&i===rows-1&&cc&&!dis&&can?`<button class="x w" type="button" data-action="rec-step" data-k="${cc.k}" data-d="-1" title="Kamera levétele" aria-label="Kamera levétele">✕</button>`:''}</div>`).join('')
        +(cc&&!dis&&n<10?(can?`<button class="btn outline small cam-add" type="button" data-action="rec-step" data-k="${cc.k}" data-d="1">＋ Még egy kreatív kamera</button>`:''):'');
      return {on:true,html,chip:c.label+(n>1?' ×'+n:''),tg:1};}
    return F({on:!!p[c.k],html:camRow(c),chip:c.label+(camN(p,c.k)>1?' ×'+camN(p,c.k):''),tg:1},c.k,OP,c.label,camN(p,c.k));};
  const flag=(k,label,role)=>{const it={on:!!p[k],html:tgl(k,label),chip:label,tg:1};return role?F(it,k,role,label):it;};
  const dlv=it=>({on:num(p[it.k])>0,html:dlRow(it),chip:it.label+' '+num(p[it.k])});
  const col=(key,title,items)=>{const L=items;   // minden lehetőség látszik egy egyszerű listában, állandó sorrendben; a kiválasztott sötét, félkövér
    return `<div class="tc"><div class="tc-h">${title}</div><div class="tc-list">${L.map(x=>x.html).join('')||'<p class="tc-none">—</p>'}</div></div>`;};
  const card=(key,title,items)=>{const n=items.reduce((s,x)=>s+(x.on?(x.cnt||1):0),0),open=FOLD[key]!=null?FOLD[key]:n>0;
    return `<details class="tcard${n?' has-sel':''}" data-fold="${key}"${open?' open':''}><summary><span class="tc-title">${title}</span><span class="aside">${n?`<span class="tc-cnt">✓ ${n} kiválasztva</span>`:'nincs kiválasztva'}</span></summary><div class="tc"><div class="tc-list">${items.map(x=>x.html).join('')}</div></div></details>`;};
  const rooms=(()=>{const n=num(p.er_rooms);return `<div class="dl rooms-row"><div><div class="dl-name">Rögzített helyszínek száma</div></div>
    <div class="stepper"><button type="button" data-action="rec-step" data-k="er_rooms" data-d="-1" aria-label="Helyszínek: kevesebb"${n<=0||ro()?' disabled':''}>−</button><input class="step-in" type="text" inputmode="numeric" pattern="[0-9]*" data-step-k="er_rooms" data-min="0" data-max="10" aria-label="Helyszínek száma" value="${n}"${D()}><button type="button" data-action="rec-step" data-k="er_rooms" data-d="1" aria-label="Helyszínek: több"${n>=10||ro()?' disabled':''}>+</button></div></div>`;})();
  // Előadásrögzítés termenként: név, kamerák (darabszámmal), és kameránként a beosztott operatőr
  const RR=recRoomsOf(p),dis=!!D();
  const roomBlk=(r,i)=>{const rows=ROOM_CAMS.map(c=>{const n=num(r[c.k]),on=n>0,mx=ROOM_CNT[c.k];
      const eqFor=only=>on&&ROOM_EQ[c.k]?(()=>{const SL=c.k==='er_slides',ids=roomEq(r,c.k),items=SL?slideItems():camItems(),usedHere=RR.flatMap(x=>ROOM_CAMS.filter(cc=>ROOM_EQ[cc.k]).flatMap(cc=>roomEq(x,cc.k)));
        return `<div class="room-eqs">${ids.map((id,j)=>{if(only&&!only.includes(j))return '';const cnt=usedHere.filter(x=>x===id).length;return `<span class="room-eq"><select class="inp room-cam-sel${id?'':' empty'}" data-cmb="${SL?'Válassz eszközt…':'Válassz kamerát…'}" data-cmb-cls="room-cam-sel${id?'':' empty'}" data-room-eq="${r.id}" data-k="${c.k}" data-i="${j}" aria-label="${c.label} ${j+1}. kamerája"${D()}><option value="">${SL?'Válassz eszközt (képkeverő, laptop…)':ids.length>1?(j+1)+'. kamera – válassz…':'Válassz kamerát…'}</option>${items.map(it=>{const busy=usedElsewhere(it.id,p),left=num(it.qty)-busy-usedHere.filter(x=>x===it.id&&x!==id).length;return `<option value="${esc(it.id)}"${it.id===id?' selected':''}>${esc(it.name)}${left<=0&&it.id!==id?' · ⚠️ nincs szabad':''}</option>`;}).join('')}</select>${SL?'':(()=>{const lid=roomLens(r,c.k)[j]||'',L=lensItems();return `<select class="inp room-cam-sel room-lens-sel${lid?'':' empty'}" data-cmb="Válassz objektívet…" data-cmb-cls="room-cam-sel room-lens-sel${lid?'':' empty'}" data-room-lens="${r.id}" data-k="${c.k}" data-i="${j}" aria-label="${c.label} ${j+1}. kamera objektívje"${D()}><option value="">Objektív…</option>${(()=>{const cam=id?S.inventory.find(x=>x.id===id):null;return L.map(it=>{const ok=lensFits(cam,it);return `<option value="${esc(it.id)}"${it.id===lid?' selected':''}${ok||it.id===lid?'':' disabled'}>${esc(it.name)}${ok?'':' – nem jó erre a vázra (crop)'}</option>`;}).join('');})()}</select>${(()=>{const cam=id?S.inventory.find(x=>x.id===id):null,ln=lid?S.inventory.find(x=>x.id===lid):null;return cam&&ln&&!lensFits(cam,ln)?'<span class="warn-txt" title="Crop objektív nem rakható Full Frame vázra">⚠️ Crop objektív Full Frame vázon</span>':'';})()}`;})()}${j>0&&!dis?`<button class="x w" type="button" data-action="room-eq-del" data-r="${r.id}" data-k="${c.k}" data-i="${j}" aria-label="Kamera levétele" title="Kamera levétele">×</button>`:''}${id&&cnt>Math.max(1,num((S.inventory.find(x=>x.id===id)||{}).qty))?'<span class="warn-txt" title="Ugyanez a kamera több helyen van kiválasztva, mint ahány darab van belőle">⚠️</span>':''}</span>`;}).join('')}${items.length?'':`<span class="hint" style="margin:0">${SL?'A leltárban nincs képkeverő / laptop / monitor.':'A leltárban nincs kamera.'}</span>`}</div>`;})():'',eqSel=eqFor(c.k==='er_close'?[0]:null);
      const st=eqSel||(on&&mx?`<div class="stepper cam-step"><button type="button" data-action="room-step" data-r="${r.id}" data-k="${c.k}" data-d="-1" aria-label="${c.label}: kevesebb"${n<=1||dis?' disabled':''}>−</button><input class="step-in room-in" type="text" inputmode="numeric" data-room-in="${r.id}" data-k="${c.k}" data-max="${mx}" aria-label="${c.label} száma" value="${n}"${D()}><button type="button" data-action="room-step" data-r="${r.id}" data-k="${c.k}" data-d="1" aria-label="${c.label}: több"${n>=mx||dis?' disabled':''}>+</button></div>`:'');
      const plus=c.k==='er_close'&&on&&!dis&&n<(ROOM_CNT[c.k]||1)?`<button class="cam-plus" type="button" data-action="room-eq-add" data-r="${r.id}" data-k="${c.k}" aria-label="Még egy közeli kamera" data-tip="Még egy közeli kamera (saját operatőrrel)">+</button>`:'';
      const extra=c.k==='er_close'&&on?roomEq(r,c.k).slice(1).map((_,x)=>{const j=x+1;return `<div class="cam-row has-eq cam-extra"><span class="cam-n">${j+1}. közeli kamera</span>${eqFor([j])}</div>`;}).join(''):'';
      return `<div class="cam-row${eqSel?' has-eq':''}"><label class="toggle"><input type="checkbox" data-room-cam="${r.id}" data-k="${c.k}"${on?' checked':''}${D()}><span class="tl">${c.label}</span></label>${plus}${st}</div>${extra}`;}).join('');
    const ops=roomOps(r),asg=ops?`<div class="room-ops"><span class="room-ops-l">${ops>1?ops+' operatőr':'Operatőr'}:</span><div class="tc-asg room-asg">${fieldAsg(p,r.id+'_op',OP,roomName(r,i)+' – operatőr',ops)}</div></div>`:'';   // a terem operatőrei a név után (ahány kamera, annyi)
    return `<div class="room-blk"><div class="room-h"><span class="room-no">${i+1}. Helyszín</span><input class="inp room-name" type="text" data-room-name="${r.id}" maxlength="60" value="${esc(r.name||'')}" placeholder="Név (nem kötelező)" aria-label="${i+1}. helyszín neve"${D()}>${asg}${dis?'':`<button class="x" type="button" data-action="room-del" data-r="${r.id}" title="Helyszín törlése" aria-label="${i+1}. helyszín törlése">✕</button>`}</div><div class="tc-list">${rows}</div>${recPostNeed(p)&&!roomVidCams(r).length?`<p class="room-warn">⚠️ Az előadások utómunkájához ezen a helyszínen is kell kamera – jelöld be, melyik kameraszögből rögzítünk.</p>`:''}</div>`;};
  const recL=[{on:RR.some(r=>roomCams(r).length),cnt:RR.reduce((s,r)=>s+roomCams(r).length,0),html:`<div class="rooms">${RR.map(roomBlk).join('')}${dis?'':`<button class="btn outline small room-add" type="button" data-action="room-add">＋ Új helyszín hozzáadása</button>`}</div>`}];
  const intL=INT_FLAGS.map(c=>flag(c.k,c.label,OP));
  const krL=REC_CAMS.filter(c=>c.k==='er_creative').map(cam).concat(EXTRAS.filter(e=>!['x_nyersTarolas','x_foto','x_rush','x_nyersVetel'].includes(e.k)).map(e=>flag(e.k,e.label,e.role||OP))).concat(DELIVERABLES.filter(it=>/^short/.test(it.k)).map(it=>F(dlv(it),'rec_'+it.k,OP,it.label+' felvétele')));   // short videó készítés a kreatív videózásnál is (ugyanaz az adat, mint az Utómunkánál)
  const foL=[F({on:fotoN(p)>0,html:stepRow(p,FOTO_COUNT),chip:'Fotós a helyszínen'+(fotoN(p)>1?' ×'+fotoN(p):'')},'x_foto','Fotós','Fotós a helyszínen',fotoN(p))];
  const teL=TECH.map(t=>flag(t.k,t.label,t.role)).concat(REC_LIVE.map(c=>flag(c.k,c.label,c.role)));
  const due=needsDelivery(p)&&!editOnly(p)?(()=>{const r=pr(p),dd=dueDate(p),own=validISO(p.dueAt);return `<div class="due-row"><label for="f-dueAt">📅 Leadási határidő</label><input class="inp" id="f-dueAt" data-field="dueAt" type="date" value="${esc(dd||'')}"${r?` min="${esc(r.end)}"`:''}${ro()?' disabled':''}><span class="hint">${own?'egyedi határidő':noDefDue(p)?'nincs megadva – add meg a vágási határidőt':'alapértelmezett: a rendezvény utáni nap'}</span></div>`;})():'';
  const lkF=pastField(p)?Object.assign(svcLockOf(p,'field'),{on:false}):svcLockOf(p,'field'),lkP=svcLockOf(p,'post');
  /* az utómunka-kártyák és a leadási határidő az Utómunka szakaszba költöztek (Ervin, 2026-12-04 – redundancia); itt csak a terepi feladatok */
  if(projById(p.id)&&!ro()){if(editOnly(p))return '';return `${svcLockBoth(p,[['field',lkF]])}<div class="tc-cols tc-one"><section><h4 class="sub-h">📍 Terepi feladatok</h4><div class="tcards${lkF.on?' svc-locked':''}"${lkF.on?' inert':''}>${card('t_rec','🎙️ Előadásrögzítés',recL)}${card('t_krea','🎥 Kreatív videózás',krL)}${card('t_int','🎤 Interjúk / imázsfilmek videózása',intL)}${card('t_foto','📷 Fotózás',foL)}${card('t_tech','💡 Vizuál-, hang- és fénytechnika',teL)}</div></section></div>`;}
  return `${svcLockBoth(p,editOnly(p)?[['post',lkP]]:[['field',lkF],['post',lkP]])}${due}<div class="tc-cols${editOnly(p)?' tc-one':''}"><section><h4 class="sub-h">🎬 Utómunka</h4>${postCards(p,!!D(),lkP)}</section>
    ${editOnly(p)?'':`<section><h4 class="sub-h">📍 Terepi feladatok</h4><div class="tcards${lkF.on?' svc-locked':''}"${lkF.on?' inert':''}>${card('t_rec','🎙️ Előadásrögzítés',recL)}${card('t_krea','🎥 Kreatív videózás',krL)}${card('t_int','🎤 Interjúk / imázsfilmek videózása',intL)}${card('t_foto','📷 Fotózás',foL)}${card('t_tech','💡 Vizuál-, hang- és fénytechnika',teL)}</div></section>`}</div>`;   // az utómunka kártyákon (Ervin, 2026-12-02): ugyanazok a kártyák, mint az Utómunka táblán
}
/* Videó rövid neve a táblán (Ervin, 2026-11-28): a terjedelem nélkül – „Short videó 2”; ha a projektben többféle hosszúságú short is van, a terjedelem marad (különben összekeverhetők) */
const DUR_RE=/\s*\(\s*\d+\s*[–-]\s*\d+\s*mp\s*\)/;
function vNameShort(v,p){const n=String((v&&v.name)||'');if(!DUR_RE.test(n)){const same=((p&&p.videos)||[]).filter(x=>x.k===v.k&&x.k).length;return same===1&&!v.cn?n.replace(/\s+\d+$/,''):n;}const base=x=>String(x||'').replace(DUR_RE,'').replace(/\s+\d+$/,'').replace(/\s+\d+(?=\s|$)/,'').trim();
  const durs=new Set(((p&&p.videos)||[]).filter(x=>base(x.name)===base(n)&&DUR_RE.test(String(x.name||''))).map(x=>(DUR_RE.exec(String(x.name))||[''])[0].replace(/\s+/g,'')));
  const out=durs.size>1?n:n.replace(DUR_RE,'').replace(/\s{2,}/g,' ').trim(),same=((p&&p.videos)||[]).filter(x=>x.k===v.k&&x.k).length;
  return same===1&&!v.cn?out.replace(/\s+\d+(?=\s*(\(|$))/,'').trim():out;}   // egyetlen ilyen videó: sorszám nélkül (pl. csökkentett darabszám után megmaradt „… 2”)
/* Vágó kártyáján: mely munkákat készíti el */
/* a vágás sávjára mutatva: milyen videókat kell elkészíteni (a vágó csak a sajátjait látja) */
function cutWhat(p,kind=''){
  const who=ro()?((S.me.viewAs&&S.me.viewAs.crewId)||S.me.crewId):S.cal.cutter;
  const ts=(who?myPostTasks(p,who):postTasks(p)).filter(t=>
    (kind==='video'?t.k!=='foto_db':kind==='photo'?t.k==='foto_db':true));
  if(!ts.length)return '';
  const photo=ts.some(t=>t.k==='foto_db'),video=ts.some(t=>t.k!=='foto_db'),nm=id=>(crewById(id)||{}).name||'';
  const title=photo&&!video?'📷 Fotók utómunkája:':photo?'🎬 Utómunka-feladatok:':'🎬 Elkészítendő videók:';
  return title+'\n'+ts.map(t=>{
    const owners=ro()?[]:postOwnersOf(p,t.k).map(nm).filter(Boolean);   // a szakember csak a saját darabszámát látja
    return '• '+(t.k==='er_post_n'?t.n+' helyszín előadásainak utómunkája':t.n+' db · '+t.label)+
      (owners.length?' ('+owners.join(', ')+')':'');
  }).join('\n')+'\n\n';
}
/* Szakember nézet: a saját videói állapota a kártyán (ki és mikor hagyta jóvá) */
function ctVidSt(p,cid){const vs=(Array.isArray(p.videos)?p.videos:[]).filter(v=>vidOwner(p,v)===cid);if(!vs.length)return '';
  const lbl=Object.fromEntries(VID_ST);   /* név nélkül (Ervin, 2026-11-29): a jóváhagyó neve félrevezető volt (nem mindig az ügyfél kapcsolattartója hagyja jóvá) */
  const ok=v=>v.st==='jovahagyva',line=v=>ok(v)?'✅ Jóváhagyva':esc(lbl[v.st]||'');   /* minden jóváhagyott videó (az ügyfél vagy mi hagytuk jóvá) – Ervin, 2026-11-29 */
  if(vs.length>1&&vs.every(ok))return `<div class="ct-vst"><span class="ok-txt">✅ Mind a ${vs.length} videó jóváhagyva</span></div>`;
  return `<div class="ct-vst">${vs.map(v=>`<div class="ct-vrow"><span class="ct-vn">${esc(v.name||'')}</span><span class="${ok(v)?'ok-txt':'muted'}">${line(v)}</span></div>`).join('')}</div>`;}
function cutTasksBlock(p,cid){return '';   /* az utómunkák mindenhol csak a videótáblán (kanban) látszanak (Ervin, 2026-12-04) */   /* a Stábban nem látszik az utómunka – az Utómunka szakasz mutatja (Ervin, 2026-12-04); a szakember saját nézetében marad */
  const tasks=postTasks(p).filter(t=>t.k!=='foto_db');if(!(p.crew||[]).some(a=>a.crewId===cid&&a.role==='Vágó'))return '';   // a fotók utómunkája a vágónál nem választható
  if(!tasks.length&&ro())return '';   // a szakember (vágó) nézetében nincs szervezői figyelmeztetés
  if(!tasks.length){const ri=(p.crew||[]).findIndex(a=>a.crewId===cid&&a.role==='Vágó');
    return `<div class="cut-tasks cut-none"><div class="ct-h">✂️ Elkészítendő munkák</div><p class="warn-txt" style="margin:0 0 6px"><b>⚠️ Vágó be van osztva, de nincs kiválasztva vágnivaló.</b> Jelöld be fent az Utómunkánál, mit kell elkészíteni – addig nem tudja, min dolgozik, és a leadási határidő sem számolható.</p>${ro()||crewLocked(p)?'':`<div class="btns"><button class="btn primary small" type="button" data-action="goto-post">🎬 Utómunka kiválasztása</button>${ri>=0?`<button class="btn outline small" type="button" data-action="crew-remove" data-i="${ri}">Vágó szerep levétele</button>`:''}</div>`}</div>`;}
  const myT=myPostTasks(p,cid),mine=myT.map(t=>t.k),myN=k=>(myT.find(t=>t.k===k)||{}).n,implicit=!cutterIds(p).some(id=>Array.isArray(editTasksOf(p)[id]));   // darabszám: amennyi kártya az övé (kártyánkénti kiosztás)
  if(ro())return mine.length?`<div class="cut-tasks"><div class="ct-h">✂️ Elkészítendő munkák</div><div class="ct-chips">${myT.filter(t=>t.k!=='foto_db').map(t=>`<span class="day-chip ct-chip on">${esc(t.label)} · ${t.n} db</span>`).join('')}</div>${ctVidSt(p,cid)}</div>`:'';
  const freeT=freePostTasks(p).filter(t=>t.k!=='foto_db'),free=freeT.length,othOnly=t=>{const o=postOwnersOf(p,t.k);return o.length>0&&!o.includes(cid)&&!freeT.some(f=>f.k===t.k);};
  if(!mine.length&&tasks.every(othOnly)){const ri=(p.crew||[]).findIndex(a=>a.crewId===cid&&a.role==='Vágó');   /* minden vágnivalót más vág: üres „Elkészítendő munkák” helyett jelzés + a Vágó szerepkör levétele */
    return `<div class="cut-tasks cut-none"><div class="ct-h">✂️ Elkészítendő munkák</div><p class="warn-txt" style="margin:0 0 6px"><b>⚠️ Vágóként be van osztva, de nincs vágnivalója</b> – minden videót más vág.</p>${crewLocked(p)||projLocked()||ri<0?'':`<div class="btns"><button class="btn outline small" type="button" data-action="crew-remove" data-i="${ri}">➖ Vágó szerepkör levétele</button></div>`}</div>`;}
  return `<div class="cut-tasks"><div class="ct-h">✂️ Elkészítendő munkák${implicit&&mine.length?' <span class="muted">· egy vágó: minden az övé</span>':''}${free?` <span class="ct-free">⚠️ ${freePostTxt(freeT)}</span>`:''}</div><div class="ct-chips">${tasks.filter(t=>!othOnly(t)).map(t=>{const on=mine.includes(t.k),oth=[],nobody=!on,part=on&&myN(t.k)<t.n;
    return `<button type="button" class="day-chip ct-chip${on?' on':''}${nobody?' free':''}${oth.length?' other':''}" data-action="cut-task" data-cid="${esc(cid)}" data-k="${t.k}" aria-pressed="${on}"${projLocked()||oth.length?' disabled':''} title="${on?'Ő vágja – kattints, ha mégsem':oth.length?esc(oth.map(id=>(crewById(id)||{}).name||'').join(', '))+' vágja – ha másnak adnád, előbb nála vedd le':'Még senki nem vágja – kattints, ha ő'}">${on?'✓ ':nobody?'⚠️ ':''}<span class="ct-lbl">${esc(t.label)}</span><span class="ct-n">· ${on?myN(t.k):t.n}${part?'/'+t.n:''} db</span>${oth.length?` <span class="ct-who">→ ${esc(oth.map(id=>huFirst(String((crewById(id)||{}).name||''))).join(', '))}</span>`:''}</button>`;}).join('')}</div></div>`;
}
/* Mi változott a véglegesítés (kiküldés) óta – emberi nyelven, munkatársanként */
function crewSigParse(sig){const [r,e,rt,d]=String(sig||'').split('|');return {roles:(r||'').split('+').filter(Boolean),eq:(e||'').split(',').filter(Boolean).map(x=>{const m=/^(.*)x(\d+)$/.exec(x);return m?{itemId:m[1],qty:Number(m[2])}:{itemId:x,qty:1};}),rent:(rt||'').split(',').filter(Boolean),days:(d||'').split(',').filter(Boolean)};}
function crewDiffHtml(p){const f=p.crewFinal;if(!f||!Array.isArray(f.ids))return '';const D=crewFinalDiff(p),nm=id=>(crewById(id)||{}).name||'Törölt munkatárs',L=[];
  D.added.forEach(id=>L.push(`<li>➕ <b>${esc(nm(id))}</b> új a csapatban</li>`));D.removed.forEach(id=>L.push(`<li>➖ <b>${esc(nm(id))}</b> lekerült</li>`));
  D.changed.forEach(id=>{const a=crewSigParse(f.sigs[id]),b=crewSigParse(crewSig(p,id)),parts=[];
    const rAdd=b.roles.filter(x=>!a.roles.includes(x)),rDel=a.roles.filter(x=>!b.roles.includes(x));if(rAdd.length)parts.push('új szerep: '+rAdd.join(', '));if(rDel.length)parts.push('levett szerep: '+rDel.join(', '));
    const en=e=>(itemById(e.itemId)||{}).name||'eszköz',ak=a.eq.map(e=>e.itemId+'x'+e.qty),bk=b.eq.map(e=>e.itemId+'x'+e.qty);const eAdd=b.eq.filter(e=>!ak.includes(e.itemId+'x'+e.qty)),eDel=a.eq.filter(e=>!bk.includes(e.itemId+'x'+e.qty));
    void eAdd;void eDel;if(a.days.join()!==b.days.join())parts.push('munkanapok változtak');   // az eszközök az eszközlistánál
    L.push(`<li>✏️ <b>${esc(nm(id))}</b>: ${esc(parts.join(' · ')||'módosult')}</li>`);});
  return L.length?`<ul class="cf-diff">${L.join('')}</ul>`:'';}
/* Előfoglalás (tárgyalás alatt): sáv a projekt tetején; ügyvezetőnek a lehetőség összekötése / bontása */
function tentBanner(p){if(!p||['atadva','lemondva'].includes(p.status))return '';const adm=isAdmin()&&!ro();
  if(isTent(p)){const d=preDealOf(p),stl=d&&typeof dealLbl==='function'?dealLbl(d.stage):(p.preStage&&typeof dealLbl==='function'?dealLbl(p.preStage):'tárgyalás alatt');
    return `<div class="tent-banner"><span class="tent-ic">🤝</span><div class="grow"><b>Tárgyalás alatt – előfoglalás</b>${d?` <span class="tent-sub">· ${esc(d.title||'Lehetőség')} · ${esc(stl)}${num(d.value)?' · '+ftFmt(d.value)+' nettó':''}</span>`:''}${isAdmin()?'<small>A stáb- és eszközfigyelmeztetések és a számlázás a szerződés után indulnak. Ha a lehetőséget Szerződve állapotba teszed, ez a projekt válik élessé, és a stáb magától megkapja a meghívót.</small>':''}</div>${adm&&d?`<button class="btn outline small w" type="button" data-action="pre-deal-open" data-id="${esc(d.id)}">Ajánlat megnyitása</button>${['uj','ajanlat','targyalas'].includes(d.stage)?`<button class="btn primary small w" type="button" data-action="deal-win" data-id="${esc(d.id)}">✅ Szerződve</button>`:''}<button class="linkbtn" type="button" data-action="pre-deal-unlink">Kapcsolat bontása</button>`:''}</div>`;}
  if(!adm||p.preDeal||(p.status&&p.status!=='tervezes')||(typeof projDeal==='function'&&projDeal(p))||editOnly(p))return '';
  const open=(S.deals||[]).filter(d=>['uj','ajanlat','targyalas'].includes(d.stage)&&!S.projects.some(q=>q.preDeal===d.id));if(!open.length)return '';
  return '';}   /* az összekötés az Értékesítésből indul (a felhívó sor nem kell) */
function viewProject(p){
  const c=calc(p),st=staffing(p),iss=ro()?[]:computeIssues().filter(i=>i.pids.includes(p.id));   /* szakember nézetben soha: a figyelmeztetések másokról is szólhatnak */
  const r=pr(p),T=todayISO(),di=dueInfo(p);
  const status=p.status||'tervezes',curIdx=STAGES.findIndex(s=>s.id===status);
  // átadandó anyag nélkül nincs utómunka lépés (kivéve, ha a projekt épp abban az állapotban van)
  // a szakember (ha nem vágó) nem látja az utómunkát
  const isCut=!ro()||(p.crew||[]).some(a=>a.crewId===(S.me&&S.me.crewId)&&a.role==='Vágó');
  const hasVid=Array.isArray(p.videos)&&p.videos.length>0,hidJov=hasVid&&(status==='jovahagyas'||status==='leadva');   // videós projektnél a jóváhagyás a videótáblán dől el: a lépés nem látszik, az Utómunka marad kiemelve
  const stList=STAGES.map((s,i)=>({s,i})).filter(x=>{if(x.s.id==='leadva'&&(status!=='leadva'||hasVid))return false;if(x.s.id==='jovahagyas'&&(status!=='jovahagyas'||hasVid))return false;   // a „Jóváhagyásra vár” nem külön lépés (a videótáblán dől el)
    if(x.s.id==='helyszin'&&editOnly(p)&&status!=='helyszin')return false;   // videóvágásnál nincs helyszíni munka   // a „Videók leadva” lépés megszűnt (az utómunka része)
    if(!POST_STAGES.includes(x.s.id))return true;if(x.s.id!=='utomunka'&&!videoStagesOn()&&status!==x.s.id)return false;return isCut&&(needsDelivery(p)||status===x.s.id);});
  const doneSet=new Set(String(p.stepsDone||'').split(',').filter(Boolean)),TICKS=['tervezes','helyszin','utomunka','jovahagyas'];
  const closed=status==='atadva';   // lezárt projekt: a lépések nem módosíthatók
  const canDrag=!ro()&&!closed&&status!=='lemondva'&&!projLocked();
  const cutDrag=ro()&&status==='utomunka'&&needsDelivery(p)&&(p.crew||[]).some(x=>x.crewId===(S.me&&S.me.crewId)&&x.role==='Vágó');   // a vágó az Utómunkát a „Videók jóváhagyásra várnak” lépésre húzhatja (leadás)
  const ci=hidJov?STAGES.findIndex(x=>x.id==='utomunka'):curIdx;
  const nextI=(stList.find(x=>x.i>ci)||{}).i;
  const back=!ro()&&projUnlocked(p),sBack=canDrag&&siteBackOk(p),prevI=back||sBack?(stList.filter(x=>x.i<ci).pop()||{}).i:undefined;   /* még meg nem történt helyszíni munka: visszahúzható a Tervezésre */   /* felnyitott Kész projekt: a lépés helyben marad, a Kész kártya visszahúzható az előző lépésre */   /* a következő LÁTHATÓ lépés (utómunka nélküli projektnél a Helyszíni munka után rögtön a Kész) */
  const stages=stList.map(({s,i},k)=>{const curIdx=ci;const tk=TICKS.includes(s.id)||s.id==='atadva',on=doneSet.has(s.id||'')||(closed&&tk)||(tk&&status!=='lemondva'&&i<curIdx);   // a már elhagyott lépés kipipáltnak látszik
    const cur=i===curIdx,fut=status!=='lemondva'&&i>curIdx,vidS=s.id==='utomunka'&&Array.isArray(p.videos)&&p.videos.length>0,drag=((!vidS||hidJov)&&((canDrag&&cur&&s.id!=='atadva')||(cutDrag&&cur)))||(back&&cur&&s.id==='atadva'),   /* videós utómunka: a haladás a videótáblán (részletek), itt nem húzható */tgt=(canDrag&&fut&&i===nextI)||(cutDrag&&s.id==='jovahagyas')||((back||sBack)&&i===prevI),off=fut&&!tgt   /* csak a következő lépésre lehet húzni; a későbbiek szürkék, animáció nélkül */;   // a lépés húzással halad: az aktuális kártyát a következőre kell húzni
    return `<div class="stage-w${(tk&&on)||drag?' has-tick':''}"><div class="stage${status==='lemondva'?'':i<curIdx?' done':cur?' cur':''}${on?' ticked':''} stage-static${drag?' stage-drag':''}${tgt?' stage-target':''}${off?' stage-off':''}" data-v="${s.id}" data-si="${k}"${vidS?` data-action="bd-lane" data-id="${esc(p.id)}" role="button" tabindex="0" title="A videók táblája"`:''}${drag?` draggable="true" title="${back&&s.id==='atadva'?'Húzd vissza az előző lépésre, ha újra meg kell nyitni':sBack&&s.id==='helyszin'?'Húzd a következő lépésre, ha ez a lépés megtörtént – vagy vissza a Tervezésre':'Húzd a következő lépésre, ha ez a lépés megtörtént'}"`:''} aria-current="${cur?'step':'false'}"><span class="n">${k+1}. lépés</span><span class="t-row"><span class="t">${esc(stageLabel(p,s.id))}</span>${false&&s.id==='utomunka'&&!ro()&&['utomunka','leadva','jovahagyas','atadva'].includes(status)?`<button type="button" class="stage-site" style="background:var(--surface,#fff);color:#333;border:1px solid #ccc;cursor:pointer" data-action="raw-mail-card" data-pid="${esc(p.id)}" title="Nyersanyag e-mail megnyitása">✉️ E-mail</button>`:''}${s.id==='atadva'?(()=>{const f=(p.videos||[]).find(v=>v.k==='foto'&&(v.link||(v.vers||[]).length));return f?`<button type="button" class="stage-site stage-big stage-play" data-action="vid-view" data-pid="${esc(p.id)}" data-vid="${esc(f.id)}" aria-label="Fotók" title="A leadott fotók megnyitása">📷</button>`:'';})():''}${s.id==='atadva'?(()=>{const L=(p.videos||[]).filter(v=>v.k!=='foto'&&(v.link||(v.vers||[]).length));return L.length?`<button type="button" class="stage-site stage-big stage-play" data-action="done-vids" data-pid="${esc(p.id)}" aria-label="${L.length>1?'Videók ('+L.length+')':'Videó'}" title="${L.length>1?'A leadott '+L.length+' videó megnyitása (‹ › lapozható)':'A leadott videó megnyitása'}">▶️</button>`+(!ro()&&(isAdmin()||(S.me&&S.me.role==='editor'))&&(p.videos||[]).some(v=>v.st==='jovahagyva'&&v.link)?`<button type="button" class="stage-site stage-big" style="background:var(--surface,#fff);color:#333;border:1px solid #ccc;cursor:pointer;margin-left:6px" data-action="deliver-all" data-pid="${esc(p.id)}" title="Az összes jóváhagyott videó kiküldése az ügyfélnek egy levélben">📧 Kiküldés</button>`:''):'';})():''}${s.id==='atadva'?'<!--DLBTN-->':''}${s.id==='helyszin'&&p.siteOk&&!['tervezes','egyeztetes','helyszin',''].includes(status||'')?`<${ro()?'span':'button type="button" data-action="site-report"'} class="stage-site ${p.siteOk==='nem'?'bad':'ok'}" data-tip="${esc((p.siteOk==='nem'?'🚨 Elakadás történt':'✅ Minden rendben')+(p.siteReport?'\n'+p.siteReport:'')+(ro()?'':'\nKattints a beszámoló szerkesztéséhez'))}">${p.siteOk==='nem'?'<span aria-label="Elakadás történt">🚨</span>':'<span aria-label="Minden rendben">✅</span>'}</${ro()?'span':'button'}>`:''}</span></div>${drag?`<span class="stage-tick stage-handle" aria-hidden="true" title="${back&&s.id==='atadva'?'Húzd vissza az előző lépésre':'Húzd a következő lépésre'}">⠿</span>`:tk&&on?`<span class="stage-tick on" title="Megtörtént">✓</span>`:''}</div>`;}).join('')   /* pipa csak a már teljesült lépésen (üres karika nincs) */+(canDrag&&curIdx<STAGES.length-1?'':'');
  const dlRow=it=>{const n=num(p[it.k]);return `<div class="dl${n?' on':''}"><div><div class="dl-name">${it.label}</div></div>
    <div class="stepper"><button type="button" data-action="dlv" data-k="${it.k}" data-d="-1" aria-label="${it.label}: kevesebb"${n<=0||ro()?' disabled':''}>−</button><input class="step-in" type="text" inputmode="numeric" pattern="[0-9]*" data-step-k="${it.k}" data-min="0" data-max="${it.max}" aria-label="${it.label} (db)" value="${n}"${D()}><button type="button" data-action="dlv" data-k="${it.k}" data-d="1" aria-label="${it.label}: több"${n>=it.max||ro()?' disabled':''}>+</button></div></div>`;};
  const dl=DELIVERABLES.filter(it=>it.g!=='int').map(dlRow).join(''),dlInt=DELIVERABLES.filter(it=>it.g==='int').map(dlRow).join('');
  const intTg=INT_FLAGS.map(c=>`<label class="toggle"><input type="checkbox" data-flag="${c.k}"${p[c.k]?' checked':''}${D()}><span class="tl">${c.label}</span></label>`).join('');
  const tg=k=>{const e=EXTRAS.find(x=>x.k===k);return `<label class="toggle"><input type="checkbox" data-flag="${k}"${p[k]?' checked':''}${D()}><span class="tl">${e?e.label:k}</span></label>`;};
  const ex=EXTRAS.filter(e=>!['x_nyersTarolas','x_foto','x_rush'].includes(e.k)).map(e=>{return `<label class="toggle"><input type="checkbox" data-flag="${e.k}"${p[e.k]?' checked':''}${D()}><span class="tl">${e.label}</span></label>`;}).join('');
  const nKrea=DELIVERABLES.filter(it=>num(p[it.k])>0).length+(fotoDb(p)>0?1:0)+EXTRAS.filter(e=>e.k!=='x_foto'&&p[e.k]).length;
  const nRec=REC_CAMS.filter(c=>p[c.k]).length+REC_LIVE.filter(c=>p[c.k]).length+(p.er_post?1:0);
  const nTech=TECH.filter(t=>p[t.k]).length;
  const nRecG=REC_CAMS.filter(c=>c.k!=='er_creative'&&p[c.k]).length,nKreaG=EXTRAS.filter(e=>!['x_nyersTarolas','x_foto','x_rush','x_nyersVetel'].includes(e.k)&&p[e.k]).length+(p.er_creative?1:0),nFotoG=(fotoN(p)>0?1:0)+(fotoDb(p)>0?1:0);
  const nTechG=nTech+REC_LIVE.filter(c=>p[c.k]).length,nPostErG=REC_COUNTS.filter(it=>it.k!=='er_rooms'&&num(p[it.k])>0).length,nPostKreaG=DELIVERABLES.filter(it=>it.g!=='int'&&num(p[it.k])>0).length+(p.x_rush?1:0),nPostIntG=DELIVERABLES.filter(it=>it.g==='int'&&num(p[it.k])>0).length,nIntG=INT_FLAGS.filter(c=>p[c.k]).length;
  const camRow=c=>{const cc=CAM_COUNTS.find(x=>x.flag===c.k),n=camN(p,c.k);
          return cc?`<div class="cam-row"><label class="toggle"><input type="checkbox" data-flag="${c.k}"${p[c.k]?' checked':''}${D()}><span class="tl">${c.label}</span></label>${p[c.k]?`<div class="stepper cam-step"><button type="button" data-action="rec-step" data-k="${cc.k}" data-d="-1" aria-label="${cc.label}: kevesebb"${n<=1||D()?' disabled':''}>−</button><input class="step-in" type="text" inputmode="numeric" data-step-k="${cc.k}" data-min="1" data-max="10" aria-label="${cc.label} száma" value="${n}"${D()}><button type="button" data-action="rec-step" data-k="${cc.k}" data-d="1" aria-label="${cc.label}: több"${n>=10||D()?' disabled':''}>+</button></div>`:''}</div>`
            :`<label class="toggle"><input type="checkbox" data-flag="${c.k}"${p[c.k]?' checked':''}${D()}><span class="tl">${c.label}</span></label>`;};
  const tech=TECH.map(t=>`<label class="toggle"><input type="checkbox" data-flag="${t.k}"${p[t.k]?' checked':''}${D()}><span class="tl">${t.label}</span></label>`).join('');
  const sortedCrew=S.crew.slice().sort((a,b)=>a.name.localeCompare(b.name,'hu'));
  const leadOpts=sortedCrew.map(cr=>`<option value="${esc(cr.id)}"${cr.id===p.lead?' selected':''}>${esc(cr.name)}</option>`).join('');
  const leadBusy=p.lead&&!remoteLead(p)?busyFor(p.lead,p):[];
  const assigned=(p.crew||[]).map((a,i)=>{const cr=crewById(a.crewId);const busy=busyFor(a.crewId,p);
    return `<div class="arow">${avatar(cr)}<div class="who"><b>${esc(cr?cr.name:'Törölt munkatárs')}</b>${busy.length?`<span class="bad-txt">Ütközik: ${busy.map(q=>`<button class="linkbtn bad-link" type="button" data-action="open-project" data-id="${esc(q.id)}" title="${esc(q.name||'')} megnyitása">${esc(q.name||'projekt')}</button>`).join(', ')}</span>`:''}</div>
      <select class="inp" data-crew-role="${i}" data-cmb="Szerep…" aria-label="Szerep"${D()}>${CREW_ROLES.map(rl=>`<option${OP_SUB.includes(rl)?' data-parent="Operatőr"':''}${rl===a.role?' selected':''}>${esc(rl)}</option>`).join('')}</select>
      <button class="x w" type="button" data-action="crew-remove" data-i="${i}" aria-label="Eltávolítás a projektből">×</button></div>`;}).join('');
  const sel='';
  const selRole=S.addCrew.role||(()=>{const miss=staffing(p).find(x=>x.have<x.need&&x.role!=='Projektvezető');return miss?miss.role:'Operatőr';})();   // alapból a hiányzó szerep (pl. fénytechnikus)
  const personOpts=sortedCrew.slice().sort((a,b)=>prioNum(a)-prioNum(b)||a.name.localeCompare(b.name,'hu')).map(cr=>{const busy=busyFor(cr.id,p);return `<option value="${esc(cr.id)}"${cr.id===sel?' selected':''}>${prioNum(cr)<9?'P'+prioNum(cr)+' · ':''}${esc(cr.name)}${(cr.roles||[]).length?' ('+esc(cr.roles.slice(0,2).join(', '))+')':''}${busy.length?' — foglalt: '+esc(busy.map(q=>q.name).join(', ')):''}</option>`;}).join('');
  const eqList=(p.equipment||[]).map(e=>({e,it:itemById(e.itemId)}));
  const catOf=x=>x.it?x.it.category||'Egyéb':'Törölt eszköz';
  const cats=[...new Set(eqList.map(catOf))].sort((a,b)=>invCats().indexOf(a)-invCats().indexOf(b));
  const eqHtml=cats.map(cat=>`<div class="eq-cat">${esc(cat)}</div>`+eqList.filter(x=>catOf(x)===cat).map(({e,it})=>{
    let note='';
    if(it){const free=num(it.qty)-usedElsewhere(it.id,p);
      if(num(e.qty)>free)note=`<span class="bad-txt">Csak ${Math.max(0,free)} db szabad ezen a napon</span>`;
      else if(it.condition&&it.condition!=='ok')note=`<span class="warn-txt">${esc(CONDITIONS[it.condition])}</span>`;
      else note=`<small>${free} / ${num(it.qty)} db szabad</small>`;}
    return `<div class="arow"><div class="who"><b>${esc(it?it.name:'Törölt eszköz')}</b>${note}</div>
      <input class="inp qty" type="number" min="1" inputmode="numeric" data-eq-qty="${esc(e.itemId)}" value="${num(e.qty)}" aria-label="Darabszám"${D()}>
      <button class="x w" type="button" data-action="eq-remove" data-id="${esc(e.itemId)}" aria-label="Eltávolítás">×</button></div>`;}).join('')).join('');
  const eqSel=S.addEq.item&&itemById(S.addEq.item)?S.addEq.item:'';
  const itemOpts=invCats().map(cat=>{const items=S.inventory.filter(i=>(i.category||'Egyéb')===cat&&i.condition!=='selejt').sort((a,b)=>a.name.localeCompare(b.name,'hu'));
    if(!items.length)return '';return `<optgroup label="${esc(cat)}">${items.map(i=>{const free=num(i.qty)-usedElsewhere(i.id,p);return `<option value="${esc(i.id)}"${i.id===eqSel?' selected':''}>${esc(i.name)} — ${free}/${num(i.qty)} szabad${i.condition&&i.condition!=='ok'?' ('+CONDITIONS[i.condition].toLowerCase()+')':''}</option>`;}).join('')}</optgroup>`;}).join('');
  /* ⚙️ Projekt beállításai: a fejléc ritkán használt gombjai egy menüben (Ervin, 2026-12-02) – a menü elemei ugyanazokat az akciókat hívják */
  const pgIt=(attrs,lbl,cls)=>`<button type="button" class="cg-it${cls?' '+cls:''}" ${attrs}>${lbl}</button>`;
  const pgMenu=ro()?'':[pgIt('data-action="proj-rename"','✏️ Név módosítása'),
    p.folderId?`<a class="cg-it" href="${esc(driveUrl(p.folderId))}" target="_blank" rel="noopener">📁 Projektmappa megnyitása ↗</a>`:pgIt('data-action="make-folder"','📁 Projektmappa létrehozása'),
    pgIt(`data-action="proj-history" data-id="${esc(p.id)}"`,'ℹ️ Részletek'),
    typeof rawAdd==='function'&&(isAdmin()||(S.me&&S.me.role==='editor'))&&p.status!=='lemondva'&&projById(p.id)?pgIt(`data-action="raw-add" data-pid="${esc(p.id)}" data-tip="Külön kártya az Utómunka részben: link beillesztése, küldés az ügyfélnek, megnyitás követése"`,'📦 Nyersanyag átadása'):'',
    p.calEventId?pgIt(`data-action="tab" data-tab="naptar" data-focus="${esc(r?r.start:'')}" data-tip="A „Terepi Munkák” Google Naptárban"`,'📅 Megnyitás a naptárban'):'',
    '<hr>',pgIt('data-action="cancel-toggle"',p.status==='lemondva'?'↩️ Visszaállítás':'🚫 Projekt lemondása'),
    pgIt('data-action="del-project"','🗑️ Projekt törlése','bad')].join('');
  const gearBtn=ro()?'':`<button class="mini dh-ic proj-gear" type="button" data-action="proj-gear" data-tip="Projekt beállításai" aria-label="Projekt beállításai" aria-haspopup="menu">⚙️</button><template class="pg-tpl">${pgMenu}</template>`;
  const iCut=(p.crew||[]).some(a=>a.crewId===(S.me&&S.me.crewId)&&a.role==='Vágó'),canDeliver=iCut&&['tervezes','helyszin','utomunka','leadva'].includes(p.status||'tervezes')&&needsDelivery(p);
  const vl=vidLink(p,'mini','Átadási link megnyitása ↗'+(p.deliveryPass?' 🔒':'')),xl=extraLinks(p,'mini');
  const dlPanel=!!(vl||xl)&&['leadva','jovahagyas','atadva'].includes(status)&&!(ro()&&!iCut&&r&&r.end<T);   // a Kész videók panel mutatja a linket – fent nem kell még egy gomb
  /* az átadási link a 4. lépés (Kész) kártyáján – a külön „Kész videók” panel megszűnt (Ervin, 2026-11-30) */
  const hasVidBtn=(p.videos||[]).some(v=>v.k!=='foto'&&(v.link||(v.vers||[]).length));   // ha a videók az appban megnyithatók („▶️ Videók”), külön átadási link nem kell
  const dlBtn=dlPanel&&!hasVidBtn?`${vidLink(p,'stage-site stage-big dl-stage','▶️ Átadási link ↗'+(p.deliveryPass?' 🔒':''),` style="background:var(--surface,#fff);color:#333;border:1px solid #ccc" data-tip="${esc((p.deliveredAt?'Átadva: '+fmtDay(p.deliveredAt)+'\n':'')+(String(p.deliveryNotes||'').slice(0,200)||'A videók letölthetők az átadási linkről.'))}"`)}${(isAdmin()||(S.me&&S.me.role==='editor'))&&!projClosed(p)?`<button type="button" class="stage-site" style="background:var(--surface,#fff);color:#333;border:1px solid #ccc;cursor:pointer" data-action="dl-edit" data-id="${esc(p.id)}" data-tip="Linkek módosítása">✏️</button>`:''}`:'';
  const delivery=(dlPanel?xl:vl+xl);
  return `<div class="dhead${ro()?' dhead-inline':''}">
    <div class="dtitle"><button class="back back-ic" type="button" data-action="back" aria-label="Vissza: ${S._fromTab==='naptar'?'Naptár':ro()?'Beosztásaim':'Összes projekt'}" data-tip="${S._fromTab==='naptar'?'Naptár':ro()?'Beosztásaim':'Összes projekt'}">←</button>${calBlock(r&&r.start)}<div class="grow"><h2><span class="pname">${esc(p.name||'Névtelen projekt')}</span>${(()=>{const opn=isAdmin()&&typeof unlockGet==='function'&&!!unlockGet(p.id);if(p.status==='atadva'&&!isAdmin())return DONE_CHECK;if(p.status!=='atadva'&&!opn)return '';const an=opn&&S._lkAnim===p.id?' lk-anim':'';
      return opn?` <button class="lock-badge proj-lock open${an}" type="button" data-action="proj-relock" data-tip="Felnyitva – kattints a lakatra a visszazáráshoz" aria-label="Projekt visszazárása">${lockSvg(true)}</button>`:` <button class="lock-badge proj-lock" type="button" data-action="proj-unlock" data-tip="Lezárt projekt – kattints a lakatra a felnyitáshoz" aria-label="Projekt felnyitása">${lockSvg(false)}</button>`;})()}${gearBtn}</h2>
      <p class="sub proj-sub">${esc([ro()?'':p.client,p.eventType,fmtRange(p)?fmtRange(p)+(p.startTime?', '+p.startTime+(p.endTime?'–'+p.endTime:''):''):'',p.venue].filter(Boolean).join(' · '))}</p></div></div>
    <div class="btns">${delivery}${(()=>{const me=S.me&&S.me.crewId,iv=me&&(p.invites||{})[me];return ro()&&iv&&iv.st==='yes'&&!iv.pre&&status!=='lemondva'&&validISO(p.date)&&p.date>todayISO()?`<button class="mini inv-cx-btn" type="button" data-action="inv-cancel" data-id="${esc(p.id)}">Mégsem tudom vállalni</button>`:'';})()}${p.calEventId?(ro()?`<button class="mini" type="button" data-action="tab" data-tab="naptar" data-focus="${esc(r?r.start:'')}" title="A „Terepi Munkák” Google Naptárban">📅 Naptárban</button>`:''):(validISO(p.date)&&!ro()&&!editOnly(p)?'<span class="hint" style="margin:0;align-self:center">📅 Mentéskor bekerül a Google Naptárba</span>':'')}</div>
    ${status==='lemondva'?`<div class="banner"><p><b>Ez a projekt le van mondva.</b>${p.cancelReason?` <span>Ok: <i>${esc(String(p.cancelReason).replace(/[.\s]+$/,''))}</i>.</span>`:''}</p><button class="btn outline small w" type="button" data-action="cancel-toggle">Visszaállítás</button></div>`:`${ro()&&!(p.crew||[]).some(a=>a.crewId===(S.me&&S.me.crewId)&&a.role==='Vágó')?'':`<div class="stages${ro()?' ro':''}${projClosed(p)?' locked':''}" role="group" aria-label="Projekt állapota" style="--n:${stList.length}">${stages.replace('<!--DLBTN-->',dlBtn)}</div>`}${projClosed(p)?`<p class="hint locked-hint">🔒 A projekt lezárva${p.deliveredAt?' ('+esc(fmtDay(p.deliveredAt))+')':''} – a lépések már nem módosíthatók.${isAdmin()?' A felnyitáshoz kattints a cím melletti lakatra.':''}</p>`:''}${!p.siteOk&&!ro()&&!editOnly(p)&&['utomunka','leadva','jovahagyas'].includes(status)?`<div class="site-rep warn"><b>🎬 A forgatás véget ért – hogy ment a helyszíni munka?</b><span>Jelöld be a beszámolót, hogy a projekt tovább léphessen.</span><button class="btn primary small" type="button" data-action="site-report">📝 Beszámoló</button></div>`:''}`}
    ${tentBanner(p)}
    ${iss.length?`<div class="issues">${iss.map(i=>issueRow(i,p.id)).join('')}</div>`:''}
    ${(ro()&&p.invPending||!ro()&&(S.myInvites||[]).some(x=>x.id===p.id&&(!x.st||x.st==='invited')))?(()=>{const me=S.me&&S.me.crewId,rl=[p.lead===me?'projektvezető':''].concat((p.crew||[]).filter(a=>a.crewId===me).map(a=>a.role.toLowerCase())).filter(Boolean);
      const pre=!!((p.invites||{})[me]||{}).pre||(S.myInvites||[]).some(x=>x.id===p.id&&x.pre);return `<div class="inv-banner"><div class="grow"><span class="inv-line">${pre?'⏳ Előfoglalás: szeretnénk előre lefoglalni erre a projektre'+(rl.length?', mint '+esc(rl.join(' és ')):'')+'. Szabadon tudod tartani a napot? A részleteket később küldjük.':'✉️ Meghívást kaptál erre a projektre'+(rl.length?', mint '+esc(rl.join(' és ')):'')+'. Elfogadod?'}</span>${(()=>{const f=myFeeOf(p);if(!f||!num(f.amount))return '';const nd=f.dayAmounts&&typeof f.dayAmounts==='object'?Object.keys(f.dayAmounts).length:0;return `<span class="inv-fee">💰 Díjad: <b>${ftFmt(num(f.amount))}</b> nettó${nd>1?' · '+nd+' napra összesen':''} – az elfogadással ezt a díjat fogadod el.</span>`;})()}</div><div class="inv-btns"><button type="button" class="btn primary" data-action="inv-answer" data-id="${esc(p.id)}" data-a="yes">✓ Igen</button><button type="button" class="btn outline" data-action="inv-answer" data-id="${esc(p.id)}" data-a="no">✗ Nem</button></div></div>`;})():''}
  </div>
  <div class="dfull${status==='lemondva'?' is-cancelled':''}"${status==='lemondva'?' inert':''}>
      <details class="panel fold basics" data-fold="basics"${FOLD.basics===true||(FOLD.basics==null&&missingReq(p).length)?' open':''}><summary><h3>📋 Alapadatok</h3></summary><div class="fields">
        ${(()=>{   /* két oszlop: bal – a rendezvény (név, típus, helyszín, időpont), jobb – az ügyfél és a kapcsolattartó */
        const tm=(k,l)=>fld(p,k,l,{ph:k.endsWith('EndTime')||k==='endTime'?'pl. 18:30':'pl. 10:00',im:'numeric'}).replace('data-field=','data-time="1" maxlength="5" data-field=');
        const DL=daysOf(p),dr=(x,i)=>`<div class="b-when b-day"><div class="field"><label for="f-day${i}">${i+2}. nap</label><input class="inp" id="f-day${i}" type="date" data-day-i="${i}" data-day-f="d" value="${esc(x.d)}"${p.date?` min="${esc(addDays(p.date,1))}"`:''}${D()}></div><div class="field"><label>Kezdés</label><input class="inp" type="text" inputmode="numeric" maxlength="5" data-time="1" data-day-i="${i}" data-day-f="s" value="${esc(x.s||'')}"${D()}></div><div class="field"><label>Végzés (kb.)</label><div class="b-day-end"><input class="inp" type="text" inputmode="numeric" maxlength="5" data-time="1" data-day-i="${i}" data-day-f="e" value="${esc(x.e||'')}"${D()}>${ro()?'':`<button type="button" class="b-day-del" data-action="day-del" data-i="${i}" title="Nap törlése" aria-label="${i+2}. nap törlése">×</button>`}</div></div></div>`;
        const when=editOnly(p)?`<div class="field">${fld(p,'date','✂️ Leadási határidő',{type:'date'}).replace(/^<div class="field[^"]*">/,'').replace(/<\/div>$/,'')}<span class="hint" style="margin:2px 0 0">Videóvágás: nincs helyszín és kezdési idő – csak a leadás napja számít.</span></div>`
          :`<div class="b-when">${fld(p,'date',DL.length?'1. nap':'Dátum',{type:'date'})}${tm('startTime','Kezdés')}${tm('endTime','Végzés (kb.)')}</div>${DL.map(dr).join('')}${ro()||!p.date?'':`<button type="button" class="linkbtn b-day-add" data-action="day-add">＋ Nap hozzáadása</button>`}`;
        const ev=`<div class="b-col">${fld(p,'name','Projekt neve')}<div class="b-row2">${selField(p,'eventType','Rendezvény típusa',p.eventType&&!EVENT_TYPES.includes(p.eventType)?EVENT_TYPES.concat([p.eventType]):EVENT_TYPES,{cmb:'Válassz típust…'})}${editOnly(p)?'':fld(p,'venue',`Helyszín${p.venue?` <a class="linkbtn" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.venue)}" target="_blank" rel="noopener" style="font-size:12px;margin-left:6px">📍 Térkép ↗</a>`:''}`,{ph:ro()?'':'Cím vagy helyszín neve…'})}</div>${when}</div>`;
        const cl=ro()?'':`<div class="b-col">${`${(()=>{const ci=[p.clientAddress,p.clientTax?'Adószám: '+p.clientTax:''].filter(Boolean).join(' · ');   /* a székhely / adószám a címke sorában, jobbra – így a két oszlop sorai egy vonalban maradnak (Ervin, 2026-12-19) */
          return `<div class="field b-client"><label for="f-client">Ügyfél</label>${ci?`<span class="hint b-client-info" title="${esc(ci)}">${esc(ci)}</span>`:''}<div class="combo"><input class="inp" id="f-client" type="text" autocomplete="off" value="${esc(p.client||'')}"${D()}></div></div>`;})()}`}${fld(p,'contactName','Kapcsolattartó')}<div class="b-row2 b-contact">${phoneField({key:'contactPhone',value:p.contactPhone,disabled:ro(),after:'<button class="btn ghost small vcf-btn" type="button" data-action="vcf" title="Névjegy a telefonra (QR-kód)" aria-label="Névjegy a telefonra">📇</button>'})}${fld(p,'contactEmail','E-mail',{type:'email'})}</div></div>`;
        const lkB=svcLockOf(p,'basic');return `${svcLockBar(p,'basic',lkB)}<div class="field full b-grid${ro()?' b-one':''}${lkB.on?' svc-locked ro-lock':''}"${lkB.on?' data-ro-lock="1"':''}>${ev}${cl}</div>`;})()}
        <div class="field full"><label for="f-notes">Jegyzetek</label><div class="inp rt-notes" id="f-notes" data-rt="notes" role="textbox" aria-multiline="true" data-ph="${D()?'–':''}" contenteditable="${D()||svcLockOf(p,'basic').on?'false':'true'}"${!D()&&svcLockOf(p,'basic').on?' data-ro-lock="1"':''}>${notesHtml(p.notes)}</div></div>
      </div></details>
  </div>
  ${status==='lemondva'&&isAdmin()&&typeof projBillingPanel==='function'?`<div style="margin-top:12px">${projBillingPanel(p)}</div>`:''}
  
  ${ro()?roContentPanel(p):(()=>{const nSel=nRec+nKrea+nTech+nIntG+postTasks(p).length,openEd=FOLD.content!=null?FOLD.content:!nSel;   // egy panel: felül az összesítő (kiosztással), alatta a kiválasztás
    const SL=!ro()&&!projLocked()&&(crewLocked(p)||crewPast(p)),SP=crewPast(p);   // a stáb utólagos feloldása a szolgáltatásokat nem nyitja (külön lakat)   // véglegesített csapatnál a szolgáltatások is zárolva (szürkén), feloldással bővíthetők
    return `<details class="panel content fold svc${SL&&!SP?' svc-locked':''}" data-fold="svc"${FOLD.svc!==false?' open':''}><summary><h3>🧾 Szolgáltatások ${foldAside(nRec+nKrea+nTech+nIntG)}${SL&&!SP?'<button class="lock-badge sec-lock svc-unlock-btn" type="button" data-action="crew-edit" aria-label="Szolgáltatások módosítása" data-tip="A szolgáltatások zárolva – ha utólag extra szolgáltatást kérnek, kattints: feloldja a szolgáltatásokat és a csapatot">'+LOCK_SVG+'</button>':''}</h3></summary>${SL&&!SP?`<p class="hint" style="margin:-4px 0 12px">A csapat véglegesítve van, ezért a szolgáltatások zárolva vannak. Ha utólag extra szolgáltatást kérnek, a „Szolgáltatások módosítása” gombbal oldhatod fel.</p>`:''}
    ${(()=>{let tc=topicCards(p,{camRow,dlRow,D});if(SL&&SP){const PF=pastField(p);tc=tc.replace('<h4 class="sub-h">📍 Terepi feladatok</h4><div class="tcards',PF?'<h4 class="sub-h">📍 Terepi feladatok</h4><div class="tcards':'<h4 class="sub-h">📍 Terepi feladatok</h4><div inert class="svc-locked tcards');}   /* lezajlott rendezvény: csak a terepi feladatok zártak, az utómunka (pl. utólag kért extra videók) a saját lakatjával szerkeszthető (Ervin, 2026-11-28) */
      const i=tc.indexOf('<div class="tc-cols');return (i>0?tc.slice(0,i):'')+`<div class="svc-body"${SL&&!SP?' inert':''}>${i>0?tc.slice(i):tc}</div>`;})()}</details>`;})()}
  <div class="crew-wide">${canSeeFees()?(()=>{const ce=crewEquipPanel(p,st,c,sortedCrew,leadOpts,leadBusy,personOpts,selRole,true);
    const CK=crewLockOf(p);return `<details class="panel fold crew-fin${CK.on?' svc-locked':''}" data-fold="crew"${FOLD.crew!==false?' open':''}><summary><h3>👥 Stáb és eszközök <span class="aside">${ce.aside}</span></h3></summary>${CK.btn}${ce.pn||''}<div class="crew-body${CK.on?' svc-locked':''}"${CK.on?' inert':''}>${ce.body}</div></details>${projBoardPanel(p)}
      <details class="panel fold money-panel" data-fold="money"${FOLD.money!==false?' open':''}><summary><h3>💰 ${isAdmin()?'Pénzügyek – büdzsé, termelői keret és díjak':'Termelői díjak és keret'}${isAdmin()?`<span class="aside">${intlBadge(p.client)}</span>`:''}</h3></summary>${projLocked()?`<p class="hint locked-hint">🔒 A projekt lezárva – a pénzügyek sem módosíthatók.${isAdmin()?' <button class="linkbtn" type="button" data-action="pen-pick" style="margin-left:6px" data-tip="Felnyitás nélkül is kiróható">🚨 Díjcsökkentés</button>':''}</p>`:''}<div class="money-body${projLocked()?' is-locked':''}"${projLocked()?' inert':''}>${financePanel(p,true)}</div></details>`;})()
    :crewEquipPanel(p,st,c,sortedCrew,leadOpts,leadBusy,personOpts,selRole)+projBoardPanel(p)+(ro()?(window._roKanban||''):'')}</div>
  ${status!=='lemondva'&&isAdmin()&&typeof projBillingPanel==='function'?`<div class="bill-after">${projBillingPanel(p)}</div>`:''}
  ${ro()&&p.myFee&&num(p.myFee.amount)&&(p.penalties||[]).some(x=>x.crewId===(S.me&&S.me.crewId))?myFeePanel(p):''}`;   // a díj a Kifizetések fülön látszik; itt csak díjcsökkentésnél (a kifogás miatt)
}

/* Projekt oldalán a videótábla (kanban) – ugyanaz, mint a naptárból nyíló „Videók” ablakban */
function projBoardPanel(p){if(ro()||!projById(p.id)||typeof laneModalBody!=='function')return '';
  const hasV=(Array.isArray(p.videos)&&p.videos.length)||(S.dirty&&vidPreview(projById(p.id),p).length),lkP=svcLockOf(p,'post'),dis=projLocked();
  const r=pr(p),dd=dueDate(p),own=validISO(p.dueAt),due=needsDelivery(p)?`<div class="due-row"><label for="f-dueAt">📅 Leadási határidő</label><input class="inp" id="f-dueAt" data-field="dueAt" type="date" value="${esc(dd||'')}"${r?` min="${esc(r.end)}"`:''}${dis?' disabled':''}><span class="hint">${own?'egyedi határidő':noDefDue(p)?'nincs megadva – add meg a vágási határidőt':'alapértelmezett: a rendezvény utáni nap'}</span></div>`:'';
  /* egy helyen: a megrendelt utómunka (kártyák: típus, név, ki végzi, + hozzáadás) és alatta a videók táblája (Ervin, 2026-12-04) */
  return `<details class="panel fold proj-board" data-fold="board"${FOLD.board===true||!hasV?' open':''}><summary><h3>🎬 Utómunka${typeof vfBar==='function'&&hasV?vfBar(projById(p.id)):''}</h3></summary>${svcLockBoth(p,[['post',lkP]])}${typeof rawCards==='function'?rawCards(p):''}${hasV?'':due}${(()=>{const h=postCards(p,dis,lkP,{top:hasV});return /pc-card/.test(h)||!hasV?`<div class="pb-cards">${h}</div>`:'';})()}${hasV&&typeof pnBox==='function'?pnBox(p.id):''}${typeof pnBox==='function'&&!editOnly(p)?pnBox('shoot:'+p.id):''}${hasV?`<div class="bd-proj" data-pid="${esc(p.id)}">${laneModalBody(p.id)}</div>`:''}</details>`;}

/* Utómunka-prioritás (Ervin, 2026-11-28): 1 = legsürgősebb, 2, 3; üres = nincs megadva. A kártyán színes jelvény; a vezető rákattintva állítja (1 → 2 → 3 → nincs). */
const PR_RANK=v=>[1,2,3].includes(+v.pr)?+v.pr:9;
const prCmp=(a,b)=>PR_RANK(a.v)-PR_RANK(b.v);
const prLane=L=>Math.min(9,...L.filter(c=>c.v.st!=='leadva'&&c.v.st!=='jovahagyva').map(c=>PR_RANK(c.v)));
function prChip(p,v,mgr){const n=[1,2,3].includes(+v.pr)?+v.pr:0;if(!n)return '';   /* prioritás nélkül nincs jel a kártyán – beállítani a kártya ⚙️ menüjében lehet (Ervin, 2026-12-15) */
  const t=n?n+'. prioritás'+(mgr?' – kattints a módosításhoz':''):'Prioritás megadása';
  if(v.st==='jovahagyva'||p.status==='atadva')return '';   /* lezárt munkánál nincs prioritás-jelzés */
  return mgr?`<button type="button" class="bd-pr pr-${n||'0'}" data-action="vid-prio" data-pid="${esc(p.id)}" data-vid="${esc(v.id)}" title="${t}" aria-label="${t}">${n?n+'.':'P'}</button>`:`<span class="bd-pr pr-${n}" title="${t}">${n}.</span>`;}
