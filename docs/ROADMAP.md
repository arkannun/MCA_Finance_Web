# Roadmap de migração — Controle Financeiro original

## Marcos
1. Base financeira v0.1: API autenticada, cópia SQLite, dashboard, CRUD básico, transferência atômica, parcelas, filtros, pagamentos em lote, CSV, impressão e backup.
2. v0.2: competência mês/ano + lançamento automático + pagamento programado/efetivo por data, recorrência mensal/anual idempotente (automação opt-in), ações de grupo e lote, conversão, duplicação, unificação, alteração de competência e pagamentos. v0.18: filtros avançados, favoritos, atalhos contextuais e seleção de intervalo. v1.0 fecha sugestões, atalhos contextuais e recorrência integrada.
3. Cadastros: v0.5 implementa edição de tipos de conta, ordenação, pesquisa, movimentação e mesclagem de categorias/subcategorias com prévia e backup. v0.21 acrescenta logos/ícones em formatos comuns, exclusão protegida e exportações CSV dos cadastros. Pendentes revisão manual de transferências legadas e mapeamentos especializados. v0.20 lista divergências e registros sem vínculo sem alterá-los. Importação Excel retirada do escopo por solicitação do proprietário.
4. Cartões, contas, orçamentos e relatórios: v0.10 completa a etapa funcional de cartões com configuração do ciclo, compras, fechamento e conferência manual, pagamento parcial/adiantado/programado, realocação de transferências, antecipação de parcelas individuais ou proporcional e gráficos/CSV/PDF. Integração automática com operadora permanece fora do escopo. Alertas de orçamento e PDFs especializados foram acrescentados na v0.17. Na v0.3, implementados orçamentos com períodos/vínculos, relatórios de intervalo comparativo por conta/categoria/subcategoria e exportação CSV. Na v0.4, adicionados detalhes de cartões por conta/competência, projeção de parcelas e formulário de transferência para pagamento; forma de pagamento retirada do lançamento. Na v0.6, relatório em árvore por categoria e subcategoria, com detalhamento, ordenação e impressão dos grupos.
5. Investimentos: v0.7 implementa carteiras, ativos, movimentações, avulsos, vinculação/ignorar/restaurar, cálculo de preço médio, posição, resultados e cotações manuais. V0.8: consulta de cotações brapi/CoinGecko com fonte/data e preservação em falhas, CDI diário SGS 12 bruto por aporte sem eventos posteriores, gráfico de proventos recebidos. V0.9: evolução histórica pelo custo e proventos por carteira/ativo, ganhos e perdas, relatórios CSV/PDF, agendamento opt-in, CDI por lote com FIFO confirmado, vencimentos e IR/IOF estimados para regime informado, exclusão protegida de cadastros. Etapa funcional portada; validação com o usuário e recursos avançados (conciliação, históricos de cotações e contratos especiais) ficam fora desta entrega.
6. Obras: v0.11 implementa cadastro/edição/encerramento/reabertura, orçamento, associação automática/manual de despesas e parcelas, materiais, funcionários, distribuição por lançamento e por grupo, ignorados, avulsos, gráficos, relatório CSV/PDF por impressão e exclusão com backup. Validação do proprietário pendente.
7. Veículos: v0.12 implementa migração aditiva das tabelas ausentes, cadastro completo, principal, vínculo automático de todos os lançamentos da categoria, reatribuição individual/em lote/grupo, abastecimento, consumo, custo/km, manutenção/alertas, gráficos e CSV/PDF. Validação do proprietário pendente.
8. Administração v0.15: notificações Web Push e e-mail opt-in, configuração local de segredos, agenda no servidor, restauração, HTTPS doméstico, empacotamento e atualização. v0.19: histórico administrativo separado, ações financeiras e de acesso, filtros, CSV, classificação do resultado e preservação ao restaurar o financeiro. Não é auditoria forense nem trilha antes/depois; validação no navegador real pendente.
9. Validação de paridade e migração definitiva: v0.20 acrescentou tela de saldos históricos por competência/exibição/dias de pagamento e conferência somente leitura de vínculos, datas e categorias. v1.0 conclui refinamentos funcionais e revisão assistida dos legados com operações seguras. A homologação em Windows/celular e a validação de integrações reais continuam necessárias antes de abandonar o aplicativo antigo.

