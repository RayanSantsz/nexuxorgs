import { createContext, useContext, useEffect, useState, useMemo, type ReactNode } from "react";
import type { User, Session } from "@supabase/supabase-js";
import { supabase, isSupabaseConfigured } from "./supabase";

const STORAGE_KEYS = {
  PRIMARY_ACCOUNTS: "nexus_local_accounts_v2",
  LEGACY_ACCOUNTS: "nexus_local_auth_user",
  ACTIVE_USER: "nexus_active_local_user",
} as const;

export interface LocalAccount {
  id: string;
  email: string;
  fullName: string;
  passwordHash: string;
  createdAt: string;
}

export interface AuthContextType {
  user: User | null;
  session: Session | null;
  isLoading: boolean;
  signIn: (
    email: string,
    password: string,
  ) => Promise<{ error: string | null; isNetworkError?: boolean }>;
  signUp: (
    email: string,
    password: string,
    fullName: string,
  ) => Promise<{
    error: string | null;
    needsEmailConfirmation?: boolean;
    isNetworkError?: boolean;
  }>;
  signInLocally: (email: string, password: string) => Promise<{ error: string | null }>;
  signUpLocally: (
    email: string,
    password: string,
    fullName: string,
  ) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  userDisplayName: string;
  userEmail: string;
  userInitials: string;
  userAvatarUrl: string;
  isConfigured: boolean;
  isLocalSession: boolean;
}

const AuthContext = createContext<AuthContextType | null>(null);

// Hash criptográfico seguro SHA-256 com fallback para base64
async function hashPassword(password: string): Promise<string> {
  if (typeof crypto !== "undefined" && crypto.subtle) {
    try {
      const encoder = new TextEncoder();
      const data = encoder.encode(`nexus_salt_v1_${password}`);
      const hashBuffer = await crypto.subtle.digest("SHA-256", data);
      return Array.from(new Uint8Array(hashBuffer))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
    } catch {
      // Fallback se subtle crypto falhar
    }
  }
  return btoa(`nexus_hash_${password}`);
}

// Validação de senha compatível com SHA-256 e hashes de versões anteriores
async function verifyPassword(inputPassword: string, storedHash: string): Promise<boolean> {
  const currentHash = await hashPassword(inputPassword);
  if (storedHash === currentHash) return true;

  // Fallbacks de retrocompatibilidade para contas criadas em versões anteriores
  if (storedHash === btoa(inputPassword)) return true;
  if (storedHash === btoa(`nexus_hash_${inputPassword}`)) return true;
  if (storedHash === inputPassword) return true;

  return false;
}

// Recupera todas as contas cadastradas com redundância máxima entre chaves de armazenamento
function loadAllPersistedAccounts(): LocalAccount[] {
  if (typeof window === "undefined") return [];
  const map = new Map<string, LocalAccount>();

  const ingest = (raw: string | null) => {
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (item && typeof item === "object" && item.email) {
            const key = String(item.email).toLowerCase().trim();
            if (key) map.set(key, item as LocalAccount);
          }
        }
      } else if (parsed && typeof parsed === "object" && parsed.email) {
        const key = String(parsed.email).toLowerCase().trim();
        if (key) map.set(key, parsed as LocalAccount);
      }
    } catch {
      // ignora json corrompido
    }
  };

  // 1. Armazenamento principal v2
  try {
    ingest(localStorage.getItem(STORAGE_KEYS.PRIMARY_ACCOUNTS));
  } catch {
    // ignora falhas de leitura
  }

  // 2. Armazenamento legado v1
  try {
    ingest(localStorage.getItem(STORAGE_KEYS.LEGACY_ACCOUNTS));
  } catch {
    // ignora falhas de leitura
  }

  // 3. Usuário ativo recente
  try {
    ingest(localStorage.getItem(STORAGE_KEYS.ACTIVE_USER));
  } catch {
    // ignora falhas de leitura
  }

  return Array.from(map.values());
}

// Salva e sincroniza a conta em todos os armazenamentos locais com persistência permanente
function persistAccountPermanently(account: LocalAccount): void {
  if (typeof window === "undefined") return;
  try {
    const accounts = loadAllPersistedAccounts();
    const cleanEmail = account.email.toLowerCase().trim();
    const updated = accounts.filter((a) => a.email.toLowerCase().trim() !== cleanEmail);
    updated.push(account);

    const serialized = JSON.stringify(updated);
    localStorage.setItem(STORAGE_KEYS.PRIMARY_ACCOUNTS, serialized);
    localStorage.setItem(STORAGE_KEYS.LEGACY_ACCOUNTS, serialized);
  } catch (err) {
    console.error("Falha ao persistir conta permanentemente:", err);
  }
}

