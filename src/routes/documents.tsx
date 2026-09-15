import { useEffect, useMemo, useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  Calculator,
  Copy,
  FileCheck2,
  FileSignature,
  Plus,
  Printer,
  Save,
  Settings2,
  Trash2,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useStore } from "@/lib/store";
import {
  DEFAULT_CONTRACT_TEMPLATE,
  type BudgetItem,
  type BudgetCategory,
  type BudgetComplexity,
  type BudgetPricingRules,
  type BudgetUnit,
  type BusinessDocument,
  type BusinessDocumentType,
  type ServicePrice,
} from "@/lib/types";
import { brlExact, fullDate } from "@/lib/format";
import {
  BUDGET_CATEGORIES,
  BUDGET_CATEGORY_LABELS,
  BUDGET_COMPLEXITIES,
  BUDGET_COMPLEXITY_LABELS,
  calculateBudget,
  type BudgetCalculation,
} from "@/lib/budget-calculator";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/documents")({
  component: DocumentsPage,
});

type WorkspaceTab = "budget" | "proposal" | "contract";

const DEFAULT_PROPOSAL_BODY =
  "Olá, {cliente}! Preparei esta proposta para {projeto}. O investimento considera o escopo descrito abaixo e pode ser ajustado conforme suas prioridades.";

const BUDGET_UNITS: Array<{
  value: BudgetUnit;
  label: string;
  shortLabel: string;
  priceLabel: string;
}> = [
  { value: "unit", label: "Unidade", shortLabel: "un.", priceLabel: "unidade" },
  { value: "hour", label: "Hora", shortLabel: "h", priceLabel: "hora" },
  { value: "day", label: "Dia", shortLabel: "dia", priceLabel: "dia" },
  { value: "week", label: "Semana", shortLabel: "sem.", priceLabel: "semana" },
  { value: "month", label: "Mês", shortLabel: "mês", priceLabel: "mês" },
];

function budgetUnit(unit?: BudgetUnit) {
  return BUDGET_UNITS.find((option) => option.value === (unit || "unit")) || BUDGET_UNITS[0];
}

interface DocumentDraft {
  clientId: string;
  clientName: string;
  company: string;
  email: string;
  phone: string;
  title: string;
  projectName: string;
  items: BudgetItem[];
  discount: number;
  validUntil: string;
  paymentTerms: string;
  body: string;
}

const draftId = () => Math.random().toString(36).slice(2, 10);

function dateAfter(days: number) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

function blankItem(): BudgetItem {
  return { id: draftId(), description: "", quantity: 1, unitPrice: 0, unit: "unit" };
}

function blankDraft(body = "", title = "Novo cálculo interno"): DocumentDraft {
  return {
    clientId: "",
    clientName: "",
    company: "",
    email: "",
    phone: "",
    title,
    projectName: "",
    items: [blankItem()],
    discount: 0,
    validUntil: dateAfter(7),
    paymentTerms: "50% no início e 50% na entrega",
    body,
  };
}

function documentTokens(draft: DocumentDraft, total: number) {
  return {
    "{cliente}": draft.clientName || "cliente",
    "{empresa}": draft.company || draft.clientName || "empresa contratante",
    "{projeto}": draft.projectName || "projeto contratado",
    "{valor}": brlExact(total),
    "{validade}": draft.validUntil ? fullDate(draft.validUntil) : "data definida no aceite",
    "{forma_pagamento}": draft.paymentTerms || "a combinar",
  };
}

function applyTokens(text: string, draft: DocumentDraft, total: number) {
  return Object.entries(documentTokens(draft, total)).reduce(
    (value, [token, replacement]) => value.replaceAll(token, replacement),
    text,
  );
}

function SummaryMetric({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <div className="rounded-2xl border border-border bg-surface-muted/40 p-3.5">
      <p className="text-[10px] font-semibold text-muted-foreground">{label}</p>
      <p
        className={cn(
          "numeric mt-1 text-lg font-black",
          accent ? "text-accent" : "text-foreground",
        )}
      >
        {value}
      </p>
    </div>
  );
}

function ClientFields({
  draft,
  clients,
  onChange,
}: {
  draft: DocumentDraft;
  clients: ReturnType<typeof useStore>["data"]["clients"];
  onChange: (patch: Partial<DocumentDraft>) => void;
}) {
  return (
    <section className="space-y-4 rounded-2xl border border-border bg-surface-muted/25 p-4 sm:p-5">
      <div className="flex items-center gap-2">
        <span className="flex size-8 items-center justify-center rounded-xl bg-accent-soft text-accent">
          <UserRound className="size-4" />
        </span>
        <div>
          <h2 className="text-sm font-bold text-foreground">Para quem é?</h2>
          <p className="text-[11px] text-muted-foreground">
            Selecione um cliente ou preencha os dados.
          </p>
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="document-client">Cliente da base</Label>
        <select
          id="document-client"
          value={draft.clientId}
          onChange={(event) => {
            const client = clients.find((item) => item.id === event.target.value);
            onChange(
              client
                ? {
                    clientId: client.id,
                    clientName: client.name,
                    company: client.company,
                    email: client.email,
                    phone: client.phone,
                  }
                : { clientId: "" },
            );
          }}
          className="flex h-10 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-ring"
        >
          <option value="">Cliente avulso</option>
          {clients.map((client) => (
            <option key={client.id} value={client.id}>
              {client.name} {client.company ? `— ${client.company}` : ""}
            </option>
          ))}
        </select>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="document-client-name">Nome</Label>
          <Input
            id="document-client-name"
            value={draft.clientName}
            onChange={(event) => onChange({ clientName: event.target.value })}
            placeholder="Nome do cliente"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="document-company">Empresa</Label>
          <Input
            id="document-company"
            value={draft.company}
            onChange={(event) => onChange({ company: event.target.value })}
            placeholder="Empresa contratante"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="document-email">E-mail</Label>
          <Input
            id="document-email"
            type="email"
            value={draft.email}
            onChange={(event) => onChange({ email: event.target.value })}
            placeholder="cliente@empresa.com"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="document-phone">Telefone</Label>
          <Input
            id="document-phone"
            value={draft.phone}
            onChange={(event) => onChange({ phone: event.target.value })}
            placeholder="(00) 00000-0000"
          />
        </div>
      </div>
    </section>
  );
}

