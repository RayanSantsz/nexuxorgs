import type { CalendarEvent } from "./types";

const GCAL_STORAGE_KEYS = {
  TOKEN: "nexus_gcal_access_token",
  EXPIRES_AT: "nexus_gcal_token_expires_at",
  EMAIL: "nexus_gcal_account_email",
  CLIENT_ID: "nexus_gcal_client_id",
  SYNC_ENABLED: "nexus_gcal_sync_enabled",
} as const;

// Escopo necessário para ler e gerenciar eventos de calendário e recuperar e-mail do usuário
export const GCAL_SCOPES = [
  "https://www.googleapis.com/auth/calendar.events",
  "https://www.googleapis.com/auth/userinfo.email",
].join(" ");

export interface GoogleCalendarSession {
  accessToken: string;
  expiresAt: number;
  email: string | null;
  clientId: string;
  syncEnabled: boolean;
}

// Tokens OAuth ficam somente em memória. Persisti-los no localStorage permitiria
// que qualquer XSS futuro reutilizasse a sessão do Google após um novo acesso ao navegador.
let googleCalendarSession: GoogleCalendarSession | null = null;

// Retorna Client ID configurado (localStorage ou variável de ambiente)
export function getGoogleClientId(): string {
  if (typeof window === "undefined") return "";

  try {
    const stored = localStorage.getItem(GCAL_STORAGE_KEYS.CLIENT_ID);
    if (stored && stored.trim()) {
      const clean = stored.trim();
      // Remove placeholder antigo se tiver ficado em cache
      if (clean.includes("googleclientid")) {
        localStorage.removeItem(GCAL_STORAGE_KEYS.CLIENT_ID);
      } else {
        return clean;
      }
    }
  } catch {
    // Falha silenciosa de localStorage
  }

  if (typeof import.meta !== "undefined" && import.meta.env?.["VITE_GOOGLE_CLIENT_ID"]) {
    const envVal = (import.meta.env["VITE_GOOGLE_CLIENT_ID"] as string).trim();
    if (envVal && !envVal.includes("googleclientid")) return envVal;
  }

  return "";
}

export function isGoogleClientIdValid(id: string): boolean {
  if (!id) return false;
  const clean = id.trim();
  return (
    clean.length > 20 &&
    clean.endsWith(".apps.googleusercontent.com") &&
    !clean.includes("googleclientid")
  );
}

export function setGoogleClientId(clientId: string): void {
  if (typeof window === "undefined") return;
  if (clientId && clientId.trim()) {
    localStorage.setItem(GCAL_STORAGE_KEYS.CLIENT_ID, clientId.trim());
  } else {
    localStorage.removeItem(GCAL_STORAGE_KEYS.CLIENT_ID);
  }
}

// Obtém o estado atual da sessão do Google Calendar
export function getGoogleCalendarSession(): GoogleCalendarSession | null {
  if (!googleCalendarSession) return null;

  const expiresAt = googleCalendarSession.expiresAt;
  const isExpired = Date.now() >= expiresAt - 30 * 1000; // 30s de margem

  if (isExpired) {
    googleCalendarSession = null;
    return null;
  }

  return googleCalendarSession;
}

export function clearGoogleCalendarSession(): void {
  googleCalendarSession = null;
  if (typeof window === "undefined") return;
  try {
    // Remove tokens gravados por versões anteriores.
    localStorage.removeItem(GCAL_STORAGE_KEYS.TOKEN);
    localStorage.removeItem(GCAL_STORAGE_KEYS.EXPIRES_AT);
    localStorage.removeItem(GCAL_STORAGE_KEYS.EMAIL);
  } catch (err) {
    console.error("Erro ao limpar sessão do Google Calendar", err);
  }
}

