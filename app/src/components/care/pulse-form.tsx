"use client";

import { useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { CrisisResources } from "@/components/survey/crisis-resources";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { ChoiceGroup } from "@/components/ui/choice-group";
import { Input, Label, Textarea } from "@/components/ui/input";
import type { Rating } from "@/lib/care/types";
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
  const tMember = useTranslations("member");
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
  const [nameTouched, setNameTouched] = useState(false);
  const [sharePastor, setSharePastor] = useState(mode === "leader");
  const [wantsContact, setWantsContact] = useState(false);
  const [consent, setConsent] = useState(false);
  const [result, setResult] = useState<PulseResult | null>(null);
  const [pending, start] = useTransition();
  const nameMissing = mode === "member" && shareName && !displayName.trim();
  const showNameError = nameMissing && nameTouched;

  function submit() {
    if (pending) return;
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
      try {
        const res = await submitAction(input);
        setResult(res);
        if (res.ok) {
          setNote("");
          router.refresh();
        }
      } catch {
        setResult({ ok: false, crisis: false, error: "unavailable" });
      }
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex justify-between gap-2 text-compact text-ink-soft">
        <span>1 = {t("pulse.scaleLow")}</span>
        <span>5 = {t("pulse.scaleHigh")}</span>
      </div>
      {dimensions.map((dim) => {
        const dimLabel = t(`pulse.dimensions.${dim}`);
        return (
          <ChoiceGroup
            key={dim}
            name={`pulse-${dim}`}
            label={dimLabel}
            value={String(answers[dim])}
            onChange={(value) => setAnswers((a) => ({ ...a, [dim]: Number(value) as Rating }))}
            columns={5}
            options={RATINGS.map((n) => ({
              value: String(n),
              label: n,
              ariaLabel: `${dimLabel}: ${n}`,
              testId: `pulse-${dim}-${n}`,
            }))}
          />
        );
      })}

      {mode === "member" && <p className="text-compact text-ink-soft">{t("pulse.privacyNote")}</p>}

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
        <div className="flex flex-col gap-1">
          <label className="flex min-h-11 items-center gap-2 text-body">
            <Checkbox
              data-testid="pulse-share-name"
              checked={shareName}
              onChange={(e) => {
                setShareName(e.target.checked);
                if (!e.target.checked) setNameTouched(false);
              }}
            />
            {t("pulse.shareName")}
          </label>
          {shareName && (
            <div className="flex flex-col gap-1 sm:col-span-2">
              <Label htmlFor="pulse-display-name">{t("pulse.nameLabel")}</Label>
              <Input
                id="pulse-display-name"
                data-testid="pulse-display-name"
                value={displayName}
                maxLength={60}
                required
                onChange={(e) => setDisplayName(e.target.value)}
                onBlur={() => setNameTouched(true)}
                aria-invalid={showNameError}
                aria-describedby={showNameError ? "pulse-name-hint" : undefined}
              />
              {nameMissing && (
                <p
                  id="pulse-name-hint"
                  data-testid="pulse-name-hint"
                  className={`text-compact ${showNameError ? "text-destructive" : "text-ink-soft"}`}
                >
                  {tMember("nameRequired")}
                </p>
              )}
            </div>
          )}
          <label className="flex min-h-11 items-center gap-2 text-body">
            <Checkbox
              data-testid="pulse-share-pastor"
              checked={sharePastor}
              onChange={(e) => setSharePastor(e.target.checked)}
            />
            {t("pulse.sharePastor")}
          </label>
          <label className="flex min-h-11 items-center gap-2 text-body">
            <Checkbox
              data-testid="pulse-wants-contact"
              checked={wantsContact}
              onChange={(e) => setWantsContact(e.target.checked)}
            />
            {t("pulse.wantsContact")}
          </label>
        </div>
      ) : (
        <label className="flex min-h-11 items-center gap-2 text-body">
          <Checkbox
            data-testid="pulse-share-pastor"
            checked={sharePastor}
            onChange={(e) => setSharePastor(e.target.checked)}
          />
          {t("pulse.sharePastor")}
        </label>
      )}

      {mode === "member" && (
        <div className="flex flex-col gap-1 border-t border-rule/70 pt-2.5">
          <label className="flex min-h-11 items-start gap-2 text-body">
            <Checkbox
              data-testid="pulse-consent"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
            />
            <span className="text-pretty">{copyFor(locale).member}</span>
          </label>
          <p className="text-compact text-ink-soft">{tPilot("memberConsentHint")}</p>
        </div>
      )}

      <div>
        <Button type="button" onClick={submit} disabled={pending || (mode === "member" && !consent) || nameMissing} aria-busy={pending} data-testid="pulse-submit">
          {pending ? t("pulse.submitting") : t("pulse.submit")}
        </Button>
      </div>

      {result && (
        <div
          role={result.ok ? "status" : "alert"}
          className="flex flex-col gap-3 rounded-[10px] bg-paper-deep/60 p-3"
          data-testid="pulse-result"
        >
          {result.crisis && <CrisisResources prominent locale={locale} />}
          <p className={result.ok ? "text-body text-success" : "text-body text-destructive"}>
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
