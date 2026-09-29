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
  events: [],
  activity: [],
  files: [],
  showcase: [],
};
