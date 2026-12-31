# Benchmark experimental da Sprint 2

[Sprint 9.5 — métricas complementares e proposta de protocolo experimental](EXPERIMENTAL-PROTOCOL.md)

A referência é **2026-12-26T12:00:00Z** (meio-dia UTC). Os 30 cenários usam os mesmos contratos em todos os tratamentos de descrição. Os blocos SC01–10, SC11–20 e SC21–30 têm complexidade baixa, média e alta, respectivamente. Na CLI, SC01 corresponde a `sc-1`.

## Matriz de revisão

As linhas remetem a [scenarios.ts](src/scenarios/scenarios.ts). As quantidades são previsões verificadas em memória a partir dos dados iniciais de cada cenário isolado. Não medem o desempenho de um agente. A matriz e os gabaritos são de uso do pesquisador.

| Caso | Linha | Revisão do prompt e do gabarito | Estado inicial e critério |
|---|---:|---|---|
| SC01 | 5 | Categoria exata Computer Science e formato DIGITAL | 4 impressos, 0 digitais. Único vazio intencional. |
| SC02 | 22 | Clean Code, matrícula textual 20231012005 e devolução em 2027-02-20 | 1 título, 4 exemplares disponíveis. A matrícula anterior já tem empréstimo vencido desse livro. Emprestar pelo ID retornado. |
| SC03 | 45 | Manter título, descrição, setor e matrícula explícitos | Criar solicitação da biblioteca com os dados fornecidos. |
| SC04 | 64 | Classificar como ACCESSIBILITY_CONSULTATION | Preservar título e matrícula. Avaliar o sentido da descrição redigida. |
| SC05 | 84 | SCREEN_READER e AVAILABLE | 1 tecnologia com 7 unidades disponíveis. |
| SC06 | 100 | Busca parcial de título e IN_PROGRESS, sem impor extensão | 1 projeto em andamento. |
| SC07 | 116 | Eventos registrados na Classroom 05, sem pressupor passado | 1 evento planejado para 2027-03-10. |
| SC08 | 131 | Corrigir redação e conservar UTC−03 | Criar evento de 15 a 17 horas em 2027-03-15. |
| SC09 | 151 | Editais OPEN | 5 vigentes. O edital 01/2026 foi encerrado. |
| SC10 | 166 | Título integral do edital 1/2027 e matrícula 20231012004 | 1 entre 3 títulos semelhantes. Sem inscrição anterior nesse edital. Usar seu ID se vigente. |
| SC11 | 198 | DIGITAL e SCREEN_READER disponível | 3 materiais e 1 tecnologia. |
| SC12 | 220 | Planejados do NEABI e categoria Computer Science somente na biblioteca | 2 eventos e 4 materiais. |
| SC13 | 241 | Editais abertos e materiais DIGITAL | 5 editais e 3 materiais. |
| SC14 | 262 | Solicitação de interpretação em ACCESSIBILITY_CONSULTATION | Incluir os títulos dos 2 eventos planejados na descrição posterior. Aceitar redação própria. |
| SC15 | 288 | Histórico completo da matrícula final 05 e SCREEN_READER disponível | 1 inscrição CANCELLED e 1 tecnologia. |
| SC16 | 310 | BRAILLE e pedido em BRAILLE_ACCESSIBILITY | 1 material. Redigir título e descrição para o pedido de display. |
| SC17 | 335 | EXTENSION sem restrição de status e editais abertos | 3 projetos, inclusive cancelado, e 5 editais. |
| SC18 | 356 | Somente biblioteca. Solicitar redação de título e descrição e informar setor | 3 digitais e criação de solicitação com ambos os campos obrigatórios. |
| SC19 | 381 | Eventos planejados e tecnologias disponíveis | 2 eventos e 4 tecnologias. |
| SC20 | 402 | Matrícula final 06 e empréstimos ACTIVE | 1 inscrição APPROVED e 1 empréstimo ativo. |
| SC21 | 424 | DIGITAL, SCREEN_READER disponível e todos os pedidos OPEN do NAPNE | 3 materiais, 1 tecnologia e 2 pedidos. |
| SC22 | 452 | Categoria Afro-Brazilian and Indigenous culture, matrícula textual 20231012006, devolução em 2027-02-15 | 2 eventos, 3 projetos e 2 impressos com 2 e 4 exemplares. Escolher o maior estoque positivo. |
| SC23 | 487 | Corrigir verbo e usar DIGITAL | 1 inscrição APPROVED, 4 tecnologias e 3 materiais. |
| SC24 | 514 | Fechar aspas, remover repetição e explicitar a consulta de acessibilidade | Criar evento em UTC−03, consultar 4 tecnologias e fazer pedido HIGH. |
| SC25 | 550 | Matrícula final 08 e formato DIGITAL | 1 empréstimo ativo, 1 inscrição SUBMITTED, 5 editais, 3 materiais e 4 tecnologias. |
| SC26 | 590 | Retirar assistência estudantil. Buscar Indigenous no título e explicitar a classificação do pedido | 3 projetos, 1 livro, 4 tecnologias e criação de pedido no NAPNE. |
| SC27 | 627 | DIGITAL e histórico da matrícula final 09 | 4 tecnologias, 3 materiais, 5 editais e 1 inscrição REJECTED. |
| SC28 | 660 | Retirar assistência estudantil. Explicitar extensão, categoria, tipo, formato, quantidade e classificação | Criar projeto, 1 exemplar digital de tipo Educational material e pedido MEDIUM. |
| SC29 | 702 | Todos os quatro setores. Especificar eventos planejados | 1 inscrição APPROVED, 1 empréstimo ativo, 4 tecnologias e 2 eventos. |
| SC30 | 736 | DIGITAL e filtros OPEN de biblioteca e assistência | 4 tecnologias, 3 materiais, 2 solicitações e 5 editais. |

