import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {ruleDeletionPreview,ruleDeletionApply,saveBudget,openDb,saveAccount,saveCategory,saveSubcategory,createTransaction,createRecurrence,generateRecurrences,saveAutomaticRule,automaticRules,findSuggestions,duplicateSuggestionGroups,suggestionMergePreview,suggestionMergeApply,legacyTransferPreview,legacyTransferApply,financialReport,accountBalances,all,one,run,localDate,listRecurrences,updateTransaction} from '../src/db.ts';
import {ledgerReview,ledgerReviewCsv,balanceHistory} from '../src/balance-history.ts';
import {systemDiagnostics} from '../src/diagnostics.ts';
import {auditRoute} from '../src/audit.ts';
function fixture(t:any){
 const dir=mkdtempSync(join(tmpdir(),'mca-release-')),db=openDb(join(dir,'financeiro.db'));t.after(()=>{db.close();rmSync(dir,{recursive:true,force:true});});
 const a=saveAccount(db,{nome:'Banco A',tipo:1,saldoInicial:'1000'}),b=saveAccount(db,{nome:'Banco B',tipo:1,saldoInicial:'100'}),cat=saveCategory(db,{nome:'Categoria'});
 const tx={tipo:2,valor:'120.00',conta:a,categoria:cat,descricao:'Despesa teste',competencia:'2026-01',pagamento:'2026-01-31',sugerir:false};
 return {db,a,b,cat,tx};
}
test('1.0 recorrência integrada: uma operação cria lançamento e regra, mantém competência, vincula transferência e não duplica geração',t=>{
 const {db,a,b,tx}=fixture(t);
 const [id]=createTransaction(db,{...tx,recorrencia:{frequencia:3,dia:31}});
 const [rule]=listRecurrences(db);assert.equal(rule.LancamentoOrigemId,id);assert.equal(rule.Ocorrencias,1);assert.equal(one(db,'SELECT Recorrente FROM Lancamentos WHERE LancamentoId=?',id).Recorrente,1);
 const ids=createTransaction(db,{...tx,descricao:'Reserva',tipo:3,conta:a,destino:b,recorrencia:{frequencia:4,dia:20,mes:2}});
 assert.equal(ids.length,2);assert.equal(one(db,'SELECT Recorrente FROM Lancamentos WHERE LancamentoId=?',ids[1]).Recorrente,1);
 const result=generateRecurrences(db,['2026-01','2026-02']);assert.equal(result.generated,2);assert.equal(result.entries,3);assert.equal(result.warnings.length,0);
 assert.equal(one(db,"SELECT DataPagamento FROM Lancamentos WHERE Descricao='Despesa teste' AND Mes=2").DataPagamento,'2026-02-28');
 assert.equal(generateRecurrences(db,['2026-02']).generated,0);
});
test('1.0 recorrência integrada: parâmetros inválidos ou combinação parcelada/ciclo fazem rollback inclusive das sugestões',t=>{
 const {db,tx}=fixture(t);
 const count=()=>[one(db,'SELECT COUNT(*) n FROM Lancamentos').n,one(db,'SELECT COUNT(*) n FROM Recorrentes').n,automaticRules(db).length];
 const before=count();
 for(const change of [{recorrencia:{frequencia:9,dia:1}},{parcelas:2,recorrencia:{frequencia:3,dia:1}},{recorrencia:[]}]){
  assert.throws(()=>createTransaction(db,{...tx,sugerir:true,...change}));assert.deepEqual(count(),before);
 }
 assert.throws(()=>createTransaction(db,{...tx,recorrencia:{frequencia:3,dia:1}},{payDate:()=>tx.pagamento,onCreated:()=>{}}));assert.deepEqual(count(),before);
});
test('1.0 sugestões: busca de palavras sem acentos, prioridade por uso salvo, não grava busca e evita sufixos parcelados',t=>{
 const {db,a,b,cat,tx}=fixture(t);
 const old=saveAutomaticRule(db,{descricao:'Café especial',tipo:2,categoria:cat,conta:a}),newer=saveAutomaticRule(db,{descricao:'Café da manhã',tipo:2,categoria:cat,conta:b});
 assert.equal(findSuggestions(db,'cafe')[0].CategoriaAutomaticaId,newer);
 assert.equal(findSuggestions(db,'especial cafe')[0].CategoriaAutomaticaId,old);
 assert.equal(one(db,'SELECT COUNT(*) n FROM McaSugestaoUso').n,0);
 createTransaction(db,{...tx,descricao:'Café especial',sugerir:false,suggestionId:old});
 assert.equal(findSuggestions(db,'cafe')[0].CategoriaAutomaticaId,old);
 assert.equal(automaticRules(db).find(x=>x.CategoriaAutomaticaId===old).ContaId,a);
 createTransaction(db,{...tx,descricao:'Compra - Parcela 2/8',sugerir:true});
 assert.equal(automaticRules(db).length,2);
});
test('1.0 sugestões: mescla formas acentuadas distintas com confirmação, escolhe destino e não altera lançamentos',t=>{
 const {db,a,b,cat,tx}=fixture(t);
 const keep=saveAutomaticRule(db,{descricao:'Café',tipo:2,categoria:cat,conta:a}),other=saveAutomaticRule(db,{descricao:'Cafe',tipo:1,categoria:cat,conta:b});
 const [id]=createTransaction(db,tx);const before=one(db,'SELECT * FROM Lancamentos WHERE LancamentoId=?',id);
 assert.equal(duplicateSuggestionGroups(db).length,1);
 const p=suggestionMergePreview(db,{target:keep,sources:[other]});assert.equal(p.conflicts,1);
 assert.throws(()=>suggestionMergeApply(db,{...p,confirmation:'errada'}),/Confirmação/);
 saveAutomaticRule(db,{descricao:'Cafe',tipo:2,categoria:cat,conta:b},other);
 assert.throws(()=>suggestionMergeApply(db,{...p,confirmation:'Café'}),/Confirmação/);
 const next=suggestionMergePreview(db,{target:keep,sources:[other]});suggestionMergeApply(db,{...next,confirmation:'Café'});
 assert.equal(automaticRules(db).length,1);assert.equal(automaticRules(db)[0].ContaId,a);assert.deepEqual(one(db,'SELECT * FROM Lancamentos WHERE LancamentoId=?',id),before);
});
function single(db:any,tx:any,b:number){
 const [id,other]=createTransaction(db,{...tx,tipo:3,destino:b});
 run(db,'UPDATE Lancamentos SET LancamentoVinculadoId=NULL,TransferenciaGrupoId=NULL WHERE LancamentoId=?',id);
 run(db,'DELETE FROM Lancamentos WHERE LancamentoId=?',other);return id;
}
test('1.0 regularização: segunda linha vinculada não altera saldos, totais, histórico nem revisão',t=>{
 const {db,tx,b}=fixture(t);const id=single(db,tx,b);
 const snaps=()=>({balances:accountBalances(db).map(x=>[x.ContaId,x.saldo,x.projetado]),summary:balanceHistory(db,{base:'competencia',from:'2026-01',to:'2026-01',scope:'all'}).sum,report:financialReport(db,{inicio:'2026-01',fim:'2026-01'}).summary});
 const before=snaps(),original=one(db,'SELECT * FROM Lancamentos WHERE LancamentoId=?',id),p=legacyTransferPreview(db,id);
 assert.equal(p.allowed,true,p.blockers.join(';'));assert.equal(ledgerReview(db).counts.unlinked,1);
 assert.throws(()=>legacyTransferApply(db,id,{...p,confirmation:'0'}),/prévia/);
 const r=legacyTransferApply(db,id,{...p,confirmation:String(id)});assert.equal(r.id,id);
 assert.deepEqual(snaps(),before);assert.equal(ledgerReview(db).counts.unlinked,0);assert.equal(ledgerReview(db).counts.pair,0);
 const after=one(db,'SELECT * FROM Lancamentos WHERE LancamentoId=?',id);
 for(const k of Object.keys(original))if(!['LancamentoVinculadoId','TransferenciaGrupoId','DataModificacao'].includes(k))assert.deepEqual(after[k],original[k],k);
 assert.throws(()=>legacyTransferApply(db,id,{...p,confirmation:String(id)}));
 updateTransaction(db,id,{...tx,tipo:3,destino:b,descricao:'Editável depois de regularizar'});
});
test('1.0 regularização: não cria contraparte se há candidato espelhado, dependência ou prévia desatualizada; CSV protegido',t=>{
 const {db,a,b,tx}=fixture(t);const id=single(db,{...tx,descricao:'=1+1'},b);
 const p=legacyTransferPreview(db,id);assert.equal(p.allowed,true);
 const mirror=single(db,{...tx,conta:b,descricao:'possível contraparte'},a);
 const blocked=legacyTransferPreview(db,id);assert.equal(blocked.allowed,false);assert.ok(blocked.candidates.includes(mirror));
 assert.throws(()=>legacyTransferApply(db,id,{...p,confirmation:String(id)}));
 assert.match(ledgerReviewCsv(db,{kind:'unlinked'}),/"'=1\+1"/);
 run(db,'DELETE FROM Lancamentos WHERE LancamentoId=?',mirror);
 run(db,'UPDATE Lancamentos SET Recorrente=1 WHERE LancamentoId=?',id);
 assert.equal(legacyTransferPreview(db,id).allowed,false);
 assert.equal(all(db,'SELECT * FROM Lancamentos').length,1);
 assert.equal(auditRoute('POST','/api/ledger-review/transfer/1')?.area,'transactions');
 assert.equal(auditRoute('GET','/api/ledger-review/export')?.area,'reports');
});

