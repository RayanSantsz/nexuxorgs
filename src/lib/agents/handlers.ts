import type {
  AgentApproval,
  AgentChildTaskDraft,
  AgentExecutionContext,
  AgentEvidence,
  AgentFact,
  AgentHypothesis,
  AgentPolicy,
  AgentStructuredResult,
  AgentSuggestion,
  AgentTaskOutcome,
  AgentToolCall,
  AgentToolId,
} from "./model";
import { AGENT_TASK_KIND_LABELS, AGENT_TOOL_BY_ID } from "./catalog";
import type { AppData, Prospect, Project } from "../types";

function websiteKindOf(prospect: Prospect): "business" | "social" | "none" {
  const kind = prospect.place?.websiteKind;
  if (kind === "business" || kind === "social" || kind === "none") return kind;
  if (prospect.place?.website) {
    const raw = prospect.place.website.trim();
    try {
      const host = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`).hostname
        .toLowerCase()
        .replace(/^www\./, "");
      if (
        [
          "instagram.com",
          "facebook.com",
          "fb.com",
          "tiktok.com",
          "linkedin.com",
          "linktr.ee",
          "beacons.ai",
          "bio.link",
          "solo.to",
          "lnk.bio",
          "youtube.com",
          "youtu.be",
        ].some((domain) => host === domain || host.endsWith(`.${domain}`))
      ) {
        return "social";
      }
      return "business";
    } catch {
      return "none";
    }
  }
  return prospect.tags.includes("tem site") ? "business" : "none";
}

function id(prefix: string): string {
  const random =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
  return `${prefix}:${random}`;
}

function evidence(
  now: string,
  kind: AgentEvidence["kind"],
  label: string,
  reference: string,
  details?: string,
): AgentEvidence {
  return {
    id: id("evidence"),
    kind,
    label,
    reference,
    capturedAt: now,
    details,
  };
}

function toolCall(
  now: string,
  toolId: AgentToolId,
  status: AgentToolCall["status"],
  inputSummary: string,
  outputSummary?: string,
  errorCode?: string,
): AgentToolCall {
  return {
    id: id("tool"),
    toolId,
    status,
    startedAt: now,
    finishedAt: now,
    inputSummary,
    outputSummary,
    errorCode,
  };
}

function allowedError(agent: AgentExecutionContext["agent"], toolId: AgentToolId): string | null {
  if (agent.allowedTools.includes(toolId)) return null;
  return `A ferramenta ${AGENT_TOOL_BY_ID[toolId]?.label || toolId} não está permitida para ${agent.name}.`;
}

function baseResult(
  summary: string,
  facts: AgentFact[],
  hypotheses: AgentHypothesis[],
  suggestions: AgentSuggestion[],
  data?: Record<string, unknown>,
): AgentStructuredResult {
  return { summary, facts, hypotheses, suggestions, data };
}

function blockedOutcome(
  summary: string,
  blockedReason: string,
  facts: AgentFact[],
  toolCalls: AgentToolCall[],
  evidenceList: AgentEvidence[],
  suggestions: AgentSuggestion[] = [],
): AgentTaskOutcome {
  return {
    status: "blocked",
    result: baseResult(
      summary,
      facts,
      [],
      suggestions.length > 0
        ? suggestions
        : [
            {
              statement:
                "Fornecer a informação ou configurar a integração indicada antes de retomar esta tarefa.",
              requiresApproval: false,
            },
          ],
    ),
    evidence: evidenceList,
    toolCalls,
    blockedReason,
  };
}

function normalizeWhatsAppPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 10 || digits.length === 11) return `55${digits}`;
  return digits;
}

function placeOf(data: AppData, prospect: Prospect) {
  return prospect.place;
}

function prospectClient(data: AppData, prospect: Prospect) {
  return data.clients.find((client) => client.id === prospect.clientId);
}

function prospectDisplayName(data: AppData, prospect: Prospect): string {
  const place = placeOf(data, prospect);
  const client = prospectClient(data, prospect);
  return place?.name || client?.company || client?.name || "Estabelecimento";
}

function projectFor(data: AppData, projectId: string): Project | undefined {
  return data.projects.find((project) => project.id === projectId);
}

function childTask(
  ctx: AgentExecutionContext,
  input: {
    agentId: string;
    kind: AgentChildTaskDraft["kind"];
    title: string;
    suffix: string;
    description?: string;
    input: Record<string, unknown>;
    priority: AgentChildTaskDraft["priority"];
    acceptanceCriteria: string[];
    handoffContext: string;
    maxAttempts?: number;
  },
): AgentChildTaskDraft {
  return {
    agentId: input.agentId,
    kind: input.kind,
    title: input.title,
    description: input.description,
    input: {
      ...input.input,
      parentTaskId: ctx.task.id,
      planId: ctx.task.planId,
    },
    priority: input.priority,
    dependsOnTaskIds: [ctx.task.id],
    acceptanceCriteria: input.acceptanceCriteria,
    handoffContext: input.handoffContext,
    idempotencyKey: `${ctx.task.id}:${input.kind}:${input.suffix}`,
    maxAttempts: input.maxAttempts,
  };
}

function duplicateGroups(data: AppData): Array<{ key: string; prospects: string[] }> {
  const groups = new Map<string, string[]>();
  for (const prospect of data.prospects) {
    const place = prospect.place;
    const phone = String(place?.phone || "").replace(/\D/g, "");
    const domain = (() => {
      const raw = String(place?.website || "").trim();
      if (!raw) return "";
      try {
        return new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`).hostname
          .toLowerCase()
          .replace(/^www\./, "");
      } catch {
        return "";
      }
    })();
    const keys = [
      `place:${prospect.placeId}`,
      phone.length >= 10 ? `phone:${phone}` : "",
      domain ? `domain:${domain}` : "",
    ].filter(Boolean);
    for (const key of keys) {
      const list = groups.get(key) || [];
      list.push(prospect.id);
      groups.set(key, list);
    }
  }
  return Array.from(groups.entries())
    .filter(([, prospects]) => prospects.length > 1)
    .map(([key, prospects]) => ({ key, prospects }));
}

function researchRegionsFor(policy: AgentPolicy): string[] {
  const configured = policy.researchRegions.length
    ? policy.researchRegions
    : [policy.researchLocation].filter(Boolean);
  return Array.from(new Set(configured.map((region) => region.trim()).filter(Boolean)));
}

function chooseResearchRegion(data: AppData, policy: AgentPolicy): string {
  const regions = researchRegionsFor(policy);
  if (regions.length <= 1) return regions[0] || "";
  const lastUse = new Map<string, string>();
  for (const task of data.agentTasks) {
    if (task.kind !== "prospect.research") continue;
    const region = String(task.input["location"] || "");
    if (!region) continue;
    const previous = lastUse.get(region) || "";
    if (task.createdAt > previous) lastUse.set(region, task.createdAt);
  }
  return [...regions].sort((a, b) => {
    const aTime = lastUse.get(a) || "";
    const bTime = lastUse.get(b) || "";
    return aTime.localeCompare(bTime) || a.localeCompare(b);
  })[0]!;
}

