import {DatabaseSync,backup} from 'node:sqlite';
import {createHash,randomUUID} from 'node:crypto';
import {createReadStream,createWriteStream,chmodSync,existsSync,lstatSync,mkdirSync,readdirSync,realpathSync,rmSync,statSync} from 'node:fs';
import {join,dirname,resolve,basename} from 'node:path';
import {pipeline} from 'node:stream/promises';
import {Transform} from 'node:stream';
import {type DB,all,one,openDb,tableExists} from './db.ts';
import {clock,readLocal,writeLocal} from './local-config.ts';

type Kind='manual'|'automatic'|'pre-restore'|'pre-change'|'imported';
type Mode='real'|'demo'|'unknown';
type Meta={name:string,kind:Kind,mode:Mode,created:string,size:number,sha256:string};
const maxImport=256*1024*1024;
const safeName=(v:any)=>typeof v==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,160}\.db$/.test(v)&&!v.includes('..');
export async function shaFile(path:string){const h=createHash('sha256');for await(const chunk of createReadStream(path))h.update(chunk);return h.digest('hex');}
function checkHeader(db:DB){
 db.exec('PRAGMA trusted_schema=OFF; PRAGMA query_only=ON');
 if(all(db,'PRAGMA integrity_check').some(x=>Object.values(x)[0]!=='ok'))throw Error('O arquivo não passou na verificação de integridade SQLite.');
 const required:Record<string,string[]>={
  Contas:['ContaId','NomeConta','TipoContaId','SaldoInicial'],TiposConta:['TipoId','Tipo'],Categorias:['CategoriaId','Nome'],SubCategorias:['SubCategoriaId','CategoriaId','Nome'],
  Lancamentos:['LancamentoId','ContaId','CategoriaId','SubCategoriaId','Descricao','Valor','Ano','Mes','TipoTransacao','DataPagamento','DataLancamento','DataCompetencia','AnoExibicao','MesExibicao','GrupoParcelamentoId','LancamentoVinculadoId'],
  CategoriasAutomaticas:['CategoriaAutomaticaId','Descricao','CategoriaId'],Recorrentes:['RecorrenteId']
 };
 for(const [table,fields] of Object.entries(required)){
  if(!tableExists(db,table))throw Error('Arquivo não reconhecido como banco MCA Finance: '+table);
  const names=new Set(all(db,'PRAGMA table_info("'+table+'")').map(x=>x.name));if(fields.some(x=>!names.has(x)))throw Error('Banco incompatível: colunas necessárias ausentes em '+table+'.');
 }
 if(all(db,'PRAGMA foreign_key_check').length)throw Error('O banco possui referências inconsistentes e não pode ser restaurado automaticamente.');
 const info=one(db,"SELECT COUNT(*) count, MIN(printf('%04d-%02d',Ano,Mes)) first,MAX(printf('%04d-%02d',Ano,Mes)) last FROM Lancamentos");
 return {transactions:info.count,first:info.first,last:info.last,accounts:one(db,'SELECT COUNT(*) n FROM Contas').n,categories:one(db,'SELECT COUNT(*) n FROM Categorias').n};
}
function readonlyCheck(path:string){let db:DB|undefined;try{db=new DatabaseSync(path,{readOnly:true});return checkHeader(db);}catch(e:any){if(e?.code?.startsWith('ERR_SQLITE'))throw Error('Arquivo SQLite inválido ou incompatível.');throw e;}finally{db?.close();}}
function cleanup(path:string){for(const p of [path,path+'-wal',path+'-shm'])rmSync(p,{force:true});}
const defaultPolicy=()=>({enabled:false,time:'02:00',retentionDays:30,lastDay:null as string|null,lastBackup:null as string|null});
export class BackupManager{
 readonly folder:string;readonly policyFile:string;readonly mode:Mode;
 private busy=false;private lastAttempt=0;
 constructor(data:string,demo:boolean){
  this.mode=demo?'demo':'real';this.folder=join(data,'backups',...(demo?['demo']:[]));this.policyFile=join(data,demo?'backup-policy-demo.json':'backup-policy.json');mkdirSync(this.folder,{recursive:true,mode:0o700});
 }
 path(name:any){
  if(!safeName(name))throw Error('Nome de backup inválido.');
  const p=join(this.folder,name);
  if(!existsSync(p)||!lstatSync(p).isFile()||lstatSync(p).isSymbolicLink()||dirname(realpathSync(p))!==realpathSync(this.folder))throw Error('Backup não encontrado.');
  return p;
 }
 meta(name:string):Meta|null{
  const p=this.path(name),side=p+'.json';
  if(!existsSync(side)||!lstatSync(side).isFile()||lstatSync(side).isSymbolicLink())return null;
  try{const x=readLocal<any>(side,null);if(x?.name===name&&['real','demo','unknown'].includes(x.mode)&&['manual','automatic','pre-restore','pre-change','imported'].includes(x.kind)&&/^[a-f0-9]{64}$/.test(x.sha256))return x;}catch{}
  return null;
 }
 policy(){return readLocal(this.policyFile,defaultPolicy());}
 savePolicy(b:any){
  if(typeof b.enabled!=='boolean'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(String(b.time)))throw Error('Informe um horário válido.');
  const retentionDays=Number(b.retentionDays);if(!Number.isInteger(retentionDays)||retentionDays<1||retentionDays>365)throw Error('Retenção entre 1 e 365 dias.');
  const prior=this.policy(),p={...prior,enabled:b.enabled,time:b.time,retentionDays};writeLocal(this.policyFile,p);return p;
 }
 list(){
  const items=readdirSync(this.folder).filter(safeName).flatMap(n=>{
   try{const path=this.path(n),s=statSync(path),meta=this.meta(n);return [{name:n,created:meta?.created||s.mtime.toISOString(),size:s.size,kind:meta?.kind||'legacy',mode:meta?.mode||'unknown',identified:!!meta}];}catch{return [];}
  }).filter(x=>x.mode==='unknown'||x.mode===this.mode).sort((a,b)=>b.created.localeCompare(a.created)||b.name.localeCompare(a.name));
  return {items,policy:this.policy(),mode:this.mode,maxImport};
 }
 private name(kind:Kind){return 'mca-'+this.mode+'-'+kind+'-'+new Date().toISOString().replace(/[:.]/g,'-')+'-'+randomUUID().slice(0,8)+'.db';}
 private async finalize(name:string,kind:Kind,mode:Mode){
  const p=this.path(name);try{chmodSync(p,0o600);}catch{}readonlyCheck(p);const meta:Meta={name,kind,mode,created:new Date().toISOString(),size:statSync(p).size,sha256:await shaFile(p)};writeLocal(p+'.json',meta);return {...meta,filename:name};
 }
 async create(db:DB,kind:Kind='manual'){
  const name=this.name(kind),p=join(this.folder,name);
  try{await backup(db,p);return await this.finalize(name,kind,this.mode);}
  catch(e){cleanup(p);rmSync(p+'.json',{force:true});throw e;}
 }
 async importStream(input:NodeJS.ReadableStream,length?:number){
  if(length!=null&&(!Number.isSafeInteger(length)||length<100||length>maxImport))throw Error('Arquivo deve ter até 256 MB.');
  const name=this.name('imported'),p=join(this.folder,name);let size=0,header=Buffer.alloc(0);
  const limit=new Transform({transform(chunk,_enc,cb){size+=chunk.length;if(size>maxImport)return cb(Error('Arquivo excede 256 MB.'));if(header.length<16){header=Buffer.concat([header,chunk.subarray(0,16-header.length)]);if(header.length===16&&!header.equals(Buffer.from('SQLite format 3\0')))return cb(Error('O arquivo não é um banco SQLite.'));}cb(null,chunk);}});
  try{await pipeline(input,limit,createWriteStream(p,{flags:'wx',mode:0o600}));return await this.finalize(name,'imported','unknown');}
  catch(e){cleanup(p);rmSync(p+'.json',{force:true});throw e;}
 }
 async preview(name:any){
  const p=this.path(name),meta=this.meta(name);
  if(meta&&meta.mode!=='unknown'&&meta.mode!==this.mode)throw Error('Backup de outro ambiente (real/demonstração).');
  const checksum=await shaFile(p);
  if(meta&&(meta.sha256!==checksum||meta.size!==statSync(p).size))throw Error('O arquivo foi modificado após a criação. Importe-o novamente somente se conhecer sua origem.');
  const info=readonlyCheck(p);
  return {name,sha256:checksum,size:statSync(p).size,created:meta?.created||statSync(p).mtime.toISOString(),mode:meta?.mode||'unknown',kind:meta?.kind||'legacy',...info};
 }
 // SQLite backup writes the destination transactionally, rather than replacing a
 // live WAL file. Caller blocks all other API requests and jobs until completion.
 async restore(db:DB,livePath:string,b:any){
  const p=await this.preview(b.name);
  if(b.sha256!==p.sha256||b.confirmation!=='RESTAURAR')throw Error('Confira novamente o backup e digite RESTAURAR.');
  if(p.mode==='unknown'&&b.confirmUnknown!==true)throw Error('Confirme que conhece a origem deste backup sem identificação.');
  const stage=join(this.folder,'.restore-'+randomUUID()+'.db');let staged:DB|undefined,pre:any;
  try{
   const source=this.path(p.name);if(await shaFile(source)!==p.sha256)throw Error('A cópia mudou durante a confirmação.');const input=new DatabaseSync(source,{readOnly:true});try{input.exec('PRAGMA trusted_schema=OFF; PRAGMA query_only=ON');await backup(input,stage);}finally{input.close();}
   // Migrate and validate an isolated copy before touching the live database.
   staged=openDb(stage);staged.exec('PRAGMA wal_checkpoint(TRUNCATE)');checkHeader(staged);
   pre=await this.create(db,'pre-restore');
   try{
    await backup(staged,livePath);
    // Fresh connection validates the restored schema and data.
    readonlyCheck(livePath);db.prepare('SELECT COUNT(*) FROM Lancamentos').get();
   }catch(e){
    const rollback=new DatabaseSync(this.path(pre.name),{readOnly:true});
    try{await backup(rollback,livePath);readonlyCheck(livePath);}catch{throw Error('Falha crítica na restauração e reversão automática. Pare o servidor e preserve o backup '+pre.name+'.');}finally{rollback.close();}
    throw Error('A restauração falhou. O banco anterior foi recuperado; backup: '+pre.name+'.');
   }
   return {ok:true,restored:p.name,previous:pre.name};
  }finally{staged?.close();cleanup(stage);}
 }
 delete(name:any){const p=this.path(name);rmSync(p);rmSync(p+'.json',{force:true});return {ok:true};}
 async tick(db:DB,now=new Date()){
  const p=this.policy(),when=clock(now);
  if(this.busy||!p.enabled||when.time<p.time||p.lastDay===when.date||now.getTime()-this.lastAttempt<300000)return null;
  this.busy=true;this.lastAttempt=now.getTime();
  try{
   const result=await this.create(db,'automatic');
   const latest=this.policy();writeLocal(this.policyFile,{...latest,lastDay:when.date,lastBackup:result.name});
   const cutoff=Date.parse(when.date+'T00:00:00-03:00')-latest.retentionDays*86400000;
   // Retention applies only to identified automatic backups. Manual, import and
   // pre-restore copies are never removed automatically.
   for(const x of this.list().items)if(x.kind==='automatic'&&x.mode===this.mode&&x.name!==result.name&&Date.parse(x.created)<cutoff){try{this.delete(x.name);}catch{}}
   return result;
  }finally{this.busy=false;}
 }
}
