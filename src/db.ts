import {cardCycleSuggestion,cardCycleDay} from '../public/card-cycle.js';
import {ensureCatalogImages,catalogImageMeta,writeCatalogImage,imageTable} from './catalog-images.ts';
import {ensureNotificationSchema} from './notifications.ts';
import {householdMergePlan,applyHouseholdMerge} from './household.ts';
import {captureFuel} from './vehicles.ts';
import {ensureVehicleSchema} from './vehicle-schema.ts';
import {DatabaseSync, backup} from 'node:sqlite';
import {mkdirSync, existsSync, readFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {randomUUID, createHash} from 'node:crypto';

export type DB = DatabaseSync;
export const root = resolve(import.meta.dirname,'..');
export const iso = () => new Date().toISOString();
export const localDate = () => new Date().toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'});
export function ledgerDay(value:unknown){const s=String(value??'');if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||Number(s.slice(0,4))<1900)return '';const d=new Date(s+'T00:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===s?s:'';}
export function ledgerMonth(y:unknown,m:unknown){return Number.isInteger(y)&&Number(y)>=1900&&Number(y)<=9999&&Number.isInteger(m)&&Number(m)>=1&&Number(m)<=12?String(y)+'-'+String(m).padStart(2,'0'):'';}
export function ledgerPeriod(row:any,basis:string){return basis==='pagamento'?ledgerDay(String(row.DataPagamento??'').slice(0,10)):basis==='exibicao'?(ledgerMonth(row.AnoExibicao,row.MesExibicao)||ledgerMonth(row.Ano,row.Mes)):ledgerMonth(row.Ano,row.Mes);}
export function effectivePaid(row:any, today=localDate()){const d=ledgerPeriod(row,'pagamento');return d?d<=today:!!row.Pago;}
export const localTimestamp = () => new Date().toLocaleString('sv-SE',{timeZone:'America/Sao_Paulo',hourCycle:'h23'}).replace(' ','T');
export const moneyCents = (value:unknown) => {
 const s=String(value ?? '').trim();
 if(!/^\d+(?:\.\d{1,2})?$/.test(s)) throw new Error('Valor inválido. Informe até duas casas decimais.');
 const [whole,frac='']=s.split('.');
 const c=Number(whole)*100+Number(frac.padEnd(2,'0'));
 if(!Number.isSafeInteger(c)||c>1000000000000) throw new Error('Valor fora do limite.');
 return c;
};
export const fromDb = (v:unknown) => {
 const n=Number(v);
 if(!Number.isFinite(n)) throw new Error('Valor inválido no banco.');
 return Math.round(n*100);
};
export const decimal = (c:number) => (c/100).toFixed(2);
export function atomic<T>(db:DB, fn:()=>T): T {
 db.exec('BEGIN IMMEDIATE');
 try { const result=fn();db.exec('COMMIT');return result; }
 catch(e){db.exec('ROLLBACK');throw e;}
}
export function openDb(path:string) {
 mkdirSync(dirname(path),{recursive:true});
 const fresh=!existsSync(path);
 const db=new DatabaseSync(path);
 db.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL; PRAGMA trusted_schema=OFF');
 if(fresh) {
  db.exec('PRAGMA foreign_keys=OFF');
  db.exec(readFileSync(resolve(root,'src/schema.sql'),'utf8'));
  db.exec('PRAGMA foreign_keys=ON');
  db.prepare('INSERT INTO TiposConta(Tipo) VALUES (?)').run('Conta corrente');
  db.prepare('INSERT INTO TiposConta(Tipo) VALUES (?)').run('Cartão de crédito');
  db.prepare('INSERT INTO TiposConta(Tipo) VALUES (?)').run('Poupança');
  db.prepare('INSERT INTO Categorias(Nome,Cor) VALUES (?,?)').run('Geral','#6366f1');
  db.prepare('INSERT INTO Categorias(Nome,Cor) VALUES (?,?)').run('Transferência','#64748b');
 }
 db.exec(`CREATE TABLE IF NOT EXISTS McaRecorrenciaOcorrencias (
  RecorrenteId INTEGER NOT NULL, Competencia TEXT NOT NULL, LancamentoId INTEGER NOT NULL,
  PRIMARY KEY (RecorrenteId,Competencia), FOREIGN KEY (RecorrenteId) REFERENCES Recorrentes(RecorrenteId) ON DELETE RESTRICT,
  FOREIGN KEY (LancamentoId) REFERENCES Lancamentos(LancamentoId) ON DELETE RESTRICT);
  CREATE TABLE IF NOT EXISTS McaWebConfiguracao (Chave TEXT PRIMARY KEY, Valor TEXT NOT NULL);
  INSERT OR IGNORE INTO McaWebConfiguracao(Chave,Valor) VALUES ('recorrenciasAutomaticas','0');`);
 db.exec("CREATE TABLE IF NOT EXISTS McaOfflineReceipts (Id TEXT PRIMARY KEY, Hash TEXT NOT NULL, Lancamentos TEXT NOT NULL, CriadoEm TEXT NOT NULL)");
 run(db,"INSERT OR IGNORE INTO McaWebConfiguracao(Chave,Valor) VALUES (?,?)","offlineDatabaseId",randomUUID());
 db.exec(`CREATE TABLE IF NOT EXISTS McaCardExternalPayments (
  Id INTEGER PRIMARY KEY AUTOINCREMENT, ContaId INTEGER NOT NULL REFERENCES Contas(ContaId) ON DELETE RESTRICT,
  Competencia TEXT NOT NULL, ValorCentavos INTEGER NOT NULL CHECK(ValorCentavos>0),
  DataPagamento TEXT NOT NULL, Observacao TEXT NOT NULL DEFAULT '', CriadoEm TEXT NOT NULL,
  AlteradoEm TEXT, CanceladoEm TEXT);
  CREATE INDEX IF NOT EXISTS idx_mca_external_card_period ON McaCardExternalPayments(ContaId,Competencia,CanceladoEm);`);
 ensureVehicleSchema(db);
 ensureNotificationSchema(db);
 ensureCatalogImages(db);
 db.exec("CREATE TABLE IF NOT EXISTS McaSugestaoUso (RegraId INTEGER PRIMARY KEY REFERENCES CategoriasAutomaticas(CategoriaAutomaticaId) ON DELETE CASCADE, UltimoUso TEXT NOT NULL)");
 // Upgrade older and imported databases without modifying historical entries.
 if(!all(db,'PRAGMA table_info(CategoriasAutomaticas)').some(c=>String(c.name).toLowerCase()==='tags'))
  db.exec("ALTER TABLE CategoriasAutomaticas ADD COLUMN Tags TEXT NOT NULL DEFAULT ''");
 return db;
}
export function all(db:DB,sql:string,...params:any[]): any[] {return db.prepare(sql).all(...params) as any[];}
export function one(db:DB,sql:string,...params:any[]): any {return db.prepare(sql).get(...params);}
export function run(db:DB,sql:string,...params:any[]):any {return db.prepare(sql).run(...params);}
export function tableExists(db:DB,t:string){return !!one(db,'SELECT name FROM sqlite_master WHERE type=? AND name=?','table',t);}
function activeCardCycles(db:DB){return all(db,'SELECT c.*,t.Tipo FROM Contas c LEFT JOIN TiposConta t ON t.TipoId=c.TipoContaId WHERE c.Ativo=1').filter(isCreditAccount).map(a=>({id:a.ContaId,cycle:cardCycle(db,a.ContaId)}));}
export function getLookups(db:DB){
 return {images:catalogImageMeta(db),vehiclePrimary:one(db,'SELECT v.VeiculoId id,v.Marca,v.Modelo FROM McaVeiculoPrincipal p JOIN Veiculos v ON v.VeiculoId=p.VeiculoId WHERE v.Ativo=1')??null,cardCycles:activeCardCycles(db),accounts:all(db,'SELECT * FROM Contas ORDER BY DisplayOrder,NomeConta'),types:all(db,'SELECT * FROM TiposConta ORDER BY Tipo'),categories:all(db,'SELECT * FROM Categorias ORDER BY Nome'),subcategories:all(db,'SELECT * FROM SubCategorias ORDER BY Nome')};
}
const transactionSql=`SELECT l.*, c.NomeConta, c.Cor ContaCor, d.NomeConta Destino, cat.Nome Categoria, cat.Cor CategoriaCor, sub.Nome SubCategoria
 FROM Lancamentos l LEFT JOIN Contas c ON c.ContaId=l.ContaId LEFT JOIN Contas d ON d.ContaId=l.ContaDestinoId LEFT JOIN Categorias cat ON cat.CategoriaId=l.CategoriaId LEFT JOIN SubCategorias sub ON sub.SubCategoriaId=l.SubCategoriaId`;
export function transactions(db:DB,period?:string,display=false,bounds?:{from:unknown,to:unknown}){
 const args:any[]=[];
 let where='';
 const validDisplay='l.AnoExibicao BETWEEN 1900 AND 9999 AND l.MesExibicao BETWEEN 1 AND 12';
 const y=display?'CASE WHEN '+validDisplay+' THEN l.AnoExibicao ELSE l.Ano END':'l.Ano',m=display?'CASE WHEN '+validDisplay+' THEN l.MesExibicao ELSE l.Mes END':'l.Mes';
 if(bounds){
  const from=month(bounds.from),to=month(bounds.to);if(from>to)throw Error('Intervalo de competências inválido.');
  where=' WHERE (('+y+')*100+('+m+')) BETWEEN ? AND ?';args.push(Number(from.replace('-','')),Number(to.replace('-','')));
 }else if(period){
  if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(period)) throw new Error('Competência inválida.');
  const [year,monthNumber]=period.split('-').map(Number);
  where=' WHERE ('+y+')=? AND ('+m+')=?';
  args.push(year,monthNumber);
 }
 const today=localDate();return all(db,transactionSql+where+' ORDER BY l.DataCompetencia DESC,l.LancamentoId DESC',...args).map(l=>({...l,Pago:effectivePaid(l,today)?1:0}));
}
export function transactionById(db:DB,id:number){
 if(!Number.isSafeInteger(id)||id<1)throw Error('Lançamento inválido.');
 const l=one(db,transactionSql+' WHERE l.LancamentoId=?',id);if(!l)throw Error('Lançamento não encontrado.');
 return {...l,Pago:effectivePaid(l,localDate())?1:0};
}
export function isOrigin(l:any){
 return l.TipoTransacao!==3 || l.LancamentoVinculadoId==null || l.LancamentoId<l.LancamentoVinculadoId;
}
// An external payment settles the card liability, without a withdrawal from a
// registered account or a fictitious income/transfer in the ledger.
export function cardExternalPayments(db:DB){
 return all(db,`SELECT Id id,ContaId cardId,Competencia period,ValorCentavos amount,DataPagamento payment,Observacao notes
  FROM McaCardExternalPayments WHERE CanceladoEm IS NULL ORDER BY Id`) as {id:number,cardId:number,period:string,amount:number,payment:string,notes:string}[];
}
export function accountBalances(db:DB) {
 const today=localDate();const accounts=all(db,'SELECT c.*,t.Tipo FROM Contas c LEFT JOIN TiposConta t ON t.TipoId=c.TipoContaId ORDER BY c.DisplayOrder,c.NomeConta');
 const paid=new Map<number,number>(); const planned=new Map<number,number>();
 for(const a of accounts){paid.set(a.ContaId,fromDb(a.SaldoInicial));planned.set(a.ContaId,fromDb(a.SaldoInicial));}
 const apply=(map:Map<number,number>,id:number,amount:number)=>map.set(id,(map.get(id)??0)+amount);
 for(const l of all(db,'SELECT * FROM Lancamentos')){
  if(!isOrigin(l))continue;
  const amount=Math.abs(fromDb(l.Valor));const sign=l.TipoTransacao===1?1:-1;
  apply(planned,l.ContaId,amount*sign);
  if(effectivePaid(l,today)) apply(paid,l.ContaId,amount*sign);
  if(l.TipoTransacao===3 && l.ContaDestinoId){apply(planned,l.ContaDestinoId,amount);if(effectivePaid(l,today))apply(paid,l.ContaDestinoId,amount);}
 }
 for(const p of cardExternalPayments(db)){apply(planned,p.cardId,p.amount);if(p.payment<=today)apply(paid,p.cardId,p.amount);}
 return accounts.map(a=>({...a,saldo:paid.get(a.ContaId)??0,projetado:planned.get(a.ContaId)??0}));
}
export function dashboard(db:DB,period:string,display=false){
 const rows=transactions(db,period,display);
 let receitas=0,despesas=0,entradasPagas=0,saidasPagas=0,pendentes=0,transferencias=0;
 const byCat=new Map<string,any>();
 for(const l of rows){
  const c=Math.abs(fromDb(l.Valor));
  if(l.TipoTransacao===3){if(isOrigin(l))transferencias+=c;continue;}
  if(l.TipoTransacao===1){receitas+=c;if(l.Pago)entradasPagas+=c;}
  else {despesas+=c;if(l.Pago)saidasPagas+=c;else pendentes+=c;
   const k=String(l.CategoriaId??'');const x=byCat.get(k)??{id:l.CategoriaId,name:l.Categoria??'Sem categoria',value:0,color:l.CategoriaCor??'#64748b'};x.value+=c;byCat.set(k,x);}
 }
 const [y,m]=period.split('-').map(Number);
 const trend=Array.from({length:12},(_,i)=>{
  const d=new Date(y,m-1-11+i,1);const p=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');
  const r=transactions(db,p,display);
  return {period:p,receitas:r.filter(l=>l.TipoTransacao===1).reduce((s,l)=>s+Math.abs(fromDb(l.Valor)),0),despesas:r.filter(l=>l.TipoTransacao===2).reduce((s,l)=>s+Math.abs(fromDb(l.Valor)),0)};
 });
 const accounts=accountBalances(db),externalPayments=cardExternalPayments(db).filter(p=>p.period===period).reduce((sum,p)=>sum+p.amount,0);
 return {period,externalPayments,receitas,despesas,resultado:receitas-despesas,entradasPagas,saidasPagas,pendentes,transferencias,totalSaldo:accounts.filter(x=>x.Ativo).reduce((n,x)=>n+x.saldo,0),accounts,trend,categories:[...byCat.values()].sort((a,b)=>b.value-a.value),recent:rows.slice(0,8)};
}
function requiredId(v:unknown,name:string){const id=Number(v);if(!Number.isSafeInteger(id)||id<1)throw new Error(name+' inválido.');return id;}
function exists(db:DB,table:string,key:string,id:number){if(!one(db,`SELECT 1 FROM ${table} WHERE ${key}=?`,id))throw new Error('Registro de referência não encontrado.');}
function date(v:unknown,optional=false){const value=String(v??'');if(optional&&!value)return null;if(!/^\d{4}-\d{2}-\d{2}$/.test(value)||!Number.isFinite(Date.parse(value))||new Date(value+'T00:00:00Z').toISOString().slice(0,10)!==value)throw new Error('Data inválida.');return value;}
export function month(v:unknown){const s=String(v??'');const m=/^(\d{4})-(0[1-9]|1[0-2])(?:-\d{2})?$/.exec(s);if(!m||Number(m[1])<1900||Number(m[1])>9999)throw new Error('Competência inválida. Informe mês e ano.');return m[1]+'-'+m[2];}
function text(v:unknown,max:number,needed=false){const s=String(v??'').trim();if((needed&&!s)||s.length>max)throw new Error('Campo de texto inválido.');return s;}
export function validateTransaction(db:DB,b:any){
 const type=Number(b.tipo);if(![1,2,3].includes(type))throw new Error('Tipo inválido.');
 const amount=moneyCents(b.valor);if(!amount)throw new Error('Informe um valor maior que zero.');
 const account=requiredId(b.conta,'Conta');exists(db,'Contas','ContaId',account);
 const dest=type===3?requiredId(b.destino,'Destino'):null;
 if(dest){exists(db,'Contas','ContaId',dest);if(dest===account)throw new Error('As contas da transferência devem ser diferentes.');}
 const cat=requiredId(b.categoria,'Categoria');exists(db,'Categorias','CategoriaId',cat);
 const sub=b.subcategoria?requiredId(b.subcategoria,'Subcategoria'):null;
 if(sub&&!one(db,'SELECT 1 FROM SubCategorias WHERE SubCategoriaId=? AND CategoriaId=?',sub,cat))throw new Error('Subcategoria não pertence à categoria.');
 const pagamento=date(b.pagamento||localDate())!;const competencia=month(b.competencia || pagamento?.slice(0,7) || localDate().slice(0,7))+'-01';
 const display=b.exibicao?String(b.exibicao):null;
 if(display&&!/^\d{4}-(0[1-9]|1[0-2])$/.test(display))throw new Error('Competência de exibição inválida.');
 const paid=pagamento<=localDate();
 // FormaPagamento is an obsolete, required legacy column; never use it for calculations.
 const forma=8; // Outro: unspecified, not an assumed way of paying.
 return {type,amount,account,dest,cat,sub,competencia,pagamento,display,paid,forma,desc:text(b.descricao,200,true),obs:text(b.observacao,1000),tags:text(b.tags,200)};
}
function insertOne(db:DB,v:any,extra:any={}){
 const [year,month]=v.competencia.split('-').map(Number);
 const [dy,dm]=v.display?v.display.split('-').map(Number):[null,null];
 const values:any={Ano:year,Mes:month,CategoriaId:v.cat,ContaDestinoId:v.dest,ContaId:v.account,DataCompetencia:v.competencia,DataLancamento:localTimestamp(),DataPagamento:v.pagamento,Descricao:v.desc,FormaPagamento:v.forma,Observacao:v.obs,Pago:v.paid?1:0,Parcelado:0,Recorrente:0,SubCategoriaId:v.sub,Tags:v.tags,TipoTransacao:v.type,Valor:decimal(v.amount),MesExibicao:dm,AnoExibicao:dy,...extra};
 return Number(run(db,`INSERT INTO Lancamentos (${Object.keys(values).join(',')}) VALUES (${Object.keys(values).map(()=>'?').join(',')})`,...Object.values(values)).lastInsertRowid);
}
function createPair(db:DB,v:any,extra:any={}){
 if(v.type!==3)return [insertOne(db,v,extra)];
 const group=randomUUID();
 const orig=insertOne(db,v,{...extra,TransferenciaGrupoId:group});
 const dest=insertOne(db,{...v,account:v.dest,dest:v.account},{...extra,TransferenciaGrupoId:group,LancamentoVinculadoId:orig});
 run(db,'UPDATE Lancamentos SET LancamentoVinculadoId=? WHERE LancamentoId=?',dest,orig);
 return [orig,dest];
}
function shifted(s:string,offset:number){
 const [y,m,d]=s.split('-').map(Number);const a=new Date(Date.UTC(y,m-1+offset,1));const last=new Date(Date.UTC(a.getUTCFullYear(),a.getUTCMonth()+1,0)).getUTCDate();
 a.setUTCDate(Math.min(d,last));return a.toISOString().slice(0,10);
}
type CardOptions={payDate:(period:string)=>string,onCreated:(ids:number[])=>void};
export function createTransaction(db:DB,b:any,cardOptions?:CardOptions){return atomic(db,()=>createTransactionInternal(db,b,cardOptions));}
function createTransactionInternal(db:DB,b:any,cardOptions?:CardOptions,created?:string){
 const v=validateTransaction(db,b);
 const count=Number(b.parcelas??1), start=Number(b.parcelaInicial??1);
 if(!Number.isInteger(count)||count<1||count>360||!Number.isInteger(start)||start<1||start>count)throw new Error('Número de parcelas inválido.');
 {
  const vehicleOverride=b.vehicleId==null||b.vehicleId===''?null:requiredId(b.vehicleId,'Veículo');
  if(vehicleOverride){if(v.type===3)throw Error('Transferência não pode ser vinculada como custo de veículo.');exists(db,'Veiculos','VeiculoId',vehicleOverride);}
  const ids:number[]=[];const group=count>1?randomUUID():null;
  const base=Math.floor(v.amount/count),rest=v.amount%count;
  if(count>1&&base<1)throw new Error('Valor insuficiente para dividir em parcelas.');
  for(let i=start;i<=count;i++){
   const p=i-start;const pay=cardOptions?cardOptions.payDate(shifted(v.competencia,p).slice(0,7)):v.pagamento?shifted(v.pagamento,p):null; const display=v.display?shifted(v.display+'-01',p).slice(0,7):null;
   const value={...v,amount:base+(i<=rest?1:0),desc:count>1?v.desc.slice(0,175)+` - Parcela ${i}/${count}`:v.desc,competencia:shifted(v.competencia,p),display,paid:!!pay&&pay<=localDate(),pagamento:pay};
   const extra=count>1?{Parcelado:1,NumeroParcela:i,TotalParcelas:count,GrupoParcelamentoId:group}:{};
   ids.push(...createPair(db,value,{...extra,...(created?{DataLancamento:created}:{})}));
  }
  if(vehicleOverride)for(const n of ids)run(db,"INSERT INTO McaVeiculoLancamentos(LancamentoId,VeiculoId,Modo) VALUES(?,?,'manual') ON CONFLICT(LancamentoId) DO UPDATE SET VeiculoId=excluded.VeiculoId,Modo='manual'",n,vehicleOverride);
  captureFuel(db,ids,b.fuelCapture,b.compra||localDate());
  if(b.sugerir!==false&&!/ - Parcela \d+\/\d+$/i.test(v.desc)){
   const exact=one(db,'SELECT CategoriaAutomaticaId FROM CategoriasAutomaticas WHERE Descricao=?',v.desc),matches=exact?[]:all(db,'SELECT CategoriaAutomaticaId,Descricao FROM CategoriasAutomaticas').filter(x=>suggestionKey(x.Descricao)===suggestionKey(v.desc)),existing=exact||(matches.length===1?matches[0]:null);
   let ruleId=existing?.CategoriaAutomaticaId;
   if(existing)run(db,'UPDATE CategoriasAutomaticas SET CategoriaId=?,SubCategoriaId=?,TipoTransacao=?,ContaId=?,ContaDestinoId=?,Tags=COALESCE(?,Tags) WHERE CategoriaAutomaticaId=?',v.cat,v.sub,v.type,v.account,v.dest,b.tags===undefined?null:v.tags,ruleId);
   else if(!matches.length)ruleId=Number(run(db,'INSERT INTO CategoriasAutomaticas(Descricao,CategoriaId,SubCategoriaId,TipoTransacao,ContaId,ContaDestinoId,Tags) VALUES (?,?,?,?,?,?,?)',v.desc,v.cat,v.sub,v.type,v.account,v.dest,v.tags).lastInsertRowid);
   if(ruleId)touchSuggestion(db,ruleId);

  }
  if(b.suggestionId!=null){const used=one(db,'SELECT Descricao FROM CategoriasAutomaticas WHERE CategoriaAutomaticaId=?',Number(b.suggestionId));if(used&&suggestionKey(used.Descricao)===suggestionKey(v.desc))touchSuggestion(db,Number(b.suggestionId));}
  if(b.recorrencia!=null){
   if(count!==1||cardOptions)throw Error('Recorrência não pode combinar parcelamento ou ciclo automático de cartão.');
   if(typeof b.recorrencia!=='object'||Array.isArray(b.recorrencia))throw Error('Configuração de recorrência inválida.');
   createRecurrenceInternal(db,ids[0],{...b.recorrencia,descricao:v.desc,valor:decimal(v.amount)});
  }
  cardOptions?.onCreated(ids);
  return ids;
 }
}

export function offlineCatalog(db:DB,demo:boolean){
 return {databaseId:one(db,"SELECT Valor FROM McaWebConfiguracao WHERE Chave='offlineDatabaseId'").Valor,mode:demo?"demo":"real",today:localDate(),cardCycles:activeCardCycles(db),accounts:all(db,"SELECT ContaId id,NomeConta name FROM Contas WHERE Ativo=1 ORDER BY DisplayOrder,NomeConta"),categories:all(db,"SELECT CategoriaId id,Nome name FROM Categorias ORDER BY Nome"),subcategories:all(db,"SELECT SubCategoriaId id,CategoriaId parent,Nome name FROM SubCategorias ORDER BY Nome")};
}
export function syncOffline(db:DB,b:any,demo:boolean){
 if(!b||typeof b!=="object"||typeof b.clientId!=="string"||!/^([a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12})$/i.test(b.clientId))throw Error("Identificador offline inválido.");
 const canonical=(v:any):any=>Array.isArray(v)?v.map(canonical):v!==null&&typeof v==="object"?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])):v;
 const hash=createHash("sha256").update(JSON.stringify(canonical(b))).digest("hex");
 return atomic(db,()=>{
  const catalog=offlineCatalog(db,demo);if(b.databaseId!==catalog.databaseId||b.mode!==catalog.mode)throw Error("Banco diferente do autorizado neste celular. Nenhum lançamento foi enviado.");
  const prior=one(db,"SELECT * FROM McaOfflineReceipts WHERE Id=?",b.clientId);
  if(prior){if(prior.Hash==='cancelled')throw Error('Este registro offline foi cancelado.');if(prior.Hash!==hash)throw Error("Identificador offline já usado com dados diferentes.");return {clientId:b.clientId,databaseId:catalog.databaseId,ids:JSON.parse(prior.Lancamentos),duplicate:true};}
  const stamp=new Date(b.createdAt);if(typeof b.createdAt!=="string"||!Number.isFinite(stamp.getTime())||stamp.getTime()>Date.now()+300000||stamp.getUTCFullYear()<1900)throw Error("Data de lançamento offline inválida. Confira o relógio do celular.");
  const t=b.transaction;if(!t||typeof t!=="object"||Array.isArray(t))throw Error("Lançamento offline inválido.");
  const check=(items:any[],id:any,name:any,label:string,parent?:number)=>{if(!items.some(x=>x.id===Number(id)&&x.name===name&&(parent===undefined||x.parent===parent)))throw Error(label+" mudou ou está inativa. Confira no servidor.");};
  check(catalog.accounts,t.conta,t.contaNome,"Conta");if(Number(t.tipo)===3)check(catalog.accounts,t.destino,t.destinoNome,"Conta de destino");
  check(catalog.categories,t.categoria,t.categoriaNome,"Categoria");if(t.subcategoria)check(catalog.subcategories,t.subcategoria,t.subcategoriaNome,"Subcategoria",Number(t.categoria));
  if(!ledgerDay(t.pagamento)||!/^\d{4}-(0[1-9]|1[0-2])$/.test(t.competencia))throw Error("Informe pagamento e competência.");
  const created=stamp.toLocaleString("sv-SE",{timeZone:"America/Sao_Paulo",hourCycle:"h23"}).replace(" ","T");
  const ids=createTransactionInternal(db,{tipo:t.tipo,valor:t.valor,conta:t.conta,destino:t.destino,categoria:t.categoria,subcategoria:t.subcategoria,descricao:t.descricao,observacao:t.observacao,tags:t.tags,pagamento:t.pagamento,competencia:t.competencia,parcelas:t.parcelas,sugerir:false,fuelCapture:t.fuelCapture,compra:created.slice(0,10)},undefined,created);
  run(db,"INSERT INTO McaOfflineReceipts VALUES (?,?,?,?)",b.clientId,hash,JSON.stringify(ids),iso());
  return {clientId:b.clientId,databaseId:catalog.databaseId,ids,duplicate:false};
 });
}
export function cancelOffline(db:DB,b:any,demo:boolean){
 if(!b||typeof b.clientId!=='string'||!/^([a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12})$/i.test(b.clientId))throw Error('Identificador offline inválido.');
 return atomic(db,()=>{
  const catalog=offlineCatalog(db,demo);if(b.databaseId!==catalog.databaseId||b.mode!==catalog.mode)throw Error('Banco diferente do autorizado.');
  const prior=one(db,'SELECT * FROM McaOfflineReceipts WHERE Id=?',b.clientId);
  if(prior&&prior.Hash!=='cancelled')return {clientId:b.clientId,databaseId:catalog.databaseId,cancelled:false,ids:JSON.parse(prior.Lancamentos)};
  if(!prior)run(db,'INSERT INTO McaOfflineReceipts VALUES (?,?,?,?)',b.clientId,'cancelled','[]',iso());
  return {clientId:b.clientId,databaseId:catalog.databaseId,cancelled:true};
 });
}
function pairRows(db:DB,id:number){
 const l=one(db,'SELECT * FROM Lancamentos WHERE LancamentoId=?',id);if(!l)throw new Error('Lançamento não encontrado.');
 if(l.TipoTransacao===3&&l.LancamentoVinculadoId){const v=one(db,'SELECT * FROM Lancamentos WHERE LancamentoId=?',l.LancamentoVinculadoId);if(!v||v.LancamentoVinculadoId!==id)throw new Error('Transferência com vínculo inconsistente; exige revisão manual.');return [l,v].sort((a,b)=>a.LancamentoId-b.LancamentoId);}
 return [l];
}
// A historic single-sided transfer already represents both account movements.
 // Add its counterpart only on explicit confirmation, without changing the original money.