## Invariantes
- Manter identificadores e vínculos no banco copiado; não inventar registros para corrigir histórico.
- Transferências não alteram o saldo consolidado quando ambas as contas estão incluídas, não representam receita ou despesa.
- Usar centavos inteiros nas operações monetárias; não perder o valor restante de parcela.
- Despesa, receita, transferência codificadas como 2, 1, 3. Magnitude positiva no armazenamento legado, sinal derivado na visualização.
- Datas de competência, exibição, pagamento e criação são conceitos separados.
- Operações de múltiplos registros precisam de transação e validação de vínculo.
- Não migrar credenciais existentes para artefatos, repositório ou logs; configurar novamente.
- Não publicar dados financeiros nem habilitar internet sem configuração de segurança e autorização.

## Constatações sobre a origem

- O programa Windows Forms tem estrutura e migrations legadas parcialmente divergentes do SQLite real; não reaplicar migrations antigas cegamente.
- Transferências sem vínculo exigem auditoria antes de correção. Não inventar registros para corrigir discrepâncias.
- Dados pessoais, bancos de produção, datas de atividade, contagens e credenciais não devem ser publicados. Testes usam dados sintéticos; a leitura de versões legadas é feita em cópia privada.

## Testes desta entrega
Oito testes automatizados: saldo, transferências, parcelamento, competência de exibição, validação, cópia não destrutiva, edição/pagamento/exclusão e API autenticada com bloqueio de origem externa, backup e logout. Teste de importação executado com o banco real: contagens preservadas, integridade OK, credenciais limpas, checksum da origem inalterado. A interface passou na checagem sintática; teste visual automatizado não foi possível porque o Chromium local não estava instalado funcionalmente. Ainda é necessário testar no Windows e celular.

## Validação v0.2
16 testes automatizados aprovados incluindo exemplo de janeiro/2027, vencimento em 31 de janeiro e 28 de fevereiro, status por data, regras de recorrência e conflitos, grupos de parcelas, conversão/unificação, backup e API autenticada. Módulos especializados ainda pendentes. A atualização preserva o banco e as credenciais; duas tabelas auxiliares são criadas no banco web para controle de recorrência e configuração.

## Validação v0.3
23 testes automatizados aprovados, incluindo sete das doze parcelas de 08/2026 a 07/2027 antecipadas para 12/2026 com desconto e distribuição exata de centavos, edição em lote de vários campos, detecção de prévia desatualizada, transferências, períodos de orçamento e relatório comparativo. Ainda é necessário testar a interface visual no Windows e celular.

## Validação v0.4
27 testes automatizados aprovados, incluindo a preservação do metadado legado de forma de pagamento, reconhecimento de cartões, transferências sem dupla contabilização, saldo acumulado, parcelas futuras e recálculo após antecipação. Interface passou na verificação sintática. O proprietário confirmou funcionamento geral da v0.3 no celular; a nova interface de cartões ainda precisa de verificação visual.

## Validação v0.5
34 testes automatizados aprovados, incluindo API, reorganização das classificações com vínculos, bloqueios, preservação do saldo e gráfico de 12 competências. Teste de execução das funções da interface com DOM simulado (não é teste visual em navegador). Tema escuro e claro, interface adaptável. Ainda será necessário conferir a renderização nos navegadores Windows/celular do proprietário.

## Validação v0.6
36 testes automatizados aprovados, incluindo soma exata por ID da categoria/subcategoria, nomes repetidos, lançamentos sem subcategoria, transferência excluída dos totais, base de datas e conta, execução simulada dos controles do relatório. A impressão e o layout responsivo ainda precisam de verificação visual no navegador do proprietário.

## Validação v0.6.1
37 testes automatizados aprovados: adicionalmente, paletas derivadas de cores extremas e inválidas, contraste dos textos e valores sobre os três fundos em ambos os temas, além do contrato HTML de cada grupo. Atualização de uma instalação temporária v0.6.0 validada com banco de demonstração e arquivo de autenticação de teste: hashes inalterados e backup SQLite íntegro. Ainda falta confirmar o resultado visual em navegador (Windows e celular).

