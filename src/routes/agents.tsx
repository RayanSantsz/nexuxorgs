import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Activity,
  ArrowRight,
  Ban,
  Bot,
  CheckCircle2,
  ChevronDown,
  CircleAlert,
  Clock3,
  Code2,
  FlaskConical,
  GitBranch,
  Globe2,
  ListChecks,
  Lock,
  MessagesSquare,
  Network,
  Pause,
  Play,
  RefreshCw,
  Send,
  Settings2,
  ShieldCheck,
  Sparkles,
  Square,
  Users,
  Wrench,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { AgentAvatar } from "@/components/agents/agent-avatar";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Pill } from "@/components/kit";
import { useAuth } from "@/lib/auth-context";
import { useStore } from "@/lib/store";
import { brlExact, todayISO, timeAgo } from "@/lib/format";
import type { AppData } from "@/lib/types";
import {
  AGENT_APPROVAL_LABELS,
  AGENT_PROFILE_STATUS_LABELS,
  AGENT_ROOM_LABELS,
  AGENT_STATE_LABELS,
  AGENT_STATE_TONES,
  AGENT_TASK_STATUS_LABELS,
  AGENT_TASK_STATUS_TONES,
  type AgentApproval,
  type AgentDefinition,
  type AgentIntegrationStatus,
  type AgentMeeting,
  type AgentPolicy,
  type AgentTask,
  type AgentTaskStatus,
} from "@/lib/agents/model";
import {
  AGENT_BY_ID,
  AGENT_CATALOG,
  AGENT_ROOM_BY_ID,
  AGENT_TASK_KIND_LABELS,
  AGENT_TOOL_BY_ID,
} from "@/lib/agents/catalog";
import {
  approvalsForRun,
  eventsForRun,
  getAgentPolicy,
  getAgentState,
  getCurrentRun,
  planForRun,
  summarizeTaskCounts,
  tasksForRun,
} from "@/lib/agents/engine";
import { getAgentIntegrationStatus } from "@/lib/agents/integrations";
import { configuredAgents } from "@/lib/agents/definitions";
import { cn } from "@/lib/utils";

type AgentsTab = "team" | "hierarchy" | "operations";

interface AgentsSearch {
  tab?: AgentsTab | undefined;
}

export const Route = createFileRoute("/agents")({
  validateSearch: (search: Record<string, unknown>): AgentsSearch => {
    const tab =
      search["tab"] === "operacoes" || search["tab"] === "operations"
        ? "operations"
        : search["tab"] === "hierarquia" || search["tab"] === "hierarchy"
          ? "hierarchy"
          : search["tab"] === "equipe" || search["tab"] === "team"
            ? "team"
            : undefined;
    return { tab };
  },
  component: AgentsPage,
});

const TAB_LABELS: Record<AgentsTab, string> = {
  team: "Equipe",
  hierarchy: "Hierarquia",
  operations: "Operação",
};

function roomOf(agent: AgentDefinition): string {
  const room = agent.room || AGENT_ROOM_BY_ID[agent.id] || "command";
  return AGENT_ROOM_LABELS[room];
}

function stateOf(data: AppData, agentId: string) {
  return getAgentState(data, agentId)?.status || "sleeping";
}

function currentTaskOf(data: AppData, tasks: AgentTask[], agentId: string) {
  const state = getAgentState(data, agentId);
  return tasks.find(
    (task) =>
      task.id === state?.currentTaskId ||
      (task.agentId === agentId &&
        (task.status === "in_progress" ||
          task.status === "awaiting_approval" ||
          task.status === "blocked")),
  );
}

function AgentOrgCard({
  agent,
  data,
  tasks,
  selected,
  onSelect,
}: {
  agent: AgentDefinition;
  data: AppData;
  tasks: AgentTask[];
  selected: boolean;
  onSelect: () => void;
}) {
  const status = stateOf(data, agent.id);
  const currentTask = currentTaskOf(data, tasks, agent.id);
  return (
    <button
      type="button"
      onClick={onSelect}
      className={cn(
        "nexus-org-card",
        `is-${agent.level}`,
        selected && "is-selected",
        status === "working" && "is-working",
        status === "blocked" && "is-blocked",
      )}
    >
      <span className="nexus-org-avatar">
        <AgentAvatar agent={agent} size={28} decorative />
      </span>
      <span className="nexus-org-copy">
        <span className="nexus-org-name">
          {agent.name}
          {!AGENT_BY_ID.has(agent.id) ? (
            <em>{AGENT_PROFILE_STATUS_LABELS[agent.status || "draft"]}</em>
          ) : null}
        </span>
        <span className="nexus-org-role">{agent.role}</span>
        <span className="nexus-org-task">{currentTask ? currentTask.title : roomOf(agent)}</span>
      </span>
      <span className="nexus-org-state">
        <i className={`state-${AGENT_STATE_TONES[status]}`} />
        {AGENT_STATE_LABELS[status]}
      </span>
    </button>
  );
}

function AgentDetailPanel({
  agent,
  data,
  agentMap,
  tasks,
}: {
  agent: AgentDefinition | undefined;
  data: AppData;
  agentMap: Map<string, AgentDefinition>;
  tasks: AgentTask[];
}) {
  if (!agent) {
    return (
      <aside className="nexus-agent-panel">
        <p className="nexus-panel-empty">Selecione um agente no organograma.</p>
      </aside>
    );
  }
  const status = stateOf(data, agent.id);
  const currentTask = currentTaskOf(data, tasks, agent.id);
  const superior = agent.reportsTo
    ? agentMap.get(agent.reportsTo)?.name || agent.reportsTo
    : "Proprietário";
  const recentEvents = [...data.agentEvents]
    .filter((event) => event.agentId === agent.id)
    .sort((a, b) => b.sequence - a.sequence)
    .slice(0, 3);

  return (
    <aside className="nexus-agent-panel">
      <div className="nexus-agent-panel-head">
        <span className="nexus-agent-panel-avatar">
          <AgentAvatar agent={agent} size={44} decorative />
        </span>
        <div>
          <p>{agent.role}</p>
          <h2>{agent.name}</h2>
          <div className="nexus-agent-panel-badges">
            <Pill tone={AGENT_STATE_TONES[status]} dot>
              {AGENT_STATE_LABELS[status]}
            </Pill>
            <Pill tone={AGENT_BY_ID.has(agent.id) ? "success" : "warning"}>
              {
                AGENT_PROFILE_STATUS_LABELS[
                  agent.status || (AGENT_BY_ID.has(agent.id) ? "active" : "draft")
                ]
              }
            </Pill>
          </div>
        </div>
      </div>
      <div className="nexus-agent-panel-facts">
        <div>
          <span>Cargo</span>
          <strong>{agent.role}</strong>
        </div>
        <div>
          <span>Superior</span>
          <strong>{superior}</strong>
        </div>
        <div>
          <span>Nível</span>
          <strong>
            {agent.level === "coordinator"
              ? "Coordenação"
              : agent.level === "leader"
                ? "Liderança"
                : "Especialista"}
          </strong>
        </div>
        <div>
          <span>Sala</span>
          <strong>{roomOf(agent)}</strong>
        </div>
        <div>
          <span>Prompt</span>
          <strong>v{agent.prompt.version}</strong>
        </div>
      </div>
      <div className="nexus-agent-panel-block">
        <p>Missão atual</p>
        <strong>{currentTask ? currentTask.title : agent.specialty}</strong>
        {getAgentState(data, agent.id)?.blockedReason ? (
          <small>{getAgentState(data, agent.id)?.blockedReason}</small>
        ) : null}
      </div>
      <div className="nexus-agent-panel-block">
        <p>Ferramentas permitidas</p>
        <div className="nexus-agent-tools">
          {agent.allowedTools.map((toolId) => (
            <span key={toolId} title={AGENT_TOOL_BY_ID[toolId]?.description}>
              {AGENT_TOOL_BY_ID[toolId]?.label || toolId}
            </span>
          ))}
        </div>
      </div>
      <div className="nexus-agent-panel-block">
        <p>Instruções (trecho)</p>
        <p className="nexus-agent-instructions">{agent.prompt.system.slice(0, 360)}…</p>
      </div>
      <div className="nexus-agent-panel-limits">
        <span>{Math.round(agent.limits.timeoutMs / 1000)}s</span>
        <span>{agent.limits.maxAttempts} tentativa(s)</span>
        <span>{brlExact(agent.limits.maxCostBrl)}</span>
      </div>
      {recentEvents.length > 0 ? (
        <div className="nexus-agent-panel-block">
          <p>Últimos eventos</p>
          <div className="nexus-agent-events">
            {recentEvents.map((event) => (
              <span key={event.id}>
                <small>{timeAgo(event.at)}</small>
                {event.message}
              </span>
            ))}
          </div>
        </div>
      ) : null}
      <Link to="/agent-editor" className="nexus-agent-panel-link">
        Editar agente <ArrowRight className="size-3.5" />
      </Link>
    </aside>
  );
}

