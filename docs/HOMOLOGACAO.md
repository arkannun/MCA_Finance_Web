# MCA Finance Web 1.3.13 — roteiro de homologação

Esta versão reúne o escopo funcional da migração. Os testes de software foram executados em ambiente Linux, com SQLite e DOM simulado. A instalação Windows, o navegador móvel e os serviços externos dependem da confirmação local do proprietário. Não use este roteiro para experimentar operações destrutivas na base de produção.

## Atualização segura

- [ ] Em produção, crie um backup manual e confirme que ele está disponível; se possível, guarde uma cópia separada.
- [ ] Feche o servidor. Extraia o ZIP da v1.3.13 **sobre a pasta existente**, substituindo apenas os arquivos do programa. O ZIP não contém `data`. Não use IMPORTAR_DADOS após atualizar.
- [ ] Reinicie com o BAT habitual (HTTP local ou HTTPS na rede doméstica); confirme versão 1.3.13 em Configurações.
- [ ] Abra Configurações → Verificar instalação. SQLite e tabelas devem estar OK; analise referências e apontamentos sem corrigi-los automaticamente.
- [ ] Confirme o saldo das principais contas, os valores conhecidos da competência atual e os backups disponíveis.

## Competência e filtros (v1.3.3)

- [ ] Em Lançamentos, aplique conta, situação Programados, Parcelas futuras, competência de exibição e selecione registros. Troque a competência no cabeçalho: confira competência contábil do novo mês, sem filtros nem seleção, com planejados e efetivados.
- [ ] Aplique filtros depois de escolher o mês; F5 mantém a consulta. Reaplique um favorito previamente salvo. Troque o mês a partir do painel: ao abrir Lançamentos, veja o mês completo; a preferência de exibição do painel permanece.
- [ ] Acesse lançamentos a partir do cartão/painel e confira que os atalhos ainda selecionam a conta ou categoria correspondente.

## Indicações visuais (v1.3.4)

- [ ] Em Saldos por período, confira as duas tabelas: números compactos, alinhados, totais legíveis, coluna inicial fixa e rolagem horizontal quando necessária. Os KPIs permanecem grandes.
- [ ] Em Cartões, confira os logos maiores nos cartões e no detalhe, sem distorção.
- [ ] Abra Novo lançamento e escolha contas de cores diferentes, incluindo uma sem imagem. O fundo e a borda da janela acompanham a conta; os campos exibem o ícone e a cor. Categoria e subcategoria usam seus ícones e a subcategoria herda a cor da categoria. A seleção sem cadastro tem aparência neutra.
- [ ] Alterne Despesa (vermelho), Receita (verde) e Transferência (azul); nesta última confira o destino separadamente. Teste sugestões automáticas, edição, Compra no cartão, teclado, tema claro/escuro e celular. Feche e abra outro cadastro: o fundo volta ao normal.

## Etiquetas da lista (v1.3.5)

- [ ] Em Lançamentos, confira ícones maiores, cor própria da conta, categoria e subcategoria empilhadas e alinhadas sem recuo (v1.3.6). Teste nomes compridos, item sem subcategoria, cadastro sem imagem e temas claro/escuro. O status e o valor continuam independentes.
- [ ] Confira rolagem horizontal no celular, ordenação pelas colunas, filtros, seleção e edição; compare também Lançamentos recentes e o detalhe da árvore do relatório.

## Leitura ampliada (v1.3.6)

- [ ] Confira alinhamento da borda esquerda e dos ícones de categoria/subcategoria, intervalo vertical pequeno e fontes ampliadas de datas, descrição, status, valores e ações. Nomes e descrições longas podem quebrar linhas. Teste tela estreita, tema claro e escuro e impressão.

## Largura uniforme (v1.3.7)

- [ ] Compare linhas com nomes curtos e longos: as etiquetas de conta preenchem a largura útil da coluna Conta; as de categoria/subcategoria preenchem a respectiva coluna e ficam alinhadas pelas duas bordas. Confira desktop, celular e impressão; textos longos quebram linha e ícones conservam o tamanho.

## Testes em demonstração (DEMONSTRACAO.bat, banco separado)