export function saveGoogleCalendarSession(
  accessToken: string,
  expiresInSeconds: number,
  email?: string,
): void {
  if (typeof window === "undefined") return;
  try {
    const expiresAt = Date.now() + expiresInSeconds * 1000;
    googleCalendarSession = {
      accessToken,
      expiresAt,
      email: email || null,
      clientId: getGoogleClientId(),
      syncEnabled: true,
    };
    // Limpa credenciais persistidas por versões anteriores do aplicativo.
    localStorage.removeItem(GCAL_STORAGE_KEYS.TOKEN);
    localStorage.removeItem(GCAL_STORAGE_KEYS.EXPIRES_AT);
    localStorage.removeItem(GCAL_STORAGE_KEYS.EMAIL);
    localStorage.setItem(GCAL_STORAGE_KEYS.SYNC_ENABLED, "true");
  } catch (err) {
    console.error("Erro ao salvar sessão do Google Calendar", err);
  }
}

// Carrega dinamicamente a biblioteca Google Identity Services (GIS)
let gisLoadingPromise: Promise<void> | null = null;
export function loadGisScript(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (
    (window as unknown as { google?: { accounts?: { oauth2?: unknown } } }).google?.accounts?.oauth2
  ) {
    return Promise.resolve();
  }

  if (gisLoadingPromise) return gisLoadingPromise;

  gisLoadingPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector('script[src="https://accounts.google.com/gsi/client"]');
    if (existing) {
      existing.addEventListener("load", () => resolve());
      existing.addEventListener("error", () =>
        reject(new Error("Falha ao carregar script do Google")),
      );
      return;
    }

    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Falha ao carregar Google Identity Services (GIS)"));
    document.head.appendChild(script);
  });

  return gisLoadingPromise;
}

// Solicita autorização de OAuth2 via Google Identity Services
export async function requestGoogleCalendarToken(
  clientIdOverride?: string,
): Promise<{ accessToken: string; expiresIn: number; email: string | null }> {
  const clientId = (clientIdOverride || getGoogleClientId()).trim();

  if (!clientId) {
    throw new Error(
      "Google Client ID não configurado. Adicione seu Client ID nas configurações antes de conectar.",
    );
  }

  if (!isGoogleClientIdValid(clientId)) {
    throw new Error(
      "O Client ID informado é inválido. Ele deve ser do formato 'XXXXX-XXXXX.apps.googleusercontent.com' obtido no Google Cloud Console.",
    );
  }

  await loadGisScript();

  return new Promise((resolve, reject) => {
    try {
      const google = (
        window as unknown as {
          google?: {
            accounts: {
              oauth2: {
                initTokenClient: (config: {
                  client_id: string;
                  scope: string;
                  callback: (resp: {
                    access_token?: string;
                    expires_in?: number;
                    error?: string;
                    error_description?: string;
                  }) => void;
                  error_callback?: (err: unknown) => void;
                }) => { requestAccessToken: (opts?: { prompt?: string }) => void };
              };
            };
          };
        }
      ).google;

      if (!google?.accounts?.oauth2) {
        reject(new Error("Google Identity Services não inicializado no navegador."));
        return;
      }

      const client = google.accounts.oauth2.initTokenClient({
        client_id: clientId,
        scope: GCAL_SCOPES,
        callback: async (response) => {
          if (response.error) {
            let msg = response.error_description || response.error;
            const origin = typeof window !== "undefined" ? window.location.origin : "";

            if (msg === "popup_closed_by_user") {
              msg = "A janela de autorização do Google foi fechada antes de concluir.";
            } else if (msg === "access_denied") {
              msg =
                "Acesso bloqueado pelo Google. Se o app estiver em teste no Google Cloud Console, adicione o seu e-mail em 'Tela de permissão OAuth > Usuários de teste'.";
            } else if (
              msg.toLowerCase().includes("origin") ||
              msg.toLowerCase().includes("redirect_uri")
            ) {
              msg = `Origem JavaScript não autorizada. No Google Cloud Console, adicione a URL exata do site (${origin}) em 'Origens JavaScript autorizadas'.`;
            } else if (msg.toLowerCase().includes("invalid_client")) {
              msg =
                "Client ID do Google não encontrado ou inválido. Verifique as credenciais no Google Cloud Console.";
            }

            reject(new Error(msg));
            return;
          }

          if (!response.access_token) {
            reject(new Error("Nenhum access token retornado pelo Google."));
            return;
          }

          const accessToken = response.access_token;
          const expiresIn = response.expires_in || 3600;

          // Busca o e-mail do usuário autenticado no Google
          let email: string | null = null;
          try {
            const userRes = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
              headers: { Authorization: `Bearer ${accessToken}` },
            });
            if (userRes.ok) {
              const userData = await userRes.json();
              email = userData.email || null;
            }
          } catch {
            // Falha não bloqueante de userinfo
          }

          saveGoogleCalendarSession(accessToken, expiresIn, email || undefined);
          resolve({ accessToken, expiresIn, email });
        },
        error_callback: (err) => {
          const origin = typeof window !== "undefined" ? window.location.origin : "";
          const raw =
            typeof err === "string"
              ? err
              : (err as { message?: string; type?: string })?.message ||
                (err as { type?: string })?.type ||
                "";
          let msg = "Autorização do Google cancelada ou recusada.";

          if (raw.includes("popup_closed")) {
            msg = "A janela de autorização do Google foi fechada antes de autorizar.";
          } else if (raw.includes("access_denied")) {
            msg =
              "Acesso bloqueado: adicione seu e-mail em 'Usuários de teste' na Tela de permissão OAuth no Google Cloud Console.";
          } else if (raw.includes("origin_mismatch") || raw.includes("redirect_uri")) {
            msg = `Origem não autorizada: adicione ${origin} nas 'Origens JavaScript autorizadas' do seu Client ID no Google Cloud Console.`;
          }

          reject(new Error(msg));
        },
      });

      client.requestAccessToken({ prompt: "consent" });
    } catch (err) {
      reject(err instanceof Error ? err : new Error("Erro ao iniciar fluxo do Google"));
    }
  });
}

