# MCA Finance Web — versão 1.3.13

**Versão 1.3.13: sugestões com tags, crédito de cartão e simplificação dos lançamentos.** Controle financeiro pessoal para computador e celular na rede doméstica, com migração do sistema Windows Forms e persistência SQLite. Nenhum banco pessoal ou credencial é distribuído. Os testes automatizados estão concluídos; a validação final no Windows e celular, certificados, entrega real de notificações e provedores externos deve ser feita na instalação privada. Veja o [manual de recursos](docs/RECURSOS.md), o [roteiro de homologação](docs/HOMOLOGACAO.md) e o [histórico da migração](docs/ROADMAP.md).

## Novidades da v1.3.13

- A opção Salvar sugestão automática memoriza também as tags. Ao selecionar a descrição, elas são preenchidas e podem ser editadas. Em Categorias automáticas, é possível pesquisar, editar e comparar as tags. A migração acrescenta uma coluna de tags às regras existentes; os lançamentos históricos permanecem intactos, e as antigas regras sem tags devem ser complementadas na tela ou no próximo lançamento.
- Nos cartões, o saldo credor efetivamente disponível na fatura selecionada aparece em verde abaixo de A pagar quando é positivo. Pagamentos programados não são tratados como crédito já efetivado.
- Editar subcategoria permite mudar a categoria pai e o nome/ícone na mesma operação. A confirmação mostra a prévia; o servidor cria backup e atualiza atomicamente todos os vínculos diretos, mantendo o ID original e recalculando classificações nos relatórios.
- Registrar pagamento de fatura permite escolher a subcategoria opcional da categoria de transferência; nas duas pontas da transferência é salva a mesma subcategoria. Pagamento avulso permanece sem categoria, subcategoria ou origem.
- Recorrências: módulo, criação e atalhos retirados; geração manual e automática desativadas. Regras legadas e lançamentos existentes permanecem no banco, assim como a classificação histórica dos relatórios. As sugestões automáticas e os lembretes de notificações continuam disponíveis.

183 testes automatizados aprovados (migração, API, regras financeiras, movimentação de vínculos e DOM simulado). A homologação visual no navegador do proprietário permanece necessária.

## Novidades da v1.3.12 — abastecimentos

- Novos lançamentos de combustível: a data real acompanha a data de pagamento até ser editada manualmente; Etanol e tanque cheio (Sim) são os padrões. Odômetro e volume continuam opcionais.
- Após Salvar e continuar, os padrões são restaurados e a data real volta a acompanhar o pagamento preservado. Na compra específica de cartão, acompanha a data da compra; o modo offline acompanha o pagamento.
- Abastecimentos avulsos novos também sugerem Etanol e Sim. Registros existentes mantêm os valores gravados, inclusive dados desconhecidos. Pagamentos futuros exigem informar uma data real não futura; não se altera a regra de validação ou o banco de dados. 180 testes automatizados aprovados (incluindo sincronização, edição manual e restauração dos padrões); homologação no navegador do proprietário ainda necessária.

## Novidades da v1.3.11 — arquivos atualizados e setas de data

- Corrige uma falha de distribuição: o service worker offline anterior podia entregar `br-dates.js` antigo à página online, mesmo depois de atualizar o servidor. A interface importa JS/CSS por caminhos que incluem a versão real do pacote, incluindo as dependências relativas. Um worker anterior não intercepta esses caminhos novos. O worker atualizado prepara o cache da versão correta, busca a página offline atualizada quando conectado e mantém fallback local quando não há conexão.
- O componente captura ↑/↓/←/→ na fase de captura do campo, incluindo identificadores alternativos de teclado. Mantém dd/mm/aaaa, mm/aaaa, digitação, calendário, limites e validação. A data de lançamento automática permanece somente leitura; teste em Data de pagamento e Competência.
- Depois de extrair o ZIP, reinicie o servidor e, com a janela de lançamento fechada, recarregue o navegador (Ctrl+F5). No celular, entre conectado ao servidor uma vez para atualizar o modo offline. **Não limpe os dados do site:** o cofre de pendências offline fica no armazenamento do navegador. Nenhuma migração do banco.
- 180 testes automatizados aprovados, incluindo requisições HTTP reais para arquivos versionados, simulação do cache anterior, fallback offline e eventos de teclado. Homologação no navegador do proprietário ainda necessária; a presença de cache desatualizado na instalação específica não pôde ser observada remotamente.

## Novidades da v1.3.10 — datas com setas do teclado

- Os campos brasileiros de data (dd/mm/aaaa) e competência (mm/aaaa) voltam a aceitar edição por partes: clique no dia, mês ou ano para selecionar; ↑ aumenta e ↓ diminui a parte, ← e → selecionam a parte anterior ou seguinte. É possível usar as setas repetidamente e digitar sobre a parte destacada. Ctrl+A e a digitação integral com máscara continuam disponíveis, assim como o calendário quando suportado pelo navegador.
- O avanço de dia ou mês atravessa o fim de mês/ano; a mudança de mês ou ano ajusta o dia ao último dia válido quando necessário (inclusive fevereiro bissexto). Os limites do campo são respeitados; campos opcionais vazios podem ser iniciados com uma seta na data atual, dentro dos limites. Controles de somente leitura não são modificados.
- Mesmo componente na interface online e offline, sem alteração de datas armazenadas ou API. 178 testes automatizados aprovados, incluindo eventos simulados de teclado, seleção, validação, limites e formatos; a verificação prática no navegador do proprietário permanece pendente.

## Novidades da v1.3.9 — lançamentos em sequência

- **Novo lançamento:** o botão Salvar e continuar (também pelo atalho F3) grava o item, atualiza os totais e mantém a janela aberta. Depois da confirmação, conserva a conta de origem, data de pagamento, competência contábil e competência de exibição alternativa. A data de lançamento permanece automática, no dia atual. Mantém o modo de vencimentos do cartão quando selecionado.
- Limpa descrição (com foco para digitar), valor, categoria/subcategoria, conta de destino, tags, observação, dados técnicos do abastecimento e recorrência; retorna ao tipo Despesa e a uma parcela. Em um lançamento iniciado pelo módulo Veículos, conserva o contexto do veículo indicado. As sugestões continuam disponíveis, mas após o primeiro salvamento não trocam automaticamente a conta de origem. Volte a escolhê-la manualmente quando necessário; as regras de competência automática/manual permanecem.
- A tela de compra no cartão conserva o cartão fixo, a data da compra e a primeira fatura definida. No modo offline, a conta, a data de pagamento e a competência também permanecem após gravar o item no cofre local. Edite um lançamento existente normalmente: Salvar fecha a janela.
- O formulário não é limpo quando a gravação falha; bloqueia novo envio enquanto a requisição está em andamento. 173 testes automatizados aprovados, incluindo o ciclo do cartão, falha/reenvio e a conservação do contexto offline; conferência visual no navegador do proprietário pendente. Sem migração ou alteração dos dados existentes.

## Novidades da v1.3.8 — datas brasileiras

- Campos de data em **dd/mm/aaaa** (ex.: 02/12/2026); campos de competência em **mm/aaaa** (ex.: 01/2027), inclusive no cabeçalho, modais, filtros, lançamentos, cartões e lançamento offline.
- Digite apenas os números ou utilize o botão de calendário se o navegador oferecer o seletor nativo. O seletor do sistema operacional pode ter idioma próprio; o campo exibido permanece brasileiro. Validação de dias, meses, anos bissextos, limites e campos obrigatórios.
- Revisão de rótulos de gráficos, prévias, datas e exportações CSV de cartões, investimentos, rateio, saldos e conferência; a data local da auditoria também segue o padrão brasileiro. Identificadores técnicos e carimbos UTC da auditoria continuam ISO para interoperabilidade.
- Não altera datas existentes, banco, API, cálculo de competência, fechamento ou vencimento. 172 testes automatizados aprovados (incluindo componentes simulados); validação visual no PC e celular ainda necessária.

## Novidades da v1.3.7 — etiquetas de largura uniforme

- O fundo colorido de cada conta, categoria e subcategoria passa a preencher toda a largura útil da respectiva célula, mantendo margens da tabela. Nomes curtos e longos têm etiquetas alinhadas e com a mesma largura na mesma coluna; textos longos continuam podendo quebrar linhas. A categoria e a subcategoria ocupam a mesma largura, com cores e ícones preservados.
- Ajuste de estilos da tabela compartilhada, incluindo lançamentos recentes e detalhe da árvore do relatório; sem mudança de dados. 166 testes automatizados aprovados; conferência visual no navegador do proprietário pendente.

## Novidades da v1.3.6 — alinhamento e legibilidade

- Na tabela de lançamentos, categoria e subcategoria alinhadas pela esquerda sem recuo, com a mesma dimensão dos ícones e intervalo vertical menor. Ícones de contas e classificação com 36 px no desktop e 33 px em telas estreitas.
- Datas, descrição, detalhes, status, ações e valores com fonte maior, mantendo cores individuais. Descrições longas podem quebrar em várias linhas para aproveitar a altura da classificação. Estilos compactos e rolagem horizontal no celular, impressão preservada.
- Ajuste exclusivamente visual na tabela compartilhada; os dados e regras existentes permanecem. 166 testes automatizados aprovados; conferência visual no navegador do proprietário pendente.

## Novidades da v1.3.5 — etiquetas de contas e classificações

- Na lista de lançamentos, a conta ganha etiqueta com seu próprio tom e logo ampliado. Categoria e subcategoria aparecem em linhas distintas, com espaço entre elas, subcategoria recuada e ambas em tons da cor cadastrada da categoria.
- Fundo escuro e texto claro no tema escuro; fundo claro e texto escuro no tema claro. Nomes longos podem quebrar linhas; sem imagem, permanece uma amostra de cor. As etiquetas são apenas visuais e também aparecem em Lançamentos recentes e na consulta de lançamentos pela árvore do relatório, que usam a mesma tabela.
- Ordenação, filtros, seleção, status, CSV e cálculos não mudam. 166 testes automatizados aprovados, incluindo herança de cor e ícones. Sem migração. Conferência visual no navegador do usuário ainda necessária.

## Novidades da v1.3.4 — identidade visual dos lançamentos

- **Saldos por período:** fontes e espaçamento próprios para as tabelas de contas e meses (sem o tamanho dos KPIs), valores alinhados à direita, cabeçalhos compactos, totais destacados. Em telas estreitas, role horizontalmente mantendo a primeira coluna fixa.
- **Cartões:** logo personalizado maior no resumo e no detalhe, com proporções preservadas.
- **Novo lançamento / Editar lançamento (online):** a janela recebe uma tonalidade da cor da conta de origem; valor e tipo ficam verdes para receita, vermelhos para despesa e azuis para transferência. Os campos de conta, destino, categoria e subcategoria mostram imagem e cor do cadastro selecionado. Quando não há imagem, aparece uma amostra da cor. Subcategorias usam sua imagem própria e herdam a cor da categoria (não possuem campo de cor independente no modelo atual). O seletor nativo conserva teclado e comportamento móvel.
- **Compra no cartão:** mesmas indicações da conta fixa, valor da despesa e classificação. Sugestões automáticas e edição atualizam as indicações; telas sem lançamento não recebem a tonalidade. As tonalidades se adaptam aos temas, sem mudar datas, valores nem esquema SQLite. O modo offline permanece como antes. 165 testes automatizados aprovados, incluindo os controles DOM simulados; a validação visual no navegador Windows/celular fica pendente.

