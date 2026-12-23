# Manual de recursos — MCA Finance Web v0.10.0

Aplicação local, de uso pessoal, acessível pelo computador e celular na rede privada. O código não inclui dados financeiros pessoais. As versões Web e WinForms usam bancos independentes.

## Visão geral
- Selecione competência mês/ano e, opcionalmente, competência de exibição. Painel com saldo efetivo e projetado, receitas, despesas, resultado e comparação com mês anterior.
- Composição das despesas, gráficos interativos de 6/12 competências, atalhos para lançamento por categoria ou conta.
- Temas claro/escuro (preferência local), impressão em claro e layout adaptado às telas pequenas.

## Lançamentos
- Receitas/despesas/transferências com descrição, conta, categoria, subcategoria, observações e tags. A forma de pagamento é representada pela conta escolhida (não existe campo de preenchimento).
- A data de lançamento é automática; data de pagamento padrão igual a hoje, competência inicialmente acompanha pagamento (mês/ano), independente quando editada. Competência de exibição é alternativa opcional. Até hoje = efetivado; futuro = programado; sem checkbox de pagamento.
- Transferências em pares atômicos, sem duplicar a receita/despesa ou o saldo consolidado. Parcelas vinculadas, divisão de centavos e ajuste de vencimento ao fim do mês.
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

1. **Configurar ciclo:** dias distintos de fechamento e vencimento; corte inclusivo, anterior ao vencimento (se o dia de corte for maior, fica no mês anterior). Meses curtos são limitados ao último dia; datas reais/feriados podem ser confirmados manualmente. Nenhuma alteração retroativa em registros antigos.
2. **Compra:** use a data da compra para calcular a primeira fatura e os vencimentos de todas as parcelas. A primeira fatura pode ser informada manualmente. No lançamento normal, o ciclo do cartão é opt-in para compra de hoje; os demais lançamentos continuam com as regras de datas já existentes.
3. Base Fatura = competência de exibição quando preenchida, senão contábil. A análise contábil não permite mutações de fatura. Selecione o mês no gráfico ou tabela.
4. **Fechar / conferir:** informe fechamento e vencimento reais, valor da operadora e se ele representa o total antes dos pagamentos ou saldo a pagar na ocasião. A divergência é exibida, sem gerar lançamento de ajuste. Opcionalmente, alinha datas de pagamento das compras programadas, preservando competências e transferências. Mudanças relevantes após o fechamento são sinalizadas; reabrir remove somente a conferência.
5. **Pagar fatura:** cria uma transferência vinculada entre conta bancária e cartão, na competência escolhida e data real/prevista. Suporta adiantamento, parcial, saldo credor confirmado e pagamentos programados. Para adiantamento de pagamento já agendado, use **Efetivar / antecipar** na linha existente; a data de ambas as pontas muda sem duplicar. **Mover fatura** realoca uma transferência existente para a competência correta, sem alterar data ou valor. O saldo a pagar acumula o saldo anterior; não some saldos de diferentes meses. Se pagar fatura passada, registre o pagamento nela.
6. **Antecipar parcelas:** selecione a fatura de destino, marque as parcelas futuras e informe um valor individual para cada uma. Três parcelas de R$ 200,00 podem ser antecipadas por R$ 190,00, R$ 195,00 e R$ 199,00 (R$ 584,00; desconto R$ 16,00). É possível manter valores ou ratear um total com desconto. A prévia lista cada valor e mês anterior/novo e revalida a seleção na gravação. As competências contábil e de exibição ficam alinhadas à fatura de destino (exibição alternativa limpa), data de pagamento independente; IDs e grupo preservados. Faturas fechadas ou de origem com transferências recebidas exigem revisão antes de antecipar. A antecipação não debita conta bancária.
7. Gráficos: compras comuns turquesa, parcelas laranja listrado; pagos verde e programados roxo listrado. Pagamentos são agrupados pela fatura de destino, enquanto relatórios de pagamento usam data real/prevista do débito bancário. CSV por fatura e projeção, impressão/PDF do navegador.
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

**Limites:** a etapa funcional do módulo está portada em relação às telas identificadas do Windows Forms. Sem histórico de cotações, não há reconstrução de valorização passada; evolução é do custo e de movimentações realizadas. CDI exige contratos compatíveis; sem cálculo fiscal oficial, conciliação com a corretora, reinvestimentos/cupons complexos ou tributação de renda variável. Verifique cada regime e histórico. Obras, veículos e notificações continuam em consulta resumida.

## Administração, instalação e privacidade
- Node.js 24+, TypeScript/JavaScript e SQLite local sem dependências externas. A senha inicial aleatória é exibida apenas na primeira execução. Controles de sessão, origem e tentativas de login.
- Backup consistente pelo menu Configurações; restauração manual com servidor parado. Auth e bancos permanecem no diretório data; nenhum deles deve entrar no Git ou em ZIP de distribuição.
- Acesso por Wi-Fi privado: iniciar servidor em rede, acessar a URL local indicada, permitir rede privada quando necessário. HTTP não criptografa dados; não publicar o servidor na internet.
- Atualização v0.10: backup recomendado, fechar servidor, descompactar código sobre a pasta existente, reiniciar. Não reimportar dados. Se quiser backup automático do código e banco, usar o atualizador opcional em pasta separada.
- Importação única de banco SQLite original em arquivo novo, sem sobrescrever. Importação Excel removida por decisão de projeto.

Para requisitos ainda não concluídos, veja [ROADMAP.md](ROADMAP.md). Para instalação, atualização e segurança, veja [README.md](../README.md).