| Módulo | Cenário a conferir |
|---|---|
| Painel e contas | Saldo efetivo/projetado, datas, tema, ordem de contas, ícone PNG/JPG/WebP e remoção de imagem. |
| Lançamentos | Conferir a ordem visual e de teclado: datas/competência, descrição, valor e demais campos no novo lançamento, edição, compra no cartão e offline; receita/despesa/transferência; data de lançamento atual e pagamento inicialmente hoje; pagamento em mês seguinte define competência; competência independente; seleção múltipla e alteração em lote; parcelas (R$ 500 em 10 × R$ 50; R$ 100 em 1 × R$ 33,34 + 2 × R$ 33,33). |
| Sugestões e cadastros | Buscar por trecho, escolher sugestão com teclado e toque; verificar conta/classificação; salvar uso; mesclar duplicadas com prévia; exportar CSV. |
| Recorrências | Criar junto do lançamento; gerar mês seguinte duas vezes (não duplicar); editar, pausar, reativar e excluir regra com histórico preservado. |
| Cartões | Competência automática pelo corte (dia 2: 01/12 → dezembro, 02/12 → janeiro), alteração manual, pagamento independente, troca de cartão/conta comum, ciclo, fechamento, pagamento parcial/adiantado, parcelas futuras de 200 com antecipação individual 190/195/199, relatórios e gráficos coerentes. Saldo projetado: crédito de R$ 500, parcelas de R$ 250 em dois meses (R$ 250, R$ 0), compra posterior de R$ 125 (−R$ 125); barras verde/neutra/vermelha, troca de cartão, clique no mês, CSV e impressão/PDF. |
| Orçamentos | Limite, categorias, período; pausa/exclusão sem alterar financeiro, histórico do gasto. |
| Investimentos | Carteira, ativo, aporte, resgate, proventos, conciliação; posição coerente com lançamento e avulsos. |
| Veículos | Despesa classificada vinculada ao principal; abastecimento com/s/odômetro, completar depois, abastecimento pago por terceiro, recarga Citycoco e consumo. |
| Obras | Associação de despesas e parcelas, materiais e responsáveis, avulso e orçamento. |
| Rateio | Seleção de regras e vigências, totais; divisão dos centavos e gráficos. |
| Relatórios | Árvore expandível, filtros, períodos, saldos, PDF analítico/completo, PDF especializado e CSV. |
| Conferência | Lista/CSV sem alterações automáticas; regularização apenas de transferência de ponta única confirmada pelo extrato. |
| Backup | Backup manual, download, prévia, restauração em demonstração, imagens preservadas. Não restaure demonstração em produção. |
| Auditoria | Histórico de login, operações financeiras e administrativas, exportação. |

## Testes no computador e no celular (rede doméstica)

- [ ] Confirmar visualização, gráficos, formulários, rolagem, teclado/seleção e upload de logos/ícones.
- [ ] Acessar usando a rede Wi-Fi privada, sem encaminhar portas do roteador. HTTPS precisa de certificado confiável e endereço correspondente em ambos os aparelhos.
- [ ] Configurar e testar Web Push: permissão do navegador, inscrição do celular, teste explícito. No iOS, se necessário, usar instalação na tela inicial e versão compatível do sistema.
- [ ] Configurar SMTP com credenciais próprias, destinatário autorizado e testar envio por e-mail.
- [ ] Testar cotações/CDI com os serviços externos e as opções locais. Verificar fonte, data e mensagens de falha. Não supor que uma cotação ausente foi atualizada.
- [ ] Conferir resultados reais de cartões, rateio, veículos, obras e investimentos com os registros existentes; não alterar divergências ambíguas sem extrato/documento correspondente.

## Limites e decisões de escopo

- Não há importação Excel, mensagens internas, Telegram, preenchimento de forma de pagamento ou checkbox Pago. O status é derivado da data.
- CSV é o formato de exportação tabular. Os PDFs/CSVs não incorporam logos cadastrados. Imagens antigas por caminho do WinForms devem ser selecionadas novamente.
- Não há login separado por membro da família, nuvem pública, integração automática de operadoras de cartão ou corretoras, nem sincronização bancária. Não exponha o servidor à internet.
- As frequências recorrentes suportadas são mensal e anual. Registros legados conflitantes são sinalizados para inspeção. A regularização assistida de transferência não corrige pares ambíguos ou altera valores.
- A homologação deve ocorrer antes de desativar o programa WinForms e apagar qualquer cópia original. Depois do aceite, os próximos lançamentos podem ser feitos exclusivamente na Web.