## Validação v0.7
43 testes automatizados aprovados, incluindo cálculo de custo e preço médio, venda/resgate, frações, proventos, cotação ausente, avulsos, referências e proteção do caixa, API autenticada e DOM simulado. Consulta sobre cópia temporária do banco legado sem alteração de registros ou vínculos. Não há migração de esquema de investimentos nesta versão. A renderização visual em Windows/celular ainda precisa de conferência.


## Inventário de funcionalidades e paridade (v0.18)

| Área original | Situação na web | Falta para paridade |
|---|---|---|
| Obras (FrmCadObra, FrmEditarObra, FrmNovaObra) | Etapa funcional portada em v0.11 | Conferência de totais com o proprietário (regras de classificação/pendências refinadas), PDF paginado dedicado na v0.17; validação visual pendente |
| Veículos (FrmCadVeículos, FrmVeiculo) | Etapa funcional portada em v0.12 | Conferência em uso real do histórico de quilometragem/consumo, PDF dedicado implementado na v0.17 |
| Investimentos (FrmInvestimentos, FrmGraficoInvestimentos) | Etapa funcional implementada na v0.9; a validar pelo proprietário | Histórico real de preços, conciliação, operações de renda fixa com cupons/contratos complexos e apuração fiscal oficial ficam fora desta etapa |
| Cartões | Etapa funcional portada na v0.10, incluindo ciclo, fechamento manual, pagamento e antecipação individual; funcionamento geral confirmado pelo proprietário | Integração automática com operadoras e validação de uso real |
| Categorias automáticas (FrmCadCategoriaAutomatica) | Portado na v0.13: criação, edição, filtros, ordenação, contas e exclusão em lote | Validar uso real; revisão/fusão de duplicatas legadas e atalhos específicos podem ser refinados |
| Mensagens e configurações (FrmCadMensagens, FrmConfiguracoes) | Portado na v0.15: e-mail TLS e notificações Web Push opt-in, agenda, gestão de dispositivos, histórico técnico, backup/restauração pela interface | Validar entrega real no celular/e-mail e certificado Windows; auditoria administrativa completa |
| Relatórios financeiros e exportações | v0.16: seis visões analíticas, filtros avançados, comparativos, saldos de referência, rankings, CSV por visão e PDF A4 dedicado | v0.17: seletor redesenhado e PDFs específicos de investimentos, veículos, obras e rateio; validar layout em uso real |
| Rateio doméstico (FrmFeu) | Portado na v0.14: categorias/subcategorias, fixos, percentuais, vigências, gráficos, memória de cálculo e CSV/PDF | Validar seleção de classificações e parâmetros reais na instalação privada |
| Lançamentos e recorrências | v0.18: filtros do WinForms, favoritos compartilhados, seleção de intervalo, atalhos e apuração de resultados filtrados | Validar valores legados, atalhos específicos de outros módulos e saldos históricos em uso real |
| Migração e segurança | Parcial | Validação final de paridade e testes reais de celular/Windows; HTTPS doméstico opcional e restauração segura implementados |

Importação Excel não será reintroduzida a pedido do proprietário. A tela antiga de cadastro de dólar examinada contém apenas inicialização do formulário; não tratada como uma função completa.

## Validação v0.8
49 testes automatizados, incluindo contratos dos provedores com respostas simuladas, validação de moeda/símbolo, falhas sem sobrescrita, concorrência, cálculo diário SGS 12 (em vez da série 11), separação de resultados de caixa, UI e cores. A API externa real depende da rede/chaves locais; validar em uso real. Sem alteração de esquema: os metadados de cotações e a série CDI usam McaWebConfiguracao existente. Confirmação visual no dispositivo do proprietário ainda necessária.

## Validação v0.9
55 testes automatizados aprovados, abrangendo API autenticada, bloqueio de automação em demonstração, evolução histórica sem cotação retroativa, exclusão protegida, agendamento e falhas simuladas, lotes FIFO, vencimento, IR/IOF por lote e DOM simulado. As consultas externas reais e o layout no Windows e celular precisam de validação pelo proprietário. A atualização reutiliza a tabela McaWebConfiguracao, sem migrar o esquema ou sobrescrever dados.

