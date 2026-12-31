# Sprint 9.5 — Métricas e proposta de congelamento

A especificação analítica `supplementary-v1` complementa o [benchmark](BENCHMARK.md). A configuração da coleta abaixo continua sujeita à aprovação do pesquisador. Este documento não cria tag nem altera a configuração do agente.

## Unidade e despacho

A unidade de registro é uma execução identificada por `runId` e `order`. As solicitações seguem a ordem do rastro, inclusive dentro de uma rodada. R representa solicitações do modelo, D chamadas despachadas pelo cliente MCP, B bloqueios locais, N solicitações sem tentativa, S sucessos técnicos e F falhas após despacho. Despacho não comprova recepção pelo servidor nem persistência.

O código confronta os seis contadores com os estados individuais e verifica R = D + B + N e D = S + F. `countersConsistent` é falso quando há divergência e nulo quando faltam contadores. Em ambos os casos as taxas ficam nulas e os blocos dependentes ficam indisponíveis. O JSONL conserva a evidência original.

| Taxa | Numerador | Denominador |
| --- | --- | --- |
| blockedRequestRate | B | R |
| dispatchedRequestRate | D | R |
| successfulRequestRate | S | R |
| attemptedExecutionSuccessRate | S | D |

Toda taxa com denominador zero recebe `null`. Em rastro completo, uma contagem observada igual a zero permanece zero. `toolExecution` continua conferindo sucessos técnicos por tentativa com as evidências do avaliador histórico. Seleção mede o conjunto de nomes, argumentos medem a forma e os valores solicitados, e execução mede despacho e retorno. Conclusão estrutural e efeitos persistidos exigem verificações próprias. O juiz independente avalia somente aspectos semânticos.

## Rejeições por execução

Somente `blocked` com `invalid_arguments` e sem escrita incerta compõe V, a contagem de falhas de validação local. O cliente valida localmente as escritas. Esse indicador não detecta toda divergência em relação ao gabarito. Erros remotos, transporte, falhas de schema, ferramentas desconhecidas, limites e `not_attempted` permanecem distinguíveis pelo estado e motivo gravados. Uma escrita incerta mantém sua marca e não é repetida pela análise.

A chave é o hash canônico de [nome, argumentos] calculado por `catalog.hash`. Ordenam-se recursivamente propriedades de objetos. Arrays, tipos e valores são preservados. Não se aplicam defaults, equivalências textuais ou correções.

| Indicador | Contagem por execução |
| --- | --- |
| invalidArgumentRequests | V |
| distinctInvalidCombinations | U, cardinalidade do conjunto de chaves dessas rejeições |
| repeatedInvalidRequests | V − U, uma ocorrência por reutilização após a primeira rejeição |
| consecutiveInvalidRepeats | Pares adjacentes da sequência completa com duas rejeições da mesma chave. Qualquer outra solicitação quebra a sequência |

Esses números são contagens absolutas. A dimensão histórica `repetitions` continua verificando redundância após sucesso por solicitação. Um ciclo de rejeições pode coexistir com 100% nessa dimensão.

## Episódios de recuperação

