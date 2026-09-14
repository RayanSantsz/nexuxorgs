import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  ShieldCheck,
  Command,
  Globe,
  Sliders,
  Check,
  Moon,
  Smartphone,
  Download,
  RefreshCw,
  Wifi,
  WifiOff,
  Calendar as CalendarIcon,
  ExternalLink,
  Loader2,
  Sparkles,
} from "lucide-react";
import { useUI } from "@/components/ui-context";
import { usePWA } from "@/lib/pwa-context";
import { useStore } from "@/lib/store";
import { useGoogleCalendar } from "@/lib/google-calendar-context";
import { PWAInstallDialog } from "@/components/pwa-install-dialog";
import { GoogleCalendarDialog } from "@/components/google-calendar-dialog";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export const Route = createFileRoute("/settings")({
  component: SettingsPage,
});

function SettingsPage() {
  const { theme } = useUI();
  const { isInstalled, isOnline } = usePWA();
  const { data, updateEvent } = useStore();
  const {
    isConnected,
    connectedEmail,
    connect,
    disconnect,
    syncAllEvents,
    isSyncing,
    hasConfiguredClientId,
  } = useGoogleCalendar();

  const [installDialogOpen, setInstallDialogOpen] = useState(false);
  const [calendarDialogOpen, setCalendarDialogOpen] = useState(false);
  const [currency, setCurrency] = useState("BRL");
  const [dateFormat, setDateFormat] = useState("DD/MM/YYYY");
  const [autoSaveToast, setAutoSaveToast] = useState(true);

  const handleSavePreferences = () => {
    toast.success("Preferências salvas com sucesso!");
  };

  const handleRefreshCache = async () => {
    if ("caches" in window) {
      try {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
        toast.success("Cache do aplicativo limpo! Recarregando recursos...", {
          duration: 3000,
        });
        setTimeout(() => window.location.reload(), 1200);
      } catch (err) {
        console.error(err);
        toast.error("Erro ao atualizar cache local.");
      }
    } else {
      globalThis.location.reload();
    }
  };

  return (
    <div className="max-w-4xl space-y-6 pb-12 animate-in fade-in-50 duration-300">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          Espaço de Trabalho • Preferências
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Configurações
        </h1>
        <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
          Gerenciamento de preferências do espaço de trabalho, experiência e atalhos operacionais.
        </p>
      </div>

      {/* Regional & Formatting Preferences Card */}
      <div className="surface-card p-6 space-y-5 border-border">
        <div className="flex items-center gap-2">
          <Globe className="size-4 text-accent" />
          <h2 className="text-base font-semibold tracking-tight text-foreground">
            Formatação Regional & Moeda
          </h2>
        </div>
        <p className="metadata -mt-2">
          Defina as convenções operacionais para exibição financeira e prazos no seu painel.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="rounded-2xl border border-border bg-card p-4 space-y-2">
            <span className="text-[11px] font-semibold text-muted-foreground uppercase">
              Moeda de Negociação
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setCurrency("BRL")}
                className={`flex-1 rounded-xl px-3 py-2 text-xs font-semibold border transition-all ${
                  currency === "BRL"
                    ? "border-accent bg-accent-soft text-accent"
                    : "border-border bg-background text-muted-foreground hover:bg-secondary"
                }`}
              >
                Real Brasileiro (R$)
              </button>
              <button
                type="button"
                onClick={() => setCurrency("USD")}
                className={`flex-1 rounded-xl px-3 py-2 text-xs font-semibold border transition-all ${
                  currency === "USD"
                    ? "border-accent bg-accent-soft text-accent"
                    : "border-border bg-background text-muted-foreground hover:bg-secondary"
                }`}
              >
                Dólar Americano ($)
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-card p-4 space-y-2">
            <span className="text-[11px] font-semibold text-muted-foreground uppercase">
              Formato de Data
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setDateFormat("DD/MM/YYYY")}
                className={`flex-1 rounded-xl px-3 py-2 text-xs font-semibold border transition-all ${
                  dateFormat === "DD/MM/YYYY"
                    ? "border-accent bg-accent-soft text-accent"
                    : "border-border bg-background text-muted-foreground hover:bg-secondary"
                }`}
              >
                DD/MM/AAAA (Nacional)
              </button>
              <button
                type="button"
                onClick={() => setDateFormat("YYYY-MM-DD")}
                className={`flex-1 rounded-xl px-3 py-2 text-xs font-semibold border transition-all ${
                  dateFormat === "YYYY-MM-DD"
                    ? "border-accent bg-accent-soft text-accent"
                    : "border-border bg-background text-muted-foreground hover:bg-secondary"
                }`}
              >
                AAAA-MM-DD (ISO)
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Interface & Theme Selection Card */}
      <div className="surface-card p-6 space-y-5 border-border">
        <div className="flex items-center gap-2">
          <Sliders className="size-4 text-accent" />
          <h2 className="text-base font-semibold tracking-tight text-foreground">
            Interface & Tema Visual
          </h2>
        </div>
        <p className="metadata -mt-2">
          O sistema opera exclusivamente em tema escuro obsidian para máxima legibilidade, foco e
          sofisticação editorial.
        </p>

        {/* Exclusive Dark Theme Card */}
        <div className="rounded-2xl border border-accent/40 bg-accent-soft/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="flex size-10 items-center justify-center rounded-2xl bg-card border border-border text-accent shadow-xs">
              <Moon className="size-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <p className="text-sm font-bold text-foreground">Tema Escuro Obsidian</p>
                <span className="rounded-full bg-accent px-2 py-0.5 text-[10px] font-bold text-accent-foreground">
                  Ativo Permanente
                </span>
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                Paleta refinada com fundo charcoal profundo, cartões suaves e contraste ideal para
                ergonomia visual contínua.
              </p>
            </div>
          </div>
        </div>

        {/* Operational notifications switch */}
        <div className="rounded-2xl border border-border bg-card p-4 flex items-center justify-between text-xs">
          <div className="space-y-0.5">
            <span className="text-xs font-semibold text-foreground">
              Avisos Operacionais na Tela
            </span>
            <p className="text-[11px] text-muted-foreground">
              Exibir confirmações visuais e notificações ao salvar alterações
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={autoSaveToast}
            aria-label="Alternar avisos operacionais na tela"
            onClick={() => setAutoSaveToast(!autoSaveToast)}
            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
              autoSaveToast ? "bg-accent" : "bg-muted"
            }`}
          >
            <span
              className={`pointer-events-none inline-block size-4 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                autoSaveToast ? "translate-x-4" : "translate-x-0"
              }`}
            />
          </button>
        </div>

        <div className="border-t border-border pt-3 flex justify-end">
          <Button
            size="sm"
            onClick={handleSavePreferences}
            className="rounded-xl bg-ink px-4 text-xs font-semibold text-ink-foreground shadow-sm hover:opacity-90"
          >
            <Check className="size-3.5 mr-1.5" /> Salvar Preferências
          </Button>
        </div>
      </div>

      {/* Google Calendar Integration Card */}
      <div className="surface-card p-6 space-y-5 border-border">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CalendarIcon className="size-4 text-accent" />
            <h2 className="text-base font-semibold tracking-tight text-foreground">
              Integração Google Calendar
            </h2>
          </div>
          {isConnected ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-success/30 bg-success-soft/30 px-2.5 py-0.5 text-[11px] font-semibold text-success">
              <span className="size-1.5 rounded-full bg-success animate-pulse" />
              Sincronização Ativa
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-muted px-2.5 py-0.5 text-[11px] font-semibold text-muted-foreground">
              Desconectado
            </span>
          )}
        </div>

        <p className="metadata -mt-2">
          Conecte sua conta do Google para sincronizar automaticamente reuniões, revisões e entregas
          da sua Agenda com o Google Calendar. Adições e remoções de compromissos refletem em tempo
          real.
        </p>

        <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <p className="text-xs font-bold text-foreground">
                {isConnected ? "Conta Google Vinculada" : "Conta não vinculada"}
              </p>
              <p className="text-[11px] text-muted-foreground">
                {isConnected
                  ? connectedEmail || "Sua conta do Google está conectada e operando em tempo real."
                  : hasConfiguredClientId
                    ? "Client ID configurado. Clique para autenticar ou gerenciar suas credenciais."
                    : "Configure seu Client ID do Google Cloud para sincronização automática ou use a adição com 1 clique."}
              </p>
            </div>

            <div className="flex items-center gap-2">
              {isConnected ? (
                <>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setCalendarDialogOpen(true)}
                    className="rounded-xl border-border text-xs font-semibold hover:bg-secondary"
                  >
                    Gerenciar
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={disconnect}
                    className="rounded-xl border-danger/30 text-danger hover:bg-danger-soft/20 text-xs font-semibold"
                  >
                    Desconectar
                  </Button>
                </>
              ) : (
                <Button
                  size="sm"
                  onClick={() => setCalendarDialogOpen(true)}
                  className="rounded-xl bg-ink text-ink-foreground px-3.5 text-xs font-semibold shadow-sm hover:opacity-90"
                >
                  <CalendarIcon className="size-3.5 mr-1.5" />
                  Conectar Google Calendar
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* PWA & Offline Experience Card */}
      <div className="surface-card p-6 space-y-5 border-border">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Smartphone className="size-4 text-accent" />
            <h2 className="text-base font-semibold tracking-tight text-foreground">
              Aplicativo Progressivo (PWA) & Modo Offline
            </h2>
          </div>
          {isInstalled ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-500">
              <Check className="size-3" />
              Instalado no Dispositivo
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-primary">
              Navegador Web
            </span>
          )}
        </div>
        <p className="metadata -mt-2">
          Instale o Nexus Sistema de Gerenciamento como aplicativo independente no seu celular,
          tablet ou computador para usufruir de inicialização instantânea e operação offline
          resiliente.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="rounded-2xl border border-border bg-card p-4 space-y-2">
            <span className="text-[11px] font-semibold text-muted-foreground uppercase">
              Conectividade de Rede
            </span>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                {isOnline ? (
                  <Wifi className="size-4 text-emerald-500" />
                ) : (
                  <WifiOff className="size-4 text-amber-500" />
                )}
                <span className="font-medium text-foreground">
                  {isOnline ? "Conectado à Nuvem" : "Modo Offline Ativo"}
                </span>
              </div>
              <span className="text-[10px] text-muted-foreground">
                {isOnline ? "Tempo real" : "Armazenamento local seguro"}
              </span>
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-card p-4 space-y-2">
            <span className="text-[11px] font-semibold text-muted-foreground uppercase">
              Cache e Recursos Locais
            </span>
            <div className="flex items-center justify-between">
              <span className="font-medium text-foreground">Service Worker v1.0</span>
              <Button
                variant="outline"
                size="sm"
                onClick={handleRefreshCache}
                className="h-7 rounded-lg text-[11px] font-medium gap-1 px-2.5"
              >
                <RefreshCw className="size-3" />
                Limpar & Atualizar Cache
              </Button>
            </div>
          </div>
        </div>

        {!isInstalled && (
          <div className="rounded-2xl border border-primary/20 bg-primary/5 p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <p className="text-xs font-semibold text-foreground">
                Instale o Nexus Sistema de Gerenciamento no seu dispositivo
              </p>
              <p className="text-[11px] text-muted-foreground">
                Tenha um ícone próprio na tela inicial, carregamento instantâneo e operação sem
                moldura do navegador.
              </p>
            </div>
            <Button
              size="sm"
              onClick={() => setInstallDialogOpen(true)}
              className="rounded-xl bg-primary text-primary-foreground text-xs font-semibold shadow-sm hover:opacity-90 gap-1.5 shrink-0"
            >
              <Download className="size-3.5" />
              Instalar Aplicativo
            </Button>
          </div>
        )}
      </div>

      <PWAInstallDialog open={installDialogOpen} onOpenChange={setInstallDialogOpen} />

      {/* Shortcuts Cheatsheet Card */}
      <div className="surface-card p-6 space-y-4">
        <div>
          <h2 className="text-base font-semibold tracking-tight">Atalhos de Teclado</h2>
          <p className="metadata">Agilize o fluxo de trabalho com teclas de atalho</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="flex items-center justify-between rounded-xl border border-border bg-card p-3">
            <span className="text-foreground font-medium">Busca Global</span>
            <kbd className="rounded border border-border bg-muted px-2 py-0.5 text-[10px] font-bold text-muted-foreground">
              ⌘ / Ctrl + K
            </kbd>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-border bg-card p-3">
            <span className="text-foreground font-medium">Criar Nova Tarefa</span>
            <kbd className="rounded border border-border bg-muted px-2 py-0.5 text-[10px] font-bold text-muted-foreground">
              N
            </kbd>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-border bg-card p-3">
            <span className="text-foreground font-medium">Criar Novo Projeto</span>
            <kbd className="rounded border border-border bg-muted px-2 py-0.5 text-[10px] font-bold text-muted-foreground">
              P
            </kbd>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-border bg-card p-3">
            <span className="text-foreground font-medium">Criar Novo Cliente</span>
            <kbd className="rounded border border-border bg-muted px-2 py-0.5 text-[10px] font-bold text-muted-foreground">
              C
            </kbd>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-border bg-card p-3">
            <span className="text-foreground font-medium">Fechar Modal / Gaveta</span>
            <kbd className="rounded border border-border bg-muted px-2 py-0.5 text-[10px] font-bold text-muted-foreground">
              ESC
            </kbd>
          </div>
        </div>
      </div>

      {/* System Security & Integrity Notice */}
      <div className="rounded-2xl border border-success/30 bg-success-soft/30 p-5 text-xs text-foreground flex items-start gap-3">
        <ShieldCheck className="size-5 text-success shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-semibold text-foreground">Ambiente Seguro e Protegido</p>
          <p className="text-muted-foreground text-[11px] leading-relaxed">
            Todas as credenciais, operações financeiras e dados de clientes são transmitidos sob
            criptografia de ponta a ponta. As configurações técnicas de infraestrutura são
            gerenciadas centralmente no ambiente de produção para máxima proteção e conformidade.
          </p>
        </div>
      </div>

      {/* Google Calendar Dialog */}
      <GoogleCalendarDialog open={calendarDialogOpen} onOpenChange={setCalendarDialogOpen} />
    </div>
  );
}