## Registro de aceite (preencher localmente)

- Data do teste: ___________________
- Versão conferida: 1.0.0
- Computador / celular: ___________________
- Pendências observadas: ___________________
- Aceite do proprietário: ___________________


## Homologação adicional v1.1 (somente demonstração)
- [ ] Ctrl+Shift+S abre Resumo mensal; compare receitas, salário, despesas e saldos efetivos/projetados com Saldos por período e relatórios usando os mesmos filtros.
- [ ] Ative modo offline em HTTPS confiável, feche/reabra o aplicativo em modo avião, desbloqueie, crie uma despesa parcelada e confirme a fila de uma compra.
- [ ] Reconecte ao servidor, desbloqueie, aguarde envio ou toque Sincronizar; confira as parcelas, data original de lançamento e a fila vazia.
- [ ] Teste com o servidor desligado e depois reiniciado (será necessário login se a sessão expirou).
- [ ] Verifique transferência, combustível sem odômetro e com odômetro; confirme os vínculos no módulo de veículos.
- [ ] Se um cadastro mudou, confira o erro da fila e cancele online antes de refazer. Nenhum cancelamento pode excluir uma compra já registrada.
- [ ] Confirme o modo offline no endereço e no navegador que serão usados na rua. O teste automatizado em Chromium real não pôde ser executado porque o binário do navegador estava indisponível no ambiente de desenvolvimento; teste físico obrigatório antes de utilizar com dados reais.


## Homologação adicional v1.2 (somente demonstração)
- [ ] Registre compra de R$ 1.500 em cartão; quitação avulsa de R$ 500 deve reduzir A pagar em R$ 500 sem movimento na conta bancária, sem receita e sem alterar a compra.
- [ ] Registre o saldo de R$ 1.000 pela conta bancária; fatura zerada e banco debitado somente pelo pagamento próprio.
- [ ] Teste quitação prevista, adiantamento, edição do avulso, mudança de competência, cancelamento e conferência da fatura. Valide saldos por conta, resumo mensal, relatórios e CSV.
- [ ] Confira backup/restauração da demonstração contendo um pagamento avulso. Evite voltar a versões antigas que não interpretam esses créditos.


## Datas brasileiras (v1.3.8)

- [ ] No PC e no celular (inclusive navegador em inglês), selecione 01/2027 no cabeçalho; verifique se Lançamentos mostra a competência correspondente.
- [ ] No novo lançamento, digite 02122026 e confirme que o campo mostra 02/12/2026; teste pagamentos, filtro avançado e competência alternativa. Digite 31/02/2027 e confirme que é recusado. Teste o botão de calendário quando disponível.
- [ ] Compare o ciclo do cartão antes e após o corte, a competência manual, os valores de parcelas e os relatórios. As datas e os cálculos existentes não devem mudar.
- [ ] Verifique campos e gráficos de cartões, investimentos, veículos, recorrências, backups/auditoria, relatórios e registro offline. Com o offline já configurado, reconecte uma vez para atualizar os recursos em cache antes de experimentar sem rede.
- [ ] Confira as datas no CSV de cartões, saldos e conferência e a competência em mm/aaaa. O carimbo UTC técnico da auditoria permanece ISO.


## Lançamentos consecutivos (v1.3.9)

- [ ] Em uma base de demonstração, crie um lançamento com conta, pagamento, competência manual e competência alternativa; salve, verifique a confirmação, o foco na descrição e os campos preservados. Verifique que valor, classificação, parcelas e recorrência anteriores não foram reaproveitados.
- [ ] Crie mais dois itens na mesma janela; confirme os três registros e totais corretos. Altere conta e datas manualmente entre dois itens. Teste descrição automática sem troca da conta após o primeiro salvamento.
- [ ] Teste compra no cartão com vencimentos automáticos, compra pela tela de cartões e a fila offline. Confirme as datas/faturas e a conta conservadas.
- [ ] Teste uma validação que falhe: o formulário deve manter os dados; corrija e salve. Confira que clicar duas vezes durante uma gravação não cria requisições duplicadas. Feche a janela e edite um registro: a edição deve fechar normalmente.


