import { classifyWebsiteUrl, type GooglePlaceResult } from "./google-places";
import type { AppData, Client, Prospect } from "./types";

const uid = () => {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return Math.random().toString(36).slice(2, 10);
};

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

export function findClientIdForPlace(
  clients: Client[],
  place: GooglePlaceResult,
): string | undefined {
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

/** A place is the same opportunity when the stable source or public identity matches. */
export function sameImportedPlace(prospect: Prospect, place: GooglePlaceResult): boolean {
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

export interface ImportPlacesResult {
  data: AppData;
  imported: number;
  skipped: number;
  importedProspectIds: string[];
  existingProspectIds: string[];
}

/**
 * Pure import used both by the owner UI and by the prospecting agent. It keeps
 * the existing deduplication rules: placeId, phone, website domain and the
 * name + address pair. Re-importing only enriches existing records.
 */
export function importPlacesIntoData(
  data: AppData,
  places: GooglePlaceResult[],
): ImportPlacesResult {
  const uniquePlaces = Array.from(new Map(places.map((place) => [place.id, place])).values());
  if (uniquePlaces.length === 0) {
    return {
      data,
      imported: 0,
      skipped: 0,
      importedProspectIds: [],
      existingProspectIds: [],
    };
  }

  const clients = [...data.clients];
  const prospects = data.prospects.map((prospect) => ({
    ...prospect,
    tags: [...prospect.tags],
  }));
  const importedProspectIds: string[] = [];
  const existingProspectIds: string[] = [];
  const now = new Date().toISOString();

  for (const place of uniquePlaces) {
    const websiteKind = place.websiteKind || classifyWebsiteUrl(place.website);
    const normalizedPlace = { ...place, websiteKind };
    const existing = prospects.find((prospect) => sameImportedPlace(prospect, place));
    const prospectId = existing?.id || uid();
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
        sourceProspectId: prospectId,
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
      existingProspectIds.push(existing.id);
      continue;
    }
    prospects.push({
      id: prospectId,
      placeId: normalizedPlace.id,
      clientId,
      place: normalizedPlace,
      stage: "new",
      notes: "",
      tags,
      source: "google_places",
      createdAt: now,
      updatedAt: now,
    });
    importedProspectIds.push(prospectId);
  }

  const imported = importedProspectIds.length;
  const skipped = existingProspectIds.length;
  if (imported === 0 && skipped === 0) {
    return { data, imported, skipped, importedProspectIds, existingProspectIds };
  }
  return {
    data: { ...data, clients, prospects },
    imported,
    skipped,
    importedProspectIds,
    existingProspectIds,
  };
}

export function prospectWebsiteKind(prospect: Prospect): "business" | "social" | "none" {
  const place = prospect.place;
  if (place?.websiteKind) return place.websiteKind;
  if (place?.website) return classifyWebsiteUrl(place.website);
  return prospect.tags.includes("tem site") ? "business" : "none";
}
