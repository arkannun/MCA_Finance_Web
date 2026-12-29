# Manual de recursos — MCA Finance Web v1.3.13

Aplicação local, de uso pessoal, acessível pelo computador e celular na rede privada. O código não inclui dados financeiros pessoais. As versões Web e WinForms usam bancos independentes.

## Visão geral
- Selecione competência mês/ano e, opcionalmente, competência de exibição. Painel com saldo efetivo e projetado, receitas, despesas, resultado e comparação com mês anterior.
- Composição das despesas, gráficos interativos de 6/12 competências, atalhos para lançamento por categoria ou conta.
- Temas claro/escuro (preferência local), impressão em claro e layout adaptado às telas pequenas.

## Lançamentos
- Formulário organizado por datas e competência primeiro, seguidas de descrição, valor, tipo e demais campos; mesma ordem no teclado, na edição, na compra de cartão e no modo offline.
- Receitas/despesas/transferências com descrição, conta, categoria, subcategoria, observações e tags. A forma de pagamento é representada pela conta escolhida (não existe campo de preenchimento).
- A data de lançamento é automática; data de pagamento padrão igual a hoje, competência inicialmente acompanha pagamento (mês/ano) para contas comuns, ou o fechamento do cartão de crédito selecionado quando seu ciclo está configurado; a competência manual é preservada. Competência de exibição é alternativa opcional. Até hoje = efetivado; futuro = programado; sem checkbox de pagamento.
- Transferências em pares atômicos, sem duplicar a receita/despesa ou o saldo consolidado. Parcelas vinculadas, divisão de centavos e ajuste de vencimento ao fim do mês.
- Ao preencher valor total e quantidade de parcelas, a prévia mostra imediatamente o valor unitário (ou a divisão exata dos centavos); se houver parcela inicial diferente de 1, mostra apenas as restantes. Disponível também nas compras com ciclo de cartão e nos lançamentos offline.
- Busca, ordenação, filtros e seleção múltipla. Alteração em lote de competência, exibição, pagamento, valor por parcela ou total, conta, categoria/subcategoria e descrição: prévia de impacto, redistribuição de centavos, confirmação e validação.
- Duplicação, deslocamento de competência, pagamento/adiantamento, exclusão, conversão e unificação quando compatíveis. Vínculos, legados e recorrências são protegidos. Sugestões por descrição.
- CSV de lançamentos filtrados.

## Recorrências
- Gerenciamento de regras vinculadas a lançamentos, mensal/anual e demais opções disponíveis no formulário, com intervalo e vencimento. Gerar meses manualmente ou ativar geração automática no servidor. Controle de geração evita duplicação.
- Editar/pausar regra sem apagar histórico. Regras com conflito são sinalizadas.

## Contas, cartões e categorias
- Contas: nome, tipo, cor, saldo inicial, visibilidade e inativação; tipos editáveis e ordem de exibição. Painel de saldos.
- Cartões: gráfico com turquesa para não parcelados e laranja listrado para parcelados; identificação por tipo/nome de conta, faturas por competência contábil ou de exibição, histórico/projeção mensal, parcelas, transferências para pagamento da fatura. A v0.10 implementa calendário de fechamento/vencimento por cartão e conferência manual do valor da operadora; sem integração automática.
- Categorias e subcategorias: cadastro, edição, pesquisa sem acentos, mesclagem e movimentação, prévia e backup antes da aplicação. IDs e referências são protegidos; duplicatas não são fundidas implicitamente.

## Orçamentos e relatórios
- Orçamentos por período e conta/categoria/subcategoria, despesas realizadas/programadas e comparação de limite e consumo.
- Relatório com intervalo, base de competência contábil/exibição/pagamento e conta; comparação de períodos, gráfico mensal, receitas, despesas e resultado.
- Árvore expandível de categorias/subcategorias, subtotal de cada categoria, total geral sem dupla contagem; fundo escuro no pai e duas tonalidades alternadas nas filhas, derivadas da cor cadastrada.
- Ordenar por despesa, receita, resultado ou nome. Clique na contagem de lançamentos para detalhe e CSV. Impressão/PDF pelo navegador inclui todos os filhos; não duplicar transferências nos totais.

## Cartões e fechamentos (v0.10)

1. **Configurar ciclo:** dias distintos de fechamento e vencimento; dia do corte já pertence à próxima fatura, anterior ao vencimento (se o dia de corte for maior, fica no mês anterior). Meses curtos são limitados ao último dia; datas reais/feriados podem ser confirmados manualmente. Nenhuma alteração retroativa em registros antigos.
2. **Compra:** use a data da compra para calcular a primeira fatura e os vencimentos de todas as parcelas. A primeira fatura pode ser informada manualmente. No lançamento normal, a competência é sugerida automaticamente pela data de lançamento e fechamento do cartão. A partir do dia do corte, entra na próxima fatura; por exemplo, corte dia 2/vencimento dia 12: 01/12 → 12/2026 e 02/12 → 01/2027. A competência permanece editável e a data de pagamento é independente. A opção de usar os vencimentos do cartão permanece opcional nas despesas sem recorrência; os demais tipos de conta seguem o pagamento. O modo offline usa os ciclos sincronizados e preserva competências já enfileiradas.
3. Base Fatura = competência de exibição quando preenchida, senão contábil. A análise contábil não permite mutações de fatura. Selecione o mês no gráfico ou tabela.
4. **Fechar / conferir:** informe fechamento e vencimento reais, valor da operadora e se ele representa o total antes dos pagamentos ou saldo a pagar na ocasião. A divergência é exibida, sem gerar lançamento de ajuste. Opcionalmente, alinha datas de pagamento das compras programadas, preservando competências e transferências. Mudanças relevantes após o fechamento são sinalizadas; reabrir remove somente a conferência.
5. **Pagar fatura:** cria uma transferência vinculada entre conta bancária e cartão, na competência escolhida e data real/prevista. Suporta adiantamento, parcial, saldo credor confirmado e pagamentos programados. Para adiantamento de pagamento já agendado, use **Efetivar / antecipar** na linha existente; a data de ambas as pontas muda sem duplicar. **Mover fatura** realoca uma transferência existente para a competência correta, sem alterar data ou valor. O saldo a pagar acumula o saldo anterior; não some saldos de diferentes meses. Se pagar fatura passada, registre o pagamento nela.
   - Desde a v1.2, também escolha **Pagamento avulso** se um terceiro quitar a fatura. Nesse caso, somente a dívida do cartão é reduzida; a origem fica sem conta ou categoria de transferência e o consumo original não muda. Informe data real/prevista, valor e observação. A baixa pode ser parcial ou integral; para excedente, confirme explicitamente.
   - Em cada pagamento avulso no histórico da fatura, **Editar** ajusta valor, data e observação, **Mover fatura** altera a competência e **Cancelar** reverte a quitação sem movimentar dinheiro. Alterações que afetem uma conciliação já registrada podem exigir revisão. CSV da fatura e projeção identificam os avulsos; nas visões de saldos e relatórios por conta, há uma coluna separada para eles.
6. **Antecipar parcelas:** selecione a fatura de destino, marque as parcelas futuras e informe um valor individual para cada uma. Três parcelas de R$ 200,00 podem ser antecipadas por R$ 190,00, R$ 195,00 e R$ 199,00 (R$ 584,00; desconto R$ 16,00). É possível manter valores ou ratear um total com desconto. A prévia lista cada valor e mês anterior/novo e revalida a seleção na gravação. As competências contábil e de exibição ficam alinhadas à fatura de destino (exibição alternativa limpa), data de pagamento independente; IDs e grupo preservados. Faturas fechadas ou de origem com transferências recebidas exigem revisão antes de antecipar. A antecipação não debita conta bancária.
7. Gráficos: compras comuns turquesa, parcelas laranja listrado; pagos verde e programados roxo listrado. Pagamentos por conta e avulsos são agrupados pela fatura de destino; a visão por pagamento usa data real/prevista de cada quitação. Desde a v1.3, **Saldo projetado mês a mês** mostra o saldo acumulado com sinal para o cartão selecionado: verde = crédito, vermelho = dívida, zero = neutro. A altura usa o valor absoluto em escala comum; clicar no mês abre a fatura. Inclui saldo inicial, movimentos anteriores, parcelas, compras, estornos, outras entradas/saídas e pagamentos registrados (efetivados, programados e avulsos), por base e intervalo selecionados; não é limite do cartão e não presume pagamentos ainda não cadastrados. O mesmo valor consta na tabela, no detalhe e no CSV da projeção, além da impressão/PDF do navegador.
8. Sem API da operadora ou conciliação automática do extrato. Datas de pagamento futuras passam a efetivadas ao chegar o dia conforme a regra do programa; confira o extrato. Créditos (inclusive estornos lançados como receitas) seguem a classificação real do lançamento, não são transferências de pagamento.

