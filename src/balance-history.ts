import {all,cardExternalPayments,fromDb,effectivePaid,isOrigin,localDate,month,ledgerDay as day,ledgerMonth as keyMonth,ledgerPeriod as period,type DB} from './db.ts';

type Basis='pagamento'|'competencia'|'exibicao';
const payment=(r:any)=>period(r,'pagamento');
const monthIndex=(s:string)=>Number(s.slice(0,4))*12+Number(s.slice(5,7))-1;
const monthAt=(i:number)=>String(Math.floor(i/12)).padStart(4,'0')+'-'+String(i%12+1).padStart(2,'0');
const zero=()=>({income:0,expense:0,transferIn:0,transferOut:0,externalPayments:0,netEffective:0});
const net=(x:ReturnType<typeof zero>)=>x.income-x.expense+x.transferIn-x.transferOut+x.externalPayments;
function add(x:ReturnType<typeof zero>,direction:'income'|'expense'|'transferIn'|'transferOut'|'externalPayments',value:number,paid:boolean){
 x[direction]+=value;if(paid)x.netEffective+=(direction==='income'||direction==='transferIn'||direction==='externalPayments'?1:-1)*value;
}
export function balanceHistory(db:DB,q:any={},today=localDate()){
 const basis=String(q.base||'pagamento') as Basis,scope=String(q.scope||'all'),account=q.account==null||q.account===''?null:Number(q.account);
 if(!['pagamento','competencia','exibicao'].includes(basis)||!['all','active','dashboard'].includes(scope)||account!==null&&(!Number.isSafeInteger(account)||account<1))throw Error('Filtro de saldo inválido.');
 const start=basis==='pagamento'?day(q.from??today.slice(0,7)+'-01'):month(q.from??today.slice(0,7));
 const end=basis==='pagamento'?day(q.to??today):month(q.to??today.slice(0,7));
 const span=monthIndex(end)-monthIndex(start)+1;
 if(!start||!end||end<start||span<1||span>60)throw Error('Escolha um intervalo válido de até 60 meses.');
 const accounts=all(db,'SELECT c.ContaId,c.NomeConta,c.Cor,c.Ativo,c.MostrarNoDashBoard,c.SaldoInicial,t.Tipo FROM Contas c LEFT JOIN TiposConta t ON t.TipoId=c.TipoContaId ORDER BY c.DisplayOrder,c.NomeConta');
 const selected=accounts.filter(a=>(account===null||a.ContaId===account)&&(scope==='all'||a.Ativo&&(scope!=='dashboard'||a.MostrarNoDashBoard)));
 if(account!==null&&!selected.length)throw Error('A conta selecionada não existe ou está fora do escopo.');
 const map=new Map(selected.map(a=>[a.ContaId,{id:a.ContaId,name:a.NomeConta,color:a.Cor,type:a.Tipo,active:!!a.Ativo,initial:fromDb(a.SaldoInicial),opening:fromDb(a.SaldoInicial),openingEffective:fromDb(a.SaldoInicial),...zero()}]));
 const buckets=Array.from({length:span},(_,i)=>({period:monthAt(monthIndex(start)+i),...zero()}));
 let undated=0,unlinked=0;
 for(const r of all(db,'SELECT * FROM Lancamentos')){
  if(!isOrigin(r)||![1,2,3].includes(r.TipoTransacao))continue;
  const from=map.get(r.ContaId),dest=r.TipoTransacao===3?map.get(r.ContaDestinoId):undefined;
  if(!from&&!dest)continue;
  const when=period(r,basis);
  if(!when){undated++;continue;}
  if(when>end)continue;
  if(r.TipoTransacao===3&&!r.LancamentoVinculadoId)unlinked++;
  const amount=Math.abs(fromDb(r.Valor)),paid=effectivePaid(r,today);
  const apply=(a:any,direction:'income'|'expense'|'transferIn'|'transferOut')=>{
   if(!a)return;
   const sign=direction==='income'||direction==='transferIn'?1:-1;
   if(when<start){a.opening+=sign*amount;if(paid)a.openingEffective+=sign*amount;}
   else{add(a,direction,amount,paid);add(buckets[monthIndex(when)-monthIndex(start)],direction,amount,paid);}
  };
  apply(from,r.TipoTransacao===1?'income':r.TipoTransacao===2?'expense':'transferOut');apply(dest,'transferIn');
 }
 // Third-party settlement adjusts the card balance only. The bank account
 // and income/expense/transfer totals stay untouched.
 for(const p of cardExternalPayments(db)){
  const a=map.get(p.cardId);if(!a)continue;
  const when=basis==='pagamento'?p.payment:p.period,paid=p.payment<=today;
  if(when>end)continue;if(when<start){a.opening+=p.amount;if(paid)a.openingEffective+=p.amount;}
  else{add(a,'externalPayments',p.amount,paid);add(buckets[monthIndex(when)-monthIndex(start)],'externalPayments',p.amount,paid);}
 }
 const items=[...map.values()].map(a=>({...a,net:net(a),closing:a.opening+net(a),closingEffective:a.openingEffective+a.netEffective}));
 const sum=items.reduce((s,a)=>{for(const key of Object.keys(s) as (keyof typeof s)[])s[key]+=a[key];return s;},{initial:0,opening:0,openingEffective:0,...zero(),net:0,closing:0,closingEffective:0});
 let closing=sum.opening,closingEffective=sum.openingEffective;
 const monthly=buckets.map(b=>{const opening=closing,openingEffective=closingEffective;closing+=net(b);closingEffective+=b.netEffective;return {...b,opening,openingEffective,net:net(b),closing,closingEffective};});
 return {basis,scope,account,start,end,today,accounts:accounts.map(a=>({id:a.ContaId,name:a.NomeConta,active:!!a.Ativo,dashboard:!!a.MostrarNoDashBoard})),items,sum,monthly,warnings:{undated,unlinked}};
}
const fields=['initial','opening','openingEffective','income','expense','transferIn','transferOut','externalPayments','net','netEffective','closing','closingEffective'] as const;
const brDate=(value:string)=>value?value.split('-').reverse().join('/'):'—';
const headers=['Saldo inicial cadastrado','Abertura projetada','Abertura efetiva','Receitas','Despesas','Transferências recebidas','Transferências enviadas','Pagamentos avulsos de cartão','Movimento líquido','Movimento líquido efetivo','Fechamento projetado','Fechamento efetivo'];
export function balanceCsv(r:ReturnType<typeof balanceHistory>,view:string){
 if(!['accounts','monthly'].includes(view))throw Error('Modelo de exportação inválido.');
 const safe=(value:unknown)=>{let s=String(value??'');if(/^[\s]*[=+@-]/.test(s)&&!/^[-]?\d+(,\d{2})?$/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
 const brl=(c:number)=>(c/100).toFixed(2).replace('.',',');
 const meta=[['Base',r.basis],['Início',brDate(r.start)],['Fim',brDate(r.end)],['Situação efetiva em',brDate(r.today)],['Escopo',r.scope],['Conta',r.account??'Todas'],['Sem data válida na base',r.warnings.undated],['Transferências sem vínculo até o fim',r.warnings.unlinked],[]];
 let rows:unknown[][];
 if(view==='accounts')rows=[['ID','Conta','Tipo',...headers],...r.items.map(a=>[a.id,a.name,a.type,...fields.map(f=>brl(a[f]))]),['','TOTAL','',...fields.map(f=>brl(r.sum[f]))]];
 else{const keys=fields.filter(f=>f!=='initial');rows=[['Competência',...headers.slice(1)],...r.monthly.map(a=>[brDate(a.period),...keys.map(f=>brl(a[f]))])];}
 return '\uFEFF'+[...meta,...rows].map(row=>row.map(safe).join(';')).join('\r\n')+'\r\n';
}

export const reviewKinds={unlinked:'Transferência sem vínculo',pair:'Transferência com vínculo divergente',payment:'Data de pagamento ausente ou inválida',competency:'Competência inválida',display:'Competência de exibição incompleta',classification:'Classificação divergente'} as const;
type Kind=keyof typeof reviewKinds;
type Issue={kind:Kind,id:number,related?:number,description:string,account:string,destination:string|null,amount:number,payment:string,period:string,reason:string};
export function ledgerReview(db:DB,q:any={},exportAll=false){
 const kind=String(q.kind||'all'),requested=Number(q.page??1);
 if(kind!=='all'&&!Object.hasOwn(reviewKinds,kind)||!Number.isSafeInteger(requested)||requested<1)throw Error('Filtro de conferência inválido.');
 const list=all(db,'SELECT l.*, a.NomeConta, d.NomeConta Destino FROM Lancamentos l LEFT JOIN Contas a ON a.ContaId=l.ContaId LEFT JOIN Contas d ON d.ContaId=l.ContaDestinoId ORDER BY l.LancamentoId DESC');
 const byId=new Map(list.map(l=>[l.LancamentoId,l])),groups=new Map<string,number>(),cats=new Map(all(db,'SELECT SubCategoriaId,CategoriaId FROM SubCategorias').map(s=>[s.SubCategoriaId,s.CategoriaId]));
 for(const l of list)if(l.TipoTransacao===3&&l.TransferenciaGrupoId)groups.set(l.TransferenciaGrupoId,(groups.get(l.TransferenciaGrupoId)||0)+1);
 const issues:Issue[]=[],counts=Object.fromEntries(Object.keys(reviewKinds).map(k=>[k,0])) as Record<Kind,number>;
 const mark=(l:any,k:Kind,reason:string,related?:number)=>{counts[k]++;if(kind==='all'||kind===k)issues.push({kind:k,id:l.LancamentoId,related,description:l.Descricao,account:l.NomeConta||'Conta não encontrada',destination:l.Destino??null,amount:Math.abs(fromDb(l.Valor)),payment:payment(l),period:keyMonth(l.Ano,l.Mes),reason});};
 const seen=new Set<number>();
 for(const l of list){
  if(l.TipoTransacao===3){
   const p=byId.get(l.LancamentoVinculadoId);
   if(!l.LancamentoVinculadoId){mark(l,'unlinked','Pode ser registro legado de ponta única; não crie um par sem conferir o extrato.');}
   else if(!seen.has(l.LancamentoId)){
    const mutual=p&&p.TipoTransacao===3&&p.LancamentoVinculadoId===l.LancamentoId&&p.LancamentoId!==l.LancamentoId;
    if(mutual)seen.add(p.LancamentoId);
    const different=!mutual||!l.ContaDestinoId||l.ContaId===l.ContaDestinoId||l.ContaId!==p.ContaDestinoId||l.ContaDestinoId!==p.ContaId||Math.abs(fromDb(l.Valor))!==Math.abs(fromDb(p.Valor))||!l.TransferenciaGrupoId||p.TransferenciaGrupoId!==l.TransferenciaGrupoId||groups.get(l.TransferenciaGrupoId)!==2||keyMonth(l.Ano,l.Mes)!==keyMonth(p.Ano,p.Mes)||period(l,'exibicao')!==period(p,'exibicao')||String(l.DataPagamento??'').slice(0,10)!==String(p.DataPagamento??'').slice(0,10);
    if(different)mark(mutual&&p.LancamentoId<l.LancamentoId?p:l,'pair','Verifique reciprocidade, contas, valor, grupo, competência e pagamento.',mutual&&p.LancamentoId<l.LancamentoId?l.LancamentoId:l.LancamentoVinculadoId);
   }
  }
  if(!isOrigin(l))continue;
  if(!payment(l))mark(l,'payment','Sem data válida. A visão por pagamento não consegue posicionar este lançamento; confira a data.');
  if(!keyMonth(l.Ano,l.Mes))mark(l,'competency','Mês ou ano inválido.');
  if((l.AnoExibicao!=null||l.MesExibicao!=null)&&!keyMonth(l.AnoExibicao,l.MesExibicao))mark(l,'display','A exibição usa a competência contábil como alternativa.');
  if(l.SubCategoriaId!=null&&cats.get(l.SubCategoriaId)!==l.CategoriaId)mark(l,'classification','A subcategoria não pertence à categoria registrada.');
 }
 const pages=Math.max(1,Math.ceil(issues.length/50)),page=Math.min(requested,pages);
 return {kinds:reviewKinds,counts,total:issues.length,page,pages,items:exportAll?issues.slice(0,25000):issues.slice((page-1)*50,page*50)};
}

export function ledgerReviewCsv(db:DB,q:any){
 const r=ledgerReview(db,q,true);
 if(r.total>25000)throw Error('Há mais de 25 mil apontamentos. Filtre por tipo para exportar.');
 const safe=(v:unknown)=>{let s=String(v??'');if(/^[\s]*[=+@-]|^[\t\r\n]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
 return '\uFEFF'+[['ID','Vínculo','Descrição','Conta','Destino','Valor (R$)','Competência','Pagamento','Apontamento','Orientação'],...r.items.map(x=>[x.id,x.related,x.description,x.account,x.destination,(x.amount/100).toFixed(2).replace('.',','),brDate(x.period),brDate(x.payment),r.kinds[x.kind],x.reason])].map(row=>row.map(safe).join(';')).join('\r\n')+'\r\n';
}
