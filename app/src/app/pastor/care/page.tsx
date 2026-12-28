import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { ActionButton } from "@/components/care/action-form";
import { AttentionQueue } from "@/components/care/attention-queue";
import { CareUnavailable } from "@/components/care/unavailable";
import { SeverityBadge } from "@/components/care/severity-badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageMasthead } from "@/components/ui/page-masthead";
import { StatStrip } from "@/components/ui/stat-strip";
import { getPastorCareOverview } from "@/lib/care/service";
import { localized } from "@/lib/care/text";
import { prayerSeverityOf } from "@/lib/care/types";
import { getRepo } from "@/lib/data";
import { requireRole } from "@/lib/supabase/guards";
import { ConsentGate } from "@/components/pilot/consent-gate";
import { PILOT_CONSENT_VERSION } from "@/lib/pilot/consent";
import { tagLabel } from "@/lib/taxonomy";
import { resolveSupportStateAction } from "./actions";

export default async function PastorCarePage() {
  const repo = getRepo();
  const user = await requireRole("pastor", repo);
  const staffConsent = repo.getStaffConsent ? await repo.getStaffConsent(user, PILOT_CONSENT_VERSION) : true;
  if (!staffConsent) return <ConsentGate />;
  if (!repo.care) return <CareUnavailable />;
  const data = await getPastorCareOverview(user, repo);
  const t = await getTranslations("pastorCare");
  const tc = await getTranslations("care");
  const locale = await getLocale();
  const loc = locale === "en" ? "en" : "zh-Hant";

  const groupsAttention = data.groups.filter((g) => g.analysis.severity !== "ok").length;
  const crisisNow = data.groups.reduce((n, g) => n + g.analysis.stats.crisisFlags, 0);
  const openSupport = data.groups.reduce((n, g) => n + g.supportRequests.length, 0);
  const overdue = data.groups.reduce((n, g) => n + g.analysis.stats.overdueFollowUps, 0);
  const sharedPrayers = data.groups.reduce((n, g) => n + g.analysis.stats.sharedPrayers, 0);
  const supportItems = data.groups.flatMap((g) => g.supportRequests.map((p) => ({ group: g.group, p })));
  const prayerItems = data.groups.flatMap((g) =>
    g.prayers.filter((p) => p.evidence.kind === "prayer" && !p.redacted).map((p) => ({ group: g.group, p })),
  );

  const tiles: { label: string; value: number }[] = [
    { label: t("stats.groupsAttention"), value: groupsAttention },
    { label: t("stats.crisisNow"), value: crisisNow },
    { label: t("stats.openSupport"), value: openSupport },
    { label: t("stats.overdueFollowUps"), value: overdue },
    { label: t("stats.sharedPrayers"), value: sharedPrayers },
  ];

  return (
    <div className="mx-auto flex w-full max-w-[1140px] flex-col gap-6 px-4 py-8" data-testid="pastor-care-page">
      <PageMasthead
        title={t("title")}
        lede={t("subtitle")}
        actions={
          <>
            <Link href="/pastor/scorecard" className={buttonVariants({ size: "sm", variant: "outline" })} data-testid="scorecard-link">
              {t("scorecardLink")}
            </Link>
            {data.church && (
              <div className="rounded-[10px] bg-paper-deep px-3.5 py-2 text-body">
                <p className="text-compact text-ink-soft">{data.church.name}</p>
                <p className="whitespace-nowrap">
                  {t("inviteCode")}: <code className="font-mono font-semibold tabular-nums text-ink">{data.church.invite_code}</code>
                </p>
              </div>
            )}
          </>
        }
      />

      <StatStrip columns={5} items={tiles} />

      <AttentionQueue items={data.queue} />

      <section className="flex flex-col gap-3">
        <div>
          <h2 className="font-display text-heading font-semibold text-ink">{t("earlyWarning")}</h2>
          <p className="mt-1 text-body text-ink-soft">{t("earlyWarningHint")}</p>
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          {data.groups.length === 0 && <p className="text-body text-ink-soft">{t("noGroups")}</p>}
          {data.groups.map((item) => (
            <Card
              key={item.group.id}
              data-testid="group-brief"
              className={item.analysis.severity === "crisis" ? "bg-crisis-wash/25 ring-1 ring-crisis/30" : undefined}
            >
              <CardHeader>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <CardTitle>{item.group.name}</CardTitle>
                    <CardDescription>{item.leaderName ?? t("leaderFallback")}</CardDescription>
                  </div>
                  <div data-testid={`severity-${item.group.id}`}>
                    <SeverityBadge severity={item.analysis.severity} />
                  </div>
                </div>
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                <p className="text-body text-ink">{localized(item.analysis.summary, loc)}</p>
                {!!item.analysis.signals.length && (
                  <ul className="flex flex-col divide-y divide-rule border-y border-rule text-body">
                    {item.analysis.signals.map((s) => (
                      <li key={s.code} className={`py-1.5 ${s.level === "crisis" ? "font-medium text-destructive" : "text-ink"}`}>
                        {tc(`signals.${s.code}`)}
                      </li>
                    ))}
                  </ul>
                )}
                {!!item.analysis.themes.length && (
                  <p className="text-compact text-ink-soft">
                    {item.analysis.themes.map((theme) => `${tagLabel(theme.tag, locale)} ${theme.count}`).join(" · ")}
                  </p>
                )}
                <div className="flex flex-wrap gap-x-5 gap-y-1 text-compact text-ink-soft">
                  <span className="tabular-nums">
                    {tc("stats.checkins")}: {item.analysis.stats.checkins}
                  </span>
                  <span className="tabular-nums">
                    {tc("stats.overdueFollowUps")}: {item.analysis.stats.overdueFollowUps}
                  </span>
                  <span className="tabular-nums">
                    {tc("stats.openPrayers")}: {item.analysis.stats.openPrayers}
                  </span>
                  <span className="tabular-nums">
                    {tc("stats.watchPrayers")}: {item.analysis.stats.watchPrayers}
                  </span>
                  <span className="tabular-nums">
                    {tc("stats.concernPrayers")}: {item.analysis.stats.concernPrayers}
                  </span>
                  <span className="tabular-nums">
                    {tc("stats.crisisPrayers")}: {item.analysis.stats.crisisPrayers}
                  </span>
                </div>
                <div>
                  <Link className={buttonVariants({ size: "sm" })} href={`/pastor/care/${item.group.id}`} data-testid="open-group-care">
                    {t("openGroup")}
                  </Link>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card data-testid="support-requests">
          <CardHeader>
            <CardTitle>{t("supportTitle")}</CardTitle>
            <CardDescription>{t("supportHint")}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {supportItems.length === 0 ? (
              <p className="text-body text-ink-soft">{t("supportEmpty")}</p>
            ) : (
              <ul className="flex flex-col divide-y divide-rule text-body">
                {supportItems.map(({ group, p }) => (
                  <li key={p.evidence.id} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-ink">{p.displayName ?? t("leaderFallback")}</span>
                      <span className="text-ink-soft">{group.name}</span>
                      <span className="text-compact tabular-nums text-ink-soft">{p.evidence.occurredAt.slice(0, 10)}</span>
                    </div>
                    {p.body && <p className="text-ink">{p.body}</p>}
                    <ActionButton action={resolveSupportStateAction.bind(null, group.id, p.evidence.id)} label={t("resolve")} variant="outline" size="sm" />
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card data-testid="pastor-prayers">
          <CardHeader>
            <CardTitle>{t("prayersTitle")}</CardTitle>
            <CardDescription>{t("prayersHint")}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {prayerItems.length === 0 ? (
              <p className="text-body text-ink-soft">{t("prayersEmpty")}</p>
            ) : (
              <ul className="flex flex-col divide-y divide-rule text-body">
                {prayerItems.map(({ group, p }) => {
                  const severity = p.evidence.kind === "prayer" ? prayerSeverityOf(p.evidence) : "none";
                  return (
                  <li key={p.evidence.id} className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center gap-2 text-compact text-ink-soft">
                      <span>{p.displayName ?? tc("prayer.anonymousAuthor")}</span>
                      <span>{group.name}</span>
                      {severity !== "none" && <SeverityBadge severity={severity} />}
                      <span className="tabular-nums">{p.evidence.occurredAt.slice(0, 10)}</span>
                    </div>
                    <p className="text-ink">{p.body}</p>
                    <span className="text-compact text-ink-soft">
                      {tc("prayer.prayedCount", { n: p.evidence.kind === "prayer" ? p.evidence.prayedCount : 0 })}
                    </span>
                  </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Card data-testid="hub-cta" className="bg-paper-deep/50">
        <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="min-w-0">
            <CardTitle className="text-title">{t("hubTitle")}</CardTitle>
            <CardDescription>{t("hubHint")}</CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-body">
            <span className="tabular-nums text-ink-soft">
              {t("hubLinked")}: {data.hub.linkedRecords}
            </span>
            <span className="tabular-nums text-ink-soft">
              {t("hubRuns")}: {data.hub.connectorRuns}
            </span>
            <Link className={buttonVariants({ size: "sm" })} href="/pastor/hub">
              {t("openHub")}
            </Link>
            <Link className="text-body font-medium text-primary underline decoration-transparent underline-offset-4 transition-colors hover:decoration-primary" href="/pastor">
              {t("catalogLink")}
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
