import { useState, useEffect } from "react";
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
  Loader2,
  LogOut,
  RefreshCw,
  Sparkles,
  AlertCircle,
  Copy,
  Check,
  ShieldAlert,
  HelpCircle,
} from "lucide-react";
import { useGoogleCalendar } from "@/lib/google-calendar-context";
import { useStore } from "@/lib/store";
import { toast } from "sonner";

interface GoogleCalendarDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function GoogleCalendarDialog({ open, onOpenChange }: GoogleCalendarDialogProps) {
  const {
    isConnected,
    connectedEmail,
    clientId,
    hasConfiguredClientId,
    setClientId,
    connect,
    disconnect,
    syncAllEvents,
    isSyncing,
  } = useGoogleCalendar();

  const { data, updateEvent } = useStore();
  const [customId, setCustomId] = useState(clientId || "");
  const [isConnecting, setIsConnecting] = useState(false);
  const [activeTab, setActiveTab] = useState<"direct" | "oneclick">("direct");
  const [copiedOrigin, setCopiedOrigin] = useState(false);
  const [showTroubleshooting, setShowTroubleshooting] = useState(true);

  // Sincroniza o input com o clientId do contexto quando o modal abre
  useEffect(() => {
    if (open) {
      setCustomId(clientId || "");
    }
  }, [open, clientId]);

  const currentOrigin = typeof window !== "undefined" ? window.location.origin : "";

  const handleCopyOrigin = () => {
    if (!currentOrigin) return;
    navigator.clipboard.writeText(currentOrigin);
    setCopiedOrigin(true);
    toast.success("Origem copiada para a área de transferência!");
    setTimeout(() => setCopiedOrigin(false), 2500);
  };

