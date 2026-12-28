import * as React from "react";
import { cn } from "@/lib/utils";

export type StatStripItem = { label: React.ReactNode; value: React.ReactNode; hint?: React.ReactNode };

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
            <div key={i} className="rounded-[10px] bg-paper-deep/70 p-3">
              <dt className="text-compact text-ink-soft">{item.label}</dt>
              <dd className="font-display text-title font-semibold text-ink tabular-nums">{item.value}</dd>
              {item.hint && <dd className="mt-0.5 text-compact text-ink-soft">{item.hint}</dd>}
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
      <dl className={cn("grid gap-px overflow-hidden rounded-[14px] bg-rule ring-1 ring-rule", columnsClass(columns))}>
        {items.map((item, i) => (
          <div key={i} className={cn("bg-card px-4 py-4", i === items.length - 1 && lastCellSpan)}>
            <dt className="text-compact text-ink-soft">{item.label}</dt>
            <dd className="mt-1 font-display text-heading font-semibold text-ink tabular-nums">{item.value}</dd>
            {item.hint && <dd className="mt-0.5 text-compact text-ink-soft">{item.hint}</dd>}
          </div>
        ))}
      </dl>
    </div>
  );
}
