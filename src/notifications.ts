import {DatabaseSync} from 'node:sqlite';
import {chmodSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {join} from 'node:path';
import {type DB,all,one,run,atomic,tableExists,localDate,listBudgets} from './db.ts';
import {readLocal,writeLocal,clock} from './local-config.ts';
import {type SmtpConfig,type PushSubscription,type VapidKey,makeVapid,validateSubscription,sendSmtp,sendPush} from './delivery.ts';
const kinds=['once','daily','weekly','monthly','yearly','period'] as const;
type Kind=typeof kinds[number];
type Rule={id:string,title:string,message:string,kind:Kind,start:string,end:string|null,time:string,active:boolean,email:boolean,push:boolean,legacyId:number|null};
type Device={id:string,name:string,subscription:PushSubscription,created:string};
type BudgetAlerts={enabled:boolean,threshold:number,email:boolean,push:boolean,showContent:boolean};
const budgetDefault:BudgetAlerts={enabled:false,threshold:80,email:false,push:true,showContent:false};
type Config={budgetAlerts?:BudgetAlerts,smtp:SmtpConfig&{enabled:boolean},push:{enabled:boolean,contact:string,showContent:boolean},vapid:VapidKey,devices:Device[]};
const address=(v:any)=>{const s=String(v??'').trim();if(!/^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9.-]*[a-zA-Z0-9])?\.[a-zA-Z]{2,63}$/.test(s)||s.length>254||s.includes('..'))throw Error('Informe um endereço de e-mail válido.');return s;};
const txt=(v:any,max:number,required=true)=>{const s=String(v??'').trim();if((required&&!s)||s.length>max||s.includes('\0'))throw Error('Campo de texto inválido.');return s;};
function date(v:any,optional=false){const s=String(v??'').slice(0,10);if(optional&&!s)return null;if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||s<'1900-01-01'||!Number.isFinite(Date.parse(s+'T00:00:00Z'))||new Date(s+'T00:00:00Z').toISOString().slice(0,10)!==s)throw Error('Data inválida.');return s;}
const validTime=(v:any)=>/^([01]\d|2[0-3]):[0-5]\d$/.test(String(v));
function monthLast(y:number,m:number){return new Date(Date.UTC(y,m,0)).getUTCDate();}
export function dueRule(r:Rule,day:string,time:string){
 if(!r.active||day<r.start||r.end&&day>r.end||time<r.time)return false;
 const [y,m,d]=day.split('-').map(Number),[sy,sm,sd]=r.start.split('-').map(Number);
 if(r.kind==='once')return day===r.start;
 if(r.kind==='daily'||r.kind==='period')return true;
 if(r.kind==='weekly')return new Date(day+'T00:00:00Z').getUTCDay()===new Date(r.start+'T00:00:00Z').getUTCDay();
 if(r.kind==='monthly')return d===Math.min(sd,monthLast(y,m));
 return m===sm&&d===Math.min(sd,monthLast(y,m));
}
export function ensureNotificationSchema(db:DB){
 atomic(db,()=>{
  db.exec(`CREATE TABLE IF NOT EXISTS McaNotificacaoRegras (
   Id TEXT PRIMARY KEY, Titulo TEXT NOT NULL, Mensagem TEXT NOT NULL, Tipo TEXT NOT NULL,
   Inicio TEXT NOT NULL, Fim TEXT, Hora TEXT NOT NULL, Ativa INTEGER NOT NULL,
   Email INTEGER NOT NULL, Push INTEGER NOT NULL, LegadoId INTEGER UNIQUE);
  CREATE INDEX IF NOT EXISTS IX_McaNotificacaoRegras_Ativa ON McaNotificacaoRegras(Ativa);`);
  const marker=one(db,"SELECT 1 FROM McaWebConfiguracao WHERE Chave='notificationsLegacyImported'");
  if(!marker){
   if(tableExists(db,'MensagensAutomaticas')){
    for(const l of all(db,'SELECT * FROM MensagensAutomaticas ORDER BY MensagemId')){
     let start=localDate(),end:string|null=null;try{start=date(l.DataExibicao)!;}catch{}
     const kind=l.Persistente?(['daily','weekly','monthly','yearly','period'][Number(l.TipoRecorrencia)-1]||'once'):'once';
     if(kind==='period'){try{const a=date(l.DataInicio,true);if(a&&a>start)start=a;end=date(l.DataFim,true);if(end&&end<start)end=start;}catch{}}
     const rawTime=String(l.DataExibicao||'').slice(11,16),time=validTime(rawTime)?rawTime:'09:00';
     const email=l.EnviarPorEmail?1:0,push=l.EnviarPorTelegram||!email?1:0;
     run(db,'INSERT OR IGNORE INTO McaNotificacaoRegras VALUES(?,?,?,?,?,?,?,?,?,?,?)',randomUUID(),'Lembrete importado',String(l.Mensagem||'Lembrete').slice(0,500),kind,start,end,time,0,email,push,l.MensagemId);
    }
   }
   run(db,"INSERT INTO McaWebConfiguracao(Chave,Valor) VALUES('notificationsLegacyImported','1')");
  }
 });
}
function asRule(x:any):Rule{return {id:x.Id,title:x.Titulo,message:x.Mensagem,kind:x.Tipo,start:x.Inicio,end:x.Fim,time:x.Hora,active:!!x.Ativa,email:!!x.Email,push:!!x.Push,legacyId:x.LegadoId};}
export function notificationRules(db:DB){return all(db,'SELECT * FROM McaNotificacaoRegras ORDER BY Ativa DESC,Inicio,Hora,Id').map(asRule);}
export function saveNotificationRule(db:DB,b:any,id?:string){return atomic(db,()=>{
 const title=txt(b.title,100),message=txt(b.message,500);
 if(!kinds.includes(b.kind)||!validTime(b.time)||typeof b.active!=='boolean'||typeof b.email!=='boolean'||typeof b.push!=='boolean'||!b.email&&!b.push)throw Error('Escolha recorrência, horário e pelo menos um canal.');
 const start=date(b.start)!,end=b.kind==='once'?null:date(b.end,true);
 if(end&&end<start||b.kind==='period'&&!end)throw Error('A data final deve ser igual ou posterior à inicial.');
 const vals=[title,message,b.kind,start,end,b.time,b.active?1:0,b.email?1:0,b.push?1:0];
 if(id){if(!one(db,'SELECT 1 FROM McaNotificacaoRegras WHERE Id=?',id))throw Error('Lembrete não encontrado.');run(db,'UPDATE McaNotificacaoRegras SET Titulo=?,Mensagem=?,Tipo=?,Inicio=?,Fim=?,Hora=?,Ativa=?,Email=?,Push=? WHERE Id=?',...vals,id);}
 else{id=randomUUID();run(db,'INSERT INTO McaNotificacaoRegras VALUES(?,?,?,?,?,?,?,?,?,?,NULL)',id,...vals);}
 return {id};
});}
export function deleteNotificationRule(db:DB,id:string){return atomic(db,()=>{if(!run(db,'DELETE FROM McaNotificacaoRegras WHERE Id=?',id).changes)throw Error('Lembrete não encontrado.');return {ok:true};});}

