/* 📝 Új szerződés (Ügyfelek fül): sablon választása → ügyfél és projekt adatai → minta (előnézet) → letöltés / mentés az ügyfél mappájába.
   A sablonok (docx) az Apps Scriptben vannak (contractTpl, csak ügyvezető); a kitöltés a böngészőben történik (JSZip), az előnézet docx-preview-val. */
const CT_TPL=[
  {k:'lumos_hatarozott',firm:'Lumos Motion Kft.',t:'Megbízási szerződés',d:'Egy projektre: helyszín, időpont, szolgáltatások, foglaló + végszámla (ÁFA-val).',hat:true,vat:true},
  {k:'lumos_keret',firm:'Lumos Motion Kft.',t:'Keretszerződés',d:'Visszatérő ügyfélnek: a megrendelések egyenként, a keret szerint.',hat:false,vat:true},
  {k:'egri_hatarozott',firm:'Egri Ervin E.V.',t:'Megbízási szerződés',d:'Egy projektre, alanyi adómentesen (ÁFA nélkül).',hat:true,vat:false},
  {k:'egri_keret',firm:'Egri Ervin E.V.',t:'Kizárólagos keretmegállapodás',d:'Visszatérő ügyfélnek, alanyi adómentesen.',hat:false,vat:false},
  {k:'lumos_shortok',firm:'Lumos Motion Kft.',t:'Kiállítói videós megbízás',d:'Rendezvényszervezővel: a kiállítóknak videókat adunk el, a szervező jutalékot kap.',hat:false,vat:true,sh:true}];
const ctTplOf=k=>CT_TPL.find(x=>x.k===k)||CT_TPL[0];
const CT_CACHE={};
const ctScript=src=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>no(new Error('Nem tölthető be: '+src));document.head.appendChild(s);});
async function ctLibs(){if(!window.JSZip)await jszipLib();if(!window.docx||!window.docx.renderAsync)await ctScript('vendor/docx-preview.min.js');}
const ctToday=()=>{const d=new Date();return d.getFullYear()+'. '+String(d.getMonth()+1).padStart(2,'0')+'. '+String(d.getDate()).padStart(2,'0')+'.';};
const ctFt=n=>String(Math.round(num(n))).replace(/\B(?=(\d{3})+(?!\d))/g,' ');
const ctDay=iso=>{if(!validISO(iso))return '';const d=toDate(iso);return iso.replace(/-/g,'. ')+'., '+F_WD_LONG(d);};
function F_WD_LONG(d){return ['vasárnap','hétfő','kedd','szerda','csütörtök','péntek','szombat'][d.getUTCDay()];}
function ctNew(){Object.keys(CT_CACHE).forEach(k=>delete CT_CACHE[k]);S.ct={step:1,tpl:'lumos_hatarozott',client:'',c_name:'',c_addr:'',c_tax:'',c_phone:'',c_email:'',c_rep:'',sig_name:'',sig_rep:'',date:ctToday(),pid:'',fee:'',locs:[{place:'',date:''}],svcs:[{name:'',qty:'1',ext:''}],rb_mode:'pct',rb_pct:'10',rb_min:'40000',rb_amt:'',rk_mode:'pct',rk_pct:'10',rk_min:'40000',rk_amt:'',rk_years:'5',dlv:'final',vt:'full'};ctStep1();}
/* 1. lépés: sablon */
/* 1. lépés: két döntés – melyik cég nevében (Lumos Motion Kft. / Egri Ervin E.V.), és milyen szerződés (Megbízási / Keretszerződés) */
function ctStep1(){const c=S.ct,cur=ctTplOf(c.tpl),firm=c._picked?cur.k.split('_')[0]:'',kind=c._picked?(cur.sh?'shortok':cur.hat?'hatarozott':'keret'):'';   // első megnyitáskor nincs előválasztás
  const opt=(name,v,on,t,d)=>`<label class="ct-tpl${on?' on':''}"><input type="radio" name="${name}" value="${v}"${on?' checked':''}><b>${t}</b>${d?`<small>${d}</small>`:''}</label>`;
  openModal('📝 Új szerződés – 1/3: sablon',`<div id="ct-firmbox"${firm?' hidden':''}><p class="hint" style="margin:-4px 0 8px">Melyik cég nevében?</p><div class="ct-tpls" data-g="firm">
      ${opt('ct_firm','lumos',firm==='lumos','Lumos Motion Kft.','')}${opt('ct_firm','egri',firm==='egri','Egri Ervin E.V.','')}</div></div>
    <div id="ct-kind"${firm?'':' hidden'}><p class="ct-firmsel"><span id="ct-firmname">${firm==='egri'?'Egri Ervin E.V.':'Lumos Motion Kft.'}</span> <button type="button" class="linkbtn" data-ct-chfirm="1">módosítás</button></p><p class="hint" style="margin:10px 0 8px">Milyen szerződés?</p><div class="ct-tpls" data-g="kind">
      ${opt('ct_kind','keret',kind==='keret','Keretszerződés','Visszatérő ügyfélnek: a megrendelések egyenként, a keret szerint.')}${opt('ct_kind','hatarozott',kind==='hatarozott','Megbízási szerződés','Egy projektre: helyszín, időpont, szolgáltatások, díj.')}<span class="ct-sh-opt"${firm==='egri'?' hidden':''}>${opt('ct_kind','shortok',kind==='shortok','Kiállítói videós megbízás','Rendezvényszervezővel: videók a kiállítóknak, jutalékkal.')}</span></div></div>
    <p class="ct-tpledit"><button type="button" class="linkbtn" data-action="ct-tpls">✏️ Sablonok szerkesztése Wordben (Drive)</button></p>`,
    {submitLabel:'Tovább →',noDraft:true,submit:fd=>{const f=fd.get('ct_firm'),k=fd.get('ct_kind');if(!f){toast('Válaszd ki, melyik cég nevében készül.',true);return;}if(!k){toast('Válaszd ki a szerződés típusát.',true);return;}
      c.tpl=f+'_'+k;c._picked=true;ctStep2();}});
  const sb=document.querySelector('#modalRoot .mfoot [type="submit"]');if(sb)sb.hidden=true;const mb=document.querySelector('#modalRoot .mbox');if(mb)mb.classList.add('ct-narrow');}   // nincs Tovább gomb: a típusra kattintva lép tovább
document.addEventListener('change',e=>{const t=e.target;if(t&&(t.name==='ct_firm'||t.name==='ct_kind')&&t.closest('.ct-tpls')){t.closest('.ct-tpls').querySelectorAll('.ct-tpl').forEach(l=>l.classList.toggle('on',l.contains(t)));
  if(t.name==='ct_firm'){const k=$('ct-kind'),fb=$('ct-firmbox'),fn=$('ct-firmname');if(fb)fb.hidden=true;if(fn)fn.textContent=t.value==='egri'?'Egri Ervin E.V.':'Lumos Motion Kft.';if(k)k.hidden=false;const so=document.querySelector('.ct-sh-opt');if(so)so.hidden=t.value!=='lumos';}}});
/* a típusra kattintás (akkor is, ha már ki volt jelölve – pl. visszalépés után) azonnal a 2. lépésre visz */
document.addEventListener('click',e=>{const l=e.target.closest&&e.target.closest('[data-g="kind"] .ct-tpl');if(!l||!S.ct)return;const f=document.querySelector('input[name="ct_firm"]:checked'),k=l.querySelector('input');if(!f||!k)return;
  S.ct.tpl=f.value+'_'+k.value;S.ct._picked=true;setTimeout(ctStep2,120);});
/* 2. lépés: ügyfél (és egy projektre szóló szerződésnél a projekt) adatai */
function ctRead(fd){const c=S.ct;if(fd.has('sh_form')){c.sh_base=fd.has('sh_base');c.sh_kf=fd.has('sh_kf');c.sh_promo=fd.has('sh_promo');}['vt','dealId','ev_name','ev_date','ev_place','sh_price','sh_comm','sh_settle','dlv','rb_mode','rb_pct','rb_min','rb_amt','rk_mode','rk_pct','rk_min','rk_amt','rk_years'].forEach(k=>{if(fd.has(k))c[k]=String(fd.get(k)||'').trim();});['rb_min','rb_amt','rk_min','rk_amt','rk_years'].forEach(k=>{c[k]=String(c[k]||'').replace(/[^\d]/g,'');});c.rb_pct=String(c.rb_pct||'').replace(/[^\d.,]/g,'');c.rk_pct=String(c.rk_pct||'').replace(/[^\d.,]/g,'');['c_name','c_addr','c_tax','c_phone','c_email','c_rep','sig_name','sig_rep','date','fee','lang'].forEach(k=>{if(fd.has(k))c[k]=String(fd.get(k)||'').trim();});
  c.fee=String(c.fee||'').replace(/\D/g,'');
  if(fd.has('loc_place_0')){c.locs=[];for(let i=0;fd.has('loc_place_'+i);i++)c.locs.push({place:String(fd.get('loc_place_'+i)||'').trim(),date:String(fd.get('loc_date_'+i)||'').trim()});}
  if(fd.has('svc_name_0')){c.svcs=[];for(let i=0;fd.has('svc_name_'+i);i++)c.svcs.push({name:String(fd.get('svc_name_'+i)||'').trim(),qty:String(fd.get('svc_qty_'+i)||'').trim(),ext:String(fd.get('svc_ext_'+i)||'').trim()});}}
function ctFillClient(name){const c=S.ct,cl=(S.clients||[]).find(x=>x.name===name);if(!cl)return;c.client=name;
  const rep=[cl.rep||cl.contactName,cl.repTitle||(cl.rep?'':cl.contactTitle)].filter(Boolean).join(', ');
  Object.assign(c,{c_name:cl.name||'',c_addr:cl.address||'',c_tax:cl.tax||'',c_phone:cl.repPhone||cl.contactPhone||'',c_email:cl.repEmail||cl.contactEmail||'',c_rep:rep,sig_name:cl.name||'',sig_rep:rep});if(typeof clientIntl==='function')c.lang=clientIntl(cl.name)?'en':'hu';if(!c.dealId){const d=ctDealsOpen().find(x=>String(x.client||'').trim().toLowerCase()===name.trim().toLowerCase());if(d)c.dealId=d.id;}}
function ctFillProject(pid){const c=S.ct,p=projById(pid);if(!p)return;c.pid=pid;{const d=(S.deals||[]).find(x=>x.projectId===pid);if(d)c.dealId=d.id;}const q=pr(p);
  c.locs=[{place:String(p.venue||'').trim(),date:q?(q.start===q.end?ctDay(q.start):ctDay(q.start)+' – '+ctDay(q.end)):''}];
  const sv=DELIVERABLES.filter(it=>num(p[it.k])>0).map(it=>({name:it.label,qty:String(num(p[it.k])),ext:''}));
  EXTRAS.filter(x=>p[x.k]&&!x.pct).forEach(x=>sv.push({name:x.label,qty:'1',ext:''}));if(p.x_nyersVetel)sv.push({name:'Nyersanyag átadása',qty:'1',ext:''});
  if(sv.length)c.svcs=sv;{const v=num(p.projectValue)||num(p.quotePrice);if(v)c.fee=String(Math.round(v));}if(!c.client&&p.client){ctFillClient(p.client);}}
