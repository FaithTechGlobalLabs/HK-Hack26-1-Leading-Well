"use client";

import { useActionState, useState } from "react";
import { useTranslations } from "next-intl";
import { createChurch, joinChurch, type FormState } from "@/app/auth/actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/input";

function LocaleSelect() {
  const t = useTranslations("common");
  return (
    <Select name="locale" defaultValue="zh-Hant" aria-label={t("language")}>
      <option value="zh-Hant">繁體中文</option>
      <option value="en">English</option>
    </Select>
  );
}

export interface PilotChurchOption {
  name: string;
  locale: string;
}

function errorText(t: ReturnType<typeof useTranslations>, code: string | undefined): string | null {
  if (!code) return null;
  if (code === "alreadyInOtherChurch") return t("alreadyInOtherChurch");
  if (code === "alreadyInChurch") return t("alreadyInChurch");
  return t("genericError");
}

export function OnboardingForms({ pilotChurch }: { pilotChurch?: PilotChurchOption | null }) {
  const t = useTranslations("onboarding");
  const [cState, cAction, cPending] = useActionState<FormState, FormData>(createChurch, {});
  const [jState, jAction, jPending] = useActionState<FormState, FormData>(joinChurch, {});
  const [churchName, setChurchName] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  return (
    <div className="flex flex-col gap-4">
      {pilotChurch && (
        <p className="rounded-lg bg-primary/10 p-3 text-body" data-testid="pilot-church">
          {t("pilotChurch", { name: pilotChurch.name })}
        </p>
      )}
      <div className="grid gap-6 md:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>{t("pastorTitle")}</CardTitle>
          <CardDescription>{t("pastorHint")}</CardDescription>
        </CardHeader>
        <CardContent>
          <form action={cAction} className="flex flex-col gap-3">
            <Label htmlFor="church-name">{t("churchName")}</Label>
            <Input id="church-name" name="name" required value={churchName} onChange={(e) => setChurchName(e.target.value)} aria-invalid={cState.error ? true : undefined} aria-describedby={cState.error ? "church-error" : undefined} />
            <LocaleSelect />
            <Button type="submit" disabled={cPending} aria-busy={cPending}>
              {t("createChurch")}
            </Button>
            {cState.error && (
              <p id="church-error" role="alert" className="text-body text-destructive">
                {errorText(t, cState.error)}
              </p>
            )}
          </form>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>{t("leaderTitle")}</CardTitle>
          <CardDescription>{t("leaderHint")}</CardDescription>
        </CardHeader>
        <CardContent>
          <form action={jAction} className="flex flex-col gap-3">
            <Label htmlFor="invite">{t("inviteCode")}</Label>
            <Input id="invite" name="code" required value={inviteCode} onChange={(e) => setInviteCode(e.target.value)} aria-invalid={jState.error ? true : undefined} aria-describedby={jState.error ? "invite-error" : undefined} />
            <LocaleSelect />
            <Button type="submit" disabled={jPending} aria-busy={jPending}>
              {t("joinChurch")}
            </Button>
            {jState.error && (
              <p id="invite-error" role="alert" className="text-body text-destructive">
                {errorText(t, jState.error)}
              </p>
            )}
          </form>
        </CardContent>
      </Card>
      </div>
    </div>
  );
}
