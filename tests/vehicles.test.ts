import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {DatabaseSync} from 'node:sqlite';
import {openDb,saveAccount,saveCategory,saveSubcategory,createTransaction,transactions,accountBalances,financialReport,run,one,all,bulkEditPreview,bulkEditApply,advancedTransactions,cardAdvancePreview,cardAdvanceApply,localDate,createRecurrence,generateRecurrences,deleteTransaction,updateTransaction} from '../src/db.ts';
import {vehiclesOverview,saveVehicle,setVehiclePrimary,deleteVehicle,previewVehicleAssignment,applyVehicleAssignment,saveVehicleHistory,deleteVehicleHistory,searchVehicleEntries} from '../src/vehicles.ts';
function fixture(t:any){
 const dir=mkdtempSync(join(tmpdir(),'mca-vehicle-')),path=join(dir,'test.db'),db=openDb(path);t.after(()=>{db.close();rmSync(dir,{recursive:true,force:true});});
 const account=saveAccount(db,{nome:'Banco teste',tipo:1,saldoInicial:'10000'}),card=saveAccount(db,{nome:'Cartão teste',tipo:2,saldoInicial:'0'}),cat=saveCategory(db,{nome:'VEÍCULOS'}),other=saveCategory(db,{nome:'Outros gastos'});
 const subs=['IPVA','Multas','Impostos','Combustível','Seguro','Manutenção'].map(nome=>saveSubcategory(db,{nome,categoria:cat}));
 const make=(model='Teste',active=true)=>saveVehicle(db,{type:1,brand:'Marca teste',model,active});
 const entry=(x:any={})=>createTransaction(db,{tipo:2,conta:account,categoria:cat,subcategoria:subs[0],descricao:'IPVA teste',competencia:'2020-01',pagamento:'2020-01-15',valor:'100',sugerir:false,...x});
 const view=(v:number,b:any={})=>vehiclesOverview(db,{id:v,...b}).detail!;
 const assign=(b:any)=>{const p=previewVehicleAssignment(db,b);return applyVehicleAssignment(db,{...b,fingerprint:p.fingerprint});};
 return {db,account,card,cat,other,subs,make,entry,view,assign};
}
test('veículos: migração aditiva a partir do esquema legado sem tabelas de histórico',t=>{
 const dir=mkdtempSync(join(tmpdir(),'mca-vehicle-old-')),path=join(dir,'old.db');t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const old=new DatabaseSync(path);
 old.exec(readFileSync(resolve(import.meta.dirname,'../src/schema.sql'),'utf8'));
 old.exec("INSERT INTO Veiculos(Tipo,Marca,Modelo) VALUES(1,'Teste','Legado')");
 assert.equal(old.prepare("SELECT 1 FROM sqlite_master WHERE name='VeiculoAbastecimentos'").get(),undefined);
 const before=old.prepare('SELECT * FROM Veiculos').all();old.close();
 const db=openDb(path);
 try{assert.deepEqual(all(db,'SELECT * FROM Veiculos'),before);assert.equal(vehiclesOverview(db).primary,1);assert.equal(one(db,'SELECT COUNT(*) n FROM VeiculoAbastecimentos').n,0);assert.equal(one(db,'PRAGMA integrity_check').integrity_check,'ok');assert.equal(all(db,'PRAGMA foreign_key_check').length,0);}
 finally{db.close();}
});
test('veículos: primeiro principal recupera histórico inteiro de IPVA, multa, impostos, seguro etc.; receitas separadas, transferências excluídas',t=>{
 const {db,account,card,cat,other,subs,make,entry,view}=fixture(t);
 const ids=subs.flatMap((subcategoria,i)=>entry({subcategoria,descricao:'Gasto '+i,valor:'10.01'}));
 const refund=entry({tipo:1,valor:'15.10'})[0];entry({tipo:3,conta:account,destino:card,valor:'8',subcategoria:null});
 entry({categoria:other,subcategoria:null,valor:'99'});
 assert.equal(vehiclesOverview(db).pendingCount,7);
 const before=transactions(db),cash=accountBalances(db),v=make();
 assert.equal(vehiclesOverview(db).primary,v);assert.equal(vehiclesOverview(db).pendingCount,0);
 let d=view(v);assert.equal(d.summary.expenses,6006);assert.equal(d.summary.income,1510);assert.equal(d.summary.net,4496);assert.equal(d.items.length,7);
 assert.ok(d.items.every(x=>x.mode==='auto'));assert.ok(ids.every(id=>d.items.some(x=>x.id===id)));assert.equal(d.items.find(x=>x.id===refund)?.type,1);
 assert.equal(d.breakdown.length,6);assert.equal(d.monthly.reduce((n,x)=>n+x.expenses,0),6006);
 assert.deepEqual(transactions(db),before);assert.deepEqual(accountBalances(db),cash);
 const sing=saveCategory(db,{nome:'Veículo'});const n=entry({categoria:sing,subcategoria:null,valor:'50'})[0];
 assert.equal(view(v).items.find(x=>x.id===n)?.vehicleId,v);
});
test('veículos: troca de principal preserva histórico, reatribuição manual, escopo de parcelas, exclusão persistente e restauração',t=>{
 const {db,other,make,entry,view,assign}=fixture(t);
 const a=make('A'),b=make('B');const ids=entry({valor:'300',parcelas:3});
 setVehiclePrimary(db,b);
 const later=entry({descricao:'Seguro novo',valor:'50'})[0];assert.equal(view(a).summary.expenses,30000);assert.equal(view(b).summary.expenses,5000);
 const p={ids:[ids[1]],mode:'manual',scope:'groups',vehicleId:b};const preview=previewVehicleAssignment(db,p);assert.equal(preview.count,3);
 assign(p);assert.equal(view(a).summary.expenses,0);assert.equal(view(b).summary.expenses,35000);
 setVehiclePrimary(db,a);assert.equal(view(b).summary.expenses,35000);
 assert.throws(()=>applyVehicleAssignment(db,{...p,fingerprint:preview.fingerprint}),/mudaram/);
 assign({ids:[ids[0]],mode:'ignored'});assert.equal(view(b).summary.expenses,25000);assert.equal(vehiclesOverview(db).ignoredCount,1);
 const patch={ids:[ids[0]],patch:{competencia:'2020-05',valor:'90'}};const bp=bulkEditPreview(db,patch);bulkEditApply(db,{...patch,fingerprint:bp.fingerprint});
 assert.equal(vehiclesOverview(db).ignoredCount,1);
 assign({ids:[ids[0]],mode:'auto'});assert.equal(view(a).summary.expenses,9000);
 const manual=entry({categoria:other,subcategoria:null,valor:'42'})[0];assign({ids:[manual],mode:'manual',vehicleId:b});assert.ok(view(b).items.some(x=>x.id===manual));
 assert.throws(()=>assign({ids:[manual],mode:'auto'}),/categoria/);
 assert.equal(searchVehicleEntries(db,'seguro novo')[0].id,later);
});
test('veículos: recategorização em lote, renomeação, recorrências, lançamento explícito e remoção sem metadados órfãos',t=>{
 const {db,cat,other,subs,make,entry,view,assign}=fixture(t);const a=make('A'),b=make('B');
 const n=entry({categoria:other,subcategoria:null})[0];let patch={ids:[n],patch:{categoria:cat,subcategoria:subs[2]}};let p=bulkEditPreview(db,patch);bulkEditApply(db,{...patch,fingerprint:p.fingerprint});
 assert.equal(view(a).items.find(x=>x.id===n)?.mode,'auto');
 patch={ids:[n],patch:{categoria:other,subcategoria:null as any}};p=bulkEditPreview(db,patch);bulkEditApply(db,{...patch,fingerprint:p.fingerprint});
 assert.ok(!view(a).items.some(x=>x.id===n));
 assign({ids:[n],mode:'manual',vehicleId:b});saveCategory(db,{nome:'Veículos'},other);assert.equal(view(b).items.find(x=>x.id===n)?.mode,'manual');
 const x=entry({valor:'10',descricao:'Despesa mensal'})[0];createRecurrence(db,x,{frequencia:3,dia:15,descricao:'Despesa mensal',valor:'10'});generateRecurrences(db,['2020-02']);
 assert.ok(view(a).items.some(y=>y.description==='Despesa mensal'&&y.period==='2020-02'));
 const explicit=entry({valor:'300',parcelas:3,vehicleId:b});assert.ok(explicit.every(id=>view(b).items.some(i=>i.id===id&&i.mode==='manual')));
 const del=entry({valor:'21',descricao:'Exclusão'})[0];deleteTransaction(db,del);assert.equal(one(db,'SELECT 1 FROM McaVeiculoLancamentos WHERE LancamentoId=?',del),undefined);
 assert.equal(all(db,'PRAGMA foreign_key_check').length,0);
});
test('veículos: antecipação individual de parcelas reflete exatamente nos relatórios e permanece vinculada',t=>{
 const {db,card,make,entry,view,assign}=fixture(t);const a=make('Principal'),b=make('Outro');
 const ids=entry({conta:card,competencia:'2098-01',pagamento:'2098-01-15',valor:'600',parcelas:3});
 assign({ids:[ids[0]],scope:'groups',mode:'manual',vehicleId:b});
 const input={ids,target:'2097-12',pagamento:localDate(),values:ids.map((id,i)=>({id,valor:['190','195','199'][i]}))};
 const p=cardAdvancePreview(db,card,input);assert.equal(p.discount,1600);cardAdvanceApply(db,card,{...input,fingerprint:p.fingerprint});
 const d=view(b);assert.equal(d.summary.expenses,58400);assert.equal(d.summary.paid,58400);assert.equal(d.summary.planned,0);assert.equal(d.monthly[0].period,'2097-12');assert.equal(view(a).summary.expenses,0);
 assert.equal(financialReport(db,{inicio:'2097-12',fim:'2097-12',base:'competencia'}).summary.despesas,58400);
});
test('veículos: abastecimento tanque cheio/parcial, consumo ponderado, GNV não misturado, custo/km e filtro',t=>{
 const {db,make,entry,view}=fixture(t);const a=make();entry({valor:'500'});
 const fuel=(b:any)=>saveVehicleHistory(db,a,'fuel',{date:'2020-01-01',odometer:'1000',liters:'40',value:'200',fuel:'Gasolina',full:true,...b});
 fuel({});fuel({date:'2020-01-05',odometer:'1200',liters:'20',value:'90',full:false});
 fuel({date:'2020-01-10',odometer:'1500',liters:'30',value:'150'});
 // Switching unit breaks the full-tank interval; GNV has its own measurement.
 fuel({date:'2020-02-01',odometer:'1600',liters:'10',value:'30',fuel:'GNV'});
 fuel({date:'2020-02-05',odometer:'1700',liters:'8',value:'24',fuel:'GNV'});
 fuel({date:'2020-02-08',odometer:'1750',liters:'5',value:'25'});
 const d=view(a);assert.equal(d.summary.consumption,10);assert.equal(d.summary.gasConsumption,12.5);assert.equal(d.summary.liters,95);assert.equal(d.summary.gasVolume,18);
 assert.equal(d.summary.fuelCostPerKm,.48);assert.equal(d.summary.distance,750);assert.equal(d.summary.costPerKm,.67);assert.equal(d.summary.expenses,50000);assert.equal(d.summary.unlinkedFuel,51900);
 const jan=view(a,{from:'2020-01',to:'2020-01'});assert.equal(jan.summary.distance,500);assert.equal(jan.summary.costPerKm,1);assert.equal(jan.summary.consumption,10);assert.equal(jan.summary.gasVolume,0);
});
test('veículos: histórico técnico associado lê valor real, não duplica, reatribui com histórico, permite editar e desvincular',t=>{
 const {db,subs,make,entry,view,assign}=fixture(t);const a=make('A'),b=make('B'),n=entry({subcategoria:subs[3],valor:'240'})[0],cash=accountBalances(db);
 const f={date:'2020-01-10',odometer:'1000',liters:'40',value:'999',fuel:'Etanol',full:true,entryId:n};
 const id=saveVehicleHistory(db,a,'fuel',f);assert.equal(view(a).fuel[0].value,24000);assert.equal(view(a).summary.expenses,24000);assert.equal(view(a).summary.unlinkedFuel,0);assert.deepEqual(accountBalances(db),cash);
 assert.throws(()=>saveVehicleHistory(db,a,'maintenance',{date:'2020-01-10',service:'Revisão',description:'Teste',entryId:n}),/já está vinculada/);
 assert.throws(()=>assign({ids:[n],mode:'ignored'}),/Desvincule/);
 const patch={ids:[n],patch:{valor:'230'}};const p=bulkEditPreview(db,patch);bulkEditApply(db,{...patch,fingerprint:p.fingerprint});
 assert.equal(view(a).fuel[0].value,23000);assert.equal(view(a).summary.expenses,23000);
 const move={ids:[n],mode:'manual',vehicleId:b};assert.equal(previewVehicleAssignment(db,move).historyMoves,1);assign(move);
 assert.equal(view(a).fuel.length,0);assert.equal(view(a).summary.expenses,0);assert.equal(view(b).fuel[0].id,id);assert.equal(view(b).summary.expenses,23000);
 assert.throws(()=>deleteTransaction(db,n),/VeiculoAbastecimentos/);
 saveVehicleHistory(db,b,'fuel',{...f,value:'230',entryId:null},id);assign({ids:[n],mode:'ignored'});assert.equal(view(b).summary.expenses,0);assert.equal(view(b).summary.unlinkedFuel,23000);
 deleteVehicleHistory(db,b,'fuel',id);assert.ok(transactions(db).some(x=>x.LancamentoId===n));assert.equal(view(b).fuel.length,0);
});
test('veículos: lembretes por quilometragem/data, manutenção mais nova substitui tipo anterior e exclusão protegida',t=>{
 const {db,make,entry,view}=fixture(t);const a=make();
 const first=saveVehicleHistory(db,a,'maintenance',{date:'2020-01-01',service:'Óleo',description:'Primeira troca',odometer:'1000',nextKm:'1500',nextDate:'2020-02-01',value:'100'});
 const second=saveVehicleHistory(db,a,'maintenance',{date:'2020-03-01',service:'Óleo',description:'Segunda troca',odometer:'1800',nextKm:'5000',nextDate:'2099-01-01',value:'120'});
 assert.equal(view(a).alerts.length,0);assert.equal(view(a).summary.unlinkedMaintenance,22000);
 saveVehicleHistory(db,a,'maintenance',{date:'2020-04-01',service:'Pneus',description:'Revisar',odometer:'1900',nextKm:'2500',value:''});
 assert.equal(view(a).alerts[0].type,'Pneus');assert.throws(()=>saveVehicleHistory(db,a,'maintenance',{date:'2020-01-01',service:'X',description:'Inválida',nextDate:'2019-01-01'}),/anterior/);
 const n=entry()[0];saveVehicle(db,{type:1,brand:'Teste',model:'Inativo',active:false},a);assert.equal(vehiclesOverview(db).primary,null);assert.throws(()=>deleteVehicle(db,a),/histórico/);
 const next=entry()[0];assert.equal(vehiclesOverview(db).pendingCount,1);const b=make('Novo');assert.equal(vehiclesOverview(db).primary,b);assert.ok(view(b).items.some(x=>x.id===next));assert.ok(view(a).items.some(x=>x.id===n));
 deleteVehicleHistory(db,a,'maintenance',first);deleteVehicleHistory(db,a,'maintenance',second);assert.equal(all(db,'PRAGMA foreign_key_check').length,0);
});
