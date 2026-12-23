// Obras: reuse the original tables; ownership overrides are web-only configuration.
// Financial entries are read, never duplicated or altered by this module.
import {type DB,all,one,run,atomic,transactions,localDate,localTimestamp,fromDb,moneyCents,decimal} from './db.ts';
const norm=(s:unknown)=>String(s??'').normalize('NFD').replace(/\p{Diacritic}/gu,'').trim().toLowerCase();
const labor=new Set(['calheiro','pedreiro','eletricista','gesseiro','manutencao','pintor','servente','servicos','limpeza']);
const materials=new Set(['equipamentos (aluguel)','material de construcao']);
const d10=(s:unknown)=>String(s??'').slice(0,10);
const period=(r:any)=>String(r.Ano).padStart(4,'0')+'-'+String(r.Mes).padStart(2,'0');
const groupRef=(r:any)=>String(r.GrupoParcelamentoId||r.LancamentoId).toLowerCase();
const refKey=(p:number,r:string)=>p+':'+r.toLowerCase();
const ownerKey=(r:string)=>'workOwner:'+r;
function id(v:unknown){const n=Number(v);if(!Number.isSafeInteger(n)||n<1)throw Error('Identificador inválido.');return n;}
function str(v:unknown,max=200,required=true){const s=String(v??'').trim();if((required&&!s)||s.length>max)throw Error('Campo de texto inválido.');return s;}
function day(v:unknown){const s=String(v??'');if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||!Number.isFinite(Date.parse(s))||new Date(s+'T00:00:00Z').toISOString().slice(0,10)!==s||s<'1900-01-01')throw Error('Data inválida.');return s;}
function amount(v:unknown,positive=false){const c=moneyCents(v);if(positive&&c===0)throw Error('O valor deve ser maior que zero.');return decimal(c);}
function owned(db:DB,table:string,key:string,p:number,n:number){const r=one(db,'SELECT * FROM '+table+' WHERE ObraId=? AND '+key+'=?',p,n);if(!r)throw Error('Registro não pertence a esta obra.');return r;}
function project(db:DB,p:number){const r=one(db,'SELECT * FROM Obras WHERE ObraId=?',p);if(!r)throw Error('Obra não encontrada.');return r;}
function inPeriod(p:any,m:string){return m>=d10(p.DataInicio).slice(0,7)&&(!p.DataFim||m<=d10(p.DataFim).slice(0,7));}
const kind=(sub:unknown)=>labor.has(norm(sub))?'labor':materials.has(norm(sub))?'material':'pending';
const itemKind=(sub:unknown,worker:number|null,mat:number|null)=>worker?'labor':mat?'material':kind(sub);
function push<K,V>(m:Map<K,V[]>,k:K,v:V){const a=m.get(k)||[];a.push(v);m.set(k,a);}
function sums(items:any[]){return items.reduce((s,r)=>{if(!r.included)return s;s[r.paid?'paid':'planned']+=r.value;s.total+=r.value;return s;},{paid:0,planned:0,total:0});}
function summarize(items:any[],p:any){
 const laborItems=items.filter(r=>r.kind==='labor'), materialItems=items.filter(r=>r.kind==='material');
 const l={...sums(laborItems),budget:fromDb(p.OrcamentoMaoDeObra)},m={...sums(materialItems),budget:fromDb(p.OrcamentoMaterial)};
 return {labor:l,material:m,budget:l.budget+m.budget,paid:l.paid+m.paid,planned:l.planned+m.planned,total:l.total+m.total,remaining:l.budget+m.budget-l.total-m.total,
 pending:items.filter(r=>!r.ignored&&(r.kind==='pending'||r.ambiguous)).reduce((s,r)=>s+r.value,0),
 pendingCount:items.filter(r=>!r.ignored&&(r.kind==='pending'||r.ambiguous)).length,
 unassigned:sums(laborItems.filter(r=>!r.workerId)).total,ignored:items.filter(r=>r.ignored).reduce((s,r)=>s+r.value,0),
 local:sums(items.filter(r=>r.source!=='ledger')).total};
}
function load(db:DB){
 const projects=all(db,'SELECT * FROM Obras ORDER BY Ativa DESC,DataInicio DESC,ObraId DESC');
 const workers=all(db,'SELECT * FROM ObraPedreiros ORDER BY Nome');
 const cats=all(db,'SELECT * FROM ObraCategoriasMaterial ORDER BY Nome');
 const workerIds=new Map(workers.map(r=>[r.ObraPedreiroId,r.ObraId]));
 const catIds=new Map(cats.map(r=>[r.ObraCategoriaMaterialId,r.ObraId]));
 const links=all(db,'SELECT * FROM ObraLancamentoPedreiros ORDER BY Id');
 const matLinks=all(db,'SELECT * FROM ObraLancamentosMaterial ORDER BY Id');
 const ignored=new Set(all(db,'SELECT * FROM ObraLancamentosIgnorados').map(r=>refKey(r.ObraId,String(r.LancamentoId))));
 const workerMap=new Map<string,any[]>(),matMap=new Map<string,any[]>(),byRef=new Map<string,any[]>(),byId=new Map<number,any>();
 const legacy=new Map<string,Set<number>>();
 const register=(ref:string,p:number)=>{const a=legacy.get(ref)||new Set();a.add(p);legacy.set(ref,a);};
 for(const r of transactions(db).filter(r=>r.TipoTransacao===2)){push(byRef,groupRef(r),r);byId.set(r.LancamentoId,r);}
 for(const r of links){push(workerMap,refKey(r.ObraId,String(r.LancamentoId)),r);if(r.ObraPedreiroId&&workerIds.get(r.ObraPedreiroId)===r.ObraId&&byId.has(r.LancamentoId))register(groupRef(byId.get(r.LancamentoId)),r.ObraId);}
 for(const r of matLinks){
  const ref=String(r.LancamentoRef).toLowerCase();
  push(matMap,refKey(r.ObraId,ref),r);
  const group=byRef.has(ref)?ref:byId.has(Number(ref))?groupRef(byId.get(Number(ref))):null;
  if(group&&catIds.get(r.ObraCategoriaMaterialId)===r.ObraId)register(group,r.ObraId);
 }
 const configs=new Map(all(db,"SELECT Chave,Valor FROM McaWebConfiguracao WHERE Chave LIKE 'workOwner:%'").map(r=>[r.Chave.slice(10).toLowerCase(),Number(r.Valor)]));
 const pids=new Set(projects.map(r=>r.ObraId));
 const groups=[...byRef].map(([ref,rows])=>{
  // Numbered first instalment stays the anchor even when a later instalment is advanced.
  rows.sort((a,b)=>(a.NumeroParcela||Infinity)-(b.NumeroParcela||Infinity)||period(a).localeCompare(period(b))||a.LancamentoId-b.LancamentoId);
  const first=rows[0], anchor=period(first);
  const category=norm(first.Categoria);
  const candidate=projects.filter(p=>['habitacao','compras'].includes(category)&&inPeriod(p,anchor)).map(p=>p.ObraId);
  const legacyIds=[...(legacy.get(ref)||[])].filter(p=>pids.has(p));
  const explicit=configs.get(ref);let owner:number|null=null;
  if(explicit&&pids.has(explicit))owner=explicit;
  else if(legacyIds.length===1)owner=legacyIds[0];
  else if(!legacyIds.length&&candidate.length===1)owner=candidate[0];
  const candidates=[...new Set([...candidate,...legacyIds,...(owner?[owner]:[])])];
  return {ref,rows,anchor,owner,candidates,explicit:!!explicit&&pids.has(explicit),ambiguous:!owner&&candidates.length>1};
 });
 const general=all(db,'SELECT a.*,s.Nome SubCategoria,c.Nome Categoria FROM ObraLancamentosAvulsos a LEFT JOIN SubCategorias s ON s.SubCategoriaId=a.SubCategoriaId LEFT JOIN Categorias c ON c.CategoriaId=s.CategoriaId');
 const direct=all(db,'SELECT * FROM ObraLancamentoPedreiroAvulsos');
 return {projects,workers,cats,workerIds,catIds,workerMap,matMap,ignored,groups,general,direct};
}
function workItems(d:ReturnType<typeof load>,p:number){
 const groups:any[]=[],items:any[]=[];
 const matFor=(ref:string)=>[...new Set((d.matMap.get(refKey(p,ref))||[]).map(r=>r.ObraCategoriaMaterialId).filter(n=>d.catIds.get(n)===p))];
 for(const g of d.groups){
  if(g.owner!==p&&!(g.ambiguous&&g.candidates.includes(p)))continue;
  const mapped=g.rows.map(r=>{
   const wl=d.workerMap.get(refKey(p,String(r.LancamentoId)))||[];
   const w=[...new Set(wl.map(x=>x.ObraPedreiroId).filter(n=>n&&d.workerIds.get(n)===p))];
   const mc=[...new Set([...matFor(g.ref),...matFor(String(r.LancamentoId))])];
   const workerId=w.length===1?w[0]:null,materialId=mc.length===1?mc[0]:null;
   const conflict=w.length>1||mc.length>1;
   const ignored=d.ignored.has(refKey(p,String(r.LancamentoId)))||wl.some(x=>!!x.Ignorar);
   const k=conflict?'pending':itemKind(r.SubCategoria,workerId,materialId);
   const included=!ignored&&!g.ambiguous&&k!=='pending';
   return {id:r.LancamentoId,ref:g.ref,source:'ledger',description:r.Descricao,category:r.Categoria,subcategory:r.SubCategoria,account:r.NomeConta,period:period(r),date:d10(r.DataPagamento),value:Math.abs(fromDb(r.Valor)),paid:!!r.Pago,parcel:r.NumeroParcela,parcels:r.TotalParcelas,workerId,materialId,kind:k,ignored,included,ambiguous:g.ambiguous,conflict};
  });
  items.push(...mapped);groups.push({ref:g.ref,anchor:g.anchor,owner:g.owner,explicit:g.explicit,ambiguous:g.ambiguous,candidates:g.candidates,items:mapped,value:mapped.reduce((s,r)=>s+r.value,0)});
 }
 const today=localDate();
 for(const a of d.general.filter(a=>a.ObraId===p)){
  const ref='avulso-'+a.Id,mc=matFor(ref),materialId=mc.length===1?mc[0]:null,k=mc.length>1?'pending':itemKind(a.SubCategoria,null,materialId);
  items.push({id:a.Id,ref,source:'local',description:a.Descricao,subcategory:a.SubCategoria,subcategoryId:a.SubCategoriaId,category:a.Categoria,period:d10(a.Data).slice(0,7),date:d10(a.Data),value:Math.abs(fromDb(a.Valor)),paid:d10(a.Data)<=today,materialId,workerId:null,kind:k,ignored:!!a.Ignorar,included:!a.Ignorar&&k!=='pending',conflict:mc.length>1});
 }
 for(const a of d.direct.filter(a=>a.ObraId===p)){
  const workerId=d.workerIds.get(a.ObraPedreiroId)===p?a.ObraPedreiroId:null;
  items.push({id:a.Id,ref:'pedreiro-'+a.Id,source:'worker',description:a.Descricao,period:d10(a.Data).slice(0,7),date:d10(a.Data),value:Math.abs(fromDb(a.Valor)),paid:d10(a.Data)<=today,materialId:null,workerId,kind:'labor',ignored:!!a.Ignorar,included:!a.Ignorar});
 }
 items.sort((a,b)=>b.period.localeCompare(a.period)||b.id-a.id);
 groups.sort((a,b)=>b.anchor.localeCompare(a.anchor)||b.items[0].id-a.items[0].id);
 return {items,groups};
}
export function worksOverview(db:DB,selected?:unknown){
 const d=load(db),p=selected?d.projects.find(p=>p.ObraId===Number(selected)):d.projects[0];
 if(selected&&!p)throw Error('Obra não encontrada.');
 const projects=d.projects.map(x=>({...x,summary:summarize(workItems(d,x.ObraId).items,x)}));
 if(!p)return {projects,detail:null};
 const {items,groups}=workItems(d,p.ObraId),summary=summarize(items,p);
 const breakdown=(rows:any[],field:string,idField:string,nameField:string,k:string,emptyName:string)=>[...rows.map(r=>({id:r[idField],name:r[nameField],function:r.Funcao,...sums(items.filter(x=>x.kind===k&&x[field]===r[idField]))})),{id:null,name:emptyName,...sums(items.filter(x=>x.kind===k&&!x[field]))}];
 const workers=d.workers.filter(r=>r.ObraId===p.ObraId),cats=d.cats.filter(r=>r.ObraId===p.ObraId);
 const months=new Map<string,any[]>();
 for(const r of items.filter(r=>r.included))push(months,r.period,r);
 const monthly=[...months].sort((a,b)=>a[0].localeCompare(b[0])).map(([period,rows])=>({period,...sums(rows),labor:sums(rows.filter(r=>r.kind==='labor')).total,material:sums(rows.filter(r=>r.kind==='material')).total}));
 return {projects,detail:{project:p,summary,groups,items,workers,categories:cats,monthly,workerTotals:breakdown(workers,'workerId','ObraPedreiroId','Nome','labor','Sem responsável'),materialTotals:breakdown(cats,'materialId','ObraCategoriaMaterialId','Nome','material','Sem categoria de material')}};
}
export function searchWorkExpenses(db:DB,q:unknown){
 const search=norm(q);if(search.length<2||search.length>200)return [];
 const d=load(db);
 return d.groups.filter(g=>g.rows.some(r=>[r.Descricao,r.Categoria,r.SubCategoria,r.NomeConta,String(r.LancamentoId)].some(v=>norm(v).includes(search))))
  .sort((a,b)=>b.anchor.localeCompare(a.anchor)).slice(0,100)
  .map(g=>({ref:g.ref,owner:g.owner,ownerName:d.projects.find(p=>p.ObraId===g.owner)?.Nome,anchor:g.anchor,description:g.rows[0].Descricao,category:g.rows[0].Categoria,count:g.rows.length,value:g.rows.reduce((s,r)=>s+Math.abs(fromDb(r.Valor)),0)}));
}
export function saveWork(db:DB,b:any,p?:number){
 const name=str(b.name),start=day(b.start),end=b.end?day(b.end):null;
 if(end&&end<start)throw Error('O final da obra não pode anteceder o início.');
 if(typeof b.active!=='boolean'||(!b.active&&!end)||(b.active&&end))throw Error('Obra encerrada precisa de data final; obra aberta não tem data fim.');
 const vals=[name,start,end,amount(b.laborBudget),amount(b.materialBudget),b.active?1:0,str(b.notes,2000,false)];
 return atomic(db,()=>{if(p){project(db,p);run(db,'UPDATE Obras SET Nome=?,DataInicio=?,DataFim=?,OrcamentoMaoDeObra=?,OrcamentoMaterial=?,Ativa=?,Observacao=? WHERE ObraId=?',...vals,p);return p;}
  return Number(run(db,'INSERT INTO Obras(Nome,DataInicio,DataFim,OrcamentoMaoDeObra,OrcamentoMaterial,Ativa,Observacao,DataCriacao) VALUES(?,?,?,?,?,?,?,?)',...vals,localTimestamp()).lastInsertRowid);});
}
export function deleteWork(db:DB,p:number,b:any){return atomic(db,()=>{const r=project(db,p);if(r.Ativa)throw Error('Encerre a obra antes de excluir.');if(b.confirmName!==r.Nome)throw Error('Confirmação do nome da obra incorreta.');run(db,"DELETE FROM McaWebConfiguracao WHERE Chave LIKE 'workOwner:%' AND Valor=?",String(p));run(db,'DELETE FROM Obras WHERE ObraId=?',p);return {ok:true};});}
export function saveWorkRegistry(db:DB,p:number,type:string,b:any,n?:number){
 const isWorker=type==='workers';if(!isWorker&&type!=='categories')throw Error('Cadastro inválido.');
 const table=isWorker?'ObraPedreiros':'ObraCategoriasMaterial',key=isWorker?'ObraPedreiroId':'ObraCategoriaMaterialId';
 return atomic(db,()=>{project(db,p);const name=str(b.name);const fn=isWorker?str(b.function,120,false):'';
  if(n)owned(db,table,key,p,n);
  if(all(db,'SELECT * FROM '+table+' WHERE ObraId=?',p).some(r=>r[key]!==n&&norm(r.Nome)===norm(name)))throw Error('Já existe um cadastro com este nome na obra.');
  if(n){run(db,'UPDATE '+table+' SET Nome=?'+(isWorker?',Funcao=?':'')+' WHERE '+key+'=? AND ObraId=?',name,...(isWorker?[fn]:[]),n,p);return n;}
  return Number(run(db,'INSERT INTO '+table+'(ObraId,Nome,DataCriacao'+(isWorker?',Funcao':'')+') VALUES(?,?,?'+(isWorker?',?':'')+')',p,name,localTimestamp(),...(isWorker?[fn]:[])).lastInsertRowid);
 });
}
export function deleteWorkRegistry(db:DB,p:number,type:string,n:number){return atomic(db,()=>{
 if(type==='workers'){
  owned(db,'ObraPedreiros','ObraPedreiroId',p,n);
  if(one(db,'SELECT 1 FROM ObraLancamentoPedreiroAvulsos WHERE ObraPedreiroId=?',n)||one(db,'SELECT 1 FROM ObraLancamentoPedreiros WHERE ObraPedreiroId=?',n))throw Error('Funcionário tem lançamentos. Reatribua ou remova os vínculos antes de excluir.');
  run(db,'DELETE FROM ObraPedreiros WHERE ObraPedreiroId=?',n);
 }else if(type==='categories'){
  owned(db,'ObraCategoriasMaterial','ObraCategoriaMaterialId',p,n);
  if(one(db,'SELECT 1 FROM ObraLancamentosMaterial WHERE ObraCategoriaMaterialId=?',n))throw Error('Categoria tem vínculos. Remova-os antes de excluir.');
  run(db,'DELETE FROM ObraCategoriasMaterial WHERE ObraCategoriaMaterialId=?',n);
 }else throw Error('Cadastro inválido.');
 return {ok:true};
});}
function chooseMat(db:DB,p:number,refs:string[],target:string,b:any){
 const n=b.materialId==null||b.materialId===''?null:id(b.materialId);
 if(n)owned(db,'ObraCategoriasMaterial','ObraCategoriaMaterialId',p,n);
 for(const ref of new Set(refs))run(db,'DELETE FROM ObraLancamentosMaterial WHERE ObraId=? AND lower(LancamentoRef)=?',p,ref.toLowerCase());
 if(n)run(db,'INSERT INTO ObraLancamentosMaterial(ObraId,LancamentoRef,ObraCategoriaMaterialId) VALUES(?,?,?)',p,target,n);
}
export function saveWorkExpense(db:DB,p:number,b:any){return atomic(db,()=>{
 project(db,p);const d=load(db),ref=str(b.ref,100).toLowerCase(),g=d.groups.find(x=>x.ref===ref);
 if(!g)throw Error('Lançamento financeiro não encontrado.');
 const action=b.action, ids=g.rows.map(r=>r.LancamentoId);
 if(action==='assign'){
  // Cross-project transfer requires the owner observed by the user, so a stale dialog cannot overwrite a newer assignment.
  if((b.expectedOwner??null)!==g.owner)throw Error('O vínculo da obra mudou. Atualize a tela e tente novamente.');
  run(db,'INSERT INTO McaWebConfiguracao(Chave,Valor) VALUES (?,?) ON CONFLICT(Chave) DO UPDATE SET Valor=excluded.Valor',ownerKey(ref),String(p));
  return {ok:true};
 }
 if(g.owner!==p)throw Error('Vincule o lançamento a esta obra primeiro.');
 if(action==='release'){
  if(!g.explicit)throw Error('Não existe vínculo manual para desfazer.');
  run(db,'DELETE FROM McaWebConfiguracao WHERE Chave=?',ownerKey(ref));return {ok:true};
 }
 const selected=b.entryId===undefined?ids:[id(b.entryId)];if(selected.some(n=>!ids.includes(n)))throw Error('Parcela não pertence ao grupo.');
 if(action==='ignore'){
  if(typeof b.ignored!=='boolean')throw Error('Situação inválida.');
  for(const n of selected){if(b.ignored)run(db,'INSERT OR IGNORE INTO ObraLancamentosIgnorados(ObraId,LancamentoId) VALUES(?,?)',p,n);else run(db,'DELETE FROM ObraLancamentosIgnorados WHERE ObraId=? AND LancamentoId=?',p,n);
   run(db,'UPDATE ObraLancamentoPedreiros SET Ignorar=? WHERE ObraId=? AND LancamentoId=?',b.ignored?1:0,p,n);}
 }else if(action==='material'){
  chooseMat(db,p,[ref,...ids.map(String)],ref,b);
 }else if(action==='worker'){
  const n=b.workerId==null||b.workerId===''?null:id(b.workerId);if(n)owned(db,'ObraPedreiros','ObraPedreiroId',p,n);
  for(const entry of selected){
   const old=all(db,'SELECT * FROM ObraLancamentoPedreiros WHERE ObraId=? AND LancamentoId=?',p,entry);
   const ignore=old.some(x=>x.Ignorar)?1:0;
   run(db,'DELETE FROM ObraLancamentoPedreiros WHERE ObraId=? AND LancamentoId=?',p,entry);
   if(n||ignore)run(db,'INSERT INTO ObraLancamentoPedreiros(ObraId,LancamentoId,ObraPedreiroId,Ignorar) VALUES(?,?,?,?)',p,entry,n,ignore);
  }
 }else throw Error('Ação inválida.');
 return {ok:true};
});}
export function saveWorkLocal(db:DB,p:number,type:string,b:any,n?:number){return atomic(db,()=>{
 project(db,p);if(!['local','worker'].includes(type))throw Error('Tipo de avulso inválido.');
 const direct=type==='worker',table=direct?'ObraLancamentoPedreiroAvulsos':'ObraLancamentosAvulsos',field=direct?'ObraPedreiroId':'SubCategoriaId';
 if(n)owned(db,table,'Id',p,n);
 const fk=id(direct?b.workerId:b.subcategoryId);
 if(direct)owned(db,'ObraPedreiros','ObraPedreiroId',p,fk);else if(!one(db,'SELECT 1 FROM SubCategorias WHERE SubCategoriaId=?',fk))throw Error('Subcategoria inexistente.');
 const date=day(b.date),description=str(b.description,500),value=amount(b.value,true),ignored=b.ignored===true?1:0;
 if(n)run(db,'UPDATE '+table+' SET Data=?,Descricao=?,Valor=?,'+field+'=?,Ignorar=? WHERE ObraId=? AND Id=?',date,description,value,fk,ignored,p,n);
 else n=Number(run(db,'INSERT INTO '+table+'(ObraId,Data,Descricao,Valor,'+field+',Ignorar,DataCriacao) VALUES(?,?,?,?,?,?,?)',p,date,description,value,fk,ignored,localTimestamp()).lastInsertRowid);
 if(!direct&&'materialId' in b)chooseMat(db,p,['avulso-'+n],'avulso-'+n,b);
 return n;
});}
export function deleteWorkLocal(db:DB,p:number,type:string,n:number){return atomic(db,()=>{
 if(!['local','worker'].includes(type))throw Error('Tipo de avulso inválido.');
 const table=type==='worker'?'ObraLancamentoPedreiroAvulsos':'ObraLancamentosAvulsos';owned(db,table,'Id',p,n);
 if(type==='local')run(db,'DELETE FROM ObraLancamentosMaterial WHERE ObraId=? AND lower(LancamentoRef)=?',p,'avulso-'+n);
 run(db,'DELETE FROM '+table+' WHERE ObraId=? AND Id=?',p,n);return {ok:true};
});}