## Validação v0.10
66 testes automatizados aprovados, incluindo datas de corte/vencimento e meses curtos, virada do ano, compra parcelada, pagamento antecipado sem mudar despesa, alteração de pagamento já programado, fechamento parcial/divergente e reabertura, créditos, proteção de faturas fechadas, antecipação de sete parcelas de doze e valores individuais R$ 190, R$ 195, R$ 199 com total R$ 584, desconto R$ 16; verificada sincronização com gráficos, relatório e caixa. API autenticada/CSRF e DOM simulado. Sem migração de esquema: metadados de ciclo e fechamento em McaWebConfiguracao. Conferência visual no computador/celular e extrato real ainda necessárias.

## Validação v0.11
72 testes automatizados aprovados, incluindo seis novos testes de obras: períodos, grupo completo de parcelas, conflito de períodos, classificação, vínculos legados, avulsos, ignorados, encerramento/reabertura, exclusão protegida, antecipação de cartão em valores individuais e reconciliação com relatórios. Testes existentes de API e DOM simulado estendidos às operações e às seis abas de Obras. Consulta em cópia do banco original com comparação de hashes das tabelas e checagem de integridade; sem alteração dos dados existentes nem da origem. Os testes de atualização direta e por atualizador preservam o banco e a autenticação. Nenhuma migração de esquema: utiliza as tabelas originais e a tabela de configuração para vínculo manual. O layout no navegador real e a validação dos totais com o proprietário continuam necessários.

## Próximas entregas sugeridas (histórico da v0.11)
1. Auditoria de paridade de lançamentos/recorrências/contas e revisão de casos legados; validar os filtros e atalhos da v0.18 no Windows/celular.
2. Auditoria administrativa de operações e conferência de integridade.
3. Validar os alertas de orçamento v0.17 em canais reais; avaliar histórico real de cotações e integrações somente se solicitadas.

## Validação v0.12
80 testes automatizados aprovados, incluindo oito novos testes de veículos: migração do esquema legado; associação retroativa e automática (IPVA, multas, impostos, seguro e demais subcategorias); principal, troca individual/em lote e parcelas, exclusões/reativações, recorrências, reclassificações, antecipação individual de valores, consumo ponderado por tanque cheio/parcial e GNV separado, consistência de históricos técnicos com os lançamentos e alertas. API autenticada e interface DOM simulada ampliadas às seis abas. A cópia privada da base original foi migrada e teve quantidade/soma elegível conferidas, sem reescrever os registros originais. O ZIP não inclui data, banco ou credenciais. A migração das tabelas auxiliares ocorre ao iniciar; exige backup prévio recomendado. Validação visual e funcional pelo proprietário no Windows e celular ainda necessária.


## Validação v0.13

85 testes automatizados aprovados, com novos cenários de captura de abastecimento no lançamento e no cartão, dados incompletos, conclusão sem duplicação financeira, compra parcelada, antecipação individual, interrupção de consumo por lacunas, recarga elétrica incompleta/completa/parcial, energia e custo estimado/real, autonomia, categorias automáticas (CRUD, pesquisa e validação) e contratos autenticados/CSRF e DOM simulado ampliados. A migração é aditiva e idempotente. Não há integração com carregadores ou medidores: os kWh e tarifas são informados pelo usuário. A energia é técnica e não duplica a fatura de luz. O modelo Citycoco é opcional, sem inserção automática no banco. A validação no navegador real e o teste na instalação Windows/celular do proprietário permanecem necessários.


## Validação v0.14

95 testes automatizados aprovados, incluindo rateio por competência contábil/exibição, despesas/estornos, transferências excluídas, parcelas antecipadas, distribuição exata de centavos, vigências, concorrência, seleção e mesclagem segura de subcategorias, abastecimentos avulsos históricos e pagos por terceiros, volume/valor desconhecido, interrupção de intervalos e correção posterior, possível duplicidade de evento e ausência de alterações no financeiro. Contratos API autenticada/CSRF e DOM simulado ampliados. Paridade dos totais com a fórmula do programa C# conferida em 19 competências da cópia privada, utilizando os parâmetros originais apenas no teste local. A atualização direta, a integridade e o reinício foram verificados sem reescrever tabelas originais ou alterar autenticação. O rateio usa a configuração existente; uma tabela aditiva armazena os abastecimentos avulsos. Conferência visual e funcional no navegador real de computador/celular ainda é necessária.


