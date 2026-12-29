import {cardCycleSuggestion} from './card-cycle.js';
import {wireInstallmentPreview} from './installment-preview.js';
import {deriveKey,seal,unseal,openVault,vaultOp} from './offline-core.js';
const $=id=>document.getElementById(id);
const day=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'});
const brl=v=>Number(v).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
let db,key,profile,busy=false,syncing=false,ready=false,epoch=0,manualCompetence=false,manualFuelDate=false;
const say=(s,bad=false)=>{$('message').textContent=s;$('message').className=bad?'error':'success';};
const state=s=>{$('state').textContent=s;};
const get=id=>vaultOp(db,'readonly',s=>s.get(id));
const entries=()=>vaultOp(db,'readonly',s=>s.getAll());
const put=record=>vaultOp(db,'readwrite',s=>s.put(record));
const remove=id=>vaultOp(db,'readwrite',s=>s.delete(id));
const pending=async()=>{const activeKey=key;return Promise.all((await entries()).filter(x=>x.id!=='profile').map(x=>unseal(activeKey,x)));};
async function request(path,body){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),7000);
 try{
  const res=await fetch('/api'+path,{method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',cache:'no-store',signal:controller.signal,...(body===undefined?{}:{body:JSON.stringify(body)})});
  const data=await res.json();if(!res.ok){const e=Error(data.error||'Servidor indisponível.');e.status=res.status;throw e;}return data;
 }finally{clearTimeout(timer);}
}
function show(which){for(const id of ['setup','unlock','workspace'])$(id).hidden=id!==which;}
function options(el,items,optional=false){const old=el.value;el.replaceChildren();if(optional)el.add(new Option('Sem subcategoria',''));else el.add(new Option('Selecione',''));for(const item of items)el.add(new Option(item.name,String(item.id)));if([...el.options].some(x=>x.value===old))el.value=old;}
const isFuel=s=>/^(combustivel|combustiveis|abastecimento|abastecimentos|gasolina|etanol|alcool|diesel|gnv)(\b|$)/.test(String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim());
function catalog(){const c=profile.catalog;options($('account'),c.accounts);options($('destination'),c.accounts);options($('category'),c.categories);subcategories();refreshCompetence();$('profile-info').textContent=(c.mode==='demo'?'DEMONSTRAÇÃO — ':'')+'Cadastros atualizados em '+c.today.split('-').reverse().join('/');}
function fuelVisibility(){const el=$('fuel');el.hidden=$('type').value!=='2'||!(isFuel($('category').selectedOptions[0]?.text)||isFuel($('subcategory').selectedOptions[0]?.text));el.querySelectorAll('input,select').forEach(input=>input.disabled=el.hidden);}
function subcategories(){options($('subcategory'),profile.catalog.subcategories.filter(x=>String(x.parent)===$('category').value),true);fuelVisibility();}
function typeChange(){$('destination-label').hidden=$('type').value!=='3';$('destination').required=$('type').value==='3';fuelVisibility();}
const refreshInstallments=wireInstallmentPreview($('amount'),$('installments'),$('installment-preview'));
function refreshCompetence(){
 const card=(profile?.catalog?.cardCycles||[]).find(a=>String(a.id)===$('account').value);
 if(!manualCompetence){
  if(card?.cycle)$('competence').value=cardCycleSuggestion(card.cycle,day()).period;
  else if($('payment').value)$('competence').value=$('payment').value.slice(0,7);
 }
 $('offline-competence-hint').textContent=manualCompetence?'Competência definida manualmente.':card?.cycle?'Sugerida pelo fechamento (dia '+card.cycle.cutoff+'). Edite se precisar.':card?'Configure o ciclo no servidor e sincronize.':profile&&!profile.catalog.cardCycles?'Mês do pagamento. Sincronize para obter os ciclos dos cartões.':'Definida pelo mês do pagamento.';
}
function syncFuelDate(){if(!manualFuelDate)$('fuel-date').value=$('payment').value;}
function resetOfflineFuel(){manualFuelDate=false;syncFuelDate();$('odometer').value='';$('liters').value='';$('fuel-type').value='Etanol';$('full').value='yes';}
function dates(){refreshInstallments();manualCompetence=false;$('payment').value=day();refreshCompetence();resetOfflineFuel();}
$('type').onchange=typeChange;$('category').onchange=subcategories;$('subcategory').onchange=fuelVisibility;$('account').onchange=refreshCompetence;$('competence').onchange=()=>{manualCompetence=true;refreshCompetence();};$('payment').onchange=()=>{refreshCompetence();syncFuelDate();};$('fuel-date').onchange=()=>{manualFuelDate=true;};
async function renderQueue(){
 if(!key)return;const gen=epoch,items=await pending();if(gen!==epoch||!key)return;
 $('count').textContent=items.length;$('reset').disabled=items.length>0||busy||syncing;
 const queue=$('queue');queue.replaceChildren();
 if(!items.length){const p=document.createElement('p');p.textContent='Nenhum lançamento pendente.';queue.append(p);}
 for(const item of items.sort((a,b)=>a.payload.createdAt.localeCompare(b.payload.createdAt))){
  const t=item.payload.transaction,row=document.createElement('div');row.className='queue-entry';const title=document.createElement('div'),desc=document.createElement('strong'),value=document.createElement('strong');desc.textContent=t.descricao;value.textContent=brl(t.valor);title.append(desc,value);const meta=document.createElement('p');meta.textContent=t.contaNome+' · '+t.competencia.split('-').reverse().join('/')+' · '+t.parcelas+' parcela(s)';const status=document.createElement('small');status.className='pending';status.textContent=item.error?'Pendente: '+item.error:'Aguardando confirmação do servidor';row.append(title,meta,status);const cancel=document.createElement('button');cancel.type='button';cancel.className='secondary';cancel.textContent='Cancelar pendência';cancel.disabled=busy||syncing;cancel.onclick=()=>void cancelPending(item);row.append(cancel);queue.append(row);
 }
}
async function cancelPending(item){
 if(busy||syncing||!key)return;
 if(!confirm('Cancelar esta pendência? Se ela já estiver no banco, será mantida e poderá ser editada no sistema principal.'))return;
 busy=true;try{
 const {clientId,databaseId,mode}=item.payload;
 const ack=await request('/offline/cancel',{clientId,databaseId,mode});
 if(ack.clientId!==clientId||ack.databaseId!==databaseId||!(ack.cancelled===true||ack.cancelled===false&&Array.isArray(ack.ids)&&ack.ids.length))throw Error('Confirmação inválida.');
 await remove(clientId);say(ack.cancelled?'Pendência cancelada no servidor. Você pode lançar novamente, se necessário.':'O lançamento já estava gravado. Edite-o no sistema principal, se necessário.');
 }catch(e){say(e.status===401?'Entre no servidor para cancelar com segurança.':'Não foi possível confirmar o cancelamento; a pendência foi mantida.',true);if(e.status===401)$('login-form').hidden=false;}
 finally{busy=false;await renderQueue();}
}
async function unlock(newKey,p){epoch++;key=newKey;profile=p;show('workspace');catalog();dates();typeChange();await renderQueue();state('Modo offline desbloqueado. Você já pode registrar compras.');setTimeout(()=>void sync(),0);}
async function initialize(){
 try{
  if(!globalThis.isSecureContext||!crypto.subtle||!navigator.serviceWorker||!window.indexedDB)throw Error('Modo offline exige HTTPS com certificado confiável ou localhost. Abra pelo endereço seguro do servidor.');
  // Existing activated service worker serves the offline page even when the PC is unreachable.
  const base=new URL('./',import.meta.url).pathname;
  const release=base.match(/^\/assets\/([^/]+)\/$/)?.[1];
  const hasAssets=async()=>{
   const cache=release?await caches.open('mca-offline-'+release):caches;
   const paths=['/offline.html',...['offline.js','offline-core.js','offline.css','installment-preview.js','card-cycle.js','br-dates.js'].map(name=>base+name)];
   return (await Promise.all(paths.map(path=>cache.match(path)))).every(Boolean);
  };
  const existing=await navigator.serviceWorker.getRegistration('/');
  if(!existing?.active||!await hasAssets()){
   const registration=await navigator.serviceWorker.register('/sw.js',{updateViaCache:'none'});
   registration.update().catch(()=>{});
   for(let i=0;i<48&&!await hasAssets();i++)await new Promise(r=>setTimeout(r,250));
  }
  const timeout=new Promise((_,reject)=>setTimeout(()=>reject(Error('Não foi possível preparar a página offline. Conecte ao servidor e tente novamente.')),12000));
  await Promise.race([navigator.serviceWorker.ready,timeout]);
  if(!await hasAssets())throw Error('O aplicativo offline ainda não foi armazenado. Atualize a página conectado ao servidor.');
  db=await openVault();ready=true;const record=await get('profile');show(record?'unlock':'setup');state(record?'Dispositivo preparado para lançar sem conexão.':'Conecte ao servidor para ativar o modo offline.');
 }catch(e){state(e.message);say('Não é possível salvar com segurança neste dispositivo.',true);}
}
$('setup-form').onsubmit=async e=>{e.preventDefault();if(!ready||busy)return;busy=true;const button=e.submitter;button.disabled=true;try{
 const pwd=$('setup-password').value;if(pwd!==$('setup-confirm').value)throw Error('As senhas não coincidem.');
 const c=await request('/offline/catalog'),salt=crypto.getRandomValues(new Uint8Array(16)),k=await deriveKey(pwd,salt),p={catalog:c};const record=await seal(k,'profile',p);
 await vaultOp(db,'readwrite',s=>s.add({...record,salt}));
 $('setup-form').reset();const persistent=await navigator.storage?.persist?.().catch(()=>false);busy=false;await unlock(k,p);say(persistent?'Dispositivo preparado.':'Dispositivo preparado. O navegador ainda pode limpar dados sob pressão de armazenamento.');
 }catch(e){say(e.status===401?'Entre no sistema principal e volte a esta página para ativar.':e.message,true);}finally{busy=false;button.disabled=false;}
};
$('unlock-form').onsubmit=async e=>{e.preventDefault();if(!ready||busy)return;busy=true;e.submitter.disabled=true;try{const r=await get('profile'),k=await deriveKey($('unlock-password').value,r.salt),p=await unseal(k,r);$('unlock-form').reset();busy=false;await unlock(k,p);}catch{say('Senha offline incorreta ou armazenamento danificado.',true);}finally{busy=false;e.submitter.disabled=false;}};
$('lock').onclick=()=>{if(busy||syncing){say('Aguarde a operação atual antes de bloquear.',true);return;}epoch++;key=profile=null;$('entry-form').reset();refreshInstallments();$('queue').replaceChildren();$('profile-info').textContent='';for(const id of ['account','destination','category','subcategory'])$(id).replaceChildren();$('server-password').value='';$('login-form').hidden=true;show('unlock');say('');state('Modo offline bloqueado.');};
function resetOfflineEntry(t){
 $('description').value='';$('amount').value='';$('type').value='2';$('destination').value='';$('category').value='';subcategories();$('subcategory').value='';$('installments').value='1';$('notes').value='';
 $('payment').value=t.pagamento;$('competence').value=t.competencia;$('account').value=t.conta;resetOfflineFuel();typeChange();refreshInstallments();$('description').focus();
}
$('entry-form').onsubmit=async e=>{e.preventDefault();if(!key||busy)return;busy=true;$('save').disabled=true;try{
 const valor=$('amount').value.trim().replace(',','.');if(!/^\d+(\.\d{1,2})?$/.test(valor)||Number(valor)<=0||Number(valor)>10000000000)throw Error('Informe um valor válido, com até duas casas decimais.');
 const parcelas=Number($('installments').value);if(!Number.isInteger(parcelas)||parcelas<1||parcelas>360||Math.round(Number(valor)*100)<parcelas)throw Error('Quantidade ou valor por parcela inválido.');
 const c=$('account'),dest=$('destination'),category=$('category'),sub=$('subcategory'),tipo=Number($('type').value);
 if(tipo===3&&c.value===dest.value)throw Error('As contas de origem e destino devem ser diferentes.');
 const t={tipo,valor,descricao:$('description').value.trim(),conta:c.value,contaNome:c.selectedOptions[0]?.text,destino:tipo===3?dest.value:null,destinoNome:tipo===3?dest.selectedOptions[0]?.text:null,categoria:category.value,categoriaNome:category.selectedOptions[0]?.text,subcategoria:sub.value,subcategoriaNome:sub.value?sub.selectedOptions[0]?.text:null,pagamento:$('payment').value,competencia:$('competence').value,parcelas,observacao:$('notes').value.trim()};
 if(!t.descricao)throw Error('Informe a descrição.');
 if(!$('fuel').hidden&&$('fuel-date').value>day())throw Error('Informe a data real do abastecimento, não uma data futura.');
 if(!$('fuel').hidden)t.fuelCapture={date:$('fuel-date').value||day(),odometer:$('odometer').value||null,liters:$('liters').value||null,fuel:$('fuel-type').value,full:$('full').value===''?null:$('full').value==='yes'};
 const payload={databaseId:profile.catalog.databaseId,mode:profile.catalog.mode,clientId:crypto.randomUUID(),createdAt:new Date().toISOString(),transaction:t};
 const record=await seal(key,payload.clientId,{payload});await vaultOp(db,'readwrite',s=>s.add(record));
 resetOfflineEntry(t);say('Lançamento salvo neste dispositivo. Pronto para o próximo.');await renderQueue();
 }catch(e){say(e.message,true);}finally{busy=false;$('save').disabled=false;}
 void sync();
};
async function sync(){
 if(!key||syncing||busy||document.hidden)return;syncing=true;const gen=epoch;
 $('sync').disabled=true;$('reset').disabled=true;
 try{
  const c=await request('/offline/catalog');if(c.databaseId!==profile.catalog.databaseId||c.mode!==profile.catalog.mode)throw Error('Banco diferente do preparado. Nenhum lançamento será enviado.');
  $('login-form').hidden=true;
  let sent=0;const items=await pending();
  for(const item of items){
   try{
    const ack=await request('/offline/sync',item.payload);
    if(ack.clientId!==item.payload.clientId||ack.databaseId!==item.payload.databaseId||!Array.isArray(ack.ids)||!ack.ids.length)throw Error('Confirmação inválida; registro mantido no dispositivo.');
    await remove(item.payload.clientId);sent++;
   }catch(e){
    if(!e.status||e.status===401||e.status>=500)throw e;
    await put(await seal(key,item.payload.clientId,{...item,error:e.message}));
   }
  }
  if(epoch===gen){const r=await get('profile');const changed=JSON.stringify(profile.catalog)!==JSON.stringify(c);if(changed){profile={catalog:c};await put({...await seal(key,'profile',profile),salt:r.salt});catalog();}$('sync-state').textContent=sent?sent+' registro(s) confirmado(s) pelo servidor.':'Servidor conectado. Fila verificada.';if(sent)say(sent+' lançamento(s) sincronizado(s).');}
 }catch(e){if(epoch===gen){$('sync-state').textContent=e.status===401?'Entre no servidor para sincronizar.':e.status===400?e.message:'Sem confirmação do servidor. As pendências continuam salvas.';$('login-form').hidden=e.status!==401;}}
 finally{syncing=false;$('sync').disabled=false;if(epoch===gen)await renderQueue().catch(e=>say(e.message,true));}
}
$('sync').onclick=()=>void sync();
$('login-form').onsubmit=async e=>{e.preventDefault();if(busy||syncing)return;busy=true;try{await request('/login',{password:$('server-password').value});$('login-form').reset();$('login-form').hidden=true;busy=false;await sync();}catch(e){say(e.message,true);}finally{busy=false;$('server-password').value='';}};
$('reset').onclick=async()=>{if(busy||syncing||!key)return;if((await pending()).length){say('Sincronize todas as pendências primeiro.',true);return;}if(!confirm('Desativar a preparação offline deste dispositivo?'))return;busy=true;try{await remove('profile');epoch++;key=profile=null;show('setup');state('Dispositivo não preparado.');say('Modo offline desativado.');}catch(e){say(e.message,true);}finally{busy=false;}};
window.addEventListener('online',()=>void sync());document.addEventListener('visibilitychange',()=>{if(!document.hidden)void sync();});setInterval(()=>{if(key&&!document.hidden)void sync();},25000);
void initialize();
