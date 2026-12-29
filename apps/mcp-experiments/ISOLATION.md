# Execuções isoladas e reavaliação

Use Bash na raiz do repositório, Node 26 e Docker Compose com suporte a `!override` e `!reset`. O executor **substitui todos os registros das dez tabelas de domínio antes de cada cenário**. Reserve a pilha exclusivamente para dados sintéticos. Não use os seeds Prisma individuais, que fazem exclusões via `DATABASE_URL` sem as verificações do executor.

## Preparação local

Instale as dependências e gere os tipos e enums usados pelos dados iniciais. A geração não migra nem povoa os bancos.

```bash
(
  set -e
  npm --prefix apps/academic-platform ci
  npm --prefix apps/mcp-experiments ci
  for api in library napne neabi assistance; do
    npm --prefix apps/academic-platform run "db:generate:$api"
  done
)
```

Uma única vez, gere duas senhas locais independentes. O bloco falha se os arquivos já existirem. Guarde ambos fora do Git. O processo Node carrega somente `.env.benchmark` e as opções complementares de `apps/mcp-experiments/.env`. Variáveis exportadas no terminal têm precedência. Use um terminal sem sobrescritas.

```bash
(
  set -eC
  umask 077
  admin=$(openssl rand -hex 32)
  runner=$(openssl rand -hex 32)
  printf 'POSTGRES_USER=benchmark_owner\nPOSTGRES_PASSWORD=%s\n' "$admin" > .env.benchmark.admin
  cat > .env.benchmark <<ENV
BENCHMARK_DB_PASSWORD=$runner
MCP_SERVER_URL=http://127.0.0.1:53000/mcp
EXPERIMENT_REFERENCE_TIME=2026-12-26T12:00:00Z
DESCRIPTION_TYPE=concise
OLLAMA_HOST=http://127.0.0.1:11434
OLLAMA_MODEL=qwen3.5:4b
ENV
)
git check-ignore .env.benchmark .env.benchmark.admin
```

## Operações administrativas manuais

Execute com uma conta autorizada no Docker. Recrie o array `compose` em cada terminal. Não use o nome do projeto de desenvolvimento. O Compose mescla os dois arquivos, mantém a rede interna e publica apenas PostgreSQL em 127.0.0.1 na porta 55432 e MCP na porta 53000. O script de inicialização fica somente para leitura com rótulo SELinux privado. Evite imprimir a configuração completa, que contém senhas.

```bash
compose=(docker compose --env-file .env.benchmark.admin --env-file .env.benchmark
  -p academic-mcp-benchmark -f docker-compose.yml -f compose.benchmark.yml)
"${compose[@]}" config --quiet
"${compose[@]}" --parallel 1 build
"${compose[@]}" up -d --no-build
"${compose[@]}" ps -a
curl -fsS http://127.0.0.1:53000/benchmark/identity
```

Confira PostgreSQL saudável, quatro migrações com saída 0 e quatro APIs acessíveis pelo MCP. O script `scripts/init-benchmark.sh` roda somente na primeira inicialização do volume `academic-mcp-benchmark_benchmark_data`. Cria o papel sem privilégios administrativos `academic_experiment`, quatro bancos com sufixo `_experiment` e um marcador comum aleatório. Mudar a senha no arquivo não muda o volume existente. Em caso de divergência, pare e confira o projeto, as credenciais originais e as migrações. Nunca marque um banco de desenvolvimento como experimental.

## Verificação e execução

```bash
bash scripts/seed.sh
npm --prefix apps/mcp-experiments run benchmark -- --list-tools
# A partir daqui o Ollama local precisa ter o modelo configurado.
ollama list
npm --prefix apps/mcp-experiments run benchmark -- --scenario sc-2 --no-judge
npm --prefix apps/mcp-experiments run benchmark -- --scenario sc-1 --no-judge
# Lote completo. Execute o juiz separadamente após a coleta.
npm --prefix apps/mcp-experiments run benchmark
```

