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
    <div className={cn("inline-flex shrink-0 rounded-[8px] bg-paper-deep p-0.5 text-compact ring-1 ring-rule", className)} role="group" aria-label={t("language")}>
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
          className={cn(
            "rounded-[6px] px-2 py-1 whitespace-nowrap transition-colors duration-150 ease-[cubic-bezier(.2,.7,.2,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
            locale === l ? "bg-card font-medium text-primary shadow-[0_1px_2px_rgba(16,24,40,0.1)]" : "text-ink-soft hover:text-ink",
          )}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
