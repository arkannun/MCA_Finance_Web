CREATE TABLE CarteirasInvestimento (
                            CarteiraId INTEGER PRIMARY KEY AUTOINCREMENT,
                            Nome TEXT NOT NULL,
                            Descricao TEXT,
                            DataCriacao TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
                            Ativa INTEGER NOT NULL DEFAULT 1
                        );

CREATE TABLE "Categorias" (
    "CategoriaId" INTEGER NOT NULL CONSTRAINT "PK_Categorias" PRIMARY KEY AUTOINCREMENT,
    "Nome" TEXT NOT NULL,
    "DataCriacao" TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
, "Cor" TEXT NULL, "Icone" TEXT NULL);

CREATE TABLE "CategoriasAutomaticas" (
    "CategoriaAutomaticaId" INTEGER NOT NULL CONSTRAINT "PK_CategoriasAutomaticas" PRIMARY KEY AUTOINCREMENT,
    "Descricao" TEXT NOT NULL,
    "CategoriaId" INTEGER NOT NULL,
    "SubCategoriaId" INTEGER NULL,
    "DataCriacao" TEXT NOT NULL DEFAULT (datetime('now', 'localtime')), "TipoTransacao" INTEGER NOT NULL DEFAULT 0, ContaId INTEGER, ContaDestinoId INTEGER, "Tags" TEXT NOT NULL DEFAULT '',
    CONSTRAINT "FK_CategoriasAutomaticas_Categorias_CategoriaId" FOREIGN KEY ("CategoriaId") REFERENCES "Categorias" ("CategoriaId") ON DELETE RESTRICT,
    CONSTRAINT "FK_CategoriasAutomaticas_SubCategorias_SubCategoriaId" FOREIGN KEY ("SubCategoriaId") REFERENCES "SubCategorias" ("SubCategoriaId") ON DELETE RESTRICT
);

CREATE TABLE "Configuracoes" (
    "ConfiguracaoId" INTEGER NOT NULL CONSTRAINT "PK_Configuracoes" PRIMARY KEY AUTOINCREMENT,
    "EmailUsuario" TEXT NULL,
    "EmailSmtpServer" TEXT NULL DEFAULT 'smtp.gmail.com',
    "EmailSmtpPorta" INTEGER NULL DEFAULT 587,
    "EmailSenhaApp" TEXT NULL,
    "EmailUsarSSL" INTEGER NOT NULL DEFAULT 1,
    "EmailHabilitado" INTEGER NOT NULL DEFAULT 0,
    "TelegramBotToken" TEXT NULL,
    "TelegramChatId" TEXT NULL,
    "TelegramHabilitado" INTEGER NOT NULL DEFAULT 0,
    "ExibirBannerNaTela" INTEGER NOT NULL DEFAULT 1,
    "IntervaloVerificacaoMinutos" INTEGER NOT NULL DEFAULT 15,
    "DataCriacao" TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
    "DataAtualizacao" TEXT NULL
, IntervaloRotacaoCardsSegundos INTEGER NOT NULL DEFAULT 4, IntervaloAtualizacaoCotacoesHoras INTEGER NOT NULL DEFAULT 2, TaxaCDIAnual DECIMAL NOT NULL DEFAULT 10.5);

CREATE TABLE "Contas" (
    "ContaId" INTEGER NOT NULL CONSTRAINT "PK_Contas" PRIMARY KEY AUTOINCREMENT,
    "NomeConta" TEXT NOT NULL,
    "TipoContaId" INTEGER NOT NULL,
    "Cor" TEXT NULL,
    "Logo" TEXT NULL,
    "Ativo" INTEGER NOT NULL DEFAULT 1,
    "MostrarNoDashBoard" INTEGER NOT NULL DEFAULT 1,
    "DataCriacao" TEXT NOT NULL DEFAULT (datetime('now', 'localtime')), "SaldoInicial" decimal(18,2) NOT NULL DEFAULT '0.0', DisplayOrder INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "FK_Contas_TiposConta_TipoContaId" FOREIGN KEY ("TipoContaId") REFERENCES "TiposConta" ("TipoId") ON DELETE RESTRICT
);

