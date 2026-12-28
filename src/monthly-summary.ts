import {all,transactions,isOrigin,fromDb,effectivePaid,month,localDate,ledgerPeriod,accountBalances,type DB} from './db.ts';
import {balanceHistory} from './balance-history.ts';
const normalize=(s:any)=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
export function monthlySummary(db:DB,q:any={},today=localDate()){
 const period=month(q.period??today.slice(0,7)),base=q.base==='competencia'?'competencia':'exibicao';
 const scope=q.all==='1'?'active':'dashboard',account=q.account??'',showTransfers=q.transfers==='1';
 const allAccounts=all(db,'SELECT ContaId id,NomeConta name,Ativo active,MostrarNoDashBoard dashboard FROM Contas ORDER BY DisplayOrder,NomeConta');
 const eligible=allAccounts.filter(a=>a.active&&(scope==='active'||a.dashboard));
 const chosen=account?Number(account):null;
 if(chosen!==null&&!eligible.some(a=>a.id===chosen))throw Error('Conta fora do filtro selecionado.');
 const selected=new Set(eligible.filter(a=>chosen===null||a.id===chosen).map(a=>a.id));
 const history=balanceHistory(db,{base,from:period,to:period,scope,account},today);
 const cardsSelected=chosen===null?history:balanceHistory(db,{base,from:period,to:period,scope},today);
 const current=today.slice(0,7);
 const cardsCurrent=current===period?cardsSelected:balanceHistory(db,{base,from:current,to:current,scope},today);
 const totals={salary:0,otherIncome:0,expenses:0,paidExpenses:0,paidIncome:0,transferIn:0,transferOut:0};
 const receipts:any[]=[],expenses:any[]=[];
 for(const l of transactions(db,period,base==='exibicao')){
  if(!isOrigin(l))continue;
  const value=Math.abs(fromDb(l.Valor)),paid=effectivePaid(l,today);
  const entry={id:l.LancamentoId,description:l.Descricao,payment:l.DataPagamento,account:l.NomeConta,accountId:l.ContaId,category:l.Categoria,subcategory:l.SubCategoria,value,paid,color:l.CategoriaCor,transfer:l.TipoTransacao===3};
  if(l.TipoTransacao===1&&selected.has(l.ContaId)){
   receipts.push(entry);if(normalize(l.SubCategoria)==='salario')totals.salary+=value;else totals.otherIncome+=value;if(paid)totals.paidIncome+=value;
  }else if(l.TipoTransacao===2&&selected.has(l.ContaId)){
   expenses.push(entry);totals.expenses+=value;if(paid)totals.paidExpenses+=value;
  }else if(l.TipoTransacao===3){
   if(selected.has(l.ContaId)){totals.transferOut+=value;if(showTransfers)expenses.push({...entry,description:l.Descricao+' → '+(l.Destino??'Destino')});}
   if(selected.has(l.ContaDestinoId)){totals.transferIn+=value;if(showTransfers)receipts.push({...entry,account:l.Destino,accountId:l.ContaDestinoId,description:l.Descricao+' ← '+(l.NomeConta??'Origem')});}
  }
 }
 const balances=accountBalances(db);
 return {period,current,today,base,scope,account:chosen,showTransfers,accounts:eligible,totals:{...totals,opening:history.sum.openingEffective,effective:history.sum.closingEffective,projected:history.sum.closing,externalPayments:history.sum.externalPayments,remaining:totals.expenses-totals.paidExpenses,todayBalance:balances.filter(a=>selected.has(a.ContaId)).reduce((s,a)=>s+a.saldo,0)},receipts,expenses,cardsSelected:cardsSelected.items,cardsCurrent:cardsCurrent.items,warnings:history.warnings};
}