## Investimentos (v0.7–v0.9)
1. Crie uma carteira e seus ativos. Tipos: FII, ação, renda fixa, Tesouro, criptomoeda ou outro. Ticker opcional, cotação atual manual, percentual CDI e data de aplicação. Editar e inativar conserva o histórico. Exclua somente cadastros vazios; a exclusão é bloqueada se houver vínculo direto ou possível correspondência avulsa.
2. Em **Pendentes**, o sistema identifica receitas/despesas das categorias cujo nome contém “investimento”. Escolha Vincular, selecione carteira/ativo (ou avulso), tipo, quantidade e data efetiva. O valor vem do lançamento, não é criado um segundo lançamento. A opção Ignorar permite excluir da fila e desfazer depois. Um pagamento futuro aguarda efetivação.
3. Use **Movimentações** para registrar operações manuais sem mexer no caixa, com valor total, quantidade e observação. Compra/aporte, venda e resgate alteram quantidade; dividendos/JCP/rendimentos são proventos; custódia/taxas reduzem resultado realizado. Avulso sem classificação de compra/receita não altera a quantidade nem o resultado. Avulsos de mesmo nome/ticker são associados a um ativo somente se a correspondência na carteira for única; caso contrário, posição separada.
4. **Posição** calcula o preço médio ponderado a partir do custo de compra. Vendas/resgates reduzem custo proporcionalmente e apuram diferença realizada. Valor atual conhecido = quantidade × cotação registrada; diferença não realizada = valor atual menos custo. Proventos e taxas ficam separados. Sem cotação, o valor fica desconhecido, não zero. Custo é registrado em centavos e quantidade suporta frações. Resultados não integram o saldo das contas.
5. O gráfico distribui o custo remanescente por tipo de ativo. Filtros por carteira, pesquisa e histórico por ativo. Inativação não remove patrimônio. Se houver quantidade histórica insuficiente, a posição é sinalizada e o resultado de mercado não é avaliado. Movimentações novas não podem introduzir vendas/resgates sem quantidade suficiente.
6. Excluir uma movimentação vinculada libera o lançamento para revisão/novo vínculo, mantendo o lançamento original. Excluir uma compra que deixaria vendas sem saldo é bloqueado. Para alterar o valor do lançamento associado, remova o vínculo antes e vincule novamente.

7. Em **Cotações e CDI**, atualize preços em reais para ativos de mercado compatíveis. Fonte e data da cotação são visíveis; preços anteriores ficam intactos se a fonte falhar. Agendamento opcional de 2, 6, 12 ou 24 horas enquanto o servidor estiver ligado. A automação começa desativada; salve sua preferência. Em demonstração, consulta só manual. Consulte o README para chaves e limites.
8. Para renda fixa com percentual CDI, solicite atualização da série SGS 12 e, no ativo, use **Configurar**. Cada aporte recebe capitalização diária somente pelas taxas publicadas. Para resgates, confirme FIFO apenas se a quantidade registrada representar unidades homogêneas e se a instituição consumir os lotes mais antigos primeiro. Uma parcela resgatada consome principal proporcional, sem confundir o montante recebido com principal. Caso o histórico inclua cupons/rendimentos ou eventos não interpretáveis, a estimativa fica indisponível. Uma aplicação vencida precisa ser conferida e liquidada manualmente.
9. Escolha o regime **CDB/RDB tributável**, **sem IR e IOF (confirmado no contrato)** ou **não informado**. A estimativa líquida usa IR regressivo por lote e IOF sobre rendimento de resgate em prazo inferior a 30 dias; o regime não informado exibe apenas o bruto. Data de vencimento opcional. Os resultados estimados não são valores oficiais, não criam lançamentos, não são somados ao caixa, patrimônio cotado ou proventos recebidos. Consulte referências do README e o extrato.
10. **Evolução:** 6/12/24 meses, carteira e ativo, gráficos de custo da posição no fechamento de cada mês e proventos recebidos por mês; demonstrativo de compras, vendas, taxas e resultado realizado. Exportação CSV (em centavos formatados como reais no arquivo) e impressão/PDF pelo navegador.
11. **Ganhos e perdas:** total por tipo e detalhe de cada ativo. Aportes acumulados, vendas/resgates, preço de mercado registrado, custo, resultados e proventos; retorno simples em relação aos aportes quando a posição foi avaliada. Não anualiza retornos nem inventa preço histórico. Exportação CSV e impressão/PDF.

**Limites:** a etapa funcional do módulo está portada em relação às telas identificadas do Windows Forms. Sem histórico de cotações, não há reconstrução de valorização passada; evolução é do custo e de movimentações realizadas. CDI exige contratos compatíveis; sem cálculo fiscal oficial, conciliação com a corretora, reinvestimentos/cupons complexos ou tributação de renda variável. Verifique cada regime e histórico. Notificações continuam em consulta resumida.

## Obras (v0.11)
1. Em **Obras**, escolha uma obra existente ou crie uma nova. Defina início, orçamento de mão de obra, orçamento de material e observação. Para encerrar, informe a data final; reabrir retira essa data. Excluir exige encerramento e confirmação do nome, cria backup local e remove somente os dados próprios da obra.
2. A seleção automática considera despesas a partir do mês/ano de início até o mês/ano de fim (inclusive). Habitação e Compras são candidatas; compras parceladas são agrupadas por identificador e seguem a primeira parcela numerada disponível, inclusive depois do encerramento. A sugestão de Compras não significa que todas as compras sejam custos: as sem classificação permanecem pendentes.
3. Se uma despesa puder pertencer a duas obras, não é contada em nenhuma até resolver a atribuição (vínculo manual ou legado inequívoco). Em Lançamentos, expanda o grupo e use Vincular a esta obra ou Fixar vínculo. Desfazer vínculo manual devolve a seleção às regras automáticas/legadas. Em Vincular despesa, pesquise qualquer despesa financeira, mesmo de outra categoria/competência; transferências entre obras pedem confirmação, não modificam lançamentos e preservam as atribuições legadas da origem.
4. Abra **Mão de obra** e cadastre funcionários/prestadores e funções. Na aba Lançamentos, use Responsável (todos) ou Responsável na linha de uma parcela. A atribuição é exclusiva por parcela; gastos conhecidos de mão de obra ainda sem responsável aparecem no total geral e em Sem responsável. A atribuição prevalece sobre eventual categoria de material para evitar dupla contagem.
5. Abra **Materiais**, cadastre categorias próprias (ex.: elétrica, hidráulica, pisos). A opção Categoria de material na despesa classifica o grupo inteiro. As subcategorias de material de construção e equipamentos (aluguel) são contabilizadas automaticamente mesmo sem categoria própria; as demais não reconhecidas ficam pendentes até classificação. Os filtros de Lançamentos incluem texto, situação, subcategoria, responsável e categoria de material; grupos associados são exibidos por inteiro.
6. Ignorar uma parcela ou todo o grupo retira somente o custo da obra; reincluir desfaz. As marcações antigas em tabelas distintas são consideradas em conjunto e são atualizadas de forma consistente. Conflitos de múltiplas atribuições legadas de uma mesma parcela/categoria ficam pendentes para revisão.
7. Em **Avulsos**, registre uma despesa exclusivamente da obra ou pagamento direto a responsável. Data, descrição, valor e subcategoria ou responsável; classificação opcional de material e ignorar/reincluir. Se já existir no extrato financeiro, use Vincular despesa, não um avulso. Avulsos não geram movimento nas contas. Futuro = programado, até hoje = efetivado.
8. **Visão geral:** efetivado e programado = soma dos gastos classificados por status da data de pagamento; comprometido = soma dos dois; saldo do orçamento = orçamento menos comprometido. Pendentes e ignorados não entram no total. Evolução agrupa por competência contábil; distribuição e composição usam os mesmos registros. Transferências do cartão não viram custo da obra, e alterações/antecipações recalculam os valores. Por exemplo, parcelas de 200 antecipadas para 190, 195 e 199 totalizam 584, não 600.
9. **Relatório:** detalhamento com origem, estado, valor registrado e valor considerado; total de mão de obra/material e gráficos. CSV com valores reais em duas casas decimais e impressão/PDF pelo navegador. A visualização respeita os temas claro/escuro e é responsiva; o PDF utiliza o mecanismo de impressão, não uma cópia do gerador WinForms.
10. A obra pode ser revisada após encerramento. A exclusão de responsável ou categoria com lançamentos associados é bloqueada até revisar os vínculos. Operações financeiras destrutivas com vínculos de obras são protegidas; edições de valor/competência que preservam os registros recalculam custos sem duplicá-los. Para fixar a atribuição mesmo se a primeira parcela for movida de competência, use o vínculo manual.

