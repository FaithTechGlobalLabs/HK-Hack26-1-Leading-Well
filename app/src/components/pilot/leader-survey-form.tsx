"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label, Textarea } from "@/components/ui/input";
import { LEADER_SURVEY_ITEMS, type LeaderSurveyAnswers, type SurveyPhase } from "@/lib/pilot/survey";

export interface SurveySubmitInput {
  phase: SurveyPhase;
  answers: Record<string, number>;
  comment: string;
}

export function LeaderSurveyForm({
  phase,
  initialAnswers,
  initialComment,
  submitAction,
}: {
  phase: SurveyPhase;
  initialAnswers: LeaderSurveyAnswers | null;
  initialComment: string;
  submitAction: (input: SurveySubmitInput) => Promise<{ ok: boolean; error?: string }>;
}) {
  const t = useTranslations("pilot");
  const [answers, setAnswers] = useState<Record<string, number>>(initialAnswers ? { ...initialAnswers } : {});
  const [comment, setComment] = useState(initialComment);
  const [pending, start] = useTransition();
  const [result, setResult] = useState<{ ok: boolean; error?: string } | null>(null);
  const complete = LEADER_SURVEY_ITEMS.every((item) => typeof answers[item.key] === "number");

  function submit() {
    start(async () => {
      const res = await submitAction({ phase, answers, comment });
      setResult(res);
    });
  }

  if (result?.ok) {
    return (
      <Card data-testid="leader-survey-thanks" role="status" aria-live="polite">
        <CardContent className="pt-6">
          <p className="font-medium">{t("surveyThanks")}</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card data-testid="leader-survey-form">
      <CardHeader>
        <CardTitle>{t(phase === "before" ? "beforeTitle" : "afterTitle")}</CardTitle>
        <CardDescription>{t("scaleHint")}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        {LEADER_SURVEY_ITEMS.map((item) => {
          const itemLabel = t(`items.${item.key}`);
          return (
            <fieldset key={item.key} className="flex flex-col gap-1.5">
              <legend className="text-sm font-medium">{itemLabel}</legend>
              <div className="flex gap-1.5">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    aria-pressed={answers[item.key] === n}
                    aria-label={`${itemLabel}: ${n}`}
                    data-testid={`survey-item-${item.key}-${n}`}
                    onClick={() => setAnswers((a) => ({ ...a, [item.key]: n }))}
                    className={
                      answers[item.key] === n
                        ? "size-9 rounded-lg border border-primary bg-primary text-sm font-medium text-primary-foreground"
                        : "size-9 rounded-lg border bg-card text-sm font-medium hover:bg-muted"
                    }
                  >
                    {n}
                  </button>
                ))}
              </div>
            </fieldset>
          );
        })}
        <div className="flex flex-col gap-1">
          <Label htmlFor="survey-comment">{t("commentLabel")}</Label>
          <Textarea
            id="survey-comment"
            data-testid="survey-comment"
            value={comment}
            maxLength={1000}
            rows={3}
            placeholder={t("commentPlaceholder")}
            onChange={(e) => setComment(e.target.value)}
          />
        </div>
        <div className="flex flex-col gap-2">
          <Button type="button" onClick={submit} disabled={pending || !complete} data-testid="survey-submit">
            {pending ? t("surveySubmitting") : t("surveySubmit")}
          </Button>
          {result && !result.ok && (
            <p role="alert" className="text-sm text-destructive" data-testid="survey-error">
              {result.error === "locked"
                ? t("surveyErrorLocked")
                : result.error === "range"
                  ? t("surveyErrorRange")
                  : t("surveyErrorRequired")}
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
