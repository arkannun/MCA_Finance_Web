import {cardCycleSuggestion,cardCycleDay} from './card-cycle.js';
import {wireInstallmentPreview} from './installment-preview.js';
const $=id=>document.getElementById(id);
const money=c=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(c/100);
const cents=v=>Math.round(Number(v)*100);
const dateNow=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'});
const monthLast=m=>{const [y,n]=m.split('-').map(Number);return m+'-'+String(new Date(Date.UTC(y,n,0)).getUTCDate()).padStart(2,'0');};
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;");
const color=v=>/^#[0-9a-f]{6}$/i.test(v||'')?v:'#64748b';
const datefmt=v=>{if(!v)return '—';const raw=String(v),m=raw.match(/^(\d{4})-(\d{2})(?:-(\d{2}))?(?:$|[T ])/);return m?(m[3]?m[3]+'/':'')+m[2]+'/'+m[1]:raw;};
const competency=l=>String(l.Mes).padStart(2,'0')+'/'+l.Ano;
const dateCreated=v=>v?(/(?:Z|[+-]\d{2}:\d{2})$/i.test(String(v))?new Date(v).toLocaleDateString('pt-BR',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}):datefmt(v)):'—';
const monthfmt=v=>new Date(Number(v.slice(0,4)),Number(v.slice(5,7))-1,1).toLocaleDateString('pt-BR',{month:'long',year:'numeric'});
const icons={
 dashboard:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
 recurring:'<path d="M20 7H6l3-3M6 17h14l-3 3M4 7v4m16 6v-4"/>',
 transactions:'<path d="M4 7h15m-4-4 4 4-4 4M20 17H5m4-4-4 4 4 4"/>',
 cards:'<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 10h18m-13 5h3m3 0h3"/>',
 balances:'<path d="M4 4v16h16M7 15l4-5 4 2 6-7M16 5h5v5"/>',
 accounts:'<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 10h18m-5 4h2"/>',
 automatic:'<path d="M4 5h16M4 12h16M4 19h16m-9-17 3 3-3 3m-1 1-3 3 3 3m1 1 3 3-3 3"/>',
 categories:'<path d="M3 3h8l10 10-8 8L3 11z"/><circle cx="7.5" cy="7.5" r="1"/>',
 budgets:'<path d="M12 3v9h9M20.5 16A9 9 0 1 1 8 3.9M15 3.6a9 9 0 0 1 5.4 5.4"/>',
 investments:'<path d="M4 19V5m0 14h16M7 15l4-4 3 2 6-7m-5 0h5v5"/>',
 reports:'<path d="M4 3v18h17M8 16v-4m5 4V7m5 9V4"/>',
 vehicles:'<path d="M3 16v-4l2-5h14l2 5v4M3 12h18M5 16v2m14-2v2M7 14h2m6 0h2"/><rect x="3" y="11" width="18" height="6" rx="2"/>',
 household:'<path d="M3 10l9-7 9 7v10H3zM12 8v8m-4-4h8"/>',
 works:'<path d="M3 21h18M5 21V9l7-6 7 6v12M9 21v-7h6v7M5 10h14"/>',
 notifications:'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>',
 backups:'<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 4 16 4 16 0V5M4 12c0 4 16 4 16 0"/>',
 audit:'<path d="M12 2 4 5v6c0 5 4 8 8 11 4-3 8-6 8-11V5zM8 12l3 3 5-6"/>',
 settings:'<circle cx="12" cy="12" r="3"/><path d="m12 2 2 3 4 1 1 3 3 3-3 3-1 3-4 1-2 3-2-3-4-1-1-3-3-3 3-3 1-3 4-1z"/>'
};
const svg=name=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+icons[name]+'</svg>';
icons.monthly=icons.balances;icons.offline=icons.transactions;
const nav=[['dashboard','Visão geral'],['monthly','Resumo mensal'],['offline','Lançamento offline'],['transactions','Lançamentos'],['recurring','Recorrências'],['accounts','Contas'],['balances','Saldos por período'],['cards','Cartões'],['categories','Categorias'],['automatic','Categorias automáticas'],['budgets','Orçamentos'],['reports','Relatórios'],['investments','Investimentos'],['works','Obras'],['household','Rateio doméstico'],['vehicles','Veículos'],['notifications','Notificações'],['backups','Backups e restauração'],['audit','Auditoria'],['settings','Configurações']];
let page='dashboard',lookup=null,rows=[],dashboardData=null,display=false,pageNumber=1,sort={key:'DataCompetencia',dir:-1},filters=ledgerFilterDefaults(),selected=new Set(),demo=false;
let monthlyFilter={base:'exibicao',account:'',all:'0',transfers:'0'},monthlySort={key:'payment',direction:1};
let balanceFilter={base:'pagamento',from:dateNow().slice(0,7)+'-01',to:monthLast(dateNow().slice(0,7)),scope:'all',account:''},ledgerReviewFilter={kind:'all',page:1},balanceTab='balances';
let auditFilter={from:'',to:'',area:'',result:'',source:'',page:1};
let currentApi=0,toastTimer,sessionActive=false;
let txPresets=[],txPresetsError='',txPresetId='',txPageSize=35,txAnchor=null;
let trendMonths=6,trendPeriod='';
function applyTheme(theme){
 document.documentElement.dataset.theme=theme;
 const b=$('theme-toggle');if(b){b.textContent=theme==='dark'?'☀':'☾';b.title=theme==='dark'?'Ativar tema claro':'Ativar tema escuro';b.setAttribute('aria-label',b.title);}
 try{localStorage.setItem('mca-theme',theme);}catch{}
}
let initialTheme='dark';try{if(localStorage.getItem('mca-theme')==='light')initialTheme='light';}catch{}
applyTheme(initialTheme);
$('theme-toggle').onclick=()=>applyTheme(document.documentElement.dataset.theme==='dark'?'light':'dark');

let cardMonths=12,cardBasis='exibicao',cardAccount='',cardDetail='';
let txDisplay=false,txRange='month',txFrom=dateNow().slice(0,7),txTo=dateNow().slice(0,7),budgetRef=dateNow(),reportFilter={inicio:dateNow().slice(0,7),fim:dateNow().slice(0,7),base:'competencia',conta:''};
function toast(msg,bad=false){const t=$('toast');t.textContent=msg;t.className='show'+(bad?' bad':'');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.className='',4000);}
async function api(path,method='GET',data){const res=await fetch('/api'+path,{method,headers:{'Content-Type':'application/json'},...(data===undefined?{}:{body:JSON.stringify(data)})});const j=await res.json();if(!res.ok){if(res.status===401&&path!='/login'){showLogin();}throw new Error(j.error||'Falha na operação.');}return j;}
function showLogin(){sessionActive=false;$('app').classList.add('hidden');$('login').classList.remove('hidden');$('password').focus();}
function showApp(session){sessionActive=true;demo=session.demo;$('demo-label').classList.toggle('hidden',!demo);$('login').classList.add('hidden');$('app').classList.remove('hidden');navigate('dashboard');if(globalThis.isSecureContext&&navigator.serviceWorker)navigator.serviceWorker.register('/sw.js',{updateViaCache:'none'}).then(registration=>registration.update().catch(()=>{})).catch(()=>{});}
$('login-form').addEventListener('submit',async e=>{e.preventDefault();$('login-error').textContent='';try{const result=await api('/login','POST',{password:$('password').value});$('password').value='';showApp(result);}catch(e){$('login-error').textContent=e.message;}});
$('logout').onclick=async()=>{try{await api('/logout','POST',{});}finally{showLogin();}};
$('period').value=dateNow().slice(0,7);
$('period').onchange=()=>{pageNumber=1;txResetForHeader();trendPeriod=$('period').value;if(page==='reports'){reportFilter.inicio=$('period').value;reportFilter.fim=$('period').value;}render();};
$('menu').onclick=()=>$('sidebar').classList.toggle('open');
$('new-transaction').onclick=()=>transactionDialog();$('shortcut-help').onclick=()=>shortcutDialog();
$('close-dialog').onclick=()=>$('dialog').close();
$('nav').innerHTML=nav.map(([id,label])=>'<button class="nav-btn" data-page="'+id+'">'+svg(id)+'<span>'+label+'</span></button>').join('');
$('nav').addEventListener('click',e=>{const button=e.target.closest('[data-page]');if(button){navigate(button.dataset.page);$('sidebar').classList.remove('open');}});
function navigate(p){if(p==='offline'){window.location.href='/offline.html';return;}page=p;selected.clear();txAnchor=null;pageNumber=1;document.querySelectorAll('[data-page]').forEach(x=>x.classList.toggle('active',x.dataset.page===page));$('crumb').textContent=nav.find(x=>x[0]===p)[1];render();}
function heading(title,subtitle,actions=''){return '<div class="heading"><div><h1>'+esc(title)+'</h1><p>'+esc(subtitle)+'</p></div><div class="actions">'+actions+'</div></div>';}
const activeDisplay=()=>page==='transactions'?txDisplay:display;
const query=()=>'?period='+encodeURIComponent($('period').value)+'&display='+(activeDisplay()?1:0);
function switchDisplay(){return '<label class="check"><input type="checkbox" id="display-mode" '+(activeDisplay()?'checked':'')+'> Competência de exibição</label>';}
function wireDisplay(){const el=$('display-mode');if(el)el.onchange=()=>{if(page==='transactions'){txDisplay=el.checked;selected.clear();txAnchor=null;}else{display=el.checked;}pageNumber=1;render();};}
async function render(){
 const request=++currentApi;const target=$('content');target.innerHTML='<div class="empty">Carregando…</div>';
 try{
  lookup=await api('/lookups');if(request!==currentApi)return;
  if(page==='dashboard'){const d=await api('/dashboard'+query());if(request!==currentApi)return;dashboardData=d;drawDashboard(d);}
  else if(page==='vehicles'){const r=await api('/vehicles?'+new URLSearchParams({id:vehSelected,from:vehFrom,to:vehTo}));if(request!==currentApi)return;drawVehicles(r);}
  else if(page==='household'){const r=await api('/household?period='+encodeURIComponent($('period').value));if(request!==currentApi)return;drawHousehold(r);}
  else if(page==='works'){const r=await api('/works'+(workSelected?'?id='+encodeURIComponent(workSelected):''));if(request!==currentApi)return;drawWorks(r);}
  else if(page==='investments'){const r=await api('/investments');if(request!==currentApi)return;drawInvestments(r);}
  else if(page==='reports'){const r=await api('/report?'+new URLSearchParams(reportFilter));if(request!==currentApi)return;drawFinancialReport(r);}
  else if(page==='budgets'){const r=await api('/budgets?reference='+encodeURIComponent(budgetRef));if(request!==currentApi)return;drawBudgets(r);}
  else if(page==='transactions'){const params=txRange==='all'?'&all=1':txRange==='range'?'&'+new URLSearchParams({from:txFrom,to:txTo}):'';const [r,presets]=await Promise.all([api('/transactions'+query()+params),api('/ledger-presets').catch(e=>({error:e.message}))]);if(request!==currentApi)return;rows=r;txPresetsError=presets.error||'';txPresets=Array.isArray(presets)?presets:[];const available=new Set(rows.map(x=>x.LancamentoId));for(const id of selected)if(!available.has(id))selected.delete(id);drawTransactions();}
  else if(page==='recurring'){const r=await api('/recurrences');if(request!==currentApi)return;drawRecurrences(r);}
  else if(page==='cards'){const r=await api('/cards?'+new URLSearchParams({period:$('period').value,months:cardMonths,base:cardBasis}));if(request!==currentApi)return;drawCards(r);}
  else if(page==='accounts'){const a=await api('/accounts');if(request!==currentApi)return;drawAccounts(a);}
  else if(page==='monthly'){const r=await api('/monthly-summary?'+new URLSearchParams({...monthlyFilter,period:$('period').value}));if(request!==currentApi)return;drawMonthlySummary(r);}
  else if(page==='balances'){if(balanceTab==='review'){const r=await api('/ledger-review?'+new URLSearchParams(ledgerReviewFilter));if(request!==currentApi)return;drawLedgerReview(r);}else{const r=await api('/balance-history?'+new URLSearchParams(balanceFilter));if(request!==currentApi)return;drawBalanceHistory(r);}}
  else if(page==='categories')drawCategories();
  else if(page==='automatic'){const r=await api('/automatic-rules');if(request!==currentApi)return;drawAutomaticRules(r);}
  else if(page==='notifications'){const r=await api('/notifications');if(request!==currentApi)return;drawNotifications(r);}
  else if(page==='backups'){const r=await api('/backups');if(request!==currentApi)return;drawBackups(r);}
  else if(page==='audit'){const r=await api('/audit?'+new URLSearchParams(auditFilter));if(request!==currentApi)return;drawAudit(r);}
  else if(page==='settings')drawSettings();
  wireDisplay();
 }catch(e){if(request===currentApi)target.innerHTML='<div class="notice">'+esc(e.message)+'</div>';}
}
function kpi(label,value,foot,sign,icon){return '<div class="kpi '+sign+'"><div class="kpi-top">'+esc(label)+'<span class="kpi-icon">'+icon+'</span></div><div class="kpi-value '+(sign==='green'?'green-text':sign==='red'?'red-text':'')+'">'+money(value)+'</div><small>'+esc(foot)+'</small></div>';}
// Compact finance dashboard. All amounts come from the authenticated server.
const chartPalette=['#32b9e8','#927af1','#f7a447','#3ed1a1','#ed789d','#6d91ef','#dec06c','#8292ad'];
const pct=(a,b)=>b?100*a/b:0;
const pctFmt=n=>new Intl.NumberFormat('pt-BR',{maximumFractionDigits:1}).format(n)+'%';
const shortMoney=c=>new Intl.NumberFormat('pt-BR',{notation:'compact',maximumFractionDigits:1}).format(c/100);
const shortMonth=p=>datefmt(p);
function changeLabel(now,old,cost=false){
 if(!old)return '<span class="delta neutral">'+(now===old?'Sem variação':'Sem base anterior')+'</span>';
 const delta=(now-old)/Math.abs(old)*100,positive=cost?delta<=0:delta>=0;
 return '<span class="delta '+(positive?'good':'bad')+'">'+(delta>0?'↑ ':delta<0?'↓ ':'')+pctFmt(Math.abs(delta))+' <span>vs. mês anterior</span></span>';
}
function overviewMetric(label,value,foot,delta,style=''){
 return '<div class="overview-metric '+style+'"><div class="metric-name">'+esc(label)+'</div><strong class="metric-number">'+money(value)+'</strong><div class="metric-foot">'+esc(foot)+'</div>'+delta+'</div>';
}
function drawDashboard(d){
 const accounts=d.accounts.filter(a=>a.Ativo&&a.MostrarNoDashBoard);
 const projected=d.accounts.filter(a=>a.Ativo).reduce((n,a)=>n+a.projetado,0);
 const previous=d.trend.at(-2)||{receitas:0,despesas:0};
 const cats=d.categories.slice(0,7),other=d.categories.slice(7).reduce((n,c)=>n+c.value,0);
 if(other)cats.push({name:'Outras categorias',value:other,id:null});
 const segments=cats.map((a,i)=>({...a,chartColor:chartPalette[i]}));let running=0;
 const ring=segments.length&&d.despesas?'conic-gradient('+segments.map(a=>{const from=running;running+=pct(a.value,d.despesas);return a.chartColor+' '+from+'% '+running+'%';}).join(',')+')':'var(--track)';
 $('content').innerHTML=heading('Visão geral',monthfmt(d.period)+' · '+(display?'Competência de exibição':'Competência contábil'),switchDisplay()+'<button class="secondary" id="to-report">Relatório financeiro ↗</button>')+
 '<section class="overview-hero"><div class="overview-balance"><div class="metric-name"><span class="balance-mark">◈</span> Saldo consolidado</div><strong class="balance-number">'+money(d.totalSaldo)+'</strong><div class="metric-foot">Posição efetivada até hoje · contas ativas</div><div class="balance-projection"><span>Saldo projetado</span><b>'+money(projected)+'</b></div></div>'+
 overviewMetric('Receitas do mês',d.receitas,'Efetivadas: '+money(d.entradasPagas),changeLabel(d.receitas,previous.receitas),'income')+
 overviewMetric('Despesas do mês',d.despesas,'Programadas: '+money(d.pendentes),changeLabel(d.despesas,previous.despesas,true),'expense')+
 overviewMetric('Resultado do mês',d.resultado,'Receitas menos despesas', '<span class="delta '+(d.resultado>=0?'good':'bad')+'">'+(d.receitas?'Margem '+pctFmt(pct(d.resultado,d.receitas)):'Sem receita no mês')+'</span>',d.resultado>=0?'income':'expense')+'</section>'+(d.externalPayments?'<div class="notice">Pagamentos avulsos de cartão nesta competência: <strong>'+money(d.externalPayments)+'</strong>. Ajustam o saldo do cartão sem compor receitas, despesas ou transferências.</div>':'')+
 '<div class="analytics-grid"><section class="panel analytics-flow"><div class="panel-head"><div><h2>Fluxo financeiro</h2><p>Receitas e despesas por competência</p></div><div class="segmented" aria-label="Intervalo do gráfico"><button data-trend-range="6" aria-pressed="'+(trendMonths===6)+'">6 meses</button><button data-trend-range="12" aria-pressed="'+(trendMonths===12)+'">12 meses</button></div></div><div class="chart-legend"><span><i class="income-swatch"></i>Receitas</span><span><i class="expense-swatch"></i>Despesas</span><span class="muted">Selecione um mês para ver os valores</span></div><div id="flow-chart">'+flowChart(d.trend.slice(-trendMonths),trendPeriod)+'</div><div id="flow-readout"></div></section>'+
 '<section class="panel analytics-category"><div class="panel-head"><div><h2>Distribuição das despesas</h2><p>Participação de cada categoria</p></div><button id="cat-report" class="link-btn">Relatório →</button></div><div class="donut-modern"><div class="ring-modern" role="img" aria-label="Distribuição por categoria" style="--ring:'+ring+'"><div class="ring-center"><small>Total do mês</small><b>'+money(d.despesas)+'</b><small>'+d.categories.length+' categorias</small></div></div><div class="ring-legend">'+(segments.length?segments.map(x=>'<button class="ring-row" data-dash-category="'+(x.id??'')+'" '+(x.id==null?'disabled':'')+' title="'+esc(x.name+': '+money(x.value))+'"><i style="--segment:'+x.chartColor+'"></i><span>'+esc(x.name)+'</span><b>'+pctFmt(pct(x.value,d.despesas))+'</b><small>'+money(x.value)+'</small></button>').join(''):'<p class="muted">Sem despesas nesta competência.</p>')+'</div></div></section>'+
 '<section class="panel analytics-net"><div class="panel-head"><div><h2>Resultado mensal</h2><p>Receitas − despesas · últimos 6 meses</p></div><span class="tag">'+(d.resultado>=0?'Superávit':'Déficit')+'</span></div>'+netChart(d.trend.slice(-6))+'</section>'+
 '<section class="panel analytics-payments"><div class="panel-head"><div><h2>Efetivação da competência</h2><p>Conforme a data de pagamento registrada</p></div></div>'+paymentMeter('Receitas',d.entradasPagas,d.receitas,'income')+paymentMeter('Despesas',d.saidasPagas,d.despesas,'expense')+'<div class="payment-metrics"><div><small>Despesas a efetivar</small><strong>'+money(d.pendentes)+'</strong></div><div><small>Transferências</small><strong>'+money(d.transferencias)+'</strong></div></div></section></div>'+
 '<section class="panel dashboard-accounts"><div class="panel-head"><div><h2>Minhas contas</h2><p>Posições efetivas e projetadas de hoje</p></div><button id="all-accounts" class="link-btn">Gerenciar contas →</button></div>'+accountOverview(accounts)+'</section>'+
 '<section class="panel table-panel"><div class="panel-head"><div><h2>Lançamentos recentes</h2><p>Na competência selecionada</p></div><button class="link-btn" id="all-transactions">Ver lançamentos →</button></div>'+table(d.recent,false)+'</section>';
 const goReport=()=>{reportFilter={...reportDefaults(d.period),base:display?'exibicao':'competencia'};reportView='overview';reportDetailPage=1;navigate('reports');};
 $('to-report').onclick=goReport;$('cat-report').onclick=goReport;$('all-accounts').onclick=()=>navigate('accounts');$('all-transactions').onclick=()=>dashTransactions({},d.period);
 document.querySelectorAll('[data-dash-category]').forEach(el=>el.onclick=()=>dashTransactions({category:el.dataset.dashCategory},d.period));
 document.querySelectorAll('[data-dash-account]').forEach(el=>el.onclick=()=>dashTransactions({account:el.dataset.dashAccount},d.period));
 const updateFlow=(period)=>{
  const data=d.trend.slice(-trendMonths),row=data.find(x=>x.period===period)||data.at(-1);if(!row)return;
  trendPeriod=row.period;
  document.querySelectorAll('[data-flow-month]').forEach(el=>{const active=el.dataset.flowMonth===row.period;el.classList.toggle('active',active);el.setAttribute('aria-pressed',String(active));});
  $('flow-readout').innerHTML='<div class="flow-readout"><b>'+esc(monthfmt(row.period))+'</b><span>Receitas <strong class="green-text">'+money(row.receitas)+'</strong></span><span>Despesas <strong class="expense-text">'+money(row.despesas)+'</strong></span><span>Resultado <strong class="'+(row.receitas>=row.despesas?'green-text':'red-text')+'">'+money(row.receitas-row.despesas)+'</strong></span><button class="link-btn" id="flow-open-month">Abrir mês →</button></div>';
  $('flow-open-month').onclick=()=>{$('period').value=row.period;render();};
 };
 const wireFlow=()=>{document.querySelectorAll('[data-flow-month]').forEach(el=>el.onclick=()=>updateFlow(el.dataset.flowMonth));updateFlow(trendPeriod);};
 document.querySelectorAll('[data-trend-range]').forEach(el=>el.onclick=()=>{trendMonths=Number(el.dataset.trendRange);document.querySelectorAll('[data-trend-range]').forEach(b=>b.setAttribute('aria-pressed',String(b===el)));$('flow-chart').innerHTML=flowChart(d.trend.slice(-trendMonths),trendPeriod);wireFlow();});
 wireFlow();
}
function dashTransactions(extra,period){txDisplay=display;filters={...ledgerFilterDefaults(),...extra};txPresetId='';txRange='month';$('period').value=period;navigate('transactions');}
function flowChart(data,active='',interactive=true){
 const max=Math.max(1,...data.flatMap(x=>[x.receitas,x.despesas]));
 const unit=10**Math.floor(Math.log10(max));const cap=Math.ceil(max/unit*2)*unit/2;
 return '<div class="flow-chart-scroll"><div class="flow-chart" style="--cols:'+data.length+'"><div class="flow-axis">'+[1,.75,.5,.25,0].map(x=>'<span>'+shortMoney(cap*x)+'</span>').join('')+'</div><div class="flow-plot"><div class="flow-gridlines">'+Array.from({length:5},()=>'<i></i>').join('')+'</div><div class="flow-columns">'+data.map(x=>{
  const tag=interactive?'button':'div';return '<'+tag+(interactive?' type="button" data-flow-month="'+x.period+'" aria-pressed="'+(x.period===active)+'"':'')+' class="flow-month '+(x.period===active?'active':'')+'" title="'+esc(monthfmt(x.period)+': receitas '+money(x.receitas)+', despesas '+money(x.despesas))+'"><span class="flow-bars"><i class="bar-income" style="height:'+pct(x.receitas,cap)+'%"></i><i class="bar-expense" style="height:'+pct(x.despesas,cap)+'%"></i></span><span class="flow-month-label">'+esc(shortMonth(x.period))+'</span></'+tag+'>';
 }).join('')+'</div></div></div></div>';
}
function netChart(data){
 const v=data.map(x=>({...x,net:x.receitas-x.despesas})),max=Math.max(1,...v.map(x=>Math.abs(x.net)));
 return '<div class="net-chart">'+v.map(x=>'<div class="net-column" title="'+esc(monthfmt(x.period)+' · '+money(x.net))+'"><small class="'+(x.net>=0?'green-text':'red-text')+'">'+esc(shortMoney(x.net))+'</small><div class="net-positive"><i style="height:'+(x.net>0?pct(x.net,max):0)+'%"></i></div><div class="net-negative"><i style="height:'+(x.net<0?pct(-x.net,max):0)+'%"></i></div><span>'+esc(shortMonth(x.period))+'</span></div>').join('')+'</div>';
}
function paymentMeter(name,paid,total,kind){return '<div class="payment-meter"><div class="payment-label"><b>'+name+'</b><span>'+pctFmt(pct(paid,total))+' efetivado</span></div><div class="meter-track"><i class="'+kind+'" style="width:'+Math.max(0,Math.min(100,pct(paid,total)))+'%"></i></div><div class="payment-label muted"><span>'+money(paid)+' efetivado</span><span>'+money(Math.max(0,total-paid))+' programado</span></div></div>';}
function accountOverview(accounts){return accounts.length?'<div class="account-overview-grid">'+accounts.map(a=>'<button type="button" class="account-overview" data-dash-account="'+a.ContaId+'" style="--account:'+color(a.Cor)+'"><span class="account-overview-name">'+(catalogThumb('accounts',a.ContaId,'acct-thumb')||'<i></i>')+'<span><b>'+esc(a.NomeConta)+'</b><small>'+esc(a.Tipo||'Conta')+'</small></span></span><span class="account-overview-bal"><b class="'+(a.saldo<0?'red-text':'')+'">'+money(a.saldo)+'</b><small>Projetado '+money(a.projetado)+'</small></span></button>').join('')+'</div>':'<div class="notice">Cadastre uma conta para começar.</div>';}
function accountCard(a,edit){return '<article class="account-card" style="--account:'+color(a.Cor)+'"><div class="name"><span class="catalog-name">'+catalogThumb('accounts',a.ContaId,'acct-thumb')+esc(a.NomeConta)+'</span>'+(edit?'<button class="link-btn" data-account="'+a.ContaId+'">Editar</button>':'<span class="muted">Conta</span>')+'</div><strong class="'+(a.saldo<0?'red-text':'')+'">'+money(a.saldo)+'</strong><div class="muted"><span>'+esc(a.Tipo||'')+(a.Ativo?'':' · Inativa')+'</span><span>Projetado: '+money(a.projetado)+'</span></div></article>';}
function drawAccounts(a){
 const active=a.filter(x=>x.Ativo);
 $('content').innerHTML=heading('Contas','Gerencie saldos, tipos e a ordem de exibição.','<button class="secondary" id="account-catalog-export">CSV de contas</button><button class="secondary" id="open-balance-history">Saldos por período</button><button class="secondary" id="manage-types">Tipos de conta</button><button class="primary" id="new-account">＋ Nova conta</button>')+'<div class="kpis">'+kpi('Saldo efetivo',active.reduce((s,x)=>s+x.saldo,0),'Contas ativas','','◈')+kpi('Saldo projetado',active.reduce((s,x)=>s+x.projetado,0),'Todos os lançamentos registrados','','≈')+'</div><div class="accounts-row">'+a.map((x,i)=>'<div class="ordered-account">'+accountCard(x,true)+'<div class="order-tools"><span class="muted">Ordem '+(i+1)+'</span><button class="secondary" data-order="'+i+'" data-offset="-1" '+(i===0?'disabled':'')+' aria-label="Mover '+esc(x.NomeConta)+' para cima" title="Mover acima">↑</button><button class="secondary" data-order="'+i+'" data-offset="1" '+(i===a.length-1?'disabled':'')+' aria-label="Mover '+esc(x.NomeConta)+' para baixo" title="Mover abaixo">↓</button></div></div>').join('')+'</div>';
 $('account-catalog-export').onclick=()=>exportCatalog('accounts');$('open-balance-history').onclick=()=>{balanceTab='balances';navigate('balances');};$('new-account').onclick=()=>accountDialog();$('manage-types').onclick=()=>typeManager();
 document.querySelectorAll('[data-account]').forEach(x=>x.onclick=()=>accountDialog(a.find(v=>v.ContaId==x.dataset.account)));
 document.querySelectorAll('[data-order]').forEach(x=>x.onclick=async()=>{const i=Number(x.dataset.order),j=i+Number(x.dataset.offset);if(j<0||j>=a.length)return;const ids=a.map(x=>x.ContaId);[ids[i],ids[j]]=[ids[j],ids[i]];document.querySelectorAll('[data-order]').forEach(b=>b.disabled=true);try{await api('/accounts/order','POST',{ids});toast('Ordem atualizada.');}catch(e){toast(e.message,true);}finally{render();}});
}
function typeManager(){
 modal('Tipos de conta','<div class="wide type-list">'+lookup.types.map(t=>'<div><span>'+esc(t.Tipo)+'</span><button type="button" class="link-btn" data-type-edit="'+t.TipoId+'">Editar</button></div>').join('')+'</div><div class="wide"><button type="button" class="secondary" id="type-catalog-export">CSV de tipos</button> <button type="button" class="primary" id="add-type">＋ Novo tipo</button></div>',async()=>{});
 $('save-modal').classList.add('hidden');$('cancel-modal').textContent='Fechar';
 $('type-catalog-export').onclick=()=>exportCatalog('types');$('add-type').onclick=()=>typeDialog();document.querySelectorAll('[data-type-edit]').forEach(el=>el.onclick=()=>typeDialog(lookup.types.find(x=>x.TipoId==el.dataset.typeEdit)));
}
function typeDialog(t={}){simpleDialog(t.TipoId?'Editar tipo de conta':'Novo tipo de conta','<label class="wide">Nome<input name="nome" required maxlength="100" value="'+esc(t.Tipo||'')+'"></label>'+catalogDeleteButton(t.TipoId),'/types'+(t.TipoId?'/'+t.TipoId:''),t.TipoId?'PUT':'POST');wireCatalogDelete('types',t.TipoId);}
function ledgerHeader(key,label,edit){if(!edit)return '<th>'+label+'</th>';const active=sort.key===key&&sort.dir!==0,aria=active?(sort.dir===1?'ascending':'descending'):'none';return '<th aria-sort="'+aria+'"'+(key==='Valor'?' style="text-align:right"':'')+'><button type="button" class="tx-sort '+(active?'active':'')+'" data-sort="'+key+'">'+label+' <span aria-hidden="true">'+(active?(sort.dir===1?'↑':'↓'):'↕')+'</span></button></th>';}
// Color-coded catalog labels in ledger rows. Both classifications share the
// parent category tone; native data, sorting and filtering remain unchanged.
function ledgerCatalogBadge(kind,id,name,tone,variant){
 const picture=catalogThumb(kind,id,'ledger-tag-thumb');
 return '<span class="ledger-tag ledger-tag-'+variant+'" style="--ledger-tag-color:'+color(tone)+'">'+(picture||'<i class="ledger-tag-swatch" aria-hidden="true"></i>')+'<span class="ledger-tag-name">'+esc(name||'—')+'</span></span>';
}
function ledgerAccountBadge(l){
 const tone=l.ContaCor||entryCatalogColor('accounts',entryCatalogRecord('accounts',l.ContaId));
 return ledgerCatalogBadge('accounts',l.ContaId,l.NomeConta,tone,'account');
}
function ledgerClassificationBadges(l){
 const tone=l.CategoriaCor||entryCatalogColor('categories',entryCatalogRecord('categories',l.CategoriaId));
 return '<div class="ledger-classification">'+ledgerCatalogBadge('categories',l.CategoriaId,l.Categoria,tone,'category')+(l.SubCategoria?ledgerCatalogBadge('subcategories',l.SubCategoriaId,l.SubCategoria,tone,'subcategory'):'')+'</div>';
}
function table(items,edit){return '<div class="table-wrap ledger-table-wrap"><table class="ledger-table"><thead><tr>'+(edit?'<th><input type="checkbox" id="select-all" aria-label="Selecionar página"></th>':'')+''+[ledgerHeader('DataCompetencia','Competência',edit),ledgerHeader('DataPagamento','Pagamento',edit),ledgerHeader('DataLancamento','Lançado em',edit),ledgerHeader('Descricao','Descrição',edit),ledgerHeader('NomeConta','Conta',edit),ledgerHeader('Categoria','Categoria / subcategoria',edit),ledgerHeader('Pago','Status',edit),ledgerHeader('Valor','Valor',edit)].join('')+(edit?'<th>Ações</th>':'')+'</tr></thead><tbody>'+items.map(l=>'<tr>'+(edit?'<td><input type="checkbox" class="select-row" data-id="'+l.LancamentoId+'" '+(selected.has(l.LancamentoId)?'checked':'')+' aria-label="Selecionar lançamento"></td>':'')+'<td>'+((edit&&txDisplay)?ledgerPeriod(l,true).slice(5)+'/'+ledgerPeriod(l,true).slice(0,4)+(ledgerPeriod(l,true)!==ledgerPeriod(l,false)?'<small class="cell-sub tx-comp-original">Contábil: '+competency(l)+'</small>':''):competency(l))+'</td><td>'+datefmt(l.DataPagamento)+'</td><td>'+dateCreated(l.DataLancamento)+'</td><td><div class="inline"><span class="type '+(l.TipoTransacao===1?'inc':l.TipoTransacao===2?'exp':'')+'">'+(l.TipoTransacao===1?'↙':l.TipoTransacao===2?'↗':'↔')+'</span><div><div class="cell-desc" title="'+esc(l.Descricao)+'">'+esc(l.Descricao)+'</div><div class="cell-sub">'+(l.Parcelado?'Parcela '+l.NumeroParcela+'/'+l.TotalParcelas:l.TipoTransacao===3?('Transferência · '+esc(l.Destino||'Sem destino')):'')+(l.Recorrente?' · Recorrente':'')+'</div>'+(edit&&l.Observacao?'<div class="cell-sub tx-row-extra" title="'+esc(l.Observacao)+'">'+esc(l.Observacao)+'</div>':'')+(edit&&l.Tags?'<div class="cell-sub tx-row-extra" title="'+esc(l.Tags)+'"># '+esc(l.Tags)+'</div>':'')+'</div></div></td><td class="ledger-catalog-cell ledger-account-cell">'+ledgerAccountBadge(l)+'</td><td class="ledger-catalog-cell ledger-classification-cell">'+ledgerClassificationBadges(l)+'</td><td><span class="pill '+(l.Pago?'paid':'unpaid')+'">'+(l.Pago?'Efetivado':'Programado')+'</span></td><td class="amount '+(l.TipoTransacao===1?'green-text':l.TipoTransacao===2?'red-text':'')+'">'+(l.TipoTransacao===2?'− ':'')+money(cents(l.Valor))+'</td>'+(edit?'<td><button class="link-btn" data-edit="'+l.LancamentoId+'">Editar</button><button class="link-btn" data-more="'+l.LancamentoId+'" aria-label="Mais ações">⋯</button></td>':'')+'</tr>').join('')+'</tbody></table>'+(items.length?'':'<div class="empty">Nenhum lançamento encontrado.</div>')+'</div>';}
const opts=(items,id,label,selectedValue='',first='Selecione')=>'<option value="">'+esc(first)+'</option>'+items.map(x=>'<option value="'+esc(x[id])+'" '+(String(x[id])===String(selectedValue)?'selected':'')+'>'+esc(x[label])+'</option>').join('');
function ledgerFilterDefaults(){return {q:'',type:'',account:'',destination:'',paid:'',category:'',subcategory:'',description:'',note:'',tag:'',parcel:'',recurring:'',dateBasis:'payment',dateFrom:'',dateTo:'',minCents:null,maxCents:null};}
function ledgerNorm(v){return String(v??'').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLocaleLowerCase('pt-BR').trim();}
function ledgerPeriod(x,exhibition=activeDisplay()){const alt=exhibition&&Number(x.AnoExibicao)>=1900&&Number(x.AnoExibicao)<=9999&&Number(x.MesExibicao)>=1&&Number(x.MesExibicao)<=12;return String(alt?x.AnoExibicao:x.Ano)+'-'+String(alt?x.MesExibicao:x.Mes).padStart(2,'0');}
function ledgerDay(v,created=false){if(!v)return '';const s=String(v);if(created&&/(Z|[+-]\d\d:\d\d)$/i.test(s)){const d=new Date(s);if(Number.isFinite(d.getTime()))return d.toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'});}return /^\d{4}-\d{2}-\d{2}/.test(s)?s.slice(0,10):'';}
function ledgerAmount(v){const s=String(v??'').trim().replace(/^R\$\s*/i,'').replace(/\s/g,'');if(!s)return null;let canonical=s;
 if(s.includes(',')){if(!/^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$/.test(s))throw Error('Valor inválido. Exemplo: 1.234,56');canonical=s.replaceAll('.','').replace(',','.');}
 else if(/^\d{1,3}(?:\.\d{3})+$/.test(s))canonical=s.replaceAll('.','');
 else if(!/^\d+(?:\.\d{1,2})?$/.test(s))throw Error('Valor inválido. Exemplo: 1.234,56');
 const [whole,frac='']=canonical.split('.'),n=Number(whole)*100+Number(frac.padEnd(2,'0'));if(!Number.isSafeInteger(n)||n<0||n>999999999999)throw Error('Valor fora do limite.');return n;}
function ledgerAmountInput(c){return c==null?'':new Intl.NumberFormat('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2}).format(c/100);}
function ledgerValidDay(v){return !v||(/^\d{4}-\d{2}-\d{2}$/.test(v)&&v>='1900-01-01'&&Number.isFinite(Date.parse(v+'T00:00:00Z'))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v);}
function ledgerMatchesId(v,f){return !f||(f==='none'?v==null||v==='':String(v)===f);}
function ledgerMatchesFlag(v,f){return !f||(Boolean(Number(v))===(f==='yes'));}
function ledgerContains(value,q){return !q||ledgerNorm(value).includes(ledgerNorm(q));}
function ledgerFilterRows(input,f,scope,order){
 const all={...ledgerFilterDefaults(),...f},tokens=ledgerNorm(all.q).split(/\s+/).filter(Boolean);
 const result=input.filter(x=>{
  const ym=ledgerPeriod(x,scope.display);if(scope.range==='range'&&(ym<scope.from||ym>scope.to))return false;
  if(scope.range==='month'&&scope.month&&ym!==scope.month)return false;
  if(tokens.length){const hay=ledgerNorm([x.Descricao,x.NomeConta,x.Destino,x.Categoria,x.SubCategoria,x.Tags,x.Observacao].filter(Boolean).join(' '));if(!tokens.every(t=>hay.includes(t)))return false;}
  if(!ledgerContains(x.Descricao,all.description)||!ledgerContains(x.Observacao,all.note)||!ledgerContains(x.Tags,all.tag))return false;
  if(all.type&&String(x.TipoTransacao)!==all.type||!ledgerMatchesId(x.ContaId,all.account)||!ledgerMatchesId(x.ContaDestinoId,all.destination)||!ledgerMatchesId(x.CategoriaId,all.category)||!ledgerMatchesId(x.SubCategoriaId,all.subcategory))return false;
  if(all.paid&&String(Number(!!Number(x.Pago)))!==all.paid||!ledgerMatchesFlag(x.Parcelado,all.parcel)||!ledgerMatchesFlag(x.Recorrente,all.recurring))return false;
  if(all.dateFrom||all.dateTo){const d=all.dateBasis==='created'?ledgerDay(x.DataLancamento,true):ledgerDay(x.DataPagamento);if(!d||all.dateFrom&&d<all.dateFrom||all.dateTo&&d>all.dateTo)return false;}
  const amount=Math.abs(cents(x.Valor));if(all.minCents!=null&&amount<all.minCents||all.maxCents!=null&&amount>all.maxCents)return false;
  return true;
 });
 if(order.dir){const item=x=>order.key==='DataCompetencia'?ledgerPeriod(x,scope.display):order.key==='Valor'?Math.abs(cents(x.Valor)):order.key==='DataLancamento'?ledgerDay(x.DataLancamento,true):x[order.key];
 result.sort((a,b)=>{const x=item(a),y=item(b);const cmp=typeof x==='number'&&typeof y==='number'?x-y:String(x??'').localeCompare(String(y??''),'pt-BR',{numeric:true,sensitivity:'base'});return cmp*order.dir||b.LancamentoId-a.LancamentoId;});}
 return result;
}
function ledgerTotals(items){const s={income:0,expense:0,transfers:0,result:0},pairs=new Map();for(const x of items){const v=Math.abs(cents(x.Valor));if(x.TipoTransacao===1)s.income+=v;else if(x.TipoTransacao===2)s.expense+=v;else if(x.TipoTransacao===3){const key=x.LancamentoVinculadoId?'pair:'+Math.min(x.LancamentoId,x.LancamentoVinculadoId):'row:'+x.LancamentoId;const previous=pairs.get(key);if(!previous||x.LancamentoId<previous.id)pairs.set(key,{id:x.LancamentoId,value:v});}}s.transfers=[...pairs.values()].reduce((n,x)=>n+x.value,0);s.result=s.income-s.expense;return s;}
function filtered(){return ledgerFilterRows(rows,filters,{range:txRange,from:txFrom,to:txTo,month:$('period').value,display:txDisplay},sort);}
const txOptions=(values,selected)=>values.map(([v,n])=>'<option value="'+esc(v)+'" '+(String(v)===String(selected)?'selected':'')+'>'+esc(n)+'</option>').join('');
function txCatalogOptions(items,id,label,value,first,none=false){let html=opts(items,id,label,value,first);if(none)html+='<option value="none" '+(value==='none'?'selected':'')+'>Sem classificação</option>';if(value&&value!=='none'&&!items.some(x=>String(x[id])===value))html+='<option value="'+esc(value)+'" selected>Cadastro não disponível (#'+esc(value)+')</option>';return html;}
function txSubList(category){const cats=new Map(lookup.categories.map(c=>[c.CategoriaId,c.Nome]));return lookup.subcategories.filter(s=>!category||String(s.CategoriaId)===category).map(s=>({...s,label:category?s.Nome:(cats.get(s.CategoriaId)||'Sem categoria')+' / '+s.Nome}));}
function txScopeLabel(){return txRange==='all'?'Todas as competências':txRange==='range'?monthfmt(txFrom)+' – '+monthfmt(txTo):monthfmt($('period').value);}
function txState(){return {filters:{...ledgerFilterDefaults(),...filters},range:txRange,from:txRange==='range'?txFrom:'',to:txRange==='range'?txTo:'',display:txDisplay,sort:{...sort},pageSize:txPageSize};}
function txChanged(){pageNumber=1;txAnchor=null;drawTxTable();}
function txScopeChanged(){selected.clear();txAnchor=null;pageNumber=1;render();}
function txApplyPreset(state,id=''){const s=state;filters={...ledgerFilterDefaults(),...s.filters};txRange=s.range;txFrom=s.from||$('period').value;txTo=s.to||$('period').value;txDisplay=s.display;sort={...s.sort};txPageSize=s.pageSize||35;txPresetId=id;txScopeChanged();}
function txQuickPeriod(p){const now=dateNow().slice(0,7),[y,m]=now.split('-').map(Number),shift=n=>new Date(Date.UTC(y,m-1+n,1)).toISOString().slice(0,7);
 if(p==='all'){txRange='all';}else if(p==='this'){txRange='month';$('period').value=now;}else if(p==='prior'){txRange='month';$('period').value=shift(-1);}else{txRange='range';txFrom=p==='year'?y+'-01':shift(1-Number(p));txTo=p==='year'?y+'-12':now;}
 txScopeChanged();
}
function txActiveChips(f=filters){
 const find=(items,id,key,label)=>items.find(x=>String(x[key])===id)?.[label]||('Cadastro não disponível #'+id);
 const flag=v=>v==='yes'?'Sim':'Não';
 const chips=[];const add=(key,label)=>chips.push({key,label});if(f.q)add('q','Busca: '+f.q);
 if(f.type)add('type',({1:'Receitas',2:'Despesas',3:'Transferências'})[f.type]);if(f.account)add('account','Conta: '+find(lookup.accounts,f.account,'ContaId','NomeConta'));
 if(f.destination)add('destination','Destino: '+find(lookup.accounts,f.destination,'ContaId','NomeConta'));if(f.category)add('category','Categoria: '+(f.category==='none'?'Sem categoria':find(lookup.categories,f.category,'CategoriaId','Nome')));
 if(f.subcategory)add('subcategory','Subcategoria: '+(f.subcategory==='none'?'Sem subcategoria':find(lookup.subcategories,f.subcategory,'SubCategoriaId','Nome')));
 if(f.paid)add('paid',f.paid==='1'?'Efetivados':'Programados');if(f.description)add('description','Descrição: '+f.description);if(f.note)add('note','Observação: '+f.note);if(f.tag)add('tag','Tag: '+f.tag);
 if(f.parcel)add('parcel','Parcelado: '+flag(f.parcel));if(f.recurring)add('recurring','Recorrente: '+flag(f.recurring));if(f.dateFrom||f.dateTo)add('dates',(f.dateBasis==='created'?'Lançado':'Pagamento')+': '+(f.dateFrom?datefmt(f.dateFrom):'Início')+' a '+(f.dateTo?datefmt(f.dateTo):'Fim'));
 if(f.minCents!=null)add('minCents','Mín.: '+money(f.minCents));if(f.maxCents!=null)add('maxCents','Máx.: '+money(f.maxCents));return chips;
}
function txAdvancedCount(){return txActiveChips().filter(x=>!['q','type','account','category','subcategory','paid'].includes(x.key)).length;}
function txClearChip(key){if(key==='dates'){filters.dateFrom='';filters.dateTo='';}else{filters[key]=ledgerFilterDefaults()[key];if(key==='category')filters.subcategory='';}pageNumber=1;txAnchor=null;drawTransactions();wireDisplay();}
function txResetForHeader(){
 // An explicit month change starts a fresh accounting-month query, even when coming from another screen.
 filters=ledgerFilterDefaults();txRange='month';txFrom=txTo=$('period').value;txDisplay=false;txPresetId='';sort={key:'DataCompetencia',dir:-1};selected.clear();txAnchor=null;pageNumber=1;
}
function txClearFilters(){filters=ledgerFilterDefaults();txRange='month';txPresetId='';sort={key:'DataCompetencia',dir:-1};txScopeChanged();}
function drawTransactions(){
 const presetExists=txPresets.some(p=>p.id===txPresetId);if(!presetExists)txPresetId='';
 const adv=txAdvancedCount();
 $('content').innerHTML=heading('Lançamentos',txScopeLabel()+' · '+(txDisplay?'Competência de exibição':'Competência contábil'),'<button class="secondary" id="tx-shortcuts">Atalhos</button><button id="tx-export" class="secondary">Exportar CSV</button><button class="primary" id="tx-new">＋ Novo lançamento</button>')+
 '<section class="panel tx-filter-panel no-print"><div class="tx-filter-head"><div><h2>Filtros</h2><span class="muted">Troque a competência no cabeçalho para ver o mês completo, sem filtros.</span></div><div class="actions"><button class="secondary" id="tx-advanced-filter">Filtros avançados'+(adv?' ('+adv+')':'')+'</button><button class="link-btn" id="tx-clear-filters">Limpar filtros</button></div></div>'+
 '<div class="tx-saved-row"><label>Filtros salvos<select id="tx-preset">'+txOptions([['','Selecionar um filtro salvo'],...txPresets.map(p=>[p.id,p.name])],txPresetId)+'</select></label><button class="secondary" id="tx-save-preset">Salvar filtro</button><button class="secondary" id="tx-manage-preset" '+(!txPresets.length?'disabled':'')+'>Gerenciar</button><small id="tx-preset-state" class="muted"></small></div>'+
 (txPresetsError?'<p class="notice">'+esc(txPresetsError)+'</p>':'')+
 '<div class="tx-filter-grid"><label class="tx-search-label">Busca rápida<input type="search" id="f-search" placeholder="Descrição, categoria, observação, tag..." maxlength="200" value="'+esc(filters.q)+'"></label><label>Tipo<select id="f-type">'+txOptions([['','Todos'],['1','Receitas'],['2','Despesas'],['3','Transferências']],filters.type)+'</select></label><label>Conta<select id="f-account">'+txCatalogOptions(lookup.accounts,'ContaId','NomeConta',filters.account,'Todas as contas')+'</select></label><label>Categoria<select id="f-cat">'+txCatalogOptions(lookup.categories,'CategoriaId','Nome',filters.category,'Todas as categorias',true)+'</select></label><label>Subcategoria<select id="f-sub">'+txCatalogOptions(txSubList(filters.category),'SubCategoriaId','label',filters.subcategory,'Todas as subcategorias',true)+'</select></label><label>Situação<select id="f-paid">'+txOptions([['','Todas'],['1','Efetivados'],['0','Programados']],filters.paid)+'</select></label></div>'+
 '<div class="tx-filter-period"><label>Período da lista<select id="tx-range">'+txOptions([['month','Competência do cabeçalho'],['range','Intervalo de competências'],['all','Todas as competências']],txRange)+'</select></label><label id="tx-period-from">De<input type="month" id="tx-from" min="1900-01" max="9999-12" value="'+esc(txFrom)+'"></label><label id="tx-period-to">Até<input type="month" id="tx-to" min="1900-01" max="9999-12" value="'+esc(txTo)+'"></label>'+switchDisplay()+'</div>'+
 '<div class="tx-quick-periods"><span class="muted">Acesso rápido</span>'+[['this','Mês atual'],['prior','Anterior'],['3','3 meses'],['12','12 meses'],['year','Este ano'],['all','Todos']].map(([k,n])=>'<button class="secondary" data-tx-period="'+k+'">'+n+'</button>').join('')+'<button class="secondary tx-future" id="tx-future" title="Todas as competências; somente despesas parceladas programadas, mantendo os demais filtros">Parcelas futuras</button></div><div id="tx-active-filters" class="tx-active-filters"></div></section>'+
 '<div id="tx-result-totals" class="tx-result-totals"></div><section class="panel table-panel"><div class="tx-selection-bar no-print"><div class="tx-selection-actions"><button id="batch-edit" class="primary">Editar seleção / antecipar</button><button id="batch-advanced" class="secondary">Outras ações</button><button id="batch-recurring" class="secondary">Criar recorrência</button></div><div class="tx-selection-controls"><button id="select-filtered" class="link-btn">Selecionar filtrados</button><button id="clear-selected" class="link-btn">Limpar seleção</button><button id="clear-hidden" class="link-btn" hidden>Remover fora do filtro</button><span id="selection-count" class="muted"></span></div></div><div id="tx-table"></div></section>';
 $('tx-range').value=txRange;$('tx-period-from').classList.toggle('hidden',txRange!=='range');$('tx-period-to').classList.toggle('hidden',txRange!=='range');
 $('tx-range').onchange=()=>{txRange=$('tx-range').value;if(txRange==='range'&&txFrom>txTo)txTo=txFrom;txScopeChanged();};
 $('tx-from').onchange=()=>{if(!$('tx-from').value)return;txFrom=$('tx-from').value;if(txTo<txFrom)txTo=txFrom;txScopeChanged();};
 $('tx-to').onchange=()=>{if(!$('tx-to').value)return;txTo=$('tx-to').value;if(txTo<txFrom)txFrom=txTo;txScopeChanged();};
 $('f-type').value=filters.type;$('f-paid').value=filters.paid;
 for(const [id,key] of [['f-search','q'],['f-type','type'],['f-account','account'],['f-cat','category'],['f-sub','subcategory'],['f-paid','paid']])$(id).addEventListener(id==='f-search'?'input':'change',e=>{filters[key]=e.target.value;if(key==='category'){filters.subcategory='';$('f-sub').innerHTML=txCatalogOptions(txSubList(filters.category),'SubCategoriaId','label','','Todas as subcategorias',true);}txChanged();});
 $('tx-export').onclick=()=>downloadCsv(filtered(),txRange==='range'?txFrom+'-a-'+txTo:txRange==='all'?'todos':$('period').value);
 $('tx-new').onclick=()=>transactionDialog(null,txNewPrefill());$('tx-shortcuts').onclick=()=>shortcutDialog();$('tx-advanced-filter').onclick=()=>ledgerAdvancedDialog();$('tx-clear-filters').onclick=txClearFilters;
 $('tx-preset').onchange=()=>{const p=txPresets.find(p=>p.id===$('tx-preset').value);if(p)txApplyPreset(p.state,p.id);else{txPresetId='';txPresetMark();}};
 $('tx-save-preset').onclick=()=>txSavePresetDialog();$('tx-manage-preset').onclick=()=>txManagePresets();
 document.querySelectorAll('[data-tx-period]').forEach(b=>b.onclick=()=>txQuickPeriod(b.dataset.txPeriod));
 $('tx-future').onclick=()=>{filters={...ledgerFilterDefaults(),...filters,type:'2',paid:'0',parcel:'yes'};txRange='all';txPresetId='';txScopeChanged();};
 $('batch-edit').onclick=()=>txSelectedAction(bulkDialog);$('batch-advanced').onclick=()=>txSelectedAction(advancedDialog);
 $('clear-selected').onclick=()=>{selected.clear();txAnchor=null;drawTxTable();};$('clear-hidden').onclick=()=>{const visible=new Set(filtered().map(x=>x.LancamentoId));for(const id of selected)if(!visible.has(id))selected.delete(id);drawTxTable();};
 $('select-filtered').onclick=()=>{const items=filtered();if(new Set([...selected,...items.map(x=>x.LancamentoId)]).size>1000){toast('Limite de 1000 lançamentos por operação. Refine o filtro.',true);return;}for(const l of items)selected.add(l.LancamentoId);drawTxTable();};
 $('batch-recurring').onclick=()=>txSelectedAction(ids=>{const r=rows.find(l=>l.LancamentoId===ids[0]);if(r&&ids.length===1)recurrenceDialog(r);});drawTxTable();
}
function txSelectedAction(action,ids=[...selected]){if(!ids.length){toast('Selecione ao menos um lançamento.',true);return;}const visible=new Set(filtered().map(x=>x.LancamentoId)),hidden=ids.filter(id=>!visible.has(id)).length;if(hidden&&!confirm(hidden+' lançamento(s) selecionado(s) estão fora dos filtros atuais. Deseja incluí-los na prévia?'))return;action(ids);}
function txPresetMark(){const el=$('tx-preset-state');if(!el)return;const p=txPresets.find(x=>x.id===txPresetId);if(!p){el.textContent='';return;}const now=txState(),saved=p.state,same=['range','from','to','display','pageSize'].every(k=>now[k]===saved[k])&&['key','dir'].every(k=>now.sort[k]===saved.sort[k])&&Object.keys(ledgerFilterDefaults()).every(k=>now.filters[k]===saved.filters[k]);el.textContent=same?'Filtro salvo aplicado.':'Filtro modificado — salve uma cópia ou atualize em Gerenciar.';}
function txRenderFilterSummary(r){
 txPresetMark();const chips=txActiveChips(),adv=txAdvancedCount(),t=ledgerTotals(r);
 $('tx-active-filters').innerHTML=chips.length?chips.map(c=>'<button type="button" class="tx-chip" data-tx-remove="'+c.key+'" title="Remover filtro: '+esc(c.label)+'"><span>'+esc(c.label)+'</span><b aria-hidden="true">×</b></button>').join(''):'<span class="muted">Sem filtros adicionais.</span>';
 $('tx-advanced-filter').textContent='Filtros avançados'+(adv?' ('+adv+')':'');
 document.querySelectorAll('[data-tx-remove]').forEach(el=>el.onclick=()=>txClearChip(el.dataset.txRemove));
 $('tx-result-totals').innerHTML=[['Receitas',t.income,'green-text'],['Despesas',t.expense,'red-text'],['Resultado',t.result,t.result<0?'red-text':'green-text'],['Transferências (pares únicos)',t.transfers,'']].map(([label,value,cls])=>'<div class="panel tx-result-metric"><span>'+label+'</span><strong class="'+cls+'">'+money(value)+'</strong></div>').join('');
}
function txPage(n){pageNumber=n;drawTxTable();}
function drawTxTable(){
 const r=filtered(),size=txPageSize,max=Math.max(1,Math.ceil(r.length/size));pageNumber=Math.min(Math.max(1,pageNumber),max);const list=r.slice((pageNumber-1)*size,pageNumber*size);
 txRenderFilterSummary(r);
 $('tx-table').innerHTML=table(list,true)+'<div class="pagination tx-pagination"><span>'+r.length+' lançamento(s) · '+(r.length?((pageNumber-1)*size+1)+'–'+Math.min(pageNumber*size,r.length):'0')+' · Página '+pageNumber+' de '+max+'</span><div class="inline"><label>Por página<select id="tx-page-size">'+txOptions([[20,'20'],[35,'35'],[75,'75'],[150,'150']],size)+'</select></label><button id="tx-first" '+(pageNumber===1?'disabled':'')+' title="Primeira página" aria-label="Primeira página">«</button><button id="prev" '+(pageNumber===1?'disabled':'')+'>Anterior</button><button id="next" '+(pageNumber===max?'disabled':'')+'>Próximo</button><button id="tx-last" '+(pageNumber===max?'disabled':'')+' title="Última página" aria-label="Última página">»</button></div></div>';
 $('prev').onclick=()=>txPage(pageNumber-1);$('next').onclick=()=>txPage(pageNumber+1);$('tx-first').onclick=()=>txPage(1);$('tx-last').onclick=()=>txPage(max);$('tx-page-size').onchange=()=>{txPageSize=Number($('tx-page-size').value);txPage(1);};
 document.querySelectorAll('[data-sort]').forEach(x=>x.onclick=()=>{let k=x.dataset.sort;if(sort.key===k)sort.dir=sort.dir===1?-1:sort.dir===-1?0:1;else sort={key:k,dir:1};txAnchor=null;txPage(1);});
 document.querySelectorAll('.select-row').forEach(x=>x.onclick=e=>{const id=Number(x.dataset.id),ids=ledgerSelectionRange(r,txAnchor,id,e.shiftKey),next=ledgerChangeSelection(selected,ids,x.checked);if(!next){toast('Limite de 1000 lançamentos. Refine o filtro.',true);}else{selected=next;txAnchor=id;}syncTxSelection(r,list);});
 $('select-all').checked=!!list.length&&list.every(x=>selected.has(x.LancamentoId));$('select-all').onchange=()=>{const n=ledgerChangeSelection(selected,list.map(x=>x.LancamentoId),$('select-all').checked);if(!n)toast('Limite de 1000 lançamentos.',true);else selected=n;txAnchor=null;syncTxSelection(r,list);};
 document.querySelectorAll('[data-edit]').forEach(x=>x.onclick=()=>transactionDialog(rows.find(v=>v.LancamentoId==x.dataset.edit)));document.querySelectorAll('[data-more]').forEach(x=>x.onclick=()=>{const id=Number(x.dataset.more);txSelectedAction(bulkDialog,selected.size>1&&selected.has(id)?[...selected]:[id]);});syncTxSelection(r,list);
}
function ledgerSelectionRange(items,anchor,id,shift){const ids=items.map(x=>x.LancamentoId),a=ids.indexOf(anchor),b=ids.indexOf(id);return shift&&a>=0&&b>=0?ids.slice(Math.min(a,b),Math.max(a,b)+1):[id];}
function ledgerChangeSelection(prior,ids,include){const next=new Set(prior);for(const id of ids)include?next.add(id):next.delete(id);return next.size>1000?null:next;}
function syncTxSelection(r,list){const count=list.filter(x=>selected.has(x.LancamentoId)).length;document.querySelectorAll('.select-row').forEach(x=>x.checked=selected.has(Number(x.dataset.id)));$('select-all').checked=!!list.length&&count===list.length;$('select-all').indeterminate=count>0&&count<list.length;updateSelected(r);}
function updateSelected(r=filtered()){const visible=r.filter(x=>selected.has(x.LancamentoId)).length,hidden=selected.size-visible;$('selection-count').textContent=selected.size+' selecionado(s)'+(hidden?' · '+hidden+' fora do filtro atual':'');$('selection-count').className=hidden?'tx-hidden-warning':'muted';$('batch-edit').disabled=!selected.size;$('batch-advanced').disabled=!selected.size;$('batch-recurring').disabled=selected.size!==1||!rows.some(x=>selected.has(x.LancamentoId));$('clear-selected').disabled=!selected.size;$('clear-hidden').hidden=!hidden;$('select-filtered').disabled=!r.length;}
function ledgerAdvancedDialog(){
 const f={...ledgerFilterDefaults(),...filters},binary=[['','Todos'],['yes','Sim'],['no','Não']];
 modal('Filtros avançados','<p class="muted wide">Combinados com a competência, conta, categoria e demais filtros da lista.</p><label>Descrição contém<input name="description" maxlength="200" value="'+esc(f.description)+'"></label><label>Observação contém<input name="note" maxlength="200" value="'+esc(f.note)+'"></label><label>Tag contém<input name="tag" maxlength="200" value="'+esc(f.tag)+'"></label><label>Conta destino (transferências)<select name="destination">'+txCatalogOptions(lookup.accounts,'ContaId','NomeConta',f.destination,'Todas')+'</select></label><label>Parcelado<select name="parcel">'+txOptions(binary,f.parcel)+'</select></label><label>Recorrente<select name="recurring">'+txOptions(binary,f.recurring)+'</select></label><label>Valor mínimo (R$)<input name="min" inputmode="decimal" placeholder="Sem mínimo" value="'+esc(ledgerAmountInput(f.minCents))+'"></label><label>Valor máximo (R$)<input name="max" inputmode="decimal" placeholder="Sem máximo" value="'+esc(ledgerAmountInput(f.maxCents))+'"></label><label class="wide">Filtrar também pela data de<select name="dateBasis">'+txOptions([['payment','Pagamento'],['created','Lançamento']],f.dateBasis)+'</select><small>Não altera a competência. Registros sem a data selecionada ficam fora quando um intervalo é informado.</small></label><label>De<input type="date" name="dateFrom" min="1900-01-01" value="'+esc(f.dateFrom)+'"></label><label>Até<input type="date" name="dateTo" min="1900-01-01" value="'+esc(f.dateTo)+'"></label><div class="wide"><button type="button" class="link-btn" id="tx-reset-advanced">Limpar apenas filtros avançados</button></div>',async b=>{
  const minCents=ledgerAmount(b.min),maxCents=ledgerAmount(b.max);if(minCents!=null&&maxCents!=null&&minCents>maxCents)throw Error('O valor mínimo não pode superar o máximo.');if(!ledgerValidDay(b.dateFrom)||!ledgerValidDay(b.dateTo)||b.dateFrom&&b.dateTo&&b.dateFrom>b.dateTo)throw Error('Intervalo de datas inválido.');
  filters={...filters,description:b.description.trim(),note:b.note.trim(),tag:b.tag.trim(),destination:b.destination,parcel:b.parcel,recurring:b.recurring,dateBasis:b.dateBasis,dateFrom:b.dateFrom,dateTo:b.dateTo,minCents,maxCents};pageNumber=1;txAnchor=null;drawTransactions();wireDisplay();
 },{noRefresh:true});
 $('save-modal').textContent='Aplicar filtros';$('tx-reset-advanced').onclick=()=>{const defaults=ledgerFilterDefaults();for(const k of ['description','note','tag','destination','parcel','recurring','dateBasis','dateFrom','dateTo','minCents','maxCents'])filters[k]=defaults[k];pageNumber=1;txAnchor=null;$('dialog').close();drawTransactions();wireDisplay();};
}
function txSavePresetDialog(existing=null){
 const state=txState();modal(existing?'Atualizar filtro salvo':'Salvar filtro atual','<label class="wide">Nome<input name="name" required maxlength="60" value="'+esc(existing?.name||'')+'" placeholder="Ex.: Parcelas futuras do cartão"></label><div class="notice wide">'+esc(txScopeLabel())+' · '+txActiveChips().length+' critério(s). '+(txRange==='month'?'Ao aplicar, usa a competência do cabeçalho daquele momento.':'Conserva o intervalo escolhido.')+'</div>',async b=>{const item=await api('/ledger-presets'+(existing?'/'+existing.id:''),existing?'PUT':'POST',{name:b.name,state});txPresetId=item.id;});
}
function txManagePresets(){
 modal('Filtros salvos','<div class="wide tx-preset-manager">'+txPresets.map(p=>'<div><span><strong>'+esc(p.name)+'</strong><small>'+esc(p.state.range==='month'?'Competência do cabeçalho':p.state.range==='all'?'Todas as competências':monthfmt(p.state.from)+' – '+monthfmt(p.state.to))+'</small></span><button class="secondary" type="button" data-use-preset="'+p.id+'">Aplicar</button><button class="secondary" type="button" data-update-preset="'+p.id+'">Atualizar com filtros atuais</button><button class="link-btn" type="button" data-rename-preset="'+p.id+'">Renomear</button><button class="danger" type="button" data-delete-preset="'+p.id+'">Excluir</button></div>').join('')+'</div>',async()=>{},{noRefresh:true});
 $('save-modal').classList.add('hidden');$('cancel-modal').textContent='Fechar';
 document.querySelectorAll('[data-use-preset]').forEach(b=>b.onclick=()=>{const p=txPresets.find(p=>p.id===b.dataset.usePreset);$('dialog').close();txApplyPreset(p.state,p.id);});
 document.querySelectorAll('[data-update-preset]').forEach(b=>b.onclick=()=>txSavePresetDialog(txPresets.find(p=>p.id===b.dataset.updatePreset)));
 document.querySelectorAll('[data-rename-preset]').forEach(b=>b.onclick=()=>{const p=txPresets.find(p=>p.id===b.dataset.renamePreset);modal('Renomear filtro','<label class="wide">Nome<input name="name" required maxlength="60" value="'+esc(p.name)+'"></label>',async d=>{await api('/ledger-presets/'+p.id,'PUT',{name:d.name,state:p.state});});});
 document.querySelectorAll('[data-delete-preset]').forEach(b=>b.onclick=async()=>{const p=txPresets.find(p=>p.id===b.dataset.deletePreset);if(!confirm('Excluir apenas o filtro salvo "'+p.name+'"? Nenhum lançamento será excluído.'))return;try{await api('/ledger-presets/'+p.id,'DELETE');if(txPresetId===p.id)txPresetId='';$('dialog').close();toast('Filtro excluído.');render();}catch(e){toast(e.message,true);}});
}
function downloadCsv(items,filename=$('period').value){const guard=v=>{let s=String(v??'');if(/^[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};const lines=[['Competência','Data de pagamento','Data de lançamento','Descrição','Tipo','Conta','Categoria','Subcategoria','Valor','Status','Competência de exibição','Parcelamento','Recorrente','Tags','Observação','Conta destino'],...items.map(x=>[competency(x),datefmt(x.DataPagamento),dateCreated(x.DataLancamento),x.Descricao,['','Receita','Despesa','Transferência'][x.TipoTransacao],x.NomeConta,x.Categoria,x.SubCategoria,Number(x.Valor).toFixed(2).replace('.',','),x.Pago?'Efetivado':'Programado',x.AnoExibicao&&x.MesExibicao?String(x.MesExibicao).padStart(2,'0')+'/'+x.AnoExibicao:'',x.Parcelado?x.NumeroParcela+'/'+x.TotalParcelas:'',x.Recorrente?'Sim':'Não',x.Tags,x.Observacao,x.Destino])].map(r=>r.map(guard).join(';')).join('\r\n');const u=URL.createObjectURL(new Blob(['\ufeff'+lines],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=u;a.download='MCA-Lancamentos-'+filename+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}
function modal(title,html,onSubmit,options={}){
 const dialog=$('dialog'),continuing=typeof options.continueEntry==='function';
 $('dialog-title').textContent=title;
 $('dialog-body').innerHTML='<form id="modal-form">'+(continuing?'<p class="entry-saved" id="entry-saved" role="status"></p>':'')+'<div class="form-grid">'+html+'</div><p class="error" id="modal-error"></p><div class="form-actions"><button type="button" class="secondary" id="cancel-modal">'+(continuing?'Fechar':'Cancelar')+'</button><button class="primary" id="save-modal">'+(continuing?'Salvar e continuar':'Salvar')+'</button></div></form>';
 const form=$('modal-form'),save=$('save-modal'),error=$('modal-error'),saved=continuing?$('entry-saved'):null;
 let submitting=false;
 $('cancel-modal').onclick=()=>dialog.close();
 form.onsubmit=async e=>{
  e.preventDefault();if(submitting||save.disabled)return;
  submitting=true;save.disabled=true;error.textContent='';if(saved)saved.textContent='';
  let committed=false;
  try{
   const data=Object.fromEntries(new FormData(form));
   if(continuing)form.inert=true;
   await onSubmit(data,form);committed=true;
   // Closing/replacing the window during a request must not reset another form.
   if($('modal-form')!==form||!dialog.open){if(!options.download&&!options.noRefresh)render();return;}
   if(continuing){
    form.inert=false;options.continueEntry(data,form);
    saved.textContent='Lançamento salvo. Pronto para o próximo.';
   }else dialog.close();
   if(!options.download&&!options.noRefresh){if(!continuing)toast('Alterações salvas.');render();}
  }catch(e){
   if(committed){if($('modal-form')===form&&dialog.open)dialog.close();toast('Lançamento salvo, mas não foi possível preparar o próximo.',true);if(!options.download&&!options.noRefresh)render();}
   else if($('modal-form')===form&&dialog.open)error.textContent=e.message;
  }finally{if(continuing)form.inert=false;submitting=false;save.disabled=false;}
 };
 if(!dialog.open)dialog.showModal();
}
// Native selects keep keyboard/mobile picker behavior. A separate, non-interactive
// leading preview shows the saved image and color of the actual selected record.
const entryCatalogIds={accounts:'ContaId',categories:'CategoriaId',subcategories:'SubCategoriaId'};
function entryCatalogRecord(kind,id){
 if(!id)return null;
 return lookup?.[kind]?.find(x=>String(x[entryCatalogIds[kind]])===String(id))||null;
}
function entryCatalogColor(kind,record){
 if(!record)return '';
 // Subcategories in the original data model have an image, but no own color.
 const raw=record.Cor||(kind==='subcategories'?entryCatalogRecord('categories',record.CategoriaId)?.Cor:'');
 return /^#[0-9a-f]{6}$/i.test(raw||'')?raw:'';
}
function entryCatalogField(id,selectHtml){
 return '<span class="entry-catalog-control" id="'+id+'-visual"><span class="entry-catalog-icon" id="'+id+'-icon" aria-hidden="true"></span>'+selectHtml+'</span>';
}
function paintEntryCatalog(id,kind){
 const field=$(id),wrap=$(id+'-visual'),icon=$(id+'-icon');
 if(!field||!wrap||!icon)return '';
 const record=entryCatalogRecord(kind,field.value),tone=entryCatalogColor(kind,record);
 wrap.dataset.selected=record?'yes':'no';
 wrap.setAttribute('style','--entry-catalog-color:'+(tone||'#64748b'));
 const picture=record?catalogThumb(kind,record[entryCatalogIds[kind]],'entry-thumb'):'';
 icon.innerHTML=picture||'<i class="entry-catalog-swatch"></i>';
 return tone;
}
function paintEntryTone(accountColor,type,amountId,typeId=''){
 const kind=({1:'income',2:'expense',3:'transfer'})[Number(type)]||'expense';
 $('modal-form').dataset.entryKind=kind;
 $('dialog').style.setProperty('--entry-account-color',accountColor||'var(--surface)');
 $(amountId).dataset.entryKind=kind;
 if(typeId)$(typeId).dataset.entryKind=kind;
}
function txNewPrefill(){return page==='transactions'&&filters.account?{ContaId:Number(filters.account),pinnedAccount:true}:{};}
async function transactionDialog(row,prefill={}){
 try{lookup=await api('/lookups');if(!lookup.accounts.length){toast('Cadastre uma conta antes de lançar.',true);navigate('accounts');return;}
 if(row&&row.TipoTransacao===3&&row.LancamentoVinculadoId&&row.LancamentoId>row.LancamentoVinculadoId){const pair=rows.find(r=>r.LancamentoId===row.LancamentoVinculadoId)||await api('/transactions/'+row.LancamentoVinculadoId);if(pair&&pair.TipoTransacao===3&&Number(pair.LancamentoVinculadoId)===Number(row.LancamentoId))row=pair;else{toast('Edite pela origem da transferência.',true);return;}}
 const r=row||prefill;const editable=!row;const type=r.TipoTransacao||2;
 modal(row?'Editar lançamento':'Novo lançamento',
 '<label>Data de lançamento (automática)<input type="text" id="tx-launch-date" readonly tabindex="-1" value="'+esc(row?dateCreated(r.DataLancamento):datefmt(dateNow()))+'"></label><label>Data de pagamento (prevista ou efetiva)<input type="date" name="pagamento" id="tx-pay-date" required value="'+esc(row?ledgerDay(r.DataPagamento):dateNow())+'"><small class="muted">Hoje ou no passado = efetivado; futuro = programado.</small></label>'+
 '<label>Competência (mês/ano)<input type="month" name="competencia" id="tx-competency" required value="'+esc((row||r.Ano&&r.Mes)?String(r.Ano)+'-'+String(r.Mes).padStart(2,'0'):dateNow().slice(0,7))+'"><small id="tx-competency-hint" class="muted">Definida pelo mês do pagamento, se não for alterada manualmente.</small></label><div class="date-status"><span class="muted">Status automático</span><span id="tx-auto-status" class="pill"></span></div>'+
 (editable?'<label class="wide check hidden" id="tx-cycle-label"><input type="checkbox" id="tx-cycle-toggle"> Usar os vencimentos do cartão para pagamento<small class="muted">Opcional: preenche os vencimentos de todas as parcelas. A competência continua editável.</small></label>':'')+
 '<details class="wide optional-date" '+(r.AnoExibicao?'open':'')+'><summary>Competência de exibição alternativa (opcional)</summary><label>Mês/ano<input type="month" name="exibicao" value="'+(r.AnoExibicao&&r.MesExibicao?r.AnoExibicao+'-'+String(r.MesExibicao).padStart(2,'0'):'')+'"><small class="muted">Use apenas quando precisar mostrar o lançamento em outro mês, sem mudar sua competência contábil.</small></label></details>'+
 '<div class="wide suggestion-field"><label for="tx-desc">Descrição</label><input id="tx-desc" name="descricao" required maxlength="200" autocomplete="off" role="combobox" aria-expanded="false" aria-controls="suggestions" aria-autocomplete="list" value="'+esc(r.Descricao||'')+'"><div id="suggestions" role="listbox" class="suggestion-list hidden"></div><small id="suggestion-feedback" class="muted" aria-live="polite"></small></div>'+
 '<label>Valor '+(row?'':'total')+' (R$)<input id="tx-value" name="valor" required inputmode="decimal" placeholder="0,00" value="'+(row?Number(r.Valor).toFixed(2).replace('.',','):'')+'"></label><label>Tipo<select id="tx-type" name="tipo" '+(row?'disabled':'')+'><option value="2">Despesa</option><option value="1">Receita</option><option value="3">Transferência</option></select></label>'+
 '<label>Conta'+entryCatalogField('tx-account','<select name="conta" id="tx-account" required>'+opts(lookup.accounts,'ContaId','NomeConta',r.ContaId)+'</select>')+'</label><label id="dest-label">Conta destino'+entryCatalogField('tx-dest','<select name="destino" id="tx-dest">'+opts(lookup.accounts,'ContaId','NomeConta',r.ContaDestinoId)+'</select>')+'</label>'+
 '<label>Categoria'+entryCatalogField('tx-cat','<select name="categoria" id="tx-cat" required>'+opts(lookup.categories,'CategoriaId','Nome',r.CategoriaId)+'</select>')+'</label><label>Subcategoria'+entryCatalogField('tx-sub','<select name="subcategoria" id="tx-sub"></select>')+'</label>'+
 '<p id="tx-vehicle-note" class="wide muted hidden"></p>'+(editable?fuelCaptureHtml():'')+
 (editable?'<label class="check"><input type="checkbox" name="sugerir" '+(prefill.TipoTransacao===3?'':'checked')+'> Salvar sugestão automática</label><label>Nº de parcelas<input type="number" name="parcelas" id="tx-parcel-count" min="1" max="360" value="1"><output id="tx-parcel-preview" class="installment-preview" aria-live="polite" hidden></output></label><label>Parcela inicial<input type="number" id="tx-parcel-start" name="parcelaInicial" min="1" max="360" value="1"></label><label class="wide check"><input type="checkbox" id="tx-repeat"> Criar recorrência junto deste lançamento</label><div id="tx-repeat-fields" class="wide form-grid tx-repeat-fields hidden"><label>Periodicidade<select id="tx-repeat-freq"><option value="3">Mensal</option><option value="4">Anual</option></select></label><label>Dia de pagamento previsto<input id="tx-repeat-day" type="number" min="1" max="31" value="'+Number(dateNow().slice(8,10))+'"></label><label id="tx-repeat-month-label" class="hidden">Mês anual<select id="tx-repeat-month">'+Array.from({length:12},(_,i)=>'<option value="'+(i+1)+'">'+new Date(2026,i,1).toLocaleDateString('pt-BR',{month:'long'})+'</option>').join('')+'</select></label><small class="wide muted">Regra dos próximos períodos. O lançamento atual será a primeira ocorrência. Não combina com parcelas nem ciclo do cartão.</small></div>':'')+
 '<label class="wide">Tags<input name="tags" maxlength="200" value="'+esc(r.Tags||'')+'"></label><label class="wide">Observação<textarea name="observacao" maxlength="1000">'+esc(r.Observacao||'')+'</textarea></label>',
 async(data,form)=>{data.valor=data.valor.trim().replace(',','.');data.tipo=row?row.TipoTransacao:Number(data.tipo);data.sugerir=form.sugerir?.checked??false;if(editable){data.fuelCapture=readFuelCapture(form);if($('tx-desc').dataset.suggestionId)data.suggestionId=Number($('tx-desc').dataset.suggestionId);if($('tx-repeat').checked)data.recorrencia={frequencia:Number($('tx-repeat-freq').value),dia:Number($('tx-repeat-day').value),mes:Number($('tx-repeat-month').value),ativo:true};}if(editable&&prefill.vehicleId&&data.tipo!==3)data.vehicleId=prefill.vehicleId;if(editable&&$('tx-cycle-toggle')?.checked){const result=await api('/cards/'+data.conta+'/purchase','POST',{...data,compra:dateNow(),fatura:data.competencia});$('period').value=result.first;}else await api('/transactions'+(row?'/'+row.LancamentoId:''),row?'PUT':'POST',data);},editable?{continueEntry:(data,form)=>resetEntry(data,form)}:{});
 $('tx-type').value=type;
 const sub=(initial='')=>{$('tx-sub').innerHTML=opts(lookup.subcategories.filter(s=>s.CategoriaId==$('tx-cat').value),'SubCategoriaId','Nome',initial,'Sem subcategoria');};
 const vehicleHint=()=>{const el=$('tx-vehicle-note'),cat=lookup.categories.find(x=>String(x.CategoriaId)===$('tx-cat').value),name=String(cat?.Nome||'').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().trim();const show=$('tx-type').value!=='3'&&(editable&&prefill.vehicleId||['veiculo','veiculos'].includes(name));el.classList.toggle('hidden',!show);el.textContent=editable&&prefill.vehicleId?'Vínculo explícito: '+prefill.vehicleLabel+'. Todas as parcelas serão atribuídas a este veículo.':row?'Atribuição do veículo pode ser revisada na tela Veículos.':lookup.vehiclePrimary?'Vínculo automático: '+lookup.vehiclePrimary.Marca+' '+lookup.vehiclePrimary.Modelo+'. Você pode alterar em Veículos.':'A despesa aguardará o cadastro do veículo principal.';};
 sub(r.SubCategoriaId);const fuelHint=()=>{if(editable)toggleFuelCapture('tx-cat','tx-sub',$('tx-type').value==='2');};
 const repaint=()=>{const tone=paintEntryCatalog('tx-account','accounts');paintEntryCatalog('tx-dest','accounts');paintEntryCatalog('tx-cat','categories');paintEntryCatalog('tx-sub','subcategories');paintEntryTone(tone,$('tx-type').value,'tx-value','tx-type');};
 $('tx-sub').onchange=()=>{fuelHint();repaint();};$('tx-cat').onchange=()=>{sub();vehicleHint();fuelHint();repaint();};$('tx-dest').onchange=repaint;
 // The competence follows the selected credit account's cutoff, not the
 // payment date; a manual competence (or one supplied by the caller) wins.
 let competencyManual=!!row||!!(prefill.Ano&&prefill.Mes),continued=false;
 let resetEntry=()=>{};
 const selectedCard=()=>editable?(lookup.cardCycles||[]).find(x=>String(x.id)===$('tx-account').value):null;
 const cycleOption=()=>editable&&!$('tx-repeat')?.checked&&$('tx-type').value==='2'?selectedCard()?.cycle:null;
 let cyclePriorPay=null;
 const fuelDate=editable?wireFuelEntryDate($('modal-form'),$('tx-pay-date')):null;
 const status=()=>{const future=$('tx-pay-date').value>dateNow();$('tx-auto-status').className='pill '+(future?'unpaid':'paid');$('tx-auto-status').textContent=future?'Programado':'Efetivado';};
 const cycleToggle=(keepDates=false)=>{
  if(!editable)return;
  const card=selectedCard(),c=cycleOption(),toggle=$('tx-cycle-toggle'),label=$('tx-cycle-label'),pay=$('tx-pay-date'),comp=$('tx-competency'),hint=$('tx-competency-hint');
  label.classList.toggle('hidden',!c);
  if(!c)toggle.checked=false;
  if(!toggle.checked&&cyclePriorPay!==null){pay.value=cyclePriorPay;cyclePriorPay=null;}
  if(!competencyManual&&keepDates!==true){
   if(card?.cycle)comp.value=cardCycleSuggestion(card.cycle,dateNow()).period;
   else if(pay.value)comp.value=pay.value.slice(0,7);
  }
  if(toggle.checked&&c){
   if(cyclePriorPay===null)cyclePriorPay=pay.value;
   if(keepDates!==true&&/^\d{4}-(0[1-9]|1[0-2])$/.test(comp.value))pay.value=cardCycleDay(comp.value,c.due);
   pay.readOnly=true;
  }else pay.readOnly=false;
  comp.readOnly=false;
  hint.textContent=competencyManual?'Competência definida manualmente.':card?.cycle?'Sugerida pelo fechamento do cartão (dia '+card.cycle.cutoff+'). No dia do corte ou depois, entra na próxima fatura. Você pode alterar.':card?'Configure o fechamento em Cartões para sugerir a competência. Por enquanto, segue o mês do pagamento.':'Definida pelo mês do pagamento, se não for alterada manualmente.';
  status();fuelDate?.sync();
 };
 const mode=(keepDates=false)=>{$('dest-label').classList.toggle('hidden',$('tx-type').value!=='3');$('tx-dest').required=$('tx-type').value==='3';cycleToggle(keepDates===true);vehicleHint();fuelHint();repaint();};
 mode();$('tx-type').onchange=mode;$('tx-account').onchange=()=>{cycleToggle();repaint();};if(editable)$('tx-cycle-toggle').onchange=cycleToggle;
 $('tx-competency').onchange=()=>{competencyManual=true;if(editable)cycleToggle();else $('tx-competency-hint').textContent='Competência definida manualmente.';};
 $('tx-pay-date').onchange=()=>{if(editable)cycleToggle();status();};
 status();
 if(editable){
  const repeat=$('tx-repeat'),freq=$('tx-repeat-freq'),repeatDay=$('tx-repeat-day'),repeatMonth=$('tx-repeat-month');
  const refreshInstallments=wireInstallmentPreview($('tx-value'),$('tx-parcel-count'),$('tx-parcel-preview'),$('tx-parcel-start'));
  repeatMonth.value=Number($('tx-pay-date').value.slice(5,7));
  const repeatMode=(keepDates=false)=>{const enabled=repeat.checked;$('tx-repeat-fields').classList.toggle('hidden',!enabled);$('tx-repeat-month-label').classList.toggle('hidden',freq.value!=='4');repeatDay.required=enabled;repeatDay.disabled=!enabled;freq.disabled=!enabled;repeatMonth.disabled=!enabled||freq.value!=='4';const count=$('tx-parcel-count'),start=$('tx-parcel-start');if(enabled){count.value='1';start.value='1';}count.disabled=enabled;start.disabled=enabled;refreshInstallments();cycleToggle(keepDates===true);};
  repeat.onchange=()=>{if(repeat.checked){repeatDay.value=Number($('tx-pay-date').value.slice(8,10))||1;repeatMonth.value=Number($('tx-pay-date').value.slice(5,7))||1;}repeatMode();};freq.onchange=repeatMode;if(prefill.recurring)repeat.checked=true;repeatMode();
  const resetSuggestions=wireTransactionSuggestions(prefill,s=>{if([1,2,3].includes(s.TipoTransacao))$('tx-type').value=s.TipoTransacao;
   if(!continued&&s.ContaId&&s.ContaAtiva===1&&(!prefill.pinnedAccount||s.TipoTransacao===3))$('tx-account').value=s.ContaId;
   if(s.TipoTransacao===3){$('tx-dest').value=s.ContaDestinoId&&s.DestinoAtivo===1&&String(s.ContaDestinoId)!==$('tx-account').value?s.ContaDestinoId:'';}
   $('tx-cat').value=s.CategoriaId;sub();$('tx-sub').value=s.SubCategoriaId||'';mode();
  });
  resetEntry=(data,form)=>{
   continued=true;resetSuggestions();
   // Keep exactly the saved context, even when the date was selected manually.
   $('tx-pay-date').value=data.pagamento;$('tx-competency').value=data.competencia;$('tx-account').value=data.conta;form.exibicao.value=data.exibicao||'';
   $('tx-launch-date').value=datefmt(dateNow());
   $('tx-desc').value='';$('tx-value').value='';$('tx-type').value='2';$('tx-dest').value='';
   $('tx-cat').value=prefill.vehicleId?String(prefill.CategoriaId||''):'';sub('');$('tx-sub').value='';
   form.sugerir.checked=true;form.tags.value='';form.observacao.value='';
   $('tx-parcel-count').value='1';$('tx-parcel-start').value='1';
   repeat.checked=false;freq.value='3';repeatDay.value=Number(data.pagamento.slice(8,10))||1;repeatMonth.value=Number(data.pagamento.slice(5,7))||1;
   fuelDate.reset();
   repeatMode(true);mode(true);refreshInstallments();
   $('tx-desc').focus();
  };
 }
 }catch(e){toast(e.message,true);}
}
// Explicit selectable suggestions replace the browser datalist, whose order and
// selection events vary by browser. Stale responses and ambiguous matches never apply.
function suggestionExact(a,b){return String(a??'').trim().replace(/\s+/g,' ').normalize('NFC').toLocaleLowerCase('pt-BR')===String(b??'').trim().replace(/\s+/g,' ').normalize('NFC').toLocaleLowerCase('pt-BR');}
function wireTransactionSuggestions(prefill,apply){
 const input=$('tx-desc'),list=$('suggestions'),feedback=$('suggestion-feedback');let items=[],index=-1,timer,seq=0;
 const clear=()=>{items=[];index=-1;list.innerHTML='';list.classList.add('hidden');input.setAttribute('aria-expanded','false');input.removeAttribute?.('aria-activedescendant');};
 const choose=s=>{if(!s)return;seq++;clearTimeout(timer);input.value=s.Descricao;input.dataset.suggestionId=String(s.CategoriaAutomaticaId);apply(s);clear();feedback.textContent='Sugestão aplicada. Confira os campos antes de salvar.';};
 const draw=()=>{list.innerHTML=items.map((s,i)=>'<button type="button" tabindex="-1" role="option" aria-selected="'+(i===index)+'" id="tx-suggestion-'+i+'" class="suggestion-option '+(i===index?'active':'')+'" data-tx-suggestion="'+i+'"><strong>'+esc(s.Descricao)+'</strong><small>'+esc(['Tipo a conferir','Receita','Despesa','Transferência'][s.TipoTransacao]||'Tipo a conferir')+' · '+esc(s.Categoria||'')+(s.SubCategoria?' / '+esc(s.SubCategoria):'')+(s.Conta?' · '+esc(s.Conta):'')+(s.Destino?' → '+esc(s.Destino):'')+'</small></button>').join('');list.classList.toggle('hidden',!items.length);input.setAttribute('aria-expanded',String(!!items.length));if(index>=0){input.setAttribute('aria-activedescendant','tx-suggestion-'+index);$('tx-suggestion-'+index)?.scrollIntoView({block:'nearest'});}document.querySelectorAll('[data-tx-suggestion]').forEach(el=>{el.onpointerdown=e=>e.preventDefault();el.onclick=()=>{choose(items[Number(el.dataset.txSuggestion)]);input.focus();};});};
 input.oninput=()=>{clearTimeout(timer);const n=++seq;clear();delete input.dataset.suggestionId;feedback.textContent='';const q=input.value.trim();if(!q)return;
  timer=setTimeout(async()=>{try{const values=await api('/suggestions?q='+encodeURIComponent(q));if(n!==seq||$('tx-desc')!==input||!$('dialog').open||input.value.trim()!==q)return;
   items=values;const matches=items.filter(x=>suggestionExact(x.Descricao,q));
   if(matches.length===1&&document.activeElement===input){choose(matches[0]);return;}
   index=-1;draw();}catch{if(n===seq&&$('tx-desc')===input)feedback.textContent='Sugestões indisponíveis. Preencha os campos manualmente.';}},150);};
 input.onkeydown=e=>{if(!items.length)return;
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();seq++;clear();return;}
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();e.stopPropagation();index=e.key==='ArrowDown'?(index+1)%items.length:(index<0?items.length-1:(index-1+items.length)%items.length);draw();}
  else if(e.key==='Enter'){e.preventDefault();e.stopPropagation();if(index>=0)choose(items[index]);else{const exact=items.filter(x=>suggestionExact(x.Descricao,input.value));if(exact.length===1)choose(exact[0]);else clear();}}
 };
 input.onblur=()=>{const n=++seq;clearTimeout(timer);setTimeout(()=>{if(n===seq)clear();},160);};
 return ()=>{seq++;clearTimeout(timer);clear();delete input.dataset.suggestionId;feedback.textContent='';};
}
function accountDialog(a={}){let editor;modal(a.ContaId?'Editar conta':'Nova conta','<label class="wide">Nome<input name="nome" required value="'+esc(a.NomeConta||'')+'"></label><label>Tipo<select name="tipo" required>'+opts(lookup.types,'TipoId','Tipo',a.TipoContaId)+'</select></label><label>Cor<input type="color" name="cor" value="'+color(a.Cor)+'"></label><label class="wide">Saldo inicial (R$)<input name="saldoInicial" inputmode="decimal" value="'+Number(a.SaldoInicial||0).toFixed(2).replace('.',',')+'" required></label><label class="check"><input type="checkbox" name="ativo" '+(a.Ativo===0?'':'checked')+'> Ativa</label><label class="check"><input type="checkbox" name="dashboard" '+(a.MostrarNoDashBoard===0?'':'checked')+'> Exibir no painel</label>'+catalogImageEditor('accounts',a.ContaId,'Logo da conta')+catalogDeleteButton(a.ContaId),async(b,form)=>{b.saldoInicial=b.saldoInicial.replace(',','.');b.ativo=form.ativo.checked;b.dashboard=form.dashboard.checked;b.image=editor.value();await api('/accounts'+(a.ContaId?'/'+a.ContaId:''),a.ContaId?'PUT':'POST',b);});editor=wireCatalogImageEditor('accounts',a.ContaId);wireCatalogDelete('accounts',a.ContaId);}
function simpleDialog(title,html,path,method='POST'){modal(title,html,async b=>api(path,method,b));}
let categorySearch='';
function drawCategories(){
 $('content').innerHTML=heading('Categorias','Organize e reorganize suas classificações sem alterar os valores dos lançamentos.','<button class="secondary" id="open-automatic">Categorias automáticas</button><button class="secondary" id="merge-categories">Mesclar categorias</button><button class="secondary" id="merge-subs">Mesclar subcategorias</button><button class="secondary" id="new-sub">＋ Subcategoria</button><button class="primary" id="new-cat">＋ Categoria</button>')+
 '<section class="panel category-control"><div class="filters"><label>Pesquisar<input id="category-search" placeholder="Categoria ou subcategoria…" value="'+esc(categorySearch)+'"></label><span class="muted">'+lookup.categories.length+' categorias · '+lookup.subcategories.length+' subcategorias</span><div class="actions"><button class="secondary" id="category-catalog-export">CSV de categorias</button><button class="secondary" id="subcategory-catalog-export">CSV de subcategorias</button></div></div></section><div class="category-grid" id="category-list"></div>';
 $('category-catalog-export').onclick=()=>exportCatalog('categories');$('subcategory-catalog-export').onclick=()=>exportCatalog('subcategories');$('open-automatic').onclick=()=>navigate('automatic');
 const draw=()=>{
  const normalize=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR');
  const q=normalize(categorySearch);
  $('category-list').innerHTML=lookup.categories.map(c=>{
   const subs=lookup.subcategories.filter(x=>x.CategoriaId===c.CategoriaId);
   const hit=!q||normalize(c.Nome).includes(q),filtered=hit?subs:subs.filter(s=>normalize(s.Nome).includes(q));
   if(!hit&&!filtered.length)return '';
   return '<article class="panel category-card"><div class="panel-head"><div><h2 class="catalog-name">'+(catalogThumb('categories',c.CategoriaId,'category-thumb')||'<i class="dot" style="--dot:'+color(c.Cor)+'"></i>')+' '+esc(c.Nome)+'</h2><p>'+subs.length+' subcategorias</p></div><button class="link-btn" data-cat="'+c.CategoriaId+'">Editar</button></div><ul>'+filtered.map(s=>'<li><span class="catalog-name">'+catalogThumb('subcategories',s.SubCategoriaId,'small-thumb')+esc(s.Nome)+'</span><div class="sub-actions"><button class="link-btn" data-sub="'+s.SubCategoriaId+'">Editar</button><button class="link-btn" data-move-sub="'+s.SubCategoriaId+'">Mover</button></div></li>').join('')+'</ul><button class="link-btn" data-add-sub="'+c.CategoriaId+'">＋ Adicionar subcategoria</button></article>';
  }).join('')||'<div class="empty">Nenhum cadastro encontrado.</div>';
  document.querySelectorAll('[data-cat]').forEach(b=>b.onclick=()=>catDialog(lookup.categories.find(x=>x.CategoriaId==b.dataset.cat)));
  document.querySelectorAll('[data-sub]').forEach(b=>b.onclick=()=>subDialog(lookup.subcategories.find(x=>x.SubCategoriaId==b.dataset.sub)));
  document.querySelectorAll('[data-add-sub]').forEach(b=>b.onclick=()=>subDialog({CategoriaId:b.dataset.addSub}));
  document.querySelectorAll('[data-move-sub]').forEach(b=>b.onclick=()=>classificationDialog('move',Number(b.dataset.moveSub)));
 };
 $('category-search').oninput=()=>{categorySearch=$('category-search').value;draw();};draw();
 $('new-cat').onclick=()=>catDialog();$('new-sub').onclick=()=>subDialog();$('merge-categories').onclick=()=>classificationDialog('category');$('merge-subs').onclick=()=>classificationDialog('subcategory');
}
function catDialog(c={}){let editor;modal(c.CategoriaId?'Editar categoria':'Nova categoria','<label>Nome<input name="nome" required maxlength="100" value="'+esc(c.Nome||'')+'"></label><label>Cor<input name="cor" type="color" value="'+color(c.Cor)+'"></label>'+catalogImageEditor('categories',c.CategoriaId,'Ícone da categoria')+catalogDeleteButton(c.CategoriaId),async b=>{b.image=editor.value();await api('/categories'+(c.CategoriaId?'/'+c.CategoriaId:''),c.CategoriaId?'PUT':'POST',b);});editor=wireCatalogImageEditor('categories',c.CategoriaId);wireCatalogDelete('categories',c.CategoriaId);}
function subDialog(s={}){
 let editor;modal(s.SubCategoriaId?'Editar subcategoria':'Nova subcategoria','<label class="wide">Nome<input name="nome" required maxlength="100" value="'+esc(s.Nome||'')+'"></label><label class="wide">Categoria<select name="categoria" required '+(s.SubCategoriaId?'disabled':'')+'>'+opts(lookup.categories,'CategoriaId','Nome',s.CategoriaId)+'</select>'+(s.SubCategoriaId?'<small class="muted">Use Mover na lista para alterar a categoria preservando todos os vínculos.</small>':'')+'</label>'+catalogImageEditor('subcategories',s.SubCategoriaId,'Ícone da subcategoria')+catalogDeleteButton(s.SubCategoriaId),
 async b=>{if(s.SubCategoriaId)b.categoria=s.CategoriaId;b.image=editor.value();await api('/subcategories'+(s.SubCategoriaId?'/'+s.SubCategoriaId:''),s.SubCategoriaId?'PUT':'POST',b);});
 editor=wireCatalogImageEditor('subcategories',s.SubCategoriaId);wireCatalogDelete('subcategories',s.SubCategoriaId);
}
function classificationDialog(kind,subId){
 const moving=kind==='move',whole=kind==='category',sub=lookup.subcategories.find(s=>s.SubCategoriaId===subId);
 if(moving&&!sub)return;
 let reviewed=null,requestNo=0;
 const name=whole?'Mesclar categorias':moving?'Mover subcategoria':'Mesclar subcategorias';
 modal(name,
 (moving?'<div class="wide notice">Subcategoria: <strong>'+esc(sub.Nome)+'</strong>. Categoria atual: '+esc(lookup.categories.find(x=>x.CategoriaId===sub.CategoriaId)?.Nome||'')+'.</div>':'<div class="wide notice">Escolha um destino que será mantido e marque os cadastros que serão incorporados a ele. Nenhum lançamento será excluído.</div>')+
 (!moving&&!whole?'<label class="wide">Categoria pai<select id="class-parent" required>'+opts(lookup.categories,'CategoriaId','Nome')+'</select></label>':'')+
 '<label class="wide">Destino<select id="class-target" name="target" required></select></label>'+
 (moving?'':'<fieldset class="wide budget-fieldset"><legend>Origens que serão incorporadas</legend><div class="merge-list" id="class-sources"></div></fieldset><label class="wide">Nome final (opcional)<input name="nome" maxlength="100" placeholder="Manter o nome do destino"></label>')+
 '<div class="wide muted">'+(whole?'As subcategorias serão transferidas conservando seus IDs e nomes. Subcategorias com nomes iguais não serão unidas automaticamente.':moving?'Serão ajustados os vínculos diretos dos lançamentos, recorrências, sugestões e orçamentos.':'Todas as referências diretas serão movidas para a subcategoria de destino.')+' O servidor cria um backup antes de aplicar.</div>'+
 '<div class="wide"><button type="button" class="secondary" id="class-preview">Conferir alterações</button></div><div class="wide" id="class-result" aria-live="polite"></div>',
 async (data,form)=>{
  const current=payload(form);if(!reviewed||reviewed.input!==JSON.stringify(current))throw new Error('Gere uma prévia atualizada antes de aplicar.');
  if(!confirm('Confirma a reorganização? Os cadastros de origem '+(moving?'serão movidos.':'serão removidos após transferir seus vínculos.')+' Será criado um backup local.'))throw new Error('Operação cancelada.');
  await api('/classification/apply','POST',{...current,fingerprint:reviewed.result.fingerprint});
  filters.category='';categorySearch='';
 });
 $('save-modal').disabled=true;$('save-modal').textContent=moving?'Confirmar transferência':'Confirmar mesclagem';
 const options=()=>whole?lookup.categories:lookup.subcategories.filter(s=>String(s.CategoriaId)===$('class-parent').value);
 const sourceOptions=()=>{
  if(moving)return;
  const list=options(),key=whole?'CategoriaId':'SubCategoriaId',target=$('class-target').value;
  $('class-sources').innerHTML=list.filter(x=>String(x[key])!==target).map(x=>'<label class="check"><input name="source" type="checkbox" value="'+x[key]+'"> '+esc(x.Nome)+'</label>').join('')||'<p class="muted">Nenhuma origem disponível.</p>';
 };
 const fillTarget=()=>{
  const key=whole||moving?'CategoriaId':'SubCategoriaId',list=moving?lookup.categories.filter(c=>c.CategoriaId!==sub.CategoriaId):options();
  $('class-target').innerHTML=opts(list,key,'Nome','','Selecione o destino');sourceOptions();
 };
 const invalidate=()=>{reviewed=null;requestNo++;$('save-modal').disabled=true;if($('class-result').innerHTML)$('class-result').innerHTML='<p class="muted">Seleção alterada. Confira novamente.</p>';};
 if(!moving&&!whole)$('class-parent').onchange=()=>{fillTarget();invalidate();};
 $('class-target').onchange=()=>{sourceOptions();invalidate();};fillTarget();
 const payload=form=>({kind,target:$('class-target').value,sources:moving?[subId]:new FormData(form).getAll('source').map(Number),nome:moving?'':form.nome.value.trim()});
 $('modal-form').addEventListener('input',invalidate);$('modal-form').addEventListener('change',invalidate);
 $('class-preview').onclick=async()=>{
  const version=++requestNo;reviewed=null;$('save-modal').disabled=true;$('class-result').innerHTML='<p class="muted">Conferindo vínculos…</p>';
  const input=payload($('modal-form'));
  try{
   const r=await api('/classification/preview','POST',input);if(version!==requestNo||!$('class-result'))return;
   reviewed={input:JSON.stringify(input),result:r};
   const names={Lancamentos:'Lançamentos',CategoriasAutomaticas:'Sugestões',Recorrentes:'Recorrências',OrcamentoCategorias:'Vínculos de orçamento',ObraLancamentosAvulsos:'Lançamentos avulsos de obras'};
   $('class-result').innerHTML='<div class="merge-preview"><h3>Prévia da reorganização</h3><div class="merge-destination"><span>'+r.origins.map(x=>esc(x.nome)).join(', ')+'</span><b>→ '+esc(r.nome)+(moving?' · '+esc(r.destination):'')+'</b></div><div class="merge-counts">'+Object.entries(r.counts).map(([key,count])=>'<div><small>'+esc(names[key]||key)+'</small><b>'+count+'</b></div>').join('')+(r.subcategoriesMoved?'<div><small>Subcategorias movidas</small><b>'+r.subcategoriesMoved+'</b></div>':'')+'</div>'+(r.duplicateNames?'<p class="muted">'+r.duplicateNames+' subcategoria(s) com nomes repetidos serão preservadas separadamente.</p>':'')+(r.budgetsAffected?'<p class="muted">'+r.budgetsAffected+' orçamento(s) podem ter sua abrangência alterada após a reorganização.</p>':'')+(r.imagesDiscarded?'<p class="notice">'+r.imagesDiscarded+' imagem(ns) dos cadastros de origem serão removidas; a imagem do destino será mantida. O backup prévio preserva as imagens antigas.</p>':'')+(r.householdRulesAffected?'<p class="muted">'+r.householdRulesAffected+' vigência(s) de rateio doméstico terão os vínculos preservados.</p>':'')+'</div>';
   $('save-modal').disabled=false;
  }catch(e){if(version===requestNo&&$('class-result'))$('class-result').innerHTML='<div class="notice">'+esc(e.message)+'</div>';}
 };
}
function drawSettings(){$('content').innerHTML=heading('Configurações','Administração e proteção dos dados.')+'<div class="settings-grid"><section class="panel"><h2>Backup local</h2><p class="muted">Crie, baixe, agende e restaure cópias consistentes do banco de dados.</p><button class="primary" id="backup">Gerenciar backups</button></section><section class="panel"><h2>Auditoria</h2><p class="muted">Consulte o histórico de operações administrativas, financeiras e de acesso.</p><button class="secondary" id="open-audit">Consultar histórico</button></section><section class="panel"><h2>Senha de acesso</h2><p class="muted">Troque a senha inicial por uma senha exclusiva. A alteração encerra as sessões atuais.</p><button class="secondary" id="change-pass">Alterar senha</button></section><section class="panel"><h2>Rede doméstica</h2><p class="muted">O servidor escuta na porta definida ao iniciar. Utilize apenas em uma rede confiável. HTTPS está disponível para notificações e operações protegidas. Não exponha o servidor à internet.</p><p class="muted">Endereço atual: '+esc(location.origin)+'</p></section><section class="panel"><h2>MCA Finance Web</h2><p class="muted">Versão 1.0.0 • Controle financeiro completo para uso na rede doméstica. A importação do SQLite original é executada no servidor, antes de iniciar o sistema.</p><button id="system-diagnostics" class="secondary">Verificar instalação</button></section></div>';
 $('backup').onclick=()=>navigate('backups');$('system-diagnostics').onclick=diagnosticsDialog;
 $('open-audit').onclick=()=>navigate('audit');
 $('change-pass').onclick=()=>modal('Alterar senha','<label class="wide">Senha atual<input name="atual" type="password" required autocomplete="current-password"></label><label class="wide">Nova senha (mínimo 12 caracteres)<input name="nova" type="password" minlength="12" required autocomplete="new-password"></label>',async b=>{await api('/password','POST',b);showLogin();});
}
async function diagnosticsDialog(){try{const d=await api('/diagnostics'),findings=Object.values(d.findings||{}).reduce((n,x)=>n+x,0);
 const row=(label,value,ok)=>'<div class="diagnostic-row"><span>'+esc(label)+'</span><strong class="'+(ok?'green-text':'review-warn')+'">'+esc(value)+'</strong></div>';
 modal('Verificação da instalação','<div class="wide"><p class="muted">Verificação somente leitura · versão '+esc(d.version)+' · '+(d.demo?'Demonstração':'Dados financeiros')+'</p>'+row('Integridade SQLite',d.integrity?'OK':'Atenção',d.integrity)+row('Tabelas necessárias',d.missing.length?d.missing.length+' ausente(s)':'OK',!d.missing.length)+row('Referências do banco',d.foreignKeyViolations?d.foreignKeyViolations+' pendência(s)':'OK',!d.foreignKeyViolations)+row('Apontamentos do histórico',String(findings),!findings)+row('Backups disponíveis',String(d.backupCount),d.backupCount>0)+row('Último backup',d.lastBackup?datefmt(d.lastBackup):'Nenhum',!!d.lastBackup)+row('Agendamento de backup',d.scheduled?'Ativo':'Desativado',d.scheduled)+row('Conexão protegida',d.protected?'Sim':'Não',d.protected)+'<p class="muted">Linhas de lançamento: '+d.transactionRows+'. Apontamentos legados não significam necessariamente corrupção. A conexão local protegida pelo servidor não comprova confiança do certificado em outro aparelho.</p><div class="inline"><button type="button" id="diagnostic-review" class="secondary">Conferência de dados</button><button type="button" id="diagnostic-backup" class="secondary">Backups</button></div></div>',async()=>{},{noRefresh:true});
 $('save-modal').classList.add('hidden');$('cancel-modal').textContent='Fechar';$('diagnostic-review').onclick=()=>{$('dialog').close();balanceTab='review';navigate('balances');};$('diagnostic-backup').onclick=()=>{$('dialog').close();navigate('backups');};
 }catch(e){toast(e.message,true);}}
// Keyboard shortcuts are scoped to an authenticated app and never submit a destructive preview.
const shortcutRows=[
 ['F1 / ?','Mostrar atalhos'],['F9','Novo cadastro da tela atual ou novo lançamento'],['F2','Editar lançamento marcado ou cadastro cujo botão está em foco'],['F3 / Ctrl+Enter','Salvar lançamento, cadastro ou aplicar filtro avançado'],['F4','Recorrências'],['F5','Atualizar a tela sem limpar filtros'],['F6','Contas e saldos'],['F7','Filtros avançados (lançamentos) / foco nos filtros (relatórios)'],['F8','Filtros salvos (lançamentos) / mesclar categorias ou sugestões'],['/','Focar a busca (lançamentos e relatórios)'],['Shift + clique','Marcar/desmarcar um intervalo de lançamentos'],['Ctrl+Alt+D / R / T','Despesa / Receita / Transferência (novo lançamento)'],['Ctrl+D / R / T','Alternativa original dentro do formulário (pode ser interceptada pelo navegador)'],['Ctrl+Alt+P / Ctrl+P','Focar o número de parcelas no formulário'],['Ctrl+Alt+M / Ctrl+M','Alternar recorrência no novo lançamento'],['Ctrl+Shift+S','Resumo mensal (tela clássica)'],['Esc','Fechar a janela ativa sem salvar']
];
function shortcutDialog(){modal('Atalhos de teclado','<div class="wide shortcut-list">'+shortcutRows.map(([key,label])=>'<div><kbd>'+esc(key)+'</kbd><span>'+esc(label)+'</span></div>').join('')+'</div><p class="muted wide">Os atalhos dependem do navegador e do teclado; todos possuem um botão equivalente. Operações em lote e exclusões continuam exigindo prévia e confirmação.</p>',async()=>{},{noRefresh:true});$('save-modal').classList.add('hidden');$('cancel-modal').textContent='Fechar';}
function shortcutCommand(e,state){
 if(!state.active||e.defaultPrevented||e.isComposing||e.repeat||e.metaKey)return '';
 const key=String(e.key||'').toLowerCase(),ctrl=!!e.ctrlKey,alt=!!e.altKey,shift=!!e.shiftKey;
 if(state.dialog){
  if(state.form==='transaction'&&state.newEntry&&ctrl&&!shift&&['d','r','t'].includes(key))return 'type-'+key;
  if(state.form==='transaction'&&state.newEntry&&ctrl&&!shift&&key==='p')return 'parcel';
  if(state.form==='transaction'&&state.newEntry&&ctrl&&!shift&&key==='m')return 'repeat';
  if(['transaction','filter','catalog'].includes(state.form)&&!alt&&!shift&&(key==='f3'&&!ctrl||key==='enter'&&ctrl))return 'save';
  if(key==='f5'&&!ctrl&&!alt&&!shift)return 'dialog-refresh';
  return '';
 }
 if(ctrl&&shift&&!alt&&key==='s')return 'balance';
 if(ctrl||alt||shift&&key!=='?')return '';
 if(key==='f5')return 'refresh';
 if(state.typing)return '';
 if(key==='f1'||key==='?')return 'help';
 if(key==='f9')return ['accounts','categories','automatic','recurring'].includes(state.page)&&state.ready?'new-catalog':'new';
 if(key==='f2'&&state.ready&&state.catalogFocused)return 'edit-focused';
 if(key==='f8'&&state.ready&&['categories','automatic'].includes(state.page))return 'merge-catalog';
 if(key==='/'&&state.ready&&['categories','automatic'].includes(state.page))return 'catalog-search';
 if(key==='f4')return 'recurring';
 if(key==='f6')return 'accounts';
 if(state.page==='reports'&&state.ready){if(key==='f7')return 'report-filter';if(key==='/')return 'report-search';}
 if(state.page==='transactions'&&state.ready){
  if(key==='f2')return 'edit';if(key==='f7')return 'filter';if(key==='f8')return 'presets';if(key==='/')return 'search';
 }
 return '';
}
function handleShortcut(e){
 const dialog=$('dialog').open,type=$('tx-type'),form=$('modal-form'),isTx=!!(form&&type&&form.contains(type)),isFilter=!!(form&&$('tx-reset-advanced')&&form.contains($('tx-reset-advanced')));
 const el=e.target,typing=!!(el&&(el.matches?.('input,textarea,select,[contenteditable="true"]')||el.isContentEditable));
 const focused=el?.matches?.('[data-account],[data-cat],[data-sub],[data-rule-edit],[data-rec-edit]');
 const isCatalog=!!(form&&['accounts','categories','automatic','recurring'].includes(page)&&!isTx&&($('catalog-image-file')||$('rule-form-type')||$('rec-frequency')||$('dialog-title').textContent==='Novo tipo de conta'||$('dialog-title').textContent==='Editar tipo de conta'));
 const ready=!!({reports:$('report-form'),transactions:$('tx-table'),accounts:$('new-account'),categories:$('new-cat'),automatic:$('rule-new'),recurring:$('rec-new')}[page]);
 const command=shortcutCommand(e,{active:sessionActive,dialog,form:isTx?'transaction':isFilter?'filter':isCatalog?'catalog':'other',newEntry:isTx&&!type.disabled,typing,page,ready,catalogFocused:focused});
 if(!command)return;e.preventDefault();
 if(command.startsWith('type-')){type.value=String({d:2,r:1,t:3}[command.slice(-1)]);type.dispatchEvent(new Event('change'));return;}
 if(command==='repeat'){$('tx-repeat').checked=!$('tx-repeat').checked;$('tx-repeat').dispatchEvent(new Event('change'));if($('tx-repeat').checked)$('tx-repeat-freq').focus();return;}
 if(command==='parcel'){if($('tx-repeat')?.checked){$('tx-repeat').checked=false;$('tx-repeat').dispatchEvent(new Event('change'));}$('tx-parcel-count')?.focus();$('tx-parcel-count')?.select();return;}
 if(command==='save'){const save=$('save-modal');if(save&&!save.disabled&&!save.classList.contains('hidden'))form.requestSubmit(save);return;}
 if(command==='dialog-refresh'){toast('Salve ou feche esta janela antes de atualizar.',true);return;}
 if(command==='help')shortcutDialog();else if(command==='new')transactionDialog(null,txNewPrefill());else if(command==='new-catalog'){({accounts:()=>accountDialog(),categories:()=>catDialog(),automatic:()=>automaticRuleDialog(),recurring:()=>transactionDialog(null,{recurring:true})}[page])();}else if(command==='balance'){navigate('monthly');}else if(command==='edit-focused')el.click();else if(command==='merge-catalog'){if(page==='categories')classificationDialog('category');else suggestionDuplicatesDialog();}else if(command==='catalog-search'){const control=$(page==='categories'?'category-search':'rule-q');control?.focus();control?.select();}else if(command==='refresh')render();else if(command==='accounts')navigate('accounts');else if(command==='recurring')navigate('recurring');else if(command==='filter')ledgerAdvancedDialog();
 else if(command==='presets'){if(txPresets.length)txManagePresets();else txSavePresetDialog();}
 else if(command==='search'){$('f-search').focus();$('f-search').select();}
 else if(command==='report-filter'||command==='report-search'){const control=$('report-form')?.querySelector(command==='report-filter'?'[name=inicio]':'[name=q]');control?.focus();if(command==='report-search')control?.select();}
 else if(command==='edit'){const ids=[...selected],r=filtered().find(x=>x.LancamentoId===ids[0]);if(ids.length!==1||!r)toast('Marque exatamente um lançamento visível para editar.',true);else transactionDialog(r);}
}
document.addEventListener('keydown',handleShortcut);


function advancedDialog(ids){
 if(!ids.length)return;
 const first=rows.find(x=>x.LancamentoId===ids[0]);
 const group=ids.length===1&&first?.Parcelado&&first?.GrupoParcelamentoId;
 const scopes='<label class="wide">Abrangência<select name="scope" id="adv-scope"><option value="selected">Somente lançamento(s) selecionado(s)</option>'+(group?'<option value="group">Todas as parcelas do grupo</option><option value="remaining">Esta parcela e seguintes</option>':'')+'</select></label>';
 modal('Ações dos lançamentos',scopes+'<div class="wide"><button type="button" id="advanced-to-bulk" class="secondary">Editar campos / antecipar parcelas</button></div>'+
 '<label class="wide">Operação<select name="acao" id="adv-action"><option value="duplicate">Duplicar (cópias independentes)</option><option value="shift">Deslocar competência</option><option value="paymentDate">Alterar data de pagamento</option><option value="amount">Alterar valor unitário (programados)</option><option value="convert">Converter tipo de lançamento</option><option value="unify">Unificar lançamentos compatíveis</option><option value="delete">Excluir seleção</option></select></label>'+
 '<label id="adv-offset">Deslocar meses<input name="meses" id="adv-months" type="number" min="-120" max="120" value="1"></label><label id="adv-field">Competência<select name="campo"><option value="contabil">Contábil</option><option value="exibicao">Exibição</option></select></label>'+
 '<label id="adv-date">Nova data de pagamento<input type="date" name="pagamento" value="'+dateNow()+'"></label><label id="adv-value">Novo valor de cada lançamento/parcela (R$)<input name="valor" inputmode="decimal" placeholder="0,00"></label>'+
 '<label id="adv-type">Novo tipo<select name="tipo" id="adv-newtype"><option value="1">Receita</option><option value="2">Despesa</option><option value="3">Transferência</option></select></label><label id="adv-dest">Conta de destino<select name="destino">'+opts(lookup.accounts,'ContaId','NomeConta')+'</select></label>'+
 '<label id="adv-desc" class="wide">Descrição do lançamento unificado (opcional)<input name="descricao" maxlength="200"></label><div class="wide notice" id="adv-note"></div><div class="wide"><button type="button" class="secondary" id="adv-preview">Visualizar seleção</button><div id="adv-preview-content" class="preview-list"></div></div>',
 async(b)=>{b.ids=ids;b.valor=String(b.valor||'').replace(',','.');const preview=await api('/transactions/preview','POST',{ids,scope:b.scope});
 const label=$('adv-action').selectedOptions[0].textContent;
 if(!confirm(label+' em '+preview.logicalCount+' lançamento(s) lógico(s), total '+money(preview.total)+'? '+(preview.paid?'Inclui '+preview.paid+' efetivado(s). ':'' )+(b.acao==='delete'?'A exclusão não pode ser desfeita pela interface.':'')))throw new Error('Operação cancelada.');
 b.expectedCount=preview.count;await api('/transactions/advanced','POST',b);selected.clear();});
 const mode=()=>{const a=$('adv-action').value;for(const [id,show] of [['adv-offset',['duplicate','shift'].includes(a)],['adv-field',a==='shift'],['adv-date',a==='paymentDate'],['adv-value',a==='amount'],['adv-type',a==='convert'],['adv-dest',a==='convert'&&$('adv-newtype').value==='3'],['adv-desc',a==='unify']])$(id).classList.toggle('hidden',!show);
 $('adv-note').textContent={duplicate:'Copia cada lançamento sem vínculo de parcelamento ou recorrência. Desloca competência e pagamento pelos meses escolhidos.',shift:'Altera somente o mês/ano de competência selecionado, mantendo a data de pagamento.',paymentDate:'O status será determinado automaticamente pela nova data de pagamento. A competência não muda.',amount:'Altera o valor de cada lançamento ou parcela programado(a), não o total do grupo.',convert:'Disponível para lançamentos simples sem vínculos externos. Transferências são tratadas em par.',unify:'Somente entradas ou saídas simples com mesma conta, categoria, competência, forma e data de pagamento.',delete:'Exclui as linhas selecionadas, incluindo a outra ponta de transferências. Vínculos com módulos e recorrências são protegidos.'}[a];
 };
 $('advanced-to-bulk').onclick=()=>bulkDialog(ids);$('adv-action').onchange=mode;$('adv-newtype').onchange=mode;mode();
 $('adv-scope').onchange=()=>{$('adv-preview-content').innerHTML='';};
 $('adv-preview').onclick=async()=>{try{const r=await api('/transactions/preview','POST',{ids,scope:$('adv-scope').value});$('adv-preview-content').innerHTML='<p><strong>'+r.logicalCount+' lançamento(s) · '+money(r.total)+'</strong> <span class="muted">'+r.paid+' efetivado(s) · '+r.count+' linha(s) física(s)</span></p>'+r.items.slice(0,50).map(l=>'<div class="preview-line"><span>'+esc(l.descricao)+'<small class="muted"> · '+esc(l.competencia.slice(5)+'/'+l.competencia.slice(0,4))+(l.parcela?' · '+l.parcela+'/'+l.totalParcelas:'')+'</small></span><strong>'+money(l.valor)+'</strong></div>').join('')+(r.items.length>50?'<p class="muted">Exibindo 50 de '+r.items.length+' itens.</p>':'');}catch(e){$('adv-preview-content').textContent=e.message;}};
 $('save-modal').textContent='Confirmar operação';
}

function bulkDialog(ids){
 if(!ids.length)return;
 const first=rows.find(x=>x.LancamentoId===ids[0]);
 const group=ids.length===1&&(!first||(first.Parcelado&&first.GrupoParcelamentoId));
 let reviewed=null,requestNo=0;
 const scope='<label class="wide">Abrangência<select name="scope" id="bulk-scope"><option value="selected">'+ids.length+' lançamento(s) marcado(s)</option>'+(group?'<option value="group">Todas as parcelas do grupo</option><option value="remaining">Esta parcela e seguintes</option>':'')+'</select></label>';
 modal('Editar seleção / antecipar parcelas',scope+
 '<div class="wide batch-intro"><div><strong>Altere somente os campos necessários.</strong><p class="muted">Campos em branco conservam os valores atuais. Nenhuma alteração é gravada até confirmar a prévia.</p></div><button type="button" class="secondary" id="bulk-today">Antecipar para hoje</button></div>'+
 '<label>Nova competência contábil<input type="month" name="competencia" id="bulk-month"><small>Deixa todas as parcelas no mesmo mês.</small></label><label>Nova data de pagamento<input type="date" name="pagamento" id="bulk-pay"><small>O status acompanha a data.</small></label>'+
 '<label>Valor (R$)<input name="valor" inputmode="decimal" placeholder="Manter"><small>Informe apenas se desejar ajustar.</small></label><label>Aplicação do novo valor<select name="modoValor"><option value="unitario">Por lançamento/parcela</option><option value="total">Total da seleção (divide em centavos)</option></select></label>'+
 '<label>Conta de origem'+ '<select name="conta">'+opts(lookup.accounts,'ContaId','NomeConta','','Manter')+'</select></label><label>Conta de destino (transferências)<select name="destino">'+opts(lookup.accounts,'ContaId','NomeConta','','Manter')+'</select></label>'+
 '<label>Categoria<select name="categoria" id="bulk-category">'+opts(lookup.categories,'CategoriaId','Nome','','Manter')+'</select></label><label>Subcategoria<select name="subcategoria" id="bulk-sub"></select></label>'+
 '<label class="wide">Descrição<input name="descricao" maxlength="200" placeholder="Manter descrição de cada lançamento"></label>'+
 '<label>Competência de exibição alternativa<input name="exibicao" type="month" id="bulk-display"></label><label class="check"><input name="removeDisplay" id="bulk-remove-display" type="checkbox"> Remover competência alternativa</label>'+
 '<div class="wide inline" style="flex-wrap:wrap"><button type="button" class="secondary" id="bulk-preview">Conferir antes e depois</button><button type="button" class="link-btn" id="bulk-other">Outras ações (duplicar, converter, excluir)</button></div><div class="wide" id="bulk-result" aria-live="polite"></div>',
 async(data,form)=>{
  if(!reviewed)throw new Error('Gere uma prévia antes de aplicar.');
  const payload=makePayload(form);if(JSON.stringify(payload)!==reviewed.input)throw new Error('Os campos mudaram. Gere outra prévia.');
  if(reviewed.result.paidBefore&&!confirm('A seleção contém '+reviewed.result.paidBefore+' lançamento(s) já efetivado(s). Confirma a alteração?'))throw new Error('Operação cancelada.');
  await api('/transactions/bulk-apply','POST',{...payload,fingerprint:reviewed.result.fingerprint});selected.clear();
 });
 $('save-modal').disabled=true;$('save-modal').textContent='Aplicar alterações';
 function makePayload(form){
  const v=Object.fromEntries(new FormData(form)),patch={};
  for(const key of ['competencia','pagamento','conta','destino','categoria','descricao'])if(String(v[key]||'').trim())patch[key]=String(v[key]).trim();
  if(v.subcategoria)patch.subcategoria=v.subcategoria==='clear'?null:v.subcategoria;
  if(String(v.valor||'').trim()){patch.valor=String(v.valor).trim().replace(',','.');patch.modoValor=v.modoValor;}
  if(v.removeDisplay)patch.exibicao=null;else if(v.exibicao)patch.exibicao=v.exibicao;
  return {ids,scope:v.scope,patch};
 }
 function subOptions(){
  const category=$('bulk-category').value,current=$('bulk-sub').value;
  const subs=lookup.subcategories.filter(s=>!category||String(s.CategoriaId)===category).map(s=>({...s,displayName:(lookup.categories.find(c=>c.CategoriaId===s.CategoriaId)?.Nome||'')+' / '+s.Nome}));
  $('bulk-sub').innerHTML='<option value="">Manter (limpar se incompatível)</option><option value="clear">Limpar subcategoria</option>'+subs.map(s=>'<option value="'+s.SubCategoriaId+'">'+esc(s.displayName)+'</option>').join('');
  if([...$('bulk-sub').options].some(o=>o.value===current))$('bulk-sub').value=current;
 }
 subOptions();$('bulk-category').onchange=subOptions;
 const invalidate=()=>{reviewed=null;requestNo++;$('save-modal').disabled=true;if($('bulk-result').innerHTML)$('bulk-result').innerHTML='<div class="notice">Campos alterados. Gere uma nova prévia.</div>';};
 $('modal-form').addEventListener('input',invalidate);$('modal-form').addEventListener('change',invalidate);
 $('bulk-remove-display').onchange=()=>{$('bulk-display').disabled=$('bulk-remove-display').checked;};
 $('bulk-today').onclick=()=>{$('bulk-month').value=dateNow().slice(0,7);$('bulk-pay').value=dateNow();invalidate();};
 $('bulk-other').onclick=()=>advancedDialog(ids);
 $('bulk-preview').onclick=async()=>{
  const version=++requestNo;reviewed=null;$('save-modal').disabled=true;$('bulk-result').innerHTML='<p class="muted">Gerando prévia…</p>';
  const payload=makePayload($('modal-form'));try{const result=await api('/transactions/bulk-preview','POST',payload);if(version!==requestNo||!$('bulk-result'))return;
   reviewed={input:JSON.stringify(payload),result};$('bulk-result').innerHTML=bulkPreviewHtml(result);$('save-modal').disabled=!result.changedRows;
  }catch(e){if(version===requestNo&&$('bulk-result'))$('bulk-result').innerHTML='<div class="notice">'+esc(e.message)+'</div>';}
 };
}
function bulkPreviewHtml(r){
 const fmtMonth=v=>v?v.slice(5)+'/'+v.slice(0,4):'—';
 const fields=[['competencia','Competência',fmtMonth],['exibicao','Exibição alternativa',fmtMonth],['pagamento','Pagamento',datefmt],['valor','Valor',money],['conta','Conta',v=>v||'—'],['destino','Destino',v=>v||'—'],['categoria','Categoria',v=>v||'—'],['subcategoria','Subcategoria',v=>v||'—'],['descricao','Descrição',v=>v],['pago','Status',v=>v?'Efetivado':'Programado']];
 return '<div class="bulk-summary"><div><small>Total anterior</small><strong>'+money(r.beforeTotal)+'</strong></div><div><small>Total novo</small><strong>'+money(r.afterTotal)+'</strong></div><div><small>Diferença</small><strong class="'+(r.difference<0?'green-text':'')+'">'+money(r.difference)+'</strong></div></div><p class="muted">'+r.logicalCount+' lançamento(s) lógico(s) · '+r.changedRows+' linha(s) a atualizar · '+r.paidBefore+' efetivado(s) antes → '+r.paidAfter+' depois.</p><div class="bulk-preview-list">'+r.items.map(item=>{
  const changed=fields.filter(([k])=>item.before[k]!==item.after[k]);
  return '<div class="bulk-preview-item"><strong>'+esc(item.before.descricao)+(item.before.parcela?' · '+item.before.parcela+'/'+item.before.totalParcelas:'')+'</strong><div class="bulk-preview-grid"><span></span><small>Antes</small><small>Depois</small>'+changed.map(([key,name,fmt])=>'<span>'+name+'</span><span>'+esc(fmt(item.before[key]))+'</span><span class="bulk-after">'+esc(fmt(item.after[key]))+'</span>').join('')+(changed.length?'':'<span class="muted">Sem mudança</span>')+'</div></div>';
 }).join('')+'</div>';
}

const budgetTypes=['Período único','Diário','Semanal','Mensal','Bimestral','Semestral','Anual'];
function drawBudgets(items){
 const active=items.filter(x=>x.Ativo),exceeded=active.filter(x=>x.percent!==null&&x.percent>=100);
 $('content').innerHTML=heading('Orçamentos','Acompanhe o limite, gastos efetivados e pagamentos programados.','<button class="secondary" id="budget-alert-config">Configurar alertas</button><button class="primary" id="new-budget">＋ Novo orçamento</button>')+
 '<div class="filters report-controls"><label>Data de referência<input id="budget-reference" type="date" value="'+esc(budgetRef)+'"></label><div class="muted">Períodos seguem o calendário e a data de pagamento, conforme o sistema original. Categorias e contas sem restrição abrangem todas.</div></div>'+
 '<div class="budget-overview"><div class="panel"><span class="muted">Orçamentos ativos</span><strong>'+active.length+'</strong></div><div class="panel"><span class="muted">No limite ou excedidos</span><strong class="'+(exceeded.length?'red-text':'green-text')+'">'+exceeded.length+'</strong></div></div>'+
 '<div class="budget-grid">'+(items.length?items.map(b=>{
  const c=b.current,pct=b.percent===null?0:b.percent,paidPct=b.limit>0?Math.min(100,c.realizado/b.limit*100):0,planPct=b.limit>0?Math.min(100-paidPct,c.programado/b.limit*100):0;
  return '<article class="panel budget-card"><div class="panel-head"><div><h2>'+esc(b.Nome)+'</h2><p>'+esc(budgetTypes[b.TipoPeriodo]||'Legado')+' · '+datefmt(c.inicio)+' – '+datefmt(c.fim)+'</p></div><span class="pill '+(!b.Ativo?'unpaid':pct>=100?'unpaid':'paid')+'">'+(!b.Ativo?'Pausado':pct>100?'Excedido':pct===100?'No limite':'Ativo')+'</span></div>'+
 '<div class="budget-amount"><strong>'+money(c.total)+'</strong><span>de '+money(b.limit)+'</span></div><div class="budget-bar"><i style="width:'+paidPct+'%"></i><i class="projected" style="width:'+planPct+'%"></i></div><div class="budget-detail"><span><i class="dot" style="--dot:#2476df"></i> Efetivado '+money(c.realizado)+'</span><span><i class="dot" style="--dot:#f2a56b"></i> Programado '+money(c.programado)+'</span></div><div class="budget-detail"><span>'+pct.toFixed(1).replace('.',',')+'% do limite</span><strong class="'+(b.remaining<0?'red-text':'green-text')+'">'+(b.remaining<0?'Excesso: ':'Disponível: ')+money(Math.abs(b.remaining))+'</strong></div>'+
 '<p class="muted">'+(b.contas.length?b.contas.length+' conta(s)':'Todas as contas')+' · '+(b.categorias.length?b.categorias.length+' vínculo(s) de categoria/subcategoria':'Todas as categorias')+'</p>'+
 '<div class="inline budget-actions"><button class="secondary" data-budget-edit="'+b.OrcamentoId+'">Editar</button><button class="link-btn" data-budget-history="'+b.OrcamentoId+'">Histórico</button><button class="link-btn" data-budget-toggle="'+b.OrcamentoId+'">'+(b.Ativo?'Pausar':'Reativar')+'</button><button class="link-btn" data-budget-delete="'+b.OrcamentoId+'">Excluir</button></div></article>';
 }).join(''):'<div class="empty">Nenhum orçamento. Crie um limite para começar.</div>')+'</div>';
 $('budget-alert-config').onclick=()=>budgetAlertDialog();
 $('new-budget').onclick=()=>budgetDialog();$('budget-reference').onchange=()=>{if($('budget-reference').value){budgetRef=$('budget-reference').value;render();}};
 document.querySelectorAll('[data-budget-edit]').forEach(x=>x.onclick=()=>budgetDialog(items.find(b=>b.OrcamentoId==x.dataset.budgetEdit)));
 document.querySelectorAll('[data-budget-delete]').forEach(x=>x.onclick=()=>ruleDeleteDialog('budgets',Number(x.dataset.budgetDelete)));
 document.querySelectorAll('[data-budget-history]').forEach(x=>x.onclick=()=>budgetHistory(items.find(b=>b.OrcamentoId==x.dataset.budgetHistory)));
 document.querySelectorAll('[data-budget-toggle]').forEach(x=>x.onclick=async()=>{const item=items.find(b=>b.OrcamentoId==x.dataset.budgetToggle);try{await api('/budgets/'+item.OrcamentoId,'PATCH',{ativo:!item.Ativo});render();}catch(e){toast(e.message,true);}});
}
async function budgetAlertDialog(){
 try{
  const a=await api('/budgets/alerts');
  if(!a.secure){toast('Configure alertas pelo servidor local (localhost) ou via HTTPS confiável.',true);return;}
  modal('Alertas de orçamento','<div class="notice wide">Monitora os orçamentos ativos pelo total efetivado + programado. Envia um aviso por nível, período e canal; não repete o envio se o limite continuar atingido.</div><label class="wide check"><input type="checkbox" name="enabled" '+(a.enabled?'checked':'')+(a.demo?' disabled':'')+'> Ativar alertas automáticos</label><label>Primeiro aviso (%)<input type="number" name="threshold" min="50" max="99" step="1" required value="'+a.threshold+'"></label><label>Segundo aviso<input value="100% do limite" readonly></label><label class="check wide"><input type="checkbox" name="email" '+(a.email?'checked':'')+'> E-mail '+(a.emailReady?'(configurado)':'(configure em Notificações)')+'</label><label class="check wide"><input type="checkbox" name="push" '+(a.push?'checked':'')+'> Notificação no celular '+(a.pushReady?'(dispositivo inscrito)':'(configure em Notificações)')+'</label><label class="wide check"><input type="checkbox" name="showContent" '+(a.showContent?'checked':'')+'> Incluir nome e percentual do orçamento na mensagem</label><p class="muted wide">Somente os canais já habilitados em Notificações enviam mensagens. O sistema verifica a cada minuto enquanto o servidor está ligado. '+(a.demo?'Envios externos não estão disponíveis na demonstração.':'')+'</p>',async b=>{await api('/budgets/alerts','PUT',{enabled:b.enabled==='on',threshold:Number(b.threshold),email:b.email==='on',push:b.push==='on',showContent:b.showContent==='on'});});
 }catch(e){toast(e.message,true);}
}
function budgetDialog(b={}){
 const cats=b.categorias||[],accounts=b.contas||[];
 modal(b.OrcamentoId?'Editar orçamento':'Novo orçamento','<label class="wide">Nome<input name="nome" maxlength="200" required value="'+esc(b.Nome||'')+'"></label><label>Limite (R$)<input name="valor" inputmode="decimal" required value="'+(b.Valor!=null?Number(b.Valor).toFixed(2).replace('.',','):'')+'"></label><label>Periodicidade<select name="tipo" id="budget-type">'+budgetTypes.map((t,i)=>'<option value="'+i+'">'+t+'</option>').join('')+'</select></label><label>Data de início<input type="date" name="inicio" required value="'+esc(b.DataInicio?.slice(0,10)||dateNow())+'"></label><label id="budget-end-label">Data de fim<input type="date" name="fim" id="budget-end" value="'+esc(b.DataFim?.slice(0,10)||dateNow())+'"></label>'+
 '<label class="wide check"><input name="ativo" type="checkbox" '+(b.Ativo===0?'':'checked')+'> Orçamento ativo</label><fieldset class="wide budget-fieldset"><legend>Contas (vazio = todas)</legend><div class="budget-checklist">'+lookup.accounts.map(a=>'<label class="check"><input name="contas" type="checkbox" value="'+a.ContaId+'" '+(accounts.includes(a.ContaId)?'checked':'')+'> '+esc(a.NomeConta)+'</label>').join('')+'</div></fieldset>'+
 '<fieldset class="wide budget-fieldset"><legend>Categorias e subcategorias (vazio = todas)</legend><div class="budget-checklist category-checklist">'+lookup.categories.map(c=>'<div class="budget-cat-group"><label class="check"><input data-budget-cat="'+c.CategoriaId+'" name="cats" type="checkbox" value="'+c.CategoriaId+':" '+(cats.some(x=>x.CategoriaId===c.CategoriaId&&x.SubCategoriaId===null)?'checked':'')+'> <strong>'+esc(c.Nome)+' (inteira)</strong></label>'+lookup.subcategories.filter(s=>s.CategoriaId===c.CategoriaId).map(s=>'<label class="check sub-check"><input data-sub-of="'+c.CategoriaId+'" name="cats" type="checkbox" value="'+c.CategoriaId+':'+s.SubCategoriaId+'" '+(cats.some(x=>x.CategoriaId===c.CategoriaId&&x.SubCategoriaId===s.SubCategoriaId)?'checked':'')+'> '+esc(s.Nome)+'</label>').join('')+'</div>').join('')+'</div></fieldset>',
 async(data,form)=>{const f=new FormData(form);const payload={...data,valor:String(data.valor).replace(',','.'),ativo:form.ativo.checked,contas:f.getAll('contas').map(Number),categorias:f.getAll('cats').map(v=>{const [c,s]=String(v).split(':');return {categoria:Number(c),subcategoria:s?Number(s):null};})};await api('/budgets'+(b.OrcamentoId?'/'+b.OrcamentoId:''),b.OrcamentoId?'PUT':'POST',payload);});
 $('budget-type').value=b.TipoPeriodo??3;
 const mode=()=>{const unique=$('budget-type').value==='0';$('budget-end-label').classList.toggle('hidden',!unique);$('budget-end').required=unique;};$('budget-type').onchange=mode;mode();
 document.querySelectorAll('[data-budget-cat]').forEach(c=>{const sync=()=>{document.querySelectorAll('[data-sub-of="'+c.dataset.budgetCat+'"]').forEach(s=>{if(c.checked)s.checked=false;s.disabled=c.checked;});};c.onchange=sync;sync();});
}
function budgetHistory(b){
 const max=Math.max(1,b.limit,...b.history.map(x=>x.total));
 $('dialog-title').textContent='Histórico · '+b.Nome;
 $('dialog-body').innerHTML='<div class="notice">Limite atual aplicado como referência aos períodos anteriores. Não é histórico de alterações do limite.</div><div class="budget-history">'+b.history.map(p=>'<div class="budget-history-row"><div><strong>'+datefmt(p.inicio)+' – '+datefmt(p.fim)+'</strong><span>'+money(p.total)+' / '+money(b.limit)+'</span></div><div class="budget-history-track"><i style="width:'+Math.min(100,p.total/max*100)+'%;background:'+(p.total>b.limit?'#c33c55':'#2476df')+'"></i><span style="left:'+Math.min(99,b.limit/max*100)+'%"></span></div></div>').join('')+'</div><div class="form-actions"><button type="button" class="secondary" id="history-close">Fechar</button></div>';
 $('history-close').onclick=()=>$('dialog').close();if(!$('dialog').open)$('dialog').showModal();
}
const reportViews=[['overview','Visão geral'],['categories','Categorias'],['accounts','Contas e saldos'],['compare','Comparativos'],['transfers','Transferências'],['transactions','Lançamentos']];
const reportBaseLabels={competencia:'Competência contábil',exibicao:'Competência de exibição',pagamento:'Data de pagamento'};
let reportView='overview',reportDetailPage=1,reportDetailSort='period';
const reportDefaults=(p)=>({inicio:p,fim:p,base:'competencia',conta:'',categoria:'',subcategoria:'',tipo:'all',status:'all',parcelado:'all',comparacao:'previous',escopo:'all',q:''});
const reportSelect=(name,id,list,selected)=>'<select name="'+name+'" id="'+id+'">'+list.map(([v,label])=>'<option value="'+esc(v)+'"'+(String(v)===String(selected??'')?' selected':'')+'>'+esc(label)+'</option>').join('')+'</select>';
const reportSigned=n=>'<span class="'+(n<0?'red-text':n>0?'green-text':'muted')+'">'+money(n)+'</span>';
const reportMonthLabel=p=>p.slice(5,7)+'/'+p.slice(0,4);
function reportTable(headers,rows,footer='',extra=''){return '<div class="table-wrap report-table-wrap"><table class="report-data-table '+extra+'"><thead><tr>'+headers.map((h,i)=>'<th'+(i?' class="report-num"':'')+'>'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+rows.join('')+(rows.length?'':'<tr><td colspan="'+headers.length+'" class="muted">Nenhum registro encontrado.</td></tr>')+'</tbody>'+footer+'</table></div>';}
function reportCells(vals,firstClass=''){return '<tr>'+vals.map((v,i)=>'<td class="'+(i?'report-num':firstClass)+'">'+v+'</td>').join('')+'</tr>';}
function reportFoot(vals){return '<tfoot>'+reportCells(vals)+'</tfoot>';}
function reportDiff(now,old,cost=false){const d=now-old;return '<span class="report-delta '+(d===0?'neutral':(cost?d<0:d>0)?'good':'bad')+'">'+(d>0?'↑ ':d<0?'↓ ':'')+(old?pctFmt(Math.abs(d)/Math.abs(old)*100):d?'Sem base':'0%')+'</span>';}
function reportPreset(preset){const now=dateNow().slice(0,7),[y,m]=now.split('-').map(Number);const shift=n=>new Date(Date.UTC(y,m-1+n,1)).toISOString().slice(0,7);if(preset==='month')return [now,now];if(preset==='prior')return [shift(-1),shift(-1)];if(preset==='ytd')return [y+'-01',now];if(preset==='year')return [y+'-01',y+'-12'];if(preset==='lastyear')return [(y-1)+'-01',(y-1)+'-12'];return [shift(1-Number(preset)),now];}
function reportSections(id,content){return '<div class="report-view" data-report-view="'+id+'"'+(id===reportView?'':' hidden')+'>'+content+'</div>';}
function reportExportParams(r){const q=new URLSearchParams();for(const [k,v] of Object.entries(r.filters||reportFilter))if(v!==null&&v!==undefined&&v!=='')q.set(k,String(v));return q;}
async function downloadReport(url,filename){
 const res=await fetch(url);if(!res.ok){let e;try{e=(await res.json()).error;}catch{}throw Error(e||'Falha ao gerar relatório.');}
 const blob=await res.blob(),objectUrl=URL.createObjectURL(blob),link=document.createElement('a');link.href=objectUrl;link.download=filename;link.click();setTimeout(()=>URL.revokeObjectURL(objectUrl),1500);toast('Relatório gerado.');
}
async function exportFinancialReport(r,format,view){
 const q=reportExportParams(r);q.set('format',format);q.set('view',view);
 const task=downloadReport('/api/report/export?'+q,'MCA-Relatorio-'+view+'-'+r.start+'-a-'+r.end+'.'+format);
 if(format==='pdf')return task;
 try{await task;}catch(e){toast(e.message,true);}
}
function reportPdfDialog(title,scope,description,download){
 const choice=(mode,label,detail,checked)=>'<label class="report-pdf-option"><input type="radio" name="mode" value="'+mode+'" '+(checked?'checked':'')+'><span class="report-pdf-option-copy"><strong>'+esc(label)+'</strong><small>'+esc(detail)+'</small></span><span class="report-pdf-format" aria-hidden="true">A4</span></label>';
 modal('Gerar relatório PDF','<div class="wide report-pdf-scope"><span>RELATÓRIO SELECIONADO</span><strong>'+esc(title)+'</strong><small>'+esc(scope)+'</small></div><fieldset class="wide report-pdf-choice"><legend>Escolha o modelo</legend>'+choice('summary','Analítico',description,true)+choice('detailed','Completo com lançamentos','Inclui todo o relatório analítico e a relação detalhada dos registros.',false)+'</fieldset><p class="muted wide report-pdf-note">PDF otimizado para impressão, com páginas numeradas e sem os menus do sistema.</p>',async b=>await download(b.mode),{download:true});
 $('save-modal').textContent='Baixar PDF';
}
function specializedPdfDialog(module,title,scope,description,params){
 reportPdfDialog(title,scope,description,mode=>{
  const q=new URLSearchParams({...params,module,view:mode});
  return downloadReport('/api/report/specialized?'+q,'MCA-'+module+'-'+mode+'.pdf');
 });
}
function reportFilterDescription(r){const f=r.filters,l=r.labels,parts=[l.account||l.scope];if(l.category)parts.push(l.category);if(l.subcategory)parts.push(l.subcategory);if(f.tipo!=='all')parts.push({1:'Receitas',2:'Despesas',3:'Transferências'}[f.tipo]);if(f.status!=='all')parts.push(f.status==='effective'?'Efetivados':'Programados');if(f.parcelado!=='all')parts.push(f.parcelado==='yes'?'Parcelados':'Não parcelados');if(f.q)parts.push('Descrição: '+f.q);return parts.join(' · ');}
function reportRing(items,total,key,label){
 const sorted=items.filter(x=>x[key]>0).sort((a,b)=>b[key]-a[key]);const top=sorted.slice(0,7),other=sorted.slice(7).reduce((n,x)=>n+x[key],0);if(other)top.push({name:'Demais categorias',[key]:other});
 let cumulative=0;const seg=top.map((x,i)=>{const start=cumulative;cumulative+=pct(x[key],total);return {...x,start,end:cumulative,chartColor:chartPalette[i%chartPalette.length]};});
 const gradient=seg.length?'conic-gradient('+seg.map(x=>x.chartColor+' '+x.start+'% '+x.end+'%').join(',')+')':'var(--track)';
 return '<div class="report-ring-layout"><div class="report-ring" role="img" aria-label="'+esc(label)+'" style="--ring:'+gradient+'"><div><small>'+esc(label)+'</small><strong>'+money(total)+'</strong><small>'+sorted.length+' categorias</small></div></div><div class="report-ring-list">'+(seg.map(x=>'<div class="report-ring-row"><i style="background:'+x.chartColor+'"></i><span title="'+esc(x.name)+'">'+esc(x.name)+'</span><b>'+pctFmt(pct(x[key],total))+'</b><small>'+money(x[key])+'</small></div>').join('')||'<p class="muted">Nenhum valor neste período.</p>')+'</div></div>';
}
function reportComparison(s,prev){
 const max=Math.max(1,s.receitas,s.despesas,prev.receitas,prev.despesas);
 return '<div class="report-compare">'+[['Receitas',s.receitas,prev.receitas,'var(--chart-income)',false],['Despesas',s.despesas,prev.despesas,'var(--chart-expense)',true]].map(([name,now,old,c,cost])=>'<div><div class="report-compare-title"><strong>'+name+'</strong>'+reportDiff(now,old,cost)+'</div><div class="compare-row"><span>Atual</span><div class="compare-track"><i style="width:'+now/max*100+'%;background:'+c+'"></i></div><b>'+money(now)+'</b></div><div class="compare-row"><span>Base</span><div class="compare-track"><i style="width:'+old/max*100+'%;background:var(--report-prior)"></i></div><b>'+money(old)+'</b></div></div>').join('')+'<div class="report-compare-result"><span>Variação do resultado</span><strong>'+reportSigned(s.resultado-prev.resultado)+'</strong></div></div>';
}
function reportMetric(label,value,foot,tone=''){return '<div class="report-stat '+tone+'"><small>'+esc(label)+'</small><strong>'+esc(value)+'</strong><span>'+esc(foot)+'</span></div>';}
function reportCumulative(data){
 const max=Math.max(1,...data.map(x=>Math.abs(x.cumulative)));
 return '<div class="flow-chart-scroll"><div class="report-cumulative" style="--cols:'+data.length+'">'+data.map(x=>'<div class="report-cumulative-col" title="'+esc(monthfmt(x.period)+' · '+money(x.cumulative))+'"><b class="'+(x.cumulative<0?'red-text':'green-text')+'">'+esc(shortMoney(x.cumulative))+'</b><div class="cum-positive"><i style="height:'+(x.cumulative>0?pct(x.cumulative,max):0)+'%"></i></div><div class="cum-negative"><i style="height:'+(x.cumulative<0?pct(-x.cumulative,max):0)+'%"></i></div><span>'+esc(shortMonth(x.period))+'</span></div>').join('')+'</div></div>';
}
function reportRankRows(items,key){return items.map((l,i)=>'<div class="report-rank"><span class="rank-no">'+(i+1)+'</span><div><strong>'+esc(l.Descricao||'Sem descrição')+'</strong><small>'+esc([reportMonthLabel(l.period),l.NomeConta,l.Categoria,l.Parcelado?'Parcela '+l.NumeroParcela+'/'+l.TotalParcelas:''].filter(Boolean).join(' · '))+'</small></div><b class="'+(key==='income'?'green-text':'expense-text')+'">'+money(l.amount)+'</b></div>').join('')||'<p class="muted">Sem lançamentos deste tipo.</p>';}
function reportDescriptionRows(items,total,tone){const max=Math.max(1,...items.map(x=>x.value));return items.slice(0,12).map(x=>'<div class="report-desc-row"><div><span title="'+esc(x.name)+'">'+esc(x.name)+'</span><small>'+x.count+' lançamento(s) · '+pctFmt(pct(x.value,total))+'</small></div><strong>'+money(x.value)+'</strong><div class="compare-track"><i class="'+tone+'" style="width:'+pct(x.value,max)+'%"></i></div></div>').join('')||'<p class="muted">Sem lançamentos deste tipo.</p>';}
function reportOverview(r){
 const s=r.summary,a=r.analytics,p=r.previous;const split=[['Parceladas',s.parceladas,'#d98a36'],['Recorrentes não parceladas',s.recorrentes,'#8a79df'],['Demais despesas',s.outrasDespesas,'#269fb9']];
 return '<div class="report-dashboard-grid"><section class="panel report-main-flow"><div class="panel-head"><div><h2>Fluxo financeiro mensal</h2><p>Receitas e despesas do intervalo</p></div><div class="chart-legend"><span><i class="income-swatch"></i>Receitas</span><span><i class="expense-swatch"></i>Despesas</span></div></div>'+flowChart(r.monthly,'',false)+'</section>'+
 '<section class="panel report-compare-panel"><div class="panel-head"><div><h2>Comparação de períodos</h2><p>'+reportMonthLabel(p.start)+' – '+reportMonthLabel(p.end)+'</p></div></div>'+reportComparison(s,p)+'</section>'+
 '<section class="panel report-spend"><div class="panel-head"><div><h2>Distribuição das despesas</h2><p>Participação por categoria</p></div></div>'+reportRing(r.categories,s.despesas,'despesas','Despesas')+'</section>'+
 '<section class="panel report-income"><div class="panel-head"><div><h2>Distribuição das receitas</h2><p>Participação por categoria</p></div></div>'+reportRing(r.categories,s.receitas,'receitas','Receitas')+'</section>'+
 '<section class="panel report-accumulate"><div class="panel-head"><div><h2>Resultado acumulado</h2><p>Soma dos resultados mensais, não saldo bancário</p></div></div>'+reportCumulative(r.monthly)+'</section>'+
 '<section class="panel report-profile"><div class="panel-head"><div><h2>Composição das despesas</h2><p>Grupos exclusivos, sem dupla contagem</p></div></div><div class="report-stacked" role="img" aria-label="Composição das despesas">'+split.map(x=>'<i style="width:'+pct(x[1],s.despesas)+'%;background:'+x[2]+'"></i>').join('')+'</div>'+split.map(x=>'<div class="report-composition"><span><i style="background:'+x[2]+'"></i>'+x[0]+'</span><b>'+money(x[1])+'</b><small>'+pctFmt(pct(x[1],s.despesas))+'</small></div>').join('')+paymentMeter('Receitas efetivadas',s.receitasEfetivas,s.receitas,'income')+paymentMeter('Despesas efetivadas',s.despesasEfetivas,s.despesas,'expense')+'</section></div>'+
 '<div class="report-stats-grid">'+reportMetric('Média mensal de despesas',money(a.averageExpenseMonth),'Média em '+a.months+' mês(es)')+reportMetric('Média diária de despesas',money(a.averageExpenseDay),a.days+' dias corridos')+reportMetric('Movimentado',money(s.receitas+s.despesas),'Sem transferências')+reportMetric('Margem do período',a.margin==null?'—':pctFmt(a.margin),a.positiveMonths+' meses positivos · '+a.negativeMonths+' negativos',s.resultado<0?'negative':'positive')+'</div>'+
 '<section class="panel report-section"><div class="panel-head"><div><h2>Demonstrativo mensal</h2><p>O acumulado começa no primeiro mês do filtro.</p></div><button class="secondary no-print" data-report-export="monthly">CSV</button></div>'+reportTable(['Mês','Receitas','Despesas','Resultado','Acumulado','Transferências'],r.monthly.map(x=>reportCells([esc(monthfmt(x.period)),money(x.receitas),money(x.despesas),reportSigned(x.resultado),reportSigned(x.cumulative),money(x.transferencias)])),reportFoot(['TOTAL',money(s.receitas),money(s.despesas),reportSigned(s.resultado),reportSigned(s.resultado),money(s.transferencias)]))+'</section>'+
 '<div class="report-pair"><section class="panel"><div class="panel-head"><div><h2>10 maiores despesas</h2><p>Maior gasto individual por lançamento</p></div></div>'+reportRankRows(a.topExpense,'expense')+'</section><section class="panel"><div class="panel-head"><div><h2>10 maiores receitas</h2><p>Maior entrada individual por lançamento</p></div></div>'+reportRankRows(a.topIncome,'income')+'</section></div>';
}
function reportCategoriesView(r){return '<div class="report-pair"><section class="panel"><h2>Receitas por descrição</h2><p class="muted">Até 12 maiores · mesmo texto, ignorando acentos e caixa</p>'+reportDescriptionRows(r.analytics.incomeDescriptions,r.summary.receitas,'income')+'</section><section class="panel"><h2>Despesas por descrição</h2><p class="muted">Até 12 maiores · agrupamento pelo texto cadastrado</p>'+reportDescriptionRows(r.analytics.expenseDescriptions,r.summary.despesas,'expense')+'</section></div>'+reportCategoryTree(r)+'<div class="actions no-print"><button class="secondary" data-report-export="categories">Exportar categorias e subcategorias</button><button class="secondary" data-report-export="descriptions">Exportar descrições</button></div>';}
function reportAccountsView(r){
 const a=r.accountTotals;
 const movement=r.accounts.map(x=>reportCells(['<button class="link-btn" data-report-account="'+x.id+'">'+esc(x.name)+'</button>'+(x.active?'':' <small class="muted">Inativa</small>'),money(x.receitas),money(x.despesas),money(x.transfIn),money(x.transfOut),money(x.externalPayments??0),reportSigned(x.net),x.count]));
 const balances=r.accounts.map(x=>reportCells([esc(x.name),money(x.opening),reportSigned(x.closing),money(x.openingEffective),reportSigned(x.closingEffective)]));
 return '<section class="panel"><div class="panel-head"><div><h2>Totais por conta</h2><p>Movimento no intervalo. Pagamentos avulsos ajustam o saldo do cartão sem contar como receitas, despesas ou transferências.</p></div><button class="secondary no-print" data-report-export="accounts">Exportar CSV</button></div>'+reportTable(['Conta','Receitas','Despesas','Transf. recebidas','Transf. enviadas','Pag. avulsos cartão','Movimento líquido','Qtd.'],movement,reportFoot(['TOTAL',money(a.receitas),money(a.despesas),money(a.transfIn),money(a.transfOut),money(a.externalPayments??0),reportSigned(a.net),'—']))+'</section>'+
 (r.complete?'<div class="report-stats-grid">'+reportMetric('Saldo inicial projetado',money(a.opening),'Saldo inicial + movimentos anteriores')+reportMetric('Saldo final projetado',money(a.closing),'Inclui programados')+reportMetric('Saldo inicial efetivado',money(a.openingEffective),'Somente efetivados até hoje')+reportMetric('Saldo final efetivado',money(a.closingEffective),'Somente efetivados até hoje')+'</div><section class="panel"><div class="panel-head"><div><h2>Saldos de referência</h2><p>Saldo inicial cadastrado somado aos movimentos anteriores ao intervalo, conforme a base. Não é extrato bancário.</p></div></div>'+reportTable(['Conta','Inicial projetado','Final projetado','Inicial efetivado','Final efetivado'],balances,reportFoot(['TOTAL',money(a.opening),reportSigned(a.closing),money(a.openingEffective),reportSigned(a.closingEffective)]))+'</section>':'<div class="notice">Os saldos de referência foram omitidos porque os filtros selecionam apenas parte dos lançamentos. Limpe os filtros de categoria, descrição, situação, tipo e parcelas para ver saldos completos.</div>');
}
let reportCompareType='expenses';
function reportChangeRows(r){
 const income=reportCompareType==='income',list=[...r.categoryComparison].sort((a,b)=>Math.abs(income?b.incomeDelta:b.expenseDelta)-Math.abs(income?a.incomeDelta:a.expenseDelta));const max=Math.max(1,...list.flatMap(x=>[income?x.receitas:x.despesas,income?x.previousIncome:x.previousExpense]));
 return reportTable(['Categoria','Atual / base','Atual','Base','Diferença','Variação'],list.map(x=>{const cur=income?x.receitas:x.despesas,prev=income?x.previousIncome:x.previousExpense;return reportCells(['<span class="dot" style="--dot:'+color(x.color)+'"></span> '+esc(x.name),'<div class="report-twin"><i style="width:'+pct(cur,max)+'%;background:'+(income?'var(--chart-income)':'var(--chart-expense)')+'"></i><i style="width:'+pct(prev,max)+'%;background:var(--report-prior)"></i></div>',money(cur),money(prev),money(cur-prev),reportDiff(cur,prev,!income)]);}));
}
function reportCompareView(r){const s=r.summary,p=r.previous;return '<div class="report-pair"><section class="panel"><div class="panel-head"><div><h2>Comparação de períodos</h2><p>'+reportMonthLabel(r.start)+' a '+reportMonthLabel(r.end)+' vs. '+reportMonthLabel(p.start)+' a '+reportMonthLabel(p.end)+'</p></div></div>'+reportComparison(s,p)+'</section><section class="panel"><h2>Variações financeiras</h2>'+reportTable(['Indicador','Atual','Base','Diferença'],[['Receitas',s.receitas,p.receitas],['Despesas',s.despesas,p.despesas],['Resultado',s.resultado,p.resultado],['Transferências',s.transferencias,p.transferencias]].map(([label,actual,old])=>reportCells([label,money(actual),money(old),reportSigned(actual-old)])))+'</section></div>'+
 '<section class="panel"><div class="panel-head"><div><h2>Variação por categoria</h2><p>Inclui categorias que tiveram movimento somente em um dos períodos. Ordenado pela diferença absoluta.</p></div><div class="actions"><button class="secondary" data-compare-kind="expenses">Despesas</button><button class="secondary" data-compare-kind="income">Receitas</button><button class="secondary no-print" data-report-export="comparison">CSV</button></div></div><div id="report-compare-table">'+reportChangeRows(r)+'</div></section>';}
function reportTransfersView(r){const s=r.summary;return '<div class="report-stats-grid">'+reportMetric('Total transferido',money(s.transferencias),'Uma vez por lançamento de origem')+reportMetric('Operações',String(s.transferCount),'Sem duplicar o par vinculado')+reportMetric('Efetivadas',money(s.transferEffective),'Data de pagamento até hoje')+reportMetric('Programadas',money(s.transferencias-s.transferEffective),'Conforme datas registradas')+'</div><section class="panel"><div class="panel-head"><div><h2>Transferências entre contas</h2><p>Inclui pagamento de cartão quando registrado como transferência. Não é receita nem despesa.</p></div><button class="secondary no-print" data-report-export="transfers">Exportar CSV</button></div>'+reportTable(['Origem','Destino','Operações','Efetivadas','Total'],r.analytics.transferRoutes.map(x=>reportCells([esc(x.origin),esc(x.destination),x.count,money(x.effective),money(x.value)])))+'</section><section class="panel"><div class="panel-head"><div><h2>Transferências individuais</h2><p>Até 30 registros recentes. Lista completa na aba Lançamentos ou CSV.</p></div></div>'+reportLedgerTable(r.rows.filter(x=>x.TipoTransacao===3).slice(0,30))+'</section>';}
function reportLedgerTable(items){return reportTable(['Período','Pagamento','Descrição','Conta / destino','Categoria','Situação','Valor'],items.map(l=>'<tr><td>'+esc(reportMonthLabel(l.period))+'</td><td>'+datefmt(l.DataPagamento)+'</td><td class="report-ledger-desc"><strong>'+esc(l.Descricao||'Sem descrição')+'</strong><small>'+esc((l.TipoTransacao===1?'Receita':l.TipoTransacao===2?'Despesa':'Transferência')+(l.Parcelado?' · Parcela '+l.NumeroParcela+'/'+l.TotalParcelas:''))+'</small></td><td>'+esc(l.NomeConta||'—')+(l.TipoTransacao===3?'<small>→ '+esc(l.Destino||'Sem destino identificado')+'</small>':'')+'</td><td>'+esc(l.Categoria||'—')+'<small>'+esc(l.SubCategoria||'')+'</small></td><td>'+noticeStatus(!!l.Pago,l.Pago?'Efetivado':'Programado')+'</td><td class="report-num '+(l.TipoTransacao===1?'green-text':l.TipoTransacao===2?'red-text':'')+'">'+money(l.amount)+'</td></tr>'),'','report-ledger');}
function reportDetailDraw(r){
 const list=[...r.rows];if(reportDetailSort==='largest')list.sort((a,b)=>b.amount-a.amount||b.LancamentoId-a.LancamentoId);else if(reportDetailSort==='smallest')list.sort((a,b)=>a.amount-b.amount||b.LancamentoId-a.LancamentoId);else list.sort((a,b)=>b.period.localeCompare(a.period)||b.LancamentoId-a.LancamentoId);
 const total=Math.max(1,Math.ceil(list.length/40));reportDetailPage=Math.max(1,Math.min(total,reportDetailPage));
 $('report-detail').innerHTML=reportLedgerTable(list.slice((reportDetailPage-1)*40,reportDetailPage*40))+'<div class="pagination no-print"><span>'+list.length+' registros · Página '+reportDetailPage+' de '+total+'</span><div class="inline"><button class="secondary" id="report-detail-prev"'+disabledAttr(reportDetailPage<=1)+'>Anterior</button><button class="secondary" id="report-detail-next"'+disabledAttr(reportDetailPage>=total)+'>Próxima</button></div></div>';
 $('report-detail-prev').onclick=()=>{reportDetailPage--;reportDetailDraw(r);};$('report-detail-next').onclick=()=>{reportDetailPage++;reportDetailDraw(r);};
}
function drawFinancialReport(r){
 const s=r.summary,p=r.previous,f=r.filters||{...reportDefaults(r.start),...reportFilter},lab=reportBaseLabels[r.basis];
 const fields=[['','Todas as categorias'],['none','Sem categoria'],...lookup.categories.map(x=>[x.CategoriaId,x.Nome])];
 const subOptions=cat=>[['','Todas as subcategorias'],['none','Sem subcategoria'],...lookup.subcategories.filter(x=>!cat||cat==='none'?cat!=='none':String(x.CategoriaId)===String(cat)).map(x=>[x.SubCategoriaId,(cat?'':(lookup.categories.find(c=>c.CategoriaId===x.CategoriaId)?.Nome||'')+' / ')+x.Nome])];
 $('content').innerHTML=heading('Relatórios financeiros',monthfmt(r.start)+' – '+monthfmt(r.end)+' · '+lab,'<button class="secondary" id="report-print">Imprimir visão</button><button class="secondary" id="report-csv">CSV lançamentos</button><button class="primary" id="report-pdf">↓ Gerar PDF</button>')+
 '<section class="panel report-controls report-filter-panel"><div class="report-presets"><span>Período rápido</span>'+[['month','Mês atual'],['prior','Mês anterior'],['3','3 meses'],['6','6 meses'],['12','12 meses'],['ytd','Ano até hoje'],['year','Ano completo'],['lastyear','Ano anterior']].map(([id,name])=>'<button class="secondary small" data-report-preset="'+id+'">'+name+'</button>').join('')+'</div><form id="report-form"><div class="report-filter-grid"><label>De<input type="month" name="inicio" required value="'+esc(f.inicio)+'"></label><label>Até<input type="month" name="fim" required value="'+esc(f.fim)+'"></label><label>Base'+reportSelect('base','report-base',Object.entries(reportBaseLabels),f.base)+'</label><label>Comparar com'+reportSelect('comparacao','report-comparison',[['previous','Período anterior'],['year','Mesmo intervalo −12 meses']],f.comparacao)+'</label><label>Escopo de contas'+reportSelect('escopo','report-scope',[['all','Todas (inclui inativas)'],['active','Somente ativas'],['dashboard','Ativas do painel']],f.escopo)+'</label><label>Conta'+reportSelect('conta','report-account',[['','Todas no escopo'],...lookup.accounts.map(x=>[x.ContaId,x.NomeConta])],f.conta)+'</label><label>Categoria'+reportSelect('categoria','report-category',fields,f.categoria)+'</label><label>Subcategoria'+reportSelect('subcategoria','report-subcategory',subOptions(f.categoria),f.subcategoria)+'</label><label>Tipo'+reportSelect('tipo','report-type',[['all','Todos'],['1','Receitas'],['2','Despesas'],['3','Transferências']],f.tipo)+'</label><label>Situação'+reportSelect('status','report-status',[['all','Todas'],['effective','Efetivados'],['planned','Programados']],f.status)+'</label><label>Parcelas'+reportSelect('parcelado','report-installment',[['all','Todas'],['yes','Parceladas'],['no','Não parceladas']],f.parcelado)+'</label><label>Descrição<input name="q" maxlength="200" placeholder="Buscar lançamento" value="'+esc(f.q||'')+'"></label></div><div class="report-filter-footer"><span class="muted">'+esc(reportFilterDescription(r))+'</span><div class="actions"><button type="button" class="secondary" id="report-clear">Limpar filtros</button><button class="primary">Aplicar filtros</button></div></div></form></section>'+
 '<div class="report-hero"><div class="report-hero-main"><span>Resultado do período</span><strong class="'+(s.resultado<0?'red-text':'green-text')+'">'+money(s.resultado)+'</strong><small>'+s.count+' lançamentos · '+(s.receitas?'Margem de '+pctFmt(r.analytics.margin):'Sem receitas no intervalo')+'</small>'+reportDiff(s.resultado,p.resultado)+'</div><div class="report-hero-cell income"><span>Receitas</span><strong>'+money(s.receitas)+'</strong><small>'+money(s.receitasEfetivas)+' efetivadas</small>'+reportDiff(s.receitas,p.receitas)+'</div><div class="report-hero-cell expense"><span>Despesas</span><strong>'+money(s.despesas)+'</strong><small>'+money(s.despesasEfetivas)+' efetivadas</small>'+reportDiff(s.despesas,p.despesas,true)+'</div><div class="report-hero-cell"><span>Transferências</span><strong>'+money(s.transferencias)+'</strong><small>'+s.transferCount+' operações · fora do resultado</small></div></div>'+
 (r.analytics.undated?'<div class="notice">'+r.analytics.undated+' lançamento(s) sem data na base escolhida ficaram fora do intervalo.</div>':'')+
 '<div class="report-tabs no-print" role="tablist" aria-label="Visões do relatório">'+reportViews.map(([id,label])=>'<button role="tab" data-report-tab="'+id+'" aria-selected="'+(reportView===id)+'">'+label+'</button>').join('')+'</div>'+
 reportSections('overview',reportOverview(r))+reportSections('categories',reportCategoriesView(r))+reportSections('accounts',reportAccountsView(r))+reportSections('compare',reportCompareView(r))+reportSections('transfers',reportTransfersView(r))+
 reportSections('transactions','<section class="panel"><div class="panel-head"><div><h2>Lançamentos do período</h2><p>'+r.rows.length+' registros lógicos. Transferências pela origem.</p></div><div class="actions"><label>Ordenar por '+reportSelect('order','report-detail-sort',[['period','Período (recente)'],['largest','Maior valor'],['smallest','Menor valor']],reportDetailSort)+'</label><button class="secondary" data-report-export="transactions">Exportar tudo</button></div></div><div id="report-detail"></div></section>');
 $('report-form').onsubmit=e=>{e.preventDefault();const next=Object.fromEntries(new FormData(e.target));if(next.inicio>next.fim){toast('O mês inicial não pode ser posterior ao final.',true);return;}const [iy,im]=next.inicio.split('-').map(Number),[fy,fm]=next.fim.split('-').map(Number);if((fy-iy)*12+fm-im+1>60){toast('Escolha um intervalo de até 60 meses.',true);return;}reportFilter=next;reportDetailPage=1;render();};
 $('report-category').onchange=()=>{$('report-subcategory').innerHTML=subOptions($('report-category').value).map(([id,label])=>'<option value="'+esc(id)+'">'+esc(label)+'</option>').join('');$('report-subcategory').value='';};
 $('report-clear').onclick=()=>{reportFilter={...reportDefaults(r.start),fim:r.end,base:r.basis};reportDetailPage=1;render();};
 document.querySelectorAll('[data-report-preset]').forEach(b=>b.onclick=()=>{const [inicio,fim]=reportPreset(b.dataset.reportPreset);reportFilter={...reportDefaults(inicio),...reportFilter,inicio,fim};reportDetailPage=1;render();});
 document.querySelectorAll('[data-report-tab]').forEach(b=>b.onclick=()=>{reportView=b.dataset.reportTab;document.querySelectorAll('[data-report-tab]').forEach(x=>x.setAttribute('aria-selected',String(x.dataset.reportTab===reportView)));document.querySelectorAll('[data-report-view]').forEach(x=>x.hidden=x.dataset.reportView!==reportView);});
 document.querySelectorAll('[data-compare-kind]').forEach(b=>{b.setAttribute('aria-pressed',String(reportCompareType===b.dataset.compareKind));b.onclick=()=>{reportCompareType=b.dataset.compareKind;$('report-compare-table').innerHTML=reportChangeRows(r);document.querySelectorAll('[data-compare-kind]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.compareKind===reportCompareType)));};});
 document.querySelectorAll('[data-report-account]').forEach(b=>b.onclick=()=>{reportFilter={...reportFilter,conta:b.dataset.reportAccount};reportDetailPage=1;render();});
 $('report-print').onclick=()=>window.print();$('report-csv').onclick=()=>exportFinancialReport(r,'csv','transactions');
 $('report-pdf').onclick=()=>reportPdfDialog('Relatório financeiro',monthfmt(r.start)+' – '+monthfmt(r.end)+' · '+reportFilterDescription(r),'Resumo executivo, gráficos, comparativos, contas, categorias e transferências.',mode=>exportFinancialReport(r,'pdf',mode));
 document.querySelectorAll('[data-report-export]').forEach(b=>b.onclick=()=>exportFinancialReport(r,'csv',b.dataset.reportExport));
 $('report-detail-sort').onchange=()=>{reportDetailSort=$('report-detail-sort').value;reportDetailPage=1;reportDetailDraw(r);};
 reportDetailDraw(r);wireReportCategoryTree(r);
}


function drawRecurrences(data){
 $('content').innerHTML=heading('Recorrências','Regras mensais e anuais vinculadas a lançamentos existentes.','<button class="secondary" id="rec-new">＋ Criar a partir de lançamento</button><button class="secondary" id="rec-new-direct">＋ Novo recorrente</button><button class="primary" id="rec-generate">Gerar competências</button>')+
 '<div class="notice">Geração evita repetições e cria lançamentos com vencimento previsto. O status é automático pela data de pagamento. A ativação automática gera o mês atual e o próximo enquanto o servidor estiver funcionando.</div>'+
 '<section class="panel" style="margin-bottom:18px"><div class="panel-head"><div><h2>Geração automática</h2><p>Desativada por padrão na atualização para proteger dados históricos.</p></div><label class="check"><input id="rec-auto" type="checkbox" '+(data.auto?'checked':'')+'> '+(data.auto?'Ligada':'Desligada')+'</label></div><p class="muted">Próximas competências: '+data.periods.map(x=>esc(monthfmt(x))).join(' e ')+'</p></section>'+
 '<div class="module-grid">'+(data.items.length?data.items.map(r=>'<article class="panel module-card"><div class="panel-head"><h2>'+esc(r.Descricao)+'</h2><span class="pill '+(r.Ativo?'paid':'unpaid')+'">'+(r.Ativo?'Ativa':'Pausada')+'</span></div><div class="count">'+money(cents(r.Valor))+'</div><p class="muted">'+(r.TipoRecorrencia===3?'Mensal':r.TipoRecorrencia===4?'Anual · mês '+r.MesVencimento:'Tipo legado')+' · dia '+r.DiaVencimento+'</p><p class="muted">'+esc(r.NomeConta||'')+(r.Destino?' → '+esc(r.Destino):'')+' · '+esc(r.Categoria||'')+'</p><p class="muted">'+r.Ocorrencias+' competência(s) registradas pela Web</p><div class="inline"><button class="secondary" data-rec-edit="'+r.RecorrenteId+'">Editar regra</button><button class="link-btn" data-rec-toggle="'+r.RecorrenteId+'">'+(r.Ativo?'Pausar':'Reativar')+'</button><button class="link-btn" data-rec-delete="'+r.RecorrenteId+'">Excluir regra</button></div></article>').join(''):'<div class="empty">Nenhuma regra cadastrada. Selecione um lançamento existente para criar uma recorrência.</div>')+'</div>';
 $('rec-new-direct').onclick=()=>transactionDialog(null,{recurring:true});
 $('rec-new').onclick=()=>{navigate('transactions');toast('Selecione um lançamento e clique em Criar recorrência.');};
 $('rec-auto').onchange=async()=>{const auto=$('rec-auto').checked;if(auto&&!confirm('Ativar geração automática do mês atual e do próximo?')){$('rec-auto').checked=false;return;}try{await api('/recurrences/auto','POST',{auto});render();toast(auto?'Geração automática ativada.':'Geração automática desativada.');}catch(e){toast(e.message,true);render();}};
 $('rec-generate').onclick=()=>generateDialog(data.periods);
 document.querySelectorAll('[data-rec-delete]').forEach(x=>x.onclick=()=>ruleDeleteDialog('recurrences',Number(x.dataset.recDelete)));
 document.querySelectorAll('[data-rec-edit]').forEach(x=>x.onclick=()=>recurrenceDialog(null,data.items.find(r=>r.RecorrenteId==x.dataset.recEdit)));
 document.querySelectorAll('[data-rec-toggle]').forEach(x=>x.onclick=async()=>{const r=data.items.find(y=>y.RecorrenteId==x.dataset.recToggle);try{await api('/recurrences/'+r.RecorrenteId,'PATCH',{ativo:!r.Ativo});toast('Regra atualizada.');render();}catch(e){toast(e.message,true);}});
}
async function ruleDeleteDialog(kind,id){
 try{const p=await api('/'+kind+'/'+id+'/delete-preview'),rec=kind==='recurrences';
 modal(rec?'Excluir regra de recorrência':'Excluir orçamento','<div class="wide notice"><strong>'+esc(p.name)+'</strong><p>'+(rec?'A regra deixará de gerar ocorrências. Os lançamentos existentes e suas marcações históricas serão mantidos.':'O limite e seus vínculos cadastrais serão removidos. Receitas, despesas e transferências não serão alteradas.')+' Use Pausar se quiser reativar no futuro. Será criado um backup antes de excluir.</p></div>'+(p.allowed?'<label class="wide">Digite o nome exato para confirmar<input id="rule-delete-confirm" name="confirmation" required autocomplete="off"></label>':'<ul class="wide">'+p.blockers.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>'),async b=>{await api('/'+kind+'/'+id,'DELETE',{fingerprint:p.fingerprint,confirmation:b.confirmation});});
 $('save-modal').textContent='Excluir definitivamente';$('save-modal').className='danger-button';$('save-modal').disabled=true;
 if(p.allowed)$('rule-delete-confirm').oninput=()=>{$('save-modal').disabled=$('rule-delete-confirm').value!==p.name;};else{$('save-modal').classList.add('hidden');$('cancel-modal').textContent='Fechar';}
 }catch(e){toast(e.message,true);}
}
async function recurrenceDialog(origin,rule){
 if(origin&&origin.TipoTransacao===3&&origin.LancamentoVinculadoId&&origin.LancamentoId>origin.LancamentoVinculadoId){try{const pair=rows.find(l=>l.LancamentoId===origin.LancamentoVinculadoId)||await api('/transactions/'+origin.LancamentoVinculadoId);if(pair.TipoTransacao!==3||pair.LancamentoVinculadoId!==origin.LancamentoId)throw Error('Transferência inconsistente.');origin=pair;}catch(e){toast(e.message,true);return;}}
 const r=rule||{};const source=origin||{};if(origin&&(origin.Parcelado||origin.Recorrente)){toast('Selecione um lançamento simples ainda não recorrente.',true);return;}
 const due=Number(String(source.DataPagamento||'').slice(8,10))||1;
 modal(rule?'Editar regra de recorrência':'Criar recorrência',
 '<div class="wide notice">'+(rule?'Alterações aplicadas somente a gerações futuras. Nenhum lançamento já criado será reescrito.':'O lançamento selecionado será a origem. O sistema não repetirá sua competência: '+esc(competency(source))+'.')+'</div>'+
 '<label class="wide">Descrição<input name="descricao" required maxlength="200" value="'+esc(r.Descricao||source.Descricao||'')+'"></label><label>Valor por ocorrência (R$)<input name="valor" required inputmode="decimal" value="'+Number(r.Valor??source.Valor??0).toFixed(2).replace('.',',')+'"></label>'+
 '<label>Periodicidade<select name="frequencia" id="rec-frequency"><option value="3">Mensal</option><option value="4">Anual</option></select></label><label>Dia de pagamento previsto<input type="number" min="1" max="31" name="dia" value="'+esc(r.DiaVencimento||due)+'" required></label><label id="rec-month-label">Mês (anual)<select name="mes" id="rec-month">'+Array.from({length:12},(_,i)=>'<option value="'+(i+1)+'">'+new Date(2026,i,1).toLocaleDateString('pt-BR',{month:'long'})+'</option>').join('')+'</select></label><label class="check"><input name="ativo" type="checkbox" '+(r.Ativo===0?'':'checked')+'> Regra ativa</label>',
 async(b,form)=>{b.valor=b.valor.replace(',','.');b.ativo=form.ativo.checked;if(rule)await api('/recurrences/'+rule.RecorrenteId,'PUT',b);else await api('/recurrences','POST',{...b,origem:origin.LancamentoId});selected.clear();});
 $('rec-frequency').value=rule?.TipoRecorrencia===4?'4':'3';$('rec-month').value=r.MesVencimento||source.Mes||Number(dateNow().slice(5,7));const mode=()=>$('rec-month-label').classList.toggle('hidden',$('rec-frequency').value!=='4');$('rec-frequency').onchange=mode;mode();
}
function generateDialog(periods){
 modal('Gerar recorrências','<div class="wide notice">Gera as regras ativas nas competências selecionadas. Lançamentos que já existem são preservados; conflitos são informados.</div><label>Primeira competência<input name="period1" type="month" required value="'+esc(periods[0])+'"></label><label>Segunda competência (opcional)<input name="period2" type="month" value="'+esc(periods[1])+'"></label>',
 async(b)=>{const r=await api('/recurrences/generate','POST',{periods:[b.period1,b.period2].filter(Boolean)});alert('Geradas: '+r.generated+' ocorrência(s), '+r.entries+' linha(s).\nJá existentes: '+r.existing+'\nIgnoradas: '+r.skipped+(r.warnings.length?'\n\n'+r.warnings.join('\n'):''));});$('save-modal').textContent='Gerar';
}


// Obras: visualizações calculadas pelo servidor na mesma base contábil.
let workSelected='',workTab='summary',workQuery='',workStatus='all',workWorkerFilter='',workMaterialFilter='';
let workData=null;
const workTabs=[['summary','Visão geral'],['expenses','Lançamentos'],['labor','Mão de obra'],['materials','Materiais'],['local','Avulsos'],['report','Relatório']];
const workKinds={labor:'Mão de obra',material:'Material',pending:'A classificar'};
const workUrl=(d,suffix='')=>'/works/'+d.project.ObraId+suffix;
const workPeriod=p=>p?p.slice(5)+'/'+p.slice(0,4):'—';
const workName=(d,id,type)=>type==='worker'?d.workers.find(x=>x.ObraPedreiroId===id)?.Nome:d.categories.find(x=>x.ObraCategoriaMaterialId===id)?.Nome;
const workState=x=>x.ignored?'Ignorado':x.ambiguous?'Atribuição pendente':x.conflict?'Vínculo conflitante':!x.included?'A classificar':x.paid?'Efetivado':'Programado';
const workValue=v=>Number(v||0).toFixed(2).replace('.',',');
const wkMoney=v=>money(v||0);
function drawWorks(r){
 workData=r;const d=r.detail;
 if(!d){workSelected='';$('content').innerHTML=heading('Obras','Planejamento, custos e acompanhamento de reformas e construções.','<button class="primary" id="work-new">+ Nova obra</button>')+'<section class="panel"><div class="empty">Nenhuma obra cadastrada. Crie uma obra para acompanhar orçamento, despesas e responsáveis.</div></section>';$('work-new').onclick=()=>workProjectDialog();return;}
 const p=d.project,s=d.summary;workSelected=String(p.ObraId);
 $('content').innerHTML=heading('Obras','Acompanhamento de custos por competência contábil.','<button class="primary" id="work-new">+ Nova obra</button>')+
 '<section class="panel work-project"><div class="work-head"><label>Obra<select id="work-select">'+opts(r.projects,'ObraId','Nome',p.ObraId,'Selecione uma obra')+'</select></label><div class="work-project-meta"><span class="work-state '+(p.Ativa?'on':'off')+'">'+(p.Ativa?'● Em andamento':'Encerrada')+'</span><span>'+datefmt(p.DataInicio)+' — '+(p.DataFim?datefmt(p.DataFim):'Em andamento')+'</span></div><div class="actions"><button class="secondary" id="work-edit">Editar</button><button class="secondary" id="work-close">'+(p.Ativa?'Encerrar':'Reabrir')+'</button>'+(!p.Ativa?'<button class="danger" id="work-delete">Excluir obra</button>':'')+'</div></div>'+(p.Observacao?'<p class="muted work-note">'+esc(p.Observacao)+'</p>':'')+
 '<div class="work-kpis">'+workKpi('Orçamento total',s.budget,'Mão de obra + materiais','')+workKpi('Efetivado',s.paid,'Custos com pagamento até hoje','')+workKpi('Programado',s.planned,'Vencimentos futuros','work-planned')+workKpi('Comprometido',s.total,'Efetivado + programado','')+workKpi('Saldo do orçamento',s.remaining,s.remaining<0?'Acima do orçamento':'Após custos comprometidos',s.remaining<0?'work-negative':'work-positive')+'</div></section>'+
 (s.pendingCount?'<div class="notice work-alert"><span>'+s.pendingCount+' lançamento(s) precisam de classificação ou atribuição: <b>'+wkMoney(s.pending)+'</b>. Ainda não entram no orçamento comprometido.</span><button class="secondary" id="work-pending">Revisar</button></div>':'')+
 '<div class="inv-tabs work-tabs no-print">'+workTabs.map(([id,label])=>'<button class="inv-tab '+(workTab===id?'active':'')+'" data-work-tab="'+id+'">'+label+'</button>').join('')+'</div><div id="work-body"></div>';
 $('work-new').onclick=()=>workProjectDialog();
 $('work-select').onchange=()=>{if(!$('work-select').value)return;workSelected=$('work-select').value;workQuery='';workStatus='all';workWorkerFilter='';workMaterialFilter='';render();};
 $('work-edit').onclick=()=>workProjectDialog(p);
 $('work-close').onclick=()=>workCloseDialog(d);
 if($('work-delete')&&!p.Ativa)$('work-delete').onclick=()=>workDeleteDialog(d);
 if(s.pendingCount)$('work-pending').onclick=()=>{workTab=d.items.some(x=>x.source==='ledger'&&!x.ignored&&(x.kind==='pending'||x.ambiguous))?'expenses':'local';workStatus='pending';workQuery='';workWorkerFilter='';workMaterialFilter='';drawWorks(r);};
 document.querySelectorAll('[data-work-tab]').forEach(el=>el.onclick=()=>{workTab=el.dataset.workTab;workQuery='';workStatus='all';workWorkerFilter='';workMaterialFilter='';drawWorks(r);});
 if(workTab==='expenses')drawWorkExpenses(d);
 else if(workTab==='labor'||workTab==='materials')drawWorkRegistry(d,workTab);
 else if(workTab==='local')drawWorkLocals(d);
 else if(workTab==='report')drawWorkReport(d);
 else $('work-body').innerHTML=workOverview(d);
}
function workKpi(title,value,foot,style){return '<div class="work-metric '+style+'"><span>'+esc(title)+'</span><strong>'+wkMoney(value)+'</strong><small>'+esc(foot)+'</small></div>';}
function workBudget(label,s,c){
 const scale=Math.max(s.budget,s.total,1);
 return '<div class="work-budget"><div class="work-budget-head"><b>'+label+'</b><strong>'+wkMoney(s.total)+' <small>/ '+wkMoney(s.budget)+'</small></strong></div><div class="work-budget-track"><div class="work-budget-fill" style="width:'+100*s.paid/scale+'%;background:'+c+'"></div><div class="work-budget-plan" style="width:'+100*s.planned/scale+'%"></div>'+(s.budget?'<i style="left:'+Math.min(99.5,100*s.budget/scale)+'%"></i>':'')+'</div><div class="work-budget-foot"><span>Efetivado '+wkMoney(s.paid)+'</span><span>Programado '+wkMoney(s.planned)+'</span><b class="'+(s.budget-s.total<0?'red-text':'green-text')+'">Saldo '+wkMoney(s.budget-s.total)+'</b></div></div>';
}
function workBreakdown(rows,label){
 const max=Math.max(1,...rows.map(r=>r.total));
 return '<div class="work-rank">'+(rows.filter(r=>r.total>0).length?rows.filter(r=>r.total>0).sort((a,b)=>b.total-a.total).map(x=>'<div class="work-rank-row"><div><span>'+esc(x.name)+'</span><strong>'+wkMoney(x.total)+'</strong></div><div class="work-budget-track"><div class="work-budget-fill" style="width:'+100*x.paid/max+'%"></div><div class="work-budget-plan" style="width:'+100*x.planned/max+'%"></div></div></div>').join(''):'<div class="empty">Sem '+label+' contabilizados.</div>')+'</div>';
}
function workOverview(d){
 const s=d.summary, max=Math.max(1,...d.monthly.map(m=>m.total)),l=s.labor.total,m=s.material.total,t=s.total,share=t?l/t*100:0;
 return '<div class="work-overview"><section class="panel"><div class="panel-head"><div><h2>Execução do orçamento</h2><p>Custos classificados e saldo projetado</p></div></div>'+workBudget('Mão de obra',s.labor,'var(--work-labor)')+workBudget('Materiais',s.material,'var(--work-material)')+'<div class="work-legend"><span><i class="work-labor"></i>Mão de obra</span><span><i class="work-material"></i>Materiais</span><span><i class="work-budget-plan"></i>Programado</span><span>│ Limite do orçamento</span></div></section>'+
 '<section class="panel"><h2>Composição dos custos</h2><div class="work-donut-row"><div class="work-donut" style="background:'+(t?'conic-gradient(var(--work-labor) 0 '+share+'%,var(--work-material) '+share+'% 100%)':'var(--track)')+'"><div><small>Comprometido</small><strong>'+wkMoney(t)+'</strong></div></div><div class="work-donut-labels"><div><i class="work-labor"></i><span>Mão de obra<small>'+pctFmt(share)+'</small></span><b>'+wkMoney(l)+'</b></div><div><i class="work-material"></i><span>Materiais<small>'+pctFmt(t?100-share:0)+'</small></span><b>'+wkMoney(m)+'</b></div></div></div><p class="muted">Avulsos incluídos: '+wkMoney(s.local)+' · Mão de obra sem responsável: '+wkMoney(s.unassigned)+'</p></section></div>'+
 '<section class="panel"><div class="panel-head"><div><h2>Evolução mensal da obra</h2><p>Competência contábil · inclui parcelas futuras vinculadas</p></div></div><div class="work-legend"><span><i class="work-labor"></i>Mão de obra</span><span><i class="work-material"></i>Material</span></div>'+
 (d.monthly.length?'<div class="work-month-scroll"><div class="work-month-grid" style="--work-months:'+d.monthly.length+'">'+d.monthly.map(x=>'<div class="work-month" title="'+esc(workPeriod(x.period)+' · Efetivado: '+wkMoney(x.paid)+' · Programado: '+wkMoney(x.planned))+'"><span>'+wkMoney(x.total)+'</span><div class="work-month-area"><div class="work-stack"><i class="work-material" style="height:'+100*x.material/max+'%"></i><i class="work-labor" style="height:'+100*x.labor/max+'%"></i></div></div><small>'+workPeriod(x.period)+'</small></div>').join('')+'</div></div>':'<div class="empty">Sem despesas classificadas.</div>')+'</section>'+
 '<div class="work-overview"><section class="panel"><h2>Custos por responsável</h2>'+workBreakdown(d.workerTotals,'serviços')+'</section><section class="panel"><h2>Custos por material</h2>'+workBreakdown(d.materialTotals,'materiais')+'</section></div>';
}
function workProjectDialog(p={}){
 modal(p.ObraId?'Editar obra':'Nova obra','<label class="wide">Nome<input name="name" maxlength="200" required value="'+esc(p.Nome||'')+'"></label><label>Início<input type="date" required name="start" value="'+esc(String(p.DataInicio||dateNow()).slice(0,10))+'"></label><label>Encerramento<input type="date" name="end" id="work-end" value="'+esc(String(p.DataFim||'').slice(0,10))+'"></label><label>Orçamento de mão de obra (R$)<input name="laborBudget" inputmode="decimal" required value="'+workValue(p.OrcamentoMaoDeObra)+'"></label><label>Orçamento de materiais (R$)<input name="materialBudget" inputmode="decimal" required value="'+workValue(p.OrcamentoMaterial)+'"></label><label class="check wide"><input name="active" id="work-active" type="checkbox" '+(p.Ativa===0?'':'checked')+'> Obra em andamento</label><label class="wide">Observações<textarea maxlength="2000" name="notes">'+esc(p.Observacao||'')+'</textarea></label><p class="muted wide">O período determina as despesas de Habitação e Compras sugeridas por competência. Parcelas posteriores continuam vinculadas à obra de origem.</p>',async(b,f)=>{b.active=f.active.checked;b.end=b.active?null:b.end;b.laborBudget=b.laborBudget.replace(',','.');b.materialBudget=b.materialBudget.replace(',','.');const res=await api('/works'+(p.ObraId?'/'+p.ObraId:''),p.ObraId?'PUT':'POST',b);workSelected=String(res.id);workTab='summary';});
 const sync=()=>{$('work-end').disabled=$('work-active').checked;$('work-end').required=!$('work-active').checked;};$('work-active').onchange=sync;sync();
}
function workCloseDialog(d){
 const p=d.project;modal(p.Ativa?'Encerrar obra':'Reabrir obra',p.Ativa?'<label class="wide">Data de encerramento<input type="date" name="end" required value="'+dateNow()+'"></label><p class="muted wide">Parcelas da obra que vencem depois desta data continuam no relatório.</p>':'<p class="notice wide">Reabrir esta obra estende a seleção automática de lançamentos a partir do início, sem data de encerramento.</p>',async b=>{await api(workUrl(d),'PUT',{name:p.Nome,start:String(p.DataInicio).slice(0,10),end:p.Ativa?b.end:null,active:!p.Ativa,laborBudget:Number(p.OrcamentoMaoDeObra).toFixed(2),materialBudget:Number(p.OrcamentoMaterial).toFixed(2),notes:p.Observacao||''});});
}
function workDeleteDialog(d){modal('Excluir obra','<p class="notice wide">Será criado um backup. Serão excluídos os cadastros, atribuições e avulsos desta obra. Os lançamentos financeiros permanecerão intactos e poderão aparecer como sugestões de outras obras. Digite o nome exato da obra para confirmar.</p><label class="wide">Nome da obra: '+esc(d.project.Nome)+'<input name="confirmName" required></label>',async b=>{await api(workUrl(d),'DELETE',b);workSelected='';workTab='summary';});}
function workExpenseDialog(d,g,action,item){
 const ref=g.ref,title=action==='material'?'Classificar material':action==='worker'?'Atribuir responsável':action==='assign'?'Vincular à obra':action==='release'?'Restaurar vínculo automático':action==='ignore'?'Ignorar despesa':'Reincluir despesa';
 const label='<p class="notice wide">'+esc(item?.description||g.items[0].description)+' · '+wkMoney(item?.value??g.value)+(item?' · '+workPeriod(item.period):' · '+g.items.length+' lançamento(s)')+'</p>';
 let html=label, payload={ref,action};
 if(item)payload.entryId=item.id;
 if(action==='material'){
  if(!d.categories.length){toast('Cadastre uma categoria na aba Materiais.',true);return;}
  html+='<label class="wide">Categoria de material<select name="materialId">'+opts(d.categories,'ObraCategoriaMaterialId','Nome',g.items[0].materialId,'Sem categoria de material')+'</select></label><p class="muted wide">Aplica-se a todas as parcelas. Uma parcela com funcionário atribuído é contabilizada apenas como mão de obra.</p>';
 }else if(action==='worker'){
  if(!d.workers.length){toast('Cadastre um responsável na aba Mão de obra.',true);return;}
  html+='<label class="wide">Responsável<select name="workerId">'+opts(d.workers,'ObraPedreiroId','Nome',item?.workerId??g.items[0].workerId,'Sem responsável')+'</select></label>';
 }else if(action==='assign'){
  html+='<p class="muted wide">Vincula todas as parcelas a '+esc(d.project.Nome)+'. Não modifica os lançamentos financeiros.</p>';payload.expectedOwner=g.owner;
 }else if(action==='release'){
  html+='<p class="muted wide">Desfaz a escolha manual. As regras automáticas e os vínculos legados voltam a determinar a obra correspondente.</p>';
 }else{payload.action='ignore';payload.ignored=action==='ignore';html+='<p class="muted wide">'+(payload.ignored?'Retira o gasto apenas dos cálculos da obra. O lançamento financeiro não será excluído.':'Volta a considerar o gasto nos cálculos desta obra.')+'</p>';}
 modal(title,html,async b=>{await api(workUrl(d,'/expenses'),'PUT',{...payload,...b});});
}
function workLinkDialog(d){
 let results=[];
 modal('Vincular despesa financeira','<p class="muted wide">Pesquise despesas existentes em qualquer categoria ou período. Uma compra parcelada será vinculada por inteiro; a transferência para outra obra precisa ser confirmada.</p><label class="wide">Descrição, categoria, conta ou ID<input id="work-find" placeholder="Digite ao menos 2 caracteres"></label><button type="button" class="secondary wide" id="work-search">Pesquisar</button><label class="wide">Resultado<select name="ref" id="work-result" required><option value="">Pesquisar primeiro</option></select></label><div id="work-search-info" class="muted wide"></div>',async b=>{
  const g=results.find(x=>x.ref===b.ref);if(!g)throw Error('Selecione um resultado.');
  if(g.owner&&g.owner!==d.project.ObraId&&!confirm('Transferir o gasto da obra "'+g.ownerName+'" para "'+d.project.Nome+'"? As atribuições históricas da outra obra serão preservadas, mas não entrarão em seus totais.'))throw Error('Transferência cancelada.');
  await api(workUrl(d,'/expenses'),'PUT',{ref:g.ref,action:'assign',expectedOwner:g.owner});
 });
 $('work-search').onclick=async()=>{try{const q=$('work-find').value.trim();if(q.length<2)throw Error('Digite ao menos 2 caracteres.');results=await api('/works/search?q='+encodeURIComponent(q));$('work-result').innerHTML=opts(results.map(g=>({...g,label:g.description+' · '+workPeriod(g.anchor)+' · '+wkMoney(g.value)+' · '+g.count+' lançamento(s)'+(g.ownerName?' · '+g.ownerName:'')})),'ref','label','','Selecione o lançamento');$('work-search-info').textContent=results.length?results.length+' resultado(s), até 100 por busca.':'Nenhum resultado.';}catch(e){$('work-search-info').textContent=e.message;}};
}
function drawWorkExpenses(d){
 const subcats=[...new Set(d.groups.flatMap(g=>g.items.map(x=>x.subcategory||'Sem subcategoria')))].sort((a,b)=>a.localeCompare(b));
 $('work-body').innerHTML='<section class="panel"><div class="panel-head"><div><h2>Despesas vinculadas</h2><p>Despesas e parcelas existentes, sem duplicar lançamentos.</p></div><button class="primary" id="work-link">+ Vincular despesa</button></div><div class="work-filters no-print"><label>Pesquisar<input id="work-query" value="'+esc(workQuery)+'" placeholder="Descrição, conta, subcategoria…"></label><label>Situação<select id="work-status">'+opts([{id:'all',name:'Todas'},{id:'pending',name:'A classificar / atribuir'},{id:'labor',name:'Mão de obra'},{id:'material',name:'Material'},{id:'paid',name:'Efetivadas'},{id:'planned',name:'Programadas'},{id:'ignored',name:'Ignoradas'}],'id','name',workStatus,'Todas')+'</select></label><label>Subcategoria<select id="work-subfilter">'+opts(subcats.map(name=>({name})),'name','name','','Todas')+'</select></label><label>Responsável<select id="work-filter-worker">'+opts(d.workers,'ObraPedreiroId','Nome',workWorkerFilter,'Todos')+'<option value="none" '+(workWorkerFilter==='none'?'selected':'')+'>Sem responsável</option></select></label><label>Categoria de material<select id="work-filter-material">'+opts(d.categories,'ObraCategoriaMaterialId','Nome',workMaterialFilter,'Todas')+'<option value="none" '+(workMaterialFilter==='none'?'selected':'')+'>Sem categoria de material</option></select></label></div><div id="work-groups"></div></section>';
 $('work-link').onclick=()=>workLinkDialog(d);
 const redraw=()=>{workQuery=$('work-query').value;workStatus=$('work-status').value||'all';workWorkerFilter=$('work-filter-worker').value;workMaterialFilter=$('work-filter-material').value;drawWorkGroups(d,$('work-subfilter').value);};
 $('work-query').oninput=redraw;$('work-status').onchange=redraw;$('work-subfilter').onchange=redraw;$('work-filter-worker').onchange=redraw;$('work-filter-material').onchange=redraw;drawWorkGroups(d,'');
}
function drawWorkGroups(d,sub){
 const normalize=s=>String(s??'').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
 const q=normalize(workQuery),status=workStatus;
 const matches=x=>(!q||[x.description,x.account,x.subcategory,x.category].some(v=>normalize(v).includes(q)))&&(!sub||(x.subcategory||'Sem subcategoria')===sub)&&(!workWorkerFilter||(workWorkerFilter==='none'?!x.workerId:String(x.workerId)===workWorkerFilter))&&(!workMaterialFilter||(workMaterialFilter==='none'?!x.materialId:String(x.materialId)===workMaterialFilter))&&(status==='all'||(status==='pending'?!x.ignored&&(x.ambiguous||x.kind==='pending'):status==='ignored'?x.ignored:status==='paid'?x.included&&x.paid:status==='planned'?x.included&&!x.paid:x.kind===status&&!x.ignored));
 const groups=d.groups.map((g,i)=>({g,i})).filter(({g})=>g.items.some(matches));
 const command=(i,action,label,item='')=>'<button class="secondary" data-work-action="'+action+'" data-work-group="'+i+'"'+(item?' data-work-entry="'+item+'"':'')+'>'+label+'</button>';
 $('work-groups').innerHTML='<p class="muted">'+groups.length+' grupo(s) / lançamento(s) · Expanda para ver todas as parcelas de cada grupo encontrado e a distribuição individual.</p>'+ (groups.length?groups.map(({g,i})=>{
  const first=g.items[0],count=g.items.filter(x=>x.included).length;
  const status=g.ambiguous?'Atribuição pendente':g.items.every(x=>x.ignored)?'Ignorado':g.items.some(x=>!x.included)?'Revisar':g.items.every(x=>x.kind==='labor')?'Mão de obra':g.items.every(x=>x.kind==='material')?'Material':'Misto';
  return '<details class="work-group"'+(g.items.length===1||workStatus==='pending'?' open':'')+'><summary><div class="work-group-name"><strong>'+esc(first.description)+'</strong><small>'+esc((first.category||'')+' / '+(first.subcategory||'Sem subcategoria'))+' · '+workPeriod(g.anchor)+' · '+g.items.length+' lançamento(s)</small></div><span class="work-group-status '+(status==='Revisar'||g.ambiguous?'review':'')+'">'+status+'</span><div class="work-group-amount"><strong>'+wkMoney(g.value)+'</strong><small>'+count+'/'+g.items.length+' considerados</small></div></summary><div class="work-group-inner"><div class="actions work-group-actions">'+(g.ambiguous?command(i,'assign','Vincular a esta obra'):command(i,'material','Categoria de material')+command(i,'worker','Responsável (todos)')+command(i,g.items.every(x=>x.ignored)?'include':'ignore',g.items.every(x=>x.ignored)?'Reincluir todos':'Ignorar todos')+(g.items.some(x=>x.ignored)&&!g.items.every(x=>x.ignored)?command(i,'include','Reincluir todos'):'')+(g.explicit?command(i,'release','Desfazer vínculo manual'):command(i,'assign','Fixar vínculo à obra')))+
  '</div><div class="table-wrap"><table class="work-table"><thead><tr><th>Competência</th><th>Parcela</th><th>Pagamento</th><th>Conta</th><th>Classificação</th><th>Responsável / Material</th><th>Situação</th><th class="num">Valor</th><th>Ações</th></tr></thead><tbody>'+g.items.map(x=>'<tr class="'+(!x.included?'work-excluded':'')+'"><td>'+workPeriod(x.period)+'</td><td>'+(x.parcel?x.parcel+'/'+x.parcels:'—')+'</td><td>'+datefmt(x.date)+'</td><td>'+esc(x.account||'—')+'</td><td>'+esc(workKinds[x.kind])+'</td><td>'+esc(workName(d,x.workerId,'worker')||workName(d,x.materialId,'material')||'—')+'</td><td>'+workState(x)+'</td><td class="num">'+wkMoney(x.value)+'</td><td>'+(!g.ambiguous?command(i,'worker','Responsável',x.id)+command(i,x.ignored?'include':'ignore',x.ignored?'Reincluir':'Ignorar',x.id):'—')+'</td></tr>').join('')+'</tbody></table></div></div></details>';
 }).join(''):'<div class="empty">Nenhuma despesa encontrada neste filtro. Use Vincular despesa para buscar outros lançamentos.</div>');
 document.querySelectorAll('[data-work-action]').forEach(el=>el.onclick=()=>{const g=d.groups[Number(el.dataset.workGroup)];if(g)workExpenseDialog(d,g,el.dataset.workAction,g.items.find(x=>x.id===Number(el.dataset.workEntry)));});
}
function drawWorkRegistry(d,tab){
 const isWorker=tab==='labor',list=isWorker?d.workerTotals:d.materialTotals,records=isWorker?d.workers:d.categories,table=isWorker?'workers':'categories',key=isWorker?'ObraPedreiroId':'ObraCategoriaMaterialId';
 $('work-body').innerHTML='<section class="panel"><div class="panel-head"><div><h2>'+(isWorker?'Funcionários e prestadores':'Categorias de material')+'</h2><p>'+(isWorker?'Distribuição dos custos de mão de obra por responsável.':'Classificação detalhada dos materiais da obra.')+'</p></div><button class="primary" id="work-reg-new">+ '+(isWorker?'Cadastrar responsável':'Nova categoria')+'</button></div><div class="table-wrap"><table class="work-table"><thead><tr><th>Nome</th>'+(isWorker?'<th>Função</th>':'')+'<th class="num">Efetivado</th><th class="num">Programado</th><th class="num">Total</th><th>Ações</th></tr></thead><tbody>'+list.map(x=>'<tr><td><b>'+esc(x.name)+'</b></td>'+(isWorker?'<td>'+esc(x.function||'—')+'</td>':'')+'<td class="num">'+wkMoney(x.paid)+'</td><td class="num">'+wkMoney(x.planned)+'</td><td class="num">'+wkMoney(x.total)+'</td><td>'+(x.id?'<button class="secondary" data-work-reg-edit="'+x.id+'">Editar</button> <button class="danger" data-work-reg-delete="'+x.id+'">Excluir</button>':'—')+'</td></tr>').join('')+'</tbody></table></div><p class="muted">Atribua despesas e parcelas na aba Lançamentos. '+(isWorker?'Pagamentos diretos podem ser registrados em Avulsos.':'Os materiais sem subcategoria específica podem ser classificados manualmente.')+'</p></section><section class="panel"><h2>Distribuição de custos</h2>'+workBreakdown(list,isWorker?'serviços':'materiais')+'</section>';
 $('work-reg-new').onclick=()=>workRegistryDialog(d,table);
 document.querySelectorAll('[data-work-reg-edit]').forEach(el=>el.onclick=()=>workRegistryDialog(d,table,records.find(x=>x[key]===Number(el.dataset.workRegEdit))));
 document.querySelectorAll('[data-work-reg-delete]').forEach(el=>el.onclick=async()=>{if(!confirm('Excluir este cadastro? Cadastros com vínculos não podem ser excluídos.'))return;try{await api(workUrl(d,'/'+table+'/'+el.dataset.workRegDelete),'DELETE');toast('Cadastro removido.');render();}catch(e){toast(e.message,true);}});
}
function workRegistryDialog(d,type,r={}){
 const worker=type==='workers',id=r[worker?'ObraPedreiroId':'ObraCategoriaMaterialId'];
 modal(worker?(id?'Editar responsável':'Novo responsável'):(id?'Editar categoria de material':'Nova categoria de material'),'<label class="wide">Nome<input required name="name" maxlength="200" value="'+esc(r.Nome||'')+'"></label>'+(worker?'<label class="wide">Função<input name="function" maxlength="120" placeholder="Ex.: Pedreiro" value="'+esc(r.Funcao||'')+'"></label>':''),async b=>{await api(workUrl(d,'/'+type+(id?'/'+id:'')),id?'PUT':'POST',b);});
}
function drawWorkLocals(d){
 const items=d.items.filter(x=>x.source!=='ledger');
 $('work-body').innerHTML='<section class="panel"><div class="panel-head"><div><h2>Despesas avulsas</h2><p>Registros exclusivos da obra, sem efeito no saldo das contas.</p></div><div class="actions"><button class="primary" id="work-local-new">+ Avulso</button><button class="secondary" id="work-worker-new">+ Pagamento direto</button></div></div><div class="notice">Se a despesa já existe em Lançamentos, vincule-a à obra em vez de criar um avulso.</div><div class="table-wrap"><table class="work-table"><thead><tr><th>Data</th><th>Descrição</th><th>Classificação</th><th>Responsável / Material</th><th>Situação</th><th class="num">Valor</th><th>Ações</th></tr></thead><tbody>'+items.map((x,i)=>'<tr class="'+(!x.included?'work-excluded':'')+'"><td>'+datefmt(x.date)+'</td><td>'+esc(x.description)+'</td><td>'+esc(x.subcategory||workKinds[x.kind])+'</td><td>'+esc(workName(d,x.workerId,'worker')||workName(d,x.materialId,'material')||'—')+'</td><td>'+workState(x)+'</td><td class="num">'+wkMoney(x.value)+'</td><td><button class="secondary" data-work-local-edit="'+i+'">Editar</button> <button class="danger" data-work-local-delete="'+i+'">Excluir</button></td></tr>').join('')+'</tbody></table></div>'+(!items.length?'<div class="empty">Nenhum avulso cadastrado.</div>':'')+'</section>';
 $('work-local-new').onclick=()=>workLocalDialog(d,'local');$('work-worker-new').onclick=()=>workLocalDialog(d,'worker');
 document.querySelectorAll('[data-work-local-edit]').forEach(el=>el.onclick=()=>{const x=items[Number(el.dataset.workLocalEdit)];if(x)workLocalDialog(d,x.source,x);});
 document.querySelectorAll('[data-work-local-delete]').forEach(el=>el.onclick=async()=>{const x=items[Number(el.dataset.workLocalDelete)];if(!x||!confirm('Excluir apenas este avulso da obra?'))return;try{await api(workUrl(d,'/'+x.source+'/'+x.id),'DELETE');toast('Avulso excluído.');render();}catch(e){toast(e.message,true);}});
}
function workLocalDialog(d,type,x={}){
 const worker=type==='worker';
 if(worker&&!d.workers.length){toast('Cadastre um responsável na aba Mão de obra.',true);return;}
 const subcats=lookup.subcategories.map(s=>({...s,label:(lookup.categories.find(c=>c.CategoriaId===s.CategoriaId)?.Nome||'')+' / '+s.Nome})).sort((a,b)=>a.label.localeCompare(b.label));
 modal(x.id?'Editar avulso':worker?'Pagamento direto a responsável':'Novo avulso','<p class="notice wide">Este registro só afeta os custos da obra; não altera o saldo financeiro.</p><label class="wide">Descrição<input name="description" required maxlength="500" value="'+esc(x.description||'')+'"></label><label>Data<input name="date" required type="date" value="'+esc(x.date||dateNow())+'"></label><label>Valor (R$)<input name="value" inputmode="decimal" required value="'+(x.id?workValue(x.value/100):'')+'"></label>'+
 (worker?'<label class="wide">Responsável<select required name="workerId">'+opts(d.workers,'ObraPedreiroId','Nome',x.workerId)+'</select></label>':'<label class="wide">Subcategoria financeira<select required name="subcategoryId">'+opts(subcats,'SubCategoriaId','label',x.subcategoryId)+'</select></label><label class="wide">Categoria de material (opcional)<select name="materialId">'+opts(d.categories,'ObraCategoriaMaterialId','Nome',x.materialId,'Automática pela subcategoria')+'</select></label>')+'<label class="check wide"><input type="checkbox" name="ignored" '+(x.ignored?'checked':'')+'> Ignorar nos custos da obra</label>',async(b,f)=>{b.value=b.value.replace(',','.');b.ignored=f.ignored.checked;await api(workUrl(d,'/'+type+(x.id?'/'+x.id:'')),x.id?'PUT':'POST',b);});
}
function drawWorkReport(d){
 const s=d.summary,p=d.project;
 const rows=d.items.map(x=>'<tr class="'+(!x.included?'work-excluded':'')+'"><td>'+workPeriod(x.period)+'</td><td>'+datefmt(x.date)+'</td><td>'+esc(x.description)+(x.parcel?' ('+x.parcel+'/'+x.parcels+')':'')+'</td><td>'+esc(workKinds[x.kind])+'</td><td>'+esc(workName(d,x.workerId,'worker')||workName(d,x.materialId,'material')||'—')+'</td><td>'+esc(x.source==='ledger'?(x.account||'Financeiro'):'Avulso')+'</td><td>'+workState(x)+'</td><td class="num">'+wkMoney(x.value)+'</td><td class="num">'+wkMoney(x.included?x.value:0)+'</td></tr>').join('');
 $('work-body').innerHTML='<section class="panel work-report"><div class="panel-head"><div><h2>Relatório da obra · '+esc(p.Nome)+'</h2><p>Valores por competência contábil, gerado em '+datefmt(dateNow())+'</p></div><div class="actions no-print"><button class="secondary" id="work-csv">Exportar CSV</button><button class="primary" id="work-print">Imprimir visão</button><button class="primary" id="work-pdf">Gerar PDF</button></div></div><p>Período: '+datefmt(p.DataInicio)+' até '+(p.DataFim?datefmt(p.DataFim):'em andamento')+' · Orçamento '+wkMoney(s.budget)+' · saldo '+wkMoney(s.remaining)+'</p><div class="table-wrap"><table class="work-table"><thead><tr><th>Grupo</th><th class="num">Orçamento</th><th class="num">Efetivado</th><th class="num">Programado</th><th class="num">Comprometido</th></tr></thead><tbody><tr><td>Mão de obra</td><td class="num">'+wkMoney(s.labor.budget)+'</td><td class="num">'+wkMoney(s.labor.paid)+'</td><td class="num">'+wkMoney(s.labor.planned)+'</td><td class="num">'+wkMoney(s.labor.total)+'</td></tr><tr><td>Materiais</td><td class="num">'+wkMoney(s.material.budget)+'</td><td class="num">'+wkMoney(s.material.paid)+'</td><td class="num">'+wkMoney(s.material.planned)+'</td><td class="num">'+wkMoney(s.material.total)+'</td></tr><tr class="work-report-total"><td>TOTAL</td><td class="num">'+wkMoney(s.budget)+'</td><td class="num">'+wkMoney(s.paid)+'</td><td class="num">'+wkMoney(s.planned)+'</td><td class="num">'+wkMoney(s.total)+'</td></tr></tbody></table></div><p class="muted">Pendentes: '+wkMoney(s.pending)+' · Ignorados: '+wkMoney(s.ignored)+' · Avulsos incluídos: '+wkMoney(s.local)+'</p></section>'+workOverview(d)+'<section class="panel work-report"><h2>Detalhamento das despesas</h2><div class="table-wrap"><table class="work-table"><thead><tr><th>Competência</th><th>Pagamento</th><th>Descrição</th><th>Grupo</th><th>Responsável / Material</th><th>Origem</th><th>Situação</th><th class="num">Valor registrado</th><th class="num">Considerado</th></tr></thead><tbody>'+rows+'<tr class="work-report-total"><td colspan="8">Total considerado</td><td class="num">'+wkMoney(s.total)+'</td></tr></tbody></table></div></section>';
 $('work-print').onclick=()=>window.print();
 $('work-pdf').onclick=()=>specializedPdfDialog('works','Relatório de obras',p.Nome,'Orçamento, evolução mensal e custos por responsável e material.',{id:p.ObraId});
 $('work-csv').onclick=()=>invCsv('MCA-Obra-'+p.ObraId,['Competência','Data pagamento','Descrição','Classificação','Responsável','Categoria material','Origem','Situação','Valor registrado','Valor considerado'],d.items.map(x=>[workPeriod(x.period),datefmt(x.date),x.description,workKinds[x.kind],workName(d,x.workerId,'worker')||'',workName(d,x.materialId,'material')||'',x.source==='ledger'?x.account:'Avulso',workState(x),workValue(x.value/100),workValue((x.included?x.value:0)/100)]));
}

// Vehicles: the ledger is the single source of financial totals; technical history is kept separate.
let vehSelected='',vehFrom='',vehTo='',vehTab='summary',vehQuery='',vehStatus='all',vehSub='',vehPage=1,vehSelection=new Set();
const vehTabs=[['summary','Visão geral'],['expenses','Lançamentos'],['fuel','Abastecimentos'],['charge','Recargas elétricas'],['maintenance','Manutenções'],['pending','Pendentes / excluídos'],['report','Relatório']];
const vehName=v=>v?[v.Marca,v.Modelo,v.Versao].filter(Boolean).join(' '):'Sem veículo';
const vehOwner=(r,id)=>id?vehName(r.vehicles.find(x=>x.VeiculoId===id)):'Sem veículo';
const vehMode={auto:'Automático',manual:'Manual',ignored:'Excluído',pending:'Pendente'};
const vehMonth=p=>p?p.slice(5)+'/'+p.slice(0,4):'—';
const vehNumber=(n,places=1)=>n==null?'—':new Intl.NumberFormat('pt-BR',{maximumFractionDigits:places}).format(n);
const vehValue=n=>n==null?'':String(n).replace('.',',');
const vehCash=n=>n==null?'—':money(n);
const vehPrice=n=>n==null?'—':new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL',minimumFractionDigits:3,maximumFractionDigits:3}).format(n);
const vehUrl=(v,s='')=>'/vehicles/'+v.VeiculoId+s;
function vehReset(){vehQuery='';vehStatus='all';vehSub='';vehSelection.clear();vehPage=1;}
function vehMetric(name,value,foot,cls=''){return '<div class="work-metric '+cls+'"><span>'+esc(name)+'</span><strong>'+esc(value)+'</strong><small>'+esc(foot)+'</small></div>';}
function vehTabGo(r,tab){vehTab=tab;vehReset();drawVehicles(r);}
function drawVehicles(r){
 const d=r.detail;
 if(!d){vehSelected='';$('content').innerHTML=heading('Veículos','Custos, abastecimentos e manutenção.','<button class="secondary" id="veh-citycoco">+ Citycoco elétrica</button><button class="primary" id="veh-new">+ Novo veículo</button>')+'<section class="panel veh-empty"><div class="veh-empty-icon">'+svg('vehicles')+'</div><h2>Cadastre o primeiro veículo</h2><p class="muted">Ele será definido como principal automaticamente. As receitas e despesas já registradas na categoria Veículo ou Veículos serão vinculadas a ele, sem alterar seu saldo financeiro.</p>'+(r.pendingCount?'<span class="pill unpaid">'+r.pendingCount+' lançamento(s) aguardando atribuição</span>':'')+'<button class="primary" id="veh-new-first">Cadastrar veículo</button></section>';$('veh-new').onclick=$('veh-new-first').onclick=()=>vehRegistryDialog(r);$('veh-citycoco').onclick=()=>citycocoDialog(r);return;}
 const v=d.vehicle,s=d.summary;vehSelected=String(v.VeiculoId);
 const main=r.primary===v.VeiculoId,mainName=r.primary?vehOwner(r,r.primary):'Nenhum veículo principal';
 const vehicleOptions=r.vehicles.map(x=>({...x,label:vehName(x)+(x.primary?' · Principal':x.Ativo?'':' · Inativo')}));
 $('content').innerHTML=heading('Veículos','Controle financeiro e histórico de cada veículo.','<button class="secondary" id="veh-citycoco">+ Citycoco elétrica</button><button class="primary" id="veh-new">+ Novo veículo</button>')+
 '<section class="panel work-project veh-project"><div class="work-head"><label>Veículo<select id="veh-select">'+opts(vehicleOptions,'VeiculoId','label',v.VeiculoId,'Selecione')+'</select></label><div class="work-project-meta"><span class="work-state '+(main?'on':'off')+'">'+(main?'● Veículo principal':v.Ativo?'Ativo':'Inativo')+'</span><span>'+esc([r.types[v.Tipo],v.AnoModelo,v.Placa,v.Eletrico&&v.PotenciaW?vehNumber(v.PotenciaW,0)+' W · Elétrico':v.Eletrico?'Elétrico':''].filter(Boolean).join(' · '))+'</span></div><div class="actions"><button class="secondary" id="veh-edit">Editar cadastro</button>'+(!main&&v.Ativo?'<button class="secondary" id="veh-primary">Definir principal</button>':'')+(!v.Ativo?'<button class="danger" id="veh-delete">Excluir</button>':'')+'</div></div>'+
 '<div class="veh-period no-print"><label>De<input type="month" id="veh-from" value="'+esc(vehFrom)+'"></label><label>Até<input type="month" id="veh-to" value="'+esc(vehTo)+'"></label><button class="secondary" id="veh-period-apply">Aplicar período</button><button class="secondary" id="veh-period-all">Todo o histórico</button><span class="muted">Principal: <b>'+esc(mainName)+'</b></span></div>'+
 (r.primary?'':'<div class="notice">Nenhum veículo principal definido. Escolha um veículo ativo para atribuir automaticamente as despesas pendentes.</div>')+
 '<div class="work-kpis veh-kpis">'+vehMetric('Despesas vinculadas',money(s.expenses),'Efetivadas + programadas')+
 vehMetric('Efetivado',money(s.paid),'Até hoje','work-positive')+vehMetric('Programado',money(s.planned),'Vencimentos futuros','work-planned')+
 vehMetric('Odômetro',s.odometer==null?'—':vehNumber(s.odometer,2)+' km','Última quilometragem conhecida')+
 (v.Eletrico?vehMetric('Autonomia medida',d.recharge.summary.kmCharge==null?'—':vehNumber(d.recharge.summary.kmCharge,2)+' km/carga','Recargas completas consecutivas'):vehMetric('Consumo',s.consumption!=null?vehNumber(s.consumption,2)+' km/l':s.gasConsumption!=null?vehNumber(s.gasConsumption,2)+' km/m³':'—',s.estimated||s.gasEstimated?'Estimativa a partir do histórico':'Tanque cheio a tanque cheio'))+
 vehMetric('Custo por km',s.costPerKm==null?'—':money(cents(s.costPerKm))+'/km','Comprometido / distância medida')+'</div></section>'+
 (d.alerts.length?'<div class="notice work-alert veh-alert"><span><b>'+d.alerts.length+' manutenção(ões) próxima(s) ou vencida(s)</b> · '+esc(d.alerts.slice(0,2).map(a=>a.type).join(', '))+'</span><button class="secondary" id="veh-alerts">Ver manutenções</button></div>':'')+
 (d.fuelPendingCount?'<div class="notice work-alert"><span><b>'+d.fuelPendingCount+' abastecimento(s) aguardam dados técnicos</b> · Complete o odômetro, volume e combustível.</span><button class="secondary" id="veh-fuel-pending">Completar</button></div>':'')+
 (r.pendingCount?'<div class="notice work-alert"><span><b>'+r.pendingCount+' lançamento(s) pendente(s)</b> em todo o histórico. Confira o vínculo ao veículo principal.</span><button class="secondary" id="veh-pending">Revisar</button></div>':'')+
 '<div class="inv-tabs work-tabs no-print">'+vehTabs.map(([id,label])=>'<button class="inv-tab '+(vehTab===id?'active':'')+'" data-veh-tab="'+id+'">'+label+'</button>').join('')+'</div><div id="veh-body"></div>';
 $('veh-new').onclick=()=>vehRegistryDialog(r);$('veh-citycoco').onclick=()=>citycocoDialog(r);
 $('veh-select').onchange=()=>{if(!$('veh-select').value)return;vehSelected=$('veh-select').value;vehReset();render();};
 $('veh-edit').onclick=()=>vehRegistryDialog(r,v);
 if(!main&&v.Ativo)$('veh-primary').onclick=()=>vehPrimaryDialog(r,v);
 if(!v.Ativo)$('veh-delete').onclick=async()=>{if(!confirm('Excluir este veículo inativo? Cadastros com histórico ou lançamentos não podem ser excluídos.'))return;try{await api(vehUrl(v),'DELETE');vehSelected='';vehTab='summary';vehReset();render();toast('Cadastro excluído.');}catch(e){toast(e.message,true);}};
 $('veh-period-apply').onclick=()=>{const from=$('veh-from').value,to=$('veh-to').value;if(from&&to&&from>to){toast('Período inválido.',true);return;}vehFrom=from;vehTo=to;vehReset();render();};
 $('veh-period-all').onclick=()=>{vehFrom='';vehTo='';vehReset();render();};
 if(d.alerts.length)$('veh-alerts').onclick=()=>vehTabGo(r,'maintenance');
 if(d.fuelPendingCount)$('veh-fuel-pending').onclick=()=>{vehFrom='';vehTo='';vehTab='fuel';vehReset();render();};
 if(r.pendingCount)$('veh-pending').onclick=()=>{vehFrom='';vehTo='';vehTab='pending';vehReset();render();};
 document.querySelectorAll('[data-veh-tab]').forEach(el=>el.onclick=()=>vehTabGo(r,el.dataset.vehTab));
 if(vehTab==='expenses'||vehTab==='pending')drawVehEntries(r,vehTab==='pending');
 else if(vehTab==='fuel'||vehTab==='maintenance')drawVehHistory(r,vehTab);
 else if(vehTab==='charge')drawRecharges(r);
 else if(vehTab==='report')drawVehReport(r);
 else $('veh-body').innerHTML=vehOverview(d)+(v.Eletrico?rechargeHtml(d,false):'');
}
function vehMonthly(d){
 const max=Math.max(1,...d.monthly.map(x=>Math.max(x.expenses,x.income)));
 return '<div class="work-legend"><span><i class="veh-paid"></i>Despesas efetivadas</span><span><i class="veh-planned"></i>Despesas programadas</span><span><i class="veh-income"></i>Receitas</span></div>'+
 (d.monthly.length?'<div class="work-month-scroll"><div class="work-month-grid veh-month-grid" style="--work-months:'+d.monthly.length+'">'+d.monthly.map(m=>'<div class="work-month" title="'+esc(vehMonth(m.period)+' · Efetivado '+money(m.paid)+' · Programado '+money(m.planned)+' · Receitas '+money(m.income))+'"><span>'+money(m.expenses)+'</span><div class="work-month-area veh-month-area"><div class="work-stack"><i class="veh-paid" style="height:'+100*m.paid/max+'%"></i><i class="veh-planned" style="height:'+100*m.planned/max+'%"></i></div><div class="work-stack"><i class="veh-income" style="height:'+100*m.income/max+'%"></i></div></div><small>'+vehMonth(m.period)+'</small></div>').join('')+'</div></div>':'<div class="empty">Sem lançamentos vinculados no período.</div>');
}
function vehBreakdown(d){
 const total=d.summary.expenses,expense=d.breakdown.filter(x=>x.expenses>0),slices=expense.slice(0,6);
 const rest=expense.slice(6).reduce((n,x)=>n+x.expenses,0);if(rest)slices.push({subcategory:'Outras despesas',expenses:rest});
 let offset=0;const colors=['#17a6cf','#f59e0b','#8b7cf2','#3ac99b','#f17890','#5b88d8','#b9a24c'];
 const parts=slices.map((x,i)=>{const start=offset;offset+=total?x.expenses/total*100:0;return {...x,color:colors[i],start,end:offset};});
 return '<div class="work-donut-row"><div class="work-donut veh-donut" style="background:'+(parts.length?'conic-gradient('+parts.map(x=>x.color+' '+x.start+'% '+x.end+'%').join(',')+')':'var(--track)')+'"><div><small>Total de despesas</small><strong>'+money(total)+'</strong></div></div><div class="work-donut-labels">'+(parts.length?parts.map(x=>'<div><i style="background:'+x.color+'"></i><span>'+esc(x.subcategory)+'<small>'+pctFmt(total?x.expenses/total*100:0)+'</small></span><b>'+money(x.expenses)+'</b></div>').join(''):'<span class="muted">Sem despesas.</span>')+'</div></div>';
}
function vehConsumption(d){
 const s=d.summary,rows=[...s.intervals.map(x=>({...x,unit:'km/l'})),...s.gasIntervals.map(x=>({...x,unit:'km/m³'}))].sort((a,b)=>a.date.localeCompare(b.date));
 const max=Math.max(1,...rows.map(x=>x.kmL));
 return '<p class="muted">O consumo confiável utiliza a distância e o volume entre dois tanques cheios, incluindo abastecimentos parciais intermediários. Histórico antigo sem marcação de tanque cheio é apenas uma estimativa.</p>'+
 (rows.length?'<div class="work-month-scroll"><div class="work-month-grid" style="--work-months:'+rows.length+'">'+rows.map(x=>'<div class="work-month" title="'+esc(datefmt(x.date)+' · '+(x.estimated?'Estimativa':'Tanque cheio')+' · '+x.unit)+'"><span>'+vehNumber(x.kmL,2)+' '+x.unit+'</span><div class="work-month-area"><div class="work-stack"><i class="'+(x.estimated?'veh-planned':x.unit==='km/m³'?'veh-gas':'veh-paid')+'" style="height:'+100*x.kmL/max+'%"></i></div></div><small>'+datefmt(x.date)+'</small></div>').join('')+'</div></div>':'<div class="empty">Registre dois abastecimentos de tanque cheio para calcular o consumo.</div>');
}
function vehOverview(d){
 const s=d.summary;
 return '<div class="work-overview"><section class="panel"><h2>Composição das despesas</h2>'+vehBreakdown(d)+'</section><section class="panel"><h2>Indicadores de uso</h2><div class="veh-facts"><div><span>Distância medida</span><b>'+vehNumber(s.distance,2)+' km</b></div><div><span>Abastecimentos</span><b>'+s.fuelCount+'</b></div><div><span>Volume registrado</span><b>'+vehNumber(s.liters,3)+' L'+(s.gasVolume?' · '+vehNumber(s.gasVolume,3)+' m³':'')+'</b></div><div><span>Consumo médio líquido</span><b>'+(s.consumption==null?'—':vehNumber(s.consumption,2)+' km/l'+(s.estimated?' (estim.)':''))+'</b></div>'+(s.gasVolume?'<div><span>Consumo médio GNV</span><b>'+(s.gasConsumption==null?'—':vehNumber(s.gasConsumption,2)+' km/m³'+(s.gasEstimated?' (estim.)':''))+'</b></div>':'')+
 '<div><span>Custo efetivado/km</span><b>'+ (s.paidCostPerKm==null?'—':money(cents(s.paidCostPerKm))+'/km')+'</b></div><div><span>Custo técnico do combustível/km</span><b>'+(s.fuelCostPerKm==null?'—':money(cents(s.fuelCostPerKm))+'/km')+'</b></div><div><span>Receitas / estornos</span><b class="green-text">'+money(s.income)+'</b></div><div><span>Custo líquido</span><b>'+money(s.net)+'</b></div></div>'+
 '<p class="muted">'+(s.distanceFrom?'Quilometragem medida de '+datefmt(s.distanceFrom)+' a '+datefmt(s.distanceTo)+'. ':'Sem distância medida no período. ')+'O custo técnico do combustível inclui valores conhecidos de avulsos/terceiros; se algum custo do intervalo não foi informado, fica indisponível. O custo/km comprometido usa as despesas financeiras efetivadas e programadas do período divididas pelos km registrados, não uma estimativa de toda a distância percorrida.'+'</p>'+
 (s.odometerAnomalies||s.anomalies?'<p class="notice">Há leituras de odômetro decrescentes no histórico. Trechos incompatíveis não entram na distância/consumo; revise os registros.</p>':'')+'</section></div>'+
 '<section class="panel"><h2>Despesas por competência</h2>'+vehMonthly(d)+'</section><section class="panel"><h2>Evolução do consumo</h2>'+vehConsumption(d)+'</section>'+
 (s.unlinkedCount?'<section class="panel"><h2>Histórico técnico sem vínculo financeiro</h2><div class="veh-facts"><div><span>Abastecimentos sem vínculo (valores conhecidos)</span><b>'+money(s.unlinkedFuel)+'</b></div><div><span>Avulsos</span><b>'+s.extraCount+' · '+s.extraIncomplete+' com dados pendentes</b></div><div><span>Abastecimentos sem valor informado</span><b>'+s.unlinkedFuelUnknown+'</b></div><div><span>Manutenções sem vínculo</span><b>'+money(s.unlinkedMaintenance)+'</b></div></div><p class="muted">Valores acima não são somados às despesas vinculadas. Abastecimentos avulsos e pagos por terceiros não precisam de lançamento financeiro. Vincule apenas gastos próprios já registrados.</p></section>':'');
}
function vehRegistryDialog(r,v={}){
 const val=(x)=>esc(x??'');
 const typeOptions=Object.entries(r.types).map(([id,name])=>({id,name}));
 modal(v.VeiculoId?'Editar veículo':'Novo veículo','<label>Tipo<select required name="type">'+opts(typeOptions,'id','name',v.Tipo||1)+'</select></label><label>Marca<input name="brand" required maxlength="100" value="'+val(v.Marca)+'"></label><label>Modelo<input name="model" required maxlength="100" value="'+val(v.Modelo)+'"></label><label>Versão<input name="version" maxlength="100" value="'+val(v.Versao)+'"></label><label>Ano de fabricação<input type="number" name="yearManufacture" min="1886" max="2200" value="'+val(v.AnoFabricacao)+'"></label><label>Ano modelo<input type="number" name="yearModel" min="1886" max="2200" value="'+val(v.AnoModelo)+'"></label><label>Placa<input name="plate" maxlength="10" value="'+val(v.Placa)+'"></label><label>Cor<input name="color" maxlength="50" value="'+val(v.Cor)+'"></label><label>Renavam<input name="renavam" maxlength="20" value="'+val(v.Renavam)+'"></label><label>Chassi<input name="chassis" maxlength="30" value="'+val(v.Chassi)+'"></label><label>Data de aquisição<input name="purchaseDate" type="date" value="'+val(String(v.DataCompra||'').slice(0,10))+'"></label><label>Odômetro atual (km)<input name="odometer" inputmode="decimal" value="'+val(vehValue(v.Quilometragem))+'"></label><label class="check wide"><input type="checkbox" name="electric" '+(v.Eletrico?'checked':'')+'> Veículo elétrico</label><label>Potência do motor (W)<input name="powerW" inputmode="decimal" value="'+val(v.PotenciaW)+'"></label><label>Tarifa padrão (R$/kWh)<input name="tariff" inputmode="decimal" value="'+val(vehValue(v.Tarifa))+'"></label><label class="wide">Observações<textarea name="notes" maxlength="1000">'+val(v.Observacoes)+'</textarea></label><label class="check wide"><input type="checkbox" name="active" '+(v.Ativo===0?'':'checked')+'> Veículo ativo</label><p class="muted wide">'+(!r.vehicles.length?'O primeiro veículo ativo torna-se principal e recebe automaticamente o histórico da categoria Veículos.':'Inativar preserva todo o histórico. Alterar o principal não transfere as despesas já atribuídas.')+'</p>',async(b,f)=>{b.active=f.active.checked;b.electric=f.electric.checked;b.powerW=b.powerW.replace(',','.');b.tariff=b.tariff.replace(',','.');b.odometer=(b.odometer||'').replace(',','.');const res=await api('/vehicles'+(v.VeiculoId?'/'+v.VeiculoId:''),v.VeiculoId?'PUT':'POST',b);vehSelected=String(res.id);vehTab='summary';vehReset();});
}
function vehPrimaryDialog(r,v){modal('Definir veículo principal','<div class="notice wide"><strong>'+esc(vehName(v))+'</strong><p>Os novos lançamentos na categoria Veículo ou Veículos serão ligados a este veículo. Lançamentos pendentes também serão vinculados. Despesas que já pertencem a outro veículo não serão transferidas automaticamente.</p></div>',async()=>{await api(vehUrl(v,'/primary'),'PUT',{});});}
function vehEntryList(r,pending){return pending?[...r.pending,...r.ignored]:r.detail.items;}
function drawVehEntries(r,pending){
 const list=vehEntryList(r,pending),v=r.detail.vehicle,subs=[...new Set(list.map(x=>x.subcategory||'Sem subcategoria'))].sort((a,b)=>a.localeCompare(b));
 $('veh-body').innerHTML='<section class="panel"><div class="panel-head"><div><h2>'+(pending?'Pendentes e excluídos':'Lançamentos vinculados')+'</h2><p>'+(pending?'Revise despesas ainda sem veículo ou retiradas manualmente do controle.':'Inclui todas as subcategorias: IPVA, multas, seguros, impostos, combustível, manutenção e outras.')+'</p></div><div class="actions"><button class="secondary" id="veh-link">Vincular lançamento existente</button>'+(!pending?'<button class="primary" id="veh-ledger-new">+ Novo lançamento</button>':'')+'</div></div><div class="work-filters veh-filters no-print"><label>Pesquisar<input id="veh-query" placeholder="Descrição, conta, categoria…" value="'+esc(vehQuery)+'"></label><label>Subcategoria<select id="veh-sub">'+opts(subs.map(name=>({name})),'name','name',vehSub,'Todas')+'</select></label><label>Situação<select id="veh-status">'+opts([{id:'all',name:'Todas'},{id:'auto',name:'Vínculo automático'},{id:'manual',name:'Vínculo manual'},{id:'paid',name:'Efetivado'},{id:'planned',name:'Programado'},{id:'pending',name:'Pendente'},{id:'ignored',name:'Excluído'},{id:'income',name:'Receitas / estornos'}],'id','name',vehStatus,'Todas')+'</select></label></div><div class="veh-selection no-print"><span id="veh-selection-count">0 selecionado(s)</span><button class="secondary" id="veh-select-filtered">Selecionar resultados</button><button class="secondary" id="veh-clear">Limpar</button><button class="primary" id="veh-bulk">Alterar vínculo em lote</button></div><div id="veh-items"></div></section>';
 $('veh-link').onclick=()=>vehLinkDialog(r);
 if(!pending)$('veh-ledger-new').onclick=()=>transactionDialog(null,{CategoriaId:r.categories[0],vehicleId:v.VeiculoId,vehicleLabel:vehName(v)});
 const redraw=()=>{vehQuery=$('veh-query').value;vehSub=$('veh-sub').value;vehStatus=$('veh-status').value||'all';vehPage=1;vehSelection.clear();drawVehRows(r,pending);};
 $('veh-query').oninput=redraw;$('veh-sub').onchange=redraw;$('veh-status').onchange=redraw;
 $('veh-clear').onclick=()=>{vehSelection.clear();drawVehRows(r,pending);};
 $('veh-bulk').onclick=()=>{if(vehSelection.size)vehAssignDialog(r,[...vehSelection],v.VeiculoId);};
 $('veh-select-filtered').onclick=()=>{const items=vehFiltered(r,pending);if(items.length>1000){toast('Limite de 1000 lançamentos por operação. Refine os filtros.',true);return;}vehSelection=new Set(items.map(x=>x.id));drawVehRows(r,pending);};
 drawVehRows(r,pending);
}
function vehFiltered(r,pending){
 const q=vehQuery.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().trim();
 return vehEntryList(r,pending).filter(x=>(!q||[x.description,x.account,x.category,x.subcategory,String(x.id)].some(v=>String(v||'').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().includes(q)))&&(!vehSub||(x.subcategory||'Sem subcategoria')===vehSub)&&(vehStatus==='all'||vehStatus==='paid'&&x.paid||vehStatus==='planned'&&!x.paid||vehStatus==='income'&&x.type===1||vehStatus===x.mode));
}
function vehSelectionState(){$('veh-selection-count').textContent=vehSelection.size+' selecionado(s)';$('veh-bulk').disabled=!vehSelection.size;$('veh-clear').disabled=!vehSelection.size;}
function vehLedgerRow(x,r,interactive=true){
 return '<tr>'+ (interactive?'<td><input type="checkbox" data-veh-check="'+x.id+'" aria-label="Selecionar lançamento '+x.id+'" '+(vehSelection.has(x.id)?'checked':'')+'></td>':'')+'<td>'+vehMonth(x.period)+'<small class="cell-sub">'+datefmt(x.date)+'</small></td><td><strong>'+esc(x.description)+'</strong>'+(x.parcel?'<small class="cell-sub">Parcela '+x.parcel+'/'+x.parcels+'</small>':'')+'</td><td>'+esc(x.category||'—')+'<small class="cell-sub">'+esc(x.subcategory||'Sem subcategoria')+'</small></td><td>'+esc(x.account||'—')+'</td><td>'+esc(vehOwner(r,x.vehicleId))+'<small class="cell-sub">'+esc(vehMode[x.mode])+(x.historyCount?' · Histórico técnico':'')+'</small>'+(x.historyConflict?'<small class="red-text cell-sub">Vínculo técnico a revisar</small>':'')+'</td><td><span class="pill '+(x.paid?'paid':'unpaid')+'">'+(x.paid?'Efetivado':'Programado')+'</span></td><td class="num '+(x.type===1?'green-text':'')+'">'+(x.type===1?'+ ':'')+money(x.value)+'</td>'+(interactive?'<td><button class="secondary" data-veh-assign="'+x.id+'">Alterar vínculo</button> <button class="secondary" data-veh-edit-entry="'+x.id+'">Editar lançamento</button>'+(x.type===2&&!x.historyCount&&x.vehicleId===r.detail.vehicle.VeiculoId?'<button class="secondary" data-veh-add-fuel="'+x.id+'">Abastecimento</button> <button class="secondary" data-veh-add-maint="'+x.id+'">Manutenção</button>':'')+'</td>':'')+'</tr>';
}
function drawVehRows(r,pending){
 const filtered=vehFiltered(r,pending),perPage=40,count=Math.max(1,Math.ceil(filtered.length/perPage));vehPage=Math.min(vehPage,count);
 const list=filtered.slice((vehPage-1)*perPage,vehPage*perPage),map=new Map(list.map(x=>[x.id,x]));
 const expense=filtered.filter(x=>x.type===2).reduce((n,x)=>n+x.value,0),income=filtered.filter(x=>x.type===1).reduce((n,x)=>n+x.value,0);
 $('veh-items').innerHTML='<div class="veh-result-total"><span>'+filtered.length+' lançamento(s)</span><span>Despesas <strong>'+money(expense)+'</strong></span><span>Receitas <strong>'+money(income)+'</strong></span></div>'+
 (list.length?'<div class="table-wrap"><table class="work-table veh-ledger"><thead><tr><th><input type="checkbox" id="veh-all-page" aria-label="Selecionar página" '+(list.every(x=>vehSelection.has(x.id))?'checked':'')+'></th><th>Competência / Pag.</th><th>Descrição</th><th>Categoria</th><th>Conta</th><th>Veículo / vínculo</th><th>Situação</th><th class="num">Valor</th><th>Ações</th></tr></thead><tbody>'+list.map(x=>vehLedgerRow(x,r)).join('')+'</tbody></table></div><div class="pagination"><button class="secondary" id="veh-prev" '+(vehPage===1?'disabled':'')+'>Anterior</button><span>Página '+vehPage+' de '+count+'</span><button class="secondary" id="veh-next" '+(vehPage===count?'disabled':'')+'>Próxima</button></div>':'<div class="empty">Nenhum lançamento neste filtro.</div>');
 if(list.length){
  $('veh-all-page').onchange=()=>{if($('veh-all-page').checked&&new Set([...vehSelection,...list.map(x=>x.id)]).size>1000){toast('Limite de 1000 lançamentos.',true);drawVehRows(r,pending);return;}for(const x of list)$('veh-all-page').checked?vehSelection.add(x.id):vehSelection.delete(x.id);drawVehRows(r,pending);};
  $('veh-prev').onclick=()=>{if(vehPage>1){vehPage--;drawVehRows(r,pending);}};
  $('veh-next').onclick=()=>{if(vehPage<count){vehPage++;drawVehRows(r,pending);}};
 }
 document.querySelectorAll('[data-veh-check]').forEach(el=>el.onchange=()=>{if(el.checked&&vehSelection.size>=1000){el.checked=false;toast('Limite de 1000 lançamentos.',true);return;}el.checked?vehSelection.add(Number(el.dataset.vehCheck)):vehSelection.delete(Number(el.dataset.vehCheck));vehSelectionState();if($('veh-all-page'))$('veh-all-page').checked=list.every(x=>vehSelection.has(x.id));});
 document.querySelectorAll('[data-veh-assign]').forEach(el=>el.onclick=()=>{const x=map.get(Number(el.dataset.vehAssign));if(x)vehAssignDialog(r,[x.id],x.vehicleId||r.primary||r.detail.vehicle.VeiculoId);});
 document.querySelectorAll('[data-veh-edit-entry]').forEach(el=>el.onclick=()=>{const x=map.get(Number(el.dataset.vehEditEntry));if(x)transactionDialog(x.raw);});
 document.querySelectorAll('[data-veh-add-fuel]').forEach(el=>el.onclick=()=>{const x=map.get(Number(el.dataset.vehAddFuel));if(x){const pending=r.detail.fuelPending.find(p=>p.id===x.id||p.group&&p.group===x.group);if(pending)fuelPendingDialog(r,pending);else vehHistoryDialog(r,'fuel',{},x);}});
 document.querySelectorAll('[data-veh-add-maint]').forEach(el=>el.onclick=()=>{const x=map.get(Number(el.dataset.vehAddMaint));if(x)vehHistoryDialog(r,'maintenance',{},x);});
 vehSelectionState();
}
function vehAssignDialog(r,ids,defaultId){
 let preview=null,signature='';
 const options=r.vehicles.map(v=>({...v,label:vehName(v)+(v.primary?' · Principal':v.Ativo?'':' · Inativo')}));
 modal('Alterar vínculo de veículo','<p class="notice wide">'+ids.length+' lançamento(s) selecionado(s). Nenhum valor, competência ou saldo financeiro será alterado.</p><label>Operação<select id="veh-assign-mode"><option value="manual">Escolher veículo</option><option value="auto">Usar o principal agora</option><option value="ignored">Excluir do controle de veículos</option></select></label><label>Veículo de destino<select id="veh-assign-target">'+opts(options,'VeiculoId','label',defaultId)+'</select></label><label class="check wide"><input type="checkbox" id="veh-assign-groups"> Aplicar também às demais parcelas dos grupos selecionados</label><p class="muted wide">O vínculo manual permanece mesmo se o principal mudar. Se houver histórico técnico, sua transferência é incluída na prévia e o vínculo técnico permanece explícito.</p><button type="button" class="secondary wide" id="veh-assign-preview">Conferir alteração</button><div class="wide" id="veh-assign-result"></div>',async()=>{const b=payload();if(!preview||signature!==JSON.stringify(b))throw Error('Gere uma nova prévia.');await api('/vehicles/assign-apply','POST',{...b,fingerprint:preview.fingerprint});vehSelection.clear();});
 const payload=()=>({ids,mode:$('veh-assign-mode').value,vehicleId:$('veh-assign-target').value,scope:$('veh-assign-groups').checked?'groups':'selected'});
 const invalidate=()=>{preview=null;$('save-modal').disabled=true;$('veh-assign-result').innerHTML='';$('veh-assign-target').disabled=$('veh-assign-mode').value!=='manual';};
 $('veh-assign-mode').onchange=$('veh-assign-target').onchange=$('veh-assign-groups').onchange=invalidate;invalidate();
 $('veh-assign-preview').onclick=async()=>{try{const b=payload();preview=await api('/vehicles/assign-preview','POST',b);signature=JSON.stringify(b);$('veh-assign-result').innerHTML=vehAssignPreviewHtml(r,preview);$('save-modal').disabled=false;}catch(e){invalidate();$('veh-assign-result').textContent=e.message;}};
}
function vehAssignPreviewHtml(r,p){
 return '<section class="veh-preview"><strong>'+p.count+' lançamento(s) → '+esc(p.mode==='ignored'?'Excluídos do controle':p.target?vehOwner(r,p.target):'Aguardando principal')+'</strong><p>Despesas '+money(p.totals.expenses)+' · Receitas '+money(p.totals.income)+'</p>'+(p.historyMoves?'<p class="notice">'+p.historyMoves+' registro(s) técnico(s) serão transferidos junto com a despesa.</p>':'')+'<div class="table-wrap"><table class="work-table"><thead><tr><th>Competência</th><th>Descrição</th><th>Atual</th><th class="num">Valor</th></tr></thead><tbody>'+p.items.slice(0,30).map(x=>'<tr><td>'+vehMonth(x.period)+'</td><td>'+esc(x.description)+'</td><td>'+esc(vehOwner(r,x.vehicleId))+'</td><td class="num">'+money(x.value)+'</td></tr>').join('')+'</tbody></table></div>'+(p.items.length>30?'<p class="muted">Mais '+(p.items.length-30)+' lançamentos incluídos na operação.</p>':'')+'</section>';
}
function vehLinkDialog(r){
 let results=[];
 modal('Vincular lançamento existente','<p class="muted wide">Busque uma despesa ou receita de qualquer categoria, inclusive gastos antigos com impostos, multas, IPVA e seguros. O financeiro não será modificado.</p><label class="wide">Pesquisar descrição, categoria, conta ou ID<input id="veh-find" placeholder="Digite ao menos 2 caracteres"></label><button class="secondary wide" type="button" id="veh-find-btn">Pesquisar</button><label class="wide">Lançamento<select required id="veh-find-result" name="entry"><option value="">Pesquise primeiro</option></select></label><p class="muted wide" id="veh-find-info"></p><label class="check wide"><input type="checkbox" name="groups"> Vincular todas as parcelas</label>',async(b,f)=>{
  const x=results.find(x=>x.id===Number(b.entry));if(!x)throw Error('Selecione um resultado.');
  const data={ids:[x.id],mode:'manual',vehicleId:r.detail.vehicle.VeiculoId,scope:f.groups.checked?'groups':'selected'},p=await api('/vehicles/assign-preview','POST',data);
  if(!confirm('Vincular '+p.count+' lançamento(s) a '+vehName(r.detail.vehicle)+'? Despesas: '+money(p.totals.expenses)+'. '+(p.historyMoves?'Também serão transferidos '+p.historyMoves+' registros técnicos.':'')))throw Error('Operação cancelada.');
  await api('/vehicles/assign-apply','POST',{...data,fingerprint:p.fingerprint});
 });
 $('veh-find-btn').onclick=async()=>{try{const q=$('veh-find').value.trim();if(q.length<2)throw Error('Digite ao menos 2 caracteres.');results=await api('/vehicles/search?q='+encodeURIComponent(q));$('veh-find-result').innerHTML=opts(vehSearchOptions(r,results),'id','label','','Selecione o lançamento');$('veh-find-info').textContent=results.length+' resultado(s), até 100 por pesquisa.';}catch(e){$('veh-find-info').textContent=e.message;}};
}
function vehSearchOptions(r,rows){return rows.map(x=>({...x,label:x.description+' · '+vehMonth(x.period)+' · '+money(x.value)+' · '+vehOwner(r,x.vehicleId)}));}
function vehAlertRows(d){
 return d.alerts.length?'<div class="veh-alert-list">'+d.alerts.map(x=>'<div class="veh-alert-row"><span class="pill '+(x.overdue?'unpaid':'paid')+'">'+(x.overdue?'Vencida':'Próxima')+'</span><div><b>'+esc(x.type)+'</b><small>'+esc(x.description)+'</small></div><div class="muted">'+(x.nextDate?datefmt(x.nextDate):'')+(x.nextDate&&x.nextKm!=null?' · ':'')+(x.nextKm!=null?vehNumber(x.nextKm,2)+' km':'')+'</div></div>').join('')+'</div>':'<p class="muted">Nenhuma manutenção próxima nos próximos 30 dias ou 1.000 km.</p>';
}
function vehTechnicalStatus(x){if(x.extra)return '<span class="pill '+(x.origin==='third-party'?'paid':'')+'">'+(x.origin==='third-party'?'Pago por terceiro':'Avulso · sem vínculo')+'</span>'+(x.odometer==null||x.liters==null||!x.fuel?'<small class="cell-sub">Dados técnicos pendentes</small>':'');return x.conflict?'<span class="pill unpaid">Vínculo a revisar</span>':x.linked?'<span class="pill paid">Vinculado</span>':'<span class="pill unpaid">Sem vínculo financeiro</span>';}
function vehHistoryTable(items,type,interactive=true){
 const fuel=type==='fuel';
 return '<div class="table-wrap"><table class="work-table veh-history"><thead><tr><th>Data</th>'+(fuel?'<th>Combustível</th><th>Odômetro</th><th class="num">Volume</th><th class="num">Preço/un.</th><th>Tanque</th><th>Consumo</th>':'<th>Serviço</th><th>Descrição</th><th>Odômetro</th><th>Próxima data / km</th>')+'<th class="num">Valor</th><th>Vínculo</th>'+(interactive?'<th>Ações</th>':'')+'</tr></thead><tbody>'+items.map(x=>'<tr><td>'+datefmt(x.date)+'</td>'+(fuel?'<td>'+esc(x.fuel||'Não informado')+'</td><td>'+(x.odometer==null?'Pendente':vehNumber(x.odometer,2)+' km')+'</td><td class="num">'+(x.liters==null?'Pendente':vehNumber(x.liters,3)+(x.unit==='?'?'':(' '+x.unit)))+'</td><td class="num">'+vehPrice(x.price)+'</td><td>'+(x.full===null?'Não informado':x.full?'Cheio':'Parcial')+'</td><td>'+(x.kmL!=null?vehNumber(x.kmL,2)+' km/'+(x.unit==='L'?'l':x.unit):x.estimatedKmL!=null?vehNumber(x.estimatedKmL,2)+' (estim.)':'—')+'</td>':'<td>'+esc(x.type)+'</td><td>'+esc(x.description)+'</td><td>'+(x.odometer==null?'—':vehNumber(x.odometer,2)+' km')+'</td><td>'+datefmt(x.nextDate)+(x.nextKm!=null?'<small class="cell-sub">'+vehNumber(x.nextKm,2)+' km</small>':'')+'</td>')+'<td class="num">'+vehCash(x.value)+'</td><td>'+vehTechnicalStatus(x)+(x.entryId?'<small class="cell-sub">Lanç. #'+x.entryId+'</small>':'')+'</td>'+(interactive?(x.extra?'<td><button class="secondary" data-extra-edit="'+x.id+'">Editar</button> <button class="danger" data-extra-delete="'+x.id+'">Excluir</button></td>':'<td><button class="secondary" data-veh-history-edit="'+x.id+'">Editar / vincular</button> <button class="danger" data-veh-history-delete="'+x.id+'">Excluir</button></td>'):'')+'</tr>').join('')+'</tbody></table></div>'+(!items.length?'<div class="empty">Nenhum registro neste período.</div>':'');
}
function drawVehHistory(r,type){
 const d=r.detail,fuel=type==='fuel',items=fuel?d.fuel:d.maintenance,v=d.vehicle;
 $('veh-body').innerHTML=(fuel?fuelPendingHtml(d):'')+(fuel?'':'<section class="panel"><h2>Alertas de manutenção</h2>'+vehAlertRows(d)+'</section>')+'<section class="panel"><div class="panel-head"><div><h2>'+(fuel?'Histórico de abastecimentos':'Histórico de manutenções')+'</h2><p>'+(fuel?'Informe volume e quilometragem para calcular o consumo.':'Registre os serviços e as próximas revisões por data ou quilometragem.')+'</p></div><div class="actions">'+(fuel?'<button class="primary" id="veh-extra-new">+ Abastecimento avulso</button>':'')+'<button class="'+(fuel?'secondary':'primary')+'" id="veh-history-new">+ '+(fuel?'Abastecimento / vincular':'Manutenção')+'</button></div></div><div class="notice">'+(fuel?'Use Abastecimento avulso para registros antigos ou abastecimentos pagos por outra pessoa. O volume e a quilometragem entram no consumo; o valor não vai para suas contas. Para despesas próprias já lançadas, use Abastecimento / vincular.':'Vincule a despesa financeira já registrada quando existir. Um histórico técnico sem vínculo não cria um novo lançamento e não é somado ao total financeiro.')+'</div>'+vehHistoryTable(items,type)+'</section>'+(fuel?'<section class="panel"><h2>Consumo por intervalo</h2>'+vehConsumption(d)+'</section>':'');
 if(fuel)document.querySelectorAll('[data-fuel-pending]').forEach(el=>el.onclick=()=>fuelPendingDialog(r,d.fuelPending.find(x=>x.id===Number(el.dataset.fuelPending))));
 $('veh-history-new').onclick=()=>vehHistoryDialog(r,type);
 if(fuel){
  $('veh-extra-new').onclick=()=>vehFuelExtraDialog(r);
  document.querySelectorAll('[data-extra-edit]').forEach(el=>el.onclick=()=>{const x=items.find(i=>i.extra&&i.id===Number(el.dataset.extraEdit));if(x)vehFuelExtraDialog(r,x);});
  document.querySelectorAll('[data-extra-delete]').forEach(el=>el.onclick=async()=>{if(!confirm('Excluir este abastecimento avulso? Nenhuma conta financeira será alterada.'))return;try{await api(vehUrl(v,'/fuel-extra/'+el.dataset.extraDelete),'DELETE');toast('Abastecimento removido.');render();}catch(e){toast(e.message,true);}});
 }
 document.querySelectorAll('[data-veh-history-edit]').forEach(el=>el.onclick=()=>{const x=items.find(i=>!i.extra&&i.id===Number(el.dataset.vehHistoryEdit));if(x)vehHistoryDialog(r,type,x);});
 document.querySelectorAll('[data-veh-history-delete]').forEach(el=>el.onclick=async()=>{if(!confirm('Excluir este registro técnico? O lançamento financeiro e sua atribuição serão preservados.'))return;try{await api(vehUrl(v,'/'+type+'/'+el.dataset.vehHistoryDelete),'DELETE');toast('Registro removido.');render();}catch(e){toast(e.message,true);}});
}
function vehHistoryDialog(r,type,x={},entry=null){
 const fuel=type==='fuel',v=r.detail.vehicle;
 const existing=entry||r.detail.items.find(i=>i.id===x.entryId);
 let candidates=existing?[existing]:x.entryId?[{id:x.entryId,description:'Lançamento vinculado #'+x.entryId,period:'',value:x.value||0,vehicleId:v.VeiculoId}]:[];
 const current=entry?.id||x.entryId||'';
 const fuelTypes=[...new Set(['Gasolina','Etanol','Diesel','GNV','Outro',x.fuel].filter(Boolean))].map(name=>({name}));
 modal(x.id?'Editar '+(fuel?'abastecimento':'manutenção'):fuel?'Novo abastecimento':'Nova manutenção',
 '<label>Data do serviço<input type="date" required name="date" value="'+esc(x.date||dateNow())+'"></label><label>Odômetro (km)<input name="odometer" inputmode="decimal" '+(fuel?'required':'')+' value="'+esc(vehValue(x.odometer))+'"></label>'+
 (fuel?'<label>Combustível<select name="fuel" id="veh-fuel-type" required>'+opts(fuelTypes,'name','name',x.fuel||'Gasolina')+'</select></label><label>Volume (<span id="veh-volume-unit">L</span>)<input required name="liters" inputmode="decimal" value="'+esc(vehValue(x.liters))+'"></label><label class="wide">O tanque ficou cheio?<select name="full"><option value="yes" '+(x.full===true?'selected':'')+'>Sim, tanque cheio</option><option value="no" '+(x.full===false?'selected':'')+'>Não, abastecimento parcial</option><option value="unknown" '+(x.full==null?'selected':'')+'>Não informado</option></select></label>':'<label>Tipo de serviço<input name="service" maxlength="100" required placeholder="Ex.: Troca de óleo" value="'+esc(x.type||'')+'"></label><label>Descrição<input name="description" maxlength="300" required value="'+esc(x.description||entry?.description||'')+'"></label><label>Próxima data<input name="nextDate" type="date" value="'+esc(x.nextDate||'')+'"></label><label>Próxima quilometragem<input name="nextKm" inputmode="decimal" value="'+esc(vehValue(x.nextKm))+'"></label>')+
 '<label class="wide">Pesquisar despesa financeira (opcional)<input id="veh-history-find" placeholder="Descrição, conta, categoria ou ID"></label><button class="secondary wide" type="button" id="veh-history-search">Pesquisar despesas existentes</button><label class="wide">Despesa vinculada<select id="veh-history-entry" name="entryId">'+opts(vehSearchOptions(r,candidates),'id','label',current,'Somente registro técnico (sem vínculo)')+'</select></label><p class="muted wide" id="veh-history-match"></p><label>Valor (R$)<input id="veh-history-value" name="value" inputmode="decimal" '+(fuel?'required':'')+' value="'+esc(vehValue(entry?entry.value/100:x.value==null?null:x.value/100))+'"></label><label class="wide">Observações<textarea name="notes" maxlength="500">'+esc(x.notes||'')+'</textarea></label><p class="muted wide">Se vinculado, o valor é lido do lançamento financeiro. Alterar ou excluir o registro técnico não altera o financeiro.</p>',async b=>{
  const match=candidates.find(a=>a.id===Number(b.entryId));if(match?.vehicleId&&match.vehicleId!==v.VeiculoId){if(!confirm('A despesa está em '+vehOwner(r,match.vehicleId)+'. Transferir para '+vehName(v)+'?'))throw Error('Transferência cancelada.');b.confirmMove=true;}
  for(const k of ['odometer','liters','value','nextKm'])if(k in b)b[k]=String(b[k]).replace(',','.');
  if(fuel)b.full=b.full==='unknown'?null:b.full==='yes';
  await api(vehUrl(v,'/'+type+(x.id?'/'+x.id:'')),x.id?'PUT':'POST',b);
  vehTab=type;vehReset();
 });
 const sync=()=>{const selected=candidates.find(a=>a.id===Number($('veh-history-entry').value));$('veh-history-value').readOnly=!!selected;if(selected)$('veh-history-value').value=vehValue(selected.value/100);$('veh-history-match').textContent=selected?'Valor financeiro: '+money(selected.value):'Registro somente técnico.';};
 $('veh-history-entry').onchange=sync;sync();
 if(fuel){const showUnit=()=>{$('veh-volume-unit').textContent=$('veh-fuel-type').value==='GNV'?'m³':'L';};$('veh-fuel-type').onchange=showUnit;showUnit();}
 $('veh-history-search').onclick=async()=>{try{const q=$('veh-history-find').value.trim();if(q.length<2)throw Error('Digite ao menos 2 caracteres.');const selected=$('veh-history-entry').value,found=await api('/vehicles/search?expenses=1&q='+encodeURIComponent(q));const old=candidates.find(a=>String(a.id)===selected);candidates=[...(old?[old]:[]),...found.filter(a=>!old||old.id!==a.id)];$('veh-history-entry').innerHTML=opts(vehSearchOptions(r,candidates),'id','label',selected,'Somente registro técnico (sem vínculo)');$('veh-history-match').textContent=found.length+' despesa(s) encontrada(s). Selecione o vínculo desejado.';}catch(e){$('veh-history-match').textContent=e.message;}};
}
function drawVehReport(r){
 const d=r.detail,v=d.vehicle,s=d.summary;
 $('veh-body').innerHTML='<section class="panel veh-report"><div class="panel-head"><div><h2>Relatório de '+esc(vehName(v))+'</h2><p>'+esc([d.range?.from?vehMonth(d.range.from):r.range.from?vehMonth(r.range.from):'Início do histórico',r.range.to?vehMonth(r.range.to):'Última competência'].join(' a '))+'</p></div><div class="actions no-print"><button class="secondary" id="veh-csv">Exportar lançamentos CSV</button><button class="secondary" id="veh-tech-csv">Exportar histórico CSV</button><button class="primary" id="veh-print">Imprimir visão</button><button class="primary" id="veh-pdf">Gerar PDF</button></div></div><div class="table-wrap"><table class="work-table"><thead><tr><th>Categoria / subcategoria</th><th class="num">Efetivado</th><th class="num">Programado</th><th class="num">Despesas</th><th class="num">Receitas</th></tr></thead><tbody>'+d.breakdown.map(x=>'<tr><td>'+esc((x.category||'Sem categoria')+' / '+x.subcategory)+'</td><td class="num">'+money(x.paid)+'</td><td class="num">'+money(x.planned)+'</td><td class="num">'+money(x.expenses)+'</td><td class="num">'+money(x.income)+'</td></tr>').join('')+'<tr class="work-report-total"><td>TOTAL</td><td class="num">'+money(s.paid)+'</td><td class="num">'+money(s.planned)+'</td><td class="num">'+money(s.expenses)+'</td><td class="num">'+money(s.income)+'</td></tr></tbody></table></div></section>'+
 vehOverview(d)+'<section class="panel veh-report"><h2>Detalhamento dos lançamentos</h2><div class="table-wrap"><table class="work-table veh-ledger"><thead><tr><th>Competência / pagamento</th><th>Descrição</th><th>Categoria</th><th>Conta</th><th>Veículo / vínculo</th><th>Situação</th><th class="num">Valor</th></tr></thead><tbody>'+d.items.map(x=>vehLedgerRow(x,r,false)).join('')+'</tbody></table></div></section><section class="panel veh-report"><h2>Abastecimentos</h2>'+vehHistoryTable(d.fuel,'fuel',false)+'</section><section class="panel veh-report"><h2>Manutenções</h2>'+vehHistoryTable(d.maintenance,'maintenance',false)+'</section>';
 if(v.Eletrico)$('veh-body').innerHTML+=rechargeHtml(d,false);
 $('veh-print').onclick=()=>window.print();
 $('veh-pdf').onclick=()=>specializedPdfDialog('vehicles','Relatório de veículos',vehName(v)+' · '+(r.range.from?vehMonth(r.range.from):'Início')+' a '+(r.range.to?vehMonth(r.range.to):'Fim'),'Custos, manutenção, consumo e indicadores de abastecimento ou recarga.',{id:v.VeiculoId,from:r.range.from||'',to:r.range.to||''});
 $('veh-csv').onclick=()=>invCsv('MCA-Veiculo-'+v.VeiculoId,['Competência','Pagamento','Descrição','Tipo','Categoria','Subcategoria','Conta','Veículo','Vínculo','Situação','Valor (R$)'],d.items.map(x=>[vehMonth(x.period),datefmt(x.date),x.description,x.type===2?'Despesa':'Receita',x.category,x.subcategory,x.account,vehName(v),vehMode[x.mode],x.paid?'Efetivado':'Programado',workValue(x.value/100)]));
 $('veh-tech-csv').onclick=()=>invCsv('MCA-Veiculo-Historico-'+v.VeiculoId,['Tipo','Data','Descrição','Odômetro','Volume','Unidade','Tanque','Valor (R$)','Lançamento financeiro','Próxima data','Próximo km','Observação'],[...d.fuel.map(x=>[x.extra?(x.origin==='third-party'?'Abastecimento avulso (terceiro)':'Abastecimento avulso'):'Abastecimento',datefmt(x.date),x.fuel,vehValue(x.odometer),vehValue(x.liters),x.unit==='?'?'':x.unit,x.full===null?'Não informado':x.full?'Cheio':'Parcial',x.value==null?'':workValue(x.value/100),x.entryId,'','',x.notes]),...d.maintenance.map(x=>['Manutenção',datefmt(x.date),x.type+' / '+x.description,vehValue(x.odometer),'','','',x.value==null?'':workValue(x.value/100),x.entryId,datefmt(x.nextDate),vehValue(x.nextKm),x.notes])]);
}

api('/session').then(showApp).catch(showLogin);

// Card dashboard: statements are views of the existing accounts, never a second ledger.
const cardCloseLabels={closed:'Fechada',review:'Revisar fechamento',awaiting:'Aguardando fechamento',open:'Aberta'};
const cardPayLabels={credit:'Crédito',paid:'Quitada',none:'Sem saldo',overdue:'Vencida',partial:'Parcial',unpaid:'A pagar'};
const cardStatus=(v)=>'<span class="card-status '+(v.closeState==='closed'?'ok':v.closeState==='review'?'attention':'neutral')+'">'+esc(cardCloseLabels[v.closeState]||'Aberta')+'</span> <span class="card-status '+(['paid','credit'].includes(v.paymentState)?'ok':v.paymentState==='overdue'?'attention':'neutral')+'">'+esc(cardPayLabels[v.paymentState]||'A pagar')+'</span>';
const cardMoneyInput=c=>(c/100).toFixed(2).replace('.',',');
function drawCards(r){
 const active=r.accounts.filter(x=>x.ativo),visible=active.length?active:r.accounts,chosen=r.accounts.find(x=>String(x.id)===String(cardAccount))||visible[0],canonical=r.basis==='exibicao';
 if(chosen)cardAccount=String(chosen.id);
 const monthLabel=monthfmt(r.start),sum=field=>visible.reduce((n,a)=>n+(a.months[0][field]||0),0),invoiceSum=field=>visible.reduce((n,a)=>n+(a.months[0].invoice[field]||0),0),future=visible.reduce((n,a)=>n+a.futureExpenses,0);
 const accountButton=a=>{const m=a.months[0],v=m.invoice;return '<article class="panel card-overview '+(chosen?.id===a.id?'card-selected':'')+'" style="--cc:'+color(a.cor)+'"><div class="panel-head"><div><div class="card-type">'+esc(a.tipo||'Conta cartão')+(a.ativo?'':' · Inativa')+'</div><h2>'+esc(a.nome)+'</h2></div><span class="card-glyph">'+(catalogThumb('accounts',a.id,'acct-thumb')||svg('cards'))+'</span></div><div class="card-primary"><small>A pagar até '+esc(monthLabel)+'</small><strong class="'+(v.remaining?'red-text':'green-text')+'">'+money(v.remaining)+'</strong></div><div class="card-facts"><span>Compras do mês<b>'+money(m.despesas)+'</b></span><span>Pagamentos efetivados<b class="green-text">'+money(v.paid)+'</b></span><span>Após programados<b>'+money(v.projected)+'</b></span><span>Parcelas futuras<b>'+money(a.futureInstallments)+'</b></span></div>'+(canonical?'<div class="card-status-line">'+cardStatus(v)+(v.due?'<small>Venc. '+datefmt(v.due)+'</small>':'')+'</div>':'')+'<button class="'+(chosen?.id===a.id?'primary':'secondary')+' full" data-card="'+a.id+'">Ver detalhes</button></article>';};
 $('content').innerHTML=heading('Cartões e faturas','Acompanhe compras, fechamento, pagamentos e antecipações por cartão.','<button class="secondary" id="cards-accounts">Gerenciar contas</button>')+
 '<section class="panel cards-controls no-print"><div class="filters"><label>Base da fatura<select id="cards-basis"><option value="exibicao">Fatura (exibição, se houver)</option><option value="competencia">Competência contábil (análise)</option></select></label><label>Projeção<select id="cards-months"><option value="6">6 meses</option><option value="12">12 meses</option><option value="24">24 meses</option><option value="36">36 meses</option></select></label><span class="muted cards-period">A partir de '+esc(monthLabel)+'</span></div></section>'+
 (chosen?'<div class="kpis cards-kpis">'+kpi('Compras do mês',sum('despesas'),'Não inclui pagamento de fatura','red','↗')+kpi('Pagamentos efetivados',invoiceSum('paid'),'Por conta e avulsos vinculados à fatura','green','↙')+kpi('A pagar acumulado',invoiceSum('remaining'),'Até a fatura selecionada','red','≈')+kpi('Despesas futuras',future,'Todos os meses seguintes','','↗')+'</div>'+
 '<div class="cards-overview">'+visible.map(accountButton).join('')+'</div>'+
 '<section class="panel card-statement" id="selected-card"><div class="panel-head"><div><h2 class="catalog-name">'+catalogThumb('accounts',chosen.id,'acct-thumb')+esc(chosen.nome)+'</h2><p>'+money(chosen.futureInstallments)+' em parcelas futuras'+(chosen.cycle?' · corte dia '+chosen.cycle.cutoff+' · venc. dia '+chosen.cycle.due:' · ciclo ainda não configurado')+'</p></div><div class="actions no-print"><button id="card-cycle" class="secondary">Configurar ciclo</button><button id="card-purchase" class="secondary" '+(!chosen.ativo?'disabled':'')+'>＋ Compra</button><button id="card-payment" class="primary" '+(!chosen.ativo||!canonical?'disabled':'')+'>＋ Registrar pagamento</button></div></div>'+
 '<div class="filters no-print"><label>Conta<select id="card-selected">'+opts(r.accounts.map(a=>({...a,nome:a.nome+(a.ativo?'':' (inativa)')})),'id','nome',chosen.id,'Selecione')+'</select></label><div class="card-export-actions"><button class="secondary" id="card-csv">CSV da projeção</button><button class="secondary" id="card-print">Imprimir / PDF</button></div></div>'+
 (!canonical?'<div class="notice">Modo de análise contábil. Para fechar, pagar ou antecipar uma fatura, volte à base Fatura.</div>':!chosen.cycle?'<div class="notice">Configure o dia de fechamento e vencimento para calcular novas compras pelo ciclo. Os lançamentos antigos continuam em suas competências.</div>':'')+
 cardProjection(chosen)+cardPaymentProjection(chosen)+cardBalanceProjection(chosen)+
 '<div class="table-wrap card-month-table"><table><thead><tr><th>Fatura</th><th>Compras</th><th>Parcelados</th><th>Total da fatura</th><th>Pagos</th><th>Programados</th><th>A pagar</th><th>Após programados</th><th>Saldo projetado</th><th>Status</th><th></th></tr></thead><tbody>'+chosen.months.map(m=>{const v=m.invoice;return '<tr><td><strong>'+esc(monthfmt(m.period))+'</strong>'+(v.due?'<small class="cell-sub">'+datefmt(v.due)+'</small>':'')+'</td><td class="amount">'+money(m.despesas)+'</td><td class="amount">'+money(m.parcelados)+'</td><td class="amount">'+money(v.total)+'</td><td class="amount green-text">'+money(v.paid)+'</td><td class="amount">'+money(v.scheduled)+'</td><td class="amount '+(v.remaining?'red-text':'green-text')+'">'+money(v.remaining)+'</td><td class="amount">'+money(v.projected)+'</td><td class="amount '+cardBalanceTextClass(m.saldoProjetado)+'">'+money(m.saldoProjetado)+'</td><td>'+(canonical?cardStatus(v):esc(cardPayLabels[v.paymentState]))+'</td><td><button class="link-btn" data-card-month="'+m.period+'">Detalhar</button></td></tr>';}).join('')+'</tbody></table></div>'+
 '<p class="muted">O saldo a pagar inclui o saldo anterior e os pagamentos efetivados. O valor após programados considera também os pagamentos previstos, por conta ou avulsos. Não some os saldos de meses diferentes.</p>'+
 (chosen.futureBeyondRange?'<p class="muted">Além dos meses exibidos, há '+money(chosen.futureBeyondRange)+' em despesas registradas.</p>':'')+
 (chosen.legacyCount?'<div class="notice">'+chosen.legacyCount+' transferência(s) antiga(s) sem vínculo envolvem esta conta. Confira a direção dos registros antigos.</div>':'')+
 '<div id="card-detail"></div></section>':'<section class="panel empty">Nenhuma conta de cartão de crédito encontrada. Cadastre ou edite uma conta com o tipo Crédito ou Cartão de crédito.</section>');
 $('cards-accounts').onclick=()=>navigate('accounts');$('cards-basis').value=cardBasis;$('cards-months').value=String(cardMonths);
 $('cards-basis').onchange=()=>{cardBasis=$('cards-basis').value;cardDetail='';render();};$('cards-months').onchange=()=>{cardMonths=Number($('cards-months').value);render();};
 if(!chosen)return;
 $('card-selected').onchange=()=>{if($('card-selected').value){cardAccount=$('card-selected').value;cardDetail='';drawCards(r);}};
 document.querySelectorAll('[data-card]').forEach(el=>el.onclick=()=>{cardAccount=el.dataset.card;cardDetail='';drawCards(r);$('selected-card').scrollIntoView({block:'start',behavior:'smooth'});});
 document.querySelectorAll('[data-card-month]').forEach(el=>el.onclick=()=>{cardDetail=el.dataset.cardMonth;drawCardDetail(chosen,r);$('card-detail').scrollIntoView({block:'start',behavior:'smooth'});});
 $('card-cycle').onclick=()=>cardCycleDialog(chosen);
 $('card-purchase').onclick=()=>chosen.cycle?cardPurchaseDialog(chosen):cardCycleDialog(chosen);
 $('card-payment').onclick=()=>cardPaymentDialog(chosen,chosen.months.find(x=>x.period===cardDetail)||chosen.months[0],r);
 $('card-print').onclick=()=>window.print();
 $('card-csv').onclick=()=>invCsv('MCA-faturas-'+chosen.id+'-'+r.start,['Competência','Fechamento','Vencimento','Compras','Parcelados','Estornos/outros créditos','Total fatura','Pagamentos efetivados','Programados','Avulsos efetivados (incluídos nos pagos)','Avulsos programados (incluídos nos programados)','A pagar acumulado','Após programados','Saldo projetado (+ crédito / − dívida)','Crédito','Fechamento registrado','Valor operadora','Diferença no fechamento','Situação'],chosen.months.map(m=>{const v=m.invoice;return [datefmt(m.period),v.closing?datefmt(v.closing):'',v.due?datefmt(v.due):'',...[m.despesas,m.parcelados,v.refunds,v.total,v.paid,v.scheduled,v.externalPaid,v.externalScheduled,v.remaining,v.projected,m.saldoProjetado,v.credit].map(invCsvValue),canonical?cardCloseLabels[v.closeState]:'Análise contábil',invCsvValue(v.closure?.reported),invCsvValue(v.difference),cardPayLabels[v.paymentState]];}));
 drawCardDetail(chosen,r);
}
function cardProjection(a){
 const max=Math.max(1,...a.months.map(m=>m.despesas));
 return '<div class="card-projection"><div class="panel-head"><div><h3>Compras e parcelas por mês</h3><p>Azul-turquesa: despesas não parceladas. Laranja com listras: parcelas.</p></div></div><div class="card-chart-legend"><span><i class="card-other-key"></i> Não parcelados</span><span><i class="card-installment-key"></i> Parcelados</span></div><div class="card-chart-scroll"><div class="card-column-chart" style="--columns:'+a.months.length+'">'+a.months.map(m=>'<button type="button" class="card-column" data-card-month="'+m.period+'" aria-label="'+esc(monthfmt(m.period)+' — '+money(m.despesas)+', não parcelados '+money(Math.max(0,m.despesas-m.parcelados))+', parcelados '+money(m.parcelados))+'"><span class="card-column-value">'+money(m.despesas)+'</span><span class="card-column-track"><span class="card-column-bar card-other-bar" style="height:'+m.despesas/max*100+'%"><i class="card-installment-bar" style="height:'+(m.despesas?m.parcelados/m.despesas*100:0)+'%"></i></span></span><span>'+esc(datefmt(m.period))+'</span></button>').join('')+'</div></div></div>';
}
function cardPaymentProjection(a){
 const max=Math.max(1,...a.months.map(m=>m.invoice.paid+m.invoice.scheduled));
 return '<div class="card-projection card-pay-projection"><div class="panel-head"><div><h3>Pagamentos por fatura</h3><p>Pagamentos por conta e avulsos, agrupados pela fatura de destino (não pelo mês de débito bancário).</p></div></div><div class="card-chart-legend"><span><i class="card-paid-key"></i> Efetivados</span><span><i class="card-scheduled-key"></i> Programados</span></div><div class="card-chart-scroll"><div class="card-column-chart" style="--columns:'+a.months.length+'">'+a.months.map(m=>{const v=m.invoice,total=v.paid+v.scheduled;return '<button type="button" class="card-column" data-card-month="'+m.period+'" aria-label="'+esc(monthfmt(m.period)+' — '+money(v.paid)+' efetivados; '+money(v.scheduled)+' programados')+'"><span class="card-column-value">'+money(total)+'</span><span class="card-column-track"><span class="card-column-bar card-scheduled-bar" style="height:'+total/max*100+'%"><i class="card-paid-bar" style="height:'+(total?v.paid/total*100:0)+'%"></i></span></span><span>'+esc(datefmt(m.period))+'</span></button>';}).join('')+'</div></div></div>';
}
const cardBalanceTextClass=value=>value>0?'green-text':value<0?'red-text':'';
function cardBalanceProjection(a){
 const max=Math.max(1,...a.months.map(m=>Math.abs(m.saldoProjetado)));
 return '<div class="card-projection card-balance-projection"><div class="panel-head"><div><h3>Saldo projetado mês a mês</h3><p>Saldo acumulado ao fim de cada competência, considerando compras, parcelas, créditos e pagamentos registrados (efetivados ou programados).</p></div></div>'+
 '<div class="card-chart-legend"><span><i class="card-balance-positive-key"></i> Saldo positivo (crédito)</span><span><i class="card-balance-negative-key"></i> Saldo negativo (dívida)</span><span><i class="card-balance-zero-key"></i> Saldo zero</span></div>'+
 '<div class="card-chart-scroll"><div class="card-column-chart" style="--columns:'+a.months.length+';--print-columns:'+Math.min(12,a.months.length)+'">'+a.months.map(m=>{
  const value=m.saldoProjetado,kind=value>0?'positive':value<0?'negative':'zero',description=monthfmt(m.period)+' — saldo projetado '+money(value)+(value>0?' (crédito)':value<0?' (dívida)':' (zero)');
  return '<button type="button" class="card-column card-balance-'+kind+'" data-card-month="'+m.period+'" aria-label="'+esc(description)+'" title="'+esc(description)+'"><span class="card-column-value">'+money(value)+'</span><span class="card-column-track"><span class="card-column-bar card-balance-'+kind+'-bar" style="height:'+Math.abs(value)/max*100+'%"></span></span><span>'+esc(datefmt(m.period))+'</span></button>';
 }).join('')+'</div></div></div>';
}
function drawCardDetail(a,r){
 const m=a.months.find(x=>x.period===cardDetail)||a.months[0],v=m.invoice,canonical=r.basis==='exibicao';cardDetail=m.period;
 document.querySelectorAll('.card-column').forEach(el=>el.classList.toggle('card-col-active',el.dataset.cardMonth===m.period));
 const rows=m.items.map(x=>'<tr><td>'+esc(x.descricao)+(x.parcela?'<div class="cell-sub">Parcela '+x.parcela+'/'+x.totalParcelas+'</div>':'')+(x.compra?'<div class="cell-sub">Compra em '+datefmt(x.compra)+'</div>':'')+(x.external?'<div class="cell-sub">Sem conta de origem'+(x.observacao?' · '+esc(x.observacao):'')+'</div>':x.tipo===3?'<div class="cell-sub">'+esc(x.contaOrigem||'')+' → '+esc(x.contaDestino||'')+'</div>':'')+'</td><td>'+esc(x.categoria||'—')+'</td><td>'+datefmt(x.pagamento)+'</td><td><span class="pill '+(x.efetivado?'paid':'unpaid')+'">'+(x.efetivado?'Efetivado':'Programado')+'</span></td><td class="amount '+(x.entrada?'green-text':'red-text')+'">'+(x.entrada?'+ ':'− ')+money(x.valor)+'</td><td class="no-print">'+(canonical&&x.entrada&&(x.external||x.tipo===3&&!x.legacy)?'<div class="card-payment-actions"><button class="link-btn" data-card-date-payment="'+x.id+'">'+(x.efetivado?'Alterar data':'Efetivar / antecipar')+'</button><button class="link-btn" data-card-move-payment="'+x.id+'">Mover fatura</button>'+(x.external?'<button class="link-btn" data-card-edit-external="'+x.id+'">Editar</button><button class="link-btn" data-card-cancel-external="'+x.id+'">Cancelar</button>':'')+'</div>':'')+'</td></tr>').join('');
 const hasFuture=a.months.some(x=>x.period>m.period&&x.items.some(l=>l.tipo===2&&l.parcela!=null&&!l.efetivado));
 $('card-detail').innerHTML='<div class="panel-head card-detail-head"><div><h2>Fatura · '+esc(monthfmt(m.period))+'</h2><p>'+m.items.length+' movimentação(ões)'+(v.closing?' · Corte '+datefmt(v.closing):'')+(v.due?' · Vencimento '+datefmt(v.due):'')+'</p>'+(canonical?'<div class="card-status-line">'+cardStatus(v)+'</div>':'')+'</div><div class="actions no-print"><button class="secondary" id="card-see-tx">Ver lançamentos</button><button class="secondary" id="card-detail-csv">CSV da fatura</button>'+(canonical?'<button class="secondary" id="card-close">'+(v.closure?'Reabrir fatura':'Fechar / conferir')+'</button><button class="secondary" id="card-advance" '+(!hasFuture||!a.ativo||v.closure?'disabled':'')+'>Antecipar parcelas</button><button class="primary" id="card-detail-pay" '+(!a.ativo?'disabled':'')+'>Pagar fatura</button>':'')+'</div></div>'+
 '<div class="card-detail-summary card-invoice-summary"><div><small>Saldo anterior (+ crédito / − dívida)</small><strong>'+money(v.priorBalance)+'</strong></div><div><small>Compras e outras saídas</small><strong>'+money(m.despesas+m.transferenciasSaida)+'</strong></div><div><small>Estornos / outros créditos</small><strong class="green-text">'+money(v.refunds)+'</strong></div><div><small>Total da fatura antes dos pagamentos</small><strong>'+money(v.total)+'</strong></div><div><small>Pagamentos efetivados</small><strong class="green-text">'+money(v.paid)+'</strong>'+(v.externalPaid?'<small>Avulsos: '+money(v.externalPaid)+'</small>':'')+'</div><div><small>Pagamentos programados</small><strong>'+money(v.scheduled)+'</strong>'+(v.externalScheduled?'<small>Avulsos: '+money(v.externalScheduled)+'</small>':'')+'</div><div class="card-debt-highlight"><small>A pagar</small><strong class="'+(v.remaining?'red-text':'green-text')+'">'+money(v.remaining)+'</strong></div><div><small>Saldo projetado (+ crédito / − dívida)</small><strong class="'+cardBalanceTextClass(m.saldoProjetado)+'">'+money(m.saldoProjetado)+'</strong><small>A pagar após programados: '+money(v.projected)+'</small></div></div>'+
 (v.credit?'<div class="notice">Crédito de '+money(v.credit)+' nesta competência. O excedente é carregado para as seguintes.</div>':'')+
 (v.closure?'<div class="card-close-record '+(v.closeState==='review'?'attention':'')+'"><strong>Fechamento conferido em '+datefmt(v.closure.closedOn)+'</strong><div>Operadora: '+money(v.closure.reported)+' · Sistema no fechamento: '+money(v.closure.systemTotal)+' ('+(v.closure.mode==='remaining'?'saldo a pagar':'total antes dos pagamentos')+') · Diferença: '+money(v.difference)+'</div>'+(v.revised?'<small>Os lançamentos ou o saldo anterior mudaram após o fechamento. Reabra e confira novamente.</small>':v.difference?'<small>Diferença não conciliada. Registre os ajustes reais nos lançamentos antes de reabrir/conferir.</small>':'<small>Valores conciliados. Os pagamentos posteriores não alteram o registro do fechamento.</small>')+'</div>':'')+
 '<p class="muted">Pagar a fatura não altera as competências das compras. Pagamentos avulsos abatem a dívida do cartão sem saída em conta de origem. Antecipar parcelas muda a competência das parcelas escolhidas, sem retirar dinheiro da conta bancária.</p>'+
 (rows?'<div class="table-wrap"><table><thead><tr><th>Descrição</th><th>Categoria</th><th>Pagamento</th><th>Status</th><th>Valor</th><th class="no-print"></th></tr></thead><tbody>'+rows+'</tbody></table></div>':'<div class="empty">Nenhuma movimentação nesta competência.</div>');
 $('card-see-tx').onclick=()=>{filters={...ledgerFilterDefaults(),account:String(a.id)};txPresetId='';txDisplay=canonical;txRange='month';$('period').value=m.period;navigate('transactions');};
 $('card-detail-csv').onclick=()=>invCsv('MCA-fatura-'+a.id+'-'+m.period,['Fatura','Competência contábil','Descrição','Categoria','Data compra','Data pagamento','Tipo','Status','Valor','Observação'],m.items.map(x=>[datefmt(m.period),datefmt(x.competencia),x.descricao,x.categoria,x.compra?datefmt(x.compra):'',x.pagamento?datefmt(x.pagamento):'',x.external?'Pagamento avulso (sem conta de origem)':x.tipo===3?(x.entrada?'Pagamento / transferência recebida':'Transferência enviada'):x.entrada?'Estorno / crédito':'Compra',x.efetivado?'Efetivado':'Programado',invCsvValue(x.entrada?x.valor:-x.valor),x.observacao||'']));
 if(canonical){
  $('card-close').onclick=()=>v.closure?cardReopen(a,m):cardCloseDialog(a,m);
  $('card-detail-pay').onclick=()=>cardPaymentDialog(a,m,r);
  $('card-advance').onclick=()=>cardAdvanceDialog(a,m);
  document.querySelectorAll('[data-card-move-payment]').forEach(e=>e.onclick=()=>cardMovePaymentDialog(a,m,m.items.find(x=>x.id===Number(e.dataset.cardMovePayment))));
  document.querySelectorAll('[data-card-date-payment]').forEach(e=>e.onclick=()=>cardPaymentDateDialog(a,m,m.items.find(x=>x.id===Number(e.dataset.cardDatePayment))));
  document.querySelectorAll('[data-card-edit-external]').forEach(e=>e.onclick=()=>cardExternalEditDialog(a,m,m.items.find(x=>x.id===Number(e.dataset.cardEditExternal))));
  document.querySelectorAll('[data-card-cancel-external]').forEach(e=>e.onclick=()=>cardExternalCancel(a,m,m.items.find(x=>x.id===Number(e.dataset.cardCancelExternal))));

 }
}
function cardCycleDialog(a){
 modal('Ciclo · '+a.nome,'<label>Dia de fechamento<input type="number" min="1" max="31" name="cutoff" required value="'+esc(a.cycle?.cutoff??'')+'"></label><label>Dia de vencimento<input type="number" min="1" max="31" name="due" required value="'+esc(a.cycle?.due??'')+'"></label><p class="wide muted">Compras no dia do fechamento ou depois entram na fatura seguinte. Se o corte for maior que o dia de vencimento, acontece no mês anterior. Meses curtos usam o último dia disponível. Alterar o ciclo não modifica lançamentos antigos; datas reais podem ser confirmadas ao fechar a fatura.</p>',async b=>{await api('/cards/'+a.id+'/cycle','PUT',{cutoff:Number(b.cutoff),due:Number(b.due)});});
}
function cardPurchaseDialog(a){
 modal('Compra no cartão · '+a.nome,'<label>Data da compra<input type="date" name="compra" max="'+dateNow()+'" value="'+dateNow()+'" required></label><label>Primeira fatura (opcional)<input type="month" name="fatura"><small class="muted">Deixe em branco para calcular pelo ciclo (dia do fechamento já pertence à próxima fatura).</small></label><label class="wide">Descrição<input name="descricao" required maxlength="200"></label><label>Valor total (R$)<input id="card-buy-value" name="valor" required inputmode="decimal"></label><label>Parcelas<input id="card-buy-count" type="number" min="1" max="360" name="parcelas" value="1" required><output id="card-buy-preview" class="installment-preview" aria-live="polite" hidden></output></label><label>Categoria'+entryCatalogField('card-buy-cat','<select name="categoria" id="card-buy-cat" required>'+opts(lookup.categories,'CategoriaId','Nome')+'</select>')+'</label><label>Subcategoria'+entryCatalogField('card-buy-sub','<select name="subcategoria" id="card-buy-sub"></select>')+'</label>'+fuelCaptureHtml()+'<label class="wide">Observação<textarea name="observacao" maxlength="1000"></textarea></label><p class="wide muted">Fechamento dia '+a.cycle.cutoff+' · vencimento dia '+a.cycle.due+'. A data de lançamento continua automática; a data da compra serve para identificar a primeira fatura.</p>',async(b,f)=>{b.valor=b.valor.replace(',','.');b.fuelCapture=readFuelCapture(f);const result=await api('/cards/'+a.id+'/purchase','POST',b);$('period').value=result.first;cardDetail=result.first;},{continueEntry:(data,form)=>{form.compra.value=data.compra;form.fatura.value=data.fatura||'';form.descricao.value='';form.valor.value='';form.parcelas.value='1';$('card-buy-cat').value='';form.observacao.value='';fuelDate.reset();update();form.subcategoria.value='';hint();refreshInstallments();form.descricao.focus();}});
 const refreshInstallments=wireInstallmentPreview($('card-buy-value'),$('card-buy-count'),$('card-buy-preview'));
 const hint=()=>{toggleFuelCapture('card-buy-cat','card-buy-sub',true);paintEntryCatalog('card-buy-cat','categories');paintEntryCatalog('card-buy-sub','subcategories');paintEntryTone(entryCatalogColor('accounts',entryCatalogRecord('accounts',a.id)),2,'card-buy-value');};const update=()=>{$('card-buy-sub').innerHTML=opts(lookup.subcategories.filter(x=>String(x.CategoriaId)===$('card-buy-cat').value),'SubCategoriaId','Nome','','Sem subcategoria');hint();};$('card-buy-cat').onchange=update;$('card-buy-sub').onchange=hint;update();const form=$('modal-form');const fuelDate=wireFuelEntryDate(form,form.compra);form.compra.onchange=fuelDate.sync;
}
function cardCloseDialog(a,m){
 const v=m.invoice,now=dateNow(),defaultClose=v.closing&&v.closing<=now?v.closing:now,defaultDue=v.due||m.period+'-01';
 modal('Fechar / conferir · '+monthfmt(m.period),'<div class="notice wide">Total antes dos pagamentos: <strong>'+money(v.total)+'</strong> · saldo a pagar agora: <strong>'+money(v.remaining)+'</strong></div><label>Fechamento real<input name="closedOn" type="date" max="'+now+'" required value="'+esc(defaultClose)+'"></label><label>Vencimento real<input name="due" type="date" required value="'+esc(defaultDue)+'"></label><label class="wide">Comparar valor da operadora com<select name="mode" id="card-close-mode"><option value="remaining">Saldo a pagar no fechamento (após pagamentos efetivados)</option><option value="total">Total antes dos pagamentos desta fatura</option></select></label><label class="wide">Valor informado pela operadora (R$)<input name="reported" id="card-reported" inputmode="decimal" required value="'+cardMoneyInput(v.remaining)+'"></label><label class="check wide"><input type="checkbox" name="alignDue"> Ajustar data de pagamento das compras ainda programadas desta fatura ao vencimento real (não altera transferências nem competências)</label><p class="wide muted">A conferência fica registrada mesmo se houver diferença. Nenhuma despesa é criada. Pagamentos posteriores não modificam o valor conferido.</p>',async (b,f)=>{b.alignDue=f.alignDue.checked;b.reported=b.reported.replace(',','.');b.period=m.period;b.revision=v.revision;await api('/cards/'+a.id+'/close','POST',b);});
 $('card-close-mode').onchange=()=>{$('card-reported').value=cardMoneyInput($('card-close-mode').value==='remaining'?v.remaining:v.total);};
}
async function cardReopen(a,m){
 if(!confirm('Reabrir esta fatura? O registro da conferência será removido, mas todos os lançamentos e pagamentos serão preservados.'))return;
 try{await api('/cards/'+a.id+'/reopen','POST',{period:m.period,revision:m.invoice.revision});toast('Fatura reaberta.');render();}catch(e){toast(e.message,true);}
}
function cardPaymentDialog(a,m,r){
 const v=m.invoice,cardIds=new Set(r.accounts.map(x=>x.id));
 const source=lookup.accounts.filter(x=>x.Ativo&&!cardIds.has(x.ContaId)),transf=lookup.categories.find(c=>/transfer[eê]ncia/i.test(c.Nome)),canLink=!!source.length&&!!lookup.categories.length;
 modal('Registrar pagamento · '+monthfmt(m.period),'<div class="notice wide">Cartão: '+esc(a.nome)+' · A pagar: <strong>'+money(v.remaining)+'</strong> · Após programados: <strong>'+money(v.projected)+'</strong></div><label class="wide">Origem do pagamento<select name="mode" id="card-pay-mode"><option value="account" '+(canLink?'':'disabled')+'>Por uma conta cadastrada (transferência)</option><option value="external">Pagamento avulso (sem vínculo com contas de origem)</option></select></label><label id="card-pay-account-label">Conta de origem<select id="card-pay-account" name="conta" required>'+opts(source,'ContaId','NomeConta')+'</select></label><label id="card-pay-category-label">Categoria de transferência<select id="card-pay-category" name="categoria" required>'+opts(lookup.categories,'CategoriaId','Nome',transf?.CategoriaId)+'</select></label><label>Valor (R$)<input name="valor" required inputmode="decimal" value="'+(v.projected?cardMoneyInput(v.projected):'')+'"></label><label>Data efetiva / prevista do pagamento<input name="pagamento" type="date" required value="'+dateNow()+'"></label><label class="check wide"><input name="allowCredit" type="checkbox"> Confirmar pagamento acima do saldo após programados (gerar crédito ou adiantamento)</label><label class="wide">Observação<textarea name="observacao" maxlength="1000" placeholder="Ex.: minha mãe pagou a fatura"></textarea></label><p id="card-pay-help" class="wide muted"></p>',async(b,f)=>{b.valor=b.valor.replace(',','.');b.allowCredit=f.allowCredit.checked;b.period=m.period;b.revision=v.revision;if(b.mode==='external'){delete b.conta;delete b.categoria;}await api('/cards/'+a.id+'/payment','POST',b);});
 const mode=$('card-pay-mode'),sync=()=>{const external=mode.value==='external';
  for(const [label,control] of [['card-pay-account-label','card-pay-account'],['card-pay-category-label','card-pay-category']]){$(label).classList.toggle('hidden',external);$(control).disabled=external;$(control).required=!external;}
  $('card-pay-help').textContent=external?'O pagamento reduz a dívida do cartão sem debitar nenhuma conta, sem receita ou transferência fictícia. As compras originais permanecem nos relatórios.':'Será criada uma transferência da conta selecionada para o cartão. As compras não serão movidas. Se já existe pagamento programado, use Efetivar / antecipar na lista, em vez de duplicar o pagamento.';
 };
 mode.value=canLink?'account':'external';mode.onchange=sync;sync();
}
function cardExternalEditDialog(a,m,l){
 modal('Editar pagamento avulso','<div class="notice wide">Pagamento sem conta de origem · '+esc(a.nome)+' · '+esc(monthfmt(m.period))+'</div><label>Valor (R$)<input name="valor" inputmode="decimal" required value="'+cardMoneyInput(l.valor)+'"></label><label>Data efetiva / prevista<input name="pagamento" type="date" required value="'+esc(l.pagamento)+'"></label><label class="wide">Observação<textarea name="observacao" maxlength="1000">'+esc(l.observacao||'')+'</textarea></label><label class="check wide"><input type="checkbox" name="allowCredit"> Confirmar aumento que gere crédito / adiantamento excedente</label><p class="wide muted">A edição ajusta somente a quitação avulsa. Nenhuma conta de origem é movimentada.</p>',async(b,f)=>{b.valor=b.valor.replace(',','.');b.allowCredit=f.allowCredit.checked;await api('/cards/'+a.id+'/payment-edit','POST',{...b,period:m.period,lancamento:l.id,revision:m.invoice.revision});});
}
async function cardExternalCancel(a,m,l){
 if(!confirm('Cancelar o pagamento avulso de '+money(l.valor)+'? A dívida da fatura voltará a incluir esse valor. Nenhuma conta bancária será movimentada.'))return;
 try{await api('/cards/'+a.id+'/payment-cancel','POST',{period:m.period,lancamento:l.id,revision:m.invoice.revision,confirmation:'CANCELAR'});toast('Pagamento avulso cancelado.');render();}catch(e){toast(e.message,true);}
}
function cardPaymentDateDialog(a,m,l){
 modal('Alterar data do pagamento','<div class="notice wide">'+esc(l.descricao)+' · '+money(l.valor)+' · data anterior '+datefmt(l.pagamento)+'</div><label class="wide">Nova data efetiva / prevista<input type="date" name="pagamento" required value="'+esc(l.efetivado?l.pagamento||dateNow():dateNow())+'"></label><p class="wide muted">'+(l.external?'A data do pagamento avulso será atualizada, sem movimentar contas.':'A data das duas pontas da transferência será atualizada.')+' A fatura e o valor continuam iguais; não será criado outro lançamento.</p>',async b=>{await api('/cards/'+a.id+'/payment-date','POST',{...b,period:m.period,lancamento:l.id,revision:m.invoice.revision});});
}
function cardMovePaymentDialog(a,m,l){
 modal('Mover pagamento para outra fatura','<div class="notice wide">'+esc(l.descricao)+' · '+money(l.valor)+' · data '+datefmt(l.pagamento)+'</div><label class="wide">Fatura de destino<input type="month" name="target" required></label><p class="wide muted">'+(l.external?'Apenas a fatura do pagamento avulso será alterada. Sua data e valor permanecem iguais.':'Apenas a competência das duas pontas da transferência será alterada. A data e o valor do débito bancário não mudam.')+' Se um fechamento anterior for afetado, ele poderá precisar de nova conferência.</p>',async b=>{await api('/cards/'+a.id+'/payment-move','POST',{...b,period:m.period,lancamento:l.id,revision:m.invoice.revision});});
}
function cardAdvanceDialog(a,m){
 const candidates=a.months.filter(x=>x.period>m.period).flatMap(x=>x.items.filter(l=>l.tipo===2&&l.parcela!=null&&!l.efetivado).map(l=>({...l,blocked:!!x.invoice.closure||!!(x.invoice.paid+x.invoice.scheduled)})));
 const eligible=candidates.filter(x=>!x.blocked);if(!eligible.length){toast('Não há parcelas futuras elegíveis no intervalo exibido. Confira faturas fechadas ou com pagamentos.',true);return;}
 const due=m.invoice.due|| (dateNow().slice(0,7)===m.period?dateNow():m.period+'-01');let preview=null,sequence=0;
 modal('Antecipar parcelas · '+monthfmt(m.period),'<p class="wide muted">Selecione as parcelas e informe o valor que cada uma terá na fatura de destino. A competência e os relatórios serão atualizados; o pagamento bancário é separado.</p><label class="wide">Como definir os valores<select id="card-adv-mode"><option value="individual">Valor de cada parcela (individual)</option><option value="keep">Manter os valores originais</option><option value="total">Informar total e ratear desconto</option></select></label><label class="check wide"><input id="card-adv-all" type="checkbox"> Selecionar todas as elegíveis</label><div class="wide card-advance-list">'+candidates.map(l=>'<div class="card-advance-row"><input type="checkbox" id="card-adv-check-'+l.id+'" data-card-advance-id="'+l.id+'" '+(l.blocked?'disabled':'')+' aria-label="Selecionar '+esc(l.descricao)+'"><label for="card-adv-check-'+l.id+'"><strong>'+esc(l.descricao)+'</strong><small>'+esc(monthfmt(l.period))+' · '+(l.blocked?'Fatura fechada ou com pagamento':'Parcela '+l.parcela+'/'+l.totalParcelas)+'</small></label><div class="card-advance-value"><small>Original: '+money(l.valor)+'</small><label class="card-advance-new">Novo valor (R$)<input type="text" inputmode="decimal" id="card-adv-value-'+l.id+'" aria-label="Novo valor da parcela '+l.parcela+'" value="'+cardMoneyInput(l.valor)+'" disabled></label></div></div>').join('')+'</div><label class="wide">Nova data das parcelas<input name="pagamento" id="card-adv-date" type="date" required value="'+esc(due)+'"></label><label class="wide hidden" id="card-adv-total-label">Total com desconto (R$)<input id="card-adv-total" inputmode="decimal" placeholder="Total das selecionadas"></label><div class="wide card-advance-totals" id="card-adv-live"></div><button type="button" id="card-adv-preview" class="secondary wide">Calcular prévia</button><div id="card-adv-result" class="wide"></div>',async()=>{if(!preview)throw Error('Calcule e confira a prévia antes de confirmar.');await api('/cards/'+a.id+'/advance-apply','POST',{...payload(),fingerprint:preview.fingerprint});});
 const checkboxes=()=>[...document.querySelectorAll('[data-card-advance-id]')];
 const selectedIds=()=>checkboxes().filter(x=>x.checked&&!x.disabled).map(x=>Number(x.dataset.cardAdvanceId));
 const val=id=>$('card-adv-value-'+id).value.trim().replace(',','.');
 const payload=()=>{
  const ids=selectedIds(),mode=$('card-adv-mode').value,b={ids,target:m.period,pagamento:$('card-adv-date').value};
  if(mode==='individual')b.values=ids.map(id=>({id,valor:val(id)}));
  if(mode==='total')b.total=$('card-adv-total').value.trim().replace(',','.');
  return b;
 };
 const inputCents=s=>{if(!/^\d+(?:\.\d{1,2})?$/.test(s))return null;const x=Math.round(Number(s)*100);return Number.isSafeInteger(x)&&x>0?x:null;};
 const updateTotals=()=>{
  const ids=selectedIds(),mode=$('card-adv-mode').value,original=candidates.filter(l=>ids.includes(l.id)).reduce((n,l)=>n+l.valor,0),amounts=mode==='individual'?ids.map(id=>inputCents(val(id))):mode==='total'?[inputCents($('card-adv-total').value.trim().replace(',','.'))]:[original];
  const known=ids.length&&amounts.every(x=>x!==null),total=known?amounts.reduce((n,x)=>n+x,0):null,delta=total==null?null:original-total;
  $('card-adv-live').innerHTML='<div><small>Selecionadas</small><strong>'+ids.length+'</strong></div><div><small>Original</small><strong>'+money(original)+'</strong></div><div><small>Novo total</small><strong>'+(total==null?'—':money(total))+'</strong></div><div><small>'+(delta!=null&&delta<0?'Acréscimo':'Desconto')+'</small><strong class="'+(delta>0?'green-text':delta<0?'red-text':'')+'">'+(delta==null?'—':money(Math.abs(delta)))+'</strong></div>';
 };
 const updateFields=()=>{
  const mode=$('card-adv-mode').value;
  $('card-adv-total-label').classList.toggle('hidden',mode!=='total');
  for(const c of checkboxes()){$('card-adv-value-'+c.dataset.cardAdvanceId).disabled=mode!=='individual'||!c.checked||!!c.disabled;}
  updateTotals();
 };
 const invalidate=()=>{preview=null;sequence++;$('card-adv-result').innerHTML='';$('save-modal').disabled=true;updateFields();};
 $('save-modal').textContent='Confirmar antecipação';$('save-modal').disabled=true;
 $('card-adv-all').onchange=()=>{for(const c of checkboxes())if(!c.disabled)c.checked=$('card-adv-all').checked;invalidate();};
 checkboxes().forEach(x=>{x.onchange=invalidate;$('card-adv-value-'+x.dataset.cardAdvanceId).oninput=invalidate;});
 $('card-adv-mode').onchange=invalidate;$('card-adv-date').onchange=invalidate;$('card-adv-total').oninput=invalidate;updateFields();
 $('card-adv-preview').onclick=async()=>{invalidate();const seq=sequence,target=$('card-adv-result'),button=$('card-adv-preview');button.disabled=true;try{const data=payload();if($('card-adv-mode').value==='total'&&!data.total)throw Error('Informe o total com desconto.');const p=await api('/cards/'+a.id+'/advance-preview','POST',data);if(seq!==sequence||$('card-adv-result')!==target)return;preview=p;target.innerHTML='<div class="notice"><strong>'+p.count+' parcela(s) · Original '+money(p.beforeTotal)+' → '+money(p.afterTotal)+' · '+(p.discount>=0?'Desconto ':'Acréscimo ')+money(Math.abs(p.discount))+'</strong></div><div class="table-wrap"><table><thead><tr><th>Descrição</th><th>Anterior</th><th>Novo</th></tr></thead><tbody>'+p.items.map(x=>'<tr><td>'+esc(x.before.descricao)+'</td><td>'+esc(datefmt(x.before.exibicao||x.before.competencia))+' · '+money(x.before.valor)+'</td><td>'+esc(datefmt(x.after.competencia))+' · '+money(x.after.valor)+'</td></tr>').join('')+'</tbody></table></div>';$('save-modal').disabled=false;}catch(e){if(seq===sequence&&$('card-adv-result')===target)target.innerHTML='<div class="notice">'+esc(e.message)+'</div>';}finally{if($('card-adv-preview')===button)button.disabled=false;}};
}

// v0.6 — one hierarchical report replaces the former independent category lists.
// The server totals by ID; the client only controls order and visibility.
const reportTreeCollapsed=new Set();
let reportTreeSort='despesas';
const treeKey=v=>v==null?'none':String(v);
const treeResult=v=>v.receitas-v.despesas;
function sortedReportTree(tree){
 const cmp=(a,b)=>{
  const label=()=>String(a.name).localeCompare(String(b.name),'pt-BR',{sensitivity:'base'});
  if(reportTreeSort==='nome')return label();
  if(reportTreeSort==='receitas')return b.receitas-a.receitas||label();
  if(reportTreeSort==='resultado')return treeResult(b)-treeResult(a)||label();
  return b.despesas-a.despesas||b.receitas-a.receitas||label();
 };
 return [...tree].sort(cmp).map(p=>({...p,children:[...p.children].sort(cmp)}));
}
function treeMoneyCells(row){
 const result=treeResult(row);
 return '<td data-label="Receitas" class="tree-amount '+(row.receitas?'green-text':'tree-zero')+'">'+money(row.receitas)+'</td><td data-label="Despesas" class="tree-amount '+(row.despesas?'expense-text':'tree-zero')+'">'+money(row.despesas)+'</td><td data-label="Resultado" class="tree-amount '+(result>0?'green-text':result<0?'red-text':'tree-zero')+'">'+money(result)+'</td>';
}
function treeDetailButton(category,child){
 const c=treeKey(category.id),s=child?treeKey(child.id):'all',row=child||category;
 return '<button type="button" class="tree-detail-btn no-print" data-tree-detail="'+esc(c+':'+s)+'" title="'+esc('Ver lançamentos de '+row.name)+'" aria-label="'+esc('Ver '+row.count+' lançamentos de '+row.name)+'">'+row.count+' <span aria-hidden="true">↗</span></button>';
}
// Build readable tints of the registered category color. Target luminance keeps
// the hierarchy consistent even for very light, very dark or saturated colors.
function reportCategoryPalette(value){
 const hex=color(value),rgb=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
 const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
 const toHex=a=>'#'+a.map(v=>Math.round(v).toString(16).padStart(2,'0')).join('');
 const luminance=a=>a.map(v=>{const x=v/255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4;}).reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0);
 const tint=mix(rgb,[100,112,132],.32),baseLum=luminance(tint);
 const shade=target=>{
  const end=target>baseLum?[255,255,255]:[0,0,0];
  let lo=0,hi=1;
  for(let i=0;i<20;i++){
   const mid=(lo+hi)/2,lum=luminance(mix(tint,end,mid));
   if((target>baseLum&&lum<target)||(target<=baseLum&&lum>target))lo=mid;else hi=mid;
  }
  return toHex(mix(tint,end,(lo+hi)/2));
 };
 return {
  dark:{parent:shade(.024),childA:shade(.038),childB:shade(.055),accent:shade(.48)},
  light:{parent:shade(.73),childA:shade(.86),childB:shade(.94),accent:shade(.078)}
 };
}
function reportCategoryStyle(value){
 const palette=reportCategoryPalette(value);
 return ['dark','light'].flatMap(theme=>[['parent','parent'],['child-a','childA'],['child-b','childB'],['accent','accent']].map(([name,key])=>'--tree-'+theme+'-'+name+':'+palette[theme][key])).join(';');
}
function reportTreeTable(r){
 const groups=sortedReportTree(r.categoryTree||[]),sum=r.summary;
 const body=groups.map(category=>{
  const k=treeKey(category.id),open=!reportTreeCollapsed.has(k),children=category.children;
  const parent='<tr class="tree-parent"><th scope="row"><div class="tree-cell"><button class="tree-toggle" type="button" data-tree-toggle="'+esc(k)+'" aria-expanded="'+open+'" title="'+(open?'Recolher':'Expandir')+' '+esc(category.name)+'"><span class="tree-chevron" aria-hidden="true"></span><i class="tree-category-color" style="--category:'+color(category.color)+'"></i>'+catalogThumb('categories',category.id,'small-thumb')+'<span class="tree-parent-name">'+esc(category.name)+'</span></button><span class="tree-child-count">'+children.length+' '+(children.length===1?'subcategoria':'subcategorias')+'</span>'+treeDetailButton(category)+'</div></th>'+treeMoneyCells(category)+'</tr>';
  const details=children.map((child,i)=>'<tr class="tree-child '+(i===children.length-1?'tree-child-last':'')+'" data-tree-parent="'+esc(k)+'"'+(open?'':' hidden')+'><th scope="row"><div class="tree-cell"><span class="tree-branch" aria-hidden="true"></span>'+catalogThumb('subcategories',child.id,'small-thumb')+'<span class="tree-child-name '+(child.id==null?'uncategorized':'')+'">'+esc(child.name)+'</span>'+treeDetailButton(category,child)+'</div></th>'+treeMoneyCells(child)+'</tr>').join('');
  return '<tbody class="tree-group" style="'+reportCategoryStyle(category.color)+'">'+parent+details+'</tbody>';
 }).join('');
 if(!groups.length)return '<div class="empty">Nenhuma receita ou despesa no período selecionado.</div>';
 return '<div class="table-wrap report-tree-wrap"><table class="report-tree-table" role="table"><thead><tr><th scope="col">Categoria / subcategoria</th><th scope="col">Receitas</th><th scope="col">Despesas</th><th scope="col">Resultado</th></tr></thead>'+body+'<tfoot><tr><th scope="row">TOTAL GERAL</th>'+treeMoneyCells(sum)+'</tr></tfoot></table></div>';
}
function reportCategoryTree(r){
 const groups=r.categoryTree||[];
 return '<section class="panel report-section report-tree-section"><div class="panel-head tree-heading"><div><h2>Totais por categoria e subcategoria</h2><p>'+groups.length+' categorias · '+groups.reduce((n,g)=>n+g.children.length,0)+' grupos de subcategorias · transferências excluídas</p></div><div class="tree-actions no-print"><button type="button" class="secondary" id="tree-expand">Expandir tudo</button><button type="button" class="secondary" id="tree-collapse">Recolher tudo</button><label>Ordenar por<select class="control" id="tree-sort"><option value="despesas">Maior despesa</option><option value="receitas">Maior receita</option><option value="resultado">Maior resultado</option><option value="nome">Nome (A–Z)</option></select></label></div></div><div id="report-tree-body">'+reportTreeTable(r)+'</div><p class="muted tree-note">Os subtotais integram o total da categoria. O total geral soma somente as categorias, sem duplicar subcategorias. Clique na quantidade de lançamentos para conferir os itens.</p></section>';
}
function wireReportCategoryTree(r){
 const groups=r.categoryTree||[];
 const syncVisibility=()=>{
  document.querySelectorAll('[data-tree-toggle]').forEach(el=>{
   const key=el.dataset.treeToggle,open=!reportTreeCollapsed.has(key);
   el.setAttribute('aria-expanded',String(open));
   const g=groups.find(x=>treeKey(x.id)===key);
   if(g)el.title=(open?'Recolher ':'Expandir ')+g.name;
  });
  document.querySelectorAll('[data-tree-parent]').forEach(el=>{el.hidden=reportTreeCollapsed.has(el.dataset.treeParent);});
  $('tree-expand').disabled=!groups.some(g=>reportTreeCollapsed.has(treeKey(g.id)));
  $('tree-collapse').disabled=!groups.some(g=>!reportTreeCollapsed.has(treeKey(g.id)));
 };
 const wireRows=()=>{
  document.querySelectorAll('[data-tree-toggle]').forEach(el=>el.onclick=()=>{
   const key=el.dataset.treeToggle;reportTreeCollapsed.has(key)?reportTreeCollapsed.delete(key):reportTreeCollapsed.add(key);syncVisibility();
  });
  document.querySelectorAll('[data-tree-detail]').forEach(el=>el.onclick=()=>{
   const [cid,sid]=el.dataset.treeDetail.split(':'),category=groups.find(x=>treeKey(x.id)===cid);
   if(!category)return;
   const child=sid==='all'?null:category.children.find(x=>treeKey(x.id)===sid);
   if(sid!=='all'&&!child)return;
   reportTreeDetail(r,category,child);
  });
  syncVisibility();
 };
 $('tree-expand').onclick=()=>{groups.forEach(g=>reportTreeCollapsed.delete(treeKey(g.id)));syncVisibility();};
 $('tree-collapse').onclick=()=>{groups.forEach(g=>reportTreeCollapsed.add(treeKey(g.id)));syncVisibility();};
 $('tree-sort').value=reportTreeSort;
 $('tree-sort').onchange=()=>{reportTreeSort=$('tree-sort').value;$('report-tree-body').innerHTML=reportTreeTable(r);wireRows();};
 $('tree-sort').disabled=!groups.length;
 wireRows();
}
function reportTreeDetail(r,category,child){
 const item=child||category;
 const rows=r.rows.filter(l=>[1,2].includes(l.TipoTransacao)&&treeKey(l.CategoriaId)===treeKey(category.id)&&(!child||treeKey(l.SubCategoriaId)===treeKey(child.id)));
 const title=child?category.name+' / '+child.name:category.name;
 const basisLabel={competencia:'Competência contábil',exibicao:'Competência de exibição',pagamento:'Data de pagamento'}[r.basis];
 let p=1;const pageSize=40;
 $('dialog-title').textContent='Lançamentos · '+title;
 $('dialog-body').innerHTML='<div class="report-drill"><p class="muted">'+esc(monthfmt(r.start)+' – '+monthfmt(r.end)+' · '+basisLabel+(r.account?' · Conta filtrada':''))+'</p><div class="report-drill-totals"><div><small>Receitas</small><strong class="green-text">'+money(item.receitas)+'</strong></div><div><small>Despesas</small><strong class="expense-text">'+money(item.despesas)+'</strong></div><div><small>Resultado</small><strong class="'+(treeResult(item)>=0?'green-text':'red-text')+'">'+money(treeResult(item))+'</strong></div></div><div id="report-drill-rows"></div><div class="form-actions"><button type="button" class="secondary" id="tree-drill-close">Fechar</button><button type="button" class="primary" id="tree-drill-csv">Exportar estes lançamentos</button></div></div>';
 const draw=()=>{
  const max=Math.max(1,Math.ceil(rows.length/pageSize));
  $('report-drill-rows').innerHTML=table(rows.slice((p-1)*pageSize,p*pageSize),false)+'<div class="pagination"><span>'+rows.length+' lançamentos · Página '+p+' de '+max+'</span><div class="inline"><button id="tree-drill-prev" '+(p<=1?'disabled':'')+'>Anterior</button><button id="tree-drill-next" '+(p>=max?'disabled':'')+'>Próximo</button></div></div>';
  $('tree-drill-prev').onclick=()=>{if(p>1){p--;draw();}};$('tree-drill-next').onclick=()=>{if(p<max){p++;draw();}};
 };
 $('tree-drill-close').onclick=()=>$('dialog').close();$('tree-drill-csv').onclick=()=>downloadCsv(rows,r.start+'-'+r.end+'-categoria-'+treeKey(category.id)+(child?'-sub-'+treeKey(child.id):''));
 draw();if(!$('dialog').open)$('dialog').showModal();
}

// v0.7: portfolio accounting, on the existing legacy SQLite tables.
let invTab='positions',invPortfolio='',invSearch='',invPosition='',invMovementPage=1,invPendingPage=1,invIgnored=false,invHistoryMonths=12,invHistoryRequest=0;
const invQty=n=>new Intl.NumberFormat('pt-BR',{maximumFractionDigits:12}).format(Number(n)||0);
const invPrice=n=>n==null?'—':new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL',minimumFractionDigits:2,maximumFractionDigits:8}).format(Number(n));
const invMoney=n=>n==null?'—':money(n);
const invSigned=n=>'<span class="'+(n==null?'muted':n<0?'red-text':n>0?'green-text':'')+'">'+invMoney(n)+'</span>';
const invType=(d,t)=>d.types[t]||'Avulso';
const invLabel=(d,m)=>m.AtivoNome?(m.Ticker?m.Ticker+' · ':'')+m.AtivoNome:m.NomeAvulso||'Avulso';
const invRows=(d)=>d.positions.filter(a=>!invPortfolio||String(a.CarteiraId)===invPortfolio);
function invTotals(items){
 return items.reduce((r,a)=>{r.cost+=a.cost;r.current+=a.current??0;r.income+=a.income;r.realized+=a.realized;r.unrealized+=a.unrealized??0;r.unquoted+=a.current==null?1:0;r.warn+=a.warnings.length;return r;},{cost:0,current:0,income:0,realized:0,unrealized:0,unquoted:0,warn:0});
}
function drawInvestments(d){
 const positions=invRows(d),total=invTotals(positions),pending=d.pending.filter(p=>p.Status===1).length;
 const tabs=[['positions','Posição'],['movements','Movimentações'],['pending','Pendentes ('+pending+')'],['history','Evolução'],['results','Ganhos e perdas'],['registry','Cadastros'],['market','Cotações e CDI']];
 $('content').innerHTML=heading('Investimentos','Carteiras, posição patrimonial e movimentações. Valores separados do saldo das contas.','<button class="secondary" id="inv-new-wallet">＋ Carteira</button><button class="secondary" id="inv-pdf">Gerar PDF</button><button class="secondary" id="inv-new-asset">＋ Ativo</button><button class="primary" id="inv-new-movement">＋ Movimentação</button>')+
 '<div class="inv-toolbar panel"><label>Carteira<select id="inv-wallet-filter">'+opts(d.portfolios,'CarteiraId','Nome',invPortfolio,'Todas as carteiras')+'</select></label><span class="muted">Posição até '+datefmt(d.asOf)+' · Cotações manuais ou consultadas</span></div>'+
 '<div class="inv-summary">'+[
 ['Custo em carteira',total.cost,'Custo de aquisição remanescente',''],
 ['Valor atual conhecido',total.current,total.unquoted?total.unquoted+' posição(ões) sem valor confiável':'Ativos com cotação informada',''],
 ['Proventos recebidos',total.income,'Dividendos, JCP e rendimentos','green-text'],
 ['Resultado realizado',total.realized,'Vendas, resgates e taxas',total.realized<0?'red-text':'green-text']
 ].map(([name,value,note,cls])=>'<div class="panel inv-metric"><span>'+esc(name)+'</span><strong class="'+cls+'">'+money(value)+'</strong><small>'+esc(note)+'</small></div>').join('')+'</div>'+
 '<div class="inv-tabs no-print">'+tabs.map(([k,name])=>'<button class="inv-tab '+(invTab===k?'active':'')+'" data-inv-tab="'+k+'">'+esc(name)+'</button>').join('')+'</div><div id="inv-body"></div>';
 $('inv-pdf').onclick=()=>specializedPdfDialog('investments','Relatório de investimentos',(invPortfolio?d.portfolios.find(p=>String(p.CarteiraId)===invPortfolio)?.Nome||'Carteira':'Todas as carteiras')+(invPosition?' · '+(d.positions.find(a=>a.key===invPosition)?.Nome||'Ativo'):'')+' · '+invHistoryMonths+' meses de evolução','Posições, custos, proventos, resultado realizado e histórico de movimentos.',{carteira:invPortfolio,ativo:invPosition,months:invHistoryMonths});
 $('inv-new-wallet').onclick=()=>investmentPortfolioDialog(d);
 $('inv-new-asset').onclick=()=>investmentAssetDialog(d);
 $('inv-new-movement').onclick=()=>investmentMovementDialog(d);
 $('inv-wallet-filter').onchange=()=>{invPortfolio=$('inv-wallet-filter').value;invPosition='';invMovementPage=1;drawInvestments(d);};
 document.querySelectorAll('[data-inv-tab]').forEach(e=>e.onclick=()=>{invTab=e.dataset.invTab;invPosition='';invMovementPage=1;drawInvestments(d);});
 if(invTab==='positions')drawInvestmentPositions(d,positions,total);
 else if(invTab==='movements')drawInvestmentMovements(d);
 else if(invTab==='pending')drawInvestmentPending(d);
 else if(invTab==='history')drawInvestmentHistory(d);
 else if(invTab==='results')drawInvestmentResults(d);
 else if(invTab==='market')drawInvestmentMarket(d);
 else drawInvestmentRegistry(d);
}
function invAllocation(d,positions,total){
 const grouped={};
 for(const a of positions)if(a.cost>0){const label=invType(d,a.TipoInvestimento);grouped[label]=(grouped[label]||0)+a.cost;}
 const items=Object.entries(grouped).sort((a,b)=>b[1]-a[1]);let start=0;
 const segments=items.map(([name,value],i)=>{const lo=start;start+=100*value/(total.cost||1);return {name,value,color:chartPalette[i%chartPalette.length],lo,hi:start};});
 const gradient=segments.map(a=>a.color+' '+a.lo.toFixed(4)+'% '+a.hi.toFixed(4)+'%').join(',');
 return '<div class="panel inv-chart"><div class="panel-head"><div><h2>Distribuição por tipo</h2><p>Participação pelo custo de aquisição remanescente</p></div></div>'+
 (total.cost?'<div class="inv-allocation"><div class="inv-ring" style="background:conic-gradient('+gradient+')"><div><small>Custo total</small><strong>'+money(total.cost)+'</strong></div></div><div class="inv-allocation-list">'+segments.map(a=>'<div><i style="--dot:'+a.color+'" class="dot"></i><span>'+esc(a.name)+'</span><b>'+pctFmt(100*a.value/total.cost)+'</b><small>'+money(a.value)+'</small></div>').join('')+'</div></div>':'<div class="empty">Cadastre uma movimentação de compra ou aporte para ver a composição.</div>')+'</div>';
}
function drawInvestmentPositions(d,positions,total){
 const query=normInv(invSearch),list=positions.filter(a=>!query||normInv([a.Nome,a.Ticker,a.carteira].join(' ')).includes(query));
 $('inv-body').innerHTML='<div class="inv-overview-grid">'+invAllocation(d,positions,total)+'<section class="panel inv-result"><div class="panel-head"><div><h2>Resultados acumulados</h2><p>Patrimônio e resultados não são somados ao caixa das contas.</p></div></div><div class="inv-result-row"><span>Realizado (vendas, resgates e taxas)</span><b>'+invSigned(total.realized)+'</b></div><div class="inv-result-row"><span>Proventos recebidos</span><b class="green-text">'+money(total.income)+'</b></div><div class="inv-result-row"><span>Não realizado (posições com cotação)</span><b>'+invSigned(total.unrealized)+'</b></div><div class="inv-result-row inv-result-total"><span>Resultado conhecido</span><b>'+invSigned(total.realized+total.income+total.unrealized)+'</b></div>'+(total.unquoted?'<p class="muted">As '+total.unquoted+' posições sem cotação ou com histórico inconsistente não integram a valorização conhecida.</p>':'')+'</section></div>'+
 invIncomeChart(d)+invCdiSummary(positions)+
 '<section class="panel"><div class="panel-head"><div><h2>Posição por ativo</h2><p>'+list.length+' posição(ões) · ativos inativos continuam no patrimônio</p></div><label class="inv-search">Buscar<input id="inv-search" placeholder="Nome ou ticker" value="'+esc(invSearch)+'"></label></div>'+
 (total.warn?'<div class="notice">Há '+total.warn+' movimentação(ões) com quantidade incompatível no histórico. O cálculo destas posições é parcial; confira as movimentações.</div>':'')+
 (list.length?'<div class="table-wrap"><table class="inv-table"><thead><tr><th>Ativo / carteira</th><th>Quantidade</th><th>Preço médio</th><th>Custo</th><th>Cotação (R$)</th><th>Valor atual</th><th>Resultado não realizado</th><th>Proventos</th><th></th></tr></thead><tbody>'+list.map(a=>'<tr><td><strong>'+esc(a.Ticker||a.Nome)+'</strong><small>'+esc((a.Ticker?a.Nome+' · ':'')+a.carteira+' · '+invType(d,a.TipoInvestimento)+(a.Ativo===0?' · Inativo':''))+'</small>'+(a.PercentualCDI!=null?'<small>'+invQty(a.PercentualCDI)+'% CDI (cadastro)</small>':'')+(a.warnings.length?'<small class="red-text">Histórico a revisar</small>':'')+'</td><td>'+invQty(a.quantity)+'</td><td>'+invPrice(a.average)+'</td><td>'+money(a.cost)+'</td><td>'+invPrice(a.CotacaoAtual)+(a.quoteInfo?'<small>'+esc(a.quoteInfo.provider)+' · '+datefmt(a.quoteInfo.marketAt)+'</small>':a.CotacaoAtual!=null?'<small>Manual / legada</small>':'')+'</td><td>'+invMoney(a.current)+'</td><td>'+invSigned(a.unrealized)+'</td><td class="green-text">'+money(a.income)+'</td><td><div class="inv-row-actions"><button class="secondary" data-inv-position="'+esc(a.key)+'">Histórico</button>'+(a.InvestimentoId?'<button class="secondary" data-inv-edit-asset="'+a.InvestimentoId+'">Editar</button>':'')+'</div></td></tr>').join('')+'</tbody></table></div>':'<div class="empty">Nenhuma posição para o filtro atual.</div>')+'</section>';
 $('inv-search').onchange=()=>{invSearch=$('inv-search').value;drawInvestmentPositions(d,positions,total);};
 document.querySelectorAll('[data-inv-position]').forEach(e=>e.onclick=()=>{invTab='movements';invPosition=e.dataset.invPosition;invMovementPage=1;drawInvestments(d);});
 document.querySelectorAll('[data-inv-edit-asset]').forEach(e=>e.onclick=()=>investmentAssetDialog(d,d.assets.find(a=>a.InvestimentoId===Number(e.dataset.invEditAsset))));
}
function invCdiSummary(positions){
 const all=positions.filter(a=>a.TipoInvestimento===3&&Number(a.PercentualCDI)>0),known=all.filter(a=>a.cdi?.estimated!=null),net=known.filter(a=>a.cdi.net!=null);
 if(!all.length)return '';
 return '<section class="panel market-panel"><div class="panel-head"><div><h2>Renda fixa CDI · estimativas separadas</h2><p>'+known.length+' de '+all.length+' posições estimadas · '+net.length+' com regime informado</p></div></div><div class="inv-cdi-summary"><div><small>Principal remanescente (FIFO quando confirmado)</small><strong>'+money(known.reduce((n,a)=>n+a.cdi.principal,0))+'</strong></div><div><small>Rendimento bruto estimado</small><strong class="green-text">'+money(known.reduce((n,a)=>n+a.cdi.interest,0))+'</strong></div><div><small>Montante bruto estimado</small><strong>'+money(known.reduce((n,a)=>n+a.cdi.estimated,0))+'</strong></div><div><small>Montante líquido estimado (regimes informados)</small><strong>'+ (net.length?money(net.reduce((n,a)=>n+a.cdi.net,0)):'—')+'</strong></div></div><p class="muted">Consulte Cotações e CDI para atualizar a série e configurar os contratos. Estes valores não são somados à posição cotada.</p></section>';
}
function normInv(v){return String(v??'').toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g,'');}
const invPager=(id,p,max)=>'<div class="pagination"><button id="'+id+'-prev" class="secondary" '+(p<=1?'disabled':'')+'>Anterior</button><span>Página '+p+' de '+max+'</span><button id="'+id+'-next" class="secondary" '+(p>=max?'disabled':'')+'>Próxima</button></div>';
function drawInvestmentMovements(d){
 const moves=d.movements.filter(m=>(!invPortfolio||String(m.CarteiraId)===invPortfolio)&&(!invPosition||m.positionKey===invPosition)),max=Math.max(1,Math.ceil(moves.length/35));invMovementPage=Math.min(max,invMovementPage);
 const p=invMovementPage;
 $('inv-body').innerHTML='<section class="panel"><div class="panel-head"><div><h2>Histórico de movimentações</h2><p>'+moves.length+' registro(s)</p></div><label>Ativo / avulso<select id="inv-position-filter">'+opts(invRows(d).map(a=>({...a,displayName:(a.Ticker?a.Ticker+' · ':'')+a.Nome+' / '+a.carteira})),'key','displayName',invPosition,'Todas as posições')+'</select></label></div>'+
 (moves.length?'<div class="table-wrap"><table class="inv-table"><thead><tr><th>Data</th><th>Ativo / carteira</th><th>Tipo</th><th>Quantidade</th><th>Preço unitário</th><th>Valor</th><th>Origem</th><th></th></tr></thead><tbody>'+moves.slice((p-1)*35,p*35).map(m=>'<tr><td>'+datefmt(m.Data)+'</td><td><strong>'+esc(invLabel(d,m))+'</strong><small>'+esc(m.Carteira||'')+'</small>'+(m.Observacao?'<small>'+esc(m.Observacao)+'</small>':'')+'</td><td>'+esc(d.movementTypes[m.TipoMovimentacao]||'Outro')+'</td><td>'+invQty(m.Quantidade)+'</td><td>'+invPrice(m.PrecoUnitario)+'</td><td>'+money(cents(m.ValorTotal))+'</td><td>'+(m.LancamentoId?'<span class="pill">Vinculado #'+m.LancamentoId+'</span><small>'+esc(m.LancamentoDescricao||'')+'</small>':'<span class="muted">Manual'+(m.IsAvulso?' · Avulso':'')+'</span>')+'</td><td><button class="danger" data-inv-delete="'+m.MovimentacaoId+'">Excluir</button></td></tr>').join('')+'</tbody></table></div>'+invPager('inv-mov',p,max):'<div class="empty">Nenhuma movimentação registrada.</div>')+'</section>';
 $('inv-position-filter').onchange=()=>{invPosition=$('inv-position-filter').value;invMovementPage=1;drawInvestmentMovements(d);};
 if(moves.length){$('inv-mov-prev').onclick=()=>{invMovementPage=Math.max(1,p-1);drawInvestmentMovements(d);};$('inv-mov-next').onclick=()=>{invMovementPage=Math.min(max,p+1);drawInvestmentMovements(d);};}
 document.querySelectorAll('[data-inv-delete]').forEach(e=>e.onclick=async()=>{
  if(!confirm('Excluir somente a movimentação de investimento? Se estiver vinculada, o lançamento financeiro será preservado e voltará a ficar pendente.'))return;
  try{await api('/investments/movements/'+e.dataset.invDelete,'DELETE');toast('Movimentação removida.');render();}catch(error){toast(error.message,true);}
 });
}
function drawInvestmentPending(d){
 const entries=d.pending.filter(m=>invIgnored?m.Status===3:m.Status===1),max=Math.max(1,Math.ceil(entries.length/35));invPendingPage=Math.min(max,invPendingPage);
 const p=invPendingPage;
 $('inv-body').innerHTML='<section class="panel"><div class="panel-head"><div><h2>Lançamentos a vincular</h2><p>Lançamentos das categorias com “investimento” no nome. A carteira não afeta esta lista.</p></div><label class="check"><input type="checkbox" id="inv-ignored" '+(invIgnored?'checked':'')+'> Mostrar ignorados</label></div>'+
 (entries.length?'<div class="table-wrap"><table class="inv-table"><thead><tr><th>Pagamento</th><th>Descrição</th><th>Conta / categoria</th><th>Valor</th><th>Ações</th></tr></thead><tbody>'+entries.slice((p-1)*35,p*35).map(m=>'<tr><td>'+datefmt(m.DataPagamento||m.DataLancamento)+'</td><td><strong>'+esc(m.Descricao)+'</strong><small>'+esc(m.TipoTransacao===1?'Receita':'Despesa')+'</small></td><td>'+esc(m.NomeConta||'')+'<small>'+esc(m.Categoria||'')+'</small></td><td>'+money(cents(Math.abs(m.Valor)))+'</td><td><div class="inv-row-actions">'+(invIgnored?'<button class="secondary" data-inv-restore="'+m.LancamentoId+'">Voltar a pendentes</button>':'<button class="primary" data-inv-link="'+m.LancamentoId+'" '+(m.DataPagamento&&m.DataPagamento.slice(0,10)>d.asOf?'disabled title="Pagamento programado"':'')+'>Vincular</button><button class="secondary" data-inv-ignore="'+m.LancamentoId+'">Ignorar</button>')+'</div></td></tr>').join('')+'</tbody></table></div>'+invPager('inv-pend',p,max):'<div class="empty">'+(invIgnored?'Nenhum lançamento ignorado.':'Nenhum lançamento pendente de vínculo.')+'</div>')+'</section>';
 $('inv-ignored').onchange=()=>{invIgnored=$('inv-ignored').checked;invPendingPage=1;drawInvestmentPending(d);};
 if(entries.length){$('inv-pend-prev').onclick=()=>{invPendingPage=Math.max(1,p-1);drawInvestmentPending(d);};$('inv-pend-next').onclick=()=>{invPendingPage=Math.min(max,p+1);drawInvestmentPending(d);};}
 document.querySelectorAll('[data-inv-link]').forEach(e=>e.onclick=()=>investmentMovementDialog(d,d.pending.find(m=>m.LancamentoId===Number(e.dataset.invLink))));
 const toggle=async(id,ignored)=>{try{await api('/investments/pending/'+id,'PATCH',{ignorado:ignored});toast(ignored?'Lançamento ignorado.':'Lançamento voltou a pendentes.');render();}catch(error){toast(error.message,true);}};
 document.querySelectorAll('[data-inv-ignore]').forEach(e=>e.onclick=()=>toggle(e.dataset.invIgnore,true));
 document.querySelectorAll('[data-inv-restore]').forEach(e=>e.onclick=()=>toggle(e.dataset.invRestore,false));
}
function drawInvestmentRegistry(d){
 const assets=d.assets.filter(a=>!invPortfolio||String(a.CarteiraId)===invPortfolio);
 $('inv-body').innerHTML='<div class="inv-registry"><section class="panel"><h2>Carteiras</h2>'+(d.portfolios.length?d.portfolios.map(p=>'<div class="inv-reg-row"><div><strong>'+esc(p.Nome)+'</strong><small>'+d.assets.filter(a=>a.CarteiraId===p.CarteiraId).length+' ativos · '+(p.Ativa?'Ativa':'Inativa')+'</small>'+(p.Descricao?'<small>'+esc(p.Descricao)+'</small>':'')+'</div><button class="secondary" data-inv-edit-wallet="'+p.CarteiraId+'">Editar</button>'+(!d.assets.some(a=>a.CarteiraId===p.CarteiraId)&&!d.movements.some(m=>m.CarteiraId===p.CarteiraId)?'<button class="danger" data-inv-remove-wallet="'+p.CarteiraId+'">Excluir</button>':'')+'</div>').join(''):'<div class="empty">Nenhuma carteira cadastrada.</div>')+'</section><section class="panel"><h2>Ativos</h2>'+(assets.length?assets.map(a=>'<div class="inv-reg-row"><div><strong>'+esc(a.Ticker||a.Nome)+'</strong><small>'+esc(a.Nome+' · '+invType(d,a.TipoInvestimento))+' · '+(a.Ativo?'Ativo':'Inativo')+'</small></div><button class="secondary" data-inv-edit-asset="'+a.InvestimentoId+'">Editar</button>'+(!d.positions.find(p=>p.InvestimentoId===a.InvestimentoId)?.moveCount?'<button class="danger" data-inv-remove-asset="'+a.InvestimentoId+'">Excluir</button>':'')+'</div>').join(''):'<div class="empty">Nenhum ativo cadastrado.</div>')+'</section></div>';
 document.querySelectorAll('[data-inv-edit-wallet]').forEach(e=>e.onclick=()=>investmentPortfolioDialog(d,d.portfolios.find(p=>p.CarteiraId===Number(e.dataset.invEditWallet))));
 const remove=async(kind,id)=>{if(!confirm('Excluir este cadastro vazio? Cadastros com histórico devem ser inativados.'))return;try{await api('/investments/'+kind+'/'+id,'DELETE');if(kind==='portfolios'&&invPortfolio===String(id))invPortfolio='';toast('Cadastro removido.');render();}catch(e){toast(e.message,true);}};
 document.querySelectorAll('[data-inv-remove-wallet]').forEach(e=>e.onclick=()=>remove('portfolios',e.dataset.invRemoveWallet));
 document.querySelectorAll('[data-inv-remove-asset]').forEach(e=>e.onclick=()=>remove('assets',e.dataset.invRemoveAsset));
 document.querySelectorAll('[data-inv-edit-asset]').forEach(e=>e.onclick=()=>investmentAssetDialog(d,d.assets.find(a=>a.InvestimentoId===Number(e.dataset.invEditAsset))));
}
function investmentPortfolioDialog(d,p={}){
 modal(p.CarteiraId?'Editar carteira':'Nova carteira','<label class="wide">Nome<input name="nome" required maxlength="100" value="'+esc(p.Nome||'')+'"></label><label class="wide">Descrição<textarea name="descricao" maxlength="500">'+esc(p.Descricao||'')+'</textarea></label><label class="check wide"><input type="checkbox" name="ativa" '+(p.Ativa===0?'':'checked')+'> Carteira ativa (inativar não apaga dados)</label>',async(b,f)=>{b.ativa=f.ativa.checked;await api('/investments/portfolios'+(p.CarteiraId?'/'+p.CarteiraId:''),p.CarteiraId?'PUT':'POST',b);});
}
function investmentAssetDialog(d,a={}){
 if(!a.InvestimentoId&&!d.portfolios.some(p=>p.Ativa)){toast('Cadastre uma carteira ativa primeiro.',true);investmentPortfolioDialog(d);return;}
 const active=d.portfolios.filter(p=>p.Ativa||p.CarteiraId===a.CarteiraId),types=Object.entries(d.types).map(([id,name])=>({id,name}));
 modal(a.InvestimentoId?'Editar ativo':'Novo ativo','<label class="wide">Carteira<select id="inv-asset-wallet" name="carteira" required '+(a.InvestimentoId?'disabled':'')+'>'+opts(active,'CarteiraId','Nome',a.CarteiraId||invPortfolio)+'</select></label><label>Nome<input name="nome" required maxlength="100" value="'+esc(a.Nome||'')+'"></label><label>Ticker / código<input name="ticker" maxlength="20" value="'+esc(a.Ticker||'')+'"></label><label>Tipo<select name="tipo" required>'+opts(types,'id','name',a.TipoInvestimento)+'</select></label><label>Cotação atual manual (R$)<input name="cotacao" inputmode="decimal" value="'+esc(a.CotacaoAtual??'')+'"></label><label>Percentual CDI (opcional)<input name="percentualCDI" inputmode="decimal" value="'+esc(a.PercentualCDI??'')+'"></label><label>Data de aplicação (opcional)<input name="dataAplicacao" type="date" value="'+esc(String(a.DataAplicacao||'').slice(0,10))+'"></label><label class="wide">Descrição<textarea name="descricao" maxlength="1000">'+esc(a.Descricao||'')+'</textarea></label><label class="check wide"><input type="checkbox" name="ativo" '+(a.Ativo===0?'':'checked')+'> Ativo disponível para novas movimentações</label><p class="muted wide">Informe uma cotação manual se desejar. A aba Cotações e CDI consulta preços externos e calcula estimativas de aplicações pós-fixadas elegíveis, com configuração de regime e resgates.</p>',async(b,f)=>{b.carteira=a.CarteiraId||b.carteira;b.ativo=f.ativo.checked;b.cotacao=(b.cotacao||'').replace(',','.');b.percentualCDI=(b.percentualCDI||'').replace(',','.');await api('/investments/assets'+(a.InvestimentoId?'/'+a.InvestimentoId:''),a.InvestimentoId?'PUT':'POST',b);});
}
function investmentMovementDialog(d,l=null){
 const wallets=d.portfolios.filter(p=>p.Ativa);
 if(!wallets.length){toast('Cadastre uma carteira ativa primeiro.',true);investmentPortfolioDialog(d);return;}
 const initial=wallets.find(p=>String(p.CarteiraId)===invPortfolio)?.CarteiraId||wallets[0].CarteiraId;
 const allowed=Object.entries(d.movementTypes).map(([id,name])=>({id:Number(id),name})).filter(t=>!l||(l.TipoTransacao===1?[2,3,4,5,6,8]:[1,7,8]).includes(t.id));
 const defaultDate=(l?String(l.DataPagamento||l.DataLancamento||'').slice(0,10):dateNow())||dateNow();
 modal(l?'Vincular lançamento':'Nova movimentação', (l?'<div class="notice wide">'+esc(l.Descricao)+' · '+money(cents(Math.abs(l.Valor)))+'<br>O lançamento financeiro não será duplicado nem alterado.</div>':'<p class="muted wide">Movimentações manuais não criam receitas/despesas. Se já registrou o valor em Lançamentos, use a aba Pendentes para vinculá-lo.</p>')+
 '<label>Carteira<select id="inv-move-wallet" name="carteira" required>'+opts(wallets,'CarteiraId','Nome',initial)+'</select></label><label>Ativo (ou avulso)<select id="inv-move-asset" name="ativo"></select></label><label class="wide" id="inv-avulso-label">Nome do ativo avulso<input id="inv-avulso" name="nomeAvulso" maxlength="200"></label><label>Tipo<select id="inv-move-type" name="tipo" required>'+opts(allowed,'id','name',allowed[0]?.id)+'</select></label><label>Data de realização<input type="date" name="data" required max="'+dateNow()+'" value="'+esc(defaultDate)+'"></label><label id="inv-qty-label">Quantidade / cotas<input id="inv-move-qty" name="quantidade" inputmode="decimal" value="1"></label><label>Valor total (R$)<input id="inv-move-value" name="valor" inputmode="decimal" required '+(l?'readonly':'')+' value="'+(l?Math.abs(Number(l.Valor)).toFixed(2):'')+'"></label><div class="wide muted" id="inv-unit-price"></div><label class="wide">Observação<textarea name="observacao" maxlength="1000"></textarea></label>',async b=>{b.valor=b.valor.replace(',','.');b.quantidade=(b.quantidade||'1').replace(',','.');if(l)b.lancamento=l.LancamentoId;await api('/investments/movements','POST',b);invTab='movements';invPosition='';});
 const update=()=>{const avulso=!$('inv-move-asset').value,t=Number($('inv-move-type').value),quant=[1,2,6].includes(t);
  $('inv-avulso-label').classList.toggle('hidden',!avulso);$('inv-avulso').required=avulso;$('inv-avulso').disabled=!avulso;
  $('inv-qty-label').classList.toggle('hidden',!quant);$('inv-move-qty').disabled=!quant;$('inv-move-qty').required=quant;
  const qty=quant?Number($('inv-move-qty').value.replace(',','.')):1,val=Number($('inv-move-value').value.replace(',','.'));
  $('inv-unit-price').textContent=qty>0&&val>0?'Preço unitário calculado: '+invPrice(val/qty):'';
 };
 const updateAssets=()=>{$('inv-move-asset').innerHTML=opts(d.assets.filter(a=>a.Ativo&&String(a.CarteiraId)===$('inv-move-wallet').value).map(a=>({...a,label:(a.Ticker?a.Ticker+' · ':'')+a.Nome})),'InvestimentoId','label','','Movimentação avulsa');update();};
 $('inv-move-wallet').onchange=updateAssets;$('inv-move-asset').onchange=update;$('inv-move-type').onchange=update;$('inv-move-qty').oninput=update;$('inv-move-value').oninput=update;updateAssets();
}

// v0.8 — online quotes are opt-in, local estimates remain separate from cash.
let marketLastResults=null,marketBusy=false;
function invIncomeChart(d){
 const end=d.asOf.slice(0,7),periods=[];
 for(let i=11;i>=0;i--){
  const [y,m]=end.split('-').map(Number),date=new Date(Date.UTC(y,m-1-i,1));periods.push(date.toISOString().slice(0,7));
 }
 const sums=periods.map(period=>{
  const rows=d.movements.filter(m=>(!invPortfolio||String(m.CarteiraId)===invPortfolio)&&String(m.Data).slice(0,7)===period&&String(m.Data).slice(0,10)<=d.asOf);
  return {period,income:rows.filter(m=>[3,4,5].includes(m.TipoMovimentacao)).reduce((n,m)=>n+cents(Math.abs(m.ValorTotal)),0)};
 });
 const max=Math.max(1,...sums.map(r=>r.income)),total=sums.reduce((n,r)=>n+r.income,0);
 return '<section class="panel inv-income-panel"><div class="panel-head"><div><h2>Proventos recebidos · 12 meses</h2><p>Dividendos, JCP e rendimentos efetivamente registrados, sem CDI estimado</p></div><strong class="green-text">'+money(total)+'</strong></div><div class="inv-income-scroll"><div class="inv-income-chart">'+sums.map(r=>'<div class="inv-income-col" title="'+esc(datefmt(r.period)+' · '+money(r.income))+'"><span>'+money(r.income)+'</span><div class="inv-income-track"><i style="height:'+(r.income/max*100)+'%"></i></div><small>'+esc(datefmt(r.period))+'</small></div>').join('')+'</div></div></section>';
}
function investmentCdiDialog(a){
 const p=a.cdiPolicy||{};
 modal('Configurar CDI · '+a.Nome,'<label class="wide">Regime da estimativa<select name="tax"><option value="unknown" '+(p.tax==='unknown'?'selected':'')+'>Não informado · mostrar apenas bruto</option><option value="cdb" '+(p.tax==='cdb'?'selected':'')+'>CDB / RDB tributável (pessoa física)</option><option value="exempt" '+(p.tax==='exempt'?'selected':'')+'>Sem IR e IOF (confirmado no contrato)</option></select></label><label class="wide">Vencimento contratual (opcional)<input type="date" name="maturity" value="'+esc(p.maturity||'')+'"></label><label class="check wide"><input type="checkbox" name="fifo" '+(p.fifo?'checked':'')+'> Confirmo que as quantidades de aportes e resgates representam as mesmas unidades e que os resgates consomem os lotes mais antigos primeiro (FIFO).</label><p class="muted wide">O CDI é estimado a partir do principal remanescente por lote. Não use FIFO se informou quantidade 1 para resgates parciais que não correspondem a uma cota inteira. IR e IOF são apenas estimativas para o regime escolhido; confira o extrato.</p>',async(b,f)=>{b.fifo=f.fifo.checked;await api('/investments/cdi-policy/'+a.InvestimentoId,'PUT',b);});
}
function drawInvestmentMarket(d){
 const positions=invRows(d),candidates=positions.filter(a=>a.TipoInvestimento===3&&Number(a.PercentualCDI)>0);
 const quoted=positions.filter(a=>a.InvestimentoId&&[1,2,5].includes(a.TipoInvestimento)),estimated=candidates.filter(a=>a.cdi&&a.cdi.interest!=null),schedule=d.quoteSchedule||{enabled:false,hours:24};
 $('inv-body').innerHTML='<section class="panel market-panel"><div class="panel-head"><div><h2>Cotações por consulta</h2><p>Busca em reais via brapi (B3) e CoinGecko (criptomoedas). O preço anterior é preservado se a consulta falhar.</p></div><button class="primary" id="market-refresh-quotes" '+(marketBusy?'disabled':'')+'>Atualizar cotações</button></div><p class="muted">A consulta envia somente os códigos dos ativos aos provedores; pode exigir chaves de API.</p>'+
 '<div class="market-schedule"><div><strong>Atualização automática</strong><p class="muted">Opcional · todas as carteiras ativas enquanto o servidor está ligado.</p><small>'+esc(schedule.lastAttempt?'Última tentativa: '+localTimestamp(schedule.lastAttempt):'Nenhuma tentativa automática')+(schedule.lastResult? ' · '+esc(schedule.lastResult.error||schedule.lastResult.updated+' atualizada(s), '+schedule.lastResult.failed+' falha(s)'):'')+'</small></div><label class="check"><input id="market-auto" type="checkbox" '+(schedule.enabled?'checked':'')+'> Ativar</label><label>Intervalo<select id="market-hours">'+[2,6,12,24].map(h=>'<option value="'+h+'" '+(schedule.hours===h?'selected':'')+'>'+h+' horas</option>').join('')+'</select></label><button class="secondary" id="market-save-auto">Salvar</button></div>'+
 (marketLastResults?'<div class="notice">'+marketLastResults.updated+' atualizada(s) · '+marketLastResults.failed+' falha(s).'+(marketLastResults.results.length?'<div class="market-results">'+marketLastResults.results.map(r=>'<div><b>'+esc(r.ticker)+'</b> <span class="'+(r.ok?'green-text':'red-text')+'">'+esc(r.ok?'Atualizada · '+r.provider:r.error)+'</span></div>').join('')+'</div>':'')+'</div>':'')+
 (quoted.length?'<div class="table-wrap"><table><thead><tr><th>Ativo</th><th>Carteira</th><th>Cotação</th><th>Fonte</th><th>Data de mercado</th></tr></thead><tbody>'+quoted.map(a=>'<tr><td>'+esc(a.Ticker||a.Nome)+'</td><td>'+esc(a.carteira)+'</td><td>'+invPrice(a.CotacaoAtual)+'</td><td>'+esc(a.quoteInfo?.provider||(a.CotacaoAtual!=null?'Manual / legada':'Sem cotação'))+'</td><td>'+esc(a.quoteInfo?datefmt(a.quoteInfo.marketAt):'—')+'</td></tr>').join('')+'</tbody></table></div>':'<div class="empty">Cadastre ações, FIIs ou criptomoedas com ticker.</div>')+'</section>'+
 '<section class="panel market-panel"><div class="panel-head"><div><h2>Renda fixa · CDI estimado</h2><p>CDI diário publicado pelo Banco Central (SGS 12). Última observação: '+esc(d.cdiThrough?datefmt(d.cdiThrough):'ainda não consultado')+'</p></div><button class="primary" id="market-refresh-cdi" '+(marketBusy?'disabled':'')+'>Atualizar CDI</button></div><div class="notice">Estimativa separada do patrimônio cotado e dos proventos recebidos. O líquido só aparece quando você informa o regime. O cálculo não inclui taxas contratuais nem substitui o extrato; resgates por FIFO exigem confirmação.</div>'+
 (candidates.length?'<div class="table-wrap"><table class="inv-table"><thead><tr><th>Ativo / carteira</th><th>% CDI</th><th>Principal</th><th>Rendimento bruto</th><th>Montante bruto</th><th>IR est.</th><th>IOF est.</th><th>Montante líquido est.</th><th>Referência</th><th></th></tr></thead><tbody>'+candidates.map(a=>'<tr><td><strong>'+esc(a.Nome)+'</strong><small>'+esc(a.carteira)+'</small><small>'+esc(a.cdiPolicy?.tax==='cdb'?'CDB/RDB tributável':a.cdiPolicy?.tax==='exempt'?'Isenção informada':'Regime não informado')+'</small></td><td>'+invQty(a.PercentualCDI)+'%</td><td>'+invMoney(a.cdi?.principal??null)+'</td><td class="green-text">'+invMoney(a.cdi?.interest??null)+'</td><td>'+invMoney(a.cdi?.estimated??null)+'</td><td>'+invMoney(a.cdi?.ir??null)+'</td><td>'+invMoney(a.cdi?.iof??null)+'</td><td><strong>'+invMoney(a.cdi?.net??null)+'</strong></td><td>'+esc(a.cdi?.reason||('Até '+datefmt(a.cdi?.through)))+(a.cdi?.stale?'<small class="red-text">Série desatualizada</small>':'')+(a.cdi?.lots?'<small>'+a.cdi.lots+' lote(s) · resgate simulado '+datefmt(a.cdi.evaluation)+'</small>':'')+(a.cdiPolicy?.maturity?'<small>Vencimento '+datefmt(a.cdiPolicy.maturity)+(a.cdiPolicy.maturity<=d.asOf?' · vencido; confirme liquidação':'')+'</small>':'')+'</td><td><button class="secondary" data-inv-cdi="'+a.InvestimentoId+'">Configurar</button></td></tr>').join('')+'</tbody></table></div><div class="market-total">Rendimento bruto estimado das '+estimated.length+' posições elegíveis: <strong>'+money(estimated.reduce((n,a)=>n+a.cdi.interest,0))+'</strong></div>':'<div class="empty">Cadastre um ativo de renda fixa com percentual CDI e aportes reais.</div>')+'</section>';
 const refresh=async(kind)=>{
  if(marketBusy)return;
  marketBusy=true;$('market-refresh-quotes').disabled=true;$('market-refresh-cdi').disabled=true;
  try{
   if(kind==='quotes'){marketLastResults=await api('/investments/quotes','POST',{carteira:invPortfolio||null});toast(marketLastResults.updated+' cotação(ões) atualizada(s).');}
   else{const r=await api('/investments/cdi','POST',{});toast('CDI consultado até '+datefmt(r.through)+'.');}
  }catch(e){toast(e.message,true);}
  finally{marketBusy=false;if(page==='investments')render();}
 };
 $('market-refresh-quotes').onclick=()=>refresh('quotes');$('market-refresh-cdi').onclick=()=>refresh('cdi');
 $('market-save-auto').onclick=async()=>{try{await api('/investments/quote-schedule','PUT',{enabled:$('market-auto').checked,hours:Number($('market-hours').value)});toast('Agendamento salvo.');render();}catch(e){toast(e.message,true);}};
 document.querySelectorAll('[data-inv-cdi]').forEach(e=>e.onclick=()=>investmentCdiDialog(candidates.find(a=>a.InvestimentoId===Number(e.dataset.invCdi))));
}
const invCsvValue=n=>n==null?'':(n/100).toFixed(2).replace('.',',');
function invCsv(filename,header,rows){
 const guard=v=>{let s=String(v??'');if(/^[\s\u0000-\u001f]*[=+\-@]/.test(s)&&!/^[-+]?\d+(?:,\d{2})?$/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
 const blob=new Blob(['\uFEFF'+[header,...rows].map(r=>r.map(guard).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8;'});
 const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=filename+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function invHistoryChart(rows,title,field,color){
 const max=Math.max(1,...rows.map(r=>r[field]));
 return '<section class="panel inv-income-panel"><div class="panel-head"><div><h2>'+esc(title)+'</h2><p>'+esc(field==='cost'?'Custo remanescente ao final de cada mês, sem cotação histórica':'Recebimentos efetivamente registrados em cada mês')+'</p></div></div><div class="inv-income-scroll"><div class="inv-income-chart inv-history-chart" style="--history-color:'+color+';--history-count:'+rows.length+'">'+rows.map(r=>'<div class="inv-income-col" title="'+esc(datefmt(r.period)+' · '+money(r[field]))+'"><span>'+money(r[field])+'</span><div class="inv-income-track"><i style="height:'+(r[field]/max*100)+'%"></i></div><small>'+esc(datefmt(r.period))+'</small></div>').join('')+'</div></div></section>';
}
function drawInvestmentHistory(d){
 const selected=invRows(d).find(a=>a.key===invPosition);
 $('inv-body').innerHTML='<section class="panel"><div class="panel-head"><div><h2>Evolução por carteira ou ativo</h2><p>'+esc(selected?selected.Nome+' · '+selected.carteira:invPortfolio?d.portfolios.find(p=>String(p.CarteiraId)===invPortfolio)?.Nome||'Carteira':'Todas as carteiras')+'</p></div><div class="inv-row-actions no-print"><button class="secondary" id="inv-hist-print" disabled>Imprimir visão</button><button class="primary" id="inv-hist-csv" disabled>Exportar CSV</button></div></div><div class="inv-history-filters no-print"><label>Ativo<select id="inv-hist-asset">'+opts(invRows(d).map(a=>({...a,displayName:(a.Ticker?a.Ticker+' · ':'')+a.Nome+' / '+a.carteira})),'key','displayName',invPosition,'Todos os ativos')+'</select></label><label>Período<select id="inv-hist-months">'+[6,12,24].map(n=>'<option value="'+n+'" '+(invHistoryMonths===n?'selected':'')+'>'+n+' meses</option>').join('')+'</select></label></div></section><div id="inv-history-data"><div class="empty">Calculando evolução…</div></div>';
 const target=$('inv-history-data'),req=++invHistoryRequest;
 $('inv-hist-asset').onchange=()=>{invPosition=$('inv-hist-asset').value;drawInvestmentHistory(d);};
 $('inv-hist-months').onchange=()=>{invHistoryMonths=Number($('inv-hist-months').value);drawInvestmentHistory(d);};
 const params=new URLSearchParams({months:String(invHistoryMonths),carteira:invPortfolio,ativo:invPosition});
 api('/investments/history?'+params).then(r=>{
  if(req!==invHistoryRequest||$('inv-history-data')!==target||invTab!=='history')return;
  const rows=r.rows;
  target.innerHTML=invHistoryChart(rows,'Evolução do custo em carteira','cost','#28b8df')+invHistoryChart(rows,'Proventos por mês','income','#31c98e')+
  '<section class="panel"><h2>Demonstrativo mensal</h2><p class="muted">Até '+datefmt(r.asOf)+' · compras, vendas e taxas conforme registros. Não reconstrói cotações passadas.</p>'+(rows.some(r=>r.warnings)?'<div class="notice">Histórico com inconsistências de quantidade. Os custos e resultados são parciais.</div>':'')+'<div class="table-wrap"><table class="inv-table"><thead><tr><th>Mês</th><th>Custo remanescente</th><th>Compras/aportes</th><th>Vendas/resgates</th><th>Proventos</th><th>Taxas</th><th>Resultado realizado</th></tr></thead><tbody>'+[...rows].reverse().map(r=>'<tr><td>'+esc(r.period.slice(5)+'/'+r.period.slice(0,4))+'</td><td>'+money(r.cost)+'</td><td>'+money(r.bought)+'</td><td>'+money(r.sold)+'</td><td class="green-text">'+money(r.income)+'</td><td>'+money(r.fees)+'</td><td>'+invSigned(r.realized)+'</td></tr>').join('')+'</tbody></table></div></section>';
  $('inv-hist-print').disabled=false;$('inv-hist-csv').disabled=false;
  $('inv-hist-print').onclick=()=>window.print();
  $('inv-hist-csv').onclick=()=>invCsv('MCA-investimentos-evolucao-'+r.asOf,['Competência','Custo remanescente','Compras/aportes','Vendas/resgates','Proventos','Taxas','Resultado realizado','Outros','Inconsistências'],rows.map(r=>[datefmt(r.period),...[r.cost,r.bought,r.sold,r.income,r.fees,r.realized,r.other].map(invCsvValue),r.warnings]));
 }).catch(e=>{if(req===invHistoryRequest&&$('inv-history-data')===target)target.innerHTML='<div class="notice">'+esc(e.message)+'</div>';});
}
function drawInvestmentResults(d){
 const list=invRows(d).filter(a=>a.moveCount||a.cost).sort((a,b)=>(b.realized+b.income+(b.unrealized??0))-(a.realized+a.income+(a.unrealized??0))),tot=invTotals(list);
 const grouped={};for(const a of list){const k=invType(d,a.TipoInvestimento);(grouped[k]??=[]).push(a);}
 const label=invPortfolio?d.portfolios.find(p=>String(p.CarteiraId)===invPortfolio)?.Nome||'Carteira':'Todas as carteiras';
 const returnPct=a=>a.bought>0&&a.current!=null&&!a.warnings.length?pctFmt(100*(a.realized+a.income+a.unrealized)/a.bought):'—';
 $('inv-body').innerHTML='<section class="panel"><div class="panel-head"><div><h2>Ganhos e perdas por tipo</h2><p>'+esc(label)+' · até '+datefmt(d.asOf)+'</p></div><div class="inv-row-actions no-print"><button class="secondary" id="inv-res-print">Imprimir / PDF</button><button class="primary" id="inv-res-csv">Exportar CSV</button></div></div><div class="table-wrap"><table class="inv-table"><thead><tr><th>Tipo</th><th>Custo</th><th>Valor atual conhecido</th><th>Realizado</th><th>Proventos</th><th>Não realizado conhecido</th><th>Resultado conhecido</th></tr></thead><tbody>'+Object.entries(grouped).map(([type,items])=>{const t=invTotals(items);return '<tr><td><strong>'+esc(type)+'</strong><small>'+items.length+' ativo(s)'+(t.unquoted?' · '+t.unquoted+' sem avaliação':'')+'</small></td><td>'+money(t.cost)+'</td><td>'+money(t.current)+'</td><td>'+invSigned(t.realized)+'</td><td>'+money(t.income)+'</td><td>'+invSigned(t.unrealized)+'</td><td>'+invSigned(t.realized+t.income+t.unrealized)+'</td></tr>';}).join('')+'<tr class="inv-total-row"><td>Total conhecido</td><td>'+money(tot.cost)+'</td><td>'+money(tot.current)+'</td><td>'+invSigned(tot.realized)+'</td><td>'+money(tot.income)+'</td><td>'+invSigned(tot.unrealized)+'</td><td>'+invSigned(tot.realized+tot.income+tot.unrealized)+'</td></tr></tbody></table></div></section>'+
 '<section class="panel"><h2>Ganhos e perdas por ativo</h2><p class="muted">Realizado = vendas e resgates menos custo e taxas; não realizado = valorização pela cotação conhecida. Proventos são recebimentos reais. CDI estimado não integra o resultado. Retorno simples = resultado / total aportado; não é rentabilidade anualizada. '+(tot.unquoted?tot.unquoted+' posição(ões) sem avaliação completa.':'')+'</p>'+(tot.warn?'<div class="notice">Há histórico de quantidade inconsistente; os resultados são parciais.</div>':'')+'<div class="table-wrap"><table class="inv-table"><thead><tr><th>Ativo / carteira</th><th>Aportes totais</th><th>Vendas / resgates</th><th>Custo remanescente</th><th>Valor atual</th><th>Realizado</th><th>Proventos</th><th>Não realizado</th><th>Resultado conhecido</th><th>Retorno simples %</th></tr></thead><tbody>'+list.map(a=>'<tr><td><strong>'+esc(a.Ticker||a.Nome)+'</strong><small>'+esc(a.carteira)+'</small>'+(a.current==null?'<small>Sem avaliação</small>':'')+(a.warnings.length?'<small class="red-text">Histórico a revisar</small>':'')+'</td><td>'+money(a.bought)+'</td><td>'+money(a.sold)+'</td><td>'+money(a.cost)+'</td><td>'+invMoney(a.current)+'</td><td>'+invSigned(a.realized)+'</td><td>'+money(a.income)+'</td><td>'+invSigned(a.unrealized)+'</td><td>'+invSigned(a.realized+a.income+(a.unrealized??0))+'</td><td>'+returnPct(a)+'</td></tr>').join('')+'</tbody></table></div></section>';
 $('inv-res-print').onclick=()=>window.print();
 $('inv-res-csv').onclick=()=>invCsv('MCA-investimentos-resultados-'+d.asOf,['Carteira','Ativo','Ticker','Tipo','Aportes totais','Vendas/resgates','Custo remanescente','Valor atual','Realizado','Proventos','Não realizado','Resultado conhecido','Retorno simples (%)','Avaliação','Inconsistências'],list.map(a=>[a.carteira,a.Nome,a.Ticker||'',invType(d,a.TipoInvestimento),...[a.bought,a.sold,a.cost,a.current,a.realized,a.income,a.unrealized,a.realized+a.income+(a.unrealized??0)].map(invCsvValue),a.bought>0&&a.current!=null&&!a.warnings.length?(100*(a.realized+a.income+a.unrealized)/a.bought).toFixed(2).replace('.',','):'',a.current==null?'Incompleta':'Com valor',a.warnings.length]));
}

function isFuelName(v){return /^(combustivel|combustiveis|abastecimento|abastecimentos|gasolina|etanol|alcool|diesel|gnv)(\b|$)/.test(String(v??'').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().trim());}
function fuelFields(x={}){
 return '<label>Data real do abastecimento<input type="date" name="fuelDate" max="'+dateNow()+'" value="'+esc(x.id?x.fuelDate||'':x.fuelDate||dateNow())+'" required></label><label>Odômetro no abastecimento (km)<input name="fuelKm" inputmode="decimal" placeholder="Opcional — preencher depois" value="'+esc(vehValue(x.odometer))+'"></label><label>Combustível<select name="fuelKind">'+opts(['Gasolina','Etanol','Diesel','GNV','Outro'].map(name=>({name})),'name','name',x.fuel||'','Não informado')+'</select></label><label>Volume (L ou m³ para GNV)<input name="fuelLiters" inputmode="decimal" placeholder="Opcional — preencher depois" value="'+esc(vehValue(x.liters))+'"></label><label class="wide">Tanque ficou cheio?<select name="fuelFull"><option value="" '+(x.full==null?'selected':'')+'>Não informado</option><option value="yes" '+(x.full===true?'selected':'')+'>Sim</option><option value="no" '+(x.full===false?'selected':'')+'>Não (parcial)</option></select></label>';
}
function fuelCaptureHtml(){return '<section class="wide fuel-capture hidden" id="fuel-capture"><h3>Abastecimento do veículo</h3><p class="muted">O lançamento financeiro será salvo mesmo sem os dados técnicos. Complete em Veículos → Abastecimentos para calcular consumo e custo/km. Uma compra parcelada representa um único abastecimento.</p><div class="form-grid">'+fuelFields({fuel:'Etanol',full:true})+'<small class="wide muted">A data acompanha o pagamento (ou a data da compra no cartão), até ser alterada manualmente. Se o pagamento for futuro, informe a data real do abastecimento.</small></div></section>';}
function toggleFuelCapture(cat,sub,expense){
 const c=lookup.categories.find(x=>String(x.CategoriaId)===$(cat).value),s=lookup.subcategories.find(x=>String(x.SubCategoriaId)===$(sub).value),box=$('fuel-capture');
 if(!box)return;
 const show=expense&&(isFuelName(c?.Nome)||isFuelName(s?.Nome));box.classList.toggle('hidden',!show);box.querySelectorAll('input,select').forEach(e=>e.disabled=!show);
}
function clearEntryFuel(form,date){form.fuelDate.value=date;form.fuelKm.value='';form.fuelLiters.value='';form.fuelKind.value='Etanol';form.fuelFull.value='yes';}
function wireFuelEntryDate(form,source){
 let manual=false;
 const sync=()=>{if(!manual)form.fuelDate.value=source.value;};
 const reset=()=>{manual=false;clearEntryFuel(form,source.value);};
 form.fuelDate.onchange=()=>{manual=true;};
 reset();
 return {sync,reset};
}
function readFuelCapture(f){
 if(!f.fuelDate||f.fuelDate.disabled)return undefined;
 return {date:f.fuelDate.value,odometer:f.fuelKm.value.trim().replace(',','.'),liters:f.fuelLiters.value.trim().replace(',','.'),fuel:f.fuelKind.value,full:f.fuelFull.value===''?null:f.fuelFull.value==='yes'};
}
function fuelPendingHtml(d){
 if(!d.fuelPending.length)return '';
 return '<section class="panel"><div class="panel-head"><div><h2>Abastecimentos a completar</h2><p>Já vinculados ao financeiro · informe os dados faltantes para calcular o consumo.</p></div><span class="pill unpaid">'+d.fuelPending.length+'</span></div><div class="table-wrap"><table class="work-table"><thead><tr><th>Descrição</th><th>Competência</th><th>Odômetro</th><th>Volume</th><th class="num">Total da compra</th><th>Ação</th></tr></thead><tbody>'+d.fuelPending.map(x=>'<tr><td>'+esc(x.description)+(x.assignmentConflict?'<small class="cell-sub">Parcelas em veículos diferentes: revise o vínculo</small>':'')+'</td><td>'+vehMonth(x.period)+'</td><td>'+(x.odometer==null?'Pendente':vehNumber(x.odometer,2)+' km')+'</td><td>'+(x.liters==null?'Pendente':vehNumber(x.liters,3))+'</td><td class="num">'+money(x.value)+'</td><td><button class="secondary" data-fuel-pending="'+x.id+'">Completar</button></td></tr>').join('')+'</tbody></table></div></section>';
}
function fuelPendingDialog(r,x){
 if(!x)return;
 if(x.assignmentConflict){toast('Vincule todas as parcelas ao mesmo veículo antes de completar.',true);return;}
 modal('Completar abastecimento','<div class="notice wide">'+esc(x.description)+' · '+money(x.value)+'</div>'+fuelFields(x)+'<label class="check wide"><input type="checkbox" name="confirmDuplicate"> Confirmar que é outro abastecimento se já houver avulso na mesma data e odômetro</label><p class="muted wide">Confirme a data real; o pagamento e a competência não são a data do abastecimento. Você pode guardar dados parciais.</p>',async(b,f)=>{await api(vehUrl(r.detail.vehicle,'/fuel-pending/'+x.id),'PUT',{...readFuelCapture(f),confirmDuplicate:f.confirmDuplicate.checked});vehTab='fuel';});
}
function citycocoDialog(r){
 if(!r.vehicles.length&&!confirm('O primeiro veículo cadastrado será o principal e receberá os lançamentos de Veículos. Deseja realmente começar pela Citycoco?'))return;
 vehRegistryDialog(r,{Tipo:2,Marca:'Citycoco',Modelo:'Moto elétrica',Eletrico:1,PotenciaW:1000,Observacoes:'Potência do motor: 1000 W.'});
}
function rechargeHtml(d,interactive=true){
 const s=d.recharge.summary;
 return '<section class="panel"><div class="panel-head"><div><h2>Recargas elétricas</h2><p>Consumo medido e custos de energia no período</p></div>'+(interactive&&d.vehicle.Eletrico?'<div class="actions"><button class="secondary" id="charge-csv">Exportar CSV</button><button class="primary" id="charge-new">+ Registrar recarga</button></div>':'')+'</div><div class="work-kpis veh-kpis">'+vehMetric('Recargas',String(s.count),'Registros no período')+vehMetric('Energia',s.measured?vehNumber(s.kwh,3)+' kWh':'—',s.measured+'/'+s.count+' com medição')+vehMetric('Custo de energia',s.costKnown?money(s.cost):'—',s.costKnown+'/'+s.count+' com custo · '+s.estimated+' estimado(s)')+vehMetric('Km por carga',s.kmCharge==null?'—':vehNumber(s.kmCharge,2)+' km','Entre cargas completas consecutivas')+vehMetric('Eficiência',s.kmKwh==null?'—':vehNumber(s.kmKwh,2)+' km/kWh','Intervalos completos com energia medida')+'</div>'+rechargeChart(d)+'<p class="muted">O custo estimado usa kWh × tarifa. É informativo e não é somado ao financeiro (evita duplicar a conta de energia). A potência do motor não determina kWh por recarga.</p>'+(!d.vehicle.Eletrico?'<div class="notice">Marque o veículo como elétrico em Editar cadastro.</div>':'')+'<div class="table-wrap"><table class="work-table"><thead><tr><th>Data</th><th>Odômetro</th><th>Energia</th><th>Estado</th><th>Distância desde anterior</th><th>Km/carga</th><th class="num">Custo</th>'+(interactive?'<th>Ações</th>':'')+'</tr></thead><tbody>'+d.recharge.rows.map(x=>'<tr><td>'+datefmt(x.date)+'</td><td>'+(x.odometer==null?'Pendente':vehNumber(x.odometer,2)+' km')+'</td><td>'+(x.kwh==null?'Não informado':vehNumber(x.kwh,3)+' kWh')+'</td><td>'+(x.full===true?'Completa':x.full===false?'Parcial':'Não informado')+'</td><td>'+(x.distance==null?'—':vehNumber(x.distance,2)+' km')+'</td><td>'+(x.kmCharge==null?'—':vehNumber(x.kmCharge,2)+' km')+'</td><td class="num">'+(x.value==null?'—':money(x.value)+(x.actual?'':' (estim.)'))+'</td>'+(interactive?'<td><button class="secondary" data-charge-edit="'+x.id+'">Editar</button> <button class="danger" data-charge-delete="'+x.id+'">Excluir</button></td>':'')+'</tr>').join('')+'</tbody></table></div>'+(!d.recharge.rows.length?'<div class="empty">Nenhuma recarga neste período.</div>':'')+'</section>';
}
function drawRecharges(r){
 const d=r.detail;$('veh-body').innerHTML=rechargeHtml(d);
 if($('charge-new'))$('charge-new').onclick=()=>rechargeDialog(r);if($('charge-csv'))$('charge-csv').onclick=()=>invCsv('MCA-Recargas-'+d.vehicle.VeiculoId,['Data','Odômetro (km)','Energia (kWh)','Tarifa (R$/kWh)','Custo (R$)','Tipo de custo','Carga','Km desde anterior','Km/carga','Km/kWh','Observação'],d.recharge.rows.map(x=>[datefmt(x.date),vehValue(x.odometer),vehValue(x.kwh),vehValue(x.tariff),x.value==null?'':vehValue(x.value/100),x.value==null?'':x.actual?'Real':'Estimado',x.full==null?'Não informado':x.full?'Completa':'Parcial',vehValue(x.distance),vehValue(x.kmCharge),vehValue(x.kmKwh),x.notes]));
 document.querySelectorAll('[data-charge-edit]').forEach(el=>el.onclick=()=>rechargeDialog(r,d.recharge.rows.find(x=>x.id===Number(el.dataset.chargeEdit))));
 document.querySelectorAll('[data-charge-delete]').forEach(el=>el.onclick=async()=>{if(!confirm('Excluir este registro de recarga?'))return;try{await api(vehUrl(d.vehicle,'/charge/'+el.dataset.chargeDelete),'DELETE');render();}catch(e){toast(e.message,true);}});
}
function rechargeDialog(r,x={}){
 const v=r.detail.vehicle;
 modal(x.id?'Editar recarga':'Registrar recarga','<label>Data da recarga<input name="date" type="date" required max="'+dateNow()+'" value="'+esc(x.date||dateNow())+'"></label><label>Odômetro (km)<input name="odometer" inputmode="decimal" value="'+esc(vehValue(x.odometer))+'" placeholder="Opcional"></label><label>Energia medida da tomada (kWh)<input name="kwh" inputmode="decimal" value="'+esc(vehValue(x.kwh))+'" placeholder="Opcional"></label><label>Tarifa (R$/kWh)<input name="tariff" inputmode="decimal" value="'+esc(vehValue(x.id?x.tariff:v.Tarifa))+'"></label><label>Custo real (R$), se conhecido<input name="value" inputmode="decimal" value="'+esc(vehValue(x.actual?x.value/100:null))+'"></label><label>Recarga<select name="full"><option value="" '+(x.full==null?'selected':'')+'>Não informado</option><option value="yes" '+(x.full===true?'selected':'')+'>Completa</option><option value="no" '+(x.full===false?'selected':'')+'>Parcial</option></select></label><label class="wide">Observações<textarea name="notes" maxlength="500">'+esc(x.notes)+'</textarea></label><p class="muted wide">É possível registrar somente a data e completar depois. Para medir km por carga, informe o odômetro em duas recargas completas consecutivas sem recarga intermediária. Use kWh medidos na tomada para incluir perdas.</p>',async b=>{for(const k of ['odometer','kwh','tariff','value'])b[k]=b[k].replace(',','.');b.full=b.full===''?null:b.full==='yes';await api(vehUrl(v,'/charge'+(x.id?'/'+x.id:'')),x.id?'PUT':'POST',b);vehTab='charge';});
}

const automaticNormalize=v=>String(v??'').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().trim();
let automaticFilter={q:'',category:'',sub:'',type:'',account:''},automaticSort={key:'Descricao',dir:1};
function drawAutomaticRules(r){
 const chosen=new Set(),types=[{id:1,name:'Receita'},{id:2,name:'Despesa'},{id:3,name:'Transferência'},{id:0,name:'Não definido (legado)'}];
 $('content').innerHTML=heading('Categorias automáticas','Gerencie as sugestões por descrição que preenchem seus novos lançamentos.','<button id="rule-duplicates" class="secondary">Revisar duplicadas</button><button id="rule-new" class="primary">+ Nova sugestão</button>')+'<section class="panel"><div class="work-filters veh-filters"><label>Pesquisar<input id="rule-q" value="'+esc(automaticFilter.q)+'" placeholder="Descrição, categoria ou conta"></label><label>Categoria<select id="rule-cat">'+opts(lookup.categories,'CategoriaId','Nome',automaticFilter.category,'Todas')+'</select></label><label>Subcategoria<select id="rule-sub"></select></label><label>Tipo<select id="rule-type">'+opts(types,'id','name',automaticFilter.type,'Todos')+'</select></label><label>Conta<select id="rule-account">'+opts(lookup.accounts,'ContaId','NomeConta',automaticFilter.account,'Todas')+'</select></label></div><div class="veh-selection"><span id="rule-count"></span><button class="secondary" id="rule-all">Selecionar resultados</button><button class="secondary" id="rule-clear">Limpar seleção</button><button class="danger" id="rule-delete">Excluir selecionadas</button></div><div id="rule-list"></div></section>';
 const sub=()=>{$('rule-sub').innerHTML=opts(lookup.subcategories.filter(x=>!$('rule-cat').value||String(x.CategoriaId)===$('rule-cat').value),'SubCategoriaId','Nome',automaticFilter.sub,'Todas');};
 const typeName=x=>types.find(t=>t.id===x.TipoTransacao)?.name||'Não definido (legado)';
 let filtered=[];
 const count=()=>{$('rule-count').textContent=filtered.length+' de '+r.length+' regras · '+chosen.size+' selecionada(s)';$('rule-delete').disabled=!chosen.size;};
 const draw=()=>{
  automaticFilter={q:$('rule-q').value,category:$('rule-cat').value,sub:$('rule-sub').value,type:$('rule-type').value,account:$('rule-account').value};
  const f=automaticFilter;
  filtered=r.filter(x=>(!f.q||[x.Descricao,x.Categoria,x.SubCategoria,x.Conta,x.Destino].some(v=>automaticNormalize(v).includes(automaticNormalize(f.q))))&&(!f.category||String(x.CategoriaId)===f.category)&&(!f.sub||String(x.SubCategoriaId)===f.sub)&&(!f.type||String(x.TipoTransacao)===f.type)&&(!f.account||String(x.ContaId)===f.account||String(x.ContaDestinoId)===f.account)).sort((a,b)=>automaticSort.dir*String(a[automaticSort.key]??'').localeCompare(String(b[automaticSort.key]??''),'pt-BR',{numeric:true}));
  const th=(key,label)=>'<th><button class="link-btn" data-rule-sort="'+key+'">'+label+(automaticSort.key===key?(automaticSort.dir===1?' ↑':' ↓'):'')+'</button></th>';
  $('rule-list').innerHTML='<div class="table-wrap"><table class="work-table"><thead><tr><th></th>'+th('Descricao','Descrição')+th('TipoTransacao','Tipo')+th('Categoria','Categoria / Subcategoria')+th('Conta','Conta / Destino')+th('UltimoUso','Último uso')+'<th>Ação</th></tr></thead><tbody>'+filtered.map(x=>'<tr><td><input type="checkbox" data-rule-check="'+x.CategoriaAutomaticaId+'" '+(chosen.has(x.CategoriaAutomaticaId)?'checked':'')+' aria-label="Selecionar sugestão"></td><td><strong>'+esc(x.Descricao)+'</strong></td><td>'+esc(typeName(x))+'</td><td><i class="dot" style="--dot:'+color(x.CategoriaCor)+'"></i> '+esc(x.Categoria)+'<small class="cell-sub">'+esc(x.SubCategoria||'Sem subcategoria')+'</small></td><td>'+esc(x.Conta||'Não preencher')+(x.Destino?'<small class="cell-sub">→ '+esc(x.Destino)+'</small>':'')+'</td><td>'+datefmt(x.UltimoUso||x.DataCriacao)+'</td><td><button class="secondary" data-rule-edit="'+x.CategoriaAutomaticaId+'">Editar</button></td></tr>').join('')+'</tbody></table></div>'+(!filtered.length?'<div class="empty">Nenhuma sugestão encontrada.</div>':'');
  document.querySelectorAll('[data-rule-check]').forEach(el=>el.onchange=()=>{const id=Number(el.dataset.ruleCheck);el.checked?chosen.add(id):chosen.delete(id);count();});
  document.querySelectorAll('[data-rule-edit]').forEach(el=>el.onclick=()=>automaticRuleDialog(r.find(x=>x.CategoriaAutomaticaId===Number(el.dataset.ruleEdit))));
  document.querySelectorAll('[data-rule-sort]').forEach(el=>el.onclick=()=>{const key=el.dataset.ruleSort;automaticSort={key,dir:automaticSort.key===key?-automaticSort.dir:1};draw();});count();
 };
 sub();draw();$('rule-new').onclick=()=>automaticRuleDialog();$('rule-duplicates').onclick=()=>suggestionDuplicatesDialog();
 const change=()=>{chosen.clear();draw();};
 $('rule-q').oninput=change;$('rule-type').onchange=$('rule-account').onchange=$('rule-sub').onchange=change;$('rule-cat').onchange=()=>{automaticFilter.sub='';sub();change();};
 $('rule-all').onclick=()=>{if(filtered.length>1000){toast('Filtre até 1000 regras por operação.',true);return;}filtered.forEach(x=>chosen.add(x.CategoriaAutomaticaId));draw();};$('rule-clear').onclick=()=>{chosen.clear();draw();};
 $('rule-delete').onclick=async()=>{if(!chosen.size||!confirm('Excluir '+chosen.size+' sugestão(ões)? Nenhum lançamento financeiro será excluído.'))return;try{await api('/automatic-rules/delete','POST',{ids:[...chosen]});render();toast('Sugestões excluídas.');}catch(e){toast(e.message,true);}};
}
async function suggestionDuplicatesDialog(){
 try{
  const groups=await api('/automatic-rules/duplicates');
  if(!groups.length){modal('Revisar sugestões duplicadas','<div class="wide empty">Nenhuma variante duplicada encontrada.</div>',async()=>{},{noRefresh:true});$('save-modal').classList.add('hidden');$('cancel-modal').textContent='Fechar';return;}
  let preview=null,request=0;
  modal('Revisar sugestões duplicadas','<p class="wide muted">As variantes são agrupadas ignorando acentos, maiúsculas e espaços. Escolha a regra que deve ficar. Nenhum lançamento existente será alterado.</p><label class="wide">Grupo<select id="suggestion-group">'+groups.map((g,i)=>'<option value="'+i+'">'+esc(g.items[0].Descricao)+' ('+g.items.length+' regras)</option>').join('')+'</select></label><label class="wide">Regra mantida<select id="suggestion-keep"></select></label><div id="suggestion-group-list" class="wide"></div><div class="wide"><button type="button" id="suggestion-merge-preview" class="secondary">Conferir mesclagem</button></div><div id="suggestion-merge-result" class="wide"></div><label class="wide">Digite a descrição exata da regra mantida<input id="suggestion-merge-confirm" name="confirmation" autocomplete="off" required></label>',async b=>{if(!preview)throw Error('Gere a prévia antes de confirmar.');await api('/automatic-rules/merge-apply','POST',{target:preview.target,sources:preview.sources,fingerprint:preview.fingerprint,confirmation:b.confirmation});});
  $('save-modal').textContent='Mesclar sugestões';$('save-modal').disabled=true;
  const reset=()=>{request++;preview=null;$('save-modal').disabled=true;$('suggestion-merge-confirm').value='';$('suggestion-merge-result').innerHTML='';};
  const group=()=>groups[Number($('suggestion-group').value)||0];
  const show=()=>{reset();const g=group();$('suggestion-keep').innerHTML=g.items.map(r=>'<option value="'+r.CategoriaAutomaticaId+'">#'+r.CategoriaAutomaticaId+' · '+esc(r.Descricao)+' · '+esc(r.Categoria||'Sem classificação')+'</option>').join('');$('suggestion-keep').value=String(g.items[0].CategoriaAutomaticaId);
   $('suggestion-group-list').innerHTML='<div class="table-wrap"><table><thead><tr><th>Descrição / ID</th><th>Categoria / subcategoria</th><th>Conta</th><th>Tipo</th></tr></thead><tbody>'+g.items.map(r=>'<tr><td>'+esc(r.Descricao)+' <small>#'+r.CategoriaAutomaticaId+'</small></td><td>'+esc(r.Categoria||'')+' / '+esc(r.SubCategoria||'—')+'</td><td>'+esc(r.Conta||'—')+(r.Destino?' → '+esc(r.Destino):'')+'</td><td>'+esc(['Não definido','Receita','Despesa','Transferência'][r.TipoTransacao]||'Não definido')+'</td></tr>').join('')+'</tbody></table></div>';};
  show();$('suggestion-group').onchange=show;$('suggestion-keep').onchange=reset;
  $('suggestion-merge-preview').onclick=async()=>{reset();const n=request,target=Number($('suggestion-keep').value),sources=group().items.map(r=>r.CategoriaAutomaticaId).filter(id=>id!==target);try{const p=await api('/automatic-rules/merge-preview','POST',{target,sources});if(n!==request||!$('suggestion-merge-result'))return;preview=p;$('suggestion-merge-result').innerHTML='<div class="notice"><strong>'+esc(p.keep.Descricao)+' será mantida.</strong><p>'+p.sources.length+' regra(s) removida(s); '+p.conflicts+' com classificação ou conta diferentes. Será preservado o cadastro escolhido. Um backup será criado antes da mesclagem.</p></div>';$('suggestion-merge-confirm').focus();}catch(e){if(n===request)$('suggestion-merge-result').textContent=e.message;}};
  $('suggestion-merge-confirm').oninput=()=>{$('save-modal').disabled=!preview||$('suggestion-merge-confirm').value!==preview.keep.Descricao;};
 }catch(e){toast(e.message,true);}
}
function automaticRuleDialog(x={}){
 const valid=[1,2,3].includes(x.TipoTransacao);
 modal(x.CategoriaAutomaticaId?'Editar sugestão':'Nova sugestão','<label class="wide">Descrição<input name="descricao" required maxlength="200" value="'+esc(x.Descricao)+'"></label><label>Tipo<select name="tipo" id="rule-form-type" required><option value="">Selecione</option><option value="2">Despesa</option><option value="1">Receita</option><option value="3">Transferência</option></select></label><label>Categoria<select name="categoria" id="rule-form-cat" required>'+opts(lookup.categories,'CategoriaId','Nome',x.CategoriaId)+'</select></label><label>Subcategoria<select name="subcategoria" id="rule-form-sub"></select></label><label>Conta (opcional)<select name="conta">'+opts(lookup.accounts,'ContaId','NomeConta',x.ContaId,'Não preencher')+'</select></label><label class="wide" id="rule-form-dest-label">Conta destino (opcional)<select name="destino" id="rule-form-dest">'+opts(lookup.accounts,'ContaId','NomeConta',x.ContaDestinoId,'Não preencher')+'</select></label><p class="muted wide">A regra sugere os campos ao selecionar a descrição. Alterá-la não modifica lançamentos antigos.</p>',async b=>{await api('/automatic-rules'+(x.CategoriaAutomaticaId?'/'+x.CategoriaAutomaticaId:''),x.CategoriaAutomaticaId?'PUT':'POST',b);});
 $('rule-form-type').value=valid?x.TipoTransacao:x.CategoriaAutomaticaId?'':2;
 const sub=()=>{$('rule-form-sub').innerHTML=opts(lookup.subcategories.filter(s=>String(s.CategoriaId)===$('rule-form-cat').value),'SubCategoriaId','Nome',x.SubCategoriaId,'Sem subcategoria');};
 const type=()=>{const show=$('rule-form-type').value==='3';$('rule-form-dest-label').classList.toggle('hidden',!show);$('rule-form-dest').disabled=!show;};
 $('rule-form-cat').onchange=sub;$('rule-form-type').onchange=type;sub();type();
}

function rechargeChart(d){
 const rows=d.recharge.rows.slice(0,12).reverse(),kmax=Math.max(1,...rows.map(x=>x.kwh||0)),dmax=Math.max(1,...rows.map(x=>x.kmCharge||0));
 if(!rows.some(x=>x.kwh!=null||x.kmCharge!=null))return '';
 return '<div class="recharge-visual"><div><h3>Energia por recarga (kWh)</h3>'+rows.map(x=>'<div class="recharge-bar"><span>'+datefmt(x.date)+'</span><div class="recharge-track">'+(x.kwh==null?'':'<i style="width:'+Math.min(100,100*x.kwh/kmax)+'%"></i>')+'</div><b>'+(x.kwh==null?'—':vehNumber(x.kwh,3))+'</b></div>').join('')+'</div><div><h3>Autonomia por carga completa (km)</h3>'+rows.map(x=>'<div class="recharge-bar"><span>'+datefmt(x.date)+'</span><div class="recharge-track autonomy">'+(x.kmCharge==null?'':'<i style="width:'+Math.min(100,100*x.kmCharge/dmax)+'%"></i>')+'</div><b>'+(x.kmCharge==null?'—':vehNumber(x.kmCharge,2))+'</b></div>').join('')+'</div></div>';
}

// Household sharing: monthly ledger analysis, effective-dated user rules.
const householdPercent=n=>new Intl.NumberFormat('pt-BR',{maximumFractionDigits:2}).format(n/100)+'%';
const householdInput=n=>String((n/100).toFixed(2)).replace('.',',');
const householdPlain=s=>String(s??'').trim().replace(',','.');
function householdMonth(p,d){
 const [y,m]=p.split('-').map(Number),v=y*12+m-1+d;
 return String(Math.floor(v/12)).padStart(4,'0')+'-'+String(v%12+1).padStart(2,'0');
}
function householdMetric(title,value,foot,cls=''){
 return '<article class="house-kpi '+cls+'"><span>'+esc(title)+'</span><strong>'+esc(value)+'</strong><small>'+esc(foot)+'</small></article>';
}
function householdHistory(r){
 const present=r.history.filter(x=>x.total!=null);
 if(!present.length)return '<div class="empty">O histórico será exibido a partir da primeira vigência cadastrada.</div>';
 const max=Math.max(1,...present.map(x=>Math.abs(x.total)));
 return '<div class="house-trend-scroll"><div class="house-trend" style="--months:'+r.history.length+'">'+r.history.map(x=>{
  const selected=x.period===r.period,known=x.total!=null,negative=known&&x.total<0;
  return '<button class="house-month '+(selected?'active ':'')+(negative?'credit':'')+'" data-house-month="'+esc(x.period)+'" title="'+esc(monthfmt(x.period)+' · '+(known?money(x.total):'Sem cálculo'))+'"><span>'+ (known?money(x.total):'—') +'</span><div class="house-month-track">'+(known?'<i style="height:'+Math.max(x.total===0?0:3,Math.round(Math.abs(x.total)/max*100))+'%"></i>':'<em></em>')+'</div><small>'+esc(datefmt(x.period))+'</small></button>';
 }).join('')+'</div></div>';
}
function householdBreakdown(r){
 const s=r.summary,max=Math.max(1,...s.groups.map(g=>Math.abs(g.total)));
 return '<section class="panel house-breakdown"><div class="panel-head"><div><h2>Composição das despesas</h2><p>Despesas selecionadas e acréscimos fixos da vigência.</p></div></div>'+s.groups.map((g,i)=>{
  const tint=chartPalette[i%chartPalette.length];
  return '<div class="house-break-row"><div><b>'+esc(g.name)+'</b><small class="muted">'+g.count+' lançamento(s)'+(g.fixed?' · '+money(g.fixed)+' fixo':'')+'</small></div><div class="house-break-track"><i style="--bar:'+tint+';width:'+Math.min(100,Math.abs(g.total)*100/max)+'%"></i></div><strong class="'+(g.total<0?'green-text':'')+'">'+money(g.total)+'</strong></div>';
 }).join('')+'<div class="house-break-total"><span>Total do rateio</span><strong>'+money(s.total)+'</strong></div></section>';
}
function householdGroupRows(r){
 return '<section class="panel house-detail"><div class="panel-head"><div><h2>Memória de cálculo</h2><p>Confira os lançamentos que formam cada grupo, incluindo parcelas.</p></div></div>'+r.summary.groups.map(g=>'<details class="house-group"><summary><span><strong>'+esc(g.name)+'</strong><small>'+g.count+' lançamento(s) · '+esc(g.subcategories.map(x=>x.category+' / '+x.name).join('; ')||'Valor fixo')+'</small></span><b>'+money(g.total)+'</b></summary><div class="house-group-body">'+
 (g.items.length?'<div class="table-wrap"><table class="work-table house-table"><thead><tr><th>Descrição</th><th>Categoria / subcategoria</th><th>Competência</th><th>Conta</th><th>Pagamento</th><th class="num">Valor</th></tr></thead><tbody>'+g.items.map(x=>'<tr><td>'+esc(x.description)+(x.parcel?'<small class="cell-sub">Parcela '+x.parcel+'/'+x.parcels+'</small>':'')+'</td><td>'+esc(x.category)+'<small class="cell-sub">'+esc(x.subcategory)+'</small></td><td>'+esc(x.period.slice(5)+'/'+x.period.slice(0,4))+(x.displayPeriod&&x.displayPeriod!==x.period?'<small class="cell-sub">Exibição: '+esc(x.displayPeriod.slice(5)+'/'+x.displayPeriod.slice(0,4))+'</small>':'')+'</td><td>'+esc(x.account)+'</td><td>'+datefmt(x.date)+'<small class="cell-sub">'+(x.paid?'Efetivado':'Programado')+'</small></td><td class="num '+(x.value<0?'green-text':'')+'">'+money(x.value)+'</td></tr>').join('')+'</tbody></table></div>':'<p class="muted">Não há lançamentos correspondentes nesta competência.</p>')+
 (g.fixed?'<p class="house-fixed"><span>Acréscimo fixo mensal (não é novo lançamento)</span><b>'+money(g.fixed)+'</b></p>':'')+'<div class="house-group-foot"><span>Despesas '+money(g.expenses)+(g.refunds?' · Créditos '+money(g.refunds):'')+'</span><span>Subtotal <b>'+money(g.total)+'</b></span></div></div></details>').join('')+'</section>';
}
function householdVersionList(r){
 return '<section class="panel house-versions no-print"><div class="panel-head"><div><h2>Vigências cadastradas</h2><p>Uma regra vale até o mês anterior à próxima vigência.</p></div><button class="secondary" id="house-add-version">+ Nova vigência</button></div>'+
 (!r.versions.length?'<div class="empty">Nenhuma configuração salva.</div>':r.versions.map((v,i)=>'<div class="house-version-row"><div><b>'+esc(monthfmt(v.from))+'</b><small class="muted">'+esc(v.rule.participants.map(x=>x.name+' '+householdPercent(x.share)).join(' · '))+' · '+(v.rule.basis==='exibicao'?'Competência de exibição':'Competência contábil')+'</small></div><span class="pill '+(r.from===v.from?'paid':'')+'">'+(r.from===v.from?'Vigente no mês':i+1<r.versions.length?'Até '+esc(monthfmt(householdMonth(r.versions[i+1].from,-1))):'Sem término')+'</span><div class="actions"><button class="secondary" data-house-edit="'+esc(v.from)+'">Editar</button><button class="danger" data-house-delete="'+esc(v.from)+'">Excluir</button></div></div>').join(''))+'</section>';
}
function drawHousehold(r){
 const s=r.summary,valid=s.valid,confirmed=r.configured&&valid;
 const basis=r.rule.basis==='exibicao'?'Competência de exibição (ou contábil se ausente)':'Competência contábil';
 const controls='<button class="secondary" id="house-print" '+(!confirmed?'disabled':'')+'>Imprimir visão</button><button class="secondary" id="house-pdf" '+(!confirmed?'disabled':'')+'>Gerar PDF</button><button class="secondary" id="house-csv" '+(!confirmed?'disabled':'')+'>Exportar CSV</button><button class="primary" id="house-config">'+(r.configured?'Editar regra vigente':'Configurar rateio')+'</button>';
 $('content').innerHTML=heading('Rateio doméstico',monthfmt(r.period)+' · '+basis+' · análise sem criar lançamentos adicionais.',controls)+
 '<section class="panel house-period no-print"><button class="secondary" id="house-prev" '+(r.period==='1900-01'?'disabled':'')+' aria-label="Mês anterior">←</button><label>Competência<input type="month" id="house-period" min="1900-01" max="9999-12" value="'+esc(r.period)+'"></label><button class="secondary" id="house-next" '+(r.period==='9999-12'?'disabled':'')+' aria-label="Próximo mês">→</button><div class="house-period-label"><strong>'+esc(monthfmt(r.period))+'</strong><small class="muted">'+esc(basis)+'</small></div></section>'+
 (!r.configured?'<div class="notice house-notice"><strong>Prévia — configuração não salva.</strong><p>As subcategorias de internet, luz e água foram sugeridas pelo nome, inclusive coincidências em categorias diferentes. Confira quais realmente participam do rateio, informe os participantes e o valor fixo mensal antes de utilizar o resultado.</p></div>':'')+
 (!valid?'<div class="notice house-notice"><strong>Rateio indisponível: existem subcategorias removidas.</strong><p>'+s.missing.map(x=>esc(x.group)+' (#'+x.id+')').join(', ')+'. Edite a regra vigente para corrigir a seleção. Nenhum total incompleto será exibido.</p></div>':'')+
 (valid?'<div class="house-kpis">'+householdMetric(r.configured?'Total a dividir':'Total provisório',money(s.total),s.count+' lançamento(s) + acréscimos fixos','house-main')+householdMetric('Despesas variáveis',money(s.expenses),'Despesas financeiras')+householdMetric('Créditos / receitas',money(s.refunds),r.rule.netRefunds?'Deduzidos do rateio':'Não considerados')+householdMetric('Valores fixos',money(s.fixed),'Acréscimos da regra, sem lançamento')+'</div>'+
 '<section class="panel house-shares"><div class="panel-head"><div><h2>Divisão por participante</h2><p>'+ (r.configured?'Percentuais da vigência de '+esc(monthfmt(r.from)):'Modelo provisório de 50% por pessoa')+' · valores ajustados ao centavo.</p></div></div><div class="house-person-grid">'+s.participants.map((p,i)=>'<article class="house-person" style="--share:'+chartPalette[i%chartPalette.length]+'"><div><span>'+esc(p.name)+'</span><b>'+householdPercent(p.share)+'</b></div><strong>'+money(p.value)+'</strong><div class="house-share-track"><i style="width:'+p.share/100+'%"></i></div></article>').join('')+'</div></section>'+
 '<div class="house-analytics">'+householdBreakdown(r)+'<section class="panel"><div class="panel-head"><div><h2>Evolução do rateio</h2><p>Últimas 12 competências com suas respectivas regras.</p></div></div>'+householdHistory(r)+'</section></div><div class="house-status panel"><span>Variável efetivado <b>'+money(s.paid)+'</b></span><span>Variável programado <b>'+money(s.planned)+'</b></span><span>Fixos informativos <b>'+money(s.fixed)+'</b></span></div>'+
 householdGroupRows(r):'')+householdVersionList(r);
 const go=p=>{if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(p)||p<'1900-01')return;$('period').value=p;render();};
 $('house-prev').onclick=()=>{if(r.period>'1900-01')go(householdMonth(r.period,-1));};$('house-next').onclick=()=>{if(r.period<'9999-12')go(householdMonth(r.period,1));};
 $('house-period').onchange=()=>go($('house-period').value);
 document.querySelectorAll('[data-house-month]').forEach(el=>el.onclick=()=>go(el.dataset.houseMonth));
 $('house-config').onclick=()=>householdRuleDialog(r,r.configured?r.versions.find(x=>x.from===r.from):null);
 $('house-add-version').onclick=()=>householdRuleDialog(r,null);
 document.querySelectorAll('[data-house-edit]').forEach(el=>el.onclick=()=>householdRuleDialog(r,r.versions.find(x=>x.from===el.dataset.houseEdit)));
 document.querySelectorAll('[data-house-delete]').forEach(el=>el.onclick=async()=>{
  const from=el.dataset.houseDelete;
  if(!confirm('Excluir a vigência de '+monthfmt(from)+'? Os meses abrangidos passarão a usar a regra anterior, se houver. Nenhum lançamento financeiro será excluído.'))return;
  try{await api('/household/rules','DELETE',{from,revision:r.revision});render();toast('Vigência excluída.');}catch(e){toast(e.message,true);}
 });
 $('house-pdf').onclick=()=>{if(confirmed)specializedPdfDialog('household','Relatório de rateio doméstico',monthfmt(r.period)+' · '+basis,'Divisão entre participantes, gastos por grupo e histórico das competências.',{period:r.period});};
 $('house-print').onclick=()=>{if(!confirmed)return;document.querySelectorAll('.house-detail details').forEach(x=>x.open=true);window.print();};
 $('house-csv').onclick=()=>{if(confirmed)householdCsv(r);};
}
function householdCsv(r){
 const rows=[['Competência do relatório',datefmt(r.period),r.rule.basis,'','','',''],['Resumo','Total a dividir','','','','',householdInput(r.summary.total)],...r.summary.participants.map(x=>['Participante',x.name,householdPercent(x.share),'','','',householdInput(x.value)])];
 for(const g of r.summary.groups){
  rows.push(['Grupo',g.name,'','','','',householdInput(g.total)]);
  if(g.fixed)rows.push(['Fixo',g.name,'','','','',householdInput(g.fixed)]);
  for(const x of g.items)rows.push(['Lançamento',x.description,g.name,x.category+' / '+x.subcategory,datefmt(x.period),datefmt(x.date),householdInput(x.value)]);
 }
 invCsv('MCA-Rateio-'+r.period,['Tipo de linha','Descrição','Grupo / percentual','Classificação','Competência','Pagamento','Valor (R$)'],rows);
}
function householdRuleDialog(r,version){
 const rule=version?.rule||r.rule;
 const draft={participants:rule.participants.map(p=>({name:p.name,percentage:householdInput(p.share)})),groups:rule.groups.map(g=>({name:g.name,subcategories:[...g.subcategories],fixed:g.fixed?householdInput(g.fixed):''}))};
 const from=version?.from||(!r.configured||r.period==='9999-12'?r.period:householdMonth(r.period,1));
 const catalog=new Map(r.catalog.map(x=>[x.id,x]));
 modal(version?'Editar vigência do rateio':'Configurar nova vigência',
 '<label>Vigência a partir de<input type="month" name="from" min="1900-01" max="9999-12" required value="'+esc(from)+'" '+(version?'readonly':'')+'></label><label>Base da competência<select name="basis"><option value="exibicao" '+(rule.basis==='exibicao'?'selected':'')+'>Exibição (como no sistema original)</option><option value="competencia" '+(rule.basis==='competencia'?'selected':'')+'>Competência contábil</option></select></label><label class="check wide"><input name="netRefunds" type="checkbox" '+(rule.netRefunds?'checked':'')+'> Deduzir receitas nas subcategorias selecionadas (estornos/créditos)</label><p class="muted wide">O rateio considera despesas programadas e efetivadas. Transferências entre contas são sempre excluídas. Os valores fixos são apenas informativos e não geram despesas no financeiro.</p>'+
 '<div class="wide house-edit-section"><div class="panel-head"><h3>Participantes e percentuais</h3><button type="button" class="secondary" id="house-person-add">+ Pessoa</button></div><div id="house-edit-people"></div><p id="house-share-sum" class="muted"></p></div>'+
 '<div class="wide house-edit-section"><div class="panel-head"><h3>Grupos de despesas</h3><button type="button" class="secondary" id="house-group-add">+ Grupo</button></div><p class="muted">Cada subcategoria só pode participar de um grupo. Confira o caminho categoria / subcategoria para evitar coincidências de nome. O valor fixo é somado uma vez em cada competência.</p><div id="house-edit-groups"></div></div>',
 async(b,f)=>{
  const input={from:b.from,basis:b.basis,netRefunds:f.netRefunds.checked,revision:r.revision,replace:!!version,participants:draft.participants.map(p=>({name:p.name,percentage:householdPlain(p.percentage)})),groups:draft.groups.map(g=>({name:g.name,subcategories:g.subcategories,fixed:householdPlain(g.fixed)||'0'}))};
  if(version&&input.from!==version.from)throw Error('A vigência de uma regra existente não pode ser alterada. Crie outra vigência.');
  if(version&&!confirm('Salvar alterações a partir de '+monthfmt(b.from)+' até a próxima vigência? Os totais desse intervalo serão recalculados.'))throw Error('Alteração cancelada.');
  await api('/household/rules','PUT',input);if(!version)$('period').value=b.from;
 });
 const shareSum=()=>{
  const sum=draft.participants.reduce((s,p)=>s+Math.round(Number(householdPlain(p.percentage)||0)*100),0);
  $('house-share-sum').textContent='Soma: '+(Number.isFinite(sum)?householdPercent(sum):'inválida')+' · deve totalizar 100%.';
  $('house-share-sum').className=sum===10000?'green-text':'muted';
 };
 const people=()=>{
  $('house-edit-people').innerHTML=draft.participants.map((p,i)=>'<div class="house-edit-person"><label>Nome<input id="house-p-name-'+i+'" maxlength="100" required value="'+esc(p.name)+'"></label><label>Percentual (%)<input id="house-p-share-'+i+'" inputmode="decimal" required value="'+esc(p.percentage)+'"></label><button type="button" class="danger" id="house-p-remove-'+i+'" '+(draft.participants.length<=2?'disabled':'')+'>Remover</button></div>').join('');
  draft.participants.forEach((p,i)=>{$('house-p-name-'+i).oninput=e=>p.name=e.target.value;$('house-p-share-'+i).oninput=e=>{p.percentage=e.target.value;shareSum();};$('house-p-remove-'+i).onclick=()=>{if(draft.participants.length>2){draft.participants.splice(i,1);people();}};});shareSum();
  $('house-person-add').disabled=draft.participants.length>=12;
 };
 const groups=()=>{
  const used=new Set(draft.groups.flatMap(g=>g.subcategories));
  $('house-edit-groups').innerHTML=draft.groups.map((g,i)=>{
   const options=r.catalog.filter(x=>!used.has(x.id)).map(x=>({...x,label:x.category+' / '+x.name}));
   return '<div class="house-edit-group"><div class="house-edit-group-head"><label>Nome do grupo<input required maxlength="100" id="house-g-name-'+i+'" value="'+esc(g.name)+'"></label><label>Valor fixo mensal (R$)<input id="house-g-fixed-'+i+'" inputmode="decimal" placeholder="0,00" value="'+esc(g.fixed)+'"></label><button type="button" class="danger" id="house-g-remove-'+i+'" '+(draft.groups.length<=1?'disabled':'')+'>Remover</button></div>'+
   '<div class="house-class-chips">'+g.subcategories.map((id,j)=>{const x=catalog.get(id);return '<span class="house-class-chip '+(!x?'missing':'')+'">'+esc(x?x.category+' / '+x.name:'Subcategoria removida #'+id)+' <button type="button" class="link-btn" id="house-g-'+i+'-remove-'+j+'" aria-label="Remover subcategoria">×</button></span>';}).join('')+'</div>'+
   '<label>Adicionar subcategoria<select id="house-g-add-'+i+'">'+opts(options,'id','label','','Selecione uma subcategoria')+'</select></label></div>';
  }).join('');
  draft.groups.forEach((g,i)=>{
   $('house-g-name-'+i).oninput=e=>g.name=e.target.value;$('house-g-fixed-'+i).oninput=e=>g.fixed=e.target.value;
   $('house-g-remove-'+i).onclick=()=>{if(draft.groups.length>1){draft.groups.splice(i,1);groups();}};
   $('house-g-add-'+i).onchange=e=>{const id=Number(e.target.value);if(id&&!used.has(id)){g.subcategories.push(id);groups();}};
   g.subcategories.forEach((id,j)=>{$('house-g-'+i+'-remove-'+j).onclick=()=>{g.subcategories.splice(j,1);groups();};});
  });
  $('house-group-add').disabled=draft.groups.length>=30;
 };
 $('house-person-add').onclick=()=>{if(draft.participants.length<12){draft.participants.push({name:'Pessoa '+(draft.participants.length+1),percentage:''});people();}};
 $('house-group-add').onclick=()=>{if(draft.groups.length<30){draft.groups.push({name:'Novo grupo '+(draft.groups.length+1),subcategories:[],fixed:''});groups();}};
 people();groups();
}

function vehFuelExtraDialog(r,x={}){
 const v=r.detail.vehicle;
 modal(x.id?'Editar abastecimento avulso':'Registrar abastecimento avulso','<div class="notice wide"><strong>Somente histórico do veículo</strong><p>Use para abastecimentos pagos por terceiros, registros antigos ou outros casos sem despesa nas suas contas. Não cria lançamento financeiro.</p></div>'+fuelFields({...(!x.id?{fuel:'Etanol',full:true}:{}),...x,fuelDate:x.date||null})+
 '<label>Origem<select name="extraOrigin"><option value="historical" '+(!x.origin||x.origin==='historical'?'selected':'')+'>Histórico sem vínculo</option><option value="third-party" '+(x.origin==='third-party'?'selected':'')+'>Pago por terceiro</option><option value="other" '+(x.origin==='other'?'selected':'')+'>Outro registro avulso</option></select></label><label>Valor total pago (R$), se conhecido<input name="extraValue" inputmode="decimal" placeholder="Opcional — não é despesa financeira" value="'+esc(vehValue(x.value==null?null:x.value/100))+'"></label><label class="wide">Observações<textarea name="extraNotes" maxlength="500">'+esc(x.notes||'')+'</textarea></label><label class="check wide"><input type="checkbox" name="confirmDuplicate"> Confirmar outro abastecimento se já houver registro na mesma data e odômetro</label><p class="muted wide">Informe a data real. Se ainda não souber os litros ou a quilometragem, deixe em branco e edite depois; o consumo só usa intervalos com os dados necessários. O valor pago por outra pessoa é informativo.</p>',
 async(b,f)=>{const input={...readFuelCapture(f),origin:b.extraOrigin,value:String(b.extraValue||'').replace(',','.'),notes:b.extraNotes,confirmDuplicate:f.confirmDuplicate.checked};await api(vehUrl(v,'/fuel-extra'+(x.id?'/'+x.id:'')),x.id?'PUT':'POST',input);vehTab='fuel';vehReset();});
}

const reminderKinds={once:'Uma vez',daily:'Diária',weekly:'Semanal',monthly:'Mensal',yearly:'Anual',period:'Diária por período'};
const deliveryLabels={accepted:'Aceita pelo serviço',failed:'Falhou',expired:'Inscrição expirada',uncertain:'Envio incerto',sending:'Enviando'};
const checkAttr=v=>v?' checked':'';
const disabledAttr=v=>v?' disabled':'';
const localTimestamp=v=>v?new Date(v).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'}):'—';
function noticeStatus(active,label){return '<span class="service-status '+(active?'on':'off')+'"><i></i>'+esc(label)+'</span>';}
function drawNotifications(r){
 const safe=r.secure&&!r.demo,lock=disabledAttr(!r.secure||r.demo),p=r.push,e=r.email;
 const available=typeof window!=='undefined'&&window.isSecureContext&&typeof navigator!=='undefined'&&'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;
 $('content').innerHTML=heading('Notificações','Lembretes agendados por e-mail e notificação no celular. Horário de Brasília.','<button class="primary" id="new-reminder">＋ Novo lembrete</button>')+
 (r.demo?'<div class="notice">Demonstração: o cadastro de lembretes funciona, mas não há envios externos.</div>':!r.secure?'<div class="notice">Acesse pelo computador servidor (localhost) ou por HTTPS confiável para configurar os canais e inscrever o celular.</div>':'')+
 '<div class="settings-grid delivery-grid"><section class="panel"><div class="panel-heading"><h2>E-mail</h2>'+noticeStatus(e.enabled,e.enabled?'Ativado':'Desativado')+'</div><p class="muted">SMTP com TLS. '+esc(e.recipient||'Destinatário não configurado')+'</p><p class="muted">'+esc(e.host)+':'+e.port+' · '+(e.hasPassword?'Senha salva':'Senha não configurada')+'</p><div class="actions"><button class="secondary" id="email-config"'+lock+'>Configurar</button><button class="secondary" id="email-test"'+disabledAttr(!safe||!e.hasPassword||!e.recipient)+'>Enviar teste</button></div></section>'+
 '<section class="panel"><div class="panel-heading"><h2>Notificações no celular</h2>'+noticeStatus(p.enabled,p.enabled?'Ativadas':'Desativadas')+'</div><p class="muted">'+p.devices.length+' dispositivo(s) inscrito(s). No iPhone, adicione o aplicativo à Tela de Início e abra por lá.</p><div class="actions"><button class="secondary" id="push-config"'+lock+'>Configurar</button></div><div class="device-register"><input id="device-name" maxlength="80" placeholder="Nome deste dispositivo" aria-label="Nome deste dispositivo"><button class="primary" id="push-register"'+disabledAttr(!safe||!available||!p.contact)+'>Ativar neste dispositivo</button></div>'+(!available?'<p class="muted">Este navegador ou endereço não permite Web Push. Use HTTPS confiável e um navegador compatível.</p>':'')+'<div class="device-list">'+p.devices.map(d=>'<div class="device-row"><div><strong>'+esc(d.name)+'</strong><small>'+localTimestamp(d.created)+'</small></div><div class="actions"><button class="secondary small" data-test-device="'+esc(d.id)+'"'+lock+'>Testar</button><button class="secondary small" data-remove-device="'+esc(d.id)+'"'+lock+'>Remover</button></div></div>').join('')+'</div></section></div>'+
 '<section class="panel"><div class="panel-heading"><h2>Lembretes agendados</h2><span class="muted">'+r.rules.filter(x=>x.active).length+' ativos</span></div><p class="muted">O servidor precisa estar ligado e conectado à internet. Os lembretes importados do sistema anterior ficam desativados até sua revisão.</p><div class="table-wrap"><table><thead><tr><th>Lembrete</th><th>Recorrência</th><th>Data / hora</th><th>Canais</th><th>Status</th><th></th></tr></thead><tbody>'+r.rules.map(x=>'<tr><td><strong>'+esc(x.title)+'</strong>'+(x.legacyId!=null?'<small class="muted"> · Importado</small>':'')+'</td><td>'+esc(reminderKinds[x.kind])+'</td><td>'+datefmt(x.start)+' · '+esc(x.time)+(x.end?' até '+datefmt(x.end):'')+'</td><td>'+[x.email?'E-mail':'',x.push?'Celular':''].filter(Boolean).join(' + ')+'</td><td>'+noticeStatus(x.active,x.active?'Ativo':'Pausado')+'</td><td><div class="actions"><button class="secondary small" data-edit-reminder="'+x.id+'">Editar</button><button class="secondary small" data-delete-reminder="'+x.id+'">Excluir</button></div></td></tr>').join('')+(r.rules.length?'':'<tr><td colspan="6" class="muted">Nenhum lembrete cadastrado.</td></tr>')+'</tbody></table></div></section>'+
 '<section class="panel"><h2>Histórico técnico de envio</h2><p class="muted">O status aceito indica que o serviço recebeu o envio, não confirma a leitura no celular ou no e-mail. Não há caixa de mensagens.</p><div class="table-wrap"><table><thead><tr><th>Data/hora</th><th>Canal / dispositivo</th><th>Resultado</th><th>Detalhe</th></tr></thead><tbody>'+r.recent.map(x=>'<tr><td>'+localTimestamp(x.updated)+'</td><td>'+esc(x.label)+'</td><td>'+esc(deliveryLabels[x.status]||x.status)+'</td><td>'+esc(x.error||'—')+'</td></tr>').join('')+(r.recent.length?'':'<tr><td colspan="4" class="muted">Nenhum envio automático registrado.</td></tr>')+'</tbody></table></div></section>';
 $('new-reminder').onclick=()=>reminderDialog(null,r);
 $('email-config').onclick=()=>emailDialog(e);
 $('push-config').onclick=()=>pushDialog(p);
 $('email-test').onclick=()=>deliveryAction('/notifications/test-email','POST',{},'Teste aceito pelo servidor de e-mail.');
 $('push-register').onclick=()=>registerDevice(p);
 document.querySelectorAll('[data-edit-reminder]').forEach(b=>b.onclick=()=>reminderDialog(r.rules.find(x=>x.id===b.dataset.editReminder),r));
 document.querySelectorAll('[data-delete-reminder]').forEach(b=>b.onclick=()=>{if(confirm('Excluir este agendamento?'))deliveryAction('/notifications/rules/'+b.dataset.deleteReminder,'DELETE',{},'Lembrete excluído.');});
 document.querySelectorAll('[data-test-device]').forEach(b=>b.onclick=()=>deliveryAction('/notifications/test-push','POST',{id:b.dataset.testDevice},'Teste aceito pelo serviço push.'));
 document.querySelectorAll('[data-remove-device]').forEach(b=>b.onclick=async()=>{if(!confirm('Remover este dispositivo das notificações?'))return;try{await api('/notifications/devices/'+b.dataset.removeDevice,'DELETE',{});if(localStorage.getItem('mca-push-id')===b.dataset.removeDevice){const reg=await navigator.serviceWorker.getRegistration();const sub=await reg?.pushManager.getSubscription();await sub?.unsubscribe();localStorage.removeItem('mca-push-id');}toast('Dispositivo removido.');render();}catch(e){toast(e.message,true);}});
 if(available&&safe)navigator.serviceWorker.register('/sw.js').catch(()=>{});
}
async function deliveryAction(path,method,data,msg){try{const r=await api(path,method,data);if(r.ok===false)throw Error('Envio não aceito.');toast(msg);render();}catch(e){toast(e.message,true);}}
function emailDialog(e){modal('Configurar e-mail','<label>Servidor SMTP<input name="host" required value="'+esc(e.host)+'"></label><label>Porta<input type="number" name="port" required value="'+e.port+'"></label><label>Segurança<select name="mode"><option value="starttls"'+(e.mode==='starttls'?' selected':'')+'>STARTTLS (587)</option><option value="tls"'+(e.mode==='tls'?' selected':'')+'>TLS direto (465)</option></select></label><label>Remetente / usuário<input type="email" name="user" value="'+esc(e.user)+'"></label><label class="wide">Destinatário<input type="email" name="recipient" value="'+esc(e.recipient)+'"></label><label class="wide">Senha de aplicativo<input name="password" type="password" autocomplete="new-password" placeholder="'+(e.hasPassword?'Deixe em branco para manter':'Senha SMTP')+'"></label><label class="check wide"><input type="checkbox" name="clearPassword"> Apagar senha salva</label><label class="check wide"><input type="checkbox" name="enabled"'+checkAttr(e.enabled)+'> Ativar envios agendados por e-mail</label><p class="muted wide">Use uma senha de aplicativo ou credencial SMTP do seu provedor, não a senha de acesso ao MCA Finance.</p>',async b=>await api('/notifications/email','PUT',{...b,enabled:!!b.enabled,clearPassword:!!b.clearPassword}));}
function pushDialog(p){modal('Configurar notificações push','<label class="wide">E-mail de contato do serviço push<input type="email" name="contact" value="'+esc(p.contact)+'"></label><label class="check wide"><input type="checkbox" name="enabled"'+checkAttr(p.enabled)+'> Ativar notificações agendadas</label><label class="check wide"><input type="checkbox" name="showContent"'+checkAttr(p.showContent)+'> Exibir conteúdo na notificação (inclusive tela bloqueada)</label><p class="muted wide">O contato identifica o servidor ao serviço de notificações. Não precisa de senha de e-mail. Depois, inscreva cada celular nesta tela.</p>',async b=>await api('/notifications/push','PUT',{...b,enabled:!!b.enabled,showContent:!!b.showContent}));}
async function registerDevice(p){const button=$('push-register'),name=$('device-name').value.trim();if(!name){toast('Informe o nome do dispositivo.',true);return;}button.disabled=true;try{if(await Notification.requestPermission()!=='granted')throw Error('Permissão de notificações não concedida.');await navigator.serviceWorker.register('/sw.js');const reg=await navigator.serviceWorker.ready;const str=p.publicKey.replaceAll('-','+').replaceAll('_','/');const key=Uint8Array.from(atob(str+'='.repeat((4-str.length%4)%4)),c=>c.charCodeAt(0));let sub=await reg.pushManager.getSubscription();if(sub&&sub.options.applicationServerKey&&String(new Uint8Array(sub.options.applicationServerKey))!==String(key)){await sub.unsubscribe();sub=null;}if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});const result=await api('/notifications/devices','POST',{name,subscription:sub.toJSON()});try{localStorage.setItem('mca-push-id',result.id);}catch{}toast('Dispositivo inscrito. Faça um teste.');render();}catch(e){toast(e.message,true);}finally{button.disabled=false;}}
function reminderDialog(x,r){const v=x||{title:'',message:'',kind:'once',start:r.today,end:'',time:'09:00',active:true,email:r.email.enabled,push:r.push.enabled||!r.email.enabled};modal(x?'Editar lembrete':'Novo lembrete','<label class="wide">Título<input name="title" maxlength="100" required value="'+esc(v.title)+'"></label><label class="wide">Mensagem<textarea name="message" maxlength="500" required rows="4">'+esc(v.message)+'</textarea></label><label>Recorrência<select name="kind">'+Object.entries(reminderKinds).map(([key,label])=>'<option value="'+key+'"'+(v.kind===key?' selected':'')+'>'+label+'</option>').join('')+'</select></label><label>Horário<input type="time" name="time" required value="'+esc(v.time)+'"></label><label>Data inicial<input type="date" name="start" required value="'+esc(v.start)+'"></label><label>Data final (opcional, exceto por período)<input type="date" name="end" value="'+esc(v.end||'')+'"></label><label class="check"><input type="checkbox" name="email"'+checkAttr(v.email)+'> E-mail</label><label class="check"><input type="checkbox" name="push"'+checkAttr(v.push)+'> Celular</label><label class="check wide"><input type="checkbox" name="active"'+checkAttr(v.active)+'> Lembrete ativo</label>',async b=>await api('/notifications/rules'+(x?'/'+x.id:''),x?'PUT':'POST',{...b,active:!!b.active,email:!!b.email,push:!!b.push}));}

const backupLabels={manual:'Manual',automatic:'Automático','pre-restore':'Antes da restauração','pre-change':'Antes de alteração',imported:'Importado',legacy:'Anterior à v0.15'};
const bytesLabel=v=>v>=1048576?(v/1048576).toLocaleString('pt-BR',{maximumFractionDigits:2})+' MB':(v/1024).toLocaleString('pt-BR',{maximumFractionDigits:1})+' KB';
function drawBackups(r){
 const lock=disabledAttr(!r.secure);
 $('content').innerHTML=heading('Backups e restauração','Proteja o banco financeiro e recupere versões anteriores.','<button class="primary" id="backup-create">＋ Criar backup agora</button>')+
 (!r.secure?'<div class="notice">Para importar, baixar, excluir ou restaurar, acesse via HTTPS confiável ou pelo computador servidor (localhost).</div>':'')+
 '<div class="settings-grid delivery-grid"><section class="panel"><div class="panel-heading"><h2>Backup automático</h2>'+noticeStatus(r.policy.enabled,r.policy.enabled?'Ativado':'Desativado')+'</div><p class="muted">Uma cópia por dia, após o horário escolhido, enquanto o servidor estiver ligado. A retenção remove somente backups automáticos antigos.</p><p>Horário: <strong>'+esc(r.policy.time)+'</strong> · Retenção: <strong>'+r.policy.retentionDays+' dias</strong></p><p class="muted">Último backup automático: '+esc(r.policy.lastDay?datefmt(r.policy.lastDay):'—')+'</p><button class="secondary" id="backup-policy">Configurar agendamento</button></section>'+
 '<section class="panel"><h2>Importar cópia existente</h2><p class="muted">Selecione uma cópia SQLite (.db, até 256 MB). A importação verifica a integridade e não altera o banco atual.</p><div class="device-register"><input id="backup-file" type="file" accept=".db,application/octet-stream"'+lock+'><button class="secondary" id="backup-import"'+lock+'>Importar</button></div><p class="muted">Guarde também cópias fora do computador servidor, por exemplo em um HD externo. Senhas e configurações locais não são substituídas pela restauração.</p></section></div>'+
 '<section class="panel"><div class="panel-heading"><h2>Cópias disponíveis</h2><span class="muted">'+r.items.length+' · '+(r.mode==='demo'?'Demonstração':'Ambiente real')+'</span></div><div class="table-wrap"><table><thead><tr><th>Nome / origem</th><th>Data</th><th>Tamanho</th><th>Tipo</th><th>Ações</th></tr></thead><tbody>'+r.items.map(x=>'<tr><td class="backup-name"><strong>'+esc(x.name)+'</strong>'+(x.mode==='unknown'?'<small class="muted">Origem não identificada</small>':'')+'</td><td>'+localTimestamp(x.created)+'</td><td>'+bytesLabel(x.size)+'</td><td>'+esc(backupLabels[x.kind]||x.kind)+'</td><td><div class="actions"><button class="secondary small" data-backup-download="'+esc(x.name)+'"'+lock+'>Baixar</button><button class="secondary small" data-backup-restore="'+esc(x.name)+'"'+lock+'>Conferir / restaurar</button><button class="secondary small" data-backup-delete="'+esc(x.name)+'"'+lock+'>Excluir</button></div></td></tr>').join('')+(r.items.length?'':'<tr><td colspan="5" class="muted">Nenhum backup nesta instalação.</td></tr>')+'</tbody></table></div></section>';
 $('backup-create').onclick=async()=>{const b=$('backup-create');b.disabled=true;try{const x=await api('/backup','POST',{});toast('Backup criado: '+x.filename);render();}catch(e){toast(e.message,true);}finally{b.disabled=false;}};
 $('backup-policy').onclick=()=>modal('Agendamento de backups','<label class="check wide"><input type="checkbox" name="enabled"'+checkAttr(r.policy.enabled)+'> Criar backup automaticamente todos os dias</label><label>Horário<input type="time" name="time" required value="'+esc(r.policy.time)+'"></label><label>Retenção automática (dias)<input name="retentionDays" type="number" min="1" max="365" required value="'+r.policy.retentionDays+'"></label><p class="muted wide">Cópias manuais, importadas e anteriores a restaurações nunca são excluídas por esta política.</p>',async b=>await api('/backups/policy','PUT',{...b,enabled:!!b.enabled}));
 $('backup-import').onclick=async()=>{const file=$('backup-file').files[0],b=$('backup-import');if(!file){toast('Escolha um arquivo .db.',true);return;}if(file.size>r.maxImport){toast('O arquivo ultrapassa 256 MB.',true);return;}b.disabled=true;try{const res=await fetch('/api/backups/import',{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:file});const j=await res.json();if(!res.ok)throw Error(j.error);toast('Cópia importada e validada.');render();}catch(e){toast(e.message||'Falha na importação.',true);}finally{b.disabled=false;}};
 document.querySelectorAll('[data-backup-download]').forEach(b=>b.onclick=()=>{location.href='/api/backups/download?name='+encodeURIComponent(b.dataset.backupDownload);});
 document.querySelectorAll('[data-backup-restore]').forEach(b=>b.onclick=async()=>{b.disabled=true;try{const x=await api('/backups/preview','POST',{name:b.dataset.backupRestore});restoreDialog(x);}catch(e){toast(e.message,true);}finally{b.disabled=false;}});
 document.querySelectorAll('[data-backup-delete]').forEach(b=>b.onclick=()=>{const name=b.dataset.backupDelete;modal('Excluir backup','<p class="wide">Esta ação remove apenas a cópia selecionada, não o banco atual.</p><label class="wide">Digite o nome exato: '+esc(name)+'<input name="confirmation" required autocomplete="off"></label><label class="wide">Senha do MCA Finance<input name="password" type="password" required autocomplete="current-password"></label>',async data=>await api('/backups/delete','POST',{...data,name}));});
}
function restoreDialog(x){modal('Conferir e restaurar backup','<div class="wide notice"><strong>'+esc(x.name)+'</strong><p>'+x.transactions+' lançamentos · '+x.accounts+' contas · '+x.categories+' categorias · '+bytesLabel(x.size)+'</p><p>Competências: '+esc(x.first||'—')+' a '+esc(x.last||'—')+'</p><p>SHA-256: <small class="hash-text">'+esc(x.sha256)+'</small></p></div><p class="wide">Os dados financeiros atuais serão substituídos. Antes disso, o sistema criará uma cópia de segurança. As sessões serão encerradas e os canais de notificação ficarão desativados até serem reativados.</p>'+(x.mode==='unknown'?'<label class="wide check"><input type="checkbox" name="confirmUnknown" required> Conheço a origem da cópia e confirmo que pertence a este ambiente.</label>':'')+'<label class="wide">Digite RESTAURAR<input name="confirmation" required autocomplete="off" pattern="RESTAURAR"></label><label class="wide">Senha do MCA Finance<input name="password" type="password" required autocomplete="current-password"></label>',async b=>{const result=await api('/backups/restore','POST',{...b,confirmUnknown:!!b.confirmUnknown,name:x.name,sha256:x.sha256});showLogin();setTimeout(()=>toast('Restauração concluída. Backup anterior: '+result.previous),0);});$('save-modal').textContent='Restaurar banco';}

// Audit uses the server's authoritative filters and status counts.
function drawAudit(r){
 auditFilter.page=r.page;
 const options=(dict,value)=>'<option value="">Todos</option>'+Object.entries(dict).map(([key,label])=>'<option value="'+esc(key)+'" '+(key===value?'selected':'')+'>'+esc(label)+'</option>').join('');
 const number=n=>Number(n).toLocaleString('pt-BR');
 const status=result=>'<span class="audit-status audit-status-'+esc(result)+'">'+esc(r.outcomes[result]||result)+'</span>';
 const time=at=>new Date(at).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'});
 const cards=[['Eventos',r.total,'neutral'],['Concluídas',r.summary.ok,'green'],['Rejeitadas / falhas',r.summary.rejected+r.summary.failed,'red'],['Interrompidas / em andamento',r.summary.interrupted+r.summary.pending,'amber']];
 $('content').innerHTML=heading('Auditoria administrativa','Histórico independente do banco financeiro · horário de Brasília','<button class="secondary" id="audit-refresh">Atualizar</button><button class="primary" id="audit-export">Exportar CSV</button>')+
 '<div class="audit-kpis">'+cards.map(([label,n,kind])=>'<div class="panel audit-kpi audit-kpi-'+kind+'"><span class="muted">'+esc(label)+'</span><strong>'+number(n)+'</strong></div>').join('')+'</div>'+
 '<section class="panel audit-filters"><form id="audit-form"><div class="filters audit-filter-grid">'+
 '<label>Data inicial<input type="date" id="audit-from" value="'+esc(auditFilter.from)+'"></label><label>Data final<input type="date" id="audit-to" value="'+esc(auditFilter.to)+'"></label>'+
 '<label>Área<select id="audit-area">'+options(r.areas,auditFilter.area)+'</select></label><label>Resultado<select id="audit-result">'+options(r.outcomes,auditFilter.result)+'</select></label><label>Origem<select id="audit-source">'+options(r.sources,auditFilter.source)+'</select></label></div>'+
 '<div class="actions audit-filter-actions"><button type="button" class="secondary" id="audit-reset">Limpar filtros</button><button type="submit" class="primary">Aplicar filtros</button></div></form></section>'+
 '<section class="panel"><div class="panel-head"><div><h2>Histórico de operações</h2><p>'+number(r.total)+' evento(s) no filtro · mais recentes primeiro</p></div></div>'+
 (r.items.length?'<div class="table-wrap"><table class="audit-table"><thead><tr><th>Data e hora</th><th>Operação / área</th><th>Origem</th><th>Resultado</th><th>HTTP</th></tr></thead><tbody>'+r.items.map(x=>'<tr><td><strong>'+esc(time(x.at))+'</strong><small>#'+esc(x.id)+'</small></td><td><strong>'+esc(x.action)+'</strong><small>'+esc(r.areas[x.area]||x.area)+(x.reference?' · Registro #'+esc(x.reference):'')+'</small></td><td>'+esc(r.sources[x.source]||x.source)+'</td><td>'+status(x.result)+'</td><td>'+esc(x.status??'—')+'</td></tr>').join('')+'</tbody></table></div>':'<div class="empty">Nenhum evento para estes filtros.</div>')+
 '<div class="pagination"><span>Página '+r.page+' de '+r.pages+'</span><div class="inline"><button class="secondary" id="audit-prev"'+disabledAttr(r.page<=1)+'>Anterior</button><button class="secondary" id="audit-next"'+disabledAttr(r.page>=r.pages)+'>Próxima</button></div></div></section>'+
 '<section class="panel audit-note"><h2>Sobre o histórico</h2><p class="muted">O registro começa na versão 0.19.0 e não é apagado ao restaurar um backup financeiro. Mostra a operação, o resultado e a origem aproximada; não armazena senhas, valores, descrições financeiras ou detalhes do dispositivo. Uma operação interrompida pode ou não ter sido efetivada: confira os dados antes de repetir. O CSV exporta todos os eventos do filtro, até 25.000.</p></section>';
 $('audit-form').onsubmit=e=>{e.preventDefault();const next={from:$('audit-from').value,to:$('audit-to').value,area:$('audit-area').value,result:$('audit-result').value,source:$('audit-source').value,page:1};if(next.from&&next.to&&next.from>next.to){toast('A data inicial deve anteceder a final.',true);return;}auditFilter=next;render();};
 $('audit-reset').onclick=()=>{auditFilter={from:'',to:'',area:'',result:'',source:'',page:1};render();};
 $('audit-prev').onclick=()=>{if(r.page>1){auditFilter.page=r.page-1;render();}};
 $('audit-next').onclick=()=>{if(r.page<r.pages){auditFilter.page=r.page+1;render();}};
 $('audit-refresh').onclick=()=>render();
 $('audit-export').onclick=async()=>{const button=$('audit-export');button.disabled=true;try{await downloadReport('/api/audit/export?'+new URLSearchParams(auditFilter),'MCA-Auditoria-'+dateNow()+'.csv');}catch(e){toast(e.message,true);}finally{button.disabled=false;}};
}

// Historical balances: server-side aggregation, explicit date basis, no ledger mutations.
const balanceBasisLabels={pagamento:'Data de pagamento (dia a dia)',competencia:'Competência contábil (mês/ano)',exibicao:'Competência de exibição (mês/ano)'};
const balanceScopeLabels={all:'Todas as contas',active:'Somente ativas',dashboard:'Ativas exibidas no painel'};
const balanceTabs=active=>'<div class="balance-tabs no-print"><button id="balance-tab-main" class="'+(active==='balances'?'primary':'secondary')+'">Saldos por período</button><button id="balance-tab-review" class="'+(active==='review'?'primary':'secondary')+'">Conferência de dados</button></div>';
function wireBalanceTabs(){
 $('balance-tab-main').onclick=()=>{balanceTab='balances';render();};
 $('balance-tab-review').onclick=()=>{balanceTab='review';render();};
}
function balanceOptions(options,current){return Object.entries(options).map(([key,label])=>'<option value="'+esc(key)+'" '+(key===current?'selected':'')+'>'+esc(label)+'</option>').join('');}
function balanceMoneyCell(n,emphasis=false){return '<td class="balance-table-number '+(n<0?'red-text':'')+'">'+(emphasis?'<strong>':'')+money(n)+(emphasis?'</strong>':'')+'</td>';}
function balanceTimeline(r){
 const points=[{period:'Abertura',closing:r.sum.opening,closingEffective:r.sum.openingEffective},...r.monthly];
 const values=points.flatMap(p=>[p.closing,p.closingEffective]),min=Math.min(0,...values),max=Math.max(0,...values),range=Math.max(1,max-min);
 const w=Math.max(620,points.length*48+100),h=245,left=80,right=w-22,top=18,bottom=205;
 const x=i=>left+(right-left)*i/Math.max(1,points.length-1),y=n=>bottom-(n-min)/range*(bottom-top);
 const grid=Array.from({length:5},(_,i)=>{const n=min+range*i/4;return '<line x1="'+left+'" x2="'+right+'" y1="'+y(n)+'" y2="'+y(n)+'" class="balance-gridline"/><text x="'+(left-8)+'" y="'+(y(n)+4)+'" text-anchor="end">'+esc(shortMoney(n))+'</text>';}).join('');
 const line=key=>points.map((p,i)=>x(i)+','+y(p[key])).join(' ');
 const mark=(key,c)=>points.map((p,i)=>'<circle cx="'+x(i)+'" cy="'+y(p[key])+'" r="3.5" fill="'+c+'"><title>'+esc((i?monthfmt(p.period):p.period)+' · '+money(p[key]))+'</title></circle>').join('');
 const every=Math.max(1,Math.ceil(points.length/12));
 return '<div class="balance-chart-legend"><span><i style="background:#35c9a0"></i>Efetivo</span><span><i style="background:#f5a64a"></i>Projetado</span></div><div class="balance-chart-scroll"><svg role="img" aria-label="Evolução do saldo efetivo e projetado" viewBox="0 0 '+w+' '+h+'" style="min-width:'+w+'px">'+grid+'<polyline points="'+line('closing')+'" fill="none" stroke="#f5a64a" stroke-width="2.4" stroke-dasharray="7 4" stroke-linejoin="round"/><polyline points="'+line('closingEffective')+'" fill="none" stroke="#35c9a0" stroke-width="2.8" stroke-linejoin="round"/>'+mark('closing','#f5a64a')+mark('closingEffective','#35c9a0')+points.map((p,i)=>i===0||i===points.length-1||i%every===0?'<text x="'+x(i)+'" y="228" text-anchor="middle">'+esc(i?shortMonth(p.period):'Abertura')+'</text>':'').join('')+'</svg></div>';
}
function drawBalanceHistory(r){
 balanceFilter={base:r.basis,from:r.start,to:r.end,scope:r.scope,account:r.account===null?'':String(r.account)};
 const dateType=r.basis==='pagamento'?'date':'month',fmt=v=>r.basis==='pagamento'?datefmt(v):shortMonth(v),x=r.sum;
 const accountOpts=(scope,selected)=>'<option value="">Todas do escopo</option>'+r.accounts.filter(a=>scope==='all'||a.active&&(scope!=='dashboard'||a.dashboard)).map(a=>'<option value="'+a.id+'" '+(String(a.id)===String(selected)?'selected':'')+'>'+esc(a.name+(a.active?'':' (inativa)'))+'</option>').join('');
 const cell=(a)=>[a.initial,a.openingEffective,a.opening,a.income,a.expense,a.transferIn,a.transferOut,a.externalPayments??0,a.net,a.closingEffective,a.closing].map((v,i)=>balanceMoneyCell(v,i>=9)).join('');
 const accounts=r.items.map(a=>'<tr><td><strong class="balance-account-name">'+(catalogThumb('accounts',a.id,'small-thumb')||'<i style="background:'+color(a.color)+'"></i>')+esc(a.name)+'</strong><small>'+esc(a.type||'Conta')+(a.active?'':' · Inativa')+'</small></td>'+cell(a)+'</tr>').join('');
 const monthly=r.monthly.map(a=>'<tr><td>'+esc(monthfmt(a.period))+'</td>'+[a.openingEffective,a.opening,a.income,a.expense,a.transferIn,a.transferOut,a.externalPayments??0,a.net,a.closingEffective,a.closing].map((v,i)=>balanceMoneyCell(v,i>=8)).join('')+'</tr>').join('');
 $('content').innerHTML=heading('Saldos por período','Reconcilie o movimento e os saldos acumulados de cada conta.','<button class="secondary" id="balance-print">Imprimir visão</button>')+balanceTabs('balances')+
 '<section class="panel no-print"><form id="balance-form"><div class="balance-filter-grid"><label>Base de análise<select id="balance-base">'+balanceOptions(balanceBasisLabels,r.basis)+'</select></label><label>De<input type="'+dateType+'" required id="balance-from" value="'+esc(r.start)+'"></label><label>Até<input type="'+dateType+'" required id="balance-to" value="'+esc(r.end)+'"></label><label>Escopo<select id="balance-scope">'+balanceOptions(balanceScopeLabels,r.scope)+'</select></label><label>Conta<select id="balance-account">'+accountOpts(r.scope,r.account)+'</select></label></div><div class="actions balance-filter-actions"><button type="button" class="secondary" id="balance-current">Mês atual</button><button type="button" class="secondary" id="balance-year">Ano atual</button><button type="submit" class="primary" id="balance-apply">Consultar saldos</button></div></form></section>'+
 '<div class="balance-range"><strong>'+esc(balanceBasisLabels[r.basis])+' · '+esc(fmt(r.start))+' a '+esc(fmt(r.end))+'</strong><small>Situação efetiva em '+datefmt(r.today)+' · '+r.items.length+' conta(s)</small></div>'+
 '<div class="balance-kpis">'+kpi('Abertura efetiva',x.openingEffective,'Antes do intervalo',x.openingEffective<0?'red':'','↦')+kpi('Movimento líquido efetivo',x.netEffective,'Dentro do intervalo',x.netEffective<0?'red':'green','↔')+kpi('Fechamento efetivo',x.closingEffective,'Até o fim selecionado',x.closingEffective<0?'red':'green','✓')+kpi('Fechamento projetado',x.closing,'Inclui programados',x.closing<0?'red':'','≈')+'</div>'+
 ((r.warnings.undated||r.warnings.unlinked)?'<div class="notice balance-alert">'+(r.warnings.undated?'<p><strong>'+r.warnings.undated+'</strong> lançamento(s) sem data válida na base escolhida, não incluídos nos saldos por período.</p>':'')+(r.warnings.unlinked?'<p><strong>'+r.warnings.unlinked+'</strong> transferência(s) sem par vinculado consideradas como registros de origem única até a data final. Confira o histórico, sem duplicar lançamentos.</p>':'')+'<button class="secondary no-print" id="balance-review-open">Conferir dados</button></div>':'')+
 '<section class="panel"><h2>Evolução dos saldos</h2><p class="muted">Saldo inicial do intervalo e fechamento de cada mês, limitado às datas aplicadas.</p>'+balanceTimeline(r)+'</section>'+
 '<section class="panel"><div class="panel-head"><div><h2>Demonstrativo por conta</h2><p>Movimento integral do intervalo e saldos acumulados.</p></div><button class="secondary no-print" id="balance-csv">Exportar CSV</button></div><div class="table-wrap balance-table-scroll" tabindex="0" role="region" aria-label="Demonstrativo por conta, deslize para ver todas as colunas"><table class="balance-table"><thead><tr><th>Conta</th><th>Inicial cadastrado</th><th>Abertura efetiva</th><th>Abertura projetada</th><th>Receitas</th><th>Despesas</th><th>Transf. recebidas</th><th>Transf. enviadas</th><th>Pag. avulsos cartão</th><th>Mov. líquido</th><th>Fech. efetivo</th><th>Fech. projetado</th></tr></thead><tbody>'+accounts+(accounts?'':'<tr><td colspan="12">Nenhuma conta no escopo.</td></tr>')+'</tbody><tfoot><tr><th>Total</th>'+cell(x)+'</tr></tfoot></table></div></section>'+
 '<section class="panel"><div class="panel-head"><div><h2>Demonstrativo mensal</h2><p>Transferências entre contas do escopo se compensam no movimento líquido.</p></div><button class="secondary no-print" id="balance-monthly-csv">Exportar CSV</button></div><div class="table-wrap balance-table-scroll" tabindex="0" role="region" aria-label="Demonstrativo mensal, deslize para ver todas as colunas"><table class="balance-table"><thead><tr><th>Mês</th><th>Abertura efetiva</th><th>Abertura projetada</th><th>Receitas</th><th>Despesas</th><th>Transf. recebidas</th><th>Transf. enviadas</th><th>Pag. avulsos cartão</th><th>Mov. líquido</th><th>Fech. efetivo</th><th>Fech. projetado</th></tr></thead><tbody>'+monthly+'</tbody></table></div></section>'+
 '<section class="panel"><h2>Como interpretar</h2><p class="muted">A abertura soma o saldo inicial cadastrado e os movimentos anteriores à data inicial. Efetivo considera pagamento até hoje; projetado inclui todos os registros da base até o fim do período. Na base contábil ou de exibição, pagar hoje pode alterar retrospectivamente a visão efetiva, pois não é extrato histórico de caixa. Para conferir saldo por dia, use a base de pagamento. O saldo inicial não possui uma data de referência no cadastro legado. O sistema não consulta extratos bancários nem corrige automaticamente registros antigos.</p></section>';
 wireBalanceTabs();
 const lastDay=monthLast;
 $('balance-base').onchange=()=>{const day=$('balance-base').value==='pagamento',a=$('balance-from').value.slice(0,7),b=$('balance-to').value.slice(0,7);$('balance-from').type=$('balance-to').type=day?'date':'month';$('balance-from').value=day&&a?a+'-01':a;$('balance-to').value=day&&b?lastDay(b):b;};
 $('balance-scope').onchange=()=>{$('balance-account').innerHTML=accountOpts($('balance-scope').value,$('balance-account').value);};
 const setRange=year=>{const d=dateNow(),day=$('balance-base').value==='pagamento',m=d.slice(0,7);$('balance-from').value=year?(d.slice(0,4)+'-01'+(day?'-01':'')):(m+(day?'-01':''));$('balance-to').value=year?(d.slice(0,4)+'-12'+(day?'-31':'')):(day?lastDay(m):m);};
 $('balance-current').onclick=()=>setRange(false);$('balance-year').onclick=()=>setRange(true);
 $('balance-form').onsubmit=async e=>{e.preventDefault();const next={base:$('balance-base').value,from:$('balance-from').value,to:$('balance-to').value,scope:$('balance-scope').value,account:$('balance-account').value};if(!next.from||!next.to||next.from>next.to){toast('Intervalo de datas inválido.',true);return;}const button=$('balance-apply'),request=++currentApi;button.disabled=true;try{const result=await api('/balance-history?'+new URLSearchParams(next));if(request===currentApi&&page==='balances')drawBalanceHistory(result);}catch(e){if(request===currentApi)toast(e.message,true);}finally{button.disabled=false;}};
 const exportCsv=async view=>{try{await downloadReport('/api/balance-history/export?'+new URLSearchParams({...balanceFilter,view}),'MCA-Saldos-'+view+'-'+r.start+'-a-'+r.end+'.csv');}catch(e){toast(e.message,true);}};
 $('balance-print').onclick=()=>window.print();$('balance-csv').onclick=()=>exportCsv('accounts');$('balance-monthly-csv').onclick=()=>exportCsv('monthly');
 if($('balance-review-open'))$('balance-review-open').onclick=()=>{balanceTab='review';render();};
}
function drawLedgerReview(r){
 ledgerReviewFilter.page=r.page;
 const total=Object.values(r.counts).reduce((n,x)=>n+x,0);
 const cards=Object.entries(r.kinds).map(([key,label])=>'<button class="panel review-count '+(ledgerReviewFilter.kind===key?'selected':'')+'" data-review-kind="'+esc(key)+'"><span>'+esc(label)+'</span><strong class="'+(r.counts[key]?'review-warn':'')+'">'+r.counts[key]+'</strong></button>').join('');
 $('content').innerHTML=heading('Conferência de dados','Verificação de registros legados e integridade dos vínculos.','<button class="secondary" id="review-export">Exportar CSV</button><button class="secondary" id="review-refresh">Atualizar conferência</button>')+balanceTabs('review')+
 '<div class="notice">Os apontamentos não significam necessariamente erro financeiro. A consulta não altera dados: você pode abrir o registro para editar ou regularizar uma transferência simples após conferir o extrato, com prévia e backup. Pares ambíguos continuam bloqueados.</div>'+
 '<div class="review-grid">'+cards+'</div><section class="panel"><div class="panel-head"><div><h2>Registros para conferir</h2><p>'+r.total+' apontamento(s) de '+total+' no histórico.</p></div><label>Tipo de apontamento<select id="review-kind">'+balanceOptions({all:'Todos',...r.kinds},ledgerReviewFilter.kind)+'</select></label></div>'+
 '<div class="table-wrap"><table class="review-table"><thead><tr><th>Registro</th><th>Conta / competência</th><th>Apontamento</th><th>Orientação</th></tr></thead><tbody>'+r.items.map(x=>'<tr><td><strong>#'+esc(x.id)+' · '+esc(x.description)+'</strong>'+(x.related?'<small>Vínculo #'+esc(x.related)+'</small>':'')+'</td><td>'+esc(x.account)+(x.destination?' → '+esc(x.destination):'')+'<small>'+esc(x.period?shortMonth(x.period):'—')+' · '+money(x.amount)+(x.payment?' · '+datefmt(x.payment):'')+'</small></td><td><strong>'+esc(r.kinds[x.kind])+'</strong></td><td>'+esc(x.reason)+'<div class="inline review-actions"><button class="secondary" data-review-open="'+x.id+'">Abrir lançamento</button>'+(x.kind==='unlinked'?'<button class="secondary" data-review-normalize="'+x.id+'">Regularizar vínculo</button>':'')+'</div></td></tr>').join('')+(r.items.length?'':'<tr><td colspan="4" class="muted">Nenhum apontamento para este filtro.</td></tr>')+'</tbody></table></div><div class="pagination"><span>Página '+r.page+' de '+r.pages+'</span><div class="inline"><button class="secondary" id="review-prev"'+disabledAttr(r.page<=1)+'>Anterior</button><button class="secondary" id="review-next"'+disabledAttr(r.page>=r.pages)+'>Próxima</button></div></div></section>';
 wireBalanceTabs();
 const filter=key=>{ledgerReviewFilter={kind:key,page:1};render();};
 $('review-kind').onchange=()=>filter($('review-kind').value);document.querySelectorAll('[data-review-kind]').forEach(b=>b.onclick=()=>filter(b.dataset.reviewKind));
 $('review-export').onclick=async()=>{try{await downloadReport('/api/ledger-review/export?'+new URLSearchParams({kind:ledgerReviewFilter.kind}),'MCA-Conferencia.csv');}catch(e){toast(e.message,true);}};
 document.querySelectorAll('[data-review-open]').forEach(el=>el.onclick=async()=>{try{const l=await api('/transactions/'+el.dataset.reviewOpen);if(l.TipoTransacao===3&&!l.LancamentoVinculadoId){await legacyTransferDialog(l.LancamentoId);return;}transactionDialog(l);}catch(e){toast(e.message,true);}});
 document.querySelectorAll('[data-review-normalize]').forEach(el=>el.onclick=()=>legacyTransferDialog(Number(el.dataset.reviewNormalize)));
 $('review-refresh').onclick=()=>render();$('review-prev').onclick=()=>{if(r.page>1){ledgerReviewFilter.page--;render();}};$('review-next').onclick=()=>{if(r.page<r.pages){ledgerReviewFilter.page++;render();}};
}

async function legacyTransferDialog(id){
 try{const p=await api('/ledger-review/transfer/'+id),r=p.record;
  modal('Regularizar transferência #'+id,'<div class="wide notice"><strong>'+esc(r.description)+'</strong><p>'+esc(r.from||'—')+' → '+esc(r.to||'—')+' · '+money(r.amount)+' · '+esc(r.period?datefmt(r.period):'Sem competência')+'</p></div>'+(p.allowed?'<div class="wide notice">O sistema já contabiliza as duas contas para este lançamento antigo. Será criada uma segunda linha vinculada, preservando o original, os saldos e os totais apurados. Confira o extrato: prossiga somente se esta for realmente uma transferência de ponta única. Haverá backup prévio.</div><label class="wide">Digite o ID '+id+' para confirmar<input name="confirmation" id="legacy-transfer-confirm" required inputmode="numeric"></label>':'<div class="wide"><strong>Regularização bloqueada</strong><ul>'+p.blockers.map(b=>'<li>'+esc(b)+'</li>').join('')+'</ul>'+(p.candidates.length?'<p>Possíveis contrapartes: '+p.candidates.map(x=>'#'+x).join(', ')+'</p>':'')+'<p>Confira os dados do extrato antes de qualquer ajuste manual.</p></div>'),async b=>{if(!p.allowed)throw Error('Regularização não permitida.');await api('/ledger-review/transfer/'+id,'POST',{fingerprint:p.fingerprint,confirmation:b.confirmation});});
  $('save-modal').textContent='Regularizar vínculo';$('save-modal').disabled=true;if(p.allowed)$('legacy-transfer-confirm').oninput=()=>{$('save-modal').disabled=$('legacy-transfer-confirm').value!==String(id);};else{$('save-modal').classList.add('hidden');$('cancel-modal').textContent='Fechar';}
 }catch(e){toast(e.message,true);}
}
// Custom catalogue pictures: local browser decode and PNG conversion. The
// original file, its name and EXIF are never sent to the server.
function catalogImageSrc(kind,id){
 const n=Number(id),rev=lookup?.images?.[kind]?.[String(n)];
 if(!['accounts','categories','subcategories'].includes(kind)||!Number.isSafeInteger(n)||n<1||!(/^[a-f0-9]{64}$/.test(rev||'')))return '';
 return '/api/catalog-images/'+kind+'/'+n+'?v='+rev;
}
function catalogThumb(kind,id,variant='small-thumb'){
 const src=catalogImageSrc(kind,id);return src?'<img class="catalog-thumb '+variant+'" src="'+esc(src)+'" alt="" loading="lazy" decoding="async">':'';
}
function catalogImageEditor(kind,id,label){
 const src=catalogImageSrc(kind,id);
 return '<section class="wide catalog-image-editor"><div><strong>'+esc(label)+'</strong><p class="muted">Escolha uma imagem. O navegador ajusta para até 256 × 256 px, preservando a proporção.</p></div><div class="catalog-image-layout"><div class="catalog-image-preview" id="catalog-image-preview">'+(src?'<img src="'+esc(src)+'" alt="Imagem atual">':'<span>Sem imagem</span>')+'</div><div class="catalog-image-tools"><label>Arquivo de imagem<input type="file" id="catalog-image-file" accept="image/*,.ico,.bmp,.avif,.svg,.heic,.heif,.tiff"></label><small class="muted">JPG, PNG, WebP, GIF, BMP e outros formatos compatíveis · até 12 MB. Animações tornam-se estáticas.</small><button type="button" id="catalog-image-remove" class="secondary"'+(src?'':' disabled')+'>Remover imagem</button><small id="catalog-image-status" role="status">'+(src?'Imagem salva no cadastro.':'')+'</small></div></div></section>';
}
async function rasterizeCatalogImage(file){
 if(!file||!file.size||file.size>12*1024*1024)throw Error('Escolha um arquivo de imagem de até 12 MB.');
 const url=URL.createObjectURL(file);
 try{
  const image=new Image();
  await new Promise((ok,fail)=>{image.onload=ok;image.onerror=()=>fail(Error('O navegador não conseguiu abrir esta imagem. Tente PNG, JPG ou WebP.'));image.src=url;});
  const w=image.naturalWidth,h=image.naturalHeight;
  if(!w||!h||w*h>32000000||w>16000||h>16000)throw Error('Imagem muito grande. Reduza a resolução para até 32 megapixels.');
  const scale=Math.min(1,256/Math.max(w,h)),canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));
  const ctx=canvas.getContext('2d',{alpha:true});if(!ctx)throw Error('Não foi possível processar a imagem neste navegador.');
  ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(image,0,0,canvas.width,canvas.height);
  const data=canvas.toDataURL('image/png');if(!data.startsWith('data:image/png;base64,'))throw Error('Não foi possível converter a imagem.');
  if(data.length>Math.ceil(320*1024*4/3)+32)throw Error('Imagem convertida muito grande. Escolha outra imagem.');
  return {data,width:canvas.width,height:canvas.height};
 }finally{URL.revokeObjectURL(url);}
}
function wireCatalogImageEditor(kind,id){
 const input=$('catalog-image-file'),preview=$('catalog-image-preview'),status=$('catalog-image-status'),remove=$('catalog-image-remove');
 let change=undefined,pending=false,error='',seq=0;
 input.onchange=async()=>{
  const file=input.files?.[0];if(!file)return;
  const current=++seq;pending=true;error='';status.textContent='Processando imagem…';remove.disabled=false;
  try{
   const p=await rasterizeCatalogImage(file);if(current!==seq)return;
   change=p.data;preview.innerHTML='<img src="'+esc(p.data)+'" alt="Prévia da nova imagem">';status.textContent=p.width+' × '+p.height+' px · pronta para salvar';
  }catch(e){if(current===seq){error=e.message||'Não foi possível processar a imagem.';status.textContent=error;}}
  finally{if(current===seq)pending=false;}
 };
 remove.onclick=()=>{seq++;pending=false;error='';change=null;input.value='';preview.innerHTML='<span>Sem imagem</span>';remove.disabled=true;status.textContent='A remoção será aplicada ao salvar.';};
 return {value(){if(pending)throw Error('Aguarde o processamento da imagem.');if(error)throw Error(error+' Selecione outra imagem ou remova a seleção.');return change;}};
}
function catalogDeleteButton(id){return id?'<div class="wide catalog-danger-zone"><button type="button" class="danger-link" id="catalog-delete">Excluir cadastro</button><small class="muted">Somente quando não houver utilização.</small></div>':'';}
function wireCatalogDelete(kind,id){
 if(!id)return;const button=$('catalog-delete');
 button.onclick=async()=>{
  button.disabled=true;
  try{
   const r=await api('/'+kind+'/'+id+'/delete-preview');
   if($('catalog-delete')!==button||!$('dialog').open)return;
   modal('Excluir cadastro','<div class="wide"><h3>'+esc(r.name)+'</h3>'+(r.allowed?'<p class="notice">Cadastro sem vínculos encontrados. Será criado um backup antes de excluir. '+(r.hasImage?'A imagem será removida junto com o cadastro. ':'')+'Nenhum lançamento será excluído.</p><label>Digite exatamente o nome do cadastro<input id="catalog-confirm" name="confirmation" required autocomplete="off" placeholder="'+esc(r.name)+'"></label>':'<div class="notice">A exclusão não é permitida. Resolva os vínculos ou mantenha o cadastro.</div><ul class="catalog-blockers">'+r.blockers.map(b=>'<li><span>'+esc(b.source)+'</span><b>'+b.count+'</b></li>').join('')+'</ul>')+'</div>',async b=>{if(!r.allowed)throw Error('Cadastro em utilização.');if(b.confirmation!==r.name)throw Error('O nome digitado não confere.');await api('/'+kind+'/'+id,'DELETE',{confirmation:b.confirmation,fingerprint:r.fingerprint});});
   $('save-modal').textContent='Excluir definitivamente';$('save-modal').className='danger-button';$('save-modal').disabled=true;
   if(r.allowed)$('catalog-confirm').oninput=()=>{$('save-modal').disabled=$('catalog-confirm').value!==r.name;};
   else{$('save-modal').classList.add('hidden');$('cancel-modal').textContent='Fechar';}
  }catch(e){toast(e.message,true);}finally{button.disabled=false;}
 };
}

async function exportCatalog(kind){const names={accounts:'Contas',types:'Tipos-de-conta',categories:'Categorias',subcategories:'Subcategorias'};if(!Object.hasOwn(names,kind))return;try{await downloadReport('/api/catalog-export/'+kind,'MCA-Cadastro-'+names[kind]+'.csv');}catch(e){toast(e.message,true);}}

function drawMonthlySummary(r){
 const t=r.totals,fmt=(v)=>'<strong class="'+(v<0?'negative':'positive')+'">'+money(v)+'</strong>';
 const metric=(label,val,cls='')=>'<div class="classic-metric '+cls+'"><small>'+esc(label)+'</small><strong>'+money(val)+'</strong></div>';
 const accounts=(items,current)=>items.map(a=>'<div class="classic-account" style="--account-color:'+color(a.color)+'"><div class="classic-account-name"><span>'+esc(a.name)+'</span><small>'+esc(a.type||'')+'</small></div><div class="classic-account-values"><div><small>'+(current?'Projetado no mês':'Efetivo até hoje')+'</small>'+fmt(current?a.closing:a.closingEffective)+'</div><div><small>'+(current?'Efetivo':'Projetado')+'</small>'+fmt(current?a.closingEffective:a.closing)+'</div></div><div class="classic-account-flow"><span>Entradas '+money(a.income+a.transferIn)+'</span>'+(a.externalPayments?'<span>Pag. avulsos '+money(a.externalPayments)+'</span>':'')+'<span>Saídas '+money(a.expense+a.transferOut)+'</span></div></div>').join('')||'<p class="muted">Nenhuma conta neste escopo.</p>';
 const grid=(name,list,kind)=>{
  const data=[...list].sort((a,b)=>(monthlySort.key==='value'?a.value-b.value:String(a[monthlySort.key]??'').localeCompare(String(b[monthlySort.key]??''),'pt-BR'))*monthlySort.direction);
  const head=(key,label)=>'<button class="classic-sort" data-monthly-sort="'+key+'">'+label+(monthlySort.key===key?(monthlySort.direction===1?' ↑':' ↓'):'')+'</button>';
  return '<section class="panel classic-ledger"><div class="classic-section-head '+kind+'"><h3>'+name+'</h3><strong>'+money(list.reduce((sum,x)=>sum+x.value,0))+'</strong></div><div class="table-wrap classic-table"><table><thead><tr><th>'+head('payment','Pagamento')+'</th><th>'+head('description','Descrição / conta')+'</th><th class="num">'+head('value','Valor')+'</th></tr></thead><tbody>'+data.map(a=>'<tr class="'+(!a.paid?'classic-planned':'')+'"><td>'+datefmt(a.payment)+'</td><td><button class="classic-entry" data-classic-entry="'+a.id+'" title="Editar lançamento">'+esc(a.description)+'</button><small><span class="classic-dot" style="background:'+color(a.color)+'"></span>'+esc(a.account)+' · '+esc(a.subcategory||a.category||'')+(!a.paid?' · Previsto':'')+'</small></td><td class="num">'+money(a.value)+'</td></tr>').join('')+'</tbody></table>'+(data.length?'':'<p class="muted classic-empty">Nenhum lançamento.</p>')+'</div></section>';
 };
 $('content').innerHTML=heading('Resumo mensal','Visão clássica do MCA Finance • Ctrl+Shift+S','<button id="classic-new" class="primary">＋ Novo lançamento</button>')+
 '<div class="panel classic-filter"><div class="classic-month"><button id="classic-prev" aria-label="Mês anterior">‹</button><strong>'+esc(monthfmt(r.period))+'</strong><button id="classic-next" aria-label="Próximo mês">›</button><button id="classic-today">Hoje</button></div><label>Conta<select id="classic-account"><option value="">Todas as contas</option>'+r.accounts.map(a=>'<option value="'+a.id+'" '+(a.id===r.account?'selected':'')+'>'+esc(a.name)+'</option>').join('')+'</select></label><label>Competência<select id="classic-base"><option value="exibicao" '+(r.base==='exibicao'?'selected':'')+'>Exibição</option><option value="competencia" '+(r.base==='competencia'?'selected':'')+'>Contábil</option></select></label><label class="check"><input type="checkbox" id="classic-all" '+(r.scope==='active'?'checked':'')+'> Todas as contas ativas</label><label class="check"><input type="checkbox" id="classic-transfers" '+(r.showTransfers?'checked':'')+'> Mostrar transferências</label></div>'+
 '<div class="classic-metrics">'+metric('Saldo anterior (efetivo)',t.opening)+metric('Salário',t.salary,'income')+metric('Outras receitas',t.otherIncome,'income')+metric('Despesas totais',t.expenses,'expense')+metric('Despesas pagas',t.paidExpenses)+metric('Saldo devedor',t.remaining,'expense')+(t.externalPayments?metric('Pag. avulsos cartão',t.externalPayments):'')+metric('Saldo líquido efetivo',t.effective,t.effective<0?'expense':'income')+metric('Fechamento projetado',t.projected,t.projected<0?'expense':'income')+metric('Saldo de hoje',t.todayBalance,t.todayBalance<0?'expense':'income')+'</div>'+
 '<div class="classic-layout">'+grid('Ativos / receitas',r.receipts,'income')+grid('Passivos / despesas',r.expenses,'expense')+'<section class="panel classic-accounts"><div class="classic-section-head"><h3>Contas · mês atual</h3><small>'+esc(monthfmt(r.current))+'</small></div>'+accounts(r.cardsCurrent,true)+'</section><section class="panel classic-accounts"><div class="classic-section-head"><h3>Contas · competência</h3><small>'+esc(monthfmt(r.period))+'</small></div>'+accounts(r.cardsSelected,false)+'</section></div>'+
 '<p class="muted">Transferências e pagamentos avulsos de cartões não são receitas nem despesas; seus efeitos nos saldos são contabilizados separadamente. Saldo efetivo considera o pagamento até '+datefmt(r.today)+'. Saldo de hoje considera todos os pagamentos até essa data, independentemente da competência.</p>';
 const changeMonth=offset=>{const [y,m]=r.period.split('-').map(Number),d=new Date(Date.UTC(y,m-1+offset,1));$('period').value=d.toISOString().slice(0,7);render();};
 $('classic-prev').onclick=()=>changeMonth(-1);$('classic-next').onclick=()=>changeMonth(1);$('classic-today').onclick=()=>{$('period').value=dateNow().slice(0,7);render();};
 $('classic-account').onchange=e=>{monthlyFilter.account=e.target.value;render();};$('classic-base').onchange=e=>{monthlyFilter.base=e.target.value;render();};$('classic-all').onchange=e=>{monthlyFilter.all=e.target.checked?'1':'0';monthlyFilter.account='';render();};$('classic-transfers').onchange=e=>{monthlyFilter.transfers=e.target.checked?'1':'0';render();};
 $('classic-new').onclick=()=>transactionDialog(null,{ContaId:r.account||undefined,Ano:Number(r.period.slice(0,4)),Mes:Number(r.period.slice(5))});
 document.querySelectorAll('[data-monthly-sort]').forEach(b=>b.onclick=()=>{const k=b.dataset.monthlySort;monthlySort={key:k,direction:k===monthlySort.key?-monthlySort.direction:1};drawMonthlySummary(r);});
 document.querySelectorAll('[data-classic-entry]').forEach(b=>b.onclick=async()=>{try{await transactionDialog(await api('/transactions/'+b.dataset.classicEntry));}catch(e){toast(e.message,true);}});
}
