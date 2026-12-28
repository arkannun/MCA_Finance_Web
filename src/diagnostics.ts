// Explicit, read-only check for the owner after upgrading. No paths, secrets or
// row contents are returned; legacy inconsistencies are distinct from corruption.
import {all,one,tableExists,localDate,type DB} from './db.ts';
import {ledgerReview} from './balance-history.ts';
export function systemDiagnostics(db:DB,meta:{version:string;demo:boolean;protected:boolean;backupCount:number;lastBackup:string|null;scheduled:boolean}){
 const expected=['Contas','Categorias','SubCategorias','Lancamentos','CategoriasAutomaticas','Recorrentes','McaRecorrenciaOcorrencias','McaWebConfiguracao','McaCadastroImagens','McaSugestaoUso','McaCardExternalPayments','Veiculos'];
 const missing=expected.filter(t=>!tableExists(db,t));
 const integrity=all(db,'PRAGMA quick_check(1)').every(r=>Object.values(r)[0]==='ok');
 const foreignKeyViolations=all(db,'PRAGMA foreign_key_check').length;
 const findings=missing.length?null:ledgerReview(db).counts;
 const count=tableExists(db,'Lancamentos')?one(db,'SELECT COUNT(*) n FROM Lancamentos').n:0;
 return {...meta,day:localDate(),integrity,foreignKeyViolations,missing,findings,transactionRows:count};
}