test('1.0 diagnóstico de instalação é somente leitura e separa integridade de apontamentos legados',t=>{
 const {db,tx,b}=fixture(t);single(db,tx,b);const original=all(db,'SELECT * FROM Lancamentos');
 const d=systemDiagnostics(db,{version:'1.0.0',demo:false,protected:true,backupCount:1,lastBackup:null,scheduled:false});
 assert.equal(d.integrity,true);assert.deepEqual(d.missing,[]);assert.equal(d.foreignKeyViolations,0);assert.equal(d.findings?.unlinked,1);assert.deepEqual(all(db,'SELECT * FROM Lancamentos'),original);
 assert.equal(JSON.stringify(d).includes(tx.descricao),false);
});

test('1.0 exclusão de regra recorrente e orçamento mantém cada lançamento, exige confirmação e impede nova geração',t=>{
 const {db,tx,a,cat}=fixture(t);createTransaction(db,{...tx,recorrencia:{frequencia:3,dia:31}});
 generateRecurrences(db,['2026-02']);const before=all(db,'SELECT * FROM Lancamentos ORDER BY LancamentoId');
 const rule=listRecurrences(db)[0],p=ruleDeletionPreview(db,'recurrences',rule.RecorrenteId);
 assert.throws(()=>ruleDeletionApply(db,'recurrences',rule.RecorrenteId,{...p,confirmation:'inválida'}));
 ruleDeletionApply(db,'recurrences',rule.RecorrenteId,{...p,confirmation:rule.Descricao});
 assert.equal(listRecurrences(db).length,0);assert.equal(generateRecurrences(db,['2026-03']).generated,0);
 const budget=saveBudget(db,{nome:'Limite',tipo:3,valor:'300',inicio:'2026-01-01',contas:[a],categorias:[{categoria:cat}]});
 const b=ruleDeletionPreview(db,'budgets',budget);assert.equal(b.linked,2);
 ruleDeletionApply(db,'budgets',budget,{...b,confirmation:'Limite'});assert.equal(one(db,'SELECT COUNT(*) n FROM Orcamentos').n,0);assert.deepEqual(all(db,'SELECT * FROM Lancamentos ORDER BY LancamentoId'),before);
});


