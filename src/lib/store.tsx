import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type SetStateAction,
  type ReactNode,
} from "react";
import { toast } from "sonner";
import { EMPTY_DATA } from "./mock-data";
import { isSupabaseConfigured, fetchRemoteAppData } from "./supabase";
import { useAuth } from "./auth-context";
import { effectiveTransactionStatus, todayISO } from "./format";
import { DEFAULT_BUDGET_PRICING_RULES } from "./types";
import {
  advanceFinanceDate,
  getFinanceSummary,
  materializeRecurringTransactions,
  portfolioReceivableAmount,
  splitInstallments,
} from "./finance";
import { classifyWebsiteUrl, type GooglePlaceResult } from "./google-places";
import { findClientIdForPlace, importPlacesIntoData } from "./prospects";
import {
  authorizeOfficeDay as authorizeOfficeDayDomain,
  cancelAgentTask as cancelAgentTaskDomain,
  closeAgentMeeting as closeAgentMeetingDomain,
  closeOfficeDay as closeOfficeDayDomain,
  conveneAgentMeeting as conveneAgentMeetingDomain,
  decideAgentApproval as decideAgentApprovalDomain,
  getAgentPolicy,
  normalizeAgentWorkspace,
  pauseOfficeDay as pauseOfficeDayDomain,
  reconcileAgentRuntime,
  resumeAgentTask as resumeAgentTaskDomain,
  resumeOfficeDay as resumeOfficeDayDomain,
} from "./agents/engine";
import { runAgentQueue } from "./agents/runner";
import { normalizeAgentDefinitions } from "./agents/definitions";
import type { AgentActor, AgentDefinition, AgentPolicy } from "./agents/model";
import {
  applyWorkspaceChanges,
  compactSyncChanges,
  diffWorkspace,
  isSyncChange,
  migrationBaseWorkspace,
  readCloudWorkspace,
  readCloudWorkspaceVersion,
  writeCloudWorkspace,
  type SyncChange,
} from "./workspace-sync";
import type {
  ActivityEntry,
  AppData,
  FinanceAccount,
  FinanceBudget,
  FinanceCard,
  FinanceCategory,
  FinanceGoal,
  FinanceRecurrence,
  FinanceTransfer,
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
  OfficeRun,
} from "./types";

const uid = () => {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return Math.random().toString(36).slice(2, 10);
};
const STORAGE_KEY = "nexus_business_os_data_v1";
const SYNC_KEY = "nexus_business_os_sync_v1";
const MAX_BACKUP_CHARS = 5_000_000;

export type SyncStatus = "loading" | "saving" | "synced" | "pending" | "error" | "local";

function syncStorageKey(userId: string) {
  return `${SYNC_KEY}:${userId}`;
}

function saveMigrationBackup(userId: string, local: AppData, remote: AppData): Promise<void> {
  if (typeof indexedDB === "undefined")
    return Promise.reject(new Error("migration_backup_unavailable"));
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("nexus-workspace-backups", 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains("backups")) {
        request.result.createObjectStore("backups", { keyPath: "id" });
      }
    };
    request.onerror = () => reject(request.error || new Error("migration_backup_unavailable"));
    request.onsuccess = () => {
      const db = request.result;
      const transaction = db.transaction("backups", "readwrite");
      const store = transaction.objectStore("backups");
      const id = `before-migration:${userId}`;
      const existing = store.get(id);
      existing.onsuccess = () => {
        if (!existing.result) {
          store.put({
            id,
            createdAt: new Date().toISOString(),
            local,
            remote,
          });
        }
      };
      transaction.oncomplete = () => {
        db.close();
        resolve();
      };
      transaction.onerror = () => {
        db.close();
        reject(transaction.error || new Error("migration_backup_failed"));
      };
      transaction.onabort = () => {
        db.close();
        reject(transaction.error || new Error("migration_backup_failed"));
      };
    };
  });
}

function migrationStorageKey(userId: string) {
  return `${SYNC_KEY}:migrated:${userId}`;
}

function officeErrorMessage(code: string): string {
  const messages: Record<string, string> = {
    owner_authentication_required: "Entre com a conta do proprietário para autorizar o expediente.",
    invalid_day: "A data do expediente é inválida.",
    office_already_authorized: "O expediente de hoje já está autorizado.",
    office_paused_use_resume: "O expediente está pausado. Retome antes de iniciar novas tarefas.",
    office_closed_today: "O expediente de hoje já foi encerrado.",
    office_not_authorized: "O expediente precisa estar autorizado para esta ação.",
    office_already_paused: "O expediente já está pausado.",
    office_not_paused: "O expediente não está pausado.",
    office_closed: "O expediente está encerrado. Uma nova autorização diária é necessária.",
    approval_not_found: "A aprovação não foi encontrada.",
    approval_not_pending: "Esta aprovação já foi decidida.",
    rejection_note_required: "Informe o motivo da rejeição.",
    task_not_found: "A tarefa não foi encontrada.",
    task_not_resumable: "Esta tarefa não pode ser retomada neste estado.",
    task_terminal: "A tarefa já está concluída ou cancelada.",
    task_not_in_progress: "A tarefa não está em execução.",
    execution_not_running: "A execução não está ativa.",
    agent_not_available: "O agente não está disponível para essa tarefa.",
    agent_busy: "O agente já está ocupado com outra tarefa.",
    meeting_requires_two_agents: "Uma reunião exige pelo menos dois agentes.",
    meeting_decision_required: "Registre a decisão da reunião.",
    meeting_not_found: "A reunião não foi encontrada.",
    meeting_not_open: "A reunião já foi encerrada.",
  };
  if (code.startsWith("agent_not_available:")) {
    return "Um dos participantes não está disponível para a reunião.";
  }
  return messages[code] || "Não foi possível concluir a ação do expediente.";
}

function syncErrorMessage(error: unknown): string {
  const code = error && typeof error === "object" && "code" in error ? String(error.code) : "";
  const message = error instanceof Error ? error.message : "";
  if (message.startsWith("migration_backup")) {
    return "Não foi possível salvar a cópia de segurança antes da migração. Os dados deste aparelho foram mantidos e a sincronização foi pausada.";
  }
  if (code === "PGRST205" || code === "42P01") {
    return "A sincronização ainda não foi configurada no banco de dados. Seus dados continuam neste aparelho.";
  }
  if (code === "42501" || code === "PGRST116") {
    return "O acesso aos dados foi recusado. Entre novamente com a verificação em duas etapas.";
  }
  return "Não foi possível sincronizar agora. As alterações seguem salvas neste aparelho.";
}

function readPendingChanges(key: string): SyncChange[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(key) || "[]");
    if (!Array.isArray(parsed)) return [];
    return compactSyncChanges(parsed.filter(isSyncChange));
  } catch {
    return [];
  }
}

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
        typeof item["id"] === "string" && item["id"].trim().length <= 120
          ? item["id"].trim()
          : `service-${index}`,
      name:
        typeof item["name"] === "string" && item["name"].trim()
          ? item["name"].trim().slice(0, 120)
          : `Serviço ${index + 1}`,
      defaultPrice:
        typeof item["defaultPrice"] === "number" && Number.isFinite(item["defaultPrice"])
          ? Math.min(Math.max(0, item["defaultPrice"]), 1_000_000_000)
          : 0,
      unit: normalizeBudgetUnit(item["unit"]),
    }));
}

function normalizedNumber(value: unknown, fallback: number, max = 1_000_000_000) {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? Math.min(max, Math.max(0, parsed)) : fallback;
}

