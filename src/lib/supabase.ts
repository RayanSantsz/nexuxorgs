import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type {
  AppData,
  Client,
  Project,
  Task,
  Transaction,
  CalendarEvent,
  FileItem,
  ShowcaseProject,
  ActivityEntry,
} from "./types";

function sanitizeSupabaseUrl(url: string | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (
    trimmed.includes("seu-projeto") ||
    trimmed.includes("placeholder") ||
    trimmed.includes("example") ||
    !trimmed.includes(".supabase.co")
  ) {
    return null;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" || !parsed.hostname) return null;
  } catch {
    return null;
  }
  return trimmed.replace(/\/rest\/v1\/?$/, "").replace(/\/$/, "");
}

function sanitizeSupabaseKey(key: string | undefined): string | null {
  if (!key) return null;
  const trimmed = key.trim();
  if (
    trimmed === "placeholder" ||
    trimmed === "sua-chave-anon-publica-aqui" ||
    trimmed.includes("sua-chave") ||
    trimmed.length < 20
  ) {
    return null;
  }
  return trimmed;
}

// As chaves são obtidas EXCLUSIVAMENTE de variáveis de ambiente (.env protegido / Vercel)
export const supabaseUrl: string =
  sanitizeSupabaseUrl(
    typeof import.meta !== "undefined" && import.meta.env
      ? import.meta.env.VITE_SUPABASE_URL
      : undefined,
  ) ||
  sanitizeSupabaseUrl(
    typeof process !== "undefined" && process.env ? process.env["VITE_SUPABASE_URL"] : undefined,
  ) ||
  "";

export const supabaseAnonKey: string =
  sanitizeSupabaseKey(
    typeof import.meta !== "undefined" && import.meta.env
      ? import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"]
      : undefined,
  ) ||
  sanitizeSupabaseKey(
    typeof import.meta !== "undefined" && import.meta.env
      ? import.meta.env["VITE_SUPABASE_ANON_KEY"]
      : undefined,
  ) ||
  sanitizeSupabaseKey(
    typeof process !== "undefined" && process.env
      ? process.env["VITE_SUPABASE_PUBLISHABLE_KEY"]
      : undefined,
  ) ||
  sanitizeSupabaseKey(
    typeof process !== "undefined" && process.env
      ? process.env["VITE_SUPABASE_ANON_KEY"]
      : undefined,
  ) ||
  "";

// Mascara a URL do Supabase para proteção de privacidade na UI
export function maskSupabaseUrl(url: string): string {
  if (!url) return "Não configurado";
  try {
    const parsed = new URL(url);
    const hostParts = parsed.hostname.split(".");
    if (hostParts.length >= 3) {
      const projId = hostParts[0] ?? "";
      const maskedProj = projId.length > 4 ? projId.slice(0, 3) + "•••••" : "••••";
      return `https://${maskedProj}.supabase.co`;
    }
    return "https://•••••.supabase.co";
  } catch {
    return "Configurado com segurança";
  }
}

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
  supabaseAnonKey &&
  supabaseUrl.includes(".supabase.co") &&
  !supabaseUrl.includes("seu-projeto"),
);

/**
 * Retorna uma orientação segura para a UI sem expor URL completa ou chaves.
 * A configuração é injetada no build; mudar o .env exige reiniciar/republicar.
 */
export function getSupabaseConfigurationMessage(): string {
  if (!supabaseUrl && !supabaseAnonKey) {
    return "As variáveis VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY não foram carregadas neste ambiente. Reinicie o servidor local ou configure-as no ambiente de publicação e gere um novo build.";
  }
  if (!supabaseUrl) {
    return "A variável VITE_SUPABASE_URL não foi carregada neste ambiente. Configure-a no ambiente de publicação e gere um novo build.";
  }
  if (!supabaseAnonKey) {
    return "A chave pública do Supabase não foi carregada neste ambiente. Configure VITE_SUPABASE_PUBLISHABLE_KEY (recomendado) ou VITE_SUPABASE_ANON_KEY e gere um novo build.";
  }
  return "A configuração do Supabase não é válida. Confira a URL HTTPS do projeto e a chave anon/public.";
}

export const supabase: SupabaseClient = createClient(
  supabaseUrl || "https://auth.supabase.co",
  supabaseAnonKey || "placeholder-key-not-configured",
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  },
);

export interface SupabaseStatus {
  configured: boolean;
  connected: boolean;
  url: string;
  message: string;
  rlsRestricted?: boolean;
}

// Testa a conectividade com o Supabase
export async function testSupabaseConnection(): Promise<SupabaseStatus> {
  if (!isSupabaseConfigured) {
    return {
      configured: false,
      connected: false,
      url: supabaseUrl || "Não configurada",
      message: "Variáveis de ambiente do Supabase não configuradas no arquivo .env.",
    };
  }

  try {
    const { error } = await supabase.from("clients").select("id").limit(1);

    if (error) {
      if (error.code === "42501") {
        return {
          configured: true,
          connected: true,
          url: supabaseUrl,
          message:
            "Conexão ativa! As tabelas existem, mas as políticas de RLS estão ativas e exigem permissão de acesso anônimo ou usuário autenticado.",
          rlsRestricted: true,
        };
      }
      return {
        configured: true,
        connected: false,
        url: supabaseUrl,
        message:
          "Não foi possível consultar o Supabase. Verifique as políticas de acesso e tente novamente.",
      };
    }

    return {
      configured: true,
      connected: true,
      url: supabaseUrl,
      message: "Conectado com sucesso ao Supabase! Todas as tabelas estão prontas e operacionais.",
      rlsRestricted: false,
    };
  } catch {
    return {
      configured: true,
      connected: false,
      url: supabaseUrl,
      message: "Falha de rede ao conectar ao Supabase. Verifique a URL e tente novamente.",
    };
  }
}