## Veículos (v0.12)
1. Abra **Veículos** e cadastre o primeiro veículo: tipo, marca/modelo, versão, placa, Renavam, chassi, cor, anos, data de aquisição, odômetro e observações. O primeiro ativo é o principal automaticamente; havendo vários ativos sem principal, escolha explicitamente. Inativação preserva histórico; exclusão somente se inativo e sem vínculos nem registros.
2. O sistema associa todos os lançamentos existentes e novos da categoria Veículo/Veículos ao principal quando ainda não possuírem vínculo. A regra não depende de subcategoria (IPVA, multa, imposto, licenciamento, seguro, combustível, peças, manutenção etc.). Receitas são mostradas separadamente das despesas e transferências entre contas não entram no módulo. Sem principal, os lançamentos ficam pendentes. A migração utiliza as tabelas originais quando presentes e cria as ausentes sem alterar valores, datas ou conta.
3. Em **Lançamentos**, filtre período, descrição, subcategoria e situação. Alterar vínculo na linha ou selecionar vários permite atribuir a outro veículo (inclusive inativo, para histórico), usar o principal atual ou excluir do controle. Marque o escopo de grupo para abranger todas as parcelas, inclusive fora do filtro/período. Revise a prévia e salve. Alterar principal não migra despesas antigas. Exclusões explícitas não são reaplicadas automaticamente; restaure em Pendentes / excluídos. Atribuições manuais sobrevivem a mudanças de categoria.
4. Use **Vincular lançamento existente** para pesquisar qualquer receita ou despesa por descrição, categoria, conta ou ID, mesmo fora de Veículos, e especificar o veículo. Em **Novo lançamento**, dentro do módulo, o veículo atualmente escolhido será vinculado a todas as parcelas; no formulário comum os lançamentos de Veículos usam o principal por padrão. É possível editar valor, datas e conta pelo botão Editar lançamento (sujeito às antigas proteções de parcelamento/recorrência).
5. Abastecimentos: registre data efetiva, odômetro, volume, combustível, valor, tanque cheio/parcial/não informado e observação. Gasolina/etanol/diesel/outro usam litros; GNV usa m³ e é calculado separadamente. Para consumo confiável use tanque cheio na origem e no final. Os parciais entre eles entram na soma de volumes e valores; a média é ponderada por distância/volume das sequências. Histórico antigo com ambos os abastecimentos sem indicação de tanque cheio permite estimativa identificada. Não combine sequências de unidades distintas, nem trechos com odômetro decrescente.
6. Manutenções: informe tipo, descrição, data, km, valor e futura data/km. A mais recente realizada de um mesmo tipo substitui o lembrete anterior. Alertas de vencimento e proximidade consideram 30 dias ou 1.000 km. Utilize tipos distintos para serviços que têm ciclos independentes. Históricos técnicos são editáveis e excluíveis.
7. Se o gasto já estiver em Lançamentos, vincule-o ao abastecimento/manutenção pelo ID ou pela busca de despesas. Também pode iniciar o registro técnico diretamente pela linha de um gasto financeiro. O valor vinculado vem do financeiro ao consultar, não de uma cópia desatualizada. Um lançamento pode ter um registro técnico, salvo conflitos legados que exigem revisão. Registro sem vínculo é apenas técnico; não entra a segunda vez nos totais financeiros. Alterar veículo de um lançamento com histórico transfere também o registro técnico, após prévia; para excluir do controle, primeiro desvincule a despesa no histórico.
8. Indicadores: despesas comprometidas = efetivadas + programadas por data de pagamento; receitas/estornos separados; custo líquido = despesas menos receitas. Distância mede incrementos de odômetro entre registros efetuados dentro do período. Custo/km divide despesas comprometidas pela distância medida; custo efetivado/km separado. Ausência de distância ou retrocesso de odômetro deixa o indicador de custo/km indisponível. Quilometragem atual usa o maior odômetro conhecido, incluindo o cadastro. Os gráficos mensais usam competência contábil, inclusive parcelas futuras/antecipadas; o histórico usa a data do evento.
9. **Relatório**: despesas e receitas por categoria/subcategoria, detalhamento das despesas, gráficos, histórico técnico, CSV e impressão/PDF. Os filtros de competência afetam os lançamentos; filtros de mês das datas afetam o histórico. Alertas usam o histórico completo. O módulo não altera saldo das contas, nem gera receitas/despesas ao adicionar somente histórico.

## Administração, instalação e privacidade
- Node.js 24+, TypeScript/JavaScript e SQLite local sem dependências externas. A senha inicial aleatória é exibida apenas na primeira execução. Controles de sessão, origem e tentativas de login.
- Backup consistente, agendamento, download, importação e restauração pelo menu Backups e restauração. Auth e bancos permanecem no diretório data; nenhum deles deve entrar no Git ou em ZIP de distribuição.
- Acesso por Wi-Fi privado: iniciar servidor em rede, acessar a URL local indicada, permitir rede privada quando necessário. HTTP não criptografa dados; não publicar o servidor na internet.
- Atualização v0.10: backup recomendado, fechar servidor, descompactar código sobre a pasta existente, reiniciar. Não reimportar dados. Se quiser backup automático do código e banco, usar o atualizador opcional em pasta separada.
- Importação única de banco SQLite original em arquivo novo, sem sobrescrever. Importação Excel removida por decisão de projeto.

Para requisitos ainda não concluídos, veja [ROADMAP.md](ROADMAP.md). Para instalação, atualização e segurança, veja [README.md](../README.md).


## Abastecimentos integrados (v0.13)

1. Em **Novo lançamento** ou **Cartões → Compra**, selecione a classificação de combustível. O formulário exibe a data real de abastecimento (independente da competência e do pagamento), odômetro, tipo de combustível, volume e informação de tanque cheio.
2. Se não tiver a quilometragem ou volume na hora, deixe em branco. O lançamento financeiro permanece no veículo e os dados informados são guardados. A aba **Veículos → Abastecimentos → Abastecimentos a completar** lista compras sem histórico completo, incluindo antigas. Para uma despesa não atribuída, vincule ao veículo primeiro. Informe a data efetiva, não presuma pela data de pagamento.
3. A conclusão cria um único registro técnico. Se parcelado, o grupo deve estar atribuído ao mesmo veículo; o registro técnico usa a soma do grupo e acompanha descontos/alterações. Não duplique o lançamento. Vínculos conflitantes e lacunas interrompem intervalos técnicos conhecidos; o gasto financeiro permanece.
4. Para consumo confiável, informe km, volume e tanque cheio em pelo menos dois abastecimentos, marcando os parciais intermediários. GNV usa m³. O método legado com tanque não informado é apenas estimativo.

## Veículo elétrico e recargas (v0.13)

- Use **Veículos → + Citycoco elétrica** para abrir o cadastro de uma moto elétrica de 1000 W (modelo editável), ou marque outro veículo como elétrico em Editar cadastro. A potência não é a capacidade da bateria. A tarifa padrão é opcional e preenche novas recargas, sem recalcular as antigas quando modificada.
- Em **Recargas elétricas → Registrar recarga**, informe a data; os demais dados são opcionais. Para autonomia, registre o odômetro e o estado completo/parcial em cada recarga. Para consumo elétrico, use kWh medidos na tomada e a tarifa correspondente. Não multiplique 1000 W pelo número de cargas.
- Se o custo real não for informado, o sistema calcula kWh × tarifa e identifica como estimativa. Km/carga é a distância média entre recargas completas consecutivas sem parciais intermediárias. Km/kWh utiliza a distância entre recargas completas e a soma da energia medida no intervalo; recargas desconhecidas ou com dados insuficientes não fabricam eficiência. Distância desde a recarga anterior é apresentada separadamente.
- Relatório do veículo, gráficos dos últimos 12 registros selecionados, valores medidos/estimados, edição, exclusão e exportação CSV. A energia é uma análise técnica e não cria automaticamente despesa financeira, evitando duplicar a conta de luz. Se desejar contabilizar uma despesa efetiva, lance-a normalmente no financeiro.