## Novidades da v1.3.3 — competência sem filtros residuais

- Ao trocar a competência no cabeçalho, **Lançamentos** volta ao mês contábil escolhido, com todos os tipos, contas, categorias, situações e parcelas; limpa busca, filtros avançados, favorito em uso, intervalo anterior e seleção da tabela. Favoritos gravados continuam disponíveis.
- Depois de escolher o mês, aplique os filtros que quiser. A competência de exibição continua opcional; mudar o mês no cabeçalho retorna à competência contábil. F5 e alterações normais de filtros não limpam a consulta.
- A mudança vale também quando o mês é escolhido em outra tela e depois se abre Lançamentos; a preferência de exibição do painel fica independente. Atalhos de período dentro da lista e links intencionais de cartão/painel continuam funcionando. Nenhuma alteração no banco. 165 testes automatizados aprovados, incluindo troca de competência com filtros ativos e parcela já efetivada; homologação visual no Windows/celular a cargo do proprietário.

## Novidades da v1.3.2 — formulário reorganizado

- Novo lançamento e edição: primeiro data de lançamento, data de pagamento, competência e opções de datas; depois descrição, valor, tipo, conta, classificação, parcelas e observações. A ordem de teclado acompanha a ordem visual; a data automática somente leitura não exige tabulação. As telas Compra no cartão e Lançamento offline seguem a mesma organização. As regras financeiras e a competência manual/automática da v1.3.1 permanecem. 164 testes automatizados aprovados.

## Novidades da v1.3.1 — competência automática dos cartões

- Ao escolher uma conta que seja cartão de crédito com ciclo configurado em **Novo lançamento**, a competência é sugerida pela data atual e pelo dia de fechamento, sem precisar marcar nenhuma opção. Para cartão com fechamento dia 2 e vencimento dia 12, lançamento de 01/12/2026 entra em 12/2026 e de 02/12/2026 já entra em 01/2027. Para corte maior que vencimento, a fatura corresponde ao mês do vencimento, como antes. Meses curtos usam o último dia disponível.
- A competência continua editável; uma escolha manual (inclusive mês já escolhido no resumo mensal) é preservada. A data de pagamento é independente, padrão hoje. A opção **Usar os vencimentos do cartão para pagamento** continua opcional nas despesas novas e calcula os vencimentos de todas as parcelas segundo a competência escolhida. Outras contas e cartões ainda sem ciclo configurado seguem o mês do pagamento.
- A tela **Cartões → Compra** usa a mesma regra de corte, inclusive na data exata de fechamento. O modo offline recebe os ciclos após conectar/sincronizar com o servidor; a competência de registros já gravados ou enfileirados permanece inalterada. Nenhuma mudança no esquema do banco. 164 testes automatizados aprovados.

## Novidades da v1.3 — projeção dos cartões e prévia de parcelas

- Prévia instantânea do valor das parcelas ao informar o total ou quantidade, no lançamento normal, compra pelo cartão e formulário offline. Mostra os valores exatos quando a divisão dos centavos não é uniforme e respeita a parcela inicial. Nenhum cálculo financeiro existente foi modificado.
- Em **Cartões e faturas**, abaixo dos gráficos de compras e pagamentos, veja o **Saldo projetado mês a mês** para qualquer cartão, com valores positivos em verde, negativos em vermelho e zero neutro. As alturas são proporcionais ao valor absoluto, em uma escala comum. Ao tocar no mês, abre-se a fatura correspondente.
- O saldo é o saldo inicial mais os movimentos anteriores e os de cada competência: pagamentos efetivados/programados (inclusive avulsos), estornos e demais créditos, menos compras, parcelas e demais saídas. Não representa limite de crédito nem pressupõe pagamentos futuros não cadastrados. Respeita a base Fatura ou Competência contábil e o intervalo de 6/12/24/36 meses. O saldo com sinal também está na tabela, no detalhe, CSV da projeção e impressão/PDF do navegador.
- Validação: 161 testes automatizados aprovados, incluindo o cenário de crédito decrescente, saldo zero, dívida, pagamentos avulsos e programados, bases alternativas, cartões independentes e interação da interface simulada.

## Atualização direta (v1.3.13)

A v1.3.13 acrescenta automaticamente a coluna Tags à tabela de sugestões no primeiro início; não é necessário reimportar nem executar um script de migração separado. A atualização é cumulativa: caso venha de uma versão anterior à v1.2, a inicialização cria automaticamente a tabela McaCardExternalPayments, sem modificar os lançamentos, saldos iniciais, transferências e configurações anteriores. As funcionalidades das versões anteriores permanecem. Não reimporte o banco.

1. Crie um **backup** em Backups e restauração antes de atualizar, como precaução.
2. Feche o servidor (Ctrl+C na janela do MCA Finance Web).
3. Abra o ZIP da v1.3.13 e extraia **todo o conteúdo diretamente dentro da sua pasta atual do MCA Finance Web** (aquela que contém `INICIAR_LOCAL.bat`, `src`, `public` e `data`). Aceite substituir os arquivos do programa.
4. O ZIP não contém a pasta `data`, bancos SQLite, backups ou arquivos de autenticação. Não apague esses arquivos. Não execute IMPORTAR_DADOS novamente.
5. Execute `INICIAR_LOCAL.bat`, `INICIAR_REDE.bat` ou `INICIAR_REDE_HTTPS.bat`, conforme já utiliza. Atualize a página do navegador se estiver aberta.

O `ATUALIZAR.bat` permanece disponível como alternativa com backup automático dos arquivos de código e bancos: nesse caso, extraia em pasta separada e aponte para a instalação antiga. Para versões futuras que precisem de migração específica, siga as instruções de cada versão.

## Novidades da v1.2 — pagamentos avulsos de faturas

- Em **Cartões e faturas → Registrar pagamento**, selecione **Pagamento avulso (sem vínculo com contas de origem)**. Informe valor, data de pagamento e observação opcional. Não é necessário cadastrar uma conta para representar quem pagou.
- Exemplo: fatura de R$ 1.500,00, R$ 500,00 pagos por terceiro e R$ 1.000,00 pagos pela sua conta: o saldo devedor do cartão fica zerado, a sua conta é debitada apenas em R$ 1.000,00, enquanto as despesas originais permanecem R$ 1.500,00. O pagamento avulso não cria lançamento de receita, despesa ou transferência; é um ajuste de quitação específico do cartão.
- Suporta pagamentos parciais, integrais, previstos e antecipados, e credor excedente com confirmação. Pode editar valor, data, observação, mover para outra fatura ou cancelar o pagamento avulso pelo histórico da fatura. Cancelamento reverte a baixa e conserva o registro cancelado no banco; a auditoria registra as operações.
- Saldos das contas, resumo mensal, relatórios por conta, histórico de saldos e exportações CSV/PDF mostram o efeito do avulso no cartão separadamente. Os relatórios de despesas e categorias continuam contabilizando as compras originais. Transferências bancárias mantêm seu funcionamento anterior.
- O fechamento já conferido permanece válido se um pagamento posterior for registrado; alteração de pagamento previamente considerado no saldo conferido pode exigir nova conferência. A tabela via SQLite faz parte dos backups e restaurações. Pagamentos avulsos são registrados online na tela de faturas, não pelo formulário offline de lançamento comum.
- Validação: **159 testes automatizados aprovados**, incluindo API, interface em DOM simulado, pagamentos mistos, saldo efetivo/projetado, relatórios, edição, cancelamento, fechamento, migração e backup. Confira a atualização no Windows e no navegador com uma fatura de demonstração.

## Novidades da v1.1 — resumo clássico e lançamentos sem conexão

- **Resumo mensal (Ctrl+Shift+S):** organização inspirada no FrmPrincipalMaks do sistema original, com colunas de receitas e despesas, cartões de contas do mês atual e da competência selecionada, salário, outras receitas, saldo anterior, despesas totais/pagas/previstas, saldo líquido efetivo, projetado e de hoje. Filtros por conta, exibição/contábil, contas ativas ou visíveis no painel e transferências, ordenação e edição por linha. A tela histórica de saldos continua separada. As transferências são apuradas pela origem e destino e nunca como receita/despesa consolidada; os cartões seguem regras gerais, sem tratamento por nome de banco. A classificação de salário usa a subcategoria Salário.
- **Lançamento offline:** página instalável/cacheada no mesmo endereço do servidor, preparada uma vez enquanto conectado e autenticado, com HTTPS confiável (ou localhost para testes). Crie senha offline de pelo menos 12 caracteres. Cadastros mínimos e fila de despesas, receitas, transferências, parcelas e dados técnicos de combustível são criptografados no IndexedDB (AES-GCM, chave derivada com PBKDF2). Não guarda histórico, saldos nem senha principal. A data automática de lançamento é preservada na sincronização; a competência e pagamento continuam independentes.
- **Sincronização:** desbloqueie a tela quando retornar à rede do PC; ela verifica a conexão automaticamente em primeiro plano e também permite envio manual. Se a sessão expirou, entre novamente com a senha do servidor. A operação financeira e o recibo de UUID são gravados na mesma transação SQLite; repetições não criam duplicatas, inclusive em parcelamentos e transferências. O celular só remove itens após confirmação do banco correto. Referências inativas ou renomeadas exigem conferência; cancelar pendência requer confirmação online e não exclui lançamentos já gravados. Dados ainda não sincronizados ficam fora do backup do servidor.
- **Acesso remoto:** não foi exposta a porta do MCA à internet. Esta versão implementa a alternativa de redundância por fila offline, não uma réplica completa do banco, nem acesso externo imediato. É preciso usar sempre o mesmo endereço HTTPS e navegador/perfil preparados. A aplicação não sincroniza de forma garantida em segundo plano quando fechada. Dados do navegador, senha offline esquecida, armazenamento removido ou aparelho perdido podem tornar pendências inacessíveis. Teste em demonstração antes de usar em produção.

### Validação v1.1

154 testes automatizados aprovados (incluindo API autenticada, reenvio concorrente, transferência, combustível, AES-GCM, service worker simulado e DOM simulado). A execução em Chromium real foi impedida pela ausência do binário; a homologação offline no aparelho e certificado HTTPS continua indispensável.

### Como preparar no celular
1. Enquanto estiver em casa, inicie o servidor com INICIAR_REDE_HTTPS.bat e abra o endereço confiável habitual. Entre normalmente.
2. Abra **Lançamento offline**, crie a senha offline, confirme a preparação e adicione o aplicativo à tela inicial pelo navegador, se desejar.
3. Teste desligando o Wi-Fi/dados móveis (modo avião). Abra a página preparada, desbloqueie e lance uma compra fictícia apenas em demonstração.
4. Ative o Wi-Fi e volte à página. Desbloqueie e aguarde a fila zerar; se necessário, entre novamente e toque em Sincronizar. Confirme no banco/lançamentos.
5. Não mude o IP/endereço do servidor enquanto existirem pendências, nem limpe os dados do navegador. Caso o servidor esteja desligado, registre as compras offline e sincronize quando voltar.

