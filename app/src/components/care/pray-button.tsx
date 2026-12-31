"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Heart } from "lucide-react";
import { Button } from "@/components/ui/button";

export function PrayButton({
  count,
  action,
}: {
  count: number;
  action: () => Promise<{ ok?: boolean; count?: number }>;
}) {
  const t = useTranslations("care");
  const router = useRouter();
  const [pending, start] = useTransition();
  const [failed, setFailed] = useState(false);
  const [localCount, setLocalCount] = useState<number | null>(null);
  const [prevCount, setPrevCount] = useState(count);
  if (prevCount !== count) {
    setPrevCount(count);
    setLocalCount(null);
  }

  return (
    <span className="inline-flex flex-col gap-1">
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={pending}
        data-testid="pray-button"
        className="min-h-10 rounded-full bg-card px-3.5 text-primary hover:border-primary/40 hover:bg-accent/60"
        onClick={() =>
          start(async () => {
            try {
              const res = await action();
              setFailed(res.ok === false);
              if (res.ok !== false) {
                if (typeof res.count === "number") setLocalCount(res.count);
                router.refresh();
              }
            } catch {
              setFailed(true);
            }
          })
        }
      >
        <Heart className="size-4" aria-hidden />
        <span>
          {t("prayer.reactLabel")} · {localCount ?? count}
        </span>
        <span role="status" aria-live="polite" className="sr-only">
          {pending ? "" : failed ? t("prayError") : ""}
        </span>
      </Button>
      {failed && (
        <span role="alert" className="text-compact text-destructive">
          {t("prayError")}
        </span>
      )}
    </span>
  );
}