1. Sob `recover`, uma rejeição por argumentos inválidos ou ferramenta desconhecida, ou uma falha despachada por `mcp_error` ou `transport_error` sem escrita incerta, abre episódio se houver feedback no histórico e uma inferência posterior registrada. Sem nova inferência, inclusive no limite de rodadas, a falha continua registrada mas não cria episódio. `fail-fast` não abre episódios.
2. Uma solicitação posterior da mesma ferramenta continua o episódio quando há um único candidato executável ou rejeitado na rodada e argumentos canônicos iguais. Para corrigir argumentos, admite-se também mudança exclusivamente no primeiro campo de nível superior explicitado pela validação, desde que não seja identificador e que os demais campos iguais incluam uma chave estável (`id`, `target`, sufixo `Id` ou `_id`, string não vazia ou número). Um valor genérico como uma flag isolada é insuficiente. Campos aninhados, múltiplas mudanças ou troca de alvo sem prova não estabelecem correção. A associação usa apenas o rastro.
3. Falhas vinculadas prolongam o episódio. Sucesso técnico vinculado encerra como `recovered`. Outra ferramenta pode abrir episódio próprio. Uma ferramenta diferente bem-sucedida não fecha o episódio anterior. Pedidos não tentados e bloqueios terminais de orçamento não são novas tentativas de correção.
4. Candidatos concorrentes da mesma ferramenta, vínculo inconclusivo, ferramenta desconhecida ou escrita posterior de desfecho incerto deixam o episódio `indeterminate`. Uma nova falha elegível não vinculada pode iniciar outro episódio. Na resposta final ou limite de rodadas/chamadas, um episódio ainda aberto é `unrecovered`. Interrupções como timeout deixam episódios pendentes indeterminados. Rastro insuficiente para reconstruir rodadas, mensagens ou tentativas produz bloco de recuperação nulo.
5. Cada episódio registra identificador de origem, ferramenta, rodada, solicitações vinculadas, correção local e desfecho. A chave observável é uma aproximação da intenção. Duas tarefas podem ter argumentos iguais. Uma mudança legítima de ferramenta ou de vários campos pode tornar a associação inconclusiva. A regra depende do formato observado do erro e não avalia o raciocínio interno do modelo.

| Indicador | Unidade e cálculo |
| --- | --- |
| episodesStarted | Episódios iniciados E = A + B + I |
| episodesRecovered | A, episódios com sucesso técnico associado |
| episodesUnrecovered | B, episódios terminados sem recuperação demonstrada em execução encerrada normalmente ou por orçamento |
| episodesIndeterminate | I, episódios sem desfecho identificável |
| recoveryRate | A / (A + B) |
| recoveryCoverage | (A + B) / E |
| argumentCorrections | Episódios iniciados por argumentos inválidos com argumentos alterados e despacho vinculado comprovado, mesmo diante de erro remoto |
| recoveryRequests | Número de IDs distintos das solicitações posteriores vinculadas |
| recoveryInferences | Número de rodadas distintas que contêm essas solicitações |
| recoveryInputTokens e recoveryOutputTokens | Soma de cada contador nas inferências dessas rodadas |
| recoveryInferenceLatencyMs | Soma das latências dessas inferências, em ms |
| recoveryToolLatencyMs | Soma das durações das chamadas vinculadas efetivamente despachadas, em ms |

A primeira falha não é custo da própria recuperação. A união de rodadas evita duplicar uma inferência entre episódios. `sharedRounds` identifica rodadas associadas com várias solicitações. A latência e os tokens podem incluir outras finalidades da mesma inferência. Não há atribuição do custo integral a cada ferramenta ou divisão presumida. Rodadas sem tentativa vinculada ficam fora, inclusive respostas finais isoladas. Esses custos associados não estimam o efeito causal de retirar a recuperação. Não os some novamente à latência do agente.

Se I > 0, os totais de solicitações, inferências e custos de recuperação ficam nulos para evitar apresentar uma parcela identificável como total. Mantêm-se os vínculos conhecidos. Se faltar uma medida individual, sua soma fica nula. Sem episódios em rastro completo, os custos são zero e ambas as taxas ficam nulas.

## Coordenação e análise

`orderDependencies` e `dataDependencies` verificam vínculos por solicitação. `conditionalOperations` verifica decisões por condição. `coordination` mantém o resumo de conformidade desses processos. Não garante a efetivação da operação. O indicador principal de efetivação operacional é **coordinationOpportunities**, etapas confirmadas ou abstenções comprovadas sobre etapas obrigatórias com dependência ou condição. `intersectorTransfers` mede fontes transferidas corretamente sobre vínculos intersetoriais exigidos. Nove usos do mesmo UUID no SC02 formam uma oportunidade institucional. Duas fontes de uma mesma escrita no SC33 são vínculos correlacionados.

