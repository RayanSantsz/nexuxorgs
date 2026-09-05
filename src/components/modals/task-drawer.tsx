import { useState } from "react";
import { Calendar, CheckCircle2, FolderKanban, Plus, Send, Trash2, X } from "lucide-react";
import { useUI } from "../ui-context";
import { useStore } from "@/lib/store";
import { timeAgo } from "@/lib/format";
import type { Priority, TaskStatus } from "@/lib/types";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";

const statuses: { value: TaskStatus; label: string }[] = [
  { value: "backlog", label: "Backlog" },
  { value: "todo", label: "A fazer" },
  { value: "in_progress", label: "Em andamento" },
  { value: "review", label: "Em revisão" },
  { value: "done", label: "Concluída" },
];

const priorities: { value: Priority; label: string; color: string }[] = [
  { value: "low", label: "Baixa", color: "text-muted-foreground" },
  { value: "medium", label: "Média", color: "text-warning" },
  { value: "high", label: "Alta", color: "text-danger" },
];

export function TaskDrawer() {
  const { activeTaskId, openTask } = useUI();
  const {
    data,
    updateTask,
    deleteTask,
    toggleTaskDone,
    addComment,
    toggleChecklist,
    addChecklistItem,
  } = useStore();

  const [commentText, setCommentText] = useState("");
  const [newChecklistText, setNewChecklistText] = useState("");
  const [editingTitle, setEditingTitle] = useState(false);

  const task = data.tasks.find((t) => t.id === activeTaskId);
  const project = task ? data.projects.find((p) => p.id === task.projectId) : null;
  const client = project ? data.clients.find((c) => c.id === project.clientId) : null;

  if (!task) {
    return (
      <Sheet open={!!activeTaskId} onOpenChange={(open) => !open && openTask(null)}>
        <SheetContent className="w-full sm:max-w-md p-0" />
      </Sheet>
    );
  }

  const handleAddComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    addComment(task.id, commentText.trim());
    setCommentText("");
  };

  const handleAddChecklist = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newChecklistText.trim()) return;
    addChecklistItem(task.id, newChecklistText.trim());
    setNewChecklistText("");
  };

  const isDone = task.status === "done";

  return (
    <Sheet open={!!activeTaskId} onOpenChange={(open) => !open && openTask(null)}>
      <SheetContent className="w-full sm:max-w-xl p-0 flex flex-col justify-between border-l border-border bg-card shadow-lift overflow-hidden">
        {/* Drawer Header */}
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                isDone
                  ? "bg-success-soft text-success"
                  : task.priority === "high"
                    ? "bg-danger-soft text-danger"
                    : "bg-surface-muted text-muted-foreground"
              }`}
            >
              <span className="size-1.5 rounded-full bg-current" />
              {statuses.find((s) => s.value === task.status)?.label || task.status}
            </span>
            <span className="text-xs text-muted-foreground">ID: {task.id}</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => toggleTaskDone(task.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-all ${
                isDone
                  ? "border border-border bg-surface text-muted-foreground hover:bg-secondary"
                  : "bg-success text-white shadow-sm hover:opacity-90"
              }`}
            >
              <CheckCircle2 className="size-3.5" />
              {isDone ? "Reabrir Tarefa" : "Concluir Tarefa"}
            </button>
            <button
              type="button"
              onClick={() => openTask(null)}
              aria-label="Fechar gaveta"
              className="rounded-full p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="size-4" />
            </button>
          </div>
        </div>

        {/* Drawer Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
          {/* Title and Project Context */}
          <div>
            <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1.5">
              <FolderKanban className="size-3.5 text-accent" />
              <span className="font-semibold text-foreground">
                {project?.name || "Sem Projeto"}
              </span>
              {client && <span>• {client.company}</span>}
            </div>

            {editingTitle ? (
              <input
                autoFocus
                type="text"
                value={task.title}
                onChange={(e) => updateTask(task.id, { title: e.target.value })}
                onBlur={() => setEditingTitle(false)}
                onKeyDown={(e) => e.key === "Enter" && setEditingTitle(false)}
                className="w-full text-xl font-bold tracking-tight bg-secondary px-2.5 py-1 rounded-lg border border-border focus:outline-none"
              />
            ) : (
              <h2
                onClick={() => setEditingTitle(true)}
                className="text-xl font-bold tracking-tight text-foreground hover:bg-surface-muted/50 p-1 -ml-1 rounded cursor-pointer"
                title="Clique para editar o título"
              >
                {task.title}
              </h2>
            )}
          </div>

          {/* Properties Grid */}
          <div className="grid grid-cols-2 gap-3 rounded-2xl border border-border bg-surface-muted/40 p-4 text-xs">
            {/* Status Selector */}
            <div>
              <label className="text-[11px] font-medium text-muted-foreground block mb-1">
                Status
              </label>
              <select
                value={task.status}
                onChange={(e) => updateTask(task.id, { status: e.target.value as TaskStatus })}
                className="w-full rounded-xl border border-border bg-card px-2.5 py-1.5 font-medium text-foreground focus:outline-none"
              >
                {statuses.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Priority Selector */}
            <div>
              <label className="text-[11px] font-medium text-muted-foreground block mb-1">
                Prioridade
              </label>
              <select
                value={task.priority}
                onChange={(e) => updateTask(task.id, { priority: e.target.value as Priority })}
                className="w-full rounded-xl border border-border bg-card px-2.5 py-1.5 font-medium text-foreground focus:outline-none"
              >
                {priorities.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Due Date */}
            <div>
              <label className="text-[11px] font-medium text-muted-foreground block mb-1">
                Data de Entrega
              </label>
              <div className="flex items-center gap-1.5 rounded-xl border border-border bg-card px-2.5 py-1.5 text-foreground">
                <Calendar className="size-3.5 text-muted-foreground" />
                <input
                  type="date"
                  value={task.dueDate}
                  onChange={(e) => updateTask(task.id, { dueDate: e.target.value })}
                  className="w-full bg-transparent focus:outline-none"
                />
              </div>
            </div>

            {/* Assignee */}
            <div>
              <label className="text-[11px] font-medium text-muted-foreground block mb-1">
                Responsável
              </label>
              <div className="flex items-center gap-2 rounded-xl border border-border bg-card px-2.5 py-1.5">
                <span className="flex size-5 items-center justify-center rounded-full bg-accent-soft text-[10px] font-bold text-accent">
                  RS
                </span>
                <span className="truncate font-medium">{task.assignee || "Rayan Santos"}</span>
              </div>
            </div>
          </div>

          {/* Description */}
          <div>
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5">
              Descrição
            </label>
            <textarea
              rows={3}
              value={task.description || ""}
              onChange={(e) => updateTask(task.id, { description: e.target.value })}
              placeholder="Adicione detalhes, especificações técnicas, notas…"
              aria-label="Descrição da tarefa"
              className="w-full rounded-2xl border border-border bg-card p-3 text-xs leading-relaxed text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>

          {/* Checklist */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Checklist ({task.checklist.filter((c) => c.done).length}/{task.checklist.length})
              </label>
            </div>

            <div className="space-y-1.5">
              {task.checklist.map((item) => (
                <div
                  key={item.id}
                  onClick={() => toggleChecklist(task.id, item.id)}
                  className="flex items-center gap-2.5 rounded-xl border border-border/80 bg-card p-2.5 text-xs transition-colors hover:bg-secondary cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={item.done}
                    onChange={() => {}}
                    aria-label={`Item do checklist: ${item.label}`}
                    className="size-4 rounded accent-accent cursor-pointer"
                  />
                  <span
                    className={`flex-1 transition-all ${
                      item.done
                        ? "text-muted-foreground line-through"
                        : "text-foreground font-medium"
                    }`}
                  >
                    {item.label}
                  </span>
                </div>
              ))}

              <form onSubmit={handleAddChecklist} className="flex gap-2 pt-1">
                <input
                  type="text"
                  value={newChecklistText}
                  onChange={(e) => setNewChecklistText(e.target.value)}
                  placeholder="Adicionar item…"
                  aria-label="Texto do novo item do checklist"
                  className="flex-1 rounded-xl border border-border bg-card px-3 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
                <Button
                  type="submit"
                  size="sm"
                  variant="outline"
                  className="h-8 rounded-xl text-xs"
                >
                  <Plus className="size-3.5 mr-1" /> Adicionar
                </Button>
              </form>
            </div>
          </div>

          {/* Comments */}
          <div>
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-2">
              Comentários ({task.comments.length})
            </label>

            <div className="space-y-2.5 mb-3">
              {task.comments.length === 0 ? (
                <p className="text-xs text-muted-foreground italic">Nenhum comentário ainda.</p>
              ) : (
                task.comments.map((cm) => (
                  <div
                    key={cm.id}
                    className="rounded-2xl border border-border bg-surface-muted/40 p-3 text-xs"
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-semibold text-foreground">{cm.author}</span>
                      <span className="text-[10px] text-muted-foreground">
                        {timeAgo(cm.createdAt)}
                      </span>
                    </div>
                    <p className="text-muted-foreground leading-relaxed">{cm.body}</p>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={handleAddComment} className="flex gap-2">
              <input
                type="text"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Escreva um comentário…"
                aria-label="Escrever um comentário na tarefa"
                className="flex-1 rounded-xl border border-border bg-card px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
              <Button
                type="submit"
                size="sm"
                aria-label="Enviar comentário"
                className="rounded-xl h-8 px-3 bg-ink text-ink-foreground"
              >
                <Send className="size-3" />
              </Button>
            </form>
          </div>
        </div>

        {/* Drawer Footer Actions */}
        <div className="flex items-center justify-between border-t border-border bg-surface-muted/50 px-6 py-4">
          <button
            onClick={() => {
              deleteTask(task.id);
              openTask(null);
            }}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-danger hover:underline"
          >
            <Trash2 className="size-3.5" /> Excluir Tarefa
          </button>

          <Button
            size="sm"
            variant="outline"
            onClick={() => openTask(null)}
            className="rounded-xl text-xs"
          >
            Fechar
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
