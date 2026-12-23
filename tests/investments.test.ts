import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {openDb,all,one,run,localDate,saveAccount,saveCategory,createTransaction,accountBalances,updateTransaction} from '../src/db.ts';
import {investmentsOverview,savePortfolio,saveInvestmentAsset,saveInvestmentMovement,setInvestmentIgnored,deleteInvestmentMovement,investmentHistory,deleteInvestmentRegistry} from '../src/investments.ts';
function fixture(t:any){
 const dir=mkdtempSync(join(tmpdir(),'mca-inv-')),db=openDb(join(dir,'test.db'));t.after(()=>{db.close();rmSync(dir,{recursive:true,force:true});});
 const carteira=savePortfolio(db,{nome:'Carteira teste'}),ativo=saveInvestmentAsset(db,{carteira,nome:'Ativo teste',ticker:'TESTE',tipo:2,cotacao:'18.25'});
 const mov=(tipo:number,quantidade:string,valor:string,extra:any={})=>saveInvestmentMovement(db,{carteira,ativo,tipo,quantidade,valor,data:'2020-01-01',...extra});
 return {db,carteira,ativo,mov};
}
test('investimentos: preço médio ponderado, venda parcial, proventos, taxas, cotação e resgate',t=>{
 const {db,mov}=fixture(t);
 mov(1,'10','100');mov(1,'5','100');mov(2,'3','60');mov(3,'1','12.35');mov(7,'1','2.10');mov(6,'2','35');
 const p=investmentsOverview(db).positions[0];assert.equal(p.quantity,10);assert.equal(p.cost,13333);assert.equal(p.current,18250);assert.equal(p.unrealized,4917);assert.equal(p.income,1235);assert.equal(p.realized,2623);
 assert.equal(p.bought,20000);assert.equal(p.sold,9500);assert.equal(p.fees,210);
});
test('investimentos: frações de criptomoeda, sem cotação não significa valor zero, zero é válido',t=>{
 const {db,carteira}=fixture(t);
 const ativo=saveInvestmentAsset(db,{carteira,nome:'Cripto teste',tipo:5});
 saveInvestmentMovement(db,{carteira,ativo,tipo:1,quantidade:'0.00005303',valor:'40.01',data:'2020-01-01'});
 const p=investmentsOverview(db).positions.find(p=>p.InvestimentoId===ativo)!;assert.equal(p.quantity,.00005303);assert.equal(p.cost,4001);assert.equal(p.current,null);assert.equal(p.unrealized,null);
 saveInvestmentAsset(db,{carteira,nome:'Cripto teste',tipo:5,cotacao:'0'},ativo);
 assert.equal(investmentsOverview(db).positions.find(p=>p.InvestimentoId===ativo)!.current,0);
});
test('investimentos: venda sem saldo, exclusão destructiva de compra e carteira incompatível são bloqueadas atomicamente',t=>{
 const {db,carteira,ativo,mov}=fixture(t);
 assert.throws(()=>mov(2,'1','10'),/quantidade suficiente/);assert.equal(all(db,'SELECT * FROM MovimentacoesInvestimento').length,0);
 const buy=mov(1,'3','30');mov(2,'2','25',{data:'2020-02-01'});
 assert.throws(()=>deleteInvestmentMovement(db,buy),/quantidade suficiente/);
 assert.equal(investmentsOverview(db).positions[0].quantity,1);
 const other=savePortfolio(db,{nome:'Outra carteira'});assert.throws(()=>saveInvestmentMovement(db,{carteira:other,ativo,tipo:1,quantidade:'1',valor:'10'}),/não pertence/);
 assert.throws(()=>saveInvestmentMovement(db,{carteira,ativo,tipo:1,quantidade:'1.0000000000001',valor:'10'}),/Quantidade inválida/);
 assert.throws(()=>mov(1,'1','1',{data:'9999-12-31'}),/efetivamente/);
});
test('investimentos: avulsos únicos são consolidados sem duplicar, ambiguidades ficam separadas',t=>{
 const {db,carteira,mov}=fixture(t);
 mov(1,'2','20');
 saveInvestmentMovement(db,{carteira,nomeAvulso:'TESTE',tipo:1,quantidade:'1',valor:'15',data:'2020-01-01'});
 saveInvestmentMovement(db,{carteira,nomeAvulso:'Outro',tipo:1,quantidade:'1',valor:'8',data:'2020-01-01'});
 const p=investmentsOverview(db).positions;assert.equal(p.length,2);assert.equal(p.find(a=>!a.avulso)!.cost,3500);assert.equal(p.find(a=>a.avulso)!.cost,800);
 // A legacy duplicate name is ambiguous; do not assign its avulso to either asset arbitrarily.
 run(db,'INSERT INTO Investimentos(CarteiraId,Nome,Ticker,TipoInvestimento) VALUES (?,?,?,?)',carteira,'Duplicado','TESTE',2);
 const again=investmentsOverview(db).positions;assert.equal(again.reduce((n,x)=>n+x.cost,0),4300);assert.equal(again.filter(x=>x.avulso).length,2);
});
test('investimentos: ignorar, restaurar, vincular uma única vez e desvincular sem alterar caixa',t=>{
 const {db,carteira,ativo}=fixture(t),conta=saveAccount(db,{nome:'Conta teste',tipo:1,saldoInicial:'500',cor:'#64748b'}),categoria=saveCategory(db,{nome:'Investimentos'});
 const data=localDate(),b={tipo:2,valor:'100',conta,categoria,descricao:'Compra investimento',competencia:data.slice(0,7),pagamento:data};
 const id=createTransaction(db,b)[0],initial=accountBalances(db);
 setInvestmentIgnored(db,id,true);assert.equal(investmentsOverview(db).pending[0].Status,3);
 assert.throws(()=>saveInvestmentMovement(db,{carteira,ativo,tipo:1,quantidade:'10',lancamento:id}),/pendente/);
 setInvestmentIgnored(db,id,false);assert.equal(investmentsOverview(db).pending[0].Status,1);
 const m=saveInvestmentMovement(db,{carteira,ativo,tipo:1,quantidade:'10',valor:'1',lancamento:id});
 assert.equal(one(db,'SELECT ValorTotal FROM MovimentacoesInvestimento WHERE MovimentacaoId=?',m).ValorTotal,100);
 assert.equal(investmentsOverview(db).pending.length,0);
 assert.throws(()=>saveInvestmentMovement(db,{carteira,ativo,tipo:1,quantidade:'1',lancamento:id}),/pendente/);
 assert.deepEqual(accountBalances(db),initial);
 assert.throws(()=>updateTransaction(db,id,{...b,valor:'200'}),/Desvincule/);
 deleteInvestmentMovement(db,m);assert.equal(investmentsOverview(db).pending[0].LancamentoId,id);assert.deepEqual(accountBalances(db),initial);
 assert.ok(one(db,'SELECT 1 FROM Lancamentos WHERE LancamentoId=?',id));assert.equal(all(db,'PRAGMA foreign_key_check').length,0);
});
test('investimentos: carteira inativa preserva histórico e impede novas operações',t=>{
 const {db,carteira,mov}=fixture(t);mov(1,'1','10');
 savePortfolio(db,{nome:'Carteira teste',ativa:false},carteira);assert.equal(investmentsOverview(db).positions[0].cost,1000);
 assert.throws(()=>mov(1,'1','10'),/carteira ativa/);
});

