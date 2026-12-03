const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const ts = require("typescript");
const vm = require("node:vm");

function createLoader(mocks = {}) {
  const cache = new Map();
  function load(file) {
    const absolute = path.resolve(file);
    if (cache.has(absolute)) return cache.get(absolute);
    const source = fs.readFileSync(absolute, "utf8");
    const compiled = ts.transpileModule(source, {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        esModuleInterop: true,
      },
    }).outputText;
    const exported = {};
    cache.set(absolute, exported);
    const localRequire = (name) => {
      if (Object.prototype.hasOwnProperty.call(mocks, name)) return mocks[name];
      if (!name.startsWith(".")) throw new Error(`Unexpected import: ${name}`);
      let resolved = path.resolve(path.dirname(absolute), name);
      if (!resolved.endsWith(".ts")) resolved = `${resolved}.ts`;
      return load(resolved);
    };
    vm.runInNewContext(compiled, {
      exports: exported,
      module: { exports: exported },
      require: localRequire,
      console,
      structuredClone,
      crypto: globalThis.crypto,
      Intl,
      Date,
      URL,
      setTimeout,
      clearTimeout,
    });
    return exported;
  }
  return load;
}

const loadEngineModule = createLoader();
const engine = loadEngineModule(path.join(__dirname, "../src/lib/agents/engine.ts"));
const catalog = loadEngineModule(path.join(__dirname, "../src/lib/agents/catalog.ts"));
const handlers = loadEngineModule(path.join(__dirname, "../src/lib/agents/handlers.ts"));
const definitions = loadEngineModule(path.join(__dirname, "../src/lib/agents/definitions.ts"));
const appearance = loadEngineModule(path.join(__dirname, "../src/lib/agents/appearance.ts"));

test("aparência estruturada é normalizada e preservada no perfil do agente", () => {
  const base = catalog.AGENT_BY_ID.get("prospecting-researcher");
  const fallback = appearance.defaultAppearanceFor(base.id);
  const normalized = appearance.normalizeAppearance(
    {
      presetId: "creative",
      spriteVersion: "nexus-v3.1",
      skinTone: "inválido",
      hairStyle: "bun",
      hairColor: "#2b211b",
      face: "round",
      outfit: "hoodie",
      outfitColor: "#b8c7d9",
      accessory: "glasses",
      name: "Visual de teste",
    },
    fallback,
  );
  assert.equal(normalized.hairStyle, "bun");
  assert.equal(normalized.skinTone, fallback.skinTone);
  assert.equal(normalized.outfit, "hoodie");
  assert.equal(normalized.spriteVersion, "nexus-v3.1");

  const saved = definitions.normalizeAgentDefinitions([
    {
      ...base,
      appearance: normalized,
      communicationStyle: {
        formality: "close",
        concision: "short",
        initiative: "proactive",
        tone: "cordial",
      },
    },
  ]);
  assert.equal(saved[0].appearance.hairStyle, "bun");
  assert.equal(saved[0].appearance.accessory, "glasses");
  assert.equal(saved[0].communicationStyle.tone, "cordial");
  assert.equal(saved[0].room, "prospecting");
});

test("perfis editados só reduzem ferramentas e novos perfis não executam diretamente", () => {
  const base = catalog.AGENT_BY_ID.get("prospecting-researcher");
  const saved = definitions.normalizeAgentDefinitions([
    { ...base, name: "Pesquisador local", allowedTools: ["office.read", "whatsapp.send"] },
    {
      ...base,
      id: "custom-12345678",
      templateId: base.id,
      name: "Novo pesquisador",
      allowedTools: ["prospects.search"],
    },
  ]);
  assert.equal(saved[0].name, "Pesquisador local");
  assert.equal(saved[0].allowedTools.includes("whatsapp.send"), false);
  assert.equal(saved[1].active, false);
  assert.equal(definitions.executableAgent(saved, "custom-12345678"), undefined);
});

