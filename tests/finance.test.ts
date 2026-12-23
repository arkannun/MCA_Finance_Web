import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {openDb,saveAccount,saveCategory,createTransaction,transactions,dashboard,accountBalances,markPaid,deleteTransaction,updateTransaction,all,saveSubcategory,moneyCents,copyDatabase,advancedTransactions,localDate,effectivePaid,createRecurrence,listRecurrences,updateRecurrence,setRecurrenceActive,generateRecurrences,selectionPreview,recurrenceAuto,setRecurrenceAuto,one,bulkEditPreview,bulkEditApply,budgetPeriod,listBudgets,saveBudget,setBudgetActive,financialReport,cardStatements,isCreditAccount,run,classificationPreview,classificationApply,saveAccountType,reorderAccounts} from '../src/db.ts';
function fixture(t:any){
 const dir=mkdtempSync(join(tmpdir(),'mca-test-'));const db=openDb(join(dir,'f.db'));t.after(()=>{db.close();rmSync(dir,{recursive:true,force:true});});
 const a=saveAccount(db,{nome:'A',tipo:1,cor:'#2468c9',saldoInicial:'1000.00'}),b=saveAccount(db,{nome:'B',tipo:1,cor:'#2468c9',saldoInicial:'500.00'}),c=saveCategory(db,{nome:'Teste',cor:'#2468c9'});
 const base={tipo:2,valor:'100.00',conta:a,categoria:c,descricao:'Teste',competencia:'2026-01-31',pagamento:'2026-01-31',pago:true};
 return {db,a,b,c,base,dir};
}
test('saldo efetivo e resultado usam centavos e excluem transferências',t=>{
 const {db,a,b,base}=fixture(t);
 createTransaction(db,{...base,tipo:1,valor:'120.25'});
 createTransaction(db,{...base,valor:'40.10'});
 const ids=createTransaction(db,{...base,tipo:3,destino:b,valor:'75.05'});
 assert.equal(ids.length,2);
 const balances=accountBalances(db);
 assert.equal(balances.find(x=>x.ContaId===a).saldo,100510);
 assert.equal(balances.find(x=>x.ContaId===b).saldo,57505);
 const d=dashboard(db,'2026-01');assert.equal(d.receitas,12025);assert.equal(d.despesas,4010);assert.equal(d.resultado,8015);assert.equal(d.transferencias,7505);
 assert.equal(d.totalSaldo,158015);
 assert.equal(all(db,'PRAGMA foreign_key_check').length,0);
});
test('parcelamento distribui centavos exatos e limita dia ao fim do mês',t=>{
 const {db,base}=fixture(t);createTransaction(db,{...base,valor:'100.00',parcelas:3,pago:false,pagamento:''});
 const rows=all(db,'SELECT * FROM Lancamentos ORDER BY NumeroParcela');
 assert.equal(rows.length,3);assert.equal(rows.reduce((s,x)=>s+Math.round(x.Valor*100),0),10000);
 assert.deepEqual(rows.map(x=>x.DataCompetencia),['2026-01-01','2026-02-01','2026-03-01']);assert.equal(new Set(rows.map(x=>x.GrupoParcelamentoId)).size,1);
});
test('pagamento em lote e exclusão alteram as duas pontas da transferência',t=>{
 const {db,b,base}=fixture(t);const ids=createTransaction(db,{...base,tipo:3,destino:b,pago:false,pagamento:''});
 assert.equal(markPaid(db,ids,true,'2026-01-31'),2);
 assert.equal(all(db,'SELECT * FROM Lancamentos WHERE Pago=1').length,2);
 assert.equal(advancedTransactions(db,{ids:[ids[1]],acao:'paymentDate',pagamento:'2099-01-31'}).count,2);
 assert.ok(transactions(db,'2026-01').every(l=>l.Pago===0));
 assert.equal(deleteTransaction(db,ids[1]),2);assert.equal(all(db,'SELECT * FROM Lancamentos').length,0);
});
test('edição de transferência preserva vínculo e espelhamento',t=>{
 const {db,a,b,base}=fixture(t);const ids=createTransaction(db,{...base,tipo:3,destino:b});
 updateTransaction(db,ids[0],{...base,tipo:3,destino:b,valor:'12.34'});
 const r=all(db,'SELECT * FROM Lancamentos ORDER BY LancamentoId');assert.equal(Number(r[0].Valor),12.34);assert.equal(Number(r[1].Valor),12.34);assert.equal(r[0].ContaId,a);assert.equal(r[1].ContaId,b);assert.equal(r[0].LancamentoVinculadoId,r[1].LancamentoId);
});
test('competência contábil separada da competência de exibição',t=>{
 const {db,base}=fixture(t);createTransaction(db,{...base,exibicao:'2026-02'});assert.equal(transactions(db,'2026-01').length,1);assert.equal(transactions(db,'2026-01',true).length,0);assert.equal(transactions(db,'2026-02',true).length,1);
});
test('valida subcategoria, destino e arredondamento e mantém atomicidade',t=>{
 const {db,a,c,base}=fixture(t);
 const another=saveCategory(db,{nome:'Outra'});const sub=saveSubcategory(db,{nome:'Sub',categoria:another});
 assert.throws(()=>createTransaction(db,{...base,subcategoria:sub}));assert.throws(()=>createTransaction(db,{...base,tipo:3,destino:a}));assert.throws(()=>moneyCents('10.001'));assert.equal(all(db,'SELECT * FROM Lancamentos').length,0);
});
test('cópia consistente do SQLite não substitui arquivo existente',async t=>{
 const {db,base,dir}=fixture(t);createTransaction(db,base);const dest=join(dir,'copied.db');await copyDatabase(join(dir,'f.db'),dest);const second=openDb(dest);try{assert.equal(all(second,'SELECT * FROM Lancamentos').length,1);await assert.rejects(copyDatabase(join(dir,'f.db'),dest));}finally{second.close();}
});
test('competência é mês/ano; pagamento futuro e lançamento automático independentes',t=>{
 const {db,base}=fixture(t);
 const [id]=createTransaction(db,{...base,competencia:'2027-01',pagamento:'2027-01-13',pago:false});
 const l=one(db,'SELECT * FROM Lancamentos WHERE LancamentoId=?',id);
 assert.equal(l.DataCompetencia,'2027-01-01');assert.equal(l.Mes,1);assert.equal(l.Ano,2027);
 assert.equal(l.DataPagamento,'2027-01-13');assert.equal(l.DataLancamento.slice(0,10),localDate());
 assert.equal(effectivePaid(l,'2026-12-22'),false);assert.equal(effectivePaid(l,'2027-01-13'),true);
 const [id2]=createTransaction(db,{...base,competencia:'',pagamento:''});const d=one(db,'SELECT * FROM Lancamentos WHERE LancamentoId=?',id2);
 assert.equal(d.DataPagamento,localDate());assert.equal(d.DataCompetencia,localDate().slice(0,7)+'-01');assert.equal(d.Pago,1);
 const manual=createTransaction(db,{...base,competencia:'2026-12',pagamento:'2027-01-13'});
 assert.equal(one(db,'SELECT Mes FROM Lancamentos WHERE LancamentoId=?',manual[0]).Mes,12);
});
test('parcelamento conserva vencimento, competência mensal e arredondamento',t=>{
 const {db,base}=fixture(t);createTransaction(db,{...base,valor:'100',competencia:'2027-01',pagamento:'2027-01-31',parcelas:3});
 const r=all(db,'SELECT * FROM Lancamentos ORDER BY NumeroParcela');
 assert.deepEqual(r.map(x=>x.DataCompetencia),['2027-01-01','2027-02-01','2027-03-01']);
 assert.deepEqual(r.map(x=>x.DataPagamento),['2027-01-31','2027-02-28','2027-03-31']);
 assert.equal(r.reduce((a,x)=>a+Number(Math.round(x.Valor*100)),0),10000);
});
test('recorrência mensal e anual usam competência/vencimento separados e são idempotentes',t=>{
 const {db,base,b}=fixture(t);
 const [id]=createTransaction(db,{...base,descricao:'Luz mensal',competencia:'2026-12',pagamento:'2026-12-31'});
 const rec=createRecurrence(db,id,{descricao:'Luz mensal',valor:'150.00',frequencia:3,dia:31,ativo:true});
 const [id2]=createTransaction(db,{...base,tipo:3,destino:b,descricao:'Anual',competencia:'2026-02',pagamento:'2026-02-28'});
 createRecurrence(db,id2,{descricao:'Anual',valor:'100.00',frequencia:4,dia:31,mes:2,ativo:true});
 const g=generateRecurrences(db,['2026-12','2027-01','2027-02']);assert.equal(g.generated,3);assert.equal(g.entries,4);assert.equal(g.warnings.length,0);
 const jan=one(db,"SELECT * FROM Lancamentos WHERE Descricao='Luz mensal' AND Ano=2027 AND Mes=1");assert.equal(jan.DataCompetencia,'2027-01-01');assert.equal(jan.DataPagamento,'2027-01-31');
 const feb=one(db,"SELECT * FROM Lancamentos WHERE Descricao='Luz mensal' AND Ano=2027 AND Mes=2");assert.equal(feb.DataPagamento,'2027-02-28');
 const second=generateRecurrences(db,['2026-12','2027-01','2027-02']);assert.equal(second.generated,0);
 updateRecurrence(db,rec,{descricao:'Luz mensal',valor:'200',frequencia:3,dia:13,ativo:true});generateRecurrences(db,['2027-03']);assert.equal(one(db,"SELECT Valor FROM Lancamentos WHERE Descricao='Luz mensal' AND Mes=3").Valor,200);assert.equal(jan.Valor,150);
 setRecurrenceActive(db,rec,false);assert.equal(generateRecurrences(db,['2027-04']).generated,0);
 assert.equal(listRecurrences(db).length,2);assert.equal(recurrenceAuto(db),false);setRecurrenceAuto(db,true);assert.equal(recurrenceAuto(db),true);
});
test('recorrência não duplica lançamento semelhante conflitante',t=>{
 const {db,base}=fixture(t);const [id]=createTransaction(db,{...base,descricao:'Internet',competencia:'2026-12',pagamento:'2026-12-10'});
 createRecurrence(db,id,{descricao:'Internet',valor:'100',frequencia:3,dia:10,ativo:true});
 createTransaction(db,{...base,descricao:'Internet',valor:'120',competencia:'2027-01',pagamento:'2027-01-10'});
 const r=generateRecurrences(db,['2027-01']);assert.equal(r.generated,0);assert.equal(r.warnings.length,1);assert.equal(transactions(db,'2027-01').length,1);
});
test('seleção expandida do parcelamento, alteração de competência e exclusão confirmada',t=>{
 const {db,base}=fixture(t);const ids=createTransaction(db,{...base,valor:'300',competencia:'2099-01',pagamento:'2099-01-13',parcelas:3});
 const preview=selectionPreview(db,[ids[1]],'remaining');assert.equal(preview.logicalCount,2);assert.equal(preview.total,20000);
 advancedTransactions(db,{ids:[ids[1]],scope:'remaining',acao:'shift',campo:'exibicao',meses:1,expectedCount:2});
 assert.equal(one(db,'SELECT MesExibicao FROM Lancamentos WHERE LancamentoId=?',ids[1]).MesExibicao,3);
 assert.equal(one(db,'SELECT DataPagamento FROM Lancamentos WHERE LancamentoId=?',ids[1]).DataPagamento,'2099-02-13');
 advancedTransactions(db,{ids:[ids[1]],scope:'remaining',acao:'amount',valor:'77.77'});
 assert.equal(one(db,'SELECT Valor FROM Lancamentos WHERE LancamentoId=?',ids[2]).Valor,77.77);
 assert.throws(()=>advancedTransactions(db,{ids:[ids[0]],scope:'group',acao:'delete',expectedCount:4}));
 advancedTransactions(db,{ids:[ids[0]],scope:'group',acao:'delete',expectedCount:3});
 assert.equal(all(db,'SELECT * FROM Lancamentos').length,0);
});
test('conversão preserva ID, cria e remove par de transferência atomicamente',t=>{
 const {db,base,b}=fixture(t);const [id]=createTransaction(db,base);
 advancedTransactions(db,{ids:[id],acao:'convert',tipo:3,destino:b});
 let r=all(db,'SELECT * FROM Lancamentos ORDER BY LancamentoId');assert.equal(r.length,2);assert.equal(r[0].LancamentoId,id);assert.equal(r[0].LancamentoVinculadoId,r[1].LancamentoId);
 advancedTransactions(db,{ids:[r[1].LancamentoId],acao:'convert',tipo:1});
 r=all(db,'SELECT * FROM Lancamentos');assert.equal(r.length,1);assert.equal(r[0].LancamentoId,id);assert.equal(r[0].TipoTransacao,1);assert.equal(r[0].ContaDestinoId,null);
});
test('unificação compatível mantém soma, e duplicação não duplica vínculos',t=>{
 const {db,base}=fixture(t);const [id]=createTransaction(db,{...base,valor:'12.34'});const [id2]=createTransaction(db,{...base,valor:'5.66'});
 advancedTransactions(db,{ids:[id,id2],acao:'unify',descricao:'Unificado'});assert.equal(all(db,'SELECT * FROM Lancamentos').length,1);assert.equal(one(db,'SELECT Valor FROM Lancamentos').Valor,18);
 advancedTransactions(db,{ids:[id],acao:'duplicate',meses:1});assert.equal(transactions(db,'2026-02').length,1);assert.equal(one(db,'SELECT DataPagamento FROM Lancamentos WHERE Mes=2').DataPagamento,'2026-02-28');
});
test('vínculo de recorrência impede exclusão da origem e alterações indevidas',t=>{
 const {db,base}=fixture(t);const [id]=createTransaction(db,base);createRecurrence(db,id,{descricao:'Teste',valor:'100',frequencia:3,dia:1,ativo:true});
 assert.throws(()=>advancedTransactions(db,{ids:[id],acao:'delete'}));assert.throws(()=>advancedTransactions(db,{ids:[id],acao:'shift',campo:'contabil',meses:1}));assert.equal(all(db,'SELECT * FROM Lancamentos').length,1);
});

