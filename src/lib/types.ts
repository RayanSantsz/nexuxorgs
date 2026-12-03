export type ID = string;

export type ProjectStatus = "planning" | "in_progress" | "review" | "blocked" | "completed";
export type TaskStatus = "backlog" | "todo" | "in_progress" | "review" | "done";
export type Priority = "low" | "medium" | "high";
export type TxType = "income" | "expense";
export type TxStatus = "paid" | "pending" | "overdue";
export type FinanceAccountType = "checking" | "savings" | "cash" | "credit_card" | "other";
export type FinanceFrequency = "weekly" | "monthly" | "yearly";
export type ProspectStage =
  | "new"
  | "researching"
  | "qualified"
  | "contact_authorized"
  | "contacted"
  | "responded"
  | "demo"
  | "proposal"
  | "won"
  | "lost";

export type ProspectSource = "google_places" | "manual" | "import";
export type BusinessDocumentType = "budget" | "proposal" | "contract";
export type BudgetUnit = "unit" | "hour" | "day" | "week" | "month";
export type BudgetCategory = "frontend" | "backend" | "automation" | "design" | "strategy";

import type { GooglePlaceResult } from "./google-places";
import type {
  AgentApproval,
  AgentDefinition,
  AgentEvent,
  AgentExecution,
  AgentMeeting,
  AgentPlan,
  AgentPolicy,
  AgentState,
  AgentTask,
  OfficeRunStatus,
} from "./agents/model";

export interface BudgetPricingRules {
  hourlyRates: Record<BudgetCategory, number>;
}

export interface Client {
  id: ID;
  name: string;
  company: string;
  email: string;
  phone: string;
  createdAt: string;
  /** Identifies a client created automatically from this prospect. */
  sourceProspectId?: ID | undefined;
}

/** Imported Google Places details are kept with the opportunity for offline, cross-device use. */
export interface Prospect {
  id: ID;
  placeId: string;
  clientId?: ID | undefined;
  place?: GooglePlaceResult | undefined;
  stage: ProspectStage;
  notes: string;
  tags: string[];
  nextActionAt?: string | undefined;
  lastContactedAt?: string | undefined;
  /** Consent is required before any automated WhatsApp message. */
  consentStatus?: "unknown" | "granted" | "denied" | undefined;
  consentRecordedAt?: string | undefined;
  consentSource?: string | undefined;
  optOutAt?: string | undefined;
  /** Public preview reviewed for this opportunity. Never store credentials in it. */
  demoUrl?: string | undefined;
  /** Suggested service from the real service catalog; never an invented price. */
  suggestedServiceId?: ID | undefined;
  /** Provenance is shown separately from consent. */
  source?: ProspectSource | undefined;
  createdAt: string;
  updatedAt: string;
}

export interface MessageTemplate {
  id: ID;
  name: string;
  body: string;
  createdAt: string;
  updatedAt: string;
}

export interface BudgetItem {
  id: ID;
  description: string;
  quantity: number;
  unitPrice: number;
  unit?: BudgetUnit | undefined;
  category?: BudgetCategory | undefined;
}

export interface ServicePrice {
  id: ID;
  name: string;
  defaultPrice: number;
  unit?: BudgetUnit | undefined;
}

export interface BusinessDocument {
  id: ID;
  type: BusinessDocumentType;
  title: string;
  clientId?: ID | undefined;
  clientName: string;
  company: string;
  email: string;
  phone: string;
  projectName: string;
  items: BudgetItem[];
  discount: number;
  validUntil: string;
  paymentTerms: string;
  body: string;
  createdAt: string;
  updatedAt: string;
}

export interface Project {
  id: ID;
  name: string;
  clientId?: ID | undefined;
  clientName?: string | undefined;
  type: string;
  status: ProjectStatus;
  budget: number;
  startDate: string;
  dueDate: string;
  priority: Priority;
  members: string[];
  description?: string | undefined;
}