function emptyData(overrides = {}) {
  const agentWorkspace = engine.normalizeAgentWorkspace({});
  return {
    officeRuns: [],
    ...agentWorkspace,
    clients: [],
    prospects: [],
    messageTemplates: [],
    serviceCatalog: [
      { id: "landing", name: "Landing page", defaultPrice: 2500, unit: "unit" },
      { id: "site", name: "Site institucional", defaultPrice: 4500, unit: "unit" },
    ],
    budgetPricingRules: {
      hourlyRates: { frontend: 150, backend: 180, automation: 170, design: 130, strategy: 160 },
    },
    documents: [],
    contractTemplate: "contract",
    projects: [],
    tasks: [],
    transactions: [],
    financeAccounts: [],
    financeCategories: [],
    financeBudgets: [],
    financeCards: [],
    financeRecurrences: [],
    financeGoals: [],
    financeTransfers: [],
    events: [],
    activity: [],
    files: [],
    showcase: [],
    ...overrides,
  };
}

function place(overrides = {}) {
  return {
    id: "place-1",
    name: "Clinica Horizonte",
    address: "Rua A, 10 - Centro",
    phone: "+55 11 99999-1111",
    website: "",
    websiteKind: "none",
    mapsUrl: "https://maps.google.com/?cid=1",
    rating: 4.7,
    reviewCount: 42,
    category: "clinica",
    types: ["health"],
    latitude: -23.5,
    longitude: -46.6,
    openingHours: ["segunda 08:00–18:00"],
    ...overrides,
  };
}

function prospect(overrides = {}) {
  return {
    id: "prospect-1",
    placeId: "place-1",
    place: place(),
    stage: "new",
    notes: "",
    tags: ["sem site"],
    createdAt: "2026-12-02T11:00:00.000Z",
    updatedAt: "2026-12-02T11:00:00.000Z",
    ...overrides,
  };
}

function template(overrides = {}) {
  return {
    id: "template-1",
    name: "Primeiro contato",
    body: "Olá, {empresa}! Vi que vocês atuam em {categoria} e gostaria de conversar.",
    createdAt: "2026-12-01T12:00:00.000Z",
    updatedAt: "2026-12-01T12:00:00.000Z",
    ...overrides,
  };
}

function project(overrides = {}) {
  return {
    id: "project-1",
    name: "Site da Clínica",
    type: "Site institucional",
    status: "review",
    budget: 4500,
    startDate: "2026-11-20",
    dueDate: "2026-12-20",
    priority: "high",
    members: ["RS"],
    description: "Site institucional para a clínica, com agendamento e conteúdo em português.",
    ...overrides,
  };
}

function taskResult(summary, facts = [], hypotheses = [], suggestions = [], data = undefined) {
  return { summary, facts, hypotheses, suggestions, data };
}

function childDraft(overrides = {}) {
  return {
    agentId: "relationship-agent",
    kind: "outreach.draft",
    title: "Preparar abordagem",
    input: { prospectId: "prospect-1" },
    priority: "high",
    dependsOnTaskIds: [],
    acceptanceCriteria: ["Usar fatos verificados.", "Exigir aprovação."],
    handoffContext: "Contexto real do pipeline.",
    idempotencyKey: "test:outreach",
    ...overrides,
  };
}

function approvalDraft(overrides = {}) {
  return {
    type: "first_contact",
    title: "Primeiro contato com Clinica Horizonte",
    summary: "Enviar uma mensagem de primeiro contato.",
    requestedAction: "Enviar 1 mensagem pelo WhatsApp.",
    recipient: "Clinica Horizonte <+55 11 99999-1111>",
    dataSummary: "Telefone público e modelo aprovado.",
    effect: "Mensagem externa; não pode ser desfeita.",
    risk: "high",
    payload: {
      channel: "whatsapp",
      to: "5511999991111",
      body: "Olá, Clinica Horizonte!",
      prospectId: "prospect-1",
    },
    ...overrides,
  };
}

function handlerTask(kind, agentId, input = {}) {
  const agent = catalog.AGENT_BY_ID.get(agentId);
  return {
    id: "task:handler",
    runId: "office:test",
    planId: "plan:test",
    kind,
    title: "Tarefa de teste",
    agentId,
    createdByAgentId: "coordinator",
    origin: "coordinator",
    status: "in_progress",
    priority: "high",
    dependsOnTaskIds: [],
    input,
    acceptanceCriteria: ["Critério real"],
    attempts: 1,
    maxAttempts: 2,
    timeoutMs: 120000,
    costLimitBrl: 5,
    costBrl: 0,
    executionIds: [],
    evidence: [],
    idempotencyKey: "test:handler",
    promptId: agent.prompt.id,
    promptVersion: agent.prompt.version,
    createdAt: "2026-12-02T12:00:00.000Z",
    updatedAt: "2026-12-02T12:00:00.000Z",
  };
}

