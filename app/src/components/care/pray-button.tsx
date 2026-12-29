"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Heart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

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
        variant="outline"
        size="sm"
        disabled={pending}
        aria-pressed={reacted}
        data-testid="pray-button"
        className={cn(
          "min-h-10 rounded-full px-3.5 text-primary",
          reacted ? "heart-pop border-primary/30 bg-accent hover:bg-accent/70" : "bg-card hover:border-primary/40 hover:bg-accent/60",
        )}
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
        <Heart className={cn("size-4", reacted && "fill-current")} aria-hidden />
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
