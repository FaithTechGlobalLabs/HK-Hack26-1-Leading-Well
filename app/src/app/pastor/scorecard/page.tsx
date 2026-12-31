import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { ConsentGate } from "@/components/pilot/consent-gate";
import { Scorecard } from "@/components/pilot/scorecard";
import { buttonVariants } from "@/components/ui/button";
import { SubmitButton } from "@/components/submit-button";
import { Input } from "@/components/ui/input";
import { getRepo } from "@/lib/data";
import { PILOT_CONSENT_VERSION } from "@/lib/pilot/consent";
import { dateInputValue, periodFromQuery } from "@/lib/pilot/scorecard";
import { requireRole } from "@/lib/supabase/guards";

export default async function PastorScorecardPage({ searchParams }: { searchParams?: Promise<{ start?: string; end?: string }> }) {
  const repo = getRepo();
  const user = await requireRole("pastor", repo);
  const staffConsent = repo.getStaffConsent ? await repo.getStaffConsent(user, PILOT_CONSENT_VERSION) : true;
  if (!staffConsent) return <ConsentGate />;
  const t = await getTranslations("scorecard");
  const tc = await getTranslations("common");
  const locale = await getLocale();
  const params = await searchParams;
  const raws = params?.start;
  const rawe = params?.end;
  const invalidRange = Boolean(
    (raws || rawe) &&
      (!Number.isFinite(raws ? Date.parse(raws) : NaN) ||
        !Number.isFinite(rawe ? Date.parse(rawe) : NaN) ||
        Date.parse(raws ?? "") >= Date.parse(rawe ?? "")),
  );
  const period = periodFromQuery(params?.start, params?.end);
  const displayEnd = dateInputValue(new Date(Date.parse(period.end) - 1).toISOString());
  if (!repo.getPilotScorecard) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10" data-testid="pastor-scorecard-page">
        <h1 className="text-heading font-bold">{t("title")}</h1>
        <p className="mt-2 text-body text-muted-foreground">{t("unavailable")}</p>
      </div>
    );
  }
  const scorecard = await repo.getPilotScorecard(user.church_id, period);
  const groups = await repo.listGroups(user);
  const groupNames = Object.fromEntries(groups.map((g) => [g.id, g.name]));

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-4 py-6 sm:gap-6 sm:px-6 sm:py-8" data-testid="pastor-scorecard-page">
      <div className="page-enter flex flex-wrap items-end justify-between gap-3 border-b border-rule pb-5">
        <div>
          <Link href="/pastor/care" className="mb-2 inline-flex min-h-6 items-center gap-1 text-body text-ink-soft hover:text-ink hover:underline">
            ← {t("back")}
          </Link>
          <h1 className="font-display text-fluid-masthead font-semibold tracking-[-0.02em] text-ink">{t("title")}</h1>
          <p className="mt-1.5 text-body text-ink-soft">{t("subtitle")}</p>
        </div>
        <Link
          href={`/api/pastor/scorecard/export?start=${dateInputValue(period.start)}&end=${displayEnd}`}
          className={buttonVariants({ size: "sm", variant: "outline" })}
          data-testid="scorecard-export"
        >
          {t("exportCsv")}
        </Link>
      </div>

      {invalidRange && (
        <p role="alert" className="text-body text-destructive">
          {tc("invalidPeriod")}
        </p>
      )}
      <form method="get" className="flex flex-wrap items-end gap-3 rounded-[10px] bg-card p-3 text-body ring-1 ring-rule">
        <label className="flex flex-col gap-1">
          <span className="text-muted-foreground">{t("periodStart")}</span>
          <Input type="date" name="start" defaultValue={dateInputValue(period.start)} className="h-10" />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-muted-foreground">{t("periodEnd")}</span>
          <Input type="date" name="end" defaultValue={displayEnd} className="h-10" />
        </label>
        <SubmitButton size="sm" variant="secondary">
          {t("apply")}
        </SubmitButton>
      </form>

      <Scorecard scorecard={scorecard} locale={locale} groupNames={groupNames} />
    </div>
  );
}
