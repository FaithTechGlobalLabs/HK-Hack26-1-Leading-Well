"use client";

import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@openuidev/react-ui";
import { HubImportForm } from "./import-form";

/** One data source row built on OpenUI's Accordion: summary stays visible, upload panel expands on demand. */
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
  return (
    <Accordion type="multiple" defaultValue={defaultOpen ? [testId] : []} variant="clear">
      <AccordionItem
        value={testId}
        data-testid={testId}
        className="rounded-[18px] bg-card ring-1 ring-black/[0.04] shadow-[0_1px_2px_rgba(16,24,40,0.05),0_14px_34px_-16px_rgba(16,24,40,0.32)] dark:ring-white/[0.07]"
      >
        <AccordionTrigger
          className="!px-4 !py-4"
          text={
            <span className="flex min-w-0 flex-1 flex-wrap items-center gap-3 text-left">
              <span aria-hidden className={`grid size-10 shrink-0 place-items-center rounded-[10px] ${tone}`}>
                {icon}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-display text-title font-semibold text-ink">{title}</span>
                <span className="block text-body font-normal text-ink-soft">{hint}</span>
              </span>
              <span className="hidden shrink-0 text-compact font-normal tabular-nums text-ink-soft sm:block">{meta}</span>
            </span>
          }
        />
        <AccordionContent className="!px-4 !pb-4">
          <div className="flex flex-col gap-3 border-t border-rule/70 pt-3">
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
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}
