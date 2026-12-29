import {cardCycleSuggestion,cardCycleDay} from '../public/card-cycle.js';
import {wireInstallmentPreview} from '../public/installment-preview.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {createContext,runInContext} from 'node:vm';
import {openDb,saveAccount,saveCategory,saveSubcategory,createTransaction,transactions,transactionById,run} from '../src/db.ts';
import {ledgerPresets,saveLedgerPreset,deleteLedgerPreset,normalizeLedgerPreset} from '../src/ledger-presets.ts';

function dbFixture(t:any){const dir=mkdtempSync(join(tmpdir(),'mca-ledger-')),path=join(dir,'test.db'),db=openDb(path);t.after(()=>{db.close();rmSync(dir,{recursive:true,force:true});});return {db,path};}
const state={filters:{q:'café',account:'1',type:'2',parcel:'yes',minCents:100},range:'range',from:'2026-12',to:'2027-01',display:false,sort:{key:'Valor',dir:-1},pageSize:75};
test('filtros salvos: CRUD, acentos, isolamento, estado completo e persistência sem modificar lançamentos',t=>{
 const {db,path}=dbFixture(t),a=saveAccount(db,{nome:'Conta teste',tipo:1,saldoInicial:'0'}),c=saveCategory(db,{nome:'Categoria teste'});
 createTransaction(db,{tipo:2,conta:a,categoria:c,descricao:'Teste',valor:'50.12',competencia:'2026-12',pagamento:'2026-12-23',sugerir:false});
 const before=transactions(db);assert.deepEqual(ledgerPresets(db),[]);
 const p=saveLedgerPreset(db,{name:'Cartão Café',state});assert.equal(p.state.filters.q,'café');assert.equal(p.state.filters.minCents,100);assert.equal(p.state.pageSize,75);assert.equal(p.state.from,'2026-12');
 assert.throws(()=>saveLedgerPreset(db,{name:'cartao cafe',state}),/Já existe/);
 const another=saveLedgerPreset(db,{name:'Todos os períodos',state:{...state,range:'all'}});
 assert.equal(another.state.from,'');assert.equal(another.state.to,'');
 assert.equal(ledgerPresets(db).length,2);
 const modified=saveLedgerPreset(db,{name:'Compras',state:{...state,filters:{...state.filters,q:'lar'}}},p.id);
 assert.equal(modified.id,p.id);assert.equal(modified.state.filters.q,'lar');
 const reread=openDb(path);try{assert.deepEqual(ledgerPresets(reread),ledgerPresets(db));}finally{reread.close();}
 deleteLedgerPreset(db,another.id);assert.equal(ledgerPresets(db).length,1);assert.throws(()=>deleteLedgerPreset(db,another.id),/não encontrado/);assert.deepEqual(transactions(db),before);
});
test('filtros salvos: validação de intervalos, opções, limites e identificadores',t=>{
 const {db}=dbFixture(t);
 for(const patch of [{from:'2026-13'},{from:'2027-02'},{display:'true'},{pageSize:1001},{sort:{key:'DROP TABLE',dir:1}}]){
  assert.throws(()=>saveLedgerPreset(db,{name:'bad',state:{...state,...patch}}));
 }
 for(const patch of [{account:'1 OR 1=1'},{destination:'-1'},{parcel:'maybe'},{minCents:1.5},{minCents:100,maxCents:99},{dateFrom:'2026-02-30'},{dateFrom:'2027-01-01',dateTo:'2026-12-01'},{q:'a'.repeat(201)}]){
  assert.throws(()=>saveLedgerPreset(db,{name:'bad',state:{...state,filters:{...state.filters,...patch}}}));
 }
 assert.equal(ledgerPresets(db).length,0);assert.equal(normalizeLedgerPreset({...state,range:'month',from:'ignored',to:'ignored'}).from,'');
});
test('lista por intervalo: competência contábil/exibição, virada de ano, legado parcial e consulta individual',t=>{
 const {db}=dbFixture(t),a=saveAccount(db,{nome:'Conta teste',tipo:1,saldoInicial:'0'}),cat=saveCategory(db,{nome:'Teste'}),sub=saveSubcategory(db,{nome:'Compras',categoria:cat});
 const create=(period:string,exibicao?:string)=>createTransaction(db,{tipo:2,conta:a,categoria:cat,subcategoria:sub,descricao:'Teste '+period,valor:'1.23',competencia:period,pagamento:period+'-20',exibicao,sugerir:false})[0];
 const outside=create('2026-11'),first=create('2026-12','2027-02'),second=create('2027-01'),last=create('2027-02'),partial=create('2026-12');
 run(db,'UPDATE Lancamentos SET AnoExibicao=2027,MesExibicao=NULL WHERE LancamentoId=?',partial);
 const ids=(r:any[])=>r.map(x=>x.LancamentoId).sort((a,b)=>a-b);
 assert.deepEqual(ids(transactions(db,undefined,false,{from:'2026-12',to:'2027-01'})),[first,second,partial].sort((a,b)=>a-b));
 assert.deepEqual(ids(transactions(db,undefined,true,{from:'2026-12',to:'2027-01'})),[second,partial].sort((a,b)=>a-b));
 assert.deepEqual(ids(transactions(db,'2026-12',true)),[partial]);assert.equal(transactionById(db,outside).LancamentoId,outside);
 assert.deepEqual(ids(transactions(db,'2027-02',true)),[first,last]);assert.throws(()=>transactions(db,undefined,false,{from:'2027-01',to:'2026-01'}),/Intervalo/);
 assert.throws(()=>transactionById(db,999999),/não encontrado/);
});
function browserLogic(){
 const elements=new Map<string,any>();
 const doc={documentElement:{dataset:{}},getElementById(id:string){if(!elements.has(id))elements.set(id,{value:'',classList:{add(){},remove(){},toggle(){}},setAttribute(){},addEventListener(){}});return elements.get(id);},addEventListener(){},querySelectorAll(){return [];}};
 const ctx=createContext({cardCycleSuggestion,cardCycleDay,wireInstallmentPreview,document:doc,window:{addEventListener(){}},localStorage:{getItem(){return null;},setItem(){}},Intl,Date,URLSearchParams,console,setTimeout,clearTimeout});
 const script=readFileSync(resolve(import.meta.dirname,'../public/app.js'),'utf8').replace("import {cardCycleSuggestion,cardCycleDay} from './card-cycle.js';","").replace("import {wireInstallmentPreview} from './installment-preview.js';","").replace("api('/session').then(showApp).catch(showLogin);","");
 runInContext(script,ctx);return ctx;
}
const base={Ano:2026,Mes:12,DataCompetencia:'2026-12-01',DataLancamento:'2027-01-01T01:00:00Z',DataPagamento:'2027-01-13',TipoTransacao:2,ContaId:1,CategoriaId:1,SubCategoriaId:11,NomeConta:'Cartão Visa',Categoria:'Alimentação',SubCategoria:'Lanches',Descricao:'Café com pão',Observacao:'Reunião da família',Tags:'Férias Natal',Valor:100.25,Pago:0,Parcelado:1,Recorrente:0};
const data=[
 {...base,LancamentoId:1},
 {...base,LancamentoId:2,SubCategoriaId:12,SubCategoria:'Mercado',Descricao:'Compras',Valor:200,Pago:1,Recorrente:1,Parcelado:0},
 {...base,LancamentoId:3,Ano:2027,Mes:1,AnoExibicao:2026,MesExibicao:12,Descricao:'Fatura parcelada',CategoriaId:2,SubCategoriaId:null,Valor:99.90},
 {...base,LancamentoId:4,TipoTransacao:3,ContaDestinoId:2,Destino:'Banco Digital',CategoriaId:null,SubCategoriaId:null,Descricao:'Transferência',Valor:100,Parcelado:0,Recorrente:0,LancamentoVinculadoId:5},
 {...base,LancamentoId:5,TipoTransacao:3,ContaId:2,ContaDestinoId:1,NomeConta:'Banco Digital',Destino:'Cartão Visa',CategoriaId:null,SubCategoriaId:null,Descricao:'Transferência',Valor:100,Parcelado:0,Recorrente:0,LancamentoVinculadoId:4},
 {...base,LancamentoId:6,TipoTransacao:1,Descricao:'Reembolso',Valor:25,Parcelado:0,Recorrente:0},
 {...base,LancamentoId:7,Descricao:'Sem data',DataPagamento:null,DataLancamento:null,CategoriaId:null,SubCategoriaId:null,Parcelado:0,Valor:0}
];
test('filtros no navegador: busca sem acentos por palavras, subcategoria, tags, observação, parcela, recorrência, valores e datas inclusivas',()=>{
 const ctx=browserLogic();Object.assign(ctx,{data});
 const ids=(f:any,scope:any={range:'all',display:false},sort:any={key:'DataCompetencia',dir:0})=>{Object.assign(ctx,{testF:f,testScope:scope,testSort:sort});return JSON.parse(runInContext('JSON.stringify(ledgerFilterRows(data,testF,testScope,testSort).map(x=>x.LancamentoId))',ctx));};
 assert.deepEqual(ids({q:'cafe reuniao lanche ferias'}),[1]);
 assert.deepEqual(ids({type:'2',account:'1',subcategory:'11',parcel:'yes',recurring:'no',paid:'0',minCents:10025,maxCents:10025,note:'familia',tag:'ferias'}),[1]);
 assert.deepEqual(ids({recurring:'yes',category:'1'}),[2]);assert.deepEqual(ids({destination:'2',type:'3'}),[4]);assert.deepEqual(ids({category:'none',type:'2'}),[7]);
 assert.deepEqual(ids({type:'2',dateBasis:'payment',dateFrom:'2027-01-13',dateTo:'2027-01-13'}),[1,2,3]);
 assert.deepEqual(ids({type:'2',dateBasis:'created',dateFrom:'2026-12-31',dateTo:'2026-12-31'}),[1,2,3]);
 assert.deepEqual(ids({type:'2'},{range:'range',from:'2026-12',to:'2026-12',display:true},{key:'Valor',dir:-1}),[2,1,3,7]);
 assert.deepEqual(ids({type:'2'},{range:'month',month:'2026-12',display:false}),[1,2,7]);
 assert.equal(runInContext("ledgerAmount('1.234,56')",ctx),123456);assert.equal(runInContext("ledgerAmount('1234.56')",ctx),123456);assert.equal(runInContext("ledgerAmount('0,00')",ctx),0);assert.throws(()=>runInContext("ledgerAmount('1,2,3')",ctx));
});
test('seleção por intervalo, teto de 1000, valores e transferências sem dobrar o par',()=>{
 const ctx=browserLogic();Object.assign(ctx,{data});
 const json=(expression:string)=>JSON.parse(runInContext('JSON.stringify('+expression+')',ctx));
 assert.deepEqual(json('ledgerSelectionRange(data,2,5,true)'),[2,3,4,5]);assert.deepEqual(json('ledgerSelectionRange(data,5,2,true)'),[2,3,4,5]);
 assert.deepEqual(json('ledgerSelectionRange(data,99,5,true)'),[5]);assert.deepEqual(json('[...ledgerChangeSelection(new Set([1,2,3]),[2,3],false)]'),[1]);
 assert.equal(runInContext('ledgerChangeSelection(new Set(Array.from({length:1000},(_,i)=>i)),[1000],true)',ctx),null);
 assert.deepEqual(json('ledgerTotals(data)'),{income:2500,expense:40015,transfers:10000,result:-37515});
 assert.equal(json('ledgerTotals([data[4]])').transfers,10000);
});
test('atalhos do navegador: dependem de sessão, foco e contexto e não executam exclusões',()=>{
 const ctx=browserLogic(),cmd=(event:any,state:any={})=>{Object.assign(ctx,{event,state:{active:true,dialog:false,typing:false,page:'transactions',ready:true,...state}});return runInContext('shortcutCommand(event,state)',ctx);};
 assert.equal(cmd({key:'F7'}),'filter');assert.equal(cmd({key:'F2'}),'edit');assert.equal(cmd({key:'F9'}),'new');assert.equal(cmd({key:'F8'}),'presets');
 assert.equal(cmd({key:'/'},{typing:true}),'');assert.equal(cmd({key:'F2'},{typing:true}),'');assert.equal(cmd({key:'Delete'}),'');
 assert.equal(cmd({key:'F9'},{active:false}),'');assert.equal(cmd({key:'F7'},{page:'dashboard'}),'');
 assert.equal(cmd({key:'F3'},{dialog:true,form:'transaction'}),'save');assert.equal(cmd({key:'F3'},{dialog:true,form:'other'}),'');
 assert.equal(cmd({key:'Enter',ctrlKey:true},{dialog:true,form:'filter'}),'save');assert.equal(cmd({key:'r',ctrlKey:true,altKey:true},{dialog:true,form:'transaction',newEntry:true}),'type-r');
 assert.equal(cmd({key:'r',ctrlKey:true},{dialog:true,form:'transaction',newEntry:false}),'');assert.equal(cmd({key:'F5'},{dialog:true,form:'other'}),'dialog-refresh');assert.equal(cmd({key:'F5'}),'refresh');
 assert.equal(cmd({key:'F9'},{page:'accounts'}),'new-catalog');assert.equal(cmd({key:'F8'},{page:'automatic'}),'merge-catalog');assert.equal(cmd({key:'F2'},{page:'categories',catalogFocused:true}),'edit-focused');assert.equal(cmd({key:'/'},{page:'categories'}),'catalog-search');assert.equal(cmd({key:'m',ctrlKey:true,altKey:true},{dialog:true,form:'transaction',newEntry:true}),'');assert.equal(cmd({key:'F4'}),'');assert.equal(cmd({key:'F3'},{dialog:true,form:'catalog'}),'save');assert.equal(cmd({key:'s',ctrlKey:true,shiftKey:true}),'balance');
 assert.equal(cmd({key:'F9',repeat:true}),'');assert.equal(cmd({key:'F9',metaKey:true}),'');
});
test('seleção fora do filtro exige autorização explícita antes de abrir uma ação',()=>{
 const ctx=browserLogic();let called=0,prompted=0;
 Object.assign(ctx,{data,confirm:()=>{prompted++;return false;},action:()=>called++});
 runInContext("rows=data;txRange='all';filters={...ledgerFilterDefaults(),q:'cafe'};selected=new Set([1,2]);txSelectedAction(action);",ctx);
 assert.equal(prompted,1);assert.equal(called,0);
 Object.assign(ctx,{confirm:()=>{prompted++;return true;}});
 runInContext("txSelectedAction(action)",ctx);assert.equal(called,1);assert.equal(prompted,2);
 runInContext("selected=new Set([1]);txSelectedAction(action)",ctx);assert.equal(called,2);assert.equal(prompted,2);
 assert.match(runInContext("txCatalogOptions([], 'id', 'name', '123','Todos')",ctx),/Cadastro não disponível/);
});

