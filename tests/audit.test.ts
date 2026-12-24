import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {AuditStore,auditRoute,auditSource} from '../src/audit.ts';

function setup(t:any,demo=false){
 const dir=mkdtempSync(join(tmpdir(),'mca-audit-'));const store=new AuditStore(dir,demo);
 t.after(()=>{store.close();rmSync(dir,{recursive:true,force:true});});return {dir,store};
}
test('audit: allowlisted routes cover representative mutations and only sensitive read exports',()=>{
 for(const [method,path,area] of [
  ['POST','/api/login','access'],['POST','/api/transactions/bulk-apply','transactions'],['DELETE','/api/transactions/42','transactions'],
  ['POST','/api/cards/2/advance-apply','cards'],['POST','/api/cards/12/payment-move','cards'],
  ['PUT','/api/vehicles/3/fuel-pending/4','vehicles'],['PUT','/api/vehicles/3/fuel-extra/4','vehicles'],['PUT','/api/works/42/local/3','works'],
  ['PUT','/api/household/rules','household'],['PATCH','/api/investments/pending/23','investments'],['PUT','/api/budgets/alerts','budgets'],
  ['POST','/api/recurrences/generate','recurrences'],['POST','/api/classification/apply','categories'],['GET','/api/report/specialized','reports'],
  ['POST','/api/backups/restore','backups'],['GET','/api/backups/download','backups'],['PUT','/api/notifications/push','notifications'],
  ['DELETE','/api/ledger-presets/01234567-89ab-cdef-0123-456789abcdef','filters'],['GET','/api/audit/export','audit']
 ])assert.equal(auditRoute(method,path)?.area,area,path);
 for(const [method,path] of [['GET','/api/audit'],['GET','/api/dashboard'],['POST','/api/backups/preview'],['POST','/api/transactions/preview'],['POST','/api/transactions/bulk-preview'],['POST','/api/classification/preview'],['POST','/api/vehicles/assign-preview'],['POST','/api/cards/2/advance-preview'],['PUT','/api/transactions/private-text'],['GET','/api/transactions/42'],['POST','/api/nonexistent']])assert.equal(auditRoute(method,path),undefined,path);
 assert.deepEqual(auditRoute('DELETE','/api/transactions/42'),{area:'transactions',action:'Excluir lançamento',reference:42});
 assert.equal(auditRoute('DELETE','/api/transactions/9999999999999999999999')?.reference,undefined);
 assert.equal(auditSource('127.0.0.1'),'local');assert.equal(auditSource('::ffff:127.0.0.1'),'local');assert.equal(auditSource('192.168.1.20'),'lan');
});
test('audit: persisted outcomes, date boundary in São Paulo, ordered filters and CSV',t=>{
 const {store}=setup(t);
 const login=auditRoute('POST','/api/login')!,edit=auditRoute('PUT','/api/transactions/77')!;
 const a=store.begin(login,'local',new Date('2026-12-23T02:59:59Z'));store.finish(a,'rejected',401);
 const b=store.begin(edit,'lan',new Date('2026-12-23T03:00:00Z'));store.finish(b,'ok',200);
 store.finish(b,'failed',500); // cannot overwrite a settled result
 const c=store.begin(edit,'local',new Date('2026-12-23T04:00:00Z'));store.finish(c,'interrupted');
 assert.equal(store.query().total,3);assert.equal(store.query({from:'2026-12-23',to:'2026-12-23'}).total,2);
 assert.equal(store.query({area:'access',result:'rejected'}).items[0].id,a);
 assert.equal(store.query({area:'transactions',source:'lan',result:'ok'}).items[0].reference,77);
 assert.equal(store.query().items[0].result,'interrupted');
 assert.match(store.csv({from:'2026-12-23'}),/Editar lançamento/);assert.doesNotMatch(store.csv({from:'2026-12-23'}),/Entrar no sistema/);
 assert.ok(store.csv().startsWith('\uFEFF'));assert.throws(()=>store.query({from:'2026-02-30'}),/datas válidas/);
 assert.throws(()=>store.query({from:'2026-12-23',to:'2026-12-22'}),/data inicial/);
 assert.throws(()=>store.query({area:'__proto__'}),/inválido/);assert.throws(()=>store.query({page:-2}),/inválida/);
});
test('audit: paging is bounded and no log records are lost',t=>{
 const {store}=setup(t);
 const info=auditRoute('POST','/api/backup')!;
 for(let i=0;i<103;i++){const id=store.begin(info,'local');store.finish(id,'ok',200);}
 const first=store.query(),last=store.query({page:99});
 assert.equal(first.items.length,50);assert.equal(first.items[0].id,103);assert.equal(last.page,3);assert.equal(last.items.length,3);
 assert.equal(last.items.at(-1)?.id,1);assert.equal(store.csv().split('\r\n').length,105);
});
test('audit: separate database, demo isolation and interrupted operations after restart',t=>{
 const dir=mkdtempSync(join(tmpdir(),'mca-audit-isolate-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));
 let real=new AuditStore(dir),demo=new AuditStore(dir,true);
 try{
  real.begin(auditRoute('POST','/api/backups/restore')!,'local');
  demo.automatic('backups','ok');
  assert.equal(real.query().summary.pending,1);assert.equal(demo.query().summary.ok,1);
  assert.ok(existsSync(join(dir,'audit.db')));assert.ok(existsSync(join(dir,'audit-demo.db')));
  real.close();real=new AuditStore(dir);
  assert.equal(real.query().summary.interrupted,1);assert.equal(real.query().summary.pending,0);
  assert.equal(demo.query().items[0].source,'server');
  assert.equal(real.query().items[0].area,'backups');
 }finally{real.close();demo.close();}
});