test('antecipação de 7 das 12 parcelas de agosto/2026 a julho/2027: prévia e aplicação atômica com desconto',t=>{
 const {db,base}=fixture(t);
 const ids=createTransaction(db,{...base,descricao:'Compra teste',valor:'1200.00',competencia:'2026-08',pagamento:'2026-08-13',parcelas:12});
 const original=all(db,'SELECT * FROM Lancamentos ORDER BY NumeroParcela');assert.equal(original.length,12);
 const body={ids:[ids[5]],scope:'remaining',patch:{competencia:'2026-12',pagamento:'2026-12-22',valor:'650.01',modoValor:'total'}};
 const preview=bulkEditPreview(db,body);assert.equal(preview.logicalCount,7);assert.equal(preview.beforeTotal,70000);assert.equal(preview.afterTotal,65001);assert.equal(preview.difference,-4999);
 assert.deepEqual(all(db,'SELECT * FROM Lancamentos ORDER BY NumeroParcela'),original,'preview never writes');
 assert.ok(preview.items.every(i=>i.after.competencia==='2026-12'&&i.after.pagamento==='2026-12-22'));
 const applied=bulkEditApply(db,{...body,fingerprint:preview.fingerprint});assert.equal(applied.count,7);
 const result=all(db,'SELECT * FROM Lancamentos ORDER BY NumeroParcela');
 assert.deepEqual(result.slice(0,5),original.slice(0,5));assert.equal(result.slice(5).reduce((n,l)=>n+Math.round(Number(l.Valor)*100),0),65001);
 assert.deepEqual(result.slice(5).map(l=>l.NumeroParcela),[6,7,8,9,10,11,12]);assert.ok(result.slice(5).every(l=>l.Ano===2026&&l.Mes===12&&l.DataPagamento==='2026-12-22'));
 assert.equal(new Set(result.map(l=>l.GrupoParcelamentoId)).size,1);
 assert.throws(()=>bulkEditApply(db,{...body,fingerprint:preview.fingerprint}),/prévia/);
});
test('alteração simultânea de vários campos respeita IDs exatos entre meses, categoria, subcategoria e valor',t=>{
 const {db,base,b,c}=fixture(t);const sub=saveSubcategory(db,{nome:'Sub',categoria:c}),cat=saveCategory(db,{nome:'Outra'});
 const ids=createTransaction(db,{...base,valor:'300',competencia:'2027-01',pagamento:'2027-01-13',parcelas:3,subcategoria:sub});
 const payload={ids:[ids[0],ids[2]],scope:'selected',patch:{conta:b,categoria:cat,descricao:'Compra atualizada',valor:'88.88',competencia:'2026-12'}};
 const p=bulkEditPreview(db,payload);assert.equal(p.items.length,2);assert.ok(p.items.every(x=>x.after.subcategoria===''));
 bulkEditApply(db,{...payload,fingerprint:p.fingerprint});
 assert.deepEqual(all(db,'SELECT ContaId,CategoriaId,SubCategoriaId,Mes,Ano FROM Lancamentos ORDER BY NumeroParcela').map(x=>[x.ContaId,x.CategoriaId,x.SubCategoriaId,x.Mes,x.Ano]),[[b,cat,null,12,2026],[base.conta,c,sub,2,2027],[b,cat,null,12,2026]]);
});
test('prévia inválida após mudança concorrente e operação com subcategoria incompatível nunca altera banco',t=>{
 const {db,base}=fixture(t);const [id]=createTransaction(db,base);
 const body={ids:[id],patch:{competencia:'2027-01',descricao:'Nova'}};const p=bulkEditPreview(db,body);updateTransaction(db,id,{...base,descricao:'Outra'});
 assert.throws(()=>bulkEditApply(db,{...body,fingerprint:p.fingerprint}),/prévia/);
 const cat=saveCategory(db,{nome:'C2'}),sub=saveSubcategory(db,{nome:'S2',categoria:cat});
 assert.throws(()=>bulkEditPreview(db,{ids:[id],patch:{subcategoria:sub}}),/subcategoria/);
 assert.equal(one(db,'SELECT Descricao FROM Lancamentos WHERE LancamentoId=?',id).Descricao,'Outra');
});
test('edição da transferência trata duas pontas e conta de destino; total lógico não dobra',t=>{
 const {db,base,a,b}=fixture(t);const third=saveAccount(db,{nome:'C',tipo:1,saldoInicial:'0'});
 const ids=createTransaction(db,{...base,tipo:3,conta:a,destino:b,valor:'10.00'});
 const payload={ids,patch:{conta:third,destino:a,valor:'12.34',pagamento:'2027-04-20',competencia:'2027-04'}};
 const p=bulkEditPreview(db,payload);assert.equal(p.count,2);assert.equal(p.logicalCount,1);assert.equal(p.beforeTotal,1000);assert.equal(p.afterTotal,1234);
 bulkEditApply(db,{...payload,fingerprint:p.fingerprint});
 const r=all(db,'SELECT * FROM Lancamentos ORDER BY LancamentoId');assert.equal(r[0].ContaId,third);assert.equal(r[1].ContaDestinoId,third);assert.equal(r[0].ContaDestinoId,a);assert.equal(r[1].ContaId,a);assert.equal(r[0].Valor,12.34);assert.equal(r[1].Valor,12.34);assert.equal(r[0].LancamentoVinculadoId,r[1].LancamentoId);
});
test('orçamento mensal usa pagamento, filtra conta e subcategoria e inclui programados',t=>{
 const {db,base,c,a,b}=fixture(t);const sub=saveSubcategory(db,{nome:'Mercado',categoria:c});
 createTransaction(db,{...base,subcategoria:sub,valor:'50.50',competencia:'2099-01',pagamento:'2099-02-05'});
 createTransaction(db,{...base,subcategoria:sub,valor:'100',conta:b,competencia:'2099-02',pagamento:'2099-02-05'});
 createTransaction(db,{...base,valor:'150',competencia:'2099-02',pagamento:'2099-02-05'});
 const id=saveBudget(db,{nome:'Mercado',valor:'100',tipo:3,inicio:'2099-01-01',contas:[a],categorias:[{categoria:c,subcategoria:sub}]});
 const result=listBudgets(db,'2099-02-15').find(x=>x.OrcamentoId===id);assert.equal(result.current.total,5050);assert.equal(result.current.programado,5050);assert.equal(result.remaining,4950);assert.equal(result.history.length,6);
 saveBudget(db,{nome:'Mercado editado',valor:'200',tipo:3,inicio:'2099-01-01',contas:[],categorias:[]},id);assert.equal(listBudgets(db,'2099-02-15')[0].current.total,30050);
 setBudgetActive(db,id,false);assert.equal(listBudgets(db,'2099-02-15')[0].Ativo,0);
});
test('períodos diário, semanal, bimestral, semestral, anual e único seguem calendário',()=>{
 assert.deepEqual(budgetPeriod({TipoPeriodo:2},'2026-12-20'),{inicio:'2026-12-14',fim:'2026-12-20'});
 assert.deepEqual(budgetPeriod({TipoPeriodo:4},'2027-02-01'),{inicio:'2027-01-01',fim:'2027-02-28'});
 assert.deepEqual(budgetPeriod({TipoPeriodo:5},'2027-08-01'),{inicio:'2027-07-01',fim:'2027-12-31'});
 assert.deepEqual(budgetPeriod({TipoPeriodo:6},'2027-08-01',1),{inicio:'2026-01-01',fim:'2026-12-31'});
 assert.deepEqual(budgetPeriod({TipoPeriodo:1},'2027-02-01',1),{inicio:'2027-01-31',fim:'2027-01-31'});
 assert.deepEqual(budgetPeriod({TipoPeriodo:0,DataInicio:'2027-01-15',DataFim:'2027-03-17'},'2027-02-01'),{inicio:'2027-01-15',fim:'2027-03-17'});
});
test('relatório período, comparação e bases de competência/exibição/pagamento sem duplicar transferências',t=>{
 const {db,base,a,b}=fixture(t);
 createTransaction(db,{...base,tipo:1,valor:'1000',competencia:'2026-12',pagamento:'2026-12-10'});
 createTransaction(db,{...base,tipo:2,valor:'150.50',competencia:'2027-01',exibicao:'2026-12',pagamento:'2027-02-13'});
 createTransaction(db,{...base,tipo:3,destino:b,valor:'200',competencia:'2027-01',pagamento:'2027-01-15'});
 const x=financialReport(db,{inicio:'2027-01',fim:'2027-01',base:'competencia'});
 assert.equal(x.summary.despesas,15050);assert.equal(x.summary.transferencias,20000);assert.equal(x.summary.resultado,-15050);assert.equal(x.previous.receitas,100000);assert.equal(x.rows.length,2);
 assert.equal(x.accounts.find(v=>v.id===a).transfOut,20000);assert.equal(x.accounts.find(v=>v.id===b).transfIn,20000);assert.equal(x.accounts.reduce((n,v)=>n+v.net,0),-15050);
 assert.equal(financialReport(db,{inicio:'2026-12',fim:'2026-12',base:'exibicao'}).summary.despesas,15050);
 assert.equal(financialReport(db,{inicio:'2027-02',fim:'2027-02',base:'pagamento'}).summary.despesas,15050);
 assert.equal(financialReport(db,{inicio:'2027-01',fim:'2027-01',base:'competencia',conta:b}).summary.despesas,0);
});

