import * as React from "react";
import { cn } from "@/lib/utils";

export function EmptyState({
  icon,
  title,
  hint,
  action,
  tone = "bg-accent text-primary",
  compact = false,
  className,
}: {
  icon: React.ReactNode;
  title: React.ReactNode;
  hint?: React.ReactNode;
  action?: React.ReactNode;
  tone?: string;
  compact?: boolean;
  className?: string;
}) {
  if (compact) {
    return (
      <div
        className={cn(
          "relative flex flex-wrap items-center gap-3 overflow-hidden rounded-[14px] bg-gradient-to-r from-paper-deep/80 via-card to-card p-4 ring-1 ring-rule",
          className,
        )}
      >
        <span aria-hidden className="pointer-events-none absolute -top-8 -right-6 size-24 rounded-full bg-accent/70 blur-2xl" />
        <span
          aria-hidden
          className={cn("relative grid size-10 shrink-0 place-items-center rounded-[10px] shadow-[0_4px_10px_rgba(16,24,40,0.08)]", tone)}
        >
          {icon}
        </span>
        <div className="relative min-w-0 flex-1">
          <p className="text-body font-semibold text-ink">{title}</p>
          {hint && <p className="mt-0.5 text-compact text-ink-soft">{hint}</p>}
        </div>
        {action}
      </div>
    );
  }
  return (
    <div
      className={cn(
        "relative flex flex-col items-center gap-2 overflow-hidden rounded-[12px] bg-gradient-to-b from-paper-deep/70 to-card px-4 py-8 text-center ring-1 ring-rule/70",
        className,
      )}
    >
      <span aria-hidden className="pointer-events-none absolute -top-10 left-1/2 size-32 -translate-x-1/2 rounded-full bg-accent/70 blur-2xl" />
      <span
        aria-hidden
        className={cn("relative grid size-12 place-items-center rounded-[14px] shadow-[0_6px_14px_rgba(16,24,40,0.1)]", tone)}
      >
        {icon}
      </span>
      <p className="relative mt-1 text-body font-semibold text-ink">{title}</p>
      {hint && <p className="relative max-w-xs text-compact text-ink-soft">{hint}</p>}
      {action && <div className="relative mt-2">{action}</div>}
    </div>
  );
}
