import {
  DEFAULT_BUDGET_PRICING_RULES,
  DEFAULT_CONTRACT_TEMPLATE,
  DEFAULT_SERVICE_CATALOG,
  type AppData,
} from "./types";

/** Empty workspace defaults. Demo records are intentionally not shipped. */
export const EMPTY_DATA: AppData = {
  clients: [],
  prospects: [],
  messageTemplates: [],
  serviceCatalog: DEFAULT_SERVICE_CATALOG,
  budgetPricingRules: DEFAULT_BUDGET_PRICING_RULES,
  documents: [],
  contractTemplate: DEFAULT_CONTRACT_TEMPLATE,
  projects: [],
  tasks: [],
  transactions: [],
  financeAccounts: [],
  financeCategories: [
    { id: "income-general", name: "Outras receitas", type: "income", color: "#4a8063" },
    { id: "expense-housing", name: "Moradia", type: "expense", color: "#6f72a8" },
    { id: "expense-food", name: "Alimentação", type: "expense", color: "#d69a42" },
    { id: "expense-transport", name: "Transporte", type: "expense", color: "#508b9a" },
    { id: "expense-services", name: "Serviços", type: "expense", color: "#b26b58" },
    { id: "expense-general", name: "Outras despesas", type: "expense", color: "#777777" },
  ],
  financeBudgets: [],
  financeCards: [],
  financeRecurrences: [],
  financeGoals: [],
  financeTransfers: [],
  events: [],
  activity: [],
  files: [],
  showcase: [],
};
