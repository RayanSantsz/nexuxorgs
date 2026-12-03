import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export interface GooglePlaceResult {
  id: string;
  name: string;
  address: string;
  phone: string;
  website: string;
  websiteKind: WebsiteKind;
  mapsUrl: string;
  rating: number | null;
  reviewCount: number | null;
  category: string;
  types: string[];
  latitude: number | null;
  longitude: number | null;
  openingHours: string[];
}

export type WebsiteKind = "business" | "social" | "none";

const SOCIAL_HOSTS = new Set([
  "instagram.com",
  "facebook.com",
  "fb.com",
  "tiktok.com",
  "linkedin.com",
  "linktr.ee",
  "beacons.ai",
  "bio.link",
  "solo.to",
  "lnk.bio",
  "youtube.com",
  "youtu.be",
]);

function hostnameMatches(hostname: string, domain: string): boolean {
  return hostname === domain || hostname.endsWith(`.${domain}`);
}

/** Classifies the URL returned by Google without treating social profiles as business websites. */
export function classifyWebsiteUrl(value: string | undefined | null): WebsiteKind {
  const raw = String(value || "").trim();
  if (!raw) return "none";
  try {
    const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    const hostname = url.hostname.toLowerCase().replace(/^www\./, "");
    if (!hostname) return "none";
    if ([...SOCIAL_HOSTS].some((domain) => hostnameMatches(hostname, domain))) {
      return "social";
    }
    return url.protocol === "http:" || url.protocol === "https:" ? "business" : "none";
  } catch {
    return "none";
  }
}

export function placeWebsiteKind(
  place: Pick<GooglePlaceResult, "website" | "websiteKind">,
): WebsiteKind {
  return place.websiteKind || classifyWebsiteUrl(place.website);
}

interface GooglePlacesResponse {
  places?: GooglePlace[];
  nextPageToken?: string;
}

const PROVIDER_ERROR_CODES = new Set([
  "google_places_not_authorized",
  "google_places_quota_exceeded",
  "places_invalid_request",
  "places_unavailable",
  "places_invalid_response",
  "places_network_error",
]);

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
  "nextPageToken",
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
const DETAILS_FIELDS = SEARCH_FIELDS.split(",")
  .filter((field) => field.startsWith("places."))
  .map((field) => field.replace("places.", ""))
  .join(",");
const LOCATION_FIELDS = "places.location,places.displayName,places.formattedAddress";

const placeInput = z.object({
  accessToken: z.string().min(20).max(4096),
  query: z.string().trim().min(2).max(180),
  location: z.string().trim().max(180).optional(),
  pageSize: z.number().int().min(1).max(20).default(20),
  pageToken: z.string().trim().max(2048).optional(),
  radiusMeters: z.number().int().min(100).max(50_000).default(5_000),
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

function mapGoogleErrorCode(payload: unknown, httpStatus: number): string {
  const providerError =
    payload && typeof payload === "object" && "error" in payload
      ? (payload as { error?: unknown }).error
      : null;
  const providerStatus =
    providerError && typeof providerError === "object" && "status" in providerError
      ? String((providerError as { status?: unknown }).status || "")
      : "";

  if (
    httpStatus === 401 ||
    httpStatus === 403 ||
    providerStatus === "PERMISSION_DENIED" ||
    providerStatus === "REQUEST_DENIED"
  ) {
    return "google_places_not_authorized";
  }
  if (httpStatus === 429 || providerStatus === "RESOURCE_EXHAUSTED") {
    return "google_places_quota_exceeded";
  }
  if (httpStatus >= 500 || providerStatus === "UNAVAILABLE") {
    return "places_unavailable";
  }
  if (httpStatus === 400 || providerStatus === "INVALID_ARGUMENT") {
    return "places_invalid_request";
  }
  return "places_request_failed";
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

async function waitForNextPage(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 2_000));
}

async function geocodeLocation(
  location: string,
  apiKey: string,
): Promise<{ latitude: number; longitude: number }> {
  const url = new URL("https://maps.googleapis.com/maps/api/geocode/json");
  url.searchParams.set("address", location);
  url.searchParams.set("language", "pt-BR");
  url.searchParams.set("key", apiKey);

  const response = await withTimeout(fetch(url), 8_000);
  if (!response.ok) throw new Error("location_lookup_failed");
  const payload = (await response.json()) as {
    status?: string;
    error_message?: string;
    results?: Array<{
      geometry?: { location?: { lat?: number; lng?: number } };
    }>;
  };
  if (payload.status === "REQUEST_DENIED") throw new Error("location_service_not_enabled");
  if (payload.status && payload.status !== "OK" && payload.status !== "ZERO_RESULTS") {
    throw new Error("location_lookup_failed");
  }
  const point = payload.results?.[0]?.geometry?.location;
  if (typeof point?.lat !== "number" || typeof point.lng !== "number") {
    throw new Error("location_not_found");
  }
  return { latitude: point.lat, longitude: point.lng };
}

function distanceInMeters(
  first: { latitude: number; longitude: number },
  second: { latitude: number; longitude: number },
): number {
  const earthRadius = 6_371_000;
  const latitudeDelta = ((second.latitude - first.latitude) * Math.PI) / 180;
  const longitudeDelta = ((second.longitude - first.longitude) * Math.PI) / 180;
  const firstLatitude = (first.latitude * Math.PI) / 180;
  const secondLatitude = (second.latitude * Math.PI) / 180;
  const haversine =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(firstLatitude) * Math.cos(secondLatitude) * Math.sin(longitudeDelta / 2) ** 2;
  return 2 * earthRadius * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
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
    websiteKind: classifyWebsiteUrl(place.websiteUri),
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
  const responseText = await response.text();
  let payload: unknown = null;
  if (responseText) {
    try {
      payload = JSON.parse(responseText) as unknown;
    } catch {
      payload = null;
    }
  }
  if (!response.ok) {
    const code = mapGoogleErrorCode(payload, response.status);
    console.warn("Google Places request failed", { code, status: response.status });
    throw new Error(code);
  }
  if (!payload || typeof payload !== "object") throw new Error("places_invalid_response");
  return payload as T;
}

async function findLocationWithPlaces(
  location: string,
  apiKey: string,
): Promise<{ latitude: number; longitude: number } | null> {
  const payload = await fetchGoogle<GooglePlacesResponse>(
    "https://places.googleapis.com/v1/places:searchText",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        textQuery: location,
        pageSize: 1,
        languageCode: "pt-BR",
      }),
    },
    apiKey,
    LOCATION_FIELDS,
  );
  const point = payload.places?.[0]?.location;
  if (typeof point?.latitude !== "number" || typeof point.longitude !== "number") return null;
  return { latitude: point.latitude, longitude: point.longitude };
}