// Formata data e hora para ISO e fuso horário
function formatEventDates(
  date: string,
  time: string,
  durationMin: number = 30,
): { startIso: string; endIso: string; timeZone: string } {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "America/Sao_Paulo";
  const [hours, minutes] = (time || "09:00").split(":").map(Number);
  const startDate = new Date(`${date}T00:00:00`);
  startDate.setHours(hours || 9, minutes || 0, 0, 0);

  const endDate = new Date(startDate.getTime() + durationMin * 60 * 1000);

  // Formato YYYY-MM-DDTHH:mm:ss
  const pad = (n: number) => String(n).padStart(2, "0");
  const toLocalIso = (d: Date) =>
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(
      d.getMinutes(),
    )}:${pad(d.getSeconds())}`;

  return {
    startIso: toLocalIso(startDate),
    endIso: toLocalIso(endDate),
    timeZone,
  };
}

// Cria um evento no Google Calendar da conta autenticada
export async function createGoogleCalendarEvent(
  event: CalendarEvent,
  options?: {
    clientName?: string | undefined;
    projectName?: string | undefined;
  },
): Promise<{ googleEventId: string; googleHtmlLink: string }> {
  const session = getGoogleCalendarSession();
  if (!session) {
    throw new Error("Não conectado ao Google Calendar");
  }

  const { startIso, endIso, timeZone } = formatEventDates(
    event.date,
    event.time,
    event.durationMin,
  );

  const descriptionLines = [
    `Compromisso gerenciado pelo Nexus Sistema de Gerenciamento.`,
    `Tipo: ${event.kind.toUpperCase()}`,
  ];
  if (options?.clientName) descriptionLines.push(`Cliente: ${options.clientName}`);
  if (options?.projectName) descriptionLines.push(`Projeto: ${options.projectName}`);
  descriptionLines.push(`ID interno: ${event.id}`);

  const body = {
    summary: event.title,
    description: descriptionLines.join("\n"),
    start: {
      dateTime: startIso,
      timeZone,
    },
    end: {
      dateTime: endIso,
      timeZone,
    },
    reminders: {
      useDefault: true,
    },
  };

  const res = await fetch("https://www.googleapis.com/calendar/v3/calendars/primary/events", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${session.accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    if (res.status === 401) {
      clearGoogleCalendarSession();
      throw new Error("Sessão do Google Calendar expirou. Reconecte sua conta.");
    }
    const errData = await res.json().catch(() => ({}));
    throw new Error(
      errData?.error?.message || `Erro ${res.status} ao criar evento no Google Calendar`,
    );
  }

  const data = await res.json();
  return {
    googleEventId: data.id,
    googleHtmlLink: data.htmlLink || `https://calendar.google.com/calendar/r/eventedit/${data.id}`,
  };
}