test('evolução mensal: custo, receitas, venda e resultado, sem retroagir cotação atual ou considerar futuro',t=>{
 const {db,carteira,ativo,mov}=fixture(t);
 mov(1,'10','100',{data:'2020-01-31'});mov(2,'5','70',{data:'2020-02-01'});mov(3,'1','10',{data:'2020-02-15'});mov(7,'1','3',{data:'2020-03-01'});mov(1,'1','9',{data:'2020-03-25'});
 const r=investmentHistory(db,{carteira,ativo:'a:'+ativo,months:6},'2020-03-15');
 const [jan,feb,mar]=r.rows.slice(-3);
 assert.deepEqual([jan.period,jan.cost,jan.bought],['2020-01',10000,10000]);
 assert.deepEqual([feb.cost,feb.sold,feb.income,feb.realized],[5000,7000,1000,2000]);
 assert.deepEqual([mar.cost,mar.bought,mar.fees,mar.realized,mar.cumulativeIncome],[5000,0,300,-300,1000]);
 assert.equal('current' in mar,false);assert.throws(()=>investmentHistory(db,{months:30},'2020-03-15'),/Selecione/);
 const other=savePortfolio(db,{nome:'Outra'});assert.throws(()=>investmentHistory(db,{carteira:other,ativo:'a:'+ativo},'2020-03-15'),/inválido/);
});
test('cadastros de investimentos: excluir somente vazios, preservar avulsos e históricos',t=>{
 const {db,carteira,ativo,mov}=fixture(t);mov(1,'1','10');
 assert.throws(()=>deleteInvestmentRegistry(db,'portfolios',carteira),/Inative/);
 assert.throws(()=>deleteInvestmentRegistry(db,'assets',ativo),/Inative/);
 const other=savePortfolio(db,{nome:'Outra'}),id=saveInvestmentAsset(db,{carteira:other,nome:'Sem movimento',tipo:2});
 assert.deepEqual(deleteInvestmentRegistry(db,'assets',id),{ok:true});
 assert.deepEqual(deleteInvestmentRegistry(db,'portfolios',other),{ok:true});
 assert.equal(investmentsOverview(db).positions[0].cost,1000);
});