CREATE TABLE Investimentos (
                            InvestimentoId INTEGER PRIMARY KEY AUTOINCREMENT,
                            CarteiraId INTEGER NOT NULL,
                            Nome TEXT NOT NULL,
                            Ticker TEXT,
                            TipoInvestimento INTEGER NOT NULL,
                            Descricao TEXT,
                            DataCriacao TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
                            Ativo INTEGER NOT NULL DEFAULT 1,
                            CotacaoAtual DECIMAL, PercentualCDI DECIMAL, DataAplicacao TEXT,
                            FOREIGN KEY (CarteiraId) REFERENCES CarteirasInvestimento(CarteiraId)
                        );

CREATE TABLE "Lancamentos" (
    "LancamentoId" INTEGER NOT NULL CONSTRAINT "PK_Lancamentos" PRIMARY KEY AUTOINCREMENT,
    "Ano" INTEGER NOT NULL,
    "CategoriaId" INTEGER NOT NULL,
    "ContaDestinoId" INTEGER NULL,
    "ContaId" INTEGER NOT NULL,
    "DataCompetencia" TEXT NOT NULL,
    "DataCriacao" TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
    "DataLancamento" TEXT NOT NULL,
    "DataModificacao" TEXT NULL,
    "DataPagamento" TEXT NULL,
    "Descricao" TEXT NOT NULL,
    "FormaPagamento" INTEGER NOT NULL,
    "LancamentoPaiId" INTEGER NULL,
    "Mes" INTEGER NOT NULL,
    "NumeroParcela" INTEGER NULL,
    "Observacao" TEXT NULL,
    "Pago" INTEGER NOT NULL,
    "Parcelado" INTEGER NOT NULL,
    "Recorrente" INTEGER NOT NULL,
    "SubCategoriaId" INTEGER NULL,
    "Tags" TEXT NULL,
    "TipoRecorrencia" INTEGER NULL,
    "TipoTransacao" INTEGER NOT NULL,
    "TotalParcelas" INTEGER NULL,
    "Valor" decimal(18,2) NOT NULL, "LancamentoVinculadoId" INTEGER NULL, "TransferenciaGrupoId" TEXT NULL, "ImportacaoId" TEXT NULL, GrupoParcelamentoId TEXT NULL, MesExibicao INTEGER NULL, AnoExibicao INTEGER NULL,
    CONSTRAINT "FK_Lancamentos_Categorias_CategoriaId" FOREIGN KEY ("CategoriaId") REFERENCES "Categorias" ("CategoriaId") ON DELETE CASCADE,
    CONSTRAINT "FK_Lancamentos_Contas_ContaDestinoId" FOREIGN KEY ("ContaDestinoId") REFERENCES "Contas" ("ContaId"),
    CONSTRAINT "FK_Lancamentos_Contas_ContaId" FOREIGN KEY ("ContaId") REFERENCES "Contas" ("ContaId") ON DELETE CASCADE,
    CONSTRAINT "FK_Lancamentos_SubCategorias_SubCategoriaId" FOREIGN KEY ("SubCategoriaId") REFERENCES "SubCategorias" ("SubCategoriaId")
);

CREATE TABLE LancamentosInvestimentoLink (
                            LinkId INTEGER PRIMARY KEY AUTOINCREMENT,
                            LancamentoId INTEGER NOT NULL UNIQUE,
                            Status INTEGER NOT NULL,
                            MovimentacaoId INTEGER,
                            DataProcessamento TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
                            FOREIGN KEY (LancamentoId) REFERENCES Lancamentos(LancamentoId),
                            FOREIGN KEY (MovimentacaoId) REFERENCES MovimentacoesInvestimento(MovimentacaoId)
                        );

CREATE TABLE "MensagensAutomaticas" (
    "MensagemId" INTEGER NOT NULL CONSTRAINT "PK_MensagensAutomaticas" PRIMARY KEY AUTOINCREMENT,
    "Mensagem" TEXT NOT NULL,
    "DataExibicao" TEXT NOT NULL,
    "Persistente" INTEGER NOT NULL DEFAULT 0,
    "TipoRecorrencia" INTEGER NULL,
    "DataInicio" TEXT NULL,
    "DataFim" TEXT NULL,
    "CorLetra" TEXT NULL,
    "CorFundo" TEXT NULL,
    "Ativa" INTEGER NOT NULL DEFAULT 1,
    "DataCriacao" TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
    "UltimaExibicao" TEXT NULL
, "EnviarPorEmail" INTEGER NOT NULL DEFAULT 0, "EnviarPorTelegram" INTEGER NOT NULL DEFAULT 0, "UltimoEnvioEmail" TEXT NULL, "UltimoEnvioTelegram" TEXT NULL, LidaEm TEXT NULL);

