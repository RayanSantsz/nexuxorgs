const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");
const ts = require("typescript");

const source = fs.readFileSync(path.join(__dirname, "../src/lib/finance.ts"), "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const exported = {};
vm.runInNewContext(compiled, {
  exports: exported,
  require: (name) => {
    if (name === "./format") {
      return {
        effectiveTransactionStatus: (transaction, today) =>
          transaction.status === "paid"
            ? "paid"
            : transaction.status === "overdue" || (transaction.dueDate && transaction.dueDate < today)
              ? "overdue"
              : transaction.status,
        todayISO: () => "2026-09-30",
      };
    }
    throw new Error(`Unexpected import: ${name}`);
  },
});

const { advanceFinanceDate, financeAccountBalances, getFinanceSummary, materializeRecurringTransactions,
  nextFinanceDayDate, portfolioReceivableAmount, splitInstallments } = exported;

function workspace(patch = {}) {
  return {
    transactions: [],
    financeAccounts: [],
    financeCards: [],
    financeTransfers: [],
    financeRecurrences: [],
    clients: [],
    projects: [],
    ...patch,
  };
}

test("o resumo separa recebido/pago de valores previstos e vencidos pelo vencimento", () => {
  const data = workspace({
    transactions: [
      { id: "received", type: "income", amount: 500, date: "2026-09-02", status: "paid" },
      { id: "receivable", type: "income", amount: 200, date: "2026-08-01", dueDate: "2026-09-30", status: "pending" },
      { id: "overdue", type: "expense", amount: 75, date: "2026-08-01", dueDate: "2026-09-01", status: "pending" },
      { id: "paid-expense", type: "expense", amount: 100, date: "2026-09-04", status: "paid" },
      { id: "next-month", type: "expense", amount: 80, date: "2026-08-01", dueDate: "2026-10-02", status: "pending" },
    ],
  });
  const summary = getFinanceSummary(data, "2026-09-01", "2026-09-30", "2026-09-30");
  assert.equal(summary.incomeReceived, 500);
  assert.equal(summary.expensesPaid, 100);
  assert.equal(summary.receivable, 200);
  assert.equal(summary.payable, 75);
  assert.equal(summary.overduePayable, 75);
});

test("pendências não alteram saldos, cartão representa dívida e transferências não são despesas", () => {
  const data = workspace({
    financeAccounts: [
      { id: "cash", openingBalance: 100 },
      { id: "card-account", openingBalance: 0 },
    ],
    financeCards: [{ id: "card", accountId: "card-account" }],
    transactions: [
      { id: "pending", accountId: "cash", type: "expense", amount: 500, status: "pending" },
      { id: "paid-expense", accountId: "cash", type: "expense", amount: 10, status: "paid" },
      { id: "paid-income", accountId: "cash", type: "income", amount: 20, status: "paid" },
      { id: "card-expense", cardId: "card", type: "expense", amount: 30, status: "paid" },
    ],
    financeTransfers: [
      { id: "paid-transfer", fromAccountId: "cash", toAccountId: "card-account", amount: 25, date: "2026-09-01" },
      { id: "future-transfer", fromAccountId: "cash", toAccountId: "card-account", amount: 40, date: "2026-10-01" },
    ],
  });
  const balances = financeAccountBalances(data);
  assert.equal(balances.get("cash"), 85);
  assert.equal(balances.get("card-account"), -5);
});

test("parcelas são distribuídas em centavos e somam o total exato", () => {
  assert.deepEqual(Array.from(splitInstallments(100, 3)), [33.34, 33.33, 33.33]);
  assert.equal(Math.round(splitInstallments(99.99, 60).reduce((sum, amount) => sum + amount, 0) * 100), 9999);
});

test("datas mensais preservam o último dia válido e calculam próximo vencimento", () => {
  assert.equal(advanceFinanceDate("2026-01-31", "monthly"), "2026-02-28");
  assert.equal(nextFinanceDayDate(5, "2026-09-30"), "2026-10-05");
  assert.equal(nextFinanceDayDate(31, "2026-09-10"), "2026-09-30");
});

test("previsão do portfólio desconta receitas já lançadas sem ultrapassar zero", () => {
  const transactions = [
    { id: "manual-pending", projectId: "project", type: "income", amount: 200, status: "pending" },
    { id: "showcase-pending", projectId: "project", type: "income", amount: 300, status: "pending", showcaseId: "showcase" },
    { id: "expense", projectId: "project", type: "expense", amount: 900, status: "paid" },
  ];
  assert.equal(portfolioReceivableAmount(1000, transactions, "project"), 500);
  assert.equal(portfolioReceivableAmount(1000, transactions, "project", "showcase"), 800);
  assert.equal(portfolioReceivableAmount(100, transactions, "project", "showcase"), 0);
});

test("recorrências criam pendências uma vez, avançam o cursor e preservam vínculos", () => {
  const recurrence = {
    id: "rent", description: "Aluguel", category: "Moradia", amount: 1200, type: "expense",
    frequency: "monthly", nextDate: "2026-08-01", active: true, clientId: "client", projectId: "project", accountId: "cash",
  };
  const data = workspace({
    financeRecurrences: [recurrence],
    clients: [{ id: "client", name: "Ana", company: "Casa" }],
    projects: [{ id: "project", name: "Imóvel" }],
    financeAccounts: [{ id: "cash", name: "Conta" }],
  });
  const first = materializeRecurringTransactions(data, "2026-09-30");
  assert.equal(first.generated, 2);
  assert.equal(first.recurrences[0].nextDate, "2026-10-01");
  assert.equal(first.transactions[0].status, "pending");
  assert.equal(first.transactions[0].clientName, "Casa");
  assert.equal(first.transactions[0].projectName, "Imóvel");
  assert.equal(first.transactions[0].accountName, "Conta");
  const second = materializeRecurringTransactions({ ...data, ...first }, "2026-09-30");
  assert.equal(second.generated, 0);
  assert.equal(second.transactions.length, first.transactions.length);
  assert.equal(second.changed, false);
});