test('forma de pagamento não é pedida nem interpretada; metadado histórico é preservado',t=>{
 const {db,base}=fixture(t);
 const [id]=createTransaction(db,{...base,formaPagamento:'não utilizado'});
 assert.equal(one(db,'SELECT FormaPagamento FROM Lancamentos WHERE LancamentoId=?',id).FormaPagamento,8);
 run(db,'UPDATE Lancamentos SET FormaPagamento=4 WHERE LancamentoId=?',id);
 updateTransaction(db,id,{...base,descricao:'Descrição atualizada'});
 assert.equal(one(db,'SELECT FormaPagamento FROM Lancamentos WHERE LancamentoId=?',id).FormaPagamento,4);
 const bulk={ids:[id],patch:{valor:'120'}};
 bulkEditApply(db,{...bulk,fingerprint:bulkEditPreview(db,bulk).fingerprint});
 assert.equal(one(db,'SELECT FormaPagamento FROM Lancamentos WHERE LancamentoId=?',id).FormaPagamento,4);
 const [id2]=createTransaction(db,base);
 advancedTransactions(db,{ids:[id,id2],acao:'unify'});
 assert.equal(one(db,'SELECT count(*) n FROM Lancamentos').n,1);
 assert.equal(one(db,'SELECT FormaPagamento FROM Lancamentos WHERE LancamentoId=?',id).FormaPagamento,4);
});
test('cartões reconhecem conta de tipo Crédito e nome Visa, sem incluir débito ou alimentação',t=>{
 assert.equal(isCreditAccount({Tipo:'Crédito',NomeConta:'Conta do cartão'}),true);
 assert.equal(isCreditAccount({Tipo:'Cartão de crédito',NomeConta:'C'}),true);
 assert.equal(isCreditAccount({Tipo:'Corrente',NomeConta:'Visa'}),true);
 assert.equal(isCreditAccount({Tipo:'Cartão de débito',NomeConta:'Visa'}),false);
 assert.equal(isCreditAccount({Tipo:'Alimentação',NomeConta:'Cartão refeição'}),false);
 const {db}=fixture(t);
 const creditType=Number(run(db,'INSERT INTO TiposConta(Tipo) VALUES (?)','Crédito').lastInsertRowid);
 const id=saveAccount(db,{nome:'Meu cartão',tipo:creditType,saldoInicial:'0'});
 const result=cardStatements(db,{period:'2026-12',months:12});
 assert.deepEqual(result.accounts.map(x=>x.id),[id]);assert.equal(result.accounts[0].months.length,12);
});
test('fatura por conta: parcelas, transferência bancária sem receita duplicada, crédito programado e saldo acumulado',t=>{
 const {db,a,b,base}=fixture(t);
 const card=saveAccount(db,{nome:'Visa',tipo:2,saldoInicial:'-50'});
 const alternate=saveAccount(db,{nome:'Master',tipo:2,saldoInicial:'0'});
 createTransaction(db,{...base,conta:card,valor:'1200',descricao:'Parcelado',competencia:'2026-08',pagamento:'2026-08-01',parcelas:12});
 createTransaction(db,{...base,conta:a,destino:card,tipo:3,valor:'350',competencia:'2026-11',pagamento:'2026-11-01'});
 createTransaction(db,{...base,conta:b,destino:card,tipo:3,valor:'100',competencia:'2026-12',pagamento:'2099-01-01'});
 createTransaction(db,{...base,conta:card,destino:alternate,tipo:3,valor:'20',competencia:'2026-12',pagamento:'2020-01-01'});
 const r=cardStatements(db,{period:'2026-12',months:6,base:'competencia'});
 const v=r.accounts.find(a=>a.id===card)!;const m=v.months[0];
 assert.equal(v.openingProjected,-10000); // -50 -400 +350
 assert.equal(m.despesas,10000);assert.equal(m.parcelados,10000);
 assert.equal(m.creditosProgramados,10000);assert.equal(m.creditosEfetivos,0);
 assert.equal(m.transferenciasSaida,2000);assert.equal(m.saldoProjetado,-12000);
 assert.equal(m.items.length,3);
 assert.equal(v.futureExpenses,70000);assert.equal(v.futureInstallments,70000);assert.equal(v.futureBeyondRange,20000);
 assert.equal(r.accounts.find(a=>a.id===alternate)!.months[0].creditosEfetivos,2000);
 assert.equal(dashboard(db,'2026-12').receitas,0);
 assert.equal(dashboard(db,'2026-12').despesas,10000);
});
test('faturas respeitam competência de exibição e são recalculadas após antecipação em lote',t=>{
 const {db,base}=fixture(t);
 const card=saveAccount(db,{nome:'Visa',tipo:2,saldoInicial:'0'});
 const ids=createTransaction(db,{...base,conta:card,competencia:'2027-01',exibicao:'2027-02',pagamento:'2027-01-13',valor:'300',parcelas:3});
 let r=cardStatements(db,{period:'2027-01',months:3,base:'exibicao'}).accounts[0];
 assert.deepEqual(r.months.map(x=>x.despesas),[0,10000,10000]);
 assert.deepEqual(cardStatements(db,{period:'2027-01',months:3,base:'competencia'}).accounts[0].months.map(x=>x.despesas),[10000,10000,10000]);
 const bulk={ids,patch:{competencia:'2026-12',exibicao:null,pagamento:'2026-12-23',valor:'280.01',modoValor:'total'}};
 bulkEditApply(db,{...bulk,fingerprint:bulkEditPreview(db,bulk).fingerprint});
 r=cardStatements(db,{period:'2026-12',months:3,base:'exibicao'}).accounts[0];
 assert.deepEqual(r.months.map(x=>x.despesas),[28001,0,0]);assert.equal(r.futureInstallments,0);
 assert.throws(()=>cardStatements(db,{period:'2026-12',months:37}));
});

