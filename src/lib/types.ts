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

export const DEFAULT_CONTRACT_TEMPLATE = `NEXUS
Desenvolvimento de Sites e Sistemas de Automação

CONTRATO DE PRESTAÇÃO DE SERVIÇOS DE DESENVOLVIMENTO

Pelo presente instrumento particular, as partes abaixo identificadas têm, entre si, justo e contratado o seguinte:

CONTRATADO(A): _____________________________________________
____________________________________________, portador(a) do CPF nº ____________, residente em ____________________________________________, doravante denominado(a) CONTRATADO(A), atuando sob o nome fantasia "NEXUS".

CONTRATANTE: {cliente}
{empresa}, portador(a) do CPF/CNPJ nº ____________, residente/sediado(a) em ____________________________________________, doravante denominado(a) CONTRATANTE.

1. Objeto

O(A) CONTRATADO(A) prestará ao(à) CONTRATANTE serviço de desenvolvimento descrito a seguir:

Descrição do projeto/serviço: {projeto}
Principais funcionalidades/entregas: _____________________________________________
Qualquer funcionalidade ou entrega não descrita acima não faz parte deste contrato, salvo acordo por escrito entre as partes.

2. Prazo

O prazo estimado de entrega é de ____ (____) dias corridos, contado a partir do pagamento da entrada e do recebimento de todo material necessário. O prazo poderá ser prorrogado em caso de atraso do(a) CONTRATANTE no envio de informações ou materiais, pedidos de alteração de escopo ou força maior.

3. Valor e Forma de Pagamento

O valor total dos serviços é de {valor}, pago em {forma_pagamento}.

Pagamento via ____________ (PIX/transferência). Em caso de atraso, incidirá multa de 2% + juros de 1% ao mês sobre o valor em atraso.

4. Multa por Quebra de Contrato

Caso qualquer das partes descumpra o combinado neste contrato e não resolva a pendência em até 5 (cinco) dias após aviso da outra parte, a parte responsável pagará à outra multa de 20% (vinte por cento) sobre o valor total do contrato, além de:

Se a desistência for do(a) CONTRATANTE: o valor da entrada não será devolvido, e será cobrado o valor proporcional ao já executado;

Se o abandono for do(a) CONTRATADO(A): os valores pagos que excederem o já executado serão devolvidos ao(à) CONTRATANTE.

5. Propriedade e Entrega

Após a quitação integral do valor, os arquivos, código-fonte e acessos referentes ao projeto serão entregues ao(à) CONTRATANTE. Até lá, permanecem sob responsabilidade do(a) CONTRATADO(A), que poderá disponibilizar apenas versão de demonstração.

6. Garantia

O(A) CONTRATADO(A) garante correção gratuita de eventuais erros técnicos (bugs) por ____ (____) dias após a entrega, não incluindo alterações de layout, novas funcionalidades ou problemas causados por terceiros.

7. Disposições Gerais

Não há vínculo empregatício entre as partes. Fica eleito o foro da comarca de ____________________/____ para resolver eventuais dúvidas deste contrato.

E, por estarem de acordo, as partes assinam o presente contrato em 2 (duas) vias de igual teor.

____________________, ____ de ____________________ de 2026.

____________________________________________
CONTRATADO(A) — NEXUS

____________________________________________
CONTRATANTE`;
