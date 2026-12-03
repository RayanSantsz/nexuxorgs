import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  ArrowUpRight,
  Bot,
  CircleAlert,
  Clock3,
  Code2,
  Coffee,
  Command,
  Palette,
  Pause,
  Play,
  Radar,
  ShieldCheck,
  Sparkles,
  Users,
  Wrench,
} from "lucide-react";
import { Pill } from "@/components/kit";
import { AgentAvatar } from "@/components/agents/agent-avatar";
import { Button } from "@/components/ui/button";
import { useStore } from "@/lib/store";
import { useAuth } from "@/lib/auth-context";
import { brlExact, timeAgo, todayISO } from "@/lib/format";
import { AGENT_BY_ID } from "@/lib/agents/catalog";
import { configuredAgents } from "@/lib/agents/definitions";
import {
  AGENT_ROOM_LABELS,
  AGENT_STATE_LABELS,
  AGENT_STATE_TONES,
  type AgentDefinition,
  type AgentOperationalState,
  type AgentRoom,
} from "@/lib/agents/model";
import {
  eventsForRun,
  getAgentState,
  getCurrentRun,
  planForRun,
  tasksForRun,
} from "@/lib/agents/engine";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/office")({ component: OfficePage });

const ROOMS: Array<{
  id: AgentRoom | "break";
  title: string;
  subtitle: string;
  icon: typeof Command;
  tone: string;
}> = [
  {
    id: "prospecting",
    title: "Prospecção",
    subtitle: "Pesquisa e oportunidades",
    icon: Radar,
    tone: "blue",
  },
  {
    id: "command",
    title: "Comando central",
    subtitle: "Estratégia, alinhamento e decisões",
    icon: Command,
    tone: "violet",
  },
  {
    id: "studio",
    title: "Estúdio",
    subtitle: "Produto, design e tecnologia",
    icon: Code2,
    tone: "teal",
  },
  {
    id: "quality",
    title: "Qualidade",
    subtitle: "Testes e validação independente",
    icon: ShieldCheck,
    tone: "amber",
  },
  {
    id: "break",
    title: "Pausa",
    subtitle: "Descanso sem consumo desnecessário",
    icon: Coffee,
    tone: "warm",
  },
];

function displayRoom(agent: AgentDefinition, status: AgentOperationalState): AgentRoom | "break" {
  if (status === "sleeping" || status === "paused") return "break";
  if (status === "in_meeting") return "command";
  return agent.room || "command";
}

function statePriority(status: AgentOperationalState): number {
  const order: Record<AgentOperationalState, number> = {
    working: 0,
    in_meeting: 1,
    awaiting_approval: 2,
    blocked: 3,
    available: 4,
    sleeping: 5,
    paused: 6,
  };
  return order[status];
}