## Validação v0.15

104 testes automatizados aprovados, incluindo DOM simulado, API, backend, SMTP TLS local e criptografia Web Push. Notificações por e-mail SMTP/TLS e Web Push, agendamento e envio opt-in apenas; nenhum Telegram ou caixa de mensagens. Regras legadas migradas inativas e preservadas; deduplicação persistente. Backups online manuais e automáticos com retenção seletiva, importação, download, conferência, restauração pela interface, backup prévio e preservação de autenticação. HTTPS local opcional, sem expor rede/internet. Testes de criptografia, SMTP local, API e cópia privada do banco original com integridade e hash da origem conferidos. Envio real, confiança do certificado Windows/celular e paridade visual ainda precisam de validação pelo proprietário. A política de backup e credenciais ficam fora do banco financeiro.


## Validação v0.16

110 testes aprovados, incluindo cálculos de períodos, categorias, saldos de referência, transferências, parcelas individuais, CSVs, PDF A4 com paginação, DOM simulado e API autenticada. Conferência em 74 combinações de competência/base numa cópia privada do SQLite original, sem reescrever registros financeiros ou modificar a origem. O PDF de demonstração foi renderizado e conferido. Não há migração adicional ou alteração de notificações/backup. A etapa de validação visual no navegador real do proprietário e paridade final dos demais módulos permanece pendente.

## Validação v0.17

115 testes aprovados, incluindo os 110 anteriores, quatro testes de PDFs especializados e um teste de alertas de orçamento com transporte simulado; os contratos da API e DOM simulados também foram ampliados. Relatórios analíticos e completos, com os mesmos cálculos das telas e paginação. Alertas opt-in por dois níveis e deduplicação persistente, privacidade e pausa; estado/configuração fora do banco financeiro. Sem migração adicional de esquema. PDFs sintéticos renderizados e conferidos. O navegador real, a entrega push/SMTP real e a paridade final ainda requerem validação no computador/celular do proprietário. Próxima etapa: auditoria administrativa e revisão de filtros, atalhos e legado.

## Validação v0.18

122 testes aprovados (115 anteriores + 7 novos), incluindo presets persistentes, validação e rejeição de entradas inválidas, API autenticada, DOM simulado, busca sem acentos com palavras combinadas, datas inclusivas/fuso horário, valores em centavos, consulta limitada por competência contábil/exibição, registros legados com exibição parcial, seleção em intervalo e proteção de itens fora do filtro, totais de transferências e atalhos por contexto. 108 consultas em cópia privada do banco original tiveram resultados equivalentes à seleção pelos campos de competência; integridade e registros financeiros intactos. Sem alteração de esquema; favoritos usam McaWebConfiguracao. A verificação visual e o comportamento das teclas no navegador do proprietário permanecem pendentes. Próxima etapa: auditoria administrativa e paridade final.


## Validação v0.19

126 testes automatizados aprovados. Auditoria em SQLite separado, com arquivo exclusivo para demonstração, inclusão antes das operações reconhecidas, desfecho por status HTTP ou interrupção, paginação, filtros pelo dia de São Paulo e CSV limitado. A API protege a consulta e exportação por sessão e conexão protegida, não recebe corpos de requisição na auditoria e preserva eventos ao restaurar o financeiro. Exportações do navegador e prévias não são registradas. Rotinas automáticas registram resultados em melhor esforço; notificações já têm histórico próprio. Nenhuma alteração no esquema financeiro. Próxima etapa: revisão de paridade com WinForms, testes integrados em cópia privada e validação de Windows/celular com o proprietário.


## Revisão de paridade v0.20 — inventário por grupos de telas

