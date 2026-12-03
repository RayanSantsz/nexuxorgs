import { useState, useEffect } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  FolderKanban,
  ListChecks,
  Plus,
  Receipt,
} from "lucide-react";
import { useStore, useMetrics, projectProgress } from "@/lib/store";
import { useUI } from "@/components/ui-context";
import { useAuth } from "@/lib/auth-context";
import { brl, shortDate, timeAgo, todayISO } from "@/lib/format";
import { Pill, projectStatusMeta, PriorityDot } from "@/components/kit";
import { CashflowChart } from "@/components/dashboard/cashflow-chart";
import { Button } from "@/components/ui/button";
import { FinancialValue } from "@/components/financial-value";

function getGreeting(): string {
  if (typeof window === "undefined") return "Boa noite";
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return "Bom dia";
  if (hour >= 12 && hour < 18) return "Boa tarde";
  return "Boa noite";
}

export const Route = createFileRoute("/overview")({
  component: DashboardPage,
});

export function DashboardPage() {
  const { data, toggleTaskDone, markTransactionPaid } = useStore();
  const {
    revenue,
    expenses,
    profit,
    outstanding,
    activeProjects,
    projectCount,
    projectBudgetTotal,
    realizedValue,
    realizedCount,
    openTasks,
    overdueTasks,
    overdueInvoices,
    currentMonthRevenue,
    previousMonthRevenue,
    revenueChangePercent,
  } = useMetrics();
  const { openCreate, openTask, period } = useUI();
  const { userDisplayName } = useAuth();
  const navigate = useNavigate();

  const firstName = userDisplayName?.trim().split(" ")[0] || "Rayan";
  const [greeting, setGreeting] = useState(() => getGreeting());

  useEffect(() => {
    setGreeting(getGreeting());
    const interval = setInterval(() => {
      setGreeting(getGreeting());
    }, 60000);
    return () => clearInterval(interval);
  }, []);

  // Dicionário de clientes
  const clientMap = new Map(data.clients.map((c) => [c.id, c]));

  // Eventos de hoje
  const today = todayISO();
  const todayEvents = data.events.filter((e) => e.date <= today).slice(0, 4);

  // Projetos ativos ordenados por prazo
  const sortedProjects = [...activeProjects].sort(
    (a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime(),
  );
  const recentProjects = data.projects.slice(0, 4);

  // Tarefas prioritárias
  const priorityRank = { high: 0, medium: 1, low: 2 } as const;
  const prioritizedTasks = [...openTasks]
    .sort((a, b) => priorityRank[a.priority] - priorityRank[b.priority])
    .slice(0, 5);

  // Progresso geral médio
  const overallProgress =
    data.projects.length > 0
      ? Math.round(
          data.projects.reduce(
            (acc, project) => acc + projectProgress(data.tasks, project.id, project.status),
            0,
          ) / data.projects.length,
        )
      : 0;

  // Faturas pendentes e vencidas
  const pendingInvoices = data.transactions.filter(
    (tx) => tx.type === "income" && tx.status !== "paid",
  );
  // Próxima entrega iminente
  const upcomingProject = sortedProjects.find((p) => {
    const diffDays = Math.ceil(
      (new Date(p.dueDate).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24),
    );
    return diffDays >= 0 && diffDays <= 14;
  });

  const attentionCount = overdueTasks.length + overdueInvoices.length + (upcomingProject ? 1 : 0);

  return (
    <div className="space-y-6 pb-12 animate-in fade-in-50 duration-300">
      {/* Header Editorial */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Visão Geral • {period}
            </span>
            <span className="inline-flex size-2 rounded-full bg-success" />
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {greeting}, {firstName}
          </h1>
          <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
            Aqui está o resumo operacional do seu negócio.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            to="/office"
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-accent/30 bg-accent-soft/30 px-3.5 text-xs font-semibold text-accent transition-colors hover:bg-accent-soft/60"
          >
            <Building2 className="size-3.5" />
            Escritório virtual
            <ArrowRight className="size-3.5" />
          </Link>
          <Button
            size="sm"
            onClick={() => openCreate("project")}
            variant="outline"
            className="rounded-full text-xs font-semibold"
          >
            <FolderKanban className="size-3.5 mr-1.5 text-accent" />
            Novo Projeto
          </Button>
          <Button
            size="sm"
            onClick={() => openCreate("task")}
            className="rounded-full bg-ink px-3.5 text-xs font-semibold text-ink-foreground shadow-sm hover:opacity-90"
          >
            <Plus className="size-3.5 mr-1 stroke-[2.5]" />
            Nova Tarefa
          </Button>
        </div>
      </div>

      {/* LINHA 1: Cards Métricos Modulares */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Card 1: Receita Total (5 colunas em lg) */}
        <div className="surface-card relative flex flex-col justify-between overflow-hidden p-6 group">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Receita Total
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-success-soft px-2 py-0.5 text-[11px] font-semibold text-success">
              <ArrowUpRight className="size-3" /> {revenueChangePercent}% vs mês anterior
            </span>
          </div>

          <div className="my-4">
            <p className="numeric text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
              <FinancialValue value={brl(revenue)} />
            </p>
            <p className="metadata mt-1">
              Lucro Líquido:{" "}
              <FinancialValue value={brl(profit)} className="font-semibold text-foreground" /> •
              Margem: {revenue > 0 ? Math.round((profit / revenue) * 100) : 0}%
            </p>
          </div>

          {/* Sparkline de ritmo */}
          <div className="pt-2">
            <div className="flex items-center justify-between text-[11px] text-muted-foreground mb-1.5">
              <span>Ritmo Mensal</span>
              <span className="font-semibold text-foreground">
                vs Mês Passado (<FinancialValue value={brl(previousMonthRevenue)} />)
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
              <div
                className="h-full rounded-full bg-accent transition-all duration-700"
                style={{
                  width:
                    currentMonthRevenue + previousMonthRevenue > 0
                      ? `${Math.min(100, Math.round((currentMonthRevenue / Math.max(currentMonthRevenue, previousMonthRevenue)) * 100))}%`
                      : "0%",
                }}
              />
            </div>
          </div>
        </div>

        {/* Card 2: Projetos Ativos (4 colunas em lg) */}
        <div className="surface-card flex flex-col justify-between p-6">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Projetos
            </span>
            <Link
              to="/projects"
              className="text-[11px] font-semibold text-accent hover:underline flex items-center"
            >
              Ver todos <ArrowRight className="ml-1 size-3" />
            </Link>
          </div>

          <div className="my-3">
            <div className="flex items-baseline gap-2">
              <p className="numeric text-3xl font-extrabold tracking-tight text-foreground">
                {projectCount}
              </p>
              <span className="text-xs text-muted-foreground font-medium">no total</span>
            </div>

            <div className="mt-3 space-y-2">
              <div className="flex justify-between text-[11px]">
                <span className="text-muted-foreground">Progresso geral</span>
                <span className="font-semibold text-foreground">{overallProgress}%</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                <div
                  className="h-full rounded-full bg-accent transition-all duration-500"
                  style={{ width: `${overallProgress}%` }}
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-border pt-3 text-[11px] text-muted-foreground">
            <span>
              {data.projects.filter((p) => p.status === "in_progress").length} em andamento
            </span>
            <span>{data.projects.filter((p) => p.status === "review").length} em revisão</span>
            <span>{data.projects.filter((p) => p.status === "completed").length} concluídos</span>
          </div>
        </div>

        {/* Card 3: Valor realizado no portfólio */}
        <div className="surface-card flex flex-col justify-between p-6">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Valor realizado
            </span>
            <Link to="/portfolio" className="text-[11px] font-semibold text-accent hover:underline">
              Portfólio
            </Link>
          </div>

          <div className="my-3">
            <p className="numeric text-3xl font-extrabold tracking-tight text-foreground">
              <FinancialValue value={brl(realizedValue)} />
            </p>
            <p className="metadata mt-1">
              {data.showcase.length > 0
                ? `${realizedCount} ${realizedCount === 1 ? "projeto entregue" : "projetos entregues"}`
                : `${realizedCount} concluídos na aba de projetos`}
            </p>
          </div>

          <div className="rounded-xl border border-accent/20 bg-accent-soft/20 px-3 py-2 text-[11px] text-muted-foreground">
            Projetos cadastrados:{" "}
            <FinancialValue value={brl(projectBudgetTotal)} className="font-bold text-foreground" />
          </div>
        </div>

        {/* Card 4: Contas a Receber */}
        <div className="surface-card flex flex-col justify-between p-6">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Contas a Receber
            </span>
            <Link to="/finance" className="text-[11px] font-semibold text-accent hover:underline">
              Livro-caixa
            </Link>
          </div>

          <div className="my-3">
            <p className="numeric text-3xl font-extrabold tracking-tight text-foreground">
              <FinancialValue value={brl(outstanding)} />
            </p>
            <p className="metadata mt-1">Faturas pendentes de clientes</p>
          </div>

          <div className="rounded-xl border border-warning/30 bg-warning-soft/60 px-3 py-2 text-[11px] text-warning flex items-center justify-between font-medium">
            <span>A receber</span>
            <span className="font-bold">
              {pendingInvoices.length} {pendingInvoices.length === 1 ? "fatura" : "faturas"}
            </span>
          </div>
        </div>
      </div>

      {/* LINHA 2: Fluxo de Caixa (60%) + Precisa de Atenção (40%) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Gráfico de Fluxo de Caixa */}
        <div className="lg:col-span-7">
          <CashflowChart />
        </div>

        {/* Bloco "Precisa de Atenção" */}
        <div className="surface-card p-6 lg:col-span-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <AlertTriangle className="size-4 text-warning" />
                <h3 className="text-base font-semibold tracking-tight">Precisa de atenção</h3>
              </div>
              <span className="rounded-full bg-surface-muted px-2 py-0.5 text-[10px] font-bold text-muted-foreground">
                {attentionCount} {attentionCount === 1 ? "item" : "itens"}
              </span>
            </div>

            <div className="space-y-3">
              {attentionCount === 0 && (
                <div className="rounded-2xl border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
                  <CheckCircle2 className="size-8 mx-auto text-success/70 mb-2" />
                  <p className="font-semibold text-foreground">Tudo em dia!</p>
                  <p className="text-[11px] mt-0.5">
                    Nenhuma tarefa atrasada, fatura vencida ou entrega iminente.
                  </p>
                </div>
              )}

              {/* Tarefas Atrasadas */}
              {overdueTasks.map((task) => (
                <div
                  key={task.id}
                  className="group flex items-start gap-3 rounded-2xl border border-border bg-card p-3 transition-colors hover:bg-secondary"
                >
                  <button
                    onClick={() => toggleTaskDone(task.id)}
                    className="mt-0.5 text-muted-foreground hover:text-success transition-colors"
                  >
                    <CheckCircle2 className="size-4" />
                  </button>
                  <div className="min-w-0 flex-1">
                    <p
                      onClick={() => openTask(task.id)}
                      className="cursor-pointer truncate text-xs font-semibold text-foreground group-hover:text-accent"
                    >
                      {task.title}
                    </p>
                    <p className="text-[10px] text-danger font-medium mt-0.5">
                      Atrasada desde {shortDate(task.dueDate)}
                    </p>
                  </div>
                  <button
                    onClick={() => openTask(task.id)}
                    className="shrink-0 text-[10px] font-semibold text-muted-foreground hover:text-foreground"
                  >
                    Editar
                  </button>
                </div>
              ))}

              {/* Faturas Vencidas */}
              {data.transactions
                .filter((tx) => tx.status === "overdue")
                .map((inv) => (
                  <div
                    key={inv.id}
                    className="flex items-center justify-between rounded-2xl border border-danger/30 bg-danger-soft/40 p-3"
                  >
                    <div className="min-w-0 flex-1 pr-2">
                      <p className="truncate text-xs font-semibold text-danger">
                        {inv.description}
                      </p>
                      <p className="text-[10px] text-danger/80">
                        <FinancialValue value={brl(inv.amount)} /> • pagamento em atraso
                      </p>
                    </div>
                    <button
                      onClick={() => markTransactionPaid(inv.id)}
                      className="shrink-0 rounded-lg bg-card px-2.5 py-1 text-[10px] font-semibold text-foreground shadow-xs hover:bg-secondary"
                    >
                      Dar Baixa
                    </button>
                  </div>
                ))}

              {/* Alerta de entrega iminente */}
              {upcomingProject &&
                (() => {
                  const client = clientMap.get(upcomingProject.clientId || "");
                  const diffDays = Math.ceil(
                    (new Date(upcomingProject.dueDate).getTime() - new Date().getTime()) /
                      (1000 * 60 * 60 * 24),
                  );
                  return (
                    <div className="flex items-center gap-3 rounded-2xl border border-border bg-surface-muted/60 p-3 text-xs">
                      <Clock className="size-4 shrink-0 text-accent" />
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-foreground truncate">
                          Entrega: {upcomingProject.name}
                        </p>
                        <p className="text-[10px] text-muted-foreground">
                          {diffDays <= 0 ? "Vence hoje" : `Prazo em ${diffDays} dias`} •{" "}
                          {client?.company || "Cliente"}
                        </p>
                      </div>
                      <Link
                        to="/projects/$id"
                        params={{ id: upcomingProject.id }}
                        className="text-[10px] font-semibold text-accent hover:underline"
                      >
                        Inspecionar
                      </Link>
                    </div>
                  );
                })()}
            </div>
          </div>

          <p className="mt-4 text-[11px] text-muted-foreground">
            Nenhum alerta automático pendente. Priorizado por ordem de vencimento.
          </p>
        </div>
      </div>

      {/* LINHA 3: Projetos recentes (60%) + Tarefas Pendentes (40%) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Projetos recentes em Cards Horizontais */}
        <div className="surface-card p-6 lg:col-span-7">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-semibold tracking-tight">Projetos recentes</h3>
              <p className="metadata">Entregas, status e valores cadastrados</p>
            </div>
            <Link
              to="/projects"
              className="text-xs font-semibold text-accent hover:underline flex items-center"
            >
              Todos os projetos <ArrowRight className="ml-1 size-3" />
            </Link>
          </div>

          <div className="space-y-3">
            {recentProjects.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border p-8 text-center text-xs text-muted-foreground">
                <FolderKanban className="size-8 mx-auto text-muted-foreground/40 mb-2" />
                <p className="font-medium text-foreground">Nenhum projeto cadastrado</p>
                <p className="text-[11px] mt-0.5">
                  Crie seu primeiro projeto para acompanhar o andamento.
                </p>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => openCreate("project")}
                  className="mt-3 rounded-xl text-xs"
                >
                  <Plus className="size-3.5 mr-1" /> Criar Projeto
                </Button>
              </div>
            ) : (
              recentProjects.map((proj) => {
                const client = clientMap.get(proj.clientId || "");
                const progress = projectProgress(data.tasks, proj.id, proj.status);
                const meta = projectStatusMeta[proj.status];

                return (
                  <div
                    key={proj.id}
                    onClick={() => navigate({ to: "/projects/$id", params: { id: proj.id } })}
                    className="group flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4 transition-all duration-200 hover:border-border-strong hover:shadow-soft cursor-pointer"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <h4 className="font-semibold text-foreground text-sm group-hover:text-accent transition-colors truncate">
                          {proj.name}
                        </h4>
                        <Pill tone={meta.tone} dot className="text-[10px]">
                          {meta.label}
                        </Pill>
                      </div>
                      <p className="text-[11px] text-muted-foreground mt-0.5">
                        {client?.company || "Sem cliente"} • Prazo: {shortDate(proj.dueDate)}
                      </p>
                    </div>

                    {/* Barra de Progresso & Orçamento */}
                    <div className="flex items-center gap-5 sm:justify-end">
                      <div className="w-28 sm:w-32">
                        <div className="flex justify-between text-[10px] text-muted-foreground mb-1">
                          <span>Progresso</span>
                          <span className="font-semibold text-foreground">{progress}%</span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                          <div
                            className="h-full rounded-full bg-accent transition-all duration-500"
                            style={{ width: `${progress}%` }}
                          />
                        </div>
                      </div>

                      <div className="text-right shrink-0 min-w-[70px]">
                        <span className="numeric text-xs font-bold text-foreground block">
                          <FinancialValue value={brl(proj.budget)} />
                        </span>
                        <span className="text-[10px] text-muted-foreground">{proj.type}</span>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Tarefas Pendentes */}
        <div className="surface-card p-6 lg:col-span-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-semibold tracking-tight">Tarefas</h3>
                <p className="metadata">Próximas ações prioritárias</p>
              </div>
              <Link
                to="/tasks"
                className="text-xs font-semibold text-accent hover:underline flex items-center"
              >
                Ver quadro <ArrowRight className="ml-1 size-3" />
              </Link>
            </div>

            <div className="space-y-2">
              {prioritizedTasks.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
                  <ListChecks className="size-8 mx-auto text-muted-foreground/40 mb-2" />
                  <p className="font-medium text-foreground">Nenhuma tarefa pendente</p>
                  <p className="text-[11px] mt-0.5">Suas tarefas prioritárias aparecerão aqui.</p>
                </div>
              ) : (
                prioritizedTasks.map((t) => {
                  const proj = data.projects.find((p) => p.id === t.projectId);
                  return (
                    <div
                      key={t.id}
                      className="group flex items-center gap-3 rounded-xl border border-border/70 bg-card p-3 transition-colors hover:bg-secondary"
                    >
                      <input
                        type="checkbox"
                        checked={t.status === "done"}
                        onChange={() => toggleTaskDone(t.id)}
                        className="size-4 rounded accent-accent cursor-pointer"
                      />
                      <div onClick={() => openTask(t.id)} className="min-w-0 flex-1 cursor-pointer">
                        <p className="truncate text-xs font-medium text-foreground group-hover:text-accent transition-colors">
                          {t.title}
                        </p>
                        <div className="flex items-center gap-2 mt-0.5 text-[10px] text-muted-foreground">
                          <span>{proj?.name}</span>
                          <span>•</span>
                          <PriorityDot priority={t.priority} />
                          <span>•</span>
                          <span>{shortDate(t.dueDate)}</span>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <Button
            size="sm"
            variant="outline"
            onClick={() => openCreate("task")}
            className="w-full mt-4 rounded-xl text-xs font-semibold"
          >
            <Plus className="size-3.5 mr-1" /> Adicionar tarefa
          </Button>
        </div>
      </div>

      {/* LINHA 4: Atividade Recente + Agenda de Hoje */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Feed de Atividade (7 colunas) */}
        <div className="surface-card p-6 lg:col-span-7">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-semibold tracking-tight">Atividade Recente</h3>
              <p className="metadata">Registro de auditoria das ações no sistema</p>
            </div>
          </div>

          <div className="space-y-3">
            {data.activity.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border p-8 text-center text-xs text-muted-foreground">
                <p className="font-medium text-foreground">Nenhuma atividade recente</p>
                <p className="text-[11px] mt-0.5">
                  As ações executadas no sistema serão auditadas e listadas aqui.
                </p>
              </div>
            ) : (
              data.activity.slice(0, 5).map((act) => (
                <div
                  key={act.id}
                  className="flex items-start gap-3 rounded-xl p-2 transition-colors hover:bg-surface-muted/40"
                >
                  <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-secondary text-foreground text-xs font-bold mt-0.5">
                    {act.actor.slice(0, 1)}
                  </div>
                  <div className="min-w-0 flex-1 text-xs">
                    <p className="text-foreground">
                      <span className="font-semibold">
                        {act.actor === "You" ? "Você" : act.actor}
                      </span>{" "}
                      {act.action === "completed"
                        ? "concluiu"
                        : act.action === "created task"
                          ? "criou a tarefa"
                          : act.action === "created"
                            ? "criou"
                            : act.action === "moved"
                              ? "moveu"
                              : act.action === "added client"
                                ? "cadastrou o cliente"
                                : act.action === "received"
                                  ? "recebeu pagamento de"
                                  : act.action === "uploaded"
                                    ? "enviou o arquivo"
                                    : act.action}{" "}
                      <span className="font-semibold text-foreground">{act.target}</span>
                    </p>
                    <p className="text-[10px] text-muted-foreground mt-0.5">
                      {timeAgo(act.createdAt)}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Agenda de Hoje (5 colunas) */}
        <div className="surface-card p-6 lg:col-span-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-semibold tracking-tight">Agenda de Hoje</h3>
                <p className="metadata">Reuniões e blocos de foco programados</p>
              </div>
              <Link
                to="/agenda"
                className="text-xs font-semibold text-accent hover:underline flex items-center"
              >
                Agenda <ArrowRight className="ml-1 size-3" />
              </Link>
            </div>

            <div className="space-y-2.5">
              {todayEvents.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-border p-8 text-center text-xs text-muted-foreground">
                  <Calendar className="size-8 mx-auto text-muted-foreground/40 mb-2" />
                  <p className="font-medium text-foreground">Agenda livre hoje</p>
                  <p className="text-[11px] mt-0.5">Nenhum evento ou reunião agendado para hoje.</p>
                </div>
              ) : (
                todayEvents.map((evt) => {
                  const kindPt: Record<string, string> = {
                    meeting: "Reunião",
                    review: "Revisão",
                    delivery: "Entrega",
                    focus: "Foco",
                  };

                  return (
                    <div
                      key={evt.id}
                      className="flex items-center justify-between rounded-xl border border-border bg-card p-3 text-xs"
                    >
                      <div className="flex items-center gap-3">
                        <span className="numeric font-bold text-foreground text-xs bg-surface-muted px-2 py-1 rounded-md">
                          {evt.time}
                        </span>
                        <div>
                          <p className="font-medium text-foreground truncate">{evt.title}</p>
                          <p className="text-[10px] text-muted-foreground">{evt.durationMin} min</p>
                        </div>
                      </div>
                      <span className="text-[10px] font-semibold rounded-full bg-accent-soft px-2 py-0.5 text-accent">
                        {kindPt[evt.kind] || evt.kind}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <Button
            size="sm"
            variant="outline"
            onClick={() => openCreate("event")}
            className="w-full mt-4 rounded-xl text-xs font-semibold"
          >
            <Calendar className="size-3.5 mr-1" /> Novo evento
          </Button>
        </div>
      </div>
    </div>
  );
}
