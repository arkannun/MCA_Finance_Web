import {existsSync,readFileSync,writeFileSync,mkdirSync,renameSync,rmSync,chmodSync} from 'node:fs';
import {dirname} from 'node:path';
import {randomUUID} from 'node:crypto';
// Local configuration is outside the financial database and never included in
// the ZIP or financial backup download. Atomic writes avoid partial settings.
export function readLocal<T>(file:string,fallback:T):T{
 if(!existsSync(file))return fallback;
 return JSON.parse(readFileSync(file,'utf8')) as T;
}
export function writeLocal(file:string,value:any){
 mkdirSync(dirname(file),{recursive:true,mode:0o700});const tmp=file+'.'+randomUUID()+'.tmp';
 try{writeFileSync(tmp,JSON.stringify(value,null,2),{mode:0o600,flag:'wx'});renameSync(tmp,file);try{chmodSync(file,0o600);}catch{}}
 finally{rmSync(tmp,{force:true});}
}
export function clock(now=new Date()){
 const s=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(now);
 return {date:s.slice(0,10),time:s.slice(11,16)};
}
