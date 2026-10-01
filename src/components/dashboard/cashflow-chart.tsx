import { useState, useMemo } from "react";
import { brl } from "@/lib/format";
import { useStore } from "@/lib/store";
import { useUI } from "@/components/ui-context";
import { FinancialValue } from "@/components/financial-value";
import { Plus, TrendingUp } from "lucide-react";
import type { Transaction } from "@/lib/types";

type PeriodOption = "1W" | "1M" | "3M" | "6M" | "1Y";

interface ChartPoint {
  label: string;
  income: number;
  expenses: number;
}

function localISODate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function localDateFromISO(value: string) {
  return new Date(`${value.slice(0, 10)}T12:00:00`);
}

function computeChartPoints(transactions: Transaction[], period: PeriodOption): ChartPoint[] {
  const now = new Date();
  const settledTransactions = transactions.filter((transaction) => transaction.status === "paid");

  if (period === "1W") {
    const days: ChartPoint[] = [];
    const dayNames = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(now.getDate() - i);
      const iso = localISODate(d);
      const label = dayNames[d.getDay()] ?? "";
      const dayTxs = settledTransactions.filter((t) => t.date === iso);
      const income = dayTxs.filter((t) => t.type === "income").reduce((s, t) => s + t.amount, 0);
      const expenses = dayTxs.filter((t) => t.type === "expense").reduce((s, t) => s + t.amount, 0);
      days.push({ label, income, expenses });
    }
    return days;
  }

  if (period === "1M") {
    const weeks: ChartPoint[] = [
      { label: "Sem 1", income: 0, expenses: 0 },
      { label: "Sem 2", income: 0, expenses: 0 },
      { label: "Sem 3", income: 0, expenses: 0 },
      { label: "Sem 4", income: 0, expenses: 0 },
    ];
    for (const t of settledTransactions) {
      const txDate = localDateFromISO(t.date);
      const diffDays = Math.floor((now.getTime() - txDate.getTime()) / (1000 * 60 * 60 * 24));
      if (diffDays >= 0 && diffDays < 28) {
        const weekIdx = 3 - Math.min(3, Math.floor(diffDays / 7));
        const target = weeks[weekIdx];
        if (target) {
          if (t.type === "income") target.income += t.amount;
          else target.expenses += t.amount;
        }
      }
    }
    return weeks;
  }

  if (period === "3M" || period === "6M") {
    const numMonths = period === "3M" ? 3 : 6;
    const months: ChartPoint[] = [];
    const monthNames = [
      "Jan",
      "Fev",
      "Mar",
      "Abr",
      "Mai",
      "Jun",
      "Jul",
      "Ago",
      "Set",
      "Out",
      "Nov",
      "Dez",
    ];
    for (let i = numMonths - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const year = d.getFullYear();
      const month = d.getMonth();
      const label = monthNames[month] ?? "";

      const mStart = localISODate(new Date(year, month, 1));
      const mEnd = localISODate(new Date(year, month + 1, 0));

      const mTxs = settledTransactions.filter((t) => t.date >= mStart && t.date <= mEnd);
      const income = mTxs.filter((t) => t.type === "income").reduce((s, t) => s + t.amount, 0);
      const expenses = mTxs.filter((t) => t.type === "expense").reduce((s, t) => s + t.amount, 0);
      months.push({ label, income, expenses });
    }
    return months;
  }

  // 1Y
  const quarters: ChartPoint[] = [
    { label: "1º Trim", income: 0, expenses: 0 },
    { label: "2º Trim", income: 0, expenses: 0 },
    { label: "3º Trim", income: 0, expenses: 0 },
    { label: "4º Trim", income: 0, expenses: 0 },
  ];
  for (const t of settledTransactions) {
    const d = localDateFromISO(t.date);
    if (d.getFullYear() === now.getFullYear()) {
      const qIdx = Math.floor(d.getMonth() / 3);
      if (qIdx >= 0 && qIdx < 4) {
        const target = quarters[qIdx];
        if (target) {
          if (t.type === "income") target.income += t.amount;
          else target.expenses += t.amount;
        }
      }
    }
  }
  return quarters;
}

