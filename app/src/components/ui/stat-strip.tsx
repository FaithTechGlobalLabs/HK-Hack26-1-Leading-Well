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
        ? "grid-cols-1 @sm:grid-cols-2 @2xl:grid-cols-[1fr_1fr_1.6fr_1fr]"
        : columns === 3
          ? "grid-cols-1 @sm:grid-cols-3"
          : "grid-cols-2 @md:grid-cols-3";
    return (
      <div className={cn("@container w-full", className)}>
        <dl className={cn("grid gap-3", wellCols)}>
          {items.map((item, i) => (
            <div
              key={i}
              className="pulse-lift flex flex-col gap-1 rounded-[18px] bg-card p-4 shadow-[0_1px_2px_rgba(46,16,101,0.04),0_12px_28px_-18px_rgba(46,16,101,0.3)] ring-1 ring-rule/70"
            >
              <dt className="text-compact text-ink-soft">{item.label}</dt>
              <div className="flex items-center justify-between gap-2">
                <dd className="whitespace-nowrap font-display text-[1.625rem] leading-none font-semibold tracking-[-0.03em] text-ink tabular-nums @sm:text-[2rem]">
                  {item.value}
                </dd>
                {item.icon && (
                  <span
                    aria-hidden
                    className={`grid size-7 shrink-0 place-items-center rounded-[10px] @sm:size-8 ${item.tone ?? "bg-accent text-primary"}`}
                  >
                    {item.icon}
                  </span>
                )}
              </div>
              {item.hint && <dd className="mt-0.5 text-compact text-ink-soft">{item.hint}</dd>}
            </div>
          ))}
        </dl>
      </div>
    );
  }
  const balancedFive = columns === 5 && items.length === 5;
  const lastCellSpan = !balancedFive && (columns === 5 || columns === undefined) && items.length % 2 === 1 ? "col-span-2 @md:col-span-1" : undefined;
  return (
    <div className={cn("@container w-full", className)}>
      <dl
        className={cn(
          "grid gap-2",
          balancedFive ? "grid-cols-6 @md:grid-cols-5" : columnsClass(columns),
        )}
      >
        {items.map((item, i) => (
          <div
            key={i}
            className={cn(
              "pulse-lift min-w-0 rounded-[18px] bg-card px-4 py-4 shadow-[0_1px_2px_rgba(46,16,101,0.04),0_12px_28px_-18px_rgba(46,16,101,0.3)] ring-1 ring-rule/70",
              balancedFive ? (i < 3 ? "col-span-2 @md:col-span-1" : "col-span-3 @md:col-span-1") : i === items.length - 1 && lastCellSpan,
            )}
          >
            <dt className="text-compact text-ink-soft">{item.label}</dt>
            <dd className="mt-1 whitespace-nowrap font-display text-[1.75rem] leading-none font-semibold tracking-[-0.03em] text-ink tabular-nums @md:text-[2.25rem]">
              {item.value}
            </dd>
            {item.hint && <dd className="mt-0.5 text-compact text-ink-soft">{item.hint}</dd>}
          </div>
        ))}
      </dl>
    </div>
  );
}