test("a autorização cria um plano diário real, delega líderes e registra execução do coordenador", () => {
  const data = emptyData({
    prospects: [
      prospect(),
      prospect({
        id: "prospect-2",
        placeId: "place-2",
        stage: "qualified",
        consentStatus: "granted",
        consentRecordedAt: "2026-12-02T10:00:00.000Z",
        consentSource: "Registro manual do proprietário",
        notes: "Cliente pediu proposta para um site com agendamento.",
        place: place({ id: "place-2", name: "Studio Aurora" }),
      }),
    ],
    messageTemplates: [template()],
    projects: [project()],
  });
  const result = engine.authorizeOfficeDay(data, {
    day: "2026-12-02",
    now: "2026-12-02T12:00:00.000Z",
    actor: { userId: "owner-1", name: "Rayan" },
    objectives: ["Priorizar oportunidades com consentimento registrado"],
  });
  assert.equal(result.error, undefined);
  assert.equal(result.run.status, "authorized");
  assert.equal(result.data.agentPlans.length, 1);
  const plan = result.data.agentPlans[0];
  assert.equal(plan.ownerObjectives.length, 1);
  assert.ok(plan.facts.some((fact) => fact.statement.includes("2 oportunidade")));
  assert.ok(plan.priorities.some((priority) => priority.agentId === "prospecting-lead"));
  assert.ok(plan.priorities.some((priority) => priority.agentId === "product-lead"));
  assert.ok(plan.priorities.some((priority) => priority.agentId === "tech-lead"));
  assert.ok(plan.priorities.some((priority) => priority.agentId === "quality-lead"));
  assert.ok(
    result.data.agentTasks.some(
      (task) => task.kind === "coordination.plan_day" && task.status === "done",
    ),
  );
  assert.ok(
    result.data.agentExecutions.some(
      (execution) =>
        execution.agentId === "coordinator" &&
        execution.status === "succeeded" &&
        execution.promptVersion,
    ),
  );
  assert.equal(result.data.agentTasks.filter((task) => task.origin === "coordinator").length, 5);
  assert.ok(result.data.agentEvents.some((event) => event.type === "office.authorized"));
  assert.ok(result.data.agentEvents.some((event) => event.type === "handoff.created"));
  assert.equal(engine.getAgentState(result.data, "coordinator").status, "available");
});

test("sem dados reais o coordenador não inventa frentes nem clientes", () => {
  const result = engine.authorizeOfficeDay(emptyData(), {
    day: "2026-12-02",
    now: "2026-12-02T12:00:00.000Z",
    actor: { userId: "owner-1", name: "Rayan" },
  });
  assert.equal(result.error, undefined);
  assert.equal(result.data.agentTasks.filter((task) => task.origin === "coordinator").length, 1);
  assert.equal(result.data.agentPlans[0].priorities.length, 0);
  assert.ok(result.data.agentPlans[0].blockers.some((item) => item.includes("não configurada")));
  assert.equal(result.data.clients.length, 0);
  assert.equal(result.data.prospects.length, 0);
});

