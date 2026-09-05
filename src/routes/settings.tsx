import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ShieldCheck, Command, Globe, Sliders, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export const Route = createFileRoute("/settings")({
  component: SettingsPage,
});

function SettingsPage() {
  const [currency, setCurrency] = useState("BRL");
  const [dateFormat, setDateFormat] = useState("DD/MM/YYYY");
  const [autoSaveToast, setAutoSaveToast] = useState(true);

  const handleSavePreferences = () => {
    toast.success("Preferências salvas com sucesso!");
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

      {/* Interface & Notifications Card */}
      <div className="surface-card p-6 space-y-5 border-border">
        <div className="flex items-center gap-2">
          <Sliders className="size-4 text-accent" />
          <h2 className="text-base font-semibold tracking-tight text-foreground">
            Interface & Experiência
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="rounded-2xl border border-border bg-card p-4 flex items-center justify-between">
            <div className="space-y-0.5">
              <span className="text-xs font-semibold text-foreground">Tema Visual</span>
              <p className="text-[11px] text-muted-foreground">
                Warm Off-White Editorial (#F6F5F2)
              </p>
            </div>
            <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-[10px] font-bold text-accent">
              Padrão Ativo
            </span>
          </div>

          <div className="rounded-2xl border border-border bg-card p-4 flex items-center justify-between">
            <div className="space-y-0.5">
              <span className="text-xs font-semibold text-foreground">Avisos Operacionais</span>
              <p className="text-[11px] text-muted-foreground">
                Exibir confirmações visuais ao salvar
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
    </div>
  );
}
