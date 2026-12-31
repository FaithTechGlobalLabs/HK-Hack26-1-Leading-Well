"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Check, HeartHandshake } from "lucide-react";
import { submitSurveyAction } from "@/app/s/[token]/actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { ChoiceGroup } from "@/components/ui/choice-group";
import { Input, Label, Textarea } from "@/components/ui/input";
import { SurveyOutcome, type SurveyResult } from "@/components/survey/crisis-resources";
import {
  INTENSITY_LABELS,
  QUESTIONS,
  SECTIONS,
  emptyAnswers,
  type Option,
  type Section,
  type SurveyAnswers,
  type SurveyQuestion,
} from "@/lib/survey/questions";

const CONTEXT_KEY: Record<string, keyof SurveyAnswers["context"]> = {
  a_life_stage: "lifeStage",
  a_years: "years",
  a_involvement: "involvement",
  a_language: "language",
};

type Step = "intro" | Section;
const STEPS: Step[] = ["intro", ...SECTIONS];

export function SurveyForm({ token, groupName, seasonName }: { token: string; groupName: string; seasonName: string }) {
  const t = useTranslations("survey");
  const locale = useLocale();
  const zh = locale.startsWith("zh");
  const [stepIdx, setStepIdx] = useState(0);
  const [answers, setAnswers] = useState<SurveyAnswers>(emptyAnswers);
  const [formatChoice, setFormatChoice] = useState<string>();
  const [freeText, setFreeText] = useState("");
  const [share, setShare] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [nameTouched, setNameTouched] = useState(false);
  const [result, setResult] = useState<SurveyResult | null>(null);
  const [pending, start] = useTransition();
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus();
    window.scrollTo({ top: 0 });
  }, [stepIdx]);

  const step = STEPS[stepIdx];
  const label = (o: { en: string; zh: string }) => (zh ? o.zh : o.en);
  const qText = (q: SurveyQuestion) => (zh ? q.text_zh : q.text_en);
  const update = (fn: (a: SurveyAnswers) => SurveyAnswers) => setAnswers((a) => fn(structuredClone(a)));

  function valueOf(q: SurveyQuestion): string | string[] | undefined {
    switch (q.section) {
      case "A":
        return answers.context[CONTEXT_KEY[q.id]];
      case "B1":
        return answers.confidence[q.tag_key!]?.toString();
      case "B2":
        return answers.quiz[q.id];
      case "C":
        return answers.practice[q.tag_key!]?.toString();
      case "D":
        return q.type === "multi" ? answers.events : undefined;
      case "E":
        if (q.id === "e_interests") return answers.interests;
        if (q.id === "e_format") return formatChoice;
        if (q.id === "e_depth") return answers.depth?.toString();
        if (q.id === "e_prep") return answers.prepMinutes?.toString();
    }
    return undefined;
  }

  function setSingle(q: SurveyQuestion, v: string) {
    if (q.id === "e_format") setFormatChoice(v);
    update((a) => {
      switch (q.section) {
        case "A":
          a.context[CONTEXT_KEY[q.id]] = v;
          break;
        case "B1":
          a.confidence[q.tag_key!] = Number(v);
          break;
        case "B2":
          a.quiz[q.id] = v;
          break;
        case "C":
          a.practice[q.tag_key!] = Number(v);
          break;
        case "E":
          if (q.id === "e_format") a.format = v === "mixed" ? undefined : v;
          if (q.id === "e_depth") a.depth = Number(v);
          if (q.id === "e_prep") a.prepMinutes = Number(v);
          break;
      }
      return a;
    });
  }

  function setMulti(q: SurveyQuestion, values: string[]) {
    update((a) => {
      const key = q.id === "e_interests" ? "interests" : "events";
      a[key] = q.max ? values.slice(0, q.max) : values;
      return a;
    });
  }

  function renderOptions(q: SurveyQuestion, options: Option[], questionLabel: string) {
    const current = valueOf(q);
    if (q.type === "multi") {
      const selected = (current as string[] | undefined) ?? [];
      return (
        <ChoiceGroup
          variant="list"
          mode="multi"
          name={q.id}
          label={questionLabel}
          value={selected}
          onChange={(values) => setMulti(q, values)}
          options={options.map((o) => ({
            value: o.value,
            label: label(o),
            testId: `opt-${q.id}-${o.value}`,
            disabled: Boolean(q.max && selected.length >= q.max && !selected.includes(o.value)),
          }))}
        />
      );
    }
    return (
      <ChoiceGroup
        variant="list"
        name={q.id}
        label={questionLabel}
        value={(current as string | undefined) ?? ""}
        onChange={(value) => setSingle(q, value)}
        options={options.map((o) => ({
          value: o.value,
          label: label(o),
          ariaLabel: label(o),
          testId: `opt-${q.id}-${o.value}`,
        }))}
      />
    );
  }

  function renderQuestion(q: SurveyQuestion) {
    const questionText = qText(q);
    if (q.type === "scale") {
      const current = valueOf(q) as string | undefined;
      return (
        <ChoiceGroup
          key={q.id}
          name={q.id}
          label={questionText}
          value={current ?? ""}
          onChange={(value) => setSingle(q, value)}
          columns={5}
          lowLabel={t("scaleLow")}
          highLabel={t("scaleHigh")}
          options={Array.from({ length: q.max ?? 5 }, (_, i) => String(i + 1)).map((v) => ({
            value: v,
            label: v,
            ariaLabel: `${questionText}: ${v}`,
            testId: `opt-${q.id}-${v}`,
          }))}
        />
      );
    }
    if (q.type === "emotion") {
      return (
        <fieldset key={q.id} className="flex flex-col gap-4">
          <legend className="text-body font-medium">{questionText}</legend>
          {q.options!.map((emo) => (
            <ChoiceGroup
              key={emo.value}
              name={`emo-${emo.value}`}
              label={label(emo)}
              value={String(answers.emotions[emo.value as keyof SurveyAnswers["emotions"]] ?? "")}
              onChange={(value) =>
                update((a) => {
                  a.emotions[emo.value as keyof SurveyAnswers["emotions"]] = Number(value);
                  return a;
                })
              }
              columns={5}
              optionClassName="text-compact leading-tight"
              options={INTENSITY_LABELS.map((lvl) => ({
                value: lvl.value,
                label: label(lvl),
                ariaLabel: `${label(emo)}: ${label(lvl)}`,
                testId: `opt-emo-${emo.value}-${lvl.value}`,
              }))}
            />
          ))}
        </fieldset>
      );
    }
    if (q.type === "text") {
      return (
        <fieldset key={q.id} className="flex flex-col gap-3">
          <legend className="text-body font-medium">{questionText}</legend>
          <Textarea
            value={freeText}
            onChange={(e) => setFreeText(e.target.value)}
            maxLength={2000}
            rows={5}
            data-testid="free-text"
            aria-label={questionText}
          />
        </fieldset>
      );
    }
    if (q.options) {
      const questionLabel = q.type === "multi" && q.max ? `${questionText} (${t("pickUpTo", { n: q.max })})` : questionText;
      return (
        <div key={q.id} className="flex flex-col gap-3">
          {renderOptions(q, q.options, questionLabel)}
        </div>
      );
    }
    return null;
  }

  function submit() {
    if (pending) return;
    start(async () => {
      try {
        const res = await submitSurveyAction(token, {
          locale: zh ? "zh-Hant" : "en",
          answers,
          freeText,
          shareWithLeader: share,
          displayName: share ? displayName : "",
        });
        if (res.ok) setResult({ ok: true, crisis: res.crisis, reason: null });
        else setResult({ ok: false, crisis: false, reason: res.error === "closed" ? "closed" : "invalid" });
      } catch {
        setResult({ ok: false, crisis: false, reason: "error" });
      }
      window.scrollTo({ top: 0 });
    });
  }

  const go = (d: number) => {
    setStepIdx((i) => Math.min(STEPS.length - 1, Math.max(0, i + d)));
    window.scrollTo({ top: 0 });
  };

  if (result) {
    return <SurveyOutcome result={result} locale={locale} onRetry={result.ok ? undefined : () => setResult(null)} />;
  }

  const isLast = stepIdx === STEPS.length - 1;
  const questions = step === "intro" ? [] : QUESTIONS.filter((q) => q.section === step);

  return (
    <div className="mx-auto flex min-h-[calc(100svh-140px)] w-full max-w-[720px] flex-col justify-center px-4 py-6 sm:py-8">
      <Card className="page-enter overflow-hidden">
        <header className="flex flex-col gap-3 border-b border-rule bg-gradient-to-br from-accent/70 via-card to-card px-5 py-4 sm:px-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2.5">
              <span
                aria-hidden
                className="grid size-8 shrink-0 place-items-center rounded-[8px] bg-gradient-to-br from-primary to-[oklch(0.62_0.24_330)] text-primary-foreground shadow-[0_2px_6px_oklch(0.606_0.25_292/0.3)]"
              >
                <HeartHandshake className="size-4" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-compact font-medium text-ink-soft">{groupName}</p>
                <p className="truncate font-display text-title font-semibold tracking-[-0.01em] text-ink">{seasonName}</p>
              </div>
            </div>
            <span
              role="status"
              aria-live="polite"
              className="shrink-0 rounded-full bg-card px-2.5 py-1 text-compact font-medium tabular-nums text-primary ring-1 ring-primary/15"
            >
              {t("progress", { n: stepIdx + 1, total: STEPS.length })}
            </span>
          </div>

          <div className="h-2 w-full overflow-hidden rounded-full bg-paper-deep" aria-hidden>
            <div
              className="h-full w-full origin-left rounded-full bg-gradient-to-r from-primary to-[oklch(0.62_0.24_330)] transition-transform duration-200"
              style={{ transform: `scaleX(${(stepIdx + 1) / STEPS.length})` }}
            />
          </div>
        </header>

        <CardContent className={step === "intro" ? "flex flex-col gap-6 p-6 sm:p-8" : "flex flex-col gap-6 p-5 sm:p-7"}>
          {step !== "intro" && <h1 className="sr-only">{t("introTitle")}</h1>}
          {step === "intro" ? (
            <div className="flex flex-col gap-3" data-testid="survey-intro">
              <h1 ref={headingRef} tabIndex={-1} className="font-display text-heading font-semibold text-balance text-ink focus:outline-none sm:text-display">
                {t("introTitle")}
              </h1>
              <p className="text-prose leading-relaxed text-ink">{t("introBody")}</p>
              <ul className="mt-1 flex flex-col gap-2.5 text-body text-ink">
                {[t("introNotTest"), t("introAnonymous"), t("introTime")].map((line) => (
                  <li key={line} className="flex items-start gap-2.5">
                    <span
                      aria-hidden
                      className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-steady-wash text-success"
                    >
                      <Check className="size-3" strokeWidth={3} />
                    </span>
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <>
              <div>
                <h2 ref={headingRef} tabIndex={-1} className="font-display text-heading font-semibold text-ink focus:outline-none">
                  {t(`section.${step}.title`)}
                </h2>
                <p className="mt-1 text-prose leading-relaxed text-ink-soft">{t(`section.${step}.hint`)}</p>
              </div>
              {questions.map(renderQuestion)}
              {step === "F" && (
                <div className="flex flex-col gap-3 rounded-[10px] bg-paper-deep/60 p-4">
                  <label className="flex min-h-11 items-center gap-2 text-body">
                    <Checkbox
                      checked={share}
                      onChange={(e) => {
                        setShare(e.target.checked);
                        if (!e.target.checked) setNameTouched(false);
                      }}
                      data-testid="share-name"
                    />
                    <span>{t("shareName")}</span>
                  </label>
                  {share && (
                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor="displayName">{t("displayName")}</Label>
                      <Input
                        id="displayName"
                        value={displayName}
                        maxLength={60}
                        required
                        onChange={(e) => setDisplayName(e.target.value)}
                        onBlur={() => setNameTouched(true)}
                        aria-invalid={nameTouched && !displayName.trim()}
                        aria-describedby={nameTouched && !displayName.trim() ? "share-name-hint" : undefined}
                      />
                      {nameTouched && !displayName.trim() && (
                        <p id="share-name-hint" className="text-compact text-destructive">
                          {t("nameRequired")}
                        </p>
                      )}
                    </div>
                  )}
                  <p className="text-compact text-ink-soft">{t("privacyNote")}</p>
                </div>
              )}
            </>
          )}
        </CardContent>

        <div className="flex items-center justify-between gap-2 border-t border-rule bg-paper-deep/30 px-5 py-4 sm:px-7">
          <Button
            type="button"
            variant="outline"
            onClick={() => go(-1)}
            disabled={stepIdx === 0 || pending}
            className={`min-h-11 ${stepIdx === 0 ? "invisible" : ""}`}
          >
            {t("back")}
          </Button>
          {isLast ? (
            <Button type="button" onClick={submit} disabled={pending || (share && !displayName.trim())} aria-busy={pending} data-testid="survey-submit" className="min-h-11">
              {pending ? t("submitting") : t("submit")}
            </Button>
          ) : (
            <Button type="button" onClick={() => go(1)} data-testid="survey-next" className="min-h-11">
              {stepIdx === 0 ? t("start") : t("next")}
            </Button>
          )}
        </div>
      </Card>
    </div>
  );
}
