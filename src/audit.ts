import {DatabaseSync} from 'node:sqlite';
import {chmodSync} from 'node:fs';
import {join} from 'node:path';
import {clock} from './local-config.ts';

export const areas={access:'Acesso e segurança',transactions:'Lançamentos',accounts:'Contas',categories:'Categorias e regras',recurrences:'Recorrências',cards:'Cartões',budgets:'Orçamentos',investments:'Investimentos',vehicles:'Veículos',works:'Obras',household:'Rateio doméstico',reports:'Relatórios',notifications:'Notificações',backups:'Backups e restauração',filters:'Filtros salvos',audit:'Auditoria'} as const;
export const outcomes={ok:'Concluída',rejected:'Rejeitada',failed:'Falhou',interrupted:'Interrompida',pending:'Em andamento'} as const;
export const sources={local:'Computador servidor',lan:'Rede doméstica',server:'Rotina automática'} as const;
type Area=keyof typeof areas;
type Outcome=keyof typeof outcomes;
type Source=keyof typeof sources;
type EventInfo={area:Area,action:string,reference?:number};
const routes:{method:string,pattern:RegExp,area:Area,action:string}[]=[];
function route(area:Area,method:string,path:string,action:string){routes.push({area,method,pattern:new RegExp('^/api/'+path+'$'),action});}
const id='(\\d+)',uuid='[a-f0-9-]{36}';
function registry(area:Area,path:string,label:string,methods='POST PUT'){
 for(const m of methods.split(' '))route(area,m,path+(m==='POST'?'':'/'+id),({POST:'Cadastrar',PUT:'Editar',DELETE:'Excluir',PATCH:'Alterar status de'} as Record<string,string>)[m]+' '+label);
}
route('access','POST','login','Entrar no sistema');
route('access','POST','logout','Encerrar sessão');
route('access','POST','password','Alterar senha');
registry('transactions','transactions','lançamento','POST PUT DELETE');
route('transactions','POST','offline/sync','Sincronizar lançamento offline');
route('transactions','POST','offline/cancel','Cancelar registro offline pendente');
route('transactions','POST','transactions/paid','Alterar situação de lançamento');
route('transactions','POST','transactions/advanced','Executar operação avançada');
route('transactions','POST','transactions/bulk-apply','Editar lançamentos em lote');
registry('accounts','accounts','conta','POST PUT DELETE');
registry('accounts','types','tipo de conta','POST PUT DELETE');
route('accounts','POST','accounts/order','Reordenar contas');
registry('categories','categories','categoria','POST PUT DELETE');
registry('categories','subcategories','subcategoria','POST PUT DELETE');
registry('categories','automatic-rules','regra automática');
route('categories','POST','automatic-rules/delete','Excluir regras automáticas');
route('categories','POST','automatic-rules/merge-apply','Mesclar sugestões duplicadas');
route('transactions','POST','ledger-review/transfer/'+id,'Regularizar transferência de ponta única');
route('reports','GET','ledger-review/export','Exportar conferência de dados');
route('categories','POST','classification/apply','Aplicar classificação em lote');
registry('recurrences','recurrences','recorrência','POST PUT PATCH DELETE');
route('recurrences','POST','recurrences/generate','Gerar recorrências');
route('recurrences','POST','recurrences/auto','Configurar geração automática');
for(const [path,action] of Object.entries({purchase:'Registrar compra',close:'Fechar fatura',reopen:'Reabrir fatura',payment:'Registrar pagamento de fatura','payment-edit':'Editar pagamento avulso','payment-cancel':'Cancelar pagamento avulso','payment-move':'Mover pagamento de fatura','payment-date':'Alterar data do pagamento','advance-apply':'Antecipar parcelas'}))route('cards','POST','cards/'+id+'/'+path,action);
route('cards','PUT','cards/'+id+'/cycle','Configurar ciclo da fatura');
registry('budgets','budgets','orçamento','POST PUT PATCH DELETE');
route('budgets','PUT','budgets/alerts','Configurar alertas de orçamento');
registry('investments','investments/portfolios','carteira de investimento','POST PUT DELETE');
registry('investments','investments/assets','ativo','POST PUT DELETE');
registry('investments','investments/movements','movimentação de investimento','POST DELETE');
route('investments','PATCH','investments/pending/'+id,'Alterar conciliação de investimento');
route('investments','PUT','investments/cdi-policy/'+id,'Configurar rendimento CDI');
route('investments','POST','investments/quotes','Atualizar cotações');
route('investments','POST','investments/cdi','Atualizar CDI');
route('investments','PUT','investments/quote-schedule','Configurar atualização de cotações');
registry('vehicles','vehicles','veículo','POST PUT DELETE');
route('vehicles','POST','vehicles/assign-apply','Vincular lançamentos a veículo');
route('vehicles','PUT','vehicles/'+id+'/primary','Definir veículo principal');
route('vehicles','PUT','vehicles/'+id+'/fuel-pending/'+id,'Completar abastecimento');
for(const [path,label] of Object.entries({fuel:'abastecimento',maintenance:'manutenção',charge:'recarga elétrica','fuel-extra':'abastecimento externo'}))registry('vehicles','vehicles/'+id+'/'+path,label,'POST PUT DELETE');
registry('works','works','obra','POST PUT DELETE');
route('works','PUT','works/'+id+'/expenses','Vincular despesa à obra');
for(const [path,label] of Object.entries({workers:'trabalhador',categories:'categoria da obra',local:'despesa local',worker:'pagamento de trabalhador'}))registry('works','works/'+id+'/'+path,label,'POST PUT DELETE');
route('household','PUT','household/rules','Editar regra de rateio');
route('household','DELETE','household/rules','Excluir regra de rateio');
route('reports','GET','report/export','Exportar relatório financeiro');
route('accounts','GET','balance-history/export','Exportar saldos por período');
route('accounts','GET','catalog-export/accounts','Exportar cadastro de contas');
route('accounts','GET','catalog-export/types','Exportar tipos de conta');
route('categories','GET','catalog-export/categories','Exportar cadastro de categorias');
route('categories','GET','catalog-export/subcategories','Exportar cadastro de subcategorias');
route('reports','GET','report/specialized','Exportar relatório especializado');
for(const [method,path,action] of [['POST','backup','Criar backup'],['PUT','backups/policy','Configurar backups automáticos'],['GET','backups/download','Baixar backup'],['POST','backups/import','Importar backup'],['POST','backups/delete','Excluir backup'],['POST','backups/restore','Restaurar banco financeiro']])route('backups',method,path,action);
for(const [method,path,action] of [['PUT','email','Configurar e-mail'],['PUT','push','Configurar notificações push'],['POST','devices','Inscrever dispositivo'],['DELETE','devices/'+uuid,'Remover dispositivo'],['POST','test-email','Testar e-mail'],['POST','test-push','Testar notificação push'],['POST','rules','Cadastrar lembrete'],['PUT','rules/'+uuid,'Editar lembrete'],['DELETE','rules/'+uuid,'Excluir lembrete']])route('notifications',method,'notifications/'+path,action);
for(const [method,path,action] of [['POST','ledger-presets','Salvar filtro'],['PUT','ledger-presets/'+uuid,'Editar filtro'],['DELETE','ledger-presets/'+uuid,'Excluir filtro']])route('filters',method,path,action);
route('audit','GET','audit/export','Exportar histórico de auditoria');

