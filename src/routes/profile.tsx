import { createFileRoute } from "@tanstack/react-router";
import { Mail, MapPin, Briefcase, LogOut, ShieldCheck, Key } from "lucide-react";
import { useStore, useMetrics } from "@/lib/store";
import { useAuth } from "@/lib/auth-context";
import { brl } from "@/lib/format";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/profile")({
  component: ProfilePage,
});

function ProfilePage() {
  const { data } = useStore();
  const { revenue, activeProjects } = useMetrics();
  const { user, userDisplayName, userEmail, userInitials, signOut } = useAuth();

  const completedTasks = data.tasks.filter((t) => t.status === "done").length;

  return (
    <div className="max-w-4xl space-y-6 pb-12 animate-in fade-in-50 duration-300">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Conta • Perfil Profissional
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Perfil do Usuário
          </h1>
          <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
            Credenciais do usuário autenticado no sistema e métricas de desempenho.
          </p>
        </div>

        <Button
          variant="outline"
          onClick={() => void signOut()}
          className="rounded-xl text-xs font-semibold text-danger border-danger/30 hover:bg-danger-soft hover:text-danger"
        >
          <LogOut className="size-3.5 mr-1.5" /> Sair da Conta (Logout)
        </Button>
      </div>

      {/* Profile Card */}
      <div className="surface-card p-6 md:p-8">
        <div className="flex flex-col sm:flex-row sm:items-center gap-6">
          <div className="flex size-20 items-center justify-center rounded-3xl bg-ink text-2xl font-extrabold text-ink-foreground shadow-sm">
            {userInitials}
          </div>

          <div className="space-y-1 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-bold tracking-tight text-foreground">
                {userDisplayName}
              </h2>
              <span className="rounded-full bg-success-soft px-2.5 py-0.5 text-[10px] font-bold text-success flex items-center gap-1">
                <ShieldCheck className="size-3" /> Autenticado
              </span>
            </div>
            <p className="text-xs font-semibold text-accent">
              Engenheiro de Software Independente & Gestor do Sistema
            </p>
            <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground pt-1">
              <span className="flex items-center gap-1.5">
                <Mail className="size-3.5" /> {userEmail || "Sem e-mail informado"}
              </span>
              <span className="flex items-center gap-1.5">
                <MapPin className="size-3.5" /> Salvador, Bahia, Brasil
              </span>
              <span className="flex items-center gap-1.5">
                <Briefcase className="size-3.5" /> Desenvolvimento Full Stack & Arquitetura
              </span>
            </div>
          </div>
        </div>

        {/* Security & Account Details */}
        {user && (
          <div className="mt-6 rounded-2xl bg-surface-muted p-4 text-xs space-y-2 border border-border">
            <div className="flex items-center gap-2 text-foreground font-semibold">
              <Key className="size-3.5 text-accent" />
              <span>Dados de Segurança da Sessão (Supabase Auth)</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-muted-foreground">
              <div>
                <span className="font-medium text-foreground">ID do Usuário (UUID):</span>{" "}
                <span className="font-mono text-[10px]">
                  {user.id.length > 12
                    ? `${user.id.slice(0, 8)}••••••••${user.id.slice(-4)}`
                    : user.id}
                </span>
              </div>
              <div>
                <span className="font-medium text-foreground">Provedor de Login:</span>{" "}
                <span>{user.app_metadata?.provider || "email"}</span>
              </div>
              <div>
                <span className="font-medium text-foreground">Criado em:</span>{" "}
                <span>
                  {user.created_at ? new Date(user.created_at).toLocaleDateString("pt-BR") : "N/D"}
                </span>
              </div>
              <div>
                <span className="font-medium text-foreground">Status do E-mail:</span>{" "}
                <span>{user.email_confirmed_at ? "Confirmado" : "Pendente/Direto"}</span>
              </div>
            </div>
          </div>
        )}

        {/* Operating Stats */}
        <div className="mt-8 grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-border pt-6">
          <div>
            <p className="metadata">Faturamento Histórico Total</p>
            <p className="numeric text-2xl font-bold text-foreground mt-1">{brl(revenue)}</p>
            <p className="text-[10px] text-muted-foreground mt-0.5">
              Em todos os contratos com clientes
            </p>
          </div>

          <div>
            <p className="metadata">Entregas em Andamento</p>
            <p className="numeric text-2xl font-bold text-foreground mt-1">
              {activeProjects.length}
            </p>
            <p className="text-[10px] text-accent mt-0.5">Em execução no momento</p>
          </div>

          <div>
            <p className="metadata">Tarefas Concluídas</p>
            <p className="numeric text-2xl font-bold text-success mt-1">{completedTasks}</p>
            <p className="text-[10px] text-muted-foreground mt-0.5">
              Funcionalidades entregues e marcos atingidos
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