function ctStep2(){const c=S.ct,tp=ctTplOf(c.tpl),f=(k,l,o={})=>`<div class="field${o.full?' full':''}"><label for="ct-${k}">${l}</label><input class="inp" id="ct-${k}" name="${k}" value="${esc(c[k]||'')}"${o.ph?``:''}${o.im?` inputmode="${o.im}"`:''}></div>`;
  const cls=(S.clients||[]).slice().sort((a,b)=>String(a.name).localeCompare(String(b.name),'hu'));
  const prj=tp.hat?S.projects.filter(p=>p.status!=='lemondva'&&(!c.client||!p.client||p.client===c.client)).sort((a,b)=>String(b.date||'').localeCompare(String(a.date||''))).slice(0,60):[];
  const fee=num(c.fee),half=Math.round(fee/2);
  const sht=ctShort();
  openModal(`📝 Új szerződés – 2/3: adatok`,`<p class="hint" style="margin:-4px 0 10px">${esc(tp.firm)} · ${esc(tp.t)}${sht?' · short videós':''}</p>
    <div class="fields"><div class="field${ctEnOk(tp)?'':' full'}"><label for="ct-cl">Ügyfél a listából</label><select class="inp" id="ct-cl" data-cmb="Ügyfél kiválasztása (kitölti az adatokat)…"><option value="">– kézzel töltöm ki –</option>${cls.map(x=>`<option value="${esc(x.name)}"${c.client===x.name?' selected':''}>${esc(x.name)}</option>`).join('')}</select></div>
    ${ctEnOk(tp)?`<div class="field"><label for="ct-lang">A szerződés nyelve</label><select class="inp" id="ct-lang" name="lang" data-cmb="Nyelv…"><option value="hu"${c.lang!=='en'?' selected':''}>🇭🇺 Magyar</option><option value="en"${c.lang==='en'?' selected':''}>🇬🇧 Angol (külföldi ügyfélnek)</option></select>${(()=>{const x=typeof clientIntl==='function'&&clientIntl(c.client);return x?`<span class="hint">${x.flag} Külföldi ügyfél – ${x.eu?'EU-s partner, fordított adózás: a díjak nettóként, „reverse charge” (fordított adózás) megjegyzéssel szerepelnek':'EU-n kívüli partner: a díjak nettóként, „no Hungarian VAT” megjegyzéssel szerepelnek'}.</span>`:'';})()}${c.lang==='en'?'<span class="hint">A kézzel kitöltött mezőket (szolgáltatások, helyszín, rendezvény) angolul írd be – ezek változatlanul kerülnek a szerződésbe.</span>':''}</div>`:''}
    ${tp.hat||tp.sh?'':`<div class="field full"><label for="ct-vt">A szerződés típusa</label><select class="inp" id="ct-vt" name="vt" data-cmb="Típus…">${CT_VT.map(([v,t])=>`<option value="${v}"${(c.vt||'full')===v?' selected':''}>${t}</option>`).join('')}</select>${sht?'<span class="hint">Előre fizetés: a díj beérkezése után forgatunk.</span>':''}</div>`}
    ${ctDealField()}
    <h4 class="sub-h full" style="margin:6px 0 0">Megrendelő</h4>
    ${f('c_name','Név',{full:true})}${f('c_addr','Cím',{full:true})}${f('c_tax','Adószám')}${f('c_phone','Telefonszám')}${f('c_email','E-mail cím')}${f('c_rep','Képviseli',{ph:'Név, titulus'})}
    ${tp.hat?`<h4 class="sub-h full" style="margin:10px 0 0">Projekt</h4>
    <div class="field full"><label for="ct-pj">Kitöltés projektből (nem kötelező)</label><select class="inp" id="ct-pj" data-cmb="Projekt kiválasztása…"><option value="">–</option>${prj.map(p=>`<option value="${esc(p.id)}"${c.pid===p.id?' selected':''}>${esc((p.date||'')+' · '+(p.name||''))}</option>`).join('')}</select></div>
    <div class="field full"><label>Helyszín és dátum</label><div class="ct-rows">${c.locs.map((l,i)=>`<div class="ct-row ct-row2"><input class="inp" name="loc_place_${i}" value="${esc(l.place)}" placeholder="Helyszín"><input class="inp" name="loc_date_${i}" value="${esc(l.date)}" placeholder="Dátum, pl. 2026. 11. 07., szombat">${c.locs.length>1?`<button type="button" class="mini ct-del" data-action="ct-row-del" data-t="locs" data-i="${i}" aria-label="Sor törlése">✕</button>`:''}</div>`).join('')}</div><button type="button" class="linkbtn" data-action="ct-row-add" data-t="locs">+ Helyszín</button></div>
    <div class="field full"><label>Szolgáltatások</label><div class="ct-rows"><div class="ct-row ct-row3 ct-hd"><span>Megnevezés</span><span>Darab</span><span>Terjedelem</span></div>${c.svcs.map((s,i)=>`<div class="ct-row ct-row3"><input class="inp" name="svc_name_${i}" value="${esc(s.name)}"><input class="inp" name="svc_qty_${i}" value="${esc(s.qty)}" inputmode="numeric"><input class="inp" name="svc_ext_${i}" value="${esc(s.ext)}">${c.svcs.length>1?`<button type="button" class="mini ct-del" data-action="ct-row-del" data-t="svcs" data-i="${i}" aria-label="Sor törlése">✕</button>`:''}</div>`).join('')}</div><button type="button" class="linkbtn" data-action="ct-row-add" data-t="svcs">+ Szolgáltatás</button></div>
    <div class="field"><label for="ct-fee">Díj összesen (nettó)</label><div class="money"><input class="inp money-inp" id="ct-fee" name="fee" value="${esc(c.fee?ctFt(c.fee):'')}" inputmode="numeric" data-money="big"><span class="money-unit">Ft</span></div>${tp.vat?`<span class="hint" id="ct-half">Foglaló és végszámla: 2 × ${ctFt(half)} Ft + ÁFA</span>`:'<span class="hint">Alanyi adómentes – ÁFA nélkül</span>'}</div>`:''}
    ${tp.sh?ctShFields():''}
    ${tp.hat||tp.sh||sht?'':`<h4 class="sub-h full" style="margin:10px 0 0">Az elkészült anyag átadása</h4>
    <div class="field full"><label for="ct-dlv">Mikor kapja meg a Megrendelő a kész anyagot?</label><select class="inp" id="ct-dlv" name="dlv" data-cmb="Válassz…">${CT_DLV.map(([v,t])=>`<option value="${v}"${(c.dlv||'final')===v?' selected':''}>${t}</option>`).join('')}</select></div>`}
    ${tp.sh?'':`<h4 class="sub-h full" style="margin:10px 0 0">Nyersanyag (opcionális szolgáltatások)</h4>
    ${ctRawRow('rb','Nyersanyag átadása','Mennyiért adjuk át a teljes nyersanyagot?')}
    ${ctRawRow('rk','Archiválás a NAS rendszerünkön','Mennyiért őrizzük meg a nyersanyagot?')}
    <div class="field full"><label for="ct-rk_years">Archiválás időtartama</label><span class="ct-u"><input class="inp ct-n3" id="ct-rk_years" name="rk_years" value="${esc(c.rk_years||'5')}" inputmode="numeric"><span>év</span></span></div>`}
    <h4 class="sub-h full" style="margin:10px 0 0">Aláírás</h4>
    ${f('sig_name','Aláíró cég (Megrendelő)')}${f('sig_rep','Képviseli (aláírás alatt)')}${f('date','Kelt (dátum)',{ph:'2026. 11. 12.'})}</div>`,
    {submitLabel:'Minta megtekintése →',noDraft:true,left:`<button type="button" class="btn ghost" data-action="ct-back" data-s="1">← Vissza</button>`,submit:fd=>{ctRead(fd);const c2=S.ct;
      if(!c2.c_name){toast('Add meg a megrendelő nevét.',true);return;}if(!c2.sig_name)c2.sig_name=c2.c_name;if(!c2.sig_rep)c2.sig_rep=c2.c_rep;if(tp.hat&&!num(String(c2.fee).replace(/\s/g,''))){toast('Add meg a díjat.',true);return;}ctStep3();}});}
document.addEventListener('change',e=>{const t=e.target;if(!t||!S.ct)return;
  if(t.id==='ct-lang'||t.id==='ct-vt'){const f=$('mform');if(f)ctRead(new FormData(f));ctStep2();return;}if(t.id==='ct-cl'||t.id==='ct-pj'){const f=$('mform');if(f)ctRead(new FormData(f));if(t.id==='ct-cl'){if(t.value)ctFillClient(t.value);else S.ct.client='';}else if(t.value)ctFillProject(t.value);else S.ct.pid='';ctStep2();}});
document.addEventListener('input',e=>{const t=e.target;if(t&&t.id==='ct-fee'){const h=$('ct-half'),n=num(String(t.value).replace(/\s/g,''));if(h)h.textContent='Foglaló és végszámla: 2 × '+ctFt(Math.round(n/2))+' Ft + ÁFA';}});
Object.assign(ACT,{
  'new-contract':()=>{if(!isAdmin())return;ctNew();},
  'ct-back':b=>{const f=$('mform');if(f&&S.ct.step!==3)ctRead(new FormData(f));b.dataset.s==='1'?ctStep1():ctStep2();},
  'ct-row-add':b=>{const f=$('mform');if(f)ctRead(new FormData(f));const k=b.dataset.t;S.ct[k].push(k==='locs'?{place:'',date:''}:{name:'',qty:'1',ext:''});ctStep2();},
  'ct-row-del':b=>{const f=$('mform');if(f)ctRead(new FormData(f));S.ct[b.dataset.t].splice(Number(b.dataset.i),1);ctStep2();},
  'ct-pdf':async b=>{b.disabled=true;const t=b.textContent;b.textContent='PDF készül…';try{const r=await ctBuild(),b64=(S.ct&&S.ct._pdf)||await ctPdf(r.blob),bin=atob(b64),u8=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u8[i]=bin.charCodeAt(i);
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([u8],{type:'application/pdf'}));a.download=r.name.replace(/\.docx$/i,'')+'.pdf';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},1500);}catch(e){handleErr(e);}finally{b.disabled=false;b.textContent=t;}},
  'ct-dl':async()=>{try{const r=await ctBuild();const a=document.createElement('a');a.href=URL.createObjectURL(r.blob);a.download=r.name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},1500);}catch(e){handleErr(e);}}
});
/* A „Kelt” és az aláírások ne kerüljenek egyedül egy új oldal tetejére (Ervin, 2026-12-14): az utolsó szöveges bekezdéstől az aláírásokig minden
   „a következővel együtt” marad (keepNext / keepLines, a táblázatsor nem törik) – ha nem fér az előző oldalra, az utolsó bekezdés is átkerül vele. */
function ctKeepSig(x){try{const m=/Kelt\s*:|Dated?\s*:|Place and date/.exec(x);if(!m)return x;
    const pStart=i=>Math.max(x.lastIndexOf('<w:p ',i),x.lastIndexOf('<w:p>',i));
    let st=pStart(m.index);if(st<0)return x;
    /* visszafelé: az üres bekezdéseken át az utolsó szöveges bekezdésig (a záró mondat a „Kelt”-tel együtt marad) */
    for(let k=0,j=st;k<12;k++){const pj=pStart(j-1);if(pj<0)break;const seg=x.slice(pj,j);if(/<w:tbl[ >]/.test(seg)||/<\/w:tc>/.test(seg))break;st=pj;j=pj;if(/<w:t[^>]*>[^<]*\S[^<]*<\/w:t>/.test(seg))break;}
    const end=x.lastIndexOf('<w:sectPr');const head=x.slice(0,st),body=x.slice(st,end<st?x.length:end),tail=end<st?'':x.slice(end);
    const kn=body.replace(/<w:p( [^>]*)?>(?!<w:pPr)/g,(q)=>q+'<w:pPr><w:keepNext/><w:keepLines/></w:pPr>')
      .replace(/<w:pPr>((?:<w:pStyle [^>]*\/>)?)(?!(?:(?!<\/w:pPr>)[\s\S])*<w:keepNext)/g,'<w:pPr>$1<w:keepNext/><w:keepLines/>')
      .replace(/<w:tr( [^>]*)?>(?!<w:trPr)/g,(q)=>q+'<w:trPr><w:cantSplit/></w:trPr>')
      .replace(/<w:trPr>(?!(?:(?!<\/w:trPr>)[\s\S])*<w:cantSplit)/g,'<w:trPr><w:cantSplit/>');
    return head+kn+tail;}catch(e){console.warn('Aláírás-blokk:',e);return x;}}
