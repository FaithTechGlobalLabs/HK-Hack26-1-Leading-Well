"use client";

import { useRef, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { createWeeklyGuidedFollowUpAction, confirmOutreachAction } from "@/app/leader/care/actions";
import { CopyButton } from "@/components/copy-button";
import { Button } from "@/components/ui/button";
import type { Signal } from "@/lib/care/types";

export type WeeklyActionItem =
  | { kind: "follow_up"; id: string; outreachConfirmedAt: string | null }
  | { kind: "support_request"; id: string }
  | { kind: "signal"; code: Signal["code"] };

export function WeeklyItemActions({
  groupId,
  item,
  script,
}: {
  groupId: string;
  item: WeeklyActionItem;
  script: string;
}) {
  const t = useTranslations("leader");
  const tc = useTranslations("common");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [localConfirmed, setLocalConfirmed] = useState<string | null>(null);
  const [created, setCreated] = useState(false);
  const inFlight = useRef(false);
  const [, startTransition] = useTransition();

  const suffix =
    item.kind === "follow_up"
      ? `follow_up-${item.id}`
      : item.kind === "support_request"
        ? `support-${item.id}`
        : `signal-${item.code}`;

  const confirmed = item.kind === "follow_up" ? (localConfirmed ?? item.outreachConfirmedAt) : null;

  function confirmOutreach() {
    if (item.kind !== "follow_up" || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError(null);
    startTransition(async () => {
      try {
        const res = await confirmOutreachAction(item.id);
        if (res.ok) {
          setLocalConfirmed(res.outreachConfirmedAt);
        } else {
          setError(
            res.error === "unauthorized"
              ? t("confirmErrUnauthorized")
              : res.error === "forbidden"
                ? t("confirmErrForbidden")
                : res.error === "not_confirmable"
                  ? t("confirmErrNotConfirmable")
                  : t("confirmErrFailed"),
          );
        }
      } catch {
        setError(t("confirmErrFailed"));
      } finally {
        inFlight.current = false;
        setBusy(false);
      }
    });
  }

  function createGuidedFollowUp() {
    if (item.kind === "follow_up" || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError(null);
    const payload =
      item.kind === "signal"
        ? { groupId, itemKey: `signal:${item.code}`, kind: "signal" as const, code: item.code }
        : { groupId, itemKey: `support:${item.id}`, kind: "support_request" as const };
    startTransition(async () => {
      try {
        const res = await createWeeklyGuidedFollowUpAction(payload);
        if (res.ok) setCreated(true);
        else setError(t("guidedCreateFailed"));
      } catch {
        setError(t("guidedCreateFailed"));
      } finally {
        inFlight.current = false;
        setBusy(false);
      }
    });
  }

  return (
    <div className="mt-2 flex flex-col items-start gap-2">
      <div className="flex flex-wrap items-center gap-2">
        {item.kind === "follow_up" ? (
          confirmed ? (
            <p
              role="status"
              className="text-compact font-medium text-primary"
              data-testid={`weekly-outreach-confirmed-${item.id}`}
            >
              {t("confirmConfirmed")}
            </p>
          ) : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              data-testid={`weekly-confirm-${item.id}`}
              disabled={busy}
              aria-busy={busy}
              onClick={confirmOutreach}
            >
              {t("confirmOutreach")}
            </Button>
          )
        ) : created ? (
          <p
            role="status"
            className="text-compact font-medium text-primary"
            data-testid={`weekly-guided-created-${suffix}`}
          >
            {t("guidedCreated")}
          </p>
        ) : (
          <Button
            type="button"
            variant="outline"
            size="sm"
            data-testid={`weekly-guided-create-${suffix}`}
            disabled={busy}
            aria-busy={busy}
            onClick={createGuidedFollowUp}
          >
            {t("guidedCreateLabel")}
          </Button>
        )}
        {error && (
          <p role="alert" className="text-compact text-destructive">
            {error}
          </p>
        )}
      </div>
      <details data-testid={`weekly-script-${suffix}`} className="w-full text-compact">
        <summary className="cursor-pointer select-none py-1.5 font-medium text-primary">{t("outreachScriptLabel")}</summary>
        <div className="mt-2 flex flex-col items-start gap-2">
          <p className="text-compact text-ink">{script}</p>
          <CopyButton
            value={script}
            label={t("outreachScriptCopy")}
            copiedLabel={tc("copied")}
            failedLabel={tc("copyFailed")}
            textareaLabel={tc("copyText")}
            testId={`weekly-script-copy-${suffix}`}
          />
        </div>
      </details>
    </div>
  );
}