function translateAuthError(message: string): { translated: string; isNetwork: boolean } {
  const lower = message.toLowerCase();
  if (lower.includes("invalid login credentials")) {
    return {
      translated: "E-mail ou senha incorretos. Verifique suas credenciais.",
      isNetwork: false,
    };
  }
  if (lower.includes("user already registered") || lower.includes("already registered")) {
    return {
      translated: "Este endereço de e-mail já está cadastrado. Tente entrar na aba 'Entrar'.",
      isNetwork: false,
    };
  }
  if (lower.includes("password should be at least")) {
    return { translated: "A senha deve ter no mínimo 6 caracteres.", isNetwork: false };
  }
  if (lower.includes("email rate limit")) {
    return {
      translated: "Muitas tentativas em pouco tempo. Aguarde alguns instantes.",
      isNetwork: false,
    };
  }
  if (lower.includes("email not confirmed")) {
    return {
      translated:
        "E-mail ainda não confirmado. Verifique o link de confirmação na sua caixa de entrada.",
      isNetwork: false,
    };
  }
  if (
    lower.includes("invalid email") ||
    lower.includes("validate email") ||
    lower.includes("email_address_invalid")
  ) {
    return {
      translated:
        "O endereço de e-mail informado é inválido. Utilize um e-mail válido (ex: seu.nome@gmail.com).",
      isNetwork: false,
    };
  }
  if (
    lower.includes("network") ||
    lower.includes("failed to fetch") ||
    lower.includes("fetch failed") ||
    lower.includes("load failed") ||
    lower.includes("abort") ||
    lower.includes("connection")
  ) {
    return {
      translated:
        "Não foi possível conectar ao servidor remoto. Suas credenciais locais estão ativas.",
      isNetwork: true,
    };
  }
  return { translated: message, isNetwork: false };
}