function normalizeBudgetPricingRules(value: unknown): BudgetPricingRules {
  const source = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const sourceRates =
    source["hourlyRates"] && typeof source["hourlyRates"] === "object"
      ? (source["hourlyRates"] as Record<string, unknown>)
      : {};
  return {
    hourlyRates: {
      frontend: normalizedNumber(
        sourceRates["frontend"],
        DEFAULT_BUDGET_PRICING_RULES.hourlyRates.frontend,
      ),
      backend: normalizedNumber(
        sourceRates["backend"],
        DEFAULT_BUDGET_PRICING_RULES.hourlyRates.backend,
      ),
      automation: normalizedNumber(
        sourceRates["automation"],
        DEFAULT_BUDGET_PRICING_RULES.hourlyRates.automation,
      ),
      design: normalizedNumber(
        sourceRates["design"],
        DEFAULT_BUDGET_PRICING_RULES.hourlyRates.design,
      ),
      strategy: normalizedNumber(
        sourceRates["strategy"],
        DEFAULT_BUDGET_PRICING_RULES.hourlyRates.strategy,
      ),
    },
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

function detachClientHistory(data: AppData, clientIds: Set<string>): AppData {
  if (!clientIds.size) return data;
  const clients = new Map(data.clients.map((client) => [client.id, client]));
  return {
    ...data,
    clients: data.clients.filter((client) => !clientIds.has(client.id)),
    projects: data.projects.map((project) => {
      if (!project.clientId || !clientIds.has(project.clientId)) return project;
      const client = clients.get(project.clientId);
      return {
        ...project,
        clientId: undefined,
        clientName: project.clientName || client?.company || client?.name,
      };
    }),
    transactions: data.transactions.map((transaction) => {
      if (!transaction.clientId || !clientIds.has(transaction.clientId)) return transaction;
      const client = clients.get(transaction.clientId);
      return {
        ...transaction,
        clientId: undefined,
        clientName: transaction.clientName || client?.company || client?.name,
      };
    }),
    documents: data.documents.map((document) => {
      if (!document.clientId || !clientIds.has(document.clientId)) return document;
      const client = clients.get(document.clientId);
      return {
        ...document,
        clientId: undefined,
        clientName: document.clientName || client?.name || "",
        company: document.company || client?.company || "",
        email: document.email || client?.email || "",
        phone: document.phone || client?.phone || "",
      };
    }),
    prospects: data.prospects.map((prospect) =>
      prospect.clientId && clientIds.has(prospect.clientId)
        ? { ...prospect, clientId: undefined }
        : prospect,
    ),
    events: data.events.map((event) =>
      event.clientId && clientIds.has(event.clientId) ? { ...event, clientId: undefined } : event,
    ),
    financeRecurrences: data.financeRecurrences.map((item) =>
      item.clientId && clientIds.has(item.clientId) ? { ...item, clientId: undefined } : item,
    ),
  };
}

function prospectClientHasHistory(data: AppData, clientId: string, prospectId: string) {
  return (
    data.projects.some((project) => project.clientId === clientId) ||
    data.transactions.some((transaction) => transaction.clientId === clientId) ||
    data.documents.some((document) => document.clientId === clientId) ||
    data.events.some((event) => event.clientId === clientId) ||
    data.financeRecurrences.some((recurrence) => recurrence.clientId === clientId) ||
    data.prospects.some((prospect) => prospect.id !== prospectId && prospect.clientId === clientId)
  );
}

function normalizeProspects(value: unknown, clients: Client[]): Prospect[] {
  if (!Array.isArray(value)) return [];
  const clientIds = new Set(clients.map((client) => client.id));
  return value
    .slice(0, 5_000)
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .map((item) => {
      const rawPlace =
        item["place"] && typeof item["place"] === "object"
          ? (item["place"] as Record<string, unknown>)
          : null;
      const website = typeof rawPlace?.["website"] === "string" ? rawPlace["website"] : "";
      const place = rawPlace
        ? ({
            ...rawPlace,
            website,
            websiteKind: classifyWebsiteUrl(website),
          } as GooglePlaceResult)
        : undefined;
      const requestedClientId = typeof item["clientId"] === "string" ? item["clientId"] : "";
      const clientId =
        requestedClientId && clientIds.has(requestedClientId)
          ? requestedClientId
          : place
            ? findClientIdForPlace(clients, place)
            : undefined;
      const sourceTags = Array.isArray(item["tags"])
        ? item["tags"].filter((tag): tag is string => typeof tag === "string")
        : [];
      const websiteTag = place?.websiteKind === "business" ? "tem site" : "sem site";
      const tags = [
        ...sourceTags.filter((tag) => tag !== "tem site" && tag !== "sem site"),
        websiteTag,
      ];
      const consentStatusRaw = item["consentStatus"];
      const consentStatus =
        consentStatusRaw === "granted" ||
        consentStatusRaw === "denied" ||
        consentStatusRaw === "unknown"
          ? consentStatusRaw
          : undefined;
      const sourceRaw = item["source"];
      const source =
        sourceRaw === "manual" || sourceRaw === "import"
          ? sourceRaw
          : String(item["placeId"] || "").startsWith("manual-")
            ? "manual"
            : "google_places";
      return {
        ...item,
        clientId,
        place,
        tags,
        source,
        consentStatus,
        consentRecordedAt:
          typeof item["consentRecordedAt"] === "string" ? item["consentRecordedAt"] : undefined,
        consentSource:
          typeof item["consentSource"] === "string" ? item["consentSource"] : undefined,
        optOutAt: typeof item["optOutAt"] === "string" ? item["optOutAt"] : undefined,
      } as Prospect;
    });
}

function scopedStorageKey(userId: string | undefined): string {
  return `${STORAGE_KEY}:${userId || "guest"}`;
}

function parseAppData(raw: string | null): AppData | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    const clients: Client[] = Array.isArray(parsed.clients) ? parsed.clients : [];
    const agentWorkspace = normalizeAgentWorkspace(parsed as Record<string, unknown>);
    return {
      officeRuns: Array.isArray(parsed.officeRuns)
        ? parsed.officeRuns.filter((run: unknown): run is OfficeRun =>
            Boolean(
              run && typeof run === "object" && "id" in run && "day" in run && "status" in run,
            ),
          )
        : [],
      ...agentWorkspace,
      agentDefinitions: normalizeAgentDefinitions(parsed.agentDefinitions),
      clients,
      prospects: normalizeProspects(parsed.prospects, clients),
      messageTemplates: Array.isArray(parsed.messageTemplates) ? parsed.messageTemplates : [],
      serviceCatalog: normalizeServiceCatalog(parsed.serviceCatalog),
      budgetPricingRules: normalizeBudgetPricingRules(parsed.budgetPricingRules),
      documents: Array.isArray(parsed.documents) ? parsed.documents : [],
      contractTemplate: normalizeContractTemplate(parsed.contractTemplate),
      projects: Array.isArray(parsed.projects) ? parsed.projects : [],
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
      financeAccounts: Array.isArray(parsed.financeAccounts) ? parsed.financeAccounts : [],
      financeCategories: Array.isArray(parsed.financeCategories)
        ? parsed.financeCategories
        : EMPTY_DATA.financeCategories,
      financeBudgets: Array.isArray(parsed.financeBudgets) ? parsed.financeBudgets : [],
      financeCards: Array.isArray(parsed.financeCards) ? parsed.financeCards : [],
      financeRecurrences: Array.isArray(parsed.financeRecurrences) ? parsed.financeRecurrences : [],
      financeGoals: Array.isArray(parsed.financeGoals) ? parsed.financeGoals : [],
      financeTransfers: Array.isArray(parsed.financeTransfers) ? parsed.financeTransfers : [],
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
  saveAgentDefinition: (agent: AgentDefinition) => void;
  deleteAgentDefinition: (id: string) => void;
  authorizeOfficeDay: (options?: { objectives?: string[] | undefined }) => void;
  pauseOfficeDay: (reason?: string) => void;
  resumeOfficeDay: () => void;
  closeOfficeDay: (reason?: string) => void;
  sendAgentCommand: (command: string, objectives?: string[]) => { ok: boolean; message: string };
  executeAgentQueue: () => Promise<void>;
  updateAgentPolicy: (patch: Partial<AgentPolicy>) => void;
  decideAgentApproval: (
    approvalId: string,
    decision: "approved" | "rejected",
    note?: string,
  ) => { ok: boolean; message: string };
  resumeAgentTask: (taskId: string, note?: string) => { ok: boolean; message: string };
  cancelAgentTask: (taskId: string, note?: string) => { ok: boolean; message: string };
  conveneAgentMeeting: (input: {
    title: string;
    agenda: string;
    participantAgentIds: string[];
  }) => { ok: boolean; message: string };
  closeAgentMeeting: (meetingId: string, decision: string) => { ok: boolean; message: string };
  isLoaded: boolean;
  syncStatus: SyncStatus;
  syncMessage: string | null;
  retrySync: () => void;
  addClient: (c: Omit<Client, "id" | "createdAt">) => void;
  addClients: (clients: Array<Omit<Client, "id" | "createdAt">>) => number;
  updateClient: (id: string, patch: Partial<Client>) => void;
  deleteClient: (id: string) => void;
  deleteAllClients: () => void;
  addProspect: (prospect: Omit<Prospect, "id" | "createdAt" | "updatedAt">) => string;
  importProspects: (places: GooglePlaceResult[]) => { imported: number; skipped: number };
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
  addTransactions: (transactions: Array<Omit<Transaction, "id">>) => number;
  addInstallments: (
    t: Omit<Transaction, "id" | "installmentGroupId" | "installmentIndex" | "installmentCount">,
    count: number,
  ) => void;
  updateTransaction: (id: string, patch: Partial<Transaction>) => void;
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
  addShowcaseProject: (p: Omit<ShowcaseProject, "id">) => string;
  updateShowcaseProject: (id: string, patch: Partial<ShowcaseProject>) => void;
  deleteShowcaseProject: (id: string) => void;
  addFinanceAccount: (account: Omit<FinanceAccount, "id" | "createdAt">) => void;
  updateFinanceAccount: (id: string, patch: Partial<FinanceAccount>) => void;
  deleteFinanceAccount: (id: string) => void;
  addFinanceCategory: (category: FinanceCategory) => void;
  deleteFinanceCategory: (id: string) => void;
  addFinanceBudget: (budget: Omit<FinanceBudget, "id">) => void;
  deleteFinanceBudget: (id: string) => void;
  addFinanceCard: (card: Omit<FinanceCard, "id" | "accountId"> & { accountId?: string }) => void;
  updateFinanceCard: (id: string, patch: Partial<FinanceCard>) => void;
  deleteFinanceCard: (id: string) => void;
  addFinanceRecurrence: (recurrence: Omit<FinanceRecurrence, "id">) => void;
  updateFinanceRecurrence: (id: string, patch: Partial<FinanceRecurrence>) => void;
  deleteFinanceRecurrence: (id: string) => void;
  generateRecurringTransactions: () => number;
  addFinanceGoal: (goal: Omit<FinanceGoal, "id">) => void;
  updateFinanceGoal: (id: string, patch: Partial<FinanceGoal>) => void;
  deleteFinanceGoal: (id: string) => void;
  addFinanceTransfer: (transfer: Omit<FinanceTransfer, "id">) => void;
  deleteFinanceTransfer: (id: string) => void;
  clearAllData: () => void;
  exportData: () => string;
  importData: (raw: string) => { error: string | null };
}

const StoreContext = createContext<StoreValue | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const { user, session, isLocalSession, userDisplayName } = useAuth();
  const storageKey = useMemo(() => scopedStorageKey(user?.id), [user?.id]);
  const [data, setReactData] = useState<AppData>(EMPTY_DATA);
  const [isLoaded, setIsLoaded] = useState(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("loading");
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [syncRequest, setSyncRequest] = useState(0);
  const dataRef = useRef<AppData>(EMPTY_DATA);
  const pendingRef = useRef<SyncChange[]>([]);
  const userIdRef = useRef<string | null>(null);
  const storageKeyRef = useRef(storageKey);
  const hydratedRef = useRef(false);
  const hadLocalDataRef = useRef(false);
  const syncInFlightRef = useRef(false);
  const syncAgainRef = useRef(false);
  const cloudVersionRef = useRef<number | null>(null);
  const agentQueueRef = useRef<() => Promise<void>>(async () => {});

  const persistLocal = useCallback((next: AppData) => {
    try {
      const currentId = userIdRef.current;
      if (currentId) {
        localStorage.setItem(syncStorageKey(currentId), JSON.stringify(pendingRef.current));
      }
      localStorage.setItem(storageKeyRef.current, JSON.stringify(next));
      return true;
    } catch (error) {
      console.error("Nexus OS: Erro ao salvar os dados no dispositivo", error);
      setSyncStatus("error");
      setSyncMessage(
        "O armazenamento deste aparelho está indisponível ou cheio. Exporte um backup antes de sair.",
      );
      return false;
    }
  }, []);

  // All existing store actions pass through here; changes and the outbox are
  // written synchronously before React paints, including a quick sign-out.
  const setData = useCallback(
    (action: SetStateAction<AppData>) => {
      const previous = dataRef.current;
      const next =
        typeof action === "function" ? (action as (current: AppData) => AppData)(previous) : action;
      if (next === previous) return;
      dataRef.current = next;
      setReactData(next);
      if (!hydratedRef.current) return;
      const changes = diffWorkspace(previous, next);
      if (changes.length === 0) return;
      const queued = [...pendingRef.current, ...changes];
      pendingRef.current = syncInFlightRef.current ? queued : compactSyncChanges(queued);
      if (persistLocal(next)) {
        setSyncStatus("pending");
        setSyncMessage(null);
      }
      setSyncRequest((current) => current + 1);
    },
    [persistLocal],
  );

  // Restore each account's cached snapshot and durable outbox immediately.
  useEffect(() => {
    hydratedRef.current = false;
    userIdRef.current = user?.id || null;
    cloudVersionRef.current = null;
    storageKeyRef.current = storageKey;
    setIsLoaded(false);
    setSyncStatus("loading");
    setSyncMessage(null);
    let parsed: AppData | null = null;
    try {
      if (typeof window !== "undefined") {
        const scopedRaw = localStorage.getItem(storageKey);
        const legacyRaw = user?.id ? localStorage.getItem(STORAGE_KEY) : null;
        parsed = parseAppData(scopedRaw || legacyRaw);
        hadLocalDataRef.current = Boolean(parsed);
        pendingRef.current = user?.id ? readPendingChanges(syncStorageKey(user.id)) : [];
        if (!scopedRaw && legacyRaw && parsed) {
          localStorage.setItem(storageKey, legacyRaw);
          localStorage.removeItem(STORAGE_KEY);
        }
      }
    } catch (err) {
      console.error("Nexus OS: Erro ao carregar dados do armazenamento local", err);
    } finally {
      dataRef.current = applyWorkspaceChanges(parsed || EMPTY_DATA, pendingRef.current);
      setReactData(dataRef.current);
      hydratedRef.current = true;
      setIsLoaded(true);
      setSyncStatus(user?.id && isSupabaseConfigured && !isLocalSession ? "pending" : "local");
      if (user?.id && !isLocalSession) setSyncRequest((current) => current + 1);
    }
  }, [storageKey, user?.id, isLocalSession]);

  const retrySync = useCallback(() => setSyncRequest((current) => current + 1), []);

  const syncNow = useCallback(async () => {
    const userId = user?.id;
    if (!userId || userIdRef.current !== userId || !hydratedRef.current || isLocalSession) return;
    if (!isSupabaseConfigured) {
      setSyncStatus("error");
      setSyncMessage("Configure o Supabase para sincronizar seus dados entre dispositivos.");
      return;
    }
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setSyncStatus("pending");
      setSyncMessage("Sem conexão. Suas alterações serão enviadas quando a internet voltar.");
      return;
    }
    if (syncInFlightRef.current) {
      syncAgainRef.current = true;
      return;
    }
    syncInFlightRef.current = true;
    setSyncStatus("saving");
    setSyncMessage(null);
    try {
      let completed = false;
      for (let attempt = 0; attempt < 5 && !completed; attempt += 1) {
        const cloud = await readCloudWorkspace(userId);
        if (userIdRef.current !== userId) return;
        let remote: AppData;
        let remoteWasNormalized = false;
        let remoteHasLegacyRecords = false;
        if (cloud) {
          const parsed = parseAppData(JSON.stringify(cloud.data));
          if (!parsed) throw new Error("invalid_cloud_workspace");
          remote = parsed;
          remoteWasNormalized = JSON.stringify(cloud.data) !== JSON.stringify(parsed);
        } else {
          const legacy = await fetchRemoteAppData(userId);
          if (legacy === null) throw new Error("legacy_data_unavailable");
          remoteHasLegacyRecords = Object.values(legacy).some(
            (value) => Array.isArray(value) && value.length > 0,
          );
          const parsed = parseAppData(JSON.stringify({ ...EMPTY_DATA, ...legacy }));
          if (!parsed) throw new Error("invalid_legacy_workspace");
          remote = parsed;
          remoteWasNormalized = true;
        }
        if (userIdRef.current !== userId) return;
        const migratedKey = migrationStorageKey(userId);
        // A device cache is only imported when the cloud workspace has not been
        // created yet. Merging it into an existing workspace can resurrect deletions.
        const needsLocalImport =
          !cloud && hadLocalDataRef.current && localStorage.getItem(migratedKey) !== "1";
        const base = needsLocalImport
          ? migrationBaseWorkspace(dataRef.current, remote, remoteHasLegacyRecords)
          : remote;
        const captured = [...pendingRef.current];
        const target = applyWorkspaceChanges(base, captured);
        const mustWrite = !cloud || remoteWasNormalized || needsLocalImport || captured.length > 0;
        if (mustWrite) {
          if (!cloud || needsLocalImport || remoteWasNormalized) {
            await saveMigrationBackup(userId, dataRef.current, remote);
            if (userIdRef.current !== userId) return;
          }
          const newVersion = await writeCloudWorkspace(userId, target, cloud?.version || 0);
          if (newVersion === null) continue;
          cloudVersionRef.current = newVersion;
          if (userIdRef.current !== userId) return;
          pendingRef.current = pendingRef.current.slice(captured.length);
          completed = true;
        } else {
          cloudVersionRef.current = cloud?.version ?? null;
          completed = true;
        }
        const current = applyWorkspaceChanges(target, pendingRef.current);
        dataRef.current = current;
        setReactData(current);
        const cached = persistLocal(current);
        if (cached) {
          localStorage.setItem(migratedKey, "1");
          hadLocalDataRef.current = true;
          setSyncStatus(pendingRef.current.length ? "pending" : "synced");
          setSyncMessage(null);
        }
        if (pendingRef.current.length) syncAgainRef.current = true;
      }
      if (!completed) throw new Error("workspace_version_conflict");
    } catch (error) {
      console.warn("Nexus OS: Sincronização pendente", error);
      if (userIdRef.current === userId) {
        setSyncStatus("error");
        setSyncMessage(syncErrorMessage(error));
      }
    } finally {
      syncInFlightRef.current = false;
      if (syncAgainRef.current && userIdRef.current) {
        syncAgainRef.current = false;
        setSyncRequest((current) => current + 1);
      }
    }
  }, [user?.id, isLocalSession, persistLocal]);

  const checkRemoteVersion = useCallback(async () => {
    const userId = user?.id;
    if (
      !userId ||
      userIdRef.current !== userId ||
      !hydratedRef.current ||
      isLocalSession ||
      !isSupabaseConfigured ||
      !navigator.onLine
    )
      return;
    try {
      const remoteVersion = await readCloudWorkspaceVersion(userId);
      if (remoteVersion !== null && remoteVersion !== cloudVersionRef.current) retrySync();
    } catch {
      // Keep the current local snapshot visible; the normal sync path reports errors.
    }
  }, [user?.id, isLocalSession, retrySync]);

  useEffect(() => {
    if (syncRequest === 0) return;
    const timer = window.setTimeout(() => void syncNow(), 150);
    return () => window.clearTimeout(timer);
  }, [syncRequest, syncNow]);

  useEffect(() => {
    const resume = () => {
      if (document.visibilityState === "visible" && navigator.onLine) retrySync();
    };
    window.addEventListener("online", retrySync);
    window.addEventListener("focus", retrySync);
    document.addEventListener("visibilitychange", resume);
    return () => {
      window.removeEventListener("online", retrySync);
      window.removeEventListener("focus", retrySync);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [retrySync]);

  // A visible second device eventually receives changes without requiring a reload.
  useEffect(() => {
    if (!user?.id || isLocalSession) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible" && navigator.onLine) void checkRemoteVersion();
    }, 5_000);
    return () => window.clearInterval(timer);
  }, [user?.id, isLocalSession, checkRemoteVersion]);

  const clearAllData = useCallback(() => {
    setData(EMPTY_DATA);
    toast.success("Dados apagados neste aparelho. A sincronização será concluída em seguida.");
  }, [setData]);

  const value = useMemo<StoreValue>(() => {
    const log =
      (entry: Omit<ActivityEntry, "id" | "createdAt">) =>
      (d: AppData): AppData => ({
        ...d,
        activity: [{ ...entry, id: uid(), createdAt: new Date().toISOString() }, ...d.activity],
      });

    const actor = (): AgentActor => ({
      userId: user?.id || "",
      name: userDisplayName || "Proprietário",
    });

    const runQueue = async () => {
      if (!user?.id) return;
      try {
        await runAgentQueue({
          getData: () => dataRef.current,
          getActor: actor,
          getAccessToken: () => session?.access_token,
          apply: (updater) => setData(updater),
          maxTasks: 6,
        });
      } catch (error) {
        console.warn("Nexus agent runner: falha inesperada", error);
      }
    };

    const authorize = (options?: { objectives?: string[] | undefined }) => {
      const result = authorizeOfficeDayDomain(dataRef.current, {
        day: todayISO(),
        now: new Date().toISOString(),
        actor: actor(),
        objectives: options?.objectives,
      });
      if (result.error) {
        toast.error(officeErrorMessage(result.error));
        return;
      }
      setData(result.data);
      toast.success("Expediente autorizado. O coordenador registrou o plano do dia.");
      window.setTimeout(() => void runQueue(), 120);
    };

    const pause = (reason?: string) => {
      const result = pauseOfficeDayDomain(dataRef.current, {
        day: todayISO(),
        now: new Date().toISOString(),
        actor: actor(),
        reason,
      });
      if (result.error) {
        toast.error(officeErrorMessage(result.error));
        return;
      }
      setData(result.data);
      toast.success("Expediente pausado. Nenhuma nova ação será iniciada.");
    };

    const resume = () => {
      const result = resumeOfficeDayDomain(dataRef.current, {
        day: todayISO(),
        now: new Date().toISOString(),
        actor: actor(),
      });
      if (result.error) {
        toast.error(officeErrorMessage(result.error));
        return;
      }
      setData(result.data);
      toast.success("Expediente retomado.");
      window.setTimeout(() => void runQueue(), 120);
    };

    const close = (reason?: string) => {
      const result = closeOfficeDayDomain(dataRef.current, {
        day: todayISO(),
        now: new Date().toISOString(),
        actor: actor(),
        reason,
      });
      if (result.error) {
        toast.error(officeErrorMessage(result.error));
        return;
      }
      setData(result.data);
      toast.success("Expediente encerrado. O histórico foi preservado.");
    };

    const command = (raw: string, objectives?: string[]) => {
      if (!user?.id) {
        return {
          ok: false,
          message: "Entre com uma sessão autenticada para comandar o expediente.",
        };
      }
      const normalized = String(raw || "")
        .trim()
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[.!?]+$/g, "");
      const day = todayISO();
      const run = dataRef.current.officeRuns.find(
        (item) => item.day === day && item.status !== "closed",
      );
      if (normalized === "parem" || normalized === "parar" || normalized === "pausar") {
        if (!run || run.status !== "authorized") {
          return { ok: false, message: "Não há expediente em andamento para pausar." };
        }
        pause("Comando do proprietário: parem");
        return { ok: true, message: "Comando aceito. O expediente foi pausado." };
      }
      if (
        normalized !== "podem iniciar" &&
        normalized !== "pode iniciar" &&
        normalized !== "podem comecar" &&
        normalized !== "pode comecar"
      ) {
        return {
          ok: false,
          message: 'Comando não reconhecido. Digite "podem iniciar" ou "parem".',
        };
      }
      if (run?.status === "authorized") {
        return { ok: true, message: "O expediente já está autorizado hoje." };
      }
      if (run?.status === "paused") {
        resume();
        return { ok: true, message: "Expediente retomado a partir do comando do proprietário." };
      }
      if (run?.status === "closed") {
        return { ok: false, message: "O expediente de hoje já foi encerrado." };
      }
      authorize({ objectives });
      return { ok: true, message: "Comando aceito. O coordenador está montando o plano do dia." };
    };

    const approve = (approvalId: string, decision: "approved" | "rejected", note?: string) => {
      if (!user?.id) return { ok: false, message: "Sessão do proprietário não encontrada." };
      const result = decideAgentApprovalDomain(dataRef.current, {
        approvalId,
        decision,
        note,
        now: new Date().toISOString(),
        actor: actor(),
      });
      if (result.error) return { ok: false, message: officeErrorMessage(result.error) };
      setData(result.data);
      toast.success(
        decision === "approved"
          ? "Aprovação registrada."
          : "Rejeição registrada e tarefa cancelada.",
      );
      if (decision === "approved") window.setTimeout(() => void runQueue(), 120);
      return {
        ok: true,
        message: decision === "approved" ? "Aprovação registrada." : "Rejeição registrada.",
      };
    };

    const resumeTask = (taskId: string, note?: string) => {
      if (!user?.id) return { ok: false, message: "Sessão do proprietário não encontrada." };
      const result = resumeAgentTaskDomain(dataRef.current, {
        taskId,
        note,
        now: new Date().toISOString(),
        actor: actor(),
      });
      if (result.error) return { ok: false, message: officeErrorMessage(result.error) };
      setData(result.data);
      toast.success("Tarefa devolvida à fila.");
      window.setTimeout(() => void runQueue(), 120);
      return { ok: true, message: "Tarefa devolvida à fila." };
    };

    const cancelTask = (taskId: string, note?: string) => {
      if (!user?.id) return { ok: false, message: "Sessão do proprietário não encontrada." };
      const result = cancelAgentTaskDomain(dataRef.current, {
        taskId,
        note,
        now: new Date().toISOString(),
        actor: actor(),
      });
      if (result.error) return { ok: false, message: officeErrorMessage(result.error) };
      setData(result.data);
      toast.success("Tarefa cancelada.");
      return { ok: true, message: "Tarefa cancelada." };
    };

    const updatePolicy = (patch: Partial<AgentPolicy>) => {
      const current = dataRef.current;
      const existing = current.agentPolicies[0] || getAgentPolicy(current);
      const candidate = {
        ...existing,
        ...patch,
        id: "default" as const,
        updatedAt: new Date().toISOString(),
      };
      const normalized = getAgentPolicy({
        ...current,
        agentPolicies: [candidate],
      });
      setData({ ...current, agentPolicies: [normalized] });
      toast.success("Política dos agentes atualizada.");
    };

    const conveneMeeting = (meetingInput: {
      title: string;
      agenda: string;
      participantAgentIds: string[];
    }) => {
      if (!user?.id) return { ok: false, message: "Sessão do proprietário não encontrada." };
      const result = conveneAgentMeetingDomain(dataRef.current, {
        day: todayISO(),
        now: new Date().toISOString(),
        actor: actor(),
        ...meetingInput,
      });
      if (result.error) return { ok: false, message: officeErrorMessage(result.error) };
      setData(result.data);
      toast.success("Reunião registrada. Os agentes estão em reunião.");
      return { ok: true, message: "Reunião registrada." };
    };

    const closeMeeting = (meetingId: string, decision: string) => {
      if (!user?.id) return { ok: false, message: "Sessão do proprietário não encontrada." };
      const result = closeAgentMeetingDomain(dataRef.current, {
        meetingId,
        decision,
        now: new Date().toISOString(),
        actor: actor(),
      });
      if (result.error) return { ok: false, message: officeErrorMessage(result.error) };
      setData(result.data);
      toast.success("Reunião concluída com decisão registrada.");
      return { ok: true, message: "Reunião concluída." };
    };

    return {
      data,
      saveAgentDefinition: (agent) => {
        const normalized = normalizeAgentDefinitions([agent])[0];
        if (!normalized) return;
        setData((current) => {
          const previous = current.agentDefinitions.find((item) => item.id === normalized.id);
          const now = new Date().toISOString();
          const changes: string[] = [];
          if (!previous) changes.push("Perfil criado no workspace");
          if (previous) {
            const beforeTools = new Set(previous.allowedTools);
            const afterTools = new Set(normalized.allowedTools);
            const added = normalized.allowedTools.filter((tool) => !beforeTools.has(tool));
            const removed = previous.allowedTools.filter((tool) => !afterTools.has(tool));
            if (added.length) changes.push(`Ferramentas adicionadas: ${added.join(", ")}`);
            if (removed.length) changes.push(`Ferramentas removidas: ${removed.join(", ")}`);
            if (previous.room !== normalized.room) changes.push("Sala alterada");
            if (previous.reportsTo !== normalized.reportsTo) changes.push("Superior alterado");
            if (previous.prompt.version !== normalized.prompt.version)
              changes.push("Instruções versionadas");
            if (
              previous.limits.timeoutMs !== normalized.limits.timeoutMs ||
              previous.limits.maxAttempts !== normalized.limits.maxAttempts ||
              previous.limits.maxCostBrl !== normalized.limits.maxCostBrl
            ) {
              changes.push("Limites alterados");
            }
          }
          const versioned = {
            ...normalized,
            revision: (previous?.revision || 0) + 1,
            updatedAt: now,
            updatedBy: userDisplayName || "Proprietário",
            changeLog: [
              {
                at: now,
                by: userDisplayName || "Proprietário",
                summary: changes.length
                  ? changes.join(" · ")
                  : "Perfil salvo sem alterações materiais",
              },
              ...(previous?.changeLog || []),
            ].slice(0, 20),
          };
          return {
            ...current,
            agentDefinitions: [
              ...current.agentDefinitions.filter((item) => item.id !== versioned.id),
              versioned,
            ],
          };
        });
      },
      deleteAgentDefinition: (id) =>
        setData((current) => ({
          ...current,
          agentDefinitions: current.agentDefinitions.filter((item) => item.id !== id),
        })),
      authorizeOfficeDay: authorize,
      pauseOfficeDay: pause,
      resumeOfficeDay: resume,
      closeOfficeDay: close,
      sendAgentCommand: command,
      executeAgentQueue: runQueue,
      updateAgentPolicy: updatePolicy,
      decideAgentApproval: approve,
      resumeAgentTask: resumeTask,
      cancelAgentTask: cancelTask,
      conveneAgentMeeting: conveneMeeting,
      closeAgentMeeting: closeMeeting,
      isLoaded,
      syncStatus,
      syncMessage,
      retrySync,
      importProspects: (places) => {
        const summary = { imported: 0, skipped: 0 };
        setData((d) => {
          const result = importPlacesIntoData(d, places);
          summary.imported = result.imported;
          summary.skipped = result.skipped;
          if (result.imported === 0 && result.skipped === 0) return d;
          return log({
            actor: "Você",
            action: "importou estabelecimentos",
            target: `${result.imported} novos, ${result.skipped} já existentes`,
            kind: "prospect",
          })(result.data);
        });
        return summary;
      },
      clearAllData,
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
      deleteClient: (id) => setData((d) => detachClientHistory(d, new Set([id]))),
      deleteAllClients: () =>
        setData((d) => detachClientHistory(d, new Set(d.clients.map((client) => client.id)))),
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
        setData((d) => {
          const clients = [...d.clients];
          const now = new Date().toISOString();
          const prospects = d.prospects.map((prospect) => {
            if (prospect.id !== id) return prospect;

            const nextProspect = { ...prospect, ...patch, updatedAt: now };
            if (!nextProspect.clientId && nextProspect.place) {
              const clientId = findClientIdForPlace(clients, nextProspect.place);
              if (clientId) {
                nextProspect.clientId = clientId;
              } else {
                const newClientId = uid();
                clients.unshift({
                  id: newClientId,
                  name: nextProspect.place.name,
                  company: nextProspect.place.name,
                  email: "",
                  phone: nextProspect.place.phone || "",
                  createdAt: now,
                  sourceProspectId: id,
                });
                nextProspect.clientId = newClientId;
              }
            }
            return nextProspect;
          });

          return { ...d, clients, prospects };
        }),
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
        setData((d) => {
          const prospect = d.prospects.find((item) => item.id === id);
          if (!prospect?.clientId) {
            return { ...d, prospects: d.prospects.filter((item) => item.id !== id) };
          }
          const client = d.clients.find((item) => item.id === prospect.clientId);
          const safeToRemove =
            client?.sourceProspectId === id && !prospectClientHasHistory(d, client.id, id);
          return {
            ...d,
            prospects: d.prospects.filter((item) => item.id !== id),
            clients: safeToRemove
              ? d.clients.filter((item) => item.id !== client.id)
              : d.clients.map((item) =>
                  item.id === client?.id ? { ...item, sourceProspectId: undefined } : item,
                ),
          };
        }),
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
      addProject: (p) => {
        const id = uid();
        setData((d) =>
          log({ actor: "Você", action: "criou projeto", target: p.name, kind: "project" })({
            ...d,
            projects: [{ ...p, id, members: ["RS"] }, ...d.projects],
          }),
        );
        return id;
      },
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
          transactions: d.transactions.map((transaction) =>
            transaction.projectId === id
              ? {
                  ...transaction,
                  projectId: undefined,
                  projectName:
                    transaction.projectName ||
                    d.projects.find((project) => project.id === id)?.name,
                }
              : transaction,
          ),
          financeRecurrences: d.financeRecurrences.map((recurrence) =>
            recurrence.projectId === id ? { ...recurrence, projectId: undefined } : recurrence,
          ),
          showcase: d.showcase.map((item) =>
            item.projectId === id ? { ...item, projectId: undefined } : item,
          ),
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
        setData((d) => {
          const client = t.clientId ? d.clients.find((item) => item.id === t.clientId) : undefined;
          const project = t.projectId
            ? d.projects.find((item) => item.id === t.projectId)
            : undefined;
          const account = t.accountId
            ? d.financeAccounts.find((item) => item.id === t.accountId)
            : undefined;
          return log({
            actor: t.type === "income" ? "Receita" : "Despesa",
            action: t.type === "income" ? "registrada" : "lançada",
            target: t.description,
            kind: "payment",
          })({
            ...d,
            transactions: [
              {
                ...t,
                clientName: t.clientName || client?.company || client?.name,
                projectName: t.projectName || project?.name,
                accountName: t.accountName || account?.name,
                id: uid(),
              },
              ...d.transactions,
            ],
          });
        }),
      addTransactions: (items) => {
        if (!items.length) return 0;
        const imported = items.map((item) => {
          const client = item.clientId
            ? data.clients.find((candidate) => candidate.id === item.clientId)
            : undefined;
          const project = item.projectId
            ? data.projects.find((candidate) => candidate.id === item.projectId)
            : undefined;
          const account = item.accountId
            ? data.financeAccounts.find((candidate) => candidate.id === item.accountId)
            : undefined;
          return {
            ...item,
            id: uid(),
            clientName: item.clientName || client?.company || client?.name,
            projectName: item.projectName || project?.name,
            accountName: item.accountName || account?.name,
          };
        });
        setData((current) =>
          log({
            actor: "Você",
            action: "importou lançamentos financeiros",
            target: `${imported.length} lançamentos`,
            kind: "payment",
          })({ ...current, transactions: [...imported, ...current.transactions] }),
        );
        return imported.length;
      },
      addInstallments: (transaction, count) =>
        setData((d) => {
          const installments = Math.max(2, Math.min(60, Math.floor(count)));
          const groupId = uid();
          const client = transaction.clientId
            ? d.clients.find((item) => item.id === transaction.clientId)
            : undefined;
          const project = transaction.projectId
            ? d.projects.find((item) => item.id === transaction.projectId)
            : undefined;
          const account = transaction.accountId
            ? d.financeAccounts.find((item) => item.id === transaction.accountId)
            : undefined;
          const amounts = splitInstallments(transaction.amount, installments);
          let date = transaction.date;
          const entries = Array.from({ length: installments }, (_, index) => {
            const entry = {
              ...transaction,
              clientName: transaction.clientName || client?.company || client?.name,
              projectName: transaction.projectName || project?.name,
              accountName: transaction.accountName || account?.name,
              id: uid(),
              amount: amounts[index] || 0,
              date,
              dueDate: date,
              status: index === 0 ? transaction.status : ("pending" as const),
              installmentGroupId: groupId,
              installmentIndex: index + 1,
              installmentCount: installments,
            };
            date = advanceFinanceDate(date, "monthly");
            return entry;
          });
          return log({
            actor: transaction.type === "income" ? "Receita parcelada" : "Despesa parcelada",
            action: "registrada",
            target: transaction.description,
            kind: "payment",
          })({ ...d, transactions: [...entries, ...d.transactions] });
        }),
      updateTransaction: (id, patch) =>
        setData((d) => ({
          ...d,
          transactions: d.transactions.map((transaction) =>
            transaction.id === id ? { ...transaction, ...patch } : transaction,
          ),
        })),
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
            x.id === id ? { ...x, status: "paid" as const, date: todayISO() } : x,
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
      addShowcaseProject: (p) => {
        const showcaseId = uid();
        setData((d) => {
          const now = new Date().toISOString().slice(0, 10);
          const completionDate = p.completedAt || now;
          const requestedProject = d.projects.find((project) => project.id === p.projectId);
          const projectId = requestedProject?.id || uid();
          const price = Math.max(0, Number(p.price) || 0);
          const linkedProject: Project = requestedProject
            ? { ...requestedProject, status: "completed", budget: price || requestedProject.budget }
            : {
                id: projectId,
                name: p.name,
                type: p.category || "Web App",
                status: "completed",
                budget: price,
                startDate: completionDate,
                dueDate: completionDate,
                priority: "medium",
                members: ["RS"],
                description: p.description,
              };
          const showcase: ShowcaseProject = {
            ...p,
            id: showcaseId,
            projectId,
            price,
            completedAt: completionDate,
            technologies: Array.isArray(p.technologies) ? p.technologies : [],
          };
          const remaining = portfolioReceivableAmount(showcase.price, d.transactions, projectId);
          const receivable: Transaction | null =
            remaining > 0
              ? {
                  id: uid(),
                  description: `Projeto: ${showcase.name}`,
                  category: "Projeto",
                  projectId,
                  projectName: linkedProject.name,
                  date: completionDate,
                  dueDate: completionDate,
                  amount: remaining,
                  type: "income",
                  status: "pending",
                  origin: "portfolio",
                  showcaseId,
                }
              : null;
          return log({
            actor: "Você",
            action: "adicionou ao portfólio",
            target: p.name,
            kind: "showcase",
          })({
            ...d,
            projects: requestedProject
              ? d.projects.map((project) =>
                  project.id === requestedProject.id ? linkedProject : project,
                )
              : [linkedProject, ...d.projects],
            showcase: [showcase, ...d.showcase],
            transactions: receivable ? [receivable, ...d.transactions] : d.transactions,
          });
        });
        return showcaseId;
      },
      updateShowcaseProject: (id, patch) =>
        setData((d) => {
          const current = d.showcase.find((item) => item.id === id);
          if (!current) return d;
          const updated = { ...current, ...patch };
          if (!current.projectId) {
            return { ...d, showcase: d.showcase.map((item) => (item.id === id ? updated : item)) };
          }
          const project = d.projects.find((item) => item.id === current.projectId);
          const price = Math.max(0, Number(updated.price) || 0);
          updated.price = price;
          const linkedTransactions = d.transactions.filter(
            (transaction) =>
              transaction.projectId === current.projectId && transaction.type === "income",
          );
          const remaining = portfolioReceivableAmount(
            updated.price,
            d.transactions,
            current.projectId,
            id,
          );
          const pending = linkedTransactions.find(
            (transaction) => transaction.showcaseId === id && transaction.status !== "paid",
          );
          let transactions = d.transactions;
          if (pending && remaining <= 0) {
            transactions = transactions.filter((transaction) => transaction.id !== pending.id);
          } else if (pending && remaining > 0) {
            transactions = transactions.map((transaction) =>
              transaction.id === pending.id
                ? {
                    ...transaction,
                    amount: remaining,
                    description: `Projeto: ${updated.name}`,
                    projectName: project?.name || transaction.projectName,
                    date: updated.completedAt,
                    dueDate: updated.completedAt,
                  }
                : transaction,
            );
          } else if (remaining > 0 && project) {
            transactions = [
              {
                id: uid(),
                description: `Projeto: ${updated.name}`,
                category: "Projeto",
                projectId: project.id,
                projectName: project.name,
                date: updated.completedAt,
                dueDate: updated.completedAt,
                amount: remaining,
                type: "income",
                status: "pending",
                origin: "portfolio",
                showcaseId: id,
              },
              ...transactions,
            ];
          }
          return {
            ...d,
            projects: project
              ? d.projects.map((item) =>
                  item.id === project.id ? { ...item, status: "completed", budget: price } : item,
                )
              : d.projects,
            showcase: d.showcase.map((item) => (item.id === id ? updated : item)),
            transactions,
          };
        }),
      deleteShowcaseProject: (id) =>
        setData((d) => ({
          ...d,
          showcase: d.showcase.filter((s) => s.id !== id),
        })),
      addFinanceAccount: (account) =>
        setData((d) => ({
          ...d,
          financeAccounts: [
            { ...account, id: uid(), createdAt: new Date().toISOString() },
            ...d.financeAccounts,
          ],
        })),
      updateFinanceAccount: (id, patch) =>
        setData((d) => ({
          ...d,
          financeAccounts: d.financeAccounts.map((account) =>
            account.id === id ? { ...account, ...patch } : account,
          ),
        })),
      deleteFinanceAccount: (id) =>
        setData((d) => {
          const account = d.financeAccounts.find((item) => item.id === id);
          const relatedCards = d.financeCards.filter((card) => card.accountId === id);
          const cardIds = new Set(relatedCards.map((card) => card.id));
          const cardNames = new Map(relatedCards.map((card) => [card.id, card.name]));
          return {
            ...d,
            financeAccounts: d.financeAccounts.filter((item) => item.id !== id),
            financeCards: d.financeCards.filter((card) => card.accountId !== id),
            transactions: d.transactions.map((transaction) => ({
              ...transaction,
              accountId: transaction.accountId === id ? undefined : transaction.accountId,
              accountName:
                transaction.accountId === id
                  ? transaction.accountName || account?.name
                  : transaction.cardId && cardIds.has(transaction.cardId)
                    ? transaction.accountName || cardNames.get(transaction.cardId)
                    : transaction.accountName,
              cardId:
                transaction.cardId && cardIds.has(transaction.cardId)
                  ? undefined
                  : transaction.cardId,
            })),
            financeTransfers: d.financeTransfers.map((transfer) => ({
              ...transfer,
              fromAccountId: transfer.fromAccountId === id ? undefined : transfer.fromAccountId,
              fromAccountName:
                transfer.fromAccountId === id
                  ? transfer.fromAccountName || account?.name
                  : transfer.fromAccountName,
              toAccountId: transfer.toAccountId === id ? undefined : transfer.toAccountId,
              toAccountName:
                transfer.toAccountId === id
                  ? transfer.toAccountName || account?.name
                  : transfer.toAccountName,
            })),
          };
        }),
      addFinanceCategory: (category) =>
        setData((d) => ({ ...d, financeCategories: [category, ...d.financeCategories] })),
      deleteFinanceCategory: (id) =>
        setData((d) => {
          const category = d.financeCategories.find((item) => item.id === id);
          return {
            ...d,
            financeCategories: d.financeCategories.filter((item) => item.id !== id),
            transactions: d.transactions.map((transaction) =>
              transaction.categoryId === id
                ? {
                    ...transaction,
                    categoryId: undefined,
                    category: transaction.category || category?.name || "Outros",
                  }
                : transaction,
            ),
            financeBudgets: d.financeBudgets.filter((budget) => budget.categoryId !== id),
          };
        }),
      addFinanceBudget: (budget) =>
        setData((d) => {
          const existing = d.financeBudgets.find(
            (item) => item.categoryId === budget.categoryId && item.month === budget.month,
          );
          return {
            ...d,
            financeBudgets: existing
              ? d.financeBudgets.map((item) =>
                  item.id === existing.id ? { ...item, ...budget } : item,
                )
              : [{ ...budget, id: uid() }, ...d.financeBudgets],
          };
        }),
      deleteFinanceBudget: (id) =>
        setData((d) => ({
          ...d,
          financeBudgets: d.financeBudgets.filter((item) => item.id !== id),
        })),
      addFinanceCard: (card) =>
        setData((d) => {
          const account = card.accountId
            ? d.financeAccounts.find((item) => item.id === card.accountId)
            : undefined;
          const accountId = account?.id || uid();
          const accountRecord: FinanceAccount | null = account
            ? null
            : {
                id: accountId,
                name: card.name,
                type: "credit_card",
                openingBalance: 0,
                color: "#6f72a8",
                createdAt: new Date().toISOString(),
              };
          return {
            ...d,
            financeAccounts: accountRecord
              ? [accountRecord, ...d.financeAccounts]
              : d.financeAccounts,
            financeCards: [{ ...card, accountId, id: uid() }, ...d.financeCards],
          };
        }),
      updateFinanceCard: (id, patch) =>
        setData((d) => {
          const current = d.financeCards.find((item) => item.id === id);
          if (!current) return d;
          const updated = { ...current, ...patch };
          return {
            ...d,
            financeCards: d.financeCards.map((item) => (item.id === id ? updated : item)),
            financeAccounts: d.financeAccounts.map((account) =>
              account.id === current.accountId && patch.name
                ? { ...account, name: patch.name }
                : account,
            ),
          };
        }),
      deleteFinanceCard: (id) =>
        setData((d) => {
          const card = d.financeCards.find((item) => item.id === id);
          if (!card) return d;
          const account = d.financeAccounts.find((item) => item.id === card.accountId);
          return {
            ...d,
            financeCards: d.financeCards.filter((item) => item.id !== id),
            financeAccounts: d.financeAccounts.filter((item) => item.id !== card.accountId),
            transactions: d.transactions.map((transaction) =>
              transaction.cardId === id
                ? {
                    ...transaction,
                    cardId: undefined,
                    accountId: undefined,
                    accountName: transaction.accountName || account?.name || card.name,
                  }
                : transaction,
            ),
            financeTransfers: d.financeTransfers.map((transfer) => ({
              ...transfer,
              fromAccountId:
                transfer.fromAccountId === card.accountId ? undefined : transfer.fromAccountId,
              fromAccountName:
                transfer.fromAccountId === card.accountId
                  ? transfer.fromAccountName || account?.name || card.name
                  : transfer.fromAccountName,
              toAccountId:
                transfer.toAccountId === card.accountId ? undefined : transfer.toAccountId,
              toAccountName:
                transfer.toAccountId === card.accountId
                  ? transfer.toAccountName || account?.name || card.name
                  : transfer.toAccountName,
            })),
          };
        }),
      addFinanceRecurrence: (recurrence) =>
        setData((d) => ({
          ...d,
          financeRecurrences: [{ ...recurrence, id: uid() }, ...d.financeRecurrences],
        })),
      updateFinanceRecurrence: (id, patch) =>
        setData((d) => ({
          ...d,
          financeRecurrences: d.financeRecurrences.map((item) =>
            item.id === id ? { ...item, ...patch } : item,
          ),
        })),
      deleteFinanceRecurrence: (id) =>
        setData((d) => ({
          ...d,
          financeRecurrences: d.financeRecurrences.filter((item) => item.id !== id),
        })),
      generateRecurringTransactions: () => {
        let generated = 0;
        setData((d) => {
          const result = materializeRecurringTransactions(d);
          generated = result.generated;
          if (!result.changed) return d;
          const updated = {
            ...d,
            transactions: result.transactions,
            financeRecurrences: result.recurrences,
          };
          return generated
            ? log({
                actor: "Nexus",
                action: "gerou lançamentos recorrentes",
                target: `${generated} lançamentos`,
                kind: "payment" as ActivityEntry["kind"],
              })(updated)
            : updated;
        });
        return generated;
      },
      addFinanceGoal: (goal) =>
        setData((d) => ({ ...d, financeGoals: [{ ...goal, id: uid() }, ...d.financeGoals] })),
      updateFinanceGoal: (id, patch) =>
        setData((d) => ({
          ...d,
          financeGoals: d.financeGoals.map((goal) =>
            goal.id === id ? { ...goal, ...patch } : goal,
          ),
        })),
      deleteFinanceGoal: (id) =>
        setData((d) => ({ ...d, financeGoals: d.financeGoals.filter((goal) => goal.id !== id) })),
      addFinanceTransfer: (transfer) =>
        setData((d) => {
          if (transfer.fromAccountId === transfer.toAccountId || transfer.amount <= 0) return d;
          const from = d.financeAccounts.find((item) => item.id === transfer.fromAccountId);
          const to = d.financeAccounts.find((item) => item.id === transfer.toAccountId);
          if (!from || !to) return d;
          return log({
            actor: "Você",
            action: "transferiu entre contas",
            target: `${from.name} → ${to.name}`,
            kind: "payment",
          })({
            ...d,
            financeTransfers: [
              { ...transfer, id: uid(), fromAccountName: from.name, toAccountName: to.name },
              ...d.financeTransfers,
            ],
          });
        }),
      deleteFinanceTransfer: (id) =>
        setData((d) => ({
          ...d,
          financeTransfers: d.financeTransfers.filter((item) => item.id !== id),
        })),
    };
  }, [
    data,
    isLoaded,
    syncStatus,
    syncMessage,
    retrySync,
    clearAllData,
    setData,
    user?.id,
    userDisplayName,
    session?.access_token,
  ]);

  agentQueueRef.current = value.executeAgentQueue;

  useEffect(() => {
    if (!isLoaded || !user?.id) return;
    const reconciled = reconcileAgentRuntime(dataRef.current, todayISO(), new Date().toISOString());
    if (reconciled !== dataRef.current) setData(reconciled);
  }, [isLoaded, user?.id, setData]);

  useEffect(() => {
    if (!isLoaded || !user?.id) return;
    const tick = () => {
      if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
      const run = dataRef.current.officeRuns.find(
        (item) => item.day === todayISO() && item.status === "authorized",
      );
      if (!run) return;
      void agentQueueRef.current();
    };
    const timer = window.setInterval(tick, 5_000);
    window.addEventListener("focus", tick);
    window.addEventListener("online", tick);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", tick);
      window.removeEventListener("online", tick);
    };
  }, [isLoaded, user?.id]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}

