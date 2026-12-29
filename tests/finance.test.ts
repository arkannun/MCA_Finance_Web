import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {openDb,saveAccount,saveCategory,createTransaction,transactions,dashboard,accountBalances,markPaid,deleteTransaction,updateTransaction,all,saveSubcategory,moneyCents,copyDatabase,advancedTransactions,localDate,effectivePaid,createRecurrence,listRecurrences,updateRecurrence,setRecurrenceActive,generateRecurrences,selectionPreview,recurrenceAuto,setRecurrenceAuto,one,bulkEditPreview,bulkEditApply,budgetPeriod,listBudgets,saveBudget,setBudgetActive,financialReport,cardStatements,saveCardCycle,cardCycleDates,cardPurchasePeriod,createCardPurchase,closeCardInvoice,reopenCardInvoice,registerCardPayment,moveCardPayment,changeCardPaymentDate,cardAdvancePreview,cardAdvanceApply,isCreditAccount,run,classificationPreview,classificationApply,saveAccountType,reorderAccounts} from '../src/db.ts';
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
 assert.throws(()=>saveSubcategory(db,{nome:'Mover',categoria:target},sub),/prévia/);
 saveSubcategory(db,{nome:'Movido e renomeado',categoria:target,moveFingerprint:p.fingerprint},sub);
 assert.equal(one(db,'SELECT CategoriaId FROM SubCategorias WHERE SubCategoriaId=?',sub).CategoriaId,target);
 assert.equal(one(db,'SELECT Nome FROM SubCategorias WHERE SubCategoriaId=?',sub).Nome,'Movido e renomeado');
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

