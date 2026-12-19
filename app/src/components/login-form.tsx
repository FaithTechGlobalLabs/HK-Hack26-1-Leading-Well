"use client";

import { useActionState, useState } from "react";
import { useTranslations } from "next-intl";
import { signInWithEmail, type FormState } from "@/app/auth/actions";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

export function LoginForm() {
  const t = useTranslations("landing");
  const [state, action, pending] = useActionState<FormState, FormData>(signInWithEmail, {});
  const [email, setEmail] = useState("");
  return (
    <form action={action} className="flex flex-col gap-3">
      <Label htmlFor="email">{t("email")}</Label>
      <Input
        id="email"
        name="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        type="email"
        required
        autoComplete="email"
        placeholder="you@church.org"
        aria-invalid={state.error ? true : undefined}
        aria-describedby={state.error ? "email-error" : state.message ? "email-status" : undefined}
      />
      <Button type="submit" disabled={pending} aria-busy={pending}>
        {t("sendLink")}
      </Button>
      {state.message === "check_email" && (
        <p id="email-status" role="status" className="text-body text-success">
          {t("checkEmail")}
        </p>
      )}
      {state.error && (
        <p id="email-error" role="alert" className="text-body text-destructive">
          {state.error === "invalid_email" ? t("invalidEmail") : t("signInError")}
        </p>
      )}
    </form>
  );
}