function OfficePage() {
  const { data, isLoaded, sendAgentCommand, pauseOfficeDay, resumeOfficeDay, closeOfficeDay } =
    useStore();
  const { userDisplayName } = useAuth();
  const [selectedAgentId, setSelectedAgentId] = useState("coordinator");
  const [feedback, setFeedback] = useState<string | null>(null);

  const today = todayISO();
  const run = getCurrentRun(data, today);
  const plan = run ? planForRun(data, run.id) : undefined;
  const tasks = useMemo(() => (run ? tasksForRun(data, run.id) : []), [data, run]);
  const events = run ? eventsForRun(data, run.id) : [];
  const pendingApprovals = data.agentApprovals.filter(
    (approval) => approval.status === "pending" && (!run || approval.runId === run.id),
  );
  const meetings = data.agentMeetings.filter(
    (meeting) => meeting.status === "open" && (!run || meeting.runId === run.id),
  );
  const officeOpen = run?.status === "authorized";
  const officePaused = run?.status === "paused";
  const officeClosed = run?.status === "closed";

  const profiles = useMemo(() => configuredAgents(data.agentDefinitions), [data.agentDefinitions]);
  const visibleAgents = useMemo(
    () => profiles.filter((agent) => AGENT_BY_ID.has(agent.id) || agent.active),
    [profiles],
  );
  const roster = useMemo(
    () =>
      visibleAgents
        .map((agent) => {
          const state = getAgentState(data, agent.id);
          const status = state?.status || "sleeping";
          const currentTask = tasks.find(
            (task) =>
              task.id === state?.currentTaskId ||
              (task.agentId === agent.id &&
                (task.status === "in_progress" ||
                  task.status === "awaiting_approval" ||
                  task.status === "blocked")),
          );
          return {
            agent,
            status,
            currentTask,
            room: officeOpen ? displayRoom(agent, status) : agent.room || "command",
          };
        })
        .sort(
          (a, b) =>
            statePriority(a.status) - statePriority(b.status) ||
            a.agent.name.localeCompare(b.agent.name),
        ),
    [data, officeOpen, tasks, visibleAgents],
  );
  const selected = roster.find((item) => item.agent.id === selectedAgentId) || roster[0];
  const workingCount = roster.filter(
    (item) => item.status === "working" || item.status === "in_meeting",
  ).length;
  const attentionCount = roster.filter(
    (item) => item.status === "blocked" || item.status === "awaiting_approval",
  ).length;
  const activePlanTasks = plan
    ? plan.priorities
        .map((priority) => ({
          ...priority,
          task: tasks.find((task) => task.agentId === priority.agentId && task.status !== "done"),
        }))
        .filter((priority) => priority.task)
        .slice(0, 3)
    : [];

  const title = officeOpen
    ? "Seu escritório está em movimento."
    : officePaused
      ? "Seu escritório está em pausa."
      : officeClosed
        ? "O expediente de hoje foi encerrado."
        : "Seu escritório está pronto para começar.";

  const start = () => {
    const result = sendAgentCommand("podem iniciar");
    setFeedback(result.message);
  };

  return (
    <div className="nexus-office">
      <header className="nexus-office-header">
        <div>
          <p className="nexus-office-eyebrow">
            <span className={cn("nexus-status-dot", officeOpen && "live")} />
            NEXUS / OPERAÇÃO
          </p>
          <h1>{title}</h1>
          <p className="nexus-office-subtitle">
            Acompanhe a equipe em tempo real, conduza decisões e veja o que realmente está
            acontecendo no escritório. Nenhum agente aparece trabalhando sem uma execução
            registrada.
          </p>
        </div>
        <div className="nexus-office-actions">
          {!run ? (
            <Button
              type="button"
              onClick={start}
              disabled={!isLoaded}
              className="nexus-office-primary"
            >
              <Play className="size-4" fill="currentColor" /> Iniciar operação
            </Button>
          ) : officeClosed ? (
            <Link to="/agents" className="nexus-office-primary">
              <ArrowRight className="size-4" /> Ver resumo
            </Link>
          ) : officePaused ? (
            <Button
              type="button"
              onClick={() => {
                resumeOfficeDay();
                setFeedback("Expediente retomado.");
              }}
              className="nexus-office-primary"
            >
              <Play className="size-4" fill="currentColor" /> Retomar operação
            </Button>
          ) : (
            <Button
              type="button"
              onClick={() => {
                pauseOfficeDay("Pausa pelo escritório");
                setFeedback("Operação pausada.");
              }}
              className="nexus-office-primary"
            >
              <Pause className="size-4" /> Pausar operação
            </Button>
          )}
          {run && !officeClosed ? (
            <Button
              type="button"
              variant="outline"
              className="nexus-office-secondary"
              onClick={() => {
                if (
                  window.confirm(
                    "Encerrar o expediente agora? Novas ações externas serão bloqueadas.",
                  )
                ) {
                  closeOfficeDay("Encerramento pelo escritório");
                  setFeedback("Expediente encerrado.");
                }
              }}
            >
              Encerrar
            </Button>
          ) : null}
          <Link to="/agents" className="nexus-office-link">
            Central de agentes <ArrowRight className="size-3.5" />
          </Link>
        </div>
      </header>

      <div className="nexus-office-meta">
        <span>
          <Users className="size-3.5" /> {roster.length} agente(s)
        </span>
        <span>
          <Clock3 className="size-3.5" /> {workingCount} em operação
        </span>
        <span>
          <CircleAlert className="size-3.5" /> {pendingApprovals.length} decisão(ões) pendente(s)
        </span>
        <span>
          <ShieldCheck className="size-3.5" /> {attentionCount} agente(s) em atenção
        </span>
        <span>
          <Sparkles className="size-3.5" />{" "}
          {officeOpen
            ? "Expediente autorizado hoje"
            : officePaused
              ? "Expediente pausado"
              : officeClosed
                ? "Expediente encerrado"
                : "Aguardando autorização"}
        </span>
        {feedback ? <span className="nexus-office-feedback">{feedback}</span> : null}
      </div>

      <div className="nexus-office-layout">
        <section className="nexus-office-main" aria-label="Mapa do escritório">
          <div
            className={cn(
              "nexus-office-scene",
              !officeOpen && "is-idle",
              officePaused && "is-paused",
            )}
          >
            <div className="nexus-office-scene-top">
              <span className="nexus-office-scene-label">
                <Sparkles className="size-3.5" /> MAPA DO ESCRITÓRIO
              </span>
              <span className="nexus-office-scene-status">
                {plan ? `${plan.priorities.length} frente(s) no plano` : "Sem plano ativo"}
              </span>
            </div>
            <div className="nexus-office-rooms">
              {ROOMS.map((room) => {
                const occupants = roster.filter((item) => item.room === room.id);
                const Icon = room.icon;
                const isBreak = room.id === "break";
                const isCommand = room.id === "command";
                return (
                  <article
                    key={room.id}
                    className={cn(
                      "nexus-room",
                      `tone-${room.tone}`,
                      isCommand && "is-command",
                      isBreak && "is-break",
                      occupants.length === 0 && "is-empty",
                    )}
                  >
                    <div className="nexus-room-head">
                      <span className="nexus-room-icon">
                        <Icon className="size-4" />
                      </span>
                      <div>
                        <h2>{room.title}</h2>
                        <p>{room.subtitle}</p>
                      </div>
                      <span className="nexus-room-count">{occupants.length}</span>
                    </div>
                    {isCommand ? (
                      <div className="nexus-command-table" aria-hidden="true">
                        <span />
                        <span />
                        <span />
                        <span />
                        <span />
                      </div>
                    ) : null}
                    <div className="nexus-room-occupants">
                      {occupants.length === 0 ? (
                        <p className="nexus-room-empty">
                          {isBreak
                            ? officeOpen
                              ? "Ninguém em pausa."
                              : "Aguardando autorização."
                            : "Sala preparada, sem agente alocado."}
                        </p>
                      ) : (
                        occupants.map((item) => {
                          const status = item.status;
                          const isWorking = status === "working";
                          const isBlocked = status === "blocked";
                          const isWaiting = status === "awaiting_approval";
                          return (
                            <button
                              key={item.agent.id}
                              type="button"
                              onClick={() => setSelectedAgentId(item.agent.id)}
                              className={cn(
                                "nexus-agent",
                                isWorking && "is-working",
                                isBlocked && "is-blocked",
                                isWaiting && "is-waiting",
                                (status === "sleeping" || status === "paused") && "is-resting",
                                selected?.agent.id === item.agent.id && "is-selected",
                              )}
                              title={`${item.agent.name} · ${AGENT_STATE_LABELS[status]}${
                                item.currentTask ? ` · ${item.currentTask.title}` : ""
                              }`}
                            >
                              <span className="nexus-agent-avatar">
                                <AgentAvatar
                                  agent={item.agent}
                                  size={24}
                                  pose={
                                    status === "working"
                                      ? "work"
                                      : status === "in_meeting"
                                        ? "meet"
                                        : status === "sleeping" || status === "paused"
                                          ? "rest"
                                          : "idle"
                                  }
                                  decorative
                                />
                                <span
                                  className={cn(
                                    "nexus-agent-state",
                                    `state-${AGENT_STATE_TONES[status]}`,
                                  )}
                                />
                              </span>
                              <span className="nexus-agent-copy">
                                <strong>{item.agent.name}</strong>
                                <small>
                                  {AGENT_STATE_LABELS[status]}
                                  {item.currentTask ? ` · ${item.currentTask.title}` : ""}
                                </small>
                              </span>
                            </button>
                          );
                        })
                      )}
                    </div>
                    {officeOpen && room.id === "command" && meetings.length > 0 ? (
                      <div className="nexus-room-note">
                        <Users className="size-3.5" /> {meetings.length} reunião(ões) em andamento
                      </div>
                    ) : null}
                  </article>
                );
              })}
            </div>
            {!officeOpen ? (
              <div className="nexus-office-overlay">
                <span className="nexus-office-overlay-icon">
                  {officePaused ? <Pause className="size-5" /> : <Play className="size-5" />}
                </span>
                <div>
                  <strong>
                    {officePaused
                      ? "Operação pausada pelo proprietário."
                      : officeClosed
                        ? "Expediente encerrado. O histórico foi preservado."
                        : "Aguardando autorização diária."}
                  </strong>
                  <p>
                    {officePaused
                      ? "Nenhuma nova tarefa ou ação externa será iniciada até a retomada."
                      : officeClosed
                        ? "Uma nova operação exige autorização no próximo dia."
                        : "Diga “podem iniciar” na central de agentes ou use o botão Iniciar operação."}
                  </p>
                </div>
                {!officeClosed ? (
                  <Button type="button" onClick={start} className="nexus-office-primary">
                    <Play className="size-4" fill="currentColor" /> Iniciar operação
                  </Button>
                ) : (
                  <Link to="/agents" className="nexus-office-link">
                    Ver resumo <ArrowRight className="size-3.5" />
                  </Link>
                )}
              </div>
            ) : null}
          </div>

          <div className="nexus-office-activity">
            <div className="nexus-office-activity-head">
              <span>
                <Sparkles className="size-3.5" /> ATIVIDADE RECENTE
              </span>
              <span>O que está acontecendo no escritório</span>
              <Link to="/agents" className="nexus-office-link">
                Ver auditoria <ArrowRight className="size-3.5" />
              </Link>
            </div>
            {events.length === 0 ? (
              <p className="nexus-office-activity-empty">
                Nenhum evento registrado hoje. A atividade aparece aqui somente após uma execução
                real.
              </p>
            ) : (
              <div className="nexus-office-activity-grid">
                {[...events]
                  .sort((a, b) => b.sequence - a.sequence)
                  .slice(0, 4)
                  .map((event) => (
                    <div key={event.id} className="nexus-office-activity-item">
                      <span className="nexus-office-activity-icon">
                        <Bot className="size-3.5" />
                      </span>
                      <div>
                        <strong>{event.message}</strong>
                        <small>
                          {event.agentId
                            ? AGENT_BY_ID.get(event.agentId)?.name || event.agentId
                            : event.actorName || "Sistema"}{" "}
                          · {timeAgo(event.at)}
                        </small>
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </section>

        <aside className="nexus-office-side">
          <section className="nexus-side-card">
            <div className="nexus-side-head">
              <div>
                <p>EQUIPE AGORA</p>
                <h2>Quem está no escritório</h2>
              </div>
              <Users className="size-4" />
            </div>
            <div className="nexus-team-list">
              {roster.map((item) => (
                <button
                  key={item.agent.id}
                  type="button"
                  onClick={() => setSelectedAgentId(item.agent.id)}
                  className={cn(
                    "nexus-team-row",
                    selected?.agent.id === item.agent.id && "is-selected",
                  )}
                >
                  <span className="nexus-team-avatar">
                    <AgentAvatar agent={item.agent} size={27} decorative />
                    <span
                      className={cn("nexus-agent-state", `state-${AGENT_STATE_TONES[item.status]}`)}
                    />
                  </span>
                  <span className="nexus-team-copy">
                    <strong>{item.agent.name}</strong>
                    <small>
                      {AGENT_ROOM_LABELS[item.room === "break" ? "command" : item.room]} ·{" "}
                      {AGENT_STATE_LABELS[item.status]}
                    </small>
                  </span>
                  <ArrowUpRight className="size-3.5 shrink-0 text-muted-foreground" />
                </button>
              ))}
            </div>
            {selected ? (
              <div className="nexus-agent-focus">
                <div className="nexus-agent-focus-head">
                  <span className="nexus-team-avatar large">
                    <AgentAvatar agent={selected.agent} size={38} decorative />
                    <span
                      className={cn(
                        "nexus-agent-state",
                        `state-${AGENT_STATE_TONES[selected.status]}`,
                      )}
                    />
                  </span>
                  <div>
                    <strong>{selected.agent.name}</strong>
                    <p>
                      {selected.agent.role} · {AGENT_STATE_LABELS[selected.status]}
                    </p>
                  </div>
                </div>
                <p className="nexus-agent-focus-mission">
                  {selected.currentTask ? selected.currentTask.title : selected.agent.specialty}
                </p>
                <div className="nexus-agent-focus-meta">
                  <span>
                    <Palette className="size-3.5" />
                    {AGENT_ROOM_LABELS[selected.room === "break" ? "command" : selected.room]}
                  </span>
                  <span>
                    <Wrench className="size-3.5" /> {selected.agent.allowedTools.length}{" "}
                    ferramenta(s)
                  </span>
                  <span>
                    <Clock3 className="size-3.5" />{" "}
                    {Math.round(selected.agent.limits.timeoutMs / 1000)}s
                  </span>
                </div>
                <div className="nexus-agent-focus-actions">
                  <Link to="/agent-editor" className="nexus-office-link">
                    Abrir ficha <ArrowRight className="size-3.5" />
                  </Link>
                  {selected.currentTask ? (
                    <Link to="/agents" className="nexus-office-link">
                      Ver execução <ArrowRight className="size-3.5" />
                    </Link>
                  ) : null}
                </div>
              </div>
            ) : null}
          </section>

          <section className="nexus-side-card">
            <div className="nexus-side-head">
              <div>
                <p>DECISÕES PENDENTES</p>
                <h2>Aprovações do proprietário</h2>
              </div>
              <ShieldCheck className="size-4" />
            </div>
            {pendingApprovals.length === 0 ? (
              <p className="nexus-side-empty">
                Nenhuma decisão pendente. Ações externas continuam paradas até uma aprovação real.
              </p>
            ) : (
              <div className="nexus-decision-list">
                {pendingApprovals.slice(0, 4).map((approval) => (
                  <Link
                    key={approval.id}
                    to="/agents"
                    search={{ tab: "operations" }}
                    hash="aprovacoes"
                    className="nexus-decision"
                  >
                    <span className="nexus-decision-icon">
                      <ShieldCheck className="size-4" />
                    </span>
                    <span>
                      <strong>{approval.title}</strong>
                      <small>{approval.requestedAction}</small>
                      <em>{timeAgo(approval.requestedAt)}</em>
                    </span>
                    <ArrowRight className="size-3.5" />
                  </Link>
                ))}
              </div>
            )}
          </section>

          <section className="nexus-side-card nexus-plan-card">
            <div className="nexus-side-head">
              <div>
                <p>PLANO DO DIA</p>
                <h2>Frentes em execução</h2>
              </div>
              <Command className="size-4" />
            </div>
            {plan ? (
              <>
                <p className="nexus-plan-summary">
                  {plan.facts[0]?.statement || "Plano criado sem fatos adicionais."}
                </p>
                <div className="nexus-plan-limits">
                  <span>{brlExact(plan.limits.dailyBudgetBrl)} / dia</span>
                  <span>{plan.limits.maxAttempts} tentativa(s)</span>
                  <span>{plan.blockers.length} bloqueio(s)</span>
                </div>
                {activePlanTasks.length === 0 ? (
                  <p className="nexus-side-empty">Nenhuma frente aguardando execução.</p>
                ) : (
                  <div className="nexus-plan-list">
                    {activePlanTasks.map((priority) => (
                      <div key={priority.id} className="nexus-plan-item">
                        <span>{priority.title}</span>
                        <small>
                          {AGENT_BY_ID.get(priority.agentId)?.name || priority.agentId} ·{" "}
                          {priority.task?.status === "blocked"
                            ? "bloqueada"
                            : priority.task?.status === "awaiting_approval"
                              ? "aguardando aprovação"
                              : "em andamento"}
                        </small>
                      </div>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <p className="nexus-side-empty">
                Nenhum plano criado hoje. Autorize a operação para o coordenador montar o plano.
              </p>
            )}
            <Link to="/agents" className="nexus-office-link">
              Abrir plano completo <ArrowRight className="size-3.5" />
            </Link>
          </section>
        </aside>
      </div>

      <div className="nexus-office-footnote">
        <span>
          <span className={cn("nexus-status-dot", officeOpen && "live")} />
          {officeOpen
            ? `Operação autorizada por ${run?.authorizedByName || userDisplayName || "proprietário"}`
            : "Operação sem autorização ativa"}
        </span>
        <span>Estados vêm de execuções persistidas; nenhuma animação simula produtividade.</span>
      </div>
    </div>
  );
}