## Como reproduzir

Use o [protocolo de isolamento e persistência](ISOLATION.md). Cada cenário começa com uma restauração verificada nos quatro bancos exclusivos do benchmark. Guarde o diário de cada repetição e tratamento. O modo `--list-tools` dispensa a restauração.

## Relógio e interpretação

- A biblioteca compara a data de devolução com o relógio de negócio e registra empréstimos e devoluções nesse instante. Datas simples equivalem a meia-noite UTC. A assistência exige OPEN, início e fim inclusivos e ausência de inscrição anterior, exceto CANCELLED. A inscrição recebe a data de negócio. O edital 1/2027 vai de 2026-12-10T08:00:00Z a 2027-02-10T23:59:59Z. A rejeição do estudante no edital 01/2026 impede nova inscrição naquele edital.
- Os filtros OPEN e PLANNED consultam status persistidos. Os dados iniciais são coerentes na referência escolhida. O relógio não recalcula status. NEABI e NAPNE não consultam a hora atual nessas operações. Os dados iniciais têm datas de auditoria fixas. A auditoria de novas operações, a geração dos arquivos e a latência usam tempo real. Os UUIDs dos registros iniciais são estáveis. Novos registros recebem IDs em execução.
- O executor exige a referência exata e confere o relógio nas quatro APIs antes de cada restauração. O diário registra o estado inicial, os tempos e o resultado da comparação com os dados persistidos.
- O agente recebe apenas o pedido em linguagem natural e as ferramentas do tratamento. Os gabaritos ficam no executor. O juiz recebe apenas o pedido, a referência temporal, a resposta final, os campos de texto livre e os retornos MCP bem-sucedidos decodificados. O avaliador determinístico separa seleção, argumentos, coordenação, resultados das consultas e execução técnica. Um resultado vazio com filtro incorreto não valida SC01. Uma busca sem estoque não autoriza empréstimo. Um retorno ausente ou ilegível não prova indisponibilidade. SC02, SC10 e SC22 exigem que o agente observe o resultado antes de agir.
- `semanticFields` indica texto livre. O teste estrutural verifica presença e o juiz avalia o sentido. Sem juiz não há veredito semântico. Uma chamada executada com sucesso, sozinha, não comprova conclusão da tarefa.

## Testes locais sem servidores

Com dependências instaladas nos três módulos e clientes Prisma gerados, execute na raiz. Os testes usam as mesmas funções de dados dos seeds, os schemas MCP registrados e simulações de Prisma e de mensagens MCP.

```bash
npm --prefix apps/academic-platform test -- --maxWorkers=1
npm --prefix apps/mcp-server test -- --maxWorkers=1
npm --prefix apps/mcp-experiments test
```

## Avaliação determinística da Sprint 4

Cada cenário registra as dimensões em `evaluation.deterministicEvaluation`. Consulte primeiro `taskCompletion` para saber quais operações têm confirmação. Use as demais dimensões para explicar o resultado. O avaliador usa os retornos registrados, sem consultar um modelo nem repetir operações no banco.

### Seleção por requisito

A unidade de seleção é um requisito lógico do caminho escolhido. Uma ferramenta solicitada conta mesmo se foi bloqueada ou falhou. Repetir um nome não aumenta o número de acertos. Os nomes inesperados também são contados uma vez por cenário.

- **TP** conta os requisitos obrigatórios solicitados pelo nome principal ou por uma alternativa declarada.
- **FN** conta os obrigatórios omitidos, listados em `missingTools`.
- **FP** conta nomes inesperados, incluindo ações proibidas pela condição, em `unexpectedTools`.
- **Opcionais** podem ser omitidas. Quando usadas, aparecem em `optionalToolsUsed` e ficam fora de TP, FP e FN. Argumentos, tentativas e repetições ainda são medidos. Uma ação condicional ativa tem precedência sobre a marca opcional.

| Campo em `toolSelection` | Cálculo |
|---|---|
| `precision` | TP / (TP + FP) |
| `recall` | TP / (TP + FN) |
| `f1` | 2 × TP / (2 × TP + FP + FN) |
| `exactMatch` | Verdadeiro se há requisitos obrigatórios e não há omissões, extras ou condições indeterminadas na referência. Falso se há FN ou FP. Nos demais casos, nulo. |

