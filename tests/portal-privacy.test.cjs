const fs=require('fs'),vm=require('vm');const props={};
const ctx={console,JSON,Date,Math,MAIL_RE_:/^[^\s@]+@[^\s@]+\.[^\s@]+$/,FRONTEND_URL:'https://x',CLIENT_URL:'https://x',COMPANY_DOMAIN:'lumosmotion.com',
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null,setProperty:(k,v)=>{props[k]=v},deleteProperty:k=>{delete props[k]},getProperties:()=>props})},
 sha256hex_:s=>require('crypto').createHash('sha256').update(s).digest('hex'),
 parseVideos_:v=>JSON.parse(v||'[]'),
 readAll_:t=>t==='clients'?[{id:'c1',name:'Prove Egyesület',portal:JSON.stringify({emails:['eniko@prove.hu']})},{id:'c2',name:'Más Kft'}]:[
  {id:'p1',client:'Prove Egyesület',name:'Vegan Summit 2026',date:'2026-11-20',status:'utomunka',videos:JSON.stringify([{id:'a',name:'Short 1',st:'jovahagyva',cl:'ABCDEFGHIJ',clX:Date.now()+1e9},{id:'b',name:'Short 4',st:'vagas',vers:[{},{}]},{id:'c',name:'Short 7',st:'vagasra'},{id:'d',name:'Short 8',st:'leadva',cl:'KLMNOPQRST',clX:Date.now()+1e9,note:'BELSŐ'},{id:'e',name:'Short 9',st:'ellen'}])},
  {id:'p2',client:'prove egyesület ',name:'Veganuár 2027',date:'2026-12-01',status:'utomunka',videos:JSON.stringify([{id:'x',name:'Kampányfilm',st:'vagas'}])},
  {id:'p4',client:'PROVE (Tóth Enikő)',contactName:'Tóth Enikő',contactEmail:'Eniko@prove.hu',name:'Más néven',date:'2026-12-02',status:'utomunka',videos:JSON.stringify([{id:'z',name:'Z',st:'leadva'}])},
  {id:'p5',client:'Névtelen Bt',contactName:'Kiss Anna',name:'N',date:'2026-12-03',status:'utomunka',videos:JSON.stringify([{id:'w',name:'W',st:'vagas'}])},
  {id:'p3',client:'Más Kft',name:'Titkos',date:'2026-12-05',status:'utomunka',videos:JSON.stringify([{id:'y',name:'X',st:'vagas'}])}],
 Utilities:{getUuid:()=>require('crypto').randomUUID()},clientShort_:()=>'PORTALCODE',loadUsers_:()=>[{email:'ervin@lumosmotion.com',role:'admin'}],clientToken_:o=>JSON.stringify(o),Logger:{log:()=>{}},logEvent_:()=>{}};
vm.createContext(ctx);vm.runInContext(fs.readFileSync(require('path').join(__dirname,'..','apps-script','src','79_ugyfelportal.gs'),'utf8'),ctx);
ctx.portalGoogleEmail_=()=>'eniko@prove.hu';
const L=ctx.portalLogin_('x');const B=ctx.portalBoard_(L.token,'p1');

const assert=require('assert');assert(!/BELSŐ|Titkos|Kata|"ver"/.test(JSON.stringify(B)),'Az ügyfélportál belső / más ügyfélhez tartozó adatot ad ki');assert.deepStrictEqual(B.list.map(x=>x.id).sort(),['p1','p2','p4']);assert.strictEqual(B.board.cols[3].cards[0].n,'Short 8');assert(B.board.cols[2].cards.some(k=>k.n==='Short 9'),'a belső ellenőrzés az ügyfélnek utómunka alatt');
ctx.portalGoogleEmail_=()=>'idegen@x.hu';assert.throws(()=>ctx.portalLogin_('x'),/nincs hozzáférés/);console.log('✓ ügyfélportál: csak a saját cég, belső adat nélkül');
/* belső előnézet: csak a választott ügyfél, a jóváhagyó link csak előnézet */
{ctx.portalGoogleEmail_=()=>'ervin@lumosmotion.com';const S2=ctx.portalLogin_('x'),B2=ctx.portalBoard_(S2.token,'','c2');
 assert(B2.staff&&B2.list.every(x=>x.id==='p3'),'belső előnézet: csak a választott ügyfél projektjei');
 const B3=ctx.portalBoard_(S2.token,'','prove.hu');assert(B3.list.length&&B3.list.every(x=>['p1','p2','p4'].includes(x.id)),'belső előnézet: e-mail-domain alapján a Prove jöjjön fel');
 const B4=ctx.portalBoard_(S2.token,'','nincs ilyen ügyfél');assert(B4.miss&&!B4.list.length&&!B4.board,'nem talált ügyfélnél nem válthat szó nélkül másik ügyfélre');
 assert(/portalBoard_\(args\[0\], args\[1\], args\[2\]\)/.test(fs.readFileSync(require('path').join(__dirname,'..','apps-script','src','00_alap.gs'),'utf8')),'a portalBoard hívás a 3. (ügyfél) paramétert is továbbadja');
 const B5=ctx.portalBoard_(S2.token,'','c1');assert(B5.cid==='c1','rövid azonosító');assert(ctx.portalIdEq_('709528e7-bef4-468c-9e96-a904b68bc3aa','709528e7')&&!ctx.portalIdEq_('709528e7-bef4','70')&&!ctx.portalIdEq_('abc','')),'rövid webcím: 8 karakteres azonosító-előtag';
 const B6=ctx.portalBoard_(S2.token,'','kiss anna');assert(B6.list.length===1&&B6.list[0].id==='p5','belső előnézet: ügyféllistán nem szereplő ügyfélnév, kapcsolattartó nevével');
 const B7=ctx.portalBoard_(S2.token,'','Tóth Enikő');assert(B7.list.some(x=>x.id==='p4')&&B7.list.some(x=>x.id==='p1'),'belső előnézet: Tóth Enikő → a Prove összes projektje');
 const T=[];ctx.clientToken_=o=>{T.push(o);return JSON.stringify(o);};ctx.portalBoard_(S2.token,'p1','c1');assert(T.every(o=>o.pv===1),'belső előnézetben csak előnézeti link készülhet');console.log('✓ ügyfélportál: belső előnézet');}