export function auditRoute(method:string,path:string):EventInfo|undefined{
 for(const r of routes){
  if(r.method!==method)continue;
  const match=r.pattern.exec(path);if(!match)continue;
  const n=Number(match[1]);
  return {area:r.area,action:r.action,...(Number.isSafeInteger(n)&&n>0?{reference:n}:{})};
 }
}
export function auditSource(address:string|undefined):Source{return ['127.0.0.1','::1','::ffff:127.0.0.1'].includes(address||'')?'local':'lan';}
type Query={from?:string,to?:string,area?:string,result?:string,source?:string,page?:string|number};
type Row={id:number,at:string,day:string,area:Area,action:string,reference:number|null,source:Source,result:Outcome,status:number|null};
function validDay(value:string){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
 const d=new Date(value+'T00:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===value;
}
function own(obj:object,key:string){return Object.hasOwn(obj,key);}
const automaticActions={recurrences:'Gerar recorrências automaticamente',backups:'Criar backup automático',investments:'Atualizar cotações automaticamente'} as const;
export class AuditStore{
 private db:DatabaseSync;
 constructor(data:string,demo=false){
  const file=join(data,demo?'audit-demo.db':'audit.db');this.db=new DatabaseSync(file);
  try{
   try{chmodSync(file,0o600);}catch{}
   this.db.exec(`
    PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000; PRAGMA synchronous=FULL;
    CREATE TABLE IF NOT EXISTS AuditEvents (id INTEGER PRIMARY KEY,at TEXT NOT NULL,day TEXT NOT NULL,area TEXT NOT NULL,action TEXT NOT NULL,reference INTEGER,source TEXT NOT NULL,result TEXT NOT NULL,status INTEGER);
    CREATE INDEX IF NOT EXISTS AuditDay ON AuditEvents(day,id);
    CREATE INDEX IF NOT EXISTS AuditArea ON AuditEvents(area,id);
    UPDATE AuditEvents SET result='interrupted' WHERE result='pending';
   `);
  }catch(e){this.db.close();throw e;}
 }
 begin(info:EventInfo,source:Source,now=new Date()){
  return Number(this.db.prepare('INSERT INTO AuditEvents(at,day,area,action,reference,source,result) VALUES (?,?,?,?,?,?,?)').run(now.toISOString(),clock(now).date,info.area,info.action,info.reference??null,source,'pending').lastInsertRowid);
 }
 finish(id:number,result:Exclude<Outcome,'pending'>,status:number|null=null){
  this.db.prepare("UPDATE AuditEvents SET result=?,status=? WHERE id=? AND result='pending'").run(result,status,id);
 }
 automatic(area:keyof typeof automaticActions,result:'ok'|'failed'){
  const id=this.begin({area,action:automaticActions[area]},'server');this.finish(id,result);
 }
 private filter(q:Query){
  const parts:string[]=[],params:string[]=[];
  for(const key of ['from','to'] as const)if(q[key]){
   if(!validDay(q[key]!))throw Error('Informe datas válidas.');
   parts.push('day '+(key==='from'?'>=':'<=')+' ?');params.push(q[key]!);
  }
  if(q.from&&q.to&&q.from>q.to)throw Error('A data inicial deve anteceder a final.');
  for(const [key,options] of [['area',areas],['result',outcomes],['source',sources]] as const)if(q[key]){
   if(!own(options,q[key]!))throw Error('Filtro de auditoria inválido.');
   parts.push(key+'=?');params.push(q[key]!);
  }
  return {where:parts.length?' WHERE '+parts.join(' AND '):'',params};
 }
 query(q:Query={}){
  const {where,params}=this.filter(q);
  const summary={ok:0,rejected:0,failed:0,interrupted:0,pending:0};
  for(const row of this.db.prepare('SELECT result,count(*) AS n FROM AuditEvents'+where+' GROUP BY result').all(...params)){if(own(summary,String(row.result)))summary[row.result as Outcome]=Number(row.n);}
  const total=Object.values(summary).reduce((a,b)=>a+b,0),pageSize=50,pages=Math.max(1,Math.ceil(total/pageSize));
  const requested=Number(q.page??1);if(!Number.isSafeInteger(requested)||requested<1)throw Error('Página inválida.');
  const page=Math.min(requested,pages);
  const items=this.db.prepare('SELECT * FROM AuditEvents'+where+' ORDER BY id DESC LIMIT ? OFFSET ?').all(...params,pageSize,(page-1)*pageSize) as unknown as Row[];
  return {items,summary,total,page,pages,pageSize,areas,outcomes,sources};
 }
 csv(q:Query={}){
  const {where,params}=this.filter(q);
  const n=Number(this.db.prepare('SELECT count(*) AS n FROM AuditEvents'+where).get(...params)!.n);
  if(n>25000)throw Error('A exportação está limitada a 25.000 eventos. Reduza o período ou use outro filtro.');
  const rows=this.db.prepare('SELECT * FROM AuditEvents'+where+' ORDER BY id DESC').all(...params) as unknown as Row[];
  const quote=(value:unknown)=>'"'+String(value??'').replaceAll('"','""')+'"';
  return '\uFEFF'+[['ID','Data e hora (UTC)','Data local','Área','Operação','Referência','Origem','Resultado','HTTP'],...rows.map(r=>[r.id,r.at,r.day.split('-').reverse().join('/'),areas[r.area],r.action,r.reference,sources[r.source],outcomes[r.result],r.status])].map(row=>row.map(quote).join(';')).join('\r\n')+'\r\n';
 }
 close(){this.db.close();}
}