function prospectConfidence(prospect: Prospect): "low" | "medium" | "high" {
  const place = prospect.place;
  const signals = [
    Boolean(place?.address),
    Boolean(place?.phone),
    Boolean(place?.category),
    Boolean(place?.website),
    Boolean(place?.rating !== null && place?.rating !== undefined),
    Boolean((place?.openingHours || []).length > 0),
  ].filter(Boolean).length;
  if (signals >= 5) return "high";
  if (signals >= 3) return "medium";
  return "low";
}

function approvalBodyBody(approval: AgentApproval): Record<string, unknown> {
  return approval.payload && typeof approval.payload === "object" ? approval.payload : {};
}

/* -------------------------------------------------------------------------- */
/* Area planning                                                               */
/* -------------------------------------------------------------------------- */

function planProspecting(ctx: AgentExecutionContext): AgentTaskOutcome {
  const { data, task, policy, now, agent } = ctx;
  const toolCalls: AgentToolCall[] = [
    toolCall(
      now,
      "workspace.read",
      "succeeded",
      "Leitura de oportunidades, clientes e modelos",
      `${data.prospects.length} oportunidade(s), ${data.messageTemplates.length} modelo(s)`,
    ),
  ];
  const evidenceList: AgentEvidence[] = [
    evidence(now, "data", "Pipeline de prospecção", `prospects:${data.prospects.length}`),
  ];
  const open = data.prospects.filter(
    (prospect) => prospect.stage === "new" || prospect.stage === "researching",
  );
  const contactable = data.prospects.filter(
    (prospect) =>
      prospect.stage === "contact_authorized" ||
      prospect.stage === "contacted" ||
      prospect.stage === "responded" ||
      prospect.stage === "demo" ||
      prospect.stage === "qualified" ||
      prospect.stage === "proposal",
  );
  const consented = data.prospects.filter(
    (prospect) => prospect.consentStatus === "granted" && !prospect.optOutAt,
  );
  const duplicates = duplicateGroups(data);
  const regions = researchRegionsFor(policy);
  const researchConfigured = policy.researchQuery.trim().length >= 2 && regions.length > 0;
  const nextResearchRegion = chooseResearchRegion(data, policy);
  const noWebsite = data.prospects.filter((prospect) => websiteKindOf(prospect) !== "business");
  const childTasks: AgentChildTaskDraft[] = [];

  if (open.length > 0) {
    childTasks.push(
      childTask(ctx, {
        agentId: "prospecting-researcher",
        kind: "prospect.qualify",
        title: `Qualificar ${open.length} oportunidade(s)`,
        suffix: "qualify",
        input: { prospectIds: open.slice(0, 12).map((prospect) => prospect.id) },
        priority: "high",
        acceptanceCriteria: [
          "Cada ficha deve conter fonte, sinais objetivos e nível de confiança.",
          "Separar fatos de inferências.",
          "Não iniciar contato.",
        ],
        handoffContext: `O líder encontrou ${open.length} oportunidade(s) aguardando qualificação e ${duplicates.length} grupo(s) com possível duplicidade. Analisar somente os dados internos e do Google Places já importados.`,
      }),
    );
  }

  if (policy.allowAgentResearch && researchConfigured) {
    childTasks.push(
      childTask(ctx, {
        agentId: "prospecting-researcher",
        kind: "prospect.research",
        title: "Pesquisar novas oportunidades no Google Places",
        suffix: "research",
        input: {
          query: policy.researchQuery,
          location: nextResearchRegion,
          radiusMeters: policy.researchRadiusMeters,
          pageSize: policy.researchPageSize,
        },
        priority: open.length < 5 ? "high" : "medium",
        acceptanceCriteria: [
          "Usar a integração oficial do Google Places.",
          "Importar somente com deduplicação por placeId, telefone, domínio ou nome + endereço.",
          "Registrar a fonte de cada oportunidade.",
        ],
        handoffContext: `Pesquisar "${policy.researchQuery}" em "${nextResearchRegion}" com raio de ${policy.researchRadiusMeters}m. Região escolhida por rotação auditável entre as regiões autorizadas. O pipeline atual tem ${data.prospects.length} oportunidade(s).`,
        maxAttempts: 1,
      }),
    );
  }

  const drafts = contactable
    .filter((prospect) => consented.some((item) => item.id === prospect.id))
    .slice(0, 3);
  for (const prospect of drafts) {
    childTasks.push(
      childTask(ctx, {
        agentId: "relationship-agent",
        kind: "outreach.draft",
        title: `Preparar abordagem para ${prospectDisplayName(data, prospect)}`,
        suffix: `outreach:${prospect.id}`,
        input: { prospectId: prospect.id },
        priority: "high",
        acceptanceCriteria: [
          "Usar somente fatos verificados e modelo existente.",
          "O envio exige aprovação do proprietário.",
          "Não prometer preço ou prazo não aprovado.",
        ],
        handoffContext: `Oportunidade ${prospect.id} está em "${prospect.stage}" com consentimento registrado. Preparar rascunho, nunca envio direto.`,
      }),
    );
  }

  const facts: AgentFact[] = [
    {
      statement: `${open.length} oportunidade(s) em pesquisa ou novas; ${contactable.length} em conversa; ${consented.length} com consentimento para WhatsApp.`,
      evidence: [`prospects:${data.prospects.map((prospect) => prospect.id).join(",") || "none"}`],
    },
    {
      statement: `${noWebsite.length} oportunidade(s) sem site próprio confirmado nos dados importados.`,
      evidence: noWebsite.slice(0, 20).map((prospect) => `prospect:${prospect.id}`),
    },
    {
      statement: `${duplicates.length} grupo(s) de possível duplicidade encontrados por placeId, telefone ou domínio.`,
      evidence: duplicates.map((group) => group.key),
    },
  ];
  const hypotheses: AgentHypothesis[] = [];
  if (noWebsite.length > 0) {
    hypotheses.push({
      statement:
        "A ausência de site próprio pode indicar oportunidade de presença digital; isso ainda é hipótese, não diagnóstico do negócio.",
      confidence: "medium",
      basis: noWebsite.slice(0, 8).map((prospect) => `prospect:${prospect.id}`),
    });
  }
  const suggestions: AgentSuggestion[] = [
    {
      statement:
        "Priorizar qualificação e correção de cadastros antes de qualquer contato externo.",
      requiresApproval: false,
    },
  ];
  if (!researchConfigured) {
    suggestions.push({
      statement:
        "Definir segmento e região na política operacional para habilitar pesquisa real no Google Places.",
      requiresApproval: false,
    });
  }
  if (contactable.length > 0 && data.messageTemplates.length === 0) {
    suggestions.push({
      statement: "Criar um modelo de mensagem antes de preparar uma abordagem.",
      requiresApproval: false,
    });
  }
  if (contactable.length > 0 && consented.length === 0) {
    suggestions.push({
      statement:
        "Registrar consentimento de contato por WhatsApp antes de solicitar envio automatizado.",
      requiresApproval: false,
    });
  }
  if (data.prospects.length === 0 && !researchConfigured) {
    const outcome = blockedOutcome(
      "Prospecção sem dados e sem critérios de pesquisa.",
      "Pesquisa não configurada: informe segmento e região na política operacional.",
      facts,
      toolCalls,
      evidenceList,
      [
        {
          statement:
            "Configurar segmento, região e raio de pesquisa. O agente não inventa oportunidades.",
          requiresApproval: false,
        },
      ],
    );
    return outcome;
  }

  return {
    status: "done",
    result: baseResult(
      `Líder de Prospecção revisou ${data.prospects.length} oportunidade(s) e delegou ${childTasks.length} tarefa(s) à equipe.`,
      facts,
      hypotheses,
      suggestions,
      {
        delegated: childTasks.length,
        duplicateGroups: duplicates,
      },
    ),
    evidence: evidenceList,
    toolCalls,
    childTasks,
  };
}