test("o fluxo de delegação, aprovação, bloqueio e retomada é auditável", () => {
  const data = emptyData({
    prospects: [prospect()],
    messageTemplates: [template()],
  });
  const authorized = engine.authorizeOfficeDay(data, {
    day: "2026-12-02",
    now: "2026-12-02T12:00:00.000Z",
    actor: { userId: "owner-1", name: "Rayan" },
  });
  const plan = authorized.data.agentPlans[0];
  const prospectingTask = authorized.data.agentTasks.find(
    (task) => task.kind === "plan.prospecting",
  );
  assert.ok(prospectingTask);
  assert.equal(plan.taskIds.includes(prospectingTask.id), true);

  const claim = engine.claimAgentTask(authorized.data, {
    day: "2026-12-02",
    taskId: prospectingTask.id,
    deviceId: "test-device",
    now: "2026-12-02T12:01:00.000Z",
  });
  assert.equal(claim.error, undefined);
  assert.equal(claim.task.status, "in_progress");
  assert.equal(claim.execution.status, "running");
  assert.equal(engine.getAgentState(claim.data, "prospecting-lead").status, "working");

  const completed = engine.completeAgentTask(claim.data, {
    taskId: prospectingTask.id,
    executionId: claim.execution.id,
    now: "2026-12-02T12:02:00.000Z",
    outcome: {
      status: "done",
      result: taskResult("Líder revisou o pipeline.", [
        { statement: "1 oportunidade nova.", evidence: ["prospect:prospect-1"] },
      ]),
      evidence: [
        {
          id: "evidence:1",
          kind: "data",
          label: "Pipeline",
          reference: "prospect:prospect-1",
          capturedAt: "2026-12-02T12:02:00.000Z",
        },
      ],
      toolCalls: [],
      childTasks: [childDraft()],
    },
  });
  assert.equal(completed.error, undefined);
  const parent = completed.data.agentTasks.find((task) => task.id === prospectingTask.id);
  assert.equal(parent.status, "done");
  const child = completed.data.agentTasks.find((task) => task.idempotencyKey === "test:outreach");
  assert.ok(child);
  assert.equal(child.status, "ready");
  assert.equal(child.handoff.fromAgentId, "prospecting-lead");
  assert.ok(
    completed.data.agentEvents.some(
      (event) => event.type === "handoff.created" && event.taskId === child.id,
    ),
  );
  assert.equal(engine.getAgentState(completed.data, "prospecting-lead").status, "available");

  const childClaim = engine.claimAgentTask(completed.data, {
    day: "2026-12-02",
    taskId: child.id,
    deviceId: "test-device",
    now: "2026-12-02T12:03:00.000Z",
  });
  assert.equal(childClaim.error, undefined);
  const awaiting = engine.completeAgentTask(childClaim.data, {
    taskId: child.id,
    executionId: childClaim.execution.id,
    now: "2026-12-02T12:04:00.000Z",
    outcome: {
      status: "awaiting_approval",
      result: taskResult("Rascunho preparado. Nenhum envio até aprovação."),
      evidence: [],
      toolCalls: [],
      approval: approvalDraft(),
    },
  });
  assert.equal(awaiting.error, undefined);
  const awaitingTask = awaiting.data.agentTasks.find((task) => task.id === child.id);
  assert.equal(awaitingTask.status, "awaiting_approval");
  assert.equal(
    engine.getAgentState(awaiting.data, "relationship-agent").status,
    "awaiting_approval",
  );
  const pending = awaiting.data.agentApprovals.find((approval) => approval.taskId === child.id);
  assert.equal(pending.status, "pending");
  assert.equal(pending.effect.includes("não pode ser desfeita"), true);

  const approved = engine.decideAgentApproval(awaiting.data, {
    approvalId: pending.id,
    decision: "approved",
    note: "Consentimento conferido no cadastro.",
    now: "2026-12-02T12:05:00.000Z",
    actor: { userId: "owner-1", name: "Rayan" },
  });
  assert.equal(approved.error, undefined);
  assert.equal(
    approved.data.agentApprovals.find((item) => item.id === pending.id).status,
    "approved",
  );
  assert.equal(approved.data.agentTasks.find((task) => task.id === child.id).status, "ready");
  assert.equal(engine.getAgentState(approved.data, "relationship-agent").status, "available");

  const secondClaim = engine.claimAgentTask(approved.data, {
    day: "2026-12-02",
    taskId: child.id,
    deviceId: "test-device",
    now: "2026-12-02T12:06:00.000Z",
  });
  assert.equal(secondClaim.error, undefined);
  const blocked = engine.completeAgentTask(secondClaim.data, {
    taskId: child.id,
    executionId: secondClaim.execution.id,
    now: "2026-12-02T12:07:00.000Z",
    outcome: {
      status: "blocked",
      result: taskResult("WhatsApp não configurado."),
      evidence: [],
      toolCalls: [],
      blockedReason: "WhatsApp Business Platform não configurado no servidor.",
    },
  });
  assert.equal(blocked.error, undefined);
  assert.equal(blocked.data.agentTasks.find((task) => task.id === child.id).status, "blocked");
  assert.equal(engine.getAgentState(blocked.data, "relationship-agent").status, "blocked");

  const resumed = engine.resumeAgentTask(blocked.data, {
    taskId: child.id,
    note: "Configuração revisada pelo proprietário.",
    now: "2026-12-02T12:08:00.000Z",
    actor: { userId: "owner-1", name: "Rayan" },
  });
  assert.equal(resumed.error, undefined);
  assert.equal(resumed.data.agentTasks.find((task) => task.id === child.id).status, "ready");
  assert.equal(engine.getAgentState(resumed.data, "relationship-agent").status, "available");
  assert.ok(resumed.data.agentEvents.some((event) => event.type === "task.resumed"));
});

