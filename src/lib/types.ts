export type ID = string;

export type ProjectStatus = "planning" | "in_progress" | "review" | "blocked" | "completed";
export type TaskStatus = "backlog" | "todo" | "in_progress" | "review" | "done";
export type Priority = "low" | "medium" | "high";
export type TxType = "income" | "expense";
export type TxStatus = "paid" | "pending" | "overdue";
export type ProspectStage =
  "new" | "researching" | "contacted" | "responded" | "qualified" | "proposal" | "won" | "lost";
export type BusinessDocumentType = "budget" | "proposal" | "contract";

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
}

export interface ServicePrice {
  id: ID;
  name: string;
  defaultPrice: number;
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
  { id: "landing-page", name: "Landing page", defaultPrice: 2500 },
  { id: "institutional-site", name: "Site institucional", defaultPrice: 4500 },
  { id: "automation", name: "Automação", defaultPrice: 3200 },
  { id: "maintenance", name: "Manutenção mensal", defaultPrice: 800 },
];

export const DEFAULT_CONTRACT_TEMPLATE = `CONTRATO DE PRESTAÇÃO DE SERVIÇOS\n\nPelo presente instrumento, {empresa}, representada por {cliente}, doravante CONTRATANTE, e o profissional responsável pelo Nexus, doravante CONTRATADO, firmam este contrato para execução de {projeto}.\n\n1. OBJETO\nO CONTRATADO realizará os serviços descritos na proposta comercial apresentada à CONTRATANTE.\n\n2. INVESTIMENTO\nO valor total dos serviços é de {valor}, com pagamento em {forma_pagamento}.\n\n3. VALIDADE\nEsta proposta e suas condições são válidas até {validade}.\n\n4. ACEITE\nO início dos serviços depende da confirmação da CONTRATANTE e do primeiro pagamento, quando aplicável.`;