function planProduct(ctx: AgentExecutionContext): AgentTaskOutcome {
  const { data, task, now } = ctx;
  const toolCalls = [
    toolCall(
      now,
      "workspace.read",
      "succeeded",
      "Leitura de projetos, oportunidades e tarefas",
      `${data.projects.length} projeto(s), ${data.prospects.length} oportunidade(s)`,
    ),
  ];
  const evidenceList = [
    evidence(
      now,
      "data",
      "Projetos e oportunidades analisados",
      `projects:${data.projects.length}`,
    ),
  ];
  const reviewProjects = data.projects.filter((project) => project.status === "review");
  const contactable = data.prospects.filter(
    (prospect) =>
      (prospect.stage === "contact_authorized" ||
        prospect.stage === "responded" ||
        prospect.stage === "demo" ||
        prospect.stage === "qualified") &&
      String(prospect.notes || "").trim().length > 0,
  );
  const childTasks: AgentChildTaskDraft[] = [];
  for (const project of reviewProjects.slice(0, 3)) {
    childTasks.push(
      childTask(ctx, {
        agentId: "senior-designer",
        kind: "design.review",
        title: `Revisar interface de ${project.name}`,
        suffix: `design:${project.id}`,
        input: { projectId: project.id },
        priority: "high",
        acceptanceCriteria: [
          "Somente aprovar com preview renderizado e inspecionado.",
          "Apontar problemas concretos de consistência, legibilidade e acessibilidade.",
          "Registrar evidência da versão avaliada.",
        ],
        handoffContext: `Projeto ${project.name} está em revisão. Sem preview anexado, a revisão deve bloquear em vez de aprovar.`,
      }),
    );
  }
  for (const prospect of contactable.slice(0, 3)) {
    childTasks.push(
      childTask(ctx, {
        agentId: "solutions-analyst",
        kind: "scope.draft",
        title: `Estruturar escopo de ${prospectDisplayName(data, prospect)}`,
        suffix: `scope:${prospect.id}`,
        input: { prospectId: prospect.id },
        priority: "high",
        acceptanceCriteria: [
          "Basear o escopo nas notas reais da conversa.",
          "Formular perguntas quando faltar informação.",
          "Não criar projeto contratado sem confirmação comercial.",
        ],
        handoffContext: `Oportunidade ${prospect.id} tem notas de conversa. Preparar briefing e até três opções proporcionais, usando o catálogo real de serviços.`,
      }),
    );
  }
  const facts: AgentFact[] = [
    {
      statement: `${reviewProjects.length} projeto(s) em revisão; ${contactable.length} oportunidade(s) com notas de conversa.`,
      evidence: [
        `projects:${reviewProjects.map((project) => project.id).join(",") || "none"}`,
        `prospects:${contactable.map((prospect) => prospect.id).join(",") || "none"}`,
      ],
    },
    {
      statement: `${data.projects.filter((project) => !String(project.description || "").trim()).length} projeto(s) sem descrição/briefing registrado.`,
      evidence: ["projects:missing-description"],
    },
  ];
  const suggestions: AgentSuggestion[] = [];
  if (reviewProjects.length > 0) {
    suggestions.push({
      statement:
        "Anexar preview e evidências de build antes de solicitar revisão visual, porque o Designer não pode aprovar telas não renderizadas.",
      requiresApproval: false,
    });
  }
  if (contactable.length === 0) {
    suggestions.push({
      statement:
        "Registrar notas das conversas para permitir um escopo baseado em fatos, não em suposições.",
      requiresApproval: false,
    });
  }
  return {
    status: "done",
    result: baseResult(
      `Líder de Produto revisou a demanda e delegou ${childTasks.length} tarefa(s) à análise e ao design.`,
      facts,
      [],
      suggestions,
      { delegated: childTasks.length },
    ),
    evidence: evidenceList,
    toolCalls,
    childTasks,
  };
}

function planTech(ctx: AgentExecutionContext): AgentTaskOutcome {
  const { data, now } = ctx;
  const toolCalls = [
    toolCall(
      now,
      "workspace.read",
      "succeeded",
      "Leitura de projetos e tarefas técnicas",
      `${data.projects.length} projeto(s), ${data.tasks.filter((task) => task.status !== "done").length} tarefa(s) aberta(s)`,
    ),
  ];
  const evidenceList = [
    evidence(now, "data", "Fila técnica analisada", `projects:${data.projects.length}`),
  ];
  const planning = data.projects.filter((project) => project.status === "planning");
  const building = data.projects.filter((project) => project.status === "in_progress");
  const childTasks: AgentChildTaskDraft[] = [];
  for (const project of planning.slice(0, 3)) {
    childTasks.push(
      childTask(ctx, {
        agentId: "software-architect",
        kind: "arch.plan",
        title: `Planejar arquitetura de ${project.name}`,
        suffix: `arch:${project.id}`,
        input: { projectId: project.id },
        priority: "high",
        acceptanceCriteria: [
          "Definir módulos, dados, APIs, permissões e dependências.",
          "Registrar riscos e critérios de revisão.",
          "Não modificar produção.",
        ],
        handoffContext: `Projeto ${project.name} está em planejamento. Briefing registrado: ${String(project.description || "").trim() || "ausente"}.`,
      }),
    );
  }
  for (const project of building.slice(0, 2)) {
    const openTasks = data.tasks.filter(
      (task) => task.projectId === project.id && task.status !== "done",
    );
    if (openTasks.length === 0) continue;
    childTasks.push(
      childTask(ctx, {
        agentId: "developer",
        kind: "dev.implement",
        title: `Avaliar implementação de ${project.name}`,
        suffix: `dev:${project.id}`,
        input: { projectId: project.id, taskIds: openTasks.map((task) => task.id) },
        priority: "high",
        acceptanceCriteria: [
          "Trabalhar somente em ambiente isolado autorizado.",
          "Executar build e testes relevantes.",
          "Não publicar em produção.",
        ],
        handoffContext: `Projeto ${project.name} tem ${openTasks.length} tarefa(s) aberta(s). Sem repositório autorizado, a execução deve bloquear.`,
        maxAttempts: 1,
      }),
    );
  }
  const facts: AgentFact[] = [
    {
      statement: `${planning.length} projeto(s) em planejamento e ${building.length} em andamento.`,
      evidence: [
        `projects:${[...planning, ...building].map((project) => project.id).join(",") || "none"}`,
      ],
    },
    {
      statement: `${data.tasks.filter((task) => task.status !== "done").length} tarefa(s) humana(s) permanecem abertas e não são alteradas pelos agentes.`,
      evidence: ["tasks:read-only"],
    },
  ];
  return {
    status: "done",
    result: baseResult(
      `Líder Técnico revisou a fila e delegou ${childTasks.length} tarefa(s) de arquitetura e implementação.`,
      facts,
      [],
      [
        {
          statement:
            "Configurar repositório e preview autorizados para que desenvolvimento e testes possam executar de verdade.",
          requiresApproval: false,
        },
      ],
      { delegated: childTasks.length },
    ),
    evidence: evidenceList,
    toolCalls,
    childTasks,
  };
}

