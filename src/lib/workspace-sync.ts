import { supabase } from "./supabase";
import { EMPTY_DATA } from "./mock-data";
import type { AppData, Client } from "./types";

type ListField = Exclude<keyof AppData, "contractTemplate" | "budgetPricingRules">;

export type SyncChange =
  | { field: ListField; kind: "put"; id: string; value: Record<string, unknown> }
  | { field: ListField; kind: "remove"; id: string }
  | { field: ListField; kind: "order"; ids: string[] }
  | {
      field: "contractTemplate" | "budgetPricingRules";
      kind: "set";
      value: string | AppData["budgetPricingRules"];
    };

const LIST_FIELDS: ListField[] = [
  "clients",
  "prospects",
  "messageTemplates",
  "serviceCatalog",
  "documents",
  "projects",
  "tasks",
  "transactions",
  "events",
  "activity",
  "files",
  "showcase",
];
const LIST_FIELD_SET = new Set<string>(LIST_FIELDS);

export function isSyncChange(value: unknown): value is SyncChange {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  if (item["kind"] === "set") {
    return (
      (item["field"] === "contractTemplate" && typeof item["value"] === "string") ||
      (item["field"] === "budgetPricingRules" &&
        Boolean(item["value"] && typeof item["value"] === "object"))
    );
  }
  if (typeof item["field"] !== "string" || !LIST_FIELD_SET.has(item["field"])) return false;
  if (item["kind"] === "order") {
    return Array.isArray(item["ids"]) && item["ids"].every((id) => typeof id === "string");
  }
  if (typeof item["id"] !== "string") return false;
  if (item["kind"] === "remove") return true;
  return (
    item["kind"] === "put" &&
    Boolean(
      item["value"] &&
      typeof item["value"] === "object" &&
      (item["value"] as Record<string, unknown>)["id"] === item["id"],
    )
  );
}

