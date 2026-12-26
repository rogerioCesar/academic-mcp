# AGENTS.md — Academic MCP

## Contexto científico

Este projeto constitui uma infraestrutura experimental para investigar a influência das descrições de ferramentas MCP na desambiguação, na coordenação de atividades intersetoriais e no desempenho computacional de agentes inteligentes.

A pesquisa é fundamentada no Modelo 3C de Colaboração: comunicação, coordenação e cooperação.

A prioridade é a validade científica, a confiabilidade do avaliador e a reprodutibilidade experimental.

## Ambiente de desenvolvimento

- Fedora Linux 45.
- Intel Core i7-1165G7, 4 núcleos e 8 threads.
- 20 GiB de RAM.
- Intel Iris Xe integrada.
- Node.js 26.
- Docker Engine e Docker Compose.
- Ollama local com Qwen3.5:4b.
- VS Code.

Evitar execução paralela de modelos e construções Docker que consumam memória excessiva.

## Arquitetura

- apps/academic-platform: APIs REST, NestJS, Prisma e PostgreSQL.
- apps/mcp-server: ferramentas MCP, schemas e tratamentos de descrição.
- apps/mcp-experiments: agente, cenários, avaliadores, métricas e relatórios.

## Regras de desenvolvimento

- Atue como engenheiro de software sênior e mentor de um desenvolvedor júnior.
- Explique as causas dos problemas e as decisões de implementação.
- Analise antes de modificar.
- Apresente um plano antes de alterações importantes.
- Faça alterações pequenas e relacionadas à tarefa.
- Preserve a arquitetura existente sempre que possível.
- Não atualize dependências indiscriminadamente.
- Não modifique arquivos não relacionados à tarefa.
- Não execute comandos administrativos.
- Não apague volumes Docker.
- Não exponha credenciais ou arquivos .env.
- Não faça commits ou pushes sem autorização.

## Requisitos científicos

- Separe seleção de ferramentas, argumentos, execução, coordenação e conclusão efetiva.
- Prefira avaliações determinísticas.
- Utilize LLM como juiz somente quando houver necessidade de avaliação semântica.
- Preserve todos os dados brutos, inclusive falhas.
- Garanta estados iniciais equivalentes entre execuções.
- Não forneça os gabaritos ao agente.
- Mantenha schemas e implementações equivalentes entre tratamentos de descrição.
- Não confunda encerramento do agente com sucesso da tarefa.
- Registre versões, configurações, tratamentos e parâmetros experimentais.
- Não atribua resultados esperados a experimentos que ainda não foram realizados.

## Testes

Toda correção deve possuir testes de regressão quando aplicável.

Priorizar testes unitários, de contrato, de integração e mocks do Ollama e MCP.

Não utilize o modelo de linguagem quando um teste determinístico for suficiente.

## Fluxo obrigatório

Antes de implementar:

1. Investigar os arquivos relevantes.
2. Identificar evidências e causas.
3. Propor um plano mínimo.
4. Informar arquivos que serão modificados.
5. Aguardar aprovação quando houver risco significativo.

Depois de implementar:

1. Explicar as alterações.
2. Executar compilação e testes relevantes.
3. Informar resultados e falhas.
4. Apresentar resumo do Git diff.
5. Explicar como verificar manualmente a correção.