function planQuality(ctx: AgentExecutionContext): AgentTaskOutcome {
  const { data, now } = ctx;
  const toolCalls = [
    toolCall(
      now,
      "workspace.read",
      "succeeded",
      "Leitura de projetos em revisão e evidências",
      `${data.projects.filter((project) => project.status === "review").length} projeto(s) em revisão`,
    ),
  ];
  const evidenceList = [evidence(now, "data", "Projetos em revisão", "projects:review")];
  const reviewProjects = data.projects.filter((project) => project.status === "review");
  const childTasks: AgentChildTaskDraft[] = [];
  for (const project of reviewProjects.slice(0, 3)) {
    childTasks.push(
      childTask(ctx, {
        agentId: "security-analyst",
        kind: "security.review",
        title: `Revisar segurança de ${project.name}`,
        suffix: `security:${project.id}`,
        input: { projectId: project.id },
        priority: "high",
        acceptanceCriteria: [
          "Revisar autenticação, autorização, exposição de dados e segredos.",
          "Classificar achados por gravidade com evidência reproduzível.",
          "Não declarar segurança absoluta.",
        ],
        handoffContext: `Projeto ${project.name} em revisão. O escopo de código/preview deve ser verificado antes de qualquer liberação.`,
        maxAttempts: 1,
      }),
    );
    childTasks.push(
      childTask(ctx, {
        agentId: "delivery-tester",
        kind: "delivery.test",
        title: `Testar entrega de ${project.name}`,
        suffix: `test:${project.id}`,
        input: { projectId: project.id },
        priority: "high",
        acceptanceCriteria: [
          "Testar os principais caminhos do usuário e responsividade.",
          "Registrar passos, resultados e evidências.",
          "Não aprovar fluxo não testado.",
        ],
        handoffContext: `Projeto ${project.name} em revisão. Sem preview e critérios de aceite executáveis, o teste deve bloquear.`,
        maxAttempts: 1,
      }),
    );
  }
  return {
    status: "done",
    result: baseResult(
      `Líder de Qualidade delegou ${childTasks.length} revisão(ões) independente(s) para ${reviewProjects.length} projeto(s).`,
      [
        {
          statement: `${reviewProjects.length} projeto(s) em revisão exigem segurança e testes separados.`,
          evidence: reviewProjects.map((project) => `project:${project.id}`),
        },
      ],
      [],
      [
        {
          statement:
            "A liberação final depende de evidência de segurança, testes e aprovação do proprietário.",
          requiresApproval: false,
        },
      ],
      { delegated: childTasks.length },
    ),
    evidence: evidenceList,
    toolCalls,
    childTasks,
  };
}

/* -------------------------------------------------------------------------- */
/* Prospecting execution                                                       */
/* -------------------------------------------------------------------------- */

async function researchProspects(ctx: AgentExecutionContext): Promise<AgentTaskOutcome> {
  const { agent, policy, now, tools } = ctx;
  const searchPermission = allowedError(agent, "prospects.search");
  if (searchPermission) {
    return blockedOutcome("Pesquisa não executada.", searchPermission, [], [], []);
  }
  if (!policy.allowAgentResearch) {
    return blockedOutcome(
      "Pesquisa desativada pela política.",
      "A pesquisa automática está desabilitada na política operacional.",
      [],
      [],
      [],
    );
  }
  const query = String(ctx.task.input["query"] || policy.researchQuery).trim();
  const location = String(ctx.task.input["location"] || policy.researchLocation).trim();
  if (query.length < 2 || location.length < 2) {
    return blockedOutcome(
      "Critérios de pesquisa ausentes.",
      "Informe segmento e região antes de pesquisar.",
      [],
      [],
      [],
    );
  }
  const search = await tools.call("prospects.search", {
    query,
    location,
    radiusMeters: Number(ctx.task.input["radiusMeters"] || policy.researchRadiusMeters),
    pageSize: Number(ctx.task.input["pageSize"] || policy.researchPageSize),
  });
  const toolCalls = [
    toolCall(
      now,
      "prospects.search",
      search.status === "succeeded"
        ? "succeeded"
        : search.status === "not_configured"
          ? "blocked"
          : "failed",
      `Google Places: ${query} em ${location}`,
      search.summary,
      search.code,
    ),
  ];
  if (search.status === "not_configured") {
    return blockedOutcome(
      "Google Places não configurado.",
      search.summary || "A integração oficial do Google Places não está configurada no servidor.",
      [
        {
          statement: `Pesquisa solicitada para "${query}" em "${location}", mas a integração não está disponível.`,
          evidence: ["integration:google_places"],
        },
      ],
      toolCalls,
      [],
    );
  }
  if (search.status === "failed") {
    return {
      status: "failed",
      result: baseResult(
        "A pesquisa no Google Places falhou.",
        [],
        [],
        [
          {
            statement: "Revisar a cota, a chave e a conectividade do servidor.",
            requiresApproval: false,
          },
        ],
      ),
      evidence: [],
      toolCalls,
      error: search.summary,
      retryable: search.retryable !== false,
    };
  }
  const payload = search.data as { places?: unknown[]; nextPageToken?: string | null } | undefined;
  const places = Array.isArray(payload?.places) ? payload.places : [];
  const facts: AgentFact[] = [
    {
      statement: `${places.length} estabelecimento(s) retornado(s) pelo Google Places para "${query}" em "${location}".`,
      evidence: ["tool:prospects.search"],
    },
  ];
  const evidenceList: AgentEvidence[] = [
    evidence(now, "tool_output", "Resultado do Google Places", `search:${query}:${location}`),
  ];
  if (places.length === 0) {
    return {
      status: "done",
      result: baseResult(
        "Nenhum estabelecimento novo encontrado para os critérios atuais.",
        facts,
        [],
        [
          {
            statement:
              "Ajustar segmento, região ou raio se o pipeline precisar de mais oportunidades.",
            requiresApproval: false,
          },
        ],
      ),
      evidence: evidenceList,
      toolCalls,
    };
  }
  const importPermission = allowedError(agent, "prospects.import");
  if (importPermission) {
    return blockedOutcome(
      "Importação não permitida.",
      importPermission,
      facts,
      toolCalls,
      evidenceList,
    );
  }
  const imported = await tools.call("prospects.import", { places });
  toolCalls.push(
    toolCall(
      now,
      "prospects.import",
      imported.status === "succeeded" ? "succeeded" : "failed",
      `${places.length} estabelecimento(s) para importar`,
      imported.summary,
      imported.code,
    ),
  );
  if (imported.status !== "succeeded") {
    return {
      status: "failed",
      result: baseResult(
        "Falha ao importar oportunidades.",
        facts,
        [],
        [{ statement: "Revisar o armazenamento e tentar novamente.", requiresApproval: false }],
      ),
      evidence: evidenceList,
      toolCalls,
      error: imported.summary,
      retryable: true,
    };
  }
  const summary = imported.data as { imported?: number; skipped?: number } | undefined;
  facts.push({
    statement: `${summary?.imported ?? 0} oportunidade(s) nova(s) importada(s) e ${summary?.skipped ?? 0} já existente(s) atualizada(s) sem duplicação.`,
    evidence: ["tool:prospects.import"],
  });
  return {
    status: "done",
    result: baseResult(
      `Pesquisa concluída: ${summary?.imported ?? 0} nova(s) oportunidade(s), ${summary?.skipped ?? 0} duplicada(s) evitada(s).`,
      facts,
      [],
      [
        {
          statement:
            "O líder de prospecção deve revisar as novas fichas antes de qualquer abordagem.",
          requiresApproval: false,
        },
      ],
      { imported: summary?.imported ?? 0, skipped: summary?.skipped ?? 0 },
    ),
    evidence: evidenceList,
    toolCalls,
    costBrl: imported.costBrl || search.costBrl || 0,
  };
}