## Novidades da v1.0 — fechamento do escopo de migração

- Sugestões personalizadas no formulário de lançamento, com busca por trechos/palavras sem acentos, relevância e prioridade de último uso efetivamente salvo, prévia da classificação e contas, navegação por setas e Enter, opção de clicar/tocar. Correspondência exata única aplica os campos enquanto o foco estiver na descrição; variantes ambíguas precisam de escolha. Sugestões não preenchem contas inativas, não apagam valores ou datas e respeitam a conta de origem fixada pelo filtro quando não for transferência. Descrições de parcelas geradas não são aprendidas como sugestões.
- Revisão de duplicadas em Categorias automáticas: agrupa variantes de maiúsculas/acentos/espaços, mostra os dados das regras, permite escolher a que fica, gera prévia e exige confirmação e backup. A mescla altera apenas regras, nunca o histórico.
- Novo lançamento recorrente pode ser criado numa única operação com regra mensal ou anual. A competência original não se repete, os próximos períodos são gerados pelas rotinas existentes e a transação inteira é revertida se a regra for inválida. Não combina com parcelamento nem ciclo automático de fatura. O usuário pode editar, pausar, reativar ou excluir definitivamente a regra após conferência, confirmação e backup, mantendo os lançamentos anteriores. Também é possível excluir apenas a definição de um orçamento e seus vínculos, preservando os lançamentos.
- Atalhos contextuais: F9 para novo cadastro nas telas de contas, categorias, sugestões e recorrências; F2 para edição pelo botão em foco ou seleção visível de lançamento; F3/Ctrl+Enter para formulários suportados; F8 para filtros salvos/mesclas; / para pesquisa contextual; Ctrl+Alt+M (ou Ctrl+M) para recorrência; Ctrl+Alt+P (ou Ctrl+P) para parcelas; Ctrl+Shift+S para o resumo mensal clássico (desde a v1.1). Botões equivalentes no celular. Teclas reservadas pelo navegador/SO podem ser interceptadas.
- Conferência de dados: CSV dos apontamentos, abertura de lançamento a partir da lista e regularização **opcional** de transferência antiga simples de ponta única. O usuário consulta o extrato, confirma o ID e o sistema cria uma contraparte vinculada com backup e rechecagem. O registro original/valor/data e o saldo apurado são preservados; somente vínculos e data de modificação da origem mudam. Candidatos espelhados, referências, data/classificação inválida ou grupos ambíguos bloqueiam a operação. Pares inconsistentes não são corrigidos automaticamente, nem editados como se fossem pares válidos.
- Configurações → Verificar instalação: diagnóstico somente leitura da integridade SQLite, tabelas esperadas, referências, apontamentos, existência de backups, agendamento e conexão protegida. Não testa a confiança do certificado no celular nem a entrega real de notificações.
- Sem alterações nas escolhas anteriores do proprietário: lançamento com competência mês/ano, data de lançamento automática, data de pagamento inicialmente igual a hoje, sem campo pago manual ou forma de pagamento, sem importação de Excel; notificações somente push/e-mail.

### Validação v1.0

148 testes automatizados aprovados, incluindo API autenticada/CSRF, DOM simulado, relatórios, restauração, recorrências, sugestões, conciliação de transferências, salvaguardas e diagnóstico. Em cópia privada do banco original, 222 combinações de base, competência e escopo foram comparadas com apuração independente do financeiro e dos saldos históricos; consultas dos módulos especializados também foram executadas. Conteúdo das sete tabelas financeiras/cadastrais verificadas e checksum do banco original intactos; SQLite íntegro e sem violações de chaves estrangeiras na cópia. O ambiente de execução não possui Chromium funcional, portanto não houve validação visual de navegador real nesta etapa. O roteiro de homologação lista os testes locais necessários antes de abandonar definitivamente o WinForms.

## Novidades da v0.21 — Logos, ícones e cadastros protegidos

- Em **Contas**, edite ou crie uma conta e escolha seu logo. Em **Categorias**, edite ou crie uma categoria ou subcategoria e escolha seu ícone. Selecione uma imagem do computador ou celular, confira a prévia e salve. Para trocar, escolha outra imagem; para voltar ao visual padrão, use Remover e salve.
- Não é necessário usar .ico. Aceita PNG, JPG/JPEG, WebP, GIF, BMP, ICO, SVG, AVIF e outros formatos que o navegador consiga decodificar. HEIC/HEIF e TIFF dependem do navegador. Imagens animadas são convertidas em uma imagem estática. Limites: arquivo de origem de 12 MiB, 32 megapixels e 16.000 pixels por lado. A imagem é transformada no navegador em PNG de até 256 × 256 pixels, respeitando proporções e transparência, sem enviar o arquivo original, nome ou metadados. O servidor valida e normaliza o PNG e limita-o a 320 KiB.
- As imagens aparecem nas listas de cadastros, lançamentos e nas visões web relacionadas (painel, contas, cartões, saldos e árvore de relatório). As cores das categorias continuam independentes. Os PDFs e CSVs não incorporam as imagens. Não há importação automática dos antigos caminhos de arquivos Logo/Icone do WinForms; selecione novamente as imagens disponíveis em seu computador.
- A tabela McaCadastroImagens guarda as imagens dentro do próprio SQLite, com vínculo ao respectivo cadastro. Backups e restaurações do financeiro incluem os ícones/logos; não há pasta separada de imagens ou serviço externo. As imagens são servidas apenas a uma sessão autenticada.
- **Excluir cadastro** fica disponível para contas, tipos, categorias e subcategorias sem uso. A prévia informa impedimentos (saldo inicial não zerado, lançamentos, recorrências, cadastros dependentes, vínculos e configurações). Exige confirmação pelo nome e backup antes da operação. Não exclui lançamentos por cascata. Se houver histórico, mantenha o cadastro ou inative a conta; para classificações, avalie a mesclagem com prévia. Na mesclagem, a imagem de destino permanece e imagens das origens removidas são descartadas, com aviso antecipado.
- Exportações CSV independentes dos quatro cadastros (contas, tipos, categorias e subcategorias), com nomes, dados cadastrais e existência de imagem. Podem ser abertas no Excel, mas não são arquivos XLSX nem reintroduzem importação de Excel.

### Validação v0.21
140 testes automatizados aprovados, incluindo validação de imagens PNG, edição atômica, restauração de backups, mesclagem, exclusão protegida, autenticação e conversão em canvas simulado. Em cópia privada do SQLite original, a migração e gravação de imagem preservaram os lançamentos e a integridade, e o checksum do banco de origem permaneceu idêntico. O teste visual e a decodificação em navegador real Windows/celular ainda precisam de confirmação do proprietário.

## Novidades da v0.20 — Saldos históricos e conferência de dados

A revisão de paridade com o WinForms identificou a ausência de uma consulta dedicada ao saldo acumulado por conta até uma competência. A nova tela **Saldos por período** (também pelo botão em Contas) implementa essa função com apuração adicional por dia de pagamento e competência de exibição.

- Escolha a base, intervalo (até 60 meses), conta ou escopo: todas, ativas ou exibidas no painel. Pagamento aceita dias exatos inclusive; competência/exibição aceita mês e ano. Atalhos de mês e ano atual.
- Indicadores de abertura efetiva, movimento líquido efetivo, fechamento efetivo e projetado. Gráfico com evolução das duas curvas e demonstrativos por conta e mês, mostrando receitas, despesas e transferências recebidas/enviadas.
- Abertura = saldo inicial cadastrado + movimento anterior ao intervalo. Fechamento = abertura + movimento do intervalo. Efetivo usa a data de pagamento até hoje (ou situação legada na ausência de data válida, nas bases de competência); projetado inclui os registros programados até o fim do intervalo. Uma transferência vinculada é apurada uma vez a partir da origem, com crédito na conta destino. Se as duas contas estiverem no escopo, o movimento líquido consolidado da transferência é zero.
- A visão por competência não equivale a um extrato de caixa histórico: um pagamento realizado hoje pode atualizar retrospectivamente o efetivo na competência passada. Para conferir um saldo por data, escolha pagamento. Não há data de referência do saldo inicial no cadastro original. Registros sem data válida na base são sinalizados e excluídos dessa apuração. Datas inválidas de pagamento e competências de exibição incompletas usam a mesma regra de interpretação também nos relatórios.
- Exportação CSV do demonstrativo por conta ou mês, gerada no servidor e registrada na auditoria. Impressão pelo navegador; não é um PDF dedicado.
- Aba **Conferência de dados**: lista paginada e filtros por transferências sem vínculo ou com par divergente, data de pagamento inválida/ausente, competência inválida, competência de exibição parcial e subcategoria incompatível. Os registros são identificados por ID, descrição, conta, valor e orientações. A consulta é somente leitura; transferência antiga de ponta única pode ser legítima. Não faz pareamento automático, deduplicação ou ajuste de valores.
- Manteve-se a preferência do usuário de não importar Excel e de não preencher forma de pagamento ou situação paga manualmente.

### Validação v0.20
132 testes automatizados aprovados (seis novos testes específicos e ampliação da API/DOM simulado). Conferência em 243 combinações de mês, base e escopo em cópia privada do banco original: valores coincidentes com o relatório financeiro, evolução mensal compatível com os saldos e identificadores/registros preservados. A verificação não comprova equivalência byte a byte do cálculo do C# original (que usa o campo Pago e possui diferenças de tratamento de transferências); a versão web preserva as regras solicitadas pelo proprietário. O banco original permaneceu intacto. Navegador Windows/celular ainda precisa de teste real.

## Novidades da v0.19 — Auditoria administrativa

