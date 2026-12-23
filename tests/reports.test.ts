import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {openDb,saveAccount,saveCategory,saveSubcategory,createTransaction,financialReport,transactions,run,localDate,cardAdvancePreview,cardAdvanceApply} from '../src/db.ts';
import {reportCsv} from '../src/report-export.ts';
import {buildReportPdf} from '../src/report-pdf.ts';
function fixture(t:any){const dir=mkdtempSync(join(tmpdir(),'mca-reports-')),db=openDb(join(dir,'financeiro.db'));t.after(()=>{db.close();rmSync(dir,{recursive:true,force:true});});const a=saveAccount(db,{nome:'Banco A',tipo:1,saldoInicial:'1000'}),b=saveAccount(db,{nome:'Banco B',tipo:1,saldoInicial:'500'}),c=saveCategory(db,{nome:'Alimentação',cor:'#c23a48'}),d=saveCategory(db,{nome:'Trabalho',cor:'#2767ac'}),sub=saveSubcategory(db,{categoria:c,nome:'Lanches'});const base={tipo:2,valor:'100.00',conta:a,categoria:c,descricao:'Café',competencia:'2020-02',pagamento:'2020-02-15'};return {db,a,b,c,d,sub,base};}
test('relatório: saldo inicial histórico, fechamento, transferências únicas e filtro de conta',t=>{
 const {db,a,b,c,d,base}=fixture(t);
 createTransaction(db,{...base,tipo:1,categoria:d,valor:'200',competencia:'2020-01',pagamento:'2020-01-15'});
 createTransaction(db,{...base,tipo:3,destino:b,valor:'50',competencia:'2020-01',pagamento:'2020-01-15'});
 createTransaction(db,{...base,valor:'100'});createTransaction(db,{...base,tipo:1,categoria:d,valor:'300'});
 createTransaction(db,{...base,tipo:3,destino:b,valor:'73.01'});
 const r=financialReport(db,{inicio:'2020-02',fim:'2020-02'});
 assert.equal(r.summary.resultado,20000);assert.equal(r.summary.transferencias,7301);assert.equal(r.summary.count,3);assert.equal(r.analytics.transferRoutes.length,1);assert.equal(r.accountTotals.net,20000);
 const aa=r.accounts.find(x=>x.id===a)!,bb=r.accounts.find(x=>x.id===b)!;assert.equal(aa.opening,115000);assert.equal(aa.closing,127699);assert.equal(bb.opening,55000);assert.equal(bb.closing,62301);assert.equal(r.accountTotals.closing,190000);assert.equal(r.accountTotals.closingEffective,190000);
 const to=financialReport(db,{inicio:'2020-02',fim:'2020-02',conta:b});assert.equal(to.summary.transferencias,7301);assert.equal(to.summary.despesas,0);assert.equal(to.accounts[0].net,7301);
 const filtered=financialReport(db,{inicio:'2020-02',fim:'2020-02',categoria:c});assert.equal(filtered.summary.despesas,10000);assert.equal(filtered.summary.transferencias,0);assert.equal(filtered.complete,false);assert.equal(filtered.accounts[0].opening,null);assert.equal(filtered.accountTotals.closing,null);
});
test('relatório: filtros de tipo, subcategoria, acentos, situação, parcela, escopo e interseções',t=>{
 const {db,a,b,c,d,sub,base}=fixture(t);
 createTransaction(db,{...base,subcategoria:sub,valor:'20',descricao:'Café da manhã'});
 createTransaction(db,{...base,subcategoria:sub,valor:'60',parcelas:2});
 createTransaction(db,{...base,conta:b,valor:'10',descricao:'Cafe da manhã'});
 createTransaction(db,{...base,valor:'5',tipo:1,categoria:d});
 const f=(patch:any)=>financialReport(db,{inicio:'2020-02',fim:'2020-03',...patch});
 assert.equal(f({q:'CAFE',categoria:c}).summary.despesas,9000);assert.equal(f({subcategoria:sub}).summary.despesas,8000);
 assert.equal(f({parcelado:'yes'}).summary.despesas,6000);assert.equal(f({tipo:'1'}).summary.receitas,500);assert.equal(f({tipo:'1'}).summary.despesas,0);
 assert.throws(()=>f({categoria:d,subcategoria:sub}),/Subcategoria/);assert.throws(()=>f({status:'invalid'}),/Filtro/);
 run(db,'UPDATE Contas SET Ativo=0 WHERE ContaId=?',b);assert.equal(f({escopo:'active'}).summary.despesas,8000);assert.throws(()=>f({escopo:'active',conta:b}),/escopo/);
 assert.equal(f({status:'effective'}).summary.despesas,9000);assert.equal(f({status:'planned'}).summary.despesas,0);
});
test('relatório: período anterior e mesmo intervalo do ano passado, meses vazios e categorias que desaparecem',t=>{
 const {db,c,d,base}=fixture(t);
 createTransaction(db,{...base,valor:'15',competencia:'2019-02',pagamento:'2019-02-15',categoria:d});
 createTransaction(db,{...base,valor:'22',competencia:'2020-01',pagamento:'2020-01-15',categoria:d});
 createTransaction(db,{...base,valor:'33',competencia:'2020-02',pagamento:'2020-02-15'});
 const prev=financialReport(db,{inicio:'2020-02',fim:'2020-02'});assert.equal(prev.previous.start,'2020-01');assert.equal(prev.previous.despesas,2200);const removed=prev.categoryComparison.find(x=>x.id===d)!;assert.equal(removed.despesas,0);assert.equal(removed.expenseDelta,-2200);
 const year=financialReport(db,{inicio:'2020-02',fim:'2020-04',comparacao:'year'});assert.equal(year.previous.start,'2019-02');assert.equal(year.previous.end,'2019-04');assert.equal(year.previous.despesas,1500);assert.equal(year.monthly.length,3);assert.deepEqual(year.monthly.map(x=>x.cumulative),[-3300,-3300,-3300]);assert.equal(year.analytics.days,90);assert.equal(year.analytics.averageExpenseDay,37);
});
test('relatório: antecipação individual preserva decomposição e exportações em todas as bases',t=>{
 const {db,a,b,c,base}=fixture(t);
 const card=saveAccount(db,{nome:'Visa',tipo:2,saldoInicial:'0'}),now=localDate().slice(0,7),[y,m]=now.split('-').map(Number),next=new Date(Date.UTC(y,m,1)).toISOString().slice(0,7);
 const ids=createTransaction(db,{...base,conta:card,categoria:c,valor:'600',parcelas:3,competencia:next,pagamento:next+'-15'});
 const payload={ids,target:now,pagamento:localDate(),values:ids.map((id,i)=>({id,valor:['190','195','199'][i]}))};const p=cardAdvancePreview(db,card,payload);cardAdvanceApply(db,card,{...payload,fingerprint:p.fingerprint});
 createTransaction(db,{...base,conta:a,tipo:3,destino:card,valor:'584',competencia:now,pagamento:localDate()});
 for(const basis of ['competencia','exibicao','pagamento']){const r=financialReport(db,{inicio:now,fim:now,base:basis});assert.equal(r.summary.despesas,58400);assert.equal(r.summary.parceladas,58400);assert.equal(r.summary.transferencias,58400);assert.equal(r.summary.outrasDespesas,0);assert.equal(r.categoryTree.reduce((s,x)=>s+x.despesas,0),58400);assert.equal(r.accounts.reduce((s,x)=>s+x.net,0),-58400);const csv=reportCsv(r,'transactions');assert.match(csv,/"190,00"/);assert.match(csv,/"195,00"/);assert.match(csv,/"199,00"/);}
});
test('relatório: CSV de cada visão, proteção contra fórmulas e valores filtrados',t=>{
 const {db,c,base}=fixture(t);createTransaction(db,{...base,descricao:'=HYPERLINK("test")',valor:'42.25'});createTransaction(db,{...base,descricao:'Outro',valor:'99'});
 const r=financialReport(db,{inicio:'2020-02',fim:'2020-02',q:'HYPERLINK'});
 for(const v of ['monthly','categories','accounts','transfers','comparison','descriptions','transactions'])assert.ok(reportCsv(r,v).startsWith('\ufeff'));
 const csv=reportCsv(r,'transactions');assert.match(csv,/"'=HYPERLINK/);assert.match(csv,/"42,25"/);assert.doesNotMatch(csv,/99,00/);assert.doesNotMatch(csv,/Outro/);assert.throws(()=>reportCsv(r,'unknown'));
 assert.match(reportCsv(r,'categories'),/Total geral/);assert.match(reportCsv(r,'accounts'),/Saldo de referência/);
});
test('PDF: documento offline válido, paginação, cabeçalhos, português e modelo completo',t=>{
 const {db,base}=fixture(t);for(let i=0;i<100;i++)createTransaction(db,{...base,descricao:'Descrição extensa nº '+i+' - item de teste para conferir a quebra de linha em documentos financeiros',valor:'2.00'});
 const r=financialReport(db,{inicio:'2020-02',fim:'2020-02'}),now=new Date('2026-12-23T12:00:00Z'),summary=buildReportPdf(r,'summary',now),detail=buildReportPdf(r,'detailed',now);
 const text=detail.toString('latin1');assert.ok(text.startsWith('%PDF-1.4'));assert.ok(text.endsWith('%%EOF\n'));assert.ok(detail.length>summary.length);assert.match(text,/Lan\\347amentos detalhados/);assert.match(text,/P\\341gina \d+ de \d+/);assert.match(text,/R\$ 200,00/);assert.match(text,/Descri\\347\\343o/);
 const off=Number(/startxref\n(\d+)/.exec(text)![1]);assert.equal(text.slice(off,off+4),'xref');const count=Number(/\/Type \/Pages \/Count (\d+)/.exec(text)![1]);assert.ok(count>7);assert.equal((text.match(/\/Type \/Page\b/g)||[]).length,count);
 assert.throws(()=>buildReportPdf(r,'unsafe'));
});
