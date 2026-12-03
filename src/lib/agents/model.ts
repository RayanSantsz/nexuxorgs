import type { GooglePlaceResult } from "../google-places";
import type { Priority } from "../types";

/* -------------------------------------------------------------------------- */
/* Identity and catalog                                                        */
/* -------------------------------------------------------------------------- */

export type AgentLevel = "coordinator" | "leader" | "specialist";

/** Physical room used by the virtual office visualization. */
export type AgentRoom = "command" | "prospecting" | "studio" | "quality";

export const AGENT_ROOM_LABELS: Record<AgentRoom, string> = {
  command: "Comando central",
  prospecting: "Prospecção",
  studio: "Estúdio",
  quality: "Qualidade",
};

export type AgentProfileStatus = "draft" | "ready" | "active" | "paused" | "blocked";

export const AGENT_PROFILE_STATUS_LABELS: Record<AgentProfileStatus, string> = {
  draft: "Rascunho",
  ready: "Pronto",
  active: "Ativo",
  paused: "Pausado",
  blocked: "Bloqueado",
};

export interface AgentProfileChange {
  at: string;
  by: string;
  summary: string;
}

export type AgentAvatarView = "front" | "side" | "back";
export type AgentAvatarPose = "idle" | "walk" | "work" | "meet" | "rest";

export interface AgentAppearance {
  presetId: string;
  spriteVersion: string;
  skinTone: string;
  hairStyle: string;
  hairColor: string;
  face: string;
  outfit: string;
  outfitColor: string;
  accessory: string;
  name?: string | undefined;
}

export interface AgentCommunicationStyle {
  formality: "formal" | "balanced" | "close";
  concision: "short" | "balanced" | "detailed";
  initiative: "consultive" | "proactive";
  tone: "technical" | "commercial" | "creative" | "cordial";
}

export type AgentOperationalState =
  "sleeping" | "available" | "working" | "in_meeting" | "awaiting_approval" | "blocked" | "paused";

export const AGENT_OPERATIONAL_STATES: AgentOperationalState[] = [
  "sleeping",
  "available",
  "working",
  "in_meeting",
  "awaiting_approval",
  "blocked",
  "paused",
];

export const AGENT_STATE_LABELS: Record<AgentOperationalState, string> = {
  sleeping: "Dormindo",
  available: "Disponível",
  working: "Trabalhando",
  in_meeting: "Em reunião",
  awaiting_approval: "Aguardando aprovação",
  blocked: "Bloqueado",
  paused: "Pausado",
};

export const AGENT_STATE_TONES: Record<
  AgentOperationalState,
  "neutral" | "accent" | "success" | "warning" | "danger"
> = {
  sleeping: "neutral",
  available: "accent",
  working: "success",
  in_meeting: "warning",
  awaiting_approval: "warning",
  blocked: "danger",
  paused: "neutral",
};

export type AgentPermission =
  | "office:read"
  | "workspace:read"
  | "finance:read"
  | "prospects:read"
  | "prospects:write"
  | "projects:read"
  | "tasks:read"
  | "agentTasks:create"
  | "agentTasks:read"
  | "approvals:request"
  | "external:places"
  | "external:whatsapp"
  | "external:repository"
  | "external:preview"
  | "external:tests"
  | "evidence:write"
  | "meetings:convene"
  | "security:review"
  | "automation:inspect"
  | "delivery:record"
  | "day:summarize";

export type AgentToolId =
  | "office.read"
  | "workspace.read"
  | "policy.read"
  | "prospects.audit"
  | "prospects.search"
  | "prospects.import"
  | "outreach.draft"
  | "whatsapp.send"
  | "scope.draft"
  | "projects.inspect"
  | "design.review"
  | "preview.inspect"
  | "repo.inspect"
  | "tests.run"
  | "security.inspect"
  | "automation.inspect"
  | "tasks.delegate"
  | "meetings.convene"
  | "approvals.request"
  | "evidence.record"
  | "day.summarize";