test("pausar impede novas reservas, retomar libera e encerrar preserva o histórico", () => {
  const authorized = engine.authorizeOfficeDay(emptyData({ prospects: [prospect()] }), {
    day: "2026-12-02",
    now: "2026-12-02T12:00:00.000Z",
    actor: { userId: "owner-1", name: "Rayan" },
  });
  const task = authorized.data.agentTasks.find((item) => item.kind === "plan.prospecting");
  const paused = engine.pauseOfficeDay(authorized.data, {
    day: "2026-12-02",
    now: "2026-12-02T12:01:00.000Z",
    actor: { userId: "owner-1", name: "Rayan" },
    reason: "Comando parem",
  });
  assert.equal(paused.error, undefined);
  assert.equal(paused.run.status, "paused");
  assert.ok(paused.data.agentStates.every((state) => state.status === "paused"));
  const blockedClaim = engine.claimAgentTask(paused.data, {
    day: "2026-12-02",
    taskId: task.id,
    deviceId: "test-device",
    now: "2026-12-02T12:02:00.000Z",
  });
  assert.equal(blockedClaim.error, "office_not_authorized");

  const resumed = engine.resumeOfficeDay(paused.data, {
    day: "2026-12-02",
    now: "2026-12-02T12:03:00.000Z",
    actor: { userId: "owner-1", name: "Rayan" },
  });
  assert.equal(resumed.error, undefined);
  const claim = engine.claimAgentTask(resumed.data, {
    day: "2026-12-02",
    taskId: task.id,
    deviceId: "test-device",
    now: "2026-12-02T12:04:00.000Z",
  });
  assert.equal(claim.error, undefined);

  const closed = engine.closeOfficeDay(claim.data, {
    day: "2026-12-02",
    now: "2026-12-02T12:05:00.000Z",
    actor: { userId: "owner-1", name: "Rayan" },
    reason: "Fim do dia",
  });
  assert.equal(closed.error, undefined);
  assert.equal(closed.run.status, "closed");
  assert.ok(closed.data.agentStates.every((state) => state.status === "paused"));
  assert.equal(closed.data.agentPlans[0].status, "closed");
  assert.ok(closed.data.agentPlans[0].summary);
  assert.equal(closed.data.agentPlans[0].summary.metrics.executions >= 1, true);
  assert.equal(
    engine.claimAgentTask(closed.data, {
      day: "2026-12-02",
      taskId: task.id,
      deviceId: "test-device",
      now: "2026-12-02T12:06:00.000Z",
    }).error,
    "office_not_authorized",
  );
  assert.ok(
    closed.data.agentTasks.some((item) => item.status === "paused" && item.title === task.title),
  );
});

test("custo acima do limite bloqueia a conclusão e exige aprovação", () => {
  const authorized = engine.authorizeOfficeDay(emptyData({ projects: [project()] }), {
    day: "2026-12-02",
    now: "2026-12-02T12:00:00.000Z",
    actor: { userId: "owner-1", name: "Rayan" },
  });
  const task = authorized.data.agentTasks.find((item) => item.kind === "plan.quality");
  const claim = engine.claimAgentTask(authorized.data, {
    day: "2026-12-02",
    taskId: task.id,
    deviceId: "test-device",
    now: "2026-12-02T12:01:00.000Z",
  });
  assert.equal(claim.error, undefined);
  const completed = engine.completeAgentTask(claim.data, {
    taskId: task.id,
    executionId: claim.execution.id,
    now: "2026-12-02T12:02:00.000Z",
    outcome: {
      status: "done",
      result: taskResult("Tarefa concluída, mas com custo acima do limite."),
      evidence: [],
      toolCalls: [],
      costBrl: 999,
    },
  });
  assert.equal(completed.error, undefined);
  const costTask = completed.data.agentTasks.find((item) => item.id === task.id);
  assert.equal(costTask.status, "awaiting_approval");
  assert.equal(costTask.approvalId != null, true);
  const costApproval = completed.data.agentApprovals.find(
    (approval) => approval.type === "cost_limit",
  );
  assert.ok(costApproval);
  assert.equal(costApproval.status, "pending");
  assert.ok(completed.data.agentEvents.some((event) => event.type === "task.cost_limit"));
});

