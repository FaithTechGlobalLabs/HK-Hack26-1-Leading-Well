"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";

export function PrayButton({ count, action }: { count: number; action: () => Promise<{ ok?: boolean }> }) {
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
        data-testid="pray-button"
        className="min-h-10 rounded-[8px] bg-paper-deep px-3 text-primary hover:bg-paper-deep/70"
        onClick={() =>
          start(async () => {
            try {
              const res = await action();
              setFailed(res.ok === false);
              router.refresh();
            } catch {
              setFailed(true);
            }
          })
        }
      >
        {t("prayer.iPrayed")} · {count}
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