## Categorias automáticas (v0.13)

Abra o item **Categorias automáticas** no menu ou o botão em Categorias. Pesquise descrições (inclusive sem acentos), filtre por categoria/subcategoria, tipo e conta e ordene por coluna. Crie uma sugestão informando descrição, tipo e categoria; subcategoria, conta e conta de destino (transferência) são opcionais. Edite regras existentes ou selecione e exclua em lote, com confirmação. A regra é usada nos campos do próximo lançamento ao selecionar a descrição; não altera registros financeiros históricos. A caixa de salvar sugestão automática no lançamento continua disponível.


## Abastecimentos avulsos (v0.14)

1. Abra **Veículos**, escolha o veículo e acesse **Abastecimentos → + Abastecimento avulso**. É o fluxo específico para abastecimentos anteriores não lançados, pagos por terceiros ou outros registros sem vínculo financeiro.
2. Preencha a data real e o odômetro. Se souber, acrescente combustível, litros (m³ para GNV), tanque cheio/parcial e valor realmente pago. Se não souber algum campo, deixe em branco e edite mais tarde; zero não é usado para representar um valor desconhecido. Escolha a origem e escreva observações opcionais.
3. O registro é técnico e não cria nem altera lançamentos financeiros. Consumo e distância são calculados com registros avulsos e vinculados em ordem de data/odômetro; dados incompletos interrompem o intervalo de consumo. Valor conhecido pago por terceiro entra somente no custo técnico; o custo financeiro não o inclui. Se o custo de um intervalo está incompleto, o custo técnico por km não é apresentado como zero.
4. Em caso de possível duplicidade de data e odômetro, confira o histórico. Confirme somente se realmente foi outro abastecimento. Se a mesma compra for posteriormente lançada como despesa própria, não registre o evento físico duas vezes; remova o avulso e complete o vínculo técnico pendente. Edição e exclusão dos avulsos, relatório de veículo e CSV estão disponíveis.

## Rateio doméstico (v0.14)

1. No menu **Rateio doméstico**, selecione a competência e clique em **Configurar rateio**. O modelo sugere subcategorias de Internet, Luz e Água pelo nome e um grupo de valor fixo. Revise o caminho de cada classificação: nomes iguais em categorias distintas podem não representar a mesma conta. O valor fixo e os nomes dos participantes são configurados por você, não vêm do repositório.
2. Informe o mês inicial da vigência, escolha competência de exibição (regra original) ou contábil, e se as receitas nas classificações selecionadas devem ser deduzidas como estornos. O sistema inclui despesas programadas e efetivadas e exclui transferências.
3. Edite os nomes e os percentuais (a soma deve ser 100%). Adicione participantes se necessário. Crie grupos de despesas, adicione subcategorias e valores fixos mensais, evitando registrar o mesmo gasto como variável e fixo. Cada subcategoria só pode pertencer a um grupo.
4. Salve a primeira vigência. A prévia sem configuração salva não é um rateio definitivo. Para alterar valores a partir de outro mês, escolha **Nova vigência**. Editar/excluir uma vigência anterior altera os cálculos dos meses abrangidos; não altera lançamentos. A soma das cotas sempre corresponde ao total exato em centavos.
5. Navegue por mês/ano, veja as cotas de cada participante, gráficos de composição e evolução, despesas efetivadas/programadas e valores fixos. Abra os grupos da memória de cálculo para conferir lançamentos individuais, inclusive parcelas antecipadas. Use **Exportar CSV** ou **Imprimir / PDF**. Os valores fixos e as cotas não são lançados automaticamente no financeiro; registre somente pagamentos/receitas reais pelo fluxo habitual, se necessário.

## Notificações, HTTPS e backups (v0.15)

### Notificações (somente celular e e-mail)
- Menu **Notificações**: título, conteúdo, data inicial/final, horário e recorrência única, diária, semanal, mensal, anual ou diária por período. Nos meses curtos, lembretes do dia 29/30/31 usam o último dia do mês. A agenda usa o fuso America/Sao_Paulo.
- Escolha e-mail, celular ou ambos em cada lembrete. Não existe Telegram, caixa de mensagens nem alerta de texto dentro da aplicação. Históricos registram somente o resultado técnico do envio automático. Mensagens do WinForms são migradas uma vez, desativadas, mantendo a tabela original; revise e habilite individualmente.
- E-mail: configure servidor SMTP, porta 587 (STARTTLS) ou 465 (TLS direto), remetente/usuário, destinatário e uma senha de aplicativo compatível com o provedor. A porta 2525 também é permitida com TLS compatível. O servidor valida o certificado SMTP e nunca manda credenciais antes de TLS. Provedores que só aceitam OAuth não são suportados nesta versão. Use **Enviar teste**. Não utilize a senha do sistema financeiro.
- Celular: configure um e-mail de contato VAPID e habilite push; o contato não exige senha. No próprio aparelho, acesse o endereço HTTPS confiável, abra Notificações, informe um nome, toque **Ativar neste dispositivo**, permita notificações e use **Testar**. É possível remover dispositivos e ocultar o conteúdo na tela bloqueada. O canal utiliza Web Push criptografado, não SMS ou WhatsApp.
- O servidor precisa estar ligado e conectado à internet. O dispositivo também precisa de conectividade ao serviço push. A agenda verifica a cada minuto; horários perdidos são executados no mesmo dia quando o servidor volta, mas não envia lembretes de dias anteriores. Há uma tentativa automática por ocorrência/canal/destinatário ou dispositivo; falha/estado incerto não é repetido para evitar duplicatas. Aceitação pelo serviço não garante entrega/leitura. No modo demonstração, envios externos são bloqueados.
- Configurações, senha SMTP, chave privada VAPID e inscrições ficam localmente em data/notifications.json; estados de envios em data/notifications-state.db. Proteja o acesso aos arquivos do computador. A senha SMTP fica armazenada localmente, sem criptografia adicional em repouso, e nunca é devolvida pela API. Dados reais não entram no ZIP/Git. O backup financeiro inclui as regras de lembretes, mas não esses segredos nem os estados técnicos.

### HTTPS doméstico (necessário para Web Push no celular)
O acesso HTTP atual não mudou; para inscrição push e operações sensíveis no celular, use uma conexão HTTPS que o sistema operacional e navegador considerem confiável.
1. Feche o servidor; execute CONFIGURAR_HTTPS.bat no Windows. Se a política local bloquear scripts PowerShell, não desative a proteção: peça ao administrador para revisar/autorizar o script ou utilize um certificado HTTPS confiável que você já possua.
2. Escolha o IPv4 privado do computador servidor. O script gera uma autoridade certificadora exclusivamente local, um certificado de servidor válido por um ano, e os arquivos protegidos em data/tls. Não modifica firewall, roteador ou lojas de raízes confiáveis automaticamente. Reserve o IP no roteador para não mudar a origem.
3. Confira a impressão digital mostrada no servidor. Instale **somente MCA_Finance_CA.cer** nos dispositivos que você controla e confie nessa CA apenas se reconhecer sua origem. No Windows, use o gerenciador de certificados do usuário e Autoridades de Certificação Raiz Confiáveis; no Android, instalação de certificado CA nas configurações de segurança; no iPhone/iPad, instale o perfil e ative confiança total na CA em Ajustes > Geral > Sobre > Ajustes de Confiança de Certificado. Os menus podem variar por versão. Nunca compartilhe server.pfx ou settings.json; não ignore alertas do navegador.
4. Execute INICIAR_REDE_HTTPS.bat e abra https://IP_DO_SERVIDOR:8787 (ou a porta configurada). No iOS/iPadOS 16.4 ou superior, adicione a página à Tela de Início, abra por esse ícone e depois solicite permissão. Chrome/Firefox/Edge/Safari devem suportar Web Push e confiar no certificado. Políticas do dispositivo podem bloquear CA local ou push; nesse caso, e-mail continua a funcionar e não é necessário liberar a aplicação na internet. Um certificado previamente confiável pode ser utilizado em data/tls/server.pfx com senha em settings.json.
5. Se o certificado expirar ou o IP mudar, execute o procedimento novamente, revise a confiança e refaça a inscrição se necessário. Remova a confiança da CA antiga dos aparelhos quando deixar de usar. Não encaminhe a porta no roteador. O clique na notificação só abre o sistema quando há acesso à rede doméstica.

