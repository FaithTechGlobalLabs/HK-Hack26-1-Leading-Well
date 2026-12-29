"use client";

import * as React from "react";
import { useActionState, useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { Button, type ButtonProps } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface ActionState {
  ok?: boolean;
  error?: string;
  values?: Record<string, string>;
}

/** Staff form that keeps typed values and announces failures instead of resetting silently. */
export function ActionForm({
  action,
  children,
  submitLabel,
  pendingLabel,
  submitAriaLabel,
  variant = "default",
  size = "default",
  className,
  submitClassName,
  testId,
  submitTestId,
  inline = false,
}: {
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  children: React.ReactNode;
  submitLabel: React.ReactNode;
  pendingLabel?: React.ReactNode;
  submitAriaLabel?: string;
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
  className?: string;
  submitClassName?: string;
  testId?: string;
  submitTestId?: string;
  inline?: boolean;
}) {
  const t = useTranslations("common");
  const [state, formAction, pending] = useActionState(action, {});
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (!state.error || !state.values || !formRef.current) return;
    for (const [name, value] of Object.entries(state.values)) {
      const el = formRef.current.elements.namedItem(name);
      if (el instanceof HTMLInputElement && el.type === "checkbox") el.checked = value === "on";
      else if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) el.value = value;
    }
  }, [state]);
  return (
    <form ref={formRef} action={formAction} className={cn(inline ? undefined : "flex flex-col gap-2", className)} data-testid={testId}>
      {children}
      <div className={cn(inline ? "contents" : "flex flex-wrap items-start gap-3")}>
        <Button
          type="submit"
          variant={variant}
          size={size}
          disabled={pending}
          aria-busy={pending}
          aria-label={submitAriaLabel}
          title={submitAriaLabel}
          className={submitClassName}
          data-testid={submitTestId}
        >
          {pending ? (pendingLabel ?? submitLabel) : submitLabel}
        </Button>
        {state.error && (
          <p role="alert" className="text-body text-destructive">
            {state.error === "unavailable" ? t("formErrorUnavailable") : t("formError")}
          </p>
        )}
      </div>
    </form>
  );
}

/** Single-button staff action with an inline alert when it fails. */
export function ActionButton({
  action,
  label,
  pendingLabel,
  variant = "outline",
  size = "sm",
  testId,
  disabled,
  children,
}: {
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  label: React.ReactNode;
  pendingLabel?: React.ReactNode;
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
  testId?: string;
  disabled?: boolean;
  children?: React.ReactNode;
}) {
  const t = useTranslations("common");
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form action={formAction} className="inline-flex flex-col gap-1 self-start">
      {children}
      <Button type="submit" variant={variant} size={size} disabled={pending || disabled} aria-busy={pending} data-testid={testId}>
        {pending ? (pendingLabel ?? label) : label}
      </Button>
      {state.error && (
        <p role="alert" className="text-compact text-destructive">
          {state.error === "unavailable" ? t("formErrorUnavailable") : t("formError")}
        </p>
      )}
    </form>
  );
}
