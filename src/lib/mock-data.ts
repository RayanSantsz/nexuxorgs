import {
  DEFAULT_BUDGET_PRICING_RULES,
  DEFAULT_CONTRACT_TEMPLATE,
  DEFAULT_SERVICE_CATALOG,
  type AppData,
} from "./types";
import { AGENT_CATALOG } from "./agents/catalog";
import { DEFAULT_AGENT_POLICY } from "./agents/model";

const INITIAL_AGENT_TIME = "1970-01-01T00:00:00.000Z";

/** Empty workspace defaults. Demo records are intentionally not shipped. */
export const EMPTY_DATA: AppData = {
  officeRuns: [],
  agentDefinitions: [],
  agentPlans: [],
  agentTasks: [],
  agentExecutions: [],
  agentApprovals: [],
  agentEvents: [],
  agentStates: AGENT_CATALOG.map((agent) => ({
    id: `agent-state:${agent.id}`,
    agentId: agent.id,
    status: "sleeping",
    lastTransitionAt: INITIAL_AGENT_TIME,
    updatedAt: INITIAL_AGENT_TIME,
  })),
  agentMeetings: [],
  agentPolicies: [DEFAULT_AGENT_POLICY],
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
