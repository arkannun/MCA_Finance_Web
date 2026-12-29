import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {saveCardCycle,openDb,saveAccount,saveCategory,saveSubcategory,createTransaction,syncOffline,cancelOffline,offlineCatalog,all,one,localDate} from '../src/db.ts';
import {monthlySummary} from '../src/monthly-summary.ts';
import {deriveKey,seal,unseal} from '../public/offline-core.js';
function fixture(t:any){
 const dir=mkdtempSync(join(tmpdir(),'mca-offline-')),path=join(dir,'db.sqlite'),db=openDb(path);
 t.after(()=>{try{db.close();}catch{}rmSync(dir,{recursive:true,force:true});});
 const account=saveAccount(db,{nome:'Banco',tipo:1,saldoInicial:'1000'}),other=saveAccount(db,{nome:'Cartão',tipo:2,saldoInicial:'0'}),hidden=saveAccount(db,{nome:'Reserva',tipo:1,dashboard:false,saldoInicial:'500'});
 const category=saveCategory(db,{nome:'Receitas'}),subcategory=saveSubcategory(db,{nome:'Salário',categoria:category});
 const c=offlineCatalog(db,false);
 const payload={databaseId:c.databaseId,mode:c.mode,clientId:randomUUID(),createdAt:'2026-01-03T15:00:00.000Z',transaction:{tipo:2,valor:'100.01',descricao:'Compra offline',conta:account,contaNome:'Banco',categoria:category,categoriaNome:'Receitas',subcategoria:null,pagamento:'2026-02-13',competencia:'2026-02',parcelas:3}};
 return {db,path,account,other,hidden,category,subcategory,payload};
}
test('offline: replay idempotente, centavos, data original, persistência no reinício e proteção contra banco errado',t=>{
 const {db,path,payload}=fixture(t);
 const first=syncOffline(db,payload,false);assert.equal(first.ids.length,3);
 assert.deepEqual(syncOffline(db,structuredClone(payload),false).ids,first.ids);
 assert.equal(syncOffline(db,payload,false).duplicate,true);
 const rows=all(db,'SELECT * FROM Lancamentos ORDER BY LancamentoId');assert.equal(rows.length,3);assert.equal(rows[0].DataLancamento,'2026-01-03T12:00:00');assert.deepEqual(rows.map(r=>r.Mes),[2,3,4]);assert.equal(rows.reduce((s,r)=>s+Math.round(Number(r.Valor)*100),0),10001);
 assert.throws(()=>syncOffline(db,{...payload,transaction:{...payload.transaction,valor:'101'}},false),/dados diferentes/);
 assert.throws(()=>syncOffline(db,payload,true),/Banco diferente/);
 const second=openDb(path);try{assert.deepEqual(syncOffline(second,payload,false).ids,first.ids);}finally{second.close();}
});
test('offline: catálogo desatualizado e erro de parcelas não gravam nada; cancelamento impede reenvio',t=>{
 const {db,payload,account}=fixture(t);
 const wrong={...payload,transaction:{...payload.transaction,contaNome:'Outra'}};
 assert.throws(()=>syncOffline(db,wrong,false),/mudou/);
 assert.throws(()=>syncOffline(db,{...payload,transaction:{...payload.transaction,parcelas:400}},false),/parcelas/);
 assert.equal(one(db,'SELECT COUNT(*) n FROM McaOfflineReceipts').n,0);assert.equal(one(db,'SELECT COUNT(*) n FROM Lancamentos').n,0);
 assert.equal(cancelOffline(db,payload,false).cancelled,true);assert.throws(()=>syncOffline(db,payload,false),/cancelado/);
 const next={...payload,clientId:randomUUID()};const result=syncOffline(db,next,false);const cancel=cancelOffline(db,next,false);assert.equal(cancel.cancelled,false);assert.deepEqual(cancel.ids,result.ids);
 saveAccount(db,{nome:'Banco',tipo:1,ativo:false},account);assert.throws(()=>syncOffline(db,{...payload,clientId:randomUUID()},false),/inativa/);
});
test('resumo mensal: salário, despesas efetivas e previstas, transferência sem duplicar, escopo e competência de exibição',t=>{
 const {db,account,other,hidden,category,subcategory}=fixture(t);
 const common={conta:account,categoria:category,descricao:'teste',competencia:'2026-01',sugerir:false};
 createTransaction(db,{...common,tipo:1,valor:'200',subcategoria:subcategory,pagamento:'2026-01-05'});
 createTransaction(db,{...common,tipo:2,valor:'80',pagamento:'2026-01-10'});
 createTransaction(db,{...common,tipo:2,valor:'50',pagamento:'2026-01-30'});
 createTransaction(db,{...common,tipo:3,valor:'100',destino:other,pagamento:'2026-01-10'});
 createTransaction(db,{...common,conta:hidden,tipo:1,valor:'99',pagamento:'2026-01-10'});
 createTransaction(db,{...common,tipo:2,valor:'10',competencia:'2026-02',exibicao:'2026-01',pagamento:'2026-02-10'});
 const r=monthlySummary(db,{period:'2026-01',transfers:'1'},'2026-01-15');
 assert.equal(r.totals.salary,20000);assert.equal(r.totals.expenses,14000);assert.equal(r.totals.paidExpenses,8000);assert.equal(r.totals.remaining,6000);assert.equal(r.totals.effective,112000);assert.equal(r.totals.projected,106000);
 assert.equal(r.receipts.length,2);assert.equal(r.expenses.length,4);
 const accountOnly=monthlySummary(db,{period:'2026-01',account:String(account),transfers:'1'},'2026-01-15');assert.equal(accountOnly.totals.effective,102000);assert.equal(accountOnly.receipts.length,1);
 assert.equal(monthlySummary(db,{period:'2026-01',base:'competencia',all:'1'},'2026-01-15').totals.otherIncome,9900);
});
test('cofre offline: criptografia autenticada, senha incorreta e troca de identificador rejeitadas',async()=>{
 const salt=crypto.getRandomValues(new Uint8Array(16));const key=await deriveKey('senha de teste muito boa',salt);const record=await seal(key,'abc',{valor:'123.45'});assert.deepEqual(await unseal(key,record),{valor:'123.45'});assert.notEqual(Buffer.from(record.data).toString(),'123.45');
 await assert.rejects(()=>unseal(key,{...record,id:'def'}));const wrong=await deriveKey('senha de teste diferente',salt);await assert.rejects(()=>unseal(wrong,record));
});

