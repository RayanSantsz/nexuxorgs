import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { AgentIntegrationStatus } from "./model";

function serverEnv(name: string): string {
  return typeof process !== "undefined" ? process.env[name]?.trim() || "" : "";
}

async function assertAuthenticated(accessToken: string): Promise<string> {
  const supabaseUrl = serverEnv("VITE_SUPABASE_URL").replace(/\/$/, "");
  const anonKey = serverEnv("VITE_SUPABASE_PUBLISHABLE_KEY") || serverEnv("VITE_SUPABASE_ANON_KEY");
  if (!supabaseUrl || !anonKey) throw new Error("supabase_not_configured");

  const response = await fetch(`${supabaseUrl}/auth/v1/user`, {
    headers: {
      apikey: anonKey,
      Authorization: `Bearer ${accessToken}`,
    },
  });
  if (!response.ok) throw new Error("unauthorized");
  const user = (await response.json()) as { id?: string };
  if (!user.id) throw new Error("unauthorized");
  return user.id;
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

const authInput = z.object({
  accessToken: z.string().min(20).max(4096),
});

const statusInput = authInput;

const whatsappInput = z.object({
  accessToken: z.string().min(20).max(4096),
  to: z.string().regex(/^\d{10,15}$/, "invalid_whatsapp_number"),
  body: z.string().trim().min(1).max(4096),
  idempotencyKey: z.string().trim().min(4).max(200).optional(),
  approvalId: z.string().trim().min(3).max(200).optional(),
});

const whatsappRateLimit = new Map<string, { count: number; resetAt: number }>();
const WHATSAPP_RATE_WINDOW_MS = 60_000;
const WHATSAPP_RATE_LIMIT = 20;

function enforceWhatsAppRateLimit(userId: string): void {
  const now = Date.now();
  const current = whatsappRateLimit.get(userId);
  if (!current || current.resetAt <= now) {
    whatsappRateLimit.set(userId, { count: 1, resetAt: now + WHATSAPP_RATE_WINDOW_MS });
    return;
  }
  if (current.count >= WHATSAPP_RATE_LIMIT) throw new Error("whatsapp_rate_limited");
  current.count += 1;
}

async function assertDurableOutboundPolicy(): Promise<void> {
  // Replace only after implementing an atomic server-side approval reservation,
  // consent check, active-day check and account-aware sending limits.
  throw new Error("whatsapp_policy_not_ready");
}

/**
 * Reports only whether server-side integrations exist. It never returns a key,
 * token or phone-number identifier.
 */
export const getAgentIntegrationStatus = createServerFn({ method: "POST" })
  .validator(statusInput)
  .handler(
    async ({ data }: { data: z.infer<typeof statusInput> }): Promise<AgentIntegrationStatus[]> => {
      await assertAuthenticated(data.accessToken);
      const googlePlacesKey = serverEnv("GOOGLE_PLACES_API_KEY");
      const evolutionConfigured = Boolean(
        serverEnv("EVOLUTION_API_URL") &&
        serverEnv("EVOLUTION_API_KEY") &&
        serverEnv("EVOLUTION_INSTANCE"),
      );
      return [
        {
          id: "google_places",
          label: "Google Places",
          configured: googlePlacesKey.length >= 20,
          note:
            googlePlacesKey.length >= 20
              ? "Chave presente no servidor. A cota e a permissão são validadas em cada pesquisa."
              : "Esta função de servidor não recebeu GOOGLE_PLACES_API_KEY. Verifique o nome da variável, o ambiente deste deploy e se ele foi publicado após a configuração.",
        },
        {
          id: "whatsapp",
          label: "Evolution API · WhatsApp Web/Baileys",
          configured: false,
          note: evolutionConfigured
            ? "Conexão declarada no servidor. Envio desativado até validar consentimento, aprovação, idempotência e estado da instância no servidor. Baileys pode sofrer restrições da plataforma."
            : "Configure EVOLUTION_API_URL, EVOLUTION_API_KEY e EVOLUTION_INSTANCE no servidor. O envio automático está desativado.",
        },
        {
          id: "repository",
          label: "Repositório isolado",
          configured: false,
          note: "Não implementado nesta etapa. O Desenvolvedor permanece bloqueado até existir ambiente autorizado.",
        },
        {
          id: "preview",
          label: "Preview renderizado",
          configured: false,
          note: "Não implementado nesta etapa. Designer e testes não aprovam telas sem evidência renderizada.",
        },
        {
          id: "tests",
          label: "Runner de testes",
          configured: false,
          note: "Não implementado nesta etapa. Nenhum teste é declarado aprovado sem execução real.",
        },
        {
          id: "worker",
          label: "Worker durável",
          configured: false,
          note: "A fila roda no navegador enquanto o app está visível. Migração para worker transacional no servidor ainda não implementada.",
        },
        {
          id: "llm",
          label: "IA real",
          configured: false,
          note: "Nenhum provedor de modelo conectado. O motor é determinístico e não simula inteligência.",
        },
        {
          id: "demos",
          label: "Criação de demos",
          configured: false,
          note: "Repositório isolado, sandbox e publicação de demos ainda não implementados. Nenhum link é gerado automaticamente.",
        },
      ];
    },
  );

interface WhatsappApiResponse {
  messages?: Array<{ id?: string }>;
  key?: { id?: string };
  error?: {
    message?: string;
    type?: string;
    code?: number;
  };
}

export const sendWhatsAppMessage = createServerFn({ method: "POST" })
  .validator(whatsappInput)
  .handler(async ({ data }: { data: z.infer<typeof whatsappInput> }) => {
    const userId = await assertAuthenticated(data.accessToken);
    enforceWhatsAppRateLimit(userId);

    const baseUrl = serverEnv("EVOLUTION_API_URL").replace(/\/$/, "");
    const apiKey = serverEnv("EVOLUTION_API_KEY");
    const instance = serverEnv("EVOLUTION_INSTANCE");
    if (!baseUrl || !apiKey || !instance) throw new Error("whatsapp_not_configured");
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(baseUrl);
    } catch {
      throw new Error("whatsapp_invalid_configuration");
    }
    if (
      parsedUrl.protocol !== "https:" &&
      !(parsedUrl.protocol === "http:" && parsedUrl.hostname === "localhost")
    ) {
      throw new Error("whatsapp_invalid_configuration");
    }
    // A browser-side approval and an in-memory rate counter are insufficient
    // authorization for a real outbound message. Keep this endpoint closed
    // until the server can atomically verify and consume an approved action.
    await assertDurableOutboundPolicy();

    const response = await withTimeout(
      fetch(`${baseUrl}/message/sendText/${encodeURIComponent(instance)}`, {
        method: "POST",
        headers: {
          apikey: apiKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          number: data.to,
          text: data.body,
          linkPreview: false,
        }),
      }),
      12_000,
    );

    const text = await response.text();
    let payload: WhatsappApiResponse | null = null;
    try {
      payload = text ? (JSON.parse(text) as WhatsappApiResponse) : null;
    } catch {
      payload = null;
    }

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        throw new Error("whatsapp_not_authorized");
      }
      if (response.status === 429) throw new Error("whatsapp_rate_limited");
      if (response.status === 400) throw new Error("whatsapp_invalid_request");
      throw new Error("whatsapp_unavailable");
    }
    const messageId = payload?.key?.id;
    if (!messageId) throw new Error("whatsapp_invalid_response");
    return {
      messageId,
      acceptedAt: new Date().toISOString(),
    };
  });

