// Conservative delete for unused catalog entries. No reference is migrated or
// cascaded, except the optional visual attachment belonging to the entry itself.
import {createHash} from 'node:crypto';
import {all,one,run,atomic,type DB,fromDb} from './db.ts';
import {imageTable,catalogImageMeta} from './catalog-images.ts';
import {ledgerPresets} from './ledger-presets.ts';
const kinds={
 accounts:{table:'Contas',key:'ContaId',label:'NomeConta',fields:['ContaId','ContaDestinoId','ContaOrigemId']},
 categories:{table:'Categorias',key:'CategoriaId',label:'Nome',fields:['CategoriaId','CategoriaOrigemId','CategoriaDestinoId']},
 subcategories:{table:'SubCategorias',key:'SubCategoriaId',label:'Nome',fields:['SubCategoriaId','SubCategoriaOrigemId','SubCategoriaDestinoId']},
 types:{table:'TiposConta',key:'TipoId',label:'Tipo',fields:['TipoContaId']}
} as const;
const labels:Record<string,string>={McaCardExternalPayments:'Histórico de pagamentos avulsos do cartão',Lancamentos:'Lançamentos (incluindo transferências)',Recorrentes:'Recorrências',CategoriasAutomaticas:'Sugestões automáticas',OrcamentoContas:'Vínculos de orçamento',OrcamentoCategorias:'Vínculos de orçamento',SubCategorias:'Subcategorias',Contas:'Contas',ObraLancamentosAvulsos:'Despesas avulsas de obras'};
const q=(name:string)=>'"'+name.replaceAll('"','""')+'"';
type Kind=keyof typeof kinds;
export function catalogDeletionPreview(db:DB,kindValue:string,id:number){
 if(!Object.hasOwn(kinds,kindValue)||!Number.isSafeInteger(id)||id<1)throw Error('Cadastro inválido.');
 const kind=kindValue as Kind,k=kinds[kind],row=one(db,'SELECT * FROM '+k.table+' WHERE '+k.key+'=?',id);
 if(!row)throw Error('Cadastro não encontrado. Atualize a lista.');
 const blockers:{source:string,count:number}[]=[];
 const block=(source:string,count:number)=>{if(count>0)blockers.push({source,count});};
 // Check every actual FK, regardless of its cascade behaviour, plus known legacy
 // relation columns which did not always have FK constraints in WinForms.
 for(const {name} of all(db,"SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name")){
  if(name===k.table||name===imageTable)continue;
  const columns=all(db,'PRAGMA table_info('+q(name)+')').map(x=>String(x.name));
  const wanted=new Set(columns.filter(c=>(k.fields as readonly string[]).some(f=>f.toLowerCase()===c.toLowerCase())));
  for(const fk of all(db,'PRAGMA foreign_key_list('+q(name)+')'))if(String(fk.table).toLowerCase()===k.table.toLowerCase()){
   if(fk.to&&String(fk.to).toLowerCase()!==k.key.toLowerCase()){block('Integração não reconhecida: '+name,1);continue;}
   wanted.add(String(fk.from));
  }
  if(wanted.size)block(labels[name]||'Vínculos em '+name,Number(one(db,'SELECT COUNT(*) n FROM '+q(name)+' WHERE '+[...wanted].map(c=>q(c)+'=?').join(' OR '),...[...wanted].map(()=>id)).n));
 }
 // Initial balance is monetary history, not disposable registry data.
 if(kind==='accounts'&&fromDb(row.SaldoInicial)!==0)block('Saldo inicial cadastrado diferente de zero',1);
 // JSON-backed relationships are not enforced by SQLite foreign keys.
 const matches=(v:unknown)=>String(v??'')===String(id);
 if(kind!=='types'){
  const field=kind==='accounts'?['account','destination']:kind==='categories'?['category']:['subcategory'];
  block('Filtros salvos',ledgerPresets(db).filter(p=>field.some(f=>matches((p.state.filters as any)[f]))).length);
 }
 if(kind==='accounts'){
  block('Ciclo / fechamento de cartão',Number(one(db,"SELECT COUNT(*) n FROM McaWebConfiguracao WHERE Chave=? OR Chave LIKE ?",'cardCycle:'+id,'cardClosing:'+id+':%').n));
  block('Metadados de compras de cartão',all(db,"SELECT Valor FROM McaWebConfiguracao WHERE Chave LIKE 'cardPurchase:%'").filter(r=>matches(JSON.parse(r.Valor).card)).length);
 }
 if(kind==='subcategories')block('Regras de rateio doméstico',all(db,"SELECT Valor FROM McaWebConfiguracao WHERE Chave LIKE 'household:%'").filter(r=>JSON.parse(r.Valor).groups.some((g:any)=>g.subcategories.some(matches))).length);
 const image=kind==='types'?null:catalogImageMeta(db)[kind][String(id)]||null;
 const name=String(row[k.label]),fingerprint=createHash('sha256').update(JSON.stringify({kind,id,row,blockers,image})).digest('hex');
 return {kind,id,name,allowed:!blockers.length,blockers,hasImage:!!image,fingerprint};
}
export function catalogDelete(db:DB,kind:string,id:number,b:any){return atomic(db,()=>{
 const p=catalogDeletionPreview(db,kind,id);
 if(!p.allowed)throw Error('Este cadastro ainda possui utilização ou saldo. Consulte a prévia; nenhum registro foi excluído.');
 if(p.fingerprint!==b?.fingerprint||b?.confirmation!==p.name)throw Error('A prévia mudou ou o nome não confere. Confira novamente antes de excluir.');
 const k=kinds[p.kind as Kind];
 if(run(db,'DELETE FROM '+k.table+' WHERE '+k.key+'=?',id).changes!==1)throw Error('Cadastro não encontrado.');
 return {ok:true};
});}