const cardMonth=(period:string,offset:number)=>new Date(Date.UTC(Number(period.slice(0,4)),Number(period.slice(5,7))-1+offset,1)).toISOString().slice(0,7);
const cardView=(db:any,id:number,period:string,count=1)=>cardStatements(db,{period,months:count,base:'exibicao'}).accounts.find(x=>x.id===id)!;
test('ciclo: dia de corte pertence à próxima fatura, mudança de ano, fechamento anterior ou no próprio mês e fevereiro',t=>{
 const {db,base}=fixture(t),card=saveAccount(db,{nome:'Visa ciclo',tipo:2,saldoInicial:'0'});
 assert.throws(()=>saveCardCycle(db,card,{cutoff:5,due:5}),/distintos/);
 const c=saveCardCycle(db,card,{cutoff:25,due:5});
 assert.deepEqual(cardCycleDates(c,'2027-01'),{start:'2026-11-25',closing:'2026-12-25',due:'2027-01-05'});
 assert.equal(cardPurchasePeriod(c,'2026-12-24'),'2027-01');assert.equal(cardPurchasePeriod(c,'2026-12-25'),'2027-02');assert.equal(cardPurchasePeriod(c,'2026-12-26'),'2027-02');
 const nubank=saveCardCycle(db,card,{cutoff:2,due:12});
 assert.equal(cardPurchasePeriod(nubank,'2026-12-01'),'2026-12');
 assert.equal(cardPurchasePeriod(nubank,'2026-12-02'),'2027-01');
 assert.equal(cardPurchasePeriod(nubank,'2026-12-29'),'2027-01');
 assert.equal(cardPurchasePeriod(nubank,'2027-01-01'),'2027-01');
 assert.equal(cardCycleDates(nubank,'2027-01').start,'2026-12-02');
 const short=saveCardCycle(db,card,{cutoff:31,due:10});
 assert.equal(cardPurchasePeriod(short,'2025-02-27'),'2025-03');
 assert.equal(cardPurchasePeriod(short,'2025-02-28'),'2025-04');
 assert.equal(cardPurchasePeriod(short,'2024-02-29'),'2024-04');
 const same=saveCardCycle(db,card,{cutoff:5,due:31});
 assert.equal(cardPurchasePeriod(same,'2024-01-06'),'2024-02');assert.equal(cardCycleDates(same,'2024-02').due,'2024-02-29');
 assert.equal(cardCycleDates(same,'2025-02').due,'2025-02-28');
 const created=createCardPurchase(db,card,{...base,compra:'2024-01-06',valor:'100.01',parcelas:3,sugerir:false});
 assert.equal(created.first,'2024-02');const purchases=all(db,'SELECT * FROM Lancamentos WHERE ContaId=? ORDER BY NumeroParcela',card);
 assert.deepEqual(purchases.map(l=>l.DataPagamento),['2024-02-29','2024-03-31','2024-04-30']);
 assert.equal(purchases.reduce((n,l)=>n+Math.round(l.Valor*100),0),10001);
 assert.equal(cardView(db,card,'2024-02').months[0].items[0].compra,'2024-01-06');
 const before=all(db,'SELECT * FROM Lancamentos');saveCardCycle(db,card,{cutoff:12,due:22});assert.deepEqual(all(db,'SELECT * FROM Lancamentos'),before);
});
test('fatura antecipada: pagar mês futuro hoje não desloca compra, não duplica despesa e mantém o crédito na fatura escolhida',t=>{
 const {db,a,c,base}=fixture(t),card=saveAccount(db,{nome:'Visa antecipada',tipo:2,saldoInicial:'0'}),today=localDate(),now=today.slice(0,7),future=cardMonth(now,1);
 const [expense]=createTransaction(db,{...base,conta:card,competencia:future,pagamento:future+'-15',valor:'600'});
 const itemBefore=one(db,'SELECT * FROM Lancamentos WHERE LancamentoId=?',expense);
 const v=cardView(db,card,future).months[0].invoice;assert.equal(v.total,60000);assert.equal(v.remaining,60000);
 const b={period:future,revision:v.revision,conta:a,categoria:c,valor:'600',pagamento:today};
 const payment=registerCardPayment(db,card,b);assert.equal(payment.ids.length,2);
 assert.throws(()=>registerCardPayment(db,card,b),/mudou/);assert.deepEqual(one(db,'SELECT * FROM Lancamentos WHERE LancamentoId=?',expense),itemBefore);
 const view=cardView(db,card,now,2);assert.equal(view.months[0].invoice.paid,0);assert.equal(view.months[1].invoice.paid,60000);assert.equal(view.months[1].invoice.remaining,0);assert.equal(view.months[1].invoice.paymentState,'paid');assert.equal(view.months[1].despesas,60000);
 assert.equal(accountBalances(db).find(x=>x.ContaId===a).saldo,40000);
 const cash=financialReport(db,{inicio:now,fim:now,base:'pagamento'});assert.equal(cash.summary.despesas,0);assert.equal(cash.summary.transferencias,60000);assert.equal(cash.summary.receitas,0);
 const report=financialReport(db,{inicio:future,fim:future,base:'competencia'});assert.equal(report.summary.despesas,60000);assert.equal(report.summary.receitas,0);assert.equal(report.summary.transferencias,60000);assert.equal(report.categoryTree[0].despesas,60000);
 assert.equal(dashboard(db,future).despesas,60000);assert.equal(dashboard(db,future).receitas,0);
});
test('fatura: fechamento conciliado, pagamento parcial, programado, excedente confirmado, reabertura e divergência',t=>{
 const {db,a,c,base}=fixture(t),card=saveAccount(db,{nome:'Visa fechamento',tipo:2,saldoInicial:'0'}),today=localDate(),now=today.slice(0,7);
 const f=()=>cardView(db,card,now).months[0].invoice;
 createTransaction(db,{...base,conta:card,competencia:now,pagamento:today,valor:'900'});
 createTransaction(db,{...base,tipo:1,conta:card,competencia:now,pagamento:today,valor:'100',descricao:'Estorno'});
 const p=registerCardPayment(db,card,{period:now,revision:f().revision,conta:a,categoria:c,valor:'200',pagamento:today});
 assert.equal(f().total,80000);assert.equal(f().remaining,60000);
 closeCardInvoice(db,card,{period:now,revision:f().revision,closedOn:today,due:today,mode:'remaining',reported:'600'});
 assert.equal(f().closeState,'closed');assert.equal(f().difference,0);
 registerCardPayment(db,card,{period:now,revision:f().revision,conta:a,categoria:c,valor:'300',pagamento:cardMonth(now,1)+'-01'});
 assert.equal(f().paid,20000);assert.equal(f().scheduled,30000);assert.equal(f().remaining,60000);assert.equal(f().projected,30000);assert.equal(f().closeState,'closed');
 assert.throws(()=>registerCardPayment(db,card,{period:now,revision:f().revision,conta:a,categoria:c,valor:'400',pagamento:today}),/supera/);
 registerCardPayment(db,card,{period:now,revision:f().revision,conta:a,categoria:c,valor:'650',pagamento:today,allowCredit:true});
 assert.equal(f().remaining,0);assert.equal(f().credit,5000);assert.equal(f().projectedCredit,35000);assert.equal(f().closeState,'closed');
 // Altering a payment included in the remaining-balance reconciliation invalidates the snapshot.
 const old=one(db,'SELECT * FROM Lancamentos WHERE LancamentoId=?',p.ids[0]);
 updateTransaction(db,p.ids[0],{...base,tipo:3,conta:a,destino:card,competencia:now,pagamento:today,valor:'199',descricao:old.Descricao});
 assert.equal(f().closeState,'review');assert.equal(f().revised,true);
 reopenCardInvoice(db,card,{period:now,revision:f().revision});assert.equal(f().closure,null);
 closeCardInvoice(db,card,{period:now,revision:f().revision,closedOn:today,due:today,mode:'total',reported:'801'});
 assert.equal(f().difference,100);assert.equal(f().closeState,'review');
});
test('antecipação de 7 parcelas das 12: desconto exato, competências e data de pagamento sincronizadas, relatórios e saldo sem duplicidade',t=>{
 const {db,a,c,base}=fixture(t),card=saveAccount(db,{nome:'Master antecipação',tipo:2,saldoInicial:'0'}),today=localDate(),now=today.slice(0,7),first=cardMonth(now,-4),prior=cardMonth(now,-1),last=cardMonth(now,7);
 const ids=createTransaction(db,{...base,conta:card,competencia:first,pagamento:first+'-15',valor:'1200',parcelas:12});
 createTransaction(db,{...base,tipo:3,conta:a,destino:card,competencia:prior,pagamento:prior+'-15',valor:'400'});
 let view=cardView(db,card,now,12);assert.equal(view.months[0].despesas,10000);assert.equal(view.futureInstallments,70000);
 const request={ids:ids.slice(5),target:now,pagamento:today,total:'650.01'};
 const preview=cardAdvancePreview(db,card,request);assert.equal(preview.beforeTotal,70000);assert.equal(preview.afterTotal,65001);assert.equal(preview.discount,4999);
 const beforeCash=accountBalances(db).find(x=>x.ContaId===a).saldo;
 cardAdvanceApply(db,card,{...request,fingerprint:preview.fingerprint});
 assert.throws(()=>cardAdvanceApply(db,card,{...request,fingerprint:preview.fingerprint}),/parcelas futuras/);
 view=cardView(db,card,now,12);assert.equal(view.futureInstallments,0);assert.equal(view.months[0].despesas,75001);assert.equal(view.months[0].parcelados,75001);assert.equal(view.months.slice(1).reduce((n,m)=>n+m.despesas,0),0);
 assert.equal(view.months[0].invoice.remaining,75001);assert.equal(accountBalances(db).find(x=>x.ContaId===a).saldo,beforeCash);
 const moved=all(db,'SELECT * FROM Lancamentos WHERE LancamentoId IN ('+ids.slice(5).map(()=>'?').join(',')+')',...ids.slice(5));
 assert.equal(moved.reduce((n,l)=>n+Math.round(l.Valor*100),0),65001);assert.ok(moved.every(l=>l.Recorrente===0&&l.Parcelado===1&&l.DataPagamento===today&&l.DataCompetencia===now+'-01'&&l.AnoExibicao==null));
 assert.equal(new Set(moved.map(l=>l.GrupoParcelamentoId)).size,1);
 for(const base of ['competencia','exibicao']){const report=financialReport(db,{inicio:now,fim:last,base});assert.equal(report.summary.despesas,75001);assert.equal(report.monthly[0].despesas,75001);assert.equal(report.monthly.slice(1).reduce((n,x)=>n+x.despesas,0),0);}
 const cashReport=financialReport(db,{inicio:now,fim:last,base:'pagamento'});assert.equal(cashReport.summary.despesas,75001);
 assert.equal(dashboard(db,now,false).despesas,75001);assert.equal(dashboard(db,now,true).despesas,75001);
 registerCardPayment(db,card,{period:now,revision:view.months[0].invoice.revision,conta:a,categoria:c,valor:'750.01',pagamento:today});
 assert.equal(cardView(db,card,now).months[0].invoice.remaining,0);
 assert.equal(accountBalances(db).find(x=>x.ContaId===a).saldo,beforeCash-75001);
 const report=financialReport(db,{inicio:now,fim:now,base:'competencia'});assert.equal(report.summary.despesas,75001);assert.equal(report.summary.transferencias,75001);assert.equal(report.summary.receitas,0);
});
test('antecipação: desconto proporcional de parcelas diferentes, prévia desatualizada e bloqueio de origem paga',t=>{
 const {db,a,c,base}=fixture(t),card=saveAccount(db,{nome:'Visa proporcional',tipo:2,saldoInicial:'0'}),today=localDate(),now=today.slice(0,7),future=cardMonth(now,1);
 const a1=createTransaction(db,{...base,conta:card,competencia:future,pagamento:future+'-15',valor:'200',parcelas:2});
 const a2=createTransaction(db,{...base,conta:card,competencia:future,pagamento:future+'-15',valor:'100',parcelas:2});
 const req={ids:[a1[0],a2[0]],target:now,pagamento:today,total:'120'};
 const p=cardAdvancePreview(db,card,req);assert.deepEqual(p.items.map(x=>x.after.valor),[8000,4000]);
 const orig=cardView(db,card,future).months[0].invoice;
 registerCardPayment(db,card,{period:future,revision:orig.revision,conta:a,categoria:c,valor:'10',pagamento:today});
 assert.throws(()=>cardAdvanceApply(db,card,{...req,fingerprint:p.fingerprint}),/pagamento registrado/);
 assert.equal(cardView(db,card,future).months[0].despesas,15000);assert.equal(cardView(db,card,now).months[0].despesas,0);
});
test('mover pagamento existente de fatura preserva ambos vínculos e caixa; saldo credor passa ao próximo mês',t=>{
 const {db,a,c,base}=fixture(t),card=saveAccount(db,{nome:'Visa crédito',tipo:2,saldoInicial:'0'}),today=localDate(),now=today.slice(0,7),next=cardMonth(now,1);
 createTransaction(db,{...base,conta:card,competencia:next,pagamento:next+'-15',valor:'80'});
 const ids=registerCardPayment(db,card,{period:now,revision:cardView(db,card,now).months[0].invoice.revision,conta:a,categoria:c,valor:'100',pagamento:today,allowCredit:true}).ids;
 let view=cardView(db,card,now,2);assert.equal(view.months[0].invoice.credit,10000);assert.equal(view.months[1].invoice.credit,2000);
 const balances=accountBalances(db);moveCardPayment(db,card,{period:now,target:next,lancamento:ids[0],revision:view.months[0].invoice.revision});
 view=cardView(db,card,now,2);assert.equal(view.months[0].invoice.credit,0);assert.equal(view.months[1].invoice.credit,2000);assert.equal(view.months[1].invoice.paid,10000);
 assert.deepEqual(accountBalances(db),balances);assert.ok(all(db,'SELECT * FROM Lancamentos WHERE LancamentoId IN (?,?)',...ids).every(l=>l.DataPagamento===today&&l.DataCompetencia===next+'-01'));
 assert.equal(all(db,'PRAGMA foreign_key_check').length,0);
});
test('fechamento: vencimento real em outro mês e alinhamento opcional só de compras programadas, não de pagamentos bancários',t=>{
 const {db,a,c,base}=fixture(t),card=saveAccount(db,{nome:'Visa virada',tipo:2,saldoInicial:'0'}),today=localDate(),now=today.slice(0,7),next=cardMonth(now,1),due=next+'-03';
 const [expense]=createTransaction(db,{...base,conta:card,competencia:now,pagamento:next+'-01',valor:'100'});
 const [old]=createTransaction(db,{...base,conta:card,competencia:now,pagamento:today,valor:'20'});
 const payment=registerCardPayment(db,card,{period:now,revision:cardView(db,card,now).months[0].invoice.revision,conta:a,categoria:c,valor:'10',pagamento:next+'-01'});
 const v=cardView(db,card,now).months[0].invoice;
 const result=closeCardInvoice(db,card,{period:now,revision:v.revision,closedOn:today,due,mode:'total',reported:'120',alignDue:true});
 assert.equal(result.aligned,1);assert.equal(one(db,'SELECT DataPagamento FROM Lancamentos WHERE LancamentoId=?',expense).DataPagamento,due);
 assert.equal(one(db,'SELECT DataPagamento FROM Lancamentos WHERE LancamentoId=?',old).DataPagamento,today);
 assert.ok(all(db,'SELECT * FROM Lancamentos WHERE LancamentoId IN (?,?)',...payment.ids).every(l=>l.DataPagamento===next+'-01'));
 const m=cardView(db,card,now).months[0];assert.equal(m.invoice.due,due);assert.equal(m.invoice.closeState,'closed');assert.equal(m.despesas,12000);assert.equal(m.invoice.scheduled,1000);
});
test('compra que cruza uma fatura já fechada não insere parcelas nem metadados; antecipação com destino fechado bloqueada',t=>{
 const {db,base}=fixture(t),card=saveAccount(db,{nome:'Visa bloqueio',tipo:2,saldoInicial:'0'}),today=localDate(),now=today.slice(0,7),next=cardMonth(now,1);
 saveCardCycle(db,card,{cutoff:5,due:20});
 const historical=cardView(db,card,'2020-02').months[0].invoice;
 closeCardInvoice(db,card,{period:'2020-02',revision:historical.revision,closedOn:'2020-02-05',due:'2020-02-20',reported:'0'});
 assert.throws(()=>createCardPurchase(db,card,{...base,compra:'2020-01-01',fatura:'2020-01',valor:'100',parcelas:2}),/2020-02 já está fechada/);
 assert.equal(all(db,'SELECT * FROM Lancamentos').length,0);assert.equal(all(db,"SELECT * FROM McaWebConfiguracao WHERE Chave LIKE 'cardPurchase:%'").length,0);
 const v=cardView(db,card,now).months[0].invoice;
 closeCardInvoice(db,card,{period:now,revision:v.revision,closedOn:today,due:today,reported:'0'});
 const ids=createTransaction(db,{...base,conta:card,competencia:next,pagamento:next+'-15',valor:'100',parcelas:2});
 assert.throws(()=>cardAdvancePreview(db,card,{ids,target:now,pagamento:today}),/destino está fechada/);
 assert.equal(all(db,'SELECT * FROM Lancamentos').length,2);
});

