# Academic MCP no Fedora e no Windows

Este guia usa a branch `research/experimental-validation-rogerio` do fork [rogerioCesar/academic-mcp](https://github.com/rogerioCesar/academic-mcp). Comece pela seção do seu computador. Os dois caminhos se encontram na seção 3. Os comandos Linux usam Bash. Execute cada bloco na ordem e pare se aparecer um erro.

**Dados** — os testes em memória dispensam Docker e modelos. A coleta, o seed e o teste opcional com PostgreSQL substituem todos os dados de dez tabelas dos quatro bancos experimentais. Use somente a pilha isolada com dados sintéticos. Não copie senhas, volumes, `node_modules` ou diários privados para o Git.

## 1. Reprodução por revisão e Fedora 45

O pesquisador precisa apenas de acesso de leitura ao fork. Preserve uma cópia deste guia fora do repositório antes de selecionar uma versão histórica. No Fedora, se ainda não clonou, use o bloco abaixo. No Windows, prepare o Ubuntu pela seção 2 primeiro.

```bash
mkdir -p ~/projetos
cd ~/projetos
git clone -c core.autocrlf=false --branch research/experimental-validation-rogerio https://github.com/rogerioCesar/academic-mcp.git
cd academic-mcp
```

Em uma cópia limpa, escolha **uma** revisão, antes da instalação. O piloto v1.0-experimental corresponde ao SHA abaixo. A tag v1.0.1-experimental também aponta para ele no fork consultado. Confira as referências publicadas. Se o nome desejado faltar no remoto, use o SHA. Para a Sprint 9.5 use o segundo SHA, que inclui as métricas complementares. Se trocar de revisão depois da instalação, reinstale dependências e reconstrua as imagens.

```bash
git fetch --tags origin
git tag -l 'v1*'
# Piloto
REV=46e91187df08170c255d362a3a431f7cd8c3c188
# Para a coleta com métricas complementares, troque a linha acima por
# REV=6d72d26c33012d0269920f4036fed4f92eccebbe
# Ou escolha uma tag disponível, por exemplo REV=v1.0.1-experimental
git status --porcelain
```

Se houver alterações, preserve-as e use outra cópia. Em uma árvore limpa, fixe a revisão. O estado detached HEAD é apropriado para reprodução. Compare a saída com o SHA do protocolo escolhido. Na cópia do mantenedor o remoto do fork pode chamar-se `meu-fork`.

```bash
git switch --detach "$REV"
git rev-parse HEAD
git status --porcelain
```

### Ambiente e evidência

- Notebook do piloto informado pelo pesquisador com Fedora 45, KDE Plasma/Wayland, Intel i7-1165G7 (4 núcleos, 8 threads), 20 GiB de RAM e Iris Xe integrada. A presença da GPU não comprova aceleração. Os diários registram Node 26.12.1 e Ollama 0.40.16.
- Na revisão do guia em Fedora 45 foram observados npm 11.20.0, Git 2.56.1, Docker Engine 29.10.2 e Compose 5.8.1. Esses valores documentam a máquina inspecionada, sem provar as versões de todos os pilotos. Use os lockfiles e Compose com suporte a `!override` e `!reset`.
- Não há mínimo empírico de CPU, RAM ou disco. Para planejamento, estime pelo menos quatro núcleos e 20 GiB de RAM, com folga adicional para Windows e WSL (24–32 GiB estimados). Confira disco para imagens, modelo, diários e derivados. Monitore swap e espaço no piloto. Construa uma imagem por vez.
- Windows 11 com Ubuntu em WSL 2 é um procedimento proposto, **sem validação empírica em instalação limpa**. Registre os recursos reais disponíveis ao Ubuntu.

### Verificar o ambiente

```bash
node -v
npm -v
git --version
docker compose version
getenforce
command -v curl jq openssl
```

Use Node 26 e Compose recente com suporte a [mesclagem de arquivos e substituição de valores](https://docs.docker.com/reference/compose-file/merge/). Mantenha o SELinux em `Enforcing`. As montagens dos scripts já usam `ro,Z`. Se faltar alguma ferramenta auxiliar, instale manualmente com `sudo dnf install git curl jq openssl tmux util-linux`. Seu notebook já usa Docker Engine. Para verificar instalações novas, consulte [Docker no Fedora](https://docs.docker.com/engine/install/fedora/). Se o serviço estiver parado, use `sudo systemctl start docker`. Use a seção 3 agora.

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
sudo apt install -y git curl jq openssl ca-certificates build-essential zstd less tmux util-linux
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

Se houver trabalho local ou divergência entre branches, revise antes de prosseguir. Antes da seção 3, fixe a revisão da seção 1.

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
OLLAMA_SEED=42
OLLAMA_TIMEOUT_MS=1800000
AGENT_ERROR_POLICY=recover
AGENT_MAX_ROUNDS=10
AGENT_MAX_CALLS=100
AGENT_TIMEOUT_MS=1800000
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

O contexto adicional fornece o relógio de referência e vocabulário de domínio. Use a mesma opção em todos os tratamentos que comparar. Um erro do agente também é um resultado a guardar. Para observar duas repetições de SC02, use `--scenario sc-2 --repetitions 2 --domain-context` no lugar das opções acima. Confira os hashes de `reset_verified` na próxima seção.

### Coleta científica por blocos

**Use apenas para uma coleta nova aprovada.** A listagem é diagnóstico. Separe os testes de integração em `results/e2e` e os pilotos em arquivo privado próprio. Os oito lotes de cada bloco científico substituem dados nos quatro bancos e executam o modelo real. Um diário encerrado com `complete` pode conter falhas do agente. Preserve todas.

O [protocolo](apps/mcp-experiments/EXPERIMENTAL-PROTOCOL.md) propõe três blocos sequenciais, com uma repetição interna por lote. Cada tratamento executa primeiro `core` (30 cenários) e depois `coordination` (4). São 4 × 30 × 3 = 360 posições principais e 4 × 4 × 3 = 48 complementares. Os 24 lotes somam 408 posições, 136 por bloco. SC14 aparece nas duas suítes. Não conte essa sobreposição como observações independentes.

| Bloco externo | Seed da ordem | Sequência dos tratamentos |
| --- | --- | --- |
| 1 | 20261228 | concise, moderate, detailed, coordinated |
| 2 | 20261229 | moderate, coordinated, concise, detailed |
| 3 | 20261230 | detailed, concise, coordinated, moderate |

Esta é uma proposta para nova coleta. Registre a aprovação antes de iniciar. A rotação não equilibra quatro posições em três blocos. O contraste principal é detailed × coordinated. Use cenário como unidade pareada e repetições para estabilidade funcional e variação temporal. O campo interno `repetition` vale sempre 1. Para as análises, associe `runId` ao bloco externo, tratamento, posição e suíte no manifesto. Dentro de cada diário use `order`. Nunca deduza o bloco pelo horário ou altere o JSONL.

### Evitar pausas no Fedora e no Windows

No Fedora, deixe o notebook ventilado, na tomada e com a tampa aberta. Em Configurações do Sistema → Gerenciamento de energia, no perfil conectado à tomada, desative temporariamente a suspensão automática por inatividade. Restaure a preferência ao terminar. A tela pode apagar e travar. Não encerre a sessão. O [systemd-inhibit](https://man7.org/linux/man-pages/man1/systemd-inhibit.1.html) protege o comando durante o bloco. O [tmux](https://github.com/tmux/tmux/wiki/Getting-Started) permite desconectar o terminal. Nenhum deles protege contra reinicialização, bateria crítica, suspensão forçada ou falha dos serviços.

No Windows 11, nas configurações de energia do **Windows**, defina suspensão na tomada como Nunca durante a coleta e restaure depois. Mantenha Windows, Docker Desktop e WSL ativos. Não use `wsl --shutdown`. O bloqueio do Linux no WSL não controla a energia do Windows.

No Bash, confira as permissões na própria sessão. Se necessário instale `tmux` manualmente com o gerenciador de pacotes. A execução sem acompanhamento exige Docker acessível pelo usuário sem interação. Se `docker info` falhar, pare e consulte o administrador. Não mantenha senhas em scripts, não execute o bloco inteiro como root, nem conte com a validade do cache do sudo. Acesso ao socket Docker é privilegiado.

```bash
cd ~/projetos/academic-mcp
docker info --format '{{.ServerVersion}}'
docker compose version
tmux -V
# Apenas Fedora
systemd-inhibit --what=sleep:idle --mode=block --why="Teste Academic MCP" true
```

### Preparação e execução de um bloco

Depois de iniciar e verificar a pilha na seção 4, salve este roteiro **fora do Git**. O bloco abaixo apenas grava o arquivo. Use uma sessão sem variáveis de outras instalações. Temperatura 0, contexto 16384 e thinking desligado são fixos em `src/benchmark/plan.ts`. O script explicita as variáveis restantes. Ele valida o digest do piloto e a versão do Ollama. Se não estiverem disponíveis, registre outra condição experimental antes de mudar a referência.

Antes de cada lote, o roteiro solicita [pré-carregamento do modelo](https://docs.ollama.com/faq) sem prompt, com o mesmo contexto, e confere residência. Esse aquecimento padroniza a preparação, sem garantir caches idênticos. Registre aceleração, memória, swap, uso dos contêineres e carga. Observe também temperatura e alimentação. No WSL, registre limites de memória da VM e carga do Windows. Monitore de outro terminal com `free -h`, `uptime`, `ollama ps` e `docker stats`. Evite compilações e outros modelos simultâneos.

```bash
umask 077
mkdir -p "$HOME/academic-mcp-research"
cat > "$HOME/academic-mcp-research/bloco.sh" <<'BLOCO'
#!/usr/bin/env bash
set -euo pipefail
umask 077
cd "$HOME/projetos/academic-mcp"
block=${1:?Informe 1, 2 ou 3}
case "$block" in
  1) treatments=(concise moderate detailed coordinated);;
  2) treatments=(moderate coordinated concise detailed);;
  3) treatments=(detailed concise coordinated moderate);;
  *) exit 2;;
esac
seed=$((20261227 + block))
root="$HOME/academic-mcp-research/scientific"
dir="$root/block-$block"
mkdir -p "$root"
exec 9>"$root/collection.lock"
flock -n 9 || exit 1
[[ -z "$(git status --porcelain)" ]] || { echo 'Use revisão limpa'; exit 1; }
rev=$(git rev-parse HEAD)
docker info --format '{{.ServerVersion}}'
compose=(docker compose --env-file .env.benchmark.admin --env-file .env.benchmark
  -p academic-mcp-benchmark -f docker-compose.yml -f compose.benchmark.yml)
"${compose[@]}" config --quiet
export AGENT_ERROR_POLICY=recover AGENT_MAX_ROUNDS=10 AGENT_MAX_CALLS=100
export AGENT_TIMEOUT_MS=1800000 OLLAMA_TIMEOUT_MS=1800000 OLLAMA_SEED=42
export MCP_SERVER_URL=http://127.0.0.1:53000/mcp EXPERIMENT_REFERENCE_TIME=2026-12-26T12:00:00Z
export OLLAMA_HOST=http://127.0.0.1:11434 OLLAMA_MODEL=qwen3.5:4b
digest=d8b0f5e9760cd1682034f292d7ef72ec46f432149be0df7574bf2d6e92e38c04
set_experimental_treatment() {
  case "$1" in concise|moderate|detailed|coordinated) ;; *) return 2;; esac
  export DESCRIPTION_TYPE="$1"
  "${compose[@]}" up -d --no-build --no-deps mcp-server
  for ((i=0;i<60;i++)); do
    if curl -fsS --max-time 5 http://127.0.0.1:53000/benchmark/identity |
      jq -e --arg t "$1" --arg ref "$EXPERIMENT_REFERENCE_TIME" '
      .descriptionType==$t and (.databases|length)==4 and
      all(.databases[]; .role=="academic_experiment" and .referenceTime==$ref and (.database|endswith("_experiment")))' >/dev/null
    then return 0; fi
    sleep 2
  done
  echo 'Identidade MCP indisponível ou divergente' >&2
  return 1
}
prepare_model() {
  curl -fsS "$OLLAMA_HOST/api/version" | jq -e '.version=="0.40.16"'
  curl -fsS "$OLLAMA_HOST/api/tags" | jq -e --arg d "$digest" --arg m "$OLLAMA_MODEL" 'any(.models[]; .name==$m and .digest==$d)'
  curl -fsS "$OLLAMA_HOST/api/ps" | jq -e --arg d "$digest" 'all(.models[]; .digest==$d)'
  curl -fsS --max-time 600 "$OLLAMA_HOST/api/generate" -H 'Content-Type: application/json' \
    -d '{"model":"qwen3.5:4b","stream":false,"options":{"num_ctx":16384}}' | jq -e '.done==true'
  curl -fsS "$OLLAMA_HOST/api/ps" | jq -e --arg d "$digest" '(.models|length)==1 and .models[0].digest==$d'
}
monitor() {
  date -u; uptime; free -h; df -h .; ollama ps
  "${compose[@]}" stats --no-stream
}
# mkdir sem -p impede reinício acidental do mesmo bloco
mkdir "$dir"
{ git rev-parse HEAD; uname -a; lscpu; node -v; npm -v; docker --version; docker compose version; } > "$dir/environment.txt"
position=0
for t in "${treatments[@]}"; do
  position=$((position+1))
  set_experimental_treatment "$t"
  for suite in core coordination; do
    [[ "$(git rev-parse HEAD)" == "$rev" && -z "$(git status --porcelain)" ]]
    batch="$dir/$position-$t-$suite"
    mkdir "$batch"
    echo "Iniciando $batch"
    prepare_model > "$batch/warmup.log"
    monitor > "$batch/before.txt"
    start=$(date -u +%FT%TZ)
    code=0
    npm --prefix apps/mcp-experiments run benchmark -- --suite "$suite" \
      --domain-context --repetitions 1 --order-seed "$seed" >"$batch/run.log" 2>&1 || code=$?
    printf '%s\n' "$code" > "$batch/exit-code"
    rel=$(awk '/^\[JOURNAL\] / {print $2; exit}' "$batch/run.log")
    [[ "$rel" =~ ^results/[0-9a-f-]{36}\.jsonl$ ]] || { echo "Confira $batch/run.log"; exit 1; }
    file=${rel##*/}
    cp "apps/mcp-experiments/$rel" "$batch/$file"
    (cd "$batch" && sha256sum "$file" run.log > SHA256SUMS)
    end=$(date -u +%FT%TZ)
    status=$(tail -n1 "$batch/$file" | jq -er .type || echo incomplete)
    jq -cn --argjson block "$block" --argjson pos "$position" --arg t "$t" --arg suite "$suite" \
      --argjson seed "$seed" --arg id "${file%.jsonl}" --arg sha "$(cut -d' ' -f1 "$batch/SHA256SUMS"|head -1)" \
      --arg commit "$rev" --arg start "$start" --arg end "$end" --arg status "$status" --argjson code "$code" \
      --arg path "$batch/$file" --arg digest "$digest" \
      '{externalBlock:$block,treatmentPosition:$pos,descriptionType:$t,suite:$suite,orderSeed:$seed,modelSeed:42,
        runId:$id,commit:$commit,modelDigest:$digest,startedAt:$start,finishedAt:$end,status:$status,
        exitCode:$code,journalPath:$path,journalSHA256:$sha}' >> "$dir/batches.jsonl"
    [[ "$code" == 0 && "$status" == complete ]] || { echo "Interrompido em $batch"; exit 1; }
    expected=30
    if [[ "$suite" == coordination ]]; then expected=4; fi
    jq -se --arg t "$t" --argjson n "$expected" --arg digest "$digest" '
      .[0].descriptionType==$t and .[0].policy.errorPolicy=="recover" and .[0].protocol.systemMessage!=null and
      .[2].modelDigest==$digest and ([.[]|select(.type=="result")]|length)==$n and
      all(.[]|select(.type=="agent"); .raw.stopReason!="model_error" and .raw.stopReason!="write_outcome_unknown")' "$batch/$file" >/dev/null
    monitor > "$batch/after.txt"
  done
done
echo "Bloco $block concluído"
BLOCO
bash -n "$HOME/academic-mcp-research/bloco.sh"
```

O tratamento é exportado no processo do roteiro e prevalece sobre o arquivo nos dois clientes. O MCP mantém o último tratamento. Ao voltar ao uso manual alinhe `DESCRIPTION_TYPE` com a identidade ou reaplique a seção 4. O executor valida o manifesto antes do primeiro reset. O monitoramento do roteiro verifica as fronteiras de lote. Falhas gravadas como resultado individual não necessariamente encerram a execução do lote.

### Iniciar somente um bloco novo

No Fedora, crie uma sessão interativa. Dentro dela, escolha **um único número** ainda não iniciado. O exemplo executa 136 posições reais. Use 2 ou 3 somente na vez correspondente.

```bash
tmux new -s academic
```

```bash
systemd-inhibit --what=sleep:idle --mode=block --who=Academic-MCP \
  --why="Coleta sequencial" bash "$HOME/academic-mcp-research/bloco.sh" 1
```

No Ubuntu WSL, dentro do tmux, substitua o comando com systemd por `bash "$HOME/academic-mcp-research/bloco.sh" 1` após configurar o host Windows. Use Ctrl+B e depois D para sair do terminal mantendo a sessão. Volte com `tmux attach -t academic`. Confira `systemd-inhibit --list` no Fedora e acompanhe `tail -f` no run.log do lote. Verifique o encerramento e o manifesto antes do próximo bloco. Não execute simultaneamente outro coletor nem altere o repositório durante a coleta.

### Falhas e retomada

Preserve bloqueios, respostas incorretas, limites e timeouts individuais. Inspecione timeouts repetidos. Diante de indisponibilidade, divergência de identidade, falha de restauração ou escrita incerta, pare e investigue. O script não faz novas tentativas de escrita. Se houver queda abrupta antes do arquivamento, procure `[JOURNAL]` em run.log, copie o diário original e o log para arquivo privado, gere hashes e registre a posição interrompida. Nunca remova um diretório de bloco para liberar a repetição automática.

Confira os últimos eventos e o número de posições iniciadas. Defina DIARIO com o caminho absoluto do original, inclusive se não houver evento agent.

```bash
tail -n 1 "$DIARIO" | jq '{type,order,scenarioId,error}'
jq -s '[.[]|select(.type=="reset_started")]|length' "$DIARIO"
```

Só use `--resume` após `failure` registrado, lote validado, posição iniciada e sufixo pendente. Preserve o mesmo commit, estado Git, modelo, máquina, variáveis e tratamento. Use o mesmo bloqueio de suspensão. Leia a [política de retomada](apps/mcp-experiments/ISOLATION.md#retomada-manual) antes de executar. A retomada restaura dados.

```bash
npm --prefix apps/mcp-experiments run benchmark -- --resume "$DIARIO"
```

O novo UUID cobre apenas posições sem `reset_started`. Guarde JSONL pai, filho e marcador .resume juntos. Acrescente ao manifesto outra linha para o filho com mesmo bloco, posição, tratamento, suíte e seed, seu caminho, hash, status e `parentRunId` do pai. Analise por raiz e ordem, substituindo só posições não iniciadas. Para os lotes seguintes execute apenas os ainda ausentes, com a mesma preparação e ordem em roteiro revisado. Não reinicie o bloco inteiro. Se faltar `failure`, houver linha truncada ou configuração incompatível, a retomada automática é recusada. Preserve o incidente, registre o desvio e decida sobre uma nova coleta identificada separadamente. Não invente eventos no original.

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
JUIZ="$(dirname "$DIARIO")/$ID_JUIZ.jsonl"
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

### Exportar e reavaliar todos os lotes

Antes de executar, confira oito lotes originais por bloco, mais eventuais filhos, e registre manualmente diários interrompidos que não chegaram ao manifesto. Use somente os manifestos científicos. Cada execução do bloco abaixo cria um diretório privado novo. A exportação preserva falhas mesmo sem agente. O replay exige evento agent completo. Se houver corrupção, interrompa e investigue.

```bash
(
  set -euo pipefail
  umask 077
  root="$HOME/academic-mcp-research/scientific"
  out=$(mktemp -d "$root/analysis-XXXXXX")
  echo "$out"
  for b in 1 2 3; do
    manifest="$root/block-$b/batches.jsonl"
    jq -e -s 'length>0 and all(.[]; .runId and .journalPath and .journalSHA256)' "$manifest" >/dev/null
    while IFS= read -r entry; do
      src=$(jq -er .journalPath <<<"$entry")
      id=$(jq -er .runId <<<"$entry")
      [[ "$id" =~ ^[a-f0-9-]{36}$ ]]
      mkdir "$out/$id"
      dest="$out/$id/$id.jsonl"
      cp "$src" "$dest"
      [[ "$(sha256sum "$dest" | cut -d' ' -f1)" == "$(jq -er .journalSHA256 <<<"$entry")" ]]
      printf '%s\n' "$entry" > "$out/$id/batch.json"
      npm --prefix apps/mcp-experiments run export -- "$dest"
      if grep -q '"type":"agent"' "$dest"; then
        npm --prefix apps/mcp-experiments run replay -- "$dest"
      else
        echo "Sem agente para replay em $id"
      fi
    done < "$manifest"
  done
)
```

### Validação independente do juiz

Programe essa etapa depois da coleta. Pré-registre modelo distinto, digest, rubrica semantic-v2, seed e timeout. Confira `ollama list`, `ollama ps` e os digests nos eventos judge_validated. Use `export OLLAMA_JUDGE_SEED=42 OLLAMA_JUDGE_TIMEOUT_MS=1800000` se esses parâmetros forem os aprovados. Para cada cópia elegível em analysis, defina DIARIO com o caminho absoluto, siga a seção 6 e exporte também o diário de julgamento. Não execute dois modelos simultaneamente. Compare sourceDigest ao SHA-256 da coleta e vincule por sourceRunId e order. Preserve inválidos, timeouts e nulos.

Selecione previamente uma amostra estratificada por cenário e tratamento. Dois avaliadores humanos devem pontuar independentemente os mesmos dados de judgeInput, sem acesso ao tratamento, à nota do modelo ou à avaliação um do outro. Registre notas de 0 a 4, aplicabilidade, justificativas e citações. Reporte concordância, divergências e cobertura antes de adjudicar conforme a [rubrica](apps/mcp-experiments/BENCHMARK.md#rubrica-semantic-v2). Um resultado estrutural favorável não valida por si só a interpretação semântica.

## 8. Checklist de instalação limpa no Windows 11

- [ ] Registrar versão Windows, virtualização, Ubuntu em WSL 2, Docker Desktop Linux integrado e recursos da VM.
- [ ] Conferir energia do Windows, espaço, Git, Bash, tmux, jq, curl, openssl, flock, Node, npm e Compose.
- [ ] Clonar no disco Linux, fixar o SHA da seção 1, conferir árvore limpa e scripts LF.
- [ ] Instalar com npm ci, gerar Prisma, compilar e passar nos testes da seção 3.
- [ ] Criar credenciais locais, validar quatro bancos, migrações e identidade.
- [ ] Executar teste de integração autorizado e conferir isolamento e hashes iguais.
- [ ] Conferir Ollama, digest, parâmetros efetivos e quatro tratamentos em piloto separado.
- [ ] Validar registro dos blocos, preservação, hashes, replay, CSV e julgamento independente.
- [ ] Arquivar evidências, desvios e limitações antes de declarar reprodução.

## Apêndice exclusivo do mantenedor

A publicação é separada da coleta. No clone em que `meu-fork` é o remoto de escrita, confira branch e diff e publique somente commits revisados. Nenhum pesquisador precisa publicar para reproduzir.

```bash
git remote -v
git status -sb
git log -2 --oneline
git push meu-fork research/experimental-validation-rogerio
```