// Remove um evento do Google Calendar
export async function deleteGoogleCalendarEvent(googleEventId: string): Promise<boolean> {
  if (!googleEventId) return true;

  const session = getGoogleCalendarSession();
  if (!session) {
    console.warn("Google Calendar não conectado; cancelando deleção remota.");
    return false;
  }

  try {
    const res = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(googleEventId)}`,
      {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${session.accessToken}`,
        },
      },
    );

    if (res.status === 204 || res.status === 404) {
      // Removido com sucesso ou já não existia mais
      return true;
    }

    if (res.status === 401) {
      clearGoogleCalendarSession();
      throw new Error("Sessão do Google Calendar expirou.");
    }

    const err = await res.json().catch(() => ({}));
    console.warn("Google Calendar API DELETE warning:", err);
    return false;
  } catch (err) {
    console.error("Erro ao deletar evento do Google Calendar:", err);
    return false;
  }
}

// Atualiza um evento no Google Calendar
export async function updateGoogleCalendarEvent(
  googleEventId: string,
  event: CalendarEvent,
  options?: {
    clientName?: string | undefined;
    projectName?: string | undefined;
  },
): Promise<boolean> {
  if (!googleEventId) return false;

  const session = getGoogleCalendarSession();
  if (!session) return false;

  const { startIso, endIso, timeZone } = formatEventDates(
    event.date,
    event.time,
    event.durationMin,
  );

  const descriptionLines = [
    `Compromisso gerenciado pelo Nexus Sistema de Gerenciamento.`,
    `Tipo: ${event.kind.toUpperCase()}`,
  ];
  if (options?.clientName) descriptionLines.push(`Cliente: ${options.clientName}`);
  if (options?.projectName) descriptionLines.push(`Projeto: ${options.projectName}`);
  descriptionLines.push(`ID interno: ${event.id}`);

  try {
    const res = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(googleEventId)}`,
      {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${session.accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          summary: event.title,
          description: descriptionLines.join("\n"),
          start: { dateTime: startIso, timeZone },
          end: { dateTime: endIso, timeZone },
        }),
      },
    );

    return res.ok;
  } catch (err) {
    console.error("Erro ao atualizar evento no Google Calendar:", err);
    return false;
  }
}

// Constrói o link oficial do Google Calendar Web (render?action=TEMPLATE)
// Útil para abrir diretamente no Google Calendar sem precisar de OAuth prévio
export function buildGoogleCalendarWebUrl(
  event: CalendarEvent,
  options?: {
    clientName?: string | undefined;
    projectName?: string | undefined;
  },
): string {
  const [hours, minutes] = (event.time || "09:00").split(":").map(Number);
  const startDate = new Date(`${event.date}T00:00:00`);
  startDate.setHours(hours || 9, minutes || 0, 0, 0);

  const endDate = new Date(startDate.getTime() + (event.durationMin || 30) * 60 * 1000);

  const formatGCalDate = (d: Date): string => {
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(
      d.getMinutes(),
    )}00`;
  };

  const datesParam = `${formatGCalDate(startDate)}/${formatGCalDate(endDate)}`;

  const detailsParts = [`Sistema de Gerenciamento • Compromisso de ${event.kind.toUpperCase()}`];
  if (options?.clientName) detailsParts.push(`Cliente: ${options.clientName}`);
  if (options?.projectName) detailsParts.push(`Projeto: ${options.projectName}`);
  detailsParts.push(`Duração estimada: ${event.durationMin} minutos`);

  const url = new URL("https://calendar.google.com/calendar/render");
  url.searchParams.set("action", "TEMPLATE");
  url.searchParams.set("text", event.title);
  url.searchParams.set("dates", datesParam);
  url.searchParams.set("details", detailsParts.join("\n"));
  url.searchParams.set("sf", "true");
  url.searchParams.set("output", "xml");

  return url.toString();
}
