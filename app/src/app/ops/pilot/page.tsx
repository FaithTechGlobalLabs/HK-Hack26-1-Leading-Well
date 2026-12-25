import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { Scorecard } from "@/components/pilot/scorecard";
import { SubmitButton } from "@/components/submit-button";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { GROWTH_MIN_COHORT, LEADER_WELLBEING_MIN_RESPONDENTS } from "@/lib/care/wellbeing";
import { getFounderWellbeingReport, WellbeingUnavailableError, type FounderWellbeingReport } from "@/lib/care/wellbeing-service";
import { getRepo } from "@/lib/data";
import { dateInputValue, periodFromQuery } from "@/lib/pilot/scorecard";
import { loadOperatorData, requireOperator } from "@/lib/pilot/operator";

function pct(v: number | null, empty: string) {
  return v == null ? empty : `${Math.round(v * 100)}%`;
}

function formatScore(score: number): string {
  return String(Math.round(score * 10) / 10);
}

export default async function OpsPilotPage({ searchParams }: { searchParams?: Promise<{ start?: string; end?: string; church?: string }> }) {
  const repo = getRepo();
  await requireOperator(repo);
  const t = await getTranslations("ops");
  const locale = await getLocale();
  const tc = await getTranslations("common");
  const empty = t("notAvailable");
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
  const data = await loadOperatorData(repo, period);
  let wellbeing: FounderWellbeingReport | null = null;
  if (repo.wellbeing) {
    try {
      wellbeing = await getFounderWellbeingReport(repo);
    } catch (error) {
      if (!(error instanceof WellbeingUnavailableError)) throw error;
    }
  }
  const selected = data.churches.find((c) => c.churchId === params?.church) ?? data.churches[0];
  const displayEnd = dateInputValue(new Date(Date.parse(period.end) - 1).toISOString());
  const startInput = dateInputValue(period.start);
  const allOpen = data.churches.flatMap((c) =>
    c.scorecard.openFlags.map((f) => ({
      ...f,
      churchName: c.churchName,
      churchId: c.churchId,
      groupName: (c.groupNames ?? {})[f.groupId] ?? f.groupId,
    })),
  );

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8" data-testid="ops-pilot-page">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-heading font-bold">{t("title")}</h1>
          <p className="text-body text-muted-foreground">{t("subtitle")}</p>
        </div>
        <Link
          href={`/api/ops/pilot/export?start=${startInput}&end=${displayEnd}`}
          className={buttonVariants({ size: "sm", variant: "outline" })}
          data-testid="ops-export"
        >
          {t("exportCsv")}
        </Link>
      </div>

      {invalidRange && (
        <p role="alert" className="text-body text-destructive">
          {tc("invalidPeriod")}
        </p>
      )}
      <form method="get" className="flex flex-wrap items-end gap-3 rounded-lg border bg-card p-3 text-body">
        <label className="flex flex-col gap-1">
          <span className="text-muted-foreground">{t("periodStart")}</span>
          <Input type="date" name="start" defaultValue={startInput} className="h-10" />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-muted-foreground">{t("periodEnd")}</span>
          <Input type="date" name="end" defaultValue={displayEnd} className="h-10" />
        </label>
        <input type="hidden" name="church" value={selected?.churchId ?? ""} />
        <SubmitButton size="sm" variant="secondary">
          {t("apply")}
        </SubmitButton>
      </form>

      <nav className="flex flex-wrap gap-2" aria-label={t("tabsLabel")}>
        {data.churches.map((c) => (
          <Link
            key={c.churchId}
            href={`/ops/pilot?church=${encodeURIComponent(c.churchId)}&start=${startInput}&end=${displayEnd}`}
            className={buttonVariants({ size: "sm", variant: selected?.churchId === c.churchId ? "default" : "outline" })}
            data-testid="ops-church-tab"
            aria-current={selected?.churchId === c.churchId ? "page" : undefined}
          >
            {c.churchName}
          </Link>
        ))}
      </nav>

      {data.churches.length === 0 && <p className="text-body text-muted-foreground">{t("noChurches")}</p>}
      <Card>
        <CardHeader>
          <CardTitle>{t("aggregateTitle")}</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary" tabIndex={0} role="region" aria-label={t("aggregateTitle")}>
          <table className="w-full min-w-[36rem] text-compact" data-testid="ops-aggregate-table">
            <thead>
              <tr className="border-b text-left text-muted-foreground">
                <th className="py-2 pr-3 font-medium">{t("colChurch")}</th>
                <th className="py-2 pr-3 font-medium">{t("colFlags")}</th>
                <th className="py-2 pr-3 font-medium">{t("colMet")}</th>
                <th className="py-2 pr-3 font-medium">{t("colRate")}</th>
                <th className="py-2 pr-3 font-medium">{t("colOpen")}</th>
                <th className="py-2 font-medium">{t("colMatched")}</th>
              </tr>
            </thead>
            <tbody>
              {data.churches.map((c) => (
                <tr key={c.churchId} className="border-b">
                  <td className="py-2 pr-3">{c.churchName}</td>
                  <td className="py-2 pr-3 tabular-nums">{c.scorecard.flags.length}</td>
                  <td className="py-2 pr-3 tabular-nums">{c.scorecard.flagsMet48h}</td>
                  <td className="py-2 pr-3 tabular-nums">{pct(c.scorecard.contactRate48h, empty)}</td>
                  <td className="py-2 pr-3 tabular-nums">{c.scorecard.openFlags.length}</td>
                  <td className="py-2 tabular-nums">{c.scorecard.survey.matchedPairs}</td>
                </tr>
              ))}
              <tr className="border-t font-semibold" data-testid="ops-aggregate-row">
                <td className="py-2 pr-3">{t("aggregateRow")}</td>
                <td className="py-2 pr-3 tabular-nums">{data.aggregate.flags}</td>
                <td className="py-2 pr-3 tabular-nums">{data.aggregate.flagsMet48h}</td>
                <td className="py-2 pr-3 tabular-nums">{pct(data.aggregate.contactRate48h, empty)}</td>
                <td className="py-2 pr-3 tabular-nums">{data.aggregate.openFlags}</td>
                <td className="py-2 tabular-nums">{data.aggregate.survey.matchedPairs}</td>
              </tr>
            </tbody>
          </table>
        </CardContent>
      </Card>

      <Card data-testid="ops-wellbeing-section">
        <CardHeader className="flex-row flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle>{t("wellbeing.title")}</CardTitle>
            <CardDescription>{t("wellbeing.hint")}</CardDescription>
          </div>
          {wellbeing && (
            <Link
              href="/api/ops/pilot/wellbeing-export"
              className={buttonVariants({ size: "sm", variant: "outline" })}
              data-testid="ops-wellbeing-export"
            >
              {t("wellbeing.exportCsv")}
            </Link>
          )}
        </CardHeader>
        <CardContent>
          {!wellbeing ? (
            <p className="text-body text-muted-foreground">{t("wellbeing.demoOnly")}</p>
          ) : wellbeing.churches.length === 0 ? (
            <p className="text-body text-muted-foreground">{t("noChurches")}</p>
          ) : (
            <div
              className="overflow-x-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              tabIndex={0}
              role="region"
              aria-label={t("wellbeing.title")}
            >
              <table className="w-full min-w-[44rem] text-compact" data-testid="ops-wellbeing-table">
                <thead>
                  <tr className="border-b text-left text-muted-foreground">
                    <th className="py-2 pr-3 font-medium">{t("wellbeing.colChurch")}</th>
                    <th className="py-2 pr-3 font-medium">{t("wellbeing.colConsentingLeaders")}</th>
                    <th className="py-2 pr-3 font-medium">{t("wellbeing.colAssessments")}</th>
                    <th className="py-2 pr-3 font-medium">{t("wellbeing.colLeaderAggregate")}</th>
                    <th className="py-2 pr-3 font-medium">{t("wellbeing.colGrowthCheckins")}</th>
                    <th className="py-2 font-medium">{t("wellbeing.colGrowthDimensions")}</th>
                  </tr>
                </thead>
                <tbody>
                  {wellbeing.churches.map((church) => (
                    <tr key={church.churchId} className="border-b last:border-0" data-testid="ops-wellbeing-church-row">
                      <td className="py-2 pr-3">{church.churchName}</td>
                      <td className="py-2 pr-3 tabular-nums">{church.consentingLeaders}</td>
                      <td className="py-2 pr-3 tabular-nums">{church.assessments}</td>
                      <td className="py-2 pr-3">
                        {church.leaderAggregate.suppressed
                          ? t("wellbeing.aggregateSuppressed", {
                              min: LEADER_WELLBEING_MIN_RESPONDENTS,
                              count: church.leaderAggregate.respondents,
                            })
                          : t("wellbeing.aggregateValue", {
                              score: formatScore(church.leaderAggregate.averageScore),
                              count: church.leaderAggregate.respondents,
                            })}
                      </td>
                      <td className="py-2 pr-3 tabular-nums">{church.growth.checkins}</td>
                      <td className="py-2">
                        {church.growth.suppressed || !church.growth.dimensions
                          ? t("wellbeing.growthSuppressed", {
                              min: GROWTH_MIN_COHORT,
                              count: church.growth.checkins,
                            })
                          : t("wellbeing.growthDimensions", {
                              walk: formatScore(church.growth.dimensions.walk),
                              prayer: formatScore(church.growth.dimensions.prayer),
                              fellowship: formatScore(church.growth.dimensions.fellowship),
                              peace: formatScore(church.growth.dimensions.peace),
                            })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {allOpen.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>{t("openFlagsTitle")}</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="list-disc space-y-1 pl-5 text-body" data-testid="ops-open-flags">
              {allOpen.map((f) => (
                <li key={`${f.churchId}-${f.flagId}`}>
                  {f.churchName} · {f.kind === "crisis_checkin" ? t("flagCrisis") : t("flagSupport")} · {f.groupName} · {f.createdAt.slice(0, 10)}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {selected && (
        <section className="flex flex-col gap-3">
          <h2 className="text-title font-semibold">{selected.churchName}</h2>
          <Scorecard scorecard={selected.scorecard} locale={locale} groupNames={selected.groupNames} />
        </section>
      )}

      <Card>
        <CardHeader>
          <CardTitle>{t("weeklyAggregateTitle")}</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary" tabIndex={0} role="region" aria-label={t("weeklyAggregateTitle")}>
          <table className="w-full min-w-[36rem] text-compact" data-testid="ops-weekly">
            <thead>
              <tr className="border-b text-left text-muted-foreground">
                <th className="py-2 pr-3 font-medium">{t("colWeek")}</th>
                <th className="py-2 pr-3 font-medium">{t("colLeaders")}</th>
                <th className="py-2 pr-3 font-medium">{t("colCheckinRate")}</th>
                <th className="py-2 pr-3 font-medium">{t("colMemberPrayers")}</th>
                <th className="py-2 font-medium">{t("colPrayed")}</th>
              </tr>
            </thead>
            <tbody>
              {data.aggregate.weeks.map((w) => (
                <tr key={w.weekStart} className="border-b last:border-0">
                  <td className="py-2 pr-3 tabular-nums">{w.weekStart.slice(0, 10)}</td>
                  <td className="py-2 pr-3 tabular-nums">{w.leadersCheckedIn}/{w.activeLeaders}</td>
                  <td className="py-2 pr-3 tabular-nums">{pct(w.leaderCheckinRate, empty)}</td>
                  <td className="py-2 pr-3 tabular-nums">{w.memberPrayers}</td>
                  <td className="py-2 tabular-nums">{w.prayedCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
