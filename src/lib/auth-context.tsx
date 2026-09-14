import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  useMemo,
  type ReactNode,
} from "react";
import type { User, Session } from "@supabase/supabase-js";
import { supabase, isSupabaseConfigured } from "./supabase";

export interface AuthContextType {
  user: User | null;
  session: Session | null;
  isLoading: boolean;
  signIn: (
    email: string,
    password: string,
  ) => Promise<{
    error: string | null;
    isNetworkError?: boolean;
    mfaRequired?: boolean;
    mfaSetupRequired?: boolean;
  }>;
  signUp: (
    email: string,
    password: string,
    fullName: string,
  ) => Promise<{
    error: string | null;
    needsEmailConfirmation?: boolean;
    isNetworkError?: boolean;
    mfaRequired?: boolean;
    mfaSetupRequired?: boolean;
  }>;
  signOut: () => Promise<void>;
  userDisplayName: string;
  userEmail: string;
  userInitials: string;
  userAvatarUrl: string;
  isConfigured: boolean;
  isLocalSession: boolean;
  mfaRequired: boolean;
  mfaSetup: MfaSetup | null;
  beginMfaSetup: () => Promise<{ error: string | null }>;
  verifyMfaCode: (code: string) => Promise<{ error: string | null }>;
}

export interface MfaSetup {
  factorId: string;
  qrCode: string;
  secret: string;
  uri: string;
}