test('adiantar pagamento programado: altera as duas datas sem criar novo lançamento, fatura futura quitada e relatórios preservados',t=>{
 const {db,a,c,base}=fixture(t),card=saveAccount(db,{nome:'Visa já programada',tipo:2,saldoInicial:'0'}),today=localDate(),now=today.slice(0,7),next=cardMonth(now,1);
 createTransaction(db,{...base,conta:card,competencia:next,pagamento:next+'-15',valor:'400'});
 const ids=registerCardPayment(db,card,{period:next,revision:cardView(db,card,next).months[0].invoice.revision,conta:a,categoria:c,valor:'400',pagamento:next+'-15'}).ids;
 let v=cardView(db,card,next).months[0].invoice;assert.equal(v.remaining,40000);assert.equal(v.projected,0);assert.equal(v.scheduled,40000);
 const n=all(db,'SELECT * FROM Lancamentos').length;
 const s=accountBalances(db).find(x=>x.ContaId===a).saldo;
 changeCardPaymentDate(db,card,{period:next,lancamento:ids[0],revision:v.revision,pagamento:today});
 assert.equal(all(db,'SELECT * FROM Lancamentos').length,n);
 assert.ok(all(db,'SELECT * FROM Lancamentos WHERE LancamentoId IN (?,?)',...ids).every(l=>l.DataCompetencia===next+'-01'&&l.DataPagamento===today&&l.Pago===1));
 v=cardView(db,card,next).months[0].invoice;assert.equal(v.remaining,0);assert.equal(v.paid,40000);assert.equal(v.scheduled,0);
 assert.equal(accountBalances(db).find(x=>x.ContaId===a).saldo,s-40000);assert.equal(dashboard(db,next).despesas,40000);
 assert.equal(financialReport(db,{inicio:now,fim:now,base:'pagamento'}).summary.transferencias,40000);
 assert.equal(financialReport(db,{inicio:next,fim:next,base:'competencia'}).summary.despesas,40000);
});
test('antecipação individual: três parcelas de 200 saem por 190, 195 e 199 exatamente, desconto 16, relatórios 584',t=>{
 const {db,base}=fixture(t),card=saveAccount(db,{nome:'Visa valores individuais',tipo:2,saldoInicial:'0'}),today=localDate(),now=today.slice(0,7),next=cardMonth(now,1);
 const ids=createTransaction(db,{...base,conta:card,competencia:next,pagamento:next+'-15',valor:'600',parcelas:3});
 const req={ids,target:now,pagamento:today,values:ids.map((id,i)=>({id,valor:['190','195','199'][i]}))};
 assert.throws(()=>cardAdvancePreview(db,card,{...req,values:req.values.slice(0,2)}),/cada parcela/);
 assert.throws(()=>cardAdvancePreview(db,card,{...req,values:[req.values[0],req.values[0],req.values[2]]}),/repetida/);
 assert.throws(()=>cardAdvancePreview(db,card,{...req,total:'584'}),/não os dois/);
 const p=cardAdvancePreview(db,card,req);assert.equal(p.beforeTotal,60000);assert.equal(p.afterTotal,58400);assert.equal(p.discount,1600);
 assert.deepEqual(p.items.map(x=>x.after.valor),[19000,19500,19900]);
 cardAdvanceApply(db,card,{...req,fingerprint:p.fingerprint});
 const entries=all(db,'SELECT * FROM Lancamentos WHERE ContaId=? ORDER BY NumeroParcela',card);
 assert.deepEqual(entries.map(l=>Number(l.Valor)),[190,195,199]);
 assert.ok(entries.every(l=>l.DataCompetencia===now+'-01'&&l.DataPagamento===today));
 const view=cardView(db,card,now,6);assert.equal(view.months[0].parcelados,58400);assert.equal(view.futureInstallments,0);
 assert.equal(dashboard(db,now).despesas,58400);
 for(const base of ['competencia','exibicao','pagamento'])assert.equal(financialReport(db,{inicio:now,fim:now,base}).summary.despesas,58400);
});
test('antecipação individual: alterações distintas mesmo quando total não muda e acréscimo explícito',t=>{
 const {db,base}=fixture(t),card=saveAccount(db,{nome:'Visa individuais 2',tipo:2,saldoInicial:'0'}),today=localDate(),now=today.slice(0,7),next=cardMonth(now,1);
 const ids=createTransaction(db,{...base,conta:card,competencia:next,pagamento:next+'-15',valor:'400',parcelas:2});
 const req={ids,target:now,pagamento:today,values:[{id:ids[0],valor:'190'},{id:ids[1],valor:'210'}]};
 const p=cardAdvancePreview(db,card,req);assert.equal(p.discount,0);assert.deepEqual(p.items.map(x=>x.after.valor),[19000,21000]);
 cardAdvanceApply(db,card,{...req,fingerprint:p.fingerprint});assert.deepEqual(all(db,'SELECT Valor FROM Lancamentos WHERE ContaId=? ORDER BY NumeroParcela',card).map(l=>Number(l.Valor)),[190,210]);
});

