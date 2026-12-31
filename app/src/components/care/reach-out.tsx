"use client";

import { useActionState, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import type { ActionState } from "./action-form";

function defaultDueDate(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Hong_Kong" }).format(
    new Date(Date.now() + 48 * 3600 * 1000),
  );
}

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
  const [dueAt, setDueAt] = useState(defaultDueDate);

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
      className="flex flex-wrap items-center gap-2 sm:shrink-0 sm:justify-end"
      data-testid={`prayer-reach-out-${prayerId}`}
    >
      <Label htmlFor={`reach-out-due-${prayerId}`} className="text-compact font-medium text-ink-soft">
        {t("followUpDue")}
      </Label>
      <div className="flex flex-wrap items-center gap-2">
        <Input
          id={`reach-out-due-${prayerId}`}
          name="due_at"
          type="date"
          value={dueAt}
          onChange={(e) => setDueAt(e.target.value)}
          className="h-10 min-h-10 w-auto"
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