- Nova opção **Auditoria**, também acessível em Configurações. Exige sessão autenticada e acesso por HTTPS (com certificado confiável no navegador) ou HTTP no próprio servidor via localhost.
- Histórico de login (inclusive senha incorreta antes do limite de tentativas), logout, alteração de senha, lançamentos e operações em lote, contas, cadastros, recorrências, cartões (fechamento, pagamento e antecipação), investimentos, veículos, obras, rateio, orçamentos, regras de notificação, favoritos, backups e exportações de relatórios feitas pelo servidor.
- Indicadores de quantidade; filtros por data local, área, resultado e origem (computador servidor, rede doméstica ou rotina automática). Lista de 50 por página, mais recentes primeiro, e CSV UTF-8 com até 25 mil eventos filtrados, contendo data/hora UTC, data local, área, operação, referência interna quando disponível, origem, resultado e status HTTP.
- Operações reconhecidas são registradas antes de iniciar. Resultados são classificados pelo status HTTP: sucesso (2xx/3xx), rejeição (4xx), falha (5xx); uma interrupção da conexão ou do servidor pode deixar a operação indeterminada. Confira os dados antes de repetir. A indisponibilidade da auditoria impede o início de uma operação auditada. Rotinas automáticas registram resultados quando efetivamente geram recorrências, executam o backup ou consultam cotações; essa parte é melhor esforço e pode falhar se o disco estiver indisponível. A central de notificações mantém seu histórico próprio de entregas.
- Não registra corpos de requisição, descrições, valores, senhas, e-mails, tokens, IPs, nomes de backups ou consultas. Não registra leituras comuns, prévias nem exportações geradas exclusivamente pelo navegador. O recurso é um histórico de ações, não uma comparação antes/depois de cada lançamento; o sistema continua sendo de uso pessoal com senha compartilhada, sem identificação individual de usuários.
- Os eventos ficam em `data/audit.db` (demonstração: `data/audit-demo.db`), separados do banco financeiro. Restaurar o financeiro não retrocede a auditoria. O ZIP e backups financeiros não contêm a auditoria. Para manter uma cópia dela, encerre **todas** as instâncias do servidor e copie o arquivo e eventuais arquivos associados `-wal` e `-shm` para uma pasta protegida, ou exporte o CSV pelo menu. Use apenas uma instância por pasta de dados. Não há exclusão ou edição do histórico pela interface; um administrador com acesso direto aos arquivos ainda pode alterá-los. Não é um log forense inviolável.
- O registro começa nesta versão; não há reconstrução de operações antigas.

### Validação v0.19
126 testes aprovados, incluindo histórico e filtros, datas locais, paginação, CSV, privacidade, isolamento da demonstração, recuperação de evento pendente, API autenticada e preservação após restauração financeira. Teste DOM simulado; apresentação e fluxo no navegador real do proprietário permanecem pendentes.

## Novidades da v0.18 — Filtros avançados e atalhos

### Lançamentos
- Painel de filtros reorganizado para PC e celular; busca rápida sem distinção de maiúsculas ou acentos, por palavras combinadas em descrição, conta, destino, categoria, subcategoria, observação e tags.
- Tipo, conta, categoria/subcategoria (inclusive sem classificação) e situação efetivada/programada. Os filtros de subcategoria acompanham a categoria selecionada.
- **Filtros avançados (F7):** busca específica por descrição, observação e tag; conta destino; parcelado e recorrente (sim/não); faixa de valores (magnitude, em centavos); data de pagamento ou de lançamento com limites inclusivos. As datas são critérios adicionais e não modificam a competência contábil; registros sem a data escolhida são excluídos quando houver intervalo de datas.
- Atalhos de período: mês atual, anterior, últimos 3/12 meses, ano completo, todas as competências; intervalo livre. **Parcelas futuras** seleciona todas as competências, despesas parceladas programadas, mantendo outros critérios. A consulta de intervalos é limitada no servidor: apenas as competências selecionadas são transmitidas.
- Chips de filtros ativos removíveis, reset, totais da seleção filtrada (receitas, despesas, resultado, transferências contando uma vez cada par visível). Os totais da lista não são saldo bancário. A competência de exibição é destacada quando usada e a contábil original continua visível; CSV inclui os campos adicionais.
- Ordenação crescente, decrescente ou ordem padrão por cabeçalho, indicação de direção, primeira/última página e tamanho configurável (20, 35, 75 ou 150).
- Selecione por checkbox, página, todos os filtrados (limite de 1.000) ou **Shift + clique** para marcar/desmarcar o intervalo entre duas linhas na ordem filtrada, inclusive entre páginas. Alterações em filtros textuais preservam a seleção; se houver itens fora do filtro, o sistema mostra a quantidade, permite removê-los e pede confirmação antes de abrir uma operação em lote. Trocar competência, base, intervalo ou favorito limpa a seleção, por segurança. Nenhuma ação em lote é executada sem prévia/confirmação.

### Filtros salvos
No painel de Lançamentos, ajuste os critérios e clique em **Salvar filtro**. Escolha um nome; depois selecione-o na lista para reaplicar. **Gerenciar** aplica, renomeia, atualiza com os critérios atuais ou exclui apenas o favorito. A configuração inclui base, período, filtros, ordenação e tamanho de página; filtros de competência do cabeçalho são relativos ao mês selecionado na hora, já intervalos de datas/competências são fixos. Nomes não podem se repetir (incluindo variações sem acento). Até 40 favoritos. Os favoritos são guardados no SQLite local (McaWebConfiguracao), compartilhados entre clientes autenticados do mesmo servidor e incluídos no backup financeiro. Não são distribuídos no ZIP. Caso um cadastro tenha sido removido ou mesclado, o filtro indica o ID indisponível em vez de ampliar a busca silenciosamente.

### Atalhos
Botão **?** no cabeçalho; a lista contextual tem botões equivalentes no celular. F1 ou ?, ajuda; F9, novo lançamento; F2, edição de um lançamento visível e marcado; F3 ou Ctrl+Enter, salvar lançamento ou aplicar filtros; F4, recorrências; F5, atualizar a tela preservando filtros; F6, contas e saldos; F7, filtros avançados (ou foco em relatórios); F8, favoritos na lista; /, busca em lançamentos/relatórios; Esc, fechar janela sem salvar. Dentro de novo lançamento, Ctrl+Alt+D/R/T alterna despesa/receita/transferência, Ctrl+Alt+P foca o número de parcelas. Ctrl+D/R/T são mantidos como alternativas do C# dentro do formulário, mas alguns atalhos (especialmente Ctrl+T/R/D ou teclas de função) podem ser capturados pelo navegador/sistema. Ações destrutivas não possuem tecla de execução imediata; as confirmações existentes permanecem.

### Validação v0.18
122 testes automatizados aprovados, com novos cenários de persistência, duplicidade e validação de favoritos, busca por palavras e acentos, datas com fuso de São Paulo, centavos, competência de exibição (inclusive legado parcial), seleção por intervalo e confirmação de itens fora do filtro, transferências e atalhos contextualizados. API autenticada e teste DOM simulado ampliados. 108 consultas de período/base conferidas em cópia privada do banco original, integridade e registros financeiros preservados. Sem migração de esquema. A aparência e os atalhos no navegador real Windows/celular dependem de validação pelo proprietário.

## Novidades da v0.17 — Relatórios especializados e alertas de orçamento

### Gerar PDF
A seleção de modelo foi redesenhada: cartões alinhados, radio buttons pequenos com realce do selecionado, nome do relatório, filtros aplicados, leitura em tela pequena e erro de geração na própria janela. A saída é PDF A4 paginado com texto selecionável, independente de imprimir a página do navegador.

| Módulo | Onde gerar | Conteúdo analítico |
|---|---|---|
| Relatórios financeiros | Gerar PDF | Mantém os filtros, comparativos, contas, categorias e transferências da v0.16. |
| Investimentos | Gerar PDF no topo | Carteira/ativo selecionados, custo, posição cotada, proventos, resultado e evolução de 6/12/24 meses; gráficos exibem as últimas 12 competências. |
| Obras | Aba Relatório → Gerar PDF | Orçamento, execução, avulsos, pendências, responsáveis, materiais e evolução mensal. |
| Veículos | Aba Relatório → Gerar PDF | Veículo e período escolhidos, custos, receitas, odômetro, consumo, manutenção, recargas e histórico técnico separado. |
| Rateio doméstico | Gerar PDF | Competência, vigência, percentuais, divisão em centavos, grupos e histórico; exige regra válida e salva. |

O modelo **Completo com lançamentos** adiciona a memória de cálculo/registro detalhada, até 25 mil registros. Investimentos: o detalhe inclui movimentos do ativo/carteira até a data de referência (inclusive anteriores ao gráfico); não extrapola cotações históricas nem inclui estimativas CDI no valor cotado. Veículos: abastecimentos de terceiros ou recargas técnicas não criam despesa nem duplicam o livro financeiro. As apurações usam os mesmos serviços das telas; o PDF não altera valores ou cadastros. As fontes PDF padrão suportam acentos de português; caracteres fora de WinAnsi podem aparecer como "?".

### Alertas de orçamento (opt-in)
1. Abra **Orçamentos → Configurar alertas** no computador servidor (localhost) ou por HTTPS confiável.
2. Configure o primeiro aviso de 50% a 99% (80% por padrão); o segundo ocorre em 100%.
3. Marque e-mail e/ou notificação no celular e ative. Os canais precisam estar habilitados em **Notificações**. Opcionalmente inclua o nome e percentual do orçamento; a privacidade do push também respeita a configuração de conteúdo na tela bloqueada.
4. O servidor monitora os orçamentos ativos no período vigente, inclusive despesas programadas, usando a mesma regra de contas/categorias da tela. Cada nível é tentado uma única vez por período e destinatário/dispositivo, mesmo após reinício. Se já atingiu 100%, prioriza o segundo aviso; não envia posteriormente o de proximidade naquele período. O histórico técnico aparece em Notificações. Falhas/estado incerto não são reenviados automaticamente. A demonstração não envia mensagens. Servidor ligado e internet são necessários.

A configuração fica no arquivo local de notificações (fora do banco financeiro) e vem desativada em instalações existentes. Pausar os canais ou restaurar o banco suspende envios; reabilite os canais após conferir as configurações. Não há alteração de esquema.

### Validação v0.17
115 testes automatizados, incluindo relatórios especializados, escopo de filtros e carteiras, rateio exato, separação técnica/financeira, API autenticada, DOM simulado e alertas com canais simulados e deduplicação. PDFs de demonstração renderizados. A confirmação visual e funcional em navegador Windows/celular e o envio real continuam dependentes da sua instalação.

## Novidades da v0.16 — Relatórios financeiros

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

## Novidades da v0.15 — Notificações e backups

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

## Novidades da v0.14 — Rateio doméstico e abastecimentos avulsos

