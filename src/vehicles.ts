import {createHash} from 'node:crypto';
import {type DB,all,one,run,atomic,localDate,localTimestamp,fromDb,moneyCents,decimal,transactions} from './db.ts';
import {fillVehicleLinks} from './vehicle-schema.ts';

const types:Record<number,string>={1:'Carro',2:'Moto',3:'Caminhão',4:'Outro'};
const d10=(v:any)=>String(v??'').slice(0,10);
const norm=(v:any)=>String(v??'').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().trim();
const monthOf=(x:any)=>String(x.Ano).padStart(4,'0')+'-'+String(x.Mes).padStart(2,'0');
const month=(v:any)=>{const s=String(v??'');if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(s)||s<'1900-01')throw Error('Competência inválida.');return s;};
function id(v:any){const n=Number(v);if(!Number.isSafeInteger(n)||n<1)throw Error('Identificador inválido.');return n;}
function str(v:any,max:number,required=false){const s=String(v??'').trim();if(s.length>max||(required&&!s))throw Error('Campo de texto inválido.');return s;}
function day(v:any,optional=false){if((v==null||v==='')&&optional)return null;const s=String(v??'');if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||s<'1900-01-01'||!Number.isFinite(Date.parse(s))||new Date(s+'T00:00:00Z').toISOString().slice(0,10)!==s)throw Error('Data inválida.');return s;}
function num(v:any,places:number,optional=false){if((v==null||v==='')&&optional)return null;const s=String(v??'').trim();if(!new RegExp('^\\d+(?:\\.\\d{1,'+places+'})?$').test(s))throw Error('Informe um número positivo com até '+places+' casas decimais.');const n=Number(s);if(!Number.isFinite(n)||n>1e9)throw Error('Número fora do limite.');return n;}
function year(v:any){if(v==null||v==='')return null;const n=Number(v);if(!Number.isInteger(n)||n<1886||n>2200)throw Error('Ano inválido.');return n;}
function vehicle(db:DB,v:any){const n=id(v),x=one(db,'SELECT * FROM Veiculos WHERE VeiculoId=?',n);if(!x)throw Error('Veículo não encontrado.');return x;}
function primary(db:DB){return one(db,'SELECT p.VeiculoId id FROM McaVeiculoPrincipal p JOIN Veiculos v ON v.VeiculoId=p.VeiculoId WHERE v.Ativo=1')?.id??null;}
function mainSetting(db:DB,v:number){if(!vehicle(db,v).Ativo)throw Error('Selecione um veículo ativo como principal.');run(db,'INSERT INTO McaVeiculoPrincipal(Id,VeiculoId) VALUES(1,?) ON CONFLICT(Id) DO UPDATE SET VeiculoId=excluded.VeiculoId',v);fillVehicleLinks(db);}
function putLink(db:DB,n:number,v:number|null,mode:string){run(db,'INSERT INTO McaVeiculoLancamentos(LancamentoId,VeiculoId,Modo) VALUES(?,?,?) ON CONFLICT(LancamentoId) DO UPDATE SET VeiculoId=excluded.VeiculoId,Modo=excluded.Modo',n,v,mode);}
export function saveVehicle(db:DB,b:any,v?:number){return atomic(db,()=>{
 const type=Number(b.type);if(!types[type])throw Error('Tipo de veículo inválido.');
 const marca=str(b.brand,100,true),modelo=str(b.model,100,true),placa=str(b.plate,10).toUpperCase(),active=b.active!==false;
 if(typeof b.active!=='undefined'&&typeof b.active!=='boolean')throw Error('Status inválido.');
 if(placa&&one(db,"SELECT 1 FROM Veiculos WHERE upper(replace(Placa,'-',''))=upper(replace(?,'-','')) AND VeiculoId<>?",placa,v??0))throw Error('Já existe um veículo com esta placa.');
 const vals=[type,marca,modelo,str(b.version,100),year(b.yearManufacture),year(b.yearModel),placa,str(b.renavam,20),str(b.chassis,30),str(b.color,50),day(b.purchaseDate,true),num(b.odometer,2,true),str(b.notes,1000),active?1:0];
 if(v){vehicle(db,v);run(db,'UPDATE Veiculos SET Tipo=?,Marca=?,Modelo=?,Versao=?,AnoFabricacao=?,AnoModelo=?,Placa=?,Renavam=?,Chassi=?,Cor=?,DataCompra=?,Quilometragem=?,Observacoes=?,Ativo=? WHERE VeiculoId=?',...vals,v);}
 else v=Number(run(db,'INSERT INTO Veiculos(Tipo,Marca,Modelo,Versao,AnoFabricacao,AnoModelo,Placa,Renavam,Chassi,Cor,DataCompra,Quilometragem,Observacoes,Ativo,DataCriacao) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',...vals,localTimestamp()).lastInsertRowid);
 if(!active)run(db,'DELETE FROM McaVeiculoPrincipal WHERE VeiculoId=?',v);
 // Only infer principal if exactly one active vehicle. Never move previously assigned history.
 if(!primary(db)){const sole=one(db,'SELECT MIN(VeiculoId) id,COUNT(*) n FROM Veiculos WHERE Ativo=1');if(sole.n===1)mainSetting(db,sole.id);}
 return v;
});}
export function setVehiclePrimary(db:DB,v:number){return atomic(db,()=>{mainSetting(db,v);return {id:v};});}
export function deleteVehicle(db:DB,v:number){return atomic(db,()=>{
 const x=vehicle(db,v);if(x.Ativo)throw Error('Inative o veículo antes de excluir.');
 if(one(db,'SELECT 1 FROM McaVeiculoLancamentos WHERE VeiculoId=?',v)||one(db,'SELECT 1 FROM VeiculoAbastecimentos WHERE VeiculoId=?',v)||one(db,'SELECT 1 FROM VeiculoManutencoes WHERE VeiculoId=?',v))throw Error('Veículo com histórico ou lançamentos vinculados. Mantenha-o inativo.');
 run(db,'DELETE FROM Veiculos WHERE VeiculoId=?',v);return {ok:true};
});}
function ledger(db:DB){
 const links=new Map(all(db,'SELECT * FROM McaVeiculoLancamentos').map(x=>[x.LancamentoId,x]));
 const eligible=new Set(all(db,'SELECT LancamentoId FROM McaVeiculoElegiveis').map(x=>x.LancamentoId));
 const history=new Map<number,any[]>();
 for(const h of all(db,'SELECT * FROM McaVeiculoHistoricoLinks')){const a=history.get(h.LancamentoId)||[];a.push(h);history.set(h.LancamentoId,a);}
 return transactions(db).filter(x=>x.TipoTransacao===1||x.TipoTransacao===2).map(x=>{
  const l=links.get(x.LancamentoId),h=history.get(x.LancamentoId)||[];
  return {id:x.LancamentoId,vehicleId:l?.VeiculoId??null,mode:l?.Modo??'pending',eligible:eligible.has(x.LancamentoId),historyCount:h.length,historyConflict:h.some(a=>a.VeiculoId!==l?.VeiculoId)||h.length>1,
   type:x.TipoTransacao,description:x.Descricao,account:x.NomeConta,category:x.Categoria,categoryId:x.CategoriaId,subcategory:x.SubCategoria,subcategoryId:x.SubCategoriaId,
   group:x.GrupoParcelamentoId,parcel:x.NumeroParcela,parcels:x.TotalParcelas,period:monthOf(x),date:d10(x.DataPagamento),paid:!!x.Pago,value:Math.abs(fromDb(x.Valor)),raw:x};
 });
}
function range(b:any){const start=b.from?month(b.from):null,end=b.to?month(b.to):null;if(start&&end&&start>end)throw Error('Período inválido.');return {from:start,to:end};}
const within=(m:string,r:{from:string|null,to:string|null})=>(!r.from||m>=r.from)&&(!r.to||m<=r.to);
function sums(rows:any[]){return rows.reduce((a,x)=>{if(x.type===2){a.expenses+=x.value;a[x.paid?'paid':'planned']+=x.value;}else{a.income+=x.value;a[x.paid?'received':'expectedIncome']+=x.value;}return a;},{expenses:0,paid:0,planned:0,income:0,received:0,expectedIncome:0});}
function add<K,V>(m:Map<K,V[]>,key:K,x:V){const a=m.get(key)||[];a.push(x);m.set(key,a);}
const round=(n:number,places=2)=>Number(n.toFixed(places));
function finiteNonnegative(v:any){return v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v))&&Number(v)>=0;}
const actualNumber=(v:any)=>finiteNonnegative(v)?Number(v):null;
function loadHistory(db:DB,entries:any[]){
 const e=new Map(entries.map(x=>[x.id,x]));
 const fuel=all(db,'SELECT a.*,m.Cheio FROM VeiculoAbastecimentos a LEFT JOIN McaVeiculoAbastecimentoMeta m ON m.VeiculoAbastecimentoId=a.VeiculoAbastecimentoId').map(a=>{
  const linked=e.get(a.LancamentoId),value=linked?.type===2?linked.value:Math.abs(fromDb(a.ValorTotal));
  const liters=actualNumber(a.Litros)??0,odometer=actualNumber(a.Quilometragem);
  return {id:a.VeiculoAbastecimentoId,vehicleId:a.VeiculoId,entryId:a.LancamentoId??null,date:d10(a.Data),odometer,liters,value,price:liters>0?round(value/100/liters,3):null,fuel:a.Combustivel,unit:norm(a.Combustivel)==='gnv'?'m³':'L',notes:a.Observacoes,full:a.Cheio==null?null:!!a.Cheio,linked:!!linked&&linked.type===2,conflict:!!a.LancamentoId&&(!linked||linked.type!==2||linked.vehicleId!==a.VeiculoId||linked.historyConflict),kmL:null as number|null,estimatedKmL:null as number|null};
 });
 const maintenance=all(db,'SELECT * FROM VeiculoManutencoes').map(a=>{
  const linked=e.get(a.LancamentoId),value=linked?.type===2?linked.value:a.Valor==null?null:Math.abs(fromDb(a.Valor));
  return {id:a.VeiculoManutencaoId,vehicleId:a.VeiculoId,entryId:a.LancamentoId??null,date:d10(a.Data),odometer:actualNumber(a.Quilometragem),type:a.Tipo,description:a.Descricao,value,nextDate:d10(a.ProximaData)||null,nextKm:actualNumber(a.ProximaQuilometragem),notes:a.Observacoes,linked:!!linked&&linked.type===2,conflict:!!a.LancamentoId&&(!linked||linked.type!==2||linked.vehicleId!==a.VeiculoId||linked.historyConflict)};
 });
 return {fuel,maintenance};
}
const historyOrder=(a:any,b:any)=>a.date.localeCompare(b.date)||(a.odometer??0)-(b.odometer??0)||a.id-b.id;
function fuelMetrics(fuel:any[],r:{from:string|null,to:string|null},today:string,unit:string){
 const valid=fuel.filter(f=>f.date<=today&&f.odometer!=null&&f.liters>0).sort(historyOrder);
 let anchor=-1,volume=0,cost=0,km=0,cent=0,liters=0,estimatedDistance=0,estimatedLiters=0,estimatedCost=0,segments=0,anomalies=0;
 const intervals:any[]=[];
 for(let i=0;i<valid.length;i++){
  const v=valid[i],prev=valid[i-1];
  if(v.unit!==unit){anchor=-1;volume=0;cost=0;continue;}
  if(prev&&v.odometer<prev.odometer){anchor=-1;volume=0;cost=0;anomalies++;}
  if(prev&&prev.unit===unit&&v.odometer>=prev.odometer&&prev.full==null&&v.full==null&&v.odometer>prev.odometer){
   v.estimatedKmL=round((v.odometer-prev.odometer)/v.liters);
   if(within(prev.date.slice(0,7),r)&&within(v.date.slice(0,7),r)){estimatedDistance+=v.odometer-prev.odometer;estimatedLiters+=v.liters;estimatedCost+=v.value;}
  }
  if(anchor>=0){volume+=v.liters;cost+=v.value;}
  if(v.full===true){
   if(anchor>=0&&v.odometer>valid[anchor].odometer&&volume>0){
    const distance=v.odometer-valid[anchor].odometer;v.kmL=round(distance/volume);
    if(within(valid[anchor].date.slice(0,7),r)&&within(v.date.slice(0,7),r)){segments++;km+=distance;liters+=volume;cent+=cost;intervals.push({date:v.date,kmL:v.kmL,distance:round(distance),liters:round(volume,3),estimated:false});}
   }
   anchor=i;volume=0;cost=0;
  }
 }
 if(!segments&&estimatedLiters>0){
  for(const v of valid.filter((x,i)=>i>0&&x.unit===unit&&x.estimatedKmL!=null&&within(x.date.slice(0,7),r)&&within(valid[i-1].date.slice(0,7),r)))intervals.push({date:v.date,kmL:v.estimatedKmL,estimated:true});
 }
 return {consumption:segments?round(km/liters):estimatedLiters?round(estimatedDistance/estimatedLiters):null,estimated:!segments&&estimatedLiters>0,consumptionDistance:segments?round(km):round(estimatedDistance),fuelCostPerKm:segments?round(cent/100/km):estimatedDistance?round(estimatedCost/100/estimatedDistance):null,segments,intervals,anomalies};
}
function vehicleDetail(v:any,entries:any[],hist:ReturnType<typeof loadHistory>,r:{from:string|null,to:string|null}){
 const today=localDate(),allFuel=hist.fuel.filter(x=>x.vehicleId===v.VeiculoId),allMaintenance=hist.maintenance.filter(x=>x.vehicleId===v.VeiculoId);
 const usage=fuelMetrics(allFuel,r,today,'L'),gas=fuelMetrics(allFuel,r,today,'m³');
 const fuel=allFuel.filter(x=>within(x.date.slice(0,7),r)).sort((a,b)=>historyOrder(b,a));
 const maintenance=allMaintenance.filter(x=>within(x.date.slice(0,7),r)).sort((a,b)=>historyOrder(b,a));
 const items=entries.filter(x=>x.vehicleId===v.VeiculoId&&within(x.period,r));
 const sumsAll=sums(items);
 const readings=[...allFuel,...allMaintenance].filter(x=>x.odometer!=null&&x.date<=today).sort(historyOrder);
 const currentKm=Math.max(actualNumber(v.Quilometragem)??0,...readings.map(x=>x.odometer));
 const measured=readings.filter(x=>within(x.date.slice(0,7),r));
 let distance=0,odometerAnomalies=0;
 for(let i=1;i<measured.length;i++){const d=measured[i].odometer-measured[i-1].odometer;if(d>=0)distance+=d;else odometerAnomalies++;}
 const lastByType=new Map<string,any>();
 for(const m of allMaintenance.filter(x=>x.date<=today).sort(historyOrder))lastByType.set(norm(m.type),m);
 const limit=new Date(today+'T00:00:00Z');limit.setUTCDate(limit.getUTCDate()+30);
 const kmKnown=actualNumber(v.Quilometragem)!=null||readings.length>0;
 const alerts=[...lastByType.values()].map(m=>{
  const dateDue=!!m.nextDate&&m.nextDate<=limit.toISOString().slice(0,10),kmDue=kmKnown&&m.nextKm!=null&&m.nextKm<=currentKm+1000;
  return {...m,dateDue,kmDue,overdue:(!!m.nextDate&&m.nextDate<=today)||(kmKnown&&m.nextKm!=null&&m.nextKm<=currentKm)};
 }).filter(x=>x.dateDue||x.kmDue).sort((a,b)=>Number(b.overdue)-Number(a.overdue));
 const byMonth=new Map<string,any[]>(),bySub=new Map<string,any[]>();
 for(const x of items){add(byMonth,x.period,x);add(bySub,String(x.categoryId)+':'+String(x.subcategoryId),x);}
 const monthly=[...byMonth].sort((a,b)=>a[0].localeCompare(b[0])).map(([period,rows])=>({period,...sums(rows)}));
 const breakdown=[...bySub.values()].map(rows=>({category:rows[0].category,subcategory:rows[0].subcategory||'Sem subcategoria',...sums(rows)})).sort((a,b)=>b.expenses-a.expenses);
 // Technical records without a financial link are not assumed to be additional expenses.
 const unlinkedFuel=fuel.filter(x=>!x.entryId),unlinkedMaintenance=maintenance.filter(x=>!x.entryId);
 const summary={...sumsAll,net:sumsAll.expenses-sumsAll.income,odometer:kmKnown?currentKm:null,distance:round(distance),distanceFrom:measured[0]?.date??null,distanceTo:measured.at(-1)?.date??null,
  costPerKm:distance>0&&!odometerAnomalies?round(sumsAll.expenses/100/distance):null,paidCostPerKm:distance>0&&!odometerAnomalies?round(sumsAll.paid/100/distance):null,liters:round(fuel.filter(x=>x.unit==='L').reduce((s,x)=>s+x.liters,0),3),gasVolume:round(fuel.filter(x=>x.unit==='m³').reduce((s,x)=>s+x.liters,0),3),gasConsumption:gas.consumption,gasEstimated:gas.estimated,gasIntervals:gas.intervals,fuelCount:fuel.length,maintenanceCount:maintenance.length,
  fuelRecorded:fuel.reduce((s,x)=>s+x.value,0),unlinkedFuel:unlinkedFuel.reduce((s,x)=>s+x.value,0),unlinkedMaintenance:unlinkedMaintenance.reduce((s,x)=>s+(x.value??0),0),
  unlinkedCount:unlinkedFuel.length+unlinkedMaintenance.length,odometerAnomalies,...usage};
 return {vehicle:v,summary,items,fuel,maintenance,monthly,breakdown,alerts};
}
export function vehiclesOverview(db:DB,b:any={}){
 const r=range(b),p=primary(db),entries=ledger(db),hist=loadHistory(db,entries);
 const vs=all(db,'SELECT * FROM Veiculos ORDER BY Ativo DESC,Marca,Modelo,VeiculoId');
 const selected=b.id?vs.find(v=>v.VeiculoId===id(b.id)):vs.find(v=>v.VeiculoId===p)||vs[0];
 if(b.id&&!selected)throw Error('Veículo não encontrado.');
 const vehicles=vs.map(v=>({...v,primary:v.VeiculoId===p,summary:sums(entries.filter(x=>x.vehicleId===v.VeiculoId&&within(x.period,r)))}));
 const pending=entries.filter(x=>(x.eligible||x.historyConflict)&&x.mode==='pending'),ignored=entries.filter(x=>x.mode==='ignored');
 return {vehicles,primary:p,types,range:r,categories:all(db,"SELECT DISTINCT c.CategoriaId FROM Categorias c WHERE lower(trim(replace(replace(c.Nome,'Í','I'),'í','i'))) IN ('veiculo','veiculos')").map(c=>c.CategoriaId),
  pending:pending.filter(x=>within(x.period,r)),ignored:ignored.filter(x=>within(x.period,r)),pendingCount:pending.length,ignoredCount:ignored.length,detail:selected?vehicleDetail(selected,entries,hist,r):null};
}
export function searchVehicleEntries(db:DB,q:any,expensesOnly=false){
 const search=norm(q);if(search.length<2||search.length>200)return [];
 return ledger(db).filter(x=>(!expensesOnly||x.type===2)&&[x.description,x.account,x.category,x.subcategory,String(x.id)].some(v=>norm(v).includes(search))).slice(0,100);
}
function assignmentPlan(db:DB,b:any){
 const mode=b.mode;if(!['auto','manual','ignored'].includes(mode))throw Error('Modo de vínculo inválido.');
 if(!Array.isArray(b.ids)||!b.ids.length||b.ids.length>1000)throw Error('Selecione de 1 a 1000 lançamentos.');
 const ids=new Set<number>(b.ids.map(id)),scope=b.scope||'selected';
 if(!['selected','groups'].includes(scope))throw Error('Escopo inválido.');
 const entries=ledger(db),selected=entries.filter(x=>ids.has(x.id));if(selected.length!==ids.size)throw Error('Seleção inválida ou desatualizada. Transferências não são custos do veículo.');
 const groups=new Set(selected.map(x=>x.group&&String(x.group).toLowerCase()).filter(Boolean));
 const rows=scope==='groups'?entries.filter(x=>ids.has(x.id)||(x.group&&groups.has(String(x.group).toLowerCase()))):selected;
 if(rows.length>1000)throw Error('A seleção expandida tem mais de 1000 lançamentos.');
 if(mode==='auto'&&rows.some(x=>!x.eligible))throw Error('O vínculo automático é disponível somente na categoria Veículo/Veículos. Use a atribuição manual para outras categorias.');
 const target=mode==='manual'?vehicle(db,b.vehicleId).VeiculoId:mode==='auto'?primary(db):null;
 if(target===null&&rows.some(x=>x.historyCount))throw Error('Há abastecimento/manutenção vinculado. Desvincule o registro técnico antes de retirar a despesa do veículo.');
 const history=rows.filter(x=>x.historyCount&&(x.vehicleId!==target||x.historyConflict)).reduce((a,x)=>a+x.historyCount,0);
 const snapshot={mode,scope,target,items:rows.map(x=>({id:x.id,vehicleId:x.vehicleId,mode:x.mode,value:x.value,group:x.group,period:x.period,eligible:x.eligible,history:all(db,"SELECT 'fuel' type,VeiculoAbastecimentoId id,VeiculoId FROM VeiculoAbastecimentos WHERE LancamentoId=? UNION ALL SELECT 'maintenance' type,VeiculoManutencaoId id,VeiculoId FROM VeiculoManutencoes WHERE LancamentoId=? ORDER BY type,id",x.id,x.id)}))};
 const fingerprint=createHash('sha256').update(JSON.stringify(snapshot)).digest('hex');
 return {rows,target,mode,preview:{fingerprint,target,mode,count:rows.length,historyMoves:history,totals:sums(rows),items:rows.map(x=>({id:x.id,description:x.description,period:x.period,value:x.value,type:x.type,vehicleId:x.vehicleId,mode:x.mode,parcel:x.parcel,parcels:x.parcels}))}};
}
export function previewVehicleAssignment(db:DB,b:any){return assignmentPlan(db,b).preview;}
export function applyVehicleAssignment(db:DB,b:any){return atomic(db,()=>{
 const plan=assignmentPlan(db,b);
 if(plan.preview.fingerprint!==b.fingerprint)throw Error('Os vínculos mudaram. Gere uma nova prévia.');
 for(const x of plan.rows){
  if(plan.mode==='auto'&&!plan.target)run(db,'DELETE FROM McaVeiculoLancamentos WHERE LancamentoId=?',x.id);
  else putLink(db,x.id,plan.target,plan.mode);
  if(plan.target&&x.historyCount){
   // Reassign associated technical records together, so no expense is assigned to two vehicles.
   if(plan.mode==='auto')putLink(db,x.id,plan.target,'manual'); // history association remains explicit
   for(const t of ['VeiculoAbastecimentos','VeiculoManutencoes'])run(db,'UPDATE '+t+' SET VeiculoId=? WHERE LancamentoId=?',plan.target,x.id);
  }
 }
 return plan.preview;
});}
function historyTable(type:string){if(type==='fuel')return {table:'VeiculoAbastecimentos',key:'VeiculoAbastecimentoId'};if(type==='maintenance')return {table:'VeiculoManutencoes',key:'VeiculoManutencaoId'};throw Error('Tipo de histórico inválido.');}
export function saveVehicleHistory(db:DB,v:number,type:string,b:any,n?:number){return atomic(db,()=>{
 vehicle(db,v);const {table,key}=historyTable(type);
 const old=n?one(db,'SELECT * FROM '+table+' WHERE '+key+'=? AND VeiculoId=?',n,v):null;
 if(n&&!old)throw Error('Registro técnico não encontrado para este veículo.');
 const date=day(b.date)!,entry=b.entryId==null||b.entryId===''?null:id(b.entryId);
 let linked:any=null;
 if(entry){
  linked=one(db,'SELECT l.LancamentoId,l.Valor,l.TipoTransacao,m.VeiculoId FROM Lancamentos l LEFT JOIN McaVeiculoLancamentos m ON m.LancamentoId=l.LancamentoId WHERE l.LancamentoId=?',entry);
  if(!linked||linked.TipoTransacao!==2)throw Error('Vincule somente uma despesa financeira existente.');
  for(const t of ['fuel','maintenance']){const h=historyTable(t);if(one(db,'SELECT 1 FROM '+h.table+' WHERE LancamentoId=? AND '+h.key+'<>?',entry,t===type?(n??0):0))throw Error('Esta despesa já está vinculada a outro registro técnico. Desvincule-o primeiro.');}
  if(linked.VeiculoId&&linked.VeiculoId!==v&&b.confirmMove!==true)throw Error('A despesa está em outro veículo. Confirme a mudança de atribuição.');
 }
 const value=linked?Math.abs(fromDb(linked.Valor)):type==='maintenance'&&(b.value==null||b.value==='')?null:moneyCents(b.value??'0');
 const km=num(b.odometer,2,type==='maintenance'),notes=str(b.notes,500);
 if(type==='fuel'){
  if(date>localDate())throw Error('Abastecimento realizado não pode ter data futura.');
  const liters=num(b.liters,3)!;if(liters<=0)throw Error('Informe a quantidade de litros.');
  if(![true,false,null,undefined].includes(b.full))throw Error('Informe se o tanque ficou cheio.');
  const vals=[entry,date,km,liters,decimal(value!),round(value!/100/liters,3),str(b.fuel,30,true),notes];
  if(n)run(db,'UPDATE VeiculoAbastecimentos SET LancamentoId=?,Data=?,Quilometragem=?,Litros=?,ValorTotal=?,PrecoPorLitro=?,Combustivel=?,Observacoes=? WHERE VeiculoAbastecimentoId=?',...vals,n);
  else n=Number(run(db,'INSERT INTO VeiculoAbastecimentos(VeiculoId,LancamentoId,Data,Quilometragem,Litros,ValorTotal,PrecoPorLitro,Combustivel,Observacoes,DataCriacao) VALUES(?,?,?,?,?,?,?,?,?,?)',v,...vals,localTimestamp()).lastInsertRowid);
  if(b.full==null)run(db,'DELETE FROM McaVeiculoAbastecimentoMeta WHERE VeiculoAbastecimentoId=?',n);
  else run(db,'INSERT INTO McaVeiculoAbastecimentoMeta(VeiculoAbastecimentoId,Cheio) VALUES(?,?) ON CONFLICT(VeiculoAbastecimentoId) DO UPDATE SET Cheio=excluded.Cheio',n,b.full?1:0);
 }else{
  const nextDate=day(b.nextDate,true),nextKm=num(b.nextKm,2,true);
  if(nextDate&&nextDate<date)throw Error('A próxima manutenção não pode ter data anterior à atual.');
  if(nextKm!=null&&km!=null&&nextKm<km)throw Error('A próxima quilometragem não pode ser menor que a atual.');
  const vals=[entry,date,str(b.service,100,true),str(b.description,300,true),value==null?null:decimal(value),km,nextDate,nextKm,notes];
  if(n)run(db,'UPDATE VeiculoManutencoes SET LancamentoId=?,Data=?,Tipo=?,Descricao=?,Valor=?,Quilometragem=?,ProximaData=?,ProximaQuilometragem=?,Observacoes=? WHERE VeiculoManutencaoId=?',...vals,n);
  else n=Number(run(db,'INSERT INTO VeiculoManutencoes(VeiculoId,LancamentoId,Data,Tipo,Descricao,Valor,Quilometragem,ProximaData,ProximaQuilometragem,Observacoes,DataCriacao) VALUES(?,?,?,?,?,?,?,?,?,?,?)',v,...vals,localTimestamp()).lastInsertRowid);
 }
 if(entry)putLink(db,entry,v,'manual');
 return n!;
});}
export function deleteVehicleHistory(db:DB,v:number,type:string,n:number){return atomic(db,()=>{
 vehicle(db,v);const {table,key}=historyTable(type);
 if(!one(db,'SELECT 1 FROM '+table+' WHERE '+key+'=? AND VeiculoId=?',n,v))throw Error('Registro técnico não encontrado.');
 run(db,'DELETE FROM '+table+' WHERE '+key+'=?',n);return {ok:true};
});}