test('trocar a competência do cabeçalho limpa filtros anteriores e mostra efetivados e programados no mês contábil',()=>{
 const ctx=browserLogic();
 const janRows=[
  {...base,LancamentoId:11,Ano:2027,Mes:1,AnoExibicao:2026,MesExibicao:12,DataPagamento:'2026-12-02',Pago:1,Descricao:'Amazon - parcela 4/10'},
  {...base,LancamentoId:12,Ano:2027,Mes:1,DataPagamento:'2027-01-10',Pago:0,ContaId:2,Parcelado:0},
  {...base,LancamentoId:13,Ano:2027,Mes:1,TipoTransacao:1,ContaId:3,Parcelado:0,Pago:1},
  {...base,LancamentoId:14,Ano:2027,Mes:2,DataPagamento:'2027-01-02',Pago:0,Descricao:'Amazon - parcela 5/10'},
  {...base,LancamentoId:15,Ano:2026,Mes:12,AnoExibicao:2027,MesExibicao:1,Pago:0}
 ];
 Object.assign(ctx,{janRows,savedState:state});
 runInContext(`render=()=>{};page='transactions';rows=janRows;display=true;txPresets=[{id:'saved',state:savedState}];
   txApplyPreset({...savedState,display:true,filters:{...savedState.filters,paid:'0',dateFrom:'2027-01-01'}},'saved');
   selected.add(14);txAnchor=14;pageNumber=3;
   $('period').value='2027-01';$('period').onchange();`,ctx);
 const result=JSON.parse(runInContext(`JSON.stringify({state:txState(),ids:filtered().map(x=>x.LancamentoId).sort(),selection:selected.size,anchor:txAnchor,page:pageNumber,preset:txPresetId,saved:txPresets.length,query:query(),dashboardDisplay:display})`,ctx));
 assert.equal(result.state.range,'month');assert.equal(result.state.display,false);assert.deepEqual(result.state.filters,JSON.parse(runInContext('JSON.stringify(ledgerFilterDefaults())',ctx)));
 assert.deepEqual(result.ids,[11,12,13]);assert.equal(result.selection,0);assert.equal(result.anchor,null);assert.equal(result.page,1);assert.equal(result.preset,'');assert.equal(result.saved,1);assert.equal(result.state.pageSize,75);
 assert.equal(result.query,'?period=2027-01&display=0');assert.equal(result.dashboardDisplay,true);
 assert.deepEqual(JSON.parse(runInContext("filters.account='1';JSON.stringify(filtered().map(x=>x.LancamentoId))",ctx)),[11]);
 assert.deepEqual(JSON.parse(runInContext("txDisplay=true;filters=ledgerFilterDefaults();JSON.stringify(filtered().map(x=>x.LancamentoId).sort())",ctx)),[12,13,15]);
 // Changing the header on another screen also resets the ledger, without changing the dashboard basis.
 runInContext("page='dashboard';txRange='all';filters.paid='0';$('period').value='2027-02';$('period').onchange();",ctx);
 assert.equal(runInContext('query()',ctx),'?period=2027-02&display=1');
 assert.deepEqual(JSON.parse(runInContext("page='transactions';JSON.stringify(filtered().map(x=>x.LancamentoId))",ctx)),[14]);
 assert.equal(runInContext('query()',ctx),'?period=2027-02&display=0');
 // A saved filter is still available and explicitly reapplies its scope.
 runInContext("txApplyPreset(savedState,'saved')",ctx);assert.equal(runInContext('txRange',ctx),'range');assert.equal(runInContext('txPresetId',ctx),'saved');
});

