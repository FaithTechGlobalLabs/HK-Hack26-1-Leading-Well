"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ChoiceGroup } from "@/components/ui/choice-group";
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
  const thanksRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (result?.ok) thanksRef.current?.focus();
  }, [result]);

  function submit() {
    if (pending) return;
    start(async () => {
      try {
        const res = await submitAction({ phase, answers, comment });
        setResult(res);
      } catch {
        setResult({ ok: false, error: "retry" });
      }
    });
  }

  if (result?.ok) {
    return (
      <div ref={thanksRef} tabIndex={-1} className="focus:outline-none">
        <Card data-testid="leader-survey-thanks" role="status" aria-live="polite">
          <CardContent className="pt-6">
            <p className="text-body font-medium">{t("surveyThanks")}</p>
          </CardContent>
        </Card>
      </div>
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
            <ChoiceGroup
              key={item.key}
              name={`survey-${item.key}`}
              label={itemLabel}
              value={answers[item.key] === undefined ? "" : String(answers[item.key])}
              onChange={(value) => setAnswers((a) => ({ ...a, [item.key]: Number(value) }))}
              columns={5}
              options={[1, 2, 3, 4, 5].map((n) => ({
                value: String(n),
                label: n,
                ariaLabel: `${itemLabel}: ${n}`,
                testId: `survey-item-${item.key}-${n}`,
              }))}
            />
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
          <Button type="button" onClick={submit} disabled={pending || !complete} aria-busy={pending} data-testid="survey-submit">
            {pending ? t("surveySubmitting") : t("surveySubmit")}
          </Button>
          {result && !result.ok && (
            <p role="alert" className="text-body text-destructive" data-testid="survey-error">
              {result.error === "locked"
                ? t("surveyErrorLocked")
                : result.error === "range"
                  ? t("surveyErrorRange")
                  : result.error === "unauthorized" || result.error === "retry"
                  ? t("surveyErrorRetry")
                  : t("surveyErrorRequired")}
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