export function CashflowChart() {
  const { data } = useStore();
  const { openCreate } = useUI();
  const [period, setPeriod] = useState<PeriodOption>("1M");
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const points = useMemo(() => {
    return computeChartPoints(data.transactions, period);
  }, [data.transactions, period]);

  const maxVal = useMemo(() => {
    const max = Math.max(...points.flatMap((p) => [p.income, p.expenses]));
    return max > 0 ? Math.ceil(max * 1.15) : 1000;
  }, [points]);

  // SVG dimensions
  const width = 600;
  const height = 220;
  const padX = 40;
  const padY = 25;
  const chartW = width - padX * 2;
  const chartH = height - padY * 2;

  const getX = (index: number) => padX + (index / (points.length - 1)) * chartW;
  const getY = (val: number) => height - padY - (val / maxVal) * chartH;

  // Build curved SVG path
  const makeSmoothPath = (key: "income" | "expenses") => {
    if (!points.length) return "";
    const coords = points.map((p, i) => ({ x: getX(i), y: getY(p[key]) }));

    return coords.reduce((acc, pt, i, arr) => {
      if (i === 0) return `M ${pt.x} ${pt.y}`;
      const prev = arr[i - 1];
      if (!prev) return acc;
      const cx = (prev.x + pt.x) / 2;
      return `${acc} C ${cx} ${prev.y}, ${cx} ${pt.y}, ${pt.x} ${pt.y}`;
    }, "");
  };

  const incomePath = makeSmoothPath("income");
  const expensePath = makeSmoothPath("expenses");
  const incomeArea = `${incomePath} L ${getX(points.length - 1)} ${height - padY} L ${getX(0)} ${height - padY} Z`;

  const activePoint = (hoveredIdx !== null ? points[hoveredIdx] : points[points.length - 1]) || {
    label: "",
    income: 0,
    expenses: 0,
  };

  if (data.transactions.every((transaction) => transaction.status !== "paid")) {
    return (
      <div className="surface-card p-6 flex flex-col items-center justify-center min-h-[330px] text-center">
        <div className="size-12 rounded-2xl bg-secondary flex items-center justify-center text-muted-foreground mb-3">
          <TrendingUp className="size-6 text-accent" />
        </div>
        <h3 className="text-base font-semibold tracking-tight text-foreground">Fluxo de Caixa</h3>
        <p className="text-xs text-muted-foreground mt-1 max-w-sm">
          Ainda não há lançamentos no livro-caixa para gerar o gráfico evolutivo de receitas e
          despesas.
        </p>
        <button
          onClick={() => openCreate("transaction")}
          className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground shadow-sm hover:opacity-90"
        >
          <Plus className="size-3.5" /> Registrar Transação
        </button>
      </div>
    );
  }

  return (
    <div className="surface-card p-6 flex flex-col justify-between">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-base font-semibold tracking-tight">Fluxo de caixa</h3>
            <span className="text-[11px] font-medium text-muted-foreground">
              Receitas vs Despesas
            </span>
          </div>
          <div className="mt-1 flex flex-wrap items-baseline gap-3">
            <span className="numeric text-2xl font-bold tracking-tight text-foreground">
              <FinancialValue value={brl(activePoint.income)} />
            </span>
            <span className="text-xs text-muted-foreground">
              Despesas:{" "}
              <FinancialValue value={brl(activePoint.expenses)} className="font-semibold text-foreground" />
            </span>
            <span
              className={`text-xs font-semibold ${
                activePoint.income >= activePoint.expenses ? "text-success" : "text-danger"
              }`}
            >
              Líquido: {activePoint.income >= activePoint.expenses ? "+" : ""}
              <FinancialValue value={brl(activePoint.income - activePoint.expenses)} />
            </span>
            {activePoint.label && (
              <span className="rounded-md bg-surface-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                {activePoint.label}
              </span>
            )}
          </div>
        </div>

        {/* Period Pills */}
        <div className="flex items-center rounded-xl bg-surface-muted p-1 text-xs">
          {(["1W", "1M", "3M", "6M", "1Y"] as PeriodOption[]).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => {
                setPeriod(p);
                setHoveredIdx(null);
              }}
              aria-label={`Filtrar gráfico por período ${p}`}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition-all focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring ${
                period === p
                  ? "bg-card text-foreground shadow-sm font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      {/* Chart Canvas */}
      <div className="relative w-full h-[220px]">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-full overflow-visible"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id="incomeGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--color-accent)" stopOpacity="0.25" />
              <stop offset="100%" stopColor="var(--color-accent)" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Horizontal grid lines */}
          {[0, 0.33, 0.66, 1].map((ratio, i) => {
            const y = padY + ratio * chartH;
            return (
              <line
                key={i}
                x1={padX}
                y1={y}
                x2={width - padX}
                y2={y}
                stroke="var(--color-border)"
                strokeDasharray="4 4"
                strokeWidth="1"
                opacity={0.6}
              />
            );
          })}

          {/* Income Area Fill */}
          <path d={incomeArea} fill="url(#incomeGrad)" />

          {/* Income Line */}
          <path
            d={incomePath}
            fill="none"
            stroke="var(--color-accent)"
            strokeWidth="2.5"
            strokeLinecap="round"
          />

          {/* Expense Line */}
          <path
            d={expensePath}
            fill="none"
            stroke="var(--color-chart-2)"
            strokeWidth="2"
            strokeDasharray="4 4"
            strokeLinecap="round"
          />

          {/* Interactive points & guide line */}
          {points.map((pt, i) => {
            const x = getX(i);
            const yIncome = getY(pt.income);
            const isHovered = hoveredIdx === i || (hoveredIdx === null && i === points.length - 1);

            return (
              <g
                key={i}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredIdx(i)}
                onMouseLeave={() => setHoveredIdx(null)}
              >
                {/* Hit area */}
                <rect x={x - 20} y={0} width={40} height={height} fill="transparent" />

                {isHovered && (
                  <line
                    x1={x}
                    y1={padY}
                    x2={x}
                    y2={height - padY}
                    stroke="var(--color-border-strong)"
                    strokeWidth="1"
                  />
                )}

                {/* Point circle */}
                <circle
                  cx={x}
                  y={yIncome}
                  r={isHovered ? 5 : 3.5}
                  fill="var(--color-card)"
                  stroke="var(--color-accent)"
                  strokeWidth="2.5"
                  className="transition-all"
                />
              </g>
            );
          })}
        </svg>

        {/* X Axis Labels */}
        <div className="flex justify-between px-8 pt-2 text-[11px] text-muted-foreground font-medium">
          {points.map((p, i) => (
            <span
              key={i}
              className={`${
                hoveredIdx === i || (hoveredIdx === null && i === points.length - 1)
                  ? "text-foreground font-semibold"
                  : ""
              }`}
            >
              {p.label}
            </span>
          ))}
        </div>
      </div>

      {/* Legend */}
      <div className="flex items-center gap-5 pt-4 text-xs">
        <span className="flex items-center gap-2">
          <span className="size-2.5 rounded-full bg-accent" />
          <span className="text-muted-foreground font-medium">Receitas</span>
        </span>
        <span className="flex items-center gap-2">
          <span className="size-2.5 rounded-full bg-chart-2 border border-muted-foreground" />
          <span className="text-muted-foreground font-medium">Despesas</span>
        </span>
      </div>
    </div>
  );
}
