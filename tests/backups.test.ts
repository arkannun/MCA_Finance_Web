import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync,appendFileSync,writeFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {Readable} from 'node:stream';
import {openDb,one,run} from '../src/db.ts';
import {BackupManager} from '../src/backups.ts';
const fixture=(t:any)=>{const dir=mkdtempSync(join(tmpdir(),'mca-backups-')),path=join(dir,'financeiro.db'),db=openDb(path),bk=new BackupManager(dir,false);t.after(()=>{db.close();rmSync(dir,{recursive:true,force:true});});return {dir,path,db,bk};};
test('backup online e restauração consistente, cópia prévia e autenticação preservada',async t=>{
 const {dir,path,db,bk}=fixture(t);writeFileSync(join(dir,'auth.json'),'sentinel');const first=await bk.create(db);const p=await bk.preview(first.name);assert.equal(p.transactions,0);
 run(db,"INSERT INTO Contas(NomeConta,TipoContaId,SaldoInicial) VALUES('Após backup',1,0)");assert.equal(one(db,'SELECT COUNT(*) n FROM Contas').n,1);
 await assert.rejects(bk.restore(db,path,{name:p.name,sha256:'wrong',confirmation:'RESTAURAR'}));
 const result=await bk.restore(db,path,{name:p.name,sha256:p.sha256,confirmation:'RESTAURAR'});assert.equal(one(db,'SELECT COUNT(*) n FROM Contas').n,0);assert.equal((await bk.preview(result.previous)).accounts,1);assert.equal(readFileSync(join(dir,'auth.json'),'utf8'),'sentinel');
});
test('importação segura, origem desconhecida, arquivo adulterado e travessia bloqueada',async t=>{
 const {path,db,bk}=fixture(t);const source=await bk.create(db);const added=await bk.importStream(Readable.from([readFileSync(bk.path(source.name))]));const p=await bk.preview(added.name);assert.equal(p.mode,'unknown');
 await assert.rejects(bk.restore(db,path,{name:p.name,sha256:p.sha256,confirmation:'RESTAURAR'}),/origem/);
 await assert.rejects(bk.importStream(Readable.from([Buffer.from('not a database')])),/SQLite/);
 appendFileSync(bk.path(source.name),'tamper');await assert.rejects(bk.preview(source.name),/modificado/);assert.throws(()=>bk.path('../financeiro.db'));
});
test('backup diário, retenção apenas automática, ambientes separados',async t=>{
 const {dir,db,bk}=fixture(t);const manual=await bk.create(db);bk.savePolicy({enabled:true,time:'02:00',retentionDays:1});
 const a=await bk.tick(db,new Date('2026-12-01T05:01:00Z'));assert.ok(a);assert.equal(await bk.tick(db,new Date('2026-12-01T08:00:00Z')),null);
 const side=bk.path(a.name)+'.json',meta=JSON.parse(readFileSync(side,'utf8'));meta.created='2026-12-01T05:01:00Z';writeFileSync(side,JSON.stringify(meta));
 await bk.tick(db,new Date('2026-12-04T05:01:00Z'));assert.equal(existsSync(join(bk.folder,a.name)),false);assert.ok(existsSync(bk.path(manual.name)));assert.equal(new BackupManager(dir,true).list().items.length,0);
});