const AuthContext = createContext<AuthContextType | null>(null);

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
      translated: "O servidor remoto está indisponível. Tente novamente mais tarde.",
      isNetwork: true,
    };
  }
  return { translated: "Não foi possível concluir a operação. Tente novamente.", isNetwork: false };
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(
      () => reject(new Error("A conexão demorou mais que o esperado.")),
      timeoutMs,
    );
    promise.then(
      (value) => {
        window.clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        window.clearTimeout(timer);
        reject(error);
      },
    );
  });
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isLocalSession, setIsLocalSession] = useState<boolean>(false);
  const [mfaRequired, setMfaRequired] = useState(false);
  const [mfaSetup, setMfaSetup] = useState<MfaSetup | null>(null);

  const beginMfaSetup = useCallback(async (): Promise<{ error: string | null }> => {
    if (!isSupabaseConfigured) {
      return { error: "Configure o Supabase para ativar o Google Authenticator." };
    }

    try {
      const currentFactors = await supabase.auth.mfa.listFactors();
      if (!currentFactors.error) {
        const pendingFactors = currentFactors.data?.all?.filter(
          (factor) => factor.factor_type === "totp" && factor.status === "unverified",
        );
        await Promise.all(
          (pendingFactors || []).map((factor) =>
            supabase.auth.mfa.unenroll({ factorId: factor.id }),
          ),
        );
      }

      const { data, error } = await supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: "Nexus OS",
        issuer: "Nexus OS",
      });

      if (error || !data || data.type !== "totp") {
        return {
          error: "Não foi possível iniciar a configuração do autenticador. Tente novamente.",
        };
      }

      setMfaSetup({
        factorId: data.id,
        qrCode: data.totp.qr_code,
        secret: data.totp.secret,
        uri: data.totp.uri,
      });
      setMfaRequired(false);
      return { error: null };
    } catch (error) {
      console.warn("Falha ao iniciar configuração MFA", error);
      return { error: "Não foi possível iniciar o Google Authenticator. Tente novamente." };
    }
  }, []);

  const finishRemoteSession = useCallback(
    async (
      remoteSession: Session,
    ): Promise<{ error: string | null; challengeRequired?: boolean; setupRequired?: boolean }> => {
      setSession(remoteSession);

      try {
        const assuranceResult = await withTimeout(
          supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
          3500,
        );
        if (assuranceResult.error) throw assuranceResult.error;

        if (
          assuranceResult.data?.nextLevel === "aal2" &&
          assuranceResult.data.currentLevel !== "aal2"
        ) {
          setUser(null);
          setMfaRequired(true);
          setMfaSetup(null);
          return { error: null, challengeRequired: true };
        }

        const factorsResult = await withTimeout(supabase.auth.mfa.listFactors(), 3500);
        if (factorsResult.error) throw factorsResult.error;
        const verifiedTotp = factorsResult.data?.totp?.some(
          (factor) => factor.status === "verified",
        );

        if (!verifiedTotp) {
          setUser(null);
          setMfaRequired(false);
          setMfaSetup(null);
          const setupResult = await beginMfaSetup();
          if (setupResult.error) {
            await supabase.auth.signOut({ scope: "local" });
            setSession(null);
            return { error: setupResult.error };
          }
          return { error: null, setupRequired: true };
        }

        setMfaRequired(false);
        setMfaSetup(null);
        setUser(remoteSession.user);
        setIsLocalSession(false);
        return { error: null };
      } catch (error) {
        console.warn("Falha ao validar MFA", error);
        await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
        setSession(null);
        setUser(null);
        return {
          error: "Não foi possível validar a autenticação em duas etapas. Tente novamente.",
        };
      }
    },
    [beginMfaSetup],
  );

  const verifyMfaCode = useCallback(
    async (rawCode: string): Promise<{ error: string | null }> => {
      const code = rawCode.replace(/\D/g, "");
      if (!/^\d{6}$/.test(code)) {
        return { error: "Informe o código de 6 dígitos exibido no Google Authenticator." };
      }

      try {
        let factorId = mfaSetup?.factorId;
        if (!factorId) {
          const { data, error } = await supabase.auth.mfa.listFactors();
          if (error) throw error;
          factorId = data?.totp?.find((factor) => factor.status === "verified")?.id;
        }

        if (!factorId) {
          return { error: "Nenhum autenticador configurado para esta conta." };
        }

        const { error } = await withTimeout(
          supabase.auth.mfa.challengeAndVerify({ factorId, code }),
          6000,
        );
        if (error)
          return {
            error: "Código inválido ou expirado. Confira o horário do celular e tente novamente.",
          };

        const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
        if (sessionError || !sessionData.session) {
          return { error: "A verificação foi concluída, mas a sessão não pôde ser recuperada." };
        }

        setSession(sessionData.session);
        setUser(sessionData.session.user);
        setIsLocalSession(false);
        setMfaRequired(false);
        setMfaSetup(null);
        return { error: null };
      } catch (error) {
        console.warn("Falha ao verificar código MFA", error);
        return { error: "Não foi possível verificar o código. Tente novamente." };
      }
    },
    [mfaSetup],
  );

  useEffect(() => {
    let mounted = true;

    async function initAuth() {
      // 1. Tenta recuperar sessão do Supabase apenas se estiver configurado
      if (isSupabaseConfigured) {
        try {
          const { data, error } = await withTimeout(supabase.auth.getSession(), 3500);
          if (!error && data.session && mounted) {
            const result = await finishRemoteSession(data.session);
            if (result.error) console.warn(result.error);
            setIsLoading(false);
            return;
          }
        } catch (err) {
          console.warn("Aviso ao carregar sessão Supabase:", err);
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
          if (!newSession && !isLocalSession) {
            setSession(null);
            setUser(null);
            setMfaRequired(false);
            setMfaSetup(null);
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
  }, [finishRemoteSession, isLocalSession]);

  // Login remoto com MFA obrigatório
  const signIn = async (
    email: string,
    password: string,
  ): Promise<{
    error: string | null;
    isNetworkError?: boolean;
    mfaRequired?: boolean;
    mfaSetupRequired?: boolean;
  }> => {
    const trimmedEmail = email.trim().toLowerCase();

    // O MFA obrigatório depende de uma sessão remota capaz de validar o fator.
    if (!isSupabaseConfigured) {
      return {
        error: "Configure o Supabase para entrar com a verificação do Google Authenticator.",
        isNetworkError: false,
      };
    }

    // 2. Se o Supabase estiver configurado, tenta autenticar remotamente
    try {
      const { data, error } = await withTimeout(
        supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        }),
        6000,
      );

      if (error) {
        const { translated, isNetwork } = translateAuthError(error.message);
        return {
          error: isNetwork
            ? "O servidor remoto está indisponível. O Google Authenticator não pode ser validado offline. Tente novamente mais tarde."
            : translated,
          isNetworkError: isNetwork,
        };
      }

      // Login bem-sucedido no Supabase
      if (data.session && data.user) {
        const mfaResult = await finishRemoteSession(data.session);
        if (mfaResult.error) return { error: mfaResult.error };

        return {
          error: null,
          mfaRequired: Boolean(mfaResult.challengeRequired),
          mfaSetupRequired: Boolean(mfaResult.setupRequired),
        };
      }

      return { error: "Não foi possível iniciar a sessão." };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const { translated, isNetwork } = translateAuthError(msg);
      return {
        error: isNetwork
          ? "O servidor remoto está indisponível. O Google Authenticator não pode ser validado offline. Tente novamente mais tarde."
          : translated,
        isNetworkError: isNetwork,
      };
    }
  };

  // Cadastro remoto: a conta só é criada quando o Supabase está configurado.
  const signUp = async (
    email: string,
    password: string,
    fullName: string,
  ): Promise<{
    error: string | null;
    needsEmailConfirmation?: boolean;
    isNetworkError?: boolean;
    mfaRequired?: boolean;
    mfaSetupRequired?: boolean;
  }> => {
    const trimmedEmail = email.trim().toLowerCase();
    const trimmedName = fullName.trim();

    if (!isSupabaseConfigured) {
      return {
        error:
          "Configure o Supabase para criar uma conta com a verificação do Google Authenticator.",
        isNetworkError: false,
      };
    }

    try {
      const { data, error } = await withTimeout(
        supabase.auth.signUp({
          email: trimmedEmail,
          password,
          options: {
            data: {
              full_name: trimmedName,
            },
          },
        }),
        6000,
      );

      if (error) {
        const { translated, isNetwork } = translateAuthError(error.message);
        return {
          error: isNetwork
            ? "O servidor remoto está indisponível. Tente novamente mais tarde."
            : translated,
          isNetworkError: isNetwork,
        };
      }

      if (data.session && data.user) {
        const mfaResult = await finishRemoteSession(data.session);
        if (mfaResult.error) return { error: mfaResult.error };

        return {
          error: null,
          needsEmailConfirmation: false,
          mfaRequired: Boolean(mfaResult.challengeRequired),
          mfaSetupRequired: Boolean(mfaResult.setupRequired),
        };
      }

      return {
        error: null,
        needsEmailConfirmation: true,
        mfaRequired: false,
        mfaSetupRequired: false,
      };
    } catch (error) {
      console.warn("Aviso ao registrar usuário no Supabase remoto", error);
      return {
        error: "Não foi possível concluir o cadastro. Verifique sua conexão e tente novamente.",
        isNetworkError: true,
      };
    }
  };

  // Desconexão segura: preserva a conta salva e apenas encerra o token de sessão ativa
  const signOut = async (): Promise<void> => {
    try {
      if (isSupabaseConfigured) {
        await supabase.auth.signOut();
      }
    } catch (err) {
      console.warn("Erro ao deslogar:", err);
    } finally {
      setSession(null);
      setUser(null);
      setIsLocalSession(false);
      setMfaRequired(false);
      setMfaSetup(null);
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
        signOut,
        userDisplayName,
        userEmail,
        userInitials,
        userAvatarUrl,
        isConfigured: isSupabaseConfigured,
        isLocalSession,
        mfaRequired,
        mfaSetup,
        beginMfaSetup,
        verifyMfaCode,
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
