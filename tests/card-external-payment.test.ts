import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {openDb,saveAccount,saveAccountType,saveCategory,saveSubcategory,createTransaction,registerCardPayment,editCardExternalPayment,cancelCardExternalPayment,changeCardPaymentDate,moveCardPayment,cardStatements,cardExternalPayments,cardAdvancePreview,closeCardInvoice,accountBalances,financialReport,dashboard,one,all,localDate,copyDatabase,transactions} from '../src/db.ts';
import {balanceHistory,balanceCsv} from '../src/balance-history.ts';
import {monthlySummary} from '../src/monthly-summary.ts';
import {catalogDeletionPreview} from '../src/catalog-deletion.ts';
import {reportCsv} from '../src/report-export.ts';

const shift=(p:string,n:number)=>new Date(Date.UTC(Number(p.slice(0,4)),Number(p.slice(5,7))-1+n,1)).toISOString().slice(0,7);
function fixture(t:any){
 const dir=mkdtempSync(join(tmpdir(),'mca-avulso-')),path=join(dir,'finance.db'),db=openDb(path);
 t.after(()=>{db.close();rmSync(dir,{recursive:true,force:true});});
 const bank=saveAccount(db,{nome:'Conta corrente teste',tipo:1,saldoInicial:'2500'});
 const card=saveAccount(db,{nome:'Visa teste',tipo:2,saldoInicial:'0'});
 const cat=saveCategory(db,{nome:'Consumo'});
 const today=localDate(),period=today.slice(0,7),next=shift(period,1);
 const view=(p=period,n=1)=>cardStatements(db,{period:p,months:n}).accounts.find(a=>a.id===card)!;
 const inv=(p=period)=>view(p).months[0].invoice;
 const req=(p=period)=>({period:p,revision:inv(p).revision});
 const buy=(value:string,p=period,payment=today,extra:any={})=>createTransaction(db,{tipo:2,valor:value,conta:card,categoria:cat,competencia:p,pagamento:payment,descricao:'Compra teste',sugerir:false,...extra});
 const external=(value:string,p=period,payment=today,extra:any={})=>registerCardPayment(db,card,{...req(p),mode:'external',valor:value,pagamento:payment,observacao:'Pago por terceiro',...extra});
 const balance=(id:number)=>accountBalances(db).find(a=>a.ContaId===id)!;
 return {db,dir,path,bank,card,cat,today,period,next,view,inv,req,buy,external,balance};
}
test('pagamento avulso parcial e integral misto: sem origem, sem receita, consumo intacto e saldos reconciliados',t=>{
 const {db,bank,card,cat,today,period,view,inv,req,buy,external,balance}=fixture(t);
 buy('1500');
 const before=transactions(db).map(x=>x.LancamentoId),first=external('500');
 assert.equal(first.ids.length,0);assert.ok(first.externalId!>0);
 assert.deepEqual(transactions(db).map(x=>x.LancamentoId),before);assert.equal(inv().total,150000);assert.equal(inv().paid,50000);assert.equal(inv().remaining,100000);assert.equal(inv().externalPaid,50000);
 assert.equal(inv().refunds,0);assert.equal(balance(bank).saldo,250000);assert.equal(balance(card).saldo,-100000);assert.equal(balance(card).projetado,-100000);
 const row=view().months[0].items.find(x=>x.external)!;assert.equal(row.id,-first.externalId!);assert.equal(row.contaOrigem,null);assert.equal(row.observacao,'Pago por terceiro');
 registerCardPayment(db,card,{...req(),conta:bank,categoria:cat,valor:'1000',pagamento:today});
 assert.equal(inv().remaining,0);assert.equal(inv().paymentState,'paid');assert.equal(balance(bank).saldo,150000);assert.equal(balance(card).saldo,0);
 const report=financialReport(db,{inicio:period,fim:period,base:'competencia'});
 assert.equal(report.summary.receitas,0);assert.equal(report.summary.despesas,150000);assert.equal(report.summary.transferencias,100000);assert.equal(report.accountTotals.externalPayments,50000);assert.equal(report.accountTotals.net,-100000);
 assert.equal(report.accounts.find(a=>a.id===card)?.externalPayments,50000);assert.equal(report.accounts.find(a=>a.id===bank)?.net,-100000);
 const history=balanceHistory(db,{base:'competencia',from:period,to:period});
 assert.equal(history.sum.externalPayments,50000);assert.equal(history.sum.income,0);assert.equal(history.sum.transferIn,100000);assert.equal(history.sum.transferOut,100000);assert.equal(history.sum.closingEffective,150000);
 const bankHistory=balanceHistory(db,{base:'competencia',from:period,to:period,account:bank});assert.equal(bankHistory.sum.externalPayments,0);
 assert.equal(monthlySummary(db,{period,all:'1'}).totals.externalPayments,50000);assert.equal(monthlySummary(db,{period,all:'1'}).totals.effective,150000);
 assert.equal(dashboard(db,period).receitas,0);assert.equal(dashboard(db,period).despesas,150000);
 assert.match(balanceCsv(history,'accounts'),/Pagamentos avulsos de cartão/);assert.match(reportCsv(report,'accounts'),/Pagamentos avulsos de cartão/);
 assert.equal(financialReport(db,{inicio:period,fim:period,base:'competencia',tipo:'2'}).accountTotals.externalPayments,0);
});
test('avulsos programados, edição, antecipação, competência, cancelamento e validações',t=>{
 const {db,bank,card,today,period,next,inv,req,buy,external,balance}=fixture(t);
 buy('600',next,next+'-15');
 const stale=req(next);
 const p=external('200',next,next+'-01');const id=-p.externalId!;
 assert.equal(inv(next).remaining,60000);assert.equal(inv(next).scheduled,20000);assert.equal(inv(next).projected,40000);assert.equal(inv(next).externalScheduled,20000);
 assert.throws(()=>registerCardPayment(db,card,{...stale,mode:'external',valor:'200',pagamento:today}),/mudou/);
 assert.throws(()=>external('401',next),/supera/);assert.throws(()=>external('0',next),/maior/);assert.throws(()=>external('10',next,today,{conta:bank}),/não possui/);
 assert.throws(()=>editCardExternalPayment(db,card,{...req(next),lancamento:id,valor:'700',pagamento:today}),/supera/);
 editCardExternalPayment(db,card,{...req(next),lancamento:id,valor:'250',pagamento:next+'-01',observacao:'Corrigido'});
 changeCardPaymentDate(db,card,{...req(next),lancamento:id,pagamento:today});assert.equal(inv(next).paid,25000);assert.equal(inv(next).remaining,35000);assert.equal(balance(bank).saldo,250000);
 assert.equal(balanceHistory(db,{base:'pagamento',from:today,to:today}).sum.externalPayments,25000);
 assert.equal(balanceHistory(db,{base:'competencia',from:period,to:period}).sum.externalPayments,0);
 assert.equal(balanceHistory(db,{base:'competencia',from:next,to:next}).sum.externalPayments,25000);
 moveCardPayment(db,card,{...req(next),lancamento:id,target:period});
 assert.equal(inv().credit,25000);assert.equal(inv(next).remaining,35000);assert.equal(inv(next).paid,0);
 assert.throws(()=>cancelCardExternalPayment(db,card,{...req(),lancamento:id}),/Confirme/);
 const pre=req();cancelCardExternalPayment(db,card,{...pre,lancamento:id,confirmation:'CANCELAR'});
 assert.equal(inv().credit,0);assert.equal(inv(next).remaining,60000);assert.equal(cardExternalPayments(db).length,0);
 assert.ok(one(db,'SELECT CanceladoEm FROM McaCardExternalPayments').CanceladoEm);
 assert.throws(()=>cancelCardExternalPayment(db,card,{...req(),lancamento:id,confirmation:'CANCELAR'}),/não encontrado/);
 assert.equal(balance(bank).saldo,250000);
});
test('fechamento preserva conciliação após quitação posterior; edição de quitação conferida exige revisão',t=>{
 const {db,card,today,period,inv,req,buy,external}=fixture(t);
 buy('800');const p=external('300');
 closeCardInvoice(db,card,{...req(),closedOn:today,due:today,mode:'remaining',reported:'500'});
 assert.equal(inv().closeState,'closed');external('500');assert.equal(inv().closeState,'closed');assert.equal(inv().remaining,0);
 editCardExternalPayment(db,card,{...req(),lancamento:-p.externalId!,valor:'200',pagamento:today});
 assert.equal(inv().closeState,'review');assert.equal(inv().remaining,10000);
});
test('crédito excedente confirmado, transporte entre meses, proteção de cartão e antecipação de parcelas',t=>{
 const {db,card,today,period,next,inv,req,buy,external}=fixture(t);
 const [parcel]=buy('100',next,next+'-15',{parcelas:2});
 external('40',next);
 assert.throws(()=>cardAdvancePreview(db,card,{target:period,pagamento:today,ids:[parcel]}),/pagamento registrado/);
 external('200',period,today,{allowCredit:true});
 assert.equal(inv().credit,20000);assert.equal(inv(next).credit,19000);
 assert.equal(catalogDeletionPreview(db,'accounts',card).allowed,false);
 assert.throws(()=>saveAccount(db,{nome:'Banco alterado',tipo:1,saldoInicial:'0'},card),/pagamentos avulsos/);
 assert.throws(()=>saveAccountType(db,{nome:'Cartão de débito'},2),/pagamentos avulsos/);
});
test('migração aditiva e backup: pagamentos avulsos e cancelamentos persistem sem alterar lançamentos antigos',async t=>{
 const {db,dir,card,today,period,buy,external,inv,req}=fixture(t);
 buy('100');const old=all(db,'SELECT * FROM Lancamentos');
 db.exec('DROP TABLE McaCardExternalPayments'); // simula banco anterior à versão 1.2
 const legacy=join(dir,'legacy.db');await copyDatabase(join(dir,'finance.db'),legacy);
 const migrated=openDb(legacy);try{assert.deepEqual(all(migrated,'SELECT * FROM Lancamentos'),old);assert.deepEqual(cardExternalPayments(migrated),[]);}finally{migrated.close();}
 // Recreate schema on original connection following the ordinary startup migration.
 const v=openDb(join(dir,'finance.db'));try{const invoice=cardStatements(v,{period,months:1}).accounts.find(a=>a.id===card)!.months[0].invoice;
 const p=registerCardPayment(v,card,{mode:'external',period,revision:invoice.revision,pagamento:today,valor:'25'});assert.ok(p.externalId);
 const canceled=registerCardPayment(v,card,{mode:'external',period,revision:cardStatements(v,{period,months:1}).accounts.find(a=>a.id===card)!.months[0].invoice.revision,pagamento:today,valor:'10'});
 cancelCardExternalPayment(v,card,{period,revision:cardStatements(v,{period,months:1}).accounts.find(a=>a.id===card)!.months[0].invoice.revision,lancamento:-canceled.externalId!,confirmation:'CANCELAR'});
 const backup=join(dir,'backup.db');await copyDatabase(join(dir,'finance.db'),backup);const restored=openDb(backup);try{assert.equal(cardExternalPayments(restored).length,1);assert.equal(cardExternalPayments(restored)[0].amount,2500);assert.ok(one(restored,'SELECT CanceladoEm FROM McaCardExternalPayments WHERE Id=?',canceled.externalId).CanceladoEm);assert.deepEqual(all(restored,'SELECT * FROM Lancamentos'),old);}finally{restored.close();}
 }finally{v.close();}
});