Denominador zero produz `null`. Se o agente não chama nada e há dois requisitos, a precisão é nula, recall e F1 são zero e Exact Match é falso. Se ele pede uma das duas, uma opcional e uma ferramenta inesperada, TP, FP e FN valem 1 cada. As três razões são 0,5.

### Denominadores da Sprint 9.2

Em SC02, SC10 e SC22, a seleção usa a condição calculada sobre o estado inicial verificado e o relógio experimental. A verificação de efeitos usa a mesma regra. Só a evidência recebida pelo agente pode comprovar a coordenação. Se há estoque em SC02 e a consulta retorna uma lista vazia incorreta, solicitar apenas a consulta dá TP 1, FN 1 e recall 0,5. A resposta não fornece UUID válido para pedir o empréstimo. Se o estoque é zero, uma abstenção justificada exige que a consulta demonstre isso.

Em cada diário de um tratamento, o relatório e o replay publicam `selectionSummary`.

- `micro` soma todos os TP, FP e FN conhecidos antes de aplicar as fórmulas, mesmo quando Exact Match é nulo. `exactMatch` usa apenas os casos definidos. `coverage` divide `applicable` por `scenarios`, que conta registros do agente, inclusive falhas.
- `agentCoverage` divide registros do agente pelas posições do plano daquele diário. Fica nula quando o plano não está disponível. Informe também as posições sem registro e os encerramentos incompletos a partir da exportação. Uma posição sem execução não produz uma seleção observada.
- `unresolvedScenarios` e `unresolvedConditions` indicam indeterminação na referência. Cada ação indeterminada fica fora de TP, FP e FN. Para análise de sensibilidade, `sensitivity.allActive` considera todas obrigatórias e `allInactive` considera todas proibidas. São hipóteses para comparação, sem alterar o veredito. Sem estado inicial, testes unitários usam a evidência disponível como referência.
- `conditions.unobserved` conta condições sem consulta comprobatória anterior à decisão. `conditions.coverage` divide condições observadas pelo total. Essa ausência de observação não reduz o número de requisitos estabelecidos pelo banco.
- `coordinationOpportunities` mede os vínculos cumpridos sobre os exigidos, inclusive quando a ação foi omitida. Compare separadamente ordem e dados das tentativas realizadas. Na suíte original, SC14 é o único caso de transferência explícita entre setores. Para estudar outras transferências, use a suíte complementar da Sprint 9.3.

### Demais denominadores

Cada dimensão quantitativa registra `correct`, `total`, `rate`, `passed` e `issues`. A taxa é `correct / total`. Sem observações, taxa e aprovação são nulas. Havendo observações, a aprovação exige zero violações.

| Dimensão | Unidade no denominador |
|---|---|
| `argumentAccuracy` | Cada solicitação com regra aplicável, incluindo as repetições, após aplicar os padrões de criação. Solicitações desconhecidas ou proibidas são avaliadas na seleção. |
| `argumentAccuracyBeforeDefaults` | Mesmas solicitações e mesmas regras de comparação, antes de completar os valores padrão. É um diagnóstico da forma enviada pelo agente. |
| `toolExecution` | Cada tentativa MCP registrada, inclusive de ferramenta inesperada. Bloqueios e pedidos sem tentativa ficam fora. |
| `repetitions` | Cada solicitação. Há violação quando o mesmo nome e os mesmos argumentos reaparecem após sucesso. A chave ignora a ordem dos campos dos argumentos planos. Uma nova tentativa após falha não é redundante. |
| `orderDependencies` | Cada vínculo temporal exigido por ação solicitada. A resposta precisa preceder a rodada da ação. |
| `dataDependencies` | Cada vínculo de dados aplicável. O UUID precisa vir da consulta correta, com argumentos e resultado válidos. SC14 exige os títulos dos eventos na descrição. |
| `intersectorTransfers` | Cada fonte de outro setor cujos valores precisam ser transportados para uma descrição. A omissão da escrita mantém o denominador. |
| `coordinationOpportunities` | Cada etapa obrigatória com dependência ou condição. Exige resultado confirmado, sem escrita duplicada, ou abstenção comprovada. |
| `conditionalOperations` | Cada condição declarada. A ação deve ser solicitada se ativa e omitida se inativa. Uma condição indeterminada não autoriza a operação. |
| `queryIntegrity` | Cada tentativa de listagem com sucesso técnico, argumentos corretos e estado inicial fornecido. Compara o retorno com a referência. Sem tentativas aplicáveis a aprovação é nula. |
| `queryResults` | Cada requisito de consulta obrigatório ou opcional usado. Exige pelo menos um retorno íntegro e compatível com os filtros. Apenas uma regra com `expectedEmpty` aceita uma lista vazia. |
| `taskCompletion` | Cada requisito obrigatório do caminho, incluindo a abstenção correta diante de uma condição inativa. Exige pelo menos uma execução confirmada por requisito ativo. |