export interface ChecklistItem {
  id: ID;
  label: string;
  done: boolean;
}

export interface TaskComment {
  id: ID;
  author: string;
  body: string;
  createdAt: string;
}

export interface TaskAttachment {
  id: ID;
  name: string;
  size: string;
}

export interface Task {
  id: ID;
  title: string;
  description?: string | undefined;
  projectId: ID;
  status: TaskStatus;
  priority: Priority;
  dueDate: string;
  assignee: string;
  checklist: ChecklistItem[];
  comments: TaskComment[];
  attachments: TaskAttachment[];
  createdAt: string;
}

export interface Transaction {
  id: ID;
  description: string;
  category: string;
  clientId?: ID | undefined;
  projectId?: ID | undefined;
  date: string;
  dueDate?: string | undefined;
  amount: number;
  type: TxType;
  status: TxStatus;
  accountId?: ID | undefined;
  accountName?: string | undefined;
  cardId?: ID | undefined;
  clientName?: string | undefined;
  projectName?: string | undefined;
  categoryId?: ID | undefined;
  recurrenceId?: ID | undefined;
  installmentGroupId?: ID | undefined;
  installmentIndex?: number | undefined;
  installmentCount?: number | undefined;
  origin?: "manual" | "portfolio" | "recurring" | undefined;
  showcaseId?: ID | undefined;
}

export interface FinanceAccount {
  id: ID;
  name: string;
  type: FinanceAccountType;
  openingBalance: number;
  color: string;
  createdAt: string;
}

export interface FinanceCategory {
  id: ID;
  name: string;
  type: TxType | "both";
  color: string;
}

export interface FinanceBudget {
  id: ID;
  categoryId: ID;
  month: string;
  limit: number;
}

export interface FinanceCard {
  id: ID;
  accountId: ID;
  name: string;
  limit: number;
  closingDay: number;
  dueDay: number;
}

export interface FinanceRecurrence {
  id: ID;
  description: string;
  category: string;
  categoryId?: ID | undefined;
  accountId?: ID | undefined;
  clientId?: ID | undefined;
  projectId?: ID | undefined;
  amount: number;
  type: TxType;
  frequency: FinanceFrequency;
  nextDate: string;
  active: boolean;
}

export interface FinanceGoal {
  id: ID;
  name: string;
  targetAmount: number;
  currentAmount: number;
  dueDate?: string | undefined;
}

export interface FinanceTransfer {
  id: ID;
  fromAccountId?: ID | undefined;
  fromAccountName?: string | undefined;
  toAccountId?: ID | undefined;
  toAccountName?: string | undefined;
  amount: number;
  date: string;
  description: string;
}

export interface CalendarEvent {
  id: ID;
  title: string;
  date: string;
  time: string;
  durationMin: number;
  clientId?: ID | undefined;
  projectId?: ID | undefined;
  kind: "meeting" | "review" | "delivery" | "focus";
  googleEventId?: string | undefined;
  googleHtmlLink?: string | undefined;
}

export interface ActivityEntry {
  id: ID;
  actor: string;
  action: string;
  target: string;
  createdAt: string;
  kind: "task" | "file" | "payment" | "project" | "client" | "prospect" | "showcase" | "document";
}

export interface FileItem {
  id: ID;
  name: string;
  size: string;
  kind: string;
  projectId?: ID | undefined;
  uploadedAt: string;
}

export interface ShowcaseProject {
  id: ID;
  name: string;
  description: string;
  category: string;
  price: number;
  liveUrl?: string | undefined;
  repoUrl?: string | undefined;
  imageUrl?: string | undefined;
  technologies: string[];
  completedAt: string;
  featured?: boolean | undefined;
  projectId?: ID | undefined;
}

