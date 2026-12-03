import type { AppData, OfficeRun, Priority, Prospect } from "../types";
import {
  AGENT_BY_ID,
  AGENT_CATALOG,
  AGENT_PROMPT_VERSION,
  AGENT_TASK_KIND_LABELS,
  AGENT_TOOL_BY_ID,
  canTransitionAgent,
  canTransitionTask,
} from "./catalog";
import { executableAgent } from "./definitions";
import {
  AGENT_OPERATIONAL_STATES,
  AGENT_TASK_STATUS_LABELS,
  DEFAULT_AGENT_POLICY,
  type AgentActor,
  type AgentApproval,
  type AgentApprovalStatus,
  type AgentChildTaskDraft,
  type AgentDaySummary,
  type AgentEvent,
  type AgentEventType,
  type AgentExecution,
  type AgentExecutionStatus,
  type AgentHypothesis,
  type AgentMeeting,
  type AgentOperationalState,
  type AgentPlan,
  type AgentPolicy,
  type AgentState,
  type AgentStructuredResult,
  type AgentSuggestion,
  type AgentTask,
  type AgentTaskOutcome,
  type AgentTaskStatus,
  type AgentWorkspaceData,
  type AgentToolCall,
} from "./model";

/* -------------------------------------------------------------------------- */
/* Basic helpers                                                               */
/* -------------------------------------------------------------------------- */

export function newId(prefix: string): string {
  const random =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
  return `${prefix}:${random}`;
}

const TASK_STATUS_SET = new Set<string>(Object.keys(AGENT_TASK_STATUS_LABELS));
const AGENT_STATE_SET = new Set<string>(AGENT_OPERATIONAL_STATES);
const EXECUTION_STATUS_SET = new Set<string>([
  "running",
  "succeeded",
  "failed",
  "blocked",
  "awaiting_approval",
  "cancelled",
  "timed_out",
]);
const APPROVAL_STATUS_SET = new Set<string>(["pending", "approved", "rejected", "expired"]);

