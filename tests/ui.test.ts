import {cardCycleSuggestion,cardCycleDay} from '../public/card-cycle.js';
import {installmentPreview,wireInstallmentPreview} from '../public/installment-preview.js';
import {monthlySummary} from '../src/monthly-summary.ts';
import {balanceHistory,ledgerReview} from '../src/balance-history.ts';
import {AuditStore,auditRoute} from '../src/audit.ts';
import {NotificationManager,saveNotificationRule} from '../src/notifications.ts';
import {BackupManager} from '../src/backups.ts';
import {householdOverview,saveHouseholdRule} from '../src/household.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {createContext,runInContext} from 'node:vm';
import {vehiclesOverview,saveVehicle,saveVehicleHistory,previewVehicleAssignment,saveRecharge,saveFuelExtra} from '../src/vehicles.ts';
import {worksOverview,saveWork,saveWorkRegistry,saveWorkExpense,saveWorkLocal} from '../src/works.ts';
import {investmentsOverview,savePortfolio,saveInvestmentAsset,saveInvestmentMovement,investmentHistory} from '../src/investments.ts';
import {saveCardCycle,openDb,seedDemo,dashboard,financialReport,cardStatements,getLookups,accountBalances,localDate,saveAccount,saveCategory,createTransaction,transactions,cardAdvancePreview,registerCardPayment,saveSubcategory,saveAutomaticRule,automaticRules} from '../src/db.ts';
// This is a DOM-contract smoke test, not a browser/layout test. It catches broken IDs
// and runtime exceptions in the actual application render functions.
test('interface: painel, temas, gráficos, relatório, cartões e cadastros geram HTML e ligam controles',async t=>{
 const tmp=mkdtempSync(join(tmpdir(),'mca-ui-'));const db=openDb(join(tmp,'demo.db'));t.after(()=>{db.close();rmSync(tmp,{recursive:true,force:true});});seedDemo(db);
 const dir=resolve(import.meta.dirname,'../public'),html=readFileSync(join(dir,'index.html'),'utf8'),js=readFileSync(join(dir,'app.js'),'utf8').replace("import {cardCycleSuggestion,cardCycleDay} from './card-cycle.js';","").replace("import {wireInstallmentPreview} from './installment-preview.js';","").replace("api('/session').then(showApp).catch(showLogin);","");
 const byId=new Map<string,any>(),nodes:any[]=[];
 class Element{
  id='';value='';dataset:any={};style:any={setProperty(k:string,v:string){this[k]=v;}};attrs:any={};className='';textContent='';owner:any;_html='';onclick:any;onchange:any;oninput:any;
  classList={add:()=>{},remove:()=>{},toggle:()=>{}};
  setAttribute(k:string,v:string){this.attrs[k]=v;}
  addEventListener(){}
  focus(){}
  scrollIntoView(){}
  querySelectorAll(_selector:string){return [];}
  querySelector(_selector:string){return null;}
  open=false;hidden=false;
  showModal(){this.open=true;}
  close(){this.open=false;}
  get innerHTML(){return this._html;}
  set innerHTML(v:string){this._html=v;parse(v,this);}
 }
 function parse(markup:string,owner:any){
  for(const m of markup.matchAll(/<([a-z][\w-]*)([^<>]*)>/gi)){
   const attrs=Object.fromEntries([...m[2].matchAll(/([\w-]+)="([^"]*)"/g)].map(x=>[x[1],x[2]]));
   if(!attrs.id&&!attrs.name&&!Object.keys(attrs).some(k=>k.startsWith('data-')))continue;
   const el=new Element();el.attrs=attrs;el.id=attrs.id||'';el.className=attrs.class||'';el.owner=owner;el.value=attrs.value||'';
   for(const [k,v] of Object.entries(attrs))if(k.startsWith('data-'))el.dataset[k.slice(5).replace(/-([a-z])/g,(_,a)=>a.toUpperCase())]=v;
   if(el.id)byId.set(el.id,el);if(attrs.name&&owner?.id==='dialog-body'&&byId.has('modal-form'))byId.get('modal-form')[attrs.name]=el;nodes.push(el);
  }
 }
 parse(html,null);
 const doc={addEventListener(){},documentElement:{dataset:{}},getElementById:(id:string)=>byId.get(id)||null,querySelectorAll:(sel:string)=>{const m=/^\[([^\]]+)\]$/.exec(sel);return m?nodes.filter(x=>x.attrs[m[1]]!==undefined):[];}};
 const storage=new Map<string,string>();
 const context=createContext({cardCycleSuggestion,cardCycleDay,wireInstallmentPreview,document:doc,window:{addEventListener(){}},localStorage:{getItem:(k:string)=>storage.get(k),setItem:(k:string,v:string)=>storage.set(k,v)},console,setTimeout,clearTimeout,Intl,Date,URLSearchParams});
 runInContext(js,context);
 assert.equal(doc.documentElement.dataset.theme,'dark');byId.get('theme-toggle').onclick();assert.equal(doc.documentElement.dataset.theme,'light');assert.equal(storage.get('mca-theme'),'light');
 const period=localDate().slice(0,7);
 Object.assign(context,{demoDashboard:dashboard(db,period),demoLookup:getLookups(db),demoReport:financialReport(db,{inicio:period,fim:period}),demoCards:cardStatements(db,{period,months:6}),demoAccounts:accountBalances(db)});
 runInContext('lookup=demoLookup;drawDashboard(demoDashboard)',context);
 const output=byId.get('content').innerHTML;assert.match(output,/Saldo consolidado/);assert.match(output,/Distribuição das despesas/);assert.match(output,/Resultado mensal/);assert.equal((output.match(/data-flow-month=/g)||[]).length,6);
 const twelve=nodes.find(x=>x.dataset.trendRange==='12');assert.equal(typeof twelve.onclick,'function');twelve.onclick();
 assert.equal((byId.get('flow-chart').innerHTML.match(/data-flow-month=/g)||[]).length,12);
 assert.match(byId.get('flow-readout').innerHTML,/Resultado/);
 Object.assign(context,{demoLedger:transactions(db)});
 runInContext("page='transactions';txRange='all';rows=demoLedger;filters=ledgerFilterDefaults();drawTransactions();wireDisplay()",context);
 const ledgerHtml=byId.get('content').innerHTML;assert.match(ledgerHtml,/Filtros avançados/);assert.match(ledgerHtml,/Filtros salvos/);assert.match(ledgerHtml,/Parcelas futuras/);assert.match(ledgerHtml,/Subcategoria/);
 assert.match(byId.get('tx-result-totals').innerHTML,/Transferências \(pares únicos\)/);assert.match(byId.get('tx-table').innerHTML,/aria-sort="descending"/);
 byId.get('tx-advanced-filter').onclick();assert.match(byId.get('dialog-body').innerHTML,/Observação contém/);assert.match(byId.get('dialog-body').innerHTML,/Valor mínimo/);assert.equal(byId.get('save-modal').textContent,'Aplicar filtros');byId.get('dialog').close();
 byId.get('select-filtered').onclick();assert.match(byId.get('selection-count').textContent,/selecionado/);assert.equal(byId.get('batch-edit').disabled,false);
 byId.get('clear-selected').onclick();assert.equal(byId.get('batch-edit').disabled,true);
 byId.get('tx-save-preset').onclick();assert.match(byId.get('dialog-body').innerHTML,/Nome/);byId.get('dialog').close();
 byId.get('tx-shortcuts').onclick();assert.match(byId.get('dialog-body').innerHTML,/Shift \+ clique/);assert.match(byId.get('dialog-body').innerHTML,/F7/);byId.get('dialog').close();
 runInContext("page='reports'",context);
 runInContext('drawFinancialReport(demoReport)',context);const reportHtml=byId.get('content').innerHTML;assert.match(reportHtml,/flow-chart-scroll/);assert.match(reportHtml,/Totais por categoria e subcategoria/);assert.match(reportHtml,/TOTAL GERAL/);assert.match(reportHtml,/Sem subcategoria/);
 assert.match(reportHtml,/Resultado acumulado/);assert.match(reportHtml,/Saldos de referência/);assert.match(reportHtml,/Variação por categoria/);assert.match(reportHtml,/Transferências entre contas/);assert.match(reportHtml,/Gerar PDF/);
 const reportTabs=nodes.filter(x=>x.dataset.reportTab);assert.equal(reportTabs.length,6);
 reportTabs.find(x=>x.dataset.reportTab==='accounts').onclick();assert.ok(nodes.find(x=>x.dataset.reportView==='overview').hidden);assert.equal(nodes.find(x=>x.dataset.reportView==='accounts').hidden,false);
 reportTabs.find(x=>x.dataset.reportTab==='overview').onclick();
 byId.get('report-pdf').onclick();assert.match(byId.get('dialog-body').innerHTML,/Completo com lançamentos/);assert.match(byId.get('dialog-body').innerHTML,/report-pdf-option/);assert.match(byId.get('dialog-body').innerHTML,/RELATÓRIO SELECIONADO/);byId.get('dialog').close();
 
 // The report carries a separately derived palette for every category, including
 // neutral fallback; no classification or amount is changed to style a row.
 const palettes=Array.from(reportHtml.matchAll(/<tbody class="tree-group" style="([^"]+)"/g)).map(m=>m[1]);
 assert.equal(palettes.length,(context.demoReport as any).categoryTree.length);
 assert.ok(palettes.every(p=>p.split(';').length===8&&p.split(';').every(v=>/^--tree-(dark|light)-(parent|child-a|child-b|accent):#[0-9a-f]{6}$/.test(v))));
 const treeToggle=nodes.find(x=>x.dataset.treeToggle!==undefined);assert.equal(treeToggle.attrs['aria-expanded'],'true');treeToggle.onclick();assert.equal(treeToggle.attrs['aria-expanded'],'false');
 assert.ok(nodes.filter(x=>x.dataset.treeParent===treeToggle.dataset.treeToggle).every(x=>x.hidden));byId.get('tree-expand').onclick();assert.equal(treeToggle.attrs['aria-expanded'],'true');
 byId.get('tree-collapse').onclick();assert.ok(nodes.filter(x=>x.dataset.treeParent!==undefined).every(x=>x.hidden));byId.get('tree-expand').onclick();
 const treeDetail=nodes.find(x=>x.dataset.treeDetail?.endsWith(':all'));treeDetail.onclick();assert.match(byId.get('dialog-title').textContent,/Lançamentos/);assert.match(byId.get('dialog-body').innerHTML,/Exportar estes lançamentos/);assert.equal(byId.get('dialog').open,true);
 assert.match(byId.get('report-drill-rows').innerHTML,/Página 1 de/);byId.get('tree-drill-close').onclick();assert.equal(byId.get('dialog').open,false);
 byId.get('tree-sort').value='nome';byId.get('tree-sort').onchange();assert.match(byId.get('report-tree-body').innerHTML,/TOTAL GERAL/);
 const wallet=savePortfolio(db,{nome:'Carteira demo'}),asset=saveInvestmentAsset(db,{carteira:wallet,nome:'Ativo demo',tipo:1,cotacao:'12'});
 saveInvestmentMovement(db,{carteira:wallet,ativo:asset,tipo:1,quantidade:'2',valor:'20',data:'2020-01-01'});
 Object.assign(context,{demoInvestments:investmentsOverview(db)});
 runInContext('drawInvestments(demoInvestments)',context);byId.get('inv-pdf').onclick();assert.match(byId.get('dialog-body').innerHTML,/Relatório de investimentos/);byId.get('dialog').close();assert.match(byId.get('content').innerHTML,/Investimentos/);assert.match(byId.get('inv-body').innerHTML,/Distribuição por tipo/);assert.match(byId.get('inv-body').innerHTML,/Proventos recebidos · 12 meses/);assert.match(byId.get('inv-body').innerHTML,/Ativo demo/);
 for(const tab of ['movements','pending','registry','market','results']){runInContext("invTab="+JSON.stringify(tab)+";drawInvestments(demoInvestments)",context);assert.ok(byId.get('inv-body').innerHTML.length>80);}
 assert.match(byId.get('inv-body').innerHTML,/Retorno simples/);assert.match(byId.get('inv-body').innerHTML,/Exportar CSV/);
 Object.assign(context,{fetch:async(path:string)=>{assert.match(path,/investments\/history/);return {ok:true,json:async()=>investmentHistory(db,{months:12})};}});
 runInContext("invTab='history';drawInvestments(demoInvestments)",context);
 await new Promise(r=>setTimeout(r,0));assert.match(byId.get('inv-history-data').innerHTML,/Evolução do custo em carteira/);assert.match(byId.get('inv-history-data').innerHTML,/Demonstrativo mensal/);assert.equal(byId.get('inv-hist-csv').disabled,false);
 runInContext('drawCards(demoCards)',context);assert.match(byId.get('content').innerHTML,/Registrar pagamento/);assert.match(byId.get('content').innerHTML,/card-other-key/);assert.match(byId.get('content').innerHTML,/card-installment-bar/);assert.match(byId.get('content').innerHTML,/Laranja com listras/);assert.match(byId.get('content').innerHTML,/Pagamentos por fatura/);assert.match(byId.get('content').innerHTML,/card-scheduled-bar/);assert.match(byId.get('content').innerHTML,/Saldo projetado mês a mês/);assert.match(byId.get('content').innerHTML,/card-balance-projection/);assert.match(byId.get('card-detail').innerHTML,/Fechar \/ conferir/);assert.match(byId.get('card-detail').innerHTML,/Antecipar parcelas/);assert.match(byId.get('card-detail').innerHTML,/Pagar fatura/);assert.equal(typeof byId.get('card-cycle').onclick,'function');assert.equal(typeof byId.get('card-close').onclick,'function');
 // Payment dialog toggles account and category requirements without a fake origin.
 byId.get('card-payment').onclick();
 assert.match(byId.get('dialog-body').innerHTML,/Pagamento avulso/);
 assert.equal(byId.get('card-pay-mode').value,'account');
 byId.get('card-pay-mode').value='external';byId.get('card-pay-mode').onchange();
 assert.equal(byId.get('card-pay-account').disabled,true);assert.equal(byId.get('card-pay-category').required,false);assert.equal(byId.get('card-pay-subcategory').disabled,true);
 assert.match(byId.get('card-pay-help').textContent,/sem debitar nenhuma conta/);
 byId.get('card-pay-mode').value='account';byId.get('card-pay-mode').onchange();assert.equal(byId.get('card-pay-account').required,true);assert.equal(byId.get('card-pay-subcategory').disabled,false);
 runInContext("lookup={...lookup,accounts:lookup.accounts.filter(x=>demoCards.accounts.some(a=>a.id===x.ContaId))};cardPaymentDialog(demoCards.accounts[0],demoCards.accounts[0].months[0],demoCards)",context);
 assert.equal(byId.get('card-pay-mode').value,'external');assert.equal(byId.get('card-pay-account').disabled,true);
 runInContext("lookup=demoLookup",context);
 byId.get('dialog').close();
 assert.deepEqual(JSON.parse(runInContext("JSON.stringify(cardCycleSuggestion({cutoff:25,due:5},'2026-12-26'))",context)),{period:'2027-02',due:'2027-02-05'});
 assert.deepEqual(JSON.parse(runInContext("JSON.stringify(cardCycleSuggestion({cutoff:5,due:31},'2024-01-06'))",context)),{period:'2024-02',due:'2024-02-29'});
 // Exercise the actual per-installment controls and API preview binding.
 const advCard=saveAccount(db,{nome:'Cartão teste individual',tipo:2,saldoInicial:'0'});
 const next=new Date(Date.UTC(Number(period.slice(0,4)),Number(period.slice(5,7)),1)).toISOString().slice(0,7);
 const advIds=createTransaction(db,{tipo:2,conta:advCard,categoria:(context.demoLookup as any).categories[0].CategoriaId,descricao:'Teste 3 parcelas',competencia:next,pagamento:next+'-15',valor:'600',parcelas:3});
 const extCard=saveAccount(db,{nome:'Cartão teste avulso',tipo:2,saldoInicial:'0'});
 createTransaction(db,{tipo:2,conta:extCard,categoria:(context.demoLookup as any).categories[0].CategoriaId,descricao:'Compra teste avulso',competencia:period,pagamento:localDate(),valor:'300'});
 const extInvoice=cardStatements(db,{period,months:1}).accounts.find(a=>a.id===extCard)!.months[0].invoice;
 registerCardPayment(db,extCard,{mode:'external',period,revision:extInvoice.revision,valor:'50',pagamento:localDate(),observacao:'Pagamento por terceiro'});
 const extView=cardStatements(db,{period,months:1});
 Object.assign(context,{extView,extCard});
 runInContext("cardAccount=String(extCard);cardDetail=extView.start;drawCards(extView)",context);
 assert.match(byId.get('card-detail').innerHTML,/Pagamento avulso de fatura/);assert.match(byId.get('card-detail').innerHTML,/Sem conta de origem/);assert.match(byId.get('card-detail').innerHTML,/Pagamento por terceiro/);assert.match(byId.get('card-detail').innerHTML,/data-card-edit-external/);assert.match(byId.get('card-detail').innerHTML,/data-card-cancel-external/);
 // Signed projection: all three signs, common zero-based scale, click and export.
 const projectionCard=saveAccount(db,{nome:'Cartão com crédito',tipo:2,saldoInicial:'500'});
 const projectionCat=(context.demoLookup as any).categories[0].CategoriaId;
 const monthAfter=(offset:number)=>new Date(Date.UTC(Number(period.slice(0,4)),Number(period.slice(5,7))-1+offset,1)).toISOString().slice(0,7);
 createTransaction(db,{tipo:2,conta:projectionCard,categoria:projectionCat,descricao:'Compra parcelada projetada',competencia:monthAfter(1),pagamento:monthAfter(1)+'-15',valor:'500',parcelas:2,sugerir:false});
 createTransaction(db,{tipo:2,conta:projectionCard,categoria:projectionCat,descricao:'Compra após crédito',competencia:monthAfter(3),pagamento:monthAfter(3)+'-15',valor:'125',sugerir:false});
 const projectionView=cardStatements(db,{period,months:4});
 Object.assign(context,{projectionView,projectionCard});
 runInContext("cardAccount=String(projectionCard);cardDetail=projectionView.start;drawCards(projectionView)",context);
 const projectionHtml=byId.get('content').innerHTML;assert.match(projectionHtml,/card-credit-balance green-text[^>]*><span>Crédito disponível<\/span> <b>R[^<]+500,00/);
 assert.match(projectionHtml,/card-balance-positive-bar" style="height:100%"/);
 assert.match(projectionHtml,/card-balance-positive-bar" style="height:50%"/);
 assert.match(projectionHtml,/card-balance-zero-bar" style="height:0%"/);
 assert.match(projectionHtml,/card-balance-negative-bar" style="height:25%"/);
 assert.match(projectionHtml,/saldo projetado -R[^<]+125,00/);
 const debtBar=nodes.filter(x=>x.className==='card-column card-balance-negative'&&x.dataset.cardMonth===monthAfter(3)).at(-1);
 assert.equal(typeof debtBar.onclick,'function');debtBar.onclick();assert.match(byId.get('card-detail').innerHTML,/Compra após crédito/);assert.match(byId.get('card-detail').innerHTML,/Saldo projetado \(\+ crédito \/ − dívida\)/);
 runInContext("var savedInvCsv=invCsv;invCsv=(filename,header,rows)=>{globalThis.projectionCsv={filename,header,rows};}",context);
 byId.get('card-csv').onclick();const csv=(context as any).projectionCsv,index=csv.header.indexOf('Saldo projetado (+ crédito / − dívida)');
 assert.ok(index>=0);assert.deepEqual(Array.from(csv.rows,(row:any)=>row[index]),['500,00','250,00','0,00','-125,00']);
 runInContext("invCsv=savedInvCsv;cardAccount=String(extCard)",context);
 const advView=cardStatements(db,{period,months:6}).accounts.find(a=>a.id===advCard)!;
 Object.assign(context,{advView,fetch:async(path:string,options:any)=>{assert.match(path,/advance-preview/);return {ok:true,json:async()=>cardAdvancePreview(db,advCard,JSON.parse(options.body))};}});
 runInContext('cardAdvanceDialog(advView,advView.months[0])',context);
 assert.match(byId.get('dialog-body').innerHTML,/Valor de cada parcela/);
 byId.get('card-adv-mode').value='individual';byId.get('card-adv-mode').onchange();
 for(const [i,id] of advIds.entries()){const check=byId.get('card-adv-check-'+id),value=byId.get('card-adv-value-'+id);assert.equal(value.value,'200,00');check.checked=true;check.onchange();assert.equal(value.disabled,false);value.value=['190','195','199'][i];value.oninput();}
 assert.match(byId.get('card-adv-live').innerHTML,/584,00/);assert.match(byId.get('card-adv-live').innerHTML,/16,00/);
 await byId.get('card-adv-preview').onclick();
 assert.match(byId.get('card-adv-result').innerHTML,/584,00/);assert.match(byId.get('card-adv-result').innerHTML,/190,00/);assert.match(byId.get('card-adv-result').innerHTML,/195,00/);assert.match(byId.get('card-adv-result').innerHTML,/199,00/);assert.equal(byId.get('save-modal').disabled,false);
 byId.get('card-adv-value-'+advIds[0]).value='189';byId.get('card-adv-value-'+advIds[0]).oninput();assert.equal(byId.get('save-modal').disabled,true);
 byId.get('dialog').close();
 // Exercise all six works tabs, linked expense actions and forms on the existing simulated DOM.
 const workId=saveWork(db,{name:'Obra demo',start:'2020-01-01',end:null,active:true,laborBudget:'300',materialBudget:'1000'});
 const workCat=saveWorkRegistry(db,workId,'categories',{name:'Ferragens demo'}),workWorker=saveWorkRegistry(db,workId,'workers',{name:'Pedreiro demo',function:'Pedreiro'});
 const workRef=String(createTransaction(db,{tipo:2,conta:(context.demoLookup as any).accounts[0].ContaId,categoria:(context.demoLookup as any).categories[0].CategoriaId,descricao:'Compra obra demo',competencia:'2020-01',pagamento:'2020-01-01',valor:'100',sugerir:false})[0]);
 saveWorkExpense(db,workId,{ref:workRef,action:'assign',expectedOwner:null});saveWorkExpense(db,workId,{ref:workRef,action:'material',materialId:workCat});
 saveWorkLocal(db,workId,'worker',{workerId:workWorker,description:'Pagamento direto demo',date:'2020-01-01',value:'50'});
 Object.assign(context,{workDemo:worksOverview(db,workId)});
 runInContext("workTab='summary';drawWorks(workDemo)",context);assert.match(byId.get('content').innerHTML,/Saldo do orçamento/);assert.match(byId.get('work-body').innerHTML,/Evolução mensal da obra/);assert.match(byId.get('work-body').innerHTML,/work-material/);
 runInContext("workTab='expenses';drawWorks(workDemo)",context);assert.match(byId.get('work-body').innerHTML,/Vincular despesa/);assert.match(byId.get('work-groups').innerHTML,/Compra obra demo/);assert.equal(typeof byId.get('work-filter-worker').onchange,'function');
 const groupSelect=nodes.find(x=>x.dataset.workAction==='material');assert.equal(typeof groupSelect.onclick,'function');groupSelect.onclick();assert.match(byId.get('dialog-body').innerHTML,/Ferragens demo/);byId.get('dialog').close();
 runInContext("workTab='labor';drawWorks(workDemo)",context);assert.match(byId.get('work-body').innerHTML,/Pedreiro demo/);
 runInContext("workTab='materials';drawWorks(workDemo)",context);assert.match(byId.get('work-body').innerHTML,/Ferragens demo/);
 runInContext("workTab='local';drawWorks(workDemo)",context);assert.match(byId.get('work-body').innerHTML,/Pagamento direto demo/);
 runInContext("workTab='report';drawWorks(workDemo)",context);assert.match(byId.get('work-body').innerHTML,/Detalhamento das despesas/);assert.match(byId.get('work-body').innerHTML,/Total considerado/);assert.equal(typeof byId.get('work-csv').onclick,'function');byId.get('work-pdf').onclick();assert.match(byId.get('dialog-body').innerHTML,/report-pdf-option/);byId.get('dialog').close();
 // Vehicles: six tabs and the production selection / preview controls using simulated DOM.
 Object.assign(context,{vehEmpty:vehiclesOverview(db)});runInContext('drawVehicles(vehEmpty)',context);assert.match(byId.get('content').innerHTML,/Cadastre o primeiro veículo/);
 const vehicleId=saveVehicle(db,{type:1,brand:'Marca',model:'Carro demo'}),vehicle2=saveVehicle(db,{type:2,brand:'Marca',model:'Moto demo'});
 const vehicleCat=saveCategory(db,{nome:'Veículos'}),vehicleIds=createTransaction(db,{tipo:2,conta:(context.demoLookup as any).accounts[0].ContaId,categoria:vehicleCat,descricao:'IPVA demo',competencia:'2020-01',pagamento:'2020-01-01',valor:'100',parcelas:2,sugerir:false});
 saveVehicleHistory(db,vehicleId,'fuel',{date:'2020-01-01',odometer:'1000',liters:'40',value:'120',fuel:'Etanol',full:true});
 saveVehicleHistory(db,vehicleId,'fuel',{date:'2020-02-01',odometer:'1400',liters:'40',value:'130',fuel:'Etanol',full:true});
 saveVehicleHistory(db,vehicleId,'maintenance',{date:'2020-02-01',service:'Óleo demo',description:'Revisão',odometer:'1400',entryId:vehicleIds[0]});
 Object.assign(context,{vehicleDemo:vehiclesOverview(db,{id:vehicleId}),fetch:async(path:string,options:any)=>{assert.match(path,/vehicles\/assign-preview/);return {ok:true,json:async()=>previewVehicleAssignment(db,JSON.parse(options.body))};}});
 runInContext("vehTab='summary';drawVehicles(vehicleDemo)",context);assert.match(byId.get('content').innerHTML,/Veículo principal/);assert.match(byId.get('veh-body').innerHTML,/Composição das despesas/);assert.match(byId.get('veh-body').innerHTML,/Evolução do consumo/);
 runInContext("vehTab='expenses';drawVehicles(vehicleDemo)",context);assert.match(byId.get('veh-items').innerHTML,/IPVA demo/);assert.match(byId.get('veh-body').innerHTML,/Alterar vínculo em lote/);
 const assignButton=nodes.find(x=>x.dataset.vehAssign===String(vehicleIds[0]));assert.equal(typeof assignButton.onclick,'function');assignButton.onclick();assert.match(byId.get('dialog-body').innerHTML,/demais parcelas/);
 byId.get('veh-assign-mode').value='manual';byId.get('veh-assign-target').value=String(vehicle2);byId.get('veh-assign-groups').checked=true;byId.get('veh-assign-groups').onchange();
 await byId.get('veh-assign-preview').onclick();assert.match(byId.get('veh-assign-result').innerHTML,/2 lançamento\(s\)/);assert.match(byId.get('veh-assign-result').innerHTML,/registro\(s\) técnico\(s\)/);assert.equal(byId.get('save-modal').disabled,false);byId.get('dialog').close();
 runInContext("vehTab='fuel';drawVehicles(vehicleDemo)",context);assert.match(byId.get('veh-body').innerHTML,/Etanol/);assert.match(byId.get('veh-body').innerHTML,/Tanque/);
 runInContext("vehTab='maintenance';drawVehicles(vehicleDemo)",context);assert.match(byId.get('veh-body').innerHTML,/Óleo demo/);
 runInContext("vehTab='pending';drawVehicles(vehicleDemo)",context);assert.match(byId.get('veh-body').innerHTML,/Pendentes e excluídos/);
 runInContext("vehTab='report';drawVehicles(vehicleDemo)",context);assert.match(byId.get('veh-body').innerHTML,/Detalhamento dos lançamentos/);assert.equal(typeof byId.get('veh-tech-csv').onclick,'function');byId.get('veh-pdf').onclick();assert.match(byId.get('dialog-body').innerHTML,/report-pdf-option/);byId.get('dialog').close();

 const fuelSub=saveSubcategory(db,{nome:'Combustível',categoria:vehicleCat});
 createTransaction(db,{tipo:2,conta:(context.demoLookup as any).accounts[0].ContaId,categoria:vehicleCat,subcategoria:fuelSub,descricao:'Combustível pendente demo',competencia:'2020-03',pagamento:'2020-03-01',valor:'100',fuelCapture:{date:'2020-03-01',odometer:'1500',fuel:'Etanol'}});
 const electric=saveVehicle(db,{type:2,brand:'Citycoco',model:'Moto elétrica',electric:true,powerW:'1000'});
 saveRecharge(db,electric,{date:'2020-01-01',odometer:'100',full:true,kwh:'1.5',tariff:'1'});
 saveRecharge(db,electric,{date:'2020-01-02',odometer:'140',full:true,kwh:'1.5',tariff:'1'});
 saveAutomaticRule(db,{descricao:'Posto demonstração',tipo:2,categoria:vehicleCat,subcategoria:fuelSub,tags:'carro, combustível'});
 Object.assign(context,{vehicleDemo:vehiclesOverview(db,{id:vehicleId}),electricDemo:vehiclesOverview(db,{id:electric}),demoLookup:getLookups(db),rulesDemo:automaticRules(db)});
 runInContext("lookup=demoLookup;vehTab='fuel';drawVehicles(vehicleDemo)",context);assert.match(byId.get('veh-body').innerHTML,/Abastecimentos a completar/);assert.match(byId.get('veh-body').innerHTML,/Combustível pendente demo/);
 runInContext("vehTab='charge';drawVehicles(electricDemo)",context);assert.match(byId.get('veh-body').innerHTML,/Km por carga/);assert.match(byId.get('veh-body').innerHTML,/40 km/);assert.match(byId.get('veh-body').innerHTML,/Exportar CSV/);
 runInContext("vehTab='report';drawVehicles(electricDemo)",context);assert.match(byId.get('veh-body').innerHTML,/Recargas elétricas/);
 runInContext("drawAutomaticRules(rulesDemo)",context);assert.match(byId.get('rule-list').innerHTML,/Posto demonstração/);assert.equal(typeof byId.get('rule-new').onclick,'function');
 assert.equal(typeof byId.get('rule-duplicates').onclick,'function');assert.match(byId.get('rule-list').innerHTML,/carro, combustível/);
 Object.assign(context,{fetch:async(path:string)=>{if(path.includes('/lookups'))return {ok:true,json:async()=>getLookups(db)};if(path.includes('/suggestions'))return {ok:true,json:async()=>automaticRules(db).filter(x=>x.Descricao==='Posto demonstração')};throw Error(path);}});
 await runInContext("transactionDialog(null,{})",context);
 const assertFieldOrder=(html:string,fields:string[])=>{
  const positions=fields.map(field=>html.indexOf(field));
  assert.ok(positions.every((position,i)=>position>=0&&(i===0||position>positions[i-1])),fields.join(' -> '));
 };
 const transactionFields=['id="tx-launch-date"','id="tx-pay-date"','id="tx-competency"','id="tx-desc"','id="tx-value"','id="tx-type"','id="tx-account"','id="tx-cat"'];
 assertFieldOrder(byId.get('dialog-body').innerHTML,transactionFields);
 assert.match(byId.get('dialog-body').innerHTML,/id="tx-launch-date" readonly tabindex="-1"/);

 assert.doesNotMatch(byId.get('dialog-body').innerHTML,/Criar recorrência junto/);assert.doesNotMatch(byId.get('nav').innerHTML,/Recorrências/);
 const installmentAmount=byId.get('tx-value'),installmentCount=byId.get('tx-parcel-count'),installmentStart=byId.get('tx-parcel-start'),installmentOutput=byId.get('tx-parcel-preview');
 installmentAmount.value='500';installmentAmount.oninput();assert.equal(installmentOutput.hidden,true);
 installmentCount.value='10';installmentCount.oninput();assert.match(installmentOutput.textContent,/10 × R\s?\$\s?50,00/);assert.equal(installmentOutput.hidden,false);
 installmentAmount.value='100,00';installmentCount.value='3';installmentAmount.oninput();assert.match(installmentOutput.textContent,/33,34.*33,33/);
 installmentStart.value='2';installmentStart.oninput();assert.match(installmentOutput.textContent,/Parcelas restantes: 2 ×/);assert.doesNotMatch(installmentOutput.textContent,/33,34/);


 byId.get('tx-desc').value='posto';byId.get('tx-desc').oninput();await new Promise(r=>setTimeout(r,200));
 assert.match(byId.get('suggestions').innerHTML,/Posto demonstração/);const key=(k:string)=>({key:k,preventDefault(){},stopPropagation(){}});
 byId.get('tx-desc').onkeydown(key('ArrowDown'));byId.get('tx-desc').onkeydown(key('Enter'));
 assert.equal(byId.get('tx-desc').value,'Posto demonstração');assert.match(byId.get('suggestion-feedback').textContent,/Sugestão aplicada/);assert.equal(byId.get('modal-form').tags.value,'carro, combustível');
 byId.get('dialog').close();
 // Selecting a credit card suggests competence even with optional due calculation OFF.
 const cycleTestCard=saveAccount(db,{nome:'Master NU teste',tipo:2,saldoInicial:'0',cor:'#943cf3'});
 saveCardCycle(db,cycleTestCard,{cutoff:2,due:12});
 await runInContext("transactionDialog(null,{})",context);
 const cycleAccount=byId.get('tx-account'),cycleComp=byId.get('tx-competency'),cyclePay=byId.get('tx-pay-date'),cycleSwitch=byId.get('tx-cycle-toggle'),cycleHint=byId.get('tx-competency-hint');
 const proposed=cardCycleSuggestion({cutoff:2,due:12},localDate()).period,bankAccount=getLookups(db).accounts.find(a=>a.TipoContaId===1).ContaId;
 byId.get('tx-type').value='2';cycleAccount.value=String(cycleTestCard);cycleAccount.onchange();
 assert.equal(cycleComp.value,proposed);assert.equal(cycleComp.readOnly,false);assert.equal(cyclePay.value,localDate());assert.match(cycleHint.textContent,/dia 2/);
 assert.equal(byId.get('tx-value').dataset.entryKind,'expense');
 assert.equal(byId.get('dialog').style['--entry-account-color'],'#943cf3');
 assert.match(byId.get('tx-account-visual').attrs.style,/#943cf3/);
 // The native controls retain their original values/names and expose saved image
 // revisions; a subcategory inherits its own parent's color, not the account color.
 const selectedCategory=saveCategory(db,{nome:'Teste visual categoria',cor:'#e44331'}),selectedSub=saveSubcategory(db,{nome:'Teste visual subcategoria',categoria:selectedCategory});
 Object.assign(context,{visualCategory:selectedCategory,visualSub:selectedSub,visualImages:{accounts:{[cycleTestCard]:'a'.repeat(64)},categories:{[selectedCategory]:'b'.repeat(64)},subcategories:{[selectedSub]:'c'.repeat(64)}}});
 Object.assign(context,{visualLookup:getLookups(db)});
 runInContext('lookup=visualLookup;lookup.images=visualImages',context);
 byId.get('tx-cat').value=String(selectedCategory);byId.get('tx-cat').onchange();
 byId.get('tx-sub').value=String(selectedSub);byId.get('tx-sub').onchange();
 assert.match(byId.get('tx-account-icon').innerHTML,/catalog-images\/accounts\//);
 assert.match(byId.get('tx-cat-icon').innerHTML,/catalog-images\/categories\//);
 assert.match(byId.get('tx-sub-icon').innerHTML,/catalog-images\/subcategories\//);
 assert.match(byId.get('tx-sub-visual').attrs.style,/#e44331/);
 byId.get('tx-sub').value='';byId.get('tx-sub').onchange();assert.doesNotMatch(byId.get('tx-sub-icon').innerHTML,/<img/);
 byId.get('tx-type').value='1';byId.get('tx-type').onchange();assert.equal(byId.get('tx-value').dataset.entryKind,'income');
 byId.get('tx-type').value='3';byId.get('tx-type').onchange();assert.equal(byId.get('tx-value').dataset.entryKind,'transfer');
 byId.get('tx-dest').value=String(bankAccount);byId.get('tx-dest').onchange();assert.equal(byId.get('tx-dest-visual').dataset.selected,'yes');
 byId.get('tx-type').value='2';byId.get('tx-type').onchange();assert.equal(byId.get('tx-value').dataset.entryKind,'expense');

 const entryFuel=byId.get('modal-form');
 assert.equal(entryFuel.fuelDate.value,cyclePay.value);assert.equal(entryFuel.fuelKind.value,'Etanol');assert.equal(entryFuel.fuelFull.value,'yes');
 cyclePay.value='2028-08-20';cyclePay.onchange();assert.equal(cycleComp.value,proposed);
 assert.equal(entryFuel.fuelDate.value,'2028-08-20');
 cycleAccount.value=String(bankAccount);cycleAccount.onchange();assert.equal(cycleComp.value,'2028-08');
 cycleAccount.value=String(cycleTestCard);cycleAccount.onchange();assert.equal(cycleComp.value,proposed);
 cycleComp.value='2029-05';cycleComp.onchange();cyclePay.value='2028-09-01';cyclePay.onchange();assert.equal(cycleComp.value,'2029-05');
 cycleSwitch.checked=true;cycleSwitch.onchange();assert.equal(cycleComp.value,'2029-05');assert.equal(cyclePay.value,'2029-05-12');assert.equal(cycleComp.readOnly,false);
 assert.equal(entryFuel.fuelDate.value,'2029-05-12');
 entryFuel.fuelDate.value='2026-01-02';entryFuel.fuelDate.onchange();entryFuel.fuelKind.value='Gasolina';entryFuel.fuelFull.value='no';
 cycleComp.value='2029-06';cycleComp.onchange();assert.equal(cyclePay.value,'2029-06-12');assert.equal(entryFuel.fuelDate.value,'2026-01-02');
 cycleSwitch.checked=false;cycleSwitch.onchange();assert.equal(cyclePay.value,'2028-09-01');assert.equal(cycleComp.value,'2029-06');
 // Sequential creation: use the actual modal submit handler, hold a request,
 // then validate the saved snapshot and all reset fields, including failure/retry.
 const oldFetch=context.fetch,oldRender=runInContext('render',context);
 const submitted:any[]=[];let rejectNext=false,releaseRequest:Function|undefined,holdRequest=true,refreshes=0;
 class FormDataDouble {
  form:any;
  constructor(form:any){this.form=form;}
  *[Symbol.iterator](){for(const [name,el] of Object.entries(this.form) as [string,any][]){if(el?.attrs?.name===name&&!el.disabled&&(el.attrs.type!=='checkbox'||el.checked))yield [name,el.value];}}
 }
 Object.assign(context,{FormData:FormDataDouble,refreshEntryTest:()=>{refreshes++;},fetch:async(path:string,init:any)=>{
  if(path.includes('/lookups'))return {ok:true,json:async()=>getLookups(db)};
  if(path.includes('/suggestions'))return {ok:true,json:async()=>automaticRules(db).filter(x=>x.Descricao==='Posto demonstração')};
  if(path.includes('/transactions')&&init.method!=='GET'){
   submitted.push({path,method:init.method,data:JSON.parse(init.body)});
   if(holdRequest){holdRequest=false;await new Promise(resolve=>{releaseRequest=resolve;});}
   if(rejectNext){rejectNext=false;return {ok:false,json:async()=>({error:'Falha de teste'})};}
   return {ok:true,json:async()=>({ids:[12345]})};
  }
  if(path.includes('/purchase')){submitted.push({path,method:init.method,data:JSON.parse(init.body)});return {ok:true,json:async()=>({first:'2029-06'})};}
  throw Error(path);
 }});
 runInContext('render=refreshEntryTest',context);
 const form=byId.get('modal-form'),save=byId.get('save-modal'),submit=()=>form.onsubmit({preventDefault(){},target:form});
 assert.match(byId.get('dialog-body').innerHTML,/Salvar e continuar/);
 byId.get('tx-desc').value='Compra em sequência';byId.get('tx-desc').dataset.suggestionId='777';byId.get('tx-value').value='600';
 byId.get('tx-cat').value=String(selectedCategory);byId.get('tx-cat').onchange();byId.get('tx-sub').value=String(selectedSub);byId.get('tx-sub').onchange();
 byId.get('tx-parcel-count').value='3';byId.get('tx-parcel-start').value='2';
 form.exibicao.value='2029-07';form.tags.value='tag antiga';form.observacao.value='observação antiga';form.fuelDate.disabled=true;
 const firstSave=submit();assert.equal(save.disabled,true);await submit();assert.equal(submitted.length,1);
 releaseRequest!();await firstSave;
 assert.equal(byId.get('dialog').open,true);assert.equal(byId.get('modal-form'),form);assert.equal(save.disabled,false);assert.equal(refreshes,1);
 assert.equal(submitted[0].data.conta,String(cycleTestCard));assert.equal(submitted[0].data.competencia,'2029-06');assert.equal(submitted[0].data.pagamento,'2028-09-01');
 assert.equal(submitted[0].data.parcelas,'3');assert.equal(submitted[0].data.parcelaInicial,'2');assert.equal(submitted[0].data.suggestionId,777);
 assert.equal(byId.get('tx-desc').value,'');assert.equal(byId.get('tx-desc').dataset.suggestionId,undefined);assert.equal(byId.get('tx-value').value,'');
 assert.equal(cycleAccount.value,String(cycleTestCard));assert.equal(cycleComp.value,'2029-06');assert.equal(cyclePay.value,'2028-09-01');assert.equal(form.exibicao.value,'2029-07');
 assert.equal(byId.get('tx-cat').value,'');assert.equal(byId.get('tx-sub').value,'');assert.equal(byId.get('tx-parcel-count').value,'1');assert.equal(byId.get('tx-parcel-start').value,'1');
 assert.equal(form.fuelDate.value,'2028-09-01');assert.equal(form.fuelKind.value,'Etanol');assert.equal(form.fuelFull.value,'yes');
 cyclePay.value='2028-09-02';cyclePay.onchange();assert.equal(form.fuelDate.value,'2028-09-02');cyclePay.value='2028-09-01';cyclePay.onchange();
 assert.equal(form.tags.value,'');assert.equal(form.observacao.value,'');assert.doesNotMatch(byId.get('dialog-body').innerHTML,/tx-repeat/);assert.match(byId.get('entry-saved').textContent,/Lançamento salvo/);assert.equal(byId.get('tx-parcel-preview').hidden,true);
 // Saved-account context beats description suggestions in subsequent entries.
 byId.get('tx-desc').value='posto';byId.get('tx-desc').oninput();await new Promise(r=>setTimeout(r,200));byId.get('tx-desc').onkeydown(key('ArrowDown'));byId.get('tx-desc').onkeydown(key('Enter'));
 assert.equal(cycleAccount.value,String(cycleTestCard));assert.equal(form.tags.value,'carro, combustível');
 byId.get('tx-value').value='20';rejectNext=true;await submit();
 assert.equal(byId.get('dialog').open,true);assert.equal(byId.get('tx-value').value,'20');assert.equal(byId.get('tx-desc').value,'Posto demonstração');assert.match(byId.get('modal-error').textContent,/Falha de teste/);
 assert.equal(refreshes,1);await submit();assert.equal(refreshes,2);assert.equal(byId.get('tx-value').value,'');assert.equal(cycleComp.value,'2029-06');
 byId.get('dialog').close();
 // Cycle-derived payment remains enabled and preserves its dates;
 // recurrence and per-entry fields do not leak into the next purchase.
 await runInContext('transactionDialog(null,{})',context);
 const cycleForm=byId.get('modal-form');byId.get('tx-type').value='2';byId.get('tx-type').onchange();byId.get('tx-account').value=String(cycleTestCard);byId.get('tx-account').onchange();
 byId.get('tx-competency').value='2029-06';byId.get('tx-competency').onchange();
 byId.get('tx-cycle-toggle').checked=true;byId.get('tx-cycle-toggle').onchange();
 cycleForm.fuelDate.disabled=true;byId.get('tx-desc').value='Compra com ciclo';byId.get('tx-value').value='50';
 await cycleForm.onsubmit({preventDefault(){},target:cycleForm});
 assert.equal(byId.get('dialog').open,true);assert.equal(byId.get('tx-cycle-toggle').checked,true);assert.equal(byId.get('tx-pay-date').value,'2029-06-12');assert.equal(byId.get('tx-competency').value,'2029-06');assert.equal(byId.get('tx-value').value,'');
 byId.get('dialog').close();
 // Dedicated credit-card purchase supports the same consecutive flow.
 runInContext("cardPurchaseDialog({id:demoCards.accounts[0].id,nome:'Cartão teste',cycle:{cutoff:25,due:5}})",context);
 const cardForm=byId.get('modal-form');
 assert.equal(cardForm.fuelKind.value,'Etanol');assert.equal(cardForm.fuelFull.value,'yes');
 cardForm.compra.value='2026-12-01';cardForm.compra.onchange();assert.equal(cardForm.fuelDate.value,'2026-12-01');
 cardForm.fuelDate.value='2026-11-30';cardForm.fuelDate.onchange();cardForm.fuelKind.value='Gasolina';cardForm.fuelFull.value='no';
 cardForm.compra.value='2026-12-02';cardForm.compra.onchange();assert.equal(cardForm.fuelDate.value,'2026-11-30');cardForm.fatura.value='2027-01';cardForm.descricao.value='Compra cartão';cardForm.valor.value='30';cardForm.parcelas.value='2';cardForm.categoria.value=String(selectedCategory);cardForm.fuelDate.disabled=true;cardForm.observacao.value='teste';
 await cardForm.onsubmit({preventDefault(){},target:cardForm});
 assert.equal(cardForm.fuelDate.value,'2026-12-02');assert.equal(cardForm.fuelKind.value,'Etanol');assert.equal(cardForm.fuelFull.value,'yes');
 assert.equal(byId.get('dialog').open,true);assert.equal(cardForm.compra.value,'2026-12-02');assert.equal(cardForm.fatura.value,'2027-01');assert.equal(cardForm.descricao.value,'');assert.equal(cardForm.valor.value,'');assert.equal(cardForm.parcelas.value,'1');assert.equal(cardForm.observacao.value,'');
 byId.get('dialog').close();
 // Editing is intentionally single-save and closes the form.
 const editForSequence=transactions(db).find(x=>x.LancamentoId===vehicleIds[0])!;
 Object.assign(context,{editForSequence});await runInContext('transactionDialog(editForSequence)',context);
 const editForm=byId.get('modal-form');await editForm.onsubmit({preventDefault(){},target:editForm});assert.equal(byId.get('dialog').open,false);assert.equal(submitted.at(-1).method,'PUT');
 Object.assign(context,{fetch:oldFetch,restoreEntryRender:oldRender});runInContext('render=restoreEntryRender',context);
 assert.deepEqual(JSON.parse(runInContext("JSON.stringify(cardCycleSuggestion({cutoff:2,due:12},'2026-12-01'))",context)),{period:'2026-12',due:'2026-12-12'});
 assert.deepEqual(JSON.parse(runInContext("JSON.stringify(cardCycleSuggestion({cutoff:2,due:12},'2026-12-02'))",context)),{period:'2027-01',due:'2027-01-12'});
 const editEntry=transactions(db).find(x=>x.LancamentoId===vehicleIds[0])!;
 Object.assign(context,{editEntry});await runInContext("transactionDialog(editEntry)",context);
 assertFieldOrder(byId.get('dialog-body').innerHTML,transactionFields);
 assert.equal(byId.get('tx-desc').value,editEntry.Descricao);
 assert.equal(byId.get('tx-competency').value,String(editEntry.Ano)+'-'+String(editEntry.Mes).padStart(2,'0'));
 byId.get('dialog').close();
 runInContext("cardPurchaseDialog({id:demoCards.accounts[0].id,nome:'Cartão teste',cycle:{cutoff:25,due:5}})",context);
 assertFieldOrder(byId.get('dialog-body').innerHTML,['name="compra"','name="fatura"','name="descricao"','id="card-buy-value"','id="card-buy-count"']);
 const offlineMarkup=readFileSync(join(dir,'offline.html'),'utf8').split('<form id="entry-form">')[1].split('</form>')[0];
 assertFieldOrder(offlineMarkup,['id="payment"','id="competence"','id="description"','id="amount"','id="type"','id="account"','id="category"']);
 assert.equal(byId.get('card-buy-value').dataset.entryKind,'expense');
 const cardPurchaseAmount=byId.get('card-buy-value'),cardPurchaseCount=byId.get('card-buy-count'),cardPurchaseOutput=byId.get('card-buy-preview');
 cardPurchaseCount.value='10';cardPurchaseCount.oninput();assert.equal(cardPurchaseOutput.hidden,true);
 cardPurchaseAmount.value='500';cardPurchaseAmount.oninput();assert.match(cardPurchaseOutput.textContent,/10 × R\s?\$\s?50,00/);
 cardPurchaseAmount.value='100,01';cardPurchaseCount.value='3';cardPurchaseCount.onchange();assert.match(cardPurchaseOutput.textContent,/2 × .*33,34.*1 × .*33,33/);
 byId.get('dialog').close();
 assert.match(runInContext("fuelCaptureHtml()",context),/Odômetro no abastecimento/);
 assert.match(runInContext("fuelFields({id:1,fuel:'Gasolina',full:false,fuelDate:'2026-01-02'})",context),/<option value="no" selected>Não/);
 assert.match(runInContext("fuelFields({id:1,fuel:'',full:null})",context),/<option value="" selected>Não informado/);


 saveFuelExtra(db,vehicleId,{date:'2020-04-01',odometer:'1600',fuel:'Etanol',origin:'third-party'});
 Object.assign(context,{vehicleDemo:vehiclesOverview(db,{id:vehicleId})});
 runInContext("vehTab='fuel';drawVehicles(vehicleDemo)",context);assert.match(byId.get('veh-body').innerHTML,/Abastecimento avulso/);assert.match(byId.get('veh-body').innerHTML,/Pago por terceiro/);assert.match(byId.get('veh-body').innerHTML,/Dados técnicos pendentes/);
 byId.get('veh-extra-new').onclick();assert.match(byId.get('dialog-body').innerHTML,/Somente histórico do veículo/);assert.match(byId.get('dialog-body').innerHTML,/Valor total pago/);byId.get('dialog').close();
 const provisional=householdOverview(db,'2020-03');
 Object.assign(context,{householdPreview:provisional});
 runInContext("drawHousehold(householdPreview)",context);assert.match(byId.get('content').innerHTML,/Prévia — configuração não salva/);assert.equal(typeof byId.get('house-config').onclick,'function');
 byId.get('house-config').onclick();assert.match(byId.get('dialog-body').innerHTML,/Participantes e percentuais/);assert.match(byId.get('house-edit-groups').innerHTML,/Valor fixo mensal/);
 assert.equal(typeof byId.get('house-person-add').onclick,'function');byId.get('house-person-add').onclick();assert.ok(byId.get('house-p-name-2'));byId.get('dialog').close();
 saveHouseholdRule(db,{revision:provisional.revision,from:'2020-03',basis:'competencia',netRefunds:true,participants:[{name:'Pessoa teste A',percentage:'50'},{name:'Pessoa teste B',percentage:'50'}],groups:[{name:'Grupo teste',subcategories:[fuelSub],fixed:'20.01'}]});
 Object.assign(context,{householdDemo:householdOverview(db,'2020-03')});
 runInContext("drawHousehold(householdDemo)",context);byId.get("house-pdf").onclick();assert.match(byId.get("dialog-body").innerHTML,/Relatório de rateio doméstico/);byId.get("dialog").close();assert.match(byId.get('content').innerHTML,/Divisão por participante/);assert.match(byId.get('content').innerHTML,/Memória de cálculo/);assert.match(byId.get('content').innerHTML,/Pessoa teste A/);assert.match(byId.get('content').innerHTML,/Combustível pendente demo/);assert.match(byId.get('content').innerHTML,/Evolução do rateio/);
 assert.equal(typeof byId.get('house-csv').onclick,'function');
 runInContext('drawCategories()',context);assert.match(byId.get('content').innerHTML,/Mesclar categorias/);
 runInContext('drawAccounts(demoAccounts)',context);assert.match(byId.get('content').innerHTML,/Tipos de conta/);
 runInContext("lookup.images={accounts:{[demoAccounts[0].ContaId]:'a'.repeat(64)},categories:{},subcategories:{}};drawAccounts(demoAccounts)",context);
 assert.match(byId.get('content').innerHTML,/api\/catalog-images\/accounts\//);
 runInContext('accountDialog(demoAccounts[0])',context);assert.match(byId.get('dialog-body').innerHTML,/Logo da conta/);assert.match(byId.get('dialog-body').innerHTML,/type="file"/);
 assert.equal(typeof byId.get('catalog-image-file').onchange,'function');assert.equal(typeof byId.get('catalog-delete').onclick,'function');
 byId.get('catalog-image-remove').onclick();assert.match(byId.get('catalog-image-preview').innerHTML,/Sem imagem/);byId.get('dialog').close();

 Object.assign(context,{monthlyDemo:monthlySummary(db,{period:localDate().slice(0,7),all:'1',transfers:'1'})});
 runInContext('drawMonthlySummary(monthlyDemo)',context);
 assert.match(byId.get('content').innerHTML,/Ativos \/ receitas/);assert.match(byId.get('content').innerHTML,/Passivos \/ despesas/);assert.match(byId.get('content').innerHTML,/Saldo de hoje/);assert.equal(typeof byId.get('classic-prev').onclick,'function');assert.equal(typeof byId.get('classic-transfers').onchange,'function');
 Object.assign(context,{balanceDemo:balanceHistory(db,{base:'competencia',from:'2020-01',to:'2020-12'}),reviewDemo:ledgerReview(db)});
 runInContext('drawBalanceHistory(balanceDemo)',context);
 assert.match(byId.get('content').innerHTML,/Fechamento projetado/);assert.match(byId.get('content').innerHTML,/Demonstrativo por conta/);assert.equal(typeof byId.get('balance-form').onsubmit,'function');assert.equal(typeof byId.get('balance-csv').onclick,'function');assert.match(byId.get('content').innerHTML,/balance-table-number/);assert.doesNotMatch(byId.get('content').innerHTML,/<td class="balance-number/);
 runInContext('drawLedgerReview(reviewDemo)',context);
 assert.match(byId.get('content').innerHTML,/A consulta não altera dados/);assert.match(byId.get('content').innerHTML,/Transferência sem vínculo/);assert.equal(typeof byId.get('review-kind').onchange,'function');

 const notifications=new NotificationManager(tmp,true);
 try{saveNotificationRule(db,{title:'Lembrete de teste',message:'& <teste>',kind:'monthly',start:'2026-01-01',time:'09:00',active:true,email:true,push:true});
 Object.assign(context,{noticeDemo:{...notifications.overview(db),secure:true}});
 runInContext('drawNotifications(noticeDemo)',context);assert.match(byId.get('content').innerHTML,/Lembrete de teste/);assert.match(byId.get('content').innerHTML,/Notificações no celular/);
 assert.equal(typeof byId.get('new-reminder').onclick,'function');byId.get('new-reminder').onclick();assert.match(byId.get('dialog-body').innerHTML,/Recorrência/);byId.get('dialog').close();
 const backups=new BackupManager(tmp,true);await backups.create(db);Object.assign(context,{backupDemo:{...backups.list(),secure:true}});
 runInContext('drawBackups(backupDemo)',context);assert.match(byId.get('content').innerHTML,/Configurar agendamento/);assert.match(byId.get('content').innerHTML,/Conferir \/ restaurar/);
 byId.get('backup-policy').onclick();assert.match(byId.get('dialog-body').innerHTML,/Retenção automática/);byId.get('dialog').close();
 }finally{notifications.state.close();}
 const audit=new AuditStore(tmp,true);
 try{
 const id=audit.begin(auditRoute('POST','/api/backups/restore')!,'local');audit.finish(id,'ok',200);
 Object.assign(context,{auditDemo:audit.query()});runInContext('drawAudit(auditDemo)',context);
 assert.match(byId.get('content').innerHTML,/Restaurar banco financeiro/);
 assert.match(byId.get('content').innerHTML,/horário de Brasília/);assert.match(byId.get('content').innerHTML,/Concluída/);
 assert.equal(typeof byId.get('audit-export').onclick,'function');assert.equal(typeof byId.get('audit-form').onsubmit,'function');
 }finally{audit.close();}

});

test('interface: category tints keep parent darker, alternate children and preserve text contrast in both themes',()=>{
 const js=readFileSync(resolve(import.meta.dirname,'../public/app.js'),'utf8');
 // Evaluate the production pure palette function without executing unrelated UI setup.
 const context=createContext({});
 runInContext(js.slice(js.indexOf('const color='),js.indexOf('const datefmt='))+js.slice(js.indexOf('function reportCategoryPalette('),js.indexOf('function reportTreeTable(')),context);
 const luminance=(hex:string)=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((sum,x,i)=>sum+x*[.2126,.7152,.0722][i],0);
 const contrast=(x:string,y:string)=>{const a=luminance(x),b=luminance(y);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);};
 const palette=(value:string)=>JSON.parse(runInContext('JSON.stringify(reportCategoryPalette('+JSON.stringify(value)+'))',context));
 for(const v of ['#ff0000','#0000ff','#00ff00','#ffff00','#ffffff','#000000','#000080','#ea6574','#64748b','invalid','";<script>']){
  const p=palette(v);
  for(const theme of ['dark','light']){
   const {parent,childA,childB,accent}=p[theme];
   assert.ok(luminance(parent)<luminance(childA)&&luminance(childA)<luminance(childB),v+' '+theme);
   assert.ok(contrast(parent,accent)>=4.5,v+' '+theme+' accent');
   const text=theme==='dark'?['#f0f4fa','#bdcddd','#70edc3','#ffd096','#ffa5b6']:['#162536','#465a70','#075c43','#88440c','#95243d'];
   for(const bg of [parent,childA,childB])for(const fg of text)assert.ok(contrast(bg,fg)>=4.5,v+' '+theme+' '+bg+' '+fg);
  }
 }
 assert.deepEqual(palette('invalid'),palette('#64748b'));
 assert.notEqual(palette('#ff0000').dark.parent,palette('#0000ff').dark.parent);
 const css=readFileSync(resolve(import.meta.dirname,'../public/style.css'),'utf8');
 assert.match(css,/\.tree-child:nth-child\(even\)\{background:var\(--tree-child-a\)/);
 assert.match(css,/\.tree-child:nth-child\(odd\)\{background:var\(--tree-child-b\)/);
});

test('interface: conversão local redimensiona imagens com proporção, alfa e liberação da URL temporária',async()=>{
 const js=readFileSync(resolve(import.meta.dirname,'../public/app.js'),'utf8');
 const source=js.slice(js.indexOf('async function rasterizeCatalogImage('),js.indexOf('function wireCatalogImageEditor('));
 let w=1200,h=600,fail=false,created=0,revoked=0;const draws:any[]=[];
 class ImageMock {
  naturalWidth=w;naturalHeight=h;onload:any;onerror:any;
  set src(_v:string){if(fail)this.onerror();else this.onload();}
 }
 const canvas={width:0,height:0,getContext:(kind:string,options:any)=>{assert.equal(kind,'2d');assert.equal(options.alpha,true);return {drawImage:(...args:any[])=>draws.push(args)};},toDataURL:(kind:string)=>{assert.equal(kind,'image/png');return 'data:image/png;base64,AAAA';}};
 const ctx=createContext({Image:ImageMock,URL:{createObjectURL:()=>{created++;return 'blob:mock';},revokeObjectURL:()=>revoked++},document:{createElement:(tag:string)=>{assert.equal(tag,'canvas');return canvas;}}});
 runInContext(source,ctx);const rasterize=runInContext('rasterizeCatalogImage',ctx);
 const parsed=await rasterize({size:1234,name:'original.jpg'});assert.equal(parsed.width,256);assert.equal(parsed.height,128);assert.equal(draws[0][3],256);assert.equal(draws[0][4],128);assert.equal(Object.hasOwn(parsed,'name'),false);
 w=10;h=5;assert.equal((await rasterize({size:100,name:'tiny.bmp'})).width,10);
 fail=true;await assert.rejects(rasterize({size:100,name:'unknown.heic'}),/não conseguiu abrir/);
 fail=false;w=16001;await assert.rejects(rasterize({size:100}),/Imagem muito grande/);
 await assert.rejects(rasterize({size:13*1024*1024}),/12 MB/);
 assert.equal(created,4);assert.equal(revoked,created);
});


test('prévia de parcelas: divisão exata, parcela inicial, valores inválidos e atualização do formulário',()=>{
 const normalize=(s:string)=>s.replace(/\u00a0/g,' ');
 assert.equal(normalize(installmentPreview('500','10')),'10 × R$ 50,00');
 assert.equal(normalize(installmentPreview('100,00','3')),'1 × R$ 33,34 + 2 × R$ 33,33');
 assert.equal(normalize(installmentPreview('100.01','3','2')),'Parcelas restantes: 1 × R$ 33,34 + 1 × R$ 33,33');
 assert.equal(normalize(installmentPreview('100,01','3','3')),'Parcelas restantes: 1 × R$ 33,33');
 assert.match(installmentPreview('0,01','3'),/insuficiente/);
 for(const [value,count,start] of [['','10','1'],['500','1','1'],['500','361','1'],['500','2.5','1'],['500','3','4'],['1.234,56','3','1'],['100,001','3','1'],['10000000001','3','1']])assert.equal(installmentPreview(value,count,start),'');
 const input:any={value:'500'},quantity:any={value:'10'},output:any={};
 const refresh=wireInstallmentPreview(input,quantity,output);
 assert.equal(normalize(output.textContent),'10 × R$ 50,00');assert.equal(output.hidden,false);
 quantity.value='5';quantity.oninput();assert.equal(normalize(output.textContent),'5 × R$ 100,00');
 input.value='600';input.onchange();assert.equal(normalize(output.textContent),'5 × R$ 120,00');
 quantity.disabled=true;refresh();assert.equal(output.hidden,true);
 quantity.disabled=false;input.value='';quantity.value='1';refresh();assert.equal(output.hidden,true);
});