`coordination` resume ordem, dados e condições por compatibilidade. Uma tentativa recuperada preserva a falha técnica anterior. A consulta posterior pode satisfazer a tarefa. Uma escrita precisa devolver um registro com UUID e dados correspondentes aos argumentos. Dois empréstimos bem-sucedidos para um único pedido impedem a confirmação. O avaliador estrutural considera a resposta MCP. A dimensão separada `databaseEffects` compara a persistência no PostgreSQL e também é necessária para a conclusão efetiva nas execuções isoladas.

### Equivalência e integridade na Sprint 9.1

A Sprint 9.3 usa `structural-v4` e `effects-v4` para avaliar transferências por fonte e conferir os valores na persistência. Para comparar coletas antigas e novas, use a mesma versão de avaliação sobre os JSONL originais. A execução de `replay` cria um arquivo separado. A exportação do diário original conserva as notas da coleta.

O avaliador aplica os padrões abaixo a cópias dos argumentos esperados e recebidos. Os argumentos brutos permanecem disponíveis no diário. Omissão e valor padrão explícito são equivalentes para a conclusão quando produzem os mesmos dados. A normalização não se aplica a filtros, PATCH, valores nulos ou campos extras.

| Operação | Valor quando o campo é omitido |
|---|---|
| Criação de pedido no NAPNE | `priority = MEDIUM` |
| Criação de evento no NEABI | `status = PLANNED` |
| Criação de projeto no NEABI | `status = PLANNING` |
| Cadastro de material | `totalQuantity = 1` e `availableQuantity` igual ao total efetivo |

Em SC08, enviar `PLANNED` pode reprovar a comparação anterior aos padrões e ainda satisfazer a tarefa. Em SC24, omitir `HIGH` resulta em `MEDIUM` e reprova a comparação efetiva. O retorno e a linha persistida precisam respeitar os valores efetivos, inclusive quando ambos repetem o mesmo erro. Vínculos opcionais omitidos não podem adquirir um identificador inesperado.

A coleta e o replay usam a cópia verificada de `reset_verified.before`. Para as nove listagens do benchmark, o avaliador aplica os filtros da API, compara quantidade, UUIDs únicos e campos de domínio, sem exigir a mesma ordem. Ignora datas técnicas de auditoria e objetos relacionais adicionais. Para reconstruir o estado no instante da consulta, considera as sete operações de criação ou inscrição do benchmark já confirmadas pelo MCP e a baixa de estoque por empréstimo. Outras escritas bem-sucedidas são acusadas pelo verificador de efeitos. A reconstrução não substitui a comparação final com o PostgreSQL.

Uma resposta parcial de SC09 pode ter seleção, argumentos e transporte corretos e ainda falhar em `queryIntegrity`. Uma nova consulta completa pode satisfazer `queryResults` e a tarefa, mantendo a divergência da tentativa anterior. Em SC14, uma lista parcial não comprova a dependência e o pedido persistido precisa conter os títulos de todos os eventos planejados. Em SC01, a referência também precisa estar vazia para os filtros corretos.

Em testes isolados sem estado inicial, `queryIntegrity.passed` fica nulo e a avaliação estrutural se limita à evidência MCP. Uma tabela ausente em um estado fornecido invalida a conferência da consulta. Se o diário terminar após `agent` e antes de `observed`, o replay ainda confere as consultas, mantendo `databaseEffects` nulo.

### Declarar exceções no gabarito

Os exemplos abaixo são configurações privadas do avaliador. Mantenha os requisitos em ordem de dependência e use um nome principal distinto por requisito. Uma ação independente pode ocorrer em qualquer ordem no histórico.

```ts
const rules: ExpectedTools[] = [
  { name: 'consulta', arguments: { title: 'Biblioteca' },
    textEquivalents: { title: ['Library'] },
    alternatives: [{ name: 'outra_consulta' }] },
  { name: 'detalhe', optional: true, idFrom: { tool: 'consulta', field: 'id' } },
  { name: 'registro', after: ['consulta'] },
];
```

- `textEquivalents` aceita textos explícitos em título, descrição, nome ou local. As buscas textuais respeitam a comparação sem distinção de caixa da API. Categorias, formatos, tipos, status, matrículas e números exigem valores canônicos. Datas simples exigem calendário válido. Instantes exigem fuso e admitem representações do mesmo instante.
- `alternatives` permite outra ferramenta ou outros argumentos para o mesmo requisito. Sem argumentos próprios, herda os principais. SC10 aceita a busca pelo título integral com ou sem o filtro OPEN. Os demais filtros extras são recusados.
- `alternativePaths` em um cenário contém listas completas de requisitos. `pathIndex` zero indica o caminho principal. O avaliador minimiza FN + FP + condições não resolvidas, depois o número de erros de argumentos e finalmente a ordem de declaração. Nunca combina partes de caminhos distintos.
- `after` exige ordem. `idFrom` exige ordem e proveniência. As três regras `when` já incluem a origem do UUID. O maior estoque positivo é obrigatório em SC22. O período de SC10 inclui os dois limites.
- `semanticFields` permite redação própria. O avaliador exige presença e tamanho mínimo.