export function whatsappErrorMessage(error: unknown): string {
  const code = error instanceof Error ? error.message : "";
  if (code === "whatsapp_not_configured") {
    return "A Evolution API não está configurada no servidor. Nenhuma mensagem foi enviada.";
  }
  if (code === "whatsapp_invalid_configuration") {
    return "A URL da Evolution API deve usar HTTPS. Nenhuma mensagem foi enviada.";
  }
  if (code === "whatsapp_policy_not_ready") {
    return "Envio automático desativado até existir validação durável de consentimento, aprovação e limite da conta.";
  }
  if (code === "whatsapp_not_authorized") {
    return "A credencial do WhatsApp foi recusada. Revise o token e a permissão no servidor.";
  }
  if (code === "whatsapp_rate_limited") {
    return "O limite de envio do WhatsApp foi atingido. Aguarde antes de tentar novamente.";
  }
  if (code === "whatsapp_invalid_request") {
    return "O WhatsApp recusou a mensagem. Revise o número, o modelo e o texto.";
  }
  if (code === "whatsapp_invalid_response") {
    return "O WhatsApp respondeu sem identificador de mensagem. Nenhuma entrega foi confirmada.";
  }
  if (code === "request_timeout" || code === "whatsapp_unavailable") {
    return "O WhatsApp está indisponível ou demorou para responder. Nenhuma entrega foi confirmada.";
  }
  if (code === "unauthorized" || code === "supabase_not_configured") {
    return "Sua sessão não pôde ser validada. Entre novamente para continuar.";
  }
  return "Não foi possível enviar a mensagem pelo WhatsApp. Nenhuma entrega foi confirmada.";
}