test('1.3.13 sugestões preservam tags, atualizam apenas quando solicitado e permitem limpar',t=>{
 const {db,tx,cat}=fixture(t);
 const [id]=createTransaction(db,{...tx,descricao:'Assinatura',sugerir:true,tags:'digital, lazer'});
 const rule=findSuggestions(db,'assinatura')[0];assert.equal(rule.Tags,'digital, lazer');
 createTransaction(db,{...tx,descricao:'Assinatura',sugerir:false,tags:'outro'});assert.equal(findSuggestions(db,'assinatura')[0].Tags,'digital, lazer');
 createTransaction(db,{...tx,descricao:'Assinatura',sugerir:true});assert.equal(findSuggestions(db,'assinatura')[0].Tags,'digital, lazer');
 createTransaction(db,{...tx,descricao:'Assinatura',sugerir:true,tags:'streaming'});assert.equal(findSuggestions(db,'assinatura')[0].Tags,'streaming');
 saveAutomaticRule(db,{descricao:'Assinatura',tipo:2,categoria:cat,tags:'música'},rule.CategoriaAutomaticaId);
 assert.equal(findSuggestions(db,'assinatura')[0].Tags,'música');
 saveAutomaticRule(db,{descricao:'Assinatura',tipo:2,categoria:cat},rule.CategoriaAutomaticaId);assert.equal(findSuggestions(db,'assinatura')[0].Tags,'música');
 createTransaction(db,{...tx,descricao:'Assinatura',sugerir:true,tags:''});assert.equal(findSuggestions(db,'assinatura')[0].Tags,'');
 assert.equal(one(db,'SELECT Tags FROM Lancamentos WHERE LancamentoId=?',id).Tags,'digital, lazer');
 assert.throws(()=>createTransaction(db,{...tx,descricao:'Assinatura',sugerir:true,tags:'x'.repeat(201)}));
});
test('1.3.13 migração da base antiga adiciona tags sem apagar regras nem lançamentos',t=>{
 const dir=mkdtempSync(join(tmpdir(),'mca-tags-legacy-')),path=join(dir,'financeiro.db');t.after(()=>rmSync(dir,{recursive:true,force:true}));
 let db=openDb(path);
 const a=saveAccount(db,{nome:'Banco',tipo:1}),cat=saveCategory(db,{nome:'Compras'}),rule=saveAutomaticRule(db,{descricao:'Teste antigo',tipo:2,categoria:cat,conta:a});
 const [id]=createTransaction(db,{tipo:2,valor:'15',descricao:'Teste antigo',conta:a,categoria:cat,tags:'histórico',sugerir:false});
 db.exec('ALTER TABLE CategoriasAutomaticas DROP COLUMN Tags');db.close();db=openDb(path);
 try{assert.equal(findSuggestions(db,'Teste antigo')[0].CategoriaAutomaticaId,rule);assert.equal(findSuggestions(db,'Teste antigo')[0].Tags,'');assert.equal(one(db,'SELECT Tags FROM Lancamentos WHERE LancamentoId=?',id).Tags,'histórico');assert.equal(all(db,'PRAGMA foreign_key_check').length,0);}finally{db.close();}
});
