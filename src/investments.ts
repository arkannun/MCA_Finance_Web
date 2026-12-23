import {type DB,all,one,run,atomic,tableExists,localDate,localTimestamp,fromDb,moneyCents,decimal} from './db.ts';

import {quoteMetadata,clearQuoteMetadata,cdiCandidate,estimateCdi,getCdiCache,cdiPolicy,clearCdiPolicy,quoteSchedule} from './market.ts';

export const investmentTypes:Record<number,string>={1:'FII',2:'Ação',3:'Renda fixa',4:'Tesouro',5:'Criptomoeda',6:'Outro'};
export const movementTypes:Record<number,string>={1:'Compra / aporte',2:'Venda',3:'Dividendo',4:'JCP',5:'Rendimento',6:'Resgate',7:'Custódia / taxa',8:'Avulso'};
const tables=['CarteirasInvestimento','Investimentos','MovimentacoesInvestimento','LancamentosInvestimentoLink'];
function ready(db:DB){
 if(tables.some(t=>!tableExists(db,t)))throw new Error('O banco não possui as tabelas originais de investimentos. Não foi alterado; consulte o suporte para migrá-lo.');
 if(!['CotacaoAtual','PercentualCDI','DataAplicacao'].every(c=>all(db,'PRAGMA table_info(Investimentos)').some(x=>x.name===c)))throw new Error('Estrutura de investimentos antiga. É necessário atualizar o banco antes de utilizar este módulo.');
}
const SCALE=1000000000000n;
function units(v:unknown):bigint{
 const n=Number(v);if(!Number.isFinite(n)||Math.abs(n)>1e10)throw new Error('Quantidade ou preço fora do limite.');
 const [whole,fraction]=Math.abs(n).toFixed(12).split('.');
 return (BigInt(whole)*SCALE+BigInt(fraction))*(n<0?-1n:1n);
}
function quantityInput(v:unknown,label:string){
 const s=String(v??'').trim();
 if(!/^\d+(?:\.\d{1,12})?$/.test(s)||Number(s)>1e10)throw new Error(label+' inválida. Informe até 12 casas decimais.');
 return units(s);
}
const asNumber=(n:bigint)=>Number(n)/Number(SCALE);
const roundRatio=(n:bigint,d:bigint)=>(n+d/2n)/d; // positive numerator/denominator
const absolute=(x:bigint)=>x<0n?-x:x;
function safe(n:bigint){const v=Number(n);if(!Number.isSafeInteger(v))throw new Error('Total de investimentos fora do limite.');return v;}
const idOf=(v:unknown)=>{const id=Number(v);if(!Number.isSafeInteger(id)||id<=0)throw new Error('Selecione um cadastro válido.');return id;};
function label(v:unknown,max:number,required=false){const s=String(v??'').trim();if((required&&!s)||s.length>max)throw new Error('Preencha o texto solicitado (até '+max+' caracteres).');return s||null;}
function day(v:unknown,optional=false){const s=String(v??'');if(optional&&!s)return null;if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||!Number.isFinite(Date.parse(s))||new Date(s+'T00:00:00Z').toISOString().slice(0,10)!==s)throw new Error('Data inválida.');return s;}
const takeDay=(x:any)=>String(x??'').slice(0,10);
const positionTypes=new Set([1,2,6]);
const proceedsTypes=new Set([3,4,5]);
const norm=(v:any)=>String(v??'').trim().toLocaleLowerCase('pt-BR');
function portfolio(db:DB,id:unknown){const r=one(db,'SELECT * FROM CarteirasInvestimento WHERE CarteiraId=?',idOf(id));if(!r)throw new Error('Carteira não encontrada.');return r;}
function asset(db:DB,id:unknown){const r=one(db,'SELECT * FROM Investimentos WHERE InvestimentoId=?',idOf(id));if(!r)throw new Error('Ativo não encontrado.');return r;}
export function savePortfolio(db:DB,b:any,id?:number){
 ready(db);return atomic(db,()=>{
  const name=label(b.nome,100,true)!,description=label(b.descricao,500),active=b.ativa===false?0:1;
  if(all(db,'SELECT CarteiraId,Nome FROM CarteirasInvestimento').some(p=>p.CarteiraId!==id&&norm(p.Nome)===norm(name)))throw new Error('Já existe uma carteira com este nome.');
  if(id){portfolio(db,id);run(db,'UPDATE CarteirasInvestimento SET Nome=?,Descricao=?,Ativa=? WHERE CarteiraId=?',name,description,active,id);return id;}
  return Number(run(db,'INSERT INTO CarteirasInvestimento(Nome,Descricao,Ativa,DataCriacao) VALUES (?,?,?,?)',name,description,active,localTimestamp()).lastInsertRowid);
 });
}
export function saveInvestmentAsset(db:DB,b:any,id?:number){
 ready(db);return atomic(db,()=>{
  const p=portfolio(db,b.carteira),old=id?asset(db,id):null;
  if(!p.Ativa&&(!old||old.CarteiraId!==p.CarteiraId))throw new Error('Escolha uma carteira ativa.');
  if(old&&old.CarteiraId!==p.CarteiraId)throw new Error('A carteira de um ativo existente não pode ser trocada nesta versão.');
  const nome=label(b.nome,100,true)!,ticker=label(b.ticker,20)?.toUpperCase()??null,desc=label(b.descricao,1000),tipo=Number(b.tipo);
  if(!Object.hasOwn(investmentTypes,tipo))throw new Error('Tipo de investimento inválido.');
  const quote=b.cotacao==null||b.cotacao===''?null:asNumber(quantityInput(b.cotacao,'Cotação'));
  const cdi=b.percentualCDI==null||b.percentualCDI===''?null:asNumber(quantityInput(b.percentualCDI,'Percentual CDI'));
  if(cdi!=null&&cdi>10000)throw new Error('Percentual CDI fora do limite.');
  const applied=day(b.dataAplicacao,true),active=b.ativo===false?0:1;
  if(all(db,'SELECT InvestimentoId,Nome,Ticker FROM Investimentos WHERE CarteiraId=?',p.CarteiraId).some(a=>a.InvestimentoId!==id&&(norm(a.Nome)===norm(nome)||(ticker&&norm(a.Ticker)===norm(ticker)))))throw new Error('Já existe um ativo com esse nome ou ticker nesta carteira.');
  if(id){if(old&&old.TipoInvestimento!==tipo)clearCdiPolicy(db,id);if(old&&(old.CotacaoAtual!==quote||old.Ticker!==ticker||old.TipoInvestimento!==tipo))clearQuoteMetadata(db,id);run(db,'UPDATE Investimentos SET Nome=?,Ticker=?,TipoInvestimento=?,Descricao=?,Ativo=?,CotacaoAtual=?,PercentualCDI=?,DataAplicacao=? WHERE InvestimentoId=?',nome,ticker,tipo,desc,active,quote,cdi,applied,id);return id;}
  return Number(run(db,'INSERT INTO Investimentos(CarteiraId,Nome,Ticker,TipoInvestimento,Descricao,DataCriacao,Ativo,CotacaoAtual,PercentualCDI,DataAplicacao) VALUES (?,?,?,?,?,?,?,?,?,?)',p.CarteiraId,nome,ticker,tipo,desc,localTimestamp(),active,quote,cdi,applied).lastInsertRowid);
 });
}
const sortMov=(a:any,b:any)=>takeDay(a.Data).localeCompare(takeDay(b.Data))||a.MovimentacaoId-b.MovimentacaoId;
// Attach legacy avulsos by exact normalized name/ticker only if the match is unique.
// Ambiguous or unmatched entries get their own position instead of being counted twice.
function movementKey(m:any,assets:any[]){
 if(m.InvestimentoId!=null)return 'a:'+m.InvestimentoId;
 const name=norm(m.NomeAvulso);
 const matches=name?assets.filter(a=>a.CarteiraId===m.CarteiraId&&[norm(a.Nome),norm(a.Ticker),a.Ticker?norm(a.Ticker+' - '+a.Nome):''].includes(name)):[];
 return matches.length===1?'a:'+matches[0].InvestimentoId:'v:'+m.CarteiraId+':'+(name||'avulso');
}
function calculate(moves:any[],quote:unknown,asOf:string){
 let qty=0n,cost=0n,income=0n,realized=0n,bought=0n,sold=0n,fees=0n,other=0n;
 const warnings:number[]=[];
 for(const m of [...moves].sort(sortMov)){
  if(takeDay(m.Data)>asOf)continue;
  const t=Number(m.TipoMovimentacao),q=absolute(units(m.Quantidade)),value=BigInt(Math.abs(fromDb(m.ValorTotal)));
  if(t===1){if(q===0n){warnings.push(m.MovimentacaoId);continue;}qty+=q;cost+=value;bought+=value;}
  else if(t===2||t===6){
   if(q===0n||q>qty){warnings.push(m.MovimentacaoId);continue;}
   const basis=roundRatio(cost*q,qty);qty-=q;cost-=basis;realized+=value-basis;sold+=value;
  }else if(proceedsTypes.has(t))income+=value;
  else if(t===7){fees+=value;realized-=value;}
  else other+=value;
 }
 // Unknown value is not a zero price; no fictitious valuation or gain.
 const quoted=quote!=null&&quote!==''&&Number(quote)>=0;
 const current=qty===0n?0:quoted?safe(roundRatio(absolute(units(quote))*qty*100n,SCALE*SCALE)):null;
 return {quantity:asNumber(qty),cost:safe(cost),average:qty?Number(cost)*Number(SCALE)/Number(qty)/100:0,
  current:current!==null&&!warnings.length?current:null,unrealized:current!==null&&!warnings.length?current-safe(cost):null,realized:safe(realized),income:safe(income),
  bought:safe(bought),sold:safe(sold),fees:safe(fees),other:safe(other),warnings};
}
function movementRows(db:DB){return all(db,`SELECT m.*,p.Nome Carteira,a.Nome AtivoNome,a.Ticker,l.Descricao LancamentoDescricao,l.Valor LancamentoValor
 FROM MovimentacoesInvestimento m LEFT JOIN CarteirasInvestimento p ON p.CarteiraId=m.CarteiraId
 LEFT JOIN Investimentos a ON a.InvestimentoId=m.InvestimentoId LEFT JOIN Lancamentos l ON l.LancamentoId=m.LancamentoId
 ORDER BY m.Data DESC,m.MovimentacaoId DESC`);}
