import { useState, useMemo } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { FolderKanban, Plus, Search, ArrowUpRight } from "lucide-react";
import { useStore, projectProgress } from "@/lib/store";
import { useUI } from "@/components/ui-context";
import { brl, shortDate } from "@/lib/format";
import { Pill, projectStatusMeta, AvatarStack, EmptyState } from "@/components/kit";
import type { ProjectStatus } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { FinancialValue } from "@/components/financial-value";

export const Route = createFileRoute("/projects/")({
  component: ProjectsPage,
});

const STATUS_FILTERS: { label: string; value: ProjectStatus | "all" }[] = [
  { label: "Todos os Projetos", value: "all" },
  { label: "Em andamento", value: "in_progress" },
  { label: "Em revisão", value: "review" },
  { label: "Planejamento", value: "planning" },
  { label: "Concluídos", value: "completed" },
];

function ProjectsPage() {
  const { data } = useStore();
  const { openCreate } = useUI();
  const navigate = useNavigate();

  const [activeFilter, setActiveFilter] = useState<ProjectStatus | "all">("all");
  const [searchQuery, setSearchQuery] = useState("");

  const clientMap = useMemo(() => {
    return new Map(data.clients.map((c) => [c.id, c]));
  }, [data.clients]);

  // Filtered projects
  const filteredProjects = useMemo(() => {
    return data.projects.filter((p) => {
      const matchesFilter = activeFilter === "all" || p.status === activeFilter;
      const client = clientMap.get(p.clientId || "");
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.type.toLowerCase().includes(q) ||
        (client?.company.toLowerCase() || "").includes(q);

      return matchesFilter && matchesSearch;
    });
  }, [data.projects, activeFilter, searchQuery, clientMap]);

  // Aggregate stats
  const totalBudget = data.projects.reduce((s, p) => s + p.budget, 0);
  const activeCount = data.projects.filter((p) => p.status !== "completed").length;
  const completedCount = data.projects.filter((p) => p.status === "completed").length;

  return (
    <div className="space-y-6 pb-12 animate-in fade-in-50 duration-300">
      {/* Top Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Espaços de Trabalho • Entregáveis
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Projetos
          </h1>
          <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
            Gerencie suas entregas digitais, escopos de clientes e marcos de desenvolvimento.
          </p>
        </div>

        <Button
          onClick={() => openCreate("project")}
          className="rounded-full bg-ink px-4 text-xs font-semibold text-ink-foreground shadow-sm hover:opacity-90"
        >
          <Plus className="size-3.5 mr-1.5 stroke-[2.5]" />
          Novo Projeto
        </Button>
      </div>

      {/* KPI Metric Summary Strip */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="surface-card p-4">
          <p className="metadata">Pipeline Total</p>
          <p className="numeric mt-1 text-2xl font-bold text-foreground"><FinancialValue value={brl(totalBudget)} /></p>
          <p className="text-[10px] text-muted-foreground mt-0.5">Soma de todos os escopos</p>
        </div>

        <div className="surface-card p-4">
          <p className="metadata">Entregas Ativas</p>
          <p className="numeric mt-1 text-2xl font-bold text-foreground">{activeCount}</p>
          <p className="text-[10px] text-accent mt-0.5">Atualmente em desenvolvimento</p>
        </div>

        <div className="surface-card p-4">
          <p className="metadata">Em Revisão</p>
          <p className="numeric mt-1 text-2xl font-bold text-foreground">
            {data.projects.filter((p) => p.status === "review").length}
          </p>
          <p className="text-[10px] text-warning mt-0.5">Aguardando aprovação do cliente</p>
        </div>

        <div className="surface-card p-4">
          <p className="metadata">Concluídos</p>
          <p className="numeric mt-1 text-2xl font-bold text-foreground">{completedCount}</p>
          <p className="text-[10px] text-success mt-0.5">Entregues e faturados</p>
        </div>
      </div>

      {/* Filters and Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {/* Status Filter Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto rounded-2xl bg-surface-muted p-1">
          {STATUS_FILTERS.map((f) => (
            <button
              key={f.value}
              onClick={() => setActiveFilter(f.value)}
              className={`rounded-xl px-3 py-1.5 text-xs font-medium transition-all shrink-0 ${
                activeFilter === f.value
                  ? "bg-card text-foreground shadow-sm font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {f.label}
              {f.value !== "all" && (
                <span className="ml-1.5 opacity-60 text-[10px]">
                  ({data.projects.filter((p) => p.status === f.value).length})
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Search Input */}
        <div className="relative sm:w-64">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filtrar projetos ou clientes…"
            aria-label="Filtrar projetos ou clientes"
            className="h-9 w-full rounded-full border border-border bg-card pl-9 pr-4 text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>
      </div>

      {/* Project Cards List */}
      {filteredProjects.length === 0 ? (
        <div className="surface-card p-12 text-center">
          <EmptyState
            title="Nenhum projeto encontrado"
            description="Tente ajustar seu filtro de status ou termo de busca, ou crie um novo projeto."
            action={
              <Button
                size="sm"
                onClick={() => openCreate("project")}
                className="rounded-full bg-ink text-xs font-semibold text-ink-foreground"
              >
                <Plus className="size-3.5 mr-1" /> Criar Projeto
              </Button>
            }
          />
        </div>
      ) : (
        <div className="space-y-3">
          {filteredProjects.map((p) => {
            const client = clientMap.get(p.clientId || "");
            const progress = projectProgress(data.tasks, p.id, p.status);
            const meta = projectStatusMeta[p.status];
            const tasksCount = data.tasks.filter((t) => t.projectId === p.id).length;

            return (
              <div
                key={p.id}
                onClick={() => navigate({ to: "/projects/$id", params: { id: p.id } })}
                className="group surface-card card-hover p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 cursor-pointer"
              >
                {/* Left: Project title, Client, Scope */}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h3 className="text-base font-bold tracking-tight text-foreground group-hover:text-accent transition-colors">
                      {p.name}
                    </h3>
                    <Pill tone={meta.tone} dot className="text-[11px]">
                      {meta.label}
                    </Pill>
                    <span className="rounded-md border border-border bg-surface-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                      {p.type}
                    </span>
                  </div>

                  <p className="mt-1 text-xs text-muted-foreground">
                    Cliente:{" "}
                    <span className="font-semibold text-foreground">
                      {client?.company || p.clientName || "Sem cliente"}
                    </span>
                    {client?.name && ` (${client.name})`} • {tasksCount} tarefas
                  </p>

                  {p.description && (
                    <p className="mt-1.5 text-xs text-muted-foreground line-clamp-1 max-w-xl">
                      {p.description}
                    </p>
                  )}
                </div>

                {/* Right: Progress bar, Due date, Budget, Team avatars */}
                <div className="flex flex-wrap items-center gap-4 sm:gap-6 justify-between md:justify-end shrink-0 w-full md:w-auto pt-2 md:pt-0 border-t border-border/50 md:border-t-0">
                  {/* Progress */}
                  <div className="w-full sm:w-36">
                    <div className="flex justify-between text-[11px] text-muted-foreground mb-1">
                      <span>Conclusão</span>
                      <span className="font-semibold text-foreground">{progress}%</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
                      <div
                        className="h-full rounded-full bg-accent transition-all duration-500"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                  </div>

                  {/* Due Date */}
                  <div className="text-left md:text-right min-w-[80px] sm:min-w-[90px]">
                    <span className="text-[10px] uppercase font-semibold text-muted-foreground block">
                      Prazo
                    </span>
                    <span className="text-xs font-semibold text-foreground">
                      {shortDate(p.dueDate)}
                    </span>
                  </div>

                  {/* Budget */}
                  <div className="text-left md:text-right min-w-[90px] sm:min-w-[100px]">
                    <span className="text-[10px] uppercase font-semibold text-muted-foreground block">
                      Orçamento
                    </span>
                    <span className="numeric text-sm font-bold text-foreground">
                      <FinancialValue value={brl(p.budget)} />
                    </span>
                  </div>

                  {/* Team Members */}
                  <div className="hidden sm:block">
                    <AvatarStack members={p.members || ["RS"]} />
                  </div>

                  {/* Arrow Icon */}
                  <div className="hidden sm:flex size-8 items-center justify-center rounded-full bg-secondary text-muted-foreground group-hover:bg-accent group-hover:text-accent-foreground transition-all">
                    <ArrowUpRight className="size-4" />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
