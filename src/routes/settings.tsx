import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  Calendar as CalendarIcon,
  Download,
  LogOut,
  Mail,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Wifi,
  WifiOff,
} from "lucide-react";
import { toast } from "sonner";
import { GoogleCalendarDialog } from "@/components/google-calendar-dialog";
import { PWAInstallDialog } from "@/components/pwa-install-dialog";
import { Button } from "@/components/ui/button";
import { usePWA } from "@/lib/pwa-context";
import { useAuth } from "@/lib/auth-context";
import { useMetrics, useStore } from "@/lib/store";
import { brl } from "@/lib/format";
import { useGoogleCalendar } from "@/lib/google-calendar-context";

export const Route = createFileRoute("/settings")({
  component: SettingsPage,
});

function SettingsPage() {
  const { data } = useStore();
  const { revenue, activeProjects } = useMetrics();
  const { userDisplayName, userEmail, userInitials, userAvatarUrl, signOut } = useAuth();
  const { isInstalled, isOnline } = usePWA();
  const { isConnected, connectedEmail, disconnect, hasConfiguredClientId } = useGoogleCalendar();
  const [installDialogOpen, setInstallDialogOpen] = useState(false);
  const [calendarDialogOpen, setCalendarDialogOpen] = useState(false);

  const handleRefreshCache = async () => {
    if (!("caches" in window)) {
      window.location.reload();
      return;
    }
    try {
      const keys = await caches.keys();
      await Promise.all(keys.map((key) => caches.delete(key)));
      toast.success("Cache atualizado. Recarregando…");
      window.setTimeout(() => window.location.reload(), 800);
    } catch {
      toast.error("Não foi possível atualizar o cache agora.");
    }
  };

  return (
    <div className="max-w-4xl space-y-6 pb-12 animate-in fade-in-50 duration-300">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-wider text-accent">Conta</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Configurações
        </h1>
        <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
          Gerencie sua conta e as integrações do sistema.
        </p>
      </div>

      <section className="surface-card overflow-hidden p-5 sm:p-7">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-4">
            <div className="relative flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-ink text-lg font-extrabold text-ink-foreground ring-1 ring-border sm:size-20 sm:rounded-3xl">
              <span className="absolute inset-0 flex items-center justify-center">
                {userInitials}
              </span>
              <img
                src={userAvatarUrl}
                alt=""
                className="relative z-10 size-full object-cover"
                onError={(event) => {
                  event.currentTarget.style.display = "none";
                }}
              />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="truncate text-xl font-bold tracking-tight text-foreground">
                  {userDisplayName}
                </h2>
                <span className="inline-flex items-center gap-1 rounded-full bg-success-soft px-2 py-1 text-[10px] font-bold text-success">
                  <ShieldCheck className="size-3" /> Ativa
                </span>
              </div>
              <p className="mt-1 flex items-center gap-1.5 truncate text-xs text-muted-foreground">
                <Mail className="size-3.5 shrink-0" /> {userEmail || "Sem e-mail informado"}
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={() => void signOut()}
            className="w-full rounded-xl border-danger/30 text-xs font-semibold text-danger hover:bg-danger-soft sm:w-auto"
          >
            <LogOut className="mr-1.5 size-3.5" /> Sair da conta
          </Button>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-3 border-t border-border pt-5 sm:grid-cols-3">
          <div className="rounded-xl bg-surface-muted/50 p-3">
            <p className="text-[10px] font-semibold text-muted-foreground">Clientes</p>
            <p className="numeric mt-1 text-xl font-black text-foreground">{data.clients.length}</p>
          </div>
          <div className="rounded-xl bg-surface-muted/50 p-3">
            <p className="text-[10px] font-semibold text-muted-foreground">Projetos ativos</p>
            <p className="numeric mt-1 text-xl font-black text-foreground">
              {activeProjects.length}
            </p>
          </div>
          <div className="rounded-xl bg-surface-muted/50 p-3">
            <p className="text-[10px] font-semibold text-muted-foreground">Recebido</p>
            <p className="numeric mt-1 text-xl font-black text-accent">{brl(revenue)}</p>
          </div>
        </div>
      </section>

      <section className="surface-card space-y-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CalendarIcon className="size-4 text-accent" />
            <div>
              <h2 className="text-base font-semibold tracking-tight text-foreground">
                Google Calendar
              </h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Conecte sua agenda para acompanhar compromissos do Nexus.
              </p>
            </div>
          </div>
          <span
            className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${
              isConnected
                ? "bg-success-soft text-success"
                : "bg-surface-muted text-muted-foreground"
            }`}
          >
            {isConnected ? "Conectado" : "Desconectado"}
          </span>
        </div>
        <div className="flex flex-col gap-3 rounded-xl border border-border bg-surface-muted/30 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-foreground">
              {isConnected ? "Agenda vinculada" : "Nenhuma agenda vinculada"}
            </p>
            <p className="mt-1 truncate text-[11px] text-muted-foreground">
              {isConnected
                ? connectedEmail || "Sua conta do Google está conectada."
                : hasConfiguredClientId
                  ? "Pronta para conectar."
                  : "Configure sua conta para começar."}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {isConnected ? (
              <Button
                type="button"
                variant="outline"
                onClick={disconnect}
                className="rounded-xl border-danger/30 text-xs text-danger hover:bg-danger-soft"
              >
                Desconectar
              </Button>
            ) : null}
            <Button
              type="button"
              onClick={() => setCalendarDialogOpen(true)}
              className="rounded-xl bg-ink text-xs text-ink-foreground hover:opacity-90"
            >
              <CalendarIcon className="mr-1.5 size-3.5" />
              {isConnected ? "Gerenciar" : "Conectar agenda"}
            </Button>
          </div>
        </div>
      </section>

      <section className="surface-card space-y-4 p-5 sm:p-6">
        <div className="flex items-center gap-2">
          <Smartphone className="size-4 text-accent" />
          <div>
            <h2 className="text-base font-semibold tracking-tight text-foreground">Aplicativo</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Use o Nexus com praticidade no celular e no computador.
            </p>
          </div>
        </div>
        <div className="flex flex-col gap-3 rounded-xl border border-border bg-surface-muted/30 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 text-xs text-foreground">
            {isOnline ? (
              <Wifi className="size-4 text-success" />
            ) : (
              <WifiOff className="size-4 text-warning" />
            )}
            <span>{isOnline ? "Online" : "Modo offline"}</span>
            <span className="text-muted-foreground">·</span>
            <span className="text-muted-foreground">{isInstalled ? "Instalado" : "Navegador"}</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {!isInstalled ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => setInstallDialogOpen(true)}
                className="rounded-xl text-xs"
              >
                <Download className="mr-1.5 size-3.5" /> Instalar aplicativo
              </Button>
            ) : null}
            <Button
              type="button"
              variant="outline"
              onClick={() => void handleRefreshCache()}
              className="rounded-xl text-xs"
            >
              <RefreshCw className="mr-1.5 size-3.5" /> Atualizar
            </Button>
          </div>
        </div>
      </section>

      <PWAInstallDialog open={installDialogOpen} onOpenChange={setInstallDialogOpen} />
      <GoogleCalendarDialog open={calendarDialogOpen} onOpenChange={setCalendarDialogOpen} />
    </div>
  );
}
