import { useState, useMemo } from "react";
import { Link } from "@tanstack/react-router";
import {
  CalendarPlus,
  CheckCircle2,
  Clock,
  FolderPlus,
  Globe,
  Menu,
  Moon,
  Plus,
  Receipt,
  Search,
  Sun,
  UserPlus,
  AlertTriangle,
  X,
  LogOut,
  User as UserIcon,
  Settings as SettingsIcon,
  Download,
  WifiOff,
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
    setSearchOpen,
    openCreate,
    setMobileNavOpen,
    period,
    setPeriod,
    openTask,
    effectiveTheme,
    toggleTheme,
  } = useUI();
  const { userDisplayName, userEmail, userInitials, userAvatarUrl, signOut } = useAuth();
  const { data, toggleTaskDone } = useStore();
  const { canInstall, isInstalled, isOnline } = usePWA();
  const [installDialogOpen, setInstallDialogOpen] = useState(false);

  // Detect OS for shortcut hint
  const isMac = useMemo(() => {
    if (typeof window === "undefined") return false;
    return navigator.platform?.toUpperCase().indexOf("MAC") >= 0;
  }, []);

  return (
    <header className="sticky top-0 z-30 flex h-16 w-full items-center justify-between border-b border-border bg-background/80 px-4 backdrop-blur-md transition-colors sm:px-6">
      {/* Left: Mobile menu toggle & Quick contextual title */}
      <div className="flex items-center gap-3">
        <button
          onClick={() => setMobileNavOpen(true)}
          className="flex size-9 items-center justify-center rounded-xl border border-border bg-card text-foreground transition-colors hover:bg-secondary md:hidden"
          aria-label="Abrir menu"
        >
          <Menu className="size-4" />
        </button>

        <div className="hidden sm:block">
          <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
            Espaço de Trabalho
          </p>
          <p className="text-sm font-semibold tracking-tight text-foreground">
            Nexus Sistema de Gerenciamento
          </p>
        </div>
      </div>

      {/* Center: Global Search Trigger Pill */}
      <div className="flex max-w-md flex-1 justify-center px-2 sm:px-3">
        <button
          type="button"
          onClick={() => setSearchOpen(true)}
          aria-label="Abrir busca global (Ctrl+K ou Cmd+K)"
          className="group flex h-9 w-full max-w-sm items-center justify-between rounded-full border border-border bg-card px-2.5 sm:px-3.5 text-xs text-muted-foreground transition-all duration-200 hover:border-border-strong hover:bg-surface-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="flex items-center gap-2 truncate">
            <Search className="size-3.5 shrink-0 text-muted-foreground group-hover:text-foreground transition-colors" />
            <span className="hidden xs:inline truncate">Buscar projetos, tarefas, clientes…</span>
            <span className="xs:hidden truncate">Buscar…</span>
          </span>
          <kbd className="pointer-events-none hidden select-none items-center gap-0.5 rounded border border-border bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground sm:inline-flex">
            <span>{isMac ? "⌘" : "Ctrl"}</span>K
          </kbd>
        </button>
      </div>

      {/* Right: Actions (Period, + New, Notifications, Theme, User) */}
      <div className="flex items-center gap-2">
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
            title="Operando em modo offline. As alterações locais continuam seguras."
            className="flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold text-amber-500 animate-pulse"
          >
            <WifiOff className="size-3" />
            <span className="hidden sm:inline">Offline</span>
          </div>
        )}

        {/* PWA Install Button */}
        {!isInstalled && (
          <button
            type="button"
            onClick={() => setInstallDialogOpen(true)}
            title="Instalar Nexus Sistema de Gerenciamento como Aplicativo"
            aria-label="Instalar Nexus Sistema de Gerenciamento como Aplicativo"
            className="flex h-8 items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-2.5 text-xs font-semibold text-primary transition-all duration-200 hover:bg-primary/20 hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Download className="size-3.5" />
            <span className="hidden sm:inline">Instalar App</span>
          </button>
        )}

        {/* Theme Mode Toggle */}
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={`Alternar para tema ${effectiveTheme === "dark" ? "claro" : "escuro"}`}
          title={`Alternar tema (atual: ${effectiveTheme === "dark" ? "escuro" : "claro"})`}
          className="relative flex size-8 items-center justify-center rounded-full border border-border bg-card text-foreground transition-all duration-200 hover:bg-secondary hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {effectiveTheme === "dark" ? (
            <Sun className="size-3.5 text-warning transition-transform duration-200 hover:rotate-45" />
          ) : (
            <Moon className="size-3.5 text-accent transition-transform duration-200 hover:-rotate-12" />
          )}
        </button>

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
                to="/profile"
                className="cursor-pointer gap-2 rounded-xl py-2 text-xs font-medium"
              >
                <UserIcon className="size-3.5 text-muted-foreground" />
                <span>Meu Perfil</span>
              </Link>
            </DropdownMenuItem>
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
              <Download className="size-3.5 text-primary" />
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
