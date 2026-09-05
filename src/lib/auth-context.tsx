import { createContext, useContext, useEffect, useState, useMemo, type ReactNode } from "react";
import type { User, Session } from "@supabase/supabase-js";
import { supabase, isSupabaseConfigured, supabaseUrl } from "./supabase";

const LOCAL_USER_KEY = "nexus_local_auth_user";

interface LocalAccount {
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

async function hashPassword(password: string): Promise<string> {
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const encoder = new TextEncoder();
    const data = encoder.encode(`nexus_salt_v1_${password}`);
    const hashBuffer = await crypto.subtle.digest("SHA-256", data);
    return Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  return btoa(`nexus_hash_${password}`);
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
        "Não foi possível conectar ao servidor de autenticação do Supabase. Verifique sua conexão com a internet ou se as chaves da API estão configuradas.",
      isNetwork: true,
    };
  }
  return { translated: message, isNetwork: false };
}

// Cria um objeto User compatível com o Supabase para fallback local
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

      // 2. Se não houver sessão do Supabase, verifica se há sessão local ativa salva
      if (typeof window !== "undefined") {
        try {
          const savedActive = localStorage.getItem("nexus_active_local_user");
          if (savedActive) {
            const parsed = JSON.parse(savedActive) as LocalAccount;
            if (mounted) {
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

  const signIn = async (
    email: string,
    password: string,
  ): Promise<{ error: string | null; isNetworkError?: boolean }> => {
    // Se o Supabase não estiver configurado com credenciais no ambiente, autentica localmente com o hash seguro da senha
    if (!isSupabaseConfigured) {
      const localResult = await signInLocally(email, password);
      return { error: localResult.error, isNetworkError: false };
    }

    try {
      const trimmedEmail = email.trim();
      const { data, error } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      });

      if (error) {
        const { translated, isNetwork } = translateAuthError(error.message);
        // Em caso de falha de conexão remota, verifica se existe conta local compatível
        if (isNetwork) {
          const localFallback = await signInLocally(email, password);
          if (!localFallback.error) {
            return { error: null };
          }
        }
        return { error: translated, isNetworkError: isNetwork };
      }

      setSession(data.session);
      setUser(data.user);
      setIsLocalSession(false);
      return { error: null };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const { translated, isNetwork } = translateAuthError(msg);
      if (isNetwork) {
        const localFallback = await signInLocally(email, password);
        if (!localFallback.error) {
          return { error: null };
        }
      }
      return { error: translated, isNetworkError: isNetwork };
    }
  };

  const signUp = async (
    email: string,
    password: string,
    fullName: string,
  ): Promise<{
    error: string | null;
    needsEmailConfirmation?: boolean;
    isNetworkError?: boolean;
  }> => {
    // Se o Supabase não estiver configurado com credenciais no ambiente, registra conta local com hash criptográfico seguro
    if (!isSupabaseConfigured) {
      const localResult = await signUpLocally(email, password, fullName);
      return { error: localResult.error, needsEmailConfirmation: false, isNetworkError: false };
    }

    try {
      const trimmedEmail = email.trim();
      const trimmedName = fullName.trim();

      const { data, error } = await supabase.auth.signUp({
        email: trimmedEmail,
        password,
        options: {
          data: {
            full_name: trimmedName,
          },
        },
      });

      if (error) {
        const { translated, isNetwork } = translateAuthError(error.message);
        if (isNetwork) {
          const localResult = await signUpLocally(email, password, fullName);
          if (!localResult.error) {
            return { error: null, needsEmailConfirmation: false };
          }
        }
        return { error: translated, isNetworkError: isNetwork };
      }

      if (data.session) {
        setSession(data.session);
        setUser(data.user);
        setIsLocalSession(false);
        return { error: null, needsEmailConfirmation: false };
      }

      const needsConfirm = Boolean(data.user && !data.session);
      return { error: null, needsEmailConfirmation: needsConfirm };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const { translated, isNetwork } = translateAuthError(msg);
      if (isNetwork) {
        const localResult = await signUpLocally(email, password, fullName);
        if (!localResult.error) {
          return { error: null, needsEmailConfirmation: false };
        }
      }
      return { error: translated, isNetworkError: isNetwork };
    }
  };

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
        fullName: fullName.trim(),
        passwordHash,
        createdAt: new Date().toISOString(),
      };

      if (typeof window !== "undefined") {
        // Salva na lista de contas locais
        const existingRaw = localStorage.getItem(LOCAL_USER_KEY);
        const existingList = (existingRaw ? JSON.parse(existingRaw) : []) as LocalAccount[];
        const filtered = existingList.filter((a) => a.email !== trimmedEmail);
        filtered.push(localAccount);
        localStorage.setItem(LOCAL_USER_KEY, JSON.stringify(filtered));

        // Define como usuário ativo
        localStorage.setItem("nexus_active_local_user", JSON.stringify(localAccount));
      }

      setUser(createMockUser(localAccount));
      setIsLocalSession(true);
      return { error: null };
    } catch (err) {
      return {
        error: `Erro ao criar conta local: ${err instanceof Error ? err.message : String(err)}`,
      };
    }
  };

  const signInLocally = async (
    email: string,
    password: string,
  ): Promise<{ error: string | null }> => {
    try {
      const trimmedEmail = email.trim().toLowerCase();
      if (typeof window !== "undefined") {
        const existingRaw = localStorage.getItem(LOCAL_USER_KEY);
        const existingList = (existingRaw ? JSON.parse(existingRaw) : []) as LocalAccount[];
        const found = existingList.find((a) => a.email === trimmedEmail);

        if (!found) {
          return { error: "Nenhuma conta local encontrada com este e-mail. Crie uma nova conta." };
        }

        const inputHash = await hashPassword(password);
        if (found.passwordHash !== inputHash) {
          return { error: "Senha incorreta para a conta local." };
        }

        localStorage.setItem("nexus_active_local_user", JSON.stringify(found));
        setUser(createMockUser(found));
        setIsLocalSession(true);
        return { error: null };
      }
      return { error: "Ambiente sem suporte a armazenamento local." };
    } catch (err) {
      return {
        error: `Erro ao autenticar localmente: ${err instanceof Error ? err.message : String(err)}`,
      };
    }
  };

  const signOut = async (): Promise<void> => {
    try {
      if (typeof window !== "undefined") {
        localStorage.removeItem("nexus_active_local_user");
      }
      await supabase.auth.signOut();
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
    // Default to the user's authentic Gmail photo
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