| WinForms | Versão web / situação |
|---|---|
| FrmPrincipal, FrmPrincipalMaks, FrmDashboard | Visão geral, atalhos, tendência e categorias; revisão visual final necessária. O cálculo segue as regras web, não o checkbox Pago do WinForms. |
| FrmCadLancamento, FrmListaLancamentos, FrmFiltroLancamentos, FrmCompetenciaExibicao | Cadastro, lista, filtros, CSV, atalhos, grupos, transferência, parcelamento, duplicação, unificação e ajustes em lote. Sugestões e atalhos contextuais concluídos na v1.0. |
| FrmRecorrentes, FrmEditarRecorrente | Regras, geração manual e automática, proteção de ocorrências e edição; v1.0 cria regra junto do lançamento e exclui regra com backup. Mensal e anual são as frequências do C#; valores legados não reconhecidos ficam sinalizados. |
| FrmContaESaldo, FrmSaldoContas | Contas, ordem, saldos e relatórios; v0.20 adicionou saldos acumulados por período e data exata, com curva efetiva/projetada e CSV. |
| FrmCadConta, FrmCadTipoDaConta, FrmCadCategorias, FrmCadSubCategoria, FrmCadCategoriaAutomatica | Cadastro, edição, inativação de contas, cores, regras, migração e mesclagem. v0.21: exclusão protegida, logos/ícones personalizados e CSV de listas cadastrais (alternativa a XLSX). |
| FrmDashboardCartoes, FrmCartaoDetalhes | Faturas, pagamentos, realocação, antecipação de fatura/parcela, gráfico e relatório. Sem importação automática da operadora. |
| FrmGraficoCategorias, FrmGraficoSubCategorias, FrmSelecionarPeriodoRelatorio | Relatórios analíticos, árvore de categorias, totais, CSV e PDF. |
| FrmOrcamentos, FrmOrcamentoEditar, FrmOrcamentoDetalhe | Orçamentos por vínculo/período, indicadores, alertas e relatórios. |
| FrmInvestimentos, FrmCadCarteira, FrmCadInvestimento, FrmVincularInvestimento, FrmMovimentacaoAvulsa, FrmGraficoInvestimentos | Carteiras, ativos, vínculo, movimentações, proventos, CDI estimado, cotação e relatórios; conciliação de casos legados continua pendente. |
| FrmCadObra, FrmNovaObra, FrmEditarObra | Obras, vínculos, materiais, responsáveis, avulsos, custos, orçamento e relatórios. |
| FrmCadVeículos, FrmVeiculo | Cadastro e veículo principal, associação, combustível, manutenção, recarga e abastecimentos externos. |
| FrmFeu | Rateio doméstico parametrizável; confirmação do resultado com o proprietário. |
| FrmCadMensagens, FrmConfiguracoes, FrmPendencias, ações de backup | Push e e-mail, notificações agendadas, backups, restauração, auditoria. Mensagens internas, Telegram e checkbox Pago removidos/substituídos conforme orientação. |
| FrmImportarExcel, FrmRevisaoExportacao, FrmValidacaoImportacao | Importação Excel fora do escopo por solicitação. Fluxos específicos vinculados à importação não são recriados. Exportação cadastral independente em CSV concluída na v0.21. |

A lista é uma revisão de funcionalidades em código, não aceite final de todas as telas. A v0.20 não implementa reparo automático de pares legados: pela ambiguidade de registros de ponta única, uma tentativa automática poderia duplicar ou inverter movimento. O novo verificador apresenta referências para análise.

## Validação v0.20
132 testes aprovados; seis novos testes de saldos históricos, data inclusiva, bases, transferências em pares, antecipação individual, posição efetiva/projetada, registros legados, CSV e filtros, com ampliação da API autenticada e DOM simulado. 243 combinações de competência/base/escopo validadas em cópia privada do banco original contra a apuração financeira web; abertura, líquido, fechamento e curva compatíveis. Contas zeradas sem movimento podem ser omitidas do relatório financeiro, mas são exibidas na tela dedicada. Integridade SQLite e registros financeiros preservados. Não foi feita execução do WinForms no Windows nem validação de layout em dispositivo real. Próximo passo: completar recursos de cadastros e revisão de casos legados, antes de homologação 1.0.


## Validação v0.21 — imagens e cadastros

Migração aditiva da tabela de imagens no SQLite, com PNG normalizado, validação no servidor, prévia, troca/remoção, persistência/restauração e tratamento das mesclagens. Exclusão protegida por análise de dependências, confirmação, rechecagem e backup. CSV dos quatro cadastros. Próxima etapa: completar sugestões automáticas e refinamentos de atalhos, revisar casos legados e realizar homologação integrada com o proprietário. A importação Excel continua fora do escopo; exportação nativa XLSX não foi reproduzida, pois há CSV.

