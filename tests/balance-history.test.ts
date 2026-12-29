import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {openDb,saveAccount,saveCategory,saveSubcategory,createTransaction,financialReport,accountBalances,run,all,localDate,cardAdvancePreview,cardAdvanceApply,ledgerPeriod,effectivePaid} from '../src/db.ts';
import {balanceHistory,balanceCsv,ledgerReview} from '../src/balance-history.ts';
function fixture(t:any){
 const dir=mkdtempSync(join(tmpdir(),'mca-balances-')),db=openDb(join(dir,'financeiro.db'));t.after(()=>{db.close();rmSync(dir,{recursive:true,force:true});});
 const a=saveAccount(db,{nome:'Banco A',tipo:1,saldoInicial:'1000'}),b=saveAccount(db,{nome:'Banco B',tipo:1,saldoInicial:'500'}),c=saveCategory(db,{nome:'Gastos',cor:'#aabbcc'});
 const base={tipo:2,valor:'10.00',conta:a,categoria:c,descricao:'Teste',competencia:'2020-02',pagamento:'2020-02-15',sugerir:false};
 return {db,a,b,c,base};
}
test('saldos: datas inclusivas, abertura acumulada, transferências únicas e corte futuro',t=>{
 const {db,a,b,base}=fixture(t);
 createTransaction(db,{...base,tipo:1,valor:'200',competencia:'2020-01',pagamento:'2020-01-31'});
 createTransaction(db,{...base,valor:'30',pagamento:'2020-02-01'});
 createTransaction(db,{...base,tipo:3,destino:b,valor:'21.01',pagamento:'2020-02-02'});
 createTransaction(db,{...base,valor:'10',pagamento:'2020-02-10'});
 createTransaction(db,{...base,valor:'9',pagamento:'2020-02-11'});
 const r=balanceHistory(db,{from:'2020-02-02',to:'2020-02-10'},'2020-02-05');
 assert.equal(r.sum.opening,167000);assert.equal(r.sum.openingEffective,167000);assert.equal(r.sum.transferIn,2101);assert.equal(r.sum.transferOut,2101);
 assert.equal(r.sum.expense,1000);assert.equal(r.sum.net,-1000);assert.equal(r.sum.netEffective,0);assert.equal(r.sum.closing,166000);assert.equal(r.sum.closingEffective,167000);
 const aa=r.items.find(x=>x.id===a)!,bb=r.items.find(x=>x.id===b)!;assert.equal(aa.closing,113899);assert.equal(bb.closing,52101);
 assert.equal(r.monthly[0].closing,r.sum.closing);assert.equal(r.monthly[0].closingEffective,r.sum.closingEffective);
 const one=balanceHistory(db,{from:'2020-02-02',to:'2020-02-10',account:b},'2020-02-05');assert.equal(one.sum.transferIn,2101);assert.equal(one.sum.transferOut,0);assert.equal(one.sum.closing,52101);
});
test('saldos: bases de competência e pagamento coincidem com relatório em meses integrais',t=>{
 const {db,a,b,base}=fixture(t);
 createTransaction(db,{...base,tipo:1,valor:'100',competencia:'2020-01',pagamento:'2020-02-05'});
 createTransaction(db,{...base,valor:'70',competencia:'2020-02',exibicao:'2020-03',pagamento:'2020-02-05'});
 createTransaction(db,{...base,tipo:3,destino:b,valor:'50',competencia:'2020-02',exibicao:'2020-03',pagamento:'2020-03-10'});
 for(const basis of ['competencia','exibicao','pagamento']){
  const w=balanceHistory(db,{base:basis,from:basis==='pagamento'?'2020-02-01':'2020-02',to:basis==='pagamento'?'2020-04-30':'2020-04'});
  const r=financialReport(db,{inicio:'2020-02',fim:'2020-04',base:basis});
  for(const x of w.items){const y=r.accounts.find(y=>y.id===x.id)!;for(const f of ['opening','closing','openingEffective','closingEffective','net'] as const)assert.equal(x[f],y[f],f);}
  assert.equal(w.monthly.length,3);assert.equal(w.monthly.at(-1)!.closing,w.sum.closing);
 }
 run(db,'UPDATE Contas SET Ativo=0 WHERE ContaId=?',b);
 assert.equal(balanceHistory(db,{base:'competencia',from:'2020-01',to:'2020-04',scope:'active'}).items.length,1);
 assert.throws(()=>balanceHistory(db,{scope:'active',account:b}),/escopo/);
});
test('saldos: datas ausentes, inválidas e exibição parcial são sinalizadas sem inventar datas',t=>{
 const {db,base}=fixture(t);
 const [a]=createTransaction(db,{...base,valor:'12',pagamento:'2020-02-10'}),[b]=createTransaction(db,{...base,valor:'8'});
 run(db,'UPDATE Lancamentos SET DataPagamento=NULL,Pago=1,AnoExibicao=2020,MesExibicao=NULL WHERE LancamentoId=?',a);
 run(db,"UPDATE Lancamentos SET DataPagamento='2020-02-31',Pago=0,AnoExibicao=2020,MesExibicao=13 WHERE LancamentoId=?",b);
 const actual=balanceHistory(db,{from:'2020-02-01',to:'2020-02-29'});assert.equal(actual.warnings.undated,2);assert.equal(actual.sum.expense,0);
 const display=balanceHistory(db,{base:'exibicao',from:'2020-02',to:'2020-02'});assert.equal(display.sum.expense,2000);assert.equal(display.sum.netEffective,-1200);
 const report=financialReport(db,{base:'exibicao',inicio:'2020-02',fim:'2020-02'});assert.equal(report.summary.despesas,2000);assert.equal(report.accountTotals.closingEffective,display.sum.closingEffective);
 assert.equal(financialReport(db,{base:'pagamento',inicio:'2020-02',fim:'2020-02'}).summary.despesas,0);
 const review=ledgerReview(db);assert.equal(review.counts.display,2);assert.equal(review.counts.payment,2);
 assert.equal(ledgerPeriod({DataPagamento:'2020-02-29T12:00:00'},'pagamento'),'2020-02-29');assert.equal(effectivePaid({DataPagamento:'2020-02-31',Pago:0},'2020-03-01'),false);
});
test('saldos: antecipação individual e pagamento de cartão mantêm o saldo geral',t=>{
 const {db,a,c,base}=fixture(t),card=saveAccount(db,{nome:'Cartão',tipo:2,saldoInicial:'0'}),now=localDate(),month=now.slice(0,7),[y,m]=month.split('-').map(Number),next=new Date(Date.UTC(y,m,1)).toISOString().slice(0,7);
 const ids=createTransaction(db,{...base,conta:card,valor:'600',parcelas:3,competencia:next,pagamento:next+'-15'});
 const payload={ids,target:month,pagamento:now,values:ids.map((id,i)=>({id,valor:['190','195','199'][i]}))};
 const preview=cardAdvancePreview(db,card,payload);cardAdvanceApply(db,card,{...payload,fingerprint:preview.fingerprint});
 createTransaction(db,{...base,tipo:3,conta:a,destino:card,valor:'584',competencia:month,pagamento:now});
 const r=balanceHistory(db,{from:month+'-01',to:now});assert.equal(r.sum.expense,58400);assert.equal(r.sum.net,-58400);assert.equal(r.sum.transferIn,58400);assert.equal(r.sum.transferOut,58400);assert.equal(r.items.find(x=>x.id===card)!.closing,0);
 const balances=accountBalances(db);for(const a of r.items)assert.equal(a.closingEffective,balances.find(x=>x.ContaId===a.id).saldo);
});
test('conferência: vínculo divergente aparece uma vez, transferência antiga é preservada',t=>{
 const {db,b,c,base}=fixture(t);
 const [a,d]=createTransaction(db,{...base,tipo:3,destino:b});
 run(db,'UPDATE Lancamentos SET Valor=12 WHERE LancamentoId=?',d);
 const ids=createTransaction(db,{...base,tipo:3,destino:b,valor:'8'});
 run(db,'UPDATE Lancamentos SET LancamentoVinculadoId=NULL,TransferenciaGrupoId=NULL WHERE LancamentoId=?',ids[0]);
 run(db,'DELETE FROM Lancamentos WHERE LancamentoId=?',ids[1]);
 const before=JSON.stringify(all(db,'SELECT * FROM Lancamentos ORDER BY LancamentoId'));
 const r=ledgerReview(db);assert.equal(r.counts.unlinked,1);assert.equal(r.counts.pair,1);
 assert.equal(r.items.find(x=>x.kind==='pair')?.id,a);assert.equal(r.items.find(x=>x.kind==='unlinked')?.id,ids[0]);
 assert.equal(ledgerReview(db,{kind:'pair'}).total,1);
 const h=balanceHistory(db,{base:'competencia',from:'2020-02',to:'2020-02'});assert.equal(h.sum.transferIn,h.sum.transferOut);assert.equal(h.warnings.unlinked,1);
 assert.equal(JSON.stringify(all(db,'SELECT * FROM Lancamentos ORDER BY LancamentoId')),before);
});
test('saldos: CSV seguro, validação e intervalo máximo, sem perda de centavos',t=>{
 const {db,base}=fixture(t);saveAccount(db,{nome:'=TESTE()',tipo:1,saldoInicial:'0'});createTransaction(db,{...base,valor:'0.01'});
 const r=balanceHistory(db,{base:'competencia',from:'2020-02',to:'2020-03'}),csv=balanceCsv(r,'accounts');
 assert.ok(csv.startsWith('\uFEFF'));assert.match(csv,/"'=TESTE\(\)"/);assert.match(csv,/"0,01"/);
 assert.match(balanceCsv(r,'monthly'),/"02\/2020"/);assert.throws(()=>balanceCsv(r,'invalid'),/inválido/);
 assert.throws(()=>balanceHistory(db,{from:'2020-02-30',to:'2020-03-01'}),/intervalo/);assert.throws(()=>balanceHistory(db,{base:'competencia',from:'2020-01',to:'2025-01'}),/60 meses/);
 assert.throws(()=>ledgerReview(db,{kind:'__proto__'}),/inválido/);assert.throws(()=>ledgerReview(db,{page:0}),/inválido/);
});