test('service worker: não intercepta API, fallback offline e arquivos estáticos',async()=>{
 const {readFileSync}=await import('node:fs');const {runInNewContext}=await import('node:vm');
 const listeners=new Map(),assets=new Map(),fallback={body:'offline html'},fresh={ok:true,body:'fresh entry page'};
 let connected=false;
 const version=JSON.parse(readFileSync(new URL('../package.json',import.meta.url),'utf8')).version;
 const base='/assets/'+version+'/';
 const cache={match:async(path:string)=>assets.get(path),addAll:async(requests:any[])=>{for(const r of requests)assets.set(new URL(r.url,'https://mca.example').pathname,fallback);}};
 const self={location:{origin:'https://mca.example'},addEventListener:(event:string,handler:any)=>listeners.set(event,handler),skipWaiting:async()=>{},clients:{claim:async()=>{}}};
 const RequestMock=class {url:string;constructor(url:string){this.url=url;}};
 runInNewContext(readFileSync(new URL('../public/sw.js',import.meta.url),'utf8').replaceAll('__MCA_VERSION__',version),{self,caches:{open:async()=>cache,keys:async()=>[],delete:async()=>{}},Request:RequestMock,URL,AbortController,setTimeout,clearTimeout,fetch:async()=>{if(connected)return fresh;throw Error('offline');}});
 let job:any;listeners.get('install')({waitUntil:(p:any)=>job=p});await job;assert.ok(assets.has('/offline.html'));assert.ok(assets.has('/offline-core.js'));assert.ok(assets.has('/installment-preview.js'));assert.ok(assets.has('/card-cycle.js'));assert.ok(assets.has('/br-dates.js'));for(const file of ['offline.js','offline-core.js','offline.css','installment-preview.js','card-cycle.js','br-dates.js'])assert.ok(assets.has(base+file),file);
 let response:any;const call=(url:string,method='GET',mode='navigate')=>listeners.get('fetch')({request:{url,method,mode},respondWith:(p:any)=>response=p});
 call('https://mca.example/api/transactions');assert.equal(response,undefined);call('https://mca.example/api/offline/sync','POST');assert.equal(response,undefined);
 call('https://mca.example/');assert.equal(await response,fallback);response=undefined;
 call('https://mca.example/offline.js','GET','same-origin');assert.equal(await response,fallback);
 response=undefined;call('https://mca.example'+base+'br-dates.js','GET','same-origin');assert.equal(await response,fallback);
 response=undefined;call('https://mca.example/assets/999.0.0/br-dates.js','GET','same-origin');assert.equal(response,undefined,'future release must bypass older worker');
 response=undefined;call('https://mca.example/offline.html');assert.equal(await response,fallback);connected=true;
 response=undefined;call('https://mca.example/offline.html');assert.equal(await response,fresh,'online entry page must not use old cached HTML');
});

test('offline: transferência em par e combustível com odômetro preservados uma única vez',t=>{
 const {db,payload,other,category}=fixture(t);
 const transfer={...payload,clientId:randomUUID(),transaction:{...payload.transaction,tipo:3,destino:other,destinoNome:'Cartão',parcelas:1}};
 const r=syncOffline(db,transfer,false);assert.equal(r.ids.length,2);assert.equal(one(db,'SELECT LancamentoVinculadoId FROM Lancamentos WHERE LancamentoId=?',r.ids[0]).LancamentoVinculadoId,r.ids[1]);assert.equal(syncOffline(db,transfer,false).duplicate,true);
 const fuel=saveSubcategory(db,{nome:'Combustível',categoria:category});
 const purchase={...payload,clientId:randomUUID(),transaction:{...payload.transaction,subcategoria:fuel,subcategoriaNome:'Combustível',parcelas:1,fuelCapture:{date:'2026-01-03',odometer:'12345',liters:'12.5',fuel:'Etanol',full:false}}};
 const p=syncOffline(db,purchase,false);assert.equal(syncOffline(db,purchase,false).duplicate,true);
 const draft=one(db,'SELECT * FROM McaVeiculoFuelDraft WHERE LancamentoId=?',p.ids[0]);assert.ok(draft);assert.equal(Number(draft.Quilometragem),12345);
});

