import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Loader2,
  Mail,
  QrCode,
  ShieldCheck,
  Smartphone,
  User,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SplineScene } from "@/components/ui/spline-scene";
import { toast } from "sonner";

type AuthTab = "login" | "register";

const AUTH_SCENE = "https://prod.spline.design/kZDDjO5HuC9GJUM2/scene.splinecode";

function qrCodeSource(qrCode: string): string {
  const value = qrCode.trim();
  if (!value) return "";
  if (value.startsWith("data:image/")) return value;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(value)}`;
}

function FieldIcon({ children }: { children: ReactNode }) {
  return (
    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
      {children}
    </span>
  );
}

function AuthError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div
      role="alert"
      aria-live="polite"
      className="flex items-start gap-2.5 rounded-2xl border border-danger/30 bg-danger-soft/20 p-3.5 text-xs text-danger"
    >
      <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <p className="font-medium leading-relaxed">{message}</p>
    </div>
  );
}

function AuthBenefits({ isRegister }: { isRegister: boolean }) {
  const [splineEnabled, setSplineEnabled] = useState(false);

  useEffect(() => {
    if (!isRegister) {
      setSplineEnabled(false);
      return;
    }

    const mediaQuery = window.matchMedia("(min-width: 1024px)");
    const update = () => setSplineEnabled(mediaQuery.matches);
    update();
    mediaQuery.addEventListener("change", update);
    return () => mediaQuery.removeEventListener("change", update);
  }, [isRegister]);

  return (
    <aside className="relative hidden min-h-[calc(100vh-1.5rem)] flex-[0.9] overflow-hidden border-r border-white/10 bg-[#090b12] p-8 text-white lg:flex lg:flex-col lg:justify-between xl:p-14">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_72%_24%,rgba(99,102,241,0.2),transparent_26%),radial-gradient(circle_at_32%_78%,rgba(14,165,233,0.12),transparent_30%)]" />
      <div className="relative z-10">
        <div className="flex items-center gap-3">
          <span className="flex size-11 items-center justify-center rounded-2xl bg-white text-base font-black text-[#10131c] shadow-lift">
            N
          </span>
          <div>
            <p className="text-sm font-bold tracking-tight text-white">Nexus</p>
            <p className="text-[11px] text-white/50">Seu espaço de trabalho</p>
          </div>
        </div>

        <div className="relative mt-12 flex min-h-[30rem] items-center justify-center overflow-hidden bg-gradient-to-br from-indigo-500 via-[#6670dc] to-cyan-400 px-10 text-center xl:mt-16">
          {splineEnabled ? (
            <div className="pointer-events-none absolute inset-0 opacity-80" aria-hidden="true">
              <SplineScene scene={AUTH_SCENE} className="h-full w-full" />
            </div>
          ) : null}
          <div className="absolute -bottom-[17rem] -left-[18%] h-[31rem] w-[136%] rounded-[50%] bg-[#090b12]" />
          <div className="absolute -right-20 top-10 size-48 rounded-full border border-white/20 bg-white/10 blur-[1px]" />
          <div className="absolute -left-16 top-24 size-28 rounded-full border border-white/15 bg-white/10" />
          <div className="relative z-10 -mt-28 max-w-sm">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/70">
              {isRegister ? "Já possui uma conta?" : "Novo por aqui?"}
            </p>
            <h2 className="mt-3 text-3xl font-black tracking-tight text-white xl:text-4xl">
              {isRegister ? "Bem-vindo de volta" : "Comece sua jornada"}
            </h2>
            <p className="mt-4 text-xs leading-5 text-white/75">
              {isRegister
                ? "Entre no seu espaço de trabalho e continue de onde parou."
                : "Crie seu espaço de trabalho e organize tudo em um só lugar."}
            </p>
            <p className="mt-6 text-[11px] font-semibold text-white/75">
              Use a opção de acesso no formulário ao lado.
            </p>
          </div>
        </div>
      </div>

      <div className="relative z-10 flex items-center justify-between border-t border-white/10 pt-5 text-[11px] text-white/45">
        <span>Feito para profissionais independentes</span>
        <ShieldCheck className="size-4 text-cyan-200/70" aria-hidden="true" />
      </div>
    </aside>
  );
}

function MfaScreen({
  setup,
  code,
  setCode,
  loading,
  errorMessage,
  onVerify,
  onSignOut,
}: {
  setup: ReturnType<typeof useAuth>["mfaSetup"];
  code: string;
  setCode: (value: string) => void;
  loading: boolean;
  errorMessage: string | null;
  onVerify: (event: FormEvent) => void;
  onSignOut: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const [qrImageError, setQrImageError] = useState(false);
  const isSetup = Boolean(setup);

  const copySecret = async () => {
    if (!setup?.secret || !navigator.clipboard) return;
    await navigator.clipboard.writeText(setup.secret);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="relative flex min-h-screen w-full items-center justify-center overflow-hidden bg-background px-4 py-8 sm:px-8">
      <div className="pointer-events-none absolute -right-32 -top-32 size-96 rounded-full bg-accent/10 blur-[120px]" />
      <div className="w-full max-w-lg">
        <div className="mb-7 flex items-center gap-3 lg:hidden">
          <span className="flex size-10 items-center justify-center rounded-xl bg-ink text-sm font-black text-ink-foreground">
            N
          </span>
          <p className="text-sm font-bold text-foreground">Nexus</p>
        </div>

        <div className="surface-card p-6 sm:p-8">
          <div className="mb-7 flex items-start gap-4">
            <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-accent-soft text-accent">
              {isSetup ? (
                <QrCode className="size-6" aria-hidden="true" />
              ) : (
                <Smartphone className="size-6" aria-hidden="true" />
              )}
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-accent">
                Verificação em duas etapas
              </p>
              <h1 className="mt-1 text-2xl font-black tracking-tight text-foreground">
                {isSetup ? "Ative o Google Authenticator" : "Confirme sua identidade"}
              </h1>
            </div>
          </div>

          {isSetup ? (
            <div className="space-y-5">
              <p className="text-sm leading-6 text-muted-foreground">
                Escaneie o QR Code no Google Authenticator. Depois, informe o código de 6 dígitos
                para concluir a proteção da conta.
              </p>
              <div className="flex justify-center rounded-2xl border border-border bg-white p-5">
                <img
                  src={qrCodeSource(setup?.qrCode || "")}
                  alt="QR Code para configurar o Google Authenticator"
                  className="size-48 sm:size-56"
                  width="224"
                  height="224"
                  onError={() => setQrImageError(true)}
                />
              </div>
              {qrImageError && (
                <p role="alert" className="text-xs leading-5 text-warning">
                  Não foi possível renderizar o QR Code neste navegador. Use a chave manual abaixo.
                </p>
              )}
              <div className="rounded-2xl border border-border bg-surface-muted/50 p-3.5">
                <p className="text-[11px] font-semibold text-foreground">Não consegue escanear?</p>
                <div className="mt-2 flex items-center gap-2">
                  <code className="min-w-0 flex-1 break-all text-[11px] text-muted-foreground">
                    {setup?.secret}
                  </code>
                  <button
                    type="button"
                    onClick={() => void copySecret()}
                    className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    aria-label="Copiar chave de configuração"
                  >
                    {copied ? (
                      <Check className="size-3.5 text-success" />
                    ) : (
                      <Copy className="size-3.5" />
                    )}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <p className="mb-6 text-sm leading-6 text-muted-foreground">
              Abra o Google Authenticator e informe o código atual para liberar seu espaço de
              trabalho.
            </p>
          )}

          <form onSubmit={onVerify} className="mt-6 space-y-4">
            <AuthError message={errorMessage} />
            <div className="space-y-1.5">
              <Label htmlFor="mfa-code" className="text-xs font-semibold text-foreground">
                Código de autenticação
              </Label>
              <Input
                id="mfa-code"
                name="mfa-code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                maxLength={6}
                placeholder="000000"
                value={code}
                onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
                required
                autoFocus
                className="h-12 rounded-xl bg-background text-center text-lg font-bold tracking-[0.35em]"
              />
            </div>
            <Button
              type="submit"
              disabled={loading || code.length !== 6}
              className="h-11 w-full rounded-xl bg-ink text-xs font-bold text-ink-foreground shadow-md hover:opacity-90"
            >
              {loading ? (
                <Loader2 className="size-4 animate-spin" aria-label="Verificando" />
              ) : (
                "Verificar e entrar"
              )}
            </Button>
            <button
              type="button"
              onClick={onSignOut}
              className="w-full rounded-lg py-2 text-xs font-semibold text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Sair e usar outra conta
            </button>
          </form>
        </div>

        <p className="mt-5 text-center text-[11px] leading-5 text-muted-foreground">
          O Nexus nunca solicita seu código fora desta tela. Guarde a chave de recuperação em local
          seguro.
        </p>
      </div>
    </div>
  );
}

export function AuthScreen() {
  const { signIn, signUp, mfaRequired, mfaSetup, verifyMfaCode, signOut } = useAuth();
  const [activeTab, setActiveTab] = useState<AuthTab>("register");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [mfaCode, setMfaCode] = useState("");

  const passwordStrength = useMemo(() => {
    if (!password) return { label: "", width: "0%", color: "bg-secondary" };
    const checks = [
      password.length >= 8,
      /[A-Z]/.test(password),
      /\d/.test(password),
      /[^A-Za-z0-9]/.test(password),
    ];
    const score = checks.filter(Boolean).length;
    if (score <= 1) return { label: "Fraca", width: "25%", color: "bg-danger" };
    if (score === 2) return { label: "Razoável", width: "50%", color: "bg-warning" };
    if (score === 3) return { label: "Boa", width: "75%", color: "bg-accent" };
    return { label: "Forte", width: "100%", color: "bg-success" };
  }, [password]);

  const handleTabChange = (tab: AuthTab) => {
    setActiveTab(tab);
    setErrorMessage(null);
    setPassword("");
    setConfirmPassword("");
  };

  const handleRegister = async (event: FormEvent) => {
    event.preventDefault();
    setErrorMessage(null);
    if (!fullName.trim()) return setErrorMessage("Informe seu nome completo.");
    if (!email.trim() || !email.includes("@")) return setErrorMessage("Informe um e-mail válido.");
    if (password.length < 8) return setErrorMessage("Use uma senha com pelo menos 8 caracteres.");
    if (password !== confirmPassword) return setErrorMessage("As senhas não coincidem.");

    setLoading(true);
    const result = await signUp(email, password, fullName);
    setLoading(false);
    if (result.error) {
      setErrorMessage(result.error);
      toast.error(result.error);
      return;
    }
    if (result.needsEmailConfirmation) {
      setErrorMessage(
        "Cadastro criado. Confirme seu e-mail para continuar e depois configure o autenticador.",
      );
      return;
    }
    toast.success("Conta criada. Configure o Google Authenticator para continuar.");
  };

  const handleLogin = async (event: FormEvent) => {
    event.preventDefault();
    setErrorMessage(null);
    if (!email.trim() || !email.includes("@")) return setErrorMessage("Informe um e-mail válido.");
    if (!password) return setErrorMessage("Informe sua senha.");

    setLoading(true);
    const result = await signIn(email, password);
    setLoading(false);
    if (result.error) {
      setErrorMessage(result.error);
      toast.error(result.error);
      return;
    }
    toast.success(result.mfaRequired ? "Informe o código do autenticador." : "Acesso autorizado.");
  };

  const handleMfaVerify = async (event: FormEvent) => {
    event.preventDefault();
    setErrorMessage(null);
    setLoading(true);
    const result = await verifyMfaCode(mfaCode);
    setLoading(false);
    if (result.error) {
      setErrorMessage(result.error);
      return;
    }
    toast.success("Verificação concluída. Acesso autorizado.");
  };

  if (mfaRequired || mfaSetup) {
    return (
      <MfaScreen
        setup={mfaSetup}
        code={mfaCode}
        setCode={setMfaCode}
        loading={loading}
        errorMessage={errorMessage}
        onVerify={handleMfaVerify}
        onSignOut={() => void signOut()}
      />
    );
  }

  const isRegister = activeTab === "register";

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-[#050608] p-3 text-white selection:bg-accent/20 sm:p-6">
      <div className="flex min-h-[calc(100vh-1.5rem)] w-full max-w-[1440px] overflow-hidden rounded-[3rem] border border-white/10 bg-[#090b12] shadow-[0_24px_100px_rgba(0,0,0,0.5)] sm:min-h-[calc(100vh-3rem)]">
        <AuthBenefits isRegister={isRegister} />
        <main className="relative flex min-h-[calc(100vh-1.5rem)] w-full flex-1 items-center justify-center overflow-hidden bg-[#050608] px-4 py-8 sm:min-h-[calc(100vh-3rem)] sm:px-8 lg:flex-[1.1]">
          <div className="pointer-events-none absolute -bottom-40 -right-40 size-96 rounded-full bg-cyan-400/10 blur-[130px]" />
          <div className="relative w-full max-w-xl overflow-hidden px-5 py-6 sm:px-10 sm:py-10">
            <div className="pointer-events-none absolute inset-x-0 top-0 h-44 overflow-hidden">
              <div className="absolute -left-[18%] -top-36 h-[25rem] w-[136%] rounded-[50%] bg-[radial-gradient(circle_at_50%_65%,rgba(56,189,248,0.35),rgba(79,70,229,0.52)_36%,rgba(15,17,23,0)_69%)]" />
              <div className="absolute inset-x-12 bottom-0 h-px bg-gradient-to-r from-transparent via-cyan-200/25 to-transparent" />
            </div>
            <div className="relative z-10 mb-8 flex items-center gap-3 lg:hidden">
              <span className="flex size-10 items-center justify-center rounded-xl bg-white text-sm font-black text-[#10131c]">
                N
              </span>
              <div>
                <p className="text-sm font-bold tracking-tight text-white">Nexus</p>
                <p className="text-[11px] text-white/45">Sistema de gerenciamento</p>
              </div>
            </div>

            <div className="relative z-10 mb-8">
              <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-accent">
                Acesso privado
              </p>
              <h1 className="text-3xl font-black tracking-[-0.035em] text-white sm:text-4xl">
                {isRegister ? "Comece com segurança." : "Bom ter você de volta."}
              </h1>
              <p className="mt-3 max-w-sm text-sm leading-6 text-white/55">
                {isRegister
                  ? "Crie seu espaço de trabalho e proteja cada acesso com o Google Authenticator."
                  : "Entre com sua conta e confirme o código do seu autenticador para continuar."}
              </p>
            </div>

            <div className="relative z-10 border-t border-white/10 bg-black/20 p-5 shadow-inner shadow-black/20 sm:p-7">
              <div
                role="tablist"
                aria-label="Tipo de acesso"
                className="grid grid-cols-2 gap-1 rounded-2xl border border-white/10 bg-white/[0.05] p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={isRegister}
                  onClick={() => handleTabChange("register")}
                  className={`rounded-lg px-3 py-2.5 text-xs font-bold transition-[background-color,color,box-shadow] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${isRegister ? "bg-white text-[#10131c] shadow-sm" : "text-white/50 hover:text-white"}`}
                >
                  Criar conta
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={!isRegister}
                  onClick={() => handleTabChange("login")}
                  className={`rounded-lg px-3 py-2.5 text-xs font-bold transition-[background-color,color,box-shadow] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${!isRegister ? "bg-white text-[#10131c] shadow-sm" : "text-white/50 hover:text-white"}`}
                >
                  Entrar
                </button>
              </div>

              <div className="mt-5">
                <AuthError message={errorMessage} />
              </div>

              {isRegister ? (
                <form onSubmit={handleRegister} className="mt-5 space-y-4" noValidate>
                  <div className="space-y-1.5">
                    <Label htmlFor="reg-name" className="text-xs font-semibold text-white/80">
                      Nome completo
                    </Label>
                    <div className="relative">
                      <FieldIcon>
                        <User className="size-4" aria-hidden="true" />
                      </FieldIcon>
                      <Input
                        id="reg-name"
                        name="name"
                        type="text"
                        autoComplete="name"
                        placeholder="Ex.: Rayan Santos"
                        value={fullName}
                        onChange={(event) => setFullName(event.target.value)}
                        required
                        className="h-11 rounded-xl border-white/10 bg-white/[0.06] pl-9 text-xs text-white placeholder:text-white/30 focus-visible:ring-cyan-300/50"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="reg-email" className="text-xs font-semibold text-white/80">
                      E-mail profissional
                    </Label>
                    <div className="relative">
                      <FieldIcon>
                        <Mail className="size-4" aria-hidden="true" />
                      </FieldIcon>
                      <Input
                        id="reg-email"
                        name="email"
                        type="email"
                        autoComplete="email"
                        spellCheck={false}
                        placeholder="seu.email@exemplo.com"
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                        required
                        className="h-11 rounded-xl border-white/10 bg-white/[0.06] pl-9 text-xs text-white placeholder:text-white/30 focus-visible:ring-cyan-300/50"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="reg-pass" className="text-xs font-semibold text-white/80">
                        Senha
                      </Label>
                      {passwordStrength.label && (
                        <span className="text-[10px] font-semibold text-white/45">
                          {passwordStrength.label}
                        </span>
                      )}
                    </div>
                    <div className="relative">
                      <FieldIcon>
                        <Lock className="size-4" aria-hidden="true" />
                      </FieldIcon>
                      <Input
                        id="reg-pass"
                        name="new-password"
                        type={showPassword ? "text" : "password"}
                        autoComplete="new-password"
                        placeholder="Mínimo de 8 caracteres"
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                        required
                        className="h-11 rounded-xl border-white/10 bg-white/[0.06] pl-9 pr-10 text-xs text-white placeholder:text-white/30 focus-visible:ring-cyan-300/50"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((visible) => !visible)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-white/45 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                      >
                        {showPassword ? (
                          <EyeOff className="size-4" aria-hidden="true" />
                        ) : (
                          <Eye className="size-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                    <div className="h-1 overflow-hidden rounded-full bg-white/10">
                      <div
                        className={`h-full rounded-full transition-[width,background-color] duration-300 ${passwordStrength.color}`}
                        style={{ width: passwordStrength.width }}
                      />
                    </div>
                    <p className="text-[10px] text-white/40">
                      Combine letras maiúsculas, números e símbolos.
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="reg-confirm" className="text-xs font-semibold text-white/80">
                      Confirmar senha
                    </Label>
                    <div className="relative">
                      <FieldIcon>
                        <KeyRound className="size-4" aria-hidden="true" />
                      </FieldIcon>
                      <Input
                        id="reg-confirm"
                        name="confirm-password"
                        type={showPassword ? "text" : "password"}
                        autoComplete="new-password"
                        placeholder="Repita sua senha"
                        value={confirmPassword}
                        onChange={(event) => setConfirmPassword(event.target.value)}
                        required
                        className="h-11 rounded-xl border-white/10 bg-white/[0.06] pl-9 text-xs text-white placeholder:text-white/30 focus-visible:ring-cyan-300/50"
                      />
                    </div>
                  </div>

                  <Button
                    type="submit"
                    disabled={loading}
                    className="mt-2 h-11 w-full rounded-xl bg-white text-xs font-bold text-[#10131c] shadow-md shadow-black/20 hover:bg-white/90"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="size-4 animate-spin" aria-label="Criando conta" />{" "}
                        Criando conta…
                      </>
                    ) : (
                      <>
                        Criar conta segura <ArrowRight className="size-4" aria-hidden="true" />
                      </>
                    )}
                  </Button>
                </form>
              ) : (
                <form onSubmit={handleLogin} className="mt-5 space-y-4" noValidate>
                  <div className="space-y-1.5">
                    <Label htmlFor="login-email" className="text-xs font-semibold text-white/80">
                      E-mail
                    </Label>
                    <div className="relative">
                      <FieldIcon>
                        <Mail className="size-4" aria-hidden="true" />
                      </FieldIcon>
                      <Input
                        id="login-email"
                        name="email"
                        type="email"
                        autoComplete="email"
                        spellCheck={false}
                        placeholder="seu.email@exemplo.com"
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                        required
                        className="h-11 rounded-xl border-white/10 bg-white/[0.06] pl-9 text-xs text-white placeholder:text-white/30 focus-visible:ring-cyan-300/50"
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="login-pass" className="text-xs font-semibold text-white/80">
                      Senha
                    </Label>
                    <div className="relative">
                      <FieldIcon>
                        <Lock className="size-4" aria-hidden="true" />
                      </FieldIcon>
                      <Input
                        id="login-pass"
                        name="current-password"
                        type={showPassword ? "text" : "password"}
                        autoComplete="current-password"
                        placeholder="Sua senha"
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                        required
                        className="h-11 rounded-xl border-white/10 bg-white/[0.06] pl-9 pr-10 text-xs text-white placeholder:text-white/30 focus-visible:ring-cyan-300/50"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((visible) => !visible)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-white/45 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                      >
                        {showPassword ? (
                          <EyeOff className="size-4" aria-hidden="true" />
                        ) : (
                          <Eye className="size-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] p-3 text-[11px] text-white/55">
                    <ShieldCheck className="size-4 shrink-0 text-accent" aria-hidden="true" />
                    <span>Depois da senha, o código do Google Authenticator será obrigatório.</span>
                  </div>
                  <Button
                    type="submit"
                    disabled={loading}
                    className="mt-2 h-11 w-full rounded-xl bg-white text-xs font-bold text-[#10131c] shadow-md shadow-black/20 hover:bg-white/90"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="size-4 animate-spin" aria-label="Validando acesso" />{" "}
                        Validando acesso…
                      </>
                    ) : (
                      <>
                        Entrar com segurança <ArrowRight className="size-4" aria-hidden="true" />
                      </>
                    )}
                  </Button>
                </form>
              )}
            </div>

            <div className="relative z-10 mt-6 flex items-start gap-2.5 text-[11px] leading-5 text-white/45">
              <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-success" aria-hidden="true" />
              <p>
                Seus dados ficam isolados por conta. O painel só abre depois da autenticação em duas
                etapas.
              </p>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
