"use client";

import { useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { CrisisResources } from "@/components/survey/crisis-resources";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { PILOT_CONSENT_VERSION, copyFor } from "@/lib/pilot/consent";

export interface PrayerInput {
  text: string;
  visibility: "group" | "leaders";
  shareWithPastor: boolean;
  anonymous?: boolean;
  displayName?: string;
  consentVersion?: string;
}

export interface PrayerResult {
  ok: boolean;
  crisis: boolean;
  error?: string;
}

export function PrayerForm({
  mode,
  submitAction,
}: {
  mode: "leader" | "member";
  submitAction: (input: PrayerInput) => Promise<PrayerResult>;
}) {
  const t = useTranslations("care");
  const tPilot = useTranslations("pilot");
  const tMember = useTranslations("member");
  const locale = useLocale();
  const router = useRouter();
  const [text, setText] = useState("");
  const [visibility, setVisibility] = useState<"group" | "leaders">("group");
  const [sharePastor, setSharePastor] = useState(false);
  const [anonymous, setAnonymous] = useState(true);
  const [displayName, setDisplayName] = useState("");
  const [nameTouched, setNameTouched] = useState(false);
  const [consent, setConsent] = useState(false);
  const [result, setResult] = useState<PrayerResult | null>(null);
  const [pending, start] = useTransition();
  const nameMissing = mode === "member" && !anonymous && !displayName.trim();
  const nameInvalid = nameMissing && nameTouched;

  function submit() {
    if (pending) return;
    const input: PrayerInput = {
      text,
      visibility,
      shareWithPastor: sharePastor,
      ...(mode === "member" ? { anonymous, displayName, consentVersion: consent ? PILOT_CONSENT_VERSION : "" } : {}),
    };
    start(async () => {
      try {
        const res = await submitAction(input);
        setResult(res);
        if (res.ok) {
          setText("");
          router.refresh();
        }
      } catch {
        setResult({ ok: false, crisis: false, error: "unavailable" });
      }
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <Label htmlFor="prayer-text">{t("prayer.textLabel")}</Label>
        <Textarea
          id="prayer-text"
          data-testid="prayer-text"
          value={text}
          maxLength={1000}
          placeholder={t("prayer.textPlaceholder")}
          onChange={(e) => setText(e.target.value)}
        />
      </div>

      <div className="flex flex-col gap-1">
        <Label htmlFor="prayer-visibility">{t("prayer.visibilityLabel")}</Label>
        <Select
          id="prayer-visibility"
          data-testid="prayer-visibility"
          value={visibility}
          onChange={(e) => setVisibility(e.target.value === "leaders" ? "leaders" : "group")}
          className="w-auto min-w-32 max-w-full"
        >
          <option value="group">{t("prayer.visibility.group")}</option>
          <option value="leaders">{t("prayer.visibility.leaders")}</option>
        </Select>
      </div>

      <label className="flex min-h-11 items-center gap-2 text-body">
        <Checkbox
          data-testid="prayer-share-pastor"
          checked={sharePastor}
          onChange={(e) => setSharePastor(e.target.checked)}
        />
        {t("prayer.sharePastor")}
      </label>

      {mode === "member" && (
        <>
          <label className="flex min-h-11 items-center gap-2 text-body">
            <Checkbox
              data-testid="prayer-anonymous"
              checked={anonymous}
              onChange={(e) => {
                setAnonymous(e.target.checked);
                if (e.target.checked) setNameTouched(false);
              }}
            />
            {t("prayer.anonymous")}
          </label>
          {!anonymous && (
            <div className="flex flex-col gap-1">
              <Label htmlFor="prayer-name">{t("prayer.nameLabel")}</Label>
              <Input
                id="prayer-name"
                data-testid="prayer-name"
                value={displayName}
                maxLength={60}
                required
                onChange={(e) => setDisplayName(e.target.value)}
                onBlur={() => setNameTouched(true)}
                aria-invalid={nameInvalid}
                aria-describedby={nameInvalid ? "prayer-name-hint" : undefined}
              />
              {nameInvalid && (
                <p id="prayer-name-hint" className="text-compact text-destructive">
                  {tMember("nameRequired")}
                </p>
              )}
            </div>
          )}
        </>
      )}

      {mode === "member" && (
        <div className="flex flex-col gap-1 border-t border-rule/70 pt-2.5">
          <label className="flex min-h-11 items-start gap-2 text-body">
            <Checkbox
              data-testid="prayer-consent"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
            />
            <span className="text-pretty">{copyFor(locale).member}</span>
          </label>
          <p className="text-compact text-ink-soft">{tPilot("memberConsentHint")}</p>
        </div>
      )}

      <div>
        <Button
          type="button"
          onClick={submit}
          disabled={pending || (mode === "member" && !consent) || !text.trim() || nameMissing}
          aria-busy={pending}
          data-testid="prayer-submit"
        >
          {pending ? t("prayer.submitting") : t("prayer.submit")}
        </Button>
      </div>

      {result && (
        <div
          role={result.ok ? "status" : "alert"}
          className="flex flex-col gap-3 rounded-[10px] bg-paper-deep/60 p-3"
          data-testid="prayer-result"
        >
          {result.crisis && <CrisisResources prominent locale={locale} />}
          <p className={result.ok ? "text-body text-success" : "text-body text-destructive"}>
            {result.error === "unavailable"
              ? t("prayer.errorUnavailable")
              : result.error
                ? t("prayer.errorInvalid")
                : t("prayer.thanks")}
          </p>
        </div>
      )}
    </div>
  );
}