function qualifyProspects(ctx: AgentExecutionContext): AgentTaskOutcome {
  const { data, task, now } = ctx;
  const toolCalls = [
    toolCall(
      now,
      "prospects.audit",
      "succeeded",
      "Auditoria de fichas internas",
      "Fatos, sinais e confiança calculados",
    ),
  ];
  const requested = Array.isArray(task.input["prospectIds"])
    ? task.input["prospectIds"].filter((value): value is string => typeof value === "string")
    : [];
  const prospects = data.prospects.filter((prospect) => requested.includes(prospect.id));
  if (prospects.length === 0) {
    return blockedOutcome(
      "Nenhuma oportunidade encontrada para qualificar.",
      "A lista de oportunidades do líder está vazia ou foi removida.",
      [],
      toolCalls,
      [],
    );
  }
  const evidenceList: AgentEvidence[] = [];
  const facts: AgentFact[] = [];
  const hypotheses: AgentHypothesis[] = [];
  const opportunities = prospects.map((prospect) => {
    const place = placeOf(data, prospect);
    const websiteKind = websiteKindOf(prospect);
    const signals: string[] = [];
    if (websiteKind === "none") signals.push("Sem site próprio nos dados importados");
    if (websiteKind === "social") signals.push("Apenas perfil social como presença digital");
    if (!place?.phone) signals.push("Telefone público ausente");
    if (!place?.address) signals.push("Endereço público incompleto");
    if ((place?.openingHours || []).length === 0)
      signals.push("Horário de funcionamento não informado");
    const confidence = prospectConfidence(prospect);
    facts.push({
      statement: `${prospectDisplayName(data, prospect)}: ${signals.length} sinal(is) objetivo(s); confiança ${confidence}.`,
      evidence: [`prospect:${prospect.id}`, `place:${prospect.placeId}`],
    });
    evidenceList.push(
      evidence(
        now,
        "source",
        `Ficha de ${prospectDisplayName(data, prospect)}`,
        `Google Places:${prospect.placeId}`,
        `Estágio ${prospect.stage}`,
      ),
    );
    if (signals.includes("Sem site próprio nos dados importados")) {
      hypotheses.push({
        statement: `${prospectDisplayName(data, prospect)} pode se beneficiar de site próprio. Hipótese baseada apenas na ausência de site no Google Places.`,
        confidence: confidence === "high" ? "medium" : "low",
        basis: [`prospect:${prospect.id}`, `place:${prospect.placeId}`],
      });
    }
    return {
      id: prospect.id,
      name: prospectDisplayName(data, prospect),
      placeId: prospect.placeId,
      stage: prospect.stage,
      source: `Google Places · ${prospect.placeId}`,
      confidence,
      signals,
      hasPhone: Boolean(place?.phone),
      websiteKind,
    };
  });
  return {
    status: "done",
    result: baseResult(
      `Fichas de ${prospects.length} oportunidade(s) revisadas com fatos, sinais e confiança. Nenhum contato foi iniciado.`,
      facts,
      hypotheses,
      [
        {
          statement: "Revisar as fichas e registrar consentimento antes de qualquer abordagem.",
          requiresApproval: false,
        },
      ],
      { opportunities },
    ),
    evidence: evidenceList,
    toolCalls,
  };
}