  const handleConnect = async () => {
    const trimmedId = customId.trim();

    if (!trimmedId && !hasConfiguredClientId) {
      toast.error(
        "Por favor, insira o seu Google Client ID antes de conectar. Veja as instruções abaixo.",
      );
      return;
    }

    setIsConnecting(true);
    try {
      if (trimmedId && trimmedId !== clientId) {
        setClientId(trimmedId);
      }
      const res = await connect(trimmedId || undefined);
      if (res.success) {
        onOpenChange(false);
      }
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
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto rounded-3xl border border-border bg-card p-6 shadow-lift text-foreground">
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
                Sincronize compromissos em tempo real ou adicione eventos com 1 clique.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-5 pt-2">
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
                    : hasConfiguredClientId
                      ? "Client ID configurado. Clique para autenticar com sua conta Google."
                      : "Configure seu Client ID ou utilize o modo 1 clique sem API."}
                </p>
              </div>
            </div>

            {isConnected ? (
              <span className="shrink-0 flex items-center gap-1.5 rounded-full bg-success/20 px-2.5 py-1 text-[10px] font-bold text-success">
                <span className="size-1.5 rounded-full bg-success animate-pulse" />
                Ativo em Tempo Real
              </span>
            ) : (
              <span className="shrink-0 rounded-full bg-surface px-2.5 py-1 text-[10px] font-semibold text-muted-foreground">
                Inativo
              </span>
            )}
          </div>

          {/* If Connected: Management Actions */}
          {isConnected ? (
            <div className="space-y-4">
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
                  Sincronizar Todos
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
                    Abrir Google Calendar
                  </a>
                </Button>
              </div>

              <div className="rounded-2xl border border-border bg-surface-muted/30 p-3 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground font-medium">Conta ativa:</span>
                  <span className="font-semibold text-foreground">{connectedEmail || "Gmail"}</span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground font-medium">Sincronização:</span>
                  <span className="text-success font-semibold">Automática ao criar/excluir</span>
                </div>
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
            /* If NOT Connected: Tabbed Interface */
            <div className="space-y-4">
              {/* Tab Selector */}
              <div className="flex rounded-2xl border border-border bg-surface-muted/50 p-1">
                <button
                  type="button"
                  onClick={() => setActiveTab("direct")}
                  className={`flex-1 rounded-xl py-1.5 text-xs font-semibold transition-all ${
                    activeTab === "direct"
                      ? "bg-card text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Conexão Direta (Google Cloud)
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("oneclick")}
                  className={`flex-1 rounded-xl py-1.5 text-xs font-semibold transition-all ${
                    activeTab === "oneclick"
                      ? "bg-card text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Modo 1 Clique (Sem API)
                </button>
              </div>

              {/* TAB 1: Conexão Direta via Google Cloud */}
              {activeTab === "direct" && (
                <div className="space-y-4 animate-in fade-in-50 duration-200">
                  {/* Explanation for why Google blocks access */}
                  <div className="rounded-2xl border border-warning/30 bg-warning-soft/20 p-3.5 space-y-2">
                    <div className="flex items-center gap-2 text-warning">
                      <ShieldAlert className="size-4 shrink-0" />
                      <span className="text-xs font-bold">
                        Como resolver: "Acesso bloqueado: erro de autorização"
                      </span>
                    </div>
                    <p className="text-[11px] text-muted-foreground leading-relaxed">
                      O Google exige que a sua aplicação possua um{" "}
                      <strong className="text-foreground">Client ID próprio</strong> criado no{" "}
                      <strong className="text-foreground">Google Cloud Console</strong>. Se o Client
                      ID não for configurado ou se a origem não estiver autorizada, o Google
                      bloqueia o acesso imediatamente por segurança.
                    </p>
                  </div>

                  {/* Input Client ID */}
                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-foreground flex items-center justify-between">
                      <span>Google OAuth Client ID</span>
                      <a
                        href="https://console.cloud.google.com/apis/credentials"
                        target="_blank"
                        rel="noreferrer noopener"
                        className="text-[11px] text-accent hover:underline flex items-center gap-1"
                      >
                        Abrir Google Cloud
                        <ExternalLink className="size-2.5" />
                      </a>
                    </label>
                    <input
                      type="text"
                      value={customId}
                      onChange={(e) => setCustomId(e.target.value)}
                      placeholder="ex: 1234567890-abcdef.apps.googleusercontent.com"
                      className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-mono text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                    />
                    <p className="text-[10px] text-muted-foreground">
                      Cole aqui o ID gerado em{" "}
                      <em>Google Cloud &gt; Credenciais &gt; ID do cliente OAuth</em>.
                    </p>
                  </div>

                  {/* Copy current origin */}
                  <div className="rounded-2xl border border-border bg-surface-muted/30 p-3 flex items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <span className="text-[10px] font-semibold text-muted-foreground uppercase block">
                        Origem JavaScript para colar no Google Cloud
                      </span>
                      <p className="text-xs font-mono font-medium text-foreground truncate mt-0.5">
                        {currentOrigin}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleCopyOrigin}
                      className="h-8 rounded-xl border-border bg-card text-xs font-semibold hover:bg-secondary gap-1.5 shrink-0"
                    >
                      {copiedOrigin ? (
                        <>
                          <Check className="size-3 text-success" />
                          <span>Copiado</span>
                        </>
                      ) : (
                        <>
                          <Copy className="size-3" />
                          <span>Copiar URL</span>
                        </>
                      )}
                    </Button>
                  </div>

                  {/* Connect Button */}
                  <Button
                    type="button"
                    onClick={handleConnect}
                    disabled={isConnecting || (!customId.trim() && !hasConfiguredClientId)}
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

                  {/* Step-by-Step Toggle */}
                  <div className="border-t border-border pt-3">
                    <button
                      type="button"
                      onClick={() => setShowTroubleshooting((v) => !v)}
                      className="w-full flex items-center justify-between text-xs font-semibold text-muted-foreground hover:text-foreground py-1"
                    >
                      <span className="flex items-center gap-1.5">
                        <HelpCircle className="size-3.5 text-accent" />
                        Passo a passo: Criar Client ID no Google Cloud (2 min)
                      </span>
                      <span className="text-[10px]">{showTroubleshooting ? "Ocultar" : "Ver"}</span>
                    </button>

                    {showTroubleshooting && (
                      <ol className="mt-2 space-y-2 text-[11px] text-muted-foreground bg-surface-muted/20 p-3 rounded-2xl border border-border/80">
                        <li className="flex items-start gap-2">
                          <span className="flex size-4 shrink-0 items-center justify-center rounded-full bg-accent/20 text-[10px] font-bold text-accent">
                            1
                          </span>
                          <span>
                            Acesse o{" "}
                            <a
                              href="https://console.cloud.google.com/apis/credentials"
                              target="_blank"
                              rel="noreferrer noopener"
                              className="text-accent hover:underline font-semibold"
                            >
                              Google Cloud Console &gt; Credenciais
                            </a>
                            .
                          </span>
                        </li>
                        <li className="flex items-start gap-2">
                          <span className="flex size-4 shrink-0 items-center justify-center rounded-full bg-accent/20 text-[10px] font-bold text-accent">
                            2
                          </span>
                          <span>
                            Ative a <strong className="text-foreground">Google Calendar API</strong>{" "}
                            no menu "APIs e serviços ativados".
                          </span>
                        </li>
                        <li className="flex items-start gap-2">
                          <span className="flex size-4 shrink-0 items-center justify-center rounded-full bg-accent/20 text-[10px] font-bold text-accent">
                            3
                          </span>
                          <span>
                            Clique em{" "}
                            <strong className="text-foreground">
                              Criar credenciais &gt; ID do cliente OAuth
                            </strong>
                            , escolha o tipo{" "}
                            <strong className="text-foreground">Aplicativo da Web</strong>.
                          </span>
                        </li>
                        <li className="flex items-start gap-2">
                          <span className="flex size-4 shrink-0 items-center justify-center rounded-full bg-accent/20 text-[10px] font-bold text-accent">
                            4
                          </span>
                          <span>
                            Em{" "}
                            <strong className="text-foreground">
                              Origens JavaScript autorizadas
                            </strong>
                            , cole o endereço copiado acima:{" "}
                            <code className="text-foreground font-mono bg-card px-1 py-0.5 rounded">
                              {currentOrigin}
                            </code>
                          </span>
                        </li>
                        <li className="flex items-start gap-2">
                          <span className="flex size-4 shrink-0 items-center justify-center rounded-full bg-accent/20 text-[10px] font-bold text-accent">
                            5
                          </span>
                          <span>
                            Em <strong className="text-foreground">Tela de permissão OAuth</strong>{" "}
                            &gt; <strong className="text-foreground">Usuários de teste</strong>,
                            adicione o seu e-mail pessoal do Gmail (obrigatório para evitar
                            bloqueio).
                          </span>
                        </li>
                        <li className="flex items-start gap-2">
                          <span className="flex size-4 shrink-0 items-center justify-center rounded-full bg-accent/20 text-[10px] font-bold text-accent">
                            6
                          </span>
                          <span>
                            Copie o <strong className="text-foreground">ID do cliente</strong>{" "}
                            gerado, cole no campo acima e clique em Conectar!
                          </span>
                        </li>
                      </ol>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 2: Modo 1 Clique (Zero Configuração) */}
              {activeTab === "oneclick" && (
                <div className="space-y-4 animate-in fade-in-50 duration-200">
                  <div className="rounded-2xl border border-accent/30 bg-accent-soft/20 p-4 space-y-2">
                    <div className="flex items-center gap-2 text-accent">
                      <Sparkles className="size-4 shrink-0" />
                      <span className="text-xs font-bold">
                        Sem erros de autorização e sem chaves de API
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      Você pode adicionar qualquer compromisso ao seu Google Calendar diretamente,
                      sem precisar criar conta de desenvolvedor no Google Cloud:
                    </p>
                  </div>

                  <ul className="space-y-3 text-xs text-muted-foreground">
                    <li className="flex items-start gap-3 rounded-2xl border border-border bg-card p-3">
                      <span className="flex size-6 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent font-bold">
                        1
                      </span>
                      <div>
                        <strong className="text-foreground block">
                          Botão "Salvar no Google" em cada evento:
                        </strong>
                        <span className="text-[11px]">
                          Na tela da Agenda, cada compromisso possui um botão direto que abre o
                          Google Calendar preenchido com título, data, duração e detalhes do
                          cliente.
                        </span>
                      </div>
                    </li>

                    <li className="flex items-start gap-3 rounded-2xl border border-border bg-card p-3">
                      <span className="flex size-6 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent font-bold">
                        2
                      </span>
                      <div>
                        <strong className="text-foreground block">
                          Exportação completa (.ics):
                        </strong>
                        <span className="text-[11px]">
                          Baixe o arquivo de calendário padrão clicando em "Exportar .ics" na barra
                          da Agenda e importe no Google Calendar em segundos.
                        </span>
                      </div>
                    </li>
                  </ul>

                  <Button
                    type="button"
                    onClick={() => onOpenChange(false)}
                    className="w-full rounded-xl bg-ink text-ink-foreground hover:opacity-90 font-semibold text-xs h-10 shadow-sm"
                  >
                    Entendido, voltar à Agenda
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