/* a docx kitöltése: {mező} helyőrzők; a helyszín- és szolgáltatássor annyiszor ismétlődik, ahány tétel van */
/* 1.1. pont: a rendezvény leírása a meglévő adatokból – ami nincs megadva, kimarad (nem „…”); a Word-sorok közötti címkék megmaradnak */
function ctShPhrase(x,EN){const c=S.ct,ev=String(c.ev_name||'').trim(),pl=String(c.ev_place||'').trim(),T=EN?ctShTokensEn():ctShTokens(),wh=T.ev_when,G='((?:<[^>]*>)*)';
  const rx=L=>new RegExp(L.map(z=>z.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join(G));
  const art=z=>/^[aáeéiíoóöőuúüűAÁEÉIÍOÓÖŐUÚÜŰ5]/.test(z)?'az':'a';
  const ph=EN?(ev?`the ${ev} event`:'the event organised by the Client')+(wh?', held on '+wh+(pl?' at '+pl:''):pl?', held at '+pl:'')
    :(wh||pl)?`${wh?'a '+wh+(pl?', '+pl:''):art(pl)+' '+pl} megrendezésre kerülő ${ev?ev+' ':''}rendezvény`:ev?`${art(ev)} ${ev} rendezvény`:'a Megrendelő által szervezett rendezvény';
  const L=EN?['the ','{ev_name}',' event, held on ','{ev_when}',' at ','{ev_place}']:['a ','{ev_when}',', ','{ev_place}',' megrendezésre kerülő ','{ev_name}',' rendezvény'];
  const X=z=>String(z).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  x=x.replace(rx(L),(...a)=>X(ph)+a.slice(1,L.length).join(''));
  if(!ev)x=x.replace(new RegExp('(?: –| …| -)? ?'+G+'\\{ev_name\\}'),'$1');   /* címsor: rendezvény neve nélkül */
  return x;}
async function ctBuild(){const c=S.ct,tp=ctTplOf(c.tpl),EN=ctEn();await ctLibs();
  const SH=ctShort(),tk=c.tpl+(SH?'_short':'')+(EN?'_en':''),t=CT_CACHE[tk]||(CT_CACHE[tk]=await call('contractTpl',{k:tk}));
  const z=await window.JSZip.loadAsync(t.zip,{base64:true});if(!t.full)z.file('word/media/image1.png',t.img,{base64:true});   // a Drive-os (Wordben szerkesztett) sablon a saját képeivel jön
  let x=ctJoinTokens(await z.file('word/document.xml').async('string'));
  x=x.replace(/<w:tbl>[\s\S]*?<\/w:tbl>/g,t=>t.replace(/<w:jc w:val="(both|distribute)"\/>/g,'<w:jc w:val="left"/>'));   // táblázatban nincs sorkizárás (a nevek, címek ne húzódjanak szét)
  const X=s=>String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  const fill=(s,o)=>s.replace(/\{(\w+)\}/g,(m,k)=>Object.prototype.hasOwnProperty.call(o,k)?X(o[k]):m);
  const rep=(s,tok,items)=>{const i=s.indexOf(tok);if(i<0)return s;const st=Math.max(s.lastIndexOf('<w:tr ',i),s.lastIndexOf('<w:tr>',i)),en=s.indexOf('</w:tr>',i)+7;const row=s.slice(st,en);return s.slice(0,st)+items.map(it=>fill(row,it)).join('')+s.slice(en);};
  const fee=num(String(c.fee).replace(/\s/g,'')),dep=Math.round(fee/2),Ft=EN?ctFtEn:ctFt,dd=v=>EN?ctDateEn(v):v;
  if(tp.hat){const L=c.locs.filter(l=>l.place||l.date),V=c.svcs.filter(s=>s.name);
    x=rep(x,'{l_place}',(L.length?L:[{place:'',date:''}]).map((l,i)=>({l_n:(i+1)+'.',l_place:l.place,l_date:dd(l.date)})));
    x=rep(x,'{s_name}',(V.length?V:[{name:'',qty:'',ext:''}]).map(s=>({s_name:s.name,s_qty:s.qty,s_ext:s.ext})));}
  if(tp.sh)x=ctShPhrase(x,EN);
  if(tp.sh)x=fill(x,EN?Object.assign(ctShTokensEn(),{p31:ctShTokensEn().p31+ctNoteMk()}):ctShTokens());
  x=x.replace(/<w:p[ >](?:(?!<w:p[ >])[\s\S])*?@@DEL@@(?:(?!<w:p[ >])[\s\S])*?<\/w:p>/g,'');   // kihagyott (opcionális) bekezdések
  x=fill(x,{deliv:SH?'':EN?ctDlvTextEn(tp)+ctNoteMk():ctDlvText(tp),raw_buy:EN?ctRawTextEn('rb',tp):ctRawText('rb',tp),raw_keep:EN?ctRawTextEn('rk',tp):ctRawText('rk',tp),c_name:c.c_name,c_addr:c.c_addr,c_tax:c.c_tax,c_phone:c.c_phone,c_email:c.c_email,c_rep:c.c_rep,sig_name:c.sig_name||c.c_name,sig_rep:c.sig_rep||c.c_rep,date:dd(c.date),fee_dep:Ft(dep),fee_fin:Ft(fee-dep),fee_tot:Ft(fee)});
  if(!(c.sig_rep||c.c_rep))x=x.replace(EN?/represented by: \{sig_rep\}/:/képviseli: \{sig_rep\}/,'');
  if(EN){const ix=typeof clientIntl==='function'&&clientIntl(c.client||c.c_name);if(ix){x=x.replace(/ \+ VAT/g,' net');
    const nt=ix.eu?'net amounts; VAT is to be accounted for by the Client under the reverse-charge mechanism':'net amounts; no Hungarian VAT is charged, as the place of supply is outside Hungary';
    if(tp.hat)x=x.replace('the following service fee:',`the following service fee (${nt}):`);
    x=x.replace('@@NOTE@@',X(' All fees are '+nt+'.'));}}   // külföldi ügyfélnél nincs magyar áfa: „net, reverse charge” / „net, no Hungarian VAT”
  z.file('word/document.xml',x);
  const blob=await z.generateAsync({type:'blob',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});
  const slug=x=>String(x||'').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^\w]+/g,'_').replace(/^_|_$/g,'');
  const nm=(EN?(tp.sh?'Service_agreement_exhibitor_videos':tp.hat?'Service_agreement':'Framework_agreement'):(tp.sh?'Megbizasi_szerzodes_kiallitoi_videok':tp.hat?'Megbizasi_szerzodes':SH?'Keretszerzodes_short_videok':'Keretszerzodes'))+'_'+(slug(c.c_name)||'ugyfel')+'_'+slug(tp.firm)+'.docx';   // pl. Keretszerzodes_Empatia_Sztori_Nonprofit_Kft_Lumos_Motion_Kft.docx
  return {blob,name:nm};}
/* 3. lépés: minta (előnézet) */
/* a Word-számozást (CSS counter / counter-set) a PDF-rajzoló nem ismeri jól („3.8.” „3.1.” helyett): kiszámoljuk, és szövegként írjuk be */
function ctFixCounters(root){const C={},roman=(n,up)=>{const m=[[1000,'m'],[900,'cm'],[500,'d'],[400,'cd'],[100,'c'],[90,'xc'],[50,'l'],[40,'xl'],[10,'x'],[9,'ix'],[5,'v'],[4,'iv'],[1,'i']];let s='';m.forEach(([v,r])=>{while(n>=v){s+=r;n-=v;}});return up?s.toUpperCase():s;};
  const fmt=(n,st)=>st==='lower-alpha'||st==='lower-latin'?String.fromCharCode(96+((n-1)%26+1)):st==='upper-alpha'||st==='upper-latin'?String.fromCharCode(64+((n-1)%26+1)):st==='lower-roman'?roman(n):st==='upper-roman'?roman(n,true):st==='decimal-leading-zero'?String(n).padStart(2,'0'):String(n);
  const parse=v=>{const out=[];if(!v||v==='none')return out;const re=/(-?[A-Za-z_][\w-]*)(?:\s+(-?\d+))?/g;let m;while((m=re.exec(v)))out.push([m[1],m[2]==null?null:+m[2]]);return out;};
  const apply=cs=>{parse(cs.counterReset).forEach(([n,v])=>{C[n]=v==null?0:v;});parse(cs.counterSet).forEach(([n,v])=>{C[n]=v==null?0:v;});parse(cs.counterIncrement).forEach(([n,v])=>{C[n]=(C[n]||0)+(v==null?1:v);});};
  const unesc=x=>x.replace(/\\([0-9a-fA-F]{1,6})\s?/g,(a,h)=>String.fromCodePoint(parseInt(h,16))).replace(/\\(.)/g,'$1');
  const cssStr=x=>'"'+x.replace(/\\/g,'\\\\').replace(/"/g,'\\"').replace(/\t/g,'  ').replace(/\n/g,' ')+'"';
  let css='',i=0;
  root.querySelectorAll('*').forEach(el=>{apply(getComputedStyle(el));const b=getComputedStyle(el,'::before');apply(b);const ct=b.content;if(!ct||ct.indexOf('counter')<0)return;
    const txt=ct.replace(/"((?:[^"\\]|\\.)*)"|counters?\(([\w-]+)(?:,\s*"[^"]*")?(?:,\s*([\w-]+))?\)|\s+/g,(all,str,name,st)=>str!=null?unesc(str):name?fmt(C[name]||0,st||'decimal'):'');
    const id='cn'+(i++);el.setAttribute('data-cn',id);css+=`[data-cn="${id}"]::before{content:${cssStr(txt)}!important;counter-increment:none!important;counter-reset:none!important;counter-set:none!important}`;});
  const st=document.createElement('style');st.textContent=css;root.appendChild(st);}
/* a szerződés táblázatai a lapon belül maradnak (az app általános min. 780 px-es táblázatszélessége és a Word lebegő táblázatai széthúznák) */
function ctTidy(box){const hy=document.createElement('style');hy.textContent='section.docx,section.docx *{hyphens:manual!important;-webkit-hyphens:manual!important}';box.appendChild(hy);   // a böngésző automatikus elválasztását a PDF-rajzoló nem ismeri (szóvégek levágódtak)
  box.querySelectorAll('section.docx table').forEach(t=>{t.style.minWidth='0';if(t.closest('td'))return;const cols=[...t.querySelectorAll(':scope > colgroup > col')],ws=cols.map(c=>parseFloat(c.style.width)||0),sum=ws.reduce((a,b)=>a+b,0);
  t.style.float='none';t.style.marginLeft='0';t.style.marginRight='0';t.style.width='100%';t.style.tableLayout='fixed';if(cols.length===2&&sum>0){cols[0].style.width='30%';cols[1].style.width='70%';}else if(sum>0)cols.forEach((c,i)=>{c.style.width=(ws[i]/sum*100)+'%';});   // a két oszlopos (adat)táblázatok egyforma oszlopokkal
  t.querySelectorAll('td,th').forEach(td=>{td.style.wordBreak='break-word';});});}
/* a kitöltött szerződés PDF-ben: a docx megjelenítve, majd A4-es oldalakra tördelve (ami elfér egy oldalon, nem vágódik ketté) */
const ctB64=blob=>new Promise((ok,no)=>{const fr=new FileReader();fr.onload=()=>ok(String(fr.result).split(',')[1]||'');fr.onerror=no;fr.readAsDataURL(blob);});
/* a PDF-et a Google készíti a kitöltött Word-fájlból (ugyanúgy néz ki, mint Wordből exportálva); ha nem sikerül, tartalékként a böngésző rajzolja */
async function ctPdf(blob){try{const docx=await new Promise((ok,no)=>{const fr=new FileReader();fr.onload=()=>ok(String(fr.result).split(',')[1]||'');fr.onerror=no;fr.readAsDataURL(blob);});
    const r=await call('contractPdf',{docx});if(r&&r.pdf)return r.pdf;}catch(e){console.warn('Google PDF nem sikerült, tartalék:',e);}
  return ctPdfLocal(blob);}
