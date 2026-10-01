import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  ArrowDownRight,
  ArrowLeftRight,
  ArrowUpRight,
  CreditCard,
  Download,
  Plus,
  Pencil,
  Repeat2,
  Search,
  Target,
  Trash2,
  Upload,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { CashflowChart } from "@/components/dashboard/cashflow-chart";
import { useStore } from "@/lib/store";
import { useUI } from "@/components/ui-context";
import { brl, effectiveTransactionStatus, shortDate, todayISO } from "@/lib/format";
import { financeAccountBalances, getFinanceSummary, monthRange, nextFinanceDayDate } from "@/lib/finance";
import type { FinanceAccount, FinanceAccountType, FinanceCard, FinanceFrequency, Transaction, TxType } from "@/lib/types";

export const Route = createFileRoute("/finance")({ component: FinancePage });

type Tab = "overview" | "transactions" | "accounts" | "planning";
type TransactionFilter = "all" | "income" | "expense";
type StatusFilter = "all" | "paid" | "pending" | "overdue";

const accountTypes: Array<{ value: FinanceAccountType; label: string }> = [
  { value: "checking", label: "Conta corrente" },
  { value: "savings", label: "Poupança" },
  { value: "cash", label: "Dinheiro" },
  { value: "other", label: "Outra conta" },
];

const frequencyLabels: Record<FinanceFrequency, string> = {
  weekly: "Semanal",
  monthly: "Mensal",
  yearly: "Anual",
};

function csvFields(line: string, delimiter = ",") {
  const values: string[] = [];
  let current = "";
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const character = line[i] || "";
    if (character === '"' && line[i + 1] === '"') {
      current += '"';
      i += 1;
    } else if (character === '"') quoted = !quoted;
    else if (character === delimiter && !quoted) {
      values.push(current.trim());
      current = "";
    } else current += character;
  }
  values.push(current.trim());
  return values;
}

function detectCsvDelimiter(line: string) {
  let quoted = false;
  let commas = 0;
  let semicolons = 0;
  let tabs = 0;
  for (let index = 0; index < line.length; index += 1) {
    const character = line[index] || "";
    if (character === '"' && line[index + 1] === '"') index += 1;
    else if (character === '"') quoted = !quoted;
    else if (!quoted && character === ",") commas += 1;
    else if (!quoted && character === ";") semicolons += 1;
    else if (!quoted && character === "\t") tabs += 1;
  }
  return tabs > commas && tabs > semicolons ? "\t" : semicolons > commas ? ";" : ",";
}

function parseCsvAmount(value: string) {
  const cleaned = value.replace(/[R$\s]/g, "").replace(/[()]/g, "");
  const comma = cleaned.lastIndexOf(",");
  const dot = cleaned.lastIndexOf(".");
  let normalized = cleaned;
  if (comma >= 0 && dot >= 0) {
    const decimal = comma > dot ? "," : ".";
    const thousands = decimal === "," ? /\./g : /,/g;
    normalized = cleaned.replace(thousands, "").replace(decimal, ".");
  } else if (comma >= 0) {
    normalized = cleaned.replace(/\./g, "").replace(",", ".");
  } else if ((cleaned.match(/\./g) || []).length > 1) {
    normalized = cleaned.replace(/\./g, "");
  }
  return Number(normalized);
}

function csvEscape(value: string | number) {
  return `"${String(value).replaceAll('"', '""')}"`;
}

