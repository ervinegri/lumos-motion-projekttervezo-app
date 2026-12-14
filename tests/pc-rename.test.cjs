'use strict';
/* Videó átnevezése: a pCloudon a videó mappája azonnal az új nevet kapja, feltöltés nélkül is (Ervin, 2026-12-14) */
const vm = require('vm'), fs = require('fs'), path = require('path'), assert = require('assert');
const SRC = path.join(__dirname, '..', 'apps-script', 'src');
const ctx = { console: { log() {}, warn() {}, error() {} }, Intl, Date, JSON, Math }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, 'gas', 'mock.js'), 'utf8'), ctx);
vm.runInContext(fs.readdirSync(SRC).filter(f => f.endsWith('.gs')).sort().map(f => fs.readFileSync(path.join(SRC, f), 'utf8')).join('\n'), ctx);
vm.runInContext(`var CALLS=[];pcApi_=function(m,p){CALLS.push(m+' '+JSON.stringify(p));if(m==='listfolder'&&/eloadasok_utomunkaja$/.test(p.path))return {metadata:{folderid:55,contents:[]}};if(m==='listfolder')throw new Error('2005');return {};};
var p={id:'p1',name:'PP Konferencia',date:'2026-12-16'},v={id:'v1',name:'Előadások vágása'};pcRenameVid_(p,v,'Előadások utómunkája',[v]);`, ctx);
const C = vm.runInContext('CALLS', ctx);
assert.ok(C.some(c => /^renamefolder .*"folderid":55.*"toname":"eloadasok_vagasa"/.test(c)), 'üres mappa is átneveződik: ' + C.join(' | '));
vm.runInContext(`CALLS=[];var w={id:'v2',name:'Előadások utómunkája'};pcRenameVid_(p,v,'Előadások utómunkája',[v,w]);`, ctx);
assert.ok(!vm.runInContext('CALLS', ctx).some(c => /^renamefolder/.test(c)), 'más videó is használja: nem nevezzük át');
console.log('pc-rename: rendben');
/* önjavítás: a korábbi néven nincs mappa, de egy gazdátlan videómappa van → az kapja az új nevet */
vm.runInContext(`CALLS=[];pcApi_=function(m,p){CALLS.push(m+' '+JSON.stringify(p));if(m==='listfolder'&&/eloadasrogzites$/.test(p.path))return {metadata:{contents:[{isfolder:true,name:'eloadasok_utomunkaja',folderid:77}]}};if(m==='listfolder')throw new Error('2005');return {};};
var p2={id:'p2',name:'PP Konferencia Eloadasrogzites',date:'2026-12-16'},v2={id:'v9',name:'Reklámadóó'};var R2=pcRenameVid_(p2,v2,'Reklámadó',[v2]);`, ctx);
assert.ok(vm.runInContext('CALLS', ctx).some(c => /^renamefolder .*"folderid":77.*"toname":"reklamadoo"/.test(c)), 'gazdátlan mappa átnevezve: ' + vm.runInContext('CALLS', ctx).join(' | '));
console.log('pc-rename önjavítás: rendben');
/* törölt kártya: a saját mappája a pCloudon is törlődik; ha más kártya is oda tartozik, csak a saját fájljai */
vm.runInContext(`CALLS=[];pcApi_=function(m,p){CALLS.push(m+' '+JSON.stringify(p));if(m==='listfolder'&&/reklamado$/.test(p.path))return {metadata:{folderid:88,contents:[{name:pcFileBase_(p3,'Reklámadó')+'.mp4',fileid:5},{name:'mas.mp4',fileid:6}]}};if(m==='listfolder')throw new Error('2005');return {};};
var p3={id:'p3',name:'X',date:'2026-12-16'};pcVidDelete_(p3,{id:'a-1',name:'Reklámadó'},[]);`, ctx);
assert.ok(vm.runInContext('CALLS', ctx).some(c => /^deletefolderrecursive .*88/.test(c)), 'mappa törölve');
vm.runInContext(`CALLS=[];pcVidDelete_(p3,{id:'a-1',name:'Reklámadó'},[{id:'a-2',name:'Reklámadó 2'}]);`, ctx);
const D = vm.runInContext('CALLS', ctx); assert.ok(D.some(c => /^deletefile .*"fileid":"?5/.test(c)) && !D.some(c => /deletefolder|"fileid":"?6/.test(c)), 'csak a saját fájl: ' + D.join(' | '));
console.log('pc-delete: rendben');