async function ctPdfLocal(blob){await ctLibs();const lib=await h2pLib(),host=document.createElement('div');host.style.cssText='position:fixed;left:0;top:0;z-index:-1;width:794px;background:#fff';host.innerHTML='<div style="width:794px;background:#fff"></div>';document.body.appendChild(host);const box=host.firstElementChild;   // a rögzített (fixed) gazdát nem adjuk át a PDF-készítőnek, csak a belső dobozt
  try{await window.docx.renderAsync(blob,box,box,{useBase64URL:true,inWrapper:true,ignoreLastRenderedPageBreak:true,breakPages:false,ignoreHeight:true});
    box.querySelectorAll('.docx-wrapper').forEach(w=>{w.style.background='#fff';w.style.padding='0';w.style.display='block';});
    box.querySelectorAll('section.docx').forEach(x=>{x.style.paddingBottom='0';x.style.minHeight='0';x.style.boxShadow='none';x.style.margin='0';x.style.background='#fff';});
    ctTidy(box);ctFixCounters(box);
    await Promise.all([...host.querySelectorAll('img')].map(im=>im.complete?0:new Promise(r=>{im.onload=im.onerror=r;})));if(document.fonts&&document.fonts.ready)await document.fonts.ready;
    const M=12,pageH=794*(297-2*M)/210,top0=box.getBoundingClientRect().top,sec=box.querySelector('section.docx');
    const els=sec?[...sec.children].flatMap(c=>c.tagName==='ARTICLE'?[...c.children]:[c]):[];let ps=0;
    els.forEach(el=>{const r=el.getBoundingClientRect(),t=r.top-top0,b=r.bottom-top0;if(b-ps<=pageH+1)return;
      if(r.height<=pageH&&t>ps+1){const sp=document.createElement('div');sp.style.cssText='height:'+(ps+pageH-t)+'px';el.parentNode.insertBefore(sp,el);
        const t2=el.getBoundingClientRect().top-top0,over=t2-(ps+pageH);if(over>0)sp.style.height=Math.max(0,parseFloat(sp.style.height)-over)+'px';ps+=pageH;}
      else{while(b-ps>pageH)ps+=pageH;}});
    const uri=await lib().set({margin:[M,0,M,0],image:{type:'jpeg',quality:.95},html2canvas:{scale:2,scrollX:0,scrollY:0,useCORS:true},jsPDF:{unit:'mm',format:'a4',orientation:'portrait'},pagebreak:{mode:[]}}).from(box).outputPdf('datauristring');
    return String(uri).split(',')[1]||'';}
  finally{host.remove();}}
