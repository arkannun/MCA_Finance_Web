import {resolve,join,dirname} from 'node:path';
import {existsSync,renameSync,rmSync,mkdirSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {root,copyDatabase,tableExists,all,run} from '../src/db.ts';
const source=process.argv[2];
if(!source||!existsSync(source)){console.error('Uso: node scripts/import.ts "C:\\caminho\\financeiro.db"');process.exit(1);}
const dest=resolve(process.env.MCA_DATA_DIR||join(root,'data'),'financeiro.db');
const temp=dest+'.import-'+randomUUID()+'.tmp';
if(existsSync(dest)){console.error('Já existe um banco no destino. Importação bloqueada para evitar sobrescrita.');process.exit(1);}
try{
 mkdirSync(dirname(dest),{recursive:true});
 await copyDatabase(resolve(source),temp);
 const db=new DatabaseSync(temp);
 try{
  db.exec('PRAGMA secure_delete=ON');
  if(tableExists(db,'Configuracoes')){
   const cols=all(db,'PRAGMA table_info(Configuracoes)').map(x=>x.name);
   const sets=['EmailSenhaApp=NULL','TelegramBotToken=NULL','EmailHabilitado=0','TelegramHabilitado=0'].filter(s=>cols.includes(s.split('=')[0]));
   if(sets.length)run(db,'UPDATE Configuracoes SET '+sets.join(','));
  }
  db.exec('VACUUM; PRAGMA journal_mode=DELETE;');
  if(all(db,'PRAGMA quick_check').some(x=>Object.values(x)[0]!=='ok'))throw new Error('Falha na verificação da cópia.');
 }finally{db.close();}
 if(existsSync(dest))throw new Error('Banco de destino surgiu durante a operação.');
 renameSync(temp,dest);
 console.log('Importação concluída na cópia local: '+dest);
 console.log('Configurações de senha/token foram limpas na cópia; nenhuma alteração nos registros do arquivo de origem.');
}catch(e:any){for(const p of [temp,temp+'-wal',temp+'-shm',temp+'-journal'])rmSync(p,{force:true});console.error('Importação interrompida: '+e.message);process.exitCode=1;}
