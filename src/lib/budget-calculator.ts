import type { BudgetCategory, BudgetComplexity, BudgetItem, BudgetPricingRules } from "./types";

export const BUDGET_CATEGORY_LABELS: Record<BudgetCategory, string> = {
  frontend: "Front-end",
  backend: "Back-end",
  automation: "Automação",
  design: "Design",
  strategy: "Estratégia",
};

export const BUDGET_COMPLEXITY_LABELS: Record<BudgetComplexity, string> = {
  simple: "Simples",
  medium: "Médio",
  complex: "Complexo",
};

export const BUDGET_CATEGORIES = Object.keys(BUDGET_CATEGORY_LABELS) as BudgetCategory[];
export const BUDGET_COMPLEXITIES = Object.keys(BUDGET_COMPLEXITY_LABELS) as BudgetComplexity[];

const safeNumber = (value: unknown, fallback = 0, max = 1_000_000_000) => {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? Math.min(max, Math.max(0, parsed)) : fallback;
};

export interface BudgetTaskCalculation {
  id: string;
  description: string;
  hours: number;
  category: BudgetCategory;
  complexity: BudgetComplexity;
  hourlyRate: number;
  multiplier: number;
  effectiveRate: number;
  subtotal: number;
}

export interface BudgetCalculation {
  tasks: BudgetTaskCalculation[];
  totalHours: number;
  taskSubtotal: number;
  fixedCostTotal: number;
  revisionOverage: number;
  urgencyAmount: number;
  safetyMarginAmount: number;
  directSubtotal: number;
  subtotalBeforeDiscount: number;
  discount: number;
  taxAmount: number;
  total: number;
  entry: number;
  balance: number;
  extraRevisions: number;
}

export function calculateBudget(items: BudgetItem[], rules: BudgetPricingRules): BudgetCalculation {
  const tasks = items.map((item) => {
    const category = item.category || "frontend";
    const complexity = item.complexity || "simple";
    const hours = item.description.trim() ? safeNumber(item.quantity, 0, 1_000_000) : 0;
    const hourlyRate = safeNumber(item.unitPrice || rules.hourlyRates[category]);
    const multiplier = safeNumber(rules.complexityMultipliers[complexity], 1, 10);
    const effectiveRate = hourlyRate * multiplier;

    return {
      id: item.id,
      description: item.description,
      hours,
      category,
      complexity,
      hourlyRate,
      multiplier,
      effectiveRate,
      subtotal: hours * effectiveRate,
    };
  });

  const totalHours = tasks.reduce((sum, task) => sum + task.hours, 0);
  const taskSubtotal = tasks.reduce((sum, task) => sum + task.subtotal, 0);
  const fixedCostTotal = rules.fixedCosts.reduce((sum, cost) => sum + safeNumber(cost.amount), 0);
  const extraRevisions = Math.max(
    0,
    Math.ceil(safeNumber(rules.plannedRevisions) - safeNumber(rules.includedRevisions)),
  );
  const revisionOverage =
    extraRevisions * safeNumber(rules.extraRevisionHours) * safeNumber(rules.extraRevisionRate);
  const directSubtotal = taskSubtotal + fixedCostTotal + revisionOverage;
  const urgencyAmount = directSubtotal * (safeNumber(rules.urgencyPercent, 0, 100) / 100);
  const riskBase = directSubtotal + urgencyAmount;
  const safetyMarginAmount = riskBase * (safeNumber(rules.safetyMarginPercent, 0, 100) / 100);
  const subtotalBeforeDiscount = riskBase + safetyMarginAmount;
  const discount = Math.min(safeNumber(rules.discount), subtotalBeforeDiscount);
  const taxableBase = Math.max(0, subtotalBeforeDiscount - discount);
  const taxAmount = taxableBase * (safeNumber(rules.taxPercent, 0, 100) / 100);
  const total = taxableBase + taxAmount;
  const entry = total / 2;

  return {
    tasks,
    totalHours,
    taskSubtotal,
    fixedCostTotal,
    revisionOverage,
    urgencyAmount,
    safetyMarginAmount,
    directSubtotal,
    subtotalBeforeDiscount,
    discount,
    taxAmount,
    total,
    entry,
    balance: total - entry,
    extraRevisions,
  };
}
