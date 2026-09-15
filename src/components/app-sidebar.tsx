import { Link, useRouterState } from "@tanstack/react-router";
import {
  CalendarDays,
  FileSignature,
  FolderKanban,
  Globe,
  LayoutDashboard,
  ListChecks,
  Paperclip,
  PanelLeft,
  Search,
  Settings,
  Users,
  Wallet,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useUI } from "./ui-context";

const primary = [
  { label: "Painel", to: "/", icon: LayoutDashboard },
  { label: "Projetos", to: "/projects", icon: FolderKanban },
  { label: "Portfólio", to: "/portfolio", icon: Globe },
  { label: "Tarefas", to: "/tasks", icon: ListChecks },
  { label: "Clientes", to: "/clients", icon: Users },
  { label: "Prospecção", to: "/prospecting", icon: Search },
  { label: "Financeiro", to: "/finance", icon: Wallet },
  { label: "Orçamentos", to: "/documents", icon: FileSignature },
] as const;

const secondary = [
  { label: "Agenda", to: "/agenda", icon: CalendarDays },
  { label: "Arquivos", to: "/files", icon: Paperclip },
] as const;

function NavItem({
  to,
  label,
  icon: Icon,
  expanded,
  active,
  onNavigate,
}: {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  expanded: boolean;
  active: boolean;
  onNavigate?: (() => void) | undefined;
}) {
  return (
    <Link
      to={to}
      onClick={onNavigate}
      title={label}
      className={cn(
        "group relative flex h-10 items-center gap-3 rounded-xl px-3 text-[13px] font-medium transition-colors duration-200",
        active
          ? "bg-ink text-ink-foreground"
          : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
        !expanded && "justify-center px-0",
      )}
    >
      <Icon className="size-[17px] shrink-0" strokeWidth={1.75} />
      {expanded ? <span className="truncate">{label}</span> : null}
    </Link>
  );
}

export function AppSidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { sidebarExpanded, toggleSidebar } = useUI();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const expanded = onNavigate ? true : sidebarExpanded;
  const isActive = (to: string) => (to === "/" ? pathname === "/" : pathname.startsWith(to));

  return (
    <aside
      className={cn(
        "flex h-full flex-col border-r border-sidebar-border bg-sidebar transition-[width] duration-300 ease-out",
        expanded ? "w-[228px]" : "w-[80px]",
      )}
    >
      <div
        className={cn("flex h-[68px] items-center gap-2 px-4", !expanded && "justify-center px-0")}
      >
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-ink text-[13px] font-bold text-ink-foreground">
          N
        </span>
        {expanded ? (
          <div className="min-w-0">
            <p className="truncate text-[14px] font-semibold tracking-tight">Nexus</p>
            <p className="metadata truncate">Sistema de Gerenciamento</p>
          </div>
        ) : null}
      </div>

      <nav className="flex flex-1 flex-col gap-1 px-3">
        {primary.map((i) => (
          <NavItem
            key={i.to}
            {...i}
            expanded={expanded}
            active={isActive(i.to)}
            onNavigate={onNavigate}
          />
        ))}
        <div className="my-3 h-px bg-sidebar-border" />
        {secondary.map((i) => (
          <NavItem
            key={i.to}
            {...i}
            expanded={expanded}
            active={isActive(i.to)}
            onNavigate={onNavigate}
          />
        ))}
      </nav>

      <div className="flex flex-col gap-1 px-3 pb-3">
        <NavItem
          to="/settings"
          label="Configurações"
          icon={Settings}
          expanded={expanded}
          active={isActive("/settings")}
          onNavigate={onNavigate}
        />
        <Link
          to="/profile"
          onClick={onNavigate}
          className={cn(
            "flex h-12 items-center gap-3 rounded-xl px-2 transition-colors hover:bg-sidebar-accent",
            !expanded && "justify-center px-0",
          )}
        >
          <span className="relative inline-flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-accent-soft text-[11px] font-semibold text-accent ring-1 ring-border">
            <img
              src="/avatars/user-avatar.jpg"
              alt="Rayan Santos"
              className="size-full object-cover"
              onError={(e) => {
                (e.currentTarget as HTMLElement).style.display = "none";
              }}
            />
            <span className="absolute inset-0 -z-10 flex items-center justify-center">RS</span>
          </span>
          {expanded ? (
            <span className="min-w-0">
              <span className="block truncate text-[13px] font-medium">Rayan Santos</span>
              <span className="metadata block truncate">Dev independente</span>
            </span>
          ) : null}
        </Link>
        {!onNavigate && (
          <button
            type="button"
            onClick={toggleSidebar}
            aria-label="Recolher menu lateral"
            className={cn(
              "mt-1 flex h-9 items-center gap-3 rounded-xl px-3 text-[12px] text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground",
              !expanded && "justify-center px-0",
            )}
          >
            <PanelLeft className="size-4" strokeWidth={1.75} />
            {expanded ? <span>Recolher</span> : null}
          </button>
        )}
      </div>
    </aside>
  );
}
