import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {openDb,accountBalances,one} from '../src/db.ts';
import {savePortfolio,saveInvestmentAsset,saveInvestmentMovement,investmentsOverview} from '../src/investments.ts';
import {fetchMarketQuote,refreshMarketQuotes,refreshCdi,quoteMetadata,getCdiCache,cdiCandidate,estimateCdi,setCdiPolicy,estimatedCdbTaxes,setQuoteSchedule,quoteSchedule,scheduledQuoteTick} from '../src/market.ts';
const json=(v:any,status=200)=>new Response(JSON.stringify(v),{status});
const marketTime='2020-01-01T17:00:00Z';
const tickerData=(symbol:string,price=21.5,currency='BRL',time=marketTime)=>({results:[{symbol,regularMarketPrice:price,currency,regularMarketTime:time}]});
function setup(t:any){
 const dir=mkdtempSync(join(tmpdir(),'mca-market-')),db=openDb(join(dir,'test.db'));t.after(()=>{db.close();rmSync(dir,{recursive:true,force:true});});
 const carteira=savePortfolio(db,{nome:'Carteira teste'});
 return {db,carteira};
}
test('mercado: brapi usa ticker sem .SA, autenticação por cabeçalho, exige símbolo exato e BRL',async()=>{
 const a={Ticker:'PETR4.SA',TipoInvestimento:2};
 const mock=async(url:any,opts:any)=>{assert.equal(url,'https://brapi.dev/api/quote/PETR4');assert.equal(opts.headers.Authorization,'Bearer teste');return json(tickerData('PETR4'));};
 const q=await fetchMarketQuote(a,mock as any,{brapi:'teste',coingecko:undefined});assert.equal(q.price,21.5);assert.equal(q.provider,'brapi');
 for(const data of [tickerData('VALE3'),tickerData('PETR4',21.5,'USD'),tickerData('PETR4',-1),tickerData('PETR4',21.5,'BRL','invalid')])await assert.rejects(fetchMarketQuote(a,async()=>json(data)),/resposta|Resposta|inválida/);
});
test('mercado: criptomoedas exigem identificação inequívoca, cotação em BRL e data',async()=>{
 const mock=async(url:any,opts:any)=>{const u=new URL(url);assert.equal(u.hostname,'api.coingecko.com');assert.equal(u.searchParams.get('ids'),'bitcoin');assert.equal(u.searchParams.get('vs_currencies'),'brl');assert.equal(opts.headers['x-cg-demo-api-key'],'teste');return json({bitcoin:{brl:123.456,last_updated_at:1577898000}});};
 const q=await fetchMarketQuote({Ticker:'BTC',TipoInvestimento:5},mock as any,{brapi:undefined,coingecko:'teste'});assert.equal(q.price,123.456);assert.equal(q.provider,'CoinGecko');
 await assert.rejects(fetchMarketQuote({Ticker:'UNKNOWN',TipoInvestimento:5},mock as any),/não reconhecida/);
});
test('mercado: falha preserva preço, sucesso registra fonte e data, edição manual limpa metadado',async t=>{
 const {db,carteira}=setup(t),a=saveInvestmentAsset(db,{carteira,nome:'Ação teste',tipo:2,ticker:'TEST3',cotacao:'12.50'}),b=saveInvestmentAsset(db,{carteira,nome:'Outro teste',tipo:1,ticker:'XXXX11',cotacao:'5'});
 const initial=accountBalances(db);
 const mock=async(url:any)=>url.endsWith('TEST3')?json(tickerData('TEST3')):json({},429);
 const r=await refreshMarketQuotes(db,carteira,mock as any);assert.equal(r.updated,1);assert.equal(r.failed,1);
 const d=investmentsOverview(db);assert.equal(d.positions.find(p=>p.InvestimentoId===a).CotacaoAtual,21.5);assert.equal(d.positions.find(p=>p.InvestimentoId===a).quoteInfo.provider,'brapi');assert.equal(d.positions.find(p=>p.InvestimentoId===b).CotacaoAtual,5);
 assert.deepEqual(accountBalances(db),initial);
 const stale=await refreshMarketQuotes(db,carteira,async()=>json(tickerData('TEST3',1,'BRL','2019-01-01T17:00:00Z')));
 assert.equal(stale.updated,0);assert.equal(one(db,'SELECT CotacaoAtual FROM Investimentos WHERE InvestimentoId=?',a).CotacaoAtual,21.5);
 saveInvestmentAsset(db,{carteira,nome:'Ação teste',tipo:2,ticker:'TEST3',cotacao:'20'},a);assert.equal(quoteMetadata(db,one(db,'SELECT * FROM Investimentos WHERE InvestimentoId=?',a)),null);
});
test('mercado: edição durante consulta preserva cotação manual',async t=>{
 const {db,carteira}=setup(t),a=saveInvestmentAsset(db,{carteira,nome:'Ação teste',tipo:2,ticker:'TEST3',cotacao:'12'});
 const r=await refreshMarketQuotes(db,carteira,async()=>{saveInvestmentAsset(db,{carteira,nome:'Ação teste',tipo:2,ticker:'TEST3',cotacao:'15'},a);return json(tickerData('TEST3'));});
 assert.equal(r.updated,0);assert.equal(one(db,'SELECT CotacaoAtual FROM Investimentos WHERE InvestimentoId=?',a).CotacaoAtual,15);
});
test('CDI: série 12, capitalização diária de cada aporte, sem misturar caixa e proventos',async t=>{
 const {db,carteira}=setup(t),a=saveInvestmentAsset(db,{carteira,nome:'CDB teste',tipo:3,percentualCDI:'120'});
 saveInvestmentMovement(db,{carteira,ativo:a,tipo:1,quantidade:'1',valor:'1000',data:'2020-01-02'});
 saveInvestmentMovement(db,{carteira,ativo:a,tipo:1,quantidade:'1',valor:'500',data:'2020-01-03'});
 const d=investmentsOverview(db,'2020-01-04');
 const f=async(url:any)=>{const u=new URL(url);assert.match(u.pathname,/sgs\.12\/dados$/);assert.equal(u.searchParams.get('dataInicial'),'02/01/2020');assert.equal(u.searchParams.get('dataFinal'),'03/01/2020');return json([{data:'02/01/2020',valor:'0.050000'},{data:'03/01/2020',valor:'0.060000'}]);};
 const initial=accountBalances(db);const r=await refreshCdi(db,d.positions,d.movements,f as any,'2020-01-04');assert.equal(r.through,'2020-01-03');
 const p=investmentsOverview(db,'2020-01-04').positions[0];
 const expected=Math.round(100000*((1+.0005*1.2)*(1+.0006*1.2)-1)+50000*.0006*1.2);
 assert.equal(p.cdi.principal,150000);assert.equal(p.cdi.interest,expected);assert.equal(p.cdi.estimated,150000+expected);assert.equal(p.income,0);assert.equal(p.current,null);assert.deepEqual(accountBalances(db),initial);
 const cache=getCdiCache(db);await assert.rejects(refreshCdi(db,d.positions,d.movements,async()=>json([{data:'03/01/2020',valor:'garbage'}]),'2020-01-04'),/inválida/);assert.deepEqual(getCdiCache(db),cache);
});
test('CDI: exige confirmação FIFO para resgates e cache com cobertura',()=>{
 const a={TipoInvestimento:3,PercentualCDI:100};
 const buy={TipoMovimentacao:1,Data:'2020-01-02',ValorTotal:100,Quantidade:1};
 assert.match((cdiCandidate(a,[buy,{...buy,TipoMovimentacao:6}],'2020-01-05') as any).reason,/resgates/);
 const c=cdiCandidate(a,[buy],'2020-01-05');
 assert.match(estimateCdi(c,null,'2020-01-05')!.reason,/Atualize/);
 assert.match(estimateCdi(c,{start:'2020-01-03',end:'2020-01-04',through:'2020-01-03',fetchedAt:'',rates:[]},'2020-01-05')!.reason,/não cobre/);
});

