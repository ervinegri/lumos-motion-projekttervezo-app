/* ===================== KULCS-KÖNYVELÉS: BANKI FELADÁS (ügyvezető) =====================
   A Lumos Motion Kft. beérkező vevői befizetései a Kulcs Főkönyvi Adatimporterének (6-os „Bank” típus): .csv (fejléc), .001 (tételek), .002 (ügyfelek).
   A „Kipontozandó számla száma” = a kiegyenlített számla száma, így a Kulcs magától párosítja a jóváírást a számlával (devizás számláknál is).
   A fájlok tartalmát a háttér állítja össze (55_kulcs_feladas.gs); itt: időszak, ellenőrzés, beállítások, letöltés (ZIP), majd megjelölés „feladva”. */
const KULCS_GL_HINT='OTP Ft 38431 · Binx Ft Konverziós 38441 · Binx Ft Rendelkezési 38442';
function kulcsDefFrom(){const d=new Date();d.setDate(1);d.setMonth(d.getMonth()-1);return d.toISOString().slice(0,7)+'-01';}
function kulcsAccFmt(k){const s=String(k||'');return s.length===16?s.slice(0,8)+'-'+s.slice(8):s.length===24?s.slice(0,8)+'-'+s.slice(8,16)+'-'+s.slice(16):s;}
function kulcsBankName(k){return /^11714006/.test(k)?'OTP':/^30400001/.test(k)?'Binx':/^12010/.test(k)?'Raiffeisen':'';}
/* Windows-1250 (a Kulcs ANSI-fájlt vár) – a böngésző dekódolójából felépített visszafelé tábla; ami nem ábrázolható, ékezet nélkül, végső esetben „?” */
let KULCS_CP=null;
function kulcsCp1250(s){if(!KULCS_CP){KULCS_CP={};try{const td=new TextDecoder('windows-1250');for(let b=128;b<256;b++){const c=td.decode(new Uint8Array([b]));if(c&&c!=='�')KULCS_CP[c]=b;}}catch(e){}}
  const out=[];let bad=0;for(const ch of String(s)){const c=ch.codePointAt(0);if(c<128){out.push(c);continue;}if(KULCS_CP[ch]!=null){out.push(KULCS_CP[ch]);continue;}
    const base=ch.normalize('NFD').replace(/[̀-ͯ]/g,'');if(base&&base.charCodeAt(0)<128){out.push(base.charCodeAt(0));continue;}out.push(63);bad++;}
  return {bytes:new Uint8Array(out),bad};}
/* ZIP (tömörítés nélkül): egy letöltés a három fájllal – e-mailben is egyben továbbítható */
let KULCS_CRC=null;
function kulcsCrc(u){if(!KULCS_CRC){KULCS_CRC=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;KULCS_CRC[n]=c>>>0;}}let c=0xFFFFFFFF;for(let i=0;i<u.length;i++)c=KULCS_CRC[(c^u[i])&255]^(c>>>8);return (c^0xFFFFFFFF)>>>0;}
function kulcsZip(files){const enc=new TextEncoder(),parts=[],cen=[];let off=0;const d=new Date(),dt=((d.getHours()<<11)|(d.getMinutes()<<5)|(d.getSeconds()>>1))&0xFFFF,dd=(((d.getFullYear()-1980)<<9)|((d.getMonth()+1)<<5)|d.getDate())&0xFFFF;
  files.forEach(f=>{const nm=enc.encode(f.name),data=f.bytes,crc=kulcsCrc(data),h=new DataView(new ArrayBuffer(30));
    h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x0800,true);h.setUint16(8,0,true);h.setUint16(10,dt,true);h.setUint16(12,dd,true);h.setUint32(14,crc,true);h.setUint32(18,data.length,true);h.setUint32(22,data.length,true);h.setUint16(26,nm.length,true);h.setUint16(28,0,true);
    parts.push(new Uint8Array(h.buffer),nm,data);const c=new DataView(new ArrayBuffer(46));
    c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint16(8,0x0800,true);c.setUint16(10,0,true);c.setUint16(12,dt,true);c.setUint16(14,dd,true);c.setUint32(16,crc,true);c.setUint32(20,data.length,true);c.setUint32(24,data.length,true);c.setUint16(28,nm.length,true);c.setUint32(42,off,true);
    cen.push(new Uint8Array(c.buffer),nm);off+=30+nm.length+data.length;});
  const cs=cen.reduce((s,x)=>s+x.length,0),e=new DataView(new ArrayBuffer(22));e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,cs,true);e.setUint32(16,off,true);
  return new Blob([...parts,...cen,new Uint8Array(e.buffer)],{type:'application/zip'});}
