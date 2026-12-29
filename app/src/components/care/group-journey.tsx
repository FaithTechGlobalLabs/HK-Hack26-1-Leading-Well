import { getFormatter, getTranslations } from "next-intl/server";
import { Activity } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import type { GroupJourney as GroupJourneyData } from "@/lib/care/journey";

export async function GroupJourney({ journey }: { journey: GroupJourneyData }) {
  const t = await getTranslations("care");
  const format = await getFormatter();
  const weekLabel = (iso: string) => format.dateTime(new Date(iso), { month: "short", day: "numeric" });
  const checkinSeries = journey.weeks.map((week) => week.checkins);
  const prayerSeries = journey.weeks.map((week) => week.prayersPosted + week.prayerReactions);
  const peak = Math.max(1, ...checkinSeries, ...prayerSeries);
  const activeWeeks = journey.weeks.filter((_, i) => checkinSeries[i] > 0 || prayerSeries[i] > 0).length;

  return (
    <Card data-testid="group-journey">
      <CardHeader>
        <CardTitle>{t("journey.title")}</CardTitle>
        <CardDescription>{t("journey.hint")}</CardDescription>
      </CardHeader>
      <CardContent className="@container flex flex-col gap-5">
        {!journey.hasActivity ? (
          <p className="text-body text-ink-soft" data-testid="group-journey-empty">
            {t("journey.empty")}
          </p>
        ) : (
          <>
            {activeWeeks <= 2 ? (
              <EmptyState
                compact
                icon={<Activity className="size-4" />}
                title={t("journey.activityCaption")}
                hint={t("journey.starting")}
                tone="bg-[oklch(0.56_0.18_292)] text-white"
              />
            ) : (
              <div className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-compact font-medium text-ink-soft">{t("journey.activityCaption")}</p>
                  <p className="whitespace-nowrap text-compact tabular-nums text-ink-soft">{t("journey.peakActivity", { n: peak })}</p>
                </div>
                <div className="flex h-36 gap-2" aria-hidden>
                  <div className="flex w-6 shrink-0 flex-col justify-between text-right text-compact tabular-nums text-ink-soft">
                    <span>{peak}</span>
                    <span>{Math.round(peak / 2)}</span>
                    <span>0</span>
                  </div>
                  <div className="relative flex flex-1 items-end gap-2 border-b border-rule">
                    <div className="pointer-events-none absolute inset-x-0 top-0 border-t border-dashed border-rule" />
                    <div className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-dashed border-rule" />
                    {journey.weeks.map((week, i) => (
                      <div key={week.weekStart} className="flex h-full flex-1 items-end justify-center gap-0.5">
                        <span
                          className={`w-1/2 max-w-4 rounded-t-[4px] ${
                            checkinSeries[i] > 0
                              ? "bg-gradient-to-t from-[oklch(0.55_0.21_263)] to-[oklch(0.68_0.16_275)]"
                              : "h-1 rounded-full bg-paper-deep"
                          }`}
                          style={checkinSeries[i] > 0 ? { height: `${Math.max(14, Math.round((checkinSeries[i] / peak) * 100))}%` } : undefined}
                        />
                        <span
                          className={`w-1/2 max-w-4 rounded-t-[4px] ${
                            prayerSeries[i] > 0
                              ? "bg-gradient-to-t from-[oklch(0.56_0.18_292)] to-[oklch(0.72_0.16_320)]"
                              : "h-1 rounded-full bg-paper-deep"
                          }`}
                          style={prayerSeries[i] > 0 ? { height: `${Math.max(14, Math.round((prayerSeries[i] / peak) * 100))}%` } : undefined}
                        />
                      </div>
                    ))}
                  </div>
                </div>
                <div className="ml-8 flex justify-between text-compact tabular-nums text-ink-soft" aria-hidden>
                  {[0, 3, 6, 9, 11].map((i) => (
                    <span key={i}>{weekLabel(journey.weeks[i].weekStart)}</span>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-compact text-ink-soft">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="size-2 rounded-full bg-[oklch(0.55_0.21_263)]" aria-hidden />
                    {t("journey.checkins")}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="size-2 rounded-full bg-[oklch(0.56_0.18_292)]" aria-hidden />
                    {t("journey.prayerActivity")}
                  </span>
                </div>
              </div>
            )}

            <details className="group">
              <summary className="inline-flex min-h-10 cursor-pointer items-center gap-2 py-1 text-body font-medium text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary [&::-webkit-details-marker]:hidden">
                {t("journey.breakdown")}
                <span aria-hidden className="text-compact text-ink-soft transition-transform duration-150 group-open:rotate-180">
                  ⌄
                </span>
              </summary>
              <div className="mt-3 flex flex-col gap-4">
            <ul className="flex snap-x snap-mandatory gap-2 overflow-x-auto pb-1 @2xl:hidden" data-testid="journey-weeks-mobile">
              {journey.weeks.map((week) => (
                <li
                  key={week.weekStart}
                  data-testid={`journey-mobile-week-${week.weekStart}`}
                  className="min-w-[240px] flex-1 snap-start rounded-[10px] bg-paper-deep p-3"
                >
                  <p className="flex flex-wrap items-baseline gap-x-2 text-body font-medium text-ink">
                    <span className="text-compact font-medium text-ink-soft">{t("journey.week")}</span>
                    <span className="tabular-nums">{weekLabel(week.weekStart)}</span>
                  </p>
                  <dl className="mt-1 grid grid-cols-2 gap-x-3 gap-y-1 text-compact">
                    {(
                      [
                        [t("journey.checkins"), week.checkins],
                        [t("journey.avgPulse"), week.avgComposite == null ? "-" : week.avgComposite.toFixed(1)],
                        [t("journey.prayersPosted"), week.prayersPosted],
                        [t("journey.answered"), week.prayersAnswered],
                        [t("journey.reactions"), week.prayerReactions],
                        [t("journey.watch"), week.watchPrayers],
                        [t("journey.concern"), week.concernPrayers],
                        [t("journey.crisis"), week.crisisPrayers],
                      ] as [string, string | number][]
                    ).map(([label, value]) => (
                      <div key={label} className="flex items-baseline justify-between gap-2">
                        <dt className="text-ink-soft">{label}</dt>
                        <dd className="tabular-nums text-ink">{value}</dd>
                      </div>
                    ))}
                  </dl>
                </li>
              ))}
            </ul>

            <div
              className="hidden overflow-x-auto rounded-[10px] ring-1 ring-rule @2xl:block"
              role="region"
              aria-label={t("journey.tableLabel")}
              tabIndex={0}
            >
              <table className="w-full min-w-[680px] border-collapse text-left text-compact text-ink">
                <thead className="bg-paper-deep">
                  <tr>
                    <th scope="col" className="sticky left-0 z-10 bg-paper-deep px-3 py-2 font-medium">
                      {t("journey.week")}
                    </th>
                    <th scope="col" className="px-3 py-2 font-medium">{t("journey.checkins")}</th>
                    <th scope="col" className="px-3 py-2 font-medium">{t("journey.avgPulse")}</th>
                    <th scope="col" className="px-3 py-2 font-medium">{t("journey.prayersPosted")}</th>
                    <th scope="col" className="px-3 py-2 font-medium">{t("journey.answered")}</th>
                    <th scope="col" className="px-3 py-2 font-medium">{t("journey.reactions")}</th>
                    <th scope="col" className="px-3 py-2 font-medium">{t("journey.watch")}</th>
                    <th scope="col" className="px-3 py-2 font-medium">{t("journey.concern")}</th>
                    <th scope="col" className="px-3 py-2 font-medium">{t("journey.crisis")}</th>
                  </tr>
                </thead>
                <tbody>
                  {journey.weeks.map((week) => (
                    <tr key={week.weekStart} data-testid={`journey-week-${week.weekStart}`} className="border-t border-rule/70">
                      <th
                        scope="row"
                        className="sticky left-0 z-10 whitespace-nowrap bg-card px-3 py-2 font-medium tabular-nums"
                      >
                        {weekLabel(week.weekStart)}
                      </th>
                      <td className="px-3 py-2 tabular-nums">{week.checkins}</td>
                      <td className="px-3 py-2 tabular-nums" title={week.avgComposite == null ? t("journey.hidden") : undefined}>
                        {week.avgComposite == null ? "-" : week.avgComposite.toFixed(1)}
                      </td>
                      <td className="px-3 py-2 tabular-nums">{week.prayersPosted}</td>
                      <td className="px-3 py-2 tabular-nums">{week.prayersAnswered}</td>
                      <td className="px-3 py-2 tabular-nums">{week.prayerReactions}</td>
                      <td className="px-3 py-2 tabular-nums">{week.watchPrayers}</td>
                      <td className="px-3 py-2 tabular-nums">{week.concernPrayers}</td>
                      <td className="px-3 py-2 tabular-nums">{week.crisisPrayers}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
              </div>
            </details>

            <div className="flex flex-col gap-2">
              <p className="text-body font-semibold text-ink">{t("journey.milestonesTitle")}</p>
              {journey.milestones.length === 0 ? (
                <div className="flex items-center gap-2.5 rounded-[10px] bg-paper-deep/60 px-3 py-2.5">
                  <span
                    aria-hidden
                    className="grid size-7 shrink-0 place-items-center rounded-[8px] bg-steady-wash text-success"
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" className="size-3.5">
                      <path d="M20 6 9 17l-5-5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </span>
                  <p className="text-compact text-ink-soft" data-testid="journey-milestones-empty">
                    {t("journey.milestonesEmpty")}
                  </p>
                </div>
              ) : (
                <ol className="flex flex-col divide-y divide-rule text-body">
                  {journey.milestones.map((milestone) => (
                    <li key={milestone.id} className="flex items-start gap-2.5 py-3 first:pt-0 last:pb-0" data-testid="journey-milestone">
                      <span
                        aria-hidden
                        className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-[8px] bg-steady-wash text-success"
                      >
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" className="size-3.5">
                          <path d="M20 6 9 17l-5-5" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </span>
                      <div className="flex min-w-0 flex-col gap-1">
                        <div className="flex flex-wrap items-center gap-2 text-compact text-ink-soft">
                          <span className="font-medium text-ink">{milestone.displayName ?? t("prayer.anonymousAuthor")}</span>
                          <span className="tabular-nums">
                            {t("journey.answeredOn", {
                              date: format.dateTime(new Date(milestone.answeredAt), { dateStyle: "medium" }),
                            })}
                          </span>
                        </div>
                        <p className="text-ink">{milestone.body}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
