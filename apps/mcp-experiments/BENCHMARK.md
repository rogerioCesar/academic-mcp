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

Execute a partir da raiz, com os arquivos de ambiente usuais do Compose e do módulo configurados. Use o mesmo terminal ou exporte a variável em cada processo. O Compose injeta a referência em `library-api` e `assistance-api`. Uma alteração da variável exige recriar os serviços com `up`. O arquivo de ambiente da raiz, sozinho, não configura o processo Node iniciado no módulo.

```bash
export EXPERIMENT_REFERENCE_TIME=2026-12-26T12:00:00Z
docker compose -p academic-mcp-dev --parallel 1 build
docker compose -p academic-mcp-dev up -d --no-build
docker compose -p academic-mcp-dev ps -a
```

Confira se a porta local 5432 está livre, o PostgreSQL está saudável e as quatro migrações terminaram com código zero. A construção inclui as imagens de migração que carregam os dados novos. As migrações não atualizam os registros existentes.

**Atenção aos dados.** Os seeds removem registros antes de recriá-los. Use apenas em bancos experimentais descartáveis e isolados. Com os serviços acima em execução, para preparar esses bancos, use na raiz do repositório o bloco abaixo. Não há remoção de volumes.

```bash
for sector in library napne neabi assistance; do
  app="$sector"
  if [ "$sector" = assistance ]; then app=student-assistance; fi
  docker compose -p academic-mcp-dev run --rm --no-deps "${sector}-migrate" \
    sh -c "npm run db:generate:$sector && npx prisma db seed --config apps/$app/prisma7.config.ts" || break
done
```

Verifique o sucesso dos quatro seeds. Use uma cópia limpa do mesmo estado inicial para cada cenário isolado. Para comparar lotes sequenciais, recomece do mesmo estado por tratamento e repetição, preserve a ordem e registre o protocolo. O executor não restaura os bancos. Por exemplo, SC08 cria um evento que pode aparecer em SC14, SC22 cria um empréstimo e SC28 altera a contagem de digitais em SC30. Repetir SC10 após sucesso causa conflito.

```bash
npm --prefix apps/mcp-experiments run dev -- --list-tools
npm --prefix apps/mcp-experiments run dev -- --scenario sc-1 --no-judge
npm --prefix apps/mcp-experiments run dev -- --scenario sc-22
```

A última execução pode gravar um empréstimo. Sem argumentos, o executor percorre a sequência inteira.

## Relógio e interpretação

- A biblioteca compara a data de devolução com o relógio de negócio e registra empréstimos e devoluções nesse instante. Datas simples equivalem a meia-noite UTC. A assistência exige OPEN, início e fim inclusivos e ausência de inscrição anterior, exceto CANCELLED. A inscrição recebe a data de negócio. O edital 1/2027 vai de 2026-12-10T08:00:00Z a 2027-02-10T23:59:59Z. A rejeição do estudante no edital 01/2026 impede nova inscrição naquele edital.
- Os filtros OPEN e PLANNED consultam status persistidos. Os dados iniciais são coerentes na referência escolhida. O relógio não recalcula status. NEABI e NAPNE não consultam a hora atual nessas operações. Datas de auditoria, geração dos arquivos e latência continuam reais. Os UUIDs dos registros iniciais são estáveis. Novos registros recebem IDs em execução.
- Sem a variável, vale o relógio real. O executor avisa quando a configuração difere da referência. O relatório separa a referência do protocolo (`benchmarkReference`), a variável local (`runnerReferenceTime`, nula se ausente) e o instante usado pelo avaliador de cada cenário (`referenceTime`). O executor não inspeciona o ambiente remoto das APIs.
- O agente recebe apenas o pedido em linguagem natural e as ferramentas do tratamento. Os gabaritos ficam no executor. O juiz recebe apenas o pedido, a referência temporal, a resposta final e os campos de texto livre produzidos pelo agente. O avaliador determinístico separa seleção, argumentos, coordenação, resultados das consultas e execução técnica. Um resultado vazio com filtro incorreto não valida SC01. Uma busca sem estoque não autoriza empréstimo. Um retorno ausente ou ilegível não prova indisponibilidade. SC02, SC10 e SC22 exigem que o agente observe o resultado antes de agir.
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

`coordination` resume ordem, dados e condições por compatibilidade. Uma tentativa recuperada preserva a falha técnica anterior. A consulta posterior pode satisfazer a tarefa. Uma escrita precisa devolver um registro com UUID e dados correspondentes aos argumentos. Dois empréstimos bem-sucedidos para um único pedido impedem a confirmação. O retorno MCP é evidência observável, sem leitura independente da persistência no PostgreSQL.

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
- `semanticFields` permite redação própria. O avaliador exige presença e tamanho mínimo. O juiz avalia apenas linguagem. O formato anterior do juiz foi substituído por `llmEvaluation.language` e `llmEvaluation.passed` representa somente o critério linguístico.
- `evaluation.activityCompleted` combina confirmação operacional, resposta final e nota linguística de pelo menos 3 em 4. Sem nota ou com escrita incerta, fica nulo. Com `--no-judge`, consulte `deterministicEvaluation.taskCompletion` para a conclusão operacional. O fim normal do loop continua em `execution.loopCompleted`.
