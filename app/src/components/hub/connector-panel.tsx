"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { HubImportForm } from "./import-form";

export function ConnectorPanel({
  testId,
  title,
  hint,
  icon,
  tone,
  meta,
  templateHref,
  templateLabel,
  fieldsLabel,
  required,
  defaultOpen = false,
  connectorId,
}: {
  testId: string;
  title: string;
  hint: string;
  icon: React.ReactNode;
  tone: string;
  meta: string;
  templateHref: string;
  templateLabel: string;
  fieldsLabel: string;
  required: string;
  defaultOpen?: boolean;
  connectorId: string;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const panelId = `${testId}-panel`;

  return (
    <section
      data-testid={testId}
      className="rounded-[16px] border border-rule bg-card shadow-[0_1px_2px_rgba(16,24,40,0.04),0_8px_24px_rgba(16,24,40,0.045)]"
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
        className="flex w-full cursor-pointer items-center gap-3 rounded-[16px] p-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <span aria-hidden className={`grid size-10 shrink-0 place-items-center rounded-[10px] ${tone}`}>
          {icon}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-display text-title font-semibold text-ink">{title}</span>
          <span className="block text-body text-ink-soft">{hint}</span>
        </span>
        <span className="hidden shrink-0 text-compact tabular-nums text-ink-soft sm:block">{meta}</span>
        <ChevronDown
          className={`size-4 shrink-0 text-ink-soft transition-transform duration-200 ${open ? "rotate-180" : ""}`}
          aria-hidden
        />
      </button>
      {open && (
        <div id={panelId} className="flex flex-col gap-3 border-t border-rule/70 p-4">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-compact">
            <a
              className="inline-flex min-h-8 items-center font-medium text-primary underline-offset-4 hover:underline"
              href={templateHref}
              download
            >
              {templateLabel}
            </a>
            <span className="tabular-nums text-ink-soft sm:hidden">{meta}</span>
            <details className="text-compact text-ink-soft">
              <summary className="inline-flex min-h-8 cursor-pointer items-center gap-1.5 py-1 [&::-webkit-details-marker]:hidden">
                {fieldsLabel}
                <span aria-hidden>⌄</span>
              </summary>
              <p className="mt-1 rounded-[8px] bg-paper-deep px-2.5 py-1.5">
                <code className="break-all">{required}</code>
              </p>
            </details>
          </div>
          <HubImportForm connectorId={connectorId} />
        </div>
      )}
    </section>
  );
}
