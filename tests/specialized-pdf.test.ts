import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {openDb,saveAccount,saveCategory,saveSubcategory,createTransaction,transactions,localDate} from '../src/db.ts';
import {saveWork,worksOverview} from '../src/works.ts';
import {saveVehicle,saveFuelExtra,saveRecharge,vehiclesOverview} from '../src/vehicles.ts';
import {saveHouseholdRule,householdOverview} from '../src/household.ts';
import {savePortfolio,saveInvestmentAsset,saveInvestmentMovement,investmentsOverview} from '../src/investments.ts';
import {buildSpecializedPdf} from '../src/specialized-pdf.ts';
const fixed=new Date('2026-12-23T12:00:00Z');
function verify(b:Buffer){
 const s=b.toString('latin1');assert.match(s,/^%PDF-1\.4/);const xref=Number(s.match(/startxref\n(\d+)/)![1]);assert.equal(s.slice(xref,xref+4),'xref');
 const offsets=s.slice(xref).split('\n').filter(x=>/^\d{10} 00000 n /.test(x));
 offsets.forEach((x,i)=>assert.match(s.slice(Number(x.slice(0,10)),Number(x.slice(0,10))+20),new RegExp('^'+(i+1)+' 0 obj')));
 assert.ok((s.match(/\/Type \/Page\b/g)||[]).length>0);assert.doesNotMatch(s,/\bNaN\b|\bInfinity\b/);return s;
}
function fixture(t:any){
 const dir=mkdtempSync(join(tmpdir(),'mca-specialized-')),db=openDb(join(dir,'test.db'));t.after(()=>{db.close();rmSync(dir,{recursive:true,force:true});});
 const bank=saveAccount(db,{nome:'Banco teste',tipo:1,saldoInicial:'0'});
 const category=(nome:string,sub:string)=>{const cat=saveCategory(db,{nome});return [cat,saveSubcategory(db,{nome:sub,categoria:cat})];};
 const entry=(cat:number,sub:number,description:string,value:string,period='2020-01')=>createTransaction(db,{tipo:2,conta:bank,categoria:cat,subcategoria:sub,descricao:description,valor:value,competencia:period,pagamento:period+'-15',sugerir:false});
 return {db,category,entry};
}
function pdf(db:any,module:string,q:any,mode='summary'){
 const b=buildSpecializedPdf(db,module,q,mode,fixed);if(process.env.MCA_PDF_SAMPLES){mkdirSync(process.env.MCA_PDF_SAMPLES,{recursive:true});writeFileSync(join(process.env.MCA_PDF_SAMPLES,module+'-'+mode+'.pdf'),b);}return verify(b);
}
test('PDF obras: orçamento exato, escopo, parcelamento e detalhamento sem alterar o financeiro',t=>{
 const {db,category,entry}=fixture(t),[cat,sub]=category('Habitação','Material de Construção');
 const a=saveWork(db,{name:'OBRA ALFA',start:'2020-01-01',end:'2020-01-31',active:false,laborBudget:'1000',materialBudget:'2000'});
 saveWork(db,{name:'OBRA BETA',start:'2020-02-01',end:'2020-02-29',active:false,laborBudget:'1000',materialBudget:'2000'});
 entry(cat,sub,'REGISTRO ALFA','123.45');entry(cat,sub,'REGISTRO BETA','555.55','2020-02');
 const before=transactions(db),d=worksOverview(db,a).detail!;
 assert.equal(d.summary.total,12345);
 const summary=pdf(db,'works',{id:a});assert.match(summary,/OBRA ALFA/);assert.match(summary,/R\$ 123,45/);assert.doesNotMatch(summary,/REGISTRO ALFA|OBRA BETA|REGISTRO BETA/);
 const detail=pdf(db,'works',{id:a},'detailed');assert.match(detail,/REGISTRO ALFA/);assert.doesNotMatch(detail,/REGISTRO BETA/);assert.deepEqual(transactions(db),before);
 assert.throws(()=>pdf(db,'works',{id:99999}),/não encontrada/);
});
test('PDF veículos: combustível extra não altera custo financeiro, intervalo e recargas',t=>{
 const {db,category,entry}=fixture(t),[cat,sub]=category('Veículos','IPVA');
 const v=saveVehicle(db,{type:1,brand:'CARRO ALFA',model:'Teste',active:true}),e=saveVehicle(db,{type:2,brand:'MOTO BETA',model:'Elétrica',active:true,electric:true,power:'1000'});
 entry(cat,sub,'IPVA ALFA','100.25');entry(cat,sub,'FORA DO PERIODO','900','2020-02');
 saveFuelExtra(db,v,{date:'2020-01-01',odometer:'1000',liters:'40',fuel:'Etanol',value:'60.00',origin:'third-party',full:true});
 saveFuelExtra(db,v,{date:'2020-01-31',odometer:'1400',liters:'40',fuel:'Etanol',full:true});
 const d=vehiclesOverview(db,{id:v,from:'2020-01',to:'2020-01'}).detail!;
 assert.equal(d.summary.expenses,10025);assert.equal(d.summary.extraCount,2);
 const q={id:v,from:'2020-01',to:'2020-01'},summary=pdf(db,'vehicles',q);
 assert.match(summary,/R\$ 100,25/);assert.doesNotMatch(summary,/IPVA ALFA|MOTO BETA/);
 const detail=pdf(db,'vehicles',q,'detailed');assert.match(detail,/IPVA ALFA/);assert.match(detail,/Etanol \| Extra/);assert.doesNotMatch(detail,/FORA DO PERIODO|MOTO BETA/);
 saveRecharge(db,e,{date:'2020-01-01',odometer:'100',kwh:'2',tariff:'1.00',full:true});saveRecharge(db,e,{date:'2020-01-03',odometer:'145',kwh:'2',tariff:'1.00',full:true});
 const electric=pdf(db,'vehicles',{id:e},'detailed');assert.match(electric,/MOTO BETA/);assert.match(electric,/Recargas el/);assert.doesNotMatch(electric,/IPVA ALFA/);
 assert.throws(()=>pdf(db,'vehicles',{id:99999}),/não encontrado/);
});
test('PDF rateio: vigência, centavos, créditos e restrição à regra confirmada',t=>{
 const {db,category,entry}=fixture(t),[cat,sub]=category('Mensais','Internet');
 assert.throws(()=>pdf(db,'household',{period:'2020-01'}),/regra válida/);
 entry(cat,sub,'INTERNET ALFA','101.01');entry(cat,sub,'OUTRO MES','999','2020-02');
 saveHouseholdRule(db,{from:'2020-01',basis:'competencia',netRefunds:true,participants:[{name:'Pessoa A',percentage:'50'},{name:'Pessoa B',percentage:'50'}],groups:[{name:'Internet',subcategories:[sub],fixed:'0'}],revision:householdOverview(db,'2020-01').revision});
 const s=householdOverview(db,'2020-01').summary;assert.equal(s.total,10101);assert.equal(s.participants.reduce((a,x)=>a+x.value,0),10101);
 const summary=pdf(db,'household',{period:'2020-01'});assert.match(summary,/R\$ 50,51/);assert.match(summary,/R\$ 50,50/);assert.doesNotMatch(summary,/INTERNET ALFA/);
 const detail=pdf(db,'household',{period:'2020-01'},'detailed');assert.match(detail,/INTERNET ALFA/);assert.doesNotMatch(detail,/OUTRO MES/);
});
test('PDF investimentos: filtro de carteira/ativo, cotação ausente, posição e movimentos futuros excluídos',t=>{
 const {db}=fixture(t),a=savePortfolio(db,{nome:'CARTEIRA ALFA'}),b=savePortfolio(db,{nome:'CARTEIRA BETA'}),x=saveInvestmentAsset(db,{carteira:a,nome:'ATIVO ALFA',tipo:1,cotacao:'12'}),y=saveInvestmentAsset(db,{carteira:a,nome:'ATIVO SEM COTACAO',tipo:1}),z=saveInvestmentAsset(db,{carteira:b,nome:'ATIVO BETA',tipo:1,cotacao:'30'});
 for(const [wallet,asset] of [[a,x],[a,y],[b,z]])saveInvestmentMovement(db,{carteira:wallet,ativo:asset,tipo:1,quantidade:'2',valor:'20',data:'2020-01-01'});
 assert.equal(investmentsOverview(db).positions.find(p=>p.InvestimentoId===y).current,null);
 const summary=pdf(db,'investments',{carteira:a,months:6});assert.match(summary,/ATIVO ALFA/);assert.match(summary,/ATIVO SEM COTACAO/);assert.match(summary,/R\$ 24,00/);assert.doesNotMatch(summary,/CARTEIRA BETA|ATIVO BETA/);
 const detail=pdf(db,'investments',{carteira:a,ativo:'a:'+x,months:6},'detailed');assert.match(detail,/ATIVO ALFA/);assert.doesNotMatch(detail,/ATIVO SEM COTACAO|ATIVO BETA/);
 assert.throws(()=>pdf(db,'investments',{carteira:b,ativo:'a:'+x}),/Ativo inválido/);assert.throws(()=>pdf(db,'investments',{months:7}),/6, 12 ou 24/);
 assert.throws(()=>pdf(db,'invalid',{}),/Módulo/);assert.throws(()=>pdf(db,'investments',{},'invalid'),/Modelo/);
});