test('mesclar categorias: preserva IDs, valores, parcelas, transferências, recorrências, sugestões e orçamentos',t=>{
 const {db,a,b,c,base}=fixture(t);
 const target=saveCategory(db,{nome:'Destino'}),s1=saveSubcategory(db,{nome:'Mercado',categoria:c}),s2=saveSubcategory(db,{nome:'Mercado',categoria:target});
 const [id]=createTransaction(db,{...base,subcategoria:s1,descricao:'Recorrente'});
 const rec=createRecurrence(db,id,{descricao:'Recorrente',valor:'100',frequencia:3,dia:10,ativo:true});
 const ids=createTransaction(db,{...base,subcategoria:s1,descricao:'Parcelado',parcelas:3,valor:'90'});
 const pair=createTransaction(db,{...base,subcategoria:s1,tipo:3,destino:b,valor:'50'});
 const budget=saveBudget(db,{nome:'Orçamento',tipo:3,valor:'500',contas:[],categorias:[{categoria:c},{categoria:target},{categoria:c,subcategoria:s1},{categoria:target,subcategoria:s2}]});
 const before=all(db,'SELECT LancamentoId,Valor,GrupoParcelamentoId,LancamentoVinculadoId FROM Lancamentos ORDER BY LancamentoId');
 const totals=accountBalances(db).map(x=>x.saldo);
 const payload={kind:'category',sources:[c],target,nome:'Categoria consolidada'};
 const p=classificationPreview(db,payload);assert.equal(p.counts.Lancamentos,6);assert.equal(p.counts.Recorrentes,1);assert.equal(p.subcategoriesMoved,1);assert.equal(p.duplicateNames,1);assert.equal(p.budgetsAffected,1);
 assert.equal(one(db,'SELECT CategoriaId FROM SubCategorias WHERE SubCategoriaId=?',s1).CategoriaId,c);
 classificationApply(db,{...payload,fingerprint:p.fingerprint});
 assert.equal(one(db,'SELECT CategoriaId FROM Categorias WHERE CategoriaId=?',c),undefined);assert.equal(one(db,'SELECT Nome FROM Categorias WHERE CategoriaId=?',target).Nome,'Categoria consolidada');
 assert.equal(all(db,'SELECT * FROM Lancamentos WHERE CategoriaId=?',target).length,6);
 assert.deepEqual(all(db,'SELECT LancamentoId,Valor,GrupoParcelamentoId,LancamentoVinculadoId FROM Lancamentos ORDER BY LancamentoId'),before);
 assert.deepEqual(accountBalances(db).map(x=>x.saldo),totals);
 assert.equal(one(db,'SELECT CategoriaId FROM Recorrentes WHERE RecorrenteId=?',rec).CategoriaId,target);
 assert.equal(one(db,'SELECT CategoriaId FROM CategoriasAutomaticas WHERE Descricao=?','Recorrente').CategoriaId,target);
 assert.equal(all(db,'SELECT * FROM SubCategorias WHERE CategoriaId=?',target).length,2);
 assert.equal(all(db,'SELECT * FROM OrcamentoCategorias WHERE OrcamentoId=?',budget).length,3);
 assert.equal(all(db,'PRAGMA foreign_key_check').length,0);
});
test('mesclar subcategorias: atualiza vínculos inclusive de obras, orçamento e recorrência, sem excluir lançamentos',t=>{
 const {db,c,base}=fixture(t);
 const s1=saveSubcategory(db,{nome:'Origem',categoria:c}),s2=saveSubcategory(db,{nome:'Destino',categoria:c});
 const [id]=createTransaction(db,{...base,subcategoria:s1,descricao:'Material'});
 createRecurrence(db,id,{descricao:'Material',valor:'100',frequencia:3,dia:1});
 const obra=Number(run(db,"INSERT INTO Obras(Nome,DataInicio) VALUES (?,?)",'Obra','2026-01-01').lastInsertRowid);
 run(db,'INSERT INTO ObraLancamentosAvulsos(ObraId,Data,Descricao,SubCategoriaId,Valor) VALUES (?,?,?,?,?)',obra,'2026-01-02','Compra',s1,'9.00');
 const budget=saveBudget(db,{nome:'Orçamento',tipo:3,valor:'200',contas:[],categorias:[{categoria:c,subcategoria:s1},{categoria:c,subcategoria:s2}]});
 const body={kind:'subcategory',sources:[s1],target:s2,nome:'Unificada'};const p=classificationPreview(db,body);
 assert.equal(p.counts.ObraLancamentosAvulsos,1);classificationApply(db,{...body,fingerprint:p.fingerprint});
 assert.equal(one(db,'SELECT * FROM SubCategorias WHERE SubCategoriaId=?',s1),undefined);
 assert.equal(one(db,'SELECT SubCategoriaId FROM Lancamentos WHERE LancamentoId=?',id).SubCategoriaId,s2);
 for(const table of ['CategoriasAutomaticas','Recorrentes','ObraLancamentosAvulsos'])assert.equal(one(db,'SELECT SubCategoriaId FROM '+table).SubCategoriaId,s2);
 assert.equal(all(db,'SELECT * FROM OrcamentoCategorias WHERE OrcamentoId=?',budget).length,1);
 assert.equal(all(db,'PRAGMA foreign_key_check').length,0);
});
test('movimentação de subcategoria conserva ID e reconecta categoria nos vínculos diretos; alerta orçamentos amplos',t=>{
 const {db,c,base}=fixture(t);
 const target=saveCategory(db,{nome:'Destino'}),sub=saveSubcategory(db,{nome:'Mover',categoria:c});
 const [id]=createTransaction(db,{...base,subcategoria:sub});
 createRecurrence(db,id,{descricao:'Teste',valor:'100',frequencia:3,dia:1});
 saveBudget(db,{nome:'Amplo',tipo:3,valor:'1000',contas:[],categorias:[{categoria:c}]});
 saveBudget(db,{nome:'Específico',tipo:3,valor:'1000',contas:[],categorias:[{categoria:c,subcategoria:sub}]});
 const b={kind:'move',sources:[sub],target};const p=classificationPreview(db,b);assert.equal(p.budgetsAffected,2);
 classificationApply(db,{...b,fingerprint:p.fingerprint});assert.equal(one(db,'SELECT CategoriaId FROM SubCategorias WHERE SubCategoriaId=?',sub).CategoriaId,target);
 for(const table of ['Lancamentos','CategoriasAutomaticas','Recorrentes','OrcamentoCategorias'])assert.equal(one(db,'SELECT CategoriaId FROM '+table+' WHERE SubCategoriaId=?',sub).CategoriaId,target);
 assert.equal(all(db,'PRAGMA foreign_key_check').length,0);
});
test('prévia de mesclagem invalidada por alteração concorrente e bloqueio de integração desconhecida',t=>{
 const {db,c,base}=fixture(t);
 const target=saveCategory(db,{nome:'Outra'});const body={kind:'category',sources:[c],target};
 const p=classificationPreview(db,body);createTransaction(db,base);
 assert.throws(()=>classificationApply(db,{...body,fingerprint:p.fingerprint}),/mudaram/);
 assert.equal(one(db,'SELECT count(*) n FROM Lancamentos WHERE CategoriaId=?',c).n,1);
 db.exec('CREATE TABLE IntegracaoNova(Id INTEGER PRIMARY KEY,CategoriaId INTEGER REFERENCES Categorias(CategoriaId) ON DELETE CASCADE)');
 assert.throws(()=>classificationPreview(db,body),/não reconhecida/);
 assert.ok(one(db,'SELECT * FROM Categorias WHERE CategoriaId=?',c));
});
test('tipos de conta editáveis sem perder vínculos, ordenação completa validada atomicamente',t=>{
 const {db,a,b}=fixture(t);
 const id=saveAccountType(db,{nome:'Crédito pessoal'});
 saveAccountType(db,{nome:'Cartão corporativo'},id);
 assert.equal(one(db,'SELECT Tipo FROM TiposConta WHERE TipoId=?',id).Tipo,'Cartão corporativo');
 assert.throws(()=>saveAccountType(db,{nome:'poupança'}));
 assert.equal(reorderAccounts(db,[b,a]),2);
 assert.deepEqual(accountBalances(db).map(x=>x.ContaId),[b,a]);
 assert.throws(()=>reorderAccounts(db,[a,a]));assert.deepEqual(accountBalances(db).map(x=>x.ContaId),[b,a]);
});
test('painel calcula 12 competências e categorias identificáveis sem duplicar transferências',t=>{
 const {db,c,b,base}=fixture(t);
 createTransaction(db,{...base,competencia:'2026-01',valor:'10'});
 createTransaction(db,{...base,competencia:'2026-12',valor:'20'});
 createTransaction(db,{...base,competencia:'2026-12',tipo:3,destino:b,valor:'100'});
 const d=dashboard(db,'2026-12');
 assert.equal(d.trend.length,12);assert.equal(d.trend[0].period,'2026-01');assert.equal(d.trend[0].despesas,1000);assert.equal(d.trend[11].despesas,2000);assert.equal(d.categories[0].id,c);assert.equal(d.despesas,2000);
});

