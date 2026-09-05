import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { initials } from "@/lib/format";
import type { Priority, ProjectStatus, TaskStatus, TxStatus } from "@/lib/types";

export function Panel({
  className,
  children,
  hover,
  ...rest
}: React.HTMLAttributes<HTMLDivElement> & { hover?: boolean }) {
  return (
    <div className={cn("surface-card", hover && "card-hover", className)} {...rest}>
      {children}
    </div>
  );
}

export function SectionHeader({
  title,
  meta,
  action,
  className,
}: {
  title: string;
  meta?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex items-start justify-between gap-4", className)}>
      <div>
        <h2 className="text-[15px] font-semibold tracking-tight">{title}</h2>
        {meta ? <p className="metadata mt-0.5">{meta}</p> : null}
      </div>
      {action}
    </div>
  );
}

const statusTone: Record<string, string> = {
  neutral: "bg-secondary text-secondary-foreground",
  accent: "bg-accent-soft text-accent",
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
  danger: "bg-danger-soft text-danger",
};

export function Pill({
  children,
  tone = "neutral",
  dot,
  className,
}: {
  children: ReactNode;
  tone?: keyof typeof statusTone;
  dot?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium leading-none",
        statusTone[tone],
        className,
      )}
    >
      {dot ? <span className="size-1.5 rounded-full bg-current opacity-80" /> : null}
      {children}
    </span>
  );
}

export const projectStatusMeta: Record<
  ProjectStatus,
  { label: string; tone: keyof typeof statusTone }
> = {
  planning: { label: "Planejamento", tone: "neutral" },
  in_progress: { label: "Em andamento", tone: "success" },
  review: { label: "Em revisão", tone: "warning" },
  blocked: { label: "Bloqueado", tone: "danger" },
  completed: { label: "Concluído", tone: "accent" },
};

export const taskStatusMeta: Record<TaskStatus, { label: string; tone: keyof typeof statusTone }> =
  {
    backlog: { label: "Backlog", tone: "neutral" },
    todo: { label: "A fazer", tone: "neutral" },
    in_progress: { label: "Em andamento", tone: "success" },
    review: { label: "Em revisão", tone: "warning" },
    done: { label: "Concluída", tone: "accent" },
  };

export const txStatusMeta: Record<TxStatus, { label: string; tone: keyof typeof statusTone }> = {
  paid: { label: "Pago", tone: "success" },
  pending: { label: "A vencer", tone: "warning" },
  overdue: { label: "Atrasado", tone: "danger" },
};

export const priorityMeta: Record<Priority, { label: string; className: string }> = {
  low: { label: "Baixa", className: "text-muted-foreground" },
  medium: { label: "Média", className: "text-warning" },
  high: { label: "Alta", className: "text-danger" },
};

export function PriorityDot({ priority }: { priority: Priority }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 text-[11px]",
        priorityMeta[priority].className,
      )}
    >
      <span className="size-1.5 rounded-full bg-current" />
      {priorityMeta[priority].label}
    </span>
  );
}

export function Progress({ value, className }: { value: number; className?: string }) {
  return (
    <div className={cn("h-1.5 w-full overflow-hidden rounded-full bg-secondary", className)}>
      <div
        className="h-full rounded-full bg-accent transition-[width] duration-500 ease-out"
        style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
      />
    </div>
  );
}

export function Monogram({
  name,
  className,
  size = "md",
}: {
  name: string;
  className?: string;
  size?: "sm" | "md" | "lg";
}) {
  const sizes = {
    sm: "size-6 text-[10px]",
    md: "size-9 text-xs",
    lg: "size-14 text-base",
  };
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full bg-ink font-semibold text-ink-foreground",
        sizes[size],
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}

export function AvatarStack({ members }: { members: string[] }) {
  return (
    <div className="flex -space-x-2">
      {members.slice(0, 3).map((m) => (
        <span
          key={m}
          className="relative inline-flex size-6 items-center justify-center overflow-hidden rounded-full border border-card bg-secondary text-[10px] font-semibold text-secondary-foreground"
        >
          {m === "RS" ? (
            <img
              src="/avatars/user-avatar.jpg"
              alt="RS"
              className="size-full object-cover"
              onError={(e) => {
                (e.currentTarget as HTMLElement).style.display = "none";
              }}
            />
          ) : null}
          <span
            className={m === "RS" ? "absolute inset-0 -z-10 flex items-center justify-center" : ""}
          >
            {m}
          </span>
        </span>
      ))}
      {members.length > 3 ? (
        <span className="inline-flex size-6 items-center justify-center rounded-full border border-card bg-ink text-[10px] font-semibold text-ink-foreground">
          +{members.length - 3}
        </span>
      ) : null}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: string;
  description: string;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
      {icon ? (
        <div className="mb-4 flex size-11 items-center justify-center rounded-2xl border border-border bg-surface-muted text-muted-foreground">
          {icon}
        </div>
      ) : null}
      <p className="text-[15px] font-semibold">{title}</p>
      <p className="metadata mt-1 max-w-xs">{description}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow ? (
          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
            {eyebrow}
          </p>
        ) : null}
        <h1 className="mt-1.5 text-[28px] font-semibold tracking-[-0.03em] md:text-[34px]">
          {title}
        </h1>
        {description ? <p className="mt-1 text-sm text-muted-foreground">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}