test("reunião real transita agentes para em reunião e exige decisão", () => {
  const authorized = engine.authorizeOfficeDay(emptyData(), {
    day: "2026-12-02",
    now: "2026-12-02T12:00:00.000Z",
    actor: { userId: "owner-1", name: "Rayan" },
  });
  const meeting = engine.conveneAgentMeeting(authorized.data, {
    day: "2026-12-02",
    now: "2026-12-02T12:01:00.000Z",
    actor: { userId: "owner-1", name: "Rayan" },
    title: "Alinhamento real",
    agenda: "Decidir prioridade técnica.",
    participantAgentIds: ["prospecting-lead", "product-lead"],
  });
  assert.equal(meeting.error, undefined);
  assert.equal(engine.getAgentState(meeting.data, "prospecting-lead").status, "in_meeting");
  const closed = engine.closeAgentMeeting(meeting.data, {
    meetingId: meeting.meeting.id,
    decision: "Priorizar primeiro a qualificação.",
    now: "2026-12-02T12:02:00.000Z",
    actor: { userId: "owner-1", name: "Rayan" },
  });
  assert.equal(closed.error, undefined);
  assert.equal(closed.data.agentMeetings[0].status, "completed");
  assert.equal(engine.getAgentState(closed.data, "prospecting-lead").status, "available");
});

test("recuperação não deixa agente trabalhando sem execução ativa", () => {
  const authorized = engine.authorizeOfficeDay(emptyData(), {
    day: "2026-12-02",
    now: "2026-12-02T12:00:00.000Z",
    actor: { userId: "owner-1", name: "Rayan" },
  });
  const inconsistent = structuredClone(authorized.data);
  const state = inconsistent.agentStates.find((item) => item.agentId === "coordinator");
  state.status = "working";
  state.currentTaskId = "missing-task";
  const reconciled = engine.reconcileAgentRuntime(
    inconsistent,
    "2026-12-02",
    "2026-12-02T12:30:00.000Z",
  );
  assert.notEqual(reconciled, inconsistent);
  assert.equal(engine.getAgentState(reconciled, "coordinator").status, "blocked");
  assert.ok(
    reconciled.agentEvents.some(
      (event) => event.type === "agent.state_changed" && event.agentId === "coordinator",
    ),
  );
});

test("o handler exige consentimento e bloqueia WhatsApp não configurado", async () => {
  const data = emptyData({
    prospects: [
      prospect({
        stage: "qualified",
        consentStatus: "unknown",
        notes: "Conversa registrada.",
      }),
    ],
    messageTemplates: [template()],
  });
  const task = handlerTask("outreach.draft", "relationship-agent", { prospectId: "prospect-1" });
  const noConsent = await handlers.executeAgentTask({
    data,
    task,
    agent: catalog.AGENT_BY_ID.get("relationship-agent"),
    policy: engine.getAgentPolicy(data),
    now: "2026-12-02T12:00:00.000Z",
    tools: {
      async call() {
        return { status: "succeeded", summary: "não deveria chamar" };
      },
    },
  });
  assert.equal(noConsent.status, "blocked");
  assert.match(noConsent.blockedReason, /consentimento/i);

  const consentedData = structuredClone(data);
  consentedData.prospects[0].consentStatus = "granted";
  consentedData.prospects[0].consentRecordedAt = "2026-12-02T10:00:00.000Z";
  consentedData.prospects[0].consentSource = "Registro do proprietário";
  const first = await handlers.executeAgentTask({
    data: consentedData,
    task,
    agent: catalog.AGENT_BY_ID.get("relationship-agent"),
    policy: engine.getAgentPolicy(consentedData),
    now: "2026-12-02T12:00:00.000Z",
    tools: {
      async call() {
        return { status: "succeeded", summary: "não deveria enviar" };
      },
    },
  });
  assert.equal(first.status, "awaiting_approval");
  assert.equal(first.approval.type, "first_contact");

  const approvedData = structuredClone(consentedData);
  approvedData.agentApprovals.push({
    id: "approval:test",
    runId: task.runId,
    taskId: task.id,
    agentId: task.agentId,
    type: "first_contact",
    title: first.approval.title,
    summary: first.approval.summary,
    requestedAction: first.approval.requestedAction,
    recipient: first.approval.recipient,
    dataSummary: first.approval.dataSummary,
    effect: first.approval.effect,
    risk: first.approval.risk,
    payload: first.approval.payload,
    status: "approved",
    requestedAt: "2026-12-02T12:00:00.000Z",
    decidedAt: "2026-12-02T12:01:00.000Z",
    decidedByUserId: "owner-1",
    decidedByName: "Rayan",
    decisionNote: "Consentimento conferido.",
  });
  const notConfigured = await handlers.executeAgentTask({
    data: approvedData,
    task,
    agent: catalog.AGENT_BY_ID.get("relationship-agent"),
    policy: engine.getAgentPolicy(approvedData),
    now: "2026-12-02T12:02:00.000Z",
    tools: {
      async call(toolId) {
        if (toolId === "whatsapp.send") {
          return {
            status: "not_configured",
            summary: "WhatsApp Business Platform não configurada no servidor.",
            code: "whatsapp_not_configured",
          };
        }
        return { status: "succeeded", summary: "ok" };
      },
    },
  });
  assert.equal(notConfigured.status, "blocked");
  assert.match(notConfigured.blockedReason, /não configurad/i);
  assert.ok(
    notConfigured.toolCalls.some(
      (call) => call.toolId === "whatsapp.send" && call.status === "blocked",
    ),
  );
});

