export const brl = (v: number) =>
  new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    maximumFractionDigits: 0,
  }).format(v);

export const brlExact = (v: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(v);

export const shortDate = (d: string) =>
  new Date(d.length <= 10 ? `${d}T12:00:00` : d).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });

export const fullDate = (d: string) =>
  new Date(d.length <= 10 ? `${d}T12:00:00` : d).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });

export function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.round(diff / 60000);
  if (min < 1) return "just now";
  if (min < 60) return `${min}m ago`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  if (d === 1) return "yesterday";
  if (d < 30) return `${d}d ago`;
  return `${Math.round(d / 30)}mo ago`;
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

export const todayISO = () => new Date().toISOString().slice(0, 10);
