'use strict';
/* Fizetési emlékeztető (2026-12-08): a lejárt, kifizetetlen bizonylaton jelenik meg a gomb, a levél címzettje és szövege az ügyfél adataiból jön,
   a háttér a kattintó saját címéről küld (nem az info@-ról), és rögzíti a küldést. */
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const R=f=>fs.readFileSync(path.resolve(__dirname,'..',f),'utf8');
const src=R('billing.js');
const cut=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i);assert(i>=0&&j>i,'hiányzik: '+a);return src.slice(i,j);};
const remCode=cut('const remLog=','/* Opciók gomb');
const mailCode=cut('const REM_MAIL_DEF=','function remMailModal(');
const today='2026-12-08';
let admin=true;
const S={projects:[{id:'p1',client:'Lurdy Rendezvényszervező Kft',name:'Lurdy - Penta Unio'}],
  clients:[{name:'Lurdy Rendezvényszervező Kft',rep:'Kovács Anna',repEmail:'anna@lurdy.hu',billEmail:'penzugy@lurdy.hu',finName:'Szabó Péter'}],fin:{settings:{}}};
const h=new Function('S','isAdmin','invPaidOk','todayISO','esc','fmtMD','projById','invPids','num','ftFmt','huFirst','szFinEmail','szRepEmail',
  remCode+mailCode+'\nreturn {remOk,bsRemind,remMailCtx,remTpl,remMailBack};')(
  S,()=>admin,x=>Number(x.invPaid)>=Number(x.invGross)-1,()=>today,s=>String(s),d=>d?d.slice(5).replace('-','.')+'.':'',
  id=>S.projects.find(p=>p.id===id),x=>[x.projectId].filter(Boolean),v=>Number(v)||0,n=>String(n)+' Ft',n=>String(n).split(' ')[1]||'',
  c=>c.billEmail||'',c=>c.repEmail||'');
const inv={id:'i1',no:'E-LUMOS-2026-15',kind:'szamla',projectId:'p1',buyer:'Lurdy Rendezvényszervező Kft',date:'2026-11-28',due:'2026-12-06',invGross:177800,invPaid:0};
assert.equal(h.remOk(inv),true,'lejárt számlán a ⚙️ menüben van emlékeztető');assert.equal(h.bsRemind(inv),'','küldés előtt a kártyán nincs külön sor');
assert.equal(h.remOk(Object.assign({},inv,{due:'2026-12-20'})),false,'nem lejárt számlán nincs');
assert.equal(h.remOk(Object.assign({},inv,{invPaid:177800})),false,'kifizetett számlán nincs');
admin=false;assert.equal(h.remOk(inv),false,'csak az ügyvezető látja');admin=true;
assert.match(src,/data-rem="\$\{rem\?/);assert.match(R('finance.js'),/data-action="sz-remind"/);
const sent=Object.assign({},inv,{remindAt:'2026-12-08 09:00:00',remindLog:JSON.stringify([{at:'2026-12-07 09:00:00',to:'a@b.hu'},{at:'2026-12-08 09:00:00',to:'a@b.hu'}])});
const hs=h.bsRemind(sent);assert.match(hs,/2\. emlékeztető elküldve 12\.08\./);assert.match(hs,/sz-remind-view/);
const m=h.remMailCtx(inv);
assert.equal(m.to,'penzugy@lurdy.hu');assert.equal(m.cc,'anna@lurdy.hu');
const txt=h.remTpl(m.tpl.text,m.v);
assert.match(txt,/^Kedves Péter!/);assert.match(txt,/az E-LUMOS-2026-15 számú számla \(Lurdy - Penta Unio\) fizetési határideje 2026\. december 6\. volt/);assert.match(txt,/bruttó 177800 Ft/);
assert.equal(h.remTpl(m.tpl.subject,m.v),'Fizetési emlékeztető – E-LUMOS-2026-15');
assert.equal(h.remTpl(h.remMailCtx(sent).tpl.subject,m.v),'Ismételt fizetési emlékeztető – E-LUMOS-2026-15');
assert.equal(h.remMailBack(txt,m.v).indexOf('E-LUMOS'),-1,'a sablonba helyőrző kerül');assert.match(h.remMailBack(txt,m.v),/\{az\} \{szamlaszam\}/);
/* háttér: ügyfélnek a küldő saját címéről (__keepFrom), csak ügyvezető, rögzíti a küldést, a gyors út nem viszi */
const gs=fs.readdirSync(path.resolve(__dirname,'../apps-script/src')).map(f=>R('apps-script/src/'+f)).join('\n');
const fn=gs.slice(gs.indexOf('function szRemindSend_('),gs.indexOf('/** A számlázz.hu IPN-értesítése'));
assert.match(fn,/__keepFrom: 1/);assert.match(fn,/remindAt = at/);assert.doesNotMatch(fn,/MAIL_INTERNAL|__info/);
assert.match(gs,/case 'szRemindSend': adminOnly\(\);/);
assert.match(R('api/fast.js'),/szRemind\\w*/);assert.match(R('core.js'),/FAST_DENY=.*szRemind\\w*/);
console.log('pay-reminder: OK');

/* ügyfélenkénti sablon (Ervin, 2026-12-08): a mentett sablon és címzett érvényes, és az ügyféladatok mentése nem törli */
S.clients[0].remindMail=JSON.stringify({to:'konyveles@lurdy.hu',cc:'',subject:'Emlékeztető – {szamlaszam}',text:'Szia {nev}! {szamlaszam}'});
const m2=h.remMailCtx(inv);assert.equal(m2.to,'penzugy@lurdy.hu','a régi, sablonban mentett címzett nem írja felül az ügyfél mostani címét');assert.equal(h.remTpl(m2.tpl.text,m2.v),'Szia Péter! E-LUMOS-2026-15');
assert.doesNotMatch(src.slice(src.indexOf("function remMailModal("),src.indexOf("ACT['sz-remind']")),/saveDef/);
assert.match(gs,/c\.remindMail = old\.remindMail/);assert.match(gs,/\['remindMail', 'Fizetési emlékeztető e-mail sablon \(JSON\)'\](?:, \['[A-Za-z]+', '[^']+'\])*\] \}/);   /* utána csak a lista végére fűzött új oszlopok jöhetnek */
console.log('pay-reminder (ügyfélsablon): OK');
/* a küldés ténye kattintható (nem a számla nyílik, hanem az elküldött levél), és a napló a levél szövegét is őrzi */
assert.match(h.bsRemind(sent),/<button[^>]*data-action="sz-remind-view"/);
assert.match(fn,/subject: subject, text: text/);assert.match(gs,/case 'szRemindView': adminOnly\(\);/);
console.log('pay-reminder (megtekintés): OK');