function pendingRows(db:DB){return all(db,`SELECT l.LancamentoId,l.Descricao,l.Valor,l.DataLancamento,l.DataPagamento,l.TipoTransacao,c.NomeConta,cat.Nome Categoria,
 COALESCE(k.Status,1) Status FROM Lancamentos l JOIN Categorias cat ON cat.CategoriaId=l.CategoriaId
 LEFT JOIN Contas c ON c.ContaId=l.ContaId LEFT JOIN LancamentosInvestimentoLink k ON k.LancamentoId=l.LancamentoId
 WHERE (instr(lower(cat.Nome),'investimento')>0 OR k.Status=3) AND COALESCE(k.Status,1) IN (1,3)
 AND NOT EXISTS(SELECT 1 FROM MovimentacoesInvestimento m WHERE m.LancamentoId=l.LancamentoId)
 AND l.TipoTransacao IN (1,2) ORDER BY l.DataLancamento DESC,l.LancamentoId DESC`);}
export function investmentsOverview(db:DB,asOf=localDate()){
 ready(db);const portfolios=all(db,'SELECT * FROM CarteirasInvestimento ORDER BY Nome,CarteiraId'),assets=all(db,'SELECT * FROM Investimentos ORDER BY Nome,InvestimentoId').map(a=>({...a,cdiPolicy:cdiPolicy(db,a.InvestimentoId)})),moves=movementRows(db);
 const groups=new Map<string,any[]>(),cdiCache=getCdiCache(db);
 for(const m of moves){const key=movementKey(m,assets);if(!groups.has(key))groups.set(key,[]);groups.get(key)!.push(m);}
 const positions:any[]=assets.map(a=>{
  const key='a:'+a.InvestimentoId,m=groups.get(key)||[];groups.delete(key);
  return {...a,key,carteira:portfolios.find(p=>p.CarteiraId===a.CarteiraId)?.Nome??'Carteira ausente',avulso:false,moveCount:m.length,quoteInfo:quoteMetadata(db,a),cdi:estimateCdi(cdiCandidate(a,m,asOf),cdiCache,asOf),...calculate(m,a.CotacaoAtual,asOf)};
 });
 for(const [key,m] of groups){const a=m[0],p=portfolios.find(p=>p.CarteiraId===a.CarteiraId);positions.push({key,InvestimentoId:null,CarteiraId:a.CarteiraId,Nome:a.NomeAvulso||a.AtivoNome||'Avulso',carteira:p?.Nome??'Carteira ausente',Ativo:1,avulso:true,TipoInvestimento:0,moveCount:m.length,...calculate(m,null,asOf)});}
 return {asOf,portfolios,assets,positions,quoteSchedule:quoteSchedule(db),cdiThrough:cdiCache?.through??null,movements:moves.map(m=>({...m,positionKey:movementKey(m,assets)})),pending:pendingRows(db),types:investmentTypes,movementTypes};
}
// Historical cost and actual cash entries, never today's quote applied to the past.
export function investmentHistory(db:DB,filters:any={},asOf=localDate()){
 const months=Number(filters.months??12);
 if(![6,12,24].includes(months))throw Error('Selecione 6, 12 ou 24 meses.');
 const d=investmentsOverview(db,asOf);
 const wallet=filters.carteira==null||filters.carteira===''?null:idOf(filters.carteira);
 if(wallet!==null&&!d.portfolios.some(p=>p.CarteiraId===wallet))throw Error('Carteira inválida.');
 const positions=d.positions.filter(p=>(wallet===null||p.CarteiraId===wallet));
 const key=String(filters.ativo??'');
 if(key&&!positions.some(p=>p.key===key))throw Error('Ativo inválido para a carteira selecionada.');
 const keys=new Set(positions.filter(p=>!key||p.key===key).map(p=>p.key));
 const grouped=new Map<string,any[]>();
 for(const m of d.movements)if(keys.has(m.positionKey)){const g=grouped.get(m.positionKey)||[];g.push(m);grouped.set(m.positionKey,g);}
 const y=Number(asOf.slice(0,4)),m=Number(asOf.slice(5,7)),rows:any[]=[];
 for(let i=months-1;i>=0;i--){
  const date=new Date(Date.UTC(y,m-1-i,1)),period=date.toISOString().slice(0,7);
  const end=new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+1,0)).toISOString().slice(0,10),cutoff=end<asOf?end:asOf;
  const row={period,cutoff,cost:0,income:0,realized:0,bought:0,sold:0,fees:0,other:0,warnings:0,cumulativeIncome:0,cumulativeRealized:0};
  for(const g of grouped.values()){
   const value=calculate(g,null,cutoff);
   row.cost+=value.cost;row.cumulativeIncome+=value.income;row.cumulativeRealized+=value.realized;row.warnings+=value.warnings.length;
   for(const x of g)if(takeDay(x.Data).slice(0,7)===period&&takeDay(x.Data)<=cutoff){
    const amount=Math.abs(fromDb(x.ValorTotal)),t=Number(x.TipoMovimentacao);
    if(t===1)row.bought+=amount;
    else if(t===2||t===6)row.sold+=amount;
    else if(proceedsTypes.has(t))row.income+=amount;
    else if(t===7)row.fees+=amount;
    else row.other+=amount;
   }
  }
  row.realized=row.cumulativeRealized-(rows.at(-1)?.cumulativeRealized??[...grouped.values()].reduce((sum,g)=>sum+calculate(g,null,new Date(Date.parse(period+'-01')-86400000).toISOString().slice(0,10)).realized,0));
  rows.push(row);
 }
 return {asOf,rows};
}
export function deleteInvestmentRegistry(db:DB,kind:string,id:number){
 ready(db);return atomic(db,()=>{
  if(kind==='portfolios'){
   portfolio(db,id);
   if(one(db,'SELECT 1 FROM Investimentos WHERE CarteiraId=?',id)||one(db,'SELECT 1 FROM MovimentacoesInvestimento WHERE CarteiraId=?',id))throw Error('Carteira possui ativos ou movimentações. Inative-a para preservar o histórico.');
   run(db,'DELETE FROM CarteirasInvestimento WHERE CarteiraId=?',id);
  }else if(kind==='assets'){
   const a=asset(db,id);
   const aliases=[norm(a.Nome),norm(a.Ticker),a.Ticker?norm(a.Ticker+' - '+a.Nome):''].filter(Boolean);
   if(all(db,'SELECT NomeAvulso FROM MovimentacoesInvestimento WHERE CarteiraId=? AND InvestimentoId IS NULL',a.CarteiraId).some(m=>aliases.includes(norm(m.NomeAvulso))))throw Error('Ativo possui possível vínculo avulso. Inative-o para preservar o histórico.');
   const p=investmentsOverview(db).positions.find(a=>a.InvestimentoId===id);
   // Protect linked AND matched legacy avulso movements; deletion must not silently reclassify them.
   if(p?.moveCount)throw Error('Ativo possui movimentações. Inative-o para preservar o histórico.');
   clearQuoteMetadata(db,id);clearCdiPolicy(db,id);run(db,'DELETE FROM Investimentos WHERE InvestimentoId=?',id);
  }else throw Error('Cadastro inválido.');
  return {ok:true};
 });
}
function linkedSource(db:DB,id:number){
 const row=pendingRows(db).find(x=>x.LancamentoId===id);
 if(!row||row.Status!==1)throw new Error('Lançamento não está pendente ou já foi processado. Atualize a tela.');
 return row;
}
function checkPositionHistory(db:DB,key:string,oldWarnings:Set<number>){
 const overview=investmentsOverview(db,'9999-12-31'),pos=overview.positions.find(p=>p.key===key);
 if(pos?.warnings.some((id:number)=>!oldWarnings.has(id)))throw new Error('A operação deixaria uma venda ou resgate sem quantidade suficiente. Confira as movimentações anteriores.');
}
export function saveInvestmentMovement(db:DB,b:any){
 ready(db);return atomic(db,()=>{
  const p=portfolio(db,b.carteira);if(!p.Ativa)throw new Error('Escolha uma carteira ativa.');
  const a=b.ativo?asset(db,b.ativo):null;
  if(a&&(!a.Ativo||a.CarteiraId!==p.CarteiraId))throw new Error('Ativo não pertence à carteira selecionada ou está inativo.');
  const avulso=a?null:label(b.nomeAvulso,200,true);
  const type=Number(b.tipo);
  if(!Object.hasOwn(movementTypes,type)||(a&&type===8))throw new Error('Tipo de movimentação inválido.');
  const source=b.lancamento?idOf(b.lancamento):null,l=source?linkedSource(db,source):null;
  if(l&&((([1,7].includes(type))&&l.TipoTransacao!==2)||(([2,3,4,5,6].includes(type))&&l.TipoTransacao!==1)))throw new Error('O tipo da movimentação não combina com receita/despesa do lançamento.');
  if(l&&l.DataPagamento&&takeDay(l.DataPagamento)>localDate())throw new Error('Pagamento ainda programado. Vincule após a efetivação.');
  const total=l?Math.abs(fromDb(l.Valor)):moneyCents(b.valor);
  if(total<=0)throw new Error('Valor total deve ser maior que zero.');
  const q=positionTypes.has(type)?quantityInput(b.quantidade,'Quantidade'):SCALE;
  if(!q)throw new Error('Informe quantidade maior que zero.');
  const date=day(b.data||localDate())!;
  if(date>localDate())throw new Error('Registre a movimentação na data em que foi efetivamente realizada.');
  const move={InvestimentoId:a?.InvestimentoId??null,CarteiraId:p.CarteiraId,NomeAvulso:avulso};
  const assets=all(db,'SELECT * FROM Investimentos'),key=movementKey(move,assets);
  const prior=investmentsOverview(db,'9999-12-31').positions.find(p=>p.key===key),warnings=new Set<number>(prior?.warnings||[]);
  const id=Number(run(db,'INSERT INTO MovimentacoesInvestimento(InvestimentoId,CarteiraId,LancamentoId,TipoMovimentacao,Data,Quantidade,PrecoUnitario,ValorTotal,Observacao,IsAvulso,NomeAvulso) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
   move.InvestimentoId,p.CarteiraId,source,type,date,asNumber(q),total/100/asNumber(q),decimal(total),label(b.observacao,1000),a?0:1,avulso).lastInsertRowid);
  checkPositionHistory(db,key,warnings);
  if(source){run(db,'INSERT INTO LancamentosInvestimentoLink(LancamentoId,Status,MovimentacaoId,DataProcessamento) VALUES (?,?,?,?) ON CONFLICT(LancamentoId) DO UPDATE SET Status=excluded.Status,MovimentacaoId=excluded.MovimentacaoId,DataProcessamento=excluded.DataProcessamento',source,a?2:4,id,localTimestamp());}
  return id;
 });
}
export function setInvestmentIgnored(db:DB,id:number,ignored:boolean){
 ready(db);return atomic(db,()=>{
  if(ignored){linkedSource(db,id);run(db,'INSERT INTO LancamentosInvestimentoLink(LancamentoId,Status,MovimentacaoId,DataProcessamento) VALUES (?,3,NULL,?) ON CONFLICT(LancamentoId) DO UPDATE SET Status=3,MovimentacaoId=NULL,DataProcessamento=excluded.DataProcessamento',id,localTimestamp());}
  else{const r=run(db,'DELETE FROM LancamentosInvestimentoLink WHERE LancamentoId=? AND Status=3 AND MovimentacaoId IS NULL',id);if(!r.changes)throw new Error('Lançamento não está ignorado.');}
  return {ok:true};
 });
}
export function deleteInvestmentMovement(db:DB,id:number){
 ready(db);return atomic(db,()=>{
  const m=one(db,'SELECT * FROM MovimentacoesInvestimento WHERE MovimentacaoId=?',idOf(id));
  if(!m)throw new Error('Movimentação não encontrada.');
  const key=movementKey(m,all(db,'SELECT * FROM Investimentos'));
  const prior=investmentsOverview(db,'9999-12-31').positions.find(p=>p.key===key),warnings=new Set<number>(prior?.warnings||[]);
  run(db,'DELETE FROM LancamentosInvestimentoLink WHERE MovimentacaoId=?',id);
  run(db,'DELETE FROM MovimentacoesInvestimento WHERE MovimentacaoId=?',id);
  checkPositionHistory(db,key,warnings);
  return {ok:true};
 });
}