- **Veículos → Abastecimentos → + Abastecimento avulso:** registre abastecimentos antigos, pagos por terceiros ou sem despesa em suas contas. A data real é obrigatória; odômetro, volume, combustível, tanque cheio/parcial, valor real pago e observações podem ser complementados depois. Não é criado lançamento financeiro, nem vínculo com uma conta. Os registros aparecem no histórico, relatório e exportação técnica. Quando têm dados suficientes, entram no cálculo de consumo e na distância medida junto com abastecimentos vinculados.
- **Valores desconhecidos:** um abastecimento avulso sem valor não vira uma despesa de R$ 0,00 inventada. O custo técnico por km fica indisponível quando falta custo em um intervalo utilizado; o custo financeiro utiliza apenas lançamentos reais. Quando informado, o valor pago por terceiro consta do histórico técnico, nunca é somado ao financeiro. Dados técnicos incompletos interrompem intervalos de consumo até serem preenchidos. A coincidência de data e odômetro com outro registro gera aviso; um lançamento financeiro novo não duplica automaticamente um abastecimento avulso coincidente.
- **Rateio doméstico:** acesso pelo menu. O modelo inicial sugere Internet, Energia elétrica, Água e um valor fixo mensal, como no sistema original. A correspondência por nome pode incluir subcategorias homônimas de categorias diferentes; revise a lista e os caminhos antes de salvar. Os nomes dos participantes e o valor fixo original não são distribuídos. Configure os seus valores na instalação privada.
- Crie de 2 a 12 participantes, com percentuais que totalizem 100%; adicione até 30 grupos, cada um com uma ou mais subcategorias e valor fixo opcional. A mesma subcategoria não pode aparecer em dois grupos. A regra padrão usa a competência de exibição quando existente, ou a competência contábil; você pode escolher exclusivamente a contábil. Transferências nunca entram no rateio. Receitas nas subcategorias selecionadas podem ser deduzidas como estornos/créditos.
- **Vigências:** cada configuração tem mês inicial, valendo até o mês anterior à próxima. Nova vigência preserva a regra dos meses anteriores; editar ou excluir vigência anterior recalcula o intervalo correspondente. A primeira prévia não está configurada nem é adequada para cobrança. A divisão arredonda ao centavo e garante que a soma das cotas seja exatamente o total. Empates de resto são resolvidos na ordem dos participantes.
- Painel com totais, composição das despesas, divisão por participante, histórico das últimas 12 competências e memória de cálculo expansível por grupo. Exportação CSV e impressão/PDF. Valores fixos são exclusivamente informativos: não criam despesas ou transferências e não são somados ao patrimônio, caixa, cartões ou relatórios gerais. Recategorização e antecipação de parcelas atualizam o rateio da competência em tempo real.
- Mesclagem de subcategorias preserva referências do rateio quando todos os IDs envolvidos fazem parte do mesmo grupo em todas as vigências; quando a mesclagem alteraria escopos, a operação é bloqueada com explicação. Se uma referência for removida fora do aplicativo, o rateio mostra aviso e não calcula total incompleto.

## Novidades da v0.13 — Abastecimentos, elétrica e categorias automáticas

- Ao selecionar uma despesa de combustível (incluindo a categoria/subcategoria Combustível, Abastecimento, Gasolina, Etanol, Álcool, Diesel ou GNV), o formulário normal e a compra por ciclo de cartão exibem data real do abastecimento, odômetro, volume, combustível e tanque cheio/parcial. O valor financeiro é lançado mesmo se os campos técnicos ficarem incompletos.
- Em **Veículos → Abastecimentos**, a lista **Abastecimentos a completar** recupera os dados parciais, inclusive despesas anteriores que ainda não possuem histórico técnico. Confira a data real, odômetro e litros/m³. Se não houver vínculo com um veículo, use **Pendentes / excluídos** ou a atribuição manual primeiro. As datas de pagamento e competência não são alteradas. A compra parcelada é um único abastecimento; vincule todas as parcelas ao mesmo veículo. O custo técnico acompanha o valor financeiro total, inclusive descontos aplicados às parcelas. Grupos com vínculos conflitantes são sinalizados; intervalos com registros incompletos conhecidos não são tratados como consumo medido.
- O botão **+ Citycoco elétrica** abre um modelo de cadastro preenchido com tipo Moto, marca/modelo editáveis e potência de 1000 W. Confirme o cadastro e acrescente os dados que souber. O cadastro não é inserido automaticamente no banco; a escolha do principal não é modificada quando já existe um. Para uma instalação sem veículos, o primeiro cadastro ativo recebe o histórico da categoria Veículo/Veículos, conforme a regra existente.
- Em **Editar cadastro**, é possível marcar qualquer veículo elétrico e informar potência e tarifa padrão em R$/kWh. Em **Recargas elétricas**, registre a data e, opcionalmente, odômetro, kWh efetivamente medidos na tomada, tarifa, valor real, recarga completa/parcial e notas. Edite depois se faltarem dados. A potência do motor não representa capacidade da bateria ou energia por recarga.
- Custo estimado = kWh × tarifa registrada; o valor real informado prevalece. Gráficos, totais, exportação CSV, relatório de veículo e autonomia calculada são separados dos gastos financeiros (a energia doméstica pode já constar na conta de luz). Km/carga utiliza cargas completas consecutivas sem carga intermediária; km/kWh utiliza intervalos completos com energia medida, incluindo cargas parciais conhecidas. Valores desconhecidos são exibidos como pendentes, não como zero medido.
- **Categorias automáticas:** nova tela de manutenção das sugestões por descrição, também acessível a partir de Categorias. Filtre por texto, categoria, subcategoria, tipo e conta; ordene clicando nos cabeçalhos. Cadastre, edite e exclua uma ou várias sugestões. Tipo, categoria, subcategoria e contas são validados; contas são opcionais. As sugestões no lançamento aceitam pesquisa sem acentos e priorizam a descrição exata. Nenhuma modificação de uma regra reescreve lançamentos existentes.

## Novidades da v0.12 — Veículos

- **Cadastro:** carro, moto, caminhão ou outro; marca, modelo, versão, anos, placa, Renavam, chassi, cor, data de aquisição, odômetro e observações. Editar a qualquer momento. Inativar conserva histórico; excluir somente veículos inativos sem registros ou vínculos.
- **Vínculo automático:** ao cadastrar o primeiro veículo ativo, ele torna-se principal. Todos os lançamentos de receita ou despesa na categoria **Veículo** ou **Veículos** (singular/plural, sem distinção de maiúsculas e acentos usuais) são vinculados por padrão ao principal, sem depender da subcategoria: IPVA, multas, impostos, seguro, licenciamento, combustível, estacionamento, pedágio, manutenção, financiamentos e demais gastos categorizados assim. Transferências entre contas não são despesas do veículo e ficam fora. O histórico existente é recuperado sem duplicar o financeiro. Se ainda não houver principal, os elegíveis ficam pendentes.
- **Definir principal:** novos lançamentos, recorrências geradas e parcelas novas passam a usar o principal vigente. Trocar o principal não desloca despesas já atribuídas de um veículo a outro. Reativar ou cadastrar um único veículo ativo preenche pendências não excluídas.
- **Lançamentos:** escolha qualquer período, filtre por texto, subcategoria e situação. Alterar vínculo permite selecionar outro veículo, usar o principal agora ou excluir do controle de veículos, mesmo em lançamento já efetivado. Selecione vários ou expanda para todas as parcelas. A prévia mostra valores e quantidade; a aplicação exige confirmação da versão da prévia e não altera valor, conta, data ou competência. Registros de abastecimento/manutenção associados acompanham a transferência, mantendo vínculo explícito. Para excluir um vínculo com histórico técnico, primeiro desvincule o registro técnico. A aba Pendentes / excluídos permite recuperar exclusões. Despesas de outras categorias também podem ser buscadas e vinculadas manualmente.
- **Novo lançamento a partir de Veículos:** o veículo selecionado é atribuído explicitamente a todas as parcelas. No fluxo normal, vale o principal. Alterar categoria para fora de Veículo/Veículos remove vínculo puramente automático; vinculação manual ou exclusão explícita é preservada. Receitas/estornos são apresentados separadamente. Alterar valor/competência ou antecipar cartão recalcula o veículo sem duplicidade. A exclusão do registro financeiro elimina seu vínculo simples; se também houver histórico técnico associado, desvincule-o antes.
- **Abastecimentos:** data, odômetro, volume, combustível, tanque cheio/parcial/não informado, preço por unidade, valor e observação. GNV utiliza m³, separado de litros. Média ponderada de tanque cheio a tanque cheio, incluindo parciais intermediários; registros antigos sem indicação permitem estimativa marcada como tal. Troca de unidade interrompe a sequência. Registros técnicos podem ser criados/alterados/excluídos e vinculados a uma despesa existente. Um mesmo lançamento não pode ser vinculado duas vezes.
- **Manutenções:** tipo, descrição, data, odômetro, valor, próxima data ou km, observações e edição/exclusão. Avisos para prazo nos próximos 30 dias ou 1.000 km, inclusive vencidos. O último serviço realizado do mesmo tipo substitui o lembrete anterior. Uma despesa financeira vinculada fornece o valor atualizado automaticamente. Despesas técnicas sem vínculo não são adicionadas aos gastos financeiros; use o lançamento existente ou crie um e vincule.
- **Visão geral e relatório:** despesas efetivadas/programadas, receitas, custo líquido, odômetro, distância medida e custo por quilômetro, evolução mensal e por subcategoria, gráficos de consumo e composição, CSV de lançamentos e histórico técnico, impressão/PDF do navegador. Custo por km comprometido = despesas financeiras do período / km medidos entre registros daquele período; custo efetivado/km separado. Indicador indisponível sem distância confiável. Não estima distância não registrada.

## Novidades da v0.11 — Obras

- **Obras → Nova obra:** nome, período, orçamento de materiais e mão de obra, observação, encerramento e reabertura. A exclusão exige obra encerrada e nome exato; cria backup antes de remover o cadastro e os registros exclusivos da obra, sem excluir despesas financeiras.
- **Visão geral:** orçamento total, efetivado, programado, comprometido e saldo; barras de execução orçamentária, gráfico de composição, evolução mensal por competência e distribuição de custos por responsável e material.
- **Lançamentos:** sugestões de despesas em Habitação e Compras pelo mês/ano de competência, incluindo o grupo inteiro de parcelas cuja primeira parcela numerada pertence ao período. Compras fora dessas categorias podem ser buscadas e vinculadas manualmente. Uma despesa pertence a uma só obra; se houver períodos sobrepostos e nenhum vínculo inequívoco, ela fica pendente de atribuição. Vínculos legados são lidos sem sobrescrita. Fixar o vínculo manual impede mudança de obra por alteração de competência da primeira parcela; desfazer volta às regras automáticas/legadas.
- **Mão de obra:** cadastro/edição de funcionário ou prestador e função, valores efetivados e programados, distribuição por lançamento ou parcela, atribuição de todas as parcelas de um grupo. Conhecidas subcategorias de mão de obra contam mesmo sem responsável, apresentadas à parte. Uma parcela atribuída a um responsável entra só em mão de obra, mesmo se o grupo também tiver categoria de material.
- **Materiais:** cadastro/edição de categorias próprias da obra, classificação de despesa ou grupo, totais por categoria. As subcategorias legadas de material/equipamento são classificadas automaticamente; subcategorias desconhecidas permanecem pendentes até classificação ou atribuição. É possível ignorar ou reincluir uma parcela/grupo sem alterar o lançamento financeiro. As duas marcações legadas de ignorar são consideradas em conjunto.
- **Avulsos:** despesas da obra e pagamentos diretos a responsáveis, edição/exclusão e ignorar/reincluir; avulsos são exclusivamente locais à obra, não alteram saldos e não geram despesas financeiras. Datas futuras são programadas, como no restante do programa.
- **Relatório:** todos os gastos classificados, pendentes, ignorados, valores registrados e considerados, totais por grupo, gráficos, CSV e impressão/PDF do navegador. Os gráficos e relatório usam a mesma apuração; antecipações, descontos e alterações de competência/valor recalculam a obra automaticamente, preservando os vínculos. Exclusão/conversão/unificação de despesa com vínculo explícito ou classificação de material exige liberar o vínculo antes.
- Subcategorias antigas de mão de obra reconhecidas: calheiro, pedreiro, eletricista, gesseiro, manutenção, pintor, servente, serviços e limpeza; materiais: material de construção e equipamentos (aluguel). Comparação normalizada sem acentos. A regra sobre parcelamento usa número da primeira parcela existente (em vez da menor competência), para não confundir a antecipação de parcelas posteriores com uma compra de outra obra. Conflitos de atribuição ficam pendentes; transferência manual não apaga classificações históricas da obra anterior. Cadastros de responsáveis e categorias com referências não podem ser excluídos até remover/revisar os vínculos.

