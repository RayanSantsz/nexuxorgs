import { useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  CalendarPlus,
  CheckCircle2,
  Clock,
  FolderPlus,
  Globe,
  Menu,
  Plus,
  Receipt,
  UserPlus,
  AlertTriangle,
  X,
  LogOut,
  Settings as SettingsIcon,
  Smartphone,
  WifiOff,
  CloudUpload,
  Loader2,
  RefreshCw,
  Eye,
  EyeOff,
} from "lucide-react";
import { useUI } from "./ui-context";
import { useAuth } from "@/lib/auth-context";
import { usePWA } from "@/lib/pwa-context";
import { PWAInstallDialog } from "@/components/pwa-install-dialog";
import { useStore, useMetrics } from "@/lib/store";
import { timeAgo, brl } from "@/lib/format";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";

const PERIODS = ["Hoje", "7 dias", "Este mês", "Este ano"];

export function TopBar() {
  const {
    openCreate,
    setMobileNavOpen,
    period,
    setPeriod,
    hideFinancialValues,
    toggleFinancialValues,
  } = useUI();
  const { userDisplayName, userEmail, userInitials, userAvatarUrl, signOut } = useAuth();
  const { data, toggleTaskDone, syncStatus, syncMessage, retrySync } = useStore();
  const { canInstall, isInstalled, isOnline } = usePWA();
  const [installDialogOpen, setInstallDialogOpen] = useState(false);

  return (
    <header className="sticky top-0 z-30 flex h-16 w-full items-center justify-center border-b border-border bg-background/80 px-4 backdrop-blur-md transition-colors sm:px-6">
      {/* Mobile menu remains anchored to the edge while the workspace actions stay centered. */}
      <div className="absolute left-4 flex items-center gap-3 sm:left-6">
        <button
          onClick={() => setMobileNavOpen(true)}
          className="flex size-9 items-center justify-center rounded-xl border border-border bg-card text-foreground transition-colors hover:bg-secondary md:hidden"
          aria-label="Abrir menu"
        >
          <Menu className="size-4" />
        </button>
      </div>

      {/* Center: actions formerly placed on the right side of the top bar. */}
      <div className="flex max-w-full items-center justify-center gap-2">
        {/* Period Selector */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="hidden sm:inline-flex h-8 items-center gap-1.5 rounded-full border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:bg-secondary">
              <span>{period}</span>
              <span className="text-[10px] opacity-60">▼</span>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-36 rounded-xl">
            <DropdownMenuLabel className="text-[11px] text-muted-foreground">
              Filtrar Período
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            {PERIODS.map((p) => (
              <DropdownMenuItem
                key={p}
                onClick={() => setPeriod(p)}
                className="cursor-pointer text-xs font-medium"
              >
                {p} {p === period && "✓"}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        <button
          type="button"
          onClick={toggleFinancialValues}
          title={hideFinancialValues ? "Mostrar valores" : "Ocultar valores"}
          aria-label={hideFinancialValues ? "Mostrar valores" : "Ocultar valores"}
          aria-pressed={hideFinancialValues}
          className="flex h-8 items-center gap-1.5 rounded-full border border-border bg-card px-2.5 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {hideFinancialValues ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}
          <span className="hidden lg:inline text-[11px] font-semibold">
            {hideFinancialValues ? "Mostrar valores" : "Ocultar valores"}
          </span>
        </button>

        {/* Quick "+ New" Dropdown */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              size="sm"
              className="h-8 gap-1.5 rounded-full bg-ink px-3 text-xs font-semibold text-ink-foreground shadow-sm hover:opacity-90 active:scale-95 transition-all"
            >
              <Plus className="size-3.5 stroke-[2.5]" />
              <span className="hidden xs:inline">Novo</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48 rounded-xl p-1 shadow-lift">
            <DropdownMenuLabel className="text-[11px] font-semibold text-muted-foreground">
              Criar Novo
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => openCreate("project")}
              className="cursor-pointer gap-2 rounded-lg py-2 text-xs font-medium"
            >
              <FolderPlus className="size-4 text-accent" />
              <span className="flex-1">Novo Projeto</span>
              <kbd className="rounded border border-border bg-muted px-1 text-[10px] text-muted-foreground">
                P
              </kbd>
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => openCreate("task")}
              className="cursor-pointer gap-2 rounded-lg py-2 text-xs font-medium"
            >
              <CheckCircle2 className="size-4 text-success" />
              <span className="flex-1">Nova Tarefa</span>
              <kbd className="rounded border border-border bg-muted px-1 text-[10px] text-muted-foreground">
                N
              </kbd>
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => openCreate("client")}
              className="cursor-pointer gap-2 rounded-lg py-2 text-xs font-medium"
            >
              <UserPlus className="size-4 text-primary" />
              <span className="flex-1">Novo Cliente</span>
              <kbd className="rounded border border-border bg-muted px-1 text-[10px] text-muted-foreground">
                C
              </kbd>
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => openCreate("transaction")}
              className="cursor-pointer gap-2 rounded-lg py-2 text-xs font-medium"
            >
              <Receipt className="size-4 text-warning" />
              <span className="flex-1">Nova Transação</span>
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => openCreate("event")}
              className="cursor-pointer gap-2 rounded-lg py-2 text-xs font-medium"
            >
              <CalendarPlus className="size-4 text-danger" />
              <span className="flex-1">Novo Evento</span>
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => openCreate("showcase")}
              className="cursor-pointer gap-2 rounded-lg py-2 text-xs font-medium"
            >
              <Globe className="size-4 text-purple-500" />
              <span className="flex-1">Projeto do Portfólio</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Offline indicator badge */}
        {!isOnline && (
          <div
            title="Sem internet. Confira o status da sincronização."
            className="flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold text-amber-500 animate-pulse"
          >
            <WifiOff className="size-3" />
            <span className="hidden sm:inline">Offline</span>
          </div>
        )}

        {syncStatus !== "synced" && syncStatus !== "local" ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label={`Sincronização: ${syncStatus === "saving" ? "enviando" : syncStatus === "pending" ? "pendente" : syncStatus === "error" ? "com problema" : "carregando"}`}
                className={`flex h-8 items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                  syncStatus === "error"
                    ? "border-danger/40 bg-danger-soft text-danger"
                    : "border-border bg-card text-muted-foreground"
                }`}
              >
                {syncStatus === "saving" || syncStatus === "loading" ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <CloudUpload className="size-3.5" />
                )}
                <span className="hidden sm:inline">
                  {syncStatus === "saving"
                    ? "Enviando"
                    : syncStatus === "error"
                      ? "Não sincronizado"
                      : "Pendente"}
                </span>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64 rounded-xl p-2">
              <DropdownMenuLabel className="text-xs">Status dos dados</DropdownMenuLabel>
              <p className="px-2 pb-2 text-xs leading-5 text-muted-foreground" aria-live="polite">
                {syncMessage ||
                  (syncStatus === "saving" || syncStatus === "loading"
                    ? "Enviando alterações para sua conta…"
                    : "Alterações salvas neste aparelho. Aguardando sincronização.")}
              </p>
              <DropdownMenuItem onClick={retrySync} className="cursor-pointer gap-2 text-xs">
                <RefreshCw className="size-3.5" /> Tentar sincronizar agora
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}

        {/* PWA Install Button */}
        {!isInstalled && (
          <button
            type="button"
            onClick={() => setInstallDialogOpen(true)}
            title="Instalar Nexus Sistema de Gerenciamento como Aplicativo"
            aria-label="Instalar Nexus Sistema de Gerenciamento como Aplicativo"
            className="flex h-8 items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-2.5 text-xs font-semibold text-primary transition-all duration-200 hover:bg-primary/20 hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Smartphone className="size-3.5" />
            <span className="hidden sm:inline">Instalar App</span>
          </button>
        )}

        {/* Profile & Account Dropdown */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="relative flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-accent-soft text-xs font-bold text-accent transition-all hover:scale-105 hover:ring-2 hover:ring-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ring-1 ring-border"
              title={`${userDisplayName} (${userEmail})`}
              aria-label={`Menu do usuário: ${userDisplayName}`}
            >
              <img
                src={userAvatarUrl}
                alt={userDisplayName}
                className="size-full object-cover"
                onError={(e) => {
                  (e.currentTarget as HTMLElement).style.display = "none";
                }}
              />
              <span className="absolute inset-0 -z-10 flex items-center justify-center">
                {userInitials}
              </span>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56 rounded-2xl p-1.5 shadow-lift">
            <div className="px-2.5 py-2">
              <p className="text-xs font-semibold text-foreground truncate">{userDisplayName}</p>
              <p className="text-[11px] text-muted-foreground truncate">{userEmail}</p>
              <div className="mt-1 flex items-center gap-1.5">
                <span className="size-1.5 rounded-full bg-success inline-block animate-pulse" />
                <span className="text-[10px] text-success font-medium">Sessão Autenticada</span>
              </div>
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link
                to="/settings"
                className="cursor-pointer gap-2 rounded-xl py-2 text-xs font-medium"
              >
                <SettingsIcon className="size-3.5 text-muted-foreground" />
                <span>Configurações</span>
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => setInstallDialogOpen(true)}
              className="cursor-pointer gap-2 rounded-xl py-2 text-xs font-medium"
            >
              <Smartphone className="size-3.5 text-primary" />
              <span>{isInstalled ? "Status do App (PWA)" : "Instalar Aplicativo"}</span>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => void signOut()}
              className="cursor-pointer gap-2 rounded-xl py-2 text-xs font-medium text-danger focus:bg-danger-soft focus:text-danger"
            >
              <LogOut className="size-3.5 text-danger" />
              <span>Sair do Sistema</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <PWAInstallDialog open={installDialogOpen} onOpenChange={setInstallDialogOpen} />
      </div>
    </header>
  );
}
