import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { ActionButton } from "@/components/care/action-form";
import { CareUnavailable } from "@/components/care/unavailable";
import { SeverityBadge } from "@/components/care/severity-badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getPastorCareOverview } from "@/lib/care/service";
import { localized } from "@/lib/care/text";
import type { TriageItem } from "@/lib/care/triage";
import { getRepo } from "@/lib/data";
import { requireRole } from "@/lib/supabase/guards";
import { ConsentGate } from "@/components/pilot/consent-gate";
import { PILOT_CONSENT_VERSION } from "@/lib/pilot/consent";
import { tagLabel } from "@/lib/taxonomy";
import { resolveSupportStateAction } from "./actions";

function itemKey(item: TriageItem): string {
  if (item.kind === "group") return `group-${item.groupId}`;
  if (item.kind === "follow_up") return `follow-up-${item.followUp.id}`;
  return `support-${item.supportRequest.id}`;
}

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

  const tiles: [string, number][] = [
    [t("stats.groupsAttention"), groupsAttention],
    [t("stats.crisisNow"), crisisNow],
    [t("stats.openSupport"), openSupport],
    [t("stats.overdueFollowUps"), overdue],
    [t("stats.sharedPrayers"), sharedPrayers],
  ];

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8" data-testid="pastor-care-page">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-heading font-bold">{t("title")}</h1>
          <p className="text-body text-muted-foreground">{t("subtitle")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/pastor/scorecard" className={buttonVariants({ size: "sm", variant: "outline" })} data-testid="scorecard-link">
            {t("scorecardLink")}
          </Link>
          {data.church && (
            <div className="rounded-lg bg-muted/40 px-4 py-2 text-body">
              <p className="text-muted-foreground">{data.church.name}</p>
              <p>
                {t("inviteCode")}: <code className="font-mono font-semibold">{data.church.invite_code}</code>
              </p>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {tiles.map(([label, value]) => (
          <Card key={label}>
            <CardContent className="p-4">
              <p className="text-compact text-muted-foreground">{label}</p>
              <p className="text-heading font-semibold tabular-nums">{value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <section className="flex flex-col gap-3" data-testid="attention-queue">
        <div>
          <h2 className="text-title font-semibold">{t("queue.heading")}</h2>
          <p className="text-body text-muted-foreground">{t("queue.hint")}</p>
        </div>
        {data.attentionQueue.length === 0 ? (
          <p className="text-body text-muted-foreground" data-testid="attention-empty">
            {t("queue.empty")}
          </p>
        ) : (
          <Card className="overflow-hidden">
            <CardContent className="p-0">
              <ul className="flex flex-col divide-y">
                {data.attentionQueue.map((item) => (
                  <li
                    key={item.id}
                    data-testid={`attention-item-${itemKey(item)}`}
                    className="flex flex-col gap-2 p-4 sm:flex-row sm:items-start sm:justify-between sm:gap-4"
                  >
                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                      <div className="flex flex-wrap items-center gap-2 text-compact text-muted-foreground">
                        <SeverityBadge severity={item.severity} />
                        <span>
                          {t(`queue.kinds.${item.kind}`)}
                          {item.kind !== "group" && ` · ${item.groupName}`}
                          {item.kind === "leader_support" && ` · ${item.supportRequest.occurredAt.slice(0, 10)}`}
                        </span>
                      </div>
                      <p className="text-body font-medium break-words">
                        {item.kind === "group"
                          ? item.groupName
                          : item.kind === "follow_up"
                            ? item.followUp.title
                            : t("queue.supportPrimary", { name: item.supportRequest.leaderName })}
                      </p>
                      <p className="text-compact break-words text-muted-foreground">
                        {t(`queue.reason.${item.reasonCode}`, item.reasonParams)}
                      </p>
                    </div>
                    <Link
                      className="inline-flex min-h-6 shrink-0 items-center text-body font-medium text-primary underline underline-offset-4"
                      href={`/pastor/care/${item.groupId}`}
                      data-testid={`attention-link-${itemKey(item)}`}
                    >
                      {t("openGroup")}
                    </Link>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <div>
          <h2 className="text-title font-semibold">{t("earlyWarning")}</h2>
          <p className="text-body text-muted-foreground">{t("earlyWarningHint")}</p>
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          {data.groups.length === 0 && <p className="text-body text-muted-foreground">{t("noGroups")}</p>}
          {data.groups.map((item) => (
            <Card key={item.group.id} data-testid="group-brief">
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
                <p className="text-body">{localized(item.analysis.summary, loc)}</p>
                {!!item.analysis.signals.length && (
                  <ul className="flex flex-wrap gap-x-4 gap-y-1 text-body">
                    {item.analysis.signals.map((s) => (
                      <li key={s.code} className={s.level === "crisis" ? "font-medium text-destructive" : undefined}>
                        {tc(`signals.${s.code}`)}
                      </li>
                    ))}
                  </ul>
                )}
                {!!item.analysis.themes.length && (
                  <p className="text-compact text-muted-foreground">
                    {item.analysis.themes.map((theme) => `${tagLabel(theme.tag, locale)} ${theme.count}`).join(" · ")}
                  </p>
                )}
                <div className="flex flex-wrap gap-4 text-compact text-muted-foreground">
                  <span>
                    {tc("stats.checkins")}: {item.analysis.stats.checkins}
                  </span>
                  <span>
                    {tc("stats.overdueFollowUps")}: {item.analysis.stats.overdueFollowUps}
                  </span>
                  <span>
                    {tc("stats.openPrayers")}: {item.analysis.stats.openPrayers}
                  </span>
                </div>
                <div>
                  <Link
                    className={buttonVariants({ size: "sm" })}
                    href={`/pastor/care/${item.group.id}`}
                    data-testid="open-group-care"
                  >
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
              <p className="text-body text-muted-foreground">{t("supportEmpty")}</p>
            ) : (
              <ul className="flex flex-col divide-y text-body">
                {supportItems.map(({ group, p }) => (
                  <li key={p.evidence.id} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{p.displayName ?? t("leaderFallback")}</span>
                      <span className="text-muted-foreground">{group.name}</span>
                      <span className="text-compact text-muted-foreground">{p.evidence.occurredAt.slice(0, 10)}</span>
                    </div>
                    {p.body && <p>{p.body}</p>}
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
              <p className="text-body text-muted-foreground">{t("prayersEmpty")}</p>
            ) : (
              <ul className="flex flex-col divide-y text-body">
                {prayerItems.map(({ group, p }) => (
                  <li key={p.evidence.id} className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center gap-2 text-compact text-muted-foreground">
                      <span>{p.displayName ?? tc("prayer.anonymousAuthor")}</span>
                      <span>{group.name}</span>
                      <span>{p.evidence.occurredAt.slice(0, 10)}</span>
                    </div>
                    <p>{p.body}</p>
                    <span className="text-compact text-muted-foreground">
                      {tc("prayer.prayedCount", { n: p.evidence.kind === "prayer" ? p.evidence.prayedCount : 0 })}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Card data-testid="hub-cta">
        <CardHeader>
          <CardTitle>{t("hubTitle")}</CardTitle>
          <CardDescription>{t("hubHint")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-4 text-body">
          <span>
            {t("hubLinked")}: {data.hub.linkedRecords}
          </span>
          <span>
            {t("hubRuns")}: {data.hub.connectorRuns}
          </span>
          <Link className={buttonVariants({ size: "sm" })} href="/pastor/hub">
            {t("openHub")}
          </Link>
          <Link className="text-body font-medium text-primary underline underline-offset-4" href="/pastor">
            {t("catalogLink")}
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
