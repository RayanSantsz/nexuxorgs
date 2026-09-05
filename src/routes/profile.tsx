import { createFileRoute } from "@tanstack/react-router";
import { User, Mail, MapPin, Briefcase, Award, CheckCircle2 } from "lucide-react";
import { useStore, useMetrics } from "@/lib/store";
import { brl } from "@/lib/format";

export const Route = createFileRoute("/profile")({
  component: ProfilePage,
});

function ProfilePage() {
  const { data } = useStore();
  const { revenue, activeProjects } = useMetrics();

  const completedTasks = data.tasks.filter((t) => t.status === "done").length;

  return (
    <div className="max-w-4xl space-y-6 pb-12 animate-in fade-in-50 duration-300">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          Conta • Perfil Profissional
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Perfil
        </h1>
        <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
          Visão geral do desenvolvedor principal e gestor do espaço.
        </p>
      </div>

      {/* Profile Card */}
      <div className="surface-card p-6 md:p-8">
        <div className="flex flex-col sm:flex-row sm:items-center gap-6">
          <div className="flex size-20 items-center justify-center rounded-3xl bg-ink text-2xl font-extrabold text-ink-foreground shadow-sm">
            RS
          </div>

          <div className="space-y-1">
            <h2 className="text-xl font-bold tracking-tight text-foreground">Rayan Santos</h2>
            <p className="text-xs font-semibold text-accent">
              Engenheiro de Software Independente & Consultor Técnico
            </p>
            <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground pt-1">
              <span className="flex items-center gap-1.5">
                <MapPin className="size-3.5" /> Salvador, Bahia, Brasil
              </span>
              <span className="flex items-center gap-1.5">
                <Mail className="size-3.5" /> rayan@nexusos.dev
              </span>
              <span className="flex items-center gap-1.5">
                <Briefcase className="size-3.5" /> Desenvolvimento Full Stack & Arquitetura de
                Sistemas
              </span>
            </div>
          </div>
        </div>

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