### Backups e restauração
- Menu **Backups e restauração**: criar cópia manual, configurar backup diário com retenção de 1–365 dias, listar, baixar, importar, conferir, restaurar e excluir. Configurações também fornece acesso ao menu. A cópia usa a API online de backup SQLite e funciona com o servidor ligado.
- A retenção automática só remove cópias automáticas identificadas, após criar uma nova com sucesso. Manuais, importadas e anteriores a alterações/restaurações não são removidas automaticamente. Cada backup novo é identificado com SHA-256, tamanho, tipo de operação e ambiente. Os backups de demonstração ficam em subpasta separada. Uma cópia antiga sem metadados é marcada como origem desconhecida.
- O download permite manter cópias externas. Importação de SQLite de até 256 MB valida a estrutura, integridade e referências, sem alterar os dados atuais. Não importe arquivos de origem desconhecida. O backup contém dados financeiros privados: mantenha-o protegido.
- Para restaurar: selecione **Conferir / restaurar**; revise número de lançamentos, contas, categorias, competência inicial/final e hash; digite RESTAURAR e sua senha, confirme a origem quando não identificada. O processo bloqueia outras operações, migra/valida uma cópia isolada, cria um backup pré-restauração e restaura transacionalmente o banco selecionado. Se falhar durante a gravação, tenta recuperar a cópia anterior. A senha de acesso e configurações externas permanecem intactas. Os canais de notificação ficam pausados por segurança e as sessões são encerradas após sucesso. Entre novamente e revise as regras antes de reativar.
- Arquivos ficam em data/backups (data/backups/demo para demonstração). A agenda de backup é mantida fora do banco. Uma cópia financeira não é uma imagem completa da máquina: mantenha separadamente, com o servidor parado, uma cópia protegida da pasta data se quiser preservar também autenticação, credenciais SMTP, certificados, chaves e estado de notificações. Não envie esses arquivos ao GitHub.

### Validação e limitações
Testes automatizados cobrem a API autenticada, integridade SQLite, restauração, retenção e ambiente, agendamentos, deduplicação, criptografia Web Push/VAPID e SMTP TLS com servidor local de teste. O envio ao provedor real e a confiança/instalação de certificados no Windows e nos celulares precisam ser validados pelo proprietário. O servidor não é um serviço público e não possui auditoria completa de administração.



## Relatórios financeiros (v0.16)

### Painel analítico de relatórios
Menu **Relatórios**. Seis visões com os mesmos filtros e totais:
- **Visão geral:** receitas, despesas, resultado, margem, transferências; gráficos de fluxo mensal, receitas/despesas por categoria, resultado acumulado, composição exclusiva (parceladas, recorrentes não parceladas e demais despesas) e efetivação. Indicadores de médias diárias e mensais, movimentação sem transferências, 10 maiores entradas/saídas e demonstrativo mensal com totalização. Meses sem movimento continuam no período.
- **Categorias:** árvore com total pai e subcategorias alternadas em tons da cor registrada (temas claro e escuro), ordenação, expansão e detalhamento dos lançamentos. Gráficos por descrição de receitas e despesas (até 12 maiores; exportação completa). Textos são agrupados ignorando diferenças de acentos, maiúsculas e espaços, sem classificação automática por palavras-chave.
- **Contas e saldos:** totais por conta, transferências recebidas/enviadas e movimento líquido. Saldos de referência iniciais/finais projetados e efetivados: saldo inicial cadastrado + movimentos anteriores ao mês inicial, considerando a base escolhida. O saldo final soma o movimento do intervalo. Saldos de referência não equivalem a extratos bancários; não aparecem quando filtros de lançamento selecionam apenas uma parte dos movimentos.
- **Comparativos:** período anterior de mesma duração ou seleção deslocada 12 meses. Variação absoluta e percentual de receitas/despesas por categoria, inclusive categorias que aparecem apenas na comparação. Se a base comparativa for zero não se inventa percentual. Intervalos superiores a 12 meses podem sobrepor-se ao comparativo de 12 meses.
- **Transferências:** consolidação por conta de origem e destino, totais, efetivadas, programadas e transferências individuais. Cada par vinculado é contado uma única vez pelo registro de origem; pagamento de cartão por transferência não é nova despesa. Transferências legadas sem vínculo são exibidas conforme registros existentes, sem correção automática.
- **Lançamentos:** lista completa paginada em blocos de 40, ordenável por período e maior/menor valor; competência da análise, data de pagamento, descrição, conta, destino, classificação, parcela e situação.

### Filtros e períodos
Até 60 meses, com atalhos para mês corrente/anterior, 3/6/12 meses, ano até hoje, ano completo e ano anterior. Escolha competência contábil, competência de exibição ou data de pagamento registrada; conta, escopo (todas, ativas ou ativas que aparecem no painel), categoria, subcategoria, tipo, situação, parcelamento e busca pela descrição. Filtros são aplicados também ao período comparativo e aos arquivos exportados. Filtro por categoria/subcategoria exclui transferências. A data de pagamento inclui efetivadas e programadas; filtre situação se quiser apenas efetivadas. Lançamentos sem período válido na base selecionada são informados e ficam fora da análise.

### PDF profissional e CSV
O botão **Gerar PDF** oferece:
1. **Analítico:** relatório financeiro A4 com identidade MCA, gráficos vetoriais, valores e texto selecionáveis, cabeçalhos de tabela repetidos, páginas numeradas, resumo, comparação, demonstrativos, saldos (quando aplicáveis), categorias/subcategorias coloridas, receitas/despesas por descrição, ranking e transferências.
2. **Completo com lançamentos:** acrescenta todos os lançamentos lógicos da seleção, até 25 mil registros por PDF; para conjuntos maiores, reduza o intervalo ou exporte CSV.
O PDF é gerado no servidor por código Node.js sem serviços externos e sem dependências adicionais. O formato possui texto em português/WinAnsi; caracteres fora dessa codificação, como emojis específicos, podem aparecer como interrogação. A opção **Imprimir visão** continua disponível no navegador, mas a apresentação PDF recomendada é a dedicada. Os CSVs incluem lançamentos, demonstrativo mensal, categorias/subcategorias, contas/saldos, comparação por categoria, descrições e transferências. Os subtotais de categoria NÃO devem ser somados com as linhas filhas. Valores formatados em reais, delimitador ponto e vírgula, UTF-8 com BOM; células de texto que poderiam ser interpretadas como fórmulas são protegidas.

### Integridade dos cálculos
As apurações usam centavos inteiros e o mesmo livro de lançamentos da aplicação. Não alteram lançamentos, recorrências, competência nem saldos cadastrados. Pagamentos de cartão por transferência ficam fora de receitas/despesas. Antecipação de parcelas e descontos são refletidos na base selecionada, sem duplicidade; resultados acumulados representam o resultado no intervalo, não patrimônio. Médias diárias dividem pelo total de dias corridos e médias mensais por todos os meses do intervalo. O PDF, CSV e a visão web utilizam a mesma função de apuração. Os relatórios especializados dos módulos de Obras, Veículos, Investimentos e Rateio continuam disponíveis; seus PDFs específicos ainda dependem do mecanismo de impressão.

### Validação
110 testes automatizados aprovados. Inclui filtros, comparação, abertura e fechamento de contas, CSV, PDF, paginação, autenticação, DOM simulado e antecipação individual das parcelas. Comparação independente dos totais em 74 combinações de competência/base (27 contábeis, 27 de exibição, 20 por pagamento) de uma cópia privada do banco original, sem alterar os registros ou a origem. O PDF de demonstração foi renderizado e inspecionado; a interface de computador/celular ainda requer teste visual no navegador do proprietário.


## Relatórios especializados e alertas (v0.17)

