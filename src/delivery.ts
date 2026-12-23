// SMTP submission over verified TLS (RFC 8314) and encrypted Web Push
// (RFCs 8291, 8188, 8292). No credentials are logged or returned by transports.
import {connect as tcpConnect, type Socket} from 'node:net';
import {connect as tlsConnect,type TLSSocket} from 'node:tls';
import {createECDH,createCipheriv,createPrivateKey,createPublicKey,generateKeyPairSync,hkdfSync,randomBytes,randomUUID,sign} from 'node:crypto';

export type SmtpConfig={host:string,port:number,mode:'starttls'|'tls',user:string,recipient:string,password:string};
const MAX_REPLY=65536;
type Wire=Socket|TLSSocket;
class SmtpReader{
 socket:Wire;buffer='';lines:string[]=[];waiter:((v:string)=>void)|null=null;reject:((e:Error)=>void)|null=null;failed:Error|null=null;
 dataHandler:(b:Buffer)=>void;failureHandler:()=>void;
 constructor(socket:Wire){
  this.socket=socket;this.dataHandler=(b)=>{this.buffer+=b.toString('utf8');if(this.buffer.length>MAX_REPLY||this.lines.length>300){this.fail(Error('Resposta SMTP muito grande.'));socket.destroy();return;}let i:number;while((i=this.buffer.indexOf('\r\n'))>=0){const l=this.buffer.slice(0,i);this.buffer=this.buffer.slice(i+2);if(this.waiter){const fn=this.waiter;this.waiter=null;this.reject=null;fn(l);}else this.lines.push(l);}};
  this.failureHandler=()=>this.fail(Error('Conexão SMTP encerrada.'));
  socket.on('data',this.dataHandler);socket.on('error',this.failureHandler);socket.on('close',this.failureHandler);
 }
 fail(e:Error){this.failed=e;this.reject?.(e);this.waiter=null;this.reject=null;}
 detach(){this.socket.off('data',this.dataHandler);this.socket.off('error',this.failureHandler);this.socket.off('close',this.failureHandler);}
 line():Promise<string>{
  if(this.lines.length)return Promise.resolve(this.lines.shift()!);if(this.failed)return Promise.reject(this.failed);
  return new Promise((resolve,reject)=>{this.waiter=resolve;this.reject=reject;});
 }
 async reply(){
  let code='',text:string[]=[];
  for(let i=0;i<100;i++){const row=await this.line(),m=/^(\d{3})([- ])(.*)$/.exec(row);if(!m||code&&m[1]!==code)throw Error('Resposta SMTP inválida.');code=m[1];text.push(m[3]);if(m[2]===' ')return {code:Number(code),text};}
  throw Error('Resposta SMTP muito longa.');
 }
 async expect(codes:number[],command?:string){if(command!==undefined)this.socket.write(command+'\r\n');const r=await this.reply();if(!codes.includes(r.code))throw Error('Servidor SMTP recusou a operação (código '+r.code+'). Verifique a configuração e senha de aplicativo.');return r;}
}
function connected(socket:Wire,event:'connect'|'secureConnect'){
 return new Promise<void>((resolve,reject)=>{
  const timer=setTimeout(()=>{socket.destroy();reject(Error('Tempo limite de conexão SMTP.'));},12000);
  const fail=()=>{clearTimeout(timer);reject(Error('Não foi possível estabelecer conexão SMTP TLS verificada.'));};
  socket.once('error',fail);socket.once(event,()=>{clearTimeout(timer);socket.off('error',fail);resolve();});
 });
}
const encode=(s:string)=>Buffer.from(s,'utf8').toString('base64');
function noHeaderInjection(s:string){if(/[\r\n\x00]/.test(s))throw Error('Campo de e-mail inválido.');return s;}
function mimeBody(s:string){return encode(s).match(/.{1,76}/g)?.join('\r\n')||'';}
export async function sendSmtp(c:SmtpConfig,body:string,subject='MCA Finance Web — lembrete',testCa?:string){
 // testCa is used only by local hermetic transport tests; production routes never accept a CA override.
 let socket:Wire|undefined,reader:SmtpReader|undefined;
 const opts={host:c.host,port:c.port,servername:c.host,rejectUnauthorized:true,minVersion:'TLSv1.2' as const,...(testCa?{ca:testCa}:{})};
 const start=Date.now(),timer=setTimeout(()=>socket?.destroy(),25000);
 try{
  noHeaderInjection(c.user);noHeaderInjection(c.recipient);noHeaderInjection(subject);
  if(c.mode==='tls'){socket=tlsConnect(opts);reader=new SmtpReader(socket);await connected(socket,'secureConnect');}
  else{socket=tcpConnect({host:c.host,port:c.port});reader=new SmtpReader(socket);await connected(socket,'connect');}
  socket.setTimeout(12000,()=>socket?.destroy());
  await reader.expect([220]);let ehlo=await reader.expect([250],'EHLO mca-finance.local');
  if(c.mode==='starttls'){
   if(!ehlo.text.some(x=>/^STARTTLS(?:\s|$)/i.test(x)))throw Error('Servidor SMTP não oferece STARTTLS. Nenhuma credencial foi enviada.');
   await reader.expect([220],'STARTTLS');reader.detach();const plain=socket;
   socket=tlsConnect({...opts,socket:plain});reader=new SmtpReader(socket);await connected(socket,'secureConnect');socket.setTimeout(12000,()=>socket?.destroy());
   ehlo=await reader.expect([250],'EHLO mca-finance.local');
  }
  if(!(socket as TLSSocket).encrypted||!(socket as TLSSocket).authorized)throw Error('TLS SMTP não autorizado.');
  const auth=ehlo.text.filter(x=>/^AUTH(?:[ =]|$)/i.test(x)).join(' ').toUpperCase();
  if(/\bPLAIN\b/.test(auth)){
   const result=await reader.expect([235,334],'AUTH PLAIN '+encode('\0'+c.user+'\0'+c.password));
   if(result.code===334)await reader.expect([235],encode('\0'+c.user+'\0'+c.password));
  }else if(/\bLOGIN\b/.test(auth)){
   await reader.expect([334],'AUTH LOGIN');await reader.expect([334],encode(c.user));await reader.expect([235],encode(c.password));
  }else throw Error('O SMTP não oferece autenticação PLAIN ou LOGIN protegida por TLS. Use um provedor compatível com senha de aplicativo.');
  await reader.expect([250],'MAIL FROM:<'+c.user+'>');await reader.expect([250,251],'RCPT TO:<'+c.recipient+'>');await reader.expect([354],'DATA');
  const content=['From: <'+c.user+'>','To: <'+c.recipient+'>','Subject: =?UTF-8?B?'+encode(subject)+'?=','Date: '+new Date().toUTCString(),'Message-ID: <'+randomUUID()+'@mca-finance.local>','MIME-Version: 1.0','Content-Type: text/plain; charset=UTF-8','Content-Transfer-Encoding: base64','',mimeBody(body),' .'.trim()].join('\r\n');
  // Base64 body cannot start with a dot, final dot terminates SMTP DATA.
  await reader.expect([250],content);
  // DATA acceptance is success; a failed QUIT must not cause a duplicate.
  try{socket.write('QUIT\r\n');}catch{}
  return {accepted:true,ms:Date.now()-start};
 }finally{clearTimeout(timer);reader?.detach();socket?.destroy();}
}

