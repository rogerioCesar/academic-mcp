# Benchmark experimental da Sprint 2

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
| `exactMatch` | Verdadeiro se há requisitos obrigatórios e não há omissões, extras ou condições sem evidência. Falso se há FN ou FP. Nos demais casos, nulo. |

Denominador zero produz `null`. Se o agente não chama nada e há dois requisitos, a precisão é nula, recall e F1 são zero e Exact Match é falso. Se ele pede uma das duas, uma opcional e uma ferramenta inesperada, TP, FP e FN valem 1 cada. As três razões são 0,5.

O campo `selectionSummary` agrega apenas cenários com Exact Match definido. `micro` soma TP, FP e FN antes de aplicar as fórmulas. `exactMatch` divide o número de correspondências exatas pelo número de cenários aplicáveis. Consulte `scenarios` e `applicable` para identificar exclusões. Casos sem evidência de uma condição ficam em `unresolved` e falham em `conditionalOperations`.

### Demais denominadores

Cada dimensão quantitativa registra `correct`, `total`, `rate`, `passed` e `issues`. A taxa é `correct / total`. Sem observações, taxa e aprovação são nulas. Havendo observações, a aprovação exige zero violações.

| Dimensão | Unidade no denominador |
|---|---|
| `argumentAccuracy` | Cada solicitação com regra aplicável, incluindo as repetições. Solicitações desconhecidas ou proibidas são avaliadas na seleção. |
| `toolExecution` | Cada tentativa MCP registrada, inclusive de ferramenta inesperada. Bloqueios e pedidos sem tentativa ficam fora. |
| `repetitions` | Cada solicitação. Há violação quando o mesmo nome e os mesmos argumentos reaparecem após sucesso. A chave ignora a ordem dos campos dos argumentos planos. Uma nova tentativa após falha não é redundante. |
| `orderDependencies` | Cada vínculo temporal exigido por ação solicitada. A resposta precisa preceder a rodada da ação. |
| `dataDependencies` | Cada vínculo de dados aplicável. O UUID precisa vir da consulta correta, com argumentos e resultado válidos. SC14 exige os títulos dos eventos na descrição. |
| `conditionalOperations` | Cada condição declarada. A ação deve ser solicitada se ativa e omitida se inativa. Uma condição indeterminada não autoriza a operação. |
| `queryResults` | Cada consulta obrigatória ou opcional usada. Exige retorno compatível com os filtros. Apenas uma regra com `expectedEmpty` aceita uma lista vazia. |
| `taskCompletion` | Cada requisito obrigatório do caminho, incluindo a abstenção correta diante de uma condição inativa. Exige pelo menos uma execução confirmada por requisito ativo. |

`coordination` resume ordem, dados e condições por compatibilidade. Uma tentativa recuperada preserva a falha técnica anterior. A consulta posterior pode satisfazer a tarefa. Uma escrita precisa devolver um registro com UUID e dados correspondentes aos argumentos. Dois empréstimos bem-sucedidos para um único pedido impedem a confirmação. O avaliador estrutural considera a resposta MCP. A dimensão separada `databaseEffects` compara a persistência no PostgreSQL e também é necessária para a conclusão efetiva nas execuções isoladas.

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

### Rubrica semantic-v1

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