O script chama `--reset-only`. Ele dispensa o modelo e exige a pilha experimental ativa. Compare os valores `digest` de `reset_verified` nos diários. Devem coincidir para os mesmos dados. Em SC02, se o agente fizer o empréstimo correto, espere uma inclusão e uma baixa de uma unidade. SC01 deve começar sem esse empréstimo e terminar sem alterações. A coleta mantém o veredito semântico nulo. Para avaliar o diário, siga o [protocolo do juiz](BENCHMARK.md#julgamento-independente). Ao trocar `DESCRIPTION_TYPE`, reaplique o comando `up` e confirme a identidade. Ao terminar, use `"${compose[@]}" stop` para preservar o volume.

O executor confere endereço, papel, nomes, marcador, tratamento e referência UTC das APIs e mantém bloqueios consultivos contra outro executor. Cada banco tem sua própria transação. Uma falha tardia pode deixar setores já restaurados. O lote para e a próxima execução repete a restauração completa. Após escrita incerta, aguarde o término das requisições e verifique a pilha antes de reiniciar. Não há retentativa automática. Os bloqueios não impedem escritas externas.

As funções dos seeds fornecem UUIDs estáveis. Datas iniciais de auditoria são normalizadas, as datas de negócio seguem a referência e a ordenação usa o ID para desempatar. Novos UUIDs e datas técnicas de gravação podem variar. O executor compara todas as linhas antes e depois, valida as inclusões esperadas com argumentos, retornos MCP, condições, estoque e datas. Registra também escritas inesperadas confirmadas pelo MCP. As diferenças representam o efeito líquido nas dez tabelas. Alterações externas transitórias revertidas entre leituras podem escapar.

## Retomada manual

Use apenas após o encerramento com `failure` de uma coleta que já iniciou uma posição e ainda tem posições pendentes. Se uma escrita ficou incerta, aguarde o fim das requisições e confira a pilha e o estado persistido antes de autorizar outra restauração. O comando abaixo volta a executar o agente e substitui os dados dos quatro bancos experimentais. Na raiz do projeto, troque UUID pelo identificador do diário que falhou.

```bash
npm --prefix apps/mcp-experiments run benchmark -- --resume results/UUID.jsonl
```

- Use a opção sozinha. O executor reconstrói o plano pela semente, confere os cenários e retoma somente as posições sem `reset_started`. Se a segunda de três repetições falhou, só a terceira será executada. A segunda permanece registrada como falha, mesmo que tenha parado durante a restauração.
- O executor compara configuração, commit, indicador de alterações locais, hardware, modelo, digest, versão do Ollama, catálogo e avaliadores. Use uma revisão limpa para coleta científica. Dois diretórios modificados podem compartilhar o mesmo indicador `dirty`. Cada posição recebe um novo reset e, havendo digest anterior, ele precisa coincidir antes da inferência.
- O original permanece intacto. O novo diário registra `resumedFrom` com UUID anterior, UUID raiz, SHA-256 do diário anterior e versão de dados quando disponível. Uma reserva exclusiva `results/UUID.resume` identifica o novo diário e impede retomar duas vezes o mesmo pai nesse diretório. Preserve o marcador e os diários juntos. Se houver nova falha, use o último diário elegível.
- Diários misturados, truncados, sem plano compatível, já concluídos ou sem posições pendentes são recusados. Se o processo cair antes de registrar a primeira posição da retomada, preserve a reserva e investigue manualmente. Não há retomada automática.
- Analise os arquivos em conjunto por `rootRunId` e `order`. Para cada posição, substitua apenas o marcador `not_started` do pai pelo registro do filho. Conserve todas as falhas. Os resumos de cada arquivo abrangem somente seu próprio plano.

## Diário e replay sem serviços

Cada execução cria um UUID e um JSONL privado em `apps/mcp-experiments/results/`. Cada linha completa é sincronizada em disco. O cabeçalho registra configuração e ferramentas. O evento `reset_verified` contém o estado inicial e seu SHA-256. `resetMs` inclui validação e restauração e fica fora da latência de inferência. O evento `agent` grava cenário, gabarito e retorno bruto antes da comparação e do juiz. O agente recebe o prompt, as ferramentas e, se escolhido, o contexto comum de domínio. O gabarito permanece no executor. `observed` guarda as diferenças e `result` a avaliação. O JSON consolidado é produzido ao fim do lote. Preserve os diários em armazenamento privado, pois contêm dados, perguntas e respostas.

Substitua o nome abaixo pelo UUID exibido em `[JOURNAL]`. O caminho é relativo ao módulo.

```bash
npm --prefix apps/mcp-experiments run replay -- results/UUID.jsonl
```

O replay aplica o avaliador determinístico atual aos gabaritos gravados, sem banco, MCP ou modelo. Cria outro arquivo e preserva os diários originais de coleta e julgamento. Uma última linha incompleta é ignorada. Sem observação após o agente, `databaseEffects` fica nulo. Uma interrupção durante a própria conversa pode perder a conversa em andamento, mas preserva os registros anteriores. Um diário só de reset não contém atividade para reavaliar.

### Integridade do replay na Sprint 9.4

O primeiro evento dos novos diários registra `integrityVersion: chain-v1`. O campo `checksum` de cada linha é o SHA-256 do checksum anterior em hexadecimal (vazio na primeira linha) concatenado com a serialização JSON do evento antes de incluir o próprio checksum. A exportação também confere essa cadeia. Isso detecta edições acidentais, lacunas internas e reordenações. A cadeia não autentica a autoria e não detecta sozinha a remoção de todo o final do arquivo. Arquive uma cópia privada do diário e seu SHA-256 separadamente.

Antes de pontuar, replay e juiz conferem a execução, o relógio, os hashes disponíveis do catálogo, a sequência do plano, o cenário gravado (incluindo prompt e gabarito), a repetição, o estado inicial e sua versão. Uma inconsistência interrompe a leitura. A retomada compartilha essa validação e também reconstrói o plano com o código atual. Um diário histórico pode ser reavaliado sem satisfazer as exigências para retomar.

O arquivo da CLI `replay-v2` inclui o hash do texto de origem em `sourceDigest`, as versões dos avaliadores e a revisão do código em `replayRevision` (nula com aviso se Git estiver indisponível). Leia as três propriedades de `integrity` em conjunto.

- `status: verified` indica cadeia e plano verificados para os registros presentes. `partial` indica evidências limitadas nos arquivos anteriores, sem inventar hashes que faltam.
- `torn: true` indica uma última linha sem quebra final. O replay considera só os eventos confirmados anteriores. O hash da origem inclui o trecho incompleto.
- `complete: true` exige o evento final `complete` sem linha interrompida. Não implica sucesso do agente nem aprovação semântica.

Consulte o [guia de execução e testes ponta a ponta](../../GUIA-EXPERIMENTOS.md). Os diários de integração usam respostas roteirizadas e devem ficar separados da amostra científica.