// Busca dados remotos do Supabase com mapeamento de tipos
export async function fetchRemoteAppData(): Promise<Partial<AppData> | null> {
  if (!isSupabaseConfigured) return null;

  try {
    const rowLimit = 1000;
    const [
      clientsRes,
      projectsRes,
      tasksRes,
      txRes,
      eventsRes,
      filesRes,
      showcaseRes,
      activityRes,
    ] = await Promise.all([
      supabase.from("clients").select("id,name,company,email,phone,created_at").limit(rowLimit),
      supabase
        .from("projects")
        .select(
          "id,name,client_id,type,status,budget,start_date,due_date,priority,members,description",
        )
        .limit(rowLimit),
      supabase
        .from("tasks")
        .select(
          "id,title,description,project_id,status,priority,due_date,assignee,checklist,comments,attachments,created_at",
        )
        .limit(rowLimit),
      supabase
        .from("transactions")
        .select("id,description,category,client_id,project_id,date,due_date,amount,type,status")
        .limit(rowLimit),
      supabase
        .from("events")
        .select("id,title,date,time,duration_min,client_id,project_id,kind")
        .limit(rowLimit),
      supabase.from("files").select("id,name,size,kind,project_id,uploaded_at").limit(rowLimit),
      supabase
        .from("showcase")
        .select(
          "id,name,description,category,price,live_url,repo_url,image_url,technologies,completed_at,featured",
        )
        .limit(rowLimit),
      supabase
        .from("activity")
        .select("id,actor,action,target,created_at,kind")
        .order("created_at", { ascending: false })
        .limit(20),
    ]);

    if (
      [
        clientsRes,
        projectsRes,
        tasksRes,
        txRes,
        eventsRes,
        filesRes,
        showcaseRes,
        activityRes,
      ].some((result) => result.error)
    ) {
      // Não substitui dados locais por listas vazias quando uma tabela está
      // bloqueada por RLS ou quando a conexão falha parcialmente.
      return null;
    }

    return {
      clients: (clientsRes.data || []).map((c) => ({
        id: c.id,
        name: c.name,
        company: c.company,
        email: c.email,
        phone: c.phone || "",
        createdAt: c.created_at,
      })),
      projects: (projectsRes.data || []).map((p) => ({
        id: p.id,
        name: p.name,
        clientId: p.client_id || "",
        type: p.type,
        status: p.status,
        budget: Number(p.budget) || 0,
        startDate: p.start_date,
        dueDate: p.due_date,
        priority: p.priority,
        members: p.members || [],
        description: p.description || undefined,
      })),
      tasks: (tasksRes.data || []).map((t) => ({
        id: t.id,
        title: t.title,
        description: t.description || undefined,
        projectId: t.project_id,
        status: t.status,
        priority: t.priority,
        dueDate: t.due_date,
        assignee: t.assignee || "RS",
        checklist: t.checklist || [],
        comments: t.comments || [],
        attachments: t.attachments || [],
        createdAt: t.created_at,
      })),
      transactions: (txRes.data || []).map((t) => ({
        id: t.id,
        description: t.description,
        category: t.category,
        clientId: t.client_id || undefined,
        projectId: t.project_id || undefined,
        date: t.date,
        dueDate: t.due_date || undefined,
        amount: Number(t.amount) || 0,
        type: t.type,
        status: t.status,
      })),
      events: (eventsRes.data || []).map((e) => ({
        id: e.id,
        title: e.title,
        date: e.date,
        time: e.time,
        durationMin: Number(e.duration_min) || 30,
        clientId: e.client_id || undefined,
        projectId: e.project_id || undefined,
        kind: e.kind,
      })),
      files: (filesRes.data || []).map((f) => ({
        id: f.id,
        name: f.name,
        size: f.size,
        kind: f.kind,
        projectId: f.project_id || undefined,
        uploadedAt: f.uploaded_at,
      })),
      showcase: (showcaseRes.data || []).map((s) => ({
        id: s.id,
        name: s.name,
        description: s.description || "",
        category: s.category,
        price: Number(s.price) || 0,
        liveUrl: s.live_url || undefined,
        repoUrl: s.repo_url || undefined,
        imageUrl: s.image_url || undefined,
        technologies: s.technologies || [],
        completedAt: s.completed_at,
        featured: s.featured ?? false,
      })),
      activity: (activityRes.data || []).map((a) => ({
        id: a.id,
        actor: a.actor,
        action: a.action,
        target: a.target,
        createdAt: a.created_at,
        kind: a.kind,
      })),
    };
  } catch (err) {
    console.warn("Não foi possível sincronizar com o Supabase:", err);
    return null;
  }
}
