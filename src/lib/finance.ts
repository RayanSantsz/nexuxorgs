import { effectiveTransactionStatus, todayISO } from "./format";
import type { AppData, FinanceFrequency, FinanceRecurrence, Transaction } from "./types";

export interface FinanceSummary {
  incomeReceived: number;
  expensesPaid: number;
  net: number;
  receivable: number;
  payable: number;
  overdueReceivable: number;
  overduePayable: number;
}

export function getFinanceSummary(
  data: AppData,
  startDate?: string,
  endDate?: string,
  today = todayISO(),
): FinanceSummary {
  const inRange = (transaction: Transaction) => {
    const effectiveDate =
      transaction.status === "paid" ? transaction.date : transaction.dueDate || transaction.date;
    return (!startDate || effectiveDate >= startDate) && (!endDate || effectiveDate <= endDate);
  };
  const transactions = data.transactions.filter(inRange);
  const incomeReceived = transactions
    .filter((item) => item.type === "income" && item.status === "paid")
    .reduce((sum, item) => sum + item.amount, 0);
  const expensesPaid = transactions
    .filter((item) => item.type === "expense" && item.status === "paid")
    .reduce((sum, item) => sum + item.amount, 0);
  const receivableTransactions = transactions.filter(
    (item) => item.type === "income" && item.status !== "paid",
  );
  const payableTransactions = transactions.filter(
    (item) => item.type === "expense" && item.status !== "paid",
  );
  return {
    incomeReceived,
    expensesPaid,
    net: incomeReceived - expensesPaid,
    receivable: receivableTransactions.reduce((sum, item) => sum + item.amount, 0),
    payable: payableTransactions.reduce((sum, item) => sum + item.amount, 0),
    overdueReceivable: receivableTransactions
      .filter((item) => effectiveTransactionStatus(item, today) === "overdue")
      .reduce((sum, item) => sum + item.amount, 0),
    overduePayable: payableTransactions
      .filter((item) => effectiveTransactionStatus(item, today) === "overdue")
      .reduce((sum, item) => sum + item.amount, 0),
  };
}

export function financeAccountBalances(data: AppData): Map<string, number> {
  const balances = new Map(
    data.financeAccounts.map((account) => [account.id, account.openingBalance]),
  );
  for (const transaction of data.transactions) {
    if (transaction.status !== "paid") continue;
    if (transaction.accountId && balances.has(transaction.accountId)) {
      const sign = transaction.type === "income" ? 1 : -1;
      balances.set(
        transaction.accountId,
        (balances.get(transaction.accountId) || 0) + sign * transaction.amount,
      );
    }
    if (transaction.type === "expense" && transaction.cardId) {
      const card = data.financeCards.find((item) => item.id === transaction.cardId);
      if (card && balances.has(card.accountId)) {
        balances.set(card.accountId, (balances.get(card.accountId) || 0) - transaction.amount);
      }
    }
  }
  for (const transfer of data.financeTransfers) {
    if (transfer.date > todayISO()) continue;
    if (transfer.fromAccountId && balances.has(transfer.fromAccountId)) {
      balances.set(
        transfer.fromAccountId,
        (balances.get(transfer.fromAccountId) || 0) - transfer.amount,
      );
    }
    if (transfer.toAccountId && balances.has(transfer.toAccountId)) {
      balances.set(
        transfer.toAccountId,
        (balances.get(transfer.toAccountId) || 0) + transfer.amount,
      );
    }
  }
  return balances;
}

export function portfolioReceivableAmount(
  price: number,
  transactions: Transaction[],
  projectId: string,
  showcaseId?: string,
): number {
  const alreadyLaunched = transactions
    .filter((transaction) => transaction.projectId === projectId && transaction.type === "income")
    .filter(
      (transaction) =>
        showcaseId === undefined ||
        transaction.showcaseId !== showcaseId ||
        transaction.status === "paid",
    )
    .reduce((sum, transaction) => sum + transaction.amount, 0);
  return Math.max(0, Math.max(0, Number(price) || 0) - alreadyLaunched);
}

export interface MaterializedRecurrences {
  transactions: Transaction[];
  recurrences: FinanceRecurrence[];
  /** Alias used when feeding the materialized result back into AppData. */
  financeRecurrences: FinanceRecurrence[];
  generated: number;
  changed: boolean;
}