function TeamView({
  data,
  profiles,
  tasks,
  selectedId,
  onSelect,
}: {
  data: AppData;
  profiles: AgentDefinition[];
  tasks: AgentTask[];
  selectedId: string;
  onSelect: (id: string) => void;
}) {
  const agentMap = useMemo(() => new Map(profiles.map((agent) => [agent.id, agent])), [profiles]);
  const activeProfiles = profiles.filter((agent) => AGENT_BY_ID.has(agent.id) || agent.active);
  const coordinator =
    activeProfiles.find((agent) => agent.level === "coordinator") || activeProfiles[0];
  const leaders = activeProfiles.filter(
    (agent) => agent.id !== coordinator?.id && agent.level === "leader",
  );
  const selected = agentMap.get(selectedId) || coordinator;
  const statuses = activeProfiles.map((agent) => stateOf(data, agent.id));
  const counts = {
    working: statuses.filter((status) => status === "working").length,
    meeting: statuses.filter((status) => status === "in_meeting").length,
    awaiting: statuses.filter((status) => status === "awaiting_approval").length,
    blocked: statuses.filter((status) => status === "blocked").length,
    paused: statuses.filter((status) => status === "paused").length,
  };

  return (
    <section id="equipe" className="nexus-team-view">
      <div className="nexus-team-shell">
        <div className="nexus-org-chart" aria-label="Organograma da equipe">
          {coordinator ? (
            <div className="nexus-org-root">
              <AgentOrgCard
                agent={coordinator}
                data={data}
                tasks={tasks}
                selected={selected?.id === coordinator.id}
                onSelect={() => onSelect(coordinator.id)}
              />
            </div>
          ) : null}
          <div className="nexus-org-leaders">
            {leaders.map((leader) => {
              const reports = activeProfiles.filter((agent) => agent.reportsTo === leader.id);
              return (
                <div key={leader.id} className="nexus-org-branch">
                  <AgentOrgCard
                    agent={leader}
                    data={data}
                    tasks={tasks}
                    selected={selected?.id === leader.id}
                    onSelect={() => onSelect(leader.id)}
                  />
                  <div className="nexus-org-children">
                    {reports.length === 0 ? (
                      <span className="nexus-org-empty">Nenhum especialista vinculado.</span>
                    ) : (
                      reports.map((agent) => (
                        <AgentOrgCard
                          key={agent.id}
                          agent={agent}
                          data={data}
                          tasks={tasks}
                          selected={selected?.id === agent.id}
                          onSelect={() => onSelect(agent.id)}
                        />
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        <AgentDetailPanel agent={selected} data={data} agentMap={agentMap} tasks={tasks} />
      </div>
      <div className="nexus-team-status">
        <span>
          <Users className="size-3.5" /> {activeProfiles.length} agente(s) na equipe
        </span>
        <span>
          <Activity className="size-3.5" /> {counts.working + counts.meeting} em operação
        </span>
        <span>
          <Clock3 className="size-3.5" /> {counts.paused} em pausa
        </span>
        <span>
          <CircleAlert className="size-3.5" /> {counts.blocked} bloqueado(s)
        </span>
        <span>
          <ShieldCheck className="size-3.5" /> {counts.awaiting} aguardando aprovação
        </span>
      </div>
    </section>
  );
}

function HierarchyView({
  data,
  profiles,
  tasks,
  selectedId,
  onSelect,
}: {
  data: AppData;
  profiles: AgentDefinition[];
  tasks: AgentTask[];
  selectedId: string;
  onSelect: (id: string) => void;
}) {
  const [query, setQuery] = useState("");
  const agentMap = useMemo(() => new Map(profiles.map((agent) => [agent.id, agent])), [profiles]);
  const selected = agentMap.get(selectedId) || profiles[0];
  const filtered = profiles.filter((agent) => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return true;
    return [agent.name, agent.role, agent.specialty, roomOf(agent)]
      .join(" ")
      .toLowerCase()
      .includes(normalized);
  });
  return (
    <section id="hierarquia" className="nexus-hierarchy-view">
      <div className="nexus-hierarchy-shell">
        <div className="nexus-hierarchy-list">
          <div className="nexus-hierarchy-head">
            <div>
              <p>HIERARQUIA</p>
              <h2>Lista pesquisável da equipe</h2>
            </div>
            <div className="nexus-hierarchy-search">
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Buscar por nome, cargo ou sala…"
                aria-label="Buscar agente na hierarquia"
              />
            </div>
          </div>
          {filtered.length === 0 ? (
            <p className="nexus-panel-empty">Nenhum agente corresponde à busca.</p>
          ) : (
            <div className="nexus-hierarchy-rows">
              {filtered.map((agent) => {
                const status = stateOf(data, agent.id);
                const superior = agent.reportsTo
                  ? agentMap.get(agent.reportsTo)?.name || agent.reportsTo
                  : "Proprietário";
                const currentTask = currentTaskOf(data, tasks, agent.id);
                return (
                  <button
                    key={agent.id}
                    type="button"
                    onClick={() => onSelect(agent.id)}
                    className={cn("nexus-hierarchy-row", selectedId === agent.id && "is-selected")}
                  >
                    <span className="nexus-hierarchy-avatar">
                      <AgentAvatar agent={agent} size={28} decorative />
                    </span>
                    <span className="nexus-hierarchy-copy">
                      <strong>
                        {agent.name}
                        {!AGENT_BY_ID.has(agent.id) ? (
                          <em>{AGENT_PROFILE_STATUS_LABELS[agent.status || "draft"]}</em>
                        ) : null}
                      </strong>
                      <small>
                        {agent.role} · responde a {superior}
                      </small>
                      <small>
                        {roomOf(agent)} ·{" "}
                        {currentTask ? currentTask.title : "sem tarefa ativa no momento"}
                      </small>
                    </span>
                    <span className="nexus-hierarchy-state">
                      <i className={`state-${AGENT_STATE_TONES[status]}`} />
                      {AGENT_STATE_LABELS[status]}
                    </span>
                    <ChevronDown className="size-3.5 -rotate-90 text-muted-foreground" />
                  </button>
                );
              })}
            </div>
          )}
        </div>
        <AgentDetailPanel agent={selected} data={data} agentMap={agentMap} tasks={tasks} />
      </div>
    </section>
  );
}

function TaskCard({
  task,
  data,
  officeOpen,
  onResume,
  onCancel,
}: {
  task: AgentTask;
  data: AppData;
  officeOpen: boolean;
  onResume: (taskId: string) => void;
  onCancel: (taskId: string) => void;
}) {
  const agent = AGENT_BY_ID.get(task.agentId);
  const executions = data.agentExecutions.filter((execution) => execution.taskId === task.id);
  const toolCalls = executions.flatMap((execution) => execution.toolCalls);
  const terminal = task.status === "done" || task.status === "cancelled";
  const canResume = ["blocked", "failed", "paused"].includes(task.status) && officeOpen;
  const canCancel = !terminal && task.status !== "in_progress";
  return (
    <details className="group rounded-2xl border border-border bg-card p-4 transition-colors open:border-accent/40">
      <summary className="flex cursor-pointer list-none flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Pill tone={AGENT_TASK_STATUS_TONES[task.status]} dot>
              {AGENT_TASK_STATUS_LABELS[task.status]}
            </Pill>
            <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              {AGENT_TASK_KIND_LABELS[task.kind]}
            </span>
            {task.priority === "high" ? (
              <span className="text-[10px] font-bold text-danger">Alta prioridade</span>
            ) : null}
          </div>
          <p className="mt-2 text-sm font-bold text-foreground">{task.title}</p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            {agent?.name || task.agentId} · {task.attempts}/{task.maxAttempts} tentativa(s) ·{" "}
            {brlExact(task.costBrl)} · {task.dependsOnTaskIds.length} dependência(s)
          </p>
          {task.blockedReason ? (
            <p className="mt-2 rounded-xl bg-danger-soft/20 px-3 py-2 text-[11px] leading-4 text-danger">
              <CircleAlert className="mr-1 inline size-3.5" /> {task.blockedReason}
            </p>
          ) : null}
        </div>
        <ChevronDown className="mt-1 size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
      </summary>
      <div className="mt-4 space-y-4 border-t border-border pt-4">
        {task.description ? (
          <p className="text-[11px] leading-5 text-muted-foreground">{task.description}</p>
        ) : null}
        {task.handoff ? (
          <div className="rounded-xl bg-surface-muted/50 p-3 text-[11px] leading-4 text-muted-foreground">
            <p className="font-bold text-foreground">Transferência de contexto</p>
            <p className="mt-1">{task.handoff.context}</p>
            <p className="mt-1 font-mono text-[9px]">
              de {task.handoff.fromAgentId} · tarefa {task.handoff.fromTaskId}
            </p>
          </div>
        ) : null}
        {task.result ? (
          <div className="space-y-3">
            <p className="text-xs leading-5 text-foreground">{task.result.summary}</p>
            {task.result.facts.length > 0 ? (
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  Fatos observados
                </p>
                <ul className="mt-1.5 space-y-1.5">
                  {task.result.facts.map((fact, index) => (
                    <li
                      key={`${task.id}-fact-${index}`}
                      className="flex gap-2 text-[11px] leading-4"
                    >
                      <span className="mt-1 size-1.5 shrink-0 rounded-full bg-success" />
                      <span>
                        {fact.statement}
                        {fact.evidence.length > 0 ? (
                          <span className="mt-0.5 block font-mono text-[9px] text-muted-foreground">
                            {fact.evidence.join(" · ")}
                          </span>
                        ) : null}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            {task.result.hypotheses.length > 0 ? (
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  Hipóteses
                </p>
                <ul className="mt-1.5 space-y-1.5">
                  {task.result.hypotheses.map((hypothesis, index) => (
                    <li
                      key={`${task.id}-hyp-${index}`}
                      className="flex gap-2 text-[11px] leading-4"
                    >
                      <span className="mt-1 size-1.5 shrink-0 rounded-full bg-warning" />
                      <span>
                        <span className="font-semibold text-warning">
                          {hypothesis.confidence === "high"
                            ? "Confiança alta"
                            : hypothesis.confidence === "medium"
                              ? "Confiança média"
                              : "Confiança baixa"}
                          :
                        </span>{" "}
                        {hypothesis.statement}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            {task.result.suggestions.length > 0 ? (
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  Sugestões
                </p>
                <ul className="mt-1.5 space-y-1.5">
                  {task.result.suggestions.map((suggestion, index) => (
                    <li
                      key={`${task.id}-sug-${index}`}
                      className="flex gap-2 text-[11px] leading-4"
                    >
                      <span className="mt-1 size-1.5 shrink-0 rounded-full bg-accent" />
                      <span>
                        {suggestion.statement}
                        {suggestion.requiresApproval ? (
                          <span className="ml-1 text-[9px] font-bold uppercase text-warning">
                            exige aprovação
                          </span>
                        ) : null}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        ) : null}
        {task.evidence.length > 0 ? (
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Evidências registradas
            </p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {task.evidence.map((item) => (
                <span
                  key={item.id}
                  className="rounded-full bg-surface-muted px-2 py-1 font-mono text-[9px] text-muted-foreground"
                  title={item.details}
                >
                  {item.label}: {item.reference}
                </span>
              ))}
            </div>
          </div>
        ) : null}
        {toolCalls.length > 0 ? (
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Ferramentas utilizadas
            </p>
            <div className="mt-1.5 space-y-1">
              {toolCalls.map((call) => (
                <div
                  key={call.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-surface-muted/40 px-2.5 py-1.5 text-[10px]"
                >
                  <span className="font-semibold text-foreground">
                    {AGENT_TOOL_BY_ID[call.toolId]?.label || call.toolId}
                  </span>
                  <span
                    className={
                      call.status === "succeeded"
                        ? "text-success"
                        : call.status === "blocked"
                          ? "text-warning"
                          : "text-danger"
                    }
                  >
                    {call.status} · {call.outputSummary || "sem saída"}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ) : null}
        <details>
          <summary className="cursor-pointer text-[10px] font-semibold text-muted-foreground">
            Critérios de aceite, entrada e dados estruturados
          </summary>
          <div className="mt-2 space-y-2">
            <ul className="list-disc space-y-1 pl-4 text-[11px] text-muted-foreground">
              {task.acceptanceCriteria.map((criterion) => (
                <li key={criterion}>{criterion}</li>
              ))}
            </ul>
            <pre className="max-h-56 overflow-auto rounded-xl bg-background p-3 text-[10px] leading-4 text-muted-foreground">
              {JSON.stringify({ input: task.input, result: task.result?.data }, null, 2)}
            </pre>
          </div>
        </details>
        <div className="flex flex-wrap gap-2">
          {canResume ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="rounded-full text-xs"
              onClick={() => onResume(task.id)}
            >
              <RefreshCw className="mr-1.5 size-3.5" /> Retomar tarefa
            </Button>
          ) : null}
          {canCancel ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="rounded-full border-danger/30 text-xs text-danger hover:bg-danger-soft"
              onClick={() => onCancel(task.id)}
            >
              <Ban className="mr-1.5 size-3.5" /> Cancelar
            </Button>
          ) : null}
          {task.status === "awaiting_approval" ? (
            <span className="text-[11px] text-warning">A decisão está na seção de aprovações.</span>
          ) : null}
        </div>
      </div>
    </details>
  );
}

function ApprovalCard({
  approval,
  task,
  canDecide,
  onDecide,
}: {
  approval: AgentApproval;
  task: AgentTask | undefined;
  canDecide: boolean;
  onDecide: (id: string, decision: "approved" | "rejected", note: string) => void;
}) {
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const payload: Record<string, unknown> = approval.payload || {};
  const body = typeof payload["body"] === "string" ? payload["body"] : "";
  return (
    <article className="rounded-2xl border border-warning/30 bg-warning-soft/10 p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-warning">
            <Lock className="size-3.5" /> {AGENT_APPROVAL_LABELS[approval.type]}
          </p>
          <h3 className="mt-1.5 text-sm font-bold text-foreground">{approval.title}</h3>
          <p className="mt-1 text-[11px] text-muted-foreground">
            Solicitado por {AGENT_BY_ID.get(approval.agentId)?.name || approval.agentId} ·{" "}
            {timeAgo(approval.requestedAt)}
          </p>
        </div>
        <Pill
          tone={approval.risk === "critical" || approval.risk === "high" ? "danger" : "warning"}
        >
          Risco {approval.risk}
        </Pill>
      </div>
      <div className="mt-4 grid gap-3 text-[11px] leading-5">
        <div className="rounded-xl bg-background/60 p-3">
          <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            O que será feito
          </p>
          <p className="mt-1 text-foreground">{approval.requestedAction}</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl bg-background/60 p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Para quem
            </p>
            <p className="mt-1 text-foreground">{approval.recipient || "Não se aplica"}</p>
          </div>
          <div className="rounded-xl bg-background/60 p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Dados usados
            </p>
            <p className="mt-1 text-foreground">{approval.dataSummary}</p>
          </div>
        </div>
        <div className="rounded-xl bg-background/60 p-3">
          <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            Efeito externo
          </p>
          <p className="mt-1 text-foreground">{approval.effect}</p>
        </div>
        {body ? (
          <div className="rounded-xl border border-border bg-background p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Conteúdo exato
            </p>
            <pre className="mt-1 whitespace-pre-wrap font-sans text-[11px] leading-5 text-foreground">
              {body}
            </pre>
          </div>
        ) : null}
        {task ? (
          <p className="text-[10px] text-muted-foreground">
            Tarefa {task.id} · {task.acceptanceCriteria.length} critério(s) de aceite ·{" "}
            {task.evidence.length} evidência(s)
          </p>
        ) : null}
      </div>
      {canDecide ? (
        <div className="mt-4 space-y-2 border-t border-warning/20 pt-4">
          <Label htmlFor={`approval-note-${approval.id}`} className="text-[11px]">
            Observação da decisão (obrigatória para rejeitar)
          </Label>
          <Textarea
            id={`approval-note-${approval.id}`}
            value={note}
            onChange={(event) => {
              setNote(event.target.value);
              setError("");
            }}
            placeholder="Registre o motivo ou a condição da aprovação."
            className="min-h-20 text-xs"
          />
          {error ? <p className="text-[11px] text-danger">{error}</p> : null}
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              className="rounded-full bg-success text-white hover:bg-success/90"
              onClick={() => onDecide(approval.id, "approved", note)}
            >
              <CheckCircle2 className="mr-1.5 size-3.5" /> Aprovar
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="rounded-full border-danger/30 text-xs text-danger hover:bg-danger-soft"
              onClick={() => {
                if (note.trim().length < 3) {
                  setError("Informe o motivo da rejeição.");
                  return;
                }
                onDecide(approval.id, "rejected", note);
              }}
            >
              <Ban className="mr-1.5 size-3.5" /> Rejeitar
            </Button>
          </div>
        </div>
      ) : (
        <p className="mt-4 rounded-xl bg-surface-muted/40 px-3 py-2 text-[11px] text-muted-foreground">
          A decisão fica disponível enquanto o expediente estiver autorizado ou pausado.
        </p>
      )}
    </article>
  );
}

function MeetingCard({
  meeting,
  canClose,
  onClose,
}: {
  meeting: AgentMeeting;
  canClose: boolean;
  onClose: (meetingId: string, decision: string) => void;
}) {
  const [decision, setDecision] = useState("");
  return (
    <article className="rounded-2xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-foreground">{meeting.title}</h3>
        <Pill tone="warning">Em reunião</Pill>
      </div>
      <p className="mt-1 text-[11px] text-muted-foreground">{meeting.agenda}</p>
      <p className="mt-2 text-[10px] text-muted-foreground">
        Participantes:{" "}
        {meeting.participantAgentIds.map((id) => AGENT_BY_ID.get(id)?.name || id).join(", ")}
      </p>
      {canClose ? (
        <div className="mt-3 space-y-2 border-t border-border pt-3">
          <Textarea
            value={decision}
            onChange={(event) => setDecision(event.target.value)}
            placeholder="Registre a decisão ou o resultado real da coordenação."
            className="min-h-20 text-xs"
          />
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="rounded-full text-xs"
            onClick={() => onClose(meeting.id, decision)}
          >
            Encerrar reunião com decisão
          </Button>
        </div>
      ) : null}
    </article>
  );
}

function PolicyPanel({ policy }: { policy: AgentPolicy }) {
  const { updateAgentPolicy } = useStore();
  const regionsText = policy.researchRegions.join("\n");
  const [form, setForm] = useState({
    dailyBudgetBrl: String(policy.dailyBudgetBrl),
    perTaskBudgetBrl: String(policy.perTaskBudgetBrl),
    maxAttempts: String(policy.maxAttempts),
    timeoutSeconds: String(Math.round(policy.timeoutMs / 1000)),
    researchQuery: policy.researchQuery,
    researchLocation: policy.researchLocation,
    researchRegions: regionsText,
    researchRadiusMeters: String(policy.researchRadiusMeters),
    researchPageSize: String(policy.researchPageSize),
    allowAgentResearch: policy.allowAgentResearch,
  });
  useEffect(() => {
    setForm({
      dailyBudgetBrl: String(policy.dailyBudgetBrl),
      perTaskBudgetBrl: String(policy.perTaskBudgetBrl),
      maxAttempts: String(policy.maxAttempts),
      timeoutSeconds: String(Math.round(policy.timeoutMs / 1000)),
      researchQuery: policy.researchQuery,
      researchLocation: policy.researchLocation,
      researchRegions: regionsText,
      researchRadiusMeters: String(policy.researchRadiusMeters),
      researchPageSize: String(policy.researchPageSize),
      allowAgentResearch: policy.allowAgentResearch,
    });
  }, [
    policy.allowAgentResearch,
    policy.dailyBudgetBrl,
    policy.maxAttempts,
    policy.perTaskBudgetBrl,
    policy.researchLocation,
    policy.researchPageSize,
    policy.researchQuery,
    policy.researchRadiusMeters,
    regionsText,
    policy.timeoutMs,
    policy.updatedAt,
  ]);
  return (
    <section className="surface-card p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-accent">
            Política operacional
          </p>
          <h2 className="mt-1 text-lg font-bold tracking-tight text-foreground">
            Limites e critérios de pesquisa
          </h2>
          <p className="mt-1 max-w-2xl text-xs leading-5 text-muted-foreground">
            O proprietário define orçamento, tentativas, tempo e critérios. A pesquisa automática só
            roda com estes campos preenchidos e com a chave do Google Places no servidor.
          </p>
        </div>
        <Settings2 className="size-5 shrink-0 text-muted-foreground" />
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-1.5">
          <Label htmlFor="agent-daily-budget" className="text-[11px]">
            Orçamento diário (R$)
          </Label>
          <Input
            id="agent-daily-budget"
            type="number"
            min={0}
            step="0.01"
            value={form.dailyBudgetBrl}
            onChange={(event) => setForm({ ...form, dailyBudgetBrl: event.target.value })}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="agent-task-budget" className="text-[11px]">
            Limite por tarefa (R$)
          </Label>
          <Input
            id="agent-task-budget"
            type="number"
            min={0}
            step="0.01"
            value={form.perTaskBudgetBrl}
            onChange={(event) => setForm({ ...form, perTaskBudgetBrl: event.target.value })}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="agent-attempts" className="text-[11px]">
            Tentativas por tarefa
          </Label>
          <Input
            id="agent-attempts"
            type="number"
            min={1}
            max={5}
            value={form.maxAttempts}
            onChange={(event) => setForm({ ...form, maxAttempts: event.target.value })}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="agent-timeout" className="text-[11px]">
            Tempo limite (segundos)
          </Label>
          <Input
            id="agent-timeout"
            type="number"
            min={5}
            max={900}
            value={form.timeoutSeconds}
            onChange={(event) => setForm({ ...form, timeoutSeconds: event.target.value })}
          />
        </div>
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="agent-research-query" className="text-[11px]">
            Segmento de pesquisa
          </Label>
          <Input
            id="agent-research-query"
            value={form.researchQuery}
            onChange={(event) => setForm({ ...form, researchQuery: event.target.value })}
            placeholder="Ex.: restaurantes, clínicas, barbearias"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="agent-research-location" className="text-[11px]">
            Região padrão / fallback
          </Label>
          <Input
            id="agent-research-location"
            value={form.researchLocation}
            onChange={(event) => setForm({ ...form, researchLocation: event.target.value })}
            placeholder="Cidade, bairro ou endereço"
          />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="agent-research-regions" className="text-[11px]">
            Regiões autorizadas (uma por linha)
          </Label>
          <Textarea
            id="agent-research-regions"
            value={form.researchRegions}
            onChange={(event) => setForm({ ...form, researchRegions: event.target.value })}
            placeholder={"Ex.: Centro, São Paulo\nZona Sul, São Paulo\nCampinas, SP"}
            className="min-h-20 text-xs"
          />
          <p className="text-[10px] text-muted-foreground">
            Quando houver mais de uma região, o coordenador escolhe a menos usada recentemente e
            registra a escolha na tarefa.
          </p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="agent-research-radius" className="text-[11px]">
            Raio (metros)
          </Label>
          <Input
            id="agent-research-radius"
            type="number"
            min={100}
            max={50000}
            step={100}
            value={form.researchRadiusMeters}
            onChange={(event) => setForm({ ...form, researchRadiusMeters: event.target.value })}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="agent-research-page" className="text-[11px]">
            Resultados por página
          </Label>
          <Input
            id="agent-research-page"
            type="number"
            min={1}
            max={20}
            value={form.researchPageSize}
            onChange={(event) => setForm({ ...form, researchPageSize: event.target.value })}
          />
        </div>
      </div>
      <label className="mt-4 flex items-start gap-2 rounded-xl border border-border bg-surface-muted/30 p-3 text-[11px] leading-4 text-muted-foreground">
        <input
          type="checkbox"
          checked={form.allowAgentResearch}
          onChange={(event) => setForm({ ...form, allowAgentResearch: event.target.checked })}
          className="mt-0.5 size-4 accent-[hsl(var(--accent))]"
        />
        <span>
          Permitir que o Pesquisador execute buscas no Google Places. O primeiro contato continua
          exigindo consentimento e aprovação, independentemente desta opção.
        </span>
      </label>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Button
          type="button"
          className="rounded-full bg-ink text-ink-foreground hover:opacity-90"
          onClick={() =>
            updateAgentPolicy({
              dailyBudgetBrl: Number(form.dailyBudgetBrl),
              perTaskBudgetBrl: Number(form.perTaskBudgetBrl),
              maxAttempts: Number(form.maxAttempts),
              timeoutMs: Number(form.timeoutSeconds) * 1000,
              researchQuery: form.researchQuery,
              researchLocation: form.researchLocation,
              researchRegions: form.researchRegions
                .split("\n")
                .map((item) => item.trim())
                .filter(Boolean),
              researchRadiusMeters: Number(form.researchRadiusMeters),
              researchPageSize: Number(form.researchPageSize),
              allowAgentResearch: form.allowAgentResearch,
            })
          }
        >
          Salvar política
        </Button>
        <span className="text-[10px] text-muted-foreground">
          Atualizada em {new Date(policy.updatedAt).toLocaleString("pt-BR")}
        </span>
      </div>
    </section>
  );
}

function UnlockRoadmap({
  integrations,
  error,
}: {
  integrations: AgentIntegrationStatus[] | null;
  error: string | null;
}) {
  const byId = useMemo(
    () => new Map((integrations || []).map((item) => [item.id, item])),
    [integrations],
  );
  const steps: Array<{
    id: AgentIntegrationStatus["id"];
    title: string;
    note: string;
    status: string;
    tone: "success" | "warning" | "neutral" | "danger";
  }> = [
    {
      id: "google_places",
      title: "1. Pesquisa de oportunidades",
      note: "Se a chave estiver no ambiente, valide com uma busca autenticada. Sem ela, use o cadastro manual no Kanban; a fonte fica separada do consentimento.",
      status: byId.get("google_places")?.configured ? "chave presente" : "não configurada",
      tone: byId.get("google_places")?.configured ? "warning" : "neutral",
    },
    {
      id: "worker",
      title: "2. Execução fora do navegador",
      note: "A fila atual depende do app aberto. A migração para worker transacional com retomada e idempotência ainda não existe.",
      status: "não configurado",
      tone: "neutral",
    },
    {
      id: "llm",
      title: "3. IA real",
      note: "Nenhum provedor de modelo está conectado. O motor determinístico mantém permissões, estados e aprovações.",
      status: "não configurado",
      tone: "neutral",
    },
    {
      id: "demos",
      title: "4. Demonstrações e publicação",
      note: "Sandbox, preview real, revisão e hospedagem comercial não estão conectados. Nenhum link é gerado automaticamente.",
      status: "não configurado",
      tone: "neutral",
    },
    {
      id: "whatsapp",
      title: "5. Evolution API / WhatsApp",
      note: "Última fase. O endpoint permanece fechado por assertDurableOutboundPolicy() até existir reserva atômica, webhook e limites no servidor.",
      status: "bloqueado por política",
      tone: "danger",
    },
  ];
  return (
    <section className="surface-card p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-accent">
            Ordem de desbloqueio
          </p>
          <h2 className="mt-1 text-lg font-bold tracking-tight text-foreground">
            O que já funciona e o que ainda não está conectado
          </h2>
          <p className="mt-1 max-w-3xl text-xs leading-5 text-muted-foreground">
            A ausência da Evolution API não bloqueia pesquisa, Kanban, rascunhos, análise de
            projetos ou preparação de demonstrações. Cada fase só avança com um fluxo real
            observado.
          </p>
        </div>
        <ListChecks className="size-5 shrink-0 text-muted-foreground" />
      </div>
      {error ? (
        <p className="mt-3 text-[11px] text-warning">Status do servidor indisponível: {error}</p>
      ) : null}
      <div className="mt-4 space-y-2">
        {steps.map((step) => {
          const integration = byId.get(step.id);
          return (
            <div
              key={step.id}
              className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-border bg-surface-muted/20 p-3"
            >
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-bold text-foreground">{step.title}</p>
                <p className="mt-1 text-[10px] leading-4 text-muted-foreground">{step.note}</p>
                {integration?.note ? (
                  <p className="mt-1 text-[9px] text-muted-foreground/80">{integration.note}</p>
                ) : null}
              </div>
              <Pill tone={step.tone}>{step.status}</Pill>
            </div>
          );
        })}
      </div>
      <div className="mt-3 flex flex-wrap gap-3 text-[10px]">
        <Link to="/prospecting" search={{ tab: "pipeline" }} className="nexus-office-link">
          Abrir pipeline e cadastro manual <ArrowRight className="size-3.5" />
        </Link>
        <Link to="/office" className="nexus-office-link">
          Abrir escritório <ArrowRight className="size-3.5" />
        </Link>
      </div>
    </section>
  );
}

function AgentsPage() {
  const {
    data,
    isLoaded,
    sendAgentCommand,
    pauseOfficeDay,
    resumeOfficeDay,
    closeOfficeDay,
    executeAgentQueue,
    decideAgentApproval,
    resumeAgentTask,
    cancelAgentTask,
    conveneAgentMeeting,
    closeAgentMeeting,
  } = useStore();
  const { userDisplayName, session } = useAuth();
  const search = Route.useSearch();
  const view = (search["tab"] || "team") as AgentsTab;
  const [selectedAgentId, setSelectedAgentId] = useState("coordinator");
  const [command, setCommand] = useState("");
  const [objectives, setObjectives] = useState("");
  const [feedback, setFeedback] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [integrations, setIntegrations] = useState<AgentIntegrationStatus[] | null>(null);
  const [integrationError, setIntegrationError] = useState<string | null>(null);
  const [meetingOpen, setMeetingOpen] = useState(false);
  const [meetingTitle, setMeetingTitle] = useState("Alinhamento operacional");
  const [meetingAgenda, setMeetingAgenda] = useState("");
  const [meetingParticipants, setMeetingParticipants] = useState<string[]>([]);
  const [meetingError, setMeetingError] = useState("");

  const profiles = useMemo(() => configuredAgents(data.agentDefinitions), [data.agentDefinitions]);
  const agentMap = useMemo(() => new Map(profiles.map((agent) => [agent.id, agent])), [profiles]);
  const today = todayISO();
  const run = getCurrentRun(data, today);
  const plan = run ? planForRun(data, run.id) : undefined;
  const tasks = run ? tasksForRun(data, run.id) : [];
  const approvals = run ? approvalsForRun(data, run.id) : [];
  const events = run ? eventsForRun(data, run.id) : data.agentEvents.slice(-40);
  const policy = getAgentPolicy(data);
  const counts = summarizeTaskCounts(tasks);
  const pending = approvals.filter((approval) => approval.status === "pending");
  const meetings = data.agentMeetings.filter(
    (meeting) => meeting.status === "open" && (!run || meeting.runId === run.id),
  );
  const objectiveList = useMemo(
    () =>
      objectives
        .split("\n")
        .map((item) => item.trim())
        .filter(Boolean)
        .slice(0, 5),
    [objectives],
  );
  const officeOpen = run?.status === "authorized";
  const officePaused = run?.status === "paused";
  const totalCost = tasks.reduce((sum, task) => sum + (task.costBrl || 0), 0);
  const availableAgents = profiles.filter((agent) => {
    const status = stateOf(data, agent.id);
    return status === "available" || status === "sleeping";
  });

  useEffect(() => {
    let active = true;
    setIntegrations(null);
    setIntegrationError(null);
    if (!session?.access_token) {
      setIntegrationError("Sessão indisponível para verificar integrações.");
      return;
    }
    void getAgentIntegrationStatus({ data: { accessToken: session.access_token } })
      .then((status) => {
        if (active) setIntegrations(status);
      })
      .catch(() => {
        if (active) {
          setIntegrationError("Não foi possível verificar as integrações no servidor.");
        }
      });
    return () => {
      active = false;
    };
  }, [session?.access_token]);

  const submitCommand = () => {
    const result = sendAgentCommand(command, objectiveList);
    setFeedback({ tone: result.ok ? "ok" : "error", text: result.message });
    if (result.ok) setCommand("");
  };

  const handleDecision = (approvalId: string, decision: "approved" | "rejected", note: string) => {
    const result = decideAgentApproval(approvalId, decision, note);
    setFeedback({ tone: result.ok ? "ok" : "error", text: result.message });
  };

  const handleResume = (taskId: string) => {
    const result = resumeAgentTask(taskId);
    setFeedback({ tone: result.ok ? "ok" : "error", text: result.message });
  };

  const handleCancel = (taskId: string) => {
    if (!window.confirm("Cancelar esta tarefa do agente? O histórico será preservado.")) return;
    const result = cancelAgentTask(taskId);
    setFeedback({ tone: result.ok ? "ok" : "error", text: result.message });
  };

  const handleMeeting = () => {
    setMeetingError("");
    if (meetingParticipants.length < 2) {
      setMeetingError("Selecione pelo menos dois agentes disponíveis.");
      return;
    }
    const result = conveneAgentMeeting({
      title: meetingTitle,
      agenda: meetingAgenda,
      participantAgentIds: meetingParticipants,
    });
    if (!result.ok) {
      setMeetingError(result.message);
      return;
    }
    setMeetingOpen(false);
    setMeetingParticipants([]);
    setMeetingAgenda("");
    setMeetingTitle("Alinhamento operacional");
  };

  return (
    <div className="nexus-team-page">
      <header className="nexus-team-header">
        <div>
          <p className="nexus-office-eyebrow">
            <span className={cn("nexus-status-dot", officeOpen && "live")} />
            NEXUS / AGENTES
          </p>
          <h1>Sua equipe, do seu jeito.</h1>
          <p>
            Crie, organize e acompanhe os agentes do Nexus. A hierarquia e os estados vêm do motor
            real; perfis novos permanecem como rascunho até terem um fluxo testado.
          </p>
        </div>
        <div className="nexus-team-header-actions">
          <Pill tone={officeOpen ? "success" : officePaused ? "warning" : "neutral"} dot>
            {officeOpen
              ? "Operação em andamento"
              : officePaused
                ? "Operação pausada"
                : run?.status === "closed"
                  ? "Operação encerrada"
                  : "Aguardando autorização"}
          </Pill>
          <Link to="/agent-creator" className="nexus-office-primary">
            <Sparkles className="size-4" /> Criar agente
          </Link>
        </div>
      </header>

      <nav className="nexus-team-tabs" aria-label="Seções de agentes">
        {(["team", "hierarchy", "operations"] as const).map((tab) => (
          <Link
            key={tab}
            to="/agents"
            search={{ tab }}
            className={cn("nexus-team-tab", view === tab && "is-active")}
          >
            {tab === "team" ? (
              <Users className="size-4" />
            ) : tab === "hierarchy" ? (
              <Network className="size-4" />
            ) : (
              <Activity className="size-4" />
            )}
            {TAB_LABELS[tab]}
          </Link>
        ))}
        <Link to="/agent-editor" className="nexus-team-tab">
          <Code2 className="size-4" /> Editor
        </Link>
      </nav>

      {view === "team" ? (
        <TeamView
          data={data}
          profiles={profiles}
          tasks={tasks}
          selectedId={selectedAgentId}
          onSelect={setSelectedAgentId}
        />
      ) : null}
      {view === "hierarchy" ? (
        <HierarchyView
          data={data}
          profiles={profiles}
          tasks={tasks}
          selectedId={selectedAgentId}
          onSelect={setSelectedAgentId}
        />
      ) : null}

      {view === "operations" ? (
        <div id="operacao" className="space-y-5">
          {feedback ? (
            <div
              role="status"
              className={cn(
                "rounded-xl border px-4 py-3 text-xs",
                feedback.tone === "ok"
                  ? "border-success/30 bg-success-soft/20 text-success"
                  : "border-danger/30 bg-danger-soft/20 text-danger",
              )}
            >
              {feedback.text}
            </div>
          ) : null}

          <section className="surface-card p-5 sm:p-6">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div className="max-w-2xl">
                <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-accent">
                  <Sparkles className="size-3.5" /> Comando diário do proprietário
                </p>
                <h2 className="mt-1 text-xl font-bold tracking-tight text-foreground">
                  {officeOpen
                    ? "O coordenador está acompanhando a fila."
                    : officePaused
                      ? "O expediente está pausado."
                      : "Diga “podem iniciar” para abrir o expediente."}
                </h2>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">
                  A autorização vale apenas para hoje. “Parem” pausa imediatamente e nenhuma nova
                  ação externa é iniciada. O histórico de tarefas concluídas permanece.
                </p>
                <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto]">
                  <Input
                    value={command}
                    onChange={(event) => setCommand(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") submitCommand();
                    }}
                    placeholder='Digite "podem iniciar" ou "parem"'
                    aria-label="Comando do expediente"
                  />
                  <Button
                    type="button"
                    className="rounded-full bg-ink text-ink-foreground hover:opacity-90"
                    onClick={submitCommand}
                    disabled={!isLoaded || !command.trim()}
                  >
                    <Send className="mr-1.5 size-3.5" /> Enviar comando
                  </Button>
                </div>
                {!run ? (
                  <div className="mt-3">
                    <Label htmlFor="agent-objectives" className="text-[11px]">
                      Objetivos do dia (opcional, um por linha)
                    </Label>
                    <Textarea
                      id="agent-objectives"
                      value={objectives}
                      onChange={(event) => setObjectives(event.target.value)}
                      placeholder="Ex.: priorizar oportunidades com consentimento registrado"
                      className="mt-1 min-h-16 text-xs"
                    />
                  </div>
                ) : null}
              </div>
              <div className="grid shrink-0 gap-2 sm:grid-cols-2 lg:w-[320px]">
                {officeOpen ? (
                  <Button
                    type="button"
                    variant="outline"
                    className="rounded-full text-xs"
                    onClick={() => pauseOfficeDay("Pausa manual pelo painel")}
                  >
                    <Pause className="mr-1.5 size-3.5" /> Pausar expediente
                  </Button>
                ) : null}
                {officePaused ? (
                  <Button
                    type="button"
                    variant="outline"
                    className="rounded-full text-xs"
                    onClick={() => resumeOfficeDay()}
                  >
                    <Play className="mr-1.5 size-3.5" /> Retomar expediente
                  </Button>
                ) : null}
                {run && run.status !== "closed" ? (
                  <Button
                    type="button"
                    variant="outline"
                    className="rounded-full border-danger/30 text-xs text-danger hover:bg-danger-soft"
                    onClick={() => {
                      if (
                        !window.confirm("Encerrar o expediente agora? Novas ações serão paradas.")
                      ) {
                        return;
                      }
                      closeOfficeDay("Encerramento manual pelo painel");
                    }}
                  >
                    <Square className="mr-1.5 size-3.5" /> Encerrar
                  </Button>
                ) : null}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="rounded-full text-xs"
                  onClick={() => void executeAgentQueue()}
                  disabled={!officeOpen}
                >
                  <RefreshCw className="mr-1.5 size-3.5" /> Executar fila agora
                </Button>
                <div className="rounded-xl border border-border bg-surface-muted/30 p-3 text-[10px] leading-4 text-muted-foreground sm:col-span-2">
                  <p className="font-semibold text-foreground">Proprietário autenticado</p>
                  <p className="mt-1">{userDisplayName || "Sessão sem nome"}</p>
                  <p className="mt-1 font-mono">
                    {run?.authorizedByName
                      ? `Autorizado por ${run.authorizedByName}`
                      : "Sem autorização"}
                  </p>
                </div>
              </div>
            </div>
          </section>

          <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: "Na fila", value: counts.ready + counts.pending, icon: ListChecks },
              { label: "Concluídas", value: counts.done, icon: CheckCircle2 },
              { label: "Bloqueadas", value: counts.blocked, icon: CircleAlert },
              { label: "Aprovações pendentes", value: pending.length, icon: Lock },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.label} className="surface-card flex items-center gap-3 p-4">
                  <span className="flex size-10 items-center justify-center rounded-2xl bg-surface-muted text-muted-foreground">
                    <Icon className="size-4" />
                  </span>
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                      {item.label}
                    </p>
                    <p className="numeric mt-0.5 text-xl font-black text-foreground">
                      {item.value}
                    </p>
                  </div>
                </div>
              );
            })}
          </section>

          <section className="grid gap-5 lg:grid-cols-[1.4fr_0.9fr]">
            <div className="surface-card p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-accent">
                    Plano diário
                  </p>
                  <h2 className="mt-1 text-lg font-bold tracking-tight text-foreground">
                    {plan ? `Plano de ${plan.day}` : "Nenhum plano criado hoje"}
                  </h2>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {plan
                      ? `${plan.priorities.length} frente(s) priorizada(s) · ${plan.blockers.length} bloqueio(s) · ${brlExact(totalCost)} registrado(s)`
                      : "O coordenador só cria o plano depois que o proprietário autoriza o expediente."}
                  </p>
                </div>
                <Bot className="size-5 shrink-0 text-muted-foreground" />
              </div>
              {plan ? (
                <div className="mt-4 space-y-4">
                  {plan.ownerObjectives.length > 0 ? (
                    <div className="rounded-xl bg-accent-soft/20 p-3 text-[11px] leading-5">
                      <p className="font-bold text-accent">Objetivos do proprietário</p>
                      <ul className="mt-1 list-disc space-y-1 pl-4 text-muted-foreground">
                        {plan.ownerObjectives.map((objective) => (
                          <li key={objective}>{objective}</li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                        Fatos observados
                      </p>
                      <ul className="mt-1.5 space-y-1.5">
                        {plan.facts.map((fact, index) => (
                          <li
                            key={`plan-fact-${index}`}
                            className="flex gap-2 text-[11px] leading-4 text-muted-foreground"
                          >
                            <span className="mt-1 size-1.5 shrink-0 rounded-full bg-success" />
                            <span>{fact.statement}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div className="space-y-3">
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                          Prioridades delegadas
                        </p>
                        <div className="mt-1.5 space-y-1.5">
                          {plan.priorities.map((priority) => (
                            <div
                              key={priority.id}
                              className="flex items-start justify-between gap-2 rounded-xl bg-surface-muted/40 px-3 py-2 text-[10px]"
                            >
                              <span>
                                <span className="font-bold text-foreground">{priority.title}</span>
                                <span className="mt-0.5 block text-muted-foreground">
                                  {agentMap.get(priority.agentId)?.name || priority.agentId} ·{" "}
                                  {priority.reason}
                                </span>
                              </span>
                              <Pill tone={priority.priority === "high" ? "danger" : "warning"}>
                                {priority.priority}
                              </Pill>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                  {plan.blockers.length > 0 ? (
                    <div className="rounded-xl border border-danger/25 bg-danger-soft/10 p-3">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-danger">
                        Bloqueios visíveis ao proprietário
                      </p>
                      <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[11px] leading-4 text-danger/90">
                        {plan.blockers.map((blocker) => (
                          <li key={blocker}>{blocker}</li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                  {plan.ownerAttention.length > 0 ? (
                    <div className="rounded-xl border border-warning/25 bg-warning-soft/10 p-3">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-warning">
                        Atenção do proprietário
                      </p>
                      <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[11px] leading-4 text-warning/90">
                        {plan.ownerAttention.map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                      Limites antes de ações externas
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      <Pill tone="neutral">
                        Orçamento diário {brlExact(plan.limits.dailyBudgetBrl)}
                      </Pill>
                      <Pill tone="neutral">Tarefa {brlExact(plan.limits.perTaskBudgetBrl)}</Pill>
                      <Pill tone="neutral">{plan.limits.maxAttempts} tentativa(s)</Pill>
                      <Pill tone="neutral">
                        {Math.round(plan.limits.timeoutMs / 1000)}s por tarefa
                      </Pill>
                    </div>
                    <div className="mt-2 space-y-1">
                      {plan.limits.externalActions.map((action) => (
                        <div
                          key={action.toolId}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-surface-muted/40 px-2.5 py-1.5 text-[10px]"
                        >
                          <span className="font-semibold text-foreground">{action.label}</span>
                          <span className="text-muted-foreground">
                            {action.requiresApproval ? "aprovação obrigatória" : "leitura externa"}{" "}
                            ·{" "}
                            {action.configured === "unknown"
                              ? "configuração verificada no servidor"
                              : action.configured
                                ? "configurado"
                                : "não configurado"}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="mt-5 flex flex-col items-center justify-center rounded-2xl border border-dashed border-border px-6 py-10 text-center">
                  <Bot className="size-7 text-muted-foreground/60" />
                  <p className="mt-3 text-sm font-semibold text-foreground">
                    Plano ainda não criado
                  </p>
                  <p className="mt-1 max-w-sm text-xs leading-5 text-muted-foreground">
                    O coordenador não executa nada antes da autorização diária do proprietário.
                  </p>
                </div>
              )}
            </div>

            <div className="surface-card p-5 sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-accent">
                    Integrações
                  </p>
                  <h2 className="mt-1 text-lg font-bold tracking-tight text-foreground">
                    O que está realmente conectado
                  </h2>
                </div>
                <Globe2 className="size-5 shrink-0 text-muted-foreground" />
              </div>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                “Configurado” significa que a credencial existe no servidor. Não significa que uma
                ação foi executada ou aprovada.
              </p>
              <div className="mt-4 space-y-2">
                {integrations ? (
                  integrations.map((integration) => (
                    <div
                      key={integration.id}
                      className="rounded-xl border border-border bg-surface-muted/30 p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-foreground">
                          {integration.label}
                        </span>
                        <Pill tone={integration.configured ? "success" : "neutral"}>
                          {integration.configured ? "configurado" : "não configurado"}
                        </Pill>
                      </div>
                      <p className="mt-1 text-[10px] leading-4 text-muted-foreground">
                        {integration.note}
                      </p>
                    </div>
                  ))
                ) : (
                  <div className="rounded-xl border border-border bg-surface-muted/30 p-3 text-[11px] text-muted-foreground">
                    {integrationError || "Verificando integrações no servidor…"}
                  </div>
                )}
              </div>
              <div className="mt-4 rounded-xl border border-warning/20 bg-warning-soft/10 p-3 text-[10px] leading-4 text-warning/90">
                <strong className="text-warning">Motor atual:</strong> regras verificáveis sobre
                dados reais. Não há LLM conectado nesta etapa; os prompts versionados ficam
                registrados em cada execução, mas o motor não inventa texto, cliente ou teste.
              </div>
            </div>
          </section>

          <UnlockRoadmap integrations={integrations} error={integrationError} />

          <section className="grid gap-5 xl:grid-cols-[1.25fr_0.9fr]">
            <div className="space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-accent">
                    Fila durável
                  </p>
                  <h2 className="mt-1 text-lg font-bold tracking-tight text-foreground">
                    Tarefas e execuções do dia
                  </h2>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {tasks.length} tarefa(s) ·{" "}
                    {data.agentExecutions.filter((execution) => execution.runId === run?.id).length}{" "}
                    execução(ões) registrada(s)
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="rounded-full text-xs"
                  onClick={() => void executeAgentQueue()}
                  disabled={!officeOpen}
                >
                  <RefreshCw className="mr-1.5 size-3.5" /> Processar fila
                </Button>
              </div>
              {tasks.length === 0 ? (
                <div className="surface-card flex flex-col items-center justify-center p-10 text-center">
                  <ListChecks className="size-7 text-muted-foreground/60" />
                  <p className="mt-3 text-sm font-semibold text-foreground">Nenhuma tarefa hoje</p>
                  <p className="mt-1 max-w-sm text-xs leading-5 text-muted-foreground">
                    Autorize o expediente para o coordenador criar as frentes do dia a partir dos
                    dados reais.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {tasks.map((task) => (
                    <TaskCard
                      key={task.id}
                      task={task}
                      data={data}
                      officeOpen={officeOpen}
                      onResume={handleResume}
                      onCancel={handleCancel}
                    />
                  ))}
                </div>
              )}

              <div id="aprovacoes" className="surface-card p-5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-accent">
                      Aprovações obrigatórias
                    </p>
                    <h2 className="mt-1 text-lg font-bold tracking-tight text-foreground">
                      Decisões do proprietário
                    </h2>
                  </div>
                  <Lock className="size-5 text-muted-foreground" />
                </div>
                <div className="mt-4 space-y-3">
                  {pending.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-border px-4 py-6 text-center text-xs text-muted-foreground">
                      Nenhuma aprovação pendente. Ações externas continuam paradas sem decisão.
                    </div>
                  ) : (
                    pending.map((approval) => (
                      <ApprovalCard
                        key={approval.id}
                        approval={approval}
                        task={tasks.find((task) => task.id === approval.taskId)}
                        canDecide={officeOpen || officePaused}
                        onDecide={handleDecision}
                      />
                    ))
                  )}
                </div>
              </div>
            </div>

            <div className="space-y-5">
              <section className="surface-card p-5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-accent">
                      Reuniões
                    </p>
                    <h2 className="mt-1 text-lg font-bold tracking-tight text-foreground">
                      Coordenação real
                    </h2>
                  </div>
                  <MessagesSquare className="size-5 text-muted-foreground" />
                </div>
                <div className="mt-3 space-y-3">
                  {meetings.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-border px-4 py-6 text-center text-xs text-muted-foreground">
                      Nenhuma reunião aberta. O estado “em reunião” só aparece com um registro real.
                    </p>
                  ) : (
                    meetings.map((meeting) => (
                      <MeetingCard
                        key={meeting.id}
                        meeting={meeting}
                        canClose={officeOpen || officePaused}
                        onClose={(meetingId, decision) => {
                          const result = closeAgentMeeting(meetingId, decision);
                          setFeedback({
                            tone: result.ok ? "ok" : "error",
                            text: result.message,
                          });
                        }}
                      />
                    ))
                  )}
                </div>
              </section>

              <section className="surface-card p-5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-accent">
                      Auditoria
                    </p>
                    <h2 className="mt-1 text-lg font-bold tracking-tight text-foreground">
                      Eventos registrados
                    </h2>
                  </div>
                  <Activity className="size-5 text-muted-foreground" />
                </div>
                <div className="mt-3 max-h-[560px] space-y-2 overflow-y-auto pr-1">
                  {events.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-border px-4 py-6 text-center text-xs text-muted-foreground">
                      A auditoria começa quando o expediente é autorizado.
                    </p>
                  ) : (
                    [...events]
                      .sort((a, b) => b.sequence - a.sequence)
                      .slice(0, 80)
                      .map((event) => (
                        <div key={event.id} className="rounded-xl bg-surface-muted/40 p-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-[10px] font-bold text-foreground">{event.message}</p>
                            <span className="shrink-0 text-[9px] text-muted-foreground">
                              {new Date(event.at).toLocaleString("pt-BR", {
                                day: "2-digit",
                                month: "2-digit",
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </span>
                          </div>
                          <p className="mt-1 font-mono text-[9px] text-muted-foreground">
                            {event.type} · {event.actorType}:{event.actorId}
                            {event.agentId ? ` · ${event.agentId}` : ""}
                          </p>
                        </div>
                      ))
                  )}
                </div>
              </section>
            </div>
          </section>

          <button
            type="button"
            onClick={() => {
              setMeetingParticipants([]);
              setMeetingAgenda("");
              setMeetingError("");
              setMeetingOpen(true);
            }}
            disabled={!officeOpen}
            className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-xs font-semibold text-foreground hover:bg-secondary disabled:opacity-50"
          >
            <MessagesSquare className="size-3.5" /> Convocar reunião
          </button>

          <PolicyPanel policy={policy} />
        </div>
      ) : null}

      <Dialog open={meetingOpen} onOpenChange={setMeetingOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Convocar reunião de agentes</DialogTitle>
            <DialogDescription>
              A reunião só é válida se os participantes estiverem disponíveis. O estado muda para
              “em reunião” até uma decisão registrada.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="meeting-title">Título</Label>
              <Input
                id="meeting-title"
                value={meetingTitle}
                onChange={(event) => setMeetingTitle(event.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="meeting-agenda">Pauta e contexto</Label>
              <Textarea
                id="meeting-agenda"
                value={meetingAgenda}
                onChange={(event) => setMeetingAgenda(event.target.value)}
                placeholder="Qual decisão ou transferência de contexto exige colaboração?"
                className="min-h-24 text-xs"
              />
            </div>
            <div>
              <Label>Participantes disponíveis</Label>
              <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
                {availableAgents.map((agent) => (
                  <label
                    key={agent.id}
                    className="flex items-center gap-2 rounded-lg bg-surface-muted/40 px-2.5 py-2 text-[11px]"
                  >
                    <input
                      type="checkbox"
                      checked={meetingParticipants.includes(agent.id)}
                      onChange={(event) =>
                        setMeetingParticipants((current) =>
                          event.target.checked
                            ? [...current, agent.id]
                            : current.filter((id) => id !== agent.id),
                        )
                      }
                      className="size-4 accent-[hsl(var(--accent))]"
                    />
                    <span>{agent.name}</span>
                  </label>
                ))}
              </div>
              {availableAgents.length < 2 ? (
                <p className="mt-2 text-[11px] text-warning">
                  Pelo menos dois agentes precisam estar disponíveis para uma reunião real.
                </p>
              ) : null}
            </div>
            {meetingError ? <p className="text-[11px] text-danger">{meetingError}</p> : null}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setMeetingOpen(false)}>
              Cancelar
            </Button>
            <Button
              type="button"
              className="bg-ink text-ink-foreground hover:opacity-90"
              onClick={handleMeeting}
            >
              <MessagesSquare className="mr-1.5 size-3.5" /> Registrar reunião
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <div className="nexus-team-footnote">
        <span>
          <GitBranch className="size-3.5" /> Hierarquia, permissões e limites são persistidos no
          workspace.
        </span>
        <span>
          <FlaskConical className="size-3.5" /> Nenhum teste aprovado sem execução real.
        </span>
        <span>
          <ShieldCheck className="size-3.5" /> Aprovações externas são exclusivas do proprietário.
        </span>
        <span>
          <Wrench className="size-3.5" /> Ferramentas não conectadas bloqueiam a tarefa.
        </span>
      </div>
    </div>
  );
}