test('offline: catálogo contém ciclos dos cartões e competência já definida no aparelho é preservada',t=>{
 const {db,account,other,payload}=fixture(t);
 saveCardCycle(db,other,{cutoff:2,due:12});
 assert.deepEqual(offlineCatalog(db,false).cardCycles,[{id:other,cycle:{cutoff:2,due:12}}]);
 const record={...payload,clientId:randomUUID(),transaction:{...payload.transaction,conta:other,contaNome:'Cartão',competencia:'2026-04',parcelas:1}};
 const result=syncOffline(db,record,false);
 const saved=one(db,'SELECT Ano,Mes,DataPagamento FROM Lancamentos WHERE LancamentoId=?',result.ids[0]);assert.deepEqual([saved.Ano,saved.Mes,saved.DataPagamento],[2026,4,'2026-02-13']);
});


test('offline: sugestão pela data do aparelho e override manual independente do pagamento',async()=>{
 const {runInNewContext}=await import('node:vm'),{readFileSync}=await import('node:fs'),{cardCycleSuggestion}=await import('../public/card-cycle.js');
 const js=readFileSync(new URL('../public/offline.js',import.meta.url),'utf8');
 const elems:any={account:{value:'2'},competence:{value:'2026-12'},payment:{value:'2026-12-01'},'offline-competence-hint':{}};
 const ctx:any={cardCycleSuggestion,$:(id:string)=>elems[id],day:()=> '2026-12-02',profile:{catalog:{cardCycles:[{id:2,cycle:{cutoff:2,due:12}}]}},manualCompetence:false};
 runInNewContext(js.slice(js.indexOf('function refreshCompetence(){'),js.indexOf('function dates(){'))+';refreshCompetence()',ctx);
 assert.equal(elems.competence.value,'2027-01');assert.match(elems['offline-competence-hint'].textContent,/dia 2/);
 elems.payment.value='2026-11-10';runInNewContext('refreshCompetence()',ctx);assert.equal(elems.competence.value,'2027-01');
 elems.account.value='1';runInNewContext('refreshCompetence()',ctx);assert.equal(elems.competence.value,'2026-11');
 elems.competence.value='2027-04';elems.account.value='2';ctx.manualCompetence=true;runInNewContext('refreshCompetence()',ctx);assert.equal(elems.competence.value,'2027-04');
});

test('offline: depois de gravar, mantém conta, pagamento e competência, limpa dados individuais',async()=>{
 const {runInNewContext}=await import('node:vm'),{readFileSync}=await import('node:fs');
 const js=readFileSync(new URL('../public/offline.js',import.meta.url),'utf8');
 const elems:any=Object.fromEntries(['description','amount','type','destination','category','subcategory','installments','notes','fuel-date','odometer','liters','fuel-type','full','payment','competence','account'].map(id=>[id,{value:'anterior',focus(){this.focused=true;}}]));
 let refreshes=0;
 const ctx:any={$:(id:string)=>elems[id],manualFuelDate:true,day:()=> '2026-12-29',subcategories(){},typeChange(){},refreshInstallments(){refreshes++;},saved:{pagamento:'2026-12-02',competencia:'2027-01',conta:'9'}};
 const fuelHelpers=js.slice(js.indexOf('function syncFuelDate(){'),js.indexOf('function dates(){'));
 runInNewContext(fuelHelpers+js.slice(js.indexOf('function resetOfflineEntry(t){'),js.indexOf("$('entry-form').onsubmit="))+';resetOfflineEntry(saved);',ctx);
 assert.equal(elems.account.value,'9');assert.equal(elems.payment.value,'2026-12-02');assert.equal(elems.competence.value,'2027-01');
 for(const id of ['description','amount','destination','category','subcategory','notes','odometer','liters'])assert.equal(elems[id].value,'',id);
 assert.equal(elems.type.value,'2');assert.equal(elems.installments.value,'1');assert.equal(elems['fuel-date'].value,'2026-12-02');assert.equal(elems['fuel-type'].value,'Etanol');assert.equal(elems.full.value,'yes');assert.equal(ctx.manualFuelDate,false);
 elems.payment.value='2026-12-03';ctx.syncFuelDate();assert.equal(elems['fuel-date'].value,'2026-12-03');
 ctx.manualFuelDate=true;elems['fuel-date'].value='2026-12-01';elems.payment.value='2026-12-05';ctx.syncFuelDate();assert.equal(elems['fuel-date'].value,'2026-12-01');assert.equal(elems.description.focused,true);assert.equal(refreshes,1);
});
