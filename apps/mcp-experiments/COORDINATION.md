# Sprint 8 • Tratamento `coordinated`

A matriz é um instrumento de revisão do pesquisador. Somente os textos de descrição aprovados devem chegar ao cliente MCP. A referência inicial é o catálogo de 46 ferramentas do commit `2b30430`, nos tratamentos `concise`, `moderate` e `detailed`. O quarto tratamento usa os mesmos contratos e torna explícitos o responsável, a dependência e a utilidade institucional de cada operação.

## Como ler a matriz pelo Modelo 3C

Em [O Modelo de Colaboração 3C e a Engenharia de Groupware, Fuks et al., 2002](https://bib-di.inf.puc-rio.br/ftp/pub/docs/techreports/02_17_fuks.pdf), comunicação, coordenação e cooperação são dimensões complementares. As correspondências abaixo são a operacionalização adotada para este experimento.

- **Comunicação** aparece na finalidade e nas informações que identificam e descrevem a demanda. Título, descrição, datas e demais campos tornam a intenção compreensível. Um identificador permite referir-se ao mesmo objeto sem ambiguidade.
- **Coordenação** aparece no setor responsável, nos limites, nas dependências e no uso do resultado anterior. Indica qual serviço pode produzir o efeito, quando uma ação depende de outra e em que estado o registro precisa estar.
- **Cooperação** aparece na contribuição. Identifica o registro consultado, criado ou alterado que pode sustentar o trabalho de outra pessoa ou operação. Essa utilidade não implica notificação, integração automática ou compartilhamento de bancos.

O setor identifica o módulo que executa a operação. O setor solicitante pode ser outro. A matriz não atribui autoridade administrativa. As condições são do domínio simulado, não normas de uma instituição real. “Nenhuma” na coluna de informação anterior significa que não é preciso chamar outra ferramenta. Um UUID é uma dependência de dados. Se já for conhecido, não obriga a uma consulta redundante. Um filtro opcional só exige seu valor se for usado. As contribuições indicam uso possível, sem prometer providências posteriores.

## Matriz de revisão

### Biblioteca · 15 ferramentas

[Descrições](../mcp-server/src/modules/library/tools/descriptions.ts) · Serviços de [materiais](../academic-platform/apps/library/src/modules/materials/materials.service.ts), [empréstimos](../academic-platform/apps/library/src/modules/loans/loans.service.ts) e [solicitações](../academic-platform/apps/library/src/modules/solicitations/solicitations.service.ts).

| Ferramenta | Finalidade | Setor | Limite | Dependência real | Informação anterior | Contribuição institucional |
|---|---|---|---|---|---|---|
| `library_list_materials` | Pesquisar o acervo | Biblioteca | Consulta sem reserva | Filtros opcionais de título, categoria, tipo e formato | Nenhuma | Localiza materiais e informa estoque para planejar o uso |
| `library_get_material` | Consultar um material do acervo | Biblioteca | Lê um registro de material, sem alterar estoque | Material existente | UUID do material, por exemplo da busca | Confirma formato, título e quantidades antes de agir |
| `library_create_material` | Cadastrar material | Biblioteca | Sem compra ou empréstimo | Título e categoria. Disponível ≤ total | Nenhuma | Incorpora uma referência e suas quantidades ao catálogo |
| `library_update_material` | Corrigir cadastro ou total | Biblioteca | Parcial, sem editar diretamente o disponível | Material existente e total ≥ disponível | UUID do material | Mantém dados do acervo coerentes com a circulação |
| `library_delete_material` | Excluir material | Biblioteca | Exclusão permanente | Nenhum empréstimo vinculado, inclusive histórico | UUID do material. Vínculos ajudam a avaliar a exclusão | Retira registros sem romper o histórico de empréstimos |
| `library_list_loans` | Pesquisar empréstimos | Biblioteca | Somente leitura | Filtros opcionais de usuário, material e estado | UUID do material se filtrado por ele | Identifica vínculos, prazos e pendências |
| `library_get_loan` | Consultar um empréstimo | Biblioteca | Sem devolução ou cancelamento | Empréstimo existente | UUID do empréstimo | Identifica material, usuário, prazo e estado da operação |
| `library_create_loan` | Registrar empréstimo e baixar uma unidade | Biblioteca | Um material por operação | Usuário textual, material existente com estoque e vencimento futuro | UUID do material. Estoque observado orienta a decisão, API revalida | Liga usuário, prazo e exemplar disponível |
| `library_return_loan` | Registrar devolução e repor unidade | Biblioteca | Sem cancelar o empréstimo | ACTIVE ou OVERDUE e reposição dentro do total | UUID do empréstimo. Estado orienta elegibilidade | Registra a data de retorno e libera a unidade |
| `library_cancel_loan` | Cancelar e repor unidade | Biblioteca | Sem registrar devolução | ACTIVE e reposição dentro do total | UUID do empréstimo | Corrige a circulação preservando o registro cancelado |
| `library_list_solicitations` | Pesquisar pedidos de aquisição | Biblioteca | Somente leitura | Filtros opcionais de estado, setor e solicitante | Nenhuma | Localiza demandas por origem e andamento |
| `library_get_solicitation` | Consultar um pedido de aquisição | Biblioteca | Sem decisão ou compra | Pedido existente | UUID da solicitação | Recupera objeto, origem e situação do pedido |
| `library_create_solicitation` | Abrir pedido de aquisição | Biblioteca | Sem efetuar compra ou cadastrar material | Título, descrição e setor solicitante. Solicitante individual opcional | Nenhuma. Sem UUID de material | Registra em OPEN a demanda do setor de origem |
| `library_update_solicitation` | Corrigir título, descrição ou setor | Biblioteca | Sem editar solicitante ou estado por este contrato | Pedido existente | UUID da solicitação | Corrige o conteúdo ou a origem da demanda |
| `library_update_solicitation_status` | Alterar estado do pedido | Biblioteca | Apenas estado. Sem exigir passagem por todas as etapas | Pedido fora de FULFILLED, REJECTED e CANCELLED | UUID e estado atual para orientar a mudança | Registra andamento ou desfecho sem alterar o pedido |

### NAPNE · 11 ferramentas

[Descrições](../mcp-server/src/modules/napne/tools/descriptions.ts) · Serviços de [tecnologias](../academic-platform/apps/napne/src/modules/technologies/technologies.service.ts) e [pedidos e acompanhamentos](../academic-platform/apps/napne/src/modules/requests/requests.service.ts).

| Ferramenta | Finalidade | Setor | Limite | Dependência real | Informação anterior | Contribuição institucional |
|---|---|---|---|---|---|---|
| `napne_list_technologies` | Buscar tecnologias assistivas | NAPNE | Consulta sem alocação | Filtros opcionais de nome, tipo e estado | Nenhuma | Identifica recursos e disponibilidade para apoio |
| `napne_get_technology` | Inspecionar tecnologia | NAPNE | Sem reservar unidades | Tecnologia existente | UUID da tecnologia | Confirma características, quantidades e estado do recurso |
| `napne_create_technology` | Cadastrar recurso assistivo | NAPNE | Sem abrir pedido de apoio | Nome, descrição e tipo. Disponível ≤ total | Nenhuma | Inclui um recurso no inventário de apoio |
| `napne_update_technology` | Ajustar cadastro, quantidades ou estado | NAPNE | Parcial, sem modificar pedidos | Recurso existente e quantidades finais coerentes | UUID da tecnologia | Atualiza a visão de disponibilidade e manutenção |
| `napne_delete_technology` | Remover recurso | NAPNE | Exclusão permanente | Tecnologia existente sem pedidos associados | UUID da tecnologia | Remove o recurso preservando referências dos pedidos |
| `napne_list_requests` | Pesquisar pedidos de apoio | NAPNE | Consulta sem mudar prioridade ou estado | Filtros opcionais de estado, prioridade, categoria, solicitante e tecnologia | UUID da tecnologia se usado como filtro | Identifica demandas, recursos associados e quantidade de acompanhamentos |
| `napne_get_request` | Consultar pedido com histórico | NAPNE | Sem executar o atendimento | Pedido existente | UUID do pedido | Reúne demanda, recurso associado e ações registradas |
| `napne_create_request` | Abrir pedido de acessibilidade | NAPNE | Sem alocar tecnologia ou concluir atendimento | Título, descrição e categoria. Tecnologia deve existir se vinculada | UUID da tecnologia apenas quando associada | Registra em OPEN a necessidade e a prioridade para acompanhamento |
| `napne_update_request_status` | Atualizar estado de atendimento | NAPNE | Sem registrar acompanhamento ou mudar tecnologia | Pedido fora de COMPLETED e CANCELLED | UUID do pedido e estado atual para orientar a mudança | Registra o progresso ou encerramento da demanda |
| `napne_create_follow_up` | Documentar uma ação | NAPNE | Sem alterar o estado do pedido | Pedido existente e descrição da ação | UUID do pedido | Acrescenta ação, resultado e responsável quando informados |
| `napne_list_follow_ups` | Consultar acompanhamentos por data | NAPNE | Somente leitura | Pedido existente | UUID do pedido | Permite reconstruir o histórico do atendimento |

### NEABI · 10 ferramentas

[Descrições](../mcp-server/src/modules/neabi/tools/descriptions.ts) · Serviços de [projetos](../academic-platform/apps/neabi/src/modules/projects/projects.service.ts) e [eventos](../academic-platform/apps/neabi/src/modules/events/events.service.ts) · [Regra de exclusão do projeto](../academic-platform/apps/neabi/prisma/migrations/20261204203120_create_initial_tables/migration.sql#L42).

| Ferramenta | Finalidade | Setor | Limite | Dependência real | Informação anterior | Contribuição institucional |
|---|---|---|---|---|---|---|
| `neabi_list_projects` | Buscar projetos | NEABI | Consulta sem alteração | Filtros opcionais de título, tipo e estado | Nenhuma | Identifica iniciativas e seus períodos de execução |
| `neabi_get_project` | Consultar projeto com eventos | NEABI | Sem criar ou alterar eventos | Projeto existente | UUID do projeto | Reúne iniciativa e atividades associadas em ordem de início |
| `neabi_create_project` | Registrar projeto | NEABI | Sem criar evento | Título, descrição, tipo, datas válidas e fim posterior ao início | Nenhuma | Estabelece a iniciativa à qual eventos podem ser vinculados |
| `neabi_update_project` | Corrigir dados, datas ou estado | NEABI | Parcial, sem reagendar eventos | Projeto existente e período resultante válido | UUID do projeto. API considera a data mantida | Atualiza o planejamento de referência |
| `neabi_delete_project` | Excluir projeto | NEABI | Eventos associados permanecem sem vínculo | Projeto existente | UUID do projeto. Eventos associados ajudam a avaliar o efeito | Retira a iniciativa conservando seus registros de evento |
| `neabi_list_events` | Pesquisar agenda | NEABI | Somente leitura | Filtros opcionais de título, local, estado e projeto | UUID do projeto se usado como filtro | Fornece títulos, locais e horários para planejar atividades |
| `neabi_get_event` | Consultar um evento | NEABI | Retorna referência do projeto quando houver | Evento existente | UUID do evento | Confirma agenda e vínculo para quem usa os dados da atividade |
| `neabi_create_event` | Registrar evento | NEABI | Sem criar projeto, reservar local ou abrir pedido de apoio | Título, descrição, local, instantes com fuso e fim posterior. Projeto existente se associado | UUID do projeto apenas se vinculado | Registra uma agenda consultável, independente ou vinculada |
| `neabi_update_event` | Alterar dados, agenda, estado ou vínculo | NEABI | Parcial, sem editar o projeto | Evento existente, intervalo válido e projeto existente se informado | UUID do evento e, para associação, do projeto | Mantém a agenda e a relação com a iniciativa atualizadas |
| `neabi_delete_event` | Excluir evento | NEABI | Exclusão permanente, distinta de cancelamento | Evento existente | UUID do evento | Retira o registro da agenda sem excluir o projeto |

### Assistência estudantil · 10 ferramentas

[Descrições](../mcp-server/src/modules/student-assistance/tools/descriptions.ts) · Serviços de [editais](../academic-platform/apps/student-assistance/src/modules/aid-calls/aid-calls.service.ts) e [inscrições](../academic-platform/apps/student-assistance/src/modules/applications/applications.service.ts) · [Vínculo em cascata](../academic-platform/apps/student-assistance/prisma/schema.prisma#L39).

| Ferramenta | Finalidade | Setor | Limite | Dependência real | Informação anterior | Contribuição institucional |
|---|---|---|---|---|---|---|
| `assistance_list_aid_calls` | Pesquisar editais | Assistência | OPEN sozinho não comprova vigência | Filtros opcionais de título, modalidade e estado | Nenhuma | Identifica oportunidades e períodos de inscrição |
| `assistance_get_aid_call` | Consultar edital e contagem de inscrições | Assistência | Contagem sem decisão individual | Edital existente | UUID do edital | Confirma período, estado e volume de inscrições |
| `assistance_create_aid_call` | Cadastrar edital | Assistência | Sem inscrever estudantes | Título, modalidade e datas com encerramento posterior à abertura | Nenhuma | Registra oportunidade e janela de inscrição |
| `assistance_update_aid_call` | Corrigir edital ou período | Assistência | Parcial, sem decidir inscrições | Edital existente e intervalo final válido | UUID do edital. API considera a data mantida | Atualiza as condições de inscrição consultáveis |
| `assistance_delete_aid_call` | Excluir edital | Assistência | Exclusão permanente em cascata das inscrições | Edital existente | UUID do edital. Contagem ajuda a dimensionar impacto | Retira a oportunidade e as inscrições vinculadas |
| `assistance_submit_application` | Registrar inscrição | Assistência | Sem aprovar ou avaliar elegibilidade | Edital OPEN, instante no período inclusivo e nenhuma inscrição não cancelada do estudante no edital | UUID do edital e identificador textual do estudante. API verifica histórico | Cria a inscrição SUBMITTED ligada ao edital |
| `assistance_list_call_applications` | Listar inscrições por edital | Assistência | Somente leitura | Edital existente e filtro opcional de estado | UUID do edital | Permite acompanhar a demanda de uma seleção |
| `assistance_list_student_applications` | Listar inscrições por estudante | Assistência | Consulta sem decisão | Identificador textual do estudante e filtro opcional de estado | Nenhuma se o identificador já foi informado | Reúne histórico e referências de editais do estudante |
| `assistance_get_application` | Inspecionar uma inscrição | Assistência | Sem mudar o resultado | Inscrição existente | UUID da inscrição | Reúne o registro individual e o edital correspondente |
| `assistance_update_application_status` | Registrar aprovação, rejeição ou cancelamento | Assistência | Sem alterar o edital ou calcular mérito | Estado atual SUBMITTED. Destino APPROVED, REJECTED ou CANCELLED | UUID da inscrição e estado atual para orientar a mudança | Registra o resultado individual da análise ou cancelamento |

## Exemplos aprovados

Os textos permanecem em inglês como o catálogo. As anotações em português são externas à descrição. Os vínculos são condicionais. Nenhum exemplo prescreve uma sequência fixa de ferramentas.

### library_create_solicitation

```text
Register a new purchase solicitation with the institutional library on behalf of the sector requesting materials.

Give the solicitation a title and a description, each at least 3 characters long. Identify the requesting sector with at least 1 character. This field identifies where the demand originated. The optional requester ID identifies the person making the request.

The library records the solicitation as OPEN. The sector and the library can refer to the same request to track its progress. This operation creates the request only. It does not purchase materials, update an existing solicitation or delete one.
```

**Comunicação** — título e descrição expressam a necessidade. **Coordenação** — o setor demandante identifica a origem e a Biblioteca registra o pedido. **Cooperação** — o pedido aberto serve de referência para acompanhar a aquisição. [Contrato](../mcp-server/src/modules/library/dto/create-solicitation.dto.ts) e [referência detailed](../mcp-server/src/modules/library/tools/descriptions.ts#L526).

### napne_create_request

```text
Register a new accessibility support request with NAPNE (Center for Assistance to People with Special Needs) so the need can be tracked by the center.

Provide a title and a description of at least 3 characters each. Use a category of at least 1 character to identify the kind of support needed. The requester ID is optional. Priority may be LOW, MEDIUM, HIGH or URGENT and defaults to MEDIUM.

If the request concerns a specific assistive technology, use its UUID from the NAPNE inventory. The link is optional. An unknown technology ID causes the request to fail.

NAPNE records the request as OPEN. The record connects the stated need with any linked resource for follow-up. Creating the request does not allocate equipment, update an existing request or delete one.
```

**Comunicação** — o texto e a categoria caracterizam o apoio. **Coordenação** — o NAPNE recebe a demanda e o UUID só é necessário para vincular tecnologia. **Cooperação** — o pedido relaciona necessidade e recurso para acompanhamento, sem prometer alocação. [Contrato](../mcp-server/src/modules/napne/dto/create-request.dto.ts) e [referência detailed](../mcp-server/src/modules/napne/tools/descriptions.ts#L307).

### neabi_create_event

```text
Register a new institutional event organized or managed by NEABI (Center for Afro-Brazilian and Indigenous Studies). The event record gives people planning related activities a common reference for the schedule and location of a meeting, lecture, workshop or cultural activity.

Provide a title, description and location, each at least 3 characters long. Give both the start and end as ISO 8601 datetimes with a timezone offset so the schedule identifies the same instants for everyone using the record.

An event can stand alone. If it belongs to a research, extension, teaching or integrated project, use the UUID of that existing NEABI project to link the event to the corresponding initiative.

The optional status describes the event's stage. Use PLANNED, IN_PROGRESS, PENDING, COMPLETED or CANCELLED. If omitted, the status defaults to PLANNED.

This operation creates the event record. It does not change the associated project, update an existing event or delete one.
```

**Comunicação** — título, contexto, local e horários identificam a atividade. **Coordenação** — NEABI responde pelo registro e o vínculo usa a identidade do projeto correspondente, quando aplicável. **Cooperação** — a agenda é uma referência reutilizável para planejar outras atividades. [Contrato](../mcp-server/src/modules/neabi/dto/create-event.dto.ts) e [referência detailed](../mcp-server/src/modules/neabi/tools/descriptions.ts#L291).

## Controle da comparação

O limite aprovado é de ±10% sobre os caracteres de cada descrição `detailed` após normalizar sequências de espaços em branco e remover espaços nas pontas. Nos 46 pares, o maior desvio absoluto foi de 8,48% (`neabi_delete_event`). A soma dos comprimentos normalizados é 32.551 em `detailed` e 31.942 em `coordinated` (−1,87%). O controle é individual. Uma descrição longa não compensa outra curta.

Os três exemplos mantêm os parágrafos aprovados. As outras descrições reaproveitam as listas de campos e restrições da referência quando cabível. A contagem de palavras inclui marcadores isolados. Caracteres e palavras não equivalem a tokens. Considere também os tokens de entrada da Sprint 7 e a diferença de formatação ao interpretar resultados.

| Ferramenta | Palavras em detailed | Palavras coordinated | Caracteres em detailed | Caracteres coordinated | Variação de caracteres |
|---|---:|---:|---:|---:|---:|
| `library_create_solicitation` | 93 | 96 | 651 | 618 | −5,1% |
| `napne_create_request` | 126 | 129 | 815 | 766 | −6,0% |
| `neabi_create_event` | 158 | 151 | 1055 | 971 | −8,0% |

### Evidências que limitam a interpretação

- [O PATCH da solicitação](../mcp-server/src/modules/library/dto/update-solicitation.dto.ts#L5) exclui `requesterId`. As descrições [moderate e detailed](../mcp-server/src/modules/library/tools/descriptions.ts#L563) sugerem edição desse campo. Preservar os tratamentos históricos implica registrar essa divergência. Não instruir o agente a enviar um campo rejeitado.
- [Criação](../mcp-server/src/modules/neabi/dto/create-project.dto.ts#L14) e [edição](../mcp-server/src/modules/neabi/dto/update-project.dto.ts#L5) de projeto admitem status. A descrição detalhada da edição omite esse parâmetro. A [regra de intervalos](../mcp-server/src/modules/neabi/date-range.ts) exige fim posterior ao início. Não adicionar dicas exclusivas de validação a um tratamento sem registrar a assimetria.
- Os estados finais impedem mudanças de estado nos serviços de solicitações e pedidos. Os serviços não exigem toda a sequência ilustrada em `detailed`. Uma consulta prévia é uma maneira de obter dados, sem impor uma chamada a mais ao agente.
- [A listagem de projetos](../mcp-server/src/modules/neabi/tools/descriptions.ts#L6) e [a listagem de inscrições de um edital](../mcp-server/src/modules/student-assistance/tools/descriptions.ts) já contêm linguagem de coordenação em `detailed`. O contraste proposto é a explicitação sistemática de responsabilidades e dependências. Não assumir ausência total desses elementos na linha de base.
- Os testes automáticos podem comparar o contrato registrado, nomes, parâmetros, anotações e delegação ao cliente. A equivalência semântica essencial exige revisão de cada par. Anotações MCP são indicativos de comportamento e não comprovam por si só permissões na API.

### Controles aplicados e limitações

A [suíte de equivalência](../mcp-server/test/treatments.spec.ts) recarrega os módulos para cada tratamento, compara os contratos registrados, verifica o encaminhamento ao cliente simulado e controla o comprimento normalizado. Verifica ainda literais como enumerações, números e formatos de data. As três referências históricas permanecem no [manifesto](src/benchmark/manifest.json). A igualdade de contratos não prova equivalência semântica.

A versão coordenada respeita a exclusão de `requesterId` do PATCH de solicitação. Nas exclusões de projeto e edital, explicita as consequências das chaves estrangeiras documentadas na matriz. Os textos históricos são menos específicos. Essas diferenças devem ser consideradas ao interpretar as três operações. As informações da matriz sobre validações de datas e status descrevem o domínio, mesmo quando não detalhadas no texto de ambos os tratamentos.

Para cada linha, interprete a finalidade e os dados transmitidos como comunicação, o responsável e as dependências como coordenação e o uso do registro como cooperação. O tratamento não modifica o fluxo das APIs e não introduz vínculos automáticos entre setores.