## Novidades da v0.10 — cartões e fechamentos

### Configuração do ciclo de cada cartão

- Em **Cartões → Configurar ciclo**, informe os dias distintos de fechamento e vencimento. Se o corte for maior que o dia do vencimento, o corte pertence ao mês anterior. Compras no próprio dia do corte ou posteriores vão à próxima fatura. No caso de meses curtos, a data é limitada ao último dia disponível. Não há inferência de feriados ou da regra específica da operadora.
- Em **Cartões → Compra**, informe o valor total, quantidade de parcelas, categoria e data da compra. A primeira fatura é calculada pelo ciclo, ou pode ser informada manualmente. As parcelas usam o dia nominal do vencimento em cada mês (fevereiro não desloca os meses posteriores). A data de lançamento continua automática. No formulário normal, escolher um cartão com ciclo sugere automaticamente a competência pela data de lançamento; a opção de vencimentos continua disponível para novas despesas. A competência permanece editável.
- Os registros antigos não são reclassificados ao configurar ou alterar o ciclo. A base oficial de trabalho do módulo é **Fatura (exibição, se houver)**: competência de exibição, com fallback na contábil. A base contábil continua disponível para análise e relatórios, mas fechar/pagar/antecipar é permitido somente na base Fatura.

### Fechamento, conferência e pagamentos

- Selecione uma coluna do gráfico ou **Detalhar** e use **Fechar / conferir**. Informe as datas reais e o valor observado na operadora. Compare com o saldo restante no momento do fechamento ou o total antes dos pagamentos da própria competência (incluindo saldo anterior, compras, encargos e créditos). Uma diferença fica sinalizada, sem criar ajuste fictício.
- É opcional alinhar o pagamento das compras ainda programadas ao vencimento real, sem alterar a competência nem a data das transferências bancárias. O vencimento real pode estar em outro mês. A conferência guarda o valor e a base usados naquela hora; mudanças nas compras, saldo anterior ou pagamentos já considerados podem exigir nova conferência. Reabrir remove apenas o registro do fechamento, não o financeiro.
- Use **Pagar fatura** na competência de destino. O pagamento é uma transferência em par entre a conta bancária e o cartão, com a data real ou prevista. Essa transferência nunca se transforma em despesa/receita. Pagamentos parciais, programados e créditos excedentes são discriminados; excedentes exigem confirmação e passam às competências seguintes. O sistema alerta se já houver transferência prevista para evitar pagamentos duplicados.
- Se o pagamento **já foi programado** e você o antecipou, use **Efetivar / antecipar** no próprio pagamento da fatura: apenas a data das duas pontas muda; nenhuma transferência adicional é criada. Se uma transferência existente foi lançada na fatura errada, **Mover fatura** corrige somente as competências das duas pontas e mantém data e valor bancários. Transferências antigas sem par precisam de revisão; não são duplicadas.
- Saldo a pagar por competência é acumulado até aquele mês: compras/transferências de saída e outros créditos do ciclo, menos pagamentos efetivados. O saldo após programados considera também pagamentos previstos. Saldo inicial e créditos anteriores são carregados; não some os saldos de diferentes meses. Para pagar uma fatura anterior, selecione aquela competência, mesmo se a data efetiva for posterior. Um pagamento atribuído a uma fatura posterior reduz o saldo carregado nela, não reescreve a competência das anteriores.

### Antecipação de parcelas

1. Selecione a fatura que receberá as parcelas e clique em **Antecipar parcelas**. A projeção de 6, 12, 24 ou 36 meses limita as parcelas oferecidas pela tela.
2. Marque as parcelas futuras desejadas. O modo inicial **Valor de cada parcela (individual)** permite editar separadamente cada valor. Exemplo: três parcelas de R$ 200,00 podem sair por R$ 190,00, R$ 195,00 e R$ 199,00, total R$ 584,00, desconto R$ 16,00. O total e a diferença atualizam enquanto você preenche. Valores individuais positivos diferentes do original são aceitos, inclusive acréscimos efetivamente informados; os outros modos são manter valores originais ou informar total com desconto e rateá-lo proporcionalmente, com centavos exatos.
3. Informe a nova data das parcelas (independente da competência). Clique em **Calcular prévia**. Confira cada valor antes/depois, o mês de origem e destino, o total final e o desconto/acréscimo.
4. Confirme. Os registros existentes, IDs, número da parcela e grupo são preservados; a competência contábil é alterada e a exibição alternativa é limpa para que as duas bases mostrem as parcelas na nova fatura. A data de pagamento do cartão acompanha a informada. O banco não é debitado por essa operação: use um pagamento de fatura separado, se necessário.

Proteções: antecipação exige parcelas não efetivadas do mesmo cartão, de competência posterior; bloqueia faturas fechadas ou com pagamentos na origem (revise/reabra/mova os pagamentos antes de alterar). A prévia é revalidada antes da aplicação. A fatura fechada não recebe novas compras pelo ciclo sem revisão. Se um lançamento comum for alterado após o fechamento, a conferência é sinalizada para revisão; o sistema não bloqueia todas as correções do histórico.

### Gráficos e relatórios

- Compras não parceladas em turquesa, parcelas em laranja listrado; pagamentos efetivados em verde e programados em roxo listrado em gráfico separado por fatura de destino.
- Tabela de projeção com total da fatura, pagamentos, saldo em aberto, saldo após programados e situação do fechamento; detalhes das movimentações e créditos. Exportações CSV de uma fatura e da projeção, impressão/PDF.
- Os relatórios gerais preservam competência contábil, exibição e pagamento como bases independentes. O pagamento antecipado muda o caixa bancário no dia efetivo, sem mudar a competência da compra ou duplicar despesas. A antecipação de parcelas altera os valores e meses dos registros originais, repercutindo nos relatórios, gráficos e orçamentos.

**Limites:** conferência manual com a operadora, sem Open Finance/API de cartões nem calendário automático de feriados. A efetivação por data segue a regra do usuário; não comprova que o dinheiro foi realmente debitado. As telas/controles e a API foram testados automaticamente; verificação visual nos dispositivos reais ainda necessária.

## Novidades da v0.9 — investimentos

- **Evolução:** filtro por carteira e ativo, períodos de 6, 12 ou 24 meses, gráficos de custo remanescente e proventos recebidos, demonstrativo mensal com compras, vendas/resgates, taxas e resultado realizado. Usa apenas movimentações até a data de referência; não usa a cotação de hoje no passado.
- **Ganhos e perdas:** totais por tipo e ativo, aportes acumulados, vendas/resgates, custo da posição, valor atual conhecido, ganhos realizados e não realizados, proventos e retorno percentual simples sobre aportes (não anualizado). Sem cotação ou histórico confiável, o resultado é parcial e o percentual fica em branco. CSV e impressão/PDF nas abas Evolução e Ganhos e perdas. Transferências e saldo de contas não são alterados.
- **Cotações automáticas:** desativadas inicialmente. Em Investimentos → Cotações e CDI, escolha 2, 6, 12 ou 24 horas, marque Ativar e salve. O servidor consulta os ativos ativos de todas as carteiras ativas enquanto ligado, na próxima verificação (até um minuto) se o intervalo já venceu. Falhas não apagam preços e aguardam o intervalo; a última tentativa e seu resultado são exibidos. Limite de 100 ativos por chamada; acima disso, use a consulta manual por carteira. Na demonstração, a automação permanece desativada. A consulta manual continua disponível.
- **CDI com resgates:** cada aporte forma um lote com data, quantidade e principal. Para resgates, abra Configurar no ativo e confirme FIFO somente se as unidades forem compatíveis com o contrato e o resgate consumir os lotes mais antigos. O principal é reduzido proporcionalmente à quantidade, não pelo valor recebido; o custo médio da posição permanece independente. Rendimentos/cupom, avulsos sem base identificável, quantidade incompatível ou histórico insuficiente são sinalizados, em vez de gerar saldo fictício.
- **Montante bruto e líquido estimados:** informe o regime CDB/RDB tributável para pessoa física se aplicável, ou ausência de IR/IOF confirmada no contrato. Se não informado, só o bruto é calculado. IR regressivo por lote sobre ganho após IOF; IOF regressivo até o 30º dia. Data de vencimento opcional limita a capitalização de taxas publicadas até o dia anterior ao vencimento e sinaliza o contrato vencido, sem gerar resgate automático. Não inclui taxas contratuais, capitalização após cupons, regimes especiais, imposto de renda variável, mudanças futuras de legislação ou liquidação real. A capitalização usa apenas dados publicados; os valores líquidos/brutos são estimativas e permanecem fora dos resultados efetivos.
- **Cadastros:** exclusão apenas de carteiras/ativos vazios, protegendo registros vinculados e avulsos históricos. Inative os demais.

