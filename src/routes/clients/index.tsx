import { useState, useMemo } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  Users,
  Plus,
  Search,
  FolderKanban,
  Wallet,
  ArrowRight,
  Mail,
  Phone,
  Clock,
} from "lucide-react";
import { useStore } from "@/lib/store";
import { useUI } from "@/components/ui-context";
import { brl, timeAgo } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/kit";

export const Route = createFileRoute("/clients/")({
  component: ClientsPage,
});

function ClientsPage() {
  const { data } = useStore();
  const { openCreate } = useUI();
  const navigate = useNavigate();

  const [searchQuery, setSearchQuery] = useState("");

  const filteredClients = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return data.clients;

    return data.clients.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.company.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.phone.includes(q),
    );
  }, [data.clients, searchQuery]);

  return (
    <div className="space-y-6 pb-12 animate-in fade-in-50 duration-300">
      {/* Top Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Portfólio • Relacionamento
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Clientes
          </h1>
          <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
            Diretório consolidado de clientes com projetos ativos, faturamento total e canais
            diretos.
          </p>
        </div>

        <Button
          onClick={() => openCreate("client")}
          className="rounded-full bg-ink px-4 text-xs font-semibold text-ink-foreground shadow-sm hover:opacity-90"
        >
          <Plus className="size-3.5 mr-1.5 stroke-[2.5]" />
          Novo Cliente
        </Button>
      </div>

      {/* Search Input */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Filtrar por nome, empresa ou e-mail…"
          aria-label="Filtrar clientes por nome, empresa ou e-mail"
          className="h-9 w-full rounded-full border border-border bg-card pl-9 pr-4 text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      </div>

      {/* Clients Grid */}
      {filteredClients.length === 0 ? (
        <div className="surface-card p-12 text-center">
          <EmptyState
            title="Nenhum cliente encontrado"
            description="Tente ajustar os termos de busca ou cadastre um novo cliente para vincular projetos e faturas."
            action={
              <Button
                size="sm"
                onClick={() => openCreate("client")}
                className="rounded-full bg-ink px-4 text-xs font-semibold text-ink-foreground"
              >
                <Plus className="size-3.5 mr-1.5" /> Novo Cliente
              </Button>
            }
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredClients.map((client) => {
            const clientProjects = data.projects.filter((p) => p.clientId === client.id);
            const activeProjects = clientProjects.filter((p) => p.status !== "completed");
            const clientTransactions = data.transactions.filter((tx) => tx.clientId === client.id);
            const totalBilled = clientTransactions
              .filter((tx) => tx.type === "income" && tx.status === "paid")
              .reduce((s, tx) => s + tx.amount, 0);
            const outstanding = clientTransactions
              .filter((tx) => tx.type === "income" && tx.status !== "paid")
              .reduce((s, tx) => s + tx.amount, 0);

            return (
              <div
                key={client.id}
                onClick={() => navigate({ to: "/clients/$id", params: { id: client.id } })}
                className="group surface-card card-hover p-5 flex flex-col justify-between cursor-pointer space-y-4"
              >
                <div>
                  {/* Header: Avatar, Name, Company */}
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className="flex size-11 items-center justify-center rounded-2xl bg-ink font-bold text-ink-foreground text-xs">
                        {client.name.slice(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <h3 className="font-bold text-foreground text-sm group-hover:text-accent transition-colors">
                          {client.name}
                        </h3>
                        <p className="text-xs text-muted-foreground">{client.company}</p>
                      </div>
                    </div>

                    <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-[10px] font-semibold text-accent">
                      {activeProjects.length} {activeProjects.length === 1 ? "ativo" : "ativos"}
                    </span>
                  </div>

                  {/* Financial Summary */}
                  <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl bg-surface-muted/60 p-3 text-xs">
                    <div>
                      <span className="metadata block">Faturamento Total</span>
                      <span className="numeric font-bold text-foreground text-sm">
                        {brl(totalBilled)}
                      </span>
                    </div>
                    <div>
                      <span className="metadata block">A Receber</span>
                      <span
                        className={`numeric font-bold text-sm ${
                          outstanding > 0 ? "text-warning" : "text-muted-foreground"
                        }`}
                      >
                        {brl(outstanding)}
                      </span>
                    </div>
                  </div>

                  {/* Direct Contact info */}
                  <div className="mt-3 space-y-1 text-xs text-muted-foreground">
                    <div className="flex items-center gap-2 truncate">
                      <Mail className="size-3 text-muted-foreground shrink-0" />
                      <span className="truncate">{client.email}</span>
                    </div>
                    <div className="flex items-center gap-2 truncate">
                      <Phone className="size-3 text-muted-foreground shrink-0" />
                      <span>{client.phone}</span>
                    </div>
                  </div>
                </div>

                {/* Card Footer */}
                <div className="flex items-center justify-between border-t border-border pt-3 text-[11px] text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <Clock className="size-3" /> Atividade recente
                  </span>
                  <span className="flex items-center gap-1 font-semibold text-accent group-hover:underline">
                    Ver Perfil <ArrowRight className="size-3" />
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
