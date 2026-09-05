import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { buildMockData } from "./mock-data";
import type {
  ActivityEntry,
  AppData,
  CalendarEvent,
  Client,
  Project,
  Task,
  TaskStatus,
  Transaction,
} from "./types";

const uid = () => Math.random().toString(36).slice(2, 10);

interface StoreValue {
  data: AppData;
  addClient: (c: Omit<Client, "id" | "createdAt">) => void;
  addProject: (p: Omit<Project, "id" | "members">) => void;
  addTask: (t: Pick<Task, "title" | "projectId" | "priority" | "dueDate"> & Partial<Task>) => void;
  addTransaction: (t: Omit<Transaction, "id">) => void;
  addEvent: (e: Omit<CalendarEvent, "id">) => void;
  updateTask: (id: string, patch: Partial<Task>) => void;
  moveTask: (id: string, status: TaskStatus) => void;
  toggleTaskDone: (id: string) => void;
  deleteTask: (id: string) => void;
  addComment: (taskId: string, body: string) => void;
  toggleChecklist: (taskId: string, itemId: string) => void;
  markTransactionPaid: (id: string) => void;
}

const StoreContext = createContext<StoreValue | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(() => buildMockData());

  const value = useMemo<StoreValue>(() => {
    const log = (entry: Omit<ActivityEntry, "id" | "createdAt">) => (d: AppData): AppData => ({
      ...d,
      activity: [{ ...entry, id: uid(), createdAt: new Date().toISOString() }, ...d.activity],
    });

    return {
      data,
      addClient: (c) =>
        setData((d) =>
          log({ actor: "You", action: "added client", target: c.name, kind: "client" })({
            ...d,
            clients: [{ ...c, id: uid(), createdAt: new Date().toISOString() }, ...d.clients],
          }),
        ),
      addProject: (p) =>
        setData((d) =>
          log({ actor: "You", action: "created", target: p.name, kind: "project" })({
            ...d,
            projects: [{ ...p, id: uid(), members: ["RS"] }, ...d.projects],
          }),
        ),
      addTask: (t) =>
        setData((d) =>
          log({ actor: "You", action: "created task", target: t.title, kind: "task" })({
            ...d,
            tasks: [
              {
                status: "todo",
                assignee: "Rayan Santos",
                checklist: [],
                comments: [],
                attachments: [],
                createdAt: new Date().toISOString(),
                ...t,
                id: uid(),
              } as Task,
              ...d.tasks,
            ],
          }),
        ),
      addTransaction: (t) =>
        setData((d) =>
          log({
            actor: t.type === "income" ? "Payment" : "Expense",
            action: t.type === "income" ? "recorded" : "logged",
            target: t.description,
            kind: "payment",
          })({ ...d, transactions: [{ ...t, id: uid() }, ...d.transactions] }),
        ),
      addEvent: (e) => setData((d) => ({ ...d, events: [...d.events, { ...e, id: uid() }] })),
      updateTask: (id, patch) =>
        setData((d) => ({
          ...d,
          tasks: d.tasks.map((x) => (x.id === id ? { ...x, ...patch } : x)),
        })),
      moveTask: (id, status) =>
        setData((d) => {
          const task = d.tasks.find((x) => x.id === id);
          const next = {
            ...d,
            tasks: d.tasks.map((x) => (x.id === id ? { ...x, status } : x)),
          };
          return task
            ? log({
                actor: "You",
                action: status === "done" ? "completed" : "moved",
                target: status === "done" ? task.title : `${task.title} to ${status.replace("_", " ")}`,
                kind: "task",
              })(next)
            : next;
        }),
      toggleTaskDone: (id) =>
        setData((d) => {
          const task = d.tasks.find((x) => x.id === id);
          if (!task) return d;
          const status: TaskStatus = task.status === "done" ? "todo" : "done";
          const next = {
            ...d,
            tasks: d.tasks.map((x) => (x.id === id ? { ...x, status } : x)),
          };
          return status === "done"
            ? log({ actor: "You", action: "completed", target: task.title, kind: "task" })(next)
            : next;
        }),
      deleteTask: (id) => setData((d) => ({ ...d, tasks: d.tasks.filter((x) => x.id !== id) })),
      addComment: (taskId, body) =>
        setData((d) => ({
          ...d,
          tasks: d.tasks.map((x) =>
            x.id === taskId
              ? {
                  ...x,
                  comments: [
                    ...x.comments,
                    { id: uid(), author: "Rayan Santos", body, createdAt: new Date().toISOString() },
                  ],
                }
              : x,
          ),
        })),
      toggleChecklist: (taskId, itemId) =>
        setData((d) => ({
          ...d,
          tasks: d.tasks.map((x) =>
            x.id === taskId
              ? {
                  ...x,
                  checklist: x.checklist.map((c) =>
                    c.id === itemId ? { ...c, done: !c.done } : c,
                  ),
                }
              : x,
          ),
        })),
      markTransactionPaid: (id) =>
        setData((d) => ({
          ...d,
          transactions: d.transactions.map((x) =>
            x.id === id ? { ...x, status: "paid" as const } : x,
          ),
        })),
    };
  }, [data]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}

/* ---------- derived helpers ---------- */

export function projectProgress(tasks: Task[], projectId: string) {
  const list = tasks.filter((t) => t.projectId === projectId);
  if (!list.length) return 0;
  return Math.round((list.filter((t) => t.status === "done").length / list.length) * 100);
}

export function useMetrics() {
  const { data } = useStore();
  return useMemo(() => {
    const income = data.transactions.filter((t) => t.type === "income");
    const expenses = data.transactions.filter((t) => t.type === "expense");
    const revenue = income.filter((t) => t.status === "paid").reduce((s, t) => s + t.amount, 0);
    const expenseTotal = expenses.reduce((s, t) => s + t.amount, 0);
    const outstanding = income
      .filter((t) => t.status !== "paid")
      .reduce((s, t) => s + t.amount, 0);
    const activeProjects = data.projects.filter((p) => p.status !== "completed");
    const openTasks = data.tasks.filter((t) => t.status !== "done");
    const today = new Date().toISOString().slice(0, 10);
    const overdueTasks = openTasks.filter((t) => t.dueDate < today);
    return {
      revenue,
      expenses: expenseTotal,
      profit: revenue - expenseTotal,
      outstanding,
      activeProjects,
      openTasks,
      overdueTasks,
      overdueInvoices: income.filter((t) => t.status === "overdue"),
    };
  }, [data]);
}
