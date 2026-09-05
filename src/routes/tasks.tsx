import { useState, useMemo } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  Kanban,
  List,
  Plus,
  Search,
  Filter,
  CheckCircle2,
  Calendar,
  MessageSquare,
  CheckSquare,
  ChevronRight,
  ChevronLeft,
} from "lucide-react";
import { useStore } from "@/lib/store";
import { useUI } from "@/components/ui-context";
import { shortDate } from "@/lib/format";
import { PriorityDot, Pill, taskStatusMeta, EmptyState } from "@/components/kit";
import type { Priority, Task, TaskStatus } from "@/lib/types";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/tasks")({
  component: TasksPage,
});

const COLUMNS: { id: TaskStatus; label: string; color: string }[] = [
  { id: "backlog", label: "Backlog", color: "bg-muted-foreground/30" },
  { id: "todo", label: "A Fazer", color: "bg-blue-500" },
  { id: "in_progress", label: "Em Andamento", color: "bg-warning" },
  { id: "review", label: "Em Revisão", color: "bg-accent" },
  { id: "done", label: "Concluído", color: "bg-success" },
];

function TasksPage() {
  const { data, moveTask, toggleTaskDone } = useStore();
  const { openCreate, openTask } = useUI();

  const [viewMode, setViewMode] = useState<"board" | "list">("board");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedProject, setSelectedProject] = useState<string>("all");
  const [selectedPriority, setSelectedPriority] = useState<string>("all");

  const projectMap = useMemo(() => {
    return new Map(data.projects.map((p) => [p.id, p]));
  }, [data.projects]);

  // Filter tasks
  const filteredTasks = useMemo(() => {
    return data.tasks.filter((t) => {
      const q = searchQuery.toLowerCase().trim();
      const proj = projectMap.get(t.projectId);
      const matchesSearch =
        !q ||
        t.title.toLowerCase().includes(q) ||
        (t.description?.toLowerCase().includes(q) ?? false) ||
        (proj?.name.toLowerCase().includes(q) ?? false);

      const matchesProject = selectedProject === "all" || t.projectId === selectedProject;
      const matchesPriority = selectedPriority === "all" || t.priority === selectedPriority;

      return matchesSearch && matchesProject && matchesPriority;
    });
  }, [data.tasks, searchQuery, selectedProject, selectedPriority, projectMap]);

  // Drag & drop handlers (HTML5 native for zero extra dependency bloat)
  const handleDragStart = (e: React.DragEvent, taskId: string) => {
    e.dataTransfer.setData("text/plain", taskId);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent, targetStatus: TaskStatus) => {
    e.preventDefault();
    const taskId = e.dataTransfer.getData("text/plain");
    if (taskId) {
      moveTask(taskId, targetStatus);
    }
  };

  // Move task to next or prev status
  const cycleStatus = (task: Task, direction: "next" | "prev") => {
    const statuses: TaskStatus[] = ["backlog", "todo", "in_progress", "review", "done"];
    const idx = statuses.indexOf(task.status);
    const nextStatus = statuses[idx + 1];
    const prevStatus = statuses[idx - 1];
    if (direction === "next" && nextStatus) {
      moveTask(task.id, nextStatus);
    } else if (direction === "prev" && prevStatus) {
      moveTask(task.id, prevStatus);
    }
  };

  return (
    <div className="space-y-6 pb-12 animate-in fade-in-50 duration-300">
      {/* Top Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Sprint • Execução
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Tarefas
          </h1>
          <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
            Gerencie entregas, atribua prioridades e acompanhe a conclusão do sprint.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {/* View mode toggle */}
          <div className="flex items-center rounded-xl bg-surface-muted p-1 text-xs">
            <button
              onClick={() => setViewMode("board")}
              className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 font-medium transition-all ${
                viewMode === "board"
                  ? "bg-card text-foreground shadow-sm font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Kanban className="size-3.5" /> Quadro
            </button>
            <button
              onClick={() => setViewMode("list")}
              className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 font-medium transition-all ${
                viewMode === "list"
                  ? "bg-card text-foreground shadow-sm font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <List className="size-3.5" /> Lista
            </button>
          </div>

          <Button
            onClick={() => openCreate("task")}
            className="rounded-full bg-ink px-4 text-xs font-semibold text-ink-foreground shadow-sm hover:opacity-90"
          >
            <Plus className="size-3.5 mr-1 stroke-[2.5]" />
            Nova Tarefa
          </Button>
        </div>
      </div>

      {/* Filter Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Search */}
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar tarefas…"
            aria-label="Buscar tarefas por título, descrição ou projeto"
            className="h-9 w-full rounded-full border border-border bg-card pl-9 pr-4 text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Project Filter */}
          <select
            value={selectedProject}
            onChange={(e) => setSelectedProject(e.target.value)}
            aria-label="Filtrar tarefas por projeto"
            className="h-9 rounded-xl border border-border bg-card px-3 text-xs font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="all">Todos os Projetos</option>
            {data.projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          {/* Priority Filter */}
          <select
            value={selectedPriority}
            onChange={(e) => setSelectedPriority(e.target.value)}
            aria-label="Filtrar tarefas por prioridade"
            className="h-9 rounded-xl border border-border bg-card px-3 text-xs font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="all">Todas as Prioridades</option>
            <option value="high">Alta Prioridade</option>
            <option value="medium">Média Prioridade</option>
            <option value="low">Baixa Prioridade</option>
          </select>
        </div>
      </div>

      {/* VIEW 1: Board (Kanban) View */}
      {viewMode === "board" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-start">
          {COLUMNS.map((col) => {
            const columnTasks = filteredTasks.filter((t) => t.status === col.id);

            return (
              <div
                key={col.id}
                onDragOver={handleDragOver}
                onDrop={(e) => handleDrop(e, col.id)}
                className="flex flex-col rounded-3xl border border-border/80 bg-surface-muted/40 p-3 min-h-[140px] sm:min-h-[500px]"
              >
                {/* Column Header */}
                <div className="flex items-center justify-between px-2 py-2 mb-2">
                  <div className="flex items-center gap-2">
                    <span className={`size-2 rounded-full ${col.color}`} />
                    <h3 className="text-xs font-bold uppercase tracking-wider text-foreground">
                      {col.label}
                    </h3>
                  </div>
                  <span className="rounded-full bg-card px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
                    {columnTasks.length}
                  </span>
                </div>

                {/* Column Cards */}
                <div className="space-y-2.5 flex-1">
                  {columnTasks.map((t) => {
                    const proj = projectMap.get(t.projectId);
                    const doneChecks = t.checklist.filter((c) => c.done).length;

                    return (
                      <div
                        key={t.id}
                        draggable
                        onDragStart={(e) => handleDragStart(e, t.id)}
                        onClick={() => openTask(t.id)}
                        className="group surface-card card-hover p-3.5 space-y-2.5 cursor-pointer select-none"
                      >
                        {/* Title */}
                        <p className="text-xs font-semibold text-foreground group-hover:text-accent transition-colors leading-snug">
                          {t.title}
                        </p>

                        {/* Project Tag */}
                        {proj && (
                          <span className="inline-block rounded-md bg-surface-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground truncate max-w-full">
                            {proj.name}
                          </span>
                        )}

                        {/* Card Footer: Priority, Due date, Checklist, Comments */}
                        <div className="flex items-center justify-between pt-1 border-t border-border/50 text-[10px] text-muted-foreground">
                          <PriorityDot priority={t.priority} />

                          <div className="flex items-center gap-2">
                            {t.checklist.length > 0 && (
                              <span
                                className="flex items-center gap-0.5"
                                title="Progresso do checklist"
                              >
                                <CheckSquare className="size-3" />
                                {doneChecks}/{t.checklist.length}
                              </span>
                            )}

                            {t.comments.length > 0 && (
                              <span className="flex items-center gap-0.5" title="Comentários">
                                <MessageSquare className="size-3" />
                                {t.comments.length}
                              </span>
                            )}

                            <span>{shortDate(t.dueDate)}</span>
                          </div>
                        </div>

                        {/* Quick column mover buttons on hover & mobile visible */}
                        <div
                          className="opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity flex items-center justify-between pt-1 text-[10px]"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            onClick={() => cycleStatus(t, "prev")}
                            disabled={col.id === "backlog"}
                            aria-label="Mover para status anterior"
                            className="p-1 text-muted-foreground hover:text-foreground disabled:opacity-20"
                            title="Mover para trás"
                          >
                            <ChevronLeft className="size-3.5" />
                          </button>
                          <span className="text-muted-foreground text-[9px]">
                            Clique para detalhes
                          </span>
                          <button
                            onClick={() => cycleStatus(t, "next")}
                            disabled={col.id === "done"}
                            aria-label="Avançar status"
                            className="p-1 text-muted-foreground hover:text-foreground disabled:opacity-20"
                            title="Avançar status"
                          >
                            <ChevronRight className="size-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}

                  {columnTasks.length === 0 && (
                    <div className="flex h-24 items-center justify-center rounded-2xl border border-dashed border-border text-[11px] text-muted-foreground">
                      Arraste tarefas para cá
                    </div>
                  )}
                </div>

                {/* Column quick add */}
                <button
                  type="button"
                  onClick={() => openCreate("task")}
                  className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-border/80 py-1.5 text-[11px] font-medium text-muted-foreground transition-colors hover:border-accent hover:bg-card hover:text-foreground"
                >
                  <Plus className="size-3" /> Adicionar tarefa
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* VIEW 2: List View */}
      {viewMode === "list" && (
        <div className="surface-card p-6">
          {filteredTasks.length === 0 ? (
            <EmptyState
              title="Nenhuma tarefa encontrada"
              description="Nenhuma tarefa corresponde aos filtros aplicados ou à sua busca."
              action={
                <Button
                  size="sm"
                  onClick={() => openCreate("task")}
                  className="rounded-full bg-ink px-4 text-xs font-semibold text-ink-foreground"
                >
                  <Plus className="size-3.5 mr-1" /> Criar Tarefa
                </Button>
              }
            />
          ) : (
            <div className="divide-y divide-border">
              {filteredTasks.map((t) => {
                const proj = projectMap.get(t.projectId);
                const meta = taskStatusMeta[t.status];

                return (
                  <div
                    key={t.id}
                    className="group flex items-center justify-between gap-4 py-3.5 transition-colors hover:bg-secondary/50 px-2 rounded-xl"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <input
                        type="checkbox"
                        checked={t.status === "done"}
                        onChange={() => toggleTaskDone(t.id)}
                        aria-label={`Concluir tarefa ${t.title}`}
                        className="size-4 rounded accent-accent cursor-pointer shrink-0"
                      />

                      <div onClick={() => openTask(t.id)} className="min-w-0 flex-1 cursor-pointer">
                        <p
                          className={`text-xs font-semibold ${
                            t.status === "done"
                              ? "line-through text-muted-foreground"
                              : "text-foreground group-hover:text-accent"
                          }`}
                        >
                          {t.title}
                        </p>
                        <p className="text-[11px] text-muted-foreground mt-0.5">
                          {proj?.name} • Entrega {shortDate(t.dueDate)} • {t.checklist.length} itens
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 shrink-0">
                      <PriorityDot priority={t.priority} />
                      <Pill tone={meta.tone} dot className="text-[10px]">
                        {meta.label}
                      </Pill>
                      <button
                        onClick={() => openTask(t.id)}
                        className="text-xs font-semibold text-accent hover:underline hidden sm:block"
                      >
                        Detalhes
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