function FinancePage() {
  const {
    data,
    isLoaded,
    addTransaction,
    addTransactions,
    deleteTransaction,
    updateTransaction,
    markTransactionPaid,
    addFinanceAccount,
    deleteFinanceAccount,
    updateFinanceAccount,
    addFinanceCard,
    updateFinanceCard,
    deleteFinanceCard,
    addFinanceTransfer,
    deleteFinanceTransfer,
    addFinanceCategory,
    deleteFinanceCategory,
    addFinanceBudget,
    deleteFinanceBudget,
    addFinanceRecurrence,
    updateFinanceRecurrence,
    deleteFinanceRecurrence,
    generateRecurringTransactions,
    addFinanceGoal,
    updateFinanceGoal,
    deleteFinanceGoal,
  } = useStore();
  const { openCreate, hideFinancialValues } = useUI();
  const [tab, setTab] = useState<Tab>("overview");
  const [month, setMonth] = useState(todayISO().slice(0, 7));
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<TransactionFilter>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [accountFilter, setAccountFilter] = useState("");
  const [transactionFrom, setTransactionFrom] = useState("");
  const [transactionTo, setTransactionTo] = useState("");
  const [accountName, setAccountName] = useState("");
  const [accountType, setAccountType] = useState<FinanceAccountType>("checking");
  const [openingBalance, setOpeningBalance] = useState("0");
  const [cardName, setCardName] = useState("");
  const [cardLimit, setCardLimit] = useState("");
  const [cardClosing, setCardClosing] = useState("25");
  const [cardDue, setCardDue] = useState("5");
  const [editingCard, setEditingCard] = useState<FinanceCard | null>(null);
  const [cardDraft, setCardDraft] = useState({ name: "", limit: "", closingDay: "25", dueDay: "5" });
  const [transferFrom, setTransferFrom] = useState("");
  const [transferTo, setTransferTo] = useState("");
  const [transferAmount, setTransferAmount] = useState("");
  const [transferDate, setTransferDate] = useState(todayISO());
  const [transferDescription, setTransferDescription] = useState("");
  const [budgetCategory, setBudgetCategory] = useState("");
  const [budgetLimit, setBudgetLimit] = useState("");
  const [categoryName, setCategoryName] = useState("");
  const [categoryType, setCategoryType] = useState<TxType | "both">("expense");
  const [recurrenceDescription, setRecurrenceDescription] = useState("");
  const [recurrenceAmount, setRecurrenceAmount] = useState("");
  const [recurrenceType, setRecurrenceType] = useState<TxType>("expense");
  const [recurrenceCategory, setRecurrenceCategory] = useState("");
  const [recurrenceFrequency, setRecurrenceFrequency] = useState<FinanceFrequency>("monthly");
  const [recurrenceDate, setRecurrenceDate] = useState(todayISO());
  const [goalName, setGoalName] = useState("");
  const [goalTarget, setGoalTarget] = useState("");
  const [goalCurrent, setGoalCurrent] = useState("0");
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  const [transactionDraft, setTransactionDraft] = useState({
    description: "", category: "", type: "expense" as TxType, amount: "", date: "", dueDate: "", status: "pending" as "pending" | "paid", accountId: "",
  });
  const [editingAccount, setEditingAccount] = useState<FinanceAccount | null>(null);
  const [accountDraft, setAccountDraft] = useState({ name: "", openingBalance: "0" });

  const range = useMemo(() => monthRange(month), [month]);
  const summary = useMemo(() => getFinanceSummary(data, range.start, range.end), [data, range]);
  const balances = useMemo(() => financeAccountBalances(data), [data]);
  const totalBalance = [...balances.values()].reduce((sum, value) => sum + value, 0);
  const visibleFinancialValue = (value: number) => (hideFinancialValues ? "••••" : brl(value));
  const currentMonthTransactions = useMemo(
    () => data.transactions.filter((transaction) => transaction.date >= range.start && transaction.date <= range.end),
    [data.transactions, range],
  );

  useEffect(() => {
    if (isLoaded) generateRecurringTransactions();
  }, [isLoaded, data.financeRecurrences, generateRecurringTransactions]);

  useEffect(() => {
    if (!transferFrom && data.financeAccounts[0]) setTransferFrom(data.financeAccounts[0].id);
    if (!transferTo && data.financeAccounts[1]) setTransferTo(data.financeAccounts[1].id);
  }, [data.financeAccounts, transferFrom, transferTo]);

  const categorySpend = useMemo(() => {
    const totals = new Map<string, number>();
    for (const transaction of currentMonthTransactions) {
      if (transaction.type !== "expense" || transaction.status !== "paid") continue;
      const key = transaction.categoryId || transaction.category;
      totals.set(key, (totals.get(key) || 0) + transaction.amount);
    }
    return [...totals.entries()].sort((a, b) => b[1] - a[1]);
  }, [currentMonthTransactions]);

  const monthlyBudgets = data.financeBudgets.filter((budget) => budget.month === month);
  const filteredTransactions = useMemo(() => {
    const search = query.trim().toLowerCase();
    return data.transactions.filter((transaction) => {
      const category = transaction.category.toLowerCase();
      const matchesQuery = !search ||
        transaction.description.toLowerCase().includes(search) ||
        category.includes(search) ||
        String(transaction.clientName || "").toLowerCase().includes(search) ||
        String(transaction.projectName || "").toLowerCase().includes(search) ||
        String(transaction.accountName || "").toLowerCase().includes(search) ||
        String(data.financeCards.find((card) => card.id === transaction.cardId)?.name || "").toLowerCase().includes(search);
      const matchesType = typeFilter === "all" || transaction.type === typeFilter;
      const effectiveStatus = effectiveTransactionStatus(transaction);
      const matchesStatus = statusFilter === "all" || effectiveStatus === statusFilter;
      const matchesAccount = !accountFilter || transaction.accountId === accountFilter || transaction.cardId === accountFilter;
      const matchesFrom = !transactionFrom || transaction.date >= transactionFrom;
      const matchesTo = !transactionTo || transaction.date <= transactionTo;
      return matchesQuery && matchesType && matchesStatus && matchesAccount && matchesFrom && matchesTo;
    });
  }, [data.transactions, data.financeCards, query, typeFilter, statusFilter, accountFilter, transactionFrom, transactionTo]);

  const getCategoryName = (id: string) =>
    data.financeCategories.find((category) => category.id === id)?.name || id;

  const getBudgetSpent = (categoryId: string) => {
    const categoryName = getCategoryName(categoryId).trim().toLowerCase();
    return currentMonthTransactions
      .filter((transaction) =>
        transaction.type === "expense" &&
        transaction.status === "paid" &&
        (transaction.categoryId === categoryId ||
          (!transaction.categoryId && transaction.category.trim().toLowerCase() === categoryName)),
      )
      .reduce((sum, transaction) => sum + transaction.amount, 0);
  };

  const exportCsv = () => {
    if (!filteredTransactions.length) {
      toast.info("Não há lançamentos para exportar com os filtros atuais.");
      return;
    }
    const header = ["data", "vencimento", "descrição", "categoria", "tipo", "valor", "status", "conta/cartão", "cliente", "projeto"];
    const rows = filteredTransactions.map((transaction) => [
      transaction.date,
      transaction.dueDate || "",
      transaction.description,
      transaction.category,
      transaction.type === "income" ? "receita" : "despesa",
      transaction.amount.toFixed(2),
      effectiveTransactionStatus(transaction),
      data.financeCards.find((card) => card.id === transaction.cardId)?.name || transaction.accountName || data.financeAccounts.find((account) => account.id === transaction.accountId)?.name || "",
      transaction.clientName || "",
      transaction.projectName || "",
    ].map(csvEscape).join(","));
    const blob = new Blob(["\uFEFF", [header.join(","), ...rows].join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `nexus-financeiro-${month}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success("Arquivo CSV exportado.");
  };

  const importCsv = async (file?: File) => {
    if (!file) return;
    if (file.size > 5_000_000) {
      toast.error("O arquivo deve ter até 5 MB.");
      return;
    }
    try {
      const lines = (await file.text()).replace(/^\uFEFF/, "").split(/\r?\n/).filter((line) => line.trim());
      if (lines.length < 2) throw new Error("empty");
      const delimiter = detectCsvDelimiter(lines[0] || "");
      const headers = csvFields(lines[0] || "", delimiter).map((header) => header.toLowerCase().trim());
      const index = (labels: string[]) => headers.findIndex((header) => labels.includes(header));
      const dateIndex = index(["data", "date"]);
      const dueDateIndex = index(["vencimento", "due date", "due_date"]);
      const descriptionIndex = index(["descrição", "descricao", "description"]);
      const categoryIndex = index(["categoria", "category"]);
      const typeIndex = index(["tipo", "type"]);
      const amountIndex = index(["valor", "amount", "valor (brl)"]);
      const statusIndex = index(["status"]);
      const accountIndex = index(["conta", "cartão", "cartao", "conta/cartão", "account"]);
      const clientIndex = index(["cliente", "client"]);
      const projectIndex = index(["projeto", "project"]);
      if ([dateIndex, descriptionIndex, amountIndex].some((value) => value < 0)) throw new Error("headers");
      const imported: Array<Omit<Transaction, "id">> = [];
      for (const line of lines.slice(1)) {
        const row = csvFields(line, delimiter);
        const date = row[dateIndex] || "";
        const dueDate = dueDateIndex >= 0 ? row[dueDateIndex] || undefined : date;
        const description = row[descriptionIndex] || "";
        const amount = parseCsvAmount(row[amountIndex] || "");
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !description.trim() || !Number.isFinite(amount) || amount <= 0) continue;
        const typeText = (row[typeIndex] || "despesa").toLowerCase();
        const type: TxType = /receita|income|entrada/.test(typeText) ? "income" : "expense";
        const category = (row[categoryIndex] || (type === "income" ? "Outras receitas" : "Outras despesas")).trim();
        const statusText = (row[statusIndex] || "paid").toLowerCase();
        const linkedName = (row[accountIndex] || "").trim().toLowerCase();
        const matchedCard = data.financeCards.find((card) => card.name.trim().toLowerCase() === linkedName);
        const matchedAccount = data.financeAccounts.find((account) => account.name.trim().toLowerCase() === linkedName && account.type !== "credit_card");
        const clientName = (row[clientIndex] || "").trim();
        const projectName = (row[projectIndex] || "").trim();
        const matchedClient = data.clients.find((client) => [client.name, client.company].some((name) => name.trim().toLowerCase() === clientName.toLowerCase()));
        const matchedProject = data.projects.find((project) => project.name.trim().toLowerCase() === projectName.toLowerCase());
        const matchedCategory = data.financeCategories.find((item) => item.name.trim().toLowerCase() === category.toLowerCase());
        imported.push({
          description: description.trim(), category, categoryId: matchedCategory?.id, type, amount, date, dueDate,
          accountId: matchedAccount?.id,
          accountName: matchedCard?.name || matchedAccount?.name || row[accountIndex] || undefined,
          cardId: type === "expense" ? matchedCard?.id : undefined,
          clientId: matchedClient?.id,
          clientName: clientName || matchedClient?.company || matchedClient?.name,
          projectId: matchedProject?.id,
          projectName: projectName || matchedProject?.name,
          status: statusText === "pending" || statusText === "pendente" ? "pending" : statusText === "overdue" || statusText === "atrasado" ? "overdue" : "paid",
        });
      }
      if (!imported.length) throw new Error("rows");
      const count = addTransactions(imported);
      toast.success(`${count} lançamentos importados.`);
    } catch {
      toast.error("Não foi possível ler o CSV. Use colunas data, descrição, valor e, opcionalmente, categoria, tipo e status.");
    }
  };

  const startTransactionEdit = (transaction: Transaction) => {
    setEditingTransaction(transaction);
    setTransactionDraft({
      description: transaction.description,
      category: transaction.category,
      type: transaction.type,
      amount: String(transaction.amount),
      date: transaction.date,
      dueDate: transaction.dueDate || transaction.date,
      status: transaction.status === "paid" ? "paid" : "pending",
      accountId: transaction.cardId ? "" : transaction.accountId || "",
    });
  };

  const submitTransactionEdit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingTransaction || !transactionDraft.description.trim() || Number(transactionDraft.amount) <= 0) return;
    const category = transactionDraft.category.trim() || "Outros";
    const categoryId = data.financeCategories.find(
      (item) => item.name.toLowerCase() === category.toLowerCase(),
    )?.id;
    updateTransaction(editingTransaction.id, {
      description: transactionDraft.description.trim(),
      category,
      categoryId,
      type: transactionDraft.type,
      amount: Number(transactionDraft.amount),
      date: transactionDraft.date,
      dueDate: transactionDraft.dueDate || undefined,
      status: transactionDraft.status,
      accountId: editingTransaction.cardId && transactionDraft.type === "expense"
        ? undefined
        : transactionDraft.accountId || undefined,
      cardId: transactionDraft.type === "expense" ? editingTransaction.cardId : undefined,
    });
    setEditingTransaction(null);
    toast.success("Lançamento atualizado.");
  };

  const startAccountEdit = (account: FinanceAccount) => {
    setEditingAccount(account);
    setAccountDraft({ name: account.name, openingBalance: String(account.openingBalance) });
  };

  const submitAccountEdit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingAccount || !accountDraft.name.trim()) return;
    updateFinanceAccount(editingAccount.id, {
      name: accountDraft.name.trim(),
      openingBalance: Number(accountDraft.openingBalance) || 0,
    });
    setEditingAccount(null);
    toast.success("Conta atualizada.");
  };

  const submitAccount = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!accountName.trim()) return;
    addFinanceAccount({
      name: accountName.trim(),
      type: accountType,
      openingBalance: Number(openingBalance) || 0,
      color: accountType === "savings" ? "#4a8063" : "#666c8a",
    });
    setAccountName("");
    setOpeningBalance("0");
    toast.success("Conta adicionada.");
  };

  const submitCard = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!cardName.trim() || Number(cardLimit) <= 0) return;
    addFinanceCard({
      name: cardName.trim(),
      limit: Number(cardLimit),
      closingDay: Math.min(31, Math.max(1, Number(cardClosing) || 1)),
      dueDay: Math.min(31, Math.max(1, Number(cardDue) || 1)),
    });
    setCardName("");
    setCardLimit("");
    toast.success("Cartão adicionado.");
  };

  const startCardEdit = (card: FinanceCard) => {
    setEditingCard(card);
    setCardDraft({ name: card.name, limit: String(card.limit), closingDay: String(card.closingDay), dueDay: String(card.dueDay) });
  };

  const submitCardEdit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingCard || !cardDraft.name.trim() || Number(cardDraft.limit) <= 0) return;
    updateFinanceCard(editingCard.id, {
      name: cardDraft.name.trim(),
      limit: Number(cardDraft.limit),
      closingDay: Math.min(31, Math.max(1, Number(cardDraft.closingDay) || 1)),
      dueDay: Math.min(31, Math.max(1, Number(cardDraft.dueDay) || 1)),
    });
    setEditingCard(null);
    toast.success("Cartão atualizado.");
  };

  const submitTransfer = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (transferFrom === transferTo || !transferFrom || !transferTo || Number(transferAmount) <= 0) return;
    addFinanceTransfer({
      fromAccountId: transferFrom,
      toAccountId: transferTo,
      amount: Number(transferAmount),
      date: transferDate,
      description: transferDescription.trim() || "Transferência entre contas",
    });
    setTransferAmount("");
    setTransferDescription("");
    toast.success("Transferência registrada. Ela não altera receitas nem despesas.");
  };

  const submitBudget = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!budgetCategory || Number(budgetLimit) <= 0) return;
    addFinanceBudget({ categoryId: budgetCategory, month, limit: Number(budgetLimit) });
    setBudgetLimit("");
    toast.success("Orçamento salvo para o mês selecionado.");
  };

  const submitCategory = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!categoryName.trim()) return;
    addFinanceCategory({
      id: `category-${globalThis.crypto?.randomUUID?.() || Date.now()}`,
      name: categoryName.trim(),
      type: categoryType,
      color: categoryType === "income" ? "#4a8063" : "#777777",
    });
    setCategoryName("");
    toast.success("Categoria adicionada.");
  };

  const submitRecurrence = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!recurrenceDescription.trim() || Number(recurrenceAmount) <= 0 || !recurrenceCategory) return;
    const category = data.financeCategories.find((item) => item.id === recurrenceCategory);
    addFinanceRecurrence({
      description: recurrenceDescription.trim(),
      category: category?.name || "Outros",
      categoryId: recurrenceCategory,
      amount: Number(recurrenceAmount),
      type: recurrenceType,
      frequency: recurrenceFrequency,
      nextDate: recurrenceDate,
      active: true,
    });
    setRecurrenceDescription("");
    setRecurrenceAmount("");
    toast.success("Recorrência programada.");
  };

  const submitGoal = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!goalName.trim() || Number(goalTarget) <= 0) return;
    addFinanceGoal({ name: goalName.trim(), targetAmount: Number(goalTarget), currentAmount: Number(goalCurrent) || 0 });
    setGoalName("");
    setGoalTarget("");
    setGoalCurrent("0");
    toast.success("Meta financeira criada.");
  };

  const removeTransaction = (transaction: Transaction) => {
    if (!window.confirm(`Excluir o lançamento “${transaction.description}”?`)) return;
    deleteTransaction(transaction.id);
    toast.success("Lançamento removido.");
  };

  const tabs: Array<{ id: Tab; label: string }> = [
    { id: "overview", label: "Visão geral" },
    { id: "transactions", label: "Lançamentos" },
    { id: "accounts", label: "Contas e cartões" },
    { id: "planning", label: "Planejamento" },
  ];

  return (
    <div className="min-w-0 space-y-6 pb-12">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Visão financeira unificada</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-foreground">Financeiro</h1>
          <p className="mt-1 text-sm text-muted-foreground">Contas, gastos, receitas, cartões e planos em um só lugar.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="sr-only" htmlFor="finance-month">Mês do relatório</label>
          <input id="finance-month" type="month" value={month} onChange={(event) => setMonth(event.target.value)} className="h-10 rounded-xl border border-border bg-card px-3 text-sm text-foreground" />
          <Button onClick={() => openCreate("transaction")} className="rounded-full bg-ink px-4 text-xs font-semibold text-ink-foreground">
            <Plus className="mr-1.5 size-3.5" /> Novo lançamento
          </Button>
        </div>
      </header>

      <nav className="flex max-w-full gap-1 overflow-x-auto rounded-2xl bg-surface-muted p-1" aria-label="Seções financeiras">
        {tabs.map((item) => (
          <button key={item.id} type="button" onClick={() => setTab(item.id)} className={`shrink-0 rounded-xl px-4 py-2.5 text-xs font-semibold transition-colors ${tab === item.id ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>
            {item.label}
          </button>
        ))}
      </nav>

      {tab === "overview" ? (
        <div className="space-y-5">
          <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard label="Saldo nas contas" value={visibleFinancialValue(totalBalance)} icon={<Wallet className="size-4" />} accent />
            <MetricCard label="Receitas recebidas no mês" value={visibleFinancialValue(summary.incomeReceived)} icon={<ArrowUpRight className="size-4" />} />
            <MetricCard label="Despesas pagas no mês" value={visibleFinancialValue(summary.expensesPaid)} icon={<ArrowDownRight className="size-4" />} />
            <MetricCard label="A receber · a pagar" value={`${visibleFinancialValue(summary.receivable)} · ${visibleFinancialValue(summary.payable)}`} icon={<ArrowLeftRight className="size-4" />} />
          </section>

          <div className="grid min-w-0 gap-5 xl:grid-cols-[minmax(0,1.45fr)_minmax(300px,0.75fr)]">
            <CashflowChart />
            <section className="surface-card min-w-0 p-5 sm:p-6">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-foreground">Contas e cartões</h2>
                  <p className="mt-1 text-xs text-muted-foreground">Saldos e faturas atuais</p>
                </div>
                <button type="button" onClick={() => setTab("accounts")} className="text-xs font-semibold text-accent">Gerenciar</button>
              </div>
              {data.financeAccounts.length ? (
                <div className="mt-4 divide-y divide-border">
                  {data.financeAccounts.slice(0, 5).map((account) => (
                    <div key={account.id} className="flex items-center justify-between gap-3 py-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-surface-muted text-accent"><Wallet className="size-4" /></span>
                        <div className="min-w-0"><p className="truncate text-sm font-semibold">{account.name}</p><p className="text-[11px] text-muted-foreground">{account.type === "credit_card" ? "Cartão de crédito" : accountTypes.find((item) => item.value === account.type)?.label || "Outra conta"}</p></div>
                      </div>
                      <p className="numeric shrink-0 text-sm font-bold">{visibleFinancialValue(balances.get(account.id) || 0)}</p>
                    </div>
                  ))}
                </div>
              ) : <EmptyMessage text="Adicione sua primeira conta para acompanhar saldos." />}
            </section>
          </div>

          <div className="grid min-w-0 gap-5 lg:grid-cols-2">
            <section className="surface-card min-w-0 p-5 sm:p-6">
              <div className="flex items-start justify-between gap-3"><div><h2 className="text-base font-semibold">Gastos por categoria</h2><p className="mt-1 text-xs text-muted-foreground">Somente despesas pagas em {month}</p></div><button type="button" onClick={() => setTab("planning")} className="text-xs font-semibold text-accent">Ver orçamentos</button></div>
              {categorySpend.length ? <div className="mt-5 space-y-4">{categorySpend.slice(0, 6).map(([key, amount]) => { const max = categorySpend[0]?.[1] || 1; return <div key={key}><div className="mb-1.5 flex justify-between gap-3 text-xs"><span className="truncate text-muted-foreground">{data.financeCategories.find((category) => category.id === key)?.name || key}</span><span className="numeric shrink-0 font-semibold">{visibleFinancialValue(amount)}</span></div><div className="h-2 overflow-hidden rounded-full bg-secondary"><div className="h-full rounded-full bg-accent" style={{ width: `${Math.max(3, (amount / max) * 100)}%` }} /></div></div>; })}</div> : <EmptyMessage text="Os gastos pagos aparecerão aqui por categoria." />}
            </section>

            <section className="surface-card min-w-0 p-5 sm:p-6">
              <div className="flex items-start justify-between gap-3"><div><h2 className="text-base font-semibold">Contas a pagar e receber</h2><p className="mt-1 text-xs text-muted-foreground">Pendências e vencimentos próximos</p></div><button type="button" onClick={() => { setTab("transactions"); setStatusFilter("pending"); }} className="text-xs font-semibold text-accent">Ver lançamentos</button></div>
              {data.transactions.filter((transaction) => transaction.status !== "paid").length ? <div className="mt-4 divide-y divide-border">{[...data.transactions].filter((transaction) => transaction.status !== "paid").sort((a, b) => (a.dueDate || a.date).localeCompare(b.dueDate || b.date)).slice(0, 5).map((transaction) => { const overdue = effectiveTransactionStatus(transaction) === "overdue"; return <div key={transaction.id} className="flex items-center justify-between gap-3 py-3"><div className="min-w-0"><p className="truncate text-sm font-semibold">{transaction.description}</p><p className="mt-0.5 text-[11px] text-muted-foreground">{transaction.type === "income" ? "A receber" : "A pagar"} · {shortDate(transaction.dueDate || transaction.date)}</p></div><div className="shrink-0 text-right"><p className="numeric text-sm font-bold">{visibleFinancialValue(transaction.amount)}</p><p className={`text-[10px] font-semibold ${overdue ? "text-danger" : "text-warning"}`}>{overdue ? "Vencido" : "Pendente"}</p></div></div>; })}</div> : <EmptyMessage text="Você não tem contas pendentes." />}
            </section>
          </div>
        </div>
      ) : null}

      {tab === "transactions" ? (
        <section className="surface-card min-w-0 overflow-hidden p-4 sm:p-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div><h2 className="text-lg font-semibold">Livro financeiro</h2><p className="mt-1 text-xs text-muted-foreground">Receitas, despesas e parcelas em todas as datas.</p></div>
            <div className="flex flex-wrap gap-2">
              <div className="relative min-w-[190px] flex-1 sm:flex-none"><Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar lançamento" aria-label="Buscar lançamento" className="h-9 w-full rounded-full border border-border bg-background pl-9 pr-3 text-xs" /></div>
              <select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value as TransactionFilter)} aria-label="Filtrar tipo de lançamento" className="h-9 rounded-full border border-border bg-background px-3 text-xs"><option value="all">Todos os tipos</option><option value="income">Receitas</option><option value="expense">Despesas</option></select>
              <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as StatusFilter)} aria-label="Filtrar status de lançamento" className="h-9 rounded-full border border-border bg-background px-3 text-xs"><option value="all">Todos os status</option><option value="paid">Pagos</option><option value="pending">Pendentes</option><option value="overdue">Vencidos</option></select>
              <select value={accountFilter} onChange={(event) => setAccountFilter(event.target.value)} aria-label="Filtrar por conta ou cartão" className="h-9 max-w-full rounded-full border border-border bg-background px-3 text-xs"><option value="">Todas as contas</option>{data.financeAccounts.map((account) => <option key={account.id} value={account.type === "credit_card" ? data.financeCards.find((card) => card.accountId === account.id)?.id || account.id : account.id}>{account.name}</option>)}</select>
              <label className="flex h-9 items-center gap-1 rounded-full border border-border bg-background px-2 text-[10px] text-muted-foreground">De<input type="date" value={transactionFrom} onChange={(event) => setTransactionFrom(event.target.value)} aria-label="Data inicial" className="min-w-0 bg-transparent text-[10px] text-foreground" /></label>
              <label className="flex h-9 items-center gap-1 rounded-full border border-border bg-background px-2 text-[10px] text-muted-foreground">Até<input type="date" value={transactionTo} onChange={(event) => setTransactionTo(event.target.value)} aria-label="Data final" className="min-w-0 bg-transparent text-[10px] text-foreground" /></label>
              <label className="inline-flex h-9 cursor-pointer items-center rounded-full border border-border px-3 text-xs font-semibold hover:bg-secondary"><Upload className="mr-1.5 size-3.5" /> Importar<input type="file" accept=".csv,text/csv" className="sr-only" onChange={(event) => { void importCsv(event.target.files?.[0]); event.currentTarget.value = ""; }} /></label>
              <Button variant="outline" size="sm" onClick={exportCsv} className="h-9 rounded-full text-xs"><Download className="mr-1.5 size-3.5" /> CSV</Button>
            </div>
          </div>

          {filteredTransactions.length ? (
            <div className="mt-5 divide-y divide-border">
              {filteredTransactions.map((transaction) => {
                const status = effectiveTransactionStatus(transaction);
                const account = data.financeAccounts.find((item) => item.id === transaction.accountId)?.name || transaction.accountName;
                return <article key={transaction.id} className="flex min-w-0 flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="max-w-full truncate text-sm font-semibold">{transaction.description}</h3><span className="rounded-full bg-surface-muted px-2 py-0.5 text-[10px] text-muted-foreground">{transaction.category}</span>{transaction.installmentCount ? <span className="text-[10px] text-muted-foreground">Parcela {transaction.installmentIndex}/{transaction.installmentCount}</span> : null}</div><p className="mt-1 text-[11px] text-muted-foreground">{shortDate(transaction.date)}{account ? ` · ${account}` : ""}{transaction.clientName ? ` · ${transaction.clientName}` : ""}{transaction.projectName ? ` · ${transaction.projectName}` : ""}</p></div>
                  <div className="flex w-full flex-wrap items-center justify-between gap-2 sm:w-auto sm:justify-end"><span className={`numeric shrink-0 text-sm font-bold ${transaction.type === "income" ? "text-success" : "text-foreground"}`}>{transaction.type === "income" ? "+" : "−"}{visibleFinancialValue(transaction.amount)}</span><span className={`shrink-0 rounded-full px-2 py-1 text-[10px] font-semibold ${status === "paid" ? "bg-success-soft text-success" : status === "overdue" ? "bg-danger-soft text-danger" : "bg-warning-soft text-warning"}`}>{status === "paid" ? "Pago" : status === "overdue" ? "Vencido" : "Pendente"}</span>{status !== "paid" ? <button type="button" onClick={() => { markTransactionPaid(transaction.id); toast.success("Lançamento marcado como pago."); }} className="shrink-0 rounded-lg border border-border px-2.5 py-1.5 text-[10px] font-semibold hover:bg-secondary">Marcar pago</button> : null}<button type="button" onClick={() => startTransactionEdit(transaction)} aria-label={`Editar ${transaction.description}`} className="shrink-0 rounded-lg p-2 text-muted-foreground hover:bg-secondary"><Pencil className="size-3.5" /></button><button type="button" onClick={() => removeTransaction(transaction)} aria-label={`Excluir ${transaction.description}`} className="shrink-0 rounded-lg p-2 text-muted-foreground hover:bg-danger-soft hover:text-danger"><Trash2 className="size-3.5" /></button></div>
                </article>;
              })}
            </div>
          ) : <EmptyMessage text="Nenhum lançamento corresponde à busca ou aos filtros." />}
        </section>
      ) : null}

      {tab === "accounts" ? (
            <div className="grid min-w-0 gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(320px,0.7fr)]">
          <div className="space-y-5">
            <section className="surface-card min-w-0 p-5 sm:p-6">
              <div><h2 className="text-lg font-semibold">Contas</h2><p className="mt-1 text-xs text-muted-foreground">Informe o saldo inicial; os lançamentos pagos e transferências atualizam o saldo.</p></div>
              <form onSubmit={submitAccount} className="mt-4 grid gap-2 sm:grid-cols-[1fr_170px_150px_auto]">
                <input required value={accountName} onChange={(event) => setAccountName(event.target.value)} placeholder="Nome da conta" className="h-10 min-w-0 rounded-xl border border-border bg-background px-3 text-sm" />
                <select value={accountType} onChange={(event) => setAccountType(event.target.value as FinanceAccountType)} className="h-10 rounded-xl border border-border bg-background px-3 text-sm">{accountTypes.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select>
                <input type="number" step="0.01" value={openingBalance} onChange={(event) => setOpeningBalance(event.target.value)} aria-label="Saldo inicial da conta" placeholder="Saldo inicial" className="h-10 min-w-0 rounded-xl border border-border bg-background px-3 text-sm" />
                <Button type="submit" className="h-10 rounded-xl bg-ink text-xs text-ink-foreground"><Plus className="mr-1 size-3.5" /> Adicionar</Button>
              </form>
              <div className="mt-4 divide-y divide-border">{data.financeAccounts.map((account) => <div key={account.id} className="flex items-center justify-between gap-3 py-3"><div className="flex min-w-0 items-center gap-3"><span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-surface-muted text-accent">{account.type === "credit_card" ? <CreditCard className="size-4" /> : <Wallet className="size-4" />}</span><div className="min-w-0"><p className="truncate text-sm font-semibold">{account.name}</p><p className="text-[11px] text-muted-foreground">{account.type === "credit_card" ? "Cartão de crédito" : accountTypes.find((item) => item.value === account.type)?.label || "Outra conta"}</p></div></div><div className="flex shrink-0 items-center gap-2"><p className="numeric text-sm font-bold">{visibleFinancialValue(balances.get(account.id) || 0)}</p>{account.type !== "credit_card" ? <button type="button" onClick={() => startAccountEdit(account)} aria-label={`Editar conta ${account.name}`} className="rounded-lg p-2 text-muted-foreground hover:bg-secondary"><Pencil className="size-3.5" /></button> : null}<button type="button" onClick={() => { if (window.confirm(`Remover a conta ${account.name}? Os lançamentos serão preservados sem a conta.`)) deleteFinanceAccount(account.id); }} aria-label={`Remover conta ${account.name}`} className="rounded-lg p-2 text-muted-foreground hover:bg-danger-soft hover:text-danger"><Trash2 className="size-3.5" /></button></div></div>)}</div>
              {!data.financeAccounts.length ? <EmptyMessage text="Nenhuma conta cadastrada." /> : null}
            </section>

            <section className="surface-card min-w-0 p-5 sm:p-6">
              <div><h2 className="flex items-center gap-2 text-lg font-semibold"><ArrowLeftRight className="size-4 text-accent" /> Transferir entre contas</h2><p className="mt-1 text-xs text-muted-foreground">Transferências movem saldo entre contas sem entrar como receita ou despesa.</p></div>
              {data.financeAccounts.filter((account) => account.type !== "credit_card").length > 0 && data.financeAccounts.length >= 2 ? <form onSubmit={submitTransfer} className="mt-4 grid gap-2 sm:grid-cols-2">
                <select required value={transferFrom} onChange={(event) => setTransferFrom(event.target.value)} className="h-10 min-w-0 rounded-xl border border-border bg-background px-3 text-sm"><option value="">Da conta</option>{data.financeAccounts.filter((account) => account.type !== "credit_card").map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}</select>
                <select required value={transferTo} onChange={(event) => setTransferTo(event.target.value)} className="h-10 min-w-0 rounded-xl border border-border bg-background px-3 text-sm"><option value="">Para a conta</option>{data.financeAccounts.map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}</select>
                <input required type="number" min="0.01" step="0.01" value={transferAmount} onChange={(event) => setTransferAmount(event.target.value)} placeholder="Valor" className="h-10 min-w-0 rounded-xl border border-border bg-background px-3 text-sm" />
                <input required type="date" value={transferDate} onChange={(event) => setTransferDate(event.target.value)} className="h-10 min-w-0 rounded-xl border border-border bg-background px-3 text-sm" />
                <input value={transferDescription} onChange={(event) => setTransferDescription(event.target.value)} placeholder="Descrição (opcional)" className="h-10 min-w-0 rounded-xl border border-border bg-background px-3 text-sm sm:col-span-2" />
                <Button type="submit" disabled={transferFrom === transferTo} className="h-10 rounded-xl bg-ink text-xs text-ink-foreground sm:col-span-2">Registrar transferência</Button>
              </form> : <EmptyMessage text="Cadastre pelo menos duas contas para transferir saldo." />}
              {data.financeTransfers.length ? <div className="mt-4 divide-y divide-border">{data.financeTransfers.slice(0, 8).map((transfer) => <div key={transfer.id} className="flex items-center justify-between gap-3 py-3 text-xs"><div className="min-w-0"><p className="truncate font-semibold">{transfer.fromAccountName || data.financeAccounts.find((account) => account.id === transfer.fromAccountId)?.name || "Conta removida"} → {transfer.toAccountName || data.financeAccounts.find((account) => account.id === transfer.toAccountId)?.name || "Conta removida"}</p><p className="mt-1 text-muted-foreground">{shortDate(transfer.date)} · {transfer.description}</p></div><div className="flex shrink-0 items-center gap-2"><span className="numeric font-semibold">{visibleFinancialValue(transfer.amount)}</span><button type="button" onClick={() => deleteFinanceTransfer(transfer.id)} aria-label="Excluir transferência" className="rounded-lg p-1 text-muted-foreground hover:text-danger"><Trash2 className="size-3.5" /></button></div></div>)}</div> : null}
            </section>
          </div>

          <div className="space-y-5">
            <section className="surface-card min-w-0 p-5 sm:p-6">
              <div><h2 className="flex items-center gap-2 text-lg font-semibold"><CreditCard className="size-4 text-accent" /> Cartões</h2><p className="mt-1 text-xs text-muted-foreground">Compras no cartão entram nas despesas e reduzem o limite disponível.</p></div>
              <form onSubmit={submitCard} className="mt-4 space-y-2">
                <input required value={cardName} onChange={(event) => setCardName(event.target.value)} placeholder="Nome do cartão" className="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm" />
                <div className="grid grid-cols-3 gap-2"><input required type="number" min="1" step="0.01" value={cardLimit} onChange={(event) => setCardLimit(event.target.value)} placeholder="Limite" className="h-10 min-w-0 rounded-xl border border-border bg-background px-2 text-sm" /><input type="number" min="1" max="31" value={cardClosing} onChange={(event) => setCardClosing(event.target.value)} aria-label="Dia de fechamento" placeholder="Fecha dia" className="h-10 min-w-0 rounded-xl border border-border bg-background px-2 text-sm" /><input type="number" min="1" max="31" value={cardDue} onChange={(event) => setCardDue(event.target.value)} aria-label="Dia de vencimento" placeholder="Vence dia" className="h-10 min-w-0 rounded-xl border border-border bg-background px-2 text-sm" /></div>
                <Button type="submit" className="h-10 w-full rounded-xl bg-ink text-xs text-ink-foreground"><Plus className="mr-1 size-3.5" /> Adicionar cartão</Button>
              </form>
              {data.financeCards.length ? <div className="mt-4 space-y-3">{data.financeCards.map((card) => { const used = Math.max(0, -(balances.get(card.accountId) || 0)); return <div key={card.id} className="rounded-2xl border border-border bg-surface-muted/30 p-4"><div className="flex items-start justify-between gap-3"><div><p className="text-sm font-semibold">{card.name}</p><p className="mt-1 text-[11px] text-muted-foreground">Fecha dia {card.closingDay} · vence {shortDate(nextFinanceDayDate(card.dueDay))}</p></div><div className="flex shrink-0 items-center gap-1"><button type="button" onClick={() => startCardEdit(card)} aria-label={`Editar cartão ${card.name}`} className="rounded-lg p-2 text-muted-foreground hover:bg-secondary"><Pencil className="size-3.5" /></button><button type="button" onClick={() => { if (window.confirm(`Remover o cartão ${card.name}? Os lançamentos serão preservados no histórico.`)) deleteFinanceCard(card.id); }} aria-label={`Remover cartão ${card.name}`} className="rounded-lg p-2 text-muted-foreground hover:text-danger"><Trash2 className="size-3.5" /></button></div></div><div className="mt-3 flex justify-between text-xs"><span>Fatura em aberto</span><span className="numeric font-semibold">{visibleFinancialValue(used)} / {visibleFinancialValue(card.limit)}</span></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-secondary"><div className="h-full rounded-full bg-accent" style={{ width: `${Math.min(100, (used / card.limit) * 100)}%` }} /></div><p className="mt-2 text-[10px] text-muted-foreground">Limite disponível: {visibleFinancialValue(Math.max(0, card.limit - used))}</p></div>; })}</div> : <EmptyMessage text="Nenhum cartão cadastrado." />}
            </section>
          </div>
        </div>
      ) : null}

      {tab === "planning" ? (
        <div className="grid min-w-0 gap-5 xl:grid-cols-2">
          <section className="surface-card min-w-0 p-5 sm:p-6">
            <div><h2 className="flex items-center gap-2 text-lg font-semibold"><Target className="size-4 text-accent" /> Orçamentos mensais</h2><p className="mt-1 text-xs text-muted-foreground">Acompanhe despesas pagas por categoria em {month}.</p></div>
            <form onSubmit={submitBudget} className="mt-4 grid gap-2 sm:grid-cols-[1fr_150px_auto]">
              <select required value={budgetCategory} onChange={(event) => setBudgetCategory(event.target.value)} className="h-10 min-w-0 rounded-xl border border-border bg-background px-3 text-sm"><option value="">Categoria</option>{data.financeCategories.filter((category) => category.type !== "income").map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select>
              <input required type="number" min="0.01" step="0.01" value={budgetLimit} onChange={(event) => setBudgetLimit(event.target.value)} placeholder="Limite (R$)" className="h-10 min-w-0 rounded-xl border border-border bg-background px-3 text-sm" />
              <Button type="submit" className="h-10 rounded-xl bg-ink text-xs text-ink-foreground"><Plus className="mr-1 size-3.5" /> Salvar</Button>
            </form>
            <div className="mt-4 space-y-3">{monthlyBudgets.map((budget) => { const spent = getBudgetSpent(budget.categoryId); const percentage = budget.limit > 0 ? Math.min(100, (spent / budget.limit) * 100) : 0; return <div key={budget.id} className="rounded-2xl border border-border p-4"><div className="flex items-start justify-between gap-3"><div><p className="text-sm font-semibold">{getCategoryName(budget.categoryId)}</p><p className="mt-1 text-[11px] text-muted-foreground">{visibleFinancialValue(spent)} utilizados de {visibleFinancialValue(budget.limit)}</p></div><button type="button" onClick={() => deleteFinanceBudget(budget.id)} aria-label="Excluir orçamento" className="rounded-lg p-1 text-muted-foreground hover:text-danger"><Trash2 className="size-3.5" /></button></div><div className="mt-3 h-2 overflow-hidden rounded-full bg-secondary"><div className={`h-full rounded-full ${percentage >= 100 ? "bg-danger" : "bg-accent"}`} style={{ width: `${percentage}%` }} /></div><p className="mt-1 text-right text-[10px] text-muted-foreground">{visibleFinancialValue(Math.max(0, budget.limit - spent))} restantes</p></div>; })}</div>
            {!monthlyBudgets.length ? <EmptyMessage text="Crie um orçamento para acompanhar seus limites." /> : null}
          </section>

          <section className="surface-card min-w-0 p-5 sm:p-6">
            <div><h2 className="flex items-center gap-2 text-lg font-semibold"><Repeat2 className="size-4 text-accent" /> Lançamentos recorrentes</h2><p className="mt-1 text-xs text-muted-foreground">Gera lançamentos pendentes automaticamente quando a data chega.</p></div>
            <form onSubmit={submitRecurrence} className="mt-4 space-y-2">
              <input required value={recurrenceDescription} onChange={(event) => setRecurrenceDescription(event.target.value)} placeholder="Descrição, por exemplo aluguel" className="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm" />
              <div className="grid grid-cols-2 gap-2"><select value={recurrenceType} onChange={(event) => setRecurrenceType(event.target.value as TxType)} className="h-10 min-w-0 rounded-xl border border-border bg-background px-3 text-sm"><option value="expense">Despesa</option><option value="income">Receita</option></select><input required type="number" min="0.01" step="0.01" value={recurrenceAmount} onChange={(event) => setRecurrenceAmount(event.target.value)} placeholder="Valor" className="h-10 min-w-0 rounded-xl border border-border bg-background px-3 text-sm" /></div>
              <div className="grid grid-cols-2 gap-2"><select required value={recurrenceCategory} onChange={(event) => setRecurrenceCategory(event.target.value)} className="h-10 min-w-0 rounded-xl border border-border bg-background px-3 text-sm"><option value="">Categoria</option>{data.financeCategories.filter((category) => category.type === "both" || category.type === recurrenceType).map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select><select value={recurrenceFrequency} onChange={(event) => setRecurrenceFrequency(event.target.value as FinanceFrequency)} className="h-10 min-w-0 rounded-xl border border-border bg-background px-3 text-sm">{Object.entries(frequencyLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></div>
              <div className="flex flex-wrap gap-2"><input required type="date" value={recurrenceDate} onChange={(event) => setRecurrenceDate(event.target.value)} className="h-10 min-w-0 flex-1 rounded-xl border border-border bg-background px-3 text-sm" /><Button type="submit" className="h-10 rounded-xl bg-ink text-xs text-ink-foreground"><Plus className="mr-1 size-3.5" /> Programar</Button></div>
            </form>
            {data.financeRecurrences.length ? <div className="mt-4 divide-y divide-border">{data.financeRecurrences.map((recurrence) => <div key={recurrence.id} className="flex items-center justify-between gap-3 py-3"><div className="min-w-0"><p className="truncate text-sm font-semibold">{recurrence.description}</p><p className="mt-0.5 text-[11px] text-muted-foreground">{visibleFinancialValue(recurrence.amount)} · {frequencyLabels[recurrence.frequency]} · próxima em {shortDate(recurrence.nextDate)}</p></div><div className="flex shrink-0 items-center gap-2"><button type="button" onClick={() => updateFinanceRecurrence(recurrence.id, { active: !recurrence.active })} className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${recurrence.active ? "bg-success-soft text-success" : "bg-surface-muted text-muted-foreground"}`}>{recurrence.active ? "Ativa" : "Pausada"}</button><button type="button" onClick={() => deleteFinanceRecurrence(recurrence.id)} aria-label={`Excluir recorrência ${recurrence.description}`} className="rounded-lg p-1 text-muted-foreground hover:text-danger"><Trash2 className="size-3.5" /></button></div></div>)}</div> : <EmptyMessage text="Nenhuma recorrência programada." />}
          </section>

          <section className="surface-card min-w-0 p-5 sm:p-6">
            <div><h2 className="flex items-center gap-2 text-lg font-semibold"><Target className="size-4 text-accent" /> Metas financeiras</h2><p className="mt-1 text-xs text-muted-foreground">Acompanhe objetivos de economia ou reserva.</p></div>
            <form onSubmit={submitGoal} className="mt-4 grid gap-2 sm:grid-cols-2"><input required value={goalName} onChange={(event) => setGoalName(event.target.value)} placeholder="Nome da meta" className="h-10 min-w-0 rounded-xl border border-border bg-background px-3 text-sm" /><input required type="number" min="0.01" step="0.01" value={goalTarget} onChange={(event) => setGoalTarget(event.target.value)} placeholder="Valor desejado" className="h-10 min-w-0 rounded-xl border border-border bg-background px-3 text-sm" /><input type="number" min="0" step="0.01" value={goalCurrent} onChange={(event) => setGoalCurrent(event.target.value)} placeholder="Já guardado" className="h-10 min-w-0 rounded-xl border border-border bg-background px-3 text-sm" /><Button type="submit" className="h-10 rounded-xl bg-ink text-xs text-ink-foreground"><Plus className="mr-1 size-3.5" /> Criar meta</Button></form>
            {data.financeGoals.length ? <div className="mt-4 space-y-3">{data.financeGoals.map((goal) => { const percentage = Math.min(100, (goal.currentAmount / goal.targetAmount) * 100); return <div key={goal.id} className="rounded-2xl border border-border p-4"><div className="flex items-start justify-between gap-3"><div><p className="text-sm font-semibold">{goal.name}</p><p className="mt-1 text-[11px] text-muted-foreground">{visibleFinancialValue(goal.currentAmount)} de {visibleFinancialValue(goal.targetAmount)}</p></div><button type="button" onClick={() => deleteFinanceGoal(goal.id)} aria-label={`Excluir meta ${goal.name}`} className="rounded-lg p-1 text-muted-foreground hover:text-danger"><Trash2 className="size-3.5" /></button></div><div className="mt-3 h-2 overflow-hidden rounded-full bg-secondary"><div className="h-full rounded-full bg-accent" style={{ width: `${percentage}%` }} /></div><div className="mt-3 flex items-center justify-between gap-3"><span className="text-[10px] text-muted-foreground">Faltam {visibleFinancialValue(Math.max(0, goal.targetAmount - goal.currentAmount))}</span><button type="button" onClick={() => { const contribution = Number(window.prompt("Quanto deseja adicionar à meta?", "0")); if (Number.isFinite(contribution) && contribution > 0) updateFinanceGoal(goal.id, { currentAmount: goal.currentAmount + contribution }); }} className="text-[10px] font-semibold text-accent">Adicionar valor</button></div></div>; })}</div> : <EmptyMessage text="Crie uma meta para acompanhar seu progresso." />}
          </section>

          <section className="surface-card min-w-0 p-5 sm:p-6">
            <div><h2 className="text-lg font-semibold">Categorias</h2><p className="mt-1 text-xs text-muted-foreground">Organize receitas, despesas e limites mensais.</p></div>
            <form onSubmit={submitCategory} className="mt-4 grid gap-2 sm:grid-cols-[1fr_140px_auto]"><input required value={categoryName} onChange={(event) => setCategoryName(event.target.value)} placeholder="Nova categoria" className="h-10 min-w-0 rounded-xl border border-border bg-background px-3 text-sm" /><select value={categoryType} onChange={(event) => setCategoryType(event.target.value as TxType | "both")} className="h-10 rounded-xl border border-border bg-background px-3 text-sm"><option value="expense">Despesa</option><option value="income">Receita</option><option value="both">Ambos</option></select><Button type="submit" className="h-10 rounded-xl bg-ink text-xs text-ink-foreground"><Plus className="mr-1 size-3.5" /> Adicionar</Button></form>
            <div className="mt-4 flex flex-wrap gap-2">{data.financeCategories.map((category) => <span key={category.id} className="inline-flex items-center gap-2 rounded-full border border-border px-3 py-1.5 text-xs"><span className="size-2 rounded-full" style={{ background: category.color }} />{category.name}<button type="button" onClick={() => { if (window.confirm(`Remover categoria ${category.name}? Os lançamentos preservam o nome.`)) deleteFinanceCategory(category.id); }} aria-label={`Remover categoria ${category.name}`} className="text-muted-foreground hover:text-danger"><Trash2 className="size-3" /></button></span>)}</div>
          </section>
        </div>
      ) : null}

      <Dialog open={Boolean(editingTransaction)} onOpenChange={(open) => !open && setEditingTransaction(null)}>
        <DialogContent className="max-w-lg rounded-3xl border border-border bg-card p-6">
          <DialogHeader>
            <DialogTitle>Editar lançamento</DialogTitle>
            <DialogDescription>Atualize os dados do lançamento; o histórico do cliente e do projeto será mantido.</DialogDescription>
          </DialogHeader>
          <form onSubmit={submitTransactionEdit} className="space-y-3">
            <label className="block space-y-1 text-xs font-medium">Descrição<input required value={transactionDraft.description} onChange={(event) => setTransactionDraft({ ...transactionDraft, description: event.target.value })} className="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm" /></label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block space-y-1 text-xs font-medium">Tipo<select value={transactionDraft.type} onChange={(event) => setTransactionDraft({ ...transactionDraft, type: event.target.value as TxType })} className="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm"><option value="income">Receita</option><option value="expense">Despesa</option></select></label>
              <label className="block space-y-1 text-xs font-medium">Valor<input required type="number" min="0.01" step="0.01" value={transactionDraft.amount} onChange={(event) => setTransactionDraft({ ...transactionDraft, amount: event.target.value })} className="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm" /></label>
            </div>
            <label className="block space-y-1 text-xs font-medium">Categoria<input value={transactionDraft.category} onChange={(event) => setTransactionDraft({ ...transactionDraft, category: event.target.value })} className="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm" /></label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block space-y-1 text-xs font-medium">Data<input required type="date" value={transactionDraft.date} onChange={(event) => setTransactionDraft({ ...transactionDraft, date: event.target.value })} className="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm" /></label>
              <label className="block space-y-1 text-xs font-medium">Vencimento<input type="date" value={transactionDraft.dueDate} onChange={(event) => setTransactionDraft({ ...transactionDraft, dueDate: event.target.value })} className="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm" /></label>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block space-y-1 text-xs font-medium">Status<select value={transactionDraft.status} onChange={(event) => setTransactionDraft({ ...transactionDraft, status: event.target.value as "pending" | "paid" })} className="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm"><option value="pending">Pendente</option><option value="paid">Pago</option></select></label>
              <label className="block space-y-1 text-xs font-medium">Conta<select value={transactionDraft.accountId} onChange={(event) => setTransactionDraft({ ...transactionDraft, accountId: event.target.value })} disabled={Boolean(editingTransaction?.cardId && transactionDraft.type === "expense")} className="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm"><option value="">Sem conta vinculada</option>{data.financeAccounts.filter((account) => account.type !== "credit_card").map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}</select></label>
            </div>
            <DialogFooter className="pt-2"><Button type="button" variant="outline" onClick={() => setEditingTransaction(null)}>Cancelar</Button><Button type="submit" className="bg-ink text-ink-foreground">Salvar lançamento</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(editingAccount)} onOpenChange={(open) => !open && setEditingAccount(null)}>
        <DialogContent className="max-w-md rounded-3xl border border-border bg-card p-6">
          <DialogHeader><DialogTitle>Editar conta</DialogTitle><DialogDescription>O saldo atual será recalculado com o novo saldo inicial.</DialogDescription></DialogHeader>
          <form onSubmit={submitAccountEdit} className="space-y-3">
            <label className="block space-y-1 text-xs font-medium">Nome<input required value={accountDraft.name} onChange={(event) => setAccountDraft({ ...accountDraft, name: event.target.value })} className="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm" /></label>
            <label className="block space-y-1 text-xs font-medium">Saldo inicial<input type="number" step="0.01" value={accountDraft.openingBalance} onChange={(event) => setAccountDraft({ ...accountDraft, openingBalance: event.target.value })} className="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm" /></label>
            <DialogFooter className="pt-2"><Button type="button" variant="outline" onClick={() => setEditingAccount(null)}>Cancelar</Button><Button type="submit" className="bg-ink text-ink-foreground">Salvar conta</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(editingCard)} onOpenChange={(open) => !open && setEditingCard(null)}>
        <DialogContent className="max-w-md rounded-3xl border border-border bg-card p-6">
          <DialogHeader><DialogTitle>Editar cartão</DialogTitle><DialogDescription>Atualize limite, fechamento e vencimento da fatura.</DialogDescription></DialogHeader>
          <form onSubmit={submitCardEdit} className="space-y-3">
            <label className="block space-y-1 text-xs font-medium">Nome<input required value={cardDraft.name} onChange={(event) => setCardDraft({ ...cardDraft, name: event.target.value })} className="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm" /></label>
            <label className="block space-y-1 text-xs font-medium">Limite<input required type="number" min="1" step="0.01" value={cardDraft.limit} onChange={(event) => setCardDraft({ ...cardDraft, limit: event.target.value })} className="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm" /></label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1 text-xs font-medium">Fecha no dia<input type="number" min="1" max="31" value={cardDraft.closingDay} onChange={(event) => setCardDraft({ ...cardDraft, closingDay: event.target.value })} className="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm" /></label>
              <label className="block space-y-1 text-xs font-medium">Vence no dia<input type="number" min="1" max="31" value={cardDraft.dueDay} onChange={(event) => setCardDraft({ ...cardDraft, dueDay: event.target.value })} className="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm" /></label>
            </div>
            <DialogFooter className="pt-2"><Button type="button" variant="outline" onClick={() => setEditingCard(null)}>Cancelar</Button><Button type="submit" className="bg-ink text-ink-foreground">Salvar cartão</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function MetricCard({ label, value, icon, accent = false }: { label: string; value: string; icon: ReactNode; accent?: boolean }) {
  return <div className={`surface-card min-w-0 p-4 sm:p-5 ${accent ? "bg-ink text-ink-foreground" : ""}`}><div className="flex items-center justify-between gap-2"><span className={`text-xs font-medium ${accent ? "text-ink-foreground/70" : "text-muted-foreground"}`}>{label}</span><span className={accent ? "text-accent" : "text-muted-foreground"}>{icon}</span></div><p className="numeric mt-3 break-words text-2xl font-bold tracking-tight sm:text-3xl">{value}</p></div>;
}

function EmptyMessage({ text }: { text: string }) {
  return <p className="py-7 text-center text-xs text-muted-foreground">{text}</p>;
}
