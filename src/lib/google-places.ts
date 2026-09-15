import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export interface GooglePlaceResult {
  id: string;
  name: string;
  address: string;
  phone: string;
  website: string;
  mapsUrl: string;
  rating: number | null;
  reviewCount: number | null;
  category: string;
  types: string[];
  latitude: number | null;
  longitude: number | null;
  openingHours: string[];
}

interface GooglePlacesResponse {
  places?: GooglePlace[];
}

interface GooglePlace {
  id?: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  nationalPhoneNumber?: string;
  internationalPhoneNumber?: string;
  websiteUri?: string;
  googleMapsUri?: string;
  rating?: number;
  userRatingCount?: number;
  primaryType?: string;
  types?: string[];
  location?: { latitude?: number; longitude?: number };
  regularOpeningHours?: { weekdayDescriptions?: string[] };
}

interface SupabaseUserResponse {
  id?: string;
}

const SEARCH_FIELDS = [
  "places.id",
  "places.displayName",
  "places.formattedAddress",
  "places.nationalPhoneNumber",
  "places.internationalPhoneNumber",
  "places.websiteUri",
  "places.googleMapsUri",
  "places.rating",
  "places.userRatingCount",
  "places.primaryType",
  "places.types",
  "places.location",
  "places.regularOpeningHours",
].join(",");
const DETAILS_FIELDS = SEARCH_FIELDS.replaceAll("places.", "");

const placeInput = z.object({
  accessToken: z.string().min(20).max(4096),
  query: z.string().trim().min(2).max(180),
  pageSize: z.number().int().min(1).max(20).default(12),
});

const detailsInput = z.object({
  accessToken: z.string().min(20).max(4096),
  placeId: z.string().trim().min(8).max(256),
});

const rateLimit = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT_WINDOW_MS = 60_000;
const MAX_RATE_LIMIT_KEYS = 10_000;

function serverEnv(name: string): string {
  return typeof process !== "undefined" ? process.env[name]?.trim() || "" : "";
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timeout: ReturnType<typeof setTimeout> | undefined;
  const timer = new Promise<never>((_, reject) => {
    timeout = setTimeout(() => reject(new Error("request_timeout")), timeoutMs);
  });
  try {
    return await Promise.race([promise, timer]);
  } finally {
    if (timeout) clearTimeout(timeout);
  }
}

async function assertAuthenticated(accessToken: string): Promise<string> {
  const supabaseUrl = serverEnv("VITE_SUPABASE_URL").replace(/\/$/, "");
  const anonKey = serverEnv("VITE_SUPABASE_PUBLISHABLE_KEY") || serverEnv("VITE_SUPABASE_ANON_KEY");
  if (!supabaseUrl || !anonKey) throw new Error("supabase_not_configured");

  const response = await withTimeout(
    fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${accessToken}`,
      },
    }),
    5000,
  );
  if (!response.ok) throw new Error("unauthorized");
  const user = (await response.json()) as SupabaseUserResponse;
  if (!user.id) throw new Error("unauthorized");
  return user.id;
}

function enforceRateLimit(userId: string): void {
  const now = Date.now();
  const current = rateLimit.get(userId);
  if (!current || current.resetAt <= now) {
    if (rateLimit.size >= MAX_RATE_LIMIT_KEYS) {
      for (const [key, value] of rateLimit) {
        if (value.resetAt <= now) rateLimit.delete(key);
      }
    }
    if (rateLimit.size >= MAX_RATE_LIMIT_KEYS) throw new Error("rate_limited");
    rateLimit.set(userId, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return;
  }
  if (current.count >= 20) throw new Error("rate_limited");
  current.count += 1;
}

function mapPlace(place: GooglePlace): GooglePlaceResult | null {
  if (!place.id) return null;
  return {
    id: place.id,
    name: place.displayName?.text || "Estabelecimento sem nome",
    address: place.formattedAddress || "Endereço não informado",
    phone: place.internationalPhoneNumber || place.nationalPhoneNumber || "",
    website: place.websiteUri || "",
    mapsUrl:
      place.googleMapsUri || `https://www.google.com/maps/search/?api=1&query=place_id:${place.id}`,
    rating: typeof place.rating === "number" ? place.rating : null,
    reviewCount: typeof place.userRatingCount === "number" ? place.userRatingCount : null,
    category:
      place.primaryType?.replaceAll("_", " ") ||
      place.types?.[0]?.replaceAll("_", " ") ||
      "Estabelecimento",
    types: place.types || [],
    latitude: typeof place.location?.latitude === "number" ? place.location.latitude : null,
    longitude: typeof place.location?.longitude === "number" ? place.location.longitude : null,
    openingHours: place.regularOpeningHours?.weekdayDescriptions || [],
  };
}

async function fetchGoogle<T>(
  url: string,
  options: RequestInit,
  apiKey: string,
  fieldMask: string,
): Promise<T> {
  const response = await withTimeout(
    fetch(url, {
      ...options,
      headers: {
        ...(options.headers || {}),
        "X-Goog-Api-Key": apiKey,
        "X-Goog-FieldMask": fieldMask,
      },
    }),
    10_000,
  );
  if (!response.ok) throw new Error("places_request_failed");
  return (await response.json()) as T;
}

export const searchGooglePlaces = createServerFn({ method: "POST" })
  .validator(placeInput)
  .handler(async ({ data }) => {
    const userId = await assertAuthenticated(data.accessToken);
    enforceRateLimit(userId);
    const apiKey = serverEnv("GOOGLE_PLACES_API_KEY");
    if (!apiKey) throw new Error("google_places_not_configured");

    const payload = await fetchGoogle<GooglePlacesResponse>(
      "https://places.googleapis.com/v1/places:searchText",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          textQuery: data.query,
          pageSize: data.pageSize,
          languageCode: "pt-BR",
        }),
      },
      apiKey,
      SEARCH_FIELDS,
    );

    return {
      places: (payload.places || [])
        .map(mapPlace)
        .filter((place): place is GooglePlaceResult => Boolean(place)),
    };
  });

export const getGooglePlaceDetails = createServerFn({ method: "POST" })
  .validator(detailsInput)
  .handler(async ({ data }) => {
    const userId = await assertAuthenticated(data.accessToken);
    enforceRateLimit(userId);
    const apiKey = serverEnv("GOOGLE_PLACES_API_KEY");
    if (!apiKey) throw new Error("google_places_not_configured");

    const payload = await fetchGoogle<GooglePlace>(
      `https://places.googleapis.com/v1/places/${encodeURIComponent(data.placeId)}`,
      { method: "GET" },
      apiKey,
      DETAILS_FIELDS,
    );
    return { place: mapPlace(payload) };
  });

export function placesErrorMessage(error: unknown): string {
  const code = error instanceof Error ? error.message : "";
  if (code === "google_places_not_configured") {
    return "A busca não está disponível agora. Tente novamente mais tarde.";
  }
  if (code === "unauthorized" || code === "supabase_not_configured") {
    return "Sua sessão não pôde ser validada. Entre novamente para pesquisar estabelecimentos.";
  }
  if (code === "rate_limited") {
    return "Limite de buscas atingido. Aguarde um minuto antes de tentar novamente.";
  }
  if (code === "request_timeout" || code === "places_request_failed") {
    return "O Google Maps demorou para responder. Revise a conexão e tente novamente.";
  }
  return "Não foi possível buscar estabelecimentos agora. Tente novamente.";
}