/* ---------- derived helpers ---------- */

export function projectProgress(
  tasks: Task[],
  projectId: string,
  projectStatus?: Project["status"],
) {
  if (projectStatus === "completed") return 100;
  const list = tasks.filter((t) => t.projectId === projectId);
  if (!list.length) return 0;
  return Math.round((list.filter((t) => t.status === "done").length / list.length) * 100);
}

export function useMetrics() {
  const { data } = useStore();
  return useMemo(() => {
    const income = data.transactions.filter((t) => t.type === "income");
    const financialSummary = getFinanceSummary(data);
    const revenue = financialSummary.incomeReceived;
    const expenseTotal = financialSummary.expensesPaid;
    const outstanding = financialSummary.receivable;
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
    const portfolioValue = data.showcase.reduce((sum, project) => sum + (project.price || 0), 0);
    const portfolioCount = data.showcase.length;
    const projectBudgetTotal = data.projects.reduce(
      (sum, project) => sum + (project.budget || 0),
      0,
    );
    const completedProjects = data.projects.filter((project) => project.status === "completed");
    const completedProjectValue = completedProjects.reduce(
      (sum, project) => sum + (project.budget || 0),
      0,
    );
    const realizedValue = portfolioCount > 0 ? portfolioValue : completedProjectValue;
    const realizedCount = portfolioCount > 0 ? portfolioCount : completedProjects.length;
    return {
      revenue,
      expenses: expenseTotal,
      profit: financialSummary.net,
      outstanding,
      activeProjects,
      projectCount: data.projects.length,
      projectBudgetTotal,
      portfolioValue,
      portfolioCount,
      realizedValue,
      realizedCount,
      openTasks,
      overdueTasks,
      overdueInvoices,
      currentMonthRevenue,
      previousMonthRevenue,
      revenueChangePercent,
    };
  }, [data]);
}
