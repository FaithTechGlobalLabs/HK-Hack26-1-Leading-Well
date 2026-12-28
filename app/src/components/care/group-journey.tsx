import { getFormatter, getTranslations } from "next-intl/server";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { GroupJourney as GroupJourneyData } from "@/lib/care/journey";

export async function GroupJourney({ journey }: { journey: GroupJourneyData }) {
  const t = await getTranslations("care");
  const format = await getFormatter();
  const weekLabel = (iso: string) => format.dateTime(new Date(iso), { month: "short", day: "numeric" });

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
            <ul className="flex flex-col gap-2 @2xl:hidden" data-testid="journey-weeks-mobile">
              {journey.weeks.map((week) => (
                <li
                  key={week.weekStart}
                  data-testid={`journey-mobile-week-${week.weekStart}`}
                  className="rounded-[10px] bg-paper-deep/50 p-3"
                >
                  <p className="flex flex-wrap items-baseline gap-x-2 text-body font-medium text-ink">
                    <span className="text-compact font-medium text-ink-soft">{t("journey.week")}</span>
                    <span className="tabular-nums">{weekLabel(week.weekStart)}</span>
                  </p>
                  <dl className="mt-1 grid grid-cols-2 gap-x-3 gap-y-1 text-compact">
                    {(
                      [
                        [t("journey.checkins"), week.checkins],
                        [t("journey.avgPulse"), week.avgComposite == null ? t("journey.hidden") : week.avgComposite.toFixed(1)],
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
                      <td className="px-3 py-2 tabular-nums">
                        {week.avgComposite == null ? t("journey.hidden") : week.avgComposite.toFixed(1)}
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

            <div className="flex flex-col gap-2">
              <p className="text-body font-semibold text-ink">{t("journey.milestonesTitle")}</p>
              {journey.milestones.length === 0 ? (
                <p className="text-body text-ink-soft" data-testid="journey-milestones-empty">
                  {t("journey.milestonesEmpty")}
                </p>
              ) : (
                <ol className="flex flex-col divide-y divide-rule text-body">
                  {journey.milestones.map((milestone) => (
                    <li key={milestone.id} className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0" data-testid="journey-milestone">
                      <div className="flex flex-wrap items-center gap-2 text-compact text-ink-soft">
                        <span className="font-medium text-ink">{milestone.displayName ?? t("prayer.anonymousAuthor")}</span>
                        <span className="tabular-nums">
                          {t("journey.answeredOn", {
                            date: format.dateTime(new Date(milestone.answeredAt), { dateStyle: "medium" }),
                          })}
                        </span>
                      </div>
                      <p className="text-ink">{milestone.body}</p>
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
