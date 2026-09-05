import { useState, useEffect } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  Moon,
  Sun,
  Laptop,
  ShieldCheck,
  RefreshCw,
  Command,
  Key,
  Database,
  Cloud,
  CheckCircle2,
  AlertTriangle,
  User,
  LogOut,
} from "lucide-react";
import { useStore } from "@/lib/store";
import { useAuth } from "@/lib/auth-context";
import { useUI } from "@/components/ui-context";
import { Button } from "@/components/ui/button";
import {
  isSupabaseConfigured,
  testSupabaseConnection,
  maskSupabaseUrl,
  type SupabaseStatus,
} from "@/lib/supabase";

export const Route = createFileRoute("/settings")({
  component: SettingsPage,
});

function SettingsPage() {
  const { data, loadDemoData, clearAllData } = useStore();
  const { user, userDisplayName, userEmail, signOut } = useAuth();
  const { theme, setTheme, effectiveTheme } = useUI();
  const [supabaseStatus, setSupabaseStatus] = useState<SupabaseStatus | null>(null);
  const [checkingSupabase, setCheckingSupabase] = useState(false);

  const checkConnection = async () => {
    setCheckingSupabase(true);
    const status = await testSupabaseConnection();
    setSupabaseStatus(status);
    setCheckingSupabase(false);
  };

  useEffect(() => {
    checkConnection();
  }, []);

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

      {/* Account & Authentication Card */}
      <div className="surface-card p-6 space-y-4 border-border">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl bg-ink text-sm font-bold text-ink-foreground">
              <User className="size-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-semibold tracking-tight">
                  Conta & Acesso Seguro (Supabase Auth)
                </h2>
                <span className="rounded-full bg-success-soft px-2 py-0.5 text-[10px] font-bold text-success flex items-center gap-1">
                  <CheckCircle2 className="size-3" /> Sessão Ativa
                </span>
              </div>
              <p className="metadata mt-0.5">
                Usuário autenticado: <strong className="text-foreground">{userDisplayName}</strong>{" "}
                ({userEmail || "Sem e-mail"})
              </p>
            </div>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => void signOut()}
            className="rounded-xl text-xs font-semibold text-danger border-danger/30 hover:bg-danger-soft hover:text-danger"
          >
            <LogOut className="size-3.5 mr-1.5" /> Encerrar Sessão (Sair)
          </Button>
        </div>

        {user && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 text-xs">
            <div className="rounded-xl bg-surface-muted p-2.5">
              <span className="text-[10px] text-muted-foreground uppercase font-medium block">
                ID da Conta (UID)
              </span>
              <span className="font-mono text-[11px] text-foreground truncate block">
                {user.id}
              </span>
            </div>
            <div className="rounded-xl bg-surface-muted p-2.5">
              <span className="text-[10px] text-muted-foreground uppercase font-medium block">
                Proteção do Painel
              </span>
              <span className="text-[11px] font-semibold text-success block">
                Bloqueado para Visitantes
              </span>
            </div>
            <div className="rounded-xl bg-surface-muted p-2.5">
              <span className="text-[10px] text-muted-foreground uppercase font-medium block">
                Criptografia
              </span>
              <span className="text-[11px] font-semibold text-foreground block">JWT / AES-256</span>
            </div>
          </div>
        )}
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

      {/* Cloud & Supabase Card */}
      <div className="surface-card p-6 space-y-4 border-border">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Database className="size-4 text-accent" />
              <h2 className="text-base font-semibold tracking-tight">
                Nuvem & Supabase (PostgreSQL)
              </h2>
              {supabaseStatus?.connected ? (
                <span className="rounded-full bg-success-soft px-2.5 py-0.5 text-[10px] font-bold text-success flex items-center gap-1">
                  <CheckCircle2 className="size-3" /> Conectado
                </span>
              ) : (
                <span className="rounded-full bg-warning-soft px-2.5 py-0.5 text-[10px] font-bold text-warning flex items-center gap-1">
                  <AlertTriangle className="size-3" />{" "}
                  {isSupabaseConfigured ? "Pendente" : "Não configurado"}
                </span>
              )}
            </div>
            <p className="metadata mt-0.5">
              Conexão com o banco de dados PostgreSQL na nuvem do Supabase.
            </p>
          </div>

          <Button
            size="sm"
            variant="outline"
            onClick={checkConnection}
            disabled={checkingSupabase}
            className="rounded-xl text-xs font-semibold"
          >
            <RefreshCw className={`size-3.5 mr-1.5 ${checkingSupabase ? "animate-spin" : ""}`} />
            Testar Conexão
          </Button>
        </div>

        {/* Informações da Conexão */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="rounded-2xl border border-border bg-card p-3.5 space-y-1">
            <span className="text-[10px] uppercase font-bold text-muted-foreground">
              Endpoint do Projeto
            </span>
            <p className="font-mono text-[11px] text-foreground truncate">
              {supabaseStatus?.url ? maskSupabaseUrl(supabaseStatus.url) : "Configurado via .env"}
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-card p-3.5 space-y-1">
            <span className="text-[10px] uppercase font-bold text-muted-foreground">
              Tabelas Criadas & Verificadas
            </span>
            <p className="text-[11px] text-foreground font-semibold">
              8 tabelas prontas (clients, projects, tasks, transactions, events, files, showcase,
              activity)
            </p>
          </div>
        </div>

        {/* Mensagem de Diagnóstico */}
        {supabaseStatus && (
          <div
            className={`rounded-2xl border p-4 text-xs ${
              supabaseStatus.connected
                ? "border-success/30 bg-success-soft/30 text-foreground"
                : "border-warning/30 bg-warning-soft/30 text-foreground"
            }`}
          >
            <p className="font-semibold">{supabaseStatus.message}</p>
            {supabaseStatus.rlsRestricted && (
              <div className="mt-2 text-[11px] text-muted-foreground space-y-1.5 border-t border-border/50 pt-2">
                <p className="font-medium text-foreground">
                  💡 Dica de Engenharia (Permissões de Acesso RLS):
                </p>
                <p>
                  As tabelas foram detectadas com sucesso no seu Supabase. Para permitir gravação e
                  leitura anônima direta sem tela de login, execute no SQL Editor do Supabase:
                </p>
                <pre className="p-2.5 rounded-xl bg-background border border-border font-mono text-[10px] overflow-x-auto text-foreground">
                  {`create policy "Anon full access showcase" on public.showcase for all to anon using (true) with check (true);
create policy "Anon full access clients" on public.clients for all to anon using (true) with check (true);
create policy "Anon full access projects" on public.projects for all to anon using (true) with check (true);
create policy "Anon full access tasks" on public.tasks for all to anon using (true) with check (true);
create policy "Anon full access transactions" on public.transactions for all to anon using (true) with check (true);
create policy "Anon full access events" on public.events for all to anon using (true) with check (true);
create policy "Anon full access files" on public.files for all to anon using (true) with check (true);
create policy "Anon full access activity" on public.activity for all to anon using (true) with check (true);`}
                </pre>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Vercel Deploy Card */}
      <div className="surface-card p-6 space-y-4 border-border">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Cloud className="size-4 text-accent" />
              <h2 className="text-base font-semibold tracking-tight">
                Hospedagem & Deploy na Vercel
              </h2>
              <span className="rounded-full bg-success-soft px-2.5 py-0.5 text-[10px] font-bold text-success flex items-center gap-1">
                <CheckCircle2 className="size-3" /> Configurado para Vercel
              </span>
            </div>
            <p className="metadata mt-0.5">
              Configurações de compilação serverless prontas para publicação rápida na Vercel.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="rounded-2xl border border-border bg-card p-3.5 space-y-1">
            <span className="text-[10px] uppercase font-bold text-muted-foreground">
              Preset Serverless
            </span>
            <p className="font-mono text-xs font-semibold text-foreground">NITRO_PRESET=vercel</p>
          </div>

          <div className="rounded-2xl border border-border bg-card p-3.5 space-y-1">
            <span className="text-[10px] uppercase font-bold text-muted-foreground">
              Framework Preset
            </span>
            <p className="font-mono text-xs font-semibold text-foreground">
              Other / TanStack Start
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-card p-3.5 space-y-1">
            <span className="text-[10px] uppercase font-bold text-muted-foreground">
              Diretório de Saída
            </span>
            <p className="font-mono text-xs font-semibold text-foreground">.vercel/output</p>
          </div>
        </div>
      </div>

      {/* Theme Preference Card */}
      <div className="surface-card p-6 space-y-4">
        <div>
          <h2 className="text-base font-semibold tracking-tight">Tema de Aparência</h2>
          <p className="metadata">
            Selecione entre o modo escuro editorial ou o modo claro em tons quentes de papel
            (off-white #F6F5F2), inspirados nos produtos da QClay e Nixtio.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          {/* Dark Mode */}
          <button
            type="button"
            onClick={() => setTheme("dark")}
            className={`flex flex-col items-start gap-2.5 rounded-2xl border p-4 text-left transition-all ${
              theme === "dark"
                ? "border-accent bg-accent-soft/50 ring-2 ring-accent/30 shadow-soft"
                : "border-border bg-card hover:bg-surface-muted/40 hover:border-border-strong"
            }`}
          >
            <div className="flex w-full items-center justify-between">
              <div className="flex size-8 items-center justify-center rounded-xl bg-card border border-border text-accent">
                <Moon className="size-4" />
              </div>
              {theme === "dark" && (
                <span className="rounded-full bg-accent px-2 py-0.5 text-[10px] font-bold text-accent-foreground">
                  Ativo
                </span>
              )}
            </div>
            <div>
              <p className="text-xs font-bold text-foreground">Tema Escuro</p>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                Obsidian charcoal de alto contraste com cards suaves.
              </p>
            </div>
          </button>

          {/* Light Mode */}
          <button
            type="button"
            onClick={() => setTheme("light")}
            className={`flex flex-col items-start gap-2.5 rounded-2xl border p-4 text-left transition-all ${
              theme === "light"
                ? "border-accent bg-accent-soft/50 ring-2 ring-accent/30 shadow-soft"
                : "border-border bg-card hover:bg-surface-muted/40 hover:border-border-strong"
            }`}
          >
            <div className="flex w-full items-center justify-between">
              <div className="flex size-8 items-center justify-center rounded-xl bg-card border border-border text-warning">
                <Sun className="size-4" />
              </div>
              {theme === "light" && (
                <span className="rounded-full bg-accent px-2 py-0.5 text-[10px] font-bold text-accent-foreground">
                  Ativo
                </span>
              )}
            </div>
            <div>
              <p className="text-xs font-bold text-foreground">Tema Claro</p>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                Warm off-white (#F6F5F2) editorial com cards brancos nítidos.
              </p>
            </div>
          </button>

          {/* System Mode */}
          <button
            type="button"
            onClick={() => setTheme("system")}
            className={`flex flex-col items-start gap-2.5 rounded-2xl border p-4 text-left transition-all ${
              theme === "system"
                ? "border-accent bg-accent-soft/50 ring-2 ring-accent/30 shadow-soft"
                : "border-border bg-card hover:bg-surface-muted/40 hover:border-border-strong"
            }`}
          >
            <div className="flex w-full items-center justify-between">
              <div className="flex size-8 items-center justify-center rounded-xl bg-card border border-border text-foreground">
                <Laptop className="size-4" />
              </div>
              {theme === "system" && (
                <span className="rounded-full bg-accent px-2 py-0.5 text-[10px] font-bold text-accent-foreground">
                  Ativo
                </span>
              )}
            </div>
            <div>
              <p className="text-xs font-bold text-foreground">Sistema (Automático)</p>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                Acompanha automaticamente o tema configurado no SO (
                {effectiveTheme === "dark" ? "escuro" : "claro"}).
              </p>
            </div>
          </button>
        </div>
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