async function draftOutreach(ctx: AgentExecutionContext): Promise<AgentTaskOutcome> {
  const { data, task, now, tools, agent, policy } = ctx;
  const prospectId = String(task.input["prospectId"] || "");
  const prospect = data.prospects.find((item) => item.id === prospectId);
  const toolCalls: AgentToolCall[] = [];
  if (!prospect) {
    return blockedOutcome(
      "Oportunidade não encontrada.",
      "A oportunidade foi removida ou não pertence a este workspace.",
      [],
      toolCalls,
      [],
    );
  }
  const place = placeOf(data, prospect);
  const client = prospectClient(data, prospect);
  const name = prospectDisplayName(data, prospect);
  const phone = String(place?.phone || client?.phone || "").trim();
  const stageAllowsContact =
    prospect.stage === "contact_authorized" ||
    prospect.stage === "contacted" ||
    prospect.stage === "responded" ||
    prospect.stage === "qualified" ||
    prospect.stage === "proposal";
  const facts: AgentFact[] = [
    {
      statement: `${name} está no estágio "${prospect.stage}" e possui telefone público ${phone ? "registrado" : "ausente"}.`,
      evidence: [`prospect:${prospect.id}`, `place:${prospect.placeId}`],
    },
    {
      statement: `Consentimento atual: ${prospect.consentStatus || "unknown"}.`,
      evidence: [`prospect:${prospect.id}`],
    },
  ];
  const evidenceList = [
    evidence(now, "source", "Cadastro da oportunidade", `prospect:${prospect.id}`),
  ];
  if (!stageAllowsContact) {
    return blockedOutcome(
      "Oportunidade ainda não qualificada para contato.",
      "A oportunidade precisa estar em conversa ou qualificada antes de uma abordagem.",
      facts,
      toolCalls,
      evidenceList,
    );
  }
  if (prospect.optOutAt) {
    return blockedOutcome(
      "Contato interrompido pelo destinatário.",
      "Há um pedido de interrupção registrado. Nenhuma mensagem pode ser preparada.",
      facts,
      toolCalls,
      evidenceList,
    );
  }
  if (prospect.consentStatus !== "granted") {
    return blockedOutcome(
      "Consentimento não registrado.",
      "O WhatsApp automatizado exige consentimento registrado para este contato.",
      facts,
      toolCalls,
      evidenceList,
      [
        {
          statement:
            "Registrar consentimento com data e fonte antes de solicitar aprovação de primeiro contato.",
          requiresApproval: true,
        },
      ],
    );
  }
  if (!phone) {
    return blockedOutcome(
      "Telefone público ausente.",
      "Não há telefone utilizável para o canal WhatsApp.",
      facts,
      toolCalls,
      evidenceList,
    );
  }
  const template = data.messageTemplates.find((item) => String(item.body || "").trim().length > 0);
  if (!template) {
    return blockedOutcome(
      "Modelo de mensagem ausente.",
      "O proprietário precisa criar um modelo de mensagem antes da abordagem.",
      facts,
      toolCalls,
      evidenceList,
    );
  }
  const body = template.body
    .replaceAll("{empresa}", name)
    .replaceAll("{categoria}", place?.category || "estabelecimento")
    .replaceAll("{endereco}", place?.address || "");
  if (body.trim().length < 10) {
    return blockedOutcome(
      "Modelo gerou mensagem vazia.",
      "O modelo não produziu um texto utilizável para esta oportunidade.",
      facts,
      toolCalls,
      evidenceList,
    );
  }
  const approved = data.agentApprovals
    .filter((approval) => approval.taskId === task.id && approval.status === "approved")
    .sort((a, b) => String(b.decidedAt || "").localeCompare(String(a.decidedAt || "")))[0];
  if (approved) {
    const permissionError = allowedError(agent, "whatsapp.send");
    if (permissionError) {
      return blockedOutcome(
        "Envio não permitido.",
        permissionError,
        facts,
        toolCalls,
        evidenceList,
      );
    }
    if (!policy.requireApprovalForExternalActions) {
      return blockedOutcome(
        "Política inválida para primeiro contato.",
        "A política do projeto exige aprovação mesmo quando a configuração geral está desativada.",
        facts,
        toolCalls,
        evidenceList,
      );
    }
    const payload = approvalBodyBody(approved);
    const approvedBody = String(payload["body"] || body);
    const to = normalizeWhatsAppPhone(String(payload["to"] || phone));
    if (to.length < 10 || to.length > 15) {
      return blockedOutcome(
        "Telefone inválido para WhatsApp.",
        "O número não está em formato internacional utilizável.",
        facts,
        toolCalls,
        evidenceList,
      );
    }
    const send = await tools.call("whatsapp.send", {
      to,
      body: approvedBody,
      idempotencyKey: task.idempotencyKey,
      approvalId: approved.id,
    });
    toolCalls.push(
      toolCall(
        now,
        "whatsapp.send",
        send.status === "succeeded"
          ? "succeeded"
          : send.status === "not_configured"
            ? "blocked"
            : "failed",
        `WhatsApp para ${name}`,
        send.summary,
        send.code,
      ),
    );
    if (send.status === "not_configured") {
      return blockedOutcome(
        "Evolution API não configurada.",
        send.summary ||
          "A Evolution API não está pronta para envio no servidor. Nenhuma mensagem foi enviada.",
        facts,
        toolCalls,
        evidenceList,
        [
          {
            statement:
              "Configurar a Evolution API e os controles duráveis de envio no servidor antes de retomar a tarefa.",
            requiresApproval: true,
          },
        ],
      );
    }
    if (send.status === "failed") {
      return {
        status: "failed",
        result: baseResult(
          "O envio pelo WhatsApp falhou. Nenhuma confirmação de entrega foi registrada.",
          facts,
          [],
          [
            {
              statement:
                "Revisar a falha antes de reenviar; mensagens externas não são repetidas automaticamente.",
              requiresApproval: true,
            },
          ],
          { approvalId: approved.id },
        ),
        evidence: evidenceList,
        toolCalls,
        error: send.summary,
        retryable: false,
      };
    }
    const result = send.data as { messageId?: string } | undefined;
    facts.push({
      statement: `Mensagem aceita pela Evolution API com identificador ${result?.messageId || "não retornado"}.`,
      evidence: [`whatsapp:${result?.messageId || "unknown"}`],
    });
    return {
      status: "done",
      result: baseResult(
        `Primeiro contato enviado para ${name} após aprovação do proprietário.`,
        facts,
        [],
        [
          {
            statement:
              "Aguardar resposta e registrar o retorno no pipeline. Não insistir após recusa.",
            requiresApproval: false,
          },
        ],
        { messageId: result?.messageId, approvalId: approved.id },
      ),
      evidence: [
        ...evidenceList,
        evidence(now, "tool_output", "Evolution API", result?.messageId || "sent"),
      ],
      toolCalls,
      costBrl: send.costBrl || 0,
    };
  }

  // No approved decision yet: create a structured approval request with the exact effect.
  const approvalDraft = {
    type: "first_contact" as const,
    title: `Primeiro contato com ${name}`,
    summary: `Enviar uma mensagem de primeiro contato pelo WhatsApp para ${name}.`,
    requestedAction: `Enviar 1 mensagem de WhatsApp para ${name} (${phone}).`,
    recipient: `${name} <${phone}>`,
    dataSummary: `Fonte: Google Places (${prospect.placeId}). Telefone público: ${phone}. Modelo: ${template.name} (${template.id}, atualizado em ${template.updatedAt}). Consentimento: ${prospect.consentStatus} registrado em ${prospect.consentRecordedAt || "data não informada"}, fonte ${prospect.consentSource || "não informada"}.`,
    effect:
      "A mensagem será enviada externamente pela Evolution API. O conteúdo não pode ser desfeito depois do envio.",
    risk: "high" as const,
    payload: {
      channel: "whatsapp",
      to: normalizeWhatsAppPhone(phone),
      body,
      prospectId: prospect.id,
      placeId: prospect.placeId,
      templateId: template.id,
      consentStatus: prospect.consentStatus,
      consentRecordedAt: prospect.consentRecordedAt,
    },
  };
  return {
    status: "awaiting_approval",
    result: baseResult(
      `Rascunho de primeiro contato preparado para ${name}. O envio está parado aguardando aprovação.`,
      facts,
      [],
      [
        {
          statement:
            "Aprovar somente se o consentimento foi realmente registrado e o texto estiver adequado.",
          requiresApproval: true,
        },
      ],
      { approval: approvalDraft },
    ),
    evidence: [
      ...evidenceList,
      evidence(now, "tool_output", "Rascunho de mensagem", template.id, body),
    ],
    toolCalls: [
      ...toolCalls,
      toolCall(
        now,
        "outreach.draft",
        "succeeded",
        `Rascunho para ${prospect.id}`,
        "Mensagem preparada sem envio",
      ),
    ],
    approval: approvalDraft,
  };
}