function kulcsSave(blob,name){const a=document.createElement('a'),u=URL.createObjectURL(blob);a.href=u;a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(u);a.remove();},4000);}
function kulcsFileSet(K){const utf=K.cfg&&K.cfg.enc==='utf8',enc=s=>utf?{bytes:new TextEncoder().encode(s),bad:0}:kulcsCp1250(s);
  const F=[['csv',K.files.csv],['001',K.files.f001],['002',K.files.f002]].map(([x,t])=>Object.assign({name:K.name+'.'+x},enc(t||'')));return F;}

function kulcsBody(){const K=S._kulcs,Q=S._kulcsQ;if(!K)return `<p class="hint">${S._kulcsErr?esc(S._kulcsErr):'Betöltés…'}</p>`;
  const ok=K.rows.filter(r=>r.ok),no=K.rows.filter(r=>!r.ok),tot=ok.reduce((s,r)=>s+(Number(r.huf)||0),0);
  const amt=r=>r.cur&&r.cur!=='HUF'?`${sFt(r.huf)}<small class="muted" style="display:block">${esc(String(r.fx).replace('.',','))} ${esc(r.cur)} · ${esc(String(r.rate).replace('.',','))} Ft/${esc(r.cur)} ${r.rateSrc==='bank'?'(banki)':'(MNB'+esc(String(r.rateSrc).replace(/^mnb/,''))+')'}</small>`:sFt(r.huf);
  const row=r=>`<tr${r.warn&&r.warn.length?' class="kl-warn"':''}><td class="n">${esc(fmtDay(r.date))}</td><td><b>${esc(r.buyer||r.partner)}</b>${r.partner&&r.buyer&&r.partner.toLowerCase()!==r.buyer.toLowerCase()?`<small class="muted" style="display:block">utaló: ${esc(r.partner)}</small>`:''}</td>
    <td>${r.lines.map(l=>esc(l.no)+(r.lines.length>1?` <small class="muted">${esc(String(l.fx).replace('.',','))}${r.cur&&r.cur!=='HUF'?' '+esc(r.cur):' Ft'}</small>`:'')).join('<br>')}${r.warn&&r.warn.length?` <span class="statuspill p-warn" data-tip="${esc(r.warn.join('\n'))}">⚠ ellenőrizd</span>`:''}${r.done?` <span class="statuspill p-mute" data-tip="${esc('Már feladva: '+r.done)}">feladva</span>`:''}</td>
    <td class="n">${esc(r.gl)}</td><td class="r">${amt(r)}</td></tr>`;
  const accs=(K.accounts||[]).slice().sort((a,b)=>(b.n-a.n)||String(a.key).localeCompare(b.key));
  return `<div class="kl-q" style="display:flex;flex-wrap:wrap;gap:10px;align-items:flex-end"><div class="field"><label for="kl-from">Értéknap ettől</label><input class="inp" type="date" id="kl-from" value="${esc(Q.from)}"></div>
      <div class="field"><label for="kl-to">eddig</label><input class="inp" type="date" id="kl-to" value="${esc(Q.to)}"></div>
      <label style="display:flex;gap:6px;align-items:center;margin-bottom:10px"><input type="checkbox" id="kl-all"${Q.all?' checked':''}> a már feladott tételek is</label></div>
    ${K.skippedDone?`<p class="hint" style="margin:0 0 6px">${K.skippedDone} tétel ebből az időszakból már fel van adva – nem kerül újra a fájlba.</p>`:''}
    <h4 class="sub-h" style="margin:8px 0 4px">Feladásra kerül: ${ok.length} jóváírás · ${sFt(tot)}</h4>
    ${ok.length?`<div class="sheet-wrap"><table class="sheet fin-tbl"><thead><tr><th>Értéknap</th><th>Vevő</th><th>Kiegyenlített számla</th><th>Főkönyv</th><th class="r">Összeg</th></tr></thead><tbody>${ok.map(row).join('')}</tbody></table></div>`:'<p class="hint">Ebben az időszakban nincs feladandó vevői befizetés.</p>'}
    ${no.length?`<details class="kl-skip" style="margin-top:10px"><summary>Kimaradó beérkező tételek (${no.length})</summary><div class="sheet-wrap"><table class="sheet fin-tbl"><tbody>${no.map(r=>`<tr><td class="n">${esc(fmtDay(r.date))}</td><td><b>${esc(r.partner||'Ismeretlen')}</b>${r.note?`<small class="muted" style="display:block">${esc(r.note)}</small>`:''}</td><td class="r">${sFt(r.huf||0)}</td><td>${esc(r.reason)}</td></tr>`).join('')}</tbody></table></div></details>`:''}
    <details class="kl-set" style="margin-top:10px"${accs.some(a=>a.n&&!a.gl)&&!ok.length?' open':''}><summary>⚙ Főkönyvi számok és formátum</summary>
      <p class="hint" style="margin:6px 0">Bankszámlánként a Kulcs főkönyvi száma (Szilvi: ${esc(KULCS_GL_HINT)}). Üresen hagyva az a számla nem kerül a feladásba. Új bankszámla főkönyvi számát a könyvelő adja.</p>
      <div class="kl-accs">${accs.map(a=>`<div class="field"><label for="kl-acc-${esc(a.key)}">${esc([kulcsBankName(a.key),kulcsAccFmt(a.key)].filter(Boolean).join(' · '))} <small class="muted">${a.n?a.n+' banki tétel'+(a.last?', utolsó: '+esc(fmtDay(a.last)):''):'még nem érkezett tétel'}</small></label><input class="inp" id="kl-acc-${esc(a.key)}" data-klacc="${esc(a.key)}" inputmode="numeric" maxlength="10" value="${esc(a.gl||'')}"></div>`).join('')}</div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px"><div class="field"><label for="kl-cgl">Vevők főkönyvi száma</label><input class="inp" id="kl-cgl" inputmode="numeric" maxlength="10" value="${esc(K.cfg.customerGl)}"></div>
        <div class="field"><label for="kl-pm">Fizetési mód neve (betűre, mint a Kulcsban)</label><input class="inp" id="kl-pm" maxlength="15" value="${esc(K.cfg.payMode)}"></div>
        <div class="field"><label for="kl-enc">Karakterkódolás</label><select class="inp" id="kl-enc" data-cmb="Kódolás…"><option value="cp1250"${K.cfg.enc!=='utf8'?' selected':''}>Windows-1250 (ANSI)</option><option value="utf8"${K.cfg.enc==='utf8'?' selected':''}>UTF-8</option></select></div></div>
      <div class="btns"><button class="btn outline small" type="button" data-action="kulcs-save">Mentés</button></div></details>
    ${ok.length?`<p class="hint" style="margin:10px 0 0">A ZIP-ben a három fájl (${esc(K.name)}.csv / .001 / .002) – a Kulcs Főkönyvi Adatimporterében a .csv-t kell kiválasztani. Letöltés után a tételek „feladva” jelölést kapnak, így a következő feladásba nem kerülnek be újra. <button class="linkbtn" type="button" data-action="kulcs-files">Fájlok külön, ZIP nélkül</button></p>`:''}`;}
