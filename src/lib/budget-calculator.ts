import type { BudgetCategory, BudgetItem, BudgetPricingRules } from "./types";

export const BUDGET_CATEGORY_LABELS: Record<BudgetCategory, string> = {
  frontend: "Front-end",
  backend: "Back-end",
  automation: "Automação",
  design: "Design",
  strategy: "Estratégia",
};

export const BUDGET_CATEGORIES = Object.keys(BUDGET_CATEGORY_LABELS) as BudgetCategory[];

const safeNumber = (value: unknown, fallback = 0, max = 1_000_000_000) => {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? Math.min(max, Math.max(0, parsed)) : fallback;
};

export interface BudgetTaskCalculation {
  id: string;
  description: string;
  hours: number;
  category: BudgetCategory;
  hourlyRate: number;
  subtotal: number;
}

export interface BudgetCalculation {
  tasks: BudgetTaskCalculation[];
  totalHours: number;
  taskSubtotal: number;
  total: number;
  entry: number;
  balance: number;
}

export function calculateBudget(items: BudgetItem[], rules: BudgetPricingRules): BudgetCalculation {
  const tasks = items.map((item) => {
    const category = item.category || "frontend";
    const hours = item.description.trim() ? safeNumber(item.quantity, 0, 1_000_000) : 0;
    const hourlyRate = safeNumber(item.unitPrice || rules.hourlyRates[category]);

    return {
      id: item.id,
      description: item.description,
      hours,
      category,
      hourlyRate,
      subtotal: hours * hourlyRate,
    };
  });

  const totalHours = tasks.reduce((sum, task) => sum + task.hours, 0);
  const total = tasks.reduce((sum, task) => sum + task.subtotal, 0);
  const entry = total / 2;

  return { tasks, totalHours, taskSubtotal: total, total, entry, balance: total - entry };
}