CREATE TABLE MovimentacoesInvestimento (
                            MovimentacaoId INTEGER PRIMARY KEY AUTOINCREMENT,
                            InvestimentoId INTEGER,
                            CarteiraId INTEGER NOT NULL,
                            LancamentoId INTEGER,
                            TipoMovimentacao INTEGER NOT NULL,
                            Data TEXT NOT NULL,
                            Quantidade DECIMAL NOT NULL,
                            PrecoUnitario DECIMAL NOT NULL,
                            ValorTotal DECIMAL NOT NULL,
                            Observacao TEXT,
                            IsAvulso INTEGER NOT NULL DEFAULT 0,
                            NomeAvulso TEXT,
                            FOREIGN KEY (InvestimentoId) REFERENCES Investimentos(InvestimentoId),
                            FOREIGN KEY (CarteiraId) REFERENCES CarteirasInvestimento(CarteiraId),
                            FOREIGN KEY (LancamentoId) REFERENCES Lancamentos(LancamentoId)
                        );

CREATE TABLE ObraCategoriasMaterial (ObraCategoriaMaterialId INTEGER PRIMARY KEY AUTOINCREMENT, ObraId INTEGER NOT NULL, Nome TEXT NOT NULL, DataCriacao TEXT NOT NULL, FOREIGN KEY (ObraId) REFERENCES Obras(ObraId) ON DELETE CASCADE);

CREATE TABLE ObraLancamentoPedreiroAvulsos (
                    Id INTEGER PRIMARY KEY AUTOINCREMENT,
                    ObraId INTEGER NOT NULL,
                    ObraPedreiroId INTEGER NOT NULL,
                    Data TEXT NOT NULL,
                    Descricao TEXT NOT NULL DEFAULT '',
                    Valor TEXT NOT NULL DEFAULT '0',
                    Ignorar INTEGER NOT NULL DEFAULT 0,
                    DataCriacao TEXT NOT NULL DEFAULT (datetime('now','localtime')),
                    FOREIGN KEY (ObraId) REFERENCES Obras(ObraId) ON DELETE CASCADE,
                    FOREIGN KEY (ObraPedreiroId) REFERENCES ObraPedreiros(ObraPedreiroId) ON DELETE CASCADE
                );

CREATE TABLE ObraLancamentoPedreiros (
                        Id INTEGER PRIMARY KEY AUTOINCREMENT,
                        ObraId INTEGER NOT NULL,
                        LancamentoId INTEGER NOT NULL,
                        ObraPedreiroId INTEGER NULL, Ignorar INTEGER NOT NULL DEFAULT 0,
                        FOREIGN KEY (ObraId) REFERENCES Obras(ObraId) ON DELETE CASCADE,
                        FOREIGN KEY (LancamentoId) REFERENCES Lancamentos(LancamentoId) ON DELETE CASCADE,
                        FOREIGN KEY (ObraPedreiroId) REFERENCES ObraPedreiros(ObraPedreiroId) ON DELETE SET NULL
                    );

CREATE TABLE ObraLancamentosAvulsos (
                    Id INTEGER PRIMARY KEY AUTOINCREMENT,
                    ObraId INTEGER NOT NULL,
                    Data TEXT NOT NULL,
                    Descricao TEXT NOT NULL DEFAULT '',
                    SubCategoriaId INTEGER NOT NULL,
                    Valor TEXT NOT NULL DEFAULT '0',
                    Ignorar INTEGER NOT NULL DEFAULT 0,
                    DataCriacao TEXT NOT NULL DEFAULT (datetime('now','localtime')),
                    FOREIGN KEY (ObraId) REFERENCES Obras(ObraId) ON DELETE CASCADE,
                    FOREIGN KEY (SubCategoriaId) REFERENCES SubCategorias(SubCategoriaId)
                );

