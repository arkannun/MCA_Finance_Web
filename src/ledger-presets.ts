// Named transaction filter presets are local to the financial database (single-user).
// They never change transaction records or automatically run actions.
import {randomUUID} from 'node:crypto';
import {type DB,one,run,atomic} from './db.ts';
const KEY='ledgerPresets:v1';
const choices=(v:unknown,allowed:string[],fallback='')=>{const s=v==null?fallback:String(v);if(!allowed.includes(s))throw Error('Opção de filtro inválida.');return s;};
function string(v:unknown,max:number){if(v==null)return '';if(typeof v!=='string'||v.length>max||v.includes('\0'))throw Error('Texto do filtro inválido.');return v.trim();}
function identifier(v:unknown,none=false){let s=v==null?'':String(v);if(s===''||none&&s==='none')return s;if(!/^[1-9][0-9]{0,15}$/.test(s)||!Number.isSafeInteger(Number(s)))throw Error('Identificador de filtro inválido.');return s;}
function month(v:unknown){const s=String(v??'');if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(s)||Number(s.slice(0,4))<1900)throw Error('Competência do filtro inválida.');return s;}
function day(v:unknown){const s=String(v??'');if(!s)return '';if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||s<'1900-01-01'||!Number.isFinite(Date.parse(s+'T00:00:00Z'))||new Date(s+'T00:00:00Z').toISOString().slice(0,10)!==s)throw Error('Data do filtro inválida.');return s;}
function amount(v:unknown){if(v==null||v==='')return null;if(typeof v!=='number'||!Number.isSafeInteger(v)||v<0||v>999999999999)throw Error('Valor do filtro inválido.');return v;}
export const ledgerSortKeys=['DataCompetencia','DataPagamento','DataLancamento','Descricao','NomeConta','Categoria','SubCategoria','Pago','Valor'] as const;
export function normalizeLedgerPreset(input:any){
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Filtro inválido.');
 const f=input.filters;if(!f||typeof f!=='object'||Array.isArray(f))throw Error('Critérios de filtro inválidos.');
 const filters={q:string(f.q,200),type:choices(f.type,['','1','2','3']),account:identifier(f.account),destination:identifier(f.destination),category:identifier(f.category,true),subcategory:identifier(f.subcategory,true),paid:choices(f.paid,['','0','1']),description:string(f.description,200),note:string(f.note,200),tag:string(f.tag,200),parcel:choices(f.parcel,['','yes','no']),recurring:choices(f.recurring,['','yes','no']),dateBasis:choices(f.dateBasis,['payment','created'],'payment'),dateFrom:day(f.dateFrom),dateTo:day(f.dateTo),minCents:amount(f.minCents),maxCents:amount(f.maxCents)};
 if(filters.dateFrom&&filters.dateTo&&filters.dateFrom>filters.dateTo)throw Error('A data inicial não pode superar a final.');
 if(filters.minCents!=null&&filters.maxCents!=null&&filters.minCents>filters.maxCents)throw Error('O valor mínimo não pode superar o máximo.');
 const range=choices(input.range,['month','range','all'],'month'),from=range==='range'?month(input.from):'',to=range==='range'?month(input.to):'';
 if(range==='range'&&from>to)throw Error('Intervalo de competências inválido.');
 if(typeof input.display!=='boolean')throw Error('Base de competência inválida.');
 const sort={key:choices(input.sort?.key,[...ledgerSortKeys],'DataCompetencia'),dir:input.sort?.dir??-1};
 if(![-1,0,1].includes(sort.dir))throw Error('Ordem inválida.');
 const pageSize=input.pageSize??35;if(![20,35,75,150].includes(pageSize))throw Error('Quantidade por página inválida.');
 return {filters,range,from,to,display:input.display,sort,pageSize};
}
type Preset={id:string,name:string,state:ReturnType<typeof normalizeLedgerPreset>};
const norm=(s:string)=>s.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLocaleLowerCase('pt-BR').trim();
export function ledgerPresets(db:DB):Preset[]{
 const row=one(db,'SELECT Valor FROM McaWebConfiguracao WHERE Chave=?',KEY);
 if(!row)return [];
 const items=JSON.parse(row.Valor);if(!Array.isArray(items))throw Error('Filtros salvos inválidos.');
 return items.map((x:any)=>{if(!x||!/^([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})$/.test(String(x.id)))throw Error('Filtro salvo inválido.');const name=string(x.name,60);if(!name)throw Error('Filtro salvo inválido.');return {id:x.id,name,state:normalizeLedgerPreset(x.state)};}).sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
}
function store(db:DB,items:Preset[]){run(db,'INSERT INTO McaWebConfiguracao(Chave,Valor) VALUES (?,?) ON CONFLICT(Chave) DO UPDATE SET Valor=excluded.Valor',KEY,JSON.stringify(items));}
export function saveLedgerPreset(db:DB,b:any,id?:string){return atomic(db,()=>{
 const name=string(b?.name,60);if(!name)throw Error('Informe o nome do filtro.');
 const state=normalizeLedgerPreset(b?.state),items=ledgerPresets(db),index=id?items.findIndex(x=>x.id===id):-1;
 if(id&&index<0)throw Error('Filtro salvo não encontrado.');
 if(items.some(x=>x.id!==id&&norm(x.name)===norm(name)))throw Error('Já existe um filtro com este nome.');
 if(!id&&items.length>=40)throw Error('Limite de 40 filtros salvos.');
 const item={id:id||randomUUID(),name,state};if(index>=0)items[index]=item;else items.push(item);
 store(db,items);return item;
});}
export function deleteLedgerPreset(db:DB,id:string){return atomic(db,()=>{const items=ledgerPresets(db);if(!items.some(x=>x.id===id))throw Error('Filtro salvo não encontrado.');store(db,items.filter(x=>x.id!==id));return {ok:true};});}
