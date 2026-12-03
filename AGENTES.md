# Camada funcional de agentes do Nexus

Esta etapa implementa a equipe digital, a hierarquia, a orquestração durável e a auditoria. Ela
preserva clientes, prospecção, projetos, tarefas, financeiro e autenticação.

As novas telas são:

- `/` — Painel principal, preservando resumo financeiro e operacional;
- `/office` — escritório virtual modular com cinco salas e estados reais dos agentes;
- `/agents` — Equipe em organograma, Hierarquia pesquisável e Operação diária;
- `/agent-editor` — editor de perfis, ferramentas, limites, sala e instruções;
- `/agent-creator` — criador em Modelo → Aparência → Função → Revisão, com avatar vetorial original, prévia frente/lado/costas e estados;
- `/prospecting?tab=pipeline` — Kanban com ficha lateral de consentimento, próxima ação, serviço e demo.

A cena usa arte vetorial original em CSS/SVG, sem sprites copiados, e não exibe “trabalhando” sem
execução real. Aparência, sala e comunicação ficam estruturadas no perfil do agente.

## Como o expediente funciona

1. O proprietário autenticado digita `podem iniciar` na rota **/agents** (ou usa a autorização
   explícita no painel). O comando também é aceito como `pode iniciar`.
2. O motor cria um `OfficeRun` diário, registra o evento `office.authorized` e executa de verdade o
   planejamento do Coordenador Geral. O plano contém fatos observados, hipóteses, sugestões,
   prioridades, bloqueios, limites e critérios de aceite.
3. O Coordenador delega frentes aos líderes com contexto e critérios de aceite. Cada transferência
   gera um evento `handoff.created`.
4. Líderes delegam tarefas pequenas aos especialistas. A fila é persistida no workspace sincronizado
   e processada em segundo plano enquanto o expediente está autorizado.
5. `parem` (ou a pausa manual) muda o expediente para `paused`, transita os agentes para `paused`,
   pausa tarefas em execução e impede novas reservas/execuções externas. O histórico é preservado.
6. **Encerrar** fecha o dia, expira aprovações pendentes, cria o resumo do expediente e mantém as
   tarefas e execuções para auditoria. Uma nova execução exige nova autorização diária.

A autorização vale apenas para o dia local (`YYYY-MM-DD`). Ao abrir o app em outro dia, autorizações
antigas são encerradas automaticamente.

## Hierarquia implementada

- Coordenador Geral
  - Líder de Prospecção → Pesquisador de Oportunidades, Agente de Relacionamento
  - Líder de Produto e Design → Analista de Soluções, Designer Sênior
  - Líder Técnico → Arquiteto de Software, Desenvolvedor, Especialista em Automações
  - Líder de Qualidade → Analista de Segurança, Agente de Testes e Entrega

Cada agente tem identificador, nome, cargo, nível, especialidade, prompt de sistema versionado,
ferramentas permitidas, permissões, limites de tempo/tentativas/custo e áreas de revisão. O catálogo
está em `src/lib/agents/catalog.ts`.

## Estados

Estados possíveis: `sleeping`, `available`, `working`, `in_meeting`, `awaiting_approval`, `blocked`,
`paused`.

Transições são validadas em `src/lib/agents/catalog.ts` (`AGENT_STATE_TRANSITIONS`) e aplicadas por
`src/lib/agents/engine.ts`. Toda mudança gera um `AgentEvent` com sequência, ator, tarefa e motivo.
Um agente nunca aparece como `working` sem uma `AgentExecution` em estado `running` correspondente;
a rotina de recuperação transforma execuções interrompidas em `timed_out` e bloqueia/pausa a tarefa.

## Fila durável

O workspace agora contém:

- `officeRuns` — autorização diária, pausa, retomada e encerramento;
- `agentPlans` — plano diário e resumo;
- `agentTasks` — origem, agente, entrada, estado, prioridade, prazo, dependências, tentativas, custo,
  resultado e evidências;
- `agentExecutions` — cada tentativa real, com prompt versionado, ferramentas, custo e resultado;
- `agentApprovals` — decisões obrigatórias do proprietário;
- `agentEvents` — auditoria append-only;
- `agentStates` — estado operacional por agente;
- `agentMeetings` — coordenação real entre agentes;
- `agentPolicies` — limites, orçamento e critérios de pesquisa.

