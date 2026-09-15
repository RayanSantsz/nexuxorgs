import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { toast } from "sonner";
import { buildMockData, EMPTY_DATA } from "./mock-data";
import { isSupabaseConfigured, fetchRemoteAppData } from "./supabase";
import { useAuth } from "./auth-context";
import { effectiveTransactionStatus, todayISO } from "./format";
import { DEFAULT_BUDGET_PRICING_RULES } from "./types";
import type {
  ActivityEntry,
  AppData,
  CalendarEvent,
  Client,
  BusinessDocument,
  FileItem,
  MessageTemplate,
  Project,
  Prospect,
  ProspectStage,
  ServicePrice,
  BudgetUnit,
  BudgetPricingRules,
  ShowcaseProject,
  Task,
  TaskStatus,
  Transaction,
} from "./types";

const uid = () => {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return Math.random().toString(36).slice(2, 10);
};
const STORAGE_KEY = "nexus_business_os_data_v1";
const MAX_BACKUP_CHARS = 5_000_000;

const BUDGET_UNITS = new Set<BudgetUnit>(["unit", "hour", "day", "week", "month"]);

function normalizeBudgetUnit(value: unknown): BudgetUnit {
  return typeof value === "string" && BUDGET_UNITS.has(value as BudgetUnit)
    ? (value as BudgetUnit)
    : "unit";
}

function normalizeServiceCatalog(value: unknown): ServicePrice[] {
  if (!Array.isArray(value)) return EMPTY_DATA.serviceCatalog;
  return value
    .slice(0, 100)
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .map((item, index) => ({
      id:
        typeof item.id === "string" && item.id.trim().length <= 120
          ? item.id.trim()
          : `service-${index}`,
      name:
        typeof item.name === "string" && item.name.trim()
          ? item.name.trim().slice(0, 120)
          : `Serviço ${index + 1}`,
      defaultPrice:
        typeof item.defaultPrice === "number" && Number.isFinite(item.defaultPrice)
          ? Math.min(Math.max(0, item.defaultPrice), 1_000_000_000)
          : 0,
      unit: normalizeBudgetUnit(item.unit),
    }));
}

function normalizedNumber(value: unknown, fallback: number, max = 1_000_000_000) {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? Math.min(max, Math.max(0, parsed)) : fallback;
}

function normalizeBudgetPricingRules(value: unknown): BudgetPricingRules {
  const source = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const sourceRates =
    source.hourlyRates && typeof source.hourlyRates === "object"
      ? (source.hourlyRates as Record<string, unknown>)
      : {};
  const sourceMultipliers =
    source.complexityMultipliers && typeof source.complexityMultipliers === "object"
      ? (source.complexityMultipliers as Record<string, unknown>)
      : {};
  const fixedCosts = Array.isArray(source.fixedCosts)
    ? source.fixedCosts
        .slice(0, 100)
        .filter((cost): cost is Record<string, unknown> =>
          Boolean(cost && typeof cost === "object"),
        )
        .map((cost, index) => ({
          id:
            typeof cost.id === "string" && cost.id.trim().length <= 120
              ? cost.id.trim()
              : `fixed-cost-${index}`,
          name:
            typeof cost.name === "string" && cost.name.trim()
              ? cost.name.trim().slice(0, 120)
              : `Custo fixo ${index + 1}`,
          amount: normalizedNumber(cost.amount, 0),
        }))
    : [];

  return {
    hourlyRates: {
      frontend: normalizedNumber(
        sourceRates.frontend,
        DEFAULT_BUDGET_PRICING_RULES.hourlyRates.frontend,
      ),
      backend: normalizedNumber(
        sourceRates.backend,
        DEFAULT_BUDGET_PRICING_RULES.hourlyRates.backend,
      ),
      automation: normalizedNumber(
        sourceRates.automation,
        DEFAULT_BUDGET_PRICING_RULES.hourlyRates.automation,
      ),
      design: normalizedNumber(sourceRates.design, DEFAULT_BUDGET_PRICING_RULES.hourlyRates.design),
      strategy: normalizedNumber(
        sourceRates.strategy,
        DEFAULT_BUDGET_PRICING_RULES.hourlyRates.strategy,
      ),
    },
    complexityMultipliers: {
      simple: normalizedNumber(sourceMultipliers.simple, 1, 10),
      medium: normalizedNumber(sourceMultipliers.medium, 1.15, 10),
      complex: normalizedNumber(sourceMultipliers.complex, 1.35, 10),
    },
    urgencyPercent: normalizedNumber(source.urgencyPercent, 0, 100),
    includedRevisions: normalizedNumber(source.includedRevisions, 2, 100),
    plannedRevisions: normalizedNumber(source.plannedRevisions, 2, 100),
    extraRevisionHours: normalizedNumber(source.extraRevisionHours, 2, 1_000_000),
    extraRevisionRate: normalizedNumber(source.extraRevisionRate, 150),
    fixedCosts,
    safetyMarginPercent: normalizedNumber(source.safetyMarginPercent, 10, 100),
    discount: normalizedNumber(source.discount, 0),
    taxPercent: normalizedNumber(source.taxPercent, 0, 100),
    taxNote: typeof source.taxNote === "string" ? source.taxNote.slice(0, 1000) : "",
  };
}