CREATE TABLE ObraLancamentosIgnorados (
                    Id INTEGER PRIMARY KEY AUTOINCREMENT,
                    ObraId INTEGER NOT NULL,
                    LancamentoId INTEGER NOT NULL,
                    FOREIGN KEY (ObraId) REFERENCES Obras(ObraId) ON DELETE CASCADE,
                    FOREIGN KEY (LancamentoId) REFERENCES Lancamentos(LancamentoId) ON DELETE CASCADE
                );

CREATE TABLE ObraLancamentosMaterial (Id INTEGER PRIMARY KEY AUTOINCREMENT, ObraId INTEGER NOT NULL, LancamentoRef TEXT NOT NULL, ObraCategoriaMaterialId INTEGER NOT NULL, FOREIGN KEY (ObraId) REFERENCES Obras(ObraId) ON DELETE CASCADE, FOREIGN KEY (ObraCategoriaMaterialId) REFERENCES ObraCategoriasMaterial(ObraCategoriaMaterialId) ON DELETE CASCADE);

CREATE TABLE ObraPedreiros (
                        ObraPedreiroId INTEGER PRIMARY KEY AUTOINCREMENT,
                        ObraId INTEGER NOT NULL,
                        Nome TEXT NOT NULL,
                        DataCriacao TEXT NOT NULL DEFAULT (datetime('now','localtime')), Funcao TEXT NOT NULL DEFAULT '',
                        FOREIGN KEY (ObraId) REFERENCES Obras(ObraId) ON DELETE CASCADE
                    );

CREATE TABLE Obras (
                        ObraId INTEGER PRIMARY KEY AUTOINCREMENT,
                        Nome TEXT NOT NULL DEFAULT 'Nova Obra',
                        DataInicio TEXT NOT NULL,
                        DataFim TEXT NULL,
                        OrcamentoMaoDeObra TEXT NOT NULL DEFAULT '0',
                        OrcamentoMaterial TEXT NOT NULL DEFAULT '0',
                        Ativa INTEGER NOT NULL DEFAULT 1,
                        Observacao TEXT NULL,
                        DataCriacao TEXT NOT NULL DEFAULT (datetime('now','localtime'))
                    );

CREATE TABLE OrcamentoCategorias (
                            OrcamentoCategoriaId INTEGER PRIMARY KEY AUTOINCREMENT,
                            OrcamentoId INTEGER NOT NULL,
                            CategoriaId INTEGER NOT NULL,
                            SubCategoriaId INTEGER,
                            FOREIGN KEY (OrcamentoId) REFERENCES Orcamentos(OrcamentoId) ON DELETE CASCADE,
                            FOREIGN KEY (CategoriaId) REFERENCES Categorias(CategoriaId),
                            FOREIGN KEY (SubCategoriaId) REFERENCES SubCategorias(SubCategoriaId)
                        );

CREATE TABLE OrcamentoContas (
                            OrcamentoContaId INTEGER PRIMARY KEY AUTOINCREMENT,
                            OrcamentoId INTEGER NOT NULL,
                            ContaId INTEGER NOT NULL,
                            FOREIGN KEY (OrcamentoId) REFERENCES Orcamentos(OrcamentoId) ON DELETE CASCADE,
                            FOREIGN KEY (ContaId) REFERENCES Contas(ContaId)
                        );

CREATE TABLE Orcamentos (
                                OrcamentoId INTEGER PRIMARY KEY AUTOINCREMENT,
                                Nome TEXT NOT NULL,
                                TipoPeriodo INTEGER NOT NULL DEFAULT 3,
                                Valor DECIMAL(18,2) NOT NULL,
                                DataInicio TEXT NOT NULL,
                                DataFim TEXT,
                                Ativo INTEGER NOT NULL DEFAULT 1,
                                DataCriacao TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
                                MensagemAlertaId INTEGER,
                                FOREIGN KEY (MensagemAlertaId) REFERENCES MensagensAutomaticas(MensagemId) ON DELETE SET NULL
                            );