/** Keep only the latest operation for each record or ordering decision. */
export function compactSyncChanges(changes: SyncChange[]): SyncChange[] {
  const latest = new Map<string, SyncChange>();
  for (const change of changes) {
    const key =
      change.kind === "set"
        ? `set:${change.field}`
        : change.kind === "order"
          ? `order:${change.field}`
          : `record:${change.field}:${change.id}`;
    latest.delete(key);
    latest.set(key, change);
  }
  const items = [...latest.values()];
  return [
    ...items.filter((change) => change.kind !== "order"),
    ...items.filter((change) => change.kind === "order"),
  ];
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const recordId = (item: { id: string }) => String(item.id);

export function diffWorkspace(before: AppData, after: AppData): SyncChange[] {
  const changes: SyncChange[] = [];
  for (const field of LIST_FIELDS) {
    const oldList = before[field] as Array<{ id: string }>;
    const newList = after[field] as Array<{ id: string }>;
    if (oldList === newList || same(oldList, newList)) continue;
    const oldById = new Map(oldList.map((item) => [recordId(item), item]));
    const newById = new Map(newList.map((item) => [recordId(item), item]));
    for (const item of newList) {
      const id = recordId(item);
      if (!same(oldById.get(id), item)) {
        changes.push({ field, kind: "put", id, value: item as Record<string, unknown> });
      }
    }
    for (const id of oldById.keys()) {
      if (!newById.has(id)) changes.push({ field, kind: "remove", id });
    }
    const oldOrder = oldList.map(recordId);
    const newOrder = newList.map(recordId);
    if (!same(oldOrder, newOrder)) changes.push({ field, kind: "order", ids: newOrder });
  }
  if (before.contractTemplate !== after.contractTemplate) {
    changes.push({ field: "contractTemplate", kind: "set", value: after.contractTemplate });
  }
  if (!same(before.budgetPricingRules, after.budgetPricingRules)) {
    changes.push({ field: "budgetPricingRules", kind: "set", value: after.budgetPricingRules });
  }
  return changes;
}

export function applyWorkspaceChanges(source: AppData, changes: SyncChange[]): AppData {
  const next = structuredClone(source);
  for (const change of changes) {
    if (change.kind === "set") {
      if (change.field === "contractTemplate") next.contractTemplate = change.value as string;
      else next.budgetPricingRules = change.value as AppData["budgetPricingRules"];
      continue;
    }
    const items = next[change.field] as Array<{ id: string }>;
    if (change.kind === "remove") {
      (next as unknown as Record<string, unknown>)[change.field] = items.filter(
        (item) => recordId(item) !== change.id,
      );
    } else if (change.kind === "put") {
      const index = items.findIndex((item) => recordId(item) === change.id);
      if (index < 0) items.push(change.value as { id: string });
      else items[index] = change.value as { id: string };
    } else {
      const byId = new Map(items.map((item) => [recordId(item), item]));
      const ordered = change.ids.flatMap((id) => {
        const item = byId.get(id);
        if (item) byId.delete(id);
        return item ? [item] : [];
      });
      (next as unknown as Record<string, unknown>)[change.field] = [...ordered, ...byId.values()];
    }
  }
  return next;
}

function clientIdentity(client: Client): string[] {
  const email = String(client.email || "")
    .trim()
    .toLowerCase();
  const phone = String(client.phone || "").replace(/\D/g, "");
  const company = String(client.company || "")
    .trim()
    .toLowerCase();
  const name = String(client.name || "")
    .trim()
    .toLowerCase();
  return [
    email && `email:${email}`,
    phone.length >= 10 && `phone:${phone}`,
    name && company && `contact:${name}|${company}`,
  ].filter(Boolean) as string[];
}

/** First import only: keep local edits, carry over cloud records not already present. */
export function mergeInitialWorkspace(local: AppData | null, remote: AppData): AppData {
  if (!local) return remote;
  const result = structuredClone(local);
  const knownClients = new Map<string, string>();
  for (const client of result.clients) {
    knownClients.set(`id:${client.id}`, client.id);
    for (const key of clientIdentity(client)) knownClients.set(key, client.id);
  }
  const clientIdMap = new Map<string, string>();
  for (const client of remote.clients) {
    const match = [`id:${client.id}`, ...clientIdentity(client)]
      .map((key) => knownClients.get(key))
      .find(Boolean);
    if (match) {
      clientIdMap.set(client.id, match);
      const existing = result.clients.find((item) => item.id === match);
      if (existing && !existing.name?.trim() && client.name?.trim()) existing.name = client.name;
    } else {
      result.clients.push(client);
      knownClients.set(`id:${client.id}`, client.id);
      for (const key of clientIdentity(client)) knownClients.set(key, client.id);
    }
  }
  for (const field of LIST_FIELDS) {
    if (field === "clients") continue;
    const current = result[field] as Array<{ id: string; placeId?: string; clientId?: string }>;
    const incoming = remote[field] as Array<{ id: string; placeId?: string; clientId?: string }>;
    const ids = new Set(current.map((item) => recordId(item)));
    const placeIds = field === "prospects" ? new Set(current.map((item) => item.placeId)) : null;
    for (const item of incoming) {
      if (ids.has(recordId(item)) || (placeIds && placeIds.has(item.placeId))) {
        if (field === "prospects") {
          const existing = current.find(
            (entry) => recordId(entry) === recordId(item) || entry.placeId === item.placeId,
          ) as (typeof item & { place?: unknown }) | undefined;
          const incomingPlace = (item as typeof item & { place?: unknown }).place;
          if (existing) {
            if (!existing.place && incomingPlace) existing.place = incomingPlace;
            if (!existing.clientId && item.clientId) {
              existing.clientId = clientIdMap.get(item.clientId) || item.clientId;
            }
          }
        }
        continue;
      }
      const remapped =
        item.clientId && clientIdMap.has(item.clientId)
          ? { ...item, clientId: clientIdMap.get(item.clientId) || item.clientId }
          : item;
      current.push(remapped);
      ids.add(recordId(item));
      if (placeIds) placeIds.add(item.placeId);
    }
  }
  if (result.contractTemplate === EMPTY_DATA.contractTemplate) {
    result.contractTemplate = remote.contractTemplate;
  }
  if (same(result.budgetPricingRules, EMPTY_DATA.budgetPricingRules)) {
    result.budgetPricingRules = remote.budgetPricingRules;
  }
  if (same(result.serviceCatalog, EMPTY_DATA.serviceCatalog)) {
    result.serviceCatalog = remote.serviceCatalog;
  }
  return result;
}

export interface CloudWorkspace {
  data: unknown;
  version: number;
}

export async function readCloudWorkspace(userId: string): Promise<CloudWorkspace | null> {
  const { data, error } = await supabase
    .from("nexus_workspaces")
    .select("data,version")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return { data: data.data, version: Number(data.version) || 0 };
}

/** null means another device won the version race; caller reads and retries. */
export async function writeCloudWorkspace(
  userId: string,
  data: AppData,
  expectedVersion: number,
): Promise<number | null> {
  if (expectedVersion === 0) {
    const inserted = await supabase
      .from("nexus_workspaces")
      .insert({ user_id: userId, data, version: 1 })
      .select("version")
      .single();
    if (inserted.error?.code === "23505") return null;
    if (inserted.error) throw inserted.error;
    return Number(inserted.data.version);
  }
  const updated = await supabase
    .from("nexus_workspaces")
    .update({ data, version: expectedVersion + 1, updated_at: new Date().toISOString() })
    .eq("user_id", userId)
    .eq("version", expectedVersion)
    .select("version")
    .maybeSingle();
  if (updated.error) throw updated.error;
  return updated.data ? Number(updated.data.version) : null;
}
