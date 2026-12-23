import {type DB,all,one,run,atomic,localDate,fromDb} from './db.ts';

type Fetcher=typeof fetch;
const quoteKey=(id:number)=>'investmentQuote:'+id;
const cdiKey='investmentCdiDailyV1';
const policyKey=(id:number)=>'investmentCdiPolicy:'+id;
const scheduleKey='investmentQuoteScheduleV1';
function stored(db:DB,key:string):any{
 const r=one(db,'SELECT Valor FROM McaWebConfiguracao WHERE Chave=?',key);
 try{return r?JSON.parse(r.Valor):null;}catch{return null;}
}
function store(db:DB,key:string,v:any){run(db,'INSERT INTO McaWebConfiguracao(Chave,Valor) VALUES (?,?) ON CONFLICT(Chave) DO UPDATE SET Valor=excluded.Valor',key,JSON.stringify(v));}
const ticker=(v:any)=>String(v??'').trim().toUpperCase();
const coins:Record<string,string>={BTC:'bitcoin',ETH:'ethereum',BNB:'binancecoin',ADA:'cardano',XRP:'ripple',SOL:'solana',DOT:'polkadot',DOGE:'dogecoin',AVAX:'avalanche-2',LINK:'chainlink',UNI:'uniswap',ATOM:'cosmos',LTC:'litecoin',BCH:'bitcoin-cash',ALGO:'algorand',VET:'vechain',ICP:'internet-computer',FIL:'filecoin',TRX:'tron',USDT:'tether',USDC:'usd-coin'};
const day=(v:any)=>String(v??'').slice(0,10);
function isDay(s:string){return /^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;}
const shift=(s:string,n:number)=>new Date(Date.parse(s+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
const gap=(a:string,b:string)=>(Date.parse(b)-Date.parse(a))/86400000;
function brDate(s:string){return s.split('-').reverse().join('/');}
function quoteRequest(a:any){
 const t=ticker(a.Ticker);
 if([1,2].includes(a.TipoInvestimento)){const symbol=t.replace(/\.SA$/,'');if(!/^[A-Z]{4}[0-9]{1,2}$/.test(symbol))throw Error('Ticker B3 inválido.');return {provider:'brapi',symbol};}
 if(a.TipoInvestimento===5){
  const id=Object.hasOwn(coins,t)?coins[t]:t.startsWith('CG:')?t.slice(3).toLowerCase():'';
  if(!/^[a-z0-9][a-z0-9-]{0,49}$/.test(id))throw Error('Cripto não reconhecida. Use a cotação manual ou CG: seguido do ID exato do CoinGecko.');
  return {provider:'CoinGecko',symbol:id};
 }
 throw Error('Tipo sem cotação automática.');
}
async function getJson(url:string,headers:Record<string,string>,fetcher:Fetcher){
 const response=await fetcher(url,{headers:{Accept:'application/json',...headers},signal:AbortSignal.timeout(12000),redirect:'error'});
 if(!response.ok){if(response.status===401||response.status===403)throw Error('Provedor recusou o acesso. Verifique a chave e o plano.');if(response.status===429)throw Error('Limite de consultas do provedor atingido.');throw Error('Provedor indisponível (HTTP '+response.status+').');}
 const body=await response.text();
 if(body.length>4_000_000)throw Error('Resposta de mercado excede o limite.');
 return JSON.parse(body);
}
export async function fetchMarketQuote(a:any,fetcher:Fetcher=fetch,keys={brapi:process.env.BRAPI_API_KEY,coingecko:process.env.COINGECKO_DEMO_API_KEY}){
 const {provider,symbol}=quoteRequest(a);let price:any,time:any;
 if(provider==='brapi'){
  const headers:Record<string,string>=keys.brapi?{Authorization:'Bearer '+keys.brapi}:{};
  const j=await getJson('https://brapi.dev/api/quote/'+encodeURIComponent(symbol),headers,fetcher);
  const result=Array.isArray(j?.results)?j.results.find((q:any)=>ticker(q.symbol)===symbol):null;
  if(!result||result.currency!=='BRL')throw Error('Resposta sem o ativo exato em reais.');
  price=result.regularMarketPrice;time=Date.parse(result.regularMarketTime);
 }else{
  const headers:Record<string,string>=keys.coingecko?{'x-cg-demo-api-key':keys.coingecko}:{};
  const q=new URLSearchParams({ids:symbol,vs_currencies:'brl',include_last_updated_at:'true'});
  const j=await getJson('https://api.coingecko.com/api/v3/simple/price?'+q,headers,fetcher);
  price=j?.[symbol]?.brl;time=Number(j?.[symbol]?.last_updated_at)*1000;
 }
 if(typeof price!=='number'||!Number.isFinite(price)||price<=0||price>1e10||price<1e-12||!Number.isFinite(time)||time<Date.UTC(2000,0,1)||time>Date.now()+300000)throw Error('Cotação ou data de mercado inválida.');
 return {price,provider,symbol,marketAt:new Date(time).toISOString(),fetchedAt:new Date().toISOString()};
}
export function quoteMetadata(db:DB,a:any){
 if(!a?.InvestimentoId||a.CotacaoAtual==null)return null;
 const q=stored(db,quoteKey(a.InvestimentoId));
 return q&&q.price===Number(a.CotacaoAtual)&&q.ticker===ticker(a.Ticker)&&q.type===a.TipoInvestimento?q:null;
}
export function clearQuoteMetadata(db:DB,id:number){run(db,'DELETE FROM McaWebConfiguracao WHERE Chave=?',quoteKey(id));}
let refreshing=false;
export async function refreshMarketQuotes(db:DB,wallet:unknown,fetcher:Fetcher=fetch){
 if(refreshing)throw Error('Já existe uma atualização de cotações em andamento.');
 const walletId=wallet==null||wallet===''?null:Number(wallet);
 if(walletId!==null&&(!Number.isSafeInteger(walletId)||walletId<=0||!one(db,'SELECT 1 FROM CarteirasInvestimento WHERE CarteiraId=?',walletId)))throw Error('Carteira inválida.');
 const rows=all(db,`SELECT i.* FROM Investimentos i JOIN CarteirasInvestimento c ON c.CarteiraId=i.CarteiraId
 WHERE i.Ativo=1 AND c.Ativa=1 AND i.TipoInvestimento IN (1,2,5) AND trim(coalesce(i.Ticker,''))<>''`).filter(a=>walletId===null||a.CarteiraId===walletId);
 // Bound provider request volume; the UI can request one portfolio separately.
 if(rows.length>100)throw Error('Mais de 100 ativos ativos. Atualize uma carteira por vez.');
 refreshing=true;
 const results:any[]=[],cache=new Map<string,Promise<any>>();
 try{
  for(let offset=0;offset<rows.length;offset+=4){
   const batch=await Promise.all(rows.slice(offset,offset+4).map(async a=>{
    const result={id:a.InvestimentoId,ticker:ticker(a.Ticker)};
    try{
     const req=quoteRequest(a),key=req.provider+':'+req.symbol;
     if(!cache.has(key))cache.set(key,fetchMarketQuote(a,fetcher));
     const q=await cache.get(key)!;
     atomic(db,()=>{
      const current=one(db,`SELECT i.*,c.Ativa CarteiraAtiva FROM Investimentos i JOIN CarteirasInvestimento c ON c.CarteiraId=i.CarteiraId WHERE i.InvestimentoId=?`,a.InvestimentoId);
      if(!current?.Ativo||!current.CarteiraAtiva||ticker(current.Ticker)!==ticker(a.Ticker)||current.TipoInvestimento!==a.TipoInvestimento||current.CotacaoAtual!==a.CotacaoAtual)throw Error('Cadastro alterado durante a consulta; cotação preservada.');
      const prior=quoteMetadata(db,current);
      if(prior&&prior.marketAt>q.marketAt)throw Error('Provedor retornou uma cotação anterior à armazenada.');
      run(db,'UPDATE Investimentos SET CotacaoAtual=? WHERE InvestimentoId=?',q.price,a.InvestimentoId);
      store(db,quoteKey(a.InvestimentoId),{...q,ticker:ticker(a.Ticker),type:a.TipoInvestimento});
     });
     return {...result,ok:true,provider:q.provider,price:q.price,marketAt:q.marketAt};
    }catch(e:any){return {...result,ok:false,error:e?.name==='TimeoutError'?'Tempo de consulta esgotado.':e?.name==='TypeError'||e?.name==='SyntaxError'?'Resposta do provedor indisponível ou incompatível.':String(e?.message||'Falha na consulta.').slice(0,180)};}
   }));
   results.push(...batch);
  }
  return {updated:results.filter(r=>r.ok).length,failed:results.filter(r=>!r.ok).length,results};
 }finally{refreshing=false;}
}

type DailyRate={date:string,rate:number};
type CdiCache={start:string,end:string,through:string,fetchedAt:string,rates:DailyRate[]};
export function cdiPolicy(db:DB,id:number){
 const p=stored(db,policyKey(id));
 return {tax:['cdb','exempt'].includes(p?.tax)?p.tax:'unknown',fifo:p?.fifo===true,maturity:isDay(p?.maturity??'')?p.maturity:null};
}
export function setCdiPolicy(db:DB,id:number,b:any){
 const a=one(db,'SELECT * FROM Investimentos WHERE InvestimentoId=?',id);
 if(!a||a.TipoInvestimento!==3)throw Error('Escolha um ativo de renda fixa.');
 if(!['unknown','cdb','exempt'].includes(b.tax)||typeof b.fifo!=='boolean'||(b.maturity&&!isDay(b.maturity)))throw Error('Configuração CDI inválida.');
 const policy={tax:b.tax,fifo:b.fifo,maturity:b.maturity||null};store(db,policyKey(id),policy);return policy;
}
export function clearCdiPolicy(db:DB,id:number){run(db,'DELETE FROM McaWebConfiguracao WHERE Chave=?',policyKey(id));}
const lotScale=1000000000000n;
function lotQty(v:any){const n=Number(v);if(!Number.isFinite(n)||n<=0||n>1e10)return 0n;const [a,b]=n.toFixed(12).split('.');return BigInt(a)*lotScale+BigInt(b);}
export function cdiCandidate(a:any,moves:any[],asOf:string){
 if(a.TipoInvestimento!==3||!(Number(a.PercentualCDI)>0))return null;
 const policy=a.cdiPolicy??{tax:'unknown',fifo:false,maturity:null};
 const relevant=moves.filter(m=>day(m.Data)<=asOf).sort((x,y)=>day(x.Data).localeCompare(day(y.Data))||Number(x.MovimentacaoId??0)-Number(y.MovimentacaoId??0));
 if(relevant.some(m=>![1,2,6,7].includes(Number(m.TipoMovimentacao))))return {reason:'Há rendimentos, cupons ou eventos sem base de principal verificável. Confira o extrato.'};
 if(relevant.some(m=>[2,6].includes(Number(m.TipoMovimentacao)))&&!policy.fifo)return {reason:'Há resgates: confirme o controle por quantidade e FIFO nas configurações CDI.'};
 const lots:{date:string,qty:bigint,value:bigint}[]=[];
 for(const m of relevant){
  const t=Number(m.TipoMovimentacao);if(t===7)continue;
  const date=day(m.Data),q=lotQty(m.Quantidade),v=fromDb(m.ValorTotal);
  if(!isDay(date)||!q||v<=0)return {reason:'Confira datas, valores e quantidades dos aportes e resgates.'};
  if(t===1){
   if(policy.maturity&&date>=policy.maturity)return {reason:'Aporte na data de vencimento ou posterior. Confira a configuração.'};
   lots.push({date,qty:q,value:BigInt(v)});
  }else{
   let remaining=q;
   for(const l of lots){if(!remaining)break;if(!l.qty)continue;const take=remaining<l.qty?remaining:l.qty;
    const basis=(l.value*take+l.qty/2n)/l.qty;l.value-=basis;l.qty-=take;remaining-=take;
   }
   if(remaining)return {reason:'Resgates excedem as quantidades registradas. Confira o extrato.'};
  }
 }
 const deposits=lots.filter(l=>l.qty>0n).map(l=>({date:l.date,value:Number(l.value)}));
 if(!deposits.length)return {reason:'Sem aportes remanescentes para estimar.'};
 if(deposits.some(m=>!Number.isSafeInteger(m.value)||m.value<=0))return {reason:'Principal remanescente inválido.'};
 return {deposits,percentage:Number(a.PercentualCDI),policy};
}
// Estimates for the optional Brazilian CDB/RDB regime only. IR on gain after IOF.
// Receita Federal IN 1585/2015 art. 46; Decreto 6.306/2007 IOF annex.
const iofTable=[100,96,93,90,86,83,80,76,73,70,66,63,60,56,53,50,46,43,40,36,33,30,26,23,20,16,13,10,6,3,0];
export function estimatedCdbTaxes(interest:number,days:number){
 const age=Math.max(0,Math.floor(days)),gain=Math.max(0,interest);
 const iof=Math.round(gain*(iofTable[Math.min(30,age)]/100));
 const rate=age<=180?.225:age<=360?.20:age<=720?.175:.15;
 return {iof,ir:Math.round((gain-iof)*rate)};
}
export function estimateCdi(candidate:any,cache:CdiCache|null,asOf:string){
 if(!candidate)return null;
 if(candidate.reason)return {reason:candidate.reason};
 if(!cache||!isDay(cache.through)||cache.through>=asOf)return {reason:'Atualize a série CDI para consultar a estimativa.'};
 const earliest=candidate.deposits.reduce((s:string,m:any)=>m.date<s?m.date:s,asOf);
 if(earliest<cache.start)return {reason:'Série não cobre o primeiro aporte. Atualize o CDI.'};
 const policy=candidate.policy??{tax:'unknown',maturity:null};
 const principal=candidate.deposits.reduce((s:number,m:any)=>s+m.value,0);
 const evaluation=policy.maturity&&policy.maturity<asOf?policy.maturity:asOf;
 const cutoff=cache.through<evaluation?cache.through:shift(evaluation,-1);
 const through=cache.rates.filter(r=>r.date<=cutoff).at(-1)?.date??null;
 if(!through&&earliest<evaluation)return {reason:'Sem observações publicadas até a data de referência.'};
 let gross=0,ir=0,iof=0;
 for(const m of candidate.deposits){
  let factor=1;
  for(const r of cache.rates)if(through&&r.date>=m.date&&r.date<=through)factor*=1+r.rate/100*(candidate.percentage/100);
  const interest=Math.round(m.value*(factor-1));gross+=interest;
  if(policy.tax==='cdb'){const tax=estimatedCdbTaxes(interest,gap(m.date,evaluation));ir+=tax.ir;iof+=tax.iof;}
 }
 const interest=Math.round(gross);
 if(![principal,interest,principal+interest,ir,iof].every(Number.isSafeInteger))return {reason:'Estimativa fora do limite.'};
 const knownTax=policy.tax==='cdb'||policy.tax==='exempt';
 return {principal,interest,estimated:principal+interest,through,fetchedAt:cache.fetchedAt,evaluation,ir:knownTax?ir:null,iof:knownTax?iof:null,net:knownTax?principal+interest-ir-iof:null,maturity:policy.maturity??null,lots:candidate.deposits.length,tax:policy.tax,stale:gap(cache.through,shift(asOf,-1))>7};
}
export function quoteSchedule(db:DB){
 const s=stored(db,scheduleKey);
 return {enabled:s?.enabled===true,hours:[2,6,12,24].includes(s?.hours)?s.hours:24,lastAttempt:s?.lastAttempt??null,lastResult:s?.lastResult??null};
}
export function setQuoteSchedule(db:DB,b:any){
 if(typeof b.enabled!=='boolean'||![2,6,12,24].includes(Number(b.hours)))throw Error('Intervalo de atualização inválido.');
 const s={...quoteSchedule(db),enabled:b.enabled,hours:Number(b.hours)};store(db,scheduleKey,s);return s;
}
export async function scheduledQuoteTick(db:DB,fetcher:Fetcher=fetch,now=Date.now()){
 const s=quoteSchedule(db);
 if(!s.enabled||refreshing||(s.lastAttempt&&now-Date.parse(s.lastAttempt)<s.hours*3600000))return null;
 const lastAttempt=new Date(now).toISOString();store(db,scheduleKey,{...s,lastAttempt});
 let lastResult;
 try{const r=await refreshMarketQuotes(db,null,fetcher);lastResult={updated:r.updated,failed:r.failed};}
 catch{lastResult={error:'Consulta automática não concluída. Tente por carteira.'};}
 // Respect settings changed by the user while the request was active.
 store(db,scheduleKey,{...quoteSchedule(db),lastAttempt,lastResult});return lastResult;
}
export function getCdiCache(db:DB):CdiCache|null{return stored(db,cdiKey);}
let cdiRefreshing=false;
// Daily CDI (SGS 12), not daily Selic (SGS 11). No inferred weekends, future
// rates or fixed annual fallback: only published observations are compounded.
export async function refreshCdi(db:DB,positions:any[],moves:any[],fetcher:Fetcher=fetch,asOf=localDate()){
 if(cdiRefreshing)throw Error('Já existe uma atualização do CDI em andamento.');
 const eligible=positions.filter(a=>a.InvestimentoId!=null&&a.Ativo&&a.TipoInvestimento===3&&Number(a.PercentualCDI)>0).map(a=>cdiCandidate(a,moves.filter(m=>m.positionKey===a.key),asOf)).filter(c=>c&&!('reason' in c)) as {deposits:{date:string,value:number}[],percentage:number}[];
 if(!eligible.length)throw Error('Nenhum ativo de renda fixa com percentual CDI e aportes elegíveis.');
 let start=eligible.flatMap(c=>c.deposits.map(m=>m.date)).sort()[0],end=shift(asOf,-1);
 // Query a short lookback even if today's deposit is the only one.
 if(start>end)start=shift(end,-7);
 if(gap(start,end)>3660)throw Error('Histórico superior a dez anos: confira a posição manualmente.');
 cdiRefreshing=true;
 try{
  const allRates=new Map<string,number>();
  for(let cursor=start;cursor<=end;){
   const stop=shift(cursor,364)<end?shift(cursor,364):end;
   const q=new URLSearchParams({formato:'json',dataInicial:brDate(cursor),dataFinal:brDate(stop)});
   const j=await getJson('https://api.bcb.gov.br/dados/serie/bcdata.sgs.12/dados?'+q,{},fetcher);
   if(!Array.isArray(j))throw Error('Série CDI inválida.');
   for(const r of j){
    const raw=String(r?.data??''),date=raw.split('/').reverse().join('-'),v=String(r?.valor??'');
    if(!/^\d{2}\/\d{2}\/\d{4}$/.test(raw)||!isDay(date)||date<cursor||date>stop||!/^\d+(?:\.\d+)?$/.test(v)||!Number.isFinite(+v)||+v>2||(allRates.has(date)&&allRates.get(date)!==+v))throw Error('Observação CDI inválida. Cache anterior preservado.');
    allRates.set(date,+v);
   }
   cursor=shift(stop,1);
  }
  const rates=[...allRates].map(([date,rate])=>({date,rate})).sort((a,b)=>a.date.localeCompare(b.date));
  if(!rates.length||gap(start,rates[0].date)>7||gap(rates.at(-1)!.date,end)>7||rates.some((r,i)=>i>0&&gap(rates[i-1].date,r.date)>7))throw Error('Histórico CDI vazio ou incompleto. Cache anterior preservado.');
  const through=rates.at(-1)!.date,prior=getCdiCache(db);
  if(prior&&prior.through>through)throw Error('Série anterior à armazenada. Cache preservado.');
  const record={start,end,through,fetchedAt:new Date().toISOString(),rates};
  store(db,cdiKey,record);
  return {through,observations:rates.length};
 }finally{cdiRefreshing=false;}
}