CREATE TABLE "Recorrentes" (
    "RecorrenteId" INTEGER NOT NULL CONSTRAINT "PK_Recorrentes" PRIMARY KEY AUTOINCREMENT,
    "Ativo" INTEGER NOT NULL,
    "CategoriaId" INTEGER NOT NULL,
    "ContaDestinoId" INTEGER NULL,
    "ContaId" INTEGER NOT NULL,
    "DataCriacao" TEXT NOT NULL,
    "Descricao" TEXT NOT NULL,
    "DiaVencimento" INTEGER NOT NULL,
    "LancamentoOrigemId" INTEGER NOT NULL,
    "MesVencimento" INTEGER NULL,
    "Observacao" TEXT NULL,
    "SubCategoriaId" INTEGER NULL,
    "Tags" TEXT NULL,
    "TipoRecorrencia" INTEGER NOT NULL,
    "TipoTransacao" INTEGER NOT NULL,
    "UltimaGeracao" TEXT NULL,
    "Valor" decimal(18,2) NOT NULL,
    CONSTRAINT "FK_Recorrentes_Categorias_CategoriaId" FOREIGN KEY ("CategoriaId") REFERENCES "Categorias" ("CategoriaId") ON DELETE CASCADE,
    CONSTRAINT "FK_Recorrentes_Contas_ContaDestinoId" FOREIGN KEY ("ContaDestinoId") REFERENCES "Contas" ("ContaId"),
    CONSTRAINT "FK_Recorrentes_Contas_ContaId" FOREIGN KEY ("ContaId") REFERENCES "Contas" ("ContaId") ON DELETE CASCADE,
    CONSTRAINT "FK_Recorrentes_Lancamentos_LancamentoOrigemId" FOREIGN KEY ("LancamentoOrigemId") REFERENCES "Lancamentos" ("LancamentoId") ON DELETE CASCADE,
    CONSTRAINT "FK_Recorrentes_SubCategorias_SubCategoriaId" FOREIGN KEY ("SubCategoriaId") REFERENCES "SubCategorias" ("SubCategoriaId")
);

CREATE TABLE "SubCategorias" (
    "SubCategoriaId" INTEGER NOT NULL CONSTRAINT "PK_SubCategorias" PRIMARY KEY AUTOINCREMENT,
    "Nome" TEXT NOT NULL,
    "CategoriaId" INTEGER NOT NULL,
    "DataCriacao" TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
    CONSTRAINT "FK_SubCategorias_Categorias_CategoriaId" FOREIGN KEY ("CategoriaId") REFERENCES "Categorias" ("CategoriaId") ON DELETE RESTRICT
);

