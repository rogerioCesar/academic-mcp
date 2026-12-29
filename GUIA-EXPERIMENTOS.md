# Academic MCP no Fedora e no Windows

Este guia usa a branch `research/experimental-validation-rogerio` do fork [rogerioCesar/academic-mcp](https://github.com/rogerioCesar/academic-mcp). Comece pela seção do seu computador. Os dois caminhos se encontram na seção 3. Os comandos Linux usam Bash. Execute cada bloco na ordem e pare se aparecer um erro.

**Dados** — os testes em memória dispensam Docker e modelos. A coleta, o seed e o teste opcional com PostgreSQL substituem todos os dados de dez tabelas dos quatro bancos experimentais. Use somente a pilha isolada com dados sintéticos. Não copie senhas, volumes, `node_modules` ou diários privados para o Git.

## 1. Fedora 45 no notebook atual

### Conferir a cópia e publicar a Sprint 9.4

O fork é sua cópia do repositório no GitHub. Neste notebook `origin` aponta para o projeto de Carlos e `meu-fork` aponta para o seu. Um commit existe primeiro no seu disco. A segunda máquina só o recebe depois do push ao fork. Consulte o [guia de forks do GitHub](https://docs.github.com/en/pull-requests/how-tos/work-with-forks/fork-a-repo).

```bash
cd ~/projetos/academic-mcp
git status -sb
git remote -v
git branch --show-current
git log -1 --oneline
```

Antes de publicar, faça os testes da seção 3. Se a Sprint 9.4 ainda estiver sem commit, confira se está na branch acima. Revise os arquivos e execute manualmente uma única vez. Se houver alterações alheias à sprint no índice, pare para revisá-las.

```bash
git add README.md GUIA-EXPERIMENTOS.md apps/academic-platform/test/library-harness.ts apps/academic-platform/test/library.e2e-spec.ts
git add apps/mcp-server/package.json apps/mcp-server/test/catalog.e2e-spec.ts apps/mcp-server/test/loopback.mjs
git add apps/mcp-experiments/{package.json,BENCHMARK.md,ISOLATION.md,scripts/e2e.mjs}
git add apps/mcp-experiments/src/{benchmark/{integrity,journal,provenance,resume},evaluators/llm-evaluator,export,judge,replay,types/evaluation}.ts
git add apps/mcp-experiments/test/{integrity,judge,metrics}.spec.ts
git diff --cached --stat
git diff --cached --check
git diff --cached
```

Se o conteúdo estiver correto, publique com os comandos abaixo. Anote o código completo do commit para conferir no Windows.

```bash
git commit -m 'fix(experiments): verify journal integrity and semantic evidence with end-to-end coverage'
git push -u meu-fork research/experimental-validation-rogerio
git rev-parse HEAD
```

Se a rede ou o GitHub recusarem o envio, o commit continua local. Confira o nome do fork, sua conta e o acesso de escrita. Não coloque tokens no URL. Se já publicou a sprint, pule esse bloco.

### Verificar o ambiente

```bash
node -v
npm -v
git --version
docker compose version
getenforce
command -v curl jq openssl
```

Use Node 26 e Compose recente com suporte a [mesclagem de arquivos e substituição de valores](https://docs.docker.com/reference/compose-file/merge/). Mantenha o SELinux em `Enforcing`. As montagens dos scripts já usam `ro,Z`. Se faltar alguma ferramenta auxiliar, instale manualmente com `sudo dnf install git curl jq openssl`. Seu notebook já usa Docker Engine. Para verificar instalações novas, consulte [Docker no Fedora](https://docs.docker.com/engine/install/fedora/). Se o serviço estiver parado, use `sudo systemctl start docker`. Use a seção 3 agora.

## 2. Windows 11 em outra máquina

Usei como referência o Ubuntu no WSL 2 com Docker Desktop e contêineres Linux. O Node, o Git, o Ollama e o repositório ficarão dentro do Ubuntu. Assim os scripts Bash, os caminhos e o acesso local aos serviços são os mesmos nos dois computadores.

### PowerShell como administrador

Siga a [instalação do WSL pela Microsoft](https://learn.microsoft.com/en-us/windows/wsl/install). Para uma máquina sem WSL, execute:

```powershell
wsl --install -d Ubuntu
```

Reinicie se solicitado. Abra Ubuntu, crie seu usuário Linux e sua senha. Se já possui Ubuntu, mantenha a distribuição existente. No PowerShell, atualize e confira a versão.

```powershell
wsl --update
wsl --list --verbose
```

A coluna VERSION do Ubuntu deve mostrar 2. Se mostrar 1, use `wsl --set-version Ubuntu 2` com o nome exato da sua distribuição.

Instale [Docker Desktop para Windows](https://docs.docker.com/desktop/setup/install/windows-install/). Em **Settings → General**, use o mecanismo WSL 2. Em **Settings → Resources → WSL Integration**, habilite o Ubuntu e aplique as mudanças. Mantenha o Docker Desktop aberto. Use uma única instalação Docker. Confira a [integração oficial com WSL](https://docs.docker.com/desktop/features/wsl/).

### Terminal Ubuntu no WSL

Daqui em diante, use o terminal Ubuntu. Os comandos com `sudo` neste terminal pedem a senha Linux que você criou.

```bash
sudo apt update
sudo apt install -y git curl jq openssl ca-certificates build-essential zstd less
docker version
docker compose version
```

O primeiro comando Docker deve mostrar cliente e servidor. Se houver falha, confira o Docker Desktop e a integração com a distribuição. Não instale um segundo daemon no Ubuntu.

Para instalar [Node.js 26](https://nodejs.org/en/download) dentro do Ubuntu, uma opção é o [nvm](https://github.com/nvm-sh/nvm). Caso já tenha a versão correta, pule a instalação. Para reproduzir o notebook, use a versão indicada por `node -v` no Fedora.

```bash
curl -fsSL https://raw.githubusercontent.com/nvm-sh/nvm/v0.42.0/install.sh -o /tmp/install-nvm.sh
less /tmp/install-nvm.sh
bash /tmp/install-nvm.sh
source ~/.bashrc
nvm install 26.12.1
nvm use 26.12.1
node -v
npm -v
```

Use `q` para sair de `less`. Execute instaladores baixados apenas depois de conferir sua origem e conteúdo. Se usar VS Code, instale a extensão WSL e abra o diretório do projeto com `code .` dentro do Ubuntu.

### Clonar o fork e escolher a branch

Guarde o projeto no disco Linux em `~/projetos`. O parâmetro `core.autocrlf=false` evita converter os scripts para finais de linha Windows.

```bash
mkdir -p ~/projetos
cd ~/projetos
git clone -c core.autocrlf=false --branch research/experimental-validation-rogerio https://github.com/rogerioCesar/academic-mcp.git
cd academic-mcp
git remote add upstream https://github.com/carlosdrt1/academic-mcp.git
git remote -v
git status -sb
git rev-parse HEAD
git ls-files --eol scripts/init-benchmark.sh
```

Compare o código do commit com o do Fedora. O script deve mostrar `w/lf`. Se o fork for privado, autentique-se no GitHub com uma conta autorizada. Nesta cópia, `origin` é o seu fork e `upstream` é o repositório de Carlos. Se já clonou, não clone novamente. Confira a branch e o remoto antes de atualizar.

```bash
cd ~/projetos/academic-mcp
git status -sb
git fetch origin
git switch research/experimental-validation-rogerio
git pull --ff-only origin research/experimental-validation-rogerio
git rev-parse HEAD
```

Se houver trabalho local ou divergência entre branches, revise antes de prosseguir. Para publicar novos commits feitos no Windows, use `git push origin research/experimental-validation-rogerio`. No Fedora atual, o remoto equivalente se chama `meu-fork`.

## 3. Dependências, compilação e testes sem bancos

Os próximos blocos são iguais no Fedora e no Ubuntu do WSL. Execute a partir da raiz. A raiz não possui `package.json`. O parâmetro `--prefix` indica ao npm o módulo correto. `npm ci` reinstala as dependências locais de cada módulo conforme seu lockfile. Na primeira instalação ou após mudanças nos lockfiles, execute:

```bash
cd ~/projetos/academic-mcp
(
  set -e
  npm --prefix apps/academic-platform ci
  npm --prefix apps/mcp-server ci
  npm --prefix apps/mcp-experiments ci
  for api in library napne neabi assistance; do
    npm --prefix apps/academic-platform run "db:generate:$api"
  done
)
```

A geração do Prisma prepara os clientes locais para os testes. Não executa migrações nem popula tabelas. Execute as suítes uma de cada vez.

```bash
(
  set -e
  npm --prefix apps/mcp-experiments test
  npm --prefix apps/academic-platform test -- --maxWorkers=1
  npm --prefix apps/mcp-server test
  npm --prefix apps/academic-platform run test:e2e -- --maxWorkers=1
  npm --prefix apps/mcp-server run test:e2e
)
```

O último comando também compila o servidor e o executor. Os cinco testes de integração abrem portas temporárias em `127.0.0.1`, usam a API real de biblioteca com armazenamento em memória e simulam o Ollama. O teste MCP repete o fluxo nos quatro tratamentos. Se quiser apenas estudar o código e rodar testes, pode parar aqui.

## 4. Configuração da pilha experimental

### Credenciais locais

No Fedora, reutilize seus arquivos se já estão configurados. No Windows, gere novos arquivos dentro do Ubuntu. Cada instalação tem seu volume e suas senhas. Se existir apenas um dos arquivos ou se o volume já existir e você perdeu as senhas, interrompa e recupere a configuração original. Não sobrescreva arquivos nem apague volumes.

```bash
cd ~/projetos/academic-mcp
(
  set -eC
  umask 077
  if [[ -e .env.benchmark || -e .env.benchmark.admin ]]; then
    echo 'Configuração já existe. Nenhum arquivo foi alterado.'
    exit 0
  fi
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

O último comando deve listar os dois nomes. A conta administrativa é usada pelo Compose. O cliente experimental usa a conta limitada `academic_experiment`. Use um terminal sem sobrescritas dessas variáveis. A pilha experimental dispensa o `.env` da raiz usado em desenvolvimento.

### Docker e inicialização

Em cada novo terminal, volte à raiz e recrie o array Bash. **Escolha uma única linha** para a variável `motor`. No Fedora, se seu Docker exige privilégios, a linha abaixo é para execução manual por você.

```bash
motor=(sudo docker)
```

No Ubuntu do WSL ou em uma conta já autorizada no Docker:

```bash
motor=(docker)
```

Agora execute o mesmo bloco em ambos. O projeto é `academic-mcp-benchmark`. O banco usa a porta 55432 e o MCP usa 53000. Não é necessário liberar a porta 5432 da máquina.

```bash
cd ~/projetos/academic-mcp
compose=("${motor[@]}" compose --env-file .env.benchmark.admin --env-file .env.benchmark
  -p academic-mcp-benchmark -f docker-compose.yml -f compose.benchmark.yml)
"${compose[@]}" config --quiet
"${compose[@]}" --parallel 1 build
"${compose[@]}" up -d --no-build
"${compose[@]}" ps -a
curl -fsS --retry 10 --retry-connrefused --retry-delay 3 http://127.0.0.1:53000/benchmark/identity |
  jq '{descriptionType, bancos: [.databases[] | {database,role,referenceTime}]}'
```

A primeira construção pode demorar. Mantenha o modelo descarregado durante o build. Espere o PostgreSQL saudável e quatro serviços de migração com saída 0. Confira os quatro bancos e a referência UTC.

```bash
"${compose[@]}" exec -T postgres psql -U benchmark_owner -d benchmark_owner -c "SELECT datname FROM pg_database WHERE datname LIKE '%_experiment' ORDER BY datname;"
```

Espere `library_experiment`, `napne_experiment`, `neabi_experiment` e `student_assistance_experiment`. O script de inicialização só roda na primeira criação do volume. As migrações criam as tabelas.

### Verificar o isolamento com PostgreSQL real

**Esta etapa substitui os dados dos bancos experimentais.** Use somente a pilha local dedicada, sem outro processo escrevendo nela. O teste não consulta modelos. Para apenas popular e verificar os bancos, use `bash scripts/seed.sh`. O teste a seguir já faz a restauração e dispensa esse passo prévio.

```bash
npm --prefix apps/mcp-experiments run test:e2e:stack -- --reset-experimental
```

O teste verifica o catálogo do tratamento ativo, executa o empréstimo SC02, restaura os dados para SC01, confere os hashes, bloqueia uma escrita inválida de SC08 e verifica o replay. Espere `E2E OK` com o tratamento e o hash. Ele também testa o juiz com respostas roteirizadas. Os dois diários de integração ficam em `apps/mcp-experiments/results/e2e/`. Mantenha esses testes separados dos dados científicos. Em caso de escrita incerta, pare e investigue antes de restaurar novamente.

Para validar cada tratamento no PostgreSQL, altere apenas `DESCRIPTION_TYPE` em `.env.benchmark` entre `concise`, `moderate`, `detailed` e `coordinated`. Reaplique `"${compose[@]}" up -d --no-build`, confira a identidade e repita o teste. O teste em memória da seção 3 cobre automaticamente os quatro.

## 5. Executar com o agente local

### Ollama

No Fedora, aproveite o Ollama existente. No Windows, a opção deste guia é instalar o [Ollama para Linux](https://docs.ollama.com/linux) dentro do mesmo Ubuntu do WSL. Se tiver Ollama nativo no Windows, encerre-o para evitar duas instâncias. No Linux, somente se ainda precisar instalar, revise e execute o instalador oficial manualmente.

```bash
curl -fsSL https://ollama.com/install.sh -o /tmp/install-ollama.sh
less /tmp/install-ollama.sh
sh /tmp/install-ollama.sh
```

Confira o serviço local.

```bash
curl -fsS http://127.0.0.1:11434/api/version
```

Se estiver parado, execute `ollama serve` em outro terminal Linux e deixe-o aberto. Não exponha a porta em todas as interfaces. Quando o comando de versão funcionar, confira o [modelo Qwen3.5 de 4 bilhões de parâmetros](https://ollama.com/library/qwen3.5:4b).

```bash
ollama list
ollama ps
```

Se faltar o modelo, use `ollama pull qwen3.5:4b`. Evite atualizar modelos entre tratamentos. O mesmo nome pode passar a apontar para outro digest. Se outro modelo estiver carregado, descarregue-o antes com `ollama stop NOME:TAG`, usando o nome de `ollama ps`.

### Primeiro diagnóstico

Volte à raiz com os serviços da seção 4 ativos. A listagem consulta apenas o MCP. Não restaura os bancos nem chama o Ollama.

```bash
cd ~/projetos/academic-mcp
npm --prefix apps/mcp-experiments run benchmark -- --list-tools
```

**A partir daqui cada cenário restaura os quatro bancos experimentais.** Para começar com um só, execute o comando abaixo e anote o caminho mostrado por `[JOURNAL]`. O juiz fica desligado durante a coleta.

```bash
npm --prefix apps/mcp-experiments run benchmark -- --scenario sc-7 --domain-context
```

O contexto adicional fornece o relógio de referência e vocabulário de domínio. Use a mesma opção em todos os tratamentos que comparar. Um erro do agente também é um resultado a guardar. Para observar uma segunda execução independente de SC02, use `--scenario sc-2 --repetitions 2 --domain-context` no lugar das opções acima. Confira os hashes de `reset_verified` na próxima seção.

### Lotes opcionais

Escolha o lote de acordo com sua pergunta científica. O primeiro comando executa 30 cenários com três repetições, totalizando 90 posições para o tratamento ativo. O segundo usa a suíte complementar de quatro cenários de coordenação. Rode somente um lote de cada vez. A semente fixa a ordem por repetição.

```bash
npm --prefix apps/mcp-experiments run benchmark -- --domain-context --repetitions 3 --order-seed 20261228
```

```bash
npm --prefix apps/mcp-experiments run benchmark -- --suite coordination --domain-context --repetitions 3 --order-seed 20261228
```

Antes da coleta científica, confira `git status -sb` e use um commit limpo. Para mudar o tratamento, siga a seção 4. Mantenha commit, digest do modelo, versão do Ollama, parâmetros, suíte, dados, ordem e contexto fixos. Registre separadamente as máquinas. WSL, CPU, memória disponível e aceleração podem alterar a latência. Não compare tratamentos executados cada um em um hardware diferente como se a descrição fosse a única variável.

## 6. Ler, reavaliar e exportar

### Selecionar um diário no Bash

Na raiz, cole o bloco abaixo. Ele lista apenas arquivos de coleta com pelo menos um registro do agente. Escolha o número correspondente ao UUID de `[JOURNAL]`. A variável `DIARIO` vale para o terminal atual. Repita o bloco após trocar de terminal. Para conferir o teste com PostgreSQL, altere o diretório de busca para `results/e2e/`.

```bash
cd ~/projetos/academic-mcp
unset DIARIO
arquivos=()
for arquivo in "$PWD"/apps/mcp-experiments/results/*.jsonl; do
  [[ -s "$arquivo" ]] || continue
  if grep -q '"type":"agent"' "$arquivo"; then
    arquivos+=("$arquivo")
  fi
done
if (( ${#arquivos[@]} )); then
  select arquivo in "${arquivos[@]}"; do
    [[ -n "$arquivo" ]] || continue
    DIARIO="$arquivo"
    printf 'Diário selecionado %s\n' "$DIARIO"
    break
  done
else
  echo 'Nenhum diário com evento agent encontrado. Confira a execução.'
fi
```

Confira o cabeçalho, os hashes e o encerramento. Em duas restaurações da mesma base, espere duas linhas de reset com o mesmo `digest`. `resetMs` pode variar.

```bash
if [[ -s "$DIARIO" ]]; then
  jq 'select(.type=="start") | {commit,dirty,hardware,descriptionType,generation,orderSeed,evaluatorVersions,plan}' "$DIARIO"
  jq 'select(.type=="reset_verified") | {order,scenarioId,digest,resetMs}' "$DIARIO"
  tail -n 1 "$DIARIO" | jq '{type,measuredMs,error}'
  sha256sum "$DIARIO"
fi
```

### Replay determinístico e CSV

Estes comandos só precisam do módulo de experimentos e do diário local. Podem ser executados com Docker e Ollama desligados. O replay usa o avaliador atual e os cenários gravados. O export conserva os valores originais do diário. Ambos criam arquivos novos ao lado do JSONL.

```bash
if [[ -s "$DIARIO" ]]; then
  npm --prefix apps/mcp-experiments run replay -- "$DIARIO"
  npm --prefix apps/mcp-experiments run export -- "$DIARIO"
  jq '{sourceDigest,replayVersion,replayRevision,integrity,selectionSummary}' "$DIARIO".*.replay.json
  sha256sum "$DIARIO"
fi
```

Compare o SHA-256 com `sourceDigest`. Confira `integrity.status`, `complete` e `torn` separadamente. `verified` confirma as verificações dos registros presentes. `partial` indica que o diário histórico possui menos evidências verificáveis. `complete: false` requer investigar a interrupção. Um lote encerrado pode conter erros e tarefas incompletas. Se o replay apontar inconsistência, preserve o arquivo original e procure a cópia arquivada. Não edite o diário para fazê-lo passar.

Para levar uma coleta ao Windows sem repetir o agente, transfira o JSONL original por um canal privado e mantenha uma cópia intacta. Compare `sha256sum` nos dois ambientes. Coloque a cópia no diretório `apps/mcp-experiments/results/` da árvore Linux no WSL. Evite conversão de finais de linha. Repita a seleção e o replay. Não publique dados brutos no fork.

### Juiz semântico independente

O juiz lê o mesmo arquivo do agente. Primeiro confira `ollama ps`. Se o agente ainda estiver carregado, use `ollama stop qwen3.5:4b`. Aguarde até não haver outros modelos carregados. Escolha e instale previamente o modelo do juiz de acordo com seu protocolo e a memória disponível. Registre o nome e o digest. Usar o mesmo modelo nas duas funções limita a independência da avaliação.

```bash
ollama ps
ollama list
read -r -p 'Nome e tag do modelo do juiz já instalado: ' OLLAMA_JUDGE_MODEL
if [[ -s "$DIARIO" && -n "$OLLAMA_JUDGE_MODEL" ]]; then
  export OLLAMA_JUDGE_MODEL
  npm --prefix apps/mcp-experiments run judge -- "$DIARIO"
fi
```

O novo `[JOURNAL]` pertence ao juiz. Copie só o UUID, sem extensão, no bloco abaixo. Um resultado inválido ou timeout fica registrado com veredito nulo. Não o substitua por zero ou aprovação. Consulte a [rubrica e o procedimento de comparação humana](apps/mcp-experiments/BENCHMARK.md#rubrica-semantic-v2).

```bash
read -r -p 'UUID do diário do juiz: ' ID_JUIZ
JUIZ="$PWD/apps/mcp-experiments/results/$ID_JUIZ.jsonl"
if [[ -s "$JUIZ" ]] && head -n 1 "$JUIZ" | jq -e '.type=="judge_start"' >/dev/null; then
  jq 'select(.type=="judgment") | {scenarioId,status,passed,activityCompleted,error}' "$JUIZ"
  npm --prefix apps/mcp-experiments run export -- "$JUIZ"
fi
```

## 7. Encerrar, retomar e investigar falhas

Para parar os serviços sem apagar o volume, use o array definido na seção 4. Se tiver fechado o terminal, recrie `motor` e `compose` antes de prosseguir.

```bash
"${compose[@]}" stop
```

Para voltar, use `"${compose[@]}" up -d --no-build` após conferir a configuração. Se o código das imagens mudou, reconstrua antes. Para um lote terminado em `failure` com posições pendentes, siga a [retomada manual](apps/mcp-experiments/ISOLATION.md#retomada-manual). `--resume` restaura os bancos e executa o agente nas posições ainda não iniciadas. Não repete a posição que falhou. Investigue qualquer escrita incerta antes de continuar.

| Sintoma | Como investigar |
| --- | --- |
| `ENOENT ... package.json` | Volte a `~/projetos/academic-mcp` e use `npm --prefix apps/mcp-experiments ...`. |
| `Could not open file` no jq | Repita a seleção da seção 6 no mesmo terminal. Confira `printf '%s\n' "$DIARIO"`. |
| `service "postgres" is not running` ou `P1001` | Confira `"${compose[@]}" ps -a` e `"${compose[@]}" logs --tail 60 postgres`. Use o projeto e os dois arquivos Compose da seção 4. Não misture o projeto de desenvolvimento com o benchmark. |
| Porta ocupada | Identifique o processo com `ss -ltn`. A pilha usa 55432 e 53000 em loopback. Não derrube um serviço desconhecido. |
| Identidade inacessível | Verifique se as migrações finalizaram com código 0 e veja `"${compose[@]}" logs --tail 60 mcp-server`. Confira Docker Desktop no WSL e a integração com o Ubuntu. |
| `Permission denied` no script | Confira `ls -lZ scripts/init-benchmark.sh` no Fedora e `git ls-files --eol scripts/init-benchmark.sh` no WSL. Mantenha `:ro,Z` e SELinux ativo. |
| Catálogo divergente | Confira `DESCRIPTION_TYPE`, remova sobrescritas do terminal, reconstrua as imagens da mesma revisão e consulte a identidade. Não altere o manifesto para mascarar a divergência. |
| `403` ou `Repository not found` | Confira `git remote -v`, a existência do fork e a conta autenticada. O nome do remoto para publicar difere entre as duas cópias. |

Não compartilhe arquivos de ambiente ou logs sem revisar dados pessoais e credenciais.