export interface AppData {
  officeRuns: OfficeRun[];
  agentDefinitions: AgentDefinition[];
  agentPlans: AgentPlan[];
  agentTasks: AgentTask[];
  agentExecutions: AgentExecution[];
  agentApprovals: AgentApproval[];
  agentEvents: AgentEvent[];
  agentStates: AgentState[];
  agentMeetings: AgentMeeting[];
  agentPolicies: AgentPolicy[];
  clients: Client[];
  prospects: Prospect[];
  messageTemplates: MessageTemplate[];
  serviceCatalog: ServicePrice[];
  budgetPricingRules: BudgetPricingRules;
  documents: BusinessDocument[];
  contractTemplate: string;
  projects: Project[];
  tasks: Task[];
  transactions: Transaction[];
  financeAccounts: FinanceAccount[];
  financeCategories: FinanceCategory[];
  financeBudgets: FinanceBudget[];
  financeCards: FinanceCard[];
  financeRecurrences: FinanceRecurrence[];
  financeGoals: FinanceGoal[];
  financeTransfers: FinanceTransfer[];
  events: CalendarEvent[];
  activity: ActivityEntry[];
  files: FileItem[];
  showcase: ShowcaseProject[];
}

/** Daily authorization record. A worker must still verify it before doing work. */
export interface OfficeRun {
  id: ID;
  day: string;
  startedAt: string;
  stoppedAt?: string | undefined;
  pausedAt?: string | undefined;
  resumedAt?: string | undefined;
  status: OfficeRunStatus;
  authorizedByUserId?: string | undefined;
  authorizedByName?: string | undefined;
  planId?: string | undefined;
  stopReason?: string | undefined;
}

export const DEFAULT_SERVICE_CATALOG: ServicePrice[] = [
  { id: "landing-page", name: "Landing page", defaultPrice: 2500, unit: "unit" },
  { id: "institutional-site", name: "Site institucional", defaultPrice: 4500, unit: "unit" },
  { id: "automation", name: "Automação", defaultPrice: 3200, unit: "unit" },
  { id: "maintenance", name: "Manutenção mensal", defaultPrice: 800, unit: "month" },
];

export const DEFAULT_BUDGET_PRICING_RULES: BudgetPricingRules = {
  hourlyRates: {
    frontend: 150,
    backend: 180,
    automation: 170,
    design: 130,
    strategy: 160,
  },
};

export const DEFAULT_CONTRACT_TEMPLATE = `NEXUS
CONTRATO DE PRESTAÇÃO DE SERVIÇOS

CONTRATANTE: {cliente}
EMPRESA: {empresa}
PROJETO/SERVIÇO: {projeto}
VALOR TOTAL: {valor}
FORMA DE PAGAMENTO: {forma_pagamento}
VALIDADE: {validade}

4. Multa por quebra de contrato

Caso qualquer das partes descumpra o combinado neste contrato e não resolva a pendência em até 5 (cinco) dias após aviso da outra parte, a parte responsável pagará à outra multa de 20% (vinte por cento) sobre o valor total do contrato.

Se a desistência for do(a) CONTRATANTE, o valor da entrada não será devolvido e será cobrado o valor proporcional ao serviço já executado. Se o abandono for do(a) CONTRATADO(A), os valores pagos que excederem o serviço já executado serão devolvidos ao(à) CONTRATANTE.

5. Propriedade e entrega

Após a quitação integral do valor, os arquivos, código-fonte e acessos referentes ao projeto serão entregues ao(à) CONTRATANTE. Até lá, permanecem sob responsabilidade do(a) CONTRATADO(A), que poderá disponibilizar apenas uma versão de demonstração.

6. Garantia

O(A) CONTRATADO(A) garante a correção gratuita de eventuais erros técnicos (bugs) por 30 (trinta) dias após a entrega. A garantia não inclui alterações de layout, novas funcionalidades ou problemas causados por terceiros.

E, por estarem de acordo, as partes assinam o presente contrato.

____________________________________________
CONTRATADO(A) — NEXUS

____________________________________________
CONTRATANTE`;