export function legacyTransferPreview(db:DB,id:number){
 const r=transactionById(db,requiredId(id,'Lançamento'));
 const blockers:string[]=[];
 if(r.TipoTransacao!==3||r.LancamentoVinculadoId!=null||r.TransferenciaGrupoId)blockers.push('Não é transferência simples de ponta única.');
 if(r.Parcelado||r.Recorrente||r.LancamentoPaiId!=null||r.GrupoParcelamentoId||r.NumeroParcela!=null||r.TotalParcelas!=null||r.TipoRecorrencia!=null&&r.TipoRecorrencia!==0)blockers.push('Possui dados de parcelamento ou recorrência.');
 if(!r.ContaDestinoId||r.ContaId===r.ContaDestinoId||!r.NomeConta||!r.Destino)blockers.push('As contas de origem e destino precisam ser válidas e diferentes.');
 const payment=ledgerPeriod(r,'pagamento'),period=ledgerPeriod(r,'competencia');
 if(!payment||!period||!r.Categoria||r.SubCategoriaId!=null&&!one(db,'SELECT 1 FROM SubCategorias WHERE SubCategoriaId=? AND CategoriaId=?',r.SubCategoriaId,r.CategoriaId)||!Number.isFinite(Number(r.Valor))||Number(r.Valor)<=0)blockers.push('Data, classificação ou valor exige conferência prévia.');
 const inbound=one(db,'SELECT COUNT(*) n FROM Lancamentos WHERE LancamentoVinculadoId=? OR LancamentoPaiId=?',id,id).n;
 if(inbound)blockers.push('Outro lançamento referencia este registro.');
 const twins=all(db,'SELECT LancamentoId FROM Lancamentos WHERE LancamentoId<>? AND TipoTransacao=3 AND ContaId=? AND ContaDestinoId=? AND ((Ano=? AND Mes=?) OR substr(DataPagamento,1,10)=?) AND abs(CAST(Valor AS REAL)-?)<0.005',id,r.ContaDestinoId,r.ContaId,r.Ano,r.Mes,payment,Number(r.Valor));
 if(twins.length)blockers.push('Há possível contraparte legada. Consulte o extrato e não crie outro registro.');
 const references:string[]=[];
 for(const t of all(db,"SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name<>'Lancamentos'")){
  const name=String(t.name),quoted='"'+name.replaceAll('"','""')+'"';
  for(const col of all(db,'PRAGMA table_info('+quoted+')')){
   if(!/^Lancamento(?:Origem|Vinculado|Pai)?Id$/i.test(col.name))continue;
   const field='"'+String(col.name).replaceAll('"','""')+'"';
   if(one(db,'SELECT 1 FROM '+quoted+' WHERE '+field+'=? LIMIT 1',id))references.push(name);
  }
 }
 if(references.length)blockers.push('Registro possui dependências de outro módulo: revise seus vínculos antes de regularizar.');
 const fingerprint=createHash('sha256').update(JSON.stringify([r,blockers,twins,references])).digest('hex');
 return {id,allowed:!blockers.length,blockers,record:{description:r.Descricao,from:r.NomeConta,to:r.Destino,amount:fromDb(r.Valor),payment,period},fingerprint,candidates:twins.map(x=>x.LancamentoId)};
}
export function legacyTransferApply(db:DB,id:number,b:any){return atomic(db,()=>{
 const p=legacyTransferPreview(db,id);
 if(!p.allowed||b.fingerprint!==p.fingerprint||b.confirmation!==String(id))throw Error('A regularização exige prévia válida e confirmação pelo ID.');
 const r=one(db,'SELECT * FROM Lancamentos WHERE LancamentoId=?',id),group=randomUUID();
 const values={Ano:r.Ano,Mes:r.Mes,CategoriaId:r.CategoriaId,ContaId:r.ContaDestinoId,ContaDestinoId:r.ContaId,DataCompetencia:r.DataCompetencia,DataCriacao:r.DataCriacao,DataLancamento:r.DataLancamento,DataPagamento:r.DataPagamento,Descricao:r.Descricao,FormaPagamento:r.FormaPagamento,Observacao:r.Observacao,Pago:r.Pago,Parcelado:0,Recorrente:0,SubCategoriaId:r.SubCategoriaId,Tags:r.Tags,TipoTransacao:3,Valor:r.Valor,MesExibicao:r.MesExibicao,AnoExibicao:r.AnoExibicao,TransferenciaGrupoId:group,LancamentoVinculadoId:id};
 const counterpart=Number(run(db,'INSERT INTO Lancamentos ('+Object.keys(values).join(',')+') VALUES ('+Object.keys(values).map(()=>'?').join(',')+')',...Object.values(values)).lastInsertRowid);
 run(db,'UPDATE Lancamentos SET TransferenciaGrupoId=?,LancamentoVinculadoId=?,DataModificacao=? WHERE LancamentoId=?',group,counterpart,iso(),id);
 strictPair(db,id);return {id,counterpart};
});}
export function updateTransaction(db:DB,id:number,b:any){
 const v=validateTransaction(db,b);
 return atomic(db,()=>{
  const rows=strictPair(db,id),orig=rows[0];
  if((orig.Recorrente||one(db,'SELECT 1 FROM McaRecorrenciaOcorrencias WHERE LancamentoId=?',orig.LancamentoId)) && (orig.Ano!==Number(v.competencia.slice(0,4))||orig.Mes!==Number(v.competencia.slice(5,7))))throw new Error('Não altere a competência de um lançamento recorrente. Ajuste a regra para os próximos períodos.');
  if(orig.TipoTransacao!==v.type)throw new Error('Nesta versão, não é possível mudar o tipo de um lançamento existente.');
  if(v.type===3 && rows.length!==2)throw new Error('Transferência antiga sem par; edição bloqueada para preservar o vínculo.');
  // Investment movements carry the financial value at the time of linking.
  // Require unlinking before changing that value, rather than silently making it inconsistent.
  if(v.amount!==Math.abs(fromDb(orig.Valor))&&rows.some(r=>tableExists(db,'MovimentacoesInvestimento')&&one(db,'SELECT 1 FROM MovimentacoesInvestimento WHERE LancamentoId=?',r.LancamentoId)))throw new Error('Lançamento vinculado a investimento. Desvincule a movimentação antes de alterar o valor.');
  if(orig.Parcelado && (v.amount!==fromDb(orig.Valor)))throw new Error('Alteração de valor de parcela bloqueada; exige revisão do grupo.');
  const [y,m]=v.competencia.split('-').map(Number);const [dy,dm]=v.display?v.display.split('-').map(Number):[null,null];
  rows.forEach((r,i)=>{
   run(db,`UPDATE Lancamentos SET Descricao=?,Valor=?,ContaId=?,ContaDestinoId=?,CategoriaId=?,SubCategoriaId=?,Mes=?,Ano=?,DataCompetencia=?,Pago=?,DataPagamento=?,Observacao=?,Tags=?,MesExibicao=?,AnoExibicao=?,DataModificacao=? WHERE LancamentoId=?`,v.desc,decimal(v.amount),i?v.dest:v.account,i?v.account:v.dest,v.cat,v.sub,m,y,v.competencia,v.paid?1:0,v.pagamento,v.obs,v.tags,dm,dy,iso(),r.LancamentoId);
  });
  return rows.map(r=>r.LancamentoId);
 });
}
// Kept for older clients: a payment is effective solely according to its scheduled date.
export function markPaid(db:DB,ids:number[],paid:boolean,pagamento?:string){
 if(!paid)throw new Error('O status é automático. Para adiar, altere a data de pagamento.');
 return advancedTransactions(db,{ids,acao:'paymentDate',pagamento:pagamento||localDate()}).count;
}
export function deleteTransaction(db:DB,id:number){
 if(pairRows(db,id).some(l=>l.Parcelado||l.Recorrente))throw new Error('Use as ações avançadas para revisar o grupo de parcelas ou as recorrências.');
 return advancedTransactions(db,{ids:[id],acao:'delete'}).count;
}
// Rules are suggestions only; editing them never rewrites ledger entries.
const suggestionKey=(v:any)=>String(v??'').trim().replace(/\s+/g,' ').normalize('NFC').toLocaleLowerCase('pt-BR');
const suggestionSearch=(v:any)=>suggestionKey(v).normalize('NFD').replace(/\p{Diacritic}/gu,'');
function touchSuggestion(db:DB,id:number,at=iso()){run(db,'INSERT INTO McaSugestaoUso(RegraId,UltimoUso) VALUES (?,?) ON CONFLICT(RegraId) DO UPDATE SET UltimoUso=excluded.UltimoUso',id,at);}
export function automaticRules(db:DB){
 return all(db,`SELECT r.*,c.Nome Categoria,c.Cor CategoriaCor,s.Nome SubCategoria,a.NomeConta Conta,d.NomeConta Destino,a.Ativo ContaAtiva,d.Ativo DestinoAtivo,s.CategoriaId SubCategoriaPai,u.UltimoUso
 FROM CategoriasAutomaticas r LEFT JOIN McaSugestaoUso u ON u.RegraId=r.CategoriaAutomaticaId LEFT JOIN Categorias c ON c.CategoriaId=r.CategoriaId LEFT JOIN SubCategorias s ON s.SubCategoriaId=r.SubCategoriaId
 LEFT JOIN Contas a ON a.ContaId=r.ContaId LEFT JOIN Contas d ON d.ContaId=r.ContaDestinoId ORDER BY r.Descricao COLLATE NOCASE,r.CategoriaAutomaticaId`);
}
export function findSuggestions(db:DB,q:any){
 const key=suggestionSearch(String(q??'').slice(0,200));if(!key.length)return [];
 const words=key.split(/\s+/);
 return automaticRules(db).filter(r=>r.Categoria&&(!r.SubCategoriaId||r.SubCategoriaPai===r.CategoriaId)&&words.every(w=>suggestionSearch(r.Descricao).includes(w))).sort((a,b)=>{
  const rank=(x:any)=>suggestionSearch(x.Descricao)===key?0:suggestionSearch(x.Descricao).startsWith(key)?1:2;
  const aTime=String(a.UltimoUso||a.DataCriacao||''),bTime=String(b.UltimoUso||b.DataCriacao||'');
  return rank(a)-rank(b)||bTime.localeCompare(aTime)||b.CategoriaAutomaticaId-a.CategoriaAutomaticaId;
 }).slice(0,12);
}
export function duplicateSuggestionGroups(db:DB){
 const grouped=new Map<string,any[]>();
 for(const r of automaticRules(db)){const k=suggestionSearch(r.Descricao);if(!k)continue;const g=grouped.get(k)||[];g.push(r);grouped.set(k,g);}
 return [...grouped.values()].filter(g=>g.length>1).map(items=>({items, key:suggestionSearch(items[0].Descricao)}));
}
export function suggestionMergePreview(db:DB,b:any){
 const target=requiredId(b.target,'Sugestão de destino');
 if(!Array.isArray(b.sources)||!b.sources.length||b.sources.length>100)throw Error('Selecione de 1 a 100 regras de origem.');
 const sources=[...new Set<number>(b.sources.map((x:any)=>requiredId(x,'Sugestão de origem')))].sort((a,b)=>a-b);
 if(sources.includes(target))throw Error('A regra mantida não pode estar entre as excluídas.');
 const rules=automaticRules(db),keep=rules.find(r=>r.CategoriaAutomaticaId===target),losers=sources.map(id=>rules.find(r=>r.CategoriaAutomaticaId===id));
 if(!keep||losers.some(r=>!r))throw Error('Regras não encontradas. Atualize a lista.');
 if(losers.some(r=>suggestionSearch(r.Descricao)!==suggestionSearch(keep.Descricao)))throw Error('Escolha apenas variantes da mesma descrição.');
 if(!keep.Categoria||keep.SubCategoriaId&&keep.SubCategoriaPai!==keep.CategoriaId||![1,2,3].includes(keep.TipoTransacao))throw Error('Corrija os dados da regra de destino antes de mesclar.');
 const fingerprint=createHash('sha256').update(JSON.stringify([keep,...losers])).digest('hex');
 return {target,sources,keep,losers,fingerprint,conflicts:losers.filter(r=>['CategoriaId','SubCategoriaId','TipoTransacao','ContaId','ContaDestinoId','Tags'].some(k=>r[k]!==keep[k])).length};
}
export function suggestionMergeApply(db:DB,b:any){return atomic(db,()=>{
 const p=suggestionMergePreview(db,b);
 if(b.fingerprint!==p.fingerprint||b.confirmation!==p.keep.Descricao)throw Error('Confirmação inválida ou regras alteradas. Gere nova prévia.');
 const newest=[p.keep,...p.losers].map(r=>r.UltimoUso).filter(Boolean).sort().at(-1);
 if(newest)touchSuggestion(db,p.target,newest);
 for(const id of p.sources)run(db,'DELETE FROM CategoriasAutomaticas WHERE CategoriaAutomaticaId=?',id);
 return {kept:p.target,removed:p.sources.length};
});}
export function saveAutomaticRule(db:DB,b:any,id?:number){return atomic(db,()=>{
 const desc=text(b.descricao,200,true),cat=requiredId(b.categoria,'Categoria'),type=Number(b.tipo);
 if(![1,2,3].includes(type))throw Error('Escolha o tipo de transação.');
 exists(db,'Categorias','CategoriaId',cat);
 const sub=b.subcategoria?requiredId(b.subcategoria,'Subcategoria'):null;
 if(sub&&!one(db,'SELECT 1 FROM SubCategorias WHERE SubCategoriaId=? AND CategoriaId=?',sub,cat))throw Error('Subcategoria não pertence à categoria.');
 const account=b.conta?requiredId(b.conta,'Conta'):null,dest=type===3&&b.destino?requiredId(b.destino,'Conta destino'):null;
 if(account)exists(db,'Contas','ContaId',account);if(dest)exists(db,'Contas','ContaId',dest);
 if(account&&account===dest)throw Error('As contas precisam ser diferentes.');
 if(id&&!one(db,'SELECT 1 FROM CategoriasAutomaticas WHERE CategoriaAutomaticaId=?',id))throw Error('Sugestão não encontrada.');
 if(all(db,'SELECT CategoriaAutomaticaId,Descricao FROM CategoriasAutomaticas').some(x=>x.CategoriaAutomaticaId!==id&&suggestionKey(x.Descricao)===suggestionKey(desc)))throw Error('Já existe uma regra com esta descrição.');
 const tags=b.tags===undefined?null:text(b.tags,200),vals=[desc,cat,sub,type,account,dest];
 if(id){run(db,'UPDATE CategoriasAutomaticas SET Descricao=?,CategoriaId=?,SubCategoriaId=?,TipoTransacao=?,ContaId=?,ContaDestinoId=?,Tags=COALESCE(?,Tags) WHERE CategoriaAutomaticaId=?',...vals,tags,id);return id;}
 return Number(run(db,'INSERT INTO CategoriasAutomaticas(Descricao,CategoriaId,SubCategoriaId,TipoTransacao,ContaId,ContaDestinoId,Tags) VALUES(?,?,?,?,?,?,?)',...vals,tags??'').lastInsertRowid);
});}
export function deleteAutomaticRules(db:DB,ids:any){return atomic(db,()=>{
 if(!Array.isArray(ids)||!ids.length||ids.length>1000)throw Error('Selecione de 1 a 1000 sugestões.');
 const selected=[...new Set<number>(ids.map((n:any)=>requiredId(n,'Sugestão')))];
 for(const n of selected)if(!one(db,'SELECT 1 FROM CategoriasAutomaticas WHERE CategoriaAutomaticaId=?',n))throw Error('Seleção desatualizada. Atualize a lista.');
 for(const n of selected)run(db,'DELETE FROM CategoriasAutomaticas WHERE CategoriaAutomaticaId=?',n);
 return {count:selected.length};
});}
export function saveAccount(db:DB,b:any,id?:number){return atomic(db,()=>{
 const name=text(b.nome,100,true);const type=requiredId(b.tipo,'Tipo de conta');exists(db,'TiposConta','TipoId',type);
 const color=/^#[0-9a-f]{6}$/i.test(b.cor)?b.cor:'#64748b';
 const raw=String(b.saldoInicial??'0');const cents=raw.startsWith('-')?-moneyCents(raw.slice(1)):moneyCents(raw);
 const duplicate=one(db,'SELECT ContaId FROM Contas WHERE lower(NomeConta)=lower(?) AND ContaId<>?',name,id??0);if(duplicate)throw new Error('Já existe uma conta com esse nome.');
 if(id){exists(db,'Contas','ContaId',id);if(one(db,'SELECT 1 FROM McaCardExternalPayments WHERE ContaId=?',id)&&!isCreditAccount({NomeConta:name,Tipo:one(db,'SELECT Tipo FROM TiposConta WHERE TipoId=?',type)?.Tipo}))throw Error('Esta conta possui histórico de pagamentos avulsos de cartão e deve permanecer como cartão de crédito.');run(db,'UPDATE Contas SET NomeConta=?,TipoContaId=?,Cor=?,SaldoInicial=?,Ativo=?,MostrarNoDashBoard=? WHERE ContaId=?',name,type,color,decimal(cents),b.ativo===false?0:1,b.dashboard===false?0:1,id);writeCatalogImage(db,'accounts',id,b.image);return id;}
 const newId=Number(run(db,'INSERT INTO Contas(NomeConta,TipoContaId,Cor,SaldoInicial,Ativo,MostrarNoDashBoard) VALUES (?,?,?,?,?,?)',name,type,color,decimal(cents),b.ativo===false?0:1,b.dashboard===false?0:1).lastInsertRowid);writeCatalogImage(db,'accounts',newId,b.image);return newId;
});}
export function saveCategory(db:DB,b:any,id?:number){return atomic(db,()=>{
 const name=text(b.nome,100,true), color=/^#[0-9a-f]{6}$/i.test(b.cor)?b.cor:'#64748b';
 if(id){exists(db,'Categorias','CategoriaId',id);run(db,'UPDATE Categorias SET Nome=?,Cor=? WHERE CategoriaId=?',name,color,id);writeCatalogImage(db,'categories',id,b.image);return id;}
 const newId=Number(run(db,'INSERT INTO Categorias(Nome,Cor) VALUES (?,?)',name,color).lastInsertRowid);writeCatalogImage(db,'categories',newId,b.image);return newId;
});}
export function saveSubcategory(db:DB,b:any,id?:number){return atomic(db,()=>{
 const name=text(b.nome,100,true),cat=requiredId(b.categoria,'Categoria');exists(db,'Categorias','CategoriaId',cat);
 if(id){const row=one(db,'SELECT CategoriaId FROM SubCategorias WHERE SubCategoriaId=?',id);if(!row)throw new Error('Subcategoria não encontrada.');if(row.CategoriaId!==cat){const plan=classPlan(db,{kind:'move',sources:[id],target:cat});if(b.moveFingerprint!==plan.fingerprint)throw Error('Confira a prévia de mudança de categoria antes de salvar.');applyClassificationPlan(db,plan);}run(db,'UPDATE SubCategorias SET Nome=? WHERE SubCategoriaId=?',name,id);writeCatalogImage(db,'subcategories',id,b.image);return id;}
 const newId=Number(run(db,'INSERT INTO SubCategorias(Nome,CategoriaId) VALUES (?,?)',name,cat).lastInsertRowid);writeCatalogImage(db,'subcategories',newId,b.image);return newId;
});}
export function seedDemo(db:DB){
 if(one(db,'SELECT COUNT(*) n FROM Contas').n)return;
 const a=saveAccount(db,{nome:'Conta principal',tipo:1,cor:'#2563eb',saldoInicial:'2000'});
 const b=saveAccount(db,{nome:'Reserva',tipo:3,cor:'#0d9488',saldoInicial:'5000'});
 const card=saveAccount(db,{nome:'Visa demonstração',tipo:2,cor:'#8157bd',saldoInicial:'0'});
 const cat=['Salário','Moradia','Alimentação','Transporte','Lazer','Saúde'].map((nome,i)=>saveCategory(db,{nome,cor:['#059669','#6366f1','#f59e0b','#0284c7','#ec4899','#14b8a6'][i]}));
 const now=localDate().slice(0,7)+'-01';
 for(let i=5;i>=0;i--){const p=shifted(now,-i).slice(0,7);
 for(const [j,desc,val,type] of [[0,'Rendimento mensal',8200+i*125,1],[1,'Moradia',2300,2],[2,'Supermercado',840+i*70,2],[3,'Combustível',440+i*20,2],[4,'Restaurantes',320+i*35,2],[5,'Farmácia',220+i*10,2]] as any[]){
 createTransaction(db,{tipo:type,valor:String(val),conta:a,categoria:cat[j],descricao:desc,competencia:p+'-05',pago:true,pagamento:p+'-05',sugerir:false});}
 }
 createTransaction(db,{tipo:3,valor:'550',conta:a,destino:b,categoria:2,descricao:'Reserva mensal',competencia:now,pago:true,pagamento:now,sugerir:false});
 createTransaction(db,{tipo:2,valor:'180',conta:a,categoria:cat[1],descricao:'Internet',competencia:now,pago:false,sugerir:false});
 createTransaction(db,{tipo:2,valor:'720',conta:card,categoria:cat[4],descricao:'Compra parcelada',competencia:now,pagamento:now,parcelas:6,sugerir:false});
 createTransaction(db,{tipo:2,valor:'85.90',conta:card,categoria:cat[2],descricao:'Compra no cartão',competencia:now,pagamento:now,sugerir:false});
 createTransaction(db,{tipo:3,valor:'100',conta:a,destino:card,categoria:2,descricao:'Pagamento parcial da fatura',competencia:now,pagamento:now,sugerir:false});
}
export async function copyDatabase(source:string,destination:string){
 if(existsSync(destination))throw new Error('O destino já existe. Nenhum arquivo foi sobrescrito.');
 mkdirSync(dirname(destination),{recursive:true});
 const input=new DatabaseSync(source,{readOnly:true});
 try{const check=input.prepare('PRAGMA quick_check').get() as any;if(Object.values(check)[0]!=='ok')throw new Error('Banco de origem inválido.');
  for(const table of ['Lancamentos','Contas','Categorias','TiposConta'])if(!tableExists(input,table))throw new Error('Banco não reconhecido: '+table);
  await backup(input,destination);
 }finally{input.close();}
}