test('projeção assinada do cartão: saldo anterior, parcelas, crédito zero, dívida, pagamentos programados e cartões independentes',t=>{
 const {db,bank,card,cat,today,period,next,view,req,buy,external}=fixture(t);
 const prev=shift(period,-1),third=shift(period,3),fourth=shift(period,4),fifth=shift(period,5);
 external('100',prev,prev+'-01',{allowCredit:true});
 registerCardPayment(db,card,{...req(),conta:bank,categoria:cat,valor:'400',pagamento:today,allowCredit:true});
 buy('600',next,next+'-15',{parcelas:3});
 const scheduled=external('100',third,third+'-01');
 buy('60',fifth,fifth+'-15',{exibicao:fourth});
 const other=saveAccount(db,{nome:'Outro cartão',tipo:2,saldoInicial:'50'});
 createTransaction(db,{tipo:2,valor:'25',conta:other,categoria:cat,competencia:next,pagamento:next+'-15',descricao:'Compra outro',sugerir:false});
 const r=cardStatements(db,{period,months:6,base:'exibicao'});
 const v=r.accounts.find(a=>a.id===card)!;
 assert.equal(v.openingProjected,10000);
 assert.deepEqual(v.months.map(m=>m.saldoProjetado),[50000,30000,10000,0,-6000,-6000]);
 assert.deepEqual(v.months.map(m=>m.invoice.projected),[0,0,0,0,6000,6000]);
 assert.deepEqual(v.months.map(m=>m.invoice.projectedCredit),[50000,30000,10000,0,0,0]);
 assert.deepEqual(r.accounts.find(a=>a.id===other)!.months.map(m=>m.saldoProjetado),[5000,2500,2500,2500,2500,2500]);
 assert.deepEqual(cardStatements(db,{period,months:6,base:'competencia'}).accounts.find(a=>a.id===card)!.months.map(m=>m.saldoProjetado),[50000,30000,10000,0,0,-6000]);
 assert.deepEqual(view(next,5).months.map(m=>m.saldoProjetado),[30000,10000,0,-6000,-6000]);
 cancelCardExternalPayment(db,card,{...req(third),lancamento:-scheduled.externalId!,confirmation:'CANCELAR'});
 assert.deepEqual(view(period,6).months.map(m=>m.saldoProjetado),[50000,30000,10000,-10000,-16000,-16000]);
 assert.equal(accountBalances(db).find(a=>a.ContaId===bank)!.projetado,210000);
});