export type AgentToolRisk = "internal" | "external" | "sensitive";

export interface AgentToolDefinition {
  id: AgentToolId;
  label: string;
  description: string;
  permission: AgentPermission;
  risk: AgentToolRisk;
  /** Declared only when the tool depends on an integration that may not exist. */
  integration?: "google_places" | "whatsapp" | "repository" | "preview" | "tests";
}

export interface AgentPrompt {
  id: string;
  version: string;
  system: string;
}

export interface AgentLimits {
  timeoutMs: number;
  maxAttempts: number;
  maxCostBrl: number;
}

export interface AgentDefinition {
  id: string;
  /** Custom profiles inherit a known execution role until a dedicated handler exists. */
  templateId?: string | undefined;
  active?: boolean | undefined;
  room?: AgentRoom | undefined;
  status?: AgentProfileStatus | undefined;
  revision?: number | undefined;
  updatedAt?: string | undefined;
  updatedBy?: string | undefined;
  changeLog?: AgentProfileChange[] | undefined;
  appearance?: AgentAppearance | undefined;
  communicationStyle?: AgentCommunicationStyle | undefined;
  name: string;
  role: string;
  level: AgentLevel;
  reportsTo: string | null;
  specialty: string;
  prompt: AgentPrompt;
  allowedTools: AgentToolId[];
  permissions: AgentPermission[];
  limits: AgentLimits;
  /** Areas this agent independently reviews. Never reviews its own delivery. */
  reviews: string[];
}

/* -------------------------------------------------------------------------- */
/* Office day and operating policy                                             */
/* -------------------------------------------------------------------------- */

export type OfficeRunStatus = "authorized" | "paused" | "closed";

export interface AgentPolicy {
  id: string;
  dailyBudgetBrl: number;
  perTaskBudgetBrl: number;
  maxAttempts: number;
  timeoutMs: number;
  requireApprovalForExternalActions: boolean;
  allowAgentResearch: boolean;
  researchQuery: string;
  researchLocation: string;
  /** Authorized regions for the coordinator to rotate through. */
  researchRegions: string[];
  researchRadiusMeters: number;
  researchPageSize: number;
  updatedAt: string;
}

export const DEFAULT_AGENT_POLICY: AgentPolicy = {
  id: "default",
  dailyBudgetBrl: 20,
  perTaskBudgetBrl: 5,
  maxAttempts: 2,
  timeoutMs: 120_000,
  requireApprovalForExternalActions: true,
  allowAgentResearch: false,
  researchQuery: "",
  researchLocation: "",
  researchRegions: [],
  researchRadiusMeters: 5_000,
  researchPageSize: 10,
  updatedAt: "1970-01-01T00:00:00.000Z",
};

export interface AgentActor {
  userId: string;
  name: string;
}

/* -------------------------------------------------------------------------- */
/* Tasks, executions, results and evidence                                     */
/* -------------------------------------------------------------------------- */

export type AgentTaskKind =
  | "coordination.plan_day"
  | "coordination.summarize_day"
  | "plan.prospecting"
  | "plan.product"
  | "plan.tech"
  | "plan.quality"
  | "prospect.research"
  | "prospect.qualify"
  | "outreach.draft"
  | "scope.draft"
  | "design.review"
  | "arch.plan"
  | "dev.implement"
  | "automation.inspect"
  | "security.review"
  | "delivery.test";

export type AgentTaskStatus =
  | "pending"
  | "ready"
  | "in_progress"
  | "awaiting_approval"
  | "blocked"
  | "done"
  | "failed"
  | "paused"
  | "cancelled";

export const AGENT_TASK_STATUS_LABELS: Record<AgentTaskStatus, string> = {
  pending: "Aguardando dependência",
  ready: "Na fila",
  in_progress: "Em execução",
  awaiting_approval: "Aguardando aprovação",
  blocked: "Bloqueada",
  done: "Concluída",
  failed: "Falhou",
  paused: "Pausada",
  cancelled: "Cancelada",
};

