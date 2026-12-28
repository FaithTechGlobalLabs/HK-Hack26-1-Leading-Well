"use client";

import { useActionState, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import type { ActionState } from "./action-form";

/** Client island for creating a reach-out follow-up without copying the prayer body. */
export function ReachOut({
  action,
  prayerId,
}: {
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  prayerId: string;
}) {
  const t = useTranslations("leaderHub");
  const tc = useTranslations("common");
  const [state, formAction, pending] = useActionState(action, {});
  const [dueAt, setDueAt] = useState("");

  if (state.ok) {
    return (
      <p
        role="status"
        className="mt-1 text-body font-medium text-primary"
        data-testid={`reach-out-created-${prayerId}`}
      >
        {t("reachOutDone")}
      </p>
    );
  }

  return (
    <form
      action={formAction}
      className="mt-1 flex flex-col gap-2"
      data-testid={`prayer-reach-out-${prayerId}`}
    >
      <Label htmlFor={`reach-out-due-${prayerId}`}>{t("followUpDue")}</Label>
      <div className="flex flex-wrap items-end gap-2">
        <Input
          id={`reach-out-due-${prayerId}`}
          name="due_at"
          type="date"
          required
          value={dueAt}
          onChange={(e) => setDueAt(e.target.value)}
          className="w-auto"
        />
        <Button type="submit" variant="outline" size="sm" disabled={pending} aria-busy={pending}>
          {pending ? t("reachOutPending") : t("reachOutSubmit")}
        </Button>
      </div>
      {state.error && (
        <p role="alert" className="text-body text-destructive">
          {state.error === "unavailable" ? tc("formErrorUnavailable") : tc("formError")}
        </p>
      )}
    </form>
  );
}