function kulcsRender(){const b=$('kulcs-body');if(b)b.innerHTML=kulcsBody();}
async function kulcsLoad(){S._kulcsErr='';const Q=S._kulcsQ;try{const d=await call('kulcsBank',{from:Q.from,to:Q.to,all:Q.all});S._kulcs=d&&d.kulcs||null;}catch(e){S._kulcs=null;S._kulcsErr=(e&&e.message)||'A banki tételek betöltése nem sikerült.';handleErr(e);}kulcsRender();}
function kulcsOpen(){if(!isAdmin())return;S._kulcsQ=S._kulcsQ||{from:kulcsDefFrom(),to:todayISO(),all:false};S._kulcs=null;
  openModal('🧾 Kulcs banki feladás – Lumos Motion Kft.',`<div id="kulcs-body">${kulcsBody()}</div>`,{submitLabel:'⬇ Feladás letöltése (ZIP)',noDraft:true,keep:false,submit:async()=>{await kulcsDownload(true);}});
  setTimeout(()=>{const f=$('mform');if(f&&!f._kl){f._kl=1;f.addEventListener('change',e=>{const t=e.target;if(!t||!t.id)return;const Q=S._kulcsQ;
    if(t.id==='kl-from'||t.id==='kl-to'){Q[t.id==='kl-from'?'from':'to']=t.value;if(Q.from&&Q.to){S._kulcs=null;kulcsRender();kulcsLoad();}}
    else if(t.id==='kl-all'){Q.all=t.checked;S._kulcs=null;kulcsRender();kulcsLoad();}});}},0);
  kulcsLoad();}
