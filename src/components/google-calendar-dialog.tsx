import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  Calendar,
  CheckCircle2,
  ExternalLink,
  KeyRound,
  Loader2,
  LogOut,
  RefreshCw,
  Sparkles,
  AlertCircle,
} from "lucide-react";
import { useGoogleCalendar } from "@/lib/google-calendar-context";
import { useStore } from "@/lib/store";

interface GoogleCalendarDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function GoogleCalendarDialog({ open, onOpenChange }: GoogleCalendarDialogProps) {
  const {
    isConnected,
    connectedEmail,
    clientId,
    setClientId,
    connect,
    disconnect,
    syncAllEvents,
    isSyncing,
  } = useGoogleCalendar();

  const { data, updateEvent } = useStore();
  const [customId, setCustomId] = useState(clientId || "");
  const [isConnecting, setIsConnecting] = useState(false);
  const [showConfigId, setShowConfigId] = useState(false);

  const handleConnect = async () => {
    setIsConnecting(true);
    try {
      if (customId.trim() && customId !== clientId) {
        setClientId(customId.trim());
      }
      await connect(customId.trim() || undefined);
    } finally {
      setIsConnecting(false);
    }
  };

  const handleSyncAll = async () => {
    const clientMap = new Map(data.clients.map((c) => [c.id, c]));
    const projectMap = new Map(data.projects.map((p) => [p.id, p]));

    await syncAllEvents(data.events, clientMap, projectMap, (id, gId, gLink) => {
      updateEvent(id, { googleEventId: gId, googleHtmlLink: gLink });
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg rounded-3xl border border-border bg-card p-6 shadow-lift text-foreground">
        <DialogHeader className="space-y-2">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-2xl bg-accent/15 border border-accent/30 text-accent">
              <Calendar className="size-5" />
            </div>
            <div>
              <DialogTitle className="text-lg font-bold tracking-tight">
                Integração Google Calendar
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                Sincronize reuniões, entregas e compromissos automaticamente.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-4 pt-2">
          {/* Status Box */}
          <div
            className={`rounded-2xl border p-4 flex items-center justify-between transition-all ${
              isConnected
                ? "border-success/30 bg-success-soft/30 text-foreground"
                : "border-border bg-surface-muted/40"
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${
                  isConnected
                    ? "bg-success text-success-foreground shadow-xs"
                    : "bg-surface-muted text-muted-foreground border border-border"
                }`}
              >
                {isConnected ? (
                  <CheckCircle2 className="size-4" />
                ) : (
                  <AlertCircle className="size-4" />
                )}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold truncate">
                  {isConnected ? "Google Calendar Conectado" : "Não conectado"}
                </p>
                <p className="text-[11px] text-muted-foreground truncate">
                  {isConnected
                    ? connectedEmail || "Sua conta do Google está sincronizada"
                    : "Conecte para sincronizar em tempo real ao adicionar ou remover"}
                </p>
              </div>
            </div>

            {isConnected ? (
              <span className="shrink-0 flex items-center gap-1.5 rounded-full bg-success/20 px-2.5 py-1 text-[10px] font-bold text-success">
                <span className="size-1.5 rounded-full bg-success animate-pulse" />
                Ativo
              </span>
            ) : (
              <span className="shrink-0 rounded-full bg-surface px-2.5 py-1 text-[10px] font-semibold text-muted-foreground">
                Inativo
              </span>
            )}
          </div>

          {/* Connection Actions */}
          {isConnected ? (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2.5">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleSyncAll}
                  disabled={isSyncing}
                  className="rounded-xl border-border bg-card text-xs font-semibold hover:bg-secondary"
                >
                  {isSyncing ? (
                    <Loader2 className="size-3.5 mr-1.5 animate-spin" />
                  ) : (
                    <RefreshCw className="size-3.5 mr-1.5" />
                  )}
                  Sincronizar Tudo
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  asChild
                  className="rounded-xl border-border bg-card text-xs font-semibold hover:bg-secondary"
                >
                  <a
                    href="https://calendar.google.com"
                    target="_blank"
                    rel="noreferrer noopener"
                    className="flex items-center justify-center"
                  >
                    <ExternalLink className="size-3.5 mr-1.5" />
                    Abrir Google
                  </a>
                </Button>
              </div>

              <Button
                type="button"
                variant="outline"
                onClick={disconnect}
                className="w-full rounded-xl border-danger/30 text-danger hover:bg-danger-soft/20 text-xs font-semibold"
              >
                <LogOut className="size-3.5 mr-1.5" />
                Desconectar Google Calendar
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              <Button
                type="button"
                onClick={handleConnect}
                disabled={isConnecting}
                className="w-full rounded-xl bg-ink text-ink-foreground hover:opacity-90 font-semibold text-xs h-10 shadow-sm flex items-center justify-center gap-2"
              >
                {isConnecting ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Autenticando com Google...
                  </>
                ) : (
                  <>
                    <svg className="size-4" viewBox="0 0 24 24">
                      <path
                        fill="#4285F4"
                        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                      />
                    </svg>
                    Conectar com Conta Google
                  </>
                )}
              </Button>

              <button
                type="button"
                onClick={() => setShowConfigId((v) => !v)}
                className="w-full text-center text-[11px] text-muted-foreground hover:text-foreground flex items-center justify-center gap-1 py-1"
              >
                <KeyRound className="size-3" />
                {showConfigId
                  ? "Ocultar configuração avançada de Client ID"
                  : "Configurar Client ID personalizado (Opcional)"}
              </button>

              {showConfigId && (
                <div className="rounded-2xl border border-border bg-surface-muted/30 p-3 space-y-2 animate-in fade-in-50 duration-200">
                  <label className="text-[11px] font-semibold text-muted-foreground block">
                    Google OAuth Client ID
                  </label>
                  <input
                    type="text"
                    value={customId}
                    onChange={(e) => setCustomId(e.target.value)}
                    placeholder="ex: 1234567890-abc.apps.googleusercontent.com"
                    className="w-full rounded-xl border border-border bg-background px-3 py-1.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring font-mono"
                  />
                  <p className="text-[10px] text-muted-foreground leading-relaxed">
                    Você pode criar um Client ID gratuito no console do Google Cloud (APIs &
                    Services &gt; Credentials &gt; OAuth 2.0 Web Client).
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Feature Highlights */}
          <div className="border-t border-border pt-3 space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
              <Sparkles className="size-3 text-accent" />
              Como funciona a sincronização
            </p>
            <ul className="space-y-1.5 text-xs text-muted-foreground">
              <li className="flex items-start gap-2">
                <span className="size-1.5 rounded-full bg-accent mt-1.5 shrink-0" />
                <span>
                  <strong className="text-foreground">Ao adicionar um evento:</strong> é enviado
                  instantaneamente para o seu Google Calendar principal com lembretes automáticos.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="size-1.5 rounded-full bg-accent mt-1.5 shrink-0" />
                <span>
                  <strong className="text-foreground">Ao remover um evento:</strong> é
                  automaticamente deletado da sua conta do Google Calendar.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="size-1.5 rounded-full bg-accent mt-1.5 shrink-0" />
                <span>
                  <strong className="text-foreground">Links diretos:</strong> acesse qualquer
                  compromisso no Google Calendar com 1 clique pela Agenda.
                </span>
              </li>
            </ul>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