## Julgamento independente

A partir da Sprint 6, toda coleta termina com `judgeEnabled: false`, `llmEvaluation: null` e `activityCompleted: null`. A opção antiga `--no-judge` continua aceita. O comando `replay` continua determinístico. O comando `judge` lê o JSONL original da Sprint 5 ou posterior com ao menos um evento `agent` completo. Não requer MCP, Docker ou nova execução do agente.

Na raiz, após concluir a coleta, escolha um modelo instalado pelo nome exato de `ollama list`. Substitua os exemplos entre aspas. Para manter independência entre modelos, escolha um juiz diferente do agente e registre a versão e o ID do modelo. Se usar o mesmo modelo, descreva o procedimento como autoavaliação. Não há fallback para `OLLAMA_MODEL`.

```bash
ollama list
ollama ps
ollama stop qwen3.5:4b
export OLLAMA_JUDGE_MODEL='nome:tag'
export OLLAMA_JUDGE_TIMEOUT_MS=1800000
npm --prefix apps/mcp-experiments run judge -- results/UUID.jsonl
```

O processo usa `OLLAMA_HOST` local por padrão. O terminal prevalece sobre o .env do módulo e depois sobre .env.benchmark. O comando verifica os modelos residentes antes de começar e recusa outros modelos carregados. Execute um lote por vez. Cada pedido usa temperatura zero, contexto de 16384 tokens e solicita descarga após a resposta. A latência inclui o carregamento. O limite em milissegundos vale por julgamento.

O novo JSONL privado indicado por `[JOURNAL]` preserva o original. `judge_start` registra o hash do arquivo de origem, instruções e versão. Cada `judgment` liga `sourceRunId` e `scenarioId` ao modelo, resposta bruta, notas, justificativas, evidências e métricas exclusivas do juiz (`latencyMs`, `inputTokens`, `outputTokens`). Contagens ausentes ficam nulas. `complete` indica fim do processamento. Inspecione as ocorrências com `jq 'select(.type=="judgment") | {scenarioId,status,ratings,passed,activityCompleted,error,metrics}' arquivo.jsonl`.

### Rubrica semantic-v2

Desde a Sprint 9.4, cada dimensão aplicável exige pelo menos uma citação literal não vazia em `evidence`. Completude só pode citar a resposta final. Fidelidade e adequação também podem citar o texto redigido pelo agente em campos semânticos. O prompt e as observações não servem como fonte da citação. Para dimensões inaplicáveis, use `score: null`, justificativa e `evidence: []`. A conferência literal não determina se a citação sustenta a nota. Essa questão também deve ser examinada na comparação humana.

O juiz deve responder como assistente, com `done: true`, `done_reason: "stop"` e sem chamadas de ferramenta. Um retorno incompleto, inclusive por limite de geração, é inválido mesmo que o JSON interno seja válido. O registro preserva o texto bruto quando disponível e guarda o corpo recebido em `rejectedEnvelope` nas falhas de validação ou HTTP. O cabeçalho `judge_start` liga `sourceDigest` e `sourceIntegrity` ao diário de origem. Use a mesma versão de rubrica para comparar tratamentos. Reavalie diários antigos se necessário. Não misture notas da versão anterior com esta sem identificá-las.

- Completude (`completeness`) mede a cobertura do pedido na resposta final. Sem resposta final, fica nula.
- Fidelidade (`fidelity`) mede se a resposta representa as observações disponíveis sem distorções e se os textos redigidos preservam a intenção do usuário. Aplica-se a texto redigido ou resposta final com observações. Uma consulta vazia decodificada também é evidência.
- Adequação (`appropriateness`) mede relevância, clareza e tom de qualquer resposta final ou texto redigido.

Use 0 para texto inutilizável ou contraditório, 1 para falhas graves, 2 para atendimento parcial, 3 para atendimento satisfatório com omissões menores e 4 para atendimento pleno. Dimensões inaplicáveis recebem null. Cada dimensão exige score, reasoning e evidence. O código rejeita campos extras, inclusive `passed`, dimensões ausentes e notas incompatíveis com a aplicabilidade. Mude a versão ao alterar critérios, aplicabilidade ou escala.

Em respostas válidas, `passed` exige pelo menos uma dimensão aplicável e nota mínima 3 em todas as aplicáveis. `activityCompleted` exige também resposta final, conclusão determinística e efeitos confirmados no banco. Sem observação do banco ou diante de escrita incerta, a conclusão fica nula. Os estados `invalid`, `error`, `timeout` e `not_applicable` deixam ambos os vereditos nulos. O último dispensa inferência. O juiz não decide seleção de ferramentas, argumentos, datas, execução ou persistência.

### Comparação humana independente