const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function clampNumber(value: unknown, fallback: number, min: number, max: number): number {
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

function arrayOfStrings(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

function asRecords(value: unknown): Array<Record<string, unknown>> {
  return Array.isArray(value)
    ? value.filter(
        (item): item is Record<string, unknown> =>
          Boolean(item) && typeof item === "object" && !Array.isArray(item),
      )
    : [];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function currentSequence(data: AppData): number {
  return data.agentEvents.reduce((max, event) => Math.max(max, event.sequence || 0), 0);
}

function appendEvent(data: AppData, input: Omit<AgentEvent, "id" | "sequence">): AgentEvent {
  const event: AgentEvent = {
    ...input,
    id: newId("evt"),
    sequence: currentSequence(data) + 1,
  };
  data.agentEvents = [...data.agentEvents, event];
  return event;
}

function agentName(agentId: string): string {
  return AGENT_BY_ID.get(agentId)?.name || agentId;
}

function defaultAgentStates(now: string): AgentState[] {
  return AGENT_CATALOG.map((agent) => ({
    id: `agent-state:${agent.id}`,
    agentId: agent.id,
    status: "sleeping" as const,
    lastTransitionAt: now,
    updatedAt: now,
  }));
}

export function getAgentPolicy(data: AppData): AgentPolicy {
  const policy = data.agentPolicies[0];
  if (!policy) return DEFAULT_AGENT_POLICY;
  return {
    ...DEFAULT_AGENT_POLICY,
    ...policy,
    id: "default",
    dailyBudgetBrl: clampNumber(
      policy.dailyBudgetBrl,
      DEFAULT_AGENT_POLICY.dailyBudgetBrl,
      0,
      1_000_000,
    ),
    perTaskBudgetBrl: clampNumber(
      policy.perTaskBudgetBrl,
      DEFAULT_AGENT_POLICY.perTaskBudgetBrl,
      0,
      1_000_000,
    ),
    maxAttempts: Math.round(
      clampNumber(policy.maxAttempts, DEFAULT_AGENT_POLICY.maxAttempts, 1, 5),
    ),
    timeoutMs: Math.round(
      clampNumber(policy.timeoutMs, DEFAULT_AGENT_POLICY.timeoutMs, 5_000, 900_000),
    ),
    researchRadiusMeters: Math.round(
      clampNumber(
        policy.researchRadiusMeters,
        DEFAULT_AGENT_POLICY.researchRadiusMeters,
        100,
        50_000,
      ),
    ),
    researchPageSize: Math.round(
      clampNumber(policy.researchPageSize, DEFAULT_AGENT_POLICY.researchPageSize, 1, 20),
    ),
    researchQuery: String(policy.researchQuery || "")
      .trim()
      .slice(0, 180),
    researchLocation: String(policy.researchLocation || "")
      .trim()
      .slice(0, 180),
    researchRegions: Array.isArray(policy.researchRegions)
      ? Array.from(
          new Set(
            policy.researchRegions
              .map((region) =>
                String(region || "")
                  .trim()
                  .slice(0, 180),
              )
              .filter(Boolean),
          ),
        ).slice(0, 20)
      : [],
    requireApprovalForExternalActions: policy.requireApprovalForExternalActions !== false,
    allowAgentResearch: policy.allowAgentResearch === true,
    updatedAt: policy.updatedAt || DEFAULT_AGENT_POLICY.updatedAt,
  };
}

export function getAgentState(data: AppData, agentId: string): AgentState | undefined {
  return data.agentStates.find((state) => state.agentId === agentId);
}

export function runsForDay(data: AppData, day: string): OfficeRun[] {
  return data.officeRuns.filter((run) => run.day === day);
}

export function getCurrentRun(data: AppData, day: string): OfficeRun | undefined {
  const runs = runsForDay(data, day);
  return (
    runs.find((run) => run.status === "authorized") ||
    runs.find((run) => run.status === "paused") ||
    runs.find((run) => run.status === "closed")
  );
}

export function isOfficeAuthorized(data: AppData, day: string): boolean {
  return runsForDay(data, day).some((run) => run.status === "authorized");
}

export function isOfficePaused(data: AppData, day: string): boolean {
  return runsForDay(data, day).some((run) => run.status === "paused");
}

export function planForRun(data: AppData, runId: string): AgentPlan | undefined {
  return data.agentPlans.find((plan) => plan.runId === runId);
}

function changeAgentState(
  data: AppData,
  agentId: string,
  to: AgentOperationalState,
  options: {
    at: string;
    day: string;
    runId?: string | undefined;
    taskId?: string | undefined;
    executionId?: string | undefined;
    reason?: string | undefined;
    actor?: "owner" | "agent" | "system";
  },
): { ok: boolean; error?: string; state?: AgentState; event?: AgentEvent } {
  const state = data.agentStates.find((item) => item.agentId === agentId);
  if (!state) return { ok: false, error: `agent_state_missing:${agentId}` };
  if (!canTransitionAgent(state.status, to)) {
    return {
      ok: false,
      error: `invalid_agent_transition:${agentId}:${state.status}->${to}`,
    };
  }
  if (state.status === to && state.currentTaskId === options.taskId) {
    return { ok: true, state };
  }
  const from = state.status;
  state.status = to;
  state.currentTaskId = options.taskId;
  state.currentExecutionId = options.executionId;
  state.blockedReason = to === "blocked" || to === "paused" ? options.reason : undefined;
  state.lastTransitionAt = options.at;
  state.updatedAt = options.at;
  const event = appendEvent(data, {
    at: options.at,
    day: options.day,
    runId: options.runId,
    type: "agent.state_changed",
    actorType: options.actor || "system",
    actorId: agentId,
    actorName: agentName(agentId),
    agentId,
    taskId: options.taskId,
    message: `${agentName(agentId)}: ${from} → ${to}${options.reason ? ` (${options.reason})` : ""}`,
    data: { from, to, reason: options.reason },
  });
  state.lastEventId = event.id;
  return { ok: true, state, event };
}

/* -------------------------------------------------------------------------- */
/* Task creation and dependency promotion                                      */
/* -------------------------------------------------------------------------- */

interface CreateTaskInput {
  runId: string;
  planId?: string | undefined;
  parentTaskId?: string | undefined;
  kind: AgentTask["kind"];
  title: string;
  description?: string | undefined;
  agentId: string;
  createdByAgentId: string;
  origin: AgentTask["origin"];
  priority: Priority;
  input: Record<string, unknown>;
  acceptanceCriteria: string[];
  dependsOnTaskIds?: string[] | undefined;
  handoffContext?: string | undefined;
  idempotencyKey: string;
  status?: AgentTaskStatus | undefined;
  maxAttempts?: number | undefined;
  costLimitBrl?: number | undefined;
  dueAt?: string | undefined;
}

function createTask(
  data: AppData,
  taskInput: CreateTaskInput,
  policy: AgentPolicy,
  now: string,
): AgentTask {
  const existing = data.agentTasks.find(
    (task) => task.runId === taskInput.runId && task.idempotencyKey === taskInput.idempotencyKey,
  );
  if (existing) return existing;
  const agent = executableAgent(data.agentDefinitions, taskInput.agentId);
  if (!agent) throw new Error(`agent_not_found:${taskInput.agentId}`);
  const dependsOnTaskIds = Array.from(new Set(taskInput.dependsOnTaskIds || []));
  const status =
    taskInput.status || (dependsOnTaskIds.length > 0 ? ("pending" as const) : ("ready" as const));
  const task: AgentTask = {
    id: newId("task"),
    runId: taskInput.runId,
    planId: taskInput.planId,
    parentTaskId: taskInput.parentTaskId,
    kind: taskInput.kind,
    title: taskInput.title,
    description: taskInput.description,
    agentId: taskInput.agentId,
    createdByAgentId: taskInput.createdByAgentId,
    origin: taskInput.origin,
    status,
    priority: taskInput.priority,
    dueAt: taskInput.dueAt,
    dependsOnTaskIds,
    input: taskInput.input,
    acceptanceCriteria: taskInput.acceptanceCriteria,
    attempts: 0,
    maxAttempts: Math.round(
      clampNumber(taskInput.maxAttempts ?? policy.maxAttempts, policy.maxAttempts, 1, 5),
    ),
    timeoutMs: policy.timeoutMs,
    costLimitBrl: clampNumber(
      taskInput.costLimitBrl ?? policy.perTaskBudgetBrl,
      policy.perTaskBudgetBrl,
      0,
      policy.dailyBudgetBrl,
    ),
    costBrl: 0,
    executionIds: [],
    evidence: [],
    handoff: taskInput.handoffContext
      ? {
          fromAgentId: taskInput.createdByAgentId,
          fromTaskId: taskInput.parentTaskId || taskInput.planId || "plan",
          context: taskInput.handoffContext,
          acceptanceCriteria: taskInput.acceptanceCriteria,
          createdAt: now,
        }
      : undefined,
    idempotencyKey: taskInput.idempotencyKey,
    promptId: agent.prompt.id,
    promptVersion: agent.prompt.version,
    createdAt: now,
    updatedAt: now,
  };
  data.agentTasks = [...data.agentTasks, task];
  if (taskInput.planId) {
    const plan = data.agentPlans.find((item) => item.id === taskInput.planId);
    if (plan && !plan.taskIds.includes(task.id)) plan.taskIds = [...plan.taskIds, task.id];
  }
  appendEvent(data, {
    at: now,
    day: planForRun(data, task.runId)?.day || "",
    runId: task.runId,
    type: "task.created",
    actorType: "agent",
    actorId: taskInput.createdByAgentId,
    actorName: agentName(taskInput.createdByAgentId),
    agentId: task.agentId,
    taskId: task.id,
    message: `Tarefa criada para ${agent.name}: ${task.title}`,
    data: {
      kind: task.kind,
      priority: task.priority,
      dependsOnTaskIds,
      origin: task.origin,
    },
  });
  if (task.handoff) {
    appendEvent(data, {
      at: now,
      day: planForRun(data, task.runId)?.day || "",
      runId: task.runId,
      type: "handoff.created",
      actorType: "agent",
      actorId: task.handoff.fromAgentId,
      actorName: agentName(task.handoff.fromAgentId),
      agentId: task.agentId,
      taskId: task.id,
      message: `Transferência de ${agentName(task.handoff.fromAgentId)} para ${agent.name}`,
      data: {
        fromTaskId: task.handoff.fromTaskId,
        acceptanceCriteria: task.handoff.acceptanceCriteria,
      },
    });
  }
  return task;
}

function promoteDependentTasks(data: AppData, runId: string, now: string): AgentTask[] {
  const promoted: AgentTask[] = [];
  const done = new Set(
    data.agentTasks.filter((task) => task.status === "done").map((task) => task.id),
  );
  for (const task of data.agentTasks) {
    if (task.runId !== runId || task.status !== "pending") continue;
    if (task.dependsOnTaskIds.every((id) => done.has(id))) {
      task.status = "ready";
      task.updatedAt = now;
      promoted.push(task);
      appendEvent(data, {
        at: now,
        day: planForRun(data, runId)?.day || "",
        runId,
        type: "task.assigned",
        actorType: "system",
        actorId: "system",
        agentId: task.agentId,
        taskId: task.id,
        message: `Dependências concluídas. ${task.title} liberada para ${agentName(task.agentId)}.`,
      });
    }
  }
  return promoted;
}

export function promoteReadyTasksForRun(
  data: AppData,
  runId: string,
  now: string,
): { data: AppData; promoted: AgentTask[] } {
  const next = structuredClone(data);
  const promoted = promoteDependentTasks(next, runId, now);
  return { data: promoted.length > 0 ? next : data, promoted };
}

/* -------------------------------------------------------------------------- */
/* Daily plan                                                                  */
/* -------------------------------------------------------------------------- */

function fact(statement: string, evidence: string[]) {
  return { statement, evidence };
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value);
}

export function buildDailyPlan(
  data: AppData,
  run: OfficeRun,
  actor: AgentActor,
  objectives: string[],
  policy: AgentPolicy,
  now: string,
): AgentPlan {
  const openProspects = data.prospects.filter(
    (prospect) => prospect.stage === "new" || prospect.stage === "researching",
  );
  const contactableProspects = data.prospects.filter(
    (prospect) =>
      prospect.stage === "contact_authorized" ||
      prospect.stage === "contacted" ||
      prospect.stage === "responded" ||
      prospect.stage === "demo" ||
      prospect.stage === "qualified" ||
      prospect.stage === "proposal",
  );
  const reviewProjects = data.projects.filter((project) => project.status === "review");
  const activeProjects = data.projects.filter((project) => project.status !== "completed");
  const blockedProjects = data.projects.filter((project) => project.status === "blocked");
  const planningProjects = data.projects.filter((project) => project.status === "planning");
  const openTasks = data.tasks.filter((task) => task.status !== "done");
  const overdueTransactions = data.transactions.filter(
    (transaction) =>
      transaction.status !== "paid" &&
      Boolean(transaction.dueDate) &&
      String(transaction.dueDate).slice(0, 10) < run.day,
  );
  const overdueTotal = overdueTransactions.reduce(
    (total, transaction) => total + Math.abs(transaction.amount || 0),
    0,
  );
  const consentedProspects = data.prospects.filter(
    (prospect) => prospect.consentStatus === "granted",
  );
  const researchRegions = policy.researchRegions.length
    ? policy.researchRegions
    : [policy.researchLocation].filter(Boolean);
  const researchConfigured = policy.researchQuery.trim().length >= 2 && researchRegions.length > 0;
  const prospectingNeeded =
    data.prospects.length > 0 || (policy.allowAgentResearch && researchConfigured);
  const productNeeded = data.projects.length > 0 || contactableProspects.length > 0;
  const techNeeded = data.projects.length > 0 || openTasks.length > 0;
  const qualityNeeded = reviewProjects.length > 0;

  const facts = [
    fact(`${data.clients.length} cliente(s) cadastrado(s) no workspace.`, [
      `clients:${data.clients.map((client) => client.id).join(",") || "none"}`,
    ]),
    fact(
      `${data.prospects.length} oportunidade(s), sendo ${openProspects.length} aguardando qualificação e ${contactableProspects.length} em conversa.`,
      [`prospects:${data.prospects.map((prospect) => prospect.id).join(",") || "none"}`],
    ),
    fact(
      `${activeProjects.length} projeto(s) ativo(s), ${reviewProjects.length} em revisão e ${blockedProjects.length} bloqueado(s).`,
      [`projects:${data.projects.map((project) => project.id).join(",") || "none"}`],
    ),
    fact(`${openTasks.length} tarefa(s) humana(s) em aberto.`, [
      `tasks:${openTasks.map((task) => task.id).join(",") || "none"}`,
    ]),
    fact(
      `${data.messageTemplates.length} modelo(s) de mensagem e ${consentedProspects.length} oportunidade(s) com consentimento registrado.`,
      [
        `messageTemplates:${data.messageTemplates.map((template) => template.id).join(",") || "none"}`,
        `consent:${consentedProspects.map((prospect) => prospect.id).join(",") || "none"}`,
      ],
    ),
  ];
  if (overdueTransactions.length > 0) {
    facts.push(
      fact(
        `${overdueTransactions.length} lançamento(s) financeiro(s) vencido(s), total de ${formatCurrency(overdueTotal)}.`,
        [`transactions:${overdueTransactions.map((transaction) => transaction.id).join(",")}`],
      ),
    );
  }

  const hypotheses: AgentHypothesis[] = [];
  const noWebsite = data.prospects.filter(
    (prospect) => prospect.place?.websiteKind !== "business" && !prospect.tags.includes("tem site"),
  );
  if (noWebsite.length > 0) {
    hypotheses.push({
      statement:
        "Oportunidades sem site próprio podem ter necessidade de presença digital. Isso é uma hipótese até existir conversa ou confirmação do cliente.",
      confidence: "medium" as const,
      basis: noWebsite.slice(0, 5).map((prospect) => `prospect:${prospect.id}`),
    });
  }

  const suggestions: AgentSuggestion[] = [
    {
      statement:
        "Executar primeiro as frentes internas e deixar qualquer contato externo parado até aprovação explícita do proprietário.",
      requiresApproval: false,
    },
  ];
  if (!researchConfigured) {
    suggestions.push({
      statement:
        "Configurar segmento e região de pesquisa antes de acionar o Pesquisador de Oportunidades.",
      requiresApproval: false,
    });
  }
  if (contactableProspects.length > 0 && data.messageTemplates.length === 0) {
    suggestions.push({
      statement:
        "Criar um modelo de mensagem para permitir que o Agente de Relacionamento prepare uma abordagem verificável.",
      requiresApproval: false,
    });
  }
  if (reviewProjects.length > 0) {
    suggestions.push({
      statement:
        "Anexar preview, repositório e evidências de build antes de solicitar revisão de design, segurança e testes.",
      requiresApproval: false,
    });
  }

  const blockers: string[] = [];
  if (data.prospects.length === 0 && !researchConfigured) {
    blockers.push(
      "Pesquisa de oportunidades não configurada: informe segmento e região na política operacional.",
    );
  }
  if (researchConfigured && !policy.allowAgentResearch) {
    blockers.push(
      "Os critérios de pesquisa estão preenchidos, mas a execução automática do Pesquisador está desativada na política.",
    );
  }
  if (contactableProspects.length > 0 && data.messageTemplates.length === 0) {
    blockers.push("Nenhum modelo de mensagem disponível para preparar contato.");
  }
  if (contactableProspects.length > 0 && consentedProspects.length === 0) {
    blockers.push(
      "Nenhuma oportunidade em conversa possui consentimento registrado para WhatsApp automatizado.",
    );
  }
  if (reviewProjects.length > 0) {
    const withoutPreview = reviewProjects.filter(
      (project) =>
        !data.showcase.some((item) => item.projectId === project.id && Boolean(item.liveUrl)),
    );
    if (withoutPreview.length > 0) {
      blockers.push(
        `${withoutPreview.length} projeto(s) em revisão sem preview/URL de demonstração registrado.`,
      );
    }
  }
  const missingBriefing = planningProjects.filter(
    (project) => !String(project.description || "").trim(),
  );
  if (missingBriefing.length > 0) {
    blockers.push(
      `${missingBriefing.length} projeto(s) em planejamento sem descrição/briefing registrado.`,
    );
  }

  const ownerAttention: string[] = [];
  if (overdueTransactions.length > 0) {
    ownerAttention.push(
      `${overdueTransactions.length} lançamento(s) vencido(s) somando ${formatCurrency(overdueTotal)}. Nenhum agente altera o financeiro.`,
    );
  }
  if (blockedProjects.length > 0) {
    ownerAttention.push(
      `${blockedProjects.length} projeto(s) marcado(s) como bloqueado(s): ${blockedProjects
        .slice(0, 3)
        .map((project) => project.name)
        .join(", ")}.`,
    );
  }
  if (data.prospects.length === 0 && !researchConfigured) {
    ownerAttention.push(
      "O pipeline está vazio e a pesquisa ainda não foi configurada. O coordenador não inventa oportunidades.",
    );
  }

  const plan: AgentPlan = {
    id: newId("plan"),
    runId: run.id,
    day: run.day,
    createdByAgentId: "coordinator",
    promptId: AGENT_BY_ID.get("coordinator")?.prompt.id || "agent.coordinator.system",
    promptVersion: AGENT_PROMPT_VERSION,
    ownerObjectives: objectives,
    facts,
    hypotheses,
    suggestions,
    priorities: [],
    taskIds: [],
    blockers,
    ownerAttention,
    limits: {
      dailyBudgetBrl: policy.dailyBudgetBrl,
      perTaskBudgetBrl: policy.perTaskBudgetBrl,
      maxAttempts: policy.maxAttempts,
      timeoutMs: policy.timeoutMs,
      externalActions: Object.values(AGENT_TOOL_BY_ID)
        .filter((tool) => tool.risk !== "internal")
        .map((tool) => ({
          toolId: tool.id,
          label: tool.label,
          requiresApproval: policy.requireApprovalForExternalActions && tool.id === "whatsapp.send",
          configured: tool.integration === "google_places" ? "unknown" : false,
        })),
    },
    status: "active",
    createdAt: now,
  };
  data.agentPlans = [...data.agentPlans, plan];
  appendEvent(data, {
    at: now,
    day: run.day,
    runId: run.id,
    type: "plan.created",
    actorType: "agent",
    actorId: "coordinator",
    actorName: agentName("coordinator"),
    agentId: "coordinator",
    message: `Plano diário criado por ${actor.name} com ${facts.length} fatos observados.`,
    data: {
      planId: plan.id,
      objectives,
      blockers,
      ownerAttention,
    },
  });

  const handoffContext = [
    `${facts.map((item) => item.statement).join(" ")}`,
    objectives.length > 0 ? `Objetivos do proprietário: ${objectives.join("; ")}.` : "",
    blockers.length > 0 ? `Bloqueios: ${blockers.join("; ")}.` : "",
  ]
    .filter(Boolean)
    .join(" ");

  const createPlanTask = (
    agentId: string,
    kind: AgentTask["kind"],
    title: string,
    priority: Priority,
    reason: string,
    acceptanceCriteria: string[],
    areaKey: string,
  ) => {
    const task = createTask(
      data,
      {
        runId: run.id,
        planId: plan.id,
        kind,
        title,
        agentId,
        createdByAgentId: "coordinator",
        origin: "coordinator",
        priority,
        input: {
          day: run.day,
          area: areaKey,
          planId: plan.id,
          reason,
        },
        acceptanceCriteria,
        handoffContext,
        idempotencyKey: `plan:${run.day}:${areaKey}`,
      },
      policy,
      now,
    );
    plan.priorities = [
      ...plan.priorities,
      {
        id: `priority:${areaKey}`,
        title,
        agentId,
        priority,
        reason,
        acceptanceCriteria,
        factRefs: facts.map((item) => item.evidence[0] || "").filter(Boolean),
      },
    ];
    return task;
  };

  if (prospectingNeeded) {
    createPlanTask(
      "prospecting-lead",
      "plan.prospecting",
      "Planejar prospecção do dia",
      contactableProspects.length > 0 || openProspects.length > 5 ? "high" : "medium",
      `${openProspects.length} oportunidade(s) aguardando qualificação; ${contactableProspects.length} em conversa; ${consentedProspects.length} com consentimento.`,
      [
        "Separar fatos observados de hipóteses.",
        "Não iniciar contato externo sem consentimento e aprovação.",
        "Registrar evidências e nivel de confiança de cada oportunidade.",
      ],
      "prospecting",
    );
  }

  if (productNeeded) {
    createPlanTask(
      "product-lead",
      "plan.product",
      "Planejar produto e design do dia",
      reviewProjects.length > 0 || contactableProspects.length > 0 ? "high" : "medium",
      `${contactableProspects.length} oportunidade(s) em conversa; ${data.projects.length} projeto(s) no workspace.`,
      [
        "Não criar escopo contratado sem confirmação comercial.",
        "Exigir briefing com problema, objetivo, público e métricas.",
        "Delegar revisão visual apenas quando houver evidência da interface.",
      ],
      "product",
    );
  }

  if (techNeeded) {
    createPlanTask(
      "tech-lead",
      "plan.tech",
      "Planejar trabalho técnico do dia",
      blockedProjects.length > 0 || activeProjects.length > 3 ? "high" : "medium",
      `${activeProjects.length} projeto(s) ativo(s); ${openTasks.length} tarefa(s) humana(s) em aberto.`,
      [
        "Separar arquitetura, implementação e automação.",
        "Não alterar produção sem autorização.",
        "Registrar dependências e riscos de integração.",
      ],
      "tech",
    );
  }

  if (qualityNeeded) {
    createPlanTask(
      "quality-lead",
      "plan.quality",
      "Planejar revisão independente",
      "high",
      `${reviewProjects.length} projeto(s) em revisão precisam de segurança e testes independentes.`,
      [
        "Não aprovar entrega sem evidência de design, segurança e testes.",
        "Bloquear falhas críticas.",
        "Encaminhar publicação para aprovação final do proprietário.",
      ],
      "quality",
    );
  }

  data.agentPlans = data.agentPlans.map((item) => (item.id === plan.id ? plan : item));
  return plan;
}

/* -------------------------------------------------------------------------- */
/* Office lifecycle                                                            */
/* -------------------------------------------------------------------------- */

export interface OfficeActionResult {
  data: AppData;
  run?: OfficeRun | undefined;
  plan?: AgentPlan | undefined;
  error?: string | undefined;
}

function expireRun(data: AppData, run: OfficeRun, now: string, reason: string): void {
  if (run.status === "closed") return;
  run.status = "closed";
  run.stoppedAt = now;
  run.stopReason = reason;
  for (const task of data.agentTasks) {
    if (task.runId !== run.id) continue;
    if (task.status === "in_progress" || task.status === "awaiting_approval") {
      task.status = "paused";
      task.blockedReason = reason;
      task.lease = undefined;
      task.updatedAt = now;
    }
  }
  for (const execution of data.agentExecutions) {
    if (execution.runId === run.id && execution.status === "running") {
      execution.status = "cancelled";
      execution.finishedAt = now;
      execution.error = reason;
    }
  }
  for (const approval of data.agentApprovals) {
    if (approval.runId === run.id && approval.status === "pending") {
      approval.status = "expired";
      approval.decidedAt = now;
      approval.decisionNote = reason;
    }
  }
  const plan = data.agentPlans.find((item) => item.runId === run.id);
  if (plan && plan.status === "active") {
    plan.status = "closed";
    plan.closedAt = now;
  }
  appendEvent(data, {
    at: now,
    day: run.day,
    runId: run.id,
    type: "office.expired",
    actorType: "system",
    actorId: "system",
    message: `Expediente de ${run.day} encerrado automaticamente: ${reason}`,
  });
}

export function authorizeOfficeDay(
  data: AppData,
  input: {
    day: string;
    now: string;
    actor: AgentActor;
    objectives?: string[] | undefined;
  },
): OfficeActionResult {
  if (!input.actor.userId) return { data, error: "owner_authentication_required" };
  if (!DAY_PATTERN.test(input.day)) return { data, error: "invalid_day" };
  const existing = getCurrentRun(data, input.day);
  if (existing?.status === "authorized") return { data, error: "office_already_authorized" };
  if (existing?.status === "paused") return { data, error: "office_paused_use_resume" };
  if (existing?.status === "closed") return { data, error: "office_closed_today" };

  const next = structuredClone(data);
  const now = input.now;
  const objectives = Array.from(
    new Set(
      (input.objectives || [])
        .map((item) =>
          String(item || "")
            .trim()
            .slice(0, 280),
        )
        .filter(Boolean),
    ),
  ).slice(0, 5);
  const policy = getAgentPolicy(next);

  for (const run of next.officeRuns) {
    if (run.status !== "closed" && run.day !== input.day) {
      expireRun(next, run, now, "Autorização diária expirada");
    }
  }

  const run: OfficeRun = {
    id: newId("office"),
    day: input.day,
    startedAt: now,
    status: "authorized",
    authorizedByUserId: input.actor.userId,
    authorizedByName: input.actor.name,
  };
  next.officeRuns = [run, ...next.officeRuns];

  for (const agent of AGENT_CATALOG) {
    const state = getAgentState(next, agent.id);
    if (!state) continue;
    if (
      state.status === "working" ||
      state.status === "in_meeting" ||
      state.status === "awaiting_approval" ||
      state.status === "blocked"
    ) {
      changeAgentState(next, agent.id, "paused", {
        at: now,
        day: run.day,
        runId: run.id,
        reason: "Novo expediente autorizado",
      });
    }
    changeAgentState(next, agent.id, "available", {
      at: now,
      day: run.day,
      runId: run.id,
      actor: "system",
    });
  }

  const plan = buildDailyPlan(next, run, input.actor, objectives, policy, now);
  run.planId = plan.id;

  appendEvent(next, {
    at: now,
    day: run.day,
    runId: run.id,
    type: "office.authorized",
    actorType: "owner",
    actorId: input.actor.userId,
    actorName: input.actor.name,
    message: `${input.actor.name} autorizou o expediente de ${run.day}.`,
    data: { planId: plan.id, objectives },
  });

  // The coordinator plan is a real execution, not a timer or animation.
  const coordinatorTask = createTask(
    next,
    {
      runId: run.id,
      planId: plan.id,
      kind: "coordination.plan_day",
      title: "Planejar o expediente do dia",
      description: "Consolidar fatos reais, prioridades, dependências e limites.",
      agentId: "coordinator",
      createdByAgentId: "coordinator",
      origin: "coordinator",
      priority: "high",
      input: { day: run.day, objectives, planId: plan.id },
      acceptanceCriteria: [
        "Plano baseado apenas em dados reais do workspace.",
        "Cada frente delegada com responsável e critérios de aceite.",
        "Bloqueios e limites visíveis ao proprietário.",
      ],
      idempotencyKey: `plan:${run.day}:coordinator`,
      status: "in_progress",
      maxAttempts: 1,
    },
    policy,
    now,
  );
  coordinatorTask.attempts = 1;
  coordinatorTask.executionIds = [newId("exec")];
  const coordinatorExecutionId = coordinatorTask.executionIds[0]!;
  changeAgentState(next, "coordinator", "working", {
    at: now,
    day: run.day,
    runId: run.id,
    taskId: coordinatorTask.id,
    executionId: coordinatorExecutionId,
    actor: "agent",
  });
  appendEvent(next, {
    at: now,
    day: run.day,
    runId: run.id,
    type: "task.started",
    actorType: "agent",
    actorId: "coordinator",
    actorName: agentName("coordinator"),
    agentId: "coordinator",
    taskId: coordinatorTask.id,
    message: `Coordenador iniciou o planejamento do dia com ${plan.priorities.length} frente(s).`,
  });
  const planResult: AgentStructuredResult = {
    summary: `Plano diário criado com ${plan.priorities.length} frente(s), ${plan.blockers.length} bloqueio(s) e ${plan.ownerAttention.length} ponto(s) de atenção do proprietário.`,
    facts: plan.facts,
    hypotheses: plan.hypotheses,
    suggestions: plan.suggestions,
    data: {
      planId: plan.id,
      taskIds: plan.taskIds,
      priorities: plan.priorities,
      blockers: plan.blockers,
    },
  };
  coordinatorTask.status = "done";
  coordinatorTask.result = planResult;
  coordinatorTask.updatedAt = now;
  coordinatorTask.evidence = [
    {
      id: newId("evidence"),
      kind: "data",
      label: "Plano diário",
      reference: plan.id,
      capturedAt: now,
      details: `${plan.facts.length} fatos observados`,
    },
  ];
  const coordinatorExecution: AgentExecution = {
    id: coordinatorExecutionId,
    runId: run.id,
    taskId: coordinatorTask.id,
    agentId: "coordinator",
    attempt: 1,
    status: "succeeded",
    startedAt: now,
    finishedAt: now,
    durationMs: 0,
    promptId: coordinatorTask.promptId,
    promptVersion: coordinatorTask.promptVersion,
    toolCalls: [
      {
        id: newId("tool"),
        toolId: "workspace.read",
        status: "succeeded",
        startedAt: now,
        finishedAt: now,
        inputSummary: "Leitura do workspace autorizado",
        outputSummary: `${plan.facts.length} fatos, ${plan.priorities.length} frentes`,
      },
      {
        id: newId("tool"),
        toolId: "tasks.delegate",
        status: "succeeded",
        startedAt: now,
        finishedAt: now,
        inputSummary: "Delegação de frentes aos líderes",
        outputSummary: `${plan.priorities.length} tarefa(s) delegada(s)`,
      },
    ],
    costBrl: 0,
    result: planResult,
    evidence: coordinatorTask.evidence,
  };
  next.agentExecutions = [...next.agentExecutions, coordinatorExecution];
  appendEvent(next, {
    at: now,
    day: run.day,
    runId: run.id,
    type: "task.completed",
    actorType: "agent",
    actorId: "coordinator",
    actorName: agentName("coordinator"),
    agentId: "coordinator",
    taskId: coordinatorTask.id,
    message: `Plano diário concluído com ${plan.priorities.length} frente(s) delegada(s).`,
    data: { executionId: coordinatorExecution.id, taskIds: plan.taskIds },
  });
  changeAgentState(next, "coordinator", "available", {
    at: now,
    day: run.day,
    runId: run.id,
    actor: "agent",
  });

  return { data: next, run, plan };
}

export function pauseOfficeDay(
  data: AppData,
  input: { day: string; now: string; actor: AgentActor; reason?: string | undefined },
): OfficeActionResult {
  if (!input.actor.userId) return { data, error: "owner_authentication_required" };
  const next = structuredClone(data);
  const run = getCurrentRun(next, input.day);
  if (!run || run.status === "closed") return { data, error: "office_not_authorized" };
  if (run.status === "paused") return { data: next, run, error: "office_already_paused" };
  const reason = String(input.reason || "Pausa manual solicitada pelo proprietário").slice(0, 280);
  run.status = "paused";
  run.pausedAt = input.now;
  run.stopReason = reason;
  for (const task of next.agentTasks) {
    if (task.runId !== run.id || task.status !== "in_progress") continue;
    task.status = "paused";
    task.blockedReason = reason;
    task.lease = undefined;
    task.updatedAt = input.now;
    for (const execution of next.agentExecutions) {
      if (execution.taskId === task.id && execution.status === "running") {
        execution.status = "cancelled";
        execution.finishedAt = input.now;
        execution.error = "office_paused";
      }
    }
    appendEvent(next, {
      at: input.now,
      day: run.day,
      runId: run.id,
      type: "task.paused",
      actorType: "owner",
      actorId: input.actor.userId,
      actorName: input.actor.name,
      agentId: task.agentId,
      taskId: task.id,
      message: `Tarefa pausada com o expediente: ${task.title}`,
    });
  }
  for (const agent of AGENT_CATALOG) {
    const state = getAgentState(next, agent.id);
    if (!state || state.status === "paused") continue;
    changeAgentState(next, agent.id, "paused", {
      at: input.now,
      day: run.day,
      runId: run.id,
      taskId: state.currentTaskId,
      reason,
      actor: "owner",
    });
  }
  appendEvent(next, {
    at: input.now,
    day: run.day,
    runId: run.id,
    type: "office.paused",
    actorType: "owner",
    actorId: input.actor.userId,
    actorName: input.actor.name,
    message: `${input.actor.name} pausou o expediente. Nenhuma nova ação será iniciada.`,
    data: { reason },
  });
  return { data: next, run };
}

export function resumeOfficeDay(
  data: AppData,
  input: { day: string; now: string; actor: AgentActor },
): OfficeActionResult {
  if (!input.actor.userId) return { data, error: "owner_authentication_required" };
  const next = structuredClone(data);
  const run = getCurrentRun(next, input.day);
  if (!run || run.status !== "paused") return { data, error: "office_not_paused" };
  run.status = "authorized";
  run.resumedAt = input.now;
  run.pausedAt = undefined;
  run.stopReason = undefined;
  for (const task of next.agentTasks) {
    if (task.runId !== run.id || task.status !== "paused") continue;
    task.status = "ready";
    task.blockedReason = undefined;
    task.updatedAt = input.now;
    task.resumedAt = input.now;
    task.resumeNote = "Expediente retomado pelo proprietário";
    appendEvent(next, {
      at: input.now,
      day: run.day,
      runId: run.id,
      type: "task.resumed",
      actorType: "owner",
      actorId: input.actor.userId,
      actorName: input.actor.name,
      agentId: task.agentId,
      taskId: task.id,
      message: `Tarefa devolvida à fila após retomada: ${task.title}`,
    });
  }
  for (const agent of AGENT_CATALOG) {
    const state = getAgentState(next, agent.id);
    if (!state || state.status !== "paused") continue;
    changeAgentState(next, agent.id, "available", {
      at: input.now,
      day: run.day,
      runId: run.id,
      actor: "owner",
    });
  }
  appendEvent(next, {
    at: input.now,
    day: run.day,
    runId: run.id,
    type: "office.resumed",
    actorType: "owner",
    actorId: input.actor.userId,
    actorName: input.actor.name,
    message: `${input.actor.name} retomou o expediente.`,
  });
  return { data: next, run };
}

export function closeOfficeDay(
  data: AppData,
  input: { day: string; now: string; actor: AgentActor; reason?: string | undefined },
): OfficeActionResult {
  if (!input.actor.userId) return { data, error: "owner_authentication_required" };
  const next = structuredClone(data);
  const run = getCurrentRun(next, input.day);
  if (!run || run.status === "closed") return { data, error: "office_not_authorized" };
  const now = input.now;
  const reason = String(input.reason || "Expediente encerrado pelo proprietário").slice(0, 280);
  run.status = "closed";
  run.stoppedAt = now;
  run.stopReason = reason;
  const plan = planForRun(next, run.id);

  for (const task of next.agentTasks) {
    if (task.runId !== run.id) continue;
    if (task.status === "in_progress" || task.status === "awaiting_approval") {
      task.status = "paused";
      task.blockedReason = "Expediente encerrado; nova execução exige nova autorização diária.";
      task.lease = undefined;
      task.updatedAt = now;
      appendEvent(next, {
        at: now,
        day: run.day,
        runId: run.id,
        type: "task.paused",
        actorType: "owner",
        actorId: input.actor.userId,
        actorName: input.actor.name,
        agentId: task.agentId,
        taskId: task.id,
        message: `Tarefa preservada e pausada no encerramento: ${task.title}`,
      });
    }
  }
  for (const execution of next.agentExecutions) {
    if (execution.runId === run.id && execution.status === "running") {
      execution.status = "cancelled";
      execution.finishedAt = now;
      execution.error = "office_closed";
    }
  }
  for (const approval of next.agentApprovals) {
    if (approval.runId === run.id && approval.status === "pending") {
      approval.status = "expired";
      approval.decidedAt = now;
      approval.decidedByName = input.actor.name;
      approval.decisionNote = "Expediente encerrado antes da decisão.";
      appendEvent(next, {
        at: now,
        day: run.day,
        runId: run.id,
        type: "task.approval_rejected",
        actorType: "system",
        actorId: "system",
        approvalId: approval.id,
        taskId: approval.taskId,
        message: `Aprovação expirada no encerramento: ${approval.title}`,
      });
    }
  }
  for (const agent of AGENT_CATALOG) {
    const state = getAgentState(next, agent.id);
    if (!state || state.status === "paused") continue;
    changeAgentState(next, agent.id, "paused", {
      at: now,
      day: run.day,
      runId: run.id,
      taskId: state.currentTaskId,
      reason,
      actor: "owner",
    });
  }

  const runTasks = next.agentTasks.filter((task) => task.runId === run.id);
  const runExecutions = next.agentExecutions.filter((execution) => execution.runId === run.id);
  const summary: AgentDaySummary = {
    summary: `Expediente encerrado com ${runTasks.filter((task) => task.status === "done").length} tarefa(s) concluída(s), ${runTasks.filter((task) => task.status === "blocked").length} bloqueio(s) e ${runTasks.filter((task) => task.status === "paused").length} tarefa(s) preservada(s) para auditoria.`,
    facts: [
      fact(`Plano ${plan?.id || "não encontrado"} encerrado em ${now}.`, [
        `plan:${plan?.id || "missing"}`,
      ]),
      fact(`${runExecutions.length} execução(ões) registrada(s) no expediente.`, [
        `executions:${runExecutions.map((execution) => execution.id).join(",") || "none"}`,
      ]),
    ],
    hypotheses: [],
    suggestions: [
      {
        statement:
          "Revisar os bloqueios do dia antes de autorizar um novo expediente; eles indicam configuração ou evidência ausente.",
        requiresApproval: false,
      },
    ],
    metrics: {
      tasksDone: runTasks.filter((task) => task.status === "done").length,
      tasksBlocked: runTasks.filter((task) => task.status === "blocked").length,
      tasksAwaitingApproval: runTasks.filter((task) => task.status === "awaiting_approval").length,
      tasksCancelled: runTasks.filter((task) => task.status === "cancelled").length,
      executions: runExecutions.length,
      costBrl: runExecutions.reduce((total, execution) => total + (execution.costBrl || 0), 0),
    },
  };
  if (plan) {
    plan.status = "closed";
    plan.closedAt = now;
    plan.summary = summary;
    appendEvent(next, {
      at: now,
      day: run.day,
      runId: run.id,
      type: "plan.closed",
      actorType: "system",
      actorId: "system",
      agentId: "coordinator",
      message: `Plano ${plan.id} encerrado e preservado para auditoria.`,
    });
  }

  const summaryTask = createTask(
    next,
    {
      runId: run.id,
      planId: plan?.id,
      kind: "coordination.summarize_day",
      title: "Resumir o expediente",
      agentId: "coordinator",
      createdByAgentId: "coordinator",
      origin: "system",
      priority: "medium",
      input: { day: run.day, planId: plan?.id },
      acceptanceCriteria: [
        "Resumo baseado em execuções e tarefas registradas.",
        "Bloqueios e custos visíveis ao proprietário.",
      ],
      idempotencyKey: `summary:${run.id}`,
      status: "done",
      maxAttempts: 1,
    },
    getAgentPolicy(next),
    now,
  );
  summaryTask.attempts = 1;
  const summaryExecutionId = newId("exec");
  summaryTask.executionIds = [summaryExecutionId];
  summaryTask.result = {
    summary: summary.summary,
    facts: summary.facts,
    hypotheses: summary.hypotheses,
    suggestions: summary.suggestions,
    data: { metrics: summary.metrics },
  };
  summaryTask.evidence = [
    {
      id: newId("evidence"),
      kind: "event",
      label: "Resumo do expediente",
      reference: plan?.id || run.id,
      capturedAt: now,
      details: `${runTasks.length} tarefa(s) analisada(s)`,
    },
  ];
  next.agentExecutions = [
    ...next.agentExecutions,
    {
      id: summaryExecutionId,
      runId: run.id,
      taskId: summaryTask.id,
      agentId: "coordinator",
      attempt: 1,
      status: "succeeded",
      startedAt: now,
      finishedAt: now,
      durationMs: 0,
      promptId: summaryTask.promptId,
      promptVersion: summaryTask.promptVersion,
      toolCalls: [
        {
          id: newId("tool"),
          toolId: "day.summarize",
          status: "succeeded",
          startedAt: now,
          finishedAt: now,
          inputSummary: "Consolidação das execuções do dia",
          outputSummary: summary.summary,
        },
      ],
      costBrl: 0,
      result: summaryTask.result,
      evidence: summaryTask.evidence,
    },
  ];

  appendEvent(next, {
    at: now,
    day: run.day,
    runId: run.id,
    type: "office.closed",
    actorType: "owner",
    actorId: input.actor.userId,
    actorName: input.actor.name,
    message: `${input.actor.name} encerrou o expediente.`,
    data: { reason, metrics: summary.metrics },
  });
  appendEvent(next, {
    at: now,
    day: run.day,
    runId: run.id,
    type: "day.summarized",
    actorType: "agent",
    actorId: "coordinator",
    actorName: agentName("coordinator"),
    agentId: "coordinator",
    taskId: summaryTask.id,
    message: summary.summary,
    data: { metrics: summary.metrics },
  });
  return { data: next, run, plan };
}

/* -------------------------------------------------------------------------- */
/* Queue selection, claims and completion                                      */
/* -------------------------------------------------------------------------- */

export function nextEligibleTask(data: AppData, day: string): AgentTask | undefined {
  const run = getCurrentRun(data, day);
  if (!run || run.status !== "authorized") return undefined;
  const done = new Set(
    data.agentTasks.filter((task) => task.status === "done").map((task) => task.id),
  );
  const priorityRank: Record<Priority, number> = { high: 0, medium: 1, low: 2 };
  return [...data.agentTasks]
    .filter((task) => task.runId === run.id)
    .filter((task) => task.status === "ready")
    .filter((task) => task.dependsOnTaskIds.every((id) => done.has(id)))
    .filter((task) => task.attempts < task.maxAttempts)
    .filter((task) => {
      const state = getAgentState(data, task.agentId);
      if (!state || state.status === "paused" || state.status === "blocked") return false;
      const active = data.agentTasks.some(
        (candidate) =>
          candidate.runId === task.runId &&
          candidate.agentId === task.agentId &&
          (candidate.status === "in_progress" || candidate.status === "awaiting_approval"),
      );
      return !active;
    })
    .sort(
      (a, b) =>
        priorityRank[a.priority] - priorityRank[b.priority] ||
        a.createdAt.localeCompare(b.createdAt),
    )[0];
}

export function settleIdleAgents(
  data: AppData,
  day: string,
  now: string,
): { data: AppData; changed: boolean } {
  const run = getCurrentRun(data, day);
  if (!run || run.status !== "authorized") return { data, changed: false };
  const next = structuredClone(data);
  let changed = false;
  for (const agent of AGENT_CATALOG) {
    const state = getAgentState(next, agent.id);
    if (!state || state.status !== "available") continue;
    const hasOpenTask = next.agentTasks.some(
      (task) =>
        task.runId === run.id &&
        task.agentId === agent.id &&
        (task.status === "ready" || task.status === "in_progress"),
    );
    if (hasOpenTask) continue;
    const result = changeAgentState(next, agent.id, "sleeping", {
      at: now,
      day: run.day,
      runId: run.id,
      actor: "system",
    });
    if (result.ok) changed = true;
  }
  return { data: next, changed };
}

export interface ClaimResult {
  data: AppData;
  task?: AgentTask | undefined;
  execution?: AgentExecution | undefined;
  error?: string | undefined;
}

export function claimAgentTask(
  data: AppData,
  input: { day: string; taskId: string; deviceId: string; now: string },
): ClaimResult {
  const run = getCurrentRun(data, input.day);
  if (!run || run.status !== "authorized") return { data, error: "office_not_authorized" };
  const next = structuredClone(data);
  const task = next.agentTasks.find((item) => item.id === input.taskId);
  if (!task || task.runId !== run.id) return { data, error: "task_not_found" };
  if (task.status !== "ready") return { data, error: "task_not_ready" };
  if (task.attempts >= task.maxAttempts) return { data, error: "attempt_limit_reached" };
  const done = new Set(
    next.agentTasks.filter((item) => item.status === "done").map((item) => item.id),
  );
  if (!task.dependsOnTaskIds.every((id) => done.has(id)))
    return { data, error: "dependencies_open" };
  const state = getAgentState(next, task.agentId);
  if (!state) return { data, error: "agent_state_missing" };
  if (state.status === "paused" || state.status === "blocked") {
    return { data, error: "agent_not_available" };
  }
  if (
    state.status === "working" ||
    state.status === "in_meeting" ||
    state.status === "awaiting_approval"
  ) {
    return { data, error: "agent_busy" };
  }
  if (state.status === "sleeping") {
    const wake = changeAgentState(next, task.agentId, "available", {
      at: input.now,
      day: run.day,
      runId: run.id,
      actor: "system",
    });
    if (!wake.ok) return { data, error: wake.error };
  }
  const executionId = newId("exec");
  const execution: AgentExecution = {
    id: executionId,
    runId: run.id,
    taskId: task.id,
    agentId: task.agentId,
    attempt: task.attempts + 1,
    status: "running",
    startedAt: input.now,
    promptId: task.promptId,
    promptVersion: task.promptVersion,
    toolCalls: [],
    costBrl: 0,
    evidence: [],
  };
  next.agentExecutions = [...next.agentExecutions, execution];
  task.status = "in_progress";
  task.attempts += 1;
  task.executionIds = [...task.executionIds, executionId];
  task.lease = {
    deviceId: input.deviceId,
    expiresAt: new Date(new Date(input.now).getTime() + task.timeoutMs).toISOString(),
  };
  task.error = undefined;
  task.blockedReason = undefined;
  task.updatedAt = input.now;
  const working = changeAgentState(next, task.agentId, "working", {
    at: input.now,
    day: run.day,
    runId: run.id,
    taskId: task.id,
    executionId,
    actor: "agent",
  });
  if (!working.ok) return { data, error: working.error };
  appendEvent(next, {
    at: input.now,
    day: run.day,
    runId: run.id,
    type: "task.started",
    actorType: "agent",
    actorId: task.agentId,
    actorName: agentName(task.agentId),
    agentId: task.agentId,
    taskId: task.id,
    message: `${agentName(task.agentId)} iniciou: ${task.title}`,
    data: {
      attempt: task.attempts,
      promptVersion: task.promptVersion,
      executionId,
    },
  });
  return {
    data: next,
    task: structuredClone(task),
    execution: structuredClone(execution),
  };
}

function createApprovalFromDraft(
  data: AppData,
  task: AgentTask,
  execution: AgentExecution | undefined,
  draft: NonNullable<AgentTaskOutcome["approval"]>,
  now: string,
): AgentApproval {
  const approval: AgentApproval = {
    id: newId("approval"),
    runId: task.runId,
    taskId: task.id,
    executionId: execution?.id,
    agentId: task.agentId,
    type: draft.type,
    title: draft.title,
    summary: draft.summary,
    requestedAction: draft.requestedAction,
    recipient: draft.recipient,
    dataSummary: draft.dataSummary,
    effect: draft.effect,
    risk: draft.risk,
    payload: draft.payload,
    status: "pending",
    requestedAt: now,
  };
  data.agentApprovals = [...data.agentApprovals, approval];
  task.approvalId = approval.id;
  return approval;
}

export function completeAgentTask(
  data: AppData,
  input: {
    taskId: string;
    executionId: string;
    outcome: AgentTaskOutcome;
    now: string;
  },
): { data: AppData; error?: string | undefined } {
  const next = structuredClone(data);
  const task = next.agentTasks.find((item) => item.id === input.taskId);
  if (!task || task.status !== "in_progress") return { data, error: "task_not_in_progress" };
  const execution = next.agentExecutions.find((item) => item.id === input.executionId);
  if (!execution || execution.status !== "running") return { data, error: "execution_not_running" };
  const run = next.officeRuns.find((item) => item.id === task.runId);
  if (!run) return { data, error: "run_not_found" };
  const policy = getAgentPolicy(next);
  const now = input.now;
  const cost = Math.max(0, Number(input.outcome.costBrl || 0));
  const spentBefore = next.agentExecutions
    .filter((item) => item.runId === task.runId && item.id !== execution.id)
    .reduce((total, item) => total + (item.costBrl || 0), 0);
  const costOverrun = cost > task.costLimitBrl || spentBefore + cost > policy.dailyBudgetBrl;

  execution.finishedAt = now;
  execution.durationMs = Math.max(
    0,
    new Date(now).getTime() - new Date(execution.startedAt).getTime(),
  );
  execution.toolCalls = input.outcome.toolCalls;
  execution.costBrl = cost;
  execution.result = input.outcome.result;
  execution.evidence = input.outcome.evidence;
  task.costBrl = (task.costBrl || 0) + cost;
  task.result = input.outcome.result;
  task.evidence = [...task.evidence, ...input.outcome.evidence];
  task.lease = undefined;
  task.updatedAt = now;

  let finalStatus: AgentTaskOutcome["status"] = input.outcome.status;
  if (costOverrun && finalStatus === "done") finalStatus = "awaiting_approval";

  if (finalStatus === "done") {
    task.status = "done";
    task.error = undefined;
    task.blockedReason = undefined;
    execution.status = "succeeded";
    appendEvent(next, {
      at: now,
      day: run.day,
      runId: run.id,
      type: "task.completed",
      actorType: "agent",
      actorId: task.agentId,
      actorName: agentName(task.agentId),
      agentId: task.agentId,
      taskId: task.id,
      message: `${agentName(task.agentId)} concluiu: ${task.title}`,
      data: { executionId: execution.id, costBrl: cost },
    });
  } else if (finalStatus === "blocked") {
    task.status = "blocked";
    task.blockedReason =
      input.outcome.blockedReason ||
      input.outcome.result.summary ||
      "Informação essencial ausente.";
    task.error = input.outcome.error;
    execution.status = "blocked";
    execution.blockedReason = task.blockedReason;
    execution.error = input.outcome.error;
    const plan = next.agentPlans.find((item) => item.id === task.planId);
    if (plan) {
      const blocker = `${agentName(task.agentId)} bloqueou "${task.title}": ${task.blockedReason}`;
      plan.blockers = Array.from(new Set([...plan.blockers, blocker]));
    }
    appendEvent(next, {
      at: now,
      day: run.day,
      runId: run.id,
      type: "task.blocked",
      actorType: "agent",
      actorId: task.agentId,
      actorName: agentName(task.agentId),
      agentId: task.agentId,
      taskId: task.id,
      message: `${task.title} bloqueada: ${task.blockedReason}`,
      data: { executionId: execution.id, escalatedTo: "coordinator" },
    });
  } else if (finalStatus === "awaiting_approval") {
    task.status = "awaiting_approval";
    task.blockedReason = undefined;
    execution.status = "awaiting_approval";
  } else {
    task.error = input.outcome.error || "execution_failed";
    if (input.outcome.retryable !== false && task.attempts < task.maxAttempts) {
      task.status = "ready";
      execution.status = "failed";
      appendEvent(next, {
        at: now,
        day: run.day,
        runId: run.id,
        type: "task.failed",
        actorType: "agent",
        actorId: task.agentId,
        actorName: agentName(task.agentId),
        agentId: task.agentId,
        taskId: task.id,
        message: `Falha temporária em ${task.title}; nova tentativa será feita (${task.attempts}/${task.maxAttempts}).`,
        data: { error: task.error },
      });
      finalStatus = "failed";
    } else {
      task.status = "failed";
      execution.status = "failed";
      appendEvent(next, {
        at: now,
        day: run.day,
        runId: run.id,
        type: "task.failed",
        actorType: "agent",
        actorId: task.agentId,
        actorName: agentName(task.agentId),
        agentId: task.agentId,
        taskId: task.id,
        message: `${task.title} falhou: ${task.error}`,
        data: { error: task.error },
      });
    }
  }

  if (costOverrun && (finalStatus === "awaiting_approval" || input.outcome.status === "done")) {
    const approval = createApprovalFromDraft(
      next,
      task,
      execution,
      {
        type: "cost_limit",
        title: `Custo acima do limite em ${task.title}`,
        summary: `A execução custou ${formatCurrency(cost)} e o limite da tarefa é ${formatCurrency(task.costLimitBrl)}; o limite diário é ${formatCurrency(policy.dailyBudgetBrl)}.`,
        requestedAction: "Autorizar o custo registrado e liberar a conclusão da tarefa.",
        dataSummary: `Execução ${execution.id}, tentativa ${execution.attempt}, tarefa ${task.id}.`,
        effect:
          "O valor será contabilizado no resumo do expediente; nenhuma cobrança é feita automaticamente.",
        risk: "high",
        payload: { taskId: task.id, executionId: execution.id, costBrl: cost },
      },
      now,
    );
    task.status = "awaiting_approval";
    execution.status = "awaiting_approval";
    appendEvent(next, {
      at: now,
      day: run.day,
      runId: run.id,
      type: "task.cost_limit",
      actorType: "system",
      actorId: "system",
      agentId: task.agentId,
      taskId: task.id,
      approvalId: approval.id,
      message: `Limite de custo excedido em ${task.title}. Aprovação obrigatória.`,
      data: { costBrl: cost, executionId: execution.id },
    });
  } else if (finalStatus === "awaiting_approval" && input.outcome.approval) {
    const approval = createApprovalFromDraft(next, task, execution, input.outcome.approval, now);
    execution.status = "awaiting_approval";
    appendEvent(next, {
      at: now,
      day: run.day,
      runId: run.id,
      type: "task.approval_requested",
      actorType: "agent",
      actorId: task.agentId,
      actorName: agentName(task.agentId),
      agentId: task.agentId,
      taskId: task.id,
      approvalId: approval.id,
      message: `Aprovação solicitada: ${approval.title}`,
      data: {
        type: approval.type,
        recipient: approval.recipient,
        effect: approval.effect,
        risk: approval.risk,
      },
    });
  } else if (finalStatus === "awaiting_approval" && !input.outcome.approval) {
    task.status = "blocked";
    task.blockedReason = "Aprovação necessária sem pedido estruturado.";
    execution.status = "blocked";
    appendEvent(next, {
      at: now,
      day: run.day,
      runId: run.id,
      type: "task.blocked",
      actorType: "system",
      actorId: "system",
      agentId: task.agentId,
      taskId: task.id,
      message: `${task.title} bloqueada: pedido de aprovação ausente.`,
    });
  }

  if (task.status === "done" && input.outcome.childTasks?.length) {
    const existingKeys = new Set(
      next.agentTasks
        .filter((item) => item.runId === task.runId)
        .map((item) => item.idempotencyKey),
    );
    for (const draft of input.outcome.childTasks) {
      if (existingKeys.has(draft.idempotencyKey)) continue;
      createTask(
        next,
        {
          runId: task.runId,
          planId: task.planId,
          parentTaskId: task.id,
          kind: draft.kind,
          title: draft.title,
          description: draft.description,
          agentId: draft.agentId,
          createdByAgentId: task.agentId,
          origin: task.agentId === "coordinator" ? "coordinator" : "leader",
          priority: draft.priority,
          input: draft.input,
          acceptanceCriteria: draft.acceptanceCriteria,
          dependsOnTaskIds: draft.dependsOnTaskIds || [task.id],
          handoffContext: draft.handoffContext,
          idempotencyKey: draft.idempotencyKey,
          maxAttempts: draft.maxAttempts,
          costLimitBrl: draft.costLimitBrl,
        },
        policy,
        now,
      );
      existingKeys.add(draft.idempotencyKey);
    }
    promoteDependentTasks(next, task.runId, now);
  }

  const state = getAgentState(next, task.agentId);
  if (state) {
    if (task.status === "done") {
      changeAgentState(next, task.agentId, "available", {
        at: now,
        day: run.day,
        runId: run.id,
        actor: "agent",
      });
    } else if (task.status === "awaiting_approval") {
      changeAgentState(next, task.agentId, "awaiting_approval", {
        at: now,
        day: run.day,
        runId: run.id,
        taskId: task.id,
        executionId: execution.id,
        actor: "agent",
      });
    } else if (task.status === "blocked" || task.status === "failed") {
      changeAgentState(next, task.agentId, "blocked", {
        at: now,
        day: run.day,
        runId: run.id,
        taskId: task.id,
        reason: task.blockedReason || task.error || "Execução bloqueada",
        actor: "agent",
      });
    } else if (task.status === "ready") {
      changeAgentState(next, task.agentId, "available", {
        at: now,
        day: run.day,
        runId: run.id,
        actor: "agent",
      });
    }
  }
  return { data: next };
}

/* -------------------------------------------------------------------------- */
/* Approvals and manual interventions                                          */
/* -------------------------------------------------------------------------- */

export function decideAgentApproval(
  data: AppData,
  input: {
    approvalId: string;
    decision: "approved" | "rejected";
    note?: string | undefined;
    now: string;
    actor: AgentActor;
  },
): { data: AppData; error?: string | undefined } {
  if (!input.actor.userId) return { data, error: "owner_authentication_required" };
  const next = structuredClone(data);
  const approval = next.agentApprovals.find((item) => item.id === input.approvalId);
  if (!approval) return { data, error: "approval_not_found" };
  if (approval.status !== "pending") return { data, error: "approval_not_pending" };
  const run = next.officeRuns.find((item) => item.id === approval.runId);
  if (!run || run.status === "closed") return { data, error: "office_closed" };
  const note = String(input.note || "")
    .trim()
    .slice(0, 500);
  if (input.decision === "rejected" && note.length < 3) {
    return { data, error: "rejection_note_required" };
  }
  const task = next.agentTasks.find((item) => item.id === approval.taskId);
  if (!task) return { data, error: "task_not_found" };
  approval.status = input.decision;
  approval.decidedAt = input.now;
  approval.decidedByUserId = input.actor.userId;
  approval.decidedByName = input.actor.name;
  approval.decisionNote = note;
  task.updatedAt = input.now;
  task.approvalId = approval.id;
  if (input.decision === "approved") {
    task.status = "ready";
    task.error = undefined;
    task.blockedReason = undefined;
    appendEvent(next, {
      at: input.now,
      day: run.day,
      runId: run.id,
      type: "task.approval_granted",
      actorType: "owner",
      actorId: input.actor.userId,
      actorName: input.actor.name,
      agentId: approval.agentId,
      taskId: task.id,
      approvalId: approval.id,
      message: `${input.actor.name} aprovou: ${approval.title}`,
      data: { effect: approval.effect, note },
    });
    const state = getAgentState(next, approval.agentId);
    if (state?.status === "awaiting_approval") {
      changeAgentState(next, approval.agentId, "available", {
        at: input.now,
        day: run.day,
        runId: run.id,
        actor: "owner",
      });
    }
  } else {
    task.status = "cancelled";
    task.blockedReason = `Aprovação rejeitada: ${note}`;
    appendEvent(next, {
      at: input.now,
      day: run.day,
      runId: run.id,
      type: "task.approval_rejected",
      actorType: "owner",
      actorId: input.actor.userId,
      actorName: input.actor.name,
      agentId: approval.agentId,
      taskId: task.id,
      approvalId: approval.id,
      message: `${input.actor.name} rejeitou: ${approval.title}`,
      data: { note },
    });
    const state = getAgentState(next, approval.agentId);
    if (state?.status === "awaiting_approval") {
      changeAgentState(next, approval.agentId, "available", {
        at: input.now,
        day: run.day,
        runId: run.id,
        actor: "owner",
      });
    }
  }
  return { data: next };
}

export function resumeAgentTask(
  data: AppData,
  input: { taskId: string; note?: string | undefined; now: string; actor: AgentActor },
): { data: AppData; error?: string | undefined } {
  if (!input.actor.userId) return { data, error: "owner_authentication_required" };
  const next = structuredClone(data);
  const task = next.agentTasks.find((item) => item.id === input.taskId);
  if (!task) return { data, error: "task_not_found" };
  const run = next.officeRuns.find((item) => item.id === task.runId);
  if (!run || run.status !== "authorized") return { data, error: "office_not_authorized" };
  if (!["blocked", "failed", "paused"].includes(task.status)) {
    return { data, error: "task_not_resumable" };
  }
  if (task.attempts >= task.maxAttempts) {
    task.maxAttempts = task.attempts + 1;
  }
  task.status = "ready";
  task.error = undefined;
  task.blockedReason = undefined;
  task.resumedAt = input.now;
  task.resumeNote = String(input.note || "Retomada manual pelo proprietário").slice(0, 500);
  task.updatedAt = input.now;
  appendEvent(next, {
    at: input.now,
    day: run.day,
    runId: run.id,
    type: "task.resumed",
    actorType: "owner",
    actorId: input.actor.userId,
    actorName: input.actor.name,
    agentId: task.agentId,
    taskId: task.id,
    message: `${input.actor.name} devolveu a tarefa à fila: ${task.title}`,
    data: { note: task.resumeNote },
  });
  const state = getAgentState(next, task.agentId);
  if (state?.status === "blocked" || state?.status === "paused") {
    changeAgentState(next, task.agentId, "available", {
      at: input.now,
      day: run.day,
      runId: run.id,
      actor: "owner",
    });
  }
  return { data: next };
}

export function cancelAgentTask(
  data: AppData,
  input: { taskId: string; note?: string | undefined; now: string; actor: AgentActor },
): { data: AppData; error?: string | undefined } {
  if (!input.actor.userId) return { data, error: "owner_authentication_required" };
  const next = structuredClone(data);
  const task = next.agentTasks.find((item) => item.id === input.taskId);
  if (!task) return { data, error: "task_not_found" };
  if (task.status === "done" || task.status === "cancelled") {
    return { data, error: "task_terminal" };
  }
  const run = next.officeRuns.find((item) => item.id === task.runId);
  task.status = "cancelled";
  task.blockedReason = String(input.note || "Cancelada pelo proprietário").slice(0, 500);
  task.updatedAt = input.now;
  task.lease = undefined;
  for (const execution of next.agentExecutions) {
    if (execution.taskId === task.id && execution.status === "running") {
      execution.status = "cancelled";
      execution.finishedAt = input.now;
      execution.error = "cancelled_by_owner";
    }
  }
  for (const approval of next.agentApprovals) {
    if (approval.taskId === task.id && approval.status === "pending") {
      approval.status = "expired";
      approval.decidedAt = input.now;
      approval.decidedByUserId = input.actor.userId;
      approval.decidedByName = input.actor.name;
      approval.decisionNote = "Tarefa cancelada pelo proprietário.";
    }
  }
  appendEvent(next, {
    at: input.now,
    day: run?.day || "",
    runId: task.runId,
    type: "task.cancelled",
    actorType: "owner",
    actorId: input.actor.userId,
    actorName: input.actor.name,
    agentId: task.agentId,
    taskId: task.id,
    message: `${input.actor.name} cancelou: ${task.title}`,
  });
  const state = getAgentState(next, task.agentId);
  if (state?.status === "working" || state?.status === "awaiting_approval") {
    changeAgentState(next, task.agentId, "available", {
      at: input.now,
      day: run?.day || "",
      runId: task.runId,
      actor: "owner",
    });
  }
  return { data: next };
}

/* -------------------------------------------------------------------------- */
/* Meetings                                                                    */
/* -------------------------------------------------------------------------- */

export function conveneAgentMeeting(
  data: AppData,
  input: {
    day: string;
    now: string;
    actor: AgentActor;
    title: string;
    agenda: string;
    participantAgentIds: string[];
  },
): { data: AppData; meeting?: AgentMeeting | undefined; error?: string | undefined } {
  if (!input.actor.userId) return { data, error: "owner_authentication_required" };
  const run = getCurrentRun(data, input.day);
  if (!run || run.status !== "authorized") return { data, error: "office_not_authorized" };
  const participants = Array.from(new Set(input.participantAgentIds)).filter((id) =>
    AGENT_BY_ID.has(id),
  );
  if (participants.length < 2) return { data, error: "meeting_requires_two_agents" };
  const next = structuredClone(data);
  for (const agentId of participants) {
    const state = getAgentState(next, agentId);
    if (!state || (state.status !== "available" && state.status !== "sleeping")) {
      return { data, error: `agent_not_available:${agentId}` };
    }
  }
  const meeting: AgentMeeting = {
    id: newId("meeting"),
    runId: run.id,
    title: String(input.title || "Alinhamento operacional").slice(0, 180),
    agenda: String(input.agenda || "").slice(0, 1200),
    participantAgentIds: participants,
    relatedTaskIds: [],
    status: "open",
    createdByAgentId: "coordinator",
    createdAt: input.now,
  };
  next.agentMeetings = [...next.agentMeetings, meeting];
  for (const agentId of participants) {
    const state = getAgentState(next, agentId);
    if (state?.status === "sleeping") {
      changeAgentState(next, agentId, "available", {
        at: input.now,
        day: run.day,
        runId: run.id,
        actor: "agent",
      });
    }
    changeAgentState(next, agentId, "in_meeting", {
      at: input.now,
      day: run.day,
      runId: run.id,
      actor: "agent",
    });
  }
  appendEvent(next, {
    at: input.now,
    day: run.day,
    runId: run.id,
    type: "meeting.convened",
    actorType: "owner",
    actorId: input.actor.userId,
    actorName: input.actor.name,
    meetingId: meeting.id,
    message: `Reunião convocada: ${meeting.title}`,
    data: { participants, agenda: meeting.agenda },
  });
  return { data: next, meeting };
}

export function closeAgentMeeting(
  data: AppData,
  input: { meetingId: string; decision: string; now: string; actor: AgentActor },
): { data: AppData; error?: string | undefined } {
  if (!input.actor.userId) return { data, error: "owner_authentication_required" };
  if (String(input.decision || "").trim().length < 3) {
    return { data, error: "meeting_decision_required" };
  }
  const next = structuredClone(data);
  const meeting = next.agentMeetings.find((item) => item.id === input.meetingId);
  if (!meeting) return { data, error: "meeting_not_found" };
  if (meeting.status !== "open") return { data, error: "meeting_not_open" };
  const run = next.officeRuns.find((item) => item.id === meeting.runId);
  meeting.status = "completed";
  meeting.closedAt = input.now;
  meeting.decision = String(input.decision).slice(0, 1200);
  for (const agentId of meeting.participantAgentIds) {
    const state = getAgentState(next, agentId);
    if (state?.status === "in_meeting") {
      changeAgentState(next, agentId, "available", {
        at: input.now,
        day: run?.day || "",
        runId: meeting.runId,
        actor: "owner",
      });
    }
  }
  appendEvent(next, {
    at: input.now,
    day: run?.day || "",
    runId: meeting.runId,
    type: "meeting.closed",
    actorType: "owner",
    actorId: input.actor.userId,
    actorName: input.actor.name,
    meetingId: meeting.id,
    message: `Reunião concluída: ${meeting.title}`,
    data: { decision: meeting.decision },
  });
  return { data: next };
}

/* -------------------------------------------------------------------------- */
/* Recovery and normalization                                                  */
/* -------------------------------------------------------------------------- */

export function reconcileAgentRuntime(data: AppData, loginDay: string, now: string): AppData {
  const next = structuredClone(data);
  let changed = false;

  for (const run of next.officeRuns) {
    if (run.status === "closed") continue;
    if (run.day < loginDay) {
      expireRun(next, run, now, "Autorização diária encerrada automaticamente");
      changed = true;
    }
  }

  for (const execution of next.agentExecutions) {
    if (execution.status !== "running") continue;
    const task = next.agentTasks.find((item) => item.id === execution.taskId);
    const age = new Date(now).getTime() - new Date(execution.startedAt).getTime();
    const maxAge = Math.max((task?.timeoutMs || 120_000) * 2, 120_000);
    if (age > maxAge) {
      execution.status = "timed_out";
      execution.finishedAt = now;
      execution.error = "execution_interrupted";
      if (task && task.status === "in_progress") {
        task.status = "paused";
        task.blockedReason = "Execução interrompida antes da conclusão. Revise e retome.";
        task.lease = undefined;
        task.updatedAt = now;
      }
      appendEvent(next, {
        at: now,
        day: task
          ? next.officeRuns.find((run) => run.id === task.runId)?.day || loginDay
          : loginDay,
        runId: execution.runId,
        type: "execution.recovered",
        actorType: "system",
        actorId: "system",
        agentId: execution.agentId,
        taskId: execution.taskId,
        message: "Execução interrompida recuperada. Nenhum trabalho foi declarado concluído.",
      });
      changed = true;
    }
  }

  for (const task of next.agentTasks) {
    if (task.status !== "in_progress") continue;
    const execution = next.agentExecutions.find(
      (item) => item.taskId === task.id && item.status === "running",
    );
    if (!execution) {
      task.status = "paused";
      task.blockedReason = "Sem execução ativa registrada.";
      task.lease = undefined;
      task.updatedAt = now;
      changed = true;
    }
  }

  const todayRun = getCurrentRun(next, loginDay);
  const officeOpen = todayRun?.status === "authorized";
  if (!officeOpen) {
    for (const agent of AGENT_CATALOG) {
      const state = getAgentState(next, agent.id);
      if (
        state &&
        (state.status === "working" ||
          state.status === "available" ||
          state.status === "in_meeting" ||
          state.status === "awaiting_approval" ||
          state.status === "blocked")
      ) {
        const result = changeAgentState(next, agent.id, "paused", {
          at: now,
          day: loginDay,
          runId: todayRun?.id,
          taskId: state.currentTaskId,
          reason: "Expediente não autorizado",
          actor: "system",
        });
        if (result.ok) changed = true;
      }
    }
  } else {
    for (const agent of AGENT_CATALOG) {
      const state = getAgentState(next, agent.id);
      if (!state) continue;
      if (state.status === "working") {
        const active = next.agentTasks.some(
          (task) =>
            task.agentId === agent.id &&
            task.runId === todayRun.id &&
            task.status === "in_progress",
        );
        if (!active) {
          const result = changeAgentState(next, agent.id, "blocked", {
            at: now,
            day: loginDay,
            runId: todayRun.id,
            reason: "Trabalho sem execução ativa",
            actor: "system",
          });
          if (result.ok) changed = true;
        }
      }
      if (state.status === "in_meeting") {
        const openMeeting = next.agentMeetings.some(
          (meeting) => meeting.status === "open" && meeting.participantAgentIds.includes(agent.id),
        );
        if (!openMeeting) {
          const result = changeAgentState(next, agent.id, "available", {
            at: now,
            day: loginDay,
            runId: todayRun.id,
            actor: "system",
          });
          if (result.ok) changed = true;
        }
      }
      if (state.status === "awaiting_approval") {
        const pending = next.agentApprovals.some(
          (approval) =>
            approval.agentId === agent.id &&
            approval.runId === todayRun.id &&
            approval.status === "pending",
        );
        if (!pending) {
          const result = changeAgentState(next, agent.id, "available", {
            at: now,
            day: loginDay,
            runId: todayRun.id,
            actor: "system",
          });
          if (result.ok) changed = true;
        }
      }
    }
  }

  if (!changed) return data;
  return next;
}

/* -------------------------------------------------------------------------- */
/* Persistence normalization                                                   */
/* -------------------------------------------------------------------------- */

function normalizePolicy(value: unknown): AgentPolicy {
  const raw = asRecords(value)[0] || {};
  return {
    ...DEFAULT_AGENT_POLICY,
    id: "default",
    dailyBudgetBrl: clampNumber(
      raw["dailyBudgetBrl"],
      DEFAULT_AGENT_POLICY.dailyBudgetBrl,
      0,
      1_000_000,
    ),
    perTaskBudgetBrl: clampNumber(
      raw["perTaskBudgetBrl"],
      DEFAULT_AGENT_POLICY.perTaskBudgetBrl,
      0,
      1_000_000,
    ),
    maxAttempts: Math.round(
      clampNumber(raw["maxAttempts"], DEFAULT_AGENT_POLICY.maxAttempts, 1, 5),
    ),
    timeoutMs: Math.round(
      clampNumber(raw["timeoutMs"], DEFAULT_AGENT_POLICY.timeoutMs, 5_000, 900_000),
    ),
    requireApprovalForExternalActions: raw["requireApprovalForExternalActions"] !== false,
    allowAgentResearch: raw["allowAgentResearch"] === true,
    researchQuery: String(raw["researchQuery"] || "").slice(0, 180),
    researchLocation: String(raw["researchLocation"] || "").slice(0, 180),
    researchRegions: Array.from(
      new Set(
        arrayOfStrings(raw["researchRegions"])
          .map((region) => region.trim().slice(0, 180))
          .filter(Boolean),
      ),
    ).slice(0, 20),
    researchRadiusMeters: Math.round(
      clampNumber(
        raw["researchRadiusMeters"],
        DEFAULT_AGENT_POLICY.researchRadiusMeters,
        100,
        50_000,
      ),
    ),
    researchPageSize: Math.round(
      clampNumber(raw["researchPageSize"], DEFAULT_AGENT_POLICY.researchPageSize, 1, 20),
    ),
    updatedAt:
      typeof raw["updatedAt"] === "string" ? raw["updatedAt"] : DEFAULT_AGENT_POLICY.updatedAt,
  };
}

export function normalizeAgentWorkspace(value: Record<string, unknown>): AgentWorkspaceData {
  const now = new Date().toISOString();
  const rawStates = asRecords(value["agentStates"]);
  const stateByAgent = new Map(
    rawStates
      .filter((state) => typeof state["agentId"] === "string")
      .map((state) => [String(state["agentId"]), state]),
  );
  const agentStates: AgentState[] = AGENT_CATALOG.map((agent) => {
    const raw = stateByAgent.get(agent.id);
    const status =
      raw && AGENT_STATE_SET.has(String(raw["status"]))
        ? (raw["status"] as AgentOperationalState)
        : "sleeping";
    return {
      id: raw && typeof raw["id"] === "string" ? raw["id"] : `agent-state:${agent.id}`,
      agentId: agent.id,
      status,
      currentTaskId:
        raw && typeof raw["currentTaskId"] === "string" ? raw["currentTaskId"] : undefined,
      currentExecutionId:
        raw && typeof raw["currentExecutionId"] === "string"
          ? raw["currentExecutionId"]
          : undefined,
      lastTransitionAt:
        raw && typeof raw["lastTransitionAt"] === "string" ? raw["lastTransitionAt"] : now,
      updatedAt: raw && typeof raw["updatedAt"] === "string" ? raw["updatedAt"] : now,
      blockedReason:
        raw && typeof raw["blockedReason"] === "string" ? raw["blockedReason"] : undefined,
      lastEventId: raw && typeof raw["lastEventId"] === "string" ? raw["lastEventId"] : undefined,
    };
  });

  const agentTasks = asRecords(value["agentTasks"])
    .filter(
      (raw) =>
        typeof raw["id"] === "string" &&
        typeof raw["runId"] === "string" &&
        typeof raw["agentId"] === "string" &&
        typeof raw["kind"] === "string",
    )
    .map((raw) => {
      const status = TASK_STATUS_SET.has(String(raw["status"]))
        ? (raw["status"] as AgentTaskStatus)
        : "blocked";
      return {
        ...raw,
        id: String(raw["id"]),
        runId: String(raw["runId"]),
        agentId: String(raw["agentId"]),
        kind: raw["kind"],
        status,
        title: String(
          raw["title"] || AGENT_TASK_KIND_LABELS[raw["kind"] as AgentTask["kind"]] || "Tarefa",
        ),
        dependsOnTaskIds: arrayOfStrings(raw["dependsOnTaskIds"]),
        acceptanceCriteria: arrayOfStrings(raw["acceptanceCriteria"]),
        input: isRecord(raw["input"]) ? raw["input"] : {},
        evidence: Array.isArray(raw["evidence"]) ? raw["evidence"] : [],
        executionIds: arrayOfStrings(raw["executionIds"]),
        attempts: Math.max(0, Number(raw["attempts"]) || 0),
        maxAttempts: Math.max(1, Number(raw["maxAttempts"]) || 2),
        timeoutMs: Math.max(5_000, Number(raw["timeoutMs"]) || 120_000),
        costLimitBrl: Math.max(0, Number(raw["costLimitBrl"]) || 0),
        costBrl: Math.max(0, Number(raw["costBrl"]) || 0),
        priority:
          raw["priority"] === "high" || raw["priority"] === "low" ? raw["priority"] : "medium",
        createdAt: String(raw["createdAt"] || now),
        updatedAt: String(raw["updatedAt"] || now),
        promptId: String(raw["promptId"] || ""),
        promptVersion: String(raw["promptVersion"] || ""),
      } as unknown as AgentTask;
    });

  const agentExecutions = asRecords(value["agentExecutions"])
    .filter(
      (raw) =>
        typeof raw["id"] === "string" &&
        typeof raw["taskId"] === "string" &&
        typeof raw["agentId"] === "string",
    )
    .map((raw) => {
      const status = EXECUTION_STATUS_SET.has(String(raw["status"]))
        ? (raw["status"] as AgentExecutionStatus)
        : "failed";
      return {
        ...raw,
        id: String(raw["id"]),
        taskId: String(raw["taskId"]),
        agentId: String(raw["agentId"]),
        status,
        toolCalls: Array.isArray(raw["toolCalls"]) ? raw["toolCalls"] : [],
        evidence: Array.isArray(raw["evidence"]) ? raw["evidence"] : [],
        costBrl: Math.max(0, Number(raw["costBrl"]) || 0),
        attempt: Math.max(1, Number(raw["attempt"]) || 1),
        startedAt: String(raw["startedAt"] || now),
        promptId: String(raw["promptId"] || ""),
        promptVersion: String(raw["promptVersion"] || ""),
      } as unknown as AgentExecution;
    });

  const agentApprovals = asRecords(value["agentApprovals"])
    .filter(
      (raw) =>
        typeof raw["id"] === "string" &&
        typeof raw["taskId"] === "string" &&
        typeof raw["agentId"] === "string",
    )
    .map((raw) => {
      const status = APPROVAL_STATUS_SET.has(String(raw["status"]))
        ? (raw["status"] as AgentApprovalStatus)
        : "expired";
      return {
        ...raw,
        id: String(raw["id"]),
        taskId: String(raw["taskId"]),
        agentId: String(raw["agentId"]),
        status,
        requestedAt: String(raw["requestedAt"] || now),
        type: raw["type"] || "manual",
        title: String(raw["title"] || "Aprovação"),
        summary: String(raw["summary"] || ""),
        requestedAction: String(raw["requestedAction"] || ""),
        dataSummary: String(raw["dataSummary"] || ""),
        effect: String(raw["effect"] || ""),
        risk:
          raw["risk"] === "critical" || raw["risk"] === "high" || raw["risk"] === "low"
            ? raw["risk"]
            : "medium",
      } as unknown as AgentApproval;
    });

  const agentEvents = asRecords(value["agentEvents"])
    .filter((raw) => typeof raw["id"] === "string" && typeof raw["type"] === "string")
    .map((raw, index) => ({
      ...raw,
      id: String(raw["id"]),
      type: raw["type"],
      sequence: Math.max(1, Number(raw["sequence"]) || index + 1),
      at: String(raw["at"] || now),
      day: String(raw["day"] || ""),
      actorType:
        raw["actorType"] === "owner" || raw["actorType"] === "agent" ? raw["actorType"] : "system",
      actorId: String(raw["actorId"] || "system"),
      message: String(raw["message"] || ""),
    })) as unknown as AgentEvent[];

  const agentPlans = asRecords(value["agentPlans"])
    .filter(
      (raw) =>
        typeof raw["id"] === "string" &&
        typeof raw["runId"] === "string" &&
        typeof raw["day"] === "string",
    )
    .map((raw) => ({
      ...raw,
      id: String(raw["id"]),
      runId: String(raw["runId"]),
      day: String(raw["day"]),
      ownerObjectives: arrayOfStrings(raw["ownerObjectives"]),
      facts: Array.isArray(raw["facts"]) ? raw["facts"] : [],
      hypotheses: Array.isArray(raw["hypotheses"]) ? raw["hypotheses"] : [],
      suggestions: Array.isArray(raw["suggestions"]) ? raw["suggestions"] : [],
      priorities: Array.isArray(raw["priorities"]) ? raw["priorities"] : [],
      taskIds: arrayOfStrings(raw["taskIds"]),
      blockers: arrayOfStrings(raw["blockers"]),
      ownerAttention: arrayOfStrings(raw["ownerAttention"]),
      status: raw["status"] === "closed" ? "closed" : "active",
      createdAt: String(raw["createdAt"] || now),
      promptId: String(raw["promptId"] || ""),
      promptVersion: String(raw["promptVersion"] || ""),
      createdByAgentId: String(raw["createdByAgentId"] || "coordinator"),
      limits: isRecord(raw["limits"])
        ? raw["limits"]
        : {
            dailyBudgetBrl: DEFAULT_AGENT_POLICY.dailyBudgetBrl,
            perTaskBudgetBrl: DEFAULT_AGENT_POLICY.perTaskBudgetBrl,
            maxAttempts: DEFAULT_AGENT_POLICY.maxAttempts,
            timeoutMs: DEFAULT_AGENT_POLICY.timeoutMs,
            externalActions: [],
          },
    })) as unknown as AgentPlan[];

  const agentMeetings = asRecords(value["agentMeetings"])
    .filter((raw) => typeof raw["id"] === "string" && typeof raw["runId"] === "string")
    .map((raw) => ({
      ...raw,
      id: String(raw["id"]),
      runId: String(raw["runId"]),
      title: String(raw["title"] || "Reunião"),
      agenda: String(raw["agenda"] || ""),
      participantAgentIds: arrayOfStrings(raw["participantAgentIds"]),
      relatedTaskIds: arrayOfStrings(raw["relatedTaskIds"]),
      status:
        raw["status"] === "completed" || raw["status"] === "cancelled" ? raw["status"] : "open",
      createdByAgentId: String(raw["createdByAgentId"] || "coordinator"),
      createdAt: String(raw["createdAt"] || now),
    })) as unknown as AgentMeeting[];

  return {
    agentPlans,
    agentTasks,
    agentExecutions,
    agentApprovals,
    agentEvents,
    agentStates,
    agentMeetings,
    agentPolicies: [normalizePolicy(value["agentPolicies"])],
  };
}

/* -------------------------------------------------------------------------- */
/* Read-only helpers for the UI                                                */
/* -------------------------------------------------------------------------- */

export function tasksForRun(data: AppData, runId: string): AgentTask[] {
  return data.agentTasks.filter((task) => task.runId === runId);
}

export function executionsForTask(data: AppData, taskId: string): AgentExecution[] {
  return data.agentExecutions.filter((execution) => execution.taskId === taskId);
}

export function approvalsForRun(data: AppData, runId: string): AgentApproval[] {
  return data.agentApprovals.filter((approval) => approval.runId === runId);
}

export function eventsForRun(data: AppData, runId: string): AgentEvent[] {
  return data.agentEvents.filter((event) => event.runId === runId);
}

export function agentAvailabilityLabel(data: AppData, agentId: string): AgentOperationalState {
  return getAgentState(data, agentId)?.status || "sleeping";
}

export function pendingApprovals(data: AppData): AgentApproval[] {
  return data.agentApprovals.filter((approval) => approval.status === "pending");
}

export function summarizeTaskCounts(tasks: AgentTask[]): Record<AgentTaskStatus, number> {
  const counts: Record<AgentTaskStatus, number> = {
    pending: 0,
    ready: 0,
    in_progress: 0,
    awaiting_approval: 0,
    blocked: 0,
    done: 0,
    failed: 0,
    paused: 0,
    cancelled: 0,
  };
  for (const task of tasks) counts[task.status] += 1;
  return counts;
}

export function taskEvidenceCount(task: AgentTask): number {
  return task.evidence.length + task.executionIds.length;
}

export function provenanceLabel(prospect: Prospect): string {
  return prospect.place?.id
    ? `Google Places · ${prospect.place.id}`
    : `Fonte interna · ${prospect.placeId}`;
}

export function evidenceForTask(task: AgentTask): string[] {
  return task.evidence.map((evidence) => `${evidence.label}: ${evidence.reference}`);
}

export function taskToolCalls(data: AppData, task: AgentTask): AgentToolCall[] {
  return data.agentExecutions
    .filter((execution) => execution.taskId === task.id)
    .flatMap((execution) => execution.toolCalls);
}
