"use client";

import { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { ArrowUpRight, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Hong Kong support lines shown after the survey (prominently when a crisis is detected). */
export const HELPLINES = [
  { name_en: "The Samaritan Befrienders Hong Kong (24h)", name_zh: "香港撒瑪利亞防止自殺會（24 小時）", phone: "2389 2222" },
  { name_en: "The Samaritans Hong Kong (24h, multilingual)", name_zh: "撒瑪利亞會（24 小時，多種語言）", phone: "2896 0000" },
  { name_en: "Suicide Prevention Services (24h)", name_zh: "生命熱線（24 小時）", phone: "2382 0000" },
  { name_en: "Emergency services", name_zh: "緊急服務", phone: "999" },
];

export type SurveyResult = {
  ok: boolean;
  crisis: boolean;
  reason: "closed" | "invalid" | "error" | null;
};

export function CrisisResources({ prominent, locale, failed = false }: { prominent: boolean; locale: string; failed?: boolean }) {
  const t = useTranslations("survey");
  const zh = locale.startsWith("zh");
  const title = failed ? t("failedHelpTitle") : prominent ? t("crisisTitle") : t("supportTitle");
  const body = failed || !prominent ? t("supportBody") : t("crisisBody");
  return (
    <div
      role={prominent ? "alert" : undefined}
      data-testid={prominent ? "crisis-resources" : "support-resources"}
      className={
        prominent
          ? "rounded-[12px] bg-crisis-wash p-4 ring-1 ring-crisis/40"
          : "rounded-[14px] bg-card p-3 shadow-[0_1px_2px_rgba(16,24,40,0.05),0_10px_30px_-14px_rgba(16,24,40,0.28)] ring-1 ring-crisis/15 sm:p-3.5"
      }
    >
      {prominent ? (
        <h2 className="font-display text-title font-semibold text-ink">{title}</h2>
      ) : (
        <p className="flex items-center gap-2 font-display text-compact font-semibold text-ink">
          <span aria-hidden className="size-1.5 rounded-full bg-crisis" />
          {title}
        </p>
      )}
      <p className={prominent || failed ? "mt-1 text-body text-ink" : "mt-0.5 text-compact text-ink-soft"}>{body}</p>
      <ul className={prominent || failed ? "mt-3 flex flex-col gap-2" : "mt-2 flex flex-col gap-1"}>
        {HELPLINES.map((h) => (
          <li key={h.phone}>
            <a
              href={`tel:${h.phone.replace(/\s/g, "")}`}
              className={
                prominent || failed
                  ? "flex min-h-7 flex-wrap items-center gap-2 py-1 text-body"
                  : "grid min-h-6 grid-cols-[auto_minmax(0,1fr)] items-center gap-2 text-compact"
              }
            >
              {prominent || failed ? (
                <>
                  <Phone className="size-4 shrink-0 text-crisis" aria-hidden />
                  <span className="shrink-0 font-medium whitespace-nowrap tabular-nums text-primary">{h.phone}</span>
                </>
              ) : (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-crisis-wash px-2 py-0.5 font-medium whitespace-nowrap tabular-nums text-crisis ring-1 ring-crisis/15">
                  <Phone className="size-3" aria-hidden />
                  {h.phone}
                </span>
              )}
              <span className={`min-w-0 [overflow-wrap:anywhere] text-ink-soft ${prominent || failed ? "hover:underline" : "hover:text-ink"}`}>
                {zh ? h.name_zh : h.name_en}
              </span>
            </a>
          </li>
        ))}
        <li className={prominent || failed ? "text-body" : "text-compact"}>
          <a
            href="https://www.openup.hk"
            target="_blank"
            rel="noreferrer"
            className={
              prominent || failed
                ? "text-primary underline underline-offset-2"
                : "inline-flex min-h-6 max-w-full flex-wrap items-center gap-1 rounded-full bg-accent px-2.5 py-0.5 text-compact font-medium text-primary hover:bg-accent/70"
            }
          >
            {zh ? "Open Up：WhatsApp 9101 2012" : "Open Up · WhatsApp 9101 2012"}
            {!(prominent || failed) && <ArrowUpRight className="size-3" aria-hidden />}
          </a>
        </li>
      </ul>
    </div>
  );
}

export function SurveyOutcome({
  result,
  locale,
  onRetry,
}: {
  result: SurveyResult;
  locale: string;
  onRetry?: () => void;
}) {
  const t = useTranslations("survey");
  const containerRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    containerRef.current?.focus();
  }, [result]);
  if (result.ok) {
    return (
      <div
        ref={containerRef}
        tabIndex={-1}
        role="status"
        aria-live="polite"
        className="mx-auto flex w-full max-w-[600px] flex-col gap-4 px-4 py-10 focus:outline-none"
        data-testid="survey-thanks"
      >
        <h1 className="sr-only">{t("thanksTitle")}</h1>
        {result.crisis && <CrisisResources prominent locale={locale} />}
        <h2 className="font-display text-heading font-semibold text-ink" data-testid="survey-thanks-title">
          {t("thanksTitle")}
        </h2>
        <p className="text-prose leading-relaxed text-ink-soft">{t("thanksBody")}</p>
        {!result.crisis && <CrisisResources prominent={false} locale={locale} />}
      </div>
    );
  }
  const message = result.reason === "closed" ? t("errorClosed") : t("errorInvalid");
  return (
    <div
      ref={containerRef}
      tabIndex={-1}
      className="mx-auto flex w-full max-w-[600px] flex-col gap-4 px-4 py-10 focus:outline-none"
      data-testid="survey-error"
    >
      <h1 className="sr-only">{t("errorTitle")}</h1>
      <CrisisResources prominent failed locale={locale} />
      <p role="alert" className="text-body text-destructive" data-testid="survey-error-message">
        {message}
      </p>
      {onRetry && (
        <Button type="button" variant="outline" onClick={onRetry} data-testid="survey-retry">
          {t("tryAgain")}
        </Button>
      )}
    </div>
  );
}