function scopeDraft(ctx: AgentExecutionContext): AgentTaskOutcome {
  const { data, task, now } = ctx;
  const prospectId = String(task.input["prospectId"] || "");
  const prospect = data.prospects.find((item) => item.id === prospectId);
  if (!prospect) {
    return blockedOutcome(
      "Oportunidade não encontrada.",
      "A oportunidade do escopo não existe mais no workspace.",
      [],
      [],
      [],
    );
  }
  const name = prospectDisplayName(data, prospect);
  const notes = String(prospect.notes || "").trim();
  const services = data.serviceCatalog.slice(0, 3);
  const facts: AgentFact[] = [
    {
      statement: `${name} está no estágio "${prospect.stage}".`,
      evidence: [`prospect:${prospect.id}`],
    },
    {
      statement: notes
        ? `Existem ${notes.length} caracteres de notas de conversa registradas.`
        : "Não há notas de conversa registradas; o escopo não pode afirmar necessidades do cliente.",
      evidence: [`prospect:${prospect.id}:notes`],
    },
    {
      statement: `${services.length} serviço(s) no catálogo real do Nexus.`,
      evidence: services.map((service) => `service:${service.id}`),
    },
  ];
  if (!notes) {
    return blockedOutcome(
      "Notas de conversa ausentes.",
      "O Analista de Soluções precisa das notas reais da conversa para estruturar um escopo.",
      facts,
      [],
      [],
      [
        {
          statement:
            "Registrar transcrição ou resumo da conversa no pipeline antes de retomar o escopo.",
          requiresApproval: false,
        },
      ],
    );
  }
  const options = services.map((service) => ({
    serviceId: service.id,
    name: service.name,
    price: service.defaultPrice,
    unit: service.unit || "unit",
    note: "Valor de catálogo, sujeito a aprovação comercial. Não é uma proposta enviada.",
  }));
  return {
    status: "done",
    result: baseResult(
      `Briefing inicial de ${name} preparado com ${options.length} opção(ões) de catálogo. Nenhum projeto foi criado.`,
      facts,
      [
        {
          statement:
            "As opções são proporcionais ao catálogo, mas a necessidade real ainda precisa ser confirmada na conversa.",
          confidence: "medium",
          basis: [`prospect:${prospect.id}:notes`],
        },
      ],
      [
        {
          statement:
            "Validar objetivo, público, funcionalidades e métricas com o cliente antes de enviar proposta.",
          requiresApproval: true,
        },
      ],
      {
        prospectId: prospect.id,
        notes,
        options,
        openQuestions: [
          "Qual problema mensurável o cliente quer resolver?",
          "Quem é o público principal e qual ação ele deve tomar?",
          "Existe prazo, orçamento ou restrição técnica já definidos?",
          "Quais métricas indicarão sucesso?",
        ],
      },
    ),
    evidence: [
      evidence(now, "data", "Notas da conversa", `prospect:${prospect.id}:notes`, notes),
      evidence(now, "data", "Catálogo de serviços", "serviceCatalog"),
    ],
    toolCalls: [
      toolCall(
        now,
        "scope.draft",
        "succeeded",
        `Escopo de ${prospect.id}`,
        "Briefing e opções preparados",
      ),
    ],
  };
}

/* -------------------------------------------------------------------------- */
/* Delivery execution                                                          */
/* -------------------------------------------------------------------------- */

function archPlan(ctx: AgentExecutionContext): AgentTaskOutcome {
  const { data, task, now } = ctx;
  const projectId = String(task.input["projectId"] || "");
  const project = projectFor(data, projectId);
  if (!project) {
    return blockedOutcome(
      "Projeto não encontrado.",
      "O projeto informado não pertence a este workspace.",
      [],
      [],
      [],
    );
  }
  const briefing = String(project.description || "").trim();
  const facts: AgentFact[] = [
    {
      statement: `Projeto ${project.name} está em "${project.status}", prioridade ${project.priority}.`,
      evidence: [`project:${project.id}`],
    },
    {
      statement: briefing
        ? `Briefing registrado com ${briefing.length} caracteres.`
        : "Nenhum briefing/descrição registrado no projeto.",
      evidence: [`project:${project.id}:description`],
    },
    {
      statement: `${data.tasks.filter((item) => item.projectId === project.id && item.status !== "done").length} tarefa(s) aberta(s) no projeto.`,
      evidence: [`project:${project.id}:tasks`],
    },
  ];
  if (!briefing) {
    return blockedOutcome(
      "Briefing técnico ausente.",
      "Não é seguro inventar módulos e APIs sem briefing aprovado.",
      facts,
      [],
      [],
    );
  }
  return {
    status: "done",
    result: baseResult(
      `Checklist de arquitetura de ${project.name} preparado a partir do briefing real. Nenhuma mudança de produção foi feita.`,
      facts,
      [],
      [
        {
          statement:
            "Revisar o checklist com o Líder Técnico e registrar decisões antes do desenvolvimento.",
          requiresApproval: false,
        },
      ],
      {
        projectId: project.id,
        checklist: [
          "Módulos e fronteiras de responsabilidade",
          "Modelo de dados, migrações e retenção",
          "APIs, contratos e validação de entrada",
          "Permissões e isolamento por usuário",
          "Dependências e riscos de integração",
          "Testes, critérios de revisão e rollback",
        ],
      },
    ),
    evidence: [evidence(now, "data", "Briefing do projeto", `project:${project.id}`, briefing)],
    toolCalls: [
      toolCall(
        now,
        "projects.inspect",
        "succeeded",
        project.id,
        "Checklist de arquitetura preparado",
      ),
    ],
  };
}

async function designReview(ctx: AgentExecutionContext): Promise<AgentTaskOutcome> {
  const { data, task, now, tools, agent } = ctx;
  const projectId = String(task.input["projectId"] || "");
  const project = projectFor(data, projectId);
  if (!project) {
    return blockedOutcome("Projeto não encontrado.", "O projeto não existe mais.", [], [], []);
  }
  const preview = data.showcase.find((item) => item.projectId === project.id && item.liveUrl);
  const previewUrl = preview?.liveUrl || "";
  const permission = allowedError(agent, "preview.inspect");
  if (permission) {
    return blockedOutcome("Revisão visual não permitida.", permission, [], [], []);
  }
  const inspect = await tools.call("preview.inspect", {
    projectId: project.id,
    url: previewUrl,
  });
  const toolCalls = [
    toolCall(
      now,
      "preview.inspect",
      inspect.status === "succeeded" ? "succeeded" : "blocked",
      previewUrl || `project:${project.id}`,
      inspect.summary,
      inspect.code,
    ),
  ];
  const facts: AgentFact[] = [
    {
      statement: `Projeto ${project.name} está em revisão.`,
      evidence: [`project:${project.id}`],
    },
    {
      statement: previewUrl
        ? `Preview registrado: ${previewUrl}.`
        : "Nenhum preview renderizado está registrado para o projeto.",
      evidence: [previewUrl ? `url:${previewUrl}` : `project:${project.id}:preview-missing`],
    },
  ];
  if (inspect.status !== "succeeded") {
    return blockedOutcome(
      "Revisão visual bloqueada por falta de evidência renderizada.",
      previewUrl
        ? "A inspeção automatizada de preview não está configurada nesta etapa."
        : "Não há preview renderizado registrado para inspecionar.",
      facts,
      toolCalls,
      previewUrl ? [evidence(now, "url", "Preview do projeto", previewUrl)] : [],
      [
        {
          statement:
            "Publicar um preview autorizado e configurar a inspeção visual antes de aprovar a interface.",
          requiresApproval: true,
        },
      ],
    );
  }
  return {
    status: "done",
    result: baseResult(
      `Inspeção de ${project.name} concluída com evidência do preview.`,
      facts,
      [],
      [
        {
          statement: "Registrar os apontamentos de design para correção.",
          requiresApproval: false,
        },
      ],
      { projectId: project.id, previewUrl },
    ),
    evidence: [evidence(now, "url", "Preview inspecionado", previewUrl || `project:${project.id}`)],
    toolCalls,
  };
}