test('etiquetas do razão: conta usa sua cor, categoria e subcategoria compartilham cor, ícones e texto são independentes',()=>{
 const ctx=browserLogic();
 const fixture={...base,LancamentoId:21,ContaCor:'#781cf0',CategoriaCor:'#e43d24',NomeConta:'Master & NU',Categoria:'Alimentação',SubCategoria:'Pizzas'};
 Object.assign(ctx,{fixture,visualLookup:{accounts:[{ContaId:1,Cor:'#221188'}],categories:[{CategoriaId:1,Cor:'#34ab89'}],subcategories:[{SubCategoriaId:11,CategoriaId:1}],images:{accounts:{1:'a'.repeat(64)},categories:{1:'b'.repeat(64)},subcategories:{11:'c'.repeat(64)}}}});
 runInContext('lookup=visualLookup',ctx);
 const html=runInContext('table([fixture],true)',ctx);
 assert.match(html,/class="ledger-table"/);
 assert.match(html,/ledger-tag-account" style="--ledger-tag-color:#781cf0"/);
 assert.match(html,/ledger-tag-category" style="--ledger-tag-color:#e43d24"/);
 assert.match(html,/ledger-tag-subcategory" style="--ledger-tag-color:#e43d24"/);
 assert.match(html,/Master &amp; NU/);
 for(const [kind,id] of [['accounts',1],['categories',1],['subcategories',11]])assert.ok(html.includes('/api/catalog-images/'+kind+'/'+id+'?v='));
 assert.ok(html.indexOf('ledger-tag-category"')<html.indexOf('ledger-tag-subcategory"'));
 assert.match(html,/data-edit="21"/);
 const plain=runInContext("table([{...fixture,ContaCor:null,CategoriaCor:null,SubCategoria:null}],false)",ctx);
 assert.match(plain,/ledger-tag-account" style="--ledger-tag-color:#221188"/);
 assert.match(plain,/ledger-tag-category" style="--ledger-tag-color:#34ab89"/);
 assert.doesNotMatch(plain,/ledger-tag-subcategory"/);
 assert.doesNotMatch(plain,/data-edit="21"/);
 runInContext('lookup.images={}',ctx);
 const fallback=runInContext("ledgerCatalogBadge('accounts',1,'<teste>','red; display:none','account')",ctx);
 assert.match(fallback,/--ledger-tag-color:#64748b/);assert.match(fallback,/ledger-tag-swatch/);assert.match(fallback,/&lt;teste&gt;/);
});