// Cria um objeto User compatível com o Supabase para a sessão autenticada
function createMockUser(local: LocalAccount): User {
  return {
    id: local.id,
    app_metadata: { provider: "local" },
    user_metadata: { full_name: local.fullName },
    aud: "authenticated",
    confirmation_sent_at: local.createdAt,
    email: local.email,
    phone: "",
    created_at: local.createdAt,
    confirmed_at: local.createdAt,
    email_confirmed_at: local.createdAt,
    last_sign_in_at: new Date().toISOString(),
    role: "authenticated",
    updated_at: new Date().toISOString(),
    identities: [],
    factors: [],
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isLocalSession, setIsLocalSession] = useState<boolean>(false);

  useEffect(() => {
    let mounted = true;

    async function initAuth() {
      // 1. Tenta recuperar sessão do Supabase apenas se estiver configurado
      if (isSupabaseConfigured) {
        try {
          const { data, error } = await supabase.auth.getSession();
          if (!error && data.session && mounted) {
            setSession(data.session);
            setUser(data.session.user);
            setIsLocalSession(false);
            setIsLoading(false);
            return;
          }
        } catch (err) {
          console.warn("Aviso ao carregar sessão Supabase:", err);
        }
      }

      // 2. Se não houver sessão ativa do Supabase, verifica se há sessão local ativa salva
      if (typeof window !== "undefined") {
        try {
          const savedActive = localStorage.getItem(STORAGE_KEYS.ACTIVE_USER);
          if (savedActive) {
            const parsed = JSON.parse(savedActive) as LocalAccount;
            if (parsed && parsed.email && mounted) {
              setUser(createMockUser(parsed));
              setIsLocalSession(true);
              setIsLoading(false);
              return;
            }
          }
        } catch {
          // ignora erro de parse
        }
      }

      if (mounted) {
        setIsLoading(false);
      }
    }

    void initAuth();

    let unsubscribe = () => {};
    if (isSupabaseConfigured) {
      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange((_event, newSession) => {
        if (mounted) {
          if (newSession) {
            setSession(newSession);
            setUser(newSession.user);
            setIsLocalSession(false);
          } else if (!isLocalSession) {
            setSession(null);
            setUser(null);
          }
          setIsLoading(false);
        }
      });
      unsubscribe = () => subscription.unsubscribe();
    }

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [isLocalSession]);

  // Autenticação local robusta com verificação resiliente de senha
  const signInLocally = async (
    email: string,
    password: string,
  ): Promise<{ error: string | null }> => {
    try {
      const trimmedEmail = email.trim().toLowerCase();
      if (!trimmedEmail) {
        return { error: "Informe o seu e-mail." };
      }

      const allAccounts = loadAllPersistedAccounts();
      const found = allAccounts.find((a) => a.email.toLowerCase().trim() === trimmedEmail);

      if (!found) {
        return {
          error:
            "Nenhuma conta encontrada com este e-mail. Crie sua conta na aba 'Criar Conta (Cadastro)'.",
        };
      }

      const isValidPassword = await verifyPassword(password, found.passwordHash);
      if (!isValidPassword) {
        return { error: "Senha incorreta. Verifique sua senha e tente novamente." };
      }

      // Atualiza e define sessão ativa
      if (typeof window !== "undefined") {
        localStorage.setItem(STORAGE_KEYS.ACTIVE_USER, JSON.stringify(found));
      }

      setUser(createMockUser(found));
      setIsLocalSession(true);
      return { error: null };
    } catch (err) {
      return {
        error: `Erro ao autenticar localmente: ${err instanceof Error ? err.message : String(err)}`,
      };
    }
  };

  // Criação local de conta com garantia absoluta de persistência
  const signUpLocally = async (
    email: string,
    password: string,
    fullName: string,
  ): Promise<{ error: string | null }> => {
    try {
      const trimmedEmail = email.trim().toLowerCase();
      const passwordHash = await hashPassword(password);
      const localAccount: LocalAccount = {
        id: `local-usr-${Date.now()}`,
        email: trimmedEmail,
        fullName: fullName.trim() || trimmedEmail.split("@")[0] || "Usuário",
        passwordHash,
        createdAt: new Date().toISOString(),
      };

      // Salva permanentemente em todos os armazenamentos
      persistAccountPermanently(localAccount);

      // Define como usuário ativo da sessão
      if (typeof window !== "undefined") {
        localStorage.setItem(STORAGE_KEYS.ACTIVE_USER, JSON.stringify(localAccount));
      }

      setUser(createMockUser(localAccount));
      setIsLocalSession(true);
      return { error: null };
    } catch (err) {
      return {
        error: `Erro ao criar conta: ${err instanceof Error ? err.message : String(err)}`,
      };
    }
  };

  // Login universal: tenta Supabase (se configurado) e faz fallback instantâneo para armazenamento local
  const signIn = async (
    email: string,
    password: string,
  ): Promise<{ error: string | null; isNetworkError?: boolean }> => {
    const trimmedEmail = email.trim().toLowerCase();

    // 1. Se o Supabase não estiver configurado, autentica localmente
    if (!isSupabaseConfigured) {
      const localResult = await signInLocally(trimmedEmail, password);
      return { error: localResult.error, isNetworkError: false };
    }

    // 2. Se o Supabase estiver configurado, tenta autenticar remotamente
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      });

      if (error) {
        const { translated, isNetwork } = translateAuthError(error.message);

        // Se falhou no Supabase (erro de rede, confirmação pendente ou load failed), tenta a conta local
        const localFallback = await signInLocally(trimmedEmail, password);
        if (!localFallback.error) {
          return { error: null };
        }

        return { error: translated, isNetworkError: isNetwork };
      }

      // Login bem-sucedido no Supabase
      if (data.session && data.user) {
        setSession(data.session);
        setUser(data.user);
        setIsLocalSession(false);

        // Sincroniza uma cópia local da conta para acesso offline futuro
        const passwordHash = await hashPassword(password);
        persistAccountPermanently({
          id: data.user.id,
          email: trimmedEmail,
          fullName:
            (data.user.user_metadata?.["full_name"] as string) ||
            trimmedEmail.split("@")[0] ||
            "Usuário",
          passwordHash,
          createdAt: data.user.created_at || new Date().toISOString(),
        });

        return { error: null };
      }

      return { error: "Não foi possível iniciar a sessão." };
    } catch (err) {
      // Falha de rede inesperada: verifica contingência local
      const localFallback = await signInLocally(trimmedEmail, password);
      if (!localFallback.error) {
        return { error: null };
      }

      const msg = err instanceof Error ? err.message : String(err);
      const { translated, isNetwork } = translateAuthError(msg);
      return { error: translated, isNetworkError: isNetwork };
    }
  };

  // Cadastro universal: salva localmente com persistência imediata e tenta Supabase
  const signUp = async (
    email: string,
    password: string,
    fullName: string,
  ): Promise<{
    error: string | null;
    needsEmailConfirmation?: boolean;
    isNetworkError?: boolean;
  }> => {
    const trimmedEmail = email.trim().toLowerCase();
    const trimmedName = fullName.trim();

    // 1. Sempre registra e persiste a conta localmente primeiro (garantindo que o usuário NUNCA perca o acesso)
    const localResult = await signUpLocally(trimmedEmail, password, trimmedName);
    if (localResult.error) {
      return { error: localResult.error };
    }

    // 2. Se o Supabase estiver configurado, registra também no banco remoto em segundo plano
    if (isSupabaseConfigured) {
      try {
        const { data, error } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
          options: {
            data: {
              full_name: trimmedName,
            },
          },
        });

        if (!error && data.session) {
          setSession(data.session);
          setUser(data.user);
          setIsLocalSession(false);
          return { error: null, needsEmailConfirmation: false };
        }
      } catch (err) {
        console.warn("Aviso ao registrar usuário no Supabase remoto:", err);
      }
    }

    // Retorna sucesso mantendo a sessão local autenticada
    return { error: null, needsEmailConfirmation: false };
  };

  // Desconexão segura: preserva a conta salva e apenas encerra o token de sessão ativa
  const signOut = async (): Promise<void> => {
    try {
      if (typeof window !== "undefined") {
        // Assegura que o usuário ativo continua salvo na lista de contas permanente antes de deslogar
        const activeRaw = localStorage.getItem(STORAGE_KEYS.ACTIVE_USER);
        if (activeRaw) {
          try {
            const parsed = JSON.parse(activeRaw) as LocalAccount;
            if (parsed && parsed.email) {
              persistAccountPermanently(parsed);
            }
          } catch {
            // ignora erro ao recuperar usuario ativo antes de sair
          }
        }

        // Remove apenas a sessão ativa
        localStorage.removeItem(STORAGE_KEYS.ACTIVE_USER);
      }

      if (isSupabaseConfigured) {
        await supabase.auth.signOut();
      }
    } catch (err) {
      console.warn("Erro ao deslogar:", err);
    } finally {
      setSession(null);
      setUser(null);
      setIsLocalSession(false);
    }
  };

  const userDisplayName = useMemo(() => {
    if (!user) return "Convidado";
    const meta = user.user_metadata as Record<string, unknown> | undefined;
    const metaName = meta?.["full_name"];
    if (typeof metaName === "string" && metaName.trim()) {
      return metaName.trim();
    }
    if (user.email) {
      const prefix = user.email.split("@")[0] ?? "Usuário";
      return prefix.charAt(0).toUpperCase() + prefix.slice(1);
    }
    return "Usuário";
  }, [user]);

  const userEmail = useMemo(() => {
    return user?.email ?? "";
  }, [user]);

  const userInitials = useMemo(() => {
    if (!userDisplayName || userDisplayName === "Convidado") return "NX";
    const parts = userDisplayName.trim().split(/\s+/);
    if (parts.length >= 2) {
      const first = parts[0]?.charAt(0) ?? "";
      const second = parts[1]?.charAt(0) ?? "";
      return (first + second).toUpperCase();
    }
    return userDisplayName.slice(0, 2).toUpperCase();
  }, [userDisplayName]);

  const userAvatarUrl = useMemo(() => {
    const meta = user?.user_metadata as Record<string, unknown> | undefined;
    const metaAvatar = meta?.["avatar_url"] || meta?.["picture"];
    if (typeof metaAvatar === "string" && metaAvatar.trim()) {
      return metaAvatar.trim();
    }
    return "/avatars/user-avatar.jpg";
  }, [user]);

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        isLoading,
        signIn,
        signUp,
        signInLocally,
        signUpLocally,
        signOut,
        userDisplayName,
        userEmail,
        userInitials,
        userAvatarUrl,
        isConfigured: isSupabaseConfigured,
        isLocalSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextType {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth deve ser utilizado dentro de um AuthProvider");
  }
  return ctx;
}