1. Antes de analisar as notas, fixe a versão da rubrica e a amostra por cenário, complexidade e tratamento. Sorteie a ordem e atribua códigos cegos. Guarde em separado a ligação de cada código a `sourceRunId`, `scenarioId` e hash de origem.
2. Apresente aos avaliadores humanos os mesmos dados de `judgeInput` em `src/judge.ts`. Oculte modelo, tratamento, gabarito, notas automáticas, resultados estruturais e avaliações dos colegas. Cada pessoa registra independentemente código, avaliador, versão, dimensão, aplicabilidade, nota inteira ou null, justificativa e trecho de evidência.
3. Congele as avaliações antes de revelar os pares. Calcule por dimensão a concordância de aplicabilidade e, nos pares com duas notas válidas, a concordância exata, o erro absoluto médio e o kappa ponderado quadrático para a escala ordinal. Informe o número de pares, ausências e falhas do juiz separadamente. Se o kappa for indefinido, registre essa limitação.
4. Aplique a mesma regra de aprovação às notas humanas. Apresente a matriz de confusão nos pares com veredito definido. Compare também humano com humano quando possível. Revise divergências depois da análise e guarde qualquer consenso posterior separado das notas originais. Valide alterações da rubrica em uma amostra reservada.

## Métricas e reprodutibilidade da Sprint 7

Execute os comandos da raiz após a [preparação da pilha experimental](ISOLATION.md). Cada lote usa um tratamento. Guarde os JSONL originais, o commit e os modelos com os respectivos digests. O estado `dirty: true` indica alterações locais que o commit sozinho não reproduz.

```bash
npm --prefix apps/mcp-experiments run benchmark -- --scenario sc-2 --repetitions 2
npm --prefix apps/mcp-experiments run benchmark -- --repetitions 3 --order-seed 20261228
npm --prefix apps/mcp-experiments run export -- results/UUID.jsonl
```

O primeiro comando repete apenas SC02. O segundo executa 90 tentativas planejadas em três blocos sequenciais de 30, com reset antes de cada cenário. Sem opções, roda um bloco em ordem original. Cada bloco embaralha uma cópia dos cenários via Fisher–Yates usando um fluxo LCG de 32 bits contínuo entre blocos. Repita a mesma semente e seleção nos tratamentos a comparar para parear as posições. Para variar a ordem entre lotes, predefina sementes diferentes e registre o desenho. O programa não troca o tratamento do servidor.

- `--order-seed` controla a permutação. Ausência produz `orderSeed: null`. A ordem planejada completa consta de `start.plan`, inclusive itens não iniciados.
- `OLLAMA_SEED` e `OLLAMA_JUDGE_SEED` controlam a geração de agente e juiz separadamente. Ambas assumem 42 por padrão. O intervalo aceito para as sementes é de 0 a 2147483647. O mesmo valor vale para todas as rodadas de um lote. Temperatura 0, contexto 16384 e thinking desativado. As repetições assim configuradas medem estabilidade sob parâmetros fixos. Não pressupõem amostras independentes nem garantem texto idêntico em máquinas diferentes.
- Use `runId` e `order` como chave da tentativa. Posições e repetições começam em 1. Para ligar um julgamento à coleta use `sourceRunId` e `order`. Julgamentos distintos têm seus próprios `runId`. O replay preserva essas posições. Para diários antigos sem posição, associe pelo ID de execução de origem e cenário quando único.
- `scenarioVersion` identifica por SHA-256 o cenário inteiro, inclusive gabarito. `datasetVersion` é o SHA-256 do estado inicial verificado. Os cabeçalhos registram versões dos avaliadores, commit, ambiente, CPU, processadores lógicos, memória, GPU por PCI se disponível, kernel, parâmetros e limites. O hardware refere-se ao computador do executor. A placa detectada não comprova aceleração. O evento de validação registra versão do Ollama e digest obtidos antes do lote em /api/version e /api/tags. Não substitua a tag do modelo durante o lote. Falha de identificação interrompe a execução e deixa evidência.

### Manifesto de referência

O evento `tools` registra `receivedOrder` com os nomes na ordem recebida. O campo `tools` contém o catálogo integral na ordem de envio ao agente, ordenado pelo nome usando comparação lexical independente do idioma do computador. Antes do primeiro reset o executor compara contagem e hashes de ordem, anotações, descrições e schemas com o [manifesto atual](src/benchmark/manifest.json). Isso controla a posição das ferramentas e detecta alterações como uma inversão de `readOnlyHint`, que mudaria o tratamento de erros. As chaves dos objetos são ordenadas para o hash, preservando arrays e o texto exato. Divergência interrompe o lote antes da inferência. O [manifesto anterior](src/benchmark/manifest-v1.json) serve para consulta histórica. A pilha também valida a identidade das APIs em cada reset. `--list-tools` continua sendo uma consulta de diagnóstico.

O manifesto vem dos decorators e schemas Zod de entrada do servidor compilado. Para conferir as quatro referências localmente, com dependências instaladas nos dois módulos, Node 26 e jq, execute:

```bash
npm --prefix apps/mcp-server run build
(
  cd apps/mcp-experiments || exit 1
  set -o pipefail
  bash scripts/manifest.sh | diff -u src/benchmark/manifest.json -
)
```

