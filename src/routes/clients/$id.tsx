import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowLeft,
  Mail,
  Phone,
  FolderKanban,
  Wallet,
  Plus,
  ArrowUpRight,
  Clock,
  Trash2,
} from "lucide-react";
import { useStore, projectProgress } from "@/lib/store";
import { useUI } from "@/components/ui-context";
import { brl, shortDate, timeAgo } from "@/lib/format";
import { Pill, projectStatusMeta, EmptyState } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { FinancialValue } from "@/components/financial-value";

export const Route = createFileRoute("/clients/$id")({
  component: ClientDetailPage,
});

function ClientDetailPage() {
  const { id } = Route.useParams();
  const { data, markTransactionPaid, deleteClient } = useStore();
  const { openCreate } = useUI();
  const navigate = useNavigate();

  const client = data.clients.find((c) => c.id === id);
  const clientProjects = data.projects.filter((p) => p.clientId === id);
  const clientTransactions = data.transactions.filter((tx) => tx.clientId === id);
  if (!client) {
    return (
      <div className="surface-card p-12 text-center">
        <EmptyState
          title="Cliente não encontrado"
          description="O cliente solicitado não existe ou foi removido."
          action={
            <Link to="/clients">
              <Button size="sm" className="rounded-full bg-ink text-xs text-ink-foreground">
                Voltar para clientes
              </Button>
            </Link>
          }
        />
      </div>
    );
  }

  const clientName = String(client.name || "Sem nome");
  const companyName = String(client.company || "Sem empresa");
  const email = String(client.email || "");
  const phone = String(client.phone || "");

  const totalPaid = clientTransactions
    .filter((tx) => tx.type === "income" && tx.status === "paid")
    .reduce((s, tx) => s + tx.amount, 0);

  const totalOutstanding = clientTransactions
    .filter((tx) => tx.type === "income" && tx.status !== "paid")
    .reduce((s, tx) => s + tx.amount, 0);

  const handleDelete = () => {
    if (confirm(`Tem certeza de que deseja excluir o cliente "${companyName}"?`)) {
      deleteClient(client.id);
      navigate({ to: "/clients" });
    }
  };

  return (
    <div className="space-y-6 pb-12 animate-in fade-in-50 duration-300">
      {/* Back button */}
      <div>
        <Link
          to="/clients"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="size-3.5" /> Voltar para Clientes
        </Link>
      </div>

      {/* Client Header Card */}
      <div className="surface-card p-6 md:p-8 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-ink text-lg font-bold text-ink-foreground">
              {clientName.slice(0, 2).toUpperCase()}
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                {clientName}
              </h1>
              <p className="text-sm font-semibold text-muted-foreground">{companyName}</p>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
                {email ? (
                  <a
                    href={`mailto:${email}`}
                    className="flex min-w-0 items-center gap-1.5 hover:text-accent"
                  >
                    <Mail className="size-3.5 shrink-0" /> <span className="truncate">{email}</span>
                  </a>
                ) : null}
                {phone ? (
                  <a href={`tel:${phone}`} className="flex items-center gap-1.5 hover:text-accent">
                    <Phone className="size-3.5 shrink-0" /> {phone}
                  </a>
                ) : null}
                {!email && !phone ? <span>Sem dados de contato</span> : null}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Button
              size="sm"
              variant="outline"
              onClick={handleDelete}
              className="rounded-full text-xs font-semibold text-danger hover:bg-danger-soft hover:text-danger"
            >
              <Trash2 className="size-3.5 mr-1" /> Excluir Cliente
            </Button>
            <Button
              size="sm"
              onClick={() => openCreate("project")}
              className="rounded-full bg-ink px-4 text-xs font-semibold text-ink-foreground shadow-sm hover:opacity-90"
            >
              <Plus className="size-3.5 mr-1" /> Novo Projeto
            </Button>
          </div>
        </div>

        {/* Client High-Level Metrics */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-border pt-6">
          <div>
            <p className="metadata">Faturamento Total Recebido</p>
            <p className="numeric mt-1 text-2xl font-bold text-foreground"><FinancialValue value={brl(totalPaid)} /></p>
            <p className="text-[10px] text-muted-foreground mt-0.5">Recebido até o momento</p>
          </div>

          <div>
            <p className="metadata">Saldo a Receber</p>
            <p
              className={`numeric mt-1 text-2xl font-bold ${
                totalOutstanding > 0 ? "text-warning" : "text-muted-foreground"
              }`}
            >
              <FinancialValue value={brl(totalOutstanding)} />
            </p>
            <p className="text-[10px] text-muted-foreground mt-0.5">
              Faturas pendentes ou a vencer
            </p>
          </div>

          <div>
            <p className="metadata">Projetos do Cliente</p>
            <p className="numeric mt-1 text-2xl font-bold text-foreground">
              {clientProjects.length}
            </p>
            <p className="text-[10px] text-muted-foreground mt-0.5">
              {clientProjects.filter((p) => p.status !== "completed").length} em andamento
            </p>
          </div>
        </div>
      </div>

      {/* Projects Section */}
      <div className="surface-card p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-semibold tracking-tight">Entregas Ativas</h2>
            <p className="metadata">Projetos em andamento para {companyName}</p>
          </div>
          <Button
            size="sm"
            onClick={() => openCreate("project")}
            variant="outline"
            className="rounded-xl text-xs font-semibold"
          >
            <Plus className="size-3 mr-1" /> Novo Projeto
          </Button>
        </div>

        {clientProjects.length === 0 ? (
          <p className="text-xs text-muted-foreground italic py-4">
            Nenhum projeto cadastrado para este cliente ainda.
          </p>
        ) : (
          <div className="space-y-3">
            {clientProjects.map((proj) => {
                const progress = projectProgress(data.tasks, proj.id, proj.status);
              const meta = projectStatusMeta[proj.status];

              return (
                <div
                  key={proj.id}
                  onClick={() => navigate({ to: "/projects/$id", params: { id: proj.id } })}
                  className="group flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4 hover:border-border-strong hover:shadow-soft transition-all cursor-pointer"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <h4 className="font-semibold text-sm text-foreground group-hover:text-accent transition-colors truncate">
                        {proj.name}
                      </h4>
                      <Pill tone={meta.tone} dot className="text-[10px]">
                        {meta.label}
                      </Pill>
                    </div>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      {proj.type} • Entrega {shortDate(proj.dueDate)}
                    </p>
                  </div>

                  <div className="flex w-full items-center justify-between gap-4 sm:w-auto sm:justify-end sm:gap-6">
                    <div className="w-28 shrink-0">
                      <div className="flex justify-between text-[10px] text-muted-foreground mb-1">
                        <span>Progresso</span>
                        <span className="font-semibold text-foreground">{progress}%</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                        <div
                          className="h-full rounded-full bg-accent"
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                    </div>

                    <div className="text-right min-w-[70px]">
                      <span className="numeric text-xs font-bold text-foreground block">
                        <FinancialValue value={brl(proj.budget)} />
                      </span>
                    </div>

                    <ArrowUpRight className="size-4 text-muted-foreground group-hover:text-accent" />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Financial Ledger Section */}
      <div className="surface-card p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-semibold tracking-tight">Faturas & Transações</h2>
            <p className="metadata">Histórico financeiro e contas a receber</p>
          </div>
          <Button
            size="sm"
            onClick={() => openCreate("transaction")}
            className="rounded-full bg-ink text-xs font-semibold text-ink-foreground"
          >
            <Plus className="size-3 mr-1" /> Nova Transação
          </Button>
        </div>

        {clientTransactions.length === 0 ? (
          <p className="text-xs text-muted-foreground italic py-4">
            Nenhum registro financeiro encontrado.
          </p>
        ) : (
          <div className="divide-y divide-border">
            {clientTransactions.map((tx) => (
              <div
                key={tx.id}
                className="flex flex-col gap-2 py-3 text-xs sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="font-semibold text-foreground">{tx.description}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {tx.category} • Data: {tx.date}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 sm:justify-end">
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
                      : tx.status === "overdue"
                        ? "Atrasado"
                        : "Pendente"}
                  </span>

                  {tx.status !== "paid" && (
                    <button
                      onClick={() => markTransactionPaid(tx.id)}
                      className="rounded-lg border border-border bg-secondary px-2.5 py-1 text-[10px] font-semibold hover:bg-card"
                    >
                      Marcar como Pago
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