// v0.2: recurring schedules are attached to a real transaction; historical rows stay intact.
function rowInput(l:any){return {tipo:l.TipoTransacao,valor:decimal(Math.abs(fromDb(l.Valor))),conta:l.ContaId,destino:l.ContaDestinoId,categoria:l.CategoriaId,subcategoria:l.SubCategoriaId,competencia:String(l.Ano)+'-'+String(l.Mes).padStart(2,'0'),exibicao:l.AnoExibicao&&l.MesExibicao?String(l.AnoExibicao)+'-'+String(l.MesExibicao).padStart(2,'0'):null,descricao:l.Descricao,observacao:l.Observacao,tags:l.Tags,pago:effectivePaid(l),pagamento:l.DataPagamento?.slice(0,10)||null};}
function strictPair(db:DB,id:number){
 const list=pairRows(db,id);const a=list[0],b=list[1];
 if(a.TipoTransacao===3&&(!b||b.TipoTransacao!==3||a.ContaId!==b.ContaDestinoId||a.ContaDestinoId!==b.ContaId||fromDb(a.Valor)!==fromDb(b.Valor)||!a.TransferenciaGrupoId||a.TransferenciaGrupoId!==b.TransferenciaGrupoId||one(db,'SELECT COUNT(*) n FROM Lancamentos WHERE TransferenciaGrupoId=?',a.TransferenciaGrupoId).n!==2||a.Ano!==b.Ano||a.Mes!==b.Mes||ledgerPeriod(a,'exibicao')!==ledgerPeriod(b,'exibicao')||String(a.DataPagamento??'').slice(0,10)!==String(b.DataPagamento??'').slice(0,10)||effectivePaid(a)!==effectivePaid(b)))throw new Error('Transferência antiga ou inconsistente: exige revisão manual.');
 return list;
}
export function listRecurrences(db:DB){
 return all(db,`SELECT r.*,c.NomeConta,d.NomeConta AS Destino,cat.Nome AS Categoria,l.Mes AS OrigemMes,l.Ano AS OrigemAno,
 (SELECT COUNT(*) FROM McaRecorrenciaOcorrencias o WHERE o.RecorrenteId=r.RecorrenteId) AS Ocorrencias
 FROM Recorrentes r LEFT JOIN Contas c ON c.ContaId=r.ContaId LEFT JOIN Contas d ON d.ContaId=r.ContaDestinoId
 LEFT JOIN Categorias cat ON cat.CategoriaId=r.CategoriaId LEFT JOIN Lancamentos l ON l.LancamentoId=r.LancamentoOrigemId ORDER BY r.Ativo DESC,r.Descricao`);
}
function validateRecurrence(b:any){
 const freq=Number(b.frequencia),day=Number(b.dia),dueMonth=freq===4?Number(b.mes):null;
 if(![3,4].includes(freq)||!Number.isInteger(day)||day<1||day>31||(freq===4&&(!Number.isInteger(dueMonth)||dueMonth!<1||dueMonth!>12)))throw new Error('Informe a frequência mensal/anual, dia 1–31 e mês anual válido.');
 const value=moneyCents(b.valor);if(!value)throw new Error('Valor precisa ser maior que zero.');
 return {freq,day,dueMonth,value,desc:text(b.descricao,200,true),active:b.ativo!==false?1:0};
}
export function createRecurrence(db:DB,originId:number,b:any){return atomic(db,()=>createRecurrenceInternal(db,originId,b));}
function createRecurrenceInternal(db:DB,originId:number,b:any){
 const v=validateRecurrence(b);
  const pair=strictPair(db,requiredId(originId,'Lançamento'));const l=pair[0];
  if(l.Parcelado||l.Recorrente||one(db,'SELECT 1 FROM Recorrentes WHERE LancamentoOrigemId=?',l.LancamentoId))throw new Error('Este lançamento já integra uma recorrência ou parcelamento.');
  const id=Number(run(db,`INSERT INTO Recorrentes(Ativo,CategoriaId,ContaDestinoId,ContaId,DataCriacao,Descricao,DiaVencimento,LancamentoOrigemId,MesVencimento,Observacao,SubCategoriaId,Tags,TipoRecorrencia,TipoTransacao,UltimaGeracao,Valor) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,v.active,l.CategoriaId,l.ContaDestinoId,l.ContaId,localTimestamp(),v.desc,v.day,l.LancamentoId,v.dueMonth,l.Observacao,l.SubCategoriaId,l.Tags,v.freq,l.TipoTransacao,null,decimal(v.value)).lastInsertRowid);
  for(const row of pair)run(db,'UPDATE Lancamentos SET Recorrente=1,TipoRecorrencia=?,DataModificacao=? WHERE LancamentoId=?',v.freq,iso(),row.LancamentoId);
  run(db,'INSERT INTO McaRecorrenciaOcorrencias(RecorrenteId,Competencia,LancamentoId) VALUES (?,?,?)',id,rowInput(l).competencia,l.LancamentoId);
  return id;
}
export function updateRecurrence(db:DB,id:number,b:any){
 const v=validateRecurrence(b);
 if(!one(db,'SELECT 1 FROM Recorrentes WHERE RecorrenteId=?',id))throw new Error('Recorrência não encontrada.');
 run(db,'UPDATE Recorrentes SET Ativo=?,Descricao=?,DiaVencimento=?,MesVencimento=?,TipoRecorrencia=?,Valor=? WHERE RecorrenteId=?',v.active,v.desc,v.day,v.dueMonth,v.freq,decimal(v.value),id);
 return id;
}
export function setRecurrenceActive(db:DB,id:number,active:boolean){
 if(typeof active!=='boolean')throw new Error('Status inválido.');
 const result=run(db,'UPDATE Recorrentes SET Ativo=? WHERE RecorrenteId=?',active?1:0,id);
 if(!result.changes)throw new Error('Recorrência não encontrada.');
}
export function recurrenceAuto(db:DB){return one(db,"SELECT Valor FROM McaWebConfiguracao WHERE Chave='recorrenciasAutomaticas'")?.Valor==='1';}
export function setRecurrenceAuto(db:DB,on:boolean){if(typeof on!=='boolean')throw new Error('Configuração inválida.');run(db,"UPDATE McaWebConfiguracao SET Valor=? WHERE Chave='recorrenciasAutomaticas'",on?'1':'0');}
export function recurrencePeriods(){const now=localDate().slice(0,7)+'-01';return [now.slice(0,7),shifted(now,1).slice(0,7)];}
export function generateRecurrences(db:DB,periods:string[]=recurrencePeriods()){
 if(!Array.isArray(periods)||!periods.length||periods.length>24)throw new Error('Informe até 24 competências.');
 const unique=[...new Set(periods.map(month))];
 const result={generated:0,entries:0,existing:0,skipped:0,warnings:[] as string[]};
 for(const r of listRecurrences(db).filter(r=>r.Ativo)){
  for(const period of unique){
   if(![3,4].includes(r.TipoRecorrencia)){result.skipped++;result.warnings.push('Regra #'+r.RecorrenteId+': frequência legada não suportada.');continue;}
   if(r.TipoRecorrencia===4&&Number(period.slice(5,7))!==r.MesVencimento){result.skipped++;continue;}
   try{
    const action=atomic(db,()=>{
     if(one(db,'SELECT 1 FROM McaRecorrenciaOcorrencias WHERE RecorrenteId=? AND Competencia=?',r.RecorrenteId,period))return {status:'existing',count:0};
     const origin=one(db,'SELECT * FROM Lancamentos WHERE LancamentoId=?',r.LancamentoOrigemId);
     if(!origin)throw new Error('Origem inexistente.');
     const originMonth=rowInput(origin).competencia;
     if(period<originMonth)return {status:'skipped',count:0};
     if(period===originMonth){run(db,'INSERT INTO McaRecorrenciaOcorrencias VALUES (?,?,?)',r.RecorrenteId,period,origin.LancamentoId);return {status:'existing',count:0};}
     const [y,m]=period.split('-').map(Number);
     // Existing legacy / manual rows take precedence; never automatically create a potential duplicate.
     const existing=all(db,'SELECT * FROM Lancamentos WHERE Ano=? AND Mes=? AND lower(trim(Descricao))=lower(trim(?)) AND ContaId=? AND TipoTransacao=?',y,m,r.Descricao,r.ContaId,r.TipoTransacao).filter(isOrigin);
     if(existing.length){
      if(existing.length===1&&fromDb(existing[0].Valor)===fromDb(r.Valor)&&existing[0].CategoriaId===r.CategoriaId&&existing[0].SubCategoriaId===r.SubCategoriaId&&existing[0].ContaDestinoId===r.ContaDestinoId){
       const e=existing[0];strictPair(db,e.LancamentoId);
       const mapped=one(db,'SELECT RecorrenteId FROM McaRecorrenciaOcorrencias WHERE LancamentoId=?',e.LancamentoId);
       if(mapped&&mapped.RecorrenteId!==r.RecorrenteId)throw new Error('Lançamento semelhante pertence a outra recorrência.');
       run(db,'INSERT INTO McaRecorrenciaOcorrencias VALUES (?,?,?)',r.RecorrenteId,period,e.LancamentoId);return {status:'existing',count:0};
      }
      throw new Error('Já existe lançamento semelhante no período. Verifique antes de gerar.');
     }
     const day=Number(r.DiaVencimento);if(!Number.isInteger(day)||day<1||day>31)throw new Error('Dia de vencimento inválido.');
     const pay=period+'-'+String(Math.min(day,new Date(Date.UTC(y,m,0)).getUTCDate())).padStart(2,'0');
     const v=validateTransaction(db,{tipo:r.TipoTransacao,valor:decimal(fromDb(r.Valor)),conta:r.ContaId,destino:r.ContaDestinoId,categoria:r.CategoriaId,subcategoria:r.SubCategoriaId,competencia:period,pagamento:pay,pago:false,descricao:r.Descricao,observacao:r.Observacao,tags:r.Tags});
     // Preserve the independent display month offset selected on the origin, if it exists.
     if(origin.AnoExibicao&&origin.MesExibicao){const delta=(origin.AnoExibicao-origin.Ano)*12+origin.MesExibicao-origin.Mes;v.display=shifted(period+'-01',delta).slice(0,7);}
     const ids=createPair(db,v,{Recorrente:1,TipoRecorrencia:r.TipoRecorrencia});
     run(db,'INSERT INTO McaRecorrenciaOcorrencias VALUES (?,?,?)',r.RecorrenteId,period,ids[0]);
     run(db,'UPDATE Recorrentes SET UltimaGeracao=? WHERE RecorrenteId=?',localTimestamp(),r.RecorrenteId);
     return {status:'generated',count:ids.length};
    });
    if(action.status==='generated'){result.generated++;result.entries+=action.count;}else if(action.status==='existing')result.existing++;else result.skipped++;
   }catch(e:any){result.skipped++;result.warnings.push('Regra #'+r.RecorrenteId+' ('+period+'): '+e.message);}
  }
 }
 return result;
}
function selectedRows(db:DB,ids:number[],scope:string='selected'){
 if(!Array.isArray(ids)||!ids.length||ids.length>1000)throw new Error('Selecione entre 1 e 1000 lançamentos.');
 if(!['selected','group','remaining'].includes(scope))throw new Error('Escopo inválido.');
 if(scope!=='selected'&&ids.length!==1)throw new Error('Selecione um único lançamento do parcelamento.');
 let wanted=ids.map(id=>requiredId(id,'Lançamento'));
 if(scope!=='selected'){
  const l=one(db,'SELECT * FROM Lancamentos WHERE LancamentoId=?',wanted[0]);
  if(!l?.Parcelado||!l.GrupoParcelamentoId)throw new Error('Parcelamento antigo sem grupo identificável.');
  wanted=all(db,'SELECT LancamentoId FROM Lancamentos WHERE lower(GrupoParcelamentoId)=lower(?)'+(scope==='remaining'?' AND NumeroParcela>=?':''),l.GrupoParcelamentoId,...(scope==='remaining'?[l.NumeroParcela]:[])).map(r=>r.LancamentoId);
 }
 const map=new Map<number,any>();for(const id of wanted)for(const l of strictPair(db,id))map.set(l.LancamentoId,l);
 return [...map.values()].sort((a,b)=>a.Ano-b.Ano||a.Mes-b.Mes||a.LancamentoId-b.LancamentoId);
}
export function selectionPreview(db:DB,ids:number[],scope='selected'){
 const rows=selectedRows(db,ids,scope),logical=rows.filter(isOrigin);
 return {count:rows.length,logicalCount:logical.length,paid:logical.filter(l=>effectivePaid(l)).length,total:logical.reduce((sum,l)=>sum+Math.abs(fromDb(l.Valor)),0),items:logical.map(l=>({id:l.LancamentoId,descricao:l.Descricao,competencia:rowInput(l).competencia,pagamento:l.DataPagamento,valor:fromDb(l.Valor),pago:effectivePaid(l),parcela:l.NumeroParcela,totalParcelas:l.TotalParcelas}))};
}
function hasReference(db:DB,l:any,idSet:Set<number>,blockRec=true,preserveWorkLinks=false){
 // Construction allocations have no copied value. In-place edits can safely recalculate,
 // but conversions, unification and deletion must not silently destroy symbolic links.
 if(!preserveWorkLinks){
  const ref=String(l.GrupoParcelamentoId||l.LancamentoId).toLowerCase();
  if((tableExists(db,'ObraLancamentosMaterial')&&one(db,'SELECT 1 FROM ObraLancamentosMaterial WHERE lower(LancamentoRef) IN (?,?)',ref,String(l.LancamentoId)))||
     one(db,"SELECT 1 FROM McaWebConfiguracao WHERE lower(Chave)=?",'workowner:'+ref))throw Error('Lançamento vinculado a obra. Remova a classificação de material e o vínculo manual antes de alterar sua estrutura.');
 }
 if(blockRec&&l.Recorrente)throw new Error('Lançamento recorrente: pause/edite a regra em vez de alterar seu vínculo.');
 // Discover all declared FKs, including investment and construction tables in newer databases.
 for(const t of all(db,"SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")){
  if(t.name==='McaVeiculoLancamentos')continue; // assignment follows ledger deletion
  if(preserveWorkLinks&&['ObraLancamentoPedreiros','ObraLancamentosIgnorados','VeiculoAbastecimentos','VeiculoManutencoes','McaVeiculoFuelDraft'].includes(t.name))continue;
  const q='"'+String(t.name).replaceAll('"','""')+'"';
  for(const fk of all(db,'PRAGMA foreign_key_list('+q+')').filter(f=>String(f.table).toLowerCase()==='lancamentos')){
   if(fk.to&&String(fk.to).toLowerCase()!=='lancamentoid')continue;
   const c='"'+String(fk.from).replaceAll('"','""')+'"';
   if(one(db,'SELECT 1 FROM '+q+' WHERE '+c+'=?',l.LancamentoId))throw new Error('Lançamento vinculado a '+t.name+'. Operação bloqueada.');
  }
 }
 if(all(db,'SELECT LancamentoId FROM Lancamentos WHERE LancamentoPaiId=? OR LancamentoVinculadoId=?',l.LancamentoId,l.LancamentoId).some(r=>!idSet.has(r.LancamentoId)))throw new Error('Existem lançamentos dependentes fora da seleção.');
}
export function advancedTransactions(db:DB,b:any){
 return atomic(db,()=>{
  const rows=selectedRows(db,b.ids,b.scope??'selected'),logical=rows.filter(isOrigin);
  const allIds=new Set<number>(rows.map(l=>l.LancamentoId));
  // Check preview IDs so a group changed after confirmation won't silently grow/shrink.
  if(b.expectedCount!==undefined&&Number(b.expectedCount)!==rows.length)throw new Error('A seleção foi modificada. Reabra a operação.');
  const act=b.acao;const newIds:number[]=[];
  if(act==='duplicate'){
   const offset=Number(b.meses??0);if(!Number.isInteger(offset)||Math.abs(offset)>120)throw new Error('Deslocamento inválido.');
   for(const l of logical){
    const data=rowInput(l);data.competencia=shifted(data.competencia+'-01',offset).slice(0,7);if(data.exibicao)data.exibicao=shifted(data.exibicao+'-01',offset).slice(0,7);if(data.pagamento)data.pagamento=shifted(data.pagamento,offset);
    data.pago=false;newIds.push(...createPair(db,validateTransaction(db,data)));
   }
  }else if(act==='shift'){
   const offset=Number(b.meses);if(!Number.isInteger(offset)||!offset||Math.abs(offset)>120)throw new Error('Informe deslocamento de -120 a 120 meses, diferente de zero.');
   const kind=b.campo;if(!['contabil','exibicao'].includes(kind))throw new Error('Escolha a competência a alterar.');
   for(const l of rows){
    if(kind==='contabil'){
     if(l.Recorrente||one(db,'SELECT 1 FROM McaRecorrenciaOcorrencias WHERE LancamentoId=?',l.LancamentoId))throw new Error('Competência da recorrência não pode ser deslocada.');
     const period=shifted(rowInput(l).competencia+'-01',offset);const [y,m]=period.split('-').map(Number);run(db,'UPDATE Lancamentos SET Ano=?,Mes=?,DataCompetencia=?,DataModificacao=? WHERE LancamentoId=?',y,m,period,iso(),l.LancamentoId);
    }else{const period=shifted((rowInput(l).exibicao||rowInput(l).competencia)+'-01',offset);const [y,m]=period.split('-').map(Number);run(db,'UPDATE Lancamentos SET AnoExibicao=?,MesExibicao=?,DataModificacao=? WHERE LancamentoId=?',y,m,iso(),l.LancamentoId);}
   }
  }else if(act==='paymentDate'){
   const pay=date(b.pagamento)!;
   for(const l of rows)run(db,'UPDATE Lancamentos SET DataPagamento=?,Pago=?,DataModificacao=? WHERE LancamentoId=?',pay,pay<=localDate()?1:0,iso(),l.LancamentoId);
  }else if(act==='amount'){
   const amount=moneyCents(b.valor);if(!amount)throw new Error('Valor precisa ser maior que zero.');
   for(const l of rows){if(effectivePaid(l)||l.Recorrente)throw new Error('Alteração em lote de valor permitida somente para lançamentos pendentes e não recorrentes.');hasReference(db,l,allIds,true,true);run(db,'UPDATE Lancamentos SET Valor=?,DataModificacao=? WHERE LancamentoId=?',decimal(amount),iso(),l.LancamentoId);}
  }else if(act==='delete'){
   for(const l of rows)run(db,'DELETE FROM McaVeiculoFuelDraft WHERE LancamentoId=?',l.LancamentoId);
   for(const l of rows)hasReference(db,l,allIds);
   for(const l of rows)run(db,'UPDATE Lancamentos SET LancamentoVinculadoId=NULL,LancamentoPaiId=NULL WHERE LancamentoId=?',l.LancamentoId);
   for(const l of rows)run(db,'DELETE FROM Lancamentos WHERE LancamentoId=?',l.LancamentoId);
  }else if(act==='convert'){
   if(logical.length!==1)throw new Error('Conversão exige um único lançamento lógico.');
   const l=logical[0];for(const r of rows){if(r.Parcelado||r.Recorrente)throw new Error('Conversão de parcelas e recorrências não permitida.');hasReference(db,r,allIds);}
   const type=Number(b.tipo);if(type===l.TipoTransacao)throw new Error('Escolha um tipo diferente do atual.');
   const v=validateTransaction(db,{...rowInput(l),tipo:type,destino:b.destino});
   const group=type===3?randomUUID():null;
   for(const r of rows.slice(1)){run(db,'UPDATE Lancamentos SET LancamentoVinculadoId=NULL WHERE LancamentoId=?',r.LancamentoId);run(db,'DELETE FROM Lancamentos WHERE LancamentoId=?',r.LancamentoId);}
   run(db,'UPDATE Lancamentos SET TipoTransacao=?,ContaDestinoId=?,LancamentoVinculadoId=NULL,TransferenciaGrupoId=?,DataModificacao=? WHERE LancamentoId=?',type,v.dest,group,iso(),l.LancamentoId);
   if(type===3){const id=insertOne(db,{...v,account:v.dest,dest:v.account},{TransferenciaGrupoId:group,LancamentoVinculadoId:l.LancamentoId});run(db,'UPDATE Lancamentos SET LancamentoVinculadoId=? WHERE LancamentoId=?',id,l.LancamentoId);newIds.push(id);}
  }else if(act==='unify'){
   if(logical.length<2||rows.some(l=>l.TipoTransacao===3||l.Parcelado||l.Recorrente))throw new Error('Unificação exige dois ou mais lançamentos simples, sem parcelas ou recorrências.');
   const first=rows[0];
   const linkSignature=(l:any)=>JSON.stringify(one(db,'SELECT VeiculoId,Modo FROM McaVeiculoLancamentos WHERE LancamentoId=?',l.LancamentoId)??null);
   if(rows.some(l=>linkSignature(l)!==linkSignature(first)))throw Error('Os lançamentos têm vínculos de veículos diferentes. Revise a atribuição antes de unificar.');
   const fields=['TipoTransacao','ContaId','CategoriaId','SubCategoriaId','Ano','Mes','AnoExibicao','MesExibicao','Pago','DataPagamento','Observacao','Tags'];
   if(rows.some(l=>fields.some(f=>l[f]!==first[f])))throw new Error('Para unificar, conta, categoria, competência, pagamento, status, tipo, observações e tags devem ser iguais.');
   for(const l of rows)hasReference(db,l,allIds);
   const value=rows.reduce((n,l)=>n+Math.abs(fromDb(l.Valor)),0);if(!Number.isSafeInteger(value)||value>1000000000000)throw new Error('Total fora do limite.');
   const description=text(b.descricao||first.Descricao,200,true);
   run(db,'UPDATE Lancamentos SET Valor=?,Descricao=?,DataModificacao=? WHERE LancamentoId=?',decimal(value),description,iso(),first.LancamentoId);
   for(const l of rows.slice(1))run(db,'DELETE FROM Lancamentos WHERE LancamentoId=?',l.LancamentoId);
  }else throw new Error('Operação inválida.');
  return {count:rows.length,logicalCount:logical.length,newIds};
 });
}

// v0.3 — one atomic multi-field edit with an exact optimistic preview.
function bulkPlan(db:DB,b:any){
 const rows=selectedRows(db,b.ids,b.scope??'selected'),logical=rows.filter(isOrigin);
 const ids=new Set<number>(rows.map(l=>l.LancamentoId)),p=b.patch;
 if(!p||typeof p!=='object'||Array.isArray(p))throw new Error('Informe os campos que deseja alterar.');
 const allowed=new Set(['competencia','exibicao','pagamento','valor','modoValor','conta','destino','categoria','subcategoria','descricao']);
 if(Object.keys(p).some(key=>!allowed.has(key)))throw new Error('Campo de alteração não reconhecido.');
 const has=(key:string)=>Object.hasOwn(p,key);
 if(!Object.keys(p).some(key=>key!=='modoValor'))throw new Error('Escolha pelo menos um campo.');
 if(has('modoValor')&&!has('valor'))throw new Error('Informe o novo valor.');
 const mode=p.modoValor||'unitario';if(!['unitario','total'].includes(mode))throw new Error('Modo de valor inválido.');
 const amount=has('valor')?moneyCents(p.valor):null;
 if(amount!==null&&(amount<1||(mode==='total'&&amount<logical.length)))throw new Error('Valor insuficiente para a seleção.');
 if(has('destino')&&logical.some(l=>l.TipoTransacao!==3))throw new Error('Conta de destino só pode ser alterada em uma seleção composta exclusivamente por transferências.');
 const today=localDate();
 const nameCache=new Map<string,string>();
 const label=(table:string,key:string,field:string,id:any)=>{if(id==null)return '';const k=table+':'+id;if(!nameCache.has(k))nameCache.set(k,one(db,`SELECT ${field} AS name FROM ${table} WHERE ${key}=?`,id)?.name||'');return nameCache.get(k);};
 function snapshot(l:any){return {id:l.LancamentoId,descricao:l.Descricao,competencia:rowInput(l).competencia,exibicao:rowInput(l).exibicao,pagamento:l.DataPagamento?String(l.DataPagamento).slice(0,10):null,valor:Math.abs(fromDb(l.Valor)),conta:label('Contas','ContaId','NomeConta',l.ContaId),destino:label('Contas','ContaId','NomeConta',l.ContaDestinoId),categoria:label('Categorias','CategoriaId','Nome',l.CategoriaId),subcategoria:label('SubCategorias','SubCategoriaId','Nome',l.SubCategoriaId),pago:effectivePaid(l,today),parcela:l.NumeroParcela,totalParcelas:l.TotalParcelas};}
 const changes:{id:number,values:Record<string,any>}[]=[];
 const items:any[]=[];
 for(let i=0;i<logical.length;i++){
  const l=logical[i],pair=rows.filter(x=>x.LancamentoId===l.LancamentoId||(l.TipoTransacao===3&&x.LancamentoId===l.LancamentoVinculadoId));
  const next={...l};
  if(has('competencia')){const m=month(p.competencia);const [y,n]=m.split('-').map(Number);next.Ano=y;next.Mes=n;next.DataCompetencia=m+'-01';}
  if(has('exibicao')){if(p.exibicao===null){next.AnoExibicao=null;next.MesExibicao=null;}else{const [y,n]=month(p.exibicao).split('-').map(Number);next.AnoExibicao=y;next.MesExibicao=n;}}
  if(has('pagamento')){next.DataPagamento=date(p.pagamento)!;next.Pago=next.DataPagamento<=today?1:0;}
  if(amount!==null){const v=mode==='total'?Math.floor(amount/logical.length)+(i<amount%logical.length?1:0):amount;next.Valor=decimal(v);}
  if(has('conta')){next.ContaId=requiredId(p.conta,'Conta');exists(db,'Contas','ContaId',next.ContaId);}
  if(has('destino')){next.ContaDestinoId=requiredId(p.destino,'Destino');exists(db,'Contas','ContaId',next.ContaDestinoId);}
  if(next.TipoTransacao===3&&next.ContaId===next.ContaDestinoId)throw new Error('As contas de origem e destino de uma transferência devem ser diferentes.');
  if(has('categoria')){next.CategoriaId=requiredId(p.categoria,'Categoria');exists(db,'Categorias','CategoriaId',next.CategoriaId);}
  if(has('subcategoria'))next.SubCategoriaId=p.subcategoria===null?null:requiredId(p.subcategoria,'Subcategoria');
  if(next.SubCategoriaId&&!one(db,'SELECT 1 FROM SubCategorias WHERE SubCategoriaId=? AND CategoriaId=?',next.SubCategoriaId,next.CategoriaId)){
   if(has('subcategoria'))throw new Error('A subcategoria escolhida não pertence à categoria de um dos lançamentos.');
   if(has('categoria'))next.SubCategoriaId=null;else throw new Error('Subcategoria antiga inconsistente. Corrija a categoria/subcategoria antes de continuar.');
  }
  if(has('descricao'))next.Descricao=text(p.descricao,200,true);
  const keys=['Ano','Mes','DataCompetencia','AnoExibicao','MesExibicao','DataPagamento','Pago','Valor','ContaId','ContaDestinoId','CategoriaId','SubCategoriaId','Descricao'];
  const structural=['Ano','Mes','DataCompetencia','Valor','ContaId','ContaDestinoId','CategoriaId','SubCategoriaId','Descricao'];
  for(const row of pair){
   const target=row.LancamentoId===l.LancamentoId?next:{...next,ContaId:next.ContaDestinoId,ContaDestinoId:next.ContaId};
   // Only apply requested changes; keep unrelated legacy metadata on the counterpart.
   const requested:Record<string,boolean>={Ano:has('competencia'),Mes:has('competencia'),DataCompetencia:has('competencia'),AnoExibicao:has('exibicao'),MesExibicao:has('exibicao'),DataPagamento:has('pagamento'),Pago:has('pagamento'),Valor:has('valor'),ContaId:row.LancamentoId===l.LancamentoId?has('conta'):has('destino'),ContaDestinoId:row.LancamentoId===l.LancamentoId?has('destino'):has('conta'),CategoriaId:has('categoria'),SubCategoriaId:has('subcategoria')||has('categoria'),Descricao:has('descricao')};
   const values:Record<string,any>={};
   for(const k of keys)if(requested[k]&&(k==='Valor'?fromDb(row[k])!==fromDb(target[k]):row[k]!==target[k]))values[k]=target[k];
   if(Object.keys(values).some(k=>structural.includes(k)))hasReference(db,row,ids,true,true);
   if(Object.keys(values).length)changes.push({id:row.LancamentoId,values});
  }
  items.push({before:snapshot(l),after:snapshot(next)});
 }
 const beforeTotal=items.reduce((n,x)=>n+x.before.valor,0),afterTotal=items.reduce((n,x)=>n+x.after.valor,0);
 const fingerprint=createHash('sha256').update(JSON.stringify({rows:rows.map(r=>({ ...r})),changes,items,today})).digest('hex');
 return {changes,preview:{fingerprint,count:rows.length,logicalCount:logical.length,changedRows:changes.length,paidBefore:items.filter(x=>x.before.pago).length,paidAfter:items.filter(x=>x.after.pago).length,beforeTotal,afterTotal,difference:afterTotal-beforeTotal,items}};
}
export function bulkEditPreview(db:DB,b:any){return bulkPlan(db,b).preview;}
export function bulkEditApply(db:DB,b:any){
 return atomic(db,()=>{const {changes,preview}=bulkPlan(db,b);
  if(typeof b.fingerprint!=='string'||b.fingerprint!==preview.fingerprint)throw new Error('A seleção ou os valores mudaram após a prévia. Gere outra prévia.');
  const stamp=iso();
  for(const c of changes){const keys=Object.keys(c.values);run(db,'UPDATE Lancamentos SET '+keys.map(k=>k+'=?').join(',')+',DataModificacao=? WHERE LancamentoId=?',...keys.map(k=>c.values[k]),stamp,c.id);}
  return {count:changes.length,logicalCount:preview.logicalCount,beforeTotal:preview.beforeTotal,afterTotal:preview.afterTotal};
 });
}

// Budget calculation follows the legacy app: expense payment date (or competency fallback),
// includes scheduled expenses within the period and respects account/category/subcategory links.
const dayShift=(s:string,n:number)=>{const d=new Date(s+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};
export function budgetPeriod(b:any,reference=localDate(),ago=0){
 const ref=date(reference)!;const year=Number(ref.slice(0,4)),m=Number(ref.slice(5,7));
 const type=Number(b.TipoPeriodo);if(type===0)return {inicio:date(String(b.DataInicio).slice(0,10))!,fim:b.DataFim?date(String(b.DataFim).slice(0,10))!:ref};
 if(type===1){const d=dayShift(ref,-ago);return {inicio:d,fim:d};}
 if(type===2){const dow=new Date(ref+'T00:00:00Z').getUTCDay();const inicio=dayShift(ref,-((dow+6)%7)-7*ago);return {inicio,fim:dayShift(inicio,6)};}
 const size=type===3?1:type===4?2:type===5?6:type===6?12:null;
 if(!size)throw new Error('Periodicidade de orçamento inválida.');
 const first=Math.floor((m-1)/size)*size+1;
 const inicio=shifted(year+'-'+String(first).padStart(2,'0')+'-01',-size*ago);
 return {inicio,fim:dayShift(shifted(inicio,size),-1)};
}
function budgetUsage(rows:any[],b:any,range:{inicio:string,fim:string},today:string){
 const ac=new Set<number>(b.contas),links=b.categorias;
 const included=rows.filter(l=>{const d=String(l.DataPagamento||l.DataCompetencia).slice(0,10);return l.TipoTransacao===2&&d>=range.inicio&&d<=range.fim&&(!ac.size||ac.has(l.ContaId))&&(!links.length||links.some((x:any)=>x.CategoriaId===l.CategoriaId&&(x.SubCategoriaId==null||x.SubCategoriaId===l.SubCategoriaId)));});
 let total=0,realizado=0;const daily=new Map<string,number>();
 for(const l of included){const c=Math.abs(fromDb(l.Valor));total+=c;if(effectivePaid(l,today))realizado+=c;const day=String(l.DataPagamento||l.DataCompetencia).slice(0,10);daily.set(day,(daily.get(day)||0)+c);}
 return {...range,total,realizado,programado:total-realizado,count:included.length,daily:[...daily].sort((a,b)=>a[0].localeCompare(b[0])).map(([data,valor])=>({data,valor}))};
}
export function listBudgets(db:DB,reference=localDate()){
 const ref=date(reference)!,today=localDate();
 const rows=all(db,'SELECT * FROM Lancamentos WHERE TipoTransacao=2');
 return all(db,'SELECT * FROM Orcamentos ORDER BY Ativo DESC,Nome').map(b=>{
  const data={...b,contas:all(db,'SELECT ContaId FROM OrcamentoContas WHERE OrcamentoId=?',b.OrcamentoId).map(r=>r.ContaId),categorias:all(db,'SELECT CategoriaId,SubCategoriaId FROM OrcamentoCategorias WHERE OrcamentoId=?',b.OrcamentoId)};
  const limit=fromDb(b.Valor);const current=budgetUsage(rows,data,budgetPeriod(b,ref),today);
  const history=Array.from({length:Number(b.TipoPeriodo)===0?1:6},(_,i)=>{const range=budgetPeriod(b,ref,Number(b.TipoPeriodo)===0?0:5-i);const u=budgetUsage(rows,data,range,today);return {inicio:u.inicio,fim:u.fim,total:u.total,realizado:u.realizado};});
  return {...data,limit,current,history,remaining:limit-current.total,percent:limit>0?current.total/limit*100:null};
 });
}
export function saveBudget(db:DB,b:any,id?:number){
 const nome=text(b.nome,200,true),tipo=Number(b.tipo),limite=moneyCents(b.valor),inicio=date(b.inicio||localDate())!,fim=tipo===0?date(b.fim)!:null;
 if(!Number.isInteger(tipo)||tipo<0||tipo>6||limite<=0||(fim&&fim<inicio))throw new Error('Período ou limite inválido.');
 if(!Array.isArray(b.contas)||!Array.isArray(b.categorias)||b.contas.length>1000||b.categorias.length>1000)throw new Error('Vinculações inválidas.');
 const accounts=[...new Set<number>(b.contas.map((v:any)=>requiredId(v,'Conta')))];
 for(const a of accounts)exists(db,'Contas','ContaId',a);
 const cats=new Map<string,{cat:number,sub:number|null}>();
 for(const value of b.categorias){const cat=requiredId(value.categoria,'Categoria'),sub=value.subcategoria?requiredId(value.subcategoria,'Subcategoria'):null;exists(db,'Categorias','CategoriaId',cat);if(sub&&!one(db,'SELECT 1 FROM SubCategorias WHERE CategoriaId=? AND SubCategoriaId=?',cat,sub))throw new Error('Subcategoria inválida.');cats.set(cat+':'+(sub??''),{cat,sub});}
 return atomic(db,()=>{
  let budgetId=id;
  if(budgetId){exists(db,'Orcamentos','OrcamentoId',budgetId);run(db,'UPDATE Orcamentos SET Nome=?,TipoPeriodo=?,Valor=?,DataInicio=?,DataFim=?,Ativo=? WHERE OrcamentoId=?',nome,tipo,decimal(limite),inicio,fim,b.ativo===false?0:1,budgetId);run(db,'DELETE FROM OrcamentoContas WHERE OrcamentoId=?',budgetId);run(db,'DELETE FROM OrcamentoCategorias WHERE OrcamentoId=?',budgetId);}
  else budgetId=Number(run(db,'INSERT INTO Orcamentos(Nome,TipoPeriodo,Valor,DataInicio,DataFim,Ativo) VALUES (?,?,?,?,?,?)',nome,tipo,decimal(limite),inicio,fim,b.ativo===false?0:1).lastInsertRowid);
  for(const a of accounts)run(db,'INSERT INTO OrcamentoContas(OrcamentoId,ContaId) VALUES (?,?)',budgetId,a);
  for(const {cat,sub} of cats.values())run(db,'INSERT INTO OrcamentoCategorias(OrcamentoId,CategoriaId,SubCategoriaId) VALUES (?,?,?)',budgetId,cat,sub);
  return budgetId;
 });
}
export function setBudgetActive(db:DB,id:number,active:boolean){
 if(typeof active!=='boolean')throw new Error('Estado inválido.');exists(db,'Orcamentos','OrcamentoId',id);run(db,'UPDATE Orcamentos SET Ativo=? WHERE OrcamentoId=?',active?1:0,id);
}
// Remove policy definitions, never financial history. Explicitly enumerate
// child tables; unexpected schema dependencies prevent destructive operations.
export function ruleDeletionPreview(db:DB,kind:string,id:number){
 id=requiredId(id,'Regra');
 if(!['budgets','recurrences'].includes(kind))throw Error('Tipo de regra inválido.');
 const budget=kind==='budgets',table=budget?'Orcamentos':'Recorrentes',pk=budget?'OrcamentoId':'RecorrenteId',children=budget?['OrcamentoContas','OrcamentoCategorias']:['McaRecorrenciaOcorrencias'];
 const row=one(db,'SELECT * FROM '+table+' WHERE '+pk+'=?',id);if(!row)throw Error('Regra não encontrada.');
 const links=children.map(t=>({table:t,rows:all(db,'SELECT * FROM '+t+' WHERE '+pk+'=? ORDER BY rowid',id)}));
 const blockers:string[]=[];
 for(const t of all(db,"SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")){
  if(children.includes(t.name))continue;const quoted='"'+String(t.name).replaceAll('"','""')+'"';
  for(const fk of all(db,'PRAGMA foreign_key_list('+quoted+')').filter(x=>String(x.table).toLowerCase()===table.toLowerCase())){
   const col='"'+String(fk.from).replaceAll('"','""')+'"';
   if(one(db,'SELECT 1 FROM '+quoted+' WHERE '+col+'=? LIMIT 1',id))blockers.push('Vínculo adicional em '+t.name);
  }
 }
 return {kind,id,name:budget?row.Nome:row.Descricao,allowed:!blockers.length,blockers,linked:links.reduce((n,x)=>n+x.rows.length,0),fingerprint:createHash('sha256').update(JSON.stringify([row,links,blockers])).digest('hex')};
}
export function ruleDeletionApply(db:DB,kind:string,id:number,b:any){return atomic(db,()=>{
 const p=ruleDeletionPreview(db,kind,id);if(!p.allowed||p.fingerprint!==b.fingerprint||p.name!==b.confirmation)throw Error('Confira a prévia novamente e confirme o nome.');
 if(kind==='budgets'){run(db,'DELETE FROM OrcamentoContas WHERE OrcamentoId=?',id);run(db,'DELETE FROM OrcamentoCategorias WHERE OrcamentoId=?',id);run(db,'DELETE FROM Orcamentos WHERE OrcamentoId=?',id);}
 else{run(db,'DELETE FROM McaRecorrenciaOcorrencias WHERE RecorrenteId=?',id);run(db,'DELETE FROM Recorrentes WHERE RecorrenteId=?',id);}
 return {id,removed:p.linked};
});}
export function financialReport(db:DB,b:any){
 const start=month(b.inicio),end=month(b.fim),basis=String(b.base||'competencia'),account=b.conta?requiredId(b.conta,'Conta'):null;
 if(!['competencia','exibicao','pagamento'].includes(basis)||end<start)throw Error('Escolha um período e uma base válidos.');
 const duration=(Number(end.slice(0,4))-Number(start.slice(0,4)))*12+Number(end.slice(5,7))-Number(start.slice(5,7))+1;
 if(duration>60)throw Error('Selecione um intervalo de até 60 meses.');
 const category=b.categoria==='none'?'none':b.categoria?requiredId(b.categoria,'Categoria'):null;
 const subcategory=b.subcategoria==='none'?'none':b.subcategoria?requiredId(b.subcategoria,'Subcategoria'):null;
 const type=String(b.tipo||'all'),status=String(b.status||'all'),installment=String(b.parcelado||'all'),compare=String(b.comparacao||'previous'),scope=String(b.escopo||'all');
 if(!['all','1','2','3'].includes(type)||!['all','effective','planned'].includes(status)||!['all','yes','no'].includes(installment)||!['previous','year'].includes(compare)||!['all','active','dashboard'].includes(scope))throw Error('Filtro de relatório inválido.');
 if(account)exists(db,'Contas','ContaId',account);
 if(typeof category==='number')exists(db,'Categorias','CategoriaId',category);
 if(typeof subcategory==='number'){const sub=one(db,'SELECT CategoriaId FROM SubCategorias WHERE SubCategoriaId=?',subcategory);if(!sub||category==='none'||typeof category==='number'&&sub.CategoriaId!==category)throw Error('Subcategoria não pertence à categoria selecionada.');}
 const query=text(b.q,200),norm=(v:any)=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR').replace(/\s+/g,' ').trim(),needle=norm(query);
 const names=all(db,'SELECT ContaId,NomeConta,Cor,SaldoInicial,Ativo,MostrarNoDashBoard FROM Contas ORDER BY DisplayOrder,NomeConta');
 const accountMap=new Map(names.map(a=>[a.ContaId,a]));
 const eligible=(id:any)=>{const a=accountMap.get(id);return !!a&&(!account||id===account)&&(scope==='all'||!!a.Ativo&&(scope!=='dashboard'||!!a.MostrarNoDashBoard));};
 if(account&&!eligible(account))throw Error('A conta selecionada está fora do escopo escolhido.');
 const included=(l:any)=>eligible(l.ContaId)||l.TipoTransacao===3&&eligible(l.ContaDestinoId);
 const from=(l:any)=>ledgerPeriod(l,basis).slice(0,7);
 const allRows=transactions(db).filter(isOrigin).map(l=>({...l,period:from(l),amount:Math.abs(fromDb(l.Valor))}));
 const match=(l:any)=>included(l)&&
  (!category||l.TipoTransacao!==3&&(category==='none'?l.CategoriaId==null:l.CategoriaId===category))&&
  (!subcategory||l.TipoTransacao!==3&&(subcategory==='none'?l.SubCategoriaId==null:l.SubCategoriaId===subcategory))&&
  (type==='all'||String(l.TipoTransacao)===type)&&
  (status==='all'||(status==='effective')===!!l.Pago)&&
  (installment==='all'||(installment==='yes')===!!l.Parcelado)&&
  (!needle||norm(l.Descricao).includes(needle));
 const previousStart=shifted(start+'-01',compare==='year'?-12:-duration).slice(0,7),previousEnd=shifted(previousStart+'-01',duration-1).slice(0,7);
 const selected=allRows.filter(match),inRange=(l:any,a:string,z:string)=>l.period>=a&&l.period<=z;
 const rows=selected.filter(l=>inRange(l,start,end)).sort((a,b)=>b.period.localeCompare(a.period)||b.LancamentoId-a.LancamentoId),oldRows=selected.filter(l=>inRange(l,previousStart,previousEnd));
 function summary(list:any[]){let receitas=0,despesas=0,transferencias=0,receitasEfetivas=0,despesasEfetivas=0,transferCount=0,receitaCount=0,despesaCount=0,parceladas=0,recorrentes=0,transferEffective=0,largestIncome=0,largestExpense=0;
  for(const l of list){const n=l.amount;if(l.TipoTransacao===1){receitas+=n;receitaCount++;largestIncome=Math.max(largestIncome,n);if(l.Pago)receitasEfetivas+=n;}else if(l.TipoTransacao===2){despesas+=n;despesaCount++;largestExpense=Math.max(largestExpense,n);if(l.Pago)despesasEfetivas+=n;if(l.Parcelado)parceladas+=n;else if(l.Recorrente)recorrentes+=n;}else if(l.TipoTransacao===3){transferencias+=n;transferCount++;if(l.Pago)transferEffective+=n;}}
  return {receitas,despesas,resultado:receitas-despesas,transferencias,receitasEfetivas,despesasEfetivas,count:list.length,transferCount,receitaCount,despesaCount,parceladas,recorrentes,outrasDespesas:despesas-parceladas-recorrentes,transferEffective,largestIncome,largestExpense};}
 const sum=summary(rows),previous={start:previousStart,end:previousEnd,...summary(oldRows)};
 const rank=(a:any,b:any)=>b.despesas-a.despesas||b.receitas-a.receitas||String(a.name).localeCompare(String(b.name),'pt-BR');
 const withResult=(a:any)=>({...a,resultado:a.receitas-a.despesas});
 const group=(list:any[])=>{
  const cats=new Map<string,any>(),subs=new Map<string,any>();
  const add=(map:Map<string,any>,key:string,meta:any,l:any)=>{
   const x=map.get(key)||{...meta,receitas:0,despesas:0,count:0,receitaCount:0,despesaCount:0,largestIncome:0,largestExpense:0};
   if(l.TipoTransacao===1){x.receitas+=l.amount;x.receitaCount++;x.largestIncome=Math.max(x.largestIncome,l.amount);}else{x.despesas+=l.amount;x.despesaCount++;x.largestExpense=Math.max(x.largestExpense,l.amount);}x.count++;map.set(key,x);
  };
  for(const l of list){if(l.TipoTransacao===3)continue;const id=l.CategoriaId??null,subId=l.SubCategoriaId??null,name=l.Categoria||'Sem categoria';
   add(cats,String(id),{id,name,cat:'',color:l.CategoriaCor||'#64748b'},l);
   add(subs,id+':'+subId,{id:subId,categoryId:id,name:l.SubCategoria||(subId==null?'Sem subcategoria':'Subcategoria #'+subId),cat:name},l);
  }
  return {cats,subs};
 };
 const {cats,subs}=group(rows),prior=group(oldRows);
 const categories=[...cats.values()].map(withResult).sort(rank),subcategories=[...subs.values()].map(withResult).sort(rank);
 const children=new Map<any,any[]>();for(const sub of subcategories){const list=children.get(sub.categoryId)||[];list.push(sub);children.set(sub.categoryId,list);}
 const categoryTree=categories.map(c=>({...c,children:children.get(c.id)||[]}));
 const categoryComparison=[...new Set([...cats.keys(),...prior.cats.keys()])].map(key=>{const a=cats.get(key),p=prior.cats.get(key),meta=a||p;return {id:meta.id,name:meta.name,color:meta.color,receitas:a?.receitas||0,despesas:a?.despesas||0,previousIncome:p?.receitas||0,previousExpense:p?.despesas||0,expenseDelta:(a?.despesas||0)-(p?.despesas||0),incomeDelta:(a?.receitas||0)-(p?.receitas||0)};}).sort((a,b)=>Math.abs(b.expenseDelta)-Math.abs(a.expenseDelta)||Math.abs(b.incomeDelta)-Math.abs(a.incomeDelta)||a.name.localeCompare(b.name,'pt-BR'));
 const monthGroups=new Map<string,any[]>();for(const l of rows){const group=monthGroups.get(l.period)||[];group.push(l);monthGroups.set(l.period,group);}
 let cumulative=0;
 const monthly=Array.from({length:duration},(_,i)=>{const period=shifted(start+'-01',i).slice(0,7),s=summary(monthGroups.get(period)||[]);cumulative+=s.resultado;return {period,...s,cumulative};});
 const complete=!category&&!subcategory&&type==='all'&&status==='all'&&installment==='all'&&!needle;
 const acc=new Map(names.filter(a=>eligible(a.ContaId)).map(a=>[a.ContaId,{id:a.ContaId,name:a.NomeConta,color:a.Cor,active:!!a.Ativo,receitas:0,despesas:0,transfIn:0,transfOut:0,externalPayments:0,count:0,opening:fromDb(a.SaldoInicial),openingEffective:fromDb(a.SaldoInicial),netEffective:0}]));
 const netMove=(l:any,fn:(a:any,v:number)=>void)=>{const a=acc.get(l.ContaId),dest=acc.get(l.ContaDestinoId);if(a)fn(a,l.TipoTransacao===1?l.amount:-l.amount);if(l.TipoTransacao===3&&dest)fn(dest,l.amount);};
 if(complete)for(const l of allRows)if(l.period&&l.period<start)netMove(l,(a,v)=>{a.opening+=v;if(l.Pago)a.openingEffective+=v;});
 for(const l of rows){const a=acc.get(l.ContaId),dest=acc.get(l.ContaDestinoId);
  if(a){a.count++;if(l.TipoTransacao===1)a.receitas+=l.amount;else if(l.TipoTransacao===2)a.despesas+=l.amount;else a.transfOut+=l.amount;}
  if(l.TipoTransacao===3&&dest){dest.transfIn+=l.amount;if(dest!==a)dest.count++;}
  if(l.Pago)netMove(l,(a,v)=>a.netEffective+=v);
 }
 const externalToday=localDate();
 // Account balance adjustments belong to the card; not to cash income, expenses, categories or transfer routes.
 for(const p of cardExternalPayments(db)){
  const a=acc.get(p.cardId);if(!a)continue;
  const when=basis==='pagamento'?p.payment.slice(0,7):p.period,paid=p.payment<=externalToday;
  if(complete&&when<start){a.opening+=p.amount;if(paid)a.openingEffective+=p.amount;}
  if(when>=start&&when<=end&&type==='all'&&!category&&!subcategory&&installment==='all'&&(status==='all'||(status==='effective')===paid)&&(!needle||norm('Pagamento avulso '+p.notes).includes(needle))){a.externalPayments+=p.amount;if(paid)a.netEffective+=p.amount;}
 }
 const accounts=[...acc.values()].filter(a=>a.count||a.externalPayments||account===a.id||complete&&(a.opening||a.openingEffective)).map(a=>{const net=a.receitas-a.despesas+a.transfIn-a.transfOut+a.externalPayments;return {...a,net,opening:complete?a.opening:null,closing:complete?a.opening+net:null,openingEffective:complete?a.openingEffective:null,closingEffective:complete?a.openingEffective+a.netEffective:null};});
 const accountTotals=accounts.reduce((a,x)=>{for(const k of ['receitas','despesas','transfIn','transfOut','externalPayments','net','netEffective'])a[k]+=x[k];if(complete){for(const k of ['opening','closing','openingEffective','closingEffective'])a[k]+=x[k];}return a;},{receitas:0,despesas:0,transfIn:0,transfOut:0,externalPayments:0,net:0,netEffective:0,opening:complete?0:null,closing:complete?0:null,openingEffective:complete?0:null,closingEffective:complete?0:null} as any);
 const [ey,em]=end.split('-').map(Number),[sy,sm]=start.split('-').map(Number);const dayCount=Math.round((Date.UTC(ey,em,1)-Date.UTC(sy,sm-1,1))/86400000);
 const sortedTop=(type:number)=>rows.filter(l=>l.TipoTransacao===type).sort((a,b)=>b.amount-a.amount||b.LancamentoId-a.LancamentoId).slice(0,10);
 const descriptions=(type:number)=>{const m=new Map<string,any>();for(const l of rows)if(l.TipoTransacao===type){const name=String(l.Descricao||'Sem descrição').trim()||'Sem descrição',k=norm(name),x=m.get(k)||{name,value:0,count:0};x.value+=l.amount;x.count++;m.set(k,x);}return [...m.values()].sort((a,b)=>b.value-a.value||a.name.localeCompare(b.name,'pt-BR'));};
 const transferMap=new Map<string,any>();
 for(const l of rows)if(l.TipoTransacao===3){const k=l.ContaId+':'+(l.ContaDestinoId??'none'),x=transferMap.get(k)||{originId:l.ContaId,destinationId:l.ContaDestinoId??null,origin:l.NomeConta||'Sem origem',destination:l.Destino||'Sem destino identificado',value:0,count:0,effective:0};x.value+=l.amount;x.count++;if(l.Pago)x.effective+=l.amount;transferMap.set(k,x);}
 const transferRoutes=[...transferMap.values()].sort((a,b)=>b.value-a.value||a.origin.localeCompare(b.origin,'pt-BR'));
 const filters={inicio:start,fim:end,base:basis,conta:account,categoria:category,subcategoria:subcategory,tipo:type,status,parcelado:installment,comparacao:compare,escopo:scope,q:query};
 const categoryName=category==='none'?'Sem categoria':category?one(db,'SELECT Nome FROM Categorias WHERE CategoriaId=?',category)?.Nome:null;
 const subcategoryName=subcategory==='none'?'Sem subcategoria':subcategory?one(db,'SELECT Nome FROM SubCategorias WHERE SubCategoriaId=?',subcategory)?.Nome:null;
 const labels={account:account?accountMap.get(account)?.NomeConta:null,category:categoryName,subcategory:subcategoryName,scope:scope==='all'?'Todas as contas':scope==='active'?'Contas ativas':'Contas do painel'};
 return {start,end,basis,account,filters,labels,complete,summary:sum,previous,monthly,categories,subcategories,categoryTree,categoryComparison,accounts,accountTotals,analytics:{days:dayCount,months:duration,averageIncomeDay:Math.round(sum.receitas/dayCount),averageExpenseDay:Math.round(sum.despesas/dayCount),averageIncomeMonth:Math.round(sum.receitas/duration),averageExpenseMonth:Math.round(sum.despesas/duration),margin:sum.receitas?sum.resultado/sum.receitas*100:null,positiveMonths:monthly.filter(x=>x.resultado>0).length,negativeMonths:monthly.filter(x=>x.resultado<0).length,uncategorized:rows.filter(l=>l.TipoTransacao!==3&&l.CategoriaId==null).length,undated:allRows.filter(l=>match(l)&&!l.period).length,topIncome:sortedTop(1),topExpense:sortedTop(2),incomeDescriptions:descriptions(1),expenseDescriptions:descriptions(2),transferRoutes},rows};
}

// v0.4 — cards are ordinary accounts, selected by the account type or legacy names.
export function isCreditAccount(a:any){
 const normalize=(x:any)=>String(x||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const type=normalize(a.Tipo),name=normalize(a.NomeConta);
 if(/debito|alimentacao|refeicao|beneficio|pre.pago/.test(type))return false;
 if(/credito|cartao/.test(type))return true;
 return /\bvisa\b|\bmaster(?:card)?\b|cartao|credito/.test(name);
}
// Card invoices use the existing ledger. Configuration and reconciliations are
// stored separately; no invoice, closing or payment creates a second expense.
const cardConfigKey=(id:number)=>'cardCycle:'+id;
const cardClosingKey=(id:number,period:string)=>'cardClosing:'+id+':'+period;
const cardPurchaseKey=(id:number)=>'cardPurchase:'+id;
function cardRead(db:DB,key:string){const r=one(db,'SELECT Valor FROM McaWebConfiguracao WHERE Chave=?',key);try{return r?JSON.parse(r.Valor):null;}catch{return null;}}
function cardStore(db:DB,key:string,value:any){run(db,'INSERT INTO McaWebConfiguracao(Chave,Valor) VALUES (?,?) ON CONFLICT(Chave) DO UPDATE SET Valor=excluded.Valor',key,JSON.stringify(value));}
function cardAccount(db:DB,id:unknown,active=false){
 const a=one(db,'SELECT c.*,t.Tipo FROM Contas c LEFT JOIN TiposConta t ON t.TipoId=c.TipoContaId WHERE c.ContaId=?',requiredId(id,'Cartão'));
 if(!a||!isCreditAccount(a)||(active&&!a.Ativo))throw Error('Selecione um cartão de crédito válido e ativo.');
 return a;
}
export function cardCycle(db:DB,id:number){const c=cardRead(db,cardConfigKey(id));return c&&Number.isInteger(c.cutoff)&&c.cutoff>=1&&c.cutoff<=31&&Number.isInteger(c.due)&&c.due>=1&&c.due<=31?c:null;}
export function saveCardCycle(db:DB,id:number,b:any){
 cardAccount(db,id);const cutoff=Number(b.cutoff),due=Number(b.due);
 if(!Number.isInteger(cutoff)||!Number.isInteger(due)||cutoff<1||cutoff>31||due<1||due>31||cutoff===due)throw Error('Informe dias distintos de fechamento e vencimento, entre 1 e 31.');
 const c={cutoff,due};cardStore(db,cardConfigKey(id),c);return c;
}
export function cardCycleDates(c:any,period:string){
 period=month(period);
 if(!c)return {closing:null,due:null,start:null};
 const closeMonth=c.cutoff<c.due?period:shifted(period+'-01',-1).slice(0,7);
 const closing=cardCycleDay(closeMonth,c.cutoff),due=cardCycleDay(period,c.due);
 const previousClose=cardCycleDay(shifted(closeMonth+'-01',-1).slice(0,7),c.cutoff);
 return {closing,due,start:previousClose};
}
export function cardPurchasePeriod(c:any,purchase:string){
 if(!c)throw Error('Configure os dias do ciclo primeiro.');
 return cardCycleSuggestion(c,date(purchase)!).period;
}
const invoicePeriod=(l:any)=>rowInput(l).exibicao||rowInput(l).competencia;
export function createCardPurchase(db:DB,id:number,b:any){
 cardAccount(db,id,true);const c=cardCycle(db,id);
 if(!c)throw Error('Configure os dias de fechamento e vencimento antes de lançar pelo ciclo.');
 const bought=date(b.compra)!;if(bought>localDate())throw Error('Informe uma data de compra já ocorrida.');
 const first=b.fatura?month(b.fatura):cardPurchasePeriod(c,bought);
 const due=cardCycleDates(c,first).due!;
 if(due<bought)throw Error('O vencimento não pode anteceder a compra.');
 const payDate=(p:string)=>{if(cardRead(db,cardClosingKey(id,p)))throw Error('A fatura '+p+' já está fechada. Reabra ou escolha outra competência.');return cardCycleDates(c,p).due!;};
 const count=Number(b.parcelas??1),start=Number(b.parcelaInicial??1);
 if(start!==1)throw Error('Para compras pelo ciclo, inicie na primeira parcela. Use o lançamento normal para importar parcelas restantes.');
 const ids=createTransaction(db,{...b,tipo:2,conta:id,destino:null,competencia:first,exibicao:null,pagamento:due,parcelas:count,parcelaInicial:1},{
  payDate,onCreated:ids=>{for(const l of ids)cardStore(db,cardPurchaseKey(l),{card:id,date:bought});}
 });
 return {ids,first,due};
}
export function cardStatements(db:DB,b:any,today=localDate()){
 const start=month(b.period||today.slice(0,7)),count=Number(b.months??12),basis=String(b.base||'exibicao');
 if(!Number.isInteger(count)||count<1||count>36||!['competencia','exibicao'].includes(basis))throw new Error('Informe de 1 a 36 meses e uma base válida.');
 const end=shifted(start+'-01',count-1).slice(0,7);
 const accounts=all(db,'SELECT c.*,t.Tipo FROM Contas c LEFT JOIN TiposConta t ON t.TipoId=c.TipoContaId ORDER BY c.Ativo DESC,c.DisplayOrder,c.NomeConta').filter(isCreditAccount);
 const logical=transactions(db).filter(isOrigin),externalPayments=cardExternalPayments(db);
 const purchaseMeta=new Map(all(db,"SELECT Chave,Valor FROM McaWebConfiguracao WHERE Chave LIKE 'cardPurchase:%'").map(r=>{let v=null;try{v=JSON.parse(r.Valor);}catch{}return [r.Chave,v];}));
 const periodOf=(l:any)=>basis==='exibicao'?invoicePeriod(l):rowInput(l).competencia;
 const toCard=(a:any)=>{
  const id=a.ContaId,cycle=cardCycle(db,id);
  const movements:any[]=logical.filter(l=>l.ContaId===id||(l.TipoTransacao===3&&l.ContaDestinoId===id)).map(l=>{
   const valor=Math.abs(fromDb(l.Valor)),entrada=l.TipoTransacao===1||(l.TipoTransacao===3&&l.ContaDestinoId===id&&l.ContaId!==id);
   const originalPurchase=purchaseMeta.get(cardPurchaseKey(l.LancamentoId));
   return {id:l.LancamentoId,period:periodOf(l),competencia:rowInput(l).competencia,exibicao:rowInput(l).exibicao,valor,entrada,tipo:l.TipoTransacao,descricao:l.Descricao,categoria:l.Categoria,subcategoria:l.SubCategoria,contaOrigem:l.NomeConta,contaDestino:l.Destino,pagamento:l.DataPagamento?String(l.DataPagamento).slice(0,10):null,efetivado:effectivePaid(l,today),parcela:l.Parcelado?l.NumeroParcela:null,totalParcelas:l.TotalParcelas,compra:originalPurchase?.card===id&&l.TipoTransacao===2?originalPurchase.date:null,legacy:l.TipoTransacao===3&&!l.LancamentoVinculadoId};
  });
  for(const p of externalPayments.filter(p=>p.cardId===id))movements.push({id:-p.id,external:true,period:p.period,competencia:p.period,exibicao:null,valor:p.amount,entrada:true,tipo:4,descricao:'Pagamento avulso de fatura',categoria:null,subcategoria:null,contaOrigem:null,contaDestino:a.NomeConta,pagamento:p.payment,efetivado:p.payment<=today,parcela:null,totalParcelas:null,compra:null,legacy:false,observacao:p.notes});
  const isPayment=(l:any)=>l.entrada&&(l.tipo===3||l.external===true);
  const saldoInicial=fromDb(a.SaldoInicial);
  let openingProjected=saldoInicial,openingEffective=saldoInicial,openingInvoice=saldoInicial;
  // A purchase belongs to its invoice even if the card's payment date is future.
  // Payments from accounts or third parties reduce actual invoice debt only on their payment date.
  const invoiceDelta=(l:any)=>l.entrada?(isPayment(l)?(l.efetivado?l.valor:0):l.valor):-l.valor;
  for(const l of movements.filter(x=>x.period<start)){const sign=l.entrada?1:-1;openingProjected+=l.valor*sign;if(l.efetivado)openingEffective+=l.valor*sign;openingInvoice+=invoiceDelta(l);}
  let accumulatedProjected=openingProjected,accumulatedEffective=openingEffective,accumulatedInvoice=openingInvoice;
  const months=Array.from({length:count},(_,i)=>{
   const period=shifted(start+'-01',i).slice(0,7),items=movements.filter(x=>x.period===period).sort((a,b)=>String(a.pagamento||'').localeCompare(String(b.pagamento||''))||a.id-b.id);
   let despesas=0,parcelados=0,transferenciasSaida=0,creditosEfetivos=0,creditosProgramados=0,saidasEfetivas=0,saidasProgramadas=0,estornos=0,pagamentosEfetivos=0,pagamentosProgramados=0,externalPaid=0,externalScheduled=0;
   for(const l of items){
    if(l.entrada){
     if(l.efetivado)creditosEfetivos+=l.valor;else creditosProgramados+=l.valor;
     if(isPayment(l)){if(l.efetivado){pagamentosEfetivos+=l.valor;if(l.external)externalPaid+=l.valor;}else{pagamentosProgramados+=l.valor;if(l.external)externalScheduled+=l.valor;}}else estornos+=l.valor;
    }else {if(l.tipo===2){despesas+=l.valor;if(l.parcela!=null)parcelados+=l.valor;}else transferenciasSaida+=l.valor;if(l.efetivado)saidasEfetivas+=l.valor;else saidasProgramadas+=l.valor;}
   }
   const before=accumulatedProjected,priorInvoice=accumulatedInvoice;
   const invoiceGrossSigned=-priorInvoice+despesas+transferenciasSaida-estornos;
   accumulatedProjected+=creditosEfetivos+creditosProgramados-saidasEfetivas-saidasProgramadas;
   accumulatedEffective+=creditosEfetivos-saidasEfetivas;
   accumulatedInvoice=-invoiceGrossSigned+pagamentosEfetivos;
   // Ignore incoming invoice payments in content signature: settlements made afterwards do not change the closed purchase list.
   const contentHash=createHash('sha256').update(JSON.stringify(items.filter(l=>!isPayment(l)).map(l=>[l.id,l.tipo,l.valor,l.entrada,l.period]).sort((a,b)=>Number(a[0])-Number(b[0])))).digest('hex');
   const dates=cardCycleDates(cycle,period);
   const closure=basis==='exibicao'?cardRead(db,cardClosingKey(id,period)):null;
   const gross=Math.max(0,invoiceGrossSigned),remaining=Math.max(0,-accumulatedInvoice);
   // Scheduled card credits/refunds already count as statement lines. Scheduled settlements reduce the projected amount due.
   const projected=Math.max(0,-accumulatedProjected);
   const difference=closure?closure.reported-closure.systemTotal:null;
   const paidSnapshot=items.filter(l=>isPayment(l)&&l.efetivado).map(l=>[l.id,l.valor,l.pagamento]);
   const paidChanged=closure?.mode==='remaining'&&Array.isArray(closure.paidSnapshot)&&closure.paidSnapshot.some((p:any)=>!paidSnapshot.some(x=>JSON.stringify(x)===JSON.stringify(p)));
   const revised=!!closure&&(closure.contentHash!==contentHash||closure.systemSigned!==invoiceGrossSigned||paidChanged);
   const closeState=closure?(difference!==0||revised?'review':'closed'):dates.closing&&dates.closing<=today?'awaiting':'open';
   const due=closure?.due||dates.due;
   const paymentState=remaining===0?(accumulatedInvoice>0?'credit':gross||pagamentosEfetivos||despesas||transferenciasSaida?'paid':'none'):due&&due<today?'overdue':pagamentosEfetivos?'partial':'unpaid';
   const revision=createHash('sha256').update(JSON.stringify({id,period,basis,cycle,closure,priorInvoice,before,items,today})).digest('hex');
   return {period,despesas,parcelados,transferenciasSaida,creditosEfetivos,creditosProgramados,saidasEfetivas,saidasProgramadas,openingProjected:before,saldoProjetado:accumulatedProjected,saldoEfetivo:accumulatedEffective,items,
    invoice:{...dates,due,closing:closure?.closedOn||dates.closing,priorBalance:priorInvoice,total:gross,totalSigned:invoiceGrossSigned,refunds:estornos,paid:pagamentosEfetivos,scheduled:pagamentosProgramados,externalPaid,externalScheduled,remaining,projected,credit:Math.max(0,accumulatedInvoice),projectedCredit:Math.max(0,accumulatedProjected),closure,closeState,paymentState,difference,revised,revision,contentHash,paidSnapshot}};
  });
  const future=movements.filter(x=>x.period>start&&x.tipo===2&&!x.entrada);
  return {id,nome:a.NomeConta,tipo:a.Tipo,cor:a.Cor,ativo:!!a.Ativo,cycle,openingProjected,openingEffective,months,futureExpenses:future.reduce((n,l)=>n+l.valor,0),futureInstallments:future.filter(l=>l.parcela!=null).reduce((n,l)=>n+l.valor,0),futureBeyondRange:future.filter(l=>l.period>end).reduce((n,l)=>n+l.valor,0),legacyCount:movements.filter(l=>l.legacy).length};
 };
 return {start,end,basis,today,accounts:accounts.map(toCard)};
}
function invoiceMonth(db:DB,id:number,period:string){const p=month(period);const row=cardStatements(db,{period:p,months:1,base:'exibicao'}).accounts.find(a=>a.id===id);if(!row)throw Error('Cartão não encontrado.');return row.months[0];}
function verifyInvoiceRevision(m:any,b:any){if(typeof b.revision!=='string'||b.revision!==m.invoice.revision)throw Error('A fatura mudou desde que foi aberta. Atualize a tela e revise os valores.');}
export function closeCardInvoice(db:DB,id:number,b:any){
 return atomic(db,()=>{
  cardAccount(db,id);const period=month(b.period),m=invoiceMonth(db,id,period),v=m.invoice;
  verifyInvoiceRevision(m,b);
  if(v.closure)throw Error('A fatura já está fechada. Reabra para corrigir o fechamento.');
  const closedOn=date(b.closedOn)!,due=date(b.due)!;
  if(closedOn>localDate()||due<closedOn)throw Error('Informe fechamento já ocorrido e vencimento igual ou posterior ao fechamento.');
  const reported=moneyCents(b.reported),mode=b.mode??'total';if(!['total','remaining'].includes(mode))throw Error('Selecione a base do valor da operadora.');
  const systemTotal=mode==='remaining'?v.remaining:v.total;
  const recorded={closedOn,due,reported,mode,systemTotal,systemSigned:v.totalSigned,contentHash:v.contentHash,paidSnapshot:v.paidSnapshot,recordedAt:localTimestamp()};
  let aligned=0;
  if(b.alignDue===true){
   for(const l of m.items.filter(x=>x.tipo===2&&!x.entrada&&!x.efetivado&&x.pagamento!==due)){
    run(db,'UPDATE Lancamentos SET DataPagamento=?,Pago=?,DataModificacao=? WHERE LancamentoId=?',due,due<=localDate()?1:0,iso(),l.id);aligned++;
   }
  }
  cardStore(db,cardClosingKey(id,period),{...recorded,aligned});
  return {period,...recorded,aligned,difference:reported-systemTotal};
 });
}
export function reopenCardInvoice(db:DB,id:number,b:any){
 return atomic(db,()=>{cardAccount(db,id);const period=month(b.period),m=invoiceMonth(db,id,period);verifyInvoiceRevision(m,b);if(!m.invoice.closure)throw Error('Fatura não está fechada.');run(db,'DELETE FROM McaWebConfiguracao WHERE Chave=?',cardClosingKey(id,period));return {ok:true};});
}
export function registerCardPayment(db:DB,id:number,b:any){
 return atomic(db,()=>{
  const card=cardAccount(db,id,true),period=month(b.period),m=invoiceMonth(db,id,period);verifyInvoiceRevision(m,b);
  const mode=b.mode??'account';if(!['account','external'].includes(mode))throw Error('Origem do pagamento inválida.');
  const amount=moneyCents(b.valor),pay=date(b.pagamento)!,notes=text(b.observacao,1000);
  if(!amount)throw Error('Informe valor maior que zero.');
  if(amount>m.invoice.projected&&b.allowCredit!==true)throw Error('O valor supera o saldo após pagamentos já programados. Confirme o crédito/adiantamento excedente ou revise os pagamentos.');
  if(mode==='external'){
   if(b.conta||b.categoria||b.subcategoria)throw Error('Um pagamento avulso não possui conta de origem nem categoria de transferência.');
   const externalId=Number(run(db,'INSERT INTO McaCardExternalPayments(ContaId,Competencia,ValorCentavos,DataPagamento,Observacao,CriadoEm) VALUES (?,?,?,?,?,?)',id,period,amount,pay,notes,iso()).lastInsertRowid);
   return {ids:[],externalId,period,amount};
  }
  const source=one(db,'SELECT c.*,t.Tipo FROM Contas c LEFT JOIN TiposConta t ON t.TipoId=c.TipoContaId WHERE c.ContaId=?',requiredId(b.conta,'Conta de origem'));
  if(!source||!source.Ativo||source.ContaId===id||isCreditAccount(source))throw Error('Selecione uma conta de origem ativa que não seja outro cartão.');
  const v=validateTransaction(db,{tipo:3,conta:source.ContaId,destino:id,categoria:b.categoria,subcategoria:b.subcategoria,valor:decimal(amount),descricao:'Pagamento de fatura '+period+' — '+card.NomeConta,competencia:period,exibicao:null,pagamento:pay,observacao:notes});
  return {ids:createPair(db,v),period,amount};
 });
}
// Negative movement identifiers belong only to the statement's external payment
// records; never pass them to a general transaction endpoint.
function externalCardPayment(db:DB,id:number,period:string,movement:unknown){
 const paymentId=requiredId(-Number(movement),'Pagamento avulso');
 const p=one(db,'SELECT * FROM McaCardExternalPayments WHERE Id=? AND ContaId=? AND Competencia=? AND CanceladoEm IS NULL',paymentId,id,period);
 if(!p)throw Error('Pagamento avulso não encontrado nesta fatura.');
 return p;
}
export function editCardExternalPayment(db:DB,id:number,b:any){
 return atomic(db,()=>{
  cardAccount(db,id);const period=month(b.period),m=invoiceMonth(db,id,period);verifyInvoiceRevision(m,b);
  const p=externalCardPayment(db,id,period,b.lancamento),amount=moneyCents(b.valor),pay=date(b.pagamento)!,notes=text(b.observacao,1000);
  if(!amount)throw Error('Informe valor maior que zero.');
  if(amount>p.ValorCentavos+m.invoice.projected&&b.allowCredit!==true)throw Error('O valor supera o saldo após pagamentos já programados. Confirme o crédito excedente.');
  run(db,'UPDATE McaCardExternalPayments SET ValorCentavos=?,DataPagamento=?,Observacao=?,AlteradoEm=? WHERE Id=?',amount,pay,notes,iso(),p.Id);
  return {externalId:p.Id,period,amount};
 });
}
export function cancelCardExternalPayment(db:DB,id:number,b:any){
 return atomic(db,()=>{
  cardAccount(db,id);const period=month(b.period),m=invoiceMonth(db,id,period);verifyInvoiceRevision(m,b);
  if(b.confirmation!=='CANCELAR')throw Error('Confirme o cancelamento do pagamento avulso.');
  const p=externalCardPayment(db,id,period,b.lancamento);
  run(db,'UPDATE McaCardExternalPayments SET CanceladoEm=?,AlteradoEm=? WHERE Id=?',iso(),iso(),p.Id);
  return {externalId:p.Id,period,cancelled:true};
 });
}
// Reassign an existing transfer to the intended invoice; keep the actual cash date and both legs.
export function moveCardPayment(db:DB,id:number,b:any){
 return atomic(db,()=>{
  cardAccount(db,id);const source=month(b.period),target=month(b.target);
  if(source===target)throw Error('Escolha outra fatura.');
  const m=invoiceMonth(db,id,source);verifyInvoiceRevision(m,b);
  if(Number(b.lancamento)<0){const p=externalCardPayment(db,id,source,b.lancamento);run(db,'UPDATE McaCardExternalPayments SET Competencia=?,AlteradoEm=? WHERE Id=?',target,iso(),p.Id);return {ids:[],externalId:p.Id,period:target};}

  const rows=strictPair(db,requiredId(b.lancamento,'Pagamento')),l=rows.find(isOrigin);
  if(rows.length!==2||!l||l.TipoTransacao!==3||l.ContaDestinoId!==id||l.ContaId===id||invoicePeriod(l)!==source)throw Error('Selecione uma transferência recebida e vinculada desta fatura.');
  const ids=new Set<number>(rows.map(x=>x.LancamentoId));for(const r of rows)hasReference(db,r,ids);
  const [y,n]=target.split('-').map(Number),stamp=iso();
  for(const r of rows)run(db,'UPDATE Lancamentos SET Ano=?,Mes=?,DataCompetencia=?,AnoExibicao=NULL,MesExibicao=NULL,DataModificacao=? WHERE LancamentoId=?',y,n,target+'-01',stamp,r.LancamentoId);
  return {ids:[...ids],period:target};
 });
}
export function changeCardPaymentDate(db:DB,id:number,b:any){
 return atomic(db,()=>{
  cardAccount(db,id);const period=month(b.period),m=invoiceMonth(db,id,period);verifyInvoiceRevision(m,b);
  if(Number(b.lancamento)<0){const p=externalCardPayment(db,id,period,b.lancamento),pay=date(b.pagamento)!;run(db,'UPDATE McaCardExternalPayments SET DataPagamento=?,AlteradoEm=? WHERE Id=?',pay,iso(),p.Id);return {ids:[],externalId:p.Id,period,pagamento:pay};}
  const rows=strictPair(db,requiredId(b.lancamento,'Pagamento')),l=rows.find(isOrigin);
  if(rows.length!==2||!l||l.TipoTransacao!==3||l.ContaDestinoId!==id||l.ContaId===id||invoicePeriod(l)!==period)throw Error('Selecione uma transferência recebida e vinculada desta fatura.');
  const pay=date(b.pagamento)!,stamp=iso();
  for(const r of rows)run(db,'UPDATE Lancamentos SET DataPagamento=?,Pago=?,DataModificacao=? WHERE LancamentoId=?',pay,pay<=localDate()?1:0,stamp,r.LancamentoId);
  return {ids:rows.map(x=>x.LancamentoId),period,pagamento:pay};
 });
}
function cardAdvancePlan(db:DB,id:number,b:any){
 cardAccount(db,id,true);const target=month(b.target),payment=date(b.pagamento)!;
 const m=invoiceMonth(db,id,target);
 if(m.invoice.closure)throw Error('A fatura de destino está fechada. Reabra antes de antecipar parcelas.');
 if(!Array.isArray(b.ids)||!b.ids.length||b.ids.length>360)throw Error('Selecione de 1 a 360 parcelas futuras.');
 const rows=selectedRows(db,b.ids).sort((a,b)=>invoicePeriod(a).localeCompare(invoicePeriod(b))||a.LancamentoId-b.LancamentoId);
 if(rows.some(l=>l.TipoTransacao!==2||l.ContaId!==id||!l.Parcelado||invoicePeriod(l)<=target||effectivePaid(l)||l.Recorrente))throw Error('Selecione somente parcelas futuras, não efetivadas, do mesmo cartão.');
 const sources=[...new Set(rows.map(invoicePeriod))];
 const allMoves=transactions(db).filter(isOrigin);
 for(const period of sources){
  if(cardRead(db,cardClosingKey(id,period)))throw Error('Há parcela em fatura de origem fechada. Reabra antes de antecipar.');
  if(allMoves.some(l=>l.TipoTransacao===3&&l.ContaDestinoId===id&&l.ContaId!==id&&invoicePeriod(l)===period)||one(db,'SELECT 1 FROM McaCardExternalPayments WHERE ContaId=? AND Competencia=? AND CanceladoEm IS NULL',id,period))throw Error('Uma fatura de origem já tem pagamento registrado. Revise/altere a competência desse pagamento antes de antecipar a parcela.');
 }
 const beforeTotal=rows.reduce((n,l)=>n+Math.abs(fromDb(l.Valor)),0);
 if(!Number.isSafeInteger(beforeTotal)||beforeTotal<rows.length)throw Error('Valores originais das parcelas inválidos.');
 let parts:{i:number,amount:number,remainder:bigint}[],afterTotal:number;
 if(b.values!==undefined){
  if(b.total!=null&&b.total!=='')throw Error('Escolha valores individuais ou um total, não os dois.');
  if(!Array.isArray(b.values)||b.values.length!==rows.length)throw Error('Informe um valor para cada parcela selecionada.');
  const byId=new Map<number,number>();
  for(const p of b.values){const key=requiredId(p?.id,'Parcela');if(byId.has(key))throw Error('Parcela repetida na lista de valores.');const amount=moneyCents(p.valor);if(!amount)throw Error('Cada parcela precisa valer pelo menos um centavo.');byId.set(key,amount);}
  if(rows.some(l=>!byId.has(l.LancamentoId)))throw Error('Os valores informados não correspondem às parcelas selecionadas.');
  parts=rows.map((l,i)=>({i,amount:byId.get(l.LancamentoId)!,remainder:0n}));
  afterTotal=parts.reduce((n,p)=>n+p.amount,0);
  if(!Number.isSafeInteger(afterTotal))throw Error('Total fora do limite.');
 }else{
  afterTotal=b.total==null||b.total===''?beforeTotal:moneyCents(b.total);
  if(afterTotal<rows.length||afterTotal>beforeTotal)throw Error('O total antecipado deve ser positivo e não superar o valor original.');
  // Preserve proportional values for differently priced purchases. Distribute cent remainders deterministically.
  const denominator=BigInt(beforeTotal);
  parts=rows.map((l,i)=>{const exact=BigInt(Math.abs(fromDb(l.Valor)))*BigInt(afterTotal);return {i,amount:Number(exact/denominator),remainder:exact%denominator};});
  let rest=afterTotal-parts.reduce((n,p)=>n+p.amount,0);
  for(const p of [...parts].sort((a,b)=>a.remainder===b.remainder?a.i-b.i:a.remainder>b.remainder?-1:1))if(rest>0){p.amount++;rest--;}
  if(parts.some(p=>p.amount<1))throw Error('O desconto deixaria uma parcela abaixo de um centavo.');
 }
 const changes:any[]=[],items:any[]=[];
 for(let i=0;i<rows.length;i++){
  const patch:any={competencia:target,exibicao:null,pagamento:payment};
  if(parts[i].amount!==Math.abs(fromDb(rows[i].Valor)))patch.valor=decimal(parts[i].amount);
  const plan=bulkPlan(db,{ids:[rows[i].LancamentoId],patch});changes.push(...plan.changes);items.push(...plan.preview.items);
 }
 const fingerprint=createHash('sha256').update(JSON.stringify({id,target,payment,rows,changes,items,revision:m.invoice.revision,sources,today:localDate()})).digest('hex');
 return {changes,preview:{fingerprint,target,payment,beforeTotal,afterTotal,discount:beforeTotal-afterTotal,items,count:rows.length}};
}
export function cardAdvancePreview(db:DB,id:number,b:any){return cardAdvancePlan(db,id,b).preview;}
export function cardAdvanceApply(db:DB,id:number,b:any){return atomic(db,()=>{const p=cardAdvancePlan(db,id,b);if(p.preview.fingerprint!==b.fingerprint)throw Error('A seleção ou fatura mudou. Gere nova prévia.');const stamp=iso();for(const c of p.changes){const keys=Object.keys(c.values);run(db,'UPDATE Lancamentos SET '+keys.map(k=>k+'=?').join(',')+',DataModificacao=? WHERE LancamentoId=?',...keys.map(k=>c.values[k]),stamp,c.id);}return p.preview;});}

// v0.5: catalogue maintenance. Every affected reference is previewed and moved
// atomically before any obsolete category/subcategory row can be removed.
const classificationTables=['Lancamentos','CategoriasAutomaticas','Recorrentes','OrcamentoCategorias'];
const catRefTables=[...classificationTables,'SubCategorias'];
const subRefTables=[...classificationTables,'ObraLancamentosAvulsos'];
function assertKnownClassificationRefs(db:DB){
 // A new/unrecognized legacy integration must never be silently cascaded.
 for(const {name} of all(db,"SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")){
  const literal=String(name).replaceAll('"','""');
  const fields=all(db,'PRAGMA table_info("'+literal+'")').map(x=>x.name);
  for(const [table,field,known] of [['Categorias','CategoriaId',['Categorias',...catRefTables]],['SubCategorias','SubCategoriaId',['SubCategorias',...subRefTables]]] as any[]){
   if(fields.includes(field)&&!known.includes(name))throw new Error('Existe integração não reconhecida de '+table+'. Nenhuma alteração foi realizada.');
   for(const fk of all(db,'PRAGMA foreign_key_list("'+literal+'")'))if(fk.table===table&&!(name===imageTable&&fk.from===(table==='Categorias'?'CategoriaRef':'SubcategoriaRef')&&fk.to===field&&fk.on_delete==='CASCADE')&&(!known.includes(name)||fk.from!==field))throw new Error('Existe vínculo não reconhecido de '+table+'. Operação bloqueada.');
  }
 }
}
function classPlan(db:DB,b:any){
 assertKnownClassificationRefs(db);
 const kind=String(b.kind),target=requiredId(b.target,'Destino');
 if(!['category','subcategory','move'].includes(kind)||!Array.isArray(b.sources)||b.sources.length<1||b.sources.length>500)throw new Error('Selecione as origens e o destino.');
 const sources=[...new Set<number>(b.sources.map((id:any)=>requiredId(id,'Origem')))].sort((a,b)=>a-b);
 if(kind!=='move'&&sources.includes(target))throw new Error('O destino não pode ser uma das origens.');
 if(kind==='move'&&sources.length!==1)throw new Error('Selecione uma subcategoria para mover.');
 const isCat=kind==='category',table=isCat?'Categorias':'SubCategorias',key=isCat?'CategoriaId':'SubCategoriaId',marks=sources.map(()=>'?').join(',');
 const origins=all(db,'SELECT * FROM '+table+' WHERE '+key+' IN ('+marks+') ORDER BY '+key,...sources);
 if(origins.length!==sources.length)throw new Error('Uma das origens não existe mais. Atualize a lista.');
 const destination=kind==='move'?one(db,'SELECT * FROM Categorias WHERE CategoriaId=?',target):one(db,'SELECT * FROM '+table+' WHERE '+key+'=?',target);
 if(!destination)throw new Error('O destino não existe mais.');
 if(kind==='move'&&origins[0].CategoriaId===target)throw new Error('Selecione outra categoria de destino.');
 if(kind==='subcategory'&&origins.some(o=>o.CategoriaId!==destination.CategoriaId))throw new Error('Mescle apenas subcategorias da mesma categoria. Para outra categoria, mova primeiro.');
 const name=kind==='move'?origins[0].Nome:text(b.nome||destination.Nome,100,true);
 const targetCategory=isCat||kind==='move'?target:destination.CategoriaId;
 const candidates=isCat?all(db,'SELECT * FROM Categorias'):all(db,'SELECT * FROM SubCategorias WHERE CategoriaId=?',targetCategory);
 if(kind!=='move'&&candidates.some(r=>r[key]!==target&&!sources.includes(r[key])&&String(r.Nome).trim().toLocaleLowerCase('pt-BR')===name.toLocaleLowerCase('pt-BR')))throw new Error('Já existe outro cadastro com esse nome no destino.');
 const subs=isCat?all(db,'SELECT * FROM SubCategorias WHERE CategoriaId IN ('+marks+') ORDER BY SubCategoriaId',...sources):origins;
 const subIds=subs.map(r=>r.SubCategoriaId);
 const subMarks=subIds.map(()=>'?').join(',');
 const catIds=isCat?sources:[...new Set<number>(origins.map(x=>x.CategoriaId))];
 const affected:{table:string,rows:any[]}[]=[];
 for(const t of classificationTables){
  if(!tableExists(db,t))continue;
  const records=isCat?all(db,'SELECT * FROM '+t+' WHERE CategoriaId IN ('+marks+')'+(subIds.length?' OR SubCategoriaId IN ('+subMarks+')':'')+' ORDER BY rowid',...sources,...subIds):all(db,'SELECT * FROM '+t+' WHERE SubCategoriaId IN ('+marks+') ORDER BY rowid',...sources);
  // Refuse inconsistencies in relevant rows instead of reclassifying ambiguous legacy data.
  for(const row of records)if(row.SubCategoriaId!=null){
   const parent=one(db,'SELECT CategoriaId FROM SubCategorias WHERE SubCategoriaId=?',row.SubCategoriaId);
   if(!parent||parent.CategoriaId!==row.CategoriaId)throw new Error('Há vínculos antigos inconsistentes entre categoria e subcategoria. Corrija-os antes de reorganizar.');
  }
  affected.push({table:t,rows:records});
 }
 if(!isCat&&kind==='subcategory'&&tableExists(db,'ObraLancamentosAvulsos'))affected.push({table:'ObraLancamentosAvulsos',rows:all(db,'SELECT * FROM ObraLancamentosAvulsos WHERE SubCategoriaId IN ('+marks+') ORDER BY rowid',...sources)});
 // Budget links are intentionally retargeted; broad links will apply to the combined category.
 const duplicateNames=isCat?subs.filter(s=>[...all(db,'SELECT Nome FROM SubCategorias WHERE CategoriaId=?',target),...subs.filter(x=>x.SubCategoriaId!==s.SubCategoriaId)].some(x=>String(x.Nome).trim().toLocaleLowerCase('pt-BR')===String(s.Nome).trim().toLocaleLowerCase('pt-BR'))).length:0;
 const counts=Object.fromEntries(affected.map(x=>[x.table,x.rows.length]));
 // A budget selecting the entire source/target category changes scope even if its
 // link row is not directly modified, so surface those changes in the preview.
 const broadIds=kind==='subcategory'?[]:[...new Set<number>([...catIds,targetCategory])];
 const broadLinks=broadIds.length&&tableExists(db,'OrcamentoCategorias')?all(db,'SELECT * FROM OrcamentoCategorias WHERE SubCategoriaId IS NULL AND CategoriaId IN ('+broadIds.map(()=>'?').join(',')+') ORDER BY OrcamentoCategoriaId',...broadIds):[];
 const directBudgetLinks=affected.find(x=>x.table==='OrcamentoCategorias')?.rows||[];
 const budgetsAffected=new Set([...broadLinks,...directBudgetLinks].map(x=>x.OrcamentoId)).size;
 const householdChanges=kind==='subcategory'?householdMergePlan(db,sources,target):[];
 const imageMeta=catalogImageMeta(db),imageKind=isCat?'categories':'subcategories';
 const sourceImages=kind==='move'?[]:sources.map(id=>imageMeta[imageKind][String(id)]||null);
 const destinationImage=kind==='move'?null:imageMeta[imageKind][String(target)]||null;
 const imagesDiscarded=sourceImages.filter(Boolean).length;
 const fingerprint=createHash('sha256').update(JSON.stringify({kind,origins,destination,name,subs,catIds,affected,broadLinks,householdChanges,sourceImages,destinationImage})).digest('hex');
 return {kind,target,sources,marks,table,key,name,targetCategory,fingerprint,householdChanges,preview:{kind,fingerprint,imagesDiscarded,householdRulesAffected:householdChanges.length,origins:origins.map(x=>({id:x[key],nome:x.Nome})),destination:destination.Nome,nome:name,counts,subcategoriesMoved:isCat?subs.length:kind==='move'?1:0,duplicateNames,budgetsAffected}};
}
export function classificationPreview(db:DB,b:any){return classPlan(db,b).preview;}
export function classificationApply(db:DB,b:any){
 return atomic(db,()=>{
  const p=classPlan(db,b);
  if(p.fingerprint!==b.fingerprint)throw new Error('Os registros mudaram. Gere outra prévia antes de confirmar.');
  return applyClassificationPlan(db,p);
 });
}
function applyClassificationPlan(db:DB,p:ReturnType<typeof classPlan>){
  if(p.kind==='category'){
   for(const t of classificationTables)if(tableExists(db,t))run(db,'UPDATE '+t+' SET CategoriaId=? WHERE CategoriaId IN ('+p.marks+')',p.target,...p.sources);
   run(db,'UPDATE SubCategorias SET CategoriaId=? WHERE CategoriaId IN ('+p.marks+')',p.target,...p.sources);
   for(const t of catRefTables)if(tableExists(db,t)&&one(db,'SELECT count(*) n FROM '+t+' WHERE CategoriaId IN ('+p.marks+')',...p.sources).n)throw new Error('Ainda restam referências às categorias antigas.');
   run(db,'DELETE FROM Categorias WHERE CategoriaId IN ('+p.marks+')',...p.sources);
   run(db,'UPDATE Categorias SET Nome=? WHERE CategoriaId=?',p.name,p.target);
  }else if(p.kind==='move'){
   for(const t of classificationTables)if(tableExists(db,t))run(db,'UPDATE '+t+' SET CategoriaId=? WHERE SubCategoriaId=?',p.target,p.sources[0]);
   run(db,'UPDATE SubCategorias SET CategoriaId=? WHERE SubCategoriaId=?',p.target,p.sources[0]);
  }else{
   for(const t of classificationTables)if(tableExists(db,t))run(db,'UPDATE '+t+' SET SubCategoriaId=?,CategoriaId=? WHERE SubCategoriaId IN ('+p.marks+')',p.target,p.targetCategory,...p.sources);
   if(tableExists(db,'ObraLancamentosAvulsos'))run(db,'UPDATE ObraLancamentosAvulsos SET SubCategoriaId=? WHERE SubCategoriaId IN ('+p.marks+')',p.target,...p.sources);
   for(const t of subRefTables)if(tableExists(db,t)&&one(db,'SELECT count(*) n FROM '+t+' WHERE SubCategoriaId IN ('+p.marks+')',...p.sources).n)throw new Error('Ainda restam referências às subcategorias antigas.');
   run(db,'DELETE FROM SubCategorias WHERE SubCategoriaId IN ('+p.marks+')',...p.sources);
   run(db,'UPDATE SubCategorias SET Nome=? WHERE SubCategoriaId=?',p.name,p.target);
  }
  applyHouseholdMerge(db,p.householdChanges);
  // Remove only exact duplicate budget links in the affected target category.
  if(tableExists(db,'OrcamentoCategorias'))run(db,'DELETE FROM OrcamentoCategorias WHERE CategoriaId=? AND OrcamentoCategoriaId NOT IN (SELECT MIN(OrcamentoCategoriaId) FROM OrcamentoCategorias WHERE CategoriaId=? GROUP BY OrcamentoId,CategoriaId,SubCategoriaId)',p.targetCategory,p.targetCategory);
  if(all(db,'PRAGMA foreign_key_check').length)throw new Error('A verificação de integridade falhou; operação revertida.');
  return p.preview;
}

export function saveAccountType(db:DB,b:any,id?:number){
 const name=text(b.nome,100,true);
 if(all(db,'SELECT TipoId,Tipo FROM TiposConta').some(r=>r.TipoId!==id&&String(r.Tipo).trim().toLocaleLowerCase('pt-BR')===name.toLocaleLowerCase('pt-BR')))throw new Error('Já existe um tipo com este nome.');
 if(id){exists(db,'TiposConta','TipoId',id);if(all(db,'SELECT c.NomeConta FROM Contas c WHERE c.TipoContaId=? AND EXISTS(SELECT 1 FROM McaCardExternalPayments p WHERE p.ContaId=c.ContaId)',id).some(a=>!isCreditAccount({...a,Tipo:name})))throw Error('Este tipo possui cartões com histórico de pagamentos avulsos. Preserve a classificação como cartão de crédito.');run(db,'UPDATE TiposConta SET Tipo=? WHERE TipoId=?',name,id);return id;}
 return Number(run(db,'INSERT INTO TiposConta(Tipo) VALUES (?)',name).lastInsertRowid);
}
export function reorderAccounts(db:DB,ids:any){
 if(!Array.isArray(ids))throw new Error('Ordem inválida.');
 return atomic(db,()=>{
  const allIds=all(db,'SELECT ContaId FROM Contas ORDER BY ContaId').map(r=>r.ContaId),order=ids.map((id:any)=>requiredId(id,'Conta'));
  if(order.length!==allIds.length||new Set(order).size!==allIds.length||order.some(id=>!allIds.includes(id)))throw new Error('O cadastro de contas mudou. Atualize a lista.');
  for(const [i,id] of order.entries())run(db,'UPDATE Contas SET DisplayOrder=? WHERE ContaId=?',i,id);
  return order.length;
 });
}