- **Relatórios → Gerar PDF:** nova escolha de modelo com cartões, seleção realçada e escopo dos filtros. Use Analítico para resumo/indicadores, Completo com lançamentos para acrescentar o detalhamento. O erro permanece na janela e pode ser corrigido sem perder sua seleção. Os PDFs são A4 com cabeçalho, rodapé, numeração e texto selecionável; não incluem menus.
- **Investimentos → Gerar PDF:** aplique filtro de carteira; nas abas Movimentações/Evolução, o ativo selecionado restringe o arquivo. O histórico usa os últimos 6, 12 ou 24 meses escolhidos; a posição e o detalhe de movimentos consideram todo o histórico até hoje. Cotações ausentes ficam como “—”; não há reconstrução de patrimônio a preço passado.
- **Obras → Relatório → Gerar PDF:** selecione a obra. Orçamento, efetivado, programado, comprometido, saldo, responsáveis/materiais e custos por competência. Pendências/ignorados separados.
- **Veículos → Relatório → Gerar PDF:** selecione veículo e intervalo. Financeiro por competência, abastecimentos/manutenções/recargas por data do evento. Históricos técnicos não duplicam valores na conta; custo desconhecido não é inventado. Alertas atuais de manutenção são independentes do intervalo.
- **Rateio doméstico → Gerar PDF:** confirme uma regra válida e salva para a competência. O relatório mostra participantes, percentuais, divisão em centavos, grupos, valores fixos/estornos e histórico de 12 competências.
- Para PDFs detalhados maiores que 25 mil registros, reduza os filtros (quando disponíveis) ou utilize o CSV. Os botões de impressão continuam disponíveis.
- **Orçamentos → Configurar alertas:** habilite apenas se desejar avisos; selecione primeiro nível (50–99%, padrão 80%), canais e privacidade. O segundo nível é 100%. A apuração usa o gasto efetivado + programado no período vigente. O sistema tenta cada nível uma vez por período/canal/destinatário; se o orçamento já chegou a 100%, envia apenas o aviso de limite. Veja o resultado em Notificações → Histórico técnico. Se o canal estiver desativado ou não configurado, não há envio. O envio externo precisa de servidor ligado e internet; a demonstração não envia. A configuração exige acesso local ou HTTPS.

## Filtros e atalhos da lista de lançamentos (v0.18)

1. Selecione a competência no cabeçalho: desde a v1.3.3, isso limpa os filtros ativos, a seleção e o favorito aplicado, e retorna à competência contábil completa do mês, inclusive efetivados e programados. Os favoritos gravados permanecem. Abra **Lançamentos**. Combine a competência (do cabeçalho, intervalo ou todas), busca por palavras sem acentos, tipo, conta, categoria/subcategoria e situação. A busca abrange também tags e observações.
2. Clique **Filtros avançados** (F7). Informe, se necessário, descrição, observação, tag, destino, parcelado/recorrente, valores mínimo/máximo e período por pagamento ou lançamento (campos opcionais; datas inclusivas). Os valores são comparados pela magnitude e não substituem a competência. Use vírgula decimal: 1.234,56.
3. Os chips removem critérios individuais. **Limpar filtros** retorna à competência do cabeçalho e ordenação padrão, mantendo a base contábil/exibição selecionada. A faixa de totais apura apenas os resultados visíveis. Transferências são contadas uma vez por par e excluídas do resultado.
4. **Parcelas futuras** busca despesas parceladas programadas em todas as competências, mantendo os outros filtros. Marque as parcelas a adiantar e use **Editar seleção / antecipar** para prévia e confirmação de valores/competência. Shift+clique marca ou desmarca um intervalo; Selecionar filtrados inclui todos os resultados até 1.000, não apenas a página atual. Itens marcados fora do filtro são sinalizados; use Remover fora do filtro para descartá-los. Alterar período/base/favorito limpa a seleção.
5. Clique no cabeçalho da coluna para alternar crescente, decrescente e ordem padrão. Altere a quantidade de linhas e navegue para primeira/última página. Em competência de exibição, a competência contábil original aparece abaixo se for diferente.
6. **Salvar filtro** grava um favorito de consulta, sem editar lançamentos. Em **Gerenciar**, aplique, renomeie, atualize com o filtro atualmente montado ou exclua somente o favorito. Intervalos fixos são preservados ao aplicar o favorito; trocar o mês no cabeçalho desativa o favorito em uso e mostra o mês completo. Reaplique o favorito quando desejado. Até 40 favoritos no banco local, acessíveis no PC e celular, incluídos em backups. Se uma categoria/conta for removida, o filtro continua restritivo e informa o cadastro indisponível.

### Teclas (no navegador)
| Tecla | Função |
|---|---|
| F1 ou ? | Guia de atalhos (também no botão ? do cabeçalho) |
| F9 | Novo lançamento |
| F2 | Editar um lançamento visível e marcado |
| F3 / Ctrl+Enter | Salvar lançamento ou aplicar filtros avançados |
| F4 / F6 | Recorrências / contas e saldos |
| F5 | Atualizar mantendo filtros; não recarrega formulário aberto |
| F7 | Filtros avançados na lista ou foco nos filtros do relatório |
| F8 | Favoritos de lançamentos |
| / | Focar a busca na lista ou em relatórios |
| Ctrl+Alt+D/R/T | Alternar tipo de novo lançamento (Ctrl+D/R/T legados são alternativas) |
| Ctrl+Alt+P | Focar quantidade de parcelas |
| Shift+clique | Seleção por intervalo |
| Esc | Fechar janela sem salvar |

Atalhos não são garantidos quando o navegador ou sistema operacional intercepta as teclas; sempre há botões equivalentes. Nenhuma exclusão é executada por uma tecla, nem operações em lote gravadas sem prévia.


## Auditoria administrativa (v0.19)
- Abra **Auditoria** no menu ou Configurações → Consultar histórico. Use localhost no servidor ou HTTPS confiável na rede. É necessário estar autenticado.
- Os cartões contam somente os eventos abrangidos pelos filtros. Filtre datas (horário de Brasília), módulo, resultado e origem. Use Atualizar para consultar novos eventos e Limpar filtros para todo o histórico. A lista mostra ações e referência numérica quando disponível, nunca conteúdo de lançamentos ou credenciais.
- Concluída = resposta de sucesso; rejeitada = erro 4xx; falhou = 5xx (ou falha de rotina automática); interrompida = conexão interrompida ou servidor reiniciado sem confirmação. Confira o resultado financeiro antes de repetir. Em andamento = aguardando desfecho.
- Exportar CSV baixa todos os resultados dos filtros, limitados a 25.000 registros; data/hora UTC e data local identificadas no cabeçalho. A própria exportação é registrada após formar o arquivo.
- São monitoradas as ações administrativas e financeiras reconhecidas pelo servidor. Consultas normais, simulações/prévias e CSVs gerados apenas pelo navegador ficam de fora. Operações automáticas de recorrência, backup e cotações registram resultados reais em melhor esforço; verifique o histórico de entregas em Notificações.
- Os bancos `data/audit.db` e `data/audit-demo.db` são independentes do SQLite financeiro. Restaurações não apagam o histórico administrativo. Para copiar a auditoria, encerre todas as instâncias, copie o banco e arquivos associados (`-wal`, `-shm`, se existirem), ou exporte CSV. Mantenha-os privados. Não há botão de exclusão do histórico. O servidor é de uso pessoal; a origem não identifica uma pessoa ou dispositivo individual, e o histórico não é inviolável contra acesso direto ao disco.
- O histórico começa quando a versão 0.19 é instalada.


## Saldos por período (v0.20)
1. Clique em **Saldos por período**, no menu ou em Contas. Escolha a base: pagamento (intervalo de dias inclusivo), competência contábil ou de exibição (intervalo de meses). Até 60 meses.
2. Escolha todas as contas, ativas ou ativas exibidas no painel; opcionalmente uma conta do escopo. Mês atual e Ano atual preenchem o intervalo; clique em Consultar saldos para aplicar.
3. Confira abertura, movimento e fechamento; diferencie efetivo (pagamento até hoje) de projetado (inclui programados dentro do período). Para registros legados sem data válida, a base por competência mantém a situação original quando necessário; a base pagamento exclui esses registros e exibe aviso. Transferências não são receita nem despesa e se compensam se origem e destino estiverem no conjunto.
4. A tabela por conta inclui saldo inicial cadastrado, abertura efetiva e projetada, receitas, despesas, transferências recebidas/enviadas, movimento líquido e fechamento efetivo e projetado. Mesmo contas sem movimentação podem aparecer. O detalhamento mensal e o gráfico somam as contas selecionadas; em início/fim parcial, somente os dias filtrados.
5. Exportar CSV gera dados da consulta aplicada, em centavos convertidos para reais, com metadados e proteção contra fórmulas em texto. A exportação aparece na auditoria. Imprimir visão usa a impressão do navegador.
6. O saldo inicial cadastrado do sistema original não tem uma data de referência: é tratado como anterior a todos os registros. A situação efetiva por competência usa pagamentos até hoje, não uma fotografia imutável do passado. Para saldo de uma data específica use a base pagamento e finalize nessa data. Não confundir com conciliação de extrato externo.

