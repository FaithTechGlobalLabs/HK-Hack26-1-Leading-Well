"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";

export function PrayButton({
  count,
  reacted,
  seenCount,
  action,
}: {
  count: number;
  reacted: boolean;
  seenCount?: number;
  action: () => Promise<{ ok?: boolean; reacted?: boolean; count?: number }>;
}) {
  const t = useTranslations("care");
  const router = useRouter();
  const [pending, start] = useTransition();
  const [failed, setFailed] = useState(false);

  return (
    <span className="inline-flex flex-col gap-1">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={pending}
        aria-pressed={reacted}
        data-testid="pray-button"
        className={`min-h-10 rounded-[8px] px-3 text-primary ${
          reacted ? "bg-paper-deep ring-1 ring-primary/30 hover:bg-paper-deep/80" : "bg-paper-deep hover:bg-paper-deep/70"
        }`}
        onClick={() =>
          start(async () => {
            try {
              const res = await action();
              setFailed(res.ok === false);
              if (res.ok !== false) router.refresh();
            } catch {
              setFailed(true);
            }
          })
        }
      >
        <span aria-hidden>🙏</span>
        <span>
          {reacted ? t("prayer.reactedLabel") : t("prayer.reactLabel")} · {count}
        </span>
        <span role="status" aria-live="polite" className="sr-only">
          {pending ? "" : failed ? t("prayError") : ""}
        </span>
      </Button>
      {typeof seenCount === "number" && (
        <span data-testid="prayer-seen-count" className="text-compact text-ink-soft">
          {t("prayer.seenCount", { n: seenCount })}
        </span>
      )}
      {failed && (
        <span role="alert" className="text-compact text-destructive">
          {t("prayError")}
        </span>
      )}
    </span>
  );
}
