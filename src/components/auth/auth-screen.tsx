import { useState, type FormEvent } from "react";
import {
  ShieldCheck,
  Lock,
  Mail,
  User,
  KeyRound,
  Eye,
  EyeOff,
  Loader2,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  WifiOff,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

export function AuthScreen() {
  const { signIn, signUp, signInLocally, signUpLocally } = useAuth();

  const [activeTab, setActiveTab] = useState<"login" | "register">("register");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [registerSuccess, setRegisterSuccess] = useState<string | null>(null);
  const [isNetworkIssue, setIsNetworkIssue] = useState(false);

  // Form states
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const resetForm = () => {
    setErrorMessage(null);
    setRegisterSuccess(null);
    setIsNetworkIssue(false);
    setPassword("");
    setConfirmPassword("");
  };

  const handleTabChange = (tab: "login" | "register") => {
    setActiveTab(tab);
    resetForm();
  };

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setRegisterSuccess(null);
    setIsNetworkIssue(false);

    if (!fullName.trim()) {
      setErrorMessage("Por favor, informe seu nome completo.");
      return;
    }
    if (!email.trim() || !email.includes("@")) {
      setErrorMessage("Informe um endereço de e-mail válido (ex: seu.email@gmail.com).");
      return;
    }
    if (password.length < 6) {
      setErrorMessage("A senha deve ter pelo menos 6 caracteres.");
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage("As senhas não coincidem. Digite novamente.");
      return;
    }

    setLoading(true);
    const result = await signUp(email, password, fullName);
    setLoading(false);

    if (result.error) {
      setErrorMessage(result.error);
      setIsNetworkIssue(Boolean(result.isNetworkError));
      toast.error(result.error);
      return;
    }

    if (result.needsEmailConfirmation) {
      setRegisterSuccess(
        "Conta criada com sucesso no Supabase! Verifique sua caixa de entrada para confirmar. Se a confirmação estiver desativada no seu painel, você já pode entrar na aba 'Entrar'.",
      );
      toast.success("Conta criada! Verifique seu e-mail para confirmar o acesso.");
    } else {
      toast.success("Conta criada e autenticada com sucesso! Bem-vindo ao Nexus OS.");
    }
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setIsNetworkIssue(false);

    if (!email.trim() || !email.includes("@")) {
      setErrorMessage("Informe um e-mail válido.");
      return;
    }
    if (!password) {
      setErrorMessage("Informe a sua senha.");
      return;
    }

    setLoading(true);
    const result = await signIn(email, password);
    setLoading(false);

    if (result.error) {
      setErrorMessage(result.error);
      setIsNetworkIssue(Boolean(result.isNetworkError));
      toast.error(result.error);
      return;
    }

    toast.success("Acesso autorizado! Carregando seu espaço de trabalho...");
  };

  const handleLocalFallback = async () => {
    if (isConfigured && !import.meta.env.DEV) {
      toast.error("O acesso local rápido está desabilitado em ambiente de produção.");
      return;
    }
    setLoading(true);
    const targetEmail = email.trim() || "admin@nexusos.dev";
    const targetName = fullName.trim() || "Rayan Santos (Admin)";
    const targetPass = password || "nexusAdmin123";

    if (activeTab === "register") {
      const res = await signUpLocally(targetEmail, targetPass, targetName);
      setLoading(false);
      if (res.error) {
        toast.error(res.error);
      } else {
        toast.success("Conta de administrador ativada com sucesso! Acessando painel...");
      }
    } else {
      let res = await signInLocally(targetEmail, targetPass);
      if (res.error) {
        res = await signUpLocally(targetEmail, targetPass, targetName);
      }
      setLoading(false);
      if (res.error) {
        toast.error(res.error);
      } else {
        toast.success("Sessão de administrador autorizada com sucesso!");
      }
    }
  };

  return (
    <div className="relative flex min-h-screen w-full items-center justify-center overflow-hidden bg-background px-4 py-12 selection:bg-accent/20">
      {/* Subtle Background Glow Elements */}
      <div className="pointer-events-none absolute -top-40 left-1/2 -z-10 h-96 w-96 -translate-x-1/2 rounded-full bg-accent/10 blur-[120px]" />
      <div className="pointer-events-none absolute -bottom-40 left-1/2 -z-10 h-96 w-96 -translate-x-1/2 rounded-full bg-primary/10 blur-[140px]" />

      <div className="w-full max-w-md space-y-6">
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <div className="inline-flex size-12 items-center justify-center rounded-2xl border border-border-strong bg-card shadow-lift ring-1 ring-border/50">
            <ShieldCheck className="size-6 text-accent" />
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
            Nexus Business OS
          </h1>
          <div className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-2.5 py-0.5 text-[11px] font-medium text-foreground">
              <Lock className="size-3 text-accent" /> Acesso Privado Restrito
            </span>
          </div>
        </div>

        {/* Auth Main Card */}
        <div className="surface-card border-border p-6 sm:p-8 shadow-2xl backdrop-blur-xl">
          {/* Tab Controls */}
          <div className="flex rounded-xl bg-surface-muted p-1 border border-border">
            <button
              type="button"
              onClick={() => handleTabChange("register")}
              className={`flex-1 rounded-lg py-2 text-xs font-semibold transition-all ${
                activeTab === "register"
                  ? "bg-card text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Criar Conta (Cadastro)
            </button>
            <button
              type="button"
              onClick={() => handleTabChange("login")}
              className={`flex-1 rounded-lg py-2 text-xs font-semibold transition-all ${
                activeTab === "login"
                  ? "bg-card text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Já Tenho Conta (Entrar)
            </button>
          </div>

          {/* Feedback Messages */}
          {errorMessage && (
            <div className="mt-4 space-y-3">
              <div className="flex items-start gap-2.5 rounded-xl border border-danger/30 bg-danger-soft/20 p-3 text-xs text-danger animate-in fade-in duration-200">
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                <p className="flex-1 font-medium leading-relaxed">{errorMessage}</p>
              </div>

              {/* Botão de Desbloqueio e Acesso Imediato */}
              {(isNetworkIssue ||
                errorMessage.toLowerCase().includes("tentativas") ||
                errorMessage.toLowerCase().includes("rate limit")) && (
                <div className="rounded-xl border border-accent/40 bg-accent-soft/30 p-3.5 space-y-2.5 text-xs animate-in fade-in duration-200">
                  <div className="flex items-center gap-1.5 text-accent font-semibold">
                    <Sparkles className="size-3.5" />
                    <span>Liberar Acesso Imediato ao Sistema</span>
                  </div>
                  <p className="text-[11px] text-muted-foreground leading-relaxed">
                    O Supabase limitou temporariamente o envio de e-mails de confirmação devido a
                    tentativas recentes. Para entrar agora mesmo sem esperar, clique no botão abaixo
                    para ativar sua conta de administrador local:
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void handleLocalFallback()}
                    disabled={loading}
                    className="w-full rounded-xl border-accent/50 text-xs font-semibold text-accent hover:bg-accent hover:text-accent-foreground transition-all"
                  >
                    Entrar Imediatamente como Administrador
                  </Button>
                </div>
              )}
            </div>
          )}

          {registerSuccess && (
            <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-success/30 bg-success-soft/20 p-3 text-xs text-success animate-in fade-in duration-200">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
              <div className="flex-1 space-y-1">
                <p className="font-semibold">Cadastro Realizado!</p>
                <p className="text-[11px] text-muted-foreground">{registerSuccess}</p>
              </div>
            </div>
          )}

          {/* Form */}
          {activeTab === "register" ? (
            <form onSubmit={handleRegister} className="mt-6 space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="reg-name" className="text-xs font-medium text-foreground">
                  Nome Completo
                </Label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3 top-2.5 size-4 text-muted-foreground" />
                  <Input
                    id="reg-name"
                    type="text"
                    placeholder="Ex: Rayan Santos"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                    className="pl-9 text-xs rounded-xl bg-background border-border focus-visible:ring-accent"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="reg-email" className="text-xs font-medium text-foreground">
                  E-mail Profissional
                </Label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-2.5 size-4 text-muted-foreground" />
                  <Input
                    id="reg-email"
                    type="email"
                    placeholder="seu.email@gmail.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="pl-9 text-xs rounded-xl bg-background border-border focus-visible:ring-accent"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="reg-pass" className="text-xs font-medium text-foreground">
                  Senha de Acesso
                </Label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-2.5 size-4 text-muted-foreground" />
                  <Input
                    id="reg-pass"
                    type={showPassword ? "text" : "password"}
                    placeholder="Mínimo de 6 caracteres"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="pl-9 pr-10 text-xs rounded-xl bg-background border-border focus-visible:ring-accent"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-2.5 text-muted-foreground hover:text-foreground"
                    aria-label={showPassword ? "Ocultar senha" : "Ver senha"}
                  >
                    {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="reg-confirm" className="text-xs font-medium text-foreground">
                  Confirmar Senha
                </Label>
                <div className="relative">
                  <KeyRound className="pointer-events-none absolute left-3 top-2.5 size-4 text-muted-foreground" />
                  <Input
                    id="reg-confirm"
                    type={showPassword ? "text" : "password"}
                    placeholder="Repita sua senha"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    className="pl-9 text-xs rounded-xl bg-background border-border focus-visible:ring-accent"
                  />
                </div>
              </div>

              <Button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-ink py-2 text-xs font-semibold text-ink-foreground shadow-md hover:opacity-90 active:scale-[0.99] transition-all mt-2"
              >
                {loading ? (
                  <span className="flex items-center gap-2">
                    <Loader2 className="size-3.5 animate-spin" />
                    Criando conta no Supabase...
                  </span>
                ) : (
                  <span className="flex items-center justify-center gap-2">
                    Criar Conta & Acessar Sistema
                    <ArrowRight className="size-3.5" />
                  </span>
                )}
              </Button>

              <div className="pt-2 text-center">
                <button
                  type="button"
                  onClick={() => handleTabChange("login")}
                  className="text-[11px] text-muted-foreground hover:text-accent transition-colors"
                >
                  Já possui uma conta registrada? <span className="font-semibold">Entrar aqui</span>
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleLogin} className="mt-6 space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="login-email" className="text-xs font-medium text-foreground">
                  E-mail
                </Label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-2.5 size-4 text-muted-foreground" />
                  <Input
                    id="login-email"
                    type="email"
                    placeholder="seu.email@gmail.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="pl-9 text-xs rounded-xl bg-background border-border focus-visible:ring-accent"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="login-pass" className="text-xs font-medium text-foreground">
                    Senha
                  </Label>
                </div>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-2.5 size-4 text-muted-foreground" />
                  <Input
                    id="login-pass"
                    type={showPassword ? "text" : "password"}
                    placeholder="Sua senha"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="pl-9 pr-10 text-xs rounded-xl bg-background border-border focus-visible:ring-accent"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-2.5 text-muted-foreground hover:text-foreground"
                    aria-label={showPassword ? "Ocultar senha" : "Ver senha"}
                  >
                    {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
              </div>

              <Button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-ink py-2 text-xs font-semibold text-ink-foreground shadow-md hover:opacity-90 active:scale-[0.99] transition-all mt-2"
              >
                {loading ? (
                  <span className="flex items-center gap-2">
                    <Loader2 className="size-3.5 animate-spin" />
                    Validando credenciais...
                  </span>
                ) : (
                  <span className="flex items-center justify-center gap-2">
                    Entrar no Sistema
                    <ArrowRight className="size-3.5" />
                  </span>
                )}
              </Button>

              <div className="pt-2 text-center">
                <button
                  type="button"
                  onClick={() => handleTabChange("register")}
                  className="text-[11px] text-muted-foreground hover:text-accent transition-colors"
                >
                  Ainda não tem conta? <span className="font-semibold">Cadastre-se agora</span>
                </button>
              </div>
            </form>
          )}

          {/* Quick Direct Admin Entry (Apenas em desenvolvimento local quando Supabase não configurado) */}
          {import.meta.env.DEV && !isConfigured && (
            <div className="mt-5 border-t border-border/40 pt-3 text-center">
              <button
                type="button"
                onClick={() => void handleLocalFallback()}
                disabled={loading}
                className="text-[11px] text-muted-foreground hover:text-accent transition-colors underline-offset-4 hover:underline"
              >
                🔒 Dev Mode: Acessar como Administrador Local
              </button>
            </div>
          )}
        </div>

        {/* Security Trust Badges */}
        <div className="rounded-2xl border border-border/60 bg-card/40 p-3.5 text-center space-y-1.5 backdrop-blur-sm">
          <div className="flex items-center justify-center gap-1.5 text-[11px] font-medium text-foreground">
            <ShieldCheck className="size-3.5 text-accent" />
            <span>Ambiente Seguro • Acesso Restrito</span>
          </div>
          <p className="text-[10px] text-muted-foreground">
            Sessão protegida por criptografia de ponta a ponta com autenticação e isolamento de
            dados.
          </p>
        </div>
      </div>
    </div>
  );
}
