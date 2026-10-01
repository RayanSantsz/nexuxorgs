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
import { classifyWebsiteUrl, type GooglePlaceResult } from "./google-places";
import {
  applyWorkspaceChanges,
  compactSyncChanges,
  diffWorkspace,
  isSyncChange,
  mergeInitialWorkspace,
  readCloudWorkspace,
  writeCloudWorkspace,
  type SyncChange,
} from "./workspace-sync";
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
const SYNC_KEY = "nexus_business_os_sync_v1";
const MAX_BACKUP_CHARS = 5_000_000;

export type SyncStatus = "loading" | "saving" | "synced" | "pending" | "error" | "local";

function syncStorageKey(userId: string) {
  return `${SYNC_KEY}:${userId}`;
}

function migrationStorageKey(userId: string) {
  return `${SYNC_KEY}:migrated:${userId}`;
}

function syncErrorMessage(error: unknown): string {
  const code = error && typeof error === "object" && "code" in error ? String(error.code) : "";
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

function normalizedPhone(value: unknown): string {
  return String(value || "").replace(/\D/g, "");
}

function normalizedWebsiteHost(value: unknown): string {
  const raw = String(value || "").trim();
  if (!raw) return "";
  try {
    const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    return url.hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return "";
  }
}

function normalizedText(value: unknown): string {
  return String(value || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function findClientIdForPlace(clients: Client[], place: GooglePlaceResult): string | undefined {
  const phone = normalizedPhone(place.phone);
  const name = place.name.trim().toLowerCase();
  return clients.find((client) => {
    const samePhone = phone.length >= 10 && normalizedPhone(client.phone) === phone;
    const sameCompany =
      String(client.company || "")
        .trim()
        .toLowerCase() === name;
    return samePhone || sameCompany;
  })?.id;
}

function sameImportedPlace(prospect: Prospect, place: GooglePlaceResult): boolean {
  if (prospect.placeId === place.id) return true;
  const savedPlace = prospect.place;
  if (!savedPlace) return false;
  const phone = normalizedPhone(place.phone);
  const savedPhone = normalizedPhone(savedPlace.phone);
  if (phone.length >= 10 && savedPhone === phone) return true;

  const domain = normalizedWebsiteHost(place.website);
  if (domain && domain === normalizedWebsiteHost(savedPlace.website)) return true;

  return (
    normalizedText(savedPlace.name) === normalizedText(place.name) &&
    normalizedText(savedPlace.address) === normalizedText(place.address)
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
      return { ...item, clientId, place, tags } as Prospect;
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
    return {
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
  syncStatus: SyncStatus;
  syncMessage: string | null;
  retrySync: () => void;
  addClient: (c: Omit<Client, "id" | "createdAt">) => void;
  addClients: (clients: Array<Omit<Client, "id" | "createdAt">>) => number;
  updateClient: (id: string, patch: Partial<Client>) => void;
  deleteClient: (id: string) => void;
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
  clearAllData: () => void;
  exportData: () => string;
  importData: (raw: string) => { error: string | null };
}

const StoreContext = createContext<StoreValue | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const { user, isLocalSession } = useAuth();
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
        if (cloud) {
          const parsed = parseAppData(JSON.stringify(cloud.data));
          if (!parsed) throw new Error("invalid_cloud_workspace");
          remote = parsed;
          remoteWasNormalized = JSON.stringify(cloud.data) !== JSON.stringify(parsed);
        } else {
          const legacy = await fetchRemoteAppData(userId);
          if (legacy === null) throw new Error("legacy_data_unavailable");
          const parsed = parseAppData(JSON.stringify({ ...EMPTY_DATA, ...legacy }));
          if (!parsed) throw new Error("invalid_legacy_workspace");
          remote = parsed;
          remoteWasNormalized = true;
        }
        if (userIdRef.current !== userId) return;
        const migratedKey = migrationStorageKey(userId);
        const needsLocalImport =
          hadLocalDataRef.current && localStorage.getItem(migratedKey) !== "1";
        const base = needsLocalImport ? mergeInitialWorkspace(dataRef.current, remote) : remote;
        const captured = [...pendingRef.current];
        const target = applyWorkspaceChanges(base, captured);
        const mustWrite = !cloud || remoteWasNormalized || needsLocalImport || captured.length > 0;
        if (mustWrite) {
          const newVersion = await writeCloudWorkspace(userId, target, cloud?.version || 0);
          if (newVersion === null) continue;
          if (userIdRef.current !== userId) return;
          pendingRef.current = pendingRef.current.slice(captured.length);
          completed = true;
        } else {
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
      if (document.visibilityState === "visible" && navigator.onLine) retrySync();
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [user?.id, isLocalSession, retrySync]);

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

    return {
      data,
      isLoaded,
      syncStatus,
      syncMessage,
      retrySync,
      importProspects: (places) => {
        const uniquePlaces = Array.from(new Map(places.map((place) => [place.id, place])).values());
        const summary = { imported: 0, skipped: 0 };
        setData((d) => {
          const clients = [...d.clients];
          const prospects = [...d.prospects];
          const now = new Date().toISOString();
          for (const place of uniquePlaces) {
            const websiteKind = place.websiteKind || classifyWebsiteUrl(place.website);
            const normalizedPlace = { ...place, websiteKind };
            const existing = prospects.find((prospect) => sameImportedPlace(prospect, place));
            let clientId = existing?.clientId || findClientIdForPlace(clients, normalizedPlace);
            if (!clientId) {
              clientId = uid();
              clients.unshift({
                id: clientId,
                name: normalizedPlace.name,
                company: normalizedPlace.name,
                email: "",
                phone: normalizedPlace.phone || "",
                createdAt: now,
              });
            }
            const tags = [websiteKind === "business" ? "tem site" : "sem site"];
            if (existing) {
              existing.clientId = clientId;
              existing.place = normalizedPlace;
              existing.tags = [
                ...existing.tags.filter((tag) => tag !== "tem site" && tag !== "sem site"),
                ...tags,
              ];
              existing.updatedAt = now;
              summary.skipped += 1;
              continue;
            }
            prospects.push({
              id: uid(),
              placeId: normalizedPlace.id,
              clientId,
              place: normalizedPlace,
              stage: "new",
              notes: "",
              tags,
              createdAt: now,
              updatedAt: now,
            });
            summary.imported += 1;
          }
          if (summary.imported === 0 && summary.skipped === 0) return d;
          return log({
            actor: "Você",
            action: "importou estabelecimentos",
            target: `${summary.imported} novos, ${summary.skipped} já existentes`,
            kind: "prospect",
          })({ ...d, clients, prospects });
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
  }, [data, isLoaded, syncStatus, syncMessage, retrySync, clearAllData, setData]);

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
      profit: revenue - expenseTotal,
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