## Conferência de dados
Acesse **Saldos por período → Conferência de dados**. Escolha todos os apontamentos ou um tipo: transferência sem vínculo, par divergente, data inválida/ausente, competência inválida, exibição incompleta ou classificação incompatível. Uma transferência com vínculo recíproco divergente é exibida uma vez, identificada pelo menor ID. Uma transferência sem vínculo pode ser registro histórico legítimo e permanece contabilizada como origem única. Os critérios não comprovam que um lançamento é duplicado. A consulta não altera o banco nem corrige automaticamente; compare o ID e a descrição com o extrato e com Lançamentos. Se necessário, faça backup antes de uma edição manual. Não use este verificador como prova de que todas as integrações estão livres de problemas.


## Logos, ícones e exclusão segura de cadastros (v0.21)

1. Em Contas, abra Nova conta ou Editar; em Categorias, abra Nova/Editar categoria ou subcategoria.
2. No seletor de imagem, escolha uma imagem local. Confira a miniatura e clique em Salvar. Não precisa converter para ICO: PNG, JPEG, WebP, GIF, BMP, ICO, SVG, AVIF e os demais formatos decodificados pelo navegador são aceitos. HEIC/TIFF não têm suporte universal; se não abrir, converta localmente para PNG ou JPEG.
3. A conversão preserva proporção e transparência, até 256 × 256 pixels, renderiza animação como imagem estática e elimina metadados. Limites: origem de 12 MiB, 32 MP, 16.000 pixels por lado; PNG final de até 320 KiB. Não é enviado o caminho ou arquivo original.
4. Para substituir, selecione outra imagem. Para remover, clique em Remover e salve. Cancelar o formulário não altera a imagem. O arquivo acompanha os backups do SQLite financeiro. Os caminhos antigos de logo/ícone do WinForms não são carregados automaticamente.
5. O logo/ícone aparece nas visões web relacionadas; cores, cálculos e relatórios financeiros permanecem independentes. PDF e CSV não possuem o conteúdo binário de imagens.
6. Para excluir um cadastro sem uso, abra sua edição e clique em Excluir cadastro. A prévia lista referências ou valores que impedem exclusão. Se estiver livre, confirme pelo nome; o sistema faz backup e verifica novamente antes de excluir. Imagens do próprio cadastro acompanham sua exclusão, nunca lançamentos. Mesclagens preservam imagens de destino e de subcategorias movidas, avisando sobre as imagens das origens descartadas.
7. Exportar CSV nas telas Contas, Tipos de conta e Categorias (há arquivos separados para categorias e subcategorias). Não é necessário usar Excel e não há importação de planilha.


## Refinamentos e homologação v1.0

### Sugestões no lançamento
Digite parte da descrição: a lista mostra a categoria, subcategoria, conta e tipo da regra. Use ↑/↓ e Enter ou toque em uma opção. Uma correspondência exata única é aplicada enquanto digita; confira os campos. A data de pagamento, a competência e o valor não são preenchidos pela sugestão. Conta inativa não é aplicada; na lista filtrada por conta, uma despesa ou receita mantém a conta do filtro. A chave de busca ignora acentos, maiúsculas e combina palavras. O uso é gravado ao salvar, não ao pesquisar/cancelar. O checkbox Salvar sugestão automática controla se a classificação será aprendida/atualizada. Não são criadas sugestões para descrições com sufixo de parcela.

Em Categorias automáticas → Revisar duplicadas, escolha o grupo e a regra a preservar. Compare as classificações e contas, clique em Conferir mesclagem e confirme pelo nome exato. O sistema cria backup, revalida a prévia e remove somente as demais regras do grupo.

### Recorrências e orçamentos
No novo lançamento, marque Criar recorrência junto deste lançamento, escolha mensal/anual e o dia de pagamento futuro. Não combine com parcelamento ou ciclo automático de cartão. A regra e o lançamento são salvos juntos, ou nenhum é salvo. Na aba Recorrências, Novo recorrente abre o formulário já marcado. A partir de lançamento existente continua disponível. Excluir regra pede confirmação e backup, preserva os lançamentos e suas marcas históricas de recorrência; pause se quiser voltar a gerar. Para excluir um orçamento, confirme o nome: a regra e seus vínculos são removidos, não o financeiro. A pausa continua disponível.

### Conferência assistida
Em Saldos por período → Conferência de dados, CSV exporta os apontamentos do filtro (até 25 mil). Abra o lançamento ou, no caso de ponta única, revise a operação Regularizar vínculo. Só prossiga após conferir o extrato. Se houver contraparte possível, dependência, data/classificação inválida ou vínculo inconsistente, o sistema bloqueia. A regularização válida cria uma linha espelhada vinculada, sem alterar os valores dos saldos. É necessário confirmar o ID e há backup prévio. Não existe reparo automático dos casos ambíguos.

### Verificação da instalação
Em Configurações → Verificar instalação, confira integridade SQLite, tabelas esperadas, chaves estrangeiras, apontamentos legados, backups e estado da conexão. A verificação não grava dados nem envia informações externas. Vá à Conferência de dados ou Backups pelos botões da janela. O diagnóstico não certifica o navegador/celular; siga o [roteiro de homologação](HOMOLOGACAO.md).

### Atalhos adicionais
F9 cria cadastro na tela de contas/categorias/sugestões/recorrências; F2 aciona a edição do cadastro com botão em foco; F3 ou Ctrl+Enter salva formulários compatíveis; F8 abre mesclas de categorias/sugestões ou filtros salvos; / foca pesquisa; Ctrl+Alt+M liga/desliga recorrência e Ctrl+Alt+P foca parcelas; Ctrl+Shift+S abre o resumo mensal clássico. Navegadores/SO podem reservar algumas combinações; os botões permanecem disponíveis.


## Resumo mensal (v1.1)
- Acesse **Resumo mensal** ou Ctrl+Shift+S. Use os controles de mês (Hoje, anterior, próximo), conta e competência. Desmarque "Todas as contas ativas" para usar contas visíveis no painel. Mostre transferências se quiser enxergar as duas pontas, sem confundi-las com receita e despesa.
- As colunas mostram ativos/receitas, passivos/despesas e contas no mês atual/selecionado. Toque na descrição para editar, nos cabeçalhos para ordenar. Os indicadores usam valores em centavos, salário pela subcategoria Salário e situação efetiva pela data do pagamento. Saldos incluem saldo inicial e transferências, mesmo quando ocultas.
- Em telas menores, as colunas se reorganizam. Saldos por período continua disponível como demonstrativo histórico.

## Modo offline no celular (v1.1)
- Prepare em casa pelo endereço HTTPS confiável habitual, com login ativo, em **Lançamento offline**. Defina senha offline própria, com pelo menos 12 caracteres; guarde-a com segurança. O site pode ser instalado na tela inicial pelo navegador.
- Desbloqueie e preencha despesa, receita ou transferência; informe valor total, conta, classificação, data de pagamento, competência e quantidade de parcelas. A compra de combustível pede dados técnicos, que podem ser completados em Veículos. A data de lançamento é a data/hora da gravação no celular.
- A fila é criptografada no navegador, e cada registro permanece até confirmação do banco. Na rede doméstica, abra/desbloqueie a tela e aguarde a verificação ou toque **Sincronizar**. Se solicitado, faça login no servidor. A fila não é sincronizada garantidamente com a página fechada.
- Itens rejeitados ficam pendentes com o motivo. Confira referência e dados; para cancelar, esteja online, confirme o cancelamento e crie um lançamento corrigido se necessário. Cancelamento nunca apaga movimentos já registrados no banco.
- Não há cache de saldos/relatórios nem edição offline de histórico, faturas, recorrências ou demais módulos. As compras parceladas offline usam datas mensais a partir da primeira data informada; o uso do ciclo automático do cartão permanece online. As pendências não fazem parte do backup SQLite até sincronizar.
- Não altere o endereço HTTPS ou navegador e não limpe os dados enquanto houver compras pendentes. A senha offline não tem recuperação. O modo offline não expõe o sistema à internet.


