"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import type { FollowUpStatus } from "@/lib/care/types";

export interface StatusActionState {
  ok?: boolean;
  error?: string;
}

export type StatusAction = (prev: StatusActionState, form: FormData) => Promise<StatusActionState>;

export interface FollowUpStatusControlsProps {
  followUpId: string;
  status: FollowUpStatus;
  focusTargetId: string;
  actor: string | null;
  labels: {
    status: Record<FollowUpStatus, string>;
    markContacted: string;
    markDone: string;
    reopen: string;
  };
  actions: {
    contacted: StatusAction;
    done: StatusAction;
    open: StatusAction;
  };
}

export function FollowUpStatusControls({
  followUpId,
  status,
  focusTargetId,
  actor,
  labels,
  actions,
}: FollowUpStatusControlsProps) {
  const t = useTranslations("common");
  const [state, formAction, pending] = useActionState(async (prev: StatusActionState, form: FormData) => {
    const target = String(form.get("status") ?? "");
    const action = target === "contacted" ? actions.contacted : target === "done" ? actions.done : target === "open" ? actions.open : undefined;
    if (!action) return { ok: false, error: "invalid" };
    return action(prev, form);
  }, {});
  const [announcement, setAnnouncement] = useState("");
  const awaitingStatusUpdate = useRef(false);
  const submittedStatus = useRef<FollowUpStatus | null>(null);

  useEffect(() => {
    if (pending) {
      if (!awaitingStatusUpdate.current) {
        awaitingStatusUpdate.current = true;
        submittedStatus.current = status;
      }
      return;
    }
    if (!awaitingStatusUpdate.current) return;
    if (!state.ok) {
      awaitingStatusUpdate.current = false;
      submittedStatus.current = null;
      return;
    }
    if (submittedStatus.current !== null && status === submittedStatus.current) return;
    awaitingStatusUpdate.current = false;
    submittedStatus.current = null;
    document.getElementById(focusTargetId)?.focus();
    setAnnouncement(actor ? `${labels.status[status]} · ${actor}` : labels.status[status]);
  }, [pending, state, status, focusTargetId, actor, labels]);

  const transitions: { target: FollowUpStatus; label: string; testId: string }[] = [];
  if (status === "open") {
    transitions.push({
      target: "contacted",
      label: labels.markContacted,
      testId: `follow-up-mark-contacted-${followUpId}`,
    });
  }
  if (status !== "done") {
    transitions.push({ target: "done", label: labels.markDone, testId: `follow-up-mark-done-${followUpId}` });
  }
  if (status !== "open") {
    transitions.push({ target: "open", label: labels.reopen, testId: `follow-up-reopen-${followUpId}` });
  }

  return (
    <>
      <div className="flex flex-wrap items-start gap-2" data-testid={`follow-up-actions-${followUpId}`}>
        {transitions.map((transition) => (
          <form key={transition.target} action={formAction} className="flex flex-col gap-1">
            <input type="hidden" name="status" value={transition.target} />
            <Button
              type="submit"
              variant="outline"
              size="sm"
              disabled={pending}
              aria-busy={pending}
              data-testid={transition.testId}
            >
              {transition.label}
            </Button>
          </form>
        ))}
        {state.error && (
          <p role="alert" className="text-compact text-destructive">
            {state.error === "unavailable" ? t("formErrorUnavailable") : t("formError")}
          </p>
        )}
      </div>
      <span role="status" aria-live="polite" className="sr-only" data-testid={`follow-up-announce-${followUpId}`}>
        {announcement}
      </span>
    </>
  );
}