function normalizeContractTemplate(value: unknown): string {
  if (typeof value !== "string" || !value.trim()) return EMPTY_DATA.contractTemplate;
  if (
    value.includes("Pelo presente instrumento, {empresa}, representada por {cliente}") ||
    value.includes("1. Objeto") ||
    value.includes("7. Disposições Gerais") ||
    (value.includes("30 (trinta) dias") && !value.includes("VALIDADE:"))
  ) {
    return EMPTY_DATA.contractTemplate;
  }
  return value.slice(0, 50_000);
}

function scopedStorageKey(userId: string | undefined): string {
  return `${STORAGE_KEY}:${userId || "guest"}`;
}

function parseAppData(raw: string | null): AppData | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    return {
      clients: Array.isArray(parsed.clients) ? parsed.clients : [],
      prospects: Array.isArray(parsed.prospects) ? parsed.prospects : [],
      messageTemplates: Array.isArray(parsed.messageTemplates) ? parsed.messageTemplates : [],
      serviceCatalog: normalizeServiceCatalog(parsed.serviceCatalog),
      budgetPricingRules: normalizeBudgetPricingRules(parsed.budgetPricingRules),
      documents: Array.isArray(parsed.documents) ? parsed.documents : [],
      contractTemplate: normalizeContractTemplate(parsed.contractTemplate),
      projects: Array.isArray(parsed.projects) ? parsed.projects : [],
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
      events: Array.isArray(parsed.events) ? parsed.events : [],
      activity: Array.isArray(parsed.activity) ? parsed.activity : [],
      files: Array.isArray(parsed.files) ? parsed.files : [],
      showcase: Array.isArray(parsed.showcase) ? parsed.showcase : [],
    };
  } catch {
    return null;
  }
}