type Transport={email:(c:SmtpConfig,body:string,subject?:string)=>Promise<any>,push:typeof sendPush};
const blank=():Config=>({smtp:{enabled:false,host:'smtp.gmail.com',port:587,mode:'starttls',user:'',recipient:'',password:''},push:{enabled:false,contact:'',showContent:true},vapid:makeVapid(),devices:[]});
export class NotificationManager{
 readonly file:string;readonly state:DB;readonly demo:boolean;readonly transport:Transport;
 private busy=false;private lastTest=0;
 constructor(data:string,demo:boolean,transport:Transport={email:sendSmtp,push:sendPush}){
  this.demo=demo;this.file=join(data,demo?'notifications-demo.json':'notifications.json');this.transport=transport;
  const statePath=join(data,demo?'notifications-state-demo.db':'notifications-state.db');this.state=new DatabaseSync(statePath);try{chmodSync(statePath,0o600);}catch{}
  this.state.exec(`PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;
   CREATE TABLE IF NOT EXISTS Deliveries (Id TEXT PRIMARY KEY, RuleId TEXT NOT NULL, Day TEXT NOT NULL, Channel TEXT NOT NULL, Target TEXT NOT NULL, Label TEXT NOT NULL, Status TEXT NOT NULL, Updated TEXT NOT NULL, Error TEXT);`);
  // A crash during the external send is ambiguous. Do not resend automatically.
  this.state.exec("UPDATE Deliveries SET Status='uncertain',Error='Servidor reiniciado durante o envio' WHERE Status='sending'");
 }
 private config(){let c=readLocal<Config|null>(this.file,null);if(!c){c=blank();writeLocal(this.file,c);}return c;}
 private write(c:Config){writeLocal(this.file,c);}
 pause(){const c=this.config();c.smtp.enabled=false;c.push.enabled=false;this.write(c);}
 budgetSettings(){const c=this.config();return {...budgetDefault,...c.budgetAlerts,demo:this.demo,emailReady:!!(c.smtp.enabled&&c.smtp.user&&c.smtp.recipient&&c.smtp.password),pushReady:!!(c.push.enabled&&c.push.contact&&c.devices.length)};}
 saveBudgetSettings(b:any){
  if(this.demo&&b.enabled)throw Error('Envios externos são desativados na demonstração.');
  if(!b||['enabled','email','push','showContent'].some(k=>typeof b[k]!=='boolean')||!Number.isInteger(b.threshold)||b.threshold<50||b.threshold>99||b.enabled&&!b.email&&!b.push)throw Error('Defina um limite entre 50% e 99% e ao menos um canal.');
  const c=this.config();c.budgetAlerts={enabled:b.enabled,threshold:b.threshold,email:b.email,push:b.push,showContent:b.showContent};this.write(c);return this.budgetSettings();
 }
 private budgetCandidates(db:DB,day:string,c:Config){
  const policy={...budgetDefault,...c.budgetAlerts};if(!policy.enabled)return [];
  return listBudgets(db,day).filter(b=>b.Ativo&&b.limit>0&&day>=String(b.DataInicio).slice(0,10)&&(!b.DataFim||day<=String(b.DataFim).slice(0,10))&&day>=b.current.inicio&&day<=b.current.fim&&b.percent!=null&&b.percent>=policy.threshold).map(b=>{
   const level=b.percent!>=100?'limit':'warning',prefix='budget:'+b.OrcamentoId+':'+b.current.fim+':',title=level==='limit'?'Limite de orçamento atingido':'Orçamento próximo do limite';
   const body=policy.showContent?String(b.Nome).replace(/[\r\n]/g,' ')+' está em '+b.percent!.toLocaleString('pt-BR',{maximumFractionDigits:1})+'% do limite (efetivado + programado).':'Consulte seus orçamentos no MCA Finance Web.';
   return {id:prefix+level,limitId:prefix+'limit',day:b.current.inicio,title,body,policy};
  });
 }
 private async budgetTick(db:DB,day:string,c:Config,count:number){
  const candidates=this.budgetCandidates(db,day,c);
  for(const r of candidates){
   const targets:{channel:string,target:string,label:string,send:()=>Promise<any>}[]=[];
   if(r.policy.email&&c.smtp.enabled&&c.smtp.user&&c.smtp.recipient&&c.smtp.password)targets.push({channel:'email',target:c.smtp.recipient,label:'Orçamento / E-mail',send:()=>this.transport.email(c.smtp,r.body,'MCA Finance Web — '+r.title)});
   if(r.policy.push&&c.push.enabled&&c.push.contact)for(const d of c.devices)targets.push({channel:'push',target:d.id,label:'Orçamento / '+d.name,send:()=>this.transport.push(d.subscription,c.vapid,'mailto:'+c.push.contact,{title:c.push.showContent?r.title:'MCA Finance Web',body:c.push.showContent?r.body:'Você tem uma notificação de orçamento.',tag:'mca-'+r.id+'-'+r.day})});
   for(const t of targets){
    if(count>=10)return;
    // Revalidate policy, channel and actual threshold before sending after an asynchronous delivery.
    const current=this.config();
    if(JSON.stringify(current.budgetAlerts)!==JSON.stringify(c.budgetAlerts))return;
    if(t.channel==='email'&&(!current.smtp.enabled||JSON.stringify(current.smtp)!==JSON.stringify(c.smtp))||t.channel==='push'&&(!current.push.enabled||JSON.stringify(current.push)!==JSON.stringify(c.push)||!current.devices.some(d=>d.id===t.target)))continue;
    if(one(this.state,'SELECT 1 FROM Deliveries WHERE Id=?',r.id+':'+r.day+':'+t.channel+':'+t.target)||one(this.state,'SELECT 1 FROM Deliveries WHERE Id=?',r.limitId+':'+r.day+':'+t.channel+':'+t.target))continue;
    const fresh=this.budgetCandidates(db,day,current).find(b=>b.id===r.id&&b.day===r.day&&b.body===r.body);if(!fresh)continue;
    const id=this.claim({id:r.id},r.day,t.channel,t.target,t.label);if(!id)continue;count++;
    try{const result=await t.send();if(result?.expired){try{this.removeDevice(t.target);}catch{}this.finish(id,'expired','Inscrição expirada; ative novamente.');}else if(result?.accepted)this.finish(id,'accepted');else this.finish(id,'failed','Serviço não aceitou a notificação.');}
    catch(e:any){this.finish(id,'failed',String(e?.message||'Falha no transporte').slice(0,240));}
   }
  }
 }
 overview(db:DB){
  const c=this.config(),{date:today,time}=clock();
  return {demo:this.demo,email:{enabled:c.smtp.enabled,host:c.smtp.host,port:c.smtp.port,mode:c.smtp.mode,user:c.smtp.user,recipient:c.smtp.recipient,hasPassword:!!c.smtp.password},
   push:{enabled:c.push.enabled,contact:c.push.contact,showContent:c.push.showContent,publicKey:c.vapid.publicKey,devices:c.devices.map(d=>({id:d.id,name:d.name,created:d.created}))},
   rules:notificationRules(db),today,time,recent:all(this.state,'SELECT Day day,Channel channel,Label label,Status status,Updated updated,Error error FROM Deliveries ORDER BY Updated DESC LIMIT 25')};
 }
 saveEmail(b:any){
  if(this.demo&&b.enabled)throw Error('Envios externos são desativados na demonstração.');
  if(typeof b.enabled!=='boolean'||!['starttls','tls'].includes(b.mode))throw Error('Configuração SMTP inválida.');
  const host=txt(b.host,253).toLowerCase(),port=Number(b.port);
  if(!/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z0-9-]{2,63}$/.test(host)||![465,587,2525].includes(port))throw Error('Informe um servidor SMTP válido e porta 465, 587 ou 2525.');
  if((b.mode==='tls'&&port===587)||(b.mode==='starttls'&&port===465))throw Error('Use TLS direto na porta 465 e STARTTLS na porta 587.');
  const user=b.user?address(b.user):'',recipient=b.recipient?address(b.recipient):'',c=this.config();
  const changed=host!==c.smtp.host||port!==c.smtp.port||b.mode!==c.smtp.mode||user!==c.smtp.user;
  let password=changed?'':c.smtp.password;if(b.clearPassword===true)password='';
  if(b.password!=null&&b.password!==''){password=txt(b.password,500);if(/[\r\n]/.test(password))throw Error('Senha SMTP inválida.');}
  if(b.enabled&&(!user||!recipient||!password))throw Error('Informe remetente, destinatário e senha de aplicativo.');
  c.smtp={enabled:b.enabled,host,port,mode:b.mode,user,recipient,password};this.write(c);return {ok:true};
 }
 savePush(b:any){
  if(this.demo&&b.enabled)throw Error('Envios externos são desativados na demonstração.');
  if(typeof b.enabled!=='boolean'||typeof b.showContent!=='boolean')throw Error('Configuração push inválida.');
  const contact=b.contact?address(b.contact):'';if(b.enabled&&!contact)throw Error('Informe um e-mail de contato do serviço push. Não é usada senha de e-mail.');
  const c=this.config();c.push={enabled:b.enabled,contact,showContent:b.showContent};this.write(c);return {ok:true};
 }
 register(b:any){
  if(this.demo)throw Error('Inscrições push estão desativadas na demonstração.');
  const name=txt(b.name,80),s=validateSubscription(b.subscription),c=this.config();
  const old=c.devices.find(x=>x.subscription.endpoint===s.endpoint);
  if(old){old.name=name;old.subscription=s;this.write(c);return {id:old.id};}
  if(c.devices.length>=12)throw Error('Limite de 12 dispositivos. Remova um dispositivo antigo.');
  const id=randomUUID();c.devices.push({id,name,subscription:s,created:new Date().toISOString()});this.write(c);return {id};
 }
 removeDevice(id:string){const c=this.config();if(!c.devices.some(x=>x.id===id))throw Error('Dispositivo não encontrado.');c.devices=c.devices.filter(x=>x.id!==id);this.write(c);return {ok:true};}
 private checkTest(){if(this.demo)throw Error('Envios externos estão desativados na demonstração.');if(Date.now()-this.lastTest<15000)throw Error('Aguarde 15 segundos antes de testar novamente.');this.lastTest=Date.now();}
 async testEmail(){this.checkTest();const c=this.config();if(!c.smtp.user||!c.smtp.recipient||!c.smtp.password)throw Error('Salve a configuração de e-mail antes do teste.');await this.transport.email(c.smtp,'Esta é uma mensagem de teste do MCA Finance Web.','MCA Finance Web — teste de e-mail');return {ok:true,accepted:true};}
 async testPush(id:string){
  this.checkTest();const c=this.config(),d=c.devices.find(x=>x.id===id);if(!d||!c.push.contact)throw Error('Cadastre o dispositivo e o e-mail de contato antes do teste.');
  const result=await this.transport.push(d.subscription,c.vapid,'mailto:'+c.push.contact,{title:'MCA Finance Web',body:'Notificação de teste. Seu dispositivo está inscrito.',tag:'mca-test'});
  if(result.expired){this.removeDevice(id);throw Error('Inscrição expirada. Ative as notificações novamente no dispositivo.');}
  return {ok:result.accepted};
 }
 private claim(r:{id:string},day:string,channel:string,target:string,label:string){
  const id=r.id+':'+day+':'+channel+':'+target;
  if(one(this.state,'SELECT 1 FROM Deliveries WHERE Id=?',id))return null;
  run(this.state,'INSERT INTO Deliveries VALUES(?,?,?,?,?,?,?,?,NULL)',id,r.id,day,channel,target,label,'sending',new Date().toISOString());return id;
 }
 private finish(id:string,status:string,error:string|null=null){run(this.state,'UPDATE Deliveries SET Status=?,Updated=?,Error=? WHERE Id=?',status,new Date().toISOString(),error,id);}
 async tick(db:DB,now=new Date()){
  if(this.demo||this.busy)return;
  this.busy=true;
  try{
   const when=clock(now),c=this.config();
   if(!c.smtp.enabled&&!c.push.enabled)return;
   let count=0;
   for(const r of notificationRules(db)){
    if(!dueRule(r,when.date,when.time))continue;
    const targets:{channel:string,target:string,label:string,send:()=>Promise<any>}[]=[];
    if(r.email&&c.smtp.enabled&&c.smtp.user&&c.smtp.recipient&&c.smtp.password)targets.push({channel:'email',target:c.smtp.recipient,label:'E-mail',send:()=>this.transport.email(c.smtp,r.message,'MCA Finance Web — '+r.title.replace(/[\r\n]/g,' '))});
    if(r.push&&c.push.enabled&&c.push.contact)for(const d of c.devices)targets.push({channel:'push',target:d.id,label:d.name,send:()=>this.transport.push(d.subscription,c.vapid,'mailto:'+c.push.contact,{title:c.push.showContent?r.title:'MCA Finance Web',body:c.push.showContent?r.message:'Você tem um lembrete agendado.',tag:'mca-'+r.id+'-'+when.date})});
    for(const t of targets){
     if(count>=10)return;
     // Recheck channel/device and rule after earlier asynchronous sends.
     const current=this.config(),fresh=one(db,'SELECT * FROM McaNotificacaoRegras WHERE Id=?',r.id);
     if(!fresh||JSON.stringify(asRule(fresh))!==JSON.stringify(r)||!dueRule(r,when.date,when.time))continue;
     if(t.channel==='email'&&(!current.smtp.enabled||JSON.stringify(current.smtp)!==JSON.stringify(c.smtp))||t.channel==='push'&&(!current.push.enabled||JSON.stringify(current.push)!==JSON.stringify(c.push)||!current.devices.some(d=>d.id===t.target)))continue;
     const id=this.claim(r,when.date,t.channel,t.target,t.label);if(!id)continue;count++;
     try{
      const result=await t.send();
      if(result?.expired){try{this.removeDevice(t.target);}catch{}this.finish(id,'expired','Inscrição expirada; ative novamente.');}
      else if(result?.accepted)this.finish(id,'accepted');
      else this.finish(id,'failed','Serviço não aceitou a notificação.');
     }catch(e:any){this.finish(id,'failed',String(e?.message||'Falha no transporte').slice(0,240));}
    }
   }
   await this.budgetTick(db,when.date,c,count);
  }finally{this.busy=false;}
 }
}