test("importação do Google Places evita duplicidade por placeId, telefone e endereço", () => {
  const loadProspects = createLoader({
    "./google-places": {
      classifyWebsiteUrl: (value) => (value ? "business" : "none"),
    },
  });
  const prospectsModule = loadProspects(path.join(__dirname, "../src/lib/prospects.ts"));
  const data = emptyData();
  const firstImport = prospectsModule.importPlacesIntoData(data, [
    place({ id: "place-a", phone: "+55 11 99999-1111" }),
    place({ id: "place-b", phone: "+55 11 99999-1111" }),
  ]);
  assert.equal(firstImport.imported, 1);
  assert.equal(firstImport.skipped, 1);
  assert.equal(firstImport.data.prospects.length, 1);
  assert.equal(firstImport.data.prospects[0].source, "google_places");
  const secondImport = prospectsModule.importPlacesIntoData(firstImport.data, [
    place({ id: "place-a", phone: "+55 11 99999-1111" }),
  ]);
  assert.equal(secondImport.imported, 0);
  assert.equal(secondImport.skipped, 1);
  assert.equal(secondImport.data.prospects.length, 1);
});

test("o coordenador alterna regiões autorizadas e registra a escolha na tarefa", async () => {
  const data = emptyData({ prospects: [prospect()] });
  data.agentPolicies = [
    {
      ...data.agentPolicies[0],
      allowAgentResearch: true,
      researchQuery: "clínicas",
      researchLocation: "",
      researchRegions: ["Centro, São Paulo", "Zona Sul, São Paulo"],
      researchRadiusMeters: 5000,
      researchPageSize: 5,
      updatedAt: "2026-12-02T11:00:00.000Z",
    },
  ];
  data.agentTasks = [
    {
      id: "task:previous-research",
      runId: "office:previous",
      kind: "prospect.research",
      title: "Pesquisa anterior",
      agentId: "prospecting-researcher",
      createdByAgentId: "prospecting-lead",
      origin: "leader",
      status: "done",
      priority: "normal",
      dependsOnTaskIds: [],
      input: { location: "Centro, São Paulo" },
      acceptanceCriteria: [],
      attempts: 1,
      maxAttempts: 1,
      timeoutMs: 120000,
      costLimitBrl: 1,
      costBrl: 0,
      executionIds: [],
      evidence: [],
      idempotencyKey: "previous-research",
      promptId: "prompt",
      promptVersion: "v1",
      createdAt: "2026-12-01T12:00:00.000Z",
      updatedAt: "2026-12-01T12:00:00.000Z",
    },
  ];
  const agent = catalog.AGENT_BY_ID.get("prospecting-lead");
  const task = handlerTask("plan.prospecting", "prospecting-lead");
  const outcome = await handlers.executeAgentTask({
    data,
    task,
    agent,
    policy: engine.getAgentPolicy(data),
    now: "2026-12-02T12:00:00.000Z",
    tools: {
      async call() {
        return { status: "succeeded", summary: "não usado" };
      },
    },
  });
  assert.equal(outcome.status, "done");
  const research = outcome.childTasks.find((child) => child.kind === "prospect.research");
  assert.ok(research);
  assert.equal(research.input.location, "Zona Sul, São Paulo");
  assert.match(research.handoffContext, /rotação auditável/);
});