interface StoreValue {
  data: AppData;
  isLoaded: boolean;
  addClient: (c: Omit<Client, "id" | "createdAt">) => void;
  addClients: (clients: Array<Omit<Client, "id" | "createdAt">>) => number;
  updateClient: (id: string, patch: Partial<Client>) => void;
  deleteClient: (id: string) => void;
  addProspect: (prospect: Omit<Prospect, "id" | "createdAt" | "updatedAt">) => string;
  updateProspect: (id: string, patch: Partial<Prospect>) => void;
  moveProspect: (id: string, stage: ProspectStage) => void;
  deleteProspect: (id: string) => void;
  addMessageTemplate: (template: Omit<MessageTemplate, "id" | "createdAt" | "updatedAt">) => string;
  updateMessageTemplate: (id: string, patch: Partial<MessageTemplate>) => void;
  deleteMessageTemplate: (id: string) => void;
  addServicePrice: (service: Omit<ServicePrice, "id">) => string;
  updateServicePrice: (id: string, patch: Partial<ServicePrice>) => void;
  deleteServicePrice: (id: string) => void;
  updateBudgetPricingRules: (patch: Partial<BudgetPricingRules>) => void;
  addDocument: (document: Omit<BusinessDocument, "id" | "createdAt" | "updatedAt">) => string;
  updateDocument: (id: string, patch: Partial<BusinessDocument>) => void;
  deleteDocument: (id: string) => void;
  updateContractTemplate: (template: string) => void;
  addProject: (p: Omit<Project, "id" | "members">) => void;
  updateProject: (id: string, patch: Partial<Project>) => void;
  deleteProject: (id: string) => void;
  addTask: (t: Pick<Task, "title" | "projectId" | "priority" | "dueDate"> & Partial<Task>) => void;
  addTransaction: (t: Omit<Transaction, "id">) => void;
  deleteTransaction: (id: string) => void;
  addEvent: (e: Omit<CalendarEvent, "id">) => CalendarEvent;
  updateEvent: (id: string, patch: Partial<CalendarEvent>) => void;
  deleteEvent: (id: string) => void;
  updateTask: (id: string, patch: Partial<Task>) => void;
  moveTask: (id: string, status: TaskStatus) => void;
  toggleTaskDone: (id: string) => void;
  deleteTask: (id: string) => void;
  addComment: (taskId: string, body: string) => void;
  toggleChecklist: (taskId: string, itemId: string) => void;
  addChecklistItem: (taskId: string, label: string) => void;
  markTransactionPaid: (id: string) => void;
  addFile: (f: Omit<FileItem, "id" | "uploadedAt">) => void;
  deleteFile: (id: string) => void;
  addShowcaseProject: (p: Omit<ShowcaseProject, "id">) => void;
  updateShowcaseProject: (id: string, patch: Partial<ShowcaseProject>) => void;
  deleteShowcaseProject: (id: string) => void;
  loadDemoData: () => void;
  clearAllData: () => void;
  resetToDefault: () => void;
  exportData: () => string;
  importData: (raw: string) => { error: string | null };
}