export function materializeRecurringTransactions(
  data: Pick<
    AppData,
    "transactions" | "financeRecurrences" | "clients" | "projects" | "financeAccounts"
  >,
  today = todayISO(),
): MaterializedRecurrences {
  let generated = 0;
  let changed = false;
  const transactions = [...data.transactions];
  const recurrences = data.financeRecurrences.map((recurrence) => {
    if (!recurrence.active) return recurrence;
    let nextDate = recurrence.nextDate;
    let occurrences = 0;
    while (nextDate <= today && occurrences < 36) {
      const exists = transactions.some(
        (transaction) =>
          transaction.recurrenceId === recurrence.id && transaction.date === nextDate,
      );
      if (!exists) {
        const client = recurrence.clientId
          ? data.clients.find((item) => item.id === recurrence.clientId)
          : undefined;
        const project = recurrence.projectId
          ? data.projects.find((item) => item.id === recurrence.projectId)
          : undefined;
        const account = recurrence.accountId
          ? data.financeAccounts.find((item) => item.id === recurrence.accountId)
          : undefined;
        transactions.unshift({
          id: `rec-${recurrence.id}-${nextDate}`,
          description: recurrence.description,
          category: recurrence.category,
          categoryId: recurrence.categoryId,
          accountId: recurrence.accountId,
          accountName: account?.name,
          clientId: recurrence.clientId,
          clientName: client?.company || client?.name,
          projectId: recurrence.projectId,
          projectName: project?.name,
          date: nextDate,
          dueDate: nextDate,
          amount: recurrence.amount,
          type: recurrence.type,
          status: "pending",
          recurrenceId: recurrence.id,
          origin: "recurring",
        });
        generated += 1;
      }
      nextDate = advanceFinanceDate(nextDate, recurrence.frequency);
      occurrences += 1;
    }
    if (nextDate !== recurrence.nextDate) changed = true;
    return nextDate === recurrence.nextDate ? recurrence : { ...recurrence, nextDate };
  });
  return { transactions, recurrences, financeRecurrences: recurrences, generated, changed };
}

/** Split an installment plan in cents so every row sums back to the entered total. */
export function splitInstallments(total: number, count: number): number[] {
  const safeCount = Math.max(1, Math.min(60, Math.floor(count)));
  const totalCents = Math.round(Math.max(0, total) * 100);
  const base = Math.floor(totalCents / safeCount);
  const remainder = totalCents - base * safeCount;
  return Array.from(
    { length: safeCount },
    (_, index) => (base + (index < remainder ? 1 : 0)) / 100,
  );
}

export function nextFinanceDayDate(day: number, today = todayISO()): string {
  const [yearValue, monthValue, dayValue] = today.split("-").map(Number);
  const year = yearValue || 2000;
  const month = monthValue || 1;
  const currentDay = dayValue || 1;
  const targetMonth = currentDay <= day ? month : month + 1;
  const first = new Date(year, targetMonth - 1, 1);
  const lastDay = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const safeDay = Math.min(Math.max(1, Math.floor(day)), lastDay);
  return `${first.getFullYear()}-${String(first.getMonth() + 1).padStart(2, "0")}-${String(safeDay).padStart(2, "0")}`;
}

export function advanceFinanceDate(date: string, frequency: FinanceFrequency): string {
  const value = new Date(`${date.slice(0, 10)}T12:00:00`);
  if (frequency === "weekly") value.setDate(value.getDate() + 7);
  else if (frequency === "yearly") value.setFullYear(value.getFullYear() + 1);
  else {
    const day = value.getDate();
    value.setDate(1);
    value.setMonth(value.getMonth() + 1);
    const lastDay = new Date(value.getFullYear(), value.getMonth() + 1, 0).getDate();
    value.setDate(Math.min(day, lastDay));
  }
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`;
}

export function monthRange(month: string) {
  const [year, monthNumber] = month.split("-").map(Number);
  const lastDay = new Date(year || 2000, monthNumber || 1, 0).getDate();
  return { start: `${month}-01`, end: `${month}-${String(lastDay).padStart(2, "0")}` };
}