Tudo é sincronizado pelo mecanismo existente de `nexus_workspaces`. O executor evita duplicação com
chaves de idempotência por tarefa e usa Web Locks entre abas quando disponível.

## Aprovações obrigatórias

O motor cria uma aprovação com ação exata, destinatário, dados usados, efeito, risco e carga útil:

- primeiro contato externo e campanhas;
- proposta comercial;
- preço/prazo;
- acesso a produção ou dados sensíveis;
- publicação/entrega final;
- cobrança;
- custo acima do limite da tarefa ou do dia.

Sem decisão do proprietário, a tarefa fica em `awaiting_approval` e nenhuma ação externa roda.
Rejeições exigem justificativa e cancelam a tarefa. Aprovações pendentes expiram no encerramento.

## Integrações reais

### Google Places

O Pesquisador usa a função de servidor existente (`GOOGLE_PLACES_API_KEY`) e importa resultados com
deduplicação por `placeId`, telefone, domínio e nome + endereço (`src/lib/prospects.ts`). O
coordenador pode receber uma lista de regiões autorizadas na política e escolhe a menos usada
recentemente; a escolha fica registrada na tarefa e no contexto do handoff. Se a chave não estiver
configurada, a tarefa bloqueia como “não configurado” e informa o proprietário.

O pipeline também aceita **cadastro manual** de oportunidade, com nome, segmento, endereço, telefone,
site, notas, fonte e consentimento em campos separados. Esse caminho não chama Google Places e não
transforma telefone público em autorização de contato.

### Ordem de desbloqueio

1. Pesquisa com Google Places ou cadastro manual.
2. Worker durável no servidor.
3. IA real com orçamento e saída estruturada.
4. Demonstrações em sandbox com preview, revisão e publicação.
5. Evolution API/WhatsApp por último.

A ausência da Evolution API não bloqueia as etapas anteriores. O endpoint de envio permanece fechado.

### WhatsApp via Evolution API v2 / Baileys

O adaptador REST está preparado em `src/lib/agents/integrations.ts` para
`EVOLUTION_API_URL`, `EVOLUTION_API_KEY` e `EVOLUTION_INSTANCE`, sempre no servidor. O endpoint de
envio permanece intencionalmente fechado por `assertDurableOutboundPolicy()` até existir reserva
atômica de aprovação/consentimento, idempotência, estado de instância, webhooks e limites por conta.
Configurar as três variáveis **não** libera mensagens. O botão manual `wa.me` continua disponível.

Quando o envio for liberado, as condições já previstas no motor são:

1. o expediente está autorizado;
2. existe consentimento `granted` registrado no prospect (com data e fonte);
3. há um modelo de mensagem;
4. há uma aprovação `approved` do proprietário para aquela tarefa.

Os modelos de mensagem só podem ser criados/editados pelo proprietário autenticado; a versão usada
(`id` e `updatedAt`) é registrada no pedido de aprovação. Sem qualquer um desses itens, a tarefa é
bloqueada. Nenhuma mensagem é simulada. Uma falha de envio não é repetida automaticamente, para
evitar duplicidade.

### Ainda não configurado

Repositório isolado, preview renderizado e runner de testes ainda não estão conectados. Por isso:

- Designer bloqueia sem preview renderizado;
- Desenvolvedor bloqueia sem repositório autorizado;
- Segurança bloqueia sem escopo de código/configuração;
- Testes bloqueiam sem ambiente executável.

A interface mostra essas capacidades como **não configurado**, nunca como agentes funcionando.

## Motor atual

O motor desta etapa é determinístico e verificável sobre dados reais. Os prompts versionados ficam
registrados em cada tarefa/execução, mas não há LLM conectado. O agente não inventa texto de cliente,
conclusão de projeto, teste aprovado ou segurança absoluta. A interface informa isso explicitamente.

## Testes

```bash
npm run test:agents
npm run test:sync
```

`tests/agents-orchestration.test.cjs` demonstra:

- criação do plano apenas com dados reais;
- delegação e transferência com critérios de aceite;
- aprovação, bloqueio e retomada;
- pausa, retomada e encerramento com preservação de histórico;
- custo acima do limite exigindo aprovação;
- reunião real mudando estados;
- recuperação de agente sem execução ativa;
- consentimento e WhatsApp não configurado;
- importação do Google Places sem duplicação;
- rotação auditável entre regiões autorizadas;
- normalização e preservação de aparência/comunicação estruturadas.
