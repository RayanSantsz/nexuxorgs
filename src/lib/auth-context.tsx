import { createContext, useContext, useEffect, useState, useMemo, type ReactNode } from "react";
import type { User, Session } from "@supabase/supabase-js";
import { supabase, isSupabaseConfigured } from "./supabase";

export interface AuthContextType {
  user: User | null;
  session: Session | null;
  isLoading: boolean;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signUp: (
    email: string,
    password: string,
    fullName: string,
  ) => Promise<{ error: string | null; needsEmailConfirmation?: boolean }>;
  signOut: () => Promise<void>;
  userDisplayName: string;
  userEmail: string;
  userInitials: string;
  isConfigured: boolean;
}

const AuthContext = createContext<AuthContextType | null>(null);

function translateAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes("invalid login credentials")) {
    return "E-mail ou senha incorretos. Verifique suas credenciais.";
  }
  if (lower.includes("user already registered") || lower.includes("already registered")) {
    return "Este endereço de e-mail já está cadastrado. Tente entrar.";
  }
  if (lower.includes("password should be at least")) {
    return "A senha deve ter no mínimo 6 caracteres.";
  }
  if (lower.includes("email rate limit")) {
    return "Muitas tentativas em pouco tempo. Aguarde alguns instantes.";
  }
  if (lower.includes("email not confirmed")) {
    return "E-mail ainda não confirmado. Verifique o link de confirmação na sua caixa de entrada.";
  }
  if (lower.includes("invalid email") || lower.includes("validate email")) {
    return "O endereço de e-mail informado é inválido.";
  }
  if (lower.includes("network") || lower.includes("failed to fetch")) {
    return "Erro de conexão com o serviço de autenticação. Verifique sua rede.";
  }
  return message;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    let mounted = true;

    async function initAuth() {
      try {
        const { data, error } = await supabase.auth.getSession();
        if (error) {
          console.warn("Aviso ao carregar sessão do Supabase:", error.message);
        }
        if (mounted) {
          setSession(data.session);
          setUser(data.session?.user ?? null);
          setIsLoading(false);
        }
      } catch (err) {
        console.warn("Falha de conexão com Supabase Auth:", err);
        if (mounted) {
          setIsLoading(false);
        }
      }
    }

    void initAuth();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, newSession) => {
      if (mounted) {
        setSession(newSession);
        setUser(newSession?.user ?? null);
        setIsLoading(false);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const signIn = async (email: string, password: string): Promise<{ error: string | null }> => {
    try {
      const trimmedEmail = email.trim();
      const { data, error } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      });

      if (error) {
        return { error: translateAuthError(error.message) };
      }

      setSession(data.session);
      setUser(data.user);
      return { error: null };
    } catch (err) {
      return {
        error: `Erro inesperado durante o login: ${err instanceof Error ? err.message : String(err)}`,
      };
    }
  };

  const signUp = async (
    email: string,
    password: string,
    fullName: string,
  ): Promise<{ error: string | null; needsEmailConfirmation?: boolean }> => {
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
        return { error: translateAuthError(error.message) };
      }

      if (data.session) {
        setSession(data.session);
        setUser(data.user);
        return { error: null, needsEmailConfirmation: false };
      }

      const needsConfirm = Boolean(data.user && !data.session);
      return { error: null, needsEmailConfirmation: needsConfirm };
    } catch (err) {
      return {
        error: `Erro ao cadastrar conta: ${err instanceof Error ? err.message : String(err)}`,
      };
    }
  };

  const signOut = async (): Promise<void> => {
    try {
      await supabase.auth.signOut();
    } catch (err) {
      console.warn("Erro ao deslogar:", err);
    } finally {
      setSession(null);
      setUser(null);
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

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        isLoading,
        signIn,
        signUp,
        signOut,
        userDisplayName,
        userEmail,
        userInitials,
        isConfigured: isSupabaseConfigured,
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
