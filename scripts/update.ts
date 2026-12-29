import {existsSync,readFileSync,mkdirSync,copyFileSync,rmSync,statSync} from 'node:fs';
import {resolve,join,dirname,relative,isAbsolute} from 'node:path';
import {randomUUID} from 'node:crypto';
import {connect} from 'node:net';
import {root,copyDatabase} from '../src/db.ts';
const target=process.argv[2]&&resolve(process.argv[2]);
if(!target){console.error('Informe a pasta da versão instalada, por exemplo G:\\MCA Finance Web.');process.exit(1);}
const rel=relative(root,target);
if(!rel||(!rel.startsWith('..')&&!isAbsolute(rel))){console.error('Extraia esta atualização em uma pasta separada da instalação antiga.');process.exit(1);}
const list=['.gitignore','package.json','README.md','DEMONSTRACAO.bat','IMPORTAR_DADOS.bat','INICIAR_LOCAL.bat','INICIAR_REDE.bat','INSTALAR.bat','TESTAR.bat','ATUALIZAR.bat','docs/ROADMAP.md','docs/RECURSOS.md','public/app.js','public/index.html','public/style.css','scripts/import.ts','scripts/update.ts','src/db.ts','src/schema.sql','src/server.ts','src/investments.ts','src/market.ts','src/works.ts','src/vehicle-schema.ts','src/vehicles.ts','src/household.ts','tests/api.test.ts','tests/finance.test.ts','tests/investments.test.ts','tests/market.test.ts','tests/ui.test.ts','tests/works.test.ts','tests/vehicles.test.ts','tests/household.test.ts','src/backups.ts','src/notifications.ts','src/delivery.ts','src/local-config.ts','public/sw.js','public/manifest.webmanifest','public/icon-192.png','public/icon-512.png','scripts/configurar-https.ps1','CONFIGURAR_HTTPS.bat','INICIAR_REDE_HTTPS.bat','tests/backups.test.ts','tests/notifications.test.ts','src/report-export.ts','src/report-pdf.ts','tests/reports.test.ts','src/specialized-pdf.ts','tests/specialized-pdf.test.ts','src/balance-history.ts','tests/balance-history.test.ts','src/audit.ts','tests/audit.test.ts','src/ledger-presets.ts','tests/ledger.test.ts','src/catalog-images.ts','src/catalog-deletion.ts','tests/catalog.test.ts','src/diagnostics.ts','tests/release.test.ts','docs/HOMOLOGACAO.md','src/monthly-summary.ts','public/offline.html','public/offline.js','public/offline-core.js','public/installment-preview.js','public/card-cycle.js','public/br-dates.js','public/offline.css','tests/offline-monthly.test.ts','tests/card-external-payment.test.ts','tests/br-dates.test.ts'];
let backupFolder='';const copied:string[]=[];const existed=new Set<string>();
try{
 const old=JSON.parse(readFileSync(join(target,'package.json'),'utf8'));
 if(old.name!=='mca-finance-web'||!['0.1.0','0.2.0','0.3.0','0.4.0','0.5.0','0.6.0','0.6.1','0.7.0','0.8.0','0.9.0','0.10.0','0.11.0','0.12.0','0.13.0','0.14.0','0.15.0','0.16.0','0.17.0','0.18.0','0.19.0','0.20.0','0.21.0','1.0.0','1.1.0','1.2.0','1.3.0','1.3.1','1.3.2','1.3.3','1.3.4','1.3.5','1.3.6','1.3.7','1.3.8','1.3.9','1.3.10','1.3.11','1.3.12','1.3.13'].includes(old.version)||!existsSync(join(target,'INICIAR_LOCAL.bat')))throw new Error('Instalação MCA Finance Web v0.1.0, v0.2.0, v0.3.0, v0.4.0, v0.5.0, v0.6.0, v0.6.1, v0.7.0, v0.8.0, v0.9.0, v0.10.0, v0.11.0, v0.12.0, v0.13.0 v0.14.0 v0.15.0, v0.16.0, v0.17.0 v0.18.0 v0.19.0, v0.20.0, v0.21.0 v1.0.0 v1.1.0, v1.2.0, v1.3.0, v1.3.1, v1.3.2, v1.3.3, v1.3.4, v1.3.5, v1.3.6, v1.3.7, v1.3.8, v1.3.9, v1.3.10, v1.3.11, v1.3.12 ou v1.3.13 não identificada.');
 for(const p of list)if(!existsSync(join(root,p)))throw new Error('Pacote incompleto: '+p);
 // Refuse overwrite while the usual local server port is still responding.
 const listening=await new Promise<boolean>(resolve=>{const socket=connect({host:'127.0.0.1',port:Number(process.env.MCA_PORT||8787)});socket.once('connect',()=>{socket.destroy();resolve(true);});socket.once('error',()=>resolve(false));socket.setTimeout(1200,()=>{socket.destroy();resolve(false);});});
 if(listening)throw Error('Servidor na porta local ainda ativo (HTTP ou HTTPS). Feche a janela do servidor.');
 backupFolder=join(target,'data','atualizacoes',new Date().toISOString().replaceAll(':','-')+'-'+randomUUID().slice(0,6));
 mkdirSync(backupFolder,{recursive:true});
 for(const dbname of ['financeiro.db','demo.db']){
  const p=join(target,'data',dbname);if(existsSync(p)){console.log('Criando backup consistente de '+dbname+'...');await copyDatabase(p,join(backupFolder,dbname));}
 }
 for(const p of list){const original=join(target,p);if(existsSync(original)){if(!statSync(original).isFile())throw new Error('Destino não é arquivo: '+p);existed.add(p);const dest=join(backupFolder,'codigo',p);mkdirSync(dirname(dest),{recursive:true});copyFileSync(original,dest);}}
 for(const p of list){const dest=join(target,p);mkdirSync(dirname(dest),{recursive:true});copied.push(p);copyFileSync(join(root,p),dest);}
 console.log('Atualização concluída sem substituir os bancos nem o auth.json.');
 console.log('Backup local em: '+backupFolder);
 console.log('Inicie novamente a aplicação pela pasta de instalação antiga.');
}catch(e:any){
 console.error('Atualização interrompida: '+e.message);
 // Best-effort rollback of code only; never alter any database or authentication file.
 for(const p of copied.reverse()){try{if(existed.has(p))copyFileSync(join(backupFolder,'codigo',p),join(target,p));else rmSync(join(target,p),{force:true});}catch{console.error('Revise manualmente: '+p);}}
 if(backupFolder)console.log('Backup parcial/completo: '+backupFolder);
 process.exitCode=1;
}