140 testes automatizados aprovados, incluindo validação de imagens PNG, edição atômica, restauração de backups, mesclagem, exclusão protegida, autenticação e conversão em canvas simulado. Em cópia privada do SQLite original, a migração e gravação de imagem preservaram os lançamentos e a integridade, e o checksum do banco de origem permaneceu idêntico. O teste visual e a decodificação em navegador real Windows/celular ainda precisam de confirmação do proprietário.


## Marco v1.0 — encerramento do desenvolvimento de migração

O escopo funcional acertado foi implementado: todos os módulos financeiros principais, histórico de saldos, recorrências, cartões, investimentos, obras, veículos, rateio, orçamento, relatórios, configurações, notificações e backup/restauração. Sugestões com uso recente, mescla de regras, atalhos contextuais, recorrência integrada, exclusões protegidas de recorrências/orçamentos e conferência assistida completam as pendências do inventário. A tela frmCadDolar original era apenas um formulário vazio com InitializeComponent, sem funcionalidade a portar.

A versão é uma primeira entrega 1.0 para homologação, não uma garantia de 100% de equivalência em todos os casos reais. 148 testes passaram; 222 combinações de base/mês/escopo em cópia privada do original foram comparadas, sete tabelas originais preservadas, nove consultas de módulos executadas, integridade e chaves estrangeiras verificadas e checksum da origem intacto. A interface foi exercitada por DOM simulado; Windows, celular e provedores externos continuam pendentes de aceite. Não foram reproduzidas importação Excel, Telegram, mensagens internas, forma de pagamento, checkbox Pago e telas exclusivas do fluxo de importação, conforme decisões do proprietário. CSV substitui XLSX nativo; imagens de outro formato são convertidas em PNG pelo navegador e caminhos antigos devem ser selecionados novamente. Não há automação de correção para dados ambíguos. Conciliação dos casos particulares de investimentos/transferências e serviços externos é tarefa de homologação, não alteração automática dos dados.

Use [HOMOLOGACAO.md](HOMOLOGACAO.md) como critério de aceite. Próximas versões passam a ser manutenção corretiva e melhorias solicitadas, não uma sequência obrigatória de portabilidade.


## v1.1 — resumo clássico e redundância de captura
- FrmPrincipalMaks / Ctrl+Shift+S: nova visão com dois livros, cartões de conta e indicadores, preservando semântica Web das datas e transferências.
- Fila offline local criptografada, sincronização em primeiro plano, recibo transacional idempotente, cancelamento seguro, identidade persistente do banco e auditoria.
- Próximos passos opcionais: homologação em Windows/Android/iOS e, se desejado, acesso remoto por túnel privado autenticado. Não abrir portas públicas. Replicação integral e sincronização bidirecional de edições não fazem parte desta versão.


## v1.2 — quitação externa de faturas
- Pagamento avulso sem conta de origem, registro independente com vínculo apenas ao cartão e competência, parcial/integral/programado/antecipado, edição/movimentação/cancelamento e compatibilidade com fechamentos.
- Saldos e relatórios por conta integram o ajuste, sem inflar receitas ou transferências e sem alterar o consumo. Migração aditiva, cópia/restauração SQLite, histórico de cancelamento e auditoria.

## v1.3 — saldo projetado dos cartões e prévia de parcelas

- Prévia em tempo real do valor das parcelas nos lançamentos comuns, compras de cartão e modo offline, com distribuição exata de centavos e parcela inicial. Sem alterações no banco ou regra de gravação.
- Novo gráfico mês a mês para cada cartão com saldo projetado assinado, barras de valor absoluto verdes/vermelhas, zero neutro, clique na fatura e integração com tabela, CSV e impressão. Reutiliza o saldo da API, inclusive pagamentos avulsos/programados e competência de exibição; nenhuma mudança de esquema. 161 testes aprovados.

## v1.3.1 — competência automática pelo fechamento

- Selecionar cartão com ciclo configurado sugere a competência segundo a data atual; compras no dia do corte pertencem à próxima fatura. Escolha manual permanece, pagamento continua independente e cálculo dos vencimentos é opcional. Regra compartilhada entre servidor, formulário online e offline, incluindo mês do vencimento, virada de ano e meses curtos. Lançamentos antigos e pendências offline mantêm suas competências. 164 testes automatizados aprovados.

