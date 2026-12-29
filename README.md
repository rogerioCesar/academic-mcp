# academic-mcp

[Guia de experimentos no Fedora e no Windows com WSL 2](GUIA-EXPERIMENTOS.md) — instalação pelo fork, testes, bancos isolados, Ollama, replay e juiz semântico.

## Structure

- apps/academic-platform: APIs monorepo
- apps/mcp-server: MCP Server
- apps/mcp-experiments: local MCP client and experiment runner

## Local development on Fedora

Use Docker Engine with Compose, Node.js 26 and npm. Run the commands below
from the repository root. Keep SELinux enforcing. Docker applies a private
label to `scripts/init-databases.sh` and mounts it read-only. PostgreSQL 18
stores its data in the named volume `postgres_data`.

### First start

If you don't have a root `.env`, copy `.env.example` to `.env`. Set
`POSTGRES_USER=postgres` and use a random URL-safe `POSTGRES_PASSWORD`
(for example, the output of `openssl rand -hex 24`). Credentials go directly
into PostgreSQL URLs. Keep the file private with `chmod 600 .env`.
`DESCRIPTION_TYPE` defaults to `concise`. Compose supplies the API and MCP
server settings inside Docker.

Build one service at a time to reduce peak memory use. Leave the Ollama
model unloaded during the first build if memory is tight.

```bash
docker compose config --quiet
docker compose --parallel 1 build
docker compose up -d --wait postgres
docker compose exec postgres psql -U postgres -l
docker compose up -d --no-build
docker compose ps -a
```

The initialization script creates all four databases only on an empty
data directory. If any are missing, inspect `docker compose logs postgres`
and the existing databases before continuing. Preserve the volume.
Changing credentials in `.env` does not update an initialized database.

The four migration services apply committed migrations with
`prisma migrate deploy`. Expect them to exit with code 0. Check each API
and its database once the six long-running services are up.

```bash
for port in 3001 3002 3003 3004; do
  curl -fsS --retry 5 --retry-connrefused "http://127.0.0.1:$port/health/ready" || break
  echo
done
```

### Local Prisma clients

For experiments follow the [isolated benchmark setup](apps/mcp-experiments/ISOLATION.md).
The benchmark has its own databases, credentials and ports. The individual
Prisma seeds delete records in their configured database. Keep them out of the
benchmark workflow.

For local Prisma commands, create a private `.env` from the example in each
`apps/academic-platform/apps/<directory>`. Set `PORT` and `DATABASE_URL`
using the table below and the same credentials as the root `.env`.
For example, replace the password in
`postgresql://postgres:<password>@127.0.0.1:5432/library`.
Containers use `postgres` as the database hostname. Local commands use
`127.0.0.1`. An exported `DATABASE_URL` can override all four files.

| Directory | Port | Database |
| --- | --- | --- |
| library | 3001 | library |
| napne | 3002 | napne |
| neabi | 3003 | neabi |
| student-assistance | 3004 | student_assistance |

```bash
(
  set -e
  unset DATABASE_URL
  cd apps/academic-platform
  npm ci
  for api in library napne neabi assistance; do
    npm run "db:generate:$api"
  done
)
```

### Local experiment client

Run `npm --prefix apps/mcp-experiments ci`. With Ollama running locally,
check the model with `ollama list` and create `apps/mcp-experiments/.env`.
Keep the description type in sync with the root `.env`.

```dotenv
MCP_SERVER_URL=http://127.0.0.1:3000/mcp
OLLAMA_HOST=http://127.0.0.1:11434
OLLAMA_MODEL=qwen3.5:4b
DESCRIPTION_TYPE=concise
```

Use `npm --prefix apps/mcp-experiments run dev -- --list-tools` to inspect
the development server. Scenario runs require the [isolated stack](apps/mcp-experiments/ISOLATION.md).

### Daily use

Use `docker compose stop` to stop the stack and
`docker compose up -d --no-build` to start it again. After changing API
or server code, rebuild with `docker compose --parallel 1 build` first.
All published ports are bound to `127.0.0.1`.

## Docs

- [APIs](apps/academic-platform/README.md)
- [MCP-Server](apps/mcp-server/README.md)
