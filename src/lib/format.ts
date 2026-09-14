import type { Transaction, TxStatus } from "./types";

export const brl = (v: number) =>
  new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    maximumFractionDigits: 0,
  }).format(v);

export const brlExact = (v: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(v);

export const shortDate = (d: string) =>
  new Date(d.length <= 10 ? `${d}T12:00:00` : d).toLocaleDateString("pt-BR", {
    day: "numeric",
    month: "short",
  });

export const fullDate = (d: string) =>
  new Date(d.length <= 10 ? `${d}T12:00:00` : d).toLocaleDateString("pt-BR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

export function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.round(diff / 60000);
  if (min < 1) return "agora mesmo";
  if (min < 60) return `há ${min}m`;
  const h = Math.round(min / 60);
  if (h < 24) return `há ${h}h`;
  const d = Math.round(h / 24);
  if (d === 1) return "ontem";
  if (d < 30) return `há ${d}d`;
  return `há ${Math.round(d / 30)} meses`;
}

export const daysUntil = (d: string) =>
  Math.ceil((new Date(`${d.slice(0, 10)}T12:00:00`).getTime() - Date.now()) / 86400000);

export const initials = (name: string) =>
  name
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

export const todayISO = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

export function effectiveTransactionStatus(
  transaction: Pick<Transaction, "type" | "status" | "dueDate">,
  today = todayISO(),
): TxStatus {
  if (transaction.status === "paid") return "paid";
  if (
    transaction.type === "income" &&
    (transaction.status === "overdue" ||
      Boolean(transaction.dueDate && transaction.dueDate < today))
  ) {
    return "overdue";
  }
  return transaction.status;
}