## v1.3.2 — organização da entrada de dados

- Datas e competência antes da descrição e valor nos formulários de lançamento, edição, compra de cartão e offline. Ordem visual e de tabulação correspondentes, sem alteração financeira ou no esquema SQLite.

## v1.3.3 — competência limpa ao trocar o mês

- Seleção explícita no cabeçalho redefine a consulta de lançamentos para a competência contábil escolhida, sem filtros, favoritos ativos ou seleção residual. Mantém favoritos armazenados e configuração de linhas por página, preserva a base de exibição do painel e permite filtrar novamente. Sem alteração nas datas ou nos dados financeiros.

## v1.3.4 — identidade visual dos cadastros e tabelas

- Cores dos cadastros no fundo da janela e nos seletores de lançamento online, imagens da seleção, subcategoria com cor herdada, valor/tipo indicados por operação, logos maiores de cartão, ajuste dos demonstrativos de saldos. Sem migração de dados. 165 testes automatizados aprovados.

## v1.3.5 — etiquetas na tabela de lançamentos

- Contas, categorias e subcategorias identificadas pelo logo/ícone ampliado, fundo e texto derivados da cor cadastrada; categoria/subcategoria em linhas separadas. Contraste por tema, nomes longos podem quebrar linha, sem mudanças de dados. 166 testes automatizados aprovados.

## v1.3.6 — alinhamento e legibilidade da tabela

- Categoria e subcategoria alinhadas, ícones maiores e iguais, fontes das demais colunas ampliadas e descrição com quebra. Somente estilos, sem mudança financeira. 166 testes automatizados aprovados.

## v1.3.7 — largura uniforme das etiquetas

- Etiquetas de conta e classificação ocupam a largura útil de suas células, com categoria/subcategoria alinhadas dos dois lados. Sem alterações de dados. 166 testes automatizados aprovados.


## v1.3.8 — datas e competências brasileiras

- Componente compartilhado de edição de datas, máscaras dd/mm/aaaa e mm/aaaa, validação e sincronização com os campos ISO originais, calendário nativo opcional. Interface online/offline e cache atualizados. Rótulos de gráficos, prévias e exportações de leitura ajustados, sem migração. 172 testes automatizados aprovados; homologação visual local pendente.


## v1.3.9 — lançamentos consecutivos

- Salvar e continuar nos formulários de lançamento novo e compra no cartão, com confirmação, foco na descrição, conta e datas preservadas, demais dados reiniciados e bloqueio de envios simultâneos. Conservação do contexto offline, edição individual sem alteração, sugestões sem troca automática da conta durante a sequência. 173 testes automatizados aprovados; homologação visual local pendente. Sem migração.


## v1.3.10 — edição de datas por segmentos

- Formato brasileiro preservado, com seleção de dia/mês/ano, setas verticais de alteração, horizontais de navegação, digitação por parte ou integral, validação de calendário e limites. Componentes online e offline atualizados. 178 testes automatizados aprovados; homologação prática pendente. Sem migração de dados.


## v1.3.11 — atualização efetiva do código no navegador

- Rotas públicas de JS/CSS por versão do pacote, dependências vinculadas à mesma versão, cache offline atualizado sem tocar no cofre, página offline com rede preferencial e fallback em cache. Captura e normalização das teclas no componente brasileiro. 180 testes automatizados aprovados, incluindo HTTP e simulação de cache anterior. Homologação no navegador do proprietário pendente. Sem migração.


## v1.3.12 — padrões de abastecimento

- Data real segue automaticamente pagamento (ou data da compra no formulário específico do cartão) até edição manual; novos abastecimentos sugerem Etanol e tanque cheio. Restauração dos padrões nas entradas em sequência e no modo offline, sem modificar dados existentes ou regras de consumo.


## v1.3.13 — melhorias de uso diário

- Tags memorizadas nas sugestões automáticas, migração aditiva SQLite, saldo credor nas fichas dos cartões, edição de categoria pai com prévia e backup, subcategoria em transferências de pagamento de fatura. Recorrências financeiras removidas da interface e desativadas no servidor; dados históricos preservados.
