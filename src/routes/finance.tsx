import { useState, useMemo } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  Wallet,
  Plus,
  Search,
  ArrowUpRight,
  ArrowDownRight,
  Receipt,
  CheckCircle2,
  Clock,
  AlertCircle,
  Filter,
  Download,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { useStore, useMetrics } from "@/lib/store";
import { useUI } from "@/components/ui-context";
import { brl, shortDate } from "@/lib/format";
import { Pill, txStatusMeta, EmptyState } from "@/components/kit";
import type { TxType, TxStatus } from "@/lib/types";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/finance")({
  component: FinancePage,
});

type FilterType = "all" | "income" | "expense" | "pending" | "overdue";

function FinancePage() {
  const { data, markTransactionPaid, deleteTransaction } = useStore();
  const { revenue, expenses, profit, outstanding, overdueInvoices, revenueChangePercent } =
    useMetrics();
  const { openCreate } = useUI();

  const [filterType, setFilterType] = useState<FilterType>("all");
  const [searchQuery, setSearchQuery] = useState("");

  const clientMap = useMemo(() => {
    return new Map(data.clients.map((c) => [c.id, c]));
  }, [data.clients]);

  const projectMap = useMemo(() => {
    return new Map(data.projects.map((p) => [p.id, p]));
  }, [data.projects]);

  // Contas a receber (Outstanding invoices)
  const outstandingInvoices = useMemo(() => {
    return data.transactions.filter((tx) => tx.type === "income" && tx.status !== "paid");
  }, [data.transactions]);

  // Filtered ledger transactions
  const filteredTransactions = useMemo(() => {
    return data.transactions.filter((tx) => {
      const q = searchQuery.toLowerCase().trim();
      const client = tx.clientId ? clientMap.get(tx.clientId) : null;
      const matchesSearch =
        !q ||
        tx.description.toLowerCase().includes(q) ||
        tx.category.toLowerCase().includes(q) ||
        (client?.company.toLowerCase() || "").includes(q);

      let matchesType = true;
      if (filterType === "income") matchesType = tx.type === "income";
      else if (filterType === "expense") matchesType = tx.type === "expense";
      else if (filterType === "pending") matchesType = tx.status === "pending";
      else if (filterType === "overdue") matchesType = tx.status === "overdue";

      return matchesSearch && matchesType;
    });
  }, [data.transactions, filterType, searchQuery, clientMap]);

  const handleExportCsv = () => {
    if (data.transactions.length === 0) {
      toast.info("Nenhuma transação disponível para exportação.");
      return;
    }

    const headers = [
      "ID",
      "Data",
      "Descrição",
      "Categoria",
      "Tipo",
      "Valor (BRL)",
      "Status",
      "Cliente",
      "Projeto",
    ];

    const rows = filteredTransactions.map((t) => {
      const client = t.clientId ? clientMap.get(t.clientId) : null;
      const project = t.projectId ? projectMap.get(t.projectId) : null;
      return [
        t.id,
        t.date,
        `"${t.description.replace(/"/g, '""')}"`,
        `"${t.category.replace(/"/g, '""')}"`,
        t.type === "income" ? "Receita" : "Despesa",
        t.amount.toFixed(2),
        t.status,
        `"${(client?.company || "").replace(/"/g, '""')}"`,
        `"${(project?.name || "").replace(/"/g, '""')}"`,
      ].join(",");
    });

    const csvContent = "\uFEFF" + [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `nexus_financeiro_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success("Relatório financeiro exportado com sucesso (CSV)!");
  };

  const handleDeleteTx = (id: string, desc: string) => {
    if (window.confirm(`Deseja realmente remover o lançamento "${desc}"?`)) {
      deleteTransaction(id);
      toast.success("Lançamento removido do livro-caixa.");
    }
  };

  return (
    <div className="space-y-6 pb-12 animate-in fade-in-50 duration-300">
      {/* Top Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Saúde Financeira • Fluxo de Caixa
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Financeiro
          </h1>
          <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
            Livro-caixa, contas a receber, despesas operacionais e lucro líquido.
          </p>
        </div>

        <Button
          onClick={() => openCreate("transaction")}
          className="rounded-full bg-ink px-4 text-xs font-semibold text-ink-foreground shadow-sm hover:opacity-90"
        >
          <Plus className="size-3.5 mr-1.5 stroke-[2.5]" />
          Nova Transação
        </Button>
      </div>

      {/* TOP: Asymmetric Visual Composition */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Large Revenue Card (6 cols) */}
        <div className="surface-card p-6 lg:col-span-6 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Receita Total
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-success-soft px-2.5 py-0.5 text-xs font-semibold text-success">
              <ArrowUpRight className="size-3.5" /> {revenueChangePercent}% vs mês anterior
            </span>
          </div>

          <div className="my-4">
            <p className="numeric text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
              {brl(revenue)}
            </p>
            <p className="metadata mt-1">Recebimentos liquidados de contratos com clientes</p>
          </div>

          <div className="border-t border-border pt-3 flex items-center justify-between text-xs">
            <span className="text-muted-foreground">Margem operacional</span>
            <span className="font-bold text-foreground">
              {revenue > 0 ? Math.round((profit / revenue) * 100) : 0}% de lucro líquido
            </span>
          </div>
        </div>

        {/* Expenses & Profit Cards (3 cols each) */}
        <div className="space-y-4 lg:col-span-3">
          <div className="surface-card p-5">
            <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block">
              Despesas
            </span>
            <p className="numeric mt-2 text-2xl font-bold text-foreground">{brl(expenses)}</p>
            <p className="text-[10px] text-muted-foreground mt-1">Infraestrutura e ferramentas</p>
          </div>

          <div className="surface-card p-5">
            <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block">
              Lucro Líquido
            </span>
            <p className="numeric mt-2 text-2xl font-bold text-success">{brl(profit)}</p>
            <p className="text-[10px] text-success/80 mt-1">Após todas as despesas</p>
          </div>
        </div>

        {/* Outstanding Card (3 cols) */}
        <div className="surface-card p-5 lg:col-span-3 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                A Receber
              </span>
              {overdueInvoices.length > 0 && (
                <span className="rounded-full bg-danger-soft px-2 py-0.5 text-[10px] font-bold text-danger">
                  {overdueInvoices.length} em atraso
                </span>
              )}
            </div>

            <p className="numeric mt-3 text-3xl font-bold text-foreground">{brl(outstanding)}</p>
            <p className="metadata mt-1">Contas a receber pendentes</p>
          </div>

          <div className="mt-4 rounded-xl bg-surface-muted p-2.5 text-[11px] text-muted-foreground">
            <span className="font-semibold text-foreground">
              {outstandingInvoices.length}{" "}
              {outstandingInvoices.length === 1 ? "fatura prevista" : "faturas previstas"}
            </span>{" "}
            para liquidação este mês
          </div>
        </div>
      </div>

      {/* SECTION 2: CONTAS A RECEBER (Outstanding) */}
      <div className="surface-card p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-semibold tracking-tight">Contas a Receber</h2>
            <p className="metadata">Faturas a vencer e recebimentos previstos</p>
          </div>
          <span className="text-xs font-semibold text-muted-foreground">
            Total pendente: <span className="text-foreground">{brl(outstanding)}</span>
          </span>
        </div>

        {outstandingInvoices.length === 0 ? (
          <div className="py-8 text-center text-xs text-muted-foreground border border-dashed border-border rounded-2xl">
            <CheckCircle2 className="size-6 text-success mx-auto mb-2" />
            <p className="font-semibold text-foreground">Nenhuma fatura em aberto</p>
            <p className="text-[11px] mt-0.5">
              Todas as cobranças e faturas de clientes estão liquidadas.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {outstandingInvoices.map((inv) => {
              const client = inv.clientId ? clientMap.get(inv.clientId) : null;
              const project = inv.projectId ? projectMap.get(inv.projectId) : null;
              const isOverdue = inv.status === "overdue";

              return (
                <div
                  key={inv.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="text-xs font-bold text-foreground">{inv.description}</p>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          isOverdue ? "bg-danger-soft text-danger" : "bg-warning-soft text-warning"
                        }`}
                      >
                        {isOverdue ? "Atrasado" : "A vencer"}
                      </span>
                    </div>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      {client?.company} • {project?.name} • Vencimento{" "}
                      {shortDate(inv.dueDate || inv.date)}
                    </p>
                  </div>

                  <div className="flex items-center gap-4 shrink-0 sm:justify-end">
                    <span className="numeric text-sm font-bold text-foreground">
                      {brl(inv.amount)}
                    </span>
                    <button
                      onClick={() => markTransactionPaid(inv.id)}
                      className="rounded-full bg-secondary hover:bg-success hover:text-white px-3 py-1.5 text-xs font-semibold text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      Marcar como Pago
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* SECTION 3: TRANSACTIONS LEDGER TABLE */}
      <div className="surface-card p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold tracking-tight">Livro-Caixa de Transações</h2>
            <p className="metadata">Registro contábil de todas as receitas e despesas</p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Search */}
            <div className="relative w-full sm:w-56">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar lançamentos…"
                aria-label="Buscar lançamentos no livro-caixa por descrição, categoria ou cliente"
                className="h-8 w-full rounded-full border border-border bg-card pl-9 pr-3 text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>

            {/* Type filters */}
            <div className="flex items-center gap-1 overflow-x-auto rounded-2xl bg-surface-muted p-1">
              {(
                [
                  { id: "all", label: "Todas" },
                  { id: "income", label: "Receitas" },
                  { id: "expense", label: "Despesas" },
                  { id: "pending", label: "Pendentes" },
                  { id: "overdue", label: "Atrasadas" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setFilterType(tab.id)}
                  className={`rounded-xl px-3 py-1 text-xs font-medium transition-all ${
                    filterType === tab.id
                      ? "bg-card text-foreground shadow-sm font-semibold"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Export button */}
            <Button
              size="sm"
              variant="outline"
              onClick={handleExportCsv}
              className="h-8 rounded-xl border-border text-xs font-semibold hover:bg-secondary gap-1.5"
              title="Exportar transações em arquivo CSV"
            >
              <Download className="size-3.5" />
              <span className="hidden sm:inline">Exportar CSV</span>
            </Button>
          </div>
        </div>

        {/* Ledger Table */}
        {filteredTransactions.length === 0 ? (
          <EmptyState
            title="Nenhum lançamento encontrado"
            description="Nenhuma transação financeira corresponde ao filtro ou termo buscado."
            action={
              <Button
                size="sm"
                onClick={() => openCreate("transaction")}
                className="rounded-full bg-ink px-4 text-xs font-semibold text-ink-foreground"
              >
                <Plus className="size-3.5 mr-1" /> Nova Transação
              </Button>
            }
          />
        ) : (
          <div className="divide-y divide-border">
            {filteredTransactions.map((tx) => {
              const client = tx.clientId ? clientMap.get(tx.clientId) : null;
              const meta = txStatusMeta[tx.status];

              return (
                <div
                  key={tx.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4 py-3.5 text-xs hover:bg-secondary/40 px-2 rounded-xl transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-semibold text-foreground truncate">{tx.description}</p>
                      <span className="rounded-md border border-border bg-surface-muted px-1.5 py-0.2 text-[10px] text-muted-foreground">
                        {tx.category}
                      </span>
                    </div>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      {client ? client.company : "Operação Geral"} • {shortDate(tx.date)}
                    </p>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 sm:gap-4 shrink-0 w-full sm:w-auto">
                    <span
                      className={`font-bold numeric text-sm ${
                        tx.type === "income" ? "text-success" : "text-foreground"
                      }`}
                    >
                      {tx.type === "income" ? "+" : "-"}
                      {brl(tx.amount)}
                    </span>

                    <div className="flex items-center gap-2">
                      <Pill tone={meta.tone} dot className="text-[10px]">
                        {meta.label}
                      </Pill>

                      {tx.status !== "paid" && (
                        <button
                          onClick={() => markTransactionPaid(tx.id)}
                          className="rounded-lg border border-border bg-secondary px-2.5 py-1 text-[10px] font-semibold text-foreground hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          Pagar
                        </button>
                      )}

                      <button
                        onClick={() => handleDeleteTx(tx.id, tx.description)}
                        className="rounded-lg p-1 text-muted-foreground hover:text-danger hover:bg-danger-soft/20 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        title="Remover transação"
                        aria-label={`Remover transação: ${tx.description}`}
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