## Personalização visual de lançamentos e saldos (v1.3.4)

- Ao selecionar uma conta em Novo lançamento ou Editar lançamento, a janela online adota uma tonalidade de sua cor. Receita = verde, despesa = vermelho, transferência = azul no valor/tipo. A transferência utiliza a origem para o fundo; o destino conserva sua própria cor e imagem no campo.
- Conta, destino, categoria e subcategoria mostram a imagem selecionada e a cor; se não tiver imagem, mostram uma amostra. A subcategoria tem imagem própria e herda a cor da categoria. Os campos continuam sendo seletores nativos (imagem da seleção atual, não em cada opção do menu do sistema operacional). Sugestões automáticas atualizam as indicações, assim como a compra direta no cartão.
- Cartões exibem logos maiores no resumo e no detalhe. Saldos por período tem valores de tabela menores, com alinhamento e totais preservados; role lateralmente se necessário. Não há alteração no banco nem no modo offline.


## Etiquetas de identificação na lista (v1.3.5)

As colunas Conta e Categoria / subcategoria da tabela de lançamentos usam etiquetas com a cor cadastrada, ícone maior e texto de contraste. A classificação tem categoria acima e subcategoria abaixo, alinhada pela esquerda desde a v1.3.6, com sua própria imagem e tons da mesma cor da categoria. Sem subcategoria, exibe apenas a categoria; sem imagem, uma amostra da cor. O tema claro usa tons mais claros; o escuro, tons mais escuros. A tabela é compartilhada com os lançamentos recentes do painel e o detalhe da árvore no relatório. O novo visual não modifica dados, status, filtros, seleção, CSV ou totais.

Desde a v1.3.6, ícones de conta, categoria e subcategoria usam a mesma dimensão (36 px no desktop; 33 px em telas estreitas), a separação vertical é menor e as fontes da tabela são ampliadas. Descrições longas quebram linhas.

Desde a v1.3.7, o fundo colorido das etiquetas preenche a largura útil inteira da célula de conta ou classificação, sem depender do tamanho do texto. O espaçamento interno da tabela e a quebra de nomes longos permanecem.


## Datas brasileiras (v1.3.8)

Todos os controles de data e mês da interface online e offline têm uma apresentação independente do idioma do navegador. Use dd/mm/aaaa para datas completas (por exemplo, 02/12/2026) e mm/aaaa para competência (01/2027). É possível digitar apenas os números; as barras são inseridas automaticamente. Datas inexistentes ou fora dos limites do campo não são aceitas. Quando o navegador oferece calendário nativo, o botão ao lado permite selecioná-las; a aparência e o idioma do calendário aberto dependem do dispositivo. O campo volta a mostrar o formato brasileiro. Datas armazenadas, intercâmbio da API, competência automática por ciclo e dados já existentes permanecem inalterados. Arquivos CSV destinados à leitura humana usam o padrão brasileiro nas datas revisadas; carimbos técnicos UTC de auditoria e nomes de arquivos continuam ISO.


## Lançamentos consecutivos (v1.3.9)

Em Novo lançamento, preencha as datas, a competência e a conta de origem. Complete a descrição, o valor e a classificação, e escolha **Salvar e continuar** (ou F3). Após a confirmação do servidor, o formulário permanece aberto; a descrição recebe foco para digitar o próximo item. A data automática de lançamento segue o dia atual, e as datas de pagamento e competências contábil/alternativa permanecem preenchidas, assim como a conta de origem e o modo opcional de vencimento do cartão. A competência manual continua manual; a automática continua seguindo as regras ao alterar conta ou pagamento. Edite esses campos quando necessário.

Descrição, valor, classificações, destino, tags, notas, recorrência, dados de abastecimento e parcelamento são reiniciados; o tipo retorna a Despesa e a quantidade de parcelas a 1. O veículo explicitamente selecionado em Veículos continua sendo o contexto de novos lançamentos naquela janela. As sugestões de descrição não trocam a conta de origem depois do primeiro salvamento. Fechar encerra o preenchimento em sequência; registros já gravados permanecem. Ao editar um lançamento existente, Salvar continua fechando a janela. A compra pela tela Cartões também mantém a compra/fatura e o cartão; o modo offline mantém pagamento, competência e conta ao registrar localmente. Se houver erro de validação ou de gravação, os campos são preservados para corrigir e tentar novamente.


## Datas brasileiras com edição por segmentos (v1.3.10)

Em um campo com dd/mm/aaaa ou mm/aaaa, clique sobre o dia, mês ou ano. A parte selecionada pode ser aumentada com ↑ ou reduzida com ↓; use ← e → para alternar as partes. O dia avança ou retrocede pelo calendário e o mês passa de dezembro para janeiro (e vice-versa), ajustando o ano. Quando a mudança de mês ou ano não comporta o dia original, é utilizado o último dia válido daquele mês, por exemplo 31/01/2027 → 28/02/2027. Os limites mínimos e máximos e os campos somente leitura são respeitados. Em campo vazio, a primeira seta preenche a data atual dentro dos limites. Também é possível digitar sobre a parte selecionada ou usar Ctrl+A para substituir a data inteira; a máscara, o calendário opcional e o preenchimento automático do cartão continuam funcionando. A edição por setas está disponível nos campos de datas e competências online e offline, sem alterar a representação interna ISO.


## Atualização da interface e cache offline (v1.3.11)

A interface online e offline utiliza caminhos de JS e CSS com a versão do pacote, para que um service worker de versões anteriores não possa entregar um módulo antigo à página recém-carregada. O servidor resolve essas rotas para os recursos públicos permitidos; as dependências dos módulos acompanham a mesma versão. O worker atualiza apenas o cache de arquivos públicos, sem apagar o cofre IndexedDB das pendências, e procura a página offline no servidor quando conectado, usando o cache em caso de indisponibilidade. Após instalar, reinicie o servidor e use Ctrl+F5 na página principal (fora de um lançamento aberto). No celular, acesse conectado antes de testar sem rede. Não apague os dados do site, especialmente se houver pendências. A data de lançamento é automática e somente leitura; use os comandos de setas em Data de pagamento, Competência e outros campos de data editáveis.


## Preenchimento de abastecimentos (v1.3.12)

Ao lançar uma despesa de combustível, a data real é sugerida pela data de pagamento e acompanha suas mudanças até que o usuário edite o campo de abastecimento. Etanol e Sim (tanque cheio) são escolhidos inicialmente, mas podem ser alterados. Odômetro e volume permanecem opcionais. Após salvar, o próximo lançamento usa novamente esses padrões, sem transportar dados técnicos do anterior. No formulário Compra no cartão, a referência é a data da compra; no offline, a data de pagamento. Em novos abastecimentos avulsos, a data é a atual e os padrões de combustível/tanque também se aplicam. Abastecimentos anteriores são preservados. Se a data sugerida for futura, ajuste a data real antes de salvar.


## Sugestões, cartões e cadastros (v1.3.13)

- **Tags nas sugestões:** mantenha Salvar sugestão automática marcado e informe as tags. O próximo autopreenchimento recupera essas tags, editáveis antes de salvar. Com a opção desmarcada, o lançamento não atualiza a sugestão. As regras existentes não tinham tags memorizadas; edite-as em Categorias automáticas ou salve novamente um lançamento com tags. Não se alteram as tags de lançamentos antigos.
- **Crédito nos cartões:** a linha Crédito disponível, abaixo de A pagar, usa o saldo credor da fatura da competência selecionada. Exibe apenas o crédito positivo e não inclui pagamentos programados ainda não efetivados.
- **Mover subcategoria editando:** selecione outra categoria pai, salve, confira o impacto e confirme. Será criado backup, e os lançamentos, sugestões, regras históricas e vínculos específicos de orçamento serão atualizados preservando o ID, os valores e as datas. O botão Mover da lista continua disponível.
- **Pagamento de fatura:** selecione a categoria de transferência e, opcionalmente, sua subcategoria. Ao mudar a categoria, a lista de subcategorias é atualizada. Pagamentos avulsos não exibem esses campos.
- **Recorrências:** a partir desta versão o módulo de recorrências financeiras e os comandos de geração/criação deixam de estar disponíveis. Mantêm-se os registros históricos e suas referências, sem novas gerações. As seções anteriores sobre recorrências descrevem as versões antigas. A recorrência de lembretes, nas notificações, é independente e permanece.