test('compra no fechamento segue próximo mês; competência manual e pagamento independente são preservados',t=>{
 const {db,a,base}=fixture(t),card=saveAccount(db,{nome:'Master teste',tipo:2,saldoInicial:'0'});
 saveCardCycle(db,card,{cutoff:2,due:12});
 const first=createCardPurchase(db,card,{...base,compra:'2024-12-02',valor:'20',parcelas:2,sugerir:false});
 assert.equal(first.first,'2025-01');assert.equal(first.due,'2025-01-12');
 assert.deepEqual(first.ids.map(id=>one(db,'SELECT Ano,Mes,DataPagamento FROM Lancamentos WHERE LancamentoId=?',id)).map(x=>[x.Ano,x.Mes,x.DataPagamento]),[[2025,1,'2025-01-12'],[2025,2,'2025-02-12']]);
 const manual=createCardPurchase(db,card,{...base,compra:'2024-12-02',fatura:'2024-12',valor:'20',sugerir:false});
 assert.equal(manual.first,'2024-12');assert.equal(manual.due,'2024-12-12');
 const [normal]=createTransaction(db,{...base,conta:card,competencia:'2025-03',pagamento:'2024-12-02',valor:'20',sugerir:false});
 const l=one(db,'SELECT Ano,Mes,DataPagamento FROM Lancamentos WHERE LancamentoId=?',normal);assert.deepEqual([l.Ano,l.Mes,l.DataPagamento],[2025,3,'2024-12-02']);
});