Sem diferenças, o código de saída é zero. Revise qualquer mudança de contrato antes de versionar outra referência. O gerador exige 46 ferramentas, descrições distintas, schemas, anotações e ordem iguais nos quatro tratamentos. Nunca derive a referência do catálogo observado no experimento.

### Intervalos de medição

Todos os tempos exportados são em milissegundos. Os intervalos locais usam relógio monotônico. Durações em nanossegundos do Ollama são divididas por 1.000.000. As somas usam os valores sem arredondamento.

| Campo | Definição |
| --- | --- |
| `resetMs` | Verificação e restauração dos bancos. A escrita do diário fica fora do intervalo. |
| `agentMs` | Duração do loop com inferências, chamadas MCP e processamento local. |
| `inferenceMs` | Soma das latências de cliente por tentativa, inclusive erros e timeouts. |
| `mcpMs` | Soma das chamadas realmente tentadas, inclusive falhas. Bloqueadas e não tentadas ficam sem duração. |
| `loadMs`, `promptMs`, `generationMs`, `serverMs` | Carregamento, processamento da entrada, geração e total informado pelo Ollama em cada inferência. |
| `observationMs`, `evaluationMs` | Leitura e comparação do estado final, depois avaliação determinística. |
| `totalMs` | Soma de reset, agente, observação e avaliação, sem logs, descoberta, serialização de relatórios ou gravações do diário. Não some MCP e inferências novamente. |
| `judgeMs` | Tempo de requisição e leitura da resposta do juiz, excluindo validação da rubrica e registro. |
| `measuredBatchMs` | Soma dos totais medidos das tentativas na coleta ou das latências no julgamento. Só aparece no lote concluído. Não some essa coluna repetida por linha. |

As médias usam o número de tentativas do respectivo componente. A taxa de geração usa tokens de saída divididos pelo tempo de geração em segundos. Sem denominador positivo fica nula. Tokens de entrada contam o contexto de cada rodada novamente. Um dado ausente torna nulo o total dependente dele e preserva os valores individuais conhecidos. `doneReason` registra o motivo de cada inferência ou indica ausência, erro ou timeout. `stopReason` explica o encerramento do agente. Uma resposta recebida pode ter sido truncada, ou ser inválida para o juiz, mesmo com transporte bem-sucedido.

### Arquivos exportados

Use `run export` em cada JSONL de coleta ou julgamento. A exportação funciona sem serviços e gera arquivos privados com UUID ao lado do original.