function ItemsEditor({
  items,
  services,
  showUnits,
  budgetPricingRules,
  onChange,
}: {
  items: BudgetItem[];
  services: ServicePrice[];
  showUnits: boolean;
  budgetPricingRules?: BudgetPricingRules;
  onChange: (items: BudgetItem[]) => void;
}) {
  const updateItem = (id: string, patch: Partial<BudgetItem>) =>
    onChange(items.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-foreground">
            {showUnits ? "Tarefas e horas" : "Itens do orçamento"}
          </h2>
          <p className="mt-1 text-[11px] text-muted-foreground">
            {showUnits
              ? "Separe o projeto em etapas para obter um preço mais preciso."
              : "Adicione serviços, quantidades e valores."}
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onChange([...items, blankItem()])}
          className="h-8 rounded-full text-[11px]"
        >
          <Plus className="size-3.5" /> Item
        </Button>
      </div>
      <div className="space-y-2">
        {items.map((item, index) => (
          <div
            key={item.id}
            className={cn(
              "grid gap-2 rounded-2xl border border-border bg-card p-3 sm:items-end",
              showUnits ? "sm:grid-cols-2" : "sm:grid-cols-[minmax(0,1fr)_76px_112px_32px]",
            )}
          >
            <div className={cn("space-y-1.5", showUnits && "sm:col-span-2")}>
              <Label
                htmlFor={`item-service-${item.id}`}
                className="text-[10px] text-muted-foreground"
              >
                Tipo de serviço {index + 1}
              </Label>
              <select
                id={`item-service-${item.id}`}
                value={services.find((service) => service.name === item.description)?.id || ""}
                onChange={(event) => {
                  const service = services.find((current) => current.id === event.target.value);
                  updateItem(
                    item.id,
                    service
                      ? {
                          description: service.name,
                          unitPrice: service.defaultPrice,
                          unit: showUnits ? "hour" : service.unit || "unit",
                          ...(showUnits
                            ? {
                                category: item.category || "frontend",
                                complexity: item.complexity || "simple",
                              }
                            : {}),
                        }
                      : { description: "", unitPrice: 0, unit: "unit" },
                  );
                }}
                className="flex h-10 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="">Personalizado</option>
                {services.map((service) => (
                  <option key={service.id} value={service.id}>
                    {service.name} — {brlExact(service.defaultPrice)}
                  </option>
                ))}
              </select>
              <Input
                id={`item-description-${item.id}`}
                value={item.description}
                onChange={(event) => updateItem(item.id, { description: event.target.value })}
                placeholder="Descrição do serviço"
              />
            </div>
            {showUnits ? (
              <>
                <div className="space-y-1.5">
                  <Label
                    htmlFor={`item-category-${item.id}`}
                    className="text-[10px] text-muted-foreground"
                  >
                    Categoria
                  </Label>
                  <select
                    id={`item-category-${item.id}`}
                    value={item.category || "frontend"}
                    onChange={(event) => {
                      const category = event.target.value as BudgetCategory;
                      updateItem(item.id, {
                        category,
                        unit: "hour",
                        unitPrice: budgetPricingRules?.hourlyRates[category] || item.unitPrice,
                      });
                    }}
                    className="flex h-10 w-full rounded-xl border border-border bg-background px-2 text-xs text-foreground outline-none focus:ring-2 focus:ring-ring"
                  >
                    {BUDGET_CATEGORIES.map((category) => (
                      <option key={category} value={category}>
                        {BUDGET_CATEGORY_LABELS[category]}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label
                    htmlFor={`item-complexity-${item.id}`}
                    className="text-[10px] text-muted-foreground"
                  >
                    Complexidade
                  </Label>
                  <select
                    id={`item-complexity-${item.id}`}
                    value={item.complexity || "simple"}
                    onChange={(event) =>
                      updateItem(item.id, { complexity: event.target.value as BudgetComplexity })
                    }
                    className="flex h-10 w-full rounded-xl border border-border bg-background px-2 text-xs text-foreground outline-none focus:ring-2 focus:ring-ring"
                  >
                    {BUDGET_COMPLEXITIES.map((complexity) => (
                      <option key={complexity} value={complexity}>
                        {BUDGET_COMPLEXITY_LABELS[complexity]}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            ) : null}
            <div className="space-y-1.5">
              <Label
                htmlFor={`item-quantity-${item.id}`}
                className="text-[10px] text-muted-foreground"
              >
                {showUnits ? "Horas" : "Qtd."}
              </Label>
              <Input
                id={`item-quantity-${item.id}`}
                type="number"
                min="0.25"
                max="1000000"
                step="0.25"
                value={item.quantity}
                onChange={(event) =>
                  updateItem(item.id, {
                    quantity: Math.min(
                      1_000_000,
                      Math.max(0.25, Number(event.target.value) || 0.25),
                    ),
                  })
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label
                htmlFor={`item-price-${item.id}`}
                className="text-[10px] text-muted-foreground"
              >
                {showUnits ? "Valor/hora" : `Valor por ${budgetUnit(item.unit).priceLabel}`}
              </Label>
              <Input
                id={`item-price-${item.id}`}
                type="number"
                min="0"
                max="1000000000"
                step="0.01"
                value={item.unitPrice || ""}
                onChange={(event) =>
                  updateItem(item.id, {
                    unitPrice: Math.min(
                      1_000_000_000,
                      Math.max(0, Number(event.target.value) || 0),
                    ),
                  })
                }
                placeholder="0,00"
              />
            </div>
            {showUnits ? (
              <div className="rounded-xl bg-accent-soft/50 px-2.5 py-2 text-right xl:min-h-10">
                <span className="block text-[9px] text-muted-foreground">Subtotal</span>
                <strong className="numeric text-xs text-accent">
                  {brlExact(calculateBudget([item], budgetPricingRules!).tasks[0]?.subtotal || 0)}
                </strong>
              </div>
            ) : null}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={items.length === 1}
              onClick={() => onChange(items.filter((current) => current.id !== item.id))}
              aria-label={`Remover serviço ${index + 1}`}
              className="size-9 text-muted-foreground hover:bg-danger-soft hover:text-danger"
            >
              <Trash2 className="size-3.5" />
            </Button>
          </div>
        ))}
      </div>
    </section>
  );
}

function ServiceCatalogEditor({
  services,
  onAdd,
  onUpdate,
  onDelete,
}: {
  services: ServicePrice[];
  onAdd: () => void;
  onUpdate: (id: string, patch: Partial<ServicePrice>) => void;
  onDelete: (service: ServicePrice) => void;
}) {
  return (
    <details className="mt-5 border-t border-border pt-5">
      <summary className="flex cursor-pointer list-none items-start justify-between gap-3 [&::-webkit-details-marker]:hidden">
        <div>
          <h2 className="text-sm font-bold text-foreground">Atalhos de serviço</h2>
          <p className="mt-1 max-w-lg text-[11px] leading-5 text-muted-foreground">
            Salve serviços usados com frequência para preencher uma tarefa mais rápido.
          </p>
        </div>
        <span className="shrink-0 rounded-full border border-border px-2.5 py-1 text-[10px] font-semibold text-muted-foreground">
          Editar
        </span>
      </summary>
      <div className="mt-4 space-y-3">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onAdd}
          className="h-8 rounded-full text-[11px]"
        >
          <Plus className="size-3.5" /> Novo serviço
        </Button>
        <div className="space-y-2">
          {services.map((service) => (
            <div
              key={service.id}
              className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_112px_140px_32px] sm:items-center"
            >
              <Input
                aria-label={`Nome do serviço ${service.name}`}
                value={service.name}
                onChange={(event) => onUpdate(service.id, { name: event.target.value })}
                placeholder="Nome do serviço"
              />
              <select
                aria-label={`Unidade padrão de ${service.name}`}
                value={service.unit || "unit"}
                onChange={(event) =>
                  onUpdate(service.id, { unit: event.target.value as BudgetUnit })
                }
                className="flex h-10 w-full rounded-xl border border-border bg-background px-2 text-sm text-foreground outline-none focus:ring-2 focus:ring-ring"
              >
                {BUDGET_UNITS.map((unit) => (
                  <option key={unit.value} value={unit.value}>
                    {unit.label}
                  </option>
                ))}
              </select>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[10px] text-muted-foreground">
                  R$
                </span>
                <Input
                  aria-label={`Preço padrão de ${service.name}`}
                  type="number"
                  min="0"
                  max="1000000000"
                  step="0.01"
                  value={service.defaultPrice || ""}
                  onChange={(event) =>
                    onUpdate(service.id, {
                      defaultPrice: Math.max(0, Number(event.target.value) || 0),
                    })
                  }
                  className="pl-9"
                  placeholder="0,00"
                />
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                disabled={services.length === 1}
                onClick={() => onDelete(service)}
                aria-label={`Excluir serviço ${service.name}`}
                className="size-9 text-muted-foreground hover:bg-danger-soft hover:text-danger"
              >
                <Trash2 className="size-3.5" />
              </Button>
            </div>
          ))}
        </div>
      </div>
    </details>
  );
}

function BudgetRulesEditor({
  rules,
  onChange,
}: {
  rules: BudgetPricingRules;
  onChange: (patch: Partial<BudgetPricingRules>) => void;
}) {
  const updateRate = (category: BudgetCategory, value: number) =>
    onChange({ hourlyRates: { ...rules.hourlyRates, [category]: value } });
  const updateMultiplier = (complexity: BudgetComplexity, value: number) =>
    onChange({ complexityMultipliers: { ...rules.complexityMultipliers, [complexity]: value } });
  const numberValue = (value: string, max = 1_000_000_000) =>
    Math.min(max, Math.max(0, Number(value) || 0));

  return (
    <section className="mt-5 space-y-5 border-t border-border pt-5">
      <div className="flex items-start gap-2">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
          <Settings2 className="size-4" />
        </span>
        <div>
          <h2 className="text-sm font-bold text-foreground">Regras de preço</h2>
          <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
            Estes valores ficam salvos e alimentam os próximos cálculos automaticamente.
          </p>
        </div>
      </div>

      <div>
        <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
          Valor por hora
        </p>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {BUDGET_CATEGORIES.map((category) => (
            <div key={category} className="space-y-1.5">
              <Label htmlFor={`rate-${category}`} className="text-[10px]">
                {BUDGET_CATEGORY_LABELS[category]}
              </Label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[10px] text-muted-foreground">
                  R$
                </span>
                <Input
                  id={`rate-${category}`}
                  type="number"
                  min="0"
                  max="1000000000"
                  step="0.01"
                  value={rules.hourlyRates[category] || ""}
                  onChange={(event) => updateRate(category, numberValue(event.target.value))}
                  className="pl-9"
                  aria-label={`Valor por hora de ${BUDGET_CATEGORY_LABELS[category]}`}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="border-t border-border pt-4">
        <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
          Multiplicadores de complexidade
        </p>
        <div className="grid gap-2 sm:grid-cols-3">
          {BUDGET_COMPLEXITIES.map((complexity) => (
            <div key={complexity} className="space-y-1.5">
              <Label htmlFor={`multiplier-${complexity}`} className="text-[10px]">
                {BUDGET_COMPLEXITY_LABELS[complexity]} (x)
              </Label>
              <Input
                id={`multiplier-${complexity}`}
                type="number"
                min="0"
                max="10"
                step="0.05"
                value={rules.complexityMultipliers[complexity] || ""}
                onChange={(event) =>
                  updateMultiplier(complexity, numberValue(event.target.value, 10))
                }
              />
            </div>
          ))}
        </div>
      </div>

      <div className="border-t border-border pt-4">
        <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
          Ajustes finais
        </p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ["urgencyPercent", "Urgência (%)", rules.urgencyPercent, 100],
            ["safetyMarginPercent", "Margem de segurança (%)", rules.safetyMarginPercent, 100],
            ["discount", "Desconto (R$)", rules.discount, 1_000_000_000],
            ["taxPercent", "Imposto estimado (%)", rules.taxPercent, 100],
          ].map(([key, label, value, max]) => (
            <div key={key as string} className="space-y-1.5">
              <Label htmlFor={`budget-${key}`} className="text-[10px]">
                {label as string}
              </Label>
              <Input
                id={`budget-${key}`}
                type="number"
                min="0"
                max={max as number}
                step="0.01"
                value={(value as number) || ""}
                onChange={(event) =>
                  onChange({ [key as string]: numberValue(event.target.value, max as number) })
                }
              />
            </div>
          ))}
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ["includedRevisions", "Revisões incluídas", rules.includedRevisions, 100],
            ["plannedRevisions", "Revisões previstas", rules.plannedRevisions, 100],
            ["extraRevisionHours", "Horas por revisão extra", rules.extraRevisionHours, 1_000_000],
            ["extraRevisionRate", "Valor/hora extra", rules.extraRevisionRate, 1_000_000_000],
          ].map(([key, label, value, max]) => (
            <div key={key as string} className="space-y-1.5">
              <Label htmlFor={`budget-${key}`} className="text-[10px]">
                {label as string}
              </Label>
              <Input
                id={`budget-${key}`}
                type="number"
                min="0"
                max={max as number}
                step="0.25"
                value={(value as number) || ""}
                onChange={(event) =>
                  onChange({ [key as string]: numberValue(event.target.value, max as number) })
                }
              />
            </div>
          ))}
        </div>
      </div>

      <div className="border-t border-border pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Custos fixos adicionais
            </p>
            <p className="mt-1 text-[11px] text-muted-foreground">
              Domínio, hospedagem, APIs, licenças ou outros custos do projeto.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 rounded-full text-[11px]"
            onClick={() =>
              onChange({
                fixedCosts: [
                  ...rules.fixedCosts,
                  { id: `fixed-${Date.now()}`, name: "Novo custo", amount: 0 },
                ],
              })
            }
          >
            <Plus className="size-3.5" /> Custo fixo
          </Button>
        </div>
        {rules.fixedCosts.length ? (
          <div className="mt-3 space-y-2">
            {rules.fixedCosts.map((cost) => (
              <div key={cost.id} className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_150px_32px]">
                <Input
                  value={cost.name}
                  onChange={(event) =>
                    onChange({
                      fixedCosts: rules.fixedCosts.map((current) =>
                        current.id === cost.id ? { ...current, name: event.target.value } : current,
                      ),
                    })
                  }
                  aria-label="Nome do custo fixo"
                />
                <div className="relative">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[10px] text-muted-foreground">
                    R$
                  </span>
                  <Input
                    type="number"
                    min="0"
                    max="1000000000"
                    step="0.01"
                    value={cost.amount || ""}
                    onChange={(event) =>
                      onChange({
                        fixedCosts: rules.fixedCosts.map((current) =>
                          current.id === cost.id
                            ? { ...current, amount: numberValue(event.target.value) }
                            : current,
                        ),
                      })
                    }
                    className="pl-9"
                    aria-label={`Valor de ${cost.name}`}
                  />
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() =>
                    onChange({
                      fixedCosts: rules.fixedCosts.filter((current) => current.id !== cost.id),
                    })
                  }
                  aria-label={`Remover ${cost.name}`}
                  className="size-9 text-muted-foreground hover:bg-danger-soft hover:text-danger"
                >
                  <Trash2 className="size-3.5" />
                </Button>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-3 rounded-xl border border-dashed border-border px-3 py-2 text-[11px] text-muted-foreground">
            Nenhum custo fixo adicionado.
          </p>
        )}
      </div>

      <div className="space-y-1.5 border-t border-border pt-4">
        <Label htmlFor="budget-tax-note" className="text-[10px]">
          Observação sobre impostos
        </Label>
        <Textarea
          id="budget-tax-note"
          value={rules.taxNote}
          onChange={(event) => onChange({ taxNote: event.target.value })}
          placeholder="Ex.: percentual reservado para tributos e obrigações do serviço."
          className="min-h-20 resize-y text-xs"
        />
      </div>
    </section>
  );
}

function BudgetBreakdown({
  calculation,
  taxNote,
}: {
  calculation: BudgetCalculation;
  taxNote: string;
}) {
  const rows = [
    ["Tarefas", calculation.taskSubtotal],
    ["Custos fixos", calculation.fixedCostTotal],
    ["Revisões extras", calculation.revisionOverage],
    ["Urgência", calculation.urgencyAmount],
    ["Margem de segurança", calculation.safetyMarginAmount],
    ["Desconto", -calculation.discount],
    ["Imposto", calculation.taxAmount],
  ] as const;
  return (
    <section className="rounded-2xl border border-border bg-card p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-foreground">Composição do cálculo</h2>
          <p className="mt-1 text-[11px] text-muted-foreground">
            {calculation.totalHours.toLocaleString("pt-BR")} horas previstas · pagamento 50/50
          </p>
        </div>
        <span className="rounded-full bg-accent-soft px-2.5 py-1 text-[10px] font-bold text-accent">
          Interno
        </span>
      </div>
      <div className="mt-4 divide-y divide-border rounded-xl border border-border">
        {rows.map(([label, amount]) => (
          <div key={label} className="flex items-center justify-between gap-3 px-3 py-2.5 text-xs">
            <span className="text-muted-foreground">{label}</span>
            <span
              className={cn(
                "numeric font-semibold",
                amount < 0 ? "text-success" : "text-foreground",
              )}
            >
              {amount < 0 ? "− " : ""}
              {brlExact(Math.abs(amount))}
            </span>
          </div>
        ))}
        <div className="flex items-center justify-between gap-3 bg-accent-soft/40 px-3 py-3 text-sm font-black">
          <span className="text-foreground">Total calculado</span>
          <span className="numeric text-accent">{brlExact(calculation.total)}</span>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
        <div className="rounded-xl bg-surface-muted/50 p-3">
          <span className="block text-[10px] text-muted-foreground">Entrada (50%)</span>
          <strong className="numeric mt-1 block text-foreground">
            {brlExact(calculation.entry)}
          </strong>
        </div>
        <div className="rounded-xl bg-surface-muted/50 p-3">
          <span className="block text-[10px] text-muted-foreground">Saldo (50%)</span>
          <strong className="numeric mt-1 block text-foreground">
            {brlExact(calculation.balance)}
          </strong>
        </div>
      </div>
      {taxNote.trim() ? (
        <p className="mt-3 text-[10px] leading-4 text-muted-foreground">{taxNote}</p>
      ) : null}
    </section>
  );
}

function Preview({
  draft,
  mode,
  subtotal,
  total,
  calculation,
}: {
  draft: DocumentDraft;
  mode: WorkspaceTab;
  subtotal: number;
  total: number;
  calculation?: BudgetCalculation;
}) {
  const isBudget = mode === "budget";
  const isContract = mode === "contract";
  const renderedBody = applyTokens(draft.body, draft, total);
  return (
    <div className="print-area rounded-[1.75rem] border border-border bg-card p-5 shadow-sm sm:p-8">
      <div className="flex items-start justify-between gap-4 border-b border-border pb-5">
        <div>
          <p className="text-[10px] font-black uppercase tracking-[0.2em] text-accent">Nexus</p>
          <h2 className="mt-2 text-xl font-black tracking-tight text-foreground">
            {isBudget ? "Cálculo de custos" : draft.title || "Documento sem título"}
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            {isBudget
              ? "Cálculo de custos"
              : isContract
                ? "Contrato de prestação de serviços"
                : "Proposta comercial"}
          </p>
        </div>
        {!isBudget ? (
          <div className="text-right text-[10px] text-muted-foreground">
            <p>Emitido em {fullDate(new Date().toISOString().slice(0, 10))}</p>
            <p className="mt-1">Válido até {draft.validUntil ? fullDate(draft.validUntil) : "—"}</p>
          </div>
        ) : null}
      </div>

      {!isBudget ? (
        <div className="grid gap-4 border-b border-border py-5 text-xs sm:grid-cols-2">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Contratante
            </p>
            <p className="mt-1.5 font-bold text-foreground">
              {draft.clientName || "Nome do cliente"}
            </p>
            <p className="mt-1 text-muted-foreground">{draft.company || "Empresa contratante"}</p>
            {draft.email ? <p className="mt-1 text-muted-foreground">{draft.email}</p> : null}
          </div>
          <div className="sm:text-right">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Projeto
            </p>
            <p className="mt-1.5 font-bold text-foreground">
              {draft.projectName || "Projeto a definir"}
            </p>
            <p className="mt-1 text-muted-foreground">
              Pagamento: {draft.paymentTerms || "A combinar"}
            </p>
          </div>
        </div>
      ) : null}

      {!isBudget ? (
        <div className="py-5">
          <p className="whitespace-pre-wrap text-xs leading-6 text-muted-foreground">
            {renderedBody}
          </p>
        </div>
      ) : null}

      {!isContract ? (
        <div className="overflow-hidden rounded-xl border border-border">
          <div className="grid grid-cols-[minmax(0,1fr)_52px_100px] gap-2 bg-surface-muted/50 px-3 py-2 text-[10px] font-bold text-muted-foreground sm:grid-cols-[minmax(0,1fr)_70px_120px]">
            <span>Descrição</span>
            <span>Qtd.</span>
            <span className="text-right">Total</span>
          </div>
          <div className="divide-y divide-border">
            {isBudget && calculation
              ? calculation.tasks
                  .filter((task) => task.hours > 0 && (task.description || task.hourlyRate > 0))
                  .map((task) => (
                    <div
                      key={task.id}
                      className="grid grid-cols-[minmax(0,1fr)_52px_100px] gap-2 px-3 py-3 text-xs sm:grid-cols-[minmax(0,1fr)_70px_120px]"
                    >
                      <span className="truncate text-foreground">
                        {task.description || "Tarefa"}
                      </span>
                      <span className="text-muted-foreground">{task.hours} h</span>
                      <span className="text-right font-semibold text-foreground">
                        {brlExact(task.subtotal)}
                      </span>
                    </div>
                  ))
              : draft.items
                  .filter((item) => item.description || item.unitPrice > 0)
                  .map((item) => (
                    <div
                      key={item.id}
                      className="grid grid-cols-[minmax(0,1fr)_52px_100px] gap-2 px-3 py-3 text-xs sm:grid-cols-[minmax(0,1fr)_70px_120px]"
                    >
                      <span className="truncate text-foreground">
                        {item.description || "Serviço"}
                      </span>
                      <span className="text-muted-foreground">
                        {item.quantity} {budgetUnit(item.unit).shortLabel}
                      </span>
                      <span className="text-right font-semibold text-foreground">
                        {brlExact(item.quantity * item.unitPrice)}
                      </span>
                    </div>
                  ))}
          </div>
          <div className="space-y-2 border-t border-border bg-surface-muted/25 p-3 text-xs">
            <div className="flex justify-between text-muted-foreground">
              <span>Subtotal</span>
              <span>{brlExact(isBudget ? calculation?.directSubtotal || 0 : subtotal)}</span>
            </div>
            {(isBudget ? calculation?.discount || 0 : draft.discount) > 0 ? (
              <div className="flex justify-between text-success">
                <span>Desconto</span>
                <span>− {brlExact(isBudget ? calculation?.discount || 0 : draft.discount)}</span>
              </div>
            ) : null}
            <div className="flex justify-between border-t border-border pt-2 text-sm font-black text-foreground">
              <span>Total</span>
              <span>{brlExact(total)}</span>
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-border bg-surface-muted/25 p-4 text-xs leading-6 text-muted-foreground">
          <p className="mb-3 text-[10px] font-bold uppercase tracking-wider text-accent">
            Condições financeiras
          </p>
          <p>
            Investimento total: <strong className="text-foreground">{brlExact(total)}</strong>
          </p>
          <p>Forma de pagamento: {draft.paymentTerms || "A combinar"}</p>
        </div>
      )}

      {!isBudget ? (
        <div className="mt-8 grid gap-8 border-t border-border pt-8 text-center text-[10px] text-muted-foreground sm:grid-cols-2">
          <div className="border-t border-border pt-2">Contratante</div>
          <div className="border-t border-border pt-2">Contratado</div>
        </div>
      ) : null}
    </div>
  );
}

function SavedDocuments({
  documents,
  onOpen,
  onDelete,
}: {
  documents: BusinessDocument[];
  onOpen: (document: BusinessDocument) => void;
  onDelete: (document: BusinessDocument) => void;
}) {
  if (documents.length === 0) return null;
  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-base font-bold text-foreground">Documentos salvos</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Reabra um documento para ajustar os dados ou imprimir.
        </p>
      </div>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {documents.slice(0, 6).map((document) => (
          <article key={document.id} className="surface-card flex items-center gap-3 p-4">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
              {document.type === "budget" ? (
                <Calculator className="size-4" />
              ) : document.type === "contract" ? (
                <FileSignature className="size-4" />
              ) : (
                <FileCheck2 className="size-4" />
              )}
            </span>
            <button
              type="button"
              onClick={() => onOpen(document)}
              className="min-w-0 flex-1 text-left"
            >
              <p className="truncate text-xs font-bold text-foreground hover:text-accent">
                {document.title}
              </p>
              <p className="mt-1 truncate text-[10px] text-muted-foreground">
                {document.type === "budget"
                  ? "Cálculo interno"
                  : document.clientName || "Cliente avulso"}
              </p>
            </button>
            <button
              type="button"
              onClick={() => onDelete(document)}
              aria-label={`Excluir ${document.title}`}
              className="rounded-lg p-1.5 text-muted-foreground hover:bg-danger-soft hover:text-danger"
            >
              <Trash2 className="size-3.5" />
            </button>
          </article>
        ))}
      </div>
    </section>
  );
}

function DocumentsPage() {
  const {
    data,
    addDocument,
    updateDocument,
    deleteDocument,
    updateContractTemplate,
    addServicePrice,
    updateServicePrice,
    deleteServicePrice,
    updateBudgetPricingRules,
  } = useStore();
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("budget");
  const [draft, setDraft] = useState<DocumentDraft>(() => blankDraft());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [contractTemplate, setContractTemplate] = useState(
    data.contractTemplate || DEFAULT_CONTRACT_TEMPLATE,
  );

  useEffect(() => {
    setContractTemplate(data.contractTemplate || DEFAULT_CONTRACT_TEMPLATE);
  }, [data.contractTemplate]);

  const patchDraft = (patch: Partial<DocumentDraft>) =>
    setDraft((current) => ({ ...current, ...patch }));
  const subtotal = useMemo(
    () =>
      draft.items.reduce(
        (sum, item) => sum + Math.max(0, item.quantity) * Math.max(0, item.unitPrice),
        0,
      ),
    [draft.items],
  );
  const budgetCalculation = useMemo(
    () => calculateBudget(draft.items, data.budgetPricingRules),
    [draft.items, data.budgetPricingRules],
  );
  const discount =
    activeTab === "budget"
      ? budgetCalculation.discount
      : Math.min(Math.max(0, draft.discount), subtotal);
  const total = activeTab === "budget" ? budgetCalculation.total : Math.max(0, subtotal - discount);

  const switchTab = (tab: WorkspaceTab) => {
    setActiveTab(tab);
    if (editingId) return;
    if (tab === "contract") {
      patchDraft({ body: contractTemplate });
      if (draft.title === "Novo cálculo interno")
        patchDraft({ title: "Novo contrato de serviços" });
    }
    if (tab === "proposal") {
      patchDraft({ body: DEFAULT_PROPOSAL_BODY });
      if (draft.title === "Novo cálculo interno") patchDraft({ title: "Nova proposta comercial" });
    }
    if (tab === "budget" && draft.title === "Nova proposta comercial")
      patchDraft({ title: "Novo cálculo interno" });
  };

  const save = (event?: FormEvent) => {
    event?.preventDefault();
    if (activeTab !== "budget" && !draft.clientName.trim()) {
      toast.error("Informe o nome do cliente.");
      return;
    }
    if (activeTab !== "budget" && !draft.projectName.trim()) {
      toast.error("Informe o nome do projeto.");
      return;
    }
    if (
      activeTab === "budget" &&
      !draft.items.some((item) => item.description.trim() && item.quantity > 0)
    ) {
      toast.error("Adicione pelo menos um item ao cálculo.");
      return;
    }
    const type: BusinessDocumentType = activeTab;
    const payload = {
      type,
      title:
        draft.title.trim() ||
        (type === "budget"
          ? "Cálculo interno"
          : type === "contract"
            ? "Contrato de serviços"
            : "Proposta comercial"),
      clientId: draft.clientId || undefined,
      clientName: draft.clientName.trim(),
      company: draft.company.trim(),
      email: draft.email.trim(),
      phone: draft.phone.trim(),
      projectName: draft.projectName.trim(),
      items: draft.items.filter((item) => item.description.trim() || item.unitPrice > 0),
      discount: activeTab === "budget" ? budgetCalculation.discount : discount,
      validUntil: draft.validUntil,
      paymentTerms: draft.paymentTerms.trim(),
      body: draft.body.trim(),
    };
    if (editingId) {
      updateDocument(editingId, payload);
      toast.success("Documento atualizado.");
    } else {
      addDocument(payload);
      toast.success("Documento salvo.");
    }
    setEditingId(null);
  };

  const openSaved = (document: BusinessDocument) => {
    setEditingId(document.id);
    setActiveTab(document.type);
    setDraft({
      clientId: document.clientId || "",
      clientName: document.clientName,
      company: document.company,
      email: document.email,
      phone: document.phone,
      title: document.title,
      projectName: document.projectName,
      items: document.items.length ? document.items : [blankItem()],
      discount: document.discount,
      validUntil: document.validUntil,
      paymentTerms: document.paymentTerms,
      body: document.body,
    });
  };

  const newDocument = () => {
    setEditingId(null);
    setDraft(
      blankDraft(
        activeTab === "contract"
          ? contractTemplate
          : activeTab === "proposal"
            ? DEFAULT_PROPOSAL_BODY
            : "",
        activeTab === "budget"
          ? "Novo cálculo interno"
          : activeTab === "contract"
            ? "Novo contrato de serviços"
            : "Nova proposta comercial",
      ),
    );
  };

  const saveContractTemplate = () => {
    const value = contractTemplate.trim();
    if (!value) {
      toast.error("O modelo do contrato não pode ficar vazio.");
      return;
    }
    updateContractTemplate(value);
    if (activeTab === "contract" && !editingId) patchDraft({ body: value });
    toast.success("Modelo único de contrato atualizado.");
  };

  return (
    <div className="space-y-6 pb-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-accent">
            <Calculator className="size-3.5" /> Comercial
          </p>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-foreground sm:text-3xl">
            Orçamentos e documentos
          </h1>
          <p className="mt-1 max-w-2xl text-xs leading-5 text-muted-foreground sm:text-sm">
            {activeTab === "budget"
              ? "Faça sua conta internamente e defina quanto cobrar por cada serviço."
              : "Use o mesmo escopo para gerar uma proposta ou contrato em poucos cliques."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {editingId ? (
            <Button
              type="button"
              variant="outline"
              onClick={newDocument}
              className="rounded-full text-xs"
            >
              <Plus className="size-3.5" /> Novo documento
            </Button>
          ) : null}
          <Button
            type="button"
            variant="outline"
            onClick={() => window.print()}
            className="rounded-full text-xs"
          >
            <Printer className="size-3.5" /> Imprimir / PDF
          </Button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <SummaryMetric
          label={activeTab === "budget" ? "Horas previstas" : "Subtotal"}
          value={activeTab === "budget" ? `${budgetCalculation.totalHours} h` : brlExact(subtotal)}
        />
        <SummaryMetric
          label={activeTab === "budget" ? "Custos diretos" : "Desconto"}
          value={
            activeTab === "budget" ? brlExact(budgetCalculation.directSubtotal) : brlExact(discount)
          }
        />
        <SummaryMetric
          label={activeTab === "budget" ? "Total calculado" : "Total do documento"}
          value={brlExact(total)}
          accent
        />
      </div>

      <div className="flex gap-1 overflow-x-auto rounded-2xl border border-border bg-surface-muted/40 p-1.5 sm:w-fit">
        {(
          [
            { id: "budget", label: "Orçamento", icon: Calculator },
            { id: "proposal", label: "Proposta", icon: FileCheck2 },
            { id: "contract", label: "Contrato", icon: FileSignature },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => switchTab(tab.id)}
              className={cn(
                "flex h-9 shrink-0 items-center gap-2 rounded-xl px-3 text-xs font-semibold transition-colors",
                activeTab === tab.id
                  ? "bg-ink text-ink-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Icon className="size-3.5" /> {tab.label}
            </button>
          );
        })}
      </div>

      <form
        onSubmit={save}
        className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,0.86fr)_minmax(420px,1.14fr)]"
      >
        <div className="min-w-0 space-y-5">
          {activeTab !== "budget" ? (
            <ClientFields draft={draft} clients={data.clients} onChange={patchDraft} />
          ) : null}

          {activeTab !== "budget" ? (
            <section className="space-y-4 rounded-2xl border border-border bg-card p-4 sm:p-5">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="document-title">Título do documento</Label>
                  <Input
                    id="document-title"
                    value={draft.title}
                    onChange={(event) => patchDraft({ title: event.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="document-project">Projeto ou serviço</Label>
                  <Input
                    id="document-project"
                    value={draft.projectName}
                    onChange={(event) => patchDraft({ projectName: event.target.value })}
                    placeholder="Ex.: Site institucional"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="document-validity">Válido até</Label>
                  <Input
                    id="document-validity"
                    type="date"
                    value={draft.validUntil}
                    onChange={(event) => patchDraft({ validUntil: event.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="document-payment">Forma de pagamento</Label>
                  <Input
                    id="document-payment"
                    value={draft.paymentTerms}
                    onChange={(event) => patchDraft({ paymentTerms: event.target.value })}
                    placeholder="Ex.: 50% + 50%"
                  />
                </div>
              </div>
            </section>
          ) : null}

          <section className="rounded-2xl border border-border bg-card p-4 sm:p-5">
            <ItemsEditor
              items={draft.items}
              services={data.serviceCatalog}
              showUnits={activeTab === "budget"}
              budgetPricingRules={data.budgetPricingRules}
              onChange={(items) => patchDraft({ items })}
            />
            {activeTab === "budget" ? (
              <BudgetRulesEditor
                rules={data.budgetPricingRules}
                onChange={updateBudgetPricingRules}
              />
            ) : (
              <div className="mt-5 grid gap-3 border-t border-border pt-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="document-discount">Desconto (R$)</Label>
                  <Input
                    id="document-discount"
                    type="number"
                    min="0"
                    max={subtotal}
                    step="0.01"
                    value={draft.discount || ""}
                    onChange={(event) =>
                      patchDraft({ discount: Math.max(0, Number(event.target.value) || 0) })
                    }
                    placeholder="0,00"
                  />
                </div>
                <div className="flex items-end justify-between rounded-xl bg-accent-soft/50 px-3 py-2.5 text-xs">
                  <span className="text-muted-foreground">Total final</span>
                  <strong className="numeric text-base text-accent">{brlExact(total)}</strong>
                </div>
              </div>
            )}
            {activeTab === "budget" ? (
              <ServiceCatalogEditor
                services={data.serviceCatalog}
                onAdd={() => addServicePrice({ name: "Novo serviço", defaultPrice: 0 })}
                onUpdate={updateServicePrice}
                onDelete={(service) => {
                  if (!window.confirm(`Excluir o serviço ${service.name}?`)) return;
                  deleteServicePrice(service.id);
                }}
              />
            ) : null}
          </section>

          {activeTab === "proposal" ? (
            <section className="space-y-3 rounded-2xl border border-border bg-card p-4 sm:p-5">
              <div>
                <h2 className="text-sm font-bold text-foreground">Mensagem da proposta</h2>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  Personalize a apresentação sem alterar os valores.
                </p>
              </div>
              <Textarea
                value={draft.body}
                onChange={(event) => patchDraft({ body: event.target.value })}
                className="min-h-28 resize-y"
              />
              <TokenHints />
            </section>
          ) : null}

          {activeTab === "contract" ? (
            <section className="space-y-3 rounded-2xl border border-accent/25 bg-accent-soft/10 p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold text-foreground">Modelo único de contrato</h2>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    Edite uma vez e reutilize em todos os novos contratos.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      patchDraft({ body: contractTemplate });
                      toast.success("Modelo aplicado ao contrato.");
                    }}
                    className="h-8 rounded-full text-[11px]"
                  >
                    <FileSignature className="size-3.5" /> Aplicar ao contrato
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={saveContractTemplate}
                    className="h-8 rounded-full text-[11px]"
                  >
                    <Save className="size-3.5" /> Salvar modelo
                  </Button>
                </div>
              </div>
              <Textarea
                value={contractTemplate}
                onChange={(event) => {
                  setContractTemplate(event.target.value);
                  patchDraft({ body: event.target.value });
                }}
                className="min-h-56 resize-y text-xs leading-5"
              />
              <TokenHints contract />
            </section>
          ) : null}

          <div className="flex flex-wrap gap-2">
            <Button
              type="submit"
              className="rounded-full bg-ink text-xs font-bold text-ink-foreground hover:opacity-90"
            >
              <Save className="size-3.5" /> {editingId ? "Atualizar documento" : "Salvar documento"}
            </Button>
            {activeTab !== "budget" ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  void navigator.clipboard?.writeText(applyTokens(draft.body, draft, total));
                  toast.success("Texto copiado.");
                }}
                className="rounded-full text-xs"
              >
                <Copy className="size-3.5" /> Copiar texto
              </Button>
            ) : null}
          </div>
        </div>

        <div className="min-w-0 space-y-3 xl:sticky xl:top-24 xl:self-start">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-foreground">Prévia em tempo real</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Os dados e valores são atualizados ao editar.
              </p>
            </div>
            <span className="rounded-full bg-success-soft/50 px-2.5 py-1 text-[10px] font-semibold text-success">
              Rascunho
            </span>
          </div>
          {activeTab === "budget" ? (
            <BudgetBreakdown
              calculation={budgetCalculation}
              taxNote={data.budgetPricingRules.taxNote}
            />
          ) : null}
          <Preview
            draft={draft}
            mode={activeTab}
            subtotal={subtotal}
            total={total}
            calculation={budgetCalculation}
          />
        </div>
      </form>

      <SavedDocuments
        documents={data.documents}
        onOpen={openSaved}
        onDelete={(document) => {
          if (!window.confirm(`Excluir ${document.title} definitivamente?`)) return;
          deleteDocument(document.id);
          if (editingId === document.id) newDocument();
          toast.success("Documento excluído.");
        }}
      />
    </div>
  );
}

function TokenHints({ contract = false }: { contract?: boolean }) {
  const tokens = contract
    ? ["{cliente}", "{empresa}", "{projeto}", "{valor}", "{validade}", "{forma_pagamento}"]
    : ["{cliente}", "{projeto}", "{valor}"];
  return (
    <div className="flex flex-wrap gap-1.5">
      {tokens.map((token) => (
        <span
          key={token}
          className="rounded-full bg-surface-muted px-2 py-1 font-mono text-[9px] text-muted-foreground"
        >
          {token}
        </span>
      ))}
    </div>
  );
}