async function devImplement(ctx: AgentExecutionContext): Promise<AgentTaskOutcome> {
  const { data, task, now, tools, agent } = ctx;
  const projectId = String(task.input["projectId"] || "");
  const project = projectFor(data, projectId);
  if (!project) {
    return blockedOutcome("Projeto não encontrado.", "O projeto não existe mais.", [], [], []);
  }
  const permission = allowedError(agent, "repo.inspect");
  if (permission) {
    return blockedOutcome("Implementação não permitida.", permission, [], [], []);
  }
  const inspect = await tools.call("repo.inspect", { projectId: project.id });
  const toolCalls = [
    toolCall(
      now,
      "repo.inspect",
      inspect.status === "succeeded" ? "succeeded" : "blocked",
      `project:${project.id}`,
      inspect.summary,
      inspect.code,
    ),
  ];
  const facts: AgentFact[] = [
    {
      statement: `Projeto ${project.name} está em andamento.`,
      evidence: [`project:${project.id}`],
    },
    {
      statement: "Nenhuma alteração de código foi realizada por este agente nesta execução.",
      evidence: [],
    },
  ];
  if (inspect.status !== "succeeded") {
    return blockedOutcome(
      "Implementação bloqueada: repositório isolado não configurado.",
      inspect.summary || "O agente não tem acesso a um repositório autorizado.",
      facts,
      toolCalls,
      [],
      [
        {
          statement:
            "Configurar um repositório/branch isolado e autorizado antes de qualquer implementação.",
          requiresApproval: true,
        },
      ],
    );
  }
  return {
    status: "blocked",
    result: baseResult(
      "A inspeção do repositório foi concluída, mas a implementação autônoma ainda não está habilitada nesta etapa.",
      facts,
      [],
      [
        {
          statement: "Definir a tarefa delimitada e autorizar a execução em ambiente isolado.",
          requiresApproval: true,
        },
      ],
      { projectId: project.id },
    ),
    evidence: inspect.evidence || [],
    toolCalls,
  };
}

async function securityReview(ctx: AgentExecutionContext): Promise<AgentTaskOutcome> {
  const { data, task, now, tools, agent } = ctx;
  const projectId = String(task.input["projectId"] || "");
  const project = projectFor(data, projectId);
  if (!project) {
    return blockedOutcome("Projeto não encontrado.", "O projeto não existe mais.", [], [], []);
  }
  const permission = allowedError(agent, "security.inspect");
  if (permission) {
    return blockedOutcome("Revisão de segurança não permitida.", permission, [], [], []);
  }
  const inspect = await tools.call("security.inspect", { projectId: project.id });
  const toolCalls = [
    toolCall(
      now,
      "security.inspect",
      inspect.status === "succeeded" ? "succeeded" : "blocked",
      `project:${project.id}`,
      inspect.summary,
      inspect.code,
    ),
  ];
  const facts: AgentFact[] = [
    {
      statement: `Projeto ${project.name} está em revisão.`,
      evidence: [`project:${project.id}`],
    },
    {
      statement:
        "Nenhum código, configuração ou preview foi disponibilizado para inspeção nesta execução.",
      evidence: [`project:${project.id}:scope-missing`],
    },
  ];
  return blockedOutcome(
    "Revisão de segurança bloqueada por escopo ausente.",
    inspect.summary ||
      "Não há repositório, preview ou configuração autorizados para revisão de segurança.",
    facts,
    toolCalls,
    [],
    [
      {
        statement:
          "Fornecer o escopo autorizado e configurar a inspeção antes de qualquer liberação.",
        requiresApproval: true,
      },
    ],
  );
}

async function deliveryTest(ctx: AgentExecutionContext): Promise<AgentTaskOutcome> {
  const { data, task, now, tools, agent } = ctx;
  const projectId = String(task.input["projectId"] || "");
  const project = projectFor(data, projectId);
  if (!project) {
    return blockedOutcome("Projeto não encontrado.", "O projeto não existe mais.", [], [], []);
  }
  const permission = allowedError(agent, "tests.run");
  if (permission) {
    return blockedOutcome("Testes não permitidos.", permission, [], [], []);
  }
  const run = await tools.call("tests.run", {
    projectId: project.id,
    previewUrl: data.showcase.find((item) => item.projectId === project.id && item.liveUrl)
      ?.liveUrl,
  });
  const toolCalls = [
    toolCall(
      now,
      "tests.run",
      run.status === "succeeded" ? "succeeded" : "blocked",
      `project:${project.id}`,
      run.summary,
      run.code,
    ),
  ];
  const openTasks = data.tasks.filter(
    (item) => item.projectId === project.id && item.status !== "done",
  );
  const facts: AgentFact[] = [
    {
      statement: `Projeto ${project.name} está em revisão com ${openTasks.length} tarefa(s) aberta(s).`,
      evidence: [`project:${project.id}`],
    },
    {
      statement: "Nenhum fluxo foi declarado aprovado nesta execução.",
      evidence: [],
    },
  ];
  if (run.status !== "succeeded") {
    return blockedOutcome(
      "Testes bloqueados: ambiente de preview não configurado.",
      run.summary || "Não há preview executável nem runner de testes autorizado.",
      facts,
      toolCalls,
      [],
      [
        {
          statement:
            "Configurar preview e runner de testes no escopo autorizado antes da validação.",
          requiresApproval: true,
        },
      ],
    );
  }
  return {
    status: "done",
    result: baseResult(
      `Testes automatizados de ${project.name} executados com resultado registrado.`,
      facts,
      [],
      [
        {
          statement: "Revisar o relatório e devolver falhas aos responsáveis.",
          requiresApproval: false,
        },
      ],
      { projectId: project.id },
    ),
    evidence: run.evidence || [],
    toolCalls,
  };
}

/* -------------------------------------------------------------------------- */
/* Public dispatcher                                                           */
/* -------------------------------------------------------------------------- */

export async function executeAgentTask(ctx: AgentExecutionContext): Promise<AgentTaskOutcome> {
  try {
    switch (ctx.task.kind) {
      case "plan.prospecting":
        return planProspecting(ctx);
      case "plan.product":
        return planProduct(ctx);
      case "plan.tech":
        return planTech(ctx);
      case "plan.quality":
        return planQuality(ctx);
      case "prospect.research":
        return await researchProspects(ctx);
      case "prospect.qualify":
        return qualifyProspects(ctx);
      case "outreach.draft":
        return await draftOutreach(ctx);
      case "scope.draft":
        return scopeDraft(ctx);
      case "arch.plan":
        return archPlan(ctx);
      case "design.review":
        return await designReview(ctx);
      case "dev.implement":
        return await devImplement(ctx);
      case "security.review":
        return await securityReview(ctx);
      case "delivery.test":
        return await deliveryTest(ctx);
      case "automation.inspect":
        return blockedOutcome(
          "Inspeção de automação sem escopo.",
          "Nenhum fluxo ou integração foi fornecido para inspeção.",
          [],
          [],
          [],
        );
      case "coordination.plan_day":
      case "coordination.summarize_day":
        return {
          status: "done",
          result: baseResult(
            "Tarefa de coordenação registrada pelo motor de orquestração.",
            [],
            [],
            [],
          ),
          evidence: [],
          toolCalls: [],
        };
      default: {
        const exhaustive: never = ctx.task.kind;
        return {
          status: "failed",
          result: baseResult(`Tipo de tarefa não implementado: ${String(exhaustive)}`, [], [], []),
          evidence: [],
          toolCalls: [],
          error: `unsupported_task_kind:${String(exhaustive)}`,
          retryable: false,
        };
      }
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      status: "failed",
      result: baseResult(
        `Execução interrompida por erro interno em ${AGENT_TASK_KIND_LABELS[ctx.task.kind]}.`,
        [],
        [],
        [
          {
            statement: "Revisar o erro registrado e retomar manualmente após a correção.",
            requiresApproval: false,
          },
        ],
      ),
      evidence: [],
      toolCalls: [],
      error: message.slice(0, 500),
      retryable: false,
    };
  }
}