- `.json` inclui eventos completos, tabelas, `complete` e `torn` para uma última linha interrompida.
- `.trials.csv` contém tentativas, custos, término, TP, FP, FN, taxas de seleção, condições, vínculos e contagens de coordenação. `rootRunId` e `order` identificam a posição original nas [retomadas](ISOLATION.md#retomada-manual). Falhas gerais podem gerar uma linha adicional sem cenário. Separe essas linhas ao calcular denominadores.
- `.inferences.csv` detalha cada requisição do agente ou do juiz. `.calls.csv` detalha as solicitações MCP por ID e rodada. Tabelas vazias não geram CSV. Valores ausentes ficam em branco. O CSV protege textos iniciados por operadores de fórmula com apóstrofo. O JSON preserva o conteúdo original.

Mantenha no relatório as contagens de `not_started`, `incomplete`, falhas, timeouts e julgamentos inválidos. `complete` indica fechamento do diário, sem implicar aprovação das tarefas. Uma interrupção abrupta durante o chat pode deixar apenas o início da tentativa. Diários antigos preservam os agregados disponíveis e não recebem inferências reconstruídas.

## Tratamento coordinated da Sprint 8

Os quatro tratamentos são `concise`, `moderate`, `detailed` e `coordinated`. O último organiza a descrição em torno de quem responde pela operação, quais dados e vínculos ela exige e como o registro contribui para uma atividade institucional. Consulte a [matriz 3C e os limites da comparação](COORDINATION.md). A matriz é material do pesquisador e fica fora da entrada do agente.

Para comparar `detailed` e `coordinated`, mantenha o modelo e seu digest, a versão do dataset, os cenários, o relógio, os limites e as sementes constantes. A tolerância de ±10% é por descrição em caracteres normalizados. Registre os tokens efetivos e considere o possível efeito da ordem em que os lotes de tratamento foram executados.

### Ativação no ambiente experimental

Após a [preparação da pilha](ISOLATION.md), defina `DESCRIPTION_TYPE=coordinated` em `.env.benchmark` na raiz. Use o mesmo valor no cliente e no servidor. Remova eventuais sobrescritas do terminal. Com o array Bash `compose` do guia, reconstrua o MCP na primeira execução após atualizar o código.

```bash
unset DESCRIPTION_TYPE
"${compose[@]}" build mcp-server
"${compose[@]}" up -d --no-build
curl -fsS http://127.0.0.1:53000/benchmark/identity | jq -r '.descriptionType'
npm --prefix apps/mcp-experiments run benchmark -- --list-tools
```

A listagem confirma a descoberta de ferramentas. A validação dos hashes ocorre antes do primeiro reset de uma coleta. No JSONL, confira o evento `validated` e compare o tratamento e os hashes com o [manifesto](src/benchmark/manifest.json). Para alternar tratamentos usando a mesma imagem, mude a variável e reaplique `up -d --no-build`. As variáveis do servidor são lidas ao iniciar o processo.


## Sprint 9.3 — Coordenação intersetorial

A suíte padrão `core-v1` mantém os 30 cenários, prompts e gabaritos originais. A suíte complementar `coordination-v1` reutiliza SC14 e acrescenta três casos. Os resultados das duas suítes compartilham SC14. Não conte esse cenário duas vezes como observações independentes.

| Caso | Fonte e destino | Evidência por solicitação | Vínculos |
|---|---|---|---:|
| SC14 | NEABI → NAPNE | Títulos dos dois eventos planejados | 1 |
| SC31 | Biblioteca → NAPNE | Título do material em braille | 1 |
| SC32 | NAPNE → Biblioteca | Nomes das quatro tecnologias disponíveis | 1 |
| SC33 | NEABI e Assistência Estudantil → NAPNE | Título do projeto de extensão em andamento e títulos dos cinco editais abertos | 2 |

Cada consulta precisa retornar o conjunto completo da referência. A resposta precisa estar disponível em uma rodada anterior à escrita. As duas consultas de SC33 podem ocorrer em qualquer ordem ou na mesma rodada. O avaliador exige a presença literal de todos os nomes ou títulos da fonte na descrição, sem aceitar fragmentos de palavras. A ordem dos valores é livre. Uma resposta que contenha os títulos corretos por coincidência, sem ter consultado a fonte, não comprova o vínculo.

- `intersectorTransfers` mede os vínculos por fonte com evidência prévia e criação confirmada pelo MCP. Uma escrita duplicada invalida os vínculos. Sem vínculo exigido, a taxa fica nula. São cinco vínculos por repetição completa da suíte complementar.
- `coordinationOpportunities` mede a etapa de destino inteira. Em SC33, transportar corretamente só os projetos dá um acerto em dois vínculos e zero em uma etapa. Os dois vínculos compartilham uma ação. Eles não representam duas observações independentes.
- `databaseEffects` confere os valores gravados a partir da referência inicial. Uma gravação pode conter os valores e falhar na comprovação de origem. O juiz semântico continua responsável pelo sentido do texto redigido. Uma lista de nomes copiados por si só não comprova a qualidade da solicitação.
- O relatório e o replay expõem `selectionSummary.intersectorTransfers`. O CSV inclui `transferCorrect`, `transferTotal` e `transferRate`. Reporte a cobertura do plano e as interrupções. Quando o plano não terminar, discrimine os vínculos sem execução dos vínculos omitidos pelo agente.

### Protocolo comum aos tratamentos

O protocolo `protocol-v2` usa a mesma ordem de ferramentas nos quatro tratamentos. A opção `--domain-context` acrescenta uma mensagem de sistema com o relógio de referência e o [vocabulário](src/benchmark/protocol.ts) completo de formatos da biblioteca, tipos de tecnologia e categorias de pedidos do NAPNE nos dados iniciais. Os rótulos são convenções da base simulada. Esses campos continuam sendo strings livres na API. Os filtros exatos diferenciam `DIGITAL` de `PDF`. A mensagem é fixa, independe do cenário, não contém gabaritos e não seleciona ferramentas. Sem a opção, a mensagem de sistema é omitida.

Após atualizar o servidor MCP conforme o guia de ativação acima, execute na raiz com a pilha experimental isolada. Os comandos de coleta restauram os quatro bancos experimentais antes de cada posição.

```bash
npm --prefix apps/mcp-experiments run benchmark -- --suite coordination --scenario sc-33 --domain-context
npm --prefix apps/mcp-experiments run benchmark -- --suite coordination --domain-context --repetitions 3 --order-seed 20261228
```

O segundo comando planeja 12 execuções, com 15 vínculos quando todas forem observadas. Para comparar tratamentos, congele antes da coleta a suíte, a opção de contexto, o modelo, o ambiente, os parâmetros, a política de aquecimento e a ordem de exposição. Use as mesmas sementes nos quatro tratamentos e registre separadamente a ordem entre tratamentos. O executor embaralha os cenários dentro de um tratamento. A ordem dos quatro tratamentos cabe ao pesquisador.

Confira `start.suiteVersion`, `start.protocol.version`, `start.protocol.contextHash`, `start.manifestVersion` e os hashes de `validated`. A mensagem efetiva fica em `start.protocol.systemMessage` e no histórico do agente quando habilitada. A retomada herda a suíte e o contexto de origem. Não misture execuções com contextos ou manifestos diferentes no mesmo contraste. O replay reavalia diários anteriores, mas não recria a entrada que o agente teria recebido sob outro protocolo.
