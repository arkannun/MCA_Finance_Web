import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {deflateSync} from 'node:zlib';
import {openDb,saveAccount,saveCategory,saveSubcategory,saveAccountType,createTransaction,classificationPreview,classificationApply,all,one,run,getLookups,saveCardCycle} from '../src/db.ts';
import {parseCatalogImage,getCatalogImage,catalogImageMeta} from '../src/catalog-images.ts';
import {catalogDeletionPreview,catalogDelete,catalogCsv} from '../src/catalog-deletion.ts';
import {saveLedgerPreset} from '../src/ledger-presets.ts';
import {BackupManager} from '../src/backups.ts';
const crc=(b:Buffer)=>{let c=0xffffffff;for(const x of b){c^=x;for(let i=0;i<8;i++)c=(c&1)?(c>>>1)^0xedb88320:c>>>1;}return (c^0xffffffff)>>>0;};
const chunk=(type:string,data:Buffer)=>{const x=Buffer.concat([Buffer.from(type),data]),n=Buffer.alloc(4),z=Buffer.alloc(4);n.writeUInt32BE(data.length);z.writeUInt32BE(crc(x));return Buffer.concat([n,x,z]);};
function png(w=2,h=1,extra=false,r=20,raw?:Buffer){
 const head=Buffer.alloc(13);head.writeUInt32BE(w,0);head.writeUInt32BE(h,4);head[8]=8;head[9]=6;
 const data=raw??Buffer.alloc(h*(1+w*4));if(!raw)for(let i=0;i<data.length;i+=1+w*4){for(let j=i+1;j<i+1+w*4;j+=4){data[j]=r;data[j+1]=80;data[j+2]=200;data[j+3]=125;}}
 return 'data:image/png;base64,'+Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',head),...(extra?[chunk('tEXt',Buffer.from('Private\0private metadata'))]:[]),chunk('IDAT',deflateSync(data)),chunk('IEND',Buffer.alloc(0))]).toString('base64');
}
function fixture(t:any){const dir=mkdtempSync(join(tmpdir(),'mca-catalog-')),path=join(dir,'financeiro.db'),db=openDb(path);t.after(()=>{db.close();rmSync(dir,{recursive:true,force:true});});return {db,dir,path};}
test('imagens: PNG validado, metadados removidos, transparência preservada e formatos ativos rejeitados',()=>{
 const p=parseCatalogImage(png(2,1,true));assert.equal(p.width,2);assert.equal(p.height,1);assert.equal(p.png.includes(Buffer.from('private metadata')),false);
 assert.equal(p.revision,parseCatalogImage(png()).revision);
 assert.throws(()=>parseCatalogImage('data:image/svg+xml;base64,PHN2Zz4='),/Imagem inválida/);
 assert.throws(()=>parseCatalogImage(png(257,1)),/Imagem inválida/);
 assert.throws(()=>parseCatalogImage(png(1,1,false,20,Buffer.alloc(100000))),/Imagem inválida/);
 const malformed=Buffer.from(png().slice(22),'base64');malformed[30]^=255;assert.throws(()=>parseCatalogImage('data:image/png;base64,'+malformed.toString('base64')),/Imagem inválida/);
});
test('imagens: criar, editar, preservar e remover em conta/categoria/subcategoria, alterações atômicas',t=>{
 const {db}=fixture(t);const a=saveAccount(db,{nome:'Banco',tipo:1,saldoInicial:'0',image:png()}),c=saveCategory(db,{nome:'Categoria',image:png()}),s=saveSubcategory(db,{nome:'Filha',categoria:c,image:png()});
 assert.equal(getLookups(db).images.accounts[a],parseCatalogImage(png()).revision);assert.ok(getCatalogImage(db,'subcategories',s));assert.ok(getCatalogImage(db,'categories',c));
 saveAccount(db,{nome:'Novo nome',tipo:1,saldoInicial:'0'},a);assert.ok(getCatalogImage(db,'accounts',a));
 assert.throws(()=>saveAccount(db,{nome:'Não salvar',tipo:1,saldoInicial:'0',image:'x'},a),/Imagem inválida/);assert.equal(one(db,'SELECT NomeConta FROM Contas WHERE ContaId=?',a).NomeConta,'Novo nome');
 const count=one(db,'SELECT COUNT(*) n FROM Categorias').n;assert.throws(()=>saveCategory(db,{nome:'Inválida',image:'x'}));assert.equal(one(db,'SELECT COUNT(*) n FROM Categorias').n,count);
 saveSubcategory(db,{nome:'Filha',categoria:c,image:null},s);assert.equal(getCatalogImage(db,'subcategories',s),null);assert.ok(getCatalogImage(db,'categories',c));
 saveCategory(db,{nome:'Categoria',image:png(2,1,false,50)},c);assert.equal(catalogImageMeta(db).categories[c],parseCatalogImage(png(2,1,false,50)).revision);
 assert.throws(()=>getCatalogImage(db,'__proto__',1),/Tipo de imagem/);
});
test('imagens: migração aditiva e backup/restauração preservam imagem sem arquivos externos',async t=>{
 const {db,dir,path}=fixture(t);const c=saveCategory(db,{nome:'Categoria',image:png()});const backup=new BackupManager(dir,false);const first=await backup.create(db);const p=await backup.preview(first.name);
 saveCategory(db,{nome:'Categoria',image:null},c);assert.equal(getCatalogImage(db,'categories',c),null);
 await backup.restore(db,path,{name:p.name,sha256:p.sha256,confirmation:'RESTAURAR'});assert.equal(getCatalogImage(db,'categories',c)?.revision,parseCatalogImage(png()).revision);
 assert.equal(one(db,'PRAGMA foreign_keys').foreign_keys,1);
});
test('imagens: mescla conserva ícone de destino, informa remoção e mantém subcategorias movidas',t=>{
 const {db}=fixture(t);const a=saveCategory(db,{nome:'Origem',image:png()}),b=saveCategory(db,{nome:'Destino',image:png(2,1,false,80)}),s=saveSubcategory(db,{nome:'Filha',categoria:a,image:png()});
 const req={kind:'category',sources:[a],target:b,nome:'Destino'};const p=classificationPreview(db,req);assert.equal(p.imagesDiscarded,1);
 saveCategory(db,{nome:'Origem',image:png(2,1,false,90)},a);assert.throws(()=>classificationApply(db,{...req,fingerprint:p.fingerprint}),/mudaram/);
 classificationApply(db,{...req,fingerprint:classificationPreview(db,req).fingerprint});
 assert.equal(getCatalogImage(db,'categories',a),null);assert.equal(getCatalogImage(db,'categories',b)?.revision,parseCatalogImage(png(2,1,false,80)).revision);assert.ok(getCatalogImage(db,'subcategories',s));assert.equal(one(db,'SELECT CategoriaId FROM SubCategorias WHERE SubCategoriaId=?',s).CategoriaId,b);
});
test('exclusão: somente cadastro livre, confirmação e impressão digital; imagem acompanha exclusão',t=>{
 const {db}=fixture(t),type=saveAccountType(db,{nome:'Tipo customizado'}),a=saveAccount(db,{nome:'Conta livre',tipo:type,saldoInicial:'0',image:png()}),cat=saveCategory(db,{nome:'Categoria livre',image:png()}),sub=saveSubcategory(db,{nome:'Filha livre',categoria:cat,image:png()});
 assert.equal(catalogDeletionPreview(db,'types',type).allowed,false);assert.equal(catalogDeletionPreview(db,'categories',cat).allowed,false);
 const p=catalogDeletionPreview(db,'accounts',a);assert.equal(p.allowed,true);assert.equal(p.hasImage,true);
 assert.throws(()=>catalogDelete(db,'accounts',a,{fingerprint:p.fingerprint,confirmation:'errado'}),/nome/);
 saveAccount(db,{nome:'Conta livre',tipo:type,saldoInicial:'0',image:png(2,1,false,90)},a);assert.throws(()=>catalogDelete(db,'accounts',a,{fingerprint:p.fingerprint,confirmation:p.name}),/prévia/);
 for(const [kind,id] of [['accounts',a],['types',type],['subcategories',sub],['categories',cat]] as const){const p=catalogDeletionPreview(db,kind,id);assert.equal(p.allowed,true);catalogDelete(db,kind,id,{fingerprint:p.fingerprint,confirmation:p.name});}
 assert.equal(getCatalogImage(db,'accounts',a),null);assert.equal(getCatalogImage(db,'categories',cat),null);assert.equal(getCatalogImage(db,'subcategories',sub),null);
 assert.equal(all(db,'PRAGMA foreign_key_check').length,0);
});
test('exclusão: bloqueia saldo, transferências, sugestões, filtros salvos, rateio e FKs externas',t=>{
 const {db}=fixture(t);const a=saveAccount(db,{nome:'Origem',tipo:1,saldoInicial:'10'}),b=saveAccount(db,{nome:'Destino',tipo:1}),c=saveCategory(db,{nome:'Categoria'}),s=saveSubcategory(db,{nome:'Filha',categoria:c});
 assert.ok(catalogDeletionPreview(db,'accounts',a).blockers.some(x=>x.source.includes('Saldo inicial')));
 createTransaction(db,{tipo:3,valor:'5',conta:a,destino:b,categoria:c,subcategoria:s,descricao:'Transferência',competencia:'2020-01',pagamento:'2020-01-01'});
 assert.ok(catalogDeletionPreview(db,'accounts',b).blockers.some(x=>x.source.includes('Lançamentos')));
 assert.equal(catalogDeletionPreview(db,'subcategories',s).allowed,false);
 const free=saveAccount(db,{nome:'Filtro',tipo:1});saveLedgerPreset(db,{name:'Filtro',state:{filters:{account:String(free)},range:'all',display:false}});assert.ok(catalogDeletionPreview(db,'accounts',free).blockers.some(x=>x.source==='Filtros salvos'));
 const sub=saveSubcategory(db,{nome:'Rateio',categoria:c});run(db,'INSERT INTO McaWebConfiguracao(Chave,Valor) VALUES (?,?)','household:2020-01',JSON.stringify({groups:[{subcategories:[sub]}]}));assert.ok(catalogDeletionPreview(db,'subcategories',sub).blockers.some(x=>x.source.includes('rateio')));
 const card=saveAccount(db,{nome:'Cartão',tipo:2});saveCardCycle(db,card,{cutoff:10,due:20});assert.ok(catalogDeletionPreview(db,'accounts',card).blockers.some(x=>x.source.includes('cartão')));
 const unused=saveCategory(db,{nome:'Vínculo externo'});db.exec('CREATE TABLE IntegracaoTeste (Id INTEGER PRIMARY KEY,Ref INTEGER REFERENCES Categorias(CategoriaId) ON DELETE CASCADE)');run(db,'INSERT INTO IntegracaoTeste(Ref) VALUES (?)',unused);assert.equal(catalogDeletionPreview(db,'categories',unused).allowed,false);
 const before=JSON.stringify(all(db,'SELECT * FROM Lancamentos'));assert.throws(()=>catalogDelete(db,'accounts',b,{}),/utilização/);assert.equal(JSON.stringify(all(db,'SELECT * FROM Lancamentos')),before);
});
test('cadastros: exportação CSV separada, proteção de fórmulas e metadado de imagem',t=>{
 const {db}=fixture(t);const a=saveAccount(db,{nome:'=TESTE()',tipo:1,saldoInicial:'-1.23',image:png()});assert.match(catalogCsv(db,'accounts'),/"'=TESTE\(\)"/);assert.match(catalogCsv(db,'accounts'),/"-1,23"/);assert.match(catalogCsv(db,'accounts'),/"Sim"/);assert.ok(!catalogCsv(db,'accounts').includes('base64'));
 const c=saveCategory(db,{nome:'Categoria'});saveSubcategory(db,{nome:'Subcategoria',categoria:c});assert.match(catalogCsv(db,'subcategories'),/"Subcategoria".*"Categoria"/);assert.match(catalogCsv(db,'categories'),/Ícone/);assert.match(catalogCsv(db,'types'),/Tipo de conta/);assert.throws(()=>catalogCsv(db,'unknown'),/inválida/);
});
