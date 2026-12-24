import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createECDH,randomBytes,hkdfSync,createDecipheriv,createPublicKey,verify} from 'node:crypto';
import {openDb,run,one} from '../src/db.ts';
import {NotificationManager,saveNotificationRule,notificationRules,dueRule,ensureNotificationSchema} from '../src/notifications.ts';
import {encryptPush,makeVapid,vapidAuthorization,validateSubscription} from '../src/delivery.ts';
const rule={title:'Lembrete',message:'Pagar conta',kind:'monthly',start:'2026-01-31',end:'',time:'09:00',active:true,email:true,push:true};
function fixture(t:any){const dir=mkdtempSync(join(tmpdir(),'mca-notify-')),db=openDb(join(dir,'financeiro.db'));t.after(()=>{db.close();rmSync(dir,{recursive:true,force:true});});return {dir,db};}
function subscriber(){const client=createECDH('prime256v1');client.generateKeys();const auth=randomBytes(16);return {client,auth,s:{endpoint:'https://fcm.googleapis.com/fcm/send/example',keys:{p256dh:client.getPublicKey().toString('base64url'),auth:auth.toString('base64url')}}};}
test('recorrências de lembretes: horário, dia 31, ano bissexto, período e pausa',t=>{
 const {db}=fixture(t);saveNotificationRule(db,rule);const r=notificationRules(db)[0];
 assert.equal(dueRule(r,'2026-02-28','08:59'),false);assert.equal(dueRule(r,'2026-02-28','09:00'),true);assert.equal(dueRule(r,'2026-03-30','12:00'),false);
 assert.equal(dueRule({...r,kind:'yearly',start:'2024-02-29'},'2027-02-28','10:00'),true);
 assert.equal(dueRule({...r,kind:'period',end:'2026-02-27'},'2026-02-28','12:00'),false);
 assert.equal(dueRule({...r,active:false},'2026-02-28','12:00'),false);
 assert.throws(()=>saveNotificationRule(db,{...rule,email:false,push:false}));assert.throws(()=>saveNotificationRule(db,{...rule,start:'2026-02-30'}));
});
test('mensagens antigas migram inativas, preservadas, sem Telegram e sem duplicação',t=>{
 const {db}=fixture(t);run(db,"DELETE FROM McaWebConfiguracao WHERE Chave='notificationsLegacyImported'");run(db,"INSERT INTO MensagensAutomaticas(Mensagem,DataExibicao,Persistente,TipoRecorrencia,EnviarPorTelegram) VALUES('Antigo','2026-01-31 10:00:00',1,3,1)");
 ensureNotificationSchema(db);ensureNotificationSchema(db);const r=notificationRules(db);assert.equal(r.length,1);assert.equal(r[0].active,false);assert.equal(r[0].push,true);assert.equal(r[0].time,'10:00');assert.equal(one(db,'SELECT COUNT(*) n FROM MensagensAutomaticas').n,1);
});
test('notificações: opt-in, deduplicação persistente, privacidade e pausa',async t=>{
 const {dir,db}=fixture(t);const calls:string[]=[];const transport={email:async()=>{calls.push('email');return {accepted:true};},push:async()=>{calls.push('push');return {accepted:true,expired:false,code:201};}};
 let n=new NotificationManager(dir,false,transport);
 try{
 saveNotificationRule(db,rule);
 n.saveEmail({enabled:true,host:'smtp.example.com',port:587,mode:'starttls',user:'owner@example.com',recipient:'owner@example.com',password:'test-secret'});
 n.savePush({enabled:true,contact:'owner@example.com',showContent:false});const {s}=subscriber();n.register({name:'Celular',subscription:s});
 const when=new Date('2026-02-28T12:00:00Z');await n.tick(db,when);await n.tick(db,when);assert.deepEqual(calls,['email','push']);
 let overview=n.overview(db);assert.equal(overview.recent.length,2);assert.ok(!JSON.stringify(overview).includes('test-secret'));assert.ok(!JSON.stringify(overview).includes(s.endpoint));
 n.state.close();n=new NotificationManager(dir,false,transport);await n.tick(db,when);assert.equal(calls.length,2);
 n.pause();await n.tick(db,new Date('2026-03-31T12:00:00Z'));assert.equal(calls.length,2);assert.equal(n.overview(db).email.enabled,false);
 }finally{n.state.close();}
});
test('modo demonstração impede qualquer envio externo',async t=>{const {dir,db}=fixture(t);const n=new NotificationManager(dir,true,{email:async()=>{throw Error('não deve executar');},push:async()=>{throw Error('não deve executar');}});try{assert.throws(()=>n.savePush({enabled:true,contact:'owner@example.com',showContent:true}));await assert.rejects(n.testEmail(),/demonstração/);await n.tick(db);}finally{n.state.close();}});
test('web push AES-GCM decifrável pelo dispositivo e assinatura VAPID verificável',()=>{
 const {s,client,auth}=subscriber(),payload=Buffer.from('Mensagem à prova');const wire=encryptPush(s,payload);const salt=wire.subarray(0,16),pub=wire.subarray(21,86),encrypted=wire.subarray(86,-16),tag=wire.subarray(-16);
 const shared=client.computeSecret(pub),ikm=Buffer.from(hkdfSync('sha256',shared,auth,Buffer.concat([Buffer.from('WebPush: info\0'),client.getPublicKey(),pub]),32));
 const key=Buffer.from(hkdfSync('sha256',ikm,salt,Buffer.from('Content-Encoding: aes128gcm\0'),16)),nonce=Buffer.from(hkdfSync('sha256',ikm,salt,Buffer.from('Content-Encoding: nonce\0'),12));
 const cipher=createDecipheriv('aes-128-gcm',key,nonce);cipher.setAuthTag(tag);assert.deepEqual(Buffer.concat([cipher.update(encrypted),cipher.final()]),Buffer.concat([payload,Buffer.from([2])]));
 const vapid=makeVapid(),header=vapidAuthorization(s.endpoint,vapid,'mailto:owner@example.com',0),jwt=header.split(',')[0].slice(8),[a,b,c]=jwt.split('.');
 assert.equal(JSON.parse(Buffer.from(b,'base64url').toString()).aud,'https://fcm.googleapis.com');assert.ok(verify('sha256',Buffer.from(a+'.'+b),{key:createPublicKey({key:vapid.privateJwk,format:'jwk'}),dsaEncoding:'ieee-p1363'},Buffer.from(c,'base64url')));
 assert.throws(()=>validateSubscription({...s,endpoint:'https://127.0.0.1/'}));assert.throws(()=>validateSubscription({...s,endpoint:'http://fcm.googleapis.com/'}));
});

