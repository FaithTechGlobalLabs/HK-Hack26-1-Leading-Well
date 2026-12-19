"use client";

import { useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { setLocaleAction } from "@/i18n/actions";
import { cn } from "@/lib/utils";

export function LanguageToggle({ className }: { className?: string }) {
  const locale = useLocale();
  const t = useTranslations("nav");
  const router = useRouter();
  const [pending, start] = useTransition();
  const choose = (l: string) =>
    start(async () => {
      await setLocaleAction(l);
      router.refresh();
    });
  return (
    <div className={cn("inline-flex shrink-0 rounded-lg border bg-card p-0.5 text-compact", className)} role="group" aria-label={t("language")}>
      {[
        ["en", "EN"],
        ["zh-Hant", "繁中"],
      ].map(([l, label]) => (
        <button
          key={l}
          type="button"
          disabled={pending}
          onClick={() => choose(l)}
          aria-pressed={locale === l}
          className={cn("rounded-md px-2 py-1 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary", locale === l ? "bg-primary text-primary-foreground" : "hover:bg-muted")}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
