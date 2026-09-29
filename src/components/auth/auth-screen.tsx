import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import {
  AlertCircle,
  ArrowRight,
  Check,
  Copy,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  QrCode,
  Smartphone,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import authSceneUrl from "@/assets/auth-scene.splinecode?url";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SplineScene } from "@/components/ui/spline-scene";
import { toast } from "sonner";

const AUTH_SCENE = authSceneUrl;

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

function AuthBrand({ className = "" }: { className?: string }) {
  return (
    <div className={`flex items-center justify-center gap-3 ${className}`}>
      <img
        src="/icons/brand-mark-white.png"
        alt="Nexus"
        className="size-[4.75rem] object-contain sm:size-[5.25rem]"
        width="84"
        height="84"
      />
      <span className="text-xl font-extrabold tracking-[0.16em] text-white sm:text-2xl">NEXUS</span>
    </div>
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

function useDesktopSpline() {
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(min-width: 1024px)");
    const update = () => setEnabled(mediaQuery.matches);
    update();
    mediaQuery.addEventListener("change", update);
    return () => mediaQuery.removeEventListener("change", update);
  }, []);

  return enabled;
}

function AuthBenefits() {
  const splineEnabled = useDesktopSpline();

  return (
    <aside className="relative hidden h-full min-h-0 flex-[0.9] overflow-hidden border-r border-white/10 bg-[#050608] p-8 text-white lg:flex lg:flex-col lg:justify-between xl:p-14">
      {splineEnabled ? (
        <div className="pointer-events-none absolute inset-0 z-0" aria-hidden="true">
          <SplineScene
            scene={AUTH_SCENE}
            className="h-full w-full origin-center scale-[1.16] xl:scale-[1.26]"
          />
        </div>
      ) : null}
      <div className="relative z-10 flex items-center">
        <img
          src="/icons/brand-mark-white.png"
          alt="Nexus"
          className="size-10 object-contain"
          width="40"
          height="40"
        />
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
        <AuthBrand className="mb-7" />
        <div className="surface-card p-6 sm:p-8">
          <div className="mb-7 flex items-start gap-4">
            <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-accent-soft text-accent">
              {isSetup ? <QrCode className="size-6" /> : <Smartphone className="size-6" />}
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
                Escaneie o QR Code no Google Authenticator e informe o código de 6 dígitos.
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
                  Não foi possível renderizar o QR Code. Use a chave manual abaixo.
                </p>
              )}
              <div className="rounded-2xl border border-border bg-surface-muted/50 p-3.5">
                <p className="text-[11px] font-semibold text-foreground">Chave manual</p>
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
              Abra o Google Authenticator e informe o código atual para liberar seu acesso.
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
              Sair
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

export function AuthScreen() {
  const { signIn, mfaRequired, mfaSetup, verifyMfaCode, signOut } = useAuth();
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mfaCode, setMfaCode] = useState("");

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

  return (
    <div className="relative min-h-[100svh] w-full overflow-x-hidden bg-[#050608] text-white selection:bg-accent/20 lg:flex lg:h-[100svh] lg:items-center lg:justify-center lg:overflow-hidden lg:p-4">
      <div className="flex min-h-[100svh] w-full max-w-[1440px] overflow-visible bg-[#090b12] lg:h-[calc(100svh-2rem)] lg:min-h-0 lg:overflow-hidden lg:rounded-[2.5rem] lg:border lg:border-white/10 lg:shadow-[0_24px_100px_rgba(0,0,0,0.5)]">
        <AuthBenefits />
        <main className="relative z-10 flex min-h-[100svh] w-full flex-1 items-start justify-center overflow-visible bg-[#050608] px-4 py-5 sm:px-8 sm:py-8 lg:min-h-0 lg:items-center lg:overflow-hidden lg:bg-[#050608]/90 lg:flex-[1.1]">
          <div className="pointer-events-none absolute -bottom-40 -right-40 hidden size-96 rounded-full bg-cyan-400/10 blur-[130px] lg:block" />
          <div className="auth-form-content relative w-full max-w-[30rem] py-1 sm:py-4 lg:max-w-xl lg:px-10 lg:py-6">
            <AuthBrand className="relative z-10 mb-5 lg:mb-6" />
            <h1 className="sr-only">Entrar no Nexus</h1>
            <div className="relative z-10 rounded-[1.75rem] border border-white/10 bg-white/[0.035] p-3.5 shadow-[0_18px_60px_rgba(0,0,0,0.28)] sm:p-6">
              <form onSubmit={handleLogin} className="space-y-3" noValidate>
                <AuthError message={errorMessage} />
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
                      className="h-12 rounded-xl border-white/10 bg-white/[0.06] pl-9 text-base text-white placeholder:text-white/30 focus-visible:ring-cyan-300/50 sm:h-11 sm:text-xs"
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
                      className="h-12 rounded-xl border-white/10 bg-white/[0.06] pl-9 pr-10 text-base text-white placeholder:text-white/30 focus-visible:ring-cyan-300/50 sm:h-11 sm:text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((visible) => !visible)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-white/45 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                    >
                      {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                    </button>
                  </div>
                </div>
                <Button
                  type="submit"
                  disabled={loading}
                  className="mt-2 h-12 w-full touch-manipulation rounded-xl bg-white text-sm font-bold text-[#10131c] shadow-md shadow-black/20 hover:bg-white/90 sm:h-11 sm:text-xs"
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
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
