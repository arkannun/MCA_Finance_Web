import {type DB, fromDb} from './db.ts';
import {ReportPdf} from './report-pdf.ts';
import {moneyText} from './report-export.ts';
import {worksOverview} from './works.ts';
import {vehiclesOverview} from './vehicles.ts';
import {householdOverview} from './household.ts';
import {investmentsOverview,investmentHistory} from './investments.ts';

const CW=519.28,green='#087f65',blue='#1779a9',orange='#c96c26',red='#b32943';
const cash=(n:number|null|undefined)=>n==null?'—':moneyText(n);
const num=(n:number|null|undefined,unit='')=>n==null?'—':new Intl.NumberFormat('pt-BR',{maximumFractionDigits:4}).format(n)+(unit?' '+unit:'');
const mon=(s:string|null|undefined)=>s?s.slice(5,7)+'/'+s.slice(0,4):'—';
const day=(s:string|null|undefined)=>s?s.slice(0,10).split('-').reverse().join('/'):'—';
const t=(label:string,value:string,foot:string,color=blue)=>({label,value,foot,color});
const col=(name:string,w:number,align?:'right')=>({name,w,align});
const rows=(items:any[][])=>items.map(values=>({values}));
const total=(items:any[],f:string)=>items.reduce((s,x)=>s+(x[f]??0),0);
const label=(x:any)=>[x.Marca,x.Modelo,x.Versao].filter(Boolean).join(' ');
const check=(list:any[])=>{if(list.length>25000)throw Error('O PDF suporta até 25 mil registros detalhados. Reduza o intervalo ou use CSV.');};
function create(title:string,period:string,basis:string,now:Date){return new ReportPdf({documentTitle:'RELATÓRIO DE '+title.toUpperCase(),headerPeriod:period,headerBasis:basis,pdfTitle:'MCA Finance - '+title},now);}
function pairs(pdf:ReportPdf,title:string,pairs:any[][]){pdf.section(title);pdf.table(title,[col('Indicador',CW-184),col('Valor',184,'right')],rows(pairs));}
function workPdf(db:DB,q:any,mode:string,now:Date){
 const d=worksOverview(db,q.id).detail;if(!d)throw Error('Selecione uma obra.');
 const {project:p,summary:s}=d,pdf=create('Obras','Histórico da obra','Competência contábil',now);
 pdf.newPage('Orçamento e execução');pdf.paragraph(p.Nome+' | '+day(p.DataInicio)+' até '+(p.DataFim?day(p.DataFim):'em andamento')+' | '+(p.Ativa?'Ativa':'Encerrada'));
 pdf.tiles([t('Orçamento',cash(s.budget),'Mão de obra e material'),t('Comprometido',cash(s.total),'Efetivado + programado',orange),t('Saldo previsto',cash(s.remaining),'Orçamento menos custos',s.remaining<0?red:green)]);
 pdf.section('Execução por grupo');pdf.table('Execução por grupo',[col('Grupo',CW-400),col('Orçamento',100,'right'),col('Efetivado',100,'right'),col('Programado',100,'right'),col('Comprometido',100,'right')],[...rows([['Mão de obra',s.labor],['Materiais',s.material]].map(([name,x]:any)=>[name,cash(x.budget),cash(x.paid),cash(x.planned),cash(x.total)])),{values:['TOTAL',cash(s.budget),cash(s.paid),cash(s.planned),cash(s.total)],strong:true}]);
 pdf.section('Custos mensais','Somente valores incluídos no orçamento.');pdf.chart(d.monthly.map(x=>({period:x.period,receitas:x.labor,despesas:x.material})),['Mão de obra','Materiais']);
 pairs(pdf,'Conciliação',[['Pendentes de classificação ('+s.pendingCount+')',cash(s.pending)],['Ignorados',cash(s.ignored)],['Avulsos incluídos nos custos',cash(s.local)],['Mão de obra sem responsável',cash(s.unassigned)]]);
 for(const [title,items] of [['Por responsável',d.workerTotals],['Por material',d.materialTotals]] as const){pdf.major(title);pdf.table(title,[col('Nome',CW-300),col('Efetivado',100,'right'),col('Programado',100,'right'),col('Total',100,'right')],rows(items.map(x=>[x.name,cash(x.paid),cash(x.planned),cash(x.total)])));}
 pdf.section('Evolução completa');pdf.table('Evolução completa',[col('Mês',CW-400),col('Mão de obra',100,'right'),col('Materiais',100,'right'),col('Efetivado',100,'right'),col('Total',100,'right')],rows(d.monthly.map(x=>[mon(x.period),cash(x.labor),cash(x.material),cash(x.paid),cash(x.total)])));
 pdf.paragraph('Custos avulsos pertencem somente à obra; não criam lançamentos financeiros. Pendências e ignorados não integram o saldo comprometido.');
 if(mode==='detailed'){check(d.items);pdf.newPage('Registros da obra');pdf.table('Registros da obra',[col('Competência',65),col('Descrição / origem',CW-335),col('Classificação / situação',100),col('Registrado',85,'right'),col('Incluído',85,'right')],rows(d.items.map(x=>[mon(x.period),x.description+' | '+(x.source==='ledger'?x.account||'Financeiro':'Avulso')+(x.parcel?' | '+x.parcel+'/'+x.parcels:''),(x.kind==='labor'?'Mão de obra':x.kind==='material'?'Material':'Pendente')+' / '+(x.ignored?'Ignorado':!x.included?'Pendente':x.paid?'Efetivado':'Programado'),cash(x.value),cash(x.included?x.value:0)])));}
 return pdf.finish();
}
function vehiclePdf(db:DB,q:any,mode:string,now:Date){
 const r=vehiclesOverview(db,q),d=r.detail;if(!d)throw Error('Selecione um veículo.');
 const {vehicle:v,summary:s,recharge}=d,pdf=create('Veículos',r.range.from||r.range.to?mon(r.range.from)+' a '+mon(r.range.to):'Histórico completo','Competência / data técnica',now);
 pdf.newPage('Custos e utilização');pdf.paragraph(label(v)+' | '+(v.Eletrico?'Elétrico':'Combustão')+' | Financeiro por competência; históricos técnicos por data do evento.');
 pdf.tiles([t('Despesas',cash(s.expenses),'Lançamentos vinculados',orange),t('Receitas',cash(s.income),'Lançamentos vinculados',green),t('Custo líquido',cash(s.net),'Despesas menos receitas',s.net<0?green:blue)]);
 pdf.section('Movimentação mensal');pdf.chart(d.monthly.map(x=>({period:x.period,receitas:x.income,despesas:x.expenses})));
 pairs(pdf,'Indicadores de utilização',[['Odômetro atual (referência)',num(s.odometer,'km')],['Distância registrada no período',num(s.distance,'km')],['Custo financeiro por km',s.costPerKm==null?'—':cash(Math.round(s.costPerKm*100))],['Despesas efetivadas / programadas',cash(s.paid)+' / '+cash(s.planned)],['Abastecimentos / manutenções',s.fuelCount+' / '+s.maintenanceCount],['Consumo por litro',num(s.consumption,'km/L')+(s.estimated?' (estimado)':'')],['Consumo GNV',num(s.gasConsumption,'km/m³')+(s.gasEstimated?' (estimado)':'')],['Volume abastecido',num(s.liters,'L')+' / '+num(s.gasVolume,'m³')],['Abastecimentos extras',s.extraCount+' ('+s.extraIncomplete+' incompletos)'],['Abastecimentos pendentes no período',d.fuelPending.length],['Valor técnico sem vínculo financeiro',cash(s.unlinkedFuel+s.unlinkedMaintenance)],['Odômetros regressivos',s.odometerAnomalies]]);
 pdf.major('Despesas por categoria');pdf.table('Despesas por categoria',[col('Categoria / subcategoria',CW-270),col('Despesas',90,'right'),col('Receitas',90,'right'),col('Custo líquido',90,'right')],rows(d.breakdown.map(x=>[x.category+' / '+x.subcategory,cash(x.expenses),cash(x.income),cash(x.expenses-x.income)])));
 if(v.Eletrico||recharge.rows.length){const a=recharge.summary;pdf.major('Recargas elétricas');pdf.tiles([t('Energia medida',num(a.kwh,'kWh'),a.measured+' de '+a.count+' recargas'),t('Custo conhecido',a.costKnown?cash(a.cost):'—',a.estimated+' estimadas',orange),t('Autonomia média',num(a.kmCharge,'km/carga'),'Ciclos completos',green)]);pairs(pdf,'Eficiência',[['Rendimento energético',num(a.kmKwh,'km/kWh')],['Recargas com custo conhecido',a.costKnown+' de '+a.count]]);}
 pdf.section('Manutenções próximas / vencidas','Alertas atuais de data ou odômetro, independentemente do filtro histórico.');pdf.table('Manutenções próximas',[col('Serviço',CW-236),col('Próxima data',80),col('Próximo km',80,'right'),col('Situação',76)],rows(d.alerts.map(x=>[x.type+' | '+x.description,day(x.nextDate),num(x.nextKm),x.overdue?'Vencida':'Próxima'])));
 pdf.paragraph('Históricos de abastecimento, manutenção e recarga não são somados novamente às despesas. Extras pagos por terceiros podem ter custo técnico registrado sem despesa na sua conta. Indicadores sem dados ficam em branco (—).');
 if(mode==='detailed'){check([...d.items,...d.fuel,...d.maintenance,...recharge.rows]);
 pdf.newPage('Lançamentos financeiros');pdf.table('Lançamentos financeiros',[col('Mês / data',85),col('Descrição / conta',CW-244),col('Tipo',70),col('Valor',89,'right')],rows(d.items.map(x=>[mon(x.period)+' | '+day(x.date),x.description+' | '+x.account,x.type===2?'Despesa':'Receita',cash(x.value)])));
 pdf.major('Histórico de abastecimentos');pdf.table('Histórico de abastecimentos',[col('Data',65),col('Combustível / origem',CW-315),col('Odômetro',80,'right'),col('Volume',80,'right'),col('Valor',90,'right')],rows(d.fuel.map(x=>[day(x.date),(x.fuel||'Não informado')+' | '+(x.entryId?'Vinculado':x.extra?'Extra':'Sem vínculo'),num(x.odometer),num(x.liters,x.unit),cash(x.value)])));
 pdf.major('Histórico de manutenção');pdf.table('Histórico de manutenção',[col('Data',65),col('Descrição / origem',CW-225),col('Odômetro',75,'right'),col('Valor',85,'right')],rows(d.maintenance.map(x=>[day(x.date),x.type+' | '+x.description+' | '+(x.entryId?'Vinculado':'Sem vínculo'),num(x.odometer),cash(x.value)])));
 if(v.Eletrico||recharge.rows.length){pdf.major('Histórico de recargas');pdf.table('Histórico de recargas',[col('Data',65),col('Odômetro',75,'right'),col('Energia',82,'right'),col('Custo',102,'right'),col('Km/carga',100,'right'),col('Km/kWh',CW-424,'right')],rows(recharge.rows.map(x=>[day(x.date),num(x.odometer),num(x.kwh,'kWh'),cash(x.value)+(x.value!=null&&!x.actual?' est.':''),num(x.kmCharge),num(x.kmKwh)])));}
 }
 return pdf.finish();
}
function householdPdf(db:DB,q:any,mode:string,now:Date){
 const r=householdOverview(db,q.period),s=r.summary;if(!r.configured||!s.valid)throw Error('Salve uma regra válida de rateio antes de gerar o PDF.');const pdf=create('Rateio doméstico',mon(r.period),r.rule.basis==='exibicao'?'Competência de exibição':'Competência contábil',now);
 pdf.newPage('Divisão das despesas domésticas');pdf.paragraph('Regra vigente desde '+mon(r.from)+'.');
 pdf.tiles([t('Despesas variáveis',cash(s.variable),'Despesas menos reembolsos',orange),t('Valores fixos',cash(s.fixed),'Acréscimos definidos na regra'),t('Total a dividir',cash(s.total),'Variáveis + fixos',s.total<0?green:blue)]);
 pdf.section('Participantes','Divisão em centavos, sem diferença de arredondamento.');pdf.table('Participantes',[col('Participante',CW-245),col('Percentual',100,'right'),col('Valor a pagar / crédito',145,'right')],[...rows(s.participants.map(x=>[x.name,num(x.share/100,'%'),cash(x.value)])),{values:['TOTAL','100%',cash(s.total)],strong:true}]);
 pdf.section('Grupos de despesas');pdf.table('Grupos',[col('Grupo',CW-348),col('Despesas',87,'right'),col('Reembolsos',87,'right'),col('Fixos',87,'right'),col('Total',87,'right')],rows(s.groups.map(x=>[x.name,cash(x.expenses),cash(x.refunds),cash(x.fixed),cash(x.total)])));
 pdf.major('Histórico (12 competências)');pdf.trend(r.history.map(x=>({period:x.period,value:x.total})),'Rateio mensal');pdf.table('Histórico',[col('Competência',CW-330),col('Variável',110,'right'),col('Fixo',110,'right'),col('Total',110,'right')],rows(r.history.map(x=>[mon(x.period)+(x.configured?'':' | Sem regra'),cash(x.variable),cash(x.fixed),cash(x.total)])));
 pdf.paragraph('Reembolsos '+(r.rule.netRefunds?'reduzem':'não reduzem')+' a despesa conforme a regra. Transferências excluídas. Totais negativos representam créditos. Cada mês usa a regra vigente naquele mês.');
 if(mode==='detailed'){check(s.groups.flatMap(x=>x.items));pdf.newPage('Lançamentos que compõem o rateio');for(const g of s.groups){pdf.section(g.name);pdf.table(g.name,[col('Data / competência',104),col('Descrição / conta',CW-209),col('Valor líquido',105,'right')],rows(g.items.map(x=>[day(x.date)+' | '+mon(x.period),x.description+' | '+x.account,cash(x.value)])));}}
 return pdf.finish();
}
function investmentPdf(db:DB,q:any,mode:string,now:Date){
 const r=investmentsOverview(db),h=investmentHistory(db,q,r.asOf);
 const p=r.positions.filter(x=>(!q.carteira||String(x.CarteiraId)===String(q.carteira))&&(!q.ativo||x.key===q.ativo)),keys=new Set(p.map(x=>x.key)),moves=r.movements.filter(x=>keys.has(x.positionKey)&&String(x.Data).slice(0,10)<=r.asOf);
 const open=p.filter(x=>x.quantity!==0),known=p.filter(x=>x.current!=null),unknown=open.filter(x=>x.current==null);
 const pdf=create('Investimentos',day(r.asOf),'Posição até a data de referência',now);
 pdf.newPage('Posição e desempenho');pdf.paragraph((q.carteira?r.portfolios.find(x=>String(x.CarteiraId)===String(q.carteira))?.Nome:'Todas as carteiras')+(q.ativo?' | '+p[0]?.Nome:'')+' | Histórico de '+h.rows.length+' meses.');
 pdf.tiles([t('Custo de posição',cash(total(p,'cost')),'Custo histórico'),t('Valor cotado',known.length?cash(total(known,'current')):'—',unknown.length+' posição(ões) sem valor'),t('Proventos',cash(total(p,'income')),'Acumulados até a data',green)]);
 pairs(pdf,'Resultado',[['Resultado realizado',cash(total(p,'realized'))],['Variação não realizada (somente posições avaliadas)',known.length?cash(total(known,'unrealized')):'—'],['Custo das posições sem valor de mercado',cash(total(unknown,'cost'))],['Posições com alertas de cálculo',p.filter(x=>x.warnings.length).length]]);
 pdf.section('Posições por ativo','Valores atuais usam cotações disponíveis; ausência de cotação não equivale a zero.');pdf.table('Posições por ativo',[col('Ativo / carteira',CW-332),col('Quantidade',64,'right'),col('Custo',90,'right'),col('Valor cotado',90,'right'),col('Proventos',88,'right')],rows(p.map(x=>[x.Nome+' | '+x.carteira+(x.warnings.length?' | Revisar':''),num(x.quantity),cash(x.cost),cash(x.current),cash(x.income)])));
 pdf.major('Histórico de movimentos');pdf.section('Evolução do custo em carteira','Custo remanescente, sem aplicar cotação atual ao passado.');pdf.trend(h.rows.map(x=>({period:x.period,value:x.cost})),'Custo em carteira');pdf.section('Compras e vendas por mês','Fluxos reais; não representa patrimônio histórico de mercado.');pdf.chart(h.rows.map(x=>({period:x.period,receitas:x.sold,despesas:x.bought})),['Vendas / resgates','Compras']);
 pdf.section('Proventos no período');pdf.chart(h.rows.map(x=>({period:x.period,receitas:x.income,despesas:0})),['Proventos','']);
 pdf.table('Histórico mensal',[col('Mês',CW-450),col('Custo posição',90,'right'),col('Compras',90,'right'),col('Vendas',90,'right'),col('Proventos',90,'right'),col('Realizado',90,'right')],rows(h.rows.map(x=>[mon(x.period),cash(x.cost),cash(x.bought),cash(x.sold),cash(x.income),cash(x.realized)])));
 pdf.paragraph('A evolução usa custo histórico e movimentos efetivos, não a cotação de hoje aplicada ao passado. Resultados estimados de CDI não integram o valor cotado. Consulte os alertas de cálculo e as cotações na tela de investimentos.');
 if(mode==='detailed'){check(moves);pdf.newPage('Movimentações até a data de referência');pdf.table('Movimentações',[col('Data',65),col('Ativo / carteira',CW-244),col('Tipo',90),col('Valor',89,'right')],rows(moves.map(x=>[day(x.Data),(x.AtivoNome||x.NomeAvulso||'Avulso')+' | '+(x.Carteira||''),String(r.movementTypes[x.TipoMovimentacao]??x.TipoMovimentacao),cash(Math.abs(fromDb(x.ValorTotal)))])));}
 return pdf.finish();
}
export function buildSpecializedPdf(db:DB,module:string,q:any={},mode='summary',now=new Date()){
 if(!['summary','detailed'].includes(mode))throw Error('Modelo PDF inválido.');
 switch(module){case 'works':return workPdf(db,q,mode,now);case 'vehicles':return vehiclePdf(db,q,mode,now);case 'household':return householdPdf(db,q,mode,now);case 'investments':return investmentPdf(db,q,mode,now);default:throw Error('Módulo de relatório inválido.');}
}
