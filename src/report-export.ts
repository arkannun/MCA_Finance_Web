// Offline exports use exactly the filtered report result. No external data,
// services or dependencies are used; all monetary amounts are integer cents.
import {financialReport, type DB} from './db.ts';
export const moneyText=(n:number|null|undefined)=>n==null?'—':new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(n/100).replace(/\u00a0/g,' ');
const periodText=(p:string)=>p.slice(5,7)+'/'+p.slice(0,4);
const dateText=(p:any)=>p?String(p).slice(0,10).split('-').reverse().join('/'):'—';
const real=(n:number|null|undefined)=>n==null?'':(n/100).toFixed(2).replace('.',',');
const kind=(n:number)=>({1:'Receita',2:'Despesa',3:'Transferência'}[n]||'Outro');
export const basisLabels:Record<string,string>={competencia:'Competência contábil',exibicao:'Competência de exibição',pagamento:'Data de pagamento registrada'};
export function reportFilterText(r:any){
 const f=r.filters,l=r.labels,p=[l.account||l.scope];
 if(l.category)p.push('Categoria: '+l.category);
 if(l.subcategory)p.push('Subcategoria: '+l.subcategory);
 if(f.tipo!=='all')p.push(kind(Number(f.tipo)));
 if(f.status!=='all')p.push(f.status==='effective'?'Efetivados':'Programados');
 if(f.parcelado!=='all')p.push(f.parcelado==='yes'?'Parcelados':'Não parcelados');
 if(f.q)p.push('Descrição: '+f.q);
 return p.join(' | ');
}
export function reportCsv(r:any,view:string){
 let lines:any[][]=[];
 const moneyCols=(x:any)=>[real(x.receitas),real(x.despesas),real(x.resultado)];
 if(view==='monthly')lines=[['Competência','Receitas','Despesas','Resultado','Resultado acumulado','Transferências','Receitas efetivadas','Despesas efetivadas','Lançamentos'],...r.monthly.map((x:any)=>[periodText(x.period),...moneyCols(x),real(x.cumulative),real(x.transferencias),real(x.receitasEfetivas),real(x.despesasEfetivas),x.count])];
 else if(view==='categories')lines=[['Nível','Categoria','Subcategoria','Receitas','Despesas','Resultado','Lançamentos'],...r.categoryTree.flatMap((c:any)=>[['Categoria',c.name,'',...moneyCols(c),c.count],...c.children.map((x:any)=>['Subcategoria',c.name,x.name,...moneyCols(x),x.count])]),['Total geral','','',...moneyCols(r.summary),r.summary.receitaCount+r.summary.despesaCount]];
 else if(view==='accounts')lines=[['Conta','Receitas','Despesas','Transferências recebidas','Transferências enviadas','Pagamentos avulsos de cartão','Movimento líquido','Saldo de referência inicial (projetado)','Saldo de referência final (projetado)','Saldo de referência inicial (efetivado)','Saldo de referência final (efetivado)'],...r.accounts.map((a:any)=>[a.name,real(a.receitas),real(a.despesas),real(a.transfIn),real(a.transfOut),real(a.externalPayments),real(a.net),real(a.opening),real(a.closing),real(a.openingEffective),real(a.closingEffective)])];
 else if(view==='transfers')lines=[['Período de análise','Competência','Pagamento','Descrição','Conta origem','Conta destino','Valor','Situação'],...r.rows.filter((l:any)=>l.TipoTransacao===3).map((l:any)=>[periodText(l.period),periodText(String(l.Ano)+'-'+String(l.Mes).padStart(2,'0')),dateText(l.DataPagamento),l.Descricao,l.NomeConta,l.Destino,real(l.amount),l.Pago?'Efetivado':'Programado'])];
 else if(view==='comparison')lines=[['Categoria','Receitas atuais','Receitas anteriores','Variação receitas','Despesas atuais','Despesas anteriores','Variação despesas'],...r.categoryComparison.map((x:any)=>[x.name,real(x.receitas),real(x.previousIncome),real(x.incomeDelta),real(x.despesas),real(x.previousExpense),real(x.expenseDelta)])];
 else if(view==='descriptions')lines=[['Tipo','Descrição','Total','Lançamentos'],...r.analytics.incomeDescriptions.map((x:any)=>['Receita',x.name,real(x.value),x.count]),...r.analytics.expenseDescriptions.map((x:any)=>['Despesa',x.name,real(x.value),x.count])];
 else if(view==='transactions')lines=[['Período de análise','Competência contábil','Competência de exibição','Pagamento','Lançamento','Descrição','Tipo','Conta origem','Conta destino','Categoria','Subcategoria','Valor','Situação','Parcela'],...r.rows.map((l:any)=>[periodText(l.period),periodText(String(l.Ano)+'-'+String(l.Mes).padStart(2,'0')),periodText(String(l.AnoExibicao||l.Ano)+'-'+String(l.MesExibicao||l.Mes).padStart(2,'0')),dateText(l.DataPagamento),dateText(l.DataLancamento),l.Descricao,kind(l.TipoTransacao),l.NomeConta,l.Destino,l.Categoria,l.SubCategoria,real(l.amount),l.Pago?'Efetivado':'Programado',l.Parcelado?String(l.NumeroParcela)+'/'+String(l.TotalParcelas):''])];
 else throw Error('Tipo de exportação inválido.');
 const cell=(v:any)=>{let s=String(v??'');if(/^[\s]*[=+\-@\t\r]/.test(s)&&!/^-\d+(,\d{2})?$/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
 return '\ufeff'+lines.map(x=>x.map(cell).join(';')).join('\r\n')+'\r\n';
}
export function reportQuery(url:URL,period:string){const q=url.searchParams;return {inicio:q.get('inicio')||period,fim:q.get('fim')||period,base:q.get('base'),conta:q.get('conta'),categoria:q.get('categoria'),subcategoria:q.get('subcategoria'),tipo:q.get('tipo'),status:q.get('status'),parcelado:q.get('parcelado'),comparacao:q.get('comparacao'),escopo:q.get('escopo'),q:q.get('q')};}