Referências de cálculo (regras consultadas em dezembro de 2026): [Receita Federal, IN RFB 1.585/2015, art. 46](https://normas.receita.fazenda.gov.br/sijut2consulta/link.action?idAto=67494), [tabelas 2026](https://www.gov.br/receitafederal/pt-br/assuntos/meu-imposto-de-renda/tabelas/2026) e [CVM, livro de planejamento financeiro pessoal, IOF](https://www.gov.br/investidor/pt-br/educacional/publicacoes-educacionais/livros-cvm/livro-top-planejamento-financeiro-pessoal/).

## Novidades da v0.8 — cartões, cotações e CDI (histórico)

- **Cartões:** as compras não parceladas são azul-turquesa; as parcelas são laranja com listras. A legenda usa exatamente os mesmos estilos, incluindo temas claro/escuro. O gráfico e os rótulos acessíveis mostram ambos os valores.
- **Investimentos → Cotações e CDI → Atualizar cotações:** captura preços de ações/FIIs compatíveis da B3 (brapi) e criptomoedas (CoinGecko) com ticker, na carteira selecionada ou em todas. Na v0.8, a consulta era apenas manual; a v0.9 acrescenta agendamento opcional. O sistema mostra fonte, data de mercado e erros individuais; cotação anterior preservada em falha. Cotações podem estar atrasadas. Nenhum lançamento é criado.
- **Atualizar CDI:** obtém a série diária SGS 12 do Banco Central, armazena as observações públicas no banco local e calcula capitalização bruta por cada aporte elegível com o percentual cadastrado; apenas taxas publicadas, sem estimativa futura. Não usa a série 11 (Selic), nem taxa anual arbitrária. A data de referência é a última observação publicada. O cálculo é separado do saldo, da cotação e dos proventos recebidos. Aportes com histórico de resgates, rendimentos ou outros eventos são sinalizados para conferência; na v0.8, não estimava base remanescente, impostos ou vencimento; veja as novidades da v0.9. Nenhuma versão calcula liquidação oficial.
- Gráfico de proventos **recebidos** nos últimos 12 meses na aba Posição. Respeita o filtro de carteira; não mistura rendimentos estimados.

### Configurar chaves externas (se exigidas pelos provedores)

As consultas de mercado precisam de internet e podem exigir conta, chave e plano dos respectivos provedores. As demais funções do MCA Finance Web continuam locais. Nenhum token é empacotado ou enviado ao navegador. Configure as variáveis de ambiente no computador servidor, sem colocar segredos no Git. No Prompt de Comando (CMD), na pasta do MCA Finance Web:

```bat
set "BRAPI_API_KEY=SUA_CHAVE_BRAPI"
set "COINGECKO_DEMO_API_KEY=SUA_CHAVE_DEMO_COINGECKO"
INICIAR_LOCAL.bat
```

Para celular, substitua a última linha por INICIAR_REDE.bat. As variáveis valem para aquela janela e o processo iniciado por ela; não compartilhe as chaves. Se quiser usar apenas um provedor, configure somente a respectiva variável. A consulta sem chave é tentada, mas pode receber erro de autenticação. A série SGS pública não usa essas chaves.

B3: use ticker exato (exemplo genérico PETR4, também aceita sufixo .SA). Cripto: tickers comuns como BTC e ETH têm mapeamentos fixos; para outros use o identificador inequívoco do CoinGecko precedido de CG: (até o limite do campo ticker). Não há busca por símbolo ambíguo.

Documentação das fontes: [brapi](https://brapi.dev/docs/acoes), [CoinGecko Demo](https://docs.coingecko.com/demo/reference/authentication), [Banco Central — SGS](https://www3.bcb.gov.br/sgspub/consultarmetadados/consultarMetadadosSeries.do?method=consultarMetadadosSeriesInternet&hdOidSerieSelecionada=12), [metodologia CDB (B3)](https://www.b3.com.br/data/files/E9/24/20/40/0D331610D1820216790D8AA8/Manual-do-Produto-Certificado-de-Deposito-Bancario-CDB.pdf).

## Novidades da v0.7 — investimentos

- Área **Investimentos** inicialmente com quatro abas: posição, movimentações, pendentes e cadastros.
- Criação/edição/inativação de carteiras e ativos; tipos originais (FII, ação, renda fixa, Tesouro, cripto e outros); ticker, descrição, cotação manual, percentual CDI e data de aplicação.
- Registro manual de compras/aportes, vendas, dividendos, JCP, rendimentos, resgates e taxas, inclusive operações avulsas. Compra/venda/resgate têm quantidade de até 12 casas decimais; total monetário em centavos e preço unitário calculado automaticamente.
- Posição por ativo, custo remanescente, preço médio ponderado, valor conhecido pela cotação, resultados realizados/não realizados e proventos; gráfico de composição por tipo, filtros por carteira e pesquisa por nome/ticker. Históricos sem cotação não são tratados como valor de mercado zero. Posições inconsistentes são sinalizadas.
- Lançamentos de receita/despesa classificados em categorias com “investimento” no nome podem ser vinculados a um ativo ou a uma movimentação avulsa (após a data de pagamento). Também podem ser ignorados e restaurados. O vínculo usa o valor do lançamento, impede duplicação e não altera o caixa. Excluir a movimentação vinculada libera o lançamento para novo vínculo, sem excluí-lo do financeiro.
- O programa não deve calcular valorização fictícia: cotação manual, histórico incompleto e estimativas são distinguidos. CDI, aplicações e data são mantidos no cadastro; veja as v0.8 e v0.9 para consulta e estimativas bruta/líquida quando elegíveis. Não é uma ferramenta de declaração fiscal.
- Cadastro inativo permanece na posição histórica. Para editar valores de lançamentos vinculados, desvincule a movimentação primeiro. Transferências não entram na seleção para vínculos novos, evitando duplicação das duas pontas.

O detalhamento das funcionalidades, fluxos e limites está no [manual de recursos](docs/RECURSOS.md). Para o roteiro de evolução, veja [ROADMAP](docs/ROADMAP.md).

## As três datas (regra a partir da v0.2)

- **Data de lançamento**: preenchida automaticamente com o dia atual (fuso de São Paulo), somente leitura. Em edição, mantém a data original.
- **Data de pagamento**: começa com hoje. Pode ser futura (pagamento previsto) ou passada (pagamento efetivo). Não há mais caixa "Pago". O status é calculado pela data: até hoje = efetivado; futura = programado. Ao chegar a data, a linha fica efetivada automaticamente, sem edição manual. Isso pressupõe que todo pagamento programado realmente será honrado; não é conciliação bancária. Em caso de adiamento, ajuste a data.
- **Competência**: apenas mês/ano. Em novo lançamento, acompanha o mês da data de pagamento até ser alterada manualmente. A edição mantém a competência anterior, salvo alteração explícita. Exemplo: lançamento em 22/12/2026, pagamento 13/01/2027, competência 01/2027. Os registros novos usam dia 01 apenas internamente para compatibilidade SQLite; nunca como data de pagamento. Registros já existentes mantêm seus valores originais (dia não aparece na competência). Registros legados sem data de pagamento preservam o status armazenado até edição.
- Competência de exibição alternativa é opcional e fica recolhida no formulário. Ela não altera a competência contábil.
- Listagem e CSV mostram as três datas separadamente. Os campos novos de parcela propagam o vencimento ajustando ao último dia de cada mês.

## Novidades da v0.6.1 — cores da árvore de categorias

- Cada categoria usa sua cor cadastrada como base da paleta. A linha de total da categoria é mais escura; as subcategorias alternam entre duas tonalidades mais claras da mesma cor.
- As tonalidades se adaptam aos temas claro e escuro, com contraste para textos e valores financeiros. A impressão usa tonalidades claras. Sem cor válida, usa-se a cor neutra padrão.
- Esta atualização modifica somente a apresentação do relatório, sem alterar os totais, o banco de dados ou os cadastros.

## Novidades da v0.6 — relatório hierárquico

- Em **Relatórios**, os dois quadros de totais por categoria e por subcategoria passam a ser um único quadro em árvore. Cada categoria apresenta receitas, despesas e resultado consolidados. Abaixo dela, as subcategorias aparecem com os valores individuais.
- Clique na seta ou no nome da categoria para expandir/recolher. Use **Expandir tudo** ou **Recolher tudo**. A ordem inicial é por maior despesa; também é possível ordenar por receita, resultado ou nome. O mesmo critério organiza as subcategorias dentro da categoria.
- **Sem subcategoria** agrupa lançamentos que pertencem à categoria, mas não têm uma subcategoria preenchida. Cadastros com nomes iguais são distinguidos pelos seus IDs. As transferências não entram nos totais de receitas e despesas. O total geral não duplica as linhas-filhas.
- Clique na quantidade de lançamentos ao lado de qualquer categoria ou subcategoria para conferir os registros do intervalo, base e conta selecionados. A janela de detalhes é paginada (40 lançamentos) e permite exportar apenas os registros dessa seleção em CSV.
- A versão para celular apresenta os três valores abaixo do nome; na impressão/PDF, todas as subcategorias ficam visíveis, mesmo que recolhidas na tela. A atualização altera apenas a apresentação e a agregação do relatório, não reclassifica lançamentos.
- Importação Excel continua fora do escopo. Os módulos especializados ainda serão migrados nas etapas seguintes.

## Novidades da v0.5 — painel visual e organização de cadastros

- Painel reformulado, tema escuro por padrão e alternância sol/lua para tema claro (preferência salva no navegador). Aplicado aos cadastros, formulários, cartão, relatório e demais telas. Impressão usa tema claro.
- Saldo efetivo e projetado destacados, receitas/despesas com comparação ao mês anterior e resultado mensal. Gráfico interativo de fluxo de 6 ou 12 competências: selecione uma coluna para conferir os valores ou abrir o mês. Gráfico de distribuição com percentuais e valores; clique na categoria para filtrar lançamentos. Resultado positivo/negativo, indicadores de efetivação da competência, e acesso aos lançamentos por conta.
- Relatórios por intervalo incluem evolução mensal em gráfico e comparação de períodos. Gráficos e tema não dependem de serviços externos.
- Pesquisa de categorias/subcategorias sem distinguir acentos. **Mesclar categorias:** escolha a categoria de destino (que preserva seu ID), marque as origens e opcionalmente renomeie o destino. Subcategorias são movidas preservando seus IDs. Nomes iguais não são consolidados automaticamente.
- **Mesclar subcategorias:** escolha a categoria pai, subcategoria de destino e as origens. Para reorganizar entre categorias, use **Mover** na linha da subcategoria. Lançamentos, sugestões e regras recorrentes mantêm seus vínculos; os orçamentos específicos são redirecionados, e é preciso conferir a abrangência de orçamentos que selecionam categorias inteiras. Referências de obras avulsas também são tratadas. Valores, datas e IDs de lançamentos não são alterados. A prévia informa os vínculos afetados; mudanças concorrentes, inconsistências antigas e integrações novas não reconhecidas bloqueiam a execução.
- A reorganização cria automaticamente um backup em data/backups antes de gravar, valida a integridade e usa transação. Após mesclar, os cadastros de origem são removidos; para desfazer, confira e restaure o backup no menu Backups e restauração (cuidado: restauração também reverte alterações posteriores).
- Contas: edição de tipos de conta e alteração da ordem usando as setas. A ordem é persistida para os painéis e seletores.
- **Importação Excel fora do escopo por solicitação do proprietário.** O importador SQLite inicial do sistema Windows continua disponível para migração de dados. Exportação CSV permanece.

## Novidades da v0.4 — lançamento simplificado e cartões

- A forma de pagamento (PIX, crédito, débito etc.) foi retirada tanto do cadastro como da edição de lançamentos. Use a conta correspondente (por exemplo, Visa). O campo legado FormaPagamento permanece no SQLite porque o esquema original exige seu preenchimento: os novos registros usam Outro, sem inferir forma de pagamento, e a edição conserva valores antigos. O campo não participa das regras de negócio ou filtros.
- Menu **Cartões**: identifica contas do tipo Crédito/Cartão de crédito e, para compatibilidade, nomes tradicionais Visa/Master/Cartão/Crédito. Tipos explicitamente de débito, alimentação, refeição, benefícios e pré-pagos não entram. Cadastre o cartão como conta de tipo Crédito.
- A partir da competência do cabeçalho, escolha uma projeção de 6, 12, 24 ou 36 meses. Consulte compras totais, parcelas, créditos efetivados e programados, saldo acumulado de cada mês e detalhes. Por padrão, usa a competência de exibição alternativa quando existe, ou a contábil. Pode mudar a base no painel.
- Em **Registrar pagamento**, o formulário de transferência já abre com o cartão como destino. Escolha a conta bancária de origem, valor e data; confirme antes de gravar. O pagamento não é uma nova despesa, nem uma receita; a transferência abate a dívida da conta cartão e movimenta o saldo da conta de origem.
- Na v0.4 o painel era apenas uma projeção; a v0.10 acrescenta fechamento, compra pelo ciclo e operações dedicadas. Nenhuma versão consulta automaticamente a operadora. Os saldos acumulados incluem o saldo inicial e os lançamentos anteriores; créditos programados entram apenas na projeção. Compras futuras incluem todas as competências depois da escolhida (mesmo além da janela de exibição). Competência de exibição é opcional. Em antecipações, remova a exibição alternativa se ela não fizer mais sentido.
- O banco de demonstração novo contém uma conta de cartão e exemplos de compras parceladas. Se você já criou um banco de demonstração, ele não é alterado pelo atualizador.

## Novidades da v0.3 — edição em lote, antecipação e relatórios

- Na listagem, escolha a competência, um intervalo ou todas as competências. Marque os lançamentos desejados; a seleção permanece enquanto você troca os filtros ou o mês. Use a barra de seleção para conferir a quantidade, limpar ou selecionar o resultado filtrado (limite de 1.000 registros por operação).
- Clique em **Editar seleção** ou nos três pontos de uma linha já selecionada. Escolha apenas os selecionados, o parcelamento completo ou a parcela de referência e seguintes. Campos sem alteração mantêm seus valores. Você pode mudar competência contábil, competência de exibição, pagamento, descrição, conta, categoria, subcategoria e valor na mesma operação.
- Exemplo: compra em doze parcelas de 08/2026 até 07/2027. Filtre 01/2027 a 07/2027, marque as sete parcelas, abra Editar seleção, escolha competência 12/2026 e pagamento 22/12/2026; ou use Antecipar para hoje. Para aplicar um desconto, escolha novo total e informe o total efetivamente pago pelas sete parcelas. Os centavos são distribuídos sem diferença, preservando IDs e vínculos.
- Consulte a prévia com valores e datas antes/depois; confirme e aplique. A transação é atômica; se um registro mudar entre prévia e confirmação, será necessário rever a prévia. Alterações de registros já efetivados exigem confirmação extra. Transferências vinculadas são espelhadas; vínculos especiais continuam protegidos.
- **Orçamentos**: cadastrar e editar limites, períodos, conta, categorias/subcategorias, histórico, medidores e pausa/reativação. Considera despesas pelo pagamento; quando ausente, utiliza competência. Inclui despesas programadas. Não oferece envio de alertas ainda.
- **Relatórios**: painel analítico completo com filtros, comparação por intervalo anterior ou ano anterior, demonstrativos mensais, contas, saldos, categorias e subcategorias, receitas/despesas por descrição, transferências e lançamentos, exportações CSV e PDF A4 dedicado (v0.16).

## Novidades da v0.2

- Recorrências mensais e anuais: selecione um lançamento simples → Criar recorrência. Edite/pause/reative a regra na nova tela Recorrências. Geração manual nas competências escolhidas; automática no mês atual e seguinte, a cada 5 minutos com o servidor aberto, **desativada inicialmente**. Já existentes não são duplicados; conflitos são informados. Alteração de regra não reescreve ocorrências anteriores.
- Ações da seleção: prévia, duplicação independente, deslocamento de competência contábil/exibição sem mudar pagamento, nova data de pagamento, alteração de valor para programados, conversão de tipo, unificação compatível e exclusão. Parcelas permitem selecionar o grupo inteiro ou esta e seguintes. Excluir parcelas não renumera as restantes. Na v0.3, a nova edição em lote permite também redistribuir um novo total.
- Transferências são alteradas nas duas pontas; vínculos legados ambíguos, referências de outros módulos e recorrências têm bloqueios de segurança.
- Para desprogramar/postergar pagamento, **altere a data**, não o checkbox. A geração automática de status é uma convenção do seu fluxo de trabalho e não confirma transações com bancos.

## Começar no Windows 11

1. Extraia todo o ZIP em uma pasta, por exemplo `G:\MCA Finance Web`. Não execute arquivos dentro do ZIP.
2. Execute `INSTALAR.bat` para conferir o Node.js 24 ou posterior. O instalador solicita confirmação antes de tentar instalar Node.js LTS pelo winget. Caso instale, feche e abra o BAT novamente. Nenhuma dependência NPM é necessária.
3. Execute `DEMONSTRACAO.bat`. O terminal mostrará a senha inicial gerada aleatoriamente (apenas na primeira execução). Guarde-a. No navegador, abra `http://localhost:8787`. O banco de demonstração é separado (`data/demo.db`).
4. Teste os lançamentos, contas, categorias, dashboard e relatórios. Use Configurações para trocar a senha.
5. Feche a janela do servidor quando terminar.

## Importar seu banco

1. Faça backup no aplicativo antigo. Feche o Windows Forms e todos os servidores MCA Web.
2. Localize o arquivo **financeiro.db**, normalmente na pasta `bd` junto ao executável antigo.
3. Execute `IMPORTAR_DADOS.bat` e informe o caminho completo do arquivo original.
4. O importador usa a API de backup do SQLite para copiar o banco para um arquivo temporário e, após verificações, salvar em `data/financeiro.db`. Ele **recusa sobrescrever** um destino já existente. Senhas de e-mail e token do Telegram são limpos e as respectivas notificações desabilitadas apenas na cópia.
5. Execute `INICIAR_LOCAL.bat` e acesse `http://localhost:8787`. Confira os saldos e os dados de vários meses antes de cadastrar dados reais. Não use os dois sistemas como se estivessem sincronizados: as cópias são independentes.
6. Para começar com um banco vazio, execute INICIAR_LOCAL sem importar. Atenção: isso cria o banco e bloqueia importações posteriores até que ele seja movido manualmente.

## Acessar pelo celular
- Conecte o celular e o computador à mesma rede Wi-Fi doméstica privada.
- Execute `INICIAR_REDE.bat`, confirme e mantenha a janela aberta.
- Anote um endereço IP local exibido pelo servidor (normalmente começa com 192.168 ou 10). Abra **esse endereço completo**, com a porta 8787, no celular.
- Se o Windows pedir permissão de rede, permita somente redes privadas, se confiar nessa rede; não autorize redes públicas. O script não muda firewall, antivírus nem roteador.
- O modo de rede escuta em todas as interfaces IPv4. Use somente atrás de firewall/rede doméstica confiável, sem encaminhamento de portas, VPNs públicas ou exposição à internet. O iniciador HTTP continua disponível, sem criptografia de transporte. Prefira HTTPS confiável ou acesso local pelo computador servidor. Operações sensíveis de notificações e restauração exigem HTTPS ou localhost. Não exponha o servidor à internet.
- Não publique o endereço na internet. O servidor não é multipusuário; o mesmo login acessa o mesmo banco.
- Para desligar o servidor, pressione Ctrl+C na janela de console.

## Recursos implementados
- Login com senha aleatória, hash scrypt, cookie HttpOnly/SameSite, limite de tentativas e verificação de origem nas operações de escrita.
- Dashboard: saldo efetivo e projetado, receitas, despesas, resultado, distribuição por categoria, evolução interativa de 6 ou 12 competências e comparação mensal.
- Contas: cadastrar/editar, tipos de conta (criar/editar), ordenação, cor, saldo inicial, ativa/inativa, exibição no painel.
- Categorias/subcategorias: cadastrar/editar, pesquisar, mover e mesclar com prévia de impacto e backup.
- Lançamentos: cadastrar, editar, navegar, buscar, filtrar, ordenar e executar ações avançadas da seleção conforme limites acima.
- Transferências: pares vinculados criados em transação SQLite e tratados em conjunto em edição, pagamento e exclusão.
- Parcelamento: gera parcelas de um valor total, distribui centavos, ajusta dia inválido ao final do mês, permite selecionar parcela inicial; parcelas são programadas para as datas previstas e passam a efetivadas pela data. Ações de grupo disponíveis.
- Competência contábil e competência de exibição independentes.
- Sugestão de categoria, conta e tipo por descrição.
- Exportação CSV dos lançamentos e relatório visual com opção de impressão/PDF do navegador.
- Criação de backup consistente no servidor.
- Recorrências, orçamentos, cartões de crédito, relatórios hierárquicos por categoria e subcategoria, ações em lote, obras, veículos e investimentos conforme seções acima.
- Notificações por e-mail (SMTP TLS) e Web Push, com agenda, canais independentes e histórico técnico; gerenciamento de backups com restauração pela interface.

## Limites desta versão
- Histórico real de preços e contratos/taxação especiais de investimentos, integração automática com operadoras, relatórios especializados e alertas de orçamento, demais operações do sistema antigo ainda não têm paridade. As tabelas e registros copiados são preservados, mas isso não equivale a implementar as telas e fluxos originais.
- Transferências legadas sem vínculo não são corrigidas automaticamente; entram no saldo conforme sua direção original. Edição delas bloqueada. Não há conciliação automática de grupos.
- O cálculo de saldo usa o valor absoluto em centavos (o banco real armazena valores não negativos), classificação pelo tipo e transferências de origem. O saldo efetivo considera data de pagamento até hoje; projetado considera todos os lançamentos, inclusive futuros. Precisamos comparar com os relatórios do programa antigo. Registros antigos com frações de centavo são arredondados em cada lançamento para apresentação/cálculo; o SQLite copiado não é modificado para normalizá-los.
- Não há compartilhamento simultâneo com o banco WinForms, nem sincronização entre versões. Não aponte o servidor para o banco original.
- Imagens/logotipos originais não foram migrados nesta entrega.
- A restauração pela interface exige confirmação, senha, verificação de integridade e backup prévio. Cópias importadas sem identificação de ambiente exigem confirmação extra. Para recuperar uma instalação que não inicia, preserve o diretório data e use uma cópia SQLite consistente, com o servidor parado e sem misturar WAL/SHM de bancos diferentes.
- Autenticação é básica para uso doméstico, com sessão em memória. Não é adequada à exposição pública. Nenhuma auditoria completa ou criptografia de banco em repouso.
- Não há senha de recuperação na interface. Se perder a senha, pare o servidor, renomeie `data/auth.json` para `auth.old.json` e reinicie para gerar outra. Mantenha acesso administrativo aos arquivos do servidor restrito.

## Tecnologia e desenvolvimento
A primeira base executável utiliza Node.js 24, TypeScript no servidor, API HTTP, SQLite nativo e interface modular JavaScript/CSS. Não usa CDN nem depende de internet para o controle financeiro local. Consultas opcionais de preços e CDI exigem internet. Escolha de implementação inicial para permitir testes completos de API e banco neste ambiente sem SDK .NET. A estrutura da API permite discutir se o backend final continuará em TypeScript ou será portado para C#.

Comandos: `npm test`, `npm start`, `npm run lan`, `node src/server.ts --demo`.

Ver `docs/ROADMAP.md` para escopo restante e critérios de aceitação.
