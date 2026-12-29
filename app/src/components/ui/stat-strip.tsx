import * as React from "react";
import { cn } from "@/lib/utils";

export type StatStripItem = { label: React.ReactNode; value: React.ReactNode; hint?: React.ReactNode; icon?: React.ReactNode; tone?: string };

function columnsClass(columns: number | undefined) {
  if (columns === 5) return "grid-cols-2 @md:grid-cols-5";
  if (columns === 3) return "grid-cols-1 @sm:grid-cols-3";
  if (columns === 2) return "grid-cols-1 @sm:grid-cols-2";
  return "grid-cols-2 @md:grid-cols-4";
}

/** Numeric summary strip for staff workbenches, or border-free wells inside restricted panels. */
export function StatStrip({
  items,
  columns,
  variant = "strip",
  className,
}: {
  items: StatStripItem[];
  columns?: number;
  variant?: "strip" | "wells";
  className?: string;
}) {
  if (variant === "wells") {
    const wellCols =
      columns === 4
        ? "grid-cols-1 @sm:grid-cols-2 @2xl:grid-cols-4"
        : columns === 3
          ? "grid-cols-1 @sm:grid-cols-3"
          : "grid-cols-2 @md:grid-cols-3";
    return (
      <div className={cn("@container w-full", className)}>
        <dl className={cn("grid gap-3", wellCols)}>
          {items.map((item, i) => (
            <div
              key={i}
              className="flex items-start justify-between gap-2 rounded-[12px] bg-card p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)] ring-1 ring-rule"
            >
              <div className="min-w-0">
                <dt className="text-compact text-ink-soft">{item.label}</dt>
                <dd className="mt-1 font-display text-display font-semibold tracking-[-0.03em] text-ink tabular-nums">
                  {item.value}
                </dd>
                {item.hint && <dd className="mt-0.5 text-compact text-ink-soft">{item.hint}</dd>}
              </div>
              {item.icon && (
                <span
                  aria-hidden
                  className={`grid size-8 shrink-0 place-items-center rounded-[8px] ${item.tone ?? "bg-accent text-primary"}`}
                >
                  {item.icon}
                </span>
              )}
            </div>
          ))}
        </dl>
      </div>
    );
  }
  const mobileTwoCols = columns === 5 || columns === undefined;
  const lastCellSpan = mobileTwoCols && items.length % 2 === 1 ? "col-span-2 @md:col-span-1" : undefined;
  return (
    <div className={cn("@container w-full", className)}>
      <dl className={cn("grid gap-px overflow-hidden rounded-[12px] bg-rule ring-1 ring-rule", columnsClass(columns))}>
        {items.map((item, i) => (
          <div key={i} className={cn("bg-card px-4 py-4", i === items.length - 1 && lastCellSpan)}>
            <dt className="text-compact text-ink-soft">{item.label}</dt>
            <dd className="mt-1 font-display text-[2.25rem] leading-none font-semibold tracking-[-0.03em] text-ink tabular-nums">{item.value}</dd>
            {item.hint && <dd className="mt-0.5 text-compact text-ink-soft">{item.hint}</dd>}
          </div>
        ))}
      </dl>
    </div>
  );
}