export type VapidKey={publicKey:string,privateJwk:JsonWebKey};
export type PushSubscription={endpoint:string,keys:{p256dh:string,auth:string}};
const b64=(b:Buffer)=>b.toString('base64url');
function decode(v:any,length:number){if(typeof v!=='string'||!(/^[A-Za-z0-9_-]+={0,2}$/).test(v)||v.length>1100)throw Error('Chave push inválida.');const b=Buffer.from(v,'base64url');if(b.length!==length)throw Error('Chave push inválida.');return b;}
export function makeVapid():VapidKey{
 const {privateKey,publicKey}=generateKeyPairSync('ec',{namedCurve:'prime256v1'}),j=publicKey.export({format:'jwk'});
 return {publicKey:b64(Buffer.concat([Buffer.from([4]),decode(j.x,32),decode(j.y,32)])),privateJwk:privateKey.export({format:'jwk'})};
}
export function validateSubscription(s:any):PushSubscription{
 if(!s||typeof s.endpoint!=='string'||s.endpoint.length>4096)throw Error('Inscrição inválida.');
 let u:URL;try{u=new URL(s.endpoint);}catch{throw Error('Endereço de inscrição inválido.');}
 const host=u.hostname.toLowerCase(),allow=host==='fcm.googleapis.com'||host==='android.googleapis.com'||host==='updates.push.services.mozilla.com'||host==='push.services.mozilla.com'||host==='web.push.apple.com'||host.endsWith('.push.apple.com')||host==='notify.windows.com'||host.endsWith('.notify.windows.com');
 if(!allow||u.protocol!=='https:'||(u.port&&u.port!=='443')||u.username||u.password||u.hash)throw Error('Serviço de notificações do navegador não reconhecido. Use Chrome, Firefox, Edge ou Safari compatível.');
 const key=decode(s.keys?.p256dh,65),auth=decode(s.keys?.auth,16);if(key[0]!==4)throw Error('Chave push inválida.');
 // computeSecret validates that the public point lies on P-256.
 const check=createECDH('prime256v1');check.generateKeys();try{check.computeSecret(key);}catch{throw Error('Chave push inválida.');}
 return {endpoint:u.toString(),keys:{p256dh:b64(key),auth:b64(auth)}};
}
export function encryptPush(s:PushSubscription,payload:Buffer,salt=randomBytes(16),ephemeralPrivate?:Buffer){
 if(payload.length>3993||salt.length!==16)throw Error('Notificação muito grande.');
 const ua=decode(s.keys.p256dh,65),auth=decode(s.keys.auth,16),e=createECDH('prime256v1');
 if(ephemeralPrivate)e.setPrivateKey(ephemeralPrivate);else e.generateKeys();
 const pub=e.getPublicKey(),secret=e.computeSecret(ua);
 const info=Buffer.concat([Buffer.from('WebPush: info\0'),ua,pub]);
 const ikm=Buffer.from(hkdfSync('sha256',secret,auth,info,32));
 const cek=Buffer.from(hkdfSync('sha256',ikm,salt,Buffer.from('Content-Encoding: aes128gcm\0'),16));
 const nonce=Buffer.from(hkdfSync('sha256',ikm,salt,Buffer.from('Content-Encoding: nonce\0'),12));
 const cipher=createCipheriv('aes-128-gcm',cek,nonce);
 const ciphertext=Buffer.concat([cipher.update(Buffer.concat([payload,Buffer.from([2])])),cipher.final(),cipher.getAuthTag()]);
 const header=Buffer.alloc(21);salt.copy(header);header.writeUInt32BE(4096,16);header[20]=pub.length;
 return Buffer.concat([header,pub,ciphertext]);
}
export function vapidAuthorization(endpoint:string,vapid:VapidKey,subject:string,now=Date.now()){
 const claims={aud:new URL(endpoint).origin,exp:Math.floor(now/1000)+3600,sub:subject};
 const jwt=b64(Buffer.from(JSON.stringify({typ:'JWT',alg:'ES256'})))+'.'+b64(Buffer.from(JSON.stringify(claims)));
 const key=createPrivateKey({key:vapid.privateJwk,format:'jwk'});
 const signature=sign('sha256',Buffer.from(jwt),{key,dsaEncoding:'ieee-p1363'});
 return 'vapid t='+jwt+'.'+b64(signature)+', k='+vapid.publicKey;
}
export async function sendPush(subscription:PushSubscription,vapid:VapidKey,subject:string,data:{title:string,body:string,tag:string}){
 const s=validateSubscription(subscription),body=encryptPush(s,Buffer.from(JSON.stringify(data)));
 const r=await fetch(s.endpoint,{method:'POST',headers:{Authorization:vapidAuthorization(s.endpoint,vapid,subject),'Content-Encoding':'aes128gcm','Content-Type':'application/octet-stream',TTL:'3600',Urgency:'normal'},body,signal:AbortSignal.timeout(15000),redirect:'error'});
 try{await r.body?.cancel();}catch{}
 if(r.status===404||r.status===410)return {accepted:false,expired:true,code:r.status};
 if(!r.ok)throw Error('Serviço de push recusou o envio (HTTP '+r.status+').');
 return {accepted:true,expired:false,code:r.status};
}