// Export the independent registries (not a financial statement and not an import).
export function catalogCsv(db:DB,kind:string){
 const images=catalogImageMeta(db);
 let rows:unknown[][];
 if(kind==='accounts')rows=[['ID','Conta','Tipo','Cor','Saldo inicial cadastrado','Ativa','Mostrar no painel','Logo'],...all(db,'SELECT c.*,t.Tipo FROM Contas c LEFT JOIN TiposConta t ON t.TipoId=c.TipoContaId ORDER BY c.DisplayOrder,c.NomeConta').map(a=>[a.ContaId,a.NomeConta,a.Tipo,a.Cor,(fromDb(a.SaldoInicial)/100).toFixed(2).replace('.',','),a.Ativo?'Sim':'Não',a.MostrarNoDashBoard?'Sim':'Não',images.accounts[a.ContaId]?'Sim':'Não'])];
 else if(kind==='categories')rows=[['ID','Categoria','Cor','Data de criação','Ícone'],...all(db,'SELECT * FROM Categorias ORDER BY Nome').map(a=>[a.CategoriaId,a.Nome,a.Cor,a.DataCriacao,images.categories[a.CategoriaId]?'Sim':'Não'])];
 else if(kind==='subcategories')rows=[['ID','Subcategoria','ID da categoria','Categoria','Data de criação','Ícone'],...all(db,'SELECT s.*,c.Nome Categoria FROM SubCategorias s JOIN Categorias c ON c.CategoriaId=s.CategoriaId ORDER BY c.Nome,s.Nome').map(a=>[a.SubCategoriaId,a.Nome,a.CategoriaId,a.Categoria,a.DataCriacao,images.subcategories[a.SubCategoriaId]?'Sim':'Não'])];
 else if(kind==='types')rows=[['ID','Tipo de conta','Criação'],...all(db,'SELECT * FROM TiposConta ORDER BY Tipo').map(a=>[a.TipoId,a.Tipo,a.DataCriacao])];
 else throw Error('Exportação cadastral inválida.');
 const safe=(v:unknown)=>{let s=String(v??'');if(/^[\s]*[=+@-]/.test(s)&&!/^[-]?\d+(,\d{2})?$/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
 return '\uFEFF'+rows.map(r=>r.map(safe).join(';')).join('\r\n')+'\r\n';
}