test('CDI: lotes FIFO confirmados após resgate parcial e total, sem deduzir valor líquido de resgate do principal',()=>{
 const a={TipoInvestimento:3,PercentualCDI:100,cdiPolicy:{tax:'cdb',fifo:true,maturity:null}};
 const moves=[{TipoMovimentacao:1,Data:'2020-01-01',Quantidade:10,ValorTotal:1000},{TipoMovimentacao:1,Data:'2020-01-03',Quantidade:5,ValorTotal:800},{TipoMovimentacao:6,Data:'2020-01-04',Quantidade:12,ValorTotal:1500}];
 const c:any=cdiCandidate(a,moves,'2020-01-05');assert.deepEqual(c.deposits,[{date:'2020-01-03',value:48000}]);
 const cache={start:'2020-01-01',end:'2020-01-04',through:'2020-01-04',fetchedAt:'',rates:[{date:'2020-01-03',rate:1},{date:'2020-01-04',rate:1}]};
 const r=estimateCdi(c,cache,'2020-01-05')!;assert.equal(r.principal,48000);assert.equal(r.interest,965);assert.equal(r.iof,897);assert.equal(r.ir,15);assert.equal(r.net,48053);
 const full={TipoMovimentacao:6,Data:'2020-01-05',Quantidade:3,ValorTotal:500};
 assert.match((cdiCandidate(a,[...moves,full],'2020-01-05') as any).reason,/Sem aportes/);
 assert.match((cdiCandidate(a,[...moves,{...full,Quantidade:4}],'2020-01-05') as any).reason,/excedem/);
 assert.match((cdiCandidate(a,[...moves,{...full,TipoMovimentacao:5}],'2020-01-05') as any).reason,/rendimentos/);
});
test('CDI: IR por faixa, IOF regressivo e IR apenas sobre rendimento líquido de IOF',()=>{
 for(const [days,ir] of [[180,2250],[181,2000],[360,2000],[361,1750],[720,1750],[721,1500]])assert.deepEqual(estimatedCdbTaxes(10000,days),{iof:0,ir});
 assert.deepEqual(estimatedCdbTaxes(10000,1),{iof:9600,ir:90});
 assert.deepEqual(estimatedCdbTaxes(10000,29),{iof:300,ir:2183});
 assert.deepEqual(estimatedCdbTaxes(10000,30),{iof:0,ir:2250});
 assert.deepEqual(estimatedCdbTaxes(0,1),{iof:0,ir:0});
});
test('CDI: vencimento limita capitalização, regime desconhecido não inventa imposto e isenção é explícita',t=>{
 const {db,carteira}=setup(t),id=saveInvestmentAsset(db,{carteira,nome:'Renda fixa',tipo:3,percentualCDI:'100'});
 saveInvestmentMovement(db,{carteira,ativo:id,tipo:1,quantidade:'1',valor:'1000',data:'2020-01-01'});
 const cache={start:'2020-01-01',end:'2020-01-04',through:'2020-01-04',fetchedAt:'',rates:[{date:'2020-01-01',rate:1},{date:'2020-01-02',rate:1},{date:'2020-01-04',rate:1}]};
 const evaluate=()=>{const d=investmentsOverview(db,'2020-01-05');return estimateCdi(cdiCandidate(d.positions[0],d.movements,'2020-01-05'),cache,'2020-01-05')!;};
 assert.equal(evaluate().net,null);
 assert.throws(()=>setCdiPolicy(db,id,{tax:'cdb',fifo:false,maturity:'2020-02-30'}),/inválida/);
 setCdiPolicy(db,id,{tax:'exempt',fifo:false,maturity:'2020-01-03'});
 const r=evaluate();assert.equal(r.through,'2020-01-02');assert.equal(r.net,102010);assert.equal(r.iof,0);assert.equal(r.ir,0);
 setCdiPolicy(db,id,{tax:'cdb',fifo:false,maturity:'2020-01-03'});const taxable=evaluate();assert.equal(taxable.evaluation,'2020-01-03');assert.ok(taxable.net!<taxable.estimated!);
});
test('mercado automático: opt-in persistido, intervalo, reconsulta após falha e desativação',async t=>{
 const {db,carteira}=setup(t);saveInvestmentAsset(db,{carteira,nome:'Ação',tipo:2,ticker:'TEST3'});
 const now=Date.parse('2020-01-01T20:00:00Z');let requests=0;const mock=async()=>{requests++;return json({},429);};
 assert.equal(await scheduledQuoteTick(db,mock as any,now),null);assert.equal(requests,0);
 setQuoteSchedule(db,{enabled:true,hours:6});
 const result=await scheduledQuoteTick(db,mock as any,now);assert.deepEqual(result,{updated:0,failed:1});assert.equal(requests,1);
 assert.equal(await scheduledQuoteTick(db,mock as any,now+3590000),null);
 assert.deepEqual(quoteSchedule(db).lastResult,result);
 await scheduledQuoteTick(db,mock as any,now+6*3600000);assert.equal(requests,2);
 setQuoteSchedule(db,{enabled:false,hours:6});assert.equal(await scheduledQuoteTick(db,mock as any,now+24*3600000),null);assert.equal(requests,2);
 assert.throws(()=>setQuoteSchedule(db,{enabled:true,hours:0}),/inválido/);
});
