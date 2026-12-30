"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { confirmOutreachAction } from "@/app/leader/care/actions";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type ErrorCode = "unauthorized" | "forbidden" | "not_confirmable" | "failed";

export function OutreachConfirmButton({
  evidenceId,
  outreachConfirmedAt,
  crisis = false,
  className,
}: {
  evidenceId: string;
  outreachConfirmedAt?: string | null;
  crisis?: boolean;
  className?: string;
}) {
  const t = useTranslations("leader");
  const router = useRouter();
  const [localConfirmed, setLocalConfirmed] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ErrorCode | null>(null);
  const inFlight = useRef(false);
  const [, startTransition] = useTransition();

  const confirmed = outreachConfirmedAt || localConfirmed;

  if (confirmed) {
    return (
      <p
        role="status"
        className={cn("text-compact font-medium text-primary", className)}
        data-testid={`outreach-confirmed-${evidenceId}`}
      >
        {t("confirmConfirmed")}
      </p>
    );
  }

  const errorText =
    error === "unauthorized"
      ? t("confirmErrUnauthorized")
      : error === "forbidden"
        ? t("confirmErrForbidden")
        : error === "not_confirmable"
          ? t("confirmErrNotConfirmable")
          : t("confirmErrFailed");

  return (
    <div className={cn("flex flex-col items-start gap-1", className)}>
      <Button
        type="button"
        variant="outline"
        size="sm"
        data-testid={`outreach-confirm-${evidenceId}`}
        disabled={busy}
        aria-busy={busy}
        onClick={() => {
          if (inFlight.current) return;
          inFlight.current = true;
          setBusy(true);
          setError(null);
          startTransition(async () => {
            try {
              const res = await confirmOutreachAction(evidenceId);
              if (res.ok) {
                setLocalConfirmed(res.outreachConfirmedAt);
                router.refresh();
              } else {
                setError(res.error);
              }
            } catch {
              setError("failed");
            } finally {
              inFlight.current = false;
              setBusy(false);
            }
          });
        }}
      >
        {crisis ? t("confirmLogOutreach") : t("confirmOutreach")}
      </Button>
      {error && (
        <p role="alert" className="text-compact text-destructive" data-testid={`outreach-confirm-error-${evidenceId}`}>
          {errorText}
        </p>
      )}
    </div>
  );
}