CREATE TABLE "TiposConta" (
    "TipoId" INTEGER NOT NULL CONSTRAINT "PK_TiposConta" PRIMARY KEY AUTOINCREMENT,
    "Tipo" TEXT NOT NULL,
    "DataCriacao" TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

CREATE TABLE Veiculos (
                    VeiculoId INTEGER NOT NULL CONSTRAINT PK_Veiculos PRIMARY KEY AUTOINCREMENT,
                    Tipo INTEGER NOT NULL,
                    Marca TEXT NOT NULL,
                    Modelo TEXT NOT NULL,
                    Versao TEXT NULL,
                    AnoFabricacao INTEGER NULL,
                    AnoModelo INTEGER NULL,
                    Placa TEXT NULL,
                    Renavam TEXT NULL,
                    Chassi TEXT NULL,
                    Cor TEXT NULL,
                    DataCompra TEXT NULL,
                    Quilometragem DECIMAL NULL,
                    Observacoes TEXT NULL,
                    Ativo INTEGER NOT NULL DEFAULT 1,
                    DataCriacao TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
                );

CREATE INDEX IX_CarteirasInvestimento_Nome ON CarteirasInvestimento(Nome);

CREATE INDEX "IX_CategoriasAutomaticas_CategoriaId" ON "CategoriasAutomaticas" ("CategoriaId");

CREATE UNIQUE INDEX "IX_CategoriasAutomaticas_Descricao" ON "CategoriasAutomaticas" ("Descricao");

CREATE INDEX "IX_CategoriasAutomaticas_SubCategoriaId" ON "CategoriasAutomaticas" ("SubCategoriaId");

CREATE UNIQUE INDEX "IX_Categorias_Nome" ON "Categorias" ("Nome");

CREATE INDEX "IX_Contas_NomeConta" ON "Contas" ("NomeConta");

CREATE INDEX "IX_Contas_TipoContaId" ON "Contas" ("TipoContaId");

CREATE INDEX IX_Investimentos_CarteiraId_Ativo ON Investimentos(CarteiraId, Ativo);

CREATE INDEX IX_Investimentos_Ticker ON Investimentos(Ticker);

CREATE UNIQUE INDEX IX_LancamentosInvestimentoLink_LancamentoId ON LancamentosInvestimentoLink(LancamentoId);

CREATE INDEX IX_LancamentosInvestimentoLink_Status ON LancamentosInvestimentoLink(Status);

CREATE INDEX "IX_Lancamentos_Ano_Mes" ON "Lancamentos" ("Ano", "Mes");

CREATE INDEX "IX_Lancamentos_CategoriaId" ON "Lancamentos" ("CategoriaId");

CREATE INDEX "IX_Lancamentos_ContaDestinoId" ON "Lancamentos" ("ContaDestinoId");

CREATE INDEX "IX_Lancamentos_ContaId" ON "Lancamentos" ("ContaId");

CREATE INDEX "IX_Lancamentos_DataCompetencia" ON "Lancamentos" ("DataCompetencia");

CREATE INDEX "IX_Lancamentos_Pago" ON "Lancamentos" ("Pago");

CREATE INDEX "IX_Lancamentos_SubCategoriaId" ON "Lancamentos" ("SubCategoriaId");

CREATE INDEX "IX_Lancamentos_TipoTransacao" ON "Lancamentos" ("TipoTransacao");

CREATE INDEX "IX_MensagensAutomaticas_Ativa" ON "MensagensAutomaticas" ("Ativa");

CREATE INDEX IX_MovimentacoesInvestimento_CarteiraId ON MovimentacoesInvestimento(CarteiraId);

CREATE INDEX IX_MovimentacoesInvestimento_Data ON MovimentacoesInvestimento(Data);

CREATE INDEX IX_MovimentacoesInvestimento_InvestimentoId ON MovimentacoesInvestimento(InvestimentoId);

CREATE INDEX IX_MovimentacoesInvestimento_LancamentoId ON MovimentacoesInvestimento(LancamentoId);

CREATE INDEX IX_MovimentacoesInvestimento_TipoMovimentacao ON MovimentacoesInvestimento(TipoMovimentacao);

CREATE UNIQUE INDEX IX_ObraLancamentosIgnorados_ObraId_LancamentoId
                    ON ObraLancamentosIgnorados (ObraId, LancamentoId);

CREATE INDEX IX_OrcamentoCategorias_OrcamentoId ON OrcamentoCategorias(OrcamentoId);

CREATE INDEX IX_OrcamentoContas_OrcamentoId ON OrcamentoContas(OrcamentoId);

CREATE INDEX IX_Orcamentos_Ativo ON Orcamentos(Ativo);

CREATE INDEX "IX_Recorrentes_CategoriaId" ON "Recorrentes" ("CategoriaId");

CREATE INDEX "IX_Recorrentes_ContaDestinoId" ON "Recorrentes" ("ContaDestinoId");

CREATE INDEX "IX_Recorrentes_ContaId" ON "Recorrentes" ("ContaId");

CREATE INDEX "IX_Recorrentes_LancamentoOrigemId" ON "Recorrentes" ("LancamentoOrigemId");

CREATE INDEX "IX_Recorrentes_SubCategoriaId" ON "Recorrentes" ("SubCategoriaId");

CREATE INDEX "IX_SubCategorias_CategoriaId" ON "SubCategorias" ("CategoriaId");

CREATE INDEX "IX_SubCategorias_Nome" ON "SubCategorias" ("Nome");

CREATE UNIQUE INDEX "IX_TiposConta_Tipo" ON "TiposConta" ("Tipo");

CREATE INDEX IX_Veiculos_Placa ON Veiculos (Placa);

CREATE INDEX IX_Veiculos_Renavam ON Veiculos (Renavam);