export const AGENT_TASK_STATUS_TONES: Record<
  AgentTaskStatus,
  "neutral" | "accent" | "success" | "warning" | "danger"
> = {
  pending: "neutral",
  ready: "accent",
  in_progress: "success",
  awaiting_approval: "warning",
  blocked: "danger",
  done: "success",
  failed: "danger",
  paused: "neutral",
  cancelled: "neutral",
};

export type AgentTaskOrigin = "coordinator" | "leader" | "owner" | "system";

export interface AgentEvidence {
  id: string;
  kind: "data" | "source" | "tool_output" | "url" | "event" | "file";
  label: string;
  reference: string;
  capturedAt: string;
  details?: string | undefined;
}

export interface AgentFact {
  statement: string;
  evidence: string[];
}

export interface AgentHypothesis {
  statement: string;
  confidence: "low" | "medium" | "high";
  basis: string[];
}

export interface AgentSuggestion {
  statement: string;
  requiresApproval: boolean;
}

export interface AgentStructuredResult {
  summary: string;
  facts: AgentFact[];
  hypotheses: AgentHypothesis[];
  suggestions: AgentSuggestion[];
  data?: Record<string, unknown> | undefined;
}

export interface AgentTaskHandoff {
  fromAgentId: string;
  fromTaskId: string;
  context: string;
  acceptanceCriteria: string[];
  createdAt: string;
}

export interface AgentTaskLease {
  deviceId: string;
  expiresAt: string;
}

export interface AgentTask {
  id: string;
  runId: string;
  planId?: string | undefined;
  parentTaskId?: string | undefined;
  kind: AgentTaskKind;
  title: string;
  description?: string | undefined;
  agentId: string;
  createdByAgentId: string;
  origin: AgentTaskOrigin;
  status: AgentTaskStatus;
  priority: Priority;
  dueAt?: string | undefined;
  dependsOnTaskIds: string[];
  input: Record<string, unknown>;
  acceptanceCriteria: string[];
  attempts: number;
  maxAttempts: number;
  timeoutMs: number;
  costLimitBrl: number;
  costBrl: number;
  result?: AgentStructuredResult | undefined;
  error?: string | undefined;
  blockedReason?: string | undefined;
  approvalId?: string | undefined;
  executionIds: string[];
  evidence: AgentEvidence[];
  handoff?: AgentTaskHandoff | undefined;
  lease?: AgentTaskLease | undefined;
  idempotencyKey: string;
  promptId: string;
  promptVersion: string;
  createdAt: string;
  updatedAt: string;
  resumedAt?: string | undefined;
  resumeNote?: string | undefined;
}

export type AgentExecutionStatus =
  "running" | "succeeded" | "failed" | "blocked" | "awaiting_approval" | "cancelled" | "timed_out";

export interface AgentToolCall {
  id: string;
  toolId: AgentToolId;
  status: "succeeded" | "failed" | "blocked";
  startedAt: string;
  finishedAt?: string | undefined;
  inputSummary: string;
  outputSummary?: string | undefined;
  errorCode?: string | undefined;
}

export interface AgentExecution {
  id: string;
  runId: string;
  taskId: string;
  agentId: string;
  attempt: number;
  status: AgentExecutionStatus;
  startedAt: string;
  finishedAt?: string | undefined;
  durationMs?: number | undefined;
  promptId: string;
  promptVersion: string;
  toolCalls: AgentToolCall[];
  costBrl: number;
  result?: AgentStructuredResult | undefined;
  error?: string | undefined;
  blockedReason?: string | undefined;
  evidence: AgentEvidence[];
}

/* -------------------------------------------------------------------------- */
/* Approvals                                                                   */
/* -------------------------------------------------------------------------- */

export type AgentApprovalType =
  | "first_contact"
  | "campaign"
  | "proposal"
  | "price_or_deadline"
  | "production_access"
  | "sensitive_data"
  | "publish_delivery"
  | "billing"
  | "cost_limit"
  | "manual";

