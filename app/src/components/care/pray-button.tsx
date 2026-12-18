"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";

export function PrayButton({ count, action }: { count: number; action: () => Promise<unknown> }) {
  const t = useTranslations("care");
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={pending}
      data-testid="pray-button"
      onClick={() =>
        start(async () => {
          await action();
          router.refresh();
        })
      }
    >
      {t("prayer.iPrayed")} · {count}
    </Button>
  );
}