async function resolveLocation(
  location: string,
  apiKey: string,
): Promise<{ latitude: number; longitude: number } | null> {
  try {
    return await geocodeLocation(location, apiKey);
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    if (
      !["location_not_found", "location_lookup_failed", "location_service_not_enabled"].includes(
        code,
      )
    ) {
      throw error;
    }
    try {
      return await findLocationWithPlaces(location, apiKey);
    } catch (fallbackError) {
      const fallbackCode = fallbackError instanceof Error ? fallbackError.message : "";
      if (PROVIDER_ERROR_CODES.has(fallbackCode)) throw fallbackError;
      return null;
    }
  }
}

export const searchGooglePlaces = createServerFn({ method: "POST" })
  .validator(placeInput)
  .handler(async ({ data }) => {
    const userId = await assertAuthenticated(data.accessToken);
    enforceRateLimit(userId);
    const apiKey = serverEnv("GOOGLE_PLACES_API_KEY");
    if (apiKey.length < 20) throw new Error("google_places_not_configured");

    if (data.pageToken) await waitForNextPage();

    const resolvedLocation = data.location ? await resolveLocation(data.location, apiKey) : null;
    if (data.location && !resolvedLocation) throw new Error("location_not_found");
    const locationBias = resolvedLocation
      ? { circle: { center: resolvedLocation, radius: data.radiusMeters } }
      : undefined;

    const payload = await fetchGoogle<GooglePlacesResponse>(
      "https://places.googleapis.com/v1/places:searchText",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          textQuery: data.query,
          pageSize: data.pageSize,
          languageCode: "pt-BR",
          ...(data.pageToken ? { pageToken: data.pageToken } : {}),
          ...(locationBias ? { locationBias } : {}),
        }),
      },
      apiKey,
      SEARCH_FIELDS,
    );

    const mappedPlaces = (payload.places || [])
      .map(mapPlace)
      .filter((place): place is GooglePlaceResult => Boolean(place));
    const places = resolvedLocation
      ? mappedPlaces.filter(
          (place) =>
            place.latitude !== null &&
            place.longitude !== null &&
            distanceInMeters(resolvedLocation, {
              latitude: place.latitude,
              longitude: place.longitude,
            }) <= data.radiusMeters,
        )
      : mappedPlaces;

    return {
      places,
      nextPageToken: payload.nextPageToken || null,
      locationMatched: Boolean(resolvedLocation),
      radiusApplied: Boolean(resolvedLocation),
      filteredOutCount: mappedPlaces.length - places.length,
    };
  });

export const getGooglePlaceDetails = createServerFn({ method: "POST" })
  .validator(detailsInput)
  .handler(async ({ data }) => {
    const userId = await assertAuthenticated(data.accessToken);
    enforceRateLimit(userId);
    const apiKey = serverEnv("GOOGLE_PLACES_API_KEY");
    if (apiKey.length < 20) throw new Error("google_places_not_configured");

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
    return "Esta função de servidor não recebeu GOOGLE_PLACES_API_KEY. Verifique o ambiente em que a chave já foi cadastrada e reinicie ou republique esse ambiente.";
  }
  if (code === "google_places_not_authorized") {
    return "A chave do Google não tem acesso à Places API (New) ou está com restrição incorreta. Revise as APIs e as restrições no Google Cloud.";
  }
  if (code === "google_places_quota_exceeded") {
    return "O limite da busca do Google foi atingido. Verifique a cota e o faturamento no Google Cloud antes de tentar novamente.";
  }
  if (code === "places_invalid_request") {
    return "A consulta de busca é inválida. Informe um tipo de estabelecimento e um local válidos.";
  }
  if (code === "places_unavailable" || code === "places_network_error") {
    return "O Google Maps está temporariamente indisponível. Revise a conexão e tente novamente.";
  }
  if (code === "unauthorized" || code === "supabase_not_configured") {
    return "Sua sessão não pôde ser validada. Entre novamente para pesquisar estabelecimentos.";
  }
  if (code === "rate_limited") {
    return "Limite de buscas atingido. Aguarde um minuto antes de tentar novamente.";
  }
  if (
    code === "request_timeout" ||
    code === "places_request_failed" ||
    code === "places_invalid_response"
  ) {
    return "O Google Maps demorou para responder. Revise a conexão e tente novamente.";
  }
  if (code === "location_not_found" || code === "location_lookup_failed") {
    return "Não foi possível localizar esse endereço. Revise a cidade, bairro ou endereço informado.";
  }
  return "Não foi possível buscar estabelecimentos agora. Tente novamente.";
}
