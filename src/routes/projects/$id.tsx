import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowLeft,
  Clock,
  FileText,
  FolderKanban,
  ListChecks,
  Paperclip,
  Plus,
  Trash2,
  Wallet,
} from "lucide-react";
import { useStore, projectProgress } from "@/lib/store";
import { useUI } from "@/components/ui-context";
import { brl, shortDate, timeAgo } from "@/lib/format";
import { Pill, projectStatusMeta, PriorityDot, AvatarStack, EmptyState } from "@/components/kit";
import type { ProjectStatus } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { FinancialValue } from "@/components/financial-value";

export const Route = createFileRoute("/projects/$id")({
  component: ProjectDetailPage,
});

type ProjectTab = "overview" | "tasks" | "finance" | "files" | "activity";

function ProjectDetailPage() {
  const { id } = Route.useParams();
  const { data, updateProject, deleteProject, toggleTaskDone, markTransactionPaid } = useStore();
  const { openCreate, openTask } = useUI();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<ProjectTab>("overview");

  const project = data.projects.find((p) => p.id === id);
  const client = project ? data.clients.find((c) => c.id === project.clientId) : null;
  const projectTasks = data.tasks.filter((t) => t.projectId === id);
  const projectTransactions = data.transactions.filter((tx) => tx.projectId === id);
  const projectFiles = data.files.filter((f) => f.projectId === id);
  const projectActivity = data.activity.filter(
    (a) =>
      a.target.toLowerCase().includes(project?.name.toLowerCase() || "") || a.kind === "project",
  );

  if (!project) {
    return (
      <div className="surface-card p-12 text-center">
        <EmptyState
          title="Projeto não encontrado"
          description="O projeto solicitado não existe ou foi excluído."
          action={
            <Link to="/projects">
              <Button size="sm" className="rounded-full bg-ink text-xs text-ink-foreground">
                Voltar para projetos
              </Button>
            </Link>
          }
        />
      </div>
    );
  }

  const progress = projectProgress(data.tasks, project.id, project.status);
  const meta = projectStatusMeta[project.status];
  const invoicedTotal = projectTransactions
    .filter((tx) => tx.type === "income" && tx.status === "paid")
    .reduce((s, tx) => s + tx.amount, 0);

  const handleStatusChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    updateProject(project.id, { status: e.target.value as ProjectStatus });
  };

  const handleDelete = () => {
    if (confirm(`Tem certeza de que deseja excluir o projeto "${project.name}"?`)) {
      deleteProject(project.id);
      navigate({ to: "/projects" });
    }
  };

  return (
    <div className="space-y-6 pb-12 animate-in fade-in-50 duration-300">
      {/* Back Navigation & Breadcrumb */}
      <div className="flex items-center gap-2">
        <Link
          to="/projects"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="size-3.5" /> Voltar para Projetos
        </Link>
      </div>

      {/* Editorial Project Header */}
      <div className="surface-card p-6 md:p-8 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-3 flex-wrap">
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                {client ? (
                  <Link
                    to="/clients/$id"
                    params={{ id: client.id }}
                    className="hover:text-accent underline decoration-dotted"
                  >
                    {client.company}
                  </Link>
                ) : (
                  "Cliente Direto"
                )}
              </span>
              <span className="text-muted-foreground">•</span>
              <span className="rounded-md border border-border bg-surface-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                {project.type}
              </span>
            </div>

            <h1 className="mt-2 text-2xl md:text-3xl font-bold tracking-tight text-foreground">
              {project.name}
            </h1>

            {project.description && (
              <p className="mt-2 text-sm text-muted-foreground max-w-2xl leading-relaxed">
                {project.description}
              </p>
            )}
          </div>

          {/* Header Action Controls */}
          <div className="flex items-center gap-3 shrink-0">
            <select
              value={project.status}
              onChange={handleStatusChange}
              className="rounded-full border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground focus:outline-none shadow-xs"
            >
              <option value="planning">Planejamento</option>
              <option value="in_progress">Em andamento</option>
              <option value="review">Em revisão</option>
              <option value="blocked">Bloqueado</option>
              <option value="completed">Concluído</option>
            </select>

            <Button
              size="sm"
              onClick={() => openCreate("task")}
              className="rounded-full bg-ink px-4 text-xs font-semibold text-ink-foreground shadow-sm hover:opacity-90"
            >
              <Plus className="size-3.5 mr-1" /> Nova tarefa
            </Button>
          </div>
        </div>

        {/* Highlight Metrics Bar */}
        <div className="grid grid-cols-2 gap-4 border-t border-border pt-6 sm:grid-cols-4">
          <div>
            <p className="metadata">Conclusão</p>
            <div className="mt-1 flex items-baseline gap-2">
              <p className="numeric text-2xl font-bold text-foreground">{progress}%</p>
              <span className="text-xs text-muted-foreground">
                ({projectTasks.filter((t) => t.status === "done").length}/{projectTasks.length}{" "}
                tarefas)
              </span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
              <div
                className="h-full rounded-full bg-accent transition-all duration-500"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>

          <div>
            <p className="metadata">Orçamento Total</p>
            <p className="numeric mt-1 text-2xl font-bold text-foreground"><FinancialValue value={brl(project.budget)} /></p>
            <p className="text-[10px] text-muted-foreground mt-1">Valor contratado</p>
          </div>

          <div>
            <p className="metadata">Faturas Pagas</p>
            <p className="numeric mt-1 text-2xl font-bold text-success"><FinancialValue value={brl(invoicedTotal)} /></p>
            <p className="text-[10px] text-muted-foreground mt-1">
              {project.budget > 0 ? Math.round((invoicedTotal / project.budget) * 100) : 0}%
              recebido
            </p>
          </div>

          <div>
            <p className="metadata">Data de Entrega</p>
            <p className="numeric mt-1 text-2xl font-bold text-foreground">
              {shortDate(project.dueDate)}
            </p>
            <p className="text-[10px] text-muted-foreground mt-1">
              Iniciado em {shortDate(project.startDate)}
            </p>
          </div>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="flex items-center gap-1 border-b border-border pb-px overflow-x-auto">
        {(
          [
            { key: "overview", label: "Visão Geral", icon: FolderKanban },
            { key: "tasks", label: `Tarefas (${projectTasks.length})`, icon: ListChecks },
            { key: "finance", label: "Financeiro & Faturas", icon: Wallet },
            { key: "files", label: `Arquivos (${projectFiles.length})`, icon: Paperclip },
            { key: "activity", label: "Atividade", icon: Clock },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-xs font-semibold transition-colors shrink-0 ${
                isActive
                  ? "border-accent text-accent"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              <Icon className="size-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <div className="pt-2">
        {/* TAB 1: Overview */}
        {activeTab === "overview" && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-8">
              {/* Deliverable Scope */}
              <div className="surface-card p-6">
                <h3 className="text-base font-semibold tracking-tight mb-3">Escopo do Projeto</h3>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {project.description ||
                    "Nenhuma descrição detalhada cadastrada. Mantenha os escopos objetivos e acompanhe os itens de checklist."}
                </p>

                <div className="mt-6 border-t border-border pt-4 grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
                  <div>
                    <span className="metadata block">Prioridade</span>
                    <PriorityDot priority={project.priority} />
                  </div>
                  <div>
                    <span className="metadata block">Alocação da Equipe</span>
                    <div className="mt-1 flex items-center gap-2">
                      <AvatarStack members={project.members || ["RS"]} />
                      <span className="text-[11px] text-muted-foreground">Responsável</span>
                    </div>
                  </div>
                  <div>
                    <span className="metadata block">Marcos Concluídos</span>
                    <span className="font-semibold text-foreground mt-0.5 block">
                      {projectTasks.filter((t) => t.status === "done").length} de{" "}
                      {projectTasks.length} concluídas
                    </span>
                  </div>
                </div>
              </div>

              {/* Tasks Quick Peek */}
              <div className="surface-card p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-base font-semibold tracking-tight">Tarefas em Aberto</h3>
                  <button
                    onClick={() => setActiveTab("tasks")}
                    className="text-xs font-semibold text-accent hover:underline"
                  >
                    Ver todas as tarefas
                  </button>
                </div>

                <div className="space-y-2">
                  {projectTasks.slice(0, 4).map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between rounded-xl border border-border/70 bg-card p-3 text-xs"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <input
                          type="checkbox"
                          checked={t.status === "done"}
                          onChange={() => toggleTaskDone(t.id)}
                          className="size-4 rounded accent-accent cursor-pointer"
                        />
                        <span
                          onClick={() => openTask(t.id)}
                          className={`cursor-pointer truncate font-medium ${
                            t.status === "done"
                              ? "line-through text-muted-foreground"
                              : "text-foreground"
                          }`}
                        >
                          {t.title}
                        </span>
                      </div>
                      <PriorityDot priority={t.priority} />
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Client & Metadata Sidebar */}
            <div className="space-y-6 lg:col-span-4">
              {client && (
                <div className="surface-card p-6">
                  <h3 className="text-sm font-semibold tracking-tight mb-3">Contato do Cliente</h3>
                  <div className="flex items-center gap-3 mb-4">
                    <div className="flex size-10 items-center justify-center rounded-full bg-ink text-xs font-bold text-ink-foreground">
                      {client.name.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <p className="font-semibold text-foreground text-sm">{client.name}</p>
                      <p className="text-[11px] text-muted-foreground">{client.company}</p>
                    </div>
                  </div>

                  <div className="space-y-2 text-xs border-t border-border pt-3">
                    <div>
                      <span className="metadata block">E-mail</span>
                      <a href={`mailto:${client.email}`} className="text-accent hover:underline">
                        {client.email}
                      </a>
                    </div>
                    <div>
                      <span className="metadata block">Telefone</span>
                      <span className="text-foreground font-medium">{client.phone}</span>
                    </div>
                  </div>

                  <Link to="/clients/$id" params={{ id: client.id }}>
                    <Button variant="outline" size="sm" className="w-full mt-4 rounded-xl text-xs">
                      Ver Perfil do Cliente
                    </Button>
                  </Link>
                </div>
              )}

              {/* Danger Zone */}
              <div className="rounded-2xl border border-border bg-surface-muted/30 p-4 text-xs">
                <h4 className="font-semibold text-danger mb-1">Zona de Perigo</h4>
                <p className="text-[11px] text-muted-foreground mb-3">
                  Excluir este projeto removerá todas as tarefas e registros vinculados.
                </p>
                <button
                  onClick={handleDelete}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-danger hover:underline"
                >
                  <Trash2 className="size-3.5" /> Excluir Projeto
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: Tasks */}
        {activeTab === "tasks" && (
          <div className="surface-card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold tracking-tight">Tarefas do Projeto</h3>
                <p className="metadata">Marque como concluído ou clique para editar detalhes</p>
              </div>
              <Button
                size="sm"
                onClick={() => openCreate("task")}
                className="rounded-full bg-ink text-xs text-ink-foreground"
              >
                <Plus className="size-3.5 mr-1" /> Nova tarefa
              </Button>
            </div>

            {projectTasks.length === 0 ? (
              <EmptyState
                title="Nenhuma tarefa cadastrada"
                description="Divida este projeto em entregáveis práticos para a equipe."
                action={
                  <Button
                    size="sm"
                    onClick={() => openCreate("task")}
                    className="rounded-full bg-ink text-xs text-ink-foreground"
                  >
                    <Plus className="size-3.5 mr-1" /> Adicionar Tarefa
                  </Button>
                }
              />
            ) : (
              <div className="space-y-2">
                {projectTasks.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between gap-4 rounded-xl border border-border/80 bg-card p-3.5 transition-colors hover:bg-secondary cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <input
                        type="checkbox"
                        checked={t.status === "done"}
                        onChange={() => toggleTaskDone(t.id)}
                        className="size-4 rounded accent-accent cursor-pointer shrink-0"
                      />
                      <div onClick={() => openTask(t.id)} className="min-w-0 flex-1">
                        <p
                          className={`text-xs font-semibold ${
                            t.status === "done"
                              ? "line-through text-muted-foreground"
                              : "text-foreground"
                          }`}
                        >
                          {t.title}
                        </p>
                        <p className="text-[10px] text-muted-foreground mt-0.5">
                          Prazo: {shortDate(t.dueDate)} • {t.checklist.length} itens no checklist •{" "}
                          {t.comments.length} comentários
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <PriorityDot priority={t.priority} />
                      <span className="rounded-full bg-surface-muted px-2.5 py-0.5 text-[10px] font-semibold text-muted-foreground capitalize">
                        {t.status.replace("_", " ")}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: Finance & Invoices */}
        {activeTab === "finance" && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="surface-card p-4">
                <p className="metadata">Orçamento Total</p>
                <p className="numeric text-2xl font-bold mt-1"><FinancialValue value={brl(project.budget)} /></p>
              </div>
              <div className="surface-card p-4">
                <p className="metadata">Total Faturado (Pago)</p>
                <p className="numeric text-2xl font-bold text-success mt-1"><FinancialValue value={brl(invoicedTotal)} /></p>
              </div>
              <div className="surface-card p-4">
                <p className="metadata">Saldo Restante</p>
                <p className="numeric text-2xl font-bold text-warning mt-1">
                  <FinancialValue value={brl(Math.max(0, project.budget - invoicedTotal))} />
                </p>
              </div>
            </div>

            <div className="surface-card p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-semibold tracking-tight">Faturas & Parcelas</h3>
                <Button
                  size="sm"
                  onClick={() => openCreate("transaction")}
                  className="rounded-full bg-ink text-xs text-ink-foreground"
                >
                  <Plus className="size-3.5 mr-1" /> Nova transação
                </Button>
              </div>

              {projectTransactions.length === 0 ? (
                <p className="text-xs text-muted-foreground italic py-6 text-center">
                  Nenhuma fatura ou despesa vinculada a este projeto ainda.
                </p>
              ) : (
                <div className="divide-y divide-border">
                  {projectTransactions.map((tx) => (
                    <div key={tx.id} className="flex items-center justify-between py-3 text-xs">
                      <div>
                        <p className="font-semibold text-foreground">{tx.description}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {tx.category} • {tx.date}
                        </p>
                      </div>

                      <div className="flex items-center gap-4">
                        <span
                          className={`font-bold numeric ${
                            tx.type === "income" ? "text-success" : "text-muted-foreground"
                          }`}
                        >
                          {tx.type === "income" ? "+" : "-"}
                          <FinancialValue value={brl(tx.amount)} />
                        </span>

                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            tx.status === "paid"
                              ? "bg-success-soft text-success"
                              : "bg-warning-soft text-warning"
                          }`}
                        >
                          {tx.status === "paid"
                            ? "Pago"
                            : tx.status === "pending"
                              ? "A vencer"
                              : "Atrasado"}
                        </span>

                        {tx.status !== "paid" && (
                          <button
                            onClick={() => markTransactionPaid(tx.id)}
                            className="rounded-lg border border-border bg-secondary px-2 py-1 text-[10px] font-semibold hover:bg-card"
                          >
                            Dar Baixa
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 4: Files */}
        {activeTab === "files" && (
          <div className="surface-card p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-semibold tracking-tight">Documentos do Projeto</h3>
                <p className="metadata">Especificações, contratos e entregas de design</p>
              </div>
              <Button
                size="sm"
                onClick={() => alert("Janela de upload será aberta.")}
                variant="outline"
                className="rounded-full text-xs font-semibold"
              >
                <Paperclip className="size-3.5 mr-1" /> Enviar arquivo
              </Button>
            </div>

            {projectFiles.length === 0 ? (
              <EmptyState
                title="Nenhum arquivo no projeto"
                description="Faça upload de contratos, especificações técnicas ou arquivos de design."
              />
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {projectFiles.map((file) => (
                  <div
                    key={file.id}
                    className="flex items-center justify-between rounded-xl border border-border bg-card p-3.5 text-xs"
                  >
                    <div className="flex items-center gap-3">
                      <FileText className="size-5 text-accent" />
                      <div>
                        <p className="font-semibold text-foreground truncate max-w-[200px]">
                          {file.name}
                        </p>
                        <p className="text-[10px] text-muted-foreground">
                          {file.size} • {file.uploadedAt.slice(0, 10)}
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => alert(`Baixando: ${file.name}`)}
                      className="text-xs font-semibold text-accent hover:underline"
                    >
                      Baixar
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 5: Activity */}
        {activeTab === "activity" && (
          <div className="surface-card p-6">
            <h3 className="text-base font-semibold tracking-tight mb-4">Histórico de Atividades</h3>
            <div className="space-y-3">
              {projectActivity.length === 0 ? (
                <p className="text-xs text-muted-foreground italic">
                  Nenhuma atividade registrada ainda.
                </p>
              ) : (
                projectActivity.map((act) => (
                  <div
                    key={act.id}
                    className="flex items-start gap-3 text-xs border-b border-border/50 pb-3"
                  >
                    <div className="size-2 rounded-full bg-accent mt-1.5" />
                    <div>
                      <p className="text-foreground">
                        <span className="font-semibold">{act.actor}</span> {act.action}{" "}
                        <span className="font-semibold">{act.target}</span>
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
        )}
      </div>
    </div>
  );
}
