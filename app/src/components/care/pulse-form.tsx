"use client";

import { useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { CrisisResources } from "@/components/survey/crisis-resources";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input, Label, Textarea } from "@/components/ui/input";
import type { Rating } from "@/lib/care/types";
import { cn } from "@/lib/utils";
import { PILOT_CONSENT_VERSION, copyFor } from "@/lib/pilot/consent";

export interface PulseInput {
  walk: Rating;
  prayer: Rating;
  fellowship: Rating;
  peace: Rating;
  capacity?: Rating;
  note: string;
  shareWithLeader?: boolean;
  displayName?: string;
  shareWithPastor?: boolean;
  wantsContact?: boolean;
  consentVersion?: string;
}

export interface PulseResult {
  ok: boolean;
  crisis: boolean;
  error?: string;
}

const BASE_DIMENSIONS = ["walk", "prayer", "fellowship", "peace"] as const;
const LEADER_DIMENSIONS = [...BASE_DIMENSIONS, "capacity"] as const;
const RATINGS: Rating[] = [1, 2, 3, 4, 5];

export function PulseForm({
  mode,
  submitAction,
}: {
  mode: "leader" | "member";
  submitAction: (input: PulseInput) => Promise<PulseResult>;
}) {
  const t = useTranslations("care");
  const tPilot = useTranslations("pilot");
  const locale = useLocale();
  const router = useRouter();
  const dimensions = mode === "leader" ? LEADER_DIMENSIONS : BASE_DIMENSIONS;
  const [answers, setAnswers] = useState<Record<string, Rating>>({
    walk: 3,
    prayer: 3,
    fellowship: 3,
    peace: 3,
    capacity: 3,
  });
  const [note, setNote] = useState("");
  const [shareName, setShareName] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [sharePastor, setSharePastor] = useState(mode === "leader");
  const [wantsContact, setWantsContact] = useState(false);
  const [consent, setConsent] = useState(false);
  const [result, setResult] = useState<PulseResult | null>(null);
  const [pending, start] = useTransition();

  function submit() {
    const input: PulseInput = {
      walk: answers.walk,
      prayer: answers.prayer,
      fellowship: answers.fellowship,
      peace: answers.peace,
      note,
      ...(mode === "leader"
        ? { capacity: answers.capacity, shareWithPastor: sharePastor }
        : { shareWithLeader: shareName, displayName, shareWithPastor: sharePastor, wantsContact, consentVersion: consent ? PILOT_CONSENT_VERSION : "" }),
    };
    start(async () => {
      const res = await submitAction(input);
      setResult(res);
      if (res.ok) {
        setNote("");
        router.refresh();
      }
    });
  }

  return (
    <div className="flex flex-col gap-4">
      {dimensions.map((dim) => {
        const dimLabel = t(`pulse.dimensions.${dim}`);
        return (
          <fieldset key={dim} className="flex flex-col gap-1.5">
            <legend className="text-sm font-medium">{dimLabel}</legend>
            <div className="flex flex-wrap gap-1.5">
              {RATINGS.map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-pressed={answers[dim] === n}
                  aria-label={`${dimLabel}: ${n}`}
                  data-testid={`pulse-${dim}-${n}`}
                  onClick={() => setAnswers((a) => ({ ...a, [dim]: n }))}
                  className={cn(
                    "size-9 rounded-lg border text-sm font-medium transition-colors",
                    answers[dim] === n ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-muted",
                  )}
                >
                  {n}
                </button>
              ))}
            </div>
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>1 – {t("pulse.scaleLow")}</span>
              <span>5 – {t("pulse.scaleHigh")}</span>
            </div>
          </fieldset>
        );
      })}

      {mode === "member" && <p className="text-xs text-muted-foreground">{t("pulse.privacyNote")}</p>}

      <div className="flex flex-col gap-1">
        <Label htmlFor="pulse-note">{t("pulse.noteLabel")}</Label>
        <Textarea
          id="pulse-note"
          data-testid="pulse-note"
          value={note}
          maxLength={1000}
          placeholder={t("pulse.notePlaceholder")}
          onChange={(e) => setNote(e.target.value)}
        />
      </div>

      {mode === "member" ? (
        <div className="flex flex-col gap-3">
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <Checkbox data-testid="pulse-share-name" checked={shareName} onChange={(e) => setShareName(e.target.checked)} />
            {t("pulse.shareName")}
          </label>
          {shareName && (
            <div className="flex flex-col gap-1">
              <Label htmlFor="pulse-display-name">{t("pulse.nameLabel")}</Label>
              <Input
                id="pulse-display-name"
                data-testid="pulse-display-name"
                value={displayName}
                maxLength={60}
                onChange={(e) => setDisplayName(e.target.value)}
              />
            </div>
          )}
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <Checkbox
              data-testid="pulse-share-pastor"
              checked={sharePastor}
              onChange={(e) => setSharePastor(e.target.checked)}
            />
            {t("pulse.sharePastor")}
          </label>
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <Checkbox
              data-testid="pulse-wants-contact"
              checked={wantsContact}
              onChange={(e) => setWantsContact(e.target.checked)}
            />
            {t("pulse.wantsContact")}
          </label>
        </div>
      ) : (
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <Checkbox
            data-testid="pulse-share-pastor"
            checked={sharePastor}
            onChange={(e) => setSharePastor(e.target.checked)}
          />
          {t("pulse.sharePastor")}
        </label>
      )}

      {mode === "member" && (
        <div className="flex flex-col gap-1 rounded-lg border bg-muted/30 p-3">
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <Checkbox
              data-testid="pulse-consent"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
            />
            <span>{copyFor(locale).member}</span>
          </label>
          <p className="text-xs text-muted-foreground">{tPilot("memberConsentHint")}</p>
        </div>
      )}

      <div>
        <Button type="button" onClick={submit} disabled={pending || (mode === "member" && !consent)} data-testid="pulse-submit">
          {pending ? t("pulse.submitting") : t("pulse.submit")}
        </Button>
      </div>

      {result && (
        <div
          role={result.ok ? "status" : "alert"}
          className="flex flex-col gap-3 rounded-lg border p-3"
          data-testid="pulse-result"
        >
          {result.crisis && <CrisisResources prominent locale={locale} />}
          <p className={result.ok ? "text-sm text-success" : "text-sm text-destructive"}>
            {result.error === "unavailable"
              ? t("pulse.errorUnavailable")
              : result.error
                ? t("pulse.errorInvalid")
                : t("pulse.thanks")}
          </p>
        </div>
      )}
    </div>
  );
}
