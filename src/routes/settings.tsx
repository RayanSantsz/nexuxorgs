import { createFileRoute } from "@tanstack/react-router";
import { Moon, ShieldCheck, RefreshCw, Command, Key } from "lucide-react";
import { useStore } from "@/lib/store";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/settings")({
  component: SettingsPage,
});

function SettingsPage() {
  const { data, loadDemoData, clearAllData } = useStore();

  const handleLoadDemo = () => {
    if (
      confirm(
        "Deseja carregar os dados de demonstração (projetos, portfólio, tarefas, finanças e clientes)?",
      )
    ) {
      loadDemoData();
    }
  };

  const handleClearAll = () => {
    if (
      confirm(
        "ATENÇÃO: Tem certeza de que deseja apagar TODOS os dados do sistema? Esta ação limpará o banco local por completo.",
      )
    ) {
      clearAllData();
    }
  };

  const totalItems =
    data.projects.length +
    data.tasks.length +
    data.clients.length +
    data.transactions.length +
    data.showcase.length;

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
          Gerenciamento de dados, banco local, auditoria de segurança, tema e atalhos.
        </p>
      </div>

      {/* Database & Data Management Card */}
      <div className="surface-card p-6 space-y-5 border-border">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold tracking-tight">
                Banco de Dados & Persistência Local
              </h2>
              <span className="rounded-full bg-success-soft px-2 py-0.5 text-[10px] font-bold text-success">
                Offline-First Ativo
              </span>
            </div>
            <p className="metadata mt-0.5">
              Seus dados são salvos com segurança no armazenamento local do seu navegador
              (localStorage).
            </p>
          </div>

          <div className="text-right">
            <span className="text-[11px] font-semibold text-muted-foreground block">
              Registros no banco local:
            </span>
            <span className="numeric text-sm font-bold text-foreground">
              {totalItems} itens cadastrados
            </span>
          </div>
        </div>

        {/* Data summary pills */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center text-xs">
          <div className="rounded-xl bg-surface-muted p-2.5">
            <span className="text-[10px] text-muted-foreground block uppercase font-medium">
              Projetos
            </span>
            <span className="font-bold text-foreground numeric">{data.projects.length}</span>
          </div>
          <div className="rounded-xl bg-surface-muted p-2.5">
            <span className="text-[10px] text-muted-foreground block uppercase font-medium">
              Tarefas
            </span>
            <span className="font-bold text-foreground numeric">{data.tasks.length}</span>
          </div>
          <div className="rounded-xl bg-surface-muted p-2.5">
            <span className="text-[10px] text-muted-foreground block uppercase font-medium">
              Clientes
            </span>
            <span className="font-bold text-foreground numeric">{data.clients.length}</span>
          </div>
          <div className="rounded-xl bg-surface-muted p-2.5">
            <span className="text-[10px] text-muted-foreground block uppercase font-medium">
              Transações
            </span>
            <span className="font-bold text-foreground numeric">{data.transactions.length}</span>
          </div>
          <div className="rounded-xl bg-surface-muted p-2.5 col-span-2 sm:col-span-1">
            <span className="text-[10px] text-muted-foreground block uppercase font-medium">
              Portfólio
            </span>
            <span className="font-bold text-accent numeric">{data.showcase.length}</span>
          </div>
        </div>

        {/* Control Buttons */}
        <div className="border-t border-border pt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 flex-wrap">
            <Button
              onClick={handleLoadDemo}
              className="rounded-xl bg-ink px-4 text-xs font-semibold text-ink-foreground shadow-sm hover:opacity-90"
            >
              <RefreshCw className="size-3.5 mr-1.5" /> Carregar Dados Fake (Demonstração)
            </Button>

            <Button
              variant="outline"
              onClick={handleClearAll}
              className="rounded-xl text-xs font-semibold text-danger border-danger/40 hover:bg-danger-soft hover:text-danger"
            >
              <ShieldCheck className="size-3.5 mr-1.5" /> Apagar Todos os Dados (Zerar)
            </Button>
          </div>

          <p className="text-[11px] text-muted-foreground">
            Zere para começar do zero ou popule para demonstração comercial.
          </p>
        </div>
      </div>

      {/* Theme Preference Card */}
      <div className="surface-card p-6 space-y-4">
        <div>
          <h2 className="text-base font-semibold tracking-tight">Tema de Aparência</h2>
          <p className="metadata">Modo de exibição do sistema</p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2.5 rounded-2xl border border-accent bg-accent-soft px-4 py-3 text-xs font-semibold text-accent ring-1 ring-accent">
            <Moon className="size-4" /> Tema Escuro (Padrão Exclusivo)
          </div>
        </div>

        <p className="text-[11px] text-muted-foreground">
          O Nexus Business OS opera exclusivamente no modo escuro editorial, proporcionando maior
          conforto visual, elegância e foco contínuo.
        </p>
      </div>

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
    </div>
  );
}
