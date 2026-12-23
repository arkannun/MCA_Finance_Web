// Monthly household cost-sharing is a read-only analysis of the financial ledger.
// Effective-dated rules are stored locally in the existing configuration table.
import {createHash} from 'node:crypto';
import {type DB,all,run,atomic,month,localDate,transactions,fromDb,moneyCents} from './db.ts';
const PREFIX='household:';
const normalized=(v:any)=>String(v??'').normalize('NFD').replace(/\p{Diacritic}/gu,'').trim().toLocaleLowerCase('pt-BR');
const label=(v:any,max=100)=>{const s=String(v??'').trim();if(!s||s.length>max)throw Error('Informe um nome válido (até '+max+' caracteres).');return s;};
type Participant={name:string,share:number};
type Group={name:string,subcategories:number[],fixed:number};
type Rule={basis:'exibicao'|'competencia',netRefunds:boolean,participants:Participant[],groups:Group[]};
type Version={from:string,rule:Rule};
function revisions(db:DB):Version[]{
 return all(db,"SELECT Chave,Valor FROM McaWebConfiguracao WHERE Chave GLOB 'household:????-??' ORDER BY Chave").map(x=>({from:month(x.Chave.slice(PREFIX.length)),rule:JSON.parse(x.Valor)}));
}
const hash=(v:any)=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const selectedRule=(versions:Version[],p:string)=>versions.filter(x=>x.from<=p).at(-1)??null;
function step(p:string,d:number){
 const [y,m]=p.split('-').map(Number),value=y*12+m-1+d;
 return String(Math.floor(value/12)).padStart(4,'0')+'-'+String(value%12+1).padStart(2,'0');
}
export function householdCatalog(db:DB){return all(db,'SELECT s.SubCategoriaId id,s.Nome name,c.Nome category FROM SubCategorias s JOIN Categorias c ON c.CategoriaId=s.CategoriaId ORDER BY c.Nome,s.Nome,s.SubCategoriaId');}
function template(catalog:any[]):Rule{
 const group=(name:string,aliases:string[])=>({name,subcategories:catalog.filter(x=>aliases.includes(normalized(x.name))).map(x=>x.id),fixed:0});
 return {basis:'exibicao',netRefunds:true,participants:[{name:'Pessoa 1',share:5000},{name:'Pessoa 2',share:5000}],groups:[group('Internet',['internet','internet palma']),group('Energia elétrica',['luz']),group('Água',['agua']),{name:'Valor fixo mensal',subcategories:[],fixed:0}]};
}
function normalizeRule(db:DB,b:any):Rule{
 if(!b||!['exibicao','competencia'].includes(b.basis)||typeof b.netRefunds!=='boolean')throw Error('Escolha a base e o tratamento de receitas.');
 if(!Array.isArray(b.participants)||b.participants.length<2||b.participants.length>12)throw Error('Cadastre de 2 a 12 participantes.');
 if(!Array.isArray(b.groups)||!b.groups.length||b.groups.length>30)throw Error('Cadastre de 1 a 30 grupos de despesas.');
 const names=new Set<string>();
 const participants=b.participants.map((x:any)=>{
  const name=label(x?.name),key=normalized(name);if(names.has(key))throw Error('Os participantes devem ter nomes distintos.');names.add(key);
  // Share expressed as exact hundredths of a percent (50,00% = 5000).
  const share=moneyCents(x?.percentage);if(share<=0||share>10000)throw Error('Cada participação deve estar entre 0,01% e 100%.');
  return {name,share};
 });
 if(participants.reduce((s:number,x:Participant)=>s+x.share,0)!==10000)throw Error('A soma dos percentuais deve ser exatamente 100%.');
 const ids=new Set(householdCatalog(db).map(x=>x.id)),used=new Set<number>(),groupNames=new Set<string>();
 const groups=b.groups.map((x:any)=>{
  const name=label(x?.name),key=normalized(name);if(groupNames.has(key))throw Error('Use nomes diferentes para os grupos de despesas.');groupNames.add(key);
  if(!Array.isArray(x.subcategories)||x.subcategories.length>1000)throw Error('Seleção de subcategorias inválida.');
  const subcategories=x.subcategories.map((v:any)=>{
   const id=Number(v);if(!Number.isSafeInteger(id)||!ids.has(id))throw Error('Subcategoria não encontrada. Atualize a configuração.');
   if(used.has(id))throw Error('Uma subcategoria só pode pertencer a um grupo do rateio.');used.add(id);return id;
  });
  const fixed=moneyCents(x.fixed==null||x.fixed===''?'0':x.fixed);
  return {name,subcategories,fixed};
 });
 if(!groups.some((g:Group)=>g.subcategories.length||g.fixed>0))throw Error('Selecione uma subcategoria ou informe um valor fixo.');
 return {basis:b.basis,netRefunds:b.netRefunds,participants,groups};
}
export function saveHouseholdRule(db:DB,b:any){return atomic(db,()=>{
 const versions=revisions(db);if(b.revision!==hash(versions))throw Error('A configuração mudou. Atualize a página antes de salvar.');
 const from=month(b.from),rule=normalizeRule(db,b);
 const existing=versions.find(x=>x.from===from);
 if(existing&&b.replace!==true)throw Error('Já existe uma configuração para essa competência. Confirme a edição dessa vigência.');
 run(db,'INSERT INTO McaWebConfiguracao(Chave,Valor) VALUES(?,?) ON CONFLICT(Chave) DO UPDATE SET Valor=excluded.Valor',PREFIX+from,JSON.stringify(rule));
 return {from};
});}
export function deleteHouseholdRule(db:DB,b:any){return atomic(db,()=>{
 const versions=revisions(db);if(b.revision!==hash(versions))throw Error('A configuração mudou. Atualize a página antes de excluir.');
 const from=month(b.from);if(!versions.some(x=>x.from===from))throw Error('Vigência não encontrada.');
 run(db,'DELETE FROM McaWebConfiguracao WHERE Chave=?',PREFIX+from);return {ok:true};
});}
// Largest-remainder allocation, with exact integer cents and stable tie-breaking.
// Negative totals are credits, not positive charges.
export function allocateHousehold(total:number,participants:Participant[]){
 if(!Number.isSafeInteger(total))throw Error('Total fora do limite.');
 const abs=BigInt(Math.abs(total));
 const parts=participants.map((p,i)=>{const product=abs*BigInt(p.share);return {...p,i,cents:Number(product/10000n),remainder:Number(product%10000n)};});
 const missing=Math.abs(total)-parts.reduce((s,p)=>s+p.cents,0);
 const rank=[...parts].sort((a,b)=>b.remainder-a.remainder||a.i-b.i);
 for(let i=0;i<missing;i++)rank[i].cents++;
 return parts.map(({name,share,cents})=>({name,share,value:total<0?-cents:cents}));
}
function calculation(db:DB,period:string,rule:Rule,catalog:any[],details:boolean){
 const refs=new Map(catalog.map(x=>[x.id,x]));
 const missing=rule.groups.flatMap(g=>g.subcategories.filter(id=>!refs.has(id)).map(id=>({group:g.name,id})));
 if(missing.length)return {valid:false,missing,groups:[],participants:[],total:null,expenses:null,refunds:null,variable:null,fixed:null,paid:null,planned:null,count:0};
 const rows=transactions(db,period,rule.basis==='exibicao').filter(r=>r.TipoTransacao===2||(rule.netRefunds&&r.TipoTransacao===1));
 const lookup=new Map<number,any[]>();for(const x of rows){const group=lookup.get(x.SubCategoriaId)??[];group.push(x);lookup.set(x.SubCategoriaId,group);}
 const groups=rule.groups.map(g=>{
  const items=g.subcategories.flatMap(id=>lookup.get(id)??[]).sort((a,b)=>String(a.DataPagamento||'').localeCompare(String(b.DataPagamento||''))||a.LancamentoId-b.LancamentoId);
  let expenses=0,refunds=0,paid=0,planned=0;
  const mapped=items.map(x=>{
   const value=Math.abs(fromDb(x.Valor))*(x.TipoTransacao===2?1:-1);
   if(value>=0&&x.TipoTransacao===2)expenses+=value;else refunds+=Math.abs(value);
   if(x.Pago)paid+=value;else planned+=value;
   return {id:x.LancamentoId,description:x.Descricao,category:x.Categoria,subcategory:x.SubCategoria,account:x.NomeConta,date:String(x.DataPagamento||'').slice(0,10),period:String(x.Ano)+'-'+String(x.Mes).padStart(2,'0'),displayPeriod:x.AnoExibicao&&x.MesExibicao?String(x.AnoExibicao)+'-'+String(x.MesExibicao).padStart(2,'0'):null,paid:!!x.Pago,value,parcel:x.NumeroParcela??null,parcels:x.TotalParcelas??null};
  });
  return {name:g.name,subcategories:g.subcategories.map(id=>refs.get(id)),expenses,refunds,paid,planned,variable:expenses-refunds,fixed:g.fixed,total:expenses-refunds+g.fixed,count:items.length,items:details?mapped:[]};
 });
 const sum=(field:keyof typeof groups[number])=>groups.reduce((s,g)=>s+Number(g[field]),0);
 const total=sum('total');
 return {valid:true,missing:[],groups,participants:allocateHousehold(total,rule.participants),total,expenses:sum('expenses'),refunds:sum('refunds'),variable:sum('variable'),fixed:sum('fixed'),paid:sum('paid'),planned:sum('planned'),count:sum('count')};
}
export function householdOverview(db:DB,p:any=localDate().slice(0,7)){
 const period=month(p),catalog=householdCatalog(db),versions=revisions(db),current=selectedRule(versions,period),suggested=template(catalog),rule=current?.rule??suggested;
 const summary=calculation(db,period,rule,catalog,true);
 const history=[];for(let i=11;i>=0;i--){
  const m=step(period,-i);if(m<'1900-01')continue;
  const active=selectedRule(versions,m);
  if(!active){history.push({period:m,configured:false,total:null,variable:null,fixed:null});continue;}
  const d=m===period?summary:calculation(db,m,active.rule,catalog,false);
  history.push({period:m,configured:true,valid:d.valid,total:d.total,variable:d.variable,fixed:d.fixed});
 }
 return {period,catalog,versions,revision:hash(versions),configured:!!current,from:current?.from??null,rule,summary,history,suggested};
}
// Subcategory merges are safe only when the merged IDs were all in the same
// group (or all outside the calculation) in every saved rule. Otherwise the
// operation would silently include/exclude previously different expenses.
export function householdMergePlan(db:DB,sources:number[],target:number){
 const allIds=[...sources,target],changes:{key:string,value:string,before:string}[]=[];
 for(const v of revisions(db)){
  const roles=allIds.map(id=>v.rule.groups.findIndex(g=>g.subcategories.includes(id)));
  if(roles.every(g=>g===-1))continue;
  if(!roles.every(g=>g===roles[0]))throw Error('As subcategorias possuem critérios diferentes no rateio doméstico (vigência '+v.from+'). Revise a configuração do rateio antes de mesclar.');
  const before=JSON.stringify(v.rule);
  const group=v.rule.groups[roles[0]];
  group.subcategories=[...new Set(group.subcategories.map(id=>sources.includes(id)?target:id))];
  changes.push({key:PREFIX+v.from,value:JSON.stringify(v.rule),before});
 }
 return changes;
}
export function applyHouseholdMerge(db:DB,changes:{key:string,value:string}[]){for(const c of changes)run(db,'UPDATE McaWebConfiguracao SET Valor=? WHERE Chave=?',c.value,c.key);}
