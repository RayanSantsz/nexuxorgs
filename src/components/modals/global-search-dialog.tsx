import { useState, useMemo, useEffect } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  FolderKanban,
  ListChecks,
  Users,
  Wallet,
  Globe,
  Search,
  ArrowRight,
  X,
  Command,
} from "lucide-react";
import { useUI } from "../ui-context";
import { useStore } from "@/lib/store";
import { brl } from "@/lib/format";
import { FinancialValue } from "@/components/financial-value";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

export function GlobalSearchDialog() {
  const { searchOpen, setSearchOpen, openTask } = useUI();
  const { data } = useStore();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (!searchOpen) {
      setQuery("");
    }
  }, [searchOpen]);

  const clientMap = useMemo(() => {
    return new Map(data.clients.map((c) => [c.id, c]));
  }, [data.clients]);

  const projectMap = useMemo(() => {
    return new Map(data.projects.map((p) => [p.id, p]));
  }, [data.projects]);

  const results = useMemo(() => {
    if (!searchOpen) {
      return { projects: [], tasks: [], clients: [], transactions: [], showcase: [], total: 0 };
    }

    const q = query.trim().toLowerCase();
    const showcaseList = data.showcase || [];

    if (!q) {
      return {
        projects: data.projects.slice(0, 3),
        tasks: data.tasks.slice(0, 4),
        clients: data.clients.slice(0, 3),
        transactions: data.transactions.slice(0, 3),
        showcase: showcaseList.slice(0, 3),
        total: 16,
      };
    }

    const projects = data.projects.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.type.toLowerCase().includes(q) ||
        (clientMap.get(p.clientId || "")?.company.toLowerCase() || "").includes(q),
    );

    const tasks = data.tasks.filter((t) => {
      const proj = projectMap.get(t.projectId);
      return t.title.toLowerCase().includes(q) || (proj?.name.toLowerCase() || "").includes(q);
    });

    const clients = data.clients.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.company.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q),
    );

    const transactions = data.transactions.filter(
      (tx) => tx.description.toLowerCase().includes(q) || tx.category.toLowerCase().includes(q),
    );

    const showcase = showcaseList.filter(
      (sh) =>
        sh.name.toLowerCase().includes(q) ||
        sh.category.toLowerCase().includes(q) ||
        sh.technologies.some((t) => t.toLowerCase().includes(q)),
    );

    return {
      projects,
      tasks,
      clients,
      transactions,
      showcase,
      total:
        projects.length + tasks.length + clients.length + transactions.length + showcase.length,
    };
  }, [searchOpen, query, data, clientMap, projectMap]);

  const handleSelect = (
    type: "project" | "task" | "client" | "transaction" | "showcase",
    id: string,
  ) => {
    setSearchOpen(false);
    if (type === "project") {
      navigate({ to: "/projects/$id", params: { id } });
    } else if (type === "task") {
      openTask(id);
    } else if (type === "client") {
      navigate({ to: "/clients/$id", params: { id } });
    } else if (type === "transaction") {
      navigate({ to: "/finance" });
    } else if (type === "showcase") {
      navigate({ to: "/portfolio" });
    }
  };

  return (
    <Dialog open={searchOpen} onOpenChange={setSearchOpen}>
      <DialogContent
        aria-describedby={undefined}
        className="max-w-2xl gap-0 p-0 overflow-hidden rounded-3xl border border-border bg-card shadow-lift"
      >
        <DialogTitle className="sr-only">Busca Global</DialogTitle>
        {/* Search Input Bar */}
        <div className="flex items-center border-b border-border px-4 py-3.5">
          <Search className="size-4 shrink-0 text-muted-foreground mr-3" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar projetos, tarefas, clientes, transações…"
            aria-label="Buscar em todo o sistema"
            className="w-full bg-transparent text-sm font-medium text-foreground placeholder:text-muted-foreground focus-visible:outline-none"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Limpar termo de busca"
              className="rounded-full p-1 text-muted-foreground hover:bg-secondary hover:text-foreground mr-1"
            >
              <X className="size-3.5" />
            </button>
          ) : null}
          <kbd className="hidden select-none rounded border border-border bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground sm:inline-block">
            ESC
          </kbd>
        </div>

        {/* Results Body */}
        <div className="max-h-[60vh] overflow-y-auto p-3 space-y-4">
          {results.total === 0 ? (
            <div className="py-12 text-center text-sm text-muted-foreground">
              Nenhum resultado encontrado para &ldquo;
              <span className="font-semibold text-foreground">{query}</span>&rdquo;
            </div>
          ) : (
            <>
              {/* Projects */}
              {results.projects.length > 0 && (
                <div>
                  <p className="px-2 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1 flex items-center gap-1.5">
                    <FolderKanban className="size-3" /> Projetos
                  </p>
                  <div className="space-y-0.5">
                    {results.projects.map((p) => {
                      const client = clientMap.get(p.clientId || "");
                      return (
                        <button
                          key={p.id}
                          onClick={() => handleSelect("project", p.id)}
                          className="group flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs transition-colors hover:bg-secondary"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="font-medium text-foreground group-hover:text-accent">
                              {p.name}
                            </p>
                            <p className="text-[11px] text-muted-foreground">
                              {client?.company} • {p.type} • Prazo: {p.dueDate}
                            </p>
                          </div>
                          <span className="shrink-0 text-muted-foreground group-hover:text-accent flex items-center text-[11px]">
                            <FinancialValue value={brl(p.budget)} />
                            <ArrowRight className="ml-1.5 size-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Tasks */}
              {results.tasks.length > 0 && (
                <div>
                  <p className="px-2 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1 flex items-center gap-1.5">
                    <ListChecks className="size-3" /> Tarefas
                  </p>
                  <div className="space-y-0.5">
                    {results.tasks.map((t) => {
                      const proj = projectMap.get(t.projectId);
                      return (
                        <button
                          key={t.id}
                          onClick={() => handleSelect("task", t.id)}
                          className="group flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs transition-colors hover:bg-secondary"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="font-medium text-foreground group-hover:text-accent">
                              {t.title}
                            </p>
                            <p className="text-[11px] text-muted-foreground">
                              {proj?.name} • Prioridade: {t.priority} • Prazo: {t.dueDate}
                            </p>
                          </div>
                          <span className="shrink-0 text-[11px] rounded-full bg-surface-muted px-2 py-0.5 text-muted-foreground group-hover:bg-accent group-hover:text-accent-foreground transition-colors">
                            {t.status.replace("_", " ")}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Clients */}
              {results.clients.length > 0 && (
                <div>
                  <p className="px-2 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1 flex items-center gap-1.5">
                    <Users className="size-3" /> Clientes
                  </p>
                  <div className="space-y-0.5">
                    {results.clients.map((c) => (
                      <button
                        key={c.id}
                        onClick={() => handleSelect("client", c.id)}
                        className="group flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs transition-colors hover:bg-secondary"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="font-medium text-foreground group-hover:text-accent">
                            {c.name}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            {c.company} • {c.email}
                          </p>
                        </div>
                        <ArrowRight className="size-3 text-muted-foreground group-hover:text-accent opacity-0 group-hover:opacity-100 transition-opacity" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Transactions */}
              {results.transactions.length > 0 && (
                <div>
                  <p className="px-2 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1 flex items-center gap-1.5">
                    <Wallet className="size-3" /> Transações
                  </p>
                  <div className="space-y-0.5">
                    {results.transactions.map((tx) => (
                      <button
                        key={tx.id}
                        onClick={() => handleSelect("transaction", tx.id)}
                        className="group flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs transition-colors hover:bg-secondary"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="font-medium text-foreground group-hover:text-accent">
                            {tx.description}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            {tx.category} • {tx.date} • {tx.status}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 font-semibold text-[11px] ${
                            tx.type === "income" ? "text-success" : "text-muted-foreground"
                          }`}
                        >
                          {tx.type === "income" ? "+" : "-"}
                          <FinancialValue value={brl(tx.amount)} />
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* SECTION: Portfólio / Projetos Desenvolvidos */}
              {results.showcase.length > 0 && (
                <div>
                  <div className="flex items-center gap-2 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    <Globe className="size-3 text-purple-500" />
                    <span>Portfólio de Projetos ({results.showcase.length})</span>
                  </div>
                  <div className="mt-1 space-y-1">
                    {results.showcase.map((sh) => (
                      <button
                        key={sh.id}
                        onClick={() => handleSelect("showcase", sh.id)}
                        className="group flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs transition-colors hover:bg-secondary"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="font-medium text-foreground group-hover:text-accent">
                            {sh.name}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            {sh.category} • {sh.technologies.slice(0, 3).join(", ")}
                          </p>
                        </div>
                        <span className="shrink-0 font-bold numeric text-xs text-foreground">
                          <FinancialValue value={brl(sh.price)} />
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer shortcuts */}
        <div className="flex items-center justify-between border-t border-border bg-surface-muted/50 px-4 py-2 text-[11px] text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <Command className="size-3" /> Pressione Esc para fechar
          </span>
          <span>Clique em um item para acessar diretamente</span>
        </div>
      </DialogContent>
    </Dialog>
  );
}