export const AGENT_APPROVAL_LABELS: Record<AgentApprovalType, string> = {
  first_contact: "Primeiro contato externo",
  campaign: "Campanha",
  proposal: "Envio de proposta comercial",
  price_or_deadline: "Preço ou prazo",
  production_access: "Acesso a produção ou dados sensíveis",
  sensitive_data: "Dados sensíveis",
  publish_delivery: "Publicação ou entrega final",
  billing: "Cobrança",
  cost_limit: "Limite de custo",
  manual: "Aprovação manual",
};

export type AgentApprovalStatus = "pending" | "approved" | "rejected" | "expired";

export interface AgentApproval {
  id: string;
  runId: string;
  taskId: string;
  executionId?: string | undefined;
  agentId: string;
  type: AgentApprovalType;
  title: string;
  summary: string;
  requestedAction: string;
  recipient?: string | undefined;
  dataSummary: string;
  effect: string;
  risk: "low" | "medium" | "high" | "critical";
  payload?: Record<string, unknown> | undefined;
  status: AgentApprovalStatus;
  requestedAt: string;
  decidedAt?: string | undefined;
  decidedByUserId?: string | undefined;
  decidedByName?: string | undefined;
  decisionNote?: string | undefined;
}

export interface AgentApprovalDraft {
  type: AgentApprovalType;
  title: string;
  summary: string;
  requestedAction: string;
  recipient?: string | undefined;
  dataSummary: string;
  effect: string;
  risk: "low" | "medium" | "high" | "critical";
  payload?: Record<string, unknown> | undefined;
}

/* -------------------------------------------------------------------------- */
/* Events, states, meetings and plans                                          */
/* -------------------------------------------------------------------------- */

export type AgentEventType =
  | "office.authorized"
  | "office.paused"
  | "office.resumed"
  | "office.closed"
  | "office.expired"
  | "plan.created"
  | "plan.closed"
  | "task.created"
  | "task.assigned"
  | "task.started"
  | "task.tool_called"
  | "task.completed"
  | "task.failed"
  | "task.blocked"
  | "task.paused"
  | "task.resumed"
  | "task.cancelled"
  | "task.approval_requested"
  | "task.approval_granted"
  | "task.approval_rejected"
  | "task.cost_limit"
  | "handoff.created"
  | "agent.state_changed"
  | "meeting.convened"
  | "meeting.closed"
  | "execution.recovered"
  | "day.summarized";

export interface AgentEvent {
  id: string;
  sequence: number;
  at: string;
  day: string;
  runId?: string | undefined;
  type: AgentEventType;
  actorType: "owner" | "agent" | "system";
  actorId: string;
  actorName?: string | undefined;
  agentId?: string | undefined;
  taskId?: string | undefined;
  approvalId?: string | undefined;
  meetingId?: string | undefined;
  message: string;
  data?: Record<string, unknown> | undefined;
}

export interface AgentState {
  id: string;
  agentId: string;
  status: AgentOperationalState;
  currentTaskId?: string | undefined;
  currentExecutionId?: string | undefined;
  lastTransitionAt: string;
  updatedAt: string;
  blockedReason?: string | undefined;
  lastEventId?: string | undefined;
}

export type AgentMeetingStatus = "open" | "completed" | "cancelled";

export interface AgentMeeting {
  id: string;
  runId: string;
  title: string;
  agenda: string;
  participantAgentIds: string[];
  relatedTaskIds: string[];
  status: AgentMeetingStatus;
  createdByAgentId: string;
  createdAt: string;
  closedAt?: string | undefined;
  decision?: string | undefined;
}

export interface AgentPlanPriority {
  id: string;
  title: string;
  agentId: string;
  priority: Priority;
  reason: string;
  acceptanceCriteria: string[];
  factRefs: string[];
}