test('relatório hierárquico: cada categoria soma exatamente seus filhos, inclusive sem subcategoria e nomes repetidos',t=>{
 const {db,a,b,c,base}=fixture(t);
 const cat2=saveCategory(db,{nome:'Outra categoria',cor:'#123456'});
 const sub1=saveSubcategory(db,{nome:'Lanches',categoria:c}),sub2=saveSubcategory(db,{nome:'Supermercado',categoria:c}),sub3=saveSubcategory(db,{nome:'Lanches',categoria:cat2});
 const sub4=saveSubcategory(db,{nome:'Lanches',categoria:c}); // IDs distintos com o mesmo nome
 const add=(body:any)=>createTransaction(db,{...base,competencia:'2026-12',pagamento:'2026-12-23',sugerir:false,...body});
 add({categoria:c,subcategoria:sub1,valor:'150.23'});
 add({categoria:c,subcategoria:sub1,tipo:1,valor:'30.12'});
 add({categoria:c,subcategoria:sub2,valor:'200.37'});
 add({categoria:c,subcategoria:sub4,valor:'4.01'});
 add({categoria:c,valor:'10.05'});
 add({categoria:cat2,subcategoria:sub3,valor:'70.26',conta:b});
 add({categoria:cat2,tipo:1,valor:'500.00',conta:b});
 add({categoria:c,subcategoria:sub2,tipo:3,destino:b,valor:'900.00'});
 const r=financialReport(db,{inicio:'2026-12',fim:'2026-12'});
 assert.equal(r.categoryTree.length,2);
 const g=r.categoryTree.find(x=>x.id===c)!;
 assert.equal(g.children.length,4);
 assert.equal(g.children.filter(x=>x.name==='Lanches').length,2);
 assert.equal(g.children.find(x=>x.id===sub1).receitas,3012);
 assert.equal(g.children.find(x=>x.id===sub1).despesas,15023);
 assert.equal(g.children.find(x=>x.id===null).despesas,1005);
 assert.equal(g.despesas,36466);assert.equal(g.receitas,3012);assert.equal(g.resultado,-33454);
 for(const parent of r.categoryTree){
  for(const key of ['receitas','despesas','resultado','count'])assert.equal(parent[key],parent.children.reduce((n,x)=>n+x[key],0));
  assert.ok(parent.children.every(x=>x.categoryId===parent.id));
 }
 for(const key of ['receitas','despesas','resultado'])assert.equal(r.summary[key],r.categoryTree.reduce((s,x)=>s+x[key],0));
 assert.equal(r.summary.transferencias,90000);
 assert.equal(r.categoryTree.reduce((n,x)=>n+x.count,0),7);
});
test('árvore respeita filtros de conta e bases de datas, inclusive período sem lançamentos',t=>{
 const {db,a,b,c,base}=fixture(t),sub=saveSubcategory(db,{nome:'Lanches',categoria:c});
 createTransaction(db,{...base,conta:a,subcategoria:sub,valor:'10.03',competencia:'2026-12',exibicao:'2027-01',pagamento:'2027-02-13'});
 createTransaction(db,{...base,conta:b,subcategoria:sub,valor:'20.05',competencia:'2026-12',exibicao:'2027-01',pagamento:'2027-02-15'});
 for(const [period,basis] of [['2026-12','competencia'],['2027-01','exibicao'],['2027-02','pagamento']]){
  const r=financialReport(db,{inicio:period,fim:period,base:basis,conta:a});
  assert.equal(r.categoryTree.length,1);assert.equal(r.categoryTree[0].despesas,1003);assert.equal(r.categoryTree[0].children[0].id,sub);
  assert.equal(r.categoryTree[0].children[0].count,1);
 }
 const empty=financialReport(db,{inicio:'2028-01',fim:'2028-02',base:'competencia'});assert.deepEqual(empty.categoryTree,[]);assert.equal(empty.summary.resultado,0);
});