test('SMTP via TLS verificado: autenticação, destinatário e mensagem aceitos',async t=>{
 const {execFileSync}=await import('node:child_process'),{createServer}=await import('node:tls'),{sendSmtp}=await import('../src/delivery.ts');
 const dir=mkdtempSync(join(tmpdir(),'mca-smtp-'));
 try{execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-days','1','-keyout',join(dir,'key.pem'),'-out',join(dir,'cert.pem'),'-subj','/CN=localhost','-addext','subjectAltName=DNS:localhost'],{stdio:'ignore'});}catch{rmSync(dir,{recursive:true,force:true});t.skip('openssl não disponível para certificado de teste');return;}
 const cert=readFileSync(join(dir,'cert.pem'),'utf8'),seen:string[]=[];
 const server=createServer({key:readFileSync(join(dir,'key.pem')),cert},socket=>{
  let buffer='',data=false;socket.setEncoding('utf8');socket.write('220 Local SMTP\r\n');socket.on('error',()=>{});
  socket.on('data',(chunk:string)=>{buffer+=chunk;let i:number;while((i=buffer.indexOf('\r\n'))>=0){const line=buffer.slice(0,i);buffer=buffer.slice(i+2);seen.push(line);if(data){if(line==='.'){data=false;socket.write('250 accepted\r\n');}continue;}if(line.startsWith('EHLO'))socket.write('250-localhost\r\n250 AUTH PLAIN LOGIN\r\n');else if(line.startsWith('AUTH PLAIN'))socket.write('235 authenticated\r\n');else if(line.startsWith('MAIL FROM')||line.startsWith('RCPT TO'))socket.write('250 ok\r\n');else if(line==='DATA'){data=true;socket.write('354 send\r\n');}else if(line==='QUIT')socket.end('221 bye\r\n');}});
 });
 await new Promise<void>(resolve=>server.listen(0,'localhost',resolve));
 try{const c={host:'localhost',port:(server.address() as any).port,mode:'tls' as const,user:'owner@example.com',recipient:'user@example.com',password:'test-only'};
  const result=await sendSmtp(c,'Mensagem de teste','Teste de e-mail',cert);assert.equal(result.accepted,true);assert.ok(seen.includes('RCPT TO:<user@example.com>'));assert.ok(seen.includes(Buffer.from('Mensagem de teste').toString('base64')));
  await assert.rejects(sendSmtp(c,'Teste','Teste'),/TLS/);
 }finally{await new Promise<void>(resolve=>server.close(()=>resolve()));rmSync(dir,{recursive:true,force:true});}
});

test('alertas de orçamento: adesão explícita, projeção, dois níveis, privacidade, deduplicação e novo período',async t=>{
 const {dir,db}=fixture(t),{saveAccount,saveCategory,createTransaction,saveBudget,setBudgetActive}=await import('../src/db.ts');
 const account=saveAccount(db,{nome:'Conta teste',tipo:1,saldoInicial:'0'}),cat=saveCategory(db,{nome:'Categoria teste'});
 const budget=saveBudget(db,{nome:'Orçamento privado',tipo:3,valor:'100',inicio:'2026-01-01',contas:[account],categorias:[]});
 const entry=(v:string,m='2026-02')=>createTransaction(db,{tipo:2,conta:account,categoria:cat,descricao:'Teste',competencia:m,pagamento:m+'-28',valor:v,sugerir:false});
 entry('80.00');let calls:any[]=[];
 const transport={email:async(c:any,body:string,subject?:string)=>{calls.push({body,subject});return {accepted:true};},push:async(s:any,k:any,c:any,p:any)=>{calls.push(p);return {accepted:true,expired:false,code:201};}};
 let n=new NotificationManager(dir,false,transport);
 const day=new Date('2026-02-10T12:00:00Z'),next=new Date('2026-03-10T12:00:00Z');
 try{
 n.saveEmail({enabled:true,host:'smtp.example.com',port:587,mode:'starttls',user:'owner@example.com',recipient:'owner@example.com',password:'test-secret'});
 n.savePush({enabled:true,contact:'owner@example.com',showContent:false});n.register({name:'Celular',subscription:subscriber().s});
 await n.tick(db,day);assert.equal(calls.length,0);
 assert.throws(()=>n.saveBudgetSettings({enabled:true,threshold:100,email:true,push:true,showContent:true}),/50% e 99%/);
 n.saveBudgetSettings({enabled:true,threshold:80,email:true,push:true,showContent:true});
 await n.tick(db,day);assert.equal(calls.length,2);assert.match(calls[0].body,/80%/);assert.doesNotMatch(calls[1].body,/privado|80%/);
 await n.tick(db,day);assert.equal(calls.length,2);
 entry('20.00');await n.tick(db,day);assert.equal(calls.length,4);assert.match(calls[2].subject,/atingido/);
 n.state.close();n=new NotificationManager(dir,false,transport);await n.tick(db,day);assert.equal(calls.length,4);
 entry('120','2026-03');setBudgetActive(db,budget,false);await n.tick(db,next);assert.equal(calls.length,4);
 setBudgetActive(db,budget,true);await n.tick(db,next);assert.equal(calls.length,6);assert.match(calls[4].subject,/atingido/);
 n.pause();await n.tick(db,next);assert.equal(calls.length,6);
 assert.ok(n.overview(db).recent.every((x:any)=>x.label.includes('Orçamento')));
 }finally{n.state.close();}
});
