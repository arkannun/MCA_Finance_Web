import {monthlySummary} from './monthly-summary.ts';
import {offlineCatalog,syncOffline,cancelOffline} from './db.ts';
import {systemDiagnostics} from './diagnostics.ts';
import {getCatalogImage} from './catalog-images.ts';
import {catalogDeletionPreview,catalogDelete,catalogCsv} from './catalog-deletion.ts';
import {balanceHistory,balanceCsv,ledgerReview,ledgerReviewCsv} from './balance-history.ts';
import {AuditStore,auditRoute,auditSource} from './audit.ts';
import {reportQuery,reportCsv} from './report-export.ts';
import {buildReportPdf} from './report-pdf.ts';
import {buildSpecializedPdf} from './specialized-pdf.ts';
import {ledgerPresets,saveLedgerPreset,deleteLedgerPreset} from './ledger-presets.ts';
import {householdOverview,saveHouseholdRule,deleteHouseholdRule} from './household.ts';
import {automaticRules,findSuggestions,saveAutomaticRule,deleteAutomaticRules} from './db.ts';
import {createServer} from 'node:http';
import {readFileSync, writeFileSync, existsSync, mkdirSync, statSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {randomBytes,scryptSync,timingSafeEqual,randomUUID} from 'node:crypto';
import {networkInterfaces} from 'node:os';
import {createServer as httpsServer} from 'node:https';
import {createReadStream} from 'node:fs';
import {pipeline} from 'node:stream/promises';
import {BackupManager} from './backups.ts';
import {NotificationManager,saveNotificationRule,deleteNotificationRule} from './notifications.ts';
import {ruleDeletionPreview,ruleDeletionApply,duplicateSuggestionGroups,suggestionMergePreview,suggestionMergeApply,legacyTransferPreview,legacyTransferApply,root,openDb,getLookups,transactions,transactionById,dashboard,accountBalances,createTransaction,updateTransaction,markPaid,deleteTransaction,saveAccount,saveCategory,saveSubcategory,seedDemo,all,run,one,tableExists,localDate,isOrigin,listRecurrences,createRecurrence,updateRecurrence,setRecurrenceActive,recurrenceAuto,setRecurrenceAuto,recurrencePeriods,generateRecurrences,selectionPreview,advancedTransactions,bulkEditPreview,bulkEditApply,listBudgets,saveBudget,setBudgetActive,financialReport,cardStatements,saveCardCycle,createCardPurchase,closeCardInvoice,reopenCardInvoice,registerCardPayment,editCardExternalPayment,cancelCardExternalPayment,moveCardPayment,changeCardPaymentDate,cardAdvancePreview,cardAdvanceApply,classificationPreview,classificationApply,saveAccountType,reorderAccounts} from './db.ts';
import {investmentsOverview,savePortfolio,saveInvestmentAsset,saveInvestmentMovement,setInvestmentIgnored,deleteInvestmentMovement,investmentHistory,deleteInvestmentRegistry} from './investments.ts';
import {worksOverview,searchWorkExpenses,saveWork,deleteWork,saveWorkRegistry,deleteWorkRegistry,saveWorkExpense,saveWorkLocal,deleteWorkLocal} from './works.ts';
import {vehiclesOverview,searchVehicleEntries,saveVehicle,setVehiclePrimary,deleteVehicle,previewVehicleAssignment,applyVehicleAssignment,saveVehicleHistory,deleteVehicleHistory,completeFuel,saveRecharge,deleteRecharge,saveFuelExtra,deleteFuelExtra} from './vehicles.ts';
import {refreshMarketQuotes,refreshCdi,setCdiPolicy,setQuoteSchedule,scheduledQuoteTick} from './market.ts';
const args=process.argv.slice(2);
const lan=args.includes('--lan'),demo=args.includes('--demo');
const data=resolve(process.env.MCA_DATA_DIR||join(root,'data'));
mkdirSync(data,{recursive:true});
const livePath=join(data,demo?'demo.db':'financeiro.db');
const db=openDb(livePath);
const audit=new AuditStore(data,demo);
const backups=new BackupManager(data,demo),notifier=new NotificationManager(data,demo);
const secure=args.includes('--https');
let restoring=false,activeRequests=0,activeJobs=0;
if(demo)seedDemo(db);
const authFile=join(data,'auth.json');
let auth:any;
if(existsSync(authFile))auth=JSON.parse(readFileSync(authFile,'utf8'));
else {
 const pass=randomBytes(12).toString('base64url');const salt=randomBytes(16).toString('hex');
 auth={salt,hash:scryptSync(pass,salt,64).toString('hex')};
 writeFileSync(authFile,JSON.stringify(auth),{mode:0o600,flag:'wx'});
 console.log('\nSENHA INICIAL (guarde em local seguro): '+pass+'\n');
}
const sessions=new Map<string,number>();
let attempts=new Map<string,{count:number,until:number}>();
function autoAudit(area:'recurrences'|'backups'|'investments',result:'ok'|'failed'){try{audit.automatic(area,result);}catch{console.error('Não foi possível registrar a rotina na auditoria.');}}
function recurringTick(){if(!restoring&&recurrenceAuto(db)){try{const r=generateRecurrences(db);if(r.generated)autoAudit('recurrences','ok');}catch{autoAudit('recurrences','failed');console.error('Não foi possível executar a geração automática de recorrências.');}}}
recurringTick();setInterval(recurringTick,300000).unref();
function job(fn:()=>Promise<any>){if(restoring)return;activeJobs++;Promise.resolve().then(fn).catch(()=>console.error('Falha em rotina automática.')).finally(()=>activeJobs--);}
function marketTick(){if(!demo)job(async()=>{try{const r=await scheduledQuoteTick(db);if(r)autoAudit('investments','error' in r||Number(r.failed)>0?'failed':'ok');}catch(e){autoAudit('investments','failed');throw e;}});}
function localTick(){job(async()=>{try{if(await backups.tick(db))autoAudit('backups','ok');}catch(e){autoAudit('backups','failed');throw e;}});job(()=>notifier.tick(db));}
localTick();setInterval(localTick,60000).unref();
marketTick();setInterval(marketTick,60000).unref();
const port=Number(process.env.MCA_PORT||8787);
const mime:any={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.ico':'image/x-icon','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png'};
const staticFiles:any={'/':'index.html','/app.js':'app.js','/installment-preview.js':'installment-preview.js','/card-cycle.js':'card-cycle.js','/br-dates.js':'br-dates.js','/style.css':'style.css','/offline.html':'offline.html','/offline.js':'offline.js','/offline-core.js':'offline-core.js','/offline.css':'offline.css','/sw.js':'sw.js','/manifest.webmanifest':'manifest.webmanifest','/icon-192.png':'icon-192.png','/icon-512.png':'icon-512.png'};
// HTML and the service worker reference release-specific asset paths. A
// previously installed worker cannot substitute an older cached module for them.
const releaseVersion=String(JSON.parse(readFileSync(join(root,'package.json'),'utf8')).version);
const assetPrefix='/assets/'+releaseVersion+'/';
const versionedAssets=new Set(['app.js','style.css','offline.js','offline.css','offline-core.js','installment-preview.js','card-cycle.js','br-dates.js']);
const releaseTemplates=new Set(['index.html','offline.html','sw.js']);
function publicFile(path:string){
 if(path.startsWith(assetPrefix)){const name=path.slice(assetPrefix.length);return versionedAssets.has(name)?name:null;}
 return staticFiles[path]||null;
}
function json(res:any,status:number,payload:any){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(payload));}
function session(req:any){const token=(req.headers.cookie||'').match(/(?:^|; )mca_session=([a-f0-9]+)/)?.[1];return token&&((sessions.get(token)||0)>Date.now())?token:null;}
async function body(req:any){let size=0,parts:Buffer[]=[];for await(const chunk of req){size+=chunk.length;if(size>1048576)throw new Error('Requisição muito grande.');parts.push(chunk);}return JSON.parse(Buffer.concat(parts).toString()||'{}');}
function sameOrigin(req:any){const origin=req.headers.origin;if(!origin)return false;return origin===(secure?'https://':'http://')+req.headers.host;}
function protectedConnection(req:any){if(req.socket.encrypted)return true;const address=req.socket.remoteAddress;return ['127.0.0.1','::1','::ffff:127.0.0.1'].includes(address)&&['localhost','127.0.0.1','[::1]'].includes(new URL('http://'+req.headers.host).hostname);}
function requireProtected(req:any){if(!protectedConnection(req))throw Error('Esta operação exige HTTPS confiável ou acesso local pelo computador servidor (localhost).');}
function verifyPassword(b:any){const p=String(b.password||'');if(p.length>200||!timingSafeEqual(scryptSync(p,auth.salt,64),Buffer.from(auth.hash,'hex')))throw Error('Senha atual incorreta.');}
function trackAudit(req:any,res:any,method:string,path:string){
 const info=auditRoute(method,path);if(!info)return true;
 let id:number;
 try{id=audit.begin(info,auditSource(req.socket.remoteAddress));}
 catch{console.error('Não foi possível iniciar o registro de auditoria.');json(res,503,{error:'Auditoria indisponível. A operação não foi iniciada.'});return false;}
 let settled=false;
 const settle=(finished:boolean)=>{if(settled)return;settled=true;try{const status=res.statusCode;audit.finish(id,finished?(status<400?'ok':status<500?'rejected':'failed'):'interrupted',finished?status:null);}catch{console.error('Não foi possível finalizar o registro de auditoria.');}};
 res.once('finish',()=>settle(true));res.once('close',()=>settle(res.writableFinished));return true;
}
const handler=async(req:any,res:any)=>{
 activeRequests++;
 res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('X-Frame-Options','DENY');res.setHeader('Referrer-Policy','no-referrer');
 res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
 const url=new URL(req.url||'/','http://localhost');const path=url.pathname;const method=req.method;
 try{
  if(method==='GET'){const file=publicFile(path);if(file){const ext=file.slice(file.lastIndexOf('.')),bytes=readFileSync(join(root,'public',file));res.writeHead(200,{'Content-Type':mime[ext],'Cache-Control':'no-cache'});res.end(releaseTemplates.has(file)?bytes.toString('utf8').replaceAll('__MCA_VERSION__',releaseVersion):bytes);return;}}
  if(restoring&&path.startsWith('/api/'))return json(res,503,{error:'Restauração em andamento. Aguarde.'});
  if(!path.startsWith('/api/'))return json(res,404,{error:'Página não encontrada.'});
  if(!['GET','HEAD'].includes(method!)&&!sameOrigin(req))return json(res,403,{error:'Origem não autorizada.'});
  if(path==='/api/login'&&method==='POST'){
   const ip=req.socket.remoteAddress||'local';const old=attempts.get(ip);if(old&&old.until>Date.now()&&old.count>=6)return json(res,429,{error:'Muitas tentativas. Tente novamente em 5 minutos.'});
   if(!trackAudit(req,res,method,path))return;
   const b=await body(req);const p=String(b.password||'');const ok=p.length<=200&&timingSafeEqual(scryptSync(p,auth.salt,64),Buffer.from(auth.hash,'hex'));
   if(!ok){attempts.set(ip,{count:old&&old.until>Date.now()?old.count+1:1,until:Date.now()+300000});return json(res,401,{error:'Senha incorreta.'});}
   attempts.delete(ip);const token=randomBytes(32).toString('hex');sessions.set(token,Date.now()+12*3600000);res.setHeader('Set-Cookie',`mca_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=43200${secure?'; Secure':''}`);return json(res,200,{ok:true,demo});
  }
  const token=session(req);
  if(!token)return json(res,401,{error:'Faça login para continuar.'});
  if(path!=='/api/audit/export'&&!trackAudit(req,res,method,path))return;
  if(path==='/api/audit'&&method==='GET'){requireProtected(req);return json(res,200,audit.query(Object.fromEntries(url.searchParams)));}
  if(path==='/api/audit/export'&&method==='GET'){
   // Assemble the CSV before creating its own audit entry, so the download never contains itself as pending.
   let csv:string;
   try{requireProtected(req);csv=audit.csv(Object.fromEntries(url.searchParams));}
   catch(e){if(!trackAudit(req,res,method,path))return;throw e;}
   if(!trackAudit(req,res,method,path))return;
   const file=Buffer.from(csv,'utf8');res.writeHead(200,{'Content-Type':'text/csv; charset=utf-8','Content-Disposition':'attachment; filename="MCA-Auditoria.csv"','Content-Length':file.length,'Cache-Control':'no-store'});res.end(file);return;
  }
  if(path==='/api/monthly-summary'&&method==='GET')return json(res,200,monthlySummary(db,Object.fromEntries(url.searchParams)));
  if(path==='/api/offline/catalog'&&method==='GET'){requireProtected(req);return json(res,200,offlineCatalog(db,demo));}
  if(path==='/api/offline/cancel'&&method==='POST'){requireProtected(req);return json(res,200,cancelOffline(db,await body(req),demo));}
  if(path==='/api/offline/sync'&&method==='POST'){requireProtected(req);return json(res,200,syncOffline(db,await body(req),demo));}
  if(path==='/api/session')return json(res,200,{ok:true,demo});
  if(path==='/api/logout'&&method==='POST'){sessions.delete(token);res.setHeader('Set-Cookie','mca_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0'+(secure?'; Secure':''));return json(res,200,{ok:true});}
  if(path==='/api/password'&&method==='POST'){
   const b=await body(req);const old=String(b.atual||''),next=String(b.nova||'');if(old.length>200||!timingSafeEqual(scryptSync(old,auth.salt,64),Buffer.from(auth.hash,'hex')))throw new Error('Senha atual incorreta.');
   if(next.length<12||next.length>200)throw new Error('Use uma senha entre 12 e 200 caracteres.');
   const salt=randomBytes(16).toString('hex');auth={salt,hash:scryptSync(next,salt,64).toString('hex')};writeFileSync(authFile,JSON.stringify(auth),{mode:0o600});sessions.clear();return json(res,200,{ok:true});
  }
  const period=url.searchParams.get('period')||localDate().slice(0,7);const display=url.searchParams.get('display')==='1';
  if(path==='/api/household'&&method==='GET')return json(res,200,householdOverview(db,period));
  if(path==='/api/household/rules'&&method==='PUT')return json(res,200,saveHouseholdRule(db,await body(req)));
  if(path==='/api/household/rules'&&method==='DELETE')return json(res,200,deleteHouseholdRule(db,await body(req)));
  if(path==='/api/vehicles'&&method==='GET')return json(res,200,vehiclesOverview(db,{id:url.searchParams.get('id'),from:url.searchParams.get('from'),to:url.searchParams.get('to')}));
  if(path==='/api/vehicles/search'&&method==='GET')return json(res,200,searchVehicleEntries(db,url.searchParams.get('q'),url.searchParams.get('expenses')==='1'));
  if(path==='/api/vehicles/assign-preview'&&method==='POST')return json(res,200,previewVehicleAssignment(db,await body(req)));
  if(path==='/api/vehicles/assign-apply'&&method==='POST')return json(res,200,applyVehicleAssignment(db,await body(req)));
  if(path==='/api/vehicles'&&method==='POST')return json(res,201,{id:saveVehicle(db,await body(req))});
  const vehMatch=path.match(/^\/api\/vehicles\/(\d+)(?:\/(primary|fuel|maintenance|fuel-pending|charge|fuel-extra)(?:\/(\d+))?)?$/);
  if(vehMatch){
   const v=Number(vehMatch[1]),type=vehMatch[2],n=vehMatch[3]?Number(vehMatch[3]):undefined;
   if(!type&&method==='PUT')return json(res,200,{id:saveVehicle(db,await body(req),v)});
   if(!type&&method==='DELETE')return json(res,200,deleteVehicle(db,v));
   if(type==='primary'&&!n&&method==='PUT')return json(res,200,setVehiclePrimary(db,v));
   if(type==='fuel-pending'&&n&&method==='PUT')return json(res,200,completeFuel(db,v,n,await body(req)));
   if(type==='fuel-extra'){
    if((method==='POST'&&!n)||(method==='PUT'&&n))return json(res,n?200:201,{id:saveFuelExtra(db,v,await body(req),n)});
    if(method==='DELETE'&&n)return json(res,200,deleteFuelExtra(db,v,n));
   }
   if(type==='charge'){
    if((method==='POST'&&!n)||(method==='PUT'&&n))return json(res,n?200:201,{id:saveRecharge(db,v,await body(req),n)});
    if(method==='DELETE'&&n)return json(res,200,deleteRecharge(db,v,n));
   }
   if(type==='fuel'||type==='maintenance'){
    if((method==='POST'&&!n)||(method==='PUT'&&n))return json(res,n?200:201,{id:saveVehicleHistory(db,v,type,await body(req),n)});
    if(method==='DELETE'&&n)return json(res,200,deleteVehicleHistory(db,v,type,n));
   }
  }
  if(path==='/api/works'&&method==='GET')return json(res,200,worksOverview(db,url.searchParams.get('id')));
  if(path==='/api/works/search'&&method==='GET')return json(res,200,searchWorkExpenses(db,url.searchParams.get('q')));
  if(path==='/api/works'&&method==='POST')return json(res,201,{id:saveWork(db,await body(req))});
  const workMatch=path.match(/^\/api\/works\/(\d+)(?:\/(workers|categories|expenses|local|worker)(?:\/(\d+))?)?$/);
  if(workMatch){
   const p=Number(workMatch[1]),type=workMatch[2],n=workMatch[3]?Number(workMatch[3]):undefined;
   if(!type&&method==='PUT')return json(res,200,{id:saveWork(db,await body(req),p)});
   if(!type&&method==='DELETE'){
    const b=await body(req),w=one(db,'SELECT * FROM Obras WHERE ObraId=?',p);
    if(!w||w.Ativa||b.confirmName!==w.Nome)throw Error('Encerre a obra e confirme o nome exato antes de excluir.');
    await backups.create(db,'pre-change');
    return json(res,200,deleteWork(db,p,b));
   }
   if(type==='expenses'&&!n&&method==='PUT')return json(res,200,saveWorkExpense(db,p,await body(req)));
   if(type==='workers'||type==='categories'){
    if((method==='POST'&&!n)||(method==='PUT'&&n))return json(res,n?200:201,{id:saveWorkRegistry(db,p,type,await body(req),n)});
    if(method==='DELETE'&&n)return json(res,200,deleteWorkRegistry(db,p,type,n));
   }
   if(type==='local'||type==='worker'){
    if((method==='POST'&&!n)||(method==='PUT'&&n))return json(res,n?200:201,{id:saveWorkLocal(db,p,type,await body(req),n)});
    if(method==='DELETE'&&n)return json(res,200,deleteWorkLocal(db,p,type,n));
   }
  }
  if(path==='/api/investments/quotes'&&method==='POST'){const b=await body(req);return json(res,200,await refreshMarketQuotes(db,b.carteira));}
  if(path==='/api/investments/cdi'&&method==='POST'){const inv=investmentsOverview(db);return json(res,200,await refreshCdi(db,inv.positions,inv.movements));}
  if(path==='/api/investments/history'&&method==='GET')return json(res,200,investmentHistory(db,{carteira:url.searchParams.get('carteira'),ativo:url.searchParams.get('ativo'),months:url.searchParams.get('months')??12}));
  if(path==='/api/investments/quote-schedule'&&method==='PUT'){const b=await body(req);if(demo&&b.enabled)throw Error('A atualização automática não é ativada na demonstração.');return json(res,200,setQuoteSchedule(db,b));}
  if(path==='/api/investments'&&method==='GET')return json(res,200,investmentsOverview(db));
  if(path==='/api/investments/portfolios'&&method==='POST')return json(res,201,{id:savePortfolio(db,await body(req))});
  if(path==='/api/investments/assets'&&method==='POST')return json(res,201,{id:saveInvestmentAsset(db,await body(req))});
  if(path==='/api/investments/movements'&&method==='POST')return json(res,201,{id:saveInvestmentMovement(db,await body(req))});
  const invMatch=path.match(/^\/api\/investments\/(portfolios|assets|movements|pending|cdi-policy)\/(\d+)$/);
  if(invMatch){
   const [,kind,id]=invMatch,n=Number(id);
   if(kind==='cdi-policy'&&method==='PUT')return json(res,200,setCdiPolicy(db,n,await body(req)));
   if(['assets','portfolios'].includes(kind)&&method==='DELETE')return json(res,200,deleteInvestmentRegistry(db,kind,n));
   if(kind==='portfolios'&&method==='PUT')return json(res,200,{id:savePortfolio(db,await body(req),n)});
   if(kind==='assets'&&method==='PUT')return json(res,200,{id:saveInvestmentAsset(db,await body(req),n)});
   if(kind==='movements'&&method==='DELETE')return json(res,200,deleteInvestmentMovement(db,n));
   if(kind==='pending'&&method==='PATCH'){const b=await body(req);if(typeof b.ignorado!=='boolean')throw new Error('Informe o status.');return json(res,200,setInvestmentIgnored(db,n,b.ignorado));}
  }
  if(path==='/api/lookups'&&method==='GET')return json(res,200,getLookups(db));
  if(path==='/api/dashboard'&&method==='GET')return json(res,200,dashboard(db,period,display));
  const cardMatch=path.match(/^\/api\/cards\/(\d+)\/(cycle|purchase|close|reopen|payment|payment-edit|payment-cancel|payment-move|payment-date|advance-preview|advance-apply)$/);
  if(cardMatch){
   const id=Number(cardMatch[1]),action=cardMatch[2];
   if(action==='cycle'&&method==='PUT')return json(res,200,saveCardCycle(db,id,await body(req)));
   if(method==='POST'){
    const b=await body(req);
    if(action==='purchase')return json(res,201,createCardPurchase(db,id,b));
    if(action==='close')return json(res,200,closeCardInvoice(db,id,b));
    if(action==='reopen')return json(res,200,reopenCardInvoice(db,id,b));
    if(action==='payment')return json(res,201,registerCardPayment(db,id,b));
    if(action==='payment-edit')return json(res,200,editCardExternalPayment(db,id,b));
    if(action==='payment-cancel')return json(res,200,cancelCardExternalPayment(db,id,b));
    if(action==='payment-move')return json(res,200,moveCardPayment(db,id,b));
    if(action==='payment-date')return json(res,200,changeCardPaymentDate(db,id,b));
    if(action==='advance-preview')return json(res,200,cardAdvancePreview(db,id,b));
    if(action==='advance-apply')return json(res,200,cardAdvanceApply(db,id,b));
   }
  }
  if(path==='/api/cards'&&method==='GET')return json(res,200,cardStatements(db,{period,months:url.searchParams.get('months')??12,base:url.searchParams.get('base')||'exibicao'}));
  if(path==='/api/ledger-presets'&&method==='GET')return json(res,200,ledgerPresets(db));
  if(path==='/api/ledger-presets'&&method==='POST')return json(res,201,saveLedgerPreset(db,await body(req)));
  const ledgerPresetMatch=path.match(/^\/api\/ledger-presets\/([a-f0-9-]{36})$/);
  if(ledgerPresetMatch&&method==='PUT')return json(res,200,saveLedgerPreset(db,await body(req),ledgerPresetMatch[1]));
  if(ledgerPresetMatch&&method==='DELETE')return json(res,200,deleteLedgerPreset(db,ledgerPresetMatch[1]));
  if(path==='/api/transactions'&&method==='GET')return json(res,200,transactions(db,url.searchParams.get('all')==='1'||url.searchParams.has('from')||url.searchParams.has('to')?undefined:period,display,url.searchParams.has('from')||url.searchParams.has('to')?{from:url.searchParams.get('from'),to:url.searchParams.get('to')}:undefined));
  if(path==='/api/transactions'&&method==='POST')return json(res,201,{ids:createTransaction(db,await body(req))});
  if(path==='/api/transactions/paid'&&method==='POST'){const b=await body(req);return json(res,200,{count:markPaid(db,b.ids,b.pago,b.pagamento)});}
  if(path==='/api/transactions/preview'&&method==='POST'){const b=await body(req);return json(res,200,selectionPreview(db,b.ids,b.scope));}
  if(path==='/api/transactions/bulk-preview'&&method==='POST')return json(res,200,bulkEditPreview(db,await body(req)));
  if(path==='/api/transactions/bulk-apply'&&method==='POST')return json(res,200,bulkEditApply(db,await body(req)));
  if(path==='/api/budgets/alerts'&&method==='GET')return json(res,200,{...notifier.budgetSettings(),secure:protectedConnection(req)});
  if(path==='/api/budgets/alerts'&&method==='PUT'){requireProtected(req);return json(res,200,notifier.saveBudgetSettings(await body(req)));}
  const deleteRuleMatch=path.match(/^\/api\/(budgets|recurrences)\/(\d+)\/delete-preview$/);
  if(deleteRuleMatch&&method==='GET')return json(res,200,ruleDeletionPreview(db,deleteRuleMatch[1],Number(deleteRuleMatch[2])));
  const deleteRule=path.match(/^\/api\/(budgets|recurrences)\/(\d+)$/);
  if(deleteRule&&method==='DELETE'){const kind=deleteRule[1],id=Number(deleteRule[2]),b=await body(req),p=ruleDeletionPreview(db,kind,id);
   if(!p.allowed||p.fingerprint!==b.fingerprint||p.name!==b.confirmation)throw Error('Confira a prévia e confirme o nome da regra.');
   const file=(await backups.create(db,'pre-change')).name;return json(res,200,{...ruleDeletionApply(db,kind,id,b),backup:file});}
  if(path==='/api/budgets'&&method==='GET')return json(res,200,listBudgets(db,url.searchParams.get('reference')||localDate()));
  if(path==='/api/budgets'&&method==='POST')return json(res,201,{id:saveBudget(db,await body(req))});
  const budgetMatch=path.match(/^\/api\/budgets\/(\d+)$/);
  if(budgetMatch&&method==='PUT')return json(res,200,{id:saveBudget(db,await body(req),Number(budgetMatch[1]))});
  if(budgetMatch&&method==='PATCH'){const b=await body(req);setBudgetActive(db,Number(budgetMatch[1]),b.ativo);return json(res,200,{ok:true});}
  if(path==='/api/report'&&method==='GET')return json(res,200,financialReport(db,reportQuery(url,period)));
  if(path==='/api/report/specialized'&&method==='GET'){
   const module=url.searchParams.get('module')||'',view=url.searchParams.get('view')||'summary';
   const q=Object.fromEntries(url.searchParams);const data=buildSpecializedPdf(db,module,{...q,period:q.period||period},view);
   res.writeHead(200,{'Content-Type':'application/pdf','Content-Disposition':'attachment; filename="MCA-'+module+'-'+view+'.pdf"','Content-Length':data.length,'Cache-Control':'no-store'});res.end(data);return;
  }
  if(path==='/api/report/export'&&method==='GET'){
   const r=financialReport(db,reportQuery(url,period)),format=url.searchParams.get('format')||'csv',view=url.searchParams.get('view')||(format==='pdf'?'summary':'transactions');
   if(format!=='pdf'&&format!=='csv')throw Error('Formato inválido.');
   const data=format==='pdf'?buildReportPdf(r,view):Buffer.from(reportCsv(r,view),'utf8');
   const filename='MCA-Relatorio-'+view+'-'+r.start+'-a-'+r.end+'.'+format;
   res.writeHead(200,{'Content-Type':format==='pdf'?'application/pdf':'text/csv; charset=utf-8','Content-Disposition':'attachment; filename="'+filename+'"','Content-Length':data.length,'Cache-Control':'no-store'});res.end(data);return;
  }
  if(path==='/api/transactions/advanced'&&method==='POST')return json(res,200,advancedTransactions(db,await body(req)));
  if(path==='/api/recurrences'&&method==='GET')return json(res,200,{items:listRecurrences(db),auto:recurrenceAuto(db),periods:recurrencePeriods()});
  if(path==='/api/recurrences'&&method==='POST'){const b=await body(req);return json(res,201,{id:createRecurrence(db,Number(b.origem),b)});}
  if(path==='/api/recurrences/generate'&&method==='POST'){const b=await body(req);return json(res,200,generateRecurrences(db,b.periods));}
  if(path==='/api/recurrences/auto'&&method==='POST'){const b=await body(req);setRecurrenceAuto(db,b.auto);if(b.auto)recurringTick();return json(res,200,{auto:recurrenceAuto(db)});}
  let recMatch=path.match(/^\/api\/recurrences\/(\d+)$/);
  if(recMatch&&method==='PUT')return json(res,200,{id:updateRecurrence(db,Number(recMatch[1]),await body(req))});
  if(recMatch&&method==='PATCH'){const b=await body(req);setRecurrenceActive(db,Number(recMatch[1]),b.ativo);return json(res,200,{ok:true});}
  let match=path.match(/^\/api\/transactions\/(\d+)$/);
  if(match&&method==='GET')return json(res,200,transactionById(db,Number(match[1])));
  if(match&&method==='PUT')return json(res,200,{ids:updateTransaction(db,Number(match[1]),await body(req))});
  if(match&&method==='DELETE')return json(res,200,{count:deleteTransaction(db,Number(match[1]))});
  if(path==='/api/classification/preview'&&method==='POST')return json(res,200,classificationPreview(db,await body(req)));
  if(path==='/api/classification/apply'&&method==='POST'){
   const b=await body(req),p=classificationPreview(db,b);
   if(p.fingerprint!==b.fingerprint)throw new Error('A prévia mudou. Confira de novo antes de confirmar.');
   const file=(await backups.create(db,'pre-change')).name;
   return json(res,200,{...classificationApply(db,b),backup:file});
  }
  const imageMatch=path.match(/^\/api\/catalog-images\/(accounts|categories|subcategories)\/(\d+)$/);
  if(imageMatch&&method==='GET'){
   const image=getCatalogImage(db,imageMatch[1],Number(imageMatch[2]));
   if(!image)return json(res,404,{error:'Imagem não encontrada.'});
   res.writeHead(200,{'Content-Type':'image/png','Content-Length':image.png.length,'Cache-Control':'private, no-store','Cross-Origin-Resource-Policy':'same-origin'});res.end(image.png);return;
  }
  const catalogExportMatch=path.match(/^\/api\/catalog-export\/(accounts|categories|subcategories|types)$/);
  if(catalogExportMatch&&method==='GET'){
   const data=Buffer.from(catalogCsv(db,catalogExportMatch[1]),'utf8');
   res.writeHead(200,{'Content-Type':'text/csv; charset=utf-8','Content-Disposition':'attachment; filename="MCA-Cadastro-'+catalogExportMatch[1]+'.csv"','Content-Length':data.length,'Cache-Control':'no-store'});res.end(data);return;
  }
  const deletePreviewMatch=path.match(/^\/api\/(accounts|categories|subcategories|types)\/(\d+)\/delete-preview$/);
  if(deletePreviewMatch&&method==='GET')return json(res,200,catalogDeletionPreview(db,deletePreviewMatch[1],Number(deletePreviewMatch[2])));
  const deleteCatalogMatch=path.match(/^\/api\/(accounts|categories|subcategories|types)\/(\d+)$/);
  if(deleteCatalogMatch&&method==='DELETE'){
   const kind=deleteCatalogMatch[1],id=Number(deleteCatalogMatch[2]),b=await body(req),p=catalogDeletionPreview(db,kind,id);
   if(!p.allowed||p.fingerprint!==b.fingerprint||p.name!==b.confirmation)throw Error('Confira a prévia e confirme o nome do cadastro. Não é possível excluir cadastros utilizados.');
   const file=(await backups.create(db,'pre-change')).name;return json(res,200,{...catalogDelete(db,kind,id,b),backup:file});
  }
  if(path==='/api/accounts/order'&&method==='POST'){const b=await body(req);return json(res,200,{count:reorderAccounts(db,b.ids)});}
  if(path==='/api/balance-history'&&method==='GET')return json(res,200,balanceHistory(db,Object.fromEntries(url.searchParams)));
  if(path==='/api/balance-history/export'&&method==='GET'){
   const q=Object.fromEntries(url.searchParams),data=Buffer.from(balanceCsv(balanceHistory(db,q),q.view||'accounts'),'utf8');
   res.writeHead(200,{'Content-Type':'text/csv; charset=utf-8','Content-Disposition':'attachment; filename="MCA-Saldos.csv"','Content-Length':data.length,'Cache-Control':'no-store'});res.end(data);return;
  }
  if(path==='/api/ledger-review/export'&&method==='GET'){
   const data=Buffer.from(ledgerReviewCsv(db,Object.fromEntries(url.searchParams)),'utf8');
   res.writeHead(200,{'Content-Type':'text/csv; charset=utf-8','Content-Disposition':'attachment; filename="MCA-Conferencia.csv"','Content-Length':data.length,'Cache-Control':'no-store'});res.end(data);return;
  }
  const normalizeTransfer=path.match(/^\/api\/ledger-review\/transfer\/(\d+)$/);
  if(normalizeTransfer&&method==='GET')return json(res,200,legacyTransferPreview(db,Number(normalizeTransfer[1])));
  if(normalizeTransfer&&method==='POST'){
   const id=Number(normalizeTransfer[1]),b=await body(req),p=legacyTransferPreview(db,id);
   if(!p.allowed||b.fingerprint!==p.fingerprint||b.confirmation!==String(id))throw Error('Confirme a prévia válida antes de regularizar.');
   const file=(await backups.create(db,'pre-change')).name;return json(res,200,{...legacyTransferApply(db,id,b),backup:file});
  }
  if(path==='/api/diagnostics'&&method==='GET'){const p=backups.list();return json(res,200,systemDiagnostics(db,{version:JSON.parse(readFileSync(join(root,'package.json'),'utf8')).version,demo,protected:protectedConnection(req),backupCount:p.items.length,lastBackup:p.items[0]?.created??null,scheduled:p.policy.enabled}));}
  if(path==='/api/ledger-review'&&method==='GET')return json(res,200,ledgerReview(db,Object.fromEntries(url.searchParams)));
  if(path==='/api/accounts'&&method==='GET')return json(res,200,accountBalances(db));
  if(path==='/api/accounts'&&method==='POST')return json(res,201,{id:saveAccount(db,await body(req))});
  match=path.match(/^\/api\/accounts\/(\d+)$/);
  if(match&&method==='PUT')return json(res,200,{id:saveAccount(db,await body(req),Number(match[1]))});
  if(path==='/api/categories'&&method==='POST')return json(res,201,{id:saveCategory(db,await body(req))});
  match=path.match(/^\/api\/categories\/(\d+)$/);
  if(match&&method==='PUT')return json(res,200,{id:saveCategory(db,await body(req),Number(match[1]))});
  if(path==='/api/subcategories'&&method==='POST')return json(res,201,{id:saveSubcategory(db,await body(req))});
  match=path.match(/^\/api\/subcategories\/(\d+)$/);
  if(match&&method==='PUT')return json(res,200,{id:saveSubcategory(db,await body(req),Number(match[1]))});
  if(path==='/api/types'&&method==='POST')return json(res,201,{id:saveAccountType(db,await body(req))});
  match=path.match(/^\/api\/types\/(\d+)$/);
  if(match&&method==='PUT')return json(res,200,{id:saveAccountType(db,await body(req),Number(match[1]))});
  if(path==='/api/suggestions'&&method==='GET')return json(res,200,findSuggestions(db,url.searchParams.get('q')));
  if(path==='/api/automatic-rules/duplicates'&&method==='GET')return json(res,200,duplicateSuggestionGroups(db));
  if(path==='/api/automatic-rules/merge-preview'&&method==='POST')return json(res,200,suggestionMergePreview(db,await body(req)));
  if(path==='/api/automatic-rules/merge-apply'&&method==='POST'){
   const b=await body(req),p=suggestionMergePreview(db,b);
   if(b.fingerprint!==p.fingerprint||b.confirmation!==p.keep.Descricao)throw Error('Confira a prévia e confirme a descrição mantida.');
   const file=(await backups.create(db,'pre-change')).name;return json(res,200,{...suggestionMergeApply(db,b),backup:file});
  }
  if(path==='/api/automatic-rules'&&method==='GET')return json(res,200,automaticRules(db));
  if(path==='/api/automatic-rules'&&method==='POST')return json(res,201,{id:saveAutomaticRule(db,await body(req))});
  if(path==='/api/automatic-rules/delete'&&method==='POST')return json(res,200,deleteAutomaticRules(db,(await body(req)).ids));
  match=path.match(/^\/api\/automatic-rules\/(\d+)$/);
  if(match&&method==='PUT')return json(res,200,{id:saveAutomaticRule(db,await body(req),Number(match[1]))});
  if(path==='/api/backup'&&method==='POST')return json(res,200,await backups.create(db));
  if(path==='/api/backups'&&method==='GET')return json(res,200,{...backups.list(),secure:protectedConnection(req)});
  if(path==='/api/backups/policy'&&method==='PUT')return json(res,200,backups.savePolicy(await body(req)));
  if(path==='/api/backups/preview'&&method==='POST'){requireProtected(req);return json(res,200,await backups.preview((await body(req)).name));}
  if(path==='/api/backups/download'&&method==='GET'){
   requireProtected(req);const p=await backups.preview(url.searchParams.get('name'));
   res.writeHead(200,{'Content-Type':'application/octet-stream','Content-Disposition':'attachment; filename="'+p.name+'"','Content-Length':p.size,'Cache-Control':'no-store'});
   await pipeline(createReadStream(backups.path(p.name)),res);return;
  }
  if(path==='/api/backups/import'&&method==='POST'){requireProtected(req);return json(res,201,await backups.importStream(req,req.headers['content-length']?Number(req.headers['content-length']):undefined));}
  if(path==='/api/backups/delete'&&method==='POST'){requireProtected(req);const b=await body(req);verifyPassword(b);if(b.confirmation!==b.name)throw Error('Digite o nome exato do backup.');return json(res,200,backups.delete(b.name));}
  if(path==='/api/backups/restore'&&method==='POST'){
   requireProtected(req);const b=await body(req);verifyPassword(b);
   if(activeRequests!==1||activeJobs) return json(res,409,{error:'Há outra operação em andamento. Tente novamente em instantes.'});
   restoring=true;try{notifier.pause();const result=await backups.restore(db,livePath,b);sessions.clear();return json(res,200,result);}finally{restoring=false;}
  }
  if(path==='/api/notifications'&&method==='GET')return json(res,200,{...notifier.overview(db),secure:protectedConnection(req)});
  if(path==='/api/notifications/email'&&method==='PUT'){requireProtected(req);return json(res,200,notifier.saveEmail(await body(req)));}
  if(path==='/api/notifications/push'&&method==='PUT'){requireProtected(req);return json(res,200,notifier.savePush(await body(req)));}
  if(path==='/api/notifications/devices'&&method==='POST'){requireProtected(req);return json(res,201,notifier.register(await body(req)));}
  const device=path.match(/^\/api\/notifications\/devices\/([a-f0-9-]{36})$/);
  if(device&&method==='DELETE'){requireProtected(req);return json(res,200,notifier.removeDevice(device[1]));}
  if(path==='/api/notifications/test-email'&&method==='POST'){requireProtected(req);return json(res,200,await notifier.testEmail());}
  if(path==='/api/notifications/test-push'&&method==='POST'){requireProtected(req);return json(res,200,await notifier.testPush((await body(req)).id));}
  if(path==='/api/notifications/rules'&&method==='POST')return json(res,201,saveNotificationRule(db,await body(req)));
  const rule=path.match(/^\/api\/notifications\/rules\/([a-f0-9-]{36})$/);
  if(rule&&method==='PUT')return json(res,200,saveNotificationRule(db,await body(req),rule[1]));
  if(rule&&method==='DELETE')return json(res,200,deleteNotificationRule(db,rule[1]));
  if(path==='/api/modules'&&method==='GET')return json(res,200,[]);
  return json(res,404,{error:'Funcionalidade não encontrada.'});
 }catch(e:any){
  console.error('[API]',method,path,e?.code||e?.name);
  if(res.headersSent||res.destroyed)return;
  return json(res,400,{error:e?.code?.startsWith('ERR_SQLITE')?'Operação não permitida pelo banco. Verifique referências ou duplicatas.':String(e?.message||'Falha na operação.')});
 }finally{activeRequests--;}
};
let server;
if(secure){try{const settings=JSON.parse(readFileSync(join(data,'tls','settings.json'),'utf8'));server=httpsServer({pfx:readFileSync(join(data,'tls','server.pfx')),passphrase:settings.password,minVersion:'TLSv1.2'},handler);}catch{console.error('HTTPS não configurado. Execute CONFIGURAR_HTTPS.bat primeiro.');process.exit(1);}}else server=createServer(handler);
server.listen(port,lan?'0.0.0.0':'127.0.0.1',()=>{
 console.log('MCA Finance Web '+(demo?'[DEMONSTRAÇÃO]':''));
 const scheme=secure?'https':'http';console.log('Abra '+scheme+'://localhost:'+port);
 if(lan){for(const list of Object.values(networkInterfaces()))for(const n of list||[])if(n.family==='IPv4'&&!n.internal)console.log('Rede local: '+scheme+'://'+n.address+':'+port);console.log('Use apenas em rede doméstica confiável. Não encaminhe portas no roteador.'+(secure?' Confie no certificado local antes de acessar.':' HTTP não é criptografado.'));}
});
