import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {openDb,accountBalances,one} from '../src/db.ts';
import {savePortfolio,saveInvestmentAsset,saveInvestmentMovement,investmentsOverview} from '../src/investments.ts';
import {fetchMarketQuote,refreshMarketQuotes,refreshCdi,quoteMetadata,getCdiCache,cdiCandidate,estimateCdi} from '../src/market.ts';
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
test('CDI: não estima posições com resgates ou rendimentos registrados e cache sem cobertura',()=>{
 const a={TipoInvestimento:3,PercentualCDI:100};
 const buy={TipoMovimentacao:1,Data:'2020-01-02',ValorTotal:100};
 assert.match((cdiCandidate(a,[buy,{...buy,TipoMovimentacao:6}],'2020-01-05') as any).reason,/resgates/);
 const c=cdiCandidate(a,[buy],'2020-01-05');
 assert.match(estimateCdi(c,null,'2020-01-05')!.reason,/Atualize/);
 assert.match(estimateCdi(c,{start:'2020-01-03',end:'2020-01-04',through:'2020-01-03',fetchedAt:'',rates:[]},'2020-01-05')!.reason,/não cobre/);
});