const StoreContext = createContext<StoreValue | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const { user, isLocalSession } = useAuth();
  const storageKey = useMemo(() => scopedStorageKey(user?.id), [user?.id]);
  // Starts with clean empty data by default (no mock data preloaded)
  const [data, setData] = useState<AppData>(EMPTY_DATA);
  const [isLoaded, setIsLoaded] = useState(false);

  // Hydrates a private data space per authenticated user. The old unscoped key
  // is migrated once so existing local data is not lost.
  useEffect(() => {
    setIsLoaded(false);
    setData(EMPTY_DATA);
    try {
      if (typeof window !== "undefined") {
        const scopedRaw = localStorage.getItem(storageKey);
        const legacyRaw = user?.id ? localStorage.getItem(STORAGE_KEY) : null;
        const parsed = parseAppData(scopedRaw || legacyRaw);
        if (parsed) {
          setData(parsed);
          if (!scopedRaw && legacyRaw) {
            localStorage.setItem(storageKey, legacyRaw);
            localStorage.removeItem(STORAGE_KEY);
          }
        }
      }
    } catch (err) {
      console.error("Nexus OS: Erro ao carregar dados do armazenamento local", err);
    } finally {
      setIsLoaded(true);

      // Remote reads are performed only after a real Supabase session exists;
      // local sessions must never receive another user's remote data.
      if (isSupabaseConfigured && user && !isLocalSession) {
        fetchRemoteAppData().then((remoteData) => {
          if (
            remoteData &&
            (remoteData.projects?.length ||
              remoteData.showcase?.length ||
              remoteData.clients?.length)
          ) {
            setData((prev) => ({
              ...prev,
              ...remoteData,
            }));
          }
        });
      }
    }
  }, [storageKey, user, isLocalSession]);

  // Persiste com pequeno atraso para não bloquear a interface em cada tecla/clique.
  useEffect(() => {
    if (!isLoaded || typeof window === "undefined") return;
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(storageKey, JSON.stringify(data));
      } catch (err) {
        console.error("Nexus OS: Erro ao persistir dados no armazenamento local", err);
      }
    }, 250);

    return () => window.clearTimeout(timer);
  }, [data, isLoaded, storageKey]);

  const loadDemoData = useCallback(() => {
    const demo = buildMockData();
    setData(demo);
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(storageKey, JSON.stringify(demo));
      } catch (err) {
        console.error(err);
      }
    }
    toast.success("Dados de demonstração carregados com sucesso!");
  }, [storageKey]);

  const clearAllData = useCallback(() => {
    setData(EMPTY_DATA);
    if (typeof window !== "undefined") {
      try {
        localStorage.removeItem(storageKey);
      } catch (err) {
        console.error(err);
      }
    }
    toast.success("Todos os dados foram apagados com sucesso!");
  }, [storageKey]);

  const value = useMemo<StoreValue>(() => {
    const log =
      (entry: Omit<ActivityEntry, "id" | "createdAt">) =>
      (d: AppData): AppData => ({
        ...d,
        activity: [{ ...entry, id: uid(), createdAt: new Date().toISOString() }, ...d.activity],
      });

    return {
      data,
      isLoaded,
      loadDemoData,
      clearAllData,
      resetToDefault: loadDemoData,
      exportData: () =>
        JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), data }, null, 2),
      importData: (raw) => {
        if (typeof raw !== "string" || raw.length > MAX_BACKUP_CHARS) {
          return { error: "O backup excede o limite permitido para importação." };
        }
        const parsed = parseAppData(raw);
        const envelope = (() => {
          try {
            const value = JSON.parse(raw);
            return value?.data ? parseAppData(JSON.stringify(value.data)) : parsed;
          } catch {
            return null;
          }
        })();
        if (!envelope) return { error: "O arquivo não contém um backup válido do Nexus." };
        setData(envelope);
        toast.success("Backup restaurado com sucesso!");
        return { error: null };
      },
      addClient: (c) =>
        setData((d) =>
          log({ actor: "Você", action: "adicionou cliente", target: c.name, kind: "client" })({
            ...d,
            clients: [{ ...c, id: uid(), createdAt: new Date().toISOString() }, ...d.clients],
          }),
        ),
      addClients: (clients) => {
        if (clients.length === 0) return 0;
        const now = new Date().toISOString();
        const imported = clients.map((client) => ({ ...client, id: uid(), createdAt: now }));
        setData((d) =>
          log({
            actor: "Você",
            action: "importou clientes",
            target: `${imported.length} registros`,
            kind: "client",
          })({
            ...d,
            clients: [...imported, ...d.clients],
          }),
        );
        return imported.length;
      },
      updateClient: (id, patch) =>
        setData((d) => ({
          ...d,
          clients: d.clients.map((c) => (c.id === id ? { ...c, ...patch } : c)),
        })),
      deleteClient: (id) =>
        setData((d) => ({
          ...d,
          clients: d.clients.filter((c) => c.id !== id),
        })),
      addProspect: (prospect) => {
        const id = uid();
        const now = new Date().toISOString();
        setData((d) =>
          log({
            actor: "Você",
            action: "importou prospect",
            target: prospect.placeId,
            kind: "prospect",
          })({
            ...d,
            prospects: [...d.prospects, { ...prospect, id, createdAt: now, updatedAt: now }],
          }),
        );
        return id;
      },
      updateProspect: (id, patch) =>
        setData((d) => ({
          ...d,
          prospects: d.prospects.map((prospect) =>
            prospect.id === id
              ? { ...prospect, ...patch, updatedAt: new Date().toISOString() }
              : prospect,
          ),
        })),
      moveProspect: (id, stage) =>
        setData((d) => ({
          ...d,
          prospects: d.prospects.map((prospect) =>
            prospect.id === id
              ? {
                  ...prospect,
                  stage,
                  updatedAt: new Date().toISOString(),
                  lastContactedAt:
                    stage === "contacted" ? new Date().toISOString() : prospect.lastContactedAt,
                }
              : prospect,
          ),
        })),
      deleteProspect: (id) =>
        setData((d) => ({
          ...d,
          prospects: d.prospects.filter((prospect) => prospect.id !== id),
        })),
      addMessageTemplate: (template) => {
        const id = uid();
        const now = new Date().toISOString();
        setData((d) => ({
          ...d,
          messageTemplates: [
            ...d.messageTemplates,
            { ...template, id, createdAt: now, updatedAt: now },
          ],
        }));
        return id;
      },
      updateMessageTemplate: (id, patch) =>
        setData((d) => ({
          ...d,
          messageTemplates: d.messageTemplates.map((template) =>
            template.id === id
              ? { ...template, ...patch, updatedAt: new Date().toISOString() }
              : template,
          ),
        })),
      deleteMessageTemplate: (id) =>
        setData((d) => ({
          ...d,
          messageTemplates: d.messageTemplates.filter((template) => template.id !== id),
        })),
      addServicePrice: (service) => {
        const id = uid();
        setData((d) => ({
          ...d,
          serviceCatalog: [...d.serviceCatalog, { ...service, id }],
        }));
        return id;
      },
      updateServicePrice: (id, patch) =>
        setData((d) => ({
          ...d,
          serviceCatalog: d.serviceCatalog.map((service) =>
            service.id === id ? { ...service, ...patch } : service,
          ),
        })),
      deleteServicePrice: (id) =>
        setData((d) => ({
          ...d,
          serviceCatalog: d.serviceCatalog.filter((service) => service.id !== id),
        })),
      updateBudgetPricingRules: (patch) =>
        setData((d) => ({
          ...d,
          budgetPricingRules: normalizeBudgetPricingRules({ ...d.budgetPricingRules, ...patch }),
        })),
      addDocument: (document) => {
        const id = uid();
        const now = new Date().toISOString();
        setData((d) =>
          log({
            actor: "Você",
            action: "salvou documento",
            target: document.title,
            kind: "document",
          })({
            ...d,
            documents: [{ ...document, id, createdAt: now, updatedAt: now }, ...d.documents],
          }),
        );
        return id;
      },
      updateDocument: (id, patch) =>
        setData((d) => ({
          ...d,
          documents: d.documents.map((document) =>
            document.id === id
              ? { ...document, ...patch, updatedAt: new Date().toISOString() }
              : document,
          ),
        })),
      deleteDocument: (id) =>
        setData((d) => ({
          ...d,
          documents: d.documents.filter((document) => document.id !== id),
        })),
      updateContractTemplate: (template) => setData((d) => ({ ...d, contractTemplate: template })),
      addProject: (p) =>
        setData((d) =>
          log({ actor: "Você", action: "criou projeto", target: p.name, kind: "project" })({
            ...d,
            projects: [{ ...p, id: uid(), members: ["RS"] }, ...d.projects],
          }),
        ),
      updateProject: (id, patch) =>
        setData((d) => ({
          ...d,
          projects: d.projects.map((p) => (p.id === id ? { ...p, ...patch } : p)),
        })),
      deleteProject: (id) =>
        setData((d) => ({
          ...d,
          projects: d.projects.filter((p) => p.id !== id),
          tasks: d.tasks.filter((t) => t.projectId !== id),
          transactions: d.transactions.filter((t) => t.projectId !== id),
        })),
      addTask: (t) =>
        setData((d) =>
          log({ actor: "Você", action: "criou tarefa", target: t.title, kind: "task" })({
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
            actor: t.type === "income" ? "Receita" : "Despesa",
            action: t.type === "income" ? "registrada" : "lançada",
            target: t.description,
            kind: "payment",
          })({ ...d, transactions: [{ ...t, id: uid() }, ...d.transactions] }),
        ),
      deleteTransaction: (id) =>
        setData((d) => ({
          ...d,
          transactions: d.transactions.filter((t) => t.id !== id),
        })),
      addEvent: (e) => {
        const newEvt: CalendarEvent = { ...e, id: uid() };
        setData((d) => ({
          ...d,
          events: [...d.events, newEvt],
        }));
        return newEvt;
      },
      updateEvent: (id, patch) =>
        setData((d) => ({
          ...d,
          events: d.events.map((x) => (x.id === id ? { ...x, ...patch } : x)),
        })),
      deleteEvent: (id) =>
        setData((d) => ({
          ...d,
          events: d.events.filter((e) => e.id !== id),
        })),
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
                actor: "Você",
                action: status === "done" ? "concluiu" : "moveu",
                target:
                  status === "done" ? task.title : `${task.title} para ${status.replace("_", " ")}`,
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
            ? log({ actor: "Você", action: "concluiu", target: task.title, kind: "task" })(next)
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
                    {
                      id: uid(),
                      author: "Rayan Santos",
                      body,
                      createdAt: new Date().toISOString(),
                    },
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
      addChecklistItem: (taskId, label) =>
        setData((d) => ({
          ...d,
          tasks: d.tasks.map((x) =>
            x.id === taskId
              ? {
                  ...x,
                  checklist: [...x.checklist, { id: uid(), label, done: false }],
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
      addFile: (f) =>
        setData((d) =>
          log({ actor: "Você", action: "enviou arquivo", target: f.name, kind: "file" })({
            ...d,
            files: [{ ...f, id: uid(), uploadedAt: new Date().toISOString() }, ...d.files],
          }),
        ),
      deleteFile: (id) =>
        setData((d) => ({
          ...d,
          files: d.files.filter((f) => f.id !== id),
        })),
      addShowcaseProject: (p) =>
        setData((d) =>
          log({
            actor: "Você",
            action: "adicionou ao portfólio",
            target: p.name,
            kind: "showcase",
          })({
            ...d,
            showcase: [
              {
                ...p,
                id: uid(),
                price: Number(p.price) || 0,
                completedAt: p.completedAt || new Date().toISOString().slice(0, 10),
                technologies: Array.isArray(p.technologies) ? p.technologies : [],
              },
              ...d.showcase,
            ],
          }),
        ),
      updateShowcaseProject: (id, patch) =>
        setData((d) => ({
          ...d,
          showcase: d.showcase.map((s) => (s.id === id ? { ...s, ...patch } : s)),
        })),
      deleteShowcaseProject: (id) =>
        setData((d) => ({
          ...d,
          showcase: d.showcase.filter((s) => s.id !== id),
        })),
    };
  }, [data, isLoaded, loadDemoData, clearAllData]);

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
    const outstanding = income.filter((t) => t.status !== "paid").reduce((s, t) => s + t.amount, 0);
    const activeProjects = data.projects.filter((p) => p.status !== "completed");
    const openTasks = data.tasks.filter((t) => t.status !== "done");
    const today = todayISO();
    const overdueTasks = openTasks.filter((t) => t.dueDate < today);
    const overdueInvoices = income.filter(
      (t) => effectiveTransactionStatus(t, today) === "overdue",
    );
    const now = new Date();
    const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    const previousDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const previousMonth = `${previousDate.getFullYear()}-${String(previousDate.getMonth() + 1).padStart(2, "0")}`;
    const monthRevenue = (month: string) =>
      income
        .filter((t) => t.status === "paid" && t.date.slice(0, 7) === month)
        .reduce((s, t) => s + t.amount, 0);
    const currentMonthRevenue = monthRevenue(currentMonth);
    const previousMonthRevenue = monthRevenue(previousMonth);
    const revenueChangePercent =
      previousMonthRevenue > 0
        ? Math.round(((currentMonthRevenue - previousMonthRevenue) / previousMonthRevenue) * 100)
        : currentMonthRevenue > 0
          ? 100
          : 0;
    return {
      revenue,
      expenses: expenseTotal,
      profit: revenue - expenseTotal,
      outstanding,
      activeProjects,
      openTasks,
      overdueTasks,
      overdueInvoices,
      currentMonthRevenue,
      previousMonthRevenue,
      revenueChangePercent,
    };
  }, [data]);
}
