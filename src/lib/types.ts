export type ID = string;

export type ProjectStatus = "planning" | "in_progress" | "review" | "blocked" | "completed";
export type TaskStatus = "backlog" | "todo" | "in_progress" | "review" | "done";
export type Priority = "low" | "medium" | "high";
export type TxType = "income" | "expense";
export type TxStatus = "paid" | "pending" | "overdue";

export interface Client {
  id: ID;
  name: string;
  company: string;
  email: string;
  phone: string;
  createdAt: string;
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
  description?: string;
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
  description?: string;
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
  clientId?: ID;
  projectId?: ID;
  date: string;
  dueDate?: string;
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
  clientId?: ID;
  projectId?: ID;
  kind: "meeting" | "review" | "delivery" | "focus";
}

export interface ActivityEntry {
  id: ID;
  actor: string;
  action: string;
  target: string;
  createdAt: string;
  kind: "task" | "file" | "payment" | "project" | "client";
}

export interface FileItem {
  id: ID;
  name: string;
  size: string;
  kind: string;
  projectId?: ID;
  uploadedAt: string;
}

export interface AppData {
  clients: Client[];
  projects: Project[];
  tasks: Task[];
  transactions: Transaction[];
  events: CalendarEvent[];
  activity: ActivityEntry[];
  files: FileItem[];
}