async function kulcsDownload(zip){const K=S._kulcs;if(!K){toast('Még tölt…');return;}const ok=K.rows.filter(r=>r.ok);if(!ok.length){toast('Nincs feladandó tétel ebben az időszakban.');return;}
  const F=kulcsFileSet(K),bad=F.reduce((s,f)=>s+f.bad,0);
  if(zip)kulcsSave(kulcsZip(F),K.name+'.zip');else F.forEach((f,i)=>setTimeout(()=>kulcsSave(new Blob([f.bytes],{type:'text/plain'}),f.name),i*400));
  const ids=ok.filter(r=>!r.done).map(r=>r.id);
  if(ids.length){try{const d=await call('kulcsBankMark',{ids,name:K.name});toast(`🧾 ${d&&d.marked!=null?d.marked:ids.length} banki tétel feladva`+(bad?` – ${bad} karakter nem ábrázolható Windows-1250-ben („?”)`:''));}catch(e){handleErr(e);toast('⚠ A fájlok letöltődtek, de a „feladva” jelölés nem mentődött – a következő feladásban újra szerepelnek.');}}
  else toast('Letöltve (ezek a tételek már korábban fel voltak adva).');
  kulcsLoad();}
ACT['kulcs-open']=()=>kulcsOpen();
ACT['kulcs-files']=()=>kulcsDownload(false);
ACT['kulcs-save']=async()=>{const K=S._kulcs;if(!K)return;const accounts={};document.querySelectorAll('[data-klacc]').forEach(i=>{accounts[i.dataset.klacc]=String(i.value||'').trim();});
  const bad=Object.values(accounts).find(v=>v&&!/^\d{2,10}$/.test(v));if(bad){toast('A főkönyvi szám csak számjegy lehet (pl. 38441).');return;}
  const Q=S._kulcsQ;try{const d=await call('kulcsSettings',{accounts,customerGl:($('kl-cgl')||{}).value||'',payMode:($('kl-pm')||{}).value||'',enc:($('kl-enc')||{}).value||'cp1250',from:Q.from,to:Q.to,all:Q.all});S._kulcs=d&&d.kulcs||S._kulcs;toast('Kulcs beállítások mentve');kulcsRender();}catch(e){handleErr(e);}};
