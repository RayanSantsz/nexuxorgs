import { useMemo, useState, type FormEvent, type ReactNode } from "react";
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
import { toast } from "sonner";

type AuthTab = "login" | "register";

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

function AuthBenefits() {
  return (
    <div className="hidden min-h-screen flex-1 overflow-hidden border-r border-border bg-surface-muted/30 p-10 lg:flex lg:flex-col lg:justify-between xl:p-16">
      <div>
        <div className="flex items-center gap-3">
          <span className="flex size-11 items-center justify-center rounded-2xl bg-ink text-base font-black text-ink-foreground shadow-lift">
            N
          </span>
          <div>
            <p className="text-sm font-bold tracking-tight text-foreground">Nexus</p>
            <p className="text-[11px] text-muted-foreground">Sistema de gerenciamento</p>
          </div>
        </div>

        <div className="mt-24 max-w-xl">
          <p className="mb-4 text-xs font-semibold uppercase tracking-[0.18em] text-accent">
            Seu espaço de trabalho
          </p>
          <h1 className="max-w-lg text-5xl font-black leading-[1.03] tracking-[-0.045em] text-foreground xl:text-6xl">
            Organize o trabalho. Proteja o acesso.
          </h1>
          <p className="mt-6 max-w-md text-sm leading-7 text-muted-foreground">
            Projetos, clientes, tarefas e finanças reunidos em um ambiente feito para você trabalhar
            com mais clareza.
          </p>
        </div>
      </div>

      <div className="grid max-w-xl grid-cols-3 gap-5 border-t border-border pt-6">
        <div>
          <p className="text-lg font-bold text-foreground">01</p>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            Visão operacional em um só lugar
          </p>
        </div>
        <div>
          <p className="text-lg font-bold text-foreground">02</p>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">Dados separados por conta</p>
        </div>
        <div>
          <p className="text-lg font-bold text-foreground">03</p>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            Autenticação em duas etapas
          </p>
        </div>
      </div>
    </div>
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
    <div className="flex min-h-screen w-full bg-background text-foreground selection:bg-accent/20">
      <AuthBenefits />
      <main className="relative flex w-full flex-1 items-center justify-center overflow-hidden px-4 py-8 sm:px-8 lg:max-w-2xl xl:max-w-3xl">
        <div className="pointer-events-none absolute -bottom-40 -right-40 size-96 rounded-full bg-accent/10 blur-[130px]" />
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <span className="flex size-10 items-center justify-center rounded-xl bg-ink text-sm font-black text-ink-foreground">
              N
            </span>
            <div>
              <p className="text-sm font-bold tracking-tight text-foreground">Nexus</p>
              <p className="text-[11px] text-muted-foreground">Sistema de gerenciamento</p>
            </div>
          </div>

          <div className="mb-8">
            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-accent">
              Acesso privado
            </p>
            <h1 className="text-3xl font-black tracking-[-0.035em] text-foreground sm:text-4xl">
              {isRegister ? "Comece com segurança." : "Bom ter você de volta."}
            </h1>
            <p className="mt-3 max-w-sm text-sm leading-6 text-muted-foreground">
              {isRegister
                ? "Crie seu espaço de trabalho e proteja cada acesso com o Google Authenticator."
                : "Entre com sua conta e confirme o código do seu autenticador para continuar."}
            </p>
          </div>

          <div className="surface-card p-5 sm:p-7">
            <div
              role="tablist"
              aria-label="Tipo de acesso"
              className="grid grid-cols-2 gap-1 rounded-xl border border-border bg-surface-muted p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={isRegister}
                onClick={() => handleTabChange("register")}
                className={`rounded-lg px-3 py-2.5 text-xs font-bold transition-[background-color,color,box-shadow] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${isRegister ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
              >
                Criar conta
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={!isRegister}
                onClick={() => handleTabChange("login")}
                className={`rounded-lg px-3 py-2.5 text-xs font-bold transition-[background-color,color,box-shadow] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${!isRegister ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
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
                  <Label htmlFor="reg-name" className="text-xs font-semibold text-foreground">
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
                      className="h-11 rounded-xl bg-background pl-9 text-xs"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="reg-email" className="text-xs font-semibold text-foreground">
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
                      className="h-11 rounded-xl bg-background pl-9 text-xs"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="reg-pass" className="text-xs font-semibold text-foreground">
                      Senha
                    </Label>
                    {passwordStrength.label && (
                      <span className="text-[10px] font-semibold text-muted-foreground">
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
                      className="h-11 rounded-xl bg-background pl-9 pr-10 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((visible) => !visible)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                    >
                      {showPassword ? (
                        <EyeOff className="size-4" aria-hidden="true" />
                      ) : (
                        <Eye className="size-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                  <div className="h-1 overflow-hidden rounded-full bg-secondary">
                    <div
                      className={`h-full rounded-full transition-[width,background-color] duration-300 ${passwordStrength.color}`}
                      style={{ width: passwordStrength.width }}
                    />
                  </div>
                  <p className="text-[10px] text-muted-foreground">
                    Combine letras maiúsculas, números e símbolos.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="reg-confirm" className="text-xs font-semibold text-foreground">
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
                      className="h-11 rounded-xl bg-background pl-9 text-xs"
                    />
                  </div>
                </div>

                <Button
                  type="submit"
                  disabled={loading}
                  className="mt-2 h-11 w-full rounded-xl bg-ink text-xs font-bold text-ink-foreground shadow-md hover:opacity-90"
                >
                  {loading ? (
                    <>
                      <Loader2 className="size-4 animate-spin" aria-label="Criando conta" /> Criando
                      conta…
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
                  <Label htmlFor="login-email" className="text-xs font-semibold text-foreground">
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
                      className="h-11 rounded-xl bg-background pl-9 text-xs"
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="login-pass" className="text-xs font-semibold text-foreground">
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
                      className="h-11 rounded-xl bg-background pl-9 pr-10 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((visible) => !visible)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
                <div className="flex items-center gap-2 rounded-xl border border-border bg-surface-muted/50 p-3 text-[11px] text-muted-foreground">
                  <ShieldCheck className="size-4 shrink-0 text-accent" aria-hidden="true" />
                  <span>Depois da senha, o código do Google Authenticator será obrigatório.</span>
                </div>
                <Button
                  type="submit"
                  disabled={loading}
                  className="mt-2 h-11 w-full rounded-xl bg-ink text-xs font-bold text-ink-foreground shadow-md hover:opacity-90"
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

          <div className="mt-6 flex items-start gap-2.5 text-[11px] leading-5 text-muted-foreground">
            <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-success" aria-hidden="true" />
            <p>
              Seus dados ficam isolados por conta. O painel só abre depois da autenticação em duas
              etapas.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