const ctSig=()=>JSON.stringify(Object.keys(S.ct).filter(k=>k[0]!=='_'&&k!=='step').sort().map(k=>[k,S.ct[k]]));   // a PDF csak akkor készül újra, ha valamelyik mező változott
let CT_SAVE=null;
async function ctStep3(keep){const c=S.ct,tp=ctTplOf(c.tpl);c.step=3;if(!keep&&c._pdfSig!==ctSig()){c._pdf=null;c._pages=null;}
  openModal('📝 Új szerződés – 3/3: minta',`<p class="hint" style="margin:-4px 0 10px">${esc(tp.firm)} · ${esc(tp.t)}${ctShort()?' · short videós':''} · ${esc(c.c_name)} – így fog kinézni. Ha valami nem stimmel, menj vissza és javítsd.</p><div class="ct-prev" id="ctPrev"><div class="loading"><span class="spin"></span>Minta készítése…</div></div>`,
    {submitLabel:'📨 Küldés az ügyfélnek',noDraft:true,left:`<button type="button" class="btn ghost" data-action="ct-back" data-s="2">← Vissza</button><button type="button" class="btn outline" data-action="ct-dl" title="Letöltés Word-fájlként">⬇ .docx</button><button type="button" class="btn outline" data-action="ct-pdf" title="Letöltés PDF-ként">⬇ .pdf</button><button type="button" class="btn outline" data-action="ct-save" title="Csak az ügyfél mappájába menti (aláíratlan tervezetként), e-mail nem megy ki">💾 Csak mentés</button>`,
     submit:async()=>{if(!c._pdf)c._pdf=await ctPdf((await ctBuild()).blob);await ctSendPrev();}});   /* a fő gomb a küldés; a „Csak mentés” nem küld e-mailt (Ervin, 2026-12-14) */
  const box=$('ctPrev');document.querySelector('#mform')&&document.querySelector('#mform').classList.add('ct-wide');
  CT_SAVE=async()=>{const r=await ctBuild();const b64=c._pdf||await ctPdf(r.blob),pdfName=r.name.replace(/\.docx$/i,'')+'.pdf';   // az ügyfél mappájába PDF kerül
       const d=await call('clientDocUpload',{client:c.client||c.c_name,b64,name:pdfName,mime:'application/pdf',kind:tp.hat||tp.sh?'egyeb':'keret',draft:true});   /* aláíratlan tervezet: nem „_alairt”, és nem számít érvényes keretszerződésnek */
       try{await call('clientDocUpload',{client:c.client||c.c_name,b64:await ctB64(r.blob),name:pdfName.replace(/\.pdf$/i,'')+'.docx',mime:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',plain:true});}catch(e){toast('A .docx változat mentése nem sikerült: '+(e.message||e),true);}   // a szerkeszthető változat is a mappába kerül
       closeModal();toast('Tervezet mentve az ügyfél mappájába (nincs kiküldve): '+(c.client||c.c_name));if(d)try{finApply(d);}catch(e){}S.ct=null;render(true);};
  const show=pages=>{box.innerHTML=`<div class="ct-pages">${pages.map((u,i)=>`<div class="ct-page qs-page"><img src="${typeof u==='string'?u:u.img}" alt="${i+1}. oldal">${typeof u==='string'?'':u.tl||''}<span class="ct-pn">${i+1}/${pages.length}</span></div>`).join('')}</div>`;try{qsTextFit(box);}catch(e){}};   /* kijelölhető szöveg (mint a kiküldött ajánlatnál) */
  if(c._pdf&&c._pages){show(c._pages);return;}
  try{const sig=ctSig(),r=await ctBuild(),b64=c._pdf||await ctPdf(r.blob);c._pdf=b64;c._pdfSig=sig;if(!$('ctPrev'))return;   // a minta maga a PDF (oldalanként), pontosan ez kerül a mappába
    const lib=await pdfLib(),bin=atob(b64),u8=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u8[i]=bin.charCodeAt(i);
    const doc=await lib.getDocument({data:u8,isEvalSupported:false}).promise,pages=[];
    for(let i=1;i<=doc.numPages;i++){const pg=await doc.getPage(i),vp=pg.getViewport({scale:1.6}),cv=document.createElement('canvas');cv.width=vp.width;cv.height=vp.height;await pg.render({canvasContext:cv.getContext('2d'),viewport:vp}).promise;let tl='';try{tl=(await qsTextLayer(lib,pg)).outerHTML;}catch(e){}pages.push({img:cv.toDataURL('image/jpeg',.88),tl});}
    c._pages=pages;show(pages);}
  catch(e){if(box)box.innerHTML=`<p class="bad-txt">A minta nem készíthető el: ${esc(errText(e))}</p>`;}}

/* 📨 Küldés: a szerződés PDF-je e-mailben az ügyfélnek – előtte a levél előnézete (a szöveg szerkeszthető), kérésre mentés az ügyfél mappájába is */
const ctFirst=x=>{return huFirst(x);};
async function ctSendPrev(){const c=S.ct,tp=ctTplOf(c.tpl);if(!c)return;
  const EN=ctEn(),lg=EN?'en':'hu';if(c.mail&&c.mail.lang!==lg)c.mail=null;   // nyelvváltáskor a levél is az új nyelven készül
  const enT=tp.sh?'service agreement for exhibitor videos':tp.hat?'service agreement':'framework agreement',enFirst=String(c.c_rep||'').split(',')[0].trim().split(/\s+/)[0]||'';
  if(!c.mail)c.mail=EN?{lang:lg,to:c.c_email||'',cc:'',subject:enT.charAt(0).toUpperCase()+enT.slice(1)+' – '+(c.c_name||''),save:true,
    body:`Dear ${enFirst||'Client'},\n\nPlease find attached the draft ${enT}. Please review it and, if everything is in order, return it to us signed.\n\nIf you have any questions, I am happy to help.`}
   :{lang:lg,to:c.c_email||'',cc:'',subject:tp.t+(ctShort()?' short videók készítésére':'')+' – '+(c.c_name||''),save:true,
    body:`Kedves ${ctFirst(c.c_rep)||'Ügyfelünk'}!\n\nCsatolva küldöm a ${tp.t.toLowerCase()} tervezetét. Kérlek, nézd át, és ha mindent rendben találsz, küldd vissza aláírva.\n\nHa bármi kérdés felmerül, szívesen segítek.`};
  if(!c.sig)try{c.sig=await call('contractSig',{});}catch(e){c.sig={};}
  const m=c.mail,sg=c.sig||{},fname=(await ctBuild()).name.replace(/\.docx$/i,'')+'.pdf';c._fname=fname;
  openModal('📨 Szerződés küldése',`<div class="fgrid"><div class="field"><label for="ctm-to">Címzett</label><input class="inp" id="ctm-to" name="ctm_to" value="${esc(m.to)}"></div>
    <div class="field"><label for="ctm-cc">Másolat (nem kötelező)</label><input class="inp" id="ctm-cc" name="ctm_cc" value="${esc(m.cc)}"></div>
    <div class="field full"><label for="ctm-subj">Tárgy</label><input class="inp" id="ctm-subj" name="ctm_subj" value="${esc(m.subject)}"></div></div>
    <div class="q-mail" style="margin-top:6px"><div class="q-mh"><div><span>Feladó:</span> ${esc(sg.name||'')} · Lumos Motion &lt;${esc(sg.from||sg.email||'')}&gt;</div><div><span>Melléklet:</span> 📎 ${esc(fname)}</div></div>
      <div class="q-mb"><div class="vv-cm-new dl-ed"><textarea id="ctm-text" data-mail-rte data-no-keep maxlength="6000" aria-label="A levél szövege">${esc(m.body)}</textarea></div><br>${sg.sigHtml||''}</div></div>
    <label class="q-disc-on" style="margin-top:12px"><input type="checkbox" name="ctm_save"${m.save?' checked':''}> 💾 Mentés az ügyfél mappájába is (PDF + szerkeszthető .docx)</label>`,
    {submitLabel:'📨 Küldés',noDraft:true,left:`<button type="button" class="btn ghost" data-action="ct-send-back">← Vissza a mintához</button>`,
     submit:async fd=>{m.to=String(fd.get('ctm_to')||'').trim();m.cc=String(fd.get('ctm_cc')||'').trim();m.subject=String(fd.get('ctm_subj')||'').trim();m.save=fd.has('ctm_save');
       if(!/@/.test(m.to)){toast('Add meg a címzett e-mail-címét.',true);return;}
       const b64=c._pdf||await ctPdf((await ctBuild()).blob);
       const r=await call('contractSend',{client:c.client||c.c_name,to:m.to,cc:m.cc,subject:m.subject,body:m.body,pdf:b64,fileName:fname,save:m.save,kind:tp.hat||tp.sh?'egyeb':'keret',dealId:(tp.hat&&!tp.sh)?(c.dealId||''):'',projectId:tp.hat?c.pid||'':'',docx:m.save?await ctB64((await ctBuild()).blob):''});
       closeModal();toast(r.test?'Teszt üzemmód: a levél hozzád ment ki.':'✅ Szerződés elküldve: '+m.to+(m.save&&r.saved&&!r.saved.error?' · mentve az ügyfél mappájába':''));
       if(r.status){if(r.status.deals)S.deals=r.status.deals;if(r.status.billing&&S.fin)S.fin.billing=r.status.billing;try{render(true);}catch(e){}}
       if(r.saved&&r.saved.error)toast('A mentés nem sikerült: '+r.saved.error,true);else if(r.saved)try{finApply(r.saved);}catch(e){}
       S.ct=null;render(true);}});
  const mb=document.querySelector('#modalRoot .mbox');if(mb)mb.classList.add('mbox-wide','mbox-scroll');}
Object.assign(ACT,{
  'ct-send':async b=>{if(!S.ct)return;b.disabled=true;try{if(!S.ct._pdf)S.ct._pdf=await ctPdf((await ctBuild()).blob);await ctSendPrev();}catch(e){handleErr(e);b.disabled=false;}},
  'ct-send-back':()=>{if(S.ct)ctStep3(true);},
  'ct-save':async b=>{if(!S.ct||!CT_SAVE)return;b.disabled=true;try{await CT_SAVE();}catch(e){handleErr(e);b.disabled=false;}},
});
document.addEventListener('input',e=>{const t=e.target;if(t&&t.id==='ctm-body'&&S.ct&&S.ct.mail)S.ct.mail.body=t.innerText.replace(/ /g,' ').replace(/\n{3,}/g,'\n\n').replace(/\s+$/,'');});
document.addEventListener('paste',e=>{const t=e.target&&e.target.closest&&e.target.closest('#ctm-body');if(!t)return;e.preventDefault();document.execCommand('insertText',false,(e.clipboardData||window.clipboardData).getData('text/plain'));});

/* Nyersanyag-átadás és NAS-archiválás díja a szerződésben: %-os (minimummal) / fix összeg / e-mailben egyeztetett */
const CT_RAW_MODES=[['pct','A projekt nettó díjának %-a, minimummal'],['fix','Fix összeg'],['mail','Projektenként, e-mailben egyeztetve']];
function ctRawRow(p,label,hint){const c=S.ct,m=c[p+'_mode']||'pct',vat=ctTplOf(c.tpl).vat;
  return `<div class="field full ct-raw" data-raw="${p}"><label for="ct-${p}_mode">${label}</label><div class="ct-raw-row">
    <select class="inp" id="ct-${p}_mode" name="${p}_mode" data-cmb="${esc(hint)}">${CT_RAW_MODES.map(([v,t])=>`<option value="${v}"${m===v?' selected':''}>${t}</option>`).join('')}</select>
    <span class="ct-raw-pct"${m==='pct'?'':' hidden'}><span class="ct-u"><input class="inp ct-n3" name="${p}_pct" value="${esc(c[p+'_pct']||'')}" inputmode="decimal" aria-label="Százalék"><span>%</span></span>
      <span class="ct-raw-lbl">de legalább</span><span class="ct-u"><input class="inp ct-n9" name="${p}_min" value="${esc(c[p+'_min']?ctFt(c[p+'_min']):'')}" inputmode="numeric" data-money="1" aria-label="Legalább (Ft)"><span>Ft${vat?' + ÁFA':''}</span></span></span>
    <span class="ct-raw-fix"${m==='fix'?'':' hidden'}><span class="ct-u"><input class="inp ct-n9" name="${p}_amt" value="${esc(c[p+'_amt']?ctFt(c[p+'_amt']):'')}" inputmode="numeric" data-money="1" aria-label="Összeg (Ft)"><span>Ft${vat?' + ÁFA':''}</span></span></span>
    </div></div>`;}
document.addEventListener('change',e=>{const t=e.target;if(!t||!/^(rb|rk)_mode$/.test(t.name||''))return;const w=t.closest('.ct-raw');if(!w)return;
  w.querySelector('.ct-raw-pct').hidden=t.value!=='pct';w.querySelector('.ct-raw-fix').hidden=t.value!=='fix';});
const CT_NUMW=['nulla','egy','kettő','három','négy','öt','hat','hét','nyolc','kilenc','tíz','tizenegy','tizenkettő','tizenhárom','tizennégy','tizenöt'];
function ctRawText(p,tp){const c=S.ct,m=c[p+'_mode']||'pct',v=tp.vat?' + ÁFA':'',n=x=>num(String(x||'').replace(/[^\d]/g,'')),pc=String(c[p+'_pct']||'10').replace('.',','),mn=n(c[p+'_min']),am=n(c[p+'_amt']);
  const price=m==='mail'?'a Felek által projektenként e-mailben egyeztetett díj ellenében':m==='fix'?`${ctFt(am)} Ft${v} díj ellenében`:`a projekt nettó díjának ${pc}%-a${mn?`, de legalább ${ctFt(mn)} Ft${v}`:v} díj ellenében`;
  if(p==='rb')return `A Megrendelő kérésére a Szolgáltató a projekt során keletkezett teljes nyersanyagállományt ${price} átadja a Megrendelő részére.`;
  const y=Math.max(1,Math.min(15,Math.round(n(c.rk_years)||5)));
  return `A teljes nyersanyagállományt a Szolgáltató saját NAS rendszerén ${y} (${CT_NUMW[y]}) évig archiválja, ${price}.`;}

/* a kész anyag átadása: a végszámla kifizetése után, vagy vízjellel azonnal (a vízjel a kifizetés után kerül le) */
const CT_DLV=[['final','A végszámla kifizetése után adjuk át'],['wm','Vízjellel átadjuk – a vízjelet a végszámla kifizetése után vesszük le']];
function ctDlvText(tp){const c=S.ct,what=tp.vat?'videóanyagok utómunkázott változatát':'utómunkázott videós és fotós tartalmakat',paid='a vállalkozói díj teljes összegének a Szolgáltató bankszámláján történő jóváírását követően';
  return c.dlv==='wm'?`A Szolgáltató a projekt keretében elkészített ${what} vízjellel ellátva adja át a Megrendelő részére; a vízjelet ${paid} eltávolítja, és a vízjel nélküli végleges változatot a Megrendelő rendelkezésére bocsátja.`
    :`A projekt keretében elkészített ${tp.vat?'videóanyagok utómunkázott változatának':'utómunkázott videós és fotós tartalmak'} átadására ${paid} kerül sor.`;}

/* Kiállítói videós megbízás (Lumos): rendezvény, ár / jutalék, opcionális pontok */
const CT_SH_SETTLE=[['choose','A Felek később írásban választanak (jóváírás vagy videók)'],['credit','Jóváírás az alapmegbízás végszámlájával szemben'],['shorts','Videók készítése a Megrendelőnek'],['invoice','Kifizetés a Megrendelő számlája alapján']];
function ctShFields(){const c=S.ct;if(c.sh_base===undefined){Object.assign(c,{sh_base:true,sh_kf:true,sh_promo:true,sh_price:'59000',sh_comm:'10000',sh_settle:'choose'});}
  const fv=k=>esc(c[k]||''),mon=k=>esc(c[k]?ctFt(c[k]):''),cb=(k,l)=>`<label class="q-disc-on" style="margin:2px 0"><input type="checkbox" name="${k}"${c[k]?' checked':''}> ${l}</label>`;
  const lfee=Math.max(0,num(String(c.sh_price||'').replace(/\D/g,''))-num(String(c.sh_comm||'').replace(/\D/g,'')));
  return `<input type="hidden" name="sh_form" value="1"><h4 class="sub-h full" style="margin:10px 0 0">Rendezvény</h4>
    <div class="field full"><label for="ct-ev_name">Rendezvény neve</label><input class="inp" id="ct-ev_name" name="ev_name" value="${fv('ev_name')}"></div>
    <div class="field"><label for="ct-ev_date">Dátum</label><input class="inp" type="date" id="ct-ev_date" name="ev_date" value="${fv('ev_date')}"></div>
    <div class="field"><label for="ct-ev_place">Helyszín (így kerül a mondatba)</label><input class="inp" id="ct-ev_place" name="ev_place" value="${fv('ev_place')}"></div>
    <h4 class="sub-h full" style="margin:10px 0 0">Ár és jutalék (videónként)</h4>
    <div class="field"><label for="ct-sh_price">Ár a kiállítóknak</label><div class="money"><input class="inp money-inp" id="ct-sh_price" name="sh_price" value="${mon('sh_price')}" inputmode="numeric" data-money="1"><span class="money-unit">Ft + ÁFA</span></div></div>
    <div class="field"><label for="ct-sh_comm">Szervező jutaléka</label><div class="money"><input class="inp money-inp" id="ct-sh_comm" name="sh_comm" value="${mon('sh_comm')}" inputmode="numeric" data-money="1"><span class="money-unit">Ft + ÁFA</span></div><span class="hint" id="ct-sh-lfee">Lumos díja: ${ctFt(lfee)} Ft + ÁFA / videó</span></div>
    <div class="field full"><label for="ct-sh_settle">A jutalék elszámolása</label><select class="inp" id="ct-sh_settle" name="sh_settle" data-cmb="Válassz…">${CT_SH_SETTLE.map(([v,t])=>`<option value="${v}"${(c.sh_settle||'choose')===v?' selected':''}>${t}</option>`).join('')}</select></div>
    <div class="field full"><label>Opcionális pontok</label>${cb('sh_base','Van alapmegbízás erre a rendezvényre (a videós alapszolgáltatásokra külön szerződés)')}${cb('sh_promo','A szervező a kiállítói körlevelekben megemlíti a lehetőséget')}${cb('sh_kf','Említés: a jövőbeli együttműködést keretszerződés rendezi')}</div>`;}
document.addEventListener('input',e=>{const t=e.target;if(!t||!/^sh_(price|comm)$/.test(t.name||''))return;const f=$('mform'),h=$('ct-sh-lfee');if(!f||!h)return;const n=k=>num(String(f.querySelector(`[name="${k}"]`).value||'').replace(/\D/g,''));h.textContent='Lumos díja: '+ctFt(Math.max(0,n('sh_price')-n('sh_comm')))+' Ft + ÁFA / videó';});
const CT_DAYSUF=['','jén','án','án','én','én','án','én','án','én','én','én','én','án','én','én','án','én','án','én','án','én','én','án','én','én','án','én','án','én','án','én'];
const CT_MONTHS=['január','február','március','április','május','június','július','augusztus','szeptember','október','november','december'];
function ctShTokens(){const c=S.ct,ev=String(c.ev_name||'').trim(),art=x=>/^[aáeéiíoóöőuúüűAÁEÉIÍOÓÖŐUÚÜŰ]/.test(x)?'az':'a',A=art(ev),D='@@DEL@@';
  const iso=String(c.ev_date||''),m=/^(\d{4})-(\d\d)-(\d\d)$/.exec(iso),when=m?`${m[1]}. ${CT_MONTHS[+m[2]-1]} ${+m[3]}-${CT_DAYSUF[+m[3]]}`:'',evR=ev?`${A} ${ev} rendezvény`:'a Megrendelő által szervezett rendezvény';   /* hiányzó adat: általános megfogalmazás, nem „…” (Ervin, 2026-12-14) */
  const n=k=>num(String(c[k]||'').replace(/\D/g,'')),price=n('sh_price'),comm=n('sh_comm');
  const st=c.sh_settle||'choose';
  const p33=st==='credit'&&c.sh_base?'3.3. A Megrendelői jutalékot a Szolgáltató az alapmegbízás végszámlájával szemben, jóváírásként érvényesíti.'
    :st==='shorts'?'3.3. A Megrendelői jutalék ellenértékeként a Szolgáltató a Megrendelő számára videókat készít, külön írásos specifikáció alapján.'
    :st==='invoice'?'3.3. A Megrendelői jutalékot a Szolgáltató a végleges elszámolást követően, a Megrendelő által kiállított számla alapján, 15 naptári napon belül banki átutalással fizeti meg.'
    :`3.3. A Megrendelői jutalék elszámolásának módját a Felek írásban választják ki: (a) ${c.sh_base?'jóváírás az alapmegbízás végszámlájával szemben':'kifizetés a Megrendelő által kiállított számla alapján, banki átutalással'}; vagy (b) a Megrendelő számára készülő videók megrendelése, külön írásos specifikációval.`;
  return {ev_name:ev,ev_when:when,ev_place:String(c.ev_place||'').trim(),
    p12:`1.2. Jelen megállapodás ${evR}hez kapcsolódó egyszeri megbízás.`+(c.sh_kf?' A Felek a jövőbeli együttműködés feltételeit külön keretszerződésben tervezik rendezni.':''),
    p13:c.sh_base?`1.3. A Felek között korábban megkötött, ${ev?A+' '+ev:'a rendezvény'} alap videós szolgáltatásait tartalmazó megbízási szerződés teljesítése és ellenértéke változatlan. Jelen megállapodás kizárólag a kiegészítő, kiállítók által külön megrendelt videókra vonatkozik.`:D,
    p21:c.sh_base?'2.1. A Szolgáltató az alapmegbízásban vállalt feladatokat az eredeti stábbal, az ott rögzített tartalommal és feltételekkel teljesíti. A kiállítói videókhoz saját költségére további operatőrt biztosít, és gondoskodik az értékesítésről, a forgatásról, az utómunkáról és az átadásról.'
      :'2.1. A Szolgáltató a kiállítói videókhoz saját költségére operatőrt biztosít, és gondoskodik az értékesítésről, a forgatásról, az utómunkáról és az átadásról.',
    p22:'2.2. A kiegészítő szolgáltatás a Megrendelő számára sem külön személyzeti, technikai vagy szervezési díjjal, sem további kötelező szervezési feladattal nem jár.'+(c.sh_promo?' A Megrendelő a lehetőséget a kiállítóknak szóló általános tájékoztató körlevelekben megemlíti.':''),
    p24:c.sh_base?'2.4. A kiegészítő forgatások elsődleges feltétele, hogy az alapmegbízásban vállalt videós anyagok minősége, forgatása és teljesítési ütemezése teljes körűen biztosított legyen.':D,
    p31:`3.1. A kiállítók felé alkalmazott ár ${ctFt(price)} Ft + ÁFA / megrendelt videó. Ebből a Lumos Motion szolgáltatási díja ${ctFt(Math.max(0,price-comm))} Ft + ÁFA / videó, a Megrendelő javára járó jutalék ${ctFt(comm)} Ft + ÁFA / videó.`,
    p33};}

document.addEventListener('click',e=>{if(!e.target.closest||!e.target.closest('[data-ct-chfirm]'))return;const fb=$('ct-firmbox'),k=$('ct-kind');if(fb)fb.hidden=false;if(k)k.hidden=true;});

/* Kapcsolódó értékesítési lehetőség: kiküldéskor a lehetőségen (és a projekten) „Szerződés kiküldve” lesz */
const ctDealsOpen=()=>(S.deals||[]).filter(d=>d.stage!=='elveszett').sort((a,b)=>String(b.updatedAt||'').localeCompare(String(a.updatedAt||'')));
function ctDealField(){const ds=ctDealsOpen(),c=S.ct;{const tp=ctTplOf(c.tpl);if(tp&&(!tp.hat||tp.sh)){c.dealId='';return '';}}   /* keretszerződésnél és kiállítói videós megbízásnál nincs ilyen mező (Ervin, 2026-12-14) */if(!ds.length)return '';
  return `<div class="field full"><label for="ct-deal">Melyik ajánlathoz / lehetőséghez tartozik? <span class="muted" style="font-weight:500;font-size:12px">(nem kötelező)</span></label><select class="inp" id="ct-deal" name="dealId" data-cmb="Lehetőség kiválasztása…"><option value="">– nincs –</option>${ds.map(d=>`<option value="${esc(d.id)}"${c.dealId===d.id?' selected':''}>${esc(d.title)}${d.client&&!String(d.title).includes(d.client)?' · '+esc(d.client):''}</option>`).join('')}</select><span class="hint">Ha kiválasztod, a kiküldés után az Értékesítés táblán (és a projekten) látszik: „Szerződés kiküldve”, majd jelölheted, ha visszaküldték vagy aláírták.</span></div>`;}

/* Word-ben szerkesztett sablon: a {mező} jelölőket a Word több részre bonthatja (helyesírás, formázás) – ezeket egybe kell fűzni */
function ctJoinTokens(x){return x.replace(/\{((?:[A-Za-z0-9_]|<(?!\/?w:p[ >])[^>]+>)+)\}/g,(m,inner)=>/</.test(inner)?'{'+inner.replace(/<[^>]+>/g,'')+'}':m);}
/* Sablonok a Drive-ban: listázás, a beépített sablonok bemásolása szerkeszthető .docx-ként */
ACT['ct-tpls']=async()=>{let L;try{L=await call('ctTplList');}catch(e){handleErr(e);return;}
  const rows=Object.keys(L.titles).map(k=>{const it=L.items[k];return `<div class="ct-tl-row"><b>${esc(L.titles[k])}</b>${it?`<a class="linkbtn" href="${esc(it.url)}" target="_blank" rel="noopener">Megnyitás ↗</a><small>Drive · módosítva ${esc(String(it.updated).slice(0,10))}</small>`:'<small class="muted">beépített (a kódban)</small>'}</div>`;}).join('');
  const miss=Object.keys(L.titles).filter(k=>!L.items[k]);
  openModal('✏️ Szerződéssablonok',`<p class="hint" style="margin:-4px 0 10px">A Drive-ban lévő sablont nyisd meg Wordben (vagy a Drive-ban „Megnyitás Wordben”), szerkeszd, és mentsd ugyanabba a fájlba – az új szerződések már abból készülnek, telepítés nélkül.<br><b>Fontos:</b> a kapcsos zárójeles mezőket (pl. <code>{c_name}</code>, <code>{date}</code>, <code>{p31}</code>) hagyd meg változatlanul, és a fájlnévben a zárójeles kulcs maradjon.</p>
    <div class="ct-tl">${rows}</div>${L.folder?`<p style="margin:12px 0 0"><a class="linkbtn" href="${esc(L.folder)}" target="_blank" rel="noopener">📁 A sablonmappa megnyitása ↗</a></p>`:''}`,
    {submitLabel:miss.length?`⬆ ${miss.length===Object.keys(L.titles).length?'Sablonok':'A hiányzó '+miss.length+' sablon'} másolása a Drive-ba`:'Bezárás',noDraft:true,submit:async()=>{if(!miss.length){closeModal();return;}
      const sb=document.querySelector('#modalRoot .mfoot [type="submit"]');if(sb){sb.disabled=true;sb.textContent='Másolás…';}
      try{for(const k of miss){const t=await call('contractTpl',{k,builtin:true});const z=await window.JSZip.loadAsync(t.zip,{base64:true});z.file('word/media/image1.png',t.img,{base64:true});
          await call('ctTplUpload',{k,b64:await z.generateAsync({type:'base64',compression:'DEFLATE'})});}
        Object.keys(CT_CACHE).forEach(k=>delete CT_CACHE[k]);toast('A sablonok a Drive-ban vannak');ACT['ct-tpls']();}
      catch(e){if(sb){sb.disabled=false;sb.textContent='Újra';}handleErr(e);}}});};

/* Ügyfél adatlapjáról: új szerződés, az ügyfél adataival kitöltve */
ACT['ct-new-client']=b=>{if(!isAdmin())return;const n=b.dataset.client||'';ctNew();if(n){ctFillClient(n);if(!S.ct.client)Object.assign(S.ct,{client:n,c_name:n,sig_name:n});}};

/* Ügyfél adatlapja: a neki kiállított számlák (számlázz.hu-történet + az appban rögzítettek), projekttel vagy a tétel nevével */
S._clInv=S._clInv||{};
const CL_INV_KIND={eloleg:'foglaló',vegszamla:'végszámla',szamla:'számla'};
function clInvHtml(name){const d=S._clInv[name];
  if(!d){setTimeout(async()=>{try{S._clInv[name]=await call('clientInvoices',{name});}catch(e){S._clInv[name]={err:errText(e),items:[]};}const b=$('cl-inv');if(b)b.outerHTML=clInvHtml(name);},0);
    return `<div class="cl-work" id="cl-inv"><h4>🧾 Számlázva</h4><p class="hint" style="margin:0"><span class="spin" style="width:10px;height:10px"></span> Számlák betöltése…</p></div>`;}
  if(d.err)return `<div class="cl-work" id="cl-inv"><h4>🧾 Számlázva</h4><p class="hint" style="margin:0">${esc(d.err)}</p></div>`;
  if(!d.items.length)return `<div class="cl-work" id="cl-inv"><h4>🧾 Számlázva</h4><p class="hint" style="margin:0">Ennek az ügyfélnek még nem állítottunk ki számlát${d.at?'':' (a számlázz.hu-s számlák még nincsenek betöltve)'}.</p></div>`;
  const rows=d.items.map(x=>`<tr class="cl-inv-row${x.net<0?' muted':''}" data-action="cl-inv-open" data-no="${esc(x.no)}" data-buyer="${esc(name)}" role="button" tabindex="0" title="Számla megnyitása (PDF)"><td class="nowrap">${esc(String(x.date||'').replace(/^(\d{4})-(\d\d)-(\d\d)$/,'$1. $2. $3.'))}</td><td class="nowrap">${esc(x.no)}${CL_INV_KIND[x.kind]&&x.kind!=='szamla'?` <span class="muted">· ${CL_INV_KIND[x.kind]}</span>`:''}</td><td>${x.projects&&x.projects.length?esc(x.projects.join(', ')):`<span class="muted">${esc(x.what||'–')}</span>`}</td><td class="num">${ftFmt(x.net)}</td></tr>`).join('');
  const yrs={};d.items.forEach(x=>{const y=String(x.date).slice(0,4);yrs[y]=(yrs[y]||0)+x.net;});
  return `<div class="cl-work" id="cl-inv"><h4>🧾 Számlázva <span class="muted">· ${d.items.length} számla · összesen ${ftFmt(d.total)} nettó</span></h4>
    <p class="hint" style="margin:0 0 6px">${Object.keys(yrs).sort().reverse().map(y=>`${y}: <b>${ftFmt(yrs[y])}</b>`).join(' · ')}</p>
    <div class="tbl-wrap"><table class="cl-work-t"><thead><tr><th>Dátum</th><th>Sorszám</th><th>Projekt / tétel</th><th class="num">Nettó</th></tr></thead><tbody>${rows}</tbody></table></div></div>`;}

/* ===== Alvállalkozói keretszerződés a Stáb adataiból (csak ügyvezető): kitöltés → letöltés vagy küldés e-mailben; a küldött példány a munkatárs dokumentumai közé kerül ===== */
const ALV_SUF=d=>{d=+d;if(d%10===0)return d===10?'én':'án';return {1:'jén',2:'án',3:'án',4:'én',5:'én',6:'án',7:'én',8:'án',9:'én'}[d%10];};
const ALV_DATE=iso=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso||''));if(!m)return '';const H=['január','február','március','április','május','június','július','augusztus','szeptember','október','november','december'];return `${m[1]}. ${H[+m[2]-1]} ${+m[3]}-${ALV_SUF(m[3])}`;};
const ALV_TPLS={};
async function alvBuild(o){if(!window.JSZip)await jszipLib();const k=o.kind==='modell'?'modell_keret':o.kind==='auto'?'auto_hasznalat':o.kind==='vago'?'vago_keret':'alv_keret',t=ALV_TPLS[k]||(ALV_TPLS[k]=await call('crewContractTpl',{k}));const z=await window.JSZip.loadAsync(t.zip,{base64:true});
  const X=s=>String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'),dot='……………………………………';
  const p165=(o.prev?`A jelen szerződés a Felek között ${ALV_DATE(o.prev)} létrejött ${o.kind==='vago'?'vágói (utómunka) ':''}keretszerződést az aláírás napjával felváltja.`:'A jelen szerződés a Felek között korábban létrejött, azonos tárgyú megállapodásokat az aláírás napjával felváltja.')+(o.kind==='vago'?' A jelen szerződés a Felek között a helyszíni szolgáltatásokra (forgatás, rendezvénytechnika) létrejött vagy létrejövő alvállalkozói keretszerződést nem érinti.':'');
  const V={v_name:o.name||dot,v_addr:o.addr||dot,v_tax:o.tax||dot,v_phone:o.phone||dot,v_email:o.email||dot,v_sign:o.name||(o.kind==='auto'?'Használó':'Vállalkozó'),p165,car_plate:o.plate||dot};
  let x=await z.file('word/document.xml').async('string');{const d=new Date(),HM=['január','február','március','április','május','június','július','augusztus','szeptember','október','november','december'];x=x.replace('<w:t>Budapest,</w:t>','<w:t>Budapest, '+d.getFullYear()+'. '+HM[d.getMonth()]+' '+d.getDate()+'.</w:t>');}   /* aláírás helye és napja: mindig a mai dátum */
  x=x.replace(/\{(v_name|v_addr|v_tax|v_phone|v_email|v_sign|p165|car_plate)\}/g,(m,k)=>X(V[k]));z.file('word/document.xml',x);
  const slug=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^\w]+/g,'_').replace(/^_|_$/g,'');
  return {blob:await z.generateAsync({type:'blob',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'}),name:(o.kind==='modell'?'Szereploi_keretszerzodes_':o.kind==='auto'?'Citan_hasznalati_megallapodas_':o.kind==='vago'?'Vagoi_keretszerzodes_':'Keretszerzodes_')+(slug(String(o.name||'').replace(/\b([Ee])\.\s*([Vv])\.?/g,'EV'))||'vallalkozo')+'_Lumos_Motion.docx'};}
/* alvállalkozónál a név után a vállalkozási forma (ha nincs cégforma a névben, egyéni vállalkozó: „E.V.”) – Ervin, 2026-11-30 */
const evName=n=>{n=String(n||'').trim();if(!n)return n;return /\b(kft|bt|zrt|nyrt|kkt|e\.?\s*v\.?|ev|egyéni vállalkozó|ltd|gmbh|s\.?r\.?o\.?)\b\.?/i.test(n)?n:n+' E.V.';};
const alvB64=blob=>new Promise((ok,no)=>{const fr=new FileReader();fr.onload=()=>ok(String(fr.result).split(',')[1]||'');fr.onerror=no;fr.readAsDataURL(blob);});
ACT['crew-ctr']=b=>{if(!isAdmin())return;let c=b.dataset.id?crewById(b.dataset.id):null;const pick=!!b.dataset.pick;if(!c&&!pick)return;c=c||{};const postOnly=x=>!!x&&(x.roles||[]).length>0&&(x.roles||[]).every(r=>/vág|utómunk/i.test(r));   /* csak utómunkát végző munkatárs: alapból a vágói szerződés */
  const kind=b.dataset.kind==='auto'?'auto':b.dataset.kind==='vago'?'vago':b.dataset.kind==='modell'||(c.id&&typeof isExtraCrew==='function'&&isExtraCrew(c))?'modell':b.dataset.kind==='alv'?'alv':postOnly(c)?'vago':'alv',KT=kind==='auto'?'Gépjármű-használati megállapodás (Mercedes Citan)':kind==='modell'?'Szereplői keretszerződés':kind==='vago'?'Alvállalkozói keretszerződés – vágói, utómunka':'Alvállalkozói keretszerződés';   /* auto: a céges Citan vezetéséhez (több alvállalkozó is vezeti) */   /* statisztáknak modell keretszerződés */
  const prevOf=x=>x&&x.id?(crewDocsOf(x.id).find(d=>d.signedAt&&/szerz/i.test(d.title||'')&&(kind==='vago'?/vágói|utómunka/i.test(d.title||''):kind==='alv'?!/vágói|utómunka/i.test(d.title||''):true))||{}).signedAt||'':'',prev=prevOf(c);   /* a vágói és a helyszíni szerződés külön él: mindkettőnél csak a saját típusú korábbi szerződést váltja fel */
  const L=pick?crewSorted().filter(x=>!isSalesCrew(x)&&(kind==='auto'?true:!isEmployee(x)&&(kind==='modell')===isExtraCrew(x))):[];
  if(pick&&kind==='vago')L.sort((a,b)=>((b.roles||[]).some(r=>/vág|utómunk/i.test(r))-(a.roles||[]).some(r=>/vág|utómunk/i.test(r))));   /* vágói szerződésnél a vágók elöl */   /* a Stáb oldal „Új szerződés” gombjáról: a munkatárs választó ugyanebben az ablakban */
  const f=(k,l,v,ph,t)=>`<div class="field${t==='full'?' full':''}"><label for="alv-${k}">${l}</label><input class="inp" id="alv-${k}" name="${k}" value="${esc(v||'')}"${t==='date'?' type="date"':''}></div>`;
  openModal(pick?(kind==='modell'?'Új szereplői keretszerződés':'Új szerződés'):KT+' – '+(c.name||''),`${pick?`<div class="field full" style="margin-bottom:10px"><span class="lbl">Milyen szerződés?</span><div class="seg" role="group" aria-label="Szerződés típusa"><button type="button" data-action="crew-ctr-kind" data-kind="alv" aria-pressed="${kind==='alv'||kind==='vago'}">🛠️ Alvállalkozói keretszerződés</button><button type="button" data-action="crew-ctr-kind" data-kind="modell" aria-pressed="${kind==='modell'}">🎭 Szereplői keretszerződés</button><button type="button" data-action="crew-ctr-kind" data-kind="auto" aria-pressed="${kind==='auto'}">🚐 Citan használati megállapodás</button></div></div>`:''}${pick?`<div class="field full" style="margin-bottom:10px"><label for="alv-pick">Munkatárs</label><select id="alv-pick" name="cid" data-cmb="Válassz munkatársat…" data-cmb-sub="crew"><option value=""></option>${L.map(x=>`<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('')}</select></div>`:''}${kind==='alv'||kind==='vago'?`<div class="seg alv-sub" role="group" aria-label="Alvállalkozói szerződés fajtája"><button type="button" data-action="crew-ctr-kind" data-kind="alv" data-id="${esc(c.id||'')}" aria-pressed="${kind==='alv'}">📹 Helyszíni munkák<small>forgatás, fotó, technika</small></button><button type="button" data-action="crew-ctr-kind" data-kind="vago" data-id="${esc(c.id||'')}" aria-pressed="${kind==='vago'}">✂️ Vágói, utómunka<small>vágás, színezés, grafika</small></button></div>`:''}<p class="hint" style="margin:0 0 10px">A szerződés a Stáb adataival töltődik ki – itt még átírhatod. Ami üresen marad, kipontozva kerül a szerződésbe.</p>
    <div class="grid2">${f('name',kind==='modell'?'Szereplő neve (cégnév / EV)':'Vállalkozó neve (cégnév / EV)',kind==='alv'||kind==='vago'?evName(c.company||c.name):c.company||c.name,'pl. Minta Anna E.V.','full')}${f('addr','Székhely / cím','','pl. 2000 Szentendre, Fő utca 1.','full')}${f('tax','Adószám',c.tax)}${f('phone','Telefonszám',c.phone)}${f('email','E-mail cím',c.email)}${kind==='auto'?'':f('prev','Korábbi szerződés dátuma (ha van)',prev,'','date')}</div>
    <p class="hint" style="margin:8px 0 0">${kind==='auto'?'A jármű adatai (AO PS-758, alvázszám, motorszám) a szerződésben vannak. Kártérítés: vétkesség esetén a teljes kár; bírság: a vezető; üzemanyag: a cég, csak munkára.':`Ha van korábbi szerződés, a ${kind==='modell'?'11.3.':kind==='vago'?'15.5.':'16.5.'} pont szerint az újat felváltja; ha nincs dátum, általános megfogalmazás kerül bele.`}</p>`,
    {submitLabel:'Tovább a küldéshez →',submit:async fd=>{if(!c.id){toast('Válassz munkatársat.',true);const pk=document.querySelector('#mform .cmb-inp,#alv-pick');if(pk)pk.focus();return;}const o={name:String(fd.get('name')||'').trim(),addr:String(fd.get('addr')||'').trim(),tax:String(fd.get('tax')||'').trim(),phone:String(fd.get('phone')||'').trim(),email:String(fd.get('email')||'').trim(),prev:String(fd.get('prev')||''),plate:String(fd.get('plate')||'').trim().toUpperCase(),kind};
      let r;try{r=await alvBuild(o);}catch(e){handleErr(e);return;}window._alvFile=r.name.replace(/\.docx$/i,'.pdf');const b64=await alvB64(r.blob),first=huFirst(c.name)||'';
      openModal((kind==='auto'?'Megállapodás küldése – ':'Keretszerződés küldése – ')+(c.name||''),`<div class="alv-send"><div class="ct-prev" id="alvPrev"><div class="loading"><span class="spin"></span> A szerződés betöltése…</div></div><div><div class="field full"><label for="alv-to">Címzett</label><input class="inp" id="alv-to" name="to" value="${esc(o.email||c.email||'')}" required></div>
        <div class="field full"><label for="alv-subj">Tárgy</label><input class="inp" id="alv-subj" name="subject" value="${KT} – Lumos Motion"></div>
        <div class="field full"><span class="lbl">A levél előnézete <span class="muted" style="font-weight:500">– kattints a szövegbe, és írd át, ami kell</span></span><textarea id="alv-body" data-mail-rte name="body" hidden>Kedves ${esc(first)},\n\nMellékelten küldöm ${kind==='auto'?'a céges Mercedes Citan használatáról szóló megállapodást – ezt kell aláírnod, mielőtt vezetnéd az autót':kind==='modell'?'a szereplői keretszerződést':kind==='vago'?'a vágói, utómunkára szóló alvállalkozói keretszerződést':'az alvállalkozói keretszerződést'}.\n\nKérlek, olvasd át, és ha rendben találod, aláírva küldd vissza.</textarea><div class="cl-prev-box"><div class="inv-h pe-head" id="alv-head"></div><div id="alv-mprev"><p class="hint" style="padding:12px">Előnézet betöltése…</p></div></div></div>
        <p class="hint" style="margin:6px 0 0">Elküldés után a szerződés a munkatárs dokumentumai közé is bekerül („aláírásra elküldve”).</p></div></div>`,
        {left:'<button type="button" class="btn outline" id="alv-dl2">⬇ Letöltés Wordben</button><button type="button" class="btn outline" id="alv-open">↗ Megnyitás új lapon</button>',submitLabel:'📨 Küldés',submit:async fd2=>{try{const res=await call('crewContractSend',{crewId:c.id,to:String(fd2.get('to')||''),subject:String(fd2.get('subject')||''),body:String(fd2.get('body')||''),docx:b64,fileName:r.name,title:KT});
          S.crewDocs=res.crewDocs||S.crewDocs;closeModal();toast((kind==='auto'?'Megállapodás elküldve: ':'Keretszerződés elküldve: ')+String(fd2.get('to')||''));render(true);}catch(e){handleErr(e);}}});
      const fm=$('mform');if(fm){fm.classList.add('ct-wide');fm.addEventListener('input',e=>{if(e.target.id==='alv-to'||e.target.id==='alv-subj')alvHead();});}window._alvPdf='';{const d2=$('alv-dl2'),op=$('alv-open');if(d2)d2.onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(r.blob);a.download=r.name;document.body.appendChild(a);a.click();a.remove();};
        if(op)op.onclick=()=>{const u=window._alvPdf||URL.createObjectURL(r.blob);window.open(u,'_blank','noopener');};}   /* bal alsó sarok: a szerződés letöltése Wordben / megnyitása új lapon (PDF-ként, ha már elkészült) */
      alvHead();alvMail();alvShow(r.blob);}});
  if(pick){if(typeof cmbAuto==='function')cmbAuto();const sel=$('alv-pick');if(sel){const fill=()=>{const x=crewById(sel.value);if(!x)return;c=x;const fm=$('mform'),set=(k,v)=>{const i=fm&&fm.querySelector('[name="'+k+'"]');if(i){i.value=v||'';if(i._flatpickr)i._flatpickr.setDate(v||'',false);}};
      set('name',kind==='alv'||kind==='vago'?evName(x.company||x.name):x.company||x.name);set('tax',x.tax);set('phone',x.phone);set('email',x.email);set('prev',prevOf(x));set('addr','');if(window._alvAddrFill)window._alvAddrFill();const h=document.querySelector('#mform .mhead h3');if(h)h.textContent=KT+' – '+(x.name||'');};
    sel.addEventListener('change',fill);sel.addEventListener('input',fill);}}
  /* székhely: az adószámból a NAV-adatokból (ugyanaz, mint a Stábnál a cégnév-betöltés) */
  {const fm=$('mform'),q=k=>fm&&fm.querySelector('[name="'+k+'"]');let last='';const addrFill=async()=>{const a=q('addr'),t=q('tax');if(!a||!t)return;const v=String(t.value||'').replace(/\D/g,'');if(v.length<8||a.value.trim()||v.slice(0,8)===last)return;last=v.slice(0,8);
      const ph=a.placeholder;a.placeholder='⏳ Székhely betöltése az adószámból…';a.readOnly=true;a.classList.add('inp-loading');try{const r=await call('crewAddress',{crewId:c&&c.id||'',tax:v});if(r&&r.address&&!a.value.trim())a.value=r.address;else if(!a.value.trim())a.placeholder='Nem található az adószámból – írd be kézzel';}catch(e){a.placeholder='Nem található az adószámból – írd be kézzel';}finally{a.readOnly=false;a.classList.remove('inp-loading');if(a.placeholder.startsWith('⏳'))a.placeholder=ph;}};
    window._alvAddrFill=addrFill;const t=q('tax');if(t)t.addEventListener('change',addrFill);addrFill();}
  const dl=$('alv-dl');if(dl)dl.onclick=async()=>{const fm=$('mform');const g=k=>((fm&&fm.querySelector('[name="'+k+'"]'))||{}).value||'';
    try{const r=await alvBuild({name:g('name').trim(),addr:g('addr').trim(),tax:g('tax').trim(),phone:g('phone').trim(),email:g('email').trim(),prev:g('prev'),kind});const a=document.createElement('a');a.href=URL.createObjectURL(r.blob);a.download=r.name;document.body.appendChild(a);a.click();a.remove();}catch(e){handleErr(e);}};};

/* a Stáb oldal „Új szerződés” gombja: munkatárs kiválasztása, majd ugyanaz a kitöltő/küldő ablak */
ACT['crew-ctr-kind']=b=>{const inPick=!!$('alv-pick'),id=b.dataset.id||'';ACT['crew-ctr']({dataset:inPick?{pick:'1',kind:b.dataset.kind}:{id,kind:b.dataset.kind}});};   /* a választott munkatárs nélküli ablakban marad a választó; munkatárs kártyájáról nyitva ugyanaz a munkatárs */   /* „Új szerződés”: a típus választása az ablakban (a választó lista is ehhez igazodik) */
ACT['crew-ctr-new']=b=>{if(!isAdmin())return;ACT['crew-ctr']({dataset:{pick:'1',kind:(b&&b.dataset&&b.dataset.kind)||''}});};

/* a küldés előtt maga a szerződés is látszik: a Google által készített PDF (pontosan úgy, mint Wordben – a fejléc szövegdobozaival együtt); ha nem sikerül, a böngésző rajzolja a Word-fájlt */
async function alvShow(blob){const box=$('alvPrev');if(!box)return;
  try{const r=await call('contractPdf',{docx:await alvB64(blob)});if(!$('alvPrev'))return;
    if(r&&r.pdf){const u8=Uint8Array.from(atob(r.pdf),c=>c.charCodeAt(0)),url=URL.createObjectURL(new Blob([u8],{type:'application/pdf'}));
      window._alvPdf=url;box.classList.add('pdf');box.innerHTML=`<iframe src="${url}#view=FitH&toolbar=0" title="A szerződés"></iframe>`;return;}}catch(e){console.warn('Szerződés-PDF:',e);}
  try{await ctLibs();box.innerHTML='';
  await window.docx.renderAsync(blob,box,box,{useBase64URL:true,inWrapper:true,ignoreLastRenderedPageBreak:true,breakPages:false,ignoreHeight:true});
  try{ctTidy(box);ctFixCounters(box);}catch(e){}
  const w=box.querySelector('.docx-wrapper'),sec=box.querySelector('section.docx');if(w&&sec){const k=Math.min(1,(box.clientWidth-24)/(sec.offsetWidth+20));if(k<1)w.style.zoom=k;}}catch(e){box.innerHTML='<p class="hint" style="margin:10px">A minta nem jeleníthető meg – a „Letöltés Wordben” gombbal megnézheted.</p>';}}

/* a levél úgy látszik, ahogy kimegy (mint az ügyfélnek küldött videólevélnél): fejléc + szerkeszthető szöveg + a küldő aláírása */
function alvHead(){const h=$('alv-head');if(!h)return;const v=id=>String(($(id)||{}).value||'').trim();
  h.innerHTML=`<div><span>Feladó:</span> ${esc((S.me&&S.me.name)||'')} · Lumos Motion &lt;${esc((S.me&&S.me.email)||'')}&gt;</div><div><span>Címzett:</span> ${esc(v('alv-to')||'(add meg a címzettet)')}</div><div><span>Tárgy:</span> <b>${esc(v('alv-subj'))}</b></div><div><span>Melléklet:</span> 📎 ${esc(window._alvFile||'')}</div>`;}
function alvMail(){const box=$('alv-mprev'),bd=$('alv-body');if(!box||!bd)return;
  (S._mySig!=null?Promise.resolve(S._mySig):call('mySignature').then(r=>(S._mySig=(r&&r.html)||'')).catch(()=>(S._mySig=''))).then(()=>{if(!$('alv-mprev'))return;
    const html=esc(bd.value).split('\n').join('<br>');box.innerHTML='<div class="dl-sig">'+(S._mySig||'<span style="color:#888">(az aláírásod)</span>')+'</div>';   /* a szöveg a formázó sávos mezőben szerkeszthető (2026-12-10) – itt csak az aláírás látszik */});}

/* ===== Angol nyelvű szerződés (külföldi ügyfélnek) – csak a Lumos Motion Kft. sablonjaihoz (…_en sablonok) ===== */
const ctEnOk=tp=>/^lumos_/.test(tp.k)&&!ctShort();   // a short videós keretszerződés csak magyarul van
/* keretszerződésnél a típus: teljes videós (rendezvény, konferencia…) vagy short videós – előre fizetés, utána forgatás (Ervin, 2026-12-11) */
const CT_VT=[['full','Teljes videós (rendezvény, konferencia, aftermovie)'],['short','Short videós (rövid, álló videók közösségi médiára)']];
function ctShort(){const c=S.ct;if(!c||c.vt!=='short')return false;const tp=ctTplOf(c.tpl);return !tp.hat&&!tp.sh;}
const ctEn=()=>!!(S.ct&&S.ct.lang==='en'&&ctEnOk(ctTplOf(S.ct.tpl)));
const ctFtEn=n=>String(Math.round(num(n))).replace(/\B(?=(\d{3})+(?!\d))/g,',');
const CT_MONTHS_EN=['January','February','March','April','May','June','July','August','September','October','November','December'],CT_WD_EN=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const CT_NUMW_EN=['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen','fourteen','fifteen'];
/* „2026. 11. 07., szombat” / „2026-11-07” → „Saturday, 7 November 2026” (tartományt is: „… – …”); más szöveget változatlanul hagy */
function ctDateEn(v){return String(v||'').replace(/(\d{4})(?:\.\s*|-)(\d{1,2})(?:\.\s*|-)(\d{1,2})\.?(?:,?\s*(hétfő|kedd|szerda|csütörtök|péntek|szombat|vasárnap))?/g,(m,y,mo,d,wd)=>{const dt=new Date(Date.UTC(+y,+mo-1,+d));if(isNaN(dt)||!CT_MONTHS_EN[+mo-1])return m;return (wd?CT_WD_EN[dt.getUTCDay()]+', ':'')+(+d)+' '+CT_MONTHS_EN[+mo-1]+' '+y;});}
const ctNoteMk=()=>{const x=typeof clientIntl==='function'&&clientIntl(S.ct.client||S.ct.c_name);return x?'@@NOTE@@':'';};
function ctRawTextEn(p,tp){const c=S.ct,m=c[p+'_mode']||'pct',v=' + VAT',n=x=>num(String(x||'').replace(/[^\d]/g,'')),pc=String(c[p+'_pct']||'10').replace(',','.'),mn=n(c[p+'_min']),am=n(c[p+'_amt']);
  const price=m==='mail'?'for a fee agreed by the Parties by e-mail for each project':m==='fix'?`for a fee of HUF ${ctFtEn(am)}${v}`:`for a fee of ${pc}% of the net project fee${mn?`, but at least HUF ${ctFtEn(mn)}${v}`:''}`;
  if(p==='rb')return `At the Client's request, the Service Provider hands over the complete raw footage created during the project to the Client ${price}.`;
  const y=Math.max(1,Math.min(15,Math.round(n(c.rk_years)||5)));
  return `The Service Provider archives the complete raw footage on its own NAS system for ${y} (${CT_NUMW_EN[y]}) year${y>1?'s':''} ${price}.`;}
function ctDlvTextEn(tp){const c=S.ct,paid='once the full fee has been credited to the Service Provider\'s bank account';
  return c.dlv==='wm'?`The Service Provider delivers the post-produced video materials created within the project to the Client with a watermark; it removes the watermark ${paid} and makes the final, watermark-free version available to the Client.`
    :`The post-produced video materials created within the project are delivered ${paid}.`;}
function ctShTokensEn(){const c=S.ct,ev=String(c.ev_name||'').trim(),D='@@DEL@@';
  const iso=String(c.ev_date||''),m=/^(\d{4})-(\d\d)-(\d\d)$/.exec(iso),when=m?`${+m[3]} ${CT_MONTHS_EN[+m[2]-1]} ${m[1]}`:'',evR=ev?`the ${ev} event`:'the event organised by the Client';
  const n=k=>num(String(c[k]||'').replace(/\D/g,'')),price=n('sh_price'),comm=n('sh_comm'),st=c.sh_settle||'choose';
  const p33=st==='credit'&&c.sh_base?'3.3. The Service Provider settles the Client commission as a credit against the final invoice of the base engagement.'
    :st==='shorts'?'3.3. In return for the Client commission, the Service Provider produces videos for the Client based on a separate written specification.'
    :st==='invoice'?'3.3. After the final settlement, the Service Provider pays the Client commission by bank transfer within 15 calendar days, based on an invoice issued by the Client.'
    :`3.3. The Parties choose the method of settling the Client commission in writing: (a) ${c.sh_base?'a credit against the final invoice of the base engagement':'payment by bank transfer based on an invoice issued by the Client'}; or (b) an order of videos produced for the Client, with a separate written specification.`;
  return {ev_name:ev,ev_when:when,ev_place:String(c.ev_place||'').trim(),
    p12:`1.2. This agreement is a one-off engagement relating to ${evR}.`+(c.sh_kf?' The Parties intend to set out the terms of their future cooperation in a separate framework agreement.':''),
    p13:c.sh_base?`1.3. The performance and fee of the service agreement previously concluded between the Parties for the basic video services of ${ev?'the '+ev+' event':'the event'} remain unchanged. This agreement covers only the additional videos ordered separately by exhibitors.`:D,
    p21:c.sh_base?'2.1. The Service Provider performs the tasks undertaken in the base engagement with the original crew, with the content and under the conditions set out there. For the exhibitor videos it provides an additional camera operator at its own cost and takes care of sales, filming, post-production and delivery.'
      :'2.1. For the exhibitor videos, the Service Provider provides a camera operator at its own cost and takes care of sales, filming, post-production and delivery.',
    p22:'2.2. The additional service involves no separate staffing, technical or organisational fee and no further mandatory organisational task for the Client.'+(c.sh_promo?' The Client mentions the opportunity in its general information newsletters to exhibitors.':''),
    p24:c.sh_base?'2.4. The primary condition of the additional filming is that the quality, filming and delivery schedule of the video materials undertaken in the base engagement are fully ensured.':D,
    p31:`3.1. The price charged to exhibitors is HUF ${ctFtEn(price)} + VAT per video ordered, of which the Lumos Motion service fee is HUF ${ctFtEn(Math.max(0,price-comm))} + VAT per video and the commission due to the Client is HUF ${ctFtEn(comm)} + VAT per video.`,
    p33};}

/* szerződéslevél formázó sávval (2026-12-10) */
document.addEventListener('input',e=>{const t=e.target;const ta=t&&t.id==='ctm-text'?t:(t&&t.closest&&t.closest('.rte-host')&&t.closest('.rte-host').querySelector('textarea#ctm-text'));if(ta&&S.ct&&S.ct.mail)setTimeout(()=>{S.ct.mail.body=String(ta.value||'').replace(/\s+$/,'');},0);},true);
