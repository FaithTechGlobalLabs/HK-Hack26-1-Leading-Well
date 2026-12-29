import * as React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

export function PageMasthead({
  back,
  title,
  lede,
  actions,
  icon,
  tone,
  testId,
  className,
}: {
  back?: { href: string; label: string };
  title: React.ReactNode;
  lede?: React.ReactNode;
  actions?: React.ReactNode;
  icon?: React.ReactNode;
  tone?: string;
  testId?: string;
  className?: string;
}) {
  return (
    <header className={cn("page-enter border-b border-rule pb-5", className)} data-testid={testId}>

      {back && (
        <Link
          href={back.href}
          className="mb-2 inline-flex min-h-6 items-center gap-1 text-body text-ink-soft transition-colors duration-150 hover:text-ink hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <span aria-hidden>←</span> {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          {icon && (
            <span
              aria-hidden
              className={cn(
                "mt-1 grid size-11 shrink-0 place-items-center rounded-[12px] text-white shadow-[0_4px_12px_oklch(0.55_0.21_263/0.28)]",
                tone ?? "bg-gradient-to-br from-primary to-[oklch(0.6_0.19_292)]",
              )}
            >
              {icon}
            </span>
          )}
          <div className="min-w-0">
            <h1 className="font-display text-fluid-masthead text-balance font-bold tracking-[-0.03em] text-ink [overflow-wrap:anywhere]">{title}</h1>
            {lede && <div className="mt-1.5 max-w-prose text-pretty text-body text-ink-soft">{lede}</div>}
          </div>
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </header>
  );
}
