"use client";

import { useActionState, useState } from "react";
import { useTranslations } from "next-intl";
import {
  acceptWellbeingConsentAction,
  requestWellbeingSupportAction,
  submitWellbeingAction,
  withdrawWellbeingConsentAction,
  type WellbeingActionState,
} from "@/app/leader/wellbeing-actions";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label, Select } from "@/components/ui/input";
import {
  WELLBEING_TREND_MIN_POINTS,
  type CbiItem,
  type CbiResponseOption,
  type WellbeingTrend,
} from "@/lib/care/wellbeing";

export interface WellbeingCardModel {
  consentActive: boolean;
  due: boolean;
  latest: { submittedAt: string; score: number } | null;
  trend: WellbeingTrend;
  items: readonly CbiItem[];
  options: readonly CbiResponseOption[];
  cadenceDays: number;
}

function formatScore(score: number): string {
  return String(Math.round(score * 10) / 10);
}

function nextDueIso(submittedAt: string, cadenceDays: number): string | null {
  const ms = Date.parse(submittedAt);
  if (Number.isNaN(ms)) return null;
  return new Date(ms + cadenceDays * 86_400_000).toISOString();
}

export function WellbeingCheckin({ model }: { model: WellbeingCardModel }) {
  const t = useTranslations("wellbeing");
  const [consentState, consentAction, consentPending] = useActionState<WellbeingActionState, FormData>(
    acceptWellbeingConsentAction,
    {},
  );
  const [submitState, submitAction, submitPending] = useActionState<WellbeingActionState, FormData>(
    submitWellbeingAction,
    {},
  );
  const [withdrawState, withdrawAction, withdrawPending] = useActionState<WellbeingActionState, FormData>(
    withdrawWellbeingConsentAction,
    {},
  );
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [share, setShare] = useState(false);

  const resultScore = submitState.ok && typeof submitState.score === "number" ? submitState.score : null;
  const latest = model.latest;
  const nextDue = latest ? nextDueIso(latest.submittedAt, model.cadenceDays) : null;

  return (
    <div className="flex flex-col gap-4">
      {resultScore !== null && model.consentActive && (
        <div role="status" className="rounded-lg bg-muted/40 p-3 text-body" data-testid="wellbeing-result">
          <p className="font-medium">{t("resultTitle")}</p>
          <p>{t("resultBody", { score: formatScore(resultScore) })}</p>
        </div>
      )}

      {!model.consentActive && (
        <div className="flex flex-col gap-3" data-testid="wellbeing-consent">
          <p className="text-body">{t("consentIntro")}</p>
          <ul className="list-disc space-y-1 pl-5 text-body">
            <li>{t("consentPrivate")}</li>
            <li>{t("consentPastorShare")}</li>
            <li>{t("consentAggregate")}</li>
            <li>{t("consentWithdraw")}</li>
            <li>{t("consentNoEffect")}</li>
          </ul>
          <form action={consentAction} className="flex flex-wrap items-center gap-3">
            <Button type="submit" disabled={consentPending} aria-busy={consentPending} data-testid="wellbeing-consent-accept">
              {consentPending ? t("consentAccepting") : t("consentAccept")}
            </Button>
            {consentState.error && (
              <p role="alert" className="text-body text-destructive">
                {t(`errors.${consentState.error}`)}
              </p>
            )}
          </form>
        </div>
      )}

      {model.consentActive && model.due && (
        <form action={submitAction} className="flex flex-col gap-4" data-testid="wellbeing-form">
          <p className="text-body text-muted-foreground">{t("cadenceHint", { days: model.cadenceDays })}</p>
          {model.items.map((item) => (
            <fieldset key={item.id} className="flex flex-col gap-2" data-testid={`wellbeing-item-${item.id}`}>
              <legend className="text-body font-medium">{item.text}</legend>
              <div className="flex flex-wrap gap-x-4 gap-y-1">
                {model.options.map((option) => (
                  <label key={option.value} className="flex min-h-11 items-center gap-2 text-body">
                    <input
                      type="radio"
                      name={`answer_${item.id}`}
                      value={option.value}
                      required
                      checked={answers[item.id] === String(option.value)}
                      onChange={() => setAnswers((prev) => ({ ...prev, [item.id]: String(option.value) }))}
                      className="size-5 shrink-0 accent-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    />
                    {option.label}
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
          <div className="flex flex-col gap-1">
            <label className="flex min-h-11 items-center gap-2 text-body">
              <Checkbox
                name="share_pastor"
                data-testid="wellbeing-share-pastor"
                checked={share}
                onChange={(event) => setShare(event.target.checked)}
              />
              {t("shareWithPastor")}
            </label>
            <p className="text-compact text-muted-foreground">{t("shareHint")}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" disabled={submitPending} aria-busy={submitPending} data-testid="wellbeing-submit">
              {submitPending ? t("submitting") : t("submit")}
            </Button>
            {submitState.error && (
              <p role="alert" className="text-body text-destructive">
                {t(`errors.${submitState.error}`)}
              </p>
            )}
          </div>
        </form>
      )}

      {model.consentActive && !model.due && latest && (
        <div className="flex flex-col gap-1 text-body" data-testid="wellbeing-last-checkin">
          <p>{t("lastCheckin", { date: latest.submittedAt.slice(0, 10), score: formatScore(latest.score) })}</p>
          {nextDue && <p className="text-muted-foreground">{t("nextDue", { date: nextDue.slice(0, 10) })}</p>}
        </div>
      )}

      {model.consentActive && (
        <section className="flex flex-col gap-2" data-testid="wellbeing-trend">
          <div>
            <h3 className="text-body font-medium">{t("trendTitle")}</h3>
            <p className="text-compact text-muted-foreground">{t("trendHint")}</p>
          </div>
          {model.trend.visible ? (
            <ol className="flex flex-col gap-1 text-body" aria-label={t("trendAria")}>
              {model.trend.points.map((point, index) => (
                <li key={`${point.submittedAt}-${index}`} className="flex flex-wrap items-center gap-x-3 py-1">
                  <span className="tabular-nums text-muted-foreground">{point.submittedAt.slice(0, 10)}</span>
                  <span className="font-medium tabular-nums">{formatScore(point.score)}</span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-body text-muted-foreground">
              {t("trendPending", { min: WELLBEING_TREND_MIN_POINTS, count: model.trend.points.length })}
            </p>
          )}
        </section>
      )}

      {model.consentActive && (
        <div className="flex flex-wrap items-center gap-3">
          <form action={withdrawAction}>
            <Button
              type="submit"
              variant="outline"
              size="sm"
              disabled={withdrawPending}
              aria-busy={withdrawPending}
              data-testid="wellbeing-withdraw"
            >
              {withdrawPending ? t("withdrawing") : t("withdraw")}
            </Button>
          </form>
          <p className="text-compact text-muted-foreground">{t("withdrawNote")}</p>
          {withdrawState.error && (
            <p role="alert" className="text-body text-destructive">
              {t(`errors.${withdrawState.error}`)}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export function WellbeingSupportForm({ groups }: { groups: { id: string; name: string }[] }) {
  const t = useTranslations("wellbeing");
  const [state, action, pending] = useActionState<WellbeingActionState, FormData>(
    requestWellbeingSupportAction,
    {},
  );

  if (groups.length === 0) return null;

  return (
    <div className="flex flex-col gap-3" data-testid="wellbeing-support">
      <div>
        <h3 className="text-body font-medium">{t("supportTitle")}</h3>
        <p className="text-compact text-muted-foreground">{t("supportHint")}</p>
      </div>
      <form action={action} className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1">
          <Label htmlFor="wellbeing-support-group">{t("supportGroupLabel")}</Label>
          <Select
            id="wellbeing-support-group"
            name="groupId"
            data-testid="wellbeing-support-group"
            className="w-auto"
            required
          >
            {groups.map((group) => (
              <option key={group.id} value={group.id}>
                {group.name}
              </option>
            ))}
          </Select>
        </div>
        <Button
          type="submit"
          variant="secondary"
          size="sm"
          disabled={pending}
          aria-busy={pending}
          data-testid="wellbeing-support-submit"
        >
          {pending ? t("supportSending") : t("supportButton")}
        </Button>
      </form>
      {state.ok && (
        <p role="status" className="text-body" data-testid="wellbeing-support-status">
          {t("supportThanks")}
        </p>
      )}
      {state.error && (
        <p role="alert" className="text-body text-destructive" data-testid="wellbeing-support-error">
          {t(`errors.${state.error}`)}
        </p>
      )}
    </div>
  );
}
