import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {openDb,saveAccount,saveCategory,saveSubcategory,createTransaction,transactions,financialReport,all,run,one,cardAdvancePreview,cardAdvanceApply,localDate,classificationPreview,classificationApply} from '../src/db.ts';
import {householdOverview,saveHouseholdRule,deleteHouseholdRule,allocateHousehold} from '../src/household.ts';
function fixture(t:any){
 const dir=mkdtempSync(join(tmpdir(),'mca-house-')),db=openDb(join(dir,'test.db'));t.after(()=>{db.close();rmSync(dir,{recursive:true,force:true});});
 const bank=saveAccount(db,{nome:'Banco teste',tipo:1,saldoInicial:'0'}),card=saveAccount(db,{nome:'Cartão teste',tipo:2,saldoInicial:'0'}),cat=saveCategory(db,{nome:'Mensais'}),other=saveCategory(db,{nome:'Outras despesas'});
 const internet=saveSubcategory(db,{nome:'Internet',categoria:cat}),internet2=saveSubcategory(db,{nome:'Internet Palma',categoria:cat}),water=saveSubcategory(db,{nome:'Água',categoria:cat}),light=saveSubcategory(db,{nome:'Luz',categoria:cat}),unrelated=saveSubcategory(db,{nome:'Agua',categoria:other}),unselected=saveSubcategory(db,{nome:'Gás',categoria:cat});
 const entry=(b:any={})=>createTransaction(db,{tipo:2,conta:bank,categoria:cat,subcategoria:internet,descricao:'Despesa teste',valor:'100.01',competencia:'2020-01',pagamento:'2020-01-15',sugerir:false,...b});
 const rule=(from='2020-01',patch:any={})=>({from,basis:'exibicao',netRefunds:true,participants:[{name:'Pessoa A',percentage:'50'},{name:'Pessoa B',percentage:'50'}],groups:[{name:'Internet',subcategories:[internet,internet2],fixed:'0'},{name:'Água',subcategories:[water],fixed:'0'},{name:'Luz',subcategories:[light],fixed:'0'},{name:'Fixo',subcategories:[],fixed:'125.01'}],...patch});
 const save=(from='2020-01',patch:any={})=>saveHouseholdRule(db,{...rule(from,patch),revision:householdOverview(db,from).revision});
 return {db,bank,card,cat,other,internet,internet2,water,light,unrelated,unselected,entry,rule,save};
}
test('rateio: sugestão pelo nome com caminhos distintos, sem persistência ou valor privado',t=>{
 const {db,internet,internet2,water,unrelated}=fixture(t);
 const x=householdOverview(db,'2020-01');
 assert.equal(x.configured,false);assert.equal(x.versions.length,0);assert.equal(x.rule.basis,'exibicao');
 assert.deepEqual(x.rule.groups[0].subcategories.sort(),[internet,internet2].sort());
 assert.deepEqual(x.rule.groups[2].subcategories.sort(),[water,unrelated].sort());assert.equal(x.summary.fixed,0);
 assert.equal(one(db,"SELECT COUNT(*) n FROM McaWebConfiguracao WHERE Chave LIKE 'household:%'").n,0);
});
test('rateio: competência de exibição, parcelas e estornos; não inclui transferências nem duplica o financeiro',t=>{
 const {db,bank,card,cat,other,internet2,light,water,unrelated,entry,save}=fixture(t);
 entry();entry({subcategoria:internet2,valor:'30.00',competencia:'2019-12',exibicao:'2020-01'});
 entry({subcategoria:water,valor:'50.00',parcelas:2});entry({subcategoria:light,valor:'80.00'});
 entry({tipo:1,subcategoria:light,valor:'9.83'});
 entry({tipo:3,conta:bank,destino:card,subcategoria:light,valor:'300'});
 entry({categoria:other,subcategoria:unrelated,valor:'1000'});
 entry({subcategoria:light,valor:'10.00',pagamento:'2099-01-15'});
 const prior=transactions(db),report=financialReport(db,{inicio:'2020-01',fim:'2020-01',base:'exibicao'});
 save();
 const x=householdOverview(db,'2020-01');const s=x.summary;
 assert.equal(s.expenses,24501);assert.equal(s.refunds,983);assert.equal(s.variable,23518);assert.equal(s.fixed,12501);assert.equal(s.total,36019);
 assert.equal(s.paid,22518);assert.equal(s.planned,1000);assert.equal(s.count,6);
 assert.deepEqual(s.participants.map(p=>p.value),[18010,18009]);assert.equal(s.groups[1].count,1);
 assert.deepEqual(transactions(db),prior);assert.deepEqual(financialReport(db,{inicio:'2020-01',fim:'2020-01',base:'exibicao'}),report);
 assert.equal(householdOverview(db,'2020-02').summary.groups[1].total,2500);
});
test('rateio: vigências independentes, base contábil e exclusão com retorno à regra anterior',t=>{
 const {db,entry,save}=fixture(t);
 entry({valor:'100',competencia:'2020-01'});entry({valor:'200',competencia:'2020-02',exibicao:'2020-01'});entry({valor:'80',competencia:'2020-02'});
 save('2020-01');save('2020-02',{basis:'competencia',participants:[{name:'A',percentage:'70'},{name:'B',percentage:'30'}]});
 const jan=householdOverview(db,'2020-01'),feb=householdOverview(db,'2020-02');
 assert.equal(jan.summary.total,42501);assert.equal(feb.summary.total,40501);
 assert.deepEqual(feb.summary.participants.map(x=>x.value),[28351,12150]);assert.equal(feb.history.at(-2)?.total,jan.summary.total);
 assert.equal(householdOverview(db,'2019-12').configured,false);
 assert.throws(()=>deleteHouseholdRule(db,{from:'2020-02',revision:'antiga'}),/mudou/);
 deleteHouseholdRule(db,{from:'2020-02',revision:feb.revision});
 assert.equal(householdOverview(db,'2020-02').summary.total,20501);
 assert.equal(householdOverview(db,'2020-01').summary.total,42501);
});
test('rateio: frações em centavos, mais de duas pessoas, saldo de crédito e total zero',()=>{
 const people=[{name:'A',share:3333},{name:'B',share:3333},{name:'C',share:3334}];
 assert.deepEqual(allocateHousehold(101,people).map(x=>x.value),[34,33,34]);
 assert.deepEqual(allocateHousehold(-101,people).map(x=>x.value),[-34,-33,-34]);
 assert.deepEqual(allocateHousehold(0,people).map(x=>x.value),[0,0,0]);
 for(const total of [1,2,3,99,100,100000001,-1,-100000001]){
  assert.equal(allocateHousehold(total,people).reduce((s,x)=>s+x.value,0),total);
 }
});
test('rateio: validação de percentuais, duplicatas, IDs, vigência e revisão concorrente',t=>{
 const {db,internet,rule,save}=fixture(t);
 const revision=householdOverview(db,'2020-01').revision;
 assert.throws(()=>save('2020-01',{participants:[{name:'A',percentage:'70'},{name:'B',percentage:'31'}]}),/100%/);
 assert.throws(()=>save('2020-01',{participants:[{name:'A',percentage:'50'},{name:'a',percentage:'50'}]}),/distintos/);
 assert.throws(()=>save('2020-01',{groups:[{name:'A',subcategories:[internet],fixed:'0'},{name:'B',subcategories:[internet],fixed:'0'}]}),/só pode/);
 assert.throws(()=>save('2020-01',{groups:[{name:'A',subcategories:[999999],fixed:'0'}]}),/não encontrada/);
 assert.throws(()=>save('2020-13'),/Competência/);
 assert.equal(householdOverview(db,'2020-01').versions.length,0);
 save();
 assert.throws(()=>saveHouseholdRule(db,{...rule('2020-02'),revision}),/mudou/);
 assert.throws(()=>save(),/Já existe/);
 save('2020-01',{replace:true,netRefunds:false});assert.equal(householdOverview(db,'2020-01').rule.netRefunds,false);
});
test('rateio: desconto de antecipação de fatura atualiza o total na competência de destino',t=>{
 const {db,card,internet,entry,save}=fixture(t);save('2097-12',{groups:[{name:'Internet',subcategories:[internet],fixed:'0'}]});
 const ids=entry({conta:card,valor:'600',parcelas:3,competencia:'2098-01',pagamento:'2098-01-15'});
 const b={ids,target:'2097-12',pagamento:localDate(),values:ids.map((id,i)=>({id,valor:['190','195','199'][i]}))};
 const preview=cardAdvancePreview(db,card,b);cardAdvanceApply(db,card,{...b,fingerprint:preview.fingerprint});
 assert.equal(householdOverview(db,'2097-12').summary.total,58400);
 assert.equal(householdOverview(db,'2098-01').summary.total,0);
});
test('rateio: mesclagem compatível preserva IDs, bloqueio de colisão de escopos e aviso de referência ausente',t=>{
 const {db,internet,internet2,water,unselected,entry,save}=fixture(t);
 entry();entry({subcategoria:internet2,valor:'20'});save();
 assert.throws(()=>classificationPreview(db,{kind:'subcategory',sources:[unselected],target:internet}),/critérios diferentes/);
 assert.throws(()=>classificationPreview(db,{kind:'subcategory',sources:[water],target:internet}),/critérios diferentes/);
 const prior=householdOverview(db,'2020-01').summary.total;
 const b={kind:'subcategory',sources:[internet2],target:internet},p=classificationPreview(db,b);
 assert.equal(p.householdRulesAffected,1);classificationApply(db,{...b,fingerprint:p.fingerprint});
 let r=householdOverview(db,'2020-01');assert.equal(r.summary.total,prior);assert.deepEqual(r.rule.groups[0].subcategories,[internet]);
 // Simulate an external legacy application removing an unused saved ID.
 run(db,'DELETE FROM SubCategorias WHERE SubCategoriaId=?',water);
 r=householdOverview(db,'2020-01');assert.equal(r.summary.valid,false);assert.equal(r.summary.total,null);assert.equal(r.summary.missing[0].id,water);
 assert.equal(all(db,'PRAGMA foreign_key_check').length,0);
});
