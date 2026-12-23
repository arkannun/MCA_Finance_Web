// The Windows application had created Veiculos but not necessarily its history tables.
// All changes are additive and atomic; no legacy transaction is rewritten.
import {DatabaseSync} from 'node:sqlite';
type DB=DatabaseSync;
// Match the original plural category plus the user's singular spelling, including case/accents.
export const vehicleCategorySql=(name:string)=>`lower(trim(replace(replace(${name},'Í','I'),'í','i'))) IN ('veiculo','veiculos')`;
export function fillVehicleLinks(db:DB){
 // Respect an existing, unambiguous historical link before applying the main-vehicle rule.
 db.exec(`INSERT OR IGNORE INTO McaVeiculoLancamentos(LancamentoId,VeiculoId,Modo)
 SELECT h.LancamentoId,MIN(h.VeiculoId),'manual' FROM McaVeiculoHistoricoLinks h
 JOIN Lancamentos l ON l.LancamentoId=h.LancamentoId
 JOIN Veiculos v ON v.VeiculoId=h.VeiculoId
 WHERE l.TipoTransacao IN (1,2) GROUP BY h.LancamentoId HAVING COUNT(DISTINCT h.VeiculoId)=1;
 INSERT OR IGNORE INTO McaVeiculoLancamentos(LancamentoId,VeiculoId,Modo)
 SELECT e.LancamentoId,p.VeiculoId,'auto' FROM McaVeiculoElegiveis e CROSS JOIN McaVeiculoPrincipal p
 JOIN Veiculos v ON v.VeiculoId=p.VeiculoId AND v.Ativo=1
 WHERE NOT EXISTS(SELECT 1 FROM McaVeiculoHistoricoLinks h WHERE h.LancamentoId=e.LancamentoId);`);
}
export function ensureVehicleSchema(db:DB){
 db.exec('BEGIN IMMEDIATE');
 try{
  db.exec(`CREATE TABLE IF NOT EXISTS Veiculos (
   VeiculoId INTEGER PRIMARY KEY AUTOINCREMENT,Tipo INTEGER NOT NULL,Marca TEXT NOT NULL,Modelo TEXT NOT NULL,Versao TEXT,
   AnoFabricacao INTEGER,AnoModelo INTEGER,Placa TEXT,Renavam TEXT,Chassi TEXT,Cor TEXT,DataCompra TEXT,Quilometragem DECIMAL,
   Observacoes TEXT,Ativo INTEGER NOT NULL DEFAULT 1,DataCriacao TEXT NOT NULL DEFAULT (datetime('now','localtime')));
  CREATE TABLE IF NOT EXISTS VeiculoAbastecimentos (
   VeiculoAbastecimentoId INTEGER PRIMARY KEY AUTOINCREMENT,VeiculoId INTEGER NOT NULL,LancamentoId INTEGER,
   Data TEXT NOT NULL,Quilometragem DECIMAL NOT NULL,Litros DECIMAL NOT NULL,ValorTotal DECIMAL NOT NULL,
   PrecoPorLitro DECIMAL,Combustivel TEXT NOT NULL,Observacoes TEXT,DataCriacao TEXT NOT NULL DEFAULT (datetime('now','localtime')),
   FOREIGN KEY(VeiculoId) REFERENCES Veiculos(VeiculoId) ON DELETE CASCADE,
   FOREIGN KEY(LancamentoId) REFERENCES Lancamentos(LancamentoId) ON DELETE SET NULL);
  CREATE TABLE IF NOT EXISTS VeiculoManutencoes (
   VeiculoManutencaoId INTEGER PRIMARY KEY AUTOINCREMENT,VeiculoId INTEGER NOT NULL,LancamentoId INTEGER,
   Data TEXT NOT NULL,Tipo TEXT NOT NULL,Descricao TEXT NOT NULL,Valor DECIMAL,Quilometragem DECIMAL,
   ProximaData TEXT,ProximaQuilometragem DECIMAL,Observacoes TEXT,DataCriacao TEXT NOT NULL DEFAULT (datetime('now','localtime')),
   FOREIGN KEY(VeiculoId) REFERENCES Veiculos(VeiculoId) ON DELETE CASCADE,
   FOREIGN KEY(LancamentoId) REFERENCES Lancamentos(LancamentoId) ON DELETE SET NULL);
  CREATE INDEX IF NOT EXISTS IX_VeiculoAbastecimentos_VeiculoId_Data ON VeiculoAbastecimentos(VeiculoId,Data);
  CREATE INDEX IF NOT EXISTS IX_VeiculoAbastecimentos_LancamentoId ON VeiculoAbastecimentos(LancamentoId);
  CREATE INDEX IF NOT EXISTS IX_VeiculoManutencoes_VeiculoId_Data ON VeiculoManutencoes(VeiculoId,Data);
  CREATE INDEX IF NOT EXISTS IX_VeiculoManutencoes_LancamentoId ON VeiculoManutencoes(LancamentoId);
  CREATE TABLE IF NOT EXISTS McaVeiculoPrincipal (
   Id INTEGER PRIMARY KEY CHECK(Id=1),VeiculoId INTEGER NOT NULL REFERENCES Veiculos(VeiculoId) ON DELETE CASCADE);
  CREATE TABLE IF NOT EXISTS McaVeiculoLancamentos (
   LancamentoId INTEGER PRIMARY KEY REFERENCES Lancamentos(LancamentoId) ON DELETE CASCADE,
   VeiculoId INTEGER REFERENCES Veiculos(VeiculoId) ON DELETE RESTRICT,
   Modo TEXT NOT NULL CHECK(Modo IN ('auto','manual','ignored')),
   CHECK((Modo='ignored' AND VeiculoId IS NULL) OR (Modo IN ('auto','manual') AND VeiculoId IS NOT NULL)));
  CREATE INDEX IF NOT EXISTS IX_McaVeiculoLancamentos_VeiculoId ON McaVeiculoLancamentos(VeiculoId);
  CREATE TABLE IF NOT EXISTS McaVeiculoAbastecimentoMeta (
   VeiculoAbastecimentoId INTEGER PRIMARY KEY REFERENCES VeiculoAbastecimentos(VeiculoAbastecimentoId) ON DELETE CASCADE,
   Cheio INTEGER NOT NULL CHECK(Cheio IN (0,1)));
  CREATE TABLE IF NOT EXISTS McaVeiculoFuelDraft (
   LancamentoId INTEGER PRIMARY KEY REFERENCES Lancamentos(LancamentoId) ON DELETE CASCADE,
   Data TEXT, Quilometragem REAL, Litros REAL, Combustivel TEXT, Cheio INTEGER);
  CREATE TABLE IF NOT EXISTS McaVeiculoAbastecimentoAvulso (
   Id INTEGER PRIMARY KEY AUTOINCREMENT, VeiculoId INTEGER NOT NULL REFERENCES Veiculos(VeiculoId) ON DELETE CASCADE,
   Data TEXT NOT NULL, Quilometragem REAL, Litros REAL, Combustivel TEXT, Cheio INTEGER CHECK(Cheio IN (0,1)),
   ValorCentavos INTEGER CHECK(ValorCentavos>=0), Origem TEXT NOT NULL CHECK(Origem IN ('historical','third-party','other')), Observacoes TEXT);
  CREATE INDEX IF NOT EXISTS IX_McaVeiculoAbastecimentoAvulso_Veiculo_Data ON McaVeiculoAbastecimentoAvulso(VeiculoId,Data);
  CREATE TABLE IF NOT EXISTS McaVeiculoEletrico (
   VeiculoId INTEGER PRIMARY KEY REFERENCES Veiculos(VeiculoId) ON DELETE CASCADE,
   PotenciaW REAL, Tarifa REAL);
  CREATE TABLE IF NOT EXISTS McaVeiculoRecargas (
   Id INTEGER PRIMARY KEY AUTOINCREMENT, VeiculoId INTEGER NOT NULL REFERENCES Veiculos(VeiculoId) ON DELETE CASCADE,
   Data TEXT NOT NULL, Quilometragem REAL, KWh REAL, Tarifa REAL, Valor REAL, Cheio INTEGER, Observacoes TEXT);
  CREATE INDEX IF NOT EXISTS IX_McaVeiculoRecargas_Veiculo_Data ON McaVeiculoRecargas(VeiculoId,Data);
  CREATE VIEW IF NOT EXISTS McaVeiculoElegiveis AS
   SELECT l.LancamentoId FROM Lancamentos l JOIN Categorias c ON c.CategoriaId=l.CategoriaId
   WHERE l.TipoTransacao IN (1,2) AND ${vehicleCategorySql('c.Nome')};
  CREATE VIEW IF NOT EXISTS McaVeiculoHistoricoLinks AS
   SELECT LancamentoId,VeiculoId FROM VeiculoAbastecimentos WHERE LancamentoId IS NOT NULL UNION ALL
   SELECT LancamentoId,VeiculoId FROM VeiculoManutencoes WHERE LancamentoId IS NOT NULL;
  -- Trigger enrollment covers every flow (normal, batch, cards and recurrence) in the same SQLite transaction.
  CREATE TRIGGER IF NOT EXISTS McaVeiculoLancamentoInsert AFTER INSERT ON Lancamentos BEGIN
   INSERT OR IGNORE INTO McaVeiculoLancamentos(LancamentoId,VeiculoId,Modo)
   SELECT NEW.LancamentoId,p.VeiculoId,'auto' FROM McaVeiculoPrincipal p JOIN Veiculos v ON v.VeiculoId=p.VeiculoId AND v.Ativo=1
   WHERE EXISTS(SELECT 1 FROM McaVeiculoElegiveis e WHERE e.LancamentoId=NEW.LancamentoId);
  END;
  CREATE TRIGGER IF NOT EXISTS McaVeiculoLancamentoUpdate AFTER UPDATE OF CategoriaId,TipoTransacao ON Lancamentos BEGIN
   DELETE FROM McaVeiculoLancamentos WHERE LancamentoId=NEW.LancamentoId AND
    (NEW.TipoTransacao NOT IN (1,2) OR (Modo='auto' AND NOT EXISTS(SELECT 1 FROM McaVeiculoElegiveis e WHERE e.LancamentoId=NEW.LancamentoId)));
   INSERT OR IGNORE INTO McaVeiculoLancamentos(LancamentoId,VeiculoId,Modo)
   SELECT NEW.LancamentoId,p.VeiculoId,'auto' FROM McaVeiculoPrincipal p JOIN Veiculos v ON v.VeiculoId=p.VeiculoId AND v.Ativo=1
   WHERE EXISTS(SELECT 1 FROM McaVeiculoElegiveis e WHERE e.LancamentoId=NEW.LancamentoId)
    AND NOT EXISTS(SELECT 1 FROM McaVeiculoHistoricoLinks h WHERE h.LancamentoId=NEW.LancamentoId);
  END;
  CREATE TRIGGER IF NOT EXISTS McaVeiculoCategoriaUpdate AFTER UPDATE OF Nome ON Categorias BEGIN
   DELETE FROM McaVeiculoLancamentos WHERE Modo='auto' AND LancamentoId IN
    (SELECT LancamentoId FROM Lancamentos WHERE CategoriaId=NEW.CategoriaId) AND LancamentoId NOT IN (SELECT LancamentoId FROM McaVeiculoElegiveis);
   INSERT OR IGNORE INTO McaVeiculoLancamentos(LancamentoId,VeiculoId,Modo)
   SELECT e.LancamentoId,p.VeiculoId,'auto' FROM McaVeiculoElegiveis e JOIN Lancamentos l ON l.LancamentoId=e.LancamentoId
   CROSS JOIN McaVeiculoPrincipal p JOIN Veiculos v ON v.VeiculoId=p.VeiculoId AND v.Ativo=1
   WHERE l.CategoriaId=NEW.CategoriaId AND NOT EXISTS(SELECT 1 FROM McaVeiculoHistoricoLinks h WHERE h.LancamentoId=e.LancamentoId);
  END;
  DELETE FROM McaVeiculoPrincipal WHERE VeiculoId NOT IN (SELECT VeiculoId FROM Veiculos WHERE Ativo=1);
  INSERT OR IGNORE INTO McaVeiculoPrincipal(Id,VeiculoId)
   SELECT 1,MIN(VeiculoId) FROM Veiculos WHERE Ativo=1 HAVING COUNT(*)=1;`);
  fillVehicleLinks(db);db.exec('COMMIT');
 }catch(e){db.exec('ROLLBACK');throw e;}
}