test('1.3.13 pagamento vinculado aceita subcategoria válida nas duas pontas e rejeita categoria incompatível',t=>{
 const {db,bank,card,cat,period,next,today,inv,req,buy,external}=fixture(t);
 const sub=saveSubcategory(db,{nome:'Faturas',categoria:cat}),other=saveCategory(db,{nome:'Outra'}),wrong=saveSubcategory(db,{nome:'Outra subcategoria',categoria:other});
 buy('100');
 const base={...req(),mode:'account',conta:bank,categoria:cat,valor:'150',pagamento:today,allowCredit:true};
 assert.throws(()=>registerCardPayment(db,card,{...base,subcategoria:wrong}),/não pertence/);
 assert.throws(()=>external('150',period,today,{allowCredit:true,subcategoria:sub}),/avulso/);
 const paid=registerCardPayment(db,card,{...base,subcategoria:sub});
 assert.equal(paid.ids.length,2);
 for(const id of paid.ids){const item=one(db,'SELECT CategoriaId,SubCategoriaId,Valor,TipoTransacao FROM Lancamentos WHERE LancamentoId=?',id);assert.equal(item.CategoriaId,cat);assert.equal(item.SubCategoriaId,sub);assert.equal(Number(item.Valor),150);assert.equal(item.TipoTransacao,3);}
 assert.equal(inv().remaining,0);assert.equal(inv().credit,5000);
 external('20',period,next+'-15',{allowCredit:true});
 assert.equal(inv().credit,5000);assert.equal(inv().projectedCredit,7000);
 buy('15',next,next+'-15');assert.equal(inv(next).credit,3500);
});