## Datas com setas (v1.3.10)

- [ ] No PC, clique no mês da competência do cabeçalho (12/2026) e pressione ↑ para 01/2027; ↓ deve voltar a 12/2026. Clique no ano e pressione ↑; somente o ano deve mudar. Confira a seleção e a atualização da lista.
- [ ] Em Novo lançamento, clique no dia, mês e ano da data de pagamento. Use ↑, ↓, ← e →; confirme o formato brasileiro e a competência automática/manual. Teste 31/01/2027 → 28/02/2027 e 29/02/2028 → 28/02/2029.
- [ ] Digite por partes e com Ctrl+A, teste campo vazio, limites, somente leitura, calendário e salvamento em sequência. Teste filtros e o modo offline após atualizar os recursos em cache.
- [ ] Confira o funcionamento no celular com o teclado habitual (e teclado físico, caso conectado).


## Atualização do cache e setas (v1.3.11)

- [ ] A partir de um navegador que já usava a versão anterior, atualize sobre a pasta atual, reinicie o servidor, feche qualquer formulário e pressione Ctrl+F5 na página principal. Confirme versão 1.3.11 em Configurações.
- [ ] Clique em dia, mês e ano na **Data de pagamento** e na **Competência** editáveis. Verifique que ↑/↓ alteram o valor e não movem apenas o cursor. Data de lançamento (automática) é somente leitura. Teste a sequência de lançamentos.
- [ ] Abra a tela offline conectado e confirme que o cofre anterior e as pendências continuam presentes. Teste as datas sem rede depois que a atualização tiver sido preparada. Não limpe dados do site.
- [ ] Em caso de falha persistente, anote a versão, navegador e o campo exato. A versão antiga não deve conseguir entregar o módulo de data ao caminho versionado da página nova.


## Padrões de abastecimento (v1.3.12)

- [ ] Abra Novo lançamento e informe uma data de pagamento passada; selecione a categoria/subcategoria de combustível. Confira que data real = pagamento, Etanol e Sim, com odômetro e volume vazios.
- [ ] Mude o pagamento: a data real acompanha. Edite a data real manualmente e mude novamente o pagamento: a edição deve ser mantida.
- [ ] Salve e continue: a conta e o pagamento permanecem, o odômetro/volume são limpos e a data/Etanol/Sim voltam aos padrões. Repita no offline e, usando a data de compra, na tela de compra do cartão.
- [ ] Abra um abastecimento existente, inclusive parcial ou de combustível diferente, e confirme que seus dados não foram substituídos. Uma data real futura continua inválida.


## Tags, crédito, subcategorias e recorrências (v1.3.13)

- [ ] Grave lançamento com tags e Salvar sugestão automática marcado. Reaplique a descrição: confira as tags. Altere ou limpe as tags e salve novamente; confira que a regra foi atualizada. Desmarcar a opção mantém a regra anterior.
- [ ] Registre pagamento acima da fatura. Confira A pagar = R$ 0,00 e Crédito disponível no cartão; pagamentos programados não aumentam esse crédito antes da data efetiva.
- [ ] Edite uma subcategoria existente e escolha outra categoria pai. Confira a prévia e confirme o backup. Verifique lançamentos, sugestões, filtros, relatórios e orçamentos na classificação nova.
- [ ] Registre pagamentos de fatura com categoria e subcategoria; verifique os dois registros da transferência. Troque a categoria e confirme que a seleção anterior é limpa. Em pagamento avulso, os três campos de origem/classificação ficam ocultos.
- [ ] Confirme ausência do menu Recorrências, botão de criação e antigos atalhos; confira que os lançamentos históricos continuam disponíveis. Não execute os passos antigos de criação/geração de recorrências desta documentação. Lembretes continuam funcionando.