export interface AgentPlanLimitSnapshot {
  dailyBudgetBrl: number;
  perTaskBudgetBrl: number;
  maxAttempts: number;
  timeoutMs: number;
  externalActions: Array<{
    toolId: AgentToolId;
    label: string;
    requiresApproval: boolean;
    configured: boolean | "unknown";
  }>;
}

export interface AgentDaySummary {
  summary: string;
  facts: AgentFact[];
  hypotheses: AgentHypothesis[];
  suggestions: AgentSuggestion[];
  metrics: {
    tasksDone: number;
    tasksBlocked: number;
    tasksAwaitingApproval: number;
    tasksCancelled: number;
    executions: number;
    costBrl: number;
  };
}

export interface AgentPlan {
  id: string;
  runId: string;
  day: string;
  createdByAgentId: string;
  promptId: string;
  promptVersion: string;
  ownerObjectives: string[];
  facts: AgentFact[];
  hypotheses: AgentHypothesis[];
  suggestions: AgentSuggestion[];
  priorities: AgentPlanPriority[];
  taskIds: string[];
  blockers: string[];
  ownerAttention: string[];
  limits: AgentPlanLimitSnapshot;
  status: "active" | "closed";
  createdAt: string;
  closedAt?: string | undefined;
  summary?: AgentDaySummary | undefined;
}

/* -------------------------------------------------------------------------- */
/* Execution outcomes                                                          */
/* -------------------------------------------------------------------------- */

export interface AgentToolOutcome<T = unknown> {
  status: "succeeded" | "not_configured" | "failed";
  summary: string;
  data?: T | undefined;
  evidence?: AgentEvidence[] | undefined;
  costBrl?: number | undefined;
  code?: string | undefined;
  retryable?: boolean | undefined;
}

export interface AgentToolRuntime {
  call(toolId: AgentToolId, input: Record<string, unknown>): Promise<AgentToolOutcome>;
}

export interface AgentChildTaskDraft {
  agentId: string;
  kind: AgentTaskKind;
  title: string;
  description?: string | undefined;
  input: Record<string, unknown>;
  priority: Priority;
  dependsOnTaskIds?: string[] | undefined;
  acceptanceCriteria: string[];
  handoffContext: string;
  idempotencyKey: string;
  maxAttempts?: number | undefined;
  costLimitBrl?: number | undefined;
}

export interface AgentTaskOutcome {
  status: "done" | "blocked" | "awaiting_approval" | "failed";
  result: AgentStructuredResult;
  evidence: AgentEvidence[];
  toolCalls: AgentToolCall[];
  childTasks?: AgentChildTaskDraft[] | undefined;
  approval?: AgentApprovalDraft | undefined;
  costBrl?: number | undefined;
  blockedReason?: string | undefined;
  error?: string | undefined;
  retryable?: boolean | undefined;
}

export interface AgentExecutionContext {
  data: import("../types").AppData;
  task: AgentTask;
  agent: AgentDefinition;
  policy: AgentPolicy;
  now: string;
  tools: AgentToolRuntime;
}

/* -------------------------------------------------------------------------- */
/* Workspace helpers                                                           */
/* -------------------------------------------------------------------------- */

export type AgentWorkspaceData = {
  agentPlans: AgentPlan[];
  agentTasks: AgentTask[];
  agentExecutions: AgentExecution[];
  agentApprovals: AgentApproval[];
  agentEvents: AgentEvent[];
  agentStates: AgentState[];
  agentMeetings: AgentMeeting[];
  agentPolicies: AgentPolicy[];
};

export interface AgentIntegrationStatus {
  id:
    | "google_places"
    | "whatsapp"
    | "repository"
    | "preview"
    | "tests"
    | "worker"
    | "llm"
    | "demos";
  label: string;
  configured: boolean;
  note: string;
}

export interface GooglePlacesSearchOutput {
  places: GooglePlaceResult[];
  nextPageToken: string | null;
  locationMatched: boolean;
  radiusApplied: boolean;
  filteredOutCount: number;
}
