// Cryptographic vault; key remains only in memory while the user has unlocked it.
const encoder=new TextEncoder(),decoder=new TextDecoder();
const aad=id=>encoder.encode('mca-offline-v1|'+id);
export async function deriveKey(password,salt){
 if(typeof password!=='string'||password.length<12||password.length>200)throw Error('Use uma senha offline de 12 a 200 caracteres.');
 const material=await crypto.subtle.importKey('raw',encoder.encode(password),'PBKDF2',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:600000},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
export async function seal(key,id,value){
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const data=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad(id)},key,encoder.encode(JSON.stringify(value)));
 return {id,iv,data};
}
export async function unseal(key,record){
 const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:record.iv,additionalData:aad(record.id)},key,record.data);
 return JSON.parse(decoder.decode(bytes));
}
export function openVault(){
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open('mca-offline-v1',1);
  req.onupgradeneeded=()=>req.result.createObjectStore('vault',{keyPath:'id'});
  req.onerror=()=>reject(req.error);req.onblocked=()=>reject(Error('Feche outras abas do modo offline.'));req.onsuccess=()=>resolve(req.result);
 });
}
export function vaultOp(db,mode,op){
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('vault',mode),req=op(tx.objectStore('vault'));
  tx.oncomplete=()=>resolve(req.result);tx.onabort=tx.onerror=()=>reject(tx.error||req.error||Error('Falha no armazenamento local.'));
 });
}