A operacionalização do Modelo 3C observa comunicação de dados, coordenação de operações e contribuição ao objetivo compartilhado no domínio simulado. Não permite inferir intenção, colaboração humana ou desempenho organizacional geral. Use também conclusão, persistência e julgamento semântico, separados.

Para cada tratamento, faça a média das taxas aplicáveis nas repetições de cada cenário e depois a média entre cenários com peso uniforme (macro principal). Compare cenários pareados, informe pares disponíveis, ausências e cobertura por condição. A média por execução dá peso adicional a cenários com mais registros. Para micro, some numeradores e denominadores válidos antes da divisão. Não some taxas. Para contagens e custos, informe totais observados, número de execuções válidas e dispersão por cenário. Não impute ausências. Registre falhas, bloqueios, posições não iniciadas, timeouts e desfechos incertos separadamente. Custos observados de falhas integram os totais. Não considere um timeout como tempo até sucesso.

## Proposta sujeita à aprovação do pesquisador

- Quatro tratamentos `concise`, `moderate`, `detailed` e `coordinated`. Contraste principal pareado entre `detailed` e `coordinated`. Os demais contrastes também variam informação funcional e extensão.
- Modelo `qwen3.5:4b`, digest `d8b0f5e9760cd1682034f292d7ef72ec46f432149be0df7574bf2d6e92e38c04`, Ollama 0.40.16, temperatura 0, seed do modelo 42, contexto 16384, thinking desligado. `protocol-v2` com contexto de domínio, referência 2026-12-26T12:00:00Z, política `recover`, 10 rodadas, 100 solicitações e limites total e de transporte de 1800000 ms.
- Cenário como unidade de comparação. Três repetições para estabilidade funcional e variabilidade temporal. Não presumir independência comportamental. Execução sequencial em blocos por repetição, mesma ordem de cenários nos tratamentos de cada bloco, alternar a ordem dos tratamentos. Registrar antes da coleta a seed de ordenação, a sequência de tratamentos, o aquecimento, a residência do modelo e o hardware. Três blocos não balanceiam perfeitamente quatro posições.
- Suíte principal com 360 posições e complementar com 48. SC14 aparece nas duas. Manter identificadores de suíte e evitar tratar a sobreposição como nova unidade independente.
- Restaurar e verificar a base a cada execução. Preservar todas as falhas e timeouts. Executar julgamento semântico posterior e independente com rubrica fixa e comparação humana conforme BENCHMARK.md. Registrar previamente modelo e digest do juiz.

## Preservação e reprodução

O piloto original é `v1.0-experimental` no commit `46e91187df08170c255d362a3a431f7cd8c3c188`. Preserve JSONL e hashes em arquivo privado. A versão complementar é independente de `structural-v4`, `effects-v4` e `semantic-v2`. O relatório novo de coleta traz `evaluation.supplementaryMetrics`. A partir da raiz, com DIARIO definido como caminho absoluto do JSONL do agente, execute offline os comandos abaixo.

```bash
npm --prefix apps/mcp-experiments run replay -- "$DIARIO"
npm --prefix apps/mcp-experiments run export -- "$DIARIO"
```

O replay verifica o diário, registra `sourceDigest`, `sourceEvaluatorVersions`, `replayRevision` e versões do recálculo. Consulte `results[].supplementaryMetrics`. A exportação confere a cadeia, mantém os eventos originais e as avaliações históricas na tabela de execuções e deriva apenas os indicadores complementares do evento agent. Ambos marcam `supplementarySource=recalculated` e `supplementaryVersion`. Valores nulos ficam vazios no CSV. Os indicadores de disponibilidade da exportação distinguem blocos sem evidência. Os comandos geram derivados privados separados e dispensam inferência, restauração ou acesso ao banco.
