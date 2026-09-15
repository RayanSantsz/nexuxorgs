export type ID = string;

export type ProjectStatus = "planning" | "in_progress" | "review" | "blocked" | "completed";
export type TaskStatus = "backlog" | "todo" | "in_progress" | "review" | "done";
export type Priority = "low" | "medium" | "high";
export type TxType = "income" | "expense";
export type TxStatus = "paid" | "pending" | "overdue";
export type ProspectStage =
  "new" | "researching" | "contacted" | "responded" | "qualified" | "proposal" | "won" | "lost";
export type BusinessDocumentType = "budget" | "proposal" | "contract";
export type BudgetUnit = "unit" | "hour" | "day" | "week" | "month";
export type BudgetCategory = "frontend" | "backend" | "automation" | "design" | "strategy";
export type BudgetComplexity = "simple" | "medium" | "complex";

export interface BudgetFixedCost {
  id: ID;
  name: string;
  amount: number;
}

export interface BudgetPricingRules {
  hourlyRates: Record<BudgetCategory, number>;
  complexityMultipliers: Record<BudgetComplexity, number>;
  urgencyPercent: number;
  includedRevisions: number;
  plannedRevisions: number;
  extraRevisionHours: number;
  extraRevisionRate: number;
  fixedCosts: BudgetFixedCost[];
  safetyMarginPercent: number;
  discount: number;
  taxPercent: number;
  taxNote: string;
}

export interface Client {
  id: ID;
  name: string;
  company: string;
  email: string;
  phone: string;
  createdAt: string;
}

/** CRM-owned fields for a prospect. Google Places content is resolved on demand by placeId. */
export interface Prospect {
  id: ID;
  placeId: string;
  stage: ProspectStage;
  notes: string;
  tags: string[];
  nextActionAt?: string | undefined;
  lastContactedAt?: string | undefined;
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
  complexity?: BudgetComplexity | undefined;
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
  clientId: ID;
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
}

export interface AppData {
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
  events: CalendarEvent[];
  activity: ActivityEntry[];
  files: FileItem[];
  showcase: ShowcaseProject[];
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
  complexityMultipliers: { simple: 1, medium: 1.15, complex: 1.35 },
  urgencyPercent: 0,
  includedRevisions: 2,
  plannedRevisions: 2,
  extraRevisionHours: 2,
  extraRevisionRate: 150,
  fixedCosts: [],
  safetyMarginPercent: 10,
  discount: 0,
  taxPercent: 0,
  taxNote: "",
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
